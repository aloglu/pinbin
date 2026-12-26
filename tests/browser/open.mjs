// Opens Pinbin in a real browser. Each test gets its own server with the sample workshop, and its own size.
// Needs Chromium (CHROMIUM_BIN) and Python with requirements.txt (PYTHON).
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { applyProfile, guard, launchBrowser, PROFILES, saveCoverage } from './cdp.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..'), PY = process.env.PYTHON || 'python3';
const COVER = process.env.PINBIN_COVERAGE_DIR ? ['-m', 'coverage', 'run'] : [];
const free = () => new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
export const wait = ms => new Promise(r => setTimeout(r, ms));

const FOLDER = new Map();
export const newCode = url => execFileSync(PY, ['-m', 'pinbin.code'], { cwd: ROOT, env: { ...process.env, PINBIN_DATA: FOLDER.get(url) } }).toString().match(/\d{4} \d{4}/)[0]; // As the person gets it, on the server

export async function server(t, ...what) { // 'keys': only a passkey opens it. A browser takes passkeys at localhost, but not at a number
  const keys = what[0] == 'keys' && !!what.shift(), dir = mkdtempSync(path.join(tmpdir(), 'pinbin-page-')), port = await free(), url = `http://${keys ? 'localhost' : '127.0.0.1'}:${port}`;
  FOLDER.set(url, dir);
  if (what[0] != 'empty') execFileSync(PY, ['-m', 'tests.sample', dir, ...what], { cwd: ROOT }); // 'empty': as a stranger gets it
  const c = spawn(PY, [...COVER, '-m', 'uvicorn', 'pinbin.server:create_app', '--factory', '--host', '127.0.0.1', '--port', port], { cwd: ROOT, env: { ...process.env, PINBIN_DATA: dir, ...keys ? { PINBIN_URL: url } : { PINBIN_OPEN: '1' } }, stdio: ['ignore', 'ignore', 'pipe'] }), unguard = guard(c, dir);
  t.after(async () => { unguard(); const gone = new Promise(r => c.once('exit', r)); c.kill('SIGTERM'); await gone; rmSync(dir, { recursive: true, force: true }); });
  let log = ''; c.stderr.on('data', d => log += d);
  for (let i = 0; i < 400; i++) { try { if ((await fetch(url + '/healthz')).ok) return url; } catch { /* not yet */ } await wait(100); }
  throw new Error('The server did not start.\n' + log);
}

// The modules of the page keep their names to themselves. This gives each exported name to the window, so a test can use it.
const NAMES = `if (location.protocol != 'about:') document.addEventListener('DOMContentLoaded', async () => {
  const files = [...document.querySelectorAll('link[rel=modulepreload][href*="/js/"]')].map(l => l.href);
  if (!files.length) return; // The page for the sign-in
  for (const m of await Promise.all(files.map(f => import(f)))) for (const k of Object.keys(m)) Object.defineProperty(window, k, { get: () => m[k], configurable: true });
  window.THREE = await import(document.querySelector('link[href*="/vendor/three"]').href).catch(() => null); // Most tests run without it
  window.READY = true;
});`;
// Without a graphics card, to paint the 3D picture takes most of the time of a test. The scene, its size, the names and the presses do not need the paint.
export const NO_PAINT_FOR = { urlPattern: '*/three.module.min.js*' }; // A test that catches other requests too must keep this one
const NO_PAINT = `import { WebGLRenderer as Real } from './three.module.min.js?real'; export * from './three.module.min.js?real';
export class WebGLRenderer extends Real { constructor(o) { super(o); this.render = () => {}; this.compileAsync = async scene => scene; } }`;
export const PAGE_READY = `document.readyState == 'complete' && window.READY && ST.painted`;

const J = JSON.stringify;
export async function open(url, profile, models) { // models: nothing for a page without 3D, true for all of it except the paint, 'painted' for all of it
  const c = await launchBrowser(models ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), errors = [];
  c.on('Runtime.exceptionThrown', p => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  c.on('Runtime.consoleAPICalled', p => p.type == 'error' && errors.push(p.args.map(a => a.value ?? a.description).join(' ')));
  c.on('Network.responseReceived', p => p.response.status >= 400 && p.response.status != 409 && errors.push(`${p.response.status} ${p.response.url}`));
  if (!models) await c.send('Network.setBlockedURLs', { urls: ['*three.module.min.js'] }); // The page must work without them too, and it is much faster
  if (models === true) {
    c.on('Fetch.requestPaused', r => r.request.url.includes('/three.module') && c.send(...r.request.url.endsWith('?real') ? ['Fetch.continueRequest', { requestId: r.requestId }] : ['Fetch.fulfillRequest', { requestId: r.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body: Buffer.from(NO_PAINT).toString('base64') }]).catch(() => {})); // The page can be gone already
    await c.send('Fetch.enable', { patterns: [NO_PAINT_FOR] });
  }
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: NAMES });
  const { touch } = PROFILES.find(p => p.name == profile);
  await applyProfile(c, PROFILES.find(p => p.name == profile));
  if (profile == 'mobile-portrait') await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 664, deviceScaleFactor: 2, mobile: true }); // As high as a page inside Safari on an iPhone
  const p = {
    ...c, errors, url,
    go: async h => { // part-uno, or an address such as /parts/arduino-uno
       await saveCoverage(c); await c.send('Page.navigate', { url: 'about:blank' }); await c.send('Page.navigate', { url: h.startsWith('/') || /^(projects|to-buy|settings)$/.test(h) ? url + '/' + h.replace(/^\//, '') : `${url}/#${h}` }); await c.waitFor(PAGE_READY, 'the page'); await wait(150); },
    is: (js, what = js) => c.waitFor(js, what, 20000),
    text: sel => c.evaluate(`return document.querySelector(${J(sel)})?.innerText.replaceAll('\\u00a0', ' ') ?? null`),
    all: sel => c.evaluate(`return [...document.querySelectorAll(${J(sel)})].map(e => e.innerText.replaceAll('\\u00a0', ' '))`),
    async tap(sel, word) { // Press at the place where the control really is, so a covered control fails
      await c.waitFor(`!window.READY || !ST.glide`, 'the end of a move', 30000); // Without a graphics card, a 3D picture can take many seconds
      const find1 = (block = 'nearest') => c.evaluate(`const e = [...document.querySelectorAll(${J(sel)})].find(e => ${word ? `e.innerText.trim() == ${J(word)}` : 'true'}); if (!e) return null; e.scrollIntoView({ block: '${block}' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, h = document.elementFromPoint(x, y); return [x, y, !!h && (e.contains(h) || h.contains(e)), h?.outerHTML.slice(0, 80), !!h?.closest('#toast')];`);
      let at = await find1(); if (at && !at[2] && at[4]) at = await find1('center'); // A message lies over it for some seconds. A person moves the page up a little
     
      assert.ok(at, `there is no ${sel} ${word || ''}`); assert.ok(at[2], `something covers ${sel} ${word || ''}: ${at[3]}`);
      const [x, y] = at;
      if (touch) for (const type of ['touchStart', 'touchEnd']) await c.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchStart' ? [{ x, y }] : [] });
      else for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await wait(60);
    },
    async key(key, code = key) { for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27, ArrowDown: 40, ArrowUp: 38, Backspace: 8, Tab: 9, ArrowLeft: 37, ArrowRight: 39 }[key], ...key.length == 1 ? { text: key } : key == 'Enter' && type == 'keyDown' ? { text: '\r' } : {}, ...key == 'Backspace' && type == 'keyDown' ? { commands: ['deleteBackward'] } : {} }); await wait(40); },
    async write(sel, words) { await p.tap(sel); await c.evaluate(`document.activeElement.select()`); await (words ? c.send('Input.insertText', { text: words }) : p.key('Backspace')); },
    async find(words) { if (!await c.evaluate(`return document.querySelector('#find').checkVisibility()`)) await p.tap('#seek'); await c.evaluate(`document.querySelector('#find').select()`); await (words ? c.send('Input.insertText', { text: words }) : p.key('Backspace')); await wait(60); },
    now: async () => { const w = await (await fetch(url + '/api/workshop')).json(); return id => [...w.part, ...w.buy, ...w.project, ...w.build].find(r => r.id == id); },
    other: async (...actions) => { const r = await fetch(url + '/api/changes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J({ ref: 'other-' + Math.random().toString(36).slice(2) + 'abc', message: 'From another device', actions }) }); assert.equal(r.status, 200, await r.text()); },
    toast: async re => { await c.waitFor(`!document.querySelector('#toast').hidden && ${re}.test(document.querySelector('#toast').innerText)`, `the message ${re}`); },
  };
  return p;
}

export const quiet = p => assert.deepEqual(p.errors.filter(e => !/ERR_INTERNET_DISCONNECTED|not-here-yet|422 .*api.restore$/.test(e)), []); // Things that a test does on purpose
