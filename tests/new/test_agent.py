"""The agent's side: the protocol, the five tools, and what Pinbin refuses."""

import copy
import json

import pytest
from fastapi.testclient import TestClient

from pinbin.engine import Engine, Trouble
from pinbin.kinds import EXAMPLES
from pinbin.mcp import TOOLS, TOPICS
from pinbin.server import create_app
from pinbin.store import Store
from tests.new.sample import fill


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
    with TestClient(create_app(tmp_path, "", "")) as c:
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
    assert [t["name"] for t in listed] == ["guide", "look", "read", "change", "history"]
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
    text = good(web, "guide", topic="project")
    example = json.loads(text.split("```json\n")[1].split("```")[0])
    assert example == {k: v for k, v in EXAMPLES["night"].items() if k != "plan"}


def test_look_and_read(web):
    everything = good(web, "look")
    for x in ("PARTS", "SHOPPING LIST", "PROJECTS", "ledr | Red LED, 5 mm | Lights and sound | 5 | Drawer 2", "ledy | Yellow LED, 5 mm | Lights and sound | Some | Drawer 2 | on the shopping list: ordered",
              "aht | Air sensor | Sensors | 0 | details not checked", "night | Night light | not started", "kadran |"):
        assert x in everything, x
    red = good(web, "look", find="red led")
    assert "ledr" in red and "ledy" not in red.split("SHOPPING")[0] and "PROJECTS" not in red
    assert "SHOPPING" not in good(web, "look", kind="project") and "Nothing in the workshop" in good(web, "look", find="submarine")
    text = good(web, "read", ids=["ledy", "buy-1", "night", "kadran"])
    assert '"rev": 1' in text and "Used in: Night light (night)" in text and "1. [ ] Unplug everything (unplug-everything)" in text and "## Pins that Pinbin chose" in text and "# Kadran (kadran)" in text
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
    assert [p["id"] for p in web.get("/api/workshop").json()["project"]] == ["night", "timer"]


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
    assert bad and "Pinbin has its own numbers" in text
    text, bad = change(web, {"do": "create", "kind": "part", "id": "odd", "data": {"name": "Odd", "type": "Sensors", "fit": {"legs": []}}})
    assert bad and "legs must be a list" in text
    text, bad = change(web, {"do": "edit", "id": "ledy", "rev": 1, "set": {"place": "Drawer 3"}})
    assert not bad and "layout" not in text
    text, bad = change(web, {"do": "create", "kind": "project", "id": "kadran", "data": NIGHT})
    assert bad and "own files" in text


def test_the_page_uses_the_same_rules(web):
    r = web.post("/api/changes", json={"ref": "page-ref-01", "message": "Test", "actions": [{"do": "edit", "id": "night", "rev": 1, "set": {"board": "nano"}}]})
    assert r.status_code == 422 and "Arduino Uno" in r.json()["detail"]
    r = web.post("/api/changes", json={"ref": "page-ref-02", "message": "Test", "actions": [{"do": "edit", "id": "night", "rev": 1, "set": {"goal": "Light."}}]})
    assert r.status_code == 200 and set(r.json()) == {"change", "again", "workshop"}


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
    e, runs = Engine(), []
    monkeypatch.setattr(e, "_run", lambda raw: runs.append(raw) or b"1")
    for i in [*range(9), 8, 0]:
        e.ask({"n": i})
    assert len(runs) == 10 and len(e._known) == 8
    assert issubclass(Trouble, Exception)
