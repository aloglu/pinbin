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
  money,
  currencyLabel,
  sevGlyph,
  isGuest,
  appHref,
  apiUrl,
  svgDataUrl,
  safeExternalUrl,
} from './state.js';
import { computeRelations, relHtml, careHtml, glossaryTermsFor, warningsOfProject, reservedStockOfPart } from './rules.js';
import { matchBuiltinBoard } from './views/bench.js';

let closeTimer = null;

export function closePanel(renderFn) {
  const el = document.querySelector('.insp.float');
  const motion = state.config.ui_settings.motion || 'system';
  const reduce =
    motion === 'reduced' || (motion !== 'full' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!el || reduce) {
    clearTimeout(closeTimer);
    closeTimer = null;
    state.panelClosing = false;
    state.sel = null;
    renderFn();
    return;
  }
  if (state.panelClosing) return;
  state.panelClosing = true;
  el.classList.remove('enter');
  el.classList.add('leave');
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

function benchToolForPart(p) {
  if (p.pinout_svg) return `part:${p.id}`;
  return matchBuiltinBoard(`${p.name || ''} ${p.subtitle || ''}`);
}

export function renderPartInspector(id) {
  const p = partById(id);
  if (!p) return '';

  const f = p.electrical_facts || {};
  const care = p.care_notes || [];
  const tags = tagsFromFacts(p);
  const rels = computeRelations(p, id);
  const terms = glossaryTermsFor(p);

  const uses = state.projects.flatMap((pr) =>
    (pr.items || [])
      .filter((q) => q.part_id === id)
      .map((q) => [pr, q])
  );

  const facts = [
    f.vin && ['Supply', `${f.vin[0]}–${f.vin[1]} V`],
    f.io && ['Pin limit', `${f.io} V`],
    f.i2c && ['I2C address', f.i2c],
    f.ma && ['Current draw', `${f.ma} mA`],
    f.reg_ma && ['3.3 V limit', `${f.reg_ma} mA`],
    f.mah && ['Capacity', `${f.mah} mAh`],
    f.charge_ma && ['Charge rate', `${f.charge_ma} mA`],
    typeof f.power_path === 'boolean' && ['USB / Bat isolation', f.power_path ? 'Built-in power path' : 'None (isolate manually)'],
    typeof f.protected === 'boolean' && ['Battery PCM', f.protected ? 'Protected' : 'Unprotected'],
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

  return `<div class="insp-h insp-h-bar">
    <span class="insp-htitle">${esc(p.name)}</span>
    <button class="btn quiet close" type="button" data-act="clear" aria-label="Close">${sv('<path d="M18 6 6 18M6 6l12 12"/>')}</button>
  </div>
  <div class="insp-body"><div class="insp-in">
    <div class="hero">
      ${phPart(p, 'photo', Boolean(p.image_path), true)}
      <div>
        <h2>${esc(p.name)}</h2>
        ${p.subtitle ? `<div class="subt">${esc(p.subtitle)}</div>` : ''}
      </div>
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
      <div class="specg">${uniqueFacts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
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
                      `<p><span class="sev ${esc(x.sev)}" style="width:14px;height:14px;font-size:9px">${sevGlyph(x.sev)}</span> ${x.t}</p>`
                  )
                  .join('')}</div></div>`;
              })
              .join('')
          : '<p class="faint">Not in a project yet.</p>'
      }
    </div>

    ${
      terms.length
        ? `<div class="sec"><h3>Words to know</h3><div class="chips">${terms.map((t) => termButton(t)).join(' · ')}</div></div>`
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
        ${unit !== null ? `<span class="faint num">${money(unit * it.quantity)} ${currencyLabel()}</span>` : ''}
      </div>
      <div class="chips">
        ${tagChips(tags)}
        <span class="tag">${statusLabels[it.status || 'order'] || 'to order'}</span>
      </div>
    </div>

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
      <a class="btn quiet" href="${appHref('/shopping')}">Shopping →</a>
      <button class="btn quiet" type="button" data-act="clear">Close</button>
    </div>
  </div></div>`;
}
