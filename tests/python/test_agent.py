"""The agent's side: the protocol, the six tools, and what Pinbin refuses."""

import base64
import copy
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from pinbin.engine import Engine, TimedOut, Trouble
from pinbin.kinds import EXAMPLES, KINDS
from pinbin.mcp import INSTRUCTIONS, TOOLS, TOPICS
from pinbin.server import create_app
from pinbin.share import shown
from pinbin.store import Store
from tests.sample import fill


@pytest.fixture(scope="module")
def ready(tmp_path_factory):
    """The sample workshop with its projects, once. Each test gets a copy."""
    d = tmp_path_factory.mktemp("sample")
    fill(d, True)
    s = Store(d / "pinbin.db")  # Close the log of the database, so that one file holds everything
    s._db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    s.close()
    return (d / "pinbin.db").read_bytes()


@pytest.fixture
def web(tmp_path, monkeypatch, ready):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    (tmp_path / "pinbin.db").write_bytes(ready)
    with TestClient(create_app(tmp_path, "", ""), base_url="http://localhost") as c:
        yield c


def ask(c, method, params=None, **more):
    return c.post("/mcp", json={"jsonrpc": "2.0", "id": 7, "method": method, **({"params": params} if params is not None else {}), **more})


def use(c, tool, **args):
    r = ask(c, "tools/call", {"name": tool, "arguments": args}).json()["result"]
    return r["content"][0]["text"], r["isError"]


def good(c, tool, **args):
    text, bad = use(c, tool, **args)
    assert not bad, text
    return text


REF = iter(range(10**6))


def change(c, *actions, ref=None, **more):
    return use(c, "change", ref=ref or f"agent-ref-{next(REF)}", message="Test", actions=list(actions), **more)


def now(c, kind, id):
    return next(r for r in c.get("/api/workshop").json()[kind] if r["id"] == id)


def test_the_protocol(web):
    for asked, got in (("2025-06-18", "2025-06-18"), ("2025-03-26", "2025-03-26"), ("1999-01-01", "2025-11-25"), (None, "2025-11-25")):
        r = ask(web, "initialize", {"protocolVersion": asked, "capabilities": {}, "clientInfo": {"name": "t", "version": "1"}}).json()
        assert r["id"] == 7 and r["result"]["protocolVersion"] == got and "tools" in r["result"]["capabilities"] and 'guide("safety")' in r["result"]["instructions"]
    assert ask(web, "ping").json() == {"jsonrpc": "2.0", "id": 7, "result": {}}
    listed = ask(web, "tools/list").json()["result"]["tools"]
    assert [t["name"] for t in listed] == ["guide", "look", "read", "feasibility", "change", "history"]
    assert [t["name"] for t in listed if not t["annotations"]["readOnlyHint"]] == ["change"]
    r = web.post("/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"})
    assert r.status_code == 202 and r.content == b""
    assert web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "result": {}}).status_code == 202
    assert ask(web, "resources/list").json()["error"]["code"] == -32601
    assert ask(web, "tools/call", {"name": "drop"}).json()["error"]["code"] == -32602
    assert ask(web, "tools/call", ["x"]).json()["error"]["code"] == -32602
    for raw, code in ((b"{", -32700), (b'"' + b"x" * 1_000_001 + b'"', -32700), (b"[]", -32600), (b'{"id":1,"method":"ping"}', -32600), (b'{"jsonrpc":"2.0","id":1,"method":5}', -32600)):
        r = web.post("/mcp", content=raw)
        assert r.status_code == 400 and r.json()["error"]["code"] == code
    assert web.get("/mcp").status_code == web.delete("/mcp").status_code == 405
    assert web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"}, headers={"origin": "https://bad.example"}).status_code == 403


def test_wrong_arguments_get_a_plain_answer(web):
    for tool, args, says in (("guide", {}, "topic is missing"), ("guide", {"topic": "../store"}, "must be one of"), ("look", {"all": 1}, "not a field"), ("look", {"find": 5}, "must be"),
                             ("read", {"ids": []}, "from 1 to 10"), ("read", {"ids": [5]}, "must hold text"), ("read", {"ids": ["none"]}, "Use look"), ("history", {"limit": 51}, "from 1 to 50"),
                             ("history", {"limit": True}, "must be"), ("change", {"ref": "12345678", "message": "m", "actions": [{"do": "add"}]}, "add needs"), ("change", {"ref": "12345678", "message": "m", "actions": [5]}, "do must be")):
        text, bad = use(web, tool, **args)
        assert bad and says in text, (tool, args, text)
    assert ask(web, "tools/call", {"name": "look", "arguments": [1]}).json()["result"]["isError"]


def test_the_guides(web):
    assert next(t for t in TOOLS if t["name"] == "guide")["inputSchema"]["properties"]["topic"]["enum"] == list(TOPICS)
    for t in TOPICS:
        text = good(web, "guide", topic=t)
        assert text.startswith("# ") and "{TYPES}" not in text and "{EXAMPLE}" not in text and "{STATES}" not in text
    text = good(web, "guide", topic="part")  # The person must hear early that a photo is not good enough
    assert "look at them first, before any other work" in text and "Say which photo you need again" in text and "Never guess" in text and "85.6 × 54 mm" in text
    assert "ask for that photo again" in INSTRUCTIONS


def test_the_agent_hears_the_same_state_as_the_person(web):
    def state(n, **data):
        good(web, "change", ref=f"state-{n:04}", message="A build", actions=[{"do": "create", "kind": "build", "id": f"b{n}", "data": {"project": "night", **data}}])
        return next(x for x in good(web, "look", kind="project").splitlines() if x.startswith("night")).split(" | ")[2]
    assert state(1, state="building", done=[]) == "not started"
    assert state(2, state="apart", done=["unplug-everything"]) == "taken apart"
    assert state(3, state="building", done=[]) == "taken apart"  # A new build without a done step
    assert state(4, state="building", done=["unplug-everything"]) == "in progress"
    assert state(5, state="built", done=[]) == "built"


def test_look_and_read(web):
    everything = good(web, "look")
    for x in ("PARTS", "TO BUY", "PROJECTS", "ledr | Red LED, 5 mm | Lights and sound | 5 | Drawer 2", "ledy | Yellow LED, 5 mm | Lights and sound | Not counted | Drawer 2 | on the To Buy list: ordered",
              "sensor-a | Air sensor | Sensors | 0 | details not checked", "night | Night light | not started", "meter |"):
        assert x in everything, x
    red = good(web, "look", find="red led")
    assert "ledr" in red and "ledy" not in red.split("TO BUY")[0] and "PROJECTS" not in red
    assert "TO BUY" not in good(web, "look", kind="project") and "Nothing in the workshop" in good(web, "look", find="submarine")
    text = good(web, "read", ids=["ledy", "buy-1", "night", "meter"])
    assert '"rev": 1' in text and "Used in: Night light (night)" in text and "1. [ ] Unplug everything (unplug-everything)" in text and "## Pins that Pinbin chose" in text and "# Test meter (meter)" in text
    assert '"plan"' not in text and "void setup()" in text


def test_a_change_is_the_agents_and_can_be_undone(web):
    text, bad = change(web, {"do": "add", "id": "ledr", "more": 2}, ref="agent-same-1")
    assert not bad and "Saved as change" in text and now(web, "part", "ledr")["owned"] == 7
    assert "saved before" in change(web, {"do": "add", "id": "ledr", "more": 2}, ref="agent-same-1")[0] and now(web, "part", "ledr")["owned"] == 7
    last = json.loads(good(web, "history", id="ledr", limit=1))
    assert last["actor"] == "agent" and last["did"][0] | {} == {"id": "ledr", "kind": "part", "do": "count", "was": 5, "now": 7}
    assert not change(web, {"do": "undo", "change": last["id"]})[1] and now(web, "part", "ledr")["owned"] == 5
    text, bad = change(web, {"do": "edit", "id": "ledr", "rev": 9, "set": {"note": "x"}})
    assert bad and "rev must be" in text


def test_try_saves_nothing_and_hard_words_get_a_hint(web):
    before = web.get("/api/workshop").json()
    text, bad = change(web, {"do": "create", "kind": "part", "id": "pot", "data": {"name": "Dial", "type": "Buttons and knobs", "what": "Its resistance changes the current."}}, **{"try": True})
    assert not bad and "Nothing is saved" in text and "- pot: create part" in text and "“resistance”" in text
    assert web.get("/api/workshop").json() == before


def test_a_small_edit_keeps_the_layout(web):
    plan = now(web, "project", "night")["plan"]
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A small light for the night."}})
    assert not bad and "28 steps. The layout stays" in text
    r = now(web, "project", "night")
    assert r["plan"] == plan and r["rev"] == 2
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 2, "set": {"plan": {}}})
    assert bad and "Leave plan out" in text


NIGHT = {k: v for k, v in EXAMPLES["night"].items() if k != "plan"}


def test_only_pinbin_makes_a_layout(web):
    text, bad = change(web, {"do": "create", "kind": "project", "id": "night2", "data": {**EXAMPLES["night"], "name": "Another night light"}})
    assert bad and "Leave plan out" in text
R470 = {"do": "create", "kind": "part", "id": "r470", "data": {"name": "Resistor, 470 Ω", "type": "Small parts", "fit": {"ohm": 470}}}


def test_a_new_project_with_a_new_part(web):
    """The whole way: try, save the same without a second search, and the page has it."""
    data = copy.deepcopy(NIGHT)
    data["name"], data["with"]["r220"]["part"], data["with"]["r220"]["name"] = "Dim light", "r470", "470 Ω resistor"
    make = [R470, {"do": "create", "kind": "project", "id": "dim", "data": data}]
    text, bad = change(web, *make, **{"try": True})
    assert not bad, text
    assert "Layout: a new one" in text and "With 470 Ω, about 6 mA goes through the LED" in text and "yellow, violet, black, black, brown" in text
    assert "dim" not in good(web, "look", kind="project")
    known = web.app.state.work.engine._known
    n = len(known)
    text, bad = change(web, *make)
    assert not bad and "Pinbin made a new layout" in text and len(known) == n
    r = now(web, "project", "dim")
    assert r["plan"]["wires"] and r["plan"]["place"].keys() == data["with"].keys()
    # One undo takes back all of it, also the layout that Pinbin added
    last = json.loads(good(web, "history", limit=1))
    assert not change(web, {"do": "undo", "change": last["id"]})[1]
    assert [p["id"] for p in web.get("/api/workshop").json()["project"]] == ["night", "timer", "meter"]


def test_the_picture_always_matches_the_desk(web):
    data, night = copy.deepcopy(NIGHT["with"]), now(web, "project", "night")
    steps = [line.split("(")[1].split(")")[0] for line in good(web, "read", ids=["night"]).splitlines() if line[:1].isdigit() and "] " in line and "Cover the sensor" in line]
    assert steps == ["cover-the-sensor"]
    build = {"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "building", "done": ["unplug-everything", *steps]}}
    assert not change(web, build)[1]
    data["btn"]["legs"] = {"q": "BUTTON", "r": "GND"}  # The same wires no longer fit
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"with": data}})
    assert bad and "needs another layout" in text and "Ask the person" in text
    stages = copy.deepcopy(NIGHT["stages"])
    stages[0]["try"][0]["t"] = "Cover it"
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"stages": stages}})
    assert bad and "cover-the-sensor" in text
    assert now(web, "project", "night") == night
    # A step that nobody did yet can change
    stages = copy.deepcopy(NIGHT["stages"])
    stages[0]["try"][1]["t"] = "Choose the moment"
    assert not change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"stages": stages}})[1]
    # A finished build does not need its old words, but it still needs its layout
    assert not change(web, {"do": "edit", "id": "build-night-1", "rev": 1, "set": {"state": "built"}}, )[1]
    stages[0]["try"][0]["t"] = "Cover it"
    assert not change(web, {"do": "edit", "id": "night", "rev": 2, "set": {"stages": stages}})[1]
    assert change(web, {"do": "edit", "id": "night", "rev": 3, "set": {"with": data}})[1]


def test_a_finished_build_without_marks_keeps_its_layout(web):
    data = copy.deepcopy(NIGHT["with"])
    data["btn"]["legs"] = {"q": "BUTTON", "r": "GND"}
    assert not change(web, {"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "built"}})[1]
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"with": data}})
    assert bad and "needs another layout" in text


def test_a_part_that_a_project_uses(web):
    """A new number in a part record goes through the checks of each project that uses it."""
    text, bad = change(web, {"do": "edit", "id": "ledy", "rev": 1, "set": {"fit": {"ohm": 5}}})
    assert bad and "Night light: with.led: it has no leg plus. Its legs: 1, 2" in text
    text, bad = change(web, {"do": "create", "kind": "part", "id": "odd", "data": {"name": "Odd", "type": "Sensors", "fit": {"legs": []}}})
    assert bad and "legs must be a list" in text
    text, bad = change(web, {"do": "edit", "id": "ledy", "rev": 1, "set": {"place": "Drawer 3"}})
    assert not bad and "layout" not in text


def test_a_project_on_a_board_for_solder(web):
    """Its words keep its layout, a new board is planned, and a build on the desk blocks re-layout."""
    r = now(web, "project", "meter")
    text, bad = change(web, {"do": "edit", "id": "meter", "rev": 1, "set": {"goal": "It shows the heat of a room."}})
    assert not bad and "meter" in text and now(web, "project", "meter") == {**r, "rev": 2, "goal": "It shows the heat of a room."}
    # Creating a brand-new soldered project plans its layout and passes checks
    small = {
        "name": "Small filter", "goal": "A small filter.", "board": "pcb-a",
        "with": {
            "res": {"part": "r100000", "legs": {"1": "IN", "2": "OUT"}},
            "cap": {"part": "c104", "legs": {"1": "OUT", "2": "GND"}},
            "plug": {"part": "socket-a", "edge": "left", "legs": {"plus": "IN", "minus": "GND"}},
        },
        "nets": {"IN": {"job": "power"}},
        "solder": [{"on": ["res"], "t": "Place resistor"}, {"on": ["cap"], "t": "Place capacitor"}, {"on": ["plug"], "t": "Place socket"}],
        "stages": [{"name": "Look", "try": [{"t": "Look at it", "b": "Check the back.", "side": "back"}]}],
    }
    text, bad = change(web, {"do": "create", "kind": "project", "id": "mini", "data": small})
    assert not bad and "mini" in text and "new layout" in text
    saved = now(web, "project", "mini")
    assert saved["plan"]["place"]["plug"]["x"] <= 2 and len(saved["plan"]["wires"]["all"]) == 3
    swapped = copy.deepcopy(small["with"])
    swapped["cap"]["legs"] = {"1": "GND", "2": "OUT"}
    edit = {"do": "edit", "id": "mini", "rev": saved["rev"], "set": {"with": swapped}}
    for options in ({"try": True}, {"draft": True}, {}):
        text, bad = change(web, edit, **options)
        assert not bad and "parts stay in place" in text and "cap.1" in text and "cap.2" in text, text
        assert "new layout" not in text
    current = now(web, "project", "mini")
    assert current["plan"]["place"] == saved["plan"]["place"]
    swapped["plug"]["edge"] = "right"
    text, bad = change(web, {**edit, "rev": current["rev"]})
    assert not bad and "(plug)" in text and "side, row or column" in text, text
    assert "(res)" not in text and "(cap)" not in text
    # While a build is in progress on the desk, a change that needs another layout is refused
    text, bad = change(web, {"do": "create", "kind": "build", "id": "build-meter", "data": {"project": "meter", "state": "building", "done": ["hold-the-board-upright"]}})
    assert not bad
    parts = copy.deepcopy(r["with"])
    parts["main"]["legs"]["P8"], parts["main"]["legs"]["P9"] = "TURN_B", "TURN_A"
    text, bad = change(web, {"do": "edit", "id": "meter", "rev": 2, "set": {"with": parts}})
    assert bad and "needs another layout" in text and now(web, "project", "meter")["rev"] == 2
    for id in ("pcb-a", "wire-a", "switch-a"):  # The board, the wire, and a part of it
        text, bad = change(web, {"do": "remove", "id": id, "rev": 1})
        assert bad and "Test meter" in text and "uses it" in text, id
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"code": ""}})
    assert bad and "setup and loop" in text


def test_the_page_uses_the_same_rules(web):
    r = web.post("/api/changes", json={"ref": "page-ref-01", "message": "Test", "actions": [{"do": "edit", "id": "night", "rev": 1, "set": {"board": "nano"}}]})
    assert r.status_code == 422 and "board must be a main board that the parts know: uno" in r.json()["detail"]
    r = web.post("/api/changes", json={"ref": "page-ref-02", "message": "Test", "actions": [{"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Light."}}]})
    assert r.status_code == 200 and set(r.json()) == {"change", "again", "workshop"}


def test_a_second_edit_in_one_change_cannot_skip_project_checks(web):
    # Editing a project's board followed by archiving it in the same change must still run project checks
    text, bad = change(web,
                       {"do": "edit", "id": "night", "rev": 1, "set": {"board": "nano"}},
                       {"do": "edit", "id": "night", "rev": 2, "set": {"archived": True}})
    assert bad and "board must be a main board" in text and now(web, "project", "night")["rev"] == 1
    # Editing a part's fit followed by its note in the same change must still recheck projects that use it
    text, bad = change(web,
                       {"do": "edit", "id": "r220", "rev": 1, "set": {"fit": {"ohm": 10}}},
                       {"do": "edit", "id": "r220", "rev": 2, "set": {"note": "Checked."}})
    assert bad and "Night light: Stop" in text and now(web, "part", "r220")["rev"] == 1


def test_when_the_engine_does_not_answer(web, tmp_path, capsys):
    work, act = web.app.state.work, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Light."}}
    slow, broken = tmp_path / "slow", tmp_path / "broken"
    slow.write_text("#!/bin/sh\nexec sleep 5\n")
    broken.write_text("#!/bin/sh\necho the reason >&2\nexit 3\n")
    for f in (slow, broken):
        f.chmod(0o755)
    for engine, says in ((Engine(str(tmp_path / "none")), "does not start"), (Engine(str(slow), .2), "too long"), (Engine(str(broken)), "stopped with an error")):
        work.engine = engine
        text, bad = change(web, act)
        assert bad and says in text
    assert "the reason" in capsys.readouterr().out and now(web, "project", "night")["rev"] == 1
    assert web.post("/api/changes", json={"ref": "page-ref-01", "message": "Test", "actions": [act]}).status_code == 503
    assert not change(web, {"do": "add", "id": "ledr", "more": 1})[1]  # Everything else still works

    def oops(job):
        raise KeyError("inside")
    work.engine = type("E", (), {"ask": staticmethod(oops)})()
    text, bad = change(web, act)
    assert bad and "made a mistake" in text and "inside" not in text


def test_the_engine_remembers_only_a_few_answers(monkeypatch):
    # Holds more than 8 answers, separates pictures from checks, and bounds by bytes
    e, runs = Engine(max_items=12, max_bytes=200, picture_items=2, picture_bytes=200), []
    monkeypatch.setattr(e, "_run", lambda raw: runs.append(raw) or (b'"' + b"x" * 20 + b'"'))
    for i in range(10):
        e.ask({"do": "check", "n": i})
    assert len(runs) == 10 and len(e._known) == 9  # 9 * 22 = 198 <= 200; 10th evicted 1st by byte limit
    # Pictures do not evict check answers
    for i in range(3):
        e.ask({"do": "picture", "n": i})
    assert len(e._pictures) == 2 and len(e._known) == 9
    # Cached check hits without calling _run again
    before = len(runs)
    e.ask({"do": "check", "n": 9})
    assert len(runs) == before
    # Oversized single answer is not cached and does not exceed byte limit
    monkeypatch.setattr(e, "_run", lambda raw: runs.append(raw) or (b'"' + b"y" * 250 + b'"'))
    assert len(e.ask({"do": "check", "big": 1})) == 250
    assert sum(len(v) for v in e._known.values()) <= 200
    assert issubclass(Trouble, Exception) and issubclass(TimedOut, Trouble)


def dim(**more):
    data = copy.deepcopy(NIGHT)
    data["name"], data["with"]["r220"]["part"], data["with"]["r220"]["name"] = "Dim light", "r470", "470 Ω resistor"
    return {"do": "create", "kind": "project", "id": "dim", "data": {**data, **more}}


def test_a_draft_waits_and_then_becomes_a_project(web):
    before = web.get("/api/workshop").json()
    want = {"do": "create", "kind": "buy", "id": "buy-r470", "data": {"part": "r470", "want": 5, "state": "buy"}}
    care = {"do": "edit", "id": "ledr", "rev": 1, "set": {"care": "A new advice."}}
    text, bad = change(web, R470, dim(), want, care, ref="draft-ref-1", draft=True)
    assert not bad, text
    id = f"draft-{before['version'] + 1}"
    assert "http://localhost/drafts/dim-light\n" in text and "# Dim light" in text and "State: Draft" in text and "With 470 Ω" in text
    now1 = web.get("/api/workshop").json()
    assert {k: now1[k] for k in ("part", "buy", "project", "build")} == {k: before[k] for k in ("part", "buy", "project", "build")}  # Nothing else moved
    d = now1["draft"][0]
    assert d["id"] == id and d["project"] == "dim" and d["show"]["plan"]["wires"] and {p["id"] for p in d["parts"]} == {"r470", "ledr"}
    # The same request again makes no second draft
    text, bad = change(web, R470, dim(), want, care, ref="draft-ref-1", draft=True)
    assert not bad and id in text and len(web.get("/api/workshop").json()["draft"]) == 1
    assert id in good(web, "look") and "# Dim light" in good(web, "read", ids=[id]) and "dim |" not in good(web, "look", kind="project")
    # A better version takes the place of the old one, and its layout stays
    text, bad = change(web, R470, dim(goal="A softer light."), want, care, draft=True)
    d2 = web.get("/api/workshop").json()["draft"]
    assert not bad and len(d2) == 1 and d2[0]["id"] == id and d2[0]["rev"] == 2 and d2[0]["show"]["goal"] == "A softer light." and d2[0]["show"]["plan"] == d["show"]["plan"]
    # The person can keep only what they saw
    page = {"ref": "page-keep-1", "message": "Kept", "actions": [{"do": "keep", "id": id, "rev": 1}]}
    r = web.post("/api/changes", json=page)
    assert r.status_code == 409 and "Look at it again" in r.json()["detail"]
    page["actions"][0]["rev"], page["ref"] = 2, "page-keep-2"
    r = web.post("/api/changes", json=page).json()
    w = r["workshop"]
    p = next(p for p in w["project"] if p["id"] == "dim")
    assert w["draft"] == [] and p["plan"] == d["show"]["plan"] and p["goal"] == "A softer light."
    assert next(p for p in w["part"] if p["id"] == "r470")["fit"] == {"ohm": 470} and next(p for p in w["part"] if p["id"] == "ledr")["care"] == "A new advice." and any(b["id"] == "buy-r470" for b in w["buy"])
    assert web.post("/api/changes", json=page).json()["again"] is True
    assert json.loads(good(web, "history", id="dim", limit=1))["actor"] == "owner"
    # Undo gives back the draft and takes away the rest
    assert not change(web, {"do": "undo", "change": r["change"]})[1]
    w = web.get("/api/workshop").json()
    assert [d["id"] for d in w["draft"]] == [id] and all(p["id"] != "dim" for p in w["project"]) and all(p["id"] != "r470" for p in w["part"])
    # The person can keep it after all, with the same ids
    r = web.post("/api/changes", json={"ref": "page-keep-3", "message": "Kept", "actions": [{"do": "keep", "id": id, "rev": w["draft"][0]["rev"]}]}).json()
    assert r["workshop"]["draft"] == [] and any(p["id"] == "dim" for p in r["workshop"]["project"]) and next(p for p in r["workshop"]["part"] if p["id"] == "r470")["owned"] == 0
    assert not change(web, {"do": "undo", "change": r["change"]})[1]
    w = web.get("/api/workshop").json()
    assert [d["id"] for d in w["draft"]] == [id] and all(p["id"] != "dim" for p in w["project"])
    # And it can be deleted
    assert not change(web, {"do": "remove", "id": id, "rev": w["draft"][0]["rev"]})[1] and web.get("/api/workshop").json()["draft"] == []
    assert change(web, {"do": "keep", "id": id, "rev": 4})[0] == f"{id} is not a draft, and no new model waits for it"


def test_a_draft_of_a_change(web):
    edit = {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A light."}}
    text, bad = change(web, edit, draft=True)
    assert not bad, text
    d = web.get("/api/workshop").json()["draft"][0]
    assert d["show"]["goal"] == "A light." and d["show"]["plan"] == now(web, "project", "night")["plan"] and now(web, "project", "night")["goal"] != "A light."
    assert not change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Something newer."}})[1]
    text, bad = change(web, {"do": "keep", "id": d["id"], "rev": 1})
    assert bad and "in the meantime: goal" in text and now(web, "project", "night")["goal"] == "Something newer."


def test_a_draft_never_moves_what_is_on_the_desk(web):
    """The person starts to build after the draft was made. Then its other layout can no longer be kept."""
    plan = copy.deepcopy(now(web, "project", "night")["plan"])
    assert not change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A light."}}, draft=True)[1]
    store = web.app.state.store
    d = store.all()["draft"][0]
    plan["score"] = 1  # Another layout, without a long search
    store.apply("other-layout", "agent", "Test", [{"do": "edit", "id": d["id"], "rev": 1, "set": {"show": {**d["show"], "plan": plan}}}])
    assert not change(web, {"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "built"}})[1]
    text, bad = change(web, {"do": "keep", "id": d["id"], "rev": 2})
    assert bad and "needs another layout" in text


def test_what_cannot_be_a_draft(web):
    ok = {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A light."}}
    for actions, says in (([{"do": "add", "id": "ledr", "more": 1}], "only create or edit"), ([ok, {"do": "remove", "id": "ledr", "rev": 1}], "only create or edit"), ([R470], "exactly one project"),
                          ([ok, {"do": "edit", "id": "timer", "rev": 1, "set": {"goal": "x"}}], "exactly one project"), ([{**ok, "id": 5}], "exactly one project"), ([5], "only create or edit"),
                          ([{"do": "keep", "id": "draft-9", "rev": 1}], "keep as the only action"), ([{**ok, "set": {"board": "nano"}}], "board must be a main board"), ([{**ok, "set": {"plan": {}}}], "Leave plan out")):
        text, bad = change(web, *actions, draft=True)
        assert bad and says in text, (actions, text)
    assert "not both" in change(web, ok, **{"draft": True, "try": True})[0]
    for a in ({"do": "create", "kind": "draft", "id": "x", "data": {}}, {"do": "edit", "id": "draft-9", "rev": 1, "set": {}}, {"do": "create", "kind": "part", "id": "draft-9", "data": {"name": "x", "type": "Tools"}}):
        for more in ({}, {"draft": True}, {"try": True}):
            assert "Pinbin writes drafts itself" in change(web, a, **more)[0]
    assert "keep needs" in change(web, {"do": "keep", "id": "draft-9"})[0]
    assert web.get("/api/workshop").json()["draft"] == []


def night_on_the_desk(web, state="building"):
    web.app.state.store.apply(f"desk-ref-{next(REF)}", "owner", "Started", [{"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": state, "done": ["unplug-everything"]}}])


def test_the_person_starts_to_build_while_pinbin_plans(web, monkeypatch):
    """A search takes many seconds. A step that the person marks in this time must count: the new layout would not match the desk."""
    work, before = web.app.state.work, now(web, "project", "night")
    real, asked = work.engine.ask, []

    def ask(job):
        asked.append(job["stay"])
        said = real(job)
        if len(asked) == 1:  # The planner found another layout, and at this moment the person marks a step
            said["projects"]["night"]["plan"] = {**before["plan"], "score": 1}
            night_on_the_desk(web)
        return said
    monkeypatch.setattr(work.engine, "ask", ask)
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A small light."}})
    after = now(web, "project", "night")
    assert not bad and "The layout stays" in text and asked == [[], ["night"]]
    assert after["plan"] == before["plan"] and after["goal"] == "A small light."


def test_an_undo_never_moves_what_is_on_the_desk(web):
    store, night = web.app.state.store, now(web, "project", "night")
    n = store.apply("other-layout", "agent", "Test", [{"do": "edit", "id": "night", "rev": 1, "set": {"plan": {**night["plan"], "score": 1}}}])["change"]
    night_on_the_desk(web)
    text, bad = change(web, {"do": "undo", "change": n})
    assert bad and "needs another layout" in text and now(web, "project", "night")["plan"]["score"] == 1


def test_a_part_never_changes_the_title_of_a_done_step(web):
    """The title of a step can come from a part record. Then a change of the part would lose the mark."""
    part = {"do": "create", "kind": "part", "id": "sensor2", "data": {"name": "Light sensor, big", "type": "Sensors", "fit": {"like": "ldr", "test": {
        "t": "Test the big sensor", "legs": ["1", "2"], "b": "Touch both wires with the meter.", "res": [["Keeps beeping", "ok", "It works."]]}}}}
    data = copy.deepcopy(NIGHT)
    next(o for o in data["with"].values() if o["part"] == "ldr")["part"] = "sensor2"
    text, bad = change(web, part, {"do": "edit", "id": "night", "rev": 1, "set": {"with": data["with"]}})
    assert not bad and "The layout stays" in text, text
    assert "test-the-big-sensor" in good(web, "read", ids=["night"])
    web.app.state.store.apply("desk-ref-title", "owner", "Started", [{"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "building", "done": ["test-the-big-sensor"]}}])
    fit = copy.deepcopy(part["data"]["fit"])
    fit["test"]["t"] = "Look at the sensor"
    text, bad = change(web, {"do": "edit", "id": "sensor2", "rev": 1, "set": {"fit": fit}})
    assert bad and "test-the-big-sensor" in text


def test_a_part_and_its_legs_in_two_actions(web):
    """The checks of a new part cannot be passed by with a second action."""
    text, bad = change(web, {"do": "create", "kind": "part", "id": "odd", "data": {"name": "Odd", "type": "Sensors"}}, {"do": "edit", "id": "odd", "rev": 1, "set": {"fit": {"legs": []}}})
    assert bad and "legs must be a list" in text


def test_the_answer_to_a_draft_got_lost(web, monkeypatch):
    """The agent sends it again. In the meantime, the person deleted the draft."""
    edit = {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A light."}}
    assert not change(web, edit, ref="draft-lost-1", draft=True)[1]
    d = web.get("/api/workshop").json()["draft"][0]
    assert not change(web, {"do": "remove", "id": d["id"], "rev": 1})[1]
    text, bad = change(web, edit, ref="draft-lost-1", draft=True)
    assert not bad and "saved before" in text and "made a mistake" not in text


def test_a_project_that_is_taken_apart_is_not_on_the_desk(web):
    store, night = web.app.state.store, now(web, "project", "night")
    n = store.apply("other-layout", "agent", "Test", [{"do": "edit", "id": "night", "rev": 1, "set": {"plan": {**night["plan"], "score": 1}}}])["change"]
    night_on_the_desk(web, "apart")
    text, bad = change(web, {"do": "undo", "change": n})
    assert not bad and now(web, "project", "night")["plan"] == night["plan"], text


def test_only_the_build_of_the_same_project_counts(web):
    part = {"do": "create", "kind": "part", "id": "sensor2", "data": {"name": "Light sensor, big", "type": "Sensors", "fit": {"like": "ldr", "test": {
        "t": "Test the big sensor", "legs": ["1", "2"], "b": "Touch both wires with the meter.", "res": [["Keeps beeping", "ok", "It works."]]}}}}
    data = copy.deepcopy(NIGHT)
    next(o for o in data["with"].values() if o["part"] == "ldr")["part"] = "sensor2"
    assert not change(web, part, {"do": "edit", "id": "night", "rev": 1, "set": {"with": data["with"]}})[1]

    def title(rev, t):
        fit = copy.deepcopy(part["data"]["fit"])
        fit["test"]["t"] = t
        return change(web, {"do": "edit", "id": "sensor2", "rev": rev, "set": {"fit": fit}})

    def build(id, project, step):
        web.app.state.store.apply(f"desk-{id}", "owner", "Started", [{"do": "create", "kind": "build", "id": id, "data": {"project": project, "state": "building", "done": [step]}}])
    build("build-timer-1", "timer", "test-the-big-sensor")
    assert not title(1, "Look at the sensor")[1]  # The timer has nothing to do with it
    build("build-night-1", "night", "look-at-the-sensor")
    text, bad = title(2, "Test it")
    assert bad and "look-at-the-sensor" in text  # Also when the build of another project stands before it


def test_a_draft_whose_layout_is_no_longer_right_cannot_be_kept(web, monkeypatch):
    assert not change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "A light."}}, draft=True)[1]
    d, work = web.get("/api/workshop").json()["draft"][0], web.app.state.work
    real = work.engine.ask

    def ask(job):
        said = real(job)
        said["projects"]["night"]["plan"] = {**d["show"]["plan"], "score": 1}  # The planner had to look for another one
        return said
    monkeypatch.setattr(work.engine, "ask", ask)
    text, bad = change(web, {"do": "keep", "id": d["id"], "rev": 1})
    assert bad and "new draft" in text and now(web, "project", "night")["rev"] == 1


def test_look_finds_what_is_missing(web):
    def ids(what):
        return [r.split(" | ")[0] for r in good(web, "look", missing=what).splitlines()[3:]]
    assert ids("not-checked") == ["Nothing"]  # Nobody owns the air sensor yet
    send = {"do": "count", "id": "sensor-a", "was": 0, "now": 2}
    assert not change(web, send)[1] and ids("not-checked") == ["sensor-a"]
    photo, place = ids("no-photo"), ids("no-place")
    assert "uno" not in photo and "uno" in place and "lcd" in photo and "lcd" not in place
    assert "ledy" in photo and "ledy" not in place  # Owned, but not counted
    assert "pcb-a" not in photo + place  # Not here yet
    assert "TO BUY" not in good(web, "look", missing="no-photo") and "must be one of" in use(web, "look", missing="price")[0]


def test_a_repeated_draft_gives_its_own_link_and_not_the_newest_one(web):
    def goal(project, ref):
        return change(web, {"do": "edit", "id": project, "rev": 1, "set": {"goal": "A test."}}, ref=ref, draft=True)
    first, second = goal("night", "draft-one-1")[0], goal("timer", "draft-two-1")[0]
    again, bad = goal("night", "draft-one-1")
    assert not bad and again.splitlines()[0] == first.splitlines()[0] != second.splitlines()[0]


def test_the_archive_never_asks_the_planner(web, monkeypatch):
    """A project that is on the desk, or one with a mistake that Pinbin knows only since today, must go in and out of the archive."""
    night_on_the_desk(web)
    plan = now(web, "project", "night")["plan"]
    real = web.app.state.work.engine.ask

    def ask(job):
        assert job["do"] != "check", "nothing on the desk changes"
        return real(job)
    monkeypatch.setattr(web.app.state.work.engine, "ask", ask)
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"archived": True}})
    assert not bad and now(web, "project", "night")["archived"] is True and now(web, "project", "night")["plan"] == plan
    assert "in progress, archived |" in use(web, "look", kind="project")[0]
    assert "It is in the archive." in use(web, "read", ids=["night"])[0]
    n = web.get("/api/history?record=night").json()[0]["id"]
    assert not change(web, {"do": "undo", "change": n})[1] and "archived" not in now(web, "project", "night")
    assert "archived" not in use(web, "look", kind="project")[0]


def test_a_count_and_a_note_never_ask_the_planner(web, monkeypatch):
    jobs, real = [], web.app.state.work.engine.ask
    monkeypatch.setattr(web.app.state.work.engine, "ask", lambda job: jobs.append(job["do"]) or real(job))
    assert not change(web, {"do": "count", "id": "ldr", "was": now(web, "part", "ldr")["owned"], "now": 1}, {"do": "edit", "id": "ldr", "rev": now(web, "part", "ldr")["rev"], "set": {"note": "One is lost."}})[1]
    assert now(web, "part", "ldr")["owned"] == 1 and "check" not in jobs


def test_a_change_of_the_plan_still_asks_the_planner(web, monkeypatch):
    jobs, real = [], web.app.state.work.engine.ask
    monkeypatch.setattr(web.app.state.work.engine, "ask", lambda job: jobs.append(job["do"]) or real(job))
    assert not change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"archived": True, "goal": "A small light."}})[1]
    assert "check" in jobs
    assert "must be true or false" in change(web, {"do": "edit", "id": "night", "rev": 2, "set": {"archived": "yes"}})[0]


DESK = {"do": "create", "kind": "organizer", "id": "desk", "data": {"name": "Desk organizer", "rows": [
    [{"name": "A1", "w": 45, "h": 35, "d": 90}, {"name": "A2", "w": 54, "h": 40, "d": 140}], [{"name": "Big things"}]]}}


def test_the_agent_moves_a_part_to_a_drawer(web):
    text, bad = change(web, DESK)
    assert not bad, text
    assert "desk | Desk organizer | 3 drawers, 0 with parts" in good(web, "look") and "desk |" in good(web, "look", find="big things", kind="organizer")
    text, bad = change(web, {"do": "edit", "id": "uno", "rev": now(web, "part", "uno")["rev"], "set": {"place": "desk organizer a2"}})
    assert not bad and "Too large" not in text
    assert now(web, "part", "uno")["place"] == "@desk/2"  # The page gets the number, and the agent gets the words
    assert "| Desk organizer, A2" in good(web, "look", find="uno") and '"place": "Desk organizer, A2"' in good(web, "read", ids=["uno"])
    assert '[null, "Desk organizer, A2"]' in good(web, "history", id="uno", limit=1)
    assert "desk | Desk organizer | 3 drawers, 1 with parts" in good(web, "look", kind="organizer")
    text = good(web, "read", ids=["desk"])
    assert "- A1, 45 × 35 × 90 mm inside (width × height × depth): empty" in text and "- Big things, without a size: empty" in text
    assert "- A2, 54 × 40 × 140 mm inside (width × height × depth): Arduino Uno" in text and "(uno)" in text and "/settings/storage/desk-organizer" in text


def test_the_server_knows_the_size_of_each_drawing():
    """Its own model, a ready-made one, a resistor, a cable, which bends, and a part without a model."""
    tiny = {"w": 9, "h": 9, "d": 9}
    all = [{"id": "thing", "shape": EVERY["newshape"]}, {"id": "row", "shape": {"ready": "pins", "n": 40}}, {"id": "small", "fit": {"ohm": 220}}, {"id": "usbb", "shape": {"ready": "usb cable"}}, {"id": "plain"}]
    assert Engine().ask({"do": "sizes", "all": [[r, tiny] for r in all]}) == [[60, 40], [102, 12], [20, 3], None, None]  # 40 × 2.54 mm is 101.6
    assert Engine().ask({"do": "sizes", "all": [[all[0], {"w": 70, "h": 45, "d": 10}]]}) == [None]


def test_the_agent_hears_about_a_wrong_drawer(web):
    change(web, DESK)
    move = {"do": "edit", "id": "uno", "rev": now(web, "part", "uno")["rev"], "set": {"place": "Desk organizer, B7"}}
    text, bad = change(web, move)
    assert bad and "Desk organizer has no drawer B7. Its drawers are: A1, A2, Big things" in text
    move["set"]["place"] = "Desk organizer, A1"
    said = "Too large, so tell the person: "  # The board is 74.8 × 53.34 mm: tests/parts.json
    text, bad = change(web, move, **{"try": True})
    assert not bad and said in text and "place" not in now(web, "part", "uno")
    text, bad = change(web, move)
    assert not bad and said in text and "is 75 × 54 mm, and A1 is 45 × 35 × 90 mm inside" in text
    text, bad = change(web, {"do": "edit", "id": "uno", "rev": now(web, "part", "uno")["rev"], "set": {"note": "Bright"}})
    assert not bad and "Too large" not in text  # Only a move brings it up
    text, bad = change(web, {"do": "edit", "id": "uno", "rev": now(web, "part", "uno")["rev"], "set": {"place": "Desk organizer, big things"}})
    assert not bad and "Too large" not in text


def test_an_organizer_never_waits_in_a_draft(web):
    text, bad = change(web, DESK, draft=True)
    assert bad and "cannot wait in a draft" in text and web.get("/api/workshop").json()["organizer"] == []


def test_an_organizer_without_parts_or_words_in_the_list(web):
    assert "ORGANIZERS" not in good(web, "look") and "ORGANIZERS" in good(web, "look", kind="organizer")


def test_the_agent_suggests_a_drawer(web):
    change(web, DESK)
    set_ = {"do": "edit", "id": "uno", "rev": now(web, "part", "uno")["rev"], "set": {"suggest": {"place": "Desk organizer, A1", "why": "Boards together"}}}
    text, bad = change(web, set_)
    assert not bad and "nothing moves until the person presses Keep" in text and "/settings/storage/desk-organizer" in text
    assert "Too large, so tell the person: " in text  # Also for a suggestion
    uno = now(web, "part", "uno")
    assert "place" not in uno and uno["suggest"] == {"place": "@desk/1", "why": "Boards together"}
    assert "| suggested: Desk organizer, A1" in good(web, "look", find="uno") and "3 drawers, 0 with parts, 1 suggestion waits" in good(web, "look", kind="organizer")
    assert '"suggest": {"place": "Desk organizer, A1", "why": "Boards together"}' in good(web, "read", ids=["uno"])
    text = good(web, "read", ids=["desk"])
    assert "): empty. Suggested: Arduino Uno" in text and text.count("Suggested:") == 1
    assert '[null, {"place": "Desk organizer, A1", "why": "Boards together"}]' in good(web, "history", id="uno", limit=1)
    text, bad = change(web, {"do": "edit", "id": "uno", "rev": uno["rev"], "set": {"place": "Desk organizer, A2"}})  # The person named another drawer
    assert not bad and "Keep" not in text and "suggest" not in now(web, "part", "uno") and "wait" not in good(web, "look", kind="organizer")
    assert "Set `suggest` on the part" in good(web, "guide", topic="start")


def to(web, id, place):
    return {"do": "edit", "id": id, "rev": now(web, "part", id)["rev"], "set": {"place": place}}


def test_the_agent_sees_the_places_without_drawers(web):
    assert "OTHER PLACES: name" in good(web, "look") and "Blue box | 1 part | http://localhost/settings/storage/blue-box" in good(web, "look", kind="organizer")
    text, bad = change(web, to(web, "uno", "blue BOX"))
    assert not bad and now(web, "part", "uno")["place"] == "Blue box"  # The same place, and not a second one
    text = good(web, "look", find="blue box")
    assert "Blue box | 2 parts |" in text and "uno |" in text and "lcd |" in text and "Drawer 2" not in text
    assert "Nothing" in good(web, "look", find="settings")  # The address is not a word to find
    assert "\nNothing" in good(web, "look", kind="organizer").split("OTHER PLACES")[0]  # No organizer yet
    for id in ("uno", "lcd"):
        change(web, to(web, id, ""))
    assert "Blue box" not in good(web, "look", kind="organizer")


def test_the_address_of_a_place_opens_its_page(web):
    change(web, DESK)
    change(web, to(web, "uno", "Déjà  vu/2"), to(web, "lcd", "déja-vu 2"), to(web, "ledr", "Desk-organizer!"), to(web, "ledy", "抽屉"), to(web, "buzz", "apple box!"), to(web, "npn", "Desk organizer, A1"))
    links = [r.rpartition(" | ")[2] for r in good(web, "look", kind="organizer").split("\n") if "http" in r and "OTHER" not in r]
    assert len(links) == 5 and len(set(links)) == 5 and "http://localhost/settings/storage/desk-organizer" not in links  # Two that look the same, one like an organizer, and one without a Latin letter
    assert "http://localhost/settings/storage/d%C3%A9ja-vu%202" in links and "http://localhost/settings/storage/D%C3%A9j%C3%A0%20vu%2F2" in links
    assert links[0] == "http://localhost/settings/storage/apple-box"  # From A to Z, and small letters are not after Z


def test_the_agent_hears_which_parts_lost_their_drawer(web):
    change(web, DESK)
    change(web, to(web, "uno", "Desk organizer, A2"), to(web, "lcd", "Desk organizer, Big things"))
    desk = now(web, "organizer", "desk")
    smaller = {"do": "edit", "id": "desk", "rev": 1, "set": {"rows": desk["rows"][:1]}}
    said = "No place now, so tell the person: Text screen, 16 × 2 (lcd)."
    text, bad = change(web, smaller, **{"try": True})
    assert not bad and said in text and now(web, "part", "lcd")["place"] == "@desk/3"
    text, bad = change(web, smaller)
    assert not bad and said in text and "place" not in now(web, "part", "lcd")
    text, bad = change(web, to(web, "uno", ""))
    assert not bad and "No place now" not in text  # The agent asked for this
    text, bad = change(web, to(web, "uno", "Desk organizer, A1"))
    text, bad = change(web, {"do": "remove", "id": "desk", "rev": 2})
    assert not bad and "No place now, so tell the person: Arduino Uno" in text


def test_a_drawer_alone_is_not_a_new_place(web):
    change(web, DESK)
    text, bad = change(web, to(web, "uno", "big things"))
    assert bad and "Big things is a drawer of Desk organizer. For this drawer, write: Desk organizer, Big things" in text


def test_the_guide_explains_storage(web):
    text = good(web, "guide", topic="start")
    assert "## Storage" in text and "“Places”" not in text + good(web, "guide", topic="part")
    assert "“Storage”" in web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize"}).json()["result"]["instructions"]


def test_wrong_limits_are_refused_also_for_a_part_that_no_project_uses(web):
    assert not change(web, {"do": "create", "kind": "part", "id": "odd", "data": {"name": "Odd", "type": "Sensors"}})[1]
    text, bad = change(web, {"do": "edit", "id": "odd", "rev": 1, "set": {"fit": {"legs": []}}})
    assert bad and "Not saved" in text and "fit" not in now(web, "part", "odd")
    assert not change(web, {"do": "edit", "id": "odd", "rev": 1, "set": {"fit": {"ohm": 470}}})[1]


EVERY = json.loads((Path(__file__).parents[1] / "models" / "every-shape.json").read_text("utf-8"))


def test_a_new_model_waits_and_the_person_keeps_it(web):
    make = {"do": "create", "kind": "part", "id": "thing", "data": EVERY}
    assert "This is what would happen" in change(web, make, **{"try": True})[0] and all(p["id"] != "thing" for p in web.get("/api/workshop").json()["part"])
    text, bad = change(web, make)
    assert not bad and "The new 3D model of Every shape waits" in text and "http://localhost/parts/every-shape" in text

    def part():
        return next(p for p in web.get("/api/workshop").json()["part"] if p["id"] == "thing")
    assert part()["newshape"] == EVERY["newshape"] and "shape" not in part()
    # The numbers are long, so an agent gets them only when it asks for them, while size and any 2.54 mm grid stay visible
    read_short = good(web, "read", ids=["thing"])
    assert f"A 3D model with {len(EVERY['newshape']['items'])} things, {EVERY['newshape']['size'][0]} × {EVERY['newshape']['size'][1]} mm" in read_short and '"every"' not in read_short and '"every"' in good(web, "read", ids=["thing"], shapes=True)
    board_model = {"from": {"title": "Test", "text": "Test board."}, "size": [100, 50], "thick": 1.6, "items": [{"is": "plate", "at": [0, 0, 0], "size": [100, 50], "high": 1.6, "as": "board"}, {"is": "sheet", "at": [3, 3, 1.6], "grid": [38, 18, 2.54, 2.54], "r": 0.5, "as": "black"}]}
    assert not change(web, {"do": "create", "kind": "part", "id": "gridboard", "data": {"name": "Grid board", "type": "Boards to build on", "newshape": board_model}})[1]
    assert "100 × 50 mm, 38 × 18 grid (2.54 mm)" in good(web, "read", ids=["gridboard"])
    # Nobody can go around the person, and nothing else keeps it
    assert "Send it as newshape" in change(web, {"do": "edit", "id": "thing", "rev": 1, "set": {"shape": EVERY["newshape"]}})[0]
    assert "Send it as newshape" in change(web, {**make, "id": "other", "data": {"name": "Other", "type": "Tools", "shape": EVERY["newshape"]}})[0]
    assert "rev must be the version" in change(web, {"do": "keep", "id": "thing", "rev": 9})[0]
    r = web.post("/api/changes", json={"ref": "page-model-1", "message": "Kept", "actions": [{"do": "keep", "id": "thing", "rev": 1}]})
    assert r.status_code == 200 and part()["shape"] == EVERY["newshape"] and "newshape" not in part()
    assert "no new model waits for it" in change(web, {"do": "keep", "id": "thing", "rev": 2})[0]
    # Undo gives back the one that waits
    n = r.json()["change"]
    assert not change(web, {"do": "undo", "change": n})[1] and "newshape" in part() and "shape" not in part()
    # The person deletes it
    assert not change(web, {"do": "edit", "id": "thing", "rev": part()["rev"], "set": {"newshape": {}}})[1] and "newshape" not in part()


def test_a_model_that_is_not_right_is_not_saved(web):
    def send(shape, **more):
        return change(web, {"do": "create", "kind": "part", "id": "thing", "data": {**EVERY, "newshape": shape, **more}})
    ok = EVERY["newshape"]
    for text, bad in (send({**ok, "size": [10, 10]}), send(ok, pins=[{"name": "B"}, {"name": "A"}]), send({**ok, "items": [{"is": "script"}]}), send([1]), send({**ok, "from": {"title": "x" * 91000, "text": "x"}})):
        assert bad, text
    assert "but this pin of the record is B" in send(ok, pins=[{"name": "B"}, {"name": "A"}])[0] and "is too long: at most 90000" in send({**ok, "from": {"title": "x" * 91000, "text": "x"}})[0]
    assert all(p["id"] != "thing" for p in web.get("/api/workshop").json()["part"])
    assert not send(ok)[1]
    # Other pins now, while the model waits: the names would stand at wrong pins
    assert "this pin of the record is C" in change(web, {"do": "edit", "id": "thing", "rev": 1, "set": {"pins": [{"name": "C"}, {"name": "B"}]}})[0]
    assert not change(web, {"do": "keep", "id": "thing", "rev": 1})[1]
    text, bad = change(web, {"do": "edit", "id": "thing", "rev": 2, "set": {"pins": [{"name": "C"}, {"name": "B"}]}})
    assert not bad and "has no names at its pins now" in text
    assert "without draft" in change(web, {"do": "edit", "id": "thing", "rev": 3, "set": {"note": "x"}}, draft=True)[0]


def answer(c, tool, **args):
    """The text of an answer, and the pictures in it."""
    r = ask(c, "tools/call", {"name": tool, "arguments": args}).json()["result"]
    assert not r["isError"] and [x["type"] for x in r["content"]] == ["text", *["image"] * (len(r["content"]) - 1)], r["content"][0]["text"]
    for x in r["content"][1:]:
        assert x["mimeType"] == "image/png" and base64.b64decode(x["data"]).startswith(b"\x89PNG")
    return r["content"][0]["text"], len(r["content"]) - 1


def block(name, high=5, **more):
    """An invented part. Its word lies on its top only if high is 5."""
    items = [{"is": "box", "size": [10, 10, 5], "color": "#223344"}, {"is": "print", "size": [10, 10], "at": [0, 0, high], "marks": [["text", "TOP", 5, 5, 2]]}]
    return {"do": "create", "kind": "part", "id": name.lower(), "data": {"name": name, "type": "Tools", "newshape": {"from": {"title": "Invented", "text": "For a test."}, "size": [10, 10], "items": items}, **more}}


WRONG = "This looks wrong in the 3D model of {}. Correct it, or tell the person why it is right. It does not stop you:\n- items 1 (print): the words “TOP” lie on nothing"


def test_an_agent_sees_its_model_before_it_sends_it(web):
    def send(*actions, dry=False):
        return answer(web, "change", ref=f"agent-ref-{next(REF)}", message="Test", actions=list(actions), **({"try": True} if dry else {}))
    text, pictures = send(block("Good"), dry=True)
    assert pictures == 2 and "Pictures 1 and 2: the 3D model of Good. Compare each side with the photos. If you see no pictures" in text and "looks wrong" not in text
    text, pictures = send(block("Bad", 9), dry=True)
    assert pictures == 2 and WRONG.format("Bad") in text
    # An answer has room for two
    text, pictures = send(block("Good"), block("Bad", 9), block("Third", 9), block("Fourth"), dry=True)
    assert pictures == 4 and "Pictures 3 and 4: the 3D model of Bad" in text and "Not looked at, because an answer has room for two 3D models: Third, Fourth. Send fewer at a time." in text and WRONG.format("Third") not in text
    # A warning is no refusal. The answer to the real change has no pictures again
    text, pictures = send(block("Good"), block("Bad", 9), block("Third"))
    assert pictures == 0 and "Saved as change" in text and WRONG.format("Bad") in text and "Pictures" not in text and "Third. Use read with pictures: true." in text
    # A change of something else says nothing about the model that waits
    text, pictures = send({"do": "edit", "id": "bad", "rev": 1, "set": {"note": "Blue"}}, dry=True)
    assert pictures == 0 and "looks wrong" not in text
    # A ready-made model looks right already
    text, pictures = send({"do": "create", "kind": "part", "id": "row", "data": {"name": "Row", "type": "Tools", "newshape": {"ready": "pins", "n": 4}}}, dry=True)
    assert pictures == 0 and "3D model" not in text


def test_pictures_of_a_model_that_is_in_pinbin_already(web):
    assert not change(web, block("Good"), block("Bad", 9))[1]
    text, pictures = answer(web, "read", ids=["bad", "good"], pictures=True)
    assert pictures == 4 and text.startswith("part bad\n") and "Pictures 1 and 2: the 3D model of Bad" in text and WRONG.format("Bad") in text
    assert answer(web, "read", ids=["bad"])[1] == 0
    text, pictures = answer(web, "read", ids=["ledr"], pictures=True)
    assert pictures == 0 and "None of these records has a 3D model of its own" in text
    # The one that the person kept, and then the new one that waits
    assert not change(web, {"do": "keep", "id": "bad", "rev": 1})[1] and WRONG.format("Bad") in answer(web, "read", ids=["bad"], pictures=True)[0]
    assert not change(web, {"do": "edit", "id": "bad", "rev": 2, "set": {"newshape": block("Bad")["data"]["newshape"]}})[1]
    text, pictures = answer(web, "read", ids=["bad"], pictures=True)
    assert pictures == 2 and "looks wrong" not in text


@pytest.mark.parametrize("stops", [True, False])
def test_a_computer_that_cannot_draw_pictures_still_saves(web, monkeypatch, stops):
    known = Engine.ask

    def asked(self, job):
        if job["do"] != "picture":
            return known(self, job)
        if stops:
            raise Trouble("The planner took too long, so nothing was saved.")
    monkeypatch.setattr(Engine, "ask", asked)
    text, bad = change(web, block("Good"), **{"try": True})
    assert not bad and "Pinbin cannot draw pictures of the 3D model of Good here. Ask the person to compare it with their part." in text
    text, bad = change(web, block("Good"))
    assert not bad and "Saved as change" in text and "pictures" not in text and "nothing was saved" not in text
    assert now(web, "part", "good")["newshape"]


def test_look_finds_parts_without_a_model_and_new_models(web):
    def ids(what):
        return [r.split(" | ")[0] for r in good(web, "look", missing=what).splitlines()[3:]]
    bare = {"do": "create", "kind": "part", "id": "bare", "data": {"name": "Bare", "type": "Tools"}}
    ohms = {"do": "create", "kind": "part", "id": "ohms", "data": {"name": "Resistor 330", "type": "Tools", "fit": {"ohm": 330}}}
    assert not change(web, bare, block("Good"), block("Later"), ohms, *({"do": "add", "id": i, "more": 1} for i in ("bare", "good", "ohms")))[1]
    # A resistor has the picture of its size, and Later is not here yet, but its model waits
    assert "bare" in ids("no-model") and not {"good", "later", "ohms"} & set(ids("no-model")) and set(ids("new-model")) == {"good", "later"}
    assert not change(web, {"do": "keep", "id": "good", "rev": now(web, "part", "good")["rev"]})[1]
    assert ids("new-model") == ["later"] and "good" not in ids("no-model")


def test_an_agent_changes_only_some_pieces_of_a_model(web):
    def model():
        p = now(web, "part", "good")
        return p.get("newshape") or p["shape"]

    def send(*pieces, rev=None, **more):
        return change(web, {"do": "model", "id": "good", "rev": now(web, "part", "good")["rev"] if rev is None else rev, "pieces": list(pieces)}, **more)
    assert not change(web, block("Good"))[1] and not change(web, {"do": "keep", "id": "good", "rev": 1})[1]
    first = copy.deepcopy(model())
    # try saves nothing, and shows the pictures of the result
    text, bad = send({"at": "items 0", "set": {"color": "#445566"}}, **{"try": True})
    assert not bad and "the 3D model of Good" in text and model() == first
    # Each number is the one from before the change. The kept model stays until the person keeps the new one
    pad = {"is": "pad", "at": [2, 2, 5], "r": 1}
    text, bad = send({"at": "items 0", "set": {"color": "#445566", "r": 1}}, {"at": "items 1 (print): marks 0", "put": ["text", "NEW", 5, 5, 2]}, {"at": "items", "add": [pad, pad]}, {"set": {"view": [10, 50]}})
    assert not bad and "The new 3D model of Good waits" in text and now(web, "part", "good")["shape"] == first
    want = copy.deepcopy(first)
    want["items"][0].update(color="#445566", r=1)
    want["items"][1]["marks"][0] = ["text", "NEW", 5, 5, 2]
    want["items"] += [pad, pad]
    want["view"] = [10, 50]
    assert model() == want
    # The next correction starts from the one that waits
    assert not send({"at": "items 0", "remove": True}, {"at": "items 1", "set": {"at": [0, 0, 1]}}, {"at": "items 2", "remove": True}, {"at": "items", "add": [{"is": "box", "size": [10, 10, 1]}]}, {"set": {"view": None}})[1]
    assert [i["is"] for i in model()["items"]] == ["print", "pad", "box"] and model()["items"][0]["at"] == [0, 0, 1] and "view" not in model()
    # The same request again is not saved twice, although the numbers mean other things now
    again = {"do": "model", "id": "good", "rev": now(web, "part", "good")["rev"], "pieces": [{"at": "items 1", "remove": True}]}
    assert not change(web, again, ref="the-same-ref-1")[1]
    text, bad = change(web, again, ref="the-same-ref-1")
    assert not bad and "Nothing was saved twice" in text and len(model()["items"]) == 2
    # Undo gives back the one from before
    n = web.get("/api/workshop").json()["version"]
    assert not change(web, {"do": "undo", "change": n})[1] and len(model()["items"]) == 3


def test_the_record_of_the_wire_cannot_break_a_project(web):
    """The project names its wire in a field of its own, not in its list of parts."""
    before = now(web, "part", "wire-a")
    text, bad = change(web, {"do": "edit", "id": "wire-a", "rev": before["rev"], "set": {"type": "Tools"}})
    assert bad and "Test meter: wire must be the id of a part record of the kind Wires and sockets" in text and now(web, "part", "wire-a") == before
    text, bad = change(web, {"do": "edit", "id": "wire-a", "rev": before["rev"], "set": {"what": "Another thin wire."}})
    assert not bad and "meter" in text


def test_a_correction_with_an_older_version_is_never_lost(web):
    """Pinbin once said Saved here, and the correction was gone."""
    def send(rev, color, **more):
        return change(web, {"do": "model", "id": "good", "rev": rev, "pieces": [{"at": "items 0", "set": {"color": color}}]}, **more)
    assert not change(web, block("Good"))[1]
    assert not change(web, {"do": "edit", "id": "good", "rev": 1, "set": {"note": "New words"}})[1] and now(web, "part", "good")["rev"] == 2
    assert not send(1, "#111111", **{"try": True})[1] and not send(1, "#111111")[1]
    good = now(web, "part", "good")
    assert good["newshape"]["items"][0]["color"] == "#111111" and good["note"] == "New words"
    text, bad = send(2, "#222222")  # Another model came after version 2
    assert bad and "The 3D model of Good changed" in text.replace("good", "Good") and now(web, "part", "good") == good
    # The person keeps the model. It is still the one that the agent read
    assert not change(web, {"do": "keep", "id": "good", "rev": good["rev"]})[1] and not send(good["rev"], "#333333")[1]
    kept = now(web, "part", "good")
    assert kept["newshape"]["items"][0]["color"] == "#333333" and kept["shape"] == good["newshape"]


def test_a_piece_that_is_not_right_changes_nothing(web):
    group = {"is": "group", "items": [{"is": "box", "size": [10, 10, 5]}]}
    data = {**block("Good")["data"]["newshape"], "stand": {"items": [{"is": "self", "at": [0, 0, 0]}]}}
    data["items"] = [*data["items"], group]
    assert not change(web, {"do": "create", "kind": "part", "id": "good", "data": {"name": "Good", "type": "Tools", "newshape": data}}, {"do": "create", "kind": "part", "id": "row", "data": {"name": "Row", "type": "Tools", "newshape": {"ready": "pins", "n": 4}}})[1]
    before = now(web, "part", "good")

    def says(words, *pieces, **more):
        text, bad = change(web, {"do": "model", "id": "good", "rev": 1, "pieces": list(pieces), **more})
        assert bad and words in text, text
        assert now(web, "part", "good") == before
    says("Write each piece as", {"at": "items 0"})
    says("Write each piece as", {"at": "items 0", "set": {"r": 1}, "remove": True})
    says("Write each piece as", {"at": "items 0", "delete": True})
    says("Write each piece as", {"at": "items 0", "remove": 1})
    says("Write each piece as", {"at": "items 0", "set": [1]})
    says("Write each piece as", {"at": "items", "add": {"is": "box"}})
    says("Write each piece as", {"at": 5, "remove": True})
    says("Write each piece as", 5)
    says("1 to 200 pieces")
    says("pieces 1: the model has no items 9", {"at": "items 0", "set": {"r": 1}}, {"at": "items 9", "remove": True})
    says("the model has no items 0: items 0", {"at": "items 0: items 0", "remove": True})
    says("the model has no pins 0", {"at": "pins 0", "remove": True})
    says("at must be a place such as", {"at": "items -1", "remove": True})
    says("at must be a place such as", {"at": "items 1: marks 0: marks 0", "remove": True})
    says("at must be a place such as", {"at": "size", "put": [1, 1]})
    says("add needs the list", {"at": "items 0", "add": []})
    says("add needs the list", {"add": []})
    says("cannot be there", {"at": "items 1: marks 0: marks", "add": [1]})
    says("the whole model needs newshape", {"remove": True})
    says("send the whole new one with put", {"at": "items 1: marks 0", "set": {"a": 1}})
    says("items 0 is there twice", {"at": "items 0", "set": {"r": 1}}, {"at": "items 0", "remove": True})
    says("the model is there twice", {"set": {"two": True}}, {"set": {"two": True}})
    # The checks of every new model still count
    says("is must be one of", {"at": "items", "add": [{"is": "script"}]})
    says("these fields: id, rev, pieces", more=1)
    text, bad = change(web, {"do": "model", "id": "good", "rev": 7, "pieces": [{"at": "items 9", "remove": True}]})
    assert bad and "has no items" not in text and now(web, "part", "good") == before, text
    for id, words in (("nobody", "nobody is not a part"), (5, "5 is not a part"), ("row", "has no 3D model with pieces")):
        assert words in change(web, {"do": "model", "id": id, "rev": 1, "pieces": [{"at": "items 0", "remove": True}]})[0]
    assert "only create or edit" in change(web, {"do": "model", "id": "good", "rev": 1, "pieces": []}, draft=True)[0]
    # A thing in a group, and one in stand
    assert not change(web, {"do": "model", "id": "good", "rev": 1, "pieces": [{"at": "items 2: items 0", "set": {"color": "#112233"}}, {"at": "stand: items 0", "set": {"at": [1, 1, 1]}}, {"at": "stand: items", "add": [{"is": "box", "size": [1, 1, 1]}]}]})[1]
    new = now(web, "part", "good")["newshape"]
    assert new["items"][2]["items"][0]["color"] == "#112233" and new["stand"]["items"][0]["at"] == [1, 1, 1] and len(new["stand"]["items"]) == 2


def test_a_model_tells_its_size_to_a_drawer(web):
    assert not change(web, {"do": "create", "kind": "organizer", "id": "desk", "data": {"name": "Desk", "rows": [[{"name": "A1", "w": 30, "h": 20, "d": 50}]]}}, {"do": "create", "kind": "part", "id": "thing", "data": EVERY})[1]
    assert not change(web, {"do": "keep", "id": "thing", "rev": 1})[1]
    text, bad = change(web, {"do": "edit", "id": "thing", "rev": 2, "set": {"place": "Desk, A1"}})
    assert not bad and "Every shape is 60 × 40 mm" in text


def test_a_visitor_sees_the_model_that_the_person_kept_and_not_the_new_one():
    now = {**{k: [] for k in KINDS}, "part": [{"id": "x", "name": "X", "type": "Tools", "shape": {"a": 1}, "newshape": {"b": 1}}]}
    assert shown(now, "x")[1]["part"][0] == {"id": "x", "name": "X", "type": "Tools", "shape": {"a": 1}}


def test_a_ready_made_model(web):
    """It has a name and its sizes, so it is short. It waits for the person like every other model."""
    row = {"do": "create", "kind": "part", "id": "row", "data": {"name": "Row of pins", "type": "Tools", "pins": [{"name": "A"}], "newshape": {"ready": "pins", "n": 40}}}
    assert "n must be a whole number from 1 to 80" in change(web, {**row, "data": {**row["data"], "newshape": {"ready": "pins", "n": 81}}})[0]
    text, bad = change(web, row)
    assert not bad and "The new 3D model of Row of pins waits" in text and "The ready-made 3D model “pins”. To read it" in good(web, "read", ids=["row"])
    assert not change(web, {"do": "keep", "id": "row", "rev": 1})[1]
    text, bad = change(web, {"do": "edit", "id": "row", "rev": 2, "set": {"pins": [{"name": "B"}]}})
    assert not bad and "has no names at its pins" not in text  # A ready-made model never had them


def test_a_part_that_lends_its_legs(web):
    """The lamp of a project takes its legs from another part. A change of that one goes through the checks of the project too."""
    data = copy.deepcopy(NIGHT)
    data["name"], data["with"]["led"]["part"] = "Lamp light", "lamp"
    text, bad = change(web, {"do": "create", "kind": "part", "id": "lamp", "data": {"name": "Lamp", "type": "Lights and sound", "fit": {"like": "ledr", "me": "the lamp"}}}, {"do": "create", "kind": "project", "id": "other", "data": data})
    assert not bad, text
    led = now(web, "part", "ledr")
    legs = [["in" if n == "plus" else n, *at] for n, *at in led["fit"]["legs"]]
    text, bad = change(web, {"do": "edit", "id": "ledr", "rev": led["rev"], "set": {"fit": {"job": "Light", "me": "the LED", "legs": legs, "body": led["fit"]["body"]}}})
    assert bad and "Lamp light: with.led: it has no leg plus" in text and now(web, "part", "ledr") == led


def test_a_wire_that_can_take_less_checks_its_projects(web):
    """The wires of a breadboard stand only in the layout. A new limit for one of them goes through the checks of each project that uses it."""
    def limit(amps):
        return change(web, {"do": "edit", "id": "mm", "rev": now(web, "part", "mm")["rev"], "set": {"fit": {"amps": amps}}})

    text, bad = limit("a lot")
    assert bad and "amps must be how many A the wire can take" in text
    text, bad = limit(0.01)
    assert bad and "Stop. A wire is too thin." in text and "“Jumper wire, pin to pin” can take 10 mA at most" in text and "fit" not in now(web, "part", "mm")
    text, bad = limit(2)
    assert not bad, text


def test_a_board_from_the_guide_gets_a_project(web):
    """An agent sends a 3.3 V board with pins, as the guide shows it, and a project for it. Nothing about this board is in Pinbin itself."""
    fit = json.loads(good(web, "guide", topic="part").split("### A main board")[1].split("```")[1])
    data = {"name": "Small light", "board": "small", "goal": "A light that you turn on with a button.", "stages": [{"name": "First try"}], "with": {
        "led": {"part": "ledr", "legs": {"plus": "glow", "minus": "GND"}}, "hold": {"part": "r220", "legs": {"1": "LIGHT", "2": "glow"}}},
        "code": "const byte LIGHT = 1;\nvoid setup() {\n  pinMode(LIGHT, OUTPUT);\n}\nvoid loop() { digitalWrite(LIGHT, HIGH); }"}
    board = {"do": "create", "kind": "part", "id": "small", "data": {"name": "Small board", "type": "Boards", "fit": fit}}
    project = {"do": "create", "kind": "project", "id": "small-light", "data": data}
    text, bad = change(web, board, project, draft=True)
    assert bad and "it needs a part record with the id usbc. Create it first" in text  # Its socket is not the square one, so the cable with the square plug does not help
    cable = {"do": "create", "kind": "part", "id": "usbc", "data": {"name": "USB-C cable", "type": "Wires and sockets", "newshape": {"ready": "usb cable", "plug": "C"}}}
    text, bad = change(web, board, cable, project, draft=True)
    assert not bad, text
    assert "usbc: needs 1" in text and "usbb" not in text
    assert "Its USB socket looks to the left. At the back, 5V goes into" in text and "3V3" not in text.split("## Wires")[0].split("## Pins")[0]
    wrong = copy.deepcopy(board)
    del wrong["data"]["fit"]["board"]["most"]
    text, bad = change(web, wrong)
    assert bad and "most must be the most volts that a signal pin can take" in text


def test_a_model_that_floats_above_the_breadboard(web):
    """The person saw a sensor that hung in the air. Now the agent hears it before it sends the model."""
    def send(z):
        shape = {"from": {"title": "Invented", "text": "For a test."}, "size": [10, 10], "items": [{"is": "box", "size": [10, 10, 5], "color": "#223344"}, {"is": "pin", "every": [[1.27, 1.27, 0], [3.81, 1.27, 0]], "to": "down", "long": 6}],
                 "stand": {"items": [{"is": "self", "at": [-1.27, -1.27, z]}]}}
        fit = {"job": "Eye", "me": "the eye", "legs": [["a", 0, 0], ["b", 1, 0]], "body": [{"x": 3.7, "y": 3.7, "w": 10, "h": 10}]}
        return answer(web, "change", ref=f"agent-ref-{next(REF)}", message="Test", **{"try": True}, actions=[{"do": "create", "kind": "part", "id": "eye", "data": {"name": "Eye", "type": "Tools", "newshape": shape, "fit": fit}}])[0]
    assert "looks wrong" not in send(2)
    text = send(12)
    assert "This looks wrong in the 3D model of Eye" in text and "stand: nothing goes into the hole of a, b" in text and "so the part floats" in text
    no_stand = {"from": {"title": "Invented", "text": "For a test."}, "size": [10, 10], "items": [{"is": "box", "size": [10, 10, 5], "color": "#223344"}]}
    fit = {"job": "Eye", "me": "the eye", "legs": [["a", 0, 0], ["b", 1, 0]], "body": [{"x": 3.7, "y": 3.7, "w": 10, "h": 10}]}
    miss = answer(web, "change", ref=f"agent-ref-{next(REF)}", message="Test", **{"try": True}, actions=[{"do": "create", "kind": "part", "id": "eye2", "data": {"name": "Eye2", "type": "Tools", "newshape": no_stand, "fit": fit}}])[0]
    assert "plain gray block" in miss
    assert not change(web, {"do": "create", "kind": "part", "id": "eye3", "data": {"name": "Eye3", "type": "Tools", "newshape": no_stand}})[1]
    assert not change(web, {"do": "keep", "id": "eye3", "rev": 1})[1]
    hint_try = answer(web, "change", ref=f"agent-ref-{next(REF)}", message="Add fit", **{"try": True}, actions=[{"do": "edit", "id": "eye3", "rev": 2, "set": {"fit": fit}}])[0]
    assert "no stand field yet" in hint_try and "gray block" in hint_try
    hint_save, bad = change(web, {"do": "edit", "id": "eye3", "rev": 2, "set": {"fit": fit}})
    assert not bad and "no stand field yet" in hint_save


def test_a_loose_part_whose_record_and_model_do_not_agree(web):
    """The person saw plugs beside a board. The agent hears it with a new model, and also when only the record changes."""
    def data(x):
        return {"job": "Gauge", "me": "the gauge", "volts": [3, 5], "ways": [{"from": "VCC", "to": "GND", "ma": 5, "one": 1}],
                "beside": {"size": [20, 12], "pins": {"GND": [x, 3], "VCC": [1, 6]}, "high": [1.6, 0], "wire": "mf"}}
    shape = {"from": {"title": "Invented", "text": "For a test."}, "size": [20, 12], "items": [{"is": "box", "size": [20, 12, 5], "color": "#223344"}],
             "pins": [{"name": n, "at": [1, y, 5], "kind": "sig", "side": "l"} for n, y in (("GND", 3), ("VCC", 6))]}
    def send(x):
        part = {"name": "Gauge", "type": "Tools", "newshape": shape, "fit": data(x), "pins": [{"name": "GND"}, {"name": "VCC"}]}
        return answer(web, "change", ref=f"agent-ref-{next(REF)}", message="Test", **{"try": True}, actions=[{"do": "create", "kind": "part", "id": "gauge", "data": part}])[0]
    assert "looks wrong" not in send(1)
    text = send(5)
    assert "This looks wrong in the 3D model of Gauge" in text and text.count("not where the 3D model has them: GND (4 mm)") == 1
    part = {"name": "Gauge", "type": "Tools", "newshape": shape, "fit": data(1), "pins": [{"name": "GND"}, {"name": "VCC"}]}
    assert not change(web, {"do": "create", "kind": "part", "id": "gauge", "data": part})[1]
    edit = {"do": "edit", "id": "gauge", "rev": 1, "set": {"fit": data(5)}}
    told = "The record and the 3D model of Gauge do not agree. beside.pins: these pins are not where the 3D model has them: GND (4 mm)."
    assert told in answer(web, "change", ref=f"agent-ref-{next(REF)}", message="Test", **{"try": True}, actions=[edit])[0]
    text, bad = change(web, edit)
    assert not bad and told in text
    assert "do not agree" not in change(web, {"do": "edit", "id": "gauge", "rev": 2, "set": {"fit": data(1)}})[0]

def test_a_project_on_a_long_breadboard(web):
    """The project names its breadboard. Another part that is no breadboard gets a reason, not a picture."""
    long = {"do": "create", "kind": "part", "id": "long", "data": {"name": "Long breadboard", "type": "Boards", "newshape": {"ready": "breadboard", "size": "full"}}}
    text, bad = change(web, long)
    assert not bad, text
    data = {"name": "Long light", "board": "uno", "bread": "long", "goal": "A light.", "stages": [{"name": "First try"}], "with": {"led": {"part": "ledr", "legs": {"plus": "glow", "minus": "GND"}}, "hold": {"part": "r220", "legs": {"1": "LIGHT", "2": "glow"}}},
            "code": "const byte LIGHT = 9;\nvoid setup() {\n  pinMode(LIGHT, OUTPUT);\n}\nvoid loop() { digitalWrite(LIGHT, HIGH); }"}
    text, bad = change(web, {"do": "create", "kind": "project", "id": "long-light", "data": {**data, "bread": "ledr"}})
    assert bad and "bread must be the id of a breadboard whose model is ready-made" in text
    text, bad = change(web, {"do": "create", "kind": "project", "id": "long-light", "data": data})
    assert not bad, text
    assert now(web, "project", "long-light")["bread"] == "long"
    # The size of the breadboard is part of the layout. Its picture waits for the person, but a shorter one does not fit any more
    rev = now(web, "part", "long")["rev"]
    text, bad = change(web, {"do": "edit", "id": "long", "rev": rev, "set": {"newshape": {}}})
    assert bad and "bread must be the id" in text
    assert not change(web, {"do": "keep", "id": "long", "rev": rev})[1] and now(web, "part", "long")["shape"] == {"ready": "breadboard", "size": "full"}
    text, bad = change(web, {"do": "edit", "id": "long", "rev": rev + 1, "set": {"newshape": {"ready": "breadboard", "size": "half"}}})
    assert not bad, text  # The kept one counts until the person keeps the new one


def eye(high):
    return {"from": {"title": "Invented", "text": "For a test."}, "size": [5, 5], "items": [{"is": "box", "size": [5, 5, high]}], "stand": {"items": [{"is": "self"}]}}


@pytest.mark.parametrize("says", ["kept", "other", "wrong", "slow", "desk"])
def test_a_higher_model_looks_at_the_projects_of_its_part(web, monkeypatch, says):
    """A wire must not go through a high part, and only the model knows the height. But a model is never refused because of a project."""
    work, before, jobs = web.app.state.work, now(web, "project", "night"), []
    real = work.engine.ask

    def ask(job):
        if job["do"] != "check":
            return real(job)
        jobs.append(job)
        if says == "slow":
            raise Trouble("The planner took too long, so nothing was saved.")
        said = real(job)
        if says == "other":
            said["projects"]["night"]["plan"] = {**before["plan"], "score": 1}
        return {**said, "projects": {i: {"wrong": ["No layout"], "old": []} for i in said["projects"]}} if says == "wrong" else said
    if says == "desk":
        night_on_the_desk(web)
    monkeypatch.setattr(work.engine, "ask", ask)
    ldr = now(web, "part", "ldr")
    text, bad = change(web, {"do": "edit", "id": "ldr", "rev": ldr["rev"], "set": {"newshape": eye(12)}})
    assert not bad and now(web, "part", "ldr")["newshape"] == eye(12), text
    assert now(web, "project", "night")["plan"].get("score") == (1 if says == "other" else before["plan"].get("score")) and ("new layout" in text.lower()) == (says == "other")
    if says == "desk":
        assert "night" not in [i for j in jobs for i in j["projects"]], "the picture matches the desk"
        return
    assert [("night" in j["projects"], j["stay"], j["fits"]) for j in jobs] == [(True, [], [])]
    models = {p["id"] for p in jobs[0]["after"]["part"] if "newshape" in p or "shape" in p}
    assert "ldr" in models and models <= {"bread", *(o["part"] for p in jobs[0]["after"]["project"] for o in p["with"].values()), *(p["board"] for p in jobs[0]["after"]["project"])}, "only the models that matter, so that the question stays small"


def test_what_the_engine_must_look_at(web, monkeypatch):
    """Each model in a change, each project on a breadboard whose model changes, and a part that comes back."""
    text, bad = change(web, {**block("Bad", 9), "data": {**block("Bad")["data"], "newshape": {"ready": "pins", "n": 81}}}, block("Good"))
    assert bad and "n must be a whole number from 1 to 80" in text, "the first of two models is wrong"
    work, jobs = web.app.state.work, []
    real = work.engine.ask
    monkeypatch.setattr(work.engine, "ask", lambda job: jobs.append(job) or real(job))
    looked = lambda: [(set(j["projects"]), j["fits"]) for j in jobs if j["do"] == "check"]  # noqa: E731
    assert not change(web, {"do": "edit", "id": "bread", "rev": now(web, "part", "bread")["rev"], "set": {"newshape": {"ready": "breadboard", "size": "half"}}})[1]
    solder = {p["id"] for p in web.app.state.store.all()["project"] if "solder" in p}
    assert solder and "night" in looked()[0][0] and not solder & looked()[0][0], "a project that names no breadboard stands on this one, and a board for solder does not"
    assert not change(web, R470)[1] and not change(web, {"do": "remove", "id": "r470", "rev": 1})[1]
    jobs.clear()
    text, bad = change(web, {"do": "restore", "id": "r470"})
    assert not bad and looked() == [(set(), ["r470"])], text


def test_the_person_keeps_a_model_and_its_projects_stay_right(web):
    ldr = now(web, "part", "ldr")
    assert not change(web, {"do": "edit", "id": "ldr", "rev": ldr["rev"], "set": {"newshape": eye(30)}})[1]
    plan = now(web, "project", "night")["plan"]
    assert not change(web, {"do": "keep", "id": "ldr", "rev": ldr["rev"] + 1})[1]
    assert now(web, "part", "ldr")["shape"] == eye(30) and now(web, "project", "night")["plan"] == plan


def test_draft_rejects_existing_organizer_edit_and_build_actions(web):
    assert not change(web, {"do": "create", "kind": "organizer", "id": "org1", "data": {"name": "Box", "rows": [[{"name": "A1"}]]}})[1]
    assert not change(web, {"do": "create", "kind": "build", "id": "build-live", "data": {"project": "night", "state": "building"}})[1]
    night = now(web, "project", "night")
    text, bad = change(web, {"do": "edit", "id": "night", "rev": night["rev"], "set": {"about": "Changed."}}, {"do": "edit", "id": "org1", "rev": 1, "set": {"name": "Box 2"}}, draft=True)
    assert bad and "organizer cannot wait in a draft" in text
    text, bad = change(web, {"do": "edit", "id": "night", "rev": night["rev"], "set": {"about": "Changed."}}, {"do": "create", "kind": "build", "id": "build-x", "data": {"project": "night", "state": "building"}}, draft=True)
    assert bad and "build cannot wait in a draft" in text
    text, bad = change(web, {"do": "edit", "id": "night", "rev": night["rev"], "set": {"about": "Changed."}}, {"do": "edit", "id": "build-live", "rev": 1, "set": {"state": "built"}}, draft=True)
    assert bad and "build cannot wait in a draft" in text


def test_solder_external_parts_headers_firmware_and_coin_cell_via_mcp(web):
    """End-to-end MCP draft of a solder project with off-board controller, standalone header, repeated buttons, firmware, and coin cell."""
    parts = [
        {"do": "create", "kind": "part", "id": "pin-row", "data": {"name": "Pin header, 40-pin", "type": "Wires and sockets", "fit": {"solder": {"me": "the pin header", "row": 40, "cutLoss": 0, "contact": "pin"}}}},
        {"do": "create", "kind": "part", "id": "ff", "data": {"name": "Jumper wire, socket to socket", "type": "Wires and sockets", "fit": {"amps": 1}}},
        {"do": "create", "kind": "part", "id": "pbtn", "data": {"name": "Push button, small", "type": "Buttons and knobs", "fit": {"solder": {
            "me": "the button", "plain": True, "legs": [["a", 0, 0], ["b", 2, 0]], "ways": [{"from": "a", "to": "b", "press": 1, "ohm": 0}],
            "test": {"t": "Test the button", "b": "Touch both legs of {me}.", "res": [["When pressed", "ok", "Works."]]},
        }}}},
        {"do": "create", "kind": "part", "id": "clk-safe", "data": {"name": "Clock module, safe", "type": "Sensors", "src": [{"name": "Sheet", "url": "https://maker.example/clk", "say": "Holder"}], "fit": {
            "job": "Clock", "me": "the clock module", "volts": [3.3, 5.5], "io": 5.5, "ways": [{"from": "VCC", "to": "GND", "one": 1, "ma": 20}],
            "holder": {"volts": [2, 3.6], "charge": False, "src": 0},
            "beside": {"size": [22, 18], "pins": {"GND": [4, 18], "VCC": [6.54, 18], "SDA": [9.08, 18], "SCL": [11.62, 18]}, "high": [1.6, 0], "wire": "mf"},
        }}},
        {"do": "create", "kind": "part", "id": "coin-nr", "data": {"name": "Coin cell, 3 V", "type": "Power", "fit": {"solder": {"me": "the coin cell", "power": [2, 3], "recharge": False}}}},
    ]
    proj = {
        "do": "create", "kind": "project", "id": "ext-sign", "data": {
            "name": "Desk sign", "goal": "External controller with perfboard buttons and clock.", "board": "pcb-a", "wire": "wire-a",
            "with": {
                "ctrl": {"part": "uno", "beside": True, "legs": {"GND": "GND", "5V": "5V", "2": "B1", "3": "B2", "SDA": "SDA", "SCL": "SCL"}},
                "clk": {"part": "clk-safe", "beside": True, "legs": {"GND": "GND", "VCC": "5V", "SDA": "SDA", "SCL": "SCL"}},
                "coin": {"part": "coin-nr", "in": "clk"},
                "hdr": {"part": "pin-row", "n": 6, "edge": "left", "me": "the control header", "legs": {"1": "GND", "2": "5V", "3": "B1", "4": "B2", "5": "SDA", "6": "SCL"}},
                "hdr2": {"part": "pin-row", "n": 4, "edge": "right", "me": "the clock header", "legs": {"1": "GND", "2": "5V", "3": "SDA", "4": "SCL"}},
                "b1": {"part": "pbtn", "name": "Mode button", "legs": {"a": "B1", "b": "GND"}},
                "b2": {"part": "pbtn", "name": "Dim button", "legs": {"a": "B2", "b": "GND"}},
            },
            "nets": {"5V": {"job": "power"}},
            "solder": [{"on": ["b1"]}, {"on": ["b2"]}, {"on": ["hdr"]}, {"on": ["hdr2"]}],
            "code": "const byte B1 = 2;\nconst byte B2 = 3;\nvoid setup() { pinMode(B1, INPUT_PULLUP); pinMode(B2, INPUT_PULLUP); }\nvoid loop() {}",
            "stages": [
                {"name": "First try on USB", "try": [{"t": "Send program", "b": "Copy and upload.", "copy": True}]},
                {"name": "Install coin cell", "try": [{"t": "Put coin cell in", "b": "Insert the coin cell.", "on": ["coin"]}]},
            ],
        },
    }
    text, bad = change(web, *parts, proj, draft=True)
    assert not bad, text
    assert "Test the button: Mode button" in text and "Test the button: Dim button" in text and "External ground wires" in text
    assert "coin-nr: needs 1" in text and "uno: needs 1" in text and "mf: needs" in text and "ff: needs" in text
    # Changing holder to active charger rejects the draft with Stop for non-rechargeable coin cell
    chg_clk = {**parts[3], "data": {**parts[3]["data"], "fit": {**parts[3]["data"]["fit"], "holder": {"volts": [3, 4.2], "charge": 4.2, "chargeMa": 10, "src": 0}}}}
    text2, bad2 = change(web, *parts[:3], chg_clk, parts[4], proj, draft=True)
    assert bad2 and "cannot be charged" in text2
    # Mismatched firmware pin constant is rejected through MCP
    bad_fw = {**proj, "data": {**proj["data"], "code": proj["data"]["code"].replace("B1 = 2", "B1 = 9")}}
    text3, bad3 = change(web, *parts, bad_fw, draft=True)
    assert bad3 and "code sets B1 to 9, but ctrl.2 is 2" in text3
    # Keeping the project and editing mf wire's fit re-checks the solder project with beside parts (C3)
    assert not change(web, *parts, proj)[1]
    mf = now(web, "part", "mf")
    thin_text, thin_bad = change(web, {"do": "edit", "id": "mf", "rev": mf["rev"], "set": {"fit": {"amps": 0.01}}})
    assert thin_bad and "A wire is too thin" in thin_text
    assert not change(web, {"do": "edit", "id": "mf", "rev": mf["rev"], "set": {"fit": {"amps": 0.5}}})[1]


def test_multi_board_solder_project_via_mcp_share_and_delete_protection(web):
    """End-to-end MCP creation of a two-perfboard project, share needs, delete protection, and wire re-check."""
    from pinbin.share import needs as share_needs
    parts = [
        {"do": "create", "kind": "part", "id": "pcb-s", "data": {"name": "Small perfboard", "type": "Boards", "fit": {"solder": {"board": {"cols": 10, "rows": 8, "size": [34, 28], "most": 3, "posts": [[-13, -10, 2], [13, -10, 2], [-13, 10, 2], [13, 10, 2]]}}}}},
        {"do": "create", "kind": "part", "id": "pin-row", "data": {"name": "Pin header, 40-pin", "type": "Wires and sockets", "fit": {"solder": {"me": "the pin header", "row": 40, "cutLoss": 0, "contact": "pin"}}}},
        {"do": "create", "kind": "part", "id": "ff", "data": {"name": "Jumper wire, socket to socket", "type": "Wires and sockets", "fit": {"amps": 1}}},
        {"do": "create", "kind": "part", "id": "pbtn", "data": {"name": "Push button, small", "type": "Buttons and knobs", "fit": {"solder": {"me": "the button", "plain": True, "legs": [["a", 0, 0], ["b", 2, 0]], "ways": [{"from": "a", "to": "b", "press": 1, "ohm": 0}]}}}},
    ]
    proj = {
        "do": "create", "kind": "project", "id": "sign-two", "data": {
            "name": "Sign lamp", "goal": "Two connected perfboards.", "board": "pcb-a",
            "boards": {"front": {"part": "pcb-s", "name": "Front board"}, "back": {"part": "pcb-a", "name": "Back board"}},
            "wire": "wire-a",
            "with": {
                "ctrl": {"part": "uno", "beside": True, "legs": {"GND": "GND", "5V": "5V", "2": "BTN"}},
                "fbtn": {"part": "pbtn", "board": "front", "name": "Mode button", "legs": {"a": "BTN", "b": "GND"}},
                "fhdr": {"part": "pin-row", "board": "front", "n": 2, "edge": "right", "me": "the front header", "legs": {"1": "GND", "2": "BTN"}},
                "bhdr": {"part": "pin-row", "board": "back", "n": 2, "edge": "left", "me": "the back header", "legs": {"1": "GND", "2": "BTN"}},
                "chdr": {"part": "pin-row", "board": "back", "n": 3, "edge": "bottom", "me": "the control header", "legs": {"1": "GND", "2": "5V", "3": "BTN"}},
            },
            "nets": {"5V": {"job": "power"}},
            "solder": [{"on": ["fbtn"]}, {"on": ["fhdr"]}, {"on": ["bhdr"]}, {"on": ["chdr"]}],
            "code": "const byte BTN = 2;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); }\nvoid loop() {}",
            "stages": [{"name": "Try on USB", "try": [{"t": "Send program", "b": "Upload it.", "copy": True}]}],
        },
    }
    text, bad = change(web, *parts, proj)
    assert not bad, text
    assert "Two jumper wires share one contact" not in text, text
    read_text = good(web, "read", ids=["sign-two"])
    assert "Front board: solder the parts" in read_text and "Back board: solder the parts" in read_text and "Assembly ground wires" in read_text
    assert "pcb-s: needs 1" in read_text and "pcb-a: needs 1" in read_text and "ff: needs 2" in read_text
    # Cannot remove the second perfboard while the multi-board project uses it
    pcb_s = now(web, "part", "pcb-s")
    rm_text, rm_bad = change(web, {"do": "remove", "id": "pcb-s", "rev": pcb_s["rev"]})
    assert rm_bad and "Sign lamp uses it" in rm_text
    # Share needs include both perfboards and jumper wires, and shown() preserves boards (H2)
    from pinbin.share import shown as share_shown
    all_recs = web.app.state.store.all()
    p_map = {p["id"]: p for p in all_recs["part"]}
    shared = share_needs(now(web, "project", "sign-two"), p_map)
    assert {"pcb-a", "pcb-s", "ff", "mf", "uno"}.issubset(set(shared)), shared
    kind, payload = share_shown(all_recs, "sign-two")
    assert kind == "project" and payload["project"][0]["boards"] == proj["data"]["boards"]
    assert {"pcb-a", "pcb-s", "ff", "mf", "uno"}.issubset({p["id"] for p in payload["part"]})
    bare = {**now(web, "project", "sign-two"), "plan": {"cables": {"all": [{"a": "x.1", "b": "y.1"}]}}}
    assert not {"mm", "mf", "ff"}.intersection(share_needs(bare, p_map))
    assert {"mf", "ff"}.issubset(share_needs({**bare, "plan": {}}, p_map))
    # Cannot remove jumper wire parts (ff, mf) while the solder project uses them in plan.cables (H3)
    for jid in ("ff", "mf"):
        jp = now(web, "part", jid)
        jrm_text, jrm_bad = change(web, {"do": "remove", "id": jid, "rev": jp["rev"]})
        assert jrm_bad and "Sign lamp uses it" in jrm_text
    # Malformed non-dict boards field returns a clean validation error, not an unhandled exception (M4)
    for boards in (["front", "back"], {"front": None}, {"front": {}}, {"front": {"part": []}}):
        bad_boards = {**proj, "id": "bad-boards", "data": {**proj["data"], "boards": boards}}
        bb_text, bb_bad = change(web, bad_boards)
        assert bb_bad and "boards must name each board" in bb_text
    # Active build on the desk blocks rewiring an external cable pin on ctrl (C7 stay protection)
    assert not change(web, {"do": "create", "kind": "build", "id": "build-sign", "data": {"project": "sign-two", "state": "building", "done": ["keep-usb-away"]}})[1]
    sign_now = now(web, "project", "sign-two")
    rewired_with = copy.deepcopy(sign_now["with"])
    rewired_with["ctrl"]["legs"]["3"] = rewired_with["ctrl"]["legs"].pop("2")
    stay_text, stay_bad = change(web, {"do": "edit", "id": "sign-two", "rev": sign_now["rev"], "set": {"with": rewired_with, "code": sign_now["code"].replace("BTN = 2", "BTN = 3")}})
    assert stay_bad and "another layout" in stay_text
    # Editing ff wire fit re-checks the multi-board project cleanly
    ff = now(web, "part", "ff")
    assert not change(web, {"do": "edit", "id": "ff", "rev": ff["rev"], "set": {"fit": {"amps": 0.8}}})[1]


def test_worn_only_for_a_solder_project_with_one_battery(web):
    def wear(id, value):
        return change(web, {"do": "edit", "id": id, "rev": 1, "set": {"worn": value}})

    for id, value, why in [("night", True, "Leave out worn"), ("meter", "true", "must be true or false")]:
        text, bad = wear(id, value)
        assert bad and why in text
        if id == "meter":
            assert text.rstrip(".").endswith("must be true or false"), text
        assert "worn" not in now(web, "project", id)
    text, bad = wear("meter", True)
    assert not bad, text
    assert now(web, "project", "meter")["worn"] is True
    message = good(web, "read", ids=["meter"])
    assert "Battery protection" in message and "Test on the desk before you wear it" in message


def test_quick_edits_skip_work_lock_and_mixed_edits_still_wait(web):
    """Fix 1f: quick part/project edits do not wait for Work._one, while mixed or deep edits still go through _look."""
    import threading
    work, store = web.app.state.work, web.app.state.store
    # Ensure a drawer exists so suggest can be tested too
    assert not change(web, DESK)[1]
    ldr = now(web, "part", "ldr")
    night = now(web, "project", "night")
    # Hold Work._one on the main thread; quick edits on another thread must finish immediately
    with work._one:
        results = {}
        def run(name, actions):
            try:
                results[name] = work.change(f"quick-{name}-0001", "owner", "Quick", actions)
            except Exception as e:
                results[name] = e
        quick_cases = [
            ("note", [{"do": "edit", "id": "ldr", "rev": ldr["rev"], "set": {"note": "Fast note"}}]),
            ("place", [{"do": "edit", "id": "ldr", "rev": ldr["rev"] + 1, "set": {"place": "Tray 1"}}]),
            ("suggest", [{"do": "edit", "id": "ldr", "rev": ldr["rev"] + 2, "set": {"suggest": {"place": "@desk/1", "why": "Fits"}}}]),
            ("photo", [{"do": "edit", "id": "ldr", "rev": ldr["rev"] + 3, "set": {"photo": "ldr.webp"}}]),
            ("count", [{"do": "edit", "id": "ldr", "rev": ldr["rev"] + 4, "set": {"count": "a handful"}}]),
            ("archived", [{"do": "edit", "id": "night", "rev": night["rev"], "set": {"archived": True}}]),
        ]
        for name, actions in quick_cases:
            t = threading.Thread(target=run, args=(name, actions))
            t.start()
            t.join(timeout=2)
            assert not t.is_alive(), f"quick edit {name} blocked on Work._one"
            assert isinstance(results[name], dict) and results[name]["change"] > 0, (name, results[name])
        # A mixed change (one quick + one non-quick) MUST wait for Work._one
        mixed = [
            {"do": "edit", "id": "ldr", "rev": now(web, "part", "ldr")["rev"], "set": {"note": "Mixed"}},
            {"do": "edit", "id": "night", "rev": now(web, "project", "night")["rev"], "set": {"goal": "Mixed goal."}},
        ]
        t_mixed = threading.Thread(target=run, args=("mixed", mixed))
        t_mixed.start()
        t_mixed.join(timeout=0.15)
        assert t_mixed.is_alive(), "mixed change must wait for Work._one"
    t_mixed.join(timeout=5)
    assert not t_mixed.is_alive() and isinstance(results["mixed"], dict)
    # _look rules are not lost: plan and shape edits are still refused
    assert "Leave plan out" in change(web, {"do": "edit", "id": "night", "rev": now(web, "project", "night")["rev"], "set": {"plan": {}}})[0]
    assert "newshape" in change(web, {"do": "edit", "id": "ldr", "rev": now(web, "part", "ldr")["rev"], "set": {"shape": {"ready": "pins", "n": 2}}})[0]


def test_which_changes_need_the_planner(web):
    """One quick field never takes another field with it, and anything that a layout can depend on is not quick."""
    deep = lambda id, fields: web.app.state.work._deep([{"do": "edit", "id": id, "rev": 1, "set": fields}])
    assert not deep("ldr", {"note": "a", "place": "b", "suggest": {}, "photo": "c", "count": "d"}) and not deep("night", {"archived": True})
    for field in ("fit", "pins", "care", "check", "name", "newshape", "shape"):
        assert deep("ldr", {field: "x"}) and deep("ldr", {"note": "a", field: "x"}), field
    for field in ("goal", "with", "nets", "stages", "plan", "note", "place"):  # A note of a part is quick, but a project has no such field
        assert deep("night", {field: "x"}) and deep("night", {"archived": True, field: "x"}), field
    assert deep("ldr", None) and deep("night", ["archived"]) and deep("new-in-this-change", {"fit": {}})


def test_each_fault_from_the_planner_stops_the_change(web, monkeypatch):
    work, real, jobs = web.app.state.work, web.app.state.work.engine.ask, []

    def faulty(where, fault):
        def ask(job):
            said = real(job)
            if job["do"] != "check" or bool(job["projects"]) != (where != "fits"):
                return said
            if where == "project":
                return {**said, "projects": {i: {**p, "wrong": [fault]} for i, p in said["projects"].items()}}
            return {**said, "wrong": [fault]}
        return ask

    for n, (where, action) in enumerate([("project", {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Bright."}}), ("change", {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Bright."}}),
                                         ("fits", {"do": "edit", "id": "r1000", "rev": 1, "set": {"fit": {"ohm": 1000}}})]):
        was = web.get("/api/workshop").json()
        monkeypatch.setattr(work.engine, "ask", faulty(where, f"Fault {n} here."))
        text, bad = change(web, action)
        assert bad and f"Not saved. Fault {n} here." in text, (where, text)
        assert web.get("/api/workshop").json() == was, where

    # Only a project on the desk keeps its layout in the planner
    monkeypatch.setattr(work.engine, "ask", lambda job: jobs.append((job["projects"], job["stay"])) or real(job) if job["do"] == "check" else real(job))
    assert not change(web, {"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "built"}})[1]
    assert not change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Bright."}}, {"do": "edit", "id": "timer", "rev": 1, "set": {"goal": "Tick."}})[1]
    assert jobs == [(["night"], ["night"]), (["timer"], [])]


def test_settled_is_bounded_and_ordinary_note_uses_engine_cache(web, monkeypatch):
    """Fix 1g: _settled raises Conflict when changes never stop, and succeeds quickly via engine cache after one quick edit."""
    work, store = web.app.state.work, web.app.state.store
    # 1. Ordinary note edit while a plan runs: second look hits the engine cache, so _run runs only once
    real_run, run_count = work.engine._run, []
    def counting_run(raw):
        run_count.append(raw)
        out = real_run(raw)
        if len(run_count) == 1:
            ldr = next(p for p in store.all()["part"] if p["id"] == "ldr")
            work.change("concurrent-note-1", "owner", "Note", [{"do": "edit", "id": "ldr", "rev": ldr["rev"], "set": {"note": "During plan"}}])
        return out
    monkeypatch.setattr(work.engine, "_run", counting_run)
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Bright."}})
    assert not bad, text
    assert len(run_count) == 1, "second look in _settled must hit engine cache after an unrelated note edit"
    assert now(web, "part", "ldr")["note"] == "During plan" and now(web, "project", "night")["goal"] == "Bright."

    # 2. Endless concurrent edits bound _settled and raise Conflict with a plain sentence
    calls = 0
    def always_bump():
        nonlocal calls
        calls += 1
        store.apply(f"bump-ref-{calls:06}", "owner", "Bump", [{"do": "add", "id": "ledr", "more": 1}])
        return ([], [], {})
    from pinbin.store import Conflict
    with pytest.raises(Conflict, match="kept arriving"):
        work._settled(always_bump, lambda *a: a)
    assert calls == 8


def test_per_project_engine_runs_sequential_timeout_names_project_and_higher_survives(web, monkeypatch):
    """Fix 2a: each project gets its own sequential engine run; timeout names the project and saves nothing; _higher survives Trouble."""
    work = web.app.state.work
    real_ask = work.engine.ask
    seen_jobs, active, max_active = [], 0, 0

    def spy_ask(job):
        nonlocal active, max_active
        active += 1
        max_active = max(max_active, active)
        try:
            if job["do"] == "check":
                seen_jobs.append(job["projects"])
            return real_ask(job)
        finally:
            active -= 1

    monkeypatch.setattr(work.engine, "ask", spy_ask)
    # Editing two projects in one change runs one project per engine call, sequentially
    text, bad = change(web,
                       {"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Glow."}},
                       {"do": "edit", "id": "timer", "rev": 1, "set": {"goal": "Tick."}})
    assert not bad, text
    assert seen_jobs == [["night"], ["timer"]] and max_active == 1

    # Timeout on the second project names it and saves nothing (including the first project!)
    def slow_second(job):
        if job["do"] == "check" and job["projects"] == ["timer"]:
            raise TimedOut("The planner took too long, so nothing was saved.")
        return real_ask(job)
    monkeypatch.setattr(work.engine, "ask", slow_second)
    text, bad = change(web,
                       {"do": "edit", "id": "night", "rev": 2, "set": {"goal": "Should roll back."}},
                       {"do": "edit", "id": "timer", "rev": 2, "set": {"goal": "Slow."}})
    assert bad and "Knob timer" in text and "timer" in text and "too long" in text
    assert now(web, "project", "night")["goal"] == "Glow." and now(web, "project", "timer")["goal"] == "Tick."

    # _higher: a Trouble on one project does not refuse the new model and still checks the next project
    higher_seen = []
    def fail_first_higher(job):
        if job["do"] == "check":
            higher_seen.append(job["projects"])
            if job["projects"] == ["night"]:
                raise TimedOut("slow")
        return real_ask(job)
    monkeypatch.setattr(work.engine, "ask", fail_first_higher)
    btn = now(web, "part", "btn")
    text, bad = change(web, {"do": "edit", "id": "btn", "rev": btn["rev"], "set": {"newshape": eye(10)}})
    assert not bad, text
    assert now(web, "part", "btn")["newshape"] == eye(10)
    assert ["night"] in higher_seen and ["timer"] in higher_seen


def test_engine_prints_stderr_even_when_exit_code_is_zero(tmp_path, capsys):
    """Fix 2b: engine.py prints stderr also when worker exits with code 0."""
    noisy = tmp_path / "noisy"
    noisy.write_text('#!/bin/sh\necho "TypeError: boom at agent.js:42" >&2\nprintf \'{"ok":true}\'\n')
    noisy.chmod(0o755)
    e = Engine(str(noisy))
    assert e.ask({"do": "check"}) == {"ok": True}
    assert "TypeError: boom at agent.js:42" in capsys.readouterr().out


def test_slim_workshop_for_tell_and_feasibility_is_byte_identical(web, monkeypatch):
    """Fix 2c: _tell and feasibility send only needed models/records and return byte-for-byte identical text."""
    from pinbin.mcp import _slim_workshop
    # Create a draft and an active build, plus an unused part with a large custom 3D model
    big_shape = {"from": {"title": "Invented", "text": "Unused."}, "size": [20, 20],
                 "items": [{"is": "box", "size": [20, 20, 4], "at": [0, 0, 0]}]}
    assert not change(web, {"do": "create", "kind": "part", "id": "big-unused",
                            "data": {"name": "Big unused module", "type": "Sensors", "newshape": big_shape}})[1]
    assert not change(web, {"do": "keep", "id": "big-unused", "rev": 1})[1]
    assert not change(web, R470, dim(), draft=True)[1]
    night_on_the_desk(web)
    full = web.app.state.store.all()
    engine = web.app.state.work.engine

    # Every sample project + the draft: byte-for-byte identical tell()
    draft_id = full["draft"][0]["id"]
    for pid in ("night", "timer", "meter", draft_id):
        slim = _slim_workshop(full, pid)
        unused_part = next(p for p in slim["part"] if p["id"] == "big-unused")
        assert "shape" not in unused_part and "newshape" not in unused_part
        # Breadboard model must stay for breadboard size
        assert "shape" in next(p for p in slim["part"] if p["id"] == "bread")
        t_full = engine.ask({"do": "tell", "workshop": full, "project": pid})
        t_slim = engine.ask({"do": "tell", "workshop": slim, "project": pid})
        assert t_slim == t_full, f"tell mismatch for {pid}"

    # Feasibility: inventory only and candidate ids across all methods, with an active build on the desk
    slim_f = _slim_workshop(full)
    assert "shape" not in next(p for p in slim_f["part"] if p["id"] == "big-unused")
    assert "shape" in next(p for p in slim_f["part"] if p["id"] == "bread")
    assert [p["id"] for p in slim_f["project"]] == ["night", "meter"]  # active build (night) + trial (meter), timer dropped
    for goal, ids, method in [
        ("A blinking light", [], "both"),
        ("A blinking light", ["uno", "bread", "ledr", "r220"], "breadboard"),
        ("A soldered gauge", ["pcb-a", "board-a", "r220", "ledr"], "solder"),
    ]:
        f_full = engine.ask({"do": "feasibility", "workshop": full, "goal": goal, "ids": ids, "method": method})
        f_slim = engine.ask({"do": "feasibility", "workshop": slim_f, "goal": goal, "ids": ids, "method": method})
        assert f_slim == f_full, f"feasibility mismatch for {(ids, method)}"
