# Pinbin progress

**Last update: 2026-12-14.** The redesign is in design review. The owner agreed to the [photo and modeling workflow](docs/modeling.md). Production implementation has no approval yet.

Read the [product vision](docs/vision.md) and [project rules](AGENTS.md). For existing capabilities, see the [README](README.md) and [MCP guide](docs/mcp.md). The [initial audit](docs/vision-audit.md) records an earlier baseline.

## Where to resume

Read the [redesign brief](docs/design/README.md). The latest Library proposal is available for [desktop](docs/design/demos/library-hierarchy/Pinbin.html) and [phone](docs/design/demos/library-hierarchy/Mobile.html). When asked to continue the design, revise the Library list, concept page, and tool page together. Show a small interactive proposal for review.

The owner liked the improved hierarchy but identified problems with space, emphasis, and consistency. Read the [design principles](AGENTS.md#design-principles-for-every-pinbin-screen) before the next proposal. The latest demo still has the issues below. No production implementation has approval.

## Feedback for the next design review

- Keep desktop search expanded. On phones, put a magnifying glass on the title row. A tap should expand and focus the search field so the user can type immediately.
- Use the same red active indicator for the main navigation and section tabs. Keep Filter visually secondary to Concepts and Tools. Make sorting accessible without opening a dropdown inside Filter.
- Review every divider across the three screens. Remove lines that repeat a grouping already clear from spacing, alignment, or type.

## What the owner has reviewed

- **Approved identity.** Keep Folio. Do not start a new visual identity review.
- **Positive feedback.** The owner liked the inventory, full-page part view, projects, wiring, build guide, and shopping direction. Use the full-page part view in place of the earlier popup. Keep manual quantity changes available.
- **Agreed behavior.** Follow the photo and modeling plan, the confirmation and Undo policy, and the three button colors below. Apply these decisions across the app.
- **Library still in review.** Keep the concept explanation prominent. Keep tools inside Library. The owner preferred the revised navigation and hierarchy. The remaining issues are listed above.
- **Permission.** These decisions guide future proposals. Production implementation still requires explicit permission.

## Library decisions

- List concepts only. Put project discoveries under “In your workshop” and references under “Sources” inside each concept. Link related concepts.
- Interactive examples are optional. The agreed direction is for agents to supply structured records through MCP. Pinbin would validate the records and display them with reusable controls. Keep the specific sample and source visible. Never infer missing measurements or run agent-supplied scripts.

## Button colors

Use graphite for primary actions, grey for secondary actions, and red for destructive actions. A destructive action stays red even when it is the main action in a confirmation dialog. Use clear button labels. Reserve additional colors for notifications and status indicators.

## Confirmation and Undo policy

- Temporary interactions such as filtering and pin selection need no prompt or toast.
- Save routine, reversible edits directly. Give the user a notification with Undo. Group consecutive quantity changes into one undoable change.
- Ask for confirmation when an action changes related records, invalidates checks, or records a physical event. Show what will change. Name the action on the button. Offer Undo where possible.
- Explain irreversible, external, and safety consequences before requesting explicit confirmation. Acknowledgment cannot replace verification. Preserve important revisions beyond the notification lifetime.
- Apply the same rules to MCP actions. The user can approve through the agent or Pinbin. Server enforcement is planned.
- The owner requested a five-second toast with colors for different outcomes. Swipe in any direction or right-click to dismiss it. A normal click on the message does nothing. Keep Undo separate from dismissal and omit the close button.

The intended order is inventory and navigation, component inspection, projects, shopping and library, then specialized interactions. Preserve the verification engine, safety checks, saved data, and MCP capabilities. Use multiple projects to test the design.

## What exists

| Area | State | Evidence and limits |
| --- | --- | --- |
| Existing app | In repository | At revision `c153107`, [photo upload](app/main.py) accepts a main image and a pin diagram. [MCP](app/mcp.py) can attach images by URL. Replacing the pin diagram image clears its saved SVG drawing. Keep model photos separate. |
| Component drawings | In repository | The [catalog](app/static/js/components/catalog.js) and [scene code](app/static/js/components/scene.js) contain reusable work. Check these before choosing a model format. |
| Folio identity | Approved | Keep the [wordmark](docs/design/wordmark.svg), paper and graphite themes, type, precise rules, red accents, and crafted models. Do not reopen identity exploration. |
| Shell and inventory | Demo | Grid and list, search, categories, sorting, and theme switch. The latest demo connects Inventory, Projects, Shopping, and Library. |
| Library | Demo | Search five concepts. Each has a page with workshop context, related concepts, and sources. Continuity replays an offline copy of the owner's button readings. Automatic links from MCP records to concepts are still planned. |
| Library tools | Demo | Four-, five-, and six-band resistor reader in both directions. The LED calculator, resistor combinations, and breadboard explorer are previews only. |
| Shopping | Demo | Filter by project or stage. Compare prices with shipping and pack sizes. Record an order and receive it into demo inventory. Reload clears these changes. |
| Projects | Demo | Search and filter projects by stage. Open Overview, Parts, Checks, or Notes. Inspect modeled parts and return to the project. This is a read-only snapshot with selected checks. |
| Wiring | Demo | Select a wire on the map or in the list. Trace both ends, isolate a wire, change its color, zoom, and inspect parts. Colors reset on reload. Kadran only. The map shows connections, not physical placement or approval to apply power. |
| Build guide | Demo | Practice the order of work. Preview steps, turn the parts, check both wire ends, flag a difference, and resume. This version shares wire colors with its map and stores progress in the browser when available. It cannot authorize power. |
| Component page | Demo | Shared phone and desktop layout, rotation, zoom, supported flat views, details, and inventory. Returning restores the list position and filters. |
| Pin inspection | Demo | XIAO ESP32S3 and round display. Start with no selection. Selecting the same pin again clears it. Keep the model and pin controls in sync. |
| Missing model | Demo | Uno R3 clone. Four suggested views, optional markings, local file previews, examples, replacement, and review. Reload clears photos. No agent receives them. |
| Photo to model through MCP | Workflow agreed | Multi-view storage, agent instructions and retrieval, draft submission, validation, approval, and revision history remain planned. |

## Find the demos

Open these standalone HTML files in a browser from a checkout of this branch. Each is a snapshot with embedded data. Older examples can show superseded choices. The [font licenses](app/static/fonts/) apply to the embedded fonts.

| File in the demo archive | Use |
| --- | --- |
| [library-hierarchy/Pinbin.html](docs/design/demos/library-hierarchy/Pinbin.html), [library-hierarchy/Mobile.html](docs/design/demos/library-hierarchy/Mobile.html) | Latest demo and phone preview. Open Continuity, then return to the list and choose Tools and Resistor colour reader. |
| [library-navigation/Pinbin.html](docs/design/demos/library-navigation/Pinbin.html), [library-navigation/Mobile.html](docs/design/demos/library-navigation/Mobile.html) | Earlier navigation proposal. Opens on Tools. |
| [library-bands/Pinbin.html](docs/design/demos/library-bands/Pinbin.html), [library-bands/Mobile.html](docs/design/demos/library-bands/Mobile.html) | Earlier six-band reader demo. Each format keeps its own colours until reload. |
| [library-tools/Pinbin.html](docs/design/demos/library-tools/Pinbin.html), [library-tools/Mobile.html](docs/design/demos/library-tools/Mobile.html) | First Tools demo. Four-band reader only. |
| [library-handbook/Pinbin.html](docs/design/demos/library-handbook/Pinbin.html), [library-handbook/Mobile.html](docs/design/demos/library-handbook/Mobile.html) | Opens on Continuity with the explanation and wire drawing before the saved test. |
| [library-concepts/Pinbin.html](docs/design/demos/library-concepts/Pinbin.html), [library-concepts/Mobile.html](docs/design/demos/library-concepts/Mobile.html) | Earlier concept layout. Open Continuity and compare legs 1–4 with 1–2. Follow Related concepts to Switch. |
| [library/Pinbin.html](docs/design/demos/library/Pinbin.html), [library/Mobile.html](docs/design/demos/library/Mobile.html) | Earlier Library demo with separate source and discovery entries. Superseded. |
| [shopping-toast/Pinbin.html](docs/design/demos/shopping-toast/Pinbin.html), [shopping-toast/Mobile.html](docs/design/demos/shopping-toast/Mobile.html) | Shopping toast proposal. Change the push button quantity and save. Try Undo. The XIAO offer with an unclear board version shows a warning. |
| [shopping-review/Pinbin.html](docs/design/demos/shopping-review/Pinbin.html), [shopping-review/Mobile.html](docs/design/demos/shopping-review/Mobile.html) | Earlier confirmation and Undo proposal. Superseded by the toast demo. |
| [shopping/Pinbin.html](docs/design/demos/shopping/Pinbin.html), [shopping/Mobile.html](docs/design/demos/shopping/Mobile.html) | First Shopping demo. Try the XIAO for an uncertain offer or the push buttons for pack prices. |
| [build-guide/Pinbin.html](docs/design/demos/build-guide/Pinbin.html), [build-guide/Mobile.html](docs/design/demos/build-guide/Mobile.html) | Build guide and phone preview. Start with power off. Use Preview a wire to explore the signal view without advancing. |
| [wiring/Pinbin.html](docs/design/demos/wiring/Pinbin.html), [wiring/Mobile.html](docs/design/demos/wiring/Mobile.html) | Earlier wire map proposal. |
| [projects/Pinbin.html](docs/design/demos/projects/Pinbin.html) | Projects proposal. Select Kadran for a snapshot of a real project. Room monitor and Pocket dice are fictional examples. |
| [component-page/Pinbin.html](docs/design/demos/component-page/Pinbin.html) | Earlier inventory and part demo. Select the XIAO for pin inspection or the Uno clone for photos. |
| [projects/Mobile.html](docs/design/demos/projects/Mobile.html) | Phone preview of the Projects proposal. |
| [component-page/Mobile.html](docs/design/demos/component-page/Mobile.html) | Earlier phone preview. Opens on the XIAO. |
| [inventory/Pinbin.html](docs/design/demos/inventory/Pinbin.html), [inventory-inspector/Pinbin.html](docs/design/demos/inventory-inspector/Pinbin.html) | Earlier inventory and popup proposals. |
| [folio/Pinbin.html](docs/design/demos/folio/Pinbin.html), [folio-icons/Pinbin.html](docs/design/demos/folio-icons/Pinbin.html), [kadran/Pinbin.html](docs/design/demos/kadran/Pinbin.html), [inspectors/Pinbin.html](docs/design/demos/inspectors/Pinbin.html) | Visual references. Inspect these before proposing design changes. |

The [build step prototype](docs/design/build-step.mjs) is also a reference. The older prototype and notes in `docs/design/` predate Folio.

## Checkpoint log

These entries describe the state at each date, newest first. An older request for review can be closed by a later decision. Use the current summary above when resuming.

### 2026-12-14 — Redesign handoff

- The owner authorized a local commit and a push to the separate branch `docs/redesign-handoff`. No merge, production change, or deployment was authorized.
- Collected the brief, project rules, modeling plan, decision history, and 34 standalone demos. Repaired two damaged font references in the archived component page phone preview using its matching desktop fonts. The original files remain unchanged.
- Verified the local links in a clean copy. Opened all 34 HTML demos and the generated build step in Chromium. Checked for visible text, script errors, and font errors. This check did not exercise every interaction.
- The next design review still needs the Library changes listed above.

### 2026-12-14 — Design principles recorded

- Recorded the owner's standing design principles in AGENTS.md and the remaining hierarchy issues above. No demo, production code, or live records changed.

### 2026-12-14 — Library hierarchy proposal

- Revised the type sizes, spacing, links, actions, and editable fields in the offline demo. The proposal keeps the list and detail navigation. No new features or changes to other workspaces.
- Checked the layout, heading sizes, definition, button readings, search, filters, and all three resistor formats in Chromium at 320, 390, 728, and 1,200 pixels. No production code, live records, MCP behavior, or deployment changed.

### 2026-12-14 — Library navigation proposal

- Concepts and Tools use text tabs and searchable lists. Each tool opens on a separate page with a link back to Tools. The band selector sits with the resistor. Tool changes require a trip back to the list.
- Checked both themes and the navigation at 320, 390, 728, and 1,200 pixels in Chromium. Verified search and filter retention, tool previews, band selections, reverse lookup, and links to Inventory and Resistance.
- The resistor reader is functional. The other three tools are still previews. No production code, live records, MCP behavior, or deployment changed.

### 2026-12-14 — Resistor colour reader revision

- Added four-, five-, and six-band selection to the standalone demo. Selecting a band explains its purpose. Reverse lookup preserves tolerance and the temperature coefficient where applicable. The [DigiKey reference](https://www.digikey.com/en/resources/conversion-calculators/conversion-calculator-resistor-color-code) supplies the six supported temperature colours.
- Checked the three formats, temperature colours, tolerance range, reverse lookup, unsupported values, and Inventory and Library links in Chromium at 320, 390, 728, and 1,200 pixels. No production code, live records, MCP behavior, or deployment changed.

### 2026-12-14 — Library tools proposal

- Used the [Vishay chart](https://www.vishay.com/docs/49478/_dale_resistor_color_code_chart_vmn_ms0002_1612.pdf) and [DigiKey reader](https://www.digikey.com/en/resources/conversion-calculators/conversion-calculator-resistor-color-code). The inventory snapshot lists 220 Ω, 1 kΩ, and 10 kΩ together. It cannot confirm counts for individual values.
- Checked band changes, tolerance, reverse lookup, unsupported values, inventory links, and navigation in Chromium at 320, 390, 728, and 1,200 pixels. The demo has no live sync. No production code, MCP behavior, deployment, or live records changed.

### 2026-12-14 — Concept page layout proposal

- Moved the explanation below the heading. Added an illustration of an intact and broken wire, a section about the meter beep, and the [Fluke manual](https://assets.fluke.com/manuals/187_189_umeng0200.pdf#page=44). Kept the Library index unchanged.
- Checked the layout at 320, 390, 728, and 1,200 pixels in Chromium. Tested the inline definition, saved button readings, and navigation. This is a local design proposal. No production code, live records, or deployment changed.

### 2026-12-14 — Revised Library proposal

- Read Kadran's saved button test through MCP. The demo builds leg pairs from the contact list and looks up the recorded result for each pair and state. The model and the link to Continuity are specific to this example.
- In Chromium at 320, 390, 728, and 1,200 pixels, checked all five concept pages, filters, source placement, related links, Inventory and Projects, and all 12 readings. Removing a reading from the local test copy showed “Unknown”.
- No production code, MCP behavior, or live records changed. No tools added.

### 2026-12-14 — Library proposal

- Read the glossary and the Kadran button test through MCP. The demo uses a small selection of the 109 terms. It keeps general explanations separate from the owner's readings on one button. It links to [Fluke](https://www.fluke.com/en-gb/learn/blog/digital-multimeters/how-to-perform-automotive-continuity-checks-with-a-multimeter) and [Omron](https://components.omron.com/us-en/sites/components.omron.com.us/files/ds_related_pdf/A293-E1.pdf#page=3).
- Checked search, sorting, filters, inline definitions, all 12 readings, links to Inventory and Projects, and return links in Chromium at 320, 390, 728, and 1,200 pixels. These are saved readings. No new physical test was done.
- No production code, live records, or deployment changed. Workshop tools remain a discussion for after review.

### 2026-12-14 — Button colors agreed

- The owner chose the three-color button system. The Shopping toast keeps its separate colors for outcomes. This was a design decision only. No demo or production code changed.

### 2026-12-14 — Confirmation policy agreed and toast proposed

- The standalone Shopping demo saves quantity changes directly. Recording an order or receiving parts still needs confirmation. The toast uses green for success, blue for Undo, and amber for warnings. Each has text and an icon.
- Checked the four swipe directions, right-click, left-click, grouped Undo, and order and receipt prompts with simulated input in Chromium at 320, 390, 728, and 1,200 pixels. Checked the five-second timeout at 390 pixels. No physical phone test.
- This is a local proposal. No production code, MCP behavior, live data, or deployment changed.

### 2026-12-14 — Shopping interactions

- The proposal previews pack counts and costs while editing. It asks for confirmation on save, order, and receipt. The notification stays until dismissed or replaced. Undo restores the previous state in the demo only.
- Checked typing, plus and minus, invalid input, pack totals, cancel, confirmation, and Undo in Chromium at 320, 390, 728, and 1,200 pixels. Checked stock restoration after navigation to Inventory.
- The confirmation policy is still under review. No production code, live records, or deployment changed.

### 2026-12-14 — Shopping proposal

- The owner liked the build guide. Shopping awaits review.
- The live shopping list and low stock list were empty. Used real inventory names and counts with sample requests, sellers, prices in Turkish lira, and orders. No seller research or purchases.
- Checked the layout, filters, unclear board version, pack totals, receipt, and return to inventory in Chromium at 320, 390, 728, and 1,200 pixels. Receiving five buttons changed the demo count from four to nine only once.
- No production code, live records, or deployment changed.

### 2026-12-13 — Build guide proposal

- Read the Kadran desk project through MCP. The pin positions and screen limits still need review. The examples show contact groups without claiming exact hole locations. Practice progress cannot confirm physical work.
- Checked the 13 practice steps in Chromium at 320, 390, 728, and 1,200 pixels. Verified preview, pause, rotation, wire colors, return from the map, reload at the fit check, and the final power block.
- The guide uses local browser storage only. It writes no project checks or hardware results. No production code, deployment, or live records changed.

### 2026-12-13 — Wiring proposal

- Read the saved USB desk plan and the owner's button test through MCP. The eight saved groups appear as nine wires because the screen and button share ground. The saved button contact 2 corresponds to physical leg 4 on the tested sample only.
- Used the Folio diagram and the part inspector. The screen power check remains open. The sample colors do not claim to match the physical build.
- Checked all nine paths in Chromium at 320, 390, 728, and 1,200 pixels. Tested map selection, zoom, pan, colors, isolation, and return from the inspector. No hardware test or live data change.
- The owner liked the wiring demo and requested the build guide. No production implementation or deployment.

### 2026-12-13 — Projects proposal

- Read Kadran through MCP. Kept the owner's past test results separate from the open power checks. Used the USB desk version only.
- Built a standalone proposal. Checked project search, stage filters, all four tabs, and the return from a part in Chromium at 320, 390, 728, and 1,200 pixels.
- The owner liked the proposal and asked to see wiring next. No production code, project records, or deployment changed.

### 2026-12-13 — Inventory and component proposals

- Reviewed the vision, approved references, and live inventory. Built standalone demos with a sample of 13 records in the latest version.
- Checked the layouts in Chromium at desktop and phone widths. Tested pin selection and clearing, view changes, photo previews, and return to the filtered inventory. These checks cover the demos. No physical hardware was tested.
- Recorded the owner’s decision that photo uploads never trigger AI work. The owner starts modeling with a chosen agent through MCP.
- No production code, live records, or deployment changed for these proposals.

## Keep this file useful

At each milestone, update the current state and add a dated entry. Include what changed, where it lives, what was tested, what remains uncertain, and the next decision. Record approval, implementation, and deployment separately. Link to evidence when available. Keep lasting design decisions in the [brief](docs/design/README.md) and photo and model decisions in the [modeling plan](docs/modeling.md).
