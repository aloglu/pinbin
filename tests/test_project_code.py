"""Tests for Phase 1 Project Code analyzer, starter generator, DB storage, REST API, and MCP tools."""
from __future__ import annotations

import io
import json
import unittest
import zipfile

from app.project_code import analyze_project_code, build_wiring_summary, generate_starter_code
from app.wokwi import WokwiExportError, build_wokwi_zip_bytes, export_wokwi_project
from tests.board_fixtures import (
    esp32_c3_supermini_facts,
    esp32_devkit_facts,
    pico_facts,
    uno_facts,
    xiao_esp32c3_facts,
)


def _sample_esp32_project() -> dict:
    return {
        "id": "p-esp32",
        "name": "Desk Sensor",
        "code_language": "",
        "code_source": "",
        "items": [
            {
                "ref": "mcu",
                "role": "mcu",
                "name": "ESP32 30-pin",
                "label": "ESP32",
                "category": "Microcontrollers",
                "electrical_facts": esp32_devkit_facts(),
            },
            {
                "ref": "led1",
                "role": "periph",
                "name": "Status LED",
                "label": "Status LED",
                "category": "Passives",
                "electrical_facts": {"kind": "led", "hazards": []},
            },
            {
                "ref": "btn1",
                "role": "periph",
                "name": "Wake Button",
                "label": "Button",
                "category": "Prototyping",
                "electrical_facts": {"kind": "button", "hazards": []},
            },
            {
                "ref": "oled",
                "role": "periph",
                "name": "SSD1306 OLED",
                "label": "OLED",
                "category": "Displays",
                "electrical_facts": {"i2c": "0x3C", "kind": "display", "hazards": [], "wokwi_part": "board-ssd1306"},
            },
        ],
        "nets": [
            {"id": "net-led", "name": "LED_CTRL", "kind": "sig", "conns": [["mcu", "GPIO13"], ["led1", "A"]]},
            {"id": "net-btn", "name": "BTN_IN", "kind": "sig", "conns": [["mcu", "GPIO34"], ["btn1", "OUT"]]},
            {"id": "net-sda", "name": "I2C_SDA", "kind": "i2c", "conns": [["mcu", "GPIO21"], ["oled", "SDA"]]},
            {"id": "net-scl", "name": "I2C_SCL", "kind": "i2c", "conns": [["mcu", "GPIO22"], ["oled", "SCL"]]},
            {"id": "net-3v3", "name": "3V3", "kind": "v33", "conns": [["mcu", "3V3"], ["oled", "VCC"]]},
        ],
    }


def _sample_pico_project() -> dict:
    return {
        "id": "p-pico",
        "name": "Pico Blinker",
        "code_language": "",
        "code_source": "",
        "items": [
            {
                "ref": "mcu",
                "role": "mcu",
                "name": "Raspberry Pi Pico 2",
                "label": "Pico 2",
                "category": "Microcontrollers",
                "electrical_facts": pico_facts(),
            },
            {
                "ref": "led",
                "role": "periph",
                "name": "Green LED",
                "label": "Green LED",
                "category": "Passives",
                "electrical_facts": {"kind": "led", "color": "green", "hazards": []},
            },
        ],
        "nets": [
            {"id": "net-led", "name": "LED", "kind": "sig", "conns": [["mcu", "GP15"], ["led", "A"]]},
        ],
    }


def _sample_uno_project() -> dict:
    return {
        "id": "p-uno",
        "name": "Uno Reader",
        "code_language": "",
        "code_source": "",
        "items": [
            {
                "ref": "mcu",
                "role": "mcu",
                "name": "Arduino Uno",
                "label": "Uno",
                "category": "Microcontrollers",
                "electrical_facts": uno_facts(),
            },
            {
                "ref": "pot",
                "role": "periph",
                "name": "10k Potentiometer",
                "label": "Pot",
                "category": "Passives",
                "electrical_facts": {"kind": "potentiometer", "hazards": []},
            },
        ],
        "nets": [
            {"id": "net-pot", "name": "POT_WIPER", "kind": "sig", "conns": [["mcu", "A0"], ["pot", "SIG"]]},
        ],
    }


class ProjectCodeAnalyzerTests(unittest.TestCase):
    def test_wiring_summary_excludes_power_pins(self) -> None:
        summary = build_wiring_summary(_sample_esp32_project())
        self.assertEqual(summary["board_pin_data"], "unverified")  # a link alone is not evidence
        pins = [p["pin"] for p in summary["wired_pins"]]
        self.assertEqual(pins, ["GPIO13", "GPIO34", "GPIO21", "GPIO22"])
        self.assertNotIn("3V3", pins)

    def test_generate_arduino_starter_and_clean_audit(self) -> None:
        proj = _sample_esp32_project()
        gen = generate_starter_code(proj, language="arduino")
        self.assertEqual(gen["language"], "arduino")
        self.assertIn("#include <Wire.h>", gen["code"])
        self.assertIn("Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);", gen["code"])
        self.assertIn("0x3C", gen["code"])
        # Generated starter should match all 4 wired pins cleanly with 0 dangers
        self.assertTrue(gen["analysis"]["ok"])
        self.assertEqual(gen["analysis"]["matched_pin_count"], 4)
        self.assertEqual(gen["analysis"]["danger_count"], 0)

    def test_generate_micropython_starter_for_pico(self) -> None:
        proj = _sample_pico_project()
        gen = generate_starter_code(proj)
        self.assertEqual(gen["language"], "micropython")
        self.assertIn("PIN_GREEN_LED = 15", gen["code"])
        self.assertTrue(gen["analysis"]["ok"])
        self.assertEqual(gen["analysis"]["matched_pin_count"], 1)

    def test_detects_input_only_output_and_unwired_pin(self) -> None:
        proj = _sample_esp32_project()
        code = """
        #define BAD_OUT 34
        #define UNWIRED 14
        void setup() {
          pinMode(BAD_OUT, OUTPUT);
          digitalWrite(BAD_OUT, HIGH);
          pinMode(UNWIRED, OUTPUT);
          // digitalWrite(12, HIGH);  // commented out, must be ignored
        }
        """
        res = analyze_project_code(proj, code_source=code, code_language="arduino")
        self.assertFalse(res["ok"])
        codes = [i["code"] for i in res["issues"]]
        self.assertIn("input_only_output", codes)
        self.assertIn("unwired_pin", codes)
        self.assertNotIn("strapping_pin", codes)  # GPIO12 was commented out

    def test_uno_rejects_micropython(self) -> None:
        proj = _sample_uno_project()
        res = analyze_project_code(proj, code_source="from machine import Pin\np = Pin(0)", code_language="micropython")
        self.assertFalse(res["ok"])
        self.assertTrue(any(i["code"] == "unsupported_language" for i in res["issues"]))

    def test_micropython_symbol_resolution(self) -> None:
        proj = _sample_pico_project()
        code = """
        from machine import Pin
        LED_PIN = 15
        led = Pin(LED_PIN, Pin.OUT)
        """
        res = analyze_project_code(proj, code_source=code, code_language="micropython")
        self.assertTrue(res["ok"])
        self.assertEqual(res["matched_pin_count"], 1)
        self.assertEqual(res["pin_map"][0]["pin"], "GP15")
        self.assertTrue(res["pin_map"][0]["used_in_code"])

    def test_starter_handles_combined_i2c_spi_and_adc_nets(self) -> None:
        proj = {
            "id": "p-full",
            "name": "Full Rig",
            "code_language": "",
            "code_source": "",
            "items": [
                {"ref": "mcu", "role": "mcu", "name": "ESP32-C3 SuperMini", "category": "Microcontrollers", "electrical_facts": esp32_c3_supermini_facts()},
                {"ref": "oled", "role": "periph", "name": "SSD1306 OLED", "category": "Displays", "electrical_facts": {"i2c": "0x3C", "kind": "display", "hazards": [], "wokwi_part": "board-ssd1306"}},
                {"ref": "tft", "role": "periph", "name": "ST7789 Display", "category": "Displays", "electrical_facts": {"kind": "display", "hazards": []}},
                {"ref": "pot", "role": "periph", "name": "10k Potentiometer", "category": "Passives", "electrical_facts": {"kind": "potentiometer", "hazards": []}},
                {"ref": "led", "role": "periph", "name": "Status LED", "category": "Passives", "electrical_facts": {"kind": "led", "hazards": []}},
            ],
            "nets": [
                {"id": "n-i2c", "name": "I2C", "kind": "i2c", "conns": [["mcu", "GPIO8/9"], ["oled", "SDA/SCL"]]},
                {"id": "n-sck", "name": "SPI SCK", "kind": "spi", "conns": [["mcu", "GPIO4"], ["tft", "SCK"]]},
                {"id": "n-mosi", "name": "SPI MOSI", "kind": "spi", "conns": [["mcu", "GPIO6"], ["tft", "MOSI"]]},
                {"id": "n-cs", "name": "TFT CS", "kind": "spi", "conns": [["mcu", "GPIO7"], ["tft", "CS"]]},
                {"id": "n-pot", "name": "POT", "kind": "sig", "conns": [["mcu", "GPIO3"], ["pot", "SIG"]]},
                {"id": "n-led", "name": "LED", "kind": "sig", "conns": [["mcu", "GPIO10"], ["led", "A"]]},
            ],
        }
        gen_c = generate_starter_code(proj, language="arduino")
        self.assertIn("Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);", gen_c["code"])
        self.assertIn("SPI.begin(PIN_SPI_SCK,", gen_c["code"])
        self.assertIn("analogRead(", gen_c["code"])
        self.assertIn("digitalWrite(", gen_c["code"])
        self.assertEqual(gen_c["analysis"]["wired_pin_count"], 7)
        self.assertEqual(gen_c["analysis"]["matched_pin_count"], 7)

        gen_py = generate_starter_code(proj, language="micropython")
        self.assertIn("I2C(0, sda=Pin(PIN_I2C_SDA), scl=Pin(PIN_I2C_SCL)", gen_py["code"])
        self.assertIn("SPI(0,", gen_py["code"])
        self.assertIn(".read()", gen_py["code"])
        self.assertEqual(gen_py["analysis"]["wired_pin_count"], 7)
        self.assertEqual(gen_py["analysis"]["matched_pin_count"], 7)

    def test_uno_zero_arg_wire_spi_and_escaped_project_name(self) -> None:
        proj = {
            "id": "p-uno-bus",
            "name": 'Uno "Lab" \\ Test',
            "code_language": "",
            "code_source": "",
            "items": [
                {"ref": "mcu", "role": "mcu", "name": "Arduino Uno", "category": "Microcontrollers", "electrical_facts": uno_facts()},
                {"ref": "oled", "role": "periph", "name": "SSD1306 OLED", "category": "Displays", "electrical_facts": {"i2c": "0x3C", "kind": "display", "hazards": [], "wokwi_part": "board-ssd1306"}},
            ],
            "nets": [
                {"id": "n-i2c", "name": "I2C", "kind": "i2c", "conns": [["mcu", "A4/5"], ["oled", "SDA/SCL"]]},
            ],
        }
        gen = generate_starter_code(proj, language="arduino")
        self.assertIn('Serial.println("Uno \\"Lab\\" \\\\ Test started");', gen["code"])
        self.assertIn("Wire.begin();", gen["code"])
        self.assertEqual(gen["analysis"]["matched_pin_count"], 2)
        self.assertFalse(any(i["code"] == "unused_wired_pin" for i in gen["analysis"]["issues"]))

    def test_pico_micropython_adc_uses_read_u16(self) -> None:
        proj = _sample_pico_project()
        proj["items"].append({"ref": "pot", "role": "periph", "name": "10k Potentiometer", "category": "Passives", "electrical_facts": {"kind": "potentiometer", "hazards": []}})
        proj["nets"].append({"id": "n-pot", "name": "POT", "kind": "sig", "conns": [["mcu", "GP26"], ["pot", "SIG"]]})
        gen = generate_starter_code(proj, language="micropython")
        self.assertIn(".read_u16()", gen["code"])
        self.assertTrue(gen["analysis"]["ok"])

    def test_xiao_esp32c3_pin_aliases_and_validation(self) -> None:
        proj = {
            "id": "p-xiao",
            "name": "XIAO Watch",
            "code_language": "",
            "code_source": "",
            "items": [
                {
                    "ref": "mcu",
                    "role": "mcu",
                    "name": "Seeed Studio XIAO ESP32-C3",
                    "category": "Microcontrollers",
                    "electrical_facts": xiao_esp32c3_facts(),
                },
                {"ref": "oled", "role": "periph", "name": "1.3\" SH1106 OLED", "category": "Displays", "electrical_facts": {"i2c": "0x3C"}},
                {"ref": "btn", "role": "periph", "name": "6x6 Tactile Button", "category": "Prototyping"},
            ],
            "nets": [
                {"id": "n-sda", "name": "I2C SDA", "kind": "i2c", "conns": [["mcu", "D4"], ["oled", "SDA"]]},
                {"id": "n-scl", "name": "I2C SCL", "kind": "i2c", "conns": [["mcu", "D5"], ["oled", "SCL"]]},
                {"id": "n-btn", "name": "Wake Button", "kind": "sig", "wake": True, "conns": [["mcu", "D1"], ["btn", "OUT"]]},
            ],
        }
        summary = build_wiring_summary(proj)
        self.assertEqual(summary["board_pin_data"], "unverified")  # a link alone is not evidence
        # D4 -> GPIO6, D5 -> GPIO7, D1 -> GPIO3, read from the board's pin data
        self.assertEqual([p["pin"] for p in summary["wired_pins"]], ["GPIO6", "GPIO7", "GPIO3"])
        gen = generate_starter_code(proj, language="arduino")
        self.assertTrue(gen["analysis"]["ok"])
        self.assertEqual(gen["analysis"]["matched_pin_count"], 3)
        self.assertEqual(gen["analysis"]["danger_count"], 0)

    def test_board_without_pin_data_is_reported_not_guessed(self) -> None:
        proj = _sample_esp32_project()
        proj["items"][0]["electrical_facts"] = {"logic": "v33"}
        summary = build_wiring_summary(proj)
        self.assertEqual(summary["board_pin_data"], "missing")
        # Pin names pass through unchanged: Pinbin does not translate them without data.
        self.assertEqual([p["pin"] for p in summary["wired_pins"]], ["GPIO13", "GPIO34", "GPIO21", "GPIO22"])
        res = analyze_project_code(proj, code_source="void setup(){ pinMode(34, OUTPUT); }", code_language="arduino")
        codes = [i["code"] for i in res["issues"]]
        self.assertIn("board_pin_data_missing", codes)
        # Without data, Pinbin must not claim that GPIO34 is input-only.
        self.assertNotIn("input_only_output", codes)
        gen = generate_starter_code({**proj, "nets": []}, language="arduino")
        self.assertNotIn("PIN_LED", gen["code"])  # no guessed LED pin

    def test_board_without_sources_is_unverified(self) -> None:
        proj = _sample_esp32_project()
        facts = esp32_devkit_facts()
        facts.pop("sources")
        proj["items"][0]["electrical_facts"] = facts
        self.assertEqual(build_wiring_summary(proj)["board_pin_data"], "unverified")
        res = analyze_project_code(proj, code_source="", code_language="arduino")
        self.assertIn("board_pin_data_unverified", [i["code"] for i in res["issues"]])

    def test_board_data_says_no_builtin_led(self) -> None:
        proj = {
            "id": "p-x",
            "name": "Bare XIAO",
            "items": [{"ref": "mcu", "role": "mcu", "name": "XIAO", "category": "Microcontrollers", "electrical_facts": xiao_esp32c3_facts()}],
            "nets": [],
        }
        gen = generate_starter_code(proj, language="arduino")
        self.assertNotIn("PIN_LED", gen["code"])
        self.assertIn("No built-in LED in this board's data", gen["code"])


class WokwiExportTests(unittest.TestCase):
    def test_esp32_wokwi_diagram_and_auto_ground(self) -> None:
        proj = _sample_esp32_project()
        bundle = export_wokwi_project(proj, code_language="arduino")
        self.assertEqual(bundle["wokwi_board_type"], "board-esp32-devkit-c-v4")
        self.assertEqual(bundle["code_filename"], "sketch.ino")
        self.assertTrue(bundle["used_starter_code"])
        types = {p["id"]: p["type"] for p in bundle["diagram"]["parts"]}
        self.assertEqual(types["mcu"], "board-esp32-devkit-c-v4")
        self.assertEqual(types["led1"], "wokwi-led")
        self.assertEqual(types["btn1"], "wokwi-pushbutton")
        self.assertEqual(types["oled"], "board-ssd1306")

        conns = {(c[0], c[1]) for c in bundle["diagram"]["connections"]}
        self.assertIn(("mcu:13", "led1:A"), conns)
        self.assertIn(("mcu:21", "oled:SDA"), conns)
        self.assertIn(("mcu:22", "oled:SCL"), conns)
        # Auto-grounding adds GND wires for mapped peripherals
        self.assertTrue(any("GND.1" in (a + b) and "led1:C" in (a + b) for a, b in conns))

    def test_pico_micropython_zip_bundle(self) -> None:
        proj = _sample_pico_project()
        proj["code_language"] = "micropython"
        proj["code_source"] = "from machine import Pin\nled = Pin(15, Pin.OUT)\nled.on()\n"
        bundle = export_wokwi_project(proj)
        self.assertEqual(bundle["wokwi_board_type"], "board-pi-pico")
        self.assertEqual(bundle["code_filename"], "main.py")
        self.assertFalse(bundle["used_starter_code"])

        zbytes = build_wokwi_zip_bytes(bundle)
        with zipfile.ZipFile(io.BytesIO(zbytes), "r") as zf:
            names = set(zf.namelist())
            self.assertEqual(names, {"diagram.json", "main.py", "wokwi.toml", "README.txt"})
            parsed = json.loads(zf.read("diagram.json").decode("utf-8"))
            self.assertEqual(parsed["editor"], "wokwi")
            self.assertEqual(zf.read("main.py").decode("utf-8"), proj["code_source"])

    def test_unmapped_exotic_part_is_reported_cleanly(self) -> None:
        proj = _sample_uno_project()
        proj["items"].append(
            {
                "ref": "rfid",
                "role": "periph",
                "name": "RC522 RFID Reader",
                "label": "RC522",
                "category": "Sensors",
            }
        )
        bundle = export_wokwi_project(proj, code_language="micropython")
        # Uno falls back to Arduino C++ with a warning
        self.assertEqual(bundle["code_language"], "arduino")
        self.assertEqual(bundle["code_filename"], "sketch.ino")
        self.assertTrue(any(u["ref"] == "rfid" for u in bundle["unmapped_parts"]))
        self.assertTrue(any("runs only Arduino C++" in w for w in bundle["warnings"]))

    def test_wokwi_combined_multi_pin_net_exports_all_wires(self) -> None:
        proj = {
            "id": "p-c3-i2c",
            "name": "C3 OLED",
            "code_language": "arduino",
            "code_source": "",
            "items": [
                {"ref": "mcu", "role": "mcu", "name": "ESP32-C3 SuperMini", "category": "Microcontrollers", "electrical_facts": esp32_c3_supermini_facts()},
                {"ref": "oled", "role": "periph", "name": "SSD1306 OLED", "category": "Displays", "electrical_facts": {"i2c": "0x3C", "kind": "display", "hazards": [], "wokwi_part": "board-ssd1306"}},
            ],
            "nets": [
                {"id": "n-i2c", "name": "I2C", "kind": "i2c", "conns": [["mcu", "GPIO8/9"], ["oled", "SDA/SCL"]]},
            ],
        }
        bundle = export_wokwi_project(proj, code_language="arduino")
        conns = {(c[0], c[1]) for c in bundle["diagram"]["connections"]}
        self.assertIn(("mcu:8", "oled:SDA"), conns)
        self.assertIn(("mcu:9", "oled:SCL"), conns)

    def test_wokwi_part_comes_from_data_not_name(self) -> None:
        proj = _sample_esp32_project()
        # A name that says "OLED" is not enough: without wokwi_part the display is reported, not guessed.
        proj["items"][3]["electrical_facts"] = {"i2c": "0x3C", "kind": "display", "hazards": []}
        bundle = export_wokwi_project(proj, code_language="arduino")
        self.assertTrue(any(u["ref"] == "oled" for u in bundle["unmapped_parts"]))
        # A generic stand-in is used only for simple kinds, chosen from kind, not from the name.
        self.assertEqual({p["id"]: p["type"] for p in bundle["diagram"]["parts"]}["led1"], "wokwi-led")

    def test_wokwi_needs_board_type_in_data(self) -> None:
        proj = _sample_esp32_project()
        proj["items"][0]["electrical_facts"].pop("wokwi_board")
        with self.assertRaises(WokwiExportError):
            export_wokwi_project(proj, code_language="arduino")

    def test_esp32_s3_wokwi_export(self) -> None:
        proj = _sample_esp32_project()
        proj["items"][0]["electrical_facts"]["wokwi_board"] = "board-esp32-s3-devkitc-1"
        bundle = export_wokwi_project(proj, code_language="arduino")
        self.assertEqual(bundle["wokwi_board_type"], "board-esp32-s3-devkitc-1")
        self.assertEqual(bundle["wokwi_new_url"], "https://wokwi.com/projects/new/esp32-s3")


class ButtonWiringTests(unittest.TestCase):
    def test_button_output_even_when_every_pin_matches(self):
        project = _sample_pico_project()
        project["items"].append({"ref": "key", "electrical_facts": {"kind": "button"}})
        project["nets"].append({"id": "key-wire", "kind": "sig", "conns": [["mcu", "GP14"], ["key", "1"]]})
        for lang, drive, read in [
            ("arduino", "pinMode(14, OUTPUT);", "pinMode(14, INPUT_PULLUP);"),
            ("micropython", "Pin(14, Pin.OUT)", "Pin(14, Pin.IN, Pin.PULL_UP)"),
            ("micropython", "PWM(Pin(14))", "Pin(14, Pin.IN)"),
        ]:
            other = "pinMode(15, OUTPUT);" if lang == "arduino" else "Pin(15, Pin.OUT)"
            safe = analyze_project_code(project, other + "\n" + read, lang)
            assert not any(i["code"] == "button_output" for i in safe["issues"])
            result = analyze_project_code(project, "\n".join([other, read, drive]), lang)
            assert result["matched_pin_count"] == result["wired_pin_count"] == 2
            assert not result["ok"]
            assert [i for i in result["issues"] if i["code"] == "button_output"] == [{
                "severity": "danger", "code": "button_output",
                "title": "Check the output on button pin GP14",
                "body": "Line 3 can drive this pin. A button can connect it to ground or power. Keep power off. Check the wire and set the button pin to input.",
                "line": 3, "pin": "GP14", "net_id": "key-wire", "node_refs": ["mcu", "key"],
            }]


if __name__ == "__main__":
    unittest.main()
