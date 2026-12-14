# Pinbin

## Where to resume

**2026-12-14 · MCP-first workflow and read-only Inventory, Part Page and Settings approved. Projects list and project page approved. Wiring and Build Guide are next.** We are building Pinbin from the ground up on `main`. Ignore the old/live Pinbin app's structure, backend, and frontend as design references; work strictly from the product vision, [docs/DESIGN.md](docs/DESIGN.md), and Folio identity while keeping MCP and verification/safety checks.

- **Previously approved references:** Folio identity & plain `Pinbin` logo, [Folio UI Kit](docs/design/demos/folio-kit/Pinbin.html) ([phone](docs/design/demos/folio-kit/Mobile.html)), and [Inventory + Part Page + Settings](docs/design/demos/inventory-folio/Pinbin.html) ([phone](docs/design/demos/inventory-folio/Mobile.html)). Verified in Chromium at 320–1280px (Paper & Graphite) + `Mobile.html` frame-containment checks; not yet tested on a physical phone.
- **Unapproved (rework under Folio UI Kit):** Wiring and Build Guide within Projects, Shopping, and Library & Tools.
- **Approved for the rebuild:** [Read-only Inventory, Part Page and Settings](docs/design/demos/inventory-mcp/Pinbin.html) ([phone](docs/design/demos/inventory-mcp/Mobile.html)). Keep the approved originals for comparison. Their workshop editing controls are superseded. The approval covers the design only.
- **Approved for the rebuild:** [Projects list and project page](docs/design/demos/projects-folio/Pinbin.html) ([phone](docs/design/demos/projects-folio/Mobile.html)). Includes Overview, Parts, Checks, Notes, the optional Model tab and the trip to a part and back. The list shows two key parts or a finished-product model. Next step stays in Overview. The 2D and 3D models are samples.
- **Next review:** Rework Wiring and Build Guide together under the approved Projects design. Both remain unapproved. Keep the approved demos intact. Design approval does not authorize implementation, commits, pushes or deployment.

**Before any UI or design work, read [docs/DESIGN.md](docs/DESIGN.md)** for the approved Folio UI Kit rules, design principles (including *No unnecessary descriptions*), required design review process, workspace decisions, photo/model workflow, and consequence/recovery rules.

## How to work with the owner

- Record what improved, what concerns remain, and what the owner explicitly approved. A favorable comparison with an earlier proposal does not establish approval.
- Keep `AGENTS.md` (status, rules, safety, testing) and `docs/DESIGN.md` (design system & workspace specs) updated at each milestone. Separate proposals, approvals, implementation, and deployment. Replace stale instructions. Git keeps the history. Do not start a parallel handoff file or branch.
- The owner sets product goals, constraints, and approvals. Act as the senior engineer, architect, and designer. Recommend how to achieve the goal and explain the trade-offs. Identify flawed ideas directly and give a better alternative. Apply the same standard to your own work. Do not reverse a judgment because of criticism or agree to please the owner. Recheck the evidence and explain any change of position.
- The owner often thinks aloud. Separate questions, examples, observations, preferences, decisions, and explicit instructions. Answer questions as questions. Preserve the stated extent of a change. Check whether a principle applies elsewhere without treating an example as permission to edit other screens. Neither praise nor frustration grants approval.
- Read recorded decisions first. If a gap would change the structure, scope, or result, ask as many focused questions as needed and wait. Include your recommendation and its cost or limitation. Do not ask the owner to supply the technical design, repeat settled requirements, or perform routine quality control. Act only within explicit authorization. Respect time and token costs.
- Show a small, realistic, interactive demo before implementation. Inspect it on desktop and phone, in both themes. Check touch, keyboard, navigation, and return to the previous task. Explain any omitted prototype pieces in chat (not inside the UI). Wait for explicit approval.
- Approval of a design alone does not authorize implementation. Get explicit permission for implementation, commits, pushes, and deployment. Once authorized, work in manageable batches and commit at meaningful checkpoints.
- Automatic Docker builds are paused. Pushes to `main`, version tags, and pull requests to `main` run tests only. A manual run of the [Docker workflow](.github/workflows/docker.yml) builds and publishes an image after tests pass. Get explicit permission before starting one.

## Product vision

Pinbin is a personal electronics workshop for someone starting with no electronics experience. It connects the parts they own, the projects they build, and the knowledge they gain. Help the owner complete real tasks and understand what they are doing. Explain unfamiliar terms, physical actions, and risks in short, plain sentences. No quizzes, flashcards, or artificial assessments.

The owner decides. Their chosen AI agent makes all workshop changes through the Model Context Protocol (MCP). Pinbin stores, checks and displays records. The app stays useful without an agent for inspection, navigation, learning and local display preferences. Workshop changes wait for an agent. Do not add a second editing workflow or a chat interface.

Design MCP operations before implementing each workspace. Require a message and a stable reference for each change. Preserve earlier records when reverting. Protect against accidental deletion, duplicate submissions and conflicting edits. Test with different agents. See [the approved workflow](docs/DESIGN.md#mcp-first-workflow-approved) for review, evidence, authorization and recovery requirements. These are rebuild decisions. They do not establish that the current server implements them.

Design the application around these goals. The old app sets no requirements for the rebuild. Reuse engineering where helpful, especially verification, MCP tools, safety checks, and drawing code. Protect the owner's workshop records. Kadran is one test case. Check the design with other projects, parts, and agents.

## Trust, Target User & Hardware Safety

- **Verification:** Pinbin identifies affected records, marks prior checks stale and requires an agent review with evidence. The agent performs engineering analysis. Keep independent safeguards for critical, easily detected errors. Missing evidence, conflicts and failed safeguards must stay visible and block readiness. Owner authorization cannot clear a safety check.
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
- **Hold the MCP server to the same beginner-safety standard:** `app/mcp.py` instructions and verification reports must explicitly guide AI assistants to design safe, complete novice builds with STE explanations, grounding, pre-power checks, and out-of-scope safety warnings.

## Testing

- **Test everything you implement:** Each new or changed feature needs automatic tests in the same change: Python tests for server code, Node tests for pure JavaScript modules, and checks in `tests/test_ui_browser.mjs` for each new or changed screen part (on desktop and phone sizes).
- **Expected values come from sources:** Take expected electrical values from datasheets or official pages, never from the current output of the code.
- **UI audit:** `tests/test_ui_audit.mjs` must pass for every screen. Add each new screen or panel to its list. Do not add a finding to `tests/ui_audit_known.json` to make the test pass; that file is only for findings that wait for an owner decision, with a reason.
- **Look at the screen:** Before you report a UI change as done, look at it in a real browser on desktop and phone sizes.
- **Mutation tests for safety code:** After a change to safety code (wiring checks, safety rules, build guide, board data, code checker), run `npm run mutation:js` and `mutmut run`. Add tests until no logic error survives. A changed message text that survives is acceptable only if no test can see it.
- **Plain English in fixed texts:** Every new fixed text that a user reads (glossary starter terms, build guide tips, rule warnings, panel texts) must pass the STE check (`app/ste_lint.py`). `tests/test_ste_lint.py` checks them. To change a starter glossary text, add the old text to `GLOSSARY_CORRECTIONS`, so existing installations update too.
- **Run all tests:** Run `tests/run_all.sh`. It must pass. If coverage went up, run `tests/run_all.sh --raise-min`. Never lower `tests/coverage_min.json`.
