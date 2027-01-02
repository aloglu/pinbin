"""The web server: who may come in, what it answers, and that the page starts complete."""

import base64
import json
import re
import shutil
import struct
import time
from urllib.parse import urljoin

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from pinbin import server
from pinbin.server import create_app

LAMP = {"do": "create", "kind": "part", "id": "lamp", "data": {"name": "Red</script>\u2028LED", "type": "Lights and sound"}}
TEAM = "https://team.example"


@pytest.fixture
def web(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path, "", ""), base_url="http://localhost") as c:
        yield c


def send(c, *actions, ref="web-ref-0001", **k):
    return c.post("/api/changes", json={"ref": ref, "message": "Test", "actions": list(actions)}, **k)


def test_change_and_read(web, tmp_path):
    r = send(web, LAMP)
    assert r.status_code == 200 and r.json()["change"] == 1 and r.json()["workshop"]["part"][0]["id"] == "lamp"
    assert web.get("/api/workshop").json()["version"] == 1
    assert web.get("/api/workshop?since=1").status_code == 204 and web.get("/api/workshop?since=0").status_code == 200
    h = web.get("/api/history?record=lamp").json()
    assert h[0]["actor"] == "owner" and web.get("/api/history?limit=0").status_code == 422
    assert web.get("/healthz").json() == {"version": 1}
    assert len(list((tmp_path / "backups").iterdir())) == 0  # The copy of today is made before the next change
    assert send(web, LAMP).json()["again"] is True
    send(web, {"do": "add", "id": "lamp", "more": 1}, ref="web-ref-0002")
    assert len(list((tmp_path / "backups").iterdir())) == 1


def test_errors_say_why(web):
    send(web, LAMP)
    for status, a in ((409, LAMP), (404, {"do": "add", "id": "none", "more": 1}), (422, {"do": "add", "id": "lamp", "more": "1"})):
        r = send(web, a, ref=f"web-ref-e{status}")
        assert r.status_code == status and len(r.json()["detail"]) > 10
    for raw in (b"{", b"[]", b'{"ref":"12345678"}', b'"' + b"x" * 1_000_001 + b'"'):
        assert web.post("/api/changes", content=raw).status_code == 422


def test_input_that_nobody_can_save_gets_an_answer(web):
    """Each of these was once an error of the server, and the page then tried it again for ever."""
    part = {"name": "Lamp", "type": "Tools"}
    row = {"part": "lamp", "want": 1, "state": "buy"}
    assert send(web, {**LAMP, "data": part}).status_code == 200
    for i, (status, a) in enumerate((
        (422, {"do": "create", "kind": ["part"], "id": "a", "data": part}), (422, {"do": "create", "kind": "part", "id": "a", "data": {**part, "name": "Half \ud83d"}}),
        (404, {"do": "undo", "change": 10**30}), (404, {"do": "undo", "change": -1}), (422, {"do": "undo", "change": True}),
        (422, {"do": "create", "kind": "part", "id": "a", "data": {**part, "name": "A", "fit": {"ohm": 10**400}}}),
        (422, {"do": "create", "kind": "part", "id": "a", "data": {**part, "name": "A", "fit": {"ohm": -5}}}),
        (422, {"do": "create", "kind": "part", "id": "a", "data": {**part, "name": "A", "fit": {"ohm": 0.5}}}),
        *((422, {"do": "create", "kind": "buy", "id": "b", "data": {**row, "link": link}}) for link in ("https://[abc", "https://a b.com", "https://:80", "https://a.com:99999", "https://a<b.com", "https://a%zz.com")),
        *((200, {"do": "create", "kind": "buy", "id": f"b{n}", "data": {**row, "link": link}}) for n, link in enumerate(("https://shop.example:8443/a?b=c d", "https://müller.example/ä", "http://192.168.1.2/"))),
    )):
        r = web.post("/api/changes", content=json.dumps({"ref": f"web-ref-x{i}", "message": "Test", "actions": [a]}))
        assert r.status_code == status and (status == 200 or len(r.json()["detail"]) > 10), (a, r.text)
    deep = b"[" * 100_000
    assert web.post("/api/changes", content=deep).status_code == 422 and web.post("/mcp", content=deep).status_code == 400
    assert web.get(f"/api/history?before={10**30}").status_code == 422 and web.get(f"/api/workshop?since={10**30}").status_code == 200


def test_the_page_starts_with_the_workshop_in_it(web):
    bad = "</script><script>alert(1)</script><!--"
    send(web, {**LAMP, "data": {**LAMP["data"], "note": bad}})
    r = web.get("/")
    assert r.status_code == 200 and "script-src 'self'" in r.headers["content-security-policy"] and bad not in r.text
    d = json.loads(re.search(r'<script type="application/json" id="workshop">(.*?)</script>', r.text, re.S)[1])
    assert d["build"] == [] and d["part"][0]["name"] == LAMP["data"]["name"] and d["part"][0]["note"] == bad and "Sensors" in d["types"]


def test_the_page_names_every_module(web):
    """The browser gets all modules at once, and not one after the other."""
    names = set(re.findall(r'<link rel="modulepreload" href="/static/v-\w+/(js/[^"]+)"', web.get("/").text))
    files = {str(f.relative_to(server.STATIC)) for f in (server.STATIC / "js").rglob("*.js")}
    assert names == files - {"js/app.js", "js/theme.js", "js/sign-in.js", "js/allow.js"}  # The first two have a script tag, and the last two are for other pages


def test_the_page_uses_every_module():
    """A module that nothing imports does nothing. Once, this was the one that turns the models."""
    js = server.STATIC / "js"
    used = [js / "app.js", js / "theme.js", js / "sign-in.js", js / "allow.js"]
    for f in used:
        used += {(f.parent / m).resolve() for m in re.findall(r"""(?:from|import)\s*\(?["'](\.[^"']+)["']""", f.read_text())} - set(used)
    assert {f.resolve() for f in js.rglob("*.js")} <= {f.resolve() for f in used}


def test_pinbin_on_the_home_screen(web):
    """The phone needs a manifest and icons. Safari asks for its icon without the sign-in, so that one is inside the page."""
    page = web.get("/").text
    at = re.search(r'<link rel="manifest" href="([^"]+)" crossorigin="use-credentials"', page)[1]
    r = web.get(at)
    assert r.headers["content-type"] == "application/manifest+json"
    m = r.json()
    assert m["display"] == "standalone" and m["start_url"] == m["scope"] == "/"
    sizes = []
    for i in m["icons"]:
        png = web.get(urljoin(at, i["src"])).content
        assert png[:8] == b"\x89PNG\r\n\x1a\n" and "x".join(str(n) for n in struct.unpack(">II", png[16:24])) == i["sizes"]
        sizes.append((i["sizes"], i.get("purpose", "any")))
    assert {("192x192", "any"), ("512x512", "any"), ("512x512", "maskable")} == set(sizes)
    inside = base64.b64decode(re.search(r'<link rel="apple-touch-icon" href="data:image/png;base64,([^"]+)"', page)[1])
    assert inside == (server.STATIC / "icons" / "icon-180.png").read_bytes() and struct.unpack(">II", inside[16:24]) == (180, 180)


def test_files(web, tmp_path):
    (tmp_path / "photos" / "a.webp").write_bytes(b"x")
    assert web.get("/photos/a.webp").content == b"x"
    for p in ("/photos/../pinbin.db", "/photos/%2e%2e/pinbin.db", "/static/../server.py", "/static/%2e%2e/server.py", "/pinbin.db"):
        assert web.get(p).status_code == 404, p


def test_a_new_pinbin_never_gets_an_old_file(web, tmp_path, monkeypatch):
    """A browser or a server on the way can keep a file. So the page names exactly the files that belong to it."""
    copy = tmp_path / "static"
    shutil.copytree(server.STATIC, copy)
    monkeypatch.setattr(server, "STATIC", copy)
    with TestClient(create_app(tmp_path), base_url="http://localhost") as c:
        def names():
            r = c.get("/")
            assert r.headers["cache-control"] == "no-store"
            return re.findall(r'(?:src|href)="(/static/[^"]+)"', r.text)
        old = names()
        assert len(old) > 20 and all(re.match(r"/static/v-[0-9a-f]{12}/\w", n) for n in old)
        for n in old:
            r = c.get(n)
            assert r.status_code == 200 and "immutable" in r.headers["cache-control"], n
        v = old[0].split("/")[2]
        for since in (-1, c.get("/healthz").json()["version"]):
            assert c.get(f"/api/workshop?since={since}").headers["x-pinbin"] == v
        (copy / "js" / "page.js").write_text("// Another version")
        new = names()
        assert not set(old) & set(new) and c.get("/api/workshop").headers["x-pinbin"] == new[0].split("/")[2]
        # A page that was open before still gets its files, but nobody keeps them under the old name
        assert c.get(next(n for n in old if n.endswith("/page.js"))).headers["cache-control"] == "no-store"
        for n in ("/static/js/page.js", new[0] + "x", f"/static/{v}/../server.py"):
            assert "immutable" not in c.get(n).headers.get("cache-control", ""), n


def test_another_website_cannot_change_anything(web):
    for h in ({"sec-fetch-site": "cross-site"}, {"sec-fetch-site": "same-site"}, {"origin": "https://bad.example"}, {"origin": "null"}):
        assert send(web, LAMP, headers=h).status_code == 403, h
    assert send(web, LAMP, headers={"sec-fetch-site": "same-origin", "origin": "http://localhost"}).status_code == 200


def test_it_does_not_start_open_by_mistake(tmp_path, monkeypatch):
    monkeypatch.delenv("PINBIN_OPEN", raising=False)
    for team, aud in (("", ""), (TEAM, ""), ("", "x"), ("http://team.example", "x")):
        with pytest.raises(RuntimeError):
            create_app(tmp_path, team, aud)


def test_only_with_a_good_proof(tmp_path, monkeypatch):
    monkeypatch.delenv("PINBIN_OPEN", raising=False)
    good, bad = (rsa.generate_private_key(public_exponent=65537, key_size=2048) for _ in range(2))
    monkeypatch.setattr(jwt.PyJWKClient, "get_signing_key_from_jwt", lambda self, t: type("K", (), {"key": good.public_key()}))
    claims = {"aud": "pinbin", "iss": TEAM, "exp": time.time() + 60}

    def proof(key=good, **c):
        return {"cf-access-jwt-assertion": jwt.encode({k: v for k, v in {**claims, **c}.items() if v}, key, "RS256")}

    with TestClient(create_app(tmp_path, TEAM + "/", "pinbin")) as c:
        assert c.get("/healthz").status_code == 200
        assert c.get("/api/workshop", headers=proof()).status_code == 200
        assert send(c, LAMP, headers=proof()).status_code == 200
        none = {"cf-access-jwt-assertion": jwt.encode(claims, None, "none")}
        for h in ({}, none, proof(bad), proof(aud="other"), proof(iss="https://x"), proof(exp=time.time() - 9), proof(exp=None), {"cf-access-jwt-assertion": "x"}):
            for path in ("/", "/api/workshop", "/photos/a.webp", "/static/index.html"):
                assert c.get(path, headers=h).status_code == 401
            assert send(c, LAMP, headers=h).status_code == 401
            assert c.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"}, headers=h).status_code == 401
        assert send(c, LAMP, headers={**proof(), "origin": "https://bad.example"}).status_code == 403


def test_each_page_has_its_own_address(web):
    send(web, {"do": "create", "kind": "part", "id": "uno", "data": {"name": "Arduino Uno", "type": "Boards"}})
    for a in ("/", "/parts", "/projects", "/to-buy", "/settings", "/find-a-resistor", "/find-a-resistor/4700", "/settings/no-photo", "/settings/storage", "/settings/places", "/parts/arduino-uno"):
        r = web.get(a)
        assert r.status_code == 200 and "<title>Pinbin</title>" in r.text and r.headers["cache-control"] == "no-store", a
    for a in ("/parts/nothing", "/projects/arduino-uno", "/drafts/draft-1", "/to-buy/arduino-uno"):  # The page still comes, and it says that there is nothing here
        r = web.get(a)
        assert r.status_code == 404 and "<title>Pinbin</title>" in r.text, a
    assert web.get("/nothing").status_code == 404 and "Not Found" in web.get("/nothing").text


def test_an_old_address_leads_to_the_new_one(web):
    send(web, {"do": "create", "kind": "part", "id": "uno", "data": {"name": "Arduino Uno", "type": "Boards"}})
    send(web, {"do": "edit", "id": "uno", "rev": 1, "set": {"name": "Uno, blue"}}, ref="web-ref-0002")
    for a in ("/parts/arduino-uno", "/parts/uno"):
        r = web.get(a, follow_redirects=False)
        assert r.status_code == 302 and r.headers["location"] == "/parts/uno-blue"
    assert web.get("/parts/uno-blue", follow_redirects=False).status_code == 200


def test_the_addresses_of_an_organizer(web):
    desk = {"name": "Desk organizer", "rows": [[{"name": "A1"}]]}
    assert web.post("/api/changes", json={"ref": "organizer-1", "message": "Test", "actions": [{"do": "create", "kind": "organizer", "id": "desk", "data": desk}]}).status_code == 200
    for a in ("", "/change", "/1"):
        assert web.get("/settings/storage/desk-organizer" + a).status_code == 200
    # A box has no record. It is only a word in its parts, and its address is that word
    assert send(web, {"do": "create", "kind": "part", "id": "fan", "data": {"name": "Fan", "type": "Small parts", "place": "Küche 2"}}).status_code == 200
    for a, code in (("/kuche-2", 200), ("/kuche-2/change", 200), ("/kuche-2/put", 200), ("/K%C3%BCche%202", 200), ("/kuche-2/7", 404), ("/kuche-3", 404), ("/kuche-3/put", 404)):
        assert web.get("/settings/storage" + a).status_code == code, a
    for a in ("/settings/storage/shelf", "/settings/storage/shelf/change", "/settings/storage/desk-organizer/0", "/settings/storage/desk-organizer/other"):
        assert web.get(a).status_code == 404
    web.post("/api/changes", json={"ref": "organizer-2", "message": "Test", "actions": [{"do": "edit", "id": "desk", "rev": 1, "set": {"name": "Shelf"}}]})
    r = web.get("/settings/storage/desk-organizer", follow_redirects=False)
    assert r.status_code == 302 and r.headers["location"] == "/settings/storage/shelf"


def test_large_responses_are_compressed(web):
    r = web.get("/", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200 and r.headers.get("content-encoding") == "gzip" and "<title>Pinbin</title>" in r.text


def test_thin_responses_omit_unchanged_shapes(web):
    shape = {"ready": "pins", "n": 4}
    shape2 = {"ready": "pins", "n": 6}
    assert send(web, {"do": "create", "kind": "part", "id": "hdr", "data": {"name": "Pin header", "type": "Wires and sockets", "newshape": shape}}).status_code == 200
    assert send(web, {"do": "keep", "id": "hdr", "rev": 1}, ref="web-ref-keep").status_code == 200
    v = web.get("/api/workshop").json()["version"]
    # Count change omits unchanged shape when X-Pinbin-Since is sent
    r = web.post("/api/changes", headers={"X-Pinbin-Since": str(v)}, json={"ref": "web-ref-cnt1", "message": "Count", "actions": [{"do": "add", "id": "hdr", "more": 2}]})
    assert r.status_code == 200 and r.json()["workshop"]["part"][0]["shape"] is True
    # Note edit on the same part also keeps shape omitted
    v2 = r.json()["workshop"]["version"]
    r2 = web.post("/api/changes", headers={"X-Pinbin-Since": str(v2)}, json={"ref": "web-ref-note", "message": "Note", "actions": [{"do": "edit", "id": "hdr", "rev": 2, "set": {"note": "Drawer A"}}]})
    assert r2.status_code == 200 and r2.json()["workshop"]["part"][0]["shape"] is True
    # Polling with X-Pinbin-Since after a newshape edit returns the newshape in full, while shape stays omitted
    v3 = r2.json()["workshop"]["version"]
    assert send(web, {"do": "edit", "id": "hdr", "rev": 3, "set": {"newshape": shape2}}, ref="web-ref-new1").status_code == 200
    polled = web.get(f"/api/workshop?since={v3}", headers={"X-Pinbin-Since": str(v3)}).json()
    assert polled["part"][0]["shape"] is True and polled["part"][0]["newshape"] == shape2
    # Without X-Pinbin-Since, the full shape is returned
    full = web.get("/api/workshop").json()
    assert full["part"][0]["shape"] == shape and full["part"][0]["newshape"] == shape2


def test_open_mode_blocks_dns_rebinding_hosts_and_allows_local_and_configured(tmp_path, monkeypatch):
    """Fix 3: open mode checks Host on every route except /healthz, ignores X-Forwarded-Host, and honors PINBIN_HOSTS."""
    monkeypatch.setenv("PINBIN_OPEN", "1")
    monkeypatch.delenv("PINBIN_HOSTS", raising=False)
    app = create_app(tmp_path, "", "")
    with TestClient(app, base_url="http://localhost") as c:
        assert send(c, LAMP).status_code == 200
        key = c.post("/api/links/lamp").json()["lamp"]
        # DNS rebinding attempt (Host and Origin evil.example) and other untrusted hosts are refused on every endpoint
        for bad_host in ("evil.example", "evil.example:8080", "testserver", "localhost.evil.example", "notlocalhost", "localhost:99999", "localhost:0", "[not-ip]", ""):
            hdr = {"host": bad_host, "origin": f"http://{bad_host}"} if bad_host else {"host": ""}
            for method, path, extra in (
                ("get", "/", {}),
                ("get", "/api/workshop", {}),
                ("get", "/api/backup", {}),
                ("get", f"/share/{key}", {}),
                ("get", "/static/index.html", {}),
                ("get", "/share/static/index.html", {}),
                ("post", "/api/changes", {"json": {"ref": "rebind-ref-01", "message": "Bad", "actions": [LAMP]}}),
                ("post", "/mcp", {"json": {"jsonrpc": "2.0", "id": 1, "method": "ping"}}),
            ):
                r = getattr(c, method)(path, headers=hdr, **extra)
                assert r.status_code == 403, (bad_host, method, path, r.status_code)
                assert "PINBIN_HOSTS" in r.json()["detail"], (bad_host, r.text)
            # /healthz stays open
            assert c.get("/healthz", headers={"host": bad_host}).status_code == 200, bad_host

        # X-Forwarded-Host is ignored in open mode (cannot spoof Host OR Origin match)
        r_fwd = c.get("/api/workshop", headers={"host": "evil.example", "x-forwarded-host": "localhost"})
        assert r_fwd.status_code == 403 and "PINBIN_HOSTS" in r_fwd.json()["detail"]
        r_orig = send(c, LAMP, ref="web-ref-xfh", headers={"host": "localhost:8080", "x-forwarded-host": "evil.example", "origin": "http://evil.example"})
        assert r_orig.status_code == 403

        # Allowed hosts in open mode: localhost, .localhost, IPv4, IPv6, with or without ports
        for good_host in ("localhost", "localhost:8080", "LOCALHOST:8080", "pinbin.localhost", "a.b.localhost:8080",
                          "127.0.0.1", "127.0.0.1:8080", "192.168.1.2:8080", "10.0.0.5:8080", "[::1]", "[::1]:8080", "[2001:db8::1]:8080"):
            assert c.get("/api/workshop", headers={"host": good_host}).status_code == 200, good_host
            assert c.get(f"/share/{key}", headers={"host": good_host}).status_code == 200, good_host
            assert c.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"}, headers={"host": good_host}).status_code == 200, good_host

    # PINBIN_HOSTS allows explicitly configured names (with or without ports) and still refuses others
    monkeypatch.setenv("PINBIN_HOSTS", "pinbin.test, pi.home.test, my_pinbin")
    with TestClient(create_app(tmp_path, "", ""), base_url="http://pinbin.test") as c:
        for h in ("pinbin.test", "pinbin.test:8080", "PINBIN.TEST", "pi.home.test", "pi.home.test:9000", "my_pinbin:8000", "localhost"):
            assert c.get("/api/workshop", headers={"host": h}).status_code == 200, h
        for h in ("evil.example", "testserver", "sub.pinbin.test"):
            r = c.get("/api/workshop", headers={"host": h})
            assert r.status_code == 403 and "PINBIN_HOSTS" in r.json()["detail"], h

    # Invalid PINBIN_HOSTS fails fast on startup
    monkeypatch.setenv("PINBIN_HOSTS", "https://pinbin.test")
    with pytest.raises(RuntimeError, match="PINBIN_HOSTS"):
        create_app(tmp_path, "", "")
