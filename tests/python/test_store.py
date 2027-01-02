"""The workshop's memory: nothing counts twice, nothing is overwritten by accident, and everything can be undone."""

import json
import sqlite3
import threading

import pytest

from pinbin.kinds import EXAMPLES, Invalid, check
from pinbin.store import Conflict, Missing, Store, readable
from tests.sample import METER, TIMER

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
    assert part(s) == {"name": "Red LED", "type": "Lights and sound", "id": "lamp", "rev": 1, "owned": 5, "path": "red-led"}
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


def test_restore_is_one_more_version(s):
    do(s, LAMP, {"do": "remove", "id": "lamp", "rev": 1})
    n = do(s, {"do": "restore", "id": "lamp"})
    assert part(s)["rev"] == 3 and [(c["id"], e["do"], e["rev"]) for c in s.history("lamp", 1) for e in c["did"]] == [(n, "restore", 3)]


def test_a_name_can_change_only_its_capital_letters(s):
    do(s, LAMP)
    name = part(s)["name"]
    do(s, edit("lamp", 1, name=name.upper()))  # It is not a twin of itself
    assert part(s)["name"] == name.upper() != name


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
    with pytest.raises(Conflict, match="To Buy list"):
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
    do(s, {**LAMP, "id": "lamp2", "data": {**LAMP["data"], "name": "Second LED"}})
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
    a, b = do(s, LAMP), do(s, {**LAMP, "id": "lamp2", "data": {**LAMP["data"], "name": "Second LED"}})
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


def test_solder_boards_need_a_part_id():
    boards = {"front": {"part": "board", "name": "Front"}}
    assert check("project", {**NIGHT, "boards": boards})["boards"] == boards
    too_long = {"front": {"part": "board", "name": ""}}
    too_long["front"]["name"] = "x" * (4001 - len(json.dumps(too_long)))
    with pytest.raises(Invalid, match="at most 4000 characters"):
        check("project", {**NIGHT, "boards": too_long})
    for wrong in (["front"], {"front": []}, {"front": {}}, {"front": {"part": 1}}):
        with pytest.raises(Invalid, match="boards must name each board.*Front board"):
            check("project", {**NIGHT, "boards": wrong})


def test_legacy_solder_projects_hold_jumper_records(s):
    data = {**NIGHT, "solder": [{"on": ["led"]}], "with": {"led": {"part": "lamp", "beside": True}}}
    do(s, LAMP, {**LAMP, "id": "ff", "data": {"name": "Jumper", "type": "Wires and sockets"}}, {**PROJECT, "data": data})
    with pytest.raises(Conflict, match="Night light uses it"):
        do(s, {"do": "remove", "id": "ff", "rev": 1})


def test_a_project_holds_on_to_its_parts(s):
    do(s, LAMP)
    for bad in ({**NIGHT, "with": {"led": {"part": "none"}}}, {k: v for k, v in NIGHT.items() if k != "stages"}, {**NIGHT, "with": {}}, {**NIGHT, "with": ["lamp"]},
                {**NIGHT, "with": {"led": {}}}, {**NIGHT, "nets": "x"}, {**NIGHT, "nets": {"a": [[[[[[[[[1]]]]]]]]]}}, {**NIGHT, "help": ["x" * 13000]}, {**NIGHT, "nets": {"__proto__": 1}}):
        with pytest.raises((Invalid, Missing)):
            do(s, {**PROJECT, "data": bad})
    do(s, PROJECT)
    with pytest.raises(Conflict, match="Night light uses it"):
        do(s, {"do": "remove", "id": "lamp", "rev": 1})
    with pytest.raises(Missing):  # A build needs a project
        do(s, {**BUILD, "data": {"project": "other", "state": "building"}})
    with pytest.raises(Invalid, match="not a project"):
        do(s, {**BUILD, "data": {"project": "lamp", "state": "building"}})
    do(s, BUILD)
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
    for data in (*EXAMPLES.values(), TIMER[1], METER[1]):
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
    ok = {"project": "meter", "state": "building", "variant": "b", "done": ["a-1"], "wires": {"bat.p<-x-1": "Gray"}}
    assert check("build", ok) == ok
    assert check("build", {**ok, "wires": {"w1": "Grey"}})  # The spelling until 25 December 2026
    for bad in ({"project": ""}, {"project": None}, {"state": "ready"}, {"done": "a"}, {"done": ["A b"]}, {"done": [5]}, {"done": [""]}, {"done": ["a"] * 301},
                {"wires": ["w1"]}, {"wires": {"w1": "Pink"}}, {"wires": {"w 1": "Red"}}, {"wires": {"": "Red"}}, {"wires": {f"w{i}": "Red" for i in range(201)}}):
        with pytest.raises(Invalid):
            check("build", {**ok, **bad})
    for k in ("project", "state"):
        with pytest.raises(Invalid, match=f"{k} is missing"):
            check("build", {x: v for x, v in ok.items() if x != k})


# ---- Addresses

def make(s, id, **data):
    do(s, {"do": "create", "kind": "part", "id": id, "data": {"type": "Boards", **data}})


def paths(s):
    return {r["id"]: r["path"] for k in ("part", "buy", "project", "draft") for r in s.all()[k] if "path" in r}


@pytest.mark.parametrize("name, path", [
    ("Motor board, small", "motor-board-small"), ("Text screen, 16 × 2", "text-screen-16x2"), ("Resistor, 4.7 kΩ", "resistor-4.7-kohm"),
    ("Capacitor, 47 µF", "capacitor-47-uf"), ("Capacitor, 47 μF", "capacitor-47-uf"), ("Resistor, 220 \u2126", "resistor-220-ohm"), ("Işık sensörü", "isik-sensoru"),
    ("Pro’sKit A+B", "proskit-a-plus-b"), ("A/B: ../x?#%", "a-b-x-percent"), ("…", ""), ("x" * 100, "x" * 80)])
def test_a_name_makes_a_readable_address(name, path):
    assert readable(name) == path


def test_two_records_never_share_an_address(s):
    make(s, id="uno", name="Arduino Uno", model="CH340")
    make(s, id="uno-b", name="Arduino Uno", model="ATmega16U2")
    make(s, id="odd", name="…")
    assert paths(s) == {"uno": "arduino-uno", "uno-b": "arduino-uno-2", "odd": "odd"}


def test_an_address_stays_with_its_record(s):
    make(s, id="uno", name="Arduino Uno")
    make(s, id="uno-b", name="Arduino Uno", model="Other chip")
    do(s, {"do": "edit", "id": "uno", "rev": 1, "set": {"name": "First Uno"}})
    assert paths(s) == {"uno": "first-uno", "uno-b": "arduino-uno-2"}  # The second one keeps its own
    assert s.at("part", "arduino-uno") == ("part", "first-uno")  # And an old link leads to the same thing as before
    n = do(s, {"do": "edit", "id": "uno", "rev": 2, "set": {"name": "Arduino Uno"}})
    assert paths(s)["uno"] == "arduino-uno"
    do(s, {"do": "undo", "change": n})
    assert paths(s)["uno"] == "first-uno"


def test_the_address_of_something_that_is_gone_is_free_again(s):
    make(s, id="a", name="Lamp")
    make(s, id="b", name="Lamp", model="Big")
    do(s, {"do": "remove", "id": "a", "rev": 1})
    assert paths(s) == {"b": "lamp-2"} and s.at("part", "lamp") is None
    make(s, id="c", name="Lamp")
    assert paths(s) == {"b": "lamp-2", "c": "lamp"}
    do(s, {"do": "restore", "id": "a"})
    assert paths(s) == {"a": "lamp-3", "b": "lamp-2", "c": "lamp"}


def test_a_row_to_buy_has_the_name_of_its_part(s):
    make(s, id="led", name="Red LED")
    for n in "123":
        do(s, {"do": "create", "kind": "buy", "id": f"buy-{n}", "data": {"part": "led", "want": 1, "state": "buy"}})
    assert {i: p for i, p in paths(s).items() if i != "led"} == {"buy-1": "red-led", "buy-2": "red-led-2", "buy-3": "red-led-3"}
    do(s, {"do": "edit", "id": "buy-1", "rev": 1, "set": {"state": "arrived"}})
    assert "buy-1" not in paths(s) and paths(s)["buy-2"] == "red-led-2" and s.at("buy", "red-led") is None
    do(s, {"do": "edit", "id": "led", "rev": 1, "set": {"name": "LED, red"}})
    assert paths(s) == {"led": "led-red", "buy-2": "led-red", "buy-3": "led-red-2"} and s.at("buy", "red-led-2") == ("buy", "led-red")


def test_an_id_leads_to_the_page_too_but_never_to_another_kind(s):
    make(s, id="uno", name="Arduino Uno")
    assert s.at("part", "uno") == ("part", "arduino-uno")
    assert s.at("project", "uno") is None and s.at("part", "nothing") is None


def test_records_from_before_the_addresses_get_one(tmp_path):
    a = Store(tmp_path / "old.db")
    make(a, id="uno", name="Arduino Uno")
    a._db.execute("DROP TABLE addresses")
    a.close()
    b = Store(tmp_path / "old.db")
    assert paths(b) == {"uno": "arduino-uno"} and b.at("part", "arduino-uno") == ("part", "arduino-uno")
    b.close()


def test_the_model_tells_two_parts_with_one_name_apart(s):
    make(s, id="uno", name="Arduino Uno", model="CH340")
    with pytest.raises(Invalid, match="uno has the same name and model.*count of uno"):
        make(s, id="uno-b", name="arduino uno", model="ch340")
    make(s, id="uno-b", name="Arduino Uno", model="ATmega16U2")
    with pytest.raises(Invalid, match="same name and model"):
        do(s, {"do": "edit", "id": "uno-b", "rev": 1, "set": {"model": "CH340"}})
    do(s, {"do": "edit", "id": "uno-b", "rev": 1, "set": {"what": "A board."}})
    make(s, id="lamp", name="Lamp")
    with pytest.raises(Invalid):
        make(s, id="lamp-2", name="Lamp")


def test_an_edit_and_an_undo_never_lead_to_a_part_that_is_gone(s):
    do(s, LAMP, {**LAMP, "id": "lamp2", "data": {**LAMP["data"], "name": "Blue LED"}})
    do(s, {"do": "create", "kind": "buy", "id": "b", "data": {"part": "lamp", "want": 1, "state": "buy"}})
    with pytest.raises(Missing, match="nothing"):
        do(s, edit("b", 1, part="nothing"))
    n = do(s, edit("b", 1, part="lamp2"))
    do(s, {"do": "remove", "id": "lamp", "rev": 1})
    with pytest.raises((Conflict, Missing), match="lamp"):
        do(s, undo(n))
    assert s.all()["buy"][0]["part"] == "lamp2"


def test_a_new_name_cannot_belong_to_another_part(s):
    do(s, LAMP, {**LAMP, "id": "lamp2", "data": {**LAMP["data"], "name": "Blue LED"}})
    with pytest.raises(Invalid, match="same name"):
        do(s, edit("lamp2", 1, name="Red LED"))
    do(s, edit("lamp2", 1, name="Red LED", model="X1"))  # The model tells them apart
    with pytest.raises(Invalid, match="same name"):
        do(s, edit("lamp2", 2, model=""))
    do(s, edit("lamp2", 2, note="Its own name is no problem"))


def test_the_largest_counts(s):
    do(s, LAMP, {"do": "add", "id": "lamp", "more": 99999}, {"do": "add", "id": "lamp", "more": -99999})
    do(s, {"do": "count", "id": "lamp", "was": 0, "now": 99999})
    assert part(s)["owned"] == 99999
    for a in ({"do": "add", "id": "lamp", "more": 100000}, {"do": "add", "id": "lamp", "more": -100000}, {"do": "count", "id": "lamp", "was": 99999, "now": 100000}):
        with pytest.raises(Invalid):
            do(s, a)


def test_the_history_of_one_record_leaves_the_others_out(s):
    do(s, LAMP, {**LAMP, "id": "lamp2", "data": {**LAMP["data"], "name": "Blue LED"}})
    assert [d["id"] for d in s.history("lamp2")[0]["did"]] == ["lamp2"] and len(s.history()[0]["did"]) == 2


def test_part_removal_checks_all_references_and_cleans_arrived_buys(s):
    do(s, LAMP,
       {"do": "create", "kind": "part", "id": "brd", "data": {"name": "Big breadboard", "type": "Boards"}},
       {"do": "create", "kind": "part", "id": "w1", "data": {"name": "Wire", "type": "Wires and sockets"}},
       {"do": "create", "kind": "part", "id": "base", "data": {"name": "Base part", "type": "Boards"}},
       {"do": "create", "kind": "part", "id": "proto", "data": {"name": "Proto part", "type": "Boards"}},
       {"do": "create", "kind": "part", "id": "clone", "data": {"name": "Clone part", "type": "Boards", "fit": {"like": "proto"}}},
       {"do": "create", "kind": "part", "id": "extra", "data": {"name": "Trial part", "type": "Tools"}},
       {"do": "create", "kind": "part", "id": "solo", "data": {"name": "Solo part", "type": "Tools"}})
    proj = {"name": "Demo", "goal": "Goal", "board": "base", "bread": "brd", "stages": [{"name": "First"}], "with": {"a": {"part": "lamp", "legs": {"1": "GND"}}}, "plan": {"wires": [{"k": "w1"}]}, "trial": {"name": "Desk test", "has": {"extra": 1}}}
    do(s, {"do": "create", "kind": "project", "id": "p1", "data": proj})
    for pid in ("brd", "w1", "base", "proto", "extra"):
        with pytest.raises(Conflict, match="uses it"):
            do(s, {"do": "remove", "id": pid, "rev": 1})
    do(s, {"do": "create", "kind": "draft", "id": "draft-1", "data": {"project": "p2", "say": "Try", "actions": [{"do": "create", "id": "p2"}], "show": {**proj, "with": {"a": {"part": "solo", "legs": {"1": "GND"}}}}, "parts": []}})
    with pytest.raises(Conflict, match="draft draft-1 uses it"):
        do(s, {"do": "remove", "id": "solo", "rev": 1})
    do(s, {"do": "remove", "id": "draft-1", "rev": 1},
       {"do": "create", "kind": "buy", "id": "buy-old", "data": {"part": "solo", "want": 1, "state": "arrived"}})
    n = do(s, {"do": "remove", "id": "solo", "rev": 1})
    assert not any(p["id"] == "solo" for p in s.all()["part"]) and not any(b["id"] == "buy-old" for b in s.all()["buy"])
    do(s, undo(n))
    assert any(p["id"] == "solo" for p in s.all()["part"]) and any(b["id"] == "buy-old" for b in s.all()["buy"])


def test_store_cache_tracks_edits_dry_runs_removals_and_replace(s, tmp_path):
    do(s, LAMP)
    assert s.all()["part"][0]["name"] == "Red LED" and s.at("part", "red-led") == ("part", "red-led")
    after, _ = s.dry("owner", "Try rename", [{"do": "edit", "id": "lamp", "rev": 1, "set": {"name": "Green LED"}}])
    assert after["part"][0]["name"] == "Green LED"
    assert s.all()["part"][0]["name"] == "Red LED" and s.at("part", "red-led") == ("part", "red-led")
    do(s, {"do": "edit", "id": "lamp", "rev": 1, "set": {"name": "Blue LED"}})
    assert s.all()["part"][0]["name"] == "Blue LED" and s.at("part", "red-led") == ("part", "blue-led")
    other = Store(tmp_path / "other.db")
    do(other, {**LAMP, "data": {**LAMP["data"], "name": "Restored LED"}})
    snap = tmp_path / "snap.db"
    other.copy(snap)
    other.close()
    s.replace(snap)
    assert s.all()["part"][0]["name"] == "Restored LED" and s.at("part", "restored-led") == ("part", "restored-led")
    do(s, {"do": "remove", "id": "lamp", "rev": 1})
    assert s.all()["part"] == [] and s.at("part", "restored-led") is None


def test_project_with_allows_large_part_lists_up_to_24000_chars():
    big = {f"p{i}": {"part": "r220", "name": f"Resistor {i}", "legs": {"1": f"N{i}", "2": "GND"}, "why": {"1": "x" * 250}} for i in range(40)}
    assert len(json.dumps(big)) > 12000
    proj = {"name": "Big", "goal": "Many parts.", "board": "uno", "stages": [{"name": "First"}], "with": big}
    assert len(check("project", proj)["with"]) == 40
    too_big = {**big, "extra": {"part": "r220", "why": {"1": "x" * 15000}}}
    with pytest.raises(Invalid, match="24000"):
        check("project", {**proj, "with": too_big})
