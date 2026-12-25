"""The STE plain-language check: each rule must fire on a bad example and stay quiet on a good one."""
from __future__ import annotations

import re
import unittest

from pinbin.server import STATIC
from pinbin.ste_lint import _BRITISH_RE, lint_text, sentences, word_count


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

    def test_american_english(self) -> None:
        self.assertEqual(rules("The colours of the wires are red and grey."), ["american", "american"])
        self.assertEqual(rules("The colors of the wires are red and gray."), [])
        self.assertEqual(rules("Organise the drawers. The organizer is on the desk."), ["american"])
        self.assertEqual(rules("The multimeter is in the center. Otherwise, exercise and promise a precise noise."), [])
        self.assertEqual(rules("Its programme has 5 centimetres, analysed."), ["american"] * 3)
        fix = [w["fix"] for w in lint_text("Look at the Colour, and recognise it.", "description")]
        self.assertEqual(fix, ["Write American English: 'color', not 'Colour'.", "Write American English: 'recognize', not 'recognise'."])

    def test_empty_and_non_text(self) -> None:
        self.assertEqual(lint_text(""), [])
        self.assertEqual(lint_text(None), [])  # type: ignore[arg-type]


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


# Old records and old addresses still have the British spelling. These lines read them.
OLD_SPELLING = {"core.js": 1, "project.js": 1, "solder-project.js": 1, "router.js": 1, "resistor.js": 1, "agent.js": 1, "solder-data.js": 1, "kinds.py": 1}


class FixedTextTests(unittest.TestCase):
    @unittest.skipIf(STATIC.parent.parent.name == "mutants", "mutmut makes many copies of each line, and has no notes")
    def test_everything_is_american_english(self) -> None:
        """Also the names in the code, the guides for agents and the notes, so that nobody copies an old word."""
        root, found = STATIC.parent.parent, {}
        files = [f for d in ("pinbin", "docs") for f in sorted((root / d).rglob("*")) if f.suffix in (".js", ".py", ".md", ".html", ".css", ".json", ".ino") and "vendor" not in f.parts]
        self.assertGreater(len(files), 80)
        for f in [*files, root / "README.md", root / "AGENTS.md"]:
            if f.name != "ste_lint.py":
                for n, line in enumerate(f.read_text("utf-8").splitlines(), 1):
                    if f.suffix == ".md" and "guide" not in f.parts:
                        line = re.sub(r"`[^`]*`", "", line)  # The notes can name an old word in code
                    if _BRITISH_RE.search(line):
                        found.setdefault(f.name, []).append(f"{n}: {_BRITISH_RE.search(line)[0]}")
        self.assertEqual({k: v for k, v in found.items() if len(v) != OLD_SPELLING.get(k)}, {})

    def test_every_fixed_text_is_plain_english(self) -> None:
        bad, n = [], 0
        for f in sorted((STATIC / "js").rglob("*.js")):
            for t in fixed_texts(f.read_text("utf-8")):
                n += 1
                bad += [(f.name, w["rule"], w["sentence"]) for w in lint_text(t, "description", KNOWN)]
        self.assertGreater(n, 100)
        self.assertEqual(bad, [])
