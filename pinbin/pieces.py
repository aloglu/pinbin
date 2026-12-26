"""A small correction of a long 3D model: only the pieces that change. The result is a normal new model, and every check of a new model still counts."""

import copy
import re

from .kinds import Invalid
from .store import Conflict, Missing

STEP = re.compile(r"(items|marks|pins) (\d{1,4})(?: \([^)]*\))?|(stand)")  # As in the messages of Pinbin: items 3: items 0 (round, black)
LISTS = ("items", "marks", "pins")
HOW = 'Write each piece as {"at": "items 5", "set": {the fields that change}}, or with "put": the new thing, or with "remove": true, or as {"at": "items", "add": [new things]}'


def with_pieces(actions, parts, earlier):
    """The same actions, and each action “model” becomes an edit with the whole new model. earlier(id, rev) is the record as the agent read it."""
    if not isinstance(actions, list):
        return actions
    have = {p["id"]: p for p in parts}
    return [_edit(a, have, earlier, n) if isinstance(a, dict) and a.get("do") == "model" else a for n, a in enumerate(actions, 1)]


def _edit(a, have, earlier, n):
    if set(a) != {"do", "id", "rev", "pieces"}:
        raise Invalid(f"action {n}: model needs these fields: id, rev, pieces")
    part = have.get(a["id"]) if isinstance(a["id"], str) else None
    if not part:
        raise Missing(f"action {n}: {a['id']} is not a part")
    now = _model(part)
    if "items" not in now:
        raise Invalid(f"action {n}: {a['id']} has no 3D model with pieces. Send the whole model as newshape")
    rev = a["rev"]
    if type(rev) is not int or not 1 <= rev <= part["rev"]:
        raise Invalid(f"action {n}: rev must be the version that you read, from 1 to {part['rev']}")
    if rev < part["rev"] and _model(earlier(a["id"], rev)) != now:  # The numbers can mean other things now. A new place or a new name changes no number
        raise Conflict(f"action {n}: The 3D model of {a['id']} changed since you read it. Read it again with shapes: true, and use the new numbers")
    return {"do": "edit", "id": a["id"], "rev": part["rev"], "set": {"newshape": _changed(now, a["pieces"], f"action {n}: ")}}


def _model(part):
    """The one that waits, or else the one that the person kept."""
    return part.get("newshape") or part.get("shape") or {}


def _changed(model, pieces, say):
    if not isinstance(pieces, list) or not 1 <= len(pieces) <= 200:
        raise Invalid(f"{say}pieces must be a list with 1 to 200 pieces. {HOW}")
    new = copy.deepcopy(model)
    todo, places = [], set()
    for k, p in enumerate(pieces):  # Find all of them first: each number is the one from before this change
        where = f"{say}pieces {k}: "
        do = set(p) - {"at"} if isinstance(p, dict) else ()
        if len(do) != 1 or not do <= {"set", "put", "remove", "add"} or not isinstance(p.get("at", ""), str):
            raise Invalid(where + HOW)
        do, at = next(iter(do)), p.get("at", "")
        box, key = _find(new, at, do == "add", where)
        if p[do] is not True if do == "remove" else not isinstance(p[do], {"set": dict, "add": list, "put": (dict, list)}[do]):
            raise Invalid(where + HOW)
        if do != "add" and (id(box), key) in places:
            raise Invalid(f"{where}{at or 'the model'} is there twice")
        places.add((id(box), key))
        if do in ("put", "remove") and key is None:
            raise Invalid(f"{where}the whole model needs newshape. Here, set changes its own fields, such as size")
        if do == "set" and key is not None and not isinstance(box[key], dict):
            raise Invalid(f"{where}{at} is a list, so send the whole new one with put")
        todo.append((do, box, key, p[do]))
    gone = {}
    for do, box, key, value in todo:
        if do == "set":
            o = box if key is None else box[key]
            o.update({k: v for k, v in value.items() if v is not None})
            for k in [k for k, v in value.items() if v is None]:
                o.pop(k, None)
        elif do == "add":
            box.extend(value)
        elif do == "put":
            box[key] = value
        else:
            gone.setdefault(id(box), (box, []))[1].append(key)
    for box, keys in gone.values():  # Last, and from the end, so that no number moves before its turn
        for key in sorted(keys, reverse=True):
            del box[key]
    return new


def _find(model, at, whole, where):
    """The list and the number in it. For a whole list, only the list. For the model itself, the model."""
    o, steps = model, [s.strip() for s in at.split(":")] if at.strip() else []
    if whole:
        if not steps or steps[-1] not in LISTS:
            raise Invalid(f"{where}add needs the list, such as items, or items 3: marks")
        last = steps.pop()
    box, key = model, None
    for s in steps:
        m = STEP.fullmatch(s)
        if not m or not isinstance(o, dict):
            raise Invalid(f"{where}at must be a place such as items 5, or items 3: items 0: marks 2")
        box, key = (o, "stand") if m[3] else (o.get(m[1]), int(m[2]))
        try:
            o = box[key]
        except (KeyError, IndexError, TypeError):
            raise Invalid(f"{where}the model has no {at}") from None
    if not whole:
        return box, key
    if not isinstance(o, dict):
        raise Invalid(f"{where}{at} cannot be there")
    return o.setdefault(last, []), None
