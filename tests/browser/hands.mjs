// The picture follows the hand: real drags, pinches, wheel turns, keys and taps, and not only the functions behind them.
// On 24 December 2026, no model could be moved for some hours: nothing listened to the hand anymore, and no test saw it.
import assert from 'node:assert/strict';
import { saveCoverage } from './cdp.mjs';
import { open, quiet, server, wait } from './open.mjs';

export const hands = size => async t => {
  const phone = size == 'phone', url = await server(t, 'projects'), start1 = async () => { const p = await open(url, phone ? 'mobile-portrait' : 'desktop', true); t.after(async () => { await saveCoverage(p); await p.close(); }); return p; };
  let p = await start1();
  const box = () => p.evaluate(`const b = view.getBoundingClientRect(); return [b.x, b.y, b.width - room(), b.height]`), eye = () => p.evaluate(`const e = M3.eye; return { a: e.a, p: e.p, d: e.d, at: [e.at.x, e.at.y, e.at.z] }`);
  const touch = (type, points) => p.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }), mouse = (type, [x, y], button = 'left', modifiers = 0) => p.send('Input.dispatchMouseEvent', { type, x, y, button, buttons: type == 'mouseReleased' ? 0 : button == 'left' ? 1 : 2, clickCount: 1, modifiers });
  // One finger, or the mouse. by: how far it goes
  const drag = async (by, button, modifiers) => {
    const [x, y, w, h] = await box(), at = i => [x + w / 2 + by[0] * i / 8, y + h / 2 + by[1] * i / 8];
    if (phone) { await touch('touchStart', [at(0)]); for (let i = 1; i <= 8; i++) await touch('touchMove', [at(i)]); await wait(120); await touch('touchMove', [at(8)]); await touch('touchEnd', []); } // The finger stops before it lifts. After a fast flick, Chrome ignores the next tap for a moment
    else { await mouse('mousePressed', at(0), button, modifiers); for (let i = 1; i <= 8; i++) await mouse('mouseMoved', at(i), button, modifiers); await mouse('mouseReleased', at(8), button, modifiers); }
    await wait(60);
  };
  const two = async (from, to, by = [0, 0]) => { const [x, y, w, h] = await box(), at = i => { const d = (from + (to - from) * i / 8) / 2, c = [x + w / 2 + by[0] * i / 8, y + h / 2 + by[1] * i / 8]; return [[c[0] - d, c[1]], [c[0] + d, c[1]]]; }; await touch('touchStart', at(0)); for (let i = 1; i <= 8; i++) await touch('touchMove', at(i)); await touch('touchEnd', []); await wait(60); };
  const tapAt = async ([x, y]) => { if (phone) { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); } else { await mouse('mousePressed', [x, y]); await mouse('mouseReleased', [x, y]); } await wait(60); };
  // On GitHub's computer, after two fingers, Chrome often sends no touch at all to the next pages, only the clicks. No page can change that. So each test with two fingers is the last one in its browser, and each page tries one finger first
  const ready = async page => {
    for (let i = 0; i < 4; i++) {
      await load(page); if (!phone) return;
      const [x, y, w, h] = await box(); await touch('touchStart', [[x + w / 2, y + h / 2]]); await touch('touchCancel', []); await wait(100);
      if (await p.evaluate(`const n = TOUCHED.length; TOUCHED.length = 0; return n`)) return;
    }
    throw Error(`no finger arrives at ${page}`);
  };
  const load = page => p.go(page).then(() => p.is(`is3() && M3.cur?.ready && !view.classList.contains('soon')`, 'the 3D model')).then(() => p.evaluate(`window.TOUCHED = []; for (const e of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(e, x => TOUCHED.push(e + ' on ' + (x.target.id || x.target.tagName) + ' at ' + [x.clientX, x.clientY].map(Math.round)), true); return 1`)), chosen = () => p.evaluate(`return ST.sel?.join() || ''`), start = () => p.evaluate(`return document.querySelector('#reset').ariaDisabled`), near = (a, b, d = .02) => assert.ok(Math.abs(a - b) < d, `${a} and ${b}`);

  // A failure says what the page felt
  const felt = async (ok, what) => { try { await ok(); } catch (e) { throw Error(`${what}: ${e.message} The page felt: ${await p.evaluate(`return TOUCHED.join(', ') || 'nothing'`)}`); } };
  for (const page of ['part-board-a', 'project-night', 'project-meter']) await t.test(`${page}: a drag turns the model, and Reset brings it back`, async () => {
    await ready(page); const was = await eye(), sel = await chosen(); assert.equal(await start(), 'true');
    await drag([80, 24]); const now = await eye(); assert.ok(was.a - now.a > .4, `it turned by ${was.a - now.a}`); assert.ok(was.p - now.p > .1); assert.equal(now.d, was.d); // To the right turns it to the right
    assert.equal(await chosen(), sel, 'a drag chooses nothing'); await p.is(`document.querySelector('#reset').ariaDisabled == 'false'`);
    await drag([-80, 0]); assert.ok((await eye()).a > now.a + .4); await p.tap('#reset'); await p.is(`document.querySelector('#reset').ariaDisabled == 'true'`); await p.is(`Math.abs(M3.eye.a - ${was.a}) < .01 && Math.abs(M3.eye.p - ${was.p}) < .01`);
  });

  await t.test('Turn glides smoothly on a part and after dragging a project', async () => {
    for (const [page, move] of [['part-board-a', false], ['project-meter', true]]) {
      await ready(page);
      if (move) await drag([60, 20]);
      const before = await eye(), goal = Math.PI - before.p;
      await p.evaluate(`document.querySelector('#turn').click(); return 1`);
      const mid = await p.evaluate(`return [M3.under(), M3.eye.p]`);
      assert.equal(mid[0], true, `${page}: under flips immediately`);
      assert.ok(Math.abs(mid[1] - before.p) < Math.abs(goal - before.p) * .5, `${page}: turn starts from the current angle instead of jumping`);
      await p.is(`Math.abs(M3.eye.p - ${goal}) < .02`, `${page}: turn finishes on the other side`);
      await p.tap('#reset'); await p.is(`document.querySelector('#reset').ariaDisabled == 'true'`);
    }
  });

  await t.test('a tap chooses what is under the finger', async () => {
    const find = js => p.evaluate(`const b = view.getBoundingClientRect(); for (let y = 30; y < b.height - 10; y += 6) for (let x = 20; x < b.width - room() - 20; x += 6) { const f = ${js}; if (f) return [[b.x + x, b.y + y], f]; }`);
    await ready('part-board-a'); const [at, pin] = await find(`(i => i >= 0 && 'pin,' + i)(M3.near(x, y, 4))`); await tapAt(at); await felt(() => p.is(`ST.sel?.join() == '${pin}'`), `a tap at ${at}`);
    await ready('project-night'); const [on, id] = await find(`(o => o?.k == 'obj' && o.id == 'ldr' && o.id)(M3.at(x, y))`); await tapAt(on); await felt(() => p.is(`ST.sel?.join() == 'obj,${id}'`), `a tap at ${on}`);
  });

  await t.test('the flat picture: closer first, and then a drag moves it', async () => {
    await ready('part-board-a'); await p.tap('#mode [data-mode=flat]'); await p.is(`isFlat() && document.querySelector('#flat svg')`); const at = () => p.evaluate(`return [VIEW.x, VIEW.y, VIEW.k]`);
    const was = await at(); await drag([60, 20]); assert.deepEqual(await at(), was, 'all of it is in the picture already');
    if (phone) await two(80, 200); else await p.tap('[data-z=".77"]'); const big = await at(); await felt(() => assert.ok(big[2] > was[2]), 'closer'); await drag([60, 20]); const now = await at(); near(now[0] - big[0], 52.5, 9); near(now[1] - big[1], 17.5, 4); // The first 7 pixels only decide if it is a tap
  });
  quiet(p); p = await start1();

  await t.test(phone ? 'two fingers move the model and change its size' : 'the wheel, the right button and the arrow keys', async () => {
    await ready('part-board-a'); const was = await eye(), far = (a, b) => Math.hypot(...a.at.map((v, i) => v - b.at[i]));
    if (phone) {
      await two(80, 200); const big = await eye(); assert.ok(big.d < was.d * .7, 'apart: closer'); assert.equal(big.a, was.a); await two(200, 80); assert.ok((await eye()).d > big.d * 1.4, 'together: farther');
      const at = await eye(); await two(120, 120, [60, 20]); const moved = await eye(); assert.ok(far(moved, at) > 1); assert.equal(moved.a, at.a); near(moved.d, at.d, at.d * .02);
    } else {
      const [x, y, w, h] = await box(), wheel = deltaY => p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x + w / 2, y: y + h / 2, deltaX: 0, deltaY });
      await wheel(-60); await p.is(`M3.eye.d < ${was.d * .9}`); const big = await eye(); await wheel(60); await p.is(`M3.eye.d > ${big.d * 1.1}`); assert.equal((await eye()).a, was.a);
      for (const [button, modifiers] of [['right', 0], ['left', 8]]) { const at = await eye(); await drag([60, 20], button, modifiers); const moved = await eye(); assert.ok(far(moved, at) > 1); assert.equal(moved.a, at.a); } // 8: with Shift
      await p.evaluate(`view.focus(); return 1`); const at = await eye(); await p.key('ArrowRight'); assert.ok((await eye()).a < at.a); await p.key('ArrowUp'); assert.ok((await eye()).p > at.p);
    }
  });

  quiet(p);
};
