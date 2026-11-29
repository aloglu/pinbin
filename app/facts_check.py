"""Strict schema for electrical_facts, and plain feedback on every value the server did not save.

Agents differ. Pinbin must not depend on how one agent writes data, so:
- the MCP tools publish an exact JSON schema (types and allowed values), and
- every write returns `data_warnings` that name each value the server dropped, and why.
"""
from __future__ import annotations

from typing import Any

from app.boards import CODE_LANGUAGES, MPY_ADC_READ, MPY_INSTALL, PIN_KINDS, PIN_ROLES, PIN_SIDES, UPLOAD_MODES
from app.part_facts import HAZARDS, HEADER_STATES, PART_KINDS

_NUM = {"type": "number"}
_STR_LIST = {"type": "array", "items": {"type": "string"}}
_RANGE = {"type": "array", "items": {"type": "number"}, "minItems": 2, "maxItems": 2}

FACT_PROPERTIES: dict[str, dict[str, Any]] = {
    # Classification and provenance
    "kind": {"type": "string", "enum": list(PART_KINDS), "description": "What the part is."},
    "hazards": {
        "type": "array",
        "items": {"type": "string", "enum": list(HAZARDS)},
        "description": "Risks of the part. [] only after you checked the official page and found none.",
    },
    "sources": {**_STR_LIST, "description": "Official datasheet / maker page URLs you read (http/https)."},
    "unverified": {**_STR_LIST, "description": "Fact keys you could NOT confirm from the sources."},
    "color": {"type": "string", "description": "LED colour, one lowercase word (e.g. red)."},
    "wokwi_part": {"type": "string", "description": "Exact Wokwi part type id, e.g. board-ssd1306."},
    "glyph": {"type": "string"},
    "headers": {
        "type": "string",
        "enum": list(HEADER_STATES),
        "description": "Pin headers as delivered: soldered (ready), loose (the user must solder them), none (not needed).",
    },
    # Electrical values
    "logic": {"type": "string", "enum": ["v33", "v5", "vboth", "none"]},
    "interfaces": _STR_LIST,
    "vin": {**_RANGE, "description": "[min V, max V] supply range, 0–60."},
    "io": {**_NUM, "description": "Max voltage on a signal pin (V), 0–24."},
    "vout": {**_NUM, "description": "Output voltage (V), 0–60."},
    "i2c": {"type": "string", "description": "I2C address like 0x3C."},
    "out": {"type": "object", "additionalProperties": _NUM, "description": "{pin label: output voltage V}."},
    "power": {"type": "object", "additionalProperties": _RANGE, "description": "{power pin: [min V, max V]}."},
    "strap": _STR_LIST,
    "wake": _STR_LIST,
    "pairs": _STR_LIST,
    "ma": {**_NUM, "description": "Typical or peak current draw (mA)."},
    "reg_ma": {**_NUM, "description": "Board 3.3 V regulator maximum (mA)."},
    "mah": {**_NUM, "description": "Battery capacity (mAh)."},
    "charge_ma": {**_NUM, "description": "Charger charge current (mA)."},
    "max_charge_ma": {**_NUM, "description": "Battery maximum charge current from ITS datasheet (mA)."},
    "power_path": {"type": "boolean"},
    "protected": {"type": "boolean"},
    # Board pin data
    "pins": {
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "label": {"type": "string", "description": "Printed silkscreen name."},
                "gpio": {"type": "string", "description": "Chip pin name if different from the label."},
                "also": _STR_LIST,
                "side": {"type": "string", "enum": list(PIN_SIDES), "description": "Top view, chip facing up."},
                "kind": {"type": "string", "enum": list(PIN_KINDS)},
                "role": {
                    "type": "string",
                    "enum": list(PIN_ROLES),
                    "description": "What the pin does, from the part's official pinout (e.g. uart_tx = this pin SENDS serial data).",
                },
                "note": {"type": "string"},
                "adc": {"type": "boolean"},
                "wake": {"type": "boolean"},
                "pad": {"type": "boolean", "description": "True for a solder pad (for example BAT+ under the board), not a header pin."},
            },
            "required": ["label", "kind"],
            "additionalProperties": False,
        },
    },
    "usb": {"type": "string", "enum": ["top", "bottom"]},
    "pin_prefix": {"type": "string", "description": "How a bare number in code maps to a pin name, e.g. GPIO."},
    "i2c_default": {"type": "object", "properties": {"sda": {"type": "string"}, "scl": {"type": "string"}}, "additionalProperties": False},
    "spi_default": {
        "type": "object",
        "properties": {k: {"type": "string"} for k in ("sck", "miso", "mosi", "cs")},
        "additionalProperties": False,
    },
    "builtin_led": {"type": "string", "description": "Pin label of the user LED, or 'none'."},
    "languages": {"type": "array", "items": {"type": "string", "enum": list(CODE_LANGUAGES)}},
    "wire_begin_pins": {"type": "boolean"},
    "spi_begin_pins": {"type": "boolean"},
    "mpy_adc_read": {"type": "string", "enum": list(MPY_ADC_READ)},
    "adc_bits": {"type": "integer"},
    "wokwi_board": {"type": "string"},
    "header_spacing": {
        "type": "integer",
        "description": "Distance between the two pin header rows in breadboard holes (0.1 inch = 2.54 mm), from the maker's drawing. Example: rows 15.24 mm apart = 6.",
    },
    # How to upload a program, from the board's official page
    "arduino_board": {"type": "string", "description": "Board name exactly as in the Arduino IDE Tools > Board menu."},
    "arduino_core": {"type": "string", "description": "Boards Manager package that adds the board, exactly as listed."},
    "arduino_core_url": {"type": "string", "description": "Additional boards manager URL, only if the maker's page gives one."},
    "upload_mode": {
        "type": "string",
        "enum": list(UPLOAD_MODES),
        "description": "auto = plug in and upload; hold_boot_plug = hold the boot button while you plug in USB; "
        "double_reset = press reset two times; hold_boot_reset = hold boot, press reset, release boot.",
    },
    "boot_button": {"type": "string", "description": "Printed label of the boot button, e.g. BOOT or BOOTSEL."},
    "micropython_install": {"type": "string", "enum": list(MPY_INSTALL), "description": "uf2 = copy a UF2 file to the board drive; thonny = Thonny installs it."},
    "micropython_url": {"type": "string", "description": "Official MicroPython firmware page for this board."},
    # Code libraries that a part needs, from the maker's page
    "arduino_library": {"type": "string", "description": "Library name exactly as in the Arduino Library Manager, e.g. Adafruit SSD1306."},
    "arduino_header": {"type": "string", "description": "The file a program includes for that library, e.g. Adafruit_SSD1306.h."},
    "micropython_driver": {"type": "string", "description": "MicroPython driver file the part needs, e.g. ssd1306.py."},
    "micropython_driver_url": {"type": "string", "description": "Official download page of that driver file."},
}

KNOWN_FACT_KEYS = set(FACT_PROPERTIES)


def electrical_facts_json_schema(description: str) -> dict[str, Any]:
    return {
        "type": "object",
        "description": description,
        "properties": FACT_PROPERTIES,
        "additionalProperties": False,
    }


def _normalize(facts: dict[str, Any]) -> dict[str, Any]:
    from app.db import _normalize_electrical_facts  # local import: app.db imports this package's siblings

    return _normalize_electrical_facts(facts)


def merge_fact_updates(existing: dict[str, Any] | None, updates: Any) -> Any:
    """Apply an update on top of the stored facts.

    - Keys not sent are kept.
    - A key sent as null is removed.
    - A key sent with an invalid value keeps its stored value (the write reports the invalid value).
    """
    if not isinstance(updates, dict):
        return updates
    merged = dict(existing or {})
    for k, v in updates.items():
        if v is None:
            merged.pop(k, None)
        elif k in _normalize({k: v}):
            merged[k] = v
    return merged


def facts_feedback(sent: Any, _stored: dict[str, Any] | None = None, label: str = "") -> list[str]:
    """Plain messages for each sent value that the server did not save as sent."""
    if not isinstance(sent, dict):
        return [] if sent in (None, "") else [f"{label}electrical_facts must be an object; nothing was saved."]
    out: list[str] = []
    pre = f"{label}electrical_facts."
    # Judge what the agent SENT, not the stored result (a stored older value must not hide an invalid new one).
    saved = _normalize({k: v for k, v in sent.items() if v is not None})
    for key, val in sent.items():
        if val is None:
            continue
        if key not in KNOWN_FACT_KEYS:
            out.append(f"{pre}{key} is not a Pinbin fact key and was NOT saved. Allowed keys: {', '.join(sorted(KNOWN_FACT_KEYS))}.")
            continue
        if key not in saved:
            out.append(f"{pre}{key} = {val!r} is not valid and was NOT saved. Expected: {_expected(key)}.")
            continue
        if key == "pins" and isinstance(val, list):
            saved_labels = {str(p.get("label")) for p in saved.get("pins") or []}
            for p in val:
                lbl = str((p or {}).get("label") or "").strip().upper() if isinstance(p, dict) else ""
                if not lbl or lbl not in saved_labels:
                    out.append(
                        f"{pre}pins entry {p!r} was NOT saved: each pin needs a label and a kind from {', '.join(PIN_KINDS)}."
                    )
        elif isinstance(val, list) and isinstance(saved.get(key), list) and len(saved[key]) < len(val):
            dropped = [v for v in val if str(v).strip().lower() not in {str(x).lower() for x in saved[key]}]
            if dropped:
                out.append(f"{pre}{key}: {dropped!r} not valid and NOT saved. Expected: {_expected(key)}.")
    return out


def _expected(key: str) -> str:
    prop = FACT_PROPERTIES.get(key, {})
    if "enum" in prop:
        return "one of " + ", ".join(prop["enum"])
    items = prop.get("items") or {}
    if "enum" in items:
        return "a list from " + ", ".join(items["enum"])
    return prop.get("description") or prop.get("type", "see the tool schema")
