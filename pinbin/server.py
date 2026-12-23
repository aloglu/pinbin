"""The web server: one page, one address to read the workshop, one to change it, and one for the agent."""

import json
import os
from pathlib import Path

from fastapi import FastAPI, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from .access import Access
from .engine import Trouble
from .kinds import SOLDERED, TYPES, Invalid
from .mcp import Agent
from .store import Conflict, Missing, Store
from .work import Work

HERE = Path(__file__).parent
WEB = HERE / "web"
BIGGEST = 1_000_000  # Bytes in one change


async def sent(request):
    """The JSON that somebody sent."""
    raw = b""
    async for some in request.stream():
        raw += some
        if len(raw) > BIGGEST:
            raise Invalid("This is too big")
    try:
        return json.loads(raw)
    except ValueError:
        raise Invalid("This is not JSON") from None


def address(request):
    """How the person reaches this Pinbin. Cloudflare speaks plain http with the server, so ask what it says about the outside."""
    return f"{request.headers.get('x-forwarded-proto', request.url.scheme)}://{request.headers.get('host', '')}"


class Files(StaticFiles):
    """The browser asks each time whether a file changed, so a new version of Pinbin never mixes with an old one."""

    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        r.headers["Cache-Control"] = "no-cache"
        return r


def create_app(data=None, team=None, aud=None) -> FastAPI:
    folder = Path(data or os.environ.get("PINBIN_DATA", "/data"))
    team = (os.environ.get("CF_TEAM_DOMAIN", "") if team is None else team).rstrip("/")
    aud = os.environ.get("CF_POLICY_AUD", "") if aud is None else aud
    if bool(team) != bool(aud) or team and not team.startswith("https://"):
        raise RuntimeError("Set both CF_TEAM_DOMAIN (with https://) and CF_POLICY_AUD, or neither.")
    if not team and os.environ.get("PINBIN_OPEN") != "1":
        raise RuntimeError("Nothing protects this Pinbin. Set CF_TEAM_DOMAIN and CF_POLICY_AUD, or PINBIN_OPEN=1 on a computer that only you can reach.")
    photos = folder / "photos"
    photos.mkdir(parents=True, exist_ok=True)
    store = Store(folder / "pinbin.db")
    store.backup(folder / "backups")

    work = Work(store)
    agent = Agent(store, work, lambda: store.backup(folder / "backups"))
    solder = f"const SOLDERED = {json.dumps(SOLDERED, ensure_ascii=False)};"
    app = FastAPI(title="Pinbin", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store, app.state.work = store, work
    app.add_middleware(Access, team=team, aud=aud)

    def said(status):
        return lambda request, e: JSONResponse({"detail": str(e)}, status)

    app.add_exception_handler(Invalid, said(422))
    app.add_exception_handler(Conflict, said(409))
    app.add_exception_handler(Missing, said(404))
    app.add_exception_handler(Trouble, said(503))

    @app.get("/healthz")
    def health():
        return {"version": store.version()}

    @app.get("/")
    def page():
        return FileResponse(WEB / "index.html", headers={"Cache-Control": "no-cache"})

    @app.get("/workshop.js")
    def first():  # The page starts with everything in it, so it never shows an empty list first
        now = json.dumps({**store.all(), "types": TYPES}, ensure_ascii=False)
        return Response(f"const WORKSHOP = {now};\n{solder}", media_type="text/javascript", headers={"Cache-Control": "no-store"})

    @app.get("/api/workshop")
    def workshop(since: int = -1):
        now = store.version()
        return Response(status_code=204) if since == now else store.all()

    @app.get("/api/history")
    def history(record: str | None = None, before: int | None = None, limit: int = Query(50, ge=1, le=200)):
        return store.history(record, limit, before)

    @app.post("/api/changes")
    async def change(request: Request):
        body = await sent(request)
        if not isinstance(body, dict) or set(body) != {"ref", "message", "actions"}:
            raise Invalid("A change needs ref, message and actions")

        def save():
            store.backup(folder / "backups")
            done = work.change(body["ref"], "owner", body["message"], body["actions"])
            return {"change": done["change"], "again": done["again"], "workshop": store.all()}
        return await run_in_threadpool(save)  # A new layout takes a while, and the page must still answer

    @app.post("/mcp")
    async def mcp(request: Request):
        try:
            message = await sent(request)
        except Invalid as e:
            return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(e)}}, 400)
        answer = await run_in_threadpool(agent.answer, message, address(request))
        if answer is None:
            return Response(status_code=202)
        return JSONResponse(answer, 400 if answer.get("error", {}).get("code") == -32600 else 200)

    @app.api_route("/mcp", methods=["GET", "DELETE"])
    def no_stream():  # Pinbin never starts a message by itself, and it keeps no session
        return Response(status_code=405, headers={"Allow": "POST"})

    app.mount("/photos", StaticFiles(directory=photos), "photos")
    app.mount("/web", Files(directory=WEB), "web")
    return app
