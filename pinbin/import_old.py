"""Bring the parts of the old Pinbin into an empty new one. It only reads the old data.

Usage: python -m pinbin.import_old OLD_DB OLD_PHOTOS NEW_FOLDER PLAN.json

The plan is a list of parts. Each one has an id, the id of the old record (or ""), the new texts, and maybe "own" and "buy".
What the plan does not say comes from the old record: the count, the photo, the place, the pins, the sources and some facts.
"""

import json
import shutil
import sqlite3
import sys
from pathlib import Path
from urllib.parse import urlparse

from .kinds import KINDS
from .store import Store

UNSURE = "This comes from your old Pinbin. Nobody has checked it with the maker."
ROLES = {"pwr": "Power", "gnd": "Ground", "sig": "Signal", "nc": "Not used", "battery_pos": "Battery plus", "battery_neg": "Battery minus",
         "load_pos": "Power out, plus", "load_neg": "Power out, minus"}


def volts(v):
    low, high = (f"{x:g}" for x in v)
    return f"{low} V" if low == high else f"{low} to {high} V"


def from_old(r):
    e = json.loads(r["electrical_facts"] or "{}")
    urls = [u for u in dict.fromkeys([*e.get("sources", []), r["source_url"]]) if u and urlparse(u).scheme in ("http", "https")]
    pages = [u for u in urls if not urlparse(u).path.lower().endswith((".jpg", ".png", ".webp"))][:10]
    out = {"photo": r["image_path"], "place": r["location"],
           "src": [{"name": "Page of " + urlparse(u).netloc.removeprefix("www."), "url": u, "say": "Your old Pinbin used it"} for u in pages]}
    known = bool(pages) and bool(e.get("sources"))
    facts = [("Power in", volts(e["vin"]), "vin") if e.get("vin") else None, ("Its number", e["i2c"], "i2c") if e.get("i2c") else None,
             ("It holds", f"{e['mah']:g} mAh", "mah") if e.get("mah") else None]
    for name, value, key in filter(None, facts):
        sure = known and key not in e.get("unverified", [])
        out.setdefault("facts", []).append({"name": name, "value": value, **({"src": 0} if sure else {"say": UNSURE})})
    out["pins"] = [{"name": p["label"], "role": ROLES.get(p.get("role")) or ROLES.get(p.get("kind"), "")} for p in e.get("pins", [])]
    return out


def bring(old_db, old_photos, folder, plan):
    folder, old_photos = Path(folder), Path(old_photos)
    (folder / "photos").mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(f"file:{old_db}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    old = {r["id"]: r for r in db.execute("SELECT * FROM parts")}
    db.close()
    store = Store(folder / "pinbin.db")
    try:
        if store.version():
            raise SystemExit("There is already something in the new Pinbin. Pinbin did not change it.")
        parts, buys = [], []
        for p in plan:
            r = old.pop(p["old"]) if p.get("old") else None
            data = from_old(r) if r is not None else {}
            for k in KINDS["part"]:
                if p.get(k):
                    data[k] = p[k]
            if data.get("photo"):
                if (old_photos / data["photo"]).is_file():
                    shutil.copyfile(old_photos / data["photo"], folder / "photos" / data["photo"])
                else:
                    del data["photo"]
            parts += [{"do": "create", "kind": "part", "id": p["id"], "data": data},
                      {"do": "add", "id": p["id"], "more": p.get("own", r["quantity"] if r is not None else 0)}]
            if p.get("buy"):
                buys.append({"do": "create", "kind": "buy", "id": "buy-" + p["id"], "data": {"part": p["id"], **p["buy"]}})
        if old:
            raise SystemExit("The plan forgets these old parts: " + ", ".join(map(str, old)))
        store.apply("import-old-pinbin", "import", "Came from the old Pinbin", parts + buys)
        return len(plan), len(buys)
    finally:
        store.close()


if __name__ == "__main__":
    print("%d parts, %d of them on the shopping list" % bring(*sys.argv[1:4], json.loads(Path(sys.argv[4]).read_text("utf-8"))))
