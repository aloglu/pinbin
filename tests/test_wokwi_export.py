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

    def test_chain_keeps_the_two_sides_of_a_resistor_apart(self) -> None:
        parts = [mcu(uno_facts()), periph("R", "resistor"), periph("L", "led")]
        net = {"kind": "sig", "chain": True, "conns": [["mcu", "D2"], ["R", "1"], ["R", "2"], ["L", "A"]]}
        self.assertEqual(wires(export(parts, [net])), {("mcu:2", "R:1"), ("R:2", "L:A"), ("L:C", "mcu:GND.1")})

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


class FullExportTests(unittest.TestCase):
    """One complete export, checked value by value. Expected values are written by hand from the export rules:
    parts sit in two columns (left 290 / 500) and rows 145 apart from top -20; ESP32 Wokwi pins are bare numbers."""

    def _project(self) -> dict:
        board = mcu(esp32_devkit_facts(), ref="U1")
        board["label"] = "ESP32"
        return {
            "id": "p42",
            "name": " Desk Lamp ",
            "code_language": "arduino",
            "code_source": "void setup(){}\nvoid loop(){}\n",
            "items": [
                board,
                {**periph("d1", "led", color="red"), "label": "Lamp"},
                periph("b1", "button"),
                {**periph("oled", "display", wokwi_part="board-ssd1306", i2c="0x3D"), "name": "Screen"},
                periph("s1", "servo"),
                {"ref": "m", "role": "material", "name": "Tape"},
                periph("bat", "battery", hazards=["lipo"]),
                periph("x", "module"),
            ],
            "nets": [
                {"name": "LED", "kind": "sig", "conns": [["U1", "GPIO4"], ["d1", "A"]]},
                {"name": "GND", "kind": "gnd", "conns": [["U1", "GND"], ["d1", "K"]]},
                {"name": "BTN", "kind": "sig", "conns": [["b1", "1"], ["U1", "GPIO5"]]},
                {"name": "I2C", "kind": "i2c", "conns": [["U1", "GPIO21/22"], ["oled", "SDA/SCL"]]},
                {"name": "SERVO", "conns": [["U1", "GPIO13"], ["s1", "PWM"]]},
                {"name": "LED again", "kind": "sig", "conns": [["d1", "A"], ["U1", "GPIO4"]]},
                {"name": "Half", "kind": "sig", "conns": [["U1", "GPIO14"]]},
                {"name": "Battery", "kind": "bat", "conns": [["bat", "+"], ["U1", "VIN"]]},
            ],
        }

    def test_every_value(self) -> None:
        b = export_wokwi_project(self._project())
        diagram = json.loads(b["diagram_json"])
        self.assertEqual(diagram["version"], 1)
        self.assertEqual(diagram["author"], "Pinbin (Desk Lamp)")
        self.assertEqual(diagram["editor"], "wokwi")
        self.assertEqual(diagram["dependencies"], {})
        self.assertTrue(b["diagram_json"].startswith('{\n  "version": 1,'))
        self.assertTrue(b["diagram_json"].endswith("}\n"))
        self.assertEqual(
            diagram["parts"],
            [
                {"type": "board-esp32-devkit-c-v4", "id": "U1", "top": 0, "left": 0, "attrs": {}},
                {"type": "wokwi-led", "id": "d1", "top": -20, "left": 290, "attrs": {"color": "red"}},
                {"type": "wokwi-pushbutton", "id": "b1", "top": -20, "left": 500, "attrs": {"color": "green"}},
                {"type": "board-ssd1306", "id": "oled", "top": 125, "left": 290, "attrs": {"i2cAddress": "0x3d"}},
                {"type": "wokwi-servo", "id": "s1", "top": 125, "left": 500, "attrs": {}},
            ],
        )
        self.assertEqual(
            diagram["connections"],
            [
                ["U1:4", "d1:A", "green", []],
                ["U1:GND.1", "d1:C", "black", []],
                ["U1:5", "b1:1.l", "green", []],
                ["U1:21", "oled:SDA", "blue", []],
                ["U1:22", "oled:SCL", "blue", []],
                ["U1:13", "s1:PWM", "green", []],
                ["b1:2.l", "U1:GND.1", "black", []],
                ["oled:GND", "U1:GND.1", "black", []],
                ["s1:GND", "U1:GND.1", "black", []],
            ],
        )
        self.assertEqual(b["project_id"], "p42")
        self.assertEqual(b["project_name"], "Desk Lamp")
        self.assertEqual(b["wokwi_board_type"], "board-esp32-devkit-c-v4")
        self.assertEqual(b["wokwi_new_url"], "https://wokwi.com/projects/new/esp32")
        self.assertEqual(b["code_language"], "arduino")
        self.assertEqual(b["code_filename"], "sketch.ino")
        self.assertEqual(b["code_source"], "void setup(){}\nvoid loop(){}\n")
        self.assertFalse(b["used_starter_code"])
        self.assertEqual(b["libraries"], ["Adafruit SSD1306", "Adafruit GFX Library", "Servo"])
        self.assertEqual(b["libraries_txt"], "Adafruit SSD1306\nAdafruit GFX Library\nServo\n")
        self.assertEqual(b["wokwi_toml"], "[wokwi]\nversion = 1\n# Exported from Pinbin: Desk Lamp\n# Board: board-esp32-devkit-c-v4 | Language: arduino\n")
        self.assertEqual(
            b["mapped_parts"],
            [
                {"ref": "U1", "name": "ESP32", "wokwi_type": "board-esp32-devkit-c-v4", "wokwi_id": "U1"},
                {"ref": "d1", "name": "Lamp", "wokwi_type": "wokwi-led", "wokwi_id": "d1"},
                {"ref": "b1", "name": "b1", "wokwi_type": "wokwi-pushbutton", "wokwi_id": "b1"},
                {"ref": "oled", "name": "Screen", "wokwi_type": "board-ssd1306", "wokwi_id": "oled"},
                {"ref": "s1", "name": "s1", "wokwi_type": "wokwi-servo", "wokwi_id": "s1"},
            ],
        )
        self.assertEqual([u["ref"] for u in b["unmapped_parts"]], ["bat", "x"])
        self.assertEqual(len(b["warnings"]), 3)
        self.assertIn("open end", b["warnings"][0])
        self.assertIn("cannot trace a return wire", b["warnings"][1])
        self.assertTrue(b["warnings"][2].startswith("Added 3 black GND wire(s) to U1:GND.1"))
        lines = b["readme"].splitlines()
        self.assertEqual(lines[0], "Desk Lamp — Wokwi Simulation Bundle (exported from Pinbin)")
        self.assertEqual(lines[1], "=" * 60)
        self.assertIn("1. Open a new Wokwi project for your board: https://wokwi.com/projects/new/esp32", lines)
        self.assertIn("3. Paste sketch.ino into the code tab (sketch.ino).", lines)
        self.assertIn("4. In Wokwi's Library Manager (or libraries.txt), add: Adafruit SSD1306, Adafruit GFX Library, Servo.", lines)
        self.assertIn("5. Press the green Play button to simulate!", lines)
        mapped = [l for l in lines if l.startswith("Mapped parts (5): ")]
        self.assertEqual(len(mapped), 1)
        self.assertIn("ESP32 (board-esp32-devkit-c-v4), Lamp (wokwi-led)", mapped[0])
        i = lines.index("Parts needing a stand-in or omitted:")
        self.assertTrue(lines[i + 1].startswith("- bat: Power/battery part omitted"))
        self.assertTrue(lines[i + 2].startswith("- x: Pinbin does not know which Wokwi part"))
        self.assertEqual(lines[lines.index("Notes:") + 1], "- " + b["warnings"][0])
        self.assertTrue(b["readme"].endswith("\n"))
        self.assertIn("Desk Lamp — Wokwi Simulation Bundle", lines[0])

    def test_micropython_board_without_ref_or_name(self) -> None:
        from tests.board_fixtures import pico_facts

        board = {"role": "mcu", "category": "Microcontrollers", "electrical_facts": pico_facts()}
        led = periph("d1", "led")
        proj = {"items": [board, led], "nets": [{"name": "L", "kind": "sig", "conns": [["mcu", "GP15"], ["d1", "A"]]}]}
        b = export_wokwi_project(proj)
        self.assertEqual(b["project_name"], "Pinbin Project")
        self.assertEqual(b["project_id"], "")
        self.assertEqual(b["code_language"], "micropython")  # from the board data's first language
        self.assertEqual(b["code_filename"], "main.py")
        self.assertEqual(b["wokwi_new_url"], "https://wokwi.com/projects/new/micropython-pi-pico")
        self.assertTrue(b["used_starter_code"])
        self.assertIn("from machine import Pin", b["code_source"])
        self.assertEqual(b["libraries"], [])
        self.assertEqual(b["libraries_txt"], "")
        diagram = json.loads(b["diagram_json"])
        self.assertEqual(diagram["parts"][0]["id"], "mcu")
        self.assertEqual(diagram["connections"][0], ["mcu:GP15", "d1:A", "green", []])
        self.assertIn("4. Press the green Play button to simulate!", b["readme"].splitlines())
        self.assertNotIn("Parts needing a stand-in or omitted:", b["readme"])
        self.assertFalse(export_wokwi_project(proj, include_starter_if_empty=False)["used_starter_code"])
        self.assertEqual(export_wokwi_project(proj, include_starter_if_empty=False)["code_source"], "")

    def test_saved_language_and_peripheral_without_board_pin(self) -> None:
        board = mcu(esp32_devkit_facts())
        a = periph("a", "led")
        b_ = periph("b", "led")
        proj = {"code_language": "micropython", "items": [board, a, b_], "nets": [{"name": "AB", "kind": "sig", "conns": [["a", "A"], ["b", "A"]]}]}
        b = export_wokwi_project(proj)
        self.assertEqual(b["code_language"], "micropython")
        self.assertEqual(b["wokwi_new_url"], "https://wokwi.com/projects/new/micropython-esp32")
        # Without the board on the wire, the first part is the start of each connection.
        self.assertIn(["a:A", "b:A", "green", []], json.loads(b["diagram_json"])["connections"])


class WokwiIdTests(unittest.TestCase):
    def test_ids_count_up_without_gaps(self) -> None:
        items = [mcu(esp32_devkit_facts()), periph("a b", "led"), periph("a_b", "led"), periph("a?b", "led"), periph("", "led"), periph("!!", "led")]
        b = export(items, [])
        self.assertEqual([p["id"] for p in json.loads(b["diagram_json"])["parts"]], ["mcu", "a_b", "a_b_2", "a_b_3", "p4"])
