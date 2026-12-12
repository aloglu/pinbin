"""Supply and return paths only. These are deliberately incomplete circuit fragments, never build guides.

Source of the expected results, independent of Pinbin and its built-in part data:
* Arduino UNO R3 pinout, page 1 (+3V3, +5V, GND).
  https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf
* Analog Devices ADXL335 Rev B, pp. 1 and 5, VS and COM, 1.8 to 3.6 V.
  https://www.analog.com/media/en/technical-documentation/data-sheets/adxl335.pdf
* Analog Devices TMP36 Rev H, p. 1, TO-92 +VS and GND, 2.7 to 5.5 V.
  https://www.analog.com/media/en/technical-documentation/data-sheets/TMP35_36_37.pdf

The parts are bare sensors. A module that includes a regulator may have different limits.
Repeated pins with the same label are represented by a single electrical terminal.
"""
import pytest

from app.circuit import circuit_findings
from app.mcp import _audit_project_wiring


def component(ref, kind, pins, **ratings):
    return {"ref": ref, "name": ref, "role": "mcu" if kind == "mcu" else "periph",
            "electrical_facts": {"kind": kind, "hazards": [], **ratings,
                                 "pins": [{"label": label, "kind": typ} for label, typ in pins.items()]}}


def connection(name, kind, *ends, **fields):
    return {"id": name, "name": name, "kind": kind, "conns": [e.split("/") for e in ends], **fields}


def sensors():
    return [
        component("U", "mcu", {"+3V3": "v33", "+5V": "pwr", "GND": "gnd"}),
        component("A", "analog_sensor", {"VS": "pwr", "COM": "gnd"}, vin=[1.8, 3.6]),
        component("T", "analog_sensor", {"+VS": "pwr", "GND": "gnd"}, vin=[2.7, 5.5]),
    ]


def sample(*supply):
    ground = connection("return", "gnd", "A/COM", "U/GND", "T/GND")
    return {"items": sensors(), "nets": [ground, *supply]}


@pytest.mark.parametrize("volts, outside", [(1.8, ["T"]), (2.7, []), (3.3, []), (3.6, []),
                                            (5, ["A"]), (5.5, ["A"])])
def test_variable_supply_at_both_sensors_operating_limits(volts, outside):
    # External test supply. The two sensors share its return. No controller is present.
    project = sample(connection("supply", "sig", "A/VS", "T/+VS", rail=volts))
    project["items"].pop(0)
    project["nets"][0]["conns"].pop(1)
    results = circuit_findings(project)
    assert [(r["code"], r["severity"], r["title"]) for r in results] == [
        ("supply_range", "danger", f"The supply voltage is outside the range for {ref}.") for ref in outside
    ]


def test_separate_rails_then_an_accidental_bridge():
    project = sample(connection("low", "v33", "U/+3V3", "A/VS", rail=3.3),
                     connection("high", "v5", "U/+5V", "T/+VS", rail=5))
    assert circuit_findings(project) == []
    project["nets"].append(connection("bridge", "sig", "A/VS", "T/+VS"))
    findings = circuit_findings(project)
    assert [r["code"] for r in findings] == ["supplies", "supply_range"]
    for row in findings:
        assert row["net_ids"] == ["low", "high", "bridge"]
        assert row["title"] in " ".join(_audit_project_wiring(project)["errors"])
    project["nets"][-1] = connection("short", "sig", "A/VS", "T/GND")
    assert [r["code"] for r in circuit_findings(project)] == ["short"]
