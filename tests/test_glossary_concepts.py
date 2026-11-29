"""The glossary is a live document: terms store the data concepts they explain, and writes report gaps."""
from __future__ import annotations

import sqlite3
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app.glossary_concepts import (
    DEFAULT_CONCEPT_TERMS,
    concepts_of_item,
    fixed_concepts,
    glossary_gaps,
    is_valid_concept,
    normalize_concepts,
)
from app.glossary_seed import GLOSSARY_META, GLOSSARY_SEED
from app.main import create_app
from tests.test_mcp_facts import _call, _settings


class ConceptVocabularyTests(unittest.TestCase):
    def test_every_fixed_concept_has_a_starter_term(self) -> None:
        missing = [c for c in fixed_concepts() if c not in DEFAULT_CONCEPT_TERMS]
        self.assertEqual(missing, [])

    def test_default_links_point_to_real_terms(self) -> None:
        seed_ids = {t["id"] for t in GLOSSARY_SEED}
        for concept, ids in DEFAULT_CONCEPT_TERMS.items():
            self.assertTrue(is_valid_concept(concept), concept)
            for tid in ids:
                self.assertIn(tid, seed_ids, f"{concept} -> {tid}")
        for tid in GLOSSARY_META:
            self.assertIn(tid, seed_ids, tid)

    def test_normalize_rejects_unknown_values(self) -> None:
        clean, bad = normalize_concepts(["kind:relay", "Interface:CAN", "kind:spaceship", "nonsense"])
        self.assertEqual(clean, ["kind:relay", "interface:can"])
        self.assertEqual(bad, ["kind:spaceship", "nonsense"])

    def test_concepts_come_only_from_structured_facts(self) -> None:
        item = {
            "name": "Relay module with I2C in its name",
            "electrical_facts": {
                "kind": "relay",
                "hazards": ["inductive"],
                "interfaces": ["CAN"],
                "pins": [{"label": "GND", "kind": "gnd"}, {"label": "SDA", "kind": "io", "role": "i2c_sda"}],
                "vin": [4.5, 5.5],
            },
        }
        got = concepts_of_item(item)
        self.assertIn("kind:relay", got)
        self.assertIn("hazard:inductive", got)
        self.assertIn("pin_role:i2c_sda", got)
        self.assertIn("interface:can", got)
        self.assertIn("fact:vin", got)
        self.assertNotIn("interface:i2c", got)  # the name is never read

    def test_gaps(self) -> None:
        gl = [{"id": "relay", "concepts": ["kind:relay"]}]
        gaps = glossary_gaps(["kind:relay", "interface:can"], gl)
        self.assertEqual([g["concept"] for g in gaps], ["interface:can"])


class GlossaryLiveDocumentTests(unittest.TestCase):
    def test_seed_links_and_mcp_gap_flow(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                gl = {t["id"]: t for t in client.get("/api/glossary").json()}
                self.assertIn("kind:relay", gl["relay"]["concepts"])
                self.assertIn("hazard:inductive", gl["flyback-diode"]["concepts"])
                cfg = client.get("/api/config").json()
                self.assertEqual(cfg["glossary_concepts"]["kind:relay"], "Part type: relay")

                part = _call(
                    client,
                    "create_part",
                    {
                        "name": "CAN board",
                        "category": "Modules",
                        "electrical_facts": {"kind": "module", "hazards": [], "interfaces": ["CAN"]},
                    },
                )
                self.assertEqual([g["concept"] for g in part["glossary_gaps"]], ["interface:can"])
                summary = _call(client, "inventory_summary", {})
                self.assertIn("interface:can", [g["concept"] for g in summary["glossary_gaps"]])

                term = _call(
                    client,
                    "create_glossary_term",
                    {
                        "id": "can-bus",
                        "term": "CAN Bus",
                        "summary": "A two-wire bus that lets many devices talk.",
                        "concepts": ["interface:CAN", "kind:spaceship"],
                    },
                )
                self.assertEqual(term["id"], "can-bus")
                self.assertEqual(term["concepts"], ["interface:can"])
                self.assertEqual(len(term["data_warnings"]), 1)

                again = _call(client, "update_part", {"part_id": part["id"], "name": "CAN board v2"})
                self.assertNotIn("glossary_gaps", again)

                res = client.post(
                    "/mcp",
                    json={
                        "jsonrpc": "2.0",
                        "id": 2,
                        "method": "tools/call",
                        "params": {"name": "create_glossary_term", "arguments": {"id": "can-bus", "term": "Dup"}},
                    },
                ).json()["result"]
                self.assertTrue(res["isError"])
                self.assertIn("already exists", res["content"][0]["text"])

    def test_user_edits_to_concepts_survive_restart(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            settings = _settings(Path(td))
            with TestClient(create_app(settings)) as client:
                _call(client, "update_glossary_term", {"term_id": "relay", "concepts": []})
            with TestClient(create_app(settings)) as client:
                gl = {t["id"]: t for t in client.get("/api/glossary").json()}
                self.assertEqual(gl["relay"]["concepts"], [])

    def test_old_database_gets_concepts(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            settings = _settings(Path(td))
            with TestClient(create_app(settings)):
                pass
            db = sqlite3.connect(settings.db_path)
            db.execute("UPDATE glossary SET concepts = NULL")
            db.commit()
            db.close()
            with TestClient(create_app(settings)) as client:
                gl = {t["id"]: t for t in client.get("/api/glossary").json()}
                self.assertIn("kind:relay", gl["relay"]["concepts"])


if __name__ == "__main__":
    unittest.main()
