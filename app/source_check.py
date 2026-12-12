"""Source check: is each fact of a part really written on its source pages?

Pinbin opens each URL in electrical_facts.sources (web page, PDF datasheet, or a zip archive such as an official
Fritzing part, whose text files are read), reads the text, and looks for each
value with its unit, for example "3.3 V", "500 mAh", "0x3C", or a pin label as a whole word.

Result per fact: "found", "not_found" or "not_checkable" (for example a yes/no fact, or a fact that Pinbin derives).
"found" only means that the value is on the page. It does not prove that the value belongs to this exact part:
the user still compares the real part with its pinout before power is connected.
"""
from __future__ import annotations

import asyncio
import hashlib
import io
import json
import re
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable

MAX_SOURCE_BYTES = 15 * 1024 * 1024
MAX_PDF_PAGES = 80
# Zip archives (for example a Fritzing part .fzpz inside a .zip): limits against very large or deeply nested files.
MAX_ZIP_MEMBERS = 50
MAX_ZIP_DEPTH = 2
ZIP_TEXT_SUFFIXES = (".fzp", ".xml", ".svg", ".txt", ".csv", ".md", ".html", ".htm")
ZIP_ARCHIVE_SUFFIXES = (".zip", ".fzpz", ".fzbz")

VOLT_KEYS = ("io", "vout", "battery_min_v", "battery_max_v")
CURRENT_KEYS = ("ma", "usb_total_ma", "battery_total_ma", "board_3v3_ma", "reg_ma", "charge_ma", "max_charge_ma")
TEXT_KEYS = ("arduino_board", "arduino_core", "boot_button", "arduino_library", "arduino_header", "micropython_driver")
NOT_CHECKABLE = {
    "evidence", "kind", "hazards", "sources", "unverified", "logic", "protected", "power_path", "color", "wokwi_part", "glyph",
    "wokwi_board", "pin_prefix", "languages", "wire_begin_pins", "spi_begin_pins", "mpy_adc_read", "adc_bits", "usb",
    "headers", "header_spacing", "bb_rows", "bb_rails", "upload_mode", "micropython_install", "pairs", "arduino_core_url",
    "micropython_url", "micropython_driver_url",
}


# These claims can make a battery or regulator check appear safe. A value alone is not evidence.
REVIEW_CONTEXT = {
    "protected": r"\b(?:protection|protected|unprotected|PCM|BMS)\b",
    "power_path": r"\b(?:power[ -]?path|load[ -]?sharing|power multiplex(?:er|ing))\b",
    "charge_ma": r"\bcharg(?:e|ing) current\b",
    "max_charge_ma": r"\bmax(?:imum)?\.?\s+charg(?:e|ing) current\b|\bcharg(?:e|ing) current\s*\(?max(?:imum)?\b",
    "reg_ma": r"\b(?:regulator|LDO|current for 3[.,]3\s*V pin)\b",
}


def clean_evidence(raw: Any) -> dict[str, dict[str, Any]]:
    """Bind the quotation to the exact claim, including its value, across partial updates."""
    if not isinstance(raw, dict):
        return {}
    clean = {}
    for key in REVIEW_CONTEXT:
        entry = raw.get(key)
        if not isinstance(entry, dict):
            continue
        url, quote, value = entry.get("source"), entry.get("quote"), entry.get("value")
        if not isinstance(url, str) or not re.fullmatch(r"https?://\S{1,292}", url):
            continue
        if not isinstance(quote, str) or not 1 <= len(quote.strip()) <= 400:
            continue
        if key in ("protected", "power_path"):
            if not isinstance(value, bool):
                continue
        elif type(value) not in (int, float) or not 0 < value <= 10000:
            continue
        clean[key] = {"source": url, "quote": quote.strip(), "value": value}
    return clean


def _quote_matches(text: str, quote: str, value: bool | float) -> bool:
    """Reject obvious contradictions around a yes/no claim, even if the quote omits the negative."""
    pattern = rf"(?<!\w){re.escape(quote)}(?!\w)"
    for page in text.split("\f"):
        line = " ".join(page.split())
        match = re.search(pattern, line)
        if not match:
            continue
        if isinstance(value, bool):
            before = re.split(r"[.!?;]", line[:match.start()])[-1]
            after = "" if quote.endswith((".", "!", "?", ";")) else re.split(r"[.!?;]", line[match.end():], maxsplit=1)[0]
            negative = _has(before + quote + after,
                            r"\b(?:no|not|without|unprotected|absent|unsupported|disabled|false|none|lacks?)\b")
            if negative == value:
                return False
        return True
    return False


def _review(facts: dict[str, Any], texts: dict[str, str | None]) -> dict[str, str]:
    """'quoted' is a text match only. Pinbin cannot decide what the maker meant."""
    entries = clean_evidence(facts.get("evidence"))
    review = {}
    for key in REVIEW_CONTEXT:
        if key not in facts:
            continue
        entry = entries.get(key)
        if key in (facts.get("unverified") or []):
            review[key] = "unverified"
        elif not entry or entry["value"] != facts[key]:
            review[key] = "missing"
        else:
            url = entry["source"]
            text = texts.get(url) if url in (facts.get("sources") or []) else None
            quote = " ".join(entry["quote"].split())
            matched = text and _has(quote, REVIEW_CONTEXT[key]) and _quote_matches(text, quote, entry["value"])
            if key in CURRENT_KEYS:
                # A nearby but unrelated rating must not supply the current.
                label = re.search(REVIEW_CONTEXT[key], quote, re.I)
                tail = quote[label.end():] if label else ""
                prefix = r"^[\s:|=()]*(?:output current[\s:|=()]*)?"
                matched = matched and _has(tail, prefix + _current_pattern(facts[key]))
            review[key] = "quoted" if matched else "mismatch"
    return review


def facts_hash(facts: dict[str, Any] | None) -> str:
    return hashlib.sha1(b"source-evidence-v5:" + json.dumps(facts or {}, sort_keys=True).encode()).hexdigest()[:16]


def _num_pattern(v: float) -> str:
    """A number as it can appear on a page: 3.3 / 3,3 ; 5 / 5.0 ; 1000 / 1,000 / 1 000."""
    if float(v).is_integer():
        n = str(int(v))
        if len(n) > 3:
            n = n[:-3] + r"[,. ]?" + n[-3:]
        return rf"{n}(?:[.,]0+)?"
    whole, frac = f"{v:g}".split(".")
    return rf"{whole}[.,]{frac}0*"


def _has(corpus: str, pattern: str) -> bool:
    return re.search(pattern, corpus, re.IGNORECASE) is not None


def _volt(corpus: str, v: float) -> bool:
    n = _num_pattern(v)
    alt = ""
    if not float(v).is_integer():
        whole, frac = f"{v:g}".split(".")
        alt = rf"|(?<![\w.]){whole}v{frac}(?!\d)"  # "3V3"
    return _has(corpus, rf"(?<![\w.,]){n}\s*(?:v|volts?)\b{alt}")


def _volt_range(corpus: str, lo: float, hi: float) -> bool:
    """A range with one unit at the end: "7-12V", "7 - 12 V", "1.8 to 5.5 V", "2.3 V ~ 3.6 V"."""
    sep = r"\s*(?:v\s*)?(?:-|–|—|to|~|∼)\s*"
    return _has(corpus, rf"(?<![\w.,]){_num_pattern(lo)}{sep}{_num_pattern(hi)}\s*(?:v|volts?)\b")


def _current_pattern(v: float) -> str:
    """Match the whole current, never a suffix of a larger number or a capacity in amp-hours."""
    units = rf"{_num_pattern(v)}\s*(?:ma|milliamps?|milliamperes?)"
    if v >= 100:
        units += rf"|{_num_pattern(v / 1000)}\s*a"
    return rf"(?:{units})\b(?![\s·⋅*-]*(?:h|hrs?|hours?)\b)"


def _milliamp(corpus: str, v: float) -> bool:
    return _has(corpus, r"(?<![\w.,])(?<!\d\s)" + _current_pattern(v))


def _word(corpus: str, token: str) -> bool:
    return _has(corpus, rf"(?<![\w]){re.escape(token)}(?![\w])")


def _paired(text: str, left: str, right: str) -> bool:
    # Preserve row boundaries. A label in the next row may name another pin.
    return _has(text, rf"(?<!\w){re.escape(left)}(?!\w)[ \t|:=/()→-]+{re.escape(right)}(?!\w)")


def _pin_voltage(text: str, pin: str, value: Any) -> bool:
    lo, hi = value if isinstance(value, list) else (value, value)
    number = _num_pattern(lo)
    if lo != hi:
        number += rf"[ \t]*(?:v[ \t]*)?(?:-|–|—|to|~|∼)[ \t]*{_num_pattern(hi)}"
    return _has(text, rf"(?<!\w){re.escape(pin)}(?!\w)[ \t|:=/()→]+{number}[ \t]*(?:v|volts?)\b")


def _check_page(facts: dict[str, Any], text: str) -> dict[str, str]:
    corpus = re.sub(r"\s+", " ", text)
    out: dict[str, str] = {}
    for key, val in facts.items():
        if key in NOT_CHECKABLE or val in (None, "", [], {}):
            continue
        ok: bool | None = None
        if key == "vin" and isinstance(val, list) and len(val) == 2:
            # A limit in a warning or a second specification is not a range.
            lo, hi = val
            ok = _volt(text, lo) if lo == hi else _volt_range(text, lo, hi)
        elif key in VOLT_KEYS and isinstance(val, (int, float)):
            ok = _volt(corpus, val)
        elif key in CURRENT_KEYS and isinstance(val, (int, float)):
            ok = _milliamp(corpus, val)
        elif key == "mah" and isinstance(val, (int, float)):
            ok = _has(corpus, rf"(?<![\w.,]){_num_pattern(val)}\s*mah\b")
        elif key == "i2c" and isinstance(val, str):
            hexd = val[2:].lstrip("0") or "0"
            ok = _has(corpus, rf"0x0*{hexd}\b") or _has(corpus, rf"(?<![\w]){hexd}h\b")
        elif key in TEXT_KEYS and isinstance(val, str):
            ok = _has(corpus, re.escape(val))
        elif key == "interfaces" and isinstance(val, list):
            ok = all(_word(corpus, str(i)) for i in val)
        elif key in ("strap", "wake") and isinstance(val, list):
            ok = all(_word(corpus, str(i)) for i in val)
        elif key in ("out", "power") and isinstance(val, dict):
            ok = all(_pin_voltage(text, pin, v) for pin, v in val.items())
        elif key in ("i2c_default", "spi_default") and isinstance(val, dict):
            ok = (all(_paired(text, role, pin) for role, pin in val.items())
                  or all(_paired(text, pin, role) for role, pin in val.items()))
        elif key == "builtin_led" and isinstance(val, str):
            ok = None if val.lower() == "none" else _paired(text, "LED", val) or _paired(text, val, "LED")
        elif key == "pins" and isinstance(val, list):
            ok = all(isinstance(pin, dict) and bool(pin.get("label")) and _word(text, pin["label"])
                     and (not pin.get("gpio") or _paired(text, pin["label"], pin["gpio"])) for pin in val)
        out[key] = "not_checkable" if ok is None else ("found" if ok else "not_found")
    return out


def check_facts(facts: dict[str, Any], texts: dict[str, str | None]) -> dict[str, Any]:
    """A complete match must come from one document. Keep the matching URLs for review."""
    pages = {url: text for url, text in texts.items() if text and text.strip()}
    results = ((url, _check_page(facts, page)) for url, text in pages.items()
               for page in text.split("\f") if page.strip())
    out = {}
    matches: dict[str, list[str]] = {}
    for url, result in results:
        for key, status in result.items():
            if status == "found" and url not in matches.get(key, []):
                matches.setdefault(key, []).append(url)
            out[key] = "found" if key in matches else status
    missing = []
    if pages:
        for pin in facts.get("pins") or []:
            if isinstance(pin, dict):
                for token in (pin.get("label"), pin.get("gpio")):
                    if token and token not in missing and not any(_word(t, token) for t in pages.values()):
                        missing.append(token)
    return {"facts": out, "missing_pins": missing, "read": bool(pages), "matches": matches}


def zip_text(body: bytes, depth: int = 0) -> str:
    """Text of the text files and PDF files in a zip archive, and of archives inside it (up to MAX_ZIP_DEPTH).

    Markup tags are removed, so a Fritzing pin description like <description>GP0/UART0 TX</description> gives
    "GP0/UART0 TX". At most MAX_ZIP_MEMBERS files and MAX_SOURCE_BYTES of unpacked data are read.
    """
    import zipfile

    parts: list[str] = []
    budget = MAX_SOURCE_BYTES
    with zipfile.ZipFile(io.BytesIO(body)) as zf:
        for info in zf.infolist()[:MAX_ZIP_MEMBERS]:
            name = info.filename.lower()
            if info.is_dir() or info.file_size > budget:
                continue
            if name.endswith(ZIP_ARCHIVE_SUFFIXES):
                if depth >= MAX_ZIP_DEPTH:
                    continue
                data = zf.read(info)
                budget -= len(data)
                parts.append(zip_text(data, depth + 1))
            elif name.endswith(ZIP_TEXT_SUFFIXES) or name.endswith(".pdf"):
                data = zf.read(info)
                budget -= len(data)
                if name.endswith(".pdf"):
                    parts.append(page_text("application/pdf", data))
                else:
                    parts.append(re.sub(r"<[^>]+>", " ", data.decode("utf-8", errors="replace")))
    return "\f".join(p for p in parts if p)


def page_text(content_type: str, body: bytes) -> str:
    """Readable text of a web page, a PDF file, or a zip archive (see zip_text)."""
    if body[:4] == b"PK\x03\x04":
        return zip_text(body)
    if content_type == "application/pdf" or body[:5] == b"%PDF-":
        import logging

        from pypdf import PdfReader

        logging.getLogger("pypdf").setLevel(logging.ERROR)  # font warnings of real datasheets are noise in the log

        reader = PdfReader(io.BytesIO(body))
        return "\f".join((page.extract_text() or "") for page in reader.pages[:MAX_PDF_PAGES])
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(body, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    for row in soup.find_all(["tr", "p", "br", "li"]):
        row.insert_before("\n")
        row.insert_after("\n")
    return soup.get_text(" ")


async def fetch_source_text(url: str) -> tuple[str | None, str]:
    """(text, error). Uses the SSRF-safe fetcher of app/scraper.py."""
    import httpx

    from app.scraper import REQUEST_TIMEOUT_SEC, USER_AGENT, ScrapeError, _safe_fetch_bytes

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(REQUEST_TIMEOUT_SEC, connect=REQUEST_TIMEOUT_SEC),
            follow_redirects=False,
            headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/pdf,*/*;q=0.8"},
            trust_env=False,
        ) as client:
            _final, ctype, body = await _safe_fetch_bytes(client, url, MAX_SOURCE_BYTES)
        text = await asyncio.to_thread(page_text, ctype, body)
        return (text, "") if text.strip() else (None, "The page has no readable text.")
    except ScrapeError as exc:
        return None, str(exc)
    except Exception as exc:  # a broken PDF or page must not stop the check of the other sources
        return None, f"Could not read the page ({exc.__class__.__name__})."


async def run_source_check(
    facts: dict[str, Any], fetch: Callable[[str], Awaitable[tuple[str | None, str]]] | None = None
) -> dict[str, Any]:
    """Fetch every source and check the facts. `fetch` (or this module's fetch_source_text) can be replaced in tests."""
    fetch = fetch or globals()["fetch_source_text"]
    sources = [s for s in (facts.get("sources") or []) if isinstance(s, str)][:8]
    texts: dict[str, str | None] = {}
    results = []
    for url in sources:
        text, err = await fetch(url)
        texts[url] = text
        results.append({"url": url, "ok": text is not None, "error": err})
    check = check_facts(facts, texts)
    check["review"] = _review(facts, texts)
    return {
        "checked_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "facts_hash": facts_hash(facts),
        "sources": results,
        **check,
    }


def summary_text(check: dict[str, Any]) -> str:
    """One plain sentence for the assistant and the user."""
    if not check.get("sources"):
        return "The part data has no sources, so Pinbin cannot check its facts."
    if not check.get("read"):
        return "Pinbin could not read any source page. Check that each link opens the maker's page or datasheet."
    found = [k for k, v in check["facts"].items() if v == "found"]
    missing = [k for k, v in check["facts"].items() if v == "not_found"]
    text = f"{len(found)} of {len(found) + len(missing)} values match the text on a source page."
    if missing:
        text += f" Not found: {', '.join(missing)}. Check each one on the maker's page, then fix it or add it to electrical_facts.unverified."
    if check.get("missing_pins"):
        text += f" Pin names not on the pages: {', '.join(check['missing_pins'][:12])}."
    for key, result in check.get("review", {}).items():
        if result == "quoted":
            text += f" Check what the quote for {key} means for this part."
        else:
            text += f" Check the evidence for {key} ({result}). Keep power off."
    return text + " A text match does not prove that the part or the value is correct."
