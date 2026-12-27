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

// A draft that brings its own main board: no other record knows this board yet
{ const fresh = v => JSON.parse(JSON.stringify(v).replaceAll('"slim"', '"fresh"')), show = fresh({ ...M.LIGHT, plan: PLANS['LIGHT slim'] }), { id, rev, owned, ...part } = { ...M.parts[0], id: 'fresh', name: 'Fresh board' }, { id: _id, plan: _plan, ...project } = show; delete show.id;
  RECORDS.draft = [{ id: 'draft-7', project: 'fresh-light', say: 'A light with a new board', show, parts: [{ ...part, id, rev, owned: 0 }], actions: [{ do: 'create', kind: 'part', id, data: part }, { do: 'create', kind: 'project', id: 'fresh-light', data: project }] }]; }
const wideBoard = board => board == 'wide'; // USB-C. The slim one has Micro-USB
export const boards = size => async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pinbin-boards-')), file = path.join(dir, 'boards.json'); writeFileSync(file, JSON.stringify(RECORDS)); t.after(() => rmSync(dir, { recursive: true, force: true }));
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
  quiet(p);
};
