// A link for somebody else: the person makes it and stops it, and a visitor sees only that page, goes through it, and changes nothing.
import assert from 'node:assert/strict';
import { auditPage } from './audit.mjs';
import { saveCoverage } from './cdp.mjs';
import { open, quiet, server, wait } from './open.mjs';

const SIZE = { desktop: 'desktop', phone: 'mobile-portrait', sideways: 'mobile-landscape' };

export const sharing = size => async t => {
  const url = await server(t, 'projects', 'draft'), p = await open(url, SIZE[size], true), phone = size != 'desktop', links = async () => (await fetch(url + '/api/links')).json();
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const seen = sel => p.evaluate(`return [...document.querySelectorAll('${sel}')].filter(e => e.checkVisibility()).map(e => e.innerText.trim() || e.ariaLabel)`);
  const step = n => p.is(n ? `document.querySelector('.at span')?.innerText.startsWith('Step ${n} of')` : `!document.querySelector('.at')`, `step ${n}`);
  const visit = async id => { await p.go('/share/' + (await links())[id]); };
  const window1 = `document.querySelector('#ask').open`;

  await t.test('the person makes a link', async () => {
    await p.go('project-night'); // A phone has a list of apps for a link. This browser has none, so it gets a list that takes a note
    await p.evaluate(`window.SENT_TO = []; ${phone ? `navigator.share = async x => { SENT_TO.push(x.url); };` : `Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { SENT_TO.push(x); } }, configurable: true });`} return 1`);
    await p.tap('[data-share]'); await p.is(window1); await wait(100);
    assert.deepEqual(await links(), {}); assert.deepEqual(await seen('#ask input, #ask .off'), []); // Nothing is shared yet
    await p.tap('#ask [data-send]', phone ? 'Send link' : 'Copy link'); await p.is(`SENT_TO.length == 1`);
    const want = `${url}/share/${(await links()).night}`;
    assert.deepEqual(await p.evaluate(`return [SENT_TO[0], document.querySelector('#share-link').value]`), [want, want]);
    if (!phone) await p.is(`document.querySelector('[data-send]').innerText == 'Copied'`);
    await p.tap('#ask .b', 'Close'); await p.is(`!${window1}`);
    assert.equal(await p.evaluate(`return document.querySelector('[data-share]').classList.contains('on')`), true);
  });

  await t.test('the list To Buy goes into a message', async () => {
    await p.go('to-buy'); await p.evaluate(`window.SENT_TO = []; ${phone ? `navigator.share = async x => { SENT_TO.push(x.text); };` : `Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { SENT_TO.push(x); } }, configurable: true });`} paint(); return 1`);
    await p.tap('#ls h3 button', phone ? 'Send list' : 'Copy list'); await p.is(`SENT_TO.length == 1`); assert.deepEqual(await p.evaluate('return SENT_TO'), ['2 × Screw, 3 mm']);
    if (!phone) await p.toast(/The list is copied/);
  });

  await t.test('a part has the button too, and a draft, a row to buy and the lists do not', async () => {
    for (const [h, n] of [['part-uno', 1], ['project-draft-1', 0], ['buy-buy-4', 0], ['find-resistor', 0], ['settings', phone ? 0 : 1], ['/settings/storage', 0]]) { await p.go(h); assert.equal((await seen('[data-share]')).length, n, h); }
  });

  await t.test('a visitor sees one project, and nothing to change', async () => {
    await visit('night'); await p.is('is3()', 'the 3D model');
    assert.deepEqual(await seen('h1'), ['Night light']);
    assert.deepEqual(await seen('#lists, #ls, #seek, .gear, .find, [data-back], [data-share], [data-done], [data-pal], [data-f], [data-page], .st, #toast'), []);
    assert.deepEqual(await seen('.acts .b'), ['Show the steps']);
    for (const tab of ['Wires', 'Parts', 'Checks', 'Program', 'Steps']) { await p.tap('.tabs button', tab); await p.is(`document.querySelector('.tabs [aria-pressed=true]').innerText == '${tab}'`); }
    await p.tap('.tabs button', 'Parts'); await p.tap('#rows [data-i=ldr]');
    assert.match(await p.text('.un'), /This project needs 1\.$/); assert.deepEqual(await seen('.un button.b'), []);
    await p.tap('.tabs button', 'Wires'); await p.tap('#rows [data-k=wire]'); assert.deepEqual(await seen('.un .take button'), []);
    await p.key('/'); assert.deepEqual(await seen('.find'), []);
  });

  await t.test('a visitor goes through the steps, back, and loads the page again', async () => {
    await visit('night'); const at = await p.evaluate(`return location.pathname`);
    await p.tap('[data-start]'); await step(1); if (phone) assert.equal((await seen('[data-back]')).length, 1);
    await p.tap('.do .b', 'Next step'); await step(2); await p.tap('[data-nav="1"]'); await step(3);
    await p.evaluate(`history.back(); return 1`); await step(0); await p.evaluate(`history.forward(); return 1`); await step(3);
    await p.send('Page.reload'); await wait(300); await p.is(`window.READY && ST.painted`); await step(3);
    if (phone) await p.tap('[data-back]'); else await p.key('Escape');
    await step(0); await p.key('Escape'); await wait(200); // There is nothing before this page
    assert.equal(await p.evaluate(`return location.pathname`), at); assert.deepEqual(await seen('h1'), ['Night light']);
    await p.evaluate(`pick('step', flatSteps(PLAN.night).length - 1); return 1`); await p.tap('.do .b', 'All steps'); await step(0);
  });

  await t.test('nothing leaves the page of a visitor, also with marks of the owner in the same browser', async () => {
    const asked = []; let on = true; p.on('Network.requestWillBeSent', r => on && asked.push(r.request.url));
    await p.go('settings'); await p.evaluate(`localStorage.setItem('pinbin-want', JSON.stringify({ night: { done: { 'unplug-everything': true }, say: 'x' } })); return 1`); asked.length = 0;
    await visit('night'); await p.evaluate(`news(); saveWaiting(); document.dispatchEvent(new Event('visibilitychange')); return 1`); await wait(400);
    assert.deepEqual(asked.filter(u => !u.startsWith(url + '/share/') && u.startsWith('http')), []); assert.equal(await p.evaluate('return NOW.night.count'), 0);
    assert.ok(await p.evaluate(`return localStorage.getItem('pinbin-want')`)); on = false; await p.evaluate(`localStorage.removeItem('pinbin-want'); return 1`);
    assert.equal((await p.now())('build-night-1'), undefined);
  });

  await t.test('a visitor sees one part, without counts and places', async () => {
    for (const id of ['uno', 'bread', 'box', 'kadran']) await fetch(`${url}/api/links/${id}`, { method: 'POST' });
    await visit('uno'); assert.deepEqual(await seen('#rows [data-f], #rows [data-does], #rows .go'), []); assert.deepEqual(await seen('#rows h3'), ['About this part']); assert.deepEqual(await seen('.tabs button'), ['Pins', 'Sources']);
    assert.match(await p.text('#rows'), /Power in/); await p.tap('#rows [data-k=pin]'); await p.is(`document.querySelector('.un')`);
    await visit('bread'); await p.is('is3()', 'the 3D model'); assert.deepEqual(await seen('.tabs button'), []);
    await visit('box'); assert.deepEqual(await seen('.tabs button'), []);
    await visit('kadran'); await p.tap('[data-v]:not([aria-pressed=true])'); await p.is(`document.querySelectorAll('[data-v]')[1].ariaPressed == 'true'`); await p.tap('[data-start]'); await step(1);
  });

  for (const theme of ['light', 'dark']) await t.test(`each screen passes the audit, ${theme}`, async () => {
    const found = [], look = async name => { await wait(200); found.push(...(await auditPage(p)).map(f => `${name}: ${f.check}, ${f.where}, ${f.detail}`)); };
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'hover', value: phone ? 'none' : 'hover' }, { name: 'pointer', value: phone ? 'coarse' : 'fine' }] });
    await p.go('project-night'); await p.tap('[data-share]'); await p.is(`${window1} && document.querySelector('#share-link')`); await look('the link'); await p.tap('#ask .off'); await p.is(`/you get a new link/.test(document.querySelector('#ask').innerText)`); await look('stop'); await p.tap('#ask .b', 'Cancel');
    for (const id of ['night', 'kadran', 'uno', 'bread', 'box']) { await visit(id); if (id != 'box') await p.is('is3()', 'the 3D model'); await look(id); }
    await visit('night'); await p.tap('[data-start]'); await step(1); await look('a step');
    assert.deepEqual(found, []);
  });

  await t.test('after Stop sharing, the link is dead', async () => {
    const old = (await links()).night;
    await p.go('project-night'); await p.tap('[data-share]'); await p.is(window1); await p.tap('#ask .off'); await p.is(`/you get a new link/.test(document.querySelector('#ask').innerText)`);
    await p.tap('#ask .b', 'Cancel'); assert.equal((await links()).night, old); // Not without a yes
    await p.tap('[data-share]'); await p.is(window1); await p.tap('#ask .off'); await p.is(`/you get a new link/.test(document.querySelector('#ask').innerText)`); await p.tap('#ask .b', 'Stop sharing'); await p.toast(/Night light is not shared now/);
    assert.equal((await links()).night, undefined); assert.equal(await p.evaluate(`return document.querySelector('[data-share]').classList.contains('on')`), false);
    quiet(p);
    const r = await fetch(`${url}/share/${old}`); assert.equal(r.status, 404);
    await p.send('Page.navigate', { url: `${url}/share/${old}` }); await p.is(`document.querySelector('h1')?.innerText == 'This link does not work' && document.readyState == 'complete'`);
    assert.deepEqual(await p.evaluate(`const b = document.querySelector('p').getBoundingClientRect(); return [b.left >= 0, b.right <= innerWidth, getComputedStyle(document.querySelector('h1')).fontFamily.includes('Atkinson')]`), [true, true, true]);
  });

  await t.test('another device stopped the link: the window says so', async () => {
    await p.go('/parts/red-led-5-mm'); await fetch(`${url}/api/links/ledr`, { method: 'POST' });
    await p.tap('[data-share]'); await p.is(`document.querySelector('#share-link')`); await p.tap('#ask .b', 'Close'); await p.is(`!${window1}`);
    await fetch(`${url}/api/links/ledr`, { method: 'DELETE' });
    await p.tap('[data-share]'); await p.is(`${window1} && !document.querySelector('#share-link')`); await p.tap('#ask .b', 'Close');
  });
};
