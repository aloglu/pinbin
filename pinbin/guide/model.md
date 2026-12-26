# The 3D model of a part

A model is data in the part record: sizes, places and colors. Pinbin draws it in 3D and flat. It waits until the person keeps it, so make it good.

## Before you start
1. Judge the photos with the four rules in “Its picture” in the guide “part”. If one is missing or not clear, ask for it. Do not make a model from a bad photo.
2. Take the outside size from the maker's drawing. Take each place from the photo: find the scale from two pins with a known distance, and write down how you turn pixels into mm.
3. Never make a general shape that only looks similar. The person must recognize their own part. Everything that they touch, connect or read comes first. Everything else that the photo shows is there too: each chip, each small part, each printed line.
4. If you do not know something, leave it out and say so in `from` and `unseen`. Never draw a guess as if you saw it. A height that you estimate is an estimate, so say so.

## Send it
`{"do":"edit","id":"my-board","rev":3,"set":{"newshape":{…}}}`, or `newshape` in the data of a new part. It is a normal change, without `draft`. Use `try` first: Pinbin says what is wrong. The person then sees it on the page of the part, and presses Keep or Delete. `shape` is the model that they kept. To correct a model, send the whole model as `newshape` again.

The explanation of each pin comes from `role` and `say` of the part record, not from the model. Write what is missing there first, because the page shows nothing else at a pin.

You cannot see the result in your answer. If you can use a browser, start Pinbin from its code on your own computer, send the model there first, and compare each side with the photos. If you cannot, tell the person, and ask them to compare it with their part.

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
| `pins` | One for each pin of the record, in the same order and with the same name. `at`: the place where a wire goes on. `kind`: `pow`, `gnd`, `sig` or `oth`. `side`: where its name stands, `l`, `r`, `t` (above) or `b` (below). A wrong place makes the person connect a wrong pin, so compare each one with the photo. For a pin on the back of the board, z is `-thick` or lower: then its name appears only on that side. For a board with two long rows, turn the board so that the rows are left and right, or the names do not fit |
| `items` | The things, up to 2500 with all copies |

## Things
Each thing has `is`, and `at` with `[x, y]` or `[x, y, z]`. For the same thing at more places, use `every` with a list of places instead of `at`. `turn` turns it to the right, in degrees, around its place. `side: "back"` puts it under the board: turn the board over like a page of a book, and use the places that you then see. x starts at the left edge again, and z goes away from the board.

| `is` | Fields | What it is |
|---|---|---|
| `plate` | `size` or `line`, `high`, `holes`, `r`, `bevel`, `edge` | A flat piece: a board, a cover. `line`: the outline as points. `holes`: `[x, y, radius]` or `[x, y, width, depth]`. `edge`: the color of its sides |
| `box` | `size` `[width, depth, height]`, `r`, `bevel` | A box from its back left corner. `r`: round corners seen from above. `bevel`: a soft edge |
| `round` | `line`, `to` | Something round: a knob, a can. `line`: points `[radius, height]` from the bottom to the top. `to`: where its top looks, `up`, `front`, `back`, `left` or `right` |
| `rail` | `line`, `long`, `along`, `holes` | One shape pulled along `y` or `x`: a USB socket. `line`: points `[across, height]`. `holes`: lists of points for its opening |
| `chip` | `size`, `legs` | A black chip with bent legs on its left and right side. `legs`: how many on each side |
| `small` | `size` | A small part on the board, with its metal ends and solder. `size` includes them. The color is the color of its middle |
| `pin` | `long`, `to`, `base` | A pin that starts at `at` and goes `up` or `down`. `base: true`: the black plastic around it |
| `socket` | `n`, `high` | A black row of `n` openings, 2.54 mm apart. `at` is the first opening. 8.5 mm is a usual height |
| `pad`, `joint` | `r`, `hole` | A gold ring with a hole, and a drop of solder |
| `print` | `size`, `marks` | What is printed on a surface. `at` has the height of this surface |
| `group` | `items` | Things that belong together. Use it with `every` for two buttons that are the same |

`as` says what a thing is made of: `board` (shiny circuit board), `satin` (dull circuit board), `gold`, `tin`, `steel`, `alu`, `metal`, `solder`, `black` (black plastic), `chip`, `plastic`, `glossy`, `glass`, `matte`. `color` is written as `#1b1c1e`. gold, tin, steel, alu, solder and chip have their own color.

A mark in `marks` is a list. The last values can be left out:
- `["text", words, x, y, height, turn, color, line width]`: the thin letters of a circuit board. x is the middle, and y is the foot of the letters.
- `["words", words, x, y, height, width, color]`: normal letters, as on a chip. x is the left end.
- `["line", points, width, color]`, `["area", points, color]`, `["frame", x, y, width, height, line width, color]`, `["dot", x, y, radius, color]`.

## Look for these faults
- A name that is not next to its own pin, or that a part covers.
- A socket that opens to the wrong side.
- Two surfaces at the same height. A print must be 0.01 mm above the surface below it, and the print itself adds this.
- Colors that are too light or too dark. Take them from the photo, from a place without a bright spot.
