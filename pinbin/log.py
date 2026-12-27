"""What happened in Pinbin outside the records: who signed in, which agent may come in, which links work, and backups.

The changes of the records have their own history in pinbin.db. These events stand in access.db, next to the passkeys. So they are not in a
backup, a restore does not take them away, and no agent can read them. An event never holds a key, a code or the address of a link.
"""

import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

SCHEMA = "CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, at TEXT NOT NULL, what TEXT NOT NULL, about TEXT NOT NULL)"
FORM = "%Y-%m-%dT%H:%M:%SZ"  # As in store.py, so that both sort together
# What Pinbin knew already on the day when it got this list: the first day of everything that still exists
BEFORE = {
    "passkeys": "SELECT strftime('%Y-%m-%dT%H:%M:%SZ', made, 'unixepoch'), 'passkey added', json_object('name', name) FROM passkeys",
    "allowed": "SELECT strftime('%Y-%m-%dT%H:%M:%SZ', made, 'unixepoch'), 'agent allowed', json_object('name', name, 'site', site) FROM agents JOIN allowed ON agent = id",
    "links": "SELECT at, 'link started', json_object('record', record) FROM links",
}


def access_db(path):
    db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
    db.execute("PRAGMA journal_mode = WAL")
    db.execute("PRAGMA busy_timeout = 5000")
    return db


@contextmanager
def tx(db):
    db.execute("BEGIN IMMEDIATE")
    try:
        yield
        db.execute("COMMIT")
    except BaseException:
        if db.in_transaction:
            db.execute("ROLLBACK")
        raise


class Log:
    def __init__(self, path):
        self._lock = threading.Lock()
        self._db = access_db(path)
        there = {name for name, in self._db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        if "events" not in there:
            with tx(self._db):
                self._db.execute(SCHEMA)
                old = [r for table, sql in BEFORE.items() if table in there for r in self._db.execute(sql).fetchall()]
                self._db.executemany("INSERT INTO events (at, what, about) VALUES (?, ?, ?)", sorted(old))

    def note(self, what, **about):
        with self._lock:
            self._add(what, about)

    def _add(self, what, about):
        self._db.execute("INSERT INTO events (at, what, about) VALUES (?, ?, ?)", (_now(), what, json.dumps(about, ensure_ascii=False)))

    def refused(self):
        """Somebody could not sign in. Anybody can try this, so all tries of 24 hours are one event with a number, and strangers cannot fill the list."""
        now = _now()
        with self._lock:
            with tx(self._db):
                last = self._db.execute("SELECT id, at, about FROM events WHERE what = 'sign-in refused' ORDER BY id DESC LIMIT 1").fetchone()
                if last and last[1] > (datetime.now(timezone.utc) - timedelta(days=1)).strftime(FORM):
                    self._db.execute("UPDATE events SET about = ? WHERE id = ?", (json.dumps({"tries": json.loads(last[2])["tries"] + 1, "last": now}), last[0]))
                else:
                    self._add("sign-in refused", {"tries": 1, "last": now})

    def events(self, limit=50, before=None):
        """The newest first."""
        with self._lock:
            rows = self._db.execute("SELECT id, at, what, about FROM events WHERE id < ? ORDER BY id DESC LIMIT ?", (before or 1 << 60, limit)).fetchall()
        return [{"event": id, "at": at, "what": what, **json.loads(about)} for id, at, what, about in rows]

    def restores(self):
        """The change of each restore. The records have a change for it too, and one row is enough."""
        with self._lock:
            return {n for n, in self._db.execute("SELECT json_extract(about, '$.change') FROM events WHERE what = 'restored'")}


def _now():
    return datetime.now(timezone.utc).strftime(FORM)


def everything(store, log, limit=50, changes=None, events=None):
    """The changes of the records and the events in one list, the newest first. changes, events: only what is older than these two numbers.
    next: these two numbers for what follows, or None at the end."""
    a, b, twice, out = store.log(limit, changes), log.events(limit, events), log.restores(), []
    more = len(a) + len(b) > limit or limit in (len(a), len(b))
    for _ in range(min(limit, len(a) + len(b))):
        if a and (not b or a[0]["at"] >= b[0]["at"]):
            c = a.pop(0)
            changes = c["id"]
            if c["did"] or c["id"] not in twice:
                out.append(c)
        else:
            e = b.pop(0)
            events = e["event"]
            if "record" in e:
                e.update(store.called(e["record"]) or {})
            out.append(e)
    return {"rows": out, "next": {"changes": changes, "events": events} if more else None}
