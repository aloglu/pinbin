// Unit tests for the 6-phase safe physical build guide, Markdown/SVG export, and multi-page PDF encoding.
import assert from 'node:assert/strict';
import { xiaoEsp32c3Facts } from './board_fixtures.mjs';

globalThis.window = {
  addEventListener() {},
  matchMedia: () => ({ matches: false }),
};

const { state } = await import('../app/static/js/state.js');
const { orderedBuildNets, buildSafeGuide, describeWireStep, buildFallbackGroundNets, mapNetsForProject } = await import(
  '../app/static/js/build-guide.js'
);
const { runProjectRules } = await import('../app/static/js/rules.js');
const { buildStepsMarkdown, buildStepsSectionSvg } = await import('../app/static/js/build-export.js');
const { buildPdfBlobFromCanvases } = await import('../app/static/js/map-export.js');

// Seed realistic multi-part project where Battery is deliberately stored FIRST in nets
state.parts = [
  { id: 'p-mcu', name: 'ESP32-C3 SuperMini', category: 'Microcontrollers', location: 'A1', quantity: 1, electrical_facts: { kind: 'mcu', hazards: [], pins: [{ label: 'GND', kind: 'gnd' }, { label: '5V', kind: 'pwr' }, { label: '3V3', kind: 'v33' }] } },
  { id: 'p-oled', name: 'OLED 0.96"', category: 'Displays', location: 'B2', quantity: 1, electrical_facts: { kind: 'display', hazards: [], pins: [{ label: 'GND', kind: 'gnd' }, { label: 'VCC', kind: 'pwr' }] } },
  { id: 'p-btn', name: '6x6 Tactile Button', category: 'Passives', location: 'C1', quantity: 5, electrical_facts: { kind: 'button', hazards: [], pins: [{ label: 'OUT', kind: 'io' }, { label: 'GND', kind: 'gnd' }] } },
  { id: 'p-chg', name: 'TP4056 Li-Po Charger', category: 'Passives', location: 'D1', quantity: 1, electrical_facts: { kind: 'charger', hazards: ['charger', 'heat'], pins: [{ label: 'B+', kind: 'pwr' }, { label: 'B-', kind: 'gnd', role: 'battery_neg' }, { label: 'OUT-', kind: 'gnd', role: 'load_neg' }] } },
  { id: 'p-bat', name: '500mAh Li-Po Battery', category: 'Passives', location: 'D2', quantity: 1, electrical_facts: { kind: 'battery', hazards: ['lipo'], pins: [{ label: '+', kind: 'pwr' }, { label: '-', kind: 'gnd', role: 'battery_neg' }] } },
  { id: 'p-rtc', name: 'DS3231 RTC Module', category: 'Sensors', location: 'B3', quantity: 1, electrical_facts: { kind: 'rtc', hazards: ['coin_charger'] } },
  { id: 'p-bb', name: 'Half-Size Breadboard', category: 'Prototyping', location: 'E1', quantity: 1, electrical_facts: { kind: 'breadboard' } },
];
state.shopping = [];

const sampleProj = {
  id: 'proj-1',
  name: 'Pocket Weather Watch',
  description: 'Portable breadboard prototype with OLED and RTC.',
  tags: ['wearable'],
  items: [
    { ref: 'mcu', part_id: 'p-mcu', role: 'mcu', name: 'ESP32-C3 SuperMini' },
    { ref: 'oled', part_id: 'p-oled', role: 'periph', name: 'OLED 0.96"' },
    { ref: 'btn', part_id: 'p-btn', role: 'periph', name: '6x6 Tactile Button' },
    { ref: 'chg', part_id: 'p-chg', role: 'power', name: 'TP4056 Li-Po Charger' },
    { ref: 'bat', part_id: 'p-bat', role: 'power', name: '500mAh Li-Po Battery' },
    { ref: 'rtc', part_id: 'p-rtc', role: 'periph', name: 'DS3231 RTC Module' },
    { ref: 'bb', part_id: 'p-bb', role: 'material', name: 'Half-Size Breadboard' },
  ],
  nets: [
    // Stored in UNSAFE raw order (battery first, 3.3V second, signals last)
    {
      id: 'n_bat',
      name: 'Battery power',
      kind: 'bat',
      wired: false,
      conns: [
        ['bat', 'B+'],
        ['chg', 'B+'],
        ['mcu', '5V'],
      ],
    },
    {
      id: 'n_3v3',
      name: '3.3V power',
      kind: 'v33',
      rail: 3.3,
      wired: true,
      conns: [
        ['mcu', '3V3'],
        ['oled', 'VCC'],
      ],
    },
    {
      id: 'n_i2c',
      name: 'I2C bus',
      kind: 'i2c',
      wired: false,
      conns: [
        ['mcu', 'GPIO3/5'],
        ['oled', 'SDA/SCL'],
        ['rtc', 'SDA/SCL'],
      ],
    },
    {
      id: 'n_btn',
      name: 'Mode button',
      kind: 'sig',
      wired: false,
      conns: [
        ['mcu', 'GPIO0'],
        ['btn', 'OUT'],
      ],
    },
    {
      id: 'n_broken',
      name: 'Broken ref test',
      kind: 'sig',
      wired: false,
      conns: [
        ['rtc', 'VBAT'],
        ['n7', '+'],
      ],
    },
  ],
  checks: [
    {
      id: 'c1',
      severity: 'check',
      title: 'Confirm OLED I2C address is 0x3C',
      body: '',
      node_refs: ['oled'],
      net_ids: ['n_i2c'],
      is_done: false,
    },
  ],
};

// 1. Safe physical build ordering: Signals -> Power rails -> Battery LAST!
const ordered = orderedBuildNets(sampleProj);
assert.deepEqual(
  ordered.map((n) => n.id),
  ['n_i2c', 'n_btn', 'n_broken', 'n_3v3', 'n_bat'],
  'Safe build order must put signals first, power rails next, and battery LAST'
);

// 2. Grounding, beginner step tips, missing ref detection, and out-of-scope reminders
const guide = buildSafeGuide(sampleProj);
assert.ok(guide.prepSteps.length >= 3, 'Should include Power OFF prep steps');
assert.ok(
  guide.powerNets.some((g) => g.autoWarn && g.autoNote.includes('Never join B- to OUT-')),
  'Protected charger ground step must warn about B- vs OUT- separation'
);
assert.ok(
  guide.autoGroundSteps.some((g) => g.to.includes('OLED') && g.to.includes('GND')),
  'Should generate common GND step for peripherals'
);
assert.ok(
  !guide.autoGroundSteps.some((g) => g.to.includes('DS3231')),
  'A part without a ground pin in its data (RTC fixture) must get no guessed ground wire'
);
const btnDesc = describeWireStep(sampleProj, sampleProj.nets[3]);
assert.ok(
  btnDesc.tips.some((t) => /pair of legs you tested during prep/i.test(t.text)),
  'Button step should include the tested button contacts'
);
const brokenDesc = describeWireStep(sampleProj, sampleProj.nets[4]);
assert.ok(
  brokenDesc.tips.some((t) => t.sev === 'danger' && t.text.includes('n7')),
  'Missing part ref (n7) must be flagged as a danger warning on the step'
);
assert.ok(
  guide.reminders.some((r) => /short circuits/i.test(r.title)) &&
    guide.reminders.some((r) => /coin cell/i.test(r.title)) &&
    guide.reminders.some((r) => /breadboard/i.test(r.title)) &&
    guide.reminders.some((r) => /wearable/i.test(r.title)),
  'Out-of-scope reminders must cover non-power traps (shorts, breadboard, coin-cell, wearable) as well as Li-Po'
);

// Regression test: RTC project_notes mentioning "coin-cell charging" must NOT classify RTC as a Li-Po charger
const rtcNoteProj = {
  id: 'proj-rtc-note',
  name: 'No Charger Test',
  items: [
    { ref: 'mcu', part_id: 'p-mcu', role: 'mcu', name: 'ESP32-C3 SuperMini' },
    { ref: 'bat', part_id: 'p-bat', role: 'power', name: '500mAh Li-Po Battery' },
    {
      ref: 'rtc',
      part_id: 'p-rtc',
      role: 'periph',
      name: 'DS3231 RTC Module',
      project_notes: 'Disable the onboard coin-cell charging circuit before installing CR2032.',
    },
  ],
  nets: [{ id: 'n1', name: 'I2C', kind: 'i2c', conns: [['mcu', 'GPIO3/5'], ['rtc', 'SDA/SCL']] }],
};
const fallbackGnd = buildFallbackGroundNets(rtcNoteProj);
assert.ok(
  !fallbackGnd.some((n) => n.conns.some(([r, pin]) => r === 'rtc' && /b-/i.test(pin))),
  'RTC module must NEVER be mistaken for a Li-Po charger B- terminal'
);
assert.ok(fallbackGnd.every((n) => n.kind === 'gnd' && n.suggested === true), 'Fallback GND nets must be kind=gnd and marked suggested');
assert.deepEqual(fallbackGnd, [], 'No battery terminal or clock ground is known. Do not invent either wire.');
assert.deepEqual(mapNetsForProject(rtcNoteProj), rtcNoteProj.nets);
const isolated = { ...rtcNoteProj, items: rtcNoteProj.items.slice(1) };
const noBoard = buildStepsMarkdown(isolated);
assert.ok(noBoard.includes('Keep power off'));
assert.ok(!noBoard.includes('plug the USB cable into the microcontroller'));
assert.ok(!mapNetsForProject(rtcNoteProj, { showGnd: false }).some((n) => n.kind === 'gnd'), 'Hide GND should filter GND nets from Map');

// Data-driven Li-Po rules (charge_ma / mah, protected, power_path + series switch, XIAO D1 wake alias)
const xiaoSafeProj = {
  id: 'proj-xiao-safe',
  name: 'XIAO Watch',
  items: [
    {
      ref: 'mcu',
      role: 'mcu',
      name: 'Seeed Studio XIAO ESP32-C3',
      label: 'XIAO ESP32-C3',
      source_check: { read: true, facts: { pins: 'found' } },
      electrical_facts: { ...xiaoEsp32c3Facts(), kind: 'mcu', hazards: ['charger'], logic: 'v33', io: 3.3, charge_ma: 380, power_path: true },
    },
    {
      ref: 'bat',
      role: 'power',
      name: '500mAh Li-Po Battery',
      label: '500mAh Li-Po',
      electrical_facts: { kind: 'battery', hazards: ['lipo'], vout: 3.7, mah: 500, protected: true },
    },
    { ref: 'sw', role: 'power', name: 'IC205 Slide Switch', label: 'Power Switch', electrical_facts: { kind: 'switch', hazards: [], logic: 'none' } },
    { ref: 'btn', role: 'periph', name: '6x6 Push Button', label: 'Wake Button', electrical_facts: { kind: 'button', hazards: [], logic: 'v33' } },
  ],
  nets: [
    { id: 'n_bat', name: 'Battery', kind: 'bat', chain: true, conns: [['bat', '+'], ['sw', 'COM'], ['sw', 'NO'], ['mcu', 'BAT+']] },
    { id: 'n_btn', name: 'Wake', kind: 'sig', wake: true, conns: [['mcu', 'D1'], ['btn', 'OUT']] },
  ],
};
const pathStep = describeWireStep(xiaoSafeProj, xiaoSafeProj.nets[0]);
assert.deepEqual(pathStep.wires.map(wire => wire.map(s => s.pin)), [['+', 'COM'], ['NO', 'BAT+']]);
assert.ok(buildStepsMarkdown(xiaoSafeProj).includes('STOP. Keep power off'));
const xiaoRules = runProjectRules(xiaoSafeProj);
// Without the battery's datasheet maximum, 0.76C is NOT reported as safe: the user is told to check.
assert.ok(
  xiaoRules.some((r) => r.id === 'r-lipo-charge' && r.sev === 'check' && r.b.includes('The capacity of 500 mAh does not give the charge limit.')),
  'Without max_charge_ma the charge rule must ask for a check, not show a green tick'
);
const withMax = JSON.parse(JSON.stringify(xiaoSafeProj));
withMax.items[0].electrical_facts.power = { 'BAT+': [3, 4.2] };
withMax.items[1].electrical_facts.vout = 4.2;
Object.assign(withMax.items[1].electrical_facts, { battery_min_v: 3, battery_max_v: 4.2 });
withMax.items[1].electrical_facts.max_charge_ma = 500; // test fixture value
assert.ok(runProjectRules(withMax).some((r) => r.id === 'r-lipo-charge' && r.sev === 'ok'), 'With max_charge_ma >= charge current: ok');
assert.ok(buildStepsMarkdown(withMax).includes('New wire: **Power Switch**'));
withMax.items[0].electrical_facts.usb = 'top';
const uploadGuide = buildStepsMarkdown(withMax);
const disconnect = uploadGuide.indexOf('Switch off and disconnect the battery and all other power sources.');
assert.ok(disconnect > uploadGuide.indexOf('## Upload your program'));
assert.ok(uploadGuide.indexOf('Plug in the USB cable.') > disconnect);
delete withMax.items[0].electrical_facts.usb;
assert.ok(!buildStepsMarkdown(withMax).includes('## Upload your program'));
withMax.items[1].electrical_facts.max_charge_ma = 250; // test fixture value
assert.ok(runProjectRules(withMax).some((r) => r.id === 'r-lipo-charge' && r.sev === 'danger'), 'Above max_charge_ma: danger');
assert.ok(xiaoRules.some((r) => r.id === 'r-lipo-pcm' && r.sev === 'ok'), 'Protected battery should pass PCM rule');
assert.ok(
  xiaoRules.some((r) => r.id === 'r-lipo-path' && r.sev === 'ok' && r.b.includes('Power Switch') && r.b.includes('Check both switch positions')),
  'Power-path board with series switch must tell the user to check both positions'
);
assert.ok(xiaoRules.some((r) => r.id === 'r-wake-n_btn' && r.sev === 'ok'), 'XIAO silkscreen D1 must resolve to GPIO3 wake pin');
assert.ok(!xiaoRules.some((r) => r.id.startsWith('r-board-pins')), 'Board with sourced pin data needs no data warning');

// Without pin data in the board's record, Pinbin must say so and must not claim D1 can wake the chip.
const xiaoNoData = JSON.parse(JSON.stringify(xiaoSafeProj));
xiaoNoData.items[0].electrical_facts = { kind: 'mcu', hazards: ['charger'], logic: 'v33', charge_ma: 380, power_path: true, wake: ['GPIO3'] };
const noDataRules = runProjectRules(xiaoNoData);
assert.ok(noDataRules.some((r) => r.id === 'r-board-pins-missing'), 'Board without pin data must get a missing-data check');
assert.ok(!noDataRules.some((r) => r.id === 'r-wake-n_btn' && r.sev === 'ok'), 'Without data, D1 must not be guessed as GPIO3');

// A part named "Li-Po" but with no hazards data must NOT be treated as a battery, and must be reported as unknown.
const nameOnly = JSON.parse(JSON.stringify(xiaoSafeProj));
nameOnly.items[1].electrical_facts = { vout: 3.7, mah: 500, protected: true };
const nameOnlyRules = runProjectRules(nameOnly);
assert.ok(!nameOnlyRules.some((r) => r.id === 'r-lipo-charge'), 'Battery rules must come from hazards data, not the name');
assert.ok(nameOnlyRules.some((r) => r.id === 'r-parts-unclassified' && r.t.includes('1 part')), 'Unknown part must be reported');

const unsafeLipoProj = {
  id: 'proj-lipo-unsafe',
  name: 'Overcharge Rig',
  items: [
    { ref: 'mcu', role: 'mcu', name: 'ESP32-C3 SuperMini', electrical_facts: { logic: 'v33' } },
    { ref: 'bat', role: 'power', name: '350mAh Li-Po Battery', electrical_facts: { kind: 'battery', hazards: ['lipo'], vout: 3.7, mah: 350, protected: false } },
    { ref: 'chg', role: 'power', name: '1A Li-Po Charger', electrical_facts: { kind: 'charger', hazards: ['charger'], charge_ma: 1000, power_path: false } },
  ],
  nets: [{ id: 'n_bat', name: 'Battery', kind: 'bat', conns: [['bat', '+'], ['chg', 'B+'], ['mcu', '5V']] }],
};
const unsafeRules = runProjectRules(unsafeLipoProj);
assert.ok(unsafeRules.some((r) => r.id === 'r-lipo-charge' && r.sev === 'danger' && r.b.includes('1000 mA. The capacity of 350 mAh does not give the charge limit.')), '1000mA into 350mAh must trigger danger');
assert.ok(unsafeRules.some((r) => r.id === 'r-lipo-pcm' && r.sev === 'danger'), 'Unprotected Li-Po must trigger danger');
assert.ok(unsafeRules.some((r) => r.id === 'r-lipo-path' && r.sev === 'danger'), 'power_path=false must trigger isolation danger');
console.log('✓ 6-phase safe build ordering, grounding, and novice tips test passed');

// 3. Markdown export test (all 6 phases in exact safe order)
const md = buildStepsMarkdown(sampleProj);
assert.ok(md.startsWith('# Pocket Weather Watch — Safe Physical Build Guide\n'));
const idx1 = md.indexOf('## 1. Before You Start (Power OFF)');
const idx2 = md.indexOf('## 2. Ground (GND) Connections');
assert.match(md.slice(idx1, idx2), /loose button.*beeps only when you press the button/);
const idx3 = md.indexOf('## 3. Signal, Sensor, Display, and Button Wires (Power OFF)');
const idx4 = md.indexOf('## 4. Power Distribution Rails (Still Unpowered)');
const idx5 = md.indexOf('## 5. Before You Power On (Safety & Physical Checks)');
const idx6 = md.indexOf('## 6. Connect Power / Battery LAST');
assert.ok(idx1 >= 0 && idx1 < idx2 && idx2 < idx3 && idx3 < idx4 && idx4 < idx5 && idx5 < idx6, 'All 6 safe phases must appear in order');
assert.ok(md.includes('[x] **3.3V power**'), 'Wired step should use [x]');
assert.ok(md.indexOf('STOP. Keep power off') > idx6);
assert.ok(!md.includes('**Battery power**') && !md.includes('Upload your program'));
assert.ok(md.includes('_(bin A1)_') && md.includes('_(bin B2)_'), 'Markdown should include bin locations');
console.log('✓ 6-phase Safe Build Markdown export test passed');

// 4. SVG section builder test
const mockPalette = {
  raised: '#FFFFFF',
  surface: '#F7F7F5',
  line: '#D3D4CF',
  hair: '#E2E3DF',
  ink: '#141517',
  ink2: '#44464A',
  ink3: '#686A6E',
  bat: '#7C4DDB',
  v33: '#E3701B',
  i2c: '#0F9A8A',
  sig: '#7D7F83',
  danger: '#D93A36',
  check: '#C99400',
  ok: '#2E9A61',
};
const sec = buildStepsSectionSvg(sampleProj, mockPalette, { x: 28, y: 40, width: 740, showHeading: true });
assert.ok(sec.height > 400, 'SVG 6-phase build guide should have positive height');
assert.ok(sec.svg.includes('1. Before you start (Power OFF)'));
assert.ok(sec.svg.includes('2. Ground (GND) connections'));
assert.ok(sec.svg.includes('6. Connect power / battery LAST'));
assert.ok(sec.svg.includes('Keep power off.') && !sec.svg.split('6. Connect power / battery LAST').at(-1).includes('Battery power'));
console.log('✓ 6-phase Safe Build SVG section test passed');

// 5. Multi-page PDF encoder test (Page 1 landscape + Page 2 portrait)
function makeFakeCanvas(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);
  return {
    width,
    height,
    getContext() {
      return { getImageData: () => ({ data }) };
    },
  };
}
const pdfBlob = await buildPdfBlobFromCanvases(
  [makeFakeCanvas(200, 100), makeFakeCanvas(100, 200)],
  'Pocket Weather Watch — Wiring Map & Safe Build Guide'
);
assert.equal(pdfBlob.type, 'application/pdf');
const pdfText = new TextDecoder('latin1').decode(new Uint8Array(await pdfBlob.arrayBuffer()));
assert.ok(pdfText.startsWith('%PDF-1.4\n') && pdfText.includes('/Count 2') && pdfText.endsWith('%%EOF\n'));
console.log('✓ Multi-page PDF encoder test passed');

// Currency: per-price currency, never added across currencies (mirror of db.parse_price / price_currency).
{
  const { parsePriceNumber, priceCurrency, addMoney, moneySet } = await import('../app/static/js/state.js');
  state.config.ui_settings.currency = 'TRY';
  state.retailers = [{ domain: 'shop-eu.example', currency: 'EUR' }];
  assert.equal(parsePriceNumber('1.200 TL'), 1200, 'Turkish thousands dot');
  assert.equal(parsePriceNumber('$0.125'), 0.125, 'USD decimal dot');
  assert.equal(parsePriceNumber('66,07 TL'), 66.07, 'Turkish decimal comma');
  assert.equal(priceCurrency('€12', 'shop-tr.example'), 'EUR', 'mark in price wins');
  assert.equal(priceCurrency('12', 'shop-eu.example'), 'EUR', 'store currency next');
  assert.equal(priceCurrency('12', 'unknown.example'), 'TRY', 'default last');
  const totals = new Map();
  addMoney(totals, 'TRY', 100);
  addMoney(totals, 'EUR', 5);
  addMoney(totals, 'TRY', 10);
  assert.equal(moneySet(totals), '110.00 TL + 5.00 €', 'one total per currency');
  console.log('✓ Per-currency price and total test passed');
}

// Glossary links: first mention only, exact case for short codes, never inside existing tags/buttons.
{
  const { linkGlossaryTerms } = await import('../app/static/js/state.js');
  state.config.ui_settings.inline_tooltips = true;
  state.glossary = [
    { id: 'battery-protection', term: 'Battery Protection Circuit (PCM)' },
    { id: 'i2c-address', term: 'I2C Address' },
    { id: 'lipo-battery', term: 'Lithium Polymer Battery (Li-Po)' },
  ];
  const out = linkGlossaryTerms('Check the Li-Po PCM. Check the PCM again. pcmcia <b title="PCM">x</b>');
  assert.equal((out.match(/data-term="battery-protection"/g) || []).length, 1, 'Only the first PCM is linked');
  assert.ok(out.includes('data-term="lipo-battery"'), 'Li-Po links to the Li-Po term');
  assert.ok(out.includes('pcmcia') && out.includes('title="PCM"'), 'Parts of words and tag attributes stay unchanged');
  assert.ok(linkGlossaryTerms('Verify I2C addresses').includes('data-term="i2c-address"'), 'Plural links to the same term');
  state.config.ui_settings.inline_tooltips = false;
  assert.equal(linkGlossaryTerms('Check the PCM'), 'Check the PCM', 'Setting off: no links');
  console.log('✓ Glossary auto-link test passed');
}
