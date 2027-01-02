"""The backup file: what goes into it, what comes back, and what Pinbin refuses."""

import io
import json
import os
import sqlite3
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from pinbin import backup
from pinbin.server import create_app
from pinbin.store import SCHEMA, Store
from tests.sample import fill


@pytest.fixture
def web(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    fill(tmp_path, True, True)
    with TestClient(create_app(tmp_path), base_url="http://localhost") as c:
        c.folder = tmp_path
        yield c


def now(web):
    all_ = web.get("/api/workshop").json()
    return all_.pop("version"), all_


def add(web, more, ref="add-12345"):
    assert web.post("/api/changes", json={"ref": ref, "message": "More", "actions": [{"do": "add", "id": "ledr", "more": more}]}).status_code == 200


def restore(web, content):
    r = web.post("/api/restore", content=content)
    assert r.status_code == 200, r.text
    return r.json(), web.post(f"/api/restore/{r.json()['id']}")


def packed(**files):
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for name, data in files.items():
            z.writestr(name, data)
    return out.getvalue()


def database(tmp_path, *more):
    f = tmp_path / "made.db"
    f.unlink(missing_ok=True)
    c = sqlite3.connect(f)
    c.executescript(SCHEMA)
    for sql in more:
        c.execute(sql)
    c.commit()
    c.close()
    return f.read_bytes()


def test_everything_comes_back(web):
    version, was = now(web)
    past = web.get("/api/history").json()
    r = web.get("/api/backup")
    assert r.headers["content-type"] == "application/zip" and r.headers["cache-control"] == "no-store" and 'filename="pinbin-20' in r.headers["content-disposition"]
    assert zipfile.ZipFile(io.BytesIO(r.content)).namelist() == ["pinbin.db", "photos/sample.png"]
    photo = web.folder / "photos" / "sample.png"
    picture = photo.read_bytes()

    add(web, 3)
    photo.write_bytes(b"another")
    (web.folder / "photos" / "later.png").write_bytes(b"later")
    found, done = restore(web, r.content)
    assert (found["part"], found["project"], found["photos"]) == (len(was["part"]), len(was["project"]), 1) and found["at"].startswith("20")
    after, is_ = now(web)
    assert is_ == was and photo.read_bytes() == picture and [f.name for f in photo.parent.iterdir()] == ["sample.png"]
    assert {k: v for k, v in done.json().items() if k != "version"} == was
    assert after == version + 2, "The number goes up, so that every open page sees the change"
    now_past = web.get("/api/history").json()
    assert now_past[0]["message"] == "Restored from a file" and now_past[1:] == past
    assert not list((web.folder / "waiting").iterdir())
    add(web, 1, "after-12345")  # Life goes on


def test_what_was_there_stays_in_a_copy(web):
    file = web.get("/api/backup").content
    for i in range(backup.KEEP + 2):
        add(web, 1, f"number-{i}-of-many")
        restore(web, file)
    copies = sorted((web.folder / "backups").glob("before-restore-*.zip"), key=lambda f: f.stat().st_mtime)
    assert len(copies) == backup.KEEP
    owned = next(p["owned"] for p in now(web)[1]["part"] if p["id"] == "ledr")
    restore(web, copies[-1].read_bytes())
    assert next(p["owned"] for p in now(web)[1]["part"] if p["id"] == "ledr") == owned + 1


def test_a_backup_of_a_new_pinbin_with_a_higher_number(web, tmp_path):
    file = web.get("/api/backup").content
    empty = tmp_path / "empty"
    with TestClient(create_app(empty), base_url="http://localhost") as c:
        assert now(c)[0] == 0
        _, done = restore(c, file)
        assert done.json()["version"] == now(web)[0] + 1 and now(c)[1] == now(web)[1]


def test_nobody_can_undo_a_restore_by_accident(web):
    _, done = restore(web, web.get("/api/backup").content)
    r = web.post("/api/changes", json={"ref": "undo-12345", "message": "Undo", "actions": [{"do": "undo", "change": done.json()["version"]}]})
    assert r.status_code == 422 and "changes nothing" in r.json()["detail"]


def test_wrong_files_change_nothing(web, tmp_path):
    was, good = now(web), web.get("/api/backup").content
    db = zipfile.ZipFile(io.BytesIO(good)).read("pinbin.db")
    broken = bytearray(good)
    broken[len(broken) // 3] ^= 255
    bad = {
        "empty": b"", "text": b"hello", "cut off": good[:-200], "one wrong byte": bytes(broken), "no records": packed(**{"photos/a.png": b"x"}),
        "bad packing": good[:good.index(b"pinbin.db") + 9] + b"\xff" * 200 + good[good.index(b"pinbin.db") + 209:],
        "a wrong place in it": good[:-6] + b"\xff\xff\xff\x7f" + good[-2:], "a bad name": good.replace(b"photos/sample.png", b"photos/s\xffmple.png"),
        "a path out of the folder": packed(**{"pinbin.db": db, "photos/../../a.png": b"x"}), "another file": packed(**{"pinbin.db": db, "run.sh": b"x"}),
        "not a database": packed(**{"pinbin.db": b"x" * 5000}), "nothing in it": packed(**{"pinbin.db": database(tmp_path)}),
        "another database": packed(**{"pinbin.db": database(tmp_path, "CREATE TABLE cats (name TEXT)")}),
        "a trigger": packed(**{"pinbin.db": database(tmp_path, "CREATE TRIGGER t AFTER INSERT ON stock BEGIN DELETE FROM records; END")}),
        "a loose end": packed(**{"pinbin.db": database(tmp_path, "INSERT INTO versions VALUES ('gone', 1, 1, 0, '{}')")}),
        "no JSON": packed(**{"pinbin.db": database(tmp_path, "INSERT INTO changes VALUES (1, 'r', 'owner', 'm', '2026', '[]', NULL)",
                                                   "INSERT INTO records VALUES ('a', 'part', 1)", "INSERT INTO versions VALUES ('a', 1, 1, 0, 'no')")}),
        "an unknown kind": packed(**{"pinbin.db": database(tmp_path, "INSERT INTO changes VALUES (1, 'r', 'owner', 'm', '2026', '[]', NULL)",
                                                           "INSERT INTO records VALUES ('a', 'cat', 1)", "INSERT INTO versions VALUES ('a', 1, 1, 0, '{}')")}),
    }
    for name, content in bad.items():
        r = web.post("/api/restore", content=content)
        assert r.status_code == 422 and "backup" in r.json()["detail"], f"{name}: {r.status_code} {r.text}"
    newer = web.post("/api/restore", content=packed(**{"pinbin.db": database(tmp_path, "PRAGMA user_version = 2")}))
    assert newer.status_code == 422 and "newer Pinbin" in newer.json()["detail"]
    assert now(web) == was and not list((web.folder / "waiting").iterdir()) and not list((web.folder / "backups").glob("before*"))


def test_a_real_backup_with_one_thing_wrong(web, tmp_path):  # Everything else in it is right, so only one look can find it
    was, good = now(web), zipfile.ZipFile(io.BytesIO(web.get("/api/backup").content)).read("pinbin.db")

    def changed(*steps):
        f = tmp_path / "changed.db"
        f.write_bytes(good)
        c = sqlite3.connect(f, isolation_level=None)
        for sql in steps:
            c.execute(sql)
        c.close()
        return packed(**{"pinbin.db": f.read_bytes(), "photos/sample.png": b"x"})

    assert web.post("/api/restore", content=changed()).status_code == 200  # The way to make them is right
    for name, steps in {
        "a trigger": ["CREATE TRIGGER t AFTER INSERT ON stock BEGIN DELETE FROM records; END"],
        "an index that does not match": ["PRAGMA writable_schema = ON", "UPDATE sqlite_master SET sql = replace(sql, 'versions(change)', 'versions(rev)') WHERE name = 'versions_change'"],
        "a loose end": ["INSERT INTO versions VALUES ('nobody', 1, 1, 1, '{}')"],
        "a name that is a number": ["UPDATE versions SET data = json_set(data, '$.name', 5) WHERE record = 'uno'"],
    }.items():
        r = web.post("/api/restore", content=changed(*steps))
        assert r.status_code == 422 and "backup" in r.json()["detail"], f"{name}: {r.status_code} {r.text}"
    assert now(web) == was


def test_only_a_file_that_was_looked_at(web):
    file = web.get("/api/backup").content
    first, second = (web.post("/api/restore", content=file).json()["id"] for _ in range(2))
    assert web.post(f"/api/restore/{first}").status_code == 404  # Only the newest one waits
    assert web.post(f"/api/restore/{second}").status_code == 200
    for id_ in (second, "nothing", "..", "%2e%2e", "%2e%2e%2fphotos"):
        assert web.post(f"/api/restore/{id_}").status_code in (404, 405)
    assert web.post("/api/restore", content=file, headers={"Origin": "https://other.example"}).status_code == 403


def test_too_big(web, monkeypatch):
    file = web.get("/api/backup").content
    monkeypatch.setattr(backup, "MOST", 1000)
    r = web.post("/api/restore", content=file)
    assert r.status_code == 422 and "not enough space" in r.json()["detail"]


def test_a_failure_in_the_middle_changes_nothing(web, tmp_path):
    was = now(web)
    store = web.app.state.store
    file = tmp_path / "other.db"
    Store(file).close()
    c = sqlite3.connect(file)
    c.execute("DROP TABLE addresses")  # The last table, so all others are replaced already
    c.commit()
    c.close()
    with pytest.raises(sqlite3.OperationalError):
        store.replace(file)
    assert now(web) == was
    add(web, 1)


def test_the_old_photos_come_back_after_a_failure(web, monkeypatch):
    file, photo, was = web.get("/api/backup").content, web.folder / "photos" / "sample.png", now(web)
    photo.write_bytes(b"a newer picture")

    def full(_):
        raise sqlite3.OperationalError("database or disk is full")
    monkeypatch.setattr(web.app.state.store, "replace", full)
    id_ = web.post("/api/restore", content=file).json()["id"]
    with pytest.raises(sqlite3.OperationalError):
        web.post(f"/api/restore/{id_}")
    assert photo.read_bytes() == b"a newer picture" and now(web) == was
    monkeypatch.undo()
    monkeypatch.setenv("PINBIN_OPEN", "1")
    assert web.post(f"/api/restore/{id_}").status_code == 404, "It is used up. The person chooses the file again"
    restore(web, file)
    assert photo.read_bytes() != b"a newer picture"


def test_a_photo_with_any_name_that_a_record_can_have(web):
    photos, name = web.folder / "photos", "_" + "a" * 190 + ".webp"
    (photos / name).write_bytes(b"picture")
    (photos / ".hidden").write_bytes(b"not in the backup")
    assert web.post("/api/changes", json={"ref": "photo-12345", "message": "Photo", "actions": [{"do": "create", "kind": "part", "id": "pic", "data": {"name": "Pic", "type": "Tools", "photo": name}}]}).status_code == 200
    file = web.get("/api/backup").content
    (photos / name).unlink()
    restore(web, file)
    assert (photos / name).read_bytes() == b"picture"
    assert (photos / ".hidden").exists(), "Pinbin deletes only what the copy of before has"


def test_two_presses_at_the_same_time(web, monkeypatch):
    """The second one must not start when the first one has moved half of the files."""
    file, was, real, n = web.get("/api/backup").content, now(web)[1], backup.restore, []

    def slow(*a):
        n.append(1)
        time.sleep(.3)
        return real(*a)
    monkeypatch.setattr(backup, "restore", slow)
    id_ = web.post("/api/restore", content=file).json()["id"]
    with ThreadPoolExecutor(3) as pool:
        both = [pool.submit(web.post, f"/api/restore/{id_}") for _ in range(2)]
        time.sleep(.1)
        later = pool.submit(web.post, "/api/restore", content=file)  # Another device chooses a file in this moment
        assert sorted(f.result().status_code for f in both) == [200, 404] and later.result().status_code == 200
    assert len(n) == 1 and now(web)[1] == was and (web.folder / "photos" / "sample.png").exists()
    assert web.post(f"/api/restore/{later.result().json()['id']}").status_code == 200


def test_the_agent_has_no_tool_for_it(web):
    r = web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, headers={"Accept": "application/json"})
    assert "Restore from a file" not in json.dumps(r.json()) and {t["name"] for t in r.json()["result"]["tools"]} == {"guide", "look", "read", "change", "history", "feasibility"}


def test_the_last_five_copies_stay_by_their_time(web):
    """The number in the name is no order: 10 stands before 9."""
    old = web.folder / "backups"
    for i, n in enumerate((10, 11, 12, 7, 8, 9)):
        f = old / f"before-restore-{n}.zip"
        f.write_bytes(b"x")
        os.utime(f, (1000 + i, 1000 + i))
    assert restore(web, web.get("/api/backup").content)[1].status_code == 200
    left = {f.name for f in old.glob("before-restore-*.zip")}
    assert len(left) == 5 and {f"before-restore-{n}.zip" for n in (12, 7, 8, 9)} < left


def test_a_file_with_two_sets_of_records(web):
    out = io.BytesIO(web.get("/api/backup").content)
    with zipfile.ZipFile(out, "a") as z, pytest.warns(UserWarning):
        z.writestr("pinbin.db", b"other")
    r = web.post("/api/restore", content=out.getvalue())
    assert r.status_code == 422 and "not a backup" in r.json()["detail"]


def test_real_unpacked_bytes_cannot_pass_the_size_limit(web, monkeypatch, tmp_path):
    # Upload itself respects MOST even when the disk has plenty of free space
    good = web.get("/api/backup").content
    monkeypatch.setattr(backup, "MOST", 1000)
    r = web.post("/api/restore", content=good)
    assert r.status_code == 422 and "not enough space" in r.json()["detail"]
    # Streaming unpack sums bytes across files in chunks and rejects when total passes the limit
    tiny = packed(**{"pinbin.db": b"x", "photos/a.png": b"y"})
    seen = []

    class Chunked(io.BytesIO):
        def read(self, size=-1):
            seen.append(size)
            return super().read(size)

    monkeypatch.setattr(zipfile.ZipFile, "open", lambda self, info, *a, **kw: Chunked(b"0" * 600))
    r2 = web.post("/api/restore", content=tiny)
    assert r2.status_code == 422 and "not enough space" in r2.json()["detail"]
    assert seen and all(isinstance(s, int) and s > 0 for s in seen)
    # A backup whose real unpacked bytes equal the limit still unpacks
    monkeypatch.undo()
    with zipfile.ZipFile(io.BytesIO(good)) as z:
        exact = sum(len(z.read(i)) for i in z.infolist())
    monkeypatch.setattr(backup, "MOST", exact)
    out = tmp_path / "exact"
    out.mkdir()
    assert backup.unpack(io.BytesIO(good), out)["photos"] >= 0


def test_failed_restore_removes_newly_added_photos(web, monkeypatch):
    photos = web.folder / "photos"
    extra = photos / "brand-new.png"
    extra.write_bytes(b"new-img")
    file = web.get("/api/backup").content
    extra.unlink()

    def full(_):
        raise sqlite3.OperationalError("database or disk is full")
    monkeypatch.setattr(web.app.state.store, "replace", full)
    id_ = web.post("/api/restore", content=file).json()["id"]
    with pytest.raises(sqlite3.OperationalError):
        web.post(f"/api/restore/{id_}")
    assert not extra.exists()
