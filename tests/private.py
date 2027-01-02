"""Is something of your own workshop in the public project? A public test cannot know the names of your parts without telling them to everybody.
So this one reads a copy of your workshop from a private folder on your computer. Where there is no such folder, there is nothing to compare.

The folder is ~/.local/share/pinbin-private, or the one that PINBIN_PRIVATE names. In it:
  workshop.json  all records, as /api/workshop answers them
  fine.txt       what may stand in public, one per line, as this program prints it after the name of the file. Somebody read each line

Usage: python -m tests.private"""

import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).parents[1]
NAMES = ("id", "name", "model", "place", "photo", "order", "note")  # What a record is called, and what only its owner knows
KINDS = ("part", "buy", "project", "draft", "build", "organizer")
WORDS, NUMBERS, SENTENCE = 8, 8, 5  # So many in a row that are equal are a copy, not an accident. A whole sentence counts from 5 words
WORD, NUMBER = re.compile(r"[^\W_]+"), re.compile(r"(?<![\w.])-?(?:\d+(?:\.\d+)?|\.\d+)(?![\w.])")
EXAMPLES = ("pinbin/examples/", "tests/projects/knob_timer/")  # Night light and Knob timer stand in public on purpose, and so do the legs and limits of their parts in tests/parts.json


def folder():
    return Path(os.environ.get("PINBIN_PRIVATE") or "~/.local/share/pinbin-private").expanduser()


def public(root=ROOT):
    """Each file that git has or would take, with its text."""
    r = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=root, capture_output=True)
    names = [n for n in r.stdout.decode().split("\0") if n and (root / n).is_file()]
    return {n: (root / n).read_bytes().decode("utf-8", "replace") for n in sorted(names)}


def example_parts():
    """The parts that Night light and Knob timer need, and what each project on a breadboard needs besides."""
    projects = [json.loads(f.read_text("utf-8")) for e in EXAMPLES for f in sorted((ROOT / e).glob("**/project.json"))]
    return {"bread", "mm", "mf", "link", "usbb"} | {p["board"] for p in projects} | {w["part"] for p in projects for w in p["with"].values()}


def _leaves(value):
    for v in value.values() if isinstance(value, dict) else value if isinstance(value, list) else ():
        yield from _leaves(v)
    if not isinstance(value, (dict, list)):
        yield value


def _runs(items, n):
    return {tuple(items[i : i + n]) for i in range(len(items) - n + 1)}


def words(text):
    return WORD.findall(text.casefold())


def _said(value):
    texts = [v for v in _leaves(value) if isinstance(v, str)]
    whole = {tuple(words(s)) for v in texts for s in re.split(r"[.!?:;](?=\s|$)|\n", v)}
    return {r for v in texts for r in _runs(words(v), WORDS)} | {w for w in whole if SENTENCE <= len(w) < WORDS}


def _numbers(value):  # 0, 0, 1, 0 … stands everywhere, so a run needs four sizes with a point
    l = [float(v) for v in _leaves(value) if isinstance(v, (int, float)) and not isinstance(v, bool)]
    return {r for r in _runs(l, NUMBERS) if len({abs(n) for n in r if n % 1}) >= 4}


def found(workshop, files):
    """[(file, what stands in it)]: the names of a workshop, its sentences, and the numbers of its models"""
    mine = [r for k in KINDS for r in workshop.get(k, [])]
    names = {tuple(words(r[k])) for r in mine for k in NAMES if isinstance(r.get(k), str)}
    names = {n for n in names if len("".join(n)) > 2}
    parts = json.loads(files.get("tests/parts.json", "{}"))
    known = [json.loads(t) for f, t in files.items() if f.startswith(EXAMPLES) and f.endswith(".json")] + [parts[p] for p in example_parts() & parts.keys()]
    code = [t for f, t in files.items() if f.startswith(EXAMPLES)]
    said = {r for m in mine for r in _said(m)} - _said(known + code)
    sizes = {r for m in mine for r in _numbers(m)} - _numbers(known)
    lengths, out = {len(n) for n in names}, []
    for file, text in files.items():
        if "/vendor/" in file:  # The code of others
            continue
        w = words(f"{file} {text}")
        out += [(file, " ".join(r)) for r in sorted({r for n in lengths for r in _runs(w, n)} & names)]
        out += [(file, f"“{' '.join(r)}”") for r in sorted({r for n in range(SENTENCE, WORDS + 1) for r in _runs(w, n)} & said)]
        out += [(file, "numbers " + " ".join(f"{n:g}" for n in r)) for r in sorted(_runs([float(n) for n in NUMBER.findall(text)], NUMBERS) & sizes)]
    return out


def mine():
    """None: this computer has no copy of a workshop."""
    if not (folder() / "workshop.json").is_file():
        return None
    fine = (folder() / "fine.txt").read_text("utf-8").splitlines() if (folder() / "fine.txt").is_file() else []
    return [(f, h) for f, h in found(json.loads((folder() / "workshop.json").read_text("utf-8")), public()) if h not in fine]


if __name__ == "__main__":
    hits = mine()
    print(f"There is no workshop.json in {folder()}" if hits is None else "\n".join(f"{f}: {h}" for f, h in hits) or "Nothing of your workshop is in the public project.")
    raise SystemExit(bool(hits))
