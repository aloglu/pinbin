// Board data used ONLY by tests (mirror of tests/board_fixtures.py).
// Pinbin's code holds no board facts; real boards get this data from the AI assistant via MCP.
const pin = (label, extra = {}) => ({ label, kind: 'io', ...extra });

export function esp32Facts() {
  const io = [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33].map((n) =>
    pin(`GPIO${n}`, { kind: [2, 5, 12, 15].includes(n) ? 'strap' : 'io' })
  );
  const inp = [34, 35, 36, 39].map((n) => pin(`GPIO${n}`, { kind: 'inp', adc: true }));
  return {
    pins: [...io, ...inp, pin('3V3', { kind: 'v33' }), pin('GND', { kind: 'gnd' })],
    pin_prefix: 'GPIO',
    i2c_default: { sda: 'GPIO21', scl: 'GPIO22' },
    builtin_led: 'GPIO2',
    adc_bits: 12,
    sources: ['https://example.test/fixture/esp32-devkit'],
  };
}

export function picoFacts() {
  const gp = [...Array(29).keys()].filter((n) => ![23, 24, 25].includes(n)).map((n) => pin(`GP${n}`, { adc: n >= 26 }));
  return {
    pins: [...gp, pin('LED', { gpio: 'GP25' }), pin('3V3', { kind: 'v33' }), pin('GND', { kind: 'gnd' })],
    pin_prefix: 'GP',
    i2c_default: { sda: 'GP4', scl: 'GP5' },
    builtin_led: 'LED',
    adc_bits: 16,
    sources: ['https://example.test/fixture/pico'],
  };
}

export function unoFacts() {
  const d = [...Array(14).keys()].map((n) => pin(`D${n}`));
  const a = [...Array(6).keys()].map((n) => pin(`A${n}`, { also: [String(14 + n)], adc: true }));
  return {
    pins: [...d, ...a, pin('5V', { kind: 'pwr' }), pin('GND', { kind: 'gnd' })],
    pin_prefix: 'D',
    i2c_default: { sda: 'A4', scl: 'A5' },
    builtin_led: 'D13',
    adc_bits: 10,
    sources: ['https://example.test/fixture/uno'],
  };
}

/** Seeed Studio wiki, XIAO ESP32C3 Getting Started, "Pin Map" (D0..D10 -> GPIO). */
export function xiaoEsp32c3Facts() {
  const rows = [
    ['D0', 'GPIO2', 'strap', 'L', { adc: true, wake: true }],
    ['D1', 'GPIO3', 'io', 'L', { adc: true, wake: true }],
    ['D2', 'GPIO4', 'io', 'L', { adc: true, wake: true }],
    ['D3', 'GPIO5', 'io', 'L', { adc: true, wake: true }],
    ['D4', 'GPIO6', 'io', 'L', {}],
    ['D5', 'GPIO7', 'io', 'L', {}],
    ['D6', 'GPIO21', 'io', 'L', {}],
    ['5V', '', 'pwr', 'R', {}],
    ['GND', '', 'gnd', 'R', {}],
    ['3V3', '', 'v33', 'R', {}],
    ['D10', 'GPIO10', 'io', 'R', {}],
    ['D9', 'GPIO9', 'strap', 'R', {}],
    ['D8', 'GPIO8', 'strap', 'R', {}],
    ['D7', 'GPIO20', 'io', 'R', {}],
    ['BAT+', '', 'pwr', '', { pad: true }],
    ['BAT-', '', 'gnd', '', { pad: true }],
  ];
  return {
    pins: rows.map(([label, gpio, kind, side, fl]) => ({ label, kind, ...(gpio ? { gpio } : {}), ...(side ? { side } : {}), ...fl })),
    usb: 'top',
    pin_prefix: 'GPIO',
    i2c_default: { sda: 'D4', scl: 'D5' },
    builtin_led: 'none',
    // Upload and header facts: test values only (shaped like the maker's page, not a source of truth).
    headers: 'soldered',
    header_spacing: 6,
    arduino_board: 'XIAO_ESP32C3',
    arduino_core: 'esp32 by Espressif Systems',
    arduino_core_url: 'https://example.test/package_esp32_index.json',
    upload_mode: 'hold_boot_plug',
    boot_button: 'BOOT',
    micropython_install: 'thonny',
    sources: ['https://wiki.seeedstudio.com/XIAO_ESP32C3_Getting_Started/'],
  };
}
