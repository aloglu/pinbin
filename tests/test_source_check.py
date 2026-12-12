"""Source check: each fact is looked for on its source pages, with its unit. No network: pages are sample texts."""
from __future__ import annotations

import asyncio
import io
import unittest

from app.source_check import check_facts, facts_hash, page_text, run_source_check, summary_text

PAGE = """
XIAO ESP32C3 specifications. Input voltage: 5V (Type-C). Operating voltage 3,3 V. Charge current 380mA
for a 3.7V battery of 1,000 mAh. Default I2C address 0x3C (or 3Dh). Pins D0 D1 D2 GND 5V 3V3 GPIO2 GPIO3.
Interfaces: I2C, SPI, UART. Board in Arduino: XIAO_ESP32C3 from esp32 by Espressif Systems. Hold BOOT.
Max current 1.5 A.
"""


def check(facts: dict) -> dict:
    return check_facts(facts, {"https://example.test/a": PAGE})


class MatchTests(unittest.TestCase):
    def test_values_with_units(self) -> None:
        got = check({
            "vin": [3.3, 3.3], "io": 3.3, "charge_ma": 380, "mah": 1000, "ma": 1500, "i2c": "0x3C",
            "interfaces": ["I2C", "SPI"], "arduino_board": "XIAO_ESP32C3", "arduino_core": "esp32 by Espressif Systems",
            "boot_button": "BOOT",
        })["facts"]
        self.assertEqual(set(got.values()), {"found"}, got)

    def test_values_not_on_the_page(self) -> None:
        got = check({"io": 3.6, "charge_ma": 500, "mah": 500, "i2c": "0x77", "vin": [3.0, 5], "interfaces": ["CAN"], "max_charge_ma": 250})["facts"]
        self.assertEqual(set(got.values()), {"not_found"}, got)

    def test_number_alone_is_not_enough(self) -> None:
        # "380" is on the page with mA, so 380 V is not found; 3.7 appears only with V, so 3.7 mA is not found.
        self.assertEqual(check({"vout": 380})["facts"], {"vout": "not_found"})
        self.assertEqual(check({"ma": 3.7})["facts"], {"ma": "not_found"})
        self.assertEqual(check({"io": 33})["facts"], {"io": "not_found"})  # "3,3 V" is not 33 V

    def test_other_forms(self) -> None:
        self.assertEqual(check({"i2c": "0x3D"})["facts"], {"i2c": "found"})  # "3Dh"
        self.assertEqual(check_facts({"io": 3.3}, {"u": "power 3V3 out"})["facts"], {"io": "found"})
        self.assertEqual(check_facts({"ma": 1000}, {"u": "up to 1 A"})["facts"], {"ma": "found"})
        self.assertEqual(check_facts({"ma": 50}, {"u": "up to 0.05 A"})["facts"], {"ma": "not_found"})  # under 100 mA: mA only

    def test_voltage_range_with_one_unit(self) -> None:
        # Real datasheets: Arduino "7 - 12 V" and "VIN 7-12V", Espressif "2.3 V ∼ 3.6 V", Raspberry Pi "1.8 V to 5.5 V".
        for text in ("DC Barrel Jack Voltage Range 7 - 12 V", "VIN 7-12V input", "input 7 to 12 volts"):
            self.assertEqual(check_facts({"vin": [7, 12]}, {"u": text})["facts"], {"vin": "found"}, text)
        self.assertEqual(check_facts({"vin": [2.3, 3.6]}, {"u": "supply (2.3 V ∼ 3.6 V)"})["facts"], {"vin": "found"})
        self.assertEqual(check_facts({"vin": [7, 12]}, {"u": "7 - 12 mA"})["facts"], {"vin": "not_found"})  # wrong unit
        self.assertEqual(check_facts({"vin": [7, 12]}, {"u": "17 - 12 V"})["facts"], {"vin": "not_found"})  # 17 is not 7
        self.assertEqual(check_facts({"vin": [7, 12]}, {"u": "7 - 120 V"})["facts"], {"vin": "not_found"})

    def test_swapped_pins_and_unrelated_voltages(self) -> None:
        facts = {"pins": [{"label": "D1", "gpio": "GPIO5"}, {"label": "D2", "gpio": "GPIO4"}], "vin": [3.3, 5]}
        bad = "D1 = GPIO4. D2 = GPIO5. Supply 3.3 V only. Never apply 5 V."
        self.assertEqual(check_facts(facts, {"a": bad})["facts"], {"pins": "not_found", "vin": "not_found"})
        good = "D1 = GPIO5. D2 | GPIO4. Input: 3.3 V to 5 V"
        self.assertEqual(check_facts(facts, {"a": good})["facts"], {"pins": "found", "vin": "found"})
        self.assertEqual(check_facts(facts, {"a": "D1", "b": "GPIO5 D2 GPIO4 3.3 V", "c": "to 5 V"})["facts"],
                         {"pins": "not_found", "vin": "not_found"})

    def test_check_cache_is_versioned_and_stable_across_key_order(self):
        import hashlib
        expected = hashlib.sha1(b'source-evidence-v5:{"kind": "led", "pins": []}').hexdigest()[:16]
        self.assertEqual(facts_hash({"pins": [], "kind": "led"}), expected)
        self.assertEqual(facts_hash({"kind": "led", "pins": []}), expected)
        self.assertNotEqual(facts_hash({"kind": "led", "pins": [{"label": "K"}]}), expected)
        self.assertEqual(facts_hash(None), facts_hash({}))

    def test_independent_fields_and_whole_pin_names(self):
        # Synthetic tokens exercise the parser. These are not ratings for a product.
        fields = {"kind": "mcu", "ma": 100, "unused": "", "strap": ["D1"], "wake": ["D9"],
                  "i2c_default": {"sda": "D1"}, "spi_default": {"mosi": "D1", "clk": "D9"},
                  "builtin_led": "D1", "out": {"D8": 5}, "i2c": "0x003C", "unknown": ["D1"],
                  "arduino_board": "test board", "other": 100}
        self.assertEqual(check_facts(fields, {"a": "test  \n board 0.1 A 0x3C 5 V D1. SDA = D1. LED = D1.", "b": "D90"}), {
            "facts": {"ma": "found", "strap": "found", "wake": "not_found", "i2c_default": "found",
                      "spi_default": "not_found", "builtin_led": "found", "out": "not_found",
                      "i2c": "found", "unknown": "not_checkable", "arduino_board": "found", "other": "not_checkable"},
            "missing_pins": [], "read": True, "matches": {k: ["a"] for k in ("ma","strap","i2c_default","builtin_led","i2c","arduino_board")},
        })
        self.assertEqual(check_facts({"i2c": "0x00"}, {"a": "0x0"})["facts"], {"i2c": "found"})
        self.assertEqual(check_facts({"ma": 380}, {"a": "1,380 mA"})["facts"], {"ma": "not_found"})
        self.assertEqual(check_facts({"ma": 380}, {"a": ",380 mA"})["facts"], {"ma": "not_found"})
        self.assertEqual(check({"extra": {"clk": "D1"}, "note": "D1"})["facts"],
                         {"extra": "not_checkable", "note": "not_checkable"})

    def test_bad_rows_do_not_skip_the_next_pin_pair(self):
        pins = [None, {"label": "X"}, {"label": "X"}, {"label": "D1", "gpio": "GPIO9"}]
        self.assertEqual(check_facts({"pins": pins}, {"a": "D1 GPIO2 GPIO9"})["missing_pins"], ["X"])
        self.assertEqual(check_facts({"pins": pins}, {"a": "X D1 GPIO2 GPIO9"})["facts"], {"pins": "not_found"})

    def test_pins(self) -> None:
        res = check({"pins": [{"label": "D0", "gpio": "GPIO2"}, {"label": "D9", "gpio": "GPIO9"}, {"label": "GND"}]})
        self.assertEqual(res["facts"], {"pins": "not_found"})
        self.assertEqual(res["missing_pins"], ["D9", "GPIO9"])
        self.assertEqual(check({"pins": [{"label": "D1"}, {"label": "5V"}]})["facts"], {"pins": "found"})
        self.assertEqual(check({"pins": [{"label": "D1"}]})["missing_pins"], [])
        self.assertEqual(check({"pins": [{"label": "D"}]})["facts"], {"pins": "not_found"})  # whole words only

    def test_not_checkable_and_empty(self) -> None:
        self.assertEqual(check({"kind": "mcu", "protected": True, "logic": "v33", "headers": "loose", "io": None})["facts"], {})
        self.assertEqual(check({"builtin_led": "none"})["facts"], {"builtin_led": "not_checkable"})
        self.assertEqual(check_facts({"io": 3.3}, {"u": None}), {"facts": {}, "missing_pins": [], "read": False, "matches": {}})


class RunTests(unittest.TestCase):
    def test_run_with_a_fake_fetcher(self) -> None:
        async def fetch(url: str):
            return (PAGE, "") if url.endswith("/ok") else (None, "Remote server returned HTTP 404")

        facts = {"io": 3.3, "mah": 500, "sources": ["https://example.test/ok", "https://example.test/gone"]}
        res = asyncio.run(run_source_check(facts, fetch))
        self.assertEqual(res["sources"], [
            {"url": "https://example.test/ok", "ok": True, "error": ""},
            {"url": "https://example.test/gone", "ok": False, "error": "Remote server returned HTTP 404"},
        ])
        self.assertEqual(res["facts"], {"io": "found", "mah": "not_found"})
        self.assertEqual(res["facts_hash"], facts_hash(facts))
        self.assertIn("1 of 2 values match the text on a source page. Not found: mah.", summary_text(res))
        none = asyncio.run(run_source_check({"io": 3.3}, fetch))
        self.assertEqual(summary_text(none), "The part data has no sources, so Pinbin cannot check its facts.")
        unread = asyncio.run(run_source_check({"io": 3.3, "sources": ["https://example.test/gone"]}, fetch))
        self.assertTrue(summary_text(unread).startswith("Pinbin could not read any source page."))

    def test_page_text_html_and_pdf(self) -> None:
        html = b"<html><head><script>var x='9V'</script></head><body><p>Input 5V</p></body></html>"
        txt = page_text("text/html", html)
        self.assertIn("Input 5V", txt)
        self.assertNotIn("9V", txt)
        from pypdf import PdfWriter

        w = PdfWriter()
        w.add_blank_page(width=200, height=200)
        buf = io.BytesIO()
        w.write(buf)
        self.assertEqual(page_text("application/pdf", buf.getvalue()).strip(), "")  # a PDF without text is read without error

    def test_zip_archive_with_a_fritzing_part(self) -> None:
        """An official Fritzing part is a .fzpz (zip) inside a .zip; its .fzp file names each pin as text."""
        import zipfile

        from app import source_check as sc

        def make_zip(files: dict[str, bytes]) -> bytes:
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w") as zf:
                for name, data in files.items():
                    zf.writestr(name, data)
            return buf.getvalue()

        fzp = b'<module><connector id="c0" name="pin 1"><description>GP0/UART0 TX</description></connector>' \
              b'<connector id="c2" name="pin 3"><description>GND ground</description></connector></module>'
        fzpz = make_zip({"part.x.fzp": fzp, "icon.png": b"\x89PNG GP9"})
        outer = make_zip({"Board-Fritzing.fzpz": fzpz, "readme.txt": b"Input 5V", "photo.jpg": b"GP7"})
        text = page_text("application/octet-stream", outer)
        self.assertIn("GP0/UART0 TX", text)
        self.assertNotIn("<description>", text)  # tags removed
        self.assertIn("Input 5V", text)
        self.assertNotIn("GP9", text)  # images are not read
        self.assertNotIn("GP7", text)
        res = check_facts({"pins": [{"label": "GP0"}, {"label": "GND"}, {"label": "GP20"}]}, {"u": text})
        self.assertEqual(res["missing_pins"], ["GP20"])
        # A PDF and an SVG inside a zip are read too.
        from pypdf import PdfWriter

        w = PdfWriter()
        w.add_blank_page(width=200, height=200)
        pdf = io.BytesIO()
        w.write(pdf)
        mixed = make_zip({"a.pdf": pdf.getvalue(), "b.svg": b"<svg><text>VSYS</text></svg>"})
        self.assertIn("VSYS", page_text("", mixed))
        # Depth limit: a zip in a zip in a zip (depth 3) is not opened.
        deep = make_zip({"l1.zip": make_zip({"l2.zip": make_zip({"l3.zip": make_zip({"t.txt": b"DEEP3"}), "t.txt": b"DEEP2"})})})
        deep_text = page_text("", deep)
        self.assertIn("DEEP2", deep_text)
        self.assertNotIn("DEEP3", deep_text)
        self.assertEqual(sc.MAX_ZIP_DEPTH, 2)
        # Only the first MAX_ZIP_MEMBERS files are read.
        many = make_zip({f"f{i:03}.txt": f"N{i}".encode() for i in range(sc.MAX_ZIP_MEMBERS + 1)})
        many_text = page_text("", many)
        self.assertIn(f"N{sc.MAX_ZIP_MEMBERS - 1}", many_text)
        self.assertNotIn(f"N{sc.MAX_ZIP_MEMBERS}", many_text)
        # A file larger than the size budget is not read.
        old = sc.MAX_SOURCE_BYTES
        try:
            sc.MAX_SOURCE_BYTES = 10
            big = make_zip({"a.txt": b"SMALL", "b.txt": b"0123456789ABC"})
            big_text = page_text("", big)
            self.assertIn("SMALL", big_text)
            self.assertNotIn("ABC", big_text)
            # The budget counts all files: after "SMALL" (5 bytes), a 6-byte file does not fit.
            two = make_zip({"a.txt": b"SMALL", "b.txt": b"SIXSIX", "c.txt": b"FIVE5"})
            two_text = page_text("", two)
            self.assertNotIn("SIXSIX", two_text)
            self.assertIn("FIVE5", two_text)
        finally:
            sc.MAX_SOURCE_BYTES = old


if __name__ == "__main__":
    unittest.main()


class ToolTests(unittest.TestCase):
    def test_mcp_tool_and_api_store_the_result(self) -> None:
        import tempfile
        from pathlib import Path
        from unittest import mock

        from fastapi.testclient import TestClient

        from app.main import create_app
        from tests.test_mcp_facts import _call, _settings

        async def fake(url: str):
            return PAGE, ""

        with tempfile.TemporaryDirectory() as td, mock.patch("app.source_check.fetch_source_text", fake):
            with TestClient(create_app(_settings(Path(td)))) as client:
                part = _call(client, "create_part", {"name": "Board", "category": "Microcontrollers", "electrical_facts": {
                    "kind": "mcu", "hazards": [], "io": 3.3, "mah": 900, "sources": ["https://example.test/a"]}})
                res = _call(client, "check_sources", {"part_id": part["id"]})
                self.assertEqual(res["facts"], {"io": "found", "mah": "not_found"})
                self.assertIn("Not found: mah.", res["summary"])
                stored = next(p for p in client.get("/api/parts").json() if p["id"] == part["id"])
                self.assertEqual(stored["source_check"]["facts"], {"io": "found", "mah": "not_found"})
                self.assertFalse(stored["source_check"]["stale"])
                _call(client, "update_part", {"part_id": part["id"], "electrical_facts": {"mah": 1000}})
                stored = next(p for p in client.get("/api/parts").json() if p["id"] == part["id"])
                self.assertTrue(stored["source_check"]["stale"])  # facts changed after the check
                api = client.post(f"/api/parts/{part['id']}/check-sources").json()
                self.assertEqual(api["facts"], {"io": "found", "mah": "found"})
                self.assertEqual(client.post("/api/parts/nope/check-sources").status_code, 404)
                shop = _call(client, "create_shopping_item", {"name": "Cell", "fetch_metadata": False, "electrical_facts": {"kind": "battery", "hazards": ["lipo"], "mah": 1000, "sources": ["https://example.test/a"]}})
                proj = _call(client, "create_project", {"name": "Check Test"})
                _call(client, "add_project_item", {"project_id": proj["id"], "part_id": part["id"], "ref": "U1", "role": "mcu"})
                _call(client, "add_project_item", {"project_id": proj["id"], "shopping_item_id": shop["id"], "ref": "BT1", "role": "power"})
                before = _call(client, "set_project_wiring", {"project_id": proj["id"], "nets": [{"name": "GND", "kind": "gnd", "conns": [["U1", "GND"], ["BT1", "-"]]}]})
                self.assertTrue(any("Source check not run for Cell" in w for w in before["verification_report"]["warnings"]))
                self.assertEqual(_call(client, "check_sources", {"item_id": shop["id"]})["facts"], {"mah": "found"})
                endpoint = f"/api/shopping/{shop['id']}/check-sources"
                assert client.post(endpoint).json()["matches"]["mah"] == ["https://example.test/a"]
                assert client.post("/api/shopping/missing/check-sources").status_code == 404
                after = _call(client, "set_project_wiring", {"project_id": proj["id"], "nets": [{"name": "GND", "kind": "gnd", "conns": [["U1", "GND"], ["BT1", "-"]]}]})
                self.assertFalse(any("Source check" in w for w in after["verification_report"]["warnings"]))
                res = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "check_sources", "arguments": {}}}).json()["result"]
                self.assertTrue(res["isError"])


def test_match_records_only_sources_with_the_whole_claim():
    facts = {"out": {"X": 4}, "power": {"Y": [2, 6]}, "i2c_default": {"sda": "A", "scl": "B"},
             "spi_default": {"mosi": "C"}, "builtin_led": "D", "pins": [{"label": "X"}, {"label": "Y"}]}
    good = "X: 4 V. Y = 2 V to 6 V. A = SDA. B = SCL. MOSI | C. D = LED."
    bad = "X: 2 V. Y: 4 V. Z: 2-6 V. B = SDA. A = SCL. MISO C. MOSI D. LED = E."
    split = {"one": "X: 4", "two": "V. Y:\n2-6 V. SDA A. MOSI", "three": "C. SCL B. LED\nD."}
    assert check_facts(facts, split)["facts"] == dict.fromkeys(facts, "not_found")
    assert check_facts(facts, {"one": "\f".join(split.values())})["matches"] == {}
    checked = check_facts(facts, {"bad": bad, "a": good, "b": good + "\f" + good, "empty": None})
    assert checked["matches"] == {k: (["bad", "a", "b"] if k == "pins" else ["a", "b"]) for k in facts}
    assert checked["facts"] == dict.fromkeys(facts, "found")
    assert check_facts(facts, {"a": good, "bad": bad})["facts"] == checked["facts"]


def test_keep_table_rows_and_units_separate():
    text = page_text("text/html", b"<table><tr><td>D1</td></tr><tr><td>GPIO4</td></tr></table>")
    assert check_facts({"pins": [{"label": "D1", "gpio": "GPIO4"}]}, {"a": text})["matches"] == {}
    for pages in ({"a": "4", "b": "V"}, {"a": "4 voltage. X4 V. 4 milliamperehours."}):
        assert check_facts({"io": 4, "ma": 4}, pages)["matches"] == {}
    assert check_facts({"io": 4}, {"empty": "   "})["read"] is False


def test_safety_quotes_require_the_right_claim_and_the_right_document():
    from app.db import _normalize_electrical_facts
    from app.facts_check import facts_feedback, merge_fact_updates

    url = "https://example.test/a"
    other = "https://example.test/b"
    claims = {"protected": True, "power_path": False, "reg_ma": 320, "max_charge_ma": 210, "charge_ma": 180}
    quotes = {"protected": "Cell has protection.", "power_path": "No power path.",
              "reg_ma": "Regulator output current: 320 mA", "max_charge_ma": "Maximum charge current: 210 mA",
              "charge_ma": "Charging current: 180 mA"}
    entries = {k: {"source": url, "quote": quotes[k], "value": v} for k, v in claims.items()}
    facts = {**claims, "sources": [url, other], "evidence": entries}
    text = "  \n".join(quotes.values()).replace("Cell has", "Cell  has")

    def run(values, page=text):
        async def fetch(link):
            return (page if link == url else text), ""
        return asyncio.run(run_source_check(values, fetch))

    assert _normalize_electrical_facts(facts) == facts
    assert facts_feedback(facts) == []
    result = run(facts)
    assert result["review"] == dict.fromkeys(claims, "quoted")
    assert result["matches"]["charge_ma"] == [url, other]
    assert "Check what the quote for protected means" in summary_text(result)
    assert run(facts, "different")["review"] == dict.fromkeys(claims, "mismatch")
    assert run({**facts, "sources": [other]})["review"] == dict.fromkeys(claims, "mismatch")
    assert run({**facts, "unverified": ["protected"]})["review"]["protected"] == "unverified"
    changed = merge_fact_updates(facts, {"protected": False, "reg_ma": 150})
    assert run(changed)["review"]["protected"] == run(changed)["review"]["reg_ma"] == "missing"
    assert run({**facts, "evidence": {}})["review"] == dict.fromkeys(claims, "missing")
    for quote in ("210 mA", "Discharge current: 210 mA", "Charge current: 210 mA",
                  "Max charge current: 1210 mA", "Max charge current: 200 mA. Draw: 210 mA",
                  "Maximum charge current: 210 mAh", "Maximum charge current: 0.210 mA"):
        bad = {**entries["max_charge_ma"], "quote": quote}
        check = run({**facts, "evidence": {"max_charge_ma": bad}}, quote)
        assert check["review"]["max_charge_ma"] == "mismatch", quote
        assert "Keep power off" in summary_text(check)
    assert run(facts, "Cell has\fprotection.")["review"]["protected"] == "mismatch"
    assert run(facts, "Unprotected.")["review"]["protected"] == "mismatch"


def test_invalid_evidence_is_reported():
    from app.facts_check import facts_feedback
    from app.source_check import clean_evidence

    valid = {"source": "https://example.test/a", "quote": "Protection circuit", "value": True}
    for bad in (None, {}, {"value": 1}, {"source": "file://fake"}, {"quote": "  "}, {"quote": "a" * 401}):
        entry = {**valid, **bad} if bad else bad
        assert clean_evidence({"protected": entry}) == {}
        assert facts_feedback({"evidence": {"protected": entry, "power_path": valid}})
    assert clean_evidence(None) == {}
    for value in (False, 0, "20", 10001):
        assert clean_evidence({"charge_ma": {**valid, "value": value}}) == {}


def test_evidence_limits_and_independent_entries():
    from app.source_check import clean_evidence, _review

    url = "https://example.test/a"
    entry = {"source": url, "quote": "Q", "value": False}
    for change in ({"source": "bad"}, {"quote": " "}, {"value": 0}):
        raw = {"protected": {**entry, **change}, "power_path": entry}
        assert clean_evidence(raw) == {"power_path": entry}
    for value in (0.01, 10000):
        last = {**entry, "value": value, "quote": "A" * 400}
        assert clean_evidence({"charge_ma": entry, "reg_ma": last}) == {"reg_ma": last}
    record = {"value": 2500, "source": url, "quote": "Regulator: 2 500 mA"}
    facts = {"reg_ma": 2500, "evidence": {"reg_ma": record}}
    assert _review(facts, {url: record["quote"]}) == {"reg_ma": "mismatch"}
    assert _review({**facts, "sources": [url]}, {url: record["quote"]}) == {"reg_ma": "quoted"}


def test_mcp_keeps_the_claim_and_quote_separate():
    import tempfile
    from pathlib import Path
    from unittest import mock
    from fastapi.testclient import TestClient
    from app.main import create_app
    from tests.test_mcp_facts import _call, _settings

    url = "https://example.test/a"
    statement = "The test module has battery protection."
    facts = {"protected": True, "kind": "module", "hazards": [], "sources": [url],
             "evidence": {"protected": {"value": True, "source": url, "quote": statement}}}
    with tempfile.TemporaryDirectory() as td, mock.patch("app.source_check.fetch_source_text",
                                                         return_value=(statement, "")):
        with TestClient(create_app(_settings(Path(td)))) as client:
            part = _call(client, "create_part", {"name": "Sample", "category": "Modules", "electrical_facts": facts})
            args = {"part_id": part["id"]}
            assert _call(client, "check_sources", args)["review"] == {"protected": "quoted"}
            _call(client, "update_part", {**args, "electrical_facts": {"protected": False}})
            stored = _call(client, "get_part", args)
            assert stored["source_check"]["stale"]
            assert stored["electrical_facts"]["evidence"] == facts["evidence"]
            assert _call(client, "check_sources", args)["review"] == {"protected": "missing"}


def test_clipped_or_contradictory_quotes_cannot_confirm_protection():
    from app.source_check import _review

    url = "https://example.test/a"
    for key, quote, page in [
        ("protected", "protection circuit", "No protection circuit."),
        ("protected", "protection circuit", "The protection circuit is absent."),
        ("protected", "Unprotected", "Unprotected"),
        ("power_path", "Power path", "Power path: no"),
        ("power_path", "power path", "This model does not have a power path."),
    ]:
        entry = {"value": True, "source": url, "quote": quote}
        facts = {key: True, "sources": [url], "evidence": {key: entry}}
        assert _review(facts, {url: page})[key] == "mismatch"
        assert _review(facts, {url: "No other option. " + page})[key] == "mismatch"
    entry = {"value": False, "source": url, "quote": "Battery protection"}
    facts = {"protected": False, "sources": [url], "evidence": {"protected": entry}}
    assert _review(facts, {url: "Battery protection: yes."})["protected"] == "mismatch"
    assert _review(facts, {url: "Battery protection: no."})["protected"] == "quoted"


def test_quote_context_ends_with_the_statement_and_can_be_on_a_later_page():
    from app.source_check import _review

    url = "https://example.test/a"
    for end in (".", "!", "?", ";", ""):
        quote = "Battery protection" + end
        entry = {"value": True, "source": url, "quote": quote}
        facts = {"protected": True, "sources": [url], "evidence": {"protected": entry}}
        page = "Contents\fNo other option. " + quote + ("" if end else ".") + " No cable."
        assert _review(facts, {url: page}) == {"protected": "quoted"}


def test_current_cannot_match_capacity_or_the_end_of_a_larger_value():
    from app.source_check import _review

    url = "https://example.test/charge"
    for suffix in ("2 500 mA", "1,500 mA", "500 mAh", "500 milliamp-hours", "500 mA h",
                   "500 mA·h", "0.5 A hours", "0.5 A-hr", "500 mA * h", "500 mA⋅h"):
        text = "Charge current: " + suffix
        entry = {"value": 500, "source": url, "quote": text}
        facts = {"charge_ma": 500, "sources": [url], "evidence": {"charge_ma": entry}}
        assert check_facts(facts, {url: text})["facts"]["charge_ma"] == "not_found", text
        assert _review(facts, {url: text})["charge_ma"] == "mismatch", text
    for value, units in [(500, "0.500 A"), (2500, "2 500 mA"), (5, "5 milliamperes")]:
        text = "Charge current: " + units
        entry = {"value": value, "source": url, "quote": text}
        facts = {"charge_ma": value, "sources": [url], "evidence": {"charge_ma": entry}}
        assert check_facts(facts, {url: text})["facts"]["charge_ma"] == "found"
        assert _review(facts, {url: text})["charge_ma"] == "quoted"
