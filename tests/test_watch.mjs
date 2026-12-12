// Regression topology from the watch. Pin labels from Seeed's XIAO ESP32-S3 pin table:
// https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/
// Battery limit from Power-Xtra PX612537 Rev003, page 1:
// https://birikimpilleri.net/documents/contract/017BDFE8-BE1F-04DD-D97BA49890AD550C.PDF
// The two unverified numbers are deliberately uncertain inputs, never expected ratings.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };
const { state } = await import('../app/static/js/state.js');
const { buildSafeGuide, orderedBuildNets } = await import('../app/static/js/build-guide.js');
const { layoutBreadboard } = await import('../app/static/js/breadboard.js');
state.config = { ui_settings: { show_ok_checks: true, strap_pin_checks: true } };
state.shopping = [];
state.glossary = [];
const part = (ref, kind, pins, extra = {}) => ({
  ref, name: ref, role: kind === 'mcu' ? 'mcu' : 'periph',
  electrical_facts: { kind, hazards: [], pins: pins.map(label => ({ label, kind: 'io' })), ...extra },
});
const board = part('board', 'mcu', ['D0', 'D1', 'D3', 'D4', 'D8', 'D10'], {
  hazards: ['charger'], charge_ma: 110, unverified: ['charge_ma'], reg_ma: 700,
});
board.electrical_facts.pins.push({ label: 'BAT-', kind: 'gnd', role: 'battery_neg', pad: true },
  { label: 'BAT+', kind: 'pwr', role: 'battery_pos', pad: true }, { label: 'GND', kind: 'gnd' }, { label: '3V3', kind: 'v33' });
const items = [board, part('cell', 'battery', ['+', '-'], { hazards: ['lipo'], protected: true, max_charge_ma: 250 }),
  part('switch', 'switch', ['COM', 'NO', 'NC']), part('button', 'button', ['1', '2']),
  part('lcd', 'display', ['RST', 'CS', 'DC', 'SDA', 'SCL', 'GND', 'VCC'], { ma: 50, unverified: ['ma'], vin: [3.3, 3.3] })];
const nets = [
  { id: 'supply', kind: 'bat', chain: true, conns: [['cell', '+'], ['switch', 'COM'], ['switch', 'NO'], ['board', 'BAT+']] },
  { id: 'return', kind: 'gnd', conns: [['cell', '-'], ['board', 'BAT-']] },
  { id: 'ground', kind: 'gnd', conns: [['board', 'GND'], ['lcd', 'GND'], ['button', '2']] },
  { id: 'screen', kind: 'v33', rail: 3.3, conns: [['board', '3V3'], ['lcd', 'VCC']] },
  ...[['D10', 'SDA'], ['D8', 'SCL'], ['D3', 'CS'], ['D1', 'DC'], ['D0', 'RST']].map(([pin, id]) =>
    ({ id, kind: 'spi', conns: [['board', pin], ['lcd', id]] })),
  { id: 'mode', kind: 'sig', conns: [['board', 'D4'], ['button', '1']] },
];
const project = { items, nets, checks: [] };
const guide = buildSafeGuide(project);
const ids = xs => xs.map(x => x.id);
assert.deepEqual(ids(guide.groundNets), ['ground']);
assert.deepEqual(ids(guide.signalNets), ['SDA', 'SCL', 'CS', 'DC', 'RST', 'mode']);
assert.deepEqual(ids(guide.railNets), ['screen']);
assert.deepEqual(ids(guide.powerNets), ['return', 'supply']);
const layout = layoutBreadboard(items, orderedBuildNets(project));
assert.ok(layout.ok);
assert.equal(layout.wires.filter(w => w.kind === 'bat').length, 2);

const { runProjectRules } = await import('../app/static/js/rules.js');
const verdicts = runProjectRules(project);
assert.ok(verdicts.some(w => w.id === 'r-unverified-data-board'));
assert.ok(verdicts.some(w => w.id === 'r-unverified-data-lcd'));
assert.ok(!verdicts.some(w => w.sev === 'ok' && ['r-pwr-screen', 'r-lipo-charge'].includes(w.id)));
assert.match(guide.powerStop, /Keep power off/);

// Power-Xtra Rev003 gives 3.7 V nominal and 4.2 V at full charge.
// Neither value proves a match when the switched input has no known limits.
for (const vout of [3.7, 4.2]) {
  const copy = structuredClone(project);
  copy.items.find(it => it.ref === 'cell').electrical_facts.vout = vout;
  const results = runProjectRules(copy);
  assert.equal(results.find(w => w.id === 'r-unverified-battery-supply')?.sev, 'check');
  assert.ok(!results.some(w => w.id === 'r-bat-supply' && w.sev === 'ok'));
}
