from pinbin.work import _layout_note


def test_compare_positions_and_paths():
    parts = [{"id": "mod", "name": "Module"}]
    w = {"a": "a.1", "b": "b.2", "net": "SIG", "path": [1]}
    old = {"place": {"a": {"x": 1}, "b": {"x": 2}}, "wires": {"low": [w]}}
    project = {"solder": [], "with": {"a": {"part": "mod"}, "b": {"part": "mod", "name": "Second"}}}

    def note(**values):
        return _layout_note({**project, "plan": {**old, **values}}, old, parts)

    warning = " Read each project instruction that names a side, row or column. Correct it before you build."
    assert note() == ""
    assert note(place={"a": {}, "b": {}}) == "All parts have new places." + warning
    assert note(place={"a": {}, "b": {"x": 2}}) == "These parts moved. Check the positions of Module (a)." + warning
    assert note(place={"a": {"x": 1}, "b": {}}) == "These parts moved. Check the positions of Second (b)." + warning
    assert note(boards={"top": {}}) == "The boards changed position." + warning
    assert note(namedWires=True) == "The parts and wire paths stay in place."
    intro = "The parts stay in place. Check these changed wires in each version. "
    assert note(wires={"low": [{**w, "path": [2]}]}) == intro + "low: new path for SIG from a.1 to b.2."
    assert note(wires={"high": [w]}) == "The parts and wire paths stay in place."  # Another id for the same wires
    assert note(wires={"high": [{**w, "b": "b.1"}]}) == intro + "high: remove SIG from a.1 to b.2, add SIG from a.1 to b.1."
    other = {**w, "a": "a.3"}
    old["wires"]["second"] = [w, other]
    assert note(wires={"only": [w, other]}) == "The parts and wire paths stay in place."
    assert note(wires={"only": [w, {**other, "path": [2]}]}) == intro + "only: new path for SIG from a.3 to b.2."
    assert note(wires={"low": [w]}) == "The parts and wire paths stay in place."
    del old["wires"]["second"]
    assert _layout_note({**project, "plan": {**old, "wires": {"low": [w]}}}, {**old, "wires": {}}, parts) == intro + "low: add SIG from a.1 to b.2."
    assert note(cables={"low": [{**w, "b": "c.1"}]}) == intro + "low: add SIG from a.1 to c.1."
    assert _layout_note({"plan": {}}, old, parts) == ""
    assert _layout_note({**project, "plan": {}}, None, parts) == ""
    assert _layout_note({**project, "plan": old}, {"wires": []}, parts) == ""
    assert _layout_note({**project, "plan": old}, {"wires": {}}, parts) == "All parts have new places." + warning
    assert _layout_note({**project, "plan": old}, {**old, "boards": {}}, parts) == "The boards changed position." + warning
    assert note(wires={"low": [{**w, "b": "b.1"}]}) == intro + "low: remove SIG from a.1 to b.2, add SIG from a.1 to b.1."
    project["with"]["a"]["me"] = "the first module"
    project["with"]["c"] = {"part": "mod"}
    old["place"]["c"] = {}
    assert note(place={"a": {}, "b": {}, "c": {}}) == "These parts moved. Check the positions of the first module (a), Second (b)." + warning
