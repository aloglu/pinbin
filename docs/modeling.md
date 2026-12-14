# Part photos, models, and AI agents

The owner agreed to this workflow on 2026-12-13. See [progress](../PROGRESS.md) for what works today and the [product vision](vision.md) for the wider design. This plan does not authorize implementation.

## Who starts the work?

**Saving photos never starts modeling or sends photos to an AI service.** The owner chooses an agent and asks it to make a model. Pinbin needs no AI provider account, API key, or direct connection to an AI provider.

The Model Context Protocol (MCP) lets an agent use Pinbin tools. The agent connects to Pinbin. The website can still collect photos, show saved models, and support manual review when no agent is connected.

| Who | Responsibility |
| --- | --- |
| Owner | Choose the part, supply photos, request a model, and compare the draft with the physical part. |
| Pinbin | Store evidence, supply instructions through MCP, check model data, draw the model, and keep revisions. |
| Chosen agent | Read the evidence, ask for missing views, research the exact version when needed, and submit a draft through MCP. |

This keeps the owner free to change providers. It adds a manual step. The chosen agent must be able to read images and use the required MCP tools. Its provider may process the photos and charge for the work. If the agent cannot use the tools, leave the photos available for another agent.

## From an empty record to a reviewed model

1. **Check the part.** Look for an existing model of the same version. Record visible differences. Keep an uncertain match separate.
2. **Guide the owner.** Pinbin shows how to photograph this type of part. An agent can request a specific missing view. The owner can save a partial set and return later.
3. **Save the originals.** Link each photo to the part, view, and physical copy when known. Keep these photos separate from the main image and the pin diagram. Save the orientation and any measurements with their units and source.
4. **Wait for the owner.** For example, the owner could ask, “Use my saved photos of the Uno R3 clone to make a draft model. Tell me which details you cannot confirm.”
5. **Read through MCP.** Give the agent the selected record, original photos, prior revisions, open questions, and instructions for the model format. It should be able to continue without the original chat.
6. **Resolve gaps.** If a view hides a socket, ask for that angle. If scale matters, request a measurement or a maker drawing. Mark unknown dimensions and hidden features as uncertain.
7. **Submit a draft.** The agent returns structured model data, evidence references, and a list of assumptions. Pinbin checks the data and reports specific errors. A failed draft leaves the last accepted model intact.
8. **Review and save.** The owner compares each view with the originals and the physical part. They can request corrections or accept the appearance. Preserve the revision, evidence, and review result for the next agent.

## Photo guidance

Start with a loose part. Unplug USB power, disconnect the battery, and switch the device off. If the part cannot be handled safely, stop. Do not ask a beginner to dismantle a device for a photo.

For a board, show one example angle at a time. Adjust the set to suit the part.

| View | What the owner should capture | What it helps establish |
| --- | --- | --- |
| Front | The whole board from directly above, with all corners visible | Outline and part positions |
| Back | The whole reverse face, with the same short edge on the left | Contacts, holes, and markings |
| Side | The camera level with an edge. Include the tallest part. | Relative heights and overhangs |
| Angle | Two edges and the ends of the sockets | Shapes hidden in a flat view |
| Optional close-up | Sharp text on the board and chips, without glare | Exact version and candidate documents |

**Modeling is the main purpose.** For identification, use the original images. A simplified model can omit a mark that distinguishes two similar boards. Compare printed names, chip markings, connectors, and layout against the maker's documentation. Keep candidate sources and mismatches visible. If the version is unclear, say so.

## What a model can establish

Prefer one shared model for inventory images, flat views, rotation, and future assembly guides. Reuse common shapes where practical. Show only the views and contacts the available evidence supports. Keep photos available for comparison.

| Claim | Evidence to keep |
| --- | --- |
| Appearance | Original photo, view, and owner corrections |
| Dimensions | Measurement or maker drawing, with units and version |
| Contact position | Visible marking, viewing side, and supporting reference |
| Electrical function or limit | Maker source for the exact version, with conditions and unresolved conflicts |
| Physical behavior | Owner's test on a specific copy, with method and result |
| Agent inference | Assumption and a way to check it |

Visual approval covers appearance only. Never copy a model's labels into verified electrical data automatically. A plausible shape, a passing data check, or an owner-approved drawing cannot clear a wiring warning or authorize power.

## Proposed implementation checks

The exact data format, MCP tool names, photo access controls, and revision storage remain open. Keep the existing [MCP tools](mcp.md) and safety checks working.

- Save photos with no agent connected. Confirm that no modeling job starts and no request goes to an AI provider.
- Give a different authorized agent the part reference. Check that it can retrieve the needed views and instructions without chat history.
- Validate the draft format, units, references, and contact identifiers before display. Treat model data as data. Do not run code supplied by an agent.
- Test two similar boards with different markings. Preserve the uncertain match and leave electrical facts unchanged.
- Reject a bad draft, correct it, and compare the accepted revision on a phone and desktop. Confirm that the earlier revision and source photos remain available.
