"""The web server: one page, one address to read the workshop, one to change it, and one for the agent."""

import hashlib
import html
import json
import os
import re
import shutil
import threading
from datetime import date
from pathlib import Path
from tempfile import mkdtemp
from urllib.parse import unquote
from uuid import uuid4

from fastapi import FastAPI, Query, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.background import BackgroundTask
from starlette.concurrency import run_in_threadpool
from starlette.middleware.gzip import GZipMiddleware

from . import backup
from .access import Access, cookie_name, parse_hosts
from .engine import Trouble
from .keys import Keys, Refused
from .kinds import PLACES, TYPES, Invalid
from .log import Log, everything
from .mcp import Agent
from .oauth import OAuth, Wrong
from .share import ALL, Links, shown
from .share import photos as shared_photos
from .store import Conflict, Missing, Store, boxes, simple
from .work import Work

HERE = Path(__file__).parent
STATIC = HERE / "static"
BIGGEST = 1_000_000  # Bytes in one change


async def raw(request):
    got = bytearray()
    async for some in request.stream():
        got.extend(some)
        if len(got) > BIGGEST:
            raise Invalid("This is too big")
    return bytes(got)


async def sent(request):
    """The JSON that somebody sent."""
    text = await raw(request)
    try:
        body = json.loads(text)
        json.dumps(body, ensure_ascii=False).encode()  # Half of a sign, such as \ud800, is no text. Nothing could save it
        return body
    except (ValueError, RecursionError):
        raise Invalid("This is not JSON") from None


def address(request):
    """How the person reaches this Pinbin. Cloudflare speaks plain http with the server, so ask what it says about the outside."""
    return f"{request.headers.get('x-forwarded-proto', request.url.scheme)}://{request.headers.get('host', '')}"


def edition():
    """A name for exactly these files of the page. It changes when one of them changes."""
    files, folders = [], [str(STATIC)]
    for folder in folders:  # The list grows while the loop goes on. Every request asks for this name, so it must be quick
        for f in os.scandir(folder):
            if f.is_dir():
                folders.append(f.path)
            else:
                files.append((f.path, f.stat().st_size, f.stat().st_mtime_ns))
    return "v-" + hashlib.sha256(json.dumps(sorted(files)).encode()).hexdigest()[:12]


class Files(StaticFiles):
    """Each version of Pinbin has its files at its own address, /static/v-…/. So a new page never gets an old file, whatever a browser
    or a server on the way keeps. On 23 December 2026 one kept them for hours, although Pinbin said no-cache, and the page stayed empty."""

    async def get_response(self, path, scope):
        m = re.match(r"(v-[0-9a-f]{12})/(.+)", path)
        r = await super().get_response(m[2] if m else path, scope)
        r.headers["Cache-Control"] = "private, max-age=31536000, immutable" if m and m[1] == edition() and r.status_code in (200, 304) else "no-store"
        return r


def sign_in(app, keys):
    """The addresses for passkeys. Access lets everybody ask for the first four, so each of them checks by itself."""
    def stay(answer, token):
        name = cookie_name(keys.url)
        answer.set_cookie(name, token, max_age=400 * 86400, path="/", httponly=True, samesite="lax", secure=name.startswith("__Host-"))  # keys.py says when it ends
        return answer

    async def fields(request, *names):
        body = await sent(request)
        if not isinstance(body, dict) or set(body) != set(names):
            raise Invalid(f"This needs {' and '.join(names)}")
        return [body[n] for n in names]

    @app.post("/api/sign-in/ask")
    def ask():
        return keys.ask()

    @app.post("/api/sign-in")
    async def finish(request: Request):
        credential, = await fields(request, "credential")
        try:
            return stay(JSONResponse({}), keys.sign_in(credential))
        except Refused:
            keys.log.refused()
            raise

    # A new passkey needs a session, or a code from the server
    @app.post("/api/passkeys/ask")
    async def ask_new(request: Request):
        code, = await fields(request, "code")
        if not request.state.passkey:
            keys.check_code(code)
        return keys.ask_new()

    @app.post("/api/passkeys")
    async def add(request: Request):
        code, credential, name = await fields(request, "code", "credential", "name")
        here = request.state.passkey
        if not here:
            keys.check_code(code, use=True)  # First, so that one code never makes two passkeys
        id = keys.add(credential, name)
        if here:
            return keys.all(here)
        return stay(JSONResponse({}), keys.start(id))

    @app.get("/api/keys")
    def all_keys(request: Request):
        return JSONResponse(keys.all(request.state.passkey), headers={"Cache-Control": "no-store"})

    @app.patch("/api/passkeys/{id}")
    async def rename(id: str, request: Request):
        name, = await fields(request, "name")
        keys.rename(id, name)
        return keys.all(request.state.passkey)

    @app.delete("/api/passkeys/{id}")
    def remove(id: str, request: Request):
        keys.remove(id)
        return keys.all(request.state.passkey)

    @app.delete("/api/agents/{id}")
    def remove_agent(id: int, request: Request):
        keys.remove_agent(id)
        return keys.all(request.state.passkey)

    @app.post("/api/sign-out")
    def sign_out(request: Request):
        name = cookie_name(keys.url)
        keys.sign_out(request.cookies.get(name, ""))
        answer = JSONResponse({})
        answer.delete_cookie(name, path="/", httponly=True, samesite="lax", secure=name.startswith("__Host-"))
        return answer


def let_agents_ask(app, keys):
    """An agent asks for its key, and the person says yes or no. Access lets everybody reach these, except /oauth/allow and /api/allow."""
    oauth, quiet = OAuth(keys), {"Cache-Control": "no-store"}

    app.add_exception_handler(Wrong, lambda request, e: JSONResponse({"error": e.error, "error_description": str(e)}, e.status, quiet))

    @app.get("/.well-known/oauth-protected-resource")
    @app.get("/.well-known/oauth-protected-resource/mcp")
    def resource():
        return oauth.resource()

    @app.get("/.well-known/oauth-authorization-server")
    def server():
        return oauth.server()

    @app.post("/oauth/register")
    async def register(request: Request):
        try:
            asked = await sent(request)
        except Invalid as e:
            raise Wrong("invalid_client_metadata", str(e)) from None
        return JSONResponse(oauth.register(asked), 201, quiet)

    @app.post("/oauth/token")
    async def token(request: Request):
        try:
            body = (await raw(request)).decode()
        except (Invalid, UnicodeDecodeError):
            raise Wrong("invalid_request", "This is not a form") from None
        return JSONResponse(await run_in_threadpool(oauth.token, body), headers=quiet)

    @app.get("/oauth/allow")
    def ask(request: Request):
        text = (STATIC / "allow.html").read_text().replace('"/static/', f'"/static/{edition()}/')
        try:
            a = oauth.asks(request.url.query)
        except Refused as e:
            return Response(re.sub(r"<!-- ask -->.*<!-- /ask -->", lambda m: f"<p>{html.escape(str(e))}</p>", text, flags=re.S), 400, media_type="text/html", headers=quiet)
        where = f"The answer goes to <b>{html.escape(a['site'])}</b>." if a["site"] else "The answer goes to a program on <b>this device</b>."
        return Response(text.replace("{where}", where).replace("{name}", html.escape(a["name"])), media_type="text/html", headers=quiet)

    @app.post("/api/allow")
    async def allow(request: Request):
        body = await sent(request)
        if not isinstance(body, dict) or set(body) != {"query", "yes"} or not isinstance(body["query"], str) or not isinstance(body["yes"], bool):
            raise Invalid("This needs query and yes")
        return JSONResponse({"to": oauth.answer(body["query"], body["yes"])}, headers=quiet)


def create_app(data=None, team=None, aud=None, url=None, hosts=None) -> FastAPI:
    folder = Path(data or os.environ.get("PINBIN_DATA", "/data"))
    team = (os.environ.get("CF_TEAM_DOMAIN", "") if team is None else team).rstrip("/")
    aud = os.environ.get("CF_POLICY_AUD", "") if aud is None else aud
    if bool(team) != bool(aud) or team and not team.startswith("https://"):
        raise RuntimeError("Set both CF_TEAM_DOMAIN (with https://) and CF_POLICY_AUD, or neither.")
    url = (os.environ.get("PINBIN_URL", "") if url is None else url).rstrip("/")
    if url and not re.fullmatch(r"https://[a-z0-9.-]+(:\d+)?|http://localhost(:\d+)?", url):
        raise RuntimeError("PINBIN_URL must be the address of this Pinbin in small letters, such as https://pinbin.example.com. Passkeys work only with https, or on localhost.")
    if not team and not url and os.environ.get("PINBIN_OPEN") != "1":
        raise RuntimeError("Nothing protects this Pinbin. Set PINBIN_URL to its address for a sign-in with passkeys, or PINBIN_OPEN=1 on a computer that only you can reach.")
    allowed_hosts = parse_hosts(os.environ.get("PINBIN_HOSTS", "") if hosts is None else hosts)
    photos = folder / "photos"
    photos.mkdir(parents=True, exist_ok=True)
    waiting = folder / "waiting"  # Backups on their way in or out. Nothing in it is older than this start
    shutil.rmtree(waiting, ignore_errors=True)
    waiting.mkdir()
    ready, alone = {}, threading.Lock()  # The one backup that waits for a yes, by its id. Two requests never touch it, or the photos, at the same time
    store = Store(folder / "pinbin.db")
    store.backup(folder / "backups")
    keys = Keys(folder / "access.db", url) if url else None
    log = keys.log if keys else Log(folder / "access.db")
    links = Links(folder / "access.db")

    work = Work(store)
    agent = Agent(store, work, lambda: store.backup(folder / "backups"))
    app = FastAPI(title="Pinbin", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store, app.state.work = store, work

    def door():
        text = (STATIC / "sign-in.html").read_text().replace('"/static/', f'"/static/{edition()}/')
        return Response(text if keys.ready() else text.replace("<body", "<body data-new", 1), 401, media_type="text/html", headers={"Cache-Control": "no-store"})

    app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)
    app.add_middleware(Access, team=team, aud=aud, keys=keys, door=door, hosts=allowed_hosts)

    def said(status):
        return lambda request, e: JSONResponse({"detail": str(e)}, status)

    app.add_exception_handler(Invalid, said(422))
    app.add_exception_handler(Conflict, said(409))
    app.add_exception_handler(Missing, said(404))
    app.add_exception_handler(Trouble, said(503))
    app.add_exception_handler(Refused, said(403))

    @app.get("/healthz")
    def health():
        return {"version": store.version()}

    def started(now, at="/static/"):
        """The page with everything in it, so it never shows an empty list first. at: where its files are."""
        now = json.dumps({**now, "types": TYPES}, ensure_ascii=False).replace("<", "\\u003c")  # Nothing in a record can end the script early
        return (STATIC / "index.html").read_text().replace('"/static/', f'"{at}{edition()}/').replace("{}", now, 1)

    def page(status=200):
        return Response(started({**store.all(), "links": links.all(), "keys": bool(keys)}), status, media_type="text/html", headers={"Cache-Control": "no-store"})

    # The page finds out itself what to show at its address. The server only knows the addresses that exist.
    @app.get("/")
    @app.get("/parts")
    @app.get("/projects")
    @app.get("/to-buy")
    @app.get("/settings")
    @app.get("/find-a-resistor")
    @app.get("/find-a-resistor/{size}")
    @app.get("/settings/{missing}")
    def a_list():
        return page()

    def one(kind, path):
        place = PLACES[kind]
        now = store.at(kind, path)
        if now is None:
            return page(404)  # The page says it, and shows the list
        to = f"/{PLACES[now[0]]}/{now[1]}"
        return page() if to == f"/{place}/{path}" else RedirectResponse(to, 302, {"Cache-Control": "no-store"})

    @app.get("/parts/{path}")
    def a_part(path: str):
        return one("part", path)

    @app.get("/projects/{path}")
    def a_project(path: str):
        return one("project", path)

    @app.get("/drafts/{path}")
    def a_draft(path: str):
        return one("draft", path)

    @app.get("/to-buy/{path}")
    def a_row(path: str):
        return one("buy", path)

    def a_box(path):
        return any(path in (t, simple(t)) for t in boxes(store.all()["part"]))

    @app.get("/settings/storage/{path}")
    def an_organizer(path: str):
        now = store.at("organizer", path)
        return page() if a_box(path) and not (now and now[1] == path) else one("organizer", path)

    @app.get("/settings/storage/{path}/{what}")  # To change it, or to put parts in one of its drawers
    def in_an_organizer(path: str, what: str):
        now = store.at("organizer", path)
        if a_box(path) and what in ("change", "put"):
            return page()
        return page() if now and (what == "change" or re.fullmatch(r"[1-9][0-9]{0,5}", what)) else page(404)

    def thin_since(request):
        raw_since = request.headers.get("x-pinbin-since", "")
        return int(raw_since) if raw_since.isdigit() else None

    @app.get("/api/workshop")
    def workshop(request: Request, since: int = -1):
        head = {"X-Pinbin": edition(), "Cache-Control": "no-store"}  # An open page sees here that Pinbin itself is new
        if since == store.version():
            return Response(status_code=204, headers=head)
        base = thin_since(request)
        return JSONResponse(store.all() if base is None else store.thin(base), headers=head)

    if keys:
        sign_in(app, keys)
        let_agents_ask(app, keys)

    # Only the page offers these too: the person decides who can see what
    @app.get("/api/links")
    def all_links():
        return JSONResponse(links.all(), headers={"Cache-Control": "no-store"})

    @app.post("/api/links/{id}")
    def start_link(id: str):
        if links.start(store.all(), id):
            log.note("link started", record=id, **(store.called(id) or {}))
        return links.all()

    @app.delete("/api/links/{id}")
    def stop_link(id: str):
        if links.stop(id):
            log.note("link stopped", record=id, **(store.called(id) or {}))
        return links.all()

    # Everything under /share is open to everybody. See access.py. So nothing but this may stand there
    app.mount("/share/static", Files(directory=STATIC), "shared-static")

    @app.get("/share/{key}/photos/{name}")
    def shared_photo(key: str, name: str):
        if links.record(key) != ALL or name not in shared_photos(store.all()) or not (photos / name).is_file():
            raise Missing("There is no such photo")
        return FileResponse(photos / name, headers={"Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow"})  # Not kept, so a stopped link shows nothing any more

    def page_in(only, rest):
        """The addresses that a visitor of all of Pinbin can open"""
        kind, _, path = rest.partition("/")
        return rest in ("", "parts", "projects") or any(path in (r["path"], unquote(r["path"]), r["id"]) for r in only.get({"parts": "part", "projects": "project"}.get(kind), []))

    @app.get("/share/{key}")
    @app.get("/share/{key}/{rest:path}")
    def visit(key: str, rest: str = ""):
        head = {"Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow"}
        now = store.all()
        found = shown(now, links.record(key))
        if not found:
            text = (STATIC / "no-link.html").read_text().replace('"/static/', f'"/share/static/{edition()}/')
            return Response(text, 404, media_type="text/html", headers=head)
        kind, only = found
        here = kind == "all" and page_in(only, rest)
        if rest and not here:
            return RedirectResponse(f"/share/{key}", 302, head)  # An address of all of Pinbin that no longer exists, or never did
        one = {"name": "Parts and projects"} if kind == "all" else only[kind][0]
        text = started({**only, **({"guest": ALL, "base": f"/share/{key}"} if kind == "all" else {"guest": f"{kind}-{one['id']}"})}, "/share/static/")
        name, about = (html.escape(re.sub(r"\[\[(?:[^\]|]+\|)?([^\]]+)\]\]", r"\1", t)) for t in (one["name"], one.get("goal") or one.get("what", "")))
        # A chat shows these words next to the link
        text = text.replace("<title>Pinbin</title>", f'<title>{name} · Pinbin</title><meta property="og:title" content="{name}" /><meta property="og:description" content="{about}" />', 1)
        return Response(re.sub(r'\s*<link rel="manifest"[^>]*>', "", text), media_type="text/html", headers=head)

    @app.get("/api/history")
    def history(record: str | None = None, before: int | None = Query(None, le=1 << 60), limit: int = Query(50, ge=1, le=200)):
        return store.history(record, limit, before)

    @app.get("/api/log")
    def all_history(changes: int | None = Query(None, le=1 << 60), events: int | None = Query(None, le=1 << 60), limit: int = Query(50, ge=1, le=1000)):
        return JSONResponse(everything(store, log, limit, changes, events), headers={"Cache-Control": "no-store"})

    @app.post("/api/changes")
    async def change(request: Request):
        body = await sent(request)
        if not isinstance(body, dict) or set(body) != {"ref", "message", "actions"}:
            raise Invalid("A change needs ref, message and actions")
        base = thin_since(request)

        def save():
            store.backup(folder / "backups")
            done = work.change(body["ref"], "owner", body["message"], body["actions"])
            return {"change": done["change"], "again": done["again"], "workshop": store.all() if base is None else store.thin(base)}
        return await run_in_threadpool(save)  # A new layout takes a while, and the page must still answer

    # Only the page offers these three. The agent has no tool for them.
    @app.get("/api/backup")
    def download():
        file = waiting / f"{uuid4().hex}.zip"
        with alone:
            backup.save(store, photos, file)
        log.note("backup saved")
        return FileResponse(file, filename=f"pinbin-{date.today()}.zip", headers={"Cache-Control": "no-store"}, background=BackgroundTask(file.unlink))

    def waits(new):  # Only the newest one
        with alone:
            for old in ready.values():
                shutil.rmtree(old, ignore_errors=True)
            ready.clear()
            ready[new.name] = new

    @app.post("/api/restore")
    async def look(request: Request):
        """Takes a backup, and says what is in it. Nothing changes yet."""
        to = Path(mkdtemp(dir=waiting))
        try:
            size = 0
            with open(to / "sent.zip", "wb") as f:
                async for some in request.stream():
                    size += len(some)
                    if size > min(backup.MOST, shutil.disk_usage(to).free // 2):
                        raise Invalid("There is not enough space for this backup.")
                    await run_in_threadpool(f.write, some)
            found = await run_in_threadpool(backup.unpack, to / "sent.zip", to)
        except BaseException:
            shutil.rmtree(to)
            raise
        await run_in_threadpool(waits, to)
        return {"id": to.name, **found}

    @app.post("/api/restore/{id}")
    def restore(id: str):
        with alone:
            new = ready.pop(id, None)
            if not new:
                raise Missing("Pinbin does not have this file any more. Choose it again.")
            try:
                n = backup.restore(store, photos, new, folder / "backups")
                log.note("restored", change=n, until=store.history(limit=1, before=n)[0]["at"])
            finally:
                shutil.rmtree(new, ignore_errors=True)
        return store.all()

    @app.post("/mcp")
    async def mcp(request: Request):
        try:
            message = await sent(request)
        except Invalid as e:
            return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(e)}}, 400)
        answer = await run_in_threadpool(agent.answer, message, address(request), request.state.agent or "")
        if answer is None:
            return Response(status_code=202)
        return JSONResponse(answer, 400 if answer.get("error", {}).get("code") == -32600 else 200)

    @app.api_route("/mcp", methods=["GET", "DELETE"])
    def no_stream():  # Pinbin never starts a message by itself, and it keeps no session
        return Response(status_code=405, headers={"Allow": "POST"})

    app.mount("/photos", StaticFiles(directory=photos), "photos")
    app.mount("/static", Files(directory=STATIC), "static")
    return app
