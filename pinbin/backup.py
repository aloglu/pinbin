"""One file with everything: the records with their history, and the photos. It is an ordinary ZIP file, with pinbin.db and photos/ in it."""

import errno
import json
import re
import shutil
import sqlite3
import zipfile
import zlib
from pathlib import Path
from tempfile import TemporaryDirectory, mkdtemp

from .kinds import KINDS, Invalid
from .store import SCHEMA, Store

PHOTO = re.compile(r"photos/[A-Za-z0-9_-][A-Za-z0-9._-]{0,199}")  # Every name that a record can have. See kinds.py
MOST = 4_000_000_000  # Bytes of all files together, so that a wrong file cannot fill the disk
KEEP = 5  # Copies of what was there before a restore


def save(store, photos, to):
    """Writes the file. It has its name only when it is complete."""
    to.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=to.parent) as d:
        db, part = Path(d) / "pinbin.db", Path(d) / "backup.zip"
        store.copy(db)
        with zipfile.ZipFile(part, "w") as z:
            z.write(db, "pinbin.db", zipfile.ZIP_DEFLATED)
            for f in sorted(photos.iterdir()):
                if PHOTO.fullmatch(f"photos/{f.name}") and f.is_file():
                    z.write(f, f"photos/{f.name}")
        part.replace(to)


def _records(db):
    """The records in the file, or Invalid. Somebody could have chosen any file, so look at everything before Pinbin uses it."""
    c = sqlite3.connect(db, isolation_level=None)
    own = sqlite3.connect(":memory:")
    try:
        own.executescript(SCHEMA)
        parts = "SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'"
        version = c.execute("PRAGMA user_version").fetchone()[0]
        if version > own.execute("PRAGMA user_version").fetchone()[0]:
            raise Invalid("This backup is from a newer Pinbin. Update this one first.")
        if not set(c.execute(parts)) <= set(own.execute(parts)) or c.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or c.execute("PRAGMA foreign_key_check").fetchone():
            raise Invalid("This is not a backup of Pinbin, or it is damaged.")
    finally:
        own.close()
        c.close()
    store = Store(db)
    try:
        now = store.all()
        last = store.history(limit=1)
        if not last or not set(now) - {"version"} <= set(KINDS) or not all(isinstance(r.get("name", ""), str) for k in KINDS for r in now[k]):
            raise Invalid("There is nothing in this backup.")
        return {"at": last[0]["at"], **{k: len(now[k]) for k in ("part", "project", "buy")}}
    finally:
        store.close()


def unpack(file, to):
    """Checks a backup, and puts its files into the folder. Returns what is in it."""
    try:
        with zipfile.ZipFile(file) as z:
            every = [i for i in z.infolist() if not i.is_dir()]
            names = [i.filename for i in every]
            if "pinbin.db" not in names or len(set(names)) != len(names) or not all(n == "pinbin.db" or PHOTO.fullmatch(n) for n in names):
                raise Invalid("This is not a backup of Pinbin.")
            limit = min(MOST, shutil.disk_usage(to).free // 2)
            if sum(i.file_size for i in every) > limit:
                raise Invalid("There is not enough space for this backup.")
            (to / "photos").mkdir(exist_ok=True)
            total = 0
            for i in every:
                with z.open(i) as src, open(to / i.filename, "wb") as dst:
                    while chunk := src.read(65536):
                        total += len(chunk)
                        if total > limit:
                            raise Invalid("There is not enough space for this backup.")
                        dst.write(chunk)
        return {**_records(to / "pinbin.db"), "photos": len(names) - 1}
    except (zipfile.BadZipFile, zlib.error, UnicodeDecodeError, sqlite3.DatabaseError, json.JSONDecodeError, KeyError, TypeError, RuntimeError, NotImplementedError, EOFError):
        raise Invalid("This is not a backup of Pinbin, or it is damaged.") from None
    except OSError as e:
        if e.errno not in (None, errno.EINVAL):  # Such as a full disk
            raise
        raise Invalid("This is not a backup of Pinbin, or it is damaged.") from None  # A wrong place in the file, or a wrong way of packing


def restore(store, photos, new, old):
    """Puts what is in the folder new in place of everything. old: the folder for a copy of what was there. Returns the number of this change."""
    with store.still():
        n = store.version()
        save(store, photos, old / f"before-restore-{n}.zip")
        here = {f.name for f in (new / "photos").iterdir()}
        before = Path(mkdtemp(dir=new))
        added = []
        try:
            for name in here:  # First the photos, so that no record ever names one that is not there
                if (photos / name).exists():
                    (photos / name).replace(before / name)
                else:
                    added.append(name)
                (new / "photos" / name).replace(photos / name)
            change = store.replace(new / "pinbin.db")
        except BaseException:  # The old records are still there, so they get their own photos back
            for name in added:
                (photos / name).unlink(missing_ok=True)
            for f in before.iterdir():
                f.replace(photos / f.name)
            raise
        for f in photos.iterdir():
            if f.name not in here and PHOTO.fullmatch(f"photos/{f.name}") and f.is_file():  # Only what the copy has
                f.unlink()
        for f in sorted(old.glob("before-restore-*.zip"), key=lambda f: f.stat().st_mtime)[:-KEEP]:
            f.unlink()
        return change
