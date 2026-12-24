// Everything that changes a record goes through change(). Changes leave one after the other, so each one starts from the newest version.
import { ST } from './state.js';
import { VERSION, take } from './records.js';

export const hooks = { paint() {}, toast() {} }; // The page puts its own functions here. The server and the tests work without a page
export const newRef = () => 'web-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const pause = ms => new Promise(done => setTimeout(done, ms));
export let line = Promise.resolve();

export async function post(body, tries = 3) {
  for (let n = 1; ; n++) { // The reference stays the same, so a change that already arrived does not count twice
    try {
      const r = await fetch('/api/changes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000, signal: AbortSignal.timeout(120000) }); // A phone that changes its network can leave a request without an end, and all others wait for it
      if (r.status < 500) return [r.status, await r.json()];
    } catch { /* No connection */ }
    if (n == tries) return [0, {}];
    await pause(400 * n);
  }
}

// message: what the person did. actions: a function that makes the actions from the newest records, or null if there is nothing left to do.
// done: what to say afterwards, or null to say nothing. The answer is the status: 200 means saved.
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
    take(got.workshop);
    if (done) hooks.toast(done, got.again ? null : () => undo(got.change));
  } else if (status) {
    await refresh(true);
    hooks.toast(`Not saved. ${got.detail || 'Pinbin did not accept this.'}`);
  } else hooks.toast('Not saved. Pinbin does not answer.', () => { queue(() => send(body, done)); }, 'Try again');
  hooks.paint();
  return status;
}

export const undo = n => change('Undo', () => [{ do: 'undo', change: n }], 'Undone.');

// Another device, or later an agent, can change the workshop too.
export async function refresh(quiet) {
  try {
    const r = await fetch('/api/workshop?since=' + VERSION, { signal: AbortSignal.timeout(20000) });
    ST.served = r.headers?.get('X-Pinbin') || ST.served;
    if (r.status == 401) return hooks.toast('You are signed out. Load the page again.');
    if (r.status != 200) return;
    const now = await r.json();
    if (now.version < VERSION) return;
    take(now);
    if (!quiet) hooks.paint();
  } catch { /* The next try comes soon */ }
}

export const historyOf = async id => {
  try { const r = await fetch('/api/history?record=' + encodeURIComponent(id)); return r.ok ? await r.json() : null; } catch { return null; }
};
