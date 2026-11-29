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
    console.log(`  FAIL ${name}\n       ${e.message.split("\n").slice(0, 6).join(" ")} @ ${(e.stack.match(/test_build_guide.mjs:(\d+)/) || [])[1]}`);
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

// ---------- Exact tip lists: a tip must appear only where it belongs ----------
const tipKeys = (d) => d.tips.map((t) => `${t.sev}:${t.text.split(/[.:]/)[0]}`);

test('a plain signal wire has no extra tips', () => {
  const m = part('m', { kind: 'mcu' }, { category: 'Microcontrollers' });
  const mod = part('mod', { kind: 'module' });
  const p = proj([m, mod], [it('U1', m, 'mcu'), it('M', mod)]);
  assert.deepEqual(G.describeWireStep(p, { kind: 'sig', conns: [['U1', 'D2'], ['M', 'IN']] }).tips, []);
  assert.deepEqual(G.describeWireStep(p, { kind: 'gnd', conns: [['U1', 'GND'], ['M', 'GND']] }).tips, []);
  assert.deepEqual(tipKeys(G.describeWireStep(p, { kind: 'v5', conns: [['U1', '5V'], ['M', 'VCC']] })), ['info:Never touch a power rail wire to a GND pin or to a different voltage rail (such as 5 V into a 3']);
  assert.deepEqual(G.describeWireStep(p, { kind: 'bat', conns: [['U1', 'BAT'], ['M', 'VCC']] }).tips, []);
});

test('part tips only in their phase', () => {
  const m = part('m', { kind: 'mcu' }, { category: 'Microcontrollers' });
  const btn = part('btn', { kind: 'button' });
  const relay = part('rly', { kind: 'relay', hazards: ['inductive'] });
  const rgb = part('rgb', { kind: 'rgb_led' });
  const p = proj([m, btn, relay, rgb], [it('U1', m, 'mcu'), it('B', btn), it('K', relay), it('R', rgb)]);
  // On a ground wire: no button, relay or LED direction tip.
  for (const ref of ['B', 'K', 'R']) {
    assert.deepEqual(G.describeWireStep(p, { kind: 'gnd', conns: [['U1', 'GND'], [ref, 'GND']] }).tips, [], ref);
  }
  // On a power rail: no button or relay tip, but the LED direction tip stays.
  assert.deepEqual(tipKeys(G.describeWireStep(p, { kind: 'v33', conns: [['U1', '3V3'], ['B', '1']] })).length, 1);
  assert.deepEqual(tipKeys(G.describeWireStep(p, { kind: 'v33', conns: [['U1', '3V3'], ['K', 'VCC']] })).length, 1);
  assert.equal(tipKeys(G.describeWireStep(p, { kind: 'v33', conns: [['U1', '3V3'], ['R', 'COM']] })).length, 2);
  assert.ok(tipKeys(G.describeWireStep(p, { kind: 'sig', conns: [['U1', 'D2'], ['R', 'R']] }))[0].startsWith('check:Check the direction'));
  // A button on a signal wire gets only the button tip; a relay only the relay tip.
  assert.equal(G.describeWireStep(p, { kind: 'sig', conns: [['U1', 'D2'], ['B', '1']] }).tips.length, 1);
  assert.equal(G.describeWireStep(p, { kind: 'sig', conns: [['U1', 'D2'], ['K', 'IN']] }).tips.length, 1);
});

test('serial tips: one TX alone is not a pair', () => {
  const tx = part('tx', { kind: 'module', pins: [{ label: 'TX', kind: 'io', role: 'uart_tx' }, { label: 'RX', kind: 'io', role: 'uart_rx' }] });
  const plain = part('pl', { kind: 'module' });
  const p = proj([tx, plain], [it('A', tx), it('B', plain)]);
  assert.deepEqual(G.describeWireStep(p, { kind: 'sig', conns: [['A', 'TX'], ['B', 'IN']] }).tips, []);
  assert.deepEqual(G.describeWireStep(p, { kind: 'sig', conns: [['A', 'RX'], ['B', 'IN']] }).tips, []);
  const t = G.describeWireStep(p, { kind: 'sig', conns: [['A', 'RX'], ['A', 'RX']] }).tips;
  assert.ok(t[0].text.startsWith('This wire joins two receiving (RX) pins'));
});

test('wire stops show names, pins and bins', () => {
  const owned = part('own', { kind: 'led' }, { location: 'A3', name: 'Lamp' });
  const p = proj([owned], [it('L', owned)]);
  assert.deepEqual(G.netStopsData(p, { conns: [['L', 'A'], ['Q', null]] }).map(({ item, ...r }) => r), [
    { ref: 'L', name: 'Lamp', pin: 'A', bin: 'A3', missing: false },
    { ref: 'Q', name: 'Q', pin: '', bin: '', missing: true },
  ]);
  assert.deepEqual(G.netStopsData(p, null), []);
  state.shopping = [{ id: 'sh', name: 'Buy me', location: 'X', electrical_facts: {} }];
  const p2 = proj([], [{ ref: 'S', shopping_item_id: 'sh' }]);
  assert.equal(G.netStopsData(p2, { conns: [['S', '1']] })[0].bin, ''); // not owned: no bin
  state.shopping = [];
});

test('phases: wires without data', () => {
  const p = proj([], []);
  assert.equal(G.netBuildPhase({ conns: [] }, p), 'signals');
  assert.equal(G.netBuildPhase({ kind: 'sig', rail: 5, conns: [] }, p), 'rails');
  assert.equal(G.netBuildPhase({ kind: 'v33', conns: [] }, p), 'rails');
  assert.equal(G.netBuildPhase({ kind: 'sig', conns: [['Q', '1']] }, p), 'signals');
  assert.equal(G.isGndNet(null), false);
  assert.equal(G.isGndNet({ kind: 'sig', name: 'GND' }), false); // a name never makes a ground wire
});

test('exact reminder list for a simple project', () => {
  const led2 = part('led2', { kind: 'led' });
  const titles = G.buildOutOfScopeReminders(proj([led2], [it('D1', led2)], [], { tags: ['desk'] })).map((r) => r.title);
  assert.deepEqual(titles, [
    'Check for short circuits before turning power on',
    'Test one part at a time and watch for heat',
    'Protect boards from static electricity',
  ]);
  const wire = part('w', { kind: 'wire' });
  assert.ok(G.buildOutOfScopeReminders(proj([wire], [it('W', wire)])).some((r) => r.title === 'Breadboard layout check'));
  const unknown = part('u', {}, { name: '' });
  delete unknown.electrical_facts.hazards;
  const r = G.buildOutOfScopeReminders(proj([unknown], [{ ref: 'U9', part_id: 'u' }]));
  assert.ok(r.find((x) => x.title.startsWith('Pinbin does not know')).body.startsWith('U9:')); // no name: the ref
  assert.deepEqual(G.buildOutOfScopeReminders(null).map((x) => x.title).length, 3);
});

test('suggested ground wires: exact output and skipped parts', () => {
  const m = part('m', { kind: 'mcu', pins: [{ label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers', name: 'Board' });
  const btn = part('btn', { kind: 'button', pins: [{ label: '2', kind: 'gnd' }] }, { name: 'Btn' });
  const res = part('res', { kind: 'resistor', pins: [{ label: '2', kind: 'gnd' }] });
  const coin = part('coin', { kind: 'battery', hazards: ['coin_cell'], pins: [{ label: '-', kind: 'gnd' }] });
  const tape = part('tape', { kind: 'material', pins: [{ label: 'x', kind: 'gnd' }] });
  const nokind = part('nk', { pins: [{ label: 'G', kind: 'gnd' }] });
  const nets = G.buildFallbackGroundNets(proj([m, btn, res, coin, tape, nokind], [it('U1', m, 'mcu'), it('B', btn), it('R', res), it('C', coin), it('T', tape), it('N', nokind), { ref: 'GONE', part_id: 'gone' }]));
  assert.deepEqual(nets, [{
    id: 'auto_gnd_0', name: 'Btn 2', kind: 'gnd', conns: [['U1', 'GND'], ['B', '2']], wired: false, suggested: true,
    isolated: false, autoNote: 'Connect the other button leg to GND, so a press pulls the signal pin LOW.', autoWarn: false, autoAction: '',
  }]);
  // The board is found by category when no item has the role 'mcu'; else the first item.
  // Before the fix, the first item (the button) was taken as the board, and every wire went to its pin 2.
  const mod2 = part('mod2', { kind: 'module', pins: [{ label: 'G', kind: 'gnd' }] });
  const n2 = G.buildFallbackGroundNets(proj([btn, m, mod2], [it('B', btn), { ...it('U1', m), role: 'periph' }, it('M', mod2)]));
  assert.deepEqual(n2.map((n) => n.conns), [[['U1', 'GND'], ['B', '2']], [['U1', 'GND'], ['M', 'G']]]);
  const n3 = G.buildFallbackGroundNets(proj([m, btn], [{ ...it('U1', m), role: 'periph' }, it('B', btn)].map((x) => ({ ...x }))));
  assert.equal(n3.length, 1);
  // Steps for exports.
  const steps = G.buildGroundSteps(proj([m, btn], [it('U1', m, 'mcu'), it('B', btn)]));
  assert.deepEqual(steps, [{ from: 'Board (GND)', to: 'Btn (2)', note: 'Connect the other button leg to GND, so a press pulls the signal pin LOW.', warn: false, suggested: true }]);
  const mod = part('mod', { kind: 'module', pins: [{ label: 'G', kind: 'gnd' }] }, { name: 'Mod' });
  assert.equal(G.buildGroundSteps(proj([m, mod], [it('U1', m, 'mcu'), it('M', mod)]))[0].note, 'Connect to the shared ground rail.');
});

test('charger wiring: partial pin data gives only the safe parts', () => {
  const m = part('m', { kind: 'mcu', pins: [{ label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers', name: 'Board' });
  const cellNoPins = part('c', { kind: 'battery', hazards: ['lipo'] }, { name: 'Cell' });
  const chgOnlyBat = part('ch', { kind: 'charger', hazards: ['charger'], pins: [{ label: 'B-', kind: 'gnd', role: 'battery_neg' }] }, { name: 'Chg' });
  // No battery pin data: no battery wire; no load ground role: no output wire.
  assert.deepEqual(G.buildFallbackGroundNets(proj([m, cellNoPins, chgOnlyBat], [it('U1', m, 'mcu'), it('BT', cellNoPins), it('CH', chgOnlyBat)])), []);
  // Board without pin data: no wire to the board.
  const mNo = part('mn', { kind: 'mcu' }, { category: 'Microcontrollers' });
  const cell = part('c2', { kind: 'battery', hazards: ['lipo'], pins: [{ label: '-', kind: 'gnd' }] });
  assert.deepEqual(G.buildFallbackGroundNets(proj([mNo, cell], [it('U1', mNo, 'mcu'), it('BT', cell)])), []);
  // A board that is also the charger gets no wire from itself to itself.
  const combo = part('combo', { kind: 'mcu', hazards: ['charger'], pins: [{ label: 'GND', kind: 'gnd' }, { label: 'B-', kind: 'gnd', role: 'battery_neg' }, { label: 'O-', kind: 'gnd', role: 'load_neg' }] }, { category: 'Microcontrollers', name: 'Combo' });
  const nets = G.buildFallbackGroundNets(proj([combo, cell], [it('U1', combo, 'mcu'), it('BT', cell)]));
  assert.deepEqual(nets.map((n) => n.conns), [[['BT', '-'], ['U1', 'B-']]]);
  // A battery that is the board itself gets no battery wire.
  const self = part('self', { kind: 'mcu', hazards: ['lipo'], pins: [{ label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers' });
  assert.deepEqual(G.buildFallbackGroundNets(proj([self], [it('U1', self, 'mcu')])), []);
  // Ids count up.
  const m2 = part('m2', { kind: 'mcu', pins: [{ label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers' });
  const a = part('a', { kind: 'module', pins: [{ label: 'G', kind: 'gnd' }] });
  const b = part('b', { kind: 'module', pins: [{ label: 'G', kind: 'gnd' }] });
  assert.deepEqual(G.buildFallbackGroundNets(proj([m2, a, b], [it('U1', m2, 'mcu'), it('A', a), it('B', b)])).map((n) => n.id), ['auto_gnd_0', 'auto_gnd_1']);
});

test('full guide: phases, fallback ground and checks', () => {
  const m = part('m', { kind: 'mcu', pins: [{ label: 'GND', kind: 'gnd' }, { label: 'D8', kind: 'strap' }] }, { category: 'Microcontrollers', name: 'Board' });
  const mod = part('mod', { kind: 'module', pins: [{ label: 'G', kind: 'gnd' }] }, { name: 'Mod' });
  const cell = part('cell', { kind: 'battery', hazards: ['lipo'], protected: true });
  const p = proj([m, mod, cell], [it('U1', m, 'mcu'), it('M', mod), it('BT', cell, 'power')], [
    { id: 'b', kind: 'bat', conns: [['BT', '+'], ['U1', 'BAT']] },
    { id: 'r', kind: 'v5', conns: [['U1', '5V'], ['M', 'VCC']] },
    { id: 's', kind: 'sig', conns: [['U1', 'D8'], ['M', 'IN']] },
  ]);
  p.checks = [{ id: 'c1', title: '<b>Done</b>', body: 'x', is_done: true }, { id: 'c2', title: 'Ok', body: 'x', severity: 'ok' }];
  const g = G.buildSafeGuide(p);
  assert.deepEqual(g.orderedNets.map((n) => n.id), ['s', 'r', 'b']);
  assert.deepEqual(g.explicitGroundNets, []);
  assert.equal(g.fallbackGroundNets.length, 1); // the cell has no pin data, so it gets no suggested wire
  assert.deepEqual(g.groundNets, g.fallbackGroundNets);
  assert.equal(g.autoGroundSteps.length, 1);
  assert.deepEqual(g.signalNets.map((n) => n.id), ['s']);
  assert.deepEqual(g.railNets.map((n) => n.id), ['r']);
  assert.deepEqual(g.powerNets.map((n) => n.id), ['b']);
  assert.equal(g.prepSteps.length, 3);
  assert.ok(g.prepSteps[0].startsWith('Unplug the USB cable'));
  const c1 = g.projectChecks.find((c) => c.id === 'c1');
  assert.deepEqual(c1, { id: 'c1', src: 'assistant', sev: 'check', done: true, text: '<b>Done</b>' }); // the assistant's text stays plain text
  assert.ok(!g.projectChecks.some((c) => c.id === 'c2'));
  assert.ok(g.projectChecks.some((c) => c.src === 'rule' && c.done === false));
  p.nets.push({ id: 'g', kind: 'gnd', conns: [['U1', 'GND'], ['M', 'G']] });
  const g2 = G.buildSafeGuide(p);
  assert.deepEqual(g2.groundNets.map((n) => n.id), ['g']);
  assert.deepEqual(g2.fallbackGroundNets, []);
  assert.deepEqual(g2.autoGroundSteps, []);
});

test('gaps found by the mutation test', () => {
  // Hiding ground wires hides saved ground wires too.
  const p = proj([], [], [{ id: 's', kind: 'sig', conns: [] }, { id: 'g', kind: 'gnd', conns: [] }]);
  assert.deepEqual(G.mapNetsForProject(p, { showGnd: false }).map((n) => n.id), ['s']);
  // One TX and two RX pins: the tip names the receiving pins.
  const mk = (id) => part(id, { kind: 'module', pins: [{ label: 'TX', kind: 'io', role: 'uart_tx' }, { label: 'RX', kind: 'io', role: 'uart_rx' }] });
  const a = mk('a');
  const b = mk('b');
  const c = mk('c');
  const p2 = proj([a, b, c], [it('A', a), it('B', b), it('C', c)]);
  assert.ok(G.describeWireStep(p2, { kind: 'sig', conns: [['A', 'TX'], ['B', 'RX'], ['C', 'RX']] }).tips[0].text.startsWith('This wire joins two receiving (RX) pins'));
  // The charger gets no common-ground suggestion of its own (its grounds are handled apart).
  const m = part('m', { kind: 'mcu', pins: [{ label: 'GND', kind: 'gnd' }] }, { category: 'Microcontrollers' });
  const chg = part('chg', { kind: 'charger', hazards: ['charger'], pins: [{ label: 'GND', kind: 'gnd' }] });
  assert.deepEqual(G.buildFallbackGroundNets(proj([m, chg], [it('U1', m, 'mcu'), it('CH', chg)])), []);
  // An unknown part without a label shows its stored name.
  const u = part('u', {}, { name: 'Stored name' });
  delete u.electrical_facts.hazards;
  const r = G.buildOutOfScopeReminders(proj([u], [{ ref: 'U9', part_id: 'u', label: '' }]));
  assert.ok(r.find((x) => x.title.startsWith('Pinbin does not know')).body.startsWith('Stored name:'));
});

if (failures) {
  console.error(`✗ ${failures} build guide test(s) failed`);
  process.exit(1);
}
console.log('✓ build guide tests passed');
