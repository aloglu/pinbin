"""Part type (`kind`) and hazards, read only from a part's electrical_facts.

Pinbin never decides what a part is, or how it can hurt someone, from the part's name.
The AI assistant sets `kind` and `hazards` (through MCP) from the maker's official pages.

- `kind` is one word from PART_KINDS (structure, not a fact about any product).
- `hazards` is a list from HAZARDS. An empty list means "checked: no special hazard".
  A missing `hazards` key means "not known", and the safety checks say so.
"""
from __future__ import annotations

import re
from typing import Any

PART_KINDS = (
    "mcu", "display", "led", "rgb_led", "addressable_led", "button", "switch", "potentiometer",
    "analog_sensor", "digital_sensor", "i2c_sensor", "buzzer", "relay", "motor", "servo", "motor_driver",
    "battery", "charger", "regulator", "rtc", "resistor", "capacitor", "diode", "transistor",
    "breadboard", "wire", "material", "tool", "module", "other",
)

HAZARDS = (
    "lipo",          # rechargeable lithium cell or pack (fire risk if shorted, punctured or over-charged)
    "coin_cell",     # non-rechargeable coin or button cell (must never be charged; swallow risk)
    "coin_charger",  # board has a circuit that can charge a backup coin cell
    "charger",       # circuit that charges a battery
    "inductive",     # coil load: motor, relay, solenoid, servo (voltage spikes when it turns off)
    "heat",          # part can get hot enough to burn skin
    "mains",         # connects to wall (mains) power
    "high_current",  # can draw or supply current that heats wires or traces
)

# Pin headers of a module or board, as delivered: "soldered" (ready for a breadboard), "loose" (in the bag:
# the user must solder them), "none" (no headers needed, for example a part with wire legs).
HEADER_STATES = ("soldered", "loose", "none")

# Types that are not part of the electrical circuit (no ground wire, no safety classification needed).
NON_ELECTRICAL_KINDS = {"breadboard", "wire", "material", "tool"}
# Types that sit in series on a wire and need no ground of their own.
SERIES_KINDS = {"switch", "diode", "resistor", "capacitor"}

# Breadboard size (structure only): numbered rows, and the number of power rail lines (0, 2 = one + and one -
# line, 4 = a + and a - line on each long side).
BB_ROWS_RANGE = (5, 100)
BB_RAILS = (0, 2, 4)

_WOKWI_PART_RE = re.compile(r"^[a-z0-9][a-z0-9-]{2,47}$")
_COLOR_RE = re.compile(r"^[a-z]{3,12}$")


def normalize_part_kind_facts(raw: dict[str, Any]) -> dict[str, Any]:
    clean: dict[str, Any] = {}
    kind = str(raw.get("kind") or "").strip().lower()
    if kind in PART_KINDS:
        clean["kind"] = kind
    hz = raw.get("hazards")
    if isinstance(hz, list):
        vals = [str(h or "").strip().lower() for h in hz[:12]]
        clean["hazards"] = list(dict.fromkeys(v for v in vals if v in HAZARDS))
    color = str(raw.get("color") or "").strip().lower()
    if _COLOR_RE.match(color):
        clean["color"] = color
    headers = str(raw.get("headers") or "").strip().lower()
    if headers in HEADER_STATES:
        clean["headers"] = headers
    wp = str(raw.get("wokwi_part") or "").strip().lower()
    if _WOKWI_PART_RE.match(wp):
        clean["wokwi_part"] = wp
    # Breadboard size, from the maker's page: numbered rows, and power rail lines (+ and - lines, both sides).
    rows = raw.get("bb_rows")
    if isinstance(rows, int) and not isinstance(rows, bool) and BB_ROWS_RANGE[0] <= rows <= BB_ROWS_RANGE[1]:
        clean["bb_rows"] = rows
    rails = raw.get("bb_rails")
    if isinstance(rails, int) and not isinstance(rails, bool) and rails in BB_RAILS:
        clean["bb_rails"] = rails
    return clean


def _facts(item: dict[str, Any] | None) -> dict[str, Any]:
    if not item:
        return {}
    f = item.get("electrical_facts") or item.get("facts") or {}
    return f if isinstance(f, dict) else {}


def part_kind(item: dict[str, Any] | None) -> str:
    return str(_facts(item).get("kind") or "")


def hazards_known(item: dict[str, Any] | None) -> bool:
    return isinstance(_facts(item).get("hazards"), list)


def has_hazard(item: dict[str, Any] | None, hazard: str) -> bool:
    hz = _facts(item).get("hazards")
    return isinstance(hz, list) and hazard in hz


def is_electrical(item: dict[str, Any] | None) -> bool:
    if not item:
        return False
    if str(item.get("role") or "") == "material":
        return False
    return part_kind(item) not in NON_ELECTRICAL_KINDS


def unclassified(item: dict[str, Any] | None) -> list[str]:
    """Which classification fields are missing on an electrical part: 'kind', 'hazards'."""
    if not item or str(item.get("role") or "") == "material":
        return []
    missing: list[str] = []
    k = part_kind(item)
    if not k:
        missing.append("kind")
    if k not in NON_ELECTRICAL_KINDS and not hazards_known(item):
        missing.append("hazards")
    return missing


# Safety topics that a project check can cover (structure). The MCP audit asks for a check that
# covers each topic the project's data needs, using this field — never by searching check text.
CHECK_TOPICS: dict[str, str] = {
    "shorts": "Check for short circuits between power and ground before power is connected.",
    "polarity": "Check the + and - direction of batteries, LEDs, diodes and capacitors.",
    "charge_current": "Check that the charge current is safe for the battery.",
    "power_isolation": "Explain how USB power and battery power are kept apart.",
    "battery_pouch": "Protect a soft battery from sharp pins, pressure and puncture.",
    "coin_cell_charging": "Make sure a non-rechargeable coin cell is never charged.",
    "button_wiring": "Explain button legs, the ground wire and the pull-up so the pin does not float.",
    "i2c_pullups": "Explain I2C pull-up resistors and address pins.",
    "strapping_pins": "Explain strapping pins and their level at power-on.",
    "unverified_facts": "Tell the user how to check each fact that is not verified.",
    "mains": "Warn the user not to work on wall (mains) power.",
    "heat": "Warn the user about a part that gets hot.",
    "high_current": "Warn the user about wires and parts that carry high current.",
    "soldering": "Explain safe soldering: heat, fumes, lead and eye protection.",
}


def normalize_covers(raw: Any) -> list[str]:
    if isinstance(raw, str):
        raw = [raw]
    if not isinstance(raw, list):
        return []
    vals = [str(x or "").strip().lower() for x in raw[:12]]
    return list(dict.fromkeys(v for v in vals if v in CHECK_TOPICS))


# ---- Pin data of any part (electrical_facts.pins): kind and optional role ----

def _pin_entry(item: dict[str, Any] | None, label: str) -> dict[str, Any] | None:
    want = str(label or "").strip().upper()
    if not want:
        return None
    for p in _facts(item).get("pins") or []:
        names = [p.get("label"), p.get("gpio"), *(p.get("also") or [])]
        if any(str(n or "").upper() == want for n in names):
            return p
    return None


def pin_role(item: dict[str, Any] | None, label: str) -> str:
    """Role of the pin with this label in the part's data ('' when the data does not say)."""
    p = _pin_entry(item, label)
    return str((p or {}).get("role") or "")


def part_pin_labels(item: dict[str, Any] | None) -> list[str]:
    """Printed labels of the part's pins in its data, each once, in list order ([] when the data has no pin list)."""
    out: list[str] = []
    for p in _facts(item).get("pins") or []:
        lbl = str((p or {}).get("label") or "").strip() if isinstance(p, dict) else ""
        if lbl and lbl not in out:
            out.append(lbl)
    return out


def pin_kind(item: dict[str, Any] | None, label: str) -> str:
    """Kind of the pin with this label in the part's data ('' when the part has no such pin in its data)."""
    p = _pin_entry(item, label)
    return str((p or {}).get("kind") or "")
