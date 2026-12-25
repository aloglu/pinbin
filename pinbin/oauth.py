"""How an agent gets its key by itself: OAuth 2.1, as the Model Context Protocol asks for it.

1. The agent gets a 401 from /mcp, and finds the addresses below.
2. It registers: it says its name, and where the answer goes. Pinbin saves nothing. It signs both, and the signed text is the name of the client.
3. It opens /oauth/allow in the browser of the person. They sign in if they must, see who asks, and press Allow.
4. The browser brings a code back to the agent. The code works once, for two minutes, and only together with a secret that the agent made before (PKCE).
5. The agent gets a key for one hour, and a second key to get new ones.

Pinbin never sends the browser on by itself, only after the person pressed a button. So a link to Pinbin cannot lead somewhere else unseen.
Everything that the agent sends can come from a stranger. The one proof is the yes of the person.
"""

import hashlib
import hmac
import json
import re
import secrets
import threading
import time
from urllib.parse import parse_qsl, urlencode

from webauthn.helpers import base64url_to_bytes, bytes_to_base64url

from .keys import AGENT, MINUTE, STAY, Refused, hashed

HOUR = 60 * MINUTE
CODE = 2 * MINUTE  # From the yes of the person until the agent asks for its key
AGAIN = 2 * MINUTE  # An answer can get lost on its way. So for this long, the same question gets the same answer
PLACES, LONGEST = 10, 2000  # Addresses in one registration, and all of it as text
WEB = re.compile(r"https://([a-z0-9.-]+)(:\d{1,5})?(/[!-~]*)?")
HERE = re.compile(r"http://(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?((?:/[!-~]*)?)")  # A program on the person's own device. It takes any free port
OLD = "This page is old, or something is missing. Start again in your agent."


class Wrong(Exception):
    """For the agent: a word from the standard, and a sentence."""

    def __init__(self, error, about, status=400):
        super().__init__(about)
        self.error, self.status = error, status


def _place(uri):
    """Where an answer may go: a website with https, or a program on the same device."""
    return isinstance(uri, str) and not set(uri) & set("#\\") and bool(WEB.fullmatch(uri) or HERE.fullmatch(uri))


def _same(uri, known):
    a, b = HERE.fullmatch(uri), HERE.fullmatch(known)
    return a[1] == b[1] if a and b else uri == known


class OAuth:
    def __init__(self, keys):
        self.keys, self.url, self.mcp = keys, keys.url, keys.url + "/mcp"
        self._secret = keys.secret()
        self._codes, self._lock = {}, threading.Lock()  # A new start of Pinbin forgets the codes, and the person presses Allow again

    # ---- What an agent reads first

    def resource(self):
        return {"resource": self.mcp, "authorization_servers": [self.url], "bearer_methods_supported": ["header"], "resource_name": "Pinbin"}

    def server(self):
        return {
            "issuer": self.url, "authorization_endpoint": self.url + "/oauth/allow", "token_endpoint": self.url + "/oauth/token", "registration_endpoint": self.url + "/oauth/register",
            "response_types_supported": ["code"], "grant_types_supported": ["authorization_code", "refresh_token"], "code_challenge_methods_supported": ["S256"],
            "token_endpoint_auth_methods_supported": ["none"], "authorization_response_iss_parameter_supported": True}

    # ---- The agent registers

    def _sign(self, what, text):
        return bytes_to_base64url(hmac.digest(self._secret, f"{what} {text}".encode(), "sha256"))

    def register(self, asked):
        if not isinstance(asked, dict):
            raise Wrong("invalid_client_metadata", "This is not a registration")
        places, name = asked.get("redirect_uris"), asked.get("client_name")
        if not isinstance(places, list) or not 1 <= len(places) <= PLACES or not all(map(_place, places)):
            raise Wrong("invalid_redirect_uri", "redirect_uris needs 1 to 10 addresses with https://, or with http:// on localhost")
        name = " ".join("".join(c if c.isprintable() else " " for c in name).split())[:60] if isinstance(name, str) else ""
        text = json.dumps([name or "An agent without a name", places])
        if len(text) > LONGEST:
            raise Wrong("invalid_client_metadata", "This is too long")
        text = bytes_to_base64url(text.encode())
        return {"client_id": f"{text}.{self._sign('client', text)}", "client_name": name, "redirect_uris": places, "token_endpoint_auth_method": "none",
                "grant_types": ["authorization_code", "refresh_token"], "response_types": ["code"]}

    def _client(self, id):
        """The name and the addresses of a client that Pinbin signed, or None."""
        text, _, signed = str(id).partition(".")
        if not text.isascii() or not signed.isascii() or not hmac.compare_digest(self._sign("client", text), signed):
            return None
        return json.loads(base64url_to_bytes(text))

    # ---- The person says yes or no

    def asks(self, query):
        """What the page shows, from the address that the agent opened."""
        pairs = parse_qsl(query, keep_blank_values=True)
        q = dict(pairs)
        client = self._client(q.get("client_id", ""))
        if not client or len(q) != len(pairs):
            raise Refused(OLD)
        name, places = client
        to = q.get("redirect_uri", places[0] if len(places) == 1 else "")
        if not _place(to) or not any(_same(to, p) for p in places):
            raise Refused("The agent did not register the place where the answer goes. Pinbin does not send it.")
        if q.get("response_type") != "code" or q.get("code_challenge_method") != "S256" or not re.fullmatch(r"[\w-]{43}", q.get("code_challenge", ""), re.ASCII):
            raise Refused("This agent asks in a way that Pinbin does not accept.")
        self._for_here(q, lambda: Refused("This agent asks for something that is not this Pinbin."))
        web = WEB.fullmatch(to)
        return {"name": name, "site": web[1] if web else "", "to": to, "client": q["client_id"], "sent": q.get("redirect_uri"), "challenge": q["code_challenge"], "state": q.get("state")}

    def _for_here(self, q, no):
        if q.get("resource", self.mcp).rstrip("/") not in (self.mcp, self.url):
            raise no()

    def answer(self, query, yes):
        """The address that brings the answer of the person to the agent."""
        a, now = self.asks(query), time.time()
        if yes:
            code = secrets.token_urlsafe(32)
            with self._lock:
                self._codes = {k: c for k, c in self._codes.items() if c["until"] > now}
                self._codes[hashed(code)] = {**a, "until": now + CODE, "agent": None}
        else:
            self.keys.log.note("agent refused", name=a["name"], site=a["site"])
        back = {"code": code} if yes else {"error": "access_denied"}
        if a["state"] is not None:
            back["state"] = a["state"]
        return a["to"] + ("&" if "?" in a["to"] else "?") + urlencode({**back, "iss": self.url})

    # ---- The agent gets its keys

    def token(self, body):
        pairs = parse_qsl(body, keep_blank_values=True)
        q = dict(pairs)
        if len(q) != len(pairs):
            raise Wrong("invalid_request", "One name stands here twice")
        if not self._client(q.get("client_id", "")):
            raise Wrong("invalid_client", "Pinbin does not know this client. Register again", 401)
        self._for_here(q, lambda: Wrong("invalid_target", "This is not the address of this Pinbin"))
        way = {"authorization_code": self._first, "refresh_token": self._next}.get(q.get("grant_type"))
        if not way:
            raise Wrong("unsupported_grant_type", "Pinbin knows authorization_code and refresh_token")
        with self._lock:
            access, refresh = way(q)
        return {"access_token": access, "token_type": "Bearer", "expires_in": HOUR, "refresh_token": refresh}

    def _first(self, q):
        c = self._codes.get(hashed(q.get("code", "")))
        no = Wrong("invalid_grant", "This code is wrong, too old, or used before")
        if not c or c["until"] <= time.time() or c["client"] != q["client_id"] or q.get("redirect_uri", c["sent"]) != c["sent"]:
            raise no
        proof = q.get("code_verifier", "")
        if not re.fullmatch(r"[A-Za-z0-9._~-]{43,128}", proof) or not hmac.compare_digest(bytes_to_base64url(hashlib.sha256(proof.encode()).digest()), c["challenge"]):
            raise no
        if c["agent"]:  # Somebody has a copy of this code. Nobody can say who was first, so both lose
            self.keys.end_agent(c["agent"])
            raise no
        access, refresh = (AGENT + secrets.token_urlsafe(32) for _ in range(2))
        c["agent"] = self.keys.allow_agent(c["name"], c["site"], c["client"])
        self.keys.save_tokens(c["agent"], access, HOUR, refresh, STAY)
        return access, refresh

    def _next(self, q):
        """New keys for an old one. Each old one works once."""
        old, now = q.get("refresh_token", ""), time.time()
        found, no = self.keys.refresh(old, q["client_id"]), Wrong("invalid_grant", "This key is gone. The person must allow this agent again")
        if not found:
            raise no
        agent, used = found
        if used and used <= now - AGAIN:  # Two programs have the same key, and one of them is a thief
            self.keys.end_agent(agent)
            raise no
        access, refresh = (AGENT + self._sign(what, old) for what in ("access", "refresh"))  # The same for the same old one
        self.keys.save_tokens(agent, access, HOUR, refresh, STAY, old)
        return access, refresh
