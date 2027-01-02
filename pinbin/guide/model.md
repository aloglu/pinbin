# The 3D model of a part

A model is data in the part record: sizes, places and colors. Pinbin draws it in 3D and flat. It waits until the person keeps it, so make it good.

## Ready-made models
Some common things look the same in every workshop. For these, send a name and the sizes instead of a model: `"newshape": {"ready": "pins", "n": 40}`. Use one only if the part of the person really looks like this. `from` can say where the sizes come from, as in the example below.

| `ready` | It needs | It can have |
|---|---|---|
| `resistor` | `ohm` (0 for a bridge) | `stripes`: 4 or 5. A resistor with `"fit": {"ohm": …}` gets its picture by itself |
| `led` | `color`: red, yellow, green, blue, white or orange | |
| `pins` | `n` | `long` in mm, `bent`, `color` |
| `sockets` | `n` | `bent`, `round` |
| `capacitor` (a round can) | `text`, `wide`, `high` | |
| `diode` | `wide`, `long`, `wire` (its thickness) | `text`, `color`, `band`, `glass` |
| `to-92`, `to-220` | `text`, and `below` for `to-92` | |
| `dip` | `n`: 8 to 28 legs, `text` | |
| `button` (6 × 6 mm) | | |
| `usb cable` | | `plug`, the end for the board: B, mini, micro or C. Without it, B, the square one |
| `screw` | `wide`, `long` | |
| `post`, `cap`, `magnet` | `high`; `color`; `wide` and `high` | |
| `battery` (flat, with two wires) | `text`, `size` `[length, width, thickness]` | `below` |
| `wires` | `ends`: pin to pin, pin to socket, socket to socket or bent | |
| `breadboard` | `size`: half, full, mini or mini with screws | `color`; `rails` (`-+-+`, `+-+-`, `-++-` or `+--+`, back to front, default `-+-+`) |

For everything else, make the model as follows.

## Before you start
1. Judge the photos with the four rules in “Its picture” in the guide “part”. If one is missing or not clear, ask for it. Do not make a model from a bad photo.
2. Take the outside size from the maker's drawing. Take each place from the photo: find the scale from two pins with a known distance, and write down how you turn pixels into mm.
3. Never make a general shape that only looks similar. The person must recognize their own part. Everything that they touch, connect or read comes first. Everything else that the photo shows is there too: each chip, each small part, each printed line.
4. If you do not know something, leave it out and say so in `from` and `unseen`. Never draw a guess as if you saw it. A height that you estimate is an estimate, so say so.

## Send it
`{"do":"edit","id":"my-board","rev":3,"set":{"newshape":{…}}}`, or `newshape` in the data of a new part. It is a normal change, without `draft`. The person then sees it on the page of the part, and presses Keep or Delete. `shape` is the model that they kept. To correct a model, send the whole model as `newshape` again, or only the pieces that change, as below.

The explanation of each pin comes from `role` and `say` of the part record, not from the model. Write what is missing there first, because the page shows nothing else at a pin.

## Look at it before you send it
Send the change with `try: true` first. Nothing is saved, and the answer has two pictures of your model:
1. From above, from below, and each pin with its name.
2. As the person sees it first, from behind, and from the four sides.

Compare each side with the photos, and correct the model until it looks like the part of the person. Then send it without `try`. The answer also says what looks wrong: a pin in the air, a word that lies on nothing or that something covers, and a thing that is open where the person looks into it. This is a warning, and it does not stop you. No warning does not mean that the model is right, because Pinbin does not know the real part.

An answer has room for the pictures of two models, so try one or two at a time. To see a model that is in Pinbin already, use `read` with `pictures: true`.

Some apps do not show pictures to you. If you see none, never say that you compared the model. Tell the person, and ask them to compare it with their part.

```
{"from": {"title": "From your photos", "text": "Your photos gave the place and the color of each part. The maker's sheet gave the size. The heights are estimates."},
 "size": [20, 15], "thick": 1.6, "view": [-25, 40], "unseen": ["bottom"],
 "pins": [{"name": "VCC", "at": [7.46, 13.5, 0.5], "kind": "pow", "side": "b"}, {"name": "GND", "at": [10, 13.5, 0.5], "kind": "gnd", "side": "b"}],
 "items": [
  {"is": "plate", "size": [20, 15], "r": 1, "at": [0, 0, -1.6], "high": 1.6, "holes": [[2.5, 2.5, 1.1]], "as": "board", "color": "#123a7a", "edge": "#8a8468"},
  {"is": "print", "size": [20, 15], "marks": [["text", "VCC", 7.46, 11.6, 1], ["text", "GND", 10, 11.6, 1], ["line", [[5.5, 9.8], [12, 9.8]], 0.2]]},
  {"is": "pad", "every": [[7.46, 13.5], [10, 13.5]], "r": 0.85, "hole": 0.5},
  {"is": "small", "size": [2, 1.2, 0.5], "at": [14, 9], "color": "#232428"},
  {"is": "chip", "size": [3.9, 4.9, 1.4], "legs": 4, "at": [8, 2.5]},
  {"is": "print", "size": [3.9, 4.9], "at": [8, 2.5, 1.52], "marks": [["words", "LM358", 0.6, 2.8, 1, 2.7, "#a9acaf"]]}]}
```

## Places
Everything is in **mm**. x goes to the right, y goes toward the person, z goes up. The corner at the back left is `0, 0`. The top of the board is z 0, so the board starts at z −1.6.

| Field | Meaning |
|---|---|
| `from` | What you made it from. The person reads it before they press Keep |
| `size` | `[width, depth]` of the whole part, with a plug that stands out over the edge |
| `thick` | The thickness of the board. Things on the back start below it |
| `view` | `[turn, tilt]` in degrees: how the person sees it first. Tilt 0 is from straight above, and 90 is from the side |
| `unseen` | The sides that no photo shows: `top`, `bottom`, `front`, `back`, `left`, `right` |
| `pins` | One for each pin of the record, in the same order and with the same name. `at`: the place where a wire goes on. `kind`: `pow`, `gnd`, `sig` or `oth`. `side`: where its name stands, `l`, `r`, `t` (above) or `b` (below). A wrong place makes the person connect a wrong pin, so compare each one with the photo. For a flat pad on the back of the board, z is between `-thick` and `-thick - 1`: then its name appears only on the back. Long downward header pins (z below `-thick - 1`) show on both sides: at the top pad from above, and at the pin tip from below. For a board with two long rows, turn the board so that the rows are left and right, or the names do not fit |
| `items` | The things, up to 5000 with all copies |
| `two` | `true` if the person can turn it over. With things on the back, Pinbin knows this already |
| `face` | The side that shows the most, if it is not the top. A list then shows this side: `front`, `back`, `left` or `right` |
| `stuff` | Your own materials: `{"rubber": {"color": "#222222", "rough": 0.9}}`. Each can have `color`, `rough`, `metal`, `coat`, `gloss`, `shine`, `see` (how much of it you see, for glass) from 0 to 1, and `light` from 0 to 2. Then use its name in `as` |
| `stand` | How it stands in a project. See the end of this guide |

## Things
Each thing has `is`, and `at` with `[x, y]` or `[x, y, z]`. For the same thing at more places, use `every` with a list of places instead of `at`. For rows of the same thing, use `grid`: `[columns, rows, mm to the next column, mm to the next row]`. `turn` turns it to the right, in degrees, around its place. `tilt` moves its top toward the person, and `roll` moves its top to the right. `side: "back"` puts it under the board: turn the board over like a page of a book, and use the places that you then see. x starts at the left edge again, and z goes away from the board.

| `is` | Fields | What it is |
|---|---|---|
| `plate` | `size` or `line`, `high`, `holes`, `r`, `bevel`, `edge`, `taper`, `smooth` | A flat piece: a board, a cover. `line`: the outline as points. `holes`: `[x, y, radius]`, `[x, y, width, depth]` or a list of points. `edge`: the color of its sides. `taper`: how large its top is, such as 0.9 |
| `box` | `size` `[width, depth, height]`, `r`, `bevel` | A box from its back left corner. `r`: round corners seen from above. `bevel`: a soft edge |
| `round` | `line`, `to`, `sweep` | Something round: a knob, a can. `line`: points `[radius, height]` from the bottom to the top. `to`: where its top looks, `up`, `front`, `back`, `left` or `right`. `sweep`: `[first degree, how many degrees]` for only a piece of it |
| `rod` | `r`, `high`, `r2`, `hole`, `sides`, `open`, `sweep` | A rod from the bottom up. `r2`: the radius at the top. `hole`: open in the middle, with this radius. `sides`: 6 for a nut |
| `ball` | `size`, `half`, `square` | A ball or an egg around its middle. `square`: from 0.1 to 1, and a small number makes it more like a box |
| `ring` | `r`, `thick`, `long` | A ring of wire. `long`: how many degrees of it are there |
| `tube` | `line`, `r`, `bend`, `soft` | A wire or a leg along points `[x, y, z]`. `bend`: the radius of its corners. `soft: true`: a cable with soft bends |
| `body` | `line`, `square`, `flat`, `sweep` | Something soft that a hand holds: the handle of a tool, a grip, a bottle that lies. `line`: 2 to 60 points `[x, y, z, width, height]` through its middle. Its size changes softly from point to point. See below |
| `coil` | `r`, `hole`, `high`, `thick`, `wide`, `woven`, `end` | Wire or tape that is wound around a reel. See below |
| `sheet` | `size` or `r` | A thin colored surface without a height |
| `faces` | `points`, `faces`, `smooth` | Any shape with flat sides. Each face names its corners by their number in `points`. Seen from outside, they go around against the clock, or the face is invisible. `smooth`: `true` makes small turns between the faces soft, and `false` keeps every edge. With 40 faces or more, they are soft without it |
| `rail` | `line`, `long`, `along`, `holes` | One shape pulled along `y` or `x`: a USB socket. `line`: points `[across, height]`. `holes`: lists of points for its opening |
| `chip` | `size`, `legs` | A black chip with bent legs on its left and right side. `legs`: how many on each side |
| `small` | `size` | A small part on the board, with its metal ends and solder. `size` includes them. The color is the color of its middle |
| `pin` | `long`, `to`, `base` | A pin that starts at `at` and goes `up` or `down`. `base: true`: the black plastic around it |
| `socket` | `n`, `high` | A black row of `n` openings, 2.54 mm apart. `at` is the first opening. 8.5 mm is a usual height |
| `pad`, `joint` | `r`, `hole` | A gold ring with a hole, and a drop of solder |
| `print` | `size`, `marks`, `holes`, `bent`, `along`, `lit` | What is printed on a surface. `at` has the height of this surface. `bent` and `along`: a label around something round, see below. `lit: true`: it shines, like a screen |
| `group` | `items` | Things that belong together. Use it with `every` for two buttons that are the same |

`as` says what a thing is made of: `board` (shiny circuit board), `satin` (dull circuit board), `gold`, `tin`, `steel`, `alu`, `metal`, `solder`, `black` (black plastic), `chip`, `plastic`, `glossy`, `glass`, `matte`. `color` is written as `#1b1c1e`. gold, tin, steel, alu, solder and chip have their own color.

A mark in `marks` is a list. The last values can be left out:
- `["text", words, x, y, height, turn, color, line width, width]`: the thin letters of a circuit board. x is the middle, and y is the foot of the letters.
- `["words", words, x, y, height, width, color, turn, weight, slanted, font]`: normal letters, as on a chip or a label. x is the left end. Give `null` as the width, and the words get their usual width. Give a number only if you measured it in the photo. `weight` is 400 or 700 (bold), and `slanted` is 1 or 0. `font` is `sans` (the usual one), `narrow`, `serif` or `mono`. Choose the one that looks most like the photo.
- `["around", words, x, y, radius, height, middle, color, "in" or "out", font, weight, slanted, degrees]`: words around the point x, y. `middle` is where the middle of the words stands, in degrees: 0 is at the top, 90 at the right and 180 at the bottom. `radius` goes to the foot of the letters. `"in"`: their feet look to the middle, as at the top of a coin. `"out"`: their feet look away from it, as at the bottom of a coin. `degrees` is how much of the circle the words fill. Without it, they get their usual width.
- `["path", line, color, line width, x, y, scale, turn]`: a line in the letters of SVG, such as `"M0 0L5 0"`. Line width 0 fills it.
- `["line", points, width, color]`, `["area", points, color]`, `["frame", x, y, width, height, line width, color]`, `["dot", x, y, radius, color]`.

Small letters and capitals are not the same. **200m** and **200M** on a meter are two different things, so copy each letter as the photo shows it. In `text` and `words`, `height` is the size of the font: a capital is about 0.7 of it in `words`, and the full height in `text`.

## Curves
A line of points with small turns becomes a soft curve, in `plate`, `rail`, `round` and `holes`. A turn of more than 37 degrees stays a corner, and so does the end of a long straight side. So 8 to 12 points are enough for a round corner.

## A handle, a wire on a reel and a tape
- **A handle.** Measure its width at each place in the photo, and put a point there. Put points close together where the width changes fast, such as at a ridge or a thumb guard. `square`: 1 is round, and a smaller number makes it more like a box. `flat: true` cuts both ends off. For a handle in two colors, use two bodies: the inner one, and a cover that is 0.5 mm larger. `sweep` `[first degree, how many degrees]` draws only a part of the way around: 0 is up, and 90 is to the right for somebody who goes along the line.
- **Two handles that are the same** get the same numbers. Turn the second one with `"roll": 180`, or count its x from the other side.
- **Wire or tape on a reel.** `at` is the middle of the winding, at its lower side. `r` is the radius of the whole winding, `hole` the radius of the reel inside, and `high` how much of the reel it covers. `thick` is the thickness of the wire. For a tape, `wide` is its width, and `woven: true` is a woven copper tape. `end` draws the loose end: 1 to 40 points `[x, y, z]` from the middle of the reel, and the first one lies outside the winding. Draw the two sides of the reel yourself, with `round` or `rod`:
```
{"is": "group", "at": [20, 20, 0], "items": [
  {"is": "rod", "r": 20, "hole": 6, "high": 1.5, "as": "plastic", "color": "#e8e4d8"},
  {"is": "coil", "at": [0, 0, 1.5], "r": 16, "hole": 7, "high": 14, "thick": 0.8, "as": "plastic", "color": "#2a7ab8", "end": [[17, 4, 6], [20, 10, 4]]},
  {"is": "rod", "at": [0, 0, 15.5], "r": 20, "hole": 6, "high": 1.5, "as": "plastic", "color": "#e8e4d8"}]}
```

## A label around something round
`bent` is the radius of the round thing. `along` is its direction, as the print lies before you turn it: `x` (the usual one) or `y`. The middle of the print touches the round thing, and its sides go down around it. A print can go around once, so its width is at most 6.28 × `bent`.

- **A can that stands.** The words go around it. Put the can and its label into a group with its middle at 0, 0. Then `turn` of the label's own group chooses the side that it looks to. This label is 20 mm wide and 12 mm high, on a can with a radius of 10 mm. Its top edge is at a height of 20 mm:
```
{"is": "group", "at": [12, 12, 0], "items": [
  {"is": "round", "line": [[0, 0], [10, 0], [10, 26], [0, 26]], "as": "plastic", "color": "#e8e8e4"},
  {"is": "group", "turn": 0, "items": [
    {"is": "print", "size": [20, 12], "at": [-10, 10, 20], "tilt": 90, "bent": 10, "along": "y", "marks": [["words", "PASTE", 2, 7, 4, 16, "#1b1c1e"]]}]}]}
```
  `at` is `[-width / 2, radius, height of its top edge]`. `turn: 90` puts it on the left side, and `turn: 180` on the back.
- **A battery or a roll that lies from left to right.** Its label looks up: `"bent": 5, "along": "x"`, with `at` `[x, middle of the battery - depth of the print / 2, height of its top]`.
- A label bends around a tube with the same width everywhere. It cannot follow a cone or a ball. There, use a small flat print.

## Change only some pieces
After a model is in Pinbin, a small correction does not need the whole model again. The action `model` takes the new model that waits, or else the one that the person kept. The result waits for the person, like every new model. `try` shows it to you first:
```
{"do": "model", "id": "my-board", "rev": 4, "pieces": [
  {"at": "items 3", "set": {"color": "#101114", "turn": null}},
  {"at": "items 1: marks 0", "put": ["text", "VIN", 7.46, 11.6, 1]},
  {"at": "items 5", "remove": true},
  {"at": "items", "add": [{"is": "pad", "at": [3, 3], "r": 0.8, "hole": 0.5}]},
  {"set": {"view": [-20, 45]}}]}
```
- `at` names a place as the messages of Pinbin do: `items 5`, `items 3: items 0`, `items 1: marks 0`, `pins 2` or `stand: items 0`. The first thing has the number 0. Without `at`, it is the model itself.
- `set` changes some fields, and `null` takes a field away. `put` gives the whole new thing. `remove` takes it away. `add` puts new things at the end of a list.
- Every number is the one from before this change, also after a `remove`. Read the numbers with `read` and `shapes: true`.

## If the model is too long
A model has room for 90,000 characters, with its spaces. The answer says how many yours has. To make it shorter, without a loss for the person:
- Write numbers with at most two decimals. 0.01 mm is smaller than anybody can see.
- Use `every` or `grid` for the same thing at many places, and a `group` for the same few things together.
- Put many marks into one `print`. Use `path` for a long line: it is shorter than many `line` marks.
- Leave out the points of a curve that nobody sees. 12 points are enough for a small round corner.
Never leave out a pin, its name or a warning on the part to save room.

## Look for these faults
- A name that is not next to its own pin, or that a part covers.
- A socket that opens to the wrong side.
- Two surfaces at the same height. A print must be 0.01 mm above the surface below it, and the print itself adds this.
- Colors that are too light or too dark. Take them from the photo, from a place without a bright spot.

## How it stands in a project
In a project, a part stands in a breadboard or on a board for solder. `stand` shows this: `"stand": {"items": [...]}`, with the same things and materials. The place `0, 0, 0` is where the first leg of its `fit` goes into the hole, and x, y and z go as above. `{"is": "self", "at": […]}` is your whole model, and `turn`, `tilt` and `roll` turn it. Add what the model alone does not show, such as legs that go into the holes. A board that lies next to the breadboard has its corner at the back left at 0, 0, 0, and it needs a `stand` only if your model is turned.

Each leg must be exactly at its hole, or the picture shows a wrong place. The surface of the breadboard is at z 0. Legs go down to about z -4, and the body stays above 0. If the part floats or sinks, the answer to your model says so. Legs are 2.54 mm apart, as in `fit`. Without `stand`, the project shows a plain block of the right size.

The model in the example above has no legs. With two pins below it, its `stand` is:
```
{"stand": {"items": [
  {"is": "self", "at": [-7.46, -13.5, 4.1]},
  {"is": "box", "size": [5.08, 2.5, 2.5], "at": [-1.27, -1.25, 0], "as": "black"},
  {"is": "pin", "every": [[0, 0, 0], [2.54, 0, 0]], "to": "down", "long": 4}]}}
```
`guide("example-part")` shows a model that has its own pins.
