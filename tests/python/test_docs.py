"""Each link in the guides and the notes leads to a file, and to a heading that is there."""

import re
from pathlib import Path

ROOT = Path(__file__).parents[2]
PAGES = [*ROOT.glob("*.md"), *(ROOT / "docs").glob("*.md")]


def anchors(text):
    """The names that GitHub gives to the headings of a page"""
    text, seen = re.sub(r"```.*?```", "", text, flags=re.S), {}
    for title in re.findall(r"^#{1,6} (.+)$", text, re.M):
        title = re.sub(r"\[([^]]*)\]\([^)]*\)", r"\1", title).lower()
        name = re.sub(r"[^\w\- ]", "", title).strip().replace(" ", "-")
        n = seen[name] = seen.get(name, -1) + 1
        yield f"{name}-{n}" if n else name
    yield from re.findall(r'<a id="([^"]+)"', text)


def broken(page, text):
    for to in re.findall(r"\]\(([^)\s]+)\)", re.sub(r"```.*?```|`[^`\n]*`", "", text, flags=re.S)):
        if re.match(r"[a-z]+:", to):
            continue
        path, _, name = to.partition("#")
        file = (page.parent / path).resolve() if path else page
        if not file.exists() or name and name not in anchors(text if file == page else file.read_text("utf-8")):
            yield to


def test_every_link_leads_somewhere():
    assert len(PAGES) > 10
    assert {p.name: b for p in PAGES if (b := list(broken(p, p.read_text("utf-8"))))} == {}


def test_a_wrong_link_is_found():
    page = ROOT / "docs" / "README.md"
    text = "# One thing\n## It’s here: `now`\n## One thing\n[a](docker.md) [b](#one-thing-1) [c](#its-here-now) [d](https://example.com/x) `[e](no.md)`"
    assert list(broken(page, text)) == []
    assert list(broken(page, text + " [f](none.md) [g](#nothing) [h](docker.md#nothing)")) == ["none.md", "#nothing", "docker.md#nothing"]


def test_every_guide_is_in_the_list():
    index = (ROOT / "docs" / "README.md").read_text("utf-8")
    assert [p.name for p in (ROOT / "docs").glob("*.md") if p.name != "README.md" and f"]({p.name}" not in index] == []
