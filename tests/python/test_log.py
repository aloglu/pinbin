"""The page History: the changes of the records and every other event, in one list. A stranger cannot fill it, an agent cannot read it, and it holds no secret."""

import json
import sqlite3
import time
from datetime import datetime, timedelta, timezone

import pytest
from test_backup import add, restore, web  # noqa: F401
from test_keys import LAMP, URL, Device, alone, app, browser, first, new_code, sign_in  # noqa: F401
from test_oauth import allow, connected, question, register, renew, swap, two  # noqa: F401

from pinbin import log as module
from pinbin.log import Log, everything
from pinbin.server import create_app
from pinbin.store import Store


def log(c, **q):
    r = c.get("/api/log", params=q)
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store", r.text
    return r.json()


def events(c):
    """The oldest first, without the number and the time"""
    return [{k: v for k, v in e.items() if k not in ("event", "at")} for e in reversed(log(c, limit=1000)["rows"]) if "event" in e]


def test_passkeys_and_sign_ins(app, tmp_path):  # noqa: F811
    with browser(app) as c, browser(app) as phone:
        d = first(c, tmp_path)
        assert events(c) == [{"what": "code made"}, {"what": "passkey added", "name": "Phone"}]
        assert sign_in(phone, d).status_code == 200 and phone.post("/api/sign-out", json={}).status_code == 200
        assert events(c)[2:] == [{"what": "signed in", "name": "Phone"}, {"what": "signed out", "name": "Phone"}]
        one = c.get("/api/keys").json()["passkeys"][0]["id"]
        for name in ("Phone", "My phone"):  # The same name again is no change
            assert c.patch(f"/api/passkeys/{one}", json={"name": name}).status_code == 200
        other = c.post("/api/passkeys", json={"code": "", "name": " Old  laptop ", "credential": Device().make(c.post("/api/passkeys/ask", json={"code": ""}).json())}).json()["passkeys"][1]["id"]
        assert c.delete(f"/api/passkeys/{other}").status_code == 200 and c.delete(f"/api/passkeys/{other}").status_code == 404 and c.delete(f"/api/passkeys/{one}").status_code == 422
        assert c.patch("/api/passkeys/x", json={"name": "x"}).status_code == 404
        assert events(c)[4:] == [{"what": "passkey renamed", "was": "Phone", "name": "My phone"}, {"what": "passkey added", "name": "Old laptop"}, {"what": "passkey removed", "name": "Old laptop"}]
        phone.post("/api/sign-out", json={})  # It is out already
        assert len(events(c)) == 7


def test_refused_tries_of_a_day_are_one_event(app, tmp_path, monkeypatch):  # noqa: F811
    with browser(app) as c, browser(app) as stranger:
        first(c, tmp_path)
        for _ in range(3):
            assert sign_in(stranger, Device()).status_code == 403
        assert stranger.post("/api/passkeys/ask", json={"code": "1234 5678"}).status_code == 403 and stranger.post("/api/sign-in", json={"credential": "x"}).status_code == 403
        e = events(c)[2:]
        assert [(x["what"], x["tries"]) for x in e] == [("sign-in refused", 5)] and set(e[0]) == {"what", "tries", "last"}
        assert stranger.get("/api/log").status_code == 401
    l, at = Log(tmp_path / "other.db"), ["2026-12-24T10:00:00Z"]
    monkeypatch.setattr(module, "_now", lambda: at[0])
    l.refused()
    l.refused()  # Long ago for the clock of the computer, so each one is new
    assert [e["tries"] for e in l.events()] == [1, 1]


def test_agents(two):  # noqa: F811
    c, agent = two
    client, a = connected(c, agent)
    allow(c, question(client), yes=False)
    assert events(c)[2:] == [{"what": "agent allowed", "name": "Claude", "site": "claude.ai"}, {"what": "agent refused", "name": "Claude", "site": "claude.ai"}]
    assert c.delete(f"/api/agents/{c.get('/api/keys').json()['agents'][0]['id']}").status_code == 200 and c.delete("/api/agents/99").status_code == 404
    assert events(c)[4:] == [{"what": "agent removed", "name": "Claude"}]
    code = allow(c, question(client)).split("code=")[1].split("&")[0]
    assert swap(agent, client, code).status_code == 200 and swap(agent, client, code).status_code == 400  # Somebody has a copy of the code
    assert [e["what"] for e in events(c)[5:]] == ["agent allowed", "agent stopped"]


def test_an_agent_that_did_not_come_back(app, tmp_path):  # noqa: F811
    from pinbin.keys import Keys
    k = Keys(tmp_path / "access.db", URL)
    k.save_tokens(k.allow_agent("Old", "", "o"), "x", -1, "y", -1)
    k.all()
    k.all()
    assert [(e["what"], e["name"]) for e in k.log.events()] == [("agent expired", "Old"), ("agent allowed", "Old")]


def test_access_db_uses_wal_and_rolls_back_on_error(tmp_path):
    from pinbin.log import tx
    l = Log(tmp_path / "access.db")
    assert l._db.execute("PRAGMA journal_mode").fetchone()[0].lower() == "wal"
    assert l._db.execute("PRAGMA busy_timeout").fetchone()[0] == 5000
    with pytest.raises(RuntimeError):
        with tx(l._db):
            l._add("sign-in refused", {"tries": 1, "last": "2026-12-27T00:00:00Z"})
            raise RuntimeError("boom")
    assert not l._db.in_transaction and l.events() == []
    l.refused()
    assert len(l.events()) == 1


def test_a_change_says_which_agent_made_it(two):  # noqa: F811
    c, agent = two
    client, a = connected(c, agent)

    def call(tool, **args):
        r = agent.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args}}, headers={"authorization": f"Bearer {a['access_token']}"}).json()["result"]
        assert not r["isError"], r
        return r["content"][0]["text"]
    call("change", **LAMP)
    c.post("/api/sign-out", json={})
    said = call("history")
    assert json.loads(said)["actor"] == "agent Claude"
    for private in ("Phone", "signed", "allowed", "claude.ai"):
        assert private not in said


def test_links_and_backups(web):  # noqa: F811
    web.post("/api/links/ledr")
    key = web.post("/api/links/ledr").json()["ledr"]  # The same link again is nothing new
    assert web.post("/api/links/nothing").status_code == 404
    web.delete("/api/links/ledr")
    web.delete("/api/links/ledr")
    led = {"record": "ledr", "on": "ledr", "of": "part", "name": "Red LED, 5 mm"}
    assert events(web) == [{"what": "link started", **led}, {"what": "link stopped", **led}]
    file = web.get("/api/backup").content
    before = web.get("/api/history?limit=1").json()[0]["at"]
    add(web, 3)
    assert restore(web, file)[1].status_code == 200
    now, e = log(web), events(web)
    n = web.get("/api/history?limit=1").json()[0]["id"]
    assert e[2:] == [{"what": "backup saved"}, {"what": "restored", "change": n, "until": before}]
    assert n not in [r.get("id") for r in now["rows"]] and "Restored from a file" not in json.dumps(now)  # One row for it is enough
    assert key not in json.dumps(now)


def test_the_list_in_pages_and_its_order(tmp_path, monkeypatch):
    from pinbin import store as other
    s, l, at = Store(tmp_path / "p.db"), Log(tmp_path / "access.db"), [""]
    monkeypatch.setattr(other, "_now", lambda: at[0])
    monkeypatch.setattr(module, "_now", lambda: at[0])
    assert everything(s, l) == {"rows": [], "next": None}
    for i in range(12):
        at[0] = f"2026-12-25T10:{i:02}:00Z"
        if i % 3 == 1:
            l.note("signed in", name=f"n{i}")
        else:
            s.apply(f"log-test-{i}", "owner", f"m{i}", [{"do": "create", "kind": "part", "id": f"p{i}", "data": {"name": f"x{i}", "type": "Tools"}}])
    names = lambda r: [x.get("message") or x["name"] for x in r["rows"]]  # noqa: E731
    want = [f"n{i}" if i % 3 == 1 else f"m{i}" for i in reversed(range(12))]
    for size in (1, 2, 5, 11, 12, 13):
        got, q = [], {}
        for _ in range(20):
            r = everything(s, l, size, **q)
            got += names(r)
            q = r["next"]
            if not q:
                break
        assert got == want and not q, size


def test_what_the_page_gets_of_a_change(tmp_path):
    s, l, n = Store(tmp_path / "p.db"), Log(tmp_path / "access.db"), iter(range(99))

    def do(*actions, message="Test"):
        return s.apply(f"log-test-{next(n)}", "owner", message, list(actions))["change"]

    def last():
        return everything(s, l, 1)["rows"][0]
    do({"do": "create", "kind": "part", "id": "led", "data": {"name": "LED", "type": "Tools"}}, {"do": "create", "kind": "buy", "id": "b", "data": {"part": "led", "want": 2, "state": "ordered"}})
    do({"do": "edit", "id": "b", "rev": 1, "set": {"state": "arrived"}}, {"do": "add", "id": "led", "more": 2})
    assert [(d["kind"], d["on"], d["of"], d["name"]) for d in last()["did"]] == [("buy", "led", "part", "LED"), ("part", "led", "part", "LED")]  # Both are about the part
    x = do({"do": "edit", "id": "led", "rev": 1, "set": {"what": "a" * 61, "place": "b" * 60, "facts": [{"name": "Color", "value": "red"}]}}, message="Wrote it")
    assert last()["did"][0]["set"] == {"what": [None, True], "place": [None, "b" * 60], "facts": [None, True]}
    do({"do": "undo", "change": x}, message="Undo")
    assert last()["message"] == "Undo: Wrote it" and s.history(limit=1)[0]["message"] == "Undo"
    do({"do": "remove", "id": "b", "rev": 2}, {"do": "remove", "id": "led", "rev": 3})
    assert last()["did"][1]["name"] == "LED" and s.called("led") == {"on": "led", "of": "part", "name": "LED"} and s.called("nothing") is None  # Also when it is gone


def test_what_was_there_before_the_list(tmp_path):
    """A Pinbin from before 25 December 2026 has passkeys, agents and links, but no events."""
    c = sqlite3.connect(tmp_path / "access.db")
    c.executescript("""CREATE TABLE passkeys (id TEXT, name TEXT, made INTEGER); CREATE TABLE agents (id INTEGER, name TEXT, made INTEGER); CREATE TABLE allowed (agent INTEGER, client TEXT, site TEXT);
        CREATE TABLE links (record TEXT, key TEXT, at TEXT);
        INSERT INTO passkeys VALUES ('secret-id', 'Phone', 1798106400); INSERT INTO agents VALUES (1, 'Claude', 1798106460), (2, 'Not allowed', 1); INSERT INTO allowed VALUES (1, 'secret-client', 'claude.ai');
        INSERT INTO links VALUES ('ledr', 'secret-key', '2026-12-24T10:00:30Z')""")
    c.commit()
    c.close()
    for _ in range(2):  # Only once
        got = Log(tmp_path / "access.db").events()
        assert [(e["at"], e["what"]) for e in got] == [("2026-12-24T10:01:00Z", "agent allowed"), ("2026-12-24T10:00:30Z", "link started"), ("2026-12-24T10:00:00Z", "passkey added")]
        assert "secret" not in json.dumps(got) and (got[0]["name"], got[0]["site"], got[1]["record"], got[2]["name"]) == ("Claude", "claude.ai", "ledr", "Phone")


@pytest.mark.parametrize("q", ["limit=0", "limit=1001", f"changes={10**30}", f"events={10**30}"])
def test_wrong_questions(web, q):  # noqa: F811
    assert web.get("/api/log?" + q).status_code == 422


def test_a_build_and_a_draft_are_about_their_project(web):  # noqa: F811
    s, n = web.app.state.store, iter(range(99))

    def do(*actions):
        r = web.post("/api/changes", json={"ref": f"log-build-{next(n)}", "message": "Test", "actions": list(actions)})
        assert r.status_code == 200, r.text
        return log(web, limit=1)["rows"][0]["did"][0]

    def draft(**data):
        r = web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "change", "arguments": {"ref": f"log-draft-{next(n)}", "message": "Test", "draft": True, "actions": [data]}}}).json()["result"]
        assert not r["isError"], r
        return log(web, limit=1)["rows"][0]["did"][0]
    night = next(p for p in web.get("/api/workshop").json()["project"] if p["id"] == "night")
    for b in web.get("/api/workshop").json()["build"]:
        do({"do": "remove", "id": b["id"], "rev": b["rev"]})
    d = do({"do": "create", "kind": "build", "id": "build-new", "data": {"project": "night", "state": "building", "done": ["a", "b"]}})
    assert (d["kind"], d["on"], d["of"], d["name"]) == ("build", "night", "project", night["name"])
    assert do({"do": "edit", "id": "build-new", "rev": 1, "set": {"done": []}})["set"] == {"done": [2, None]}  # All steps are cleared
    assert do({"do": "edit", "id": "build-new", "rev": 2, "set": {"done": ["a", "b", "c"]}})["set"] == {"done": [None, 3]}
    d = draft(do="edit", id="night", rev=night["rev"], set={"goal": "A light."})
    assert (d["kind"], d["on"], d["of"], d["name"]) == ("draft", "night", "project", night["name"])
    data = {k: v for k, v in night.items() if k not in ("id", "rev", "path", "plan", "at")}
    d = draft(do="create", kind="project", id="other", data={**data, "name": "Other light"})
    assert d["of"] == "draft" and d["on"] == d["id"] and d["name"] == "Other light"  # Its project does not exist yet
    assert s.called(d["id"])["name"] == "Other light"


def test_a_suggested_place_is_enough(tmp_path):
    s, l = Store(tmp_path / "p.db"), Log(tmp_path / "access.db")
    s.apply("log-sug-1", "owner", "Test", [{"do": "create", "kind": "part", "id": "led", "data": {"name": "LED", "type": "Tools"}},
                                           {"do": "create", "kind": "organizer", "id": "desk", "data": {"name": "Desk", "rows": [[{"name": "A1"}]]}}])
    s.apply("log-sug-2", "agent", "Test", [{"do": "edit", "id": "led", "rev": 1, "set": {"suggest": {"place": "Desk, A1", "why": "It is near the other lamps"}}}])
    assert everything(s, l, 1)["rows"][0]["did"][0]["set"] == {"suggest": [None, {"place": "@desk/1"}]}


def test_the_time_of_an_event_is_the_time_of_the_world(tmp_path, monkeypatch):
    monkeypatch.setenv("TZ", "Asia/Tokyo")  # Nine hours ahead
    time.tzset()
    try:
        l = Log(tmp_path / "access.db")

        def ago(at):
            return abs((datetime.now(timezone.utc) - datetime.strptime(at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)).total_seconds())
        l.refused()
        first_try = l.events()[0]
        assert first_try["last"] == first_try["at"] and ago(first_try["at"]) < 5
        for hours, many in ((23, 1), (25, 2)):  # A try within 24 hours joins the first one, and a later one is new
            at = (datetime.now(timezone.utc) - timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M:%SZ")
            l._db.execute("UPDATE events SET at = ?, about = ?", (at, json.dumps({"tries": 1, "last": at})))
            l.refused()
            now = l.events()
            assert len(now) == many and ago(now[0]["last"]) < 5 and now[0]["tries"] == 3 - many
    finally:
        monkeypatch.undo()
        time.tzset()


def test_an_older_link_gets_its_name_and_a_change_comes_first_in_the_same_second(tmp_path, monkeypatch):
    from pinbin import store as other
    s, l = Store(tmp_path / "p.db"), Log(tmp_path / "access.db")
    monkeypatch.setattr(other, "_now", lambda: "2026-12-25T10:00:00Z")
    monkeypatch.setattr(module, "_now", lambda: "2026-12-25T10:00:00Z")
    l.note("link started", record="led")
    l.note("link started", record="gone")
    n = s.apply("log-same-1", "owner", "Test", [{"do": "create", "kind": "part", "id": "led", "data": {"name": "LED", "type": "Tools"}}])["change"]
    change, gone, led = everything(s, l)["rows"]
    assert change["id"] == n and gone["record"] == "gone" and "name" not in gone and (led["on"], led["of"], led["name"]) == ("led", "part", "LED")


def test_two_rows_that_fill_the_page_are_the_end_of_it_and_an_older_restore_stays(tmp_path):
    s, l = Store(tmp_path / "p.db"), Log(tmp_path / "access.db")
    n = s._db.execute("INSERT INTO changes (ref, actor, message, body, at) VALUES ('old-restore', 'owner', 'Restored from a file', '', '2026-12-24T10:00:00Z')").lastrowid
    l.note("signed in", name="Phone")
    r = everything(s, l, 2)
    assert [x.get("message") or x["what"] for x in r["rows"]] == ["signed in", "Restored from a file"] and r["next"] is None  # From before the events, so nothing else tells about it
    l.note("restored", change=n)
    assert [x["what"] for x in everything(s, l)["rows"]] == ["restored", "signed in"]
