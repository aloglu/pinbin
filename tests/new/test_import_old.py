"""The import from the old Pinbin: it takes everything over, says what nobody checked, and never touches the old data."""

import json
import sqlite3

import pytest

from pinbin.import_old import UNSURE, bring
from pinbin.store import Store

FACTS = {"vin": [3.3, 5], "i2c": "0x38", "mah": 500, "unverified": ["vin"], "sources": ["https://www.maker.example/sheet", "https://maker.example/a.png"],
         "pins": [{"label": "V+", "kind": "pwr"}, {"label": "B-", "kind": "gnd", "role": "battery_neg"}, {"label": "X", "kind": "odd"}]}


@pytest.fixture
def old(tmp_path):
    db = sqlite3.connect(tmp_path / "old.db")
    db.execute("CREATE TABLE parts (id INTEGER, quantity INTEGER, image_path TEXT, location TEXT, source_url TEXT, electrical_facts TEXT)")
    db.executemany("INSERT INTO parts VALUES (?, ?, ?, ?, ?, ?)", [
        (1, 4, "a.png", "Blue box", "https://shop.example/x", json.dumps(FACTS)),
        (2, 1, "lost.png", "", "javascript:alert(1)", json.dumps({"vin": [5, 5]})),
        (3, 7, "", "", "", None)])
    db.commit()
    db.close()
    (tmp_path / "photos").mkdir()
    (tmp_path / "photos" / "a.png").write_bytes(b"picture")
    return tmp_path


def plan(*more):
    return [{"id": "air", "old": 1, "name": "Air sensor", "type": "Sensors", "what": "It feels the air."},
            {"id": "lamp", "old": 2, "name": "Lamp", "type": "Lights and sound", "own": 0, "buy": {"want": 2, "state": "ordered", "order": "Blue shop"}},
            {"id": "wire", "old": 3, "name": "Wire", "type": "Wires and sockets"},
            {"id": "new", "old": "", "name": "New thing", "type": "Tools"}, *more]


def bring_all(old, plan):
    return bring(old / "old.db", old / "photos", old / "new", plan)


def test_everything_comes_over(old):
    before = (old / "old.db").read_bytes()
    assert bring_all(old, plan()) == (4, 1)
    s = Store(old / "new" / "pinbin.db")
    now = s.all()
    air, lamp, wire, new = now["part"]
    assert [p["owned"] for p in now["part"]] == [4, 0, 7, 0]
    assert (air["place"], air["photo"], air["what"]) == ("Blue box", "a.png", "It feels the air.")
    assert (old / "new" / "photos" / "a.png").read_bytes() == b"picture"
    assert [x["url"] for x in air["src"]] == ["https://www.maker.example/sheet", "https://shop.example/x"] and air["src"][0]["name"] == "Page of maker.example"
    assert air["facts"] == [{"name": "Power in", "value": "3.3 to 5 V", "say": UNSURE}, {"name": "Its number", "value": "0x38", "src": 0}, {"name": "It holds", "value": "500 mAh", "src": 0}]
    assert [(p["name"], p.get("role", "")) for p in air["pins"]] == [("V+", "Power"), ("B-", "Battery minus"), ("X", "")]
    assert "photo" not in lamp and not lamp.get("src") and lamp["facts"] == [{"name": "Power in", "value": "5 V", "say": UNSURE}]
    assert now["buy"][0]["part"] == "lamp" and now["buy"][0]["state"] == "ordered" and s.history("air")[0]["actor"] == "import"
    s.close()
    assert (old / "old.db").read_bytes() == before


def test_it_forgets_nothing(old):
    with pytest.raises(SystemExit, match="forgets these old parts: 3"):
        bring_all(old, [p for p in plan() if p["old"] != 3])


def test_it_never_writes_over_a_workshop(old):
    bring_all(old, plan())
    with pytest.raises(SystemExit, match="already something"):
        bring_all(old, plan())
