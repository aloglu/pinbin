"""Every rule of the wiring audit (verification_report of set_project_wiring), one positive and one negative case each.

The audit reads only structured data: net kinds, pin kinds and roles, part kinds, hazards and electrical_facts.
Board pins come from tests/board_fixtures.py (XIAO ESP32-C3 table from the Seeed Studio wiki:
D0=GPIO2, D8=GPIO8 and D9=GPIO9 are strapping pins; D0..D3 = GPIO2..GPIO5 can wake the chip from deep sleep).
"""
from __future__ import annotations

import unittest
from typing import Any

from app.mcp import _audit_project_wiring
from tests.board_fixtures import xiao_esp32c3_facts

SRC = ["https://example.test/datasheet"]


SRC_OK = {"read": True, "stale": False, "facts": {"pins": "found"}}


def board(ref: str = "U1") -> dict[str, Any]:
    f = xiao_esp32c3_facts()
    f.update({"kind": "mcu", "hazards": []})
    return {"ref": ref, "name": "XIAO", "role": "mcu", "category": "Microcontrollers", "electrical_facts": f, "source_check": SRC_OK}


def part(ref: str, kind: str, hazards: list[str] | None = None, pins: list[dict] | None = None, name: str = "", **facts: Any) -> dict[str, Any]:
    f: dict[str, Any] = {"kind": kind, "hazards": [] if hazards is None else hazards, "sources": SRC}
    if pins is not None:
        f["pins"] = pins
    f.setdefault("vin", [3.0, 5.5])
    f.update(facts)
    return {"ref": ref, "name": name or ref, "role": "periph", "category": "Modules", "electrical_facts": f, "source_check": SRC_OK}


def led(ref: str = "D1") -> dict[str, Any]:
    return part(ref, "led", pins=[{"label": "A", "kind": "io"}, {"label": "K", "kind": "gnd"}], vin=None, ma=20)


def net(name: str, kind: str, *conns: tuple[str, str], **extra: Any) -> dict[str, Any]:
    return {"name": name, "kind": kind, "conns": [list(c) for c in conns], **extra}


GND = net("GND", "gnd", ("U1", "GND"), ("D1", "K"))
LED_SIG = net("LED", "sig", ("U1", "D1"), ("D1", "A"))


def audit(items: list[dict], nets: list[dict], checks: list[dict] | None = None, tags: list[str] | None = None) -> dict:
    return _audit_project_wiring({"items": items, "nets": nets, "checks": checks or [], "tags": tags or []})


def has(msgs: list[str], *parts: str) -> bool:
    return any(all(p in m for p in parts) for m in msgs)


def topic_missing(rep: dict, topic: str) -> bool:
    return has(rep["warnings"], f"Missing safety check for topic '{topic}'")


class BaselineTests(unittest.TestCase):
    def test_open_check_keeps_a_clean_plan_in_draft(self) -> None:
        check = {"title": "Check the wires.", "severity": "check"}
        rep = audit([board(), led()], [LED_SIG, GND], [check])
        self.assertTrue(rep["draft"])
        self.assertEqual(rep["status"], "unverified")
        check["is_done"] = True
        self.assertFalse(audit([board(), led()], [LED_SIG, GND], [check])["draft"])

    def test_clean_led_project_has_no_findings(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND])
        self.assertEqual(rep["status"], "ok")
        self.assertEqual(rep["errors"], [])
        self.assertEqual(rep["warnings"], [])
        self.assertIn("STE", rep["double_check_required"])


class ShortCircuitTests(unittest.TestCase):
    def test_power_pin_on_ground_wire(self) -> None:
        rep = audit([board(), led()], [LED_SIG, net("GND", "gnd", ("U1", "5V"), ("D1", "K"))])
        self.assertEqual(rep["status"], "issues_found")
        self.assertTrue(has(rep["errors"], "DANGER on ground wire 'GND'", "'5V'"))

    def test_ground_pin_on_power_wire(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND, net("5V", "v5", ("U1", "5V"), ("U1", "BAT-"))])
        self.assertTrue(has(rep["errors"], "DANGER on power wire '5V'", "'BAT-'"))

    def test_power_wire_without_ground_pin_is_fine(self) -> None:
        sensor = part("S1", "digital_sensor", pins=[{"label": "VCC", "kind": "pwr"}, {"label": "GND", "kind": "gnd"}])
        rep = audit([board(), sensor], [net("3V3", "v33", ("U1", "3V3"), ("S1", "VCC")), net("GND", "gnd", ("U1", "GND"), ("S1", "GND"))])
        self.assertFalse(has(rep["errors"], "DANGER"))

    def test_battery_to_3v3_pin_by_name(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND, net("BAT", "bat", ("U1", "BAT+"), ("U1", "3V3"))])
        self.assertTrue(has(rep["errors"], "DANGER on 'BAT'", "3.3 V pin '3V3'"))

    def test_5v_to_3v3_pin_by_pin_type(self) -> None:
        # The label "VDD" says nothing; the part data says the pin is a 3.3 V pin.
        sensor = part("S1", "digital_sensor", pins=[{"label": "VDD", "kind": "v33"}, {"label": "GND", "kind": "gnd"}])
        rep = audit([board(), sensor], [net("5V", "v5", ("U1", "5V"), ("S1", "VDD")), net("GND", "gnd", ("U1", "GND"), ("S1", "GND"))])
        self.assertTrue(has(rep["errors"], "DANGER on '5V'", "'VDD'"))

    def test_ground_only_wire_with_wrong_kind(self) -> None:
        rep = audit([board(), led()], [LED_SIG, net("G", "sig", ("U1", "GND"), ("D1", "K"))])
        self.assertTrue(has(rep["warnings"], "joins only ground pins", "kind='gnd'"))


class StructureTests(unittest.TestCase):
    def test_net_with_one_end(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND, net("Half", "sig", ("U1", "D2"))])
        self.assertTrue(has(rep["warnings"], "Net 'Half' has fewer than 2 endpoints"))

    def test_unknown_ref(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND, net("X", "sig", ("U1", "D2"), ("Q9", "1"))])
        self.assertTrue(has(rep["errors"], "unknown item ref 'Q9'"))

    def test_bad_end_entries_are_skipped(self) -> None:
        bad = {"name": "Odd", "kind": "sig", "conns": [["U1", "D2"], "D1.A", ["D1"]]}
        rep = audit([board(), led()], [LED_SIG, GND, bad])
        self.assertTrue(has(rep["errors"], "open end"))

    def test_empty_pin_label(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "D1"), ("D1", ""))])
        self.assertTrue(has(rep["warnings"], "with an empty pin label"))

    def test_invalid_board_pin(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "D99"), ("D1", "A"))])
        self.assertTrue(has(rep["errors"], "Invalid pin 'D99'"))

    def test_gpio_alias_is_a_valid_pin(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "GPIO3"), ("D1", "A"))])
        self.assertFalse(has(rep["errors"], "Invalid pin"))

    def test_pin_used_by_two_nets(self) -> None:
        rep = audit([board(), led(), led("D2")], [LED_SIG, GND, net("LED2", "sig", ("U1", "GPIO3"), ("D2", "A")), net("G2", "gnd", ("U1", "GND"), ("D2", "K"))])
        self.assertTrue(has(rep["errors"], "Pin conflict on XIAO", "'LED'", "'LED2'"))

    def test_ground_pin_on_two_nets_is_not_a_conflict(self) -> None:
        rep = audit([board(), led(), led("D2")], [LED_SIG, GND, net("LED2", "sig", ("U1", "D2"), ("D2", "A")), net("G2", "gnd", ("U1", "GND"), ("D2", "K"))])
        self.assertFalse(has(rep["errors"], "Pin conflict"))

    def test_same_pin_twice_on_one_net_is_not_a_conflict(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "D1"), ("U1", "GPIO3"), ("D1", "A"))])
        self.assertFalse(has(rep["errors"], "Pin conflict"))

    def test_invalid_pin_on_a_part_with_a_pin_list(self) -> None:
        # A DS1302 clock module has VCC, GND, CLK, DAT and RST (no I2C pins): a wire to "SDA" uses a pin that is not there.
        rtc = part("RTC", "rtc", pins=[{"label": l, "kind": "gnd" if l == "GND" else "io"} for l in ("VCC", "GND", "CLK", "DAT", "RST")], name="Clock")
        rep = audit([board(), rtc], [net("SDA", "i2c", ("U1", "D4"), ("RTC", "SDA")), net("GND", "gnd", ("U1", "GND"), ("RTC", "GND"))])
        self.assertIn(
            "Invalid pin 'SDA' on Clock (net 'SDA'): not in this part's pin list data (VCC, GND, CLK, DAT, RST). "
            "Use the printed pin name, or correct the part's pin list.",
            rep["errors"],
        )
        self.assertEqual(rep["status"], "issues_found")

    def test_part_pin_names_are_not_case_sensitive_and_use_other_names(self) -> None:
        rtc = part("RTC", "rtc", pins=[{"label": "DAT", "kind": "io", "also": ["IO"]}, {"label": "GND", "kind": "gnd"}])
        rep = audit([board(), rtc], [net("D", "sig", ("U1", "D4"), ("RTC", "dat")), net("I", "sig", ("U1", "D5"), ("RTC", "IO")), net("GND", "gnd", ("U1", "GND"), ("RTC", "GND"))])
        self.assertFalse(has(rep["errors"], "Invalid pin"))

    def test_part_without_pin_list_is_not_checked(self) -> None:
        r = part("R1", "resistor")
        rep = audit([board(), r, led()], [net("A", "sig", ("U1", "D1"), ("R1", "1")), net("B", "sig", ("R1", "2"), ("D1", "A")), GND])
        self.assertFalse(has(rep["errors"], "Invalid pin"))

    def test_board_without_pin_list(self) -> None:
        b = board()
        b["electrical_facts"] = {"kind": "mcu", "hazards": [], "sources": SRC, "logic": "v33"}
        rep = audit([b, led()], [net("LED", "sig", ("U1", "D1"), ("D1", "A")), net("GND", "gnd", ("U1", "GND"), ("D1", "K"))])
        self.assertTrue(has(rep["errors"], "No pin list for XIAO"))


class LoadTests(unittest.TestCase):
    def test_backlight_driven_from_gpio(self) -> None:
        disp = part("L1", "display", pins=[{"label": "BL", "kind": "io", "role": "backlight"}, {"label": "GND", "kind": "gnd"}])
        rep = audit([board(), disp], [net("BL", "sig", ("U1", "D2"), ("L1", "BL")), net("GND", "gnd", ("U1", "GND"), ("L1", "GND"))])
        self.assertTrue(has(rep["warnings"], "GPIO current risk on 'BL'", "L1 (BL)"))

    def test_inductive_load_on_gpio(self) -> None:
        relay = part("K1", "relay", ["inductive"], pins=[{"label": "IN", "kind": "io"}, {"label": "GND", "kind": "gnd"}])
        rep = audit([board(), relay], [net("RLY", "sig", ("U1", "D2"), ("K1", "IN")), net("GND", "gnd", ("U1", "GND"), ("K1", "GND"))])
        self.assertTrue(has(rep["warnings"], "Inductive/high-current load on 'RLY'", "K1"))

    def test_non_inductive_part_on_gpio_is_fine(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND])
        self.assertFalse(has(rep["warnings"], "Inductive"))


class SerialTests(unittest.TestCase):
    def _uart(self, a_role: str, b_role: str) -> dict:
        a = part("M1", "module", pins=[{"label": "TX", "kind": "io", "role": a_role}, {"label": "GND", "kind": "gnd"}])
        b = part("M2", "module", pins=[{"label": "RX", "kind": "io", "role": b_role}, {"label": "GND", "kind": "gnd"}])
        return audit([a, b], [net("SER", "sig", ("M1", "TX"), ("M2", "RX")), net("GND", "gnd", ("M1", "GND"), ("M2", "GND"))])

    def test_tx_to_tx(self) -> None:
        self.assertTrue(has(self._uart("uart_tx", "uart_tx")["errors"], "joins two sending (uart_tx) pins"))

    def test_rx_to_rx(self) -> None:
        self.assertTrue(has(self._uart("uart_rx", "uart_rx")["errors"], "joins two receiving (uart_rx) pins"))

    def test_tx_to_rx(self) -> None:
        self.assertFalse(has(self._uart("uart_tx", "uart_rx")["errors"], "Serial wiring error"))


class PinRuleTests(unittest.TestCase):
    def test_wake_net_on_pin_that_cannot_wake(self) -> None:
        btn = part("B1", "button", pins=[{"label": "1", "kind": "io"}, {"label": "2", "kind": "gnd"}])
        rep = audit([board(), btn], [net("WAKE", "sig", ("U1", "D4"), ("B1", "1"), wake=True), net("GND", "gnd", ("U1", "GND"), ("B1", "2"))])
        self.assertTrue(has(rep["errors"], "Wake net 'WAKE' uses 'D4'", "cannot wake"))

    def test_wake_net_on_wake_pin(self) -> None:
        btn = part("B1", "button", pins=[{"label": "1", "kind": "io"}, {"label": "2", "kind": "gnd"}])
        rep = audit([board(), btn], [net("WAKE", "sig", ("U1", "D1"), ("B1", "1"), wake=True), net("GND", "gnd", ("U1", "GND"), ("B1", "2"))])
        self.assertFalse(has(rep["errors"], "cannot wake"))

    def test_wake_pins_from_part_facts(self) -> None:
        mod = part("M1", "module", pins=[{"label": "IO7", "kind": "io"}, {"label": "GND", "kind": "gnd"}], wake=["IO1"])
        rep = audit([mod, led()], [net("WAKE", "sig", ("M1", "GPIO7"), ("D1", "A"), wake=True), net("GND", "gnd", ("M1", "GND"), ("D1", "K"))])
        self.assertTrue(has(rep["errors"], "Wake net 'WAKE' uses 'GPIO7'"))

    def test_strapping_pin(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "D8"), ("D1", "A"))])
        self.assertTrue(has(rep["warnings"], "uses strapping pin 'D8'"))
        self.assertTrue(topic_missing(rep, "strapping_pins"))

    def test_strapping_pin_by_gpio_name(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "GPIO9"), ("D1", "A"))])
        self.assertTrue(has(rep["warnings"], "uses strapping pin 'GPIO9'"))

    def test_strapping_pin_check_covered(self) -> None:
        rep = audit([board(), led()], [GND, net("LED", "sig", ("U1", "D8"), ("D1", "A"))], checks=[{"text": "x", "covers": ["strapping_pins"]}])
        self.assertFalse(topic_missing(rep, "strapping_pins"))


class I2cTests(unittest.TestCase):
    def _oled(self, ref: str, addr: str) -> dict:
        return part(ref, "display", name="OLED", pins=[{"label": "SDA", "kind": "io", "role": "i2c_sda"}, {"label": "GND", "kind": "gnd"}], i2c=addr)

    def test_same_address_same_name_two_parts(self) -> None:
        rep = audit([board(), self._oled("L1", "0x3C"), self._oled("L2", "0x3C")], [net("SDA", "i2c", ("U1", "D4"), ("L1", "SDA"), ("L2", "SDA")), net("GND", "gnd", ("U1", "GND"), ("L1", "GND"), ("L2", "GND"))])
        self.assertTrue(has(rep["errors"], "I2C address conflict on 'SDA'", "(L1)", "(L2)", "0x3c"))

    def test_different_addresses(self) -> None:
        rep = audit([board(), self._oled("L1", "0x3C"), self._oled("L2", "0x3D")], [net("SDA", "i2c", ("U1", "D4"), ("L1", "SDA"), ("L2", "SDA")), net("GND", "gnd", ("U1", "GND"), ("L1", "GND"), ("L2", "GND"))])
        self.assertFalse(has(rep["errors"], "I2C address conflict"))
        self.assertTrue(topic_missing(rep, "i2c_pullups"))


class PowerTests(unittest.TestCase):
    def _lipo(self, **facts: Any) -> dict:
        return part("BT1", "battery", ["lipo"], pins=[{"label": "+", "kind": "pwr", "role": "battery_pos"}, {"label": "-", "kind": "gnd", "role": "battery_neg"}], vin=None, mah=500, **facts)

    def test_lipo_to_5v_pin_headroom(self) -> None:
        rep = audit([board(), self._lipo(protected=True)], [net("BAT", "bat", ("BT1", "+"), ("U1", "5V")), net("GND", "gnd", ("BT1", "-"), ("U1", "GND"))])
        self.assertTrue(has(rep["warnings"], "Headroom risk on 'BAT'"))
        self.assertFalse(has(rep["warnings"], "plus a diode"))

    def test_lipo_and_diode_to_5v_pin(self) -> None:
        d = part("D9", "diode", pins=[{"label": "A", "kind": "io"}, {"label": "K", "kind": "io"}], vin=None)
        rep = audit([board(), self._lipo(protected=True), d], [net("BAT", "bat", ("BT1", "+"), ("D9", "A"), ("D9", "K"), ("U1", "5V")), net("GND", "gnd", ("BT1", "-"), ("U1", "GND"))])
        self.assertTrue(has(rep["warnings"], "Headroom risk", "plus a diode voltage drop"))

    def test_boost_regulator_removes_headroom_warning(self) -> None:
        boost = part("PS1", "regulator", pins=[{"label": "VIN", "kind": "pwr"}, {"label": "GND", "kind": "gnd"}], vout=5.0)
        rep = audit([board(), self._lipo(protected=True), boost], [net("BAT", "bat", ("BT1", "+"), ("PS1", "VIN"), ("U1", "5V")), net("GND", "gnd", ("BT1", "-"), ("U1", "GND"), ("PS1", "GND"))])
        self.assertFalse(has(rep["warnings"], "Headroom risk"))

    def test_unprotected_lipo(self) -> None:
        rep = audit([self._lipo(protected=False)], [])
        self.assertTrue(has(rep["errors"], "Unprotected Li-Po cell (BT1)"))

    def test_unprotected_cell_with_protected_charger(self) -> None:
        chg = part("C1", "charger", ["charger"], protected=True, power_path=True, charge_ma=100)
        rep = audit([self._lipo(protected=False, max_charge_ma=250), chg], [])
        self.assertFalse(has(rep["errors"], "Unprotected"))
        self.assertFalse(has(rep["warnings"], "Unverified battery protection"))

    def test_other_battery_or_charger_cannot_confirm_protection(self):
        first = self._lipo(protected=True)
        other = dict(self._lipo(protected=False), ref="BT2")
        charger = part("C1", "charger", ["charger"], protected=True, power_path=True, charge_ma=100)
        for items in ([first, other], [other, first], [other, charger, dict(charger, ref="C2")]):
            rep = audit(items, [])
            self.assertTrue(has(rep["warnings"], "cannot match several batteries"))
            self.assertTrue(has(rep["errors"], "Unprotected Li-Po cell (BT2)"))
            self.assertTrue(rep["draft"])

    def test_protection_unknown(self) -> None:
        rep = audit([self._lipo()], [])
        self.assertTrue(has(rep["warnings"], "Unverified battery protection (PCM) on BT1"))

    def test_charge_above_battery_maximum(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=500, power_path=True)
        rep = audit([self._lipo(protected=True, max_charge_ma=250), chg], [])
        self.assertTrue(has(rep["errors"], "Unsafe charge current: C1 supplies 500 mA", "250 mA"))

    def test_charge_at_battery_maximum(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=250, power_path=True)
        rep = audit([self._lipo(protected=True, max_charge_ma=250), chg], [])
        self.assertFalse(has(rep["errors"], "Unsafe"))
        self.assertFalse(topic_missing(rep, "charge_current"))

    def test_charge_above_1c_without_maximum(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=1000, power_path=True)
        rep = audit([self._lipo(protected=True), chg], [])
        self.assertTrue(has(rep["errors"], "C1 supplies 1000 mA", "Keep the battery disconnected."))
        self.assertTrue(has(rep["warnings"], "Do not use the capacity as the charge limit."))
        self.assertFalse(has(rep["errors"], "500 mA or less"))
        self.assertTrue(has(rep["warnings"], "No maximum charge current for BT1"))
        self.assertTrue(topic_missing(rep, "charge_current"))

    def test_charge_below_1c_without_maximum(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=100, power_path=True)
        rep = audit([self._lipo(protected=True), chg], [])
        self.assertFalse(has(rep["errors"], "Unsafe"))
        self.assertTrue(has(rep["warnings"], "No maximum charge current for BT1"))

    def test_charge_current_unknown(self) -> None:
        chg = part("C1", "charger", ["charger"], power_path=True)
        rep = audit([self._lipo(protected=True), chg], [])
        self.assertTrue(has(rep["warnings"], "Unverified Li-Po charge rate", "C1"))
        self.assertTrue(topic_missing(rep, "charge_current"))

    def test_no_power_path(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=100, power_path=False)
        rep = audit([self._lipo(protected=True, max_charge_ma=250), chg], [])
        self.assertTrue(topic_missing(rep, "power_isolation"))
        self.assertFalse(has(rep["warnings"], "Unverified USB/battery isolation"))

    def test_power_path_unknown(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=100)
        rep = audit([self._lipo(protected=True, max_charge_ma=250), chg], [])
        self.assertTrue(has(rep["warnings"], "Unverified USB/battery isolation", "C1"))
        self.assertTrue(topic_missing(rep, "power_isolation"))

    def test_power_path_true(self) -> None:
        chg = part("C1", "charger", ["charger"], charge_ma=100, power_path=True)
        rep = audit([self._lipo(protected=True, max_charge_ma=250), chg], [])
        self.assertFalse(topic_missing(rep, "power_isolation"))

    def test_power_net_without_checks(self) -> None:
        rep = audit([board(), led()], [LED_SIG, GND, net("5V", "v5", ("U1", "5V"), ("D1", "A"))])
        self.assertTrue(has(rep["warnings"], "no safety checks yet"))
        self.assertTrue(topic_missing(rep, "shorts"))

    def test_lipo_with_nets_needs_shorts_check(self) -> None:
        rep = audit([board(), self._lipo(protected=True)], [net("GND", "gnd", ("BT1", "-"), ("U1", "GND"))])
        self.assertTrue(topic_missing(rep, "shorts"))

    def test_wearable_lipo_needs_pouch_check(self) -> None:
        rep = audit([self._lipo(protected=True)], [], tags=["Wearable"])
        self.assertTrue(topic_missing(rep, "battery_pouch"))

    def test_lipo_not_wearable(self) -> None:
        rep = audit([self._lipo(protected=True)], [])
        self.assertFalse(topic_missing(rep, "battery_pouch"))


class GroundAndFactsTests(unittest.TestCase):
    def test_no_ground_net_at_all(self) -> None:
        rep = audit([board(), led()], [LED_SIG])
        self.assertTrue(has(rep["warnings"], "Missing explicit ground nets"))

    def test_part_without_ground_wire(self) -> None:
        rep = audit([board(), led(), led("D2")], [LED_SIG, GND, net("LED2", "sig", ("U1", "D2"), ("D2", "A"))])
        self.assertTrue(has(rep["warnings"], "Missing ground return path on: D2"))

    def test_series_parts_need_no_ground(self) -> None:
        res = part("R1", "resistor", pins=[{"label": "1", "kind": "io"}, {"label": "2", "kind": "io"}])
        rep = audit([board(), led(), res], [net("LED", "sig", ("U1", "D1"), ("R1", "1")), net("R", "sig", ("R1", "2"), ("D1", "A")), GND])
        self.assertFalse(has(rep["warnings"], "Missing ground return path"))

    def test_wired_part_without_values(self) -> None:
        mod = part("M1", "module", pins=[{"label": "IN", "kind": "io"}, {"label": "GND", "kind": "gnd"}])
        mod["electrical_facts"] = {"kind": "module", "hazards": [], "sources": SRC}
        rep = audit([board(), mod], [net("S", "sig", ("U1", "D2"), ("M1", "IN")), net("GND", "gnd", ("U1", "GND"), ("M1", "GND"))])
        self.assertTrue(has(rep["warnings"], "Unverified electrical_facts on: M1"))

    def test_facts_without_sources(self) -> None:
        d = led()
        del d["electrical_facts"]["sources"]
        rep = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep["warnings"], "No sources for the facts of D1"))

    def test_unverified_facts(self) -> None:
        d = led()
        d["electrical_facts"]["unverified"] = ["ma"]
        rep = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep["warnings"], "D1 has facts marked as not verified (ma)"))
        self.assertTrue(topic_missing(rep, "unverified_facts"))

    def test_unclassified_part(self) -> None:
        d = led()
        del d["electrical_facts"]["hazards"]
        rep = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep["errors"], "Unclassified part D1", "electrical_facts.hazards"))

    def test_material_is_not_classified(self) -> None:
        mat = {"ref": "T1", "name": "Tape", "role": "material", "electrical_facts": {}}
        rep = audit([board(), led(), mat], [LED_SIG, GND])
        self.assertEqual(rep["errors"], [])

    def test_charger_kind_without_charger_hazard(self) -> None:
        rep = audit([part("C1", "charger", [])], [])
        self.assertTrue(has(rep["errors"], "kind is 'charger' but hazards does not include 'charger'"))

    def test_battery_without_chemistry(self) -> None:
        rep = audit([part("BT1", "battery", [])], [])
        self.assertTrue(has(rep["warnings"], "kind is 'battery' but hazards lists neither"))

    def test_coin_cell(self) -> None:
        rep = audit([part("BT1", "battery", ["coin_cell"])], [])
        self.assertTrue(topic_missing(rep, "coin_cell_charging"))
        self.assertFalse(has(rep["warnings"], "lists neither"))

    def test_coin_charger_board(self) -> None:
        rep = audit([part("RTC1", "rtc", ["coin_charger"])], [])
        self.assertTrue(topic_missing(rep, "coin_cell_charging"))

    def test_button(self) -> None:
        rep = audit([part("B1", "button")], [])
        self.assertTrue(topic_missing(rep, "button_wiring"))

    def test_hazard_topics(self) -> None:
        for hz in ("mains", "heat", "high_current"):
            with self.subTest(hz=hz):
                rep = audit([part("X1", "module", [hz])], [])
                self.assertTrue(topic_missing(rep, hz))
                covered = audit([part("X1", "module", [hz])], [], checks=[{"text": "x", "covers": [hz]}])
                self.assertFalse(topic_missing(covered, hz))


if __name__ == "__main__":
    unittest.main()


class WiringFeedbackTests(unittest.TestCase):
    """Messages for nets and wire ends that set_project_wiring does not save."""

    def setUp(self) -> None:
        from app.mcp import _wiring_feedback

        self.fb = _wiring_feedback

    def test_good_nets_give_no_messages(self) -> None:
        self.assertEqual(self.fb([LED_SIG, GND]), [])

    def test_too_many_nets(self) -> None:
        msgs = self.fb([LED_SIG] * 61)
        self.assertTrue(has(msgs, "1 nets were NOT saved"))

    def test_net_that_is_not_an_object(self) -> None:
        self.assertTrue(has(self.fb(["LED"]), "nets[0] was NOT saved"))

    def test_too_many_ends(self) -> None:
        n = net("BIG", "gnd", *[("U1", "GND")] * 41)
        self.assertTrue(has(self.fb([n]), "Net 'BIG': only the first 40 ends were saved"))

    def test_string_ends(self) -> None:
        msgs = self.fb([{"name": "Bad", "kind": "sig", "conns": ["U1.D1", "D1.A"]}])
        self.assertTrue(has(msgs, "Net 'Bad': 2 end(s) were NOT saved", "['U1', 'D1']"))
        self.assertTrue(has(msgs, "Net 'Bad' was NOT saved"))

    def test_unknown_kind(self) -> None:
        msgs = self.fb([net("X", "power", ("U1", "5V"), ("D1", "A"))])
        self.assertTrue(has(msgs, "kind 'power' is not valid, so 'sig' was saved"))

    def test_connections_key_and_unnamed_net(self) -> None:
        self.assertEqual(self.fb([{"kind": "sig", "connections": [["U1", "D1"], ["D1", "A"]]}]), [])
        self.assertTrue(has(self.fb([{"kind": "sig", "conns": [["U1", "D1"]]}]), "Net 'nets[0]' was NOT saved"))


class HeaderAndUploadTests(unittest.TestCase):
    def test_missing_headers_on_parts_with_pins(self) -> None:
        mod = part("M1", "module", pins=[{"label": "IN", "kind": "io"}, {"label": "GND", "kind": "gnd"}])
        rep = audit([board(), mod], [net("S", "sig", ("U1", "D2"), ("M1", "IN")), net("GND", "gnd", ("U1", "GND"), ("M1", "GND"))])
        self.assertTrue(has(rep["warnings"], "No header data for M1"))
        self.assertFalse(has(rep["warnings"], "No header data for XIAO"))  # the fixture board has it
        self.assertFalse(has(rep["warnings"], "No header data for D1"))  # an LED has wire legs

    def test_loose_headers_need_a_soldering_check(self) -> None:
        mod = part("M1", "module", headers="loose")
        rep = audit([mod], [])
        self.assertTrue(topic_missing(rep, "soldering"))
        covered = audit([mod], [], checks=[{"text": "x", "covers": ["soldering"]}])
        self.assertFalse(topic_missing(covered, "soldering"))
        self.assertFalse(topic_missing(audit([part("M1", "module", headers="soldered")], []), "soldering"))

    def test_upload_data(self) -> None:
        b = board()
        for k in ("arduino_board", "upload_mode"):
            b["electrical_facts"].pop(k)
        rep = audit([b, led()], [LED_SIG, GND])
        self.assertTrue(has(rep["warnings"], "No upload data for XIAO (arduino)", "electrical_facts.arduino_board, electrical_facts.upload_mode"))
        mp = board()
        mp["electrical_facts"]["micropython_install"] = "uf2"
        rep = _audit_project_wiring({"items": [mp, led()], "nets": [LED_SIG, GND], "checks": [], "code_language": "micropython"})
        self.assertTrue(has(rep["warnings"], "No upload data for XIAO (micropython)", "micropython_url"))
        ok = board()
        ok["electrical_facts"]["languages"] = ["micropython"]
        self.assertFalse(has(audit([ok, led()], [LED_SIG, GND])["warnings"], "No upload data"))
        cat = board()
        cat["role"] = "periph"
        cat["electrical_facts"].pop("arduino_core")
        self.assertTrue(has(audit([cat, led()], [LED_SIG, GND])["warnings"], "No upload data for XIAO", "arduino_core"))


class PadTests(unittest.TestCase):
    def test_wire_to_a_pad_needs_a_soldering_check(self) -> None:
        cell = part("BT1", "battery", ["lipo"], protected=True, vin=None, mah=500)
        rep = audit([board(), cell], [net("BAT", "bat", ("BT1", "+"), ("U1", "BAT+")), net("GND", "gnd", ("BT1", "-"), ("U1", "bat-"))])
        self.assertTrue(topic_missing(rep, "soldering"))
        rep2 = audit([board(), led()], [LED_SIG, GND])
        self.assertFalse(topic_missing(rep2, "soldering"))


class SourceCheckAuditTests(unittest.TestCase):
    def test_missing_source_check_warns_only_for_wired_parts(self) -> None:
        d = led()
        d["source_check"] = None
        rep = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep["warnings"], "Source check not run for D1", "check_sources"))
        spare = part("S2", "digital_sensor")
        spare["source_check"] = None
        rep2 = audit([board(), led(), spare], [LED_SIG, GND])
        self.assertFalse(has(rep2["warnings"], "Source check not run for S2"))

    def test_stale_and_unread_source_checks_warn(self) -> None:
        d = led()
        d["source_check"] = {"read": True, "stale": True, "facts": {"ma": "found"}}
        rep = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep["warnings"], "Source check for D1 is out of date", "check_sources"))
        d["source_check"] = {"read": False, "stale": False, "facts": {}}
        rep2 = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep2["warnings"], "Source check for D1 could not read any source page"))

    def test_not_found_facts_warn_unless_marked_unverified(self) -> None:
        d = led()
        d["source_check"] = {"read": True, "stale": False, "facts": {"ma": "not_found", "io": "found"}}
        rep = audit([board(), d], [LED_SIG, GND])
        self.assertTrue(has(rep["warnings"], "Source check for D1 did not find ma on its source pages"))
        d["electrical_facts"]["unverified"] = ["ma"]
        rep2 = audit([board(), d], [LED_SIG, GND])
        self.assertFalse(has(rep2["warnings"], "did not find"))


def test_quote_is_a_review_request_not_a_verified_claim():
    d = led()
    d["source_check"] = {"read": True, "review": {"protected": "missing", "reg_ma": "quoted"}}
    report = audit([board(), d], [LED_SIG, GND])
    assert has(report["warnings"], "keep power off", "protected (missing)")
    assert has(report["warnings"], "quote for reg_ma", "words only")


def test_matching_a_number_does_not_confirm_the_rating():
    d = led()
    d["electrical_facts"].update({"ma": 7, "vin": [1, 2], "unverified": ["ma"]})
    d["source_check"] = {"read": True, "facts": {"ma": "found", "vin": "found", "io": "found"}}
    d["electrical_facts"].pop("io", None)
    report = audit([board(), d], [LED_SIG, GND])
    assert has(report["warnings"], "Pinbin found the numbers for vin.", "exact model")
    assert report["status"] != "ok"
