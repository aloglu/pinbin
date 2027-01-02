"""Pinbin is empty until somebody fills it, and the public project holds nothing of a real workshop."""

import json
import re

import pytest
from fastapi.testclient import TestClient

from pinbin.server import create_app
from pinbin.store import Store
from tests import private

FILES = private.public()
if not FILES:  # The mutation tests run in a copy that git does not know
    pytest.skip("git does not know this folder", allow_module_level=True)

# ---- A stranger installs Pinbin


def test_a_new_pinbin_is_empty(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path, "", ""), base_url="http://localhost") as c:
        got = c.get("/api/workshop").json()
        assert got.pop("version") == 0 and set(got) >= set(private.KINDS)
        assert {k: v for k, v in got.items() if v} == {}
        assert c.get("/api/history").json() == []
        r = c.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "look", "arguments": {}}}).json()["result"]["content"][0]["text"]
        assert [line for line in r.splitlines()[1:] if line and not re.match(r"[A-Z ]+: ", line)] == ["Nothing"] * 3, r
    assert [f.name for f in (tmp_path / "photos").glob("*")] == []


# ---- What the public files may hold

# Where a web address may lead. A page of a shop or a maker belongs into the record of a part, so it is data
INVENTED = re.compile(r"(^|\.)(example|invalid|test|localhost)$|^(www\.)?example\.(com|org)$|\.example\.com$|^localhost(\.bad)?$|^testserver$|^127\.0\.0\.1$|^192\.168\.1\.2$|^[a-z]+$|^a\.(b|com)$|^pinbin\.example\.bad$", re.I)
ABOUT = {  # The programs that Pinbin and its tests need, and the rules that they follow
    "bugs.webkit.org", "caddyserver.com", "claude.ai", "claude.com", "developers.cloudflare.com", "docs.docker.com", "docs.github.com", "github.com",
    "modelcontextprotocol.io", "one.dash.cloudflare.com", "pypi.org", "scripts.sil.org", "tailscale.com", "www.w3.org", "your-team.cloudflareaccess.com",
}
EXAMPLES = {  # Sources of the parts that Night light and Knob timer need. They stand only in these files
    "atta.szlcsc.com", "cdn.sparkfun.com", "docs.arduino.cc", "www.arduino.cc", "www.artekit.eu", "www.lcsc.com", "www.onsemi.com", "www.sparkfun.com", "www.ti.com",
}
EXAMPLE_FILES = re.compile(r"tests/parts\.json$|tests/sample\.py$|" + "|".join(map(re.escape, private.EXAMPLES)))
OTHERS = re.compile(r"/vendor/|package-lock\.json$|/fonts/LICENSE")


def leads(files):
    """Each address that is not allowed where it stands"""
    for file, text in files.items():
        if OTHERS.search(file):
            continue
        for host in set(re.findall(r"https?://([\w.-]*\w)", text)):
            if not (INVENTED.search(host) or host in ABOUT or host in EXAMPLES and EXAMPLE_FILES.search(file)):
                yield file, host


def test_no_address_of_a_shop_or_a_maker():
    assert sorted(leads(FILES)) == []
    assert list(leads({"pinbin/kinds.py": "https:" + "//www.ti.com/x", "docs/new.md": "see http:" + "//shop.real/1"})) == [("pinbin/kinds.py", "www.ti.com"), ("docs/new.md", "shop.real")]


def test_the_parts_of_the_tests_are_invented():
    parts, needed = json.loads(FILES["tests/parts.json"]), private.example_parts()
    assert needed <= set(parts)
    for id, p in parts.items():
        hosts = {re.sub(r"https?://([^/]+).*", r"\1", s["url"]) for s in p.get("src", []) if s.get("url")}
        assert id in needed or hosts <= {"maker.example"}, f"{id} is no part of Night light or Knob timer, so it must be invented"


def test_no_photo_backup_or_other_data():
    """A new file of another kind is a decision: is it Pinbin, or is it somebody's workshop? A picture in the docs shows only the invented workshop of tests/sample.py"""
    known = r"""pinbin/examples/(night_light/(project|layout)|part|solder)\.json|pinbin/static/icons/icon-[\w-]+\.png|pinbin/static/(icon|door)\.svg|pinbin/static/app\.webmanifest|pinbin/static/fonts/.*
        |tests/(parts|coverage_min)\.json|tests/projects/(meter|knob_timer)/(project|layout)\.json|tests/models/every-shape\.json|tests/js/(knob_timer\.planned|more-boards\.plans|meter-texts|solder-checks)\.json|tests/js/programs/.*
        |(package|package-lock|stryker\.config)\.json|\.github/workflows/docker\.yml|LICENSE|Dockerfile|docs/images/step\.png|\.env\.example|\.gitignore|\.dockerignore|.*/three-LICENSE\.txt|(compose\.yaml|mise\.toml|pyproject\.toml|requirements(-dev)?\.txt|requirements\.lock)"""
    code = re.compile(r".*\.(js|mjs|py|css|html|md|ino|sh)|" + re.sub(r"\s", "", known))
    assert [f for f in FILES if not code.fullmatch(f)] == []
    photos = [f for f, t in FILES.items() for _ in re.findall(r"data:image/(?:png|jpe?g|webp);base64,[\w+/]{200}", t)]
    assert photos == ["pinbin/static/index.html"], "only the icon of Pinbin for a phone is a picture inside a file"


def test_no_mail_and_no_address_of_a_computer():
    own = re.compile(r"127\.0\.0\.\d+|0\.0\.0\.0|192\.168\.1\.2|1[0-9]{2}\.0\.0\.0|10\.0\.0\.\d+")
    for file, text in FILES.items():
        if OTHERS.search(file):
            continue
        assert {m for m in re.findall(r"(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])", text) if not own.fullmatch(m)} == set(), file
        assert {m for m in re.findall(r"[\w.+-]+@([\w-]+\.[a-z]{2,})\b", text) if not re.search(r"example|users\.noreply|anthropic\.com", m)} == set(), file


# ---- The same question about a real workshop. Only its owner can ask it, because the public project does not know what they own

SENTENCE = "The green lever opens the third door slowly."
BLOCK = [1.25, 7.5, 3.75, 9.125, 2.5, 6.25, 8.75, 4.5]
WORKSHOP = {
    "part": [{"id": "moon-lamp", "name": "Moon lamp, large", "note": "From my aunt", "what": SENTENCE, "owned": 7, "shape": {"items": [{"at": BLOCK[:3], "size": BLOCK[3:]}]}}, {"id": "a", "name": "Uno"}],
    "project": [{"id": "whale", "name": "Night whale", "stages": [{"try": [{"b": "Lift the lid until the small bell rings twice and stops."}]}]}],
}


@pytest.mark.parametrize(
    "text, want",
    [
        ("const lamp = 'moon-lamp';", ["moon lamp"]),
        ("a Moon  Lamp, LARGE one", ["moon lamp", "moon lamp large"]),
        ("// from my aunt", ["from my aunt"]),
        ("NightWhale, night_whale", ["night whale", "whale"]),
        (SENTENCE.upper(), ["“the green lever opens the third door slowly”"]),
        ("until the small bell rings twice and stops", ["“until the small bell rings twice and stops”"]),
        ("until the small bell rings and twice it stops", []),
        (json.dumps(BLOCK), ["numbers 1.25 7.5 3.75 9.125 2.5 6.25 8.75 4.5"]),
        ("[1.25,7.50],[3.75,9.125],[2.5,6.25],[8.75,4.5]", ["numbers 1.25 7.5 3.75 9.125 2.5 6.25 8.75 4.5"]),
        (json.dumps(BLOCK[1:]), []),
        ("an uno and the letter a", ["uno"]),
        ("a lamp for the moon, 7 of them", []),
    ],
)
def test_the_private_check_finds(text, want):
    assert [h for _, h in private.found(WORKSHOP, {"x.js": text})] == want


def test_the_private_check_leaves_out():
    assert private.found(WORKSHOP, {"pinbin/static/vendor/x.js": SENTENCE}) == []  # The code of others
    assert private.found(WORKSHOP, {"pinbin/examples/one/project.json": json.dumps({"what": SENTENCE, "l": BLOCK}), "x.js": SENTENCE + json.dumps(BLOCK)}) == []  # An example stands in public on purpose
    assert private.found({"part": [{"id": "bread-1", "l": [0, 0, 1.5, 0, 0, 1.5, 0, 1.5, 0, 0]}]}, {"x.js": "[0, 0, 1.5, 0, 0, 1.5, 0, 1.5, 0, 0]"}) == []  # Too plain to tell


def test_the_private_check_reads_its_folder(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_PRIVATE", str(tmp_path))
    assert private.mine() is None
    (tmp_path / "workshop.json").write_text(json.dumps(WORKSHOP), "utf-8")
    monkeypatch.setattr(private, "public", lambda: {"x.js": "moon-lamp for a whale"})
    assert private.mine() == [("x.js", "moon lamp"), ("x.js", "whale")]
    (tmp_path / "fine.txt").write_text("whale\n", "utf-8")
    assert private.mine() == [("x.js", "moon lamp")]


def test_nothing_of_my_own_workshop_is_in_public():
    hits = private.mine()
    if hits is None:
        pytest.skip("no copy of a workshop on this computer: see tests/private.py")
    assert hits == [], "python -m tests.private shows this list again"
