# Models

How a 3D model of a part is made. An agent that only sends a model needs the guide in [model.md](../pinbin/guide/model.md). This page is for work on the models and on the code that draws them.

## How a model is made

The owner's rule: a model is made once and kept, so it must be good. **First effort goes to what a person touches, connects, reads or watches. Everything else that is visible is still there, accurate and well made.**

**Since December 26, 2026, a new model is data.** Send it as `newshape` through the MCP, and follow the guide “model”. Never add one to the code. The rules below stay true for the work itself.

1. **Judge the photos first, before any work.** Front and back from straight above, one long side, and the side with the plug or pins. Each name at a pin and the text on the chips can be read. Something gives the size. If one of these is missing, ask for that photo again at once and say what is wrong with it. The guide “part” tells every agent the same.
2. **Take the outside size from the maker's drawing** and every place from the photo. Write the scale of the photo next to the numbers.
3. **Never use a piece of a project picture as the model of a part.** It is the other way round: a project uses the model of the part.
4. **Put the numbers in one place.** The flat drawing, the 3D model and the pins read them there.
5. **Say what is not known** with `undrawn` and `m3d`. Do not draw a guess as if it were seen.
6. **Compare every side with the photos** before the person sees it: `node tests/browser/model-sheet.mjs MODEL.json sheet.png front.jpg back.jpg` puts the model from eight sides, both flat drawings and the photos in one picture. MODEL.json holds the data of `newshape`. Look for: which way each socket opens, what covers a name or a hole, missing small parts, and colors. Look at it in both themes and on a phone.

**Faults that only a picture shows, for the next 3D model:** a `lathe` profile must run from the outside inward, or its surface points the wrong way and is invisible. A print must lie clearly above the surface below it, and a rounded plate ends higher than its size says. Transparent boxes over each other look broken. Strong reflections make printed colors pale, so keep `envMapIntensity` near 0.35 to 0.5.

## One list of marks, and families

**Models, December 23, 2026.** Common parts have a standard shape, so they need no photos: pin and socket rows, breadboards, capacitors, diodes, transistors, screws, posts, button caps, magnets, a battery, a small button, a chip, socket-to-socket wires and the distance sensor.

- **A family, not one model for each part.** `engine/parts/families.js` holds the flat drawing of each family, and `engine/models/families.js` its 3D model. A record picks one with its sizes, such as `{"ready": "pins", "n": 40, "long": 9.5}`. Never add a part there.
- **Sources of the sizes:** BusBoard BB170 and BB830, Vishay DO-41 and DO-35, onsemi TO-92, ElecFreaks HC-SR04, and the size in the name of a part. The row **3D model** says which parts have a typical shape only. Tests compare the sizes with the sheets, and each flat drawing with its model.
- **In a project,** a part in the TO-92 shape, such as LM35, stands there as itself and no longer as a gray block. The record says where its flat side looks.
- **Tools, boxes, tubes and tapes keep their photo,** because a model explains nothing there. A board that many makers sell needs photos of the real one, from above and from below. A photo from a shop can show another board.

**Exact models, December 23, 2026.** The owner rejected a generic model of a small board, and asked that it does not happen again, for this part or any other. It was a small piece of a project picture, made from the sizes in a guide, and then used as the part itself. Nobody had compared it with photos. Its USB socket opened toward the chip.

- **One list of marks draws both pictures.** Flat and 3D take the letters, lines and pads from the same numbers, so they cannot differ.
- **A press could get lost, fixed the same day.** The page draws its controls again when a save ends. If a finger was on a button at that moment, the button was replaced and the press did nothing. Now the page waits until the person lets go.
- **Names at the pins:** names stand outside the whole picture, also above it when a part has legs on two edges. When wires are close together, the names spread out and their lines bend. A part with eight pins or fewer always shows all its names. A test checks on both sizes that no name leaves the view or lies over another.

## Curves, letters, handles and windings

**Curves, letters, handles and windings** (December 27, 2026). The owner sent nine models with faults. Four of the causes were in Pinbin, and not in the models. The owner looked at three new models with the changes below: “Yeah, looks great.” Live since the same day. New models were then sent as data, and they wait for **Keep**.

- **Round things are round.** A circle has so many sides that nothing is more than 0.01 mm away from it (`sidesOf`). A line of points with small turns becomes a curve (`curved`). A turn of more than 37 degrees stays a corner. This also makes the models smoother that the owner kept before.
- **Right letters.** A small letter was drawn as a capital, so **200m** on a meter became **200M**. Now small letters, accents and signs exist. Normal words use one of four fonts (`sans`, `narrow`, `serif`, `mono`) that come with Pinbin, so they look the same on each device. An agent can leave the width out. If words are far from their usual width, the agent gets a warning.
- **Four new things for agents:** `body` (a handle), `coil` (wire or tape on a reel, with its loose end), the mark `around` (words around a point), and `smooth` for `faces`. The numbers are in `engine/curves.js`, and the page, the flat drawing and the pictures for an agent all use them.
- **Faults that only the page showed.** When the letters came late, a print with a hole was wiped out. A clear place of a print hid the words below it from some sides. In the flat drawing, a print lost the wrong piece at its hole, and a rim hid a label that lies deeper. Tests find all four.
- **A photo as the label** was not chosen. It is exact, but it also shows glare, shadows and damage, and it cannot be read close up.
- **How to trace.** Make the photo straight first (four corners to a rectangle). Measure words and curves in it, and trace a logo as a `path`. Measure a handle at right angles to its own line, not by rows. Two handles that are the same get the same numbers.

Photos of real parts stay outside the repository.

## 3D in the page

**3D models.** Built from code in millimeters, with three.js 0.160.1.

- The distance sensor, the Pico and the assembled Parking helper are detailed models. Resistors, 5 mm and 3 mm LEDs, electrolytic capacitors, chips with two rows of legs and the breadboard have typical shapes. Other parts show the flat drawing and say **None yet**.
- 3D uses the same pins, holes and wire list as the flat drawing. The test checks that each pin and wire end sits in its hole in both.
- A build step shows what is already placed, keeps the current parts clear and hides later parts.
- The Details row **3D model** says where the shape comes from. Small parts on the boards are estimates.
- If 3D cannot start, the flat drawing shows.
**Costs and limits.** A new detailed model needs the maker's size drawing and hand work. Common shapes come from a value or a leg count. The 3D library adds 670 kB.

## Models from photos

**3D models from photos (planned, not proven for a new part).** The owner expects this. An agent builds the model in code from the photos, the maker's drawing and measured sizes, and the owner compares it with a photo. A photo shows the look. It does not give the size, the hidden side or the pin functions, so those need a source or stay marked as unknown. First result: [First real projects](engine.md).

**3D models from photos.** A model from photos and published sizes comes close to the real board. Fine positions are estimates. It takes much careful work.
