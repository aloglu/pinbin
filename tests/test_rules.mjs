// Unit tests for the built-in safety rules in app/static/js/rules.js (the warnings on the project Map and in the
// part panel). Each rule gets a case that must trigger it and a case that must not.
// The rules read only part data (electrical_facts); board pins come from tests/board_fixtures.mjs.
import assert from 'node:assert/strict';
import { xiaoEsp32c3Facts } from './board_fixtures.mjs';

globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };

const { state } = await import('../app/static/js/state.js');
const R = await import('../app/static/js/rules.js');

state.config = {
  ui_settings: { inline_tooltips: true, show_ok_checks: true, strap_pin_checks: true },
  glossary_concepts: { 'kind:led': 'Part type: led', 'kind:relay': 'Part type: relay', 'fact:vin': 'Fact: supply voltage range' },
};
state.glossary = [
  { id: 'voltage-divider', term: 'Voltage Divider', concepts: [] },
  { id: 'i2c', term: 'I2C', concepts: [] },
  { id: 'relay', term: 'Relay', concepts: ['kind:relay'] },
];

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

const SRC = ['https://example.test/datasheet'];
function part(id, facts = {}, extra = {}) {
  return { id, name: id, category: 'Modules', quantity: 1, electrical_facts: { hazards: [], sources: SRC, ...facts }, ...extra };
}
function board(id = 'brd', facts = {}) {
  return part(id, { ...xiaoEsp32c3Facts(), kind: 'mcu', io: 3.6, ...facts }, { category: 'Microcontrollers', name: 'XIAO' });
}
function item(ref, p, role = 'periph', extra = {}) {
  return { ref, part_id: p.id, role, name: p.name, quantity_needed: 1, ...extra };
}
function setup(parts, items, nets, extra = {}) {
  state.parts = parts;
  state.shopping = [];
  const proj = { id: 'p1', name: 'P', items, nets, checks: [], ...extra };
  state.projects = [proj];
  return proj;
}
const ids = (out) => out.map((w) => `${w.id}:${w.sev}`);
const has = (out, id, sev) => out.some((w) => w.id === id && (!sev || w.sev === sev));

console.log('rules.js');

// ---------- Stock and power budget ----------
test('reserved stock counts active projects only', () => {
  const p = part('led', { kind: 'led' }, { quantity: 3 });
  state.parts = [p];
  state.projects = [
    { id: 'a', items: [{ part_id: 'led', quantity_needed: 2 }] },
    { id: 'b', items: [{ part_id: 'led' }] },
    { id: 'c', archived: true, items: [{ part_id: 'led', quantity_needed: 5 }] },
  ];
  assert.deepEqual(R.reservedStockOfPart('led'), { owned: 3, reserved: 3, free: 0, short: 0, projectCount: 2 });
  state.projects[1].items[0].quantity_needed = 4;
  assert.deepEqual(R.reservedStockOfPart('led'), { owned: 3, reserved: 6, free: 0, short: 3, projectCount: 2 });
  assert.equal(R.reservedStockOfPart('missing').owned, 0);
});

test('power budget adds current and estimates runtime with 85% of capacity', () => {
  const a = part('a', { kind: 'led', ma: 20 });
  const bat = part('bat', { kind: 'battery', hazards: ['lipo'], mah: 1000 });
  const proj = setup([a, bat], [item('A', a, 'periph', { quantity_needed: 2 }), item('B', bat, 'power')], []);
  // 2 x 20 mA = 40 mA; 1000 mAh x 0.85 / 40 mA = 21.25 h, rounded to one decimal.
  assert.deepEqual(R.computePowerBudget(proj), { totalMa: 40, batteryMah: 1000, estHours: 21.3 });
  assert.deepEqual(R.computePowerBudget(null), { totalMa: 0, batteryMah: 0, estHours: null });
});

// ---------- Part relations (part panel) ----------
test('relations of a board: divider, level shifter, 5 V power, ok count', () => {
  const b = board();
  const echo = part('echo', { kind: 'digital_sensor', out: { ECHO: 5 }, vin: [4.5, 5.5] });
  const only33 = part('lcd', { kind: 'display', vin: [3.0, 3.6] });
  const five = part('five', { kind: 'module', vin: [4.5, 5.5] });
  const fine = part('fine', { kind: 'module', vin: [3.0, 5.5] });
  state.parts = [b, echo, only33, five, fine];
  const out = R.computeRelations(b, b.id);
  const bySev = Object.fromEntries(out.filter((r) => r[1]).map((r) => [r[1].id, r[0]]));
  assert.equal(bySev.echo, 'check'); // 5 V output > 3.6 V pin limit
  assert.ok(!('lcd' in bySev)); // 3.3 V board pins are fine for a 3.3 V part
  assert.equal(bySev.five, 'info');
  assert.ok(out.some((r) => r[0] === 'ok' && r[2].includes('2 of your sensors')));

  const five5 = board('b5', { io: 5.0 });
  state.parts = [five5, only33];
  assert.equal(R.computeRelations(five5, 'b5')[0][0], 'danger');
});

test('relations of a part with each board', () => {
  const b33 = board('b33');
  const b5 = board('b5', { io: 5.0 });
  const noIo = board('bx', { io: undefined });
  const echo = part('echo', { out: { ECHO: 5 }, vin: [4.5, 5.5] });
  state.parts = [b33, b5, noIo, echo];
  const out = R.computeRelations(echo, 'echo');
  assert.deepEqual(out.map((r) => [r[0], r[1] && r[1].id]), [['check', 'b33'], ['ok', 'b5']]);
  const lcd = part('lcd', { vin: [3.0, 3.6] });
  state.parts = [b33, b5, lcd];
  assert.deepEqual(R.computeRelations(lcd, 'lcd').map((r) => r[0]), ['ok', 'danger']);
  const five = part('five', { vin: [4.5, 5.5] });
  state.parts = [b33, five];
  assert.deepEqual(R.computeRelations(five, 'five').map((r) => r[0]), ['info']);
  assert.deepEqual(R.computeRelations(part('n', { logic: 'none', vin: [1, 2] }), 'n'), []);
});

test('relations: I2C address clash and pairs', () => {
  const a = part('a', { i2c: '0x3C' }, { name: 'OLED A (128x64)' });
  const b = part('b', { i2c: '0x3c' });
  const c = part('c', { i2c: '0x68' });
  state.parts = [a, b, c];
  const out = R.computeRelations(a, 'a');
  assert.ok(out.some((r) => r[0] === 'danger' && r[1].id === 'b'));
  state.parts = [a, c];
  const ok = R.computeRelations(a, 'a');
  assert.ok(ok.some((r) => r[0] === 'ok' && r[2].includes('0x68')));
  state.parts = [part('x', { pairs: ['c', 'gone'] }), c];
  assert.deepEqual(R.computeRelations(state.parts[0], 'x').map((r) => r[0]), ['pair']);
});

test('html helpers escape text', () => {
  assert.ok(R.careHtml([{ severity: 'danger', text: '<b>' }]).includes('&lt;b&gt;'));
  assert.ok(R.careHtml([{ text: 'x' }]).includes('care info'));
  assert.equal(R.careHtml(null), '');
  const h = R.relHtml([['ok', null, 'fine'], ['pair', { id: 'q', name: 'Q' }, 'p'], ['info', null, 'i']]);
  assert.ok(h.includes('data-sel="part:q"') && h.includes('↔'));
});

test('glossary for a part: linked terms and gaps', () => {
  const g = R.glossaryForPart(part('r', { kind: 'relay', vin: [4.5, 5.5], interfaces: ['CAN'] }));
  assert.deepEqual(g.terms.map((t) => t.id), ['relay']);
  assert.deepEqual(g.gaps.map((x) => x.label), ['Fact: supply voltage range', 'Interface: CAN']);
});

// ---------- Project rules ----------
test('no nets or no board: no rules', () => {
  assert.deepEqual(R.runProjectRules(null), []);
  assert.deepEqual(R.runProjectRules(setup([], [], [])), []);
  const l = part('l', { kind: 'led' });
  assert.deepEqual(R.runProjectRules(setup([l], [item('D1', l)], [{ id: 'n', conns: [['D1', 'A']] }])), []);
});

test('board without pin list, unverified pins, unclassified part', () => {
  const b = board('b', { pins: undefined });
  const l = part('l', { hazards: undefined });
  let out = R.runProjectRules(setup([b, l], [item('U1', b, 'mcu'), item('D1', l)], [{ id: 'n', kind: 'sig', conns: [['U1', 'D1'], ['D1', 'A']] }]));
  assert.ok(has(out, 'r-board-pins-missing', 'check'));
  assert.ok(has(out, 'r-parts-unclassified', 'check'));
  const u = board('u', { sources: [] });
  out = R.runProjectRules(setup([u], [item('U1', u, 'mcu')], [{ id: 'n', kind: 'sig', conns: [['U1', 'D1']] }]));
  assert.ok(has(out, 'r-board-pins-unverified'));
});

test('battery voltage against the board pin range from data', () => {
  const b = board('b', { power: { 'BAT+': [3.0, 4.2] } });
  const hi = part('hi', { kind: 'battery', hazards: ['lipo'], vout: 4.2, protected: true });
  let out = R.runProjectRules(setup([b, hi], [item('U1', b, 'mcu'), item('BT', hi, 'power')], [{ id: 'n', kind: 'bat', conns: [['U1', 'BAT+'], ['BT', '+']] }]));
  assert.ok(has(out, 'r-bat-n', 'ok'));
  hi.electrical_facts.vout = 5.0;
  out = R.runProjectRules(setup([b, hi], [item('U1', b, 'mcu'), item('BT', hi, 'power')], [{ id: 'n', kind: 'bat', conns: [['U1', 'BAT+'], ['BT', '+']] }]));
  assert.ok(has(out, 'r-bat-n', 'danger'));
});

test('rail voltage against each part supply range', () => {
  const b = board();
  const ok = part('ok', { vin: [3.0, 5.5] });
  const bad = part('bad', { vin: [4.5, 5.5] });
  const nets = (parts) => [{ id: 'r', kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ...parts.map((p) => [p, 'VCC'])] }];
  let out = R.runProjectRules(setup([b, ok, bad], [item('U1', b, 'mcu'), item('A', ok), item('B', bad)], nets(['A', 'B'])));
  assert.ok(has(out, 'r-rail-r-B', 'danger'));
  assert.ok(!has(out, 'r-rail-r'));
  out = R.runProjectRules(setup([b, ok], [item('U1', b, 'mcu'), item('A', ok)], nets(['A'])));
  assert.ok(has(out, 'r-rail-r', 'ok'));
});

test('3.3 V rail current against the regulator limit in the board data', () => {
  const b = board('b', { reg_ma: 100 });
  const load = (ma) => part('L', { vin: [3.0, 3.6], ma });
  const run = (ma) =>
    R.runProjectRules(setup([b, load(ma)], [item('U1', b, 'mcu'), item('L1', load(ma))], [{ id: 'r', kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ['L1', 'VCC'], ['L1', 'VCC']] }]));
  assert.ok(has(run(120), 'r-pwr-r', 'danger'));
  assert.ok(has(run(85), 'r-pwr-r', 'check')); // 85% >= 80% of the limit
  assert.ok(has(run(50), 'r-pwr-r', 'ok'));
  const noReg = board('n', { reg_ma: undefined });
  const out = R.runProjectRules(setup([noReg, load(50)], [item('U1', noReg, 'mcu'), item('L1', load(50))], [{ id: 'r', kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ['L1', 'VCC']] }]));
  assert.ok(!has(out, 'r-pwr-r'));
});

test('5 V rail above 500 mA (USB 2.0 port limit)', () => {
  const b = board();
  const m = part('m', { vin: [4.5, 5.5], ma: 300 });
  const run = (q) => R.runProjectRules(setup([b, m], [item('U1', b, 'mcu'), item('M', m, 'periph', { quantity_needed: q })], [{ id: 'r', kind: 'v5', rail: 5, conns: [['U1', '5V'], ['M', 'VCC']] }]));
  assert.ok(has(run(2), 'r-pwr-r', 'check'));
  assert.ok(!has(run(1), 'r-pwr-r'));
});

test('signal voltage from a part output against the board pin limit', () => {
  const b = board();
  const s = (v) => part('s', { kind: 'digital_sensor', out: { ECHO: v } });
  const run = (v) => R.runProjectRules(setup([b, s(v)], [item('U1', b, 'mcu'), item('S', s(v))], [{ id: 'n', kind: 'sig', conns: [['U1', 'D2'], ['S', 'ECHO']] }]));
  assert.ok(has(run(5), 'r-lvl-n-S', 'danger'));
  // At the limit: the board fixture allows 3.6 V on its pins.
  assert.ok(has(run(3.7), 'r-lvl-n-S', 'danger'));
  assert.ok(has(run(3.6), 'r-lvl-n-S', 'ok'));
});

test('strapping pins from board data (label or GPIO name)', () => {
  const b = board();
  const l = part('l', { kind: 'led' });
  const run = (pin) => R.runProjectRules(setup([b, l], [item('U1', b, 'mcu'), item('D1', l)], [{ id: 'n', kind: 'sig', conns: [['U1', pin], ['D1', 'A']] }]));
  assert.ok(has(run('D8'), 'r-strap-n'));
  assert.ok(has(run('GPIO9'), 'r-strap-n'));
  assert.ok(!has(run('D2'), 'r-strap-n'));
});

test('wake pins', () => {
  const b = board();
  const btn = part('btn', { kind: 'button' });
  const run = (brd, pin) => R.runProjectRules(setup([brd, btn], [item('U1', brd, 'mcu'), item('B', btn)], [{ id: 'w', kind: 'sig', wake: true, conns: [['U1', pin], ['B', '1']] }]));
  assert.ok(has(run(b, 'D1'), 'r-wake-w', 'ok'));
  assert.ok(has(run(b, 'D4'), 'r-wake-w', 'check'));
  const noPins = board('np', { pins: undefined, wake: ['GPIO2'] });
  const out = run(noPins, 'D9');
  assert.ok(out.some((w) => w.id === 'r-wake-w' && w.t.includes('cannot confirm')));
});

test('I2C addresses on one bus (SDA and SCL nets report once)', () => {
  const b = board();
  const o1 = part('o1', { kind: 'display', i2c: '0x3C' }, { name: 'OLED' });
  const o2 = part('o2', { kind: 'display', i2c: '0x3c' }, { name: 'OLED' });
  const o3 = part('o3', { kind: 'display', i2c: '0x3D' }, { name: 'OLED B' });
  const nets = (r) => [
    { id: 'sda', kind: 'i2c', conns: [['U1', 'D4'], ['A', 'SDA'], [r, 'SDA']] },
    { id: 'scl', kind: 'i2c', conns: [['U1', 'D5'], ['A', 'SCL'], [r, 'SCL']] },
  ];
  let out = R.runProjectRules(setup([b, o1, o2], [item('U1', b, 'mcu'), item('A', o1), item('B', o2)], nets('B')));
  assert.ok(has(out, 'r-i2c-sda', 'danger'));
  assert.ok(!has(out, 'r-i2c-scl'));
  out = R.runProjectRules(setup([b, o1, o3], [item('U1', b, 'mcu'), item('A', o1), item('C', o3)], nets('C')));
  assert.ok(has(out, 'r-i2c-sda', 'ok'));
});

// ---------- Li-Po rules ----------
function lipoProject(batFacts, chgFacts, withSwitch = false) {
  const b = board();
  const bat = part('bat', { kind: 'battery', hazards: ['lipo'], mah: 500, ...batFacts }, { name: 'Cell' });
  const parts = [b, bat];
  const items = [item('U1', b, 'mcu'), item('BT', bat, 'power')];
  const conns = [['BT', '+']];
  if (chgFacts) {
    const chg = part('chg', { kind: 'charger', hazards: ['charger'], ...chgFacts }, { name: 'Charger' });
    parts.push(chg);
    items.push(item('CH', chg, 'power'));
    conns.push(['CH', 'B+']);
  }
  if (withSwitch) {
    const sw = part('sw', { kind: 'switch' }, { name: 'Switch' });
    parts.push(sw);
    items.push(item('SW', sw));
    conns.push(['SW', '1']);
  }
  return R.runProjectRules(setup(parts, items, [{ id: 'bat', kind: 'bat', conns }]));
}

test('charge current against the battery maximum, then 1C, then unknown', () => {
  assert.ok(has(lipoProject({ max_charge_ma: 250, protected: true }, { charge_ma: 500, power_path: true }), 'r-lipo-charge', 'danger'));
  assert.ok(has(lipoProject({ max_charge_ma: 250, protected: true }, { charge_ma: 250, power_path: true }), 'r-lipo-charge', 'ok'));
  assert.ok(has(lipoProject({ protected: true }, { charge_ma: 1000, power_path: true }), 'r-lipo-charge', 'danger'));
  // Below 1C is never called safe without the battery's own maximum.
  assert.ok(has(lipoProject({ protected: true }, { charge_ma: 100, power_path: true }), 'r-lipo-charge', 'check'));
  assert.ok(has(lipoProject({ protected: true }, { power_path: true }), 'r-lipo-charge', 'check'));
  assert.ok(!has(lipoProject({ protected: true }, null), 'r-lipo-charge'));
});

test('battery protection circuit', () => {
  assert.ok(has(lipoProject({ protected: true }, null), 'r-lipo-pcm', 'ok'));
  assert.ok(has(lipoProject({ protected: false }, null), 'r-lipo-pcm', 'danger'));
  assert.ok(has(lipoProject({ protected: false }, { protected: true, power_path: true }), 'r-lipo-pcm', 'ok'));
  assert.ok(has(lipoProject({}, { power_path: true }), 'r-lipo-pcm', 'check'));
});

test('USB and battery power path, with a series switch', () => {
  assert.ok(has(lipoProject({ protected: true }, { power_path: false }), 'r-lipo-path', 'danger'));
  assert.ok(has(lipoProject({ protected: true }, {}), 'r-lipo-path', 'check'));
  const ok = lipoProject({ protected: true }, { power_path: true }, true);
  assert.ok(ok.some((w) => w.id === 'r-lipo-path' && w.sev === 'ok' && w.b.includes('Switch is wired in series')));
  const noSw = lipoProject({ protected: true }, { power_path: true });
  assert.ok(noSw.some((w) => w.id === 'r-lipo-path' && w.b.includes('You can plug in USB')));
});

// ---------- Project summaries ----------
test('warnings filter, open checks, use map and next step', () => {
  const b = board();
  const s = part('s', { kind: 'digital_sensor', out: { ECHO: 5 } });
  const proj = setup([b, s], [item('U1', b, 'mcu'), item('S', s)], [
    { id: 'n', kind: 'sig', conns: [['U1', 'D2'], ['S', 'ECHO']] },
    { id: 'st', kind: 'sig', conns: [['U1', 'D8'], ['S', 'X']] },
  ]);
  proj.checks = [
    { id: 'c1', title: '<Check>', body: 'b', severity: 'check', node_refs: ['S'] },
    { id: 'c2', title: 'Done', body: 'b', is_done: true, node_refs: ['S'] },
  ];
  state.config.ui_settings.strap_pin_checks = false;
  const ws = R.warningsOfProject(proj);
  assert.ok(!ws.some((w) => w.id.startsWith('r-strap')));
  assert.ok(ws.some((w) => w.t === '&lt;Check&gt;'));
  state.config.ui_settings.strap_pin_checks = true;
  assert.deepEqual(R.openChecksOfProject(proj).map((w) => w.id).sort(), ['c1', 'r-lvl-n-S', 'r-strap-st'].sort());
  const use = R.projectUseMap(proj);
  assert.equal(use['p:brd'].role, 'brain');
  assert.equal(use['p:s'].warn.length, 2);
  assert.deepEqual(R.nextStepOfProject(proj).act, 'warn:r-lvl-n-S');
  assert.deepEqual(R.warningsOfProject(null), []);
  assert.deepEqual(R.projectUseMap(null), {});
});

test('next step: order parts, then checks, then ready', () => {
  const proj = setup([], [
    { ref: 'A', item_type: 'shopping', shopping_item_id: 'x', price: '10.00 TL', retailer: 'shop-a', quantity_needed: 2 },
    { ref: 'B', item_type: 'shopping', shopping_item_id: 'y', price: '€5', retailer: 'shop-b', shopping_status: 'order' },
    { ref: 'C', item_type: 'shopping', shopping_item_id: 'z', shopping_status: 'bought' },
  ], []);
  const step = R.nextStepOfProject(proj);
  assert.equal(step.t, 'Order 2 parts');
  assert.ok(step.s.startsWith('2 stores'));
  proj.items = [];
  proj.checks = [{ id: 'c', title: 't', body: 'b' }];
  assert.equal(R.nextStepOfProject(proj).t, 'Go through 1 check');
  proj.checks = [];
  assert.equal(R.nextStepOfProject(proj).t, 'Ready to build');
});

test('project items resolve to owned parts or shopping items', () => {
  state.parts = [part('own', { kind: 'led' })];
  state.shopping = [{ id: 'buy', name: 'To buy', electrical_facts: { kind: 'relay' } }];
  const proj = { items: [{ ref: 'A', part_id: 'own', label: 'Lamp' }, { ref: 'B', shopping_item_id: 'buy' }, { ref: 'C', part_id: 'gone', name: 'Old', electrical_facts: { kind: 'x' } }] };
  assert.equal(R.resolveProjectItem(proj, 'A').displayName, 'Lamp');
  assert.equal(R.resolveProjectItem(proj, 'B').owned, false);
  assert.equal(R.resolveProjectItem(proj, 'B').facts.kind, 'relay');
  assert.equal(R.resolveProjectItem(proj, 'C').facts.kind, 'x');
  assert.equal(R.resolveProjectItem(proj, 'Z'), null);
});

if (failures) {
  console.error(`✗ ${failures} rules test(s) failed`);
  process.exit(1);
}
console.log('✓ rules tests passed');
