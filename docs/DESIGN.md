# The design of Pinbin

This file holds the current direction, the look, the rules and the decisions. The plan from before the rebuild, the old app and all demos are in commit `63421cb`: `docs/`, `app/` and `docs/design/`. Its list of safety checks (S01 to S12) can still give ideas for new checks.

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

**Stage 1 is live since 23 December 2026, and the owner accepted it the same day:** “Looks good. It feels snappy, and it’s the same UI we’ve been using.” The owner was surprised by the ordinary photos of the parts that have no model. Their 3D and flat models come later, together with the owner. Stage 1 is the new package `pinbin/`.

- **Four tables, not dozens.** `changes`, `records`, `versions` and `stock`. A record is a JSON document of one kind (`part`, `buy`, later `project`), checked by [kinds.py](../pinbin/kinds.py). This replaces the database and the MCP contract further down, which were written before anything was built. Keep their safety ideas, not their tables.
- **One way to write.** The page now, and the agent later, call the same function in [store.py](../pinbin/store.py): one message, one unique reference, one or more actions that all succeed or all fail. A retry never counts twice. An edit conflicts only when somebody changed the same field. A count is the sum of its movements. Undo is a change too, and it keeps later work.
- **The page starts complete.** The server puts the records and the plans in the first script. There is no build step. The page never shows a spinner for its own records.
- **The drawing and planning code of the demos is now the engine** in `pinbin/static/js/engine/`. Two finished projects are in `pinbin/examples/`.
- **Records say what a part is. The engine says how it looks.** `shapes.js` ties a drawing and a 3D model to an id. A part without a drawing shows its photo.
- **The server refuses to start without protection.** It needs passkeys (`PINBIN_URL`), the Cloudflare sign-in, or `PINBIN_OPEN=1` on a computer that only the owner can reach. It keeps one copy of the database for each day with a change.
- **The import** read the old data once, and it is gone. The owner's records and the rewritten texts are outside the repository, in `~/.local/share/pinbin-next/`.
- **On a phone, a message lies on the picture.** At the bottom it covered the field that comes next. The browser test found this.
- **It replaced the old Pinbin at the same address.** The owner left that choice to the agent. One set of records cannot drift apart, and the owner has nothing to set up. Until the later stages, the old projects, glossary, bench, guest links and MCP are not available.
- **Live since 24 December 2026, 18:05 UTC** as `pinbin:share`: links that share a project or a part. To go back, use `compose.solder.yaml`. Then no shared link works, and nothing else changes. The copy from before is `backups/before-share-20261224.tar`.
- **Before that** `pinbin:solder`: the electrical checks for solder, and models that move again. Do not go back to `pinbin:audit`, `pinbin:app` or `pinbin:data` if you can avoid it: no model moves there. To go back, use `compose.audit.yaml`.
- **Before that,** as `pinbin:audit`: Bench, second round, the plain structure of the files, the backup file, Kadran as data, the app on the phone and the audit of the code. To go back, use `compose.app.yaml` (without the audit), `compose.data.yaml` (also without the app) or `compose.once.yaml` (without everything in this list). The older version has Kadran in its own files and also finds the new record of it, so remove that record first.
- **Deployment:** on the server, `~/apps/pinbin/compose.yaml` runs an image that is built there: `docker build -t pinbin:<name> .`, then `docker compose up -d`. The images `pinbin:stage1` and `pinbin:stage2` stay for going back. The records are in `data/`, with daily copies in `data/backups/`. **To go back:** `docker compose -f compose.old.yaml up -d` starts the old image with the old data in `pinbin-data/`. Changes made in the new Pinbin do not go back with it.
- **To run it:** `PINBIN_OPEN=1 PINBIN_DATA=<folder> python -m uvicorn pinbin.server:create_app --factory`. For a fictional workshop, first run `python -m tests.sample <folder> projects draft`. `tests/run_all.sh` runs all tests.

**Stage 2: projects with saved steps, live since 23 December 2026. The owner tried it on a computer and a phone and accepted it:** “Works well.” The app felt slow on the owner’s phone. The owner wants to work on that later, so it is open. Measure on a phone first: opening the page, choosing a step and turning the model. The projects look and work as in the approved demo. New is that Pinbin remembers.

- **A plan and a build are separate.** The kind `build` holds what the person did: the project, the variant, the done steps, the colors of the wires, and `building`, `built` or `apart`. A second try is a new build, so an old one stays in the history.
- **Nobody sets a state.** The list derives it: **Step 5 of 28**, **Built**, **Waits for parts**, **Taken apart** or **Not started**. The last step makes it built.
- **A mark shows at once and is saved in the background.** Without a connection it stays on that device, also after a new start, and Pinbin saves it later. If two devices mark different steps at the same time, both marks count. An open project looks for news every 5 seconds.
- **A done step is known by its title.** Two steps of one project may not have the same title, and a test checks that. If a later version changes the title of a step, its mark is lost in a build that is not finished.
- **A project with a done step holds its parts.** Other projects then warn. **I took it apart** frees the parts, and Undo brings the build back.
- **Resistors and breadboard holes** have their own help since 23 December 2026: [Find a resistor and Holes](#find-a-resistor-and-holes).
- Code: [projects.js](../pinbin/static/js/projects.js) (marks, states and words) and [project-view.js](../pinbin/static/js/project-view.js) (the picture).

**Stage 3: the agent’s side, built on 23 December 2026.** The owner tried it with their own agent on the same day. It suggested a room thermometer after a trial run and saved nothing. The owner asked to see such a plan in Pinbin, so drafts came next. The agent uses the same address as the old Pinbin, `/mcp`, with the same Cloudflare sign-in, so the owner has nothing to set up.

- **Five tools, one of them writes.** `guide`, `look`, `read`, `change` and `history`, in [mcp.py](../pinbin/mcp.py). `change` calls the same function as the page, so an agent’s change stands in the same history and can be undone. The history says “Your agent”. The old Pinbin had about 60 tools.
- **Try first.** With `try`, nothing is saved, and the agent reads the steps, wires, pins and checks as the person would. A change after its try needs no second search.
- **A project is a record now.** Night light and Knob timer became records with their layouts. Kadran followed on 24 December: [how a project for solder is made](#solder-project).
- **The server runs the page’s own code in Node** ([worker.js](../pinbin/node/worker.js), [agent.js](../pinbin/node/agent.js)). So the agent, the page and the checks cannot disagree. Only Pinbin writes a layout. A search takes about 3 to 20 seconds.
- **Pinbin refuses, with the reason in words:** missing or wrong data, a layout with a mistake, and every **Stop**. A project that lies on the desk keeps its layout and its done steps, so that the picture matches the desk. These rules are in [work.py](../pinbin/work.py).
- **A part record can say how the part fits:** the field `fit` has its legs, size, power and limits, from the maker’s page. Then any project can use it. Pinbin draws it as a gray block until it has a model. A part that says “details not checked” gives a **Check first** in each project that uses it.
- **New checks:** the power that a part takes, a 3.3 V part on a 5 V pin, 400 mA for everything together, 200 mA for all pins together, and what one pin gives to everything on it. A pin gives power if the program sets it with `pinMode`, `analogWrite`, `tone` or a servo. The program must name its pins, because Pinbin chooses them.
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
  - The page stayed empty after the update, because something between the server and the browser kept old program files for hours, although Pinbin said `no-cache`. Now each version of Pinbin has its files at its own address, `/static/v-…/`, so old and new can never mix. The browser can also keep them, so a page loads with far fewer questions to the server. A page that was open during an update loads again at the next step to another page.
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
- **Meshes of one thing with the same material are joined.** The originals stay out of sight for a tap, the flat sides and another wire color.
- **Steps, wires and checks are made once,** until something changes. The rows stay when only another one is chosen.
- **It looks the same.** Sixteen pictures from before and after differ in at most 11 pixels each. A test counts the pieces, so a new model cannot make it slow again without notice.
- **Not measured:** the owner’s own phone, and its connection. This server has no graphics chip, so the time that the chip itself needs is unknown.

Left for later: price comparison, calculators, a full glossary, models for more parts. There are no Look up pages. The old records stay unchanged on the server.

<a id="code-audit"></a>

**Audit of the code, 24 December 2026.** Nothing that the owner sees changed on purpose. The commits say what was wrong.

- **A project on the desk is safe in every way in:** also Undo, Keep, a new version of a part, and two changes at the same moment look again if the layout and the done steps stay.
- **Text that a person types is compared with what the field said when the typing began,** not with the newest record. Otherwise a change from another device is lost without a word.
- **What one pin gives and what it takes never add up,** because the pin is either high or low.
- **Mutation tests of the JavaScript did nothing** since the page became modules: the tests run them in a world of their own, and no mistake was ever on. `tests/js/load.mjs` passes it on now. If all mistakes survive, look there first.
- Projects for solder had no electrical checks. This was the most important gap. [They have them now](#solder-electricity).
- **For some hours, no model could be moved, also on the live Pinbin.** When the files got their new structure (`7769a9d`), the code for fingers and mouse got a file of its own, `gestures.js`, and nothing imported it. The owner found it. Every test called the functions behind the gestures, and none used a hand. Now `tests/browser/hands.mjs` drags, pinches and taps, and `test_the_page_uses_every_module` finds a file that nothing uses. **The lesson:** after moving code, use the page as a person does.
- **`pinbin/node/solder-planner.js` is not connected.** Only tests use it. Connect it when the agent may plan a new board for solder, or remove it.
- **A new layout takes 8 to 20 seconds.** Two searches at the same time would halve that, but they take two processors.

**Models, 23 December 2026.** The workshop has 145 parts, and 113 of them had no model. 51 of those had no picture at all. 44 now have a 3D model and a flat drawing, and 30 of these had no picture before. They need nothing from the owner, because their shape is standard: pin and socket rows, breadboards, capacitors, diodes, transistors, screws, posts, button caps, magnets, a battery, a small button, a chip, socket-to-socket wires and the distance sensor.

- **A family, not one model for each part.** `engine/parts/families.js` holds the flat drawing of each family, and `engine/models/families.js` its 3D model. A record picks one with its sizes, such as `{"ready": "pins", "n": 40, "long": 9.5}`. Never add a part there.
- **Sources of the sizes:** BusBoard BB170 and BB830, Vishay DO-41 and DO-35, onsemi TO-92, ElecFreaks HC-SR04, and the size in the name of a part. The row **3D model** says which parts have a typical shape only. Tests compare the sizes with the sheets, and each flat drawing with its model.
- **In a project,** a part in the TO-92 shape, such as LM35, stands there as itself and no longer as a gray block. The record says where its flat side looks.
- **69 parts are left.** Tools, boxes, tubes and tapes keep their photo, because a model explains nothing there. Boards from many makers need the owner's own photos from above and from below. The photos in Pinbin come from shops, and at least one shows another board: the clock is a DS1302 in its record, and the photo shows a DS3231 from Adafruit.
- **Plan for the 69:** 24 keep their photo. 22 follow from makers’ drawings, without help from the owner. 21 boards and sensors need the owner’s photos. 2 have not arrived. Live since 23 December 2026 as `pinbin:models`. To go back, use `compose.speed.yaml`.

**Exact models, 23 December 2026.** The owner called the XIAO model “terrible” and “generic”, and asked that it does not happen again, for this part or any other. The owner was right. The model was a small piece of the Kadran picture, made from the sizes in a guide, and then used as the part itself. Nobody had compared it with the owner's photos. Its USB socket opened toward the chip.

- **Built again from the photos:** XIAO, battery, heat tape, slide switch and battery socket. (Since 26 December 2026 they are [data in the records](#parts-out-of-the-code).) The Arduino got its small parts, their codes and names, and its back. The round screen got its pin names and holes. Kadran uses the same models, so there is one of each.
- **One list of marks draws both pictures.** Flat and 3D take the letters, lines and pads from the same numbers, so they cannot differ.
- **Live since 23 December 2026** as `pinbin:exact`. To go back, use `compose.models.yaml`.
- **Still unknown:** the back of the round screen and of the air sensor. The owner’s photo list asks for these.

**Twenty more exact models, 23 December 2026.** The owner took photos of the parts whose shop pictures left a question, and of the other 13. For the Pico 2 and the 6 AA holder, which belong to a project, the owner chose shop pictures that match their parts exactly.

- **Parts:** Pico 2, one-digit and four-digit display, remote, 10 kΩ knob, keypad, two slide switches with a metal plate, tilt switch, step motor, small servo motor, 6 AA holder, coin battery holder, three solder boards, and four knob caps. The straight slide switch SK-12D07 was built again from the owner’s photos. It really has five legs.
- **Files:** since 26 December 2026 they are [data in the records](#parts-out-of-the-code), and no longer files.
- **Sources of the sizes:** Raspberry Pi (Pico 2), [XLITX 5461AS](https://www.xlitx.com/datasheet/5461AS.pdf) and [5611AH](https://www.xlitx.com/datasheet/5611AH.pdf), Suntan SS12F15, [KLS4-WH148](https://www.rcscomponents.kiev.ua/datasheets/kls4-wh148-datasheet.pdf), [Luxorparts SG90](https://www.kjell.com/globalassets/mediaassets/701916_87897_datasheet_en.pdf), [28BYJ-48](https://components101.com/sites/default/files/component_datasheet/28byj48-step-motor-datasheet.pdf), [Parallax 27899](https://cdn.sparkfun.com/assets/f/f/a/5/0/DS-16038.pdf), [Adafruit 389](https://www.adafruit.com/product/389), [XKB SW-520DS](https://atta.szlcsc.com/upload/public/pdf/source/20211019/D35E357195AB798ED926F8FEB7FEC86C.pdf), [Probots CR2032 holder](https://probots.co.in/cr2032-coin-cell-battery-holder-3v-dip-socket.html), ProtoSupplies (6 AA holder). The holes of the 4 × 6 and 5 × 10 boards are counted in the photos. The holes of the 5 × 5 board, 16 × 18, are an estimate from the 5 × 7 board.
- **What the photos showed:** the four-digit display is a 5461AS-1. The record said 5641AH, and is corrected with the owner’s yes. Both slide switches with a metal plate have legs 3 mm apart, so they do not fit a breadboard. The gray knob cap with a green top and a side screw is the record “Black cap for the knob” (`kcap`), as the owner confirmed. Kadran uses the same model. The record still calls it black, with an orange line. The owner has not said yes to new words.
- **Live since 23 December 2026** as `pinbin:desk2`. To go back, use `compose.desk.yaml` or `compose.exact.yaml`.
- **A press could get lost, fixed the same day.** The page draws its controls again when a save ends. If a finger was on a button at that moment, the button was replaced and the press did nothing. Now the page waits until the person lets go.
- **Names at the pins:** names stand outside the whole picture, also above it when a part has legs on two edges. When wires are close together, the names spread out and their lines bend. A part with eight pins or fewer always shows all its names. A test checks on both sizes that no name leaves the view or lies over another.

<a id="parts-out-of-the-code"></a>
**Parts leave the code, 26 December 2026.** The owner found that the models, pins, sizes and texts of their own parts are in the public code. That breaks their rule of 28 November 2026: facts about parts come from data through the MCP, never from the code. A stranger who installs Pinbin gets the owner’s parts. The agent had also written five more models into the code, against that rule and without a word about it. The order of the repair:

1. **The five models are gone** (DHT11, LTR-323DB, red plugs, both USB cables). They were never committed. Done, with the owner’s yes. Live since 26 December 2026.
2. **No text says “Your photo shows…” in a check, a step or the help.** Pinbin said this to everybody. For the text screen it even said **No problem found**. It now says **Check first**: read the names on the screen. A test finds such texts. Done, with the owner’s yes. Live since 26 December 2026 as `pinbin:checks`. To go back, use `compose.history.yaml`. It needs no copy of the data.
3. **The MCP takes a 3D model as data.** Done, with the owner’s yes. Live since 26 December 2026 as `pinbin:shapes`. To go back, use `compose.checks.yaml`. Pinbin from before can show a part that has `newshape` or `shape`, but it refuses each change of that part (tested). So clear these fields first, or use the copy `before-shapes.db` from just before the update.
   - An agent sends the model in the part record as `newshape`: sizes, places, colors and where each pin is. The guide “model” gives the format.
   - `node/shape.js` checks it before Pinbin saves it: only known things and numbers in range, the size of the whole part, and each pin with the name that the record has. A model has at most 90,000 characters and 5000 things. The guide “model” does not say 90,000 yet: step 6 of the plan below.
   - **It waits for the owner.** The list says **New model**. The page of the part shows it with **Keep** and **Delete**. Only Keep moves it to `shape`, and the server refuses each other way.
   - `engine/own-shape.js` draws it flat and `engine/models/own-shape.js` in 3D. Both know shapes and no part. If the pins of the record change later, the picture shows no names, so a name never stands at a wrong pin.
   - **Weak point:** an agent without a browser cannot see its own model. The guide tells it to say so.
   - **The first two models from the owner’s own photos** showed what was missing (26 December 2026, with the owner’s yes). A pin on the back has `under`, so its name never stands on the front. A pin whose name would cover the name of a pin nearer to the edge has `inner`: its name comes when it is chosen. A pin says what projects use it for by the id of the part, not by the drawing, and not when two pins have the same name.
   - **Keep takes the explanations of the pins from the record.** For the parts in the code they are only in the code, so write `role` and `say` into the record together with the model. Projects draw the old model until step 4. Live since 26 December 2026 as `pinbin:names`. To go back, use `compose.shapes.yaml`. It needs no copy of the data.
4. **The owner’s parts move out of the code** into their own records: models, pins, voltages, checks and sources. Built on 26 December 2026. The owner looked at it on the local build and said yes. Live since that day as `pinbin:parts`. To go back, use `compose.names.yaml` together with the copy `before-parts-out.db`. Six files with parts are gone (`parts/boards.js`, `modules.js`, `pico2.js`, `xiao-and-power.js`, and two files of models). The code knows no part by name now.
   - **How it works now.** A record has `shape` (how the part looks), `fit` (its legs, limits and words) and `src` (its sources). `ART`, `SHAPES`, `PINS`, `FIT`, `PADS` and `SRC` are empty at the start, and only `records.js` fills them. A check names a source by its row in `src`.
   - **Ready-made models** stay in the code, because they are common shapes without the name of a part: resistor, LED, breadboard, pin row and 14 more. `READY` in `parts/families.js` has them. An agent sends the name and the sizes, such as `{"ready": "pins", "n": 40}`.
   - **A model can say more than before,** so that the old models could become data without a loss: `rod`, `ball`, `ring`, `tube`, `sheet`, `faces`, own materials (`stuff`), `grid`, `tilt`, `roll`, and `stand`, how the part stands in a project. `face` names the side that a list shows.
   - **`fit` can say more too:** `board` (a main board), `screen` (a text screen), `solder` (how it sits on a board for solder), `like` (it stands like another part) and `printed`. `node/fit-data.js` checks all of them.
   - **What was compared:** the texts of all projects, the pictures of 95 parts from 4 sides, the 4 projects in 3D and flat, and the pictures in the lists, each before and after. The steps and the layouts are the same. Three things differ on purpose. The projects show the models of the Uno and the XIAO that the owner kept. The flat pictures come from the models. Night light shows 2 points to check and Knob timer 8, because open points in the owner’s own records count now.
   - **The code and the records went live together,** because the new code shows a part without a model until its record has one. 99 records got their model, legs, limits, pins and sources, as five normal changes that History shows. The old image cannot read these records, so go back only with the copy of the data.
   - **What a stranger still gets:** the two example projects in `pinbin/examples/`, and the simple shapes above. The test files still had facts of the owner until [the next step](#one-plan). Old versions on GitHub keep the parts for good.
5. **A test starts an empty Pinbin** and fails if one of the owner’s parts is in it. Not started. It is step 4 of the plan below.

<a id="one-plan"></a>
**One plan, 26 December 2026.** Two lists of open work became one. The owner approved this order and said to start. Each push and each change to the live Pinbin still needs their yes.

1. **The public project is clean.** Done on the local build, in one commit. The owner’s data left the test files: the project Kadran, their sources, notes, dates and shops. `tests/projects/meter/` is an invented project for solder, and `tests/parts.json` has invented parts with simple numbers. The tests work out each expected number from them. The two examples in `pinbin/examples/` lost the state of the owner’s own builds. They need an Arduino Uno and common parts, so the tests keep the legs and limits of these, from the makers’ pages. **Not clean:** this file and `AGENTS.md` still name parts, dates and projects of the owner, and old versions on GitHub keep everything.
2. **Close the gaps in the tests** that the mutation tests found in `project.js`, `fit.js` and `solder-*.js`.
3. **Fixed numbers leave `solder-electric.js`** and go into the records. This changes safety checks and live records, so the owner sees the result first.
4. **A test starts an empty Pinbin.** It also searches the test files.
5. **An agent sees its model before it sends it,** and hears about open ends, reversed faces and labels on nothing. A warning, never a refusal.
6. **Labels around round things,** and the size limit in the guide “model”.
7. **Small corrections and a list:** change one piece of a model, and find the parts that have no model or a model that waits. Also: on a phone, the name of a hole can cover the name of a leg in a step for solder.

The owner gives clear photos of their real boards when the MCP can take models. Three smaller changes of the same day have the owner’s yes too, and are live with step 2:

- **Every resistor has a picture.** `lookOfOhm` makes it from `fit.ohm`. A size with more than three digits gets no picture, because stripes cannot say it.
- **Chips** have wide legs near the body, as in TI drawing 4040049.
- **The server did not know the size of many drawings,** so an agent heard no “Too large” for them. `engine/size.js` now loads each file with drawings. A cable has `bends`, and its size counts as unknown.

##### Find a resistor and Holes

Built on 23 December 2026, after the owner saw a picture of both and said yes. They replace the Look up tab. Everything else in that plan is faster to ask the agent, so there are no pages for words.

- **Find a resistor** (`static/js/resistor.js`) is one page for both directions. Choose the colors and read the size, or type the size and see the stripes. It opens from the search (“220 ohm”, “4k7”, “resistor”), from a resistor’s page and from a step with a resistor. Back returns to the same place. The address holds the size.
- **It names the part that the owner has,** with its count, or the box of resistors to look in. It says when a size is not usual, and shows the size from the other end when both make sense. It always asks for a check with the meter, because some colors look almost the same.
- **One press for each stripe.** After a color, the next stripe is ready. Ten color buttons keep their places. A color that is not possible for a stripe is pale.
- **Holes** (`static/js/breadboard.js`) is a tab on each breadboard. It shows the metal inside the board, in the flat picture and on the 3D model. Press any hole to see its strip. The tab opens the flat picture. When the person leaves it, the picture is as before. The strips come from the same hole data as the projects.
- **Long lines:** on some boards they are cut in the middle, so the page gives a beep test and says what a beep and silence mean.
- **A field that the page draws again** gives “change” at each letter. So the size field uses Enter and leaving the field instead. Do the same for a new field that changes the page while somebody types.
- **Live since 23 December 2026** as `pinbin:find`. To go back, use `compose.desk2.yaml`.

#### How a model is made

The owner's rule: a model is made once and kept, so it must be good. **First effort goes to what a person touches, connects, reads or watches. Everything else that is visible is still there, accurate and well made.**

**Since 26 December 2026, a new model is data.** Send it as `newshape` through the MCP, and follow the guide “model”. Never add one to the code. The rules below stay true for the work itself.

1. **Judge the photos first, before any work.** Front and back from straight above, one long side, and the side with the plug or pins. Each name at a pin and the text on the chips can be read. Something gives the size. If one of these is missing, ask for that photo again at once and say what is wrong with it. The guide “part” tells every agent the same.
2. **Take the outside size from the maker's drawing** and every place from the photo. Write the scale of the photo next to the numbers.
3. **Never use a piece of a project picture as the model of a part.** It is the other way round: a project uses the model of the part.
4. **Put the numbers in one place.** The flat drawing, the 3D model and the pins read them there.
5. **Say what is not known** with `undrawn` and `m3d`. Do not draw a guess as if it were seen.
6. **Compare every side with the photos** before the person sees it: `node tests/browser/model-sheet.mjs MODEL.json sheet.png front.jpg back.jpg` puts the model from eight sides, both flat drawings and the photos in one picture. MODEL.json holds the data of `newshape`. Look for: which way each socket opens, what covers a name or a hole, missing small parts, and colors. Look at it in both themes and on a phone.

**Faults that only a picture shows, for the next 3D model:** a `lathe` profile must run from the outside inward, or its surface points the wrong way and is invisible. A print must lie clearly above the surface below it, and a rounded plate ends higher than its size says. Transparent boxes over each other look broken. Strong reflections make printed colors pale, so keep `envMapIntensity` near 0.35 to 0.5.

The owner's photos stay outside the repository. The list of the photos that are still needed is a private file on the owner's server.

**Deferred.** Offer comparison, refunds and replacements, detailed permissions, export permissions, first-test and per-mode clearances, and physical fit checks. 3D models are illustrations.

### Plain (approved, 22 December 2026)

[Demo](https://claude.ai/artifact/EeFbvj3Wb4TvoiTqjHPVHe). The owner chose it: “I most certainly want to build Pinbin on Plain, yes. This is a good design language for us.” The owner had asked for something more utilitarian, with a coherent and consistent design language, and has no examples to share.

Rules of the language:

1. One row shows every record: part, pin, wire, step and check. Name on the left, value on the right.
2. One place explains the selected thing: under the picture. It has a fixed height, so nothing moves. The heading, the text and the buttons each keep one place in it. A wide screen sets the heading on the left, larger text beside it, and the buttons in the top right corner, like the picture's own controls.
3. One selection style: a light blue row with a blue bar at its left edge and a bold name. An open tab has a bold name and a blue line under it. Both differ from a button on purpose.
4. Each color has one meaning. **Blue** is for the chosen thing, links and the one main button, which is filled. **Green** is for done, built and **Good**. **Yellow** is for waiting and **Check first**. **Red** is for **Stop**, and for each button that takes something away. In the window that asks first, that button is filled with red. All other color belongs to parts, wires and the rings around holes. **Good** is about one test, never about the whole build. Those labels judge a build, or a choice such as a resistor for an LED. A part on its own never carries one. Its advice shows as **Before you connect it**, with **Not checked yet** in Details. The owner saw the old label, **Check this**, on most sensors and could not tell what it asked.
   - Order in a row: the name is the strongest. Its value is smaller and gray. A state has its own mark and color. Names of projects are bold. Group headings sit on a gray band.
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
12. **The person chooses the color of each wire.** The plan only suggests one. While building Knob timer, the owner took the nearest wire of the right type. The plan and the agent then named wires by colors that were not on the desk.
    - A wire is named by its job and its two ends, for example “Button signal, A0 to a10”. No fixed text may name a wire by its color. A test checks this. A text can add the color from the record. The battery plug is the exception, because its red and black wires come with it.
    - A wire step has three pieces. Under the heading: which wire to take, by type and color (**Pin to pin**, **Pin to socket**, **Short bent wire**). Biggest: where it goes, as **j19 → − line at the back**. Below, smaller and gray: why.
    - **The color block is the button.** It shows the color of the wire, with a small arrow. Pressing it opens ten named colors in the place of the reason, and pressing it again closes them. The block is flat color without a border. On hover and press only its shade changes, and when the menu is open the arrow points up. A ring around it was tried, and the owner found it terrible. The owner proposed the block and likes the arrow. **Lesson:** a small request gets the plain version, without extra decoration. It replaced the words “Change color”, which looked like a link to another page. The first version showed ten bright blocks at every wire. They were louder than the instruction, for a choice that a person makes now and then. The owner asked if that was good design, and it was not. **Lesson:** an optional choice never outshines the instruction. Look at a new screen at 1920 pixels too, because the owner uses a wide screen.
    - **The board hides what is inside it.** Nothing covers the chosen thing, except the board that it goes into. Before, the pin of the ground wire showed through the dimmed breadboard and seemed to end next to the + mark, although the wire was in the − line.
    - A red ground wire or a black power wire shows **Check first**, in the step and in Checks. It never stops the person. The owner chose a warning over a refusal.
    - Pinbin does not ask how many wires of each color the person owns.
    - **For MCP:** the agent reads the chosen color with each wire, and can set one or many (“I only have yellow and orange”). It names a wire by its ends first. The demo has no agent, so this part is not built.

**Trade-off.** Calm and fast, but plain. The models carry all the character, so a part without a model looks weaker.

**Owner's first reaction.** "I don't dislike this." The owner asked how it scales and how realistic 3D models fit. Realistic 3D models matter a lot to the owner.

**Large workshop, built after the owner said "Go".** The demo holds 398 fictional parts and 40 fictional projects.

- Parts and Projects are separate. Parts open by type or by drawer. Current projects come first. Finished ones sit behind one row.
- Search ranks whole words in names first, then models, then descriptions. It accepts forms such as "4k7" and "100uf". **Free only** narrows a list or a search.
- The list draws only the rows in view. A search or a redraw takes about 20 ms on this server. The first version took about 160 ms for each tap.

**3D models.** Built from code in millimeters, with three.js 0.160.1.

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
- **Search** also accepts colors (“brown black orange”), a printed number (“104”) and words.
- Look up is the third tab, for browsing the same pages. Parts and words show them in the strip, Open goes there, and Back returns.

Dropped from the five approved tools: the general Ohm’s law calculator and the unit converter. The LED page shows the first one at work. Answers show the second unit where it helps. A voltage divider page can follow when a project needs a new one. To reverse, use the starter tool list.

LED voltages are typical values. The limits come from an LED sheet (20 mA) and the RP2040 datasheet (12 mA strongest pin setting). The color code comes from a summary of IEC 60062, not from the standard itself.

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

**Kadran.** The parts and the connections come from the owner's guide. Since 23 December 2026, the solder planner chooses the ways of the wires, the places of the small parts and four pins. Other changes:

- **Wire order.** All black wires first, then signals, then red. The guide mixes them.
- **Order of power.** First try with USB and no battery. The battery comes last.
- **Knob legs.** The guide puts the two rows 5 holes apart (12.7 mm). The drawing says 14.5 mm, so this plan uses 6 holes (15.24 mm). The guide itself is unchanged. The plan asks the owner to hold the knob against the board before soldering.

Kadran needs a knob that can be pressed, so it uses a blue one. A step tests its button before soldering.

**Pins compared with the makers' pages, 23 December 2026.** All of them match the plan. Sources: Seeed's Arduino pin file and wiki page for the XIAO, the Robolink page of the screen, the AHT20 manual V1.1 and the BMP280 datasheet 1.26. The sensor chips take 3.3 V (AHT20: 2.0 to 5.5 V, BMP280: 1.71 to 3.6 V). Still open, because only the owner's own copy can show it: the plug side of the battery, the pin order of the sensor board, the charging current, the current of the screen, and the rest positions of the blue knob.

**Kadran's program knows the knob and the air sensor.** It is on the local branch `knob-and-air` of the owner's electronics repository (commit `454e56d`, not pushed). A turn changes the face or moves through SETUP. A press works like the old button. A new face, Air, shows the time, temperature, humidity and pressure. Without the new parts, the clock works as before. It compiles for the XIAO with both screen lines, and its tests pass. Nobody has tried it on a real board. Two things to remember:

- The screen program normally takes pin D9. The sketch now starts the bus without it. Do not remove that line.
- The pins of the knob and the sensor are fixed in the data of the project. A new plan must keep them, or the program must change too.

**The board stays 5 × 7 cm.** The owner asked for 4 × 6 cm and then followed the advice against it. On 4 × 6, the battery lies against the solder side, the XIAO is soldered in, and there is no room for a mistake. A small version can come after the 5 × 7 works. It needs a hard plastic sheet over the solder and posts of about 12 mm.

**New in the design, for the owner to judge**

- **Steps in groups, one action each.** **Done** marks a step and goes to the next one. **Not done** takes it back. The browser keeps the marks. The finished app needs them in the build record.
- **Variants** sit in the project header as two buttons. A change of variant shows what differs, on the picture and in the strip. If a step of the other variant is already done, the page says which wire to remove first.
- **Turn over.** The board turns to the side of the chosen thing. A button turns it by hand. Text always counts holes from the side that shows.
- **What goes where, at a glance: not solved.** The owner pushed a wire into a wrong hole and wants to see at once what goes where. A new view named **Holes** showed both ends from straight above. **The owner rejected it** and said that a change this large needs a question first. It is removed. A step shows the angled 3D view with rings again. Ask before trying another way.
- **Rings change color with the place.** The owner did not want white rings. A ring is magenta on the white breadboard and light blue on dark places: the Arduino, the screen and the green board. No wire has these colors.
- **Every test says what each result means.** The owner heard nothing in the test from + to −, and thought that it had failed. Silence was the good result. A test now lists all its results in one order: no beep, one short beep, keeps beeping, on and off. Each one says **Good** in green, **Stop** in red, or what to do. The owner approved the list. Voltage steps and the first USB step do the same. The first step with the meter touches the two tips together, so that silence later means something. An automatic test refuses a meter step without results.
- **Look up headings name a thing.** The groups are Resistors (**Find by size**, **Find by color**), Breadboard and Words. The owner found question headings such as “Which one do I need?” stupid. Plain words help a beginner. Talking down does not.
- **Find a resistor by its size.** The owner asked for it while picking resistors for the timer. Look up could only turn colors into a size. Now a size also gives its colors: 121 common sizes in a grid, the band names on the model, a switch for 4 or 5 bands, and a meter check. A step with a resistor and a resistor's page lead there. Search takes “220 ohm”, “4.7k” and “4k7”.
- **Counting on a board without names.** Dots follow the count from the known hole to the first leg, with the numbers next to them.
- **The view follows the step.** It goes to the chosen holes, wire or part, and keeps at least 50 mm in view. If the person moves it, it stays there, until the chosen thing would be outside the picture. **Reset** goes back to Pinbin's view. It is gray when there is nothing to reset. **Turn** and **Reset** are words, because the old icons looked alike. This replaces the corner button.
- **If something is wrong** sits under Checks. Each problem lights the parts to look at.
- **Hole words.** A board without printed names gets directions from a corner or from a part that is already in place. A test follows the directions back to the hole.

**3D models from photos: works for these two boards.** The Arduino and the screen were built in code from the owner's photos and published sizes. They look close to the photos. Fine positions are estimates. It took much hand work, and it does not prove that any agent can do it. The photos are not in the demo or in Git.

**Wire routes need a real planner (the owner said on 22 December 2026: “we will build it”, after the timer).** The owner asked twice for a fundamental fix, and will not check routes by hand. A bad route costs little on a breadboard and a lot after soldering.

- **What went wrong.** Agents chose the wires one by one. The test counted lines that cross, but it did not ask if a hole can still be reached. Kadran had such a test and the timer did not.
- **Done now.** [clearance.js](../pinbin/static/js/engine/clearance.js) knows the size of parts, wires and the black ends of jumper wires. It finds everything that lies on a hole that a wire or a leg needs, and flat wires that cross. A mistake shows **Stop** as the first check of the timer. It finds the mistake that the owner found, and no other one in the timer.
- **How it works.** Pinbin chooses the routes, not the agent. The agent gives the parts and what connects to what. Pinbin shows no wiring steps before a layout passes every rule.
- **Breadboard: built on 23 December 2026, not yet in the app.** The owner said to continue with the planner. [planner.js](../pinbin/node/planner.js) measures any layout (`judge`) and searches for a good one (`search`). It chooses the places of the parts, the holes, the pins of the Arduino, both long lines, the order of the wires and how the loose boards lie on the desk. [plan.test.mjs](../tests/js/plan.test.mjs) gives it each kind of mistake and follows every connection of the saved result with separate code.
- **Never allowed:** something over a hole that is needed, two connections that touch, a missing connection, parts that collide, flat wires that cross. **Avoided, most important first:** a high wire where the hand reaches a knob or a button from the front, a crossing, a wire over a hole that a later wire needs, a wire in front of the screen.
- **Result for Knob timer.** Crossings from 24 to 5, drawn the same way. The 5 are between the four wires of the screen, because of the order of its pins. No rule is broken. The plan on the desk has one high wire over a hole that a later wire needs (light signal over Arduino power), and one wire in front of the knob and the button. The longest wire does not get longer. The [saved plan](../tests/js/knob_timer.planned.json) needs other pins, so five lines of the program change. The owner’s built timer keeps its plan.
- **What the pictures taught.** The first results had few crossings, but wires hung in front of the knob and then in front of the screen. Numbers alone did not show it. Look at each new kind of layout in 3D before you trust the score.
- **Still open for the breadboard.** Several searches with different seeds do not end equally well. Nobody has built a planned layout on a desk.

<a id="solder-planner"></a>
**The solder board has its own planner (approved and built on 23 December 2026, not in the app).** The owner said to start with Kadran's solder board. Before that, the drawings of the board and the parts were compared with the owner's photos. They match.

- **How it works.** [solder-planner.js](../pinbin/node/solder-planner.js) knows no project. The input says which points there are, what connects to what, which parts may move and which pins may swap. The input for Kadran and the script that ran the planner are in commit `63421cb`. It tries many layouts with straight lines first. Then it gives each wire a real way with bends.
- **Never allowed:** a wire over any solder point that is not its own, a third wire on a point, a wire over the edge or a post, a missing or wrong connection. A mistake shows **Stop** as the first check. **Avoided:** crossings, length and bends.
- **A capacitor must be wired directly to the part that it helps.** The first results had few crossings, but the capacitor of the screen was 25 cm of wire away from the screen. There it does nothing. The data now names such pairs (`together`). A low number of crossings does not prove a good plan.
- **Result.** V2 has 10 crossings instead of 57, and the variant has 10 instead of 50. No rule is broken. No search reached zero, because the pins of the screen and the XIAO have different orders. The result depends on the seed and the time: from 10 to 20. The saved plan is seed 319 with 200 seconds.
- **Both variants share every wire but one.** RST goes to D0 in V2, and to 3.3 V in the variant. So the owner can change one into the other later.
- **Pins.** The pins of the screen, the button and the battery measurement stay as the desk test and the program use them. No program uses the pins for turning the knob and for the air sensor yet, so the planner chose among D2, D6, D7 and D9. The knob never gets D6, because the XIAO writes on it when it starts. A check on the page names the new pins.
- **Words.** The page makes the wires, their order, their names and the hole words from the plan. Each wire starts at a point that already has solder. Left and right swap when the board lies on its face.
- **Tests.** [solder-project.test.mjs](../tests/js/solder-project.test.mjs) measures every wire again with separate code and gives the check each kind of mistake. [solder.test.mjs](../tests/js/solder.test.mjs) plans a small board that lives only there.
- **Limits.** Nobody has soldered this plan. The big parts stay where the guide puts them.

<a id="solder-project"></a>
**A project for solder is only data (live since 24 December 2026, the owner has not tried it yet).** Kadran was the last project with its own code: its steps, texts, drawings and 3D scene were written by hand. Now [solder-project.js](../pinbin/static/js/engine/solder-project.js) makes all of it from the record, as `project.js` does for a breadboard.

- **What a part knows** is in [solder-fit.js](../pinbin/static/js/engine/solder-fit.js): its legs, how a sentence names it, how it goes in, and how to test it. Every project shares these records.
- **What the project says:** parts, connections, the order to solder (`solder`), what each wire is for (`wiring`), beep tests (`tests`), variants, and what comes after the soldering (`stages`). A text names a place as `{at slide.1}`, so it follows the layout.
- **The safe order is not in the data.** Pinbin always makes it: tests without power, parts, ground, signals, power wires, beep tests, USB, and the battery last. The server refuses a battery in an earlier stage.
- **Nothing on the page was meant to change.** The old and the new Kadran were compared for both variants: every step, text, wire, check and help line, every flat drawing pixel by pixel, and the size of every 3D part. The few differences are small: in the variant with D0 free, “Pins next to each other” now comes after the test of the restart pin, and the check “Plus and minus do not touch” lights every ground and power wire.
- **An agent can change the words of such a project.** A change that needs another layout is refused, for every variant. Pinbin cannot plan a new board for solder yet. The planner exists, but it does not know yet which parts may move or where nothing may go. **Ask the owner before this is built.**
- **Kadran belongs to the owner's workshop, not to Pinbin.** It comes into the live Pinbin once, as a normal new record. Do this right after the update, because the new version does not bring Kadran with it. Its build record stays. A new workshop starts with Night light and Knob timer. Since 26 December 2026, the tests use [an invented project](#one-plan) instead of a copy.

<a id="solder-electricity"></a>
**The electricity of a project for solder (approved, built and live since 24 December 2026).** [solder-electric.js](../pinbin/static/js/engine/solder-electric.js) works out the voltage at each point, for every variant, every position of the switches, and with each button pressed alone and all together. It counts with a full battery (4.2 V) and an empty one (3.0 V). It looks at the connections. Whether the wires make these connections is an older check.

- **Stop** for: plus on minus, two sources of power on one wire, a battery the wrong way around or without a way back, a part or a pin with too much or too little voltage, a part without ground or power, a capacitor the wrong way around, a resistor that gets too hot, too much from a pin or from the 3.3 V pin, and a leg without a wire. **Check first** for: a pin that cannot measure what it gets, a pin on plus or ground, two pins on one connection, a part that works only with USB, and a part without numbers.
- **The numbers are in `solder-fit.js`,** and their sheets in `sources.js`. A new part for solder must bring its own.
- **When two sources differ, the lower limit counts.** Seeed’s page says 700 mA for the 3.3 V pin. Seeed’s circuit drawing says 600 mA in all, and the chip can take 340 mA of that. So 260 mA are left. The air sensor has two chips, and the BMP280 takes only 3.6 V. Some of these boards lower the voltage and some do not, so 3.6 V counts.
- **Not covered:** the program, the plug of a real battery, the soldering, and the short high current when power comes on. The number for the round screen comes from a similar one.
- **Before a part that works with 5 V comes in,** its signals to the XIAO need a check. All parts for solder work with 3.3 V today.

**One foundation for every project (approved and built on 23 December 2026, not in the app).** The owner asked if the planner works for any project or only for the timer. The honest answer was: the planner did, but its list, the texts and the 3D scene were written by hand. The owner approved this order: sizes and pins with the parts, then steps, texts and scene from the plan, then a new project with nothing prepared by hand. Kadran’s solder board comes after that.

- **A project is data only:** a [JSON file](../pinbin/examples/night_light/project.json) with the parts, what connects to what, the try-out steps and special help, plus a program and a layout. An agent sends this. It holds no place, hole, wire text or drawing.
- **A part record** ([fit.js](../pinbin/static/js/engine/fit.js)) holds its legs, size, how it may turn, how it goes in, its test, what each wire does, its own checks and help, and its electrical limits. Every project uses the same record.
- **The generator** ([project.js](../pinbin/static/js/engine/project.js)) makes the wires, hole words, safe step order, free test holes, checks, help and flat drawing. It puts the chosen pins in the program. What a pin must be able to do follows from the program. [models/index.js](../pinbin/static/js/engine/models/index.js) makes the 3D scene.
- **Checks that follow the electricity.** From plus and from each pin that gives power, Pinbin follows every way to minus. **Stop** for: an LED or transistor without a resistor, too much for a part or a pin, a switch from plus to minus, a leg without a wire, a pin that nothing holds at rest, the wrong voltage. A second check follows the holes and wires and finds a layout that does not match the project. A part without numbers gives **Check first**.
- **Proof 1, Knob timer.** It is now data plus the layout on the desk. Its wires, holes, pins, program and step names did not change. A few sentences did.
- **Proof 2, Night light.** A light sensor, a 10 kΩ resistor, a button and a yellow LED, all owned. The planner found a layout with no crossing and nine wires in about 30 seconds. The page needed no code for this project. It needed records and small drawings for the new parts. The program runs with a pretend room, sensor and button. The owner built it on 23 December 2026, and it works. This is the first planned layout on a real desk.
- **What Night light taught.** The owner followed every step, and the light stayed off. The cause was a broken LED. The guide tests the sensor and the button, but not the LED, and its last step sent the owner to the sensor. The text now says to press the button and to try another LED. **Approved and built:** a light test for every LED. Pinbin adds two blinks to the start of the program, for each LED that a pin lights through a resistor, and a step after “Send the program” that says what each result means. It does not guess for an LED behind a transistor. **Also approved:** the steps were clear, so Kadran’s solder board is next. Open: the program starts with a guessed number for “dark”. In a simulation, it fails when enough light gets past the hand. A press of the button replaces it.
- **The long lines were wrong.** The board model mirrored them. On the owner’s boards, both sides have the same order: with a in front and 1 on the left, − is behind + on both sides. A shop photo and a photo of the owner’s big board show it. Both projects still have the right connections, because every wire names a line by its sign. Night light keeps the holes that the owner used. The step “Turn the breadboard” now says to follow the signs on the real board if they differ. The lesson: never draw a common part from memory, and compare it with a photo first.
- **Parts in use (asked for and built on 23 December 2026).** A built project keeps its parts, and `DESK` in the part data lists builds that are not a project. A project that needs more than is free says so next to Start, in Parts and in Checks. Pinbin says nothing when the number that the owner has is not exact or when parts are ordered. The owner took Knob timer apart, so its parts are free again.
- **Proof 3, only in the tests.** Two buttons, two LEDs and a part with only a size. It found a real gap: the planner expected every project to use the + line. A part without a drawing appears as a plain block of its true size.
- **Limits.** One Arduino Uno, one half-size breadboard, 5 V, and two stages (such as “Add the sound”). It does not add up the power of a whole project. The dictionary examples still belong to Knob timer.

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
- **Settings** is a list, and each line opens its own page (`pinbin/static/js/settings.js`). The colors are for one device only.
- **A backup** is one ZIP file with `pinbin.db` and `photos/` ([backup.py](../pinbin/backup.py)). Restore has two steps. Pinbin reads the file, checks everything in it and says what is in it. Only after a yes does it take the place of all records, in one transaction. The number of the newest change goes up, so every open page sees the restore. What was there stays in `data/backups/before-restore-….zip`, the last five. If a photo cannot be written, the old photos and records come back together. The agent has no tool for it.
- **An app on the phone** (live since 24 December 2026, not tried by the owner yet). [app.webmanifest](../pinbin/static/app.webmanifest) and the icons are enough: there is no service worker, and nothing works without a connection. It could not be tested on a real iPhone here. Three things to know:
  - The browser asks for a manifest without the sign-in, so `crossorigin="use-credentials"` stays. Safari never sends the sign-in with `apple-touch-icon`, so this icon is inside the page. A test compares it with `icons/icon-180.png`.
  - An app on an iPhone has its own sign-in, and no button to load the page again. So each message about a lost sign-in has **Sign in**. Cloudflare Access answers with a redirect, and Pinbin with 401. Both mean signed out.
  - An app on an iPhone opens a download without a way back ([WebKit bug 290847](https://bugs.webkit.org/show_bug.cgi?id=290847)). There, the backup goes through the share sheet.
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

1. **Back goes to the last place, as the person left it:** the same list, search, scroll position, open row and step. The Back of the browser, the arrow, All steps and Escape all use the same way (`moved()`, `settle()` and `goBack()` in `router.js`).
2. **A step is a place.** Back leaves the step, not the project. Done and the arrows between steps add no place.
3. **No press on Back does nothing,** and the arrow on the screen never adds a page.
4. **A row stays under the finger** when it opens or closes, also when another row closes above it. Pinbin scrolls only when the explanation would be off the screen. It never pulls a person back who scrolled away.
5. On a phone, the picture stays at the top only for something that is in it: a pin, a wire, a part, a hole or a step.
6. **Test the way, not only the screen.** `tests/browser/ways.mjs` goes through Pinbin as a person does, on three sizes. It also presses anything in any order and then goes back to the start. It loads pages and looks at every picture that the browser draws. Add each new page to it.
7. **The browser tests do not paint the 3D picture.** Without a graphics chip, the paint took most of their time. `open(url, profile, true)` has the whole model, its names and its presses, but no paint. A test that measures or looks at the picture asks for `'painted'`. If somebody stops a test run, its servers and browsers stop too.

- Rows that open have an arrow, fields have a border, each pin says what it does on a large picture, and the rings in the picture have the same colors in the words. Done stays at the bottom of a phone screen. A message always comes at the bottom.
- Remove from the list, Delete a draft and I took it apart ask in a window first.

### Feedback on the pages (24 December 2026)

The owner said on 23 December 2026 that Pinbin performs well on the phone, but has “serious design issues” there: the model’s buttons were cut off in Safari, a warning stood under the picture in place of the description, a message with Undo stood at the top and went away too soon, there were gaps, and the steps list was much too small to scroll.

**Two trials of new pages were rejected** (the branch `calm-pages` is deleted; artifact [Pinbin, new pages](https://claude.ai/artifact/LBC5CCg6TErxPBnzPSH3C2)). The owner hates the second one and does not want it repaired. Each comment was fixed on its own, without one idea for the whole. The result had panels that floated at fixed widths, empty space under the picture, uneven gaps, and a label inside a button (“4 to check”).

**What the owner said still counts:**

- The controls of the model do not belong at the bottom.
- Models are too big on the desktop and too small on the phone.
- Rows do not show that they open, and fields do not look like fields.
- The search is tiny, and the pages feel claustrophobic.
- Messages stand at one place only. Short messages with Undo are fine.
- “Taken apart” gets no special handling.

**Then came [three ideas](https://claude.ai/artifact/E6o4Re6hoZXSUyCF2iUdLs).** The owner dropped Wall and Page. Picture became [Bench](#settings-and-bench). The source is in `/home/debian/.local/share/pinbin-next/ideas/`.

### Ideas of the owner, not yet specified

- **The owner’s list of 24 December 2026.** They gave 18 points and left the order to the agent. Round 1 is live since 25 December 2026 ([decision log](#decision-log)). The rest waits for a yes. The agent’s advice for each point:
  0. **The panel of a part has no hierarchy** (25 December 2026). The owner rejected three pictures: facts behind a tab; a band with a large number and a grid of facts, which also took away the explanations in the rows; and gray names on the left with bold values beside them. Then the owner named the faults: arrows in every direction, text sizes all over the place, some things behind a tab and some not, buttons and fields that are huge, and an order without sense. The panel now has fixed rules. The owner: “much, much better”, with two corrections: more than one project belongs in a row that opens, and sources, history and similar parts belong behind tabs. Both are built. The owner accepted Pins as a tab: “it doesn't look bad”.
     - Text has three sizes: 23 for the name of the page, 20 for a group heading, 17 for everything else. A group heading is bold, with a line below it, in the list, in the details and in Settings (25 December 2026). Sources in small print stay at 15. The heading of a step stays larger, because it is read from a distance.
     - A row is 48 high. A button is 44 high, and Done is 48. No button grows to fill the width, except Done.
     - An arrow means one thing: this row opens here. A row that leads to another page has a blue name and no arrow.
     - Above the tabs stands what the person needs at once: the description, In your workshop, and About this part. The tabs hold the long lists: Pins (Legs, or Holes), Sources, History and Similar. Pins is open from the start. The owner named only the last three as tabs. Pins is there too, because below 34 pins nobody finds the tabs.
     - Place and Note are rows like the others, and their field is in the open row. One project is a row too, **In Night light** or **Needed for Knob timer**. More than one stand together in the row **Projects**, which opens.
     - The count is a row too: **Owned**, and the number. It opens to one field with − and + at its ends. The owner is not very happy with it, and keeps it for now. The owner found the old row, with a blue − and + around a box, ugly and very noisy. The same row stands in To Buy as **Number**.
     - The name of an open row is bold with real letters. They stand a little closer, so each text starts and ends where it did before (`bolden` in `dom.js`). An outline around thin letters looked bad and moved. A scrollbar takes its width from the space at the side, so it moves nothing either. A test measures both.
     - Similar parts shows the same kind of thing first. A group of more than eight shows nothing else.
  1. **Notes.** The note becomes a row that opens, as a fact does, with a field of 3 to 5 lines. Bold, italic, headings, lists and links show as in Markdown. Built on 25 December 2026. Live, with the owner’s yes. An empty note opens as a field. A written note opens as text, with **Edit**. Only `http` and `https` links work, and the note can never put its own code in the page (`markdown.js`). The search and the row leave the signs out.
  2. **Archive a project.** It goes into a closed group at the end of Projects. Its steps stay, and its parts still count as used until the person takes it apart. Live since 25 December 2026, with the owner’s yes. The button is the box next to **Share**. It asks nothing, because nothing is lost, and the message has Undo. The project record has one more field, `archived`, and an agent can set it when the person asks. One small solid label says **Archived** next to the state of the project, and in the search. In the list, **Archive** is a row of its own, 48 high, with a space above it that does not belong to the button. So the color under the mouse is even around the words. Its projects start below its name. **Built** has the same small solid label, in green. All other states are plain gray words, because they are ordinary. Blue is not used for a state: it looks like a button. The owner rejected three versions: only the gray word “Archived” (too timid), a black band across the page and the list (far too noisy, and invisible under the mouse), and a heading whose button was much higher than its words. The archive never makes a new layout or a new picture. A project in it that nobody started does not count as a project that needs a part.
  3. **Place.** A press shows the places that exist, and **New place**. Settings renames a place for all its parts. All 145 parts have no place today, so one place must also take many parts at once. Live since 25 December 2026, together with the notes. At first, **Places** in Settings opened one window for each place: its name, a search, and a tick box for each part. Since the organizers, each place has its own page (see below). A place is only a word in the record of its parts (`places.js`), so a place without parts cannot exist. A place keeps its spelling: “drawer 2” becomes “Drawer 2”. One Undo takes back all of a change.
  4. **What is missing,** in Settings: parts without a photo (69), parts with facts that nobody checked (39), parts without a place. Each number opens its list, so the person or the agent can work through it. Live since 25 December 2026, with the owner’s yes, as `pinbin:missing`. To go back, use `compose.archive.yaml`. The three lines are **Not checked yet**, **No photo** and **No place**. They count only the parts that the person owns, because a part that is not here yet has no place. So the numbers are 35, 55 and 130, and not 39, 69 and 145. A line that has nothing left goes away. Each list has an address, such as `/settings/no-photo`, and the arrow above it goes back to Settings. A part leaves the list as soon as its record is complete. An agent gets the same lists with `look` and `missing`. The rules stand in `missing.js` and in `mcp.py`. **A new design for Settings:** the owner asked for three ideas on 25 December 2026, because Settings grows. Then the owner asked the agent to criticize them and to make a better one. All four are in one [demo](https://claude.ai/artifact/WqtFdvp6xquqjJhASnXpqC), and only the owner can open it. The owner chose **(1) Like Parts** the same day and rejected the agent’s own idea. Live since 25 December 2026, with the owner’s yes, as `pinbin:settings`. To go back, use `compose.missing.yaml`. The copy from before is `data/backups/before-settings.db`.
     - **What it is:** Settings is a list like Parts. Each line opens its own page in the large area, and on a phone its own page. The groups are Workshop (Incomplete, Storage), This device (Colors), Access (Sign-in, Agents) and Records (Backup). The list stands in `settings.js`. Each page has an address, such as `/settings/storage`. The three gaps are tabs of **Incomplete** and keep their addresses. In **No place**, each row has a field that gives the part its place. The page of a place takes many parts at once. A part that opens from Settings keeps the list of Settings, and its arrow leads back. On a large screen, the button of Settings changes only the list. The picture stays until the person chooses a line (the owner’s correction). When the person leaves Settings, the page from before comes back.
     - **Names** (25 December 2026): **Places** is now **Storage** and **What is missing** is **Incomplete**, because the owner does not want sentences as names of menus and pages. Also **Add parts**, **Suggestions**, **Drawers**, **Not checked** and **Not ordered**. The row **Place** of a part keeps its name. The old addresses still work.
     - **Rejected:** (2) everything on one full screen. (3) Places and gaps in tabs above the parts, and Settings in a small window. (4) The agent’s idea: only settings on one page in the large area, with the gaps in the list of parts. The owner did not like that the button is on the left and the page opens in the middle, also not with the button in the top right corner.
     - **Known weak point of (1):** most pages have only a few lines, so the large area is often almost empty.
     - **Places must work at scale** (the owner, 25 December 2026). The owner gets an organizer with drawers A1 to A5, B1 to B5 and so on, and can get a second one with the same labels. **The owner said yes to the demo on 25 December 2026. The owner said yes to the finished pages on the same day:** an organizer is a record of its own, with a name and the number of drawers in each row. A place is then the organizer and the drawer, such as “Desk organizer, A2”. Places shows a small picture of each organizer, and its page shows the drawers from the front. The row **Place** of a part shows its drawer in that picture. **The open row Place** follows the fixed rules of the panel: the list of places that is there today, now with the organizers too, and below it the drawers of the chosen one. One press on a drawer moves the part, with Undo. A choice of another organizer moves nothing yet, and a line says where the part is. A blue row, such as **Drawer A2**, leads to the drawer. A part that is too large still goes in, and the message says so. An earlier version had its own heading, buttons for the organizers, **Move** and **Cancel**: two presses more, and no way to choose a box or None. Places without drawers, such as a box, stay words. The person sets the organizer in Pinbin: rows, drawers, and the inside size of a drawer in mm. The person edits the picture itself: they press a drawer, and choose if a size is for this drawer, its row or all. **+** stands at the end of each row and below the last one, and copies what is beside it. Each drawer has its own size (the owner’s request). The owner rejected the first editor, a form beside the picture with loose buttons. A drawer in the picture shows only its label, never its size, because many drawers in a row leave no space (the owner). **One screen with three states** (25 December 2026, after the owner found edges and controls that moved): the page of an organizer, its editor, and **Put parts in a drawer** have the title, the picture and the panel in the same place, with the same edges. In the editor, the title itself is the field for the name. A separate row for the name had pushed the panel down. **Cancel** and **Save** always stand top right, above the panel. **Remove** has one place. The labels say **Inside width**, because a person who measures the outside gets a number that is too large. The line “Inside size, if you know it.” is gone. The drawing beside the fields has the shape of the chosen drawer, and a broken line for a number that is not known. For a row or for all, it shows every drawer in one scale (the owner). **Put parts in a drawer** is a page of its own and not a small list (the owner): search, kinds, pictures, and all parts of a kind with one press. **One title line** (25 December 2026, the owner found that the title jumped on the way in): **Storage › Desk organizer › Add parts to A1**. Each name leads to its page, and no word moves between these pages, not by half a pixel. The tabs of the editor are **This drawer | This row | All 12**. The button names what it takes away: **Remove drawer**, **Remove row** or **Remove organizer**. A narrow **+**, as high as its row, stands directly after the last drawer, and **+ Add a row** stands below. Their space is free before the editor opens, so no drawer moves. The agent had moved the + away, first as two wide buttons below the drawers, then as small loose squares outside the picture. The owner rejected both: the old + was clear. Every picture shows the drawers in their real shape (`drawnAs` in `organizers.js`), the editor shows the same picture as the page, and the picture is 780 pixels wide at most. **The page of a box is a normal list of parts** below the names of their kinds, as in Parts and in Incomplete (`places.js`). A large picture of the box with a panel beside it was an invention of the agent, and the owner rejected it: it showed the same parts twice, and no other page looks like that. **Add parts** opens the same page as for a drawer. Its address is its name, and Back finds it after a rename. A place still has no record. On the page to put parts in, a tick means that the part is there, and the tab **Here** takes parts out. The window for a place and the open row of a place are gone. The pictures in a drawer show one of each kind first, as many as the drawer has space for. A page with changes asks before the person leaves it. **A name belongs to its drawer** (the owner, 25 December 2026, against an earlier proposal of the agent). Pinbin never changes the name of another drawer, because the paper labels on the real organizer stay as they are. A drawer that goes away leaves a gap, and its parts have no place then. A name can be any word, up to 24 letters, and two drawers of one organizer cannot have the same name. A new drawer gets the next free name, such as B6. **Count from** names a whole row or all drawers from A1 or from 1. In the record, each drawer has an id that never changes, so a new name moves no part. The page says that Pinbin does not know how thick a part is (the owner asked for this). **Never ask for a photo of an organizer** (the owner): it is large, its plastic is transparent, and a photo does not show the depth. The agent reads the organizer and can suggest a drawer for each part. The suggestion waits, and the person presses Keep or Delete. **The agent never suggests a drawer with loose metal parts for a battery.** **The agent has two ways (the owner, 25 December 2026).** (1) Move: the person names the drawer, and the agent changes the place of the part at once with the same `edit` as today. The change is in the history, and Undo works. Pinbin refuses a drawer that does not exist, and says when a part is too large. (2) Suggest: the agent chose the drawers, or the person wants to look first. The agent sets the field `suggest` of the part, with the drawer and a few words why. This is not a draft: a move of the part removes its suggestion in the same change, and Undo brings both back. `look` and `read` give the agent the drawers, their sizes, what is in them and what waits. **In the code:** the kind `organizer` in `kinds.py`; the drawers, their numbers and the words of a place in `store.py`; `organizers.js` (pictures, the page of one organizer, the row Place), `organizer-edit.js` (the editor) and `put-parts.js`. The place of a part in a drawer is `@desk/7`: the id of the organizer and the number of the drawer. **Go back:** an older Pinbin cannot read a record of the kind `organizer`. Remove the organizers first, or use the copy of the data from before. **Only while there is work that is not saved,** `app.js` listens for `beforeunload`. With a listener that is always there, the test browser did not open the next page. **A suggestion stays until the person decides** (the owner: it was gone after one press). The drawers with a broken line stay in the picture, the tab **Suggested** brings the list back, and Places shows a label such as **5 suggested**. The person can keep or delete it for one drawer or for all. A part that the person moves by hand leaves the suggestion. No part record has a field for its size, but each drawing is in mm (`ART` in `drawing.js`), so Pinbin knows the length and width of each part that has a drawing. The thickness is still missing. [Demo](https://claude.ai/artifact/GSpbCwvqbeDj5znrgAqxha), only for the owner.
     - <a id="storage-audit"></a>**The audit after the owner’s yes** (25 December 2026). The owner asked for a check of the whole change, of the tests and of the agent’s side, with repairs and without questions in between.
       - **The agent and Storage.** `look` also lists the places without drawers, with the number of parts and the address. A box keeps its spelling, so “blue BOX” never makes a second box, and a change that moves all its parts can still give it another spelling (`_boxed` in `store.py`). The name of a drawer alone, such as “A2”, is refused with the right words, because it made a new box without a warning. If an organizer loses a drawer, the answer names the parts that have no place now. The guide has one section **Storage** for organizers and boxes.
       - **American English,** in all fixed texts, dates, guides, notes and names in the code. Records from before stay as they are, and Pinbin reads both spellings: a wire with `Grey`, `colour` in a project, `{colour X}` in a text, and the address `/settings/colours`. No step title changed, so no mark of a finished step got lost.
       - **Tests.** Mutation tests for `store.py`, `kinds.py`, `work.py` and `backup.py`. New tests came from them, for example wrong limits on a part that no project uses yet. mutmut cannot judge the functions of `kinds.py` that run once at the start, so each of those mistakes was written into the file and tested: all 175 were found. A test of the organizers read the page before it had the new records, and failed when the computer was busy.
  5. **Read-only access to all of Pinbin.** One link, made and stopped in Settings, as for one part. A visitor sees parts with their counts and photos, and the projects. They do not see To Buy, prices, notes, places or the history. Open question: is this the right border?
  6. **AWG (how thick a wire is).** The agent advises against a field for each wire. For signals between boards, it changes nothing. It matters for a high current (motors, long LED strips) and for a wire that must fit a breadboard. So it belongs in the record of a wire that the person owns, and in a check of the current when a project needs one.
  7. <a id="history"></a>**History of all of Pinbin,** in Settings (the owner, 25 December 2026, after they created Orange with their agent and sorted their parts). The owner said yes to the finished page on the same day. **Live since 25 December 2026** as `pinbin:history`. To go back, use `compose.storage.yaml`. The copies from before are `before-history.db`, `before-history-access.db` and `before-history-photos.tgz` in `data/backups/` and `backups/`.
     - **Everything that changes in Pinbin stands there** (the owner; the agent had advised only the workshop): each change of a record, and also sign-ins, sign-outs, refused tries, passkeys, agents, links and backups. Not there: the colors in Settings, because they stay in the browser of one device, and looking at a page.
     - **The page:** a line **History** in the group Records. Rows with two lines below the name of each day: the part or project, and what happened. A change of many parts is one row with its message. All that somebody did on one day for a project that they build is one row. An event without anything more to say does not open. 50 rows come at once, and **Show older changes** brings more (`log.js`).
     - **The open row is one gray block together with its list** (the owner: the items must look like a part of it). **Undo stands on the right, in the line with the text,** also in the tab History of a part (`doneBy` in `rows.js`). After Undo, its space stays. A new row comes at the top, and what the person looks at keeps its place, also on a page that is shorter than the screen (`scrollFar` in `details.js`).
     - **Two sources, one list** (`everything` in `log.py`, `/api/log`). The changes come from `pinbin.db`, so everything from before is there too. The events stand in the table `events` in `access.db`, next to the passkeys: not in a backup, and no agent can read them. They never hold a key, a code or the address of a link. They start on the day of this version, with the first day of each passkey, agent and link that exists then.
     - **Refused tries** of 24 hours are one event with a number, because anybody can try, and nobody may fill the list.
     - **Which agent made a change** stands in `actor`, such as `agent Claude`. Older changes only have `agent`.
     - **A restore** puts the history of the file in place of the present one. The row about it says so, and the events stay.
     - **Two faults that the tests found before it went live:** without an answer from the server, the page asked without an end. On a phone, the way from the list back to History showed old rows.
- A more inspired design for the page for the sign-in and the first passkey ([sign-in.html](../pinbin/static/sign-in.html)). The owner asked for it on 24 December 2026, after they used the page. It works, and it is not urgent. Show a picture first.
- More ideas about design.

<a id="sharing-idea"></a>

#### Sharing a project or a part (built on 24 December 2026, the owner approved it on the local build)

**The owner’s answer:** links for projects and for parts, and everything is read-only. A link to the To Buy list can come later. Read-only access to all of Pinbin comes with passkeys.

- **Share** stands next to the name of each project and each part. It is blue while a link exists. The window says who can see what. **Send link** opens the list of apps on a phone, and **Copy link** copies it on a computer. **Stop sharing** asks first. A later link is always a new one.
- **A visitor** sees the same page as the owner, without lists, search and settings ([share.js](../pinbin/static/js/share.js), `ST.guest`). They can go through the steps and look at both variants. Nothing is saved. A new load of the page shows the newest version.
- **The server decides what leaves Pinbin** ([share.py](../pinbin/share.py)). It has a list of the fields that a visitor may see, so a new field stays private until somebody adds it there. Private are: other parts and projects, counts, places, notes, photos, history, wire colors and the state of the build. A shared project brings its parts with their name, model, description, drawing and legs only.
- **A warning about the owner’s copy** (`check`) comes along with a shared part. It can matter for safety. Its words speak to the owner, so “your chip” means the owner’s chip.
- **The links are in `data/access.db`**, not in the records and not in the backup file. A restore never brings back a link that was stopped. Nobody can guess a link: it has 128 random bits. An agent has no tool for links.
- **Everything under `/share/` is open to everybody**, with the files of the page under `/share/static/`. Everything else still needs the sign-in ([access.py](../pinbin/access.py)). Never put anything else under `/share/`.
- **Cloudflare Access** needs one public path. In [Zero Trust](https://one.dash.cloudflare.com/): **Access controls**, **Applications**, the menu of Pinbin, **Edit**, **Destinations**, **Manage public paths**, add `/share/*`, **Apply** and **Save** ([their page](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)). Without it, a visitor sees the sign-in. The live Pinbin has no Access anymore, so its links open for everybody who has one.
- **To Buy: Send list** (built on 24 December 2026, the owner said yes on the local build). It puts the rows that are not ordered yet into a message, as plain text: the number, the name, the model and the shop link. No price, note or order. It makes no page and no public link, because some names and numbers do not need them.

<a id="passkeys"></a>

#### Passkeys (built on 24 December 2026, the owner said yes on the local build)

**The owner’s decision:** Pinbin gets passkeys, and then the owner turns Cloudflare Access off. They agreed to the plan below. Access stays on until the passkeys work on each device and for the agent.

You open the address and confirm with your face, your finger or the code of the device. There is no password. So Pinbin also works for people without Cloudflare Access. It needs an address with `https://`, in `PINBIN_URL`. The [README](../README.md#sign-in) has the steps.

- **The first passkey.** `docker compose exec pinbin python -m pinbin.code` gives a code that works once, for ten minutes. After ten wrong codes, it is gone. So a stranger who finds a new Pinbin first cannot take it.
- **More devices.** A passkey usually comes along to your other devices by itself, for example with iCloud. Settings lists the passkeys, adds one and removes one. The last one stays.
- **A lost passkey.** The same command gives a new code. Whoever has the server has Pinbin. There is no way back by email.
- **Agents.** The person gives the agent only the address. The agent opens a page of Pinbin, the person presses **Allow**, and the agent gets its key by itself: [OAuth](#oauth). The key opens only `/mcp`, so an agent cannot make keys or passkeys.
- **Saved in `data/access.db`** ([keys.py](../pinbin/keys.py)), not in the backup file: a backup in wrong hands opens nothing, and a restore changes nobody’s sign-in. Codes, agent keys and sessions are saved only as hashes. A session ends after 90 days without a visit, and at once when its passkey goes.
- **Checks.** [`webauthn`](https://pypi.org/project/webauthn/) checks the passkeys. We do not write this part ourselves. Each question of the server counts once, for five minutes, and the device must know the person (`userVerification: required`).
- **What is open without a sign-in** ([access.py](../pinbin/access.py)): the page for the sign-in, the files of the page, `/share/`, `/healthz`, and the addresses where an agent asks for its key (`/.well-known/`, `/oauth/register`, `/oauth/token`). A page without a sign-in answers with 401 and the page for the sign-in, at the same address. So the address that the person wanted opens afterward.
- **Both locks.** With Cloudflare Access and `PINBIN_URL`, a person needs both. An agent needs one of them.

<a id="oauth"></a>

**OAuth for agents (built on 24 December 2026, the owner said yes to it).** At first, the person had to make each key by hand. The owner asked why, because their other apps do not need that. Keys by hand are gone since the same day: nobody used one, and they worked until somebody removed them. A program that cannot open a page cannot connect. The code is in [oauth.py](../pinbin/oauth.py), after the [MCP standard](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) and [what Claude needs](https://claude.com/docs/connectors/building/authentication).

- **A registration is signed, not saved.** The name of a client holds its own name and addresses, with a signature. So strangers cannot fill the database. Only Dynamic Client Registration works, which all Claude apps use. The standard has a newer way (Client ID Metadata Documents), but there the server must fetch an address that a stranger chose. Add it when an agent needs it.
- **The page** shows who asks, and the website that gets the answer. The name comes from the agent, so it can be false. The website cannot. Pinbin sends the browser on only after the person pressed a button, also after a mistake.
- **Keys.** One works for an hour, and a second one gets new ones, for 90 days after its last use. Each second key works once. When an old one comes again after two minutes, somebody has a copy, and the agent loses its access. A code that comes twice does the same.
- **An agent that did not come for 90 days** goes from the list, because its keys are dead.
- **Tried** with the real Claude Code on a local copy. The owner then connected claude.ai and Codex to the live Pinbin.

**The change on the live Pinbin.** Since 24 December 2026, only passkeys and OAuth protect it. The owner asked to remove Cloudflare Access, so its application is deleted. To go back: make a new application, put its audience tag into `.env`, and use `compose.access.yaml` on the server. A passkey also works in the app on the home screen of the owner’s phone.

**The trade-off.** Today Cloudflare stops strangers before they reach Pinbin. Later, Pinbin does this alone, so a mistake in our code counts more. Cloudflare Access therefore stays as an option in `.env`, for others too.

**The order (the owner agreed on 24 December 2026):** the electrical checks for solder, then sharing, then passkeys.

**Still open:** the owner has not said how the speed work feels on the phone. The agent’s proposal to test Pinbin with five ordinary project requests has no answer. Models for the parts on the owner’s photo list come later: not urgent, do not chase. The knob timer and Night light work on the real desk. Kadran waits for parts, and nobody has soldered it or run its new program yet. The owner cannot build until about 30 December 2026. The [plan page](https://claude.ai/artifact/DtRXncYrR6bLd2iLFk3mnV) holds both Kadran variants.

### Rejected visual directions (22 December 2026)

**Owner's reaction, 22 December 2026: all three are "spectacularly bad".** The owner's reason: too much skeuomorphism. Do not refine them. None is approved. Each shows the same fictional records: finding a part, the HC-SR04 and Raspberry Pi Pico in detail, and the Parking helper plan with a Stop.

| Direction | Idea | Main trade-off |
| --- | --- | --- |
| [Cabinet](https://claude.ai/artifact/XVZ89eNVgEL5Qw5Qk5EYG4) | Pinbin is the drawer cabinet. Each part has a place, and a project lights up the drawers it needs | It works only if the real storage matches the screen |
| [Mat](https://claude.ai/artifact/JVAUmSg9GsCrNNobEqVz4F) | Everything lies on one mat at one scale. Navigation is zoom | Weak for long lists and text. A canvas costs the most to build and to make accessible |
| [Index](https://claude.ai/artifact/WCGL1iwaF84CRfSJvP1Fbk) | One alphabetical book of parts, projects and words | It reads well and grows well, but feels least like a workshop |

**Agent's review after the reaction.** The recommendation for Cabinet is withdrawn. Each direction puts a costume (steel cabinet, repair mat, phone book) on the same content. The metaphor takes space and attention from the task.

**Source.** The demos are in commit `63421cb`, in `docs/design/demos/directions/`.

### Decision log

The complete earlier plan is in commit `30a8600`. To reverse a decision, use the linked section again and record the reversal here.

| Date | Earlier decision | Now | Why | To reverse |
| --- | --- | --- | --- | --- |
| 2026-12-22 | The owner approves each design and batch | The agent leads. The owner chooses the visual direction. Pushes, deployment, spending and live records still need permission | Owner's request | Restore the working rules from `30a8600` |
| 2026-12-22 | Folio is the approved identity | [Plain](#plain-approved-22-december-2026), chosen by the owner | Folio never fully clicked with the owner | Use the Folio UI Kit |
| 2026-12-22 | All changes go through the agent | Three direct edits allowed | A small correction should not need a conversation | Remove the direct edits |
| 2026-12-22 | Twelve mandatory safety groups block readiness | A few strong checks with three plain results | Constant blocks teach people to ignore them. Pinbin cannot stop an agent from giving spoken instructions | Use the rule catalog as the scope |
| 2026-12-22 | The full v1 specification and database come first | Reference only. Start with a small core | The design is much larger than the workshop and has not been tested in use | Build from the saved schemas |
| 2026-12-22 | Eight milestones, starting with a fictional part | One small real project first | It tests the main idea, not only the plumbing | Follow the earlier roadmap |
| 2026-12-22 | Five separate starter tools in a Library | Help that starts from a part or a step ([Look up](#plain-approved-22-december-2026)) | A beginner does not know which tool or word to look for | Build the starter tool list |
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
| 2026-12-22 | A step opens in **Holes**, two pictures from straight above | Removed. The angled 3D view is back, with colored rings | The owner rejected it, and had not been asked | Commit `d4b0f79` |
| 2026-12-22 | The interface shows only **Stop** and **Check first** in color | A test result also shows **Good** in green | The owner’s request | Remove the color of `.s.good` |
| 2026-12-22 | A beep test says only what a beep means | Every result has its meaning | The owner read a good result as a failure | Commit `2dad231` |
| 2026-12-22 | Look up groups help under questions | Headings name a thing | The owner found the questions stupid | Commit `2dad231` |
| 2026-12-22 | The middle result is called **Check this** | **Check first**, counted as “to check” | The owner found the wording weak. The new one says when to do it: before connecting or adding power | Change the label back |
| 2026-12-22 | Plain has no color, and one black and white swap marks tabs, rows and buttons | Blue, green, yellow and red with one meaning each, and three different styles for tabs, rows and buttons ([rules 3 and 4](#plain-approved-22-december-2026)) | The owner found too little color and hierarchy: “It’s bad design guidelines” | Commit `b6d21e4` |
| 2026-12-22 | Reset returns to the close view of the chosen part | Reset shows everything again. A separate **Back to …** button does the old job | The owner expected a real reset, and wants to keep the old use too | Commit `b6d21e4` |
| 2026-12-22 | Flat shows the top only | Flat shows six sides | The owner asked why the back and the sides were missing | Commit `b6d21e4` |
| 2026-12-22 | The plan fixes the color of each wire. Step groups are called Black, Color and Red wires | The person sets the color. The groups are Ground, Signal and Power wires ([rule 12](#plain-approved-22-december-2026)) | The owner used other colors, and talking about wires by color caused a mixup | Commit `f629cb9` |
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
| 2026-12-24 | The old app, the demos and the plan from before the rebuild stay beside the new Pinbin | Only the new Pinbin, in the usual places: `pinbin/static/`, `pinbin/node/`, `pinbin/examples/`, `tests/python`, `tests/js`, `tests/browser`. The page uses JavaScript modules | Owner’s request: keep one, and follow the convention | Commit `63421cb` has all of it |
| 2026-12-24 | Backups with a schedule and a second place | A backup file only: Download and Restore in [Settings](#settings-and-bench) | The owner: who runs a server takes care of their own data | Add the schedule |
| 2026-12-24 | Pinbin only in a browser tab | Also [an app on the phone](#settings-and-bench), without work offline | The owner's idea. Records without a connection could be old, and marks already wait on the device | Remove the manifest and the icons |
| 2026-12-24 | Kadran is a file with its own code, and an agent can only read it | Kadran is a record like every other project, and [one maker](#solder-project) builds every project for solder | A project is only data. Code for one project cannot help the next one | Commit `7769a9d` has the code for Kadran |
| 2026-12-24 | To put a part on To Buy, the person pressed a link between the fields | A cart next to **Share**. It is blue when the part is on the list. A row with an **Add** button was wrong: the owner found it ugly and out of place | The owner asked for a designed way | `pageButtons` in `details.js` |
| 2026-12-25 | Details of a part: six sizes of text, five heights of rows, arrows with two meanings, and fields that are always open | [Fixed rules](#ideas-of-the-owner-not-yet-specified): three sizes, one height, one meaning for the arrow. First **In your workshop**, then **About this part**, then tabs: Pins, Sources, History, Similar | The owner: “there's no sense of hierarchy”, “everything is inconsistent” | `groupsOf` in `details.js` |
| 2026-12-25 | Settings was one long column in the place of the list | [A list, and each line opens its own page](#ideas-of-the-owner-not-yet-specified) | The owner chose it from four ideas, because Settings grows | `settings.js`, and `set` in `router.js` |
| 2026-12-25 | Only the tab History of a part showed what changed, and nothing recorded sign-ins and links | [History](#history) in Settings shows everything, also sign-ins, agents, links and backups. Undo stands on the right | The owner wants a log of all of Pinbin | `log.py`, `log.js`, the calls of `log.note`, and `doneBy` in `rows.js` |
| 2026-12-25 | A place was only a few words in the record of a part | [Organizers with drawers](#ideas-of-the-owner-not-yet-specified), and places in words as before | The owner has an organizer with many drawers | `organizer` in `kinds.py` and `store.py`, `organizers.js`, `organizer-edit.js`, `put-parts.js` |
| 2026-12-25 | British English in the page, the guides and the code | American English everywhere, with a test. Old records still work | The owner asked for it | `_BRITISH_RE` in `ste_lint.py`, and `Grey` and `colour` in `core.js`, `project.js`, `solder-project.js`, `solder-data.js` and `kinds.py` |
| 2026-12-25 | The count stood between two blue buttons, always on the screen | A row that opens to one field with − and + | The owner found it ugly and noisy. They are not very happy with the new one either, and keep it for now | `stepper` in `details.js` |
| 2026-12-24 | The buttons that take something away looked like every other button | They are red. Warnings stay as they were: the owner did not like a yellow ground | The owner asked for colors by meaning | `--bad` in `app.css` |
| 2026-12-24 | **All arrived** counted at once, with Undo in a message | It asks first | A missed message meant a search through all parts | `allArrived` in `actions.js` |
| 2026-12-24 | The bar of the steps only showed how far the person is | With a mouse, each piece says its step and opens it. A wider gap stands between the groups | The owner asked for it | `barsOf` in `project-details.js`, and `gestures.js` |
| 2026-12-24 | The colors of a wire opened below its two ends | They hang right below their button, over the words. A press beside them closes them | They did not open where the owner expected them | `.cs` in `app.css` |
| 2026-12-24 | With one picture only, the size buttons started 16 px further right than the names 3D, Flat and Photo | They start at the same line | The first try kept an empty place for each missing picture. The owner: this is not good design. They were right | `#mode[hidden] + #zoom` in `app.css` |
| 2026-12-24 | A part could have a word such as “Some” instead of a count | A count is a number. Eight old records with a word show **Not counted** and an empty field, until the person counts | The owner: “Some” makes no sense, and nobody could bring it back | `count` in `kinds.py`. Remove the field when no record has it |
| 2026-12-24 | A passkey got its name from the device | The person can name it at the start and rename it in Settings | The owner asked for it | `rename` in `keys.py` |
| 2026-12-26 | One computer at GitHub runs all tests, in 23 minutes | Ten computers share the browser tests and one runs the others, in 4 minutes. The owner said yes | Each release cost the owner too much time, and their server is too weak for all tests. This is free for a public project, with 20 jobs at the same time ([limits](https://docs.github.com/en/actions/reference/limits)) | One job that runs `tests/run_all.sh`, as in `e83bc4b` |
| 2026-12-26 | Models, pins and checks of the owner’s parts are in the code | [They leave the code](#parts-out-of-the-code), and agents send models as data through the MCP | The owner’s rule of 28 November 2026. A stranger got the owner’s parts and false texts | Only with the owner’s word |

## Design principles for every Pinbin screen

- **Design from the task.** Pinbin's existing workflows are optional references. A proposal can replace the entire sequence, including where a task starts and ends. Judge it by how well a beginner can complete the task, understand risks and recover from problems. Explain what to keep or change and why. Preserve approved decisions until the owner approves a replacement.
- **Use what exists.** Before a new page or control, find the page in Pinbin that shows the same kind of thing, and use its form. Parts are always a list below the names of their kinds. A color behind a row marks what is chosen or open, never a whole list. A name of a page or a menu is one or two words, not a sentence.
- **Be consistent.** Compare appearance, behavior, timing, position, and feedback across Pinbin. Controls that make the same promise must respond predictably. Different content can require a different appearance, such as color samples in a menu. Keep the interaction the same. Allow a behavioral exception only as a last resort, and explain why.
- **Keep model controls inside their viewer.** Leave room for part names and board markings.
- **Keep related actions together.** Place controls near what they change and keep the result easy to see. A menu opens next to its trigger; an inline expansion opens predictably underneath. Do not scatter related actions or hide them in another menu just to group them.
- **Preserve useful structure.** Judge each boundary in context. A subtle divider helps the eye follow a row. A critical warning must stand out from ordinary text and links without relying on color alone.
- **Make consequences clear at a glance.** Before a tap or click, the user should be able to tell what is interactive and what will happen—for destinations, settings, saving data, and destructive actions. Check without hover.
- **Design the whole hierarchy.** Give the most important content and actions the most emphasis. A secondary control must not overpower the main choice it supports.
- **Keep essentials visible and details easy to find.** Make good use of space at each screen size. Avoid nested controls for simple choices. Use a divider only where it clarifies a boundary that spacing and alignment leave unclear.
- **Use available space for the task.** Let models, diagrams and lists use the available width and height. Fit the subject to its frame. Keep text lines short enough to read comfortably.
- **Keep the view stable across Pinbin.** Assume hands may be busy. Keep the model, controls and selection in place as content changes. Fit the key result in view. Let longer lists scroll separately when necessary. Avoid extra actions and show only essential text. Keep safety warnings visible.
- **No unnecessary descriptions.** Do not add explanatory helper text, UI narration ("Drag to turn", "Tap again to clear", "Routine edits save directly"), redundant captions under self-explanatory badges, or demo-only disclaimers. Demos should represent the real end UI; state any omitted prototype pieces in chat, not inside the screen. Keep text only when it is genuinely necessary for a novice to understand the electronics, physical action, or safety risk.
- **Make the workshop enjoyable to use.** Use the models and the way things react to make a task easier to understand and good to do. Keep the task central.
