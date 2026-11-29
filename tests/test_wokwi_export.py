"""Wokwi export: the simulation file must show the same wires as the Pinbin map, and nothing more.

Wokwi pin names (for example "GND.1" on boards, "A"/"C" on wokwi-led) are facts about the Wokwi file format;
they come from app/wokwi.py's tables. Board pins come from tests/board_fixtures.py.
"""
from __future__ import annotations

import io
import json
import unittest
import zipfile
from typing import Any

from app.wokwi import _map_peripheral_to_wokwi, build_wokwi_zip_bytes, export_wokwi_project
from tests.board_fixtures import esp32_devkit_facts, uno_facts


def mcu(facts: dict, ref: str = "mcu") -> dict:
    return {"ref": ref, "role": "mcu", "name": "Board", "category": "Microcontrollers", "electrical_facts": facts}


def periph(ref: str, kind: str = "", **facts: Any) -> dict:
    f: dict[str, Any] = {"hazards": []}
    if kind:
        f["kind"] = kind
    f.update(facts)
    return {"ref": ref, "role": "periph", "name": ref, "electrical_facts": f}


def export(items: list, nets: list, **extra: Any) -> dict:
    proj = {"id": "p", "name": "W", "code_language": "", "code_source": "", "items": items, "nets": nets, **extra}
    return export_wokwi_project(proj)


def wires(bundle: dict) -> set[tuple[str, str]]:
    return {(a, b) for a, b, *_ in json.loads(bundle["diagram_json"])["connections"]}


class MappingTests(unittest.TestCase):
    def test_power_parts_are_left_out(self) -> None:
        spec, reason = _map_peripheral_to_wokwi(periph("bt", "battery"))
        self.assertIsNone(spec)
        self.assertIn("Power/battery part omitted", reason)

    def test_unknown_wokwi_part_in_data(self) -> None:
        spec, reason = _map_peripheral_to_wokwi(periph("x", "module", wokwi_part="wokwi-flux-capacitor"))
        self.assertIsNone(spec)
        self.assertIn("which Pinbin cannot export yet", reason)

    def test_part_without_wokwi_data(self) -> None:
        spec, reason = _map_peripheral_to_wokwi(periph("x", "module"))
        self.assertIsNone(spec)
        self.assertIn("no wokwi_part in its data", reason)

    def test_led_colour_and_display_address(self) -> None:
        spec, _ = _map_peripheral_to_wokwi(periph("d", "led", color="red"))
        self.assertEqual(spec["attrs"]["color"], "red")
        spec, _ = _map_peripheral_to_wokwi(periph("o", "display", wokwi_part="board-ssd1306", i2c="0x3D"))
        self.assertEqual(spec["attrs"]["i2cAddress"], "0x3d")


class WireTests(unittest.TestCase):
    def test_led_wires_and_explicit_ground(self) -> None:
        b = export(
            [mcu(esp32_devkit_facts()), periph("d1", "led")],
            [
                {"name": "LED", "kind": "sig", "conns": [["mcu", "GPIO4"], ["d1", "A"]]},
                {"name": "GND", "kind": "gnd", "conns": [["mcu", "GND"], ["d1", "K"]]},
            ],
        )
        self.assertEqual(wires(b), {("mcu:4", "d1:A"), ("mcu:GND.1", "d1:C")})
        self.assertFalse(any("GND wire(s)" in w for w in b["warnings"]))

    def test_missing_ground_is_added_with_a_note(self) -> None:
        b = export([mcu(esp32_devkit_facts()), periph("d1", "led")], [{"name": "LED", "kind": "sig", "conns": [["mcu", "GPIO4"], ["d1", "A"]]}])
        self.assertIn(("d1:C", "mcu:GND.1"), wires(b))
        self.assertTrue(any("Added 1 black GND wire(s)" in w and "Add these ground wires to the map too" in w for w in b["warnings"]))

    def test_empty_part_pin_is_not_wired(self) -> None:
        # Before the fix, an empty label was wired to the first pin of the part table (VCC on a display).
        oled = periph("o", "display", wokwi_part="board-ssd1306")
        b = export([mcu(esp32_devkit_facts()), oled], [{"name": "SDA", "kind": "i2c", "conns": [["mcu", "GPIO21"], ["o", ""]]}])
        self.assertFalse(any("o:VCC" in w for pair in wires(b) for w in pair))
        self.assertTrue(any("has no pin label" in w for w in b["warnings"]))

    def test_two_board_pins_to_one_part_pin_are_both_exported(self) -> None:
        # Before the fix, only the first board pin was exported.
        b = export([mcu(esp32_devkit_facts()), periph("d1", "led")], [{"name": "X", "kind": "sig", "conns": [["mcu", "GPIO4/5"], ["d1", "A"]]}])
        self.assertTrue({("mcu:4", "d1:A"), ("mcu:5", "d1:A")} <= wires(b))

    def test_one_board_pin_to_two_part_pins(self) -> None:
        b = export([mcu(esp32_devkit_facts()), periph("d1", "led")], [{"name": "X", "kind": "sig", "conns": [["mcu", "GPIO4"], ["d1", "A/K"]]}])
        self.assertTrue({("mcu:4", "d1:A"), ("d1:C", "mcu:4")} <= wires(b) or {("mcu:4", "d1:A"), ("mcu:4", "d1:C")} <= wires(b))

    def test_combined_bus_net_pairs_one_to_one(self) -> None:
        oled = periph("o", "display", wokwi_part="board-ssd1306")
        b = export([mcu(esp32_devkit_facts()), oled], [{"name": "I2C", "kind": "i2c", "conns": [["mcu", "GPIO21/22"], ["o", "SDA/SCL"]]}])
        self.assertTrue({("mcu:21", "o:SDA"), ("mcu:22", "o:SCL")} <= wires(b))

    def test_duplicate_ids_bad_ends_and_unknown_refs(self) -> None:
        b = export(
            [mcu(esp32_devkit_facts()), periph("d 1", "led"), periph("d_1", "led"), {"ref": "m", "role": "material", "name": "Tape"}],
            [{"name": "LED", "kind": "sig", "conns": [["mcu", "GPIO4"], ["d 1", "A"], ["zz", "1"], "bad"]}, {"name": "One", "kind": "sig", "conns": [["mcu", "GPIO5"]]}],
        )
        ids = [p["id"] for p in json.loads(b["diagram_json"])["parts"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertIn("d_1_2", ids)
        self.assertNotIn("Tape", [p["name"] for p in b["mapped_parts"]])


class BundleTests(unittest.TestCase):
    def test_uno_micropython_switches_to_arduino(self) -> None:
        b = export([mcu(uno_facts())], [], code_language="micropython")
        self.assertEqual(b["code_language"], "arduino")
        self.assertTrue(any("runs only Arduino C++" in w for w in b["warnings"]))

    def test_unknown_language_falls_back(self) -> None:
        b = export_wokwi_project({"name": "W", "items": [mcu(esp32_devkit_facts())], "nets": []}, code_language="cobol")
        self.assertEqual(b["code_language"], "arduino")

    def test_board_without_pins_but_with_wokwi_type(self) -> None:
        b = export([mcu({"wokwi_board": "board-esp32-devkit-c-v4"})], [])
        self.assertTrue(any("has no pin list" in w for w in b["warnings"]))

    def test_libraries_and_zip(self) -> None:
        b = export([mcu(esp32_devkit_facts()), periph("s", "servo")], [{"name": "S", "kind": "sig", "conns": [["mcu", "GPIO4"], ["s", "SIG"]]}])
        self.assertEqual(b["libraries"], ["Servo"])
        self.assertIn("Library Manager", b["readme"])
        names = zipfile.ZipFile(io.BytesIO(build_wokwi_zip_bytes(b))).namelist()
        self.assertIn("libraries.txt", names)

    def test_saved_code_is_used(self) -> None:
        b = export([mcu(esp32_devkit_facts())], [], code_source="void setup(){}\nvoid loop(){}", code_language="arduino")
        self.assertFalse(b["used_starter_code"])
        self.assertEqual(b["code_source"], "void setup(){}\nvoid loop(){}")


if __name__ == "__main__":
    unittest.main()
