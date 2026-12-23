# Pinbin

## Where to resume

**2026-12-22 · The owner handed over the rebuild.** The agent now leads product, design and engineering decisions and may restructure or drop anything, including earlier approvals. Read [Current direction](docs/DESIGN.md#current-direction) first. It overrides any older text that conflicts with it.

1. **Decided: Plain is the visual direction.** The owner chose it on 22 December 2026. Follow its [rules](docs/DESIGN.md#plain-approved-22-december-2026) and [demo](https://claude.ai/artifact/EeFbvj3Wb4TvoiTqjHPVHe). The description style is approved too. Do not revive Folio, Cabinet, Mat or Index.
2. **Done: the knob timer.** The first real project works on the owner’s desk since 22 December 2026. Its [plan page](https://claude.ai/artifact/DtRXncYrR6bLd2iLFk3mnV) also holds Kadran in two variants, V2 and V2 with pin D0 free. Kadran waits for parts. Its wires come from the solder planner since 23 December 2026. Its pins match the makers’ pages, and its new program knows the knob and the air sensor. Nobody has soldered it or run that program yet. The owner cannot build until about 30 December 2026. Read [First real projects](docs/DESIGN.md#first-real-projects) for what went wrong and what it teaches.
3. **State.** `pinbin/` is the new Pinbin, on the owner’s server since 23 December 2026 with the live records. The owner accepted stage 1, parts and shopping list, on the same day. The owner accepted stage 2, projects with saved steps, as well. It felt slow on the owner’s phone, and the owner wants to work on that later. The agent’s side is at `/mcp`: five tools, built in stage 3. Models for the parts that still show a photo come later, together with the owner. The old app (`app/`) is stopped, and its data is kept unchanged. Ignore its structure and interface. How to deploy and go back is in the [design notes](docs/DESIGN.md#current-direction).
4. **Now: [one foundation for every project](docs/DESIGN.md#first-real-projects).** Built on 23 December 2026, now in `pinbin/web/engine/`: a project is only data, and Pinbin makes the layout, steps, checks and pictures. Never write code or a layout for one project. If a project needs that, fix the foundation or a part record. Night light is the test project. The owner took the timer apart, built Night light on 23 December 2026, and it works. The only fault was a broken LED. Every LED now gets a test: Pinbin adds two blinks to the start of the program. The owner also found that the front + and − lines were swapped in the board model. That is fixed. The timer keeps the layout that worked. Projects now warn when another build has a part they need. The owner said the steps were clear. **Done on 23 December 2026: the [solder planner](docs/DESIGN.md#solder-planner) and the solder board for both Kadran variants.** **Now: build the first real Pinbin.** The owner approved the [three stages](docs/DESIGN.md#current-direction) on 23 December 2026: parts, then projects with saved steps, then the agent’s side. The owner tries each stage before the next one. Stages 1 and 2 are accepted. **Stage 3, the agent’s side, is live since 23 December 2026, and the owner tried it with their own agent.** The owner then approved [drafts](docs/DESIGN.md#current-direction): an agent’s plan shows in Pinbin, and the owner keeps or deletes it. They are built and live since the same day. The owner has not tried them yet. Next, when the owner wants it: the speed on the phone, small faults, and models for more parts. Also open: “use another part instead”.

**If the owner changes their mind:** commit `30a8600` holds the complete earlier plan, with its resume notes, approvals, specification and demos. The [decision log](docs/DESIGN.md#decision-log) lists each change and how to reverse it.

## How to work with the owner

- **Keep model controls inside their viewer.** Leave room for part names and board markings.
- Model physical contacts, pins, leads and sockets in one coordinate system. Wire ends reference defined contacts. Flag misalignment and hole conflicts. Never snap a wire to a nearby hole to hide an error. Reconstruct geometry and SVG artwork from evidence. Use photos for comparison. Mark estimates and missing details.
- Across Pinbin, assume hands may be busy. Give models, diagrams and lists the available space while keeping text easy to read. Keep controls and the current view in place when content changes. Minimize scrolling, extra actions and text. Show essential warnings where they matter.
- **Ask before a large change.** A new view, a changed default or a new way to do a step needs a yes from the owner first, with a short description or one picture. Feedback about a problem is not approval of your solution. The owner rejected the **Holes** view, which was built without asking.
- **Match the effort to the change.** For a small change: edit, run the tests of that part, look at the changed screen once on desktop and once on phone, update the page, reply. Run the full checks and update the notes at a milestone or after a change to shared code. Safety code always gets its full tests.
- What goes where must be clear at a glance. Do not answer unclear pictures with stronger highlights. This is not solved yet.
- Never let a wire or part lie over a hole that is still needed, and avoid crossings. Tests check both. Do not leave this for the owner to find, above all before soldering.
- Every test step lists each possible result and what it means, including silence: no beep, one short beep, keeps beeping, on and off.
- Use plain words, but do not talk down. Headings name a thing. They do not ask a question.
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
- Automatic Docker builds are paused. Pushes to `main`, version tags, and pull requests to `main` run tests only. A manual run of the [Docker workflow](.github/workflows/docker.yml) builds and publishes an image after tests pass. Get explicit permission before starting one.

## Product vision

Pinbin is a personal electronics workshop for someone starting with no electronics experience. It connects the parts they own, the projects they build, and the knowledge they gain. Help the owner complete real tasks and understand what they are doing. Explain unfamiliar terms, physical actions, and risks in short, plain sentences. No quizzes, flashcards, or artificial assessments.

The owner decides. Their chosen AI agent makes most workshop changes through the Model Context Protocol (MCP). Pinbin stores, checks and displays records. The app stays useful without an agent. The owner can directly correct a count, move a part and add a quick note. These edits use the same service and history as agent changes. Do not add a chat interface or a full second editing workflow.

Design MCP operations before implementing each workspace. Require a message and a stable reference for each change. Preserve earlier records when reverting. Protect against accidental deletion, duplicate submissions and conflicting edits. Test with different agents.

Design the application around these goals. The old app sets no requirements for the rebuild. Reuse engineering where helpful, especially verification, MCP tools, safety checks, and drawing code. Protect the owner's workshop records. After defining the structure, test it with new projects, parts and different agents.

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

- **Test everything you implement:** Each new or changed feature needs automatic tests in the same change: Python tests for server code, Node tests for pure JavaScript modules, and checks in `tests/test_ui_browser.mjs` for each new or changed screen part (on desktop and phone sizes).
- **Expected values come from sources:** Take expected electrical values from datasheets or official pages, never from the current output of the code.
- **UI audit:** `tests/test_ui_audit.mjs` must pass for every screen. Add each new screen or panel to its list. Do not add a finding to `tests/ui_audit_known.json` to make the test pass; that file is only for findings that wait for an owner decision, with a reason.
- **Look at the screen:** Before you report a UI change as done, look at it in a real browser on desktop and phone sizes.
- **Mutation tests for safety code:** After a change to safety code (wiring checks, safety rules, build guide, board data, code checker), run `npm run mutation:js` and `mutmut run`. Add tests until no logic error survives. A changed message text that survives is acceptable only if no test can see it.
- **Plain English in fixed texts:** Every new fixed text that a user reads (glossary starter terms, build guide tips, rule warnings, panel texts) must pass the STE check (`app/ste_lint.py`). `tests/test_ste_lint.py` checks them. To change a starter glossary text, add the old text to `GLOSSARY_CORRECTIONS`, so existing installations update too. Passing the check is not enough: also follow the [description rules](docs/DESIGN.md#plain-approved-22-december-2026). The owner found texts that passed it hard to understand.
- **Run all tests:** Run `tests/run_all.sh`. It must pass. If coverage went up, run `tests/run_all.sh --raise-min`. Never lower `tests/coverage_min.json`.
