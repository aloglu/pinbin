"""Links that show one part, one project or all of Pinbin to somebody without access. They can only look.

What a visitor gets is a list of what they may see, and never a list of what to hide. So a new field stays private until somebody adds it here.
The links are not in the workshop's own file. A backup in the wrong hands then opens nothing, and a restore never brings back a link that was stopped.
"""

import secrets
from .log import access_db
import threading
from datetime import datetime, timezone

from .kinds import KINDS
from .store import Missing

ALL = "*"  # In place of a record: the link that shows all parts and projects. No id looks like this
PART = ("id", "name", "type", "model", "what", "care", "check", "unsure", "facts", "pins", "src", "shape", "fit")
IN_PROJECT = ("id", "name", "type", "model", "what", "check", "unsure", "src", "shape", "fit")  # A part of a shared project: only what its picture, steps and checks need. Its sources too, because the checks name them
PROJECT = ("id", "name", "goal", "about", "board", "boards", "bread", "breads", "with", "nets", "apart", "screen", "stages", "help", "checks", "code",
           "solder", "wiring", "tests", "variants", "wire", "sources", "plan")


IN_ALL = (*PART, "path", "owned", "photo")  # A part in the list of a visitor who may see all of Pinbin


def shown(now, id):
    """What the page needs to show this one record: ("part" or "project", the workshop as a visitor sees it), or None. now: what Store.all() gives."""
    if id == ALL:
        return "all", _everything(now)
    parts = {p["id"]: p for p in now["part"]}
    out = {"version": 0, **{k: [] for k in KINDS if k != "organizer"}}  # Where the parts are is private
    if id in parts:
        return "part", {**out, "part": [_only(PART, parts[id])]}
    project = next((p for p in now["project"] if p["id"] == id), None)
    need = needs(project, parts) if project else ()
    if not project or not set(need) <= set(parts):  # Without all of its parts, a project has no picture and no steps
        return None
    return "project", {**out, "project": [_only(PROJECT, project)], "part": [_only(IN_PROJECT, parts[i]) for i in need]}


def _everything(now):
    """All parts that the person has, and all projects. A part that they only want to buy is not in the list. A project that needs it brings it along, as a shared project does."""
    parts, wanted = {p["id"]: p for p in now["part"]}, {b["part"] for b in now["buy"] if b["state"] != "arrived"}
    listed = {i for i, p in parts.items() if p.get("owned") or p.get("count") or i not in wanted}
    projects = [p for p in now["project"] if set(needs(p, parts)) <= set(parts)]
    more = {i for p in projects for i in needs(p, parts)} - listed
    return {"version": 0, **{k: [] for k in KINDS if k != "organizer"},
            "part": [{**_only(IN_ALL, p), **({"count": "Not counted"} if p.get("count") else {})} if i in listed else _only((*IN_PROJECT, "path"), p) for i, p in parts.items() if i in listed or i in more],
            "project": [_only((*PROJECT, "path", "archived"), p) for p in projects]}


def photos(now):
    """The files of the photos that a visitor of all of Pinbin may see"""
    return {p["photo"] for p in _everything(now)["part"] if p.get("photo")}


def _only(fields, record):
    """These fields, without the words that can be a private note: a source without an address, and what a 3D model was made from, such as photos. A source keeps its row, because the checks name it by its row."""
    out = {k: record[k] for k in fields if k in record}
    if "src" in out:
        out["src"] = [s if s.get("url") else {"name": ""} for s in out["src"]]
    if "from" in (out.get("shape") or {}):
        out["shape"] = {k: v for k, v in out["shape"].items() if k != "from"}
    if isinstance(out.get("sources"), dict):
        out["sources"] = {k: s if isinstance(s, list) and len(s) > 1 and s[1] else ["", "", ""] for k, s in out["sources"].items()}
    return out


def needs(project, parts):
    """Every part that a project uses. A breadboard, its wires and the USB cable are not in the project's own list, and neither is a part that lends its legs to another one."""
    l = [project["board"], *(b["part"] for b in (project.get("boards") or {}).values() if isinstance(b, dict) and "part" in b), *(o["part"] for o in project["with"].values()), *([project["wire"]] if "wire" in project else [])]
    if "solder" not in project:
        board = parts.get(project["board"], {}).get("fit", {})
        board = {**parts.get(board.get("like"), {}).get("fit", {}), **board}.get("board", {})
        l += [project.get("bread", "bread"), board.get("cable", "usbb"), *(w["k"] for w in project.get("plan", {}).get("wires", []))]
    elif project.get("boards") or any(o.get("beside") for o in project["with"].values()):
        cables = (project.get("plan") or {}).get("cables")
        kinds = [w["k"] for rows in cables.values() if isinstance(rows, list) for w in rows if isinstance(w, dict) and isinstance(w.get("k"), str)] if isinstance(cables, dict) else []
        l += kinds if kinds else [k for k in ("mm", "mf", "ff") if k in parts]
    return list(dict.fromkeys(l + [parts[i]["fit"]["like"] for i in l if parts.get(i, {}).get("fit", {}).get("like") in parts]))


class Links:
    def __init__(self, path):
        self._lock = threading.Lock()
        self._db = access_db(path)
        self._db.execute("CREATE TABLE IF NOT EXISTS links (record TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, at TEXT NOT NULL)")

    def all(self):
        """The key of each shared record."""
        with self._lock:
            return dict(self._db.execute("SELECT record, key FROM links"))

    def record(self, key):
        with self._lock:
            row = self._db.execute("SELECT record FROM links WHERE key = ?", (key,)).fetchone()
            return row and row[0]

    def start(self, now, id):
        """A second start gives the same link. Returns whether this one is new."""
        if not shown(now, id):
            raise Missing("Pinbin can share only parts and projects that are in it")
        with self._lock:
            return bool(self._db.execute("INSERT OR IGNORE INTO links VALUES (?, ?, ?)",
                                         (id, secrets.token_urlsafe(16), datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))).rowcount)

    def stop(self, id):
        """Returns whether there was a link."""
        with self._lock:
            return bool(self._db.execute("DELETE FROM links WHERE record = ?", (id,)).rowcount)
