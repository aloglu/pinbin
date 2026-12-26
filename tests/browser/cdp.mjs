// Shared Chromium DevTools Protocol helpers for the browser tests (no external packages).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const COVERAGE_DIR = process.env.PINBIN_COVERAGE_DIR || '';
let coverageSeq = 0;

export async function saveCoverage(cdp) {
  if (!COVERAGE_DIR) return;
  const { result } = await cdp.send('Profiler.takePreciseCoverage');
  const mine = (result || []).map((r) => ({ ...r, url: r.url.replace('http://localhost:', 'http://127.0.0.1:') })).filter((r) => r.url.startsWith('http://127.0.0.1'));
  fs.mkdirSync(COVERAGE_DIR, { recursive: true });
  fs.writeFileSync(path.join(COVERAGE_DIR, `browser-${process.pid}-${coverageSeq++}.json`), JSON.stringify({ base: 'http://127.0.0.1', result: mine }));
  return mine;
}

const CHROME_CANDIDATES = [
  process.env.CHROMIUM_BIN,
  'chromium',
  'chromium-browser',
  'google-chrome',
  'google-chrome-stable',
].filter(Boolean);

export const PROFILES = [
  {
    name: 'desktop',
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    touch: false,
  },
  {
    name: 'mobile-portrait',
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
    touch: true,
  },
  {
    name: 'mobile-landscape',
    width: 844,
    height: 390,
    deviceScaleFactor: 2,
    mobile: true,
    touch: true,
  },
];

// A test run that somebody kills cannot stop its servers and browsers any more. So each one gets a guard: a small process that waits
// until the pipe from this process closes. Then it stops the program and deletes its folder. After a normal end, the guard goes first.
export function guard(proc, folder) {
  const g = spawn('sh', ['-c', 'read _; kill -9 "$1"; sleep 1; rm -rf "$2"', 'guard', String(proc.pid), folder], { stdio: ['pipe', 'ignore', 'ignore'], detached: true });
  g.unref(); g.stdin.unref(); g.stdin.on('error', () => {});
  const off = () => g.kill('SIGKILL');
  proc.once('exit', off); // Its number can belong to another program later
  return off;
}

function findChromeBinary() {
  for (const bin of CHROME_CANDIDATES) {
    const res = spawnSync('which', [bin], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim();
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error(`No Chromium/Chrome binary found. Set CHROMIUM_BIN or install chromium.`);
}

export async function launchBrowser(more = []) {
  const chromeBin = findChromeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinbin-cdp-'));
  const args = [
    '--headless=new',
    // Chrome 158 can reuse compiled scripts without block counters after navigation.
    ...(COVERAGE_DIR ? ['--js-flags=--no-compilation-cache'] : []),
    '--no-sandbox',
    ...(more.length ? [] : ['--disable-gpu']),
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions', // One that the computer adds to each new browser can open its own page in front, and a hidden page stops
    '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4', // A mouse, also on a computer where the hidden browser finds none. The phone profiles still get touch
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    ...more,
    'about:blank',
  ];
  const proc = spawn(chromeBin, args, { stdio: ['ignore', 'pipe', 'pipe'] }), unguard = guard(proc, userDataDir);

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
      reject(new Error(`Timed out waiting for Chromium DevTools URL. stderr:\n${stderr}`));
    }, 45000);

    const onData = (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chromium exited early (${code}). stderr:\n${stderr}`));
    });
  });

  const debugPort = new URL(wsUrl).port;
  const targetsRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!pageTarget) throw new Error('No Chromium page target available');

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      // A browser that never answers must not stop all tests without a word
      const late = setTimeout(() => { if (pending.delete(id) && ws.readyState == 1) reject(new Error(`The browser gave no answer to ${method} in 3 minutes`)); }, 180000);
      late.unref();
      pending.set(id, { resolve: (r) => { clearTimeout(late); resolve(r); }, reject: (e) => { clearTimeout(late); reject(e); } });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  };

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression: `(async () => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const txt =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        JSON.stringify(res.exceptionDetails);
      throw new Error(`Page evaluation error: ${txt}`);
    }
    return res.result?.value;
  };

  const waitFor = async (predicateJs, label, timeoutMs = 20000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      // A page that loads again at this moment cannot answer. That means: not yet
      const ok = await evaluate(`return Boolean(${predicateJs});`).catch((e) => {
        if (!/navigated or closed|context was destroyed|Cannot find context/.test(e.message)) throw e;
      });
      if (ok) return;
      await new Promise((r) => setTimeout(r, 60));
    }
    throw new Error(`Timed out waiting for: ${label}`);
  };

  const close = async () => {
    unguard();
    try {
      ws.close();
    } catch {}
    try {
      proc.kill('SIGTERM');
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  if (COVERAGE_DIR) {
    await send('Profiler.enable');
    await send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
  }

  return { send, on, evaluate, waitFor, close };
}

export async function applyProfile(cdp, profile) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: profile.width,
    height: profile.height,
    deviceScaleFactor: profile.deviceScaleFactor,
    mobile: profile.mobile,
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', {
    enabled: profile.touch,
    ...(profile.touch ? { maxTouchPoints: 5 } : {}),
  });
  await cdp.send('Emulation.setEmitTouchEventsForMouse', {
    enabled: profile.touch,
    configuration: profile.mobile ? 'mobile' : 'desktop',
  });
  // Emulate CSS media features for touch vs fine-pointer devices
  await cdp.send('Emulation.setEmulatedMedia', {
    features: profile.touch
      ? [
          { name: 'hover', value: 'none' },
          { name: 'pointer', value: 'coarse' },
        ]
      : [
          { name: 'hover', value: 'hover' },
          { name: 'pointer', value: 'fine' },
        ],
  });
}
