"""A small workshop that nobody owns, for the browser tests. Usage: python -m tests.new.sample DATA_DIR"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

from pinbin.store import Store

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
    ("box", 1, {"name": "Clear box", "type": "Tools", "what": "It keeps small parts apart."}),
    *[(f"screw-{n}", n, {"name": f"Screw, {n} mm", "type": "Screws and covers", "what": "It holds two things together."}) for n in range(1, 41)],
]
BUYS = [("buy-1", "aht", 1, "ordered", "Blue shop"), ("buy-2", "c104", 20, "ordered", "Blue shop"), ("buy-3", "ledy", 10, "ordered", ""),
        ("buy-4", "screw-3", 2, "buy", "")]


def fill(folder):
    folder = Path(folder)
    (folder / "photos").mkdir(parents=True, exist_ok=True)
    im = Image.new("RGB", (400, 300), "white")
    ImageDraw.Draw(im).rectangle((80, 70, 320, 230), fill="#1f7a45")
    im.save(folder / "photos" / "sample.png")
    s = Store(folder / "pinbin.db")
    s.apply("sample-parts", "import", "Sample workshop", [a for i, n, d in PARTS for a in (
        {"do": "create", "kind": "part", "id": i, "data": d}, {"do": "add", "id": i, "more": n})])
    s.apply("sample-buys", "import", "Sample shopping list", [
        {"do": "create", "kind": "buy", "id": i, "data": {"part": p, "want": n, "state": st, "order": o}} for i, p, n, st, o in BUYS])
    s.close()


if __name__ == "__main__":
    fill(sys.argv[1])
