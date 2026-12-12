"""Synthetic pins test the mapping rules without assuming a real board layout."""

from app import boards


def test_pin_identity_and_limits():
    pin = {"label": " d1 ", "gpio": " gpio4 ", "side": " r ", "kind": " IO ",
           "role": " I2C_SDA ", "also": ["d1", "gpio4", " p1 ", "P1", "", "a", "extra"],
           "adc": True, "wake": "false", "pad": 1, "note": "  " + "x" * 241}
    ground = {"label": "GND", "kind": "gnd"}
    raw = [None, {}, {"label": "?", "kind": "io"}, pin, pin, ground, ground,
           {"label": "GND", "kind": "io"}, {"label": "X", "kind": "unknown"}]
    assert boards.normalize_board_facts({"pins": raw}) == {"pins": [
        {"label": "D1", "gpio": "GPIO4", "side": "R", "kind": "io", "role": "i2c_sda",
         "also": ["P1", "A"], "adc": True, "note": "x" * 240}, ground, ground]}
    pins = [{"label": str(i), "kind": "io"} for i in range(81)]
    assert boards.normalize_board_facts({"pins": pins}) == {"pins": pins[:80]}


def test_pin_aliases_keep_restrictions():
    pins = [{}, {"label": "D1", "gpio": "GPIO4", "also": ["P1"], "kind": "io"},
            {"label": "G", "kind": "gnd"}, {"label": "V", "kind": "v33"},
            {"label": "P", "kind": "pwr"}, {"label": "RX", "kind": "ser"},
            {"label": "A", "kind": "inp", "adc": True, "wake": True}]
    facts = {"pins": pins, "strap": ["d1", "unknown"], "wake": ["p1", "missing"],
             "pin_prefix": "d", "wire_begin_pins": 1, "spi_begin_pins": "false", "adc_bits": "12"}
    spec = boards.board_spec({"electrical_facts": facts})
    assert spec.title == "this board"
    assert spec.valid_pins == {"GPIO4", "G", "V", "P", "RX", "A"}
    assert spec.power == {"G", "V", "P"}
    assert spec.serial == {"RX"}
    assert spec.input_only == spec.adc == {"A"}
    assert spec.strap == {"GPIO4"}
    assert spec.wake == {"GPIO4", "A"}
    assert spec.wire_begin_pins is spec.spi_begin_pins is spec.adc_bits is None
    for name in ("001", "1", " 'p1' ", '"d1"', "gpio4"):
        assert boards.normalize_pin(name, spec) == "GPIO4"
    assert boards.normalize_pin("0001", spec) == "0001"
    assert boards.normalize_pin("9", spec) == "D9"
    assert boards.normalize_pin("  ", spec) is None
    assert boards.normalize_pin(None, spec) is None


def test_bus_defaults_need_every_signal():
    pins = [{"label": key, "gpio": "G" + key, "kind": "io"} for key in "ABC"]
    pins.append({"label": "XXXX", "kind": "io"})  # A valid label must never fill a missing role.
    for field, attr, roles in [("i2c_default", "default_i2c", ["sda", "scl"]),
                               ("spi_default", "default_spi", ["sck", "miso", "mosi"])]:
        mapping = dict(zip(roles, "abc"))
        facts = {"pins": pins, field: mapping}
        spec = boards.board_spec({"facts": facts})
        assert getattr(spec, attr) == ("GA", "GB", "GC")[:len(roles)]
        for role in roles:
            for bad in ("", "NO_PIN"):
                incomplete = {**facts, field: {**mapping, role: bad}}
                spec = boards.board_spec({"facts": incomplete})
                assert getattr(spec, attr) is None
                assert boards.normalize_pin("SCL", spec) == "SCL"


def test_board_metadata_bounds():
    for field, low, high in [("header_spacing", 2, 20), ("adc_bits", 6, 24)]:
        for value in (low, high):
            assert boards.normalize_board_facts({field: str(value)}) == {field: value}
        for value in (None, "", "bad", low - 1, high + 1):
            assert boards.normalize_board_facts({field: value}) == {}
    assert boards.normalize_board_facts({"header_spacing": 2.5, "usb": " Bottom "}) == {"usb": "bottom"}


def test_saved_pin_flags_and_bus_assignments():
    facts = {"pins": [{"label": "A", "kind": "io", "wake": True, "pad": True}],
             "spi_default": {"sck": "A", "miso": "B", "mosi": "C", "cs": "D"},
             "spi_begin_pins": False, "wire_begin_pins": True, "adc_bits": 12}
    saved = boards.normalize_board_facts(facts)
    assert saved == facts
    spec = boards.board_spec({"facts": saved})
    assert spec.adc_bits == 12
    assert spec.spi_begin_pins is False
    assert spec.wire_begin_pins is True


def test_program_dependencies_survive_cleanup():
    facts = {"arduino_core": "Test  Core", "arduino_header": "lib/Test.h",
             "arduino_library": "Test  Library", "micropython_driver": "test_driver.py",
             "micropython_driver_url": "https://example.org/test_driver.py"}
    assert boards.normalize_board_facts(facts) == {
        **facts, "arduino_library": "Test Library", "arduino_core": "Test Core"}
    for key, limit in [("arduino_core", 80), ("arduino_library", 60)]:
        valid = {key: "x" * limit}
        assert boards.normalize_board_facts(valid) == valid
        assert boards.normalize_board_facts({key: "x" * (limit + 1)}) == {}
        assert boards.normalize_board_facts({key: "<invalid>"}) == {}
