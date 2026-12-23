// The page in a real browser. Each run gets its own server with the sample workshop, and its own size.
// Needs Chromium (CHROMIUM_BIN) and Python with requirements.txt (PYTHON). To run all of them: node --test tests/new/*.test.mjs
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..'), PY = process.env.PYTHON || 'python3';
const COVER = process.env.PINBIN_COVERAGE_DIR ? ['-m', 'coverage', 'run'] : [];
const free = () => new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function server(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'pinbin-page-')), port = await free(), url = `http://127.0.0.1:${port}`;
  execFileSync(PY, ['-m', 'tests.new.sample', dir], { cwd: ROOT });
  const c = spawn(PY, [...COVER, '-m', 'uvicorn', 'pinbin.server:create_app', '--factory', '--host', '127.0.0.1', '--port', port], { cwd: ROOT, env: { ...process.env, PINBIN_OPEN: '1', PINBIN_DATA: dir }, stdio: ['ignore', 'ignore', 'pipe'] });
  t.after(async () => { const gone = new Promise(r => c.once('exit', r)); c.kill('SIGTERM'); await gone; rmSync(dir, { recursive: true, force: true }); });
  let log = ''; c.stderr.on('data', d => log += d);
  for (let i = 0; i < 100; i++) { try { if ((await fetch(url + '/healthz')).ok) return url; } catch { /* not yet */ } await wait(100); }
  throw new Error('The server did not start.\n' + log);
}

process.env.PINBIN_TEST_URL = 'http://127.0.0.1'; // The helpers keep the coverage of each address that starts with this
const { launchBrowser, applyProfile, saveCoverage, PROFILES } = await import('../cdp.mjs');
const { auditPage } = await import('../ui_audit.mjs');

const J = JSON.stringify;
async function open(url, profile, models) {
  const c = await launchBrowser(['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), errors = [];
  c.on('Runtime.exceptionThrown', p => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  c.on('Runtime.consoleAPICalled', p => p.type == 'error' && errors.push(p.args.map(a => a.value ?? a.description).join(' ')));
  c.on('Network.responseReceived', p => p.response.status >= 400 && p.response.status != 409 && errors.push(`${p.response.status} ${p.response.url}`));
  if (!models) await c.send('Network.setBlockedURLs', { urls: ['*three.min.js'] }); // The page must work without them too, and it is much faster
  const { touch } = PROFILES.find(p => p.name == profile);
  await applyProfile(c, PROFILES.find(p => p.name == profile));
  const p = {
    ...c, errors,
    go: async h => { await saveCoverage(c); await c.send('Page.navigate', { url: 'about:blank' }); await c.send('Page.navigate', { url: `${url}/#${h}` }); await c.waitFor(`document.readyState == 'complete' && painted`, 'the page'); await wait(150); },
    is: (js, what = js) => c.waitFor(js, what),
    text: sel => c.evaluate(`return document.querySelector(${J(sel)})?.innerText.replaceAll('\\u00a0', ' ') ?? null`),
    all: sel => c.evaluate(`return [...document.querySelectorAll(${J(sel)})].map(e => e.innerText.replaceAll('\\u00a0', ' '))`),
    async tap(sel, word) { // Press at the place where the control really is, so a covered control fails
      const at = await c.evaluate(`const e = [...document.querySelectorAll(${J(sel)})].find(e => ${word ? `e.innerText.trim() == ${J(word)}` : 'true'}); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, h = document.elementFromPoint(x, y); return [x, y, !!h && (e.contains(h) || h.contains(e))];`);
      assert.ok(at, `there is no ${sel} ${word || ''}`); assert.ok(at[2], `something covers ${sel} ${word || ''}`);
      const [x, y] = at;
      if (touch) for (const type of ['touchStart', 'touchEnd']) await c.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchStart' ? [{ x, y }] : [] });
      else for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await wait(60);
    },
    async key(key, code = key) { for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27, ArrowDown: 40, ArrowUp: 38, Backspace: 8 }[key], ...key.length == 1 ? { text: key } : key == 'Enter' && type == 'keyDown' ? { text: '\r' } : {}, ...key == 'Backspace' && type == 'keyDown' ? { commands: ['deleteBackward'] } : {} }); await wait(40); },
    async write(sel, words) { await p.tap(sel); await c.evaluate(`document.activeElement.select()`); await (words ? c.send('Input.insertText', { text: words }) : p.key('Backspace')); },
    now: async () => { const w = await (await fetch(url + '/api/workshop')).json(); return id => [...w.part, ...w.buy].find(r => r.id == id); },
    other: async (...actions) => { const r = await fetch(url + '/api/changes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J({ ref: 'other-' + Math.random().toString(36).slice(2) + 'abc', message: 'From another device', actions }) }); assert.equal(r.status, 200, await r.text()); },
    toast: async re => { await c.waitFor(`!document.querySelector('#toast').hidden && ${re}.test(document.querySelector('#toast').innerText)`, `the message ${re}`); },
  };
  return p;
}

const quiet = p => assert.deepEqual(p.errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e)), []);
const PROFILE = { desktop: 'desktop', phone: 'mobile-portrait', sideways: 'mobile-landscape' };

export const use = size => async t => {
  const p = await open(await server(t), PROFILE[size]), phone = size != 'desktop';
  const saved = async (id, f, want) => { for (let i = 0; i < 60; i++) { if ((await p.now())(id)[f] === want) return; await wait(50); } assert.equal((await p.now())(id)[f], want); };
  t.after(async () => { await saveCoverage(p); await p.close(); });

  await t.test('the list shows every group, and a part opens', async () => {
    await p.go('');
    assert.deepEqual((await p.all('#ls h3')).slice(0, 3), ['Boards', 'Screens', 'Lights and sound']);
    assert.match((await p.all('#ls a')).find(x => /Yellow LED/.test(x)), /Some/);
    assert.match((await p.all('#ls a')).find(x => /Air sensor/.test(x)), /1 ordered/);
    await p.tap('#ls a[href="#part-lcd"]');
    await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Text screen, 16 × 2'`);
    assert.equal(await p.evaluate(`return document.querySelector('#f-place').value`), 'Blue box');
  });

  await t.test('a new count is saved, and Undo takes it back', async () => {
    await p.go('part-ledr');
    await p.tap('[data-add="1"][data-of=owned]'); await p.tap('[data-add="1"][data-of=owned]');
    assert.equal(await p.evaluate(`return document.querySelector('#f-owned').value`), '7'); // At once, before it is saved
    await p.toast(/Red LED, 5 mm: 7 owned/); await saved('ledr', 'owned', 7);
    await p.tap('#toast button', 'Undo'); await p.toast(/Undone/); await saved('ledr', 'owned', 5);
    await p.is(`document.querySelector('#f-owned').value == '5'`);
  });

  await t.test('typing a count replaces words such as Some', async () => {
    await p.go('part-ledy');
    await p.write('#f-owned', '12'); await p.key('Enter');
    await saved('ledy', 'owned', 12);
    assert.equal((await p.now())('ledy').count, undefined);
  });

  await t.test('a count never goes below zero', async () => {
    await p.go('part-lcd');
    await p.tap('[data-add="-1"][data-of=owned]'); await saved('lcd', 'owned', 0);
    assert.equal(await p.evaluate(`return document.querySelector('[data-add="-1"][data-of=owned]').disabled`), true);
    await p.tap('[data-add="1"][data-of=owned]'); await saved('lcd', 'owned', 1);
  });

  await t.test('leaving a part right after a press still saves the count', async () => {
    await p.go('part-box');
    await p.tap('[data-add="1"][data-of=owned]');
    await p.evaluate(`location.hash = '#part-uno'; return 1`); await saved('box', 'owned', 2);
  });

  await t.test('move a part and write a note', async () => {
    await p.go('part-uno');
    await p.write('#f-place', 'Drawer 9'); await p.key('Enter'); await p.toast(/Place: Drawer 9/); await saved('uno', 'place', 'Drawer 9');
    await p.write('#f-note', 'The cable is loose'); await p.evaluate(`document.activeElement.blur(); return 1`); await p.toast(/Note saved/); await saved('uno', 'note', 'The cable is loose');
    await p.write('#f-place', ''); await p.evaluate(`document.activeElement.blur(); return 1`); await p.toast(/Place cleared/); await saved('uno', 'place', undefined);
  });

  await t.test('two devices: nothing is lost, and the person decides', async () => {
    await p.go('part-charger');
    const rev = async () => (await p.now())('charger').rev;
    await p.other({ do: 'edit', id: 'charger', rev: await rev(), set: { note: 'From the tablet' } });
    await p.write('#f-note', 'From this device'); await p.evaluate(`document.activeElement.blur(); return 1`);
    await p.toast(/changed on another device: “From the tablet”/);
    assert.equal((await p.now())('charger').note, 'From the tablet');
    assert.equal(await p.evaluate(`return document.querySelector('#f-note').value`), 'From this device'); // The typed text is still there
    assert.match(await p.text('#rows .uns'), /Not saved yet/);
    await p.tap('#toast button', 'Save mine'); await saved('charger', 'note', 'From this device');
    // A change to another field does not disturb anything
    await p.other({ do: 'edit', id: 'charger', rev: await rev(), set: { place: 'Shelf' } });
    await p.write('#f-note', 'Second note'); await p.evaluate(`document.activeElement.blur(); return 1`); await saved('charger', 'note', 'Second note');
    assert.equal((await p.now())('charger').place, 'Shelf');
  });

  await t.test('history shows each change, and Undo works there too', async () => {
    await p.go('part-charger');
    await p.tap('#rows .tabs button', 'History');
    await p.is(`document.querySelectorAll('#rows [data-k=past]').length >= 4`);
    assert.match((await p.all('#rows [data-k=past]'))[0], /Note: From this device → Second note/);
    await p.tap('#rows [data-k=past]'); await p.is(`/You, .*Changed the note/.test(document.querySelector('#read').innerText)`);
    await p.tap('#read button', 'Undo'); await saved('charger', 'note', 'From this device');
    await p.is(`document.querySelectorAll('#rows [data-k=past]')[1]?.innerText.includes('Undone')`);
    await p.tap('#rows li:last-child [data-k=past]'); await wait(80);
    assert.equal((await p.all('#read .ac button')).length, 0); // The import made the part, so there is nothing to undo here
  });

  await t.test('pins of a part without a drawing come from its record', async () => {
    await p.go('part-charger');
    await p.tap('#rows .tabs button', 'Pins'); await p.tap('#rows [data-k=pin][data-i="1"]');
    assert.match(await p.text('#read'), /B-: battery minus\s+Connect this one first/);
    assert.equal(await p.evaluate(`return document.querySelector('#photo').naturalWidth`), 400);
  });

  await t.test('from a part to the shopping list and back', async () => {
    await p.go('part-box');
    await p.tap('#rows [data-does=want]'); await p.toast(/Clear box is on your shopping list/);
    await p.is(`document.querySelector('#rows [data-k=listed]')`); await p.tap('#rows [data-k=listed]'); await p.tap('#read button', 'Open');
    await p.is(`/On your shopping list/.test(document.querySelector('#hd').innerText)`);
    assert.match(await p.evaluate(`return document.querySelector('#back').getAttribute('aria-label')`), /Clear box/);
    await p.tap('[data-add="1"][data-of=want]'); await wait(1100);
    await p.tap('#read button', 'Ordered'); await p.toast(/Marked as ordered/);
    await p.write('#f-order', 'Red shop'); await p.key('Enter'); await p.toast(/Order saved/);
    await p.tap('#read button', 'Arrived'); await p.toast(/Clear box: 2 more/); await saved('box', 'owned', 4);
    await p.is(`!/^#buy-/.test(location.hash)`);
    await p.tap('#toast button', 'Undo'); await saved('box', 'owned', 2);
  });

  await t.test('a whole order arrives with one press', async () => {
    await p.go('shopping');
    assert.ok((await p.all('#ls h3 span')).includes('Blue shop'));
    await p.tap('[data-all="Blue shop"]'); await p.toast(/2 parts arrived/);
    await saved('aht', 'owned', 1); await saved('c104', 'owned', 23);
    assert.ok(!(await p.all('#ls h3 span')).includes('Blue shop'));
    await p.tap('#toast button', 'Undo'); await saved('aht', 'owned', 0); await saved('c104', 'owned', 3);
    await p.is(`document.querySelector('[data-all="Blue shop"]')`);
  });

  await t.test('removing from the list asks first', async () => {
    await p.go('buy-buy-4');
    await p.tap('#rows [data-k=rm]'); await p.tap('#read button', 'Keep it'); assert.ok((await p.now())('buy-4'));
    await p.tap('#rows [data-k=rm]'); await p.tap('#read button', 'Remove'); await p.toast(/off the list/);
    assert.equal((await p.now())('buy-4'), undefined);
    await p.tap('#toast button', 'Undo'); await p.toast(/Undone/); assert.ok((await p.now())('buy-4'));
  });

  await t.test('search finds, opens and clears', async () => {
    await p.go('');
    await p.tap('#find'); await p.send('Input.insertText', { text: 'drawer led' });
    await p.is(`/^2 results/.test(document.querySelector('#bar').innerText)`);
    await p.tap('#clr'); await p.is(`document.querySelector('#bar .tabs')`);
    await p.send('Input.insertText', { text: 'zebra' }); await p.is(`/Nothing matches “zebra”/.test(document.querySelector('#ls').innerText)`);
    await p.key('Escape'); await p.send('Input.insertText', { text: 'red led' }); await p.key('Enter');
    await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Red LED, 5 mm'`);
  });

  await t.test('a change from another device appears', async () => {
    await p.go('part-c104');
    const v = await p.evaluate('return VERSION');
    await p.other({ do: 'add', id: 'c104', more: 40 });
    await p.evaluate(`document.dispatchEvent(new Event('visibilitychange')); return 1`);
    await p.is(`VERSION > ${v} && document.querySelector('#f-owned').value == '43'`);
  });

  if (phone) await t.test('Back returns to the list, at the same place', async () => {
    await p.go('');
    await p.evaluate(`document.querySelector('#ls').scrollTop = 900; return 1`); await wait(150);
    await p.tap('#ls a[href="#part-screw-10"]'); await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Screw, 10 mm'`);
    await p.tap('#back'); await p.is(`!document.querySelector('#app').classList.contains('item')`);
    assert.equal(await p.evaluate(`return document.querySelector('#ls').scrollTop`), 900);
  });
  else await t.test('the keyboard is enough', async () => {
    await p.go('part-uno');
    await p.key('/'); assert.equal(await p.evaluate(`return document.activeElement.id`), 'find');
    await p.key('ArrowDown'); await p.key('ArrowDown'); await p.key('ArrowDown'); await p.key('Enter');
    await p.is(`document.querySelector('h1')?.innerText.replaceAll('\\u00a0', ' ') == 'Red LED, 5 mm'`); // It passes the headings between the groups
    await p.evaluate(`document.querySelector('#f-owned').focus(); return 1`); await p.key('ArrowUp'); await p.key('Enter'); await saved('ledr', 'owned', 6);
  });

  await t.test('no connection: the page says so, and Try again saves it', async () => {
    await p.go('part-screw-5');
    const net = offline => p.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await net(true);
    await p.tap('[data-add="1"][data-of=owned]'); await p.toast(/Not saved. Pinbin does not answer/);
    await net(false); await p.tap('#toast button', 'Try again'); await saved('screw-5', 'owned', 6);
  });

  quiet(p);
};

export const audit = size => async t => {
  const p = await open(await server(t), PROFILE[size], true), phone = size != 'desktop';
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const found = [], screens = [['list', ''], ['shopping', 'shopping'], ['part with a model', 'part-uno'], ['photo', 'part-charger'], ['no picture', 'part-box'], ['to buy', 'buy-buy-4'], ['ordered', 'buy-buy-1'],
    ['history', 'part-uno', `document.querySelectorAll('#rows .tabs button')[2].click()`], ['pins', 'part-uno', `document.querySelectorAll('#rows .tabs button')[1].click(); document.querySelector('#rows [data-k=pin]').click()`],
    ['legs', 'part-ledr', `document.querySelectorAll('#rows .tabs button')[1].click()`], ['flat', 'part-uno', `document.querySelector('[data-mode=flat]').click()`], ['remove', 'buy-buy-4', `document.querySelector('#rows [data-k=rm]').click()`],
    ['nothing found', '', `const f = document.querySelector('#find'); f.value = 'zebra'; f.dispatchEvent(new Event('input'))`], ['message', 'part-uno', `toast('Note was changed on another device: “A long text that somebody wrote there”. Your text is not saved.', () => {}, 'Save mine')`]];
  for (const theme of ['light', 'dark']) {
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'hover', value: phone ? 'none' : 'hover' }, { name: 'pointer', value: phone ? 'coarse' : 'fine' }] });
    await p.go('');
    for (const [name, h, act] of screens) {
      await p.evaluate(`ST.tab = {}; ST.sel = null; VIEW.mode = '3d'; document.querySelector('#find').value = Q = ''; document.querySelector('#toast').hidden = true; painted = ''; location.hash = '#${h || 'parts'}'; paint(); return 1`);
      await wait(150);
      if (name == 'part with a model') await p.is('is3()', 'the 3D model');
      if (act) { await p.evaluate(act + '; return 1'); await wait(200); }
      found.push(...(await auditPage(p)).map(f => `${name}, ${theme}: ${f.check}, ${f.where}, ${f.detail}`));
    }
  }
  assert.deepEqual(found, []);
  quiet(p);
};
