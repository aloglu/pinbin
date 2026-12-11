// Direct tests for the pure data modules board-spec.js and part-facts.js (mirrors of app/boards.py and
// app/part_facts.py). The cases match tests/test_board_data.py, so the browser and the server read data the same way.
import assert from 'node:assert/strict';
import * as B from '../app/static/js/board-spec.js';
import * as P from '../app/static/js/part-facts.js';

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL ${name}\n       ${e.message.split('\n')[0]}`);
  }
}

console.log('board-spec.js / part-facts.js');

const FACTS = {
  pins: [
    { label: 'D0', gpio: 'GPIO2', kind: 'strap', wake: true, adc: true, side: 'L' },
    { label: 'D1', gpio: 'GPIO3', kind: 'io', also: ['io3'], side: 'L' },
    { label: 'TX', gpio: 'GPIO21', kind: 'ser', side: 'R' },
    { label: 'A0', kind: 'inp', side: 'R' },
    { label: '3V3', kind: 'v33' },
    { label: '5V', kind: 'pwr' },
    { label: 'GND', kind: 'gnd' },
    { label: 'X9' },
    { kind: 'io' },
    null,
  ],
  pin_prefix: 'gpio',
  i2c_default: { sda: 'd0', scl: 'D1' },
  spi_default: { sck: 'D0', miso: 'D1', mosi: 'TX' },
  builtin_led: 'D1',
  strap: ['IO3', 'NOPE'],
  wake: ['D9'],
  languages: ['arduino'],
  adc_bits: 12,
  usb: 'bottom',
  sources: ['https://example.test'],
};
const spec = (extra = {}, item = {}) => B.boardSpec({ name: 'Fixture', source_check: { read: true, facts: { pins: 'found' } }, ...item, electrical_facts: { ...FACTS, ...extra } });
const sorted = (s) => [...s].sort();

test('pin type labels (shown on the Bench pinout)', () => {
  assert.deepEqual(B.PIN_KIND_LABELS, {
    pwr: 'Power in',
    v33: '3.3 V out',
    gnd: 'Ground',
    io: 'Free to use',
    inp: 'Input only',
    strap: 'Careful at start-up',
    ser: 'USB link',
    ctrl: 'Control',
    nc: 'Not connected',
  });
  assert.deepEqual([...B.POWER_PIN_NAMES].sort(), ['3.3V', '3V3', '3V3_EN', '5V', 'ADC_VREF', 'AGND', 'AREF', 'BAT', 'BAT+', 'BAT-',
    'EN', 'GND', 'IOREF', 'RESET', 'RUN', 'VBUS', 'VCC', 'VIN', 'VSYS']);
});

test('board spec sets from the pin list', () => {
  const s = spec();
  assert.equal(s.title, 'Fixture');
  assert.equal(s.pins.length, 8); // entries without a label are skipped
  assert.equal(s.aliasMap.get('IO3'), 'GPIO3');
  assert.equal(s.aliasMap.get('D1'), 'GPIO3');
  assert.equal(s.aliasMap.get('GPIO3'), 'GPIO3');
  assert.deepEqual(sorted(s.validPins), ['3V3', '5V', 'A0', 'GND', 'GPIO2', 'GPIO21', 'GPIO3', 'X9']);
  assert.deepEqual(sorted(s.inputOnly), ['A0']);
  assert.deepEqual(sorted(s.strap), ['GPIO2', 'GPIO3']);
  assert.deepEqual(sorted(s.serial), ['GPIO21']);
  assert.deepEqual(sorted(s.power), ['3V3', '5V', 'GND']);
  assert.deepEqual(sorted(s.adc), ['GPIO2']);
  assert.deepEqual(sorted(s.wake), ['GPIO2']);
  assert.equal(s.pinPrefix, 'GPIO');
  assert.deepEqual(s.defaultI2c, ['GPIO2', 'GPIO3']);
  assert.deepEqual(s.defaultSpi, ['GPIO2', 'GPIO3', 'GPIO21']);
  assert.equal(s.builtinLed, 'GPIO3');
  assert.deepEqual(s.languages, ['arduino']);
  assert.equal(s.adcBits, 12);
  assert.equal(s.usb, 'bottom');
  assert.equal(s.verified, true);
});

test('board spec optional fields and missing data', () => {
  const s = spec({ pin_prefix: 5, i2c_default: { sda: 'D0' }, spi_default: { sck: 'D0', miso: 'D1' }, builtin_led: 'none',
    languages: 'arduino', adc_bits: 12.5, usb: 'top', sources: 'x', unverified: ['pins'], strap: undefined, wake: undefined });
  assert.equal(s.pinPrefix, null);
  assert.equal(s.defaultI2c, null);
  assert.equal(s.defaultSpi, null);
  assert.equal(s.builtinLed, '');
  assert.deepEqual(s.languages, []);
  assert.equal(s.adcBits, null);
  assert.equal(s.usb, 'top');
  assert.deepEqual(s.sources, []);
  assert.equal(s.verified, false);
  assert.deepEqual(sorted(s.strap), ['GPIO2']);
  assert.equal(spec({ usb: 'side', builtin_led: 'D7' }).usb, null);
  assert.equal(spec({ builtin_led: 'D7' }).builtinLed, null);
  assert.equal(spec({ builtin_led: undefined }).builtinLed, null);
  assert.equal(spec({ unverified: ['vin'] }).verified, true);
  assert.equal(spec({}, { label: 'Lbl', displayName: 'Disp' }).title, 'Lbl');
  assert.equal(B.boardSpec({ displayName: 'Disp', electrical_facts: FACTS }).title, 'Disp');
  assert.equal(B.boardSpec({ electrical_facts: FACTS }).title, 'this board');
  assert.equal(B.boardSpec({ electrical_facts: { pins: [] } }), null);
  assert.equal(B.boardSpec({ electrical_facts: { pins: 'D1' } }), null);
  assert.equal(B.boardSpec(null), null);
  assert.ok(B.boardSpec({ facts: FACTS }));
  assert.ok(B.boardSpec({ src: { electrical_facts: FACTS } }));
  assert.deepEqual(B.itemFacts({ electrical_facts: 'bad' }), {});
});

test('each default bus needs all of its pins', () => {
  assert.equal(spec({ spi_default: { miso: 'D1', mosi: 'TX' } }).defaultSpi, null);
  assert.equal(spec({ spi_default: { sck: 'D0', mosi: 'TX' } }).defaultSpi, null);
  assert.equal(spec({ spi_default: { sck: 'D0', miso: 'D1', mosi: 'Q7' } }).defaultSpi, null);
  assert.equal(spec({ i2c_default: { scl: 'D1' } }).defaultI2c, null);
  assert.equal(spec({ i2c_default: { sda: 'D0', scl: 'Q7' } }).defaultI2c, null);
  assert.deepEqual(sorted(spec({ strap: ['D1'], wake: ['TX'] }).wake), ['GPIO2', 'GPIO21']);
  assert.deepEqual(sorted(spec({ pins: [{ label: 'P1', kind: 'nc' }, { label: 'P2' }] }).power), []);
  assert.deepEqual(spec({ unverified: ['vin', 'pins'] }).unverified, ['vin', 'pins']);
  assert.equal(spec({ unverified: 'pins' }).verified, true);
});

test('pin name mapping', () => {
  assert.equal(B.normalizeBoardPin('"D1', spec()), 'GPIO3');
  assert.equal(B.normalizeBoardPin("D1'", spec()), 'GPIO3');
  assert.equal(B.normalizeBoardPin('D"1', spec()), 'D"1');
  assert.deepEqual(B.pinNamesFor(null, ''), []);
  const s = spec();
  assert.equal(B.normalizeBoardPin('d1', s), 'GPIO3');
  assert.equal(B.normalizeBoardPin('"io3"', s), 'GPIO3');
  assert.equal(B.normalizeBoardPin('LED_BUILTIN', s), 'GPIO3');
  assert.equal(B.normalizeBoardPin('LED', s), 'GPIO3');
  assert.equal(B.normalizeBoardPin('LED', spec({ builtin_led: 'none' })), '');
  assert.equal(B.normalizeBoardPin('SDA', s), 'GPIO2');
  assert.equal(B.normalizeBoardPin('SCL', s), 'GPIO3');
  assert.equal(B.normalizeBoardPin('SDA', spec({ i2c_default: {} })), 'SDA');
  assert.equal(B.normalizeBoardPin('03', s), 'GPIO3');
  assert.equal(B.normalizeBoardPin('7', s), 'GPIO7');
  assert.equal(B.normalizeBoardPin('7', spec({ pin_prefix: undefined })), '7');
  assert.equal(B.normalizeBoardPin('1234', s), '1234');
  assert.equal(B.normalizeBoardPin('xyz', s), 'XYZ');
  assert.equal(B.normalizeBoardPin('  ', s), '');
  assert.equal(B.normalizeBoardPin('gpio9', null), 'GPIO9');
  assert.deepEqual(B.pinNamesFor(s, 'd1').sort(), ['D1', 'GPIO3', 'IO3']);
  assert.deepEqual(B.pinNamesFor(null, 'd1'), ['D1']);
  const sides = B.pinsBySide(s);
  assert.deepEqual(sides.L.map((p) => p.label), ['D0', 'D1']);
  assert.deepEqual(sides.R.map((p) => p.label), ['TX', 'A0']);
  assert.deepEqual(sides.other.map((p) => p.label), ['3V3', '5V', 'GND', 'X9']);
  assert.deepEqual(B.pinsBySide(null), { L: [], R: [], other: [] });
});

test('part type and hazards read only from data', () => {
  const led = { name: 'Big LED relay', electrical_facts: { kind: 'led', hazards: [] } };
  assert.equal(P.partKind(led), 'led');
  assert.equal(P.partKind({ name: 'relay' }), '');
  assert.equal(P.hazardsKnown(led), true);
  assert.equal(P.hazardsKnown({ electrical_facts: {} }), false);
  assert.equal(P.hasHazard(led, 'inductive'), false);
  assert.equal(P.hasHazard({ facts: { hazards: ['inductive'] } }, 'inductive'), true);
  assert.equal(P.hasHazard({ src: { electrical_facts: { hazards: ['lipo'] } } }, 'lipo'), true);
  assert.equal(P.isLipoPart({ electrical_facts: { hazards: ['lipo'] } }), true);
  assert.equal(P.isChargerPart({ electrical_facts: { hazards: ['charger'] } }), true);
  assert.equal(P.isCoinCellPart({ electrical_facts: { hazards: ['coin_cell'] } }), true);
  assert.equal(P.isInductivePart({ electrical_facts: { hazards: ['inductive'] } }), true);
  assert.equal(P.isLipoPart(led), false);
  assert.equal(P.isElectricalPart(null), false);
  assert.equal(P.isElectricalPart({ role: 'material', electrical_facts: { kind: 'led' } }), false);
  for (const k of ['breadboard', 'wire', 'material', 'tool']) assert.equal(P.isElectricalPart({ electrical_facts: { kind: k } }), false, k);
  assert.equal(P.isElectricalPart(led), true);
  assert.deepEqual([...P.NON_ELECTRICAL_KINDS].sort(), ['breadboard', 'material', 'tool', 'wire']);
  assert.deepEqual([...P.SERIES_KINDS].sort(), ['capacitor', 'diode', 'resistor', 'switch']);
  assert.deepEqual(P.unclassified(null), []);
  assert.deepEqual(P.unclassified({ role: 'material' }), []);
  assert.deepEqual(P.unclassified({ electrical_facts: {} }), ['kind', 'hazards']);
  assert.deepEqual(P.unclassified({ electrical_facts: { kind: 'led' } }), ['hazards']);
  assert.deepEqual(P.unclassified({ electrical_facts: { hazards: [] } }), ['kind']);
  assert.deepEqual(P.unclassified({ electrical_facts: { kind: 'wire' } }), []);
  assert.deepEqual(P.unclassified(led), []);
});

test('pin roles and ground pins from pin data', () => {
  const chg = {
    electrical_facts: {
      pins: [
        { label: 'B-', kind: 'gnd', role: 'battery_neg' },
        { label: 'OUT-', kind: 'gnd', role: 'load_neg' },
        { label: 'GND', kind: 'gnd' },
        { label: 'RXD', gpio: 'GPIO20', also: ['U0RX'], kind: 'io', role: 'uart_rx' },
      ],
    },
  };
  assert.equal(P.pinRoleOf(chg, 'u0rx'), 'uart_rx');
  assert.equal(P.pinRoleOf(chg, 'gpio20'), 'uart_rx');
  assert.equal(P.pinRoleOf(chg, 'GND'), '');
  assert.equal(P.pinRoleOf(chg, ''), '');
  assert.equal(P.pinRoleOf(chg, 'none'), '');
  assert.equal(P.pinLabelWithRole(chg, 'load_neg'), 'OUT-');
  assert.equal(P.pinLabelWithRole(chg, 'backlight'), '');
  assert.equal(P.groundPinLabel(chg), 'GND');
  assert.equal(P.groundPinLabel({ electrical_facts: { pins: [{ label: 'B-', kind: 'gnd', role: 'battery_neg' }] } }), '');
  assert.equal(P.groundPinLabel({ electrical_facts: { pins: 'bad' } }), '');
  assert.equal(P.pinRoleOf({ electrical_facts: 'bad' }, 'X'), '');
});

test('glossary concepts of a part', () => {
  const valid = new Set(['kind:relay', 'hazard:inductive', 'pin_kind:gnd', 'pin_role:i2c_sda', 'fact:vin', 'fact:out', 'fact:mah']);
  const item = {
    electrical_facts: {
      kind: 'relay',
      hazards: ['inductive'],
      pins: [{ label: 'G', kind: 'gnd' }, { label: 'N', kind: 'nc' }, { label: 'S', kind: 'io', role: 'i2c_sda' }, null],
      interfaces: ['CAN', 'bad name!', ''],
      vin: [4.5, 5.5],
      out: {},
      mah: 0,
      ma: '',
      i2c: null,
      io: [],
    },
  };
  assert.deepEqual(P.conceptsOfItem(item, valid), ['kind:relay', 'hazard:inductive', 'pin_kind:gnd', 'pin_role:i2c_sda', 'fact:vin', 'fact:mah', 'interface:can']);
  const all = P.conceptsOfItem(item);
  assert.ok(all.includes('pin_kind:io'));
  for (const k of ['material', 'tool', 'module', 'other']) assert.deepEqual(P.conceptsOfItem({ electrical_facts: { kind: k } }), [], k);
  assert.deepEqual(P.conceptsOfItem({ electrical_facts: { kind: 'led', hazards: 'x', interfaces: 'y' } }), ['kind:led']);
});

test('hasPin and pinLabels read only the pin list', () => {
  const x = { electrical_facts: { pins: [{ label: 'GND', kind: 'gnd' }, { label: 'DAT', gpio: 'IO2', also: ['SDIO'], kind: 'io' }, { label: 'GND', kind: 'gnd' }, { label: ' ', kind: 'nc' }, null] } };
  assert.equal(P.hasPin(x, 'dat'), true);
  assert.equal(P.hasPin(x, 'IO2'), true);
  assert.equal(P.hasPin(x, 'sdio'), true);
  assert.equal(P.hasPin(x, 'SDA'), false);
  assert.equal(P.hasPin(x, ''), false);
  assert.deepEqual(P.pinLabels(x), ['GND', 'DAT']);
  assert.deepEqual(P.pinLabels({}), []);
  assert.equal(P.hasPin({}, 'GND'), false);
});

test('a URL alone, an old report or a failed match cannot verify pins', () => {
  for (const source_check of [null, { read: false, facts: { pins: 'found' } }, { read: true, stale: true, facts: { pins: 'found' } }, { read: true, facts: { pins: 'not_found' } }]) {
    assert.equal(spec({}, { source_check }).verified, false);
  }
  assert.equal(spec({ sources: [] }).verified, false);
  assert.equal(spec({ unverified: ['pins'] }).verified, false);
});

if (failures) {
  console.error(`✗ ${failures} board spec test(s) failed`);
  process.exit(1);
}
console.log('✓ board spec tests passed');
