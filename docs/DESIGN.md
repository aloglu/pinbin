# The design of Pinbin

This file holds the current direction, the look, the rules and the decisions. The plan from before the rebuild, the old app and all demos are in commit `63421cb`: `docs/`, `app/` and `docs/design/`. Its list of safety checks (S01 to S12) can still give ideas for new checks.

**This file speaks only about Pinbin.** The parts, projects, photos and builds of the owner, their server and the log of the live versions are private. They never stand here ([where they are](../AGENTS.md#private-notes)).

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
2. **Projects with saved steps.** Projects made by the foundation. Marks for done steps are saved on the server, so a person can start on one device and go on with another.
3. **The agent's side.** The agent adds parts and projects as data through MCP. Pinbin works out layout, steps, checks and pictures.

**Stage 1 is live since 23 December 2026, with the owner’s yes.** It is the package `pinbin/`. A part that has no model shows its photo.

- **Four tables, not dozens.** `changes`, `records`, `versions` and `stock`. A record is a JSON document of one kind (`part`, `buy`, later `project`), checked by [kinds.py](../pinbin/kinds.py). This replaces the database and the MCP contract further down, which were written before anything was built. Keep their safety ideas, not their tables.
- **One way to write.** The page now, and the agent later, call the same function in [store.py](../pinbin/store.py): one message, one unique reference, one or more actions that all succeed or all fail. A retry never counts twice. An edit conflicts only when somebody changed the same field. A count is the sum of its movements. Undo is a change too, and it keeps later work.
- **The page starts complete.** The server puts the records and the plans in the first script. There is no build step. The page never shows a spinner for its own records.
- **The drawing and planning code of the demos is now the engine** in `pinbin/static/js/engine/`. Two finished projects are in `pinbin/examples/`.
- **Records say what a part is and how it looks. The engine only draws it.** The model is data in the record. A part without a model shows its photo.
- **The server refuses to start without protection.** It needs passkeys (`PINBIN_URL`), the Cloudflare sign-in, or `PINBIN_OPEN=1` on a computer that only the owner can reach. It keeps one copy of the database for each day with a change.
- **On a phone, a message lies on the picture.** At the bottom it covered the field that comes next. The browser test found this.
- **Deployment:** `docker build -t pinbin:<name> .` makes the image, and `docker compose up -d` starts it. The records are in `data/`, with daily copies in `data/backups/`. Before each update, keep the old image, its compose file and a copy of the data. An older image cannot always read newer records.
- **To run it:** `PINBIN_OPEN=1 PINBIN_DATA=<folder> python -m uvicorn pinbin.server:create_app --factory`. For a fictional workshop, first run `python -m tests.sample <folder> projects draft`. `tests/run_all.sh` runs all tests.

**Stage 2: projects with saved steps, live since 23 December 2026, with the owner’s yes.** New is that Pinbin remembers.

- **A plan and a build are separate.** The kind `build` holds what the person did: the project, the variant, the done steps, the colors of the wires, and `building`, `built` or `apart`. A second try is a new build, so an old one stays in the history.
- **Nobody sets a state.** The list derives it: **Step 5 of 28**, **Built**, **Waits for parts**, **Taken apart** or **Not started**. The last step makes it built.
- **A mark shows at once and is saved in the background.** Without a connection it stays on that device, also after a new start, and Pinbin saves it later. If two devices mark different steps at the same time, both marks count. An open project looks for news every 5 seconds.
- **A done step is known by its title.** Two steps of one project may not have the same title, and a test checks that. If a later version changes the title of a step, its mark is lost in a build that is not finished.
- **A project with a done step holds its parts.** Other projects then warn. **I took it apart** frees the parts, and Undo brings the build back.
- **Resistors and breadboard holes** have their own help since 23 December 2026: [Find a resistor and Holes](#find-a-resistor-and-holes).
- Code: [projects.js](../pinbin/static/js/projects.js) (marks, states and words) and [project-view.js](../pinbin/static/js/project-view.js) (the picture).

**Stage 3: the agent’s side, built on 23 December 2026.** An agent uses the address `/mcp`.

- **Five tools, one of them writes.** `guide`, `look`, `read`, `change` and `history`, in [mcp.py](../pinbin/mcp.py). `change` calls the same function as the page, so an agent’s change stands in the same history and can be undone. The history says “Your agent”. The old Pinbin had about 60 tools.
- **Try first.** With `try`, nothing is saved, and the agent reads the steps, wires, pins and checks as the person would. A change after its try needs no second search.
- **A project is a record now.** Night light and Knob timer became records with their layouts. Projects for solder followed on 24 December: [how they are made](#solder-project).
- **The server runs the page’s own code in Node** ([worker.js](../pinbin/node/worker.js), [agent.js](../pinbin/node/agent.js)). So the agent, the page and the checks cannot disagree. Only Pinbin writes a layout. A search takes about 3 to 20 seconds.
- **Pinbin refuses, with the reason in words:** missing or wrong data, a layout with a mistake, and every **Stop**. A project that lies on the desk keeps its layout and its done steps, so that the picture matches the desk. These rules are in [work.py](../pinbin/work.py).
- **A part record can say how the part fits:** the field `fit` has its legs, size, power and limits, from the maker’s page. Then any project can use it. Pinbin draws it as a gray block until it has a model. A part that says “details not checked” gives a **Check first** in each project that uses it.
- **New checks:** the power that a part takes, a 3.3 V part on a 5 V pin, 400 mA for everything together, 200 mA for all pins together, and what one pin gives to everything on it. A pin gives power if the program sets it with `pinMode`, `analogWrite`, `tone` or a servo. The program must name its pins, because Pinbin chooses them.
- **The words of the agent** get hints from the plain language check and the list of hard words. They do not stop a change. Text from an agent never becomes a part of the page, and a browser test proves it.
- **An open page shows an agent’s change** within 15 seconds, and an open project within 5.
- **Limits, on purpose:** one breadboard, half-size or [full-size](#more-boards), with USB power. At first only an Arduino Uno, and since 26 December 2026 [any main board](#more-boards) whose record is complete. No photos from the agent. Pinbin does not compile a program.

**Drafts, approved and built on 23 December 2026.** An agent’s plan can be seen in Pinbin before anything is saved.

- **How it goes:** the agent sends `change` with `draft`, and gives the link in the chat. The project stands under **Projects**, in the group **Drafts**, with its model, steps, wires and checks. The person chooses **Keep** or **Delete**, or tells the agent what to change. The open page then shows the new version.
- **A draft changes nothing else.** It holds no parts and marks no steps. Its new parts are only on its own page. The page says what **Keep** adds besides the project, such as a part and a shopping row.
- **One project, one draft.** A new version takes the place of the old one and keeps the layout if it is still right.
- **Keep saves exactly what the person saw,** as one change. Pinbin refuses if the draft or a field changed in the meantime, or if the project on the desk has another layout. Undo gives the draft back, and it can be kept again.
- **Only Pinbin writes a draft record.** It holds the agent’s own actions, and `keep` runs them. The rules are in [work.py](../pinbin/work.py).
- **The first draft of an agent** showed two faults, and both are fixed for every project.
  - The page stayed empty after the update, because something between the server and the browser kept old program files for hours, although Pinbin said `no-cache`. Now each version of Pinbin has its files at its own address, `/static/v-…/`, so old and new can never mix. The browser can also keep them, so a page loads with far fewer questions to the server. A page that was open during an update loads again at the next step to another page.
  - The text screen in 3D had only the letters of the first projects. Now it has the complete letter table of its chip. Pinbin refuses a sign that the screen does not have, and names it.

**Speed, 23 December 2026.** Pinbin was slow on a phone. Measured on a phone-sized page with the processor slowed down 4 times, old and new one after the other. The numbers are for the two examples and one project for solder.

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
- **Not measured:** a real phone and its connection. The computer for the tests has no graphics chip, so the time that the chip itself needs is unknown.

Left for later: price comparison, calculators, a full glossary, models for more parts. There are no Look up pages.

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

**Second audit, 26 December 2026.** It covers the sign-in, the links, agents, saving, undo, the backup, the checks for solder, and the pages with a copy of the live records.

- **A correction of a model could get lost.** An agent read a part, and the part then got a new place or name. Pinbin said “Saved”, but it saved the old model. Now [pieces.py](../pinbin/pieces.py) compares the model that the agent read with the one from now. If they are the same, the correction is saved. If not, Pinbin refuses it and says why. The test had the wrong rule too.
- **The record of the wire could break a project for solder.** The project names its wire outside its list of parts, so nothing looked at the project again. The check in `_touched` in [work.py](../pinbin/work.py) now includes the wire.
- **Open, for the owner:** each saved change sends the whole workshop back, about 1.8 MB, and models are most of it. It grows with every model. The idea is to send a model only when a page needs it. This is a large change, so it waits for a yes.

**Models, 23 December 2026.** Common parts have a standard shape, so they need no photos: pin and socket rows, breadboards, capacitors, diodes, transistors, screws, posts, button caps, magnets, a battery, a small button, a chip, socket-to-socket wires and the distance sensor.

- **A family, not one model for each part.** `engine/parts/families.js` holds the flat drawing of each family, and `engine/models/families.js` its 3D model. A record picks one with its sizes, such as `{"ready": "pins", "n": 40, "long": 9.5}`. Never add a part there.
- **Sources of the sizes:** BusBoard BB170 and BB830, Vishay DO-41 and DO-35, onsemi TO-92, ElecFreaks HC-SR04, and the size in the name of a part. The row **3D model** says which parts have a typical shape only. Tests compare the sizes with the sheets, and each flat drawing with its model.
- **In a project,** a part in the TO-92 shape, such as LM35, stands there as itself and no longer as a gray block. The record says where its flat side looks.
- **Tools, boxes, tubes and tapes keep their photo,** because a model explains nothing there. A board that many makers sell needs photos of the real one, from above and from below. A photo from a shop can show another board.

**Exact models, 23 December 2026.** The owner rejected a generic model of a small board, and asked that it does not happen again, for this part or any other. It was a small piece of a project picture, made from the sizes in a guide, and then used as the part itself. Nobody had compared it with photos. Its USB socket opened toward the chip.

- **One list of marks draws both pictures.** Flat and 3D take the letters, lines and pads from the same numbers, so they cannot differ.
- **A press could get lost, fixed the same day.** The page draws its controls again when a save ends. If a finger was on a button at that moment, the button was replaced and the press did nothing. Now the page waits until the person lets go.
- **Names at the pins:** names stand outside the whole picture, also above it when a part has legs on two edges. When wires are close together, the names spread out and their lines bend. A part with eight pins or fewer always shows all its names. A test checks on both sizes that no name leaves the view or lies over another.

<a id="parts-out-of-the-code"></a>
**Parts leave the code, 26 December 2026.** The owner found that the models, pins, sizes and texts of their own parts were in the public code. That breaks the rule of 28 November 2026: facts about parts come from data through the MCP, never from the code. A stranger who installed Pinbin got the owner’s parts. The repair had these steps:

1. **The newest models that an agent had written into the code are gone.** Done.
2. **No text says “Your photo shows…” in a check, a step or the help.** Pinbin said this to everybody. For a text screen it even said **No problem found**. It now says **Check first**: read the names on the screen. A test finds such texts. Done.
3. **The MCP takes a 3D model as data.** Done. Pinbin from before refuses each change of a part that has `newshape` or `shape`.
   - An agent sends the model in the part record as `newshape`: sizes, places, colors and where each pin is. The guide “model” gives the format.
   - `node/shape.js` checks it before Pinbin saves it: only known things and numbers in range, the size of the whole part, and each pin with the name that the record has. A model has at most 90,000 characters and 5000 things. The guide “model” says this too.
   - **It waits for the owner.** The list says **New model**. The page of the part shows it with **Keep** and **Delete**. Only Keep moves it to `shape`, and the server refuses each other way.
   - `engine/own-shape.js` draws it flat and `engine/models/own-shape.js` in 3D. Both know shapes and no part. If the pins of the record change later, the picture shows no names, so a name never stands at a wrong pin.
   - **Weak point:** an agent without a browser cannot see its own model. The guide tells it to say so.
   - **The first two models that an agent made from photos** showed what was missing. A pin on the back has `under`, so its name never stands on the front. A pin whose name would cover the name of a pin nearer to the edge has `inner`: its name comes when it is chosen. A pin says what projects use it for by the id of the part, not by the drawing, and not when two pins have the same name.
   - **Keep takes the explanations of the pins from the record.** So write `role` and `say` into the record together with the model.
4. **The owner’s parts moved out of the code** into their own records: models, pins, voltages, checks and sources. Done. The code knows no part by name now.
   - **How it works now.** A record has `shape` (how the part looks), `fit` (its legs, limits and words) and `src` (its sources). `ART`, `SHAPES`, `PINS`, `FIT`, `PADS` and `SRC` are empty at the start, and only `records.js` fills them. A check names a source by its row in `src`.
   - **Ready-made models** stay in the code, because they are common shapes without the name of a part: resistor, LED, breadboard, pin row and 14 more. `READY` in `parts/families.js` has them. An agent sends the name and the sizes, such as `{"ready": "pins", "n": 40}`.
   - **A model can say more than before,** so that the old models could become data without a loss: `rod`, `ball`, `ring`, `tube`, `sheet`, `faces`, own materials (`stuff`), `grid`, `tilt`, `roll`, and `stand`, how the part stands in a project. `face` names the side that a list shows.
   - **`fit` can say more too:** `board` (a main board), `screen` (a text screen), `solder` (how it sits on a board for solder), `like` (it stands like another part) and `printed`. `node/fit-data.js` checks all of them.
   - **What was compared,** before and after: the texts of all projects, the pictures of the parts from 4 sides, the projects in 3D and flat, and the pictures in the lists.
   - **New code and new records went live together,** because the new code shows a part without a model until its record has one. The old image cannot read these records, so go back only with a copy of the data.
   - **What a stranger still gets:** the two example projects in `pinbin/examples/`, and the simple shapes above. Old versions on GitHub keep the parts for good.
5. **A test starts an empty Pinbin** and fails if one of the owner’s parts is in it. Done. It is step 4 of [the plan](#one-plan).

<a id="one-plan"></a>
**One plan, 26 December 2026.** Two lists of open work became one. The owner approved this order and said to start. Each push and each change to the live Pinbin still needs their yes.

1. **The public project is clean.** Done. The owner’s data left the test files. `tests/projects/meter/` is an invented project for solder, and `tests/parts.json` has invented parts with simple numbers. The tests work out each expected number from them. The two examples in `pinbin/examples/` need an Arduino Uno and common parts, so the tests keep the legs and limits of these, from the makers’ pages. This file and `AGENTS.md` are clean too: what was private in them is in [private notes](../AGENTS.md#private-notes). Old versions on GitHub keep everything.
2. **The gaps in the tests are closed** in `project.js`, `fit.js` and `solder-*.js`. Done and live. An invented project with one of each piece (`tests/js/every-piece.mjs`) and the test meter now have a test for every text that a person reads: `made-project`, `electric`, `solder-project` and `solder-electric`, with `meter-texts.json` and `solder-checks.json`. A person must read each line that changes there. The mutation tests leave only changes that no person can see. The new tests found five faults, all corrected:
   - Things behind one shared button, or several colors in one light, counted as one thing. So 500 mA through one button got no Stop. Now `together` in `project.js` adds the ways, and a resistor that they share still holds all of them back.
   - Two resistors into one light counted as one.
   - Lights in a row without a resistor got the text “has a resistor, with 0 Ω”. Now it is a Stop.
   - The planner stopped with an error for a button with a round body, which the guide allows.
   - A text could not name the wire of a screen with `{at …}`.
3. **Fixed numbers left `solder-electric.js`** and are in the records now: the volts of a battery and of each pin that gives power, the limits of a signal pin, how much more than its power a signal leg can take, and how hot a resistor can get. Done and live, with the owner’s yes. The checks of the live projects stayed the same, word for word. An old record without the numbers gives **Check first**. What is new for the person:
   - A battery that does not fit the charger of the board is a Stop.
   - The 5 V pin counts what the parts take from it, like the 3.3 V pin.
   - A resistor behind a signal pin counts its heat too.
   - `io` on a breadboard is the exact limit. Before, 0.3 V more was allowed, and no record said so.
4. **Tests keep Pinbin empty and the public project clean.** Done and pushed. It changes nothing on the live Pinbin. There are three:
   - **An empty start** (`test_public.py`, `records.test.mjs`, `tests/browser/empty.mjs`): a new Pinbin has no part, project, organizer or photo, and the tables in the code are empty. Each page says so in words.
   - **What the public files may hold** (`test_public.py`). No address of a shop or a maker, except for the parts of the two examples. Each other part in `tests/parts.json` must name the invented maker. No new photo, backup or other data file, and no mail address. A new exception is a decision that somebody writes into this test.
   - **The private check** (`tests/private.py`) compares every public file with a copy of a real workshop: names, notes, sentences and the numbers of the models. The copy stays in a private folder on the owner’s computer. GitHub cannot run this one, because the list of names would then be public. So run all tests on that computer before a push, with a new copy.
   - **What the private check found on its first run:** step 1 was not complete. The invented project `meter` still had about 110 sentences from a private project, one test had the name of that project, and some parts for the tests had sentences and names from real records. All of them are new now.
   - **Weak point:** it finds copies, not a similar idea in other words. A list of allowed words, `fine.txt`, stands in the private folder. Read each new line before you add it.
5. **An agent sees its model before it sends it.** Done and live, with the owner’s yes.
   - **Two pictures** come with `try: true`: all sides, and each pin with its name. `read` with `pictures: true` shows a model that is in Pinbin already. An answer has room for two models, because one picture has up to 1 MB.
   - **Warnings, never a refusal:** a pin in the air or beside the part, words that lie on nothing or that something covers, and a thing that is open or turned around where the person looks into it. They come as text too, also with the real change, because some apps do not show pictures to the agent.
   - **`pinbin/node/picture.js`** draws them with the models of the page. It needs no browser and no graphics chip. It uses one package, `@napi-rs/canvas` (MIT, 35 MB), only for letters and PNG files. Without it, or when a model needs too much, Pinbin works as before and says that it has no pictures.
   - **Memory:** the first version needed about 540 MB, and the live Pinbin can use 384 MB. Now each picture uses the same memory again. Models of a real workshop, also very large ones, passed in a container with 384 MB. The slowest took 17 seconds with one processor.
   - **Tested with real agents:** Claude Code and Codex got the pictures and read a word in them. Not tested: claude.ai, ChatGPT and Gemini. Users report that ChatGPT often gets no pictures.
   - **It also found two faults in the page itself**, both corrected in `own-shape.js`: the person looked through the walls of an opening in a `rail` along `x`, and a `tube` had open ends.
   - **Weak point:** Pinbin does not know the real part. No warning does not mean that a model is right.
6. **Labels around round things.** Done and live, with the owner’s yes.
   - `bent` went around a round thing that lies from left to right only. Now `along: "y"` goes around a can that stands. One calculation, `bentAt`, serves the page, the flat drawing, the room of the thing and the warnings.
   - The label stays above the surface all the way around. Before, its sides were at the same height as the can. From above, only the half that somebody can see is drawn.
   - The warnings of step 5 look at round labels too: in the air, covered, or bent in the wrong direction.
   - The guide “model” has an example of a can, and a test checks that example. It also has the size limit of 90,000 characters, with ways to make a model shorter. The error says how long the model is.
   - **Weak point:** a label follows a tube with the same width everywhere. It does not follow a cone or a ball.
7. **Small corrections and a list.** Done and live. Later, a check of real models found two faults in step 5: glass showed colors of the picture before it, and a mark beside its print or in a hole gave a false warning. Both are corrected with tests, and live.
   - **One piece of a model:** the action `model` with `pieces` (`pinbin/pieces.py`). A place has the same name as in the messages, such as `items 3: marks 0`. Pinbin makes a normal new model from it, so every check, the pictures of `try` and the wait for **Keep** stay the same.
   - **Two lists for agents:** `look` with `missing: "no-model"` and `missing: "new-model"`. A resistor counts as a part with a picture. The page does not have these lists.
   - **Words on names:** in 6 of the 66 steps of the test project, words such as “2 down” covered the name of a leg on a phone. In one step this also happened on a desktop. Now they take the nearest free place (`freePlace`). A browser test looks at each step of each project.

Three smaller changes of the same day are live too:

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

<a id="curves-and-letters"></a>
**Curves, letters, handles and windings** (27 December 2026). The owner sent nine models with faults. Four of the causes were in Pinbin, and not in the models. The owner looked at three new models with the changes below: “Yeah, looks great.” Live since the same day. New models were then sent as data, and they wait for **Keep**.

- **Round things are round.** A circle has so many sides that nothing is more than 0.01 mm away from it (`sidesOf`). A line of points with small turns becomes a curve (`curved`). A turn of more than 37 degrees stays a corner. This also makes the models smoother that the owner kept before.
- **Right letters.** A small letter was drawn as a capital, so **200m** on a meter became **200M**. Now small letters, accents and signs exist. Normal words use one of four fonts (`sans`, `narrow`, `serif`, `mono`) that come with Pinbin, so they look the same on each device. An agent can leave the width out. If words are far from their usual width, the agent gets a warning.
- **Four new things for agents:** `body` (a handle), `coil` (wire or tape on a reel, with its loose end), the mark `around` (words around a point), and `smooth` for `faces`. The numbers are in `engine/curves.js`, and the page, the flat drawing and the pictures for an agent all use them.
- **Faults that only the page showed.** When the letters came late, a print with a hole was wiped out. A clear place of a print hid the words below it from some sides. In the flat drawing, a print lost the wrong piece at its hole, and a rim hid a label that lies deeper. Tests find all four.
- **A photo as the label** was not chosen. It is exact, but it also shows glare, shadows and damage, and it cannot be read close up.
- **How to trace.** Make the photo straight first (four corners to a rectangle). Measure words and curves in it, and trace a logo as a `path`. Measure a handle at right angles to its own line, not by rows. Two handles that are the same get the same numbers.

Photos of real parts stay outside the repository.

**Deferred.** Offer comparison, refunds and replacements, detailed permissions, export permissions, first-test and per-mode clearances, and physical fit checks. 3D models are illustrations.

### Plain (approved, 22 December 2026)

Demo. The owner chose it: “I most certainly want to build Pinbin on Plain, yes. This is a good design language for us.” The owner had asked for something more utilitarian, with a coherent and consistent design language, and has no examples to share.

Rules of the language:

1. One row shows every record: part, pin, wire, step and check. Name on the left, value on the right.
2. One place explains the selected thing: under the picture. It has a fixed height, so nothing moves. The heading, the text and the buttons each keep one place in it. A wide screen sets the heading on the left, larger text beside it, and the buttons in the top right corner, like the picture's own controls.
3. One selection style: a light blue row with a blue bar at its left edge and a bold name. An open tab has a bold name and a blue line under it. Both differ from a button on purpose.
4. Each color has one meaning. **Blue** is for the chosen thing, links and the one main button, which is filled. **Green** is for done, built and **Good**. **Yellow** is for waiting and **Check first**. **Red** is for **Stop**, and for each button that takes something away. In the window that asks first, that button is filled with red. All other color belongs to parts, wires and the rings around holes. **Good** is about one test, never about the whole build. Those labels judge a build, or a choice such as a resistor for an LED. A part on its own never carries one. Its advice shows as **Before you connect it**, with **Not checked yet** in Details. The owner saw the old label, **Check this**, on most sensors and could not tell what it asked.
   - Order in a row: the name is the strongest. Its value is smaller and gray. A state has its own mark and color. Names of projects are bold. Group headings sit on a gray band.
   - A test keeps every text at a contrast of 4.5 to 1 or more, in light and dark. The owner uses dark.
5. The picture of a part is realistic 3D. The interface around it stays flat. Flat drawings serve small list pictures, exact wiring and parts with no model. One tap changes between 3D and flat, and the selection stays.
   - **Flat shows six sides:** Top, Bottom, Front, Back, Left and Right, in a row under the picture. They are drawn from the 3D model without perspective or shadow, so flat and 3D cannot disagree. The wiring keeps its own drawing for Top, and for Bottom on a board for solder. A side with no source says **This side is not drawn in detail yet**.
   - **Reset** shows everything again: no choice, no dimming, the first view. It keeps the open tab, 3D or Flat, the variant and the marks for done steps. The start button then says **Go on with step …**.
   - **Back to step …** (or the wire, or the part) appears in the picture after the person moves the view. It returns to the close view of the chosen thing. Reset did this before.
6. One typeface, Atkinson Hyperlegible Next, because it separates 0 and O, and 1, l and I.
7. Desktop shows list, picture and rows together. A phone shows the list, then the picture above the rows.
8. The list on the left goes to a page. The rows on the right only show. A row lights its part in the picture and explains it in the strip, and an **Open** button there goes to its page. No row on the right leaves the page.
9. After Open, the header names the page to go back to, and the list on the left keeps its place. Back restores the tab, the selected row, the scroll position, the previewed fix and the camera. The browser's Back does the same.
10. A change that can be undone happens at once and offers Undo, also after moving to another page. A change that cannot be undone asks first and says what is lost. The demo has none.
11. The header of a project counts its results, for example **1 Stop** and **1 to check**. Pressing the count opens the list of checks, worst first. A phone shows only the count of Stops when there is one.
12. **The person chooses the color of each wire.** The plan only suggests one. A person takes the nearest wire of the right type. A plan or an agent that names wires by color then speaks about colors that are not there.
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

**Costs and limits.** A new detailed model needs the maker's size drawing and hand work. Common shapes come from a value or a leg count. The 3D library adds 670 kB.

**Descriptions: style approved by the owner, 22 December 2026** (“The way you write the description is good now”). The reader knows very little about electronics, and the first descriptions were hard to understand. The texts passed the STE check, but they explained one unknown word with another. All texts in the demo are rewritten to these rules:

1. Say first what the thing does for the person. Then say what to do, and what happens if it goes wrong.
2. Do not explain a technical word with another one. Write “electricity” and “the way back”. Do not write “current” or “return path”. Keep a technical word only if it is printed on the part or the person must search for it, and make it tappable.
3. Use one comparison everywhere: water in a pipe. Voltage is the pressure, current is the amount that flows, and a resistor is a narrow piece.
4. Put numbers last, and say what each one means. “5.9 mA” alone says nothing. “It can take 20 mA, so it does not burn out” does.

A test refuses a list of technical words, long texts and long sentences. It cannot tell if a text is clear. The owner's reading is the real test. Agents write most texts in the finished app, so the MCP instructions must carry these rules with examples.

**3D models from photos (planned, not proven for a new part).** The owner expects this. An agent builds the model in code from the photos, the maker's drawing and measured sizes, and the owner compares it with a photo. A photo shows the look. It does not give the size, the hidden side or the pin functions, so those need a source or stay marked as unknown. First result: [First real projects](#first-real-projects).

**Phone view.** The demo can switch to phone size, because the owner reviews both on one computer. Every later demo needs the same switch. Sizes come from the page frame, not the window. The switch is not part of Pinbin.

### First real projects

**2026-12-22.** The two public examples and one project for solder were the first projects. What they taught:

- **A test for a short does not find a wire in the wrong line.** If a ground wire is in the + line, nothing beeps between + and −. The pin names of a text screen can be only on its back, which makes this fault easy.
- **A step with a screw for the contrast lists its results.** Light without letters is a normal result there.
- **One fault can stop two parts without a hint,** for example when the program ignores the knob while the button is down.
- **A plan needs a test for each part before the next one is added,** not one test at the end. One measurement at a time helps faster than a whole page.
- **Two extra legs do not prove that a part has a button.** Compare the name of the part in the list, and give a test that tells a bad fit from a missing function.
- **Order of power.** First try with USB and no battery. The battery comes last.
- **Wire order.** All black wires first, then signals, then red.
- **If a program expects certain pins,** they are fixed in the data of the project. A new plan must keep them, or the program must change too.
- **Keep space on a board for solder.** On a board that is too small, a battery lies against the solder side, and there is no room for a mistake.

**New in the design, for the owner to judge**

- **Steps in groups, one action each.** **Done** marks a step and goes to the next one. **Not done** takes it back. The browser keeps the marks. The finished app needs them in the build record.
- **Variants** sit in the project header as two buttons. A change of variant shows what differs, on the picture and in the strip. If a step of the other variant is already done, the page says which wire to remove first.
- **Turn over.** The board turns to the side of the chosen thing. A button turns it by hand. Text always counts holes from the side that shows.
<a id="wiring-picture"></a>
- **What goes where, at a glance** (live since 27 December 2026). It is easy to push a wire into a wrong hole, and the owner wants to see at once what goes where. A first view, **Holes**, showed both ends from straight above. **The owner rejected it**, because nobody asked them first. On 27 December 2026 the owner saw a picture of a new way and said yes to it. A step with a wire on a breadboard now works like a step with a part:
  - **The wire hangs above its two empty holes,** with a thin line down to each one. Before, its black end hid the hole.
  - **The board and the parts stay in full color,** so a person can count the holes. The wires of the steps before it look like glass (`glass` in `M3.show`). A part in front of a hole becomes glass too. The main board stays clear, because the person reads its names, and gets a small opening at the hole.
  - **The view is steeper.** If the wire covers its own hole, the board turns a little (`TURNS`, `M3.clearest`). `M3.before` measures it on the real model.
  - **The name of a hole also gives the name that is printed at the pin,** such as “j8 · D25”. The Wires list and the flat drawing have it too.
  - **A board for solder keeps its picture.** The new way was worse there: a black wire disappears on a dark board, and the wire must lie on its way.
  - **Weak points:** the board can turn between two steps. A name can cover a piece of a part when no better place is near. Nobody compared the picture with a real breadboard yet.
- **Names in the picture** (`place-names.js`). The owner saw lines of names that crossed after a turn of the view, and white names on a white board. Now no lines cross, and no name covers a ring, a leg or another name. While the view moves, a name stays with its hole. After a fault, one name moves, as little as possible, to a place with air around it. The first version moved all names of a part at once, which looked jumpy: about 7 moves for each name in a long drag, and now about 2 on a desktop. A name is black with a white edge, in light and in dark colors. The names on the page of a part are as before.
- **Rings change color with the place.** The owner did not want white rings. A ring is magenta on the white breadboard and light blue on dark places: the Arduino, the screen and the green board. No wire has these colors.
- **Every test says what each result means.** Silence was the good result of the test from + to −, but it reads like a failure. A test now lists all its results in one order: no beep, one short beep, keeps beeping, on and off. Each one says **Good** in green, **Stop** in red, or what to do. The owner approved the list. Voltage steps and the first USB step do the same. The first step with the meter touches the two tips together, so that silence later means something. An automatic test refuses a meter step without results.
- **Look up headings name a thing.** The groups are Resistors (**Find by size**, **Find by color**), Breadboard and Words. The owner found question headings such as “Which one do I need?” stupid. Plain words help a beginner. Talking down does not.
- **Find a resistor by its size.** The owner asked for it. Look up could only turn colors into a size. Now a size also gives its colors: 121 common sizes in a grid, the band names on the model, a switch for 4 or 5 bands, and a meter check. A step with a resistor and a resistor's page lead there. Search takes “220 ohm”, “4.7k” and “4k7”.
- **Counting on a board without names.** Dots follow the count from the known hole to the first leg, with the numbers next to them.
- **The view follows the step.** It goes to the chosen holes, wire or part, and keeps at least 50 mm in view. If the person moves it, it stays there, until the chosen thing would be outside the picture. **Reset** goes back to Pinbin's view. It is gray when there is nothing to reset. **Turn** and **Reset** are words, because the old icons looked alike. This replaces the corner button.
- **If something is wrong** sits under Checks. Each problem lights the parts to look at.
- **Hole words.** A board without printed names gets directions from a corner or from a part that is already in place. A test follows the directions back to the hole.

**3D models from photos.** A model from photos and published sizes comes close to the real board. Fine positions are estimates. It takes much careful work.

**Wire routes need a real planner.** The owner asked for a fundamental fix, because nobody should check routes by hand. A bad route costs little on a breadboard and a lot after soldering.

- **What went wrong.** Agents chose the wires one by one. The test counted lines that cross, but it did not ask if a hole can still be reached.
- **Done now.** [clearance.js](../pinbin/static/js/engine/clearance.js) knows the size of parts, wires and the black ends of jumper wires. It finds everything that lies on a hole that a wire or a leg needs, and flat wires that cross. A mistake shows **Stop** as the first check.
- **How it works.** Pinbin chooses the routes, not the agent. The agent gives the parts and what connects to what. Pinbin shows no wiring steps before a layout passes every rule.
- **Breadboard: built on 23 December 2026.** [planner.js](../pinbin/node/planner.js) measures any layout (`judge`) and searches for a good one (`search`). It chooses the places of the parts, the holes, the pins of the Arduino, both long lines, the order of the wires and how the loose boards lie on the desk. [plan.test.mjs](../tests/js/plan.test.mjs) gives it each kind of mistake and follows every connection of the saved result with separate code.
- **Never allowed:** something over a hole that is needed, two connections that touch, a missing connection, parts that collide, flat wires that cross. **Avoided, most important first:** a high wire where the hand reaches a knob or a button from the front, a crossing, a wire over a hole that a later wire needs, a wire in front of the screen.
- **Result for Knob timer.** Crossings from 24 to 5, drawn the same way. The 5 are between the four wires of the screen, because of the order of its pins. No rule is broken, and the longest wire does not get longer. The [saved plan](../tests/js/knob_timer.planned.json) needs other pins, so five lines of the program change.
- **What the pictures taught.** The first results had few crossings, but wires hung in front of the knob and then in front of the screen. Numbers alone did not show it. Look at each new kind of layout in 3D before you trust the score.
- **Still open for the breadboard.** Several searches with different seeds do not end equally well.

<a id="more-boards"></a>
**More kinds of main boards** (live since 26 December 2026, with the owner’s yes). Before this, Pinbin planned only for a 5 V board that lies next to the breadboard. Now the record of any board says what it needs, and no board is in the code.

- **Always in the breadboard, with its front up.** A board with pins has `legs` and `body`, like any part. It stands at the left end of the breadboard, and its USB socket looks to the left. So the person sees its names, its buttons and its light.
- **Wide boards.** If the two rows of pins are 10 holes apart, as on many ESP32 boards, only one row keeps free holes. The planner then uses only the pins of that row (`wideSeats`, `openOnly`). It tries both places of the board. If a project needs pins from both rows, the agent hears which pins are free and which connections find none.
- **A tight place.** Next to a wide board, the hole is 1.14 mm from its edge, and the black end of a wire needs 1.24 mm. So the black end may press a little against the main board (`TOUCH`). Nobody tested this on a real breadboard yet.
- **Rejected by the owner on 26 December 2026:** the board next to the breadboard on sockets (nobody sees its pins), the board upside down (nobody sees its names), and one row of pins in each of two breadboards.
- **Full-size breadboard.** A project can name its breadboard in `bread`. Its record needs the ready-made model with the size half or full. Column 1 is at the same place in both, so a longer one only goes on to the right. The planner first tries the 30 columns next to the main board. If no layout fits on the half-size one, the agent hears about the full-size one.
- **Wires know the height of each part.** The owner saw wires that went through a distance sensor. Now each part has its height from its model (`highOf`), and a wire in the air never crosses a part that is higher than 17 mm (`AIR`). The check on the page (`clashes`) says it too. A model that floats above its holes or sinks into the breadboard gives the agent a warning ([stand.js](../pinbin/node/stand.js)).
- **The right USB cable.** The record of a board says its kind of USB socket (`socket`: B, mini, micro or C) and which part is its cable (`cable`). The picture, the parts list and To Buy use that cable. Before, each project asked for the square one, type B. The owner saw it. A board with pins must say it. A record without it has the square socket. The step with the cable now shows the whole plug. The plug goes into the socket of the model, measured from the face of the board (`faceOf`). An agent hears if the model has no socket at that place (`plugged` in stand.js).
- **Less glare** (the owner, 26 December 2026). A black board turned gray from some sides, because it showed the lamps. Everything that is not metal now reflects 35 percent of the light (`SHINE` in `models/index.js`). The brightest view of a black board fell from 169 to 98 of 255. Metal keeps its shine.
- **Models reach the planner.** The server sends the models of a project’s parts to the planner, because they say how high each part is. A new, higher model can give a project another layout. A project that is on the desk keeps its layout, and the page shows such a wire as **Stop**.
- **Time.** A wide board or a long breadboard takes three deep searches, about 30 seconds. The server waits 75.
- **Volts.** The name of a supply says its volts (`5V`, `3V3`). With two supplies, the one of the signal pins gets the + line at the back and the other one the + line at the front. The wires of the lower one are orange, and three beep tests check each line against ground and the two lines against each other.
- **New checks.** Too many volts at a pin (`most`), also through two resistors that lower them. A part that does not say which pins send (`gives`), or how many volts it needs to notice a signal (`hears`). Two supplies that touch. What a supply has left (`spare`), and what the board takes itself (`self`).
- **Not done:** two breadboards, power from a battery, and a part that joins the signals of two supplies. Nobody has built such a project yet.
- The invented boards are in `tests/js/more-boards.mjs`, with their layouts beside it.

<a id="solder-planner"></a>
**The solder board has its own planner (built on 23 December 2026, not in the app).**

- **How it works.** [solder-planner.js](../pinbin/node/solder-planner.js) knows no project. The input says which points there are, what connects to what, which parts may move and which pins may swap. The script that ran the planner is in commit `63421cb`. It tries many layouts with straight lines first. Then it gives each wire a real way with bends.
- **Never allowed:** a wire over any solder point that is not its own, a third wire on a point, a wire over the edge or a post, a missing or wrong connection. A mistake shows **Stop** as the first check. **Avoided:** crossings, length and bends.
- **A capacitor must be wired directly to the part that it helps.** The first results had few crossings, but the capacitor of the screen was 25 cm of wire away from the screen. There it does nothing. The data now names such pairs (`together`). A low number of crossings does not prove a good plan.
- **Result.** The first project for solder has 10 crossings, and 57 before. No rule is broken. No search reached zero, because the pins of two boards can have different orders. The result depends on the seed and the time: from 10 to 20.
- **Words.** The page makes the wires, their order, their names and the hole words from the plan. Each wire starts at a point that already has solder. Left and right swap when the board lies on its face.
- **Tests.** [solder-project.test.mjs](../tests/js/solder-project.test.mjs) measures every wire again with separate code and gives the check each kind of mistake. [solder.test.mjs](../tests/js/solder.test.mjs) plans a small board that lives only there.
- **Limits.** Nobody has soldered a planned board yet. The big parts stay where the input puts them.

<a id="solder-project"></a>
**A project for solder is only data (live since 24 December 2026).** The first one had its own code: its steps, texts, drawings and 3D scene were written by hand. Now [solder-project.js](../pinbin/static/js/engine/solder-project.js) makes all of it from the record, as `project.js` does for a breadboard.

- **What a part knows** is in [solder-fit.js](../pinbin/static/js/engine/solder-fit.js): its legs, how a sentence names it, how it goes in, and how to test it. Every project shares these records.
- **What the project says:** parts, connections, the order to solder (`solder`), what each wire is for (`wiring`), beep tests (`tests`), variants, and what comes after the soldering (`stages`). A text names a place as `{at slide.1}`, so it follows the layout.
- **The safe order is not in the data.** Pinbin always makes it: tests without power, parts, ground, signals, power wires, beep tests, USB, and the battery last. The server refuses a battery in an earlier stage.
- **An agent can change the words of such a project.** A change that needs another layout is refused, for every variant. Pinbin cannot plan a new board for solder yet. The planner exists, but it does not know yet which parts may move or where nothing may go. **Ask the owner before this is built.**

<a id="solder-electricity"></a>
**The electricity of a project for solder (approved, built and live since 24 December 2026).** [solder-electric.js](../pinbin/static/js/engine/solder-electric.js) works out the voltage at each point, for every variant, every position of the switches, and with each button pressed alone and all together. It counts with a full battery and an empty one. It looks at the connections. Whether the wires make these connections is an older check.

- **Stop** for: plus on minus, two sources of power on one wire, a battery the wrong way around or without a way back, a part or a pin with too much or too little voltage, a part without ground or power, a capacitor the wrong way around, a resistor that gets too hot, a battery that does not fit the charger, too much from a pin or from a pin that gives power, and a leg without a wire. **Check first** for: a pin that cannot measure what it gets, a pin on plus or ground, two pins on one connection, a part that works only with USB, and a number that no record gives.
- **The numbers are in the record of the part** (`fit`), and their sheets in `src`. No number of a part is in the code. The guide “part” explains each field. If one is missing, Pinbin says so with **Check first** and does not guess. Without a voltage it says nothing good at all. A record from before 26 December 2026 has only the names of its pins, so it gets these messages until an agent adds the numbers.
- **When two sources differ, the lower limit counts.** The page of a maker can promise more than the circuit drawing of the same board allows, and the chip on the board takes a part of it. If some copies of a board lower the voltage and some do not, the lowest limit of its chips counts.
- **Not covered:** the program, the plug of a real battery, the soldering, and the short high current when power comes on.
- **Before a part that works with 5 V comes in,** its signals to a 3.3 V board need a check. On a breadboard, this check is there since 26 December 2026.

**One foundation for every project (approved and built on 23 December 2026).** The owner asked if the planner works for any project or only for the timer. The honest answer was: the planner did, but its list, the texts and the 3D scene were written by hand. The owner approved this order: sizes and pins with the parts, then steps, texts and scene from the plan, then a new project with nothing prepared by hand.

- **A project is data only:** a [JSON file](../pinbin/examples/night_light/project.json) with the parts, what connects to what, the try-out steps and special help, plus a program and a layout. An agent sends this. It holds no place, hole, wire text or drawing.
- **A part record** ([fit.js](../pinbin/static/js/engine/fit.js)) holds its legs, size, how it may turn, how it goes in, its test, what each wire does, its own checks and help, and its electrical limits. Every project uses the same record.
- **The generator** ([project.js](../pinbin/static/js/engine/project.js)) makes the wires, hole words, safe step order, free test holes, checks, help and flat drawing. It puts the chosen pins in the program. What a pin must be able to do follows from the program. [models/index.js](../pinbin/static/js/engine/models/index.js) makes the 3D scene.
- **Checks that follow the electricity.** From plus and from each pin that gives power, Pinbin follows every way to minus. **Stop** for: an LED or transistor without a resistor, too much for a part or a pin, a switch from plus to minus, a leg without a wire, a pin that nothing holds at rest, the wrong voltage. Ways that share a pin, a button or a resistor count together. A second check follows the holes and wires and finds a layout that does not match the project. A part without numbers gives **Check first**.
<a id="safety-corrections"></a>
- **Swapped parts, motors and heat (live since 27 December 2026, with the owner’s yes).** The agent sent wrong circuits through the real checks and found mistakes that they did not see. [limits.js](../pinbin/static/js/engine/limits.js) has the texts and the rule for the diode, for both kinds of boards.
   - **Plus and minus swapped** at a part, and a light the wrong way around: **Stop**.
   - **A motor or a relay without a diode beside it: Stop.** The record says it with `coil: 1`, and the diode has `diode: 1`. A resistor may stand next to the diode if the electricity of the motor makes at most 5 V in it. If the record does not say if a part with two equal directions has a coil: **Check first**.
   - **A resistor that gets too hot: Stop**, now on a breadboard too. If the record has no `watt`, Pinbin asks on a breadboard only above 0.1 W, because usual resistors take 0.125 W or more. On a board for solder it always asks.
   - **On a board for solder,** Pinbin now also counts with lights, diodes and motors: it finds which of them are on, with each pin on and off, and with the other pins the opposite.
   - The checks of all live projects stayed the same.
   - **Open:** No human expert has checked the 5 V and the 0.1 W. A capacitor in a row with a speaker (AC coupling) is a known limit: Pinbin uses DC analysis, so it treats the capacitor as open for steady current. (All pins together on a board for solder and a four-diode clamp around a coil between two pins are closed on the local build in 1g and 1i.)
- **Proof 1, Knob timer.** It was written by hand first, and is now data plus a layout. Its wires, holes, pins, program and step names did not change. A few sentences did.
- **Proof 2, Night light.** A light sensor, a 10 kΩ resistor, a button and a yellow LED. The planner found a layout with no crossing and nine wires in about 30 seconds. The page needed no code for this project.
- **What Night light taught.** A broken LED looks like a wrong wire, and the guide did not test the LED. So Pinbin adds two blinks to the start of the program, for each LED that a pin lights through a resistor, and a step after “Send the program” that says what each result means. It does not guess for an LED behind a transistor. Open: the program starts with a guessed number for “dark”. In a simulation, it fails when enough light gets past the hand. A press of the button replaces it.
- **The long lines were wrong.** The board model mirrored them. Now both sides have the same order: with a in front and 1 on the left, − is behind + on both sides. Every wire names a line by its sign. The step “Turn the breadboard” says to follow the signs on the real board if they differ. The lesson: never draw a common part from memory, and compare it with a photo first.
- **Parts in use.** A built project keeps its parts. A project that needs more than is free says so next to Start, in Parts and in Checks. Pinbin says nothing when the number that the person has is not exact or when parts are ordered. A project that is taken apart frees its parts.
- **Proof 3, only in the tests.** Two buttons, two LEDs and a part with only a size. It found a real gap: the planner expected every project to use the + line. A part without a drawing appears as a plain block of its true size.
- **Limits at that time.** One Arduino Uno, one half-size breadboard, 5 V, and two stages (such as “Add the sound”). It does not add up the power of a whole project. The dictionary examples still belong to Knob timer.

**Open questions.** What shows at a glance where a wire goes? Is a view that moves by itself helpful or annoying? Do both plans read well with busy hands? Should Done marks sync between devices?

**Dropped on 23 December 2026: use another part instead.** The agent already knows what the owner has, and one sentence to it does more than a stored suggestion could. The same question goes for each new feature: is it better than asking the agent?

### Settings and Bench

Bench is the only layout. The owner chose it on 24 December 2026.

- **A large screen:** the list on the left never goes away and never changes by itself. The details stand in a window that floats over the picture, with the same space on each side. The picture stands in the middle of the free space beside it. The button Details, above the window, puts it away. The next choice brings it back.
- **A phone:** a page takes the place of the list. An arrow before its name goes back.
- **The buttons of the picture:** they stand in one row above it, and nothing lies on the picture. Closer, farther and Reset are one group, next to the kinds of picture. On a phone the group is at the right. The sides have a row of their own below. `room()` is the space that the details cover.
- **Each 3D model keeps its view** when the person opens something else and comes back. Reset is active whenever the view is not the first one.
- **What is chosen is bold, and nothing moves.** Buttons have space for the bold letters from the start (`data-bold`). Rows get thicker letters of the same width.
- **Search** is a button beside Settings. It opens a field over the whole bar, at once and without an animation. Nothing else moves. The field never lies behind a name or an arrow, so a press on those cannot open it. ×, Escape or going away with nothing typed closes it. The key `/` opens it.
- **To Buy** is the name of the shopping list. The records still call it `buy`.
- **Settings** is a list, and each line opens its own page (`pinbin/static/js/settings.js`). The colors are for one device only.
- **A backup** is one ZIP file with `pinbin.db` and `photos/` ([backup.py](../pinbin/backup.py)). Restore has two steps. Pinbin reads the file, checks everything in it and says what is in it. Only after a yes does it take the place of all records, in one transaction. The number of the newest change goes up, so every open page sees the restore. What was there stays in `data/backups/before-restore-….zip`, the last five. If a photo cannot be written, the old photos and records come back together. The agent has no tool for it.
- **An app on the phone** (live since 24 December 2026). [app.webmanifest](../pinbin/static/app.webmanifest) and the icons are enough: there is no service worker, and nothing works without a connection. It could not be tested on a real iPhone here. Three things to know:
  - The browser asks for a manifest without the sign-in, so `crossorigin="use-credentials"` stays. Safari never sends the sign-in with `apple-touch-icon`, so this icon is inside the page. A test compares it with `icons/icon-180.png`.
  - An app on an iPhone has its own sign-in, and no button to load the page again. So each message about a lost sign-in has **Sign in**. Cloudflare Access answers with a redirect, and Pinbin with 401. Both mean signed out.
  - An app on an iPhone opens a download without a way back ([WebKit bug 290847](https://bugs.webkit.org/show_bug.cgi?id=290847)). There, the backup goes through the share sheet.
- **The page appears in one piece.** The bar is part of `index.html`, and nothing shows before everything has its place. While the 3D models load, the picture stays empty. A flat drawing comes first only when the person chose Flat, or when the browser cannot show 3D.
- **A ring shows only for the keyboard.** After a press or after Back, nothing looks chosen unless it is open.

**Addresses.** Each page has an address with its name: `/parts/arduino-uno`, `/projects/night-light`, `/drafts/…`, `/to-buy/…`.

- The server makes the address from the name and keeps it in the table `addresses`. The id of a record never changes, and the page uses the id inside.
- After a new name, the old address still leads to the record. An address that nothing uses any more is free again.
- Two records with the same name get `-2`, `-3` and so on.
- **The same part again** is a bigger count. **A part with the same name and something important that is different** is a record of its own, and `model` says the difference. Pinbin refuses two parts with the same name and the same `model`. The model stands below the name only when two parts share a name.
- Links such as `/#part-uno` still work.

**Columns, the first layout, is archived.** The git tag `columns` is the last version with both layouts. To bring it back, take `bench()`, `arrange()`, `records.css` and the choice in Settings from that tag.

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

**Two trials of new pages were rejected** (the branch `calm-pages` is deleted). The owner hates the second one and does not want it repaired. Each comment was fixed on its own, without one idea for the whole. The result had panels that floated at fixed widths, empty space under the picture, uneven gaps, and a label inside a button (“4 to check”).

**What the owner said still counts:**

- The controls of the model do not belong at the bottom.
- Models are too big on the desktop and too small on the phone.
- Rows do not show that they open, and fields do not look like fields.
- The search is tiny, and the pages feel claustrophobic.
- Messages stand at one place only. Short messages with Undo are fine.
- “Taken apart” gets no special handling.

**Then came three ideas.** The owner dropped Wall and Page. Picture became [Bench](#settings-and-bench).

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
  3. **Place.** A press shows the places that exist, and **New place**. Settings renames a place for all its parts. One place must also take many parts at once. Live since 25 December 2026, together with the notes. At first, **Places** in Settings opened one window for each place: its name, a search, and a tick box for each part. Since the organizers, each place has its own page (see below). A place is only a word in the record of its parts (`places.js`), so a place without parts cannot exist. A place keeps its spelling: “drawer 2” becomes “Drawer 2”. One Undo takes back all of a change.
  4. **What is missing,** in Settings: parts without a photo, parts with facts that nobody checked, parts without a place. Each number opens its list, so the person or the agent can work through it. Live since 25 December 2026, with the owner’s yes,. The three lines are **Not checked yet**, **No photo** and **No place**. They count only the parts that the person owns, because a part that is not here yet has no place. A line that has nothing left goes away. Each list has an address, such as `/settings/no-photo`, and the arrow above it goes back to Settings. A part leaves the list as soon as its record is complete. An agent gets the same lists with `look` and `missing`. The rules stand in `missing.js` and in `mcp.py`. **A new design for Settings:** the owner asked for three ideas on 25 December 2026, because Settings grows. Then the owner asked the agent to criticize them and to make a better one. All four are in one demo. The owner chose **(1) Like Parts** the same day and rejected the agent’s own idea. Live since 25 December 2026, with the owner’s yes,.
     - **What it is:** Settings is a list like Parts. Each line opens its own page in the large area, and on a phone its own page. The groups are Workshop (Incomplete, Storage), This device (Colors), Access (Sign-in, Agents) and Records (Backup). The list stands in `settings.js`. Each page has an address, such as `/settings/storage`. The three gaps are tabs of **Incomplete** and keep their addresses. In **No place**, each row has a field that gives the part its place. The page of a place takes many parts at once. A part that opens from Settings keeps the list of Settings, and its arrow leads back. On a large screen, the button of Settings changes only the list. The picture stays until the person chooses a line (the owner’s correction). When the person leaves Settings, the page from before comes back.
     - **Names** (25 December 2026): **Places** is now **Storage** and **What is missing** is **Incomplete**, because the owner does not want sentences as names of menus and pages. Also **Add parts**, **Suggestions**, **Drawers**, **Not checked** and **Not ordered**. The row **Place** of a part keeps its name. The old addresses still work.
     - **Rejected:** (2) everything on one full screen. (3) Places and gaps in tabs above the parts, and Settings in a small window. (4) The agent’s idea: only settings on one page in the large area, with the gaps in the list of parts. The owner did not like that the button is on the left and the page opens in the middle, also not with the button in the top right corner.
     - **Known weak point of (1):** most pages have only a few lines, so the large area is often almost empty.
     - **Places must work at scale** (the owner, 25 December 2026). An organizer has drawers such as A1 to A5 and B1 to B5, and a second one can have the same labels. **The owner said yes to the demo on 25 December 2026. The owner said yes to the finished pages on the same day:** an organizer is a record of its own, with a name and the number of drawers in each row. A place is then the organizer and the drawer, such as “Desk organizer, A2”. Places shows a small picture of each organizer, and its page shows the drawers from the front. The row **Place** of a part shows its drawer in that picture. **The open row Place** follows the fixed rules of the panel: the list of places that is there today, now with the organizers too, and below it the drawers of the chosen one. One press on a drawer moves the part, with Undo. A choice of another organizer moves nothing yet, and a line says where the part is. A blue row, such as **Drawer A2**, leads to the drawer. A part that is too large still goes in, and the message says so. An earlier version had its own heading, buttons for the organizers, **Move** and **Cancel**: two presses more, and no way to choose a box or None. Places without drawers, such as a box, stay words. The person sets the organizer in Pinbin: rows, drawers, and the inside size of a drawer in mm. The person edits the picture itself: they press a drawer, and choose if a size is for this drawer, its row or all. **+** stands at the end of each row and below the last one, and copies what is beside it. Each drawer has its own size (the owner’s request). The owner rejected the first editor, a form beside the picture with loose buttons. A drawer in the picture shows only its label, never its size, because many drawers in a row leave no space (the owner). **One screen with three states** (25 December 2026, after the owner found edges and controls that moved): the page of an organizer, its editor, and **Put parts in a drawer** have the title, the picture and the panel in the same place, with the same edges. In the editor, the title itself is the field for the name. A separate row for the name had pushed the panel down. **Cancel** and **Save** always stand top right, above the panel. **Remove** has one place. The labels say **Inside width**, because a person who measures the outside gets a number that is too large. The line “Inside size, if you know it.” is gone. The drawing beside the fields has the shape of the chosen drawer, and a broken line for a number that is not known. For a row or for all, it shows every drawer in one scale (the owner). **Put parts in a drawer** is a page of its own and not a small list (the owner): search, kinds, pictures, and all parts of a kind with one press. **One title line** (25 December 2026, the owner found that the title jumped on the way in): **Storage › Desk organizer › Add parts to A1**. Each name leads to its page, and no word moves between these pages, not by half a pixel. The tabs of the editor are **This drawer | This row | All 12**. The button names what it takes away: **Remove drawer**, **Remove row** or **Remove organizer**. A narrow **+**, as high as its row, stands directly after the last drawer, and **+ Add a row** stands below. Their space is free before the editor opens, so no drawer moves. The agent had moved the + away, first as two wide buttons below the drawers, then as small loose squares outside the picture. The owner rejected both: the old + was clear. Every picture shows the drawers in their real shape (`drawnAs` in `organizers.js`), the editor shows the same picture as the page, and the picture is 780 pixels wide at most. **The page of a box is a normal list of parts** below the names of their kinds, as in Parts and in Incomplete (`places.js`). A large picture of the box with a panel beside it was an invention of the agent, and the owner rejected it: it showed the same parts twice, and no other page looks like that. **Add parts** opens the same page as for a drawer. Its address is its name, and Back finds it after a rename. A place still has no record. On the page to put parts in, a tick means that the part is there, and the tab **Here** takes parts out. The window for a place and the open row of a place are gone. The pictures in a drawer show one of each kind first, as many as the drawer has space for. A page with changes asks before the person leaves it. **A name belongs to its drawer** (the owner, 25 December 2026, against an earlier proposal of the agent). Pinbin never changes the name of another drawer, because the paper labels on the real organizer stay as they are. A drawer that goes away leaves a gap, and its parts have no place then. A name can be any word, up to 24 letters, and two drawers of one organizer cannot have the same name. A new drawer gets the next free name, such as B6. **Count from** names a whole row or all drawers from A1 or from 1. In the record, each drawer has an id that never changes, so a new name moves no part. The page says that Pinbin does not know how thick a part is (the owner asked for this). **Never ask for a photo of an organizer** (the owner): it is large, its plastic is transparent, and a photo does not show the depth. The agent reads the organizer and can suggest a drawer for each part. The suggestion waits, and the person presses Keep or Delete. **The agent never suggests a drawer with loose metal parts for a battery.** **The agent has two ways (the owner, 25 December 2026).** (1) Move: the person names the drawer, and the agent changes the place of the part at once with the same `edit` as today. The change is in the history, and Undo works. Pinbin refuses a drawer that does not exist, and says when a part is too large. (2) Suggest: the agent chose the drawers, or the person wants to look first. The agent sets the field `suggest` of the part, with the drawer and a few words why. This is not a draft: a move of the part removes its suggestion in the same change, and Undo brings both back. `look` and `read` give the agent the drawers, their sizes, what is in them and what waits. **In the code:** the kind `organizer` in `kinds.py`; the drawers, their numbers and the words of a place in `store.py`; `organizers.js` (pictures, the page of one organizer, the row Place), `organizer-edit.js` (the editor) and `put-parts.js`. The place of a part in a drawer is `@desk/7`: the id of the organizer and the number of the drawer. **Go back:** an older Pinbin cannot read a record of the kind `organizer`. Remove the organizers first, or use the copy of the data from before. **Only while there is work that is not saved,** `app.js` listens for `beforeunload`. With a listener that is always there, the test browser did not open the next page. **A suggestion stays until the person decides** (the owner: it was gone after one press). The drawers with a broken line stay in the picture, the tab **Suggested** brings the list back, and Places shows a label such as **5 suggested**. The person can keep or delete it for one drawer or for all. A part that the person moves by hand leaves the suggestion. No part record has a field for its size, but each drawing is in mm (`ART` in `drawing.js`), so Pinbin knows the length and width of each part that has a drawing. The thickness is still missing.
     - <a id="storage-audit"></a>**The audit after the owner’s yes** (25 December 2026). The owner asked for a check of the whole change, of the tests and of the agent’s side, with repairs and without questions in between.
       - **The agent and Storage.** `look` also lists the places without drawers, with the number of parts and the address. A box keeps its spelling, so “blue BOX” never makes a second box, and a change that moves all its parts can still give it another spelling (`_boxed` in `store.py`). The name of a drawer alone, such as “A2”, is refused with the right words, because it made a new box without a warning. If an organizer loses a drawer, the answer names the parts that have no place now. The guide has one section **Storage** for organizers and boxes.
       - **American English,** in all fixed texts, dates, guides, notes and names in the code. Records from before stay as they are, and Pinbin reads both spellings: a wire with `Grey`, `colour` in a project, `{colour X}` in a text, and the address `/settings/colours`. No step title changed, so no mark of a finished step got lost.
       - **Tests.** Mutation tests for `store.py`, `kinds.py`, `work.py` and `backup.py`. New tests came from them, for example wrong limits on a part that no project uses yet. mutmut cannot judge the functions of `kinds.py` that run once at the start, so each of those mistakes was written into the file and tested: all 175 were found. A test of the organizers read the page before it had the new records, and failed when the computer was busy.
  5. **Read-only access to all of Pinbin.** One link, made and stopped in Settings, as for one part. A visitor sees parts with their counts and photos, and the projects. They do not see To Buy, prices, notes, places or the history. Open question: is this the right border? Built on 27 December 2026 with this border, on the local build only. The owner has not seen it. It stands in Settings, **Sharing**. A part that the person only wants to buy is in no list, and the state of a build stays private.
  6. **AWG (how thick a wire is).** The agent advises against a field for each wire. For signals between boards, it changes nothing. It matters for a high current (motors, long LED strips) and for a wire that must fit a breadboard. So it belongs in the record of a wire that the person owns, and in a check of the current when a project needs one. Built like this on 27 December 2026, on the local build only: `amps` in the record of a wire.
  7. <a id="history"></a>**History of all of Pinbin,** in Settings (the owner, 25 December 2026). The owner said yes to the finished page on the same day. **Live since 25 December 2026**.
     - **Everything that changes in Pinbin stands there** (the owner; the agent had advised only the workshop): each change of a record, and also sign-ins, sign-outs, refused tries, passkeys, agents, links and backups. Not there: the colors in Settings, because they stay in the browser of one device, and looking at a page.
     - **The page:** a line **History** in the group Records. Rows with two lines below the name of each day: the part or project, and what happened. A change of many parts is one row with its message. All that somebody did on one day for a project that they build is one row. An event without anything more to say does not open. 50 rows come at once, and **Show older changes** brings more (`log.js`).
     - **The open row is one gray block together with its list** (the owner: the items must look like a part of it). **Undo stands on the right, in the line with the text,** also in the tab History of a part (`doneBy` in `rows.js`). After Undo, its space stays. A new row comes at the top, and what the person looks at keeps its place, also on a page that is shorter than the screen (`scrollFar` in `details.js`).
     - **Two sources, one list** (`everything` in `log.py`, `/api/log`). The changes come from `pinbin.db`, so everything from before is there too. The events stand in the table `events` in `access.db`, next to the passkeys: not in a backup, and no agent can read them. They never hold a key, a code or the address of a link. They start on the day of this version, with the first day of each passkey, agent and link that exists then.
     - **Refused tries** of 24 hours are one event with a number, because anybody can try, and nobody may fill the list.
     - **Which agent made a change** stands in `actor`, such as `agent Claude`. Older changes only have `agent`.
     - **A restore** puts the history of the file in place of the present one. The row about it says so, and the events stay.
     - **Two faults that the tests found before it went live:** without an answer from the server, the page asked without an end. On a phone, the way from the list back to History showed old rows.
- A more inspired design for the page for the sign-in and the first passkey ([sign-in.html](../pinbin/static/sign-in.html)). The owner asked for it on 24 December 2026, after they used the page. It works, and it is not urgent. Show a picture first. Built on 27 December 2026, on the local build only: the button has a wire to a breadboard. The owner has not seen it.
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
- **Cloudflare Access** needs one public path. In [Zero Trust](https://one.dash.cloudflare.com/): **Access controls**, **Applications**, the menu of Pinbin, **Edit**, **Destinations**, **Manage public paths**, add `/share/*`, **Apply** and **Save** ([their page](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)). Without it, a visitor sees the sign-in.
- **To Buy: Send list** (built on 24 December 2026, the owner said yes on the local build). It puts the rows that are not ordered yet into a message, as plain text: the number, the name, the model and the shop link. No price, note or order. It makes no page and no public link, because some names and numbers do not need them.

<a id="passkeys"></a>

#### Passkeys (built on 24 December 2026, the owner said yes on the local build)

**The owner’s decision:** Pinbin gets passkeys, so that it is safe without Cloudflare Access.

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
- **Tried** with Claude Code, claude.ai and Codex.

**The trade-off.** Cloudflare Access stops strangers before they reach Pinbin. Without it, Pinbin does this alone, so a mistake in our code counts more. Cloudflare Access therefore stays as an option in `.env`.

**Still open:** the speed on a real phone, and a test with five ordinary project requests.

### Rejected visual directions (22 December 2026)

**Owner's reaction, 22 December 2026: all three are "spectacularly bad".** The owner's reason: too much skeuomorphism. Do not refine them. None is approved. Each shows the same fictional records: finding a part, the HC-SR04 and Raspberry Pi Pico in detail, and the Parking helper plan with a Stop.

| Direction | Idea | Main trade-off |
| --- | --- | --- |
| Cabinet | Pinbin is the drawer cabinet. Each part has a place, and a project lights up the drawers it needs | It works only if the real storage matches the screen |
| Mat | Everything lies on one mat at one scale. Navigation is zoom | Weak for long lists and text. A canvas costs the most to build and to make accessible |
| Index | One alphabetical book of parts, projects and words | It reads well and grows well, but feels least like a workshop |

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
| 2026-12-22 | The first guide for solder mixed black, signal and red wires | Black, then signals, then red | It follows Pinbin's safety order, and every solder point stays free | Change the order in `solder-project.js` |
| 2026-12-23 | The wires of the first project for solder were chosen by hand | The solder planner chooses their ways, the places of the small parts and the free pins | 57 crossings became 10, and no wire covers a solder point | Choose them by hand |
| 2026-12-23 | Next step after the breadboard planner: a board for solder | First one foundation for every project, proven with a project that nobody prepared by hand | The timer’s list, texts and scene were made for one project | Commit `ccfb5fd` has the hand-written timer |
| 2026-12-23 | A database with dozens of tables and a long MCP contract, planned before any code | Four tables, and one function that makes every change | The plan was far larger than one workshop needs. The rules that protect the records stay | The old design is still in this file |
| 2026-12-23 | The MCP contract with about 60 tools | Five tools, and Pinbin makes the layout, steps and checks itself | An agent reads five tools and four short guides faster, and it cannot save a plan that the checks refuse | Commit `b368bdd` has the state before |
| 2026-12-23 | The old Pinbin runs until the owner decides to switch | Stage 1 replaced it at the same address | The owner left the choice to the agent. One set of records cannot drift apart | Start the old image |
| 2026-12-22 | Knob timer uses a 10 kΩ knob and a separate button | The EC11 turning knob with its own button | The owner meant the EC11, and it is one part less | Commit `cff1f15` |
| 2026-12-22 | The EC11 knob's own button starts the timer | A separate 12 mm push button starts it | Not every EC11 has a button | Move the two button wires to a4 and a6, with an EC11 that has a button |
| 2026-12-22 | The view stays still when the step changes. A corner button zooms to the selection | The view goes to the step by itself, unless the person moved it. **Reset** goes back | The holes were too small to see. The owner asked for a reset although the corner button was there, so its icon was not clear. This is an exception to “keep the current view in place”, for the owner to judge | Commit `cff1f15` |
| 2026-12-22 | A step opens in **Holes**, two pictures from straight above | Removed. The angled 3D view is back, with colored rings | The owner rejected it, and had not been asked | Commit `d4b0f79` |
| 2026-12-22 | The interface shows only **Stop** and **Check first** in color | A test result also shows **Good** in green | The owner’s request | Remove the color of `.s.good` |
| 2026-12-22 | A beep test says only what a beep means | Every result has its meaning | The owner read a good result as a failure | Commit `2dad231` |
| 2026-12-22 | Look up groups help under questions | Headings name a thing | The owner found the questions stupid | Commit `2dad231` |
| 2026-12-22 | The middle result is called **Check this** | **Check first**, counted as “to check” | The owner found the wording weak. The new one says when to do it: before connecting or adding power | Change the label back |
| 2026-12-22 | Plain has no color, and one black and white swap marks tabs, rows and buttons | Blue, green, yellow and red with one meaning each, and three different styles for tabs, rows and buttons ([rules 3 and 4](#plain-approved-22-december-2026)) | The owner found too little color and hierarchy: “It’s bad design guidelines” | Commit `b6d21e4` |
| 2026-12-22 | Reset returns to the close view of the chosen part | Reset shows everything again. A separate **Back to …** button does the old job | The owner expected a real reset, and wants to keep the old use too | Commit `b6d21e4` |
| 2026-12-22 | Flat shows the top only | Flat shows six sides | The owner asked why the back and the sides were missing | Commit `b6d21e4` |
| 2026-12-22 | The plan fixes the color of each wire. Step groups are called Black, Color and Red wires | The person sets the color. The groups are Ground, Signal and Power wires ([rule 12](#plain-approved-22-december-2026)) | People use other colors, and talk about wires by color causes a mixup | Commit `f629cb9` |
| 2026-12-23 | A model needs exact pins, and the rest may be typical | Everything visible is accurate and well made, and is compared with photos from every side before the commit ([rule](#how-a-model-is-made)) | The owner rejected a generic model. A model is made once and kept, so the work is worth it | Use the older models in commit `216de6d` |
| 2026-12-23 | An agent’s change is either a trial in the chat or saved | It can also be a draft, which the owner sees in Pinbin and keeps or deletes | A plan is hard to judge from chat text. Approved by the owner | Remove `draft` from the `change` tool, and the **Drafts** group |
| 2026-12-23 | “Use another part instead” comes before Look up | Dropped | The owner asked what it does better than telling the agent. Almost nothing | Build it from the description in commit `8be8ebf` |
| 2026-12-23 | Look up is the third tab, with pages for words | [Find a resistor and Holes](#find-a-resistor-and-holes), and no tab | Only these two are faster than asking the agent. The owner approved a picture of both | Build the Look up tab from the demo |
| 2026-12-24 | One layout for everybody | Two layouts, chosen in Settings: Columns (default) and Bench | The owner wants to see the idea in use before a choice | Remove `bench.js`, `bench.css` and the choice in Settings |
| 2026-12-24 | Columns is the default, and in Bench the details replace the list | Bench is the default. The list stays, and the details stand in a window over the picture | Owner’s request after the first try: the navigation was bad | Change the order in `PREFS`. The earlier Bench is commit `89712ea` |
| 2026-12-24 | Two layouts, chosen in Settings | Bench only. Columns is archived | Owner's request. Two layouts cost double work | Tag `columns`, see [Settings and Bench](#settings-and-bench) |
| 2026-12-24 | The search field stands in the bar and shares its place with the name on a phone | A button opens the field over the whole bar | The owner opened it by accident with the arrow back | Put the field back into the bar |
| 2026-12-24 | Addresses such as `#part-uno` | Addresses with names, such as `/parts/arduino-uno` | Owner's request | Tag `columns`. The table `addresses` can stay |
| 2026-12-24 | Shopping | To Buy | Owner's request | Change `LISTS` and the texts |
| 2026-12-24 | Remove and Delete ask inside the page, and taking a build apart does not ask | A window asks first, everywhere | Owner’s request: anything that takes work away asks first, always in the same way | The earlier texts are in `readProject()` and `read()` before this change |
| 2026-12-24 | The old app, the demos and the plan from before the rebuild stay beside the new Pinbin | Only the new Pinbin, in the usual places: `pinbin/static/`, `pinbin/node/`, `pinbin/examples/`, `tests/python`, `tests/js`, `tests/browser`. The page uses JavaScript modules | Owner’s request: keep one, and follow the convention | Commit `63421cb` has all of it |
| 2026-12-24 | Backups with a schedule and a second place | A backup file only: Download and Restore in [Settings](#settings-and-bench) | The owner: who runs a server takes care of their own data | Add the schedule |
| 2026-12-24 | Pinbin only in a browser tab | Also [an app on the phone](#settings-and-bench), without work offline | The owner's idea. Records without a connection could be old, and marks already wait on the device | Remove the manifest and the icons |
| 2026-12-24 | A project for solder is a file with its own code, and an agent can only read it | It is a record like every other project, and [one maker](#solder-project) builds every project for solder | A project is only data. Code for one project cannot help the next one | Commit `7769a9d` has the old code |
| 2026-12-24 | To put a part on To Buy, the person pressed a link between the fields | A cart next to **Share**. It is blue when the part is on the list. A row with an **Add** button was wrong: the owner found it ugly and out of place | The owner asked for a designed way | `pageButtons` in `details.js` |
| 2026-12-25 | Details of a part: six sizes of text, five heights of rows, arrows with two meanings, and fields that are always open | [Fixed rules](#ideas-of-the-owner-not-yet-specified): three sizes, one height, one meaning for the arrow. First **In your workshop**, then **About this part**, then tabs: Pins, Sources, History, Similar | The owner: “there's no sense of hierarchy”, “everything is inconsistent” | `groupsOf` in `details.js` |
| 2026-12-25 | Settings was one long column in the place of the list | [A list, and each line opens its own page](#ideas-of-the-owner-not-yet-specified) | The owner chose it from four ideas, because Settings grows | `settings.js`, and `set` in `router.js` |
| 2026-12-25 | Only the tab History of a part showed what changed, and nothing recorded sign-ins and links | [History](#history) in Settings shows everything, also sign-ins, agents, links and backups. Undo stands on the right | The owner wants a log of all of Pinbin | `log.py`, `log.js`, the calls of `log.note`, and `doneBy` in `rows.js` |
| 2026-12-25 | A place was only a few words in the record of a part | [Organizers with drawers](#ideas-of-the-owner-not-yet-specified), and places in words as before | An organizer has many drawers, and a second one can have the same labels | `organizer` in `kinds.py` and `store.py`, `organizers.js`, `organizer-edit.js`, `put-parts.js` |
| 2026-12-25 | British English in the page, the guides and the code | American English everywhere, with a test. Old records still work | The owner asked for it | `_BRITISH_RE` in `ste_lint.py`, and `Grey` and `colour` in `core.js`, `project.js`, `solder-project.js`, `solder-data.js` and `kinds.py` |
| 2026-12-25 | The count stood between two blue buttons, always on the screen | A row that opens to one field with − and + | The owner found it ugly and noisy. They are not very happy with the new one either, and keep it for now | `stepper` in `details.js` |
| 2026-12-24 | The buttons that take something away looked like every other button | They are red. Warnings stay as they were: the owner did not like a yellow ground | The owner asked for colors by meaning | `--bad` in `app.css` |
| 2026-12-24 | **All arrived** counted at once, with Undo in a message | It asks first | A missed message meant a search through all parts | `allArrived` in `actions.js` |
| 2026-12-24 | The bar of the steps only showed how far the person is | With a mouse, each piece says its step and opens it. A wider gap stands between the groups | The owner asked for it | `barsOf` in `project-details.js`, and `gestures.js` |
| 2026-12-24 | The colors of a wire opened below its two ends | They hang right below their button, over the words. A press beside them closes them | They did not open where the owner expected them | `.cs` in `app.css` |
| 2026-12-24 | With one picture only, the size buttons started 16 px further right than the names 3D, Flat and Photo | They start at the same line | The first try kept an empty place for each missing picture. The owner: this is not good design. They were right | `#mode[hidden] + #zoom` in `app.css` |
| 2026-12-24 | A part could have a word such as “Some” instead of a count | A count is a number. Old records with a word show **Not counted** and an empty field, until the person counts | The owner: “Some” makes no sense, and nobody could bring it back | `count` in `kinds.py`. Remove the field when no record has it |
| 2026-12-24 | A passkey got its name from the device | The person can name it at the start and rename it in Settings | The owner asked for it | `rename` in `keys.py` |
| 2026-12-26 | One computer at GitHub runs all tests, in 23 minutes | Ten computers share the browser tests and one runs the others, in 4 minutes. The owner said yes | Each release took too much time. This is free for a public project, with 20 jobs at the same time ([limits](https://docs.github.com/en/actions/reference/limits)) | One job that runs `tests/run_all.sh`, as in `e83bc4b` |
| 2026-12-26 | Models, pins and checks of the owner’s parts are in the code | [They leave the code](#parts-out-of-the-code), and agents send models as data through the MCP | The owner’s rule of 28 November 2026. A stranger got the owner’s parts and false texts | Only with the owner’s word |
| 2026-12-26 | An agent made a model without seeing it | [Two pictures and warnings](#one-plan) come with `try` | Another agent said that this was its largest problem | Remove `_drawn` in `mcp.py`, `picture.js` and the package |
| 2026-12-26 | A label bends around a lying thing only | [`along` chooses the direction](#one-plan) | A can that stands could not have its label | Remove `along`. Models that use it need a new label then |
| 2026-12-26 | Only a 5 V board that lies next to the breadboard | [Any main board](#more-boards), also with 3.3 V and with pins. A board with pins always stands in the breadboard with its front up, also a wide one | The owner wants a good product for everyone, and most small boards are like this. They rejected a board that lies on its face, sockets from below, and two breadboards | Refuse a board with `legs` in `node/fit-data.js` |
| 2026-12-26 | One size of breadboard | A project can name a [full-size one](#more-boards) | The owner asked for it. A wide board leaves little room | Remove the field `bread` |
| 2026-12-26 | The planner knew only the outline of a part | It also knows its height, and leads no wire through a high part | The owner saw wires that went through a sensor | Remove `over` in `planner.js` and `clearance.js` |
| 2026-12-27 | Letters of a model are capitals, or the font of the device. Curves have the points that the agent sent | [Small letters, four fonts, soft curves, handles and windings](#curves-and-letters) | The owner found nine models with such faults. The causes were in Pinbin | The commit of this row. Models that use `body`, `coil` or `around` need new data then |
| 2026-12-27 | A step showed its wire in its holes, over a pale board | [The wire hangs above its empty holes, over a clear board](#wiring-picture) | The end of the wire hid the hole, and nobody could count the holes on a pale board | `riseNow` in `project-view.js` is always false |
| 2026-12-27 | The checks did not see a swapped sensor, a light the wrong way around or a hot resistor on a breadboard, a light without a resistor or a motor on a pin on a board for solder, and a motor without a diode on both | [Both kinds of boards see all of these](#safety-corrections) | The agent found them while it wrote the pages for the expert. The owner said yes to the corrections | The file `limits.js` and its calls in `project.js` and `solder-electric.js` |
| 2026-12-27 | All names of a small part stood in one column on one side, also over the board. A turned part moved behind the details | Each name stands on the side nearer to its pin, outside the shape of the part (`placeBeside` in `place-names.js`). A turn goes around the middle of the free space (`turn` in `engine/models/index.js`) | The owner saw long lines across the boards | The commit of this row |
| 2026-12-27 | A part that the person does not have yet stood in Parts too | It stands in To Buy only, also in the search. It moves to Parts when it arrives (`toCome` in `records.js`) | The owner’s request | `toCome` always gives nothing |
| 2026-12-27 | Names of parts were explanations in simple words | The name is the real one that shops and makers use, and `what` explains it. The guide for agents says so | The owner asked why the parts do not have their real names | The history of the live Pinbin has the old names |
| 2026-12-27 | Solder checks skipped battery shorts or reversals when a switch disconnected battery minus from ground, allowed battery plus nets as signal wires, and did not auto-add a battery socket beep test | Built on the local build only (the owner has not seen it): every switch and button state checks battery plus to minus, plus to ground, and minus to input plus; battery plus nets must have `job: "power"`; a battery socket beep test is added before power if missing | Safety review item 1a: switches on battery wires could short or reverse a lithium battery without a Stop, put battery wires in signals, or omit the socket beep test | Revert commit 1a in `solder-electric.js`, `solder-data.js`, and `solder-project.js` |
| 2026-12-27 | Solder battery checks compared only charge voltage, not charge current or whether the battery can be charged | Built on the local build only (the owner has not seen it): added `chargeMa` on main boards and `recharge` / `chargeMax` on batteries; Stop if charger exceeds `chargeMax` or `recharge` is false; Check first if missing | Safety review item 1b: a 500 mA charger on a small Li-Po cell (e.g. 250 mA max) or a non-rechargeable cell can start a fire | Revert commit 1b in `solder-electric.js`, `fit-data.js`, and `guide/part.md` |
| 2026-12-27 | Breadboard used shortest-path resistance for voltage dividers and `shared()` for currents; solder solver dropped `ohm: 0`, >5000 mA loads, 2-of-3 buttons, one-position reversals, and back-feeding; `fit-data` allowed 0 for `max`/`ma`/`watt`/`cap` | Built on the local build only (the owner has not seen it): shared nodal solver in `engine/solve.js` used by both breadboards and solder boards; fixed all solver bugs, 4-pin button paths, all series LEDs/diodes, back-feeding Stops, and `> 0` validation | Safety review item 1c: shortest-path math missed 4.0–4.77 V on 3.3 V pins and falsely stopped safe resistor networks; solver gaps hid shorts and overloads | Revert commit 1c and remove `engine/solve.js` |
| 2026-12-27 | Breadboard pin detection only knew `pinMode(OUTPUT)`, `analogWrite`, `tone`, and `Servo`; missed comma declarations, arrays, helpers, and libraries; rejected `INPUT_PULLDOWN`; injected `withHello` onto INPUT pins | Built on the local build only (the owner has not seen it): `pinRole()` classifies pins as out / in / unknown; unknown pins check as outputs and turn new Stops into Check first; comma declarations work; `INPUT_PULLDOWN` and opposite-pull Stops added; LEDs do not count as pull resistors; `withHello` only runs on sure outputs | Safety review item 1d: arrays/helpers/libraries bypassed output checks and got false floating-input Stops, while `withHello` could short an INPUT button pin | Revert commit 1d in `project.js` |
| 2026-12-27 | Solder signal-leg overvoltage ignored driven GPIO pins; breadboard `io` missed single series resistors, 5 V parts/rails, missing `io`, and switched 5 V parts; `project.md` divider used 1 kΩ / 2 kΩ | Built on the local build only (the owner has not seen it): both boards check every signal leg against `io` or power + `over` with pins on and off; missing `io` above power + 0.3 V gives Check first; part power traces through buttons/transistors; `project.md` example is 1.8 kΩ / 3.3 kΩ | Safety review item 1e: 5 V reaching 3.3 V signal pins was missed in several common wiring patterns | Revert commit 1e in `solder-electric.js`, `project.js`, and `guide/project.md` |
| 2026-12-27 | Breadboard did not check `gives` outputs fighting GND, power, output pins, or each other | Built on the local build only (the owner has not seen it): added `both` field for shared one-wire legs; Stop for `gives` on GND/power/write-only pin; Check first for read/write pin or two `gives` legs without `both`; bus lines always shared | Safety review item 1f: output contention can destroy a pin or sensor, while one-wire and I2C sensors must stay clean | Revert commit 1f in `project.js`, `fit-data.js`, and `guide/part.md` |
| 2026-12-27 | Breadboard counted only sourced pins against `all`, skipped `spare` when no part touched a rail directly, and stayed silent when `all`/`self` were missing; solder boards did not check `all` pins together, pin groups, or pin draw on supply rails | Built on the local build only (the owner has not seen it): both breadboard and solder boards count sourced and sunk pin currents separately against `all` and optional `groups`, include pin draw on its supply rail even with no direct wire, and give Check first when `all` (>50 mA pins) or `self` (>100 mA total) is missing | Safety review item 1g (closes known gap 2a): sinking pins, pin port groups, and GPIO draw on a 3.3 V regulator could overload a board without a Stop | Revert commit 1g in `project.js`, `solder-electric.js`, `fit-data.js`, and `guide/part.md` |
| 2026-12-27 | Transistors had no collector-emitter current check, no swapped C/E check, no BJT base-current check, and no MOSFET gate-voltage model; `gate` and `sense` were undocumented | Built on the local build only (the owner has not seen it): documented `gate`, `gain`, `vgs`, `max`, and `sense` in `part.md` and `fit-data.js`; both boards check collector-emitter `max` (own wording, Check first if missing), swapped C/E (Stop without hiding motor/diode/USB checks), BJT base current (<1/10 Check first, <load/gain Stop), and MOSFET `vgs` (Stop if below, Check first if missing, no base current check) | Safety review item 1h: overloaded, reversed, or under-driven transistors can overheat and break, and a reversed transistor previously hid missing diodes and USB overloads | Revert commit 1h in `limits.js`, `project.js`, `solder-electric.js`, `fit-data.js`, and `guide/part.md` |
| 2026-12-27 | Diode guard checked each resistor alone, ignored diode `max`, silenced `whichCoil` for polarized loads, and rejected 4-diode H-bridge clamps | Built on the local build only (the owner has not seen it): `guardOf()` in `limits.js` sums Ω along the flyback loop, checks diode `max` against coil current (Stop if smaller, Check first if missing), accepts 4-diode clamps around a coil between two pins, and asks `whichCoil` for polarized loads too (excluding non-motor/relay/pump `volts` modules) | Safety review item 1i (closes known gap 2b): series resistors and undersized diodes failed silently, polarized coils missed warnings, and valid 4-diode H-bridge clamps got false Stops | Revert commit 1i in `limits.js`, `project.js`, and `solder-electric.js` |
| 2026-12-27 | Resistors up to 100 % of `watt` and LEDs right at `max` with zero tolerance margin stayed silent | Built on the local build only (the owner has not seen it): resistors above half of `watt` get Check first ("It gets hot, do not touch it"); LEDs that exceed `max` at high USB volts (5.25 volts) and −5 % resistor tolerance get Check first, while safe LEDs keep their usual number | Safety review item 1j: a 0.25 W resistor at 0.25 W can burn fingers, and a 20 mA LED at 5 V / 150 Ω exceeds its rating on high USB voltage or −5 % resistor | Revert commit 1j in `limits.js`, `project.js`, and `solder-electric.js` |
| 2026-12-27 | Solder supplies ignored empty-battery dropout, skipped non-polarized and pin-connected capacitors, and breadboards did not support `cap` | Built on the local build only (the owner has not seen it): solder supplies cap output at `battery − drop` when empty (unless `usb` or `boost`); both solder boards and breadboards check polarized and non-polarized capacitors (`cap`) on rails and driven pins | Safety review item 1k: linear regulators drop below 3.3 V on an empty battery, and non-polarized or pin-connected capacitors can burst on both boards | Revert commit 1k in `solder-electric.js`, `project.js`, `fit-data.js`, and `guide/part.md` |
| 2026-12-27 | Some breadboard beep tests forgot "Then pull them out.", Stage 1+ omitted `B.f.off` and emergency heat/smell results, `unsure`/`check`/`checks` skipped main boards, screens, and solder parts, and missing rails/free GND crashed | Built on the local build only (the owner has not seen it): every loose-wire beep test ends with "Then pull them out."; Stage 1+ repeats `B.f.off` and adds `Heat or a smell` Stop result; `unsure`, `check`, and `checks` show once for every part on both boards (including main board and screens); guarded empty rails and occupied GND pins | Safety review item 1l: prevents loose test wires shorting on power-up, keeps safety reminders in later stages, and surfaces all open part warnings | Revert commit 1l in `project.js` and `solder-project.js` |
| 2026-12-27 | Agent guides did not specify least LED volts, continuous diode current, stall current for motors/servos/pumps, `spare` on `5V` for USB diodes/fuses, servos in rule 6, >24 V / opened chargers / cars / life-safety alarms / large capacitors in rule 8, battery removal in rule 9, or 100 mA unpowered USB hubs | Built on the local build only (the owner has not seen it): updated `pinbin/guide/part.md`, `pinbin/guide/safety.md`, and `docs/DESIGN.md` (noting AC speaker coupling capacitor as a known DC-solver limit) | Safety review item 1m: ensures agents enter worst-case part ratings and warn beginners about out-of-scope hazards and unpowered USB hubs | Revert commit 1m in `guide/part.md`, `guide/safety.md`, and `docs/DESIGN.md` |
| 2026-12-27 | On a phone, a name with more than two lines ran out of the bar at the top and over the picture | Built on the local build only (the owner has not seen it): such a name gets letters of 15 px and up to three lines. About 70 letters fit, and a longer name ends with “…”. The bar keeps its height, so nothing below it moves | A name can have 80 letters. A higher bar would move the picture from one part to the next | Remove `long` in `titleBar` and in `app.css` |
| 2026-12-27 | A link showed one part or one project | Built on the local build only (the owner has not seen it): Settings has **Sharing**: one link that shows all parts with their counts and photos, and all projects. No To Buy, prices, notes, places, history, drafts, state of a build or Settings | The owner's idea number 5. The server has a list of what may leave (`IN_ALL` in `share.py`), and a photo leaves only if its part is in the list | Remove `ALL` in `share.py`, `sharing` in `settings.js` and `ST.base` |
| 2026-12-27 | The page for the sign-in had only its name and a button | Built on the local build only (the owner has not seen it): The button has a wire to a breadboard, and the light on it goes on while Pinbin asks for the passkey. The page for a stopped link and the question of an agent show the same board with a loose wire. A message stands below the buttons, so nothing moves | The owner asked for a more inspired page. The drawing is generic and belongs to no record. Another version, a card on a board with holes, looked like many other pages | Take `.deck` out of the three pages and `door.svg` away |
| 2026-12-27 | Nothing compared the wires with the current | Built on the local build only (the owner has not seen it): The record of a wire can say `amps`, the most that it can take. If more goes through a wire of the plan, Pinbin says Stop. Without the number, it asks above 500 mA. A new number checks the projects that use this wire | The owner's list. The number comes from the maker, because two wires with the same AWG can have different limits | Take `wireFlow` out of `limits.js` and its two uses |
| 2026-12-27 | A 3D model stayed in one Pinbin, or went out only in a backup | Built on the local build only (the owner has not seen it): The row **3D model** of a part has **Save as a file** and **Use a file**. The file has the model and the name of the part, and nothing about its owner. A model from a file waits for Keep or Delete, and the server checks it like a model from an agent. A model with other pins than the part is refused. The row also stands there without a model | The owner's list. A person can give a good model to somebody else | Take the two buttons out of `details.js`, and `model-file.js` away |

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
