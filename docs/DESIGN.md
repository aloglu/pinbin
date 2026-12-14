# Pinbin Design System & Workspace Decisions

This is the single source of design truth for Pinbin's ground-up rebuild. Ignore the old/live app's structure, backend, and frontend as design references. Keep MCP and verification/safety checks.

## Folio identity (approved)

- **Temporary logo:** Plain `Pinbin` set in bold `Instrument Sans` (the header font) in Folio red (`var(--r)`), replacing the older [wordmark](design/wordmark.svg) until the owner designs a new logo.
- **Themes & typography:** Off-white **Paper** and dark **Graphite** themes, high-contrast type, restrained red accents, precise rules, purpose-built icons, and crafted orthographic 3D / Front / Back / true flat Side part models. Use `Instrument Sans` for display headings, `IBM Plex Sans` for reading, and `IBM Plex Mono` for technical values and identifiers. Keep motion purposeful and respect `prefers-reduced-motion`.
- **Avoid bloat:** No decorative dashboards, arbitrary statistics, excessive cards, or unused space. A large illustration is valuable when it supports inspection, learning, or assembly.

## Shared Folio UI Kit (approved)

Reference demos: [desktop](design/demos/folio-kit/Pinbin.html) and [phone](design/demos/folio-kit/Mobile.html).

- **Navigation & tabs:** Four primary workspaces (`Inventory`, `Projects`, `Shopping`, `Library`). Primary (`16px`) and secondary (`15px`) tabs share the same 4px red active bar, muted-inactive / ink-active hierarchy, full horizontal baseline on desktop and phone, and ARIA arrow-key navigation with roving `tabindex`. Open each destination on its own page with a clear `← Back` restoring filters, scroll, and focus.
- **Header `Settings` utility:** The header utility button is **`Settings`** (opening a dedicated Settings page with `← Back`, Paper/Graphite theme switch, currency, measurement units, and MCP server status).
- **Search, Filter, Sort & anchored menus:** One anchored menu replaces every native `<select>` across Pinbin (Filter, Sort, Project selector, Band colours), clamping strictly to `#work` bounds, supporting cycling typeahead, keyboard navigation, and focus return. On desktop, Search expands (`flex: 1`, up to `460px`) beside Filter and Sort. On phone (`<= 680px`), Search fills the space beside Filter and Sort and hides them to expand the live input + close button in the same single row (`64px`, zero height jump).
- **Controls & cues (readable without hover):** Graphite for primary buttons, grey for secondary buttons, red for destructive buttons. Use `+` for adding, `→` for destinations, `⌄` for inline expansion, underlined inline definitions, and underlined external links with an external icon. Give actions and inputs visible boundaries (≥44px touch targets on phone; ≥16px input font size). Use high-contrast ink (`var(--i)`) for `:focus-visible` so focused neutral controls never read as destructive red.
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

| Area | Status & intended experience |
| --- | --- |
| [Inventory](design/demos/inventory-folio/Pinbin.html) | **Approved** ([phone](design/demos/inventory-folio/Mobile.html)). Browse, search, sort, and filter parts, tools, equipment, and consumables. Keep main list/grid cards clean (no provenance badges—only model, name, subtitle/bin, `free · owned`, `→`, and `Model draft ready` when applicable); `+ Add part` primary button; live scoped Filter counts; Grid/List switch. A project link alone does not establish an allocation. |
| [Part details](design/demos/inventory-folio/Pinbin.html) | **Approved** ([phone](design/demos/inventory-folio/Mobile.html)). Full page shared by phone and desktop, restoring filters, scroll, and focus on return. Crafted 3D, Front, Back, and true flat Side models (zoom preserved across views). Start with no selected pin; selecting again clears it; mirror physical pin edges (e.g., XIAO Left/Right) with graphite selection + red model callout. Always-visible `Warning · Before use` banner; provenance inside Details; direct stock stepper with grouped Undo and confirmation when reducing below in-use stock; guided Photos & Model draft review. |
| Settings | **Approved** (in [folio-kit](design/demos/folio-kit/Pinbin.html) & [inventory-folio](design/demos/inventory-folio/Pinbin.html)). Header `Settings` button opens a dedicated Settings page with `← Back`, Paper/Graphite theme switch, currency, measurement units, and MCP server status. |
| [Projects](design/demos/projects/Pinbin.html) | **Unapproved — rework next.** Keep intent, requirements, constraints, parts and availability, wiring, assembly, firmware, configuration, checks, build progress, problems, and lessons together. Preserve context when moving to a part or explanation and back. |
| [Visual guidance](design/demos/build-guide/Pinbin.html) | **Unapproved — rework with Projects.** See [wire map](design/demos/wiring/Pinbin.html) and [build step](design/build-step.mjs). Support accurate 2D and 3D views, individual pin and connection inspection, wire colors, and step-by-step guidance. Use one connection record for the diagram and instructions. Explain why each action matters. Distinguish rehearsal, planned connections, and actual work. Use physical labels, viewing side, orientation, next action, purpose, expected result, and a way to stop or report a difference. Never show exact placement for an unknown contact map. |
| [Shopping](design/demos/shopping-toast/Pinbin.html) | **Unapproved — rework.** Track needs by project, offers, alternatives, sources, pack sizes, shipping, total cost, compatibility uncertainty, and purchase history. Direct editable quantities. An agent can research offers. Recording an order does not buy anything. Receiving a pack adds the actual number received once. |
| [Library](design/demos/library-hierarchy/Pinbin.html) | **Unapproved — rework.** List concepts only. Lead with the explanation. Put observations and project examples under "In your workshop". Keep related concepts and sources inside the concept. Optional examples reuse supported controls driven by validated MCP records; show unknown readings explicitly; never invent measurements or run agent-supplied scripts. |
| Tools | **Unapproved — rework with Library.** Keep tools inside Library and reuse them from relevant concepts and parts. Resistor colour reader supports 4/5/6 bands and reverse lookup; LED calculator, resistor combinations, and breadboard explorer are previews. |

Historical visual references for Folio models and icons: [original Folio](design/demos/folio/Pinbin.html), [revised icons](design/demos/folio-icons/Pinbin.html), [Kadran study](design/demos/kadran/Pinbin.html), [inspectors](design/demos/inspectors/Pinbin.html). Earlier [prototype](design/prototype.html) and [notes](design/NOTES.md) are historical.

## Photos and models workflow

Agreed workflow (demo previews local photos only; storage and MCP contract remain planned):

1. Look for an existing model of the same version. Guide the owner one angle at a time for a loose, unpowered part (never dismantle a device): full front and back with consistent orientation, side height, angled view of hidden features, and close-ups of markings.
2. Allow partial sets. Store originals by part, physical copy, view, orientation, and measurement source with units—separate from the main model. Uploads alone never send photos to an AI provider.
3. On the owner's request, give their chosen agent access through MCP to selected photos, record, model instructions, revisions, and open questions.
4. Ask for missing angles or scale measurements. Compare original markings, connectors, and layout with maker documents to distinguish clones. Keep uncertain matches separate; record hidden details as unknown.
5. The agent submits a validated draft with sources and assumptions that renders all supported views (3D / Front / Back / Side) from one shared model. Let the owner compare the draft against photos, request changes, accept its appearance, or roll back.
6. Visual approval can never verify electrical behavior or clear a safety warning.

## Consequences and recovery

- Temporary choices (filter, view, pin selection) need no prompt or notification.
- Save routine, reversible edits directly. Group consecutive quantity changes into one edit with Undo. If a change affects another record or invalidates checks (e.g., reducing owned stock below in-use stock), explain the effect and ask for confirmation before saving.
- Confirm consequential actions (recording a purchase, receiving stock, permanent deletion, accepting a model draft). Show what changes, affected records, and whether it can be undone. Name the action on the confirmation button.
- Use a five-second notification: green = success, blue = restored, amber = warning. Include text and an icon. Keep the same minimum height (`68px`) with or without Undo, and pause the timer on hover or focus. Allow swiping in any direction or right-clicking to dismiss. Tapping the message does nothing; Undo is the only tap target. Omit the close button.
- Apply the same consequence rules to agent actions through MCP. Never treat a confirmation as evidence that a circuit is safe.
