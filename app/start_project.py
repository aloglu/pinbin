"""The "Start here" first project: blink an LED, built from the user's own parts.

Every fact comes from the part data. The code holds only general rules:
- The signal pin is a free pin in the board's pin list: kind 'io' and on a side header. It is never a strapping,
  input-only, serial (USB) or power pin.
- The resistor value keeps the LED current at or below 10 mA, even for the lowest LED forward voltage (infrared
  LEDs, about 1.2 V), unless the LED data gives its own voltage range. The value is rounded UP to the E12 series.
- Missing parts are listed. Pinbin never invents a board, a pin or a voltage.
"""
from __future__ import annotations

import math
from typing import Any, Iterable

from app.boards import board_spec
from app.part_facts import part_kind

MAX_LED_MA = 10.0
LOWEST_LED_VF = 1.2  # infrared LEDs; visible LEDs are higher, so the current is lower
LOGIC_VOLTS = {"v33": 3.3, "v5": 5.0}
_E12 = (10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82)


def e12_at_least(ohms: float) -> int:
    """The smallest E12 resistor value that is not below `ohms`."""
    if ohms <= 10:
        return 10
    decade = 10 ** math.floor(math.log10(ohms) - 1)
    for mult in (1, 10):
        for v in _E12:
            val = v * decade * mult
            if val >= ohms - 1e-9:
                return int(round(val))
    return int(round(10 * decade * 100))


def _owned(parts: Iterable[dict[str, Any]], kind: str) -> list[dict[str, Any]]:
    return [p for p in parts if part_kind(p) == kind and int(p.get("quantity") or 0) > 0]


def choose_signal_pin(spec: Any) -> str:
    """First free pin in data order: kind 'io', on a side header. '' if the data has none."""
    on_header = any(p.get("side") in ("L", "R") for p in spec.pins)
    for p in spec.pins:
        if p.get("kind") != "io":
            continue
        if on_header and p.get("side") not in ("L", "R"):
            continue
        return str(p.get("label"))
    return ""


def choose_ground_pin(spec: Any) -> str:
    on_header = any(p.get("side") in ("L", "R") for p in spec.pins)
    for p in spec.pins:
        if p.get("kind") != "gnd" or p.get("role") in ("battery_neg", "load_neg"):
            continue
        if on_header and p.get("side") not in ("L", "R"):
            continue
        return str(p.get("label"))
    return ""


def resistor_for(logic_v: float, led: dict[str, Any] | None) -> tuple[int, float]:
    """(resistor ohms, the LED forward voltage used). Uses the LED's own vin[0] when the data has it."""
    vin = ((led or {}).get("electrical_facts") or {}).get("vin")
    vf = float(vin[0]) if isinstance(vin, list) and len(vin) == 2 and 0 < float(vin[0]) < logic_v else LOWEST_LED_VF
    return e12_at_least((logic_v - vf) / (MAX_LED_MA / 1000)), vf


def plan_blink(parts: list[dict[str, Any]]) -> dict[str, Any]:
    """A plan for the first project, or the reasons why Pinbin cannot make one yet."""
    boards = [p for p in _owned(parts, "mcu") if board_spec(p) is not None]
    no_pin_data = [p["name"] for p in _owned(parts, "mcu") if board_spec(p) is None]
    if not boards:
        return {
            "ok": False,
            "problem": "no_board",
            "boards_without_pins": no_pin_data,
        }
    boards.sort(key=lambda p: (not board_spec(p).verified, str(p.get("name") or "")))
    board = boards[0]
    spec = board_spec(board)
    logic = (board.get("electrical_facts") or {}).get("logic")
    pin = choose_signal_pin(spec)
    gnd = choose_ground_pin(spec)
    if logic not in LOGIC_VOLTS or not pin or not gnd:
        missing = [k for k, ok in (("logic", logic in LOGIC_VOLTS), ("free pin", bool(pin)), ("GND pin", bool(gnd))) if not ok]
        return {"ok": False, "problem": "board_data", "board": board["name"], "missing": missing}

    led = (_owned(parts, "led") or [None])[0]
    ohms, vf = resistor_for(LOGIC_VOLTS[logic], led)
    resistor = (_owned(parts, "resistor") or [None])[0]
    breadboard = (_owned(parts, "breadboard") or [None])[0]
    wires = (_owned(parts, "wire") or [None])[0]
    led_pins = ((led or {}).get("electrical_facts") or {}).get("pins") or []
    anode = next((str(p["label"]) for p in led_pins if p.get("kind") != "gnd"), "A")
    cathode = next((str(p["label"]) for p in led_pins if p.get("kind") == "gnd"), "K")

    # Each item: an owned part, or a generic item to buy.
    items = [
        {"ref": "U1", "role": "mcu", "part": board},
        {"ref": "R1", "role": "periph", "part": resistor, "buy": f"Resistor {ohms} Ω (or higher, up to 1 kΩ)", "kind": "resistor"},
        {"ref": "D1", "role": "periph", "part": led, "buy": "LED, 5 mm, any colour", "kind": "led"},
        {"ref": "BB", "role": "material", "part": breadboard, "buy": "Breadboard (400 or 830 points)", "kind": "breadboard"},
        {"ref": "W", "role": "material", "part": wires, "buy": "Jumper wires, male to male", "kind": "wire"},
    ]
    nets = [
        {"name": "Signal to resistor", "kind": "sig", "conns": [["U1", pin], ["R1", "1"]]},
        {"name": "Resistor to LED", "kind": "sig", "conns": [["R1", "2"], ["D1", anode]]},
        {"name": "GND", "kind": "gnd", "conns": [["D1", cathode], ["U1", gnd]]},
    ]
    checks = [
        {
            "severity": "danger",
            "title": "Check the LED direction",
            "body": f"The long leg ({anode}, +) goes to the resistor. The short leg next to the flat edge ({cathode}, -) goes to {gnd}. A reversed LED does not light.",
            "covers": ["polarity"],
            "node_refs": ["D1"],
        },
        {
            "severity": "check",
            "title": f"Use a resistor of {ohms} Ω or more",
            "body": f"A resistor of {ohms} Ω keeps the LED current at {MAX_LED_MA:g} mA or less. A higher value up to 1 kΩ is also safe, but the LED is dimmer. Read the color bands with the resistor tool on the Bench.",
            "node_refs": ["R1"],
        },
        {
            "severity": "check",
            "title": "Check for short circuits",
            "body": f"Before you plug in USB, make sure that no wire connects {pin} or a power pin directly to {gnd}.",
            "covers": ["shorts"],
        },
    ]
    return {
        "ok": True,
        "board": board["name"],
        "pin": pin,
        "gnd": gnd,
        "logic_v": LOGIC_VOLTS[logic],
        "led_vf": vf,
        "resistor_ohms": ohms,
        "items": items,
        "nets": nets,
        "checks": checks,
        "to_buy": [it["buy"] for it in items if it["part"] is None and it.get("buy")],
    }


def plan_summary(plan: dict[str, Any]) -> dict[str, Any]:
    """The plan without the full part records (for the API and the page)."""
    out = {k: v for k, v in plan.items() if k != "items"}
    if plan.get("ok"):
        out["items"] = [
            {"ref": it["ref"], "name": it["part"]["name"] if it["part"] else it["buy"], "owned": it["part"] is not None}
            for it in plan["items"]
        ]
    return out


def create_blink_project(db_path: Any) -> dict[str, Any]:
    """Create the first project from the plan. Missing parts go on the shopping list. Returns the plan summary and ids."""
    from app.db import (
        add_project_item,
        create_project,
        create_shopping_item,
        get_project,
        list_parts,
        set_project_checks,
        set_project_code,
        set_project_nets,
    )
    from app.project_code import generate_starter_code

    plan = plan_blink(list_parts(db_path))
    if not plan["ok"]:
        return {"created": False, **plan_summary(plan)}
    proj = create_project(
        db_path,
        {
            "name": "First project: blink an LED",
            "description": "Your first circuit: the board switches an LED on and off once each second.",
            "notes": (
                f"Pinbin made this plan from your parts. The LED is on pin {plan['pin']} of {plan['board']}. "
                f"The resistor of {plan['resistor_ohms']} Ω limits the current to {MAX_LED_MA:g} mA or less."
            ),
            "tags": ["start-here"],
        },
    )
    pid = proj["id"]
    for it in plan["items"]:
        data: dict[str, Any] = {"ref": it["ref"], "role": it["role"]}
        if it["part"] is not None:
            data["part_id"] = it["part"]["id"]
        else:
            shop = create_shopping_item(
                db_path,
                {
                    "name": it["buy"],
                    "quantity": 1,
                    "why_needed": "For your first project: blink an LED.",
                    "electrical_facts": {"kind": it["kind"], "hazards": []},
                },
            )
            data["shopping_item_id"] = shop["id"]
        add_project_item(db_path, pid, data)
    set_project_nets(db_path, pid, plan["nets"])
    set_project_checks(db_path, pid, plan["checks"])
    full = get_project(db_path, pid)
    gen = generate_starter_code(full)
    set_project_code(db_path, pid, gen["code"], code_language=gen["language"])
    return {"created": True, "project_id": pid, "slug": proj.get("slug") or pid, **plan_summary(plan)}
