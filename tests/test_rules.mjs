// Unit tests for the built-in safety rules in app/static/js/rules.js (the warnings on the project Map and in the
// part panel). Each rule gets a case that must trigger it and a case that must not.
// The rules read only part data (electrical_facts); board pins come from tests/board_fixtures.mjs.
import assert from 'node:assert/strict';
import { xiaoEsp32c3Facts } from './board_fixtures.mjs';

globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };

const { state, linkGlossaryTerms } = await import('../app/static/js/state.js');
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
    console.log(`  FAIL ${name}\n       ${e.message.split("\n").slice(0, 4).join(" ")} @ ${(e.stack.match(/test_rules.mjs:(\d+)/) || [])[1]}`);
  }
}

const SRC = ['https://example.test/datasheet'];
function part(id, facts = {}, extra = {}) {
  return { id, name: id, category: 'Modules', quantity: 1, electrical_facts: { hazards: [], sources: SRC, ...facts }, ...extra };
}
function board(id = 'brd', facts = {}) {
  return part(id, { ...xiaoEsp32c3Facts(), kind: 'mcu', io: 3.6, ...facts }, { category: 'Microcontrollers', name: 'XIAO', source_check: { read: true, facts: { pins: 'found' } } });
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

test('show only traced loads and limits on the same supply', () => {
  assert.equal(R.powerBudgetNote, 'Check the part data before you connect power. These values do not tell you how long the battery will last.');
  const row = { board: 'A', source: 'USB', limit_ma: 1000, board_ma: 50, load_ma: 950 };
  assert.equal(R.powerBudgetText(row), 'A on USB power · Board 50 mA + parts 950 mA = 1000 mA. Limit 1000 mA.');
  assert.equal(R.powerBudgetText({ ...row, source: 'battery', limit_ma: 650, board_ma: 50.01, load_ma: 600 }),
    'A on battery power · Board 50.01 mA + parts 600 mA = 650.01 mA. Limit 650 mA. Keep power off.');
  for (const patch of [{ board_ma: null }, { limit_ma: null }, { incomplete: true }]) {
    assert.equal(R.powerBudgetText({ ...row, ...patch }), 'A on USB power · Check the board draw, parts and total limit.');
  }
});

test('compare every output to the receiving board limit in both inventory views', () => {
  const b = board();
  const sensor = part('sensor', { out: { LOW: 2, EQUAL: 3.6, HIGH: 5, '<other>': 4 }, vin: [3, 5] });
  state.parts = [b, sensor, part('empty', {}, { electrical_facts: undefined })];
  for (const [self, other] of [[b, sensor], [sensor, b]]) {
    const out = R.computeRelations(self, self.id);
    assert.deepEqual(out.filter(r => r[1]), [
      ['danger', other, 'Do not connect pin HIGH directly. It can send 5 V. The board input allows at most 3.6 V.'],
      ['danger', other, 'Do not connect pin &lt;other&gt; directly. It can send 4 V. The board input allows at most 3.6 V.'],
    ]);
    assert.ok(!out.some(r => r[0] === 'ok'));
  }
  assert.deepEqual(R.computeRelations(part('n', { logic: 'none', vin: [1, 2] }), 'n'), []);
});

test('supply limits alone never claim direct wiring or a specific board output', () => {
  for (const io of [undefined, 3.6, 4, 5]) {
    const b = board('b', { io });
    const lcd = part('lcd', { vin: [3, 3.6] });
    const five = part('five', { vin: [4.5, 5.5] });
    state.parts = [b, lcd, five];
    assert.deepEqual(R.computeRelations(b, b.id), [['info', null,
      'Check the supply and signal voltages separately. Check each pin in the board data sheet before you wire it.']]);
    for (const x of [lcd, five]) {
      const [low, high] = x.electrical_facts.vin;
      assert.deepEqual(R.computeRelations(x, x.id), [['info', null,
        `This part needs ${low} to ${high} V for power. Check the signal pins separately before you connect them.`]]);
    }
  }
  const b = board('unknown', { io: undefined });
  const sensor = part('out', { out: { X: 5 } });
  state.parts = [b, sensor];
  assert.deepEqual(R.computeRelations(sensor, sensor.id), []);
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
  assert.ok(ok.some((r) => r[0] === 'info' && r[2].includes('0x68') && r[2].includes('Check the signal voltages')));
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
  // A board with source pages whose pin list is marked as not verified (pins from a picture) also gets the check.
  const pic = board('p', { unverified: ['pins'] });
  out = R.runProjectRules(setup([pic], [item('U1', pic, 'mcu')], [{ id: 'n', kind: 'sig', conns: [['U1', 'D1']] }]));
  assert.ok(out.find((x) => x.id === 'r-board-pins-unverified').b.startsWith('Pinbin needs a current source check for this pin list.'));
  const ok = board('k', {});
  out = R.runProjectRules(setup([ok], [item('U1', ok, 'mcu')], [{ id: 'n', kind: 'sig', conns: [['U1', 'D1']] }]));
  assert.ok(!has(out, 'r-board-pins-unverified'));
});

test('battery voltage against the board pin range from data', () => {
  const b = board('b', { power: { 'BAT+': [3.0, 4.2] } });
  const hi = part('hi', { kind: 'battery', hazards: ['lipo'], vout: 4.2, battery_min_v: 3, battery_max_v: 4.2, protected: true });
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
    conns.splice(1, 0, ['SW', '1'], ['SW', '2']);
  }
  return R.runProjectRules(setup(parts, items, [{ id: 'bat', kind: 'bat', chain: withSwitch, conns }]));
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
  const unknown = lipoProject({ protected: true, unverified: ['protected'] }, null);
  assert.ok(!has(unknown, 'r-lipo-pcm', 'ok'));
  assert.ok(has(unknown, 'r-unverified-data-BT', 'check'));
  assert.ok(has(lipoProject({ protected: true }, null), 'r-lipo-pcm', 'ok'));
  assert.ok(has(lipoProject({ protected: false }, null), 'r-lipo-pcm', 'danger'));
  assert.ok(has(lipoProject({ protected: false }, { protected: true, power_path: true }), 'r-lipo-pcm', 'ok'));
  assert.ok(has(lipoProject({}, { power_path: true }), 'r-lipo-pcm', 'check'));
});

test('USB and battery power path, with a series switch', () => {
  assert.ok(has(lipoProject({ protected: true }, { power_path: false }), 'r-lipo-path', 'danger'));
  assert.ok(has(lipoProject({ protected: true }, {}), 'r-lipo-path', 'check'));
  const ok = lipoProject({ protected: true }, { power_path: true }, true);
  assert.ok(ok.some((w) => w.id === 'r-lipo-path' && w.sev === 'ok' && w.b.includes('Switch is in series')));
  const noSw = lipoProject({ protected: true }, { power_path: true });
  assert.ok(noSw.some((w) => w.id === 'r-lipo-path' && w.b.includes('Check the power source')));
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
  assert.equal(R.nextStepOfProject(proj).t, 'Add the wiring');
  proj.readiness = { shortages: [{ name: 'LED', owned: 1, needed: 3 }] };
  assert.equal(R.nextStepOfProject(proj).s, 'LED · Need 3, have 1.');
  proj.readiness = { to_buy_count: 1 };
  assert.equal(R.nextStepOfProject(proj).t, 'Wait for the parts');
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

// ---------- Exact results, map highlights and limit values ----------
const pick = (out, id) => out.find((w) => w.id === id);

test('reserved stock ignores other parts and empty projects', () => {
  state.parts = [part('led', {}, { quantity: 2 })];
  state.projects = [{ id: 'a' }, { id: 'b', items: [{ part_id: 'other', quantity_needed: 3 }] }];
  assert.deepEqual(R.reservedStockOfPart('led'), { owned: 2, reserved: 0, free: 2, short: 0, projectCount: 0 });
  state.projects = undefined;
  assert.equal(R.reservedStockOfPart('led').reserved, 0);
  state.projects = [];
});

test('relations: no I2C line when there are no other I2C parts', () => {
  const a = part('a', { i2c: '0x3C' });
  state.parts = [a, part('b', { kind: 'led' })];
  assert.deepEqual(R.computeRelations(a, 'a'), []);
});

test('relation and care html per severity', () => {
  const h = (s) => R.relHtml([[s, null, 'T']]);
  assert.ok(h('pair').includes('class="sev ok" style="background:var(--spi)">↔</span>'));
  assert.ok(h('info').includes('class="sev info" style="background:var(--ink-3)">i</span>'));
  assert.ok(h('danger').includes('class="sev danger" style="">'));
  assert.ok(!h('danger').includes('>i</span>') && !h('danger').includes('↔'));
  assert.ok(R.careHtml([{ severity: 'info', text: 'x' }]).includes('<span class="sev info">i</span>'));
  assert.ok(!R.careHtml([{ severity: 'danger', text: 'x' }]).includes('>i</span>'));
});

test('board rules mark the board on the map; unknown parts count', () => {
  const b = board('b', { pins: undefined });
  const u1 = part('u1', { hazards: undefined });
  const u2 = part('u2', { hazards: undefined });
  const n = [{ id: 'n', kind: 'sig', conns: [['U1', 'D1'], ['A', '1']] }];
  let out = R.runProjectRules(setup([b, u1], [item('U1', b, 'mcu'), item('A', u1)], n));
  assert.deepEqual(pick(out, 'r-board-pins-missing').on, { nodes: ['U1'] });
  assert.deepEqual(pick(out, 'r-parts-unclassified').on, { nodes: ['A'] });
  assert.ok(pick(out, 'r-parts-unclassified').t.endsWith('of 1 part.'));
  assert.ok(pick(out, 'r-parts-unclassified').b.startsWith('u1.'));
  out = R.runProjectRules(setup([b, u1, u2], [item('U1', b, 'mcu'), item('A', u1), item('B', u2)], n));
  assert.ok(pick(out, 'r-parts-unclassified').t.endsWith('of 2 parts.'));
  assert.ok(pick(out, 'r-parts-unclassified').b.startsWith('u1, u2.'));
  const u = board('u', { sources: [] });
  out = R.runProjectRules(setup([u], [item('U1', u, 'mcu')], n));
  assert.deepEqual(pick(out, 'r-board-pins-unverified').on, { nodes: ['U1'] });
  // A board item that cannot be resolved gives no rules.
  assert.deepEqual(R.runProjectRules(setup([], [{ ref: 'U1', role: 'mcu', part_id: 'gone' }], n)).length, 2);
});

test('battery rule: exact limits and map highlight', () => {
  const b = board('b', { power: { 'BAT+': [3.0, 4.2] } });
  const run = (vout, nets, range = {}) => {
    const cell = part('c', { kind: 'battery', hazards: ['lipo'], protected: true, ...range, ...(vout === null ? {} : { vout }) });
    return R.runProjectRules(setup([b, cell], [item('U1', b, 'mcu'), item('BT', cell, 'power')], nets));
  };
  const batNet = [{ id: 'n', kind: 'bat', conns: [['BT', '+'], ['U1', 'BAT+']] }];
  const full = { battery_min_v: 3, battery_max_v: 4.2 };
  assert.deepEqual(pick(run(3.7, batNet, full), 'r-bat-n'), { src: 'rule', id: 'r-bat-n', sev: 'ok', on: { nets: ['n'] },
    t: 'The battery range fits BAT+.', b: 'Battery 3–4.2 V. Pin limits 3–4.2 V.' });
  for (const range of [{ battery_min_v: 2.75 }, { battery_max_v: 4.21 }]) {
    assert.deepEqual(pick(run(3.7, batNet, range), 'r-bat-n'), { src: 'rule', id: 'r-bat-n', sev: 'danger', on: { nets: ['n'] },
      t: 'The battery voltage is outside the limits for BAT+.', b: 'Keep power off. This pin needs 3 to 4.2 V.' });
  }
  for (const range of [{}, { battery_min_v: 3.3, battery_max_v: 3.3 }, { battery_min_v: 4, battery_max_v: 3 }]) {
    assert.deepEqual(pick(run(3.7, batNet, range), 'r-unverified-battery-n'), { src: 'rule', id: 'r-unverified-battery-n',
      sev: 'check', on: { nets: ['n'] }, t: 'Check the battery voltage and the board input limits.',
      b: 'Keep power off. Check the voltage at discharge cutoff and full charge. Check both pin limits.' });
  }
  assert.equal(pick(run(3.7, [{ ...batNet[0], conns: [...batNet[0].conns, ['BT', '2']] }], full), 'r-unverified-battery-n').sev, 'check');
  assert.equal(pick(run(2.9, batNet), 'r-bat-n').sev, 'danger');
  assert.equal(pick(run(null, batNet), 'r-unverified-battery-n').sev, 'check');
  assert.deepEqual(pick(run(4.3, batNet), 'r-bat-n').on, { nets: ['n'] });
  assert.equal(pick(run(null, batNet), 'r-bat-n'), undefined); // no voltage in the data: no claim
  assert.equal(pick(run(5, [{ id: 'n', kind: 'bat', conns: [['BT', '+']] }]), 'r-bat-n'), undefined);
  assert.equal(pick(run(5, [{ id: 'n', kind: 'sig', conns: [['BT', '+'], ['U1', 'BAT+']] }]), 'r-bat-n'), undefined);
  assert.equal(pick(run(5, [{ id: 'n', kind: 'bat', conns: [['BT', '+'], ['U1', 'VIN']] }]), 'r-bat-n'), undefined);
});

test('shared output totals suppress the single-branch pass for the correct board', () => {
  const b = board('b', { reg_ma: 700 });
  const d = part('d', { ma: 50, vin: [3.3, 3.3] });
  const p = setup([b, d], [item('U', b, 'mcu'), item('D', d)],
    [{ id: 'n', kind: 'v33', conns: [['U', '3V3'], ['D', 'V']] }], { power_budgets: [{ board: 'other' }] });
  assert.ok(has(R.runProjectRules(p), 'r-pwr-n', 'ok'));
  p.power_budgets.push({ board: 'U' });
  assert.ok(!has(R.runProjectRules(p), 'r-pwr-n'));
  delete b.electrical_facts.reg_ma;
  assert.ok(!has(R.runProjectRules(p), 'r-unverified-current-n'));
  Object.assign(b.electrical_facts, { usb_total_ma: 1000, battery_total_ma: 650, board_3v3_ma: 50,
    battery_min_v: 2.75, battery_max_v: 4.2 });
  for (const key of ['usb_total_ma', 'battery_total_ma', 'board_3v3_ma', 'battery_min_v', 'battery_max_v']) b.source_check.facts[key] = 'found';
  assert.ok(pick(R.runProjectRules(p), 'r-review-values-U').b.includes('battery cutoff 2.75 V, full battery 4.2 V, total limit on USB 1000 mA, total limit on battery 650 mA, board current at 3.3 V 50 mA'));
});

test('rail voltage: exact limits, hints and highlights', () => {
  const b = board();
  const run = (rail, vin, extraParts = []) => {
    const p = part('p', { vin });
    return R.runProjectRules(setup([b, p, ...extraParts.map((x) => x[0])], [item('U1', b, 'mcu'), item('P', p), ...extraParts.map((x) => item(x[1], x[0]))],
      [{ id: 'r', kind: 'v33', rail, conns: [['U1', '3V3'], ['P', 'VCC'], ...extraParts.map((x) => [x[1], 'VCC'])] }]));
  };
  assert.equal(pick(run(3.0, [3.0, 3.6]), 'r-rail-r').sev, 'ok');
  assert.equal(pick(run(3.6, [3.0, 3.6]), 'r-rail-r').sev, 'ok');
  assert.deepEqual(pick(run(3.6, [3.0, 3.6]), 'r-rail-r').on, { nets: ['r'] });
  assert.equal(pick(run(3.6, [3.0, 3.6]), 'r-rail-r').b, 'p: 3–3.6 V');
  const low = pick(run(2.9, [3.0, 3.6]), 'r-rail-r-P');
  assert.deepEqual(low.on, { nets: ['r'], nodes: ['P'] });
  assert.equal(low.b, 'Keep power off. Select a supply within the voltage range in the part data sheet.');
  assert.equal(pick(run(3.3, [3.7, 5.5]), 'r-rail-r-P').b, 'Keep power off. Select a supply within the voltage range in the part data sheet.');
  assert.equal(pick(run(3.3, [3.6, 5.5]), 'r-rail-r-P').b, 'Keep power off. Select a supply within the voltage range in the part data sheet.');
  assert.ok(pick(run(3.7, [3.0, 3.6]), 'r-rail-r-P'));
  const novin = part('nv', { kind: 'led' });
  const partial = run(3.3, [3.0, 3.6], [[novin, 'N']]);
  assert.equal(pick(partial, 'r-rail-r'), undefined);
  assert.deepEqual(pick(partial, 'r-unverified-voltage-r').on.nodes, ['N']);
});

test('rail current: counting, limits and highlights', () => {
  const run = (rail, loads, brdFacts = { reg_ma: 100 }) => {
    const b = board('brd', { ma: 80, ...brdFacts });
    const parts = loads.map(([id, ma]) => part(id, { vin: [3, 5.5], ...(ma === null ? {} : { ma }) }));
    const conns = [['U1', '3V3'], ...loads.map(([id]) => [id.toUpperCase(), 'VCC'])];
    return R.runProjectRules(setup([b, ...parts], [item('U1', b, 'mcu'), ...parts.map((p) => item(p.id.toUpperCase(), p))], [{ id: 'r', kind: 'v33', rail, conns }]));
  };
  assert.ok(!has(run(3.3, []), 'r-pwr-r'));
  const alone = board();
  const dangling = setup([alone], [item('U1', alone, 'mcu')],
    [{ id: 'r', kind: 'v33', conns: [['U1', '3V3'], ['missing', 'VCC']] }]);
  assert.ok(has(R.runProjectRules(dangling), 'r-unverified-current-r', 'check'));
  // An input current cannot stand in for the board draw on its 3.3 V output.
  assert.equal(pick(run(3.3, [['a', 50]]), 'r-pwr-r').t, 'The 3.3 V rail draws ~50 mA (under 100 mA limit).');
  assert.deepEqual(pick(run(3.3, [['a', 50]]), 'r-pwr-r').on, { nets: ['r'] });
  assert.equal(pick(run(3.3, [['a', 50]]), 'r-pwr-r').b, 'a ~50 mA.');
  assert.equal(pick(run(3.3, [['a', 100]]), 'r-pwr-r').sev, 'check'); // exactly at the limit: not above it
  assert.equal(pick(run(3.3, [['a', 100]]), 'r-pwr-r').t, 'The 3.3 V rail draws ~100 mA (100% of 100 mA limit).');
  assert.equal(pick(run(3.3, [['a', 80]]), 'r-pwr-r').sev, 'check'); // exactly 80%
  assert.equal(pick(run(3.3, [['a', 79]]), 'r-pwr-r').sev, 'ok');
  const fractional = pick(run(3.3, [['a', 60.01], ['b', 40]]), 'r-pwr-r');
  assert.equal(fractional.sev, 'danger');
  assert.equal(fractional.t, 'The 3.3 V rail draws ~100.01 mA, above XIAO’s 100 mA regulator limit.');
  assert.ok(fractional.b.startsWith('a ~60.01 mA · b ~40 mA.'));
  const over = pick(run(3.3, [['a', 60], ['b', 41]]), 'r-pwr-r');
  assert.equal(over.sev, 'danger');
  assert.equal(over.t, 'The 3.3 V rail draws ~101 mA, above XIAO’s 100 mA regulator limit.');
  assert.equal(over.b, 'a ~60 mA · b ~41 mA. Keep power off. Check the voltage and current limits before you choose a supply.');
  for (const ma of [0, null]) {
    assert.ok(has(run(3.3, [['a', 50], ['b', ma]]), 'r-unverified-current-r', 'check'));
  }
  assert.ok(!has(run(3.3, [['a', 50]]), 'r-unverified-current-r'));
  assert.ok(!has(run(3.7, [['a', 50]], { reg_ma: undefined }), 'r-unverified-current-r'));
  assert.deepEqual(pick(run(3.6, [['a', 50]], { reg_ma: undefined }), 'r-unverified-current-r'), {
    src: 'rule', id: 'r-unverified-current-r', sev: 'check', on: { nets: ['r'] },
    t: 'Check how much current the parts need.',
    b: 'Pinbin needs the current for each part and the supply limit. Check both in the data sheets.',
  });
  assert.deepEqual(over.on, { nets: ['r'], nodes: ['A', 'B'] });
  assert.equal(pick(run(3.3, [['a', 85]]), 'r-pwr-r').t, 'The 3.3 V rail draws ~85 mA (85% of 100 mA limit).');
  assert.deepEqual(pick(run(3.3, [['a', 85]]), 'r-pwr-r').on, { nets: ['r'], nodes: ['A'] });
  assert.equal(pick(run(3.3, [['a', 0], ['b', null]]), 'r-pwr-r'), undefined);
  assert.equal(pick(run(3.6, [['a', 120]]), 'r-pwr-r').sev, 'danger'); // 3.6 V still uses the 3.3 V regulator limit
  assert.equal(pick(run(3.7, [['a', 120]]), 'r-pwr-r'), undefined);
  assert.equal(pick(run(3.3, [['a', 120]], { reg_ma: undefined }), 'r-pwr-r'), undefined); // no limit in data: no claim
  assert.equal(pick(run(4.5, [['a', 501]]), 'r-pwr-r').sev, 'check');
  assert.deepEqual(pick(run(5.5, [['a', 501]]), 'r-pwr-r').on, { nets: ['r'], nodes: ['A'] });
  assert.equal(pick(run(5.6, [['a', 501]]), 'r-pwr-r'), undefined);
  assert.equal(pick(run(4.4, [['a', 501]]), 'r-pwr-r'), undefined);
  assert.equal(pick(run(5, [['a', 500]]), 'r-pwr-r'), undefined);
});

test('the same part twice on one rail counts once', () => {
  const b = board('b', { reg_ma: 100 });
  const a = part('a', { vin: [3, 5.5], ma: 60 });
  const out = R.runProjectRules(setup([b, a], [item('U1', b, 'mcu'), item('A', a)], [{ id: 'r', kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ['A', 'VCC'], ['A', 'VDD']] }]));
  assert.equal(pick(out, 'r-pwr-r').t, 'The 3.3 V rail draws ~60 mA (under 100 mA limit).');
});

test('signal level: exact limit, highlights, and nets it does not check', () => {
  const b = board();
  const run = (v, net) => {
    const s = part('s', { out: { ECHO: v } });
    return R.runProjectRules(setup([b, s], [item('U1', b, 'mcu'), item('S', s)], [net]));
  };
  const sig = { id: 'n', kind: 'sig', conns: [['U1', 'D2'], ['S', 'ECHO']] };
  assert.deepEqual(pick(run(3.7, sig), 'r-lvl-n-S').on, { nets: ['n'], nodes: ['S'] });
  assert.deepEqual(pick(run(3.6, sig), 'r-lvl-n-S'), { src: 'rule', id: 'r-lvl-n-S', sev: 'ok', on: { nets: ['n'] },
    t: 'ECHO reaches D2 at 3.6 V, within the limit in the part data.', b: 'XIAO pins take up to 3.6 V.' });
  assert.equal(pick(run(5, { ...sig, rail: 5 }), 'r-lvl-n-S'), undefined);
  assert.equal(pick(run(5, { ...sig, kind: 'bat' }), 'r-lvl-n-S'), undefined);
  assert.equal(pick(run(5, { id: 'n', kind: 'sig', conns: [['S', 'ECHO'], ['S', 'X']] }), 'r-lvl-n-S'), undefined);
  assert.equal(pick(run(5, { id: 'n', kind: 'sig', conns: [['U1', 'D2'], ['S', 'TRIG']] }), 'r-lvl-n-S'), undefined);
  const noIo = board('x', { io: undefined });
  const s = part('s', { out: { ECHO: 5 } });
  assert.equal(pick(R.runProjectRules(setup([noIo, s], [item('U1', noIo, 'mcu'), item('S', s)], [sig])), 'r-lvl-n-S'), undefined);
});

test('strapping and wake texts and highlights', () => {
  const b = board();
  const l = part('l', { kind: 'led' });
  const run = (brd, net) => R.runProjectRules(setup([brd, l], [item('U1', brd, 'mcu'), item('D1', l)], [net]));
  const one = pick(run(b, { id: 'n', kind: 'sig', conns: [['U1', 'D8'], ['D1', 'A']] }), 'r-strap-n');
  assert.equal(one.t, 'GPIO8 is a strapping pin.');
  assert.deepEqual(one.on, { nets: ['n'] });
  const two = pick(run(b, { id: 'n', kind: 'sig', conns: [['U1', 'D8/D9'], ['D1', 'A']] }), 'r-strap-n');
  assert.ok(two.t.endsWith('are strapping pins.'));
  // Older data: strapping and wake pins listed on the board facts only (lower case is accepted).
  const legacy = board('lg', { pins: undefined, strap: ['gpio4'], wake: ['gpio4'] });
  assert.ok(pick(run(legacy, { id: 'n', kind: 'sig', conns: [['U1', 'GPIO4'], ['D1', 'A']] }), 'r-strap-n'));
  const wakeOk = pick(run(legacy, { id: 'w', kind: 'sig', wake: true, conns: [['U1', 'GPIO4'], ['D1', 'A']] }), 'r-wake-w');
  assert.equal(wakeOk.sev, 'ok');
  assert.deepEqual(wakeOk.on, { nets: ['w'] });
  const no = pick(run(b, { id: 'w', kind: 'sig', wake: true, conns: [['U1', 'D4'], ['D1', 'A']] }), 'r-wake-w');
  assert.equal(no.t, 'D4 cannot wake the chip from deep sleep.');
  assert.deepEqual(no.on, { nets: ['w'] });
  const unknown = pick(run(board('np', { pins: undefined, wake: ['GPIO2'] }), { id: 'w', kind: 'sig', wake: true, conns: [['U1', 'D9'], ['D1', 'A']] }), 'r-wake-w');
  assert.deepEqual(unknown.on, { nets: ['w'] });
  assert.equal(pick(run(board('nw', { pins: undefined }), { id: 'w', kind: 'sig', wake: true, conns: [['U1', 'D9'], ['D1', 'A']] }), 'r-wake-w'), undefined);
});

test('I2C: one device, case of addresses, highlights', () => {
  const b = board();
  const o = (id, a, name = id) => part(id, { kind: 'display', i2c: a }, { name });
  const run = (parts, nets) => R.runProjectRules(setup([b, ...parts], [item('U1', b, 'mcu'), ...parts.map((p) => item(p.id.toUpperCase(), p))], nets));
  assert.equal(pick(run([o('a', '0x3C')], [{ id: 's', kind: 'i2c', conns: [['U1', 'D4'], ['A', 'SDA']] }]), 'r-i2c-s'), undefined);
  const clash = pick(run([o('a', '0x3C'), o('b', '0X3c')], [{ id: 's', kind: 'i2c', conns: [['U1', 'D4'], ['A', 'SDA'], ['B', 'SDA']] }]), 'r-i2c-s');
  assert.deepEqual(clash.on, { nets: ['s'] });
  assert.equal(clash.t, 'a and b both use I2C address 0X3c.');
  const ok = pick(run([o('a', '0x3C'), o('b', '0x3D'), part('c', { kind: 'module' })], [{ id: 's', kind: 'i2c', conns: [['U1', 'D4'], ['A', 'SDA'], ['B', 'SDA'], ['C', 'SDA']] }]), 'r-i2c-s');
  assert.deepEqual(ok.on, { nets: ['s'] });
  assert.equal(ok.b, 'a 0x3C, b 0x3D. They can share the two wires.');
  // SDA and SCL nets with the same devices in other letter case still report once.
  const both = run([o('a', '0x3C'), o('b', '0x3D')], [
    { id: 's', kind: 'i2c', conns: [['U1', 'D4'], ['A', 'SDA'], ['B', 'SDA']] },
    { id: 'c', kind: 'i2c', conns: [['U1', 'D5'], ['B', 'SCL'], ['A', 'SCL']] },
  ]);
  assert.equal(both.filter((w) => w.id.startsWith('r-i2c')).length, 1);
  // The board itself on the bus is not a device.
  const self = part('self', { i2c: '0x3C' });
  assert.equal(pick(R.runProjectRules(setup([board('bb', { i2c: '0x3C' }), o('a', '0x3C')], [item('U1', board('bb', { i2c: '0x3C' }), 'mcu'), item('A', o('a', '0x3C'))],
    [{ id: 's', kind: 'i2c', conns: [['U1', 'D4'], ['A', 'SDA']] }])), 'r-i2c-s'), undefined);
  void self;
});

test('Li-Po rules: exact limits and highlights', () => {
  const b = board();
  const run = (batF, chgF, nets = null) => {
    const cell = part('cell', { kind: 'battery', hazards: ['lipo'], ...batF }, { name: 'Cell' });
    const parts = [b, cell];
    const items = [item('U1', b, 'mcu'), item('BT', cell, 'power')];
    if (chgF) {
      const chg = part('chg', { kind: 'charger', hazards: ['charger'], ...chgF }, { name: 'Charger' });
      parts.push(chg);
      items.push(item('CH', chg, 'power'));
    }
    return R.runProjectRules(setup(parts, items, nets || [{ id: 'bn', kind: 'bat', conns: [['BT', '+'], ['CH', 'B+']] }]));
  };
  const at1c = pick(run({ mah: 500, protected: true }, { charge_ma: 500, power_path: true }), 'r-lipo-charge');
  assert.equal(at1c.sev, 'check'); // exactly 1C is not proven too high, but it is not called safe either
  assert.deepEqual(at1c.on, { nodes: ['BT', 'CH'], nets: ['bn'] });
  assert.equal(at1c.t, 'Check the maximum charge current of Cell.');
  const above = pick(run({ mah: 500, protected: true }, { charge_ma: 501, power_path: true }), 'r-lipo-charge');
  assert.equal(above.sev, 'danger');
  assert.equal(above.t, 'Check the maximum charge current of Cell.');
  assert.equal(above.b, 'Charger charges at 501 mA. The capacity of 500 mAh does not give the charge limit. Leave the battery disconnected until you find the maximum charge current in its data sheet.');
  assert.equal(pick(run({ mah: 0, protected: true }, { charge_ma: 100, power_path: true }), 'r-lipo-charge').t, 'Check the charge current of Charger for Cell.');
  assert.equal(pick(run({ mah: 500, max_charge_ma: 0, protected: true }, { charge_ma: 100, power_path: true }), 'r-lipo-charge').t, 'Check the maximum charge current of Cell.');
  assert.equal(pick(run({ mah: 500, protected: true }, { charge_ma: 0, power_path: true }), 'r-lipo-charge').t, 'Check the charge current of Charger for Cell.');
  const maxAt = pick(run({ max_charge_ma: 250, protected: true }, { charge_ma: 250, power_path: true }), 'r-lipo-charge');
  assert.equal(maxAt.t, 'Charge current 250 mA is at or below the 250 mA maximum in the battery data.');
  const maxOver = pick(run({ max_charge_ma: 250, protected: true }, { charge_ma: 251, power_path: true }), 'r-lipo-charge');
  assert.equal(maxOver.t, 'Charger charges at 251 mA, more than the 250 mA maximum of Cell.');
  assert.equal(maxOver.b, 'Use a charger or setting at 250 mA or less before you connect the battery.');
  // Without a battery wire, the highlight has only the parts.
  assert.deepEqual(pick(run({ protected: true }, { power_path: true }, [{ id: 'g', kind: 'gnd', conns: [['BT', '-'], ['CH', 'B-']] }]), 'r-lipo-charge').on, { nodes: ['BT', 'CH'] });
  assert.deepEqual(pick(run({ protected: true }, null, [{ id: 'g', kind: 'gnd', conns: [['BT', '-'], ['U1', 'GND']] }]), 'r-lipo-pcm').on, { nodes: ['BT'] });
  // A battery wire that does not touch the battery is not the battery wire.
  assert.deepEqual(pick(run({ protected: true }, { power_path: true }, [{ id: 'x', kind: 'bat', conns: [['CH', 'B+'], ['U1', 'BAT+']] }]), 'r-lipo-charge').on, { nodes: ['BT', 'CH'] });
  // Two cells: one unprotected cell is enough for the danger.
  const two = (() => {
    const c1 = part('c1', { kind: 'battery', hazards: ['lipo'] });
    const c2 = part('c2', { kind: 'battery', hazards: ['lipo'], protected: false });
    return R.runProjectRules(setup([b, c1, c2], [item('U1', b, 'mcu'), item('A', c1), item('B', c2)], [{ id: 'g', kind: 'gnd', conns: [['A', '-'], ['U1', 'GND']] }]));
  })();
  assert.deepEqual(pick(two, 'r-lipo-pcm-B'), {
    src: 'rule', id: 'r-lipo-pcm-B', sev: 'danger', on: { nodes: ['B'] },
    t: 'c2 has no built-in battery protection.',
    b: 'Keep this battery disconnected. Verify which circuit protects it.',
  });
  assert.equal(pick(two, 'r-lipo-pcm-A'), undefined);
  assert.deepEqual(pick(two, 'r-lipo-pair'), {
    src: 'rule', id: 'r-lipo-pair', sev: 'check', on: { nodes: ['A', 'B'] },
    t: 'Check each battery and its charger.',
    b: 'Pinbin cannot match several batteries or chargers. Check each charge limit and protection circuit separately.',
  });
  const prot = pick(run({}, { protected: true, power_path: true }), 'r-lipo-pcm');
  assert.deepEqual(prot.on, { nodes: ['CH'] });
  assert.equal(prot.t, 'The data says Charger has a battery protection circuit (PCM).');
});

test('series switch on the battery wire', () => {
  const b = board();
  const cell = part('cell', { kind: 'battery', hazards: ['lipo'], protected: true }, { name: 'Cell' });
  const chg = part('chg', { kind: 'charger', hazards: ['charger'], power_path: true }, { name: 'Charger' });
  const sw = part('sw', { kind: 'switch' }, { name: 'Slide' });
  const led = part('led', { kind: 'led' }, { name: 'Lamp' });
  const run = (conns) => pick(R.runProjectRules(setup([b, cell, chg, sw, led], [item('U1', b, 'mcu'), item('BT', cell, 'power'), item('CH', chg, 'power'), item('SW', sw), item('L', led)], [{ id: 'bn', kind: 'bat', conns }])), 'r-lipo-path').b;
  assert.ok(!run([['BT', '+'], ['L', 'A'], ['SW', '1'], ['CH', 'B+']]).includes('in series'));
  assert.equal(run([['BT', '+'], ['L', 'A'], ['CH', 'B+'], ['ZZ', '1']]), 'Check the power source and switch contacts before you connect power.');
});

test('warnings: assistant checks, filters, open checks and use map', () => {
  const b = board();
  const s = part('s', { kind: 'digital_sensor', out: { ECHO: 3.3 } });
  const proj = setup([b, s], [item('U1', b, 'mcu'), item('S', s), { ref: 'X' }], [{ id: 'n', kind: 'sig', conns: [['U1', 'D2'], ['S', 'ECHO']] }]);
  proj.checks = [
    { id: 'c1', title: 'T', body: 'B' },
    { id: 'c2', title: 'T', body: 'B', severity: 'danger', node_refs: ['S'], net_ids: ['n'], is_done: true },
    { id: 'c3', title: 'T', body: 'B', severity: 'ok' },
  ];
  const ws = R.warningsOfProject(proj);
  assert.deepEqual(pick(ws, 'c1'), { id: 'c1', src: 'assistant', sev: 'check', t: 'T', b: 'B', on: { nodes: [], nets: [] }, is_done: false });
  assert.deepEqual(pick(ws, 'c2').on, { nodes: ['S'], nets: ['n'] });
  assert.ok(pick(ws, 'c3') && pick(ws, 'r-lvl-n-S'));
  state.config.ui_settings.show_ok_checks = false;
  const hidden = R.warningsOfProject(proj);
  assert.ok(!pick(hidden, 'c3') && !pick(hidden, 'r-lvl-n-S') && pick(hidden, 'c1') && pick(hidden, 'c2'));
  state.config.ui_settings.show_ok_checks = true;
  assert.deepEqual(R.openChecksOfProject(proj).map((w) => w.id), ['r-parts-unclassified', 'c1']); // item X has no part data
  const use = R.projectUseMap(proj);
  assert.deepEqual(Object.keys(use).sort(), ['p:brd', 'p:s']);
  assert.deepEqual(use['p:s'], { role: 'part', warn: [] }); // done and ok items do not count
  proj.checks[1].is_done = false;
  assert.deepEqual(R.projectUseMap(proj)['p:s'].warn.map((w) => w.id), ['c2']);
  proj.items.push({ ref: 'Z', shopping_item_id: 'zz', role: 'odd' });
  const z = R.projectUseMap(proj)['i:zz'];
  assert.equal(z.role, 'part');
  assert.deepEqual(z.warn.map((w) => w.id), ['r-parts-unclassified']); // Z has no part data
});

test('next step: rule dangers first, plural texts, totals', () => {
  const b = board();
  const s = part('s', { kind: 'digital_sensor', out: { ECHO: 5, ECHO2: 5 } });
  const proj = setup([b, s], [item('U1', b, 'mcu'), item('S', s)], [
    { id: 'n', kind: 'sig', conns: [['U1', 'D2'], ['S', 'ECHO']] },
    { id: 'm', kind: 'sig', conns: [['U1', 'D3'], ['S', 'ECHO2']] },
  ]);
  proj.checks = [{ id: 'c', title: 't', body: 'b', severity: 'danger' }];
  assert.deepEqual(R.nextStepOfProject(proj), { t: 'Fix 2 wiring problems', s: 'Found by the built-in checks.', act: 'warn:r-lvl-n-S' });
  proj.nets.pop();
  assert.equal(R.nextStepOfProject(proj).t, 'Fix 1 wiring problem');
  proj.nets = [];
  proj.items = [{ ref: 'A', item_type: 'shopping', price: '2.50 TL', retailer: 'shop', buy_quantity: 4, quantity_needed: 1 }];
  const one = R.nextStepOfProject(proj);
  assert.equal(one.t, 'Order 1 part');
  assert.ok(one.s.startsWith('1 store · ') && one.s.includes('10'));
  proj.items = [{ ref: 'A', item_type: 'shopping', retailer: 'shop' }, { ref: 'B', item_type: 'owned' }];
  assert.equal(R.nextStepOfProject(proj).s, '1 store');
  proj.items = [];
  assert.deepEqual(R.nextStepOfProject(proj), { t: 'Go through 1 check', s: 'Keep power off while you check.', act: 'warn:c' });
  proj.checks.push({ id: 'd', title: 't', body: 'b' });
  assert.equal(R.nextStepOfProject(proj).t, 'Go through 2 checks');
});

test('gaps found by the mutation test', () => {
  const b = board('brd', { vin: [4.5, 5.5] });
  const p = part('p', { vin: [3, 3.6], i2c: '0x3C' });
  const q = part('q', { vin: [3, 3.6], i2c: '0x3D' });
  // The board's own supply range is not checked against its own 3.3 V output rail.
  let out = R.runProjectRules(setup([b, p], [item('U1', b, 'mcu'), item('P', p)], [{ id: 'r', kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ['P', 'VCC']] }]));
  assert.equal(pick(out, 'r-rail-r-U1'), undefined);
  assert.equal(pick(out, 'r-rail-r').sev, 'ok');
  // I2C address rules run only on wires whose data says kind 'i2c'.
  out = R.runProjectRules(setup([b, p, q], [item('U1', b, 'mcu'), item('P', p), item('Q', q)], [{ id: 's', kind: 'sig', conns: [['U1', 'D4'], ['P', 'SDA'], ['Q', 'SDA']] }]));
  assert.equal(pick(out, 'r-i2c-s'), undefined);
  // A rule 'check' is not a wiring problem to fix.
  const brd = board();
  const l = part('l', { kind: 'led' });
  const proj = setup([brd, l], [item('U1', brd, 'mcu'), item('D1', l)], [{ id: 'n', kind: 'sig', conns: [['U1', 'D8'], ['D1', 'A']] }]);
  assert.deepEqual(R.nextStepOfProject(proj), { t: 'Go through 1 check', s: 'Keep power off while you check.', act: 'warn:r-strap-n' });
  // Charge-current texts exactly at the limits.
  const cell = (f) => part('cell', { kind: 'battery', hazards: ['lipo'], protected: true, ...f }, { name: 'Cell' });
  const chg = part('chg', { kind: 'charger', hazards: ['charger'], power_path: true, charge_ma: 250 }, { name: 'Charger' });
  const run = (f) => pick(R.runProjectRules(setup([brd, cell(f), chg], [item('U1', brd, 'mcu'), item('BT', cell(f), 'power'), item('CH', chg, 'power')], [{ id: 'bn', kind: 'bat', conns: [['BT', '+'], ['CH', 'B+']] }])), 'r-lipo-charge');
  assert.equal(run({ max_charge_ma: 250 }).b, 'The battery data gives 250 mA as its maximum charge current. Charger charges at 250 mA.');
  assert.ok(run({ mah: 250 }).b.startsWith('Charger charges at 250 mA. The capacity of 250 mAh does not give the charge limit.'));
});

test('a glossary word stays on one line with the mark after it', () => {
  const keep = state.glossary;
  state.glossary = [{ id: 'short-circuit', term: 'Short Circuit', keywords: 'short circuit' }];
  const out = linkGlossaryTerms('A beep means a short circuit: remove it.');
  assert.ok(out.includes('<span class="nowrap"><button class="term" type="button" data-term="short-circuit">short circuit</button>:</span> remove'));
  assert.ok(!linkGlossaryTerms('A short circuit is bad').includes('nowrap'));
  state.glossary = keep;
});

test('a wire to a pin that is not in the part pin list is a danger', () => {
  // DS1302 clock module pins: VCC, GND, CLK, DAT, RST (no I2C pins).
  const b = board();
  const rtc = part('rtc', { kind: 'rtc', pins: ['VCC', 'GND', 'CLK', 'DAT', 'RST'].map((label) => ({ label, kind: 'io' })) }, { name: 'Clock' });
  const nets = [
    { id: 'sda', name: 'I2C data', kind: 'i2c', conns: [['U1', 'D4'], ['C1', 'SDA']] },
    { id: 'clk', name: 'Clock line', kind: 'sig', conns: [['U1', 'D1'], ['C1', 'clk']] },
    { id: 'e', name: 'Empty', kind: 'sig', conns: [['U1', 'D2'], ['C1', '']] },
  ];
  const out = R.runProjectRules(setup([b, rtc], [item('U1', b, 'mcu'), item('C1', rtc)], nets));
  const w = out.filter((x) => x.id.startsWith('r-pin-missing'));
  assert.deepEqual(w.map((x) => [x.id, x.sev, x.t, x.on]), [
    ['r-pin-missing-sda-C1-SDA', 'danger', 'Clock has no pin SDA.', { nets: ['sda'], nodes: ['C1'] }],
  ]);
  assert.equal(w[0].b, 'The wire "I2C data" goes to pin SDA, but the pin list of this part has only VCC, GND, CLK, DAT, RST. Do not connect this wire. Ask your assistant to correct the wiring or the pin list.');
  // A part without a pin list is not checked; the board is not checked by this rule.
  const r = part('r', { kind: 'resistor' });
  const out2 = R.runProjectRules(setup([b, r], [item('U1', b, 'mcu'), item('R1', r)], [{ id: 'x', conns: [['U1', 'NOPE'], ['R1', 'X']] }]));
  assert.ok(!out2.some((x) => x.id.startsWith('r-pin-missing')));
  // Unknown refs are skipped.
  const out3 = R.runProjectRules(setup([b], [item('U1', b, 'mcu')], [{ id: 'y', conns: [['U1', 'D1'], ['Q9', 'A']] }]));
  assert.ok(!out3.some((x) => x.id.startsWith('r-pin-missing')));
  // Another name of the pin in its data counts.
  const alias = part('al', { kind: 'module', pins: [{ label: 'DAT', kind: 'io', also: ['IO'] }] });
  const out4 = R.runProjectRules(setup([b, alias], [item('U1', b, 'mcu'), item('M1', alias)], [{ id: 'z', conns: [['U1', 'D1'], ['M1', 'io']] }]));
  assert.ok(!out4.some((x) => x.id.startsWith('r-pin-missing')));
});

test('server faults remain visible without a controller and suppress contradictory passes', () => {
  const fault = { code: 'short', severity: 'danger', title: 'Power meets ground', body: 'Keep power off.', net_ids: ['s'], node_refs: ['M'] };
  const b = board();
  const m = part('m', { kind: 'module', vin: [3, 5] });
  const p = setup([b, m], [item('U1', b, 'mcu'), item('M', m)], [{ id: 's', kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ['M', 'GND']] }], { circuit_findings: [fault] });
  assert.deepEqual(pick(R.runProjectRules(p), 'r-circuit-short-0'), {
    src: 'rule', id: 'r-circuit-short-0', sev: 'danger', on: { nodes: ['M'], nets: ['s'] },
    t: 'Power meets ground', b: 'Keep power off.',
  });
  assert.ok(!R.runProjectRules(p).some(x => x.sev === 'ok'));
  p.items.shift();
  assert.deepEqual(ids(R.runProjectRules(p)), ['r-circuit-short-0:danger']);
});

test('typed supplies carry voltage and a pending circuit check suppresses only the affected passes', () => {
  // UNO R3, Tech Specs https://store.arduino.cc/products/arduino-uno-rev3
  // Adafruit OLED, Vin version https://learn.adafruit.com/monochrome-oled-breakouts/power-requirements
  // Bare ADXL335 Rev B p. 5 https://www.analog.com/media/en/technical-documentation/data-sheets/adxl335.pdf
  const b = part('uno', { kind: 'mcu', reg_ma: 50, pins: [
    { label: '+3V3', kind: 'v33' }, { label: '+5V', kind: 'pwr' },
  ] }, { source_check: { read: true, facts: { pins: 'found' } } });
  const a = part('motion', { kind: 'analog_sensor', vin: [1.8, 3.6], ma: 0.35 });
  const d = part('display', { kind: 'display', vin: [3, 5], ma: 20 });
  const p = setup([b, a, d], [item('U', b, 'mcu'), item('A', a), item('D', d)], [
    { id: 'sensor', kind: 'v5', conns: [['U', '+5V'], ['A', 'VS']] },
    { id: 'screen', kind: 'v33', rail: null, conns: [['U', '+3V3'], ['D', 'VIN']] },
  ]);
  let out = R.runProjectRules(p);
  assert.ok(has(out, 'r-rail-sensor-A', 'danger'));
  assert.ok(has(out, 'r-rail-screen', 'ok'));
  assert.ok(has(out, 'r-pwr-screen', 'ok'));
  p.items[2].quantity_needed = 3;
  assert.ok(has(R.runProjectRules(p), 'r-pwr-screen', 'danger'));
  p.items[2].quantity_needed = 1;
  p.circuit_findings = [{ code: 'return', severity: 'check', net_ids: ['screen'], node_refs: ['D'],
    title: 'Check the ground wire for D.', body: 'Keep power off.' }];
  out = R.runProjectRules(p);
  assert.ok(has(out, 'r-circuit-return-0', 'check'));
  assert.ok(!has(out, 'r-pwr-screen') && !has(out, 'r-rail-screen'));
  p.circuit_findings[0].severity = 'ok';
  assert.ok(has(R.runProjectRules(p), 'r-rail-screen', 'ok'));
  p.circuit_findings[0].severity = 'check';
  p.circuit_findings[0].net_ids = ['sensor'];
  assert.ok(has(R.runProjectRules(p), 'r-rail-screen', 'ok'));
  p.circuit_findings = [];
  p.nets[1].kind = 'sig';
  assert.ok(!has(R.runProjectRules(p), 'r-rail-screen'));
});

test('review only current claims on wired parts', () => {
  const x = part('X', { kind: 'module', ma: 5, unverified: ['ma'] },
    { source_check: { read: true, facts: { ma: 'found', vin: 'found' } } });
  const p = setup([x], [item('X', x)], [{ id: 's', kind: 'sig', conns: [['X', 'A'], ['U', 'pin']] }]);
  assert.ok(!has(R.runProjectRules(p), 'r-review-values-X'));
  delete x.source_check.facts;
  delete x.electrical_facts.unverified;
  assert.ok(!has(R.runProjectRules(p), 'r-review-values-X'));
  p.circuit_findings = [{ code: 'note', severity: 'ok', node_refs: ['X', 'U'], net_ids: [], title: 'OK', body: 'OK' }];
  assert.ok(has(R.runProjectRules(p), 'r-circuit-note-0', 'ok'));
  x.source_check.facts = { ma: 'found' };
  assert.ok(!has(R.runProjectRules(p), 'r-circuit-note-0', 'ok'));
  delete x.source_check.facts;
  x.source_check.review = { power_path: 'quoted', charge_ma: 'quoted', max_charge_ma: 'quoted' };
  const failed = R.runProjectRules(p).find(w => w.id === 'r-unverified-data-X');
  assert.ok(failed.b.includes('automatic power switching, charge current, maximum charge current'));
  x.electrical_facts.power_path = true;
  x.electrical_facts.evidence = { power_path: { value: true, quote: 'Power path.' } };
  x.source_check.review = { power_path: 'quoted' };
  assert.ok(!has(R.runProjectRules(p), 'r-circuit-note-0', 'ok'));
  p.nets[0].conns[0][0] = 'Y';
  assert.ok(!has(R.runProjectRules(p), 'r-review-X-power_path'));
});

test('a matched quote stays a manual check and suppresses a green result', () => {
  const b = board('b', { reg_ma: 100 });
  const a = part('a', { kind: 'display', ma: 5, vin: [3, 4] });
  const p = setup([b, a], [item('U', b, 'mcu'), item('A', a)],
    [{ id: 'n', rail: 3.3, kind: 'v33', conns: [['U', '3V3'], ['A', 'VCC']] }]);
  b.source_check.review = { reg_ma: 'quoted' };
  const entry = { quote: 'Regulator: 100 mA <test>', value: 100 };
  b.electrical_facts.evidence = { reg_ma: entry };
  const out = R.runProjectRules(p);
  assert.ok(!out.some(w => w.sev === 'ok'));
  const check = out.find(w => w.id === 'r-review-U-reg_ma');
  assert.equal(check.sev, 'check');
  assert.deepEqual(check.on, { nodes: ['U'], nets: ['n'] });
  assert.equal(check.t, 'Check regulator current limit for XIAO. The part data says 100 mA.');
  assert.ok(check.b.includes('Regulator: 100 mA &lt;test&gt;'));
  for (const status of ['missing', 'unverified', 'mismatch']) {
    b.source_check.review.reg_ma = status;
    const result = R.runProjectRules(p);
    assert.ok(has(result, 'r-unverified-data-U', 'check'));
    assert.ok(!has(result, 'r-review-U-reg_ma'));
    assert.ok(!has(result, 'r-pwr-n', 'ok'));
  }
  b.source_check.review.reg_ma = 'quoted';
  for (const invalid of [{ ...entry, value: 90 }, null]) {
    b.electrical_facts.evidence.reg_ma = invalid;
    assert.ok(has(R.runProjectRules(p), 'r-unverified-data-U', 'check'));
  }
  b.electrical_facts.evidence.reg_ma = entry;
  b.source_check.stale = true;
  assert.ok(!has(R.runProjectRules(p), 'r-review-U-reg_ma'));
});

test('unknown load current and stale evidence cannot produce a pass', () => {
  const b = board('b', { reg_ma: 100 });
  const a = part('a', { kind: 'display', ma: 5, vin: [3, 4] });
  const d = part('d', { kind: 'display', vin: [3, 4] });
  const p = setup([b, a, d], [item('U', b, 'mcu'), item('A', a), item('D', d)],
    [{ id: 'n', rail: 3.3, kind: 'v33', conns: [['U', '3V3'], ['A', 'VCC'], ['D', 'VCC']] }]);
  assert.ok(!has(R.runProjectRules(p), 'r-pwr-n', 'ok'));
  assert.ok(has(R.runProjectRules(p), 'r-unverified-current-n', 'check'));
  d.electrical_facts.ma = 5;
  assert.ok(has(R.runProjectRules(p), 'r-pwr-n', 'ok'));
  for (const check of [null, { read: true, stale: true }, { read: false }, { read: true, facts: { ma: 'not_found' } }]) {
    d.source_check = check;
    const out = R.runProjectRules(p);
    assert.ok(has(out, 'r-unverified-data-D', 'check'));
    assert.ok(!out.some(x => x.sev === 'ok'));
  }
  d.source_check = { read: true, facts: { ma: 'found', vin: 'found', io: 'found', vout: 'found', mah: 'found' } };
  Object.assign(d.electrical_facts, { io: 2, vout: 1, mah: 123 });
  const result = R.runProjectRules(p);
  assert.ok(!has(result, 'r-pwr-n', 'ok'));
  const check = result.find(w => w.id === 'r-review-values-D');
  assert.equal(check.sev, 'check');
  assert.deepEqual(check.on, { nodes: ['D'], nets: ['n'] });
  assert.equal(check.t, 'Check the values for d against the maker’s data sheet.');
  assert.equal(check.b, 'Part data: supply range 3–4 V, output voltage 1 V, pin limit 2 V, current draw 5 mA, capacity 123 mAh. Pinbin found the numbers only. Check what each number means for this model. If you are unsure, keep power off.');
  d.electrical_facts.unverified = ['ma'];
  d.electrical_facts.ma = 200;
  assert.ok(has(R.runProjectRules(p), 'r-pwr-n', 'danger'));
});

test('unverified facts highlight only the affected wires and parts', () => {
  const x = part('X', { kind: 'led', unverified: ['pins'] }, { source_check: null });
  const y = part('Y', { kind: 'led' }, { source_check: null });
  const p = setup([x, y], [item('X', x), item('Y', y)], [
    { id: 'x', kind: 'sig', conns: [['X', 'A'], ['U', 'pin']] },
    { id: 'z', kind: 'sig', conns: [['Z', 'A'], ['Z', 'B']] },
    { id: 'empty', kind: 'sig' },
  ]);
  assert.deepEqual(R.runProjectRules(p), [{
    src: 'rule', id: 'r-unverified-data-X', sev: 'check', on: { nodes: ['X'], nets: ['x'] },
    t: 'Check the part data for X.',
    b: 'Pinbin cannot confirm these facts: pins, source. Compare the exact part with its data sheet before you connect power.',
  }]);
});

test('one battery and two chargers require a separate review', () => {
  const a = part('A', { kind: 'battery', hazards: ['lipo'] });
  const b = part('B', { kind: 'charger', hazards: ['charger'] });
  const c = part('C', { kind: 'charger', hazards: ['charger'] });
  const out = R.runProjectRules(setup([a, b, c], [item('A', a), item('B', b), item('C', c)],
    [{ id: 'n', kind: 'bat', conns: [['A', '+'], ['B', '+']] }]));
  assert.deepEqual(pick(out, 'r-lipo-pair').on, { nodes: ['A', 'B', 'C'] });
  assert.deepEqual(ids(out), ['r-lipo-pair:check']);
  assert.equal(pick(lipoProject({}, {}), 'r-lipo-charge').b, "Pinbin does not have the charge current or the battery's maximum in the data. Find both in the datasheets, and ask your assistant to add them.");
});

if (failures) {
  console.error(`✗ ${failures} rules test(s) failed`);
  process.exit(1);
}
console.log('✓ rules tests passed');
