"""Board data (electrical_facts of a board), part classification, glossary concepts and fact feedback.

These tests check the STRUCTURE rules: which values the server keeps, which it drops, and how pin names map.
No test here states a fact about a real product.
"""
from __future__ import annotations

import unittest

from app.boards import board_spec, normalize_board_facts, normalize_pin, pin_literal
from app.facts_check import facts_feedback, merge_fact_updates
from app.glossary_concepts import (
    concept_label,
    concepts_of_item,
    concepts_of_project,
    normalize_concepts,
    terms_for_concepts,
)
from app.part_facts import (
    has_hazard,
    hazards_known,
    is_electrical,
    normalize_covers,
    normalize_part_kind_facts,
    pin_kind,
    pin_role,
    unclassified,
)


class NormalizeBoardFactsTests(unittest.TestCase):
    def test_pins_keep_only_valid_fields(self) -> None:
        clean = normalize_board_facts(
            {
                "pins": [
                    "not a dict",
                    {"label": "", "kind": "io"},
                    {"label": "d1", "gpio": "gpio3", "also": ["io3", "D1", "GPIO3", "x y z"], "side": "l", "kind": "IO",
                     "role": "I2C_SDA", "note": " Free to use. ", "adc": True, "wake": "yes"},
                    {"label": "D1", "kind": "io"},  # same label again: dropped
                    {"label": "D2", "gpio": "D2", "kind": "strap", "role": "flux_capacitor", "side": "middle"},
                    {"label": "D3"},  # no kind: dropped, because a pin type is a safety fact
                    {"label": "D3", "kind": "magic"},
                    {"label": "D4", "kind": "inp", "also": "not a list"},
                ]
            }
        )
        pins = clean["pins"]
        self.assertEqual([p["label"] for p in pins], ["D1", "D2", "D4"])
        d1 = pins[0]
        self.assertEqual(d1["gpio"], "GPIO3")
        self.assertEqual(d1["also"], ["IO3"])
        self.assertEqual(d1["side"], "L")
        self.assertEqual(d1["kind"], "io")
        self.assertEqual(d1["role"], "i2c_sda")
        self.assertEqual(d1["note"], "Free to use.")
        self.assertTrue(d1["adc"])
        self.assertNotIn("wake", d1)
        d2 = pins[1]
        self.assertNotIn("gpio", d2)
        self.assertNotIn("role", d2)
        self.assertNotIn("side", d2)

    def test_unverified_accepts_every_fact_key(self) -> None:
        from app.db import _normalize_electrical_facts

        got = _normalize_electrical_facts({"unverified": ["i2c", "i2c_default", "max_charge_ma", "pins", "i2c", "nonsense", "I2C!"]})
        self.assertEqual(got["unverified"], ["i2c", "i2c_default", "max_charge_ma", "pins"])
        msgs = facts_feedback({"unverified": ["i2c", "nonsense"]})
        self.assertTrue(any("nonsense" in m for m in msgs), msgs)

    def test_repeated_labels_keep_their_header_positions(self) -> None:
        pins = [
            {"label": "GP0", "kind": "io", "side": "L"},
            {"label": "GND", "kind": "gnd", "side": "L"},
            {"label": "GP1", "kind": "io", "side": "L"},
            {"label": "gnd", "kind": "gnd", "side": "L"},
            {"label": "GND", "kind": "io", "side": "R"},  # same label, other kind: a contradiction
            {"label": "GP1", "kind": "io", "side": "R"},  # a repeated signal label: a copy mistake
            {"label": "3V3", "kind": "v33", "side": "R"},
            {"label": "3V3", "kind": "v33", "side": "R"},
        ]
        got = [(p["label"], p["kind"], p["side"]) for p in normalize_board_facts({"pins": pins})["pins"]]
        self.assertEqual(
            got,
            [("GP0", "io", "L"), ("GND", "gnd", "L"), ("GP1", "io", "L"), ("GND", "gnd", "L"), ("3V3", "v33", "R"), ("3V3", "v33", "R")],
        )

    def test_no_valid_pins_gives_no_pins_key(self) -> None:
        self.assertNotIn("pins", normalize_board_facts({"pins": [{"label": "X"}]}))

    def test_board_level_fields(self) -> None:
        clean = normalize_board_facts(
            {
                "usb": "TOP",
                "pin_prefix": "gp",
                "i2c_default": {"sda": "gp4", "scl": "gp5", "extra": "x"},
                "spi_default": {"sck": "", "miso": None},
                "builtin_led": "None",
                "languages": ["Arduino", "basic", "micropython", "arduino"],
                "wire_begin_pins": True,
                "spi_begin_pins": "yes",
                "mpy_adc_read": "READ_U16",
                "wokwi_board": "Board-Pi-Pico",
                "adc_bits": "12",
            }
        )
        self.assertEqual(clean["usb"], "top")
        self.assertEqual(clean["pin_prefix"], "GP")
        self.assertEqual(clean["i2c_default"], {"sda": "GP4", "scl": "GP5"})
        self.assertNotIn("spi_default", clean)
        self.assertEqual(clean["builtin_led"], "none")
        self.assertEqual(clean["languages"], ["arduino", "micropython"])
        self.assertTrue(clean["wire_begin_pins"])
        self.assertNotIn("spi_begin_pins", clean)
        self.assertEqual(clean["mpy_adc_read"], "read_u16")
        self.assertEqual(clean["wokwi_board"], "board-pi-pico")
        self.assertEqual(clean["adc_bits"], 12)

    def test_bad_board_level_values_are_dropped(self) -> None:
        clean = normalize_board_facts(
            {"usb": "left", "pin_prefix": "TOOLONGPREFIX", "builtin_led": "GP25", "languages": ["basic"],
             "mpy_adc_read": "read_volts", "wokwi_board": "x", "adc_bits": 40}
        )
        self.assertEqual(clean, {"builtin_led": "GP25"})
        self.assertNotIn("adc_bits", normalize_board_facts({"adc_bits": "twelve"}))
        self.assertEqual(normalize_board_facts({"pin_prefix": ""})["pin_prefix"], "")


class BoardSpecTests(unittest.TestCase):
    def _spec(self, **extra):
        facts = {
            "pins": [
                {"label": "D0", "gpio": "GPIO2", "kind": "strap", "wake": True, "adc": True},
                {"label": "D1", "gpio": "GPIO3", "kind": "io", "also": ["IO3"]},
                {"label": "TX", "gpio": "GPIO21", "kind": "ser"},
                {"label": "A0", "kind": "inp"},
                {"label": "3V3", "kind": "v33"},
                {"kind": "io"},
            ],
            "pin_prefix": "GPIO",
            "i2c_default": {"sda": "D0", "scl": "D1"},
            "spi_default": {"sck": "D0", "miso": "D1", "mosi": "TX"},
            "builtin_led": "D1",
            "strap": ["IO3"],
            "wake": ["D9"],
            "sources": ["https://example.test"],
            **extra,
        }
        return board_spec({"name": "Fixture", "electrical_facts": facts, "source_check": {"read": True, "facts": {"pins": "found"}}})

    def test_sets_and_defaults(self) -> None:
        s = self._spec()
        self.assertEqual(s.title, "Fixture")
        self.assertEqual(s.alias_map["IO3"], "GPIO3")
        self.assertEqual(s.input_only, {"A0"})
        self.assertEqual(s.strap, {"GPIO2", "GPIO3"})  # GPIO3 from the older separate list
        self.assertEqual(s.serial, {"GPIO21"})
        self.assertEqual(s.power, {"3V3"})
        self.assertEqual(s.adc, {"GPIO2"})
        self.assertEqual(s.wake, {"GPIO2"})
        self.assertEqual(s.default_i2c, ("GPIO2", "GPIO3"))
        self.assertEqual(s.default_spi, ("GPIO2", "GPIO3", "GPIO21"))
        self.assertEqual(s.builtin_led, "GPIO3")
        self.assertTrue(s.verified)

    def test_link_alone_and_stale_check_do_not_confirm_pins(self) -> None:
        item = {"electrical_facts": {"pins": [{"label": "P", "kind": "io"}], "sources": ["https://example.test/"]}}
        self.assertFalse(board_spec(item).verified)
        for check in [{"read": True, "stale": True, "facts": {"pins": "found"}},
                      {"read": False, "facts": {"pins": "found"}}, {"read": True, "facts": {"pins": "not_found"}}]:
            self.assertFalse(board_spec({**item, "source_check": check}).verified)
        self.assertFalse(self._spec(unverified=["pins"]).verified)
        self.assertFalse(self._spec(sources=[]).verified)

    def test_unverified_and_no_led(self) -> None:
        s = self._spec(builtin_led="none", unverified=["pins"], sources=[])
        self.assertEqual(s.builtin_led, "")
        self.assertFalse(s.verified)

    def test_no_pins_no_spec(self) -> None:
        self.assertIsNone(board_spec({"electrical_facts": {"pins": []}}))
        self.assertIsNone(board_spec(None))
        self.assertIsNone(board_spec({"electrical_facts": "bad"}))

    def test_normalize_pin(self) -> None:
        s = self._spec()
        self.assertEqual(normalize_pin("d1", s), "GPIO3")
        self.assertEqual(normalize_pin("LED_BUILTIN", s), "GPIO3")
        self.assertEqual(normalize_pin("SDA", s), "GPIO2")
        self.assertEqual(normalize_pin("SCL", s), "GPIO3")
        self.assertEqual(normalize_pin("3", s), "GPIO3")
        self.assertEqual(normalize_pin("7", s), "GPIO7")
        self.assertEqual(normalize_pin("XYZ", s), "XYZ")
        self.assertIsNone(normalize_pin("  ", s))
        self.assertEqual(normalize_pin("'d1'", None), "D1")
        no_led = self._spec(builtin_led="none")
        self.assertIsNone(normalize_pin("LED_BUILTIN", no_led))

    def test_pin_literal(self) -> None:
        self.assertEqual(pin_literal("A0", "arduino"), "A0")
        self.assertEqual(pin_literal("A0", "micropython"), '"A0"')  # a pin name as text
        self.assertEqual(pin_literal("GPIO21", "arduino"), "21")
        self.assertEqual(pin_literal("GP25", "micropython"), "25")
        self.assertEqual(pin_literal("LED", "micropython"), '"LED"')


class PartFactsTests(unittest.TestCase):
    def test_kind_facts(self) -> None:
        clean = normalize_part_kind_facts(
            {"kind": "LED", "hazards": ["HEAT", "unicorn", "heat"], "color": "Red", "wokwi_part": "wokwi-led"}
        )
        self.assertEqual(clean, {"kind": "led", "hazards": ["heat"], "color": "red", "wokwi_part": "wokwi-led"})
        self.assertEqual(normalize_part_kind_facts({"kind": "spaceship", "color": "x", "wokwi_part": "A"}), {})

    def test_helpers(self) -> None:
        self.assertFalse(hazards_known(None))
        self.assertFalse(has_hazard({"electrical_facts": "bad"}, "heat"))
        self.assertFalse(is_electrical(None))
        self.assertFalse(is_electrical({"role": "material"}))
        self.assertFalse(is_electrical({"electrical_facts": {"kind": "tool"}}))
        self.assertEqual(unclassified(None), [])
        self.assertEqual(unclassified({"electrical_facts": {}}), ["kind", "hazards"])
        self.assertEqual(unclassified({"electrical_facts": {"kind": "wire"}}), [])
        item = {"electrical_facts": {"pins": [{"label": "SDA", "gpio": "GPIO4", "also": ["IO4"], "kind": "io", "role": "i2c_sda"}]}}
        self.assertEqual(pin_role(item, "io4"), "i2c_sda")
        self.assertEqual(pin_kind(item, "GPIO4"), "io")
        self.assertEqual(pin_kind(item, "SCL"), "")
        self.assertEqual(pin_role(item, ""), "")

    def test_covers(self) -> None:
        self.assertEqual(normalize_covers("Shorts"), ["shorts"])
        self.assertEqual(normalize_covers(["heat", "nope", "heat"]), ["heat"])
        self.assertEqual(normalize_covers(5), [])


class GlossaryConceptTests(unittest.TestCase):
    def test_normalize_from_text_and_bad_types(self) -> None:
        self.assertEqual(normalize_concepts("kind:led, ,hazard:heat"), (["kind:led", "hazard:heat"], []))
        self.assertEqual(normalize_concepts(7), ([], []))

    def test_labels(self) -> None:
        self.assertEqual(concept_label("fact:mah"), "Fact: battery capacity")
        self.assertEqual(concept_label("interface:can"), "Interface: CAN")
        self.assertEqual(concept_label("topic:charge_current"), "Safety topic: charge current")
        self.assertEqual(concept_label("pin_role:i2c_sda"), "Pin role: i2c sda")

    def test_item_and_project_concepts(self) -> None:
        self.assertEqual(concepts_of_item(None), [])
        self.assertEqual(concepts_of_item({"electrical_facts": {"kind": "other", "pins": ["bad", {"kind": "nc"}]}}), [])
        proj = {"checks": [{"covers": ["shorts"]}, "bad"]}
        got = concepts_of_project(proj, [{"electrical_facts": {"kind": "led"}}])
        self.assertEqual(got, ["kind:led", "topic:shorts"])

    def test_terms_for_concepts(self) -> None:
        gl = [{"id": "a", "concepts": ["kind:led"]}, {"id": "b", "concepts": []}]
        self.assertEqual([t["id"] for t in terms_for_concepts(["kind:led"], gl)], ["a"])


class FactsFeedbackTests(unittest.TestCase):
    def test_merge(self) -> None:
        self.assertEqual(merge_fact_updates({"vin": [3, 5]}, "x"), "x")
        self.assertEqual(merge_fact_updates({"vin": [3, 5], "ma": 10}, {"ma": None, "vin": "bad", "io": 3.6}), {"vin": [3, 5], "io": 3.6})

    def test_feedback(self) -> None:
        self.assertEqual(facts_feedback(None), [])
        self.assertEqual(facts_feedback("text"), ["electrical_facts must be an object; nothing was saved."])
        msgs = facts_feedback({"color_of_sky": 1, "ma": "lots", "hazards": ["heat", "unicorn"], "pins": [{"label": "X"}, "bad"], "vin": None})
        self.assertTrue(any("color_of_sky is not a Pinbin fact key" in m for m in msgs))
        self.assertTrue(any("ma = 'lots' is not valid" in m for m in msgs))
        self.assertTrue(any("hazards: ['unicorn'] not valid" in m for m in msgs))
        self.assertTrue(any("pins = " in m and "is not valid" in m for m in msgs))  # no valid pin: one message
        msgs = facts_feedback({"pins": [{"label": "D1", "kind": "io"}, {"label": "X"}, "bad"]})
        self.assertEqual(sum("pins entry" in m for m in msgs), 2)
        # Repeated GND pins are all saved (no message); a repeated label with another kind is reported.
        msgs = facts_feedback({"pins": [{"label": "GND", "kind": "gnd"}, {"label": "GND", "kind": "gnd"}, {"label": "GND", "kind": "io"},
                                        {"label": "D1", "kind": "io"}, {"label": "D1", "kind": "io"}]})
        self.assertEqual(len(msgs), 2, msgs)
        self.assertIn("already a pin of kind 'gnd'", msgs[0])
        self.assertIn("the label D1 is already a pin of kind 'io'", msgs[1])


if __name__ == "__main__":
    unittest.main()


class UploadAndHeaderFactsTests(unittest.TestCase):
    def test_upload_facts(self) -> None:
        clean = normalize_board_facts({
            "arduino_board": "  XIAO_ESP32C3 ", "arduino_core": "esp32 by Espressif Systems",
            "arduino_core_url": "https://example.test/x.json", "upload_mode": "HOLD_BOOT_PLUG", "boot_button": "boot",
            "micropython_install": "UF2", "micropython_url": "https://example.test/mp",
        })
        self.assertEqual(clean, {
            "arduino_board": "XIAO_ESP32C3", "arduino_core": "esp32 by Espressif Systems",
            "arduino_core_url": "https://example.test/x.json", "upload_mode": "hold_boot_plug", "boot_button": "BOOT",
            "micropython_install": "uf2", "micropython_url": "https://example.test/mp",
        })
        bad = normalize_board_facts({
            "arduino_board": "x" * 61, "arduino_core": "<script>", "arduino_core_url": "ftp://x",
            "upload_mode": "magic", "boot_button": "a b c", "micropython_install": "pip", "micropython_url": "nope",
        })
        self.assertEqual(bad, {})

    def test_headers(self) -> None:
        self.assertEqual(normalize_part_kind_facts({"headers": "Loose"}), {"headers": "loose"})
        self.assertEqual(normalize_part_kind_facts({"headers": "half"}), {})


class SanityTests(unittest.TestCase):
    def test_each_rule(self) -> None:
        from app.facts_check import fact_sanity_warnings as w

        self.assertEqual(w({}), [])
        self.assertEqual(w(None), [])
        self.assertTrue(any("outside the normal 7-bit address range" in m for m in w({"i2c": "0x78"})))
        self.assertTrue(any("outside" in m for m in w({"i2c": "0x07"})))
        self.assertEqual(w({"i2c": "0x08"}), [])
        self.assertEqual(w({"i2c": "0x77"}), [])
        self.assertTrue(any("logic is 'v33' but io is 5 V" in m for m in w({"logic": "v33", "io": 5})))
        self.assertEqual(w({"logic": "v33", "io": 3.6}), [])
        self.assertTrue(any("logic is 'v5' but io is 3.3 V" in m for m in w({"logic": "v5", "io": 3.3})))
        self.assertEqual(w({"logic": "v5", "io": 5.5}), [])
        self.assertTrue(any("more than 2C" in m for m in w({"mah": 500, "max_charge_ma": 1001})))
        self.assertEqual(w({"mah": 500, "max_charge_ma": 1000}), [])
        self.assertTrue(any("hazards does not include 'charger'" in m for m in w({"charge_ma": 500, "hazards": []})))
        self.assertEqual(w({"charge_ma": 500, "hazards": ["charger"]}), [])

    def test_pin_list_rules(self) -> None:
        from app.facts_check import fact_sanity_warnings as w

        pins = [{"label": "D0", "gpio": "GPIO2", "kind": "io", "side": "L"}, {"label": "D1", "gpio": "GPIO2", "kind": "io", "side": "L"}, {"label": "GND", "kind": "gnd", "side": "R"}]
        msgs = w({"kind": "mcu", "pins": pins, "strap": ["GPIO9", "d0"], "wake": ["D7"], "i2c_default": {"sda": "D0", "scl": "D9"},
                  "builtin_led": "D8", "header_spacing": 6}, label="Board: ")
        self.assertIn("Board: electrical_facts.pins D0 and D1 both use GPIO2. Check the pin map.", msgs)
        self.assertIn("Board: electrical_facts.strap lists GPIO9, which is not in the pin list. Check the pin map.", msgs)
        self.assertIn("Board: electrical_facts.wake lists D7, which is not in the pin list. Check the pin map.", msgs)
        self.assertIn("Board: electrical_facts.i2c_default.scl = D9 is not in the pin list. Check the pin map.", msgs)
        self.assertIn("Board: electrical_facts.builtin_led = D8 is not in the pin list. Check the pin map.", msgs)
        self.assertEqual(len(msgs), 5)
        no_gnd = w({"kind": "mcu", "pins": [{"label": "D0", "kind": "io", "side": "L"}], "header_spacing": 6, "builtin_led": "none"})
        self.assertTrue(any("has no GND pin" in m for m in no_gnd))
        self.assertTrue(any("does not have pins on both sides" in m for m in no_gnd))
        self.assertEqual(w({"kind": "module", "pins": [{"label": "D0", "kind": "io"}]}), [])

    def test_fixture_board_is_clean(self) -> None:
        from app.facts_check import fact_sanity_warnings as w
        from tests.board_fixtures import xiao_esp32c3_facts

        self.assertEqual(w({**xiao_esp32c3_facts(), "kind": "mcu"}), [])
