// History in Settings: each change and each event has a row, Undo works there, and nothing moves on a press.
import assert from 'node:assert/strict';
import { quiet, wait } from './open.mjs';
import { ORGANIZER } from './organizers.mjs';
import { person } from './ways.mjs';

const J = JSON.stringify;

export const history = size => async t => {
  const { p, phone, back, press } = await person(t, size);
  const rows = () => p.evaluate(`return [...document.querySelectorAll('#rows [data-k=log], #rows [data-log]')].map(e => [e.querySelector('.n').firstChild.data, e.querySelector('small')?.textContent ?? '', e.querySelector('.v').textContent])`);
  const row = words => `[...document.querySelectorAll('#rows [data-k=log]')].find(e => e.textContent.replaceAll('\\u00a0', ' ').includes(${J(words)}))`;
  const see = async (...want) => { for (let i = 0; ; i++) { const got = (await rows()).slice(0, want.length).map(r => r.slice(0, 2).join(' | ').replaceAll('\u00a0', ' ')); if (J(got) == J(want)) return; if (i == 100) assert.deepEqual(got, want); await wait(50); } };
  const put = async (id, set) => ({ do: 'edit', id, rev: (await p.now())(id).rev, set });
  const open = async words => { const id = await p.evaluate(`const e = ${row(words)}; return e?.dataset.i`); assert.ok(id, words); await p.tap(`#rows [data-k=log][data-i="${id}"]`); await p.is(`document.querySelector('#rows .un')`); await wait(300); };
  // The place of the open row and of the list below it, and of everything else that is on the screen
  const places = () => p.evaluate(`const r = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(x => +x.toFixed(2)); }; return [...document.querySelectorAll('#rows [aria-expanded=true], #rows .who, #rows .who .b, #rows .inner, #rows .inner a')].map(r)`);

  await t.test('a change of the person and one of another device both stand at the top', async () => {
    await p.go('part-ledr'); await p.tap('#rows [data-k=edit][data-i=owned]'); await p.tap('[data-add="1"][data-of=owned]'); await p.toast(/6 owned/);
    await p.go('settings'); await press('#ls a[data-page="set-history"]'); assert.equal(await p.evaluate('return location.pathname'), '/settings/history'); await see('Red LED, 5 mm | 5 → 6 owned');
    assert.equal((await p.all('#rows h3'))[0], 'Today'); await p.other(ORGANIZER); await p.other(await put('ledr', { place: 'Desk organizer, A1' }), await put('uno', { place: 'Desk organizer, B1' }));
    await p.evaluate('refresh(); return 1'); await see('From another device | 2 parts', 'Desk organizer | Added to Pinbin', 'Red LED, 5 mm | 5 → 6 owned');
  });

  await t.test('an open row and its list are one block, and Undo stands at its right edge', async () => {
    await open('From another device'); assert.deepEqual(await p.evaluate(`return [...document.querySelectorAll('#rows .inner .r')].map(e => e.innerText.replace(/\\s*\\n\\s*/g, ' | ').replaceAll('\\u00a0', ' '))`), ['Red LED, 5 mm | Drawer 2 → Desk organizer, A1', 'Arduino Uno, copy | Desk organizer, B1']);
    const [colors, right] = await p.evaluate(`const g = e => document.querySelector('#rows ' + e), c = e => getComputedStyle(g(e)).backgroundColor, x = e => Math.round(g(e).getBoundingClientRect().right); return [[c('[aria-expanded=true]'), c('.un'), c('.inner')], [x('.who .b'), x('.inner .v')]]`);
    assert.equal(new Set(colors).size, 1, colors.join()); assert.equal(right[0], right[1]);
  });

  await t.test('Undo moves nothing, also when a new row comes at the top', async () => {
    const was = await places(); assert.equal(was.length, 6); await p.tap('#rows .who button', 'Undo'); await p.toast(/Undone/); await p.is(`document.querySelector('#rows [aria-expanded=true] .v').textContent == 'Undone'`); await wait(300);
    assert.deepEqual(await places(), was); assert.equal((await p.now())('ledr').place, 'Drawer 2'); assert.equal((await p.now())('uno').place, undefined);
    await p.evaluate(`ST.sel = null; paint(); return 1`); await see('Undo: From another device | 2 parts'); assert.deepEqual((await rows()).slice(0, 2).map(r => r[2] == 'Undone'), [false, true]);
  });

  await t.test('a part opens from its row, and Back shows the same open row', async () => {
    await open('5 → 6 owned'); await p.tap('#rows .inner a'); await p.is(`location.pathname == '/parts/red-led-5-mm'`); await back(); await p.is(`location.pathname == '/settings/history' && document.querySelector('#rows [aria-expanded=true]')`); assert.match(await p.text('#rows [aria-expanded=true]'), /5 → 6 owned/);
    await p.other(await put('screw-9', { name: 'Screw, nine' })); await p.other({ do: 'remove', id: 'screw-9', rev: (await p.now())('screw-9').rev }); await p.evaluate('refresh(); return 1'); await see('Screw, nine | Removed');
    await open('Removed'); assert.deepEqual(await p.evaluate(`return [document.querySelectorAll('#rows .inner a').length, document.querySelector('#rows .inner').innerText]`), [0, 'Screw, nine'], 'a part that is gone has no page');
    await p.tap('#rows .who button', 'Undo'); await p.toast(/Undone/); await see('Screw, nine | Brought back');
  });

  await t.test('the steps of a project on one day are one row', async () => {
    await p.go('project-night'); await p.evaluate(`const pr = PLAN.night, S = flatSteps(pr); for (const s of S.slice(0, 3)) await setDone(pr, s, true); return 1`); await p.go('/settings/history'); await see('Night light | Started. 3 steps done');
    await open('3 steps done'); assert.equal((await p.all('#rows .inner .r')).length, 4); assert.match((await p.all('#rows .inner .r'))[1], /^Done: /); assert.equal(await p.evaluate(`return !!document.querySelector('#rows .who')`), false);
  });

  await t.test('links and backups have rows too', async () => {
    await wait(1100); // Two things in one second have no fixed order
    await p.evaluate(`for (const m of ['POST', 'DELETE']) await fetch('/api/links/night', { method: m }); await fetch('/api/backup'); return 1`); await p.go('/settings/history');
    await see('Backup downloaded | ', 'Night light | Sharing stopped', 'Night light | Shared with a link'); await open('Sharing stopped'); assert.equal(await p.text('#rows .inner a'), 'Night light');
    const edges = await p.evaluate(`return [...new Set([...document.querySelectorAll('#rows .sc > .set > ul > li > .r > .v, #rows .sc > .set > ul > li[data-log] > .v')].map(e => e.getBoundingClientRect().right.toFixed(1)))]`); assert.equal(edges.length, 1, 'all times have one right edge: ' + edges);
  });

  await t.test('older changes come with a press, and the open row stays', async () => {
    for (let i = 0; i < 55; i++) await p.other({ do: 'add', id: 'box', more: 1 }); await p.go('/settings/history'); await p.is(`document.querySelector('[data-older]')`); assert.equal((await rows()).length, 50);
    const y = () => p.evaluate(`return ${row('40 → 41')}.getBoundingClientRect().top`); await open('40 → 41'); const was = await y(); await p.other({ do: 'add', id: 'box', more: 1 }); await p.evaluate('await refresh(); return 1'); await p.is(row('56 → 57')); await wait(200); assert.equal(await y(), was);
    await p.tap('[data-older]'); await p.is(`!document.querySelector('[data-older]')`); const all = (await rows()).map(r => r.join()); assert.ok(all.length > 60, all.length); assert.equal(all.filter(x => /owned/.test(x) && /^Clear box/.test(x)).length, 56); assert.match(await p.text('#rows [aria-expanded=true]'), /40 → 41/);
    assert.equal((await p.all('#rows h3')).length, new Set(await p.all('#rows h3')).size, 'each day stands there once');
  });

  await t.test('no answer from the server: the page says it, and the next look works', async () => {
    await p.evaluate(`window.F0 = window.fetch; window.ASKED = 0; window.fetch = async (...a) => { if (/api.log/.test(a[0])) { ASKED++; throw Error('off'); } return F0(...a); }; goTo('set-history'); return 1`); await p.other({ do: 'add', id: 'box', more: 1 });
    await p.tap(phone ? '#open [data-back]' : '#ls a[data-page="set-backup"]'); if (phone) await p.is(`document.querySelector('#ls a[data-page="set-history"]')`); await p.evaluate(`goTo('set-history'); return 1`); await wait(200); assert.ok((await rows()).length > 50, 'what was there stays'); const n = await p.evaluate('return ASKED'); assert.ok(n > 0 && n < 5, `it asked ${n} times`); await wait(300); assert.equal(await p.evaluate('return ASKED'), n, 'it does not ask without an end');
    await p.evaluate(`window.fetch = F0; goTo('set-backup'); return 1`); await wait(100); await p.evaluate(`goTo('set-history'); return 1`); await p.evaluate('await refresh(); return 1'); await p.is(row('57 → 58'));
  });

  quiet(p);
};
