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


class FactSanityBoundaryTests(unittest.TestCase):
    """Exact limits of the general sanity rules (found by the mutation test)."""

    def test_limits(self) -> None:
        from app.db import _normalize_electrical_facts
        from app.facts_check import fact_sanity_warnings as w

        self.assertEqual(w({"logic": "v33", "io": 4}), [])  # more than 4 V warns
        self.assertEqual(len(w({"logic": "v33", "io": 4.1})), 1)
        self.assertEqual(w({"logic": "v5", "io": 4.5}), [])  # less than 4.5 V warns
        self.assertEqual(w({"logic": "v5", "io": 5}), [])
        self.assertEqual(len(w({"logic": "v5", "io": 4.4})), 1)
        self.assertEqual(w({"mah": 0, "max_charge_ma": 10}), [])  # no capacity: no 2C rule
        self.assertEqual(len(w({"mah": 0.5, "max_charge_ma": 2})), 1)
        self.assertEqual(w({"mah": 100, "max_charge_ma": 200}), [])
        self.assertEqual(len(w({"charge_ma": 300, "hazards": "charger"})), 1)  # hazards must be a list
        # Pin names: chip names (gpio) and other names (also) count in any case; each list is checked.
        pins = [{"label": "D0", "gpio": "gpio2", "kind": "io"}, {"label": "D8", "also": ["sda1"], "kind": "io"}, {"label": "GND", "kind": "gnd"}]
        ok = {"kind": "mcu", "pins": pins, "strap": ["GPIO2"], "wake": ["SDA1"], "builtin_led": "D8", "i2c_default": {"sda": "D0"}, "spi_default": {"sck": "D8"}}
        self.assertEqual(w(ok), [])
        self.assertEqual(w({**ok, "spi_default": {"sck": "D9"}}), ["electrical_facts.spi_default.sck = D9 is not in the pin list. Check the pin map."])
        self.assertEqual(w({**ok, "builtin_led": "d8"}), [])
        # Only the first 12 hazard entries are read.
        self.assertEqual(_normalize_electrical_facts({"hazards": ["x"] * 12 + ["lipo"]}), {"hazards": []})


class BreadboardSizeFactsTests(unittest.TestCase):
    """bb_rows and bb_rails: the breadboard size for the Breadboard view.

    Values from the makers' pages: Pololu 1491 "170-Point Breadboard" has "17 rows of tie points" (17 x 10 = 170, so
    no rails); BusBoard BB830 has a "630 tie-point IC-circuit area" (63 rows) and "4 power rails".
    """

    def test_normalizer(self) -> None:
        from app.db import _normalize_electrical_facts

        self.assertEqual(_normalize_electrical_facts({"kind": "breadboard", "bb_rows": 17, "bb_rails": 0}),
                         {"kind": "breadboard", "bb_rows": 17, "bb_rails": 0})
        self.assertEqual(_normalize_electrical_facts({"bb_rows": 63, "bb_rails": 4}), {"bb_rows": 63, "bb_rails": 4})
        self.assertEqual(_normalize_electrical_facts({"bb_rails": 2}), {"bb_rails": 2})
        # Limits: 5..100 rows; 0, 2 or 4 rail lines; whole numbers only (no text, no bool).
        self.assertEqual(_normalize_electrical_facts({"bb_rows": 5}), {"bb_rows": 5})
        self.assertEqual(_normalize_electrical_facts({"bb_rows": 100}), {"bb_rows": 100})
        for bad in (4, 101, 17.5, "17", True, None, -1):
            self.assertEqual(_normalize_electrical_facts({"bb_rows": bad}), {}, bad)
        for bad in (1, 3, 6, "0", False, 0.0 + 0.5):
            self.assertEqual(_normalize_electrical_facts({"bb_rails": bad}), {}, bad)

    def test_schema_and_warnings(self) -> None:
        from app.facts_check import FACT_PROPERTIES, fact_sanity_warnings, facts_feedback

        self.assertEqual(FACT_PROPERTIES["bb_rows"]["minimum"], 5)
        self.assertEqual(FACT_PROPERTIES["bb_rails"]["enum"], [0, 2, 4])
        self.assertEqual(facts_feedback({"bb_rows": 17, "bb_rails": 0}), [])
        self.assertTrue(any("bb_rails = 3 is not valid" in m for m in facts_feedback({"bb_rails": 3})))
        self.assertEqual(fact_sanity_warnings({"kind": "breadboard", "bb_rows": 17, "bb_rails": 0}), [])
        self.assertEqual(
            fact_sanity_warnings({"kind": "breadboard"}),
            ["electrical_facts.bb_rows is missing. The breadboard view needs the number of rows and bb_rails from the maker's page."],
        )
        self.assertEqual(
            fact_sanity_warnings({"kind": "breadboard", "bb_rows": 17}),
            ["electrical_facts.bb_rails is missing. The breadboard view needs the number of power rail lines from the maker's page."],
        )
        self.assertEqual(
            fact_sanity_warnings({"kind": "module", "bb_rows": 17}),
            ["electrical_facts.bb_rows and bb_rails are only for a part of kind 'breadboard'. Check the kind."],
        )
        self.assertEqual(fact_sanity_warnings({"kind": "module", "bb_rails": 0}),
                         ["electrical_facts.bb_rows and bb_rails are only for a part of kind 'breadboard'. Check the kind."])
        self.assertEqual(fact_sanity_warnings({"kind": "module"}), [])

    def test_mcp_write_saves_and_reports(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                bb = _call(client, "create_part", {
                    "name": "Mini breadboard", "category": "Prototyping",
                    "electrical_facts": {"kind": "breadboard", "hazards": [], "bb_rows": 17, "bb_rails": 0},
                })
                self.assertEqual(bb["electrical_facts"]["bb_rows"], 17)
                self.assertEqual(bb["electrical_facts"]["bb_rails"], 0)
                self.assertNotIn("fact_warnings", bb)
                bad = _call(client, "update_part", {"part_id": bb["id"], "electrical_facts": {"bb_rails": 3}})
                self.assertEqual(bad["electrical_facts"]["bb_rails"], 0)  # the stored value stays
                self.assertTrue(any("bb_rails" in m for m in bad["data_warnings"]))


class ArgumentWarningTests(unittest.TestCase):
    def test_unknown_arguments_are_reported(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                part = _call(client, "create_part", {"name": "Board", "category": "Microcontrollers", "electrical_facts": {"kind": "mcu", "hazards": []}})
                self.assertNotIn("data_warnings", part)
                # `pins` next to electrical_facts (not inside it): nothing is saved, and the write says so.
                res = _call(client, "update_part", {"part_id": part["id"], "pins": [{"label": "D1", "kind": "io"}], "colour": "red"})
                self.assertNotIn("pins", res["electrical_facts"])
                warn = res["data_warnings"]
                self.assertEqual(len(warn), 2)
                self.assertTrue(warn[0].startswith("Argument 'pins' is not a parameter of update_part, so the tool did NOT use it. It is an electrical_facts key: put it inside electrical_facts. Parameters: "))
                self.assertTrue(warn[1].startswith("Argument 'colour' is not a parameter of update_part, so the tool did NOT use it. Parameters: "))
                self.assertIn("electrical_facts", warn[1])
                # A read tool too, and a tool without electrical_facts gets no hint.
                listed = _call(client, "list_parts", {"pins": 1})
                self.assertEqual(listed["data_warnings"], [listed["data_warnings"][0]])
                self.assertNotIn("put it inside", listed["data_warnings"][0])
                # Other data_warnings of the tool are kept, the argument warning comes after them.
                both = _call(client, "update_part", {"part_id": part["id"], "electrical_facts": {"zzz": 1}, "extra": 2})
                self.assertTrue(both["data_warnings"][0].startswith("electrical_facts.zzz is not a Pinbin fact key"))
                self.assertTrue(both["data_warnings"][-1].startswith("Argument 'extra' is not a parameter"))


class ScraperAvailabilityTests(unittest.TestCase):
    def test_multilingual_and_schema_availability(self) -> None:
        from bs4 import BeautifulSoup
        from app.scraper import _extract_availability

        cases = [
            ('<script type="application/ld+json">{"offers":{"availability":"https://schema.org/InStock"}}</script>', "in_stock"),
            ('<script type="application/ld+json">{"offers":{"availability":"https://schema.org/Discontinued"}}</script>', "out_of_stock"),
            ('<meta property="product:availability" content="out of stock">', "out_of_stock"),
            ('<meta property="product:availability" content="in stock">', "in_stock"),
            ('<span class="badge out-of-stock">Nope</span>', "out_of_stock"),
            ('<button type="button">Stokta Yok</button>', "out_of_stock"),
            ('<button type="button">Gelince Haber Ver</button>', "out_of_stock"),
            ('<span class="stock-status">Tükendi</span>', "out_of_stock"),
            ('<button type="button">Ausverkauft</button>', "out_of_stock"),
            ('<div class="stock-badge">Rupture de stock</div>', "out_of_stock"),
            ('<button type="button">Agotado</button>', "out_of_stock"),
            # Description prose must not trigger false positives.
            ('<div class="description"><p>This part works great even when other kits are out of stock or stokta yok.</p></div>', ""),
        ]
        for html, expected in cases:
            self.assertEqual(_extract_availability(BeautifulSoup(html, "html.parser")), expected, html)


class ShoppingGuardrailTests(unittest.TestCase):
    def test_missing_url_unconfirmed_stock_and_live_override(self) -> None:
        from unittest import mock

        async def fake_oos(*_a, **_kw):
            return {"title": "OLED", "price": "990 TL", "in_stock": "out_of_stock", "retailer": "example.test", "image_path": ""}

        async def fake_ok(*_a, **_kw):
            return {"title": "OLED", "price": "990 TL", "in_stock": "in_stock", "retailer": "example.test", "image_path": "0123456789abcdef0123456789abcdef.webp"}

        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                # Missing URL + no live check + no photo -> three plain warnings.
                no_url = _call(client, "create_shopping_item", {"name": "Bare item", "in_stock": "in_stock", "fetch_metadata": False})
                warns = " ".join(no_url.get("shopping_warnings") or [])
                self.assertIn("No store URL saved", warns)
                self.assertIn("Live stock was not confirmed", warns)
                self.assertIn("no photo yet", warns)

                # Live scrape out_of_stock overrides AI-guessed in_stock and warns.
                with mock.patch("app.mcp.scrape_url", side_effect=fake_oos):
                    oos = _call(client, "create_shopping_item", {
                        "name": "OOS item",
                        "url": "https://example.test/oos",
                        "in_stock": "in_stock",
                        "fetch_metadata": True,
                    })
                self.assertEqual(oos["in_stock"], "out_of_stock")
                self.assertTrue(any("out of stock" in w for w in oos.get("shopping_warnings") or []))

                # Clean live in_stock + URL + photo -> zero shopping_warnings.
                with mock.patch("app.mcp.scrape_url", side_effect=fake_ok):
                    good = _call(client, "create_shopping_item", {
                        "name": "Good item",
                        "url": "https://example.test/ok",
                        "fetch_metadata": True,
                    })
                self.assertEqual(good["in_stock"], "in_stock")
                self.assertTrue(good["has_photo"])
                self.assertNotIn("shopping_warnings", good)

                # Adding an offer without URL warns about the missing offer URL.
                no_offer_url = _call(client, "add_shopping_offer", {
                    "item_id": good["id"],
                    "retailer": "Other Store",
                    "price": "900 TL",
                    "fetch_metadata": False,
                })
                self.assertTrue(any("Missing store URL on offer(s): Other Store" in w for w in no_offer_url.get("shopping_warnings") or []))
