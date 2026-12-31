# Pinbin

## Where to resume

The owner handed over the rebuild on 22 December 2026. The agent leads product, design and engineering, and may restructure or drop anything. Read [Current direction](docs/DESIGN.md#current-direction) first. It overrides older text.

**Foundation repair, Dec 31, 2026.** Local work on `foundation-repair` only. The owner requested the repair and checks before review. No push or release is authorized for this branch. See [the repair](docs/DESIGN.md#foundation-repair) for the scope and open checks. Begin an idea with the read-only MCP tool `feasibility`. Repeat with the candidate parts before design. Use `change` with `try` for the final wiring and program. Compare both drawings through the common part resolver and test the same circuit with both planners. Do not edit records to clear a Stop without evidence. A syntax check cannot establish that a program compiles. The next review is independent. No physical build has verified the repair.

**Earlier work (Dec 31, 2026):** built locally and waiting for the owner’s review before pushing or deploying: (1) breadboard projects raised from 20 to 40 parts (`with`, 24 KB JSON limit) with bounded full-size breadboard search and main-board strip reservation, (2) creating and re-planning projects on boards for solder (`planSolder` in `solder-planner.js`, optional `body`/`turns`/`spans` in `fit.solder`, `under` and `edge` hints in `solder-data.js`, general variant routing, fixed main-board pins, and `stay` protection for builds on the desk), and (3) closing MCP solder gaps from Batch 1 & Batch 2: unique test/step titles for repeated identical parts on both boards (preserving existing build marks and supporting `{me}`/`{Me}`), solder firmware `Program` tab + `copy`/`url` stage buttons + pin-constant verification (`pin.num`), standalone connectable header/socket rows with optional `cutLoss` strip accounting, off-board external parts (`beside: true`) reusing breadboard `fit` with lightweight `contact` kinds (`pin`/`socket`/`pad`/`lead`, `mm`/`mf`/`ff`/soldered wire selection, cross-assembly electrical checks, parts accounting, safe off-board steps, and 3D/flat desk rendering), and batteries installed inside other components (`in` + `holder` charging/voltage safety checks, lifting the single-battery cap), and (4) Batch 3 multi-perfboard soldered projects (`boards` with 2–4 named perfboards + `with.<id>.board`, per-board placement/routing/checks, deterministic inter-board & external cables, cross-board electrical checks, unified Parts/Checks/Program accounting, safe per-board then assembly step order, 3D/flat rendering, and Bench UI viewer scope bar `#boards` (`All | <Board 1> | <Board 2>`) with automatic step-driven board focus). Earlier (27 December 2026): [one plan with 7 steps](docs/DESIGN.md#one-plan) is approved and live. The owner then set a new order: (1) [more kinds of main boards](docs/DESIGN.md#more-boards), live with the owner’s yes, (2) [a wiring picture that is clear at once](docs/DESIGN.md#wiring-picture), live with the owner’s yes, (3) a review of the safety checks. The owner’s expert has no time (27 December 2026), so the agent compared each rule with the documents of makers, and an AI model of another company looked for mistakes. No human expert has checked the rules. [Gaps that the agent found itself](docs/DESIGN.md#safety-corrections) are live with the owner’s yes. On 27 December 2026 the owner tested and approved on the local build: names beside their pins, ordered parts only in To Buy, real names for parts, the corrections from the [safety review](docs/DESIGN.md#decision-log), long names on the phone, the test with five usual requests (plus parts beside the breadboard with horizontal jumper sleeves), a read-only link that shows all of Pinbin (fixed border for now), the thickness of wires, the new sign-in page, saving and loading a 3D model as a file, [two breadboards](docs/DESIGN.md#more-boards) (two real breadboards on a desk are not tested yet), an agent warning when a breadboard part's 3D model has no `stand`, and 3D pin labels with role descriptions for horizontal pin rows. A battery on a breadboard stays out on purpose. On 27 December 2026 the owner also sent nine models with faults; their causes in Pinbin are [corrected](docs/DESIGN.md#curves-and-letters) and live with the owner’s yes. After this release comes [the owner’s list](docs/DESIGN.md#ideas-of-the-owner-not-yet-specified).

**Solder review, Dec 31, 2026.** The owner authorized those earlier review fixes and a push to the test branch only. The planner records the board of each part. A saved layout must pass the same checks for body overlap and leg spacing. Parts shows the jumpers for the selected variant. Changing a record, sharing a project, or deleting a part must account for all variants. A missing cable list in an old plan means the jumper types are unknown. An empty list means no jumpers.

- **Never write a part, a model or a fact about a part into the code.** Agents send them as data through the MCP ([why](docs/DESIGN.md#parts-out-of-the-code)). A 3D model waits until the owner keeps it.
- **Live with the owner’s yes:** [links that share](docs/DESIGN.md#sharing-idea), [passkeys](docs/DESIGN.md#passkeys), [OAuth for agents](docs/DESIGN.md#oauth), [electrical checks for solder](docs/DESIGN.md#solder-electricity), Notes, Place, Archive, the new Settings with **Incomplete**, **Storage** with organizers ([audit](docs/DESIGN.md#storage-audit)), and [History](docs/DESIGN.md#history). Keep the fixed rules of the details panel on each new screen.
- **Live, but the owner did not judge them:** the [audit of the code](docs/DESIGN.md#code-audit), the backup file in Settings and [the app on the phone](docs/DESIGN.md#settings-and-bench). Do not call them approved.
- The owner is not very happy with the counter for **Owned**, and keeps it for now.

<a id="private-notes"></a>

**Private notes.** The parts, projects, photos and builds of the owner, their server, and how to update it or go back stand in `~/.local/share/pinbin-private/` on the owner’s computer. Read `README.md` there before you work on the live Pinbin or on the owner’s records. If the folder is missing, ask the owner. Write private things only there, never in this repository.

**State**

- The live Pinbin holds real records. Parts, shopping list, projects with saved steps and the agent’s side (`/mcp`, with drafts) are live.
- `pinbin/` is the server: Python, FastAPI and SQLite. `pinbin/static/` is the page: plain JavaScript modules, without a framework or a build step. `pinbin/node/` plans a layout, draws pictures of a 3D model and answers the agent, all with the same code as the page. Run `npm ci` first: the pictures and the C++ syntax check need packages. `pinbin/examples/` has two finished projects, `tests/projects/` has an invented one on a board for solder for the tests, and `pinbin/guide/` has the texts for agents.
- The old app, the demos and the earlier plan are gone from `main`. Commit `63421cb` is the last one with them.
- The look is [Plain](docs/DESIGN.md#plain-approved-22-december-2026). The only layout is [Bench](docs/DESIGN.md#settings-and-bench). The notes there also explain the addresses, two parts with the same name, and how to bring back Columns, the archived first layout.
- A project is only data. Pinbin makes the layout, steps, checks and pictures in `pinbin/static/js/engine/`. Never write code or a layout for one project. Fix the [foundation](docs/DESIGN.md#first-real-projects) or a part record.
- We are building Pinbin now. The projects in it matter only when they help with that. Do not ask for decisions about them, and do not give building advice unless asked.

**Do not bring back**

- Folio, Cabinet, Mat, Index, Wall and Page.
- Both trials of new pages. Do not build them again. Read [what went wrong and what the owner said](docs/DESIGN.md#feedback-on-the-pages-24-december-2026) before you change a page.
- The Holes view as a build step, “Use another part instead”, and pages for words.

**Rules from these mistakes**

- Do not overreact to a comment. Find one idea for the whole page first.
- Test every way between screens, not only the screens. Test with a real drag, pinch and tap too, not only the functions behind them. Also load each page again and look at every moment until it is ready. Follow the [rules for Back](docs/DESIGN.md#settings-and-bench).
- Test phones at 390 × 664 too, the size inside Safari.
- Anything that takes work away asks first.

**Later:** [the owner’s ideas](docs/DESIGN.md#ideas-of-the-owner-not-yet-specified). Talk about them before you build. The owner takes care of backups. Do not remind them.

**History:** commit `81bbe6f` holds the longer version of this section. Commit `30a8600` holds the plan before the handover. The [decision log](docs/DESIGN.md#decision-log) says how to reverse each change.

## How to work with the owner

- **No generic models.** The owner rejected one on 23 December 2026. Judge the photos before you start, and ask at once for a better one. Compare every side with the photos (`tests/browser/model-sheet.mjs`) before a commit. Follow [How a model is made](docs/DESIGN.md#how-a-model-is-made).
- **Keep model controls inside their viewer.** Leave room for part names and board markings.
- Model physical contacts, pins, leads and sockets in one coordinate system. Wire ends reference defined contacts. Flag misalignment and hole conflicts. Never snap a wire to a nearby hole to hide an error. Reconstruct geometry and SVG artwork from evidence. Use photos for comparison. Mark estimates and missing details.
- Across Pinbin, assume hands may be busy. Give models, diagrams and lists the available space while keeping text easy to read. Keep controls and the current view in place when content changes. Minimize scrolling, extra actions and text. Show essential warnings where they matter.
- **Ask before a large change.** A new view, a changed default or a new way to do a step needs a yes from the owner first, with a short description or one picture. Feedback about a problem is not approval of your solution. The owner rejected the **Holes** view, which was built without asking.
- **Match the effort to the change.** For a small change: edit, look at the changed screen once on desktop and once on phone, and reply.
- **The owner looks first, then the tests run** (24 December 2026). Show a change on the local build and wait for a yes. Then run the full checks once, before the commit or the update of the live Pinbin. Do not run test suites after each change. A quick test of the one thing that changed is fine for the records, saving and safety code.
- **Visible, not noisy** (25 December 2026). A state that matters gets one small solid label, such as **2 to check**, and not only a gray word. Use the labels, headings and colors that exist. A full band across the page was far too loud. Look at each control under the mouse too.
- **Nothing moves on a press** (25 December 2026, said more than once). A control that somebody presses, chooses or writes in keeps its size and its place, and so do the controls around it. Bolder letters are welcome. Keep their space free from the start (`data-bold`, or `bolden` in `dom.js`), and draw outlines inside the control. Look at each new screen at full size, and compare the left, right and top edges by numbers. The same is true for the way from one page to the next, and for half a pixel: measure the words, not only the boxes. The tests **nothing moves on a press** and **the way in and out moves no word** in `tests/browser/organizers.mjs` show how. The same thing looks and works the same everywhere. If you change an order or a label that the owner approved, say so.
- **Use what exists** (25 December 2026). Do not invent a new form for something that Pinbin shows already. Before the owner looks, put the new screen beside Parts and To Buy, with 1 part and with 20, at the top and scrolled down, and ask: does it show something twice, does it look like another app, does something touch? If the owner approved a control, do not replace it to solve your own problem. Names of pages, menus and headings are one or two words, never a sentence.
- What goes where must be clear at a glance. Do not answer unclear pictures with stronger highlights. A step with a wire shows [the wire above its empty holes](docs/DESIGN.md#wiring-picture).
- Never let a wire or part lie over a hole that is still needed, and avoid crossings. Tests check both. Do not leave this for the owner to find, above all before soldering.
- Every test step lists each possible result and what it means, including silence: no beep, one short beep, keeps beeping, on and off.
- Use plain words, but do not talk down. Headings name a thing. They do not ask a question.
- **American English** (the owner, 25 December 2026), in the page, the guides, the code, the notes and in each reply: color, gray, center, Dec 25. A test finds British spelling (`_BRITISH_RE` in `pinbin/ste_lint.py`). Records from before can have it, so Pinbin still reads `colour` and `Grey`.
- Keep replies brief. Give the important decision and trade-off. Handle routine details within the authorized scope.
- For continuity across breaks and agents, record decisions, rejected directions and the next open question here and in the design notes. Keep the rationale short. Do not copy the chat transcript.

- Start with the owner's task. Rethink any workflow, screen or structure on its merits. When a change replaces an earlier decision, make it, explain it briefly and add it to the [decision log](docs/DESIGN.md#decision-log).
- Record what improved, what concerns remain and what the owner explicitly chose. Praise for a demo is not a final choice of direction.
- Keep `AGENTS.md` (status, rules, safety, testing) and `docs/DESIGN.md` (design system & workspace specs) updated at each milestone. Separate proposals, approvals, implementation, and deployment. Replace stale instructions. Git keeps the history. Do not start a parallel handoff file or branch.
- The owner sets product goals and constraints. Lead as the senior engineer, architect, and designer. Recommend how to achieve the goal and explain the trade-offs. Identify flawed ideas directly and give a better alternative. Apply the same standard to your own work. Do not reverse a judgment because of criticism or agree to please the owner. Recheck the evidence and explain any change of position.
- The owner often thinks aloud. Separate questions, examples, observations, preferences, decisions, and explicit instructions. Answer questions as questions. Preserve the stated extent of a change. Check whether a principle applies elsewhere without treating an example as permission to edit other screens. Neither praise nor frustration grants approval.
- Read recorded decisions first. Decide technical and routine design questions yourself. Ask only when the answer depends on the owner's taste, goals, hardware or money. Include a recommendation. Respect time and token costs.
- Show visual directions and major new screens as small, realistic, interactive demos. Inspect them on desktop and phone, by touch and keyboard. Give each demo a phone view switch, so the owner can check both sizes on one computer. Explain omitted pieces in chat, not inside the UI. The owner chooses the visual direction. Routine screens that follow it need no separate approval.
- The handover covers design, code, tests, restructuring and local commits. Commit at meaningful checkpoints. Ask before pushing, deploying, publishing a Docker image, spending money, or changing or deleting live workshop records.
- Automatic Docker builds are paused. Pushes to `main` and to `test/…` branches, version tags, and pull requests to `main` run tests only. A manual run of the [Docker workflow](.github/workflows/docker.yml) builds and publishes an image after tests pass. Get explicit permission before starting one.

## Product vision

Pinbin is a personal electronics workshop for someone starting with no electronics experience. It connects the parts they own, the projects they build, and the knowledge they gain. Help the owner complete real tasks and understand what they are doing. Explain unfamiliar terms, physical actions, and risks in short, plain sentences. No quizzes, flashcards, or artificial assessments.

The owner decides. Their chosen AI agent makes most workshop changes through the Model Context Protocol (MCP). Pinbin stores, checks and displays records. The app stays useful without an agent. It also works on its own for other people: never let it depend on the owner’s server or on another tool of theirs. The owner can directly correct a count, move a part and add a quick note. These edits use the same service and history as agent changes. Do not add a chat interface or a full second editing workflow.

**Pinbin gives everybody the same tools.** Everything about one person's workshop (parts, models, projects, photos, notes) is that person's data. It never stands in the public project, also not in the tests and the notes, and their backup file moves it. Tests use invented parts.

Design MCP operations before implementing each workspace. Require a message and a stable reference for each change. Preserve earlier records when reverting. Protect against accidental deletion, duplicate submissions and conflicting edits. Test with different agents.

Design the application around these goals. Protect the owner's workshop records. Test the structure with new projects, parts and different agents.

## Trust, Target User & Hardware Safety

- **Verification:** Pinbin identifies affected records, marks prior checks stale and requires an agent review with evidence. The agent performs engineering analysis. Keep independent safeguards for critical, easily detected errors. Missing evidence, conflicts and failed safeguards must stay visible. Report **Stop**, **Check first** or **No problem found**. Never call a build ready or safe. Owner authorization cannot clear a safety check.
- **Trust and safety:** Separate documented facts, agent assumptions, owner observations, and physical test results. Keep the source, part version, sample, and test conditions with a claim. Preserve conflicting results. Make uncertainty visible. Apply general checks wherever possible. An unchecked condition cannot establish build readiness.
- **Design for a complete electronics novice:** Never assume prior background in electronics, wiring, soldering, or hardware safety. Explain every physical action, pin label, electrical concept, and safety risk in clear Simplified Technical English (STE) inside the UI, exported guides, and MCP instructions.
- **Always follow a safe physical build order:** Never tell a user to connect a battery or USB power first. Physical build guides must always follow this order:
  1. Power-off prep (unplug USB, disconnect battery, switch OFF).
  2. Ground (`GND`) connections (including charger `B-` vs `OUT-` separation when a protected Li-Po charger is present).
  3. Signal, sensor, display, and button wires (while unpowered).
  4. Power distribution rails (`3.3 V`, `5 V`, regulated rails—still unpowered).
  5. Pre-power safety checks (inspect polarity, check warnings, verify no power-to-ground short).
  6. Power and battery connection LAST.
- **Warn about essential and out-of-scope hazards:** Even when something is not drawn on the simplified wiring diagram (for example: common `GND` wiring, Li-Po charging current limits, USB-vs-battery power isolation, non-rechargeable coin-cell charging circuits, strapping pins, floating inputs, heat, exposed leads, or battery puncture protection), warn the user clearly before they build or power on.
- **Hold the MCP server to the same beginner-safety standard:** the instructions in `pinbin/mcp.py`, the texts in `pinbin/guide/` and the checks must explicitly guide AI assistants to design safe, complete novice builds with STE explanations, grounding, pre-power checks, and out-of-scope safety warnings.

## Testing

- **Test everything you implement:** Each new or changed feature needs automatic tests in the same change: Python tests in `tests/python/` for the server, Node tests in `tests/js/` for JavaScript that needs no browser, and checks in `tests/browser/` for each new or changed part of a screen (on a desktop and a phone).
- **Expected values come from sources:** Take expected electrical values from datasheets or official pages, never from the current output of the code. For an invented part, work them out by hand from its invented limits.
- **UI audit:** each screen must pass the audit in `tests/browser/audit.mjs`. Add each new screen or panel to `SCREENS` in `tests/browser/pages.mjs`. Do not add an exception to make it pass.
- **Look at the screen:** Before you report a UI change as done, look at it in a real browser on desktop and phone sizes.
- **Mutation tests for safety code:** After a change to safety code (the planner, the checks of a project, the limits of parts, saving), run `npm run mutation:js` and `mutmut run`. Add tests until no logic error survives. A changed message text that survives is acceptable only if no test can see it.
- **Plain English in fixed texts:** every fixed text in the page must pass the check in `pinbin/ste_lint.py`. `tests/python/test_ste_lint.py` finds the texts by itself. Passing the check is not enough: also follow the [description rules](docs/DESIGN.md#plain-approved-22-december-2026). The owner found texts that passed it hard to understand.
- **Nothing private in public:** `tests/python/test_public.py` fails if data of a workshop comes into the project. On the owner’s computer it also compares every file with the live records. Before each push, get a new copy with `refresh.sh` in the [private folder](#private-notes), and run `python -m tests.private`. If it finds something, write new words. Do not add a line to `fine.txt` before you read it.
- **The test browser:** it starts without extensions and always has a mouse (`tests/browser/cdp.mjs`). An extension of the computer opened its own page in front, and a hidden browser can report no mouse. Both made good code fail.
- **Run all tests:** After the owner approves a change on the local build, run `tests/run_all.sh`. It must pass before the commit. If coverage went up, run `tests/run_all.sh --raise-min`. Never lower `tests/coverage_min.json`.
- **GitHub runs all tests in about 4 minutes** (26 December 2026), because eleven computers share them. A computer that is not strong must not run all of them: 6 browsers need about 5 cores and 6.5 GB. There, run only the tests of the changed screen. After the owner’s yes, push the change to a branch with the name `test/…`. When GitHub passes, move it to `main`. If one part becomes slow, correct the times in `tests/browser/part.mjs`. The mutation tests do not run on GitHub yet. Docker work of other projects on the same computer can change the network, and then Chromium stops a file that it loads. Run the tests in a closed network there: `unshare -Urn sh -c 'ip link set lo up; tests/run_all.sh'`.
