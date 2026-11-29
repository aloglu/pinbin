"""Glossary concepts: the link between Pinbin's data vocabulary and the glossary terms that explain it.

A *concept* is one word of Pinbin's structural vocabulary, written as "<group>:<value>", for example
"kind:relay", "hazard:lipo", "pin_role:i2c_sda", "topic:shorts" or "interface:i2c".

Each glossary term stores the concepts it explains (glossary.concepts). The link lives in the data,
so an AI assistant can fix a missing explanation through MCP without a code change.
DEFAULT_CONCEPT_TERMS only gives the starter terms their first links.

A *glossary gap* is a concept that the user's data uses, but that no glossary term explains.
"""
from __future__ import annotations

import re
from typing import Any, Iterable

from app.boards import PIN_KINDS, PIN_ROLES
from app.part_facts import CHECK_TOPICS, HAZARDS, PART_KINDS

# Kinds and pin kinds that are too general to need their own glossary term.
_SKIP_KINDS = {"material", "tool", "module", "other"}
_SKIP_PIN_KINDS = {"nc"}

# electrical_facts keys that name a concept a beginner must understand.
FACT_CONCEPTS = (
    "vin", "io", "logic", "i2c", "out", "vout", "ma", "reg_ma", "mah", "charge_ma",
    "power_path", "protected", "strap", "wake",
)

_FACT_LABELS = {
    "vin": "supply voltage range",
    "io": "pin voltage limit",
    "logic": "logic level",
    "i2c": "I2C address",
    "out": "output voltage of a signal pin",
    "vout": "output voltage",
    "ma": "current draw",
    "reg_ma": "regulator current limit",
    "mah": "battery capacity",
    "charge_ma": "charge current",
    "power_path": "power path",
    "protected": "battery protection",
    "strap": "strapping pins",
    "wake": "wake pins",
}

_GROUP_LABELS = {
    "kind": "Part type",
    "hazard": "Hazard",
    "pin_kind": "Pin type",
    "pin_role": "Pin role",
    "interface": "Interface",
    "fact": "Fact",
    "topic": "Safety topic",
}

_INTERFACE_RE = re.compile(r"^[a-z0-9][a-z0-9_\-]{0,23}$")
CONCEPT_RE = re.compile(r"^(kind|hazard|pin_kind|pin_role|interface|fact|topic):[a-z0-9][a-z0-9_\-]{0,47}$")


def _fixed_values() -> dict[str, tuple[str, ...]]:
    return {
        "kind": tuple(k for k in PART_KINDS if k not in _SKIP_KINDS),
        "hazard": HAZARDS,
        "pin_kind": tuple(k for k in PIN_KINDS if k not in _SKIP_PIN_KINDS),
        "pin_role": PIN_ROLES,
        "fact": FACT_CONCEPTS,
        "topic": tuple(CHECK_TOPICS),
    }


def fixed_concepts() -> list[str]:
    """Every concept of the fixed vocabulary (interfaces are open, so they are not in this list)."""
    return [f"{g}:{v}" for g, vals in _fixed_values().items() for v in vals]


def is_valid_concept(concept: str) -> bool:
    c = str(concept or "")
    if not CONCEPT_RE.match(c):
        return False
    group, value = c.split(":", 1)
    if group == "interface":
        return bool(_INTERFACE_RE.match(value))
    return value in _fixed_values()[group]


def normalize_concepts(raw: Any) -> tuple[list[str], list[str]]:
    """Return (clean concepts, rejected values). Interface values are folded to lower case."""
    if isinstance(raw, str):
        raw = [x for x in raw.split(",")]
    if not isinstance(raw, list):
        return [], []
    clean: list[str] = []
    bad: list[str] = []
    for x in raw[:40]:
        c = str(x or "").strip().lower()
        if not c:
            continue
        if is_valid_concept(c):
            clean.append(c)
        else:
            bad.append(str(x))
    return list(dict.fromkeys(clean)), bad


def concept_label(concept: str) -> str:
    group, _, value = str(concept).partition(":")
    head = _GROUP_LABELS.get(group, group)
    if group == "fact":
        return f"{head}: {_FACT_LABELS.get(value, value)}"
    if group == "interface":
        return f"{head}: {value.upper()}"
    if group == "topic":
        return f"{head}: {value.replace('_', ' ')}"
    return f"{head}: {value.replace('_', ' ')}"


def concept_labels() -> dict[str, str]:
    return {c: concept_label(c) for c in fixed_concepts()}


def _facts(item: dict[str, Any] | None) -> dict[str, Any]:
    if not item:
        return {}
    f = item.get("electrical_facts") or item.get("facts") or {}
    return f if isinstance(f, dict) else {}


def concepts_of_item(item: dict[str, Any] | None) -> list[str]:
    """Concepts that one part or shopping item uses, read only from its electrical_facts."""
    f = _facts(item)
    out: list[str] = []
    kind = str(f.get("kind") or "")
    if kind and kind not in _SKIP_KINDS:
        out.append(f"kind:{kind}")
    for h in f.get("hazards") or []:
        out.append(f"hazard:{h}")
    for p in f.get("pins") or []:
        if not isinstance(p, dict):
            continue
        pk = str(p.get("kind") or "")
        if pk and pk not in _SKIP_PIN_KINDS:
            out.append(f"pin_kind:{pk}")
        role = str(p.get("role") or "")
        if role:
            out.append(f"pin_role:{role}")
    for i in f.get("interfaces") or []:
        v = str(i or "").strip().lower()
        if _INTERFACE_RE.match(v):
            out.append(f"interface:{v}")
    for key in FACT_CONCEPTS:
        val = f.get(key)
        if val not in (None, "", [], {}):
            out.append(f"fact:{key}")
    return [c for c in dict.fromkeys(out) if is_valid_concept(c)]


def concepts_of_project(project: dict[str, Any] | None, items: Iterable[dict[str, Any]] = ()) -> list[str]:
    """Concepts of a project: those of its resolved items plus the safety topics its checks cover."""
    out: list[str] = []
    for it in items:
        out.extend(concepts_of_item(it))
    for chk in (project or {}).get("checks") or []:
        if isinstance(chk, dict):
            for t in chk.get("covers") or []:
                out.append(f"topic:{t}")
    return [c for c in dict.fromkeys(out) if is_valid_concept(c)]


def covered_concepts(glossary: Iterable[dict[str, Any]]) -> set[str]:
    have: set[str] = set()
    for term in glossary:
        for c in term.get("concepts") or []:
            have.add(str(c))
    return have


def glossary_gaps(concepts: Iterable[str], glossary: Iterable[dict[str, Any]]) -> list[dict[str, str]]:
    """Concepts that no glossary term explains, with a plain fix for the AI assistant."""
    have = covered_concepts(glossary)
    gaps = []
    for c in dict.fromkeys(concepts):
        if c in have:
            continue
        gaps.append(
            {
                "concept": c,
                "label": concept_label(c),
                "fix": (
                    f"No glossary term explains '{c}'. Add '{c}' to the concepts of an existing term "
                    "(update_glossary_term), or create a new term in plain STE with concepts=['" + c + "'] "
                    "(create_glossary_term)."
                ),
            }
        )
    return gaps


def terms_for_concepts(concepts: Iterable[str], glossary: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    """Glossary terms that explain at least one of these concepts, in glossary order."""
    want = set(concepts)
    return [t for t in glossary if want.intersection(t.get("concepts") or [])]


# First links for the starter glossary terms (glossary_seed.py). After the first start, the
# stored glossary.concepts column is the only source: edits through the UI or MCP are kept.
DEFAULT_CONCEPT_TERMS: dict[str, list[str]] = {
    # Part types
    "kind:mcu": ["microcontroller"],
    "kind:display": ["oled-vs-lcd"],
    "kind:led": ["anode-vs-cathode", "current-limiting-resistor"],
    "kind:rgb_led": ["common-cathode"],
    "kind:addressable_led": ["addressable-led"],
    "kind:button": ["debouncing", "pull-up-resistor"],
    "kind:switch": ["switch"],
    "kind:potentiometer": ["potentiometer"],
    "kind:analog_sensor": ["analog-vs-digital"],
    "kind:digital_sensor": ["analog-vs-digital"],
    "kind:i2c_sensor": ["i2c"],
    "kind:buzzer": ["active-vs-passive-buzzer"],
    "kind:relay": ["relay"],
    "kind:motor": ["motor-driver", "flyback-diode"],
    "kind:servo": ["servo-vs-stepper"],
    "kind:motor_driver": ["motor-driver"],
    "kind:battery": ["battery-capacity"],
    "kind:charger": ["charge-rate", "battery-protection"],
    "kind:regulator": ["voltage-regulator"],
    "kind:rtc": ["rtc"],
    "kind:resistor": ["resistor"],
    "kind:capacitor": ["capacitor"],
    "kind:diode": ["diode"],
    "kind:transistor": ["transistor"],
    "kind:breadboard": ["breadboard"],
    "kind:wire": ["jumper-wire"],
    # Hazards
    "hazard:lipo": ["lipo-battery"],
    "hazard:coin_cell": ["coin-cell"],
    "hazard:coin_charger": ["coin-cell"],
    "hazard:charger": ["charge-rate"],
    "hazard:inductive": ["flyback-diode"],
    "hazard:heat": ["burn-hazard"],
    "hazard:mains": ["dc-vs-ac"],
    "hazard:high_current": ["current"],
    # Pin types
    "pin_kind:pwr": ["voltage"],
    "pin_kind:v33": ["voltage-regulator"],
    "pin_kind:gnd": ["ground"],
    "pin_kind:io": ["gpio"],
    "pin_kind:inp": ["gpio"],
    "pin_kind:strap": ["strapping-pin"],
    "pin_kind:ser": ["uart"],
    "pin_kind:ctrl": ["enable-pin"],
    # Pin roles
    "pin_role:uart_tx": ["uart"],
    "pin_role:uart_rx": ["uart"],
    "pin_role:i2c_sda": ["i2c"],
    "pin_role:i2c_scl": ["i2c"],
    "pin_role:spi_sck": ["spi"],
    "pin_role:spi_mosi": ["spi"],
    "pin_role:spi_miso": ["spi"],
    "pin_role:spi_cs": ["spi"],
    "pin_role:backlight": ["oled-vs-lcd"],
    "pin_role:battery_pos": ["polarity"],
    "pin_role:battery_neg": ["polarity", "battery-protection"],
    "pin_role:load_pos": ["power-path"],
    "pin_role:load_neg": ["battery-protection"],
    # Interfaces (open list; these are the common ones)
    "interface:i2c": ["i2c"],
    "interface:spi": ["spi"],
    "interface:pwm": ["pwm"],
    "interface:uart": ["uart"],
    # Facts
    "fact:vin": ["voltage"],
    "fact:io": ["logic-level"],
    "fact:logic": ["logic-level"],
    "fact:i2c": ["i2c-address"],
    "fact:out": ["voltage-divider"],
    "fact:vout": ["voltage"],
    "fact:ma": ["current"],
    "fact:reg_ma": ["voltage-regulator"],
    "fact:mah": ["battery-capacity"],
    "fact:charge_ma": ["charge-rate"],
    "fact:power_path": ["power-path"],
    "fact:protected": ["battery-protection"],
    "fact:strap": ["strapping-pin"],
    "fact:wake": ["deep-sleep"],
    # Safety topics of project checks
    "topic:shorts": ["short-circuit"],
    "topic:polarity": ["polarity"],
    "topic:charge_current": ["charge-rate"],
    "topic:power_isolation": ["power-path"],
    "topic:battery_pouch": ["lipo-battery"],
    "topic:coin_cell_charging": ["coin-cell"],
    "topic:button_wiring": ["floating-pin", "pull-up-resistor"],
    "topic:i2c_pullups": ["pull-up-resistor"],
    "topic:strapping_pins": ["strapping-pin"],
    "topic:unverified_facts": ["silkscreen"],
    "topic:mains": ["dc-vs-ac"],
    "topic:heat": ["burn-hazard"],
    "topic:high_current": ["current"],
    "topic:soldering": ["soldering-iron"],
}


def default_concepts_by_term() -> dict[str, list[str]]:
    by_term: dict[str, list[str]] = {}
    for concept, term_ids in DEFAULT_CONCEPT_TERMS.items():
        for tid in term_ids:
            by_term.setdefault(tid, []).append(concept)
    return by_term
