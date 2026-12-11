"""The "Start here" first project: pin choice, resistor value and missing parts, all from data.

Expected resistor values (by hand): the current must stay at or below 10 mA with the lowest LED voltage (1.2 V):
3.3 V: (3.3 - 1.2) / 0.010 = 210 Ω -> E12 220 Ω.  5 V: (5 - 1.2) / 0.010 = 380 Ω -> E12 390 Ω.
With an LED whose data says vin [1.8, 2.2]: 3.3 V -> 150 Ω -> 150 Ω.
"""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from app.start_project import choose_signal_pin, e12_at_least, plan_blink, resistor_for
from app.boards import board_spec
from tests.board_fixtures import uno_facts, xiao_esp32c3_facts
from tests.test_mcp_facts import _call, _settings


def part(pid: str, kind: str, qty: int = 1, **facts) -> dict:
    return {"id": pid, "name": pid, "quantity": qty, "electrical_facts": {"kind": kind, "hazards": [], **facts}}


def xiao(pid: str = "xiao", **extra) -> dict:
    f = xiao_esp32c3_facts()
    f.update({"kind": "mcu", "hazards": [], **extra})
    return {"id": pid, "name": "XIAO", "quantity": 1, "category": "Microcontrollers", "electrical_facts": f}


class RuleTests(unittest.TestCase):
    def test_e12(self) -> None:
        self.assertEqual(e12_at_least(210), 220)
        self.assertEqual(e12_at_least(380), 390)
        self.assertEqual(e12_at_least(220), 220)
        self.assertEqual(e12_at_least(150), 150)
        self.assertEqual(e12_at_least(83), 100)
        self.assertEqual(e12_at_least(821), 1000)
        self.assertEqual(e12_at_least(5), 10)

    def test_resistor(self) -> None:
        self.assertEqual(resistor_for(3.3, None), (220, 1.2))
        self.assertEqual(resistor_for(5.0, None), (390, 1.2))
        self.assertEqual(resistor_for(3.3, part("l", "led", vin=[1.8, 2.2])), (150, 1.8))
        self.assertEqual(resistor_for(3.3, part("l", "led", vin=[3.4, 3.6])), (220, 1.2))  # above logic: not used

    def test_signal_pin_skips_unsafe_pins(self) -> None:
        # Fixture: D0 is a strapping pin, so D1 is the first free pin. BAT+ / BAT- have no side (pads under the board).
        self.assertEqual(choose_signal_pin(board_spec(xiao())), "D1")
        spec = board_spec({"electrical_facts": {"pins": [
            {"label": "TX", "kind": "ser", "side": "L"}, {"label": "A0", "kind": "inp", "side": "L"},
            {"label": "P9", "kind": "io"}, {"label": "P3", "kind": "io", "side": "R"}]}})
        self.assertEqual(choose_signal_pin(spec), "P3")
        self.assertEqual(choose_signal_pin(board_spec({"electrical_facts": {"pins": [{"label": "X", "kind": "strap", "side": "L"}]}})), "")


class PlanTests(unittest.TestCase):
    def test_full_plan_from_owned_parts(self) -> None:
        led = part("led", "led", pins=[{"label": "+", "kind": "io"}, {"label": "-", "kind": "gnd"}])
        plan = plan_blink([xiao(), led, part("r", "resistor"), part("bb", "breadboard"), part("w", "wire")])
        self.assertTrue(plan["ok"])
        self.assertEqual((plan["pin"], plan["gnd"], plan["resistor_ohms"]), ("D1", "GND", 220))
        self.assertEqual(plan["to_buy"], [])
        self.assertEqual(plan["nets"], [
            {"name": "Signal to resistor", "kind": "sig", "conns": [["U1", "D1"], ["R1", "1"]]},
            {"name": "Resistor to LED", "kind": "sig", "conns": [["R1", "2"], ["D1", "+"]]},
            {"name": "GND", "kind": "gnd", "conns": [["D1", "-"], ["U1", "GND"]]},
        ])
        self.assertEqual([c["covers"] for c in plan["checks"] if "covers" in c], [["polarity"], ["shorts"]])

    def test_missing_parts_go_to_buy(self) -> None:
        plan = plan_blink([xiao(), part("led", "led", qty=0)])
        self.assertEqual(plan["to_buy"], ["Resistor 220 Ω (or higher, up to 1 kΩ)", "LED, 5 mm, any colour", "Breadboard (400 or 830 points)", "Jumper wires, male to male"])
        self.assertEqual(plan["nets"][1]["conns"][1], ["D1", "A"])  # no LED data: the usual A / K labels

    def test_5v_board(self) -> None:
        uno = {"id": "uno", "name": "Uno", "quantity": 1, "electrical_facts": {**uno_facts(), "kind": "mcu", "hazards": []}}
        plan = plan_blink([uno])
        self.assertEqual((plan["pin"], plan["resistor_ohms"]), ("D2", 390))  # D0/D1 are the USB serial pins

    def test_no_usable_board(self) -> None:
        nopins = {"id": "b", "name": "Mystery", "quantity": 1, "electrical_facts": {"kind": "mcu", "hazards": []}}
        self.assertEqual(plan_blink([nopins]), {"ok": False, "problem": "no_board", "boards_without_pins": ["Mystery"]})
        self.assertEqual(plan_blink([]), {"ok": False, "problem": "no_board", "boards_without_pins": []})
        nologic = xiao()
        nologic["electrical_facts"].pop("logic")
        self.assertEqual(plan_blink([nologic]), {"ok": False, "problem": "board_data", "board": "XIAO", "missing": ["logic"]})

    def test_verified_board_first(self) -> None:
        unverified = xiao("a", sources=[])
        unverified["name"] = "AAA"
        verified = {**xiao("b"), "source_check": {"read": True, "facts": {"pins": "found"}}}
        plan = plan_blink([unverified, verified])
        self.assertEqual(plan["board"], "XIAO")


class ApiTests(unittest.TestCase):
    def test_create_first_project(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            with TestClient(create_app(_settings(Path(td)))) as client:
                self.assertEqual(client.get("/api/start/blink").json()["problem"], "no_board")
                f = xiao_esp32c3_facts()
                f.update({"kind": "mcu", "hazards": []})
                _call(client, "create_part", {"name": "XIAO", "category": "Microcontrollers", "quantity": 1, "electrical_facts": f})
                plan = client.get("/api/start/blink").json()
                self.assertTrue(plan["ok"])
                self.assertEqual([i["owned"] for i in plan["items"]], [True, False, False, False, False])
                made = client.post("/api/start/blink").json()
                self.assertTrue(made["created"])
                proj = _call(client, "get_project_code", {"project_id": made["project_id"]})
                self.assertIn("pinMode(", proj["code_source"])
                self.assertIn("OUTPUT", proj["code_source"])  # the LED behind the resistor makes the pin an output
                shopping = client.get("/api/shopping").json()
                self.assertEqual(len(shopping), 4)
                audit = _call(client, "set_project_wiring", {"project_id": made["project_id"], "nets": next(p for p in client.get("/api/bootstrap").json()["projects"] if p["id"] == made["project_id"])["nets"]})["verification_report"]
                self.assertEqual(audit["errors"], [])
