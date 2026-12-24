"""Who can come in. Cloudflare Access checks the person first, and Pinbin checks the proof that it sends along.

Two things are open to everybody: /healthz, which says only a number, and /share/, where a visitor with a link can look at one part or project."""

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
    # The page sets the place and colour of things in the drawings, so it needs styles in the page. It never needs scripts in the page.
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;"
    " font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}


def other_site(request: Request) -> bool:
    """A different website asks the browser to change something here."""
    if request.headers.get("sec-fetch-site", "same-origin") not in ("same-origin", "none"):
        return True
    origin = request.headers.get("origin")
    hosts = {request.headers.get("host", "").lower(), request.headers.get("x-forwarded-host", "").lower()} - {""}
    return bool(origin) and urlparse(origin).netloc.lower() not in hosts


class Access(BaseHTTPMiddleware):
    def __init__(self, app, team: str, aud: str):
        super().__init__(app)
        self.team, self.aud = team, aud
        self.keys = jwt.PyJWKClient(f"{team}/cdn-cgi/access/certs", cache_keys=True, lifespan=3600) if team else None

    def proof(self, token: str) -> dict:
        key = self.keys.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["RS256"], audience=self.aud, issuer=self.team,
                          options={"require": ["exp", "aud", "iss"]})

    async def refuse(self, request: Request):
        path = request.scope["path"]  # Not request.url, because the sender chooses a part of that
        if path == "/healthz" or path.startswith("/share/") and request.method in ("GET", "HEAD"):
            return None
        if self.keys:
            token = request.headers.get("cf-access-jwt-assertion", "")
            try:
                await asyncio.to_thread(self.proof, token)
            except Exception:  # Any problem with the proof means no
                return JSONResponse({"detail": "Sign in again. Reload the page."}, 401)
        if request.method not in ("GET", "HEAD") and other_site(request):
            return JSONResponse({"detail": "Another website sent this. Pinbin did not save it."}, 403)
        return None

    async def dispatch(self, request: Request, call_next):
        response = await self.refuse(request) or await call_next(request)
        for k, v in HEADERS.items():
            response.headers.setdefault(k, v)
        return response
