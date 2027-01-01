"""What each kind of record can hold. Everything that writes a record goes through check()."""

import json
import re
from pathlib import Path
from urllib.parse import urlparse

TYPES = (
    "Boards", "Screens", "Lights and sound", "Buttons and knobs", "Sensors", "Motors", "Small parts", "Power",
    "Wires and sockets", "Boards to build on", "Screws and covers", "Tools",
)
PLACES = {"part": "parts", "project": "projects", "draft": "drafts", "buy": "to-buy", "organizer": "settings/storage"}  # The first word in the address of each page
STATES = ("buy", "ordered", "arrived")
BUILD = ("building", "built", "apart")
MOST_ROWS, MOST_IN_A_ROW = 16, 10  # Of an organizer, so that each drawer is large enough for a finger on a phone
DRAWER = re.compile(r"@([a-z0-9][a-z0-9-]{0,63})/([1-9][0-9]{0,5})")  # A place that is a drawer: the id of the organizer, and the number of the drawer
COLORS = ("Black", "Red", "Blue", "Green", "Yellow", "White", "Orange", "Brown", "Purple", "Gray")  # As in static/js/engine/core.js


def from_files(folder):
    """A project that is saved as files: its data, its layout, and its program if it has one. Returns its id and the record."""
    data, program = json.loads((folder / "project.json").read_text("utf-8")), folder / f"{folder.name}.ino"
    return data["id"], {k: v for k, v in data.items() if k not in ("id", "program")} | {
        "plan": json.loads((folder / "layout.json").read_text("utf-8"))} | ({"code": program.read_text("utf-8").strip()} if program.exists() else {})


# Two finished projects, as records: for a new workshop, the tests and the agent. Each folder also opens in the Arduino app. The easy one is first
EXAMPLES = dict(from_files(Path(__file__).parent / "examples" / f) for f in ("night_light", "knob_timer"))


class Invalid(ValueError):
    """The change cannot be saved as it is. The message says why, for the person or agent that sent it."""


def _text(limit, needed=False):
    def rule(v):
        if not isinstance(v, str):
            raise Invalid("must be text")
        v = v.strip()
        if needed and not v:
            raise Invalid("must not be empty")
        if len(v) > limit:
            raise Invalid(f"is too long: {len(v)} characters, and {limit} fit")
        return v
    return rule


def _one_of(allowed):
    def rule(v):
        if v not in allowed:
            raise Invalid("must be one of: " + ", ".join(allowed))
        return v
    return rule


def _whole(least, most):
    def rule(v):
        if type(v) is not int or not least <= v <= most:
            raise Invalid(f"must be a whole number from {least} to {most}")
        return v
    return rule


def _yes_no(v):
    if type(v) is not bool:
        raise Invalid("must be true or false")
    return v


def _url(v):
    v = _text(1000)(v)
    if v:
        try:
            u = urlparse(v)
            good = u.scheme in ("http", "https") and u.hostname and not re.search(r"[\s<>^|%\\]", u.netloc) and (u.port or 1)  # The page reads the name of the shop from it
        except ValueError:  # Such as https://[a
            good = False
        if not good:
            raise Invalid("must be a web address that starts with https://")
    return v


def _photo(v):
    v = _text(200)(v)
    if v and not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9._-]*\.(webp|png|jpg|jpeg)", v):
        raise Invalid("must be the file name of a saved photo")
    return v


def _rows(fields, most):
    """A list of small records. fields: name -> rule."""
    def rule(v):
        if not isinstance(v, list) or len(v) > most:
            raise Invalid(f"must be a list with at most {most} rows")
        out = []
        for n, row in enumerate(v, 1):
            try:
                out.append(_fields(row, fields))
            except Invalid as e:
                raise Invalid(f"row {n}: {e}") from None
        return out
    return rule


def _fields(data, fields):
    if not isinstance(data, dict):
        raise Invalid("must be a set of named fields")
    out = {}
    for k, v in data.items():
        if k not in fields:
            raise Invalid(f"{k} is not a field. Use: {', '.join(fields)}")
        try:
            out[k] = fields[k](v)
        except Invalid as e:
            raise Invalid(f"{k} {e}") from None
    return out


def _tree(most, deepest=8):
    """Data with parts inside it. The engine checks what it means. This rule only keeps it small and plain."""
    def plain(v, deep):
        if isinstance(v, dict):
            return deep and all(isinstance(k, str) and len(k) <= 40 and k != "__proto__" for k in v) and all(plain(x, deep - 1) for x in v.values())
        if isinstance(v, list):
            return deep and all(plain(x, deep - 1) for x in v)
        return v is None or type(v) in (str, bool) or type(v) in (int, float) and abs(v) < 1e9

    def rule(v):
        if not isinstance(v, (dict, list)) or not plain(v, deepest):
            raise Invalid("must be plain data: names, lists, text and numbers")
        long = len(json.dumps(v))
        if long > most:
            raise Invalid(f"is too long: at most {most} characters, and this has {long}")
        return v
    return rule


def cable_kinds(project):
    """Jumper records used by any variant. Older plans chose the cables only when opened."""
    plan = project.get("plan") or {}
    if "cables" not in plan:
        return ("mm", "mf", "ff") if project.get("boards") or any(o.get("beside") for o in project["with"].values()) else ()
    cables = plan["cables"]
    if not isinstance(cables, dict):
        return ()
    return tuple(dict.fromkeys(w["k"] for rows in cables.values() if isinstance(rows, list)
                               for w in rows if isinstance(w, dict) and isinstance(w.get("k"), str)))


def _boards(v):
    v = _tree(4000)(v)
    if not isinstance(v, dict) or not all(isinstance(b, dict) and isinstance(b.get("part"), str) for b in v.values()):
        raise Invalid('must name each board with its part, for example {"front": {"part": "pcb-a", "name": "Front board"}}')
    return v


def _with(v):
    v = _tree(24000)(v)
    if not isinstance(v, dict) or not all(isinstance(o, dict) and isinstance(o.get("part"), str) for o in v.values()):
        raise Invalid('must name each thing with its part, for example {"led": {"part": "ledr", "legs": {…}}}')
    return v


def _marks(v):
    """The steps that are done, each by its title in small letters."""
    if not isinstance(v, list) or len(v) > 300 or not all(isinstance(s, str) and re.fullmatch(r"[a-z0-9-]{1,80}", s) for s in v):
        raise Invalid("must be a list with at most 300 steps, each as small letters, numbers and -")
    return sorted(set(v))


def _wires(v):
    """The colors that the person chose. A wire that is not here has the color of the plan."""
    if not isinstance(v, dict) or len(v) > 200 or not all(re.fullmatch(r"[\w.<-]{1,60}", k) and c in (*COLORS, "Grey") for k, c in v.items()):
        raise Invalid("must give each wire one of these colors: " + ", ".join(COLORS))
    return v


def _line(limit):
    """A name on a label: one line, with single spaces."""
    return lambda v: _text(limit, True)(" ".join(v.split()) if isinstance(v, str) else v)


def _drawers(v):
    """The rows of an organizer from the top, each from the left."""
    if not isinstance(v, list) or not 1 <= len(v) <= MOST_ROWS or not all(isinstance(r, list) and 1 <= len(r) <= MOST_IN_A_ROW for r in v):
        raise Invalid(f"must be 1 to {MOST_ROWS} rows, and each row 1 to {MOST_IN_A_ROW} drawers")
    out = []
    for n, r in enumerate(v, 1):
        try:
            out.append(_rows(_DRAWER, MOST_IN_A_ROW)(r))
        except Invalid as e:
            raise Invalid(f"row {n}, drawer {str(e).removeprefix('row ')}") from None
    names = [q.get("name", "").casefold() for r in out for q in r]
    if "" in names:
        raise Invalid("need a name for each drawer")
    twice = next((q["name"] for r in out for q in r if names.count(q["name"].casefold()) > 1), None)
    if twice:
        raise Invalid(f"have two drawers with the name {twice}")
    return out


def _suggest(v):
    v = _fields(v, {"place": _text(80, True), "why": _text(120)})
    if v and "place" not in v:
        raise Invalid("needs a place")
    return v


_MM = _whole(1, 2000)
_DRAWER = {"id": _whole(1, 999999), "name": _line(24), "w": _MM, "h": _MM, "d": _MM}  # Inside, in mm: width, height and depth. Pinbin gives the id
_SOURCE = {"name": _text(120, True), "url": _url, "say": _text(200)}
_FACT = {"name": _text(40, True), "value": _text(60, True), "say": _text(330), "src": _whole(0, 30)}
_PIN = {"name": _text(24, True), "role": _text(60), "say": _text(330)}

KINDS = {
    "part": {
        "name": _text(80, True),
        "type": _one_of(TYPES),
        "model": _text(80),
        "what": _text(330),  # What it does for the person
        "care": _text(330),  # What to take care of
        "check": _rows({"title": _text(80, True), "say": _text(330, True), "src": _whole(0, 30)}, 5),  # A problem with this copy
        "unsure": _yes_no,  # Nobody has checked the details of this copy
        "facts": _rows(_FACT, 30),
        "pins": _rows(_PIN, 100),
        "src": _rows(_SOURCE, 31),  # Facts and checks point to a row of this list
        "look": _text(40),  # From before 26 December 2026. Nothing reads it, but an old record can have it
        "photo": _photo,
        "place": _text(80),  # Words, such as Blue box, or a drawer. store.py turns “Desk organizer, A2” into the drawer
        "suggest": _suggest,  # A drawer that the agent suggests, and why. It waits until the person keeps or deletes it, or moves the part
        "shape": _tree(90000, 14),  # Its own model: sizes, places and colors. ../node/shape.js checks what it means. Only Keep writes it
        "newshape": _tree(90000, 14),  # A model that waits. The person sees it on the page of the part, and keeps or deletes it
        "fit": _tree(12000),  # Its legs, size and limits. A project needs them to use the part.
        "note": _text(2000),
        "count": _text(40),  # From the old Pinbin: words instead of a number, such as "Some". They only mean that nobody has counted yet. New ones are not needed
    },
    "buy": {
        "part": _text(80, True),
        "want": _whole(1, 9999),
        "state": _one_of(STATES),
        "order": _text(60),  # Things that come in one package have the same name here
        "link": _url,
        "price": _text(40),
        "note": _text(2000),
    },
    "project": {  # Data only. It says which parts there are and what connects to what. Pinbin makes the layout, the steps and the pictures.
        "name": _text(40, True),
        "goal": _text(90, True),
        "about": _text(330),
        "board": _text(20, True),
        "bread": _text(20),  # The part record of the breadboard, if it is not the half-size one
        "breads": _whole(1, 2),  # 2: two half-size breadboards, side by side
        "with": _with,
        "nets": _tree(8000),
        "apart": _tree(1000),
        "screen": _tree(100),
        "stages": _tree(20000),
        "help": _tree(12000),
        "checks": _tree(12000),
        "code": _text(40000),  # The program, if this project has one
        # Only for a board that you solder
        "boards": _boards,  # Named perfboards when the project spans 2 to 4 boards
        "worn": _yes_no,
        "solder": _tree(12000),  # The parts in the order in which the person solders them
        "wiring": _tree(12000),  # What each wire is for
        "tests": _tree(8000),  # Beep tests before power
        "variants": _tree(8000),
        "wire": _text(20),  # The part record of the wire
        "sources": _tree(4000),
        "trial": _tree(1000),  # An earlier try on the desk that still has some of the parts
        "plan": _tree(120000),  # The layout. Only Pinbin writes it.
        "archived": _yes_no,  # It stands in the archive, below the other projects
    },
    "draft": {  # A change that waits for the person. Only Pinbin writes it, and nothing in it counts until they keep it.
        "project": _text(64, True),  # The project that it makes or changes
        "say": _text(200),
        "actions": _tree(300000, 16),
        "show": _tree(300000, 16),  # The project as it would be, with its layout
        "parts": _tree(300000, 16),  # Each part record that it makes or changes, as it would be
    },
    "organizer": {  # A thing with drawers. A part in it has the drawer as its place
        "name": _line(60),
        "rows": _drawers,
    },
    "build": {  # One try to build a project. The plan stays as it is, and a second try is a new build.
        "project": _text(64, True),
        "state": _one_of(BUILD),
        "variant": _text(24),
        "done": _marks,
        "wires": _wires,
    },
}
NEEDED = {"part": ("name", "type"), "buy": ("part", "want", "state"), "build": ("project", "state"), "draft": ("project", "actions", "show"), "organizer": ("name", "rows"),
          "project": ("name", "goal", "board", "with", "stages")}


def check(kind, data, whole=True):
    """The data as it is saved. Empty values are left out, so that 'nothing there' has one form."""
    if not isinstance(kind, str) or kind not in KINDS:
        raise Invalid(f"{kind!r} is not a kind of record. Use: {', '.join(KINDS)}")
    out = _fields(data, KINDS[kind])
    if not whole:
        return out
    out = {k: v for k, v in out.items() if v not in ("", [], {}, False)}
    for k in NEEDED[kind]:
        if k not in out:
            raise Invalid(f"{k} is missing")
    n = len(out.get("src", []))
    for k in ("facts", "check"):
        for row in out.get(k, []):
            if row.get("src", 0) >= max(n, 1):
                raise Invalid(f"{k}: source {row['src']} is not in src")
    return out
