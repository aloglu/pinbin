"""The agent's side: the protocol, the five tools, and what Pinbin refuses."""

import copy
import json

import pytest
from fastapi.testclient import TestClient

from pinbin.engine import Engine, Trouble
from pinbin.kinds import EXAMPLES
from pinbin.mcp import INSTRUCTIONS, TOOLS, TOPICS
from pinbin.server import create_app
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
    text = good(web, "guide", topic="part")  # The person must hear early that a photo is not good enough
    assert "look at them first, before any other work" in text and "Say which photo you need again" in text and "Never guess" in text and "85.6 × 54 mm" in text
    assert "ask for that photo again" in INSTRUCTIONS
    text = good(web, "guide", topic="project")
    example = json.loads(text.split("```json\n")[1].split("```")[0])
    assert example == {k: v for k, v in EXAMPLES["night"].items() if k != "plan"}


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
              "aht | Air sensor | Sensors | 0 | details not checked", "night | Night light | not started", "kadran |"):
        assert x in everything, x
    red = good(web, "look", find="red led")
    assert "ledr" in red and "ledy" not in red.split("TO BUY")[0] and "PROJECTS" not in red
    assert "TO BUY" not in good(web, "look", kind="project") and "Nothing in the workshop" in good(web, "look", find="submarine")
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
    assert [p["id"] for p in web.get("/api/workshop").json()["project"]] == ["night", "timer", "kadran"]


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


def test_a_project_on_a_board_for_solder(web):
    """Its words can change. Its layout stays, because Pinbin cannot plan another one yet."""
    r = now(web, "project", "kadran")
    text, bad = change(web, {"do": "edit", "id": "kadran", "rev": 1, "set": {"goal": "A clock for the desk."}})
    assert not bad and "kadran" in text and now(web, "project", "kadran") == {**r, "rev": 2, "goal": "A clock for the desk."}
    parts = copy.deepcopy(r["with"])
    parts["xiao"]["legs"]["D7"], parts["xiao"]["legs"]["D9"] = "KNOB_DT", "KNOB_CLK"
    text, bad = change(web, {"do": "edit", "id": "kadran", "rev": 2, "set": {"with": parts}})
    assert bad and "cannot plan a board for solder yet" in text and now(web, "project", "kadran")["rev"] == 2
    data = {k: v for k, v in r.items() if k not in ("id", "rev", "path", "plan")}
    text, bad = change(web, {"do": "create", "kind": "project", "id": "clock", "data": {**data, "name": "Clock"}})
    assert bad and "cannot plan a new board for solder yet" in text
    for id in ("pb", "wire-30", "slide"):  # The board, the wire, and a part of it
        text, bad = change(web, {"do": "remove", "id": id, "rev": 1})
        assert bad and "Kadran uses it" in text, id
    text, bad = change(web, {"do": "edit", "id": "night", "rev": 1, "set": {"code": ""}})
    assert bad and "setup and loop" in text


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
    assert "http://testserver/drafts/dim-light\n" in text and "# Dim light" in text and "State: Draft" in text and "With 470 Ω" in text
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
    assert change(web, {"do": "keep", "id": id, "rev": 4})[0] == f"{id} is not a draft"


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
                          ([{"do": "keep", "id": "draft-9", "rev": 1}], "keep as the only action"), ([{**ok, "set": {"board": "nano"}}], "Arduino Uno"), ([{**ok, "set": {"plan": {}}}], "Leave plan out")):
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
    send = {"do": "count", "id": "aht", "was": 0, "now": 2}
    assert not change(web, send)[1] and ids("not-checked") == ["aht"]
    photo, place = ids("no-photo"), ids("no-place")
    assert "uno" not in photo and "uno" in place and "lcd" in photo and "lcd" not in place
    assert "ledy" in photo and "ledy" not in place  # Owned, but not counted
    assert "pb" not in photo + place  # Not here yet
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
