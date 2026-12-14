# Pinbin

## Where to resume

**2026-12-14 · Design review.** We are building Pinbin from the ground up on `main`. Folio is approved. The owner liked the inventory, full-page part view, projects, wiring, build guide, and shopping proposals. The Library is still in review. These are interactive demos. No production implementation or deployment of the redesign is approved.

**Design feedback applies across Pinbin.** The Library demo prompted the feedback. The owner questioned how we judge design quality throughout the app. Review every proposal for consistent controls, clear hierarchy, intuitive actions, efficient use of space, and unnecessary visual noise. This includes earlier proposals the owner liked.

**Library review.** The owner said the navigation felt better and described the revised hierarchy as “much, much better” compared with the previous proposal. The hierarchy remains unapproved.

**When asked to continue**, revise the Library list, concept page, and tool page together. Start with the latest [desktop](docs/design/demos/library-hierarchy/Pinbin.html) and [phone](docs/design/demos/library-hierarchy/Mobile.html) demos. Reassess the hierarchy across all three screens, including these open issues.

- Keep search open on desktop. On phones, put a search icon on the title row. Tap to expand and focus the field for typing.
- Use the same red active indicator for main navigation and section tabs. Keep Filter secondary to Concepts and Tools. Make sorting directly accessible without opening Filter.
- Remove dividers where alignment, spacing, or type already shows the groups. Check all three screens together.

The 34 [archived demos](docs/design/demos/) opened in Chromium. They use snapshots and sample data. The Library demo includes saved readings from one button. It does not read live data. The prototypes can illustrate older decisions. Follow the current decisions here.

## How to work with the owner

- Record what improved, what concerns remain, and what the owner explicitly approved. A favorable comparison with an earlier proposal does not establish approval.
- This file is the single source of project context. At each milestone, update the resume point, decisions, checks, limits, and next step here. Separate proposals, approvals, implementation, and deployment. Replace stale instructions. Git keeps the history. Do not start a parallel handoff file or branch.
- Answer questions as questions. Only take actions the owner explicitly requests. Verify claims, explain the main trade-offs, and ask about gaps that would change the result. Do not ask the owner to repeat decisions recorded here.
- Show a small, realistic, interactive demo before implementation. Inspect it on desktop and phone, in both themes. Check touch, keyboard, navigation, and return to the previous task. Explain any simulated behavior. Wait for explicit approval. Iterate as requested until the owner changes this process.
- Approval of a design alone does not authorize implementation. Get explicit permission for implementation, commits, pushes, and deployment. Once authorized, work in manageable batches and commit at meaningful checkpoints.
- Automatic Docker builds are paused. Pushes to `main`, version tags, and pull requests to `main` run tests only. A manual run of the [Docker workflow](.github/workflows/docker.yml) builds and publishes an image after tests pass. Get explicit permission before starting one.

## Product vision

Pinbin is a personal electronics workshop for someone starting with no electronics experience. It connects the parts they own, the projects they build, and the knowledge they gain. Help the owner complete real tasks and understand what they are doing. Explain unfamiliar terms, physical actions, and risks in short, plain sentences. No quizzes, flashcards, or artificial assessments.

The owner's chosen agent handles conversation, reasoning, research, troubleshooting, and creative suggestions. Pinbin keeps records, sources, history, interactive views, and repeatable checks. The Model Context Protocol (MCP) connects agents to those capabilities. Keep ordinary actions available without an agent. Avoid duplicating an agent's chat or research workflow in the app.

Design the application around these goals. The old app sets no requirements for the rebuild. Reuse engineering where helpful, especially verification, MCP tools, safety checks, and drawing code. Protect the owner's workshop records. Kadran is one test case. Check the design with other projects, parts, and agents.

## Folio is approved

Keep the [wordmark](docs/design/wordmark.svg), off-white paper and graphite themes, high-contrast type, restrained red accents, precise lines, purpose-built icons, and detailed part models. Use Instrument Sans for display type, IBM Plex Sans for reading, and IBM Plex Mono for technical values and identifiers. Keep motion purposeful.

Inspect the [original Folio](docs/design/demos/folio/Pinbin.html), [revised icons](docs/design/demos/folio-icons/Pinbin.html), [Kadran study](docs/design/demos/kadran/Pinbin.html), [inspectors](docs/design/demos/inspectors/Pinbin.html), and [build step](docs/design/build-step.mjs). To open the build step, run `node docs/design/build-step.mjs > /tmp/pinbin-build.html` from the repository root and open the output in a browser. The older [prototype](docs/design/prototype.html) and [notes](docs/design/NOTES.md) are historical.

The owner is open to changes in structure, workflows, and layout. The production interface and individual concept layouts do not dictate the redesign. Avoid decorative dashboards, arbitrary statistics, excessive cards, and unused space. A large illustration is valuable when it supports inspection, learning, or assembly.

## Design principles for every Pinbin screen

- **Be consistent.** The same control, state, or action should look and behave the same throughout Pinbin. Exceptions should be extremely rare. Explain the specific user need and why the established pattern cannot meet it before proposing an exception.
- **Make consequences clear at a glance.** Before a tap or click, the user should be able to tell what is interactive and what will happen. This applies to opening a detail, changing a setting, saving data, and destructive actions. Check without hover.
- **Design the whole hierarchy.** Give the most important content and actions the most emphasis. Compare navigation, buttons, switches, fields, links, headings, supporting text, and results together. A secondary control must not overpower the main choice it supports.
- **Keep essentials visible and details easy to find.** Make good use of space at each screen size. Show current choices and provide clear access to details. Avoid nested controls for simple choices. Use a divider only where it clarifies a boundary that spacing and alignment leave unclear.
- **Make the workshop enjoyable to use.** Use Folio's physical details, models, and interaction feedback to make the task easier to understand and satisfying to perform. Keep the task central.

Apply these principles from the first proposal through implementation. Before implementing any screen, reassess the complete desktop and phone layouts, even if the owner liked an earlier demo. Compare the same interactions across workspaces, including active, expanded, and selected states.

- **Navigation.** The current direction has Inventory, Projects, Shopping, and Library. Inside Library, Concepts and Tools share a searchable list pattern. Open each destination on its own page. Provide a clear way back and preserve the list state. Use the same red active indicator on primary and secondary tabs.
- **Controls.** Use a right arrow for a destination, a chevron for expansion, and a plus for adding something. Distinguish external links and underline inline links. Give actions and inputs visible boundaries. Reserve graphite for primary buttons, grey for secondary buttons, and red for destructive buttons. Pair color with a label or shape.

## Decisions by workspace

| Area | Intended experience |
| --- | --- |
| [Inventory](docs/design/demos/inventory/Pinbin.html) | Browse, search, sort, and filter parts, tools, equipment, and consumables. Keep specifications, documentation, quantities, storage, and evidence. Distinguish total stock from available stock. A project link alone does not establish an allocation. |
| [Part details](docs/design/demos/component-page/Pinbin.html) | Use a full page shared by phone and desktop. The full page replaces the earlier popup. Restore filters and position on return. Prefer crafted models over product photos for browsing. Support rotation, zoom, and accurate flat views. Start with no selected pin. Selecting the same pin again clears it. Keep the model and pin controls in sync. |
| Photos and models | Saving photos never starts AI work. The owner chooses an agent and starts modeling through MCP. The website needs no direct AI connection. Compare original photos and markings against maker documentation when variants look alike. Appearance alone cannot verify electrical facts. |
| [Projects](docs/design/demos/projects/Pinbin.html) | Keep intent, requirements, constraints, parts and availability, wiring, assembly, firmware, configuration, checks, build progress, problems, and lessons together. Preserve context when moving to a part or explanation and back. |
| [Visual guidance](docs/design/demos/build-guide/Pinbin.html) | See the [wire map](docs/design/demos/wiring/Pinbin.html). Support accurate 2D and 3D views, individual pin and connection inspection, wire colors, and step-by-step guidance. Use one connection record for the diagram and instructions. Explain why each action matters. Distinguish rehearsal, planned connections, and the owner's actual work. |
| [Shopping](docs/design/demos/shopping-toast/Pinbin.html) | Track needs by project, offers, alternatives, sources, pack sizes, shipping, total cost, compatibility uncertainty, and purchase history. Let the owner edit quantities directly. An agent can research offers. Recording an order does not buy anything. Receiving a pack adds the actual number received once. |
| [Library](docs/design/demos/library-hierarchy/Pinbin.html) | List concepts only. Lead with the explanation. Put observations and project examples under “In your workshop”. Keep related concepts and sources inside the concept. Optional examples should reuse supported interactions driven by validated data. Show unknown readings explicitly. |
| Tools | Keep tools inside Library. Reuse the same tool from relevant concepts and parts. The resistor reader proposal supports four, five, and six bands and reverse lookup. The LED calculator, resistor combinations, and breadboard explorer are previews only. |

Use the labels on the physical part. Show the viewing side, next action, purpose, expected result, and a way to stop or report a difference. Keep each warning with the affected part or wire. Never show exact placement for an unknown contact map.

For interactive Library examples, agents can supply structured records through MCP. Pinbin should validate the data and use reusable controls. Keep the sample, method, and source visible. Never invent measurements or run agent-supplied scripts. The link from saved observations to concepts is still planned.

## Photos and models

The workflow is agreed. The demo only previews local photos. The storage and MCP work is still planned.

1. Look for an existing model of the same version. Guide the owner one angle at a time for the specific part. Use a loose, unpowered part. Never ask a beginner to dismantle a device. For a board, show the full front and back with a consistent orientation, relevant sides, an angled view of hidden features, and close-ups of markings.
2. Allow partial sets. Store originals by part, physical copy, view, orientation, and measurement source with units. Keep them separate from the main image and pin diagram. Uploads alone never send photos to an AI provider.
3. On the owner's request, give their chosen agent access through MCP to the selected photos, record, model instructions, revisions, and open questions. An agent needs image support. Its provider may process the photos and charge for the work. The owner can change agents.
4. Ask for missing angles or scale measurements. Compare the original markings, connectors, and layout with maker documents to distinguish clones. Keep uncertain matches separate. Use a measurement or maker drawing for dimensions. Record hidden details as unknown.
5. The agent submits a draft with sources and assumptions. Validate the format, units, references, and contact identifiers. Render only supported views from one shared model. Let the owner compare the draft with the photos and part, request changes, or accept its appearance. Keep the last accepted version, evidence, and revision history.
6. Visual approval can never verify electrical behavior or clear a safety warning. Test similar variants, rejection and rollback, offline uploads, and continuation by a different authorized agent. Data format, access rules, and MCP tool names remain open.

## Consequences and recovery

- Temporary choices such as a filter, view, or pin selection need no prompt or notification.
- Save routine, reversible edits directly. Group consecutive quantity changes into one edit. Give the owner Undo. If a change would affect another record or invalidate checks, explain that effect and ask for confirmation before saving.
- Confirm consequential actions such as recording a purchase or receiving stock. Show what changes, the affected records, and whether the action can be undone. Name the action on the confirmation button. Explain permanent loss, external effects, and safety consequences explicitly.
- Use a five-second notification. Green indicates success, blue indicates a restored state, and amber indicates a warning. Include text and an icon. Allow swiping in any direction or right-clicking to dismiss. Tapping the message does nothing. Undo is the only tap target. Omit the close button. Keep important revision history beyond the notification.
- Apply the same consequence rules to agent actions. Server enforcement and approval through MCP remain planned. Never treat a confirmation as evidence that a circuit is safe.

## Trust and safety

Separate documented facts, agent assumptions, owner observations, and physical test results. Keep the source, part version, sample, and test conditions with a claim. Preserve conflicting results. Make uncertainty visible. Apply general checks wherever possible. An unchecked condition cannot establish build readiness.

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
