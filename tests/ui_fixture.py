"""Fixed test data for the browser test, written through MCP (the same way an AI assistant writes data).

Usage: python tests/ui_fixture.py http://127.0.0.1:8091

The data is a test fixture only. The board pin table comes from tests/board_fixtures.py.
Each write must succeed with no data_warnings, so a change that breaks a write also breaks the test run.
"""
from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from tests.sample_fixture import button_test, jumper_event  # noqa: E402
from tests.board_fixtures import xiao_esp32c3_facts  # noqa: E402

XIAO_SOURCE = "https://wiki.seeedstudio.com/XIAO_ESP32C3_Getting_Started/"

LED_CODE = """void setup() {
  pinMode(D1, OUTPUT);
}

void loop() {
  digitalWrite(D1, HIGH);
  delay(500);
  digitalWrite(D1, LOW);
  delay(500);
}
"""


def call(base: str, name: str, args: dict[str, Any]) -> dict[str, Any]:
    body = json.dumps(
        {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}}
    ).encode()
    req = urllib.request.Request(
        f"{base}/mcp",
        data=body,
        headers={"content-type": "application/json", "accept": "application/json, text/event-stream"},
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        result = json.loads(res.read())["result"]
    if result.get("isError"):
        raise SystemExit(f"{name} failed: {result['content'][0]['text']}")
    data = json.loads(result["content"][0]["text"])
    if isinstance(data, dict) and data.get("data_warnings"):
        raise SystemExit(f"{name} returned data_warnings: {data['data_warnings']}")
    return data


def build(base: str) -> dict[str, str]:
    board_facts = xiao_esp32c3_facts()
    board_facts.update({"kind": "mcu", "hazards": [], "sources": [XIAO_SOURCE], "headers": "loose"})
    board = call(base, "create_part", {"name": "Fixture board", "category": "Microcontrollers", "quantity": 1, "electrical_facts": board_facts})

    led = call(
        base,
        "create_part",
        {
            "name": "Fixture LED",
            "category": "Passives",
            "quantity": 5,
            "electrical_facts": {
                "kind": "led",
                "hazards": [],
                "pins": [{"label": "A", "kind": "io"}, {"label": "K", "kind": "gnd"}],
                "sources": ["https://example.test/fixture-led"],
            },
        },
    )

    # No sources (shows the "not verified" note) and an interface that no glossary term explains (a glossary gap).
    relay = call(
        base,
        "create_part",
        {
            "name": "Fixture relay module",
            "category": "Actuators",
            "quantity": 1,
            "electrical_facts": {"kind": "relay", "hazards": ["inductive"], "interfaces": ["CAN"], "vin": [4.5, 5.5]},
        },
    )
    if [g["concept"] for g in relay.get("glossary_gaps", [])] != ["interface:can"]:
        raise SystemExit(f"Fixture relay module: unexpected glossary_gaps {relay.get('glossary_gaps')}")

    proj = call(base, "create_project", {"name": "Fixture project"})
    pid = proj["id"]
    call(base, "add_project_item", {"project_id": pid, "part_id": board["id"], "ref": "U1", "role": "mcu"})
    call(base, "add_project_item", {"project_id": pid, "part_id": led["id"], "ref": "D1", "role": "periph"})
    call(base, "add_project_item", {"project_id": pid, "part_id": relay["id"], "ref": "K1", "role": "periph"})
    wiring = call(
        base,
        "set_project_wiring",
        {
            "project_id": pid,
            "nets": [
                {"name": "LED", "kind": "sig", "conns": [["U1", "D1"], ["D1", "A"]]},
                {"name": "GND", "kind": "gnd", "conns": [["U1", "GND"], ["D1", "K"]]},
            ],
        },
    )
    if len(wiring["nets"]) != 2:
        raise SystemExit(f"set_project_wiring saved {len(wiring['nets'])} nets, expected 2")
    call(base, "set_project_code", {"project_id": pid, "code_language": "arduino", "code_source": LED_CODE})
    item = call(
        base,
        "create_shopping_item",
        {
            "name": "Fixture resistor pack",
            "category": "Passives",
            "quantity": 1,
            "price": "4.50 TL",
            "fetch_metadata": False,
            "electrical_facts": {"kind": "resistor", "hazards": []},
        },
    )
    call(base, "add_project_item", {"project_id": pid, "shopping_item_id": item["id"], "ref": "R1", "role": "periph"})
    sample = call(base, "create_part", {
        "name": "Fixture tactile button", "subtitle": "Normally open", "category": "Passives", "quantity": 1,
        "electrical_facts": {"kind": "button", "hazards": [], "pins": [
            {"label": "1", "kind": "io"}, {"label": "2", "kind": "io"},
        ]},
    })
    call(base, "record_sample_test", button_test(sample["id"]))
    models = call(base, "create_project", {
        "name": "Model samples", "aliases": ["Desk demo"], "purpose": "Test the button.",
        "current_state": "The button works.", "next_steps": "Inspect the wire.",
        "notes": "Original plan", "firmware_ref": {"repository": "example/demo", "folder": "clock", "revision": "a"*40},
    })
    call(base, "add_project_item", {
        "project_id": models["id"], "part_id": sample["id"], "ref": "BTN1", "role": "periph",
    })
    call(base, "record_project_event", {
        "project_id": models["id"], "title": "First test", "observation": "The light flashed.", "source": "Owner",
    })
    call(base, "record_project_event", jumper_event(models["id"]))
    return {"project_id": pid, "relay_id": relay["id"], "shopping_id": item["id"], "board_id": board["id"]}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python tests/ui_fixture.py <base-url>")
    print(json.dumps(build(sys.argv[1].rstrip("/"))))
