import { sampleTests } from './components/sample-tests.js';
// Floating Part Inspector & Shopping Item Inspector (desktop right panel / phone bottom sheet).
import {
  state,
  esc,
  sv,
  phPart,
  tagsFromFacts,
  tagChips,
  stepHtml,
  partById,
  shoppingById,
  projectHref,
  storeDisplayName,
  termButton,
  parsePriceNumber,
  moneyIn,
  priceCurrency,
  sevGlyph,
  isGuest,
  appHref,
  apiUrl,
  svgDataUrl,
  safeExternalUrl,
} from './state.js';
import { reviewNames, computeRelations, relHtml, careHtml, glossaryForPart, warningsOfProject, reservedStockOfPart } from './rules.js';
import { modelButton } from './components/part-model.js';
import { benchToolForBoard } from './views/bench.js';

let closeTimer = null;

function motionReduced() {
  const motion = state.config.ui_settings.motion || 'system';
  return motion === 'reduced' || (motion !== 'full' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// Smoothly glide Inventory grid cards to their new slots when the desktop sidebar opens or closes (FLIP).
export function flipGridCards(mutate) {
  const desktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 981px)').matches;
  const items = desktop && !motionReduced() ? [...document.querySelectorAll('.cards .card, .work .ghead')] : [];
  if (!items.length) {
    mutate();
    return;
  }
  const first = new Map();
  const vh = window.innerHeight;
  for (const el of items) {
    el.style.transition = '';
    el.style.transform = '';
    const r = el.getBoundingClientRect();
    if (r.bottom >= -200 && r.top <= vh + 200) first.set(el, r);
  }
  mutate();
  if (!first.size) return;
  const moved = [];
  for (const [el, a] of first) {
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      moved.push(el);
    }
  }
  if (!moved.length) return;
  void document.body.offsetHeight;
  requestAnimationFrame(() => {
    for (const el of moved) {
      el.style.transition = 'transform .26s var(--ease)';
      el.style.transform = '';
      const clear = () => {
        el.style.transition = '';
        el.style.transform = '';
      };
      el.addEventListener('transitionend', clear, { once: true });
      setTimeout(clear, 320);
    }
  });
}

export function closePanel(renderFn) {
  const el = document.querySelector('.insp.float');
  if (!el || motionReduced()) {
    clearTimeout(closeTimer);
    closeTimer = null;
    state.panelClosing = false;
    state.sel = null;
    renderFn();
    return;
  }
  if (state.panelClosing) return;
  state.panelClosing = true;
  flipGridCards(() => {
    el.classList.remove('enter');
    el.classList.add('leave');
  });
  const done = () => {
    if (!state.panelClosing) return;
    clearTimeout(closeTimer);
    closeTimer = null;
    state.panelClosing = false;
    state.sel = null;
    renderFn();
  };
  el.addEventListener('animationend', done, { once: true });
  clearTimeout(closeTimer);
  closeTimer = setTimeout(done, 400);
}

/** Result of the source check for one fact (only when the check is newer than the facts). */
function sourceMark(check, key) {
  if (!key || !check?.read || check.stale) return '';
  if (check.review?.[key]) return check.review[key] === 'quoted'
    ? '<span class="unv">check the quote below</span>' : '<span class="unv">evidence needed</span>';
  const st = (check.facts || {})[key];
  if (st === 'found') return '<span class="src-match">text match only</span>';
  if (st === 'not_found') return '<span class="unv">no text match</span>';
  return '';
}

// Plain names of the checked facts (the user never sees program field names).
const FACT_NAMES = {
  ...reviewNames, battery_min_v: 'battery cutoff', battery_max_v: 'full battery',
  usb_total_ma: 'total limit on USB', battery_total_ma: 'total limit on battery', board_3v3_ma: 'board current at 3.3 V',
  power: 'power pin limits', vin: 'supply voltage', io: 'pin voltage limit', vout: 'output voltage', i2c: 'I2C address', ma: 'current draw',
  reg_ma: '3.3 V regulator limit', mah: 'capacity', charge_ma: 'charge current', max_charge_ma: 'maximum charge current',
  pins: 'pin names', interfaces: 'interfaces', out: 'signal output voltage', strap: 'strapping pins', wake: 'wake pins',
  i2c_default: 'default I2C pins', spi_default: 'default SPI pins', builtin_led: 'built-in LED pin',
  arduino_board: 'Arduino board name', arduino_core: 'board package', boot_button: 'boot button',
  arduino_library: 'Arduino library', arduino_header: 'library file', micropython_driver: 'MicroPython driver file',
};

function sourceCheckLine(p, f, guest, shopping = false) {
  const sources = f.sources || [];
  if (!sources.length) return '';
  const c = p.source_check;
  let text = 'Pinbin has not checked the source pages yet.';
  let details = '';
  if (c?.stale) text = 'The source check is out of date. Check the sources again.';
  else if (c && !c.read) text = 'Pinbin could not read the source pages.';
  else if (c) {
    const names = keys => esc(keys.map(k => FACT_NAMES[k] || k).join(', '));
    const missing = Object.keys(c.facts || {}).filter(k => c.facts[k] === 'not_found');
    text = 'Pinbin checks the words and numbers only. Check the exact model and the meaning on the maker’s page.';
    const failed = c.sources?.filter(s => !s.ok).length;
    if (failed) text += ` Pages Pinbin could not read: ${failed}.`;
    if (missing.length) details += `<p>No text match: ${names(missing)}.</p>`;
    if (c.missing_pins?.length) details += `<p>Pin names not found: ${esc(c.missing_pins.join(', '))}.</p>`;
    for (const [key, status] of Object.entries(c.review || {})) {
      const entry = f.evidence?.[key];
      const url = safeExternalUrl(entry?.source);
      const value = typeof f[key] === 'boolean' ? (f[key] ? 'yes' : 'no') : f[key] + ' mA';
      const claim = `<b>${names([key])} · ${esc(value)}</b>`;
      if (status === 'quoted' && url && !f.unverified?.includes(key)) {
        details += `<p>${claim}<br>Source text: “${esc(entry.quote)}” <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Read the source</a></p>`;
      } else {
        details += `<p>${claim}<br>Keep power off. Ask your assistant to check this claim and add the exact words from the maker.</p>`;
      }
    }
    for (const [index, raw] of sources.entries()) {
      const url = safeExternalUrl(raw);
      const keys = Object.keys(c.matches || {}).filter(k => c.matches[k].includes(raw) && !f.unverified?.includes(k));
      if (url && keys.length) details += `<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Source ${index + 1}</a> · Text matches: ${names(keys)}.</p>`;
    }
  }
  return `<div class="src-check"><p class="faint">${esc(text)}</p>${details}${
    guest ? '' : `<button type="button" class="btn" data-check-sources="${esc(p.id)}" data-shopping-source="${shopping}">${c ? 'Check the sources again' : 'Check the sources'}</button>`
  }</div>`;
}

/** Where this part's facts came from, in one line (or a clear "not verified" note). */
function factsSourceLine(f) {
  const hasValues = Object.keys(f).some((k) => !['kind', 'hazards', 'sources', 'unverified', 'color', 'wokwi_part', 'glyph'].includes(k));
  if (!hasValues) return '';
  const srcs = Array.isArray(f.sources) ? f.sources : [];
  if (!srcs.length) {
    return '<p class="facts-src nosrc">These facts have no source in the data, so they are not verified. Check them on the official product page.</p>';
  }
  const links = srcs
    .filter(safeExternalUrl)
    .map((u) => {
      let host = u;
      try {
        host = new URL(u).hostname;
      } catch (_) {
        /* keep raw */
      }
      return `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(host)}</a>`;
    })
    .join(', ');
  return `<p class="facts-src">Listed sources: ${links}.</p>`;
}

function benchToolForPart(p) {
  return benchToolForBoard(p, 'part');
}

export function renderPartInspector(id) {
  const p = partById(id);
  if (!p) return '';

  const f = p.electrical_facts || {};
  const care = p.care_notes || [];
  const tags = tagsFromFacts(p);
  const rels = computeRelations(p, id);
  const { terms, gaps: termGaps } = glossaryForPart(p);

  const uses = state.projects.flatMap((pr) =>
    (pr.items || [])
      .filter((q) => q.part_id === id)
      .map((q) => [pr, q])
  );

  // Third item: the fact key, so a fact listed in electrical_facts.unverified is marked "not verified".
  const facts = [
    f.vin && ['Supply', `${f.vin[0]}–${f.vin[1]} V`, 'vin'],
    f.io && ['Pin limit', `${f.io} V`, 'io'],
    f.i2c && ['I2C address', f.i2c, 'i2c'],
    f.ma && ['Current draw', `${f.ma} mA`, 'ma'],
    f.reg_ma && ['3.3 V limit', `${f.reg_ma} mA`, 'reg_ma'],
    f.battery_min_v && ['Discharge cutoff', `${f.battery_min_v} V`, 'battery_min_v'],
    f.battery_max_v && ['Full charge', `${f.battery_max_v} V`, 'battery_max_v'],
    f.usb_total_ma && ['3.3 V total on USB', `${f.usb_total_ma} mA`, 'usb_total_ma'],
    f.battery_total_ma && ['3.3 V total on battery', `${f.battery_total_ma} mA`, 'battery_total_ma'],
    f.board_3v3_ma && ['Board draw at 3.3 V', `${f.board_3v3_ma} mA`, 'board_3v3_ma'],
    f.mah && ['Capacity', `${f.mah} mAh`, 'mah'],
    f.charge_ma && ['Charge current', `${f.charge_ma} mA`, 'charge_ma'],
    f.max_charge_ma && ['Max charge current', `${f.max_charge_ma} mA`, 'max_charge_ma'],
    typeof f.power_path === 'boolean' && [
      'USB / battery switching',
      f.power_path ? 'Yes (power path)' : 'No: see the warnings',
      'power_path',
    ],
    typeof f.protected === 'boolean' && ['Battery protection (PCM)', f.protected ? 'Yes' : 'No', 'protected'],
    f.out && Object.keys(f.out).length && [
      'Signal out',
      Object.entries(f.out)
        .map(([k, v]) => `${k} ${v} V`)
        .join(', '),
    ],
    ...Object.entries(p.specs || {}).slice(0, 6),
    ['Category', p.category],
    ['In bin', p.location || '—'],
  ].filter(Boolean);

  // Deduplicate fact keys while preserving order
  const seenKeys = new Set();
  const uniqueFacts = facts.filter(([k]) => {
    const lk = String(k).toLowerCase();
    if (seenKeys.has(lk)) return false;
    seenKeys.add(lk);
    return true;
  });

  const showPinout =
    Boolean(p.pinout_image_path || p.pinout_svg) ||
    !['Passives', 'Prototyping', 'Tools'].includes(p.category);
  const benchTool = benchToolForPart(p);

  const guest = isGuest();
  const stock = reservedStockOfPart(id);
  const needsRestock =
    !guest &&
    (p.quantity === 0 ||
      stock.free === 0 ||
      (p.low_stock_threshold != null && p.quantity <= p.low_stock_threshold));
  let pinoutInner = '';
  if (p.pinout_svg) {
    const svgSrc = svgDataUrl(p.pinout_svg);
    pinoutInner = `<div class="pinimg zoomable" data-lightbox="${esc(svgSrc)}"><img src="${esc(svgSrc)}" alt="${esc(p.name)} pinout"></div>`;
  } else if (p.pinout_image_path) {
    const pSrc = apiUrl(`/images/${encodeURIComponent(p.pinout_image_path)}`);
    pinoutInner = `<div class="pinimg zoomable" data-lightbox="${pSrc}"><img src="${pSrc}" alt="${esc(p.name)} pinout" loading="lazy"></div>`;
  } else {
    pinoutInner = guest
      ? `<div class="pinimg empty"><span>No pinout yet</span></div>`
      : `<div class="pinimg empty"><span>No pinout yet</span></div><p class="faint">Add the seller’s pinout image when you edit the part, or ask your assistant to find it.</p>`;
  }

  const model = modelButton(p, false, '', true);
  return `<div class="insp-h insp-h-bar">
    <span class="insp-htitle">${esc(p.name)}</span>
    <button class="btn quiet close" type="button" data-act="clear" aria-label="Close">${sv('<path d="M18 6 6 18M6 6l12 12"/>')}</button>
  </div>
  <div class="insp-body"><div class="insp-in">
    <div class="hero part-hero">
      <span class="part-kind">${esc(p.category)}</span>
      <div>
        <h2>${esc(p.name)}</h2>
        ${p.subtitle ? `<div class="subt">${esc(p.subtitle)}</div>` : ''}
      </div>
      ${p.image_path || !model ? phPart(p, 'photo', Boolean(p.image_path), true) : ''}
      ${model}
      <div class="chips">
        ${tagChips(tags)}
        ${p.location ? `<span class="bin">${esc(p.location)}</span>` : ''}
      </div>
      <div class="qtyrow">
        <span class="dim">${guest ? 'In stock' : 'You own'}</span>
        ${guest ? `<span class="mono">×${p.quantity}</span>` : stepHtml('data-qty', p.id, p.quantity, 'You own')}
        ${
          stock.reserved > 0
            ? `<span class="stock-sub ${stock.free === 0 ? 'zero' : 'faint'}">${
                stock.short > 0 ? `short ${stock.short} · ` : ''
              }${stock.free} free · ${stock.reserved} in projects</span>`
            : ''
        }
        ${
          needsRestock
            ? `<button class="btn restock-btn" type="button" data-restock="${esc(p.id)}">Restock</button>`
            : ''
        }
      </div>
    </div>

    ${sampleTests(p)}
    <div class="sec">
      <h3>What it is for</h3>
      ${
        p.what_it_does
          ? `<p>${esc(p.what_it_does)}</p>`
          : guest
          ? '<p class="faint">Not written yet.</p>'
          : `<p class="faint">Not written yet. <a href="${appHref(`/parts/${encodeURIComponent(id)}/edit`)}">Add it</a>, or ask your assistant.</p>`
      }
      ${p.visual_tell ? `<p class="dim" style="margin-top:6px"><span class="k">Spot it:</span> ${esc(p.visual_tell)}</p>` : ''}
    </div>

    ${
      care.length
        ? `<div class="sec"><h3>Handle with care <span class="cnt">${care.length}</span></h3>${careHtml(care)}</div>`
        : ''
    }

    <div class="sec">
      <h3>Key facts</h3>
      <div class="specg">${uniqueFacts
        .map(
          ([k, v, key]) =>
            `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b>${
              key && (f.unverified || []).includes(key) ? '<span class="unv">not verified</span>' : ''
            }${f.unverified?.includes(key) ? '' : sourceMark(p.source_check, key)}</div>`
        )
        .join('')}</div>
      ${factsSourceLine(f)}
      ${sourceCheckLine(p, f, guest)}
    </div>

    ${
      showPinout
        ? `<div class="sec">
            <h3>Pinout</h3>
            ${pinoutInner}
            ${benchTool ? `<button class="btn" type="button" data-gotool="${esc(benchTool)}" style="margin-top:6px">Open on the Bench →</button>` : ''}
          </div>`
        : ''
    }

    ${
      rels.length
        ? `<div class="sec"><h3>With your other parts <span class="cnt">${rels.length}</span></h3>${relHtml(rels)}</div>`
        : ''
    }

    <div class="sec">
      <h3>Used in</h3>
      ${
        uses.length
          ? uses
              .map(([pr, q]) => {
                const ws = warningsOfProject(pr).filter(
                  (x) => (x.on.nodes || []).includes(q.ref) && x.sev !== 'ok' && !(x.src === 'assistant' && x.is_done)
                );
                return `<div class="rel"><span class="sev ok" style="background:var(--ink)">→</span><div><a href="${projectHref(pr)}"><b>${esc(pr.name)}</b></a>${
                  pr.archived ? ' <span class="tag">archived</span>' : ''
                }${q.project_notes ? `<p>${esc(q.project_notes)}</p>` : ''}${ws
                  .map(
                    (x) =>
                      `<p><span class="sev ${esc(x.sev)}" style="width:16px;height:16px;font-size:12px">${sevGlyph(x.sev)}</span> ${x.t}</p>`
                  )
                  .join('')}</div></div>`;
              })
              .join('')
          : '<p class="faint">Not in a project yet.</p>'
      }
    </div>

    ${
      terms.length || termGaps.length
        ? `<div class="sec"><h3>Words to know</h3>${
            terms.length ? `<div class="chips">${terms.map((t) => termButton(t.id)).join(' · ')}</div>` : ''
          }${
            termGaps.length
              ? `<p class="faint">The glossary does not explain these words yet: ${termGaps
                  .map((g) => esc(g.label))
                  .join('; ')}. Ask your AI assistant to add them to the glossary.</p>`
              : ''
          }</div>`
        : ''
    }

    <div class="sec" style="display:flex;gap:6px;flex-wrap:wrap">
      ${guest ? '' : `<a class="btn" href="${appHref(`/parts/${encodeURIComponent(id)}/edit`)}">Edit part</a>`}
      ${guest || needsRestock ? '' : `<button class="btn" type="button" data-restock="${esc(p.id)}">Add to shopping</button>`}
      <button class="btn quiet" type="button" data-act="clear">Close</button>
    </div>
  </div></div>`;
}

export function renderShoppingInspector(id) {
  const it = shoppingById(id);
  if (!it) return '';

  const f = it.electrical_facts || {};
  const care = it.care_notes || [];
  const tags = tagsFromFacts(it);
  const rels = f.vin || f.i2c || f.out || it.category === 'Microcontrollers' ? computeRelations(it, id) : [];
  const uses = state.projects.flatMap((pr) =>
    (pr.items || [])
      .filter((q) => q.shopping_item_id === id)
      .map((q) => [pr, q])
  );
  const guest = isGuest();
  const unit = parsePriceNumber(it.price);
  const statusLabels = { order: 'to order', ordered: 'on the way', arrived: 'arrived' };
  const offers = it.offers || [];

  return `<div class="insp-h insp-h-bar">
    <span class="insp-htitle">${esc(it.name)}</span>
    <button class="btn quiet close" type="button" data-act="clear" aria-label="Close">${sv('<path d="M18 6 6 18M6 6l12 12"/>')}</button>
  </div>
  <div class="insp-body"><div class="insp-in">
    <div class="hero">
      ${phPart(it, 'photo', Boolean(it.image_path), true)}
      <div>
        <h2>${esc(it.name)}</h2>
        <div class="subt">Not owned yet</div>
      </div>
      <div class="qtyrow">
        <span class="dim">To buy</span>
        ${guest ? `<span class="mono">×${it.quantity}</span>` : stepHtml('data-buy', it.id, it.quantity, 'To buy')}
        ${unit !== null ? `<span class="faint num">${moneyIn(unit * it.quantity, priceCurrency(it.price, it.retailer))}</span>` : ''}
      </div>
      <div class="chips">
        ${tagChips(tags)}
        <span class="tag">${statusLabels[it.status || 'order'] || 'to order'}</span>
      </div>
    </div>

    ${f.sources?.length ? `<div class="sec"><h3>Sources</h3>${factsSourceLine(f)}${sourceCheckLine(it, f, guest, true)}</div>` : ''}
    ${it.why_needed ? `<div class="sec"><h3>Why buy it</h3><p>${esc(it.why_needed)}</p></div>` : ''}
    ${care.length ? `<div class="sec"><h3>Handle with care <span class="cnt">${care.length}</span></h3>${careHtml(care)}</div>` : ''}
    ${rels.length ? `<div class="sec"><h3>With your parts <span class="cnt">${rels.length}</span></h3>${relHtml(rels)}</div>` : ''}

    ${
      offers.length
        ? `<div class="sec">
            <h3>Stores <span class="cnt">${offers.length}</span></h3>
            ${offers
              .map((o, i) => {
                const storeLabel = storeDisplayName(o.retailer || o.url);
                const href = safeExternalUrl(o.url);
                const stockBadge =
                  o.in_stock === 'out_of_stock'
                    ? ' <span class="tag" style="color:var(--danger)">out of stock</span>'
                    : '';
                return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-top:${
                  i ? '1px solid var(--hair)' : '0'
                }"><span>${
                  href
                    ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(storeLabel)} ↗</a>`
                    : esc(storeLabel)
                }${o.is_selected ? ' <span class="tag">chosen</span>' : ''}${stockBadge}</span><span style="display:flex;gap:8px;align-items:center"><span class="mono">${esc(
                  o.price || '—'
                )}</span>${
                  o.is_selected || guest ? '' : `<button class="btn" type="button" data-pick="${esc(it.id)}:${esc(o.id)}">Use</button>`
                }</span></div>`;
              })
              .join('')}
          </div>`
        : safeExternalUrl(it.url)
        ? `<div class="sec">
            <h3>Store</h3>
            <p><a href="${esc(safeExternalUrl(it.url))}" target="_blank" rel="noopener noreferrer">${esc(
            storeDisplayName(it.retailer || it.url)
          )} ↗</a></p>
          </div>`
        : ''
    }

    ${
      uses.length
        ? `<div class="sec"><h3>For</h3>${uses
            .map(
              ([pr, q]) =>
                `<p><a href="${projectHref(pr)}"><b>${esc(pr.name)}</b></a>${
                  q.project_notes ? ` <span class="faint">· ${esc(q.project_notes)}</span>` : ''
                }</p>`
            )
            .join('')}</div>`
        : ''
    }

    <div class="sec" style="display:flex;gap:6px;flex-wrap:wrap">
      ${
        !guest && it.status === 'arrived'
          ? `<button class="btn ink" type="button" data-move-inv="${esc(it.id)}">Move to inventory</button>`
          : ''
      }
      ${guest ? '' : `<a class="btn" href="${appHref(`/shopping/${encodeURIComponent(id)}/edit`)}">Edit item</a>`}
      ${
        typeof location !== 'undefined' && location.pathname.replace(/\/+$/, '') === appHref('/shopping')
          ? ''
          : `<a class="btn quiet" href="${appHref('/shopping')}">Shopping →</a>`
      }
      <button class="btn quiet" type="button" data-act="clear">Close</button>
    </div>
  </div></div>`;
}
