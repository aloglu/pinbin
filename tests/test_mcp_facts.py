"""MCP writes of electrical_facts are agent-agnostic: merged, validated, and every dropped value is reported."""
from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _settings(tmp: Path) -> Settings:
    return Settings(
        local_dev_mode=True,
        cf_team_domain="",
        cf_policy_aud="",
        data_dir=tmp,
        seed_file=tmp / "no_seed.json",
        max_upload_mb=10,
        mcp_enabled=True,
        mcp_read_only=False,
        mcp_api_token="",
    )


def _call(client: TestClient, name: str, args: dict) -> dict:
    res = client.post(
        "/mcp",
        json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}},
    ).json()
    result = res["result"]
    if result.get("isError"):
        raise AssertionError(result)
    if "structuredContent" in result:
        return result["structuredContent"]
    return json.loads(result["content"][0]["text"])


class McpFactsTests(unittest.TestCase):
    def test_merge_remove_and_feedback(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                created = _call(
                    client,
                    "create_part",
                    {
                        "name": "Board",
                        "category": "Microcontrollers",
                        "electrical_facts": {
                            "pins": [{"label": "D1", "gpio": "GPIO3", "kind": "io", "side": "L"}],
                            "sources": ["https://example.test/board"],
                        },
                    },
                )
                pid = created["id"]
                self.assertNotIn("data_warnings", created)

                # A partial update must NOT wipe the pin list or the sources.
                upd = _call(client, "update_part", {"part_id": pid, "electrical_facts": {"kind": "mcu", "hazards": []}})
                f = upd["electrical_facts"]
                self.assertEqual(f["kind"], "mcu")
                self.assertEqual(f["pins"][0]["label"], "D1")
                self.assertEqual(f["sources"], ["https://example.test/board"])

                # null removes one key only.
                upd = _call(client, "update_part", {"part_id": pid, "electrical_facts": {"sources": None}})
                self.assertNotIn("sources", upd["electrical_facts"])
                self.assertIn("pins", upd["electrical_facts"])

                # Invalid values are reported, not silently dropped or changed.
                upd = _call(
                    client,
                    "update_part",
                    {
                        "part_id": pid,
                        "electrical_facts": {
                            "kind": "microcontroller",
                            "hazards": ["fire"],
                            "pins": [{"label": "5V", "kind": "Power"}],
                            "made_up": 1,
                        },
                    },
                )
                msgs = "\n".join(upd.get("data_warnings") or [])
                self.assertIn("electrical_facts.kind", msgs)
                self.assertIn("['fire']", msgs)
                self.assertIn("'5V'", msgs)
                self.assertIn("made_up", msgs)
                # The stored kind is unchanged, and the bad pin did not replace or join the good one as "free to use".
                self.assertEqual(upd["electrical_facts"]["kind"], "mcu")
                self.assertNotIn("5V", [p["label"] for p in upd["electrical_facts"].get("pins") or []])



class McpWiringFeedbackTests(unittest.TestCase):
    def test_bad_wire_ends_are_reported(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                proj = _call(client, "create_project", {"name": "Wires"})
                res = _call(
                    client,
                    "set_project_wiring",
                    {
                        "project_id": proj["id"],
                        "nets": [
                            {"name": "Bad", "kind": "sig", "conns": [["U1.D1", "D1.A"]]},
                            {"name": "Good", "kind": "gnd", "conns": [["U1", "GND"], ["D1", "K"]]},
                        ],
                    },
                )
                self.assertEqual([n["name"] for n in res["nets"]], ["Good"])
                self.assertTrue(any("'Bad' was NOT saved" in m for m in res["data_warnings"]))


if __name__ == "__main__":
    unittest.main()


class McpFactWarningTests(unittest.TestCase):
    def test_saved_but_suspicious_values_are_reported(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                part = _call(client, "create_part", {
                    "name": "Sensor", "category": "Sensors",
                    "electrical_facts": {"kind": "i2c_sensor", "hazards": [], "i2c": "0x7A", "logic": "v33", "io": 5},
                })
                self.assertEqual(part["electrical_facts"]["i2c"], "0x7A")  # saved
                self.assertEqual(len(part["fact_warnings"]), 2)
                self.assertNotIn("data_warnings", part)
                ok = _call(client, "update_part", {"part_id": part["id"], "electrical_facts": {"i2c": "0x3C", "io": 3.6}})
                self.assertNotIn("fact_warnings", ok)
