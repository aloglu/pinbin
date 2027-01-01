// The sign-in with a passkey: the first one with a code, more of them, the way out and in again, and an agent that asks. The browser gets a simulated device that makes passkeys.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { auditPage } from './audit.mjs';
import { saveCoverage } from './cdp.mjs';
import { newCode, open, PAGE_READY, quiet, server, wait } from './open.mjs';

const SIZE = { desktop: 'desktop', phone: 'mobile-portrait' };

export const signingIn = size => async t => {
  const url = await server(t, 'keys', 'projects'), p = await open(url, SIZE[size]);
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const seen = sel => p.evaluate(`return [...document.querySelectorAll('${sel}')].filter(e => e.checkVisibility()).map(e => e.innerText.trim())`);
  const door = async (what = '#in') => { await p.is(`document.readyState == 'complete' && document.querySelector('.door ${what}')?.checkVisibility()`, 'the page for the sign-in'); await wait(100); };
  const asked = () => p.is(`document.readyState == 'complete' && document.querySelector('#yes')`, 'the question about the agent'); // The buttons stand there before their code does
  const visit = async at => { await saveCoverage(p); await p.send('Page.navigate', { url: url + at }); };
  const inside = async at => { await p.is(PAGE_READY, 'Pinbin'); assert.equal(await p.evaluate('return location.pathname'), at); };
  const window1 = `document.querySelector('#ask').open`, said = () => p.text('#said');
  const device = async () => (await p.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })).authenticatorId;
  const mcp = key => fetch(url + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: key }, body: '{"jsonrpc":"2.0","id":1,"method":"ping"}' }).then(r => r.status);
  const items = () => p.evaluate(`return [...document.querySelectorAll('.key:has(small)')].map(e => e.innerText.replace(/\\s*\\n\\s*/g, ' | '))`);
  await p.send('WebAuthn.enable'); const mine = await device();
  let at;

  await t.test('the first passkey needs a code from the server', async () => {
    await visit('/parts/arduino-uno'); await door('#code');
    assert.deepEqual(await seen('#in, #lost'), []); assert.equal(await p.evaluate(`return document.activeElement.id`), 'code');
    assert.equal(await p.evaluate(`return getComputedStyle(document.activeElement).outlineWidth`), '3px', 'sign-in shows keyboard focus');
    assert.ok(await p.evaluate(`return getComputedStyle(document.querySelector('.door main')).overflowY != 'hidden'`), 'sign-in form can scroll on small screens');
    await p.write('#code', '1234'); await p.tap('.door .b', 'Make a passkey'); await p.is(`document.querySelector('#said').innerText`); assert.match(await said(), /code/);
    await p.write('#code', newCode(url)); assert.match(await p.evaluate(`return document.querySelector('#name').value`), /, Chrome$/); await p.write('#name', 'My  computer'); await p.key('Enter'); await inside('/parts/arduino-uno');
    await p.send('Page.reload'); await wait(300); await inside('/parts/arduino-uno');
  });

  await t.test('Settings shows it, and the last one stays', async () => {
    await p.go('/settings/sign-in'); await p.is(`document.querySelector('.key')`);
    [at] = await items(); assert.equal(at, 'My computer | You use it now'); assert.equal((await items()).length, 1);
    await p.tap('[data-new-passkey]'); await p.is(window1); await p.tap('#ask .b', 'Go on'); await p.toast(/has a passkey for Pinbin already/); assert.equal((await items()).length, 1);
  });

  await t.test('a passkey gets another name', async () => {
    const field = `document.activeElement.id == 'ask-n' && document.activeElement.value`;
    await p.tap('[data-rename]'); await p.is(`${field} == 'My computer'`); await p.write('#ask-n', 'Nothing'); await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`); assert.deepEqual(await items(), [at]);
    await p.tap('[data-rename]'); await p.write('#ask-n', '   '); await p.key('Enter'); await p.is(`!${window1}`); assert.deepEqual(await items(), [at]); // No name is no change
    await p.tap('[data-rename]'); await p.write('#ask-n', 'Desk <b>'); await p.key('Enter'); await p.toast(/is called Desk <b> now/); assert.deepEqual(await items(), ['Desk <b> | You use it now']);
    await p.send('Page.reload'); await wait(300); await inside('/settings/sign-in'); await p.is(`document.querySelector('.key')`); assert.deepEqual(await items(), ['Desk <b> | You use it now']);
  });

  await t.test('sign out asks first, and the passkey opens the same page again', async () => {
    await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`); assert.equal((await items()).length, 1);
    await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Sign out'); await door();
    assert.deepEqual(await seen('#code'), []); assert.equal((await fetch(url + '/api/workshop')).status, 401);
    // The button has a wire: one end touches the button, and the other end is in the hole of the resistor. Nothing moves when a message comes, and the light goes on
    const box = q => p.evaluate(`const r = document.querySelector('${q}').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(n => Math.round(n * 10) / 10)`), door1 = async () => [await box('#in'), await box('.deck img'), await box('.jumper'), await box('#lost')], lamp = () => p.evaluate(`return getComputedStyle(document.querySelector('.lamp')).opacity`);
    const before = await door1(), [b, img, w] = before, u = (img[2] - img[0]) / 33, hole = [img[0] + 4 * u, img[1] + 14 * u]; assert.ok(hole[0] > w[0] && hole[0] < w[2] && hole[1] > w[1] && hole[1] < w[3], 'the wire is in its hole');
    assert.ok(size == 'phone' ? Math.abs(w[3] - b[1]) < 2.1 && w[0] > b[0] && w[2] < b[2] : Math.abs(w[0] - b[2]) < 2.1 && Math.abs((w[1] + w[3]) / 2 - (b[1] + b[3]) / 2) < 1.6, `the wire touches the button: ${w} ${b}`); assert.equal(await lamp(), '0');
    await p.evaluate(`document.querySelector('#in').disabled = true; return 1`); await wait(350); assert.equal(await lamp(), '1'); await p.evaluate(`document.querySelector('#in').disabled = false; document.querySelector('#said').textContent = 'A message'; return 1`); assert.deepEqual(await door1(), before); await p.evaluate(`document.querySelector('#said').textContent = ''; return 1`);
    await p.send('WebAuthn.setUserVerified', { authenticatorId: mine, isUserVerified: false }); // The device does not know this face
    await p.tap('#in'); await p.is(`!document.querySelector('#in').disabled`); assert.equal((await seen('#in')).length, 1); assert.equal(await p.evaluate(`return !!document.querySelector('#app')`), false);
    await p.send('WebAuthn.setUserVerified', { authenticatorId: mine, isUserVerified: true });
    await p.tap('#in'); await inside('/settings/sign-in');
  });

  await t.test('a second device, and the first one goes', async () => {
    await p.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: mine }); await device();
    await p.is(`document.querySelector('[data-new-passkey]')`); await p.tap('[data-new-passkey]'); await p.is(window1); await p.write('#ask-n', 'Phone'); await p.key('Enter'); await p.toast(/has the new passkey/); await p.is(`document.querySelectorAll('.key:has(small)').length == 2`);
    assert.equal((await seen('[data-passkey]')).length, 2); assert.deepEqual((await items()).map(x => /You use it now/.test(x)), [true, false]); assert.match((await items())[1], /^Phone \|/);
    await p.tap('[data-passkey]'); await p.is(window1); assert.match(await p.text('#ask'), /This device too/); await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`); assert.equal((await items()).length, 2);
    await p.tap('[data-passkey]'); await p.is(window1); await p.tap('#ask .b', 'Remove'); await door();
    await p.tap('#in'); await inside('/settings/sign-in'); await p.is(`document.querySelector('.key')`); assert.equal((await items()).length, 1);
  });

  // An agent on the same device: it waits for the browser at a free port
  const came = [], here = createServer((q, a) => { came.push(new URL(q.url, 'http://localhost').searchParams); a.end('<h1>Back in the agent</h1>'); });
  await new Promise(done => here.listen(0, '127.0.0.1', done)); t.after(() => here.close());
  const back = `http://localhost:${here.address().port}/callback`, proof = 'p'.repeat(64);
  const send = (path, body, form) => fetch(url + path, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body) : JSON.stringify(body) }).then(r => r.json());
  let client;
  const question = async () => { client = (await send('/oauth/register', { client_name: 'Test agent', redirect_uris: ['http://localhost/callback'] })).client_id; return new URLSearchParams({ response_type: 'code', client_id: client, redirect_uri: back, code_challenge: createHash('sha256').update(proof).digest('base64url'), code_challenge_method: 'S256', state: 'xyz' }); };

  await t.test('an agent asks, and the person signs in and allows it', async () => {
    await p.go('/settings/agents'); await p.is(`document.querySelector('[data-copy-mcp]')`); await p.evaluate(`window.COPIED = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { COPIED.push(x); } }, configurable: true }); return 1`);
    await p.tap('[data-copy-mcp]'); await p.is(`document.querySelector('[data-copy-mcp]').innerText == 'Copied'`); assert.deepEqual(await p.evaluate('return COPIED'), [url + '/mcp']);
    await p.go('/settings/sign-in'); await p.is(`document.querySelector('.key')`); await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Sign out'); await door();
    await visit('/oauth/allow?' + await question()); await door(); await p.tap('#in'); await asked();
    assert.match(await p.text('main'), /Test agent wants to open your Pinbin\. The answer goes to a program on this device\./); assert.equal(came.length, 0);
    await saveCoverage(p); await p.tap('.door .b', 'Allow'); await p.is(`document.querySelector('h1')?.innerText == 'Back in the agent'`);
    assert.equal(came[0].get('state'), 'xyz'); const got = await send('/oauth/token', { grant_type: 'authorization_code', client_id: client, code: came[0].get('code'), redirect_uri: back, code_verifier: proof }, true);
    assert.equal(await mcp('Bearer ' + got.access_token), 200);
    await p.go('/settings/agents'); await p.is(`document.querySelector('[data-agent]')`); assert.match(await p.evaluate(`return document.querySelector('#ls [data-page="set-agents"]')?.textContent ?? 'not drawn on a phone 1'`), /1$/); assert.match((await items()).at(-1), /^Test agent \| Last used: /);
    await p.tap('[data-agent]'); await p.is(window1); await p.tap('#ask .b', 'Remove'); await p.toast(/agent is removed/); assert.equal(await mcp('Bearer ' + got.access_token), 401);
  });

  await t.test('the person says no, or signs out in another window first', async () => {
    came.length = 0; await visit('/oauth/allow?' + await question()); await asked(); await p.tap('.door .b', 'Do not allow'); await p.is(`document.querySelector('h1')?.innerText == 'Back in the agent'`);
    assert.equal(came[0].get('error'), 'access_denied'); assert.equal(came[0].get('code'), null);
    await visit('/oauth/allow?' + await question()); await asked(); await p.evaluate(`return fetch('/api/sign-out', { method: 'POST' }).then(r => r.status)`); await p.tap('.door .b', 'Allow'); await door(); await p.tap('#in'); await asked();
    await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }); await p.tap('.door .b', 'Allow'); await p.is(`/does not answer/.test(document.querySelector('#said').innerText) && !document.querySelector('#yes').disabled`); await p.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  });

  await t.test('History shows who came in, and it never shows a secret', async () => {
    await p.go('/settings/history'); await p.is(`document.querySelector('#rows [data-log]')`); const l = (await p.evaluate(`return [...document.querySelectorAll('#rows [data-k=log], #rows [data-log]')].map(e => e.querySelector('.n').firstChild.data + ' | ' + (e.querySelector('small')?.textContent ?? ''))`)).reverse(); assert.ok(l.length > 12, l.join());
    for (const want of ['Code for a new passkey | ', 'Passkey added | My computer', 'Passkey renamed | My computer → Desk <b>', 'Signed out | Desk <b>', 'Signed in | Desk <b>', 'Passkey added | Phone', 'Passkey removed | Desk <b>', 'Agent allowed | Test agent', 'Agent removed | Test agent', 'Agent refused | Test agent']) assert.ok(l.includes(want), `${want}: ${l.join(', ')}`);
    assert.equal(l.filter(x => x.startsWith('Sign-in refused')).length, 1); assert.equal(await p.evaluate(`return document.querySelectorAll('#rows small b').length`), 0);
  });

  for (const theme of ['light', 'dark']) await t.test(`each screen passes the audit, ${theme}`, async () => {
    const found = [], look = async name => { await wait(200); found.push(...(await auditPage(p)).map(f => `${name}: ${f.check}, ${f.where}, ${f.detail}`)); };
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'hover', value: size == 'phone' ? 'none' : 'hover' }, { name: 'pointer', value: size == 'phone' ? 'coarse' : 'fine' }] });
    await p.go('settings'); await look('settings'); await p.go('/settings/agents'); await p.is(`document.querySelector('.key')`); await look('agents'); await p.go('/settings/sign-in'); await p.is(`document.querySelector('.key')`); await look('sign-in in Settings'); await p.tap('[data-rename]'); await p.is(window1); await look('a new name'); await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`);
    await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Sign out'); await door(); await look('the sign-in');
    await p.tap('#lost'); await door('#code'); await p.write('#code', '1'); await p.key('Enter'); await p.is(`document.querySelector('#said').innerText`); await look('the code');
    await visit('/settings/sign-in'); await door(); await p.tap('#in'); await inside('/settings/sign-in');
    await visit('/oauth/allow?' + await question()); await asked(); await look('an agent asks'); await visit('/oauth/allow?x=1'); await p.is(`/This page is old/.test(document.body?.innerText)`); await look('a wrong question');
    assert.deepEqual(found, []);
  });

  await t.test('somebody ended the sign-in on another device: nothing is lost without a word', async () => {
    await p.go('/parts/arduino-uno'); await p.evaluate(`return fetch('/api/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.status)`);
    await p.evaluate(`refresh(); return 1`); await p.toast(/You are signed out/); await p.tap('#toast button', 'Sign in'); await door(); await p.tap('#in'); await inside('/parts/arduino-uno');
    quiet({ errors: p.errors.filter(e => !/^40[013] |ERR_INTERNET/.test(e)) });
  });
};
