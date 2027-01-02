"""Each example in a guide goes through the same checks as a change of an agent. An example that Pinbin refuses teaches a mistake."""

import json
import re

import pytest
from fastapi.testclient import TestClient

from pinbin.kinds import EXAMPLES, KINDS
from pinbin.mcp import TOPICS
from pinbin.pieces import with_pieces
from pinbin.server import create_app

BLOCK = re.compile(r"^```(?:json)?\n(.*?)\n```$", re.S | re.M)
INVENTED = ("example-solder", "example-part")


@pytest.fixture
def web(tmp_path, monkeypatch):
    """A new Pinbin with nothing in it"""
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path, "", ""), base_url="http://localhost") as c:
        yield c


def use(web, tool, **args):
    r = web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": tool, "arguments": args}}).json()["result"]
    assert not r["isError"], r["content"][0]["text"]
    return r["content"][0]["text"]


def blocks(web, topic):
    text = use(web, "guide", topic=topic)
    assert text.count("```") == 2 * len(BLOCK.findall(text)), topic
    return [json.loads(b) for b in BLOCK.findall(text)]


def records(web):
    now = web.get("/api/workshop").json()
    return [r for k in KINDS for r in now.get(k, [])]


def model_is_right(ask, shape, pins=(), fit=None):
    assert ask({"do": "shapes", "all": [["it", shape, list(pins)]]}) == []
    assert ask({"do": "picture", "shape": shape, "fit": fit})["hints"] == []


def fit_is_right(ask, fit, type="Boards"):
    parts = {"part": [{"id": "it", "rev": 1, "owned": 1, "name": "It", "type": type, "fit": fit}], "project": []}
    assert ask({"do": "check", "before": parts, "after": parts, "projects": [], "fits": ["it"], "stay": []})["wrong"] == []


def test_every_example_in_the_guides_is_right(web):
    ask, seen = web.app.state.work.engine.ask, {}
    whole = next(b for b in blocks(web, "model") if "from" in b)
    for topic in TOPICS:
        for b in blocks(web, topic):
            if isinstance(b, list):
                kind = "actions"  # test_the_invented_examples_work_in_a_new_pinbin sends them
                assert topic in INVENTED
            elif "with" in b:
                kind = "project"  # tests/js/agent.test.mjs plans it
                assert b == {k: v for k, v in EXAMPLES["night"].items() if k != "plan"}
            elif b.get("do") == "model":
                kind, part = "pieces", {"id": b["id"], "rev": b["rev"], "newshape": whole}
                model_is_right(ask, with_pieces([b], [part], None)[0]["set"]["newshape"], whole["pins"])
            elif "stand" in b:
                kind = "stand"
                model_is_right(ask, {**whole, **b}, whole["pins"], {"legs": [["VCC", 0, 0], ["GND", 1, 0]]})
            elif "items" in b:
                kind = "model"
                size = [40, 40]  # A few things alone need a base that fills the size
                model_is_right(ask, b if "from" in b else {"from": whole["from"], "size": size, "items": [{"is": "sheet", "size": size, "at": [0, 0]}, b]}, b.get("pins", []))
            elif "job" in b:
                kind = "fit"
                fit_is_right(ask, b)
            else:
                pytest.fail(f"Nothing checks this example in the guide {topic}: {json.dumps(b)[:80]}")
            seen[kind] = seen.get(kind, 0) + 1
    assert seen == {"fit": 3, "model": 3, "pieces": 1, "stand": 1, "project": 1, "actions": 2}


@pytest.mark.parametrize("topic", INVENTED)
def test_the_invented_examples_work_in_a_new_pinbin(web, topic):
    [actions] = blocks(web, topic)
    assert records(web) == []  # Reading a guide saves nothing
    text = use(web, "change", ref=f"{topic}-0001", message="An example", actions=actions, **({"draft": True} if topic == "example-solder" else {"try": True}))
    assert "Words that this person can find hard" not in text and "Stop" not in text.split("## Steps")[0] and "gray block" not in text
    hosts = re.findall(r"https?://([^/\"]+)", json.dumps(actions))
    assert hosts and set(hosts) == {"maker.example"}
    assert all(a["id"].startswith("demo-") or a["id"] in ("mf", "ff") for a in actions) and all(a["data"]["name"].startswith("Demo ") for a in actions)
    for a in actions:
        if "items" in a["data"].get("newshape", {}):
            model_is_right(web.app.state.work.engine.ask, a["data"]["newshape"], a["data"]["pins"], a["data"]["fit"])


def test_the_solder_example_is_a_safe_project(web):
    [actions] = blocks(web, "example-solder")
    text = use(web, "change", ref="example-safe-1", message="An example", actions=actions, draft=True)
    # By hand from the invented limits: (3.3 V - 1.8 V) / 330 Ω = 4.5 mA, and the LED takes 10 mA. With the 3 mA of the clock, that is 7.5 mA of 200 mA
    assert "At most 5 mA goes through the red LED. It can take 10 mA" in text
    assert "needs about 8 mA. The main board has about 200 mA left" in text
    # The coin cell gives at most 3.1 V, and the holder takes 3.4 V
    assert "does not charge the coin cell, and 3.1 V fits its holder" in text
    order = ["### Ground wires", "### Signal wires", "### External ground wires", "### External signal wires", "### External power wires", "### Check the whole assembly", "### First try on USB", "### Add the coin cell"]
    assert [text.index(g) for g in order] == sorted(text.index(g) for g in order)
    assert text.count("- Check first:") == 1 and "Pinbin did not compile the program" in text  # The only open question

    def refused(**more):
        new = [{**a, "data": {**a["data"], **more.get(a["id"], {})}} for a in actions]
        r = web.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "change", "arguments": {"ref": "example-bad-01", "message": "Bad", "actions": new, "try": True}}}).json()["result"]
        assert r["isError"]
        return r["content"][0]["text"]
    assert "Too much goes through the red LED" in refused(**{"demo-r330": {"fit": {"ohm": 100, "watt": 0.25}}})  # 1.5 V / 100 Ω = 15 mA
    coin = next(a for a in actions if a["id"] == "demo-coin")["data"]["fit"]["solder"]
    assert "Stop" in refused(**{"demo-coin": {"fit": {"solder": {**coin, "power": [3, 3.6]}}}})  # More than the 3.4 V of the holder


def test_a_new_pinbin_shows_no_example(web):
    for topic in TOPICS:
        use(web, "guide", topic=topic)
    assert web.get("/api/workshop").json()["version"] == 0 and records(web) == []
    page = web.get("/").text
    assert "Demo " not in page and "Night light" not in page
