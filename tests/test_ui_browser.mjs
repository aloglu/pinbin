// Headless Chromium UI smoke and layout test for Pinbin across desktop,
// mobile portrait, and mobile landscape viewports. Zero external dependencies:
// uses Chromium DevTools Protocol (CDP) over Node's built-in WebSocket.
//
// Usage:
//   PINBIN_TEST_URL=http://127.0.0.1:8080 node tests/test_ui_browser.mjs

import { withBuildSample } from './build_sample.mjs';
import { traceModelWire, selectBuildWire, selectModelWire, sharedBuild, sharedButton } from './wire_models.mjs';
import { openPowerPanel } from './power_panel.mjs';
import assert from 'node:assert/strict';

import { BASE_URL, PROFILES, launchBrowser, applyProfile, openRoute, saveCoverage } from './cdp.mjs';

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
      const words = own.split(/\\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
      if (words < 5) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      const lines = Math.round(r.height / lh);
      const wordsPerLine = words / Math.max(1, lines);
      if (lines >= 4 && wordsPerLine < 1.6) out.push({ tag: el.tagName, cls: String(el.className), width: Math.round(r.width), text: own.slice(0, 60) });
    }
    return out;
  `);
  assert.equal(bad.length, 0, `[${contextLabel}] Text squeezed into a narrow box: ${JSON.stringify(bad)}`);
}

async function runProfileSuite(cdp, profile, errors) {
  await applyProfile(cdp, profile);

  await withBuildSample(cdp, async () => {
    const click = selector => cdp.evaluate(`document.querySelector('${selector}').click(); return true;`);
    const status = () => cdp.evaluate("return document.querySelector('#progress').textContent;");
    const ends = () => cdp.evaluate(`
      const width = document.querySelector('.jumper-stage').clientWidth;
      return [...document.querySelectorAll('.jumper-trace circle')].map(c=>Number(c.getAttribute('cx'))/width);`);
    const colour = () => cdp.evaluate("return document.querySelector('.jumper-choice select').value;");
    assert.equal(await colour(), 'Purple');
    assert.equal(await cdp.evaluate(`
      const choice = document.querySelector('.jumper-choice select');
      choice.value = 'Brown';
      choice.dispatchEvent(new Event('change'));
      return getComputedStyle(document.querySelector('.jumper-trace circle')).fill;
    `), 'rgb(131, 71, 40)');
    const [board,screen] = await ends();
    assert.ok(board < .25 && screen > .5 && screen < .75);
    await click('[data-jumper-view="1"]');
    await cdp.waitFor("Number(document.querySelector('.jumper-trace circle').getAttribute('cx')) > .33*document.querySelector('.jumper-stage').clientWidth", 'back view');
    assert.ok((await ends())[1] > .75);
    await click('[data-jumper-view="2"]');
    assert.ok(await cdp.evaluate("return document.querySelector('.jumper-stage').classList.contains('drag')"));
    await click('#alternate');
    assert.ok(await cdp.evaluate("return !document.querySelector('#meter').hidden && document.querySelector('#parts').hidden"));
    assert.equal(await cdp.evaluate("return getComputedStyle(document.querySelector('#meter path[stroke*=wire]')).stroke;"), 'rgb(131, 71, 40)');
    await click('#alternate');
    await click('#next');
    assert.equal(await status(),'Check the fit');
    await click('#next');
    await cdp.evaluate("document.body.dataset.old='yes'; return true;");
    await cdp.send('Page.reload');
    await cdp.waitFor("document.querySelector('body:not([data-old]) .jumper-trace path[d]')", 'saved sample');
    assert.equal(await status(),'Wire complete');
    assert.equal(await colour(), 'Brown');
    await click('#next');
    assert.equal(await status(),'Check the fit');
  });

  // 1. Check viewport meta allows manual pinch-to-zoom
  await openRoute(cdp, '/inventory', '#invq');
  const viewport = await cdp.evaluate(`
    const m = document.querySelector('meta[name="viewport"]');
    return m ? m.getAttribute('content') || '' : '';
  `);
  assert.ok(!/user-scalable\s*=\s*no/i.test(viewport), `[${profile.name}] viewport disables pinch-zoom`);
  assert.ok(!/maximum-scale\s*=\s*1(\.0)?\b/i.test(viewport), `[${profile.name}] viewport caps maximum-scale=1`);

  assert.ok(await cdp.evaluate(`
    const links = [...document.querySelectorAll('#nav a')];
    const logo = document.querySelector('.mark .brand-full');
    return logo.clientWidth >= 100 && links.length === 5 &&
      links.every(a => a.querySelector('svg') && a.getBoundingClientRect().right <= innerWidth) &&
      document.querySelector('#nav [aria-current]').dataset.nav === 'inventory' &&
      document.querySelector('.mark').getAttribute('href') === '/inventory';
  `), profile.name + ' header and navigation');

  assert.ok(await cdp.evaluate(`
    return document.querySelector('.stock-count').innerText.includes(String(document.querySelectorAll('.card').length)) &&
      document.querySelector('.card .part-kind').innerText.trim().length > 0;
  `), profile.name + ' inventory count and category');

  for (const key of ['sort', 'lens']) {
    assert.ok(await cdp.evaluate(`
      const button = document.querySelector('[data-menu="${key}"]');
      button.click();
      const bounds = button.nextElementSibling.getBoundingClientRect();
      button.click();
      return bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth;
    `), profile.name + ' inventory menu fits ' + key);
  }
  assert.ok(await cdp.evaluate(`
    const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
    const { state } = await import(new URL('state.js', script.src));
    const { render } = await import(script.src);
    state.inv.view = 'list';
    render();
    const fits = document.querySelectorAll('.inventory .prt').length === state.parts.length &&
      document.documentElement.scrollWidth <= innerWidth;
    state.inv.view = 'grid';
    render();
    return fits;
  `), profile.name + ' inventory list fits');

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
  // The board panel offers the source check (its facts have a source); the browser test never fetches real pages.
  const srcLine = await cdp.evaluate(`
    const card = [...document.querySelectorAll('main [data-sel^="part:"]')].find((c) => c.textContent.includes('Fixture board'));
    card.click();
    await new Promise((r) => setTimeout(r, 200));
    const box = document.querySelector('.insp .src-check');
    return box ? { text: box.textContent, button: Boolean(box.querySelector('[data-check-sources]')) } : null;
  `);
  assert.ok(await cdp.evaluate(`return document.querySelector('.insp').innerText.includes('Check the supply and signal voltages separately.');`),
    `[${profile.name}] inventory does not promise a direct connection`);
  assert.ok(srcLine && srcLine.text.includes('Pinbin has not checked the source pages yet.') && srcLine.button,
    `[${profile.name}] The part panel should offer the source check, got ${JSON.stringify(srcLine)}`);
  assert.ok(await cdp.evaluate(`return [...document.querySelectorAll('.insp p .sev')].some(el => parseFloat(getComputedStyle(el).fontSize) >= 12);`),
    `[${profile.name}] board warning icon is readable`);
  assert.ok(await cdp.evaluate(`
    const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
    const { state } = await import(new URL('state.js', script.src));
    const { renderPartInspector, renderShoppingInspector } = await import(new URL('inspectors.js', script.src));
    const url = 'https://example.test/guide';
    const sample = { id: 'temporary-source-test', name: 'Test module', category: 'Modules', quantity: 1,
      source_check: { read: true, facts: { ma: 'found', charge_ma: 'not_found' }, matches: { ma: [url] },
        review: { protected: 'quoted', charge_ma: 'mismatch' }, sources: [{ ok: true }, { ok: false }] },
      electrical_facts: { kind: 'module', hazards: [], sources: [url, 'https://example.test/unread'],
        battery_min_v: 2.75, battery_max_v: 4.2, usb_total_ma: 1000, battery_total_ma: 650, board_3v3_ma: 50,
        protected: true, ma: 80, charge_ma: 50, evidence: { protected: { source: url, quote: 'Battery protection for <model A>.', value: true } } } };
    state.parts.push(sample);
    state.shopping.push(sample);
    const panel = document.createElement('div');
    const show = shopping => {
      panel.innerHTML = (shopping ? renderShoppingInspector : renderPartInspector)(sample.id);
      return panel.querySelector('.src-check');
    };
    try {
      for (const shopping of [false, true]) {
        const box = show(shopping);
        if (!box.textContent.includes('Battery protection for <model A>.') || box.querySelector('model')
          || !box.textContent.includes('Keep power off') || !box.textContent.includes('No text match: charge current')
          || !box.textContent.includes('Text matches: current draw') || !box.textContent.includes('could not read: 1')
          || box.querySelector('a').href !== url || box.querySelector('button').dataset.shoppingSource !== String(shopping)) return false;
        if (!shopping && !panel.textContent.includes('text match only')) return false;
        if (!shopping && !['Discharge cutoff2.75 V', 'Full charge4.2 V', '3.3 V total on USB1000 mA',
          '3.3 V total on battery650 mA', 'Board draw at 3.3 V50 mA'].every(t => panel.textContent.includes(t))) return false;
      }
      sample.electrical_facts.unverified = ['ma', 'protected'];
      if (show(false).textContent.includes('Source text') || panel.textContent.includes('text match only')) return false;
      sample.source_check.stale = true;
      const stale = show(true);
      return stale.textContent.includes('out of date') && !stale.querySelector('a');
    } finally {
      state.parts.pop();
      state.shopping.pop();
    }
  `), `[${profile.name}] show source text separately from the claim in inventory and shopping`);
  await assertNoSqueezedText(cdp, `${profile.name}/part panel`, '.insp');

  // Use the real inventory and project inspectors. The dialog must leave the panel in place.
  const samples = await cdp.evaluate(`
    const boot = await (await fetch('/api/bootstrap')).json();
    return [boot.parts.find(p => p.name === 'Fixture tactile button').id,
      boot.projects.find(p => p.name === 'Model samples').slug];
  `);
  assert.equal(await cdp.evaluate("return !!document.querySelector('.insp [data-part-model]')"), false,
    'The fixture board is a different XIAO model');
  await openRoute(cdp, '/projects', '#projectQuery');
  assert.ok(await cdp.evaluate(`
    const input = document.getElementById('projectQuery');
    input.value = 'DESK dem';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return document.querySelectorAll('.pcard').length === 1 &&
      document.querySelector('.project-aliases').textContent === 'Desk demo';
  `), profile.name + ' find by alias');
  await openRoute(cdp, `/projects/${samples[1]}/edit`, '#e-summary');
  assert.ok(await cdp.evaluate(`
    const field = key => document.querySelector('[data-pf="'+key+'"]');
    const fill = (key, value) => {
      field(key).value = value;
      field(key).dispatchEvent(new Event('input',{bubbles:true}));
    };
    if (field('aliases').value !== 'Desk demo' || field('folder').value !== 'clock') return false;
    fill('revision','bad');
    if (field('revision').getAttribute('aria-invalid') !== 'true') return false;
    fill('revision','a'.repeat(40));
    fill('current_state','Tested on ${profile.name}');
    document.querySelector('[data-psave]').click();
    return true;
  `), profile.name + ' edit project summary');
  await cdp.waitFor("document.querySelector('.project-profile')", 'saved summary');
  assert.ok(await cdp.evaluate(`
    const summary = document.querySelector('.project-profile');
    return summary.querySelector('a').getBoundingClientRect().height >= 44 && summary.innerText.includes('Tested on ${profile.name}') &&
      summary.querySelector('a').href === 'https://github.com/example/demo/tree/' + 'a'.repeat(40) + '/clock' &&
      document.querySelector('.notes').innerText.includes('Original plan');
  `), profile.name + ' summary and original plan');
  await openRoute(cdp, `/projects/${samples[1]}/notes`, '.project-history details');
  assert.ok(await cdp.evaluate(`
    const [latest, first] = document.querySelectorAll('.project-history details');
    if (!latest.open || first.open || !latest.innerText.includes('purple jumper') ||
        !latest.innerText.includes('Possible cause') || !latest.innerText.includes('solid red')) return false;
    first.querySelector('summary').click();
    return first.open && first.innerText.includes('The light flashed.') &&
      !first.innerText.includes('Possible cause') && document.documentElement.scrollWidth <= innerWidth + 1;
  `), profile.name + ' project history preserves observations and distinguishes possible causes');
  for (const [path, selector, name] of [
    ['/inventory', `main [data-sel="part:${samples[0]}"]`, 'Fixture tactile button'],
    [`/projects/${samples[1]}/list`, '.lrow[data-sel="node:BTN1"]', 'BTN1 · Fixture tactile button'],
  ]) {
    await openRoute(cdp, path, selector);
    await cdp.evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); return true;`);
    await cdp.waitFor("document.querySelector('.insp [data-part-model]')", 'model button');
    if (path === '/inventory') {
      await cdp.waitFor("document.querySelector('.part-hero part-preview canvas')?.width > 0", 'part illustration');
      assert.ok(await cdp.evaluate(`
        const canvas = document.querySelector('.part-hero canvas');
        return canvas.getContext('2d').getImageData(canvas.width/2, canvas.height/2, 1, 1).data[3] > 0 &&
          !!document.querySelector('.card.sel part-preview');
      `), profile.name + ' sample in grid and inspector');
    }
    assert.ok(await cdp.evaluate(`
      const test = document.querySelector('.insp .sample-tests details');
      test.querySelector('summary').click();
      const tables = test.querySelectorAll('tbody');
      return test.open && tables[0].rows[3].cells[2].textContent==='2' &&
        tables[0].rows[1].cells[1].textContent==='Unknown' && tables[1].rows.length===6 &&
        tables[1].rows[2].innerText.includes('Released · No beep') &&
        tables[1].rows[2].innerText.includes('Pressed · Beep');
    `), profile.name + ' owner test and map pin in ' + path);
    const opened = await cdp.evaluate(`
      const trigger = document.querySelector('.insp [data-part-model]');
      trigger.focus();
      trigger.click();
      const dlg = document.querySelector('dialog.part-model[open]');
      dlg.querySelector('[data-cmd="press"]').click();
      return [dlg.querySelector('h2').textContent, dlg.querySelector('h3').textContent,
        dlg.querySelector('.cl-summary b').textContent, !!dlg.querySelector('nav')];
    `);
    assert.deepEqual(opened, [name, 'Push button', 'Contacts touch', false], profile.name);
    await assertNoHorizontalOverflow(cdp, profile.name + ' model dialog');
    if (path === '/inventory') {
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27});
    } else {
      await cdp.evaluate("document.querySelector('.part-model-head button').click(); return true;");
    }
    await cdp.waitFor("!document.querySelector('dialog.part-model')", 'model closed');
    assert.ok(await cdp.evaluate("return document.activeElement.matches('.insp [data-part-model]')"), 'focus returns to the part');
  }

  // 3. Projects card grid
  await openRoute(cdp, '/projects', '.plist, .empty');
  // This is a return visit. Check both the tab change and its coverage after navigation.
  assert.ok(await cdp.evaluate(`
    document.querySelector('[data-ptab="archived"]').click();
    const archived = document.querySelector('[data-ptab="archived"]').ariaPressed;
    document.querySelector('[data-ptab="active"]').click();
    return archived === 'true' && document.querySelector('[data-ptab="active"]').ariaPressed === 'true';
  `), `${profile.name} switch project lists`);
  const snapshot = await saveCoverage(cdp);
  if (snapshot) {
    const handler = snapshot.find(s => s.url.endsWith('/events/project-clicks.js'))
      ?.functions.find(f => f.functionName === 'handleProjectClicks');
    assert.ok(handler?.isBlockCoverage && handler.ranges.length > 1 && handler.ranges[0].count > 0,
      'Expected block coverage for project clicks after navigation');
  }
  await assertNoHorizontalOverflow(cdp, `${profile.name}/projects`);
  const projectHref = await cdp.evaluate(`
    const a = [...document.querySelectorAll('.pcard')].find(card => card.innerText.includes('Fixture project'))?.querySelector('a[href]');
    return a ? a.getAttribute('href') : null;
  `);
  assert.ok(projectHref, `[${profile.name}] Expected at least one seeded project card on /projects`);

  await openRoute(cdp, projectHref, 'project-trace select');
  assert.ok(await cdp.evaluate(`
    const picker = document.querySelector('.trace-toolbar select');
    const before = picker.value;
    document.querySelector('[data-cycle="1"]').click();
    const changed = before !== picker.value;
    document.querySelector('[data-cycle="-1"]').click();
    return changed && picker.value === before && document.querySelectorAll('.trace-end').length === 2 &&
      document.querySelectorAll('.desk-parts button').length === 4 && document.querySelector('.desk-parts').textContent.includes('To buy') && !!document.querySelector('.desk-start h2');
  `), profile.name + ' explore saved wires and parts');
  await assertNoHorizontalOverflow(cdp, profile.name + '/overview');
  assert.ok(await cdp.evaluate(`
    const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
    const {render} = await import(script.src);
    document.querySelector('[data-cycle="1"]').click();
    const picked = document.querySelector('.trace-toolbar select').value;
    render();
    await Promise.resolve();
    return document.querySelector('.trace-toolbar select').value === picked &&
      !!document.querySelector('.desk-checks button') &&
      !document.querySelector('.trace-output input[data-wire-check]');
  `), profile.name + ' keep the selected wire after a refresh without changing progress');
  await cdp.evaluate(traceModelWire + 'return true;');
  await cdp.waitFor("document.querySelector('.trace-output .jumper-stage canvas')", 'saved pair illustration');
  assert.ok(await cdp.evaluate(`
    const trace = document.querySelector('.trace-output');
    trace.querySelector('[data-jumper-view="2"]').click();
    return trace.querySelector('[data-jumper-view="2"]').getAttribute('aria-pressed') === 'true' &&
      trace.innerText.includes('D8') && trace.innerText.includes('SCL') && !!trace.querySelector('.jumper-choice');
  `), profile.name + ' overview shares the jumper view');
  await cdp.evaluate("document.querySelector('.desk-parts [data-sel=\"node:U1\"]').click();return true;");
  await cdp.waitFor("document.querySelector('.overview .insp.open [data-part-model]')", 'inspect part from overview');
  await cdp.evaluate("document.querySelector('.overview .insp .close').click();document.querySelector('.cattabs [data-view=map]').click();return true;");
  await cdp.waitFor("document.querySelector('.project-alert')", 'open checks by wiring');
  await cdp.evaluate("document.querySelector('.cattabs [data-view=desk]').click();return true;");
  await cdp.waitFor("document.querySelector('project-trace')", 'return to overview');
  await openRoute(cdp, projectHref.replace(/\/+$/, '') + '/map', '#map');
  await cdp.evaluate(selectModelWire + 'return true;');
  await cdp.waitFor("document.querySelectorAll('.wire-stop canvas').length === 2", 'wire previews');
  // Front view. D8 is sixth on the right. SCL is fifth from the left.
  for (const [label, x, y] of [['D8', 86, 79], ['SCL', 60, 93]]) {
    assert.ok(await cdp.evaluate(`
      const button = document.querySelector('[data-wire-pin="${label}"]');
      const canvas = button.querySelector('canvas');
      const scale = canvas.width / canvas.clientWidth;
      const pixels = canvas.getContext('2d').getImageData((${x}-5)*scale,(${y}-5)*scale,10*scale,10*scale).data;
      button.click();
      return pixels.some((v,i)=>i%4===0 && v>180 && pixels[i+1]<65 && pixels[i+2]<50);
    `), `${profile.name} ring at ${label}`);
    assert.ok(await cdp.evaluate(`
      const dialog = document.querySelector('dialog.part-model');
      dialog.querySelector('[data-cmd="back"]').click();
      return dialog.querySelector('.cl-keys').hidden &&
        dialog.querySelector('.cl-summary b').innerText.split(' ')[0] === '${label}';
    `), 'keep the selected pin when the part turns over');
    await cdp.evaluate("document.querySelector('.part-model-head button').click(); return true;");
    await cdp.waitFor("!document.querySelector('dialog.part-model')", 'wire detail closed');
  }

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

  // 4b. Project tabs (6 tabs), Map Full map / One part switch, and Map Export menu
  const mapPath = `${projectHref.replace(/\/+$/, '')}/map`;
  await openRoute(cdp, mapPath, '#mapwrap');
  assert.ok(await cdp.evaluate(`
    const marks = [...document.querySelectorAll('#map .mk')];
    return marks.length && marks.every(m => Number(m.dataset.hitSlop) === 12);
  `), `[${profile.name}] small warning marks accept nearby taps`);
  if (profile.touch) {
    // A tap 8 px below a small map part still selects it (data-hit-slop in views/projects.js, main.js).
    const tap = await cdp.evaluate(`
      // On a short screen the project title and checks can push the map below the fold.
      document.querySelector('#mapwrap').scrollIntoView({block:'center'});
      let node = null, x = 0, y = 0, hit = null;
      for (const n of document.querySelectorAll('#mapwrap svg g.node[data-hit-slop]')) {
        const r = n.getBoundingClientRect();
        for (const [px, py] of [[r.left + r.width / 2, r.bottom + 8], [r.left + r.width / 2, r.top - 8], [r.left - 8, r.top + r.height / 2], [r.right + 8, r.top + r.height / 2]]) {
          const h = document.elementFromPoint(px, py);
          if (h && h.closest('#mapwrap svg') && !h.closest('[data-sel]')) { node = n; x = px; y = py; hit = h; break; }
        }
        if (node) break;
      }
      if (!node) return { ok: false, why: 'no free spot 8 px from any map part' };
      hit.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
      await new Promise((r) => setTimeout(r, 150));
      return { ok: true, sel: node.classList.contains('sel') };
    `);
    assert.ok(tap.ok, `[${profile.name}] Map tap test could not run: ${tap.why}`);
    assert.ok(tap.sel, `[${profile.name}] A tap 8 px below a map part should select it`);
  }
  await assertNoHorizontalOverflow(cdp, `${profile.name}/map`);

  assert.ok(await cdp.evaluate(`
    ${openPowerPanel}
    const rows = budget.querySelectorAll('p');
    const ok = budget.open && rows[0].textContent.includes('U1 on USB power')
      && !rows[0].textContent.includes('Keep power off') && rows[1].textContent.includes('650.01 mA. Limit 650 mA. Keep power off.')
      && rows[2].textContent.includes('how long the battery will last') && budget.scrollWidth <= budget.clientWidth + 1;
    budget.remove();
    return ok;
  `), `[${profile.name}] show separate 3.3 V totals and warn on the lower limit`);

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
      onePartOk = Boolean(document.querySelector('.fview')) &&
        [...document.querySelectorAll('.fwarn')].every(el => el.getBoundingClientRect().height >= 24) && document.documentElement.scrollWidth <= window.innerWidth + 1;
      document.querySelector('[data-map-mode="diagram"]').click();
      backToDiagramOk = Boolean(document.querySelector('#mapwrap'));
    }
    return { tabs, byPartLabel, hasSwitch, gndCountBefore, gndToggleWorks, onePartOk, backToDiagramOk };
  `);
  assert.deepEqual(
    tabAndSwitchCheck.tabs,
    ['desk', 'map', 'build', 'list', 'code', 'notes'],
    `[${profile.name}] Project tabs should be Overview, Wiring, Build, Parts, Code, Notes`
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
  await openRoute(cdp, buildPath, '#build-workbench');
  assert.ok(await cdp.evaluate(sharedBuild + `
    const root = document.querySelector('build-jumper');
    const choices = root.querySelectorAll('.path-list button');
    const active = () => root.querySelector('.path-detail:not([hidden])');
    const setColour = name => {
      const field=active().querySelector('select');
      field.value=name;
      field.dispatchEvent(new Event('change'));
    };
    if (choices.length!==3 || !active().querySelector('[data-hole="1b"]')) return false;
    if ([...active().querySelectorAll('.bus-hole')].map(el=>el.textContent).join('')!=='abcde') return false;
    setColour('Yellow');
    choices[1].click();
    setColour('Brown');
    if (!active().querySelector('[data-hole="2b"]') || !active().querySelector('[data-hole="4b"]')) return false;
    choices[0].click();
    return active().querySelector('select').value==='Yellow' && choices[1].ariaLabel.includes('Brown');
  `), 'each jumper shows its own holes and colour');
  await assertNoHorizontalOverflow(cdp, profile.name+'/shared');
  await openRoute(cdp, buildPath, '#build-workbench');
  assert.ok(await cdp.evaluate(sharedButton + `
    const root=document.querySelector('build-jumper');
    const note=root.querySelector('.leg-note');
    if (!note || !note.innerText.includes('<sample>') || root.querySelector('[data-hole]')) return false;
    note.querySelector('button').click();
    return root.querySelectorAll('.path-list button').length===3 &&
      document.querySelector('dialog.part-model .part-model-hint').innerText.includes('four legs');
  `), 'show the sample and project note without guessing the button placement');
  await cdp.evaluate("document.querySelector('dialog.part-model').close();return true;");
  await openRoute(cdp, buildPath, '#build-workbench');
  await cdp.evaluate(selectBuildWire + 'return true;');
  await cdp.waitFor("document.querySelector('build-jumper .jumper-trace path[d]')", 'linked build models');
  assert.ok(await cdp.evaluate(`
    const root = document.querySelector('build-jumper');
    const select = root.querySelector('select');
    select.value = 'White';
    select.dispatchEvent(new Event('change'));
    root.querySelector('summary').click();
    root.querySelector('[data-jumper-view="1"]').click();
    return root.querySelector('details').open && root.querySelector('.pair').innerText.includes('Left · Row 6') &&
      root.querySelector('.pair').innerText.includes('SCL') &&
      getComputedStyle(root.querySelector('.jumper-trace circle')).fill === 'rgb(255, 255, 255)';
  `), 'white jumper and back pin labels');
  assert.ok(await cdp.evaluate(`
    const phase = key=>document.querySelector('[data-build-phase$="|'+key+'"]').click();
    const choice = ()=>document.querySelector('build-jumper select');
    phase('ground');
    const separate = choice().value !== 'White';
    phase('signals');
    return separate && choice().value === 'White';
  `), 'remember each wire colour independently');
  await assertNoHorizontalOverflow(cdp, `${profile.name}/jumper`);
  await openRoute(cdp, buildPath, '#build-workbench, .map-empty');
  await assertNoHorizontalOverflow(cdp, `${profile.name}/build`);

  assert.ok(await cdp.evaluate(`
    const phase = k => document.querySelector('.bpill[data-build-phase$="|' + k + '"]').click();
    phase('checks');
    const blocked = document.querySelector('.bstop-guard.danger') &&
      !document.querySelector('[data-build-advance], [data-build-flag$="|checksDone"]');
    phase('prep');
    return blocked;
  `), `[${profile.name}] do not confirm an inspection before prep and wiring`);
  // Supply fragment only. ADXL335 Rev B, page 5.
  // https://www.analog.com/media/en/technical-documentation/data-sheets/adxl335.pdf
  assert.ok(await cdp.evaluate(`
    const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
    const { getBuildState, renderProjectBuildView } = await import(new URL('views/project-build.js', script.src));
    const board = { ref: 'U', role: 'mcu', name: 'Test controller',
      source_check: { read: true, facts: { pins: 'found' } },
      electrical_facts: { kind: 'mcu', hazards: [], sources: ['https://example.test/board'], usb: 'top',
        pins: [{ label: '+5V', kind: 'pwr', side: 'L' }, { label: 'GND', kind: 'gnd', side: 'L' }] } };
    const sensor = { ref: 'A', name: 'ADXL335', electrical_facts: { kind: 'analog_sensor', hazards: [],
      vin: [1.8, 3.6], ma: 0.35, pins: [{ label: 'VS', kind: 'pwr' }, { label: 'COM', kind: 'gnd' }] } };
    const p = { id: 'rail-test', name: 'Supply check', items: [board, sensor], checks: [],
      nets: [{ id: 'g', kind: 'gnd', wired: true, conns: [['U', 'GND'], ['A', 'COM']] },
             { id: 's', kind: 'v5', wired: true, conns: [['U', '+5V'], ['A', 'VS']] }] };
    const b = getBuildState(p.id);
    Object.assign(b, { phase: 'checks', prepDone: true });
    const panel = document.createElement('div');
    panel.innerHTML = renderProjectBuildView(p, () => '');
    if (!panel.textContent.includes('ADXL335 needs 1.8–3.6 V. This rail gives 5 V.')
      || panel.querySelector('[data-build-advance]')) return false;
    b.phase = 'power';
    b.checksDone = true;
    panel.innerHTML = renderProjectBuildView(p, () => '');
    return !b.checksDone && panel.textContent.includes('Keep power off') && !panel.querySelector('.bupload');
  `), `[${profile.name}] a 5 V wire must block power even without a separate voltage field`);

  assert.ok(await cdp.evaluate(`
    const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
    const { getBuildState, renderProjectBuildView } = await import(new URL('views/project-build.js', script.src));
    const p = { id: 'key-test', name: 'Button test', checks: [],
      items: [{ ref: 'U', role: 'mcu', name: 'Board', electrical_facts: { kind: 'mcu' } },
              { ref: 'K', name: 'Key', electrical_facts: { kind: 'button' } }],
      nets: [{ id: 'key', kind: 'sig', conns: [['U', 'D4'], ['K', '1']] }] };
    const b = getBuildState(p.id);
    const panel = document.createElement('div');
    b.phase = 'prep';
    panel.innerHTML = renderProjectBuildView(p, () => '');
    if (!panel.textContent.includes('beeps only when you press the button')) return false;
    b.phase = 'signals';
    panel.innerHTML = renderProjectBuildView(p, () => '');
    return panel.textContent.includes('pair of legs you tested') && panel.textContent.includes('INPUT_PULLUP');
  `), `[${profile.name}] test the loose button before wiring and use the same pair for the signal`);

  // Render the last phase with and without a known USB connector. Keep the fixture local to this tab.
  assert.ok(await cdp.evaluate(`
    const script = document.querySelector('script[type="module"][src*="/js/main.js"]');
    const { getBuildState, renderProjectBuildView } = await import(new URL('views/project-build.js', script.src));
    const board = { ref: 'U', role: 'mcu', name: 'Test controller',
      source_check: { read: true, facts: { pins: 'found' } },
      electrical_facts: { kind: 'mcu', hazards: [], sources: ['https://example.test/board'],
        pins: [{ label: 'GND', kind: 'gnd', side: 'L' }] } };
    const part = { ref: 'L', name: 'Test light', electrical_facts: { kind: 'led', hazards: [],
      pins: [{ label: 'K', kind: 'gnd' }] } };
    const p = { id: 'phase-test', name: 'Phase test', items: [board, part], checks: [],
      nets: [{ id: 'g', kind: 'gnd', wired: true, conns: [['U', 'GND'], ['L', 'K']] }] };
    const b = getBuildState(p.id);
    Object.assign(b, { phase: 'power', prepDone: true });
    const draw = () => renderProjectBuildView(p, () => '');
    const blocked = draw();
    board.electrical_facts.usb = 'top';
    draw();
    b.checksDone = true;
    const allowed = draw();
    board.electrical_facts.ma = 10;
    board.source_check.facts.ma = 'found';
    board.electrical_facts.protected = true;
    board.electrical_facts.evidence = { protected: { value: true, quote: 'Test protection.' } };
    board.source_check.review = { protected: 'quoted' };
    b.phase = 'checks';
    const review = document.createElement('div');
    review.innerHTML = draw();
    if (!review.textContent.includes('Test protection.') || !review.textContent.includes('current draw 10 mA') || b.checksDone) throw Error(review.textContent);
    board.source_check.review.protected = 'missing';
    if (draw().includes('|checksDone"') || !draw().includes('Keep power off')) return false;
    delete board.electrical_facts.ma;
    delete board.source_check.facts.ma;
    delete board.electrical_facts.evidence;
    delete board.electrical_facts.protected;
    delete board.source_check.review;
    b.phase = 'power';
    board.electrical_facts.power = { BAT: [2, 4] };
    p.items.push({ ref: 'C', name: 'Test cell', electrical_facts: { kind: 'battery', hazards: [], vout: 3, battery_min_v: 2, battery_max_v: 4 } });
    p.nets.push({ id: 'supply', kind: 'bat', conns: [['C', '+'], ['U', 'BAT']] });
    draw();
    b.checksDone = true;
    const battery = document.createElement('div');
    battery.innerHTML = draw();
    return battery.querySelector('.bupload li')?.textContent.includes('disconnect the battery and all other power sources')
      && blocked.includes('Pinbin cannot identify the power connection') && !blocked.includes('bpower-usb')
      && allowed.includes('Connect USB only if the board accepts USB power') && allowed.includes('bpower-usb');
  `), `[${profile.name}] do not assume the board can use USB power`);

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
      // The fixture board has loose headers: Phase 1 also needs the soldering tick.
      document.querySelector('input[data-build-flag$="|solderDone"]')?.click();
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
  assert.ok(buildCheck.hasBuild, `[${profile.name}] The Build tab did not render (fixture project has wiring)`);
  {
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

  // Breadboard view: holes worked out by hand. Board rows 1-7 in columns c and g; LED legs in 9a and 10a.
  await openRoute(cdp, `${projectHref.replace(/\/+$/, '')}/breadboard`, '.bb-svg');
  const bb = await cdp.evaluate(`return [...document.querySelectorAll('.bb-list')].map((l) => [...l.children].map((li) => li.textContent));`);
  assert.ok(bb[0][0].includes('Fixture board: across the middle gap, rows 1 to 7, pins in columns c and g.'), `[${profile.name}] breadboard board placement: ${bb[0][0]}`);
  assert.ok(bb[0][0].includes('The USB connector points to row 1.'), `[${profile.name}] USB direction from board data`);
  assert.ok(bb[0][1].includes('Fixture LED: column a, A in hole 9a, K in hole 10a.'), `[${profile.name}] LED placement: ${bb[0][1]}`);
  assert.deepEqual(bb[1], [
    'Wire 1 (GND): from hole 2h to the top − rail.',
    'Wire 2 (GND): from hole 10b to the top − rail.',
    'Wire 3 (LED): from hole 2b to hole 9b.',
  ], `[${profile.name}] breadboard wire steps`);
  await assertNoHorizontalOverflow(cdp, `${profile.name}/breadboard`);
  assert.ok(await cdp.evaluate(`return document.body.innerText.includes('The pin list of Fixture board is not verified.');`),
    `[${profile.name}] a URL alone cannot confirm the board pins`);
  const bbText = await cdp.evaluate(`return document.querySelector('.bb-wrap > p.dim')?.textContent || '';`);
  assert.ok(bbText.startsWith('This project has no breadboard with a known size'), `[${profile.name}] default size note: ${bbText}`);

  // Mini breadboard (17 rows, no rails; Pololu 1491: "17 rows of tie points", 170 points) and a wire to a pin that the
  // clock module does not have. Holes worked out by hand: board rows 1-7; the clock (3 wire ends) at the left edge,
  // rows 9-13; the LED (1 wire end) at the right edge, rows 9-10; the 3-end ground gets a bus strip in row 14 left.
  {
    const mcp = async (name, args) => {
      const r = await (await fetch(`${BASE_URL}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })).json();
      return r.result.structuredContent || JSON.parse(r.result.content[0].text);
    };
    const boot = await (await fetch(`${BASE_URL}/api/bootstrap`)).json();
    const boardId = boot.parts.find((x) => x.name === 'Fixture board').id;
    const ledId = boot.parts.find((x) => x.name === 'Fixture LED').id;
    const mini = await mcp('create_part', { name: 'Fixture mini breadboard', category: 'Prototyping', quantity: 1, electrical_facts: { kind: 'breadboard', hazards: [], bb_rows: 17, bb_rails: 0 } });
    const clock = await mcp('create_part', { name: 'Fixture clock', category: 'Sensors', quantity: 1, electrical_facts: { kind: 'rtc', hazards: [], pins: ['VCC', 'GND', 'CLK', 'DAT', 'RST'].map((label) => ({ label, kind: label === 'GND' ? 'gnd' : label === 'VCC' ? 'pwr' : 'io' })) } });
    const proj = await mcp('create_project', { name: 'Fixture mini project' });
    await mcp('add_project_item', { project_id: proj.id, part_id: boardId, ref: 'U1', role: 'mcu' });
    await mcp('add_project_item', { project_id: proj.id, part_id: clock.id, ref: 'C1', role: 'periph' });
    await mcp('add_project_item', { project_id: proj.id, part_id: mini.id, quantity_needed: 3, ref: 'BB', role: 'material' });
    await mcp('add_project_item', { project_id: proj.id, part_id: ledId, ref: 'D1', role: 'periph' });
    await openRoute(cdp, '/projects', '.pcard');
    const card = await cdp.evaluate(`return [...document.querySelectorAll('.pcard')].find(x => x.innerText.includes('Fixture mini project'))?.innerText;`);
    assert.ok(card?.includes('3/4') && card.includes('Check the part count'), card);
    const wired = await mcp('set_project_wiring', { project_id: proj.id, nets: [
      { name: 'GND', kind: 'gnd', conns: [['U1', 'GND'], ['C1', 'GND'], ['D1', 'K']] },
      { name: '3V3', kind: 'v33', conns: [['U1', '3V3'], ['C1', 'VCC']] },
      { name: 'SDA', kind: 'sig', conns: [['U1', 'D4'], ['C1', 'SDA']] },
    ] });
    assert.ok(wired.verification_report.errors.some((e) => e.startsWith("Invalid pin 'SDA' on Fixture clock")), `[${profile.name}] server reports the missing pin`);
    try {
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/breadboard`, '.bb-svg');
      const view = await cdp.evaluate(`return {
        warn: [...document.querySelectorAll('.bb-wrap > .bb-warn')].map((x) => x.textContent),
        size: document.querySelector('.bb-wrap > p.dim')?.textContent || '',
        bus: [...document.querySelectorAll('.bb-wrap > p.dim')].map((x) => x.textContent).join(' | '),
        rails: document.querySelectorAll('.bb-svg .bb-rail').length,
        busRects: document.querySelectorAll('.bb-svg .bb-bus').length,
        steps: [...(document.querySelectorAll('.bb-list')[1]?.children || [])].map((li) => li.textContent),
        placed: [...(document.querySelectorAll('.bb-list')[0]?.children || [])].map((li) => li.textContent),
        panel: document.body.innerText.includes('Fixture clock has no pin SDA.'),
      };`);
      assert.ok(view.panel, `[${profile.name}] the built-in checks show the missing pin`);
      assert.deepEqual(view.warn, ['Some wires go to a pin that the part does not have. Do not connect these wires. Correct the wiring first: pin SDA of Fixture clock.'], `[${profile.name}] unknown pin warning`);
      assert.ok(view.size.startsWith('A layout for Fixture mini breadboard: 17 rows, no power rails.'), `[${profile.name}] mini size: ${view.size}`);
      assert.ok(view.bus.includes('Pinbin calls it a bus strip.'), `[${profile.name}] bus strip note`);
      assert.equal(view.rails, 0, `[${profile.name}] a mini breadboard has no rails to draw`);
      assert.equal(view.busRects, 1, `[${profile.name}] one bus strip drawn`);
      assert.ok(view.placed.includes('Fixture LED: column j, A in hole 9j, K in hole 10j.'), `[${profile.name}] LED at the right edge: ${view.placed}`);
      assert.ok(view.placed.some((t) => t.startsWith('Fixture clock: column a, VCC in hole 9a, GND in hole 10a')), `[${profile.name}] clock at the left edge`);
      assert.deepEqual(view.steps, [
        'Wire 1 (GND): from hole 2h to hole 14a.',
        'Wire 2 (GND): from hole 10b to hole 14b.',
        'Wire 3 (GND): from hole 10i to hole 14c.',
        'Wire 4 (SDA): from hole 5b to pin SDA of Fixture clock. Do not connect this wire. Fixture clock has no pin SDA.',
        'Wire 5 (3V3): from hole 3h to hole 9b.',
      ], `[${profile.name}] mini breadboard wire steps`);
      await assertNoHorizontalOverflow(cdp, `${profile.name}/breadboard mini`);
      await assertNoSqueezedText(cdp, `${profile.name}/breadboard mini`, '.bb-wrap');
      // A path through two pins on one part must break between them.
      await mcp('set_project_wiring', { project_id: proj.id, nets: [
        { name: 'Path', kind: 'sig', chain: true, conns: [['U1', 'D4'], ['D1', 'A'], ['D1', 'K'], ['C1', 'GND']] },
      ] });
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/breadboard`, '.bb-svg');
      const path = await cdp.evaluate(`return [...document.querySelectorAll('.bb-list')[1].children].map(li => li.textContent);`);
      assert.equal(path.length, 2, `[${profile.name}] no jumper across a part: ${path}`);
      assert.ok(path.every(line => line.includes('(Path)')));
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/build`, '#build-workbench');
      assert.equal(await cdp.evaluate(`document.querySelector('.bpill[data-build-phase$="|signals"]').click();
        return document.querySelector('.bstep-conns')?.innerText.includes('New wire');`), true);
      await mcp('update_part', { part_id: clock.id, electrical_facts: { unverified: ['pins'] } });
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/breadboard`, '.bb-warn');
      assert.ok(await cdp.evaluate(`return !document.querySelector('.bb-svg') && document.querySelector('.bb-warn').textContent.includes('cannot assign holes');`));
      const bad = await mcp('set_project_wiring', { project_id: proj.id, nets: [
        { name: 'Mistake', kind: 'sig', conns: [['U1', '3V3'], ['C1', 'GND']] },
      ] });
      assert.equal(bad.verification_report.status, 'issues_found');
      assert.equal(bad.verification_report.draft, true);
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/build`, '#build-workbench');
      assert.ok(await cdp.evaluate(`
        const phase = key => document.querySelector('.bpill[data-build-phase$="|' + key + '"]').click();
        phase('checks');
        const blocked = !document.querySelector('[data-build-advance], [data-build-flag$="|checksDone"]') &&
          document.querySelector('.bstage').innerText.includes('short circuit');
        phase('power');
        return blocked && !document.querySelector('.bupload,.bpower-usb,[data-build-mark]') &&
          document.querySelector('.bstage').innerText.includes('Keep power off');
      `));
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/breadboard`, '.bb-warn');
      assert.ok(await cdp.evaluate(`return !document.querySelector('.bb-svg') && document.querySelector('.bb-warn').textContent.includes('Power and ground meet');`));
      // Reuse the two disposable records as a synthetic battery and charger.
      await mcp('update_part', { part_id: clock.id, electrical_facts: { kind: 'charger', hazards: ['charger'], charge_ma: 501 } });
      await mcp('update_part', { part_id: mini.id, electrical_facts: { kind: 'battery', hazards: ['lipo'], mah: 500 } });
      await mcp('set_project_wiring', { project_id: proj.id, nets: [
        { name: 'Supply', kind: 'bat', conns: [['BB', '+'], ['C1', 'VCC']] },
      ] });
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/build`, '#build-workbench');
      assert.ok(await cdp.evaluate(`
        document.querySelector('.bpill[data-build-phase$="|checks"]').click();
        const text = document.querySelector('.bstage').innerText;
        return text.includes('The capacity of 500 mAh does not give the charge limit.') &&
          !text.includes('500 mA or less') && !document.querySelector('[data-build-advance]');
      `), `[${profile.name}] missing battery limit keeps power locked without guessing a setting`);
      await mcp('update_part', { part_id: clock.id, electrical_facts: { kind: 'battery', hazards: ['lipo'], protected: false } });
      await openRoute(cdp, `/projects/${encodeURIComponent(proj.slug)}/build`, '#build-workbench');
      assert.ok(await cdp.evaluate(`
        document.querySelector('.bpill[data-build-phase$="|checks"]').click();
        const text = document.querySelector('.bstage').innerText;
        return text.includes('Pinbin cannot match several batteries') &&
          text.includes('Fixture clock has no built-in battery protection.') && !document.querySelector('[data-build-advance]');
      `), `[${profile.name}] mark the specific unprotected cell when several are present`);
    } finally {
      await fetch(`${BASE_URL}/api/projects/${proj.id}`, { method: 'DELETE' });
      for (const id of [mini.id, clock.id]) await fetch(`${BASE_URL}/api/parts/${id}`, { method: 'DELETE' });
    }
  }

  // Soldering (fixture board has loose headers) and upload steps (from the board's upload data).
  await openRoute(cdp, buildPath, '#build-workbench');
  const solder = await cdp.evaluate(`
    const pill = (k) => document.querySelector('.bpill[data-build-phase$="|' + k + '"]');
    pill('prep').click();
    await new Promise((r) => setTimeout(r, 150));
    const sec = document.querySelector('.bsolder');
    const out = { hasSection: Boolean(sec), names: sec?.textContent.includes('Fixture board') || false, steps: sec ? sec.querySelectorAll('.bprep-item').length : 0 };
    const prep = document.querySelector('input[data-build-flag$="|prepDone"]');
    const sol = document.querySelector('input[data-build-flag$="|solderDone"]');
    if (prep && !prep.checked) prep.click();
    if (sol && sol.checked) sol.click();
    await new Promise((r) => setTimeout(r, 150));
    out.doneWithoutSolder = pill('prep').classList.contains('done');
    document.querySelector('input[data-build-flag$="|solderDone"]')?.click();
    await new Promise((r) => setTimeout(r, 150));
    out.doneWithSolder = pill('prep').classList.contains('done');
    pill('power').click();
    await new Promise((r) => setTimeout(r, 150));
    const up = document.querySelector('.bupload');
    out.upload = up ? up.textContent : '';
    return out;
  `);
  assert.ok(solder.hasSection && solder.names, `[${profile.name}] Phase 1 must show the soldering section for the fixture board`);
  assert.equal(solder.steps, 8, `[${profile.name}] The soldering section must show all 8 steps`);
  assert.equal(solder.doneWithoutSolder, false, `[${profile.name}] Phase 1 must not be done before the headers are soldered`);
  assert.ok(solder.doneWithSolder, `[${profile.name}] Phase 1 must be done after both ticks`);
  assert.equal(solder.upload, '', `[${profile.name}] no USB upload instructions before wiring and inspection`);

  // 5. Check remaining core screens for zero overflow and touch input font sizes
  for (const [routePath, sel] of [
    ['/inventory', '.cards'],
    ['/shopping', '.pagehead'],
    ['/bench', '.pagehead'],
    ['/glossary', '#gq'],
    ['/settings', '.setgrid, .pagehead'],
  ]) {
    await openRoute(cdp, routePath, sel);
    await assertNoHorizontalOverflow(cdp, `${profile.name}${routePath}`);
    if (profile.touch) await assertTouchInputFontSizes(cdp, `${profile.name}${routePath}`);
    if (routePath === '/inventory' && profile.width >= 981) {
      const gridCheck = await cdp.evaluate(`
        const card = document.querySelector('.cards .card[data-sel^="part:"]');
        const work = document.querySelector('.screen > .work');
        if (!card || !work) return { ok: false };
        const workTrans = getComputedStyle(work).transitionProperty;
        card.click();
        const openMargin = getComputedStyle(work).marginRight;
        await new Promise((r) => setTimeout(r, 360));
        const stuckOpen = [...document.querySelectorAll('.cards .card')].some((c) => c.style.transform || c.style.transition);
        document.querySelector('#insp [data-act="clear"]')?.click();
        await new Promise((r) => setTimeout(r, 360));
        const closedMargin = getComputedStyle(work).marginRight;
        const stuckClosed = [...document.querySelectorAll('.cards .card')].some((c) => c.style.transform || c.style.transition);
        return { ok: true, workTrans, openMargin, closedMargin, stuckOpen, stuckClosed };
      `);
      assert.equal(gridCheck.ok, true, `[${profile.name}] /inventory grid must render cards`);
      assert.equal(gridCheck.workTrans, 'none', `[${profile.name}] Grid view .work must disable margin-right transition so FLIP handles card glide`);
      assert.equal(gridCheck.openMargin, '360px', `[${profile.name}] Grid view .work must reserve 360px when panel opens`);
      assert.equal(gridCheck.closedMargin, '0px', `[${profile.name}] Grid view .work must restore 0px margin when panel closes`);
      assert.equal(gridCheck.stuckOpen, false, `[${profile.name}] FLIP must clear inline card styles after opening`);
      assert.equal(gridCheck.stuckClosed, false, `[${profile.name}] FLIP must clear inline card styles after closing`);
    }
    if (routePath === '/bench') {
      const pinFit = await cdp.evaluate(`
        // Inventory order can put the LED first. Only the fixture board has pin sides.
        const board = [...document.querySelectorAll('[data-tool]')].find(b => b.querySelector('b')?.textContent === 'Fixture board');
        board.click();
        const svgs = [...document.querySelectorAll('.pinout-art svg.board2')].filter((s) => getComputedStyle(s).display !== 'none');
        if (!svgs.length) return { checked: false, clipped: [] };
        const clipped = [];
        for (const svg of svgs) {
          const sr = svg.getBoundingClientRect();
          for (const t of svg.querySelectorAll('text.bn, text.bu')) {
            const tr = t.getBoundingClientRect();
            if (tr.width > 0 && (tr.left < sr.left - 1 || tr.right > sr.right + 1)) {
              clipped.push(t.textContent.trim());
            }
          }
        }
        return { checked: true, clipped };
      `);
      assert.equal(pinFit.checked, true, `[${profile.name}] /bench must render a visible board pinout SVG`);
      assert.deepEqual(pinFit.clipped, [], `[${profile.name}] Bench board pin/usage labels must stay inside the SVG bounds`);
      const models = await cdp.evaluate(`
        document.querySelector('[data-tool="models"]').click();
        const el = document.querySelector('component-library');
        const cmd = name => el.querySelector('[data-cmd="'+name+'"]').click();
        const title = () => el.querySelector('.cl-summary b').textContent;
        const wait = () => new Promise(resolve => setTimeout(resolve, 450));
        const canvas = el.querySelector('canvas');
        const painted = () => canvas.getContext('2d').getImageData(canvas.width>>1,canvas.height>>1,1,1).data[3] > 0;
        const results = [painted(), el.textContent.includes('Positions only')];
        cmd('7'); results.push(title(), el.querySelector('.cl-summary').textContent.includes('VUSB'));
        cmd('back'); await wait(); results.push(title());
        cmd('gc9a01'); cmd('4'); results.push(title(),painted());
        cmd('back'); await wait();
        results.push(el.querySelector('.cl-keys button').textContent);
        cmd('clock'); await wait(); cmd('clock'); cmd('clock');
        cmd('sx27'); cmd('press'); results.push(title(),painted());
        cmd('press'); results.push(title());
        cmd('front'); await wait(); cmd('orbit'); await wait();
        canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));
        cmd('in'); cmd('out'); cmd('reset'); await wait();
        cmd('half'); cmd('next'); cmd('side'); cmd('strips'); results.push(title(),painted());
        cmd('prev'); results.push(title());
        cmd('xiao');
        return results;
      `);
      assert.deepEqual(models, [true, true, 'Right 1', true, 'Left 1', 'SCL · Clock signal', true, 'VCC',
        'Contacts touch', true, 'Contacts apart', 'F–J 2', true, 'F–J 1'], profile.name);
    }
    if (routePath === '/shopping') {
      const shopCheck = await cdp.evaluate(`
        const row = document.querySelector('[data-sel^="item:"]');
        if (!row) return { found: false, opened: false, hasDup: false };
        row.click();
        const btns = [...document.querySelectorAll('#insp a, #insp button, .sheet a, .sheet button')].map((el) => el.textContent.trim());
        return { found: true, opened: btns.includes('Close'), hasDup: btns.includes('Shopping →') };
      `);
      assert.equal(shopCheck.found, true, `[${profile.name}] /shopping must render a fixture item row`);
      assert.equal(shopCheck.opened, true, `[${profile.name}] Clicking a shopping row must open the inspector`);
      assert.equal(shopCheck.hasDup, false, `[${profile.name}] Shopping inspector on /shopping must not show redundant Shopping → button`);
    }
  }

  assert.equal(errors.length, 0, `[${profile.name}] Console/page/network errors:\n${errors.join('\n')}`);
}

// "Start here": the plan shows facts from the fixture data, and the button creates the project.
// The created project and its shopping items are deleted again, so other checks see the same data.
async function runStartHereCheck(cdp, errors) {
  await applyProfile(cdp, PROFILES[0]);
  await openRoute(cdp, '/start', '.start-sec');
  await cdp.waitFor(`document.querySelector('[data-start-create]')`, 'Start here plan');
  const page = await cdp.evaluate(`return document.querySelector('.work.start').innerText;`);
  for (const want of ['Fixture board', 'pin D1', '220 Ω', 'GND', 'goes on your shopping list']) {
    assert.ok(page.includes(want), `Start here page should show "${want}"`);
  }
  const before = await (await fetch(`${BASE_URL}/api/bootstrap`)).json();
  await cdp.evaluate(`document.querySelector('[data-start-create]').click(); return true;`);
  await cdp.waitFor(`location.pathname.endsWith('/build') && document.querySelector('#build-workbench')`, 'first project Build tab', 10000);
  const after = await (await fetch(`${BASE_URL}/api/bootstrap`)).json();
  const made = after.projects.filter((p) => !before.projects.some((q) => q.id === p.id));
  assert.equal(made.length, 1, 'Start here should create exactly one project');
  assert.equal(made[0].name, 'First project: blink an LED');
  const newShop = after.shopping.filter((x) => !before.shopping.some((y) => y.id === x.id));
  assert.deepEqual(newShop.map((x) => x.name).sort(), ['Breadboard (400 or 830 points)', 'Jumper wires, male to male', 'Resistor 220 Ω (or higher, up to 1 kΩ)']); // the fixture LED is owned
  await fetch(`${BASE_URL}/api/projects/${made[0].id}`, { method: 'DELETE' });
  for (const x of newShop) await fetch(`${BASE_URL}/api/shopping/${x.id}`, { method: 'DELETE' });
  assert.equal(errors.length, 0, `Start here: console/page/network errors:\n${errors.join('\n')}`);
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
    await runStartHereCheck(cdp, errors);
    console.log('✓ Start here page creates the first project');
  } finally {
    await saveCoverage(cdp).catch(() => {});
    await cdp.close();
  }
}

main().catch((err) => {
  console.error('✗ UI browser test failed:', err.message || err);
  process.exit(1);
});
