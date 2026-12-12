"""Physical wire groups, shared by the audit and simulation export."""
from __future__ import annotations

from typing import Any

from app.part_facts import _facts, _pin_entry, part_kind


def conductors(net: dict[str, Any]) -> list[list]:
    """Two consecutive pins on one part in a chain are not a jumper."""
    groups: list[list] = [[]]
    for pair in net.get("conns") or []:
        if not isinstance(pair, (list, tuple)) or len(pair) < 2:
            continue
        if net.get("chain") and groups[-1] and groups[-1][-1][0] == pair[0]:
            groups.append([])
        groups[-1].append(pair)
    return groups


def _has_battery_range(facts):
    return 0 < (facts.get("battery_min_v") or 0) < (facts.get("battery_max_v") or 0)


def _battery_paths(items, links, pins, owners, report):
    """Trace possible battery supply with a two-contact switch closed. Keep copper groups separate."""
    contacts = {}
    starts = []
    for key, pin in pins.items():
        ref = key[0]
        kind = part_kind(items[ref])
        if kind == "switch":
            contacts.setdefault(ref, []).append(key)
        if kind == "battery" and pin.get("kind") == "pwr":
            starts.append(key)

    boards = set()
    feeds = {}
    for start in starts:
        cell = _facts(items[start[0]])
        low, high = cell.get("battery_min_v"), cell.get("battery_max_v")
        values = {low, high, cell.get("vout")} - {None}
        reached = set()
        pending = [start]
        while pending:
            key = pending.pop()
            if key in reached:
                continue
            reached.add(key)
            feeds.setdefault(key, set()).add(start[0])
            pending.extend(links[key])
            ends = contacts.get(key[0], [])
            if len(ends) > 2:
                report("switch_data", f"Check the switch contacts on {key[0]}.",
                       "Keep power off. Pinbin cannot tell which contacts connect.", owners[key], "check")
            else:
                pending.extend(ends)
        indices = set().union(*(owners[k] for k in reached))
        for ref, label in sorted(reached):
            if part_kind(items[ref]) != "mcu" or pins[ref, label].get("kind") != "pwr":
                continue
            boards.add(ref)
            power = _facts(items[ref]).get("power") or {}
            allowed = next((v for pin, v in power.items() if pin.upper() == label), None)
            if allowed and any(v < allowed[0] or v > allowed[1] for v in values):
                report("battery_range", f"The battery voltage is outside the limits for {ref} {label}.",
                       f"Keep power off. This pin needs {allowed[0]} to {allowed[1]} V.", indices)
            elif not allowed or not _has_battery_range(cell):
                report("battery_data", f"Check the battery input on {ref} {label}.",
                       "Keep power off. Check the voltage at discharge cutoff and full charge. Check both pin limits.", indices, "check")
    return boards, feeds


def _check_current(board, facts, battery, total, incomplete, indices, report, budgets):
    """All totals use hundredths of a milliamp on the same 3.3 V output."""
    limit = facts.get("reg_ma")
    overload = limit and total > round(limit * 100)
    if overload:
        report("current_limit", f"The estimated load on {board} is {total / 100:g} mA. The limit is {limit:g} mA.",
               "Keep power off. Check the total current on all wires from the 3.3 V supply.", indices)
    modes = []
    if battery:
        modes.append(("battery", "battery_total_ma"))
    if facts.get("usb_total_ma") or (battery and facts.get("usb")):
        modes.append(("USB", "usb_total_ma"))
    if not modes and not overload and (not limit or incomplete):
        report("current_data", f"Check the total current on the 3.3 V supply from {board}.",
               "Keep power off. Find the board limit and the current for each part in the data sheets.", indices, "check")
    own = facts.get("board_3v3_ma")
    combined = total + round((own or 0) * 100)
    for mode, key in modes:
        maximum = facts.get(key)
        uncertain = bool({key, "board_3v3_ma"}.intersection(facts.get("unverified", []))) or incomplete
        if budgets is not None:
            budgets.append(dict(board=board, source=mode, limit_ma=maximum, board_ma=own,
                                load_ma=total / 100, incomplete=uncertain))
        if maximum and combined > round(maximum * 100):
            report("supply_current", f"On {mode} power, {board} and its parts need at least {combined / 100:g} mA.",
                   f"Keep power off. The total limit on the 3.3 V output is {maximum:g} mA. This includes the board.", indices)
        elif not maximum or not own or uncertain:
            report("supply_current_data", f"Check the 3.3 V supply on {board} with {mode} power.",
                   "Keep power off. Find the total limit for this power source. Include the peak current of the board and each part.",
                   indices, "check")


def circuit_findings(project: dict[str, Any], *, budgets=None) -> list[dict[str, Any]]:
    """Trace copper only. A shared physical pin connects wires even across net names."""
    items = {item["ref"]: item for item in project.get("items") or [] if item.get("ref")}
    nets = project.get("nets") or []
    links: dict[tuple, set] = {}
    pins: dict[tuple, dict] = {}
    owners: dict[tuple, set[int]] = {}
    findings = []

    def report(code, title, body, indices, severity="danger"):
        rows = [nets[i] for i in sorted(indices)]
        findings.append(dict(code=code, severity=severity, title=title, body=body,
                             net_ids=[n["id"] for n in rows if n.get("id")],
                             node_refs=sorted({str(c[0]) for n in rows for group in conductors(n) for c in group})))

    for index, net in enumerate(nets):
        for group in conductors(net):
            if len(group) < 2:
                report("open_wire", "This wire has an open end.", "Check both pin labels before you add this wire.", [index])
            previous = None
            for ref, label, *_ in group:
                if ref not in items or not str(label or "").strip():
                    report("missing_end", "Pinbin cannot identify both ends of this wire.",
                           "Check the part and its printed pin label.", [index])
                    continue
                pin = _pin_entry(items[ref], label) or {}
                key = (ref, str(pin.get("label") or label).strip().upper())
                pins[key] = pin
                owners.setdefault(key, set()).add(index)
                links.setdefault(key, set())
                if previous is not None:
                    links[key].add(previous)
                    links[previous].add(key)
                previous = key

    battery_boards, feeds = _battery_paths(items, links, pins, owners, report)
    seen = set()
    # Compare each load's return path with its supply after tracing all wires.
    ground_peers: dict[str, set[str]] = {}
    supply_peers: dict[str, set[str]] = {}
    supplied = set()
    loads: dict[str, set[str]] = {}
    branches: dict[str, set[int]] = {}
    for start in links:
        if start in seen:
            continue
        pending = [start]
        connected = set()
        while pending:
            key = pending.pop()
            if key not in connected:
                connected.add(key)
                pending.extend(links[key])
        seen.update(connected)
        indices = set().union(*(owners[key] for key in connected))
        kinds = {pins[key].get("kind") for key in connected}
        net_kinds = {nets[i].get("kind") for i in indices}
        voltages = {nets[i]["rail"] for i in indices if nets[i].get("rail")}
        # Wire type and explicit voltage are independent claims. Keep both to expose conflicts.
        if "v5" in net_kinds:
            voltages.add(5)
        if "v33" in net_kinds:
            voltages.add(3.3)
        refs = {ref for ref, _ in connected}
        grounds = {ref for ref, label in connected if pins[ref, label].get("kind") == "gnd"}
        # All pins on this conductor have the same possible battery feeds.
        cells = feeds.get(start, set())
        sources = cells | {ref for ref, label in connected if part_kind(items[ref]) == "mcu"
                           and pins[ref, label].get("kind") in {"pwr", "v33"}}
        # Board current limits describe the 3.3 V output only. Do not combine independent supplies.
        for board in sources - cells:
            if any(r == board and pins[r, label].get("kind") == "v33" for r, label in connected):
                loads.setdefault(board, set()).update(
                    r for r, label in connected if r not in sources and pins[r, label].get("kind") in {"pwr", "v33"}
                )
                branches.setdefault(board, set()).update(indices)
        battery_limits = {_facts(items[ref]).get(k) for ref in cells
                          for k in ("vout", "battery_min_v", "battery_max_v")} - {None}
        if len(cells) > 1:
            report("cells", "Two batteries share a positive wire.",
                   "Keep the batteries disconnected. Ask for a review of the battery connections.", indices)
        for key in sorted(connected):
            pin_type = pins[key].get("kind")
            if pin_type == "gnd" and len(grounds) > 1:
                ground_peers.setdefault(key[0], set()).update(grounds - {key[0]})
            if pin_type == "v33" and key[0] not in sources:
                supplied.add(key[0])
            if pin_type == "pwr":
                supplied.add(key[0])
        names = ", ".join(f"{r} {p}" for r, p in sorted(connected))
        if ("gnd" in kinds and (kinds & {"pwr", "v33"} or "bat" in net_kinds or voltages or cells)
                or "gnd" in net_kinds and kinds & {"pwr", "v33"}):
            report("short", "Power and ground meet on the same path.",
                   f"Keep power off. Check these pins for a short circuit: {names}.", indices)
        if len(voltages) > 1 or ("v33" in kinds and any(v > 3.3 for v in voltages | battery_limits)):
            report("supplies", "Different supply voltages meet on one wire.",
                   f"Keep power off. Check the supply at each pin: {names}.", indices)
        for ref in sorted(refs):
            entries = [pins[key] for key in connected if key[0] == ref]
            roles = {p.get("role") for p in entries}
            if {"battery_neg", "load_neg"} <= roles:
                report("protection", f"Two separate ground paths meet on {ref}.",
                       "Keep the battery negative pin separate from the output ground. A wire between them can bypass protection.", indices)
            if len(entries) > 1 and part_kind(items[ref]) in {"switch", "resistor", "diode", "capacitor", "button"}:
                report("bypass", f"A wire bypasses {ref}.",
                       f"Keep power off. Remove the wire path between the two pins of {ref}. Check these pins: {names}.", indices)
            facts = _facts(items[ref])
            limits = facts.get("vin")
            if not any(p.get("kind") in {"pwr", "v33"} for p in entries) or part_kind(items[ref]) in {"battery", "mcu", "switch"}:
                continue
            if sources:
                supply_peers.setdefault(ref, set()).update(sources)
            known_limits = (isinstance(limits, list) and len(limits) == 2
                            and all(isinstance(v, (int, float)) for v in limits))
            missing_range = any(not _has_battery_range(_facts(items[cell])) for cell in cells)
            if (sources or voltages) and (not known_limits or missing_range or not (voltages or battery_limits)):
                report("supply_data", f"Check the supply voltage for {ref}.",
                       "Keep power off. Check the wire voltage and the input limits for this part.", indices, "check")
            if known_limits:
                for voltage in sorted(voltages | battery_limits):
                    if voltage < limits[0] or voltage > limits[1]:
                        report("supply_range", f"The supply voltage is outside the range for {ref}.",
                               f"Keep power off. This wire has {voltage} V. The part needs {limits[0]} to {limits[1]} V.", indices)
    for board in battery_boards:
        loads.setdefault(board, set())
        branches.setdefault(board, set()).update(i for key in owners if key[0] == board for i in owners[key]
                                                if pins[key].get("kind") == "pwr")
    for board, refs in sorted(loads.items()):
        if not refs and board not in battery_boards:
            continue
        total = 0
        incomplete = False
        for ref in refs:
            part = _facts(items[ref])
            draw = part.get("ma")
            if "ma" in part.get("unverified", []):
                incomplete = True
            if not draw:
                incomplete = True
                continue
            total += round(draw * 100) * (items[ref].get("quantity_needed") or 1)
        _check_current(board, _facts(items[board]), board in battery_boards, total, incomplete,
                       branches[board], report, budgets)
    for ref in sorted({key[0] for key in owners} - supplied):
        facts = _facts(items[ref])
        # Only check declared loads. A controller may receive power over USB.
        if (facts.get("vin") and part_kind(items[ref]) not in {"battery", "mcu", "switch"}
                and any(pin.get("kind") in {"pwr", "v33"} for pin in facts.get("pins") or [])):
            indices = {i for key in owners if key[0] == ref for i in owners[key]}
            report("missing_supply", f"Check the power input on {ref}.",
                   "Keep power off. No wire reaches a supply pin on this part. Check the pin labels and the wire plan.",
                   indices, "check")
    for ref in sorted(supplied):
        if ref in ground_peers and supply_peers.get(ref, set()) <= ground_peers[ref]:
            continue
        facts = _facts(items[ref])
        if any(pin.get("kind") == "gnd" for pin in facts.get("pins") or []):
            indices = {i for key in owners if key[0] == ref for i in owners[key]}
            report("return", f"Check the ground wire for {ref}.",
                   "Pinbin cannot trace a return wire from this part. Check where its ground pin must connect.", indices, "check")
    return findings
