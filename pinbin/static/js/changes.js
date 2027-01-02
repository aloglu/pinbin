// Everything that changes a record goes through change(). Changes leave one after the other, so each one starts from the newest version.
import { ST } from './state.js';
import { P } from './engine/core.js';
import { BUILD, BUY, DRAFTS, ORG, PROJECT, VERSION, take } from './records.js';

export const hooks = { paint() {}, toast() {} }; // The page puts its own functions here. The server and the tests work without a page
export const newRef = () => 'web-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
export const QUICK_TIMEOUT = 15000, PLAN_TIMEOUT = 120000;
const QUICK_PART = new Set(['note', 'place', 'suggest', 'photo', 'count']);

function isQuick(actions) {
  return Array.isArray(actions) && actions.length > 0 && actions.every(a => {
    if (!a || typeof a != 'object') return false;
    if (a.do == 'count' || a.do == 'add') return true;
    if (a.do == 'create') return ['buy', 'build', 'organizer'].includes(a.kind);
    if (a.do == 'remove') return Boolean(BUY[a.id] || BUILD[a.id] || DRAFTS[a.id] || ORG[a.id]);
    if (a.do == 'edit') {
      const keys = Object.keys(a.set || {});
      if (!keys.length || BUY[a.id] || BUILD[a.id] || ORG[a.id]) return true;
      if (P[a.id]) return keys.every(k => QUICK_PART.has(k));
      if (PROJECT[a.id]) return keys.every(k => k == 'archived');
    }
    return false;
  });
}

// The sign-in ends after some time. Then Cloudflare sends each request to its own page, or Pinbin says 401. A new load of the page brings the sign-in.
// Pinbin on the home screen of a phone has no button for that, so the message has one.
export const signedOut = r => r.type == 'opaqueredirect' || r.status == 401;
export const signIn = msg => hooks.toast(msg, () => location.reload(), 'Sign in');
let told = false; // One message is enough until somebody signs in

const pause = ms => new Promise(done => setTimeout(done, ms));
const utf8 = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); n += c < 128 ? 1 : c < 2048 ? 2 : c >= 0xd800 && c <= 0xdbff ? (i++, 4) : 3; } return n; };
export let line = Promise.resolve();

export async function post(body, tries = 3, ms = PLAN_TIMEOUT) {
  for (let n = 1; ; n++) { // The reference stays the same, so a change that already arrived does not count twice
    try {
      const headers = { 'Content-Type': 'application/json', ...(VERSION >= 0 ? { 'X-Pinbin-Since': String(VERSION) } : {}) };
      const r = await fetch('/api/changes', { method: 'POST', headers, body, redirect: 'manual', keepalive: utf8(body) < 60000, signal: AbortSignal.timeout(ms) }); // A phone that changes its network can leave a request without an end, and all others wait for it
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
    return send(JSON.stringify({ ref: newRef(), message, actions: list }), done, isQuick(list) ? QUICK_TIMEOUT : PLAN_TIMEOUT);
  };
  return queue(job);
}
export const queue = job => line = line.then(job, job);

async function send(body, done, ms = PLAN_TIMEOUT) {
  const [status, got] = await post(body, 3, ms);
  if (status == 200) {
    if (!take(got.workshop)) await refresh(true, true);
    if (done) hooks.toast(done, got.again ? null : () => undo(got.change));
  } else if (status == 403 || status == 408 || status == 429) {
    const why = typeof got.detail == 'string' && got.detail.trim() ? got.detail.replace(/^Not saved\. /, '') : 'Pinbin could not save this right now.';
    hooks.toast(`Not saved. ${why}`, () => { queue(() => send(body, done, ms)); }, 'Try again');
  } else if (status) {
    await refresh(true);
    hooks.toast(`Not saved. ${String(got.detail || 'Pinbin did not accept this.').replace(/^Not saved\. /, '')}`);
  } else if (got.out) signIn('Not saved. You are signed out.');
  else hooks.toast('Not saved. Pinbin does not answer.', () => { queue(() => send(body, done, ms)); }, 'Try again');
  hooks.paint();
  return status;
}

export const undo = n => change('Undo', () => [{ do: 'undo', change: n }], 'Undone.');

// Another device, or later an agent, can change the workshop too.
export async function refresh(quiet, full) {
  try {
    const headers = !full && VERSION >= 0 ? { 'X-Pinbin-Since': String(VERSION) } : undefined;
    const r = await fetch('/api/workshop?since=' + (full ? -1 : VERSION), { ...(headers ? { headers } : {}), redirect: 'manual', signal: AbortSignal.timeout(20000) });
    ST.served = r.headers?.get('X-Pinbin') || ST.served;
    if (signedOut(r)) { if (!told) signIn('You are signed out.'); told = true; return false; }
    told = false;
    if (r.status != 200) return r.status == 204;
    const now = await r.json();
    if (now.version < VERSION) return true;
    if (!take(now)) return !full && refresh(quiet, true);
    if (!quiet) hooks.paint();
    return true;
  } catch { return false; /* The next try comes soon */ }
}

let waitingRefresh = null;
export function queueRefresh(quiet, full) {
  if (waitingRefresh) {
    if (!quiet) waitingRefresh.quiet = false;
    if (full) waitingRefresh.full = true;
    return waitingRefresh.done;
  }
  const next = { quiet: !!quiet, full: !!full };
  waitingRefresh = next;
  next.done = queue(() => {
    if (waitingRefresh === next) waitingRefresh = null;
    return refresh(next.quiet, next.full);
  });
  return next.done;
}

export const historyOf = async id => {
  try { const r = await fetch('/api/history?record=' + encodeURIComponent(id)); return r.ok ? await r.json() : null; } catch { return null; }
};
