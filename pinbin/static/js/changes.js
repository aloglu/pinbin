// Everything that changes a record goes through change(). Changes leave one after the other, so each one starts from the newest version.
import { ST } from './state.js';
import { VERSION, take } from './records.js';

export const hooks = { paint() {}, toast() {} }; // The page puts its own functions here. The server and the tests work without a page
export const newRef = () => 'web-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');

// The sign-in ends after some time. Then Cloudflare sends each request to its own page, or Pinbin says 401. A new load of the page brings the sign-in.
// Pinbin on the home screen of a phone has no button for that, so the message has one.
export const signedOut = r => r.type == 'opaqueredirect' || r.status == 401;
export const signIn = msg => hooks.toast(msg, () => location.reload(), 'Sign in');
let told = false; // One message is enough until somebody signs in

const pause = ms => new Promise(done => setTimeout(done, ms));
const utf8 = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); n += c < 128 ? 1 : c < 2048 ? 2 : c >= 0xd800 && c <= 0xdbff ? (i++, 4) : 3; } return n; };
export let line = Promise.resolve();

export async function post(body, tries = 3) {
  for (let n = 1; ; n++) { // The reference stays the same, so a change that already arrived does not count twice
    try {
      const headers = { 'Content-Type': 'application/json', ...(VERSION >= 0 ? { 'X-Pinbin-Since': String(VERSION) } : {}) };
      const r = await fetch('/api/changes', { method: 'POST', headers, body, redirect: 'manual', keepalive: utf8(body) < 60000, signal: AbortSignal.timeout(120000) }); // A phone that changes its network can leave a request without an end, and all others wait for it
      if (signedOut(r)) return [0, { out: true }]; // Nothing arrived, so nothing is lost
      if (r.status < 500) return [r.status, await r.json().catch(() => ({}))];
    } catch { /* No connection */ }
    if (n == tries) return [0, {}];
    await pause(400 * n);
  }
}

// message: what the person did. actions: a function that makes the actions from the newest records, or null if there is nothing left to do.
// done: what to say afterward, or null to say nothing. The answer is the status: 200 means saved.
export function change(message, actions, done) {
  const job = async () => {
    const list = actions();
    if (!list?.length) return 200;
    return send(JSON.stringify({ ref: newRef(), message, actions: list }), done);
  };
  return queue(job);
}
export const queue = job => line = line.then(job, job);

async function send(body, done) {
  const [status, got] = await post(body);
  if (status == 200) {
    if (!take(got.workshop)) await refresh(true, true);
    if (done) hooks.toast(done, got.again ? null : () => undo(got.change));
  } else if (status) {
    await refresh(true);
    hooks.toast(`Not saved. ${String(got.detail || 'Pinbin did not accept this.').replace(/^Not saved\. /, '')}`);
  } else if (got.out) signIn('Not saved. You are signed out.');
  else hooks.toast('Not saved. Pinbin does not answer.', () => { queue(() => send(body, done)); }, 'Try again');
  hooks.paint();
  return status;
}

export const undo = n => change('Undo', () => [{ do: 'undo', change: n }], 'Undone.');

// Another device, or later an agent, can change the workshop too.
export async function refresh(quiet, full) {
  try {
    const headers = !full && VERSION >= 0 ? { 'X-Pinbin-Since': String(VERSION) } : undefined;
    const r = await fetch('/api/workshop?since=' + VERSION, { ...(headers ? { headers } : {}), redirect: 'manual', signal: AbortSignal.timeout(20000) });
    ST.served = r.headers?.get('X-Pinbin') || ST.served;
    if (signedOut(r)) { if (!told) signIn('You are signed out.'); told = true; return; }
    told = false;
    if (r.status != 200) return;
    const now = await r.json();
    if (now.version < VERSION) return;
    if (!take(now)) return !full && refresh(quiet, true);
    if (!quiet) hooks.paint();
  } catch { /* The next try comes soon */ }
}

export const historyOf = async id => {
  try { const r = await fetch('/api/history?record=' + encodeURIComponent(id)); return r.ok ? await r.json() : null; } catch { return null; }
};
