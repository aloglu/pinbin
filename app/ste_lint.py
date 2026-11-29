"""Plain-language check for ASD-STE100 Simplified Technical English (STE) style.

The check only gives advice (style_warnings). It never blocks a write and never decides anything about
safety. It covers the STE rules that a program can find with few false alarms:

- long sentences: more than 20 words in an instruction, more than 25 words in a description,
- abbreviations that the text and the glossary do not explain,
- "-ing" words used as nouns after a preposition ("before connecting"),
- passive voice in an instruction ("the wire is connected").
"""
from __future__ import annotations

import re
from typing import Any, Iterable

MAX_WORDS_INSTRUCTION = 20
MAX_WORDS_DESCRIPTION = 25

# Text fields of MCP writes, and whether they hold instructions or descriptions.
INSTRUCTION_FIELDS = {"title", "body", "text", "rule_of_thumb", "action", "fix"}
DESCRIPTION_FIELDS = {"notes", "project_notes", "why_needed", "what_it_does", "description", "summary", "subtitle", "note"}
TEXT_FIELDS = INSTRUCTION_FIELDS | DESCRIPTION_FIELDS

# Units and symbols that a reader of a datasheet sees everywhere (not abbreviations to explain).
COMMON_UNITS = {
    "V", "MV", "KV", "A", "MA", "UA", "W", "MW", "MAH", "AH", "HZ", "KHZ", "MHZ", "GHZ", "C", "F", "UF", "NF", "PF",
    "OHM", "K", "M", "MM", "CM", "KB", "MB", "GB", "KG", "G", "S", "MS", "US", "AC", "DC", "OK", "ID", "PC", "TV",
}
# Names that every reader knows; they need no explanation.
WELL_KNOWN = {"AI", "PDF", "PNG", "USB"}
# Words written in capitals for emphasis or as logic levels: not abbreviations.
CAPS_WORDS = {
    "HIGH", "LOW", "ON", "OFF", "NOT", "ONLY", "NEVER", "ALWAYS", "BEFORE", "AFTER", "LAST", "FIRST", "AND", "OR",
    "NO", "YES", "DO", "DANGER", "CHECK", "STOP", "WARNING", "IMPORTANT", "OUT", "IN", "ALL", "ONE", "TWO", "MUST",
}

_PREPOSITIONS = r"(?:before|after|for|by|without|of|from|on|in|about|against|instead\s+of)"
# Words that end in "ing" but are not verb forms used as nouns.
_ING_NOUNS = {
    "thing", "things", "something", "anything", "nothing", "everything", "string", "strings", "spring", "springs",
    "ring", "rings", "wing", "king", "ceiling", "during", "bring", "sing", "swing", "sling", "wiring", "housing",
    "bearing", "heading", "headings", "setting", "settings", "reading", "readings", "building", "buildings",
    "coating", "fitting", "fittings", "opening", "openings", "rating", "ratings", "warning", "warnings", "drawing",
    "drawings", "lighting", "shielding", "spacing", "packaging", "tubing", "padding", "mounting", "grounding",
    "pinning", "morning", "evening", "earring", "awning", "casing",
}
_BE = r"(?:is|are|was|were|be|been|being)"
_IRREGULAR_PP = (
    "made|done|put|set|cut|held|kept|left|lost|shown|seen|given|taken|known|built|sent|sold|bought|found|told|"
    "written|broken|chosen|driven|hidden|worn|torn|shut|split|spread|bent|led|fed|read|run"
)
_PASSIVE_RE = re.compile(rf"\b{_BE}\s+(?:not\s+)?(?:\w+ly\s+)?(\w+ed|{_IRREGULAR_PP})\b", re.IGNORECASE)
_ING_RE = re.compile(rf"\b{_PREPOSITIONS}\s+(\w+ing)\b", re.IGNORECASE)
_ABBR_RE = re.compile(r"(?<![\w.\-])([A-Z][A-Z0-9]{1,6}s?)(?!\w)(?!\.\w)(?!-\w)")  # "HC-SR04" is a name
_WORD_RE = re.compile(r"[\w][\w'’.\-/+]*")


def _clean(text: str) -> str:
    """Remove Markdown code, links and URLs, so the check reads only the words a person reads."""
    t = re.sub(r"```.*?```", " ", text, flags=re.DOTALL)
    t = re.sub(r"`[^`]*`", " CODE ", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    t = re.sub(r"https?://\S+", " LINK ", t)
    t = re.sub(r"[*#>]+|(?<!\w)_+|_+(?!\w)", " ", t)  # Markdown marks; underscores inside code names stay
    return t


def sentences(text: str) -> list[str]:
    """Split text into sentences. Each list item and each line of a list counts as its own sentence."""
    out: list[str] = []
    for line in _clean(text).splitlines():
        line = re.sub(r"^\s*(?:[-+•]|\d+[.)])\s+", "", line)
        line = re.sub(r"\s+", " ", line).strip()
        if not line:
            continue
        # Do not split inside numbers ("3.3 V") or short abbreviations ("e.g.").
        parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])", line)
        out.extend(p.strip() for p in parts if p.strip())
    return out


def word_count(sentence: str) -> int:
    return len(_WORD_RE.findall(sentence))


def explained_abbreviations(glossary: Iterable[dict[str, Any]]) -> set[str]:
    """Abbreviations that the glossary explains: from term names and keywords."""
    found: set[str] = set()
    for term in glossary:
        for tok in re.findall(r"[A-Z][A-Z0-9]{1,7}", str(term.get("term") or "")):
            found.add(tok)
        # Every keyword names a word the term explains ("sda", "vcc"); case does not matter.
        for kw in str(term.get("keywords") or "").split(","):
            kw = kw.strip()
            if re.fullmatch(r"[A-Za-z0-9]{2,8}", kw):
                found.add(kw.upper())
    return found


def lint_text(text: str, kind: str = "description", known_abbr: Iterable[str] = ()) -> list[dict[str, str]]:
    """Return STE warnings for one text. kind: 'instruction' or 'description'."""
    if not isinstance(text, str) or not text.strip():
        return []
    limit = MAX_WORDS_INSTRUCTION if kind == "instruction" else MAX_WORDS_DESCRIPTION
    known = {a.upper() for a in known_abbr} | COMMON_UNITS
    # An abbreviation is explained in the text when brackets follow or come before it: "PCM (protection circuit)".
    cleaned = _clean(text)
    for m in re.finditer(r"([A-Z][A-Z0-9]{1,6})\s*\(([^)]{3,})\)|\(([A-Z][A-Z0-9]{1,6})\)", cleaned):
        known.add((m.group(1) or m.group(3)).upper())
    out: list[dict[str, str]] = []
    seen_abbr: set[str] = set()
    for s in sentences(text):
        short = s if len(s) <= 90 else s[:87] + "..."
        n = word_count(s)
        if n > limit:
            out.append({"rule": "long_sentence", "sentence": short,
                        "fix": f"This sentence has {n} words. Use {limit} words or fewer: write one idea in each sentence."})
        for m in _ING_RE.finditer(s):
            if m.group(1).lower() not in _ING_NOUNS:
                out.append({"rule": "ing_noun", "sentence": short,
                            "fix": f"Do not use '{m.group(1)}' as a noun. Write a full clause, for example 'before you connect'."})
        if kind == "instruction":
            for m in _PASSIVE_RE.finditer(s):
                out.append({"rule": "passive", "sentence": short,
                            "fix": f"Use the active voice in instructions: say who does the action ('{m.group(0)}')."})
        for m in _ABBR_RE.finditer(s):
            tok = m.group(1)
            base = tok[:-1] if tok.endswith("s") and tok[:-1].isupper() else tok
            # Part numbers and pin names with digits (ESP32, LM35, A0) are names, not abbreviations.
            if base.upper() in known or base in CAPS_WORDS or base in WELL_KNOWN or base in seen_abbr or base in ("CODE", "LINK") or any(c.isdigit() for c in base):
                continue
            seen_abbr.add(base)
            out.append({"rule": "abbreviation", "sentence": short,
                        "fix": f"Explain '{base}' the first time you use it, for example '{base} (what it means)', or add a glossary term for it."})
    return out


def lint_fields(args: Any, known_abbr: Iterable[str] = (), path: str = "") -> list[dict[str, str]]:
    """Check every text field (by field name) in an MCP write, also inside lists and objects."""
    known = set(known_abbr)
    out: list[dict[str, str]] = []
    if isinstance(args, dict):
        for k, v in args.items():
            p = f"{path}.{k}" if path else str(k)
            if isinstance(v, str) and k in TEXT_FIELDS:
                kind = "instruction" if k in INSTRUCTION_FIELDS else "description"
                for w in lint_text(v, kind, known):
                    out.append({"field": p, **w})
            elif isinstance(v, (dict, list)) and k not in ("electrical_facts", "code_source", "specs"):
                out.extend(lint_fields(v, known, p))
    elif isinstance(args, list):
        for i, v in enumerate(args[:200]):
            out.extend(lint_fields(v, known, f"{path}[{i}]"))
    return out
