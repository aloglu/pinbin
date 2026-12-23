"""Collect the fixed, user-facing texts in Pinbin's code, for the plain-language (STE) check.

A text is a string literal with at least 6 words. Template parts like ${x} or {x} become the word X.
Instruction-like keys (text, body, b, action, title) are checked as instructions; the rest as descriptions.
"""
from __future__ import annotations

import ast
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_FILES = [
    "pinbin/web/page.js",
    "pinbin/web/records.js",
    "pinbin/web/save.js",
    "pinbin/web/viewer.js",
    "pinbin/web/projects.js",
    "pinbin/web/scene.js",
    "pinbin/web/engine/core.js",
    "app/static/js/components/project-profile.js",
    "app/static/js/components/project-desk.js",
    "app/static/js/components/project-history.js",
    "app/static/js/components/sample-tests.js",
    "docs/design/build-step.mjs",
    "app/static/js/components/jumper.js",
    "app/static/js/components/build-jumper.js",
    "app/static/js/components/jumper-routes.js",
    "app/static/js/components/part-model.js",
    "app/static/js/components/library.js",
    "app/static/js/components/catalog.js",
    "app/static/js/build-guide.js",
    "app/static/js/rules.js",
    "app/static/js/inspectors.js",
    "app/static/js/views/project-build.js",
    "app/static/js/build-export.js",
    "app/static/js/breadboard.js",
]
PY_FILES = ["app/circuit.py", "app/project_code.py", "app/wokwi.py"]
_JS_STR = re.compile(r"(?P<key>\b[a-zA-Z_]\w*\s*:\s*)?(?P<q>['`\"])(?P<s>(?:\\.|(?!(?P=q)).)*?)(?P=q)", re.DOTALL)
INSTRUCTION_KEYS = {"text", "body", "b", "action", "autoAction", "autoNote"}


def _segments(s: str) -> list[str]:
    """Plain text parts of a string. HTML tags and template parts end a part (each is shown on its own)."""
    s = re.sub(r"\$\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}", " X ", s)
    s = s.replace("\\'", "'").replace('\\"', '"').replace("\\n", " ")
    return [re.sub(r"\s+", " ", part).strip() for part in re.split(r"<[^>]*>", s)]


def _is_prose(s: str) -> bool:
    words = re.findall(r"[A-Za-z][a-z]+", s)
    if s.count(";") > 2 or s.count("{") > 1:  # CSS or code, not prose
        return False
    return len(words) >= 6 and not re.search(r"[{};]\s*$|^\s*[.#\[]|class=|=>|\bfunction\b|\bconst\b", s)


def js_texts() -> list[tuple[str, int, str, str]]:
    out = []
    for rel in JS_FILES:
        src = (ROOT / rel).read_text(encoding="utf-8")
        for m in _JS_STR.finditer(src):
            key = (m.group("key") or "").split(":")[0].strip()
            kind = "instruction" if key in INSTRUCTION_KEYS else "description"
            for s in _segments(m.group("s")):
                if _is_prose(s):
                    out.append((rel, src.count("\n", 0, m.start()) + 1, kind, s))
    return out


def py_texts() -> list[tuple[str, int, str, str]]:
    out = []
    for rel in PY_FILES:
        tree = ast.parse((ROOT / rel).read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "report":
                for arg in node.args[1:3]:
                    text = arg.value if isinstance(arg, ast.Constant) else "".join(
                        chunk.value if isinstance(chunk, ast.Constant) else "X" for chunk in arg.values
                    )
                    out.append((rel, arg.lineno, "instruction", text))
            if isinstance(node, ast.Dict):
                for k, v in zip(node.keys, node.values):
                    key = k.value if isinstance(k, ast.Constant) else ""
                    if key not in ("title", "body"):
                        continue
                    if isinstance(v, ast.JoinedStr):
                        s = "".join(p.value if isinstance(p, ast.Constant) else "X" for p in v.values)
                    elif isinstance(v, ast.Constant) and isinstance(v.value, str):
                        s = v.value
                    else:
                        continue
                    s = re.sub(r"\s+", " ", s).strip()
                    if _is_prose(s):
                        out.append((rel, v.lineno, "instruction" if key == "body" else "description", s))
    return out


def all_texts() -> list[tuple[str, int, str, str]]:
    return js_texts() + py_texts()
