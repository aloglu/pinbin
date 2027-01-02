"""A small workshop that nobody owns, for the browser tests. Usage: python -m tests.sample DATA_DIR [projects [draft]], or DATA_DIR RECORDS.json for only these records"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from pinbin.kinds import EXAMPLES, from_files
from pinbin.store import Store

TIMER = from_files(Path(__file__).parent / "projects" / "knob_timer")
METER = from_files(Path(__file__).parent / "projects" / "meter")  # An invented project on a board for solder. Nobody builds it
DATA = json.loads((Path(__file__).parent / "parts.json").read_text("utf-8"))  # Plain blocks, legs and limits for the parts below. They are invented, or they belong to Night light and Knob timer. Pinbin itself knows no part
LED = "A light with two legs. The long leg is plus and the short leg is minus. The other way around, it stays dark."
PARTS = [
    ("uno", 1, {"name": "Arduino Uno", "type": "Boards", "model": "R3", "what": "The computer of a project. It does what your program says, again and again.",
                "care": "One pin is strong enough for one light, up to 20 mA. A motor needs more.", "photo": "sample.png",
                "facts": [{"name": "Power in", "value": "USB, 5 V", "say": "One cable for both: power, and new programs.", "src": 0}, {"name": "Each pin gives", "value": "20 mA"}],
                "check": [{"title": "The small light is weak", "say": "This is a warning for the tests. Look at it closely."}],
                "src": [{"name": "Arduino Uno pins", "url": "https://docs.arduino.cc/", "say": "The maker’s own document"}]}),
    ("lcd", 1, {"name": "Text screen, 16 × 2", "type": "Screens", "what": "It has room for 32 letters, in two lines.", "care": "It needs 5 V.", "place": "Blue box"}),
    ("ledr", 5, {"name": "Red LED, 5 mm", "type": "Lights and sound", "what": LED, "care": "It needs a [[resistor]], or it burns.", "place": "Drawer 2"}),
    ("ledy", 0, {"name": "Yellow LED, 5 mm", "type": "Lights and sound", "what": LED, "count": "Some", "place": "Drawer 2"}),
    ("sensor-a", 0, {"name": "Air sensor", "type": "Sensors", "what": "It measures the temperature.", "care": "Compare the names of its pins with the plan.", "unsure": True}),
    ("c104", 3, {"name": "Flat capacitor, 90 nF", "type": "Small parts", "what": "It stores a little electricity and gives it back very quickly."}),
    ("charger", 1, {"name": "Battery charger", "type": "Power", "what": "This board charges one battery.", "photo": "sample.png",
                    "pins": [{"name": "B+", "role": "Battery plus"}, {"name": "B-", "role": "Battery minus", "say": "Connect this one first."}]}),
    ("finder", 1, {"name": "Distance finder", "type": "Sensors", "what": "It sees how near your hand is."}),
    ("long-pins", 2, {"name": "Row of 40 long pins", "type": "Wires and sockets", "what": "Break it by hand at the length that you want."}),
    ("box", 1, {"name": "Clear box", "type": "Tools", "what": "It keeps small parts apart."}),
    *[(f"screw-{n}", n, {"name": f"Screw, {n} mm", "type": "Screws and covers", "what": "It holds two things together."}) for n in range(1, 41)],
]
BUYS = [("buy-1", "sensor-a", 1, "ordered", "Blue shop"), ("buy-2", "c104", 20, "ordered", "Blue shop"), ("buy-3", "ledy", 10, "ordered", ""),
        ("buy-4", "screw-3", 2, "buy", "")]

# With "projects", also every part that the three projects need: the id, how many, the kind, and the name
MORE = [tuple(x.split("|")) for x in """
board-a|1|Boards|Test board A
screen-a|1|Screens|Test screen A
knob-a|0|Buttons and knobs|Test knob A
cap-a|1|Buttons and knobs|Test cap for the knob
switch-a|3|Buttons and knobs|Test switch A
pcb-a|0|Boards to build on|Test board for solder
r100000|5|Small parts|Resistor, 100 kΩ
cap-big|5|Small parts|Capacitor, 10 µF
socket-a|5|Wires and sockets|Test socket and plug
row-a|2|Wires and sockets|Row of 40 sockets
wire-a|0|Wires and sockets|Thin wire
battery-a|1|Power|Test battery A
tape-a|1|Screws and covers|Tape
post-a|5|Screws and covers|Post, 6 mm
bread|2|Boards to build on|Breadboard, half size
ldr|2|Sensors|Light sensor, 5 mm
r10000|9|Small parts|Resistor, 10 kΩ
r1000|9|Small parts|Resistor, 1 kΩ
r220|9|Small parts|Resistor, 220 Ω
btn|4|Buttons and knobs|Push button, 12 mm
mm|30|Wires and sockets|Jumper wire, pin to pin
mf|20|Wires and sockets|Jumper wire, pin to socket
link|40|Wires and sockets|Short wire, bent
usbb|1|Wires and sockets|USB cable, type B
ec11|1|Buttons and knobs|Turning knob
buzz|2|Lights and sound|Buzzer, 5 V
npn|10|Small parts|Transistor
""".strip().splitlines()]


def add(folder, file):
    """More records from a file, such as the invented boards of tests/js/more-boards.mjs. Their layouts are known, so nobody waits for the planner."""
    more, s = json.loads(Path(file).read_text("utf-8")), Store(Path(folder) / "pinbin.db")
    bare = lambda r: {k: v for k, v in r.items() if k not in ("id", "rev", "owned")}
    s.apply("sample-more", "import", "More records", [a for r in more["part"] for a in (
        {"do": "create", "kind": "part", "id": r["id"], "data": bare(r)}, {"do": "add", "id": r["id"], "more": r["owned"]})] + [{"do": "create", "kind": "project", "id": r["id"], "data": bare(r)} for r in more["project"]] + [{"do": "create", "kind": "draft", "id": r["id"], "data": bare(r)} for r in more.get("draft", [])])
    s.close()


def fill(folder, projects=False, draft=False):
    folder = Path(folder)
    (folder / "photos").mkdir(parents=True, exist_ok=True)
    im = Image.new("RGB", (400, 300), "white")
    ImageDraw.Draw(im).rectangle((80, 70, 320, 230), fill="#1f7a45")
    im.save(folder / "photos" / "sample.png")
    s = Store(folder / "pinbin.db")
    s.apply("sample-parts", "import", "Sample workshop", [a for i, n, d in PARTS for a in (
        {"do": "create", "kind": "part", "id": i, "data": {**DATA.get(i, {}), **d}}, {"do": "add", "id": i, "more": n})])
    s.apply("sample-buys", "import", "Sample shopping list", [
        {"do": "create", "kind": "buy", "id": i, "data": {"part": p, "want": n, "state": st, "order": o}} for i, p, n, st, o in BUYS])
    if projects:
        s.apply("sample-projects", "import", "Parts for the projects", [a for i, n, t, name in MORE for a in (
            {"do": "create", "kind": "part", "id": i, "data": {**DATA.get(i, {}), "name": name, "type": t, "what": "A part for the tests."}}, {"do": "add", "id": i, "more": int(n)}) if a["do"] == "create" or a["more"]] + [
            {"do": "create", "kind": "buy", "id": "buy-9", "data": {"part": "knob-a", "want": 2, "state": "ordered"}},
            *({"do": "create", "kind": "project", "id": i, "data": d} for i, d in [*EXAMPLES.items(), TIMER, METER])])
    if draft:  # A dimmer night light with a new part. The layout is the known one, because the resistor has the same size.
        show, r470 = json.loads(json.dumps(EXAMPLES["night"])), {"name": "Resistor, 470 Ω", "type": "Small parts", "what": "It holds more electricity back.", "fit": {"ohm": 470}}
        show |= {"name": "Dim light", "goal": "A softer light that comes on when the room gets dark."}
        show["with"]["r220"] |= {"part": "r470", "name": "470 Ω resistor"}
        buy = {"part": "r470", "want": 5, "state": "buy"}
        s.apply("sample-draft", "agent", "A softer light for the bedroom", [{"do": "create", "kind": "draft", "id": "draft-1", "data": {
            "project": "dim", "say": "A softer light for the bedroom", "show": show, "parts": [{**r470, "id": "r470", "rev": 1, "owned": 0}],
            "actions": [{"do": "create", "kind": "part", "id": "r470", "data": r470}, {"do": "create", "kind": "project", "id": "dim", "data": {k: v for k, v in show.items() if k != "plan"}},
                        {"do": "create", "kind": "buy", "id": "buy-r470", "data": buy}]}}])
    s.close()


if __name__ == "__main__":
    files = [a for a in sys.argv[2:] if a.endswith(".json")]
    if not files:
        fill(sys.argv[1], "projects" in sys.argv, "draft" in sys.argv)
    for file in files:
        add(sys.argv[1], file)
