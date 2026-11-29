// Headless Chromium UI smoke and layout test for Pinbin across desktop,
// mobile portrait, and mobile landscape viewports. Zero external dependencies:
// uses Chromium DevTools Protocol (CDP) over Node's built-in WebSocket.
//
// Usage:
//   PINBIN_TEST_URL=http://127.0.0.1:8080 node tests/test_ui_browser.mjs

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Optional: PINBIN_COVERAGE_DIR=<dir> writes V8 coverage of the app's JavaScript (see tests/js_coverage.mjs).
const COVERAGE_DIR = process.env.PINBIN_COVERAGE_DIR || '';
let coverageSeq = 0;

async function saveCoverage(cdp) {
  if (!COVERAGE_DIR) return;
  const { result } = await cdp.send('Profiler.takePreciseCoverage');
  const mine = (result || []).filter((r) => r.url.startsWith(BASE_URL));
  fs.mkdirSync(COVERAGE_DIR, { recursive: true });
  fs.writeFileSync(path.join(COVERAGE_DIR, `browser-${process.pid}-${coverageSeq++}.json`), JSON.stringify({ base: BASE_URL, result: mine }));
}

const BASE_URL = (process.env.PINBIN_TEST_URL || 'http://127.0.0.1:8080').replace(/\/+$/, '');
const CHROME_CANDIDATES = [
  process.env.CHROMIUM_BIN,
  'chromium',
  'chromium-browser',
  'google-chrome',
  'google-chrome-stable',
].filter(Boolean);

const PROFILES = [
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

function findChromeBinary() {
  for (const bin of CHROME_CANDIDATES) {
    const res = spawnSync('which', [bin], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim();
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error(`No Chromium/Chrome binary found. Set CHROMIUM_BIN or install chromium.`);
}

async function launchBrowser() {
  const chromeBin = findChromeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinbin-cdp-'));
  const args = [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];
  const proc = spawn(chromeBin, args, { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chromium DevTools URL. stderr:\n${stderr}`));
    }, 15000);

    const onData = (chunk) => {
      const s = chunk.toString();
      stderr += s;
      const m = s.match(/DevTools listening on (ws:\/\/\S+)/);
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
      pending.set(id, { resolve, reject });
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

  const waitFor = async (predicateJs, label, timeoutMs = 8000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const ok = await evaluate(`return Boolean(${predicateJs});`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 60));
    }
    throw new Error(`Timed out waiting for: ${label}`);
  };

  const close = async () => {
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

async function applyProfile(cdp, profile) {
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

async function openRoute(cdp, routePath, readySelector) {
  await saveCoverage(cdp);
  await cdp.send('Page.navigate', { url: `${BASE_URL}${routePath}` });
  await cdp.waitFor(`document.querySelector(${JSON.stringify(readySelector)})`, `route ${routePath} (${readySelector})`);
  // Allow layout & font metrics to settle
  await new Promise((r) => setTimeout(r, 120));
}

async function assertNoHorizontalOverflow(cdp, contextLabel) {
  const m = await cdp.evaluate(`
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  `);
  assert.ok(
    m.scrollWidth <= m.innerWidth + 1,
    `[${contextLabel}] Horizontal overflow detected: scrollWidth=${m.scrollWidth} > innerWidth=${m.innerWidth}`
  );
}

async function assertTouchInputFontSizes(cdp, contextLabel) {
  const res = await cdp.evaluate(`
    const tokenPx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--input-fs-touch')) || 16;
    const minPx = Math.max(16, tokenPx);
    const bad = [];
    const fields = document.querySelectorAll(
      'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select, [contenteditable="true"]'
    );
    for (const el of fields) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const fs = parseFloat(cs.fontSize);
      if (fs < minPx) {
        bad.push({ tag: el.tagName, id: el.id, cls: el.className, fontSize: fs });
      }
    }
    return { minPx, checked: fields.length, bad };
  `);
  assert.equal(
    res.bad.length,
    0,
    `[${contextLabel}] Inputs smaller than ${res.minPx}px (causes mobile auto-zoom): ${JSON.stringify(res.bad)}`
  );
}

// Finds text that the layout squeezes into a very narrow box (one or two words on each line).
// Example of the fault: a note that took the style of a 16 px icon column.
async function assertNoSqueezedText(cdp, contextLabel, rootSelector = 'body') {
  const bad = await cdp.evaluate(`
    const root = document.querySelector(${JSON.stringify(rootSelector)});
    const out = [];
    if (!root) return out;
    for (const el of root.querySelectorAll('*')) {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (own.split(/\\s+/).length < 5) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      const lines = Math.round(r.height / lh);
      const wordsPerLine = own.split(/\\s+/).length / Math.max(1, lines);
      if (lines >= 4 && wordsPerLine < 1.6) out.push({ tag: el.tagName, cls: String(el.className), width: Math.round(r.width), text: own.slice(0, 60) });
    }
    return out;
  `);
  assert.equal(bad.length, 0, `[${contextLabel}] Text squeezed into a narrow box: ${JSON.stringify(bad)}`);
}

async function runProfileSuite(cdp, profile, errors) {
  await applyProfile(cdp, profile);

  // 1. Check viewport meta allows manual pinch-to-zoom
  await openRoute(cdp, '/inventory', '#invq');
  const viewport = await cdp.evaluate(`
    const m = document.querySelector('meta[name="viewport"]');
    return m ? m.getAttribute('content') || '' : '';
  `);
  assert.ok(!/user-scalable\s*=\s*no/i.test(viewport), `[${profile.name}] viewport disables pinch-zoom`);
  assert.ok(!/maximum-scale\s*=\s*1(\.0)?\b/i.test(viewport), `[${profile.name}] viewport caps maximum-scale=1`);

  // 2. Inventory + part details photo centering
  await assertNoHorizontalOverflow(cdp, `${profile.name}/inventory`);
  if (profile.touch) await assertTouchInputFontSizes(cdp, `${profile.name}/inventory`);
  await assertNoSqueezedText(cdp, `${profile.name}/inventory`);

  // Open first part row and verify photo fits inside its frame if present
  const openedPart = await cdp.evaluate(`
    const row = document.querySelector('main [data-sel^="part:"]');
    if (!row) return false;
    row.click();
    return true;
  `);
  assert.ok(openedPart, `[${profile.name}] Expected at least one part card on /inventory`);
  {
    await cdp.waitFor(`document.querySelector('#insp .hero, .insp.float .hero')`, `${profile.name} part inspector`);
    const photoCheck = await cdp.evaluate(`
      const img = document.querySelector('.insp .photo img');
      if (!img) return { hasImg: false };
      const box = img.parentElement.getBoundingClientRect();
      const ir = img.getBoundingClientRect();
      return {
        hasImg: true,
        objectFit: getComputedStyle(img).objectFit,
        withinBox:
          ir.left >= box.left - 1 &&
          ir.right <= box.right + 1 &&
          ir.top >= box.top - 1 &&
          ir.bottom <= box.bottom + 1,
      };
    `);
    if (photoCheck.hasImg) {
      assert.equal(photoCheck.objectFit, 'contain', `[${profile.name}] part photo should use object-fit: contain`);
      assert.ok(photoCheck.withinBox, `[${profile.name}] part photo overflows its container`);
    }
  }

  // 2b. Part panel of the fixture relay module: "Words to know" and the "not verified" note
  const relayOpened = await cdp.evaluate(`
    const card = [...document.querySelectorAll('main [data-sel^="part:"]')].find((c) => c.textContent.includes('Fixture relay module'));
    if (!card) return false;
    card.click();
    return true;
  `);
  assert.ok(relayOpened, `[${profile.name}] Fixture relay module card is missing (run tests/ui_fixture.py first)`);
  await cdp.waitFor(
    `[...document.querySelectorAll('.insp h3')].some((h) => h.textContent === 'Words to know') && document.querySelector('.insp .facts-src')`,
    `${profile.name} relay part panel`
  );
  const panel = await cdp.evaluate(`
    const sec = [...document.querySelectorAll('.insp .sec')].find((x) => x.querySelector('h3')?.textContent === 'Words to know');
    const note = document.querySelector('.insp .facts-src');
    const nr = note.getBoundingClientRect();
    const pr = note.parentElement.getBoundingClientRect();
    return {
      terms: [...sec.querySelectorAll('.chips .term, .chips')].map((x) => x.textContent).join(' '),
      gapText: sec.querySelector('p')?.textContent || '',
      noteText: note.textContent,
      noteFillsWidth: nr.width >= pr.width * 0.9,
    };
  `);
  for (const t of ['Relay', 'Flyback Diode', 'Voltage']) {
    assert.ok(panel.terms.includes(t), `[${profile.name}] Words to know should list "${t}", got "${panel.terms}"`);
  }
  assert.ok(
    panel.gapText.includes('Interface: CAN') && panel.gapText.includes('does not explain'),
    `[${profile.name}] Words to know should name the glossary gap "Interface: CAN", got "${panel.gapText}"`
  );
  assert.ok(panel.noteText.includes('not verified'), `[${profile.name}] Part without sources should show the "not verified" note`);
  assert.ok(panel.noteFillsWidth, `[${profile.name}] The "not verified" note must use the full width of its section`);
  await assertNoSqueezedText(cdp, `${profile.name}/part panel`, '.insp');

  // 3. Projects card grid
  await openRoute(cdp, '/projects', '.plist, .empty');
  await assertNoHorizontalOverflow(cdp, `${profile.name}/projects`);
  const projectHref = await cdp.evaluate(`
    const a = document.querySelector('.pcard a[href]');
    return a ? a.getAttribute('href') : null;
  `);
  assert.ok(projectHref, `[${profile.name}] Expected at least one seeded project card on /projects`);

  // 4. Project Code Lab (floating bars, zero jumps, alignment, mobile touch safety)
  const codePath = `${projectHref.replace(/\/+$/, '')}/code`;
  await openRoute(cdp, codePath, '#code-editor');
  // Wait for analysis to finish
  await cdp.waitFor(
    `document.querySelector('#code-status-pill') && !document.querySelector('#code-status-pill').textContent.includes('Checking pins')`,
    `${profile.name} code analysis`
  );
  await assertNoHorizontalOverflow(cdp, `${profile.name}/code`);
  if (profile.touch) await assertTouchInputFontSizes(cdp, `${profile.name}/code`);

  // Verify zero idle placeholder bars on initial load
  const initialState = await cdp.evaluate(`
    const mapRect = document.querySelector('#mapwrap')?.getBoundingClientRect();
    const edRect = document.querySelector('.code-editor-wrap')?.getBoundingClientRect();
    const selHtml = (document.querySelector('#code-selbar-slot')?.innerHTML || '').trim();
    const expHtml = (document.querySelector('#sim-explain-slot')?.innerHTML || '').trim();
    const hlCs = getComputedStyle(document.querySelector('#code-hl'));
    const taCs = getComputedStyle(document.querySelector('#code-editor'));
    const simGridCols = document.querySelector('.sim-grid')
      ? getComputedStyle(document.querySelector('.sim-grid')).gridTemplateColumns.split(' ').length
      : 0;
    return {
      mapRect: mapRect ? { top: mapRect.top, height: mapRect.height } : null,
      edRect: edRect ? { top: edRect.top, height: edRect.height } : null,
      selHtml,
      expHtml,
      hlFontSize: parseFloat(hlCs.fontSize),
      taFontSize: parseFloat(taCs.fontSize),
      hlLineHeight: parseFloat(hlCs.lineHeight),
      taLineHeight: parseFloat(taCs.lineHeight),
      simGridCols,
    };
  `);

  assert.equal(initialState.selHtml, '', `[${profile.name}] Selection bar must be empty when idle`);
  assert.equal(initialState.expHtml, '', `[${profile.name}] Learning bar must be empty when idle (no placeholder)`);
  assert.equal(
    initialState.hlFontSize,
    initialState.taFontSize,
    `[${profile.name}] Code highlight font-size (${initialState.hlFontSize}) must match textarea (${initialState.taFontSize})`
  );
  assert.equal(
    initialState.hlLineHeight,
    initialState.taLineHeight,
    `[${profile.name}] Code highlight line-height (${initialState.hlLineHeight}) must match textarea (${initialState.taLineHeight})`
  );

  if (profile.name === 'desktop' && initialState.mapRect && initialState.edRect) {
    assert.ok(
      Math.abs(initialState.mapRect.top - initialState.edRect.top) <= 2,
      `[desktop] Map top (${initialState.mapRect.top}) and Code top (${initialState.edRect.top}) should align`
    );
    assert.ok(
      Math.abs(initialState.mapRect.height - initialState.edRect.height) <= 2,
      `[desktop] Map height (${initialState.mapRect.height}) and Code height (${initialState.edRect.height}) should match`
    );
  }
  if (profile.name === 'mobile-portrait' && initialState.simGridCols > 0) {
    assert.equal(initialState.simGridCols, 2, `[mobile-portrait] Expected 2-column simulator grid, got ${initialState.simGridCols}`);
  }

  // Click a node on the Map and verify floating bar appears INSIDE map with ZERO layout shift
  const afterMapClick = await cdp.evaluate(`
    const node = document.querySelector('#map [data-sel^="node:"]');
    if (!node) return null;
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    const mapRect = document.querySelector('#mapwrap').getBoundingClientRect();
    const edRect = document.querySelector('.code-editor-wrap').getBoundingClientRect();
    const selBar = document.querySelector('#code-selbar-slot .code-selbar');
    const selRect = selBar ? selBar.getBoundingClientRect() : null;
    const inspOpen = document.querySelector('#insp')?.classList.contains('open') || false;
    const activeId = document.activeElement?.id || '';
    const hasLineChip = Boolean(document.querySelector('#code-selbar-slot [data-code-line]'));
    return {
      mapRect: { top: mapRect.top, bottom: mapRect.bottom, height: mapRect.height },
      edRect: { top: edRect.top, height: edRect.height },
      selInsideMap: Boolean(selRect && selRect.top >= mapRect.top && selRect.bottom <= mapRect.bottom + 1),
      inspOpen,
      activeId,
      hasLineChip,
    };
  `);

  if (afterMapClick) {
    assert.ok(afterMapClick.selInsideMap, `[${profile.name}] Selected-part bar must float inside the Map box`);
    assert.ok(
      Math.abs(afterMapClick.mapRect.height - initialState.mapRect.height) <= 1,
      `[${profile.name}] Map height jumped after selecting a part`
    );
    assert.ok(
      Math.abs(afterMapClick.edRect.top - initialState.edRect.top) <= 1 &&
        Math.abs(afterMapClick.edRect.height - initialState.edRect.height) <= 1,
      `[${profile.name}] Code editor jumped after selecting a part on the Map`
    );
    if (profile.width <= 980) {
      assert.equal(afterMapClick.inspOpen, false, `[${profile.name}] Bottom sheet must NOT cover the Code Map`);
    }
    if (profile.touch) {
      assert.notEqual(afterMapClick.activeId, 'code-editor', `[${profile.name}] Touch tap on Map must not focus code editor`);
    }

    // Click a line chip if available and verify floating learning bar + gutter highlight
    if (afterMapClick.hasLineChip) {
      const afterLineClick = await cdp.evaluate(`
        const chip = document.querySelector('#code-selbar-slot [data-code-line]');
        const expectedLine = Number(chip.dataset.codeLine);
        chip.click();
        const edRect = document.querySelector('.code-editor-wrap').getBoundingClientRect();
        const expEl = document.querySelector('#sim-explain-slot .code-explain');
        const expRect = expEl ? expEl.getBoundingClientRect() : null;
        const curGutter = document.querySelector('#code-gutter span.code-cur');
        return {
          expectedLine,
          curGutterText: curGutter ? Number(curGutter.textContent.trim()) : 0,
          expInsideEditor: Boolean(expRect && expRect.top >= edRect.top && expRect.bottom <= edRect.bottom + 1),
          edHeightDelta: Math.abs(edRect.height - ${initialState.edRect.height}),
          activeId: document.activeElement?.id || '',
        };
      `);
      assert.equal(
        afterLineClick.curGutterText,
        afterLineClick.expectedLine,
        `[${profile.name}] Line number gutter should highlight clicked line`
      );
      assert.ok(afterLineClick.expInsideEditor, `[${profile.name}] Learning bar must float inside the Code box`);
      assert.ok(afterLineClick.edHeightDelta <= 1, `[${profile.name}] Code box height jumped when learning bar opened`);
      if (profile.touch) {
        assert.notEqual(
          afterLineClick.activeId,
          'code-editor',
          `[${profile.name}] Touch tap on line chip must not force mobile keyboard open`
        );
      }

      // Close both floating bars with their X buttons
      const afterClose = await cdp.evaluate(`
        document.querySelector('[data-code-act="clear-explain"]')?.click();
        document.querySelector('[data-code-act="clear-sel"]')?.click();
        return {
          expHtml: (document.querySelector('#sim-explain-slot')?.innerHTML || '').trim(),
          selHtml: (document.querySelector('#code-selbar-slot')?.innerHTML || '').trim(),
          curGutter: Boolean(document.querySelector('#code-gutter span.code-cur')),
        };
      `);
      assert.equal(afterClose.expHtml, '', `[${profile.name}] Learning bar X button should close it`);
      assert.equal(afterClose.selHtml, '', `[${profile.name}] Map bar X button should clear selection`);
      assert.equal(afterClose.curGutter, false, `[${profile.name}] Closing learning bar should clear clicked line highlight`);
    }
  }

  // Test Simulator Step + Reset
  const afterStep = await cdp.evaluate(`
    document.querySelector('#sim-step-btn')?.click();
    const liveExplain = Boolean(document.querySelector('#sim-explain-slot .code-explain.live'));
    const simCur = Boolean(document.querySelector('#code-gutter span.sim-cur'));
    document.querySelector('#sim-reset-btn')?.click();
    const afterResetExplain = (document.querySelector('#sim-explain-slot')?.innerHTML || '').trim();
    return { liveExplain, simCur, afterResetExplain };
  `);
  assert.ok(afterStep.liveExplain, `[${profile.name}] Simulator Step should show live floating learning bar`);
  assert.ok(afterStep.simCur, `[${profile.name}] Simulator Step should highlight current line in gutter`);
  assert.equal(afterStep.afterResetExplain, '', `[${profile.name}] Simulator Reset should clear learning bar`);

  // 4b. Project tabs (5 tabs), Map Full map / One part switch, and Map Export menu
  const mapPath = `${projectHref.replace(/\/+$/, '')}/map`;
  await openRoute(cdp, mapPath, '#mapwrap');
  await assertNoHorizontalOverflow(cdp, `${profile.name}/map`);

  const tabAndSwitchCheck = await cdp.evaluate(`
    const tabs = [...document.querySelectorAll('.cattabs [data-view]')].map((b) => b.dataset.view);
    const byPartBtn = document.querySelector('[data-map-mode="one-part"]');
    const byPartLabel = byPartBtn ? byPartBtn.textContent.trim() : '';
    const hasSwitch = Boolean(document.querySelector('[data-map-mode="diagram"]') && byPartBtn);
    const gndBtn = document.querySelector('[data-gnd-toggle]');
    const gndCountBefore = document.querySelectorAll('#map .net.gnd').length;
    let gndToggleWorks = false;
    if (gndBtn) {
      gndBtn.click();
      const gndCountOff = document.querySelectorAll('#map .net.gnd').length;
      document.querySelector('[data-gnd-toggle]').click();
      const gndCountBack = document.querySelectorAll('#map .net.gnd').length;
      gndToggleWorks = gndCountBefore > 0 && gndCountOff === 0 && gndCountBack === gndCountBefore;
    }
    let onePartOk = false;
    let backToDiagramOk = false;
    if (hasSwitch) {
      document.querySelector('[data-map-mode="one-part"]').click();
      onePartOk = Boolean(document.querySelector('.fview')) && document.documentElement.scrollWidth <= window.innerWidth + 1;
      document.querySelector('[data-map-mode="diagram"]').click();
      backToDiagramOk = Boolean(document.querySelector('#mapwrap'));
    }
    return { tabs, byPartLabel, hasSwitch, gndCountBefore, gndToggleWorks, onePartOk, backToDiagramOk };
  `);
  assert.deepEqual(
    tabAndSwitchCheck.tabs,
    ['map', 'build', 'list', 'code', 'notes'],
    `[${profile.name}] Project tabs should be Map, Build, Parts, Code, Notes`
  );
  if (tabAndSwitchCheck.hasSwitch) {
    assert.equal(tabAndSwitchCheck.byPartLabel, 'By part', `[${profile.name}] Map switch should be labeled "By part"`);
    assert.ok(tabAndSwitchCheck.gndToggleWorks, `[${profile.name}] Show GND toggle should draw and hide GND nets on the Map`);
    assert.ok(tabAndSwitchCheck.onePartOk, `[${profile.name}] Switching Map to By part should render .fview without overflow`);
    assert.ok(tabAndSwitchCheck.backToDiagramOk, `[${profile.name}] Switching Map back to Full map should render #mapwrap`);
  }

  const exportCheck = await cdp.evaluate(`
    // Intercept blob URLs so exports don't trigger disk downloads while letting us inspect exact blobs
    const captured = [];
    const origCreate = URL.createObjectURL.bind(URL);
    const origClick = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob) => {
      captured.push(blob);
      return origCreate(blob);
    };
    HTMLAnchorElement.prototype.click = function () {
      if (this.hasAttribute('download')) return;
      return origClick.apply(this, arguments);
    };
    try {
      const mapExpBtn = document.querySelector('[data-menu="map-export"]');
      if (!mapExpBtn) return { hasMapExp: false };
      mapExpBtn.click();
      const mapMenu = mapExpBtn.closest('.mn').querySelector('.mnp');
      const mapMenuRect = mapMenu.getBoundingClientRect();
      const mapMenuInView =
        !mapMenu.hidden && mapMenuRect.left >= -1 && mapMenuRect.right <= window.innerWidth + 1;
      const mapHasPng = Boolean(mapMenu.querySelector('[data-map-export="png"]'));
      const mapHasPdf = Boolean(mapMenu.querySelector('[data-map-export="pdf"]'));
      const mapHasMd = Boolean(mapMenu.querySelector('[data-map-export="md"], [data-build-export="md"]'));
      const stepsChk = mapMenu.querySelector('input[data-map-export-steps]');
      if (stepsChk) stepsChk.click();
      const menuStayedOpen = !mapMenu.hidden;
      const stepsChecked = Boolean(stepsChk && stepsChk.checked);

      // Export combined Map + Build steps PDF (expect 2-page PDF)
      mapMenu.querySelector('[data-map-export="pdf"]').click();
      const deadlinePdf = Date.now() + 6000;
      while (Date.now() < deadlinePdf && !captured.some((b) => b.type === 'application/pdf')) {
        await new Promise((r) => setTimeout(r, 40));
      }
      const mapPdfBlob = captured.find((b) => b.type === 'application/pdf');
      const mapPdfText = mapPdfBlob ? await mapPdfBlob.text() : '';

      // Reset checkbox back to unchecked
      mapExpBtn.click();
      if (stepsChk && stepsChk.checked) stepsChk.click();
      mapExpBtn.click();

      return {
        hasMapExp: true,
        mapMenuInView,
        mapHasPng,
        mapHasPdf,
        mapHasMd,
        menuStayedOpen,
        stepsChecked,
        mapPdfTwoPages: mapPdfText.includes('/Count 2'),
      };
    } finally {
      URL.createObjectURL = origCreate;
      HTMLAnchorElement.prototype.click = origClick;
    }
  `);
  if (exportCheck.hasMapExp) {
    assert.ok(exportCheck.mapMenuInView, `[${profile.name}] Map Export menu must stay inside viewport`);
    assert.ok(exportCheck.mapHasPng && exportCheck.mapHasPdf, `[${profile.name}] Map Export menu should offer PNG and PDF`);
    assert.equal(exportCheck.mapHasMd, false, `[${profile.name}] Map Export menu must NOT offer Markdown`);
    assert.ok(exportCheck.menuStayedOpen && exportCheck.stepsChecked, `[${profile.name}] Toggling Include build steps should stay open`);
    assert.ok(exportCheck.mapPdfTwoPages, `[${profile.name}] Map PDF with Include build steps should produce a 2-page PDF`);
  }

  // 4c. Dedicated 6-phase Build tab (sticky Map on desktop, toggleable Map on mobile, one phase at a time, exports)
  const buildPath = `${projectHref.replace(/\/+$/, '')}/build`;
  await openRoute(cdp, buildPath, '#build-workbench, .map-empty');
  await assertNoHorizontalOverflow(cdp, `${profile.name}/build`);

  const buildCheck = await cdp.evaluate(`
    const captured = [];
    const origCreate = URL.createObjectURL.bind(URL);
    const origClick = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob) => {
      captured.push(blob);
      return origCreate(blob);
    };
    HTMLAnchorElement.prototype.click = function () {
      if (this.hasAttribute('download')) return;
      return origClick.apply(this, arguments);
    };
    try {
      const root = document.querySelector('#build-workbench');
      if (!root) return { hasBuild: false };

      const hasAside = Boolean(document.querySelector('#insp'));
      const pillCount = document.querySelectorAll('.bpill').length;
      const startPhaseText = document.querySelector('.bstage .bphase-badge')?.textContent || '';

      // Check desktop sticky split vs mobile map toggle
      const mapPane = document.querySelector('#build-map-pane');
      const mapVisibleInitially = getComputedStyle(mapPane).display !== 'none';
      const mapTogBtn = document.querySelector('[data-build-map-toggle]');
      const mapTogVisible = mapTogBtn ? getComputedStyle(mapTogBtn.parentElement).display !== 'none' : false;
      let mobileMapExpanded = false;
      if (mapTogVisible) {
        mapTogBtn.click();
        mobileMapExpanded = getComputedStyle(mapPane).display !== 'none' && mapPane.getBoundingClientRect().height > 150;
      }

      // Jumping ahead to Phase 2 BEFORE completing Phase 1 must show the incomplete-phase danger warning!
      document.querySelector('[data-build-phase$="|ground"]')?.click();
      const phase2GuardBeforePrep = Boolean(document.querySelector('.bstop-guard.danger'));

      // Return to Phase 1 and complete Prep -> advance to Phase 2 (Ground)
      document.querySelector('[data-build-phase$="|prep"]')?.click();
      document.querySelector('[data-build-advance]')?.click();
      const phase2Text = document.querySelector('.bstage .bphase-badge')?.textContent || '';
      const phase2UnifiedWireUi = Boolean(document.querySelector('.bstage .bstep'));
      const phase2GuardAfterPrep = Boolean(document.querySelector('.bstop-guard'));

      // Verify GND toggle inside Build Phase 2 actually toggles GND lines OFF and back ON
      const buildGndBefore = document.querySelectorAll('#map .net.gnd').length;
      document.querySelector('#build-map-pane [data-gnd-toggle]')?.click();
      const buildGndOff = document.querySelectorAll('#map .net.gnd').length;
      document.querySelector('#build-map-pane [data-gnd-toggle]')?.click();
      const buildGndBack = document.querySelectorAll('#map .net.gnd').length;
      const buildGndToggleWorks = buildGndBefore > 0 && buildGndOff === 0 && buildGndBack === buildGndBefore;

      // Verify Prev/Next buttons do NOT loop (Prev disabled on Wire 1, Next disabled on last wire)
      const prevDisabledOnFirst = Boolean(document.querySelector('[data-build-step$="|-1"]')?.disabled);
      for (let i = 0; i < 20; i++) {
        const nextBtn = document.querySelector('[data-build-step$="|1"]');
        if (!nextBtn || nextBtn.disabled) break;
        nextBtn.click();
      }
      const nextDisabledOnLast = Boolean(document.querySelector('[data-build-step$="|1"]')?.disabled);

      // Jump to Phase 3 (Signals) while Phase 2 Ground is unfinished -> must show caution guard!
      document.querySelector('[data-build-phase$="|signals"]')?.click();
      const phase3Text = document.querySelector('.bstage .bphase-badge')?.textContent || '';
      const phase3CautionGuard = Boolean(document.querySelector('.bstop-guard.caution'));

      // Test Show board pinout toggle (if MCU is a known built-in board)
      const pinoutBtn = document.querySelector('[data-build-pinout-toggle]');
      let pinoutToggleOk = true;
      if (pinoutBtn) {
        const beforeOpen = Boolean(document.querySelector('.mini-pinout-svg'));
        pinoutBtn.click();
        const afterOpen = Boolean(document.querySelector('.mini-pinout-svg'));
        document.querySelector('[data-build-pinout-toggle]')?.click();
        const afterClose = Boolean(document.querySelector('.mini-pinout-svg'));
        pinoutToggleOk = !beforeOpen && afterOpen && !afterClose;
      }

      // Mark first signal wire as wired
      const markBtn = document.querySelector('[data-build-mark]');
      const markBtnText = markBtn ? markBtn.textContent.trim() : '';
      const markNetId = markBtn ? markBtn.dataset.buildMark.split('|')[1] : '';
      if (markBtn) markBtn.click();
      const wiredInSvg = markNetId
        ? Boolean(document.querySelector(\`#map [data-sel="net:\${CSS.escape(markNetId)}"].wired\`))
        : false;
      const titleAfter = document.querySelector('.bhead-prog b')?.textContent || '';

      // Check Phase 5 (Checks) & Phase 6 (Power safety stop banner when earlier phases incomplete)
      document.querySelector('[data-build-phase$="|checks"]')?.click();
      const phase5HasReminders = document.querySelectorAll('.brem-list .bwarn').length > 0;
      document.querySelector('[data-build-phase$="|power"]')?.click();
      const phase6HasGuard = Boolean(document.querySelector('.bstop-guard.danger'));

      const scrollOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;

      // Test Build Export menu (PNG, PDF, Markdown)
      const bExpBtn = document.querySelector('[data-menu="build-export"]');
      bExpBtn.click();
      const bMenu = bExpBtn.closest('.mn').querySelector('.mnp');
      const bRect = bMenu.getBoundingClientRect();
      const bMenuInView = !bMenu.hidden && bRect.left >= -1 && bRect.right <= window.innerWidth + 1;
      const bHasAll =
        Boolean(bMenu.querySelector('[data-build-export="png"]')) &&
        Boolean(bMenu.querySelector('[data-build-export="pdf"]')) &&
        Boolean(bMenu.querySelector('[data-build-export="md"]'));
      bMenu.querySelector('[data-build-export="md"]').click();
      await new Promise((r) => setTimeout(r, 60));
      const mdBlob = captured.find((b) => b.type.startsWith('text/markdown'));
      const mdText = mdBlob ? await mdBlob.text() : '';

      // Reset progress so test state stays clean
      document.querySelector('[data-build-reset]')?.click();

      return {
        hasBuild: true,
        hasAside,
        pillCount,
        startPhaseText,
        mapVisibleInitially,
        mapTogVisible,
        mobileMapExpanded,
        phase2GuardBeforePrep,
        phase2Text,
        phase2UnifiedWireUi,
        phase2GuardAfterPrep,
        buildGndToggleWorks,
        prevDisabledOnFirst,
        nextDisabledOnLast,
        phase3Text,
        phase3CautionGuard,
        pinoutToggleOk,
        markBtnText,
        wiredInSvg,
        titleAfter,
        phase5HasReminders,
        phase6HasGuard,
        scrollOverflow,
        bMenuInView,
        bHasAll,
        mdOk:
          mdText.includes('## 1. Before You Start (Power OFF)') &&
          mdText.includes('## 2. Ground (GND) Connections') &&
          mdText.includes('## 6. Connect Power / Battery LAST') &&
          mdText.includes('[x]'),
      };
    } finally {
      URL.createObjectURL = origCreate;
      HTMLAnchorElement.prototype.click = origClick;
    }
  `);
  if (buildCheck.hasBuild) {
    assert.equal(buildCheck.hasAside, false, `[${profile.name}] Build tab must be full-width without #insp sidebar`);
    assert.equal(buildCheck.pillCount, 6, `[${profile.name}] Build stepper must show all 6 phases`);
    assert.ok(buildCheck.startPhaseText.includes('Phase 1'), `[${profile.name}] Build tab should start at Phase 1 (Prep), got "${buildCheck.startPhaseText}"`);
    if (profile.width > 1080) {
      assert.ok(buildCheck.mapVisibleInitially, `[${profile.name}] Desktop Build tab must show sticky Map by default`);
      assert.equal(buildCheck.mapTogVisible, false, `[${profile.name}] Desktop Build tab must hide mobile Map toggle`);
    } else {
      assert.equal(buildCheck.mapVisibleInitially, false, `[${profile.name}] Mobile Build tab should collapse Map by default`);
      assert.ok(buildCheck.mapTogVisible && buildCheck.mobileMapExpanded, `[${profile.name}] Mobile Map toggle should expand Map cleanly`);
    }
    assert.ok(buildCheck.phase2GuardBeforePrep, `[${profile.name}] Phase 2 must show danger guard when Phase 1 is incomplete`);
    assert.ok(buildCheck.phase2Text.includes('Phase 2') && buildCheck.phase2UnifiedWireUi, `[${profile.name}] Phase 2 must use unified .bstep wire UI`);
    assert.equal(buildCheck.phase2GuardAfterPrep, false, `[${profile.name}] Phase 2 guard must clear once Phase 1 is complete`);
    assert.ok(buildCheck.buildGndToggleWorks, `[${profile.name}] GND toggle in Build Phase 2 must turn GND lines off and back on`);
    assert.ok(buildCheck.prevDisabledOnFirst && buildCheck.nextDisabledOnLast, `[${profile.name}] Prev/Next wire buttons must stop at ends instead of looping`);
    assert.ok(buildCheck.phase3Text.includes('Phase 3') && buildCheck.phase3CautionGuard, `[${profile.name}] Phase 3 must show caution guard when Phase 2 Ground is unfinished`);
    assert.ok(buildCheck.pinoutToggleOk, `[${profile.name}] Show board pinout toggle should start collapsed and expand cleanly`);
    assert.ok(/Done — next wire|Wire connected/i.test(buildCheck.markBtnText), `[${profile.name}] Wire button should use clear action label, got "${buildCheck.markBtnText}"`);
    assert.ok(buildCheck.wiredInSvg, `[${profile.name}] Marking a wire wired should add .wired class on SVG net`);
    assert.ok(/^1\//.test(buildCheck.titleAfter), `[${profile.name}] Build progress should show 1/N wired, got "${buildCheck.titleAfter}"`);
    assert.ok(buildCheck.phase5HasReminders, `[${profile.name}] Phase 5 must show safety checks and reminders`);
    assert.ok(buildCheck.phase6HasGuard, `[${profile.name}] Phase 6 must show danger guard when earlier phases are incomplete`);
    assert.equal(buildCheck.scrollOverflow, false, `[${profile.name}] Build workbench caused horizontal overflow`);
    assert.ok(buildCheck.bMenuInView, `[${profile.name}] Build Export menu must stay inside viewport`);
    assert.ok(buildCheck.bHasAll, `[${profile.name}] Build Export menu should offer PNG, PDF, and Markdown`);
    assert.ok(buildCheck.mdOk, `[${profile.name}] Build Markdown export should include all 6 safe phases and [x] item`);
  }

  // 5. Check remaining core screens for zero overflow and touch input font sizes
  for (const [routePath, sel] of [
    ['/shopping', '.pagehead'],
    ['/bench', '.pagehead'],
    ['/glossary', '#gq'],
    ['/settings', '.setgrid, .pagehead'],
  ]) {
    await openRoute(cdp, routePath, sel);
    await assertNoHorizontalOverflow(cdp, `${profile.name}${routePath}`);
    if (profile.touch) await assertTouchInputFontSizes(cdp, `${profile.name}${routePath}`);
  }

  assert.equal(errors.length, 0, `[${profile.name}] Console/page/network errors:\n${errors.join('\n')}`);
}

async function main() {
  // Confirm server is reachable first
  const health = await fetch(`${BASE_URL}/healthz`);
  assert.equal(health.status, 200, `Pinbin server at ${BASE_URL} is not healthy`);

  const cdp = await launchBrowser();
  const errors = [];
  cdp.on('Runtime.exceptionThrown', (p) => {
    errors.push(`Uncaught exception: ${p.exceptionDetails?.exception?.description || p.exceptionDetails?.text}`);
  });
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      errors.push(`Console error: ${(p.args || []).map((a) => a.value ?? a.description).join(' ')}`);
    }
  });
  cdp.on('Network.responseReceived', (p) => {
    if (p.response.status >= 400 && !p.response.url.includes('favicon')) {
      errors.push(`HTTP ${p.response.status} on ${p.response.url}`);
    }
  });

  try {
    for (const profile of PROFILES) {
      errors.length = 0;
      await runProfileSuite(cdp, profile, errors);
      console.log(`✓ UI browser checks passed for ${profile.name} (${profile.width}×${profile.height})`);
    }
  } finally {
    await saveCoverage(cdp).catch(() => {});
    await cdp.close();
  }
}

main().catch((err) => {
  console.error('✗ UI browser test failed:', err.message || err);
  process.exit(1);
});
