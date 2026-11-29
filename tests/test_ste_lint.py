"""The STE plain-language check: each rule must fire on a bad example and stay quiet on a good one."""
from __future__ import annotations

import unittest

from app.ste_lint import lint_fields, lint_text, sentences, word_count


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
        from app.ste_lint import explained_abbreviations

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


if __name__ == "__main__":
    unittest.main()


class McpStyleWarningTests(unittest.TestCase):
    def test_write_returns_style_warnings(self) -> None:
        import tempfile
        from pathlib import Path

        from fastapi.testclient import TestClient

        from app.main import create_app
        from tests.test_mcp_facts import _call, _settings

        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                part = _call(client, "create_part", {
                    "name": "Cell",
                    "category": "Power",
                    "notes": "The QQZ stops the current before charging.",
                    "care_notes": [{"severity": "check", "text": "Charge it slowly."}],
                    "electrical_facts": {"kind": "battery", "hazards": ["lipo"]},
                })
                rules = sorted((w["field"], w["rule"]) for w in part["style_warnings"])
                self.assertEqual(rules, [("notes", "abbreviation"), ("notes", "ing_noun")])
                # GPIO is explained by the starter glossary, so it gets no warning.
                ok = _call(client, "update_part", {"part_id": part["id"], "notes": "Each GPIO pin reads one signal."})
                self.assertNotIn("style_warnings", ok)


class FixedTextTests(unittest.TestCase):
    """Pinbin's own starter glossary must pass the plain-language check."""

    def test_starter_glossary_is_plain_english(self) -> None:
        from app.glossary_seed import GLOSSARY_SEED
        from app.ste_lint import explained_abbreviations

        known = explained_abbreviations(GLOSSARY_SEED)
        bad = []
        for t in GLOSSARY_SEED:
            for field, kind in (("summary", "description"), ("rule_of_thumb", "instruction")):
                bad += [(t["id"], field, w["rule"], w["sentence"]) for w in lint_text(t[field], kind, known)]
        self.assertEqual(bad, [])

    def test_corrections_reach_the_newest_text(self) -> None:
        import sqlite3
        import tempfile
        from pathlib import Path

        from fastapi.testclient import TestClient

        from app.glossary_seed import GLOSSARY_CORRECTIONS, GLOSSARY_SEED
        from app.main import create_app
        from tests.test_mcp_facts import _settings

        seed = {t["id"]: t for t in GLOSSARY_SEED}
        for tid, fields in GLOSSARY_CORRECTIONS.items():
            for field, chain in fields.items():
                self.assertGreaterEqual(len(chain), 2, (tid, field))
                self.assertEqual(seed[tid][field], chain[-1], (tid, field))  # the seed has the newest text
        with tempfile.TemporaryDirectory() as td:
            settings = _settings(Path(td))
            with TestClient(create_app(settings)):
                pass
            # Put every old version back, plus one user edit, then start again.
            db = sqlite3.connect(settings.db_path)
            first_old = {}
            for tid, fields in GLOSSARY_CORRECTIONS.items():
                for field, chain in fields.items():
                    db.execute(f"UPDATE glossary SET {field} = ? WHERE id = ?", (chain[0], tid))
                    first_old[(tid, field)] = chain
            db.execute("UPDATE glossary SET summary = 'My own words.' WHERE id = 'spi'")
            db.commit()
            db.close()
            with TestClient(create_app(settings)) as client:
                gl = {t["id"]: t for t in client.get("/api/glossary").json()}
            for (tid, field), chain in first_old.items():
                if (tid, field) == ("spi", "summary"):
                    continue
                self.assertEqual(gl[tid][field], chain[-1], (tid, field))
            self.assertEqual(gl["spi"]["summary"], "My own words.")


class AppTextTests(unittest.TestCase):
    """Fixed user-facing texts in the app code (build guide, rules, panels, code checker) must be plain English."""

    @unittest.skipIf(
        __import__("pathlib").Path(__file__).resolve().parent.parent.name == "mutants",
        "The mutation tool adds its own code to the copied app files; this text scan reads the real files.",
    )
    def test_app_texts_are_plain_english(self) -> None:
        from app.glossary_seed import GLOSSARY_SEED
        from app.ste_lint import explained_abbreviations
        from tests.ste_fixed_texts import all_texts

        known = explained_abbreviations(GLOSSARY_SEED)
        texts = all_texts()
        self.assertGreater(len(texts), 100)  # the collector still finds the texts
        bad = [(f"{rel}:{line}", w["rule"], w["sentence"]) for rel, line, kind, s in texts for w in lint_text(s, kind, known)]
        self.assertEqual(bad, [])
