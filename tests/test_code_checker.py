"""Code checker and starter code: comment handling, pin references, the board-pin audit and data-only pin directions.

Board pins come from tests/board_fixtures.py. The expected pin facts in these tests are the fixture's own data
(for example: on the ESP32 fixture GPIO34..39 are input-only and GPIO1/GPIO3 are the USB serial pins).
"""
from __future__ import annotations

import unittest
from typing import Any

from app.boards import board_spec
from app.project_code import (
    _bus_line,
    _pin_direction,
    _slug_const,
    _strip_comments_preserve_lines,
    analyze_project_code,
    default_language_for_project,
    extract_code_pin_references,
    find_project_mcu,
    generate_starter_code,
    normalize_pin_name,
)
from tests.board_fixtures import esp32_devkit_facts, pico_facts, uno_facts, xiao_esp32c3_facts


def mcu(facts: dict | None, ref: str = "mcu", **extra: Any) -> dict:
    return {"ref": ref, "role": "mcu", "name": "Board", "category": "Microcontrollers", "electrical_facts": facts or {}, "source_check": {"read": True, "facts": {"pins": "found"}}, **extra}


def periph(ref: str, kind: str = "", name: str = "", pins: list | None = None, **facts: Any) -> dict:
    f: dict[str, Any] = {"hazards": []}
    if kind:
        f["kind"] = kind
    if pins is not None:
        f["pins"] = pins
    f.update(facts)
    return {"ref": ref, "role": "periph", "name": name or ref, "category": "Modules", "electrical_facts": f}


def project(items: list, nets: list, **extra: Any) -> dict:
    return {"id": "p", "name": "Test", "code_language": "", "code_source": "", "items": items, "nets": nets, **extra}


def refs(code: str, lang: str, facts: dict | None) -> list[tuple[int, str, str]]:
    spec = board_spec(mcu(facts)) if facts else None
    return [(r["line"], r["pin"], r["mode"]) for r in extract_code_pin_references(code, lang, spec)]


def codes(analysis: dict) -> list[str]:
    return [i["code"] for i in analysis["issues"]]


class CommentTests(unittest.TestCase):
    def test_arduino_comments_and_strings(self) -> None:
        code = 'int a = 1; // pinMode(4, OUTPUT)\nchar* s = "// not a comment";\n/* start\npinMode(5, OUTPUT);\nend */ int b;\nchar c = \'\\\'\';'
        out = _strip_comments_preserve_lines(code, "arduino")
        self.assertEqual(len(out), 6)
        self.assertEqual(out[0].strip(), "int a = 1;")
        self.assertIn('"// not a comment"', out[1])
        self.assertEqual(out[2].strip(), "")
        self.assertEqual(out[3], "")
        self.assertEqual(out[4].strip(), "int b;")
        self.assertIn("'\\''", out[5])

    def test_micropython_comments_strings_and_triple_quotes(self) -> None:
        code = 'x = 1  # Pin(4)\ns = "# not a comment"\n"""doc\nPin(5, Pin.OUT)\n"""\nt = \'a\\\'b\'\ny = 2'
        out = _strip_comments_preserve_lines(code, "micropython")
        self.assertEqual(len(out), 7)
        self.assertEqual(out[0].strip(), "x = 1")
        self.assertIn('"# not a comment"', out[1])
        self.assertEqual(out[3], "")
        self.assertIn("'a\\'b'", out[5])
        self.assertEqual(out[6], "y = 2")

    def test_commented_pin_is_not_a_reference(self) -> None:
        self.assertEqual(refs("// digitalWrite(GPIO4, HIGH);\n/* pinMode(GPIO5, OUTPUT); */", "arduino", esp32_devkit_facts()), [])
        self.assertEqual(refs("# Pin(4, Pin.OUT)", "micropython", esp32_devkit_facts()), [])


class BoardChoiceTests(unittest.TestCase):
    def test_mcu_by_role_then_category_then_first(self) -> None:
        a = {"ref": "a", "role": "periph", "category": "Modules"}
        b = {"ref": "b", "role": "periph", "category": "Microcontrollers"}
        c = {"ref": "c", "role": "mcu", "category": "Modules"}
        self.assertEqual(find_project_mcu({"items": [a, b, c]})["ref"], "c")
        self.assertEqual(find_project_mcu({"items": [a, b]})["ref"], "b")
        self.assertEqual(find_project_mcu({"items": [a]})["ref"], "a")
        self.assertIsNone(find_project_mcu({"items": []}))

    def test_default_language(self) -> None:
        self.assertEqual(default_language_for_project({"code_language": "micropython", "items": []}), "micropython")
        self.assertEqual(default_language_for_project({"items": [mcu(pico_facts())]}), "micropython")
        self.assertEqual(default_language_for_project({"items": [mcu({})]}), "arduino")

    def test_pin_names_without_board_data(self) -> None:
        self.assertEqual(normalize_pin_name("gpio4", None), "GPIO4")
        self.assertEqual(normalize_pin_name("3V3", None), "3V3")
        self.assertIsNone(normalize_pin_name("LED_BUILTIN", None))
        self.assertIsNone(normalize_pin_name("", None))


class ArduinoReferenceTests(unittest.TestCase):
    def test_each_arduino_call(self) -> None:
        code = "\n".join(
            [
                "#define LED_PIN 4",
                "const int BTN = 5;",
                "pinMode(LED_PIN, OUTPUT);",
                "pinMode(BTN, INPUT_PULLUP);",
                "pinMode(13, 2);",
                "digitalWrite(LED_PIN, HIGH);",
                "int v = digitalRead(BTN);",
                "int a = analogRead(34);",
                "analogWrite(25, 128); tone(26, 440);",
                "servo.attach(27);",
                "attachInterrupt(digitalPinToInterrupt(14), isr, FALLING);",
                "Wire.begin(21, 22);",
                "SPI.begin(18, 19, 23, 5);",
            ]
        )
        got = refs(code, "arduino", esp32_devkit_facts())
        self.assertIn((3, "GPIO4", "output"), got)
        self.assertIn((4, "GPIO5", "input"), got)
        self.assertIn((5, "GPIO13", "ref"), got)
        self.assertIn((6, "GPIO4", "output"), got)
        self.assertIn((7, "GPIO5", "input"), got)
        self.assertIn((8, "GPIO34", "adc"), got)
        self.assertIn((9, "GPIO25", "pwm"), got)
        self.assertIn((9, "GPIO26", "pwm"), got)
        self.assertIn((10, "GPIO27", "pwm"), got)
        self.assertIn((11, "GPIO14", "input"), got)
        self.assertIn((12, "GPIO21", "i2c"), got)
        self.assertIn((12, "GPIO22", "i2c"), got)
        self.assertIn((13, "GPIO18", "spi"), got)
        self.assertIn((13, "GPIO5", "spi"), got)
        # The #define and const lines count as uses of the pin, because the symbols are used.
        self.assertIn((1, "GPIO4", "def"), got)
        self.assertIn((2, "GPIO5", "def"), got)

    def test_wire_and_spi_without_arguments_use_board_defaults(self) -> None:
        got = refs("Wire.begin();\nSPI.begin();", "arduino", esp32_devkit_facts())
        self.assertIn((1, "GPIO21", "i2c"), got)
        self.assertIn((1, "GPIO22", "i2c"), got)
        self.assertEqual({p for line, p, m in got if line == 2}, {"GPIO18", "GPIO19", "GPIO23"})

    def test_power_names_are_not_pins(self) -> None:
        self.assertEqual(refs("digitalWrite(3V3, HIGH);", "arduino", esp32_devkit_facts()), [])

    def test_empty_code(self) -> None:
        self.assertEqual(refs("   ", "arduino", esp32_devkit_facts()), [])


class MicroPythonReferenceTests(unittest.TestCase):
    def test_each_micropython_call(self) -> None:
        code = "\n".join(
            [
                "from machine import Pin, PWM, ADC, I2C",
                "LED = const(15)",
                "led = Pin(LED, Pin.OUT)",
                "btn = Pin(14, Pin.IN, Pin.PULL_UP)",
                "raw = Pin(13)",
                "pwm = PWM(Pin(16))",
                "adc = ADC(26)",
                "i2c = I2C(0, sda=Pin(4), scl=Pin(5))",
                "np = NeoPixel(Pin(17), 8)",
                "od = Pin(18, Pin.OPEN_DRAIN)",
                "ser = UART(0, tx=0, rx=1)",
                "spi = SPI(0, sck=Pin(2), mosi=3, miso=Pin(12))",
                "obj = Pin(led)",
            ]
        )
        got = refs(code, "micropython", pico_facts())
        for want in [
            (3, "GP15", "output"),
            (4, "GP14", "input"),
            (5, "GP13", "ref"),
            (6, "GP16", "pwm"),
            (7, "GP26", "adc"),
            (8, "GP4", "i2c"),
            (8, "GP5", "i2c"),
            (9, "GP17", "output"),
            (10, "GP18", "output"),
            (11, "GP0", "uart"),
            (11, "GP1", "uart"),
            (12, "GP2", "spi"),
            (12, "GP3", "spi"),
            (12, "GP12", "spi"),
            (2, "GP15", "def"),
        ]:
            self.assertIn(want, got)

    def test_string_pin_names(self) -> None:
        got = refs('P = "GP7"\np = Pin(P, Pin.OUT)\nled = Pin("LED", Pin.OUT)', "micropython", pico_facts())
        self.assertIn((2, "GP7", "output"), got)
        self.assertIn((3, "GP25", "output"), got)  # the fixture data maps the LED pin to GP25


class AnalyzerTests(unittest.TestCase):
    def _esp(self, code: str, nets: list | None = None) -> dict:
        items = [mcu(esp32_devkit_facts()), periph("led", "led")]
        nets = nets if nets is not None else [{"id": "n1", "name": "LED", "kind": "sig", "conns": [["mcu", "GPIO4"], ["led", "A"]]}]
        return analyze_project_code(project(items, nets), code_source=code, code_language="arduino")

    def test_clean_code_matches_wiring(self) -> None:
        a = self._esp("void setup(){ pinMode(4, OUTPUT); }\nvoid loop(){ digitalWrite(4, HIGH); }")
        self.assertTrue(a["ok"])
        self.assertEqual(a["matched_pin_count"], 1)
        self.assertEqual(codes(a), [])
        self.assertEqual(a["line_count"], 2)

    def test_invalid_pin(self) -> None:
        a = self._esp("pinMode(40, OUTPUT);")
        self.assertFalse(a["ok"])
        self.assertIn("invalid_board_pin", codes(a))

    def test_input_only_pin_as_output(self) -> None:
        a = self._esp("analogWrite(34, 10);")
        self.assertIn("input_only_output", codes(a))

    def test_serial_and_strapping_pins(self) -> None:
        a = self._esp("digitalWrite(1, HIGH);\ndigitalWrite(12, HIGH);")
        self.assertIn("usb_serial_pin", codes(a))
        self.assertIn("strapping_pin", codes(a))

    def test_unwired_and_unused_pins(self) -> None:
        a = self._esp("digitalWrite(13, HIGH);")
        self.assertIn("unwired_pin", codes(a))
        self.assertIn("unused_wired_pin", codes(a))

    def test_unsupported_language(self) -> None:
        a = analyze_project_code(project([mcu(uno_facts())], []), code_source="print(1)", code_language="micropython")
        self.assertIn("unsupported_language", codes(a))
        self.assertFalse(a["ok"])

    def test_unknown_language_falls_back(self) -> None:
        a = analyze_project_code(project([mcu(uno_facts())], []), code_source="", code_language="rust")
        self.assertEqual(a["language"], "arduino")

    def test_board_without_pin_data(self) -> None:
        p = project([mcu({}), periph("led", "led")], [{"id": "n", "name": "LED", "kind": "sig", "conns": [["mcu", "D4"], ["led", "A"]]}])
        a = analyze_project_code(p, code_source="digitalWrite(6, HIGH);", code_language="arduino")
        self.assertIn("board_pin_data_missing", codes(a))
        self.assertIn("pins_not_comparable", codes(a))
        self.assertNotIn("unwired_pin", codes(a))

    def test_code_too_long(self) -> None:
        with self.assertRaises(ValueError):
            analyze_project_code(project([mcu(uno_facts())], []), code_source="x" * 200_001)


def _wp(board_pin: str, net_kind: str = "sig", **node: Any) -> dict:
    return {"pin": board_pin, "net_kind": net_kind, "net_name": "N", "connected_nodes": [node] if node else []}


class DirectionTests(unittest.TestCase):
    def test_direction_from_part_kind(self) -> None:
        self.assertEqual(_pin_direction(_wp("D1", kind="button")), "input")
        self.assertEqual(_pin_direction(_wp("D1", kind="potentiometer")), "adc")
        self.assertEqual(_pin_direction(_wp("D1", kind="relay")), "output")
        self.assertEqual(_pin_direction(_wp("D1", "i2c", kind="display")), "i2c")
        self.assertEqual(_pin_direction(_wp("D1", "spi")), "spi")

    def test_part_input_pin_is_driven_by_the_board(self) -> None:
        # Example: the TRIG pin of a distance sensor is an input of the sensor.
        self.assertEqual(_pin_direction(_wp("D1", kind="digital_sensor", pin_kind="inp")), "output")

    def test_names_are_never_read(self) -> None:
        self.assertEqual(_pin_direction(_wp("D1", name="Big red button", kind="")), "unknown")
        self.assertEqual(_pin_direction(_wp("D1", name="Status LED", kind="module")), "unknown")

    def test_mixed_parts_on_one_wire(self) -> None:
        wp = {"pin": "D1", "net_kind": "sig", "connected_nodes": [{"kind": "led"}, {"kind": "button"}]}
        self.assertEqual(_pin_direction(wp), "input")
        wp = {"pin": "D1", "net_kind": "sig", "connected_nodes": [{"kind": "led"}, {"kind": "potentiometer"}]}
        self.assertEqual(_pin_direction(wp), "adc")

    def test_bus_line_order(self) -> None:
        spec = board_spec(mcu(esp32_devkit_facts()))
        self.assertEqual(_bus_line(_wp("GPIO4", "i2c", pin_role="i2c_scl", pin="X"), spec, "i2c"), "scl")
        self.assertEqual(_bus_line(_wp("GPIO21", "i2c", pin="X"), spec, "i2c"), "sda")
        self.assertEqual(_bus_line(_wp("GPIO22", "i2c", pin="X"), spec, "i2c"), "scl")
        self.assertEqual(_bus_line(_wp("GPIO4", "i2c", pin="SDA"), spec, "i2c"), "sda")
        self.assertEqual(_bus_line(_wp("GPIO4", "i2c", pin="X"), spec, "i2c"), "")
        self.assertEqual(_bus_line(_wp("GPIO4", "spi", pin_role="spi_cs"), spec, "spi"), "cs")
        self.assertEqual(_bus_line(_wp("GPIO19", "spi", pin="X"), spec, "spi"), "miso")
        self.assertEqual(_bus_line(_wp("GPIO4", "spi", pin="DIN"), spec, "spi"), "mosi")
        self.assertEqual(_bus_line(_wp("GPIO4", "spi", pin="CLK"), spec, "spi"), "sck")
        self.assertEqual(_bus_line(_wp("GPIO4", "spi", pin="DC"), None, "spi"), "")

    def test_slug(self) -> None:
        self.assertEqual(_slug_const("Status LED", "SIG"), "STATUS_LED")
        self.assertEqual(_slug_const("10k pot", "SIG"), "SIG_10K_POT")
        self.assertEqual(_slug_const("!!!", "SIG"), "SIG")


class StarterCodeTests(unittest.TestCase):
    def test_unknown_part_is_read_and_marked(self) -> None:
        p = project([mcu(xiao_esp32c3_facts()), periph("m", "module", name="Mystery")], [{"id": "n", "name": "M", "kind": "sig", "conns": [["mcu", "D2"], ["m", "OUT"]]}])
        code = generate_starter_code(p, "arduino")["code"]
        self.assertIn("pinMode(PIN_MYSTERY, INPUT_PULLUP);", code)
        self.assertIn("[check: the part data does not say if this pin is an input or an output]", code)

    def test_strapping_and_unknown_notes_together(self) -> None:
        p = project([mcu(xiao_esp32c3_facts()), periph("m", "module", name="Mystery")], [{"id": "n", "name": "M", "kind": "sig", "conns": [["mcu", "D8"], ["m", "OUT"]]}])
        code = generate_starter_code(p, "arduino")["code"]
        self.assertIn("[check: the part data does not say if this pin is an input or an output] [strapping pin]", code)

    def test_output_on_input_only_pin_becomes_input(self) -> None:
        p = project([mcu(esp32_devkit_facts()), periph("led", "led", name="LED")], [{"id": "n", "name": "L", "kind": "sig", "conns": [["mcu", "GPIO34"], ["led", "A"]]}])
        code = generate_starter_code(p, "arduino")["code"]
        self.assertIn("[input-only]", code)
        self.assertNotIn("pinMode(PIN_LED, OUTPUT)", code)

    def test_trigger_pin_from_pin_kind(self) -> None:
        sensor = periph("us", "digital_sensor", name="Sonar", pins=[{"label": "TRIG", "kind": "inp"}, {"label": "ECHO", "kind": "io"}])
        p = project([mcu(xiao_esp32c3_facts()), sensor], [
            {"id": "t", "name": "TRIG", "kind": "sig", "conns": [["mcu", "D2"], ["us", "TRIG"]]},
            {"id": "e", "name": "ECHO", "kind": "sig", "conns": [["mcu", "D3"], ["us", "ECHO"]]},
        ])
        code = generate_starter_code(p, "arduino")["code"]
        self.assertIn("pinMode(PIN_SONAR, OUTPUT);", code)
        self.assertIn("pinMode(PIN_SONAR_2, INPUT_PULLUP);", code)

    def test_no_wires_with_and_without_builtin_led(self) -> None:
        with_led = project([mcu(esp32_devkit_facts())], [])
        c = generate_starter_code(with_led, "arduino")["code"]
        self.assertIn("#define PIN_LED 2", c)
        self.assertIn("digitalWrite(PIN_LED, tickState);", c)
        py = generate_starter_code(with_led, "micropython")["code"]
        self.assertIn("led = Pin(PIN_LED, Pin.OUT)", py)
        self.assertIn("led.value(state)", py)

        no_led = project([mcu(xiao_esp32c3_facts())], [])
        c = generate_starter_code(no_led, "arduino")["code"]
        self.assertIn("No built-in LED in this board's data", c)
        self.assertIn("Serial.println(tickState);", c)
        py = generate_starter_code(no_led, "micropython")["code"]
        self.assertIn("print('tick', state)", py)

        no_data = project([mcu({})], [])
        self.assertIn("Pinbin has no verified built-in LED pin", generate_starter_code(no_data, "arduino")["code"])

    def test_language_falls_back_to_board_list(self) -> None:
        self.assertEqual(generate_starter_code(project([mcu(uno_facts())], []), "micropython")["language"], "arduino")
        self.assertEqual(generate_starter_code(project([mcu(uno_facts())], []), "cobol")["language"], "arduino")

    def test_micropython_inputs_and_full_spi(self) -> None:
        tft = periph("tft", "display", name="TFT", pins=[{"label": "A", "kind": "io", "role": "spi_sck"}, {"label": "B", "kind": "io", "role": "spi_mosi"}, {"label": "C", "kind": "io", "role": "spi_miso"}, {"label": "D", "kind": "io", "role": "spi_cs"}])
        p = project([mcu(esp32_devkit_facts()), tft, periph("b", "button", name="Btn")], [
            {"id": "1", "name": "1", "kind": "spi", "conns": [["mcu", "GPIO18"], ["tft", "A"]]},
            {"id": "2", "name": "2", "kind": "spi", "conns": [["mcu", "GPIO23"], ["tft", "B"]]},
            {"id": "3", "name": "3", "kind": "spi", "conns": [["mcu", "GPIO19"], ["tft", "C"]]},
            {"id": "4", "name": "4", "kind": "spi", "conns": [["mcu", "GPIO5"], ["tft", "D"]]},
            {"id": "5", "name": "5", "kind": "sig", "conns": [["mcu", "GPIO4"], ["b", "1"]]},
        ])
        py = generate_starter_code(p, "micropython")["code"]
        self.assertIn("spi = SPI(0, sck=Pin(PIN_SPI_SCK), mosi=Pin(PIN_SPI_MOSI), miso=Pin(PIN_SPI_MISO))", py)
        self.assertIn("tft_cs = Pin(PIN_TFT_CS, Pin.OUT)", py)
        self.assertIn("btn = Pin(PIN_BTN, Pin.IN, Pin.PULL_UP)", py)
        self.assertIn('print("btn:", btn.value())', py)
        c = generate_starter_code(p, "arduino")["code"]
        self.assertIn("SPI.begin(PIN_SPI_SCK, PIN_SPI_MISO, PIN_SPI_MOSI, PIN_TFT_CS);", c)

    def test_spi_without_begin_pins_and_i2c_off_default(self) -> None:
        oled = periph("o", "display", name="OLED", i2c="0x3C", pins=[{"label": "SDA", "kind": "io", "role": "i2c_sda"}, {"label": "SCL", "kind": "io", "role": "i2c_scl"}])
        p = project([mcu(uno_facts()), oled, periph("t", "display", name="TFT")], [
            {"id": "1", "name": "SDA", "kind": "i2c", "conns": [["mcu", "D2"], ["o", "SDA"]]},
            {"id": "2", "name": "SCL", "kind": "i2c", "conns": [["mcu", "D3"], ["o", "SCL"]]},
            {"id": "3", "name": "CS", "kind": "spi", "conns": [["mcu", "D10"], ["t", "CS"]]},
        ])
        c = generate_starter_code(p, "arduino")["code"]
        self.assertIn("// Check: the board data does not confirm that these wires use the default I2C pins.", c)
        self.assertIn("SPI.begin();", c)
        self.assertIn("// I2C devices: OLED (0x3C)", c)

    def test_two_i2c_wires_without_roles_use_order(self) -> None:
        dev = periph("o", "i2c_sensor", name="Sensor")
        p = project([mcu(xiao_esp32c3_facts()), dev], [
            {"id": "1", "name": "A", "kind": "i2c", "conns": [["mcu", "D2"], ["o", "P1"]]},
            {"id": "2", "name": "B", "kind": "i2c", "conns": [["mcu", "D3"], ["o", "P2"]]},
        ])
        c = generate_starter_code(p, "arduino")["code"]
        self.assertIn("#define PIN_I2C_SDA 4", c)
        self.assertIn("#define PIN_I2C_SCL 5", c)


if __name__ == "__main__":
    unittest.main()


class ExactResultTests(unittest.TestCase):
    """Whole results, written by hand, so a small change anywhere in the result fails a test."""

    def test_arduino_comment_removal_exact(self) -> None:
        code = "\n".join([
            'a(); /* x',
            'y */ b(); /* z */ c(); // d',
            's = "a\\"b // no"; t = \'/\';',
            'u = "end\\\\"; v(); // w',
            'e = "\\',
        ])
        self.assertEqual(
            _strip_comments_preserve_lines(code, "arduino"),
            ['a(); ', ' b();  c(); ', 's = "a\\"b // no"; t = \'/\';', 'u = "end\\\\"; v(); ', 'e = "\\'],
        )

    def test_micropython_comment_removal_exact(self) -> None:
        code = "\n".join([
            'x = 1 # c',
            's = "a\\"b # no" # c',
            "t = '#' + \"'\"",
            '"""start',
            'Pin(4)',
            'end""" y = 2 # c',
            "a = '''one''' + b",
            'e = "\\',
            "z = \"''' not triple\"",
        ])
        self.assertEqual(
            _strip_comments_preserve_lines(code, "micropython"),
            ['x = 1 ', 's = "a\\"b # no" ', "t = '#' + \"'\"", '', '', ' y = 2 ', "a =  + b", 'e = "\\', "z = \"''' not triple\""],
        )

    def test_wiring_summary_exact(self) -> None:
        from app.project_code import build_wiring_summary

        board = mcu(xiao_esp32c3_facts(), ref="U1")
        board["label"] = "XIAO"
        led = {**periph("D1", "led", name="Red LED", pins=[{"label": "A", "kind": "io"}]), "label": "Lamp", "category": "Passives"}
        mystery = {"ref": "Q", "role": "periph"}
        proj = project([board, led, mystery], [
            {"id": "n1", "name": "LED", "kind": "sig", "wake": True, "conns": [["U1", "D1"], ["D1", "A"], "bad", ["Q", "X"]]},
            {"id": "n1", "name": "LED dup", "kind": "sig", "conns": [["U1", "GPIO3"]]},
            {"id": "n2", "name": "PWR", "kind": "v33", "conns": [["U1", "3V3"], ["D1", "A"]]},
            {"name": "NoId", "conns": [["U1", "D2"]]},
        ])
        s = build_wiring_summary(proj)
        self.assertEqual(s["mcu_ref"], "U1")
        self.assertEqual(s["mcu_name"], "XIAO")
        self.assertEqual(s["board_title"], "XIAO")
        self.assertEqual(s["board_pin_data"], "verified")
        self.assertEqual(s["default_language"], "arduino")
        self.assertEqual(s["wired_pins"], [
            {"pin": "GPIO3", "net_id": "n1", "net_name": "LED", "net_kind": "sig", "wake": True, "connected_nodes": [
                {"ref": "D1", "name": "Lamp", "category": "Passives", "pin": "A", "i2c": None, "sim_archetype": "led", "kind": "led", "pin_kind": "io", "pin_role": "", "through_kinds": []},
                {"ref": "Q", "name": "Q", "category": "", "pin": "X", "i2c": None, "sim_archetype": "generic", "kind": "", "pin_kind": "", "pin_role": "", "through_kinds": []},
            ]},
            {"pin": "GPIO4", "net_id": "", "net_name": "NoId", "net_kind": "sig", "wake": False, "connected_nodes": []},
        ])
        empty = build_wiring_summary(project([], []))
        self.assertEqual((empty["mcu_ref"], empty["mcu_name"], empty["board_pin_data"]), ("", "", "missing"))
        unverified = build_wiring_summary(project([mcu({**xiao_esp32c3_facts(), "sources": []})], []))
        self.assertEqual(unverified["board_pin_data"], "unverified")
        named = build_wiring_summary(project([{**mcu(xiao_esp32c3_facts()), "name": "Board"}], []))
        self.assertEqual(named["mcu_name"], "Board")
        refonly = build_wiring_summary(project([{"ref": "R9", "role": "mcu"}], []))
        self.assertEqual(refonly["mcu_name"], "R9")

    def test_analysis_exact(self) -> None:
        board = mcu(esp32_devkit_facts(), ref="U1")
        board["label"] = "ESP32"
        led = {**periph("D1", "led"), "label": "Lamp"}
        proj = project([board, led], [
            {"id": "n1", "name": "LED", "kind": "sig", "conns": [["U1", "GPIO4"], ["D1", "A"]]},
            {"id": "n2", "name": "SPARE", "kind": "sig", "conns": [["U1", "GPIO16"], ["D1", "K"]]},
        ])
        code = "pinMode(4, OUTPUT);\ndigitalWrite(4, HIGH);\nanalogWrite(34, 1);\npinMode(40, OUTPUT);\ndigitalWrite(1, 1);"
        a = analyze_project_code(proj, code_source=code, code_language="Arduino")
        self.assertEqual(a["language"], "arduino")
        self.assertEqual((a["mcu_ref"], a["mcu_name"], a["board_title"], a["board_pin_data"]), ("U1", "ESP32", "ESP32", "verified"))
        self.assertEqual(a["line_count"], 5)
        self.assertEqual(a["wired_pin_count"], 2)
        self.assertEqual(a["matched_pin_count"], 1)
        self.assertEqual(a["references"], [
            {"line": 1, "pin": "GPIO4", "symbol": "4", "mode": "output", "matched": True, "net_id": "n1", "net_name": "LED", "node_refs": ["D1"]},
            {"line": 2, "pin": "GPIO4", "symbol": "4", "mode": "output", "matched": True, "net_id": "n1", "net_name": "LED", "node_refs": ["D1"]},
            {"line": 3, "pin": "GPIO34", "symbol": "34", "mode": "pwm", "matched": False, "net_id": "", "net_name": "", "node_refs": []},
            {"line": 4, "pin": "GPIO40", "symbol": "40", "mode": "output", "matched": False, "net_id": "", "net_name": "", "node_refs": []},
            {"line": 5, "pin": "GPIO1", "symbol": "1", "mode": "output", "matched": False, "net_id": "", "net_name": "", "node_refs": []},
        ])
        self.assertEqual([(p["pin"], p["used_in_code"], p["code_lines"], p["code_modes"]) for p in a["pin_map"]],
                         [("GPIO4", True, [1, 2], ["output"]), ("GPIO16", False, [], [])])
        got = [(i["severity"], i["code"], i["line"], i["pin"], i["net_id"], i["node_refs"]) for i in a["issues"]]
        # Issues come in pin-name order (as text: GPIO1 < GPIO34 < GPIO40), then the unused-pin notes.
        self.assertEqual(got, [
            ("check", "usb_serial_pin", 5, "GPIO1", "", ["U1"]),
            ("check", "unwired_pin", 5, "GPIO1", "", ["U1"]),
            ("danger", "input_only_output", 3, "GPIO34", "", ["U1"]),
            ("check", "unwired_pin", 3, "GPIO34", "", ["U1"]),
            ("danger", "invalid_board_pin", 4, "GPIO40", "", ["U1"]),
            ("info", "unused_wired_pin", None, "GPIO16", "n2", ["D1"]),
        ])
        titles = {i["code"]: i["title"] for i in a["issues"]}
        self.assertEqual(titles["invalid_board_pin"], "GPIO40 is not in the pin list of ESP32")
        self.assertEqual(titles["unused_wired_pin"], "Wired pin GPIO16 (Lamp) is not used in the code yet")
        bodies = {i["code"]: i["body"] for i in a["issues"]}
        self.assertEqual(bodies["invalid_board_pin"], "Referenced on line 4. Check the Bench pinout for valid pins on ESP32.")
        self.assertEqual((a["danger_count"], a["check_count"], a["ok"]), (2, 3, False))

    def test_analysis_edge_cases(self) -> None:
        board = mcu(esp32_devkit_facts(), ref="U1")
        wired = project([board, periph("D1", "led")], [{"id": "n1", "name": "LED", "kind": "sig", "conns": [["U1", "GPIO4"], ["D1", "A"]]}])
        # Saved code and language are used when no code is passed.
        saved = {**wired, "code_source": "digitalWrite(4, 1);", "code_language": "arduino"}
        self.assertEqual(analyze_project_code(saved)["matched_pin_count"], 1)
        self.assertEqual(analyze_project_code({**wired})["line_count"], 0)
        # Exactly the maximum length is allowed.
        self.assertEqual(analyze_project_code(wired, code_source="x" * 200_000)["line_count"], 1)
        # A board without a prefix: a bare number cannot be checked, and the body says so.
        nopref = mcu({**uno_facts(), "pin_prefix": None}, ref="U1")
        nopref["electrical_facts"].pop("pin_prefix")
        a = analyze_project_code(project([nopref], []), code_source="digitalWrite(7, 1);", code_language="arduino")
        inv = [i for i in a["issues"] if i["code"] == "invalid_board_pin"][0]
        self.assertTrue(inv["body"].endswith("Pinbin cannot check it."))
        # Without a pin list: one 'pins_not_comparable' issue, code-only or wire-only both trigger it.
        nopins = project([mcu({}, ref="U1"), periph("D1", "led")], [{"id": "n", "name": "N", "conns": [["U1", "D4"], ["D1", "A"]]}])
        b = analyze_project_code(nopins, code_source="delay(1);", code_language="arduino")
        self.assertEqual(codes(b), ["board_pin_data_missing", "pins_not_comparable"])
        self.assertIn("Pins in code: none. Pins on the map: D4.", b["issues"][1]["body"])
        self.assertEqual(b["issues"][0]["title"], "Pinbin cannot check the pins of Board")
        self.assertEqual(codes(analyze_project_code(nopins, code_source="", code_language="arduino")), ["board_pin_data_missing"])
        same = project([mcu({}, ref="U1"), periph("D1", "led")], [{"id": "n", "name": "N", "conns": [["U1", "D4"], ["D1", "A"]]}])
        self.assertEqual(codes(analyze_project_code(same, code_source="digitalWrite(D4, 1);", code_language="arduino")), ["board_pin_data_missing"])
        # No unused-pin notes when there is no code.
        self.assertEqual(codes(analyze_project_code(wired, code_source="  ", code_language="arduino")), [])
        # Unverified board and unsupported language name the board.
        uv = analyze_project_code(project([{**mcu({**uno_facts(), "sources": []}), "name": "Uno"}], []), code_source="", code_language="micropython")
        self.assertEqual(codes(uv), ["board_pin_data_unverified", "unsupported_language"])
        self.assertEqual(uv["issues"][0]["node_refs"], ["mcu"])
        self.assertEqual(uv["issues"][1]["title"], "The data for Uno does not list MicroPython")
        ard = analyze_project_code(project([{**mcu({**pico_facts(), "languages": ["micropython"]}), "name": "Pico"}], []), code_source="", code_language="arduino")
        self.assertEqual(ard["issues"][0]["title"], "The data for Pico does not list Arduino C++")


class StarterExactTests(unittest.TestCase):
    """Complete starter programs, written by hand. XIAO fixture pins: D0=GPIO2 (strapping), D2=GPIO4, D3=GPIO5,
    D4=GPIO6, D5=GPIO7, D6=GPIO21; the fixture has no mpy_adc_read, so MicroPython uses read_u16()."""

    def _project(self) -> dict:
        board = mcu(xiao_esp32c3_facts(), ref="U1")
        board["label"] = "XIAO"
        oled = periph("O1", "display", name="OLED", i2c="0x3C",
                      pins=[{"label": "SDA", "kind": "io", "role": "i2c_sda"}, {"label": "SCL", "kind": "io", "role": "i2c_scl"}])
        return project(
            [board, periph("B1", "button", name="Btn"), periph("L1", "led", name="Lamp"), periph("P1", "potentiometer", name="Knob"),
             oled, periph("L2", "led", name="Lamp")],
            [
                {"id": "1", "name": "BTN", "kind": "sig", "conns": [["U1", "D2"], ["B1", "1"]]},
                {"id": "2", "name": "LED", "kind": "sig", "conns": [["U1", "D3"], ["L1", "A"]]},
                {"id": "3", "name": "POT", "kind": "sig", "conns": [["U1", "D0"], ["P1", "W"]]},
                {"id": "4", "name": "SDA", "kind": "i2c", "conns": [["U1", "D4"], ["O1", "SDA"]]},
                {"id": "5", "name": "SCL", "kind": "i2c", "conns": [["U1", "D5"], ["O1", "SCL"]]},
                {"id": "6", "name": "LED2", "kind": "sig", "conns": [["U1", "D6"], ["L2", "A"]]},
            ],
            name="Desk",
        )

    def test_arduino_program(self) -> None:
        gen = generate_starter_code(self._project(), "arduino")
        self.assertEqual(gen["language"], "arduino")
        self.assertEqual(gen["code"], "\n".join([
            "// Desk — Arduino C++ starter",
            "// Board: XIAO",
            "// Generated from your Pinbin wiring map.",
            "",
            "#include <Wire.h>",
            "",
            "// --- Pin definitions (from wiring map) ---",
            "#define PIN_BTN 4  // GPIO4 -> Btn (BTN)",
            "#define PIN_LAMP 5  // GPIO5 -> Lamp (LED)",
            "#define PIN_KNOB 2  // GPIO2 -> Knob (POT) [strapping pin]",
            "#define PIN_I2C_SDA 6  // GPIO6 -> OLED (SDA)",
            "#define PIN_I2C_SCL 7  // GPIO7 -> OLED (SCL)",
            "#define PIN_LAMP_2 21  // GPIO21 -> Lamp (LED2)",
            "",
            "int tickState = LOW;",
            "",
            "void setup() {",
            "  Serial.begin(115200);",
            '  Serial.println("Desk started");',
            "  // I2C devices: OLED (0x3C)",
            "  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);",
            "  pinMode(PIN_BTN, INPUT_PULLUP);",
            "  pinMode(PIN_LAMP, OUTPUT);",
            "  pinMode(PIN_KNOB, INPUT);",
            "  pinMode(PIN_LAMP_2, OUTPUT);",
            "}",
            "",
            "void loop() {",
            "  tickState = tickState == LOW ? HIGH : LOW;",
            "  int btnVal = digitalRead(PIN_BTN);",
            '  Serial.println("btn: " + String(btnVal));',
            "  int knobVal = analogRead(PIN_KNOB);",
            '  Serial.println("knob: " + String(knobVal));',
            "  digitalWrite(PIN_LAMP, tickState);",
            "  digitalWrite(PIN_LAMP_2, tickState);",
            "  delay(500);",
            "}",
            "",
        ]))
        self.assertTrue(gen["analysis"]["ok"])
        self.assertEqual(gen["analysis"]["matched_pin_count"], 6)

    def test_micropython_program(self) -> None:
        gen = generate_starter_code(self._project(), "micropython")
        self.assertEqual(gen["code"], "\n".join([
            "# Desk — MicroPython starter",
            "# Board: XIAO",
            "# Generated from your Pinbin wiring map.",
            "",
            "import time",
            "from machine import Pin, I2C, ADC",
            "",
            "# --- Pin definitions (from wiring map) ---",
            "PIN_BTN = 4  # GPIO4 -> Btn (BTN)",
            "PIN_LAMP = 5  # GPIO5 -> Lamp (LED)",
            "PIN_KNOB = 2  # GPIO2 -> Knob (POT) [strapping pin]",
            "PIN_I2C_SDA = 6  # GPIO6 -> OLED (SDA)",
            "PIN_I2C_SCL = 7  # GPIO7 -> OLED (SCL)",
            "PIN_LAMP_2 = 21  # GPIO21 -> Lamp (LED2)",
            "",
            "# --- Hardware setup ---",
            "# I2C devices: OLED (0x3C)",
            "i2c = I2C(0, sda=Pin(PIN_I2C_SDA), scl=Pin(PIN_I2C_SCL), freq=400_000)",
            "print('I2C scan:', i2c.scan())",
            "btn = Pin(PIN_BTN, Pin.IN, Pin.PULL_UP)",
            "lamp = Pin(PIN_LAMP, Pin.OUT)",
            "knob = ADC(Pin(PIN_KNOB))",
            "lamp_2 = Pin(PIN_LAMP_2, Pin.OUT)",
            "",
            'print("Desk started")',
            "state = 0",
            "",
            "while True:",
            "    state = 1 - state",
            '    print("btn:", btn.value())',
            '    print("knob:", knob.read_u16())',
            "    lamp.value(state)",
            "    lamp_2.value(state)",
            "    time.sleep(0.5)",
            "",
        ]))
        self.assertEqual(gen["analysis"]["matched_pin_count"], 6)

    def test_spi_names_and_no_board_data(self) -> None:
        tft = periph("T1", "display", name="TFT")
        proj = project([mcu(esp32_devkit_facts(), ref="U1"), tft], [
            {"id": "a", "name": "A", "kind": "spi", "conns": [["U1", "GPIO18"], ["T1", "X1"]]},
            {"id": "b", "name": "B", "kind": "spi", "conns": [["U1", "GPIO23"], ["T1", "X2"]]},
            {"id": "c", "name": "C", "kind": "spi", "conns": [["U1", "GPIO5"], ["T1", "DC"]]},
            {"id": "d", "name": "D", "kind": "spi", "conns": [["U1", "GPIO4"], ["T1", "RST"]]},
        ])
        code = generate_starter_code(proj, "arduino")["code"]
        for line in ["#define PIN_SPI_SCK 18  // GPIO18 -> TFT (A)", "#define PIN_SPI_MOSI 23  // GPIO23 -> TFT (B)",
                     "#define PIN_TFT_CS 5  // GPIO5 -> TFT (C) [strapping pin]", "#define PIN_TFT_CS_2 4  // GPIO4 -> TFT (D)",
                     "#include <SPI.h>", "  SPI.begin(PIN_SPI_SCK, -1, PIN_SPI_MOSI, PIN_TFT_CS);",
                     "  pinMode(PIN_TFT_CS, OUTPUT);", "  pinMode(PIN_TFT_CS_2, OUTPUT);"]:
            self.assertIn(line, code.splitlines())
        self.assertNotIn("#include <Wire.h>", code)
        py = generate_starter_code(proj, "micropython")["code"]
        self.assertIn("from machine import Pin, SPI", py.splitlines())
        self.assertIn("spi = SPI(0, sck=Pin(PIN_SPI_SCK), mosi=Pin(PIN_SPI_MOSI))", py.splitlines())
        # Without board data: no languages list, default Arduino, the name of the board is used.
        bare = project([{"ref": "U1", "role": "mcu", "name": "Mystery board"}], [])
        g = generate_starter_code(bare)
        self.assertEqual(g["language"], "arduino")
        self.assertIn("// Board: Mystery board", g["code"].splitlines())
        self.assertIn("// Pinbin has no verified built-in LED pin for this board. Add an LED wire on the map.", g["code"].splitlines())
        self.assertIn("// Board: Microcontroller", generate_starter_code(project([], []))["code"].splitlines())
        self.assertIn("// Pinbin Project — Arduino C++ starter", generate_starter_code({"items": [], "nets": []})["code"].splitlines())
        multi = generate_starter_code({**bare, "name": "Line\nbreak \\ \"q\""})["code"]
        self.assertIn('  Serial.println("Line break \\\\ \\"q\\" started");', multi.splitlines())


class StarterEdgeTests(unittest.TestCase):
    def test_bus_edge_cases(self) -> None:
        sda = [{"label": "SDA", "kind": "io", "role": "i2c_sda"}]
        a = periph("A", "display", name="DispA", pins=sda)
        b = periph("B", "display", name="DispB", pins=sda)
        # Two wires that both say SDA: only the first is the bus SDA pin; no SCL means no Wire.begin().
        proj = project([mcu(xiao_esp32c3_facts(), ref="U1"), a, b], [
            {"id": "1", "name": "S1", "kind": "i2c", "conns": [["U1", "D4"], ["A", "SDA"]]},
            {"id": "2", "name": "S2", "kind": "i2c", "conns": [["U1", "D5"], ["B", "SDA"]]},
        ])
        code = generate_starter_code(proj, "arduino")["code"].splitlines()
        self.assertIn("#define PIN_I2C_SDA 6  // GPIO6 -> DispA (S1)", code)
        self.assertIn("#define PIN_DISPB 7  // GPIO7 -> DispB (S2)", code)
        self.assertIn("#include <Wire.h>", code)
        self.assertFalse(any("Wire.begin" in l for l in code))
        py = generate_starter_code(proj, "micropython")["code"].splitlines()
        self.assertFalse(any(l.startswith("i2c = I2C(") for l in py))

    def test_spi_edge_cases(self) -> None:
        t = periph("T", "display", name="TFT")
        cs_only = project([mcu(esp32_devkit_facts(), ref="U1"), t], [{"id": "1", "name": "CS", "kind": "spi", "conns": [["U1", "GPIO4"], ["T", "CS"]]}])
        c = generate_starter_code(cs_only, "arduino")["code"].splitlines()
        self.assertIn("#include <SPI.h>", c)
        self.assertIn("  SPI.begin();", c)  # no clock or data pin: the library's default pins
        self.assertIn("  pinMode(PIN_TFT_CS, OUTPUT);", c)
        py = generate_starter_code(cs_only, "micropython")["code"].splitlines()
        self.assertIn("from machine import Pin", py)
        self.assertFalse(any(l.startswith("spi = SPI(") for l in py))
        self.assertIn("tft_cs = Pin(PIN_TFT_CS, Pin.OUT)", py)
        # Board data says SPI.begin() takes no pins: no pins are passed, even when all are wired.
        uno = project([mcu(uno_facts(), ref="U1"), t], [
            {"id": "1", "name": "SCK", "kind": "spi", "conns": [["U1", "D13"], ["T", "SCK"]]},
            {"id": "2", "name": "MOSI", "kind": "spi", "conns": [["U1", "D11"], ["T", "MOSI"]]},
        ])
        self.assertIn("  SPI.begin();", generate_starter_code(uno, "arduino")["code"].splitlines())
        # Only a data pin, no clock: SPI.begin() without pins, and no CS argument is invented.
        mosi_only = project([mcu(esp32_devkit_facts(), ref="U1"), t], [{"id": "2", "name": "MOSI", "kind": "spi", "conns": [["U1", "GPIO23"], ["T", "MOSI"]]}])
        self.assertIn("  SPI.begin();", generate_starter_code(mosi_only, "arduino")["code"].splitlines())
        self.assertIn("spi = SPI(0, mosi=Pin(PIN_SPI_MOSI))", generate_starter_code(mosi_only, "micropython")["code"].splitlines())

    def test_counts(self) -> None:
        a = analyze_project_code(project([mcu(esp32_devkit_facts(), ref="U1")], []), code_source="digitalWrite(40, 1);", code_language="arduino")
        self.assertEqual((a["danger_count"], a["check_count"]), (1, 0))


class SeriesPartTests(unittest.TestCase):
    def test_resistor_before_led_blinks(self) -> None:
        # Board pin -> resistor -> LED -> GND: the LED behind the resistor makes the pin an output.
        proj = project([mcu(xiao_esp32c3_facts(), ref="U1"), periph("R1", "resistor", name="Resistor"), periph("D1", "led", name="LED")], [
            {"id": "1", "name": "SIG", "kind": "sig", "conns": [["U1", "D2"], ["R1", "1"]]},
            {"id": "2", "name": "LED", "kind": "sig", "conns": [["R1", "2"], ["D1", "A"]]},
            {"id": "3", "name": "GND", "kind": "gnd", "conns": [["D1", "K"], ["U1", "GND"]]},
        ])
        code = generate_starter_code(proj, "arduino")["code"].splitlines()
        self.assertIn("  pinMode(PIN_RESISTOR, OUTPUT);", code)
        self.assertFalse(any("[check: the part data does not say" in l for l in code))

    def test_resistor_before_button_reads(self) -> None:
        proj = project([mcu(xiao_esp32c3_facts(), ref="U1"), periph("R1", "resistor", name="Resistor"), periph("B1", "button", name="Btn")], [
            {"id": "1", "name": "SIG", "kind": "sig", "conns": [["U1", "D2"], ["R1", "1"]]},
            {"id": "2", "name": "B", "kind": "sig", "conns": [["R1", "2"], ["B1", "1"]]},
        ])
        self.assertIn("  pinMode(PIN_RESISTOR, INPUT_PULLUP);", generate_starter_code(proj, "arduino")["code"].splitlines())

    def test_series_part_alone_is_unknown(self) -> None:
        proj = project([mcu(xiao_esp32c3_facts(), ref="U1"), periph("R1", "resistor", name="Resistor")], [
            {"id": "1", "name": "SIG", "kind": "sig", "conns": [["U1", "D2"], ["R1", "1"]]},
            {"id": "2", "name": "BACK", "kind": "sig", "conns": [["R1", "2"], ["U1", "D3"]]},  # back to the board: not looked through
        ])
        self.assertIn("[check: the part data does not say", generate_starter_code(proj, "arduino")["code"])
