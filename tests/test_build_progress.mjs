// Confirmations made in a browser tab apply only to the plan the user saw.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };
const { state } = await import('../app/static/js/state.js');
const { initBuildTabSelection, getBuildState } = await import('../app/static/js/views/project-build.js');
state.config = { ui_settings: {} };
const wire = { id: 'test', kind: 'sig', conns: [['a', '1'], ['b', '2']], wired: true };
const board = { ref: 'a', role: 'mcu', name: 'Board', source_check: { read: true, facts: { pins: 'found' } },
  electrical_facts: { kind: 'mcu', hazards: [], usb: 'top', sources: ['https://example.test/board'],
    pins: ['1', '3'].map(label => ({ label, kind: 'io', side: 'L' })) } };
const p = { id: 'example', items: [board], checks: [], nets: [wire] };
const b = getBuildState(p.id);
b.prepDone = true;
initBuildTabSelection(p);
Object.assign(b, { checksDone: true, powerDone: true, autoWired: { extra: true } });
wire.name = 'New name';
initBuildTabSelection(p);
assert.ok(b.checksDone && b.powerDone && b.autoWired.extra);
wire.conns[0][1] = '3';
initBuildTabSelection(p);
assert.deepEqual([b.checksDone, b.powerDone, b.autoWired], [false, false, {}]);
b.checksDone = b.powerDone = true;
wire.wired = false;
initBuildTabSelection(p);
assert.ok(!b.checksDone && !b.powerDone);
