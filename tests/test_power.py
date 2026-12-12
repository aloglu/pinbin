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


def supply():
    from tests.test_reference_circuits import component, connection
    board = component("U", "mcu", {"BAT": "pwr", "V": "v33"}, **TOTALS, board_3v3_ma=50,
                      power={"bat": [3.3, 4.2]}, usb="top", ma=999)
    cell = component("B", "battery", {"+": "pwr"}, **CELL, vout=3.7)
    switch = component("S", "switch", {"A": "io", "B": "io", "C": "io"})
    load = component("X", "display", {"V": "pwr"}, vin=[3.3, 3.3], ma=300)
    load["quantity_needed"] = 2
    return {"items": [board, cell, switch, load], "nets": [
        connection("pack", "bat", "B/+", "S/A", "S/B", "U/BAT", chain=True),
        connection("out", "v33", "U/V", "X/V")]}


def audit(p):
    from app.circuit import circuit_findings
    budgets = []
    issues = circuit_findings(p, budgets=budgets)
    return issues, budgets


def test_cutoff_through_switch_and_independent_supply_totals():
    p = supply()
    issues, budgets = audit(p)
    assert issues == [dict(code="battery_range", severity="danger", net_ids=["pack"], node_refs=["B", "S", "U"],
                           title="The battery voltage is outside the limits for U BAT.",
                           body="Keep power off. This pin needs 3.3 to 4.2 V.")]
    assert budgets == [dict(board="U", source=mode, limit_ma=limit, board_ma=50, load_ma=600, incomplete=False)
                       for mode, limit in [("battery", 650), ("USB", 1000)]]
    p["items"][1]["electrical_facts"]["battery_min_v"] = 3.3
    assert audit(p)[0] == []
    p["items"][3]["electrical_facts"]["ma"] = 300.01
    issue, = audit(p)[0]
    assert issue == dict(code="supply_current", severity="danger", net_ids=["pack", "out"], node_refs=["B", "S", "U", "X"],
                         title="On battery power, U and its parts need at least 650.02 mA.",
                         body="Keep power off. The total limit on the 3.3 V output is 650 mA. This includes the board.")
    p["nets"].pop(0)
    assert audit(p) == ([], [dict(board="U", source="USB", limit_ma=1000, board_ma=50, load_ma=600.02, incomplete=False)])
    p["items"][3]["electrical_facts"]["ma"] = 475.01
    assert audit(p)[0][0]["title"] == "On USB power, U and its parts need at least 1000.02 mA."


@pytest.mark.parametrize("low,high,code", [
    (None, 4.2, "battery_data"), (3.3, None, "battery_data"), (4, 3.5, "battery_data"),
    (3.7, 3.7, "battery_data"), (3.3, 4.21, "battery_range"), (2.75, None, "battery_range"),
])
def test_nominal_is_not_a_range(low, high, code):
    p = supply()
    p["items"][1]["electrical_facts"].update(battery_min_v=low, battery_max_v=high)
    assert [i["code"] for i in audit(p)[0]] == [code]


def test_two_wires_and_ambiguous_switch():
    from tests.test_reference_circuits import connection
    p = supply()
    p["nets"][0] = connection("a", "bat", "S/A", "B/+")
    p["nets"].append(connection("b", "bat", "U/BAT", "S/B"))
    issue, = audit(p)[0]
    assert issue["code"] == "battery_range" and issue["net_ids"] == ["a", "b"]
    p["nets"].append(connection("c", "sig", "S/C", "X/other"))
    issue, = audit(p)[0]
    assert issue == dict(code="switch_data", severity="check", net_ids=["a"], node_refs=["B", "S"],
                         title="Check the switch contacts on S.",
                         body="Keep power off. Pinbin cannot tell which contacts connect.")
    p["items"][2]["electrical_facts"]["kind"] = "regulator"
    assert not audit(p)[0]


def test_missing_supply_data_and_known_partial_overload():
    p = supply()
    board, cell, _, load = [x["electrical_facts"] for x in p["items"]]
    cell["battery_min_v"] = 3.3
    board["reg_ma"] = 700
    del board["battery_total_ma"]
    issue, = audit(p)[0]
    assert issue == dict(code="supply_current_data", severity="check", net_ids=["pack", "out"], node_refs=["B", "S", "U", "X"],
                         title="Check the 3.3 V supply on U with battery power.",
                         body="Keep power off. Find the total limit for this power source. Include the peak current of the board and each part.")
    del board["usb_total_ma"]
    assert len(audit(p)[0]) == 2
    del board["usb"]
    assert audit(p)[0] == [issue]
    board.update(TOTALS)
    del board["board_3v3_ma"]
    assert len(audit(p)[0]) == 2
    load["ma"] = 326
    assert [i["code"] for i in audit(p)[0]] == ["supply_current", "supply_current_data"]
    del load["ma"]
    board["board_3v3_ma"] = 50
    assert len(audit(p)[0]) == 2
    assert audit(p)[1][0]["incomplete"]
    p["nets"].pop()
    assert audit(p)[0] == []
    assert audit(p)[1][0]["load_ma"] == 0


def test_unknown_board_draw_is_not_an_extra_milliamp():
    p = supply()
    del p["items"][0]["electrical_facts"]["board_3v3_ma"]
    p["items"][1]["electrical_facts"]["battery_min_v"] = 3.3
    p["items"][3]["electrical_facts"]["ma"] = 325
    assert [i["severity"] for i in audit(p)[0]] == ["check", "check"]


def test_both_endpoints_reach_a_direct_load():
    from tests.test_reference_circuits import connection
    p = supply()
    p["nets"] = [connection("direct", "bat", "B/+", "X/V")]
    assert [i["body"] for i in audit(p)[0]] == [
        f"Keep power off. This wire has {v} V. The part needs 3.3 to 3.3 V." for v in (2.75, 3.7, 4.2)]


def test_budget_highlights_only_the_relevant_board_wires():
    from tests.test_reference_circuits import connection
    p = supply()
    del p["items"][0]["electrical_facts"]["board_3v3_ma"]
    p["nets"][:1] = [connection("before", "bat", "B/+", "S/A"), connection("after", "bat", "S/B", "U/BAT")]
    assert [i["net_ids"] for i in audit(p)[0]] == [["before", "after"], ["after", "out"], ["after", "out"]]


def test_power_data_survives_mcp_and_project_reload(tmp_path):
    from fastapi.testclient import TestClient
    from app.main import create_app
    from tests.test_mcp_facts import _call, _settings

    project = supply()
    with TestClient(create_app(_settings(tmp_path))) as client:
        pid = _call(client, "create_project", {"name": "Supply modes"})["id"]
        for item in project["items"]:
            part = _call(client, "create_part", {"name": item["name"], "quantity": 2,
                         "category": "Microcontrollers" if item["role"] == "mcu" else "Modules",
                         "electrical_facts": item["electrical_facts"]})
            _call(client, "add_project_item", {"project_id": pid, "ref": item["ref"], "role": item["role"],
                                               "quantity_needed": item.get("quantity_needed", 1), "part_id": part["id"]})
        report = _call(client, "set_project_wiring", {"project_id": pid, "nets": project["nets"]})["verification_report"]
        saved = next(p for p in client.get("/api/projects").json() if p["id"] == pid)
        issues, budgets = audit(project)
        assert saved["power_budgets"] == budgets
        assert issues[0]["title"] in " ".join(report["errors"])
        assert saved["circuit_findings"][0]["code"] == "battery_range"


@pytest.mark.parametrize("index,key,modes", [
    (0, "usb_total_ma", ["USB"]), (0, "battery_total_ma", ["battery"]),
    (0, "board_3v3_ma", ["battery", "USB"]), (3, "ma", ["battery", "USB"]), (3, "pins", []),
])
def test_unverified_values_never_complete_the_affected_budget(index, key, modes):
    p = supply()
    p["items"][1]["electrical_facts"]["battery_min_v"] = 3.3
    p["items"][index]["electrical_facts"]["unverified"] = [key]
    issues, budgets = audit(p)
    assert [row["source"] for row in budgets if row["incomplete"]] == modes
    assert [i["title"] for i in issues] == [f"Check the 3.3 V supply on U with {m} power." for m in modes]


def test_switched_load_sees_full_battery_range_and_missing_data():
    from tests.test_reference_circuits import connection
    p = supply()
    p["nets"] = [connection("a", "sig", "B/+", "S/A"), connection("b", "sig", "S/B", "X/V")]
    assert [i["code"] for i in audit(p)[0]] == ["supply_range"] * 3
    load = p["items"][3]["electrical_facts"]
    load["vin"] = [2.75, 4.2]
    assert not audit(p)[0]
    del p["items"][1]["electrical_facts"]["battery_min_v"]
    assert [i["code"] for i in audit(p)[0]] == ["supply_data"]
    load["pins"][0]["kind"] = "gnd"
    assert audit(p)[0][0]["code"] == "short"


def test_range_requires_both_bounds_even_at_storage_precision():
    # Synthetic validation boundaries, not ratings for any real battery.
    from app.circuit import _has_battery_range
    bounds = {"battery_min_v": 0.01}
    assert not _has_battery_range(bounds)
    assert _has_battery_range({**bounds, "battery_max_v": 0.02})
    assert not _has_battery_range({"battery_max_v": 0.02})


def test_short_with_no_cell_and_no_voltage_label():
    from tests.test_reference_circuits import connection
    p = supply()
    p["items"][3]["electrical_facts"]["pins"][0]["kind"] = "gnd"
    p["nets"] = [connection("bad", "sig", "U/BAT", "X/V")]
    assert audit(p)[0][0]["code"] == "short"
