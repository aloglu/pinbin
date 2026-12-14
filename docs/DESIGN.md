# Pinbin Design System & Workspace Decisions

This is the single source of design truth for Pinbin's ground-up rebuild. Ignore the old/live app's structure, backend, and frontend as design references. Keep MCP and verification/safety checks.

## MCP-first workflow (approved)

The owner decides. The chosen agent uses the Model Context Protocol (MCP) to change workshop records. Pinbin stores records, enforces the review process and presents results. This is the target for the rebuild. The current server and earlier demos cover only part of it.

- Keep search, filters, sorting, model and pin inspection, diagrams, evidence, guide navigation, calculators, learning tools and local display preferences interactive. Browsing works without an agent. Record changes wait until an agent is available.
- Use the agent for all additions, edits, deletions, purchases, receipts, allocations, observations, test results, build progress, model decisions, shared settings and recovery. No manual editing fallback. Opening a guide step never records completion.
- Design the MCP operations before implementing each workspace. Give a new agent the relevant history, sources, open questions and current record versions without relying on chat history. Test the same tasks with different agents, including batch purchases, retries, conflicting changes and recovery.
- For repeat purchases, match the exact part version before reusing saved specifications and 2D and 3D models. Keep purchase records, quantities and tests of individual copies separate. Keep uncertain matches separate.

### How verification works

1. Pinbin identifies affected parts, connections, projects and checks when a change is proposed. Return those dependencies and the supporting records to the agent. When a change takes effect, mark affected earlier results **Needs rechecking**. Keep the old evidence.
2. The agent reviews compatibility, sources and safety. It submits findings, evidence and unresolved concerns for each affected check. Identify the source, version, physical copy and test conditions where relevant. Keep assumptions, owner reports and physical tests distinct.
3. Pinbin validates the submission against the current revision. Require coverage of all affected items before recording that a review took place. Keep independent safeguards for critical errors that can be detected reliably from structured data. Preserve existing safety checks. Leave open-ended engineering analysis to the agent.
4. **Pending** means evidence is missing. **Failed** records a violation or unsuccessful test. **Passed** requires supporting evidence for the specific check. **Needs rechecking** applies when the evidence may no longer apply. Preserve conflicting results and keep them unresolved. A completed review can still have open issues. Never infer build readiness from an agent assertion, an owner confirmation or a completed review.

This reduces manual entry and avoids duplicating complex engineering analysis. It requires dependable MCP tools and ongoing tests. A capable agent can still be wrong. Pinbin cannot inspect the physical build or guarantee safety.

## Folio identity (approved)

- **Temporary logo:** Plain `Pinbin` set in bold `Instrument Sans` (the header font) in Folio red (`var(--r)`), replacing the older [wordmark](design/wordmark.svg) until the owner designs a new logo.
- **Themes & typography:** Off-white **Paper** and dark **Graphite** themes, high-contrast type, restrained red accents, precise rules, purpose-built icons, and crafted orthographic 3D / Front / Back / true flat Side part models. Use `Instrument Sans` for display headings, `IBM Plex Sans` for reading, and `IBM Plex Mono` for technical values and identifiers. Keep motion purposeful and respect `prefers-reduced-motion`.
- **Avoid bloat:** No decorative dashboards, arbitrary statistics, excessive cards, or unused space. A large illustration is valuable when it supports inspection, learning, or assembly.

## Shared Folio UI Kit (approved)

Reference demos: [desktop](design/demos/folio-kit/Pinbin.html) and [phone](design/demos/folio-kit/Mobile.html).

- **Navigation & tabs:** Four primary workspaces (`Inventory`, `Projects`, `Shopping`, `Library`). Primary (`16px`) and secondary (`15px`) tabs share the same 4px red active bar, muted-inactive / ink-active hierarchy, full horizontal baseline on desktop and phone, and ARIA arrow-key navigation with roving `tabindex`. Open each destination on its own page with a clear `← Back` restoring filters, scroll, and focus.
- **Header `Settings` utility:** The header utility button is **`Settings`** (opening a dedicated Settings page with `← Back`, Paper/Graphite theme switch, currency, measurement units, and MCP server status).
- **Search, Filter, Sort & anchored menus:** One anchored menu replaces every native `<select>` across Pinbin (Filter, Sort, Project selector, Band colours), clamping strictly to `#work` bounds, supporting cycling typeahead, keyboard navigation, and focus return. On desktop, Search expands (`flex: 1`, up to `460px`) beside Filter and Sort. On phone (`<= 680px`), Search fills the space beside Filter and Sort and hides them to expand the live input + close button in the same single row (`64px`, zero height jump).
- **Controls & cues (readable without hover):** Graphite for primary buttons, grey for secondary buttons, red for destructive buttons. Use `→` for destinations, `⌄` for inline expansion, underlined inline definitions, and underlined external links with an external icon. Give actions and inputs visible boundaries (≥44px touch targets on phone; ≥16px input font size). Use high-contrast ink (`var(--i)`) for `:focus-visible` so focused neutral controls never read as destructive red.
- **Warnings & provenance:** Safety warnings pair a warning icon, `Warning` label, red accent, and soft tint (never colour alone). Non-interactive provenance cues (`Maker datasheet`, `Seller listing`, `Your test`, `AI draft`, `Unverified`) use a flat left accent and icon so they never look like buttons.
- **Mobile demo verification:** Every `Mobile.html` demo must constrain menus, toasts, and dialogs to `#work`'s `390px` frame when viewed inside a desktop browser, and automated Chromium checks must verify frame containment.

## Design principles for every Pinbin screen

- **Be consistent.** Compare appearance, behaviour, timing, position, and feedback across Pinbin. Controls that make the same promise must respond predictably. Different content can require a different appearance, such as colour samples in a menu. Keep the interaction the same. Allow a behavioural exception only as a last resort, and explain why.
- **Keep related actions together.** Place controls near what they change and keep the result easy to see. A menu opens next to its trigger; an inline expansion opens predictably underneath. Do not scatter related actions or hide them in another menu just to group them.
- **Preserve useful structure.** Judge each boundary in context. A subtle divider helps the eye follow a row. A critical warning must stand out from ordinary text and links without relying on colour alone.
- **Make consequences clear at a glance.** Before a tap or click, the user should be able to tell what is interactive and what will happen—for destinations, settings, saving data, and destructive actions. Check without hover.
- **Design the whole hierarchy.** Give the most important content and actions the most emphasis. A secondary control must not overpower the main choice it supports.
- **Keep essentials visible and details easy to find.** Make good use of space at each screen size. Avoid nested controls for simple choices. Use a divider only where it clarifies a boundary that spacing and alignment leave unclear.
- **No unnecessary descriptions.** Do not add explanatory helper text, UI narration ("Drag to turn", "Tap again to clear", "Routine edits save directly"), redundant captions under self-explanatory badges, or demo-only disclaimers. Demos should represent the real end UI; state any omitted prototype pieces in chat, not inside the screen. Keep text only when it is genuinely necessary for a novice to understand the electronics, physical action, or safety risk.
- **Make the workshop enjoyable to use.** Use Folio's physical details, models, and interaction feedback to make the task easier to understand and satisfying to perform. Keep the task central.

## Required design review before presenting work

Apply this process in every thread, including revisions to earlier designs. Automated tests cannot replace design judgment.

1. State the user's task. Inspect the rendered screens together on desktop and phone, in both themes. Follow the task from entry to return. Try touch and keyboard, including without hover. Check active, selected, expanded, empty, and error states where relevant.
2. Critique your own work against every question below. Inspect the complete composition before operating it. For each type of control, pick two examples (including one in another workspace when available), predict their response from visible cues, operate both in sequence, and compare where content opens, what moves, how selection or cancellation works, what persists, and where focus returns.
3. For a substantial proposal (new screen, changed workflow, or change to shared controls/hierarchy), ask a separate agent for an independent review. Give the reviewer the task, principles, and rendered work. Withhold your reasoning, self-review, and preferred outcome. Ask for a judgment of the whole composition, a direct comparison of equivalent interactions, and concrete weaknesses with their effects. If unavailable, state the gap and keep the proposal in draft.
4. Check the findings and fix clear flaws within the authorized scope before presenting. Recheck affected states and the whole journey. Get another independent review if changes substantially alter the design. Never leave routine quality checks to the owner.
5. Briefly report what both reviews covered, what changed, and what remains unverified. For a genuine trade-off, explain the options, costs, and recommendation. Review does not grant approval to implement or deploy.

| Check | Question |
| --- | --- |
| Consistency | Do equivalent controls make and keep the same promise about what happens, how, and where? |
| Hierarchy | Does the most important content or action stand out first? |
| Clarity | Can the user predict the effect of each action before taking it? |
| Discoverability | Can the user find the main functions without guessing? |
| Efficiency | Can the user complete the task without wasted space, steps, or lost context? |
| Visual noise | Does each line, label, colour, and control help the task? |
| Beginner experience | Can a first-time user understand the terms, next action, result, and risks? |
| Physical context | Can the user match each control to the correct part, side, and feature with the available evidence? |
| Accessibility | Can the user read, reach, and operate the controls in both themes, at each size, by touch and keyboard? |
| Enjoyment | Do the models and feedback make the task easier and more satisfying? |

## Decisions by workspace

The owner approved [read-only Inventory, Part Page and Settings](design/demos/inventory-mcp/Pinbin.html) ([phone](design/demos/inventory-mcp/Mobile.html)). Keep the [earlier demo](design/demos/inventory-folio/Pinbin.html) for comparison. The approved design keeps model inspection, shows project use without quantity controls and separates display choices from server status. It uses a sample photo illustration and sample server status. The currency and unit menus preview choices only. No live MCP connection or physical phone test yet. The MCP decision supersedes their workshop editing controls, including those copied into earlier demos. Keep the originals for comparison.

| Area | Status & intended experience |
| --- | --- |
| [Inventory](design/demos/inventory-mcp/Pinbin.html) | **Approved.** ([phone](design/demos/inventory-mcp/Mobile.html)). Browse, search, sort, and filter parts, tools, equipment, and consumables. Keep main list/grid cards clean (no provenance badges—only model, name, subtitle/bin, `free · owned`, `→`, and `Model draft ready` when applicable); no Add part button; live scoped Filter counts; Grid/List switch. A project link alone does not establish an allocation. |
| [Part details](design/demos/inventory-mcp/Pinbin.html) | **Approved.** ([phone](design/demos/inventory-mcp/Mobile.html)). Full page shared by phone and desktop, restoring filters, scroll, and focus on return. Crafted 3D, Front, Back, and true flat Side models (zoom preserved across views). Start with no selected pin; selecting again clears it; mirror physical pin edges (e.g., XIAO Left/Right) with graphite selection + red model callout. Always-visible `Warning · Before use` banner; provenance inside Details; read-only stock and project use. Compare saved photos and model drafts here. Send changes and approval through the agent. |
| Settings | **Approved.** (in [folio-kit](design/demos/folio-kit/Pinbin.html) & [read-only demo](design/demos/inventory-mcp/Pinbin.html)). Header `Settings` button opens a dedicated Settings page with `← Back`, Paper/Graphite theme switch, display currency and units. Show MCP server status separately. Only the agent changes shared workshop settings. |
| [Projects](design/demos/projects-folio/Pinbin.html) ([phone](design/demos/projects-folio/Mobile.html)) | **Approved for the list, project page and return from a part.** Show the project name, description and stage. Keep the next step in Overview only. Show two key parts from the project by default. When a finished-product model exists, show it in place of the pair and add a Model tab in project details. Keep Overview, Parts, Checks and Notes in both cases. Back restores the original row, tab, scroll position and list filters. The Parts tab separates assigned quantities from free stock and flags shortages. Unlinked requirements use outline drawings and show no stock count. Expand a check to see its method and evidence. Notes retain observations. Chromium checks covered both themes and simulated touch. Physical phone testing remains open. Projects now opens the approved read-only part view. Stock shows which projects use a part and which only link to it. Return from Settings to the same part tab. The combined demo uses sample records. It has no live MCP connection. Wiring and Build Guide require separate review. Agents create and update projects. Support goal, progress, constraints, next steps and program through MCP. Distinguish saved code from the version reported on the board. Keep intent, requirements, constraints, parts and availability, wiring, assembly, firmware, configuration, checks, build progress, problems, and lessons together. Preserve context when moving to a part or explanation and back. |
| [Wiring and Build Guide](design/demos/build-guide/Pinbin.html) | **Unapproved — next review.** See [wire map](design/demos/wiring/Pinbin.html) and [build step](design/build-step.mjs). Support accurate 2D and 3D views, individual pin and connection inspection, wire colors, and step-by-step guidance. Use one connection record for the diagram and instructions. Explain why each action matters. Distinguish rehearsal, planned connections, and actual work. Use physical labels, viewing side, orientation, next action, purpose, expected result, and a way to pause. Report differences through the agent. Never show exact placement for an unknown contact map. |
| [Shopping](design/demos/shopping-toast/Pinbin.html) | **Unapproved — rework.** Track needs by project, offers, alternatives, sources, pack sizes, shipping, total cost, compatibility uncertainty, and purchase history. Show quantities. The agent records changes. An agent can research offers. Recording an order does not buy anything. Receiving a pack adds the actual number received once. |
| [Library](design/demos/library-hierarchy/Pinbin.html) | **Unapproved — rework.** List concepts only. Lead with the explanation. Put observations and project examples under "In your workshop". Keep related concepts and sources inside the concept. Optional examples reuse supported controls driven by validated MCP records; show unknown readings explicitly; never invent measurements or run agent-supplied scripts. |
| Tools | **Unapproved — rework with Library.** Keep tools inside Library and reuse them from relevant concepts and parts. Resistor colour reader supports 4/5/6 bands and reverse lookup; LED calculator, resistor combinations, and breadboard explorer are previews. |

Historical visual references for Folio models and icons: [original Folio](design/demos/folio/Pinbin.html), [revised icons](design/demos/folio-icons/Pinbin.html), [Kadran study](design/demos/kadran/Pinbin.html), [inspectors](design/demos/inspectors/Pinbin.html). Earlier [prototype](design/prototype.html) and [notes](design/NOTES.md) are historical.

### Project models

The owner can ask their agent to create a 2D or 3D model of the finished product from photos the owner supplies. Store the model against the project version through MCP. Keep source images and uncertain details with the model. A visual match cannot verify assembly or electrical safety.

Use the same model in the list and details. A tap opens the project. A drag rotates a 3D preview without opening the project. Keep the list free of model controls. Offer rotation, flat views, zoom and reset for 3D in the Model tab. A 2D drawing stays flat. Without a model, omit the Model tab.

The demo uses a sample 3D clock for Kadran, a sample 2D drawing for Pocket dice and the sensor and display for Room monitor. These examples do not establish the appearance of the owner's hardware. Photo processing and MCP storage remain planned.

## Photos and models workflow

The agent guides photo collection. Storage and MCP operations remain planned.

1. Look for an existing model of the same version. Guide the owner one angle at a time for a loose, unpowered part (never dismantle a device): full front and back with consistent orientation, side height, angled view of hidden features, and close-ups of markings.
2. Allow partial sets. Store originals by part, physical copy, view, orientation, and measurement source with units—separate from the main model. Pinbin never forwards stored photos to an AI provider automatically.
3. On the owner's request, give their chosen agent access through MCP to selected photos, record, model instructions, revisions, and open questions.
4. Ask for missing angles or scale measurements. Compare original markings, connectors, and layout with maker documents to distinguish clones. Keep uncertain matches separate; record hidden details as unknown.
5. The agent submits a validated draft with sources and assumptions that renders all supported views (3D / Front / Back / Side) from one shared model. The owner compares photos and drafts in Pinbin. The owner asks the agent to request changes, accept an appearance or restore an earlier version.
6. Visual approval can never verify electrical behavior or clear a safety warning.

## Consequences and recovery

- Temporary choices (filter, view, pin selection) need no prompt or notification.
- The agent can make authorized routine edits directly. Before a consequential change, explain affected records, invalidated checks and recovery options. Obtain explicit owner authorization through the agent. Examples include purchases, receipts, deletion, model acceptance and reducing stock below the assigned quantity.
- Record every change with a stable ID, time, actor, short message and what changed. Allow agents to reference past versions and restore a revision as a new change. Preserve history. Recheck affected records on restore. Protect against accidental deletion.
- Detect stale writes from concurrent agents. Return the conflict for review instead of overwriting newer work. A retry must not duplicate changes, especially receipts. A batch must identify which items succeeded or still need attention.
- Workshop recovery goes through MCP. The owner can inspect history without making changes. No manual workshop confirmation dialogs or Undo buttons. Never treat confirmation as evidence of safety.
