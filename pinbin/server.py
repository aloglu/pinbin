"""The web server: one page, one address to read the workshop, and one to change it."""

import json
import os
from pathlib import Path

from fastapi import FastAPI, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from .access import Access
from .kinds import TYPES, Invalid
from .store import Conflict, Missing, Store

HERE = Path(__file__).parent
WEB = HERE / "web"
BIGGEST = 1_000_000  # Bytes in one change


class Files(StaticFiles):
    """The browser asks each time whether a file changed, so a new version of Pinbin never mixes with an old one."""

    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        r.headers["Cache-Control"] = "no-cache"
        return r


def solder_boards():
    """What each board that you solder needs, and the plan that the solder planner made for it."""
    def read(f):
        return json.loads(f.read_text("utf-8"))
    return {f.name.split(".")[0]: {"need": read(f), "plan": read(f.with_name(f.name.replace(".board.", ".plan.")))}
            for f in sorted((HERE / "projects").glob("*.board.json"))}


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

    boards = json.dumps(solder_boards(), ensure_ascii=False)
    app = FastAPI(title="Pinbin", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store = store
    app.add_middleware(Access, team=team, aud=aud)

    def said(status):
        return lambda request, e: JSONResponse({"detail": str(e)}, status)

    app.add_exception_handler(Invalid, said(422))
    app.add_exception_handler(Conflict, said(409))
    app.add_exception_handler(Missing, said(404))

    @app.get("/healthz")
    def health():
        return {"version": store.version()}

    @app.get("/")
    def page():
        return FileResponse(WEB / "index.html", headers={"Cache-Control": "no-cache"})

    @app.get("/workshop.js")
    def first():  # The page starts with everything in it, so it never shows an empty list first
        now = json.dumps({**store.all(), "types": TYPES}, ensure_ascii=False)
        return Response(f"const WORKSHOP = {now};\nconst SOLDERED = {boards};", media_type="text/javascript", headers={"Cache-Control": "no-store"})

    @app.get("/api/workshop")
    def workshop(since: int = -1):
        now = store.version()
        return Response(status_code=204) if since == now else store.all()

    @app.get("/api/history")
    def history(record: str | None = None, before: int | None = None, limit: int = Query(50, ge=1, le=200)):
        return store.history(record, limit, before)

    @app.post("/api/changes")
    async def change(request: Request):
        raw = await request.body()
        if len(raw) > BIGGEST:
            raise Invalid("This change is too big")
        try:
            body = json.loads(raw)
        except ValueError:
            raise Invalid("This is not JSON") from None
        if not isinstance(body, dict) or set(body) != {"ref", "message", "actions"}:
            raise Invalid("A change needs ref, message and actions")
        store.backup(folder / "backups")
        done = store.apply(body["ref"], "owner", body["message"], body["actions"])
        return {**done, "workshop": store.all()}

    app.mount("/photos", StaticFiles(directory=photos), "photos")
    app.mount("/web", Files(directory=WEB), "web")
    return app
