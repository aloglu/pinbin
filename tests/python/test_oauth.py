"""How an agent gets its key by itself, and everything that a stranger could try on the way."""

import hashlib
import json
import re
import time
from urllib.parse import parse_qs, urlencode, urlsplit

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from test_keys import URL, alone, app, b64, browser, first  # noqa: F401

from pinbin import oauth as module
from pinbin.server import create_app

CLAUDE, LOCAL = "https://claude.ai/api/mcp/auth_callback", "http://localhost/callback"  # As the pages of Claude name them
PROOF = "a" * 20 + "-._~" + "B7" * 12
PING = {"jsonrpc": "2.0", "id": 1, "method": "ping"}


def register(c, *uris, name="Claude"):
    r = c.post("/oauth/register", json={"client_name": name, "redirect_uris": list(uris or [CLAUDE]), "token_endpoint_auth_method": "none", "grant_types": ["authorization_code", "refresh_token"]})
    assert r.status_code == 201 and r.headers["cache-control"] == "no-store", r.text
    return r.json()["client_id"]


def question(client, **more):
    q = {"response_type": "code", "client_id": client, "redirect_uri": CLAUDE, "code_challenge": b64(hashlib.sha256(PROOF.encode()).digest()), "code_challenge_method": "S256", "state": "s &1", "resource": URL + "/mcp", **more}
    return urlencode({k: v for k, v in q.items() if v is not None})


def allow(c, query, yes=True):
    r = c.post("/api/allow", json={"query": query, "yes": yes})
    assert r.status_code == 200, r.text
    return r.json()["to"]


def code_of(to):
    return parse_qs(urlsplit(to).query)["code"][0]


def swap(c, client, code, **more):
    q = {"grant_type": "authorization_code", "client_id": client, "code": code, "redirect_uri": CLAUDE, "code_verifier": PROOF, "resource": URL + "/mcp", **more}
    return c.post("/oauth/token", data={k: v for k, v in q.items() if v is not None})


def renew(c, client, token, **more):
    return c.post("/oauth/token", data={"grant_type": "refresh_token", "client_id": client, "refresh_token": token, **more})


def mcp(c, key):
    return c.post("/mcp", json=PING, headers={"authorization": f"Bearer {key}"}).status_code


def agents(c):
    return [(a["name"], a["site"]) for a in c.get("/api/keys").json()["agents"]]


@pytest.fixture
def two(app, tmp_path):  # noqa: F811
    """The browser of the person, and the agent somewhere else"""
    with browser(app) as c, browser(app) as agent:
        first(c, tmp_path)
        yield c, agent


@pytest.fixture
def clock(monkeypatch):
    from pinbin import keys
    now = [1_800_000_000]
    for m in (module, keys):
        monkeypatch.setattr(m.time, "time", lambda: now[0])
    return now


def connected(c, agent, **more):
    client = register(agent)
    r = swap(agent, client, code_of(allow(c, question(client))), **more)
    assert r.status_code == 200, r.text
    return client, r.json()


def test_the_way_of_an_agent(two, tmp_path):
    c, agent = two
    r = agent.post("/mcp", json=PING)  # It knows only the address of /mcp
    where = re.fullmatch(r'Bearer resource_metadata="([^"]+)"', r.headers["www-authenticate"])[1]
    assert r.status_code == 401 and where == URL + "/.well-known/oauth-protected-resource/mcp"
    about = agent.get(where).json()
    assert about["resource"] == URL + "/mcp" and about["authorization_servers"] == [URL] and agent.get("/.well-known/oauth-protected-resource").json() == about
    s = agent.get("/.well-known/oauth-authorization-server").json()
    assert s["issuer"] == URL and s["code_challenge_methods_supported"] == ["S256"] and s["token_endpoint_auth_methods_supported"] == ["none"] and s["response_types_supported"] == ["code"]
    assert s["grant_types_supported"] == ["authorization_code", "refresh_token"] and s["authorization_response_iss_parameter_supported"] is True and "client_id_metadata_document_supported" not in s
    assert [s[k] for k in ("authorization_endpoint", "token_endpoint", "registration_endpoint")] == [URL + "/oauth/allow", URL + "/oauth/token", URL + "/oauth/register"]
    assert agent.get("/.well-known/openid-configuration").status_code == 404

    client = register(agent)
    page = c.get("/oauth/allow?" + question(client), headers={"accept": "text/html"})
    assert page.status_code == 200 and "<b>Claude</b>" in page.text and "<b>claude.ai</b>" in page.text and page.headers["x-frame-options"] == "DENY" and page.headers["cache-control"] == "no-store"
    assert agents(c) == []  # Nothing happens before the yes
    to = allow(c, question(client))
    back = parse_qs(urlsplit(to).query)
    assert to.startswith(CLAUDE + "?") and back["state"] == ["s &1"] and back["iss"] == [URL] and set(back) == {"code", "state", "iss"}
    assert agents(c) == []  # And nothing before the agent comes for its key
    r = swap(agent, client, back["code"][0])
    keys = r.json()
    assert r.headers["cache-control"] == "no-store" and keys["token_type"] == "Bearer" and keys["expires_in"] == 3600 and set(keys) == {"access_token", "token_type", "expires_in", "refresh_token"}
    assert mcp(agent, keys["access_token"]) == 200 and agents(c) == [("Claude", "claude.ai")] and c.get("/api/keys").json()["agents"][0]["used"] > 0
    for path in ("/api/workshop", "/api/keys", "/api/backup", "/", "/oauth/allow"):  # The key opens nothing else
        assert agent.get(path, headers={"authorization": f"Bearer {keys['access_token']}"}).status_code == 401
    saved = (tmp_path / "access.db").read_bytes()
    assert not any(k.encode() in saved for k in (keys["access_token"], keys["refresh_token"], back["code"][0]))
    assert c.delete(f"/api/agents/{c.get('/api/keys').json()['agents'][0]['id']}").json()["agents"] == []
    assert mcp(agent, keys["access_token"]) == 401 and renew(agent, client, keys["refresh_token"]).json()["error"] == "invalid_grant"


def test_no(two):
    c, agent = two
    back = parse_qs(urlsplit(allow(c, question(register(agent)), yes=False)).query)
    assert back == {"error": ["access_denied"], "state": ["s &1"], "iss": [URL]} and agents(c) == []


def test_only_the_person_can_allow(two):
    c, agent = two
    q = question(register(agent))
    page = agent.get("/oauth/allow?" + q, headers={"accept": "text/html"})
    assert page.status_code == 401 and "sign-in.js" in page.text and "Claude" not in page.text
    assert agent.post("/api/allow", json={"query": q, "yes": True}).status_code == 401
    assert c.post("/api/allow", json={"query": q, "yes": True}, headers={"origin": "https://bad.example"}).status_code == 403
    assert c.post("/oauth/allow?" + q).status_code == 405 and "code=" not in c.get("/oauth/allow?" + q).text
    for body in ({"query": q}, {"query": q, "yes": 1}, {"query": 5, "yes": True}, [], {"query": q, "yes": True, "x": 1}):
        assert c.post("/api/allow", json=body).status_code == 422


def test_what_an_agent_can_register(two):
    _, agent = two
    good = [CLAUDE, "http://localhost:3118/callback", "http://127.0.0.1/callback", "http://[::1]:5/x?y=1", "https://a.example"]
    assert agent.post("/oauth/register", json={"redirect_uris": good}).json()["redirect_uris"] == good
    for bad in ("http://claude.ai/x", "http://localhost.bad.example/x", "http://127.0.0.1.bad.example/", "https://user@bad.example/", "https://claude.ai@bad.example/", "https://a.example/#x", "https://a.example\\@b/", "javascript:alert(1)",
                "data:text/html,x", "https://", "https:///x", "//a.example/x", "https://a.example/\nx", "https://a.example/ x", "https://ä.example/", "https://a.example?x=1", " https://a.example/", 5, None, ["https://a.example"]):
        r = agent.post("/oauth/register", json={"redirect_uris": [CLAUDE, bad]})
        assert r.status_code == 400 and r.json()["error"] == "invalid_redirect_uri", bad
    for uris in ([], None, "https://a.example/", [CLAUDE] * 11):
        assert agent.post("/oauth/register", json={"redirect_uris": uris}).json()["error"] == "invalid_redirect_uri"
    assert agent.post("/oauth/register", json={"redirect_uris": [CLAUDE] * 10}).status_code == 201
    assert agent.post("/oauth/register", json={"redirect_uris": ["https://a.example/" + "x" * 2000]}).json()["error"] == "invalid_client_metadata"
    for body in (b"x", b"[]", b"5", b"", b"\xff"):
        r = agent.post("/oauth/register", content=body)
        assert r.status_code == 400 and r.json()["error"] == "invalid_client_metadata", body


def test_the_name_is_only_text(two):
    c, agent = two
    for name, shown in (("<script>x</script>{where}", "<b>&lt;script&gt;x&lt;/script&gt;{where}</b>"), ("A\u202eB\n\tC", "<b>A B C</b>"), ("x" * 99, f"<b>{'x' * 60}</b>"), (None, "<b>An agent without a name</b>"), (5, "<b>An agent without a name</b>")):
        assert shown in c.get("/oauth/allow?" + question(register(agent, name=name))).text


def test_a_changed_question(two):
    c, agent = two
    client = register(agent, CLAUDE, LOCAL)
    text, signed = client.split(".")
    evil = b64(json.dumps(["Claude", ["https://bad.example/"]]).encode())
    for more in ({"client_id": f"{evil}.{signed}"}, {"client_id": text}, {"client_id": text + "."}, {"client_id": "." + signed}, {"client_id": "ä.ä"}, {"client_id": text + ".ä"}, {"client_id": "ä." + signed}, {"client_id": None}, {"redirect_uri": "https://bad.example/"}, {"redirect_uri": CLAUDE + "/x"},
                 {"redirect_uri": CLAUDE + "?x=1"}, {"redirect_uri": "http://localhost:80/other"}, {"redirect_uri": "http://localhost.bad.example/callback"}, {"redirect_uri": None}, {"response_type": "token"}, {"response_type": None},
                 {"code_challenge": None}, {"code_challenge": "short"}, {"code_challenge": "ä" * 43}, {"code_challenge_method": "plain"}, {"code_challenge_method": None}, {"resource": "https://other.example/mcp"}, {"resource": URL + ".bad/mcp"}):
        q = question(client, **more)
        page = c.get("/oauth/allow?" + q)
        assert page.status_code == 400 and 'id="yes"' not in page.text and "location" not in page.headers, more
        assert c.post("/api/allow", json={"query": q, "yes": True}).status_code == 403 and c.post("/api/allow", json={"query": q, "yes": False}).status_code == 403, more
    for twice in ("&redirect_uri=" + CLAUDE, "&redirect_uri="):
        assert c.get("/oauth/allow?" + question(client) + twice).status_code == 400
    assert parse_qs(urlsplit(allow(c, question(client, state=""))).query, keep_blank_values=True)["state"] == [""]
    for more in ({"resource": None}, {"resource": URL}, {"resource": URL + "/mcp/"}, {"redirect_uri": "http://localhost:3118/callback"}, {"redirect_uri": "http://127.0.0.1:9/callback"}):
        assert c.get("/oauth/allow?" + question(client, **more)).status_code == 200, more
    page = c.get("/oauth/allow?" + question(client, redirect_uri="http://localhost:3118/callback")).text
    assert "a program on <b>this device</b>" in page
    one = register(agent)
    assert allow(c, question(one, redirect_uri=None, state=None)).startswith(CLAUDE + "?code=")
    assert "&code=" in allow(c, question(register(agent, "https://a.example/?x=1"), redirect_uri="https://a.example/?x=1"))


def test_a_code(two, clock):
    c, agent = two
    client, other = register(agent), register(agent, name="Other")
    code = code_of(allow(c, question(client)))
    for more in ({"code": "x"}, {"code": None}, {"client_id": other}, {"redirect_uri": LOCAL}, {"code_verifier": "b" * 48}, {"code_verifier": None}, {"code_verifier": "short"}, {"code_verifier": PROOF + "ä"}):
        r = swap(agent, client, **{"code": code, **more})
        assert r.status_code == 400 and r.json()["error"] == "invalid_grant" and r.headers["cache-control"] == "no-store", more
    for more, status, error in (({"client_id": "x"}, 401, "invalid_client"), ({"client_id": None}, 401, "invalid_client"), ({"grant_type": "password"}, 400, "unsupported_grant_type"), ({"grant_type": None}, 400, "unsupported_grant_type"), ({"resource": "https://other.example"}, 400, "invalid_target")):
        r = swap(agent, client, **{"code": code, **more})
        assert (r.status_code, r.json()["error"]) == (status, error), more
    for body in (b"\xff", b"client_id=a&client_id=b", b"client_id=a&client_id=", b"x" * 1_000_001):
        assert agent.post("/oauth/token", content=body).json()["error"] == "invalid_request"
    assert agents(c) == []
    clock[0] += 119
    good = swap(agent, client, code, redirect_uri=None)  # The newest standard leaves the address out
    assert good.status_code == 200 and mcp(agent, good.json()["access_token"]) == 200
    assert swap(agent, client, code).json()["error"] == "invalid_grant"  # Used twice: somebody has a copy, so the first one loses its key too
    assert mcp(agent, good.json()["access_token"]) == 401 and agents(c) == []
    late = code_of(allow(c, question(client)))
    clock[0] += 120
    assert swap(agent, client, late).json()["error"] == "invalid_grant"


def test_new_keys_for_old_ones(two, clock):
    c, agent = two
    client, a = connected(c, agent)
    clock[0] += 3599
    assert mcp(agent, a["access_token"]) == 200 and mcp(agent, a["refresh_token"]) == 401
    clock[0] += 1
    r = agent.post("/mcp", json=PING, headers={"authorization": f"Bearer {a['access_token']}"})
    assert r.status_code == 401 and 'error="invalid_token"' in r.headers["www-authenticate"]
    other = register(agent, name="Other")
    gone = agent.post("/oauth/token", data={"grant_type": "refresh_token", "client_id": client})
    for bad in (gone, renew(agent, other, a["refresh_token"]), renew(agent, client, a["access_token"]), renew(agent, client, "x"), renew(agent, client, "")):
        assert bad.status_code == 400 and bad.json()["error"] == "invalid_grant"
    b = renew(agent, client, a["refresh_token"], resource=URL + "/mcp").json()
    assert len({a["access_token"], a["refresh_token"], b["access_token"], b["refresh_token"]}) == 4 and mcp(agent, b["access_token"]) == 200 and b["expires_in"] == 3600
    clock[0] += 119
    assert renew(agent, client, a["refresh_token"]).json() == b  # The answer got lost on its way
    d = renew(agent, client, b["refresh_token"]).json()
    assert len({x[k] for x in (a, b, d) for k in ("access_token", "refresh_token")}) == 6
    assert mcp(agent, d["access_token"]) == 200 and agents(c) == [("Claude", "claude.ai")]
    clock[0] += 1
    assert renew(agent, client, a["refresh_token"]).json()["error"] == "invalid_grant"  # Too late for that: somebody has a copy
    assert mcp(agent, d["access_token"]) == 401 and renew(agent, client, d["refresh_token"]).json()["error"] == "invalid_grant" and agents(c) == []


def test_an_agent_that_stays_away(two, clock):
    c, agent = two
    client, a = connected(c, agent)
    clock[0] += 89 * 86400
    c.cookies.clear()  # The session has its own end. See test_keys.py
    a = renew(agent, client, a["refresh_token"]).json()
    clock[0] += 89 * 86400
    a = renew(agent, client, a["refresh_token"]).json()
    clock[0] += 90 * 86400
    assert renew(agent, client, a["refresh_token"]).json()["error"] == "invalid_grant"


def test_the_list_forgets_an_agent_that_cannot_come_back(app, tmp_path, clock):  # noqa: F811
    from pinbin.keys import Keys
    k = Keys(tmp_path / "access.db", URL)
    k.save_tokens(k.allow_agent("Old", "", "o"), "x", 3600, "y", 80 * 86400)
    k.save_tokens(k.allow_agent("Claude", "claude.ai", "c"), "a", 3600, "r", 90 * 86400)
    for later, want in ((0, ["Old", "Claude"]), (80 * 86400 - 1, ["Old", "Claude"]), (1, ["Claude"]), (10 * 86400 - 1, ["Claude"]), (1, [])):
        clock[0] += later
        assert [a["name"] for a in k.all()["agents"]] == want


def test_after_a_new_start_the_agent_stays(two, tmp_path):
    c, agent = two
    client, a = connected(c, agent)
    waiting = code_of(allow(c, question(client)))
    with browser(create_app(tmp_path, url=URL)) as new:
        assert mcp(new, a["access_token"]) == 200 and renew(new, client, a["refresh_token"]).status_code == 200
        assert swap(new, client, waiting).json()["error"] == "invalid_grant"
    with browser(create_app(tmp_path / "other", url=URL)) as other:  # Another Pinbin signs with another secret
        assert renew(other, client, a["refresh_token"]).json()["error"] == "invalid_client"


def test_without_passkeys_there_is_no_oauth(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path, url=""), base_url="http://localhost") as c:
        assert c.get("/.well-known/oauth-authorization-server").status_code == 404 and c.post("/oauth/register", json={}).status_code == 404


def test_two_agents_have_their_own_keys(two):
    c, agent = two
    (one, a), (other, b) = connected(c, agent), connected(c, agent)
    a2, b2 = renew(agent, one, a["refresh_token"]).json(), renew(agent, other, b["refresh_token"]).json()
    assert len({x[k] for x in (a, b, a2, b2) for k in ("access_token", "refresh_token")}) == 8 and len(agents(c)) == 2
    c.delete(f"/api/agents/{c.get('/api/keys').json()['agents'][0]['id']}")
    assert mcp(agent, a2["access_token"]) == 401 and mcp(agent, b2["access_token"]) == 200


def test_what_opens_mcp(two):
    c, agent = two
    key = connected(c, agent)[1]["access_token"]
    for bad in ({}, {"authorization": key}, {"authorization": f"Basic {key}"}, {"authorization": f"Bearer {key}x"}, {"authorization": "Bearer "}, {"cookie": f"__Host-pinbin={key}"}):
        assert agent.post("/mcp", json=PING, headers=bad).status_code == 401, bad
    assert c.post("/mcp", json=PING).status_code == 401  # A page in the browser is no agent
    assert c.post("/api/agents", json={"name": "x"}).status_code == 404  # Nobody makes a key by hand anymore
    one = c.get("/api/keys").json()["agents"][0]["id"]
    assert c.delete(f"/api/agents/{one}").status_code == 200 and c.delete(f"/api/agents/{one}").status_code == 404


def test_when_an_agent_came(two, clock):
    """Settings shows it. An agent asks often, so Pinbin saves the time once in a minute."""
    c, agent = two
    start = clock[0]
    key = connected(c, agent)[1]["access_token"]
    for later, want in ((0, 0), (59, 0), (61, 61), (100, 61), (200, 200)):
        clock[0] = start + later
        assert mcp(agent, key) == 200
        assert c.get("/api/keys").json()["agents"] == [{"id": 1, "name": "Claude", "used": start + want, "site": "claude.ai"}], later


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
        key = connected(c, out)[1]["access_token"]  # The agent does not know Cloudflare
        assert out.post("/mcp", json=ping).status_code == 401
        assert out.post("/mcp", json=ping, headers=proof).status_code == 200 and out.post("/mcp", json=ping, headers={"authorization": f"Bearer {key}"}).status_code == 200
