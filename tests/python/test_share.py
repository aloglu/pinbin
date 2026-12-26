"""Shared links: a visitor sees one part or one project, and nothing else of the workshop."""

import json
import re

import pytest
from fastapi.testclient import TestClient

from pinbin.server import create_app
from pinbin.share import needs, shown
from tests.sample import fill

TEAM = "https://team.example"
SECRET = "Never-show-this"


@pytest.fixture
def data(tmp_path):
    fill(tmp_path, True, True)
    return tmp_path


@pytest.fixture
def web(data, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(data, "", "")) as c:
        yield c


def inside(r):
    """The records that came with a page"""
    return json.loads(re.search(r'<script type="application/json" id="workshop">(.*?)</script>', r.text, re.S)[1])


def share(c, id):
    r = c.post(f"/api/links/{id}")
    assert r.status_code == 200
    return "/share/" + r.json()[id]


def change(c, *actions):
    change.n += 1
    r = c.post("/api/changes", json={"ref": f"share-test-{change.n:04}", "message": SECRET, "actions": list(actions)})
    assert r.status_code == 200, r.text
    return {r["id"]: r for k, l in r.json()["workshop"].items() if isinstance(l, list) for r in l}


change.n = 0
BUILD = {"do": "create", "kind": "build", "id": "build-night-1", "data": {"project": "night", "state": "building", "done": ["unplug-everything"]}}


def test_a_visitor_gets_no_private_field(web):
    now = change(web, {"do": "count", "id": "ledr", "was": 5, "now": 4321})
    change(web, {"do": "edit", "id": "ledr", "rev": now["ledr"]["rev"], "set": {"place": SECRET, "note": SECRET, "count": SECRET, "photo": SECRET + ".png"}},
           {"do": "edit", "id": "uno", "rev": now["uno"]["rev"], "set": {"place": SECRET, "note": SECRET, "count": SECRET, "photo": SECRET + ".png"}},
           {"do": "create", "kind": "buy", "id": "buy-99", "data": {"part": "ledr", "want": 1, "state": "buy", "note": SECRET}})
    for id, fields in (("ledr", {"id", "name", "type", "what", "care", "src", "pins", "shape", "fit"}), ("uno", {"id", "name", "type", "model", "what", "care", "check", "facts", "src", "pins", "shape", "fit"})):
        r = web.get(share(web, id))
        d = inside(r)
        assert SECRET not in r.text and "4321" not in json.dumps(d)
        assert [set(p) for p in d["part"]] == [fields] and d["guest"] == f"part-{id}"
        assert {k: d[k] for k in ("version", "buy", "project", "draft", "build")} == {"version": 0, "buy": [], "project": [], "draft": [], "build": []}
        assert set(d) == {"version", "part", "buy", "project", "draft", "build", "types", "guest"}  # Not the other links either


def test_a_visitor_of_a_project_gets_only_its_parts(web):
    change(web, BUILD)
    all_ = web.get("/api/workshop").json()
    assert len(all_["project"]) == 3 and all_["build"] and all_["draft"]
    for p in all_["project"]:
        r = web.get(share(web, p["id"]))
        d = inside(r)
        assert d["project"] == [{k: v for k, v in p.items() if k not in ("rev", "path", "trial")}]
        assert not d["build"] and not d["draft"] and not d["buy"] and d["guest"] == "project-" + p["id"]
        assert {o["part"] for o in p["with"].values()} | {p["board"]} <= {x["id"] for x in d["part"]} and "screw-1" not in r.text
        for x in d["part"]:
            assert not set(x) & {"owned", "count", "place", "note", "photo", "rev", "path", "check", "care"}


def test_a_new_field_stays_private():
    """Somebody adds a field to a part or a project later. It must not come out by itself."""
    now = {"part": [{"id": "a", "name": "A", "type": "Tools", "new": 1}], "project": [{"id": "p", "name": "P", "board": "a", "solder": [], "with": {}, "new": 1}]}
    assert "new" not in json.dumps([shown(now, "a"), shown(now, "p")])
    assert shown(now, "p")[1]["part"] == [{"id": "a", "name": "A", "type": "Tools"}]
    assert shown({**now, "part": []}, "p") is None  # One of its parts is gone
    assert shown(now, None) is None and shown(now, "x") is None


def test_what_a_project_needs():
    """Exactly these parts leave Pinbin with a project. tests/js/share.test.mjs compares them with what the page draws."""
    plan = {"wires": [{"k": "mm"}, {"k": "link"}, {"k": "mm"}]}
    assert needs({"board": "uno", "with": {"a": {"part": "ledr"}, "b": {"part": "ledr"}}, "plan": plan}, {}) == ["uno", "ledr", "bread", "usbb", "mm", "link"]
    assert needs({"board": "uno", "with": {}}, {}) == ["uno", "bread", "usbb"]
    assert needs({"board": "uno", "with": {}, "bread": "long"}, {}) == ["uno", "long", "usbb"]  # A project can name a longer breadboard
    small = {"small": {"fit": {"board": {"cable": "usbc"}}}, "copy": {"fit": {"like": "small"}}}  # A board names the cable for its own USB socket
    assert needs({"board": "small", "with": {}}, small) == ["small", "bread", "usbc"] and needs({"board": "copy", "with": {}}, small) == ["copy", "bread", "usbc", "small"]
    assert needs({"board": "pcb-a", "with": {"a": {"part": "board-a"}}, "solder": [1], "wire": "wire-a", "plan": plan}, {}) == ["pcb-a", "board-a", "wire-a"]
    # A part that takes its legs from another one needs that one too, once, and only if it is there
    lamp = {"board": "uno", "with": {"a": {"part": "lamp"}, "b": {"part": "ledr"}}, "solder": [1]}
    assert needs(lamp, {"lamp": {"fit": {"like": "ledr"}}, "ledr": {"fit": {}}}) == ["uno", "lamp", "ledr"] and needs({**lamp, "with": {"a": {"part": "lamp"}}}, {"lamp": {"fit": {"like": "gone"}}}) == ["uno", "lamp"]


def test_a_source_without_an_address_stays_private():
    """The checks of a project name a source by its row. So its row stays, and its words do not."""
    now = {"part": [{"id": "a", "name": "A", "type": "Tools", "src": [{"name": "My notes", "say": "Private", "url": ""}, {"name": "Sheet", "url": "https://x.example"}]}], "project": [{"id": "p", "name": "P", "board": "a", "solder": [], "with": {}}]}
    assert shown(now, "p")[1]["part"][0]["src"] == [{"name": ""}, {"name": "Sheet", "url": "https://x.example"}]


def test_the_page_of_a_visitor(web):
    now = change(web, {"do": "create", "kind": "part", "id": "bad", "data": {"name": 'A "bad" <b>&amp; name', "type": "Tools", "what": "It has a [[resistor]] and two [[LED|lights]]."}})
    r = web.get(share(web, "bad"))
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store" and "noindex" in r.headers["x-robots-tag"]
    assert "<title>A &quot;bad&quot; &lt;b&gt;&amp;amp; name · Pinbin</title>" in r.text and 'content="It has a resistor and two lights."' in r.text
    assert "webmanifest" not in r.text and now["bad"]["path"] not in r.text
    files = re.findall(r'<(?:script|link)[^>]* (?:src|href)="(/[^"]+)"', r.text)
    assert len(files) > 20 and all(f.startswith("/share/static/v-") for f in files)  # Cloudflare lets a visitor see only what is under /share/
    for f in files:
        a = web.get(f)
        assert a.status_code == 200 and "immutable" in a.headers["cache-control"], f


def test_a_link_can_stop(web):
    at = share(web, "ledr")
    assert share(web, "ledr") == at and len(at) == len("/share/") + 22  # The same link again, and nobody can guess it
    assert inside(web.get("/"))["links"] == web.get("/api/links").json() == {"ledr": at.rsplit("/", 1)[1]}
    other = share(web, "uno")
    assert "ledr" not in web.delete("/api/links/ledr").json()
    for path in (at, "/share/", "/share/x", "/share/static", at + "x", at[:-1]):
        r = web.get(path)
        assert r.status_code == 404 and "Red LED" not in r.text, path
    assert "This link does not work" in web.get(at).text and web.get(other).status_code == 200
    assert share(web, "ledr") != at  # The old link stays dead


def test_what_nobody_can_share(web):
    change(web, BUILD)
    for id in ("nothing", "buy-1", web.get("/api/workshop").json()["draft"][0]["id"], BUILD["id"]):
        assert web.post(f"/api/links/{id}").status_code == 404, id
    assert web.get("/api/links").json() == {}
    assert web.post("/api/links/ledr", headers={"sec-fetch-site": "cross-site"}).status_code == 403


def test_something_that_is_gone(web):
    at = share(web, "box")
    rev = next(p for p in web.get("/api/workshop").json()["part"] if p["id"] == "box")["rev"]
    change(web, {"do": "remove", "id": "box", "rev": rev})
    assert web.get(at).status_code == 404


def test_a_restore_and_a_backup_leave_the_links_alone(web, data):
    at = share(web, "ledr")
    file = web.get("/api/backup").content
    assert at.rsplit("/", 1)[1].encode() not in file
    web.delete("/api/links/ledr")
    new = share(web, "uno")
    web.post(f"/api/restore/{web.post('/api/restore', content=file).json()['id']}")
    assert web.get(at).status_code == 404 and web.get(new).status_code == 200
    with TestClient(create_app(data, "", "")) as again:  # Also after a new start
        assert again.get(new).status_code == 200


def test_only_shared_links_are_open(data, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(data, "", "")) as c:
        at = share(c, "ledr")
    monkeypatch.delenv("PINBIN_OPEN")
    with TestClient(create_app(data, TEAM, "pinbin")) as c:
        page = c.get(at)
        assert page.status_code == 200 and c.get(re.search(r'src="(/share/static/[^"]+)"', page.text)[1]).status_code == 200
        for path in ("/", "/share", "/shared/x", "/Share/x", "/parts/red-led-5-mm", "/api/workshop", "/api/links", "/api/backup", "/api/history", "/photos/sample.png", "/static/index.html"):
            assert c.get(path).status_code == 401, path
        for path in ("/share/../api/workshop", "/share/%2e%2e/api/workshop", "/share/..%2fapi%2fworkshop", "/share//api/workshop", "/share/static/../../api/workshop",
                     "/share/static/%2e%2e/%2e%2e/server.py", "/share/static/..%2f..%2fpinbin.db"):
            r = c.get(path)
            assert r.status_code in (401, 404) and "ledr" not in r.text, path
        for host in ("x/share/y?", "x/healthz?", "/share/"):  # The sender chooses this header
            assert c.get("/api/workshop", headers={"host": host}).status_code in (400, 401), host
        for ask in (c.post, c.put, c.delete, c.patch):
            assert ask(at).status_code == 401 and ask("/api/links/ledr").status_code == 401
