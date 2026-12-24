// The sign-in with a passkey: the first one with a code, more of them, the way out and in again, and the keys for agents. The browser gets a simulated device that makes passkeys.
import assert from 'node:assert/strict';
import { auditPage } from './audit.mjs';
import { saveCoverage } from './cdp.mjs';
import { newCode, open, PAGE_READY, quiet, server, wait } from './open.mjs';

const SIZE = { desktop: 'desktop', phone: 'mobile-portrait' };

export const signingIn = size => async t => {
  const url = await server(t, 'keys', 'projects'), p = await open(url, SIZE[size]);
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const seen = sel => p.evaluate(`return [...document.querySelectorAll('${sel}')].filter(e => e.checkVisibility()).map(e => e.innerText.trim())`);
  const door = async (what = '#in') => { await p.is(`document.readyState == 'complete' && document.querySelector('.door ${what}')?.checkVisibility()`, 'the page for the sign-in'); await wait(100); };
  const visit = async at => { await saveCoverage(p); await p.send('Page.navigate', { url: url + at }); };
  const inside = async at => { await p.is(PAGE_READY, 'Pinbin'); assert.equal(await p.evaluate('return location.pathname'), at); };
  const window1 = `document.querySelector('#ask').open`, said = () => p.text('#said');
  const device = async () => (await p.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })).authenticatorId;
  const mcp = key => fetch(url + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: key }, body: '{"jsonrpc":"2.0","id":1,"method":"ping"}' }).then(r => r.status);
  const items = () => p.evaluate(`return [...document.querySelectorAll('.key')].map(e => e.innerText.replace(/\\s*\\n\\s*/g, ' | '))`);
  await p.send('WebAuthn.enable'); const mine = await device();
  let at;

  await t.test('the first passkey needs a code from the server', async () => {
    await visit('/parts/arduino-uno-copy'); await door('#code');
    assert.deepEqual(await seen('#in, #lost'), []); assert.equal(await p.evaluate(`return document.activeElement.id`), 'code');
    await p.write('#code', '1234'); await p.tap('.door .b', 'Make a passkey'); await p.is(`document.querySelector('#said').innerText`); assert.match(await said(), /code/);
    await p.write('#code', newCode(url)); await p.key('Enter'); await inside('/parts/arduino-uno-copy');
    await p.send('Page.reload'); await wait(300); await inside('/parts/arduino-uno-copy');
  });

  await t.test('Settings shows it, and the last one stays', async () => {
    await p.go('settings'); await p.is(`document.querySelector('.key')`);
    [at] = await items(); assert.match(at, /, Chrome \| You use it now$/); assert.equal((await items()).length, 1);
    await p.tap('[data-new-passkey]'); await p.toast(/has a passkey for Pinbin already/); assert.equal((await items()).length, 1);
  });

  await t.test('sign out asks first, and the passkey opens the same page again', async () => {
    await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`); assert.equal((await items()).length, 1);
    await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Sign out'); await door();
    assert.deepEqual(await seen('#code'), []); assert.equal((await fetch(url + '/api/workshop')).status, 401);
    await p.send('WebAuthn.setUserVerified', { authenticatorId: mine, isUserVerified: false }); // The device does not know this face
    await p.tap('#in'); await p.is(`!document.querySelector('#in').disabled`); assert.equal((await seen('#in')).length, 1); assert.equal(await p.evaluate(`return !!document.querySelector('#app')`), false);
    await p.send('WebAuthn.setUserVerified', { authenticatorId: mine, isUserVerified: true });
    await p.tap('#in'); await inside('/settings');
  });

  await t.test('a second device, and the first one goes', async () => {
    await p.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: mine }); await device();
    await p.is(`document.querySelector('[data-new-passkey]')`); await p.tap('[data-new-passkey]'); await p.toast(/has the new passkey/); await p.is(`document.querySelectorAll('.key').length == 2`);
    assert.equal((await seen('.key .b')).length, 2); assert.deepEqual((await items()).map(x => /You use it now/.test(x)), [true, false]);
    await p.tap('.key .b'); await p.is(window1); assert.match(await p.text('#ask'), /This device too/); await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`); assert.equal((await items()).length, 2);
    await p.tap('.key .b'); await p.is(window1); await p.tap('#ask .b', 'Remove'); await door();
    await p.tap('#in'); await inside('/settings'); await p.is(`document.querySelector('.key')`); assert.equal((await items()).length, 1);
  });

  await t.test('a key for an agent, shown once', async () => {
    await p.tap('[data-new-agent]'); await p.is(window1); await p.tap('#ask .b', 'Make the key'); await wait(100); assert.ok(await p.evaluate(`return ${window1} && !!document.querySelector('#agent-name')`)); // It needs a name
    await p.tap('#ask .b', 'Cancel'); await p.is(`!${window1}`); assert.equal((await items()).length, 1);
    await p.tap('[data-new-agent]'); await p.is(window1); await p.write('#agent-name', 'My <b>agent'); await p.key('Enter'); await p.is(`${window1} && document.querySelector('#agent-key')`);
    const [to, key] = await p.evaluate(`return [document.querySelector('#agent-url').value, document.querySelector('#agent-key').value]`);
    assert.equal(to, url + '/mcp'); assert.equal(await mcp(key), 200); assert.equal(await mcp(key + 'x'), 401);
    await p.evaluate(`window.COPIED = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { COPIED.push(x); } }, configurable: true }); return 1`);
    await p.tap('#ask .b', 'Copy the key'); await p.is(`document.querySelector('#ask .k').innerText == 'Copied'`); assert.deepEqual(await p.evaluate('return COPIED'), [key]);
    await p.tap('#ask .b', 'Close'); await p.is(`!${window1}`); assert.equal((await p.evaluate(`return document.body.innerHTML`)).includes(key), false);
    assert.match((await items())[1], /^My <b>agent \| Not used yet/);
    await p.tap('[data-agent]'); await p.is(window1); await p.tap('#ask .b', 'Remove'); await p.toast(/key is removed/); assert.equal((await items()).length, 1); assert.equal(await mcp(key), 401);
  });

  for (const theme of ['light', 'dark']) await t.test(`each screen passes the audit, ${theme}`, async () => {
    const found = [], look = async name => { await wait(200); found.push(...(await auditPage(p)).map(f => `${name}: ${f.check}, ${f.where}, ${f.detail}`)); };
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'hover', value: size == 'phone' ? 'none' : 'hover' }, { name: 'pointer', value: size == 'phone' ? 'coarse' : 'fine' }] });
    await p.go('settings'); await p.is(`document.querySelector('.key')`); await p.evaluate(`document.querySelector('[data-new-agent]').scrollIntoView({ block: 'end' }); return 1`); await look('settings');
    await p.tap('[data-new-agent]'); await p.is(window1); await look('the name'); await p.write('#agent-name', 'Agent'); await p.key('Enter'); await p.is(`document.querySelector('#agent-key')`); await look('the key'); await p.tap('#ask .b', 'Close');
    await p.tap('[data-sign-out]'); await p.is(window1); await p.tap('#ask .b', 'Sign out'); await door(); await look('the sign-in');
    await p.tap('#lost'); await door('#code'); await p.write('#code', '1'); await p.key('Enter'); await p.is(`document.querySelector('#said').innerText`); await look('the code');
    await visit('/settings'); await door(); await p.tap('#in'); await inside('/settings');
    assert.deepEqual(found, []);
  });

  await t.test('somebody ended the sign-in on another device: nothing is lost without a word', async () => {
    await p.go('/parts/arduino-uno-copy'); await p.evaluate(`return fetch('/api/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.status)`);
    await p.evaluate(`refresh(); return 1`); await p.toast(/You are signed out/); await p.tap('#toast button', 'Sign in'); await door(); await p.tap('#in'); await inside('/parts/arduino-uno-copy');
    quiet({ errors: p.errors.filter(e => !/^40[13] /.test(e)) });
  });
};
