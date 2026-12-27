// The picture of a step with a wire: the wire hangs above its two empty holes, nothing hides them, and each name is easy to read. Also while the view turns
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { RECORDS } from './boards.mjs';
import { saveCoverage } from './cdp.mjs';
import { open, quiet, server } from './open.mjs';

const CALM = { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, PROJECTS = ['light', 'far1', 'lightw', 'far1l'];
// The names in the picture: the point, the end of the line, the box and the words
export const NAMES = `(() => [...document.querySelectorAll('#over .tag')].filter(g => g.querySelector('path')).map(g => { const d = g.querySelector('path').getAttribute('d').match(/-?[\\d.]+/g).map(Number), f = a => +g.querySelector('rect').getAttribute(a); return { at: d.slice(0, 2), e: d.slice(2), b: [f('x'), f('y'), f('width')], w: f('width'), t: g.textContent }; }))()`;
// Turns the view in small steps, and says what is wrong with the names on the way. It uses only what stands in the picture
export const turned = (first, every) => `const bad = [], S = flatSteps(planNow()), legs = () => [...document.querySelectorAll('#over .rg .th.hl')].map(e => e.getAttribute('d').match(/-?[\\d.]+/g).map(Number)).filter(n => n.length == 4).map(n => [n.slice(0, 2), n.slice(2)]); let n = 0;
  for (let k = ${first}; k < S.length; k += ${every}) { if (!S[k].pts && !S[k].wire) continue; ST.sel = null; pick('step', k); M3.render();
    for (let i = 0; i < 36; i++) { if (i) M3.turn(18, i % 12 < 6 ? 6 : -6); M3.render(); const l = ${NAMES}, L = legs(); n += l.length;
      l.forEach((p, a) => { if (L.some(([u, v]) => through(u, v, p.b))) bad.push(S[k].t + ', ' + i + ': a leg goes through ' + p.t); l.slice(a + 1).forEach(q => { if (cross(p.at, p.e, q.at, q.e)) bad.push(S[k].t + ', ' + i + ': the lines of ' + p.t + ' and ' + q.t); if (Math.min(p.b[0] + p.w, q.b[0] + q.w) > Math.max(p.b[0], q.b[0]) && Math.abs(p.b[1] - q.b[1]) < 28) bad.push(S[k].t + ', ' + i + ': ' + p.t + ' covers ' + q.t); }); });
    } M3.reset(); } return [n, bad]`;

export const wiring = size => async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pinbin-wiring-')), file = path.join(dir, 'boards.json'); writeFileSync(file, JSON.stringify(RECORDS)); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const url = await server(t, file), profile = size == 'desktop' ? 'desktop' : 'mobile-portrait', p = await open(url, profile, true); t.after(async () => { await saveCoverage(p); await p.close(); });
  await p.send('Emulation.setEmulatedMedia', CALM); const start = async id => { await p.go('project-' + id); await p.evaluate(`setMode('3d'); ST.sel = null; pick('step', 1); return 1`); await p.is('is3() && M3.cur?.ready'); };

  for (const id of PROJECTS) await t.test(`each wire of ${id} hangs above two holes that everybody can see`, async () => {
    await start(id);
    const l = await p.evaluate(`const pr = planNow(), S = flatSteps(pr), out = [], on = (o, k) => { let y = false; o.traverse(m => { y ||= m.isMesh && m.layers.isEnabled(k); }); return y; }, high = id => { const b = new THREE.Box3().setFromObject(M3.cur.it.find(o => o.userData.id == id)); return [b.min.y, b.max.y]; };
      for (let k = 0; k < S.length; k++) { const id = S[k].wire; if (!id) continue; const w = pr.wires().find(w => w.id == id); ST.sel = null; pick('wire', pr.wires().indexOf(w)); const low = high(id); ST.sel = null; pick('step', k); M3.render();
        const at = [w.a, w.b].map(c => M3.V(...P3[pr.id](c))), it = M3.cur.it, over = M3.before(at, it.filter(o => o.visible && o.userData.id != 'bread').map(o => o.userData.id)), clear = it.filter(o => o.visible && on(o, 1)).map(o => o.userData.id), wires = it.filter(o => o.visible && o.userData.k == 'wire' && o.userData.id != id).map(o => o.userData.id);
        out.push({ t: S[k].t, up: high(id).map((v, i) => v - low[i]), own: over.includes(id), hidden: over.filter(o => clear.includes(o)), board: clear.includes('bread'), wire: clear.includes(id), earlier: wires.filter(o => clear.includes(o)), main: it.some(o => o.userData.id == pr.main.id && (on(o, 1) || on(o, 3))), open: on(it.find(o => o.userData.id == pr.main.id), 3) == over.includes(pr.main.id) && !!M3.cur.open == over.includes(pr.main.id), glass: M3.cur.glass, names: ${NAMES}.map(n => n.t), inside: ${NAMES}.every(({ at: [x, y] }) => x > 8 && y > 8 && x < view.clientWidth - room() - 8 && y < view.clientHeight - 8), pins: w.pins, lines: document.querySelectorAll('#over .th.hl').length });
      } return out`);
    assert.ok(l.length > 4, `${l.length} wires`); assert.ok(l.some(s => s.pins.some(Boolean)));
    for (const s of l) {
      assert.ok(s.up.every(v => Math.abs(v - 14) < .01), `${s.t}: ${s.up}`); assert.deepEqual([s.own, s.hidden, s.board, s.wire, s.earlier, s.main, s.open, s.glass, s.inside, s.lines], [false, [], true, true, [], true, true, true, true, 2], s.t);
      assert.equal(s.names.length, 2, s.t); s.pins.forEach(n => n && assert.ok(s.names.some(t => t.endsWith(' · ' + n)), `${s.t}: ${s.names} without ${n}`));
    }
  });

  await t.test('the names stay apart while the view turns', async () => {
    for (const [i, id] of PROJECTS.entries()) { await start(id); const [n, bad] = await p.evaluate(turned(i % 2, 2)); assert.ok(n > 300, `${n} names`); assert.deepEqual(bad, [], id); }
  });

  await t.test('a name follows its hole, slides to its place, and then the picture rests', async () => {
    await start('light'); await p.send('Emulation.setEmulatedMedia', { features: [] });
    const r = await p.evaluate(`const wait = ms => new Promise(r => setTimeout(r, ms)), S = flatSteps(planNow()), at = () => JSON.stringify(${NAMES}); ST.sel = null; pick('step', S.findIndex(s => s.wire)); await wait(900); const home = at(); let n = 0; new MutationObserver(() => n++).observe(document.querySelector('#over'), { childList: true });
      M3.turn(-300, 0); await wait(1200); const there = at(), a = n; await wait(400); const still = n - a; M3.turn(-900, 0); M3.pan(3000, 0); await wait(900); const gone = ${NAMES}.length; document.querySelector('#home, [data-home]'); resetScene(); await wait(1200); return { away: home != there, still, gone, back: home == at() }`);
    assert.deepEqual(r, { away: true, still: 0, gone: 0, back: true }); await p.send('Emulation.setEmulatedMedia', CALM);
  });

  await t.test('the flat drawing and the side views', async () => {
    await start('light'); const wire = `flatSteps(planNow()).findLastIndex(s => s.wire)`;
    const r = await p.evaluate(`const wait = () => new Promise(r => setTimeout(r, 250)); ST.sel = null; pick('step', ${wire}); setMode('flat'); await wait(); const pr = planNow(), w = wireNow(), v = document.querySelector('#view').getBoundingClientRect(), o = document.querySelector('#flat [data-w="' + w.id + '"]').getBoundingClientRect();
      const names = ${NAMES}, dim = [...document.querySelectorAll('#flat [data-w]')].filter(e => e.closest('.dim')).map(e => e.dataset.w), all = [...document.querySelectorAll('#flat [data-w]')].map(e => e.dataset.w);
      return { near: names.every(n => n.at[0] > o.left - v.left - 4 && n.at[0] < o.right - v.left + 4 && n.at[1] > o.top - v.top - 4 && n.at[1] < o.bottom - v.top + 4), names: names.length, clear: all.filter(i => !dim.includes(i) && i != w.id), dim: dim.length, bread: !document.querySelector('#flat [data-i="' + pr.main.id + '"]').closest('.dim') }`);
    assert.deepEqual([r.near, r.names, r.clear, r.bread], [true, 2, [], true], JSON.stringify(r)); assert.ok(r.dim > 0, 'the wires of the steps before it are light');
    for (const face of ['front', 'left']) { await p.tap(`[data-side=${face}]`); await p.is(`M3.cur?.flat && document.querySelectorAll('#over .tag').length == 2`, face); assert.equal(await p.evaluate(`M3.render(); return document.querySelectorAll('#over .th').length`), 0, 'here the wire stands in its holes'); assert.equal(await p.evaluate(`return /NaN|Infinity/.test(document.querySelector('#over .rg').innerHTML)`), false, `${face} rings stay finite`); }
    await p.evaluate(`setMode('3d'); return 1`); await p.is(`document.querySelectorAll('#over .th.hl').length == 2`);
  });

  await t.test('a name has two colors that stay the same, so it shows on white and on black', async () => {
    const look = theme => p.evaluate(`document.documentElement.dataset.theme = '${theme}'; const c = (s, k) => getComputedStyle(document.querySelector('#over .tag ' + s))[k]; return [c('rect', 'fill'), c('rect', 'stroke'), c('text', 'fill'), c('path.hl', 'stroke'), c('path:not(.hl)', 'stroke')]`);
    const dark = 'rgb(22, 22, 22)', white = 'rgb(255, 255, 255)'; for (const theme of ['light', 'dark']) assert.deepEqual(await look(theme), [dark, white, white, white, dark], theme);
  });
  quiet(p);

  if (size == 'desktop') await t.test('the wires of the steps before it lie over the board like glass, and the main board has an opening', async () => {
    const q = await open(url, profile, 'painted'); t.after(async () => { await saveCoverage(q); await q.close(); }); await q.send('Emulation.setEmulatedMedia', CALM); await q.go('project-light'); await q.is('is3() && M3.cur?.ready');
    const r = await q.evaluate(`const pr = planNow(), S = flatSteps(pr), W = pr.wires(), cv = document.querySelector('#view canvas'), pic = () => { M3.render(); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }, far = (a, b) => { let n = 0, sum = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d > 24) { n++; sum += d; } } return [n, n && Math.round(sum / n)]; };
      ST.sel = null; pick('step', S.findLastIndex(s => s.wire)); const glass = pic(), it = M3.cur.it.filter(o => o.visible && o.userData.k == 'wire' && o.userData.id != wireNow().id); it.forEach(o => { o.visible = false; }); const none = pic(); it.forEach(o => { o.visible = true; });
      const k = S.findIndex((s, i) => { if (!s.wire) return false; ST.sel = null; pick('step', i); return !!M3.cur.open; }), a = k >= 0 && pic(); M3.cur.open = []; const b = k >= 0 && pic(); return { glass: far(glass, none), k, open: k >= 0 && far(a, b) }`);
    assert.ok(r.glass[0] > 500 && r.glass[1] < 300, `the wires show, and the board shows through them: ${r.glass}`); assert.ok(r.k >= 0, 'a wire goes into a hole that the board covers'); assert.ok(r.open[0] > 40 && r.open[0] < 4000, `only a small opening: ${r.open}`); quiet(q);
  });
};
