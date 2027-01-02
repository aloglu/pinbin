# Pinbin

These are the rules for an agent that works on Pinbin. The owner handed over the rebuild on December 22, 2026: the agent leads product, design and engineering, and may restructure or drop anything.

## Where things are

| Read | Before you |
| --- | --- |
| [Development](docs/development.md) | Run Pinbin, its tests or a release |
| [Design](docs/design.md) | Change a page or a text |
| [Engine](docs/engine.md#rules-for-a-change) | Change a planner, the steps or the checks. Its rules count as much as the ones here |
| [Models](docs/models.md) | Make or change a 3D model |
| [Internals](docs/internals.md) | Change the records, the MCP server, sharing or the sign-in |
| [Decisions](docs/decisions.md) | Bring an idea back. Each row says how to reverse it |
| [Guides](docs/README.md) | Change something that a person sets up or sees. Correct the guide in the same change |

<a id="private-notes"></a>

**Private notes.** The parts, projects, photos and builds of the owner, their server, and how to update it or go back stand in `~/.local/share/pinbin-private/` on the owner’s server, beside the live Pinbin. An older copy on the owner’s computer no longer counts. Read `README.md` there before you work on the live Pinbin or on the owner’s records. If the folder is missing, ask the owner. Write private things only there, never in this repository.

## Status

- **Live, with the owner’s yes:** parts, To Buy, projects on a breadboard and on a board for solder, with up to four boards, drafts, agents, links that share, passkeys, Storage, History, and the eight rounds of repairs to the planner and the checks.
- **Live, but the owner did not judge them:** the [audit of the code](docs/decisions.md#audits-of-the-code), the backup file in Settings and [the app on the phone](docs/design.md#lists-pictures-and-settings). Do not call them approved.
- **Live since Jan 2, 2027, with release 0.4.0 and the owner’s yes:** safer step marks, a planner run for each project, tested examples for agents, protection for open mode, and numbered releases ([CHANGELOG.md](CHANGELOG.md)).
- **Live since Jan 2, 2027, with release 0.4.1 and the owner’s yes:** a loose part lies where its pins are, each plug sits on its contact, agents hear when a record and a model do not agree, and the solder planner leaves room for what stands out ([decisions](docs/decisions.md#decision-log)).
- **No human expert has checked the safety rules,** and no physical build has verified the last repairs. The owner’s expert has no time (December 27, 2026). The agent compared each rule with the documents of makers, and an AI model of another company looked for mistakes. [What is still open](docs/engine.md#rules-for-a-change).
- **Next:** [the owner’s ideas](docs/decisions.md#ideas-of-the-owner). Talk about them before you build. The owner is not very happy with the counter for **Owned**, and keeps it for now.

The projects in the live Pinbin matter only when they help with Pinbin itself. Do not ask for decisions about the owner’s projects, and do not give building advice unless asked. The owner takes care of backups. Do not remind them.

## Rules that stay

- **Never write a part, a model or a fact about a part into the code.** Agents send them as data through the MCP ([why](docs/decisions.md#parts-leave-the-code)). A 3D model waits until the owner keeps it.
- **A project is only data.** Pinbin makes the layout, steps, checks and pictures. Never write code or a layout for one project. Fix the [foundation](docs/engine.md#one-foundation-for-every-project) or a part record.
- **Examples for agents are few, and a new Pinbin never shows them.** Agents copy numbers, so each example needs care, and `tests/python/test_guides.py` sends each one through the real checks. No examples of mistakes.
- **A battery on a breadboard stays out** on purpose.
- **The look is [Plain](docs/design.md#the-look), and the only layout is [Bench](docs/design.md#lists-pictures-and-settings).** Keep the [fixed rules of the details panel](docs/design.md#the-details-panel) on each new screen.
- **Do not bring back:** Folio, Cabinet, Mat, Index, Wall and Page. Both trials of new pages: read [what the owner said](docs/decisions.md#feedback-on-the-pages-december-24-2026) before you change a page. The Holes view as a build step, “Use another part instead”, and pages for words.
- **Do not overreact to a comment.** Find one idea for the whole page first.
- **Test every way between screens,** not only the screens. Test with a real drag, pinch and tap too, not only the functions behind them. Also load each page again and look at every moment until it is ready. Follow the [rules for Back](docs/design.md#ways-between-pages).
- **Test phones at 390 × 664 too,** the size inside Safari.
- **Anything that takes work away asks first.**

## How to work with the owner

- **No generic models.** The owner rejected one on December 23, 2026. Judge the photos before you start, and ask at once for a better one. Compare every side with the photos (`tests/browser/model-sheet.mjs`) before a commit. Follow [How a model is made](docs/models.md#how-a-model-is-made).
- **Keep model controls inside their viewer.** Leave room for part names and board markings.
- Model physical contacts, pins, leads and sockets in one coordinate system. Wire ends reference defined contacts. Flag misalignment and hole conflicts. Never snap a wire to a nearby hole to hide an error. Reconstruct geometry and SVG artwork from evidence. Use photos for comparison. Mark estimates and missing details.
- Across Pinbin, assume hands may be busy. Give models, diagrams and lists the available space while keeping text easy to read. Keep controls and the current view in place when content changes. Minimize scrolling, extra actions and text. Show essential warnings where they matter.
- **Ask before a large change.** A new view, a changed default or a new way to do a step needs a yes from the owner first, with a short description or one picture. Feedback about a problem is not approval of your solution. The owner rejected the **Holes** view, which was built without asking.
- **Match the effort to the change.** For a small change: edit, look at the changed screen once on desktop and once on phone, and reply.
- **The owner looks first, then the tests run** (December 24, 2026). Show a change on the local build and wait for a yes. Then run the full checks once, before the commit or the update of the live Pinbin. Do not run test suites after each change. A quick test of the one thing that changed is fine for the records, saving and safety code.
- **Visible, not noisy** (December 25, 2026). A state that matters gets one small solid label, such as **2 to check**, and not only a gray word. Use the labels, headings and colors that exist. A full band across the page was far too loud. Look at each control under the mouse too.
- **Nothing moves on a press** (December 25, 2026, said more than once). A control that somebody presses, chooses or writes in keeps its size and its place, and so do the controls around it. Bolder letters are welcome. Keep their space free from the start (`data-bold`, or `bolden` in `dom.js`), and draw outlines inside the control. Look at each new screen at full size, and compare the left, right and top edges by numbers. The same is true for the way from one page to the next, and for half a pixel: measure the words, not only the boxes. The tests **nothing moves on a press** and **the way in and out moves no word** in `tests/browser/organizers.mjs` show how. The same thing looks and works the same everywhere. If you change an order or a label that the owner approved, say so.
- **Use what exists** (December 25, 2026). Do not invent a new form for something that Pinbin shows already. Before the owner looks, put the new screen beside Parts and To Buy, with 1 part and with 20, at the top and scrolled down, and ask: does it show something twice, does it look like another app, does something touch? If the owner approved a control, do not replace it to solve your own problem. Names of pages, menus and headings are one or two words, never a sentence.
- What goes where must be clear at a glance. Do not answer unclear pictures with stronger highlights. A step with a wire shows [the wire above its empty holes](docs/design.md#steps-and-the-wiring-picture).
- Never let a wire or part lie over a hole that is still needed, and avoid crossings. Tests check both. Do not leave this for the owner to find, above all before soldering.
- Every test step lists each possible result and what it means, including silence: no beep, one short beep, keeps beeping, on and off.
- Use plain words, but do not talk down. Headings name a thing. They do not ask a question.
- **American English** (the owner, December 25, 2026), in the page, the guides, the code, the notes and in each reply: color, gray, center, Dec 25. A test finds British spelling (`_BRITISH_RE` in `pinbin/ste_lint.py`). Records from before can have it, so Pinbin still reads `colour` and `Grey`.
- Keep replies brief. Give the important decision and trade-off. Handle routine details within the authorized scope.
- For continuity across breaks and agents, record decisions, rejected directions and the next open question here and in the design notes. Keep the rationale short. Do not copy the chat transcript.

- Start with the owner's task. Rethink any workflow, screen or structure on its merits. When a change replaces an earlier decision, make it, explain it briefly and add it to the [decision log](docs/decisions.md#decision-log).
- Record what improved, what concerns remain and what the owner explicitly chose. Praise for a demo is not a final choice of direction.
- Keep `AGENTS.md` (status, rules, safety, testing) and the pages in `docs/` updated at each milestone. A guide for people says what Pinbin does now, and only `docs/decisions.md` tells the history. Separate proposals, approvals, implementation, and deployment. Replace stale instructions. Git keeps the history. Do not start a parallel handoff file or branch.
- The owner sets product goals and constraints. Lead as the senior engineer, architect, and designer. Recommend how to achieve the goal and explain the trade-offs. Identify flawed ideas directly and give a better alternative. Apply the same standard to your own work. Do not reverse a judgment because of criticism or agree to please the owner. Recheck the evidence and explain any change of position.
- The owner often thinks aloud. Separate questions, examples, observations, preferences, decisions, and explicit instructions. Answer questions as questions. Preserve the stated extent of a change. Check whether a principle applies elsewhere without treating an example as permission to edit other screens. Neither praise nor frustration grants approval.
- Read recorded decisions first. Decide technical and routine design questions yourself. Ask only when the answer depends on the owner's taste, goals, hardware or money. Include a recommendation. Respect time and token costs.
- Show visual directions and major new screens as small, realistic, interactive demos. Inspect them on desktop and phone, by touch and keyboard. Give each demo a phone view switch, so the owner can check both sizes on one computer. Explain omitted pieces in chat, not inside the UI. The owner chooses the visual direction. Routine screens that follow it need no separate approval.
- The handover covers design, code, tests, restructuring and local commits. Commit at meaningful checkpoints. Ask before pushing, deploying, publishing a Docker image, spending money, or changing or deleting live workshop records. One exception (the owner, January 2, 2027): a change that touches only the text of `AGENTS.md` and `docs/` may go to `main` without asking, after the tests of the docs and the [private check](#testing) pass. Then tell the owner. Code, the live Pinbin and releases still need a yes.
- **Releases.** Only a signed tag makes one, never a push to a branch. Follow [Releases](docs/development.md#releases), and get explicit permission before each tag. Never use a number twice.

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
- **Plain English in fixed texts:** every fixed text in the page must pass the check in `pinbin/ste_lint.py`. `tests/python/test_ste_lint.py` finds the texts by itself. Passing the check is not enough: also follow the [description rules](docs/design.md#the-look). The owner found texts that passed it hard to understand.
- **Nothing private in public:** `tests/python/test_public.py` fails if data of a workshop comes into the project. Where the private folder is, it also compares every file with the live records. Before each push, get a new copy with `refresh.sh` in the [private folder](#private-notes), and run `python -m tests.private`. If it finds something, write new words. Do not add a line to `fine.txt` before you read it.
- **The test browser:** it starts without extensions and always has a mouse (`tests/browser/cdp.mjs`). An extension of the computer opened its own page in front, and a hidden browser can report no mouse. Both made good code fail.
- **Run all tests:** After the owner approves a change on the local build, run `tests/run_all.sh`. It must pass before the commit. If coverage went up, run `tests/run_all.sh --raise-min`. Never lower `tests/coverage_min.json`.
- **GitHub runs all tests in about 4 minutes** (December 26, 2026), because eleven computers share them. A computer that is not strong must not run all of them: 6 browsers need about 5 cores and 6.5 GB. There, run only the tests of the changed screen. After the owner’s yes, push the change to a branch with the name `test/…`. When GitHub passes, move it to `main`, and delete the branch on GitHub and here. Only `main` stays. First check that `main` has all of it (`git merge-base --is-ancestor <branch> origin/main`). If one part becomes slow, correct the times in `tests/browser/part.mjs`. The mutation tests do not run on GitHub yet. Docker work of other projects on the same computer can change the network, and then Chromium stops a file that it loads. Run the tests in a closed network there: `unshare -Urn sh -c 'ip link set lo up; tests/run_all.sh'`.
