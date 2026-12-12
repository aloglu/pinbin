"""Faults in plain wire paths. The test parts are synthetic, with no product ratings."""
from app.circuit import circuit_findings, conductors
from app.mcp import _audit_project_wiring
from app.project_code import analyze_project_code


def part(ref, kind, *pins):
    return {"ref": ref, "name": ref, "electrical_facts": {"kind": kind, "hazards": [], "pins": list(pins)}}


source = part("A", "battery", {"label": "+", "kind": "pwr"}, {"label": "-", "kind": "gnd"})
switch = part("S", "switch", {"label": "in", "kind": "io", "also": ["COM"]}, {"label": "out", "kind": "io"})
load = part("L", "module", {"label": "V", "kind": "pwr"}, {"label": "G", "kind": "gnd"})
parts = [source, switch, load]


def wire(id, *ends, **extra):
    return {"id": id, "kind": "sig", "conns": [e.split(".") for e in ends], **extra}


def codes(*nets, items=parts):
    return [f["code"] for f in circuit_findings({"items": items, "nets": nets}) if f["severity"] == "danger"]


def test_short_across_wires_and_aliases_without_a_controller():
    nets = [wire("one", "A.+", "S.COM"), wire("two", "S.in", "A.-")]
    project = {"items": parts, "nets": nets}
    assert codes(*nets) == ["short"]
    issue, extra = circuit_findings(project)
    assert extra["code"] == "return"
    assert issue["net_ids"] == ["one", "two"]
    assert issue["node_refs"] == ["A", "S"]
    assert issue["severity"] == "danger"
    assert codes(wire("one", "A.+", "A.-")) == ["short"]
    assert codes(wire("one", "A.+", "L.V"), wire("two", "A.-", "L.G")) == []
    report = _audit_project_wiring(project)
    assert report["draft"] and report["status"] == "issues_found"
    assert any("Power and ground meet" in s for s in report["errors"])
    assert not analyze_project_code(project)["ok"]


def test_chain_and_separate_wires_have_the_same_result():
    path = wire("route", "A.+", "S.COM", "S.out", "L.V", chain=True)
    assert conductors(path) == [[["A", "+"], ["S", "COM"]], [["S", "out"], ["L", "V"]]]
    assert not codes(path)
    assert not codes(wire("one", "A.+", "S.COM"), wire("two", "S.out", "L.V"))
    assert codes({**path, "chain": False}) == ["bypass"]
    assert codes(path, wire("bridge", "A.+", "L.V")) == ["bypass"]
    assert codes(path, wire("bridge", "S.out", "S.com")) == ["bypass"]
    assert codes(wire("bad", "A.+", "S.in", "S.out", chain=True)) == ["open_wire"]
    assert codes(wire("bad", "A.+", "Q.in")) == ["missing_end"]
    assert codes(wire("bad", "A.+", "S.")) == ["missing_end"]
    assert codes(wire("via", "S.in", "S.out"), items=[part("S", "resistor")]) == ["bypass"]


def test_voltage_limits_and_separate_charger_returns():
    charger = part("C", "charger", {"label": "B-", "kind": "gnd", "role": "battery_neg"},
                   {"label": "OUT-", "kind": "gnd", "role": "load_neg"})
    assert codes(wire("bad", "C.B-", "C.OUT-"), items=[charger]) == ["protection"]
    assert not codes(wire("neg", "A.-", "C.B-"), wire("ret", "C.OUT-", "L.G"), items=parts+[charger])
    assert codes(wire("a", "A.+", "L.V", rail=3), wire("b", "L.V", "S.in", rail=5)) == ["supplies"]
    module = part("L", "display", {"label": "V", "kind": "pwr"})
    module["electrical_facts"]["vin"] = [2, 4]
    for v in (1, 2, 3, 4, 5):
        assert codes(wire("a", "A.+", "L.V", rail=v), items=[source, module]) == (["supply_range"] if v in (1, 5) else [])


def test_missing_return_path_is_unverified():
    supply = wire("one", "A.+", "L.V")
    # Both the source voltage and the input range are absent in these fixtures.
    incomplete = circuit_findings({"items": parts, "nets": [supply]})
    assert [(f["code"], f["severity"]) for f in incomplete] == [
        ("supply_data", "check"), ("return", "check"), ("return", "check")]
    complete_return = circuit_findings({"items": parts, "nets": [supply, wire("two", "L.G", "A.-")]})
    assert [r["code"] for r in complete_return] == ["supply_data"]


def test_bad_ends_do_not_hide_faults_later_in_the_wire():
    assert conductors({"conns": [[], "no", ("A", "+"), ["S", "in"]]}) == [[("A", "+"), ["S", "in"]]]
    findings = circuit_findings({"items": parts, "nets": [
        wire("open", "S.in"), wire("bad", "X.a", "A.+", "L.G"),
    ]})
    assert [(f["title"], f["body"]) for f in findings if f["severity"] == "danger"] == [
        ("This wire has an open end.", "Check both pin labels before you add this wire."),
        ("Pinbin cannot identify both ends of this wire.", "Check the part and its printed pin label."),
        ("Power and ground meet on the same path.", "Keep power off. Check these pins for a short circuit: A +, L G."),
    ]


def test_supply_pin_and_wire_labels_are_independent_evidence():
    board = part("U", "mcu", {"label": "3V3", "kind": "v33"})
    devices = [*parts, board]
    for kind in ("bat", "v5", "v33"):
        assert codes(wire("n", "A.-", "S.in", kind=kind)) == ["short"]
    assert codes(wire("n", "S.in", "A.-", rail=3)) == ["short"]
    assert not codes(wire("n", "A.-", "S.in", kind="gnd"))
    for pin in ("U.3V3", "A.+"):
        assert codes(wire("n", pin, "S.in", kind="gnd"), items=devices) == ["short"]
        assert codes(wire("n", pin, "L.G"), items=devices) == ["short"]
    assert not codes(wire("n", "U.3V3", "L.V", rail=3.3), items=devices)
    for kwargs in ({"rail": 3.4}, {"kind": "v5"}):
        issue, = circuit_findings({"items": devices, "nets": [wire("n", "U.3V3", "S.in", **kwargs)]})
        assert (issue["code"], issue["title"], issue["body"]) == (
            "supplies", "Different supply voltages meet on one wire.",
            "Keep power off. Check the supply at each pin: S IN, U 3V3.",
        )


def test_bypass_instructions_identify_both_ends():
    for kind in ("button", "capacitor", "diode", "resistor", "switch"):
        issue, = circuit_findings({"items": [part("X", kind)], "nets": [wire("link", "X.a", "X.b")]})
        assert (issue["code"], issue["title"], issue["body"]) == (
            "bypass", "A wire bypasses X.",
            "Keep power off. Remove the wire path between the two pins of X. Check these pins: X A, X B.",
        )
    charger = part("C", "charger", {"label": "B-", "role": "battery_neg"}, {"label": "OUT-", "role": "load_neg"})
    issue, = circuit_findings({"items": [charger], "nets": [wire("link", "C.B-", "C.OUT-")]})
    assert issue["title"] == "Two separate ground paths meet on C."
    assert issue["body"] == ("Keep the battery negative pin separate from the output ground. "
                             "A wire between them can bypass protection.")


def test_input_limits_only_apply_to_power_inputs_and_return_needs_a_peer():
    for kind in ("mcu", "battery", "switch", "module"):
        device = part("X", kind, {"label": "V", "kind": "pwr"}, {"label": "D", "kind": "io"})
        device["electrical_facts"]["vin"] = [2, 4]
        signal_only = circuit_findings({"items": [device, switch], "nets": [wire("n", "X.D", "S.in", rail=5)]})
        assert [f["code"] for f in signal_only] == (["missing_supply"] if kind == "module" else [])
        hits = circuit_findings({"items": [device, switch], "nets": [wire("n", "X.V", "S.in", rail=5)]})
        if kind == "module":
            issue, = hits
            assert issue["title"] == "The supply voltage is outside the range for X."
            assert issue["body"] == "Keep power off. This wire has 5 V. The part needs 2 to 4 V."
        else:
            assert not hits
    hits = circuit_findings({"items": parts, "nets": [
        wire("supply", "S.in", "L.V"), wire("loose", "L.G"), wire("other", "A.-", "S.out"),
    ]})
    issue, = [f for f in hits if f["code"] == "return"]
    assert issue["net_ids"] == ["supply", "loose"]
    assert issue["title"] == "Check the ground wire for L."
    assert issue["body"] == "Pinbin cannot trace a return wire from this part. Check where its ground pin must connect."


def test_ground_needs_another_ground_and_not_just_any_pin():
    for peer in ("S.in", "L.G"):
        hits = circuit_findings({"items": parts, "nets": [
            wire("p", "S.out", "L.V"), wire("g", "L.G", peer, kind="gnd"),
        ]})
        assert [f["code"] for f in hits] == ["return"]


def test_trace_battery_voltage_across_wires_without_trusting_the_wire_type():
    board = part("U", "mcu", {"label": "Bat", "kind": "pwr", "also": ["Cell"]},
                 {"label": "3V3", "kind": "v33"})
    board["electrical_facts"].update(power={"Bat": [2, 4]}, board_3v3_ma=1, battery_total_ma=2)
    cell = part("B", "battery", {"label": "+", "kind": "pwr"})
    project = {"items": [board, cell, switch], "nets": [
        wire("a", "B.+", "S.in"), wire("b", "S.COM", "U.Cell"),
    ]}
    issue, = circuit_findings(project)
    assert (issue["code"], issue["severity"], issue["net_ids"]) == ("battery_data", "check", ["a", "b"])
    assert issue["title"] == "Check the battery input on U BAT."
    assert issue["body"] == "Keep power off. Check the voltage at discharge cutoff and full charge. Check both pin limits."
    for value in (1, 2, 3, 4, 5):
        cell["electrical_facts"]["vout"] = value
        findings = circuit_findings(project)
        if value in (1, 5):
            issue, = findings
            assert (issue["code"], issue["severity"], issue["net_ids"]) == ("battery_range", "danger", ["a", "b"])
            assert issue["title"] == "The battery voltage is outside the limits for U BAT."
            assert issue["body"] == "Keep power off. This pin needs 2 to 4 V."
        else:
            assert [i["code"] for i in findings] == ["battery_data"]
    board["electrical_facts"].pop("power")
    assert circuit_findings(project)[0]["code"] == "battery_data"
    project["nets"][1] = wire("b", "S.in", "U.3V3")
    assert circuit_findings(project)[0]["code"] == "supplies"
    conflict = wire("n", "A.+", "B.+")
    assert codes(conflict, items=[source, cell]) == ["cells"]
    issue = circuit_findings({"items": [source, cell], "nets": [conflict]})[0]
    assert issue["title"] == "Two batteries share a positive wire."
    assert issue["body"] == "Keep the batteries disconnected. Ask for a review of the battery connections."


def test_current_compare_at_one_storage_increment():
    # Synthetic boundary values exercise the storage precision, not product ratings.
    from tests.test_reference_circuits import displays

    project = displays()
    project["items"][3]["electrical_facts"]["ma"] = 10
    assert not circuit_findings(project)
    project["items"][3]["electrical_facts"]["ma"] = 10.01
    issue, = circuit_findings(project)
    assert issue["code"] == "current_limit" and "50.01 mA" in issue["title"]


def test_empty_branch_does_not_hide_another_board_or_a_missing_return():
    from tests.test_reference_circuits import displays

    project = displays()
    spare = part("A", "mcu", {"label": "V", "kind": "v33"})
    project["items"].extend([spare, switch])
    project["nets"].append(wire("idle", "A.V", "S.in"))
    project["nets"][0]["conns"].remove(["Z", "GND"])
    assert [r["code"] for r in circuit_findings(project)] == ["current_limit", "return"]


def test_low_voltage_pin_is_counted_for_current_and_voltage():
    from tests.test_reference_circuits import displays

    project = displays()
    facts = project["items"][1]["electrical_facts"]
    facts["pins"][0]["kind"] = "v33"
    assert [r["code"] for r in circuit_findings(project)] == ["current_limit"]
    del facts["vin"]
    assert [r["code"] for r in circuit_findings(project)] == ["supply_data", "current_limit"]


def test_missing_supply_requires_a_declared_input_and_highlights_all_related_wires():
    for supply in ("v33", "pwr", "io"):
        device = part("X", "module", {"label": "V", "kind": supply}, {"label": "G", "kind": "gnd"})
        project = {"items": [device, switch], "nets": [
            wire("unrelated", "S.in"), wire("one", "X.G", "S.in"), wire("two", "X.G", "S.in"),
        ]}
        assert [r["code"] for r in circuit_findings(project)] == ["open_wire"]
        device["electrical_facts"]["vin"] = [2, 4]
        issues = circuit_findings(project)[1:]
        if supply == "io":
            assert not issues
        else:
            issue, = issues
            assert issue["code"] == "missing_supply" and issue["net_ids"] == ["one", "two"]
