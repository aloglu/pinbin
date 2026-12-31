// Ways through Pinbin, as a person goes them: into a page, further on, and back. Every way ends where the person expects to be.
// A single screen can be right while the way between two screens is wrong, so these tests never open a page by its address unless the address is what they test.
import assert from 'node:assert/strict';
import { saveCoverage } from './cdp.mjs';
import { open, PAGE_READY, quiet, server } from './open.mjs';

const J = JSON.stringify, SIZE = { desktop: [1440, 900], phone: [390, 664], sideways: [844, 390] };

// What the person sees now
const SCREEN = `const see = e => !!e?.checkVisibility(), t = e => e?.innerText.replaceAll('\\u00a0', ' ').trim(), $1 = s => document.querySelector(s), ls = $1('#ls'), box = ls.getBoundingClientRect();
  const rows = [...document.querySelectorAll('#ls li')].filter(e => { const b = e.getBoundingClientRect(); return b.bottom > box.top + 1 && b.top < box.bottom - 1; });
  const high = rows.reduce((a, e) => a + e.getBoundingClientRect().height, 0), full = Math.min($1('#ls ul').offsetHeight - ls.scrollTop, ls.clientHeight), unfold = $1('#rows .r[aria-expanded=true]');
  return { list: see(ls) ? see($1('#find')) && t($1('#hits')) || (t($1('#bar [aria-current=true]')) ?? '') : null, holes: see(ls) && !LSEMPTY() && high < full - 2 ? 'the list ends after ' + high + ' of ' + full + ' pixels' : '', top: see(ls) ? Math.round(ls.scrollTop) : null,
    query: $1('#find').value, page: [...document.querySelectorAll('h1')].filter(see).map(e => { const f = e.querySelector('input'); return f ? f.value || f.placeholder : t(e); }).join(' + ') || null, step: see($1('.at')) ? +/\\d+/.exec(t($1('.at span')))[0] : null, row: see(unfold) ? unfold.dataset.k + ' ' + unfold.dataset.i : null,
    hash: ST.here, url: location.pathname, at: history.state?.n };`.replace('!LSEMPTY()', "!$1('#ls .none0')");

export async function person(t, size) {
  const p = await open(await server(t, 'projects', 'draft'), { desktop: 'desktop', phone: 'mobile-portrait', sideways: 'mobile-landscape' }[size]), [width, height] = SIZE[size], phone = size != 'desktop';
  t.after(async () => { await saveCoverage(p); await p.close(); });
  await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
  const drawn = `await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return 1`; // The list fills itself in the first picture after a jump, and a slow computer draws that picture late
  const still = async () => { let a = '', b, n = 0; for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 50)); await p.evaluate(drawn); await p.is(PAGE_READY); b = J(await p.evaluate(SCREEN)) + await p.evaluate(`return [scroller()?.scrollTop, gliding()]`); n = a == b && !b.endsWith('true') ? n + 1 : 0; if (n > 1) return; a = b; } }; // Until nothing moves any more
  const seen = async () => { await still(); const s = await p.evaluate(SCREEN); assert.equal(s.holes, ''); assert.ok(s.list !== null || s.page || await p.evaluate(`return document.querySelector('#rows').checkVisibility()`), 'an empty screen'); if (!phone) assert.ok(s.list !== null && s.page, 'the list or the details are gone'); return s; };
  const same = (a, b, what) => { const cut = ({ at, holes, ...x }) => x; assert.deepEqual(cut(a), cut(b), what); };
  const back = async () => { await p.evaluate(`history.back(); return 1`); return seen(); }, forward = async () => { await p.evaluate(`history.forward(); return 1`); return seen(); };
  const arrow = async () => { await p.tap('[data-back]'); return seen(); }; // The arrow on the screen
  const press = async (...a) => { await p.tap(...a); return seen(); };
  const start = async (h = '', row) => { await p.go(h); if (row) await p.evaluate(`document.querySelector('#ls a[data-page="${row}"]').scrollIntoView({ block: 'nearest' }); return 1`); return seen(); }; // row: this one will be pressed, so it must be on the screen
  const far = async y => { await p.evaluate(`document.querySelector('#ls').scrollTop = ${y}; return 1`); return seen(); };
  const rowAt = n => p.evaluate(`const b = document.querySelector('#ls').getBoundingClientRect(); return [...document.querySelectorAll('#ls a.r')].filter(e => { const r = e.getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom; })[${n}].dataset.page`); // A row that is on the screen
  return { p, phone, seen, same, back, forward, arrow, press, start, far, rowAt, still };
}

export const ways = size => async t => {
  const { p, phone, seen, same, back, forward, arrow, press, start, far, rowAt } = await person(t, size), top = () => p.evaluate(`return document.querySelector('#rows .sc').getBoundingClientRect().top`);

  await t.test('from far down the list into a part, and back to the same place', async () => {
    await start(); const list = await far(1500), href = await rowAt(1);
    const part = await press(`#ls a[data-page="${href}"]`); assert.equal(part.hash, href); assert.equal(part.url, await p.evaluate(`return urlOf('${href}')`)); assert.ok(part.page);
    if (phone) assert.equal(part.list, null); else same({ ...part, page: list.page, hash: list.hash, url: list.url }, list, 'the list stays as it was');
    same(await back(), list, 'Back of the browser'); same(await forward(), part, 'Forward');
    if (phone) { same(await arrow(), list, 'the arrow'); assert.equal((await seen()).at, list.at, 'the arrow goes back, it does not add a page'); }
  });

  await t.test('each list, and back through all of them', async () => {
    const l = [await start()]; for (const h of ['projects', 'to-buy', 'settings', 'parts']) l.push(await press(`#bar a[data-page="${h}"]`));
    assert.deepEqual(l.slice(1).map(s => s.list), ['Projects', 'To Buy', '', 'Parts']);
    for (let i = l.length - 2; i >= 0; i--) same(await back(), l[i], `back to list ${i}`);
  });

  await t.test('a page of Settings, a part from it, and back', async () => {
    await start('parts'); const before = phone ? null : await press('#ls a[data-page="part-ledr"]'), set = await press('#bar a[data-page="settings"]'); assert.deepEqual([set.url, set.page], ['/settings', phone ? null : before.page], 'the page stays until the person chooses a line');
    const places = await press('#ls a[data-page="set-storage"]'); assert.deepEqual([places.url, places.page], ['/settings/storage', 'Storage']); same(await back(), set, 'Back to the list'); same(await forward(), places, 'Forward');
    if (phone) { same(await arrow(), set, 'the arrow'); assert.equal((await seen()).at, set.at, 'it does not add a page'); }
    await press('#ls a[data-page="set-incomplete"]'); await press('[data-gap="no-photo"]'); await p.evaluate(`scroller().scrollTop = 300; return 1`); const list = await seen(), y = () => p.evaluate(`return Math.round(scroller().scrollTop)`), at = await y(); assert.equal(at, 300); assert.equal(list.url, '/settings/no-photo');
    const row = await p.evaluate(`return [...document.querySelectorAll('#rows a[data-page^=part-]')].find(e => { const r = e.getBoundingClientRect(); return r.top >= 200 && r.bottom <= innerHeight && e.dataset.page != 'part-ledr'; }).dataset.page`), part = await press(`#rows a[data-page="${row}"]`); assert.equal(part.hash, row);
    if (!phone) { assert.equal(await p.evaluate(`return document.querySelector('.gear').getAttribute('aria-current') + document.querySelector('#ls a[aria-current=true]').dataset.page`), 'trueset-incomplete', 'the list of Settings stays'); assert.equal(await p.evaluate(`return document.querySelector('#main').checkVisibility()`), true, 'the picture is there'); }
    same(await arrow(), list, 'the arrow'); assert.equal(await y(), at, 'the same place on the page'); same(await forward(), part, 'Forward'); same(await back(), list, 'Back'); assert.equal(await y(), at);
    if (!phone) { const parts = await press('#bar a[data-page="parts"]'); assert.equal(parts.page, before.page, 'the part from before Settings comes back'); same(await back(), list, 'Back into Settings');
      await press('#bar a[data-page="settings"]'); assert.equal((await seen()).page, 'Incomplete', 'the button leaves an open page of Settings as it is');
      const typed = await start('settings'); assert.notEqual(typed.page, 'Incomplete'); assert.equal(await p.evaluate(`return document.querySelector('#main').checkVisibility()`), true, 'a part stands beside the list'); }
  });

  await t.test('a project, its steps, and back', async () => {
    const list = await start('projects', 'project-night'), project = await press('#ls a[data-page="project-night"]'); assert.equal(project.page, 'Night light');
    let s = await press('#rows [data-start]'); assert.equal(s.step, 1); s = await press('#rows [aria-label="Next step"]'); s = await press('#rows [aria-label="Next step"]'); assert.equal(s.step, 3);
    s = await back(); assert.deepEqual([s.step, s.page, s.hash], [null, 'Night light', 'project-night'], 'Back leaves the steps, not the project');
    s = await forward(); assert.equal(s.step, 3, 'Forward opens the same step');
    s = await press('#rows [data-home]'); assert.deepEqual([s.step, s.page], [null, 'Night light']); assert.equal(s.at, project.at, '“All steps” goes back too');
    if (phone) { await press('#rows [data-start]'); assert.equal((await arrow()).step, null, 'the arrow leaves the steps'); same(await arrow(), list, 'and then the project'); } else same(await back(), { ...list }, 'the list');
  });

  await t.test('a step, a wire in the picture, and back to the step', async () => {
    await start('projects'); await press('#ls a[data-page="project-night"]'); await press('#rows [data-start]'); await press('#rows [aria-label="Next step"]');
    await p.evaluate(`tapScene('wire', planNow().wires()[2].id); return 1`); let s = await seen(); assert.deepEqual([s.step, s.row], [null, 'wire 2']);
    assert.equal((await back()).step, 2); assert.equal((await back()).step, null);
  });

  await t.test('from a project into a part, further on, and back the same way', async () => {
    const list = await start('projects', 'project-night'); await press('#ls a[data-page="project-night"]'); await press('[data-tab=Parts]'); const row = await press('#rows [data-k=obj][data-i=ldr]'); assert.equal(row.row, 'obj ldr');
    const part = await press('#rows .un button', 'Open part'); assert.equal(part.hash, 'part-ldr'); if (!phone) assert.deepEqual([part.list, part.top], [row.list, row.top], 'the list stays');
    await press('[data-tab=Similar]'); const next = await press('#rows .sc a.r[data-page^="part-"]'); assert.notEqual(next.page, part.page);
    assert.equal((await arrow()).page, part.page); same(await arrow(), row, 'the same row is open'); if (phone) same(await arrow(), list); else same(await back(), list);
  });

  await t.test('search, a result, and back to the results', async () => {
    await start('projects'); await p.find('led'); const found = await seen(); assert.match(found.list, /results$/);
    const part = await press('#ls a[data-page="part-ledr"]'); assert.equal(part.page.replace(/,.*/, ''), 'Red LED');
    if (phone) { assert.equal(part.query, ''); same(await arrow(), found, 'the results are still there'); } else { assert.deepEqual([part.list, part.query], [found.list, 'led'], 'the results stay'); await press('#ls a[data-page="part-ledy"]'); assert.equal((await back()).page, part.page); assert.equal((await seen()).query, 'led'); }
    const s = await press('#clr'); assert.equal(s.query, ''); assert.equal(s.list, 'Projects');
  });

  await t.test('search from an open page', async () => {
    await start('parts'); await press('#ls a[data-page="part-uno"]'); await p.find('led'); const found = await seen(); assert.match(found.list, /results$/);
    await press('#ls a[data-page="part-ledr"]'); const s = await back(); if (phone) same(s, found); else assert.deepEqual([s.page, s.query], [found.page, 'led']);
    await press('#clr'); assert.equal(await p.evaluate(`return document.querySelector('h1').textContent`), 'Arduino Uno');
    if (phone) { await p.find('uno'); assert.equal((await press('#ls a[data-page="part-uno"]')).page, 'Arduino Uno', 'the page that is open already'); }
  });

  await t.test('To Buy, its part, and back. A removed row leaves its page', async () => {
    const list = await start('to-buy', 'buy-buy-4'), row = await press('#ls a[data-page="buy-buy-4"]'), part = await press('#rows a.go'); assert.equal(part.hash, 'part-screw-3');
    same(await arrow(), row); if (phone) { same(await arrow(), list); await press('#ls a[data-page="buy-buy-4"]'); }
    await p.tap('#rows [data-does=remove]'); await p.tap('#ask button', 'Remove'); await p.toast(/off the list/); const s = await seen(); assert.equal(s.list, 'To Buy'); if (phone) assert.equal(s.at, list.at); else assert.ok(s.page);
    await p.tap('#toast button', 'Undo'); await p.toast(/Undone/);
  });

  await t.test('a page that was opened by its address', async () => {
    let s = await start('part-ledr'); assert.match(s.page, /Red LED/);
    if (phone) { s = await arrow(); assert.equal(s.list, 'Parts'); assert.ok(await p.evaluate(`const r = document.querySelector('#ls a[data-page="part-ledr"]')?.getBoundingClientRect(), b = document.querySelector('#ls').getBoundingClientRect(); return !!r && r.top >= b.top && r.bottom <= b.bottom`), 'the list shows its row'); }
    else assert.equal(await p.evaluate(`return document.querySelector('#ls [aria-current=true]')?.dataset.page`), 'part-ledr');
  });

  await t.test('loading the page again keeps the place', async () => {
    await start('projects'); await press('#ls a[data-page="project-night"]'); await press('#rows [data-start]'); const step = await press('#rows [aria-label="Next step"]');
    await p.send('Page.reload'); await p.is(PAGE_READY, 'the page'); same(await seen(), step); assert.equal((await back()).step, null);
    if (phone) assert.equal((await arrow()).list, 'Projects');
  });

  await t.test('two quick presses on the arrow never leave Pinbin', async () => {
    if (!phone) return; await start('parts'); await press('#ls a[data-page="part-uno"]'); await p.evaluate(`const b = document.querySelector('[data-back]'); b.click(); b.click(); return 1`); assert.equal((await seen()).list, 'Parts');
  });

  if (!phone) {
    await t.test('the list stays, and pressing the open project again closes its step', async () => {
      await start('projects'); await press('#ls a[data-page="project-night"]'); await press('#rows [data-start]'); const s = await press('#ls a[data-page="project-night"]'); assert.deepEqual([s.step, s.page], [null, 'Night light']);
    });
    await t.test('Escape closes one thing at a time, and never the page', async () => {
      const esc = async () => { await p.key('Escape'); return seen(); };
      await start('parts'); let s = await press('#ls a[data-page="part-uno"]'); await press('#rows [data-k=pin][data-i="3"]'); same(await esc(), s); same(await esc(), s, 'nothing is left to close');
      await press('#bar a[data-page="projects"]'); await press('#ls a[data-page="project-night"]'); s = await press('#rows [data-start]'); assert.equal((await esc()).step, null); assert.equal((await esc()).page, 'Night light');
    });
    await t.test('the details can go away, and come back with the next choice', async () => {
      await start('part-uno'); const see = () => p.evaluate(`return document.querySelector('#rows').checkVisibility()`), room = () => p.evaluate(`return room()`), before = await room(); assert.ok(before > 300);
      await p.tap('#fold'); assert.equal(await see(), false); assert.equal(await room(), 0); await p.tap('#fold'); assert.equal(await see(), true); assert.equal(await room(), before);
      await p.tap('#fold'); await p.tap('#ls a[data-page="part-board-a"]'); assert.equal(await see(), true); await p.tap('#fold'); await p.evaluate(`pick('pin', 2); return 1`); assert.equal(await see(), true);
    });
    await t.test('the details never cover a button of the picture', async () => {
      for (const w of [900, 1024, 1440, 2000]) {
        await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: false }); await start('project-night');
        const r = await p.evaluate(`const b = s => document.querySelector(s).getBoundingClientRect(), a = b('#rows'), v = b('#view'); return { over: [...document.querySelectorAll('#tool button')].filter(e => e.checkVisibility()).some(e => { const q = e.getBoundingClientRect(); return q.bottom > a.top && q.right > a.left; }), left: a.left - v.left, low: innerHeight - a.bottom, wide: a.right <= innerWidth }`);
        assert.equal(r.over, false); assert.ok(r.left > 240, `${w}: ${r.left} pixels for the picture`); assert.ok(r.low >= 0 && r.wide);
      }
      await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    });
  }
  await top(); quiet(p);
};

// ---- Rows that open: the row stays under the finger, its explanation is on the screen, and nothing moves later
export const rowsOpen = size => async t => {
  const { p, phone, press, start, still, seen } = await person(t, size);
  const place = sel => p.evaluate(`const e = document.querySelector(${J(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.top)`);
  const fits = sel => p.evaluate(`const e = document.querySelector(${J(sel)}), u = e.nextElementSibling, b = e.getBoundingClientRect(), s = scroller().getBoundingClientRect(), m = document.querySelector('#main'), over = stacked() ? Math.max(document.querySelector('#list').getBoundingClientRect().bottom, getComputedStyle(m).position == 'sticky' ? m.getBoundingClientRect().bottom : 0) : s.top, low = Math.min(s.bottom, innerHeight);
    const c = document.elementFromPoint(b.left + 40, b.top + b.height / 2); return { row: b.top >= over - 1 && b.bottom <= low + 1, seen: !!c && e.contains(c), words: !!u && (u.getBoundingClientRect().bottom <= low + 1 || b.top <= over + 52) }`);
  const at = (k, i) => `#rows .r[data-k="${k}"][data-i="${i}"]`;
  const all = k => p.evaluate(`return [...document.querySelectorAll('#rows .r[data-k="${k}"]')].map(e => e.dataset.i)`);

  async function walk(k, what) { // Open every row of a list, one after the other, wherever it is on the screen
    let moved = 0; const l = (await all(k)).filter((x, i, a) => i < 6 || i > a.length - 3);
    for (const i of l) {
      await p.evaluate(`document.querySelector(${J(at(k, i))}).scrollIntoView({ block: 'center', behavior: 'instant' }); return 1`); await still(); const y = await place(at(k, i));
      await press(at(k, i)); const now = await place(at(k, i)), f = await fits(at(k, i)); assert.deepEqual(f, { row: true, seen: true, words: true }, `${what}: ${k} ${i}. ${await p.evaluate(`const s = scroller(), r = e => { const b = e?.getBoundingClientRect(); return b && [b.top, b.bottom].map(Math.round); }; return JSON.stringify({ row: r(document.querySelector('#rows [aria-expanded=true]')), words: r(document.querySelector('#rows .un')), part: r(s), top: s.scrollTop, high: s.scrollHeight, glide: ST.glide, now: Date.now() })`)}`);
      if (now != y) moved++;
      const open = await place(at(k, i)); await p.evaluate(`paint(); return 1`); await still(); assert.equal(await place(at(k, i)), open, `${what}: ${k} ${i} moved when Pinbin drew the page again`);
    }
    return [moved, l.length];
  }

  await t.test('the rows of a part', async () => {
    await start('parts'); await press('#ls a[data-page="part-uno"]'); await walk('fact', 'part'); const sticky = await p.evaluate(`return getComputedStyle(document.querySelector('#main')).position`); if (size == 'phone') assert.notEqual(sticky, 'sticky', 'a fact is not in the picture, so the picture does not come along');
    await walk('pin', 'part'); if (size == 'phone') assert.equal(await p.evaluate(`return getComputedStyle(document.querySelector('#main')).position`), 'sticky');
  });

  await t.test('a row with enough space does not move at all, open or closed, also when another one closes above it', async () => {
    await start('project-meter'); await press('[data-tab=Wires]'); const l = await all('wire'), a = at('wire', l[2]), b = at('wire', l[9]);
    await press(a); await p.evaluate(`scroller().scrollTop += document.querySelector(${J(b)}).getBoundingClientRect().top - ${phone ? 420 : 500}; return 1`); await still();
    if (size == 'sideways') return; // Too low for two open rows
    const y = await place(b); const near = (a, what) => assert.ok(Math.abs(a - y) <= 1, `${what}: ${a}, not ${y}`); await press(b); near(await place(b), 'open'); assert.equal(await p.evaluate(`return document.querySelectorAll('#rows .un').length`), 1); await press(b); near(await place(b), 'closed');
  });

  await t.test('the wires, parts and checks of a project', async () => {
    await start('project-night'); await press('[data-tab=Checks]'); assert.match(await p.text('#rows'), /Check the program/);
    await start('project-meter'); for (const [tab, k] of [['Wires', 'wire'], ['Parts', 'obj'], ['Checks', 'chk']]) { await press(`[data-tab=${tab}]`); await walk(k, tab); }
  });

  await t.test('the tabs stay where they are, also when the next one is short', async () => {
    await start('part-uno'); await p.evaluate(`document.querySelector('#rows .tabs').scrollIntoView({ block: 'center', behavior: 'instant' }); return 1`); await still();
    const y = await place('#rows .tabs'); for (const tab of ['Similar', 'Sources', 'History', 'Pins']) { await press(`[data-tab=${tab}]`); assert.equal(await place('#rows .tabs'), y, tab); }
  });

  await t.test('the colors of a wire open in place', async () => {
    await start('project-night'); await press('[data-tab=Wires]'); await press(at('wire', 1)); const y = await place('#rows [data-pal]'); await press('#rows [data-pal]');
    const r = await p.evaluate(`const c = document.querySelector('#rows .cs').getBoundingClientRect(); return c.bottom <= innerHeight + 1`); assert.equal(r, true); const z = await place('#rows [data-pal]'); assert.ok(z <= y && z > 0); await press('#rows [data-pal]'); assert.equal(await place('#rows [data-pal]'), z);
  });

  await t.test('a person who scrolls on is not pulled back', async () => {
    await start('parts'); await press('#ls a[data-page="part-uno"]'); await press(at('pin', 1)); await p.evaluate(`scroller().scrollTop = scroller().scrollHeight; return 1`); await still(); const y = await p.evaluate(`return scroller().scrollTop`);
    await p.other({ do: 'edit', id: 'ldr', rev: (await p.now())('ldr').rev, set: { note: 'From the agent' } }); await p.evaluate(`news(); return 1`); await p.is(`P.ldr.note == 'From the agent'`); await seen(); assert.equal(await p.evaluate(`return scroller().scrollTop`), y);
  });
  quiet(p);
};

// ---- Somebody who presses anything, in any order. After each press the screen makes sense, and Back leads all the way to the start.
export const wander = (size, seed) => async t => {
  const { p, seen, start, same } = await person(t, size); let r = seed; const dice = n => (r = r * 48271 % 2147483647) % n, trace = [];
  const first = await start(), n0 = await p.evaluate(`return history.length`), seenAt = { [first.at]: first };
  const GO = `#ls a.r,#bar a,#rows a.r[data-page],#rows [data-k],#rows [data-tab],#rows [data-start],#rows [data-nav],#rows [data-home],#rows [data-go],#rows .un [data-does=open],#rows [data-back],#open [data-back],#rows .w`;
  try {
    for (let i = 0; i < 45; i++) {
      if (dice(6) == 0 && (await seen()).at > first.at) { trace.push('back'); const now = (await seen()).at; await p.evaluate(`history.back(); return 1`); const s = await seen(); assert.equal(s.at, now - 1, 'Back goes one place back'); if (seenAt[s.at]) assert.deepEqual([s.page, s.step, s.hash], [seenAt[s.at].page, seenAt[s.at].step, seenAt[s.at].hash]); continue; }
      const all = await p.evaluate(`const l = [...document.querySelectorAll(${J(GO)})].filter(e => { const b = e.getBoundingClientRect(), h = b.height && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !e.disabled && h && e.contains(h); }); window.L1 = l; return l.map(e => [e.id, ...Object.entries(e.dataset).flat(), e.dataset.back !== undefined && 'back'].filter(Boolean).join(' '))`);
      const k = dice(all.length), before = await seen(); trace.push(all[k]);
      const xy = await p.evaluate(`const b = L1[${k}].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]`); if (size == 'desktop') for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: xy[0], y: xy[1], button: 'left', clickCount: 1 }); else for (const type of ['touchStart', 'touchEnd']) await p.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchStart' ? [{ x: xy[0], y: xy[1] }] : [] });
      const s = await seen(); assert.equal(typeof s.at, 'number'); seenAt[s.at] = s; if (s.at > before.at) seenAt[before.at] = before;
    }
    const now = (await seen()).at; for (let i = now; i > first.at; i--) { await p.evaluate(`history.back(); return 1`); assert.equal((await seen()).at, i - 1); }
    const end = await seen(); same({ ...end, top: 0, row: null }, { ...first, top: 0 }, 'the start'); assert.ok(await p.evaluate(`return history.length`) >= n0); quiet(p);
  } catch (e) { e.message += `\nThe way: ${trace.join(' > ')}`; throw e; }
};

// ---- Addresses, a new load of the page, and the ring of the keyboard
export const arriving = size => async t => {
  const url = await server(t, 'projects', 'draft'), p = await open(url, { desktop: 'desktop', phone: 'mobile-portrait' }[size], 'painted'), phone = size != 'desktop', path = () => p.evaluate(`return location.pathname + location.hash`);
  t.after(async () => { await saveCoverage(p); await p.close(); });

  await t.test('each page has an address with its name, and links from before still work', async () => {
    for (const [h, want, title] of [['', '/parts', ''], ['shopping', '/to-buy', ''], ['part-uno', '/parts/arduino-uno', 'Arduino Uno'], ['/parts/uno', '/parts/arduino-uno', 'Arduino Uno'], ['/projects/night-light', '/projects/night-light', 'Night light'], ['project-draft-1', '/drafts/dim-light', 'Dim light'], ['/find-a-resistor/220', '/find-a-resistor/220', 'Find a resistor'], ['buy-buy-4', '/to-buy/screw-3-mm', '']]) {
      await p.go(h); assert.equal(await path(), want); if (title) { assert.equal(await p.text('h1'), title); assert.equal(await p.evaluate('return document.title'), title + ' · Pinbin'); }
    }
  });

  await t.test('an address that leads nowhere says so and shows the parts', async () => {
    await p.go('/parts/nothing-here'); await p.toast(/There is no such page/); assert.equal(await path(), '/parts'); assert.ok((await p.all('#ls a')).length > 5);
    assert.equal((await fetch(url + '/parts/nothing-here')).status, 404); p.errors.length = 0;
  });

  await t.test('a new name gives the open page a new address, and the old one still leads there', async () => {
    await p.go('part-lcd'); const was = await path(), { rev, name } = (await p.now())('lcd'); await p.other({ do: 'edit', id: 'lcd', rev, set: { name: 'Blue text screen' } }); await p.evaluate(`news(); return 1`);
    await p.is(`location.pathname == '/parts/blue-text-screen'`); await p.go(was); assert.deepEqual([await path(), await p.text('h1')], ['/parts/blue-text-screen', 'Blue text screen']);
    await p.other({ do: 'edit', id: 'lcd', rev: rev + 1, set: { name } });
  });

  await t.test('two parts with one name: each has its own address, and the model tells them apart', async () => {
    const { name, type } = (await p.now())('uno'); await p.other({ do: 'create', kind: 'part', id: 'uno-b', data: { name, type, model: 'With another chip' } });
    await p.go('parts'); const l = (await p.all('#ls a')).filter(x => x.startsWith(name)); assert.equal(l.length, 2); assert.ok(l.some(x => /With another chip/.test(x)), l.join('|'));
    await p.go('part-uno-b'); assert.equal(await path(), '/parts/arduino-uno-2'); assert.match(await p.text('h1'), /With another chip/);
    assert.ok(await p.evaluate(`const h = document.querySelector('h1').getBoundingClientRect(), b = document.querySelector('${phone ? '#bar' : '#rows'}').getBoundingClientRect(); return h.top >= b.top && h.bottom <= b.bottom && h.right <= b.right`));
    await p.other({ do: 'remove', id: 'uno-b', rev: 1 });
  });

  await t.test('a press with Ctrl leaves the link to the browser, so it opens a tab', async () => {
    await p.go('parts'); assert.deepEqual(await p.evaluate(`const a = document.querySelector('#ls a[data-page="part-uno"]'); let kept; addEventListener('click', e => { kept = !e.defaultPrevented; e.preventDefault(); }, { once: true }); a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })); return [kept, ST.here, a.getAttribute('href')]`), [true, 'parts', '/parts/arduino-uno']);
  });

  await t.test('loading the page: it appears once, in one piece, and the flat drawing never comes before the model', async () => {
    const { identifier } = await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol != 'about:') { window.SEEN = []; window.SHIFT = 0;
      try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) SHIFT += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch { /* This browser does not count it */ }
      const box = s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.x, r.y, r.width, r.height].map(Math.round).join(' '); };
      const look = () => { const a = document.querySelector('#app'); if (a && a.checkVisibility({ visibilityProperty: true, opacityProperty: true })) { const s = JSON.stringify({ bar: box('#bar'), seek: box('#seek'), view: box('#view'), rows: box('#rows'), flat: !!document.querySelector('#flat')?.innerHTML }); if (SEEN.at(-1) != s) SEEN.push(s); } requestAnimationFrame(look); }; look(); }` });
    for (const h of ['/parts/arduino-uno', '/projects/night-light', '/parts', '/settings']) {
      await p.send('Page.navigate', { url: url + h }); await p.is(`document.readyState == 'complete' && window.READY && ST.painted && SEEN.length && (stacked() && !route() || ST.cur[0] == 'set' || is3())`, h); /* SEEN: a slow computer can need a moment for its first picture */ await new Promise(r => setTimeout(r, 400));
      const [l, shift] = await p.evaluate(`return [SEEN.map(x => JSON.parse(x)), SHIFT]`); assert.equal(l.length, 1, `${h}: ${JSON.stringify(l)}`); assert.equal(l[0].flat, false, h); assert.ok(shift < .001, `${h}: ${shift}`);
    }
    await p.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  });

  await t.test('a finger or a mouse leaves no ring, the keyboard shows one', async () => { // The owner saw a blue ring around the row after going back
    const ring = () => p.evaluate(`return [...document.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return s.outlineStyle != 'none' && parseFloat(s.outlineWidth) > 0; }).map(e => e.id || e.className || e.tagName)`);
    await p.go('parts'); await p.tap('#ls a[data-page="part-board-a"]'); await p.is(`ST.here == 'part-board-a'`); await new Promise(r => setTimeout(r, 200)); assert.deepEqual(await ring(), []);
    await p.tap('#rows [data-k=pin][data-i="2"]'); assert.deepEqual(await ring(), []);
    await p.evaluate(`history.back(); return 1`); await p.is(`ST.here == 'parts'`); await new Promise(r => setTimeout(r, 300)); assert.deepEqual(await ring(), []);
    if (phone) assert.equal(await p.evaluate(`return document.querySelectorAll('#ls [aria-current=true]').length`), 0); // And no row looks chosen
    await p.key('Tab'); assert.equal((await ring()).length, 1);
    await p.tap('#ls a[data-page="part-board-a"]'); await new Promise(r => setTimeout(r, 200)); assert.deepEqual(await ring(), []);
  });
  quiet(p);
};
