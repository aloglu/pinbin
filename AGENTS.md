# Pinbin Project Rules

These rules apply specifically to the Pinbin project.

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
