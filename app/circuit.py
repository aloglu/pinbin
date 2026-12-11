"""Physical wire groups, shared by the audit and simulation export."""
from __future__ import annotations

from typing import Any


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
