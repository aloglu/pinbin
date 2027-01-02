"""The number of this Pinbin, and what is new in it. Usage: python tests/release.py [notes]. It stops if the files do not agree."""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
read = lambda name: (ROOT / name).read_text("utf-8")


def number():
    n = re.search(r'^__version__ = "(.+)"$', read("pinbin/__init__.py"), re.M)[1]
    if not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", n):
        raise SystemExit(f"{n} in pinbin/__init__.py must look like 1.2.3.")
    if re.findall(r"ghcr\.io/aloglu/pinbin:(\S+)", read("compose.yaml")) != [n]:
        raise SystemExit(f"compose.yaml must name the image {n}.")
    if set(re.findall(r"aloglu/pinbin/raw/v(\d[\d.]*)/", read("README.md"))) != {n}:
        raise SystemExit(f"README.md must get compose.yaml from v{n}.")
    return n


def notes():
    """What CHANGELOG.md says about this number. The newest one stands first."""
    n, parts = number(), re.split(r"^## (.+)$", read("CHANGELOG.md"), flags=re.M)
    if parts[1:2] != [n] or not parts[2].strip():
        raise SystemExit(f"CHANGELOG.md must begin with what is new in {n}.")
    return parts[2].strip()


if __name__ == "__main__":
    print(notes() if sys.argv[1:] == ["notes"] else number())
