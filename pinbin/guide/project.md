# A project

You send what the project is. Pinbin decides where each part goes, and writes the steps, the pictures and most checks.

## How to work
1. Talk with the person until the goal is clear. Then `look` at what they own. Use those parts first. If something is missing, say so before you design around it, and offer to put it on the To Buy list.
2. `read` each part. If its `fit` is missing or it says `unsure`, solve that first, with the maker's sheet.
   A project on a breadboard also needs records with exactly these ids: `bread` (breadboard, half size, unless the project names another one), `usbb` (the USB cable with the square plug, unless the board names another cable), `mm` (jumper wire, pin to pin), `mf` (jumper wire, pin to socket), and `link` (short wire, bent). If one is missing, create it first, with the count that the person tells you.
3. Write the program. Then `change` with `"draft": true`: one project, and in the same change the parts and rows for To Buy that it needs. You get the steps, wires and checks. Read every step as the person would.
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
- If a part can work with 3.3 V, give it `3V3`. Then nothing else is necessary.
- If a part needs 5 V and sends a signal back, two resistors must lower that signal. 1.8 kΩ from the part to the pin and 3.3 kΩ from the pin to `GND` make 3.2 V from 5 V (3.4 V when USB is high). Give the leg its own connection, such as `echo5`, and the pin the name in the program.
- If a part needs 5 V and does not notice 3.3 V, it needs another part in between. Say so.

## The program
- Every pin that the program reads needs something to rest on: `INPUT_PULLUP` for a button to `GND`, or a resistor.
- Pinbin adds a light test to the start: every LED blinks two times. Do not write your own.
- Use no extra library if you can do without. If you need one, say in `stages[0].wait` or in a `try` step how the person installs it.
- Put the numbers that a person can change at the top, each with a comment in plain words.

## Texts
In `help`, `checks`, `t` and `b`, name a place as `{led.plus}`, `{at led.minus}` or `{pin LIGHT}`. Never write a hole or a pin number yourself, because the layout can change. The guide "part" has all of these.

## Later changes
- An edit keeps the layout if it is still right.
- While the person builds, or after they built it, a change that needs another layout is refused. So is a change of the title of a step that they did. Ask them. Often a second project with its own id is better.
- After you change the program of a project that is built, tell the person to copy it and send it to the main board again.

## A project on a board for solder
Pinbin can plan a project whose `board` is a board for solder (a part whose `fit.solder` has `board`). It chooses where each part stands and routes every wire on the back without covering any hole that you still need. On a solder board, Pinbin keeps the pin assignments you write in `with.<main>.legs` so the wiring always matches your firmware.

- Put socket rows in `with` for every part that sits in sockets (`seat: true`), and set `"under": "main"` (or the id of the socketed part) so Pinbin aligns each socket row directly under its pins.
- Set `"edge": "left"` (or `"right"`, `"top"`, `"bottom"`) on any part that should sit on a board edge, such as a slide switch or power socket.
- Set `"helps": "sensor"` on a decoupling capacitor so Pinbin keeps it close and wires it directly to that part.
- `solder` is the order of the parts (low ones first), and `wiring` says what each wire is for. `tests` are beep tests before power, and `stages` say what comes after that. The battery always comes in the last stage. In a text, use `{at slide.1}` for a hole, `{pin KNOB_CLK}` for a pin and `{way c47.plus c47.minus}` for the way from one leg to the other. Never write a hole or a pin yourself.
- While a build is in progress or finished on the desk, Pinbin refuses any change that needs another layout. Ask the person first.

Pinbin follows the electricity through such a project, for every variant, every position of a switch and each button. It gives a Stop for a shortcut, a battery the wrong way around, too much voltage at a part or a pin, too much current from a pin or from a pin that gives power, a battery that does not fit the charger, and a leg without a wire. All limits come from the records of the parts. If a number is missing, a check says which one. It does not know the program, the plug of a real battery, or how the person soldered. Say so.

## A complete example
```json
{EXAMPLE}
```
