# A project

You send what the project is. Pinbin decides where each part goes, and writes the steps, the pictures and most checks.

## How to work
1. Ask what the person wants to do. Call `feasibility` with `goal`. This groups free parts and shows which electronics need data. A question mark means the count is unknown. You choose the parts that the idea needs. Call it again with `goal`, `method` (`breadboard`, `solder` or `both`) and `ids`. Include the base, main board, wire and other parts. Repeat an id for each piece. For solder, include at least one part that goes on the base. Check that the wire is suitable for the current. A socket needs its own drawing. Compare options in separate calls. Tell the person what they can use, what is missing, what you do not know, and what would change with another choice. Ask about size, power and controls before you design. Offer a smaller plan if necessary. Ask before you add anything to To Buy.
2. `read` each part. If its `fit` is missing or it says `unsure`, solve that first, with the maker's sheet.
   A project on a breadboard also needs records with exactly these ids: `bread` (breadboard, half size, unless the project names another one), `usbb` (the USB cable with the square plug, unless the board names another cable), `mm` (jumper wire, pin to pin), `mf` (jumper wire, pin to socket), and `link` (short wire, bent). If one is missing, create it first, with the count that the person tells you.
3. Write the program. First use `change` with `"try": true` to check the layout, wire counts, limits, warnings and final pin numbers. A parts check alone cannot do that. Keep power off during assembly. Connect ground, then signals, then power wires. Check for shorts, wrong polarity and hazards outside the picture before the last step that connects power. Then `change` with `"draft": true`: one project, and in the same change the parts and rows for To Buy that it needs. You get the steps, wires and checks. Read every step as the person would.
4. Correct what is wrong, and send the complete change again. The draft gets the new version, on the person's screen too.
5. Give the person the link. Tell them what the project does, what they need to buy, and which checks are open. They see it with all its pictures, and press **Keep** or **Delete**, or they tell you what to change.
6. If they say yes to you instead, send `{"do": "keep", "id": the draft, "rev": its rev}` as the only action. Never keep a draft on your own judgment.

A draft changes nothing else: its parts are not saved, and it takes no part away from another project. Use `"try": true` only for a look that the person does not need to see.

## Fields
| Field | Meaning |
|---|---|
| `name`, `goal` | `Night light`. The goal is one sentence: what the person gets. |
| `about` | How they use it, and what it needs: power, solder, other tools. |
| `board` | The id of the main board: a part whose `fit` has `board`. A project on a board for solder has other fields. See the end of this guide. |
| `bread` | Only for a full-size breadboard: the id of a part whose `shape` is the ready-made breadboard with the size `full`. Without this field, Pinbin plans with a half-size one. |
| `breads` | `2`: two half-size breadboards that lie side by side. Use it only if a project does not fit on one, and the person has two and no full-size one. Pinbin plans the wires that bring ground and power to the right one. The page calls their holes a5 (left) and a5 (right). In your texts, `{button.1}` writes the correct name. If everything fits on one, the plan uses only one. |
| `with` | The things, each with its own short name: `{"led": {"part": "ledy", "name": "Yellow LED", "legs": {"plus": "lamp", "minus": "GND"}}}`. `legs` says to which **connection** each leg goes. Two legs with the same connection are joined. |
| `with.….stage` | 0, or a later stage. Then the person adds this thing after the first part works. |
| `with.….job`, `me`, `why` | Only if two things would get the same name, or if a leg has a special reason here. |
| `nets` | A name or a reason for a connection: `{"LIGHT": {"name": "Light", "why": "The main board turns the light on through this wire."}}` |
| `stages` | At least one: `[{"name": "First try", "wait"?: "…", "try": [steps]}]`. A later stage also needs `last`: what to do after the USB cable is in again. |
| `try` | What the person does after the program runs: `{"t": "Cover the sensor", "b": "…", "on": ["ldr"], "res": [["Stays off", "", "What to do"], ["Goes on", "ok", "It works."]]}`. In `res`, the second word is `ok`, `stop` or empty. The first text has at most 30 characters, and the last one 90. |
| `apart` | Things that must keep a distance, in millimeters: `[["led", "ldr", 25]]` |
| `screen` | The two lines on the text screen, for the picture. The screen has only English letters, numbers, the usual signs and a few others, such as `°`. In the program, write those by their number in the letter table of the screen: `"22 \xDF" "C"` shows 22 °C on a screen with the usual table (A00). Say in the plan that the sign can look different on another screen. |
| `help` | `[["What the person sees", "What to do", ["led"]]]` |
| `checks` | Only what Pinbin cannot know: `[["check", "Title", "Text", ["led"]]]` |
| `code` | The complete Arduino program |
| `archived` | `true` puts the project in the archive, below the other projects. Its steps stay, and its parts still count as used. Only if the person asks for it. |

## Connections
- `GND` is ground. Each power of the main board has its volts as the name, such as `5V` or `3V3`. `hubs` in the `fit` of the main board lists them. Give each part the power that its sheet asks for. Never connect two powers. Pinbin gives each power its own + line, so a project can use two at most. `SDA` and `SCL` are for a screen or a sensor that uses these two wires.
- A connection to a pin has the **same name in the program**, as a constant with a number: `const byte LIGHT = 9;`. Pinbin may choose another pin, and it then corrects the number in the program. It reads from the program what a pin must do: `analogRead`, `analogWrite`, `attachInterrupt`, `pinMode`. So use the name, never the number.
- A name that is not in the program is only a joint between two parts, for example `lamp` between a resistor and an LED.
- `can` in the `fit` of the main board lists the pins that Pinbin can use, and what each of them can do.

## A board with 3.3 V
Many small boards send 3.3 V, and their pins break at 5 V. Pinbin checks this, but only with the numbers in the records (`most`, `volts`, `gives`, `sends`, `hears`).
- Check the supply and each direction of each signal separately. Use the maker’s limits for the exact board. Include supply and resistor tolerances. A divider can lower a signal in one direction. It cannot raise a signal in the other direction. Check bus resistors and both directions on a shared wire.
- If the maker gives no minimum for a high signal, tell the person. Do not assume a lower voltage works. Check the exact version or choose parts with clear limits.

## The program
- Give each pin a named constant that matches its connection. Use those constants in lists and helper calls too. Pinbin reads common Arduino calls. It cannot follow every library, macro or change of mode. If a pin is unclear, check it against the wiring. Pinbin tests it as a possible output and stops if it can exceed a limit.
- Use a power pin for a part that needs power. To switch a small load with a signal pin, get the maximum current from the maker first. Check the voltage and the limits for one pin, its group and the whole board.
- Check the function of each bus contact in the selected mode. A label can have more than one meaning. Check the maker’s pin list before you move a wire.
- Pinbin checks the structure of C++ and looks for `setup` and `loop`. It can miss errors or reject unusual syntax. It does not compile, run or test the program. Read the final copy in the answer after Pinbin sets pins and adds any light test. Compile that copy for the exact board and libraries. Report the result, board, versions and remaining checks. If you cannot compile it, say so before the person builds. Repeat after each change.
- Every pin that the program reads needs something to rest on: `INPUT_PULLUP` for a button to `GND`, or a resistor.
- On a breadboard, Pinbin can add a light test at the start. Each light in the test blinks two times. Do not write your own.
- Use no extra library if you can do without. If you need one, say in `stages[0].wait` or in a `try` step how the person installs it.
- Put the numbers that a person can change at the top, each with a comment in plain words.

## Texts
In `help`, `checks`, `t` and `b`, name a place as `{led.plus}`, `{at led.minus}` or `{pin LIGHT}`. Never write a hole or a pin number yourself, because the layout can change. The guide "part" has all of these.

## Later changes
- An edit keeps the layout if it is still right.
- While the person builds, or after they built it, a change that needs another layout is refused. So is a change of the title of a step that they did. Ask them. Often a second project with its own id is better.
- After you change the program of a project that is built, tell the person to copy it and send it to the main board again.

## A project on a board for solder

For a small wrist or clothing project for an adult, follow rule 8 in the safety guide before design. Explain the risks and safer choices. Wait for a clear yes. Set `worn: true` on the solder project. It needs exactly one battery with its own protection circuit. Pinbin adds four checks and a final desk test. Keep the battery test in the last stage. For a breadboard trial or any project that stays on the desk, omit `worn`.
Pinbin can plan a project whose `board` is a board for solder (a part whose `fit.solder` has `board`). It chooses where each part stands and routes every wire on the back without covering any hole that you still need. On a solder board, Pinbin keeps the pin assignments you write in `with.<main>.legs` so the wiring always matches your firmware.

- **Seated modules:** put socket rows in `with` for every part that sits in sockets (`seat: true`), and set `"under": "main"` (or the id of the socketed part) so Pinbin aligns each socket row directly under its pins.
- **Standalone header or socket rows:** omit `under` and add `"legs": {"1": "GND", "2": "5V", "3": "SIG"}` (and optional `"edge": "left"`). Pinbin places the strip on the perfboard and routes wires to each pin `1..n` so external parts can plug into the board.
- **External parts off the board (`beside: true`):** any part that does not sit on the perfboard (such as an external main board, a screen, a clock module, or a panel-mounted button) can join the circuit with `"beside": true`. It does not need `fit.solder` if its part record already has a breadboard `fit` (`board`, `screen`, `beside`, or `legs`). Do not list `beside` parts in `solder`. Pinbin places them beside the perfboard, writes generic off-board placement steps (breadboard-only `put` hole text is not reused), counts ordinary jumpers in Parts and checks the circuit. A part beside the board uses its recorded contact. Each mounted leg has a solder joint. Only a separate header or socket row on the board can take plugs. Use one plug per contact. If several cables need the same line, add a row with one contact per cable and give those contacts the same connection name. For a wire with a plug and a bare end, see Check first. Parts does not count this special wire.
- **Multiple physical boards (`boards`):** when a project spans 2 to 4 perfboards, add `"boards": {"front": {"part": "pcb-s", "name": "Front board"}, "back": {"part": "pcb-a", "name": "Back board"}}` (with top-level `"board"` set to one of those perfboard part ids), and set `"board": "front"` or `"board": "back"` on each on-board thing in `with` (leave it out on `beside: true` parts and `in` batteries). Put all items of one `solder` step on the same board. Pinbin plans each board's hole grid and copper-side wires separately, generates inter-board cable steps from shared nets (preferring standalone header/socket rows), runs electrical checks across all boards together, counts every board once in Parts, and lets the person switch between `All` and each board in the picture.
- **Batteries inside another part (`in`):** for a coin cell inside a module's battery holder, set `"in": "<module>"` instead of `"plug"`. Set `holder` on the module's record (`charge: false`, or its charging volts and `chargeMa`). Pinbin checks charging safety and voltage limits and keeps all batteries in the last stage.
- **Multiple identical parts:** give each instance a clear `name` (such as `"Start button"` and `"Mode button"`). Pinbin disambiguates generated step and test titles automatically without modifying the shared part record.
- **Firmware (`code`):** include `"code"` for the program, and set `"copy": true` on the upload step in `stages`. Pinbin shows the Program tab and checks that pin constants in `code` match `with.<main>.legs` across every variant (for non-numeric pin labels such as `D4`, include `pin.num` in the controller's `fit`).
- Set `"edge": "left"` (or `"right"`, `"top"`, `"bottom"`) on any on-board part or standalone header that should sit on a board edge.
- Set `"helps": "sensor"` on a decoupling capacitor so Pinbin keeps it close and wires it directly to that part.
- `solder` is the order of the on-board parts (low ones first), and `wiring` says what each wire is for. `tests` are beep tests before power, and `stages` say what comes after that. Any battery always comes in the last stage. In a text, use `{at slide.1}` for a hole, `{pin KNOB_CLK}` for a pin, `{me}` for the part, and `{way c47.plus c47.minus}` for the way from one leg to the other. Never write a hole or a pin yourself.
- While a build is in progress or finished on the desk, Pinbin refuses any change that needs another layout. Ask the person first.

Pinbin follows the electricity through the whole assembly, including external parts, standalone headers, and batteries inside holders, for every variant, every position of a switch and each button. It gives a Stop for a shortcut, a battery the wrong way around, a charger on a non-rechargeable battery, too much voltage at a part or a pin, too much current from a pin or from a pin that gives power, a battery that does not fit the charger, and a leg without a wire. All limits come from the records of the parts. If a number is missing, a check says which one. It does not know how the person soldered or the plug of a real battery. Say so.

## A complete example
```json
{EXAMPLE}
```

## A solder example with external parts, a header, and a coin cell
```json
{
  "name": "Desk sign", "goal": "Shows a message and changes it with a button.",
  "board": "pcb-a", "wire": "wire-a",
  "with": {
    "ctrl": {"part": "uno", "beside": true, "legs": {"GND": "GND", "5V": "5V", "2": "BTN", "3": "LAMP", "SDA": "SDA", "SCL": "SCL"}},
    "disp": {"part": "lcd", "beside": true, "legs": {"GND": "GND", "VCC": "5V", "SDA": "SDA", "SCL": "SCL"}},
    "hdr":  {"part": "pin-row", "n": 4, "edge": "left", "me": "the control header", "legs": {"1": "GND", "2": "5V", "3": "BTN", "4": "LAMP"}},
    "b1":   {"part": "btn-a", "name": "Mode button", "legs": {"1": "BTN", "2": "GND"}},
    "b2":   {"part": "btn-a", "name": "Dim button", "legs": {"1": "BTN", "2": "GND"}},
    "r1":   {"part": "r220", "legs": {"1": "LAMP", "2": "ANODE"}},
    "led":  {"part": "led-a", "legs": {"plus": "ANODE", "minus": "GND"}},
    "clk":  {"part": "clock-a", "beside": true, "legs": {"GND": "GND", "VCC": "5V", "SDA": "SDA", "SCL": "SCL"}},
    "coin": {"part": "coin-a", "in": "clk"}
  },
  "nets": {"5V": {"job": "power"}},
  "solder": [{"on": ["r1"]}, {"on": ["led"]}, {"on": ["b1"]}, {"on": ["b2"]}, {"on": ["hdr"]}],
  "code": "const byte BTN = 2;\nconst byte LAMP = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); pinMode(LAMP, OUTPUT); }\nvoid loop() {}",
  "stages": [
    {"name": "First try on USB", "try": [{"t": "Send the program", "b": "Copy the program and upload it.", "copy": true}]},
    {"name": "Install the coin cell", "try": [{"t": "Insert the coin cell", "b": "Put the coin cell into the clock holder, plus side up.", "on": ["coin"]}]}
  ]
}
```

## A multi-board solder example
```json
{
  "name": "Sign lamp", "goal": "Two boards joined by a cable, with one shared program.",
  "board": "pcb-a",
  "boards": {
    "front": {"part": "pcb-s", "name": "Front board"},
    "back":  {"part": "pcb-a", "name": "Back board"}
  },
  "wire": "wire-a",
  "with": {
    "ctrl": {"part": "uno", "beside": true, "legs": {"GND": "GND", "5V": "5V", "2": "BTN", "3": "LAMP"}},
    "fbtn": {"part": "btn-a", "board": "front", "name": "Mode button", "legs": {"1": "BTN", "2": "GND"}},
    "fhdr": {"part": "pin-row", "board": "front", "n": 2, "edge": "right", "me": "the front header", "legs": {"1": "GND", "2": "BTN"}},
    "bhdr": {"part": "pin-row", "board": "back", "n": 2, "edge": "left", "me": "the back header", "legs": {"1": "GND", "2": "BTN"}},
    "chdr": {"part": "pin-row", "board": "back", "n": 4, "edge": "bottom", "me": "the control header", "legs": {"1": "GND", "2": "5V", "3": "BTN", "4": "LAMP"}},
    "r1":   {"part": "r220", "board": "back", "legs": {"1": "LAMP", "2": "ANODE"}},
    "led":  {"part": "led-a", "board": "back", "legs": {"plus": "ANODE", "minus": "GND"}}
  },
  "nets": {"5V": {"job": "power"}},
  "solder": [{"on": ["fbtn"]}, {"on": ["fhdr"]}, {"on": ["r1"]}, {"on": ["led"]}, {"on": ["bhdr"]}, {"on": ["chdr"]}],
  "code": "const byte BTN = 2;\nconst byte LAMP = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); pinMode(LAMP, OUTPUT); }\nvoid loop() {}",
  "stages": [{"name": "Try on USB", "try": [{"t": "Send the program", "b": "Copy the program and upload it.", "copy": true}]}]
}
```
