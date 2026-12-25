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
You make the 3D model of a part and send it as data. Read the guide “model” first. Pinbin draws it, and the person keeps or deletes it. Pinbin already draws resistors and other common small parts, so look at the part in Pinbin before you make a model. A good model needs good photos of the person's own part, and the maker's drawing for the size. Pinbin cannot store a photo that you send.

If the person shows you photos of a part, look at them first, before any other work. All of this must be true:
1. The front and the back are seen straight from above. One long side and the side with the plug or the pins are seen from the height of the table.
2. You can read each name at the pins, and the text on the chips.
3. Nothing is blurred, cut off, too dark or hidden by a bright spot.
4. The size is clear. A row of pins shows it, because most pins are 2.54 mm apart. If there is no such row, a plastic card of bank card size next to the part helps: it is 85.6 × 54 mm.

If something is missing, tell the person immediately. Say which photo you need again, what is wrong with it, and how to take it better. Usual help: step back and use 2×, daylight without direct sun, no flash, one part in each photo. Never guess a name, a shape or a place that the photos do not show.

If the part in the photos differs from the record, tell the person, and trust the names on their own part.

## fit: how it stands on the breadboard
A project can use a part only if Pinbin knows its legs and its size. Pinbin already knows `uno`, `lcd` (text screen, 16 × 2, with four wires), `ledr`, `ledy`, `btn`, `ldr`, `buzz`, `ec11`, `npn`, `r220`, `r1000` and `r10000`. Leave `fit` out of those. For another part, use the first of these that is right:

1. **Any resistor with wire legs**: `"fit": {"ohm": 4700}`. That is all.
2. **The same thing in another kind**: `"fit": {"like": "led", "me": "the green LED", "ways": [{"from": "plus", "to": "minus", "one": 1, "v": 2.1, "max": 20}]}`. You can use `like` with led, btn, ldr, buzz, ec11 and npn. Fields that you add replace the old ones. Only use it if size and legs are the same.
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
| `free` | Legs that stay without a wire |
| `volts` | `[4.5, 5.5]`: the power that it takes |
| `io` | The highest voltage that its signal pins take. Always set it for a 3.3 V module. |
| `gives` | Legs that the module itself drives, such as `["Echo"]` |
| `ways` | How electricity goes through it: `[{"from": "VCC", "to": "GND", "one": 1, "ma": 15}]`. `ma`: what it uses at most. `ohm`: a resistor. `v` and `max`: for a light, the volts that it takes away and the most mA that it survives. `one`: one direction only. `press`: only while it is pressed. Without `ways`, the page says that nobody has checked this part. |
| `hand`, `finger`, `clear` | 1 if the person touches it. Free millimeters around it for fingers, or for a sensor that must see. |
| `put` | How to push it in. Name each pin with its hole: `VCC goes into {VCC}, …`. Leave it out for a simple module, and Pinbin writes this. |
| `why` | For a leg, why its wire is there: `{"Trig": "…"}` |
| `test` | A test without power: `{"t": "Test the button", "legs": ["r", "q"], "b": "Push a wire into {1} and one into {2}. …", "res": [["No beep", "", "…"], ["When pressed", "ok", "…"]]}` |
| `checks` | `[["check", "Title", "Text"]]`. Use `check` for something to look at, and `none` for something that you confirmed. |
| `help` | `[["What the person sees", "What to do"]]`. The first thing to do is always: unplug the USB cable. |

A module with a row of pins stands in the breadboard with that row. All its legs must fit into holes that are 2.54 mm apart. A module with sockets, loose wires or thick pins cannot be used yet.

## Places in a text
Pinbin fills these in, so a text is right for every layout. Never write a hole or a pin yourself.
- `{VCC}`: the hole of a leg. `{at VCC}`: the hole of its wire. `{pin Trig}`: the pin on the Arduino. `{me}` and `{Me}`: the part.
- `{side VCC GND}`: “to the back”, where these legs are. In a test, `{1}` and `{2}` are the holes for the two test wires.
