// Projects with a main board that stands in the breadboard, also with a wide one that covers the holes beside one of its rows, and on a full-size breadboard. The boards and parts are invented (tests/js/more-boards.mjs)
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as M from '../js/more-boards.mjs';
import { auditPage } from './audit.mjs';
import { saveCoverage } from './cdp.mjs';
import { open, quiet, server } from './open.mjs';

const PLANS = JSON.parse(readFileSync(new URL('../js/more-boards.plans.json', import.meta.url), 'utf8'));
export const RECORDS = { part: M.parts.map(p => ({ ...p, type: 'Boards' })), project: Object.keys(PLANS).map(k => { const [what, board, bread] = k.split(' '), wide = board == 'wide'; return { ...M[what], id: M[what].id + (wide ? 'w' : '') + (bread ? 'l' : ''), name: M[what].name + (wide ? ', wide' : '') + (bread ? ', long' : ''), board, ...bread ? { bread } : {}, plan: PLANS[k] }; }) };

RECORDS.part.push({ id: 'dark', rev: 1, owned: 1, type: 'Boards', name: 'Dark plate', shape: { from: { title: 'Invented', text: 'For a test.' }, size: [60, 40], thick: 1.6, stuff: { face: { coat: .33, rough: .44, color: '#111217' } }, items: [{ is: 'box', at: [0, 0, 0], size: [60, 40, 1.6], as: 'face' }] } });

// Invented two-perfboard soldered project for the multi-board viewer UI tests
const MULTI_PARTS = [
  { id: 'pcb-a', rev: 1, owned: 2, name: 'Solder board, 14 × 20', type: 'Boards', fit: { solder: { board: { cols: 14, rows: 20, most: 2, size: [42, 60], posts: [[-18.2, -27.2, 2], [18.2, -27.2, 2], [-18.2, 27.2, 2], [18.2, 27.2, 2]] } } } },
  { id: 'pcb-s', rev: 1, owned: 2, name: 'Small solder board', type: 'Boards', fit: { solder: { board: { cols: 10, rows: 8, size: [34, 28], most: 3, posts: [[-13, -10, 2], [13, -10, 2], [-13, 10, 2], [13, 10, 2]] } } } },
  { id: 'wire-a', rev: 1, owned: 1, name: 'Thin hookup wire', type: 'Wires and sockets', fit: { amps: 1 } },
  { id: 'r220', rev: 1, owned: 10, name: 'Resistor, 220 Ω', type: 'Small parts', fit: { ohm: 220, watt: .25 } },
  { id: 'ctrl-b', rev: 1, owned: 1, name: 'Controller board', type: 'Boards', fit: { job: 'Board', me: 'the controller', board: { at: [-80, 0], size: [68.58, 53.34], high: [5, 8], room: [10, 4, 4, 4], slide: [-10, 0, -20, 20], pins: { GND: [30, 50], '5V': [32.54, 50], 2: [40, 3], 3: [42.54, 3] }, hubs: { GND: ['GND'], '5V': ['5V'] }, volts: 5, pinMax: 20, all: 200, can: { any: ['2', '3'], notice: ['2', '3'], dim: ['3'], measure: [] }, usb: [0, 15, 5], again: 'Press reset.', start: [{ t: 'Send', b: 'Upload.', copy: true }] } } },
  { id: 'pin-row', rev: 1, owned: 4, name: 'Pin header strip, 40-pin', type: 'Wires and sockets', fit: { solder: { me: 'the pin header', row: 40, cutLoss: 0, contact: 'pin' } } },
  { id: 'ff', rev: 1, owned: 20, name: 'Jumper wire, socket to socket', type: 'Wires and sockets', fit: { amps: 1 } },
  { id: 'pbtn', rev: 1, owned: 6, name: 'Push button, small', type: 'Buttons and knobs', fit: { solder: { me: 'the button', plain: true, legs: [['a', 0, 0], ['b', 2, 0]], ways: [{ from: 'a', to: 'b', press: 1, ohm: 0 }] } } },
  { id: 'sled', rev: 1, owned: 6, name: 'Red LED, 5 mm', type: 'Lights and sound', shape: { ready: 'led', color: 'red' }, fit: { solder: { me: 'the red LED', legs: [['plus', 0, 0], ['minus', 1, 0]], put: 'Long leg into {at plus}, short into {next plus minus}.', ways: [{ from: 'plus', to: 'minus', one: 1, v: 2, max: 20 }] } } },
];
const MULTI_PROJECT = {
  id: 'sign2', name: 'Sign lamp', goal: 'Two boards joined by a cable.',
  board: 'pcb-a', boards: { front: { part: 'pcb-s', name: 'Front board' }, back: { part: 'pcb-a', name: 'Back board' } }, wire: 'wire-a',
  with: {
    ctrl: { part: 'ctrl-b', beside: true, legs: { GND: 'GND', '5V': '5V', 2: 'BTN', 3: 'LAMP' } },
    fbtn: { part: 'pbtn', board: 'front', name: 'Mode button', legs: { a: 'BTN', b: 'GND' } },
    fhdr: { part: 'pin-row', board: 'front', n: 2, edge: 'right', me: 'the front header', legs: { 1: 'GND', 2: 'BTN' } },
    bhdr: { part: 'pin-row', board: 'back', n: 2, edge: 'left', me: 'the back header', legs: { 1: 'GND', 2: 'BTN' } },
    chdr: { part: 'pin-row', board: 'back', n: 4, edge: 'bottom', me: 'the control header', legs: { 1: 'GND', 2: '5V', 3: 'BTN', 4: 'LAMP' } },
    r1: { part: 'r220', board: 'back', legs: { 1: 'LAMP', 2: 'ANODE' } },
    led: { part: 'sled', board: 'back', legs: { plus: 'ANODE', minus: 'GND' } },
  },
  nets: { '5V': { job: 'power' } },
  solder: [{ on: ['fbtn'] }, { on: ['fhdr'] }, { on: ['r1'] }, { on: ['led'] }, { on: ['bhdr'] }, { on: ['chdr'] }],
  code: 'const byte BTN = 2;\nconst byte LAMP = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); pinMode(LAMP, OUTPUT); }\nvoid loop() {}',
  stages: [{ name: 'Try on USB', try: [{ t: 'Send program', b: 'Copy and upload.', copy: true, url: ['https://maker.example/upload', 'Upload guide'] }] }],
  plan: {
    boards: { front: { at: [-29, 0] }, back: { at: [25, 0] } },
    place: { fbtn: { board: 'front', x: 8, y: 3, turn: 0 }, fhdr: { board: 'front', x: 10, y: 5, turn: 2 }, bhdr: { board: 'back', x: 1, y: 18, turn: 1 }, chdr: { board: 'back', x: 4, y: 17, turn: 1 }, r1: { board: 'back', x: 6, y: 19, turn: 3, span: 4 }, led: { board: 'back', x: 4, y: 14, turn: 1 }, ctrl: { off: [-126.6, -26.7], size: [68.58, 53.34] } },
    wires: { all: [
      { net: 'GND', a: 'fbtn.b', b: 'fhdr.1', path: [[11.43, -3.81], [11.43, 1.27]] },
      { net: 'BTN', a: 'fbtn.a', b: 'fhdr.2', path: [[6.35, -3.81], [8.89, 1.27]] },
      { net: 'GND', a: 'bhdr.1', b: 'chdr.1', path: [[-16.51, 19.05], [-8.89, 16.51]] },
      { net: 'GND', a: 'chdr.1', b: 'led.minus', path: [[-8.89, 16.51], [-8.89, 11.43]] },
      { net: 'BTN', a: 'bhdr.2', b: 'chdr.3', path: [[-16.51, 21.59], [-8.89, 21.59]] },
      { net: 'LAMP', a: 'chdr.4', b: 'r1.1', path: [[-8.89, 24.13], [-3.81, 21.59]] },
      { net: 'ANODE', a: 'r1.2', b: 'led.plus', path: [[-3.81, 11.43], [-8.89, 8.89]] },
    ] },
    cables: { all: [
      { net: 'GND', a: 'ctrl.GND', b: 'chdr.1', k: 'mf' },
      { net: 'GND', a: 'bhdr.1', b: 'fhdr.1', k: 'ff', inter: 1 },
      { net: 'BTN', a: 'ctrl.2', b: 'chdr.3', k: 'mf' },
      { net: 'BTN', a: 'bhdr.2', b: 'fhdr.2', k: 'ff', inter: 1 },
      { net: 'LAMP', a: 'ctrl.3', b: 'chdr.4', k: 'mf' },
      { net: '5V', a: 'ctrl.5V', b: 'chdr.2', k: 'mf' },
    ] },
  },
};

// Each lead at the button takes a bare wire. The other end plugs into a socket.
const MIXED = {
  id: 'mixed', name: 'Remote button', goal: 'Read a button.', board: 'pcb-s', wire: 'wire-a',
  with: { ctrl: { part: 'ctrl-b', beside: true, legs: { GND: 'GND', 2: 'BTN' } },
    key: { part: 'pbtn', legs: { a: 'BTN', b: 'GND' } } },
  solder: [{ on: ['key'] }], stages: [{ name: 'Test', try: [{ t: 'Try it', b: 'Press the button.' }] }],
  plan: { place: { key: { x: 3, y: 3, turn: 0 }, ctrl: { off: [-110, -25], size: [68.58, 53.34] } },
    wires: { all: [] }, cables: { all: [{ net: 'GND', a: 'ctrl.GND', b: 'key.b' }, { net: 'BTN', a: 'ctrl.2', b: 'key.a' }] } },
};

// A draft that brings its own main board: no other record knows this board yet
{ const fresh = v => JSON.parse(JSON.stringify(v).replaceAll('"slim"', '"fresh"')), show = fresh({ ...M.LIGHT, plan: PLANS['LIGHT slim'] }), { id, rev, owned, ...part } = { ...M.parts[0], id: 'fresh', name: 'Fresh board' }, { id: _id, plan: _plan, ...project } = show; delete show.id;
  RECORDS.draft = [{ id: 'draft-7', project: 'fresh-light', say: 'A light with a new board', show, parts: [{ ...part, id, rev, owned: 0 }], actions: [{ do: 'create', kind: 'part', id, data: part }, { do: 'create', kind: 'project', id: 'fresh-light', data: project }] }]; }
const wideBoard = board => board == 'wide'; // USB-C. The slim one has Micro-USB
export const boards = size => async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pinbin-boards-')), file = path.join(dir, 'boards.json'); writeFileSync(file, JSON.stringify({ ...RECORDS, part: [...RECORDS.part, ...MULTI_PARTS], project: [...RECORDS.project, MULTI_PROJECT, MIXED] })); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const url = await server(t, file), p = await open(url, size == 'desktop' ? 'desktop' : 'mobile-portrait', true); t.after(async () => { await saveCoverage(p); await p.close(); });
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); // The view is there at once

  for (const { id, board } of RECORDS.project) await t.test(`each step of ${id}, in 3D and flat`, async () => {
    await p.go('project-' + id);
    for (const mode of ['3d', 'flat']) {
      await p.evaluate(`setMode('${mode}'); ST.sel = null; pick('step', 1); return 1`); await p.is(mode == '3d' ? 'is3() && M3.cur?.ready' : `document.querySelector('#flat svg')`, 'the picture');
      const [seen, bad] = await p.evaluate(`const bad = [], two = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), S = flatSteps(planNow()); let seen = 0;
        for (let k = 0; k < S.length; k++) {
          ST.sel = null; pick('step', k); await two(); if (is3()) { M3.draw(); await two(); }
          const box = (document.querySelector('#flat svg') || document.querySelector('#over')).getBoundingClientRect(), l = [...document.querySelectorAll('#over .tag')].map(g => [g.querySelector('text').textContent, g.querySelector('rect').getBoundingClientRect()]); seen += l.length;
          l.forEach(([a, r], i) => l.slice(i + 1).forEach(([b, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) bad.push(S[k].t + ': ' + a + ' and ' + b); }));
          for (const [a, r] of l) if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) bad.push(S[k].t + ': ' + a + ' is cut off');
        } return [seen, bad]`);
      assert.deepEqual(bad, [], `${id}, ${mode}`); assert.ok(seen > 8, `the steps name their holes: ${seen}`);
      if (mode == '3d') assert.ok(await p.evaluate(`return M3.cur.it.some(o => o.userData.id == '${board}' && o.visible)`), 'the board is in the picture');
    }
    assert.deepEqual((await auditPage(p)).map(f => `${f.check}, ${f.where}, ${f.detail}`), []);
  });
  await t.test('a draft with a new main board shows its pictures', async () => {
    await p.go('project-draft-7'); await p.is('is3() && M3.cur?.ready'); assert.ok(await p.evaluate(`return M3.cur.it.some(o => o.userData.id == 'fresh')`)); await p.evaluate(`setMode('flat'); return 1`); await p.is(`document.querySelector('#flat svg [data-i=fresh]')`); assert.match(await p.evaluate(`return document.body.innerText`), /Button light/);
  });
  await t.test('the board stands at the left end, and all of the breadboard is in the picture', async () => {
    for (const { id, board, bread, breads } of RECORDS.project) { const longer = bread || breads == 2;
      await p.go('project-' + id); await p.is('is3() && M3.cur?.ready');
      const r = await p.evaluate(`const pr = planNow(), b = new THREE.Box3(); M3.cur.it.filter(o => o.userData.id == '${board}').forEach(o => b.expandByObject(o)); M3.draw(); return { left: pr.box[0], width: pr.box[2], board: [b.min.x, b.max.x], needs: pr.needs.map(n => n[0]), plug: M3.cur.it.find(o => o.userData.id == 'usb').children.find(o => o.userData.front).userData.front, text: (ST.sel = null, pick('step', flatSteps(pr).findIndex(s => s.t == pr.main.p.name.split(',')[0])), document.body.innerText), wide: document.documentElement.scrollWidth - innerWidth }`);
      assert.ok(r.board[0] < 5 && r.board[1] < 45, `${id}: ${r.board}`); assert.match(r.text, /Its USB socket looks to the left\. At the back, .* goes into [a-j]1(?: \(left\))? and .* into [a-j]10(?: \(left\))?\./); assert.ok(r.wide <= 0, 'nothing is cut off at the right');
      assert.ok(longer ? r.width > 165 : r.width < 125, `${id}: ${r.width}`); assert.deepEqual([r.needs.includes('long'), r.needs.includes('bread')], [!!bread, !bread]);
      assert.equal(r.plug, wideBoard(board) ? 4 : 3.2, 'the plug of its own cable'); assert.ok(r.needs.includes(wideBoard(board) ? 'usbc' : 'usbm') && !r.needs.includes('usbb'));
      await p.evaluate(`setMode('flat'); ST.sel = null; pick('step', 1); return 1`); await p.is(`document.querySelector('#flat svg')`);
      assert.deepEqual(await p.evaluate(`return [...document.querySelectorAll('#flat [data-i=usb] rect')].map(r => +r.getAttribute('height'))`), wideBoard(board) ? [8.25, 12] : [6.85, 10.6]);
      const [holes, l, w] = await p.evaluate(`const v = document.querySelector('#flat svg').viewBox.baseVal; return [planNow().grid.n, v.x, v.width]`); assert.equal(holes, bread ? 63 : 30); assert.ok(l < 0 && l + w > (breads == 2 ? 168 : bread ? 166.4 : 84), `${id}: the flat picture goes from ${l} to ${l + w}`);
      const cut = await p.evaluate(`pick('step', flatSteps(planNow()).findIndex(s => s.t == 'Plug in the USB cable')); await new Promise(r => setTimeout(r, 60)); const v = document.querySelector('#view').getBoundingClientRect(), r = [...document.querySelectorAll('#flat [data-i=usb] rect')].pop().getBoundingClientRect(); return [r.left - v.left, r.top - v.top, v.bottom - r.bottom]`); assert.ok(cut.every(d => d >= 0), `${id}: the step with the cable shows its plug: ${cut}`);
      await p.evaluate(`setMode('3d'); return 1`); await p.is('is3() && M3.cur?.ready'); const spots = await p.evaluate(`await new Promise(r => setTimeout(r, 60)); M3.draw(); const pr = planNow(), o = M3.cur.it.find(o => o.userData.id == 'usb').children.find(o => o.userData.front); M3.camera.updateMatrixWorld(); return [-5, 5].map(z => new THREE.Vector3(-16, 0, z).applyMatrix4(o.matrixWorld).project(M3.camera)).map(q => [q.x, q.y])`); assert.ok(spots.flat().every(v => Math.abs(v) <= 1), `${id}: ${JSON.stringify(spots)}`);
      await p.evaluate(`ST.sel = null; pick('step', 1); return 1`);
    }
    await p.go('part-slim'); await p.is(`/^Slim board/.test(document.querySelector('h1')?.innerText)`);
  });
  if (size == 'desktop') await t.test('a black board stays dark from every side', async () => {
    const p = await open(url, 'desktop', 'painted'); await p.go('part-dark'); await p.evaluate(`setMode('3d'); return 1`); await p.is('is3() && M3.cur?.ready');
    const l = await p.evaluate(`const c = document.querySelector('#view canvas'), t = document.createElement('canvas'), x = t.getContext('2d', { willReadFrequently: true }), l = []; t.width = t.height = 1; M3.render(); M3.cur.moved = 1;
      for (let a = -3; a < 3.2; a += .4) for (const e of [.15, .35, .55, .75, .95]) { M3.eye.a = a; M3.eye.p = e; M3.render(); const m = Math.round(devicePixelRatio * 3), [u, v] = (() => { const s = M3.cur.box.getCenter(new THREE.Vector3()).project(M3.camera); return [(s.x + 1) / 2 * c.width, (1 - s.y) / 2 * c.height]; })(); x.drawImage(c, u - m, v - m, 2 * m, 2 * m, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; l.push(Math.round((d[0] + d[1] + d[2]) / 3)); }
      return l`);
    assert.ok(Math.max(...l) < 120 && Math.min(...l) < 45, `how bright its middle is, from 0 to 255: ${l}`); // With all of the reflections it was 169
    quiet(p); await p.close();
  });
  await t.test('a solder project with two boards switches boards, keeps buttons still on press, and passes audit', async () => {
    await p.evaluate("setMode('flat'); goTo('project-sign2'); return 1");
    await p.is("ST.painted == 'project-sign2' && isFlat() && !M3.has(planNow().key3())");
    assert.deepEqual(await p.evaluate("const pr = planNow(); return { wrong: pr.wrong(), stops: pr.checks().filter(c => c[0] == 'stop') }"), { wrong: [], stops: [] });
    await p.tap('#sides button[data-side="bottom"]');
    await p.is("is3() && M3.cur?.ready && VIEW.face == 'bottom'");
    await p.tap('#sides button[data-side="top"]');
    await p.evaluate(`setMode('3d'); return 1`);
    await p.is(`!document.querySelector('#boards').hidden && document.querySelectorAll('#boards button').length == 3 && is3() && M3.cur?.ready`);
    assert.deepEqual(await p.all('#boards button'), ['All', 'Front board', 'Back board']);
    assert.equal(await p.evaluate(`return document.querySelector('#boards button[aria-pressed=true]').dataset.board`), 'all');
    assert.equal(await p.evaluate(`return document.querySelector('#turn').hidden`), true, 'Turn is hidden in All view');
    // Nothing moves on a press across the board scope buttons
    const box = () => p.evaluate(`return [...document.querySelectorAll('#boards button')].map(b => { const r = b.getBoundingClientRect(); return [r.left, r.right, r.top]; })`);
    const b0 = await box();
    for (const bid of ['front', 'back', 'all']) {
      await p.tap(`#boards button[data-board="${bid}"]`);
      const b1 = await box();
      b1.forEach((r, i) => r.forEach((v, j) => assert.ok(Math.abs(v - b0[i][j]) < 0.6, `board button ${i} moved after pressing ${bid}: ${b0[i]} -> ${r}`)));
      assert.equal(await p.evaluate(`return document.querySelector('#turn').hidden`), bid == 'all', `Turn visibility in 3D for ${bid}`);
    }
    // Step on Front board auto-switches to Front board and renders only Front board in flat view
    await p.evaluate(`setMode('flat'); const S = flatSteps(planNow()); pick('step', S.findIndex(s => s.board == 'front' && s.lift)); return 1`);
    await p.is(`document.querySelector('#boards button[aria-pressed=true]').dataset.board == 'front'`);
    assert.equal(await p.evaluate(`return !!document.querySelector('#flat [data-i=front]') && !document.querySelector('#flat [data-i=back]')`), true);
    // Copper-side wire step on Back board auto-switches to Back board and flips to the back; Reset restores it after peeking at All
    await p.evaluate(`const S = flatSteps(planNow()); pick('step', S.findIndex(s => s.board == 'back' && s.under && s.wire)); return 1`);
    await p.is(`document.querySelector('#boards button[aria-pressed=true]').dataset.board == 'back' && ST.side == 1`);
    await p.tap('#boards button[data-board="all"]');
    await p.is(`document.querySelector('#boards button[aria-pressed=true]').dataset.board == 'all' && ST.side == 0`);
    await p.tap('#reset');
    await p.is(`document.querySelector('#boards button[aria-pressed=true]').dataset.board == 'back' && ST.side == 1`);
    // Inter-board wire step auto-switches back to All and shows both boards; Bottom in Flat All renders cleanly and presses
    await p.evaluate(`const S = flatSteps(planNow()); pick('step', S.findIndex(s => s.board == 'all' && s.wire)); return 1`);
    await p.is(`document.querySelector('#boards button[aria-pressed=true]').dataset.board == 'all'`);
    assert.equal(await p.evaluate(`return !!document.querySelector('#flat [data-i=front]') && !!document.querySelector('#flat [data-i=back]')`), true);
    await p.tap('#sides button[data-side="bottom"]');
    await p.is(`document.querySelector('#sides button[data-side="bottom"]')?.getAttribute('aria-pressed') == 'true' && is3()`);
    await p.tap('#sides button[data-side="top"]');
    await p.is(`document.querySelector('#sides button[data-side="top"]')?.getAttribute('aria-pressed') == 'true'`);
    // Step with both copy and url renders both buttons together
    await p.evaluate(`const S = flatSteps(planNow()); pick('step', S.findIndex(s => s.t == 'Send program')); return 1`);
    await p.is(`!!document.querySelector('[data-copy]') && !!document.querySelector('a[href="https://maker.example/upload"]')`);
    // Closing the step shows the tabs (including Program), and audit passes cleanly in flat and 3D
    await p.evaluate(`ST.sel = null; paint(); return 1`);
    assert.ok((await p.all('#rows [data-tab]')).includes('Program'));
    assert.deepEqual((await auditPage(p)).map(f => `${f.check}, ${f.where}, ${f.detail}`), []);
    // Turning Back board over in 3D then opening All keeps 3D cables anchored above the board (y > 0)
    await p.evaluate(`setMode('3d'); return 1`); await p.is('is3() && M3.cur?.ready');
    await p.tap('#boards button[data-board="back"]'); await p.is('is3() && M3.cur?.ready');
    await p.tap('#turn'); await p.is('M3.under()');
    await p.tap('#boards button[data-board="all"]'); await p.is('is3() && M3.cur?.ready');
    const cableMinY = await p.evaluate(`const w = M3.cur.it.find(o => o.userData.k == 'wire' && /^x/.test(o.userData.id)); const b = new THREE.Box3().setFromObject(w); return b.min.y`);
    assert.ok(cableMinY > 0, `expected top-side external cable above board after flipping another board, got minY=${cableMinY}`);
    assert.deepEqual((await auditPage(p)).map(f => `${f.check}, ${f.where}, ${f.detail}`), []);
    // Leaving for a part hides #boards again
    await p.go('part-slim');
    await p.is(`document.querySelector('#boards').hidden`);
  });
  await t.test('the cable step shows which end to solder before inserting the pin', async () => {
    await p.go('project-mixed');
    await p.evaluate("setMode('flat'); ST.sel = null; pick('step', flatSteps(planNow()).findIndex(s => s.t == 'How to solder each part')); return 1");
    await p.is("document.body.innerText.includes('Tape the part in place')");
    assert.match(await p.evaluate("return document.body.innerText"), /Tape the part.*Turn the board over.*Solder each leg.*Leave room.*cool.*remove the tape.*Do not cut legs/);
    assert.deepEqual((await auditPage(p)).map(f => f.detail), []);
    await p.evaluate("setMode('flat'); ST.sel = null; pick('step', flatSteps(planNow()).findIndex(s => s.wire)); return 1");
    await p.is("document.querySelector('.why')?.textContent.includes('Solder the bare end')");
    assert.match(await p.evaluate("return document.querySelector('.why').textContent"), /Solder the bare end to .*right leg of the button.*Let the joint cool.*Push the pin end into the socket for GND of the controller/);
    assert.match(await p.evaluate("return document.querySelector('[data-pal]').textContent"), /Pin to bare wire/);
    assert.deepEqual(await p.all('.ends b'), ['Bare end · Right leg of the button', 'Pin end · GND of the controller']);
    assert.deepEqual((await auditPage(p)).map(f => f.detail), []);
  });
  quiet(p);
};
