"""The STE plain-language check: each rule must fire on a bad example and stay quiet on a good one."""
from __future__ import annotations

import re
import unittest

from pinbin.server import STATIC
from pinbin.ste_lint import lint_fields, lint_text, sentences, word_count


GLOSSARY = ["GND", "USB"]


def rules(text: str, kind: str = "description", known=GLOSSARY) -> list[str]:
    return [w["rule"] for w in lint_text(text, kind, known)]


class SentenceTests(unittest.TestCase):
    def test_split(self) -> None:
        self.assertEqual(sentences("Connect GND. Then connect 3.3 V.\n- Check the wire.\n1. Turn on power!"),
                         ["Connect GND.", "Then connect 3.3 V.", "Check the wire.", "Turn on power!"])
        self.assertEqual(sentences("Use `digitalWrite(4, HIGH)`. See https://example.test/a.b for more."),
                         ["Use CODE .", "See LINK for more."])
        self.assertEqual(sentences(""), [])

    def test_word_count(self) -> None:
        self.assertEqual(word_count("Connect the 3.3 V pin to GND."), 7)


class RuleTests(unittest.TestCase):
    def test_long_sentence_limits(self) -> None:
        twenty = " ".join(["word"] * 20) + "."
        self.assertEqual(rules(twenty, "instruction"), [])
        self.assertEqual(rules(twenty + " " + " ".join(["more"] * 21), "instruction"), ["long_sentence"])
        self.assertEqual(rules(" ".join(["word"] * 21) + ".", "instruction"), ["long_sentence"])
        self.assertEqual(rules(" ".join(["word"] * 25) + ".", "description"), [])
        self.assertEqual(rules(" ".join(["word"] * 26) + ".", "description"), ["long_sentence"])

    def test_ing_nouns(self) -> None:
        self.assertEqual(rules("Unplug USB before connecting the battery.", known=["USB"]), ["ing_noun"])
        self.assertEqual(rules("Unplug USB before you connect the battery.", known=["USB"]), [])
        self.assertEqual(rules("Check the wiring before power is on."), [])  # "wiring" is a noun
        self.assertEqual(rules("Turn it on during the test."), [])

    def test_passive_only_in_instructions(self) -> None:
        self.assertEqual(rules("The wire is connected to GND.", "instruction"), ["passive"])
        self.assertEqual(rules("The pin is not driven by the board.", "instruction"), ["passive"])
        self.assertEqual(rules("The wire is connected to GND.", "description"), [])
        self.assertEqual(rules("Connect the wire to GND.", "instruction"), [])

    def test_abbreviations(self) -> None:
        self.assertEqual(rules("The PCM stops the current."), ["abbreviation"])
        self.assertEqual(rules("The PCM (protection circuit) stops the current."), [])
        self.assertEqual(rules("The protection circuit (PCM) stops it. The PCM is small."), [])
        self.assertEqual(rules("The PCM stops the current.", known=["PCM"]), [])
        self.assertEqual(rules("Use 3.3 V and 20 mA. Check the 5V pin."), [])  # units
        self.assertEqual(rules("The PCM stops it. The PCM is small."), ["abbreviation"])  # once per text
        self.assertEqual(rules("Two LEDs light up.", known=["LED"]), [])
        self.assertEqual(rules("Connect it to GND.", known=[]), ["abbreviation"])  # also at the end of a sentence
        self.assertEqual(rules("Use it, e.g. on a desk."), [])
        self.assertEqual(rules("Set the pin HIGH, then LOW. Do NOT touch it."), [])
        self.assertEqual(rules("Use INPUT_PULLUP and the ESP32 or LM35 board."), [])
        self.assertEqual(rules("Solder it to the PCB."), ["abbreviation"])

    def test_glossary_explains_abbreviations(self) -> None:
        from pinbin.ste_lint import explained_abbreviations

        got = explained_abbreviations([{"term": "I2C Bus (SDA/SCL)", "keywords": "sda, scl,vcc, two words,x"}])
        self.assertTrue({"I2C", "SDA", "SCL", "VCC"} <= got)
        self.assertNotIn("TWO WORDS", got)

    def test_empty_and_non_text(self) -> None:
        self.assertEqual(lint_text(""), [])
        self.assertEqual(lint_text(None), [])  # type: ignore[arg-type]


class FieldTests(unittest.TestCase):
    def test_fields_and_paths(self) -> None:
        args = {
            "name": "The PCM board",  # names are not checked
            "notes": "The PCM stops the current.",
            "care_notes": [{"severity": "check", "text": "The cell is charged by the board."}],
            "checks": [{"title": "Before connecting", "body": "Fine text."}],
            "electrical_facts": {"note": "The XYZ pin."},  # facts are data, not prose
            "code_source": "// The ABC thing",
        }
        got = [(w["field"], w["rule"]) for w in lint_fields(args)]
        self.assertEqual(got, [("notes", "abbreviation"), ("care_notes[0].text", "passive"), ("checks[0].title", "ing_noun")])
        self.assertEqual(lint_fields(args, known_abbr=["PCM"])[0]["field"], "care_notes[0].text")


# The texts that are in Pinbin itself. A text is a string of six words or more. ${x} counts as one word.
KNOWN = {"GND", "LED", "XIAO", "SDA", "SCL", "CLK", "RST", "VIN", "VCC", "BAT", "SWCLK", "SWDIO", "POWER"}  # Names that are printed on the boards
STRING = re.compile(r"(?P<q>['`\"])(?P<s>(?:\\.|(?!(?P=q)).)*?)(?P=q)", re.DOTALL)
PLACE = re.compile(r"\$\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}")


def fixed_texts(source: str) -> list[str]:
    out = []
    source = re.sub(r"^(import .*|\s*//.*)$|\s// .*$", "", source, flags=re.M)
    for m in STRING.finditer(source):
        s = PLACE.sub(" X ", m["s"]).replace("\\'", "'").replace("\\n", " ")
        for part in re.split(r"<[^>]*>", s):  # A tag ends a text
            part = re.sub(r"\s+", " ", part).strip()
            code = part.count(";") > 2 or part.count("{") > 1 or re.search(r"[{};]\s*$|^\s*[.#\[]|class=|=>|\bfunction\b|\bconst\b", part)
            if len(re.findall(r"[A-Za-z][a-z]+", part)) >= 6 and not code:
                out.append(part)
    return out


class FixedTextTests(unittest.TestCase):
    def test_every_fixed_text_is_plain_english(self) -> None:
        bad, n = [], 0
        for f in sorted((STATIC / "js").rglob("*.js")):
            for t in fixed_texts(f.read_text("utf-8")):
                n += 1
                bad += [(f.name, w["rule"], w["sentence"]) for w in lint_text(t, "description", KNOWN)]
        self.assertGreater(n, 100)
        self.assertEqual(bad, [])
