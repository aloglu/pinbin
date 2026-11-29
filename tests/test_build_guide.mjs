// Unit tests for the safe build guide (app/static/js/build-guide.js): the build order, each wire tip and each
// pre-power reminder. The build order is a project rule (AGENTS.md): ground first, then signals, then power
// rails, and battery or charger wires LAST.
import assert from 'node:assert/strict';

globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };

const { state } = await import('../app/static/js/state.js');
const G = await import('../app/static/js/build-guide.js');

state.config = { ui_settings: { inline_tooltips: false, show_ok_checks: true, strap_pin_checks: true }, glossary_concepts: {} };
state.glossary = [];
state.shopping = [];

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

function part(id, facts = {}, extra = {}) {
  return { id, name: id, category: 'Modules', quantity: 1, electrical_facts: { hazards: [], ...facts }, ...extra };
}
function proj(parts, items, nets = [], extra = {}) {
  state.parts = parts;
  const p = { id: 'p', name: 'P', items, nets, checks: [], ...extra };
  state.projects = [p];
  return p;
}
const it = (ref, p, role = 'periph') => ({ ref, part_id: p.id, role, name: p.name });
const tipText = (d) => d.tips.map((t) => `${t.sev}:${t.text}`).join('\n');

console.log('build-guide.js');

const mcu = part('mcu', { kind: 'mcu' }, { category: 'Microcontrollers', name: 'Board' });
const led = part('led', { kind: 'led' }, { name: 'LED' });
const bat = part('bat', { kind: 'battery', hazards: ['lipo'] }, { name: 'Cell' });
const chg = part('chg', {
  kind: 'charger',
  hazards: ['charger'],
  pins: [
    { label: 'B-', kind: 'gnd', role: 'battery_neg' },
    { label: 'OUT-', kind: 'gnd', role: 'load_neg' },
  ],
}, { name: 'Charger' });

test('build order: ground, signals, rails, power LAST (original order inside a phase)', () => {
  const p = proj([mcu, led, bat], [it('U1', mcu, 'mcu'), it('D1', led), it('BT', bat, 'power')], [
    { id: 'bat', kind: 'bat', conns: [['BT', '+'], ['U1', 'BAT+']] },
    { id: 'r5', kind: 'v5', conns: [['U1', '5V'], ['D1', 'A']] },
    { id: 's2', kind: 'sig', conns: [['U1', 'D2'], ['D1', 'A']] },
    { id: 'g', kind: 'gnd', conns: [['U1', 'GND'], ['D1', 'K']] },
    { id: 'rail', kind: 'sig', rail: 3.3, conns: [['U1', '3V3'], ['D1', 'A']] },
    { id: 'lipoSig', kind: 'sig', conns: [['BT', 'NTC'], ['U1', 'D3']] },
    { id: 's1', kind: 'i2c', conns: [['U1', 'D4'], ['D1', 'A']] },
  ]);
  assert.deepEqual(G.orderedBuildNets(p).map((n) => n.id), ['g', 's2', 's1', 'r5', 'rail', 'bat', 'lipoSig']);
  assert.equal(G.netBuildPhase({ kind: 'gnd', rail: 5 }, p), 'ground');
  assert.deepEqual(G.orderedBuildNets(null), []);
});

test('net labels', () => {
  assert.equal(G.kindLabelOfNet({ kind: 'gnd', rail: 5 }), 'GND');
  assert.equal(G.kindLabelOfNet({ kind: 'v5', rail: 5 }), '5 V');
  assert.equal(G.kindLabelOfNet({ kind: 'i2c' }), 'I2C');
  assert.equal(G.kindLabelOfNet({ kind: 'odd' }), 'Signal');
  assert.equal(G.kindLabelOfNet(null), 'Signal');
});

test('wire step text for each phase', () => {
  const p = proj([mcu, led, bat], [it('U1', mcu, 'mcu'), it('D1', led), it('BT', bat, 'power')]);
  assert.ok(G.describeWireStep(p, { kind: 'gnd', conns: [] }).action.includes('ground (GND) pins while power is OFF'));
  assert.equal(G.describeWireStep(p, { kind: 'gnd', autoAction: 'Custom.', conns: [] }).action, 'Custom.');
  const rail = G.describeWireStep(p, { kind: 'v33', rail: 3.3, conns: [['U1', '3V3'], ['D1', 'A']] });
  assert.ok(rail.action.includes('3.3 V power wire while USB and battery power are still OFF'));
  assert.ok(tipText(rail).includes('Never touch a power rail wire to a GND pin'));
  assert.ok(G.describeWireStep(p, { kind: 'v5', conns: [] }).action.includes('5 V power wire'));
  assert.ok(G.describeWireStep(p, { kind: 'bat', conns: [['BT', '+']] }).action.includes('BEFORE connecting this power or battery wire'));
  assert.ok(G.describeWireStep(p, { kind: 'sig', conns: [] }).action.includes('while USB and battery power are OFF'));
});

test('suggested ground, notes and missing parts', () => {
  const p = proj([mcu], [it('U1', mcu, 'mcu')]);
  const d = G.describeWireStep(p, { kind: 'gnd', suggested: true, autoNote: 'Careful.', autoWarn: true, conns: [['U1', 'GND'], ['n7', 'GND']] });
  const t = tipText(d);
  assert.ok(t.includes('check:Auto-suggested ground wire'));
  assert.ok(t.includes('danger:Careful.'));
  assert.ok(t.includes('danger:Part ID n7 is not in your project parts list'));
  assert.ok(tipText(G.describeWireStep(p, { kind: 'gnd', autoNote: 'Note.', conns: [] })).includes('info:Note.'));
});

test('battery negative pin role (charger B- must stay apart from common GND)', () => {
  const p = proj([chg, bat], [it('CH', chg, 'power'), it('BT', bat, 'power')]);
  const d = G.describeWireStep(p, { kind: 'gnd', conns: [['BT', '-'], ['CH', 'B-']] });
  assert.ok(tipText(d).includes('danger:Connect the battery negative ONLY to B- on Charger'));
  const noTip = G.describeWireStep(p, { kind: 'gnd', autoWarn: true, conns: [['BT', '-'], ['CH', 'B-']] });
  assert.ok(!tipText(noTip).includes('battery negative ONLY'));
});

test('bus tips and serial direction from pin roles', () => {
  const tx = (id) => part(id, { kind: 'module', pins: [{ label: 'TX', kind: 'io', role: 'uart_tx' }, { label: 'RX', kind: 'io', role: 'uart_rx' }] });
  const a = tx('a');
  const b = tx('b');
  const p = proj([a, b], [it('A', a), it('B', b)]);
  assert.ok(tipText(G.describeWireStep(p, { kind: 'i2c', conns: [] })).includes('SDA to SDA and SCL to SCL'));
  assert.ok(tipText(G.describeWireStep(p, { kind: 'spi', conns: [] })).includes('SPI clock'));
  assert.ok(tipText(G.describeWireStep(p, { kind: 'sig', conns: [['A', 'TX'], ['B', 'TX']] })).includes('two sending (TX) pins'));
  assert.ok(tipText(G.describeWireStep(p, { kind: 'sig', conns: [['A', 'RX'], ['B', 'RX']] })).includes('two receiving (RX) pins'));
  assert.ok(tipText(G.describeWireStep(p, { kind: 'sig', conns: [['A', 'TX'], ['B', 'RX']] })).includes('as the part data says it should'));
});

test('part tips: button, LED direction, backlight, inductive loads', () => {
  const btn = part('btn', { kind: 'button' });
  const dio = part('dio', { kind: 'diode' });
  const disp = part('disp', { kind: 'display', pins: [{ label: 'BL', kind: 'io', role: 'backlight' }] });
  const relay = part('rly', { kind: 'relay', hazards: ['inductive'] });
  const p = proj([mcu, btn, led, dio, disp, relay], [it('U1', mcu, 'mcu'), it('B', btn), it('D1', led), it('D2', dio), it('L', disp), it('K', relay)]);
  const sig = (ref, pin = '1') => tipText(G.describeWireStep(p, { kind: 'sig', conns: [['U1', 'D2'], [ref, pin]] }));
  assert.ok(sig('B').includes('diagonally opposite'));
  assert.ok(sig('D1').includes('longer leg is usually + (anode)'));
  assert.ok(sig('D2').includes('printed band marks the - (cathode)'));
  assert.ok(sig('L', 'BL').includes('display backlight'));
  assert.ok(sig('K').includes('Do not drive motors, relays, or solenoids directly'));
  // The LED direction tip is not repeated on the ground wire.
  assert.ok(!tipText(G.describeWireStep(p, { kind: 'gnd', conns: [['D1', 'K']] })).includes('longer leg'));
});

test('pre-power reminders follow the hazards in the part data', () => {
  const titles = (parts, items, tags = []) => G.buildOutOfScopeReminders(proj(parts, items, [], { tags })).map((r) => r.title);
  const base = titles([led], [it('D1', led)]);
  assert.ok(base.includes('Check for short circuits before turning power on'));
  assert.ok(base.includes('Protect boards from static electricity'));
  assert.ok(!base.some((t) => t.includes('Li-Po')));

  const bb = part('bb', { kind: 'breadboard' });
  assert.ok(titles([bb], [it('BB', bb)]).includes('Breadboard layout check'));
  const lipo = titles([bat], [it('BT', bat)]);
  assert.ok(lipo.includes('Protect the soft battery pouch'));
  assert.ok(lipo.includes('If a Li-Po battery swells, gets hot or smells, stop'));
  assert.ok(titles([chg], [it('CH', chg)]).includes('Protect the soft battery pouch'));
  const coin = part('coin', { kind: 'battery', hazards: ['coin_cell'] });
  assert.ok(titles([coin], [it('C', coin)]).includes('Never charge a non-rechargeable coin cell'));
  const rtc = part('rtc', { kind: 'rtc', hazards: ['coin_charger'] });
  assert.ok(titles([rtc], [it('R', rtc)]).includes('Never charge a non-rechargeable coin cell'));
  for (const [hz, title] of [['mains', 'Do not work on wall (mains) power'], ['heat', 'A part can get hot'], ['high_current', 'A part uses high current']]) {
    const x = part(hz, { kind: 'module', hazards: [hz] });
    assert.ok(titles([x], [it('X', x)]).includes(title), hz);
  }
  const unknown = part('u', {}, { name: 'Mystery' });
  delete unknown.electrical_facts.hazards;
  const u = G.buildOutOfScopeReminders(proj([unknown], [it('U', unknown)]));
  assert.ok(u.some((r) => r.title.startsWith('Pinbin does not know the type') && r.body.startsWith('Mystery')));
  const relay = part('rly', { kind: 'relay', hazards: ['inductive'] });
  assert.ok(titles([relay], [it('K', relay)]).includes('Protect against motor or relay spikes'));
  assert.ok(titles([led], [it('D1', led)], ['Wearable']).includes('Wearable and enclosure safety'));
});

test('map shows saved ground wires, or suggested ones when none are saved', () => {
  const m = part('m2', { kind: 'mcu', pins: [{ label: 'D2', kind: 'io' }, { label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers', name: 'Board' });
  const l = part('l2', { kind: 'led', pins: [{ label: 'A', kind: 'io' }, { label: 'K', kind: 'gnd' }] }, { name: 'LED' });
  const p = proj([m, l], [it('U1', m, 'mcu'), it('D1', l)], [{ id: 's', kind: 'sig', conns: [['U1', 'D2'], ['D1', 'A']] }]);
  const withGnd = G.mapNetsForProject(p);
  const sug = withGnd.find((n) => n.suggested);
  assert.deepEqual(sug.conns, [['U1', 'GND'], ['D1', 'K']]);
  assert.deepEqual(G.mapNetsForProject(p, { showGnd: false }).map((n) => n.id), ['s']);
  p.nets.push({ id: 'g', kind: 'gnd', conns: [['U1', 'GND'], ['D1', 'K']] });
  assert.deepEqual(G.mapNetsForProject(p).map((n) => n.id), ['s', 'g']);
  assert.deepEqual(G.buildFallbackGroundNets(proj([], [])), []);
  // Parts without pin data get no suggested wire: Pinbin never guesses a pin name.
  assert.deepEqual(G.buildFallbackGroundNets(proj([mcu, led], [it('U1', mcu, 'mcu'), it('D1', led)])), []);
});

test('suggested ground wires keep the charger battery negative apart', () => {
  const m = part('m3', { kind: 'mcu', pins: [{ label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers', name: 'Board' });
  const cell = part('cell', { kind: 'battery', hazards: ['lipo'], pins: [{ label: '-', kind: 'gnd', role: 'battery_neg' }] }, { name: 'Cell' });
  const nets = G.buildFallbackGroundNets(proj([m, cell, chg], [it('U1', m, 'mcu'), it('BT', cell, 'power'), it('CH', chg, 'power')]));
  assert.deepEqual(nets.map((n) => n.conns), [[['BT', '-'], ['CH', 'B-']], [['CH', 'OUT-'], ['U1', 'GND']]]);
  assert.ok(nets[0].isolated && nets[0].autoWarn);
  assert.ok(nets[0].autoNote.includes('Never join B- to OUT-'));
  // Without a charger, the cell negative goes to the board ground.
  const solo = G.buildFallbackGroundNets(proj([m, cell], [it('U1', m, 'mcu'), it('BT', cell, 'power')]));
  assert.deepEqual(solo.map((n) => n.conns), [[['BT', '-'], ['U1', 'GND']]]);
});

if (failures) {
  console.error(`✗ ${failures} build guide test(s) failed`);
  process.exit(1);
}
console.log('✓ build guide tests passed');
