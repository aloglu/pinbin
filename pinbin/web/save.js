// Everything that changes a record goes through change(). Changes leave one after the other, so each one starts from the newest version.
const newRef = () => 'web-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const pause = ms => new Promise(done => setTimeout(done, ms));
let line = Promise.resolve(), served = null; // served: the version of Pinbin that answers now

async function post(body, tries = 3) {
  for (let n = 1; ; n++) { // The reference stays the same, so a change that already arrived does not count twice
    try {
      const r = await fetch('/api/changes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 });
      if (r.status < 500) return [r.status, await r.json()];
    } catch { /* No connection */ }
    if (n == tries) return [0, {}];
    await pause(400 * n);
  }
}

// message: what the person did. actions: a function that makes the actions from the newest records, or null if there is nothing left to do.
// done: what to say afterwards, or null to say nothing. The answer is the status: 200 means saved.
function change(message, actions, done) {
  const job = async () => {
    const list = actions();
    if (!list?.length) return 200;
    return send(JSON.stringify({ ref: newRef(), message, actions: list }), done);
  };
  return line = line.then(job, job);
}

async function send(body, done) {
  const [status, got] = await post(body);
  if (status == 200) {
    take(got.workshop);
    if (done) toast(done, got.again ? null : () => undo(got.change));
  } else if (status) {
    await refresh(true);
    toast(`Not saved. ${got.detail || 'Pinbin did not accept this.'}`);
  } else toast('Not saved. Pinbin does not answer.', () => { line = line.then(() => send(body, done)); }, 'Try again');
  paint();
  return status;
}

const undo = n => change('Undo', () => [{ do: 'undo', change: n }], 'Undone.');

// Another device, or later an agent, can change the workshop too.
async function refresh(quiet) {
  try {
    const r = await fetch('/api/workshop?since=' + VERSION);
    served = r.headers?.get('X-Pinbin') || served;
    if (r.status == 401) return toast('You are signed out. Load the page again.');
    if (r.status != 200) return;
    const now = await r.json();
    if (now.version < VERSION) return;
    take(now);
    if (!quiet) paint();
  } catch { /* The next try comes soon */ }
}

const historyOf = async id => {
  try { const r = await fetch('/api/history?record=' + encodeURIComponent(id)); return r.ok ? await r.json() : null; } catch { return null; }
};
