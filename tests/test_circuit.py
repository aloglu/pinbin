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
    issue, = circuit_findings(project)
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
    incomplete = circuit_findings({"items": parts, "nets": [supply]})
    assert [(f["code"], f["severity"]) for f in incomplete] == [("return", "check"), ("return", "check")]
    assert circuit_findings({"items": parts, "nets": [supply, wire("two", "L.G", "A.-")]}) == []
