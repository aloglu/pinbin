# Pinbin product vision and architecture

This document guides product decisions. It describes a direction. The roadmap is a proposal.
The [README](../README.md) describes the app you can use today.
Read the [initial audit](vision-audit.md) for gaps in the current app.

## The promise

A beginner can tell an AI agent what they want to make, then use Pinbin at the workbench to build it and understand it.
When they return months later, a different agent can pick up the work without the original chat.

A project should leave something useful behind. That might be a reliable part record, a tested combination, a lesson, or a warning about an unresolved fault.
A second project should take less research and teach the owner something new.

## One journey to design for

1. **Describe the goal.** “I want a clock for my desk. Use the parts I have.” The agent asks about constraints that change the design. Pinbin keeps the goal, the reasons for key choices, and what the owner wants to learn.
2. **Choose parts.** Pinbin shows what is available, where it is, and what another build uses. The agent compares alternatives and explains cost and uncertainty. The owner chooses.
3. **Review the plan.** Pinbin checks the proposed connections against the recorded parts. If a necessary limit is missing, show the affected part, why it matters, and how to resolve it. A saved plan can still have open questions.
4. **Build at the bench.** The owner sees one task, the actual part orientation, and both ends of the connection. They can ask “Why?” without losing their place. Keep instructions available without a live chat.
5. **Try it and learn.** The owner predicts a result, runs a guided check, and records what happened. If the result differs, preserve the observation. The agent can suggest causes and the next useful test.
6. **Return later.** A new agent can tell which plan was built, which program ran, what worked, and what remains uncertain. A desk test tells it nothing about whether a proposed battery version is safe.

The clock is an example. Use the same approach for an unfamiliar part or a completely different project.

## Who does what

| Task | Agent | Pinbin | Owner |
| --- | --- | --- | --- |
| Plan | Ask questions, research sources, propose designs and code | Supply relevant records, check proposals, show trade-offs | Set goals and choose a plan |
| Buy | Find suitable parts and offers | Track stock, allocations, quantities, prices and currencies | Decide what to buy and confirm receipt |
| Build | Explain choices and adapt instructions | Show connections, enforce build order, flag missing evidence | Identify physical parts, make connections and report results |
| Learn | Compose examples and suggest experiments | Run supported interactions and calculations, save reusable lessons | Predict, experiment and ask questions |
| Diagnose | Form hypotheses and propose tests | Retrieve comparable cases and keep conflicting results visible | Report symptoms and confirm what changed |

Keep open-ended research and conversation in the agent. Avoid a second chat interface, a form for every agent field, and a manual diary after each step.
Keep ordinary tasks such as finding a part, correcting a record, and resuming a guide available directly.

## What the owner sees

Design around moments of use. Finding a resistor in a drawer, comparing offers, and holding two probes require different views.
Inventory, shopping, projects, and a learning library are useful areas of work. They do not prescribe four tabs.

- Show the next action, its purpose, and what success looks like. Give a clear way to stop or report a difference.
- Keep the affected wire, part, and warning together. Show essential risks immediately. Put detailed evidence and calculations one step away.
- Use the labels the owner can see on the real part. Show the viewing side and orientation. If the mapping is unknown, ask for identification before showing a precise placement.
- Let a learner explore a concept and return to the same step. An experienced owner can skip the explanation.
- Keep the guide usable on a phone beside the build. Support touch and keyboard use. Pair color with text or shape.

**Folio is the approved visual identity.** Follow the [redesign brief](design/README.md) and [current decisions](../PROGRESS.md). Layout, navigation, and workflows remain open for design review. The [earlier prototype notes](design/NOTES.md) are historical.
Keep what helps in a real task. Compare alternatives with the same beginner tasks on phone and desktop before choosing a direction.
Avoid a full rewrite just to change the presentation. Preserve owner data, accessible workflows, and safety protections across a redesign.

## How the pieces fit together

Use the existing application as the starting point. These are responsibilities within it. They do not require new services.

1. **Shared records.** Keep parts, offers, and project plans in the local database. Link records by stable identifiers. Store a project's intent separately from the current solution. Keep personal notes and credentials out of reusable examples.
2. **Independent checks.** Apply the same rules to changes from the app and from the Model Context Protocol (MCP), the interface agents use. Run checks again on save. Let the browser preview results. Test both paths against the same examples. Identify unsupported checks explicitly.
3. **Agent access.** Return a short project summary first. Include the goal, constraints, selected parts, open risks, and latest relevant results. Let an agent request the underlying evidence. Report rejected fields and changes that need another check. Preserve the owner's corrections.
4. **Workbench.** Generate views, steps, and exports from the same connections and physical pin mapping. Changing the diagram must not silently change a part's identity. Keep temporary progress separate from lasting evidence.
5. **Library.** Link terms, parts, reusable demonstrations, and scoped build results. Reuse an existing entry when it still applies. Let the owner correct it. Keep the history of earlier results when a correction changes their meaning.

### What can we trust?

| Kind of information | Keep with it | What it can support |
| --- | --- | --- |
| Maker specification | Exact model and revision, source, passage, units and operating conditions | A limit for the stated part under those conditions |
| Calculation | Rule, inputs, units and assumptions | A result within the rule's scope |
| Physical observation | Part or build, method, conditions, result and date | What happened in that test |
| Agent suggestion | Reason and a way to check it | A candidate explanation or design |
| Unknown or conflicting information | Missing detail or competing claims, affected step | A question to resolve |

Finding a number on a page does not establish its meaning. A simulation cannot establish that a physical connection works.
A successful test cannot override a maker's limit. If critical evidence is missing or conflicts, keep the affected power step blocked.
Show stock, design checks, assembly, and test outcomes separately. Avoid a single score that hides uncertainty.

Tie each result to the relevant parts, variant, wiring, power source, and program version when known.
Keep old results visible when their context changes. Mark affected results for review. A new supply calls for new power checks.
Changing a font alone should leave a solder inspection intact. If the effect of a change is unclear, say so.

Preserve the [project safety rules](../AGENTS.md) in the app, exports, and agent guidance.
Start with power off, then ground, signals, unpowered supply wiring, and pre-power checks. Connect power last.
Keep risks outside the diagram visible. Never let a lesson, agent, or project status bypass a required check.

### A lesson worth saving

A learner asks why a button appears pressed all the time. Offer a virtual button beside the current step.

- Ask the learner to predict which two legs connect when pressed.
- Let them place two virtual probes and press or release the button. Highlight the connected contacts and explain the result.
- Let them try another pair. Return to the same project step with the chosen contacts visible.
- Use a generic example if the real part lacks a known contact map. Label it clearly. Never transfer its pin numbers to the build.

An agent supplies the goal, supported controls, references, prompts, and feedback as data. Pinbin validates that data and calculates the result from a supported model.
Reject unsupported behavior and arbitrary scripts. A simulated result stays separate from a real measurement.
Start with one lesson and reuse it with a second part before designing a general lesson editor.

## How to decide what to build

For each proposal, name the task, the current failure, and how to tell if the change helped.

- What will the next agent know without asking again? What could become stale?
- What can the owner see, do, or learn more easily than in a chat?
- Which claim can Pinbin check independently? What must remain uncertain?
- Can existing records or controls do the job? What does the new feature cost to maintain?
- Would it still work with another board, project, or agent?

A feature can earn its place by helping the agent alone. It does not need a new screen.
Defer features that only repeat a conversation or add work without improving a decision.

## Proposed sequence

| Phase | Deliverable | Evidence to move on |
| --- | --- | --- |
| 1. Establish trust | Compare live and local reports. Define what each check proves and when it expires. | The same plan exposes the same blockers to the owner and agent. Changing a relevant input retires the old confirmation. |
| 2. Make handover work | A small project summary with intent, tested version, observations, and open questions. | A fresh agent can resume a build without the chat and can distinguish a proposed change from a tested one. |
| 3. Explore the workbench | Compare different ways to identify a physical contact, follow a step, and recover from a mismatch. | A beginner can use a phone and a desktop to locate both ends, explain a stop, and return after an interruption. |
| 4. Prove the library | One interactive lesson linked to a real project and a second example. | An agent can reuse it without changing application code. A learner can explain a different example afterward. |

Review each phase before committing to the next. Include tests, backup and restore checks for stored data, and a way to keep existing projects usable.
