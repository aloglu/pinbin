// What a person does on each page of Pinbin, and what must happen.
import assert from 'node:assert/strict';
import { turned } from './wiring.mjs';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { auditPage } from './audit.mjs';
import { saveCoverage } from './cdp.mjs';
import { ORGANIZER } from './organizers.mjs';
import { NEW_MODEL } from './own-model.mjs';
import { NO_PAINT_FOR, open, quiet, server, wait } from './open.mjs';

const J = JSON.stringify;
const PROFILE = { desktop: 'desktop', phone: 'mobile-portrait', sideways: 'mobile-landscape' };

export const use = size => async t => {
  const p = await open(await server(t), PROFILE[size]), phone = size != 'desktop';
  const saved = async (id, f, want) => { for (let i = 0; i < 300; i++) { if ((await p.now())(id)[f] === want) return; await wait(50); } // Long, because the page saves a moment later, and a busy computer is slow
    assert.equal((await p.now())(id)[f], want); };
  t.after(async () => { await saveCoverage(p); await p.close(); });

  await t.test('the list shows every group, and a part opens', async () => {
    await p.go('');
    assert.deepEqual((await p.all('#ls h3')).slice(0, 3), ['Boards', 'Screens', 'Lights and sound']);
    assert.match((await p.all('#ls a')).find(x => /Yellow LED/.test(x)), /Not counted/);
    assert.equal((await p.all('#ls a')).find(x => /Air sensor/.test(x)), undefined, 'it is ordered, so it stands in To Buy only');
    await p.tap('#ls a[data-page="part-lcd"]');
    await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Text screen, 16 × 2'`);
    assert.match(await p.text('#rows [data-k=edit][data-i=place]'), /Place\s+Blue box/);
  });

  await t.test('a long name shows completely, and the bar on a phone keeps its height', async () => {
    await p.go('part-lcd'); const look = name => p.evaluate(`P.lcd.name = ${J(name)}; paint(); const h = document.querySelector(${J(size == 'phone' ? '#open h1' : 'h1')}), r = h.getBoundingClientRect(), b = document.querySelector('#bar').getBoundingClientRect(); return { bar: b.height, inside: !h.closest('#open') || r.top >= b.top && r.bottom <= b.bottom, all: h.scrollHeight < r.height + 6, size: getComputedStyle(h).fontSize }`), was = await p.evaluate('return P.lcd.name');
    const short = await look('Lamp'), long = await look('Sensor for damp air and the wind outside, with a round screen, B1'), most = await look('Sensor for the damp air and the wind outside, with a round screen and 2 plugs, B1'); // 65 letters, and 80, the most that a name can have
    assert.ok(short.inside && short.all); assert.deepEqual([long.bar, long.inside, long.all, most.bar, most.inside], [short.bar, true, true, short.bar, true]); if (size == 'phone') assert.deepEqual([short.size, long.size], ['20px', '15px']);
    assert.deepEqual(await look('Lamp'), short); await look(was); // And back again
  });

  await t.test('a new count is saved, and Undo takes it back', async () => {
    await p.go('part-ledr'); assert.match(await p.text('#rows [data-k=edit][data-i=owned]'), /Owned\s+5/); await p.tap('#rows [data-k=edit][data-i=owned]');
    await p.evaluate(`for (let i = 0; i < 2; i++) document.querySelector('[data-add="1"][data-of=owned]').click(); return 1`); // In one moment, so a slow computer does not make two changes of it. Other tests really press this button
    assert.equal(await p.evaluate(`return document.querySelector('#f-owned').value`), '7'); // At once, before it is saved
    await p.toast(/Red LED, 5 mm: 7 owned/); await saved('ledr', 'owned', 7);
    assert.ok(Math.abs(await p.evaluate(`return innerHeight - document.querySelector('#toast').getBoundingClientRect().bottom`) - 16) <= 2, 'toast sits near the bottom without a Done bar');
    await p.tap('#toast button', 'Undo'); await p.toast(/Undone/); await saved('ledr', 'owned', 5);
    await p.is(`document.querySelector('#f-owned').value == '5'`);
  });

  await t.test('a part that nobody counted gets its number', async () => {
    await p.go('part-ledy'); assert.match(await p.text('#rows [data-k=edit][data-i=owned]'), /Not counted/); await p.tap('#rows [data-k=edit][data-i=owned]'); assert.equal(await p.evaluate(`return document.querySelector('#f-owned').value`), '');
    await p.write('#f-owned', '12'); await p.key('Enter');
    await saved('ledy', 'owned', 12);
    assert.equal((await p.now())('ledy').count, undefined);
  });

  await t.test('a count never goes below zero', async () => {
    await p.go('part-lcd'); await p.tap('#rows [data-k=edit][data-i=owned]');
    await p.tap('[data-add="-1"][data-of=owned]'); await saved('lcd', 'owned', 0);
    assert.equal(await p.evaluate(`return document.querySelector('[data-add="-1"][data-of=owned]').disabled`), true);
    await p.tap('[data-add="1"][data-of=owned]'); await saved('lcd', 'owned', 1);
  });

  await t.test('a press counts when the page draws itself again under the finger', async () => {
    await p.go('part-lcd'); await p.tap('#rows [data-k=edit][data-i=owned]');
    const press = async (sel, during) => { // Press, do something, and let go
      const [x, y] = await p.evaluate(`const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`);
      const hand = down => phone ? p.send('Input.dispatchTouchEvent', { type: down ? 'touchStart' : 'touchEnd', touchPoints: down ? [{ x, y }] : [] })
        : p.send('Input.dispatchMouseEvent', { type: down ? 'mousePressed' : 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      await hand(true); await during(); await hand(false);
    };
    const rows = () => p.evaluate(`return !!document.querySelector('#old-rows')`), mark = () => p.evaluate(`document.querySelector('#rows .sc').id = 'old-rows'; return 1`), draw = () => p.evaluate('paint(); return 1'); // As when a save ends now
    await mark(); await press('[data-add="1"][data-of=owned]', async () => { await draw(); assert.equal(await rows(), true); });
    await saved('lcd', 'owned', 2);
    await p.tap('[data-add="-1"][data-of=owned]'); await saved('lcd', 'owned', 1); await wait(200);
    await mark(); await press('h1', async () => { await draw(); await wait(150); assert.equal(await rows(), true); }); // This press does nothing, and the page still draws itself afterward
    await p.is(`!document.querySelector('#old-rows')`, 'the paint that waited');
  });

  await t.test('leaving a part right after a press still saves the count', async () => {
    await p.go('part-box'); assert.equal(await p.evaluate(`return document.querySelector('#zoom').checkVisibility()`), false); // There is no picture of this part
    await p.tap('#rows [data-k=edit][data-i=owned]'); await p.tap('[data-add="1"][data-of=owned]');
    await p.evaluate(`goTo('part-uno'); return 1`); await saved('box', 'owned', 2);
    assert.equal(await p.evaluate(`return document.querySelector('#zoom').checkVisibility()`), true);
  });

  await t.test('− right after + , while + is still on its way, takes one away', async () => { // The owner saw 0 instead of 1
    await p.go('part-box'); await p.tap('#rows [data-k=edit][data-i=owned]'); const n = (await p.now())('box').owned, shows = x => p.evaluate(`return document.querySelector('#f-owned').value`).then(v => assert.equal(v, String(x)));
    await p.evaluate(`const f = window.fetch; window.HOLD1 = new Promise(r => { window.LET = r; }); window.fetch = async (...a) => { if (/changes/.test(a[0])) await HOLD1; return f(...a); }; return 1`);
    await p.tap('[data-add="1"][data-of=owned]'); await p.is('!ST.pend'); await shows(n + 1); await p.tap('[data-add="-1"][data-of=owned]'); await shows(n); await p.evaluate('LET(); return 1');
    await p.is(`!ST.pend && !Object.keys(SENT).length`); await saved('box', 'owned', n); await shows(n);
  });

  await t.test('another photo never shows the last one first', async () => {
    await p.go('part-charger'); await p.is(`document.querySelector('#photo').naturalWidth`);
    assert.equal(await p.evaluate(`const i = document.querySelector('#photo'); showPart({ id: 'x', name: 'x', photo: 'not-here-yet.jpg' }, true); return i.complete && i.naturalWidth`) || 0, 0);
  });

  await t.test('the words about a model that is on its way never lie over a photo or a flat drawing', async () => {
    const words = () => p.evaluate(`return document.querySelector('#wait').checkVisibility()`), coming = h => p.evaluate(`window.WAS ??= ST.models; ST.models = 'coming'; setMode('3d'); goTo('${h}'); paint(); return 1`);
    await p.go('part-uno');
    await coming('part-uno'); assert.equal(await words(), true); await p.evaluate(`setMode('flat'); return 1`); assert.equal(await words(), false);
    await coming('part-uno'); assert.equal(await words(), true); await p.evaluate(`goTo('part-charger'); paint(); return 1`); await p.is(`!document.querySelector('#photo').hidden`); assert.equal(await words(), false);
    await p.evaluate(`ST.models = WAS; setMode('3d'); return 1`);
  });

  const field = f => p.tap(`#rows [data-k=edit][data-i=${f}]`), leave = () => p.evaluate(`document.activeElement.blur(); return 1`);
  const choose = v => p.evaluate(`const s = document.querySelector('#f-place'); s.focus(); s.value = ${J(v)}; for (const e of ['input', 'change']) s.dispatchEvent(new Event(e, { bubbles: true })); return 1`), options = () => p.all('#f-place option');
  await t.test('choose the place of a part from a list, or write a new one', async () => {
    await p.go('part-uno'); await field('place'); assert.deepEqual(await options(), ['None', 'Blue box', 'Drawer 2', 'New place…']);
    await choose('Drawer 2'); await p.toast(/Place: Drawer 2/); await saved('uno', 'place', 'Drawer 2');
    await choose(' new'); assert.deepEqual(await p.evaluate(`const e = document.activeElement; return [e.id, e.tagName, e.value]`), ['f-place', 'INPUT', '']); // Ready for the name
    await p.key('Enter'); await p.is(`document.querySelector('#f-place').tagName == 'SELECT'`); assert.equal(await p.evaluate(`return document.querySelector('#f-place').value`), 'Drawer 2'); // No name, so nothing changes
    await choose(' new'); await p.write('#f-place', 'Drawer 9'); await p.key('Enter'); await p.toast(/Place: Drawer 9/); await saved('uno', 'place', 'Drawer 9');
    await p.is(`document.querySelector('#f-place').value == 'Drawer 9'`); assert.deepEqual(await options(), ['None', 'Blue box', 'Drawer 2', 'Drawer 9', 'New place…']);
    await choose(' new'); await p.write('#f-place', 'blue BOX'); await p.key('Enter'); await saved('uno', 'place', 'Blue box'); // The same place, not a second one
    assert.match(await p.text('#rows [data-k=edit][data-i=place]'), /Place/); await field('note'); await p.is(`/Blue box/.test(document.querySelector('#rows [data-k=edit][data-i=place]')?.innerText)`); // The server has it a moment before the page shows it
    assert.equal(await p.evaluate(`return !!document.querySelector('#f-place')`), false); // One row is open at a time
    await field('place'); await choose(''); await p.toast(/Place cleared/); await saved('uno', 'place', undefined); await field('place'); assert.match(await p.text('#rows [data-k=edit][data-i=place]'), /None/);
  });

  await t.test('a note shows bold words, lists and links, and Edit brings its field back', async () => {
    await p.go('part-uno'); await field('note'); assert.equal(await p.evaluate(`return document.activeElement.id`), 'f-note'); // Empty, so ready for the text
    await p.write('#f-note', '# Loose cable\nIt is **very** loose. See [the shop](https://shop.example/x).\n- red: plus'); await leave(); await p.toast(/Note saved/); await p.is(`document.querySelector('#rows .nt')`);
    assert.deepEqual(await p.evaluate(`const n = document.querySelector('#rows .nt'), a = n.querySelector('a'); return [n.querySelector('h4').innerText, n.querySelector('b').innerText, n.querySelector('li').innerText, a.href, a.target, !!document.querySelector('#f-note')]`), ['Loose cable', 'very', 'red: plus', 'https://shop.example/x', '_blank', false]);
    await p.tap('#rows .un button', 'Edit'); assert.deepEqual(await p.evaluate(`const e = document.activeElement; return [e.id, e.selectionStart == e.value.length, e.value.startsWith('# Loose cable')]`), ['f-note', true, true]);
    await leave(); await p.is(`document.querySelector('#rows .nt')`); // Nothing changed
    await p.tap('#rows .un button', 'Edit'); await p.write('#f-note', 'Half a word'); await field('place'); await saved('uno', 'note', 'Half a word'); await p.is(`/Half a word/.test(document.querySelector('#rows [data-k=edit][data-i=note]')?.innerText)`); // Another row opens, and the text is saved. The server has it a moment before the page shows it
    await field('note'); assert.equal(await p.text('#rows .nt'), 'Half a word'); await p.tap('#rows .un button', 'Edit'); await p.write('#f-note', ''); await leave(); await saved('uno', 'note', undefined); await p.is(`document.querySelector('#f-note')`); // An empty note is a field again
    await p.write('#f-note', '<img src=x onerror="window.BAD = 1">'); await leave(); await p.is(`document.querySelector('#rows .nt')`); assert.deepEqual(await p.evaluate(`return [window.BAD, document.querySelectorAll('#rows .nt img').length]`), [undefined, 0].map(x => x ?? null)); await p.tap('#toast button', 'Undo'); await saved('uno', 'note', undefined);
  });

  await t.test('places in Settings: a new one, another name, other parts, and gone', async () => {
    const at = async () => Object.fromEntries((await p.all('#rows [data-page^="set-storage:="]:not(.act) .n')).map(x => x.split(/\n+/))), head = size == 'desktop' ? '#rows header ' : '#open ', url = u => p.is(`location.pathname == '/settings/storage${u}'`), open1 = async n => { await p.go('/settings/storage'); await p.tap(`#rows [data-page="set-storage:=${encodeURIComponent(n)}"]`); }, change = () => p.tap('[data-page$=":change"]'), name = v => p.write(head + '[data-spot]', v), here = () => p.all('#rows .set li .n'), off = () => p.evaluate(`return document.querySelector('[data-o=put]').disabled`);
    await p.go('/settings/storage'); const first = await at(); assert.deepEqual(first, { 'Blue box': '1 part', 'Drawer 2': '2 parts' });
    await open1('Drawer 2'); await url('/drawer-2'); assert.deepEqual((await here()).sort(), ['Red LED, 5 mm', 'Yellow LED, 5 mm']); assert.deepEqual([await p.text('#rows .say'), await p.all('#rows h3'), await p.evaluate(`return document.querySelectorAll('#rows :is(.front, .panel)').length`)], ['2 parts.', ['Lights and sound'], 0], 'a normal list of parts, below the names of their kinds');
    await p.go('/settings/places'); assert.equal(await p.text(head + 'h1'), 'Storage', 'the old address'); await p.tap('#rows [data-page="set-storage:="]'); await p.is(`location.pathname == '/settings/add-a-place'`); assert.equal(await off(), true); assert.match(await p.text('#rows .tray'), /Choose at least one part/); // Without a part there is no place
    await p.write('#rows [data-o-find]', 'screw 12'); await p.tap('[data-tick="screw-12"]'); await p.tap('[data-o=put]'); await p.toast(/Write a name for the place first/); await name('Tool wall'); assert.match(await p.text('#rows .tray'), /Tool wall\s+1 part, 1 new/);
    await p.write('#rows [data-o-find]', 'zebra'); assert.match(await p.text('#rows .results'), /Nothing matches/); await p.write('#rows [data-o-find]', 'clear box'); await p.tap('[data-tick=box]'); await p.tap('[data-o=put]'); await p.toast(/Tool wall is saved/); await url('/tool-wall'); assert.equal((await here()).length, 2); await p.go('/settings/storage'); assert.deepEqual(await at(), { ...first, 'Tool wall': '2 parts' });
    await open1('Drawer 2'); await p.tap('#rows .set .acts a.k', 'Add parts'); await url('/drawer-2/put'); await p.tap('[data-o=only][data-at=here]'); await p.tap('[data-o=kind]', 'Choose none'); assert.equal(await off(), true, 'a box without parts does not exist'); assert.match(await p.text('#rows .tray'), /Choose at least one part/); await p.tap('[data-tick=ledr]'); await p.tap('[data-o=put]'); await p.toast(/Yellow LED, 5 mm: no place now/); await saved('ledy', 'place', undefined); await url('/drawer-2'); assert.deepEqual(await here(), ['Red LED, 5 mm']);
    await change(); await name('Light drawer'); await p.tap('[data-o=spot]'); await p.toast(/Light drawer is saved/); await saved('ledr', 'place', 'Light drawer'); await url('/light-drawer'); assert.equal(await p.text(head + 'h1'), 'Light drawer'); // The page stays open under its new name
    await p.tap('#toast button', 'Undo'); await saved('ledr', 'place', 'Drawer 2'); await url('/drawer-2'); await p.other({ do: 'edit', id: 'ledy', rev: (await p.now())('ledy').rev, set: { place: 'Drawer 2' } });
    await open1('Tool wall'); await change(); await name(''); await p.tap('[data-o=spot]'); await p.toast(/Write a name for the place first/); await name('drawer 2'); await p.tap(size == 'desktop' ? '#rows .path a' : '#open [data-back]'); assert.match(await p.text('#ask'), /Leave without saving/); await p.tap('#ask button', 'Cancel');
    await p.tap('[data-o=spot]'); assert.match(await p.text('#ask'), /Put both together/); await p.tap('#ask button', 'Cancel'); await wait(100); await saved('box', 'place', 'Tool wall');
    await p.tap('[data-o=nospot]', 'Remove place'); assert.match(await p.text('#ask'), /2 parts will have no place/); await p.tap('#ask button', 'Remove'); await p.toast(/Tool wall is removed/); await url(''); assert.deepEqual(await at(), first); await saved('box', 'place', undefined);
    await p.go('part-lcd'); await field('place'); await p.tap('#rows [data-page="set-storage:=Blue%20box"]'); await url('/blue-box'); assert.deepEqual(await at(), {}); assert.equal(await p.text(head + 'h1'), 'Blue box', 'the row Place of a part leads to its box');
  });

  await t.test('two devices: nothing is lost, and the person decides', async () => {
    await p.go('part-charger');
    const rev = async () => (await p.now())('charger').rev;
    await p.other({ do: 'edit', id: 'charger', rev: await rev(), set: { note: 'From the tablet' } });
    await p.tap('#rows [data-k=edit][data-i=note]'); await p.write('#f-note', 'From this device'); await p.evaluate(`document.activeElement.blur(); return 1`);
    await p.toast(/changed on another device: “From the tablet”/);
    assert.equal((await p.now())('charger').note, 'From the tablet');
    assert.equal(await p.evaluate(`return document.querySelector('#f-note').value`), 'From this device'); // The typed text is still there
    await p.tap('#rows [data-k=edit][data-i=note]'); assert.match(await p.text('#rows .uns'), /Not saved yet/); // Also when the row is closed
    await p.tap('#toast button', 'Save mine'); await saved('charger', 'note', 'From this device');
    // A change to another field does not disturb anything
    await p.other({ do: 'edit', id: 'charger', rev: await rev(), set: { place: 'Shelf' } });
    await p.tap('#rows [data-k=edit][data-i=note]'); await p.tap('#rows .un button', 'Edit'); await p.write('#f-note', 'Second note'); await p.evaluate(`document.activeElement.blur(); return 1`); await saved('charger', 'note', 'Second note');
    assert.equal((await p.now())('charger').place, 'Shelf');
  });

  await t.test('history shows each change, and Undo works there too', async () => {
    await p.go('part-charger'); await p.tap('#rows [data-tab=History]');
    await p.is(`document.querySelectorAll('#rows [data-k=past]').length >= 4`);
    assert.match((await p.all('#rows [data-k=past]'))[0], /Note: From this device → Second note/);
    await p.tap('#rows [data-k=past]'); await p.is(`/You, .*Changed the note/.test(document.querySelector('#rows .un')?.innerText)`);
    await p.tap('#rows .un button', 'Undo'); await saved('charger', 'note', 'From this device');
    await p.is(`document.querySelectorAll('#rows [data-k=past]')[1]?.innerText.includes('Undone')`);
    await p.evaluate(`[...document.querySelectorAll('#rows [data-k=past]')].at(-1).click(); return 1`); await wait(80);
    assert.equal((await p.all('#rows .un button')).length, 0); // The import made the part, so there is nothing to undo here
  });

  await t.test('pins of a part without a drawing come from its record', async () => {
    await p.go('part-charger');
    await p.tap('#rows [data-tab=Pins]'); await p.tap('#rows [data-k=pin][data-i="1"]');
    assert.match(await p.text('#rows [data-k=pin][data-i="1"]'), /B-\s+Battery minus/); assert.match(await p.text('#rows .un'), /Connect this one first/);
    assert.equal(await p.evaluate(`return document.querySelector('#photo').naturalWidth`), 400);
  });

  await t.test('from a part to To Buy and back', async () => {
    await p.go('part-box');
    await p.tap('.cart'); await p.toast(/Clear box is on your To Buy list/);
    await p.is(`document.querySelector('#rows a[data-page^="buy-"]')`); await p.is(`document.querySelector('.cart.on')`); await p.tap('.cart');
    await p.is(`/^To buy: 1/.test(document.querySelector('#rows h2')?.innerText)`);
    assert.match(await p.evaluate(`return document.querySelector('[data-back]').getAttribute('aria-label')`), /Clear box/);
    await p.tap('#rows [data-k=edit][data-i=want]'); await p.tap('[data-add="1"][data-of=want]'); await wait(1100);
    await p.tap('#rows button', 'Ordered'); await p.toast(/Marked as ordered/);
    await p.tap('#rows [data-k=edit][data-i=order]'); await p.write('#f-order', 'Red shop'); await p.key('Enter'); await p.toast(/Order saved/);
    await p.tap('#rows button', 'Arrived'); await p.toast(/Clear box: 2 more/); await saved('box', 'owned', 4);
    await p.is(`!/^buy-/.test(ST.here)`);
    await p.tap('#toast button', 'Undo'); await saved('box', 'owned', 2);
  });

  if (size != 'desktop') await t.test('a part with only a photo has its buttons at the same place', async () => {
    const at = async h => { await p.go(h); return p.evaluate(`return Math.round(document.querySelector('#reset').getBoundingClientRect().right)`); }; assert.equal(await at('part-charger'), await at('part-uno'));
  });
  if (size == 'desktop') await t.test('a part with only a photo: its first button starts where the names of the pictures start', async () => {
    const left = q => p.evaluate(`const e = document.querySelector(${J(q)}), r = document.createRange(); r.selectNodeContents(e); return (e.matches('path') ? e : r).getBoundingClientRect().x`);
    await p.go('part-uno'); const word = await left('#mode [data-mode="3d"]');
    await p.go('part-charger'); assert.equal(await p.evaluate(`return document.querySelector('#mode').checkVisibility()`), false); assert.ok(Math.abs(await left('#zoom path') - word) < 3);
  });

  await t.test('sources', async () => {
    await p.go('part-uno'); await p.tap('#rows [data-tab=Sources]'); const l = await p.all('#rows .srcs li'); assert.equal(l.length, await p.evaluate(`return P.uno.src.length`)); assert.ok(l.length); assert.ok(await p.evaluate(`return !!document.querySelector('#rows [data-k=m3d]')`));
    assert.equal(await p.evaluate(`return [...document.querySelectorAll('#rows .srcs a')].every(a => a.target == '_blank' && a.rel == 'noopener' && a.querySelector('small').innerText == new URL(a.href).hostname.replace(/^www\\./, ''))`), true);
  });

  await t.test('what the person has comes first, and the rest has tabs', async () => {
    const heads = () => p.all('#rows h3'), tabs = () => p.all('#rows .tabs button');
    await p.go('part-uno'); assert.deepEqual(await heads(), ['In your workshop', 'About this part']); const l = await tabs(); assert.deepEqual(l.slice(0, 3), ['Pins', 'Sources', 'History']);
    await p.go('part-ledr'); assert.deepEqual(await tabs(), ['Legs', 'Sources', 'History', 'Similar']); await p.tap('[data-tab=Similar]'); await p.is(`document.querySelector('#rows .sc a.r[data-page="part-ledy"]')`);
  });

  await t.test('one size for the words, one height for the rows, and one meaning for the arrow', async () => {
    for (const h of ['part-uno', 'part-lcd', 'part-c104', 'part-ledr', 'part-charger', 'buy-buy-4']) {
      await p.go(h); await p.is(`document.querySelector('#rows .r')`);
      const r = await p.evaluate(`const R = [...document.querySelectorAll('#rows .r')], css = (e, k, s) => getComputedStyle(e, s)[k];
        return { text: [...new Set(R.flatMap(e => [...e.querySelectorAll('.n,.v')]).map(e => css(e, 'fontSize')))], heads: [...new Set([...document.querySelectorAll('#rows h3')].map(e => css(e, 'fontSize')))], low: Math.min(...R.map(e => e.offsetHeight)), high: Math.max(...R.filter(e => e.querySelector('.n').offsetHeight < 30).map(e => e.offsetHeight)),
          arrows: R.filter(e => css(e, 'content', '::after') != 'none').every(e => e.hasAttribute('aria-expanded')), opens: R.filter(e => e.hasAttribute('aria-expanded')).every(e => css(e, 'content', '::after') != 'none') }`);
      assert.deepEqual(r.text, ['17px'], h); assert.ok(r.heads.length <= 1, h); assert.ok(r.low >= 48 && r.high <= 53, `${h}: ${r.low} to ${r.high}`); assert.deepEqual([r.arrows, r.opens], [true, true], h);
    }
  });

  await t.test('no word moves when a row opens, also when a scrollbar comes', async () => {
    await p.go('part-ledr'); await p.is(`document.fonts.status == 'loaded'`);
    const r = await p.evaluate(`const R = document.querySelector('#rows'), last = () => [...document.querySelectorAll('#rows [data-k=pin]')].at(-1), sc = () => document.querySelector('#rows .sc');
      if (!${phone}) R.style.maxHeight = R.offsetHeight + 'px'; // Full to the last row, so the next word needs a scrollbar
      const words = () => [...document.querySelectorAll('#rows .sc > ul > li > .r')].flatMap(e => [...e.querySelectorAll('.n,.v')]).filter(e => e.offsetWidth).map(e => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return [e.textContent, b.left, b.right]; });
      const a = words(), w = sc().clientWidth, name = last().querySelector('.n'), thin = getComputedStyle(name).fontWeight; last().click(); const b = words(), open = last().querySelector('.n'), bar = w - sc().clientWidth;
      R.style.maxHeight = ''; return { far: Math.max(...a.flatMap((x, i) => [Math.abs(x[1] - b[i][1]), Math.abs(x[2] - b[i][2])])), same: a.length == b.length, thin, thick: getComputedStyle(open).fontWeight, bar }`);
    assert.ok(r.same && r.far < .1, J(r)); assert.deepEqual([r.thin, r.thick], ['400', '600']); if (!phone) assert.ok(r.bar > 0, 'a scrollbar came'); // Real bold letters
  });

  await t.test('a whole order arrives after a yes', async () => {
    await p.go('to-buy');
    assert.ok((await p.all('#ls h3 span')).includes('Blue shop'));
    await p.tap('[data-all="Blue shop"]'); await p.is(`document.querySelector('#ask').open`); assert.match(await p.text('#ask'), /all 2 parts of Blue shop/); await p.tap('#ask button', 'Cancel'); await wait(150); assert.equal((await p.now())('sensor-a').owned, 0);
    await p.tap('[data-all="Blue shop"]'); await p.tap('#ask button', 'All arrived'); await p.toast(/2 parts arrived/);
    await saved('sensor-a', 'owned', 1); await saved('c104', 'owned', 23);
    assert.ok(!(await p.all('#ls h3 span')).includes('Blue shop'));
    await p.tap('#toast button', 'Undo'); await saved('sensor-a', 'owned', 0); await saved('c104', 'owned', 3);
    await p.is(`document.querySelector('[data-all="Blue shop"]')`);
  });

  await t.test('removing from the list asks first', async () => {
    await p.go('buy-buy-4');
    await p.tap('#rows [data-does=remove]'); await p.tap('#ask button', 'Cancel'); assert.ok((await p.now())('buy-4'));
    await p.tap('#rows [data-does=remove]'); await p.tap('#ask button', 'Remove'); await p.toast(/off the list/);
    assert.equal((await p.now())('buy-4'), undefined);
    await p.tap('#toast button', 'Undo'); await p.toast(/Undone/); assert.ok((await p.now())('buy-4'));
  });

  await t.test('search opens over the bar, finds, opens and clears', async () => {
    await p.go(''); const seen = sel => p.evaluate(`return document.querySelector('${sel}').checkVisibility({ visibilityProperty: true })`), line = () => p.evaluate(`return ['#bar', '#ls', '#main'].map(s => Object.values(document.querySelector(s).getBoundingClientRect().toJSON()).join())`);
    assert.equal(await seen('#find'), false); const was = await line();
    await p.tap('#seek'); assert.equal(await p.evaluate(`return document.activeElement.id`), 'find'); await wait(300);
    for (const s of ['#lists a', '.gear', '#seek']) assert.equal(await seen(s), false, `${s} stands behind the open search`);
    assert.deepEqual(await line(), was, 'nothing else moves');
    assert.ok(await p.evaluate(`const f = document.querySelector('.find').getBoundingClientRect(), b = document.querySelector('#bar').getBoundingClientRect(); return f.width > b.width * .8 && f.left >= b.left && f.right <= b.right`), 'the field has the whole bar');
    await p.send('Input.insertText', { text: 'drawer led' }); await p.is(`document.querySelector('#hits').innerText == '2 results'`);
    assert.ok(await p.evaluate(`return document.querySelector('#ls li').getBoundingClientRect().top >= document.querySelector('#ls').getBoundingClientRect().top`), 'the first result is not cut off');
    await p.tap('#clr'); await p.is(`!document.querySelector('#find').checkVisibility() && document.querySelector('#ls h3')`); assert.equal(await seen('#lists a'), true);
    await p.find('zebra'); await p.is(`/Nothing matches “zebra”/.test(document.querySelector('#ls').innerText)`);
    await p.key('Escape'); await p.is(`!document.querySelector('#find').checkVisibility()`); await p.find('red led'); await p.key('Enter');
    await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Red LED, 5 mm'`);
  });

  await t.test('an empty search closes when the person does something else', async () => {
    await p.go(''); await p.tap('#seek'); await p.tap('#ls a[data-page="part-uno"]'); await p.is(`ST.here == 'part-uno'`); await wait(300); assert.equal(await p.evaluate(`return document.querySelector('#find').checkVisibility()`), false);
  });

  await t.test('only the search button opens the search', async () => { // The owner found that a press on the name of a page, or beside the arrow, opened it
    await p.go('part-uno'); const b = await p.evaluate(`const r = document.querySelector('#bar').getBoundingClientRect(), s = document.querySelector('#seek').getBoundingClientRect(); return [r.left, r.width, r.top + r.height / 2, s.left]`);
    for (let x = b[0] + 4; x < b[3] - 1; x += 24) {
      const hit = await p.evaluate(`const e = document.elementFromPoint(${x}, ${b[2]}); if (e.closest('a, [data-share], .cart')) return ''; e.click(); return e.closest('#bar') ? 'bar' : 'other'`);
      if (hit) assert.equal(await p.evaluate(`return document.querySelector('#find').checkVisibility()`), false, `at ${x}`);
    }
  });

  await t.test('a change from another device appears', async () => {
    await p.go('part-c104');
    const v = await p.evaluate('return VERSION');
    await p.other({ do: 'add', id: 'c104', more: 40 });
    await p.evaluate(`document.dispatchEvent(new Event('visibilitychange')); return 1`);
    await p.is(`VERSION > ${v} && /Owned\\s+43/.test(document.querySelector('#rows [data-k=edit][data-i=owned]').innerText)`);
  });

  if (!phone) await t.test('the keyboard is enough', async () => {
    await p.go('part-uno');
    await p.key('/'); assert.equal(await p.evaluate(`return document.activeElement.id`), 'find');
    await p.key('ArrowDown'); await p.key('ArrowDown'); await p.key('ArrowDown'); await p.key('Enter');
    await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Red LED, 5 mm'`); // It passes the headings between the groups
    await p.evaluate(`document.querySelector('#rows [data-k=edit][data-i=owned]').focus(); return 1`); await p.key('Enter'); await p.evaluate(`document.querySelector('#f-owned').focus(); return 1`); await p.key('ArrowUp'); await p.key('Enter'); await saved('ledr', 'owned', 6);
    // Settings theme radio group navigates with arrow keys, and bad place encoding does not crash
    await p.go('/settings/colors'); await p.evaluate(`document.querySelector('[role=radio][aria-checked=true]').focus(); return 1`);
    await p.key('ArrowDown'); assert.equal(await p.evaluate(`return document.activeElement?.dataset.to`), 'light');
    await p.key('ArrowUp'); assert.equal(await p.evaluate(`return document.activeElement?.dataset.to`), 'device');
    await p.go('/settings/storage/=%E0'); assert.match(await p.text('#toast'), /no such page/i); assert.match(p.errors.pop(), /^404 /);
  });

  await t.test('after an update of Pinbin, an open page loads again with the next step, and keeps a fresh count', async () => {
    await p.go('part-ledr'); const own = (await p.now())('ledr').owned;
    await p.evaluate(`window.old = 1; news(); return line`); assert.equal(await p.evaluate(`return document.querySelector('script[type=module]').src.includes('/' + ST.served + '/')`), true);
    await p.tap('#rows [data-k=edit][data-i=owned]'); await p.tap('[data-add="1"][data-of=owned]'); await p.evaluate(`ST.served = 'v-another'; goTo('part-c104'); return 1`);
    await p.is(`!window.old && document.readyState == 'complete' && window.READY && document.querySelector('h1') && ST.here == 'part-c104'`, 'a new page');
    assert.equal((await p.now())('ledr').owned, own + 1);
  });

  await t.test('no connection: the page says so, and Try again saves it', async () => {
    await p.go('part-screw-5'); await p.tap('#rows [data-k=edit][data-i=owned]');
    const net = offline => p.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await net(true);
    await p.tap('[data-add="1"][data-of=owned]'); await p.toast(/Not saved. Pinbin does not answer/);
    await net(false); await p.tap('#toast button', 'Try again'); await saved('screw-5', 'owned', 6);
  });

  await t.test('temporary 429 refusal offers Try again with same ref', async () => {
    await p.go('part-screw-5'); await p.tap('#rows [data-k=edit][data-i=owned]');
    const refs = [];
    let block429 = true;
    const onPause = r => {
      if (!r.request.url.includes('/api/changes')) return p.send('Fetch.continueRequest', { requestId: r.requestId }).catch(() => {});
      if (r.request.postData) refs.push(JSON.parse(r.request.postData).ref);
      if (block429) return p.send('Fetch.fulfillRequest', { requestId: r.requestId, responseCode: 429, responseHeaders: [{ name: 'Content-Type', value: 'text/plain' }], body: Buffer.from('Too many').toString('base64') }).catch(() => {});
      return p.send('Fetch.continueRequest', { requestId: r.requestId }).catch(() => {});
    };
    p.on('Fetch.requestPaused', onPause);
    await p.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/changes*' }] });
    try {
      await p.tap('[data-add="1"][data-of=owned]');
      await p.toast(/Not saved\. Pinbin could not save this right now/);
      assert.equal(await p.text('#toast button'), 'Try again');
      block429 = false;
      await p.tap('#toast button', 'Try again');
      await saved('screw-5', 'owned', 7);
      assert.equal(refs.length, 2); assert.equal(refs[1], refs[0], 'Try again must resend the same ref');
    } finally {
      await p.send('Fetch.disable').catch(() => {});
      for (let i = p.errors.length - 1; i >= 0; i--) if (/^429 .*api\/changes/.test(p.errors[i])) p.errors.splice(i, 1);
    }
  });

  quiet(p);
};

// Every screen, checked for things such as small letters, weak colors, controls that are covered and text that is cut off
const SEARCH = w => `openSearch(); const f = document.querySelector('#find'); f.value = '${w}'; f.dispatchEvent(new Event('input'))`, TAB = t => `document.querySelector('[data-tab=${t}]').click()`;
const SCREENS = {
  parts: [['list', ''], ['settings', 'settings'], ['no photo', 'set-incomplete-no-photo'], ['no place', 'set-incomplete-no-place'], ['all checked', 'set-incomplete-not-checked'], ['the places', 'set-storage'], ['a box', 'set-storage:=Drawer%202'], ['the name of a box', 'set-storage:=Drawer%202:change'], ['parts for a box', 'set-storage:=Drawer%202:put', `putPress.only('here')`], ['a new box', 'set-storage:='], ['an organizer', 'set-storage:desk'], ['a drawer', 'set-storage:desk', `pick('drawer', 1)`], ['a drawer with a suggestion', 'set-storage:desk', `pick('drawer', 2)`], ['the editor', 'set-storage:desk:change'], ['a row in the editor', 'set-storage:desk:change', `inEditor('scope', 'row')`], ['a wrong name', 'set-storage:desk:change', `inEditor('scope', 'one'); const f = document.querySelector('[data-called]'); f.value = 'A2'; editing(f)`], ['a new organizer', 'set-storage:+', `forgetEdit(); paint()`], ['parts for a drawer', 'set-storage:desk:1', `tick('box', true)`], ['a part in a drawer', 'part-uno', `pick('edit', 'place')`], ['another organizer', 'part-lcd', `pick('edit', 'place'); lookIn('desk')`], ['the history', 'set-history'], ['a change of many parts', 'set-history', `[...document.querySelectorAll('#rows [data-k=log]')][0].click()`], ['a change of one part', 'set-history', `[...document.querySelectorAll('#rows [data-k=log]')].find(e => /Added to Pinbin/.test(e.innerText)).click()`], ['the colors', 'set-colors'], ['the backup', 'set-backup'], ['a board', 'part-uno'], ['details away', 'part-uno', `const b = document.querySelector('#fold'); if (b.checkVisibility()) b.click()`], ['pin', 'part-uno', `pick('pin', 4)`], ['fact', 'part-uno', `pick('fact', 0)`], ['sources', 'part-uno', TAB('Sources')], ['similar', 'part-ledr', TAB('Similar')], ['history', 'part-uno', TAB('History')], ['flat', 'part-uno', `setMode('flat')`],
    ['four pins', 'part-finder'], ['a new model', 'part-thing'], ['a new model in the list', '', SEARCH('every shape')], ['a new model to delete', 'part-thing', `DOES.dropModel()`], ['long model', 'part-long-pins'], ['legs', 'part-ledr'], ['photo', 'part-charger'], ['no picture', 'part-box'], ['holes', 'part-bread', `document.querySelector('#rows [data-k=strip]').click()`], ['long line', 'part-bread', `pick('strip', 63)`], ['a note', 'part-uno', `pick('edit', 'note')`], ['a note to read', 'part-uno', `P.uno.note = '# Loose\\n**Red** and *black*, [shop](https://a.example)\\n- one\\n\\nhttps://a.example/' + 'long/'.repeat(20); pick('edit', 'note')`], ['a place', 'part-lcd', `pick('edit', 'place')`], ['a new place', 'part-lcd', `pick('edit', 'place'); write('place')`], ['a count', 'part-uno', `pick('edit', 'owned')`], ['a resistor', 'find-resistor-220'], ['an unusual resistor', 'find-resistor-230'],
    ['to buy', 'to-buy'], ['a row to buy', 'buy-buy-4'], ['ordered', 'buy-buy-1'], ['remove', 'buy-buy-4', `DOES.remove()`], ['an order arrives', 'to-buy', `document.querySelector('[data-all]').click()`], ['search', '', `openSearch()`], ['found', 'part-uno', SEARCH('light')], ['nothing found', '', SEARCH('zebra')], ['message', 'part-uno', `toast('Note was changed on another device: “A long text that somebody wrote there”. Your text is not saved.', () => {}, 'Save mine')`]],
  projects: [['projects', 'projects'], ['archive', 'projects', `PROJECT.night.archived = true; ST.archive = true; ST.drawnRows = ''; paint()`], ['in the archive', 'project-night'], ['found in the archive', 'projects', SEARCH('night')], ['out of the archive', 'project-night', `delete PROJECT.night.archived; ST.archive = null; paint()`], ['draft', 'project-draft-1'], ['draft step', 'project-draft-1', `pick('step', 4)`], ['draft deletion', 'project-draft-1', `DOES.bin()`], ['project', 'project-night'], ['solder', 'project-meter'], ['variant', 'project-meter', `document.querySelector('[data-v=a]').click()`], ['turned', 'project-meter', `document.querySelector('#turn').click()`],
    ['test step', 'project-night', `pick('step', 2)`], ['part step', 'project-timer', `pick('step', 4)`], ['wire step', 'project-timer', `pick('step', 13)`], ['solder step', 'project-meter', `pick('step', 7)`], ['colors', 'project-timer', `pick('step', 13); document.querySelector('[data-pal]').click()`], ['a word', 'project-night', `pick('step', 14); document.querySelector('#rows .w').click()`],
    ['wire', 'project-meter', `pick('wire', 3)`], ['part of a project', 'project-timer', `pick('obj', 'ec11')`], ['a part from a project', 'project-night', `pick('obj', 'ldr'); DOES.open()`], ['checks', 'project-meter', `pick('chk', 0)`], ['help', 'project-night', `pick('help', 0)`], ['program', 'project-night', TAB('Program')],
    ['flat', 'project-night', `setMode('flat'); pick('step', 6)`], ['flat side', 'project-meter', `setMode('flat'); setSide('front')`], ['moved', 'project-night', `pick('step', 6); zoomBy(1)`]],
};
export const audit = (size, what, theme) => async t => {
  const p = await open(await server(t, 'projects', 'draft'), PROFILE[size], true), phone = size != 'desktop', found = [];
  t.after(async () => { await saveCoverage(p); await p.close(); });
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'hover', value: phone ? 'none' : 'hover' }, { name: 'pointer', value: phone ? 'coarse' : 'fine' }] });
  if (what == 'parts') { await p.other(ORGANIZER); await p.other(NEW_MODEL); const now = await p.now(), put = (id, set) => ({ do: 'edit', id, rev: now(id).rev, set }); await p.other(put('uno', { place: 'Desk organizer, A1' }), put('ledr', { suggest: { place: 'Desk organizer, A2', why: 'Lights together' } }), put('btn', { suggest: { place: 'Desk organizer, Long things' } })); }
  await p.go('');
  for (const [name, h, act] of SCREENS[what]) {
    await p.evaluate(`document.querySelector('#ask').close(); ST.tab = {}; ST.sel = null; ST.shut = false; VIEW.mode = '3d'; setQ(''); document.querySelector('#toast').hidden = true; ST.painted = ''; goTo('${h || 'parts'}'); paint(); return 1`);
    await wait(150);
    if (/^(part|project)-/.test(h) && !/photo|no picture/.test(name)) await p.waitFor('is3() || isFlat()', 'the 3D model', 25000); // Without a graphics card, a busy computer needs long for this
    if (act) { await p.evaluate(act + '; return 1'); await wait(200); }
    found.push(...(await auditPage(p)).map(f => `${name}: ${f.check}, ${f.where}, ${f.detail}`));
  }
  assert.deepEqual(found, []);
  quiet(p);
};

// Projects: Pinbin saves each step, and a second device goes on from there
async function projectPage(t, size) {
  const url = await server(t, 'projects'), p = await open(url, PROFILE[size], true);
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const build = async () => (await p.now())('build-night-1'), until = async (f, what) => { for (let i = 0; i < 80; i++) { if (f(await build())) return; await wait(50); } assert.fail(`${what}: ${J(await build())}`); };
  return { p, phone: size != 'desktop', build, until, step: n => p.is(`/^Step ${n} of/.test(document.querySelector('.at span')?.innerText)`, `step ${n}`) };
}
// In each step of each project, no name lies on another name: the legs, and the words for the way to the hole, such as 2 down
export const stepNames = size => async t => {
  const { p } = await projectPage(t, size); await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); // The view is there at once
  let words = 0;
  for (const id of ['meter', 'night', 'timer']) {
    await p.go('project-' + id); for (const mode of ['3d', 'flat']) {
      await p.evaluate(`setMode('${mode}'); ST.sel = null; pick('step', 1); return 1`); await p.is(mode == '3d' ? 'is3() && M3.cur?.ready' : `document.querySelector('#flat svg')`, 'the picture');
      const [ways, bad] = await p.evaluate(`const bad = [], two = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); let ways = 0;
        for (let k = 0; k < flatSteps(planNow()).length; k++) {
          ST.sel = null; pick('step', k); await two(); if (is3()) { M3.draw(); await two(); } if (stepNow().path) ways++;
          const l = [...document.querySelectorAll('#over .tag')].map(g => [g.querySelector('text').textContent, g.querySelector('rect').getBoundingClientRect()]);
          l.forEach(([a, r], i) => l.slice(i + 1).forEach(([b, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) bad.push('step ' + (k + 1) + ': ' + a + ' and ' + b); }));
        } return [ways, bad]`);
      words += ways; assert.deepEqual(bad, [], `${id}, ${mode}`);
    }
  }
  assert.ok(words > 10, 'some steps show the way to a hole');
  for (const id of ['meter', 'timer']) { // Also while the view turns, on a board for solder and with loose boards
    await p.go('project-' + id); await p.evaluate(`setMode('3d'); ST.sel = null; pick('step', 1); return 1`); await p.is('is3() && M3.cur?.ready'); const [n, bad] = await p.evaluate(turned(0, 3)); assert.ok(n > 100, `${n} names`); assert.deepEqual(bad, [], id);
  }
  // A wire on a board for solder lies on its way. It does not hang above it, and the board gets lighter, because it is dark
  await p.go('project-meter'); await p.evaluate(`setMode('3d'); ST.sel = null; pick('step', flatSteps(planNow()).findIndex(s => s.wire)); return 1`); await p.is('is3() && M3.cur?.ready');
  assert.deepEqual(await p.evaluate(`M3.render(); const o = M3.cur.it.find(o => o.userData.id == wireNow().id); return [o.position.y, M3.cur.glass, document.querySelectorAll('#over .th').length]`), [0, false, 0]);
  // Parts that sit in female sockets on a board for solder are lifted 8.5 mm automatically, while directly soldered parts sit at 0
  assert.deepEqual(await p.evaluate(`const yOf = id => M3.cur.it.find(o => o.userData.id == id).children[0].children[0].children[0].position.y; return [yOf('main'), yOf('screen'), yOf('knob')]`), [8.5, 8.5, 0]);
  // The words stay at their usual place. If a name is there, they take the nearest free one
  assert.deepEqual(await p.evaluate(`const holes = [[100, 100], [100, 120]], usual = [40, 88]; return [freePlace(usual, holes, 50, [], []), freePlace(usual, holes, 50, [[30, 80, 60, 28]], [])]`), [[40, 88], [28, 108]]); // Left of the second hole: directly below the name, and nearer than the right side
  quiet(p);
};
export const projectSteps = size => async t => {
  const { p, phone, build, until, step } = await projectPage(t, size);

  await t.test('the list says the state of each project', async () => {
    await p.go('projects');
    assert.deepEqual((await p.all('#ls h3')), ['Plans']);
    assert.match((await p.all('#ls a')).join('|'), /Knob timer\s+Not started\|Night light\s+Not started\|Test meter\s+Waits for parts/);
    await p.tap('#ls a[data-page="project-night"]'); await p.is(`document.querySelector('h1')?.innerText == 'Night light'`);
    await p.is('is3()', 'the 3D model');
  });

  await t.test('Done saves the step and goes on to the next one', async () => {
    await p.tap('#rows button', 'Start'); await step(1);
    await p.tap('[data-done]', 'Done'); await step(2);
    await until(b => b?.done.join() == 'unplug-everything', 'step 1 is saved');
    await p.tap('[data-done]', 'Done'); await step(3);
    await until(b => b.done.length == 2, 'step 2 is saved');
    await p.tap('[data-home]'); await p.is(`document.querySelector('#rows .g')`); assert.match(await p.text('#rows .g'), /Get ready\s+2 of 4/);
    if (size == 'phone') {
      const stuck = await p.evaluate(`const pg = document.querySelector('#pg'); pg.scrollTop = 950; const bar = Math.round(document.querySelector('#list').getBoundingClientRect().bottom); const min = Math.min(...[...document.querySelectorAll('#rows .g')].map(e => Math.round(e.getBoundingClientRect().top))); pg.scrollTop = 0; return { bar, min };`);
      assert.ok(stuck.min >= stuck.bar, `sticky step headers stay below top bar (${stuck.min} >= ${stuck.bar})`);
    }
  });

  await t.test('after loading the page again, it goes on with the first open step', async () => {
    await p.go('project-night');
    await p.tap('#rows button', 'Go on with step 3'); await step(3);
    await p.tap('[data-nav="-1"]'); await step(2);
    await p.tap('[data-done]', 'Not done'); await until(b => b.done.join() == 'unplug-everything', 'step 2 is open again');
    await p.is(`document.querySelector('[data-done]').innerText == 'Done'`);
  });

  await t.test('a step from another device appears, and no mark is lost', async () => {
    const b = await build();
    await p.other({ do: 'edit', id: b.id, rev: b.rev, set: { done: ['turn-the-breadboard', 'unplug-everything'] } });
    await p.tap('[data-nav="1"]'); await step(3);
    await p.tap('[data-done]', 'Done'); await until(x => x.done.length == 3, 'both marks are there');
    await p.is(`document.querySelectorAll('.bars .o').length == 3`);
  });

  await t.test('without a connection the step stays done, and Pinbin saves it later', async () => {
    const net = offline => p.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await step(4); await net(true);
    await p.tap('[data-done]', 'Done'); await step(5); await p.toast(/Your marks stay on this device/);
    if (phone) assert.ok(await p.evaluate(`return document.querySelector('#toast').getBoundingClientRect().bottom <= document.querySelector('.do').getBoundingClientRect().top`), 'toast sits above the Done bar on a phone');
    assert.equal((await build()).done.length, 3);
    await net(false); await p.evaluate(`document.dispatchEvent(new Event('visibilitychange')); return 1`);
    await until(x => x.done.length == 4, 'saved later');
  });

  await t.test('a temporary 429 refusal keeps a step mark on the device and saves it later', async () => {
    let block429 = true;
    const onPause = r => {
      if (!r.request.url.includes('/api/changes')) return;
      if (block429) return p.send('Fetch.fulfillRequest', { requestId: r.requestId, responseCode: 429, responseHeaders: [{ name: 'Content-Type', value: 'text/plain' }], body: Buffer.from('Too many').toString('base64') }).catch(() => {});
      return p.send('Fetch.continueRequest', { requestId: r.requestId }).catch(() => {});
    };
    p.on('Fetch.requestPaused', onPause);
    await p.send('Fetch.enable', { patterns: [NO_PAINT_FOR, { urlPattern: '*/api/changes*' }] });
    try {
      await step(5);
      await p.tap('[data-done]', 'Done');
      await p.toast(/Your marks stay on this device/);
      assert.equal(await p.evaluate(`return NOW.night.count`), 5);
      assert.ok(await p.evaluate(`return JSON.parse(localStorage.getItem('pinbin-want') || '{}').night?.done`), 'marks kept in localStorage');
      block429 = false;
      await p.evaluate(`news(); return line`);
      await until(x => x.done.length == 5, 'step 5 saved after recovery');
      assert.equal(await p.evaluate(`return JSON.parse(localStorage.getItem('pinbin-want') || '{}').night`), undefined);
    } finally {
      await p.send('Fetch.enable', { patterns: [NO_PAINT_FOR] }).catch(() => {});
      for (let i = p.errors.length - 1; i >= 0; i--) if (/^429 .*api\/changes/.test(p.errors[i])) p.errors.splice(i, 1);
    }
  });

  if (!phone) await t.test('each piece of the bar says its step, and a press opens it', async () => {
    const mouse = async (n, press) => { const [x, y] = await p.evaluate(`const b = document.querySelector('#rows [data-bar="${n}"]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]`); for (const type of ['mouseMoved', ...press ? ['mousePressed', 'mouseReleased'] : []]) await p.send('Input.dispatchMouseEvent', { type, x, y, button: press ? 'left' : 'none', clickCount: press ? 1 : 0 }); await wait(80); };
    const tip = () => p.evaluate(`const e = document.querySelector('#tip'); return e.hidden ? '' : e.className + '|' + e.innerText.replace(/\\s+/g, ' ')`), title = n => p.evaluate(`return units(flatSteps(PLAN.night)[${n}].t).replace(/\\s+/g, ' ')`);
    await mouse(1); assert.equal(await tip(), `o|Step 2 ${await title(1)} Done`); await mouse(9); assert.equal(await tip(), `|Step 10 ${await title(9)} Not done yet`);
    const here = await p.evaluate('return ST.sel[1]'); await mouse(here); assert.match(await tip(), /^n\|.*You are here/);
    await mouse(9, true); await step(10); assert.equal(await tip(), ''); await mouse(here, true); await step(here + 1);
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 300 }); assert.equal(await tip(), '');
  });

  await t.test('the color of a wire', async () => {
    await p.tap('[data-home]'); await p.tap('#rows .tabs button', 'Wires'); await p.tap('#rows [data-k=wire][data-i="0"]');
    await p.tap('[data-pal]'); const y = `document.querySelector('[data-pal]').getBoundingClientRect().bottom`; assert.ok(await p.evaluate(`const b = document.querySelector('#rows .cs').getBoundingClientRect(); return b.top >= ${y} && b.top - ${y} < 20`)); // It hangs right below its button
    await p.tap('#rows [data-k=wire][data-i="1"]'); await p.is(`ST.sel[1] == 1 && !document.querySelector('#rows .cs')`); await p.tap('#rows [data-k=wire][data-i="0"]'); // One press closes the colors and opens the next wire
    await p.tap('[data-pal]'); await p.tap('#rows .cs button', 'Purple');
    await until(b => Object.values(b.wires || {}).join() == 'Purple', 'the color is saved');
    assert.match(await p.text('#rows .take'), /purple/);
    assert.equal(await p.evaluate(`return document.querySelectorAll('#rows .cs').length`), 0);
  });

  await t.test('the last step makes it built, and then other projects miss its parts', async () => {
    await p.evaluate(`const S = flatSteps(PLAN.night); want('night', { done: Object.fromEntries(S.slice(0, -1).map(s => [slug(s.t), true])) }, 'x'); return 1`);
    await until(b => b.done.length > 20, 'all steps but one'); await p.evaluate(`pick('step', flatSteps(PLAN.night).length - 1); return 1`);
    await p.tap('[data-done]', 'Done'); await until(b => b.state == 'built', 'built');
    if (phone) { await p.go('projects'); }
    await p.is(`/Built[\\s\\S]*Night light\\s+Built/.test(document.querySelector('#ls').innerText)`);
    await p.go('project-timer'); assert.match(await p.text('#rows .in'), /Check first\s+Night light has your only Arduino Uno/);
    const used = () => p.all('#rows a[data-page^="project-"]');
    await p.go('part-uno'); assert.match(await p.text('#rows [data-k=used]'), /Projects\s+[2-9]/); assert.deepEqual(await used(), []); // More than one project: they stand in a row that opens
    await p.tap('#rows [data-k=used]'); assert.match((await used()).join('|'), /Night light\s+has 1/); assert.match((await used()).join('|'), /Knob timer\s+needs 1/);
    await p.tap('#rows .un a[data-page="project-night"]'); await p.is(`ST.here == 'project-night'`); await p.tap('[data-back]'); await p.is(`ST.here == 'part-uno' && !!document.querySelector('#rows .un a')`); // And Back shows the open row again
    const one = await p.evaluate(`return Object.keys(P).find(id => usesOf(id).length == 1 && !DESK.some(d => d.has.some(h => h[0] == id)))`); await p.go('part-' + one); assert.equal((await used()).length, 1); assert.match((await used())[0], /^(In|Needed for) /);
  });

  await t.test('taking it apart frees the parts, and Undo brings the build back', async () => {
    await p.go('project-night');
    await p.tap('#rows button', 'I took it apart'); await p.tap('#ask button', 'Cancel'); await wait(150); assert.equal((await build()).state, 'built');
    await p.tap('#rows button', 'I took it apart'); await p.tap('#ask button', 'Clear the steps'); await p.toast(/taken apart/); assert.equal((await build()).state, 'apart');
    await p.is(`document.querySelector('[data-start]').innerText == 'Start'`);
    await p.tap('#toast button', 'Undo'); await until(b => b.state == 'built', 'back again');
    await p.is(`document.querySelector('[data-start]').innerText == 'Show the steps'`);
  });

  quiet(p);
};

export const projectPages = size => async t => {
  const { p } = await projectPage(t, size);

  await p.go('');
  await t.test('the words about a model that is on its way never lie over the flat drawing', async () => {
    await p.go('project-night'); const words = () => p.evaluate(`return document.querySelector('#wait').checkVisibility()`), was = await p.evaluate(`return ST.models`);
    await p.evaluate(`ST.models = 'coming'; setMode('3d'); return 1`); assert.equal(await words(), true); await p.evaluate(`setMode('flat'); return 1`); assert.equal(await words(), false);
    await p.evaluate(`ST.models = '${was}'; setMode('3d'); return 1`);
  });

  await t.test('every row of every tab explains itself', async () => {
    for (const id of ['night', 'timer', 'meter']) {
      await p.evaluate(`goTo('project-${id}'); return 1`); await p.is(`ST.painted == 'project-${id}'`);
      const n = await p.evaluate(`const bad = [], l = new Set();
        for (const t of [...document.querySelectorAll('#rows .tabs button')].map(b => b.dataset.tab)) { document.querySelector('#rows [data-tab="' + t + '"]').click(); for (const r of document.querySelectorAll('#rows .r[data-k]')) l.add(r.dataset.k + ' ' + r.dataset.i); }
        for (const x of l) { const [k, i] = x.split(' '); pick(k, i); const s = document.querySelector(k == 'step' ? '.step' : '#rows .un')?.innerText || ''; if (s.length < 25 || /undefined|null|NaN|\\[object/.test(s)) bad.push(x + ': ' + s); }
        return [l.size, bad];`);
      assert.deepEqual(n[1], [], id); assert.ok(n[0] > 50, id);
    }
  });

  await t.test('a part leads to the projects that need it', async () => {
    await p.go('part-btn'); if (await p.evaluate(`return !!document.querySelector('#rows [data-k=used]')`)) await p.tap('#rows [data-k=used]'); await p.tap('#rows a[data-page^="project-"]'); await p.is(`/^project-/.test(ST.painted)`); await p.tap('[data-back]'); await p.is(`ST.painted == 'part-btn'`);
  });

  await t.test('a part that is missing goes to To Buy', async () => {
    await p.go('project-meter');
    await p.tap('#rows .tabs button', 'Parts'); await p.tap('#rows [data-k=obj][data-i=pcb-a]');
    await p.tap('#rows .un button', 'Put on the To Buy list'); await p.toast(/is on your To Buy list/);
    await p.is(`document.querySelector('#rows .un') && !document.querySelector('#rows .un [data-does=want]')`);
  });

  await t.test('four checks and a desk test before wear', async () => {
    await p.go('project-meter');
    await p.evaluate('PLAN.meter.data.worn = true; ST.v.meter = "b"; return 1');
    for (const phrase of ['its own protection circuit', 'make a hole in it', 'Never wear it while', 'Nobody has checked this on a person']) {
      await p.evaluate(`ST.sel = null; pick('chk', PLAN.meter.checks().findIndex(c => c[2].includes(${J(phrase)}))); return 1`);
      await p.is(`document.body.innerText.includes(${J(phrase)})`);
    }
    await p.evaluate("ST.sel = null; pick('step', flatSteps(PLAN.meter).length - 1); return 1");
    await p.is("document.body.innerText.includes('Run it on the desk for several hours')");
    assert.deepEqual((await auditPage(p)).map(f => f.detail), []);
    await p.evaluate('delete PLAN.meter.data.worn; ST.v.meter = "a"; ST.sel = null; return 1');
  });

  await t.test('the two variants of a project', async () => {
    await p.go('project-meter');
    const wires = () => p.evaluate(`return PLAN.meter.wires().map(w => w.t).join()`), a = await wires();
    await p.tap('[data-v=b]'); await p.is(`document.querySelector('[data-v=b]').ariaPressed == 'true'`);
    assert.notEqual(await wires(), a);
    await p.go('project-meter'); assert.equal(await p.evaluate('return ST.v.meter'), 'b');
    const [first, half] = await p.evaluate(`const C = PLAN.meter.checks(); pick('chk', C.findIndex(c => /^Pin P2/.test(c[1]))); return [C.findIndex(c => c[0] == 'none'), C.findIndex(c => /^Pin P2/.test(c[1]))]`); assert.ok(half >= first); // The checks of the electricity
    await p.is(`/2\\.1\\sV at most[\\s\\S]*can measure up to 2\\.8\\sV/.test(document.body.innerText)`);
  });

  await t.test('flat, closer, farther, and Reset', async () => {
    await p.go('project-night');
    await p.tap('#mode [data-mode=flat]'); await p.is(`document.querySelector('#flat svg.art')`);
    await p.evaluate(`pick('step', 6); return 1`); await wait(100); const k = await p.evaluate('return VIEW.k');
    await p.tap('[data-z=".77"]'); await p.is('VIEW.moved'); const near = await p.evaluate('return VIEW.k'); assert.ok(near > k); await p.tap('[data-z="1.3"]'); assert.ok(await p.evaluate('return VIEW.k') < near);
    await p.tap('#reset'); await p.is('!VIEW.moved'); assert.equal(await p.evaluate('return ST.sel.join()'), 'step,6'); // The step stays open
    await p.tap('#mode [data-mode="3d"]'); await p.is('is3()');
  });

  await t.test('the program can be copied from its step', async () => {
    await p.evaluate(`Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.gone = t; } } }); pick('step', flatSteps(PLAN.night).findIndex(s => s.copy)); return 1`);
    await p.tap('#rows [data-copy]'); await p.toast(/Copied/);
    assert.equal(await p.evaluate('return gone == PLAN.night.program'), true);
    await p.evaluate(`navigator.clipboard.writeText = () => { throw new Error(); }; return 1`); // A browser that does not allow it
    await p.is(`document.querySelector('#rows [data-copy]').innerText == 'Copy program'`);
    await p.tap('#rows [data-copy]'); await p.toast(/selected/);
    assert.equal(await p.evaluate(`return getSelection().toString().includes('void setup()')`), true);
  });

  await t.test('the name of a wire keeps its place when the row opens, and has room for its longest word', async () => {
    await p.go('project-night'); await p.evaluate(`document.querySelector('[data-tab=Wires]').click(); return 1`); await p.is(`document.querySelectorAll('#rows [data-k=wire]').length > 3`);
    const r = await p.evaluate(`const at = () => [...document.querySelectorAll('#rows [data-k=wire] .n')].slice(0, 3).map(e => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(), y = e.closest('ul').getBoundingClientRect().top; return [b.left, b.right, b.top - y, b.bottom - y]; }); // A phone may scroll to the picture
      const a = at(); pick('wire', 2); const b = at(); return { far: Math.max(...a.flatMap((x, i) => x.map((v, j) => Math.abs(v - b[i][j])))), tight: [...document.querySelectorAll('#rows .r .n')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) }`);
    assert.ok(r.far < .5, J(r)); assert.deepEqual(r.tight, []);
  });

  await t.test('a project goes into the archive and comes back', async () => {
    const phone = size != 'desktop', rows = () => p.all('#ls li'), list = async () => { if (phone) { await p.tap('#open [data-back]'); await p.is(`ST.here == 'projects'`); } }, archive = () => p.tap('[data-does=archive]'), scene = () => p.evaluate(`return PLAN.timer.key3()`);
    await p.go('projects'); assert.equal(await p.evaluate(`return document.querySelectorAll('[data-archive]').length`), 0);
    await p.tap('#ls a[data-page="project-timer"]'); await p.is(`ST.here == 'project-timer'`); const before = await scene();
    await archive(); await p.toast(/Knob timer is in the archive/); assert.equal(await p.text('#rows .now .s.old'), 'Archived'); assert.equal(await p.evaluate(`return document.querySelector('[data-does=archive]').title`), 'Bring back from the archive'); assert.equal(await scene(), before); // The same picture
    if (!phone) assert.match((await rows()).at(-1), /Knob timer/); // It is open, so the list shows where it went
    await list(); if (!phone) await p.go('project-night'); assert.match((await rows()).at(-1), /Archive\s+1/); // Closed
    if (!phone) { // Under the mouse, the words stay readable
      const [x, y] = await p.evaluate(`const r = document.querySelector('[data-archive]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`); await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await wait(200);
      assert.equal(await p.evaluate(`return document.querySelector('[data-archive]').matches(':hover')`), true); assert.deepEqual((await auditPage(p)).filter(f => f.check == 'contrast'), []);
    }
    await p.tap('[data-archive]'); await p.is(`document.querySelector('[data-archive]').ariaExpanded == 'true'`); assert.match((await rows()).at(-1), /Knob timer/);
    const at = await p.evaluate(`const box = s => document.querySelector(s).getBoundingClientRect(), row = box('[data-archive]'), name = box('[data-archive] .n'), above = document.querySelector('[data-archive]').closest('li').previousElementSibling.firstElementChild.getBoundingClientRect(); return { middle: name.y + name.height / 2 - row.y - row.height / 2, gap: row.y - above.bottom, left: name.x - box('#ls a[data-page="project-timer"] .n').x }`);
    assert.ok(Math.abs(at.middle) <= 1 && at.gap >= 12 && Math.abs(at.left) <= 1, JSON.stringify(at)); // The color under the mouse is even around the words, and the projects start below the name
    if (!phone) { // The arrow keys go over it, also right after a press on it
      const has = () => p.evaluate(`const a = document.activeElement; return [a.matches('[data-archive]'), a.innerText.split('\\n')[0], getComputedStyle(a).outlineStyle]`);
      await p.evaluate(`document.querySelector('[data-archive]').closest('li').previousElementSibling.querySelector('a').focus()`);
      await p.key('ArrowDown'); assert.deepEqual(await has(), [true, 'Archive', 'solid']); await p.key('ArrowDown'); assert.deepEqual(await has(), [false, 'Knob timer', 'solid']);
    }
    assert.ok(await p.evaluate(`const l = document.querySelector('#ls').getBoundingClientRect(), r = document.querySelector('#ls a[data-page="project-timer"]').getBoundingClientRect(); return r.bottom <= l.bottom + 1`), 'the project is on the screen');
    await p.tap('#ls a[data-page="project-timer"]'); await p.is(`document.querySelector('h1')?.innerText == 'Knob timer'`); assert.ok(await p.evaluate(`return !!document.querySelector('#rows [data-k=step]')`)); // Its steps are still there
    await archive(); await p.toast(/Knob timer is back/); assert.equal(await p.evaluate(`return !!document.querySelector('#rows .s.old')`), false); await p.tap('#toast button', 'Undo'); await p.is(`isArchived(PLAN.timer)`); await archive(); await p.is(`!isArchived(PLAN.timer)`);
    await list(); assert.equal(await p.evaluate(`return document.querySelectorAll('[data-archive]').length`), 0); assert.ok((await rows()).some(x => /Knob timer/.test(x)));
  });
  quiet(p);
};

// The agent adds a project while the page is open. Its words are only words: nothing in them becomes a part of the page.
const EVIL = '<img src=x onerror=hit=1>', AGENT = [
  { do: 'create', kind: 'part', id: 'sonar', data: { name: `Distance ${EVIL}`, type: 'Sensors', what: `It sees you. ${EVIL}`, care: EVIL, model: EVIL, place: EVIL, facts: [{ name: EVIL, value: EVIL, say: EVIL }], pins: [{ name: '<b>Trig</b>', role: EVIL, say: EVIL }], check: [{ title: EVIL, say: EVIL }], src: [{ name: EVIL, url: 'https://example.org/"onmouseover="hit=1', say: EVIL }],
    fit: { job: '<b>Echo</b>', me: `the ${EVIL}`, legs: [['VCC', 0, 0], ['Trig', 1, 0], ['Echo', 2, 0], ['GND', 3, 0]], body: [{ x: 3.8, y: 2, w: 45, h: 8 }], tall: 15, gives: ['Echo'], volts: [4.5, 5.5], say: { VCC: '<b>first</b>' }, put: `Read the names. ${EVIL}`, why: { Trig: EVIL }, checks: [['check', EVIL, EVIL]], help: [[EVIL, EVIL]], test: { t: '<b>Test it</b>', legs: ['VCC', 'GND'], b: EVIL, res: [['<b>No beep</b>', 'ok', EVIL]] } } } },
  { do: 'create', kind: 'part', id: 'r470', data: { name: 'Resistor, 470 Ω', type: 'Small parts', fit: { ohm: 470 } } }, { do: 'add', id: 'r470', more: 3 },
  { do: 'create', kind: 'project', id: 'hand', data: { name: `Hand ${EVIL}`, goal: `Light ${EVIL}`, about: EVIL, board: 'uno', code: `// ${EVIL}\nconst byte TRIG = 2;\nconst byte ECHO = 3;\nconst byte LIGHT = 9;\nvoid setup() {\n  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT); pinMode(LIGHT, OUTPUT);\n}\nvoid loop() {}`,
    with: { sonar: { part: 'sonar', legs: { VCC: '5V', Trig: 'TRIG', Echo: 'ECHO', GND: 'GND' } }, led: { part: 'ledr', name: '<b>Lamp</b>', legs: { plus: 'lamp', minus: 'GND' } }, res: { part: 'r470', legs: { 1: 'LIGHT', 2: 'lamp' } } },
    nets: { LIGHT: { name: `Lamp ${EVIL}`, why: EVIL } }, checks: [['check', EVIL, EVIL, ['led']]], help: [[EVIL, EVIL, ['led']]], stages: [{ name: `Try ${EVIL}`, wait: EVIL, try: [{ t: '<b>Wave</b>', b: EVIL, on: ['sonar'], res: [['<b>Off</b>', 'stop', EVIL]] }] }] } }];
export const fromAgent = size => async t => {
  const url = await server(t, 'projects'), p = await open(url, PROFILE[size], true);
  t.after(async () => { await saveCoverage(p); await p.close(); });
  let n = 0; const agent = async (...actions) => { const r = await (await fetch(url + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'change', arguments: { ref: `agent-page-${n++}`, message: `Added ${EVIL}`, actions } } }) })).json(); assert.equal(r.result.isError, false, r.result.content[0].text); await p.evaluate('news(); return line'); };
  const clean = async where => assert.deepEqual(await p.evaluate(`return [typeof hit, document.querySelectorAll('[onerror],[onmouseover],#app img[src=x]').length]`), ['undefined', 0], where);

  await t.test('a new project appears on an open page, with its pictures', async () => {
    let seen = 0;
    await p.go('projects'); await agent(...AGENT);
    await p.is(`document.querySelector('#ls a[data-page="project-hand"]')`, 'the new project in the list'); await clean('list');
    await p.go('project-hand'); await p.is(`document.querySelector('#view canvas') && M3.on !== false`, 'the 3D model');
    for (const mode of ['', 'flat']) {
      if (mode) await p.evaluate(`setMode('flat'); return 1`);
      for (const tab of await p.all('[data-tab]')) {
        await p.evaluate(`ST.sel = null; paint(); [...document.querySelectorAll('[data-tab]')].find(b => b.innerText == ${J(tab)}).click(); return 1`);
        const rows = await p.evaluate(`return [...document.querySelectorAll('#rows [data-k]')].map(e => [e.dataset.k, e.dataset.i])`);
        for (const [k, i] of rows) { await p.evaluate(`pick(${J(k)}, ${k == 'obj' ? J(i) : i}); return 1`); await clean(`${mode} ${tab} ${k} ${i}`); seen++; }
      }
    }
    assert.ok(seen > 100, `${seen} rows`);
  });

  await t.test('the parts of the agent, and its history', async () => {
    for (const h of ['part-sonar', 'part-r470', '']) {
      await p.go(h); await clean(h);
      for (const tab of h ? await p.all('[data-tab]') : []) {
        await p.evaluate(`[...document.querySelectorAll('[data-tab]')].find(b => b.innerText == ${J(tab)})?.click(); return 1`); await wait(80);
        for (const [k, i] of await p.evaluate(`return [...document.querySelectorAll('#rows [data-k]')].map(e => [e.dataset.k, e.dataset.i])`)) { await p.evaluate(`document.querySelector('#rows [data-k=${k}][data-i="${i}"]')?.click(); return 1`); await clean(`${h} ${k} ${i}`); }
      }
    }
    await p.go('part-sonar'); await p.tap('#rows [data-tab=History]'); await p.is(`document.querySelector('#rows [data-k=past]')`); await p.evaluate(`document.querySelector('#rows [data-k=past]').click(); return 1`);
    assert.match(await p.text('#rows .un'), /Your agent/); await clean('history');
  });

  await t.test('the open project follows a change, and the place on the page stays', async () => {
    await p.go('project-night'); await p.evaluate(`pick('step', 6); return 1`); const was = await p.text('.step h2');
    await agent({ do: 'edit', id: 'night', rev: 1, set: { goal: 'A new goal.' } });
    await p.is(`PLAN.night.goal == 'A new goal.'`); assert.equal(await p.text('.step h2'), was);
    await agent({ do: 'edit', id: 'night', rev: 2, set: { about: '', help: [], nets: {}, apart: [], stages: [{ name: 'First try' }] } }); await p.go('project-night'); // Only what a project must have
    assert.equal(await p.text('h1'), 'Night light'); await p.evaluate(`for (const k of ['step', 'wire', 'chk', 'help']) pick(k, 0); return 1`);
    await agent({ do: 'remove', id: 'hand', rev: 2 }); await p.go('projects'); assert.equal(await p.evaluate(`return !!document.querySelector('#ls a[data-page="project-hand"]')`), false);
  });
  await t.test('a project that goes away while it is open', async () => {
    await p.go('project-timer'); await agent({ do: 'remove', id: 'timer', rev: 1 }); await wait(200);
    assert.ok(await p.evaluate(`return document.querySelector('#ls').innerText.length > 0`));
  });
  quiet(p);
};

export const drafts = size => async t => {
  const url = await server(t, 'projects', 'draft'), p = await open(url, PROFILE[size]), ID = 'draft-1', LIST_ROW = `document.querySelector('#ls a[data-page="project-${ID}"]')`;
  t.after(async () => { await saveCoverage(p); await p.close(); });
  let n = 0; const ask = async a => { const r = await (await fetch(url + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'change', arguments: { ref: `draft-page-${n++}`, message: 'For the bedroom', ...a } } }) })).json(); assert.equal(r.result.isError, false, r.result.content[0].text); await p.evaluate('news(); return line'); return r.result.content[0].text; };
  const all = async () => (await fetch(url + '/api/workshop')).json(), [first] = (await all()).draft;

  await t.test('the draft has its own group, and nothing else changed', async () => {
    await p.go('projects');
    assert.equal(await p.evaluate(`return document.querySelector('#ls li').innerText.trim()`), 'Drafts');
    await p.tap(`#ls a[data-page="project-${ID}"]`); await p.is(`document.querySelector('h1')?.innerText == 'Dim light'`);
    assert.match(await p.text('#rows .say'), /^Draft\. A softer light/); assert.match(await p.text('#rows .in'), /only a draft. Nothing is saved yet. Keep also adds Resistor, 470 Ω/);
    await p.go(''); assert.equal((await p.all('#ls a')).some(x => /470/.test(x)), false);
    await p.go('part-r470'); assert.notEqual(await p.text('h1'), 'Resistor, 470 Ω');
  });

  await t.test('its steps can be read, but not marked', async () => {
    await p.go('project-' + ID); await p.tap('#rows [data-start]'); await p.is(`/^Step 1 of/.test(document.querySelector('.at span')?.innerText)`, 'the first step');
    assert.equal(await p.evaluate(`return document.querySelectorAll('[data-done]').length`), 0); assert.doesNotMatch(await p.text('#rows'), /0 of/);
    await p.evaluate(`pick('wire', 3); return 1`); assert.equal(await p.evaluate(`return document.querySelectorAll('[data-pal]').length`), 0);
    await p.evaluate(`pick('obj', 'r470'); return 1`); assert.match(await p.text('#rows .un'), /needs 1. You have none/); assert.equal(await p.evaluate(`return document.querySelectorAll('#rows .un [data-does]').length`), 0);
    await p.evaluate(`pick('step', 2); return 1`); await p.tap('[data-does=decide]'); assert.match(await p.text('#rows .in'), /only a draft/);
  });

  await t.test('a new version shows on the open page, and its text stays text', async () => {
    await p.evaluate(`pick('step', 4); return 1`); const was = await p.text('.step h2');
    const actions = structuredClone(first.actions); Object.assign(actions[1].data, { goal: `Softer ${EVIL}`, about: EVIL }); actions[0].data.name = `Resistor ${EVIL}`;
    assert.match(await ask({ actions, draft: true }), /\/drafts\/dim-light/);
    await p.is(`PLAN['${ID}'].goal.includes('Softer <img')`, 'the new version'); await wait(100); assert.equal(await p.text('.step h2'), was);
    await p.tap('[data-does=decide]'); await p.is(`document.querySelector('#rows .say')?.innerText.includes('Softer <img')`); for (const k of [['obj', 'r470'], ['step', 10], ['chk', 0]]) await p.evaluate(`pick(...${J(k)}); return 1`);
    assert.deepEqual(await p.evaluate(`return [typeof hit, document.querySelectorAll('[onerror],#app img[src=x]').length]`), ['undefined', 0]);
    await ask({ actions: first.actions, draft: true }); await p.evaluate(`ST.sel = null; paint(); return 1`); await p.is(`!document.querySelector('#rows .say').innerText.includes('<img')`);
  });

  await t.test('Keep makes it a project, and undo makes it a draft again', async () => {
    await p.go('project-' + ID); await p.tap('[data-does=accept]'); await p.toast(/Dim light is one of your projects now/);
    await p.is(`ST.here == 'project-dim' && document.querySelector('h1').innerText == 'Dim light'`, 'the page of the project');
    assert.doesNotMatch(await p.text('#rows .say'), /Draft/); assert.ok(await p.evaluate(`return !!document.querySelector('[data-start]')`));
    let w = await all(); assert.deepEqual([w.draft.length, w.project.some(x => x.id == 'dim'), w.part.some(x => x.id == 'r470'), w.buy.some(x => x.id == 'buy-r470')], [0, true, true, true]);
    await p.tap('#toast button', 'Undo'); await p.is(`DRAFTS['${ID}'] && !PROJECT.dim`, 'the draft again');
    w = await all(); assert.deepEqual([w.draft.length, w.project.some(x => x.id == 'dim'), w.part.some(x => x.id == 'r470')], [1, false, false]);
  });

  await t.test('one yes counts once, also when the browser tells late about a Cancel before it', async () => {
    assert.equal(await p.evaluate(`let n = 0; const d = document.querySelector('#ask'), ask = word => { sure('A', 'a', 'Delete', () => n++); [...d.querySelectorAll('button')].find(e => e.innerText.trim() == word).click(); }; ask('Cancel'); ask('Delete'); await new Promise(r => setTimeout(r, 300)); return n`), 1);
  });

  await t.test('Delete asks first', async () => {
    await p.go('project-' + ID); await p.tap('[data-does=bin]'); assert.match(await p.text('#ask'), /Delete this draft/); assert.equal((await all()).draft.length, 1);
    await p.tap('#ask button', 'Cancel'); assert.match(await p.text('#rows .in'), /only a draft/);
    await p.tap('[data-does=bin]'); await p.tap('#ask button', 'Delete'); await p.toast(/The draft is deleted/);
    await p.is(`ST.here == 'projects'`); assert.equal((await all()).draft.length, 0); assert.equal(await p.evaluate(`return !!${LIST_ROW}`), false);
  });

  await t.test('the agent keeps a draft while its page is open', async () => {
    await ask({ actions: first.actions, draft: true }); const [d] = (await all()).draft;
    await p.go('project-' + d.id); assert.equal(await p.text('h1'), 'Dim light');
    await ask({ actions: [{ do: 'keep', id: d.id, rev: d.rev }] }); await p.is(`ST.here == 'project-dim' && !document.querySelector('[data-does=accept]')`, 'the page of the project');
  });
  quiet(p);
};

// The model must stay light, also on a phone. These numbers are counted, not timed, so a slow computer gives the same answer.
export const light = size => async t => {
  const p = await open(await server(t, 'projects'), PROFILE[size], 'painted');
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const there = () => p.is(`M3?.cur?.ready && !view.classList.contains('soon') && view.classList.contains('d3')`, 'the 3D model');
  const pieces = `(() => { let n = 0; M3.cur.g.traverseVisible(o => { if (o.isMesh) n++; }); return n; })()`;
  await p.go('projects'); await p.is('M3', 'the 3D engine');

  await t.test('the words come first, and the model follows', async () => {
    const now = await p.evaluate(`goTo('project-night'); await new Promise(r => { const look = () => document.querySelector('h1')?.innerText == 'Night light' ? r() : setTimeout(look); look(); }); return [document.querySelector('h1').innerText, document.querySelectorAll('#rows .r').length > 20, M3.has(PLAN.night.key3()), getComputedStyle(document.querySelector('#flat')).display != 'none' && document.querySelector('#flat').innerHTML, document.querySelector('[data-mode="3d"]').getAttribute('aria-pressed')]`);
    assert.deepEqual(now, ['Night light', true, false, '', 'true']); await there();
    assert.equal(await p.evaluate(`return getComputedStyle(document.querySelector('#view canvas')).display`), 'block');
  });

  await t.test('going on before the model is there shows only the new page', async () => {
    await p.evaluate(`M3.draw(); goTo('project-meter'); await new Promise(r => requestAnimationFrame(r)); M3.draw(); goTo('part-lcd'); return 1`); // A project that the page did not show yet: it opens the first one by itself. Each model still has something to draw when the person leaves it
    await there(); await wait(400);
    assert.deepEqual(await p.evaluate(`return [ST.shown.id, M3.has(PLAN.meter.key3()), M3.has(P.lcd.look)]`), ['lcd', false, true]);
  });

  await t.test('few pieces, and the shadow only when something moved', async () => {
    await p.go('project-timer'); await there(); assert.ok(await p.evaluate(`return ${pieces}`) < 170, String(await p.evaluate(`return ${pieces}`))); // It was 414
    const draws = await p.evaluate(`const P = WebGL2RenderingContext.prototype; let n = 0; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = P[k]; P[k] = function (...a) { n++; return f.apply(this, a); }; }
      const count = f => { n = 0; f(); M3.render(); return n; }; return [count(() => pick('step', 8)), count(() => {}), count(() => M3.turn(9, 4))]`);
    for (const n of draws.slice(1)) assert.ok(n < draws[0] - 8, draws.join()); // The shadow stays as it is while the person turns the model
  });

  await t.test('a tap, another color and the flat sides still work', async () => {
    const wire = await p.evaluate(`pick('wire', 3); M3.render(); return PLAN.timer.wires()[3].id`), it = `M3.cur.it.find(o => o.userData.id == ${J(wire)})`;
    const seen = await p.evaluate(`const v = document.querySelector('#view'), l = new Set(), g = v.clientWidth < 500 ? 5 : 9, far = 6 * g; // First points far from each other, then those between them. It ends at the wire, because each point takes long
      for (let a = 5; a < 5 + far; a += g) for (let b = 5; b < 5 + far; b += g) for (let x = a; x < v.clientWidth - 70; x += far) for (let y = b; y < v.clientHeight; y += far) { l.add(M3.at(x, y)?.id); if (l.has(${J(wire)})) return [...l]; } return [...l]`); assert.ok(seen.includes(wire), seen.join());
    await p.evaluate(`document.querySelector('[data-pal]').click(); document.querySelector('[data-c=Purple]').click(); return 1`); await wait(300);
    assert.equal(await p.evaluate(`let n = 0; ${it}.traverseVisible(a => { if (a.material == ${it}.userData.paint(COLORS.Purple)) n++; }); return n`), 1); assert.equal(await p.evaluate(`return PLAN.timer.wires()[3].c == COLORS.Purple`), true);
    await p.evaluate(`setMode('flat'); setSide('front'); M3.render(); return 1`); const many = await p.evaluate(`return ${pieces}`); assert.ok(many > 100, String(many)); assert.equal(await p.evaluate(`return M3.cur.it.every(o => o.userData.packs.every(a => !a.visible))`), true);
    await p.evaluate(`setMode('3d'); M3.render(); return 1`); assert.ok(await p.evaluate(`return ${pieces}`) < 170);
  });
  quiet(p);
};

// The ready-made models, and the models that come with the records: each one next to its flat drawing, inside the picture, and quick to draw
const READY_ONES = [{ ready: 'resistor', ohm: 220 }, { ready: 'resistor', ohm: 0 }, { ready: 'resistor', ohm: 820, stripes: 4 }, ...['red', 'yellow', 'green', 'blue', 'white', 'orange'].map(color => ({ ready: 'led', color })), ...['half', 'full', 'mini', 'mini with screws'].map(size => ({ ready: 'breadboard', size })), { ready: 'breadboard', size: 'mini', color: '#b3282d' },
  { ready: 'pins', n: 40 }, { ready: 'pins', n: 40, long: 9.5 }, { ready: 'pins', n: 10, bent: true, color: '#f0b81c' }, { ready: 'sockets', n: 40 }, { ready: 'sockets', n: 1 }, { ready: 'sockets', n: 6, bent: true }, { ready: 'sockets', n: 8, round: true }, { ready: 'capacitor', text: '10 µF', wide: 5, high: 11 }, { ready: 'diode', wide: 2.4, long: 4.6, wire: .8, text: '1N4007' }, { ready: 'diode', wide: 1.6, long: 3, wire: .5, color: '#c1502e', band: '#111111', glass: true }, { ready: 'to-92', text: 'BC547', below: 'B' }, { ready: 'to-220', text: 'L7805' },
  ...[8, 16, 28].map(n => ({ ready: 'dip', n, text: 'NE555' })), { ready: 'button' }, { ready: 'screw', wide: 2, long: 6 }, { ready: 'post', high: 8 }, { ready: 'cap', color: '#d8322b' }, { ready: 'magnet', wide: 5, high: 3 }, { ready: 'magnet', wide: 12, high: 1 }, { ready: 'battery', text: 'CELL', size: [51, 22, 5], below: '3.7 V' }, ...['pin to pin', 'pin to socket', 'socket to socket', 'bent'].map(ends => ({ ready: 'wires', ends })), { ready: 'usb cable' }];
const plateWith = (size, pins, more = []) => ({ from: { title: 'A test', text: 'For a test.' }, size, thick: 1.6, pins, items: [{ is: 'plate', size, at: [0, 0, -1.6], high: 1.6, holes: pins.filter(q => q.at[2] > 0).map(q => [q.at[0], q.at[1], .5]) }, ...more] });
const pinRow = (n, side, at) => Array.from({ length: n }, (_, i) => ({ name: `${side.toUpperCase()}${i + 1}`, at: [...at(i), .1], kind: ['pow', 'gnd', 'sig', 'oth'][i % 4], side }));
const AROUND = plateWith([34, 30], [...pinRow(4, 'l', i => [2, 5 + i * 2.54]), { name: 'Minus', at: [8, 26, .1], side: 'l' }, { name: 'Plus', at: [10.54, 26, .1], side: 'b' }, { name: 'Motor', at: [26, 12, .1], side: 'r' }]); // Few pins, but all around the board
const NAMED = [AROUND, plateWith([50.3, 19], [...pinRow(6, 'b', i => [19 + i * 2.54, 17.2]), ...pinRow(6, 't', i => [19 + i * 2.54, 1.9])]), plateWith([8, 14], pinRow(3, 'b', i => [1.46 + i * 2.54, 12])), plateWith([18, 30], [...pinRow(10, 'l', i => [1.4, 3 + i * 2.54]), ...pinRow(10, 'r', i => [16.6, 3 + i * 2.54])])];
export const models = size => async t => {
  const p = await open(await server(t, 'projects'), PROFILE[size], size == 'desktop' ? 'painted' : true);
  t.after(async () => { await saveCoverage(p); await p.close(); });
  await p.go('part-uno'); await p.is(`M3?.cur?.ready && !view.classList.contains('soon') && view.classList.contains('d3')`, 'the 3D model');
  const ray = (from, to) => `new THREE.Raycaster(new THREE.Vector3(${from}), new THREE.Vector3(${to}).normalize())`, shapes = [...READY_ONES, NEW_MODEL.data.newshape, ...NAMED];
  const ready = await p.evaluate(`return ${JSON.stringify(shapes)}.map((d, i) => learn('model-' + i, d, (d.pins || []).map(q => ({ name: q.name }))))`), all = [...ready, ...await p.evaluate(`return Object.values(P).map(q => q.look).filter(Boolean)`)];
  const show = (k, more = '') => p.evaluate(`ST.sel = null; setMode('3d'); showPart({ id: 'x', name: 'x', look: '${k}', ...SHAPES['${k}'] }, true); ${more}; return 1`);

  await t.test('the flat drawing and the model have the same size', async () => {
    assert.ok(ready.every(Boolean)); assert.ok(all.length > 70, all.length); const l = await p.evaluate(`return ${JSON.stringify(all)}.filter(k => !['res', 'led', 'wires', 'usb'].includes(SHAPES[k].m3[0])).map(k => { const m = M3.make(k); m.g.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(m.g).getSize(new THREE.Vector3()); return [k, s.x, s.z, ART[k][0], ART[k][1]]; })`);
    assert.deepEqual(l.filter(([, a, b, c, d]) => Math.abs(a - c) > 2.1 || Math.abs(b - d) > 2.1).map(x => x.map(v => v.toFixed?.(1) ?? v).join(' ')), []); // The drawing of a wire, an LED or a resistor is shorter, because its legs bend
  });

  await t.test('each one opens in few pieces, and all of it is inside the picture', async () => {
    for (const k of ready) {
      await show(k); await p.is(`M3.has('${k}') && M3.cur.ready && !view.classList.contains('soon')`, k);
      const r = await p.evaluate(`M3.render(); let n = 0; M3.cur.g.traverseVisible(o => { if (o.isMesh) n++; }); const q = M3.cur.pts.map(v => { const a = v.clone().project(M3.camera); return [Math.abs(a.x), Math.abs(a.y)]; }); return [n, Math.max(...q.flat())]`);
      assert.ok(r[0] < 60, `${k}: ${r[0]} pieces`); assert.ok(r[1] <= 1.001 && r[1] > .3, `${k}: ${r[1]}`);
    }
  });

  await t.test('a hole in a board is open', async () => {
    for (const k of ready.slice(-3)) assert.deepEqual(await p.evaluate(`const m = M3.make('${k}').g; m.updateMatrixWorld(true); return PINS['${k}'].filter(q => ${ray('q.x, 30, q.y', '0, -1, 0')}.intersectObject(m, true).length).map(q => q.name)`), []);
  });

  await t.test('names stand outside the part, inside the view, and apart from each other', async () => {
    const open = async (k, what, more) => { await show(k, more); await p.is(`M3.has('${k}') && M3.cur?.ready && !view.classList.contains('soon')`, `${k}, ${what}`); };
    const free = async (k, what) => {
      const [l, W] = await p.evaluate(`const v = view.getBoundingClientRect(); return [[...document.querySelectorAll(isFlat() && VIEW.face == 'top' ? '#flat .pin' : '#over .pin')].map(e => [e.querySelector('text')?.textContent, e.querySelector('.bx')?.getBoundingClientRect()]).filter(e => e[1]).map(([n, r]) => [n, r.left - v.left, r.top - v.top, r.right - v.left, r.bottom - v.top]), [v.width, v.height]]`);
      for (const [n, a, b, c, d] of l) assert.ok(a >= -1 && b >= -1 && c <= W[0] + 1 && d <= W[1] + 1, `${k}, ${what}: ${n} is outside`);
      l.forEach((a, i) => l.slice(i + 1).forEach(b => assert.ok(a[3] <= b[1] + 1 || b[3] <= a[1] + 1 || a[4] <= b[2] + 1 || b[4] <= a[2] + 1, `${k}, ${what}: ${a[0]} covers ${b[0]}`))); return l.map(e => e[0]);
    };
    const [two, one, edges] = ready.slice(-3), VIEWS = { flat: `setMode('flat'); setSide('top')`, below: `setMode('flat'); setSide('bottom')`, '3D': '' };
    for (const k of [two, one, edges]) for (const [what, more] of Object.entries(VIEWS)) {
      await open(k, what, more); const n = await p.evaluate(`return PINS['${k}'].map(q => q.name).sort()`);
      for (let i = 0; ; i++) { await wait(200); try { check(k, what, n, (await free(k, what)).sort()); break; } catch (e) { if (i == 40) throw e; } } // The model turns first, and a slow computer needs longer for that
    }
    function check(k, what, n, got) {
      if (k == two && what == '3D') assert.deepEqual(got, [], 'the part hides two rows of legs below it'); else if (k == edges && size == 'phone') assert.ok(got.every(q => n.includes(q)), 'on a phone, long rows have room for the chosen name only'); else assert.deepEqual(got, n, `${k}, ${what}`);
    }
  });

  await t.test('the names of a board with few pins stand around it, also while it turns', async () => {
    const k = ready.at(-4), l = await (async () => { await show(k); await p.is(`M3.has('${k}') && M3.cur?.ready && !view.classList.contains('soon')`, k); return p.evaluate(`
      const NAMES = () => [...document.querySelectorAll('#over .pin')].map(g => { const d = g.querySelector('path').getAttribute('d').match(/-?[\\d.]+/g).map(Number), b = g.querySelector('.bx').getBBox(); return { t: g.querySelector('text').textContent, at: d.slice(0, 2), e: d.slice(2), b: [b.x, b.y, b.width] }; });
      const px = v => { const a = v.clone().project(M3.camera); return [(a.x + 1) / 2 * view.clientWidth, (1 - a.y) / 2 * view.clientHeight]; }, mid = () => px(M3.cur.box.getCenter(M3.V(0, 0, 0))), shape = () => hull(M3.cur.pts.map(px));
      M3.reset(); M3.render(); const start = mid(), first = NAMES().map(n => [n.t, n.b[0] < start[0]]), bad = [], sides = new Set(); let far = 0, n = 0;
      for (let i = 0; i < 40; i++) { if (i) M3.turn(18, 0); M3.render(); const l = NAMES(), s = shape(), m = mid(); n += l.length; far = Math.max(far, Math.hypot(m[0] - start[0], m[1] - start[1])); sides.add(l.map(a => +(a.b[0] < m[0])).join(''));
        l.forEach((a, j) => { const r = reachAt(s, a.b[1], a.b[1] + 30); if (r && a.b[0] + a.b[2] > r[0] + 1 && a.b[0] < r[1] - 1 && !l.some(o => o.e[0] == a.e[0] && (o.b[0] <= LEFT0 + 1 || o.b[0] + o.b[2] >= view.clientWidth - room() - 5))) bad.push(i + ': ' + a.t + ' stands on the board'); if (a.b[0] < 0 || a.b[0] + a.b[2] > view.clientWidth - room() || a.b[1] < 0 || a.b[1] + 30 > view.clientHeight) bad.push(i + ': ' + a.t + ' is outside');
          l.slice(j + 1).forEach(b => { if (cross(a.at, a.e, b.at, b.e)) bad.push(i + ': the lines of ' + a.t + ' and ' + b.t); if (Math.min(a.b[0] + a.b[2], b.b[0] + b.b[2]) > Math.max(a.b[0], b.b[0]) && Math.abs(a.b[1] - b.b[1]) < 30) bad.push(i + ': ' + a.t + ' covers ' + b.t); }); }); }
      return { first, bad, far, n, sides: sides.size };`); })();
    assert.deepEqual(l.first, [['L1', true], ['L2', true], ['L3', true], ['L4', true], ['Minus', true], ['Plus', true], ['Motor', false]]); assert.equal(l.n, 40 * 7); assert.ok(l.sides > 3);
    assert.deepEqual(l.bad, []); assert.ok(l.far < 60, `the middle of the board moves ${l.far} pixels away while it turns`); // It turned around a point behind the details, and went away under them
    await show(k, `setMode('flat'); setSide('top')`); await wait(200); const [top, low] = await p.evaluate(`const b = [...document.querySelectorAll('#flat .pin')], y = t => b.find(g => g.querySelector('text').textContent == t).querySelector('.bx').getBoundingClientRect(); return [y('Plus').top, y('Minus').bottom]`); assert.ok(top > low, 'a pin at the bottom has its name below the board');
  });

  await t.test('a pin explains itself, and a name from the back shows only there', async () => {
    await p.go('part-board-a'); await p.is(`is3() && M3.cur?.ready`); const n = await p.evaluate(`return PINS[P['board-a'].look].findIndex(q => q.under)`), name = await p.evaluate(`return PINS[P['board-a'].look][${n}].name`); assert.ok(n > 0);
    const names = () => p.evaluate(`return [...document.querySelectorAll('#over text')].map(e => e.textContent)`); assert.ok(!(await names()).includes(name)); await p.evaluate(`setMode('flat'); setSide('bottom'); pick('pin', ${n}); return 1`); await p.is(`[...document.querySelectorAll('#over text')].some(e => e.textContent == ${JSON.stringify(name)})`, 'the name');
    assert.ok((await p.text('#rows .un')).includes(await p.evaluate(`return PINS[P['board-a'].look][${n}].say`)));
    await p.evaluate(`setSide('top'); return 1`); await wait(200); assert.deepEqual(await names(), []); // The names of the model do not stay on the flat drawing
    if (size == 'phone') { const [a, b] = await p.evaluate(`const t = [...document.querySelectorAll('#flat .pin .bx')].map(e => e.getBoundingClientRect().right); return [Math.max(...t), innerWidth]`); assert.ok(a <= b, `a name ends at ${a}, and the screen at ${b}`); }
  });
  quiet(p);
};

export const tools = size => async t => { // Find a resistor, and the holes of a breadboard
  const p = await open(await server(t, 'projects'), PROFILE[size], true), phone = size != 'desktop';
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const title = async () => (await p.evaluate(`return (document.querySelector('#rows h2') || document.querySelector('#rows .un b')).innerText.replaceAll('\\u00a0', ' ')`)).trim(), stripes = () => p.evaluate(`return FIND.v.map(c => HUE[c]).join(' ')`), ready = () => p.waitFor('M3?.cur?.ready && !view.classList.contains("soon")', 'the 3D model', 25000);
  const tapAt = async (x, y) => { if (phone) for (const type of ['touchStart', 'touchEnd']) await p.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchStart' ? [{ x, y }] : [] }); else for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await wait(200); };
  const names = () => p.evaluate(`const v = view.getBoundingClientRect(), b = document.querySelector('#tool').getBoundingClientRect(); return [...view.querySelectorAll('.pin text')].filter(e => e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.replaceAll('\\u00a0', ' '), l: r.left, r: r.right, in: r.left >= v.left && r.right <= v.right && r.bottom <= v.bottom && (r.right <= b.left || r.top >= b.bottom) }; }).sort((a, b) => a.l - b.l)`);
  const settles = async f => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i == 50) throw e; } await wait(100); } }; // A slow computer draws the picture a little later
  const says = re => settles(async () => assert.match(await title(), re)), clear = want => settles(async () => { const l = await names(); assert.ok(l.length >= 4 && l.every(n => n.in), J(l)); l.forEach((n, i) => i && assert.ok(n.l >= l[i - 1].r - 1, J(l))); assert.deepEqual(l.map(n => n.t), want); });

  await t.test('the search and a resistor lead there, and Back returns', async () => {
    await p.go(''); await p.find('4k7'); await wait(100);
    assert.match((await p.all('#ls a'))[0], /Find a resistor\s*4\.7 kΩ/);
    await p.find('220 ohm'); await wait(100); const l = await p.all('#ls a'); assert.match(l[0], /Resistor, 220 Ω/); assert.match(l[1], /Find a resistor/); // The part itself comes first
    await p.go('part-r220'); await p.tap('#rows a[data-page="find-resistor-220"]'); await wait(150);
    assert.equal(await title(), '220 Ω. You own 9.'); assert.equal(await stripes(), 'Red Red Black Black Brown');
    await p.tap('[data-back]'); await wait(150); assert.equal(await p.evaluate('return ST.here'), 'part-r220');
    await p.go('find-resistor-10000'); await p.tap('#rows [data-go]'); await wait(150); assert.equal(await p.evaluate('return ST.here'), 'part-r10000');
    await p.tap('[data-back]'); await wait(150); assert.equal(await p.evaluate('return ST.here'), 'find-resistor-10000');
  });

  await t.test('colors change the size, one press for each stripe', async () => {
    await p.go('find-resistor-220'); await ready(); await clear(['2', '2', '0', '×1', '±1 %']);
    for (const c of ['Orange', 'Orange', 'Black', 'Brown']) await p.tap('#rows [data-hue]', c);
    assert.equal(await title(), '3.3 kΩ'); assert.equal(await stripes(), 'Orange Orange Black Brown Brown'); await wait(200); await clear(['3', '3', '0', '×10', '±1 %']);
    assert.equal(await p.evaluate('return ST.sel[1]'), 4); assert.equal(await p.evaluate(`return document.querySelector('[data-hue="0"]').disabled`), true); // No last stripe is black
    assert.equal(await p.evaluate('return ST.here'), 'find-resistor-3300'); assert.ok(await p.evaluate('return M3.cur.pins.length == 5'));
  });

  await t.test('typing a size changes the stripes, and the text stays while the person types', async () => {
    await p.write('#f-size', '4.7k'); await wait(80);
    assert.equal(await p.evaluate(`return document.querySelector('#f-size').value + ' ' + (document.activeElement.id)`), '4.7k f-size'); assert.equal(await stripes(), 'Yellow Violet Black Brown Brown');
    await p.write('#f-size', 'abc'); await wait(80); assert.match(await p.text('#rows'), /cannot read this size/); assert.equal(await stripes(), 'Yellow Violet Black Brown Brown');
    await p.key('Enter'); await wait(80); assert.equal(await p.evaluate(`return document.querySelector('#f-size').value`), '4.7k');
    await p.write('#f-size', 'abc'); await p.tap('[data-bands="5"]'); await wait(80); assert.equal(await p.evaluate(`return document.querySelector('#f-size').value`), '4.7k'); // To leave the field does the same
    await p.tap('[data-bands="4"]'); assert.equal(await stripes(), 'Yellow Violet Red Gold'); await wait(150); await clear(['4', '7', '×100', '±5 %']);
    await p.write('#f-size', '220'); await p.key('Enter'); await p.tap('[data-bands="5"]'); await p.tap('[data-around]'); assert.equal(await title(), '10 kΩ. You own 9.');
  });

  await t.test('a press on a stripe in the picture chooses it, in 3D and flat', async () => {
    await p.go('find-resistor-220'); await ready(); await wait(200);
    const at = await p.evaluate(`const v = view.getBoundingClientRect(), h = HOT.filter(h => h.i == 2).at(-1); return [v.x + h.x + h.w / 2, v.y + h.y + h.h / 3]`);
    await tapAt(...at); await p.is(`ST.sel.join() == 'pin,2'`);
    await p.tap('[data-mode=flat]'); await wait(150); await clear(['2', '2', '0', '×1', '±1 %']);
    const b = await p.evaluate(`const r = document.querySelectorAll('#flat g[data-k=pin][data-i="4"]')[0].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`);
    await tapAt(...b); await p.is(`ST.sel.join() == 'pin,4'`);
    await p.tap('[data-mode="3d"]');
  });

  await t.test('a step with a resistor shows its stripes', async () => {
    await p.go('project-night'); const n = await p.evaluate(`return flatSteps(PLAN.night).findIndex(s => /^look-size/.test(s.go?.[0]))`); assert.ok(n >= 0);
    await p.evaluate(`pick('step', ${n}); return 1`); await wait(150); await p.tap('#rows [data-go]'); await wait(150); assert.match(await p.evaluate('return ST.here'), /^find-resistor-\d+/);
    await p.tap('[data-back]'); await wait(200); assert.equal(await p.evaluate('return ST.sel.join()'), 'step,' + n); // Back to the same step
  });

  await t.test('Holes shows the metal, and a press on any hole shows its strip', async () => {
    await p.go('part-bread'); await ready(); await p.tap('#rows [data-k=strip]'); await wait(200);
    assert.equal(await p.evaluate('return VIEW.mode'), 'flat'); assert.match(await title(), /a10 to e10/); assert.equal(await p.evaluate(`return document.querySelectorAll('#flat .mt1').length + ',' + document.querySelectorAll('#flat .mt0').length`), '1,63');
    const at = async (k, flat) => p.evaluate(`const v = view.getBoundingClientRect(), [x, y] = hole('${k}'); ${flat ? `const m = document.querySelector('#flat .mt1').getScreenCTM(), q = new DOMPoint(x, y).matrixTransform(m); return [q.x, q.y]` : `const c = M3.V(x, 8.5, y).project(M3.camera); return [v.x + (c.x + 1) / 2 * v.width, v.y + (1 - c.y) / 2 * v.height]`}`);
    await tapAt(...await at('h22', true)); await says(/f22 to j22/);
    await tapAt(...await at('bp7', true)); await says(/^The \+ line at the front/); assert.match(await p.text('#rows'), /Check first/);
    await p.tap('[data-mode="3d"]'); await ready(); await wait(300); await tapAt(...await at('c20')); await says(/a20 to e20/); await p.is(`document.querySelectorAll('#over .mt1').length == 1`, 'the metal on the model');
  });

  await t.test('leaving Holes brings the old picture back', async () => {
    await p.go('part-bread'); await ready(); await p.tap('#rows [data-k=strip]'); await p.is(`VIEW.mode == 'flat'`); await p.tap('#rows [data-k=strip]'); await wait(200); // The same row closes it
    assert.equal(await p.evaluate('return VIEW.mode'), '3d'); assert.equal(await p.evaluate(`return [...document.querySelectorAll('.mt1')].filter(e => e.checkVisibility()).length`), 0);
    await p.tap('#rows [data-k=strip]'); await p.evaluate(`goTo('part-uno'); return 1`); await wait(300); assert.equal(await p.evaluate('return VIEW.mode'), '3d');
    await p.go('part-uno'); assert.ok(!(await p.all('#rows .tabs button')).includes('Holes'));
  });
  quiet(p);
};

// Settings, and the ways that the owner uses most
export const benchPages = size => async t => {
  const { p, phone, build, until } = await projectPage(t, size), shown = sel => p.evaluate(`const e = document.querySelector('${sel}'); return !!e?.checkVisibility()`);
  const inside = sel => p.evaluate(`const r = document.querySelector('${sel}').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1`), at = n => p.is(`/^Step ${n} of/.test(document.querySelector('.at span')?.innerText)`, `step ${n}`);


  await t.test('Settings: the colors, and a choice stays', async () => {
    await p.go(''); await p.tap('.gear'); await p.is(`ST.here == 'settings' && location.pathname == '/settings'`); await p.tap('#ls [data-page="set-colors"]'); await p.is(`location.pathname == '/settings/colors'`); assert.deepEqual(await p.all('[role=radio]'), ['Same as this device', 'Light', 'Dark']); assert.equal(await p.text('[role=radio][aria-checked=true]'), 'Same as this device');
    await p.tap('[data-to=light]'); assert.equal(await p.evaluate(`return getComputedStyle(document.documentElement).colorScheme + getComputedStyle(document.body).backgroundColor`), 'lightrgb(255, 255, 255)');
    await p.tap('[data-to=dark]'); assert.equal(await p.evaluate(`return getComputedStyle(document.documentElement).colorScheme`), 'dark');
    await p.go('part-uno'); assert.equal(await p.evaluate('return document.documentElement.dataset.theme'), 'dark'); await p.go('/settings/colors'); // Also after a new load
    await p.tap('[data-to=device]'); assert.equal(await p.evaluate(`return document.documentElement.dataset.theme ?? 'none'`), 'none');
    for (const [old, now] of [['{"v":2,"layout":"columns","theme":"dark"}', 'dark'], ['{"theme":"nonsense"}', 'device'], ['no JSON', 'device']]) { // The first one is from the time when there were two layouts
      await p.evaluate(`localStorage.setItem('pinbin-settings', ${J(old)})`); await p.go(''); assert.equal(await p.evaluate(`return PREF.theme`), now);
    }
    await p.evaluate(`localStorage.removeItem('pinbin-settings')`);
  });

  await t.test('what is missing: a tab for each gap, and a part gets its place right there', async () => {
    const tab = k => p.tap(`[data-gap="${k}"]`), count = k => p.evaluate(`return +document.querySelector('[data-gap="${k}"] small').innerText`), gear = () => p.evaluate(`return document.querySelector('.gear').getAttribute('aria-current')`), has = id => p.evaluate(`return !!document.querySelector('#rows [data-put="${id}"]')`);
    const put = (id, v) => p.evaluate(`const s = document.querySelector('#rows [data-put="${id}"]'); s.focus(); s.value = ${J(v)}; s.dispatchEvent(new Event('change', { bubbles: true })); return 1`), place = async (id, v) => p.is(`(P['${id}'].place || '') == ${J(v)}`);
    await p.go(''); await p.tap('.gear'); await p.tap('#ls [data-page="set-incomplete"]'); await p.is(`document.querySelector('[data-gap]')`); assert.equal(await gear(), 'true'); assert.match(await p.text(phone ? '#open h1' : '#rows h1'), /^Incomplete$/);
    await tab('not-checked'); assert.match(await p.text('.set .none0'), /Every part that you own is checked/); assert.equal(await p.evaluate(`return location.pathname`), '/settings/not-checked'); // Nobody owns the air sensor yet
    const steps = await p.evaluate(`return history.length`); await tab('no-place'); const n = await count('no-place'); assert.ok(n > 40); assert.equal(await p.evaluate(`return location.pathname`), '/settings/no-place'); assert.equal(await p.evaluate(`return history.length`), steps, 'a tab is not a step for Back');
    const [one, two] = await p.evaluate(`return [...document.querySelectorAll('#rows [data-put]')].slice(0, 2).map(e => e.dataset.put)`);
    await put(one, 'Blue box'); await p.toast(/: Blue box\./); await place(one, 'Blue box'); assert.equal(await has(one), false); assert.equal(await count('no-place'), n - 1);
    await p.is(`document.activeElement.dataset.put == '${two}'`, 'the next part is ready for the keyboard');
    await p.tap('#toast button', 'Undo'); await place(one, ''); await p.is(`document.querySelector('#rows [data-put="${one}"]')`);
    await put(one, ' new'); await p.is(`document.querySelector('#ask').open`); await p.tap('#ask button', 'Cancel'); await wait(100); assert.equal(await has(one), true); assert.equal(await p.evaluate(`return document.querySelector('#rows [data-put="${one}"]').value`), '');
    await put(one, ' new'); await p.is(`document.activeElement.id == 'ask-n'`); await p.write('#ask-n', 'blue BOX'); await p.key('Enter'); await place(one, 'Blue box'); assert.equal(await has(one), false); // The same place, not a second one
    await p.tap('#toast button', 'Undo'); await place(one, '');
    await p.send('Page.reload'); await wait(300); await p.is(`window.READY && ST.painted && document.querySelector('[data-gap="no-place"][aria-pressed=true]')`); // The same tab after a new load
    await p.go('/settings/no-photo'); assert.equal(await p.evaluate(`return document.querySelector('[data-gap][aria-pressed=true]').dataset.gap`), 'no-photo');
  });

  await t.test('a backup: download it, change something, and restore it', async () => {
    await p.go('/settings/backup'); const file = new Uint8Array(await (await fetch(p.url + await p.evaluate(`return document.querySelector('a[download]').getAttribute('href')`))).arrayBuffer());
    const dir = mkdtempSync(path.join(tmpdir(), 'pinbin-file-')); t.after(() => rmSync(dir, { recursive: true })); const good = path.join(dir, 'good.zip'), bad = path.join(dir, 'bad.zip'); writeFileSync(good, file); writeFileSync(bad, 'no backup');
    const was = (await p.now())('ledr').owned; await p.other({ do: 'add', id: 'ledr', more: 5 }); await p.send('Page.setInterceptFileChooserDialog', { enabled: true });
    const choose = async f => { const asked = new Promise(r => p.on('Page.fileChooserOpened', r)); await p.tap('[data-restore]'); const { backendNodeId } = await asked; await p.send('HeapProfiler.collectGarbage'); await p.send('DOM.setFileInputFiles', { files: [f], backendNodeId }); }; // To choose a file takes a while, and the browser cleans its memory in the meantime
    await choose(bad); await p.toast(/Not restored\. This is not a backup of Pinbin/);
    await choose(good); await p.is(`document.querySelector('#ask').open`); assert.match(await p.text('#ask p'), /^The file is from \w+ \d+, \d{4}, with 77 parts, 3 projects and 1 photo\. It takes the place of everything/);
    await p.tap('#ask button', 'Cancel'); await wait(200); assert.equal((await p.now())('ledr').owned, was + 5);
    await choose(good); await p.is(`document.querySelector('#ask').open`); await p.tap('#ask button', 'Restore'); await p.toast(/Restored from the file/); assert.equal((await p.now())('ledr').owned, was); assert.equal(await p.evaluate('return P.ledr.own'), was);
  });

  await t.test('on the home screen of a phone: the bar has the color of Pinbin, and the backup goes to the share sheet', async () => {
    const got = await p.send('Page.getAppManifest'); assert.deepEqual(got.errors, []); assert.match(got.data, /"standalone"/); assert.deepEqual((await p.send('Page.getInstallabilityErrors')).installabilityErrors, []);
    const bar = () => p.evaluate(`return document.querySelector('meta[name=theme-color]').content`), body = () => p.evaluate(`const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\\d+/g); return '#' + [r, g, b].map(n => (+n).toString(16).padStart(2, '0')).join('')`);
    await p.go('/settings/colors'); for (const to of ['dark', 'light']) { await p.tap(`[data-to=${to}]`); assert.equal(await bar(), await body()); } await p.tap('[data-to=device]'); await p.go('/settings/backup');
    await p.evaluate(`Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }); navigator.canShare = () => true; navigator.share = async d => { window.SHARED = d.files[0]; }`);
    await p.tap('[data-backup]'); await p.toast(/The backup is ready/); await p.tap('#toast button', 'Save'); await p.is(`window.SHARED`);
    assert.match(await p.evaluate(`return SHARED.name`), /^pinbin.*\.zip$/); assert.equal(await p.evaluate(`return String.fromCharCode(...new Uint8Array(await SHARED.slice(0, 2).arrayBuffer()))`), 'PK');
    await p.evaluate(`navigator.canShare = () => false`); await p.tap('[data-backup]'); await p.toast(/cannot save the file here/);
  });

  await t.test('signed out: the message has a button, and the page comes back', async () => {
    await p.go('part-ledr'); // Like Cloudflare Access: every request goes to another website
    p.on('Fetch.requestPaused', e => e.request.url.includes('/api/') && p.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: 302, responseHeaders: [{ name: 'Location', value: 'https://sign-in.invalid/' }] }).catch(() => {}));
    await p.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/*' }, NO_PAINT_FOR] });
    await p.evaluate(`refresh()`); await p.toast(/You are signed out/);
   
    await p.evaluate(`change('Counted', () => [{ do: 'add', id: 'ledr', more: 1 }], 'x')`); await p.toast(/Not saved\. You are signed out/);
    await p.send('Fetch.enable', { patterns: [NO_PAINT_FOR] }); await p.evaluate(`window.OLD = true`); await p.tap('#toast button', 'Sign in'); await p.is(`!window.OLD && document.readyState == 'complete' && window.READY && ST.painted`);
  });

  await t.test('a part: its name, its pins, and back to the list', async () => {
    await p.go('parts'); await p.tap('#ls a[data-page="part-uno"]'); await p.is(`document.querySelector('h1')?.innerText == 'Arduino Uno'`);
    assert.equal(await p.evaluate(`return document.querySelectorAll('h1').length`), 1); assert.equal(await shown('#ls'), !phone); assert.match(await p.text('#rows .say'), /what your program says/); assert.match(await p.text('#rows .care'), /small light is weak/);
    await p.tap('#rows [data-k=pin][data-i="3"]'); await p.is(`document.querySelector('#rows .un')`); assert.ok((await p.text('#rows .un')).length > 20); assert.equal(await p.evaluate(`return document.querySelectorAll('#rows [aria-expanded=true]').length`), 1);
    if (phone) assert.ok(await p.evaluate(`const m = document.querySelector('#view').getBoundingClientRect(), r = document.querySelector('#rows .un').getBoundingClientRect(); return m.top >= 0 && r.top >= m.bottom && r.top < innerHeight`)); // The picture and the explanation are both on the screen
    await p.tap('#rows [data-k=pin][data-i="3"]'); await p.is(`!document.querySelector('#rows .un')`); // The same row closes it
    await p.tap('[data-tab=Similar]'); await p.is(`document.querySelector('#rows a[data-page="part-board-a"]')`); await p.tap('[data-tab=History]'); await p.is(`document.querySelector('#rows [data-k=past]')`);
    await p.tap('#rows [data-k=edit][data-i=place]'); await p.evaluate(`const s = document.querySelector('#f-place'); s.value = ' new'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1`); await p.write('#f-place', 'Drawer 9'); await p.key('Enter'); await p.toast(/Place: Drawer 9/);
    if (phone) { await p.tap('#open [data-back]'); await p.is(`ST.here == 'parts' && document.querySelector('#ls').checkVisibility()`); } assert.equal(await shown('#open'), false);
  });

  await t.test('search from an open part', async () => {
    await p.go('part-uno'); await p.find('drawer led'); await p.is(`document.querySelector('#hits').innerText == '2 results'`); assert.equal(await shown('#rows'), !phone);
    await p.tap('#ls a[data-page="part-ledr"]'); await p.is(`/^Red LED/.test(document.querySelector('h1')?.innerText)`); assert.equal(await p.evaluate(`return document.querySelector('#find').value`), phone ? '' : 'drawer led'); assert.equal(await shown('#rows'), true); assert.equal(await shown('#find'), !phone);
  });

  await t.test('the steps of a project', async () => {
    await p.go('project-night'); assert.match(await p.text('.now'), /to check/); await p.tap('#rows [data-start]'); await at(1); assert.equal(await inside('[data-done]'), true);
    const place = () => p.evaluate(`return document.querySelector('[data-done]').getBoundingClientRect().top`).then(Math.round), y = await place();
    await p.tap('[data-done]'); await at(2); await until(b => b?.done.length == 1, 'one step'); if (phone) assert.equal(await place(), y); // Done stays under the thumb
    await p.tap('[aria-label="Previous step"]'); await at(1); assert.match(await p.text('.do'), /You did this step/);
    await p.evaluate(`pick('step', 14); return 1`); await at(15); assert.equal(await p.evaluate(`return document.querySelectorAll('.step .ri').length`), 2); assert.equal(await inside('[data-done]'), true);
    await p.tap('#rows .w'); assert.match(await p.text('.wd'), /^Ground\./); await p.tap('.wd button'); assert.equal(await shown('.wd'), false);
    await p.tap('#rows [data-pal]'); await p.tap('#rows [data-c=Green]'); await until(b => Object.values(b.wires || {}).includes('Green'), 'the green wire');
    await p.tap('[data-home]'); await p.is(`document.querySelector('#rows .tabs')`); assert.equal(await p.evaluate(`const r = document.querySelector('#rows [data-k=step][data-i="14"]').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight`), true); // The list shows the step where the person was
  });

  await t.test('from a project to a part, and back', async () => {
    await p.go('project-night'); await p.tap('[data-tab=Parts]'); await p.tap('#rows [data-k=obj][data-i=ldr]'); await p.tap('#rows .un button', 'Open part'); await p.is(`ST.here == 'part-ldr'`);
    await p.tap('[data-back]'); await p.is(`ST.here == 'project-night' && ST.sel?.join() == 'obj,ldr'`); await p.is(`document.querySelector('#rows .un')`);
    await p.tap('#rows [data-does=apart]'); await p.tap('#ask button', 'Cancel'); assert.equal((await build()).state, 'building');
  });

  await t.test('To Buy, a resistor and the holes', async () => {
    const has = k => p.evaluate(`return !!document.querySelector('#ls a[data-page="${k}"]')`), long = () => p.evaluate(`return +document.querySelector('#ls li').ariaSetSize`); await p.go('parts'); await wait(300); const before = await long(); // The list makes only the rows in the view, so its length tells what is in it
    await p.other({ do: 'create', kind: 'part', id: 'soon', data: { name: 'Coming soon', type: 'Sensors', what: 'For a test.' } }, { do: 'create', kind: 'buy', id: 'buy-soon', data: { part: 'soon', want: 1, state: 'ordered' } });
    await p.go('to-buy'); await p.is(`document.querySelector('#ls a[data-page="buy-buy-soon"]')`, 'the part in To Buy'); await p.go('parts'); await wait(300); assert.equal(await long(), before); // A part that nobody has yet stands in To Buy only
    await p.find('coming soon'); await p.is(`document.querySelector('#ls a[data-page="buy-buy-soon"]')`); assert.equal(await has('part-soon'), false); await p.find('');
    await p.go('part-soon'); if (phone) await p.tap('[data-back]'); await p.is(`document.querySelector('#ls a[data-page="buy-buy-soon"]')`, 'the list To Buy');
    await p.other({ do: 'count', id: 'soon', was: 0, now: 1 }); await p.go('parts'); await p.is(`+document.querySelector('#ls li').ariaSetSize > ${before}`, 'the part, after it came'); await p.find('coming soon'); await p.is(`document.querySelector('#ls a[data-page="part-soon"]')`); await p.find('');
    await p.go('buy-buy-4'); await p.tap('#rows [data-does=remove]'); await p.tap('#ask button', 'Cancel'); await p.tap('#rows a.go'); await p.is(`ST.here == 'part-screw-3'`); await p.tap('[data-back]'); await p.is(`ST.here == 'buy-buy-4'`);
    await p.go('find-resistor-220'); assert.match(await p.text('#rows h2'), /^220/); await p.tap('[data-hue="3"]'); await p.is(`/^320/.test(document.querySelector('#rows h2').innerText)`);
    await p.go('part-bread'); await p.tap('#rows [data-k=strip]'); await p.is(`/a10 to e10/.test(document.querySelector('#rows .un')?.innerText)`);
  });

  await t.test('no name in the picture hides behind the details or behind the zoom buttons', async () => {
    for (const [w, h] of phone ? [[390, 664]] : [[2000, 1113], [1024, 768]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: phone });
      for (const [page, act] of [['part-uno'], ['part-ledr'], ['part-finder'], ['part-board-a'], ['part-uno', `setMode('flat')`], ['project-night', `pick('step', 4)`], ['project-night', `setMode('flat'); pick('wire', 2)`]]) {
        await p.go(page); if (act) await p.evaluate(`${act}; return 1`); await p.is(`isFlat() || is3() && !view.classList.contains('soon')`, 'the model'); await wait(700);
        const l = await p.evaluate(`const edge = ${phone} ? view.getBoundingClientRect().right : document.querySelector('#rows').getBoundingClientRect().left, left = view.getBoundingClientRect().left, z = document.querySelector('#zoom').getBoundingClientRect(); return [...document.querySelectorAll('#over text, #flat .pin text')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > edge || b.left < left || b.left < z.right && b.right > z.left && b.top < z.bottom && b.bottom > z.top); }).map(e => e.textContent)`);
        assert.deepEqual(l, [], `${page} ${act || ''}, ${w} pixels wide`);
      }
    }
    await p.evaluate(`setMode('3d'); return 1`); if (!phone) await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  });

  if (!phone) await t.test('the keyboard is enough', async () => {
    await p.go('project-night'); await p.tap('#rows [data-start]'); await p.evaluate(`document.activeElement.blur()`); const n = await p.evaluate('return ST.sel[1]');
    await p.key('ArrowRight'); await at(n + 2); await p.key('Escape'); await p.is('!ST.sel'); await p.key('Escape'); await wait(200); assert.equal(await p.text('h1'), 'Night light');
    await p.key('/'); assert.equal(await p.evaluate('return document.activeElement.id'), 'find');
  });
  quiet(p);
};
