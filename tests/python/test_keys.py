"""The sign-in with passkeys: who comes in, who does not, and what is saved about it."""

import base64
import contextlib
import hashlib
import io
import json
import re
import runpy
import secrets
import struct
import time

import cbor2
import jwt
import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi.testclient import TestClient

from pinbin import keys as module
from pinbin.server import create_app

URL = "https://pinbin.example"
CODE = re.compile(r"\d{4} \d{4}")
LAMP = {"ref": "keys-test-0001", "message": "Test", "actions": [{"do": "create", "kind": "part", "id": "lamp", "data": {"name": "Lamp", "type": "Tools"}}]}


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def raw(t):
    return base64.urlsafe_b64decode(t + "=" * (-len(t) % 4))


class Device:
    """A phone with one passkey. The names at the end change one thing in its answer, as somebody who cheats does."""

    def __init__(self):
        self.secret, self.id, self.count = ec.generate_private_key(ec.SECP256R1()), secrets.token_bytes(16), 0

    def _data(self, kind, challenge, origin=URL, **_):
        return json.dumps({"type": kind, "challenge": challenge, "origin": origin, "crossOrigin": False}).encode()

    def _head(self, more, host="pinbin.example", seen=0x05, count=None, **_):  # 5: somebody was there, and the device knows who
        return hashlib.sha256(host.encode()).digest() + bytes([seen | more]) + struct.pack(">I", self.count if count is None else count)

    def make(self, o, **cheat):
        p = self.secret.public_key().public_numbers()
        public = cbor2.dumps({1: 2, 3: -7, -1: 1, -2: p.x.to_bytes(32), -3: p.y.to_bytes(32)})
        head = self._head(0x40, **cheat) + bytes(16) + struct.pack(">H", len(self.id)) + self.id + public
        return {"id": b64(self.id), "rawId": b64(self.id), "type": "public-key", "clientExtensionResults": {}, "response": {
            "clientDataJSON": b64(self._data("webauthn.create", o["challenge"], **cheat)), "attestationObject": b64(cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": head}))}}

    def sign(self, o, secret=None, kind="webauthn.get", **cheat):
        self.count += 1
        data, head = self._data(kind, o["challenge"], **cheat), self._head(0, **cheat)
        signature = (secret or self.secret).sign(head + hashlib.sha256(data).digest(), ec.ECDSA(hashes.SHA256()))
        return {"id": b64(self.id), "rawId": b64(self.id), "type": "public-key", "clientExtensionResults": {}, "response": {
            "clientDataJSON": b64(data), "authenticatorData": b64(head), "signature": b64(signature)}}


@pytest.fixture(autouse=True)
def alone(monkeypatch):
    for k in ("PINBIN_OPEN", "PINBIN_URL", "CF_TEAM_DOMAIN", "CF_POLICY_AUD"):
        monkeypatch.delenv(k, raising=False)


@pytest.fixture
def app(tmp_path):
    return create_app(tmp_path, url=URL)


def browser(app):
    return TestClient(app, base_url=URL)


def new_code(folder):
    """As the person gets it: with a command on the server"""
    said = io.StringIO()
    with pytest.MonkeyPatch.context() as m, contextlib.redirect_stdout(said):
        m.setenv("PINBIN_DATA", str(folder))
        runpy.run_module("pinbin.code", run_name="__main__")
    return CODE.search(said.getvalue())[0]


def first(c, folder, device=None):
    """Makes the first passkey. Afterwards, this browser is in."""
    d, code = device or Device(), new_code(folder)
    o = c.post("/api/passkeys/ask", json={"code": code}).json()
    r = c.post("/api/passkeys", json={"code": code, "credential": d.make(o), "name": "Phone"})
    assert r.status_code == 200, r.text
    return d


def sign_in(c, d, **cheat):
    return c.post("/api/sign-in", json={"credential": d.sign(c.post("/api/sign-in/ask").json(), **cheat)})


def test_nobody_comes_in_without_a_passkey(app, tmp_path):
    with browser(app) as c:
        for path in ("/", "/parts", "/settings", "/nothing", "/parts/x"):
            r = c.get(path, headers={"accept": "text/html"})
            assert r.status_code == 401 and "<body data-new" in r.text and 'id="workshop"' not in r.text and r.headers["cache-control"] == "no-store", path
            assert c.get(path).status_code == 401
        for path in ("/api/workshop", "/api/history", "/api/backup", "/api/links", "/api/keys", "/photos/a.webp", "/mcp"):
            r = c.get(path, headers={"accept": "text/html"})
            assert r.status_code == 401 and r.headers["content-type"] == "application/json", path
        for path in ("/api/changes", "/api/restore", "/api/links/lamp", "/api/agents", "/api/sign-out", "/mcp", "/", "/share/x", "/static/x"):
            assert c.post(path, json=LAMP).status_code == 401, path
        for path in ("/api/passkeys/x", "/api/agents/1", "/api/links/x", "/api/sign-in", "/api/passkeys"):
            assert c.delete(path).status_code == 401, path
        page = c.get("/", headers={"accept": "text/html"}).text
        for f in re.findall(r'(?:src|href)="(/[^"]+)"', page):
            assert f.startswith("/static/v-") and c.get(f).status_code == 200, f
        assert c.get("/healthz").status_code == 200 and c.get("/share/x").status_code == 404
        for cookie in ("", "x", "__Host-pinbin"):
            assert c.get("/api/workshop", headers={"cookie": f"__Host-pinbin={cookie}"}).status_code == 401


def test_the_first_passkey_and_a_sign_in(app, tmp_path):
    with browser(app) as c, browser(app) as phone:
        d = first(c, tmp_path)
        cookie = next(x for x in c.cookies.jar)
        assert cookie.name == "__Host-pinbin" and cookie.secure and cookie.path == "/" and "HttpOnly" in cookie._rest and cookie._rest["SameSite"].lower() == "lax"
        assert c.get("/").status_code == 200 and json.loads(re.search(r'id="workshop">(.*?)</script>', c.get("/").text, re.S)[1])["keys"] is True
        assert c.post("/api/changes", json=LAMP).status_code == 200
        assert c.post("/api/changes", json={**LAMP, "ref": "keys-test-0002"}, headers={"origin": "https://bad.example"}).status_code == 403
        assert "<body data-new" not in phone.get("/", headers={"accept": "text/html"}).text
        assert sign_in(phone, d).status_code == 200 and phone.get("/api/workshop").status_code == 200
        assert [k["here"] for k in phone.get("/api/keys").json()["passkeys"]] == [True]
        for f in tmp_path.glob("access.db*"):  # Only hashes
            assert cookie.value.encode() not in f.read_bytes() and f.stat().st_mode & 0o077 == 0


def test_a_false_answer_does_not_open_pinbin(app, tmp_path):
    with browser(app) as c, browser(app) as bad:
        d = first(c, tmp_path)
        stranger = Device()
        for what, r in {
            "another website": sign_in(bad, d, origin="https://pinbin.example.bad"), "http": sign_in(bad, d, origin="http://pinbin.example"), "another host": sign_in(bad, d, host="bad.example"),
            "a wrong key": sign_in(bad, d, secret=stranger.secret), "an unknown passkey": sign_in(bad, stranger), "nobody looked": sign_in(bad, d, seen=0x01), "nobody was there": sign_in(bad, d, seen=0x04),
            "a copy of the device": sign_in(bad, d, count=1) if sign_in(c, d).status_code == 200 else None, "the wrong kind": sign_in(bad, d, kind="webauthn.create"),
        }.items():
            assert r.status_code == 403 and r.json()["detail"], what
        for junk in ({}, [], "x", None, 5, {"response": {}}, {"response": {"clientDataJSON": 5}}, {"response": {"clientDataJSON": "e30"}}, {"response": {"clientDataJSON": b64(b'{"challenge": "AAAA"}')}}, {"response": {"clientDataJSON": b64(b"[" * 90000)}}):
            assert bad.post("/api/sign-in", json={"credential": junk}).status_code == 403, junk
        for part in ("signature", "authenticatorData"):
            x = d.sign(bad.post("/api/sign-in/ask").json())
            x["response"][part] = "AAAA"
            assert bad.post("/api/sign-in", json={"credential": x}).status_code == 403, part
        assert bad.post("/api/sign-in", json={"x": 1}).status_code == 422
        assert bad.get("/api/workshop").status_code == 401 and not bad.cookies


def test_an_answer_counts_once_and_only_for_some_minutes(app, tmp_path, monkeypatch):
    with browser(app) as c, browser(app) as bad:
        d = first(c, tmp_path)
        x = d.sign(bad.post("/api/sign-in/ask").json())
        assert c.post("/api/sign-in", json={"credential": x}).status_code == 200
        assert "used before" in bad.post("/api/sign-in", json={"credential": x}).json()["detail"]
        sign_in(c, d)
        assert "used before" in bad.post("/api/sign-in", json={"credential": x}).json()["detail"]  # Also after other sign-ins
        assert (o := bad.post("/api/sign-in/ask").json())["userVerification"] == "required" and o["timeout"] == 300000 and o["rpId"] == "pinbin.example" and not o.get("allowCredentials")
        number = raw(bad.post("/api/sign-in/ask").json()["challenge"])
        for i in (0, 20, 24, 55):  # Another number, a later time, or a wrong end
            forged = number[:i] + bytes([number[i] ^ 1]) + number[i + 1:]
            assert "too long" in bad.post("/api/sign-in", json={"credential": d.sign({"challenge": b64(forged)})}).json()["detail"]
        late = d.sign(bad.post("/api/sign-in/ask").json())
        now = time.time()
        monkeypatch.setattr(module.time, "time", lambda: now + 301)
        assert "too long" in bad.post("/api/sign-in", json={"credential": late}).json()["detail"]
        monkeypatch.setattr(module.time, "time", lambda: now + 290)
        assert sign_in(bad, d).status_code == 200


def test_the_code(app, tmp_path, monkeypatch):
    with browser(app) as c, browser(app) as bad:
        ask = lambda b, code: b.post("/api/passkeys/ask", json={"code": code}).status_code  # noqa: E731
        assert ask(bad, "00000000") == 403 and ask(bad, "") == 403 and ask(bad, None) == 403  # Nobody asked for a code yet
        code = new_code(tmp_path)
        wrong = "00000000" if code != "0000 0000" else "11111111"
        assert [ask(bad, wrong) for _ in range(9)] == [403] * 9 and ask(c, code) == 200 and ask(c, code.replace(" ", "")) == 200
        assert ask(bad, wrong) == 403 and ask(c, code) == 403  # The tenth wrong one
        old, code = new_code(tmp_path), new_code(tmp_path)
        assert ask(c, code) == 200 and (old == code or ask(c, old) == 403)  # Only the newest one
        now = time.time()
        monkeypatch.setattr(module.time, "time", lambda: now + 601)
        assert ask(c, code) == 403
        monkeypatch.undo()
        d = Device()
        o = [c.post("/api/passkeys/ask", json={"code": code}).json() for _ in range(3)]
        assert bad.post("/api/passkeys", json={"code": wrong, "credential": d.make(o[0]), "name": "Bad"}).status_code == 403
        assert bad.get("/api/workshop").status_code == 401
        assert c.post("/api/passkeys", json={"code": code, "credential": d.make(o[1]), "name": "Good"}).status_code == 200
        assert bad.post("/api/passkeys", json={"code": code, "credential": Device().make(o[2]), "name": "Second"}).status_code == 403  # One code, one passkey
        assert len(c.get("/api/keys").json()["passkeys"]) == 1
        assert code.replace(" ", "").encode() not in (tmp_path / "access.db").read_bytes()


def test_how_a_code_is_made(tmp_path, monkeypatch):
    k, start, asked = module.Keys(tmp_path / "access.db", URL), int(time.time()), []
    monkeypatch.setattr(module.time, "time", lambda: start)
    monkeypatch.setattr(module.secrets, "randbelow", lambda n: asked.append(n) or 1234)
    code = k.new_code()
    assert asked == [10 ** 8] and re.sub(r"\D", "", code) == "00001234"
    for later, good in ((0, True), (600, True), (601, False)):
        monkeypatch.setattr(module.time, "time", lambda: start + later)
        if good:
            k.check_code(code)
        else:
            with pytest.raises(module.Refused, match="code"):
                k.check_code(code)
    monkeypatch.setattr(module.secrets, "randbelow", lambda n: 99999999)
    new = k.new_code()  # The old one is gone, also when its time comes back
    monkeypatch.setattr(module.time, "time", lambda: start)
    with pytest.raises(module.Refused):
        k.check_code(code)
    module.Keys(tmp_path / "access.db", URL).check_code(new, use=True)  # Another process sees it too
    with pytest.raises(module.Refused):
        k.check_code(new)


def test_a_false_new_passkey(app, tmp_path):
    with browser(app) as c:
        d = first(c, tmp_path)
        ask = lambda: c.post("/api/passkeys/ask", json={"code": ""}).json()  # noqa: E731
        assert ask()["excludeCredentials"][0]["id"] == b64(d.id) and ask()["authenticatorSelection"]["userVerification"] == "required" and ask()["rp"] == {"name": "Pinbin", "id": "pinbin.example"}
        assert ask()["user"]["id"] == ask()["user"]["id"] and ask()["authenticatorSelection"]["residentKey"] == "required" and ask()["timeout"] == 300000 and ask()["user"]["name"] == ask()["user"]["displayName"] == "Pinbin"
        for cheat in ({"origin": "https://bad.example"}, {"host": "bad.example"}, {"seen": 0x01}):
            assert c.post("/api/passkeys", json={"code": "", "credential": Device().make(ask(), **cheat), "name": "Bad"}).status_code == 403, cheat
        assert c.post("/api/passkeys", json={"code": "", "credential": d.make(ask()), "name": "Again"}).status_code == 403
        for name in ("", " ", "x" * 41, 5, None):
            assert c.post("/api/passkeys", json={"code": "", "credential": Device().make(ask()), "name": name}).status_code == 422
        assert len(c.get("/api/keys").json()["passkeys"]) == 1


def test_a_removed_passkey_is_out_at_once(app, tmp_path):
    with browser(app) as c, browser(app) as phone:
        first(c, tmp_path)
        d = Device()
        assert c.delete(f"/api/passkeys/{c.get('/api/keys').json()['passkeys'][0]['id']}").status_code == 422  # The last one stays
        r = c.post("/api/passkeys", json={"code": "", "credential": d.make(c.post("/api/passkeys/ask", json={"code": ""}).json()), "name": "Tablet"}).json()
        assert [(k["name"], k["here"]) for k in r["passkeys"]] == [("Phone", True), ("Tablet", False)]
        assert sign_in(phone, d).status_code == 200 and phone.get("/api/workshop").status_code == 200
        assert [k["name"] for k in c.delete(f"/api/passkeys/{b64(d.id)}").json()["passkeys"]] == ["Phone"]
        assert phone.get("/api/workshop").status_code == 401 and sign_in(phone, d).status_code == 403 and c.get("/api/workshop").status_code == 200
        assert c.delete(f"/api/passkeys/{b64(d.id)}").status_code == 404


def test_a_session_ends(app, tmp_path, monkeypatch):
    with browser(app) as c, browser(app) as other:
        d = first(c, tmp_path)
        sign_in(other, d)
        token = next(iter(c.cookies.jar)).value
        assert c.post("/api/sign-out", json={}).status_code == 200 and not c.cookies
        assert c.get("/api/workshop", headers={"cookie": f"__Host-pinbin={token}"}).status_code == 401 and other.get("/api/workshop").status_code == 200
        now = time.time()
        for day, status in ((80, 200), (160, 200), (251, 401)):  # It lasts as long as somebody opens Pinbin at least once in 90 days
            monkeypatch.setattr(module.time, "time", lambda: now + day * 86400)
            assert other.get("/api/workshop").status_code == status, day


def test_agents(app, tmp_path):
    ping = {"jsonrpc": "2.0", "id": 1, "method": "ping"}
    with browser(app) as c, browser(app) as agent:
        first(c, tmp_path)
        r = c.post("/api/agents", json={"name": " My  agent "}).json()
        key, one = r["key"], r["agents"][0]
        assert one["name"] == "My agent" and one["used"] == 0 and "key" not in c.get("/api/keys").json() and key.encode() not in (tmp_path / "access.db").read_bytes()
        head = {"authorization": f"Bearer {key}"}
        assert agent.post("/mcp", json=ping, headers=head).status_code == 200 and c.get("/api/keys").json()["agents"][0]["used"] > 0
        for bad in ({}, {"authorization": key}, {"authorization": f"Basic {key}"}, {"authorization": f"Bearer {key}x"}, {"authorization": "Bearer "}, {"cookie": f"__Host-pinbin={key}"}):
            assert agent.post("/mcp", json=ping, headers=bad).status_code == 401, bad
        assert c.post("/mcp", json=ping).status_code == 401  # A page in the browser is no agent
        for path in ("/", "/api/workshop", "/api/backup", "/api/keys", "/photos/x"):  # The key opens nothing else
            assert agent.get(path, headers=head).status_code == 401, path
        assert agent.post("/api/agents", json={"name": "x"}, headers=head).status_code == 401
        assert c.delete(f"/api/agents/{one['id']}").json()["agents"] == [] and c.delete(f"/api/agents/{one['id']}").status_code == 404
        assert agent.post("/mcp", json=ping, headers=head).status_code == 401


def test_when_a_key_was_used(app, tmp_path, monkeypatch):
    """Settings shows it. An agent asks often, so Pinbin saves the time once in a minute."""
    start = int(time.time()) + 1000
    with browser(app) as c:
        d = first(c, tmp_path)
        key = c.post("/api/agents", json={"name": "x"}).json()["key"]
        for later, want in ((0, 0), (59, 0), (61, 61), (100, 61), (200, 200)):
            monkeypatch.setattr(module.time, "time", lambda: start + later)
            c.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"}, headers={"authorization": f"Bearer {key}"})
            assert c.get("/api/keys").json()["agents"][0]["used"] == start + want, later
        sign_in(c, d)
        assert c.get("/api/keys").json()["passkeys"] == [{"id": b64(d.id), "name": "Phone", "used": start + 200, "here": True}]


def test_both_locks(tmp_path, monkeypatch):
    """Cloudflare Access and passkeys together: a person needs both, and an agent needs one"""
    good = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    monkeypatch.setattr(jwt.PyJWKClient, "get_signing_key_from_jwt", lambda self, t: type("K", (), {"key": good.public_key()}))
    proof = {"cf-access-jwt-assertion": jwt.encode({"aud": "a", "iss": "https://t.example", "exp": time.time() + 60}, good, "RS256"), "accept": "text/html"}
    ping = {"jsonrpc": "2.0", "id": 1, "method": "ping"}
    app = create_app(tmp_path, "https://t.example", "a", URL)
    with browser(app) as c, browser(app) as out:
        assert out.get("/").status_code == 401 and "<html" not in out.get("/", headers={"accept": "text/html"}).text and out.post("/api/sign-in/ask").status_code == 401
        c.headers.update(proof)
        assert "<body data-new" in c.get("/").text
        first(c, tmp_path)
        assert c.get("/").status_code == 200
        out.cookies = c.cookies
        assert out.get("/api/workshop").status_code == 401  # A session alone is not enough
        out.cookies.clear()
        key = c.post("/api/agents", json={"name": "x"}).json()["key"]
        assert out.post("/mcp", json=ping).status_code == 401
        assert out.post("/mcp", json=ping, headers=proof).status_code == 200 and out.post("/mcp", json=ping, headers={"authorization": f"Bearer {key}"}).status_code == 200


def test_the_keys_are_not_in_a_backup_and_a_restore_keeps_them(app, tmp_path):
    with browser(app) as c:
        first(c, tmp_path)
        c.post("/api/changes", json=LAMP)
        file = c.get("/api/backup").content
        assert b"access.db" not in file and b"passkeys" not in file
        assert c.post(f"/api/restore/{c.post('/api/restore', content=file).json()['id']}").status_code == 200
        assert c.get("/api/workshop").status_code == 200 and len(c.get("/api/keys").json()["passkeys"]) == 1


def test_after_a_new_start(app, tmp_path):
    with browser(app) as c:
        d = first(c, tmp_path)
        old = d.sign(c.post("/api/sign-in/ask").json())
        token = next(iter(c.cookies.jar)).value
    with browser(create_app(tmp_path, url=URL)) as c:
        assert c.get("/api/workshop", headers={"cookie": f"__Host-pinbin={token}"}).status_code == 200
        assert c.post("/api/sign-in", json={"credential": old}).status_code == 403 and sign_in(c, d).status_code == 200


def test_the_address(tmp_path):
    for url in ("pinbin.example", "http://pinbin.example", "https://pinbin.example/x", "https://", "https://Pinbin.example", "http://localhost.bad", "https://a@b"):
        with pytest.raises(RuntimeError):
            create_app(tmp_path, url=url)
    with TestClient(create_app(tmp_path, url="http://localhost:8080/"), base_url="http://localhost:8080") as c:
        assert c.post("/api/sign-in/ask").json()["rpId"] == "localhost"
        d, code = Device(), new_code(tmp_path)
        o = c.post("/api/passkeys/ask", json={"code": code}).json()
        assert c.post("/api/passkeys", json={"code": code, "credential": d.make(o, origin="http://localhost:8080", host="localhost"), "name": "x" * 40}).status_code == 200
        cookie = next(iter(c.cookies.jar))
        assert cookie.name == "pinbin" and not cookie.secure and c.get("/api/workshop").status_code == 200 and c.head("/static/x").status_code != 401


def test_without_passkeys_nothing_changes(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path)) as c:
        assert c.get("/api/keys").status_code == 404 and '"keys": false' in c.get("/").text
