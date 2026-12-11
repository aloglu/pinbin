"""Board pin data, read only from a part's electrical_facts.

Pinbin never stores board facts in code. A board's pins, default bus pins, built-in LED and
code-language support come from the part's data, which the AI assistant fills (through MCP)
from the maker's official pin map, with `sources` and an `unverified` list.

If a board has no `pins` list, `board_spec()` returns None. Callers must then tell the user
that Pinbin cannot check the pins, instead of guessing.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

# Structural vocabulary only (what each pin is for), not facts about any board.
PIN_KINDS = ("pwr", "v33", "gnd", "io", "inp", "strap", "ser", "ctrl", "nc")
PIN_SIDES = ("L", "R")
# Pin kinds whose label can appear more than once on one board (GND, 3V3, 5V, VIN, NC ...).
REPEATABLE_PIN_KINDS = ("gnd", "pwr", "v33", "nc")
# What a pin does in a circuit, from the part's official pinout (structure, not a fact about any part).
PIN_ROLES = (
    "uart_tx", "uart_rx", "i2c_sda", "i2c_scl", "spi_sck", "spi_mosi", "spi_miso", "spi_cs",
    "backlight", "battery_pos", "battery_neg", "load_pos", "load_neg",
)
CODE_LANGUAGES = ("arduino", "micropython")
# How a board accepts a program (structure; which one applies comes from the board's official page):
#   auto            plug in USB and upload
#   hold_boot_plug  hold the boot button while you plug in USB, then release it
#   double_reset    press the reset button two times quickly
#   hold_boot_reset hold the boot button, press and release reset, then release the boot button
UPLOAD_MODES = ("auto", "hold_boot_plug", "double_reset", "hold_boot_reset")
# How MicroPython goes onto the board: copy a UF2 file to the USB drive it shows, or let Thonny install it.
MPY_INSTALL = ("uf2", "thonny")
MPY_ADC_READ = ("read_u16", "read")

_TOKEN_RE = re.compile(r"^[A-Z0-9_.+\-]{1,16}$")
_PREFIX_RE = re.compile(r"^[A-Z]{0,6}$")


def _token(v: Any) -> str:
    s = str(v or "").strip().upper()
    return s if _TOKEN_RE.match(s) else ""


def normalize_board_facts(raw: dict[str, Any]) -> dict[str, Any]:
    """Validate the board-pin part of electrical_facts. Returns only clean keys."""
    clean: dict[str, Any] = {}

    pins_raw = raw.get("pins")
    if isinstance(pins_raw, list):
        pins: list[dict[str, Any]] = []
        # A board can repeat a power or ground label (for example eight GND pins). Each copy is a real header
        # position, and the breadboard view and pinout drawing place pins by their order in this list, so every copy
        # is kept. A repeated signal label, or a repeat with a different kind, is a mistake: it is not saved, and the
        # write reports it.
        first_kind: dict[str, str] = {}
        for p in pins_raw[:80]:
            if not isinstance(p, dict):
                continue
            label = _token(p.get("label"))
            if not label:
                continue
            pin: dict[str, Any] = {"label": label}
            gpio = _token(p.get("gpio"))
            if gpio and gpio != label:
                pin["gpio"] = gpio
            also_raw = p.get("also")
            if isinstance(also_raw, list):
                also = [t for t in (_token(a) for a in also_raw[:6]) if t and t not in (label, gpio)]
                if also:
                    pin["also"] = list(dict.fromkeys(also))
            side = str(p.get("side") or "").strip().upper()
            if side in PIN_SIDES:
                pin["side"] = side
            # A pin's type is a safety fact (a power pin shown as "free to use" is dangerous):
            # a pin with a missing or unknown type is not saved, and the write reports it.
            kind = str(p.get("kind") or "").strip().lower()
            if kind not in PIN_KINDS:
                continue
            if label in first_kind and (first_kind[label] != kind or kind not in REPEATABLE_PIN_KINDS):
                continue
            first_kind[label] = kind
            pin["kind"] = kind
            role = str(p.get("role") or "").strip().lower()
            if role in PIN_ROLES:
                pin["role"] = role
            note = str(p.get("note") or "").strip()[:240]
            if note:
                pin["note"] = note
            for flag in ("adc", "wake", "pad"):
                if isinstance(p.get(flag), bool) and p.get(flag):
                    pin[flag] = True
            pins.append(pin)
        if pins:
            clean["pins"] = pins

    usb = str(raw.get("usb") or "").strip().lower()
    if usb in ("top", "bottom"):
        clean["usb"] = usb

    if "pin_prefix" in raw:
        pref = str(raw.get("pin_prefix") or "").strip().upper()
        if _PREFIX_RE.match(pref):
            clean["pin_prefix"] = pref

    for bus_key, roles in (("i2c_default", ("sda", "scl")), ("spi_default", ("sck", "miso", "mosi", "cs"))):
        bus_raw = raw.get(bus_key)
        if isinstance(bus_raw, dict):
            bus = {r: _token(bus_raw.get(r)) for r in roles}
            bus = {r: v for r, v in bus.items() if v}
            if bus:
                clean[bus_key] = bus

    led = str(raw.get("builtin_led") or "").strip()
    if led.lower() == "none":
        clean["builtin_led"] = "none"
    elif _token(led):
        clean["builtin_led"] = _token(led)

    langs = raw.get("languages")
    if isinstance(langs, list):
        ok = [str(x).strip().lower() for x in langs if str(x).strip().lower() in CODE_LANGUAGES]
        if ok:
            clean["languages"] = list(dict.fromkeys(ok))

    for bool_key in ("wire_begin_pins", "spi_begin_pins"):
        if isinstance(raw.get(bool_key), bool):
            clean[bool_key] = raw[bool_key]

    mpy = str(raw.get("mpy_adc_read") or "").strip().lower()
    if mpy in MPY_ADC_READ:
        clean["mpy_adc_read"] = mpy

    # Distance between the two pin rows, in breadboard holes (0.1 inch), from the maker's drawing.
    if raw.get("header_spacing") not in (None, ""):
        try:
            hs = int(raw["header_spacing"])
            if 2 <= hs <= 20 and float(raw["header_spacing"]) == hs:
                clean["header_spacing"] = hs
        except (TypeError, ValueError):
            pass

    # How to upload a program (see UPLOAD_MODES); names and links exactly as on the maker's page.
    for key, limit in (("arduino_board", 60), ("arduino_core", 80)):
        val = re.sub(r"\s+", " ", str(raw.get(key) or "")).strip()
        if val and len(val) <= limit and re.fullmatch(r"[\w .:/()+\-]+", val):
            clean[key] = val
    for key in ("arduino_core_url", "micropython_url"):
        url = str(raw.get(key) or "").strip()
        if re.fullmatch(r"https?://\S{3,300}", url):
            clean[key] = url
    # Code libraries that a part needs (any part, not only boards), names exactly as the maker gives them.
    lib = re.sub(r"\s+", " ", str(raw.get("arduino_library") or "")).strip()
    if lib and len(lib) <= 60 and re.fullmatch(r"[\w .+\-]+", lib):
        clean["arduino_library"] = lib
    hdr = str(raw.get("arduino_header") or "").strip()
    if re.fullmatch(r"[\w./\-]{1,60}\.h", hdr):
        clean["arduino_header"] = hdr
    drv = str(raw.get("micropython_driver") or "").strip()
    if re.fullmatch(r"[\w\-]{1,40}\.py", drv):
        clean["micropython_driver"] = drv
    durl = str(raw.get("micropython_driver_url") or "").strip()
    if re.fullmatch(r"https?://\S{3,300}", durl):
        clean["micropython_driver_url"] = durl
    mode = str(raw.get("upload_mode") or "").strip().lower()
    if mode in UPLOAD_MODES:
        clean["upload_mode"] = mode
    if _token(raw.get("boot_button")):
        clean["boot_button"] = _token(raw.get("boot_button"))
    mpy = str(raw.get("micropython_install") or "").strip().lower()
    if mpy in MPY_INSTALL:
        clean["micropython_install"] = mpy

    # Which Wokwi virtual board stands in for this board in the Wokwi export (see app/wokwi.py).
    wb = str(raw.get("wokwi_board") or "").strip().lower()
    if re.fullmatch(r"[a-z0-9][a-z0-9-]{2,47}", wb):
        clean["wokwi_board"] = wb

    if raw.get("adc_bits") not in (None, ""):
        try:
            bits = int(raw["adc_bits"])
            if 6 <= bits <= 24:
                clean["adc_bits"] = bits
        except (TypeError, ValueError):
            pass

    return clean


@dataclass
class BoardSpec:
    title: str
    pins: list[dict[str, Any]]
    alias_map: dict[str, str] = field(default_factory=dict)
    valid_pins: set[str] = field(default_factory=set)
    input_only: set[str] = field(default_factory=set)
    strap: set[str] = field(default_factory=set)
    serial: set[str] = field(default_factory=set)
    adc: set[str] = field(default_factory=set)
    wake: set[str] = field(default_factory=set)
    power: set[str] = field(default_factory=set)
    pin_prefix: str | None = None
    default_i2c: tuple[str, str] | None = None
    default_spi: tuple[str, str, str] | None = None
    builtin_led: str | None = None  # canonical pin; "" = board says it has none; None = not stated
    languages: tuple[str, ...] = ()
    wire_begin_pins: bool | None = None
    spi_begin_pins: bool | None = None
    mpy_adc_read: str | None = None
    adc_bits: int | None = None
    sources: list[str] = field(default_factory=list)
    unverified: list[str] = field(default_factory=list)

    pins_found: bool = False

    @property
    def verified(self) -> bool:
        return self.pins_found and bool(self.sources) and "pins" not in self.unverified


def item_facts(item: dict[str, Any] | None) -> dict[str, Any]:
    if not item:
        return {}
    f = item.get("electrical_facts") or item.get("facts") or {}
    return f if isinstance(f, dict) else {}


def board_spec(item: dict[str, Any] | None) -> BoardSpec | None:
    """Build a BoardSpec from a board part's data, or None if the data has no pin list."""
    f = item_facts(item)
    pins = f.get("pins")
    if not isinstance(pins, list) or not pins:
        return None
    title = str((item or {}).get("label") or (item or {}).get("name") or "this board")
    spec = BoardSpec(title=title, pins=pins)

    for p in pins:
        label = str(p.get("label") or "").upper()
        if not label:
            continue
        canon = str(p.get("gpio") or label).upper()
        names = {label, canon, *[str(a).upper() for a in (p.get("also") or [])]}
        for n in names:
            spec.alias_map[n] = canon
        spec.valid_pins.add(canon)
        kind = p.get("kind") or "io"
        if kind == "inp":
            spec.input_only.add(canon)
        elif kind == "strap":
            spec.strap.add(canon)
        elif kind == "ser":
            spec.serial.add(canon)
        elif kind in ("pwr", "v33", "gnd"):
            spec.power.add(canon)
        if p.get("adc"):
            spec.adc.add(canon)
        if p.get("wake"):
            spec.wake.add(canon)

    # Older data may list strap / wake pins separately; treat them as the same facts.
    for key, target in (("strap", spec.strap), ("wake", spec.wake)):
        for raw in f.get(key) or []:
            c = spec.alias_map.get(str(raw).upper())
            if c:
                target.add(c)

    pref = f.get("pin_prefix")
    spec.pin_prefix = str(pref).upper() if isinstance(pref, str) else None

    i2c = f.get("i2c_default") or {}
    sda, scl = spec.alias_map.get(str(i2c.get("sda") or "").upper()), spec.alias_map.get(str(i2c.get("scl") or "").upper())
    if sda and scl:
        spec.default_i2c = (sda, scl)
    spi = f.get("spi_default") or {}
    sck = spec.alias_map.get(str(spi.get("sck") or "").upper())
    miso = spec.alias_map.get(str(spi.get("miso") or "").upper())
    mosi = spec.alias_map.get(str(spi.get("mosi") or "").upper())
    if sck and miso and mosi:
        spec.default_spi = (sck, miso, mosi)

    led = f.get("builtin_led")
    if led == "none":
        spec.builtin_led = ""
    elif led:
        spec.builtin_led = spec.alias_map.get(str(led).upper())

    spec.languages = tuple(f.get("languages") or ())
    spec.wire_begin_pins = f.get("wire_begin_pins") if isinstance(f.get("wire_begin_pins"), bool) else None
    spec.spi_begin_pins = f.get("spi_begin_pins") if isinstance(f.get("spi_begin_pins"), bool) else None
    spec.mpy_adc_read = f.get("mpy_adc_read") or None
    spec.adc_bits = f.get("adc_bits") if isinstance(f.get("adc_bits"), int) else None
    check = (item or {}).get("source_check") or {}
    spec.pins_found = bool(check.get("read") and not check.get("stale") and (check.get("facts") or {}).get("pins") == "found")
    spec.sources = list(f.get("sources") or [])
    spec.unverified = list(f.get("unverified") or [])
    return spec


def normalize_pin(raw_token: Any, spec: BoardSpec | None) -> str | None:
    """Map a pin token from wiring or code to the board's canonical pin name, using only its data.

    Without a spec, return the cleaned token unchanged: Pinbin cannot translate it.
    """
    tok = str(raw_token or "").strip().strip("'\"").upper()
    if not tok:
        return None
    if spec is None:
        return tok
    if tok in spec.alias_map:
        return spec.alias_map[tok]
    if tok == "LED_BUILTIN":
        return spec.builtin_led or None
    if tok in ("SDA", "SCL") and spec.default_i2c:
        return spec.default_i2c[0 if tok == "SDA" else 1]
    if re.fullmatch(r"\d{1,3}", tok) and spec.pin_prefix is not None:
        cand = f"{spec.pin_prefix}{int(tok)}"
        return spec.alias_map.get(cand, cand)
    return tok


def pin_literal(canonical_pin: str, language: str) -> str:
    """Write a canonical pin name as a code literal (language syntax only, no board facts)."""
    p = canonical_pin.upper()
    if language == "arduino" and re.fullmatch(r"A\d+", p):
        return p
    m = re.fullmatch(r"(?:GPIO|GP|D|IO)?(\d+)", p)
    if m:
        return m.group(1)
    return f'"{p}"'
