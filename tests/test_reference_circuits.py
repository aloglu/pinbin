"""Supply and return paths only. These are deliberately incomplete circuit fragments, never build guides.

Source of the expected results, independent of Pinbin and its built-in part data:
* Arduino UNO R3 pinout, page 1 (+3V3, +5V, GND).
  https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf
* Analog Devices ADXL335 Rev B, pp. 1 and 5, VS and COM, 1.8 to 3.6 V.
  https://www.analog.com/media/en/technical-documentation/data-sheets/adxl335.pdf
* Analog Devices TMP36 Rev H, p. 1, TO-92 +VS and GND, 2.7 to 5.5 V.
  https://www.analog.com/media/en/technical-documentation/data-sheets/TMP35_36_37.pdf

The parts are bare sensors. A module that includes a regulator may have different limits.
Current estimates use the typical ADXL335 draw and the TMP36 upper bound from page 1 of each sheet.
The board current limit comes from https://store.arduino.cc/products/arduino-uno-rev3 (Tech Specs).
Repeated pins with the same label are represented by a single electrical terminal.
"""
import pytest

from app.circuit import circuit_findings
from app.mcp import _audit_project_wiring


def component(ref, kind, pins, **ratings):
    return {"ref": ref, "name": ref, "role": "mcu" if kind == "mcu" else "periph",
            "electrical_facts": {"kind": kind, "hazards": [], **ratings,
                                 "pins": [{"label": label, "kind": typ} for label, typ in pins.items()]}}


def connection(name, kind, *ends, **fields):
    return {"id": name, "name": name, "kind": kind, "conns": [e.split("/") for e in ends], **fields}


def sensors():
    return [
        component("U", "mcu", {"+3V3": "v33", "+5V": "pwr", "GND": "gnd"}, reg_ma=50),
        component("A", "analog_sensor", {"VS": "pwr", "COM": "gnd"}, vin=[1.8, 3.6], ma=0.35),
        component("T", "analog_sensor", {"+VS": "pwr", "GND": "gnd"}, vin=[2.7, 5.5], ma=0.05),
    ]


def sample(*supply):
    ground = connection("return", "gnd", "A/COM", "U/GND", "T/GND")
    return {"items": sensors(), "nets": [ground, *supply]}


@pytest.mark.parametrize("volts, outside", [(1.8, ["T"]), (2.7, []), (3.3, []), (3.6, []),
                                            (5, ["A"]), (5.5, ["A"])])
def test_variable_supply_at_both_sensors_operating_limits(volts, outside):
    # External test supply. The two sensors share its return. No controller is present.
    project = sample(connection("supply", "sig", "A/VS", "T/+VS", rail=volts))
    project["items"].pop(0)
    project["nets"][0]["conns"].pop(1)
    results = circuit_findings(project)
    assert [(r["code"], r["severity"], r["title"]) for r in results] == [
        ("supply_range", "danger", f"The supply voltage is outside the range for {ref}.") for ref in outside
    ]


def test_separate_rails_then_an_accidental_bridge():
    project = sample(connection("low", "v33", "U/+3V3", "A/VS", rail=3.3),
                     connection("high", "v5", "U/+5V", "T/+VS", rail=5))
    assert circuit_findings(project) == []
    project["nets"].append(connection("bridge", "sig", "A/VS", "T/+VS"))
    findings = circuit_findings(project)
    assert [r["code"] for r in findings] == ["supplies", "supply_range"]
    for row in findings:
        assert row["net_ids"] == ["low", "high", "bridge"]
        assert row["title"] in " ".join(_audit_project_wiring(project)["errors"])
    project["nets"][-1] = connection("short", "sig", "A/VS", "T/GND")
    assert [r["code"] for r in circuit_findings(project)] == ["short"]


def test_wire_type_alone_still_carries_a_voltage():
    project = sample(connection("feed", "v5", "U/+5V", "T/+VS"),
                     connection("branch", "sig", "T/+VS", "A/VS"))
    issue, = circuit_findings(project)
    assert issue["code"] == "supply_range"
    assert issue["severity"] == "danger"
    assert issue["net_ids"] == ["feed", "branch"]
    assert issue["body"] == "Keep power off. This wire has 5 V. The part needs 1.8 to 3.6 V."
    report = _audit_project_wiring(project)
    assert report["status"] == "issues_found" and issue["body"] in " ".join(report["errors"])
    project["nets"][1]["rail"] = 3.3
    assert [r["code"] for r in circuit_findings(project)] == ["supplies", "supply_range"]
    project["nets"][1].pop("rail")
    project["nets"][1] = connection("low", "v33", "U/+3V3", "T/+VS")
    assert circuit_findings(project) == []


def test_incomplete_supply_data_needs_review():
    project = sample(connection("feed", "sig", "U/+5V", "A/VS"))
    project["nets"][0]["conns"].remove(["T", "GND"])
    # "pwr" does not specify a voltage. Do not guess from the pin name.
    issue, = circuit_findings(project)
    assert issue["code"] == "supply_data" and issue["severity"] == "check"
    assert issue["net_ids"] == ["feed"]
    assert issue["title"] == "Check the supply voltage for A."
    assert issue["body"] == "Keep power off. Check the wire voltage and the input limits for this part."
    assert issue["title"] in " ".join(_audit_project_wiring(project)["warnings"])
    project["nets"][1]["kind"] = "v5"
    del project["items"][1]["electrical_facts"]["vin"]
    issue, = circuit_findings(project)
    assert issue["code"] == "supply_data" and issue["severity"] == "check"
    assert issue["node_refs"] == ["A", "U"]


def test_two_floating_sensors_do_not_supply_each_other_with_ground():
    project = sample(connection("feed", "v33", "U/+3V3", "A/VS", "T/+VS"))
    assert not circuit_findings(project)
    project["nets"][0] = connection("island", "gnd", "A/COM", "T/GND")
    for nets in (project["nets"], project["nets"][::-1]):
        results = circuit_findings({**project, "nets": nets})
        assert [(r["code"], r["severity"], r["title"]) for r in results] == [
            ("return", "check", f"Check the ground wire for {ref}.") for ref in ("A", "T")]
        assert all(set(r["net_ids"]) == {"feed", "island"} for r in results)
    project["nets"].append(connection("link", "gnd", "T/GND", "U/GND"))
    assert not circuit_findings(project)


def displays():
    """Power fragments for three monochrome OLED breakouts. Draw depends on the image.

    UNO R3, Tech Specs, 3.3 V pin limit: https://store.arduino.cc/products/arduino-uno-rev3
    Adafruit, Power Requirements, Vin/GND version: 3 to 5 V, about 20 mA average at 3.3 V.
    https://learn.adafruit.com/monochrome-oled-breakouts/power-requirements
    These numbers test an estimate. They cannot establish a safe peak load.
    """
    board = sensors()[0]
    panels = [component(r, "display", {"VIN": "pwr", "GND": "gnd"}, vin=[3, 5], ma=20)
              for r in "XYZ"]
    return {"items": [board, *panels], "nets": [
        connection("return", "gnd", "U/GND", "X/GND", "Y/GND", "Z/GND"),
        connection("a", "v33", "U/+3V3", "X/VIN", rail=3.3),
        connection("b", "v33", "U/+3V3", "Y/VIN"),
        connection("c", "sig", "Y/VIN", "Z/VIN"),
    ]}


def test_current_budget_is_shared_across_branches():
    project = displays()
    issue, = circuit_findings(project)
    assert issue == {
        "code": "current_limit", "severity": "danger", "node_refs": ["U", "X", "Y", "Z"],
        "net_ids": ["a", "b", "c"], "title": "The estimated load on U is 60 mA. The limit is 50 mA.",
        "body": "Keep power off. Check the total current on all wires from the 3.3 V supply.",
    }
    assert issue["title"] in " ".join(_audit_project_wiring(project)["errors"])
    project["nets"].pop()
    project["nets"][0]["conns"].remove(["Z", "GND"])
    assert not circuit_findings(project)
    project["nets"].append(connection("repeat", "sig", "Y/VIN", "X/VIN"))
    assert not circuit_findings(project)
    project["items"][1]["quantity_needed"] = 2
    assert circuit_findings(project)[0]["title"] == issue["title"]


def test_separate_sources_and_missing_current_data():
    project = displays()
    project["nets"][-1] = connection("other", "v5", "U/+5V", "Z/VIN", rail=5)
    assert not circuit_findings(project)
    for index, key in [(0, "reg_ma"), (1, "ma")]:
        project = displays()
        del project["items"][index]["electrical_facts"][key]
        issue, = circuit_findings(project)
        assert issue["code"] == "current_data" and issue["severity"] == "check"
        assert issue["net_ids"] == ["a", "b", "c"]
        assert issue["title"] == "Check the total current on the 3.3 V supply from U."
        assert issue["body"] == "Keep power off. Find the board limit and the current for each part in the data sheets."


def test_board_current_quote_must_name_the_right_supply():
    from app.source_check import _review
    url = "https://store.arduino.cc/products/arduino-uno-rev3"
    for label, amount, status in [("3.3V", 50, "quoted"), ("5V", 50, "mismatch"), ("3.3V", 20, "mismatch")]:
        quote = f"DC Current for {label} Pin {amount} mA"
        facts = {"reg_ma": 50, "sources": [url], "evidence": {
            "reg_ma": {"value": 50, "quote": quote, "source": url}}}
        assert _review(facts, {url: quote}) == {"reg_ma": status}


@pytest.mark.parametrize("unknown", ["X", "Y", "Z"])
def test_known_overload_survives_unknown_load(unknown):
    # The checker can visit the three branches in any order. Never stop at an unknown draw.
    project = displays()
    for panel in project["items"][1:]:
        if panel["ref"] == unknown:
            del panel["electrical_facts"]["ma"]
        else:
            panel["quantity_needed"] = 2
    issue, = circuit_findings(project)
    assert issue["code"] == "current_limit" and issue["severity"] == "danger"
    assert issue["title"] == "The estimated load on U is 80 mA. The limit is 50 mA."


def test_separate_boards_have_independent_current_limits():
    project = displays()
    second = {**project["items"][0], "ref": "B"}
    project["items"].append(second)
    project["nets"][0]["conns"].append(["B", "GND"])
    project["nets"][-1] = connection("separate", "v33", "B/+3V3", "Z/VIN")
    assert not circuit_findings(project)


def test_typed_supply_on_sensor_still_needs_a_return():
    project = displays()
    project["nets"].pop()
    project["nets"][0]["conns"].remove(["Z", "GND"])
    project["items"][1]["electrical_facts"]["pins"][0]["kind"] = "v33"
    project["nets"][0]["conns"].remove(["X", "GND"])
    issue, = circuit_findings(project)
    assert issue["code"] == "return" and issue["title"] == "Check the ground wire for X."


def test_mcp_and_saved_project_agree_on_the_overload(tmp_path):
    from fastapi.testclient import TestClient
    from app.main import create_app
    from tests.test_mcp_facts import _call, _settings

    project = displays()
    with TestClient(create_app(_settings(tmp_path))) as client:
        pid = _call(client, "create_project", {"name": "Independent power check"})["id"]
        for item in project["items"]:
            part = _call(client, "create_part", {"name": item["name"], "quantity": 1,
                         "category": "Microcontrollers" if item["role"] == "mcu" else "Modules",
                         "electrical_facts": item["electrical_facts"]})
            _call(client, "add_project_item", {"project_id": pid, "ref": item["ref"],
                                               "role": item["role"], "part_id": part["id"]})
        result = _call(client, "set_project_wiring", {"project_id": pid, "nets": project["nets"]})
        report = result["verification_report"]
        assert report["status"] == "issues_found"
        saved = next(p for p in client.get("/api/projects").json() if p["id"] == pid)
        issue, = saved["circuit_findings"]
        assert issue["code"] == "current_limit" and issue["severity"] == "danger"
        assert issue["title"] in " ".join(report["errors"])
        assert set(issue["net_ids"]) == {n["id"] for n in saved["nets"] if n["kind"] != "gnd"}

def test_ground_alone_does_not_power_a_sensor_but_spares_need_no_wires():
    project = sample(connection("low", "v33", "U/+3V3", "A/VS"))
    issue, = circuit_findings(project)
    assert issue == {
        "code": "missing_supply", "severity": "check", "node_refs": ["A", "T", "U"],
        "net_ids": ["return"], "title": "Check the power input on T.",
        "body": "Keep power off. No wire reaches a supply pin on this part. Check the pin labels and the wire plan.",
    }
    assert issue["body"] in " ".join(_audit_project_wiring(project)["warnings"])
    project["nets"][0]["conns"].remove(["T", "GND"])
    assert not circuit_findings(project)


def test_component_reference_can_equal_another_parts_pin_label():
    # A board called COM and a sensor pin called COM are different things.
    project = sample(connection("low", "v33", "COM/+3V3", "A/VS", "T/+VS"))
    project["items"][0]["ref"] = "COM"
    project["nets"][0]["conns"][1] = ["COM", "GND"]
    assert circuit_findings(project) == []


def test_total_board_load_is_not_evidence_for_an_external_current_allowance():
    # Table 4-2 spans two pages. Neither result is a rating for accessories alone.
    from app.source_check import _review, check_facts

    url = "https://files.seeedstudio.com/wiki/XIAO/Seeed_Studio_XIAO_ESP32-S3_Series_Datasheet-26.11.3.pdf#page=43"
    for supply, total in [("USB", 1000), ("Battery", 650)]:
        row = f"{supply} supply + includes board current {total} mA"
        facts = {"reg_ma": total, "sources": [url], "evidence": {
            "reg_ma": {"value": total, "quote": row, "source": url}}}
        assert check_facts(facts, {url: row})["facts"]["reg_ma"] == "found"
        assert _review(facts, {url: row}) == {"reg_ma": "mismatch"}
