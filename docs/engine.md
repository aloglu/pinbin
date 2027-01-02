# Engine

How Pinbin plans a project, makes its steps and checks it. The code is in `pinbin/static/js/engine/` and `pinbin/node/`. The page, the server and the tests use the same code.

## Rules for a change

Read these before you change a planner, the steps or the checks. The reasons are in [Rules from the reviews](#rules-from-the-reviews). Test each rule that your change touches.

**Design**

- Begin an idea with the read-only MCP tool `feasibility`. Repeat with the candidate parts before design. Use `change` with `try` for the final wiring and program.
- Compare both drawings of a part through the common part resolver, and test the same circuit with both planners.
- Do not edit records to clear a **Stop** without evidence.
- Keep an internal error separate from a fault in the design.

**Ratings and pins**

- A different pin, position or operating voltage stops a plan. Where a rating has a conservative value, use it and show both values.
- Follow the pin constants in both programs with `pins.js`, also through helper calls and lists. Follow each index of a list with rows and columns into the initializer. Never read a size as a pin.
- An unknown use of a pin needs a check. If using that pin as an output can exceed a limit, stop.
- A part that gets power from a signal pin needs a current rating.
- Compare the actual contacts of a bus. One label cannot tell you how a part uses the leg. Include tests for correct circuits that share a fixed voltage or use different signal names.
- Check bus roles on both types of board, including each variant for solder.

**Programs**

- A syntax check cannot establish that a program compiles. Compile the exact copy for the target.
- If the C++ reader needs simpler tokens, or the board selects the entry points, give the agent a line to check in the final program. Do not edit the sketch to clear a syntax warning.

**Layouts**

- Use the circuit to order a new search. Read a saved breadboard plan in its saved `partOrder`, or in the original order if that field is absent.
- A route with a fault cannot replace a valid one. The search has a time limit, and it cannot guarantee the fewest crossings or moves.
- If a saved layout for solder fails a check, keep the parts in place and repair the wires in each version first. Then try nearby places for parts that conflict or block a wire. Search the whole board last. Keep the protection for a build on the desk. Tell the agent which wires changed or which parts moved. After a move, check each instruction that names a side, row or column.
- If a version has no saved wires, start from the saved version with the most wires in common. So a project keeps its wires when the owner chooses one version and the others go away.
- The body of each socket row takes room, and no part may stand inside it. A part may stand below a raised module only if it is at most 8.5 mm high. A round capacitor takes its real width. The planner, the repair and the check of a saved layout use the same rules.
- Count the wires that already use each solder point before you choose a cable end. Count one plug for each contact, and count the wires on each joint separately. If no point has room, name the connection and explain how to add a branch.
- Check all variants before a draft. Changing a record, sharing a project, or deleting a part must account for all variants too.
- The planner records the board of each part. A missing cable list in an old plan means that the types of the jumpers are unknown. An empty list means no jumpers.

**Steps and words**

- Keep names, values and color bands in the steps. Old plans use their saved title rules. New plans for solder have `namedWires`. Do not remove this distinction without a way to preserve the marks of a build.
- Preserve earlier titles, marks and wire IDs. Change a generated title only if its mark would repeat. Two identical titles from the project still need a correction.
- Read each wire step as a physical action. For a cable with one plug, solder the bare end first and let it cool before you connect the plug.
- A pin that gives power to a part needs a power step, and a beep test to ground before power, on both types of board.
- A part beside the board uses its recorded contact. A mounted part has solder joints. Only a separate connector row can take plugs on the board.
- Give the solder instructions once, before the first mounted part. `individualMounts` gives each part in a group its own step. Keep one mark for a saved group. Give each part its own location.
- Do not read instructions from English text. A note for a breadboard cannot explain a wire for solder.
- Use the same pin role for the words of a wire and for the electrical checks. Check both the connections and the words that identify them, on the page and in the agent's copy.

**Worn projects**

- The owner permits a small low-voltage device for an adult under [rule 8](../pinbin/guide/safety.md). Explain the risks and safer choices. Wait for a clear yes before design. Use `worn: true` on the project for solder, with one protected battery. A trial on a breadboard stays on the desk. Keep the four checks and the final desk test in shared plans. To withdraw the exception, refuse new designs and keep the warnings on saved projects.

**Planning and saving**

- Each project of a change gets its own planner run. Electrical Stops and equal titles come before the search for a layout for solder. This early check may never refuse what the complete check accepts.
- A note, place, photo or count never waits for the planner.
- Drop a step mark only if Pinbin itself refuses it with a reason (404 or 422), or if its project is gone. A retry keeps its `ref`.

**Still open**

- Evidence for the disputed records, a real compile for each target, complete mutation coverage, and tests on hardware. No test reaches the last stage of a solder repair, which moves one end of a blocked wire. Two real breadboards on a desk are not tested yet.

## One foundation for every project

**One foundation for every project (approved and built on December 23, 2026).** The owner asked if the planner works for any project or only for the timer. The honest answer was: the planner did, but its list, the texts and the 3D scene were written by hand. The owner approved this order: sizes and pins with the parts, then steps, texts and scene from the plan, then a new project with nothing prepared by hand.

- **A project is data only:** a [JSON file](../pinbin/examples/night_light/project.json) with the parts, what connects to what, the try-out steps and special help, plus a program and a layout. An agent sends this. It holds no place, hole, wire text or drawing.
- **A part record** ([fit.js](../pinbin/static/js/engine/fit.js)) holds its legs, size, how it may turn, how it goes in, its test, what each wire does, its own checks and help, and its electrical limits. Every project uses the same record.
- **The generator** ([project.js](../pinbin/static/js/engine/project.js)) makes the wires, hole words, safe step order, free test holes, checks, help and flat drawing. It puts the chosen pins in the program. What a pin must be able to do follows from the program. [models/index.js](../pinbin/static/js/engine/models/index.js) makes the 3D scene.
- **Checks that follow the electricity.** From plus and from each pin that gives power, Pinbin follows every way to minus. **Stop** for: an LED or transistor without a resistor, too much for a part or a pin, a switch from plus to minus, a leg without a wire, a pin that nothing holds at rest, the wrong voltage. Ways that share a pin, a button or a resistor count together. A second check follows the holes and wires and finds a layout that does not match the project. A part without numbers gives **Check first**.
- **Proof 1, Knob timer.** It was written by hand first, and is now data plus a layout. Its wires, holes, pins, program and step names did not change. A few sentences did.
- **Proof 2, Night light.** A light sensor, a 10 kΩ resistor, a button and a yellow LED. The planner found a layout with no crossing and nine wires in about 30 seconds. The page needed no code for this project.
- **What Night light taught.** A broken LED looks like a wrong wire, and the guide did not test the LED. So Pinbin adds two blinks to the start of the program, for each LED that a pin lights through a resistor, and a step after “Send the program” that says what each result means. It does not guess for an LED behind a transistor. Open: the program starts with a guessed number for “dark”. In a simulation, it fails when enough light gets past the hand. A press of the button replaces it.
- **The long lines were wrong.** The board model mirrored them. Now both sides have the same order: with a in front and 1 on the left, − is behind + on both sides. Every wire names a line by its sign. The step “Turn the breadboard” says to follow the signs on the real board if they differ. The lesson: never draw a common part from memory, and compare it with a photo first.
- **Parts in use.** A built project keeps its parts. A project that needs more than is free says so next to Start, in Parts and in Checks. Pinbin says nothing when the number that the person has is not exact or when parts are ordered. A project that is taken apart frees its parts.
- **Proof 3, only in the tests.** Two buttons, two LEDs and a part with only a size. It found a real gap: the planner expected every project to use the + line. A part without a drawing appears as a plain block of its true size.
- **Limits at that time.** One Arduino Uno, one half-size breadboard, 5 V, and two stages (such as “Add the sound”). It does not add up the power of a whole project. The dictionary examples still belong to Knob timer.

## The breadboard planner

**Wire routes need a real planner.** The owner asked for a fundamental fix, because nobody should check routes by hand. A bad route costs little on a breadboard and a lot after soldering.

- **What went wrong.** Agents chose the wires one by one. The test counted lines that cross, but it did not ask if a hole can still be reached.
- **Done now.** [clearance.js](../pinbin/static/js/engine/clearance.js) knows the size of parts, wires and the black ends of jumper wires. It finds everything that lies on a hole that a wire or a leg needs, and flat wires that cross. A mistake shows **Stop** as the first check.
- **How it works.** Pinbin chooses the routes, not the agent. The agent gives the parts and what connects to what. Pinbin shows no wiring steps before a layout passes every rule.
- **Breadboard: built on December 23, 2026.** [planner.js](../pinbin/node/planner.js) measures any layout (`judge`) and searches for a good one (`search`). It chooses the places of the parts, the holes, the pins of the Arduino, both long lines, the order of the wires and how the loose boards lie on the desk. [plan.test.mjs](../tests/js/plan.test.mjs) gives it each kind of mistake and follows every connection of the saved result with separate code.
- **Never allowed:** something over a hole that is needed, two connections that touch, a missing connection, parts that collide, flat wires that cross. **Avoided, most important first:** a high wire where the hand reaches a knob or a button from the front, a crossing, a wire over a hole that a later wire needs, a wire in front of the screen.
- **Result for Knob timer.** Crossings from 24 to 5, drawn the same way. The 5 are between the four wires of the screen, because of the order of its pins. No rule is broken, and the longest wire does not get longer. The [saved plan](../tests/js/knob_timer.planned.json) needs other pins, so five lines of the program change.
- **What the pictures taught.** The first results had few crossings, but wires hung in front of the knob and then in front of the screen. Numbers alone did not show it. Look at each new kind of layout in 3D before you trust the score.
- **Still open for the breadboard.** Several searches with different seeds do not end equally well.

## Main boards

**More kinds of main boards** (live since December 26, 2026, with the owner’s yes). Before this, Pinbin planned only for a 5 V board that lies next to the breadboard. Now the record of any board says what it needs, and no board is in the code.

- **Always in the breadboard, with its front up.** A board with pins has `legs` and `body`, like any part. It stands at the left end of the breadboard, and its USB socket looks to the left. So the person sees its names, its buttons and its light.
- **Wide boards.** If the two rows of pins are 10 holes apart, as on many ESP32 boards, only one row keeps free holes. The planner then uses only the pins of that row (`wideSeats`, `openOnly`). It tries both places of the board. If a project needs pins from both rows, the agent hears which pins are free and which connections find none.
- **A tight place.** Next to a wide board, the hole is 1.14 mm from its edge, and the black end of a wire needs 1.24 mm. So the black end may press a little against the main board (`TOUCH`). Nobody tested this on a real breadboard yet.
- **Rejected by the owner on December 26, 2026:** the board next to the breadboard on sockets (nobody sees its pins), the board upside down (nobody sees its names), and one row of pins in each of two breadboards.
- **Full-size breadboard.** A project can name its breadboard in `bread`. Its record needs the ready-made model with the size half or full. Column 1 is at the same place in both, so a longer one only goes on to the right. The planner first tries the 30 columns next to the main board. If no layout fits on the half-size one, the agent hears about the full-size one.
- **Wires know the height of each part.** The owner saw wires that went through a distance sensor. Now each part has its height from its model (`highOf`), and a wire in the air never crosses a part that is higher than 17 mm (`AIR`). The check on the page (`clashes`) says it too. A model that floats above its holes or sinks into the breadboard gives the agent a warning ([stand.js](../pinbin/node/stand.js)).
- **The right USB cable.** The record of a board says its kind of USB socket (`socket`: B, mini, micro or C) and which part is its cable (`cable`). The picture, the parts list and To Buy use that cable. Before, each project asked for the square one, type B. The owner saw it. A board with pins must say it. A record without it has the square socket. The step with the cable now shows the whole plug. The plug goes into the socket of the model, measured from the face of the board (`faceOf`). An agent hears if the model has no socket at that place (`plugged` in stand.js).
- **Less glare** (the owner, December 26, 2026). A black board turned gray from some sides, because it showed the lamps. Everything that is not metal now reflects 35 percent of the light (`SHINE` in `models/index.js`). The brightest view of a black board fell from 169 to 98 of 255. Metal keeps its shine.
- **Models reach the planner.** The server sends the models of a project’s parts to the planner, because they say how high each part is. A new, higher model can give a project another layout. A project that is on the desk keeps its layout, and the page shows such a wire as **Stop**.
- **Time.** A wide board or a long breadboard takes three deep searches, about 30 seconds. The server waits 75.
- **Volts.** The name of a supply says its volts (`5V`, `3V3`). With two supplies, the one of the signal pins gets the + line at the back and the other one the + line at the front. The wires of the lower one are orange, and three beep tests check each line against ground and the two lines against each other.
- **New checks.** Too many volts at a pin (`most`), also through two resistors that lower them. A part that does not say which pins send (`gives`), or how many volts it needs to notice a signal (`hears`). Two supplies that touch. What a supply has left (`spare`), and what the board takes itself (`self`).
- **Two half-size breadboards** (built on December 27, 2026 on the local build, the owner has not seen it). A project says `breads: 2`. The columns of the right one are 101 to 130 in the data, and the page always shows the printed number with (left) or (right). No part and no short bent wire goes across, because the two can move. One jumper wire for each long line that is needed joins them. The planner first tries one breadboard for 5 seconds, then two searches with 2 × 12 seconds each at most.
- **Parts on their own wires** (the same day). A servo motor or a sensor for water lies behind the breadboard (`beside`). Its wires go to the breadboard, because a socket of the main board holds only one wire.
- **No battery on a breadboard** (the same day). See the [decision log](decisions.md#decision-log).
- **Not done:** a part that joins the signals of two supplies. Nobody has built such a project yet.
- The invented boards are in `tests/js/more-boards.mjs`, with their layouts beside it.

## The solder planner

**The board for solder has its own planner** (built on December 23, 2026, and live since Jan 1, 2027).

- **How it works.** [solder-planner.js](../pinbin/node/solder-planner.js) knows no project. The input says which points there are, what connects to what, which parts may move and which pins may swap. The script that ran the planner is in commit `63421cb`. It tries many layouts with straight lines first. Then it gives each wire a real way with bends.
- **Never allowed:** a wire over any solder point that is not its own, a third wire on a point, a wire over the edge or a post, a missing or wrong connection. A mistake shows **Stop** as the first check. **Avoided:** crossings, length and bends.
- **A capacitor must be wired directly to the part that it helps.** The first results had few crossings, but the capacitor of the screen was 25 cm of wire away from the screen. There it does nothing. The data now names such pairs (`together`). A low number of crossings does not prove a good plan.
- **Result.** The first project for solder has 10 crossings, and 57 before. No rule is broken. No search reached zero, because the pins of two boards can have different orders. The result depends on the seed and the time: from 10 to 20.
- **Words.** The page makes the wires, their order, their names and the hole words from the plan. Each wire starts at a point that already has solder. Left and right swap when the board lies on its face.
- **Tests.** [solder-project.test.mjs](../tests/js/solder-project.test.mjs) measures every wire again with separate code and gives the check each kind of mistake. [solder.test.mjs](../tests/js/solder.test.mjs) plans a small board that lives only there.
- **Limits.** Nobody has soldered a planned board yet. The big parts stay where the input puts them.

## A project for solder

**A project for solder is only data (live since December 24, 2026).** The first one had its own code: its steps, texts, drawings and 3D scene were written by hand. Now [solder-project.js](../pinbin/static/js/engine/solder-project.js) makes all of it from the record, as `project.js` does for a breadboard.

- **What a part knows** is in [solder-fit.js](../pinbin/static/js/engine/solder-fit.js): its legs, how a sentence names it, how it goes in, and how to test it. Every project shares these records.
- **What the project says:** parts, connections, the order to solder (`solder`), what each wire is for (`wiring`), beep tests (`tests`), variants, and what comes after the soldering (`stages`). A text names a place as `{at slide.1}`, so it follows the layout.
- **The safe order is not in the data.** Pinbin always makes it: tests without power, parts, ground, signals, power wires, beep tests, USB, and the battery last. The server refuses a battery in an earlier stage.
- **An agent can create and edit projects for solder** (built on December 30, 2026). `planSolder` in `pinbin/node/solder-planner.js` places parts automatically (honoring `body`/`stand` footprints, `edge` hints, `helps` proximity and direct wires, `under`-linked socket rows, corner posts, and legless parts like batteries and tape) and routes all variants on the back while keeping main-board pin assignments fixed. Existing valid layouts stay untouched, and in-progress desk builds still block re-layout.

## The electricity of a project for solder

**The electricity of a project for solder (approved, built and live since December 24, 2026).** [solder-electric.js](../pinbin/static/js/engine/solder-electric.js) works out the voltage at each point, for every variant, every position of the switches, and with each button pressed alone and all together. It counts with a full battery and an empty one. It looks at the connections. Whether the wires make these connections is an older check.

- **Stop** for: plus on minus, two sources of power on one wire, a battery the wrong way around or without a way back, a part or a pin with too much or too little voltage, a part without ground or power, a capacitor the wrong way around, a resistor that gets too hot, a battery that does not fit the charger, too much from a pin or from a pin that gives power, and a leg without a wire. **Check first** for: a pin that cannot measure what it gets, a pin on plus or ground, two pins on one connection, a part that works only with USB, and a number that no record gives.
- **The numbers are in the record of the part** (`fit`), and their sheets in `src`. No number of a part is in the code. The guide “part” explains each field. If one is missing, Pinbin says so with **Check first** and does not guess. Without a voltage it says nothing good at all. A record from before December 26, 2026 has only the names of its pins, so it gets these messages until an agent adds the numbers.
- **When two sources differ, the lower limit counts.** The page of a maker can promise more than the circuit drawing of the same board allows, and the chip on the board takes a part of it. If some copies of a board lower the voltage and some do not, the lowest limit of its chips counts.
- **Not covered:** the program, the plug of a real battery, the soldering, and the short high current when power comes on.
- **Before a part that works with 5 V comes in,** its signals to a 3.3 V board need a check. On a breadboard, this check is there since December 26, 2026.

## Swapped parts, motors and heat

- **Swapped parts, motors and heat (live since December 27, 2026, with the owner’s yes).** The agent sent wrong circuits through the real checks and found mistakes that they did not see. [limits.js](../pinbin/static/js/engine/limits.js) has the texts and the rule for the diode, for both kinds of boards.
   - **Plus and minus swapped** at a part, and a light the wrong way around: **Stop**.
   - **A motor or a relay without a diode beside it: Stop.** The record says it with `coil: 1`, and the diode has `diode: 1`. A resistor may stand next to the diode if the electricity of the motor makes at most 5 V in it. If the record does not say if a part with two equal directions has a coil: **Check first**.
   - **A resistor that gets too hot: Stop**, now on a breadboard too. If the record has no `watt`, Pinbin asks on a breadboard only above 0.1 W, because usual resistors take 0.125 W or more. On a board for solder it always asks.
   - **On a board for solder,** Pinbin now also counts with lights, diodes and motors: it finds which of them are on, with each pin on and off, and with the other pins the opposite.
   - The checks of all live projects stayed the same.
   - **Open:** No human expert has checked the 5 V and the 0.1 W. A capacitor in a row with a speaker (AC coupling) is a known limit: Pinbin uses DC analysis, so it treats the capacitor as open for steady current. (All pins together on a board for solder and a four-diode clamp around a coil between two pins are closed on the local build in 1g and 1i.)

## What the first projects taught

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

## Rules from the reviews

From December 31, 2026 to January 1, 2027, the planner and the checks were repaired and reviewed in eight rounds. All of it is live with the owner's yes. No human expert has checked the rules, and no physical build has verified them. The short form for your work is in [Rules for a change](#rules-for-a-change).

### Repairing a saved solder layout

If a saved solder layout fails a check, keep the parts in place and repair the wires in each version first. Then try nearby places for parts that conflict or block a wire. Search the whole board last. Keep the checks and the protection for a build on the desk. Tell the agent which wires changed or which parts moved. After a move, check each instruction that names a side, row or column. The search cannot guarantee the fewest moves. No test reaches the last stage, which moves one end of a blocked wire.

### The room that a part takes

The body of each socket row now takes room. No part may stand inside it. A part may stand below a raised module only if it is at most 8.5 mm high, the height of a usual socket row. A round capacitor takes its real width. The planner, the repair and the check of a saved layout use the same rules. Two old hand-made layouts broke them.

### Planning a new project

The owner asked for reliable plans with or without solder, with problems and choices first. It changes no workshop record, saved position or page layout.

- Start with the person’s goal. The read-only MCP tool `feasibility` shows available bases and main boards, parts already in builds, shortages, orders, missing limits and conflicting records. The agent chooses a list for each option. Repeat an id for each piece. Compare the results with the person before design. The tool cannot infer a complete parts list from a sentence. An inventory check cannot prove that the parts fit, that every wire is present or that the program works. Use a trial change to check the actual plan.
- A part can have two mounting drawings. Resolve inherited values before comparing leg names, fixed positions, power paths, pin limits and numbers. A difference that has no conservative choice stops a new plan. Checks shows it on an existing plan. Keep the old record and build marks. Check the exact part and the source before a correction. A flexible leg can have a different span. Unused supply outputs can stay open. At least one of the pins that share ground must connect to ground.
- Use the same circuit checks for a programmed main board. A breadboard assigns pins. A solder plan keeps the assigned pins and uses the actual connections of each variant. The solder checks also cover the battery, charger, external wires and separate boards. Without a program the solder checks still consider possible pin states. A supply rating alone says nothing about the voltage a signal needs. Keep a documented board requirement separate from the supply range. Ask about missing limits. A recorded heat limit always counts. For a resistor with leads and no rating, both methods ask above 0.1 W. This threshold does not establish the rating.
- The server parses C++ text without executing a sketch. It checks the submitted program and the final version with the chosen pins. Checks shows **Check the program**. The agent must compile the final copy for the exact board and libraries or disclose the missing test. Library calls, macros, types and behavior on hardware still need review. The server does not run a compiler on workshop text.
- Compare each connection, including the power and return legs. Stop on different leg sets, fixed positions, wire paths, free legs, holders, charging settings, ground groups, supply pins, operating voltages, pin assignments, measuring pins and current groups. A different group can move a load to a different limit. A different charge setting can damage a cell. A missing value in one drawing can come from the other. Keep signal direction, input thresholds, output levels and internal connections with the common part. Do not assume that an empty list of paths gives a motor a current rating.
- When the same path draws two different currents, allow for the larger load. For available supply current, one pin, all pins together or the maximum voltage a pin can take, use the smaller limit. Show both values and the value used. Stop if a total cannot be assigned to the same inputs. Never change the source record. A conservative estimate still needs a source check.
- Show available electronics by type first. Give counts, orders and detailed checks for the selected parts. A wire needs a current check. A socket used as a component needs its own drawing. A solder design needs at least one component on its base.
- Repeated parts in solder instructions use distinct names at wire ends. Include the value and stripe colors when placing a resistor. New layouts have `namedWires`. Without it, use the earlier wire titles to preserve step marks. Combine repeated reports of the same fault by part or pin. Keep separate causes, including an explicit signal limit when the supply is wrong. A part can make a check specific to a switch. Existing unconditional checks stay visible until the source supports a record change.
- The normal tests include paired MCP requests from an empty Projects page through a draft, Keep and a fresh read. They check actual connections, pin choices, rejected faults, labels, checks and build order. They cover a button and light, an analog sensor, two devices on a bus, different lamps, a divided input with an external sensor, and a battery with a switch. The owner and an independent reviewer have yet to assess the repair. No hardware test or human safety review has taken place.

### Order, roles and saved layouts

- Order the search by part data and connections. Reserve space for fixed parts first. A new breadboard layout stores this order because it sets the letters of the parts beside the board. An old layout keeps its original order. Keep the solder steps in the order the agent supplied. Keep valid layouts ahead of shorter routes that have a fault.
- Compare known data, clock and select signals before layout and in saved projects. Check the active wiring in each solder variant. Allow equivalent signal names. A name alone cannot prove which protocol a device uses. Check the maker’s sheet and program.
- A project can have only parts beside a breadboard. Move only parts that exist. Test a long line only if it has a free hole. Name a ground leg connected to power. If Pinbin fails, give no verdict and tell the person to stop.
- Count the wires on each solder point before adding a cable. Use another point on the same connection if it has room. If no point has room, name unused ground pins from the record when possible. The agent must add them to the design before use.
- For a solder wire, use the project’s explanation or describe what the wire connects. A note for a breadboard leg can refer to a long line or a different circuit.

### Pins and loads in the program

- Follow pin constants through lists, loops, simple objects and helper calls. Keep the position of each number in the original program. Change only pin numbers when the breadboard planner assigns pins. Check fixed numbers in each solder variant. If a call is unclear, tell the agent which use to check. This limited analysis cannot replace a compiler.
- Test each possible output alone and all possible outputs together. Stop if the current, voltage or heat can exceed a limit. A library can use a button as an input. If the direction is unclear, keep the warning about a short when the button closes. A known output that can short to ground stops the plan.
- Check which pins can supply the part. If the only supply is a signal pin, require a current rating. Check the current and voltage of a small load that the program switches. A missing current rating cannot prove that the connection is a short.
- Compare the functions of the contacts at both ends of each wire. Ignore ground and supply connections in the bus check. A display can use different names for clock and data. If the part has its own data input, check the function of a separate leg marked SDA before giving wiring advice.

### Reading the program

The server checks the program again if the C++ reader rejects a known form. It uses a temporary copy with simpler tokens. The original program stays intact. Separate branches can each define the entry points. When the reader needs this fallback or cannot choose the active definition, the agent gets **Check first** with a line number. Use the final program because the breadboard can add a light test. A missing entry point or an error that remains after the check still stops the plan. The pin check follows each list index in order. An unknown index can select any item in that dimension.

### Wire steps and beep tests

Only the instructions changed. The page and the agent name each end of a cable that has one plug. Solder the bare end with power off. Let the joint cool before you connect the plug. **Check first** names the special wire because **Parts** does not count it. If two plugs need one contact, the steps tell the person to stop and ask for another plan.

- Use the power input of the receiving part to find a supply from a signal pin. Connect its wire after the ground and data wires. Check that pin against ground before power. Keep the saved wire IDs and titles. Give only new steps a different title if two marks would be the same.
- Use a free hole on the same connection for a meter test. If there is none, use a metal joint and stop if you cannot reach it. Return the meter to the sound setting after a resistance test.
- Turn each board over at the first wire on the back. If the project has no step to insert a part in sockets, add it after the socket checks and before the first power step. The routing and the records stay as they were. No physical build has verified them.

### Plugs, sockets and joints

The contact of a part beside the board can take a plug if it is a pin or a socket. A mounted leg has a solder joint. Only a separate connector row has contacts for plugs on the front. A plug on a row leaves the wire capacity of the joint on the back unchanged.

- Connect groups that can carry a branch before those that can take only one cable. Use another free point on the same connection when necessary. Count the wires already soldered at a joint. Check every variant again after routing. Refuse a second plug at one contact before a draft. Tell the agent which line needs a branch.
- Keep saved endpoints and use the original cable type to identify old marks. Show the cable type for the actual contacts. A saved conflict goes in **Checks**. A build step cannot resolve it.

### Mounting a part

Give the solder instructions once before the first mounted part. Do not read instructions from English text. New plans use `individualMounts` to give each part in a group its own step when the project supplies only a list. Keep one mark for a saved group. Give each part its own location. Change a generated title only if its build mark would repeat. Two identical titles from the project still need a correction. Use the same pin role for the breadboard wire text and the electrical checks.

### Wrist and clothing projects

The owner approved a narrow exception in [safety rule 8](../pinbin/guide/safety.md). The agent explains the remaining burn and fire risks, offers safer choices and waits for agreement before design. The agent must confirm that the single battery has its own protection. Pinbin checks the board type and battery count. It cannot verify protection, the case, the strap, sweat or use on a person. The project field `worn: true` adds four checks and a final desk test to the existing views. The desk test follows the battery test so the person can check the actual power source. A cool desk test cannot establish safety on the skin.

Adafruit’s *Adabox 001*, section “Lithium Polymer Battery,” explains protection, charging under supervision and damage from bending, crushing or puncture. The U.S. Fire Administration’s *Battery Fire Safety*, section “Lithium-Ion Battery Safety,” lists heat, odor and changes in shape as reasons to stop. The case, dry use, off-body charging, no USB or sleep during wear and several hours on the desk are additional Pinbin limits. These sources do not certify a device for wear.
