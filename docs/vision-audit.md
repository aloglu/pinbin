# Pinbin against the product vision

Review date 2026-12-13. Code baseline `abf90f2`. This is a historical review. See the [current project direction](../AGENTS.md).

**Start with the handover between the agent and the workbench.** A new agent can find the parts and the saved plan. It cannot reliably tell which version ran on the bench or which checks still apply. More screens would make that gap harder to see.

This review covers the local source, automated tests, a temporary database, and read-only calls to the live MCP. It includes the owner's build observations. It does not establish which server revision is live, test real hardware, or measure how easily a beginner can use the interface.

## Where the current design helps

| Task | Keep | Question to resolve |
| --- | --- | --- |
| Find and buy parts | [Stock totals, offers and receipt into inventory](../app/db.py) connect planning to real items. | How many units remain available across active builds? See finding 4. |
| Check a plan | [Circuit checks](../app/circuit.py), [source checks](../app/source_check.py), and the [code checker](../app/project_code.py) can challenge a proposal. | Which result applies to this exact part, plan, and program? |
| Build | The [guide](../app/static/js/build-guide.js) enforces an order. The [breadboard planner](../app/static/js/breadboard.js) checks placement. The [export](../app/static/js/build-export.js) uses the guide. | Can the learner identify the same physical contact in every view? |
| Learn | [Start here](../app/static/js/views/start.js) links a first project to terms. The [Bench](../app/static/js/views/bench.js) and [simulator](../app/static/js/sim-engine.js) already let the owner try things. | Can an agent save a new exercise that uses these tools, then open it in a different project? The current MCP has glossary entries but no such exercise format. |

## Findings in priority order

### 1. An agent can miss warnings

The live `list_projects` response lacked `verification_report` on both projects. The [local MCP](../app/mcp.py) adds it through `_strip_project_image_paths`.
Running that local check on the returned desk plan gave zero errors, nine warnings, and an unverified result. Missing evidence included the total supply load.
A missing report must mean “check unavailable.” It cannot mean “passed.”

**First investigation.** Compare the running version, the server response, and the response delivered to the agent. Use one fixed example with a known blocker. Check that the project list, build guide, and export retain the blocker. Verify the cause before proposing a deployment. The difference alone cannot identify it.

### 2. A completed check can outlive the reason it passed

In a temporary database, a completed danger check stayed complete when I selected a second variant and then replaced the program.
Editing the check text cleared the tick. The project still accepted the status “completed” with that check open.
The [database](../app/db.py) saves checks per project. The [browser](../app/static/js/views/project-build.js) also keeps temporary confirmations and resets some when the plan changes.
The [build guide](../app/static/js/build-guide.js) separately blocks power for unresolved checks. The status experiment does not show a bypass of that protection.

**Proposed change.** Keep project status for organization. Make safety confirmations depend on the parts and choices they concern. Show why a result needs review. Keep unrelated work where the app can establish that it still applies. Resetting everything costs time and encourages people to tick boxes without reading.

### 3. Pin names can hide a physical mismatch

In the desk project, the map calls a button contact “2.” The notes explain that this means physical leg 4. The owner measured that physical legs 1 and 2 were already connected with the button released.
An agent that reads only the two contact labels can choose the wrong leg. A correct electrical diagram can still be hard to follow.

The [source checker](../app/source_check.py) looks for labels in text. It cannot confirm their physical order.
The [board view](../app/static/js/views/bench.js) correctly asks for a visual comparison. It lists the first three sources, which can differ from the pages recorded in `matches.pins`.

**Proposed change.** Show the matching source and the limits of the check. Separate a physical leg from the electrical contact it connects to. Require a viewing side and orientation for placement. Try this with two different parts. If the mapping is incomplete, show the gap instead of drawing a precise location.

### 4. Two active projects can count the same last part

I created one sensor in a temporary database. I added it to two projects and activated both. Each project reported one owned item and no shortage. The sensor's `in_use_project` field held only the second name.
The [stock calculation](../app/db.py) checks total demand within each project. An agent cannot use that result alone to promise that both builds can run together.

**Proposed change.** Show total owned, quantity committed, and quantity available. Distinguish shared tools from parts that stay in a build. Warn about competing uses before suggesting a purchase. Let the owner say that they plan to take one build apart first.

### 5. The saved plan can lag behind the real build

The live desk record still said “planning.” It contained a 44-line color test, eight unmarked connections, and six open checks.
The owner reported a working clock with network time. The [project record](../app/db.py) holds notes and a current program. A new agent cannot infer the version on the board from those fields.

| What happened | What a future agent should retain |
| --- | --- |
| Replacing a jumper restored the initial display test. | A successful intervention in that setup. |
| Later, the screen went blank during movement. The board answered a USB command. Reset restored the picture. | Observations and a recovery step. The cause remains open. |
| A stationary test with motion disabled ran without the fault. | Two conditions changed. This does not isolate either cause. |

**Proposed change.** Capture a short summary when a decision changes or a test teaches something useful. Include the goal, plan, program reference, observation, and unresolved question. Allow “version unknown.” Keep the test sketch available. Never mark safety checks complete from this summary. Avoid importing an entire chat.

## What to try before a redesign

Compare the existing flow with two rough alternatives. One starts with the physical part and highlights each action on it. The other starts with the next task and opens the diagram on demand. The first needs reliable geometry. The second risks hiding context. Neither requires a decision on navigation yet.

Use the same tasks on a phone and a desktop. Observe where the learner hesitates, needs an agent, or makes an unsafe choice.

1. Find a part, see why it might be unavailable, and choose whether to buy another.
2. Identify a contact from an underside view. Stop when the orientation is missing.
3. Explain an unresolved check without opening a long list of specifications.
4. Predict what a virtual meter will show, try another contact pair, and resume the same build step.
5. Give a fresh agent the project alone. Ask what ran, what failed, and what remains a guess.

Keep the existing tools until an alternative performs better on those tasks. Defer a general lesson editor, a new navigation scheme, and a mandatory build log.
