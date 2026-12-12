"""Tests for workbench features: batch bin assignment, shared-image safety, and power budget facts."""
from __future__ import annotations

import tempfile
import unittest

from tests.board_fixtures import esp32_c3_supermini_facts, xiao_esp32c3_facts
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import (
    _normalize_electrical_facts,
    batch_assign_bin,
    create_part,
    create_shopping_item,
    init_db,
    is_image_referenced,
)
from app.main import create_app


def _make_settings(tmpdir: Path) -> Settings:
    data_dir = tmpdir / "data"
    images_dir = data_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)
    return Settings(
        local_dev_mode=True,
        cf_team_domain="",
        cf_policy_aud="",
        data_dir=data_dir,
        seed_file=tmpdir / "seed.json",
        max_upload_mb=10,
        mcp_enabled=True,
        mcp_read_only=False,
        mcp_api_token="test-token",
    )


class FeatureTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp_path = Path(self._tmp.name)
        self.settings = _make_settings(self.tmp_path)
        init_db(self.settings)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_power_budget_electrical_facts_normalization(self) -> None:
        clean = _normalize_electrical_facts(
            {
                "logic": "v33",
                "ma": "120.556",
                "reg_ma": 500,
                "mah": 2000,
            }
        )
        self.assertEqual(clean["ma"], 120.56)
        self.assertEqual(clean["reg_ma"], 500.0)
        self.assertEqual(clean["mah"], 2000.0)

        invalid = _normalize_electrical_facts(
            {
                "ma": -5,
                "reg_ma": 0,
                "mah": 999999,
            }
        )
        self.assertNotIn("ma", invalid)
        self.assertNotIn("reg_ma", invalid)
        self.assertNotIn("mah", invalid)

        nan_vals = _normalize_electrical_facts(
            {
                "ma": float("nan"),
                "reg_ma": float("inf"),
                "mah": "nope",
            }
        )
        self.assertEqual(nan_vals, {})

    def test_batch_assign_bin_and_clear(self) -> None:
        p1 = create_part(self.settings.db_path, {"name": "BME280", "category": "Sensors"})
        p2 = create_part(self.settings.db_path, {"name": "OLED", "category": "Displays"})
        p3 = create_part(self.settings.db_path, {"name": "ESP32", "category": "Microcontrollers", "location": "A1"})

        app = create_app(self.settings)
        with TestClient(app) as client:
            res = client.post(
                "/api/parts/batch-bin",
                json={"part_ids": [p1["id"], p2["id"]], "location": "B2"},
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(res.status_code, 200)
            body = res.json()
            self.assertEqual(body["updated_count"], 2)
            self.assertEqual(body["location"], "B2")
            self.assertEqual({p["location"] for p in body["parts"]}, {"B2"})

            # Clear bin on p1 only
            res_clear = client.post(
                "/api/parts/batch-bin",
                json={"part_ids": [p1["id"]], "location": ""},
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(res_clear.status_code, 200)
            self.assertEqual(res_clear.json()["parts"][0]["location"], "")

            # p3 remains untouched
            parts = {p["id"]: p for p in client.get("/api/parts").json()}
            self.assertEqual(parts[p1["id"]]["location"], "")
            self.assertEqual(parts[p2["id"]]["location"], "B2")
            self.assertEqual(parts[p3["id"]]["location"], "A1")

        with self.assertRaises(ValueError):
            batch_assign_bin(self.settings.db_path, [], "A1")

    def test_shared_image_kept_when_restock_shopping_item_deleted(self) -> None:
        img_name = "a1b2c3d4e5f60718293a4b5c6d7e8f90.webp"
        img_file = self.settings.images_dir / img_name
        img_file.write_bytes(b"RIFF\x10\x00\x00\x00WEBPVP8 ")

        part = create_part(
            self.settings.db_path,
            {"name": "ESP32-C3 SuperMini", "category": "Microcontrollers", "image_path": img_name},
        )
        restock = create_shopping_item(
            self.settings.db_path,
            {"name": "ESP32-C3 SuperMini", "category": "Microcontrollers", "image_path": img_name, "why_needed": "Restock"},
        )
        self.assertTrue(is_image_referenced(self.settings.db_path, img_name))

        app = create_app(self.settings)
        with TestClient(app) as client:
            # Deleting the restock shopping item must NOT delete the part's image
            r_del_shop = client.delete(
                f"/api/shopping/{restock['id']}",
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r_del_shop.status_code, 200)
            self.assertTrue(img_file.exists(), "Part photo must remain on disk while part references it")
            self.assertTrue(is_image_referenced(self.settings.db_path, img_name))

            # Once the part itself is deleted, no rows reference the file, so it is cleaned up
            r_del_part = client.delete(
                f"/api/parts/{part['id']}",
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r_del_part.status_code, 200)
            self.assertFalse(is_image_referenced(self.settings.db_path, img_name))
            self.assertFalse(img_file.exists(), "Unreferenced image should be removed after last owner is deleted")

    def test_project_net_wired_progress_and_preservation(self) -> None:
        from app.db import create_project, set_project_nets

        proj = create_project(self.settings.db_path, {"name": "Desk Clock"})
        p1 = create_part(self.settings.db_path, {"name": "ESP32-S3", "category": "Microcontrollers"})
        p2 = create_part(self.settings.db_path, {"name": "OLED", "category": "Displays"})
        app = create_app(self.settings)

        with TestClient(app) as client:
            r1 = client.post(
                f"/api/projects/{proj['id']}/items",
                json={"part_id": p1["id"], "ref": "mcu", "role": "mcu"},
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r1.status_code, 201)
            r2 = client.post(
                f"/api/projects/{proj['id']}/items",
                json={"part_id": p2["id"], "ref": "oled", "role": "periph"},
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r2.status_code, 201)

            updated = set_project_nets(
                self.settings.db_path,
                proj["id"],
                [
                    {"id": "net_i2c", "name": "I2C bus", "kind": "i2c", "conns": [["mcu", "GPIO8"], ["oled", "SDA"]]},
                    {"id": "net_3v3", "name": "3.3V power", "kind": "v33", "rail": 3.3, "conns": [["mcu", "3V3"], ["oled", "VCC"]]},
                ],
            )
            self.assertIsNotNone(updated)
            self.assertEqual([n["wired"] for n in updated["nets"]], [False, False])

            # Mark one wire as wired via PATCH
            r_patch = client.patch(
                f"/api/projects/{proj['id']}/nets/net_i2c",
                json={"wired": True},
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r_patch.status_code, 200)
            by_id = {n["id"]: n["wired"] for n in r_patch.json()["nets"]}
            self.assertEqual(by_id, {"net_i2c": True, "net_3v3": False})

            # Replacing nets without explicit wired flags preserves previous wired state by id
            preserved = set_project_nets(
                self.settings.db_path,
                proj["id"],
                [
                    {"id": "net_i2c", "name": "I2C bus renamed", "kind": "i2c", "conns": [["mcu", "GPIO8"], ["oled", "SDA"]]},
                    {"id": "net_3v3", "name": "3.3V power", "kind": "v33", "rail": 3.3, "conns": [["mcu", "3V3"], ["oled", "VCC"]]},
                ],
            )
            self.assertEqual({n["id"]: n["wired"] for n in preserved["nets"]}, {"net_i2c": True, "net_3v3": False})

            # Reset all wired flags cleanly
            r_reset = client.post(
                f"/api/projects/{proj['id']}/nets/reset-wired",
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r_reset.status_code, 200)
            self.assertEqual({n["id"]: n["wired"] for n in r_reset.json()["nets"]}, {"net_i2c": False, "net_3v3": False})

            # Unknown wire id returns 404
            r_missing = client.patch(
                f"/api/projects/{proj['id']}/nets/does_not_exist",
                json={"wired": True},
                headers={"Sec-Fetch-Site": "same-origin"},
            )
            self.assertEqual(r_missing.status_code, 404)

    def test_mcp_wiring_audit_catches_novice_safety_gaps(self) -> None:
        from app.mcp import SERVER_INSTRUCTIONS, _audit_project_wiring

        # Confirm MCP server instructions encode complete-novice + STE + safe build order rules
        self.assertIn("COMPLETE ELECTRONICS NOVICE", SERVER_INSTRUCTIONS)
        self.assertIn("Simplified Technical English (STE)", SERVER_INSTRUCTIONS)
        self.assertIn("Connect power/battery LAST", SERVER_INSTRUCTIONS)

        sample = {
            "name": "Smartwatch Prototype",
            "description": "Wearable wrist watch",
            "tags": ["wearable"],
            "items": [
                {"ref": "mcu", "role": "mcu", "category": "Microcontrollers", "name": "ESP32-C3 SuperMini", "electrical_facts": {"strap": ["GPIO8", "GPIO9"], "kind": "mcu", "hazards": [], "pin_prefix": "GPIO", "pins": [{"label": "TX", "kind": "io", "role": "uart_tx"}, {"label": "GPIO20", "kind": "io"}, {"label": "GPIO8", "kind": "strap"}, {"label": "GPIO9", "kind": "strap"}, {"label": "5V", "kind": "pwr"}, {"label": "GND", "kind": "gnd"}]}},
                {"ref": "bat", "role": "power", "name": "500mAh Li-Po Battery", "electrical_facts": {"kind": "battery", "hazards": ["lipo"]}},
                {"ref": "chg", "role": "power", "name": "TP4056 Charger", "electrical_facts": {"kind": "charger", "hazards": ["charger"]}},
                {"ref": "diode", "role": "power", "name": "1N5817 Schottky Diode", "electrical_facts": {"kind": "diode", "hazards": []}},
                {"ref": "disp", "role": "periph", "name": "IPS Display", "electrical_facts": {"kind": "display", "hazards": [], "pins": [{"label": "BLK", "kind": "io", "role": "backlight"}]}},
                {"ref": "rtc", "role": "periph", "name": "DS3231 RTC Module", "electrical_facts": {"kind": "rtc", "hazards": ["coin_charger"]}},
                {"ref": "btn", "role": "periph", "name": "6x6 Tactile Button", "electrical_facts": {"kind": "button", "hazards": []}},
                {"ref": "gps", "role": "periph", "name": "GPS Module", "electrical_facts": {"kind": "module", "hazards": [], "pins": [{"label": "TX", "kind": "io", "role": "uart_tx"}]}},
            ],
            "nets": [
                {"id": "n_bat", "name": "Battery", "kind": "bat", "conns": [["bat", "B+"], ["chg", "B+"], ["diode", "A"], ["mcu", "5V"]]},
                {"id": "n_blk", "name": "Backlight", "kind": "sig", "conns": [["mcu", "GPIO20"], ["disp", "BLK"]]},
                {"id": "n_uart", "name": "Serial", "kind": "sig", "conns": [["mcu", "TX"], ["gps", "TX"]]},
                {"id": "n_i2c", "name": "I2C", "kind": "i2c", "conns": [["mcu", "GPIO8/9"], ["rtc", "SDA/SCL"]]},
                {"id": "n_bad", "name": "Coin cell", "kind": "bat", "conns": [["rtc", "VBAT"], ["n7", "+"]]},
            ],
            "checks": [],
        }
        report = _audit_project_wiring(sample)
        self.assertEqual(report["status"], "issues_found")
        self.assertTrue(any("n7" in e for e in report["errors"]), "Must flag unresolved ref n7 as an error")

        joined_warnings = "\n".join(report["warnings"]).lower()
        self.assertIn("headroom risk", joined_warnings)
        self.assertIn("gpio current risk", joined_warnings)
        self.assertTrue(any("serial wiring error" in e.lower() for e in report["errors"]), "TX joined to TX (by pin roles) must be an error")
        self.assertIn("charge_ma", joined_warnings)
        self.assertIn("'coin_cell_charging'", joined_warnings)
        self.assertIn("'button_wiring'", joined_warnings)
        self.assertIn("'battery_pouch'", joined_warnings)

        # Agent-agnostic: a check satisfies the audit by its structured `covers` field, whatever its wording.
        covered = dict(sample)
        covered["checks"] = [
            {"severity": "danger", "title": "Any words at all", "body": "", "covers": ["coin_cell_charging", "button_wiring"]},
        ]
        cw = "\n".join(_audit_project_wiring(covered)["warnings"]).lower()
        self.assertNotIn("'coin_cell_charging'", cw)
        self.assertNotIn("'button_wiring'", cw)
        # And wording alone does not satisfy it.
        worded = dict(sample)
        worded["checks"] = [{"severity": "danger", "title": "Disable the CR2032 coin cell charging circuit", "body": ""}]
        self.assertIn("'coin_cell_charging'", "\n".join(_audit_project_wiring(worded)["warnings"]).lower())
        self.assertIn("explicit ground nets", joined_warnings)
        self.assertIn("unverified electrical_facts", joined_warnings)

        # Data-driven Li-Po charge_ma / protected / power_path rules (zero hardcoded chip names)
        overcharge_proj = {
            "name": "Overcharge Test",
            "items": [
                {"ref": "mcu", "role": "mcu", "category": "Microcontrollers", "name": "ESP32-C3 SuperMini", "electrical_facts": {**esp32_c3_supermini_facts(), "ma": 80, "kind": "mcu", "hazards": []}},
                {"ref": "bat", "role": "power", "name": "350mAh Li-Po Battery", "electrical_facts": {"vout": 3.7, "mah": 350, "protected": False, "kind": "battery", "hazards": ["lipo"]}},
                {"ref": "chg", "role": "power", "name": "Generic 1A Charger", "electrical_facts": {"charge_ma": 1000, "power_path": False, "kind": "charger", "hazards": ["charger"]}},
            ],
            "nets": [
                {"id": "n_gnd", "name": "GND", "kind": "gnd", "conns": [["bat", "-"], ["chg", "B-"], ["mcu", "GND"]]},
                {"id": "n_bat", "name": "Battery", "kind": "bat", "conns": [["bat", "+"], ["chg", "B+"], ["mcu", "5V"]]},
            ],
            "checks": [{"severity": "danger", "title": "Isolate USB while charging", "body": ""}],
        }
        r_over = _audit_project_wiring(overcharge_proj)
        self.assertEqual(r_over["status"], "issues_found")
        joined_err = "\n".join(r_over["errors"]).lower()
        self.assertIn("check the li-po charge current", joined_err)
        self.assertIn("unprotected li-po cell", joined_err)

        safe_lipo_proj = {
            "name": "Safe XIAO Watch",
            "items": [
                {
                    "ref": "mcu",
                    "role": "mcu",
                    "category": "Microcontrollers",
                    "name": "Seeed Studio XIAO ESP32-C3",
                    "electrical_facts": {**xiao_esp32c3_facts(), "ma": 35, "charge_ma": 380, "power_path": True, "kind": "mcu", "hazards": ["charger"]},
                    "source_check": {"read": True, "stale": False, "facts": {"pins": "found"}},
                },
                {
                    "ref": "bat",
                    "role": "power",
                    "name": "500mAh Li-Po Battery",
                    "electrical_facts": {
                        "vout": 3.7,
                        "mah": 500,
                        "protected": True,
                        "kind": "battery",
                        "hazards": ["lipo"],
                        "max_charge_ma": 500,
                        "sources": ["https://example.test/fixture/lipo-500mah"],
                    },
                    "source_check": {"read": True, "stale": False, "facts": {}},
                },
            ],
            "nets": [
                {"id": "n_gnd", "name": "BAT-", "kind": "gnd", "conns": [["bat", "-"], ["mcu", "BAT-"]]},
                {"id": "n_bat", "name": "BAT+", "kind": "bat", "conns": [["bat", "+"], ["mcu", "BAT+"]]},
            ],
            "checks": [
                {
                    "severity": "danger",
                    "title": "Protect the battery pouch with Kapton tape and an enclosure",
                    "body": "",
                    # The battery wires end on the BAT+ / BAT- solder pads, so the user must solder: "soldering".
                    "covers": ["battery_pouch", "shorts", "charge_current", "soldering"],
                },
            ],
        }
        r_safe = _audit_project_wiring(safe_lipo_proj)
        self.assertEqual(r_safe["status"], "unverified")
        self.assertTrue(r_safe["draft"])
        safe_lipo_proj["checks"][0]["is_done"] = True
        r_safe = _audit_project_wiring(safe_lipo_proj)
        self.assertEqual(r_safe["status"], "unverified")
        self.assertEqual(r_safe["errors"], [])
        # The battery has no pin data. The wire name alone cannot prove its return.
        self.assertEqual(len(r_safe["warnings"]), 1)
        self.assertIn("cannot trace a return wire", r_safe["warnings"][0])

        # Regression test: an RTC note mentioning "coin-cell charging" must NOT trigger Li-Po charger warnings
        no_charger_proj = {
            "name": "Clock Only",
            "items": [
                {"ref": "mcu", "role": "mcu", "category": "Microcontrollers", "name": "ESP32-C3 SuperMini", "electrical_facts": {**esp32_c3_supermini_facts(), "ma": 80, "kind": "mcu", "hazards": []}},
                {"ref": "bat", "role": "power", "name": "500mAh Li-Po Battery", "electrical_facts": {"mah": 500, "kind": "battery", "hazards": ["lipo"]}},
                {
                    "ref": "rtc",
                    "role": "periph",
                    "category": "Sensors",
                    "name": "DS3231 RTC Module",
                    "project_notes": "Disable the coin-cell charging circuit before inserting CR2032.",
                    "electrical_facts": {"logic": "v33", "vin": [2.3, 5.5], "ma": 1, "kind": "rtc", "hazards": ["coin_charger"]},
                },
            ],
            "nets": [
                {"id": "n_gnd", "name": "Common GND", "kind": "gnd", "conns": [["mcu", "GND"], ["bat", "-"], ["rtc", "GND"]]},
                {"id": "n_i2c", "name": "I2C", "kind": "i2c", "conns": [["mcu", "GPIO3/5"], ["rtc", "SDA/SCL"]]},
            ],
            "checks": [
                {"severity": "danger", "title": "Disable CR2032 charging circuit on RTC", "body": ""},
                {"severity": "check", "title": "Check I2C pull-up resistors", "body": ""},
            ],
        }
        r2 = _audit_project_wiring(no_charger_proj)
        self.assertEqual(r2["status"], "unverified")
        w2 = "\n".join(r2["warnings"]).lower()
        self.assertNotIn("prog resistor", w2, "RTC note about coin-cell charging must not trigger TP4056 charger warning")
        self.assertNotIn("explicit ground nets", w2, "Explicit kind='gnd' net must satisfy ground invariant")

        # Regression test: a 5V boost converter in the battery chain must NOT trigger Li-Po headroom warning
        boost_proj = {
            "name": "Boosted Sensor",
            "items": [
                {"ref": "mcu", "role": "mcu", "category": "Microcontrollers", "name": "ESP32-C3 SuperMini", "electrical_facts": {**esp32_c3_supermini_facts(), "ma": 80, "kind": "mcu", "hazards": []}},
                {"ref": "bat", "role": "power", "name": "500mAh Li-Po Battery", "electrical_facts": {"mah": 500, "vout": 3.7, "kind": "battery", "hazards": ["lipo"]}},
                {"ref": "boost", "role": "power", "name": "5V Step-Up Boost Module", "electrical_facts": {"vout": 5.0, "ma": 200, "kind": "regulator", "hazards": []}},
            ],
            "nets": [
                {"id": "n_gnd", "name": "Common GND", "kind": "gnd", "conns": [["bat", "-"], ["boost", "GND"], ["mcu", "GND"]]},
                {"id": "n_bat", "name": "Boosted 5V", "kind": "bat", "conns": [["bat", "+"], ["boost", "VIN"], ["boost", "VOUT"], ["mcu", "5V"]]},
            ],
            "checks": [{"severity": "check", "title": "Verify boost output is 5.0 V before connecting MCU", "body": ""}],
        }
        r3 = _audit_project_wiring(boost_proj)
        self.assertEqual(r3["status"], "unverified")
        self.assertNotIn("headroom risk", "\n".join(r3["warnings"]).lower())


if __name__ == "__main__":
    unittest.main()
