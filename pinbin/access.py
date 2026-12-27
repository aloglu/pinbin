"""Who can come in. There are two locks, and each works alone or together with the other.

- Passkeys: see keys.py. A person has a session in a cookie, and an agent has a key.
- Cloudflare Access: it checks the person first, and Pinbin checks the proof that it sends along.

Three things are open to everybody: /healthz, which says only a number, /share/, where a visitor with a link can look at one part, one project or the whole list,
and, with passkeys, the addresses where an agent asks for its key. See oauth.py. They give nothing without the yes of the person."""

import asyncio
from urllib.parse import urlparse

import jwt
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    # The page sets the place and color of things in the drawings, so it needs styles in the page. It never needs scripts in the page.
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;"
    " font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}


BEFORE = ("/api/sign-in/ask", "/api/sign-in", "/api/passkeys/ask", "/api/passkeys")  # What the page for the sign-in needs. The last two want a session or a code


AGENTS = ("/oauth/register", "/oauth/token")


def cookie_name(url):
    """With https, the name itself makes the browser protect it: only this host can set it."""
    return "__Host-pinbin" if url.startswith("https://") else "pinbin"


def other_site(request: Request) -> bool:
    """A different website asks the browser to change something here."""
    if request.headers.get("sec-fetch-site", "same-origin") not in ("same-origin", "none"):
        return True
    origin = request.headers.get("origin")
    hosts = {request.headers.get("host", "").lower(), request.headers.get("x-forwarded-host", "").lower()} - {""}
    return bool(origin) and urlparse(origin).netloc.lower() not in hosts


class Access(BaseHTTPMiddleware):
    """keys: the passkeys of this Pinbin, or nothing. door: answers with the page for the sign-in.
    With Cloudflare Access and passkeys together, a person needs both. An agent needs one of them, because it can send only one."""

    def __init__(self, app, team: str, aud: str, keys=None, door=None):
        super().__init__(app)
        self.team, self.aud, self.keys, self.door = team, aud, keys, door
        self.certs = jwt.PyJWKClient(f"{team}/cdn-cgi/access/certs", cache_keys=True, lifespan=3600) if team else None

    def proof(self, token: str) -> dict:
        key = self.certs.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["RS256"], audience=self.aud, issuer=self.team,
                          options={"require": ["exp", "aud", "iss"]})

    async def cloudflare(self, request: Request) -> bool:
        try:
            await asyncio.to_thread(self.proof, request.headers.get("cf-access-jwt-assertion", ""))
            return True
        except Exception:  # Any problem with the proof means no
            return False

    async def refuse(self, request: Request):
        path, look = request.scope["path"], request.method in ("GET", "HEAD")  # Not request.url, because the sender chooses a part of that
        request.state.passkey = request.state.agent = None
        if path == "/healthz" or path.startswith("/share/") and look:
            return None
        if not look and other_site(request):
            return JSONResponse({"detail": "Another website sent this. Pinbin did not save it."}, 403)
        if self.keys and (path.startswith("/.well-known/") if look else path in AGENTS and request.method == "POST"):
            return None
        if path == "/mcp" and self.keys:
            kind, _, key = request.headers.get("authorization", "").partition(" ")
            request.state.agent = kind.lower() == "bearer" and self.keys.agent(key.strip())
            if request.state.agent or self.certs and await self.cloudflare(request):
                return None
            more = ', error="invalid_token"' if key else ""  # An agent that sees this asks for a new key
            return JSONResponse({"detail": "The person must allow this agent first."}, 401, {"WWW-Authenticate": f'Bearer resource_metadata="{self.keys.url}/.well-known/oauth-protected-resource/mcp"{more}'})
        if self.certs and not await self.cloudflare(request):
            return JSONResponse({"detail": "Sign in again. Reload the page."}, 401)
        if self.keys:
            request.state.passkey = self.keys.session(request.cookies.get(cookie_name(self.keys.url), ""))
            if request.state.passkey or path in BEFORE and request.method == "POST" or path.startswith("/static/") and look:
                return None
            if look and "text/html" in request.headers.get("accept", "") and not path.startswith(("/api/", "/photos/")):
                return self.door()
            return JSONResponse({"detail": "Sign in again. Reload the page."}, 401)
        return None

    async def dispatch(self, request: Request, call_next):
        response = await self.refuse(request) or await call_next(request)
        for k, v in HEADERS.items():
            response.headers.setdefault(k, v)
        return response
