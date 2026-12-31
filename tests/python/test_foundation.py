"""A new workshop, an idea, an inventory check, a draft, Keep, and a fresh read."""
import copy
import json
import subprocess

import pytest
from fastapi.testclient import TestClient

from pinbin.server import create_app
from tests.python.test_agent import change, good, now, use, ready, web


@pytest.fixture
def bench(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path, "", "")) as c:
        parts = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
            "import {parts} from './tests/js/more-boards.mjs'; console.log(JSON.stringify(parts))"]))
        chosen = {p["id"]: p for p in parts if p["id"] in ("slim", "push", "lamp", "r300", "bread", "usbm", "mm", "mf", "link")}
        for k in ("push", "lamp"):
            f = chosen[k]["fit"]
            f["solder"] = {"legs": f["legs"], "put": "The long leg goes into {at plus}. The short leg goes into {at minus}." if k == "lamp" else "Put one leg into {at x} and the other into {at y}."}
        chosen["plate"] = {"name": "Test base", "type": "Boards to build on", "fit": {"solder": {"board": {
            "cols": 12, "rows": 9, "size": [36, 28], "most": 3, "posts": []}}}}
        chosen["wire"] = {"name": "Test wire", "type": "Wires and sockets", "fit": {"amps": 1}}
        chosen["row"] = {"name": "Row", "type": "Wires and sockets", "fit": {"solder": {"me": "the row", "row": 8, "contact": "socket"}}}
        actions = []
        for k, p in chosen.items():
            data = {key: p[key] for key in ("name", "type", "src", "fit") if key in p}
            actions.extend([{"do": "create", "kind": "part", "id": k, "data": data}, {"do": "add", "id": k, "more": 1 if k == "slim" else 10}])
        text, bad = change(c, *actions)
        assert not bad, text
        yield c


def idea(solder):
    parts = {"lamp": {"part": "lamp", "legs": {"plus": "anode", "minus": "GND"}},
             "limit": {"part": "r300", "legs": {"1": "LIGHT", "2": "anode"}},
             "button": {"part": "push", "legs": {"x": "KEY", "y": "GND"}}}
    data = {"name": "Call light", "goal": "Light the lamp while I hold the button.", "board": "slim", "with": parts,
            "stages": [{"name": "First try", "try": [{"t": "Try the button", "b": "Hold the button. Then let go.",
                "res": [["On only while held", "ok", "It works."], ["Always on or off", "stop", "Unplug the cable. Check the wires."]]}]}],
            "code": "const byte LIGHT = 1;\nconst byte KEY = 2;\nvoid setup() { pinMode(LIGHT, OUTPUT); pinMode(KEY, INPUT_PULLUP); }\nvoid loop() { digitalWrite(LIGHT, !digitalRead(KEY)); }"}
    if solder:
        legs = {"GND": "GND", "D1": "LIGHT", "D2": "KEY", "3V3": "3V3"}
        parts["main"] = {"part": "slim", "beside": True, "legs": legs}
        parts["header"] = {"part": "row", "n": 4, "edge": "left", "legs": {"1": "GND", "2": "LIGHT", "3": "KEY", "4": "3V3"}}
        data.update(board="plate", wire="wire", nets={"3V3": {"job": "power"}}, solder=[{"on": [k]} for k in ["limit", "lamp", "button", "header"]])
        data["stages"][0]["try"].insert(0, {"t": "Plug in USB", "b": "Connect the USB cable. Send the program.", "copy": True})
    return {"do": "create", "kind": "project", "id": "call", "data": data}


@pytest.mark.parametrize("method", ["breadboard", "solder"])
def test_call_light(bench, method):
    solder = method == "solder"
    project = idea(solder)
    c, goal = bench, project["data"]["goal"]
    assert c.get("/api/workshop").json()["project"] == []
    first = good(c, "feasibility", goal=goal)
    assert "Inventory only" in first and "plate" in first and "slim" in first
    ids = ["slim", "lamp", "r300", "push"] + (["plate", "wire", "row"] if solder else ["bread"])
    result = good(c, "feasibility", goal=goal, ids=ids, method=method)
    assert "No known shortage" in result and "usbm" in result
    for old, new, error in [("INPUT_PULLUP", "OUTPUT", "touch minus"), ("INPUT_PULLUP", "INPUT", "nothing to rest"),
                            ("void loop() {", "void loop() { int n = ;", "syntax")]:
        bad_project = copy.deepcopy(project)
        bad_project["data"]["code"] = project["data"]["code"].replace(old, new)
        text, bad = change(c, bad_project, draft=True)
        assert bad and error in text, text
    assert not c.get("/api/workshop").json()["draft"]
    trial, bad = change(c, project, **{"try": True})
    assert not bad and "Check the program" in trial, trial
    assert not c.get("/api/workshop").json()["draft"]
    text, bad = change(c, project, draft=True)
    assert not bad, text
    assert "did not compile" in text and "Stop." not in text.split("## Parts")[0]
    draft, = c.get("/api/workshop").json()["draft"]
    text, bad = change(c, {"do": "keep", "id": draft["id"], "rev": draft["rev"]})
    assert not bad, text
    saved = now(c, "project", "call")
    plan = saved["plan"]
    assert saved["with"] == project["data"]["with"]
    report = good(c, "read", ids=["call"]).split("## Checks")[-1]
    assert "has a resistor" in report and "Stop." not in report.split("## Parts")[0]
    assert "r300: needs 1" in report and "did not compile" in report
    if solder:
        cables, = plan["cables"].values()
        assert {(w["net"], w["a"], w["b"]) for w in cables} == {
            ("KEY", "main.D2", "header.3"), ("LIGHT", "main.D1", "header.2"),
            ("GND", "main.GND", "header.1"), ("3V3", "main.3V3", "header.4")}
        wires, = plan["wires"].values()
        for net, ends in {"KEY": {"header.3", "button.x"}, "LIGHT": {"header.2", "limit.1"},
                          "anode": {"limit.2", "lamp.plus"}, "GND": {"lamp.minus", "button.y", "header.1"}}.items():
            assert {w[k] for w in wires if w["net"] == net for k in ("a", "b")} == ends
        order = ["Keep USB away", "Ground wires", "Signal wires", "External ground", "External signal", "External power", "Check the whole assembly", "Plug in USB", "Try the button"]
    else:
        assert plan["pin"]["LIGHT"] != plan["pin"]["KEY"]
        for net in ("LIGHT", "KEY"):
            pin = plan["pin"][net].removeprefix("U.")
            assert f"const byte {net} = {pin.removeprefix('D')};" in report
            assert f"the {pin} pin" in report
        assert {"LIGHT", "KEY", "GND"} <= {w["net"] for w in plan["wires"]}
        order = ["Unplug everything", "Ground wires", "Signal wires", "Check before you add power", "Plug in the USB cable", "Try the button"]
    steps = report.split("## Steps:")[-1]
    places = [steps.index(label) for label in order]
    assert places == sorted(places), steps


def test_before_design(web):
    before = web.get("/api/workshop").json()
    for goal in (" ", "x" * 501):
        message, bad = use(web, "feasibility", goal=goal)
        assert bad and "Give a goal in 1 to 500 characters." in message
    inventory = good(web, "feasibility", goal="x" * 500)
    assert "Goal: " + "x" * 500 in inventory and "Inventory only" in inventory
    assert "Breadboard, USB" in inventory and "Solder, permanent" in inventory
    chosen = good(web, "feasibility", goal="Count lamps", ids=["ledy"], method="solder")
    assert "Solder, permanent" in chosen and "Breadboard, USB" not in chosen
    assert "no solder fit" not in good(web, "feasibility", goal="Choose parts", ids=["bread"])
    text = good(web, "feasibility", goal="Use two sensors", ids=["sensor-a", "sensor-a", "charger", "ledy", "absent"])
    for phrase in ("short by 2", "ordered 1", "needs a count", "charger has no circuit data", "absent has no record", "details to verify"):
        assert phrase in text, text
    assert web.get("/api/workshop").json() == before

@pytest.mark.parametrize("method", ["breadboard", "solder"])
def test_read_a_sensor(bench, method):
    """A 2 mA sensor needs 3 to 3.6 V. The analog signal goes into a measuring pin."""
    c = bench
    slim, warm = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import {parts} from './tests/js/more-boards.mjs'; console.log(JSON.stringify(['slim','warm'].map(k=>parts.find(p=>p.id==k).fit)))"]))
    del slim["checks"]
    slim["solder"] = {"legs": slim["legs"], "supply": {"3V3": {"volts": 3.3}, "5V": {"volts": 5}},
                      "pin": {"volts": 3.3, "ma": 20, "most": 3.6, "reads": 3.3, "low": .8, "high": 2, "measure": ["A0", "A1"]},
                      "free": [n for n, x, y in slim["legs"] if n not in ("GND", "GND2", "3V3", "5V")]}
    warm["solder"] = {"legs": warm["legs"], "gets": [["VCC", 3, 3.6]], "ma": 2,
                      "put": "Put VCC into {at VCC}. Put GND into {at GND}. Check the middle pin."}
    actions = []
    for part, name, fit in [("dual", "Small board", slim), ("probe", "Heat sensor", warm),
                            ("base", "Large base", {"solder": {"board": {"cols": 18, "rows": 14, "size": [52, 42], "posts": [], "most": 3}}})]:
        actions += [{"do": "create", "id": part, "kind": "part", "data": {"name": name, "type": "Boards", "fit": fit}},
                    {"do": "add", "id": part, "more": 1}]
    text, bad = change(c, *actions)
    assert not bad, text
    solder = method == "solder"
    goal = "Show the heat sensor reading on my computer."
    result = good(c, "feasibility", goal=goal, ids=["probe", "dual"] + (["base", "wire"] if solder else ["bread"]), method=method)
    assert "No known shortage" in result, result
    data = {"name": "Heat reading", "goal": goal, "board": "dual",
            "with": {"sensor": {"part": "probe", "legs": {"VCC": "3V3", "GND": "GND", "OUT": "HEAT"}}},
            "code": "const byte HEAT = A0;\nvoid setup() { Serial.begin(9600); }\nvoid loop() { Serial.println(analogRead(HEAT)); delay(500); }",
            "stages": [{"name": "First try", "try": [{"t": "Read the number", "b": "Open the serial monitor. Set the speed to 9600.",
                         "res": [["Numbers appear", "ok", "Check the reading."], ["Blank or odd text", "stop", "Unplug USB. Check the cable and the speed."]]}]}]}
    if solder:
        data["with"]["main"] = {"part": "dual", "legs": {"GND2": "GND", "3V3": "3V3", "A0": "HEAT"}}
        data.update(board="base", wire="wire", solder=[{"on": ["main"]}, {"on": ["sensor"]}], nets={"3V3": {"job": "power"}})
        data["stages"][0]["try"].insert(0, {"t": "Plug in USB", "b": "Connect USB. Send the program.", "copy": True})
    action = {"do": "create", "kind": "project", "id": "heat", "data": data}
    wrong = copy.deepcopy(action)
    wrong["data"]["with"]["sensor"]["legs"]["VCC"] = "5V"
    if solder:
        wrong["data"]["with"]["main"]["legs"].pop("3V3")
        wrong["data"]["with"]["main"]["legs"]["5V"] = "5V"
        wrong["data"]["nets"] = {"5V": {"job": "power"}}
    text, bad = change(c, wrong, **{"try": True})
    assert bad and "does not fit 5 V" in text, text
    text, bad = change(c, action, draft=True)
    assert not bad, text
    draft, = c.get("/api/workshop").json()["draft"]
    text, bad = change(c, {"do": "keep", "id": draft["id"], "rev": draft["rev"]})
    assert not bad, text
    plan = now(c, "project", "heat")["plan"]
    report = good(c, "read", ids=["heat"]).split("## Checks")[-1]
    assert "Stop." not in report.split("## Parts")[0] and "Check the program" in report
    if solder:
        wires, = plan["wires"].values()
        assert {w["net"]: {w["a"], w["b"]} for w in wires} == {
            "GND": {"main.GND2", "sensor.GND"}, "3V3": {"main.3V3", "sensor.VCC"}, "HEAT": {"main.A0", "sensor.OUT"}}
    else:
        assert plan["pin"]["HEAT"] in ("U.A0", "U.A1")
        assert {"HEAT", "GND", "3V3"} <= {w["net"] for w in plan["wires"]}
    steps = report.split("## Steps:")[-1]
    assert steps.index("Ground wires") < steps.index("Signal wires") < steps.index("Power wires") < steps.index("Plug in") < steps.index("Read the number")
