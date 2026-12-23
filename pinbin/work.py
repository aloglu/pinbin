"""Changes that touch a project. Pinbin works out the layout and the checks before it saves anything.

A project is only data. When the data or one of its parts changes, the engine looks at it again:
- The layout stays if it is still right. Otherwise the planner makes a new one, and it becomes a part of the same change.
- A project with a mistake is not saved. The answer says what is wrong.
- A project that the person is building keeps its layout and its done steps. Otherwise the picture would not match the desk.
"""

import threading

from .engine import Engine
from .kinds import SOLDERED, Invalid
from .store import Conflict

NOT_FOR_PLANS = ("note", "place", "photo", "owned", "count")


class Work:
    def __init__(self, store, engine=None):
        self.store, self.engine = store, engine or Engine()
        self._one = threading.Lock()

    def change(self, ref, actor, message, actions):
        """Save. Returns what the store returns, and what became of each project."""
        if self.store.known(ref) or not self._deep(actions):
            return {**self.store.apply(ref, actor, message, actions), "projects": {}}
        with self._one:
            _, more, told = self._look(actor, message, actions)
            return {**self.store.apply(ref, actor, message, actions, more), "projects": told}

    def dry(self, actor, message, actions):
        """The same, but nothing is saved. Returns the workshop as it would be, what the actions do, and the projects."""
        with self._one:
            after, _, told = self._look(actor, message, actions)
            return after, after.pop("did"), told

    def _deep(self, actions):
        """Can these actions change a project? A count, a shopping row or a mark on a step cannot."""
        if not isinstance(actions, list):
            return False
        kinds = {r["id"]: k for k, l in self.store.all().items() if isinstance(l, list) for r in l}
        for a in actions:
            if not isinstance(a, dict):
                continue
            if a.get("do") in ("undo", "restore") or a.get("do") == "create" and a.get("kind") == "project":
                return True
            if a.get("do") == "edit" and isinstance(a.get("id"), str) and kinds.get(a["id"]) in ("part", "project"):
                return True
            if a.get("do") == "create" and a.get("kind") == "part" and isinstance(a.get("data"), dict) and "fit" in a["data"]:
                return True
        return False

    def _look(self, actor, message, actions):
        for a in actions if isinstance(actions, list) else ():
            data = a.get("data", a.get("set")) if isinstance(a, dict) else None
            if isinstance(data, dict) and "plan" in data:
                raise Invalid("Leave plan out. Pinbin makes the layout itself.")
        before = self.store.all()
        after, effects = self.store.dry(actor, message, actions)
        after["did"] = effects
        for id in {e["id"] for e in effects if e["kind"] == "project"} & set(SOLDERED):
            raise Conflict(f"{id} is a project in Pinbin’s own files. Use another id.")
        ids = self._touched(after, effects)
        # Parts with a new fit are checked as well when no project uses them yet
        fits = [e["id"] for e in effects if e["kind"] == "part" and (e["do"] in ("create", "restore") or "fit" in e.get("set", {}))]
        fits = [p["id"] for p in after["part"] if p["id"] in fits and "fit" in p]
        if not ids and not fits:
            return after, [], {}
        desk = {b["project"] for b in after["build"] if _on_the_desk(b)}  # These are on the real desk now
        said = self.engine.ask({"do": "check", "before": _small(before, ids), "after": _small(after, ids), "projects": ids, "fits": fits, "stay": [i for i in ids if i in desk]})
        wrong = said["wrong"] + [w for id in ids for w in said["projects"][id].get("wrong", [])]
        if wrong:
            raise Invalid("Not saved. " + " | ".join(dict.fromkeys(wrong)))
        more, told = [], {}
        for id in ids:
            new, p = said["projects"][id], next(p for p in after["project"] if p["id"] == id)
            self._keep_the_desk(after, p, new)
            if "plan" in new:
                more.append({"do": "edit", "id": id, "rev": p["rev"], "set": {"plan": new["plan"]}})
                p["plan"] = new["plan"]
            told[id] = {"layout": "new" if "plan" in new else "kept", "steps": len(new["steps"]), "check": new["check"]}
        return after, more, told

    @staticmethod
    def _touched(after, effects):
        did = {e["id"]: e for e in effects if e["do"] != "count"}
        parts = {i for i, e in did.items() if e["kind"] == "part" and set(e.get("set", {"fit": 1})) - set(NOT_FOR_PLANS)}
        return [p["id"] for p in after["project"] if p["id"] in did or any(o["part"] in parts for o in p["with"].values()) or p["board"] in parts]

    @staticmethod
    def _keep_the_desk(after, project, new):
        for b in after["build"]:
            if b["project"] != project["id"] or not _on_the_desk(b):
                continue
            if new.get("moved"):
                raise Conflict(f"The person is building {project['name']} or has built it, and this change needs another layout. The picture would not match "
                               "the desk. Ask the person first. They can take it apart, or you can make a new project with another id.")
            lost = [s for s in b.get("done", []) if s in new["old"] and s not in new["steps"]]
            if lost and b["state"] == "building":
                raise Conflict(f"The person did these steps of {project['name']} already, and this change removes them or gives them another title: {', '.join(lost)}")


def _on_the_desk(build):
    """Does something of this build exist? A finished one can be without marks, because the person said only that it works."""
    return build["state"] == "built" or build["state"] == "building" and bool(build.get("done"))


def _small(workshop, ids):
    """Only what the engine needs. The same question then has the same answer, also after a count changed."""
    return {"part": [{k: v for k, v in p.items() if k not in NOT_FOR_PLANS} | {"rev": 1, "owned": 0} for p in workshop["part"]],
            "project": [{**p, "rev": 1} for p in workshop["project"] if p["id"] in ids]}
