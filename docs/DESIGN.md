# Pinbin Design System & Workspace Decisions

This file holds the current direction and the reference material behind it. [Current direction](#current-direction) overrides everything below it. Later sections are reference from the earlier plan. Words such as "approved", "final" and "no implementation authorized" in them describe their status before 22 December 2026.

## Current direction

**2026-12-22.** The owner handed over the rebuild and allowed any change, including a full restructuring.

**What Pinbin is.** The workshop's lasting memory. The owner talks to an agent and builds. The agent researches, plans and records through MCP. Pinbin keeps the records, checks them independently and shows them well. A new agent can continue without the old conversation.

**Keep.** Plans separate from builds. A source for each fact. Visible unknowns. No chat interface. No interaction required during assembly. Agents fill fixed components and never supply interface code. Safe retries, conflict detection, change history and backups from the start.

**Build order**

1. Choose a visual direction from interactive demos.
2. Take one small real project from start to finish. Find parts, save a plan, build with an agent by voice or text, report what changed, then continue with a different agent. Change the design based on what fails.
3. Add each further capability when a real project needs it.

**First version**

- Records for parts, stock, projects, plans, builds, connections, sources, notes and changes.
- Direct edits for a count, a location and a quick note. Everything else goes through the agent.
- Checks for shorts, voltage, polarity, battery and charging paths, and current. Each reports **Stop**, **Check first** or **No problem found**. Show critical facts beside their source. List physical checks to do before power.

**Approved by the owner on 23 December 2026 (“Let’s give it a go”).** Build the first real Pinbin in three stages. The owner tries each stage before the next one starts.

1. **Parts.** Parts, stock and the shopping list, in Plain, on desktop and phone. The owner can correct a count, move a part and add a note. Every change can be undone.
2. **Projects with saved steps.** Night light, Knob timer and Kadran from the foundation. Marks for done steps are saved on the server, so the owner can start on one device and go on with another.
3. **The agent's side.** The agent adds parts and projects as data through MCP. Pinbin works out layout, steps, checks and pictures.

**Stage 1 is live since 23 December 2026, and the owner accepted it the same day:** “Looks good. It feels snappy, and it’s the same UI we’ve been using.” The owner was surprised by the ordinary photos of the parts that have no model. Their 3D and flat models come later, together with the owner. Stage 1 is the new package `pinbin/`, beside the old `app/`. Nothing is shared between them.

- **Four tables, not dozens.** `changes`, `records`, `versions` and `stock`. A record is a JSON document of one kind (`part`, `buy`, later `project`), checked by [kinds.py](../pinbin/kinds.py). This replaces the [database](#database-design) and the [MCP contract](#pinbin-mcp-contract-v1) further down, which were written before anything was built. Keep their safety ideas, not their tables.
- **One way to write.** The page now, and the agent later, call the same function in [store.py](../pinbin/store.py): one message, one unique reference, one or more actions that all succeed or all fail. A retry never counts twice. An edit conflicts only when somebody changed the same field. A count is the sum of its movements. Undo is a change too, and it keeps later work.
- **The page starts complete.** The server puts the records and the plans in the first script. There is no build step. The page never shows a spinner for its own records.
- **The drawing and planning code of the demos is now the engine** in `pinbin/web/engine/`. The demos load it from there, so there is one copy. The three real projects are in `pinbin/projects/`.
- **Records say what a part is. The engine says how it looks.** `shapes.js` ties a drawing and a 3D model to an id. A part without a drawing shows its photo.
- **The server refuses to start without protection.** It needs the Cloudflare sign-in, or `PINBIN_OPEN=1` on a computer that only the owner can reach. It keeps one copy of the database for each day with a change.
- **The import** ([import_old.py](../pinbin/import_old.py)) only reads the old data. The owner's records and the rewritten texts are outside the repository, in `~/.local/share/pinbin-next/`.
- **On a phone, a message lies on the picture.** At the bottom it covered the field that comes next. The browser test found this.
- **It replaced the old Pinbin at the same address.** The owner left that choice to the agent. One set of records cannot drift apart, and the owner has nothing to set up. Until the later stages, the old projects, glossary, bench, guest links and MCP are not available.
- **Deployment:** on the server, `~/apps/pinbin/compose.yaml` runs an image that is built there: `docker build -f pinbin/Dockerfile -t pinbin:stage3 .`, then `docker compose up -d`. The images `pinbin:stage1` and `pinbin:stage2` stay for going back. The records are in `data/`, with daily copies in `data/backups/`. **To go back:** `docker compose -f compose.old.yaml up -d` starts the old image with the old data in `pinbin-data/`. Changes made in the new Pinbin do not go back with it.
- **To run it:** `PINBIN_OPEN=1 PINBIN_DATA=<folder> python -m uvicorn pinbin.server:create_app --factory`. For a fictional workshop, first run `python -m tests.new.sample <folder>`. Its tests are in `tests/new/`, and `tests/run_all.sh` runs them too.

**Stage 2: projects with saved steps, live since 23 December 2026. The owner tried it on a computer and a phone and accepted it:** “Works well.” The app felt slow on the owner’s phone. The owner wants to work on that later, so it is open. Measure on a phone first: opening the page, choosing a step and turning the model. The projects look and work as in the approved demo. New is that Pinbin remembers.

- **A plan and a build are separate.** The kind `build` holds what the person did: the project, the variant, the done steps, the colours of the wires, and `building`, `built` or `apart`. A second try is a new build, so an old one stays in the history.
- **Nobody sets a state.** The list derives it: **Step 5 of 28**, **Built**, **Waits for parts**, **Taken apart** or **Not started**. The last step makes it built.
- **A mark shows at once and is saved in the background.** Without a connection it stays on that device, also after a new start, and Pinbin saves it later. If two devices mark different steps at the same time, both marks count. An open project looks for news every 5 seconds.
- **A done step is known by its title.** Two steps of one project may not have the same title, and a test checks that. If a later version changes the title of a step, its mark is lost in a build that is not finished.
- **A project with a done step holds its parts.** Other projects then warn. **I took it apart** frees the parts, and Undo brings the build back.
- **Resistors and breadboard holes** have their own help since 23 December 2026: [Find a resistor and Holes](#find-a-resistor-and-holes).
- Code: [projects.js](../pinbin/web/projects.js) (marks, states and words) and [scene.js](../pinbin/web/scene.js) (the picture).

**Stage 3: the agent’s side, built on 23 December 2026.** The owner tried it with their own agent on the same day. It suggested a room thermometer after a trial run and saved nothing. The owner asked to see such a plan in Pinbin, so drafts came next. The agent uses the same address as the old Pinbin, `/mcp`, with the same Cloudflare sign-in, so the owner has nothing to set up.

- **Five tools, one of them writes.** `guide`, `look`, `read`, `change` and `history`, in [mcp.py](../pinbin/mcp.py). `change` calls the same function as the page, so an agent’s change stands in the same history and can be undone. The history says “Your agent”. The old Pinbin had about 60 tools.
- **Try first.** With `try`, nothing is saved, and the agent reads the steps, wires, pins and checks as the person would. A change after its try needs no second search.
- **A project is a record now.** Night light and Knob timer became records with their layouts. Kadran stays in a file, because its steps still need code. An agent can read it, but not change it.
- **The server runs the page’s own code in Node** ([worker.mjs](../pinbin/worker.mjs), [agent.js](../pinbin/agent.js)). So the agent, the page and the checks cannot disagree. Only Pinbin writes a layout. A search takes about 3 to 20 seconds.
- **Pinbin refuses, with the reason in words:** missing or wrong data, a layout with a mistake, and every **Stop**. A project that lies on the desk keeps its layout and its done steps, so that the picture matches the desk. These rules are in [work.py](../pinbin/work.py).
- **A part record can say how the part fits:** the field `fit` has its legs, size, power and limits, from the maker’s page. Then any project can use it. Pinbin draws it as a grey block until it has a model. A part that says “details not checked” gives a **Check first** in each project that uses it.
- **New checks:** the power that a part takes, a 3.3 V part on a 5 V pin, 400 mA for everything together, and 200 mA for all pins together. The program must name its pins, because Pinbin chooses them.
- **The words of the agent** get hints from the plain language check and the list of hard words. They do not stop a change. Text from an agent never becomes a part of the page, and a browser test proves it.
- **An open page shows an agent’s change** within 15 seconds, and an open project within 5.
- **Limits, on purpose:** only an Arduino Uno on one half-size breadboard with USB power. No photos from the agent. Pinbin does not compile a program.

**Drafts, approved and built on 23 December 2026.** An agent’s plan can be seen in Pinbin before anything is saved.

- **How it goes:** the agent sends `change` with `draft`, and gives the link in the chat. The project stands under **Projects**, in the group **Drafts**, with its model, steps, wires and checks. The person chooses **Keep** or **Delete**, or tells the agent what to change. The open page then shows the new version.
- **A draft changes nothing else.** It holds no parts and marks no steps. Its new parts are only on its own page. The page says what **Keep** adds besides the project, such as a part and a shopping row.
- **One project, one draft.** A new version takes the place of the old one and keeps the layout if it is still right.
- **Keep saves exactly what the person saw,** as one change. Pinbin refuses if the draft or a field changed in the meantime, or if the project on the desk has another layout. Undo gives the draft back, and it can be kept again.
- **Only Pinbin writes a draft record.** It holds the agent’s own actions, and `keep` runs them. The rules are in [work.py](../pinbin/work.py).
- **The owner’s first draft, 23 December 2026:** a room thermometer, made by their own agent. It showed two faults, and both are fixed for every project.
  - The page stayed empty after the update, because something between the server and the browser kept old program files for hours, although Pinbin said `no-cache`. Now each version of Pinbin has its files at its own address, `/web/v-…/`, so old and new can never mix. The browser can also keep them, so a page loads with far fewer questions to the server. A page that was open during an update loads again at the next step to another page.
  - The text screen in 3D had only the letters of the first projects. Now it has the complete letter table of its chip. Pinbin refuses a sign that the screen does not have, and names it.
- **Going back:** the image `pinbin:stage3` cannot read a draft. Delete all drafts first, then use `compose.stage3.yaml`.

**Speed, 23 December 2026.** The owner’s phone was slow. Measured on a phone-sized page with the processor slowed down 4 times, old and new one after the other. The numbers are for Night light, Knob timer and Kadran.

| | Before | After |
| --- | --- | --- |
| Words after opening a project | 1.5, 0.7 and 1.5 s | under 0.1 s |
| Another step | 57, 62 and 198 ms | 26, 23 and 26 ms |
| One picture while the model turns | 15, 27 and 21 ms | 10, 8 and 7 ms |
| Pieces that the graphics chip draws | 375, 681 and 240 | 58, 118 and 50 |

- **The words come first.** The model follows when it is ready. It takes about a second, once for each project and visit.
- **The shadow is drawn only when a thing or the light moves,** not when the eye moves.
- **Meshes of one thing with the same material are joined.** The originals stay out of sight for a tap, the flat sides and another wire colour.
- **Steps, wires and checks are made once,** until something changes. The rows stay when only another one is chosen.
- **It looks the same.** Sixteen pictures from before and after differ in at most 11 pixels each. A test counts the pieces, so a new model cannot make it slow again without notice.
- **Not measured:** the owner’s own phone, and its connection. This server has no graphics chip, so the time that the chip itself needs is unknown.

Left for later: price comparison, calculators, a full glossary, models for more parts. There are no Look up pages. The old records stay unchanged on the server.

**Models, 23 December 2026.** The workshop has 145 parts, and 113 of them had no model. 51 of those had no picture at all. 44 now have a 3D model and a flat drawing, and 30 of these had no picture before. They need nothing from the owner, because their shape is standard: pin and socket rows, breadboards, capacitors, diodes, transistors, screws, posts, button caps, magnets, a battery, a small button, a chip, socket-to-socket wires and the distance sensor.

- **A family, not one model for each part.** `engine/family.js` holds the flat drawing of each family, and `engine/family3.js` its 3D model. In `engine/shapes.js`, a part is one line, such as `['pins', 40, { long: 9.5 }]`. Add a new part of a family there.
- **Sources of the sizes:** BusBoard BB170 and BB830, Vishay DO-41 and DO-35, onsemi TO-92, ElecFreaks HC-SR04, and the size in the name of a part. The row **3D model** says which parts have a typical shape only. Tests compare the sizes with the sheets, and each flat drawing with its model.
- **In a project,** a part in the TO-92 shape, such as LM35, stands there as itself and no longer as a grey block. The record says where its flat side looks.
- **69 parts are left.** Tools, boxes, tubes and tapes keep their photo, because a model explains nothing there. Boards from many makers need the owner's own photos from above and from below. The photos in Pinbin come from shops, and at least one shows another board: the clock is a DS1302 in its record, and the photo shows a DS3231 from Adafruit.
- **Plan for the 69:** 24 keep their photo. 22 follow from makers’ drawings, without help from the owner. 21 boards and sensors need the owner’s photos. 2 have not arrived. Live since 23 December 2026 as `pinbin:models`. To go back, use `compose.speed.yaml`.

**Exact models, 23 December 2026.** The owner called the XIAO model “terrible” and “generic”, and asked that it does not happen again, for this part or any other. The owner was right. The model was a small piece of the Kadran picture, made from the sizes in a guide, and then used as the part itself. Nobody had compared it with the owner's photos. Its USB socket opened toward the chip.

- **Built again from the photos:** XIAO, battery, heat tape, slide switch and battery socket, in `engine/exact.js` (sizes, marks and flat drawings) and `engine/exact3.js` (3D). The Arduino got its small parts, their codes and names, and its back. The round screen got its pin names and holes. Kadran uses the same models, so there is one of each.
- **One list of marks draws both pictures.** Flat and 3D take the letters, lines and pads from the same numbers, so they cannot differ.
- **Live since 23 December 2026** as `pinbin:exact`. To go back, use `compose.models.yaml`.
- **Still unknown:** the back of the round screen and of the air sensor. The owner’s photo list asks for these.

**Twenty more exact models, 23 December 2026.** The owner took photos of the parts whose shop pictures left a question, and of the other 13. For the Pico 2 and the 6 AA holder, which belong to a project, the owner chose shop pictures that match their parts exactly.

- **Parts:** Pico 2, one-digit and four-digit display, remote, 10 kΩ knob, keypad, two slide switches with a metal plate, tilt switch, step motor, small servo motor, 6 AA holder, coin battery holder, three solder boards, and four knob caps. The straight slide switch SK-12D07 was built again from the owner’s photos. It really has five legs.
- **Files:** `engine/pico2.js` and `engine/desk.js` hold sizes, marks and flat drawings. `engine/desk3.js` holds the 3D.
- **Sources of the sizes:** Raspberry Pi (Pico 2), [XLITX 5461AS](https://www.xlitx.com/datasheet/5461AS.pdf) and [5611AH](https://www.xlitx.com/datasheet/5611AH.pdf), Suntan SS12F15, [KLS4-WH148](https://www.rcscomponents.kiev.ua/datasheets/kls4-wh148-datasheet.pdf), [Luxorparts SG90](https://www.kjell.com/globalassets/mediaassets/701916_87897_datasheet_en.pdf), [28BYJ-48](https://components101.com/sites/default/files/component_datasheet/28byj48-step-motor-datasheet.pdf), [Parallax 27899](https://cdn.sparkfun.com/assets/f/f/a/5/0/DS-16038.pdf), [Adafruit 389](https://www.adafruit.com/product/389), [XKB SW-520DS](https://atta.szlcsc.com/upload/public/pdf/source/20211019/D35E357195AB798ED926F8FEB7FEC86C.pdf), [Probots CR2032 holder](https://probots.co.in/cr2032-coin-cell-battery-holder-3v-dip-socket.html), ProtoSupplies (6 AA holder). The holes of the 4 × 6 and 5 × 10 boards are counted in the photos. The holes of the 5 × 5 board, 16 × 18, are an estimate from the 5 × 7 board.
- **What the photos showed:** the four-digit display is a 5461AS-1. The record said 5641AH, and is corrected with the owner’s yes. Both slide switches with a metal plate have legs 3 mm apart, so they do not fit a breadboard. The grey knob cap with a green top and a side screw is the record “Black cap for the knob” (`kcap`), as the owner confirmed. Kadran uses the same model. The record still calls it black, with an orange line. The owner has not said yes to new words.
- **Live since 23 December 2026** as `pinbin:desk2`. To go back, use `compose.desk.yaml` or `compose.exact.yaml`.
- **A press could get lost, fixed the same day.** The page draws its controls again when a save ends. If a finger was on a button at that moment, the button was replaced and the press did nothing. Now the page waits until the person lets go.
- **Names at the pins:** names stand outside the whole picture, also above it when a part has legs on two edges. When wires are close together, the names spread out and their lines bend. A part with eight pins or fewer always shows all its names. A test checks on both sizes that no name leaves the view or lies over another.

##### Find a resistor and Holes

Built on 23 December 2026, after the owner saw a picture of both and said yes. They replace the Look up tab. Everything else in that plan is faster to ask the agent, so there are no pages for words.

- **Find a resistor** (`web/finder.js`) is one page for both directions. Choose the colours and read the size, or type the size and see the stripes. It opens from the search (“220 ohm”, “4k7”, “resistor”), from a resistor’s page and from a step with a resistor. Back returns to the same place. The address holds the size.
- **It names the part that the owner has,** with its count, or the box of resistors to look in. It says when a size is not usual, and shows the size from the other end when both make sense. It always asks for a check with the meter, because some colours look almost the same.
- **One press for each stripe.** After a colour, the next stripe is ready. Ten colour buttons keep their places. A colour that is not possible for a stripe is pale.
- **Holes** (`web/holes.js`) is a tab on each breadboard. It shows the metal inside the board, in the flat picture and on the 3D model. Press any hole to see its strip. The tab opens the flat picture. When the person leaves it, the picture is as before. The strips come from the same hole data as the projects.
- **Long lines:** on some boards they are cut in the middle, so the page gives a beep test and says what a beep and silence mean.
- **A field that the page draws again** gives “change” at each letter. So the size field uses Enter and leaving the field instead. Do the same for a new field that changes the page while somebody types.
- **Live since 23 December 2026** as `pinbin:find`. To go back, use `compose.desk2.yaml`.

#### How a model is made

The owner's rule: a model is made once and kept, so it must be good. **First effort goes to what a person touches, connects, reads or watches. Everything else that is visible is still there, accurate and well made.**

1. **Judge the photos first, before any work.** Front and back from straight above, one long side, and the side with the plug or pins. Each name at a pin and the text on the chips can be read. Something gives the size. If one of these is missing, ask for that photo again at once and say what is wrong with it. The guide “part” tells every agent the same.
2. **Take the outside size from the maker's drawing** and every place from the photo. Write the scale of the photo next to the numbers.
3. **Never use a piece of a project picture as the model of a part.** It is the other way round: a project uses the model of the part.
4. **Put the numbers in one place.** The flat drawing, the 3D model and the pins read them there.
5. **Say what is not known** with `undrawn` and `m3d`. Do not draw a guess as if it were seen.
6. **Compare every side before the commit:** `node tests/new/model-sheet.mjs LOOK sheet.png front.jpg back.jpg` puts the model from eight sides, both flat drawings and the photos in one picture. Look for: which way each socket opens, what covers a name or a hole, missing small parts, and colours. Look at it in both themes and on a phone.
7. **Add tests** to `tests/new/exact.test.mjs`: the maker's size, each printed name next to its own pin, and nothing over a pin.

**Faults that only a picture shows, for the next 3D model:** a `lathe` profile must run from the outside inward, or its surface points the wrong way and is invisible. A print must lie clearly above the surface below it, and a rounded plate ends higher than its size says. Transparent boxes over each other look broken. Strong reflections make printed colours pale, so keep `envMapIntensity` near 0.35 to 0.5.

The owner's photos stay outside the repository. The list of the photos that are still needed is a private file on the owner's server.

**Deferred.** Offer comparison, refunds and replacements, detailed permissions, export permissions, first-test and per-mode clearances, and physical fit checks. 3D models are illustrations.

### Plain (approved, 22 December 2026)

[Demo](https://claude.ai/artifact/EeFbvj3Wb4TvoiTqjHPVHe). The owner chose it: “I most certainly want to build Pinbin on Plain, yes. This is a good design language for us.” The owner had asked for something more utilitarian, with a coherent and consistent design language, and has no examples to share.

Rules of the language:

1. One row shows every record: part, pin, wire, step and check. Name on the left, value on the right.
2. One place explains the selected thing: under the picture. It has a fixed height, so nothing moves. The heading, the text and the buttons each keep one place in it. A wide screen sets the heading on the left, larger text beside it, and the buttons in the top right corner, like the picture's own controls.
3. One selection style: a light blue row with a blue bar at its left edge and a bold name. An open tab has a bold name and a blue line under it. Both differ from a button on purpose.
4. Each colour has one meaning. **Blue** is for the chosen thing, links and the one main button, which is filled. **Green** is for done, built and **Good**. **Yellow** is for waiting and **Check first**. **Red** is for **Stop**. All other colour belongs to parts, wires and the rings around holes. **Good** is about one test, never about the whole build. Those labels judge a build, or a choice such as a resistor for an LED. A part on its own never carries one. Its advice shows as **Before you connect it**, with **Not checked yet** in Details. The owner saw the old label, **Check this**, on most sensors and could not tell what it asked.
   - Order in a row: the name is the strongest. Its value is smaller and grey. A state has its own mark and colour. Names of projects are bold. Group headings sit on a grey band.
   - A test keeps every text at a contrast of 4.5 to 1 or more, in light and dark. The owner uses dark.
5. The picture of a part is realistic 3D. The interface around it stays flat. Flat drawings serve small list pictures, exact wiring and parts with no model. One tap changes between 3D and flat, and the selection stays.
   - **Flat shows six sides:** Top, Bottom, Front, Back, Left and Right, in a row under the picture. They are drawn from the 3D model without perspective or shadow, so flat and 3D cannot disagree. The wiring keeps its own drawing for Top, and for Bottom on Kadran. A side with no source says **This side is not drawn in detail yet**: the backs of the Arduino, the XIAO, the round screen and the air sensor.
   - **Reset** shows everything again: no choice, no dimming, the first view. It keeps the open tab, 3D or Flat, the variant and the marks for done steps. The start button then says **Go on with step …**.
   - **Back to step …** (or the wire, or the part) appears in the picture after the person moves the view. It returns to the close view of the chosen thing. Reset did this before.
6. One typeface, Atkinson Hyperlegible Next, because it separates 0 and O, and 1, l and I.
7. Desktop shows list, picture and rows together. A phone shows the list, then the picture above the rows.
8. The list on the left goes to a page. The rows on the right only show. A row lights its part in the picture and explains it in the strip, and an **Open** button there goes to its page. No row on the right leaves the page.
9. After Open, the header names the page to go back to, and the list on the left keeps its place. Back restores the tab, the selected row, the scroll position, the previewed fix and the camera. The browser's Back does the same.
10. A change that can be undone happens at once and offers Undo, also after moving to another page. A change that cannot be undone asks first and says what is lost. The demo has none.
11. The header of a project counts its results, for example **1 Stop** and **1 to check**. Pressing the count opens the list of checks, worst first. A phone shows only the count of Stops when there is one.
12. **The person chooses the colour of each wire.** The plan only suggests one. While building Knob timer, the owner took the nearest wire of the right type. The plan and the agent then named wires by colours that were not on the desk.
    - A wire is named by its job and its two ends, for example “Button signal, A0 to a10”. No fixed text may name a wire by its colour. A test checks this. A text can add the colour from the record. The battery plug is the exception, because its red and black wires come with it.
    - A wire step has three pieces. Under the heading: which wire to take, by type and colour (**Pin to pin**, **Pin to socket**, **Short bent wire**). Biggest: where it goes, as **j19 → − line at the back**. Below, smaller and grey: why.
    - **The colour block is the button.** It shows the colour of the wire, with a small arrow. Pressing it opens ten named colours in the place of the reason, and pressing it again closes them. The block is flat colour without a border. On hover and press only its shade changes, and when the menu is open the arrow points up. A ring around it was tried, and the owner found it terrible. The owner proposed the block and likes the arrow. **Lesson:** a small request gets the plain version, without extra decoration. It replaced the words “Change colour”, which looked like a link to another page. The first version showed ten bright blocks at every wire. They were louder than the instruction, for a choice that a person makes now and then. The owner asked if that was good design, and it was not. **Lesson:** an optional choice never outshines the instruction. Look at a new screen at 1920 pixels too, because the owner uses a wide screen.
    - **The board hides what is inside it.** Nothing covers the chosen thing, except the board that it goes into. Before, the pin of the ground wire showed through the dimmed breadboard and seemed to end next to the + mark, although the wire was in the − line.
    - A red ground wire or a black power wire shows **Check first**, in the step and in Checks. It never stops the person. The owner chose a warning over a refusal.
    - Pinbin does not ask how many wires of each colour the person owns.
    - **For MCP:** the agent reads the chosen colour with each wire, and can set one or many (“I only have yellow and orange”). It names a wire by its ends first. The demo has no agent, so this part is not built.

**Trade-off.** Calm and fast, but plain. The models carry all the character, so a part without a model looks weaker.

**Owner's first reaction.** "I don't dislike this." The owner asked how it scales and how realistic 3D models fit. Realistic 3D models matter a lot to the owner.

**Large workshop, built after the owner said "Go".** The demo holds 398 fictional parts and 40 fictional projects.

- Parts and Projects are separate. Parts open by type or by drawer. Current projects come first. Finished ones sit behind one row.
- Search ranks whole words in names first, then models, then descriptions. It accepts forms such as "4k7" and "100uf". **Free only** narrows a list or a search.
- The list draws only the rows in view. A search or a redraw takes about 20 ms on this server. The first version took about 160 ms for each tap.

**3D models.** Built from code in millimetres, with three.js 0.160.1.

- The distance sensor, the Pico and the assembled Parking helper are detailed models. Resistors, 5 mm and 3 mm LEDs, electrolytic capacitors, chips with two rows of legs and the breadboard have typical shapes. Other parts show the flat drawing and say **None yet**.
- 3D uses the same pins, holes and wire list as the flat drawing. The test checks that each pin and wire end sits in its hole in both.
- A build step shows what is already placed, keeps the current parts clear and hides later parts.
- The Details row **3D model** says where the shape comes from. Small parts on the boards are estimates.
- If 3D cannot start, the flat drawing shows.

**Look up.** *Replaced on 23 December 2026 by [Find a resistor and Holes](#find-a-resistor-and-holes). This text is the plan of the first demo.* The owner asked about tools and a glossary, and invited a different approach. The rebuild’s core list had left both out by mistake. There is no toolbox and no separate glossary section. A beginner does not know which calculator or word to look for, so help starts from the part or the step and ends at a part that the owner has.

- **Read a part.** Resistor bands (four or five) and the number on a ceramic capacitor. Each answer names the matching part, its free count and its drawer. The page warns when bands are not a common value, or when they also make sense from the other end.
- **Choose a resistor for an LED.** One page is both the calculator and the explanation. The model lights by the calculated current. The list holds resistors from the workshop, each with its result.
- **Joined holes.** Touch a breadboard hole to see which holes it joins.
- **Words.** A tapped word opens its meaning in place and lights its parts on the real project. The demo has 11 words. The 81 entries of the old app are a source to check, not a list to copy.
- **Search** also accepts colours (“brown black orange”), a printed number (“104”) and words.
- Look up is the third tab, for browsing the same pages. Parts and words show them in the strip, Open goes there, and Back returns.

Dropped from the [five approved tools](#starter-tools): the general Ohm’s law calculator and the unit converter. The LED page shows the first one at work. Answers show the second unit where it helps. A voltage divider page can follow when a project needs a new one. To reverse, use the starter tool list.

LED voltages are typical values. The limits come from an LED sheet (20 mA) and the RP2040 datasheet (12 mA strongest pin setting). The colour code comes from a summary of IEC 60062, not from the standard itself.

**Costs and limits.** A new detailed model needs the maker's size drawing and hand work. Common shapes come from a value or a leg count. The 3D library adds 670 kB. Speed on the owner's phone is not measured.

**Descriptions: style approved by the owner, 22 December 2026** (“The way you write the description is good now”). The owner knows very little about electronics and found the first descriptions hard to understand. The texts passed the STE check, but they explained one unknown word with another. All texts in the demo are rewritten to these rules:

1. Say first what the thing does for the person. Then say what to do, and what happens if it goes wrong.
2. Do not explain a technical word with another one. Write “electricity” and “the way back”. Do not write “current” or “return path”. Keep a technical word only if it is printed on the part or the person must search for it, and make it tappable.
3. Use one comparison everywhere: water in a pipe. Voltage is the pressure, current is the amount that flows, and a resistor is a narrow piece.
4. Put numbers last, and say what each one means. “5.9 mA” alone says nothing. “It can take 20 mA, so it does not burn out” does.

A test refuses a list of technical words, long texts and long sentences. It cannot tell if a text is clear. The owner's reading is the real test. Agents write most texts in the finished app, so the MCP instructions must carry these rules with examples.

**3D models from photos (planned, not proven for a new part).** The owner expects this. An agent builds the model in code from the photos, the maker's drawing and measured sizes, and the owner compares it with a photo. A photo shows the look. It does not give the size, the hidden side or the pin functions, so those need a source or stay marked as unknown. First result: [First real projects](#first-real-projects).

**Phone view.** The demo can switch to phone size, because the owner reviews both on one computer. Every later demo needs the same switch. Sizes come from the page frame, not the window. The switch is not part of Pinbin.

### First real projects

**Status, 22 December 2026.** The owner approved the idea of the knob timer and asked for both Kadran V2 variants in the same demo. [Plan page](https://claude.ai/artifact/DtRXncYrR6bLd2iLFk3mnV), private. It uses the owner's real parts. The owner started to build the knob timer the same day. Neither plan is finished on hardware. The owner's first reaction: “looks very good”, with three notes. The holes were hard to see, the knob was the wrong one, and the 3D view had no Reset button. All three are changed. The Plain demo stays unchanged as the reference.

**Built, 22 December 2026.** The owner calls the knob timer done. The screen, the knob and the button work on the desk. The owner did not say if the sound was added. What went wrong, and what it teaches:

- **Dark screen.** The black wire from GND on the screen was in the + line. Both wires were then on +, so the beep test from + to − found nothing. A test for a short does not find a wire in the wrong line. The pin names are only on the back of the screen, which made the mistake easy.
- **Light but no letters.** The contrast screw was wrong. The step said so, but the owner did not find it there. The step now lists its results.
- **Knob and button dead, then slow.** With the brown wire out of A0, the knob worked. The button's line probably touched ground now and then. The program ignores the knob while the button is down, so one fault stopped both without a hint. Nobody has confirmed where it touched.
- **Program.** It now counts two signals for each click and reacts when the button goes down, not when it comes up. The owner reports that it is responsive. Nobody has confirmed the count of ten clicks.
- **For the finished app.** The owner got help faster from one measurement at a time than from the plan page. A plan needs a test for each part before the next one is added, not one test at the end.

**Knob timer.** An Arduino Uno copy, a 16 × 2 screen, a turning knob (EC11), an LED and a buzzer on a breadboard. The owner meant the EC11, not the 10 kΩ knob. The black EC11 that they have gave no click and no beep when pressed. Their parts list names a push switch only for the two blue ones, which are on their way. So the black knob only turns, and a 12 mm push button starts the timer. The program did not need a change. Its two rows of legs are 14.5 mm apart in the [Alps drawing](https://www.mikrocontroller.net/attachment/59589/ALPS-Drehencoder.pdf). Six breadboard holes are 15.24 mm, and the legs are short. Two beep tests check the knob and the button before any wiring. **Lesson:** two extra legs do not prove that a part has a button. Compare the part's name in the owner's list, and give a test that tells a bad fit from a missing function. No solder and no battery. The program compiles for the Uno and passes a simulated run on a computer. Sound comes last, after a first try without it.

**Kadran.** The parts and the connections come from the owner's guide. Since 23 December 2026, the [solder planner](#solder-planner) chooses the ways of the wires, the places of the small parts and four pins. Other changes:

- **Wire order.** All black wires first, then signals, then red. The guide mixes them.
- **Order of power.** First try with USB and no battery. The battery comes last.
- **Knob legs.** The guide puts the two rows 5 holes apart (12.7 mm). The drawing says 14.5 mm, so this plan uses 6 holes (15.24 mm). The guide itself is unchanged. The plan asks the owner to hold the knob against the board before soldering.

Kadran needs a knob that can be pressed, so it uses a blue one. A step tests its button before soldering.

**Pins compared with the makers' pages, 23 December 2026.** All of them match the plan. Sources: Seeed's Arduino pin file and wiki page for the XIAO, the Robolink page of the screen, the AHT20 manual V1.1 and the BMP280 datasheet 1.26. The sensor chips take 3.3 V (AHT20: 2.0 to 5.5 V, BMP280: 1.71 to 3.6 V). Still open, because only the owner's own copy can show it: the plug side of the battery, the pin order of the sensor board, the charging current, the current of the screen, and the rest positions of the blue knob.

**Kadran's program knows the knob and the air sensor.** It is on the local branch `knob-and-air` of the owner's electronics repository (commit `454e56d`, not pushed). A turn changes the face or moves through SETUP. A press works like the old button. A new face, Air, shows the time, temperature, humidity and pressure. Without the new parts, the clock works as before. It compiles for the XIAO with both screen lines, and its tests pass. Nobody has tried it on a real board. Two things to remember:

- The screen program normally takes pin D9. The sketch now starts the bus without it. Do not remove that line.
- The pins of the knob and the sensor are now fixed in `kadran.board.json`. A new plan must keep them, or the program must change too.

**The board stays 5 × 7 cm.** The owner asked for 4 × 6 cm and then followed the advice against it. On 4 × 6, the battery lies against the solder side, the XIAO is soldered in, and there is no room for a mistake. A small version can come after the 5 × 7 works. It needs a hard plastic sheet over the solder and posts of about 12 mm.

**New in the design, for the owner to judge**

- **Steps in groups, one action each.** **Done** marks a step and goes to the next one. **Not done** takes it back. The browser keeps the marks. The finished app needs them in the build record.
- **Variants** sit in the project header as two buttons. A change of variant shows what differs, on the picture and in the strip. If a step of the other variant is already done, the page says which wire to remove first.
- **Turn over.** The board turns to the side of the chosen thing. A button turns it by hand. Text always counts holes from the side that shows.
- **What goes where, at a glance: not solved.** The owner pushed a wire into a wrong hole and wants to see at once what goes where. A new view named **Holes** showed both ends from straight above. **The owner rejected it** and said that a change this large needs a question first. It is removed. A step shows the angled 3D view with rings again. Ask before trying another way.
- **Rings change colour with the place.** The owner did not want white rings. A ring is magenta on the white breadboard and light blue on dark places: the Arduino, the screen and the green board. No wire has these colours.
- **Every test says what each result means.** The owner heard nothing in the test from + to −, and thought that it had failed. Silence was the good result. A test now lists all its results in one order: no beep, one short beep, keeps beeping, on and off. Each one says **Good** in green, **Stop** in red, or what to do. The owner approved the list. Voltage steps and the first USB step do the same. The first step with the meter touches the two tips together, so that silence later means something. An automatic test refuses a meter step without results.
- **Look up headings name a thing.** The groups are Resistors (**Find by size**, **Find by colour**), Breadboard and Words. The owner found question headings such as “Which one do I need?” stupid. Plain words help a beginner. Talking down does not.
- **Find a resistor by its size.** The owner asked for it while picking resistors for the timer. Look up could only turn colours into a size. Now a size also gives its colours: 121 common sizes in a grid, the band names on the model, a switch for 4 or 5 bands, and a meter check. A step with a resistor and a resistor's page lead there. Search takes “220 ohm”, “4.7k” and “4k7”.
- **Counting on a board without names.** Dots follow the count from the known hole to the first leg, with the numbers next to them.
- **The view follows the step.** It goes to the chosen holes, wire or part, and keeps at least 50 mm in view. If the person moves it, it stays there, until the chosen thing would be outside the picture. **Reset** goes back to Pinbin's view. It is grey when there is nothing to reset. **Turn** and **Reset** are words, because the old icons looked alike. This replaces the corner button.
- **If something is wrong** sits under Checks. Each problem lights the parts to look at.
- **Hole words.** A board without printed names gets directions from a corner or from a part that is already in place. A test follows the directions back to the hole.

**3D models from photos: works for these two boards.** The Arduino and the screen were built in code from the owner's photos and published sizes. They look close to the photos. Fine positions are estimates. It took much hand work, and it does not prove that any agent can do it. The photos are not in the demo or in Git.

**Wire routes need a real planner (the owner said on 22 December 2026: “we will build it”, after the timer).** The owner asked twice for a fundamental fix, and will not check routes by hand. A bad route costs little on a breadboard and a lot after soldering.

- **What went wrong.** Agents chose the wires one by one. The test counted lines that cross, but it did not ask if a hole can still be reached. Kadran had such a test and the timer did not.
- **Done now.** [route.js](../pinbin/web/engine/route.js) knows the size of parts, wires and the black ends of jumper wires. It finds everything that lies on a hole that a wire or a leg needs, and flat wires that cross. A mistake shows **Stop** as the first check of the timer. It finds the mistake that the owner found, and no other one in the timer.
- **How it works.** Pinbin chooses the routes, not the agent. The agent gives the parts and what connects to what. Pinbin shows no wiring steps before a layout passes every rule.
- **Breadboard: built on 23 December 2026, not yet in the app.** The owner said to continue with the planner. [plan.js](../pinbin/web/engine/plan.js) measures any layout (`judge`) and searches for a good one (`search`). It chooses the places of the parts, the holes, the pins of the Arduino, both long lines, the order of the wires and how the loose boards lie on the desk. Run it with `node plan.mjs <project>`. [plan.test.mjs](design/demos/directions/plan.test.mjs) gives it each kind of mistake and follows every connection of the saved result with separate code.
- **Never allowed:** something over a hole that is needed, two connections that touch, a missing connection, parts that collide, flat wires that cross. **Avoided, most important first:** a high wire where the hand reaches a knob or a button from the front, a crossing, a wire over a hole that a later wire needs, a wire in front of the screen.
- **Result for Knob timer.** Crossings from 24 to 5, drawn the same way. The 5 are between the four wires of the screen, because of the order of its pins. No rule is broken. The plan on the desk has one high wire over a hole that a later wire needs (light signal over Arduino power), and one wire in front of the knob and the button. The longest wire does not get longer. The [saved plan](design/demos/directions/src/plan-timer.json) needs other pins, so five lines of the program change. The owner’s built timer keeps its plan.
- **What the pictures taught.** The first results had few crossings, but wires hung in front of the knob and then in front of the screen. Numbers alone did not show it. Look at each new kind of layout in 3D before you trust the score.
- **Still open for the breadboard.** Several searches with different seeds do not end equally well. Nobody has built a planned layout on a desk.

<a id="solder-planner"></a>
**The solder board has its own planner (approved and built on 23 December 2026, not in the app).** The owner said to start with Kadran's solder board. Before that, the drawings of the board and the parts were compared with the owner's photos. They match.

- **How it works.** [solder.js](../pinbin/web/engine/solder.js) knows no project. A [data file](../pinbin/projects/kadran.board.json) says which points there are, what connects to what, which parts may move and which pins may swap. `node solder.mjs kadran [seed] [steps] [milliseconds] [file]` writes the [plan](../pinbin/projects/kadran.plan.json). It tries many layouts with straight lines first. Then it gives each wire a real way with bends.
- **Never allowed:** a wire over any solder point that is not its own, a third wire on a point, a wire over the edge or a post, a missing or wrong connection. A mistake shows **Stop** as the first check. **Avoided:** crossings, length and bends.
- **A capacitor must be wired directly to the part that it helps.** The first results had few crossings, but the capacitor of the screen was 25 cm of wire away from the screen. There it does nothing. The data now names such pairs (`together`). A low number of crossings does not prove a good plan.
- **Result.** V2 has 10 crossings instead of 57, and the variant has 10 instead of 50. No rule is broken. No search reached zero, because the pins of the screen and the XIAO have different orders. The result depends on the seed and the time: from 10 to 20. The saved plan is seed 319 with 200 seconds.
- **Both variants share every wire but one.** RST goes to D0 in V2, and to 3.3 V in the variant. So the owner can change one into the other later.
- **Pins.** The pins of the screen, the button and the battery measurement stay as the desk test and the program use them. No program uses the pins for turning the knob and for the air sensor yet, so the planner chose among D2, D6, D7 and D9. The knob never gets D6, because the XIAO writes on it when it starts. A check on the page names the new pins.
- **Words.** The page makes the wires, their order, their names and the hole words from the plan. Each wire starts at a point that already has solder. Left and right swap when the board lies on its face.
- **Tests.** [solder.test.mjs](design/demos/directions/solder.test.mjs) measures every wire again with separate code, gives the check each kind of mistake, and plans a small board that is not Kadran.
- **Limits.** Nobody has soldered this plan. The big parts stay where the guide puts them. The part steps and the 3D scene of Kadran are still written by hand. The next solder project must move them into part records.

**One foundation for every project (approved and built on 23 December 2026, not in the app).** The owner asked if the planner works for any project or only for the timer. The honest answer was: the planner did, but its list, the texts and the 3D scene were written by hand. The owner approved this order: sizes and pins with the parts, then steps, texts and scene from the plan, then a new project with nothing prepared by hand. Kadran’s solder board comes after that.

- **A project is data only:** a [JSON file](../pinbin/projects/night.json) with the parts, what connects to what, the try-out steps and special help, plus a program and a layout. An agent sends this. It holds no place, hole, wire text or drawing.
- **A part record** ([fit.js](../pinbin/web/engine/fit.js)) holds its legs, size, how it may turn, how it goes in, its test, what each wire does, its own checks and help, and its electrical limits. Every project uses the same record.
- **The generator** ([make.js](../pinbin/web/engine/make.js)) makes the wires, hole words, safe step order, free test holes, checks, help and flat drawing. It puts the chosen pins in the program. What a pin must be able to do follows from the program. [parts3.js](../pinbin/web/engine/parts3.js) makes the 3D scene.
- **Checks that follow the electricity.** From plus and from each pin that gives power, Pinbin follows every way to minus. **Stop** for: an LED or transistor without a resistor, too much for a part or a pin, a switch from plus to minus, a leg without a wire, a pin that nothing holds at rest, the wrong voltage. A second check follows the holes and wires and finds a layout that does not match the project. A part without numbers gives **Check first**.
- **Proof 1, Knob timer.** It is now data plus the layout on the desk. Its wires, holes, pins, program and step names did not change. A few sentences did.
- **Proof 2, Night light.** A light sensor, a 10 kΩ resistor, a button and a yellow LED, all owned. The planner found a layout with no crossing and nine wires in about 30 seconds. The page needed no code for this project. It needed records and small drawings for the new parts. The program runs with a pretend room, sensor and button. The owner built it on 23 December 2026, and it works. This is the first planned layout on a real desk.
- **What Night light taught.** The owner followed every step, and the light stayed off. The cause was a broken LED. The guide tests the sensor and the button, but not the LED, and its last step sent the owner to the sensor. The text now says to press the button and to try another LED. **Approved and built:** a light test for every LED. Pinbin adds two blinks to the start of the program, for each LED that a pin lights through a resistor, and a step after “Send the program” that says what each result means. It does not guess for an LED behind a transistor. **Also approved:** the steps were clear, so Kadran’s solder board is next. Open: the program starts with a guessed number for “dark”. In a simulation, it fails when enough light gets past the hand. A press of the button replaces it.
- **The long lines were wrong.** The board model mirrored them. On the owner’s boards, both sides have the same order: with a in front and 1 on the left, − is behind + on both sides. A shop photo and a photo of the owner’s big board show it. Both projects still have the right connections, because every wire names a line by its sign. Night light keeps the holes that the owner used. The step “Turn the breadboard” now says to follow the signs on the real board if they differ. The lesson: never draw a common part from memory, and compare it with a photo first.
- **Parts in use (asked for and built on 23 December 2026).** A built project keeps its parts, and `DESK` in the part data lists builds that are not a project. A project that needs more than is free says so next to Start, in Parts and in Checks. Pinbin says nothing when the number that the owner has is not exact or when parts are ordered. The owner took Knob timer apart, so its parts are free again.
- **Proof 3, only in the tests.** Two buttons, two LEDs and a part with only a size. It found a real gap: the planner expected every project to use the + line. A part without a drawing appears as a plain block of its true size.
- **Limits.** One Arduino Uno, one half-size breadboard, 5 V, and two stages (such as “Add the sound”). It does not add up the power of a whole project. The part steps and the 3D scene of Kadran are still written by hand. The dictionary examples still belong to Knob timer.

**Open questions.** What shows at a glance where a wire goes? Is a view that moves by itself helpful or annoying? Do both plans read well with busy hands? Should Done marks sync between devices?

**Dropped on 23 December 2026: use another part instead.** The agent already knows what the owner has, and one sentence to it does more than a stored suggestion could. The same question goes for each new feature: is it better than asking the agent?

### Settings and Bench

Bench is the only layout. The owner chose it on 24 December 2026 and asked for a second round, which is described here. The live Pinbin still runs the first round, the image `pinbin:once`.

- **A large screen:** the list on the left never goes away and never changes by itself. The details stand in a window that floats over the picture, with the same space on each side. The picture stands in the middle of the free space beside it. The button Details, above the window, puts it away. The next choice brings it back.
- **A phone:** a page takes the place of the list. An arrow before its name goes back.
- **The buttons of the picture:** they stand in one row above it, and nothing lies on the picture. Closer, farther and Reset are one group, next to the kinds of picture. On a phone the group is at the right. The sides have a row of their own below. `room()` is the space that the details cover.
- **Each 3D model keeps its view** when the person opens something else and comes back. Reset is active whenever the view is not the first one.
- **What is chosen is bold, and nothing moves.** Buttons have space for the bold letters from the start (`data-bold`). Rows get thicker letters of the same width.
- **Search** is a button beside Settings. It opens a field over the whole bar, at once and without an animation. Nothing else moves. The field never lies behind a name or an arrow, so a press on those cannot open it. ×, Escape or going away with nothing typed closes it. The key `/` opens it.
- **To Buy** is the name of the shopping list. The records still call it `buy`.
- **Settings** has the colours. The choice is for one device only (`pinbin/web/prefs.js`).
- **The page appears in one piece.** The bar is part of `index.html`, and nothing shows before everything has its place. While the 3D models load, the picture stays empty. A flat drawing comes first only when the person chose Flat, or when the browser cannot show 3D.
- **A ring shows only for the keyboard.** After a press or after Back, nothing looks chosen unless it is open.

**Addresses.** Each page has an address with its name: `/parts/arduino-uno-copy`, `/projects/night-light`, `/drafts/…`, `/to-buy/…`.

- The server makes the address from the name and keeps it in the table `addresses`. The id of a record never changes, and the page uses the id inside.
- After a new name, the old address still leads to the record. An address that nothing uses any more is free again.
- Two records with the same name get `-2`, `-3` and so on.
- **The same part again** is a bigger count. **A part with the same name and something important that is different** is a record of its own, and `model` says the difference. Pinbin refuses two parts with the same name and the same `model`. The model stands below the name only when two parts share a name.
- Links such as `/#part-uno` still work.

**Columns, the first layout, is archived.** The git tag `columns` is the last version with both layouts, and the image `pinbin:columns` runs it with the same records. To bring it back, take `bench()`, `arrange()`, `records.css` and the choice in Settings from that tag.

**The first try of Bench had bad faults, and the owner found them.** The details replaced the list on a large screen, and the list came back in the wrong place. Every screen had been tested alone, and no way between two screens. So these rules apply:

1. **Back goes to the last place, as the person left it:** the same list, search, scroll position, open row and step. The Back of the browser, the arrow, All steps and Escape all use the same way (`moved()`, `settle()` and `goBack()` in `page.js`).
2. **A step is a place.** Back leaves the step, not the project. Done and the arrows between steps add no place.
3. **No press on Back does nothing,** and the arrow on the screen never adds a page.
4. **A row stays under the finger** when it opens or closes, also when another row closes above it. Pinbin scrolls only when the explanation would be off the screen. It never pulls a person back who scrolled away.
5. On a phone, the picture stays at the top only for something that is in it: a pin, a wire, a part, a hole or a step.
6. **Test the way, not only the screen.** `tests/new/ways.mjs` goes through Pinbin as a person does, on three sizes. It also presses anything in any order and then goes back to the start. It loads pages and looks at every picture that the browser draws. Add each new page to it.

- Rows that open have an arrow, fields have a border, each pin says what it does on a large picture, and the rings in the picture have the same colours in the words. Done stays at the bottom of a phone screen. A message always comes at the bottom.
- Remove from the list, Delete a draft and I took it apart ask in a window first.

### Feedback on the pages (24 December 2026)

The owner said on 23 December 2026 that Pinbin performs well on the phone, but has “serious design issues” there: the model’s buttons were cut off in Safari, a warning stood under the picture in place of the description, a message with Undo stood at the top and went away too soon, there were gaps, and the steps list was much too small to scroll.

**Two trials of new pages were rejected** (branch `calm-pages`, artifact [Pinbin, new pages](https://claude.ai/artifact/LBC5CCg6TErxPBnzPSH3C2)). The owner hates the second one and does not want it repaired. Each comment was fixed on its own, without one idea for the whole. The result had panels that floated at fixed widths, empty space under the picture, uneven gaps, and a label inside a button (“4 to check”).

**What the owner said still counts:**

- The controls of the model do not belong at the bottom.
- Models are too big on the desktop and too small on the phone.
- Rows do not show that they open, and fields do not look like fields.
- The search is tiny, and the pages feel claustrophobic.
- Messages stand at one place only. Short messages with Undo are fine.
- “Taken apart” gets no special handling.

**Then came [three ideas](https://claude.ai/artifact/E6o4Re6hoZXSUyCF2iUdLs).** The owner dropped Wall and Page. Picture became [Bench](#settings-and-bench). The source is in `/home/debian/.local/share/pinbin-next/ideas/`.

### Ideas of the owner, not yet specified

- Backups as a part of Settings.
- A read-only link to one project for a person without access, and read-only access to all of Pinbin.
- A sign-in with passkeys in place of Cloudflare Access. It comes before sharing. It also needs a new sign-in for agents, because `/mcp` uses Cloudflare today, and a way back in when a passkey is lost.
- Pinbin as an app on the phone (manifest and icons).
- More ideas about design.

**Still open:** the owner has not said how the speed work feels on the phone. The agent’s proposal to test Pinbin with five ordinary project requests has no answer. Models for the parts on the owner’s photo list come later: not urgent, do not chase. The knob timer and Night light work on the real desk. Kadran waits for parts, and nobody has soldered it or run its new program yet. The owner cannot build until about 30 December 2026. The [plan page](https://claude.ai/artifact/DtRXncYrR6bLd2iLFk3mnV) holds both Kadran variants.

### Rejected visual directions (22 December 2026)

**Owner's reaction, 22 December 2026: all three are "spectacularly bad".** The owner's reason: too much skeuomorphism. Do not refine them. None is approved. Each shows the same fictional records: finding a part, the HC-SR04 and Raspberry Pi Pico in detail, and the Parking helper plan with a Stop.

| Direction | Idea | Main trade-off |
| --- | --- | --- |
| [Cabinet](https://claude.ai/artifact/XVZ89eNVgEL5Qw5Qk5EYG4) | Pinbin is the drawer cabinet. Each part has a place, and a project lights up the drawers it needs | It works only if the real storage matches the screen |
| [Mat](https://claude.ai/artifact/JVAUmSg9GsCrNNobEqVz4F) | Everything lies on one mat at one scale. Navigation is zoom | Weak for long lists and text. A canvas costs the most to build and to make accessible |
| [Index](https://claude.ai/artifact/WCGL1iwaF84CRfSJvP1Fbk) | One alphabetical book of parts, projects and words | It reads well and grows well, but feels least like a workshop |

**Agent's review after the reaction.** The recommendation for Cabinet is withdrawn. Each direction puts a costume (steel cabinet, repair mat, phone book) on the same content. The metaphor takes space and attention from the task.

**Source.** [directions](design/demos/directions/). The build makes Plain and the plan page (`workshop.html`). [load.mjs](design/demos/directions/load.mjs) lists its files and projects. `workshop.test.mjs` checks every project, `plan.test.mjs` checks the planner, the generator and the electrical checks, and `run_timer.sh` and `run_night.sh` run the programs on a computer. Cabinet, Mat and Index stay as they were when the owner rejected them. Edit `src/`, then run `node build.mjs` and `node --test`. The tests check wire ends, pin positions, step order, search and the 3D models. Only Plain and the plan page use the 3D files. The Pico pins, the Pico input limit and the HC-SR04 values come from the maker documents linked in the demos. Sizes of other parts are estimates. In the demos you can edit the count, and in Plain also the drawer and a note.

### Decision log

The complete earlier plan is in commit `30a8600`. To reverse a decision, use the linked section again and record the reversal here.

| Date | Earlier decision | Now | Why | To reverse |
| --- | --- | --- | --- | --- |
| 2026-12-22 | The owner approves each design and batch | The agent leads. The owner chooses the visual direction. Pushes, deployment, spending and live records still need permission | Owner's request | Restore the working rules from `30a8600` |
| 2026-12-22 | [Folio](#folio-identity-approved) is the approved identity | [Plain](#plain-approved-22-december-2026), chosen by the owner | Folio never fully clicked with the owner | Use the [Folio UI Kit](#shared-folio-ui-kit-approved) |
| 2026-12-22 | [All changes go through the agent](#mcp-first-workflow-approved) | Three direct edits allowed | A small correction should not need a conversation | Remove the direct edits |
| 2026-12-22 | [Twelve mandatory safety groups](#mandatory-safety-checks) block readiness | A few strong checks with three plain results | Constant blocks teach people to ignore them. Pinbin cannot stop an agent from giving spoken instructions | Use the rule catalogue as the scope |
| 2026-12-22 | [The full v1 specification](#pinbin-mcp-contract-v1) and [database](#database-design) come first | Reference only. Start with a small core | The design is much larger than the workshop and has not been tested in use | Build from the saved schemas |
| 2026-12-22 | [Eight milestones](#implementation-roadmap), starting with a fictional part | One small real project first | It tests the main idea, not only the plumbing | Follow the earlier roadmap |
| 2026-12-22 | [Five separate starter tools](#starter-tools) in a Library | Help that starts from a part or a step ([Look up](#plain-approved-22-december-2026)) | A beginner does not know which tool or word to look for | Build the starter tool list |
| 2026-12-22 | Kadran's guide mixes black, signal and red wires | Black, then signals, then red | It follows Pinbin's safety order, and every solder point stays free | Use the order in the Kadran guide |
| 2026-12-23 | Kadran’s wires come straight from the owner’s guide | The solder planner chooses their ways, the places of the small parts, and the pins for turning the knob and for the air sensor | 57 crossings became 10, and no wire covers a solder point | Commit `6d0657b` has the wires of the guide |
| 2026-12-23 | Next step after the breadboard planner: Kadran’s solder board | First one foundation for every project, proven with a project that nobody prepared by hand | The timer’s list, texts and scene were made for one project | Commit `ccfb5fd` has the hand-written timer |
| 2026-12-23 | Kadran on a 4 × 6 cm board, as the owner asked | It stays on 5 × 7 cm | The battery would lie against the solder side. The owner agreed | Plan a 4 × 6 board after the 5 × 7 works |
| 2026-12-23 | A database with dozens of tables and a long MCP contract, planned before any code | Four tables, and one function that makes every change | The plan was far larger than one workshop needs. The rules that protect the records stay | The old design is still in this file |
| 2026-12-23 | The MCP contract with about 60 tools | Five tools, and Pinbin makes the layout, steps and checks itself | An agent reads five tools and four short guides faster, and it cannot save a plan that the checks refuse | Commit `b368bdd` has the state before |
| 2026-12-23 | The old Pinbin runs until the owner decides to switch | Stage 1 replaced it at the same address | The owner said the live site needs no special protection, and left the choice to the agent | Start `compose.old.yaml` on the server |
| 2026-12-22 | Knob timer uses a 10 kΩ knob and a separate button | The EC11 turning knob with its own button | The owner meant the EC11, and it is one part less | Commit `cff1f15` |
| 2026-12-22 | The EC11 knob's own button starts the timer | A separate 12 mm push button starts it | The black knob gave no click and no beep. The blue ones with a button have not arrived | Move the two button wires to a4 and a6, with a blue knob |
| 2026-12-22 | The view stays still when the step changes. A corner button zooms to the selection | The view goes to the step by itself, unless the person moved it. **Reset** goes back | The holes were too small to see. The owner asked for a reset although the corner button was there, so its icon was not clear. This is an exception to “keep the current view in place”, for the owner to judge | Commit `cff1f15` |
| 2026-12-22 | A step opens in **Holes**, two pictures from straight above | Removed. The angled 3D view is back, with coloured rings | The owner rejected it, and had not been asked | Commit `d4b0f79` |
| 2026-12-22 | The interface shows only **Stop** and **Check first** in colour | A test result also shows **Good** in green | The owner’s request | Remove the colour of `.s.good` |
| 2026-12-22 | A beep test says only what a beep means | Every result has its meaning | The owner read a good result as a failure | Commit `2dad231` |
| 2026-12-22 | Look up groups help under questions | Headings name a thing | The owner found the questions stupid | Commit `2dad231` |
| 2026-12-22 | The middle result is called **Check this** | **Check first**, counted as “to check” | The owner found the wording weak. The new one says when to do it: before connecting or adding power | Change the label back |
| 2026-12-22 | Plain has no colour, and one black and white swap marks tabs, rows and buttons | Blue, green, yellow and red with one meaning each, and three different styles for tabs, rows and buttons ([rules 3 and 4](#plain-approved-22-december-2026)) | The owner found too little colour and hierarchy: “It’s bad design guidelines” | Commit `b6d21e4` |
| 2026-12-22 | Reset returns to the close view of the chosen part | Reset shows everything again. A separate **Back to …** button does the old job | The owner expected a real reset, and wants to keep the old use too | Commit `b6d21e4` |
| 2026-12-22 | Flat shows the top only | Flat shows six sides | The owner asked why the back and the sides were missing | Commit `b6d21e4` |
| 2026-12-22 | The plan fixes the colour of each wire. Step groups are called Black, Colour and Red wires | The person sets the colour. The groups are Ground, Signal and Power wires ([rule 12](#plain-approved-22-december-2026)) | The owner used other colours, and talking about wires by colour caused a mixup | Commit `f629cb9` |
| 2026-12-23 | A model needs exact pins, and the rest may be typical | Everything visible is accurate and well made, and is compared with photos from every side before the commit ([rule](#how-a-model-is-made)) | The owner rejected a generic XIAO. A model is made once and kept, so the work is worth it | Use the older models in commit `216de6d` |
| 2026-12-23 | An agent’s change is either a trial in the chat or saved | It can also be a draft, which the owner sees in Pinbin and keeps or deletes | A plan is hard to judge from chat text. Approved by the owner | Remove `draft` from the `change` tool, and the **Drafts** group |
| 2026-12-23 | “Use another part instead” comes before Look up | Dropped | The owner asked what it does better than telling the agent. Almost nothing | Build it from the description in commit `8be8ebf` |
| 2026-12-23 | Look up is the third tab, with pages for words | [Find a resistor and Holes](#find-a-resistor-and-holes), and no tab | Only these two are faster than asking the agent. The owner approved a picture of both | Build the Look up tab from the demo |
| 2026-12-24 | One layout for everybody | Two layouts, chosen in Settings: Columns (default) and Bench | The owner wants to see the idea in use before a choice | Remove `bench.js`, `bench.css` and the choice in Settings |
| 2026-12-24 | Columns is the default, and in Bench the details replace the list | Bench is the default. The list stays, and the details stand in a window over the picture | Owner’s request after the first try: the navigation was bad | Change the order in `PREFS`. The earlier Bench is commit `89712ea` |
| 2026-12-24 | Two layouts, chosen in Settings | Bench only. Columns is archived | Owner's request. Two layouts cost double work | Tag `columns`, see [Settings and Bench](#settings-and-bench) |
| 2026-12-24 | The search field stands in the bar and shares its place with the name on a phone | A button opens the field over the whole bar | The owner opened it by accident with the arrow back | Put the field back into the bar |
| 2026-12-24 | Addresses such as `#part-uno` | Addresses with names, such as `/parts/arduino-uno-copy` | Owner's request | Tag `columns`. The table `addresses` can stay |
| 2026-12-24 | Shopping | To Buy | Owner's request | Change `LISTS` and the texts |
| 2026-12-24 | Remove and Delete ask inside the page, and taking a build apart does not ask | A window asks first, everywhere | Owner’s request: anything that takes work away asks first, always in the same way | The earlier texts are in `readProject()` and `read()` before this change |

## MCP-first workflow (approved)

The owner decides. The chosen agent uses the Model Context Protocol (MCP) to change workshop records. Pinbin stores records, enforces the review process and presents results. This is the target for the rebuild. The current server and earlier demos cover only part of it.

- Keep search, filters, sorting, model and pin inspection, diagrams, evidence, guide navigation, calculators, learning tools and local display preferences interactive. Browsing works without an agent. Record changes wait until an agent is available.
- Use the agent for all additions, edits, deletions, purchases, receipts, allocations, observations, test results, build progress, model decisions, shared settings and recovery. No manual editing fallback. Opening a guide step never records completion.
- Design the MCP operations before implementing each workspace. Give a new agent the relevant history, sources, open questions and current record versions without relying on chat history. Test the same tasks with different agents, including batch purchases, retries, conflicting changes and recovery.
- For repeat purchases, match the exact part version before reusing saved specifications and 2D and 3D models. Keep purchase records, quantities and tests of individual copies separate. Keep uncertain matches separate.

### How verification works

1. Pinbin identifies affected parts, connections, projects and checks when a change is proposed. Return those dependencies and the supporting records to the agent. When a change takes effect, mark affected earlier results **Needs rechecking**. Keep the old evidence.
2. The agent reviews compatibility, sources and safety. It submits findings, evidence and unresolved concerns for each affected check. Identify the source, version, physical copy and test conditions where relevant. Keep assumptions, owner reports and physical tests distinct.
3. Pinbin validates the submission against the current revision. Require coverage of all affected items before recording that a review took place. Keep independent safeguards for critical errors that can be detected reliably from structured data. Preserve existing safety checks. Leave open-ended engineering analysis to the agent.
4. **Pending** means evidence is missing. **Failed** records a violation or unsuccessful test. **Passed** requires supporting evidence for the specific check. **Needs rechecking** applies when the evidence may no longer apply. Preserve conflicting results and keep them unresolved. A completed review can still have open issues. Never infer build readiness from an agent assertion, an owner confirmation or a completed review.

This reduces manual entry and avoids duplicating complex engineering analysis. It requires dependable MCP tools and ongoing tests. A capable agent can still be wrong. Pinbin cannot inspect the physical build or guarantee safety.

#### Automatic current checks

**Approved scope · 2026-12-20.** Pinbin must automatically check every source that can supply current. Apply the same rule to every plan and reported build, including direct connections with no controller. A correct voltage alone cannot establish that the supply is sufficient. Keep the separate voltage and short circuit checks.

1. Trace each load back to every possible source using the recorded connections. Check each output, shared upstream limit and intermediate device with a current limit. Include adapters, USB ports, power banks, batteries, solar supplies, controller outputs, regulators and converters. Use the same rule for new source types. An unknown source or path requires a visible check.
2. Use the exact part version, output contact, power mode and operating conditions. Compare current in the same units. Keep continuous limits separate from peaks and their allowed durations. Use the applicable USB power agreement, battery discharge limit and available solar output under the stated conditions. Never substitute a generic USB limit, stored battery capacity or typical consumption for a required rating.
3. Add loads that can run together, including the board itself where applicable. Count each physical load once per shared path, even if several wires reach it. Check separate supplies and alternative modes separately. Check common limits across ports. Never add parallel source ratings without verified sharing and protection. Check startup, charging, fallback and firmware settings that can change demand.
4. Check both sides of each converter. Use supported input demand or derive it from the documented conversion behavior and losses. For a switching converter with efficiency covering all losses, input current equals output power divided by input voltage and efficiency. Use the relevant worst operating point. Check converter output limits independently. Leave unsupported conversions pending.
5. **Failed** means a supported demand exceeds an applicable limit. Keep a known overload visible even if other loads are unknown. **Pending** means the evidence cannot establish adequacy or a violation. Identify missing ratings, conflicting data, unverified assumptions and untraced paths. Never count unknown demand as zero. **Passed** requires evidence covering that path and mode. Retain existing near-limit warnings. Any missing, failed, pending or stale mandatory check blocks readiness and affected instructions.

Use the existing typed properties, evidence links and check inputs. Pinbin calculates the result independently of the agent. Show the source, path, mode, contributors, demand, limit and missing evidence in Checks and the MCP verification result. Keep calculated and measured values distinct. Recheck affected paths when a part, quantity, connection, source, operating condition, firmware limit or supporting record changes. Preserve prior results. No new MCP operation.

**Acceptance.** Run the [offline cases](design/mcp-v1/current.test.cjs) against the service when implemented. Also test real connection tracing, shared returns, duplicate wires, partial reports, conflicting evidence, peak duration, changes to firmware and recovery after a source replacement. The offline arithmetic and message checks cannot establish live enforcement. Engineering references include [TI on converter input and output limits](https://www.ti.com/lit/an/slva372d/slva372d.pdf) and [Analog Devices on load sharing](https://www.analog.com/en/resources/technical-articles/hot-swap-controller-enables-standard-power-supplies-to-share-load.html).

#### Safety data and action decisions

**2026-12-21 · Rebuild specification only.** This extends the [MCP format](design/mcp-v1/contract.schema.json) and field dictionary. Keep the eight operations. Older clients must refresh discovery before interpreting the new response. A missing decision gives no permission.

##### Electrical facts

Use one `claims.fields.electrical` object per fact. Keep the exact subject revision, statement, basis and evidence links. Ordinary claims still work without this field. Text alone cannot satisfy an automatic check. Store original units, conditions and citations with the evidence. Validate conversions, contact keys, part version, range order, physical bounds and evidence before use. Reject malformed structured data. Save incomplete reports separately and open a pending check. Never discard contrary evidence.

| Kind | Meaning |
| --- | --- |
| `rating` | On a part version or measured copy, name the contacts, role, mode and conditions. Give both range ends. Use mV for supply, input and logic levels, mA for demand, mA or mW for limits, mW for loss, percent for efficiency, degC for temperature and ohm for resistance. A peak needs a positive duration in ms. A continuous rating has no duration. A group identifies one combined limit across its listed contacts. |
| `path` | Name both contacts on the same version. Both must appear in contacts. Give the function and state for the mode. Closed connects both ways. Forward allows only the stated direction. Open does not conduct. Unknown cannot prove isolation. A converter needs separate input and output checks. A protection label alone cannot prove protection. |
| `connection` | On a plan or build revision, bind one line and instance to an exact physical source copy revision, its port and shared group. Contacts belong to the named line. Verify the match to the source contact map and wiring. Repeat for each applicable limit. A connection claim cannot replace a wire or a return. |

Compare the full supported ranges for every applicable state. Use the largest supported demand and the guaranteed available limit under matching conditions. Check peak duration, repetition and recovery separately. Missing duration coverage, unsupported roles, unclear conditions and unknown paths stay pending. Do not extrapolate. Keep the automatic current rules for known failures even if other data is missing.

##### Shared supplies across projects

A physical source has one permanent copy ID, even when it stays outside all builds. Reference it without moving stock or fitting it twice. Index connection claims by that ID, port and group across the workshop. Resolve revisions against the current copy. A different revision is not another adapter. Two identical adapters with different copy IDs remain separate. Allow a hypothetical plan to use design ratings, but require a resolved physical setup before use.

For each proposed action, include the target setup and every other load that could run with it, including external loads. Do not add unrelated draft alternatives. Trace supply and return separately. Check each port and all upstream limits. Count a physical load once per shared path. Exclude concurrent use only with verified evidence of mutual exclusion. A label, a booking or an owner's intention is insufficient. Missing identity, uncertain sharing, incomplete external load information or restricted dependencies block affected clearance. Preserve known overloads.

Compute from one consistent workshop snapshot. Track membership changes as well as existing inputs. Adding, disconnecting, replacing or changing a load must invalidate affected decisions across projects, including decisions made before that load existed. Recheck before guidance. Serialize competing changes to the same supply and reject stale decisions. Hide private details without dropping their effect. Pinbin cannot detect an unreported physical change.

##### Action decisions

Every fresh checks response includes `readiness.actions`. Each entry names one action, exact scope revision, mode, allowed flag and blockers. The scope identifies a reviewed setup or step on the subject, including the sample, wiring, program, environment, applicable limits and prerequisites. Use a separate reviewed test document revision for a first test. Include the required monitoring and stop conditions. Link the scope and all dependencies to the relevant checks. An export also needs permission for each included action. Never accept a client-supplied decision.

Return one result per action, scope and mode. Allowed entries have no blockers. Withheld entries have at least one reason. Omit inaccessible scopes. An absent, duplicate, contradictory, stale or mismatched entry cannot permit the action. An empty list grants nothing. Keep safe reporting available independently. Recompute the same full decision on every page. Never combine pages from different snapshots. If the result cannot be delivered safely, withhold clearance. Overall `ready` retains its existing meaning. See the [example](design/mcp-v1/examples.json) where a first test is allowed and normal use is blocked.

##### Automated safety acceptance

The [offline tests](design/mcp-v1/safety.test.cjs) run through the standard test suite. Each of the 36 rule cases has fictional inputs separate from its expected result. The four action cases compare permissions and overall readiness. Extra cases trace switched wiring and returns across two builds. Run `node --test docs/design/mcp-v1/*.test.cjs` for the additional current and contract checks with Ajv 8, Playwright and Chromium.

These are simplified reference calculations. They cannot establish that the service enforces the rules. Before release, replay the same cases through real writes, reads, restore, instructions and exports. Also test concurrent writes, newly added external loads, restricted projects, verified exclusive use, missing modes, conflicting measurements and stale scope revisions. Require the exact rule, action, scope and reason. A generic refusal cannot substitute for detecting the intended fault.

#### Workshop safety audit

**20 December 2026 · Findings for review.** Scope is the whole workshop. The findings below describe the existing code at `d62f207`. The rebuild has no running service. These are audit results and recommendations, not new approvals.

**Main finding.** The wiring audit, program checker and build guide can disagree about the same circuit. The [approved readiness rule](#current-readiness) already requires a fresh decision for the exact revision. That rule cannot catch a hazard if Pinbin never determines that the check applies. The [current checks](#automatic-current-checks) address supply capacity. They do not establish protection, correct polarity, safe temperatures or safe program behavior.

**Method.** Compared server rules, the agent interface, part data, program analysis, browser rules, guide, export and rebuild requirements. Ran 19 fictional circuit cases through the Python wiring audit and JavaScript guide and Markdown export functions. Used controlled source records to separate wiring failures from unrelated missing evidence. Repeated six cases through the existing MCP interface in a temporary workshop and read them back. No live records, devices or electrical measurements. A missing stop below means the guide generated the next steps. It does not imply anyone followed them.

##### Highest priority findings

| Reproduced condition | Result | Proposed acceptance test |
|---|---|---|
| An unprotected lithium battery powered a load. An unused charger marked protected was then added to the parts list. No wire changed. | The protection error disappeared in both the [agent audit](../../app/mcp.py#L2026) and [browser checks](../../app/static/js/rules.js#L628). The guide and export lost their stop. After MCP save and readback the status changed from issues found to unverified. Other warnings remained. | The disconnected charger must have no effect. Trace the actual charge and discharge paths through each protection device, including returns. Test missing, bypassed and correctly wired protection separately. |
| A program changed a button pin from input to output. | The [program checker](../../app/project_code.py#L534) reported danger. The wiring result stayed OK. The [build progress check](../../app/static/js/views/project-build.js#L177) retained both confirmations after this program change. Changing a pin cleared both. The [guide](../../app/static/js/build-guide.js#L692) and [export](../../app/static/js/build-export.js#L146) still provided upload steps. | The same unresolved danger must block dependent power and upload instructions in every view, agent response and new export. Changing the program must invalidate earlier clearance. |
| A relay was tagged as connected to wall power. The safety topic was missing, then supplied as an OK label with no evidence. | The agent audit changed from unverified to OK. A [wall power warning](../../app/static/js/build-guide.js#L432) remained in the guide, but neither version stopped the power step. A separate relay test produced an agent warning about a coil driven directly by a pin, with no guide stop. | A topic label proves no safety condition. Separate sealed adapter use from exposed wall wiring. Withhold hazardous instructions. Require evidence for each affected device and output stage. |
| A switch linked the board supply to ground when closed. A direct short was the control case. | The [circuit checker](../../app/circuit.py#L25) caught the direct short. It did not report the switched short. The guide stopped for other missing data in this case. | Evaluate reachable switch, button and relay states for every supply. An unknown contact map stays pending. A confirmed short in any reachable state fails that state. |
| Parts carried both heat and high-current warnings. | The [guide](../../app/static/js/build-guide.js#L440) advises against touching a hot part but also suggests testing heat by touch. Its [battery warning](../../app/static/js/build-guide.js#L415) suggests moving a damaged battery without distinguishing smoke or fire. This wording was found by inspection. | Remove touch tests. Separate routine inspection from emergencies. Exclude handling instructions where evacuation is necessary. Review warning text as well as the rule that selects it. See [Fire and Rescue NSW](https://www.fire.nsw.gov.au/fire-safety/home-fire-safety/battery-and-charging-safety/what-should-i-do-if-my-battery-is-smoking-or-on-fire). |

##### Other reproduced gaps

- **Signals and multiple controllers.** A fictional 5 V output exceeded a 3.6 V input limit. The [browser](../../app/static/js/rules.js#L252) identified it on the first controller only. Both versions stopped for the two-board setup. The agent wiring audit missed both voltage violations. A single controller sending 3.3 V into a 1.8 V peripheral input produced no stop. Check all receivers on each path, in both directions. The [code checker](../../app/project_code.py#L24) also chooses one controller.
- **Pin current and polarity.** The wiring audit returned OK for a bare LED directly on a signal pin, for a fictional 700 mA load on that pin, and for reversed LED connections. The guide did not stop. Distinguish bare components from modules with integrated protection. Check the actual current limiter, pin and group limits, and the orientation of polarized components. See [Arduino’s external LED example](https://docs.arduino.cc/built-in-examples/basics/Blink).
- **Evidence and settings.** A matched number requiring review left the agent audit unverified. The guide listed the review but allowed upload steps. Turning off the boot-pin display preference removed that warning from the [guide’s input](../../app/static/js/rules.js#L709). Neither setting blocked the test case. A display preference must never change mandatory checks.
- **Lost hazard data.** Saving a misspelled hazard through MCP returned a warning, but [normalization](../../app/part_facts.py#L54) stored an empty list. That has the same meaning as a confirmed absence of special hazards. Reject the invalid entry or preserve the uncertainty through future reads.

##### Further coverage needed

These are gaps in the documented automatic coverage found by inspection. They are not claims of a reproduced false pass.

| Area | What Pinbin can check from records | What still needs review or a physical test |
|---|---|---|
| Charging | Match battery chemistry, cell count, charge voltage, current, permitted temperature and protection to each actual charger. Block charging of non-rechargeable cells. The old code asks for review of multiple pairs. | Actual charger settings, cell condition and temperature. See [TI charger specifications](https://www.ti.com/product/BQ25170). |
| Signals and startup | Check conflicting active outputs, required input bias, shared pull-up voltages, boot states and signals reaching unpowered devices. | Program timing, resets, loss of a sensor or connection and unexpected movement. See [TI bus guidance](https://www.ti.com/lit/an/sbaa565/sbaa565.pdf). |
| Heat and switching | Compare calculated component losses with ratings under the stated conditions. Check wire, connector, fuse and switch limits. Require a suitable path for energy released by coils. | Actual cooling, contact heating, motor stall and switching spikes. See [TI thermal data](https://www.ti.com/lit/ds/slvsaw6j/slvsaw6j.pdf) and [Analog Devices on coil voltage spikes](https://www.analog.com/en/resources/glossary/inductive_kickback.html). |
| Construction and use | Keep the approved independent checks for connection groups, fit, power order and stale evidence. Identify when a proposed physical test itself requires power. | Inspect the actual assembly, insulation, solder joints, battery clearance, moving parts, liquids and heat exposure. A successful drawing or simulation cannot clear these checks. |

**What worked.** The direct short and missing supply controls blocked the guide. The browser correctly stopped the first controller’s signal overvoltage case. The code checker detected the button fault. Existing tests also cover battery voltage through switches, separate charger returns, source freshness and incomplete current data. Preserve these protections.

**Recommended order.** First, unify the safety decision for instructions, uploads and exports. Fix unsafe wording and require protection to be in the actual circuit. Next, check every reachable switch state, signal direction and controller. Then expand the checks below the component level, including thermal limits and startup behavior.

The [mandatory safety checks](#mandatory-safety-checks) translate these findings into approved requirements.

#### Mandatory safety checks

**Workshop-wide definition · 2026-12-20 · Approved.** Applies to all parts, plans, reported builds and changes, even without a guide, model or controller. The [audit](#workshop-safety-audit) explains the risks. The [current rules](#automatic-current-checks) remain approved. No application changes.

##### How Pinbin decides

Pinbin determines which checks apply. Start with the exact revision, intended action, operating modes, connected components, energy sources and environment. Include the state before and after the action, such as a reset during upload. Trace each affected path, including its return. Evaluate each physical instance and all reachable combinations of controls and supplies. A documented constraint may exclude an impossible state. An unexamined state stays pending.

Use stable rule codes below. Create a separate mandatory check for each applicable subject, path or device, mode and action. Include prerequisites. Do not lose one device’s failure when another passes. Record why a rule does not apply and what facts support that decision. Unknown applicability creates a pending coverage check. Detect missing inputs independently of the agent’s list. Never interpret an unknown hazard, omitted connection or cut-off list as evidence of safety.

**Responsibility.** Pinbin compares structured facts, traces connections and enforces prerequisites. The agent supplies maker evidence, analyzes cases that cannot be decided mechanically and explains the result. Physical evidence identifies the actual sample, conditions, method and result. Require each relevant type of evidence. A simulated result can support a design calculation only. A matching number, topic label, completed step, owner approval or agent assertion cannot clear a hazard.

##### Rule catalogue

Each row defines when to check, what Pinbin must check automatically and what evidence can still be required. Apply every relevant row. Examples do not limit scope.

| Code and trigger | Automatic check | Review or physical evidence |
| --- | --- | --- |
| S01 · Every assessment | Resolve part versions, copies, pin identities, roles, units, ratings, hazard classifications and source revisions. Reject invalid safety data or preserve it as unresolved. Detect omitted items, unsupported types and contradictory claims. | Match the exact model and configuration to the maker’s document. Confirm uncertain markings on the actual part. |
| S02 · Any electrical path | Trace conductors, permanent internal links and proved contact states. Find shorts, missing returns, open ends, unintended joins, bypasses, isolated grounds joined together and unintended paths through switches, buttons or relays. | Confirm contact maps, breadboard strips, cable orientation and the actual unpowered connections. |
| S03 · Any supply or polarized part | Compare the full applied voltage range with each input’s allowed operating range. Check polarity, regulator input requirements, source isolation, reverse current paths and power through signal pins when a device is off. | Verify actual settings, protection and sequencing. Check polarity on batteries, LEDs, diodes, capacitors and connectors as applicable. |
| S04 · Any current path | Apply [automatic current checks](#automatic-current-checks). Include each pin, pin group and device total, current into and out of pins, branches, cables, contacts, switches and protective devices. Check required current limiting and its actual path. | Verify load peaks, duration, simultaneous operation, protection ratings and any claimed firmware limit. Distinguish bare components from modules with built-in protection. |
| S05 · Any signal or bus | Check every driver against every receiver, including peripherals and additional controllers. Check allowed voltage, valid high and low levels, direction, conflicting outputs, pull resistors and their supply, address conflicts, reserved pins and startup requirements. | Confirm operating modes, signal conversion, timing and floating inputs. A floating input has no defined level. |
| S06 · Any cell, pack, charger or charging path | Match each battery to its actual charge and discharge paths. Check chemistry, cell count, polarity, voltage, charge and discharge limits, temperature range, isolation and protection on both paths. Detect bypasses including joined protected and unprotected returns. Fail a charging path to a non-rechargeable cell. | Confirm actual charger settings, protection coverage, cell condition, insulation and mechanical protection. An unrelated charger cannot clear a check. |
| S07 · Energy conversion, heating or high current | Compare worst supported losses and component, connector and conductor loads with ratings under the stated conditions. Apply documented reductions for temperature and cooling. Check required overcurrent and thermal protection. | Verify mounting, ventilation, enclosure, nearby materials and measured temperatures where necessary. Never prescribe touch as a heat test. |
| S08 · Motors, coils, relays or moving loads | Check driver and contact ratings, startup and stall demand, protection against switching spikes and the default state during startup, reset and loss of control. | Verify the actual suppression circuit, safe stopping behavior, mechanical restraints and exposed moving parts. |
| S09 · Any controller, program or configuration | Match each program to its target and wiring. Check pin modes, reserved and input-only pins, button outputs, buses, startup, reset, upload power and the program that can run immediately after upload. Unknown behavior stays pending. | Review behavior beyond the code checker, including failure of sensors, communications or software limits. Verify the loaded version and relevant behavior on the actual build. |
| S10 · Physical assembly, repair or change of use | Apply [connectivity and fit checks](#wiring-and-models-architecture-review) independently. Check known conflicts, exposed conductors, mounting, clearances and any new hazards from wear, moisture, bedding, liquids or handling. | Inspect wire ends, solder joints, insulation, strain relief, stability and protection against puncture, burns and accidental contact. Missing optional artwork alone is harmless. |
| S11 · Hazardous energy or damage | Distinguish a closed certified adapter from exposed mains work. Withhold novice instructions for exposed mains, unsafe stored energy or damaged equipment. Stop affected use and charging on reported damage. | Require competent review where necessary. Separate routine inspection from emergencies. For smoke or fire, prioritize evacuation and local emergency help. Do not direct handling of a failing battery. |
| S12 · Any physical instruction or safety claim | Check the complete [procedure order](#procedures), all prerequisites, action scope, applicable results and freshness. Block missing dependencies, unsafe order and attempts to relabel an energized step as inspection. | Review the actual text, diagrams and omitted hazards. Verify real pre-power checks on the assembled sample. |

Use the [audit references](#workshop-safety-audit) and exact maker evidence for each device. For the limits of novice work see [HSE electrical safety guidance](https://www.hse.gov.uk/electricity/faq.htm). Never reuse an example rating as a universal threshold.

##### Which actions are blocked

| Action | Required decision |
| --- | --- |
| Record, inspect or research | Accept incomplete reports and display history with warnings. Keep safe investigation available. Never infer that a recorded action was safe or that the owner should repeat it. |
| Give assembly or repair instructions | Require the applicable design and handling checks for that step. Confirm the power-off condition before physical work. Follow ground, signals, unpowered distribution, pre-power checks, then power last. Hold dependent steps until prerequisites pass. |
| Upload a program | Check the target, attached circuit, existing and proposed program behavior, reset state and all power paths including USB. Apply the power checks whenever upload can energize anything. An isolated programming setup needs its own verified configuration. |
| First powered test | Require a distinct reviewed test scope with the exact sample, isolated loads, limits, duration, monitoring, stop conditions and safe shutdown. Verify all hazards possible during that test first. Only results produced by the test and unnecessary for its safety may remain pending. If safe limits cannot be established independently, withhold the test. |
| Operate, charge or leave unattended | Require the relevant physical results and every applicable check for the intended mode and environment. Trial clearance never transfers to normal use, charging, a second copy or a soldered rebuild. |
| Present, export or share | Apply the same decision to the agent, app, guides, upload instructions and each new export. Withhold blocked instructions, preserve reasons and warnings, and label historical records. A downloaded copy cannot give fresh clearance. |

**One decision across Pinbin.** Use the [existing check records](#knowledge-claims-and-checks) and [fresh readiness read](#current-readiness). Keep overall readiness false while any mandatory check remains open. A narrower action needs its own fully evaluated prerequisites. Never treat a generic blocker list as permission. If the service cannot establish a narrower scope, withhold that action. No new meaning for `ready`. No new MCP operation proposed.

A proven violation **fails** even with other evidence missing. Missing, inaccessible, conflicting or inadequate evidence blocks a pass. Keep every failure visible. A stale result needs rechecking. A pass names the exact scope and evidence. Show what failed, where, which action is blocked and what would resolve it. Respect access limits. Changes to devices, wiring, firmware, environment, operating limits, evidence or rules invalidate dependent results and confirmations before further guidance. Recalculate after edits, restores and partial reports. Settings cannot hide a mandatory warning or change the decision.

**Acceptance before release.** Repeat the [audit cases](#workshop-safety-audit) and the [mandatory safety scenarios](design/mcp-v1/mandatory-safety.json) through the service. Compare the same revision across agent reads, app, procedures and new exports. Test missing and conflicting evidence, reordered parts, a second controller, stale confirmations, restricted inputs and restored revisions. Check each failure alone so another warning cannot mask a missed rule. Preserve safe work outside the affected scope. The cost is more evidence collection and testing. Reuse verified facts only while their exact dependencies still match.

## Agent-led workshop

### Agreed direction · 2026-12-19

- The owner sets goals, makes decisions, authorizes changes and reports physical work. During assembly the owner can use voice or text with their chosen agent without opening Pinbin, following a screen or marking steps complete.
- The agent plans and explains the work. It chooses the relevant content and connects records through MCP. It can record a summary after the build. Pinbin only knows what was submitted. Do not assume it can read a voice session or recover missing details.
- Pinbin provides a common set of records, visual components, interaction rules and safeguards. Agents can compose different content without inventing new controls or workflows for each project. Keep the same conventions across projects and agents.
- Pinbin is the lasting reference. The owner should be able to inspect, reuse or share the saved work later without the original agent or conversation. Sharing remains an owner decision.
- A build guide is optional. A later account of what happened is useful even if no guide was created. Historical work alone does not establish a safe procedure for repeating it. The verification rules above apply throughout.

### Inventory is a shared workspace

The owner can inspect part details, stock, photos and generated 2D and 3D models without opening a project or using an agent. Agents use MCP to retrieve the same records, create and edit part data, and save or revise models they generate. Projects reference the relevant part version and model. Removing a project link leaves the inventory record intact.

### Common data model

Core records cover parts, inventory, projects, builds, knowledge and purchases. Supporting records include models, code, configuration, observations, procedures and evidence. Use shared relationship names such as “is a copy of”, “uses” and “built from”. A link can carry quantity, purpose, date and source.

Agents should look up existing properties before defining a new one. Record its meaning, data type, unit when relevant and source. Adding a property does not add a safety check. Pinbin controls relationship types and software behavior.

Use a project as a place to link records as they become available. Start with a name and a goal. There is no required sequence of screens or guide steps.

| Record | What it preserves |
| --- | --- |
| Plan revision | Proposed parts, connections, decisions, drawings and models. A candidate part does not reserve stock. |
| Build | One physical example of a project. Link the plan revision it used, the actual copies or quantities used, known connections and later repairs. A second build can differ from the first. |
| Work report | What the owner says happened, what changed and why. Keep the date of the work when known, the date recorded, the reporter and the agent that entered it. Accept a single summary or several updates. |
| Evidence and checks | Link sources, observations and tests to the specific claim, part, build and revision they cover. A report of completion does not pass a check. |
| Optional reference material | Link diagrams, photos, explanations or a guide to the plan or build they describe. Mark inferred details. Keep safety warnings and unresolved questions with any reusable instructions. |

Reuse shared part definitions, inventory, purchase and knowledge records. Preserve the plan when the build differs. Do not copy unconfirmed plans into the physical record. Keep unknowns visible. A new agent should be able to recover the goal, current design, reported work, evidence and open questions without a transcript.

**Agreed design order.** Define the common structure across the workshop first. Then test it by creating new projects from scratch. Earlier demo projects do not define the structure or the test cases.

### Project Documentation

**Approved.** The project itself is the documentation. Use Parts, Wiring, Models, Checks and Notes. No separate workspace, required checklist or interaction during assembly.

1. The agent records what the owner reports, including changes, successes and failures.
2. Keep the original plan available for comparison with the reported build.
3. Accept short or incomplete reports. Show gaps. Never assume that unreported work followed the plan.
4. On request, an agent can create a guide for rebuilding or sharing. Save it with the project so people can read it without an agent. Keep it separate from the work report.

**Missing information · approved.**

1. When recording work, accept incomplete reports without unnecessary questions.
2. When rebuilding, ask only about missing details that could change the result.
3. If missing information affects safety, block the affected instructions until the uncertainty is resolved. Keep the report available. Recording completion does not clear a safety check.

### Project Sharing

**Four principles approved.**

1. Projects stay private by default. The owner decides when to share.
2. Share a self-contained copy that the recipient can use without Pinbin or an AI agent.
3. Exclude personal notes, purchase history and private inventory details by default. Keep the project parts list separate from the owner's stock records.
4. Preserve safety warnings, missing information and verification status in the copy.

**Download format approved.** Use one self-contained HTML file. It opens offline in a browser without installation. Keep Pinbin’s navigation, interactive 3D models and wiring diagrams. Include a print layout. Embedded files can make the download large. Some mobile file viewers may limit interaction. Defer public links and dedicated PDF export.

**Sharing workflow approved.**

1. One click opens a preview of the exact copy the recipient will see.
2. Include personal photos, notes and sensitive files only when the owner explicitly selects them. Leave excluded content out of the file itself.
3. Each download is a fixed copy with its date and project revision. Later changes require a new download. Pinbin cannot revoke a downloaded copy.

#### Single-download permission

Sharing is a local owner action. Keep it separate from MCP workshop changes. The existing `release_file` audience remains workshop only. Neither an agent read grant nor a workshop release grants export permission.

Build the recipient file from explicitly permitted fields. Omit unselected private data from the bytes, metadata, thumbnails, print view and linked content. Bind the preview to the authenticated owner session, a unique download ID, date, exact project and dependency revisions, selected item revisions, access state, checks, warnings and exact output bytes. Resolve references by revision. Never substitute newer files. Keep the preview private and temporary.

Download confirms only this copy. Recheck access, revisions and safety state immediately before release. On any change, missing dependency, expired session or cancellation, invalidate the preview and clear private selections. Require a fresh preview and explicit selection. Never silently refresh or downgrade warnings. Failed checks can appear in a historical report but block affected instructions. Atomically consume the single-use permission before sending bytes. A concurrent request, interrupted delivery or replay requires a new preview. Discard temporary data after use. This does not change file visibility, grant other access or prevent copying a downloaded file.

**[Kadran sharing demo](design/demos/sharing-folio/Public.html) · interface approved.** Start in the owner preview. The public copy uses placeholders. The local Pinbin.html contains private source photos. Personal items lets the owner include individual photos, a sample note and a sample text file in Notes. Download saves the exact HTML used for the preview. The [default example](design/demos/sharing-folio/Kadran-plan-01.html) excludes those items. Review led to clearer privacy wording and a visible warning about fixed copies.

Offline Chromium checks covered Paper and Graphite at 320, 390 and 1200 pixels, touch, keyboard dismissal, downloads, exclusions, 3D and wiring. The default A4 printout has four pages including all 37 planned wires and warnings. No physical phone or printer test. This standalone design starts at preview. Project entry, return and live exports are outside the demo.

### Component library and composition rules

**Six categories approved · 2026-12-19.** Group components by the question they answer. These categories help agents choose content. They add no tabs, modes or required steps for the owner. A project can start with a goal alone.

| Category | Owner's question | Boundary |
| --- | --- | --- |
| Explanations | What does this mean? | Plain text, definitions and design reasoning. Cite the linked record for a fact. A note cannot set a quantity or a check result. |
| Records and comparisons | What do I have, need or know? | Show linked parts, quantities, specifications, test results or differences between versions. Pinbin reads values and units from records. Missing values stay unknown. |
| Photos and models | What does it look like? | Inspect photos, physical positions and 2D or 3D models. A visible pin or wire alone cannot establish a connection. |
| Connections | What connects where? | Draw a diagram or list endpoints from the same plan or reported build. Label the version and preserve unknown endpoints. A plan cannot establish actual wiring. |
| Procedures | How could I do this? | Optional ordered actions with prerequisites and safety checks. Pinbin enforces safe ordering. A report of past work stays a record. No progress tracking or required guide. |
| Tools | What happens if I change a value? | Pinbin supplies the calculation and controls. Agents may select a supported tool and provide inputs. Trial results stay local and cannot become measurements or change stock. |

#### Shared component rules

**Approved · 2026-12-19.** All six rules apply across all six component categories. They guide component design within the existing Folio screens, database and MCP v1 formats.

1. **Give each component one job.** Define the question it answers, its name and version, required and optional inputs, allowed settings, supported interactions and what to show when information is missing. Reuse an existing component when only the records or wording change. A new combination of parts does not require a new component.
2. **Use supported inputs.** Agents use `discover` with topic `components` to find available versions, fields, inputs and actions. Pinbin defines each named input, the record types it accepts and any units or limits. In a saved document, each block has a position, component name, version, simple content values and named links to exact record versions. Plain explanations can stand alone. Read shared facts from the linked records. Reject unsupported versions, unknown options, duplicate slots and missing required links before saving. Identify the problem and how to correct it.
3. **Let agents choose content.** Agents choose relevant components, records, wording and reading order within existing sections. Use the smallest set that answers the question. Pinbin owns layout, controls, navigation, accessibility and behavior on every screen size. No agent code, styles or custom navigation. No component is required just because another project used it.
4. **Connect through shared records.** Each component must work alone. Pinbin can carry a temporary selection between compatible views when both identify the same item, version and instance. A label alone is insufficient. Opening a linked record and returning preserves the original context. Inspecting, comparing or trying values never changes workshop records. Saved changes follow normal MCP authorization.
5. **Keep the evidence visible.** Distinguish plans, owner reports, documented facts, assumptions and physical tests. Show relevant sources, uncertainty and conflicts with the affected content. Pinbin supplies current warnings independently of agent choices. A saved view preserves its original inputs. Only a fresh checks read can establish current readiness. An incomplete procedure cannot authorize a physical step. Apply the required safe order to every procedure.
6. **Keep useful content available.** Omit unused optional inputs. Show unknown values as unknown. If a required input later becomes unavailable, preserve permitted content and mark the gap without revealing restricted details. Disable only actions that depend on the missing information. Use another supported view only when it preserves meaning, evidence and warnings. Never substitute a newer record silently or overwrite a document from a partial read.

**Trade-off.** New interactions require Pinbin development. Agents can compose different projects while the owner learns each interaction once.

**Design checks on paper.** Two identical displays share pin labels. Selecting a pin can highlight a wire only when Pinbin knows which display and connection it belongs to. An old build report keeps its original model when a newer one exists. If its photo becomes private, the text and current warnings remain available. A calculator can show a trial result without creating a measurement or changing stock.

#### Parts list

**Approved · 2026-12-19 · Records and comparisons.** What does this project need, what is already assigned and what is still missing? Reuse the approved project Parts section. This component adds no editing controls, tabs or required steps.

**Inputs.** For `parts_list` version 1, use one named `plan` input, one `build` input or both. Each points to an exact revision. When both are present the build must reference that plan revision in the same project. Reject mismatches. Agents select the inputs. Use empty `content`. Pinbin derives all rows, quantities, units, links, warnings and availability. No manual totals, hidden requirements or automatic reservations.

- A plan supplies the purpose, quantity and unit for each requirement. Preserve separate purposes even when they use identical parts.
- A build supplies reported parts. Without a plan, show the reported items and confirmed use without inferring shortages. With both inputs, compare only explicitly linked lines. Keep extra parts, substitutions and unresolved differences visible. Never assume a substitute meets a requirement.
- If neither input exists, the project can still exist without a list. An empty plan means no requirements recorded. It cannot establish that everything is available.

**Counting rules.** Show the saved plan or build separately from current inventory. For a current plan and one intended build, count each confirmed fitted unit linked to that build and each distinct active reservation for those requirements once. Keep fitted and reserved amounts distinguishable within the assigned total. A report alone does not confirm stock use. If attribution between builds is unclear, flag it. Never silently combine builds. For older versions, preserve the original rows and label any stock comparison as current. Do not infer past stock from today's balances.

1. Match confirmed variants and units using inventory records. For interchangeable requirements, total the remaining demand after assignments by variant and unit. Keep requirements for specific copies separate. Never count the same unit twice or assign shared free stock to a particular row by guessing.
2. Compare that demand with confirmed free stock once per group. Use Pinbin's availability calculation. Do not subtract reservations again. Exclude unreceived orders. If free stock covers the demand, distinguish availability from assignment. A stock match says nothing about electrical safety.
3. Flag a definite shortage only to the extent supported by the evidence. If uncertain stock could cover a gap, show what needs checking before suggesting a purchase. If the count is unknown, keep it unknown. For an unlinked requirement, show its purpose, quantity and outline drawing without a stock count. Preserve permitted details if access changes.

**Interaction.** Open a linked part in the approved Part Page. Back restores the project, tab and original position. A missing model must not prevent access to a permitted part. Viewing a list cannot change stock.

**Example.** A timer needs one start button and one reset button of the same version. With one free button and none assigned, show both purposes and one shared shortage of one. If a second button may be in the drawer, show one confirmed and one to check. When one button is reserved for this plan and one is free, both needs can be covered. Fitting the reserved button replaces the reservation and leaves the total unchanged.

**Trade-off and review.** Grouping adds a calculation but avoids counting one free part twice. Five fictional input examples passed the existing MCP block and row formats. Five arithmetic examples covered shared demand, reservations and fitted quantities. These offline checks did not test a component renderer, service validation or live inventory.

#### Connections

**Approved · 2026-12-19 · Connections.** What connects to this point, and why? A connection describes all the points linked for one purpose. It can have branches. It does not specify the physical path of a wire, the assembly order or whether the circuit is safe.

**Inputs.** Use `connections` version 1 with empty `content`. The agent selects an exact `plan`, an exact `build`, or both. For comparison, the build must reference that plan revision in the same project. Pinbin derives the diagram and plain-language list from the same saved connection rows. Agents cannot supply a second set of endpoints for the drawing. No guide or model is required.

**Reading a connection**

- Give the purpose, then identify each end by the part's role, the specific unit when repeated, and the contact marking with a plain explanation. Keep all ends of a shared connection together. A line crossing alone never identifies a join. Use wire colour only as supporting information.
- Selecting a connection identifies all its known ends. Selecting a known contact identifies its recorded connections. Carry selection to a model only when the exact part version, unit and contact map to a known position. A model can be missing or incomplete without losing the list. Use the existing Part Page and preserve the original selection on return.
- Keep a visible gap where an end is unknown. Show the recorded reason where permitted. Never draw a guessed route or copy a missing end from the plan. No recorded connections means the wiring is unknown.

**Plan and report.** Label each source. Compare explicit part links, unit identities and contacts. Use stable connection keys within a plan or build across revisions. Equal labels or keys across independent records cannot establish a match. Distinguish a confirmed difference from missing information. A planned wire absent from a partial report is unreported. Only evidence of removal supports a removal claim.

**Checks.** Preserve historical wiring and show current warnings separately. Changed or missing links invalidate affected checks. When uncertain, recheck the full affected scope. Neither a drawing nor an owner report establishes readiness. Only a fresh checks read can do that.

**Example.** A plan has two identical displays. The owner remembers connecting one but cannot say which. Keep the known controller end and mark the display unresolved. Neither display gets highlighted. Identifying the display later still leaves its contact unknown until recorded.

**Trade-off and review.** Exact matching leaves gaps visible and avoids pointing at the wrong physical part. Offline checks covered three input combinations, a branched connection, incomplete ends and an empty endpoint list. A separate probe found that the MCP v1 format accepts instance zero. The [database rules](#plans-physical-builds-and-work-reports) require 1 through the line quantity. Enforce that range in the service before saving. Keep a negative test for zero. No schema, renderer or service was changed.

#### Photos and Models

**Approved · 2026-12-19.** One viewer answers “What does this look like, and which details can I trust?” Reuse the approved Part Page and project model behavior. Photos and models can each stand alone. Together they support comparison without requiring a new workflow.

**Inputs.** For `photos_models` version 1, use empty `content`, one exact `subject` revision and at least one visual. Use one optional `model` input and individually named photo inputs such as `photo_1` and `photo_2`. Each photo points to an original asset revision linked to the subject. The model input points to a model record revision, which supplies the file, dimension, status and assumptions. Validate all links. Keep the specific physical copy identifiable. Compare a copy to a shared part model only when its link to that exact variant is confirmed. Never silently substitute another copy or newer version.

**Project models.** Apply [the model link rules](#what-a-project-model-depicts) in every view, including previews. Keep appearance approval separate from what the model represents.

**Physical detail and connections.** Model the component body, leads, connectors and mating surfaces. Use SVG for drawn artwork. Preserve photos for comparison. Reconstruct details from available references and distinguish inferred features from verified measurements. The board and parts share coordinates. A wire references two named contacts. Check hole occupancy, leg reach and pin seating. Flag unresolved fits. Do not move a wire independently to make it look connected.

**Inspection and comparison**

- Preserve original photos, angle, orientation and any known scale source. Allow a single photo. Never invent a missing view or infer a measurement from apparent size.
- Keep a 2D drawing flat. Derive supported front, back, side and rotating views from the same 3D model. Keep the approved controls for each context. Use the same model revision in project previews and details.
- Pair a photo with the corresponding model view when the angle and orientation are known. Otherwise allow independent inspection without implying alignment. Retain the selected view when switching between matching sources. Label originals, drafts, accepted appearance and uncertain details distinctly.
- Carry a contact selection into Connections only when its position, part version and specific unit are known. A visual match cannot establish wiring or electrical safety.

**Access and history.** Follow the [photo workflow](#photos-and-models-workflow). Recheck access separately for each file and preview. Never disclose a restricted original through a thumbnail or fallback. If one input becomes unavailable, preserve the other permitted views and identify the gap. A model edit returns it to draft. Appearance acceptance and file sharing require separate owner decisions through the agent.

**Example and trade-off.** A front photo can be compared with the front of a draft model. Without evidence for the back, keep those details unknown. Matching views takes more care when recording orientation but makes differences easier to spot.

**Review boundary.** Eight offline MCP format checks covered photo-only, model-only and combined inputs, model dimensions, photo orientation and a restricted input. They did not validate component behavior, rendering or live access controls.

#### Explanations

**Approved · 2026-12-19.** Answer one question where it arises. A shared definition explains what a term means. A linked project or part record explains why it matters here. Keep the two independent so a choice made for one project never becomes general advice.

**Reading.** Lead with one short answer in plain language. Keep information needed to understand a risk, decision or physical action visible. Use the existing Folio underlined definition for optional detail. Explain the term in place and preserve the selected part, contact or model view. Avoid repeated definitions, nested explanations and separate lessons. When the explanation itself is the main content, show it directly.

**Inputs.** Use `explanation` version 1. Supply at least one of the following. Omit unused inputs.

- `content.text` for short original prose. It can stand alone for a comment or question. It cannot supply an authoritative value, safety decision or undocumented reason.
- `concept` for an exact knowledge revision. Reuse its title and explanation wherever the meaning is the same. Agents choose the correct sense explicitly. Never match on spelling alone.
- `subject` with one or more numbered claims such as `claim_1` for a specific part, plan or build. Each claim must refer to that exact subject revision. Use the claim's statement, basis and linked evidence. Reject mismatches. Pinbin controls source labels, warnings and presentation.

**Trust and recovery.** Keep facts, assumptions, owner reports and test results distinct. Show uncertainty or conflicting evidence beside the affected statement. Do not invent a reason from a drawing. If a link becomes unavailable, preserve independent permitted content and mark the gap. A shared definition must never reveal private workshop details. Preserve saved versions and show current warnings separately. Use Procedures for ordered actions.

**Example.** A fictional timer has one button. A linked owner report says, “I wanted to leave more room for the display.” Show that reason only for this timer. A second timer with the same button can reuse its definition without inheriting that reason.

**Trade-off and review.** Linking the right records takes extra agent work. It avoids repeated explanations and keeps project decisions in context. Seven offline MCP format probes covered standalone text, shared and contextual inputs, a restricted claim, a missing revision and invalid nested content. They checked the block format only. Component validation and interaction remain untested.

#### Procedures

**Approved · 2026-12-19.** How could I repeat this task, and when should I stop? Save a procedure only when an ordered set of actions helps. It can cover one inspection or a complete build. The owner can work by voice or text without opening Pinbin, checking off steps or saving a guide.

**One action per step.** Use a document for the task and one `procedure_step` version 1 block per action. The document gives the purpose and the block order. Each step names the same exact `subject` revision as the document. Use plain text for `action`, `expected` and `stop_if`. Identify prerequisites in `requires` when needed. Use named revision inputs such as `check_1`, `part_1` or `source_1` for dependencies. Pinbin supplies the current warnings and checks. Reuse an existing diagram or explanation when it helps.

**Example.** Compare the display marking with the saved front photo. The full marking should match. If it differs or is unreadable, stop and ask the agent to identify the part. A match alone cannot verify electrical compatibility.

**Order and safety.** The agent supplies a `phase` for each step. Pinbin must validate the whole sequence and its dependencies before offering it for use, including after edits and restores. Use `inspection` for a standalone visual comparison. Never use that label to bypass physical build checks. For assembly follow the [required physical order](../AGENTS.md#trust-target-user--hardware-safety). Start with power disconnected (`power_off`). Follow with ground (`ground`), signals (`signals`) and unpowered distribution (`distribution`), then checks before power (`pre_power`). Power connection comes last (`power_last`). Show hazards before the affected action, including hazards omitted from diagrams. Reject reversed order or missing prerequisites. Never silently reorder instructions. Labels alone cannot establish that the written actions are safe. Require engineering review with evidence.

**When information changes.** Keep original steps readable as history. Flag missing inputs, stale checks and conflicts before the affected action. Stop there and withhold dependent guidance. A fresh checks read is required for current readiness. An offline agent must pause when it needs new safety information. Apply the same restrictions to exported guidance. An export cannot certify current readiness.

**History and cost.** Reading a step records no work. Preserve what the owner reports separately, including deviations. Never turn a report into a repeatable procedure automatically. Structured steps take more agent effort, so a short work report remains sufficient when the owner only wants a record.

**Review boundary.** Six offline MCP format probes included a reversed sequence that the generic block format accepted. The service must reject it during component validation. No runtime safety, hardware or interface tests were performed.

#### Tools

**Approved · 2026-12-19.** What happens if I change a value? Use the same tool on its own or beside a relevant part, concept or project. The tool works without an agent once available in Pinbin. See the [approved starter tools](#starter-tools).

**Inputs.** For `tool` version 1, require a supported `content.tool` name and positive `content.tool_version`. Pinbin publishes each tool's accepted values, units, limits and named record inputs through component discovery. An agent may select a tool, supply labelled examples or link exact revisions. Read recorded values from those links. Reject conflicting starting values for the same field. Agents cannot supply formulas, scripts, controls or authoritative results.

**Discovery.** See the [starter tool catalogue](#starter-tool-catalogue).

**Trying a value.** Pinbin supplies the calculation or lookup, controls and explanation of its limits. Distinguish recorded values, examples and temporary changes. Keep the original value available for comparison. Recalculate affected results on a valid change. Reset restores the starting inputs. Leaving the tool discards trials. No confirmation, workshop write or agent call is needed.

**Trust and recovery.** Show result units and assumptions. Clear affected results on invalid or missing input and explain what is needed. Never substitute zero for unknown data. Recheck access before using linked values. If an input becomes restricted, remove it and any result that could reveal it. Allow a new independent trial when supported. If the saved tool version is unavailable, preserve permitted inputs without silently using a different calculation. Trial results cannot establish measurements, compatibility, stock movements or safety clearance.

**Example.** A fictional wire length tool starts with three pieces of 120 mm each, totalling 360 mm. Trying four pieces gives 480 mm. Reset returns to three pieces. Neither calculation changes the plan or deducts wire.

**Trade-off and review.** Each new calculation needs development and tests in Pinbin. This keeps its behavior consistent across agents. Seven offline MCP format probes included an unknown tool with a negative count that the generic format accepted. Pinbin must validate the name, version and values against its supported tools. No tool was implemented or tested live.

#### Turnleaf project walkthrough

**2026-12-19 · Offline design exercise.** Turnleaf is a fictional queue counter with Next and Back buttons. Two agent roles were simulated without sharing conversation history. No real workshop data, design files, provider calls, hardware or voice sessions were used.

| Stage | What the exercise established |
| --- | --- |
| Feasibility | The sample inventory had one controller, two round buttons and one square button. The Parts List could cover both planned round buttons. No reservations were made. Stock alone cannot establish electrical compatibility. |
| Design | The plan distinguished Next and Back and included two illustrative connections. It referenced draft 2D and 3D layouts through project documents, a shared explanation and a trial wire length tool. Changing two 100 mm pieces to three changed the example total from 200 to 300 mm without editing the saved inputs. Upload IDs and the tool were fictional. The connection records were incomplete examples, never build instructions. |
| Voice and follow-up | No Procedures block or screen interaction was needed. Without current checks the agent could not clear a safety decision. In a separate simulated report the owner said the build was complete, used a square Back button and could not recall its contacts. The report retained “last weekend” without inventing a date. |
| Reconciliation | The build referenced its original plan. The square button differed from the planned round one. The omitted Next wiring remained unreported. The Back contacts stayed unknown. The sample report marked one unit in each lot uncertain. With no other claims, one round button remained confirmed free. No stock movement or passed check was inferred. |
| Handoff | The second role could follow the project to the build and its exact plan. A sample checks response showed a blocker despite reported completion. Matching the exact build reference distinguished its report from another build's report. Finding those candidate reports and interpreting project models required extra care. |

**Both fixes approved and incorporated · 2026-12-19.** Use [related record searches](#related-record-searches) to find alternatives and follow-up reports. Use [model links](#what-a-project-model-depicts) to distinguish the plan from a reported build. Both use the existing database and MCP operations. Search support requires permission checks. Agents must maintain the extra model link when the depicted revision is known.

**Offline recheck.** The original 18 requests and sample response still passed. Five simulated searches distinguished alternative plans, related models and documents, exact reports and reports across build revisions. Seven model cases covered plan, build, illustration, conflict, unrelated project, wrong target kind and an unresolved revision. These exercises used fictional rows. No live search, permission enforcement, rendering or provider handoff was tested.

#### Wiring interface principles

**Four principles approved · 2026-12-20.**

1. Open with the whole circuit in view. Let the owner isolate one connection. Show gaps when routes are missing.
2. Give the board priority. Keep controls compact and the diagram in place when the selection changes.
3. Keep the plan separate from the reported build. The agent can record what the owner built.
4. Keep uncertainty visible. Flag missing measurements, unresolved connections and safety concerns in the relevant view.

**Five interaction rules approved · 2026-12-20.**

1. Keep the connection list and diagram together in one workspace.
2. Keep the selection when switching between the 2D board and 3D assembly.
3. Selecting a wire in the diagram highlights its list entry. Selecting the entry highlights the wire.
4. Dim unrelated connections on selection. A separate action isolates the selected connection.
5. Identify the exact component, pin and board hole at each end where applicable. Keep the contacts visible and flag unknown locations.

Build guides remain separate and optional. The [Kadran Wiring demo](design/demos/wiring-folio-review/Public.html) is the approved design reference for Wiring and Models. It shows 37 planned wires with no reported build. The underside map and assembly use the same draft routes. Circle and diamond markers identify the two ends. Off-grid contacts have no hole address. Each view retains its own zoom and position when switching. The selected path is drawn over parts in 3D to show hidden segments.

Review improved marker visibility, drawing order and warning contrast. Chromium checks covered both themes at 320, 390, 728 and 1100 pixels, touch simulation, mouse and keyboard interaction. The [16 offline tests](design/demos/wiring-folio-review/geometry.test.mjs) cover geometry and interaction. Physical phone, electrical connectivity, safety and real fit remain unverified. No application changes.

**Model and viewport revision · approved.** The owner requested full use of the viewport, part details and names during separation. Model and Wiring now size to the current frame. The Model slider reveals short clickable names and roles. The same detail view opens from the component and the name. Restore the pose, zoom and layer spacing on close. Wiring still selects wires. The owner rejected the separate name lists and red hover line. Inside the model, clickable callouts fade in from 61% to 75% and follow projected part positions. Limit labels to visible parts that fit. Hover tints matching parts together. Keep the rendered assembly behind the detail panel while the shared renderer draws the isolated part. Show details at the side on desktop and at the bottom on phones. Both component details and photo comparison close on a background click or tap. Tested in Chromium from 320 to 1800 pixels wide. The host sets the outer frame size.

**Viewer controls · approved.** Model, Wiring and photo comparison keep their controls inside each viewer. A Layers slider with a live percentage replaces Together and Apart. The viewer reserves space for the controls so they do not cover part names. Review found a faint slider track and a Wiring caption that covered column letters on phones. The demo increases track contrast and reserves space for the caption. Free rotation selects 3D. Panning and zooming keep the selected view. The mobile part popup gives the model more height.

#### Wiring and Models architecture review

**2026-12-20 · All three additions approved.** The Kadran drawing passed its geometry tests even when an in-memory copy routed the display clock to D9 instead of D8. Its geometry audit also missed a deleted wire. The separate wire count catches a deletion but cannot establish connectivity. Keep logical connections independent of optional physical layouts.

Use the [physical model v1 schema](design/mcp-v1/physical-model.schema.json) and [two fictional examples](design/mcp-v1/physical-model.examples.json). Each example is one JSON model asset. The array is a test collection. The second example uses two copies of the part represented by the first, via the example model revision `module-model-1`. The examples describe file structure only.

##### 1. Part geometry

- One part file references the same exact part version as its model subject. Each contact references a unique child row of that version. Resolve identifiers by revision and row, never by label. The file maps existing contacts into space. It cannot change their electrical meaning. If a recorded position disagrees, preserve the conflict and block the affected check.
- Use millimetres and finite numbers. Use a right-handed coordinate system. In front view, X points right, Y up, Z toward the viewer. Name the physical origin. Use the same coordinates on the back. Rotate the camera to see the back. Never mirror the records. The screen scale, exploded view and pan have no effect on measurements.
- Body and clearance boxes have strictly ordered minimum and maximum corners. Use multiple boxes for separate features. A contact runs from its base through any bends to its tip. For a socket or hole, base is the opening and tip is the end of the available insertion space. For a flat pad, these points can coincide. Diameter describes the outer or usable inner width as appropriate. Tolerance is the absolute plus or minus allowance in millimetres. If a circular approximation cannot establish fit, leave the fit check pending.
- Record evidence for each feature. Resolve source revisions and retain conditions, part variant and sample where applicable. Only assumptions can have no sources. Separate measurements from estimates. Missing geometry needs an explicit reason. Record omitted features in `unresolved`. Independently compare coverage with the part record. Do not treat omitted features as empty space. Internal links describe evidenced, permanent conductive paths only. Never infer one across a component, switch, or connector from its appearance.

##### 2. Assembly and routing

- Use one exact project model with the matching `depicts_plan` or `depicts_build` link. The file target and link must agree. Keep plan and reported build files separate. A missing model must never prevent an agent from saving a logical connection or partial build report.
- Each placement names a unique local key, the exact requirement or build part row, its positive instance number and the exact part model revision. Reject duplicate instances, amounts out of range, wrong variants and unrelated targets. Resolve any physical copy from that same build. A pose rotates the part around its origin using a unit quaternion in X, Y, Z, W order, then translates it to the assembly origin specified by the placement. Identity is [0, 0, 0, 1]. Reject invalid rotations. Unknown poses cannot supply contact coordinates.
- Each route has a unique key and one connection row from the target revision. Resolve ends to placed contacts or declared junctions. Derive wire ends from the transformed contact tips or the physical join at a mating surface. Store only intermediate path points in order. A wire follows those segments with its stated outer diameter. A direct mating pair needs no wire. Name each branch junction once. Crossings and nearby points never establish a join. Use the same references for drawings, labels and checks.
- Coverage applies to the whole target. A partial layout can omit routes with recorded gaps. An unknown path supplies no physical proof. A complete claim requires every required end and branch, including returns. Preserve contradictions and partial reports. A missing planned wire in a partial build report is unreported, never automatically removed.

##### 3. Independent checks and handoff

Pinbin validates structure, references and access before using a file. Reject malformed data and mismatched references. Preserve valid drafts with unresolved or failed checks. Never promote a draft based on an agent's coverage claim.

1. Read the expected groups of connected contacts from the exact stored connections. Separately construct the actual groups from wire segments, junctions, confirmed mates and evidenced internal links. Merge shared contacts by exact identity. Account for allowed intermediate conductors. Compare group membership and each route's declared connection. Detect missing branches, split groups, unexpected contacts, extra routes and joins between separate groups. Never use a route label as evidence of its destination. If the stored circuit itself is wrong, matching it cannot establish electrical safety.
2. Check placement, hole occupancy, lead reach, socket alignment, insertion depth, contact size, permitted bends, body collisions, wire clearance and protected areas. Evaluate tolerances. An overlap of approximate boxes requires review unless a violation is established. Never snap to a nearby hole. A physical pass cannot clear a wiring failure or an electrical check.
3. Return findings against specific revisions, instances, contacts and routes. A proven mismatch fails even with partial coverage. Missing, inaccessible or uncertain evidence stays pending. A missing required path in a claimed complete layout fails coverage. Do not mark the entire project incomplete solely because optional artwork is absent. Apply existing readiness and recheck rules to the affected scope. Preserve prior reports and mark dependent results stale after relevant changes.
4. Before claiming agent compatibility, have one agent save a fresh project and another reconstruct it using only permitted MCP reads. Compare identities, placement, branch membership and findings independently of drawing style or route order. Repeat with a changed revision, missing evidence and deliberately wrong connections.

**Acceptance cases.** A correct branched circuit passes the connectivity comparison. A route to D9 instead of D8 fails even if the drawing says D8. A missing branch fails complete coverage and stays pending for a partial report. A crossing without a junction must leave two groups separate. A shared junction joining unrelated groups fails. A correctly connected pin that misses its socket fails fit independently.

**Status.** These are requirements for the rebuild. The schema checks file structure only. The offline format check accepted both examples and rejected five invalid inputs. The general service checks, live agent handoff and hardware tests remain open. See the [Driftgate handoff](#driftgate-handoff) for the offline exercise.

#### Driftgate handoff

**2026-12-20 · Offline exercise complete.** Two separate Codex agents had no shared chat history. The first created a fictional unpowered test fixture and a separate answer key. The second received only the specification and nine simulated MCP read snapshots with model files. It did not receive the key, original brief or fault list. Each snapshot contained 12 records and three model files. All response and model formats, file sizes and digests checked out, including the deliberately faulty cases.

The reader matched the author on eight contact positions and one junction in millimetres. It distinguished two copies of one module, including a 180° rotation, two separate signals, a branched return and an unused terminal. The parent independently checked all nine positions.

| Snapshot | Result |
| --- | --- |
| I and C | Original and reversed route order, endpoints and paths gave equivalent connections. |
| A and E | Wrong module instance and an extra join each merged separate signals or returns. Both failed. |
| B and G | Missing return branch was pending in a partial layout and failed claimed complete coverage. |
| D | Wrong plan revision conflicted with the model link. Reject the layout. |
| F | Overlapping modules preserved logical identities. Geometry conflicted. No electrical join was inferred. |
| H | Unknown block pose left physical checks pending. Contact identities were still available. |

**Discovery follow-up · 2026-12-20.** The original handoff supplied every file together. The [model discovery rules](#model-dependency-discovery) now cover the missing step. A separate offline reader started with just the Driftgate project revision. Its [14 example exchanges](design/mcp-v1/model-discovery.examples.json) include one link per page, the exact plan, two distinct part models for three placements, their part versions and three asset records. The test matched the simulated file digests and placement references. Adding a newer module model did not change the results. A missing or restricted dependency on the last page stopped the reader with an incomplete result. These were scripted checks, not a second live agent run.

These results test independent interpretation of saved data. They do not establish that a service catches faults, that different providers agree or that a user can build the fixture. No live MCP calls, hardware tests, workshop changes or implementation.

#### Kadran reference project

The owner chose an occasional-use watch and desk display. The EC11 dial navigates circular menus. Its press action is open. No separate button. The slide switch controls battery power. No enclosure. Wrist mounting and a possible second board are outside this demo. The existing software predates this hardware. Leave it unchanged.

**Owner-supplied list, pending verification.** One each of XIAO ESP32S3 with 2.4 GHz IPEX1 antenna, 1.28-inch round 240 × 240 seven-pin GC9A01 screen, 3.7 V LiPo pouch (37 × 25 × 6 mm), purple AHT20 + BMP280 board, Alps EC11 with push switch, 6 mm shaft knob and SK-12D07 right-angle switch. Two 220 kΩ resistors, three 100 nF ceramic capacitors (63 V, 2.5 mm pitch) and one 47 µF electrolytic (25 V, 5 × 7 mm). One 5 × 7 cm perfboard (18 × 24 holes, 2.54 mm pitch), three seven-pin female headers, one JST-PH 2.0 mm two-pin PCB socket with mating cable, a two-pin header and jumper for the battery leads and a four-pin sensor header or socket.

**[V2 demo](design/demos/kadran-v2/Pinbin.html) rejected.** It reused the owner's guide and geometry. This invalidated the independent test. Fixed views hid the underside, parts lacked individual models, and wire selection moved the page. Overview was crowded. Do not use prior layouts, firmware or guides as inputs to a fresh design unless the owner explicitly requests them.

**[Independent watch demo](design/demos/kadran-independent/Public.html) · Revision awaiting review.** A fresh agent received the parts and requirements without project history or repository access. It proposed the placement and signal assignments. The prototype uses new illustrative geometry and routes. The controller sits on the lower left, the dial on the lower right and the battery on the rear. The antenna adds width. The full planned wiring and individual traces are in Wiring. Parts and Model share a free 3D view. Layer separation is continuous. Overview keeps the next check.

**Space and wire detail.** The owner preferred this direction and requested two improvements. The prototype now fits the model to its frame and gives the list the remaining height. Selected wires stop at thin rings. The previous layout put the display pins between columns. The revised footprint moves the module and its socket together.

**Photo drafts · awaiting review.** In Parts, open Model & photos for the XIAO or battery. The public copy uses placeholders. Keep the local Pinbin.html with three original owner photos private. IMG_3765 and IMG_3766 show the XIAO front and rear. The [Seeed board outline](https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/) is 21 × 17.8 mm. Component heights are estimates. IMG_3771 shows a Power-Xtra PX612537 label marked 3.7 V, 500 mAh and PCM. This does not verify protection or charge limits. The pouch uses the owner's dimensions. The back is unknown. Loose wire bends are approximate. The project reuses the meshes with separate proposed wiring. No inventory or MCP storage changes. Independent review led to closer photo framing, a clearer dark background and a visible warning for the missing battery view. Tested comparison, touch, keyboard and return at 320, 414 and 1100 pixels in Chromium.

**Shared 3D controls.** In the Kadran demo, right-button drag or two fingers move the view. Left drag or one finger rotates. Pinch or use the wheel to zoom around the gesture. Shift with arrow keys moves the view. Reset centres the model. Closing Model & photos restores the previous view. Verified in Chromium with desktop and simulated phone input. No physical phone test.

**Revised geometry · awaiting review.** The previous drawing missed 34 of 64 board endpoints. The prototype now uses named contacts for all 37 wires. All 64 board ends lie on the grid, with 49 distinct mounted legs and 21 mating display and controller pins. The remaining 10 wire ends are direct contacts. The board has open holes. The layer slider hides wiring while parts are apart. Proposed placements and lead bends are illustrative. Twelve leads show offsets, including the 2 mm socket and 2.5 mm switch. Actual fit and pin assignments still need verification.

**Review and tests.** The XIAO and battery now use drawn SVG faces with separate geometry for the USB shell, tongue, contacts and antenna socket. Original photos are comparison inputs only. The review led to a sensor clearance adjustment and removal of solder from loose parts. [Eight geometry checks](design/demos/kadran-independent/geometry.test.mjs) cover the assembly and seven deliberate errors. Chromium checks covered both themes, front and rear traces, component views, touch, keyboard and photo comparison. The checks cannot establish electrical correctness or detect every collision.

**Limits.** No physical build, verified routing, firmware change, inventory write or application implementation. Verify pin order, startup signals, hole conflicts, clearances, battery protection, charge limits and USB behavior before considering a build. A rigid shield for the pouch is missing. This is a visual test only.

**Review.** Independent screen review led to a larger phone wiring view, marked wire ends, a visible part count and an explicit Underside control. Chromium checks covered both themes at 320, 390, 728 and 1100 pixels, all wire selections, individual parts, keyboard input, simulated touch and pinch, wheel zoom, layer separation and return from Settings. The revised layout was also inspected at 414 × 896 and 1920 × 990. No physical phone test. Next question is whether the owner can inspect the complete design and follow one connection without losing their place.

#### Lapwing framework demo

**Prototype awaiting owner review.** [Lapwing](design/demos/lapwing/Pinbin.html) uses fictional local data for a lap counter. Compare the plan with a reported button substitution across the drawing, inventory, signal diagram and checks. The definition, visual inspection procedure and trial wire calculator cover the other component categories. The signals are incomplete and provide no wiring guidance. The demo uses a 2D front drawing, reduced part details and appearance settings. No live MCP calls, real files, persistence or safety verification.

Chromium checks covered both themes at 320, 390, 728 and 1100 pixels, simulated touch, keyboard tabs, part and settings return, signal selection and trial calculations. Independent review identified warning placement, selection cues and lost expansion state. The warning now precedes the next step. Signal selection works from the diagram and rows, has a visible marker and keeps the explanation open. Physical devices remain untested.

### MCP interface and validation

**Final specification · 2026-12-19.** The owner approved all eight MCP v1 operations. Pinbin determines the consequences of a change and enforces the [agreed safeguards](#mcp-safeguards-for-shared-records). Agents compose content by referencing supported components in ordinary record changes.

| Operation | Agent supplies | Pinbin returns | If blocked |
| --- | --- | --- | --- |
| `discover` | Optional topic or version | Supported operations, record definitions, components, rules and limits | List supported topics or versions |
| `search` | Query, filters and optional page token | Matches with IDs, applicable revisions and a token for more results | Identify invalid filters or an expired token. No matches is a successful empty result |
| `get` | Record IDs, optional revisions and related information requested | Records, versions, sources, relevant links and open issues | Identify missing records or revisions |
| `propose` | Intended changes or restoration, expected revisions and reason | Preview reference, affected records, checks to repeat, authorization and recovery requirements. No workshop change | Identify unresolved references, conflicts or invalid changes |
| `apply` | Routine changes with expected revisions, or a preview reference and required authorization | Saved revisions, permanent IDs, affected checks and status of each group | Reject missing authorization or stale revisions. Return updated facts for review |
| `verify` | Subject and revision, checks, findings, sources, applicable samples and test conditions | Recorded evidence, remaining gaps, conflicts and safeguard results | Identify missing coverage or stale evidence. Keep unresolved checks visible |
| `history` | Record ID, change reference or recent workshop activity. Optional list limit or page token | Actor, time, reason, affected records, revisions and outcome for each group | Distinguish unavailable history from a rejected request |
| `restore` | Target revision, expected current revision and any required preview and authorization | New revision, preserved history and checks to repeat | Report changed dependencies or unavailable revisions |

**Write rules.** Require a stable change reference and short message for `apply`, `verify` and `restore`. Return the recorded time and result on success. A preview is valid only for the exact changes and affected revisions reviewed. If these change, request a new preview and renewed authorization for consequential changes. A direct routine write must stop if Pinbin finds a consequence that requires approval. Owner authorization cannot clear safety checks.

**Error rules.** Return a stable error code, the affected field or record, a plain explanation, what was saved and the next valid action. If a reply is lost, check `history`. Wait for pending work. If the result remains unknown, retry only with the original request and reference. If the request must change, use a new reference. Never repeat successful groups as new changes.

#### Pinbin MCP contract v1

**Final specification · 2026-12-19.** The owner finalized the eight operations, compact tool definitions, full validation schemas, optional transfer channel and all review fixes. Implementation and live testing remain pending. This version identifies Pinbin's application contract, independent of the MCP protocol version. Publish the eight [compact tool definitions](design/mcp-v1/tools.json). Validate every request and response against the full Pinbin schema. Return the result as structured content with a matching text representation for clients that need it. Follow the [MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools). Use the same access checks for both representations.

**Shared types**

- Each request is an object. In the signatures below, `?` means optional and `[]` means a list. Reject unrecognized fields. IDs, local names and references are nonempty strings. Treat IDs as opaque. The connection identifies the agent and workshop. Never accept these identities from the request body.
- A record selector contains `id` and optional `revision`. Omit the revision to read the current one. Receipts (`receipt_lines`) and stock movements are immutable. Use only their IDs. After resolving the ID, reject a revision supplied for either kind. A fixed reference contains both. Validate that the revision belongs to that record. For a child row, include its parent revision and row ID. For new records in one group, use `{"local":"name"}` in place of a reference. Pinbin resolves the permanent ID or exact revision required by that field.
- Results contain `status` (ok, pending, partial, rejected or unknown), `data`, `warnings[]`, `issues[]` and `errors[]`. An error has `code`, `message`, `next_action` and, when permitted, `field`, `record`, `group` and `current_revision`. A successful call can still report unresolved issues. Never interpret call success as build readiness.
- Page requests accept a positive integer `limit` up to the advertised maximum and an opaque `cursor`. Pinbin returns `next_cursor` or null. Bind the cursor to the original query, sort order and caller. Recheck access on each page. Restart the query on an expired cursor.
- Only return authorized data. Apply this to counts, file references, relationship previews, history and cached results. Do not reveal whether an inaccessible record exists. Missing values remain unknown. Server timestamps use UTC. Dates of physical work use the [field dictionary](#fields-and-constraints).

**Read operations**

| Signature | Required behavior and result data |
| --- | --- |
| `discover(topic?, version?, kind?, action?, limit?, cursor?)` | Default to a compact v1 overview. Topics are overview, operations, records, components, rules and limits. Return supported versions, allowed actions, field definitions, units, relationship types, component inputs and limits relevant to the topic. Use topic records with kind and action for one exact change format. Include file access and next_cursor. Report unsupported versions without guessing a substitute. |
| `search(kinds[]?, query?, filters?, sort?, include[]?, limit?, cursor?)` | Use only advertised fields and sort keys. Break ties by permanent ID. Return `items[]` with ID, kind and label. Require a revision except for receipts and stock movements, which must omit it. Include stock counts only when requested and allowed. An empty match is a successful empty list. |
| `get(records[], include[]?, limit?, cursor?)` | Require one or more selectors. Return per-item records or errors. Optional sections are links, evidence, checks, availability, assets and context. Context includes the goal, current plan, reported builds, unresolved questions and source references where available. Keep historical values distinct from current warnings. Include [current readiness](#current-readiness) with checks. Return permitted file details for assets. Only issue handles when download access is available. Supply a limit to read [one section in pages](#reading-large-sections). |
| `history(record_id?, change_ref?, recent?, limit?, cursor?)` | Require exactly one selector. Page only record and recent lists. Use `recent:true` when IDs were lost. Return actor, time, reason, revisions and group outcomes. For an unknown reference return unknown. A hidden or unknown request is never proof that no write occurred. |

Availability contains `unit`, `owned`, `confirmed_free`, `reserved` and `uncertainties[]` with affected quantities or copies and reasons where permitted. Use null for unknown quantities. Calculate these figures once from the same stock rules used by the app. A search result never reserves a unit.

#### Related record searches

Use `discover` with topic `records` and the desired kind. The corresponding definition lists permitted `filters` and, for models, `relationship_types`. Use `search` with explicit `kinds` and the advertised filters. Require every requested kind to support every supplied filter. Combine filters by intersection. Reject unsupported combinations with `invalid_input` rather than broadening the search.

| Filter | Supported kinds | Meaning |
| --- | --- | --- |
| `project_id` | `plans`, `builds`, `work_reports`, `documents`, `models` | Match permanent project identity. Follow a report through its build. For documents and models follow the direct project, plan or build subject. Do not follow arbitrary links, shared parts or matching names. |
| `subject_id`, optional `subject_revision` | `documents`, `models` | Match the direct subject. A revision requires its ID. A model's depiction link does not replace its subject. |
| `build_id`, optional `build_revision` | `work_reports` | Match reports for the build across revisions or restrict them to the selected revision. |
| `plan_id` | `shopping_intents`, `offers` | Match permanent plan identity directly or through the quoted requirement. Inspect the returned revision before use. |
| `order_id` | `order_events`, `receipt_lines` | Match the permanent order across revisions, directly or through the receipt line. |

A project search finds alternative plans even when context lists only one. Plans and builds store the permanent project ID, so `project_revision` is unsupported. Exact revision filters select the linked input revision. They do not reconstruct an old search result. Read the returned record revision with `get`. Use history for older versions.

Check access to results and the links used for matching before counting or paging. Never disclose a hidden match. Follow all pages and recheck permissions. An empty result cannot establish that no work occurred. For example, `{"kinds":["work_reports"],"filters":{"build_id":"first","build_revision":"r1"}}` excludes reports about other versions.

#### Model dependency discovery

An agent can start with one project reference. Use the existing operations and [file transfer rules](#optional-file-transfer). The [Driftgate example](design/mcp-v1/model-discovery.examples.json) shows the record reads. File contents need separate permission.

1. Read the project with `get`. If given only an ID, keep the exact revision returned. Use `discover(topic="records",kind="models")` to check supported filters and relationship types. If the service does not advertise derived links, report that dependency discovery is unavailable. Do not treat an empty list as proof of completeness.
2. Search `models` with `subject_id` and `subject_revision` for that project. Follow all pages. For earlier model revisions use history and check their exact subjects. Read each candidate at its returned revision. Select by [depicted plan or build](#what-a-project-model-depicts). Without a unique match, return the permitted alternatives or report an unresolved selection. Never choose by name, recency or appearance approval.
3. Read the selected model's full `links` or follow every links page. Resolve the depiction target. Follow each `uses_part_model` to the exact part model and its exact part version. Read that model's links too. Follow `uses_evidence` to the exact supporting record. Deduplicate reads by record ID and revision. Keep each placement and instance separate. Do not traverse unrelated links. Stop on a cycle or an invalid target.
4. Read each model's exact `asset` and request its permitted download through `get` with `assets`. Metadata access alone permits listing the dependency, not claiming to have inspected the geometry. Validate the downloaded file and digest. Compare the complete derived link sets with the file references before using the layout. Resolve each placement against its plan or build row and part version. Keep missing inputs visible as gaps. Never substitute the latest model, another physical copy or a similar file.

**Pinbin maintains two read-only relationship types.** Advertise both in the model definition. Return them as ordinary `relationships` attachments in `links` with a stable row, type and exact target. Neither specifies a depiction. Reject direct agent writes, removal or replacement of derived rows.

- `uses_part_model` goes from an assembly model revision to each distinct part model revision in its placements. Two placements of the same model use one link. Part models cannot include assemblies.
- `uses_evidence` goes from either model revision to each distinct source revision listed in its feature evidence. The model's subject and primary asset remain direct fields. Original photos are not required downloads just because a model exists.

**Consistency and access.** Derive the sets from the validated asset at save or restore. Check permissions, target kinds and exact revisions. Save rows with the model atomically. Preserve historical links. Reject new inconsistent references. If older files lack an index, derive it from their exact validated bytes or mark discovery incomplete. Never infer completeness from a missing index. A confirmed mismatch blocks use of the affected layout.

Recheck access on each search, page, record and file request. Withhold unavailable targets and any file that would reveal them. For missing and restricted dependencies use the same generic issue, `Model dependencies unavailable.`, with no hidden IDs, names, counts or reason. Return permitted results with partial status. Repeat the issue on every affected links page, including empty pages. Invalidate cursors when visibility changes. Stop completeness claims and keep affected checks pending. A private file grant does not grant access to related records. If access changes after discovery, discard the affected result and resolve it again before use.

Use reverse links to find affected current checks when a model, part version or evidence changes. Mark those checks for rechecking under the existing verification rules. Retain the original references and findings. Replacing a dependency requires a new model revision. Never rewrite saved layouts.

**Shopping operations.** Use `discover` for the [Shopping records](#shopping-records) and actions before writing. Use `search` for active choices, offers, receipts and events. Use `get` with `shopping` for shared shortages and `history` for past prices. Use `propose` and `apply` for changes. Intent and offer edits use the complete new fields and an exact target. Deactivate an intent by setting active to false. Event records have one revision. Use the existing receive and return actions for stock changes. Recording a purchase never sends a supplier order.

**Write operations**

- A change group has a unique `key` and nonempty `changes[]`. Each change specifies an advertised `action` and `kind`. A create uses `local` and `fields`. An edit uses a fixed `target` and changed `fields`. Omitted fields stay unchanged. Null clears only an optional value. Archive uses a fixed target. Dedicated actions such as receive, fit, remove, correct and release_file require their own validated inputs. Generic edits cannot set balances, outcomes, grants or server history. Agents cannot send raw database commands.
- Use one group for all dependent changes. Independent groups cannot refer to one another’s new records. Reject duplicate local names across a request. Validate the entire group before saving. Pinbin determines affected records and required checks independently.
- All writes except a preview require a stable `change_ref` and a short `message`. Each result includes the reference and `groups[]`. Each group reports `key`, `state` (pending, saved or rejected), `finished_at`, `created_ids`, `revisions[]`, `invalidated_checks[]` and any error. Pending groups have no final result. Return partial for mixed outcomes. Always inspect each group.

| Signature | Required behavior and result data |
| --- | --- |
| `propose(operation, reason, groups? or restore?)` | Accept apply with groups or restore with a restore target. Store a preview without applying workshop changes. Return `preview_id`, exact scope, dependencies, consequences, checks affected, recovery options and `approval_required`. If approval is unnecessary, submit the routine request directly with its expected revisions. |
| `apply(change_ref, message, groups? or approval?)` | Require exactly one form. Routine writes send groups. Consequential writes send approval for a frozen apply preview, with no replacement payload. Stop an unexpected consequential change before writing. Return group outcomes and any existing receipt matched across references. |
| `verify(change_ref, message, subject, findings[])` | Use a fixed subject and one group named verify. Each finding supplies an exact check revision, input revisions, evidence references, proposed outcome and explanation. Include connection rows, physical samples and conditions when relevant. Save supporting observations first through apply. Reject stale references. Preserve incomplete findings as pending and return missing coverage, conflicting evidence, independent safeguard results and whether review coverage is complete. The saved result describes that review only. Use a fresh checks read for readiness. |
| `restore(change_ref, message, target? or approval?)` | A routine target contains `id`, `revision` to restore and `expected_current`. Use the same target under `restore` in a preview. Consequential restores send only approval in place of the target. Return group restore with the new revision and checks to repeat. Route stock reversals to a proposed correction. Never restore an old balance, approval or safety pass. |

An approval contains `preview_id` and `decision:"approve"`. The agent reports an explicit owner decision. Pinbin binds the preview to its agent, operation, authorized changes and one request. Recheck affected revisions and consequences before committing. A refusal means do not submit the write. A saved result is replayed only to a caller with current access. A successor retrieves permitted results through history. Only Pinbin may resume the original pending group. If the original authority is gone, close that group as rejected before issuing a replacement.

#### Current readiness

For the approved checks by action, see [mandatory safety checks](#mandatory-safety-checks). Only a fresh `get` with `include:["checks"]` can report current readiness. Return `readiness` with every successful checks item and every checks page. Give the exact subject revision, UTC evaluation time, `ready`, plain-language `blockers` and [action decisions](#action-decisions) in `actions`. Match the subject to the returned record or page target. Recompute against the full applicable set on each read, even when returning one page. Never use a partial list as proof of coverage.

A superseded subject, unknown coverage, missing evidence, conflicts, failed safeguards and any missing, stale, pending or failed mandatory check block readiness. Return false with at least one permitted explanation. Use a generic blocker when details are restricted. Only return true for the current subject with complete evidence and no blockers. If evaluation fails, withhold clearance. Recheck after changes and before relying on an earlier decision.

`verify` reports the saved findings, safeguards and coverage at submission. It never returns `ready`, even on retry. Coverage alone cannot establish a pass. The [readiness cases](design/mcp-v1/readiness-cases.json) describe service checks using fictional facts. The schema checks the response shape. Pinbin must verify the facts independently.

#### Errors and recovery

For writes and history lookups by change reference, `ok` means all groups saved, `pending` means all pending, `rejected` means all rejected or the call itself failed, and `partial` requires different group states. An `unknown` outcome requires null data with no group result. It never authorizes a duplicate write.

A known `history(change_ref)` returns `mode:"request"`, one matching request and a null next cursor. Check the reference against the query. A successful record or recent search returns `mode:"list"` and `ok` even if individual requests are pending or rejected. Inspect each group separately. Empty lists are valid. A failed lookup returns a rejection with null data and an error. Never present a hidden result as proof of failure.


| Code | Agent response |
| --- | --- |
| `invalid_input`, `unsupported_version`, `unsupported_component` | Use the returned field and discovery information to correct the request. Preserve the original material if no suitable viewer exists. |
| `unavailable`, `access_denied` | Stop the affected operation. Do not infer hidden data or try an alternative file reference. |
| `approval_required`, `preview_stale`, `revision_conflict` | Refresh the affected records. Preview any consequential change and obtain approval for its current scope. Do not overwrite another agent’s work. |
| `reference_conflict`, `preview_used` | Look up the original result. Never submit the same approved action under a fresh reference. |
| `stock_uncertain`, `receipt_ambiguous` | Return the unresolved quantity or delivery details that need clarification. Keep the affected stock unchanged. |
| `evidence_incomplete`, `evidence_conflict` | Keep the issue visible even when the evidence itself was saved. Obtain missing evidence before claiming a pass. |
| `cursor_expired`, `limit_exceeded` | Restart the query or reduce the page size. Never split a dependent change group to bypass a limit. |

**Example requests.** Each entry is an independent example of tool arguments. IDs are fictional. The receipt preview assumes the named lot and location revisions already exist. The approval assumes a separate explicit decision.

```json
{
  "discover": {"topic":"records","version":"1","kind":"projects"},
  "search": {"kinds":["stock_lots"],"query":"dial","limit":10},
  "get": {"records":[{"id":"lot7"}],"include":["availability","evidence"]},
  "propose": {"operation":"apply","reason":"Record a delivery","groups":[{"key":"delivery","changes":[{"action":"receive","kind":"receipt_lines","fields":{"source":"supplier1","delivery_ref":"D4","line_ref":"2","lot":{"id":"lot7","revision":"l3"},"location":{"id":"bin2","revision":"b1"},"amount":3}}]}]},
  "apply": {"change_ref":"delivery-4-line-2","message":"Record three units received","approval":{"preview_id":"preview8","decision":"approve"}},
  "verify": {"change_ref":"review-21","message":"Record missing test evidence","subject":{"id":"build5","revision":"r4"},"findings":[{"check":{"id":"check1","revision":"c3"},"inputs":[{"id":"build5","revision":"r4"}],"evidence":[],"outcome":"pending","explanation":"No test result was reported."}]},
  "history": {"change_ref":"delivery-4-line-2"},
  "restore": {"change_ref":"note-restore-2","message":"Restore the earlier wording","target":{"id":"note2","revision":"n1","expected_current":"n3"}}
}
```

**Contract tests for implementation.** Exercise all eight calls against new fictional records. Include a lost reply after a receipt, a second delivery on the same order, a revoked agent, a changed connection during verification and an inaccessible photo in a restored document. Verify both visible outcomes and what remained unchanged.

#### Machine-readable MCP formats

**Final v1 formats · 2026-12-19.** The [JSON Schema dictionary](design/mcp-v1/contract.schema.json) uses Draft 2020-12. Use `$defs/<name>Input` and `$defs/<name>Output` inside Pinbin. The root validates one example exchange. See [27 request and response pairs](design/mcp-v1/examples.json).

- Publish only the compact schemas in `tools/list`. They describe the same arguments and results. The full schemas enforce combinations that the compact descriptions omit. Keep the two formats in sync. Every valid exchange must pass both. Reject invalid combinations before making any change, even if a client accepts them.
- Use `discover` with `{"topic":"records","kind":"projects","action":"create"}` to request one permitted action. Advertise searchable records in `kinds` and permitted change targets in `change_kinds`. Include `asset_links`, `property_values`, `relationships` and `evidence_links` for authorized attachment actions. They are never independent search results. Return a complete, self-contained `change_schema` in the matching definition. For multiple permitted forms, return all alternatives under `oneOf`. For example, identify a stock copy at a location or on a build. Resolve internal references before sending it. A summary or `schema_ref` alone cannot describe the required fields. Only return authorized definitions.
- Keep status, warnings, unresolved issues and errors ahead of supporting detail in text. Include all relevant warnings on the first page. Use short pages for discovery, search and history. For large reads, request fewer records and only the needed sections. If essential information cannot fit, return `limit_exceeded` and a safe next action. Never approve from an incomplete preview or infer readiness from a partial response.
- `Change` lists permitted action, kind and field combinations. `Record` describes return values. Resolve nested `local_row` names only under their named parent in one group. Treat a supplied child collection as a complete replacement for that collection. Omission retains it. Validate the merged revision against the field dictionary. Attaching evidence or other links to existing content creates a revision. The reporter field describes the source of a report. Pinbin derives the submitting agent independently.
- For a delivery, the server creates one parent line and one receipt and movement per split. See the [Shopping scenario fixes](#shopping-scenario-review). For a correction, resolve the original movement and its endpoints before preview. For a fitted part or wire, use the parent revision and row reference. For a new model, default to draft. Editing its content returns it to draft. Acceptance and file release require separate approved actions. No generic action can assign itself permissions.
- Advertise the limits through `discover`. The v1 schema ceilings are 50 items per page, 20 records per get, 10 groups with 50 changes each, 50 findings, and 500 characters per change message. Bound UTF-8 argument JSON to 1 MiB and structured result JSON to 2 MiB. Check the possible write receipt size before committing. Do not discard warnings or silently truncate results. Ask for narrower reads if necessary.
- File metadata, dates, types and request structure are checked before use. Enforce actual permissions, stock balances, field meaning, referential integrity, evidence coverage, unique names, version conflicts and byte limits in Pinbin. Schema validation alone cannot establish those facts. Pinbin can reject a reported pass without evidence. The agent can still submit a pending finding.
- A rejected call includes an error. For a saved group, return its recorded IDs and time. For a pending group, return only the group key and state. Mixed outcomes require checking each group. A lost response must be reconciled via history before replacing unfinished work.

#### Reading large sections

Use ordinary `get` for full records. To page through a list, supply exactly one record, one list name in `include` and a `limit` from 1 to 50. For example, `{"records":[{"id":"atlas"}],"include":["links"],"limit":50}`. The [tool definitions](design/mcp-v1/tools.json) list the names. The plain list names are `shopping`, `links`, `assets`, `evidence` and `checks`. Dotted names such as `fields.blocks` and `context.questions` require page mode. Reject a section that does not apply to the record.

- Return only `data.page` with the exact `target` revision, `section`, ordered `values` and `next_cursor`. Return at most the requested number of values. A null cursor ends the list. An empty list must end the sequence. Never treat a page as a complete replacement collection.
- Continue with that exact target in `records`, the same section and limit, and the returned cursor. Bind the cursor to the workshop, caller, revision, section, order and limit. Keep a stable order across pages. Recheck permissions and repeat current warnings on every page. If the visible list changes, invalidate the cursor and restart. Deny revoked access without returning more data. Never mix revisions.
- Reduce the page length to fit the reply ceiling. If one item or the required warnings cannot fit, stop with `limit_exceeded` and a safe next action. Do not silently omit a warning or split one item.

#### Unavailable document inputs

For full document reads and pages of blocks, keep permitted text and replace each inaccessible input with only its public slot name, input row ID and `unavailable:true`. For example, `{"row":"slot1","slot":"image","unavailable":true}`. Omit the target, reason and all private details from every representation, including fallback text. Return an issue. Use the same response for missing and restricted targets. A viewer must show the gap and must not infer the missing content.

Keep the exact stored reference through a restore. Check access again on each read. The placeholder is valid only in responses. Reject it on writes. Never submit an incomplete collection as a replacement. Leave the stored blocks intact when changing unrelated fields.

#### Optional file transfer

**Physical model files.** Use the [versioned physical model format](#wiring-and-models-architecture-review) for machine-readable geometry and routing. Transfer one inert JSON asset through the existing file flow. Store it as the asset of a 3D model revision. Resolve embedded exact references after transfer and before attaching the model. Check access to every dependency and the whole file before disclosure. Do not return a file that would expose restricted references. Unsupported versions cannot establish geometry or connectivity. Other drawings remain usable as illustrations. No new MCP operation is required.

Every successful `discover` returns `file_access` for the connection. Default to `metadata` when support is unknown. Use `upload`, `download` or `both` only for tested directions allowed by the service and caller. Only these three modes include `transfer_base`. File size limits alone grant no access. Check permission for the specific file again at use.

With metadata alone, `get` can still return the file reference, type, size and digest. Omit both `download_id` and `expires_at` unless an authorized download is available. Always return them together. An agent can reference an accessible existing asset without downloading it. It must state when it could not inspect the original. Leave new files unsaved until a capable client can transfer them. Do not send file bytes in tool arguments.

Use a separate authenticated binary channel on the same service for originals. This optional extension keeps large files out of the conversation and supports resuming a transfer. It costs extra client integration and adds no ninth MCP operation.

[Transfer examples](design/mcp-v1/transfers.json) use the corresponding definitions in the schema dictionary. The example text file contains exactly the three bytes `abc`. Use opaque server-issued handles, never client-supplied paths. Bind each handle to the workshop, authorized identity and direction. Check current permissions for every request. Handles alone grant no access.

| Step | Format and behavior |
| --- | --- |
| Start | POST `/pinbin/v1/transfers/uploads` with `UploadStart`. Declare media type, exact bytes and SHA-256 digest. Return `UploadStatus` with an upload ID, next byte offset and expiry. Repeating the same transfer reference and metadata returns existing status. Reject changed metadata under that reference. |
| Upload | PUT `/pinbin/v1/transfers/uploads/{upload_id}?offset=N` with binary bytes. The path, zero-based offset, Content-Length and X-Pinbin-SHA256 header form `UploadChunk`. Validate the chunk before advancing. Return `UploadStatus`. No gaps or overwrites. After a lost reply GET the same upload path without a query and resume at the returned offset. |
| Finish | When the byte count matches, check the whole digest, detected format and content limits. Reject invalid or incomplete files. Text and code remain inert. Only supported, validated model formats can reach a viewer. Require self-contained models without remote dependencies. Mark validated uploads complete. |
| Attach | Use `apply` with create, kind assets and the completed upload ID. All new uploads start private. Use an asset reference to link to a model or document. Save the link and upload consumption together. Replay a saved request before testing handle expiry. A new reference cannot consume the upload again. Explicitly approve any wider release for the exact revision and audience. |
| Retrieve | Request assets in `get`. For permitted downloads return a handle tied to an exact asset revision and expiry. GET `/pinbin/v1/transfers/downloads/{download_id}?offset=N&length=L` as specified by `DownloadRange`. Return exactly the requested bytes with Content-Length and X-Pinbin-SHA256. Validate range and permissions, including fallback viewers, then verify the assembled file against its metadata. |

The v1 transfer limits are 100 MiB per file, 1 MiB per chunk and 30 minutes idle before expiry. MiB means 1,048,576 bytes. Check that offset plus length fits the declared file. Expired downloads require a new authorized handle. Discard abandoned uploads only after checking active work and saved links. Keep temporary transfer state outside the permanent record history. Never include a live handle in a durable result. Regenerate permitted download handles on read.

Use HTTP 201 for a new upload and 200 for successful status, chunk and download responses. Return `TransferError` on failure. Use 400 for invalid input, 403 for denied access, 404 for unavailable resources, 409 for conflicting references or offsets, 410 for expiry, 413 for size limits, 415 for unsupported media and 422 for integrity failure. Only an authorized `offset_conflict` error may include a resume offset. Check access before reporting a conflict. After denial or revocation omit progress, identifiers, file details and any hint about stored bytes from the entire response.

**Upload state checks.** Before returning status or attaching a file, check the offset against the number of bytes actually stored. For `open`, both must be below the declared size. For `complete` or `attached`, both must equal that size and the exact content must have passed digest, format and content checks. Bind verification to immutable bytes. Never accept a client assertion of verification. Reject inconsistent state without creating an asset or consuming an upload. Only transition from complete to attached in the successful save. The [upload state cases](design/mcp-v1/upload-state-cases.json) model stored byte counts and verification results as service facts outside the wire format. JSON Schema alone cannot compare the counts or inspect the file.

**Validation boundary.** [Additional cases](design/mcp-v1/validation-cases.json) identify the target definition, expected validity and sample value. Validate each exchange at the root and both halves separately against the full and compact formats. Validate each transfer example against its named definition. These are offline contract checks. The encoded ceilings remain provisional for operation until tested with real clients. Live transfer, recovery and multi-provider behavior remain untested.

#### Agent compatibility review

**2026-12-19 · Documentation and offline review only.** The owner approved voice guidance without live access, optional file transfer and compact tools with full server validation. All three are in v1. Live client and file tests remain pending. Account access and settings are unknown.

| Client | Documented support and remaining check |
| --- | --- |
| [Codex](https://developers.openai.com/codex/mcp/) and [Claude Code](https://code.claude.com/docs/en/mcp) | Both support local MCP processes and remote HTTP. Test the same remote service with both. Check that each can load all eight tools, make changes and recover a lost reply. |
| [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | Remote connectors need a service reachable from Claude. [Mobile voice](https://support.claude.com/en/articles/11101966-use-voice-mode) supports connected tools. Test Pinbin project retrieval and approval prompts on a phone first. |
| [ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) | OpenAI lists custom MCP connections as web-only and documents full support for Business and Enterprise/Edu. [Voice](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt) can use available plugins and may require on-screen approval. Do not rely on mobile access to a custom Pinbin server. |

**Voice guidance without live access**

1. Before assembly, use `get` with `context` and `checks`. Follow the plan and check references. Bring the needed instructions, exact revisions, warnings and open questions into the conversation. Confirm the voice session has them. No screen interaction or saved guide is required during assembly.
2. Without a connection, explain that the information is a snapshot and reports are unsaved. Continue only where the available information supports the work. Stop before any step that needs missing evidence, current safety information or a new decision. Never assume automatic sync or shared chat history.
3. When connected, use the owner's available report. Ask only for missing details that matter. Read current records and compare revisions. Resolve conflicts and check `history` for uncertain submissions. Preserve the plan used during assembly. Record reported work separately from verified results through normal approval and write rules. Confirm saved groups only after receiving their outcomes. A report of completion cannot clear a check.

**Tool size.** In compact UTF-8 JSON the published input schemas for `propose` and `apply` measure 1,338 and 1,261 bytes. The full versions with their referenced definitions measure 40,628 and 40,459 bytes. Fetching details may take extra calls. [Claude Code](https://code.claude.com/docs/en/mcp) can move long replies to a file. The 2 MiB service ceiling allows smaller replies to suit each client.

#### MCP scenario review

**2026-12-19 · Initial offline review before fixes.** Rechecked 11 exchanges, 43 validation cases and five transfer examples. Exercised all eight operations with fictional data against the compact and full formats. These checks show what messages can express. They cannot establish that a server enforces permissions, revises records correctly or recovers from a crash.

| Scenario | Offline result | Required outcome in a future live test |
| --- | --- | --- |
| Tide desk clock. The owner used plan v2 and told another agent about the work after v3 appeared. | A build can reference v2 and a linked owner report can preserve “last weekend” with unknown dates in one group. The compact format accepted a contradictory exact start date. Full validation rejected it. | Compare with v3 before saving. Keep v3 unchanged. No stock deduction or passed check from the report alone. |
| Tide. A wire changed during review. | The formats carry the old wire revision and a conflict response. The full format rejected a pass with no evidence. | Reject a stale finding even with evidence. Preserve the current warning and require a new review. |
| Two parcels against one order line. The first reply was lost. | The preview identifies each delivery separately. History can return receipt and movement IDs. A separate interrupted batch can show saved and pending groups together. | Recover the first receipt without adding stock twice. Accept the distinct parcel. Never replay a saved group while resolving a pending one. |
| Atlas project notes. An old photo became private. | File details without a download handle passed. A restored document input requires a target. A placeholder with the target removed failed validation. | Keep the private reference in storage. Show permitted text without disclosing the restricted reference or implying the photo was checked. |
| Interrupted sample upload. Access was then revoked. | Resuming the three-byte sample at offset one reproduced its digest. The format also accepted completion at one byte and a denied response containing the offset. Both contradict the written rules. | Reject early completion and any attachment of incomplete data. After revocation return no progress or file details. |
| Large project archive with a critical warning. | A stress case with one record and 18,000 file links produced 2,156,424 bytes of compact JSON, above 2 MiB. A smaller page request for that section failed validation. A size error with the warning passed. | Preserve the warning and let the agent retrieve the authorized section in smaller pages without changing revisions. |

**Approved and incorporated into v1 · 2026-12-19.** The owner adopted [unavailable document inputs](#unavailable-document-inputs), [transfer error and upload state checks](#optional-file-transfer) and [section paging](#reading-large-sections). These add viewer handling, service checks and extra calls for long lists.

**Offline recheck.** All 14 exchanges, 67 schema cases, five transfer examples and nine simulated upload state cases passed. The response format accepted an unavailable input and rejected a leaked target or reason. Writes rejected the placeholder. The error format rejected progress on denied requests. The simulated service checks rejected incomplete and unverified uploads. A generated sequence of 360 pages of 50 links preserved all 18,000 rows in order and repeated the warning on every page. The largest structured result was 6,241 bytes. These checks used synthetic data. Live access checks, cursor enforcement, file verification, recovery and client behavior remain untested.

#### Final MCP specification review

**2026-12-19 · Initial findings before fixes.** Rechecked all eight operations offline. The 14 example exchanges, 67 schema cases, five transfer examples and nine simulated upload cases still pass. New probes found four gaps. The owner approved all four fixes. They are incorporated in the final specification and machine-readable formats.

| Area | Original finding | Adopted change and cost |
| --- | --- | --- |
| Current safety status | A `verify` exchange with only a pending finding and no evidence passed format validation with `ready:true`. A saved verification can also outlive a change to its inputs. `get` returns check references without a current readiness decision. | Separate the original verification result from current readiness. Return a current decision with the subject revision and blockers on a checks read. Never use a replay as current clearance. Test mandatory pending, stale and failed checks against service rules. This requires a fresh evaluation before relying on an earlier result. |
| Recovery after a lost reply | The full format accepted `unknown` with a saved group for `apply`, `verify` and `restore`. A history lookup by change reference also accepted `unknown` or `pending` with only a saved group. | Require unknown outcomes to carry no group result. Align single-request status with the saved, pending, rejected or mixed groups. Define history list success separately from individual outcomes. This adds validation cases and prevents ambiguous retries. |
| Discovering changes | The 77 change variants use 76 different kind and action pairs. Both discovery inputs excluded four supported attachment kinds, covering files, properties, relationships and evidence. Stock identification has two forms, at a location or on a build. | Give discovery its own list of change kinds. Return all permitted alternatives for a pair in a self-contained schema. Test every variant against discovery. Keep attachments out of independent record searches. This adds a small amount of discovery data. |
| Record versions | Search accepted a project without a revision and a receipt with an invented revision. The database and full record format distinguish versioned records from immutable receipts and movements. | Require revisions for versioned search hits and forbid them for receipts and movements. Use ID alone for those two kinds on reads. Align the written search and history summaries with the available filters. Clients must distinguish the two identity formats. |

**Limits.** The advertised page, record, group, finding, message, chunk and file ceilings matched the checked schema bounds. Keep them provisional. The earlier paging exercise tested synthetic replies only. Actual client limits, authorization, retries and readiness calculations still need live tests. The limits remain unchanged.

**Offline recheck after fixes.** Validated 19 exchanges, 95 schema cases, five transfer examples and nine simulated upload cases. Checked all 77 change variants across 76 discovery requests and 195 combinations of group states and history outcomes. The original invalid responses now fail. Ten fictional readiness cases cover service decisions separately from response validation. No live agent, server or database was involved.

### Authorization through the agent

**MCP v1 procedure for consequential changes.** The agent summarizes the exact preview, affected records, checks to repeat and recovery options. Ask for explicit approval by voice or text. If the reply is unclear, clarify before submitting. No separate action in Pinbin is required.

The agent submits the preview reference and its report of the owner's decision. Pinbin records the agent identity, decision, preview reference and submission time. Pinbin can check that the preview still matches the requested change and affected revisions. It relies on the agent to report the owner's words accurately. The record must identify that source.

If the scope, consequences or affected revisions change before the write, stop and obtain fresh approval for an updated preview. If a write already succeeded, an identical retry returns the saved result without another change or approval. No approval clears a safety check.

### MCP safeguards for shared records

**Agreed design requirements · 2026-12-19.** These rules apply across agents. Implementation and live tests are pending.

1. **Permanent identifiers.** Pinbin assigns each new record a unique permanent ID and never reuses it. Agents can use temporary names within one submission. Pinbin returns the mapping to permanent IDs. Link to existing records by permanent ID. Reject duplicate temporary names or unresolved links within a submission before saving the affected group. Save dependent records and links together. Return the original IDs on an identical retry with the same change reference. Report a conflict if the agent reuses that reference for different content.
2. **Uncertain inventory.** When a report casts doubt on availability, keep the recorded quantity and identify the affected copies or quantity, reason and source. Return confirmed availability separately. If it cannot be determined, say so. Exclude uncertain units from stock promised or newly allocated. Keep unaffected units available. A proposal alone never reserves stock. Unconfirmed use never deducts stock. The agent can resolve the uncertainty with evidence and an authorized update. Preserve the earlier report.
3. **Separate dates.** Pinbin timestamps each accepted change automatically. Store when the work happened separately, with the original wording, source and any known precision. Allow approximate or unknown work dates. Keep the time of the original report when known. Never infer the work date from a later entry. An identical retry preserves the original timestamp.
4. **Save each change and its result together.** For each group of dependent changes, check the change reference and affected revisions, apply the changes and save the outcome in one indivisible operation. An identical retry returns the saved result before checking whether revisions have since changed. Reject different content under the same reference. Independent groups can have different outcomes.
5. **Recover submitted requests across agents.** An authorized agent can use `history` to find a request by change reference or recent workshop activity without knowing the record ID. Return the original actor, time, affected records and each group’s status and available result. Distinguish pending, saved, rejected and unknown. An unknown outcome does not establish failure. Never assume that unsubmitted work was saved.
6. **Prevent duplicate receipts across agents.** Check the actual delivery and line when updating stock, even for different change references. Save the delivery identity and stock change together. Return the existing receipt for a matching duplicate. Flag conflicting details or a plausible duplicate with missing identity for clarification before changing stock. Separate deliveries against one order line remain valid.

**Acceptance cases for implementation**

- Two agents each submit a new project called P1 locally. The projects get different IDs. Each link resolves within its own submission. Both projects can reference the same inventory copy. Retrying one submission creates nothing new.
- Two copies are recorded free. A report casts doubt on one. Return one confirmed free and one uncertain, with the recorded quantity unchanged. An evidence-backed correction restores availability or records actual use once.
- An agent imports “last weekend” without the original report date. Preserve the phrase, timestamp the import and leave the work date unknown.
- Interrupt a write before and after saving. Retry the identical request after a lost reply. Each group has at most one saved effect and its original result. Two concurrent edits to the same revision cannot both succeed.
- A new agent without the created record ID finds a partially completed submission through recent activity. It recovers the saved group’s IDs and waits for the pending group without repeating the saved work.
- Two agents submit the same delivery line with different references, including simultaneous submissions. Stock increases once. A second delivery against the same order line increases stock separately. An ambiguous duplicate leaves stock unchanged pending clarification.

### Architecture review

**2026-12-19 · Design review only.** The agent-led workflow, shared records and reusable components fit together. The owner adopted the three rules below and later finalized the [eight operation contracts](#pinbin-mcp-contract-v1).

**Coverage of the six agreed safeguards**

| Safeguard | Operations and remaining work |
| --- | --- |
| 1. Permanent IDs | `apply` returns the mapping. Define the same result for new evidence in `verify` and any new records in `restore`. |
| 2. Uncertain inventory | `search`, `get`, `propose` and `apply` must use the same availability calculation as the displayed stock count. Recheck availability when saving. |
| 3. Separate dates | Return the work date and recording time separately in `get` and `history`. Preserve unknown dates through a restore. |
| 4. Save changes and outcomes together | Apply one write policy to `apply`, `verify` and `restore`. Include affected checks and stock changes in the same indivisible group. |
| 5. Request recovery | `history` supports lookup without record IDs. Define how Pinbin resolves a request left pending after a crash. |
| 6. Duplicate receipts | `apply` checks the delivery and line. Correction and restoration must retain that identity. |

**Three agreed architecture rules · 2026-12-19**

1. **Stock and history.** Keep receipts, usage, returns and corrections as dated changes. Calculate current quantities from them. Keep proposed parts, reservations and actual use separate. Restore descriptive content as a new revision. For stock, preview a linked correction that preserves later activity. Example from zero stock: receive five, use two, correct the receipt to four. Two remain. If the correction conflicts with later use or reservations, surface the conflict before applying it. This costs more storage and avoids losing later work.
2. **Evidence and revisions.** Record which versions of parts, connections, programs and rules each check used. Pinbin determines required checks and readiness. Save partial findings without declaring the review complete. Recheck the relevant versions when saving a result, even if the project itself has not changed. When a relevant input changes, mark affected results **Needs rechecking** in the same change. Preserve the earlier evidence. A restore must not revive an old pass automatically. Tracking these links takes work but limits repeated checks to affected records.
3. **Access and approval.** Identify the connected agent separately from its report of the owner's consent. Apply the same access limits to search, linked records, files, previews, history and retries. A replacement agent can recover authorized outcomes. It does not automatically inherit access to private files or permission to act on an earlier approval. Bind an approved preview to one submission and its groups. Reuse under a different change reference must not repeat the action. This adds permission checks while preserving voice approval. Pinbin still relies on the agent to report the owner's words accurately.

**Details for the operation and component specifications**

- `discover` should return supported record and component versions, accepted properties and allowed relationships. Define how agents look up, reuse and submit property definitions. Keep executable behavior under Pinbin's control.
- Use the [optional file transfer](#optional-file-transfer) rules for selected photos, models and other files. Reject incomplete transfers before publishing dependent records. Preserve original versions for old references.
- Use the same records for the interface and agent responses. Distinguish a historical snapshot from current warnings. Test an unavailable viewer, a missing photo and a newer model version. Keep warnings and source information visible even if the visual cannot be shown.
- For a pending request, require a server-side recovery path that checks the saved outcome before resuming work. A timeout alone cannot justify a second write. Test a crash after one independent group commits and a retry after permissions change.

**Review boundary.** Walked through the written contracts and prior exercises. No server, provider, rendering or hardware behavior was tested in this review. The database design and MCP v1 formats were finalized after this review. Implementation remains a separate decision.

### Final rebuild design review

The workspace references and all five tool interfaces are approved. The demos are separate. No live integration, migration or application implementation is approved. The offline review checked 27 contract examples, 14 discovery examples, two physical models, 106 validation cases and 46 Shopping cases against the saved schemas. All matched expected outcomes with date format checks disabled. These checks cover structure only.

**Both fixes approved.** See [single-download permission](#single-download-permission) and the [starter tool catalogue](#starter-tool-catalogue). Design and offline tests only.

#### Raincomb handoff

**Passed offline.** One independent agent created [fictional Raincomb records](design/mcp-v1/raincomb.records.json). A second agent used those records, the specification and tool discovery without the author's conversation. The records summarize saved state. They are not MCP responses.

- Six resistors required, two available, four missing today, three in transit and one left to buy. No stock was used.
- Only one planned joint was drawn. The owner reported marking a card and making two holes. No parts fitted. Unknown work date and spacing remain unknown.
- The second agent found the correct converter version and returned 2,200 Ω for 2.2 kΩ. It flagged an omitted conversion factor. The catalogue now states the factor and direction.
- The failed edge check superseded a pending result. The second agent blocked affected guidance, rejected the old preview and required fresh selection. The later private photo revision did not inherit permission.

The [offline tests](design/mcp-v1/final-review.test.cjs) checked the existing schema cases, the five discovery examples against the demos, Raincomb results and a simulated one-use download. Replays, changed access, session, selections, revisions and stale checks failed in the simulation. No live authorization, concurrent delivery, database, cross-provider, hardware or real export test. See the [proposed implementation roadmap](#implementation-roadmap). No implementation authorized.

## Implementation roadmap

**Proposed for owner review. No implementation authorized.** The rebuild starts on `main` with fictional records in a separate local workshop. Keep the existing app and workshop available. No live data, migration, commit, push or deployment is authorized by this plan.

**Build order.** Make one task work from the agent through storage to the screen first. This takes longer to show a full interface, but exposes failures in permissions, retries and handoff before every workspace depends on them. Add each workspace through the same service. Use the approved [workspace references](#decisions-by-workspace) and [Folio kit](#shared-folio-ui-kit-approved). Preserve existing safety checks. Keep incomplete capabilities out of discovery and never report readiness when required checks are unavailable.

### 1. Add and recover one part

- Start with a clean test baseline. Check the [MCP contract](#pinbin-mcp-contract-v1) examples, including date formats. Create a versioned [SQLite workshop](#database-design) and separate file root. Refuse to open the existing workshop for rebuild writes.
- Connect an authenticated agent to the local test service. Implement discovery, search, reading, routine changes and history for a part and its version. Start with permanent IDs, permissions, revisions, change references and atomic writes. Show the saved part in the approved Inventory list and Part Page.
- **Pass when** agent A adds a fictional part, loses the reply and retries. After restart there is one part with one creation event. An authorized agent B finds it without the original chat. A stale edit and an unauthorized read fail. The owner can browse it with both agents disconnected. Show the working task and report which clients were tested.

### 2. Protect changes, evidence and files

- Complete the shared behavior of all eight MCP operations, including previews, approvals, verification, restoration and interrupted requests. Add private file transfer, grants, revision links, backup and restore. Use the [six safeguards](#mcp-safeguards-for-shared-records) and [recovery scenarios](#mcp-recovery-stress-test).
- **Pass when** a crash after one group commits cannot repeat it. A changed input blocks a stale approval or verification. Restoring an old value creates a revision and leaves affected checks open. A revoked file stays inaccessible through history, aliases and previews. An isolated backup restore reproduces the database and all referenced files.

### 3. Complete Inventory and the shared interface

- Add variants, individual copies, lots, locations, receipts, reservations, availability, photos and part models. Complete workspace navigation, search, filters, Settings, themes and history inspection. Use one viewer for part and project models.
- **Pass when** the same delivery reported twice adds stock once. A repeat purchase of the same version reuses the part definition without merging physical test results. An uncertain match stays separate. Back restores filters, position and focus. Local display choices do not change workshop records.

### 4. Plan and document a project

- Add project lists, Overview, requirements, build intent, parts, Checks and Notes. Keep the plan, physical build, program versions, evidence and work reports distinct. Add shared document components, optional procedures and dependency checks. Keep new wiring and tool capabilities unavailable until tested. Apply the approved [mandatory safety checks](#mandatory-safety-checks) before offering affected actions. Unavailable checks cannot clear a step.
- **Pass when** an agent can save a short report without a plan or guide. A second agent distinguishes planned, reported and unknown work. Reading steps changes nothing. Complete the [stock and build scenarios](#design-checks-before-implementation), including five owned, one fitted, then a receipt correction to four owned and three free. Missing safety evidence blocks affected instructions.

### 5. Connect Wiring and Models

- Implement [automatic current checks](#automatic-current-checks) for all power paths, [contact and route checks](#wiring-and-models-architecture-review), model discovery and the approved 2D and 3D viewers. Keep logical connectivity, physical fit and electrical verification separate.
- **Pass when** a fresh agent finds the exact models and evidence from a project reference. Repeat Driftgate and the Kadran geometry tests. Missing models, wrong contacts, hole conflicts and stale checks remain visible. Switching views keeps the selected wire. Verify touch, pan, zoom, labels and part details. Geometry alone cannot clear a safety check.

### 6. Complete Shopping, Library and Tools

These batches can proceed independently after milestone 4. Keep separate test results for each.

- **Shopping.** Connect build intent, shared demand, offers, pack sizes, shipping and order history to Inventory. Pass the [Shopping scenarios](#shopping-scenario-review). Count each available unit once. In-transit units reduce the amount left to buy only. Test split deliveries, returns, refunds and retries.
- **Library and Tools.** Connect the five starter knowledge groups and [five versioned tools](#starter-tool-catalogue) to shared search, parts and projects. Pass when agents discover the same inputs the interface accepts, examples match independent expected results, invalid or restricted inputs clear results and trials leave records unchanged. Verify return to the original project.

### 7. Share and repeat the full handoff

- Generate the [approved offline HTML copy](#project-sharing) from real service records in the test workshop. Enforce [single-download permission](#single-download-permission). Check the file contents, print layout and offline interaction. Excluded information must be absent even from embedded files.
- **Pass when** stale or replayed previews fail, simultaneous download attempts succeed at most once and no permission spreads to another file or revision. Repeat [Raincomb](#raincomb-handoff) and a new project with two independent agents against the running service. Check the shortage, reported work, safety status and private export without passing chat history. Test different providers, interrupted transfers and disconnected voice guidance. Report unavailable clients or devices as untested.

### 8. Rehearse recovery and decide on release

- Demonstrate a clean install and recovery with fictional data. Report remaining defects, unsupported clients, untested hardware and safeguards. Decide with the owner whether to start empty or bring existing records forward.
- If authorized, rehearse conversion on an isolated copy using the [backup and upgrade rules](#files-backups-and-upgrades). Compare quantities, revisions, links, private files and open checks. Preserve the original. Test switching back and account for any writes made after the switch.
- **Pass when** the chosen start and recovery paths are repeatable and any differences are explained. Stop on data loss, changed access, missing warnings or failed recovery. Live migration and deployment each require explicit authorization. Keep automatic Docker publishing paused.

### How to track progress

For each batch, record the last passing task, tests run, unresolved risks and next task here and in [the resume notes](../AGENTS.md). Distinguish specification checks, simulated results, running service tests and physical tests. Do not mark a milestone complete from a demo alone.

Follow the repository testing rules for every implementation batch. Add automatic tests, run `tests/run_all.sh` and preserve coverage. Include mutation tests for safety changes. Inspect desktop and phone layouts in both themes, keyboard and touch, and verify navigation back to the original task. Resolve design changes through the [review process](#required-design-review-before-presenting-work). Stop for owner approval before changing approved behavior or taking actions outside the authorized batch.

## Database design

**Final design · 2026-12-19.** The owner finalized the database design, including the four scenario fixes. The six MCP safeguards and three architecture rules remain requirements. No database was created or changed.

### Storage choice

Use SQLite for one Pinbin service with a local, persistent disk. Only the service opens the database. Agents and browsers use Pinbin. Multiple agents can work at once, but SQLite writes take turns. Prepare files and perform agent analysis outside the write transaction. Never hold a transaction open for owner approval. Reconsider PostgreSQL if several servers need direct write access or measured write delays become a problem. The trade-off is an extra service to operate. Confirm the storage location before deployment. See [SQLite deployment guidance](https://www.sqlite.org/whentouse.html).

### Record structure

Use separate tables for different types of information. Give records that need links or history a common identity. A record ID identifies the same thing over time. A revision ID identifies exactly what was known at one point. The table below summarizes the [fields and constraints](#fields-and-constraints).

| Area | Tables and important links |
| --- | --- |
| Identity and history | `records` holds permanent ID, kind, current revision and archive state. `revisions` holds record ID, revision number, previous revision and originating change. Each revision belongs to one record. Its content stays unchanged. Restore creates a new revision. |
| Parts and stock | `parts` and `part_versions` describe the product and its variants. `stock_lots` groups interchangeable units by variant and stock unit. Movements track their locations. `copies` identifies individual units when their history matters. A copy belongs to a lot and never adds another unit to its count. A specification correction creates a revision of the same version. A different hardware variant gets a distinct version. |
| Buying and inventory | `orders` contain `order_lines`. A line can have multiple `delivery_lines`. Each holds one or more `receipt_lines`. Each receipt links to the stock it added. `stock_movements` records dated changes between locations or states. `reservations` and `stock_uncertainties` refer to affected copies or quantities. |
| Projects and builds | `projects` can have many `plans` and `builds`, or none. `requirements` describe needed parts even before a match exists. A build may reference an exact plan revision. `build_parts` records actual use, including unidentified parts. `work_reports` keeps the reporter, entering agent, original wording and work date separate from the recorded time. |
| Wiring and programs | `contacts` belong to a part version. `connections` and `connection_ends` describe one or more endpoints on specific part instances within one plan or build. Keep unknown endpoints explicit. `programs` and `configurations` have revisions. A report of what was installed is separate from the saved program. |
| Knowledge and evidence | `knowledge`, `claims`, `observations`, `sources` and `evidence_links` preserve who reported what and under which conditions. `checks` define what needs review. `check_results` and `check_inputs` tie each finding to exact subject, evidence and rule revisions. Conflicting results can coexist. |
| Content and files | `assets` records file type and privacy. `file_objects` stores size, integrity check and storage reference. `asset_links` connects photos, models and documents to specific revisions. Optional `documents` contain ordered `blocks` that reference supported component versions and records. They do not execute agent code or determine readiness. |
| Extensions | `property_definitions` records a shared name, meaning, value type, unit and source. `property_values` attaches typed values to revisions. Pinbin controls allowed `relationship_types`. Use dedicated tables for stock, permissions and verification so an agent-defined property cannot bypass their rules. |
| Access and changes | `actors` and `grants` identify agents and permitted resources. `previews`, `preview_inputs` and `decisions` tie an agent-reported approval to exact changes. `requests` stores a unique workshop change reference and the original request identity. `change_groups` stores each independent outcome, affected IDs, message, actor and recording time. |

### Fields and constraints

**Design only.** One database holds one workshop. The lists below specify the first storage format. They are a field dictionary, not migration scripts. A table groups records of one kind. The first field is its primary key, which identifies one row. A link such as `part@parts` is a foreign key to the first field of `parts`. Thus it selects one exact revision when that table starts with `rev@revisions`. A link to `records` identifies an item across revisions. Tables starting with `rev@revisions` contain the payload for one record kind. Other rows with their own ID are either operational records or children of a specific revision.

- Fields are required unless marked `?`. Plain fields are nonblank text. `id` means a permanent, server-issued text identifier. `:int` means a whole number, `:qty` a positive whole number of the stated smallest stock units, and `:flag` either 0 or 1. `:time` is a UTC timestamp. `:day` is a calendar date without an invented time. `:json` is validated structured text. `:a/b` restricts the field to those named choices.
- Each `U(...)` requires a unique combination. For optional unique references, enforce uniqueness when present. Reject dangling references and implicit deletion of linked rows. Check key ownership at commit where a parent and its first revision refer to each other.
- Enforce keys, required fields, types, allowed values, positive quantities and uniqueness in the database. Pinbin checks permissions, compatible record kinds, calculations, cross-row rules and expected revisions in the same transaction as the write. Keep authoritative links in fields with keys. JSON holds bounded content or a frozen request or result, never executable behavior.

#### Identity, authority and recovery

```text
schema_versions version:int applied_at:time
actors id kind:owner/agent/service label
grants id actor@actors action:read/write/verify/restore/admin target@records? file_revision@assets? issued_at:time issued_by@actors revoked_at:time? revoked_by@actors?
previews id agent@actors operation:apply/restore payload:json consequences:json created_at:time
preview_inputs id preview@previews input@revisions U(preview,input)
decisions id preview@previews reported_by@actors decision:approve/decline withdrawn_at:time? recorded_at:time
requests id change_ref agent@actors operation:apply/verify/restore message payload:json preview@previews? decision@decisions? received_at:time U(change_ref) U(preview) U(decision)
change_groups id request@requests group_key state:pending/saved/rejected result:json? finished_at:time? U(request,group_key)
records id kind head@revisions
revisions id record@records number:int previous@revisions? restored_from@revisions? change@change_groups archived:flag U(record,number) U(record,id)
created_ids id change@change_groups local_name record@records U(change,local_name) U(record)
```

- Require a positive format version. Use the payload table name as the record kind. Require exactly one payload matching the kind for every revision. Save all child rows with their parent revision and never edit them in place. Start at 1. Only the initial revision has no predecessor. Later revisions increment the previous head number by one. The previous revision must be the same record's prior head. Advance the head only once per revision. Enforce the pair `records(id,head) → revisions(record,id)`. Restores reference an older revision of that record. Archiving adds a revision. Historical contents stay unchanged. Read recording time and original actor through the saved group and request.
- A grant with no target covers workshop operations. A file grant must reference the asset record and its exact file revision. Require an explicit file grant for private reads. Deny delegated access unless covered by a current grant. Check current access on every path. Require both revocation fields together. Establish the initial owner separately from agent-supplied content. Preserve grant and decision history. A decision is the named agent's report. Only an unwithdrawn approval matching the submitting agent, preview, operation and exact content can authorize consequential work. Recompute affected inputs and consequences at commit, including newly added dependencies.
- For a consequential request, require both preview and decision. For routine writes omit both. Compare the full normalized request, including operation, groups and expected versions, on reuse of a change reference. Check for an existing result before trying to consume approval again. Replacement agents may retrieve authorized outcomes. They cannot impersonate the original writer.
- Register the request and all planned group keys together. Reserve temporary names across the whole request. References between new records must stay in the same group. Pending groups have no result or finish time. A final group has both. Commit saved groups and their effects together. A rejection saves the reason and no workshop effects. Only Pinbin can resume an interrupted group under its original request. Claim a still-pending group and recheck the original agent’s access, approval, preview and dependencies inside the write transaction. A missing request is unknown. A stored result must still pass access checks before disclosure.
- If authority has lapsed or the preview is stale, mark the pending group rejected with a reason and finish time. Preserve saved groups. A timeout alone does not establish rejection. Before replacing unfinished work, confirm rejection and use a new change reference. Consequential replacements require a fresh preview and approval. A successor can inspect permitted outcomes but cannot inherit the original agent’s approval.

#### Shopping database and MCP review

**2026-12-20 · All four extensions approved and specified.** The [full MCP schema](design/mcp-v1/contract.schema.json) and [compact tools](design/mcp-v1/tools.json) retain the eight v1 operations. These are rebuild specifications only. No live service or migration.

##### Build intent and shared shortages

- An agent records the owner's explicit decision in `shopping_intents` for one exact plan. At most one active choice per project. Switching plans deactivates the old choice atomically. Do not select a new revision silently. Flag changed plans for review. Inactive projects and alternative plans create no demand. Orders outside projects remain valid.
- Request `get` with `shopping` on an active plan. Return the groups touching that plan across all active choices. Each row gives the contributing exact requirement rows and a common group key. Show a group only once across results. Bind pages to a consistent set of inputs. Restart if inputs change. Never reveal restricted contributions through totals. Return an issue and withhold affected totals or groups when incomplete.
- Combine only confirmed interchangeable versions in the same unit. Keep specific copies separate. Subtract confirmed assignments and fitted units once from their requirements, without counting a fulfilled reservation again. Sum remaining demand as `needed`. Subtract `free` (confirmed free stock) and `incoming` (matching open units) once per group. Clamp `to_buy` at zero. Never reserve or add stock through this read. Only count available incoming units once, including purchases made outside projects. Never use an incoming item as build stock.
- Reuse the Parts List uncertainty rules. If a matching unit, quantity, or assignment is unresolved, set `uncertain` and return null for unknown amounts. Recommend only a proven shortage. Do not count unverified alternatives. Derive results from current records on each read. A plan alone cannot order anything.

##### Offers and actual prices

- Store a dated quote per requirement and supplier listing. Require a stable supplier listing reference on new quotes. Historical offers without one need confirmation before merging. Preserve each price change as a revision. Keep distinct offers separate. An exact match needs the confirmed required variant. A verified substitute needs evidence for the specific requirement. Recheck on changes. A candidate or incompatible item cannot satisfy demand. Substitution still needs a recorded plan decision.
- For comparable offers, combine selected quantities for the same listing before rounding. Use the larger of the minimum pack count and the whole packs needed to cover that listing’s allocated units. For zero shortage buy zero. Show excess units. Multiply packs by price per pack. Group selected lines by supplier, currency and basket reference under the same quoted terms. Add basket shipping and fees once. Reject conflicting basket charges. Missing charges mean unknown, never free. Mark incomplete or expired comparisons and keep currencies separate. Never rank an incomplete total as cheapest.
- Keep exact offer revisions through the order line allocations. A single offer reference can record provenance without allocating demand. A quote, order line total and actual payment have different meanings. History keeps the source, quoted terms, purchase and later adjustments. A quote never places an order.

##### Deliveries, problems and money

- Reconcile across order revisions by permanent order ID and stable line key. Keep original row references. Do not repurpose a key or erase earlier deliveries. Once ordered, preserve quantities and prices. Record later reductions with events. Known ordered units equal packs times units per pack. Unknown pack size or unit cannot cover a shortage. Draft, closed and cancelled orders supply no incoming units.
- For an open line, outstanding units equal ordered units plus confirmed replacement units, less cancelled units and actual deliveries against that line. Use corrected receipt quantities. Each delivered unit closes one incoming unit even if it is wrong or damaged. Record a replacement only on supplier confirmation against the original problem receipt. Limit it to unresolved units. A return or refund alone never creates an incoming unit. Reject excess cancellations and duplicate replacements. Retain unexpected deliveries separately for review, never make outstanding quantities negative.
- Split mixed deliveries into identifiable receipt lines by actual variant and condition. Use an isolated lot for each wrong or damaged line. Record the actual variant or a distinct unidentified version. Never credit the ordered variant by assumption. Keep the affected balance owned but unavailable for assignment, fitting or consumption. Transfers cannot clear the restriction. Use linked returns to remove it. Correct an erroneous receipt with linked corrections and a separately identified correct receipt, preserving both. Reconcile reservations and flag affected checks.
- A supplier return uses the existing stock movement with `return_of` set to the original receipt ID. Validate the same lot, remaining received amount, source balance and copy. Require this link and a stable return reference for new supplier returns. Preserve historical unlinked returns as unresolved. Never debit stock twice.
- Payments and refunds are positive amounts in minor currency units. Refunds reference an exact payment on the same order and currency. Allow multiple partial refunds up to the net payment. A refund need not involve a return. A return need not involve a refund. Net cost is recorded payments less recorded refunds. Do not report unknown payments as zero or allocate shared costs to individual parts without evidence.
- Order events use create only. Require a stable event reference unique within the permanent order across agents. A retry cannot post the event twice. Reject conflicting reuse. Reverse an event once with a new linked event and reason. Never reverse a reversal. Reject a change that would invalidate dependent receipts, refunds or balances unless reconciled in the same group. No edit, archive or restore can rewrite an event or replay a delivery. Recompute affected demand and stock in the same transaction. Use existing consequential preview and authorization rules for purchases, receipts, financial changes, cancellations, replacements, returns and corrections.

##### Shopping records

```text
shopping_intents rev@revisions plan@plans active:flag
offers rev@revisions requirement@requirements supplier listing_ref? source@revisions observed_on:day description version@part_versions? match:exact/candidate/verified/incompatible evidence@revisions? unit units_per_pack:qty min_packs:qty currency pack_minor:int basket shipping_minor:int? fees_minor:int? terms?
order_events rev@revisions order@orders event_ref event:cancel/replacement/payment/refund/reverse occurred_on:day? line@order_lines? amount:qty? receipt@receipt_lines? currency? amount_minor:int? payment@order_events? original@order_events? reason?
```

Use the event-specific fields in the MCP schema. Require the event line to belong to the same permanent order. Index by order and event reference, active plan and quoted requirement. Derived shortage groups are read-only. Use existing history and change groups. [Shopping format cases](design/mcp-v1/shopping-cases.json) cover the message shapes. Quantity, dependency, access and balance checks remain service responsibilities.

**Offline check.** All 32 Shopping cases, 106 prior schema cases, 41 example exchanges and five transfer examples passed format checks. A separate arithmetic exercise started with demand for 12, two free and ten ordered. Receiving three usable and one damaged left six incoming and one to buy. A confirmed replacement restored coverage. Cancelling two reopened demand for two. Returning the damaged unit and receiving a partial refund changed neither that demand nor available stock. This tested the rules on paper. Service enforcement and a cross-agent workflow remain untested.

#### Shopping scenario review

**2026-12-20 · All three fixes approved and incorporated. Initial findings follow.** All 32 Shopping format cases matched expectations. A second Codex agent independently reconstructed a fictional snapshot from the supplied figures. No live MCP calls, real order changes or service enforcement tests.

Two active projects need nine and six clips. Two fitted and one reserved leave twelve needed. Three initially free plus three usable arrivals give six free. Eight ordered minus two cancelled and four delivered plus one confirmed replacement give three incoming. Three remain to buy. The damaged unit never counted as free. Returning it does not change demand. A payment of 1,400 less refunds of 200 and 300 leaves 900 in minor currency units. Both agents agreed.

For the initial shortage of nine, two packs of five at 500 plus 450 shipping cost 1,450. Three packs of three at 450 with free shipping cost 1,350. A three-pack minimum at 600 costs 1,800. Unknown shipping leaves the total unresolved.

1. **Mixed delivery.** A temporary SQLite check of the specified unique key rejected a second condition row for the same supplier delivery line. Keep one stable parent delivery line with separately identified quantities by actual variant and condition. Validate the total and save the split together. Retrying the delivery must not credit it twice.
2. **Partial returns.** Two one-unit returns from three identical units could be a retry or two real events. The format accepts a new return without its receipt and has no separate return reference. Require both the source receipt and a stable return event identity on new returns. Retain historical reads. Resolve unclear retries before changing stock.
3. **Shared offers.** Demand is grouped, but quotes are per requirement. Pricing the full nine-unit shortage for each of two quotes on the same listing gives 2,450 even with shipping charged once. Specify which quantities each selected offer covers. Combine the same listing before pack rounding, prevent double coverage and retain project links. The correct single-listing total is 1,450.

**Approved rules for the service and MCP v1**

- **One supplier line, one atomic receipt.** Keep the existing flat `receive` form for a uniform line. For a mixed line, send the same source, delivery and line identifiers, total `amount`, and a complete `splits` list. Each split has a distinct stable `split_ref`, actual lot, destination, positive quantity and optional issue. Require compatible units and a sum equal to the parent amount. Unknown identity or quantity needs clarification. Save the parent, children and stock movements together or reject all. The parent never adds stock. Sum corrected children once for fulfilment. Use the child receipt ID for replacements and returns.
- In flat reads, repeat parent metadata on each child. For mixed lines also expose `split_ref` and `line_amount`. Never sum repeated parent totals. Give uniform lines one internal child. Compare retries by the parent identity and all normalized split details independent of list order. Return the original child IDs on an exact match, even across agents. Reject changed splits, new identifiers on the same line or an attempt to switch forms. Use linked corrections rather than reposting.
- **Return identity.** Require `return_of` and `return_ref` on new return movements. The latter identifies a stable supplier return line or confirmed workshop return event, independent of the agent and request. Give each separately returned quantity its own event identity. Use the same identity on retry. Enforce uniqueness per receipt and return reference. After checking access, reconcile saved outcomes before testing remaining balances. Matching retries return the saved result. Reject conflicting reuse. If the event cannot be distinguished from an earlier return, check history and obtain clarification before debiting stock. Preserve old records without inventing references.
- **Shared offer quantities.** For a selected basket use draft order lines with `allocations` containing exact offer references and positive amounts in units. Each offer resolves to its exact requirement. Reject repeated offers, incompatible variants, inactive or stale inputs and mixed units. A line cannot include both allocations and a single `offer`. The latter alone never covers a selected shopping need. Recheck each requirement’s remaining demand and the shared shortage across all selected lines before confirmation. Reject excess coverage. Leave partial coverage visible. Compare alternative baskets independently. Draft choices never change stock or incoming totals.
- Consolidate the same supplier, listing reference, basket, variant, currency and compatible terms into one purchase line before calculating packs. Check the same pack size, minimum, price and charges. Flag conflicts for review. Keep all contributing offers. Extra pack units do not represent extra project demand. Use the full actual ordered quantity for incoming stock, then recalculate the remaining shortage. Bind confirmation to the current demand and offer revisions. A duplicate purchase preview must be refreshed if another order has changed coverage.

**Offline recheck.** All 46 Shopping cases, 106 prior schema cases, 41 example exchanges and five transfer examples passed. A temporary SQLite exercise split four units into three usable and one damaged. Replaying in reverse order added nothing. A repeated return reference counted once. A distinct second return counted separately. A conflicting retry and an excessive return were rejected. Allocating five plus four or six plus three units cost 1,450 in both cases. Allocating nine twice was rejected. These checks simulated the rules without a live service.

#### Shopping interface

The [interactive demo](design/demos/shopping-folio/Pinbin.html) uses a desk clock and a plant monitor. Needs combines quantities across both projects. Open a part to see the calculation, compare offers or inspect an incoming order. Offers compares exact matches with known shipping costs and separates alternatives. Orders shows partial receipts, damage, replacements and refunds. Back restores the previous selection and scroll position.

Review clarified stock labels, delivered prices and replacement counts. Offers now shows the seller and pack size beside the lowest known total with shipping. Unknown shipping excludes an offer from this price. The owner requested no column headers in Needs and Offers. Each row shows the quantity to buy, stock status or price with shipping. Shopping tabs have a minimum touch area of 44 × 44 pixels. Chromium checks covered Paper and Graphite at 320, 390, 728 and 1100 pixels with simulated touch and keyboard navigation. Fictional data only. No live agent, purchasing, physical phone test or application changes. The owner approved Needs, Offers and Orders on 2026-12-20. Implementation remains unauthorized.

#### Parts, orders and stock

```text
parts rev@revisions name category manufacturer? model?
part_versions rev@revisions part@parts variant? markings? identification:unknown/proposed/confirmed
contacts id version@part_versions local_key label? side? position:json? U(version,local_key)
locations rev@revisions name parent@records?
stock_lots rev@revisions version@part_versions unit label?
copies rev@revisions lot@stock_lots tag? condition?
orders rev@revisions supplier order_ref? ordered_on:day? currency? status:draft/ordered/closed/cancelled
order_lines id order_rev@orders line_key version@part_versions? description packs:qty units_per_pack:qty? unit? offer@offers? total_minor:int? U(order_rev,line_key)
order_allocations id line@order_lines offer@offers amount:qty U(line,offer)
delivery_lines id source delivery_ref line_ref order_line@order_lines? amount:qty received_on:day? change@change_groups U(source,delivery_ref,line_ref)
receipt_lines id delivery@delivery_lines split_ref lot@stock_lots amount:qty issue:wrong/damaged? U(delivery,split_ref)
stock_movements id change@change_groups lot@stock_lots copy@copies? amount:qty from_location@locations? from_build_part@build_parts? to_location@locations? to_build_part@build_parts? kind:opening/receipt/identify/transfer/fit/remove/consume/return/correction receipt@receipt_lines? return_of@receipt_lines? return_ref? corrects@stock_movements? occurred_on:day? reason U(return_of,return_ref)
reservations rev@revisions requirement@requirements lot@stock_lots location@locations copy@copies? amount:qty state:active/released/fulfilled
stock_uncertainties rev@revisions lot@stock_lots location@locations? copy@copies? amount:qty? reason source@revisions resolution@revisions?
```

- A lot fixes the stock unit and physical variant. Use movements for location. Group balances by permanent identity across revisions. Preserve the revision used at the time. Location parents must be locations without cycles. A copy belongs to one lot for life. Keep the same permanent lot identity when its description changes. Distinct hardware variants cannot share a balance. Use the smallest practical unit for divisible supplies, such as a millimeter. Line totals use nonnegative minor currency units and require the order currency.
- Each side of a movement references at most one location or build part line. At least one side is required. Opening stock and receipts have only a destination. Consumption and supplier returns have only a source. Transfers move between locations. Fitting and removal move between a location and a build. A correction references a prior movement in the same lot and adjusts the affected balance without erasing history. Keep receipts and movements immutable and tied to saved groups. Require a receipt reference only for receipt movements and a correction reference only for corrections. A corrected receipt retains its original identity.
- Fitting requires a source location and destination build part line. Removal requires the reverse. Derive the build revision from the line. Match the lot, unit and any named copy. Split movements across lines and save them together. Track fitted balances by permanent build ID and stable line key across revisions. Reject quantities above the line requirement or removals above the fitted balance. Keep the original line reference for history. A changed role needs a new key. Reconcile any remaining balance before retiring a line.
- An identification movement assigns one previously anonymous unit to a copy at the same location or build. Debit the anonymous balance and credit that copy together. All copy movements have amount 1. Disallow duplicate identification, negative balances or one copy in two places. Changing the description of a copy cannot add stock.
- Record actual units received. The sum of initial receipt movements must equal the receipt line amount in the same lot. Match source and delivery identifiers across agents. Missing or ambiguous identifiers require clarification before posting a receipt. A purchase alone adds nothing.
- Count only current active reservations and unresolved uncertainties. A named copy must match its lot and location. A missing uncertainty amount means the affected quantity is unknown. Validate available units inside the write transaction. Update reservations with the matching movement. A reservation is never a second stock deduction.

#### Plans, physical builds and work reports

```text
projects rev@revisions name goal stage? constraints_text? next_step?
plans rev@revisions project@records title description?
requirements id plan@plans line_key purpose version@part_versions? amount:qty unit U(plan,line_key)
builds rev@revisions project@records plan@plans? label reported_state:unknown/started/complete/dismantled
build_parts id build@builds line_key requirement@requirements? version@part_versions? lot@stock_lots? copy@copies? description amount:qty unit U(build,line_key)
work_reports rev@revisions build@builds reporter@actors wording reported_at:time? original_date? precision:unknown/day/range work_start:day? work_end:day?
connections id plan@plans? build@builds? connection_key purpose color? U(plan,connection_key) U(build,connection_key)
connection_ends id connection@connections ordinal:int requirement@requirements? build_part@build_parts? instance:int? contact@contacts? unknown_detail? U(connection,ordinal)
programs rev@revisions name language? file@assets
configurations rev@revisions name program@programs? settings:json
installations rev@revisions build_part@build_parts program@programs? configuration@configurations? report@work_reports
```

- Each project reference must identify a project. No plan, physical build, program or guide is required to create one. A plan or build revision owns its line rows. Keep line keys stable when carrying the same line forward. A linked plan must belong to the same project. A build part may differ from its proposed requirement. Never assume a planned version was installed. An identified copy implies a matching lot, variant and amount 1. Confirmed stock use requires a matching movement. Repeating a build description must not move stock again.
- A connection belongs to exactly one plan or build revision. Preserve its connection key across revisions of that plan or build. Never reuse a retired key for a different link. Require at least one endpoint. Endpoints use only lines from that revision. For repeated components specify an instance from 1 through the line quantity. Check the contact against that line's exact part version. Require an explanation for missing line, instance or contact data. Incomplete links cannot establish physical placement or readiness. Never treat a label alone as proof of contact identity.
- Work reports retain original dates. Unknown dates leave both calendar fields empty. A day has only a start. A range has ordered inclusive dates. Never assign the entry date as the work date. Installation reports must refer to the same build and preserve unknown software versions. Completion and verification are independent.

#### Knowledge, claims and checks

```text
knowledge rev@revisions title body
sources rev@revisions title locator? file@assets? accessed_at:time? edition?
observations rev@revisions subject@revisions reporter@actors description observed_at:time? conditions? sample@copies?
claims rev@revisions subject@revisions statement basis:documented/assumed/reported/tested electrical:json?
evidence_links id subject@revisions evidence@revisions stance:supports/conflicts context? U(subject,evidence,stance)
rules rev@revisions code description
checks rev@revisions subject@revisions rule@rules method mandatory:flag action? scope@revisions? mode?
check_results rev@revisions check_rev@checks outcome:pending/passed/failed finding conditions? sample@copies?
check_inputs id result@check_results input@revisions connection@connections? role U(result,input,role,connection)
invalidations id result@check_results cause@revisions reason change@change_groups U(result,cause)
```

- Pinbin controls rule definitions and mandatory checks. Every source has a locator or file. A rule revision identifies the exact rule version used. Each finding cites the exact subject, check, rule, relevant part, configuration and evidence revisions through its inputs. Require applicable evidence for a pass and known sample and conditions for a physical test to support it. Store unsupported findings as unresolved. Keep opposing evidence and prior results.
- For a wire-specific input, require the connection to belong to the exact plan or build revision in `input`. When the connection is absent, the check depends on the entire input revision. Enforce unique `(result,input,role)` for these whole-revision rows separately.
- Compare connections by stable key across revisions. Compare actual endpoint identities, contacts, instances and other relevant inputs, not revision-local row IDs. Invalidate affected checks when a link changes or disappears. Keep unrelated results applicable only when all their dependencies are demonstrably unchanged. If matching is uncertain, recheck the full affected scope. Preserve the original evidence links.
- Require action, scope and mode together on each action-specific service check. Use the [electrical facts](#electrical-facts) format for structured claims. Index source membership across projects as well as check inputs.
- Index inputs in reverse so a changed record locates affected findings. A relevant change, including new conflicting evidence, invalidates affected results in the same transaction. Derive “Needs rechecking” from invalidations. Keep the original outcome for history. A new review produces a new result. Recompute the required inputs from current records when accepting a finding. Do not rely solely on dependencies supplied by the agent. Missing mandatory coverage, conflicts, failures and stale results block readiness. No editable ready flag.

#### Files, presentation and extensions

Follow the [model dependency rules](#model-dependency-discovery) for derived relationships. For [physical models](#wiring-and-models-architecture-review), keep the immutable JSON in the existing model asset. Use existing revision relationships to track referenced part models and evidence for access checks and invalidation. Derive dependencies from the validated file and reject conflicting links. Preserve embedded references on restore. Do not create a second editable set of connection rows. No new tables are required.

```text
file_objects id storage_key bytes:int digest_algorithm digest restricted:flag U(storage_key)
assets rev@revisions file_object@file_objects media_type private:flag release@decisions?
asset_links id subject@revisions asset@assets role view? orientation? origin@revisions? U(subject,asset,role)
models rev@revisions subject@revisions dimension:2D/3D asset@assets status:draft/accepted assumptions?
documents rev@revisions subject@revisions title purpose
blocks id document@documents ordinal:int component component_version:int content:json U(document,ordinal)
block_inputs id block@blocks slot target@revisions U(block,slot)
property_definitions rev@revisions name meaning value_type:text/integer/decimal/boolean unit? source@sources
property_values id subject@revisions definition@property_definitions value:json source@revisions basis:documented/assumed/reported/tested
relationship_types id name from_kind to_kind U(name,from_kind,to_kind)
relationships id type@relationship_types subject@revisions target@revisions purpose? amount:qty? unit? source@revisions?
```

- Store nonnegative byte counts and verify file integrity before linking. Never reuse a storage key for different bytes. Restoring an asset can point to the original immutable file object. Only assets can expose file contents. A private asset needs a grant for that exact revision. Photos are private by default. Mark their file objects restricted. Keep original photo angles and scale evidence with their sources. Appearance approval is separate from electrical checks.
- A restricted file keeps its access limit across aliases, downloads, restores and fallback viewers. A private asset cannot point to an unrestricted object. Reject broader access to restricted bytes unless the owner explicitly approves release for that exact file, destination asset revision and audience. Link that decision through `release` to the approved preview for the creating change. Check scope and current access on every read. A release never unlocks other references. Reuse the same bytes under unchanged restrictions without copying them. A restore cannot copy approval to a new revision.
- Require positive component versions and ordinals, including connection endpoint ordinals. Check block names, input slots, content and allowed actions against Pinbin's component definitions. Read historical inputs at their saved revisions and display current warnings separately. File and block references never expand agent permissions.
- Validate one scalar per property value against its definition. Represent exact decimal values as normalized decimal strings. Reuse matching definitions. Preserve conflicting values with their sources. Pinbin controls relationship direction and allowed kinds. Require both quantity and unit or neither. Relationships cannot change stock quantities, grants or verification state.

### Rules for reading and writing

- Use [foreign keys](https://www.sqlite.org/foreignkeys.html) to prevent broken references. Enable and check enforcement on every connection. Require unique record and revision pairs. A current revision must belong to its own record. Archive records that have history instead of deleting evidence or shared parts.
- Keep fixed revision links for evidence, approvals and past builds. Resolve current links for browsing. Never silently replace a historical version with a newer one. A plan with no confirmed link to a physical build stays a plan.
- Derive owned and free stock from movements. Moving a reusable unit from storage to a build keeps it owned but removes it from free stock. Consuming a unit reduces ownership. Release the matching reservation when recording use. Exclude overlapping reservations and uncertainty only once. If overlap is unknown, return a conservative confirmed quantity or mark availability unknown. Do not infer use from a plan.
- Require a unique delivery identity and delivery line within its source. Keep order lines separate from delivery lines. Flag ambiguous matches before adding stock. Correct mistakes with linked movements. Never replace a stock total from an older revision.
- Check current permissions before returning any result, including a retry. Match the request reference and original content before checking for stale revisions. Return saved groups unchanged. For each new group, validate permissions, preview scope, affected revisions, available stock and dependencies again inside one transaction. Save the changes, affected check states and group result together. Bind a consequential preview to one request. A pending group with an interrupted worker requires recovery from the saved outcome before another attempt.
- Index common lookups by part version, stock location, project, revision, affected check input, delivery line, request reference and recording time. Use the same calculations for MCP and the app. Add further indexes only after measuring representative queries. Every extra index adds storage and write cost.

### Files, backups and upgrades

Store large files in a private folder beside the database. Validate and finish each immutable file before committing its database link. A failed write may leave an unlinked file. Remove it only after checking active uploads, retained revisions and backups. Access checks apply to file downloads too.

Create a [consistent database snapshot](https://www.sqlite.org/backup.html) and copy every file referenced by that snapshot. Protect those files from cleanup until the backup finishes. Verify the file list and integrity checks through a separate restore before replacing live data. A backup restore is different from correcting a workshop record.

Track the database format version. Before moving existing workshop records, test the conversion on an isolated copy. Compare quantities, links, history, file integrity and unresolved records. Preserve the original and a recovery path. No migration is authorized by this design.

### Design checks before implementation

1. Receive five interchangeable units. Identify one copy, reserve it and fit it into a build. Expect five owned and four free. Correct the receipt to four. Expect four owned and three free. A second report of the same delivery adds nothing.
2. Save an owner report with no plan, unknown parts and no guide. It must remain readable without inventing inventory changes, wiring or passed checks.
3. Change a specification during a review. Reject an outdated result for current use. Preserve its evidence and mark only affected checks for review. Restoring the old specification cannot restore a previous pass.
4. Interrupt a submission after one independent group commits. A different authorized agent can retrieve the saved result and recover the unfinished work without duplicating stock, reusing approval for new work or receiving private photos.
5. Restore a backup in isolation and open a historical document with an unavailable viewer. Keep the original file, revision references, current warnings and evidence gaps accessible within the viewer's permissions.

### Schema scenario review

**2026-12-19 · Design exercise.** Compared the field dictionary and written rules with five fictional cases. Used in-memory arithmetic, key comparisons and example references. No database, live agent transfer, backup restore or viewer was run. The findings describe the draft before correction. The five expectations above remain implementation tests.

| Case | Finding in the original draft | Agreed handling |
| --- | --- | --- |
| 1. Stock correction | The counts worked on paper. Five received, one tagged and fitted, then a correction down to four gives four owned and three free. The delivery key distinguishes a duplicate from a second shipment. But two identical units fitted to the same build in different roles admit two equally plausible assignments. A movement identifies the build, not the part line. | Link fitting and removal to the exact build part line. Check build, lot, copy and quantity together. Split a movement across lines when necessary. Reuse the existing line key across build revisions. This adds entries but removes guesswork during repair. |
| 2. Incomplete history | A project, build and report can store “finished last weekend with spare parts” without a plan, part list, exact date or guide. Required content fields were sufficient. | Keep these fields optional. The completion report alone changes neither stock nor verification. No extra table needed. |
| 3. Changed specification | Revision references distinguish an old specification from its restored copy. Two wire checks on the same plan revision cannot identify distinct connection rows through the current input keys. Depending on the whole plan forces wider rechecking. | Add a stable connection key within each plan or build and allow a check input to name the exact connection alongside its parent revision. Compare endpoints across revisions. Recheck the whole affected scope if any dependency is uncertain. This costs more tracking but avoids repeating unrelated reviews. |
| 4. Interrupted handoff | The saved group is discoverable. The request names agent A and its approval. Agent B cannot act as A. The draft does not settle who finishes a pending group if A loses access. | Let Pinbin resume the original group only while the original authority and preview remain valid. Otherwise close that group as rejected with a reason before accepting a replacement for unfinished work. Require fresh approval for consequential replacements. This can require another owner confirmation. |
| 5. Historical files | A sample document still resolved to its original file after a newer version appeared. The keys also allow two asset revisions with different privacy settings to reference the same bytes. Access checks on just one asset could miss this conflict. | Prevent a new reference from widening access to private bytes without explicit release. Apply this rule to restores and alternative viewers. Keep file reuse for unchanged permissions. Test denied access and missing viewers separately in an isolated restore. |

**Scope and complexity.** Keep the separation between files and asset revisions, and between requests and their groups. Those distinctions support history and partial recovery. Prefer precise links and service rules over new subsystems. The owner adopted all four fixes. The field dictionary incorporates them. The revised schema is the design baseline. Implementation tests remain pending.

**Additional acceptance cases for implementation**

- Fit two identical units from the same lot to different lines. Revise the build description and remove one. Only the selected line loses its fitted unit.
- Change one of two independent links. Only the affected check needs rechecking. Reject an input naming a connection from another revision. If endpoint identity is unresolved, require the wider review.
- Revoke agent A’s access after the first group commits. On recovery, keep the first result and reject the pending group without effects. Agent B must obtain fresh approval for a consequential replacement.
- Restore a historical document with a missing viewer. Deny a broader alias to private bytes without release. An approved release for one destination must not grant access through another.

### MCP recovery stress test

**2026-12-19 · Design exercise only.** Used fictional stock and a small in-memory model. These results describe possible implementations of the draft, not the current server. No live MCP calls, real writes, agent transfers or cross-provider tests were performed.

**Simulated cases**

- **Interruption.** Start at zero. Add one unit, save the request result, then reply. Interrupt before or after each stage and retry the same reference once. A crash between saving stock and saving the result produced two units when the retry relied on the result alone. Saving both together left one unit at all three interruption points, including a lost reply.
- **Concurrent requests.** Two agents each check the reference, check the same starting revision and then write. Enumerate all 20 ways to order these six actions while keeping each agent’s steps in order. With separate checks, 12 orders allowed both writes for the same reference. The same 12 allowed two different edits based on the same revision. Rechecking both conditions as part of the write prevented double success in all 20 orders for each case. These counts describe the model, not failure probabilities.
- **New reference after a refresh.** Report the same one-unit shipment line twice under different references, each with a fresh stock revision. Request references alone allowed two units. Matching the shipment and line recorded one. Legitimate separate deliveries against the same order line must remain possible.

**Handoff cases reviewed on paper**

| Interruption | What the next agent can establish | Gap or required behavior |
| --- | --- | --- |
| Reply lost after creating a record | The new record ID may be unknown. The original draft required it. | Safeguard 5 now requires lookup without the record ID. Never repeat a creation on a guess. |
| Two independent groups, first saved before interruption | A lost response hides the group results. | Return the saved result for the first group. Resolve the second group’s status before continuing. Never split dependent records. |
| Owner approved by voice but the first agent never submitted the decision | A preview alone cannot establish approval. | If the decision cannot be recovered, ask again before a consequential write. A saved success needs no new approval. |
| A dependency changes after preview or while switching agents | The original preview no longer covers the current consequences. | Stop the new write, refresh the preview and obtain approval again. A retry of an already saved change returns the original result. |

**Decision.** The owner adopted safeguards 4–6 in [MCP safeguards for shared records](#mcp-safeguards-for-shared-records). These requirements add storage and coordination. They reduce duplicate updates and repeated owner questions. The behavior of a live server under crashes, concurrent writes and changes of agent still needs testing.

### Paper exercise · 2026-12-19

Two independent agents designed new fictional projects. Two fresh agents received the framework rules and compact copies of the saved records, without the authors’ conversations. A fifth agent checked both batches together. All used the same model. This tested reasoning about records on paper. It did not test a live MCP server, different model providers, rendering or hardware.

Both projects started from snapshot S1. It listed one free controller with display (C1), button (B1) and sounder (Z1). No reservations were authorized.

| Project | What the next agent recovered | Proposed continuation |
| --- | --- | --- |
| Desk Flag | Silent visitor sign, one press to change status. The BUSY and AVAILABLE sketch used distinct shapes and words. Only the sketch passed the color check. No build. Omitting the sounder does not establish silence. | Ask which state to show at startup. Keep the decision open and leave inventory unchanged. |
| Box Count | Count boxes once per press and reset per order. A bench sample labeled C1+B1 with program p1 passed ten presses. The owner later reported completing a unit with a different button and intermittent double counts. The actual program and controller are unknown. The bench result does not verify the finished unit. | Ask what happened on the last reset. Preserve the reported fault, unknown cause and missing evidence. No guide or new physical test required. |

**Outcome.** Both authors used P1 for different projects and D1 for different record types. S1 could not establish current availability. The phrase “last weekend” lacked a report date. These findings led to the [three agreed safeguards](#mcp-safeguards-for-shared-records). The sketch, bench test and reported failure also illustrate why checks need separate subjects, revisions and evidence. The paper descriptions required no new controls.

## Folio identity (approved)

- **Temporary logo:** Plain `Pinbin` set in bold `Instrument Sans` (the header font) in Folio red (`var(--r)`), replacing the older [wordmark](design/wordmark.svg) until the owner designs a new logo.
- **Themes & typography:** Off-white **Paper** and dark **Graphite** themes, high-contrast type, restrained red accents, precise rules, purpose-built icons, and crafted orthographic 3D / Front / Back / true flat Side part models. Use `Instrument Sans` for display headings, `IBM Plex Sans` for reading, and `IBM Plex Mono` for technical values and identifiers. Keep motion purposeful and respect `prefers-reduced-motion`.
- **Avoid bloat:** No decorative dashboards, arbitrary statistics, excessive cards, or unused space. A large illustration is valuable when it supports inspection, learning, or assembly.

## Library and Tools scope

**Approved · 2026-12-20.** Start with a small set of essential electronics concepts and terms. Grow the Library with reusable techniques, practical explanations, interactive tools and examples linked to the owner's parts and projects. Keep project decisions with the project. The owner can explore saved material and use tools without an agent.

The agent researches, writes, verifies and links knowledge through MCP within the owner's authorization. Reuse existing entries. Save explanations with lasting value selectively. Automatically saving every conversation would make useful answers harder to find. Pinbin stores, organizes and displays the records and supplies tested tools.

**Four knowledge management rules approved · 2026-12-20.**

1. Reuse an existing entry when the meaning is the same.
2. Revise an entry when new evidence improves or corrects it. Preserve earlier versions.
3. Create an entry only when the knowledge has lasting value.
4. Keep project-specific decisions with the project and link them to the relevant Library entries.

### Starter knowledge

**Five groups approved · 2026-12-20.** These groups define the starting content.

1. **How does electricity work?** Voltage, current, resistance, power and Ohm’s law.
2. **What does this part do?** Resistors, capacitors, diodes, LEDs, transistors, switches and microcontrollers.
3. **How do I connect things?** Pins, ground, polarity, series and parallel connections, breadboards and perfboards.
4. **How do I build and test?** Soldering, multimeters, continuity, reading diagrams and datasheets.
5. **What can go wrong?** Short circuits, overheating, incorrect voltage, battery safety and static electricity.

### Starter tools

**Five tools approved · 2026-12-20.** Each tool is visual, interactive and usable without an agent. Apply the [shared tool rules](#tools). The initial set limits development, verification and maintenance work.

1. **Resistor colour reader.** Read the value from the bands or show the bands for a value.
2. **Ohm’s law calculator.** Explore voltage, current, resistance and power.
3. **LED resistor calculator.** Calculate a resistor value for an LED under stated conditions.
4. **Voltage divider calculator.** Explore how two resistors affect the output voltage.
5. **Unit converter.** Convert between compatible electronics units.

**[Three-tool demo](design/demos/tools-folio/Pinbin.html) · interfaces approved.** Try any two known values for one ideal resistor, find the calculated resistance and power for one LED, or convert units within six quantities. Reset restores the example for the selected inputs. Review clarified conversion direction, LED limits and the two separate leads. The demo uses local examples and a direct theme switch. Library navigation and linked workshop records are outside this prototype. Calculations are illustrative and cannot establish safety.

### Starter tool catalogue

The [components discovery example](design/mcp-v1/tool-discovery.example.json) is the normative v1 catalogue. Return each definition through `discover(topic="components", version="1")` using ordinary paging. The definition name is the exact `content.tool`. Version "1" maps to integer `content.tool_version` 1. Component and component version stay `tool` and 1. The optional definition field `tool_schema` is required for every calculator and reader. It contains the complete resolved input schema, units, bounds and an example. Apply the description's additional constraints, including representable resistor values and supply above LED forward voltage. Reject unknown names, versions, fields and unsupported inputs. No agent formulas.

Send flat scalar content. An independent example has `example:true`. A linked field uses its exact field name as an input slot from `inputs` and an exact revision. Omit the corresponding literal. Resolve one accessible scalar of that quantity from the linked record with the specified unit (converter uses `from`). Reject duplicate, ambiguous, missing or mismatched sources. A linked block omits the example flag. Validate a temporary resolved copy with the example flag set, retaining recorded provenance separately. Never silently replace a restricted value. Clear affected results on invalidation. Limits describe accepted inputs only. They are not component ratings.

### Library navigation

**Three principles approved · 2026-12-20.**

1. One search covers concepts, techniques and tools.
2. Open any tool directly without first reading an explanation.
3. Open relevant explanations and tools from parts and projects. Back restores the previous view, scroll position and focus.

**Library & Tools interface approved · 2026-12-20.** The [Library demo](design/demos/library-folio/Pinbin.html) searches tools and topics together. The voltage divider example links Kadran and its planned resistors. It assumes no output load. It does not establish hardware suitability. The four-band reader supports a subset of colours and reverse lookup. The other three tools, complete starter content and full workspace navigation are outside this demo.

Review clarified the resistance units and selected band and reduced scrolling on phones. Chromium checks covered keyboard return, simulated touch, search, calculations, invalid inputs and reset at 320, 390, 728 and 1100 pixels in both themes. No physical phone or live workshop tests. The approval covers the demonstrated layout, four-band reader and voltage divider calculator. The separate three-tool demo is also approved. No implementation is authorized.

## Shared Folio UI Kit (approved)

Reference demos: [desktop](design/demos/folio-kit/Pinbin.html) and [phone](design/demos/folio-kit/Mobile.html).

- **Navigation & tabs:** Four primary workspaces (`Inventory`, `Projects`, `Shopping`, `Library`). Primary (`16px`) and secondary (`15px`) tabs share the same 4px red active bar, muted-inactive / ink-active hierarchy, full horizontal baseline on desktop and phone, and ARIA arrow-key navigation with roving `tabindex`. Open each destination on its own page with a clear `← Back` restoring filters, scroll, and focus.
- **Header `Settings` utility:** The header utility button is **`Settings`** (opening a dedicated Settings page with `← Back`, Paper/Graphite theme switch, currency, measurement units, and MCP server status).
- **Search, Filter, Sort & anchored menus:** One anchored menu replaces every native `<select>` across Pinbin (Filter, Sort, Project selector, Band colours), clamping strictly to `#work` bounds, supporting cycling typeahead, keyboard navigation, and focus return. On desktop, Search expands (`flex: 1`, up to `460px`) beside Filter and Sort. On phone (`<= 680px`), Search fills the space beside Filter and Sort and hides them to expand the live input + close button in the same single row (`64px`, zero height jump).
- **Controls & cues (readable without hover):** Graphite for primary buttons, grey for secondary buttons, red for destructive buttons. Use `→` for destinations, `⌄` for inline expansion, underlined inline definitions, and underlined external links with an external icon. Give actions and inputs visible boundaries (≥44px touch targets on phone; ≥16px input font size). Use high-contrast ink (`var(--i)`) for `:focus-visible` so focused neutral controls never read as destructive red.
- **Warnings & provenance:** Safety warnings pair a warning icon, `Warning` label, red accent, and soft tint (never colour alone). Non-interactive provenance cues (`Maker datasheet`, `Seller listing`, `Your test`, `AI draft`, `Unverified`) use a flat left accent and icon so they never look like buttons.
- **Mobile demo verification:** Every `Mobile.html` demo must constrain menus, toasts, and dialogs to `#work`'s `390px` frame when viewed inside a desktop browser, and automated Chromium checks must verify frame containment.

## Design principles for every Pinbin screen

- **Design from the task.** Pinbin's existing workflows are optional references. A proposal can replace the entire sequence, including where a task starts and ends. Judge it by how well a beginner can complete the task, understand risks and recover from problems. Explain what to keep or change and why. Preserve approved decisions until the owner approves a replacement.
- **Be consistent.** Compare appearance, behaviour, timing, position, and feedback across Pinbin. Controls that make the same promise must respond predictably. Different content can require a different appearance, such as colour samples in a menu. Keep the interaction the same. Allow a behavioural exception only as a last resort, and explain why.
- **Keep model controls inside their viewer.** Leave room for part names and board markings.
- **Keep related actions together.** Place controls near what they change and keep the result easy to see. A menu opens next to its trigger; an inline expansion opens predictably underneath. Do not scatter related actions or hide them in another menu just to group them.
- **Preserve useful structure.** Judge each boundary in context. A subtle divider helps the eye follow a row. A critical warning must stand out from ordinary text and links without relying on colour alone.
- **Make consequences clear at a glance.** Before a tap or click, the user should be able to tell what is interactive and what will happen—for destinations, settings, saving data, and destructive actions. Check without hover.
- **Design the whole hierarchy.** Give the most important content and actions the most emphasis. A secondary control must not overpower the main choice it supports.
- **Keep essentials visible and details easy to find.** Make good use of space at each screen size. Avoid nested controls for simple choices. Use a divider only where it clarifies a boundary that spacing and alignment leave unclear.
- **Use available space for the task.** Let models, diagrams and lists use the available width and height. Fit the subject to its frame. Keep text lines short enough to read comfortably.
- **Keep the view stable across Pinbin.** Assume hands may be busy. Keep the model, controls and selection in place as content changes. Fit the key result in view. Let longer lists scroll separately when necessary. Avoid extra actions and show only essential text. Keep safety warnings visible.
- **No unnecessary descriptions.** Do not add explanatory helper text, UI narration ("Drag to turn", "Tap again to clear", "Routine edits save directly"), redundant captions under self-explanatory badges, or demo-only disclaimers. Demos should represent the real end UI; state any omitted prototype pieces in chat, not inside the screen. Keep text only when it is genuinely necessary for a novice to understand the electronics, physical action, or safety risk.
- **Make the workshop enjoyable to use.** Use Folio's physical details, models, and interaction feedback to make the task easier to understand and satisfying to perform. Keep the task central.

## Required design review before presenting work

Apply this process in every thread, including revisions to earlier designs. Automated tests cannot replace design judgment.

1. State the user's task. Inspect the rendered screens together on desktop and phone, in both themes. Follow the task from entry to return. Try touch and keyboard, including without hover. Check active, selected, expanded, empty, and error states where relevant.
2. Critique your own work against every question below. Inspect the complete composition before operating it. For each type of control, pick two examples (including one in another workspace when available), predict their response from visible cues, operate both in sequence, and compare where content opens, what moves, how selection or cancellation works, what persists, and where focus returns.
3. For a substantial proposal (new screen, changed workflow, or change to shared controls/hierarchy), ask a separate agent for an independent review. Give the reviewer the task, principles, and rendered work. Withhold your reasoning, self-review, and preferred outcome. Ask for a judgment of the whole composition, a direct comparison of equivalent interactions, and concrete weaknesses with their effects. If unavailable, state the gap and keep the proposal in draft.
4. Check the findings and fix clear flaws within the authorized scope before presenting. Recheck affected states and the whole journey. Get another independent review if changes substantially alter the design. Never leave routine quality checks to the owner.
5. Briefly report what both reviews covered, what changed, and what remains unverified. For a genuine trade-off, explain the options, costs, and recommendation. Review does not grant approval to implement or deploy.

| Check | Question |
| --- | --- |
| Consistency | Do equivalent controls make and keep the same promise about what happens, how, and where? |
| Hierarchy | Does the most important content or action stand out first? |
| Clarity | Can the user predict the effect of each action before taking it? |
| Discoverability | Can the user find the main functions without guessing? |
| Efficiency | Can the user complete the task without wasted space, steps, or lost context? |
| Visual noise | Does each line, label, colour, and control help the task? |
| Beginner experience | Can a first-time user understand the terms, next action, result, and risks? |
| Physical context | Can the user match each control to the correct part, side, and feature with the available evidence? |
| Accessibility | Can the user read, reach, and operate the controls in both themes, at each size, by touch and keyboard? |
| Enjoyment | Do the models and feedback make the task easier and more satisfying? |

## Decisions by workspace

**Inventory review.** The owner requested five changes to the existing design. The [updated demo](design/demos/inventory-review/Pinbin.html) uses available and owned counts, moves Needs model to Filter, keeps bins visible with drafts, separates resistor values and aligns controls with Shopping and Library. The counts of 4, 3 and 3 are fictional. No real stock was split. Review also corrected stray lines on the leads and made room for more filter options. The owner approved the revised Inventory interface. No application changes.

The original demo remains available for comparison. See the [combined demo](design/demos/inventory-mcp/Pinbin.html) ([phone](design/demos/inventory-mcp/Mobile.html)). Keep the [earlier demo](design/demos/inventory-folio/Pinbin.html) for comparison. The demo keeps model inspection, shows project use without quantity controls and separates display choices from server status. It uses a sample photo illustration and sample server status. The currency and unit menus preview choices only. No live MCP connection or physical phone test yet. The MCP decision supersedes their workshop editing controls, including those copied into earlier demos. Keep the originals for comparison.

| Area | Status & intended experience |
| --- | --- |
| [Inventory](design/demos/inventory-review/Pinbin.html) | **Workspace and revised design approved.** ([phone](design/demos/inventory-review/Mobile.html)). Search, sort and filter in grid or list view. A project link alone does not establish an allocation. |
| [Part details](design/demos/inventory-mcp/Pinbin.html) | **Approved.** ([phone](design/demos/inventory-mcp/Mobile.html)). Full page shared by phone and desktop, restoring filters, scroll, and focus on return. Crafted 3D, Front, Back, and true flat Side models (zoom preserved across views). Start with no selected pin; selecting again clears it; mirror physical pin edges (e.g., XIAO Left/Right) with graphite selection + red model callout. Always-visible `Warning · Before use` banner; provenance inside Details; read-only stock and project use. Compare saved photos and model drafts here. Send changes and approval through the agent. |
| Settings | **Approved.** (in [folio-kit](design/demos/folio-kit/Pinbin.html) & [read-only demo](design/demos/inventory-mcp/Pinbin.html)). Header `Settings` button opens a dedicated Settings page with `← Back`, Paper/Graphite theme switch, display currency and units. Show MCP server status separately. Only the agent changes shared workshop settings. |
| [Projects](design/demos/projects-folio/Pinbin.html) ([phone](design/demos/projects-folio/Mobile.html)) | **Approved for the list, project page and return from a part.** Show the project name, description and stage. Keep the next step in Overview only. Show two key parts from the project by default. When a finished-product model exists, show it in place of the pair and add a Model tab in project details. Keep Overview, Parts, Checks and Notes in both cases. Back restores the original row, tab, scroll position and list filters. The Parts tab separates assigned quantities from free stock and flags shortages. Unlinked requirements use outline drawings and show no stock count. Expand a check to see its method and evidence. Notes retain observations. Chromium checks covered both themes and simulated touch. Physical phone testing remains open. Projects now opens the approved read-only part view. Stock shows which projects use a part and which only link to it. Return from Settings to the same part tab. The combined demo uses sample records. It has no live MCP connection. Wiring and Build Guide require separate review. Agents create and update projects. Support goal, progress, constraints, next steps and program through MCP. Distinguish saved code from the version reported on the board. Keep intent, requirements, constraints, parts and availability, wiring, assembly, firmware, configuration, checks, build progress, problems, and lessons together. Preserve context when moving to a part or explanation and back. |
| Wiring and project documentation | **[Four interface principles and five interaction rules](#wiring-interface-principles) and architecture approved.** The Wiring and Models layout is approved. All four [Project Documentation](#project-documentation) rules are approved. The owner rejected [Workbench](design/demos/workbench/Pinbin.html) and [Kadran assembly](design/demos/kadran-assembly/Pinbin.html). Project-specific modes and simulations added learning overhead. The [earlier guide](design/demos/wiring-folio/Pinbin.html) is unapproved. Keep diagrams and evidence useful independently of any guide. See [Agent-led workshop](#agent-led-workshop). |
| [Shopping](design/demos/shopping-folio/Pinbin.html) | **Scope and interface approved.** Shopping covers project needs, offers and alternatives. The agent can record purchases unrelated to a project directly through Inventory. Both workspaces share purchase history. Recording an order does not buy anything or increase available stock. Count only units actually received, once. Only projects the owner explicitly intends to build contribute to Shopping. Creating or exploring a plan alone does not count. All three shortage rules are approved. Pinbin automatically combines demand for interchangeable parts across those projects and counts each available unit once. Matching units still on order reduce the quantity left to buy, but cannot be used for a build until received. All four offer rules are approved. The agent researches and saves offers. Pinbin compares the total payable amount, including pack sizes and shipping. Distinguish exact matches from substitutes that need verification. Keep past offers and actual purchase prices for comparison. All four delivery rules are approved. Record only what arrived and keep the outstanding quantity on order. Recalculate unmet needs after cancellations. Track wrong or damaged items separately and exclude them from available stock. Update stock for returns and costs for refunds while preserving the original transactions. All four [database and MCP extensions](#shopping-database-and-mcp-review) are approved. The approved design covers Needs, Offers and Orders. |
| [Library](design/demos/library-folio/Pinbin.html) | **[Scope](#library-and-tools-scope) and [navigation](#library-navigation) and interface approved.** The [earlier proposal](design/demos/library-hierarchy/Pinbin.html) listed concepts only. The new demo includes tools in search. Lead with the explanation. Put observations and project examples under "In your workshop". Keep related concepts and sources inside the concept. Optional examples reuse supported controls driven by validated MCP records; show unknown readings explicitly; never invent measurements or run agent-supplied scripts. |
| Tools | **[Five starter tools](#starter-tools) and [shared behavior](#tools) approved.** The reader and divider interfaces are approved. The [Ohm’s law calculator, LED resistor calculator and unit converter](design/demos/tools-folio/Pinbin.html) are also approved. |

Historical visual references for Folio models and icons: [original Folio](design/demos/folio/Pinbin.html), [revised icons](design/demos/folio-icons/Pinbin.html), [Kadran study](design/demos/kadran/Pinbin.html), [inspectors](design/demos/inspectors/Pinbin.html). Earlier [prototype](design/prototype.html) and [notes](design/NOTES.md) are historical.

### Project models

The owner can ask their agent to create a 2D or 3D model of the finished product from photos the owner supplies. Store the model against the project version through MCP. Keep source images and uncertain details with the model. A visual match cannot verify assembly or electrical safety.

Use the same model in the list and details. A tap opens the project. A drag rotates a 3D preview without opening the project. Keep the list free of model controls. Offer rotation, flat views, zoom and reset for 3D in the Model tab. A 2D drawing stays flat. Without a model, omit the Model tab.

The demo uses a sample 3D clock for Kadran, a sample 2D drawing for Pocket dice and the sensor and display for Room monitor. These examples do not establish the appearance of the owner's hardware. Photo processing and MCP storage remain planned.

#### What a project model depicts

Keep the exact project revision as the model subject. Pinbin defines two depiction types from `models`. The [derived dependency links](#model-dependency-discovery) are separate. Use `depicts_plan` for one exact plan revision or `depicts_build` for one exact reported build revision. At most one of these links may exist per model revision. Other relationships do not establish what is depicted.

- Use the existing `attach` change for `relationships` with the model as subject. Save dependent changes together. Validate access, target kind, revision ownership and the same permanent project identity. Reject mismatches and competing links. A link change creates a new revision. Preserve prior references. Never silently move a link to a newer plan or build.
- Read `get` with `links` for the exact model revision. Use the linked version to identify a plan or reported build. A project-only model is an illustration. If the link cannot be resolved or disclosed, show only permitted content and make no claim about the depicted version. Flag conflicting records for review. Never infer identity from timestamps, filenames, similarity or model acceptance.
- A model of a reported build is still a representation. It cannot verify the physical build, wiring or safety. A change to the build leaves the earlier model tied to the version it depicts.

## Photos and models workflow

The agent guides photo collection. Storage and MCP operations remain planned.

1. Look for an existing model of the same version. Guide the owner one angle at a time for a loose, unpowered part (never dismantle a device): full front and back with consistent orientation, side height, angled view of hidden features, and close-ups of markings.
2. Allow partial sets. Store originals by part, physical copy, view, orientation, and measurement source with units—separate from the main model. Pinbin never forwards stored photos to an AI provider automatically.
3. On the owner's request, give their chosen agent access through MCP to selected photos, record, model instructions, revisions, and open questions.
4. Ask for missing angles or scale measurements. Compare original markings, connectors, and layout with maker documents to distinguish clones. Keep uncertain matches separate; record hidden details as unknown.
5. The agent submits a validated draft with sources and assumptions that renders all supported views (3D / Front / Back / Side) from one shared model. The owner compares photos and drafts in Pinbin. The owner asks the agent to request changes, accept an appearance or restore an earlier version.
6. Visual approval can never verify electrical behavior or clear a safety warning.

## Consequences and recovery

- Temporary choices (filter, view, pin selection) need no prompt or notification.
- The agent can make authorized routine edits directly. Before a consequential change, explain affected records, invalidated checks and recovery options. Obtain explicit owner authorization through the agent. Examples include purchases, receipts, deletion, model acceptance and reducing stock below the assigned quantity.
- Record every change with a stable ID, time, actor, short message and what changed. Allow agents to reference past versions and restore a revision as a new change. Preserve history. Recheck affected records on restore. Protect against accidental deletion.
- Detect stale writes from concurrent agents. Return the conflict for review instead of overwriting newer work. A retry must not duplicate changes, especially receipts. A batch must identify which items succeeded or still need attention.
- Workshop recovery goes through MCP. The owner can inspect history without making changes. No manual workshop confirmation dialogs or Undo buttons. Never treat confirmation as evidence of safety.
