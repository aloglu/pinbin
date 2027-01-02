# A part

Before you write your first part, read `guide("example-part")`. It shows one complete record with all of this:

| Field | Meaning |
|---|---|
| `name`, `type`, `model` | What it is called, its kind, and the exact version |
| `what`, `care` | What it does for the person, and what to take care of |
| `facts` | `name`, `value`, `say` (what that means) and `src` |
| `pins` | `name`, `role` and `say` |
| `check` | What the person must look at: `title`, `say` and `src` |
| `src` | The sources: `name`, `url` and `say` (what it proves) |
| `unsure` | `true` while you have not compared it with the maker's page |
| `place`, `note`, `fit` | Where it is, a note, and how it stands on a breadboard. See below |

Only `name` and `type` are needed. `name` is the real name that shops and makers use, then the size, the model or the color: `Slide potentiometer, 50 kΩ`, not `Knob that you push`. With it, the person can search for the part. Explain it in plain words in `what`. If a part with this name exists, read “Another one of the same” in the guide “start” first. Types: {TYPES}. `src` in a fact is the row in the list `src`. The first row is 0. Before you write a `place`, look which places exist, and use the same words. Read “Storage” in the guide “start”. A `note` can have simple Markdown: `**bold**`, `*italic*`, `# heading`, `- list` and `[name](https://…)`. Pinbin keeps the count itself: create the part, then use `add` or `count` in the same change.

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
3. **A wire**: `"fit": {"amps": 0.8}`. This is the most A that one wire can take all the time, from the page of its maker. The thickness alone (AWG) is not enough, because the makers of two wires with the same AWG can name different limits. If the page of the maker does not say it, leave it out. Pinbin compares it with the current in each plan that uses this wire.
4. **Its own numbers**, from the drawing in the maker's sheet:

| Field | Meaning |
|---|---|
| `job` | One or two words: `Distance`. The titles of its wires use it. |
| `me` | How a sentence names it: `the distance sensor` |
| `legs` | `[["VCC", 0, 0], ["Trig", 1, 0], ["Echo", 2, 0], ["GND", 3, 0]]`: name, and place in **holes** from the first leg. The second number goes to the right, and the third toward the person. Seen from above. The middle gap of the breadboard counts as two rows. |
| `body` | What it covers, in **millimeters** from the first leg: `[{"x": 3.8, "y": 5, "w": 45, "h": 20}]`. x and y are the middle of the box. A round one is `{"a": [x, y], "b": [x, y], "r": radius}`. |
| `tall` | Its height above the breadboard in millimeters. Pinbin needs it only for a part without a model that has `stand`. No wire goes over a part that is higher than 17 mm |
| `turns` | How it may stand: 0 is as described, and each turn is a quarter to the right. Usual: `[0, 2]` |
| `row` | For a part without names on it: its legs in one row, from left to right. The texts then say “left leg”. It also needs `put`, because the wrong way around can break it or burn the person. |
| `flat` | Where its flat side looks: `[0, 1]` is toward the person, and `[0, -1]` is away. Then write `{flat}` in `put`: “Turn the flat side {flat}.” |
| `say` | What the person calls a leg: `{"plus": "long leg"}`. The names of a module stand on it, so it needs no `say`. |
| `printed` | `false` if the names of its pins do not stand on the part, as on a button with four legs. Without this field, Pinbin takes it that a part with three or more legs and no `row` has them, and the texts say “VCC pin” |
| `free` | Legs that stay without a wire |
| `volts` | `[4.5, 5.5]`: the power that it takes |
| `needs` | Use only if the maker requires this main board voltage. A part that needs a separate supply uses `volts`. Check `hears`, `io`, `gives` and `sends` separately |
| `io` | The highest voltage that its signal pins take. Always set it for a 3.3 V module. |
| `gives` | Legs that the module itself drives, such as `["Echo"]`. If none does, write `[]`. A part with 5 V can break a pin of a 3.3 V board, and Pinbin needs this list to see it |
| `both` | Legs that both send and read on one shared wire, such as `["DATA"]` on a one-wire sensor. Bus lines (`SDA`, `SCL`) are always shared and do not need this |
| `sends` | How many volts those legs send, if it is not the same as its power: `3.3` |
| `hears` | How many volts a signal must have, so that the part notices it. The sheet calls it V_IH. Pinbin compares it with what the pins of the main board send |
| `ways` | How electricity goes through it: `[{"from": "VCC", "to": "GND", "one": 1, "ma": 15}]`. `ma`: what it uses at most; for a motor, a servo, or a pump, enter the mA when it is blocked (stall current). `ohm`: a resistor. `v` and `max`: for a light, enter the least volts that it takes away (minimum forward voltage) and the most mA that it survives. `one`: one direction only. `press`: only while it is pressed or switched on. `gate`: `1` for the control way of a transistor. For a BJT (such as an NPN), add `v` (usually `0.7`), `one: 1`, and optional `gain` (the least current gain from its sheet); it needs a base resistor. For a MOSFET, leave out `v` (no base current) and add `vgs` (the gate volts at which the sheet promises that it is fully on). On the transistor’s switch way (`press: 1, one: 1`), set `max` to the most mA it can switch. `sense`: `1` for a light-dependent resistor or another resistor whose Ω drops in use (`ohm: 0, sense: 1`). `coil`: 1 for a motor, a relay or a pump, because it pushes back with many volts when it stops. Write `coil: 0` if the sheet says that a diode is already inside, or that it has no coil. `diode`: 1 for a diode, with `one`, `v`, and `max`, from the side without the stripe to the side with it; for `max`, enter what it takes for a long time, not a short pulse. For a resistor, write `watt` next to `ohm`: the heat that it can take. For a capacitor, write `cap`: the most volts that it can take (add `one: 1` from plus to minus if it has a plus leg). Without `ways`, the page says that nobody has checked this part. |
| `hand`, `finger`, `clear` | 1 if the person touches it, or if it must see to the front, such as a distance sensor. Then no wire hangs in front of it. Turn 0 must then look to the front. Free millimeters around it for fingers, or for a sensor that must see. |
| `put` | How to push it in. Name each pin with its hole: `VCC goes into {VCC}, …`. Leave it out for a simple module, and Pinbin writes this. |
| `why` | For a leg, why its wire is there: `{"Trig": "…"}` |
| `test` | A test without power: `{"t": "Test the button", "legs": ["r", "q"], "b": "Push a wire into {1} and one into {2}. …", "res": [["No beep", "", "…"], ["When pressed", "ok", "…"]]}` |
| `checks` | `[["check", "Title", "Text"]]`. Use `check` for something to look at, and `none` for something that you confirmed. The fourth value is the source row. Row numbers start at 0. Add a fifth value `"switch"` for a check that applies only to a switch, a button or a program with `INPUT_PULLDOWN`. Put ordinary work instructions in the steps. |
| `contact` | Optional contact type for off-board wiring: `"pin"`, `"socket"`, `"pad"`, or `"lead"`. Pinbin picks the jumper wire type (`mm`, `mf`, `ff`) or soldered wire from both ends. |
| `holder` | Optional onboard battery holder on a module: `{"volts": [2.0, 3.6], "charge": false, "src": 0}` if it does not charge, or `{"volts": [3.0, 4.2], "charge": 4.2, "chargeMa": 200, "src": 0}` if it charges. |
| `help` | `[["What the person sees", "What to do"]]`. The first thing to do is always: unplug the USB cable. A third value `"usb"` shows the USB cable in the picture too. |

A module with a row of pins stands in the breadboard with that row. All its legs must fit into holes that are 2.54 mm apart. A part that hangs on its own wires, such as a servo motor or a sensor that goes into water, lies beside the breadboard. Read “A part on its own wires”. A module with sockets or thick pins cannot be used yet, except as a main board or a screen.

### A main board
It runs the program and gives the power. It has `job`, `me`, `why` and `help` as above, and `board`. Its pins can give 5 V or fewer volts, such as 3.3 V. There are two kinds:

**With pins below, as on a small board that goes into a breadboard.** Its `legs`, `body` and `tall` say where its pins are and what it covers, as for a module. Pinbin puts it at the left end of the breadboard, with the USB socket to the left. A board with its two rows of pins 10 holes apart is wide: only one of its rows keeps free holes. Pinbin then uses only the pins of one row, and it tells you if a project needs both. Rows that are further apart do not work. The pins must be soldered to the board. If they are not, tell the person before they start.
```
{"job": "Board", "me": "the main board", "tall": 8,
 "legs": [["5V", 0, 0], ["GND", 1, 0], ["3V3", 2, 0], ["D3", 3, 0], ["D0", 0, 7], ["D1", 1, 7], ["D2", 2, 7], ["A0", 3, 7]],
 "body": [{"x": 3.8, "y": 8.9, "w": 21, "h": 18}],
 "board": {"hubs": {"GND": ["GND"], "3V3": ["3V3"], "5V": ["5V"]}, "volts": 3.3, "most": 3.6, "spare": {"3V3": 300}, "self": 100,
  "pinMax": 20, "bus": {"SDA": "D1", "SCL": "D2"}, "num": {"D0": 10, "D1": 11, "D2": 12, "D3": 13},
  "can": {"any": ["D0", "D1", "D2", "D3", "A0"], "notice": ["D0", "D1", "D2", "D3"], "dim": ["D0", "D3"], "measure": ["A0"]},
  "usb": [-2, 8.9, 1.5], "socket": "C", "cable": "usbc", "again": "Press the small button RST one time.", "start": [{"t": "Send the program", "b": "Copy the program. …", "copy": true}]}}
```
**With sockets on top, for jumper wires.** It always lies next to the breadboard. It has no `legs` and no `body`. Its `board` also needs `at`, `size`, `high`, `room`, `slide` and `pins`, in mm from its corner at the back left.
```
{"job": "Board", "me": "the main board", "board": {
 "at": [-70, 0], "size": [60, 50], "high": [12, 8], "room": [25, 4, 4, 4], "slide": [-10, 0, -40, 40],
 "pins": {"GND": [20, 48], "5V": [22.54, 48], "2": [40, 2], "3": [42.54, 2], "A0": [30, 48]},
 "hubs": {"GND": ["GND"], "5V": ["5V"]}, "volts": 5, "pinMax": 20, "all": 200,
 "can": {"any": ["2", "3", "A0"], "notice": ["2", "3"], "dim": ["3"], "measure": ["A0"]},
 "usb": [0, 15, 5], "light": "ON", "again": "Press the button RESET one time.",
 "start": [{"t": "Send the program", "b": "Copy the program. …", "copy": true}]}}
```
Never copy a number from these examples. Take each one from the maker's page or from the sheet of the chip. A small board with the same name can have its pins in another order, so compare the names with the photo of the person's own board.

| Field | Meaning |
|---|---|
| `hubs` | The pins for ground, and for each power that the board gives. The name of a power says its volts: `5V`, `3V3`. The pin itself can have another name: `"5V": ["VBUS"]`. Leave out a pin that gives power only from a battery |
| `volts` | How many volts a signal pin sends. One power in `hubs` must have the same volts |
| `most` | The most volts that a signal pin can take. A pin of a 3.3 V board often breaks at 5 V. Needed if the board gives a power with more volts than `volts` |
| `spare` | How many mA a power pin has left for other parts: `{"3V3": 300}`. Needed for each power that is not 5 V. Also set it for `5V` if a small board has a diode or fuse at its USB input with a lower limit |
| `self` | The most mA that the board needs for itself. A board with Wi-Fi can need several hundred. Without it, Pinbin counts 100 and asks to check first when parts use more than 100 mA |
| `bus` | Which pin a connection with a fixed name uses: `{"SDA": "D1", "SCL": "D2"}` |
| `num` | The number of a pin in the program, if the name on the board is not that number: `{"D1": 11}`. A name such as `7` or `A0` does not need it |
| `can` | What each pin can do: on and off (`any`), `attachInterrupt` (`notice`), `analogWrite` (`dim`), `analogRead` (`measure`). Leave out each pin that the USB cable, the memory or a light on the board uses, or that must be free when the board starts. A pin that cannot send belongs only in `measure` |
| `same` | Pins that are one contact: `[["SDA", "A4"]]` |
| `pinMax`, `all` | How many mA one pin can give for a long time, and all pins together (out and in are counted separately). Not the highest value that it survives. Without `all`, Pinbin asks to check first when pins use more than 50 mA |
| `groups` | Optional pin groups with their own limit: `[{"pins": ["2", "3", "4"], "out": 100, "in": 100}]`. Each group needs valid pin names and at least `out` or `in` |
| `near` | What stands next to a pin that is hard to find: `{"GND": "next to 13"}` |
| `usb` | The place of its USB socket in mm: x, y, and its height above the face of the board. With `legs`, measure from the first leg |
| `socket`, `cable` | The kind of its USB socket: `B` (square), `mini`, `micro` or `C`. Look at the photo or at the maker's page, because boards with the same name can differ. `cable` is the id of the part record of the matching cable. If there is none, create it, with the count that the person tells you. The cable must also carry data, because some cables only charge. A board with the square socket needs neither: its cable has the id `usbb` |
| `light`, `again`, `off` | The light that is on when it has power, how to start the program again as a full sentence, and one more thing to unplug. Leave out `light` if it has none |
| `start` | The steps that send the program. `url`: `["https://…", "Words on the button"]`. `copy: true`: the button that copies the program. If the person must first add the board in the app, that is the first step |
| `at`, `size` | Its place next to the breadboard, and its size. The breadboard is 84 × 54 mm, and its corner at the back left is `0, 0`, so a board on its left has a negative x |
| `high` | The top of the board above the table, and the end of a wire above that |
| `room` | Free space around it: left, back, right, front. A cable needs more |
| `slide` | How far Pinbin may move it: left, right, back, front |

If two pins have the same name on the board, give the second one a number: `GND2`, `3V3_2`. The page shows the name without it.

### A screen with four wires
A text screen that lies behind the breadboard and has pins for sockets. It has `needs`, `why`, `checks` and `help` as above, and `screen` with `at`, `size`, `pins`, `high`, `room` and `slide` as for a main board. `sight` is the strip in front of it that stays free: `[x, y, width, depth]`. `shows` is where its letters are, so that a picture can show them: `{"at": [x, y, height], "size": [width, depth], "cols": 16, "rows": 2, "first": [x, y], "step": [x, y], "glow": ["#2f55e0"]}`.

### A part on its own wires
A motor with a plug, or a sensor that must lie somewhere else. It has `job`, `me`, `why`, `say`, `volts`, `ways`, `gives`, `checks` and `help` as above, but no `legs` and no `body`. Pinbin puts it behind the breadboard and plans a jumper wire for each pin:
```
{"job": "Water", "me": "the water sensor", "volts": [3, 5], "gives": ["OUT"], "ways": [{"from": "VCC", "to": "GND", "one": 1, "ma": 5}],
 "put": "It lies behind the breadboard while you build.",
 "beside": {"size": [20, 60], "pins": {"GND": [8, 60], "VCC": [10.5, 60], "OUT": [13, 60]}, "high": [1.6, 0], "wire": "mf"}}
```
`size` is its width and depth in mm. `pins` is the place of each pin in mm from its corner at the back left, the same place as in its 3D model. Pinbin tells you if a pin is more than 1 mm away from its place in the model. Then correct the wrong one, or the plug hangs in the air. A name has only letters, numbers and _, so name a pin with the sign + `plus`, and write `"say": {"plus": "+ pin"}`. `high` is the top of the part above the table, and the end of a wire above that. `wire` is `mf` if the part has pins, or `mm` if it has a plug with holes. Leave out `at`, `room` and `slide`, and Pinbin finds the place. Up to three such things fit, and they must be there from the first stage. Put into `ways` how many mA the part needs, for a motor when something blocks it. If no maker says it, leave `ways` empty, and Pinbin asks about it.

### On a board for solder

Use one set of facts for both drawings. Give both the same leg names and positions when seen from above. A leg that bends can use `"n"` for its span. Put the electrical paths in `fit.ways`. If the old solder drawing also has paths, compare them before you change either list. Check the supply leg, voltage range, current, pin numbers and limits against the maker’s sheet. A different connection or operating voltage stops the plan. For the same load, Pinbin uses the larger current. For a supply or pin limit, it uses the smaller rating. It shows both numbers. Check each difference before you add power. Do not change one to match the other without evidence.

For a main board, list pins that share ground in `fit.board.hubs.GND` or `fit.solder.gndPins`. Use only pins the maker connects together. A ground connection is necessary. Extra ground pins and unused power outputs can stay open. Keep separate returns separate. Use `free` only for other legs that can stay open.
The field `solder` in `fit` says how the part sits on a board that the person solders. Pinbin uses it to place the part, route wires on the back, and check the electricity.

These numbers are for placement and for the checks of the electricity. Pinbin knows none of the electrical limits by itself, and says so when one is missing. Take each one from the maker's sheet, and add the sheet to `src`. Never copy the numbers of this table.

| Field | Meaning |
|---|---|
| `board` | For a perfboard itself (no other fields needed): `{"cols": 18, "rows": 24, "size": [50, 70], "most": 2, "posts": [[-23.2, -33.2, 2.3]]}`. `cols` and `rows`: holes at 2.54 mm spacing; `size`: `[width, depth]` in mm; `most`: max wires on one pad (1 to 4); `posts`: screw-hole keep-outs `[x, y, radius]` in mm from the board center |
| `legs`, `row`, `cutLoss`, `contact`, `seat`, `plain`, `bends`, `z` | `legs`: `[[name, x, y]]` in holes from the first leg (`"n"` for a bendable second leg); `row`: holes in a header or socket strip (no `legs`); `cutLoss`: `1` if cutting a strip sacrifices one hole per cut (typical for female socket strips), `0` otherwise; `contact`: `"pin"`, `"socket"`, `"pad"`, or `"lead"`; `seat`: `true` for a part that plugs into sockets; `plain`: `true` for symmetric 2- or 3-leg parts; `bends`: `true` for long bendable wire legs; `z`: height layer from `0` to `9`. A part with `seat` and `z` of `4` or more leaves room below it for parts that are at most 8.5 mm high |
| `body`, `turns`, `spans` | Optional footprint (`body`, same format as on a breadboard; inherits `fit.body` or the 3D `stand` if omitted), allowed quarter turns (`turns`, default `[0, 1, 2, 3]`), and bendable leg hole counts (`spans`, e.g. `[1, 2]` for a small capacitor) |
| `gets`, `ma` | Of a part that needs power: `[["VCC", 2.5, 3.5]]`, the leg, the least and the most volts, and how many mA it needs. It also needs a leg `GND` |
| `over` | How many volts more than its own power its signal legs can take. A sheet often says VDD + 0.3 V, so `0.3`. Without it, nothing more is allowed |
| `power`, `recharge`, `chargeMax` | Of a battery: `power` is `[3, 4.2]`, its volts when it is empty and when it is full. `recharge` is `true` if it can be charged and `false` if not. `chargeMax` is the most mA that it can be charged with, from the maker's sheet |
| `holder` | Optional onboard battery holder on a module (same format as above: `volts`, `charge: false` or charging volts, optional `chargeMa` and `src`). Checked against any battery placed with `"in": "<module>"` |
| `supply` | Of a main board, each pin that gives power: `{"3V3": {"volts": 3.3, "spare": 200, "src": 0}, "5V": {"volts": 5, "usb": true}}`. `spare`: how many mA it has left for other parts, after the board took its own. `usb`: the pin gives nothing without the USB cable. `drop`: optional volts that a step-down regulator loses from the battery. `boost`: `true` if the supply raises the volts above an empty battery |
| `charge`, `chargeMa` | Of a main board or charger: `charge` is at how many volts it stops to charge a battery (must match the full volts of the battery), and `chargeMa` is how many mA it charges with |
| `pin` | The signal pins of a main board: `{"volts": 3.3, "ma": 20, "all": 100, "most": 3.6, "low": 0.8, "high": 2.4, "reads": 2.8, "measure": ["A0"], "num": {"D0": 10}, "src": 1}`. `volts`: what a pin gives when it is on. `all`: optional limit for all pins together (out and in separately). `groups`: optional list of `{"pins": […], "out": mA, "in": mA}`. `most`: more can break it. Below `low` it is off, and above `high` it is on. `reads`: the most volts that it can measure, and `measure` lists the pins that can. `num`: optional pin number map for checking firmware in `code` |

## Places in a text
Pinbin fills these in, so a text is right for every layout. Never write a hole or a pin yourself.
- `{VCC}`: the hole of a leg. `{at VCC}`: the hole of its wire. `{pin Trig}`: the pin on the main board. `{me}` and `{Me}`: the part.
- `{side VCC GND}`: “to the back”, where these legs are. In a test, `{1}` and `{2}` are the holes for the two test wires.
