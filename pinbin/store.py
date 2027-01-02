"""The workshop's memory.

Every write is a change: one message, one unique reference, and one or more actions that all succeed or all fail.
- The same reference with the same actions gives the first result again, so a retry never counts twice.
- A record has a permanent id. Each edit makes a new version of it, and the old ones stay.
- An edit names the version that it was based on. If somebody else changed the same field since then, nothing is saved.
- A count is the sum of its movements. So two people can add to it at the same time, and undo takes back only its own part.
- Undo is a change too. It takes back what one change did, and keeps later work.
- A drawer has a number that never changes. So a new name of it moves no part, and a part in a drawer that goes away has no place.
- A record has a readable address, made from its name. No two records share one, and an old address still leads to its record.
"""

import inspect
import itertools
import json
import re
import sqlite3
import threading
import unicodedata
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

from .kinds import DRAWER, Invalid, cable_kinds, check

VERSION = 1  # Make it one higher when an older Pinbin could not read the new records correctly
SCHEMA = f"""
CREATE TABLE IF NOT EXISTS changes (
    id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE, actor TEXT NOT NULL, message TEXT NOT NULL, at TEXT NOT NULL,
    body TEXT NOT NULL, undoes INTEGER REFERENCES changes(id));
CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, kind TEXT NOT NULL, rev INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS versions (
    record TEXT NOT NULL REFERENCES records(id), rev INTEGER NOT NULL, change INTEGER NOT NULL REFERENCES changes(id),
    gone INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (record, rev));
CREATE TABLE IF NOT EXISTS stock (
    id INTEGER PRIMARY KEY, part TEXT NOT NULL REFERENCES records(id), change INTEGER NOT NULL REFERENCES changes(id),
    delta INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS addresses (
    kind TEXT NOT NULL, path TEXT NOT NULL, record TEXT NOT NULL REFERENCES records(id), PRIMARY KEY (kind, path));
CREATE INDEX IF NOT EXISTS versions_change ON versions(change);
CREATE INDEX IF NOT EXISTS stock_part ON stock(part);
CREATE INDEX IF NOT EXISTS stock_change ON stock(change);
CREATE INDEX IF NOT EXISTS changes_undoes ON changes(undoes);
PRAGMA user_version = {VERSION};
"""
TABLES = {  # Each one after the ones that it names
    "changes": "id, ref, actor, message, at, body, undoes",
    "records": "id, kind, rev",
    "versions": "record, rev, change, gone, data",
    "stock": "id, part, change, delta",
    "addresses": "kind, path, record",
}
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")
REF = re.compile(r"[A-Za-z0-9._:-]{8,80}")


class Conflict(Exception):
    """Something changed in the meantime, so this change was not saved."""


class Missing(Exception):
    """There is no such record or change."""


SIGNS = str.maketrans({"Ω": "ohm", "μ": "u", "×": "x", "ı": "i", "+": " plus ", "&": " and ", "%": " percent ", "’": "", "'": ""})


def readable(name):
    """A name as it stands in an address: “Resistor, 4.7 kΩ” gives resistor-4.7-kohm, and “Text screen, 16 × 2” gives text-screen-16x2."""
    plain = "".join(c for c in unicodedata.normalize("NFKD", name) if not unicodedata.combining(c)).translate(SIGNS).casefold()
    plain = re.sub(r"(?<=\d)\s*x\s*(?=\d)", "x", plain)
    return re.sub(r"-{2,}", "-", re.sub(r"(?<!\d)\.|\.(?!\d)|[^a-z0-9.]", "-", plain)).strip("-")[:80].strip("-.")


def simple(name):
    """The name of a box as it stands in an address. The page makes the same one: places.js."""
    plain = "".join(c for c in unicodedata.normalize("NFKD", name) if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def _brief(field, v):
    """What the page History needs of a value: a number, a few words, or only that there is something."""
    if field == "done" and v:
        return len(v)
    if field == "suggest" and v:
        return {"place": v["place"]}
    return True if isinstance(v, (dict, list)) or isinstance(v, str) and len(v) > 60 else v


def boxes(parts):
    """The places that are no drawers, such as a box: the name -> how many parts are there. A box has no record. It is only a word in its parts."""
    many = Counter(p["place"] for p in parts if p.get("place") and not p["place"].startswith("@"))
    return {t: many[t] for t in sorted(many, key=str.casefold)}


def box_path(name, names, organizers):
    """The last word of the address of a box. If another place has the same one, each keeps its whole name."""
    s = simple(name)
    return s if s and s not in {o["path"] for o in organizers} and sum(simple(t) == s for t in names) < 2 else quote(name, safe="")


def _dump(v):
    return json.dumps(v, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def _now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


GONE = "A drawer that is gone"


def drawers(organizer):
    """Its drawers, by their number."""
    return {q["id"]: q for row in organizer["rows"] for q in row}


def place_say(place, organizers):
    """A place in words. organizers: id -> record"""
    m = DRAWER.fullmatch(place or "")
    if not m:
        return place or ""
    o = organizers.get(m[1])
    q = o and drawers(o).get(int(m[2]))
    return f"{o['name']}, {q['name']}" if q else GONE


class Store:
    def __init__(self, path):
        self._lock = threading.RLock()
        self._db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self._db.row_factory = sqlite3.Row
        if self._db.execute("PRAGMA user_version").fetchone()[0] > VERSION:  # Before anything touches the file
            self._db.close()
            raise RuntimeError("A newer Pinbin changed these records, and this one cannot read them. Nothing was changed. Use the newer Pinbin again, or put back a copy of the folder from before the update.")
        self._db.execute("PRAGMA journal_mode = WAL")
        self._db.execute("PRAGMA foreign_keys = ON")
        self._db.executescript(SCHEMA)
        self._parsed = {}  # id -> (rev, parsed data) for committed records
        self._paths = None  # (version, {id: path}) for committed records
        self._addresses()  # For records from the time before addresses had names

    def close(self):
        with self._lock:
            self._db.close()

    # ---- Reading

    def version(self):
        with self._lock:
            return self._db.execute("SELECT coalesce(max(id), 0) FROM changes").fetchone()[0]

    def all(self):
        """Everything that is in the workshop now, with the version that it belongs to."""
        with self._lock:
            version = self.version()
            owned = dict(self._db.execute("SELECT part, sum(delta) FROM stock GROUP BY part"))
            rows = self._live()
            if not self._db.in_transaction and self._paths and self._paths[0] == version:
                paths = self._paths[1]
            else:
                paths = self._addresses(rows)
                if not self._db.in_transaction:
                    self._paths = (version, paths)
            out = {"version": version, "part": [], "buy": [], "project": [], "draft": [], "build": [], "organizer": []}
            for id, kind, rev, data in rows:
                item = {**data, "id": id, "rev": rev}
                if kind == "part":
                    item["owned"] = owned.get(id, 0)
                if id in paths:
                    item["path"] = paths[id]
                out[kind].append(item)
            return out

    def thin(self, since):
        """The workshop without 3D models that have not changed since this version. Unchanged models stand as True."""
        with self._lock:
            now = self.all()
            if type(since) is not int or since < 0 or since > now["version"]:
                return now
            if self._db.execute("SELECT 1 FROM changes WHERE id > ? AND ref LIKE 'restore-%' LIMIT 1", (since,)).fetchone():
                return now
            touched = {r[0] for r in self._db.execute("SELECT DISTINCT record FROM versions WHERE change > ?", (since,))}
            parts = []
            for p in now["part"]:
                if "shape" not in p and "newshape" not in p:
                    parts.append(p)
                    continue
                same_shape = same_new = p["id"] not in touched
                if not same_shape:
                    old = self._db.execute(
                        "SELECT gone, data FROM versions WHERE record = ? AND change <= ? ORDER BY rev DESC LIMIT 1",
                        (p["id"], since),
                    ).fetchone()
                    if old and not old["gone"]:
                        was = json.loads(old["data"])
                        same_shape = "shape" in p and was.get("shape") == p["shape"]
                        same_new = "newshape" in p and was.get("newshape") == p["newshape"]
                if same_shape and "shape" in p or same_new and "newshape" in p:
                    p = {**p, **({"shape": True} if same_shape and "shape" in p else {}), **({"newshape": True} if same_new and "newshape" in p else {})}
                parts.append(p)
            return {**now, "part": parts}

    def _live(self):
        """Each record that is there now: id, kind, rev, data."""
        heads = self._db.execute(
            "SELECT r.id, r.kind, r.rev FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev WHERE NOT v.gone ORDER BY r.rowid"
        ).fetchall()
        miss = [r["id"] for r in heads if self._parsed.get(r["id"], (None,))[0] != r["rev"]]
        fresh = {}
        if miss:
            # Chunk placeholders in case a workshop ever has more than 900 changed records at once
            for i in range(0, len(miss), 500):
                chunk = miss[i:i + 500]
                marks = ",".join("?" * len(chunk))
                for row in self._db.execute(
                    f"SELECT r.id, r.rev, v.data FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev WHERE r.id IN ({marks})",
                    chunk,
                ):
                    fresh[row["id"]] = (row["rev"], json.loads(row["data"]))
            if not self._db.in_transaction:
                self._parsed.update(fresh)
        if not self._db.in_transaction and len(self._parsed) > len(heads):
            live_ids = {r["id"] for r in heads}
            for dead in [k for k in self._parsed if k not in live_ids]:
                del self._parsed[dead]
        return [(r["id"], r["kind"], r["rev"], (fresh.get(r["id"]) or self._parsed[r["id"]])[1]) for r in heads]

    def _addresses(self, rows=None):
        """The address of each record that has a page. A new record or a new name gets one here.
        An address stays with its record, also after the record got another name. Only the address of something that is gone is free again."""
        if rows is not None:
            live = {id: (kind, data.get("name"), (data.get("show") or {}).get("name"), data.get("part"))
                    for id, kind, _, data in rows if kind != "build" and data.get("state") != "arrived"}
        else:
            live = {
                r["id"]: (r["kind"], r["name"], r["show_name"], r["part"])
                for r in self._db.execute(
                    "SELECT r.id, r.kind, json_extract(v.data, '$.name') AS name, json_extract(v.data, '$.show.name') AS show_name,"
                    " json_extract(v.data, '$.part') AS part, json_extract(v.data, '$.state') AS state"
                    " FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev WHERE NOT v.gone ORDER BY r.rowid"
                )
                if r["kind"] != "build" and r["state"] != "arrived"
            }  # Such a row on the list is history
        has = {(a["kind"], a["path"]): a["record"] for a in self._db.execute("SELECT * FROM addresses")}
        out = {}
        for id, (kind, name0, show_name, part_id) in live.items():
            name = show_name if kind == "draft" else live[part_id][1] if kind == "buy" else name0
            base, free = readable(name) or id, None
            for n in itertools.count(1):
                path = base if n == 1 else f"{base}-{n}"
                owner = has.get((kind, path))
                if owner == id:
                    break
                if free is None and owner not in live:
                    free = path
                if owner is None:
                    path = free
                    self._db.execute("INSERT OR REPLACE INTO addresses (kind, path, record) VALUES (?, ?, ?)", (kind, path, id))
                    has[kind, path] = id
                    break
            out[id] = path
        return out

    def at(self, kind, path):
        """What an address leads to now: (kind, path), or None. An old name, an id and a draft that the person kept lead to the right page too."""
        with self._lock:
            version = self.version()
            if not self._db.in_transaction and self._paths and self._paths[0] == version:
                now = self._paths[1]
            else:
                now = self._addresses()
                if not self._db.in_transaction:
                    self._paths = (version, now)
            a = self._db.execute("SELECT record FROM addresses WHERE kind = ? AND path = ?", (kind, path)).fetchone()
            r = self._db.execute("SELECT r.id, r.kind, json_extract(v.data, '$.project') AS project FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev WHERE r.id = ?",
                                 (a["record"] if a else path,)).fetchone()
            if r is None or r["kind"] != kind:
                return None
            if r["id"] not in now:
                r = {"id": r["project"], "kind": "project"}
            return (r["kind"], now[r["id"]]) if r["id"] in now else None

    def history(self, record=None, limit=50, before=None):
        """The newest changes first. Each one says what it did, field by field."""
        with self._lock:
            sql, args = "SELECT * FROM changes c WHERE id < ?", [before or 1 << 60]
            if record:
                sql += (" AND (EXISTS (SELECT 1 FROM versions WHERE change = c.id AND record = ?)"
                        " OR EXISTS (SELECT 1 FROM stock WHERE change = c.id AND part = ?))")
                args += [record, record]
            rows = self._db.execute(sql + " ORDER BY id DESC LIMIT ?", [*args, limit]).fetchall()
            return [self._describe(r, record) for r in rows]

    def _describe(self, c, record):
        every = self._effects(c["id"])
        did = [e for e in every if record in (None, e["id"])]
        return {"id": c["id"], "actor": c["actor"], "message": c["message"], "at": c["at"], "undoes": c["undoes"],
                "undone": self._undone(c["id"]), "count": len({e["id"] for e in every}), "did": did}

    def log(self, limit=50, before=None):
        """The history of everything, for the page History. Each effect also says which page it is about, and the name there. Long values are only True."""
        with self._lock:
            rows, known = self.history(None, limit, before), {}
            for c in rows:
                if c["undoes"]:
                    c["message"] = "Undo: " + self._db.execute("SELECT message FROM changes WHERE id = ?", (c["undoes"],)).fetchone()[0]
            for d in (d for c in rows for d in c["did"]):
                if d["id"] not in known:
                    known[d["id"]] = self.called(d["id"])
                d.update(known[d["id"]])
                if "set" in d:
                    d["set"] = {k: [_brief(k, v) for v in pair] for k, pair in d["set"].items()}
            return rows

    def called(self, id):
        """The page of a record and its name, also when the record is gone: a row of To Buy is about its part, and a build or a draft about its project."""
        with self._lock:
            r = self._db.execute("SELECT v.data, r.kind FROM versions v JOIN records r ON r.id = v.record WHERE v.record = ? ORDER BY v.rev DESC LIMIT 1", (id,)).fetchone()
            if not r:
                return None
            data = json.loads(r["data"])
            other = data.get({"buy": "part", "build": "project", "draft": "project"}.get(r["kind"]))
            return other and self.called(other) or {"on": id, "of": r["kind"], "name": data.get("name") or data["show"]["name"]}

    def _undone(self, change):
        """The change that undid this one, unless that one is undone as well."""
        last = self._db.execute("SELECT max(id) FROM changes WHERE undoes = ?", (change,)).fetchone()[0]
        return last if last and not self._undone(last) else None

    def _effects(self, change):
        out = []
        for v in self._db.execute(
            "SELECT v.*, r.kind FROM versions v JOIN records r ON r.id = v.record WHERE v.change = ? ORDER BY v.rowid",
            (change,),
        ).fetchall():
            old = self._version(v["record"], v["rev"] - 1)
            new = json.loads(v["data"])
            e = {"id": v["record"], "kind": v["kind"], "rev": v["rev"]}
            if old is None:
                e["do"] = "create"
            elif old["gone"] != v["gone"]:
                e["do"] = "remove" if v["gone"] else "restore"
            else:
                was = json.loads(old["data"])
                e["do"] = "edit"
                e["set"] = {k: [was.get(k), new.get(k)] for k in {**was, **new} if was.get(k) != new.get(k)}
            out.append(e)
        for s in self._db.execute("SELECT * FROM stock WHERE change = ? ORDER BY id", (change,)).fetchall():
            before = self._db.execute(
                "SELECT coalesce(sum(delta), 0) FROM stock WHERE part = ? AND id < ?", (s["part"], s["id"])).fetchone()[0]
            out.append({"id": s["part"], "kind": "part", "do": "count", "was": before, "now": before + s["delta"]})
        return out

    def earlier(self, record, rev):
        """What a record was in one of its versions."""
        with self._lock:
            return json.loads(self._version(record, rev)["data"])

    def _version(self, record, rev):
        return self._db.execute("SELECT * FROM versions WHERE record = ? AND rev = ?", (record, rev)).fetchone()

    def _head(self, record, gone=False):
        if not isinstance(record, str):
            raise Invalid("an id must be text")
        r = self._db.execute(
            "SELECT r.id, r.kind, r.rev, v.gone, v.data FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev"
            " WHERE r.id = ?", (record,)).fetchone()
        if r is None or bool(r["gone"]) != gone:
            raise Missing(f"{record} is not in the workshop" if not gone else f"{record} was not removed")
        return r

    def _owned(self, part):
        return self._db.execute("SELECT coalesce(sum(delta), 0) FROM stock WHERE part = ?", (part,)).fetchone()[0]

    def backup(self, folder, keep=30):
        """One copy for each day on which something changed. Returns the new file, or None if today has one."""
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        to = folder / f"pinbin-{datetime.now(timezone.utc):%Y-%m-%d}.db"
        with self._lock:
            if to.exists() or not self.version():
                return None
            part = to.with_suffix(".part")
            part.unlink(missing_ok=True)
            self.copy(part)
            part.replace(to)
        for old in sorted(folder.glob("pinbin-????-??-??.db"))[:-keep]:
            old.unlink()
        return to

    def still(self):
        """with store.still(): nobody else can change anything"""
        return self._lock

    def copy(self, to):
        """All records with their history, as one file."""
        with self._lock:
            self._db.execute("VACUUM INTO ?", (str(to),))

    def replace(self, file):
        """Puts the records of another file, with their history, in place of all records. It works completely, or not at all. Returns the number of this change."""
        with self._lock:
            n = self.version()
            self._db.execute("ATTACH ? AS new", (str(file),))
            try:
                self._db.execute("BEGIN IMMEDIATE")
                try:
                    self._db.execute("PRAGMA defer_foreign_keys = ON")
                    for t in reversed(TABLES):
                        self._db.execute(f"DELETE FROM main.{t}")
                    for t, fields in TABLES.items():
                        self._db.execute(f"INSERT INTO main.{t} ({fields}) SELECT {fields} FROM new.{t} ORDER BY rowid")
                    # The number of the newest change only goes up, so every open page sees that something is new
                    self._db.execute("INSERT INTO changes (id, ref, actor, message, at, body) VALUES (?, ?, 'owner', 'Restored from a file', ?, '[]')",
                                     (max(n, self.version()) + 1, f"restore-{uuid4().hex}", _now()))
                    self._db.execute("COMMIT")
                    self._parsed.clear()
                    self._paths = None
                    return self.version()
                except BaseException:
                    self._db.execute("ROLLBACK")
                    raise
            finally:
                self._db.execute("DETACH new")

    # ---- Writing

    def known(self, ref):
        """Was a change with this reference saved before?"""
        with self._lock:
            return isinstance(ref, str) and bool(self._db.execute("SELECT 1 FROM changes WHERE ref = ?", (ref,)).fetchone())

    def dry(self, actor, message, actions):
        """What the workshop would be after these actions, and what they did. Nothing is saved."""
        with self._lock:
            self._db.execute("BEGIN IMMEDIATE")
            try:
                n = self._change("dry-run", actor, message, "", actions)
                return self.all(), self._effects(n)
            finally:
                self._db.execute("ROLLBACK")

    def apply(self, ref, actor, message, actions, more=(), asked=None):
        """Save one change. Returns {"change": its number, "again": whether this reference was saved before}.
        more: actions that Pinbin itself adds, such as a new layout. They are not a part of what was asked.
        asked: what was asked, if the actions follow from something else, such as a draft."""
        if not isinstance(ref, str) or not REF.fullmatch(ref):
            raise Invalid("ref must be 8 to 80 letters, numbers or . _ : -")
        message = message.strip() if isinstance(message, str) else ""
        if not 1 <= len(message) <= 200:
            raise Invalid("message must have 1 to 200 characters")
        if not isinstance(actions, list) or not 1 <= len(actions) <= 500:
            raise Invalid("actions must be a list with 1 to 500 actions")
        body = _dump([actor, message, actions if asked is None else asked])
        with self._lock:
            self._db.execute("BEGIN IMMEDIATE")
            try:
                old = self._db.execute("SELECT id, body FROM changes WHERE ref = ?", (ref,)).fetchone()
                if old:
                    if old["body"] != body:
                        raise Conflict("This reference belongs to a different change. Use a new one.")
                    self._db.execute("ROLLBACK")
                    return {"change": old["id"], "again": True}
                n = self._change(ref, actor, message, body, [*actions, *more])
                if not self._effects(n):
                    raise Invalid("This changes nothing")
                self._db.execute("COMMIT")
                return {"change": n, "again": False}
            except BaseException:
                self._db.execute("ROLLBACK")
                raise

    def _change(self, ref, actor, message, body, actions):
        n = self._db.execute("INSERT INTO changes (ref, actor, message, at, body) VALUES (?, ?, ?, ?, ?)",
                             (ref, actor, message, _now(), body)).lastrowid
        self._moving = {a["id"] for a in actions if isinstance(a, dict) and isinstance(a.get("id"), str) and isinstance(a.get("set"), dict) and "place" in a["set"]}
        for i, a in enumerate(actions, 1):
            self._act(n, a, i)
        self._addresses()
        return n

    def _act(self, n, a, i):
        do = a.get("do") if isinstance(a, dict) else None
        acts = {"create": self._create, "edit": self._edit, "remove": self._remove, "restore": self._restore,
                "count": self._count, "add": self._add, "undo": self._undo}
        if not isinstance(do, str) or do not in acts:
            raise Invalid(f"action {i}: do must be one of: {', '.join(acts)}")
        fields = {k: v for k, v in a.items() if k != "do"}
        needs = [p for p in inspect.signature(acts[do]).parameters if p != "n"]
        if sorted(fields) != sorted(needs):
            raise Invalid(f"action {i}: {do} needs these fields: {', '.join(needs)}")
        acts[do](n, **fields)

    def _save(self, n, record, rev, data, gone=0):
        self._db.execute("INSERT INTO versions (record, rev, change, gone, data) VALUES (?, ?, ?, ?, ?)",
                         (record, rev, n, gone, _dump(data)))
        self._db.execute("UPDATE records SET rev = ? WHERE id = ?", (rev, record))

    def _create(self, n, *, kind, id, data):
        if not isinstance(id, str) or not ID.fullmatch(id):
            raise Invalid("id must be small letters, numbers and -, at most 64")
        old = self._db.execute("SELECT * FROM records WHERE id = ?", (id,)).fetchone()
        if old and (old["kind"] != kind or not self._only_undone(id, old["rev"])):
            raise Conflict(f"{id} exists already, or it was removed. An id is never used again.")
        data = self._sorted(kind, id, check(kind, data))
        self._linked(kind, data, id)
        self._twin(kind, id, data)
        if not old:
            self._db.execute("INSERT INTO records (id, kind, rev) VALUES (?, ?, 1)", (id, kind))
        self._save(n, id, old["rev"] + 1 if old else 1, data)

    def _only_undone(self, id, rev):
        """Is this record gone, and only because of an undo? Then the same change can come again, such as Keep, undo and Keep."""
        return self._version(id, rev)["gone"] and not self._db.execute(
            "SELECT 1 FROM versions v JOIN changes c ON c.id = v.change WHERE v.record = ? AND v.gone AND c.undoes IS NULL", (id,)).fetchone()

    def _twin(self, kind, id, data):
        """Two parts can have the same name, such as two copies of one board with another chip. Then their models must tell them apart."""
        if kind == "part":
            mine = (data["name"].casefold(), data.get("model", "").casefold())
            for r in self._db.execute(
                "SELECT r.id, json_extract(v.data, '$.name') AS name, coalesce(json_extract(v.data, '$.model'), '') AS model"
                " FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev WHERE NOT v.gone AND r.kind = 'part'"
            ):
                if r["id"] != id and (r["name"].casefold(), r["model"].casefold()) == mine:
                    raise Invalid(f"{r['id']} has the same name and model. If the new one is the same in everything that matters, add it to the count of {r['id']}. "
                                  "If not, say in model what is different, for example the chip")

    def _organizers(self):
        return {
            r["id"]: json.loads(r["data"])
            for r in self._db.execute(
                "SELECT r.id, v.data FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev WHERE NOT v.gone AND r.kind = 'organizer'"
            )
        }

    def _part_places(self):
        return {
            r["id"]: r["place"]
            for r in self._db.execute(
                "SELECT r.id, json_extract(v.data, '$.place') AS place FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev"
                " WHERE NOT v.gone AND r.kind = 'part' AND json_extract(v.data, '$.place') IS NOT NULL"
            )
            if r["place"]
        }

    def _sorted(self, kind, id, data, now=None):
        """What Pinbin adds by itself: the drawer that the words of a place mean, and a number for each new drawer."""
        if kind == "part":
            return {**data, **({"place": self._boxed(id, self._placed(data["place"]))} if data.get("place") else {}), **({"suggest": self._suggested(data["suggest"])} if data.get("suggest") else {})}
        return {**data, "rows": self._numbered(id, data["rows"], drawers(now) if now else {})} if kind == "organizer" and "rows" in data else data

    def _placed(self, place):
        """“Desk organizer, A2” and “desk organizer a2” are the same drawer. Any other words are a place of their own, such as a box."""
        every = self._organizers()
        if place.startswith("@"):
            if place_say(place, every) in (place, GONE):
                raise Invalid("This drawer is not in Pinbin any more. Choose another place.")
            return place
        words = " ".join(place.split())
        for id, o in every.items():
            for n, q in drawers(o).items():
                if words.casefold() == f"{o['name']}, {q['name']}".casefold():
                    return f"@{id}/{n}"
        for id, o in sorted(every.items(), key=lambda e: -len(e[1]["name"])):
            m = re.fullmatch(re.escape(o["name"]) + r"(?:[\s,:/-]+(.*))?", words, re.I)
            if m:
                n = next((n for n, q in drawers(o).items() if q["name"].casefold() == (m[1] or "").casefold()), None)
                if n:
                    return f"@{id}/{n}"
                wrong = f"{o['name']} has no drawer {m[1]}" if m[1] else f"Name a drawer of {o['name']} too"
                raise Invalid(f"{wrong}. Its drawers are: {', '.join(q['name'] for q in drawers(o).values())}")
        return words

    def _boxed(self, id, place):
        """A box that exists keeps its spelling, so “blue BOX” is the same place as “Blue box”. Parts that move later in this change do not count: so a box can get another spelling."""
        self._moving.discard(id)
        if place.startswith("@"):
            return place
        every = self._part_places()
        same = [p for part, p in every.items() if part != id and part not in self._moving and p.casefold() == place.casefold()]
        if same:
            return place if place in same else same[0]
        if not any(p.casefold() == place.casefold() for p in every.values()):  # A new place
            for o in self._organizers().values():
                for q in drawers(o).values():
                    if q["name"].casefold() == place.casefold():
                        raise Invalid(f"{q['name']} is a drawer of {o['name']}. For this drawer, write: {o['name']}, {q['name']}. For another place, use another name.")
        return place

    def _suggested(self, v):
        place = self._placed(v["place"])
        if not place.startswith("@"):
            raise Invalid("Suggest a drawer of an organizer, for example Desk organizer, A2. look shows the organizers")
        return {**v, "place": place}

    def _numbered(self, id, rows, now):
        """A drawer keeps its number. One without a number that has the name of a drawer that was here is that drawer. A number is never used again."""
        sent = [q["id"] for row in rows for q in row if "id" in q]
        if len(set(sent)) != len(sent) or set(sent) - set(now):
            raise Invalid("rows: each drawer keeps its own id, and a new drawer has none")
        free = {q["name"].casefold(): n for n, q in now.items() if n not in sent}
        last = max((n for v in self._db.execute("SELECT data FROM versions WHERE record = ?", (id,)) for n in drawers(json.loads(v["data"]))), default=0)
        new = itertools.count(last + 1)
        return [[{**q, "id": q.get("id") or free.get(q["name"].casefold()) or next(new)} for q in row] for row in rows]

    def _inside(self, id, left=()):
        """Is there a part in a drawer of this organizer, except in the drawers that are left?"""
        there = [DRAWER.fullmatch(place) for place in self._part_places().values()]
        return any(m and m[1] == id and int(m[2]) not in left for m in there)

    def _empty(self, n, id, left=()):
        """These drawers go away, so their parts have no place, and nobody suggests them any more. It is a part of the same change, and comes before it: so an undo first brings the drawers back."""
        def lost(place):
            m = DRAWER.fullmatch(place)
            return m and m[1] == id and int(m[2]) not in left
        for part, kind, rev, data in self._live():
            if kind == "part":
                now = {k: v for k, v in data.items() if not (k == "place" and lost(v) or k == "suggest" and lost(v["place"]))}
                if now != data:
                    self._save(n, part, rev + 1, now)

    def _still_there(self, data):
        """An undo can bring back a suggestion for a drawer that went away in the meantime."""
        if place_say(data.get("suggest", {}).get("place"), self._organizers()) == GONE:
            del data["suggest"]

    def _linked(self, kind, data, id):
        if kind == "part" and data.get("place", "").startswith("@"):
            self._placed(data["place"])
        if kind == "part" and "suggest" in data and data["suggest"]["place"] == data.get("place"):
            raise Invalid("The part is in the drawer that you suggest already")
        if kind == "organizer":
            name = data["name"].casefold()
            if any(o["name"].casefold() == name for i, o in self._organizers().items() if i != id):
                raise Invalid(f"There is already an organizer with the name {data['name']}")
            if any(p.casefold() == name for p in self._part_places().values()):
                raise Invalid(f"There is already a place with the name {data['name']}. Use another name")
        if kind == "buy" and self._head(data["part"])["kind"] != "part":
            raise Invalid(f"{data['part']} is not a part")
        if kind == "build" and self._head(data["project"])["kind"] != "project":
            raise Invalid(f"{data['project']} is not a project")
        if kind == "project":
            for p in {o.get("part") for o in data["with"].values() if isinstance(o, dict)} if isinstance(data["with"], dict) else ():
                if self._head(p)["kind"] != "part":
                    raise Invalid(f"{p} is not a part")

    def _edit(self, n, *, id, rev, set):  # noqa: A002
        r = self._head(id)
        new = check(r["kind"], set, whole=False)
        if type(rev) is not int or not 1 <= rev <= r["rev"]:
            raise Invalid(f"rev must be the version that you read, from 1 to {r['rev']}")
        now, then = json.loads(r["data"]), json.loads(self._version(id, rev)["data"])
        late = [k for k in new if now.get(k) != then.get(k)]
        if late:
            raise Conflict(f"Somebody changed this in the meantime: {', '.join(late)}")
        data = check(r["kind"], {**now, **self._sorted(r["kind"], id, new, now)})
        if "suggest" not in new and data.get("place") != now.get("place"):
            data.pop("suggest", None)  # The person decided
        self._linked(r["kind"], data, id)
        if data.get("name") != now.get("name") or data.get("model") != now.get("model"):
            self._twin(r["kind"], id, data)
        if data != now:
            if r["kind"] == "organizer":
                self._empty(n, id, drawers(data))
            self._save(n, id, r["rev"] + 1, data)

    def _remove(self, n, *, id, rev):
        r = self._head(id)
        if rev != r["rev"]:
            raise Conflict("Somebody changed this in the meantime")
        if r["kind"] == "part":
            now = self.all()
            uses = [x["id"] for x in now["buy"] if x["part"] == id and x["state"] != "arrived"]
            if uses:
                raise Conflict(f"It is on the To Buy list. Remove {', '.join(uses)} first.")
            def _uses_part(x):
                wires = (x.get("plan") or {}).get("wires")
                return ("solder" in x and id in cable_kinds(x)
                        or id in (x["board"], x.get("wire"), x.get("bread"))
                        or any(isinstance(b, dict) and b.get("part") == id for b in (x.get("boards") or {}).values())
                        or any(o["part"] == id for o in x["with"].values())
                        or isinstance(wires, list) and any(isinstance(w, dict) and w.get("k") == id for w in wires)
                        or id in (x.get("trial") or {}).get("has", {}))
            uses = [x["name"] for x in now["project"] if _uses_part(x)]
            uses += [x["name"] for x in now["part"] if x["id"] != id and (x.get("fit") or {}).get("like") == id]
            uses += [f"draft {x['id']}" for x in now["draft"]
                     if _uses_part(x["show"]) and not any(a.get("do") == "create" and a.get("id") == id for a in x.get("actions", []))]
            if uses:
                raise Conflict(f"{', '.join(uses)} uses it")
            for x in now["buy"]:
                if x["part"] == id:
                    self._save(n, x["id"], x["rev"] + 1, {k: v for k, v in x.items() if k not in ("id", "rev", "path")}, 1)
        if r["kind"] == "project" and self._db.execute(
            "SELECT 1 FROM records r JOIN versions v ON v.record = r.id AND v.rev = r.rev"
            " WHERE NOT v.gone AND r.kind = 'build' AND json_extract(v.data, '$.project') = ? AND coalesce(json_extract(v.data, '$.state'), '') != 'apart' LIMIT 1",
            (id,),
        ).fetchone():
            raise Conflict("The person is building it or has built it. It can go after they took it apart.")
        if r["kind"] == "organizer":
            self._empty(n, id)
        self._save(n, id, r["rev"] + 1, json.loads(r["data"]), 1)

    def _restore(self, n, *, id):
        r = self._head(id, gone=True)
        data = json.loads(r["data"])
        if r["kind"] == "part" and place_say(data.get("place"), self._organizers()) == GONE:
            del data["place"]  # Its drawer went away in the meantime
        self._still_there(data)
        self._linked(r["kind"], data, id)
        self._save(n, id, r["rev"] + 1, data)

    def _count(self, n, *, id, was, now):
        """The person counted: there were `was` in Pinbin, and there are `now` on the desk."""
        owned = self._part(id)
        if type(now) is not int or not 0 <= now <= 99999:
            raise Invalid("now must be a whole number from 0 to 99999")
        if was != owned:
            raise Conflict(f"The count changed in the meantime. It is {owned} now.")
        self._move(n, id, now - owned)

    def _add(self, n, *, id, more):
        """Some more came in, or some went away."""
        if type(more) is not int or not -99999 <= more <= 99999:
            raise Invalid("more must be a whole number")
        self._part(id)
        self._move(n, id, more)

    def _part(self, id):
        if self._head(id)["kind"] != "part":
            raise Invalid(f"{id} is not a part, so it has no count")
        return self._owned(id)

    def _move(self, n, id, delta):
        if self._owned(id) + delta < 0:
            raise Conflict("The count would go below zero")
        if delta:
            self._db.execute("INSERT INTO stock (part, change, delta) VALUES (?, ?, ?)", (id, n, delta))

    def _undo(self, n, *, change):
        if type(change) is not int:
            raise Invalid("change must be the number of a change")
        if not 0 < change < n or not self._db.execute("SELECT 1 FROM changes WHERE id = ?", (change,)).fetchone():
            raise Missing(f"There is no change {change}")
        if self._db.execute("SELECT undoes FROM changes WHERE id = ?", (n,)).fetchone()[0]:
            raise Invalid("One change can undo only one other change")
        if self._undone(change):
            raise Conflict("This change is undone already")
        self._db.execute("UPDATE changes SET undoes = ? WHERE id = ?", (change, n))
        did = self._effects(change)
        for s in self._db.execute("SELECT part, delta FROM stock WHERE change = ? ORDER BY id DESC", (change,)).fetchall():
            self._move(n, s["part"], -s["delta"])
        for e in reversed([e for e in did if e["do"] != "count"]):
            self._take_back(n, e)

    def _take_back(self, n, e):
        if e["do"] == "remove":
            self._restore(n, id=e["id"])
            return
        r = self._head(e["id"])
        if e["do"] in ("create", "restore"):
            if r["data"] != self._version(e["id"], e["rev"])["data"] or r["kind"] == "part" and self._owned(e["id"]) or self._inside(e["id"]):
                raise Conflict(f"{e['id']} was used after this change, so Pinbin keeps it")
            self._remove(n, id=e["id"], rev=r["rev"])
            return
        now = json.loads(r["data"])
        late = [k for k, (_, new) in e["set"].items() if now.get(k) != new]
        if late:
            raise Conflict(f"A later change is on top of this one: {', '.join(late)}. Undo that one first.")
        for k, (old, _) in e["set"].items():
            if old is None:
                now.pop(k, None)
            else:
                now[k] = old
        self._still_there(now)
        self._linked(r["kind"], now, e["id"])
        if r["kind"] == "organizer":
            if self._inside(e["id"], drawers(now)):
                raise Conflict("There are parts in a drawer that came with this change. Move them first.")
            self._empty(n, e["id"], drawers(now))
        self._save(n, e["id"], r["rev"] + 1, now)
