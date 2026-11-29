"""Part type and hazards come only from data (electrical_facts.kind / hazards), never from names."""
from __future__ import annotations

import unittest

from app.db import _normalize_electrical_facts
from app.mcp import _audit_project_wiring
from tests.board_fixtures import esp32_c3_supermini_facts


class PartFactsTests(unittest.TestCase):
    def test_normalizer_keeps_known_values_only(self) -> None:
        f = _normalize_electrical_facts({"kind": "battery", "hazards": ["lipo", "made-up"], "color": "red"})
        self.assertEqual(f, {"kind": "battery", "hazards": ["lipo"], "color": "red"})
        # An empty list is kept: it means "checked, no special hazard".
        self.assertEqual(_normalize_electrical_facts({"hazards": []}), {"hazards": []})
        self.assertEqual(_normalize_electrical_facts({"kind": "not-a-kind"}), {})

    def test_part_pin_labels(self) -> None:
        from app.part_facts import part_pin_labels

        item = {"electrical_facts": {"pins": [{"label": "GND"}, {"label": " DAT "}, {"label": "GND"}, {"label": ""}, "x", {}]}}
        self.assertEqual(part_pin_labels(item), ["GND", "DAT"])
        self.assertEqual(part_pin_labels({"electrical_facts": {}}), [])
        self.assertEqual(part_pin_labels(None), [])

    def test_audit_reports_unclassified_parts_and_ignores_names(self) -> None:
        proj = {
            "name": "Name only",
            "items": [
                {"ref": "mcu", "role": "mcu", "category": "Microcontrollers", "name": "Board",
                 "electrical_facts": {**esp32_c3_supermini_facts(), "kind": "mcu", "hazards": []}},
                # Named like a Li-Po battery, but with no classification data.
                {"ref": "bat", "role": "power", "name": "500mAh Li-Po Battery", "electrical_facts": {"mah": 500}},
            ],
            "nets": [
                {"id": "g", "name": "GND", "kind": "gnd", "conns": [["mcu", "GND"], ["bat", "-"]]},
            ],
            "checks": [],
        }
        r = _audit_project_wiring(proj)
        self.assertEqual(r["status"], "issues_found")
        self.assertTrue(any("Unclassified part 500mAh Li-Po Battery" in e for e in r["errors"]))
        # No Li-Po rules fire from the name alone.
        self.assertFalse(any("li-po" in w.lower() and "charge" in w.lower() for w in r["warnings"]))


if __name__ == "__main__":
    unittest.main()


class GroundWireDataTests(unittest.TestCase):
    def test_power_pin_on_ground_wire_is_a_danger(self) -> None:
        mcu_facts = {
            **esp32_c3_supermini_facts(),
            "kind": "mcu",
            "hazards": [],
        }
        proj = {
            "name": "Short",
            "items": [
                {"ref": "mcu", "role": "mcu", "category": "Microcontrollers", "name": "Board", "electrical_facts": mcu_facts},
                {"ref": "s", "role": "periph", "name": "Sensor",
                 "electrical_facts": {"kind": "analog_sensor", "hazards": [], "pins": [{"label": "VCC", "kind": "pwr"}]}},
            ],
            "nets": [{"id": "g", "name": "GND", "kind": "gnd", "conns": [["mcu", "GND"], ["s", "VCC"]]}],
            "checks": [],
        }
        r = _audit_project_wiring(proj)
        self.assertTrue(any("short circuit" in e.lower() and "'VCC'" in e for e in r["errors"]))


class GlossaryCorrectionTests(unittest.TestCase):
    def test_old_wrong_text_is_fixed_but_edits_are_kept(self) -> None:
        import sqlite3
        import tempfile
        from pathlib import Path

        from app.config import Settings
        from app.db import init_db
        from app.glossary_seed import GLOSSARY_CORRECTIONS

        with tempfile.TemporaryDirectory() as td:
            st = Settings(local_dev_mode=True, cf_team_domain="", cf_policy_aud="", data_dir=Path(td),
                          seed_file=Path(td) / "x.json", max_upload_mb=10)
            init_db(st)
            old_cap, new_cap = GLOSSARY_CORRECTIONS["capacitor"]["rule_of_thumb"]
            with sqlite3.connect(st.db_path) as c:
                c.execute("UPDATE glossary SET rule_of_thumb = ? WHERE id = 'capacitor'", (old_cap,))
                c.execute("UPDATE glossary SET rule_of_thumb = 'My own note' WHERE id = 'diode'")
            init_db(st)
            with sqlite3.connect(st.db_path) as c:
                self.assertEqual(c.execute("SELECT rule_of_thumb FROM glossary WHERE id='capacitor'").fetchone()[0], new_cap)
                self.assertEqual(c.execute("SELECT rule_of_thumb FROM glossary WHERE id='diode'").fetchone()[0], "My own note")
