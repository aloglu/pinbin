# A part

```
{"name": "Distance sensor, HC-SR04", "type": one of the types below, "model": "HC-SR04",
 "what": "What it does for the person.", "care": "What to take care of.",
 "facts": [{"name": "Power", "value": "5 V", "say": "What that means.", "src": 0}],
 "pins": [{"name": "Trig", "role": "Starts a measurement", "say": "…"}],
 "check": [{"title": "Read the names on your board", "say": "…", "src": 0}],
 "src": [{"name": "Maker's sheet", "url": "https://…", "say": "What it proves"}],
 "unsure": true, "place": "Drawer 2", "note": "…", "fit": {…}}
```
Only `name` and `type` are needed. If a part with this name exists, read “Another one of the same” in the guide “start” first. Types: {TYPES}. `src` in a fact is the row in the list `src`. The first row is 0. Before you write a `place`, look which places exist, and use the same words. Read “Storage” in the guide “start”. A `note` can have simple Markdown: `**bold**`, `*italic*`, `# heading`, `- list` and `[name](https://…)`. Pinbin keeps the count itself: create the part, then use `add` or `count` in the same change.

## Its picture
You make the 3D model of a part and send it as data. Read the guide “model” first. Pinbin draws it, and the person keeps or deletes it. Common small things, such as LEDs, pins and jumper wires, have ready-made models, and that guide names them. Pinbin knows no other part by itself. A good model needs good photos of the person's own part, and the maker's drawing for the size. Pinbin cannot store a photo that you send.

If the person shows you photos of a part, look at them first, before any other work. All of this must be true:
1. The front and the back are seen straight from above. One long side and the side with the plug or the pins are seen from the height of the table.
2. You can read each name at the pins, and the text on the chips.
3. Nothing is blurred, cut off, too dark or hidden by a bright spot.
4. The size is clear. A row of pins shows it, because most pins are 2.54 mm apart. If there is no such row, a plastic card of bank card size next to the part helps: it is 85.6 × 54 mm.

If something is missing, tell the person immediately. Say which photo you need again, what is wrong with it, and how to take it better. Usual help: step back and use 2×, daylight without direct sun, no flash, one part in each photo. Never guess a name, a shape or a place that the photos do not show.

If the part in the photos differs from the record, tell the person, and trust the names on their own part.

## fit: how it stands on the breadboard
A project can use a part only if its record says where its legs are and how large it is. `read` the part first, because it can have a `fit` already. If not, use the first of these that is right:

1. **Any resistor with wire legs**: `"fit": {"ohm": 4700, "watt": 0.25}`. `watt` is how much heat it can take, from the page of its maker or shop. If nobody says it, leave it out, and Pinbin says that it is missing.
2. **The same thing in another kind**: `"fit": {"like": "red-led", "me": "the green LED", "ways": [{"from": "plus", "to": "minus", "one": 1, "v": 2.1, "max": 20}]}`. `like` is the id of another part in this workshop that has its own complete `fit`. Fields that you add replace the ones of that part. Only use it if size and legs are the same.
3. **Its own numbers**, from the drawing in the maker's sheet:

| Field | Meaning |
|---|---|
| `job` | One or two words: `Distance`. The titles of its wires use it. |
| `me` | How a sentence names it: `the distance sensor` |
| `legs` | `[["VCC", 0, 0], ["Trig", 1, 0], ["Echo", 2, 0], ["GND", 3, 0]]`: name, and place in **holes** from the first leg. The second number goes to the right, and the third toward the person. Seen from above. The middle gap of the breadboard counts as two rows. |
| `body` | What it covers, in **millimeters** from the first leg: `[{"x": 3.8, "y": 5, "w": 45, "h": 20}]`. x and y are the middle of the box. A round one is `{"a": [x, y], "b": [x, y], "r": radius}`. |
| `tall` | Its height in millimeters |
| `turns` | How it may stand: 0 is as described, and each turn is a quarter to the right. Usual: `[0, 2]` |
| `row` | For a part without names on it: its legs in one row, from left to right. The texts then say “left leg”. It also needs `put`, because the wrong way around can break it or burn the person. |
| `flat` | Where its flat side looks: `[0, 1]` is toward the person, and `[0, -1]` is away. Then write `{flat}` in `put`: “Turn the flat side {flat}.” |
| `say` | What the person calls a leg: `{"plus": "long leg"}`. The names of a module stand on it, so it needs no `say`. |
| `printed` | `false` if the names of its pins do not stand on the part, as on a button with four legs. Without this field, Pinbin takes it that a part with three or more legs and no `row` has them, and the texts say “VCC pin” |
| `free` | Legs that stay without a wire |
| `volts` | `[4.5, 5.5]`: the power that it takes |
| `needs` | The volts of the main board that it needs, such as `5`. Pinbin gives a Stop with another main board |
| `io` | The highest voltage that its signal pins take. Always set it for a 3.3 V module. |
| `gives` | Legs that the module itself drives, such as `["Echo"]` |
| `ways` | How electricity goes through it: `[{"from": "VCC", "to": "GND", "one": 1, "ma": 15}]`. `ma`: what it uses at most. `ohm`: a resistor. `v` and `max`: for a light, the volts that it takes away and the most mA that it survives. `one`: one direction only. `press`: only while it is pressed. Without `ways`, the page says that nobody has checked this part. |
| `hand`, `finger`, `clear` | 1 if the person touches it. Free millimeters around it for fingers, or for a sensor that must see. |
| `put` | How to push it in. Name each pin with its hole: `VCC goes into {VCC}, …`. Leave it out for a simple module, and Pinbin writes this. |
| `why` | For a leg, why its wire is there: `{"Trig": "…"}` |
| `test` | A test without power: `{"t": "Test the button", "legs": ["r", "q"], "b": "Push a wire into {1} and one into {2}. …", "res": [["No beep", "", "…"], ["When pressed", "ok", "…"]]}` |
| `checks` | `[["check", "Title", "Text"]]`. Use `check` for something to look at, and `none` for something that you confirmed. A fourth value is the row in `src` that proves it: `0` is the first row. |
| `help` | `[["What the person sees", "What to do"]]`. The first thing to do is always: unplug the USB cable. A third value `"usb"` shows the USB cable in the picture too. |

A module with a row of pins stands in the breadboard with that row. All its legs must fit into holes that are 2.54 mm apart. A module with sockets, loose wires or thick pins cannot be used yet, except as one of the next two.

### A main board
A board that lies next to the breadboard, with sockets for jumper wires. It runs the program and gives the power. Pinbin can plan only for a board whose pins work with 5 V. It has `job`, `me`, `why` and `help` as above, and `board` instead of `legs` and `body`. All places are in mm from its corner at the back left.
```
{"job": "Board", "me": "the main board", "board": {
 "at": [-70, 0], "size": [60, 50], "high": [12, 8], "room": [25, 4, 4, 4], "slide": [-10, 0, -40, 40],
 "pins": {"GND": [20, 48], "5V": [22.54, 48], "2": [40, 2], "3": [42.54, 2], "A0": [30, 48]},
 "hubs": {"GND": ["GND"], "5V": ["5V"]}, "volts": 5, "pinMax": 20, "all": 200,
 "can": {"any": ["2", "3", "A0"], "notice": ["2", "3"], "dim": ["3"], "measure": ["A0"]},
 "usb": [0, 15, 5], "light": "ON", "again": "press the button RESET one time",
 "start": [{"t": "Send the program", "b": "Copy the program. …", "copy": true}]}}
```
| Field | Meaning |
|---|---|
| `at`, `size` | Its place next to the breadboard, and its size. The breadboard is 84 × 54 mm, and its corner at the back left is `0, 0`, so a board on its left has a negative x |
| `high` | The top of the board above the table, and the end of a wire above that |
| `room` | Free space around it: left, back, right, front. A cable needs more |
| `slide` | How far Pinbin may move it: left, right, back, front |
| `hubs` | The pins for ground and for 5 V |
| `same` | Pins that are one contact: `[["SDA", "A4"]]` |
| `can` | What each pin can do: on and off (`any`), `attachInterrupt` (`notice`), `analogWrite` (`dim`), `analogRead` (`measure`). From the maker's page. Leave out the pins that the USB cable or a light on the board uses |
| `pinMax`, `all` | How many mA one pin can give for a long time, and all pins together. Not the highest value that it survives |
| `near` | What stands next to a pin that is hard to find: `{"GND": "next to 13"}` |
| `usb` | The place of its USB socket: x, y, and its height above the board |
| `light`, `again`, `off` | The light that is on when it has power, how to start the program again, and one more thing to unplug |
| `start` | The steps that send the program. `url`: `["https://…", "Words on the button"]`. `copy: true`: the button that copies the program |

### A screen with four wires
A text screen that lies behind the breadboard and has pins for sockets. It has `needs`, `why`, `checks` and `help` as above, and `screen` with `at`, `size`, `pins`, `high`, `room` and `slide` as for a main board. `sight` is the strip in front of it that stays free: `[x, y, width, depth]`. `shows` is where its letters are, so that a picture can show them: `{"at": [x, y, height], "size": [width, depth], "cols": 16, "rows": 2, "first": [x, y], "step": [x, y], "glow": ["#2f55e0"]}`.

### On a board for solder
The field `solder` in `fit` says how the part sits on a board that the person solders. Pinbin can show such a project, but it cannot plan a new one yet, so a new part does not need it. Do not remove it from a part that has it.

These numbers are for the checks of the electricity. Pinbin knows none of them by itself, and says so when one is missing. Take each one from the maker's sheet, and add the sheet to `src`. Never copy the numbers of this table.

| Field | Meaning |
|---|---|
| `gets`, `ma` | Of a part that needs power: `[["VCC", 2.5, 3.5]]`, the leg, the least and the most volts, and how many mA it needs. It also needs a leg `GND` |
| `over` | How many volts more than its own power its signal legs can take. A sheet often says VDD + 0.3 V, so `0.3`. Without it, nothing more is allowed |
| `power` | Of a battery: `[3, 4.2]`, its volts when it is empty and when it is full |
| `supply` | Of a main board, each pin that gives power: `{"3V3": {"volts": 3.3, "spare": 200, "src": 0}, "5V": {"volts": 5, "usb": true}}`. `spare`: how many mA it has left for other parts, after the board took its own. `usb`: the pin gives nothing without the USB cable |
| `charge` | Of a main board: at how many volts it stops to charge a battery. This must be the same as the full volts of the battery |
| `pin` | The signal pins of a main board: `{"volts": 3.3, "ma": 20, "most": 3.6, "low": 0.8, "high": 2.4, "reads": 2.8, "measure": ["A0"], "src": 1}`. `volts`: what a pin gives when it is on. `most`: more can break it. Below `low` it is off, and above `high` it is on. `reads`: the most volts that it can measure. `measure`: the pins that can |

## Places in a text
Pinbin fills these in, so a text is right for every layout. Never write a hole or a pin yourself.
- `{VCC}`: the hole of a leg. `{at VCC}`: the hole of its wire. `{pin Trig}`: the pin on the Arduino. `{me}` and `{Me}`: the part.
- `{side VCC GND}`: “to the back”, where these legs are. In a test, `{1}` and `{2}` are the holes for the two test wires.
