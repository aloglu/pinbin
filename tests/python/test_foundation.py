"""A new workshop, an idea, an inventory check, a draft, Keep, and a fresh read."""
import copy
import json
import subprocess

import pytest
from fastapi.testclient import TestClient

from pinbin.server import create_app
from tests.sample import DATA, MORE, METER
from tests.python.test_agent import change, good, now, use, ready, web


@pytest.fixture
def bench(tmp_path, monkeypatch):
    monkeypatch.setenv("PINBIN_OPEN", "1")
    with TestClient(create_app(tmp_path, "", ""), base_url="http://localhost") as c:
        parts = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
            "import {parts} from './tests/js/more-boards.mjs'; console.log(JSON.stringify(parts))"]))
        chosen = {p["id"]: p for p in parts if p["id"] in ("slim", "push", "lamp", "r300", "bread", "usbm", "mm", "mf", "link", "r1000", "r1800", "far")}
        for k in ("push", "lamp"):
            f = chosen[k]["fit"]
            f["solder"] = {"legs": f["legs"], "put": "Put its plus leg into {at plus} and its minus leg into {at minus}." if k == "lamp" else "Put one leg into {at x} and the other into {at y}."}
        chosen["second"] = {**chosen["lamp"], "name": "Second lamp"}
        chosen["ff"] = {"name": "Two sockets", "type": "Wires and sockets"}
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
    if solder:
        assert "All selected parts sit beside" in good(c, "feasibility", goal=goal, ids=["plate", "slim", "wire"], method=method)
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
        assert bad and message == "Give a goal in 1 to 500 characters."
    inventory = good(web, "feasibility", goal="x" * 500)
    assert "Goal: " + "x" * 500 in inventory and "Inventory only" in inventory
    assert "Breadboard, USB" in inventory and "Solder, permanent" in inventory
    chosen = good(web, "feasibility", goal="Count lamps", ids=["ledy"], method="solder")
    assert "Solder, permanent" in chosen and "Breadboard, USB" not in chosen
    assert "No known shortage" in good(web, "feasibility", goal="Choose parts", ids=["bread"])
    text = good(web, "feasibility", goal="Use two sensors", ids=["sensor-a", "sensor-a", "charger", "ledy", "absent"])
    for phrase in ("short by 2", "ordered 1", "needs a count", "charger has no circuit data", "absent has no record", "details to verify"):
        assert phrase in text, text
    assert web.get("/api/workshop").json() == before

@pytest.fixture
def lab(bench):
    c = bench
    slim, warm = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import {parts} from './tests/js/more-boards.mjs'; console.log(JSON.stringify(['slim','warm'].map(k=>parts.find(p=>p.id==k).fit)))"]))
    del slim["checks"]
    slim["solder"] = {"contact": "pin", "legs": slim["legs"], "supply": {"3V3": {"volts": 3.3}, "5V": {"volts": 5}},
                      "pin": {"volts": 3.3, "ma": 20, "most": 3.6, "reads": 3.3, "low": .8, "high": 2, "measure": ["A0", "A1"]},
                      "free": [n for n, x, y in slim["legs"] if n not in ("GND", "GND2", "3V3", "5V")]}
    warm["solder"] = {"contact": "pin", "legs": warm["legs"], "gets": [["VCC", 3, 3.6]], "ma": 2,
                      "put": "Put VCC into {at VCC}. Put GND into {at GND}. Check the middle pin."}
    actions = []
    for part, name, fit in [("dual", "Small board", slim), ("probe", "Heat sensor", warm),
                            ("base", "Large base", {"solder": {"board": {"cols": 18, "rows": 14, "size": [52, 42], "posts": [], "most": 3}}})]:
        actions += [{"do": "create", "id": part, "kind": "part", "data": {"name": name, "type": "Boards", "fit": fit}},
                    {"do": "add", "id": part, "more": 1}]
    text, bad = change(c, *actions)
    assert not bad, text
    return c


@pytest.mark.parametrize("method", ["breadboard", "solder"])
def test_read_a_sensor(lab, method):
    """A 2 mA sensor needs 3 to 3.6 V. The analog signal goes into a measuring pin."""
    c = lab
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


def finish(c, data):
    action = {"do": "create", "kind": "project", "id": "trial", "data": data}
    text, bad = change(c, action, draft=True)
    assert not bad, text
    draft, = c.get("/api/workshop").json()["draft"]
    text, bad = change(c, {"do": "keep", "id": draft["id"], "rev": draft["rev"]})
    assert not bad, text
    report = good(c, "read", ids=["trial"]).replace("\u00a0", " ")
    assert "Stop." not in report.split("## Checks")[-1].split("## Parts")[0]
    return now(c, "project", "trial")["plan"], report, report.split("## Steps:")[-1]


@pytest.mark.parametrize("method", ["breadboard", "solder"])
@pytest.mark.parametrize("request_id", ["pair", "lights", "distance"])
def test_complete_request(lab, method, request_id):
    c, solder = lab, method == "solder"
    pins = {"GND2": "GND"}
    if request_id == "pair":
        goal = "Read two devices on the same pair of wires."
        for key in ("left", "right"):
            fit = {"me": "the reader", "job": "Reader", "volts": [3, 3.6], "io": 3.6, "both": ["SDA", "SCL"],
                   "legs": [[n, i, 0] for i, n in enumerate(["VCC", "SCL", "SDA", "GND"])],
                   "body": [{"x": 3.81, "y": 3, "w": 11, "h": 10}], "ways": [{"from": "VCC", "to": "GND", "ma": 2, "one": 1}]}
            fit["solder"] = {"legs": fit["legs"], "gets": [["VCC", 3, 3.6]], "ma": 2}
            text, bad = change(c, {"do": "create", "kind": "part", "id": key, "data": {"type": "Sensors", "name": key.title() + " reader", "fit": fit}},
                               {"do": "add", "id": key, "more": 1})
            assert not bad, text
        parts = {k: {"part": k, "legs": {"VCC": "3V3", "GND": "GND", "SCL": "SCL", "SDA": "SDA"}} for k in ("left", "right")}
        pins.update({"3V3": "3V3", "D20": "SDA", "D21": "SCL"})
        code = """#include <Wire.h>
void setup() { Wire.begin(); Serial.begin(9600); }
void loop() {
  for (int address = 40; address <= 41; address++) {
    Wire.requestFrom(address, 1);
    if (Wire.available()) Serial.println(Wire.read());
  }
  delay(500);
}"""
    elif request_id == "lights":
        goal = "Flash two different lamps in turn."
        parts = {}
        for i, (lamp, label) in enumerate([("lamp", "Upper"), ("second", "Lower")], 1):
            name = label.upper()
            parts[lamp] = {"part": lamp, "name": label + " lamp", "legs": {"plus": label, "minus": "GND"}}
            parts["r" + str(i)] = {"part": "r300", "name": label + " resistor", "legs": {"1": name, "2": label}}
            pins["D" + str(i)] = name
        code = """const byte UPPER = 1;
const byte LOWER = 2;
void setup() { pinMode(UPPER, OUTPUT); pinMode(LOWER, OUTPUT); }
void loop() {
  digitalWrite(UPPER, HIGH); digitalWrite(LOWER, LOW); delay(500);
  digitalWrite(UPPER, LOW); digitalWrite(LOWER, HIGH); delay(500);
}"""
    else:
        goal = "Show the time for a pulse to come back."
        # The invented sensor accepts a 2 V trigger. At 5 V the two resistors
        # put 5 * 1800 / 2800 = 3.21 V on the input. Its limit is 3.6 V.
        parts = {"probe": {"part": "far", "legs": {"VCC": "5V", "GND": "GND", "Trig": "TRIG", "Echo": "high"}},
                 "top": {"part": "r1000", "legs": {"1": "high", "2": "ECHO"}},
                 "low": {"part": "r1800", "legs": {"1": "ECHO", "2": "GND"}}}
        pins.update({"5V": "5V", "D1": "TRIG", "D2": "ECHO"})
        if solder:
            parts["probe"]["beside"] = True
        code = """const byte TRIG = 1;
const byte ECHO = 2;
void setup() { Serial.begin(9600); pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT); }
void loop() {
  digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW);
  Serial.println(pulseIn(ECHO, HIGH)); delay(500);
}"""
    assert "Inventory only" in good(c, "feasibility", goal=goal)
    ids = ["dual", *(o["part"] for o in parts.values())] + (["base", "wire"] if solder else ["bread"])
    result = good(c, "feasibility", goal=goal, ids=ids, method=method)
    assert "No known shortage" in result, result
    data = {"name": "Bench test", "goal": goal, "with": parts, "board": "dual", "code": code,
            "stages": [{"name": "Try", "try": [{"t": "Test the result", "b": goal,
                "res": [["Works", "ok", "It works."], ["Wrong result or nothing", "stop", "Unplug USB. Check the connections."]]}]}]}
    if solder:
        parts["main"] = {"part": "dual", "legs": pins}
        data.update(board="base", wire="wire", solder=[{"on": [k]} for k, o in parts.items() if not o.get("beside")],
                    nets={n: {"job": "power"} for n in ("3V3", "5V") if n in pins})
        data["stages"][0]["try"].insert(0, {"t": "Plug in USB", "b": "Connect USB. Send the program.", "copy": True})
    if request_id == "pair":
        wrong = copy.deepcopy(data)
        wrong["with"]["left"]["legs"].update(SDA="SCL", SCL="SDA")
        text, bad = change(c, {"do": "create", "kind": "project", "id": "trial", "data": wrong}, draft=True)
        assert bad and "Stop." in text and "left.SDA is on SCL" in text and "left.SCL is on SDA" in text, text
        assert not c.get("/api/workshop").json()["draft"]
    if request_id == "distance":
        wrong = copy.deepcopy(data)
        for key in ("top", "low"):
            del wrong["with"][key]
        wrong["with"]["probe"]["legs"]["Echo"] = "ECHO"
        if solder:
            wrong["solder"] = [{"on": ["main"]}]
        text, bad = change(c, {"do": "create", "kind": "project", "id": "trial", "data": wrong}, draft=True)
        assert bad and "Stop." in text and "5 V" in text and "3.6 V" in text, text
        assert not c.get("/api/workshop").json()["draft"]
    plan, report, steps = finish(c, data)
    assert "Check the program" in report
    assert steps.index("Ground wires") < steps.index("Signal wires") < steps.index("Check before") < steps.index("Plug in") < steps.index("Test the result")
    if solder:
        wires = plan["wires"]["all"] + plan.get("cables", {}).get("all", [])
        for net in {n for part in parts.values() for n in part["legs"].values()}:
            expected = {k + "." + leg for k, part in parts.items() for leg, n in part["legs"].items() if n == net}
            assert {w[end] for w in wires if w["net"] == net for end in ("a", "b")} == expected
    else:
        assert set(pins.values()) <= {w["net"] for w in plan["wires"]}
        if request_id == "pair":
            assert plan["pin"]["SDA"] == "U.D20" and plan["pin"]["SCL"] == "U.D21"
        else:
            a, b = ("UPPER", "LOWER") if request_id == "lights" else ("TRIG", "ECHO")
            assert plan["pin"][a] != plan["pin"][b]
    if request_id == "lights":
        assert "Upper lamp" in steps and "Lower lamp" in steps and "300 Ω" in steps
        assert steps.count("orange, black, black, black, brown") == 2
        if solder:
            assert "short leg of Upper lamp" in steps and "short leg of Lower lamp" in steps
            assert "leg of the lamp" not in steps and "leg of the resistor" not in steps
            assert "The resistor limits" in steps
    if request_id == "distance":
        assert "1 kΩ" in steps and "1.8 kΩ" in steps and "5 V pin can give" in report
        if solder:
            assert "Solder the bare end to the joint behind D1 of the slim board as seen from the front." in steps
            assert "Let the joint cool. Push the socket end onto Trig of the distance sensor." in steps
            assert "D1 of the slim board (D1" not in steps


def test_switched_battery(bench):
    """The board input must be downstream of the switch in both variants."""
    c = bench
    data = copy.deepcopy(METER[1])
    del data["plan"]
    del data["trial"]
    ids = [data["board"], data["wire"], *(o["part"] for o in data["with"].values())]
    labels = {key: (name, kind) for key, _, kind, name in MORE}
    labels.update({"sensor-a": ("Air sensor", "Sensors"), "c104": ("Flat capacitor", "Small parts")})
    actions = []
    for key in sorted(set(ids)):
        name, kind = labels[key]
        facts = {k: v for k, v in DATA.get(key, {}).items() if k in ("fit", "src")}
        actions += [{"do": "create", "kind": "part", "id": key, "data": {**facts, "name": name, "type": kind}},
                    {"do": "add", "id": key, "more": 10}]
    text, bad = change(c, *actions)
    assert not bad, text
    goal = "Run the meter on a battery with an off switch."
    assert "Inventory only" in good(c, "feasibility", goal=goal)
    assert "No known shortage" in good(c, "feasibility", goal=goal, ids=ids, method="solder")
    plan, report, steps = finish(c, data)
    assert len(plan["wires"]) == 2
    for wires in plan["wires"].values():
        for net, ends in {"BATP": {"switch.2", "batsock.plus"}, "ON": {"switch.3", "mainsock.plus", "r1.1"},
                          "BATN": {"batsock.minus", "mainsock.minus"}}.items():
            assert {w[k] for w in wires if w["net"] == net for k in ("a", "b")} == ends
    assert steps.index("Keep the battery") < steps.index("Ground wires") < steps.index("Power wires") < steps.index("Check before")
    assert steps.index("Check before") < steps.index("Unplug USB, then the screen") < steps.index("Check the battery plug") < steps.index("Battery in")


@pytest.mark.parametrize("solder", [False, True])
def test_program_line_in_trial_and_draft(bench, solder):
    request = idea(solder)
    data = request["data"]
    data["code"] = data["code"].replace("void setup() {", "void setup() {\n  int bits = 1; bits = ~bits;\n")
    data["code"] = data["code"].replace("digitalWrite(LIGHT,", "const byte grid[2][2] = {{KEY, LIGHT}, {LIGHT, KEY}}; digitalWrite(grid[0][1],")
    trial, bad = change(bench, request, **{"try": True})
    # The breadboard adds a lamp test. The warning must point into the final program.
    assert not bad, trial
    program = trial.split("## Program\n", 1)[1].split("\n", 1)[1].split("\n## ", 1)[0]
    line = next(i for i, text in enumerate(program.splitlines(), 1) if "bits = ~bits;" in text)
    warning = f"Check first: Check the program near line {line}."
    assert warning in trial, trial
    report, bad = change(bench, request, draft=True)
    assert not bad and warning in report, report
    assert "bits = ~bits;" in report and "grid[0][1]" in report and "did not compile" in report


@pytest.mark.parametrize("method", ["breadboard", "solder"])
def test_power_a_probe_from_an_output(lab, method):
    """The invented probe needs 2 mA at 3 to 3.6 V. One output can give 20 mA at 3.3 V."""
    goal = "Turn on the sensor only while I take a reading."
    solder = method == "solder"
    ids = ["probe", "dual"] + (["base", "wire"] if solder else ["bread"])
    assert "No known shortage" in good(lab, "feasibility", goal=goal, ids=ids, method=method)
    data = {"name": "Short reading", "goal": goal, "board": "dual",
            "with": {"sensor": {"part": "probe", "legs": {"VCC": "ENABLE", "GND": "GND", "OUT": "HEAT"}}},
            "code": """const byte ENABLE = 1;
const byte HEAT = A0;
void setup() { pinMode(ENABLE, OUTPUT); Serial.begin(9600); }
void loop() {
  digitalWrite(ENABLE, HIGH);
  delay(100);
  Serial.println(analogRead(HEAT));
  digitalWrite(ENABLE, LOW);
  delay(900);
}""",
            "stages": [{"name": "First try", "try": [{"t": "Read it", "b": "Open the serial monitor.",
                        "res": [["Numbers", "ok", "Check the reading."], ["Nothing", "stop", "Unplug USB."]]}]}]}
    if solder:
        data["with"]["main"] = {"part": "dual", "legs": {"GND2": "GND", "D1": "ENABLE", "A0": "HEAT"}}
        data.update(board="base", wire="wire", solder=[{"on": ["main"]}, {"on": ["sensor"]}])
        data["stages"][0]["try"].insert(0, {"t": "Plug in USB", "b": "Connect USB. Send the program.", "copy": True})
    plan, report, steps = finish(lab, data)
    if solder:
        wires, = plan["wires"].values()
        assert {w["net"]: {w["a"], w["b"]} for w in wires} == {
            "GND": {"main.GND2", "sensor.GND"}, "ENABLE": {"main.D1", "sensor.VCC"}, "HEAT": {"main.A0", "sensor.OUT"}}
        pin = "D1"
        assert "Put the other on GND2" in steps
    else:
        pin = plan["pin"]["ENABLE"].removeprefix("U.")
        assert {"ENABLE", "GND", "HEAT"} <= {w["net"] for w in plan["wires"]}
        assert f"Pin {pin} supplies power" in steps
    ground, signal, power = [steps.index("### " + label + " wires") for label in ("Ground", "Signal", "Power")]
    meter = steps.index(f"at {pin} and ground")
    assert ground < signal < power < meter < steps.index("Plug in") < steps.index("Read it")
    assert "OUT" in steps[signal:power] and "VCC" in steps[power:meter]
    assert "Keeps beeping: Stop." in steps[meter:steps.index("Plug in")]


def test_two_external_sensors_share_solder_joints_only(lab):
    """Two 2 mA loads share a 3.3 V joint with room for three wires."""
    goal = "Read two heat sensors beside the board."
    text, bad = change(lab, {"do": "add", "id": "probe", "more": 1})
    assert not bad, text
    assert "No known shortage" in good(lab, "feasibility", goal=goal, ids=["dual", "probe", "probe", "base", "wire"], method="solder")
    data = {"name": "Two readings", "goal": goal, "board": "base", "wire": "wire",
            "with": {"main": {"part": "dual", "legs": {"3V3": "3V3", "GND": "GND", "A0": "HOT", "A1": "COLD"}},
                     "hot": {"part": "probe", "beside": True, "legs": {"VCC": "3V3", "GND": "GND", "OUT": "HOT"}},
                     "cold": {"part": "probe", "beside": True, "legs": {"VCC": "3V3", "GND": "GND", "OUT": "COLD"}}},
            "solder": [{"on": ["main"]}], "nets": {"3V3": {"job": "power"}},
            "code": """const byte HOT = A0;
const byte COLD = A1;
void setup() { Serial.begin(9600); }
void loop() { Serial.println(analogRead(HOT)); Serial.println(analogRead(COLD)); delay(500); }""",
            "stages": [{"name": "First try", "try": [{"t": "Plug in USB", "b": "Send the program.", "copy": True}]}]}
    # With all three devices outside, a row for the data wires alone gives
    # no place to split the supply and ground wires. Reject before the draft.
    header = {"name": "Pin strip", "type": "Wires and sockets",
              "fit": {"solder": {"row": 6, "contact": "pin", "me": "the pin strip"}}}
    text, bad = change(lab, {"do": "create", "kind": "part", "id": "strip", "data": header},
                       {"do": "add", "id": "strip", "more": 1})
    assert not bad, text
    outside = copy.deepcopy(data)
    outside["with"]["main"]["beside"] = True
    outside["with"]["strip"] = {"part": "strip", "n": 4, "legs": {"1": "HOT", "2": "HOT", "3": "COLD", "4": "COLD"}}
    outside["solder"] = [{"on": ["strip"]}]
    text, bad = change(lab, {"do": "create", "kind": "project", "id": "trial", "data": outside}, draft=True)
    assert bad and "on 3V3 has room for only one plug" in text and "Add a header row" in text, text
    assert lab.get("/api/workshop").json()["draft"] == []
    plan, report, steps = finish(lab, data)
    cables = plan["cables"]["all"]
    assert len(cables) == 6 and not any(w.get("k") for w in cables)
    for pin, leg in [("3V3", "VCC"), ("GND", "GND")]:
        assert {w["b"] for w in cables if w["a"] == "main." + pin} == {"hot." + leg, "cold." + leg}
    assert steps.count("Solder the bare end to the joint behind") == 6
    assert steps.count("Push the socket end onto") == 6
    assert "Two jumper wires share" not in report and "See Checks for the connection" not in steps
