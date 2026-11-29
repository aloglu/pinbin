"""Board data used ONLY by tests.

Pinbin's code holds no board facts; real boards get this data from the AI assistant via MCP.
These fixtures exercise the data structure (electrical_facts.pins and friends). The XIAO
ESP32-C3 table copies the Seeed Studio wiki "Pin Map" (XIAO_ESP32C3_Getting_Started); the
others are test fixtures shaped like common boards and are not used as a source of truth.
"""
from __future__ import annotations

from typing import Any


def _pin(label: str, gpio: str = "", kind: str = "io", side: str = "", **flags: Any) -> dict[str, Any]:
    p: dict[str, Any] = {"label": label, "kind": kind}
    if gpio:
        p["gpio"] = gpio
    if side:
        p["side"] = side
    p.update(flags)
    return p


def esp32_devkit_facts() -> dict[str, Any]:
    gpios = [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33]
    pins = [_pin(f"GPIO{n}", kind="strap" if n in (2, 5, 12, 15) else "io") for n in gpios]
    pins += [_pin(f"GPIO{n}", kind="inp", adc=True) for n in (34, 35, 36, 39)]
    pins += [_pin("GPIO1", kind="ser"), _pin("GPIO3", kind="ser")]
    pins += [_pin("3V3", kind="v33"), _pin("GND", kind="gnd"), _pin("VIN", kind="pwr"), _pin("EN", kind="ctrl")]
    return {
        "logic": "v33",
        "io": 3.6,
        "pins": pins,
        "pin_prefix": "GPIO",
        "i2c_default": {"sda": "GPIO21", "scl": "GPIO22"},
        "spi_default": {"sck": "GPIO18", "miso": "GPIO19", "mosi": "GPIO23"},
        "builtin_led": "GPIO2",
        "languages": ["arduino", "micropython"],
        "wire_begin_pins": True,
        "spi_begin_pins": True,
        "mpy_adc_read": "read",
        "wokwi_board": "board-esp32-devkit-c-v4",
        "sources": ["https://example.test/fixture/esp32-devkit"],
    }


def esp32_c3_supermini_facts() -> dict[str, Any]:
    pins = [_pin(f"GPIO{n}", kind="strap" if n in (2, 8, 9) else "io", adc=n <= 5) for n in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 21)]
    pins += [_pin("3V3", kind="v33"), _pin("GND", kind="gnd"), _pin("5V", kind="pwr")]
    return {
        "logic": "v33",
        "pins": pins,
        "pin_prefix": "GPIO",
        "i2c_default": {"sda": "GPIO8", "scl": "GPIO9"},
        "spi_default": {"sck": "GPIO4", "miso": "GPIO5", "mosi": "GPIO6"},
        "builtin_led": "GPIO8",
        "languages": ["arduino", "micropython"],
        "wire_begin_pins": True,
        "spi_begin_pins": True,
        "mpy_adc_read": "read",
        "wokwi_board": "board-esp32-c3-devkitm-1",
        "sources": ["https://example.test/fixture/esp32-c3-supermini"],
    }


def pico_facts() -> dict[str, Any]:
    pins = [_pin(f"GP{n}", adc=n in (26, 27, 28)) for n in range(0, 29) if n not in (23, 24, 25)]
    pins += [_pin("3V3", kind="v33"), _pin("GND", kind="gnd"), _pin("VSYS", kind="pwr"), _pin("VBUS", kind="pwr")]
    pins += [_pin("LED", gpio="GP25")]
    return {
        "logic": "v33",
        "pins": pins,
        "pin_prefix": "GP",
        "i2c_default": {"sda": "GP4", "scl": "GP5"},
        "builtin_led": "LED",
        "languages": ["micropython", "arduino"],
        "mpy_adc_read": "read_u16",
        "wokwi_board": "board-pi-pico",
        "sources": ["https://example.test/fixture/pico"],
    }


def uno_facts() -> dict[str, Any]:
    pins = [_pin(f"D{n}", kind="ser" if n in (0, 1) else "io") for n in range(0, 14)]
    pins += [_pin(f"A{n}", also=[str(14 + n)], adc=True) for n in range(0, 6)]
    pins += [_pin("5V", kind="pwr"), _pin("3.3V", kind="v33"), _pin("GND", kind="gnd"), _pin("VIN", kind="pwr")]
    return {
        "logic": "v5",
        "pins": pins,
        "pin_prefix": "D",
        "i2c_default": {"sda": "A4", "scl": "A5"},
        "spi_default": {"sck": "D13", "miso": "D12", "mosi": "D11"},
        "builtin_led": "D13",
        "languages": ["arduino"],
        "wire_begin_pins": False,
        "spi_begin_pins": False,
        "wokwi_board": "wokwi-arduino-uno",
        "sources": ["https://example.test/fixture/uno"],
    }


def xiao_esp32c3_facts() -> dict[str, Any]:
    """Seeed Studio wiki, XIAO ESP32C3 Getting Started, "Pin Map" (D0..D10 -> GPIO)."""
    rows = [
        ("D0", "GPIO2", "strap", "L", {"adc": True, "wake": True}),
        ("D1", "GPIO3", "io", "L", {"adc": True, "wake": True}),
        ("D2", "GPIO4", "io", "L", {"adc": True, "wake": True}),
        ("D3", "GPIO5", "io", "L", {"adc": True, "wake": True}),
        ("D4", "GPIO6", "io", "L", {}),
        ("D5", "GPIO7", "io", "L", {}),
        ("D6", "GPIO21", "io", "L", {}),
        ("5V", "", "pwr", "R", {}),
        ("GND", "", "gnd", "R", {}),
        ("3V3", "", "v33", "R", {}),
        ("D10", "GPIO10", "io", "R", {}),
        ("D9", "GPIO9", "strap", "R", {}),
        ("D8", "GPIO8", "strap", "R", {}),
        ("D7", "GPIO20", "io", "R", {}),
        ("BAT+", "", "pwr", "", {"pad": True}),
        ("BAT-", "", "gnd", "", {"pad": True}),
    ]
    return {
        "logic": "v33",
        "pins": [_pin(lbl, gpio, kind, side, **fl) for lbl, gpio, kind, side, fl in rows],
        "usb": "top",
        "pin_prefix": "GPIO",
        "i2c_default": {"sda": "D4", "scl": "D5"},
        "spi_default": {"sck": "D8", "miso": "D9", "mosi": "D10"},
        "builtin_led": "none",
        "languages": ["arduino", "micropython"],
        "wire_begin_pins": True,
        "spi_begin_pins": True,
        "wokwi_board": "board-esp32-c3-devkitm-1",
        # Upload and header facts: test values only (shaped like the maker's page, not a source of truth).
        "headers": "soldered",
        "header_spacing": 6,
        "arduino_board": "XIAO_ESP32C3",
        "arduino_core": "esp32 by Espressif Systems",
        "arduino_core_url": "https://example.test/package_esp32_index.json",
        "upload_mode": "hold_boot_plug",
        "boot_button": "BOOT",
        "micropython_install": "thonny",
        "sources": ["https://wiki.seeedstudio.com/XIAO_ESP32C3_Getting_Started/"],
    }
