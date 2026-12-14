# Pinbin redesign brief

Start with [Where to resume](../../PROGRESS.md#where-to-resume). It records the current proposal, the owner's feedback, and what still needs approval. Read the [project rules](../../AGENTS.md) before acting. This brief contains the lasting decisions. Earlier demos show how the design evolved. If an old screen conflicts with a later decision, follow the decision.

## Approval process

1. Confirm the current request. A question calls for an answer. Feedback does not authorize implementation. Use the existing decisions without asking the owner to repeat them.
2. When asked for a design, inspect the Folio references and the latest demo. Make a small, realistic, interactive proposal. Keep it separate from production. Show the real interface on desktop and phone. A description or wireframe alone is insufficient.
3. Check what works, including touch use, the two themes, and returning to the previous task. Use sample data when necessary. Label sample records, incomplete interactions, and limits. State the main trade-off.
4. Wait for explicit feedback and approval. Iterate as requested. Continue this review process until the owner explicitly changes it. Approval of a design does not by itself authorize a production change.
5. Obtain explicit authority for implementation, commits, pushes, and deployment. Keep each permission separate. Authorization to preserve a handoff applies only to that handoff. Check the [publishing workflow](../../.github/workflows/docker.yml) before pushing. A push to main can publish a Docker image.
6. Once implementation is authorized, work in manageable batches. Follow the [testing rules](../../AGENTS.md#testing). Make meaningful checkpoints within the approved scope. Record proposals, accepted decisions, production changes, and deployments separately.

## Purpose

Pinbin is a personal electronics workshop for someone starting with no electronics experience. It connects the parts they own, the projects they build, and the knowledge they gain. Help the owner complete real tasks and understand what they are doing. Explain unfamiliar terms, physical actions, and risks in short, plain sentences. No quizzes, flashcards, or artificial assessments.

The owner's chosen agent handles conversation, reasoning, research, troubleshooting, and creative suggestions. Pinbin keeps records, sources, history, interactive views, and repeatable checks. The Model Context Protocol (MCP) connects agents to those capabilities. Keep ordinary actions available without an agent. Avoid duplicating an agent's chat or research workflow in the app.

Preserve the verification engine, safety protections, existing data, MCP capabilities, and useful drawing code. See the [product vision](../vision.md) and [MCP guide](../mcp.md). Kadran is one case for testing the design. Check general rules and workflows with other projects too.

## Folio is approved

Keep the [wordmark](wordmark.svg), off-white paper and graphite themes, high-contrast type, restrained red accents, precise lines, purpose-built icons, and detailed part models. Use Instrument Sans for display type, IBM Plex Sans for reading, and IBM Plex Mono for technical values and identifiers. Keep motion purposeful.

Inspect the [original Folio](demos/folio/Pinbin.html), [revised icons](demos/folio-icons/Pinbin.html), [Kadran study](demos/kadran/Pinbin.html), [inspectors](demos/inspectors/Pinbin.html), and [build step](build-step.mjs). To open the build step, run `node docs/design/build-step.mjs > /tmp/pinbin-build.html` from the repository root and open the output in a browser. The older [prototype](prototype.html) and [notes](NOTES.md) are historical.

The owner is open to changes in structure, workflows, and layout. The production interface and individual concept layouts do not dictate the redesign. Avoid decorative dashboards, arbitrary statistics, excessive cards, and unused space. A large illustration is valuable when it supports inspection, learning, or assembly.

## How the interface should work

Follow the [standing design principles](../../AGENTS.md#design-principles-for-every-pinbin-screen). Use the same visual treatment for the same action throughout the app. A deviation is extremely rare and needs a specific reason.

- **Hierarchy.** Page title, section heading, and subordinate heading must be distinct and in that order. Apply the same judgment to emphasis across text, controls, navigation, and results. A secondary control must not dominate its section. Keep essential information visible. Make details easy to find without hover.
- **Navigation.** The current direction has Inventory, Projects, Shopping, and Library. Inside Library, Concepts and Tools share a searchable list pattern. Open each destination on its own page. Provide a clear way back and preserve the list state. Use the same red active indicator on primary and secondary tabs.
- **Controls.** Use a right arrow for a destination, a chevron for expansion, and a plus for adding something. Distinguish external links and underline inline links. Give actions and inputs visible boundaries. Reserve graphite for primary buttons, grey for secondary buttons, and red for destructive buttons. Pair color with a label or shape.
- **Space.** Keep desktop search open. On phones, put a search icon on the title row. Expand and focus the field on tap. Keep filtering and sorting easy to reach without nested menus. Use spacing and alignment first. Keep a divider only when it clarifies a boundary.
- **Review status.** These are criteria for the next design. The archived hierarchy demo still shows the earlier search, filter, tab, and divider treatments. Check [current feedback](../../PROGRESS.md#feedback-for-the-next-design-review) before using any demo as a starting point.

## Decisions by workspace

| Area | Intended experience |
| --- | --- |
| Inventory | Browse, search, sort, and filter parts, tools, equipment, and consumables. Keep specifications, documentation, quantities, storage, and evidence. Distinguish total stock from available stock. A project link alone does not establish an allocation. |
| Part details | Use a full page shared by phone and desktop. Prefer crafted models over product photos for browsing. Support rotation, zoom, and accurate flat views. Start with no selected pin. Selecting the same pin again clears it. Keep the model and pin controls in sync. |
| Photos and models | Follow the [modeling plan](../modeling.md). Saving photos never starts AI work. The owner chooses an agent and starts modeling through MCP. The website needs no direct AI connection. Compare original photos and markings against maker documentation when variants look alike. Appearance alone cannot verify electrical facts. |
| Projects | Keep intent, requirements, constraints, parts and availability, wiring, assembly, firmware, configuration, checks, build progress, problems, and lessons together. Preserve context when moving to a part or explanation and back. |
| Visual guidance | Support accurate 2D and 3D views, individual pin and connection inspection, wire colors, and step-by-step guidance. Use one connection record for the diagram and instructions. Explain why each action matters. Distinguish rehearsal, planned connections, and the owner's actual work. |
| Shopping | Track needs by project, offers, alternatives, sources, pack sizes, shipping, total cost, compatibility uncertainty, and purchase history. Let the owner edit quantities directly. An agent can research offers. Recording an order does not buy anything. Receiving a pack adds the actual number received once. |
| Library | List concepts only. Lead with the explanation. Put observations and project examples under “In your workshop”. Keep related concepts and sources inside the concept. Optional examples should reuse supported interactions driven by validated data. Show unknown readings explicitly. |
| Tools | Keep tools inside Library. Reuse the same tool from relevant concepts and parts. The resistor reader proposal supports four, five, and six bands and reverse lookup. Other tool previews do not establish feature approval. |

## Consequences and recovery

- Temporary choices such as a filter, view, or pin selection need no prompt or notification.
- Save routine, reversible edits directly. Give the owner Undo. Group consecutive quantity changes. If a change would affect another record or invalidate checks, explain that effect and ask for confirmation before saving.
- Confirm consequential actions such as recording a purchase or receiving stock. Show what changes, the affected records, and whether the action can be undone. Name the action on the confirmation button. Explain permanent loss, external effects, and safety consequences explicitly.
- Use a five-second notification. Green indicates success, blue indicates a restored state, and amber indicates a warning. Include text and an icon. Allow swiping in any direction or right-clicking to dismiss. Tapping the message does nothing. Undo is the only tap target. Keep important revision history beyond the notification.
- Apply the same consequence rules to agent actions. Server enforcement and approval through MCP remain planned. Never treat a confirmation as evidence that a circuit is safe.

## Trust and safety

Separate documented facts, agent assumptions, owner observations, and physical test results. Keep the source, part version, sample, and test conditions with a claim. Preserve conflicting results. Make uncertainty visible. Apply general checks wherever possible. An unchecked condition cannot establish build readiness.

Follow the [hardware guidance](../../AGENTS.md#hardware-guidance-and-safety) in the app, exports, and MCP instructions. Begin with power disconnected. Ground connections come first, then signals, then unpowered supply rails, then checks. Connect power last. Explain hazards beyond the diagram. A saved diagram, practice step, or test on another sample cannot clear an open safety check.

## Keeping the handoff current

Update [PROGRESS.md](../../PROGRESS.md) at each milestone. Put the next decision and remaining issues first. Include links to the relevant files, what was tested, and any unverified details. Update this brief when a lasting decision changes. Keep detailed modeling decisions in [modeling.md](../modeling.md). Keep older entries as dated history.

The [demo index](../../PROGRESS.md#find-the-demos) links to standalone HTML snapshots. Open them from a checkout in a browser. They include selected sample data and saved observations. They do not read the live workshop. Some practice state uses browser storage. Consult live records through MCP when current evidence is needed.
