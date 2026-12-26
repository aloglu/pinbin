// Organizers: the person adds one, names and measures its drawers, puts parts in them, and decides about what the agent suggests.
import assert from 'node:assert/strict';
import { quiet, wait } from './open.mjs';
import { person } from './ways.mjs';

const J = JSON.stringify, size = { w: 45, h: 35, d: 90 };
export const ORGANIZER = { do: 'create', kind: 'organizer', id: 'desk', data: { name: 'Desk organizer', rows: [['A1', 'A2', 'A3', 'A4', 'A5'].map(name => ({ name, ...size })), [{ name: 'B1', w: 120, h: 55, d: 140 }, { name: 'Long things' }]] } };

export const organizers = size1 => async t => {
  const { p, phone, seen, back, forward, arrow, press, start } = await person(t, size1);
  const at = () => p.evaluate(`return location.pathname`), names = () => p.evaluate(`return [...document.querySelectorAll('#rows .front > div')].map(row => [...row.querySelectorAll('.drawer b')].map(b => b.textContent).join(' ')).join(' | ')`);
  const place = async id => (await p.now())(id).place, records = async () => (await fetch(p.url + '/api/workshop')).json(), org = async name => (await records()).organizer.find(o => o.name == name);
  const until = async (f, want) => { let v; for (let i = 0; i < 100; i++) { v = await f(); if (J(v) == J(want)) return; await wait(50); } assert.deepEqual(v, want); }, ask = word => p.tap('#ask button', word), foot = () => p.text('#rows .foot span'), save = () => p.evaluate(`return !document.querySelector('[data-o=save]').disabled`);
  const field = (sel, v) => p.write('#rows ' + sel, v), head = phone ? '#open ' : '#rows header ', named = v => p.write(head + '[data-org-name]', v), scope = at => p.tap(`[data-o=scope][data-at=${at}]`);
  // The size of each control, and its place in its part of the page. A press may change the color and the weight of the letters, and nothing else
  const boxes = () => p.evaluate(`const o = {}; for (const g of document.querySelectorAll('#open, #rows header, #rows .front, #rows .filter, #rows .results, #rows .panel')) { const a = g.getBoundingClientRect(), name = g.id || g.className || g.tagName; if (!a.width) continue; o[name] = [0, 0, a.width, 0];
    for (const e of g.querySelectorAll('button, a, label, input, select, h1, h3, .tick .n')) { if (!e.checkVisibility() || e.closest('.tray ul')) continue; const b = e.getBoundingClientRect(), d = { ...e.dataset }; delete d.bold; let k = [name, e.tagName, JSON.stringify(d), e.closest('.tick')?.querySelector('input').dataset.tick].join(' '); while (o[k]) k += '+'; o[k] = [b.left - a.left, b.top - a.top, b.width, b.height]; } } return o`);
  const still = async (what, act) => { const a = await boxes(); await act(); await wait(120); const b = await boxes(), both = Object.keys(a).filter(k => b[k]); assert.ok(both.length > Object.keys(a).length * .6, `${what}: most controls stay`); assert.deepEqual(both.filter(k => a[k].some((v, i) => Math.abs(v - b[k][i]) > .6)).map(k => `${k}: ${a[k].map(Math.round)} -> ${b[k].map(Math.round)}`), [], what + ' moves nothing'); };

  await t.test('a new organizer: rows, names and sizes', async () => {
    await start('settings'); await press('#ls a[data-page="set-storage"]'); await press('#rows [data-page="set-storage:+"]'); assert.equal(await at(), '/settings/add-an-organizer'); assert.equal(await names(), 'A1 A2 A3 A4 A5');
    await p.tap('[data-o=save]'); await p.toast(/Write a name for the organizer first/); await named('Work box'); assert.equal(await p.evaluate(`return document.activeElement.value`), 'Work box');
    await field('[data-mm=w]', '50'); await field('[data-mm=h]', '4o0'); await field('[data-mm=d]', '120'); // All drawers are chosen in a new organizer. Letters are no number
    await p.tap('[data-o=row]', '+ Add a row'); for (const r of [0, 1]) await p.tap(`[data-o=more][data-at="${r}"]`, '+'); assert.equal(await names(), 'A1 A2 A3 A4 A5 A6 | B1 B2 B3 B4 B5 B6');
    await p.tap('.editor .drawer[data-at="0 5"]'); await p.tap('[data-o=less]', 'Remove drawer'); await p.tap('[data-o=more][data-at="1"]'); assert.match(await names(), /B6 B7$/); await p.tap('[data-o=less]'); assert.equal(await names(), 'A1 A2 A3 A4 A5 | B1 B2 B3 B4 B5 B6', 'the new drawer is chosen, at the end of the row');
    await p.tap('.editor .drawer[data-at="1 5"]'); assert.equal(await p.evaluate(`return document.querySelector('#rows [data-mm=w]').value`), '50', 'a copy of the drawer beside it'); await field('[data-called]', 'a1'); assert.match(await foot(), /Two drawers have the name a1/); assert.equal(await save(), false);
    await field('[data-called]', 'Sensors'); assert.equal(await save(), true); await field('[data-mm=w]', ''); assert.equal(await foot(), '', 'a size is not necessary');
    await p.tap('[data-o=save]'); await p.toast(/Work box is saved/); await p.is(`location.pathname == '/settings/storage/work-box'`); assert.equal(await names(), 'A1 A2 A3 A4 A5 | B1 B2 B3 B4 B5 Sensors');
    const o = await org('Work box'); assert.deepEqual(o.rows[0][0], { name: 'A1', w: 50, h: 40, d: 120, id: 1 }); assert.deepEqual(o.rows[1][5], { name: 'Sensors', h: 40, d: 120, id: 11 });
    const s = await arrow(); assert.equal(s.url, '/settings/storage', 'the arrow leads to Storage, not to the page for a new one');
  });

  await t.test('the names of drawers belong to the person', async () => {
    await press('#rows .orgr'); await press('[data-page$=":change"]'); await p.tap('.editor .drawer[data-at="1 0"]'); await p.tap('[data-o=less]'); await p.toast(/B1 is removed/); assert.equal(await names(), 'A1 A2 A3 A4 A5 | B2 B3 B4 B5 Sensors', 'the gap stays');
    await p.tap('#toast button', 'Undo'); assert.match(await names(), /B1 B2/); await p.tap('[data-o=less]'); await p.tap('[data-o=scope][data-at=row]'); assert.equal(await p.evaluate(`return document.querySelector('#toast').hidden`), true, 'the Undo goes away with the next change');
    await field('[data-count-from]', '7'); assert.match(await names(), /\| 7 8 9 10 11$/); await field('[data-count-from]', ''); assert.match(await names(), /\| B2 B3 B4 B5 Sensors$/);
    await p.tap('[data-o=scope][data-at=all]'); await field('[data-count-from]', '1'); assert.equal(await names(), '1 2 3 4 5 | 6 7 8 9 10'); assert.equal(await p.evaluate(`return document.querySelector('#rows [data-mm=w]').placeholder`), 'Mixed');
    await p.tap('.editor .drawer[data-at="0 0"]'); await field('[data-mm=h]', '60'); await p.key('Enter'); assert.deepEqual(await p.evaluate(`return [document.activeElement.dataset.mm, document.querySelector('.drawer[aria-pressed=true]').title]`), ['h', '2'], 'Enter goes to the same field of the next drawer');
  });

  await t.test('work that is not saved is never lost without a question', async () => {
    await p.tap(phone ? '#open [data-back]' : '#rows [data-back]'); await p.is(`document.querySelector('#ask').open`); assert.match(await p.text('#ask'), /Leave without saving/); await ask('Cancel'); assert.match(await at(), /change$/);
    const s = await back(); assert.equal(s.url, '/settings/storage/work-box'); assert.match(await p.text(phone ? '#open' : '#rows header'), /Not saved yet/); await forward(); assert.match(await names(), /^1 2 3/, 'after Back and Forward the work is still there');
    await scope('all'); await p.tap('#rows [data-o=gone]'); await p.is(`document.querySelector('#ask').open`); assert.match(await p.text('#ask'), /It has no parts/); await ask('Cancel');
    await p.tap(phone ? '#open [data-back]' : '#rows .go [data-back]'); await p.is(`document.querySelector('#ask').open`); await ask('Leave'); await p.is(`location.pathname == '/settings/storage/work-box'`); assert.match(await names(), /B1 B2/); assert.doesNotMatch(await p.text(phone ? '#open' : '#rows header'), /Not saved/);
  });

  await t.test('put parts in a drawer', async () => {
    await p.other(ORGANIZER); await p.go('/settings/storage/desk-organizer'); await p.tap('.drawer[data-i="1"]'); assert.match(await p.text('#rows .panel'), /A1\s+Empty\. Inside: 45 mm wide, 35 mm high, 90 mm deep/);
    await press('#rows .panel a.k'); assert.equal(await at(), '/settings/storage/desk-organizer/1'); assert.match(await p.text('#rows .say'), /does not know how thick a part is/); assert.equal(await p.evaluate(`return document.querySelector('[data-o=put]').disabled`), true);
    await field('[data-o-find]', 'resistor'); assert.deepEqual((await p.all('#rows .tick .n')).map(x => x.split('\n')[0]).sort(), ['Resistor, 1 kΩ', 'Resistor, 10 kΩ', 'Resistor, 100 kΩ', 'Resistor, 220 Ω']);
    await p.tap('[data-o=kind]', 'Choose all 4'); await p.tap('[data-tick=r220]'); assert.match(await p.text('#rows .tray'), /A1\s+3 parts, 3 new/); assert.equal(await p.evaluate(`return [...document.querySelectorAll('[data-o=put]')].some(b => b.disabled)`), false); await field('[data-o-find]', 'arduino'); await p.tap('[data-o=only][data-at=all]'); assert.match(await p.text('#rows .tick'), /Too large: 75 × 54 mm/);
    await field('[data-o-find]', 'zebra'); assert.match(await p.text('#rows .results'), /Nothing matches “zebra”/); await p.tap('[data-o=put]'); await p.toast(/3 parts moved to A1/); await p.is(`location.pathname == '/settings/storage/desk-organizer'`);
    assert.match(await p.text('#rows .panel'), /A1\s+3 parts/); await until(() => place('r1000'), '@desk/1'); assert.equal(await place('r220'), undefined);
    await press('#rows .panel a.k'); await p.tap('[data-o=only][data-at=here]', 'Here 3'); assert.equal((await p.all('#rows .tick.on .n')).length, 3, 'a tick means that the part is here'); await p.tap('[data-tick=r1000]'); assert.match(await p.text('#rows .tray'), /A1\s+2 parts, 1 out/); await p.tap('[data-o=put]'); await p.toast(/Resistor, 1 kΩ: no place now/); await until(() => place('r1000'), undefined); await p.is(`location.pathname == '/settings/storage/desk-organizer'`); assert.match(await p.text('#rows .panel'), /A1\s+2 parts/);
    await press('#rows .panel a.k'); await p.tap('[data-o=only][data-at=here]'); await p.tap('[data-o=kind]', 'Choose none'); await p.tap('[data-o=only][data-at=no]'); await p.tap('[data-tick=r1000]'); assert.match(await p.text('#rows .tray'), /1 part, 1 new, 2 out/); await p.tap('[data-o=put]'); await p.toast(/A1 is saved/); await until(() => place('r1000'), '@desk/1');
    await p.tap('#toast button', 'Undo'); await until(() => place('r1000'), undefined); for (const { id } of (await records()).part.filter(x => x.place == '@desk/1')) await p.other({ do: 'edit', id, rev: (await p.now())(id).rev, set: { place: '' } });
    await p.evaluate(`await refresh(); return 1`); await p.is(`/Empty/.test(document.querySelector('#rows .panel').innerText)`);
  });

  await t.test('the row Place of a part has the drawers', async () => {
    await p.go('part-uno'); await p.tap('#rows [data-k=edit][data-i=place]'); const choose = v => p.evaluate(`const e = document.querySelector('#f-place'); e.value = ${J(v)}; e.dispatchEvent(new Event('change', { bubbles: true })); return 1`);
    await choose('@desk'); assert.match(await p.text('#rows .un .hint'), /Press a drawer to put the part in it/); assert.equal(await place('uno'), undefined, 'the choice of an organizer moves nothing');
    await p.tap('#rows [data-drawer="@desk/6"]'); await p.toast(/Place: Desk organizer, B1\.\s*Undo/); await until(() => place('uno'), '@desk/6'); assert.match(await p.text('#rows .un .hint'), /Press another drawer/);
    await p.tap('#rows [data-drawer="@desk/2"]'); await p.toast(/A2\. The part is 75 × 54 mm\. That is too large for this drawer/); await until(() => place('uno'), '@desk/2'); await p.tap('#toast button', 'Undo'); await until(() => place('uno'), '@desk/6'); await p.is(`/^Drawer B1/.test(document.querySelector('#rows a[data-at]')?.innerText)`); // The server has the change first. Until the page draws itself again, the link still leads to A2
    const s = await seen(), d = await press('#rows a[data-at]'); assert.equal(d.url, '/settings/storage/desk-organizer'); assert.match(await p.text('#rows .panel'), /B1\s+1 part\./); assert.equal((await back()).url, s.url); assert.match(await p.text('#rows [data-k=edit][data-i=place]'), /Place/);
    await choose(''); await until(() => place('uno'), undefined);
  });

  await t.test('nothing moves on a press, and the edges are the same on each page', async () => {
    const rev = (await p.now())('buzz').rev; await p.other({ do: 'edit', id: 'buzz', rev, set: { suggest: { place: 'Desk organizer, A3', why: '' } } }); const edges = [];
    for (const [u, to] of [['', '[data-i="3"]'], ['/change', ''], ['/1', '']]) {
      await p.go('/settings/storage/desk-organizer' + u); await p.is(`!!document.querySelector('#rows .panel')`);
      if (!phone) edges.push(await p.evaluate(`const q = s => document.querySelector(s).getBoundingClientRect(), a = q('#rows .panel'), l = q('#rows :is(.front, .filter input)'), r = q('#rows :is(.front, .filter select)'), b = [...document.querySelectorAll('#rows header .b')].at(-1).getBoundingClientRect(), n = q('#rows .path'); return [n.left, l.left, l.top, a.top, a.right, b.right, r.right + parseFloat(getComputedStyle(document.querySelector('#rows :is(.front, .filter select)')).marginRight), a.left, b.top].map(v => +v.toFixed(2))`));
      if (to) { await still('a drawer', () => p.tap('.drawer' + to)); await still('Suggested', () => p.tap('[data-home]')); }
      if (u == '/change') {
        for (const at of ['row', 'all', 'one']) await still(at, () => scope(at)); await still('another drawer', () => p.tap('.editor .drawer[data-at="0 3"]'));
        for (const f of [head + '[data-org-name]', '#rows [data-called]', '#rows [data-mm=w]', '#rows [data-mm=d]']) await still(f, () => p.tap(f));
        const f = await p.evaluate(`return [...document.querySelectorAll('#rows .panel :is(.size input, .foot .b)')].map(e => e.getBoundingClientRect()).map(b => [Math.round(b.left), Math.round(b.right)])`), right = f.at(-1)[1];
        if (phone) assert.deepEqual([f[0][1], f[3][1]], [right, right]); else { assert.deepEqual(f.map(b => b[1]), f.map(() => right)); assert.equal(new Set(f.slice(0, 4).map(b => b[0])).size, 1); }
      }
      if (u == '/1') { await still('All parts', () => p.tap('[data-o=only][data-at=all]').then(() => p.tap('[data-o=only][data-at=no]'))); await still('the search', () => p.tap('#rows [data-o-find]')); await still('a part', () => p.tap('[data-tick=uno]')); await still('a part that is chosen', () => p.tap('[data-tick=uno]')); }
    }
    for (const e of edges) { assert.deepEqual(e, edges[0], 'the same edges on each page'); assert.equal(e[0], e[1], 'left'); assert.equal(e[2], e[3], 'top'); assert.equal(e[4], e[5], 'the buttons end where the panel ends'); }
    // Long names wrap. Bold letters must not wrap one word earlier, at any width
    const said = await p.evaluate(`const pg = document.querySelector('#pg'), rows = () => [...document.querySelectorAll('.results .tick')], high = () => rows().map(e => Math.round(e.getBoundingClientRect().height)), bad = [], old = pg.style.width;
      const all = on => { for (const h of [...document.querySelectorAll('.results h3 button')].map(b => b.dataset.at)) { const b = document.querySelector('.results h3 button[data-at="' + h + '"]'); if (/^Choose all/.test(b.innerText) == on) b.click(); } for (const x of rows().filter(e => e.classList.contains('on') != on).map(e => e.querySelector('input').dataset.tick)) document.querySelector('.results [data-tick="' + x + '"]').click(); };
      for (let w = ${phone ? 320 : 900}; w < ${phone ? 430 : 1500}; w += 13) { pg.style.width = w + 'px'; all(false); const a = high(); all(true); const b = high(); if (document.querySelectorAll('.tick.on').length != a.length) bad.push('not all are chosen'); a.forEach((h, i) => h != b[i] && bad.push([w, i, h, b[i]].join(' '))); } all(false); pg.style.width = old; return bad`); assert.deepEqual(said, []);
    await p.other({ do: 'edit', id: 'buzz', rev: (await p.now())('buzz').rev, set: { suggest: {} } });
  });

  await t.test('the way in and out moves no word: Storage, an organizer, its editor, a drawer and a box', async () => {
    if (!phone) await p.send('Emulation.setDeviceMetricsOverride', { width: 2000, height: 1030, deviceScaleFactor: 1.27, mobile: false }); // A wide screen that is not scaled by a whole number. A shift of half a pixel shows there
    // Where the words stand, and not only their boxes. A field shows its words in its middle, 1 or 0.5 pixel higher because of the space below them
    const look = () => p.evaluate(`const e = [...document.querySelectorAll('#open h1, #rows .path h1')].find(x => x.checkVisibility()), i = e.querySelector('input'), g = document.createRange(), at = x => { g.selectNodeContents(x); const b = g.getBoundingClientRect(); return [b.left, b.top + b.height / 2]; }, s = i && getComputedStyle(i), b = i?.getBoundingClientRect(), n = v => +v.toFixed(2);
      return { title: (i ? [b.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), b.top + (b.height - parseFloat(s.paddingBottom)) / 2] : at(e)).map(n), first: document.querySelector('#rows .path') ? at(document.querySelector('#rows .path').firstElementChild).map(n) : null, bar: document.querySelector('#bar').getBoundingClientRect().top, drawers: [...document.querySelectorAll('#rows .front .drawer')].map(x => x.getBoundingClientRect()).map(x => [x.left, x.top, x.width, x.height].map(n)) }`);
    await p.go('/settings/storage'); const top = await look(); assert.equal(top.bar, 0);
    for (const [row, name] of [['set-storage:desk', 'Desk organizer'], ['set-storage:=Blue%20box', 'Blue box']]) {
      await p.go('/settings/storage'); await press(`#rows [data-page="${row}"]`); const view = await look(); assert.deepEqual([view.first, view.bar, view.title[1]], [top.first, 0, top.title[1]], name); if (phone) assert.deepEqual(view.title, top.title);
      await press('[data-page$=":change"]'); const edit = await look(); assert.deepEqual(edit, view, `${name}: Change moves no word and no drawer`); assert.equal(await p.evaluate(`return document.querySelector('#org-name').value`), name);
      await p.tap(phone ? '#open [data-back]' : '#rows .go [data-back]'); await seen(); assert.deepEqual(await look(), view, `${name}: and back`);
      if (row == 'set-storage:desk') await p.tap('.drawer[data-i="1"]'); await press('#rows :is(.panel, .set > .acts) a.k'); const put = await look(); assert.deepEqual([put.first, put.bar, put.title[1]], [top.first, 0, top.title[1]]);
      if (!phone) { assert.equal(await p.text('#rows .path a:nth-of-type(2)'), name); const s = await press('#rows .path a'); assert.equal(s.url, '/settings/storage', 'the first name of the title leads to Storage'); assert.deepEqual(await look(), top); }
    }
    // A row that opens, above all the last one of a group: its words stay
    if (!phone) await p.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 900, deviceScaleFactor: 1.27, mobile: false }); // A small picture, because a computer without a graphics card needs long for a large one
    await p.go('part-uno'); await p.evaluate(`setMode('flat'); return 1`); const rows = await p.evaluate(`return [...document.querySelectorAll('#rows button.r[data-k]')].map(e => [e.dataset.k, e.dataset.i])`), words = (k, i) => p.evaluate(`const r = document.querySelector('#rows button.r[data-k="${k}"][data-i="${i}"]'), t = r.getBoundingClientRect().top; return [...r.querySelectorAll('.n')].map(e => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return [b.left, b.top - t].map(v => +v.toFixed(2)); })`);
    assert.ok(rows.length > 5); for (const [k, i] of rows.filter(([k, i]) => k != 'pin' || i < 2)) { await p.evaluate(`ST.sel = null; paint(); return 1`); const a = await words(k, i); await p.evaluate(`pick('${k}', '${i}'); return 1`); assert.deepEqual(await words(k, i), a, `${k} ${i}`); }
    if (!phone) await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  });

  await t.test('the + of a row is narrow and stands beside its last drawer, and the space for it is free before', async () => {
    const at = sel => p.evaluate(`return [...document.querySelectorAll('#rows .front ${sel}')].map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(v => +v.toFixed(1)); })`);
    await p.go('/settings/storage/desk-organizer'); const before = await at('.drawer'); await p.go('/settings/storage/desk-organizer/change'); const last = await at('> div > .drawer:nth-last-child(2)'), rows = await at('> div'), plus = await at('> div > .plus'); assert.deepEqual(await at('.drawer'), before); assert.equal(plus.length, 2);
    plus.forEach(([l, t, r, b], i) => { assert.deepEqual([t, b], [rows[i][1], rows[i][3]], 'as high as its row'); assert.ok(l - last[i][2] > 2 && l - last[i][2] < 8, 'directly beside the drawer'); assert.ok(r - l >= 24 && r - l < 46, 'narrow'); });
  });

  if (!phone) await t.test('the panel stays below the buttons when the page moves, and the chosen parts are normal rows', async () => {
    await p.go('/settings/storage/desk-organizer/1'); await p.tap('[data-o=only][data-at=all]'); await p.evaluate(`for (const id of [...document.querySelectorAll('[data-tick]')].map(e => e.dataset.tick).slice(0, 20)) document.querySelector('[data-tick="' + id + '"]').click(); return 1`);
    const see = () => p.evaluate(`const t = document.querySelector('.tray').getBoundingClientRect(), b = document.querySelector('[data-o=put]').getBoundingClientRect(), l = document.querySelector('.tray ul').getBoundingClientRect(); return { gap: Math.round(t.top - b.bottom), top: Math.round(t.top), end: innerHeight - t.bottom, list: t.bottom - l.bottom }`), a = await see();
    await p.evaluate(`document.querySelector('#rows .sc').scrollTop = 400; return 1`); await wait(100); assert.deepEqual(await see(), a, 'the panel does not move'); assert.ok(a.gap >= 10 && a.end >= 0 && a.list <= 2, J(a));
    assert.deepEqual(await p.evaluate(`return [...new Set([...document.querySelectorAll('.tray li')].map(e => getComputedStyle(e).backgroundColor))]`), ['rgba(0, 0, 0, 0)'], 'no color behind a row'); await p.evaluate(`forgetParts(); return 1`);
  });

  await t.test('one heading for a group of rows, everywhere', async () => {
    const style = sel => p.evaluate(`return [...document.querySelectorAll('${sel}')].filter(e => e.checkVisibility()).map(e => { const s = getComputedStyle(e); return [s.fontSize, s.fontWeight, s.color, s.borderBottomWidth, s.borderBottomStyle, s.paddingBottom].join(' '); })`), all = new Set();
    for (const h of ['parts', 'to-buy', 'settings', 'part-uno', 'set-storage', 'set-storage:desk:1', 'set-storage:=']) { await p.go(h); const l = [...await style('#ls h3'), ...await style('#rows h3')]; assert.ok(l.length, h); l.forEach(x => all.add(x)); }
    assert.equal(all.size, 1, [...all].join('\n')); assert.match([...all][0], /^20px 700 /);
  });

  await t.test('the agent suggests, and the person decides', async () => {
    const rev = async id => (await p.now())(id).rev, soon = async (id, to, why) => ({ do: 'edit', id, rev: await rev(id), set: { suggest: { place: to, why } } });
    await p.other(await soon('buzz', 'Desk organizer, A3', 'Sound'), await soon('npn', 'Desk organizer, A3', ''), await soon('link', 'Desk organizer, Long things', 'Wires')); await p.go('/settings/storage'); assert.match(await p.text('#rows .orgr[data-page="set-storage:desk"]'), /3 suggested/); await press('#rows .orgr[data-page="set-storage:desk"]');
    assert.deepEqual(await p.evaluate(`return [...document.querySelectorAll('#rows .front .drawer')].filter(d => { const s = d.querySelector('small'), g = document.createRange(); if (!s) return false; g.selectNodeContents(s); const a = g.getBoundingClientRect(); return [...d.querySelectorAll('.a > *')].map(e => e.getBoundingClientRect()).some(b => b.left < a.right + 1 && b.right > a.left && b.top < a.bottom && b.bottom > a.top); }).map(d => d.title)`), [], 'no picture touches a number');
    assert.equal(await p.evaluate(`return document.querySelectorAll('.drawer.soon').length`), 2); assert.match(await p.text('#rows .panel'), /Suggested 3\s+Nothing moves until you press Keep/);
    await p.tap('.drawer[data-i="3"]'); await p.tap('[data-home]'); await p.tap('.drawer[data-i="3"]'); await p.tap('[data-o=keep]', 'Keep all 2'); await p.toast(/2 parts moved to A3/); await until(() => place('buzz'), '@desk/3'); assert.match(await p.text('#rows .panel .tabs'), /Suggested 1/);
    await p.tap('#toast button', 'Undo'); await until(() => place('buzz'), undefined); await p.is(`/Suggested 3/.test(document.querySelector('#rows .panel').innerText)`); await p.tap('[data-home]'); await p.tap('[data-o=drop]'); await p.toast(/The suggestion for 3 parts is deleted/); await p.is(`!document.querySelector('.drawer.soon')`); assert.equal(await place('npn'), undefined);
  });

  await t.test('two devices change one organizer', async () => {
    await p.go('/settings/storage/desk-organizer/change'); await field('[data-called]', 'Mine'); const o = await org('Desk organizer'), rows = o.rows.map(r => r.map(q => ({ ...q }))); rows[0].pop(); rows[1][0].name = 'Theirs';
    await p.other({ do: 'edit', id: 'desk', rev: o.rev, set: { rows } }); await p.evaluate(`await refresh(); return 1`); assert.equal(await p.evaluate(`return ORG.desk.rows[1][0].name`), 'Theirs'); assert.match(await names(), /^Mine .* A5 \| B1/, 'the work of the person stays on the screen');
    await p.tap('[data-o=save]'); await p.toast(/Desk organizer was changed on another device\. Your changes are not saved/); await p.tap('#toast button', 'Save mine'); await p.toast(/Desk organizer is saved/); await p.is(`location.pathname == '/settings/storage/desk-organizer'`); await wait(400); assert.equal(await names(), 'Mine A2 A3 A4 A5 | B1 Long things');
    await p.other({ do: 'edit', id: 'desk', rev: (await org('Desk organizer')).rev, set: { rows: (await org('Desk organizer')).rows.map((r, i) => r.map((q, j) => i + j ? q : { ...q, name: 'A1' })) } });
  });

  await t.test('gone, with a question and Undo', async () => {
    await p.other({ do: 'edit', id: 'btn', rev: (await p.now())('btn').rev, set: { place: 'Desk organizer, A1' } }); await p.go('/settings/storage/desk-organizer/change'); await scope('all'); await p.tap('#rows [data-o=gone]'); await p.is(`document.querySelector('#ask').open`); assert.match(await p.text('#ask'), /1 part will have no place/); await ask('Remove');
    await p.toast(/Desk organizer is removed/); await p.is(`location.pathname == '/settings/storage'`); await until(() => place('btn'), undefined); await p.tap('#toast button', 'Undo'); await until(() => place('btn'), '@desk/1'); await p.is(`!!document.querySelector('#rows [data-page="set-storage:desk"]')`);
  });

  quiet(p);
};
