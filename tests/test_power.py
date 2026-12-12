"""Supply checks. Source values are independent of Pinbin's stored parts.

Seeed XIAO ESP32-S3 Tables 4-2 and 6-2 (totals include the board).
https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=43
Power-Xtra PX612537 Rev003 p.1 (discharge cutoff and charging voltage).
https://birikimpilleri.net/documents/contract/017BDFE8-BE1F-04DD-D97BA49890AD550C.PDF
Synthetic loads below test arithmetic boundaries only. They are not board measurements.
"""
import pytest

from app.db import _normalize_electrical_facts
from app.facts_check import facts_feedback, merge_fact_updates
from app.source_check import check_facts

CELL = {"battery_min_v": 2.75, "battery_max_v": 4.2}
TOTALS = {"usb_total_ma": 1000, "battery_total_ma": 650}


def test_supply_facts_round_trip_and_source_units():
    facts = {**CELL, **TOTALS, "board_3v3_ma": 0.05}
    assert _normalize_electrical_facts(facts) == facts
    assert facts_feedback(facts) == []
    assert _normalize_electrical_facts({"unverified": list(facts)}) == {"unverified": list(facts)}
    for bad in [True, False, 0, -1, 0.001, 10001, "5", float("nan"), [], {}]:
        update = dict.fromkeys(facts, bad)
        assert _normalize_electrical_facts(update) == {}
        assert merge_fact_updates(facts, update) == facts
    assert _normalize_electrical_facts({"battery_min_v": 61, "battery_max_v": 61}) == {}
    assert merge_fact_updates(facts, dict.fromkeys(facts)) == {}
    for unit, current, expected in [("V", "mA", "found"), ("mV", "mAh", "not_found")]:
        page = f"2.75 {unit}, 4.2 {unit}, 1000 {current}, 650 {current}, 0.05 {current}"
        assert check_facts(facts, {"sheet": page})["facts"] == dict.fromkeys(facts, expected)
