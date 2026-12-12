"""Project firmware code analysis, pin-to-wiring verification, and starter code generation.

Shared by REST API endpoints and MCP tools so the web UI and AI assistants always
produce identical pin checks, net mappings, and starter sketches.
"""
from __future__ import annotations

import re
from typing import Any

from app.circuit import circuit_findings, conductors
from app.boards import BoardSpec, board_spec, normalize_pin, pin_literal
from app.part_facts import SERIES_KINDS, part_kind, pin_kind, pin_role

CODE_LANGUAGES = ("arduino", "micropython")
MAX_CODE_CHARS = 200_000

POWER_PIN_NAMES = {
    "5V", "3V3", "3.3V", "VIN", "VBUS", "VSYS", "GND", "AGND",
    "VCC", "BAT", "BAT+", "BAT-", "EN", "RUN", "RESET", "IOREF", "AREF", "3V3_EN", "ADC_VREF",
}


def find_project_mcu(project: dict[str, Any]) -> dict[str, Any] | None:
    items = project.get("items") or []
    for it in items:
        if str(it.get("role") or "").lower() == "mcu":
            return it
    for it in items:
        if str(it.get("category") or "") == "Microcontrollers":
            return it
    return items[0] if items else None


def default_language_for_project(project: dict[str, Any]) -> str:
    saved = str(project.get("code_language") or "").strip().lower()
    if saved in CODE_LANGUAGES:
        return saved
    spec = board_spec(find_project_mcu(project))
    if spec and spec.languages:
        return spec.languages[0]
    return "arduino"


def expand_pin_tokens(pin_str: str) -> list[str]:
    raw = (pin_str or "").strip()
    if not raw:
        return []
    m = re.match(r"^(GPIO|GP|D|A)(\d+(?:/\d+)+)$", raw, re.IGNORECASE)
    if m:
        prefix = m.group(1).upper()
        return [f"{prefix}{num}" for num in m.group(2).split("/")]
    return [tok.strip().upper() for tok in re.split(r"[,/]", raw) if tok.strip()]


def normalize_pin_name(raw_token: str, spec: BoardSpec | None) -> str | None:
    """Normalize a pin token (e.g. '8', 'GPIO8', 'D4', 'LED_BUILTIN') using only the board's data."""
    tok = str(raw_token or "").strip().strip("'\"").upper()
    if not tok:
        return None
    if tok in POWER_PIN_NAMES:
        return tok
    norm = normalize_pin(tok, spec)
    if spec is None:
        # No verified pin list: accept only tokens that look like pin names; never translate them.
        return norm if norm and re.fullmatch(r"(?:GPIO|GP|D|A|IO)?\d{1,3}", norm) else None
    return norm


def _pin_number_literal(canonical_pin: str, language: str) -> str:
    """Convert canonical pin name to a code literal (language syntax only)."""
    return pin_literal(canonical_pin, language)


def _strip_comments_preserve_lines(code: str, language: str) -> list[str]:
    """Strip comments while preserving exact 1-based line indices."""
    if language == "micropython":
        out: list[str] = []
        in_triple: str | None = None
        for line in code.splitlines():
            buf: list[str] = []
            i = 0
            n = len(line)
            in_str: str | None = None
            while i < n:
                ch = line[i]
                if in_triple:
                    if line[i : i + 3] == in_triple:
                        in_triple = None
                        i += 3
                    else:
                        i += 1
                    continue
                if in_str:
                    buf.append(ch)
                    if ch == "\\" and i + 1 < n:
                        buf.append(line[i + 1])
                        i += 2
                        continue
                    if ch == in_str:
                        in_str = None
                    i += 1
                    continue
                if line[i : i + 3] in ('"""', "'''"):
                    in_triple = line[i : i + 3]
                    i += 3
                    continue
                if ch in ('"', "'"):
                    in_str = ch
                    buf.append(ch)
                    i += 1
                    continue
                if ch == "#":
                    break
                buf.append(ch)
                i += 1
            out.append("".join(buf))
        return out

    # Arduino C / C++
    out_c: list[str] = []
    in_block = False
    for line in code.splitlines():
        buf = []
        i = 0
        n = len(line)
        in_str = None
        while i < n:
            ch = line[i]
            if in_block:
                if line[i : i + 2] == "*/":
                    in_block = False
                    i += 2
                else:
                    i += 1
                continue
            if in_str:
                buf.append(ch)
                if ch == "\\" and i + 1 < n:
                    buf.append(line[i + 1])
                    i += 2
                    continue
                if ch == in_str:
                    in_str = None
                i += 1
                continue
            if line[i : i + 2] == "/*":
                in_block = True
                i += 2
                continue
            if line[i : i + 2] == "//":
                break
            if ch in ('"', "'"):
                in_str = ch
                buf.append(ch)
                i += 1
                continue
            buf.append(ch)
            i += 1
        out_c.append("".join(buf))
    return out_c


def _extract_symbols(clean_lines: list[str], language: str, spec: BoardSpec | None) -> dict[str, tuple[str, int]]:
    """Extract pin constant definitions: symbol -> (canonical_pin, line_no)."""
    symbols: dict[str, tuple[str, int]] = {}
    if language == "micropython":
        pat_assign = re.compile(
            r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:const\(\s*)?(\d{1,2}|['\"](?:GP|GPIO|D|A)?\d{1,2}['\"]|['\"]LED['\"])(?:\s*\))?\s*$"
        )
        pat_pin_obj = re.compile(
            r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:machine\.)?Pin\(\s*([^,\)]+)"
        )
        for idx, line in enumerate(clean_lines, start=1):
            m = pat_assign.match(line)
            if m:
                sym, raw_val = m.group(1), m.group(2)
                pin = normalize_pin_name(raw_val, spec)
                if pin:
                    symbols[sym] = (pin, idx)
                continue
            m2 = pat_pin_obj.match(line)
            if m2:
                sym, arg = m2.group(1), m2.group(2).strip()
                pin = symbols[arg][0] if arg in symbols else normalize_pin_name(arg, spec)
                if pin:
                    symbols[sym] = (pin, idx)
        return symbols

    # Arduino C/C++
    pat_define = re.compile(r"^\s*#\s*define\s+([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z0-9_]+)\b")
    pat_const = re.compile(
        r"^\s*(?:static\s+)?(?:const|constexpr)\s+(?:unsigned\s+)?(?:int|uint8_t|int8_t|byte|short|long|auto)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z0-9_]+)\s*;"
    )
    for idx, line in enumerate(clean_lines, start=1):
        m = pat_define.match(line) or pat_const.match(line)
        if m:
            sym, raw_val = m.group(1), m.group(2)
            # Only treat as a pin constant if it looks like a pin name or has a pin-like symbol name
            pin = normalize_pin_name(raw_val, spec)
            if pin:
                symbols[sym] = (pin, idx)
    return symbols


def _resolve_arg_to_pin(arg: str, symbols: dict[str, tuple[str, int]], spec: BoardSpec | None) -> tuple[str | None, str]:
    tok = arg.strip()
    if not tok:
        return None, ""
    # Strip Pin(...) wrapper if present
    m_pin = re.fullmatch(r"(?:machine\.)?Pin\(\s*([^,\)]+)(?:,.*)?\)", tok)
    if m_pin:
        tok = m_pin.group(1).strip()
    if tok in symbols:
        return symbols[tok][0], tok
    pin = normalize_pin_name(tok, spec)
    if pin:
        return pin, tok
    return None, tok


def extract_code_pin_references(
    code_source: str,
    language: str,
    spec: BoardSpec | None,
) -> list[dict[str, Any]]:
    """Extract pin references with 1-based line numbers and usage modes from Arduino or MicroPython code."""
    if not code_source.strip():
        return []
    clean_lines = _strip_comments_preserve_lines(code_source, language)
    symbols = _extract_symbols(clean_lines, language, spec)
    refs: list[dict[str, Any]] = []
    seen_line_pin_mode: set[tuple[int, str, str]] = set()

    def add_ref(line_no: int, raw_arg: str, mode: str) -> None:
        pin, sym = _resolve_arg_to_pin(raw_arg, symbols, spec)
        if not pin or pin in POWER_PIN_NAMES:
            return
        key = (line_no, pin, mode)
        if key in seen_line_pin_mode:
            return
        seen_line_pin_mode.add(key)
        refs.append({"line": line_no, "pin": pin, "symbol": sym, "mode": mode})

    if language == "micropython":
        re_pin = re.compile(r"\b(?:machine\.)?Pin\(\s*([^,\)]+)(?:,\s*([^\)]*))?\)")
        re_pwm = re.compile(r"\b(?:machine\.)?PWM\(\s*((?:machine\.)?Pin\([^\)]+\)|[A-Za-z_][A-Za-z0-9_]*|\d+)")
        re_adc = re.compile(r"\b(?:machine\.)?ADC\(\s*((?:machine\.)?Pin\([^\)]+\)|[A-Za-z_][A-Za-z0-9_]*|\d+)")
        re_kw_pin = re.compile(
            r"\b(sda|scl|sck|mosi|miso|cs|tx|rx)\s*=\s*((?:machine\.)?Pin\([^\)]+\)|[A-Za-z_][A-Za-z0-9_]*|\d+)"
        )
        re_neopixel = re.compile(r"\bNeoPixel\(\s*((?:machine\.)?Pin\([^\)]+\)|[A-Za-z_][A-Za-z0-9_]*)")
        for idx, line in enumerate(clean_lines, start=1):
            for m in re_kw_pin.finditer(line):
                kw = m.group(1).lower()
                mode = "i2c" if kw in ("sda", "scl") else "spi" if kw in ("sck", "mosi", "miso", "cs") else "uart"
                add_ref(idx, m.group(2), mode)
            for m in re_pwm.finditer(line):
                add_ref(idx, m.group(1), "pwm")
            for m in re_adc.finditer(line):
                add_ref(idx, m.group(1), "adc")
            for m in re_neopixel.finditer(line):
                add_ref(idx, m.group(1), "output")
            for m in re_pin.finditer(line):
                arg = m.group(1)
                rest = (m.group(2) or "").upper()
                if "PIN.OUT" in rest or "OPEN_DRAIN" in rest:
                    mode = "output"
                elif "PIN.IN" in rest:
                    mode = "input"
                else:
                    mode = "ref"
                add_ref(idx, arg, mode)
    else:
        # Arduino C / C++
        re_pinmode = re.compile(r"\bpinMode\s*\(\s*([^,\)]+)\s*,\s*([^\)]+)\)")
        re_dwrite = re.compile(r"\bdigitalWrite\s*\(\s*([^,\)]+)\s*,")
        re_dread = re.compile(r"\bdigitalRead\s*\(\s*([^\)]+)\)")
        re_aread = re.compile(r"\banalogRead\s*\(\s*([^\)]+)\)")
        re_awrite = re.compile(r"\b(?:analogWrite|ledcAttach|ledcAttachPin|tone|noTone)\s*\(\s*([^,\)]+)")
        re_attach = re.compile(r"\.\s*attach\s*\(\s*([^,\)]+)")
        re_intr = re.compile(r"\bdigitalPinToInterrupt\s*\(\s*([^\)]+)\)")
        re_wire = re.compile(r"\bWire\d?\s*\.\s*begin\s*\(([^\)]*)\)")
        re_spi = re.compile(r"\bSPI\d?\s*\.\s*begin\s*\(([^\)]*)\)")
        for idx, line in enumerate(clean_lines, start=1):
            for m in re_pinmode.finditer(line):
                mode_arg = m.group(2).upper()
                mode = "output" if "OUTPUT" in mode_arg else "input" if "INPUT" in mode_arg else "ref"
                add_ref(idx, m.group(1), mode)
            for m in re_dwrite.finditer(line):
                add_ref(idx, m.group(1), "output")
            for m in re_dread.finditer(line):
                add_ref(idx, m.group(1), "input")
            for m in re_aread.finditer(line):
                add_ref(idx, m.group(1), "adc")
            for m in re_awrite.finditer(line):
                add_ref(idx, m.group(1), "pwm")
            for m in re_attach.finditer(line):
                add_ref(idx, m.group(1), "pwm")
            for m in re_intr.finditer(line):
                add_ref(idx, m.group(1), "input")
            for m in re_wire.finditer(line):
                args = [a.strip() for a in m.group(1).split(",") if a.strip()]
                if len(args) >= 2:
                    add_ref(idx, args[0], "i2c")
                    add_ref(idx, args[1], "i2c")
                elif not args and spec and spec.default_i2c:
                    for dp in spec.default_i2c:
                        add_ref(idx, dp, "i2c")
            for m in re_spi.finditer(line):
                args = [a.strip() for a in m.group(1).split(",") if a.strip()]
                if args:
                    for a in args[:4]:
                        add_ref(idx, a, "spi")
                elif spec and spec.default_spi:
                    for dp in spec.default_spi:
                        add_ref(idx, dp, "spi")

    # Also include #define / constant lines if the symbol was actually used as a pin
    used_syms = {r["symbol"] for r in refs}
    for sym, (pin, line_no) in symbols.items():
        if sym in used_syms and pin not in POWER_PIN_NAMES:
            add_ref(line_no, sym, "def")

    refs.sort(key=lambda r: (r["line"], r["pin"]))
    return refs


# Simulator control per part type. The type comes from the part's data (electrical_facts.kind), never its name.
SIM_ARCHETYPE_BY_KIND = {
    "display": "display",
    "led": "led",
    "rgb_led": "led",
    "addressable_led": "led",
    "button": "button",
    "switch": "switch",
    "servo": "servo",
    "buzzer": "buzzer",
    "relay": "relay",
    "motor": "relay",
    "motor_driver": "relay",
    "digital_sensor": "digital_sensor",
    "potentiometer": "analog",
    "analog_sensor": "analog",
}


def detect_sim_archetype(item: dict[str, Any] | None) -> str:
    """Pinbin live simulator widget for a project part, from its data kind ('generic' if unknown)."""
    return SIM_ARCHETYPE_BY_KIND.get(part_kind(item), "generic")


def build_wiring_summary(project: dict[str, Any]) -> dict[str, Any]:
    """Return a clean MCU-centric wiring summary for UI and MCP tools."""
    mcu = find_project_mcu(project)
    mcu_ref = str(mcu.get("ref") or "") if mcu else ""
    mcu_name = str(mcu.get("label") or mcu.get("name") or mcu_ref) if mcu else ""
    spec = board_spec(mcu)
    items_by_ref = {str(it.get("ref") or ""): it for it in (project.get("items") or []) if it.get("ref")}
    nets_all = [{**net, "conns": group} for net in project.get("nets") or [] for group in conductors(net)]

    def through_kinds(series_ref: str) -> list[str]:
        """Kinds of the parts behind a series part (resistor, capacitor, diode), on its other wires."""
        out: list[str] = []
        for other in nets_all:
            refs = [str(p[0]) for p in (other.get("conns") or []) if isinstance(p, (list, tuple)) and len(p) >= 2]
            if series_ref in refs and mcu_ref not in refs:
                out.extend(part_kind(items_by_ref.get(r)) for r in refs if r != series_ref)
        return [k for k in out if k]

    wired_pins: list[dict[str, Any]] = []
    seen_pins: set[tuple[str, str]] = set()

    for net in nets_all:
        conns = net.get("conns") or []
        mcu_pins_on_net: list[str] = []
        others: list[dict[str, Any]] = []
        for pair in conns:
            if not isinstance(pair, (list, tuple)) or len(pair) < 2:
                continue
            ref, pin_raw = str(pair[0]), str(pair[1] or "")
            if ref == mcu_ref:
                for tok in expand_pin_tokens(pin_raw):
                    norm = normalize_pin_name(tok, spec) or tok
                    mcu_pins_on_net.append(norm)
            else:
                it = items_by_ref.get(ref)
                others.append(
                    {
                        "ref": ref,
                        "name": str((it.get("label") or it.get("name") or ref) if it else ref),
                        "category": str(it.get("category") or "") if it else "",
                        "pin": pin_raw,
                        "i2c": (it.get("electrical_facts") or {}).get("i2c") if it else None,
                        "sim_archetype": detect_sim_archetype(it),
                        "kind": part_kind(it),
                        "pin_kind": pin_kind(it, pin_raw),
                        "pin_role": pin_role(it, pin_raw),
                        "through_kinds": through_kinds(ref) if part_kind(it) in SERIES_KINDS else [],
                    }
                )
        for pin in mcu_pins_on_net:
            if pin in POWER_PIN_NAMES:
                continue
            key = (pin, str(net.get("id") or ""))
            if key in seen_pins:
                continue
            seen_pins.add(key)
            wired_pins.append(
                {
                    "pin": pin,
                    "net_id": str(net.get("id") or ""),
                    "net_name": str(net.get("name") or ""),
                    "net_kind": str(net.get("kind") or "sig"),
                    "wake": bool(net.get("wake")),
                    "connected_nodes": others,
                }
            )

    return {
        "mcu_ref": mcu_ref,
        "mcu_name": mcu_name,
        "board_title": mcu_name,
        "board_pin_data": "missing" if spec is None else ("verified" if spec.verified else "unverified"),
        "default_language": default_language_for_project(project),
        "wired_pins": wired_pins,
    }


def analyze_project_code(
    project: dict[str, Any],
    code_source: str | None = None,
    code_language: str | None = None,
) -> dict[str, Any]:
    """Audit firmware code against the project's wiring map and MCU board pinout."""
    summary = build_wiring_summary(project)
    spec = board_spec(find_project_mcu(project))
    mcu_ref = summary["mcu_ref"]

    src = project.get("code_source", "") if code_source is None else code_source
    if len(str(src or "")) > MAX_CODE_CHARS:
        raise ValueError(f"Code exceeds maximum length ({MAX_CODE_CHARS} characters)")
    lang = (code_language or project.get("code_language") or summary["default_language"] or "arduino").strip().lower()
    if lang not in CODE_LANGUAGES:
        lang = summary["default_language"]

    wired_by_pin: dict[str, dict[str, Any]] = {}
    for wp in summary["wired_pins"]:
        wired_by_pin.setdefault(wp["pin"], wp)

    raw_refs = extract_code_pin_references(src or "", lang, spec)
    references: list[dict[str, Any]] = []
    lines_by_pin: dict[str, list[int]] = {}
    modes_by_pin: dict[str, set[str]] = {}

    for ref in raw_refs:
        pin = ref["pin"]
        wp = wired_by_pin.get(pin)
        lines_by_pin.setdefault(pin, [])
        if ref["line"] not in lines_by_pin[pin]:
            lines_by_pin[pin].append(ref["line"])
        modes_by_pin.setdefault(pin, set()).add(ref["mode"])
        references.append(
            {
                **ref,
                "matched": wp is not None,
                "net_id": wp["net_id"] if wp else "",
                "net_name": wp["net_name"] if wp else "",
                "node_refs": [n["ref"] for n in (wp["connected_nodes"] if wp else [])],
            }
        )

    pin_map: list[dict[str, Any]] = []
    for wp in summary["wired_pins"]:
        p = wp["pin"]
        pin_map.append(
            {
                **wp,
                "used_in_code": p in lines_by_pin,
                "code_lines": lines_by_pin.get(p, []),
                "code_modes": sorted(modes_by_pin.get(p, set())),
            }
        )

    issues: list[dict[str, Any]] = []

    board_name = spec.title if spec else (summary["mcu_name"] or "this board")
    if spec is None:
        issues.append(
            {
                "severity": "check",
                "code": "board_pin_data_missing",
                "title": f"Pinbin cannot check the pins of {board_name}",
                "body": (
                    "This board has no pin list in its data. Pinbin does not guess pin facts. "
                    "Ask your assistant to add the board's pin list from the maker's official pinout page."
                ),
                "line": None,
                "pin": "",
                "net_id": "",
                "node_refs": [mcu_ref] if mcu_ref else [],
            }
        )
    elif not spec.verified:
        issues.append(
            {
                "severity": "check",
                "code": "board_pin_data_unverified",
                "title": f"The pin list of {board_name} is not verified",
                "body": (
                    "Pinbin could not confirm the pin list from a current source check. "
                    "Compare each pin with the labels printed on your real board before you connect wires."
                ),
                "line": None,
                "pin": "",
                "net_id": "",
                "node_refs": [mcu_ref] if mcu_ref else [],
            }
        )

    if spec and spec.languages and lang not in spec.languages:
        issues.append(
            {
                "severity": "danger",
                "code": "unsupported_language",
                "title": f"The data for {board_name} does not list {'MicroPython' if lang == 'micropython' else 'Arduino C++'}",
                "body": "Switch this project to a language that the board data lists. Or ask your assistant to check the board's official page.",
                "line": None,
                "pin": "",
                "net_id": "",
                "node_refs": [mcu_ref] if mcu_ref else [],
            }
        )

    # A pin number can match the map even if the program drives a button wire.
    for wp in pin_map:
        pin = wp["pin"]
        if not any(node["kind"] == "button" for node in wp["connected_nodes"]):
            continue
        line = next((r["line"] for r in references
                     if r["pin"] == pin and r["mode"] in {"output", "pwm"}), None)
        if line is not None:
            issues.append({
                "severity": "danger", "code": "button_output",
                "title": f"Check the output on button pin {pin}",
                "body": (f"Line {line} can drive this pin. A button can connect it to ground or power. "
                         "Keep power off. Check the wire and set the button pin to input."),
                "line": line, "pin": pin, "net_id": wp["net_id"],
                "node_refs": [mcu_ref] + [n["ref"] for n in wp["connected_nodes"]],
            })

    # Check every pin referenced in code
    for pin, line_list in sorted(lines_by_pin.items()):
        modes = modes_by_pin.get(pin, set())
        first_line = line_list[0]
        wp = wired_by_pin.get(pin)
        net_id = wp["net_id"] if wp else ""
        node_refs = ([mcu_ref] if mcu_ref else []) + ([n["ref"] for n in wp["connected_nodes"]] if wp else [])

        if spec and pin not in spec.valid_pins:
            numeric_hint = (
                " The board data does not say how a bare number in code maps to a pin name, so Pinbin cannot check it."
                if re.fullmatch(r"\d+", pin) and spec.pin_prefix is None
                else ""
            )
            issues.append(
                {
                    "severity": "danger",
                    "code": "invalid_board_pin",
                    "title": f"{pin} is not in the pin list of {spec.title}",
                    "body": f"Referenced on line {first_line}. Check the Bench pinout for valid pins on {spec.title}.{numeric_hint}",
                    "line": first_line,
                    "pin": pin,
                    "net_id": net_id,
                    "node_refs": [mcu_ref] if mcu_ref else [],
                }
            )
            continue

        if spec and pin in spec.input_only and (modes & {"output", "pwm"}):
            issues.append(
                {
                    "severity": "danger",
                    "code": "input_only_output",
                    "title": f"{pin} is input-only on {spec.title}",
                    "body": f"Line {first_line} uses {pin} as an output. This pin can only read signals. Move this output to a pin marked as free to use in the Bench pinout.",
                    "line": first_line,
                    "pin": pin,
                    "net_id": net_id,
                    "node_refs": node_refs,
                }
            )

        if spec and pin in spec.serial:
            issues.append(
                {
                    "severity": "check",
                    "code": "usb_serial_pin",
                    "title": f"{pin} is shared with the USB serial link",
                    "body": f"Used on line {first_line}. Using {pin} can interfere with uploading code or Serial Monitor output.",
                    "line": first_line,
                    "pin": pin,
                    "net_id": net_id,
                    "node_refs": node_refs,
                }
            )

        if spec and pin in spec.strap:
            issues.append(
                {
                    "severity": "check",
                    "code": "strapping_pin",
                    "title": f"{pin} is a strapping pin",
                    "body": f"Used on line {first_line}. The board reads this pin at power-on to choose how to start. Make sure the connected part does not hold {pin} at the wrong level at that moment.",
                    "line": first_line,
                    "pin": pin,
                    "net_id": net_id,
                    "node_refs": node_refs,
                }
            )

        if not wp and summary["wired_pins"] and spec is not None:
            issues.append(
                {
                    "severity": "check",
                    "code": "unwired_pin",
                    "title": f"{pin} is used in code, but not wired on the map",
                    "body": f"Used on line {first_line}. Add a wire to {pin} on the Map, or change the pin number in the code.",
                    "line": first_line,
                    "pin": pin,
                    "net_id": "",
                    "node_refs": [mcu_ref] if mcu_ref else [],
                }
            )

    # Without a pin list, Pinbin cannot tell if '6' in code and 'D4' on the map are the same pin.
    # Report that once, instead of one misleading "not wired" / "not used" line per pin.
    if spec is None and (src or "").strip():
        code_only = sorted(p for p in lines_by_pin if p not in wired_by_pin)
        wire_only = sorted(wp["pin"] for wp in summary["wired_pins"] if wp["pin"] not in lines_by_pin)
        if code_only or wire_only:
            issues.append(
                {
                    "severity": "check",
                    "code": "pins_not_comparable",
                    "title": "Pinbin cannot match the pins in your code with the wires",
                    "body": (
                        f"Pins in code: {', '.join(code_only) or 'none'}. Pins on the map: {', '.join(wire_only) or 'none'}. "
                        "They may be the same pins with different names, but the board has no pin list in its data. "
                        "Ask your assistant to add the board's official pin list, then Pinbin can check them."
                    ),
                    "line": None,
                    "pin": "",
                    "net_id": "",
                    "node_refs": [mcu_ref] if mcu_ref else [],
                }
            )

    # Check wired pins that aren't used in code yet (only if code is non-empty)
    if (src or "").strip() and spec is not None:
        for wp in summary["wired_pins"]:
            p = wp["pin"]
            if p not in lines_by_pin:
                targets = ", ".join(n["name"] for n in wp["connected_nodes"]) or wp["net_name"]
                issues.append(
                    {
                        "severity": "info",
                        "code": "unused_wired_pin",
                        "title": f"Wired pin {p} ({targets}) is not used in the code yet",
                        "body": f"Connected on wire '{wp['net_name']}'. Add it to your code if you want to control or read it.",
                        "line": None,
                        "pin": p,
                        "net_id": wp["net_id"],
                        "node_refs": [n["ref"] for n in wp["connected_nodes"]],
                    }
                )

    for finding in circuit_findings(project):
        issues.append({**finding, "line": None, "pin": "", "net_id": next(iter(finding["net_ids"]), "")})
    danger_count = sum(1 for i in issues if i["severity"] == "danger")
    check_count = sum(1 for i in issues if i["severity"] == "check")

    return {
        "ok": danger_count == 0,
        "language": lang,
        "board_pin_data": summary["board_pin_data"],
        "board_title": summary["board_title"],
        "mcu_ref": mcu_ref,
        "mcu_name": summary["mcu_name"],
        "line_count": len((src or "").splitlines()) if (src or "").strip() else 0,
        "wired_pin_count": len(summary["wired_pins"]),
        "matched_pin_count": sum(1 for pm in pin_map if pm["used_in_code"]),
        "danger_count": danger_count,
        "check_count": check_count,
        "pin_map": pin_map,
        "references": references,
        "issues": issues,
    }


def _slug_const(name: str, fallback: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9]+", "_", (name or "").upper()).strip("_")
    if not cleaned or cleaned[0].isdigit():
        cleaned = f"{fallback}_{cleaned}" if cleaned else fallback
    return cleaned[:28]


# Which way the board pin works for each part type (from electrical_facts.kind; structure, not a fact about any product).
# "input": the board reads the part. "output": the board drives the part. "adc": the board reads a voltage.
DIRECTION_BY_KIND = {
    "button": "input",
    "switch": "input",
    "digital_sensor": "input",
    "analog_sensor": "adc",
    "potentiometer": "adc",
    "led": "output",
    "rgb_led": "output",
    "addressable_led": "output",
    "buzzer": "output",
    "relay": "output",
    "motor": "output",
    "servo": "output",
    "motor_driver": "output",
    "transistor": "output",
}


def _pin_direction(wp: dict[str, Any]) -> str:
    """Direction of a wired board pin, read only from data: the net kind, the pin kind and the part kind.

    A part pin of kind 'inp' is an input of that part, so the board drives it ("output").
    If the data does not say, the result is "unknown". The starter code then reads the pin (an input
    cannot fight another output) and tells the user to check it.
    """
    kind = wp.get("net_kind") or "sig"
    if kind in ("i2c", "spi"):
        return kind
    found: set[str] = set()
    for n in wp.get("connected_nodes") or []:
        if n.get("pin_kind") == "inp":
            found.add("output")
        elif n.get("kind") in DIRECTION_BY_KIND:
            found.add(DIRECTION_BY_KIND[n["kind"]])
        else:
            # A series part (for example the resistor before an LED) has no direction: the part behind it decides.
            found.update(DIRECTION_BY_KIND[k] for k in n.get("through_kinds") or [] if k in DIRECTION_BY_KIND)
    for d in ("adc", "input", "output"):
        if found == {d}:
            return d
    # Mixed parts on one wire: a part that sends a signal decides, so two outputs never fight.
    if "input" in found:
        return "input"
    if "adc" in found:
        return "adc"
    return "unknown"


_SPI_LABELS = {
    "sck": {"SCK", "SCLK", "CLK"},
    "mosi": {"MOSI", "SDI", "DIN", "COPI"},
    "miso": {"MISO", "SDO", "DOUT", "CIPO"},
}


def _bus_line(wp: dict[str, Any], spec: Any, bus: str) -> str:
    """Bus line of a wired board pin ('sda', 'scl', 'sck', 'mosi', 'miso', 'cs' or ''), from data only.

    Order: the pin role in the connected part's data, then the board's default bus pins,
    then the exact printed label of the part pin.
    """
    nodes = wp.get("connected_nodes") or []
    for n in nodes:
        role = str(n.get("pin_role") or "")
        if role.startswith(f"{bus}_"):
            return role.split("_", 1)[1]
    pin = wp.get("pin")
    if bus == "i2c" and spec and spec.default_i2c:
        if pin == spec.default_i2c[0]:
            return "sda"
        if pin == spec.default_i2c[1]:
            return "scl"
    if bus == "spi" and spec and spec.default_spi:
        for line, dp in zip(("sck", "miso", "mosi"), spec.default_spi):
            if pin == dp:
                return line
    for n in nodes:
        label = str(n.get("pin") or "").strip().upper()
        if bus == "i2c" and label in ("SDA", "SCL"):
            return label.lower()
        if bus == "spi":
            for line, names in _SPI_LABELS.items():
                if label in names:
                    return line
    return ""


def generate_starter_code(project: dict[str, Any], language: str | None = None) -> dict[str, Any]:
    """Generate clean, beginner-friendly starter code directly from the project's wiring map."""
    summary = build_wiring_summary(project)
    spec = board_spec(find_project_mcu(project))
    lang = (language or summary["default_language"] or "arduino").strip().lower()
    if lang not in CODE_LANGUAGES:
        lang = "arduino"
    if spec and spec.languages and lang not in spec.languages:
        lang = spec.languages[0]
    led_pin = spec.builtin_led if spec and spec.builtin_led else ""
    no_led_note = (
        "No built-in LED in this board's data. Add an LED wire on the map."
        if spec and spec.builtin_led == ""
        else "Pinbin has no verified built-in LED pin for this board. Add an LED wire on the map."
    )

    proj_name = str(project.get("name") or "Pinbin Project").strip().replace("\r", " ").replace("\n", " ")
    proj_name_lit = proj_name.replace("\\", "\\\\").replace('"', '\\"')
    board_title = summary["board_title"] or "Microcontroller"
    wired = summary["wired_pins"]

    i2c_sda: tuple[str, str] | None = None
    i2c_scl: tuple[str, str] | None = None
    i2c_devices: list[str] = []
    spi_sck: tuple[str, str] | None = None
    spi_mosi: tuple[str, str] | None = None
    spi_miso: tuple[str, str] | None = None
    spi_cs: list[tuple[str, str]] = []
    pin_entries: list[dict[str, Any]] = []
    used_const_names: set[str] = set()

    for wp in wired:
        pin = wp["pin"]
        nodes = wp.get("connected_nodes") or []
        target_label = nodes[0]["name"] if nodes else wp["net_name"]
        direction = _pin_direction(wp)

        base_name = f"PIN_{_slug_const(target_label, 'SIG')}"
        if direction == "i2c":
            line = _bus_line(wp, spec, "i2c")
            if line == "sda" and i2c_sda is None:
                base_name = "PIN_I2C_SDA"
            elif line == "scl" and i2c_scl is None:
                base_name = "PIN_I2C_SCL"
            elif not line and i2c_sda is None:
                base_name = "PIN_I2C_SDA"
            elif not line and i2c_scl is None:
                base_name = "PIN_I2C_SCL"
            for n in nodes:
                addr = f" ({n['i2c']})" if n.get("i2c") else ""
                desc = f"{n['name']}{addr}"
                if desc not in i2c_devices:
                    i2c_devices.append(desc)
        elif direction == "spi":
            line = _bus_line(wp, spec, "spi")
            if line == "sck" and spi_sck is None:
                base_name = "PIN_SPI_SCK"
            elif line == "mosi" and spi_mosi is None:
                base_name = "PIN_SPI_MOSI"
            elif line == "miso" and spi_miso is None:
                base_name = "PIN_SPI_MISO"
            else:
                # Chip select and other SPI control lines (DC, RST): the board drives them.
                base_name = f"PIN_{_slug_const(target_label, 'SPI')}_CS"

        const_name = base_name
        suffix = 2
        while const_name in used_const_names:
            const_name = f"{base_name}_{suffix}"
            suffix += 1
        used_const_names.add(const_name)

        if direction == "i2c":
            if base_name == "PIN_I2C_SDA" and i2c_sda is None:
                i2c_sda = (const_name, pin)
            elif base_name == "PIN_I2C_SCL" and i2c_scl is None:
                i2c_scl = (const_name, pin)
        elif direction == "spi":
            if base_name == "PIN_SPI_SCK" and spi_sck is None:
                spi_sck = (const_name, pin)
            elif base_name == "PIN_SPI_MOSI" and spi_mosi is None:
                spi_mosi = (const_name, pin)
            elif base_name == "PIN_SPI_MISO" and spi_miso is None:
                spi_miso = (const_name, pin)
            else:
                spi_cs.append((const_name, pin))

        notes: list[str] = []
        if direction == "unknown":
            notes.append("check: the part data does not say if this pin is an input or an output")
            direction = "input"
        if spec and pin in spec.strap:
            notes.append("strapping pin")
        if spec and pin in spec.input_only:
            notes.append("input-only")
            if direction == "output":
                direction = "input"
        caution = "".join(f" [{x}]" for x in notes)

        pin_entries.append(
            {
                "const": const_name,
                "pin": pin,
                "literal": _pin_number_literal(pin, lang),
                "direction": direction,
                "comment": f"{pin} -> {target_label} ({wp['net_name']}){caution}",
            }
        )

    has_spi = bool(spi_sck or spi_mosi or spi_miso or spi_cs)
    out_entries = [e for e in pin_entries if e["direction"] == "output"]
    in_entries = [e for e in pin_entries if e["direction"] == "input"]
    adc_entries = [e for e in pin_entries if e["direction"] == "adc"]

    if lang == "micropython":
        imports = ["Pin"]
        if i2c_sda or i2c_scl:
            imports.append("I2C")
        if has_spi and (spi_sck or spi_mosi or spi_miso):
            imports.append("SPI")
        if adc_entries:
            imports.append("ADC")
        lines = [
            f"# {proj_name} — MicroPython starter",
            f"# Board: {board_title}",
            "# Generated from your Pinbin wiring map.",
            "",
            "import time",
            f"from machine import {', '.join(imports)}",
            "",
            "# --- Pin definitions (from wiring map) ---",
        ]
        if not pin_entries:
            lines.append("# No signal wires on the map yet — add wires or edit pins below.")
            if led_pin:
                lines.append(f"PIN_LED = {_pin_number_literal(led_pin, lang)}")
                lines.append("led = Pin(PIN_LED, Pin.OUT)")
            else:
                lines.append(f"# {no_led_note}")
        else:
            for e in pin_entries:
                lines.append(f"{e['const']} = {e['literal']}  # {e['comment']}")
            lines.append("")
            lines.append("# --- Hardware setup ---")
            if i2c_sda and i2c_scl:
                if i2c_devices:
                    lines.append(f"# I2C devices: {', '.join(i2c_devices)}")
                lines.append(f"i2c = I2C(0, sda=Pin({i2c_sda[0]}), scl=Pin({i2c_scl[0]}), freq=400_000)")
                lines.append("print('I2C scan:', i2c.scan())")
            if spi_sck or spi_mosi or spi_miso:
                spi_parts = []
                if spi_sck:
                    spi_parts.append(f"sck=Pin({spi_sck[0]})")
                if spi_mosi:
                    spi_parts.append(f"mosi=Pin({spi_mosi[0]})")
                if spi_miso:
                    spi_parts.append(f"miso=Pin({spi_miso[0]})")
                lines.append(f"spi = SPI(0, {', '.join(spi_parts)})")
            for cs_const, _ in spi_cs:
                var = cs_const.lower().replace("pin_", "")
                lines.append(f"{var} = Pin({cs_const}, Pin.OUT)")
            for e in pin_entries:
                var = e["const"].lower().replace("pin_", "")
                if e["direction"] == "output":
                    lines.append(f"{var} = Pin({e['const']}, Pin.OUT)")
                elif e["direction"] == "input":
                    lines.append(f"{var} = Pin({e['const']}, Pin.IN, Pin.PULL_UP)")
                elif e["direction"] == "adc":
                    lines.append(f"{var} = ADC(Pin({e['const']}))")

        lines += [
            "",
            f'print("{proj_name_lit} started")',
            "state = 0",
            "",
            "while True:",
            "    state = 1 - state",
        ]
        if not pin_entries:
            if led_pin:
                lines.append("    led.value(state)")
            else:
                lines.append("    print('tick', state)")
        else:
            for e in in_entries:
                var = e["const"].lower().replace("pin_", "")
                lines.append(f'    print("{var}:", {var}.value())')
            # read_u16() is the portable machine.ADC method; board data may name another one.
            adc_read_call = f"{spec.mpy_adc_read}()" if spec and spec.mpy_adc_read else "read_u16()"
            for e in adc_entries:
                var = e["const"].lower().replace("pin_", "")
                lines.append(f'    print("{var}:", {var}.{adc_read_call})')
            for e in out_entries:
                var = e["const"].lower().replace("pin_", "")
                lines.append(f"    {var}.value(state)")
        lines += [
            "    time.sleep(0.5)",
            "",
        ]
    else:
        lines = [
            f"// {proj_name} — Arduino C++ starter",
            f"// Board: {board_title}",
            "// Generated from your Pinbin wiring map.",
            "",
        ]
        if i2c_sda or i2c_scl:
            lines.append("#include <Wire.h>")
        if has_spi:
            lines.append("#include <SPI.h>")
        if i2c_sda or i2c_scl or has_spi:
            lines.append("")
        lines.append("// --- Pin definitions (from wiring map) ---")
        if not pin_entries:
            lines.append("// No signal wires on the map yet — add wires or edit pins below.")
            if led_pin:
                lines.append(f"#define PIN_LED {_pin_number_literal(led_pin, lang)}")
            else:
                lines.append(f"// {no_led_note}")
        else:
            for e in pin_entries:
                lines.append(f"#define {e['const']} {e['literal']}  // {e['comment']}")

        lines += [
            "",
            "int tickState = LOW;",
            "",
            "void setup() {",
            "  Serial.begin(115200);",
            f'  Serial.println("{proj_name_lit} started");',
        ]
        if i2c_sda and i2c_scl:
            if i2c_devices:
                lines.append(f"  // I2C devices: {', '.join(i2c_devices)}")
            if spec and spec.wire_begin_pins:
                lines.append(f"  Wire.begin({i2c_sda[0]}, {i2c_scl[0]});")
            else:
                if not (spec and spec.default_i2c == (i2c_sda[1], i2c_scl[1])):
                    lines.append("  // Check: the board data does not confirm that these wires use the default I2C pins.")
                lines.append("  Wire.begin();")
        if has_spi:
            if spec and spec.spi_begin_pins and spi_sck and spi_mosi:
                miso_arg = spi_miso[0] if spi_miso else "-1"
                cs_arg = spi_cs[0][0] if spi_cs else "-1"
                lines.append(f"  SPI.begin({spi_sck[0]}, {miso_arg}, {spi_mosi[0]}, {cs_arg});")
            else:
                lines.append("  SPI.begin();")
            for cs_const, _ in spi_cs:
                lines.append(f"  pinMode({cs_const}, OUTPUT);")
        if not pin_entries:
            if led_pin:
                lines.append("  pinMode(PIN_LED, OUTPUT);")
        else:
            for e in pin_entries:
                if e["direction"] == "output":
                    lines.append(f"  pinMode({e['const']}, OUTPUT);")
                elif e["direction"] == "input":
                    lines.append(f"  pinMode({e['const']}, INPUT_PULLUP);")
                elif e["direction"] == "adc":
                    lines.append(f"  pinMode({e['const']}, INPUT);")
        lines += [
            "}",
            "",
            "void loop() {",
            "  tickState = tickState == LOW ? HIGH : LOW;",
        ]
        if not pin_entries:
            if led_pin:
                lines.append("  digitalWrite(PIN_LED, tickState);")
            else:
                lines.append("  Serial.println(tickState);")
        else:
            for e in in_entries:
                var = e["const"].lower().replace("pin_", "")
                lines.append(f"  int {var}Val = digitalRead({e['const']});")
                lines.append(f'  Serial.println("{var}: " + String({var}Val));')
            for e in adc_entries:
                var = e["const"].lower().replace("pin_", "")
                lines.append(f"  int {var}Val = analogRead({e['const']});")
                lines.append(f'  Serial.println("{var}: " + String({var}Val));')
            for e in out_entries:
                lines.append(f"  digitalWrite({e['const']}, tickState);")
        lines += [
            "  delay(500);",
            "}",
            "",
        ]

    code = "\n".join(lines)
    analysis = analyze_project_code(project, code_source=code, code_language=lang)
    return {
        "language": lang,
        "code": code,
        "analysis": analysis,
    }
