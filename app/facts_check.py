"""Strict schema for electrical_facts, and plain feedback on every value the server did not save.

Agents differ. Pinbin must not depend on how one agent writes data, so:
- the MCP tools publish an exact JSON schema (types and allowed values), and
- every write returns `data_warnings` that name each value the server dropped, and why.
"""
from __future__ import annotations

from typing import Any

from app.boards import CODE_LANGUAGES, MPY_ADC_READ, MPY_INSTALL, PIN_KINDS, PIN_ROLES, PIN_SIDES, UPLOAD_MODES
from app.part_facts import BB_RAILS, BB_ROWS_RANGE, HAZARDS, HEADER_STATES, PART_KINDS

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
    "evidence": {
        "type": "object",
        "description": "For protected, power_path, charge_ma, max_charge_ma and reg_ma, give the fact key, "
                       "its exact value, one URL from sources and a short exact quote with the context and units.",
        "additionalProperties": {
            "type": "object", "required": ["source", "quote", "value"], "additionalProperties": False,
            "properties": {"source": {"type": "string"}, "quote": {"type": "string", "maxLength": 400},
                           "value": {"type": ["boolean", "number"]}},
        },
    },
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
    "ma": {**_NUM, "description": "Peak current draw (mA). Mark typical values as unverified."},
    "reg_ma": {**_NUM, "description": "Current available to external parts on 3.3 V (mA). Exclude the board."},
    "battery_min_v": {**_NUM, "description": "Lowest battery voltage at discharge cutoff, in V."},
    "battery_max_v": {**_NUM, "description": "Highest battery voltage at full charge, in V."},
    "usb_total_ma": {**_NUM, "description": "Total 3.3 V current limit on USB, including the board, in mA."},
    "battery_total_ma": {**_NUM, "description": "Total 3.3 V current limit on battery power, including the board, in mA."},
    "board_3v3_ma": {**_NUM, "description": "Peak current the board itself uses on the 3.3 V supply, in mA."},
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
                "label": {
                    "type": "string",
                    "description": "Printed silkscreen name. List every physical pin in header order; only power, ground and NC labels can repeat.",
                },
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
    # Breadboard size, from the maker's page (kind 'breadboard')
    "bb_rows": {
        "type": "integer",
        "minimum": BB_ROWS_RANGE[0],
        "maximum": BB_ROWS_RANGE[1],
        "description": "Breadboard only: number of numbered rows (each row has holes a-e and f-j), from the maker's page.",
    },
    "bb_rails": {
        "type": "integer",
        "enum": list(BB_RAILS),
        "description": "Breadboard only: number of power rail lines. 0 = no rails, 2 = one + and one - line, 4 = + and - lines on both long sides.",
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
        if key == "evidence" and saved[key].keys() != val.keys():
            out.append(f"{pre}evidence: some entries were NOT saved. Check each key, value, source and quote.")
        if key == "pins" and isinstance(val, list):
            left: dict[str, int] = {}
            kind_of: dict[str, str] = {}
            for p in saved.get("pins") or []:
                left[str(p.get("label"))] = left.get(str(p.get("label")), 0) + 1
                kind_of.setdefault(str(p.get("label")), str(p.get("kind")))
            for p in val:
                lbl = str((p or {}).get("label") or "").strip().upper() if isinstance(p, dict) else ""
                if lbl and left.get(lbl, 0) > 0:
                    left[lbl] -= 1
                elif lbl in kind_of:
                    out.append(
                        f"{pre}pins entry {p!r} was NOT saved: the label {lbl} is already a pin of kind "
                        f"'{kind_of[lbl]}'. Only power and ground labels can repeat, with the same kind. Check the pin map."
                    )
                else:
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
        return "one of " + ", ".join(str(v) for v in prop["enum"])
    items = prop.get("items") or {}
    if "enum" in items:
        return "a list from " + ", ".join(items["enum"])
    return prop.get("description") or prop.get("type", "see the tool schema")


def fact_sanity_warnings(facts: dict[str, Any] | None, label: str = "") -> list[str]:
    """Saved facts that look wrong or contradict each other. Advice only: the values stay saved.

    The rules are general (address ranges, units, the shape of a pin list); they hold no fact about a product.
    """
    f = facts if isinstance(facts, dict) else {}
    pre = f"{label}electrical_facts."
    out: list[str] = []
    i2c = f.get("i2c")
    if isinstance(i2c, str):
        try:
            addr = int(i2c, 16)
            if not 0x08 <= addr <= 0x77:
                out.append(f"{pre}i2c = {i2c} is outside the normal 7-bit address range 0x08-0x77. Check the datasheet.")
        except ValueError:
            pass
    io, logic = f.get("io"), f.get("logic")
    if isinstance(io, (int, float)):
        if logic == "v33" and io > 4:
            out.append(f"{pre}logic is 'v33' but io is {io:g} V. A 3.3 V part rarely accepts more than 3.6 V on a pin: check both values.")
        if logic == "v5" and io < 4.5:
            out.append(f"{pre}logic is 'v5' but io is {io:g} V. A 5 V part normally accepts 5 V on a pin: check both values.")
    mah, mcm = f.get("mah"), f.get("max_charge_ma")
    if isinstance(mah, (int, float)) and isinstance(mcm, (int, float)) and mah > 0 and mcm > 2 * mah:
        out.append(f"{pre}max_charge_ma {mcm:g} mA is more than 2C for a {mah:g} mAh cell. Check the battery datasheet.")
    hazards = f.get("hazards") if isinstance(f.get("hazards"), list) else []
    if f.get("charge_ma") and "charger" not in hazards:
        out.append(f"{pre}charge_ma is set, but hazards does not include 'charger'. Check both values.")
    if f.get("kind") == "breadboard" and "bb_rows" not in f:
        out.append(f"{pre}bb_rows is missing. The breadboard view needs the number of rows and bb_rails from the maker's page.")
    elif f.get("kind") == "breadboard" and "bb_rails" not in f:
        out.append(f"{pre}bb_rails is missing. The breadboard view needs the number of power rail lines from the maker's page.")
    elif f.get("kind") != "breadboard" and ("bb_rows" in f or "bb_rails" in f):
        out.append(f"{pre}bb_rows and bb_rails are only for a part of kind 'breadboard'. Check the kind.")
    pins = [p for p in (f.get("pins") or []) if isinstance(p, dict)]
    if pins:
        names: dict[str, str] = {}
        seen_gpio: dict[str, str] = {}
        for p in pins:
            lbl = str(p.get("label") or "").upper()
            for n in [lbl, str(p.get("gpio") or "").upper(), *[str(a).upper() for a in p.get("also") or []]]:
                if n:
                    names[n] = lbl
            g = str(p.get("gpio") or "").upper()
            if g:
                if g in seen_gpio:
                    out.append(f"{pre}pins {seen_gpio[g]} and {lbl} both use {g}. Check the pin map.")
                seen_gpio[g] = lbl
        for key in ("strap", "wake"):
            for v in f.get(key) or []:
                if str(v).upper() not in names:
                    out.append(f"{pre}{key} lists {v}, which is not in the pin list. Check the pin map.")
        for bus in ("i2c_default", "spi_default"):
            for line, v in (f.get(bus) or {}).items():
                if str(v).upper() not in names:
                    out.append(f"{pre}{bus}.{line} = {v} is not in the pin list. Check the pin map.")
        led = f.get("builtin_led")
        if isinstance(led, str) and led.lower() != "none" and led.upper() not in names:
            out.append(f"{pre}builtin_led = {led} is not in the pin list. Check the pin map.")
        if f.get("kind") == "mcu" and not any(p.get("kind") == "gnd" for p in pins):
            out.append(f"{pre}pins has no GND pin (kind 'gnd'). Every board has one: check the pin map.")
        sides = {p.get("side") for p in pins}
        if f.get("header_spacing") and not {"L", "R"} <= sides:
            out.append(f"{pre}header_spacing is set, but the pin list does not have pins on both sides (L and R).")
    return out
