"""Changes that touch a project. Pinbin works out the layout and the checks before it saves anything.

A project is only data. When the data or one of its parts changes, the engine looks at it again:
- The layout stays if it is still right. Otherwise the planner makes a new one, and it becomes a part of the same change.
- A project with a mistake is not saved. The answer says what is wrong.
- A new 3D model of a part waits in its record until the person keeps it.
- A draft is a change that waits. The person sees it as a project, and nothing else changes until they keep it.
- A project that the person is building keeps its layout and its done steps. Otherwise the picture would not match the desk.
"""

import re
import threading

from .engine import Engine, TimedOut, Trouble
from .kinds import Invalid, cable_kinds
from .pieces import with_pieces
from .store import Conflict, Missing

DRAFT = re.compile(r"draft-\d+")
MODELS = ("shape", "newshape")  # A model says how high a part is, and how long a breadboard is
NOT_FOR_PLANS = ("note", "place", "suggest", "photo", *MODELS, "owned", "count", "path")
QUICK_PART = frozenset(("note", "place", "suggest", "photo", "count"))
SETTLE_TRIES = 8


def _layout_note(project, old, parts):
    """Compare with the saved layout, also when the person keeps a draft."""
    new = project["plan"]
    if not old or "solder" not in project or old == new:
        return ""
    before, after = old.get("place", {}), new["place"]
    if not isinstance(old.get("wires"), dict):
        return ""
    names = {p["id"]: p["name"] for p in parts}
    moved = []
    for id, item in project["with"].items():
        if before.get(id) != after.get(id):
            name = item.get("name") or item.get("me") or names[item["part"]]
            moved.append(f"{name} ({id})")
    warning = " Read each project instruction that names a side, row or column. Correct it before you build."
    if moved and len(moved) == len(after):
        return "All parts have new places." + warning
    if moved:
        return "These parts moved. Check the positions of " + ", ".join(moved) + "." + warning
    if old.get("boards") != new.get("boards"):
        return "The boards changed position." + warning

    def wires(plan, variant):
        items = plan["wires"].get(variant, []) + plan.get("cables", {}).get(variant, [])
        return {f"{w['net']} from {w['a']} to {w['b']}": w for w in items}

    changes = []
    for v in new["wires"]:
        b = wires(new, v)
        # A version without saved wires starts from the closest saved one. The planner does the same.
        a = wires(old, v) if v in old["wires"] else max((wires(old, x) for x in old["wires"]), key=lambda x: len(x.keys() & b.keys()), default={})
        labels = ["remove " + key for key in a if key not in b]
        labels += [("new path for " if key in a else "add ") + key for key in b if b[key] != a.get(key)]
        if labels:
            changes.append(f"{v}: " + ", ".join(labels))
    if changes:
        return "The parts stay in place. Check these changed wires in each version. " + ". ".join(changes) + "."
    return "The parts and wire paths stay in place."


class Work:
    def __init__(self, store, engine=None):
        self.store, self.engine = store, engine or Engine()
        self._one = threading.Lock()

    def change(self, ref, actor, message, actions):
        """Save. Returns what the store returns, and what became of each project."""
        keep = isinstance(actions, list) and len(actions) == 1 and isinstance(actions[0], dict) and actions[0].get("do") == "keep"
        if not self.store.known(ref):
            if not keep:
                _not_a_draft(actions)
            if keep or self._deep(actions):
                with self._one:
                    if not self.store.known(ref):  # The same request can come again while the first one still plans
                        return self._settled(lambda: self._keep(actor, message, actions) if keep else self._whole(actor, message, actions),
                                             lambda do, more, told: {**self.store.apply(ref, actor, message, do, more, asked=actions), "projects": told})
        return {**self.store.apply(ref, actor, message, actions), "projects": {}}

    def _whole(self, actor, message, actions):
        do = with_pieces(actions, self.store.all()["part"], self.store.earlier)
        return (do, *self._look(actor, message, do)[1:])

    def _settled(self, look, save):
        """A search can take a minute, and the person goes on in this time. So look again if anything changed, and save only what fits the newest records.
        The engine remembers its answers, so the second look is quick unless something changed that matters to it."""
        for _ in range(SETTLE_TRIES):
            version = self.store.version()
            found = look()
            with self.store.still():
                if self.store.version() == version:
                    return save(*found)
        raise Conflict("Other changes kept arriving while Pinbin checked this, so nothing was saved. Try again.")

    def dry(self, actor, message, actions):
        """The same, but nothing is saved. Returns the workshop as it would be, what the actions do, and the projects."""
        _not_a_draft(actions)
        with self._one:
            after, _, told = self._look(actor, message, with_pieces(actions, self.store.all()["part"], self.store.earlier))
            return after, after.pop("did"), told

    def draft(self, ref, actor, message, actions):
        """Save what these actions would do as a draft. A draft for the same project gets the new version. Returns also its id and the workshop with it."""
        asked = {"draft": actions}

        def look():
            now = self.store.all()
            target = _target(actions, {p["id"] for p in now["project"]}, {o["id"] for o in now["organizer"]}, {b["id"] for b in now["build"]})
            old = next((d for d in now["draft"] if d["project"] == target), None)
            after, _, told = self._look(actor, message, actions, {target: old["show"].get("plan")} if old else {})
            show = next(p for p in after["project"] if p["id"] == target)
            changed = {e["id"] for e in after["did"] if e["kind"] == "part"}
            data = {"project": target, "say": message, "actions": actions, "show": {k: v for k, v in show.items() if k not in ("id", "rev", "path")},
                    "parts": [{k: v for k, v in p.items() if k != "path"} for p in after["part"] if p["id"] in changed]}
            id = old["id"] if old else f"draft-{now['version'] + 1}"
            save = {"do": "edit", "id": id, "rev": old["rev"], "set": data} if old else {"do": "create", "kind": "draft", "id": id, "data": data}
            return save, id, told

        with self._one:
            if self.store.known(ref):
                done = self.store.apply(ref, actor, message, [{}], asked=asked)
                return {**done, "id": self.store.history(limit=1, before=done["change"] + 1)[0]["did"][0]["id"], "projects": {}}
            _not_a_draft(actions)
            return self._settled(look, lambda save, id, told: {**self.store.apply(ref, actor, message, [save], asked=asked), "id": id, "projects": told})

    def _keep(self, actor, message, asked):
        """The person keeps a draft: exactly what they saw becomes one change, or nothing does. Returns the actions, those that Pinbin adds, and the projects."""
        a = asked[0]
        if set(a) != {"do", "id", "rev"}:
            raise Invalid("keep needs these fields: id, rev")
        part = next((p for p in self.store.all()["part"] if p["id"] == a["id"] and "newshape" in p), None)
        if part:
            do = [{"do": "edit", "id": part["id"], "rev": a["rev"], "set": {"shape": part["newshape"], "newshape": {}}}]
            return do, *self._look(actor, message, do, kept=True)[1:]
        d = next((d for d in self.store.all()["draft"] if d["id"] == a["id"]), None)
        if d is None:
            raise Missing(f"{a['id']} is not a draft, and no new model waits for it")
        if a["rev"] != d["rev"]:
            raise Conflict("The draft changed in the meantime. Look at it again before you keep it.")
        _, more, told = self._look(actor, message, d["actions"], {d["project"]: d["show"]["plan"]})
        if told.get(d["project"], {}).get("layout") == "new":
            raise Conflict("A part or the project changed since this draft, and its layout is no longer right. Ask your agent for a new draft.")
        more.append({"do": "remove", "id": d["id"], "rev": d["rev"]})
        return d["actions"], more, told

    def _deep(self, actions):
        """Can these actions change a project? A count, a shopping row, a mark on a step, or a quick note, place or archive cannot."""
        if not isinstance(actions, list):
            return False
        kinds = {r["id"]: k for k, l in self.store.all().items() if isinstance(l, list) for r in l}
        for a in actions:
            if not isinstance(a, dict):
                continue
            if a.get("do") in ("undo", "restore", "model") or a.get("do") == "create" and a.get("kind") == "project":
                return True
            if a.get("do") == "edit" and isinstance(a.get("id"), str):
                kind = kinds.get(a["id"], "part")  # A new record can come from an action before this one
                fields = a.get("set")
                if kind == "part" and not (isinstance(fields, dict) and set(fields) <= QUICK_PART):
                    return True
                if kind == "project" and not (isinstance(fields, dict) and set(fields) <= {"archived"}):
                    return True
            if a.get("do") == "create" and a.get("kind") == "part" and isinstance(a.get("data"), dict) and {"fit", "shape", "newshape"} & set(a["data"]):
                return True
        return False

    def _look(self, actor, message, actions, start=None, kept=False):
        """start: the layout that a draft has for its project. kept: the person keeps a model."""
        for a in actions if isinstance(actions, list) else ():
            data = a.get("data", a.get("set")) if isinstance(a, dict) else None
            if isinstance(data, dict) and "plan" in data:
                raise Invalid("Leave plan out. Pinbin makes the layout itself.")
            if isinstance(data, dict) and data.get("shape") and not kept:
                raise Invalid("A new 3D model waits for the person. Send it as newshape. It becomes shape when they keep it.")
        before = self.store.all()
        after, effects = self.store.dry(actor, message, actions)
        after["did"] = effects
        self._shapes(actions, after)
        ids = self._touched(after, effects)
        # Parts with a new fit are checked as well when no project uses them yet
        fits = [e["id"] for e in effects if e["kind"] == "part" and (e["do"] in ("create", "restore") or "fit" in e.get("set", {}))]
        fits = [p["id"] for p in after["part"] if p["id"] in fits and "fit" in p]
        desk = {b["project"] for b in after["build"] if _on_the_desk(b)}  # These are on the real desk now
        higher = [i for i in self._users(after, _models(effects)) if i not in ids and i not in desk]
        if not ids and not fits:
            return after, *self._higher(before, after, higher)
        saved, was = ({p["id"]: p.get("plan") for p in w["project"]} for w in (after, before))
        for p in after["project"]:
            if (start or {}).get(p["id"]):
                p["plan"] = start[p["id"]]
        if fits:
            said = self.engine.ask({"do": "check", "before": _small(before, ()), "after": _small(after, ()), "projects": [], "fits": fits, "stay": []})
            if said["wrong"]:
                raise Invalid("Not saved. " + " | ".join(dict.fromkeys(said["wrong"])))
        by_id = {p["id"]: p for p in after["project"]}
        checked, wrong = {}, []
        for id in ids:
            p = by_id[id]
            try:
                said = self.engine.ask({"do": "check", "before": _small(before, [id]), "after": _small(after, [id]), "projects": [id], "fits": [], "stay": [id] if id in desk else []})
            except TimedOut:
                raise TimedOut(f"The planner took too long for {p['name']} ({id}), so nothing was saved. Use fewer parts, or try again.") from None
            wrong += said["wrong"] + said["projects"][id].get("wrong", [])
            checked[id] = said["projects"][id]
        if wrong:
            raise Invalid("Not saved. " + " | ".join(dict.fromkeys(wrong)))
        more, told = [], {}
        for id in ids:
            new, p = checked[id], by_id[id]
            self._keep_the_desk(after, p, new)
            if "plan" in new:
                p["plan"] = new["plan"]
            if id in desk and p["plan"] != was.get(id, p["plan"]):  # Also when an undo brings back an earlier layout
                raise _other_layout(p)
            if p["plan"] != saved[id]:
                more.append({"do": "edit", "id": id, "rev": p["rev"], "set": {"plan": p["plan"]}})
            told[id] = {"layout": "new" if "plan" in new else "kept", "steps": len(new["steps"]), "check": new["check"]}
            note = _layout_note(p, was.get(id), after["part"])
            if note:
                told[id]["note"] = note
        also, them = self._higher(before, after, higher)
        return after, more + also, {**told, **them}

    def _higher(self, before, after, ids):
        """A new model can be higher, and then a wire goes through it. These projects get another layout if there is one. A model is never refused for this: the page shows the wire as Stop."""
        more, told = [], {}
        by_id = {p["id"]: p for p in after["project"]}
        for id in ids:
            try:
                said = self.engine.ask({"do": "check", "before": _small(before, [id]), "after": _small(after, [id]), "projects": [id], "fits": [], "stay": []})["projects"]
            except Trouble:
                continue
            new = said.get(id, {})
            if "plan" in new:
                p = by_id[id]
                p["plan"] = new["plan"]
                more.append({"do": "edit", "id": id, "rev": p["rev"], "set": {"plan": new["plan"]}})
                told[id] = {"layout": "new", "steps": len(new["steps"]), "check": new["check"]}
        return more, told

    def _shapes(self, actions, after):
        """Can each new 3D model be drawn, and does it have the pins of its part?"""
        parts, all = {p["id"]: p for p in after["part"]}, []
        for a in actions if isinstance(actions, list) else ():
            data = a.get("data", a.get("set")) if isinstance(a, dict) else None
            p = parts.get(a.get("id")) if isinstance(data, dict) and isinstance(a.get("id"), str) else None
            if p:
                all += [[p["id"], p[k], p.get("pins", [])] for k, when in (("shape", {"shape"}), ("newshape", {"newshape", "pins"})) if k in p and when & set(data)]
        wrong = self.engine.ask({"do": "shapes", "all": all}) if all else []
        if wrong:
            raise Invalid("Not saved. " + " | ".join(wrong))

    @staticmethod
    def _touched(after, effects):
        did = [e for e in effects if e["do"] != "count"]
        parts = {e["id"] for e in did if e["kind"] == "part" and set(e.get("set", {"fit": 1})) - set(NOT_FOR_PLANS)}
        parts |= {p["id"] for p in after["part"] if (p.get("fit") or {}).get("like") in parts}  # It stands like a part that changed
        plans = {e["id"] for e in did if e["kind"] == "project" and set(e.get("set", {"plan": 1})) != {"archived"}}  # The archive changes nothing on the desk
        long = _models(effects)  # Another model can make a breadboard shorter
        wires = {e["id"] for e in did if e["kind"] == "part" and "fit" in e.get("set", {"fit": 1})}  # What a wire can take. The layout names the wires of a breadboard
        return [p["id"] for p in after["project"] if p["id"] in plans or "solder" not in p and (p.get("bread", "bread") in long or wires & {w["k"] for w in p.get("plan", {}).get("wires", [])}) or "solder" in p and not wires.isdisjoint(cable_kinds(p)) or p["id"] in Work._users(after, parts)]

    @staticmethod
    def _users(after, parts):
        return [p["id"] for p in after["project"] if parts & {p["board"], p.get("wire"), *(b["part"] for b in (p.get("boards") if isinstance(p.get("boards"), dict) else {}).values() if isinstance(b, dict) and "part" in b), *(o["part"] for o in p["with"].values())}]

    @staticmethod
    def _keep_the_desk(after, project, new):
        for b in after["build"]:
            if b["project"] != project["id"] or not _on_the_desk(b):
                continue
            if new.get("moved"):
                raise _other_layout(project)
            lost = [s for s in b.get("done", []) if s in new["old"] and s not in new["steps"]]
            if lost and b["state"] == "building":
                raise Conflict(f"The person did these steps of {project['name']} already, and this change removes them or gives them another title: {', '.join(lost)}")


def _other_layout(project):
    return Conflict(f"The person is building {project['name']} or has built it, and this change needs another layout. The picture would not match "
                    "the desk. Ask the person first. They can take it apart, or you can make a new project with another id.")


def _not_a_draft(actions):
    """Only Pinbin writes a draft. The person can remove one, and an undo can bring it back."""
    for a in actions if isinstance(actions, list) else ():
        if isinstance(a, dict) and (a.get("do") == "keep" or a.get("kind") == "draft" or a.get("do") in ("create", "edit") and isinstance(a.get("id"), str) and DRAFT.fullmatch(a["id"])):
            raise Invalid("Pinbin writes drafts itself. Send the change of the project with draft: true. To keep a draft, send keep as the only action.")


def _target(actions, projects, organizers=(), builds=()):
    """The one project of a draft."""
    ok = [a for a in actions if isinstance(a, dict) and a.get("do") in ("create", "edit")] if isinstance(actions, list) else []
    if any(a.get("kind") == "organizer" or a["do"] == "edit" and a.get("id") in organizers for a in ok):
        raise Invalid("An organizer cannot wait in a draft. Send it on its own, without draft.")
    if any(a.get("kind") == "build" or a["do"] == "edit" and a.get("id") in builds for a in ok):
        raise Invalid("A build cannot wait in a draft. Send it on its own, without draft.")
    if not ok or len(ok) != len(actions):
        raise Invalid("A draft can only create or edit records. Counts and removals wait until the person keeps it.")
    l = {a["id"] for a in ok if isinstance(a.get("id"), str) and (a.get("kind") == "project" or a["do"] == "edit" and a["id"] in projects)}
    if len(l) != 1:
        raise Invalid("A draft needs exactly one project. New and changed parts and rows for To Buy can come along. A new 3D model waits by itself: send it as newshape, without draft.")
    return l.pop()


def _on_the_desk(build):
    """Does something of this build exist? A finished one can be without marks, because the person said only that it works."""
    return build["state"] == "built" or build["state"] == "building" and bool(build.get("done"))


def _models(effects):
    """The parts that get another 3D model, or lose one."""
    return {e["id"] for e in effects if e["kind"] == "part" and set(MODELS) & set(e.get("set", {}))}


def _small(workshop, ids):
    """Only what the engine needs. The same question then has the same answer, also after a count changed. It needs a model only for a part of these projects, and for each breadboard."""
    show = [{k: v for k, v in p.items() if k != "path"} | {"rev": 1} for p in workshop["project"] if p["id"] in ids]
    high = {i for p in show for i in (p["board"], *(b["part"] for b in (p.get("boards") if isinstance(p.get("boards"), dict) else {}).values() if isinstance(b, dict) and "part" in b), *(o["part"] for o in p["with"].values()))}
    keep = lambda p, k: k not in NOT_FOR_PLANS or k in MODELS and (p["id"] in high or p[k].get("ready") == "breadboard")
    return {"part": [{k: v for k, v in p.items() if keep(p, k)} | {"rev": 1, "owned": 0} for p in workshop["part"]], "project": show}
