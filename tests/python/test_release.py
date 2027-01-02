"""A release: one number everywhere, exact packages, and old code that leaves newer records alone."""

import re
import sqlite3
import tempfile
from pathlib import Path

import pytest
from packaging.requirements import Requirement
from packaging.utils import canonicalize_name

from pinbin import __version__
from pinbin.engine import Engine
from pinbin.store import VERSION, Store
from tests import image, release

ROOT = Path(__file__).parents[2]


def test_one_number_everywhere():
    assert release.number() == __version__ and release.notes()


@pytest.mark.parametrize("name, old, new, says", [
    ("pinbin/__init__.py", f'"{__version__}"', '"1.2"', "must look like 1.2.3"),
    ("compose.yaml", f"pinbin:{__version__}", "pinbin:latest", "compose.yaml must name"),
    ("CHANGELOG.md", f"## {__version__}\n", f"## 99.0.0\n\nMore.\n\n## {__version__}\n", "CHANGELOG.md must begin"),
])
def test_a_number_that_differs_stops_the_release(monkeypatch, name, old, new, says):
    real = release.read
    assert old in real(name)
    monkeypatch.setattr(release, "read", lambda n: real(n).replace(old, new) if n == name else real(n))
    with pytest.raises(SystemExit, match=re.escape(says)):
        release.notes()


def test_only_a_tag_makes_a_release():
    """A push to a branch must never publish anything, and nobody can start a release by hand without a tag."""
    flow = (ROOT / ".github/workflows/docker.yml").read_text("utf-8")
    assert "workflow_dispatch" not in flow and "schedule:" not in flow
    jobs = dict(re.findall(r"^  (\w+):\n((?:    .*\n|\n)+)", flow[flow.index("\njobs:"):], re.M))
    assert set(jobs) == {"test", "verify", "number", "release"}
    assert jobs["number"].startswith("    if: github.ref_type == 'tag'\n") and jobs["release"].startswith("    needs: [verify, number]\n")
    assert [name for name, job in jobs.items() if re.search("skopeo|gh release create|: write", job)] == ["release"]


def test_a_warning_of_docker_is_not_part_of_the_answer(tmp_path, monkeypatch):
    docker = tmp_path / "docker"
    docker.write_text("#!/bin/sh\necho WARNING: another platform >&2\necho abc123\n")
    docker.chmod(0o755)
    monkeypatch.setenv("PATH", f"{tmp_path}:/usr/bin:/bin")
    assert image.start("an-image", tmp_path) == "abc123" and "WARNING" in image.logs("abc123")


def test_the_image_has_exact_packages():
    lock = (ROOT / "requirements.lock").read_text("utf-8")
    exact = {canonicalize_name(n): v for n, v in re.findall(r"^([\w.-]+)==(\S+) \\$", lock, re.M)}
    for line in (ROOT / "requirements.txt").read_text("utf-8").split("\n"):
        if line.strip() and not line.startswith("#"):
            r = Requirement(line)
            assert exact[canonicalize_name(r.name)] in r.specifier, f"Make requirements.lock again: {line}"
    assert all("--hash=sha256:" in block for block in re.split(r"\n(?=[\w.-]+==)", lock)[1:])
    assert "--require-hashes -r requirements.lock" in (ROOT / "Dockerfile").read_text("utf-8")


def test_older_code_leaves_newer_records_alone(tmp_path):
    file = tmp_path / "pinbin.db"
    s = Store(file)
    s.apply("first-part-1", "owner", "A part", [{"do": "create", "kind": "part", "id": "a", "data": {"name": "A", "type": "Tools"}}])
    s.close()
    c = sqlite3.connect(file)
    c.execute("PRAGMA journal_mode = DELETE")
    c.execute(f"PRAGMA user_version = {VERSION + 1}")
    c.close()
    was = file.read_bytes()
    with pytest.raises(RuntimeError, match="A newer Pinbin"):
        Store(file)
    assert file.read_bytes() == was and [f.name for f in tmp_path.iterdir()] == ["pinbin.db"]
    c = sqlite3.connect(file)
    c.execute(f"PRAGMA user_version = {VERSION}")
    c.close()
    s = Store(file)
    assert [p["id"] for p in s.all()["part"]] == ["a"]
    s.close()


@pytest.mark.parametrize("home", ["/somewhere", None])
def test_the_engine_always_has_a_home_folder(tmp_path, monkeypatch, home):
    """A user that exists only as a number, as in compose.yaml, has none. Then there were no pictures of a 3D model."""
    monkeypatch.setattr("os.path.expanduser", lambda p: home or p)
    node = tmp_path / "node"
    node.write_text('#!/bin/sh\nprintf \'"%s"\' "$HOME"\n')
    node.chmod(0o755)
    assert Engine(str(node)).ask({"do": "tell"}) == (home or tempfile.gettempdir())
