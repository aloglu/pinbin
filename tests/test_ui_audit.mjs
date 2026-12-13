// UI/UX audit: open every Pinbin screen (and some panels) at desktop and phone sizes, in light and dark
// themes, and run the generic checks of tests/ui_audit.mjs on each. Also collects JavaScript errors,
// console errors and failed requests. Needs the fixed test data of tests/ui_fixture.py.
//
// Usage: PINBIN_TEST_URL=http://127.0.0.1:8091 node tests/test_ui_audit.mjs [--report=<file.json>]
//
// A finding that is accepted on purpose goes into tests/ui_audit_known.json with a reason.
import { withBuildSample } from './build_sample.mjs';
import { traceModelWire, selectBuildWire, selectModelWire, sharedBuild, sharedButton } from './wire_models.mjs';
import { openPowerPanel } from './power_panel.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_URL, PROFILES, launchBrowser, applyProfile, saveCoverage } from './cdp.mjs';
import { auditPage, FREEZE_SOURCE } from './ui_audit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KNOWN_FILE = path.join(HERE, 'ui_audit_known.json');
const reportArg = process.argv.find((a) => a.startsWith('--report='));
const THEMES = ['light', 'dark'];

const known = fs.existsSync(KNOWN_FILE) ? JSON.parse(fs.readFileSync(KNOWN_FILE, 'utf8')) : [];
const isKnown = (f) =>
  known.some((k) => k.check === f.check && (!k.screen || f.screen.startsWith(k.screen)) && (!k.where || f.where.includes(k.where)));

async function main() {
  const boot = await (await fetch(`${BASE_URL}/api/bootstrap`)).json();
  const proj = boot.projects.find((p) => p.name === 'Fixture project');
  const board = boot.parts.find((p) => p.name === 'Fixture board');
  const relay = boot.parts.find((p) => p.name === 'Fixture relay module');
  const shop = boot.shopping.find((s) => s.name === 'Fixture resistor pack');
  if (!proj || !board || !relay || !shop) throw new Error('Fixture data missing: run tests/ui_fixture.py first');
  const P = `/projects/${proj.slug || proj.id}`;

  const sample = boot.parts.find(p => p.name === 'Fixture tactile button');
  const modelProject = boot.projects.find(p => p.name === 'Model samples');
  const showTest = selector => `document.querySelector('${selector}').click();
    const test=document.querySelector('.insp .sample-tests details');
    test.open=true;
    test.scrollIntoView({block:'start'});`;
  const showModel = selector => `document.querySelector('${selector}').click();
    document.querySelector('.insp [data-part-model]').click();`;

  // [screen name, path, optional action after load]
  const screens = [
    ['inventory', '/inventory'],
    // Keep the saved view unchanged for the next screen and profile.
    ['inventory list', '/inventory', `
      const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
      const { state } = await import(new URL('state.js', script.src));
      const { render } = await import(script.src);
      state.inv.view = 'list';
      render();`],
    ['inventory illustration', '/inventory', `document.querySelector('main [data-sel="part:${sample.id}"]').click()`],
    ['inventory test history', '/inventory', showTest(`main [data-sel="part:${sample.id}"]`)],
    ['project test history', `/projects/${modelProject.slug}/list`, showTest('.lrow[data-sel="node:BTN1"]')],
    ['inventory model', '/inventory', showModel(`main [data-sel="part:${sample.id}"]`)],
    ['project model', `/projects/${modelProject.slug}/list`, showModel('.lrow[data-sel="node:BTN1"]')],
    ['part panel', '/inventory', `document.querySelector('main [data-sel="part:${relay.id}"]')?.click()`],
    ['board panel', '/inventory', `document.querySelector('main [data-sel="part:${board.id}"]')?.click()`],
    ['new part', '/parts/new'],
    ['edit part', `/parts/${board.id}/edit`],
    ['projects', '/projects'],
    ['new project', '/projects/new'],
    ['project', P],
    ['project sample', `/projects/${modelProject.slug}`],
    ['project trace', P, traceModelWire],
    ['project part', P, `document.querySelector('.desk-parts button').click()`],
    ['project wire', P, `document.querySelector('.trace-output [data-sel]').click()`],
    ['project power estimates', `${P}/map`, openPowerPanel],
    ['wire pin locations', `${P}/map`, selectModelWire],
    ['wire pin detail', `${P}/map`, selectModelWire + `document.querySelector('[data-wire-pin="D8"]').click();`],
    ['project map', `${P}/map`],
    ['project breadboard', `${P}/breadboard`],
    ['shared ground holes', `${P}/build`, sharedBuild],
    ['shared ground button', `${P}/build`, sharedButton],
    ['build jumper', `${P}/build`, selectBuildWire],
    ['build jumper meter', `${P}/build`, selectBuildWire + `document.querySelector('build-jumper details').open=true;`],
    ['project build', `${P}/build`],
    ['project build: checks', `${P}/build`, `document.querySelector('.bpill[data-build-phase$="|checks"]')?.click()`],
    ['project build: power', `${P}/build`, `document.querySelector('.bpill[data-build-phase$="|power"]')?.click()`],
    ['project parts', `${P}/list`],
    ['project code', `${P}/code`],
    ['project summary', `/projects/${modelProject.slug}/notes`],
    ['edit summary', `/projects/${modelProject.slug}/edit`, `document.querySelector('#e-summary').scrollIntoView();`],
    ['project history', `/projects/${modelProject.slug}/notes`, `document.querySelector('.project-history').scrollIntoView();`],
    ['project notes', `${P}/notes`],
    ['edit project', `${P}/edit`],
    ['shopping', '/shopping'],
    ['new shopping item', '/shopping/new'],
    ['edit shopping item', `/shopping/${shop.id}/edit`],
    ['start here', '/start'],
    ['glossary', '/glossary'],
    ['glossary term', '/glossary', `document.querySelector('.gl-idx button, .gl-idx a')?.click()`],
    ['settings', '/settings'],
    ['bench', '/bench'],
    ...['xiao', 'gc9a01', 'sx27', 'half'].map(id => [
      'component ' + id, '/bench', `document.querySelector('[data-tool="models"]').click(); document.querySelector('component-library [data-cmd="${id}"]').click()`,
    ]),
  ];

  const cdp = await launchBrowser();
  const pageErrors = [];
  cdp.on('Runtime.exceptionThrown', (p) => pageErrors.push(`JavaScript error: ${p.exceptionDetails?.exception?.description || p.exceptionDetails?.text}`));
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') pageErrors.push(`Console error: ${(p.args || []).map((a) => a.value ?? a.description).join(' ')}`);
  });
  cdp.on('Network.responseReceived', (p) => {
    if (p.response.status >= 400 && !p.response.url.includes('favicon')) pageErrors.push(`HTTP ${p.response.status} on ${p.response.url}`);
  });

  const findings = [];
  const record = (profile, theme, screen, list) => {
    for (const f of list) findings.push({ ...f, profile: profile.name, theme, screen });
  };
  const settle = () => new Promise((r) => setTimeout(r, 250));
  const load = async (route) => {
    await saveCoverage(cdp);
    await cdp.send('Page.navigate', { url: `${BASE_URL}${route}` });
    await cdp.waitFor(`document.readyState === 'complete' && document.querySelector('main') && document.querySelector('main').children.length`, `screen ${route}`, 10000);
    await settle();
  };
  const setTheme = async (theme) => {
    await cdp.send('Runtime.evaluate', { expression: FREEZE_SOURCE });
    await cdp.evaluate(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)}); return true;`);
    await settle();
  };

  try {
    for (const profile of PROFILES) {
      await applyProfile(cdp, profile);
      for (const theme of THEMES) {
        for (const [screen, route, action] of screens) {
          pageErrors.length = 0;
          await load(route);
          await setTheme(theme);
          if (action) {
            await cdp.evaluate(`${action}; return true;`);
            await settle();
          }
          record(profile, theme, screen, await auditPage(cdp));
          // Again at the bottom of the page: the last controls must not stay under a fixed bar.
          if (await cdp.evaluate(`const m = document.documentElement.scrollHeight - innerHeight; if (m > 2) { scrollTo(0, m); return true; } return false;`)) {
            await settle();
            record(profile, theme, screen, (await auditPage(cdp)).filter((f) => f.check === 'covered'));
          }
          record(profile, theme, screen, pageErrors.map((e) => ({ check: 'error', where: route, detail: e })));
        }
        pageErrors.length = 0;
        await withBuildSample(cdp, async () => {
          await setTheme(theme);
          for (const [view, selector] of [
            ['pins', null], ['wire test', '#alternate'], ['meter help', '#meter summary'],
            ['wire help', '#alternate'], ['fit', '#next'], ['complete', '#next'],
          ]) {
            if (selector) await cdp.evaluate(`document.querySelector('${selector}').click(); return true;`);
            if (view === 'wire help') await cdp.evaluate("document.querySelectorAll('#wire details').forEach(d=>d.open=true); return true;");
            record(profile, theme, 'Build sample: '+view, await auditPage(cdp));
          }
          record(profile, theme, 'Build sample', pageErrors.map(detail=>({check:'error',where:'sample',detail})));
        });
        // Each Bench tool, opened by its own button.
        await load('/bench');
        await setTheme(theme);
        const tools = await cdp.evaluate(`return [...document.querySelectorAll('[data-tool]')].map((b) => b.dataset.tool);`);
        for (const tool of tools) {
          pageErrors.length = 0;
          await cdp.evaluate(`document.querySelector('[data-tool="${tool}"]')?.click(); return true;`);
          await settle();
          record(profile, theme, `bench: ${tool}`, await auditPage(cdp));
          record(profile, theme, `bench: ${tool}`, pageErrors.map((e) => ({ check: 'error', where: '/bench', detail: e })));
        }
      }
    }
  } finally {
    await saveCoverage(cdp).catch(() => {});
    await cdp.close();
  }

  // Group the same finding across sizes and themes.
  const groups = new Map();
  for (const f of findings) {
    const key = `${f.check}|${f.screen}|${f.where}`;
    if (!groups.has(key)) groups.set(key, { check: f.check, screen: f.screen, where: f.where, detail: f.detail, seen: new Set() });
    groups.get(key).seen.add(`${f.profile}/${f.theme}`);
  }
  const all = [...groups.values()].map((g) => ({ ...g, seen: [...g.seen] }));
  const open = all.filter((g) => !isKnown(g));
  if (reportArg) fs.writeFileSync(reportArg.split('=')[1], JSON.stringify(all, null, 2));

  const byCheck = {};
  for (const g of open) byCheck[g.check] = (byCheck[g.check] || 0) + 1;
  console.log(`UI audit: ${screens.length} screens + build sample + bench tools x ${PROFILES.length} sizes x ${THEMES.length} themes`);
  console.log(`Findings: ${open.length} open, ${all.length - open.length} accepted in ui_audit_known.json`);
  for (const [c, n] of Object.entries(byCheck).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${c}`);
  const openKnown = known.filter((k) => k.status === 'open');
  if (openKnown.length) {
    console.log(`Known open issues (in ui_audit_known.json, not yet fixed): ${openKnown.length}`);
    for (const k of openKnown) console.log(`  * [${k.check}] ${k.reason}`);
  }
  for (const g of open.slice(0, 60)) console.log(`  - [${g.check}] ${g.screen}: ${g.where} — ${g.detail} (${g.seen.length === 6 ? 'all sizes and themes' : g.seen.join(', ')})`);
  if (open.length) {
    console.error(`✗ UI audit found ${open.length} problem(s)`);
    process.exit(1);
  }
  console.log('✓ UI audit passed');
}

main().catch((err) => {
  console.error('✗ UI audit failed:', err.message || err);
  process.exit(1);
});
