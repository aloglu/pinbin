"""A small workshop that nobody owns, for the browser tests. Usage: python -m tests.sample DATA_DIR [projects [draft]]"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from pinbin.kinds import EXAMPLES, from_files
from pinbin.store import Store

KADRAN = from_files(Path(__file__).parent / "projects" / "kadran")  # A project on a board for solder
DATA = json.loads((Path(__file__).parent / "parts.json").read_text("utf-8"))  # Plain models, legs and limits for the parts below. Pinbin itself knows no part
LED = "A small light. Electricity can go through it one way only: in at the long leg, out at the short leg."
PARTS = [
    ("uno", 1, {"name": "Arduino Uno, copy", "type": "Boards", "model": "CH340", "what": "A small computer on a board. It runs one program: yours.",
                "care": "A pin can give 20 mA. That is enough for one small light, but not for a motor.", "photo": "sample.png",
                "facts": [{"name": "Power in", "value": "USB, 5 V", "say": "The square USB socket gives it power and programs.", "src": 0}, {"name": "Each pin gives", "value": "20 mA"}],
                "check": [{"title": "Your chip is a newer version", "say": "Your computer can refuse to send programs to it."}],
                "src": [{"name": "Arduino Uno pins", "url": "https://docs.arduino.cc/", "say": "The maker’s own document"}]}),
    ("lcd", 1, {"name": "Text screen, 16 × 2", "type": "Screens", "what": "It shows two lines of 16 letters.", "care": "It needs 5 V.", "place": "Blue box"}),
    ("ledr", 5, {"name": "Red LED, 5 mm", "type": "Lights and sound", "what": LED, "care": "Always use a [[resistor]] with it.", "place": "Drawer 2"}),
    ("ledy", 0, {"name": "Yellow LED, 5 mm", "type": "Lights and sound", "what": LED, "count": "Some", "place": "Drawer 2"}),
    ("aht", 0, {"name": "Air sensor", "type": "Sensors", "what": "It measures the temperature.", "care": "Read the small letters on your board first.", "unsure": True}),
    ("c104", 3, {"name": "Small capacitor, 100 nF", "type": "Small parts", "what": "It holds a little electricity, like a very small water tank."}),
    ("charger", 1, {"name": "Battery charger", "type": "Power", "what": "This board charges one battery.", "photo": "sample.png",
                    "pins": [{"name": "B+", "role": "Battery plus"}, {"name": "B-", "role": "Battery minus", "say": "Connect this one first."}]}),
    ("finder", 1, {"name": "Distance finder, HC-SR04", "type": "Sensors", "what": "It measures how far away something is."}),
    ("pins-15", 2, {"name": "Row of 40 long pins", "type": "Wires and sockets", "what": "You can break off as many pins as you need."}),
    ("box", 1, {"name": "Clear box", "type": "Tools", "what": "It keeps small parts apart."}),
    *[(f"screw-{n}", n, {"name": f"Screw, {n} mm", "type": "Screws and covers", "what": "It holds two things together."}) for n in range(1, 41)],
]
BUYS = [("buy-1", "aht", 1, "ordered", "Blue shop"), ("buy-2", "c104", 20, "ordered", "Blue shop"), ("buy-3", "ledy", 10, "ordered", ""),
        ("buy-4", "screw-3", 2, "buy", "")]

# With "projects", also every part that the three projects need: the id, how many, the kind, and the name
MORE = [tuple(x.split("|")) for x in """
xiao|1|Boards|XIAO ESP32-S3
round|1|Screens|Round screen, 1.28 inch
enc2|0|Buttons and knobs|Turning knob with button, blue
kcap|1|Buttons and knobs|Black cap for the knob
slide|4|Buttons and knobs|Slide switch
pb|0|Boards to build on|Board for solder, 5 × 7 cm
r220000|2|Small parts|Resistor, 220 kΩ
c47|20|Small parts|Capacitor, 47 µF
jst|20|Wires and sockets|Battery socket and plug
sockets|2|Wires and sockets|Socket row, 40 holes
wire-30|0|Wires and sockets|Very thin wire, yellow
lipo|2|Power|Battery, 500 mAh
tape|1|Screws and covers|Yellow heat tape
spacer|0|Screws and covers|Hard support block
post-8|12|Screws and covers|Brass post, 8 mm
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
ec11|1|Buttons and knobs|Turning knob, black
buzz|2|Lights and sound|Buzzer, 5 V
npn|10|Small parts|Transistor, 2N2222
""".strip().splitlines()]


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
            {"do": "create", "kind": "buy", "id": "buy-9", "data": {"part": "enc2", "want": 2, "state": "ordered"}},
            *({"do": "create", "kind": "project", "id": i, "data": d} for i, d in [*EXAMPLES.items(), KADRAN])])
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
    fill(sys.argv[1], "projects" in sys.argv, "draft" in sys.argv)
