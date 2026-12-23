"""The workshop's memory: nothing counts twice, nothing is overwritten by accident, and everything can be undone."""

import json
import sqlite3
import threading

import pytest

from pinbin.kinds import EXAMPLES, Invalid, check
from pinbin.store import Conflict, Missing, Store

LAMP = {"do": "create", "kind": "part", "id": "lamp", "data": {"name": "Red LED", "type": "Lights and sound"}}
N = iter(range(10**6))


@pytest.fixture
def s(tmp_path):
    st = Store(tmp_path / "p.db")
    yield st
    st.close()


def do(s, *actions, ref=None, message="Test", actor="owner"):
    return s.apply(ref or f"test-ref-{next(N)}", actor, message, list(actions))["change"]


def part(s, id="lamp"):
    return next(p for p in s.all()["part"] if p["id"] == id)


def edit(id, rev, **fields):
    return {"do": "edit", "id": id, "rev": rev, "set": fields}


def undo(n):
    return {"do": "undo", "change": n}


def test_create_and_read(s):
    do(s, LAMP, {"do": "add", "id": "lamp", "more": 5})
    assert part(s) == {"name": "Red LED", "type": "Lights and sound", "id": "lamp", "rev": 1, "owned": 5}
    with pytest.raises(Conflict):
        do(s, LAMP)


def test_the_same_reference_counts_once(s):
    do(s, LAMP)
    add = {"do": "add", "id": "lamp", "more": 2}
    first = s.apply("the-same-ref", "owner", "More came in", [add])
    again = s.apply("the-same-ref", "owner", " More came in ", [add])
    assert first["change"] == again["change"] and again["again"] and not first["again"]
    assert part(s)["owned"] == 2
    with pytest.raises(Conflict, match="different change"):
        s.apply("the-same-ref", "owner", "More came in", [{**add, "more": 3}])
    with pytest.raises(Conflict, match="different change"):
        s.apply("the-same-ref", "agent", "More came in", [add])
    assert part(s)["owned"] == 2


def test_all_actions_or_none(s):
    do(s, LAMP)
    v = s.version()
    with pytest.raises(Conflict):
        do(s, {"do": "add", "id": "lamp", "more": 9}, edit("lamp", 1, note="x"), {"do": "add", "id": "lamp", "more": -10})
    assert s.version() == v and part(s)["owned"] == 0 and "note" not in part(s)


def test_edits_of_different_fields_meet_and_of_the_same_field_do_not(s):
    do(s, LAMP)
    do(s, edit("lamp", 1, place="Blue box"))
    do(s, edit("lamp", 1, note="Bright"))  # Based on the old version, but a different field
    assert (part(s)["place"], part(s)["note"], part(s)["rev"]) == ("Blue box", "Bright", 3)
    with pytest.raises(Conflict, match="place"):
        do(s, edit("lamp", 1, place="Red box"))
    assert part(s)["place"] == "Blue box"
    for rev in (0, 4, None, "1", True):
        with pytest.raises(Invalid, match="rev"):
            do(s, edit("lamp", rev, place="Red box"))


def test_an_empty_value_clears_a_field(s):
    do(s, LAMP)
    do(s, edit("lamp", 1, note="x"))
    do(s, edit("lamp", 2, note=" "))
    assert "note" not in part(s)
    with pytest.raises(Invalid, match="name must not be empty"):
        do(s, edit("lamp", 3, name=""))


def test_nothing_changed_is_not_a_change(s):
    do(s, LAMP)
    v = s.version()
    for a in (edit("lamp", 1, note=""), {"do": "count", "id": "lamp", "was": 0, "now": 0}, {"do": "add", "id": "lamp", "more": 0}):
        with pytest.raises(Invalid, match="changes nothing"):
            do(s, a)
    assert s.version() == v


def test_a_count_needs_the_number_that_the_person_saw(s):
    do(s, LAMP, {"do": "add", "id": "lamp", "more": 5})
    do(s, {"do": "count", "id": "lamp", "was": 5, "now": 3})
    assert part(s)["owned"] == 3
    with pytest.raises(Conflict, match="3 now"):
        do(s, {"do": "count", "id": "lamp", "was": 5, "now": 4})
    for bad in (-1, 1.5, "3", True, 100000):
        with pytest.raises(Invalid):
            do(s, {"do": "count", "id": "lamp", "was": 3, "now": bad})
    with pytest.raises(Conflict, match="below zero"):
        do(s, {"do": "add", "id": "lamp", "more": -4})


def test_undo_a_count_keeps_later_counts(s):
    do(s, LAMP, {"do": "add", "id": "lamp", "more": 5})
    wrong = do(s, {"do": "add", "id": "lamp", "more": 10})
    do(s, {"do": "count", "id": "lamp", "was": 15, "now": 14})
    back = do(s, undo(wrong))
    assert part(s)["owned"] == 4
    with pytest.raises(Conflict, match="undone already"):
        do(s, undo(wrong))
    do(s, undo(back))  # Changed your mind: the ten are there again
    assert part(s)["owned"] == 14
    do(s, undo(wrong))
    assert part(s)["owned"] == 4


def test_undo_an_edit_keeps_later_edits_of_other_fields(s):
    do(s, LAMP)
    n = do(s, edit("lamp", 1, place="Blue box"))
    do(s, edit("lamp", 2, note="Bright"))
    do(s, undo(n))
    assert "place" not in part(s) and part(s)["note"] == "Bright"
    m = do(s, edit("lamp", 4, place="A"))
    do(s, edit("lamp", 5, place="B"))
    with pytest.raises(Conflict, match="place"):
        do(s, undo(m))
    assert part(s)["place"] == "B"


def test_undo_below_zero_is_refused(s):
    n = do(s, LAMP, {"do": "add", "id": "lamp", "more": 5})
    do(s, {"do": "add", "id": "lamp", "more": -3})
    with pytest.raises(Conflict):
        do(s, undo(n))
    assert part(s)["owned"] == 2


def test_remove_restore_and_undo(s):
    made = do(s, LAMP, {"do": "add", "id": "lamp", "more": 2})
    n = do(s, {"do": "remove", "id": "lamp", "rev": 1})
    assert s.all()["part"] == []
    for a in (edit("lamp", 2, note="x"), {"do": "add", "id": "lamp", "more": 1}, {"do": "remove", "id": "lamp", "rev": 2}):
        with pytest.raises(Missing):
            do(s, a)
    with pytest.raises(Conflict, match="never used again"):
        do(s, LAMP)
    do(s, undo(n))
    assert part(s)["owned"] == 2
    with pytest.raises(Missing, match="not removed"):
        do(s, {"do": "restore", "id": "lamp"})
    do(s, undo(made))  # Nothing else happened to it, so it can go
    assert s.all()["part"] == []


def test_only_an_undo_makes_an_id_free_again(s):
    n = do(s, LAMP)
    do(s, undo(n))
    other = {"do": "create", "kind": "part", "id": "lamp", "data": {"name": "Other LED", "type": "Tools"}}
    with pytest.raises(Conflict, match="never used again"):  # Another kind of record is another thing
        do(s, {"do": "create", "kind": "project", "id": "lamp", "data": EXAMPLES["night"]})
    n = do(s, other)
    assert part(s)["name"] == "Other LED" and part(s)["rev"] == 3
    with pytest.raises(Conflict, match="never used again"):  # It is there
        do(s, LAMP)
    do(s, undo(n))
    do(s, LAMP)
    n = do(s, {"do": "remove", "id": "lamp", "rev": 5})
    n = do(s, undo(n))
    do(s, undo(n))  # Gone by an undo now, but the person removed it once
    with pytest.raises(Conflict, match="never used again"):
        do(s, LAMP)


def test_undo_does_not_take_away_something_that_is_in_use(s):
    made = do(s, LAMP)
    do(s, edit("lamp", 1, note="Mine"))
    with pytest.raises(Conflict, match="was used"):
        do(s, undo(made))
    do(s, edit("lamp", 2, note=""))
    do(s, {"do": "add", "id": "lamp", "more": 1})
    with pytest.raises(Conflict, match="was used"):
        do(s, undo(made))


def test_undo_takes_many_actions_back_in_the_right_order(s):
    n = do(s, LAMP, {"do": "create", "kind": "buy", "id": "buy-lamp", "data": {"part": "lamp", "want": 2, "state": "buy"}},
           edit("lamp", 1, note="A"), edit("lamp", 2, note="B"), {"do": "add", "id": "lamp", "more": 1})
    do(s, undo(n))
    assert s.all()["part"] == [] and s.all()["buy"] == []


def test_the_shopping_list_points_to_a_part(s):
    buy = {"do": "create", "kind": "buy", "id": "buy-1", "data": {"part": "lamp", "want": 2, "state": "buy"}}
    with pytest.raises(Missing):
        do(s, buy)
    do(s, LAMP)
    do(s, buy)
    with pytest.raises(Conflict, match="shopping list"):
        do(s, {"do": "remove", "id": "lamp", "rev": 1})
    with pytest.raises(Invalid, match="not a part"):
        do(s, {**buy, "id": "buy-2", "data": {**buy["data"], "part": "buy-1"}})
    with pytest.raises(Invalid, match="no count"):
        do(s, {"do": "add", "id": "buy-1", "more": 1})
    do(s, {"do": "add", "id": "lamp", "more": 2}, edit("buy-1", 1, state="arrived"))
    assert part(s)["owned"] == 2


def test_history_says_what_happened(s):
    do(s, LAMP)
    n = do(s, edit("lamp", 1, place="Blue box"), {"do": "add", "id": "lamp", "more": 4}, message="Found them", actor="agent")
    do(s, {**LAMP, "id": "lamp2"})
    u = do(s, undo(n))
    h = s.history("lamp")
    assert [c["id"] for c in h] == [u, n, 1] and h[1]["undone"] == u and h[0]["undoes"] == n and h[0]["undone"] is None
    assert (h[1]["actor"], h[1]["message"]) == ("agent", "Found them")
    assert h[1]["did"] == [
        {"id": "lamp", "kind": "part", "rev": 2, "do": "edit", "set": {"place": [None, "Blue box"]}},
        {"id": "lamp", "kind": "part", "do": "count", "was": 0, "now": 4}]
    assert [e["do"] for e in h[0]["did"]] == ["edit", "count"] and h[2]["did"][0]["do"] == "create"
    assert len(s.history()) == 4 and [c["id"] for c in s.history(limit=2, before=3)] == [2, 1]


@pytest.mark.parametrize("ref,message,actions", [
    ("short", "x", [LAMP]), (None, "x", [LAMP]), ("good-ref-1", "", [LAMP]), ("good-ref-1", "x" * 201, [LAMP]), ("good-ref-1", None, [LAMP]),
    ("good-ref-1", "x", []), ("good-ref-1", "x", "create"), ("good-ref-1", "x", [LAMP] * 501), ("good-ref-1", "x", ["create"]),
    ("good-ref-1", "x", [{"do": "drop"}]), ("good-ref-1", "x", [{"do": ["edit"]}]), ("good-ref-1", "x", [{"do": "create", "id": "a"}]),
    ("good-ref-1", "x", [{**LAMP, "more": 1}]), ("good-ref-1", "x", [{**LAMP, "id": "Lamp!"}]), ("good-ref-1", "x", [{**LAMP, "id": 5}]),
    ("good-ref-1", "x", [{**LAMP, "kind": "cat"}]), ("good-ref-1", "x", [{"do": "remove", "id": ["a"], "rev": 1}]),
    ("good-ref-1", "x", [{"do": "undo", "change": "1"}]), ("good-ref-1", "x", [{"do": "undo", "change": True}]),
])
def test_bad_changes_are_refused(s, ref, message, actions):
    with pytest.raises(Invalid):
        s.apply(ref, "owner", message, actions)
    assert s.version() == 0


def test_undo_of_something_that_is_not_there(s):
    for n in (1, 5):
        with pytest.raises(Missing):
            do(s, undo(n))
    a, b = do(s, LAMP), do(s, {**LAMP, "id": "lamp2"})
    with pytest.raises(Invalid, match="only one"):
        do(s, undo(a), undo(b))


def test_many_people_at_once(s):
    do(s, LAMP)
    ts = [threading.Thread(target=lambda: [do(s, {"do": "add", "id": "lamp", "more": 1}) for _ in range(20)]) for _ in range(5)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert part(s)["owned"] == 100


def test_backup(s, tmp_path):
    b = tmp_path / "b"
    assert s.backup(b) is None  # Nothing to keep yet
    do(s, LAMP)
    b.mkdir(exist_ok=True)
    for d in range(1, 6):
        (b / f"pinbin-2020-01-0{d}.db").write_bytes(b"old")
    new = s.backup(b, keep=3)
    assert s.backup(b) is None
    assert sorted(f.name for f in b.iterdir()) == ["pinbin-2020-01-04.db", "pinbin-2020-01-05.db", new.name]
    with sqlite3.connect(new) as c:
        assert json.loads(c.execute("SELECT data FROM versions").fetchone()[0])["name"] == "Red LED"


def test_kinds():
    ok = {"name": " Lamp ", "type": "Sensors", "src": [{"name": "Sheet", "url": "https://a.b/c"}], "note": "", "unsure": False,
          "facts": [{"name": "Needs", "value": "5 V", "src": 0}], "photo": "a1.webp"}
    assert check("part", ok) == {k: v for k, v in {**ok, "name": "Lamp"}.items() if k not in ("note", "unsure")}
    for bad in ({"name": ""}, {"name": "x" * 81}, {"name": 5}, {"type": "Cats"}, {"size": 3}, {"unsure": 1}, {"photo": "../x.webp"}, {"photo": "a.svg"},
                {"photo": ".webp"}, {"link": "x"}, {"src": [{"name": "x", "url": "javascript:alert(1)"}]}, {"src": [{"name": "x", "url": "https://"}]},
                {"facts": [{"name": "a", "value": "b", "src": 1}]}, {"facts": "x"}, {"pins": [["GND"]]}, {"pins": [{"name": "GND"}] * 101},
                {"check": [{"title": "a", "say": "b", "src": 1}]}):
        with pytest.raises(Invalid):
            check("part", {**ok, **bad})
    with pytest.raises(Invalid, match="want is missing"):
        check("buy", {"part": "lamp", "state": "buy"})
    for want in (0, 10000, True, "2", 1.0):
        with pytest.raises(Invalid):
            check("buy", {"part": "lamp", "state": "buy", "want": want})


BUILD = {"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "building", "done": ["unplug-everything"]}}


NIGHT = {"name": "Night light", "goal": "A light for the night.", "board": "uno", "with": {"led": {"part": "lamp", "legs": {}}}, "stages": [{"name": "First try"}], "code": "x"}
PROJECT = {"do": "create", "kind": "project", "id": "night", "data": NIGHT}


def test_a_project_holds_on_to_its_parts(s):
    do(s, LAMP)
    for bad in ({**NIGHT, "with": {"led": {"part": "none"}}}, {k: v for k, v in NIGHT.items() if k != "code"}, {**NIGHT, "with": {}}, {**NIGHT, "with": ["lamp"]},
                {**NIGHT, "with": {"led": {}}}, {**NIGHT, "nets": "x"}, {**NIGHT, "nets": {"a": [[[[[[[[[1]]]]]]]]]}}, {**NIGHT, "help": ["x" * 13000]}, {**NIGHT, "nets": {"__proto__": 1}}):
        with pytest.raises((Invalid, Missing)):
            do(s, {**PROJECT, "data": bad})
    do(s, PROJECT)
    with pytest.raises(Conflict, match="Night light uses it"):
        do(s, {"do": "remove", "id": "lamp", "rev": 1})
    with pytest.raises(Missing):  # A build needs a project, and Kadran is one in Pinbin's own files
        do(s, {**BUILD, "data": {"project": "other", "state": "building"}})
    with pytest.raises(Invalid, match="not a project"):
        do(s, {**BUILD, "data": {"project": "lamp", "state": "building"}})
    do(s, BUILD, {**BUILD, "id": "build-kadran-1", "data": {"project": "kadran", "state": "building"}})
    with pytest.raises(Conflict, match="took it apart"):
        do(s, {"do": "remove", "id": "night", "rev": 1})
    do(s, edit("build-night-1", 1, state="apart"), {"do": "remove", "id": "night", "rev": 1}, {"do": "remove", "id": "lamp", "rev": 1})
    with pytest.raises(Missing):
        do(s, {"do": "restore", "id": "night"})


def test_a_dry_run_saves_nothing(s):
    do(s, LAMP)
    before, seen = s.all(), s.history()
    after, did = s.dry("agent", "Try", [PROJECT, {"do": "add", "id": "lamp", "more": 3}])
    assert after["project"][0]["name"] == "Night light" and part(s)["owned"] == 0 and after["part"][0]["owned"] == 3
    assert [(e["id"], e["do"]) for e in did] == [("night", "create"), ("lamp", "count")]
    with pytest.raises(Conflict):
        s.dry("agent", "Try", [LAMP])
    assert (s.all(), s.history()) == (before, seen) and not s.known("dry-run")


def test_the_examples_are_good_records():
    for data in EXAMPLES.values():
        assert check("project", data) == data


def test_a_build_keeps_the_done_steps(s):
    do(s, LAMP, PROJECT, BUILD)
    assert s.all()["build"] == [{"project": "night", "state": "building", "done": ["unplug-everything"], "id": "build-night-1", "rev": 1}]
    do(s, edit("build-night-1", 1, done=["test-the-meter", "unplug-everything", "unplug-everything"]))
    assert s.all()["build"][0]["done"] == ["test-the-meter", "unplug-everything"]
    with pytest.raises(Conflict, match="done"):  # A second device never replaces the marks of the first one
        do(s, edit("build-night-1", 1, done=["turn-the-breadboard"]))
    do(s, edit("build-night-1", 2, wires={"w1": "Red"}), edit("build-night-1", 3, state="built"))
    n = do(s, edit("build-night-1", 4, state="apart"))
    do(s, undo(n))
    assert s.all()["build"][0]["state"] == "built" and s.all()["build"][0]["wires"] == {"w1": "Red"}
    do(s, edit("build-night-1", 6, wires={}, done=[]))
    assert s.all()["build"][0] == {"project": "night", "state": "built", "id": "build-night-1", "rev": 7}
    with pytest.raises(Invalid, match="no count"):
        do(s, {"do": "add", "id": "build-night-1", "more": 1})


def test_what_a_build_can_hold():
    ok = {"project": "kadran", "state": "building", "variant": "d0", "done": ["a-1"], "wires": {"bat.p<-x-1": "Grey"}}
    assert check("build", ok) == ok
    for bad in ({"project": ""}, {"project": None}, {"state": "ready"}, {"done": "a"}, {"done": ["A b"]}, {"done": [5]}, {"done": [""]}, {"done": ["a"] * 301},
                {"wires": ["w1"]}, {"wires": {"w1": "Pink"}}, {"wires": {"w 1": "Red"}}, {"wires": {"": "Red"}}, {"wires": {f"w{i}": "Red" for i in range(201)}}):
        with pytest.raises(Invalid):
            check("build", {**ok, **bad})
    for k in ("project", "state"):
        with pytest.raises(Invalid, match=f"{k} is missing"):
            check("build", {x: v for x, v in ok.items() if x != k})
