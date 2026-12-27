// A new 3D model from an agent: it waits on the page of the part, and the person keeps or deletes it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saveCoverage } from './cdp.mjs';
import { open, quiet, server } from './open.mjs';

const EVERY = JSON.parse(readFileSync(new URL('../models/every-shape.json', import.meta.url), 'utf8'));
export const NEW_MODEL = { do: 'create', kind: 'part', id: 'thing', data: EVERY };
const SIZE = { desktop: 'desktop', phone: 'mobile-portrait' };

export const newModel = size => async t => {
  const url = await server(t), p = await open(url, SIZE[size], true); t.after(async () => { await saveCoverage(p); await p.close(); });
  const saved = async f => { for (let i = 0; i < 200; i++) { const r = (await p.now())('thing'); if (r && f(r)) return r; await new Promise(r => setTimeout(r, 50)); } assert.fail('it is not saved'); };
  const inList = async () => { await p.go('parts'); await p.find('every shape'); await p.is(`[...document.querySelectorAll('#ls a')].some(a => /Every shape/.test(a.innerText))`, 'its row'); return (await p.all('#ls a')).find(x => /Every shape/.test(x)); };
  await p.other(NEW_MODEL, { do: 'add', id: 'thing', more: 2 });

  await t.test('the list says that a new model waits', async () => { assert.match(await inList(), /New model/); });

  await t.test('the page of the part shows it, with its names at the pins', async () => {
    await p.go('/parts/every-shape'); await p.is('is3() && M3.cur?.ready', 'the 3D model');
    assert.match(await p.text('#rows .in'), /New 3D model\. Every kind of thing, for a test\./);
    assert.deepEqual(await p.evaluate(`const s = M3.cur.box.getSize(M3.V(0, 0, 0)); return [Math.round(s.x), Math.round(s.z), M3.pins().map(v => [v.x, v.y, v.z])]`), [61, 40, [[6.27, 8.5, 36], [8.81, 8.5, 36]]]); // As large as its numbers say
    assert.equal(await p.evaluate(`return document.querySelector('#turn').checkVisibility()`), true); // It has a back
    await p.tap('#mode button', 'Flat'); await p.is(`document.querySelector('#flat svg')`); assert.equal(await p.evaluate(`return document.querySelectorAll('#flat .pin').length`), 2); assert.match(await p.text('#flat'), /Every shape <&>/);
    await p.tap('#sides button', 'Bottom'); await p.is('is3()', 'the side from below'); await p.tap('#mode button', '3D');
  });

  await t.test('the letters are there in their own font, also after the page loads again', async () => { // The fonts come after the first picture. A print with a hole was once wiped out when they came
    await p.go('/parts/every-shape'); await p.is('is3() && M3.cur?.ready', 'the 3D model');
    const seen = await p.evaluate(`const l = []; M3.cur.g.traverse(o => { const c = o.material?.map?.image; if (!c?.getContext) return; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 128) n++; l.push([n, o.material.alphaTest]); }); return { l, fonts: ['400 20px "Print narrow"', '700 20px "Print serif slanted"'].map(f => [...document.fonts].some(x => x.status == 'loaded' && f.includes(x.family.replaceAll('"', '')))) }`);
    assert.ok(seen.l.length >= 4); for (const [n, clear] of seen.l) { assert.ok(n > 50, `a print is empty: ${JSON.stringify(seen.l)}`); assert.ok(clear > 0, 'a clear place of a print hides nothing below it'); } assert.ok(seen.fonts[0] && seen.fonts[1], JSON.stringify(seen.fonts));
  });

  await t.test('Delete asks first, and the part stays', async () => {
    await p.tap('#rows .acts button', 'Delete'); await p.is(`document.querySelector('#ask').open`); await p.tap('#ask .b', 'Cancel'); assert.ok((await p.now())('thing').newshape);
    await p.tap('#rows .acts button', 'Delete'); await p.tap('#ask .b', 'Delete'); await saved(r => !r.newshape); await p.is(`!document.querySelector('#rows [data-does=keepModel]') && !isFlat() && !is3()`, 'the page without the model');
    assert.equal((await p.now())('thing').owned, 2);
    await p.tap('#toast button', 'Undo'); await saved(r => r.newshape); await p.is(`document.querySelector('#rows [data-does=keepModel]') && is3()`, 'the model again');
  });

  await t.test('Keep makes it the picture of the part, also in the list', async () => {
    await p.tap('#rows .acts button', 'Keep'); await p.toast(/Every shape has its new 3D model/); const r = await saved(r => r.shape); assert.ok(!r.newshape); assert.deepEqual(r.shape, EVERY.newshape);
    await p.is(`!document.querySelector('#rows [data-does=keepModel]') && is3()`, 'the model that stays');
    await p.evaluate(`document.querySelector('#toast').hidden = true; return 1`); await p.tap('#rows .tabs button', 'Sources'); assert.match(await p.text('#rows [data-k=m3d]'), /3D model\s+A test/);
    const row = await inList(); assert.match(row, /2 owned/); assert.doesNotMatch(row, /New model/);
    assert.equal(await p.evaluate(`return !![...document.querySelectorAll('#ls a')].find(a => /Every shape/.test(a.innerText)).querySelector('svg.art')`), true);
  });

  await t.test('the model goes into a file, and another part takes it from there', async () => {
    const choose = text => p.evaluate(`const click = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { HTMLInputElement.prototype.click = click; const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(text)}], 'model.json', { type: 'application/json' })); this.files = d.files; this.dispatchEvent(new Event('change')); }; return 1`).then(() => p.tap('#rows .un button', 'Use a file'));
    await p.go('/parts/every-shape'); await p.tap('#rows .tabs button', 'Sources'); await p.tap('#rows [data-k=m3d]');
    await p.evaluate(`window.saved = null; const make = URL.createObjectURL; URL.createObjectURL = b => { b.text().then(t => window.saved = [b.name, t]); return make(b); }; HTMLAnchorElement.prototype.click = function () {}; return 1`);
    await p.tap('#rows .un button', 'Save as a file'); await p.is('window.saved', 'the file'); const [name, text] = await p.evaluate('return window.saved'), { from: _, ...shape } = EVERY.newshape;
    assert.equal(name, 'Every-shape.json'); assert.deepEqual(JSON.parse(text), { pinbin: '3D model', format: 1, name: EVERY.name, shape });
    await p.other({ do: 'create', kind: 'part', id: 'bare', data: { name: 'Bare thing', type: EVERY.type, what: 'For a test.' } }, { do: 'add', id: 'bare', more: 1 });
    await p.go('/parts/bare-thing'); await p.tap('#rows .tabs button', 'Sources'); assert.match(await p.text('#rows [data-k=m3d]'), /3D model\s+None/); await p.tap('#rows [data-k=m3d]'); assert.deepEqual(await p.all('#rows .un button'), ['Use a file']);
    await choose('{"a": 1}'); await p.toast(/This file has no 3D model from Pinbin/); assert.ok(!(await p.now())('bare').newshape);
    await choose(JSON.stringify({ ...JSON.parse(text), shape: { ...shape, items: [{ is: 'bomb' }] } })); await p.toast(/^Not saved\. (?!Not saved)/); assert.ok(!(await p.now())('bare').newshape, 'the server checks the file too'); assert.match(p.errors.pop(), /^422 .*api.changes$/);
    await choose(text); await p.toast(/waits for Keep or Delete/); await p.is(`document.querySelector('#rows [data-does=keepModel]') && is3() && M3.cur?.ready`, 'the new model'); assert.match(await p.text('#rows .in'), /Somebody saved this model as “Every shape/);
    const r = (await p.now())('bare'); assert.ok(!r.shape && !r.newshape.pins && r.owned == 1); await p.tap('#rows .acts button', 'Keep'); await p.toast(/has its new 3D model/);
  });

  await t.test('a pin on the back has no name on the front, and a name covers no other name', async () => {
    const pins = Array.from({ length: 9 }, (_, i) => ({ name: `P${i}`, at: [i < 5 ? 2 : 28, 3 + i % 5 * 5, .1], kind: 'sig', side: i < 5 ? 'l' : 'r' })).concat([{ name: 'BACK', at: [8, 8, -1.6], kind: 'pow', side: 'l' }, { name: 'INNER', at: [22, 4, .1], kind: 'oth', side: 'r' }]);
    await p.other({ do: 'create', kind: 'part', id: 'rows', data: { name: 'Two rows', type: 'Boards', what: 'For a test.', pins: pins.map(q => ({ name: q.name })), newshape: { from: { title: 'A test', text: 'Two rows of pins.' }, size: [30, 26], thick: 1.6, view: [0, 1], pins, items: [{ is: 'plate', size: [30, 26], high: 1.6, at: [0, 0, -1.6] }, { is: 'box', side: 'back', size: [2, 2, 1], at: [21, 7] }] } } });
    const row = pins.slice(0, 9).map(q => q.name), choose = n => p.evaluate(`pick('pin', ${n}); return 1`), names = where => `[...document.querySelectorAll('${where} .pin text:not(.ro)')].map(e => e.textContent).sort().join()`;
    const shows = async (where, l) => { const want = [...l].sort().join(); await p.is(`${names(where)} == '${want}'`, want).catch(() => {}); assert.equal(await p.evaluate(`return ${names(where)}`), want); }; // The picture can draw its names one moment later
    await p.go('/parts/two-rows'); await p.is('is3() && M3.cur?.ready', 'the 3D model'); await shows('#over', row);
    await choose(10); await shows('#over', [...row, 'INNER']); await choose(9); await shows('#over', row);
    await p.tap('#mode button', 'Flat'); await p.is(`document.querySelector('#flat svg')`); await shows('#flat', row); await choose(10); await shows('#flat', [...row, 'INNER']);
    // A part with a top-row pin and fewer than 2 pins in one row must not crash when flipped over
    const uneven = [{ name: 'TOP', at: [10, 2, .1], kind: 'pow', side: 't' }, { name: 'L', at: [6, 14, .1], kind: 'gnd', side: 'b' }, { name: 'R', at: [14, 14, .1], kind: 'sig', side: 'b' }];
    await p.other({ do: 'create', kind: 'part', id: 'tri', data: { name: 'Uneven rows', type: 'Boards', what: 'For a test.', pins: uneven.map(q => ({ name: q.name })), newshape: { from: { title: 'A test', text: 'One top pin and two bottom pins.' }, size: [20, 16], thick: 1.6, view: [0, 40], pins: uneven, items: [{ is: 'plate', size: [20, 16], high: 1.6, at: [0, 0, -1.6] }] } } });
    await p.go('/parts/uneven-rows'); await p.is('is3() && M3.cur?.ready', 'uneven 3D model');
    await p.evaluate(`M3.over2(); M3.render(); return 1`); await shows('#over', ['TOP', 'L', 'R']);
    // Long downward header pins in alternating left/right order still show on 3D, Flat Top, and Flat Bottom (matching Flat Top size), and prints never pull forward by slope
    const alt = Array.from({ length: 10 }, (_, i) => ({ name: `H${i}`, at: [i % 2 ? 26 : 2, 4 + Math.floor(i / 2) * 4, -10], kind: 'sig', side: i % 2 ? 'r' : 'l' })).concat([{ name: 'BTN', at: [20, 22, 2.2], kind: 'oth', side: 'b' }]);
    await p.other({ do: 'create', kind: 'part', id: 'hdrs', data: { name: 'Down headers', type: 'Boards', what: 'For a test.', pins: alt.map(q => ({ name: q.name, role: 'Signal' })), newshape: { from: { title: 'A test', text: 'Downward header pins.' }, size: [28, 26], thick: 1.6, view: [20, 35], pins: alt, items: [{ is: 'plate', size: [28, 26], high: 1.6, at: [0, 0, -1.6] }, { is: 'pin', to: 'down', long: 10, every: alt.slice(0, 10).map(q => [q.at[0], q.at[1], 0]) }, { is: 'box', size: [3, 3, 2.2], at: [18.5, 20.5, 0] }, { is: 'print', size: [28, 26], at: [0, 0, 0], marks: [['dot', 14, 13, 1]] }] } } });
    await p.go('/parts/down-headers'); await p.is('is3() && M3.cur?.ready', 'down-headers 3D');
    assert.deepEqual(await p.evaluate(`let m; M3.cur.g.traverse(o => { if (o.material?.map) m = o.material; }); return [m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits]`), [true, 0, -2]);
    if (size != 'phone') {
      await shows('#over', alt.map(q => q.name));
      // Clicking directly on a tilted downward header pin dot selects that exact pin, not one above it
      const dot = await p.evaluate(`const c = document.querySelectorAll('#over .pin circle')[4].getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2, document.querySelectorAll('#over .pin text:not(.ro)')[4].textContent]`);
      for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: dot[0], y: dot[1], button: 'left', clickCount: 1 });
      await p.is(`document.querySelector('#over .pin.on text:not(.ro)')?.textContent == ${JSON.stringify(dot[2])}`, 'exact 3D pin hit');
      await p.tap('#mode button', 'Flat'); await p.is(`document.querySelector('#flat svg')`); await shows('#flat', alt.map(q => q.name));
      const topH = await p.evaluate(`return document.querySelector('#flat svg > g').getBoundingClientRect().height`);
      await p.tap('#sides button', 'Bottom'); await p.is('is3() && M3.cur?.flat'); await shows('#over', alt.slice(0, 10).map(q => q.name));
      const botH = await p.evaluate(`const b = M3.cur.box, ys = [b.min.x, b.max.x].flatMap(x => [b.min.z, b.max.z].map(z => (1 - M3.V(x, 0, z).project(M3.camera).y) / 2 * view.clientHeight)); return Math.max(...ys) - Math.min(...ys)`);
      assert.ok(Math.abs(topH - botH) / botH < .1, `Flat Top (${topH}) matches Flat Bottom (${botH})`);
    }
  });

  await t.test('the part goes away while its page is open on another device', async () => { await p.go('/parts/every-shape'); const { rev } = (await p.now())('thing'); await p.other({ do: 'remove', id: 'thing', rev }); await p.evaluate('news(); return 1'); await p.is(`!document.querySelector('h1') || document.querySelector('h1').innerText != 'Every shape'`); });
  quiet(p);
};
