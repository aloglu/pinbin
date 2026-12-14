# Pinbin Project Rules

These rules apply specifically to the Pinbin project.

## Project handoff

Start with [Where to resume](PROGRESS.md#where-to-resume) and the [redesign brief](docs/design/README.md). Check the current approval status before acting. Answer questions as questions. Only take actions the owner explicitly requests. Verify claims and explain the main trade-offs. Wait for explicit design approval and separate permission to implement, commit, push, or deploy.

Update the brief when a lasting design decision changes. For part photos, models, or AI integration, also read the [modeling plan](docs/modeling.md). Keep the progress file current at each milestone. Record demos, approvals, and production changes separately.

## Design principles for every Pinbin screen

- **Be consistent.** The same control, state, or action should look and behave the same throughout Pinbin. Exceptions should be extremely rare. Explain the specific user need and why the established pattern cannot meet it before proposing an exception.
- **Make consequences clear at a glance.** Before a tap or click, the user should be able to tell what is interactive and what will happen. This applies to opening a detail, changing a setting, saving data, and destructive actions. Check without hover.
- **Design the whole hierarchy.** Give the most important content and actions the most emphasis. Compare navigation, buttons, switches, fields, links, headings, supporting text, and results together. A secondary control must not overpower the main choice it supports.
- **Keep essentials visible and details easy to find.** Make good use of space at each screen size. Show current choices and provide clear access to details. Avoid nested controls for simple choices. Use a divider only where it clarifies a boundary that spacing and alignment leave unclear.
- **Make the workshop enjoyable to use.** Use Folio's physical details, models, and interaction feedback to make the task easier to understand and satisfying to perform. Keep the task central.

Review complete desktop and phone layouts against these principles. Compare the same interactions across screens, including active, expanded, and selected states.

## Target User

- **Design for a complete electronics novice:** The user (including the owner of Pinbin) has no prior background in electronics, wiring, soldering, or hardware safety.
- **Never assume prior knowledge:** Explain every physical action, pin label, electrical concept, and safety risk in clear Simplified Technical English (STE) inside the UI, exported guides, and MCP instructions.

## Hardware Guidance and Safety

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
