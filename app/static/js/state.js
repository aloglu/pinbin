// Shared client state, icons, formatting, and small UI primitives.

export const G = {
  mcu: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M9.5 4v3M12 4v3M14.5 4v3M9.5 17v3M12 17v3M14.5 17v3M4 9.5h3M4 12h3M4 14.5h3M17 9.5h3M17 12h3M17 14.5h3"/>',
  sensor: '<circle cx="12" cy="12" r="2"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  display: '<rect x="3.5" y="5" width="17" height="11" rx="1.5"/><path d="M9 20h6M12 16v4"/>',
  actuator: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
  passive: '<path d="M2 12h4l1.5-3 3 6 3-6 3 6 1.5-3h4"/>',
  proto: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="M7.5 9.5h.01M10.5 9.5h.01M13.5 9.5h.01M16.5 9.5h.01M7.5 14.5h.01M10.5 14.5h.01M13.5 14.5h.01M16.5 14.5h.01" stroke-width="2.4"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4 17l3 3 5.5-5.5a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.6-.4-.4-2.6z"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 12h4M9 10v4"/>',
  switch: '<circle cx="6" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/><path d="M7.4 11.3 16 7"/>',
  diode: '<path d="M3 12h6M15 12h6M9 7v10l6-5zM15 7v10"/>',
  button: '<rect x="5" y="5" width="14" height="14" rx="2"/><circle cx="12" cy="12" r="3.5"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 9v6M9 12h6"/>',
  cable: '<path d="M4 12h8a4 4 0 0 0 4-4V5M16 5h4"/><rect x="2" y="10" width="4" height="4"/>',
  wire: '<path d="M3 18c4 0 4-12 9-12s5 12 9 12"/>',
  led: '<path d="M8 14V9a4 4 0 0 1 8 0v5H8zM6 14h12M10 14v6M14 14v4"/>',
};

export const CATG = {
  Microcontrollers: 'mcu',
  Sensors: 'sensor',
  Displays: 'display',
  Actuators: 'actuator',
  Passives: 'passive',
  Prototyping: 'proto',
  Tools: 'tool',
};

export const CATEGORIES = [
  'Microcontrollers',
  'Sensors',
  'Displays',
  'Actuators',
  'Passives',
  'Prototyping',
  'Tools',
];

export const VT = { v33: '3.3V', v5: '5V', vboth: '3.3–5V' };

export const SORTS = [
  ['recent', 'Recently added'],
  ['name', 'Name A–Z'],
  ['fewest', 'Fewest first'],
  ['most', 'Most first'],
  ['bin', 'By bin'],
  ['category', 'By category'],
  ['care', 'Needs care first'],
];

export const BASE =
  typeof location !== 'undefined' && (location.pathname === '/guest' || location.pathname.startsWith('/guest/'))
    ? '/guest'
    : '';

export const isGuest = () => Boolean(BASE || (state.config && state.config.guest_mode));

export function appHref(path) {
  const clean = String(path || '/inventory');
  const norm = clean.startsWith('/') ? clean : `/${clean}`;
  if (BASE && (norm === BASE || norm.startsWith(`${BASE}/`))) return norm;
  return BASE ? `${BASE}${norm}` : norm;
}

export function apiUrl(path) {
  const norm = String(path || '').startsWith('/') ? path : `/${path}`;
  return BASE ? `${BASE}${norm}` : norm;
}

export function routeToPath(r) {
  const key = String(r || 'inventory').replace(/^#/, '');
  if (key.startsWith('/')) return appHref(key);
  if (key === 'inventory' || key === '') return appHref('/inventory');
  if (key === 'new-part') return appHref('/parts/new');
  if (key.startsWith('edit-part-')) return appHref(`/parts/${encodeURIComponent(key.slice(10))}/edit`);
  if (key === 'projects') return appHref('/projects');
  if (key === 'new-proj') return appHref('/projects/new');
  if (key.startsWith('p-')) return appHref(`/projects/${encodeURIComponent(projectSlug(key.slice(2)))}`);
  if (key.startsWith('edit-proj-')) return appHref(`/projects/${encodeURIComponent(projectSlug(key.slice(10)))}/edit`);
  if (key === 'shopping') return appHref('/shopping');
  if (key === 'new-item') return appHref('/shopping/new');
  if (key.startsWith('edit-item-')) return appHref(`/shopping/${encodeURIComponent(key.slice(10))}/edit`);
  if (key === 'glossary') return appHref('/glossary');
  if (key === 'start') return appHref('/start');
  if (key === 'bench') return appHref('/bench');
  if (key === 'settings') return appHref('/settings');
  return appHref('/inventory');
}

export function navigate(target, { replace = false } = {}) {
  const url = routeToPath(target);
  const current = location.pathname + location.search;
  if (current !== url || location.hash) {
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
  }
  window.dispatchEvent(new CustomEvent('pb:navigate'));
}

export const CURRENCY_SYMBOL = { TRY: 'TL', EUR: '€', USD: '$', GBP: '£' };

export const state = {
  loaded: false,
  config: {
    guest_mode: false,
    local_dev_mode: false,
    mcp_enabled: false,
    mcp_read_only: false,
    categories: CATEGORIES,
    ui_settings: {
      theme: 'system',
      font: 'plex',
      motion: 'system',
      view_mode: 'grid',
      sort_by: 'recent',
      inline_tooltips: true,
      show_caution_badge: true,
      show_ok_checks: true,
      strap_pin_checks: true,
      currency: 'TRY',
      last_backup_at: '',
    },
  },
  parts: [],
  projects: [],
  shopping: [],
  retailers: [],
  glossary: [],

  // UI view state
  sel: null,          // 'part:<id>' | 'item:<id>' | 'node:<ref>' | 'net:<id>' | 'warn:<id>'
  hot: null,          // hovered map element 'node:<ref>' | 'net:<id>' | 'warn:<id>'
  lens: null,         // project id when filtering inventory for a project
  menu: null,         // open dropdown menu id
  ptab: 'active',     // 'active' | 'archived'
  tagf: null,         // active tag filter on Projects list
  traceSelection: new Map(), // Project ID to the last wire and section viewed here.
  projView: {},       // { [projectId]: 'desk' | 'map' | 'build' | 'list' | 'code' | 'notes' }
  mapMode: {},        // { [projectId]: 'diagram' | 'one-part' }
  showGnd: true,      // toggle Ground (GND) lines on the Wiring Map
  buildMode: {},      // { [projectId]: { phase, netId, mapOpen, pinoutOpen, autoWired, prepDone, checksDone, powerDone } }
  mapExportSteps: false,
  focusRef: {},       // { [projectId]: ref }
  trail: {},          // { [projectId]: [ref, ...] }
  shopOpt: { open: false, mode: 'fewest_orders', loading: false, error: '', result: null },
  gl: { q: '', filter: 'all', termId: '', detail: false },
  bench: {
    tool: '',
    pin: '',
    pinf: '',
    bb: 'mini',
    bbHot: '',
    res: [2, 4, 2],
    res5: [1, 0, 0, 1],
    resN: 4,
    resTol: 2,
    dial: 'vdc',
    dtask: null,
    calc: { ledV: 3.3, ledVf: 1.6, ledI: 10, dVin: 5, dR1: 1000, dR2: 2000, oSolve: 'I', oV: 5, oI: 20, oR: 220, bCap: 500, bMa: 50 },
    qrExtra: [],
  },
  start: { loaded: false, loading: false, plan: null, error: '', busy: false },
  set: {
    sec: 'appearance',
    loaded: false,
    loading: false,
    stats: null,
    mcp: null,
    guest: null,
    tokenShown: false,
    guestLinkShown: false,
    renaming: null,
    confirm: null,
    wipeText: '',
  },
  inv: {
    q: '',
    cat: 'All',
    sort: 'recent',
    view: 'grid',
    binFilter: '',    // from /?bin=... QR links
    noBin: false,
    binMode: false,
    picked: [],
  },
  panelWasOpen: false,
  panelClosing: false,
  lightboxSrc: null,
};

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const sv = (inner, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${inner}</svg>`;

export const caret =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

export const chev =
  '<svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

export const ph = (g, cls = '') =>
  `<div class="ph ${cls}" role="img" aria-label="Photo placeholder">${sv(G[g] || G.proto)}</div>`;

export function glyphFor(obj) {
  const f = obj.electrical_facts || {};
  if (f.glyph && G[f.glyph]) return f.glyph;
  const nm = String(obj.name || '').toLowerCase();
  if (nm.includes('led') && !nm.includes('oled')) return 'led';
  if (nm.includes('battery') || nm.includes('li-po') || nm.includes('lipo')) return 'battery';
  if (nm.includes('switch')) return 'switch';
  if (nm.includes('diode')) return 'diode';
  if (nm.includes('button')) return 'button';
  if (nm.includes('coin') || nm.includes('cr2032')) return 'coin';
  if (nm.includes('cable') || nm.includes('usb')) return 'cable';
  if (nm.includes('jumper') || nm.includes('wire')) return 'wire';
  return CATG[obj.category] || 'proto';
}

export const loadedImgSrcs = new Set();

export function phPart(obj, cls = '', zoomable = false, eager = false) {
  if (obj && obj.image_path) {
    const src = apiUrl(`/images/${encodeURIComponent(obj.image_path)}`);
    const ready = eager || loadedImgSrcs.has(src);
    return `<div class="ph ${cls}${zoomable ? ' zoomable' : ''}"${zoomable ? ` data-lightbox="${src}"` : ''}><img src="${src}" alt="${esc(obj.name || '')}"${ready ? ' decoding="sync"' : ' loading="lazy"'}></div>`;
  }
  return ph(glyphFor(obj || {}), cls);
}

export const sevGlyph = (sev, done = false) => (done || sev === 'ok' ? '✓' : sev === 'danger' ? '!' : '?');

export function tagsFromFacts(obj) {
  const f = (obj && obj.electrical_facts) || {};
  const out = [];
  if (f.logic && VT[f.logic]) out.push(f.logic);
  if (Array.isArray(f.interfaces)) {
    for (const iface of f.interfaces) {
      if (iface && !out.includes(iface)) out.push(iface);
    }
  }
  return out;
}

export function tagChips(tags) {
  return (tags || [])
    .map((t) => (VT[t] ? `<span class="vt ${t}">${VT[t]}</span>` : `<span class="vt if">${esc(t)}</span>`))
    .join('');
}

export function stepHtml(attrName, key, val, label) {
  return `<span class="step" title="${esc(label)}"><button type="button" ${attrName}="${esc(key)}|-1" aria-label="${esc(label)}: fewer">−</button><output>${val}</output><button type="button" ${attrName}="${esc(key)}|1" aria-label="${esc(label)}: more">+</button></span>`;
}

export function menuHtml(id, label, value, opts) {
  const open = state.menu === id;
  return `<div class="mn"><button type="button" class="btn mnb" data-menu="${esc(id)}" aria-haspopup="menu" aria-expanded="${open}">${label ? `<span class="faint">${esc(label)}</span>` : ''}<span>${esc(value)}</span>${caret}</button><div class="mnp" role="menu"${open ? '' : ' hidden'}>${opts
    .map(
      ([v, t, cur]) =>
        `<button type="button" role="menuitemradio" aria-checked="${!!cur}" data-mpick="${esc(id)}|${esc(v)}"><span class="ck">${cur ? '✓' : ''}</span><span>${esc(t)}</span></button>`
    )
    .join('')}</div></div>`;
}

// Currency mark written in a price, e.g. "66.07 TL" -> TRY, "€12" -> EUR (mirror of db.parse_price).
export function priceCurrencyMark(priceStr) {
  const s = String(priceStr || '');
  const up = s.toUpperCase();
  if (s.includes('₺') || up.includes('TRY') || /\bTL\b/.test(up)) return 'TRY';
  if (s.includes('$') || up.includes('USD')) return 'USD';
  if (s.includes('€') || up.includes('EUR')) return 'EUR';
  if (s.includes('£') || up.includes('GBP')) return 'GBP';
  return '';
}

// Number in a human-written price (mirror of db.parse_price, so the app and the server agree).
export function parsePriceNumber(priceStr) {
  const s = String(priceStr || '').trim();
  if (!s) return null;
  const m = s.match(/\d[\d.,]*/);
  if (!m) return null;
  const cur = priceCurrencyMark(s);
  let num = m[0];
  if (num.includes('.') && num.includes(',')) {
    num = num.lastIndexOf(',') > num.lastIndexOf('.') ? num.replace(/\./g, '').replace(',', '.') : num.replace(/,/g, '');
  } else if (num.includes(',')) {
    const p = num.split(',');
    num = p.length === 2 && p[1].length <= 2 ? `${p[0]}.${p[1]}` : num.replace(/,/g, '');
  } else if (num.includes('.')) {
    const p = num.split('.');
    // "1.200.000" or "1.200" (not USD/GBP) are thousands separators; "0.125" stays a decimal.
    if (p.length > 2 || (p.length === 2 && p[1].length === 3 && p[0] !== '0' && p[0].length <= 3 && cur !== 'USD' && cur !== 'GBP')) {
      num = num.replace(/\./g, '');
    }
  }
  const v = parseFloat(num);
  return Number.isFinite(v) ? v : null;
}

export function money(n) {
  const num = Number(n) || 0;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** The user's default currency: used only when a price and its store show no currency. */
export function defaultCurrency() {
  return state.config.ui_settings.currency || 'TRY';
}

export function currencyLabel(code = defaultCurrency()) {
  return CURRENCY_SYMBOL[code] || code;
}

/** Currency the store's data says it uses ('' if not stated). */
export function storeCurrency(storeKey) {
  const key = String(storeKey || '').trim().toLowerCase();
  if (!key) return '';
  const r = (state.retailers || []).find((x) => (x.domain || '').toLowerCase() === key || (x.name || '').toLowerCase() === key);
  const c = String((r && r.currency) || '').trim().toUpperCase();
  return c === 'TL' ? 'TRY' : c;
}

/** Currency of one price: its own mark, else its store's currency, else the default. Never converted. */
export function priceCurrency(priceStr, storeKey = '') {
  return priceCurrencyMark(priceStr) || storeCurrency(storeKey) || defaultCurrency();
}

export function moneyIn(n, code = defaultCurrency()) {
  return `${money(n)} ${currencyLabel(code)}`;
}

/** Add an amount to a per-currency total. Different currencies are never added together. */
export function addMoney(totals, code, n) {
  if (!Number.isFinite(n)) return totals;
  totals.set(code, (totals.get(code) || 0) + n);
  return totals;
}

/** "418.45 TL + 12.00 €" — one part per currency. */
export function moneySet(totals) {
  const def = defaultCurrency();
  const parts = [...totals.entries()]
    .filter(([, v]) => v)
    .sort(([a], [b]) => (a === def ? -1 : b === def ? 1 : a.localeCompare(b)))
    .map(([c, v]) => moneyIn(v, c));
  return parts.length ? parts.join(' + ') : moneyIn(0);
}

export function ago(isoStr) {
  if (!isoStr) return '';
  const ts = Date.parse(isoStr);
  if (!Number.isFinite(ts)) return '';
  const d = Math.floor((Date.now() - ts) / 86400e3);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function normalizeSort(sortVal) {
  const alias = { location: 'bin', qty_asc: 'fewest', qty_desc: 'most', needs_photo: 'recent' };
  const mapped = alias[sortVal] || sortVal;
  return SORTS.some(([k]) => k === mapped) ? mapped : 'recent';
}

export function partById(id) {
  return state.parts.find((p) => p.id === id) || null;
}

export function shoppingById(id) {
  return state.shopping.find((s) => s.id === id) || null;
}

export function projectById(idOrSlug) {
  const key = String(idOrSlug || '');
  if (!key) return null;
  return state.projects.find((p) => p.id === key || p.slug === key) || null;
}

export function projectSlug(projOrId) {
  if (!projOrId) return '';
  if (typeof projOrId === 'object') return projOrId.slug || projOrId.id || '';
  const found = projectById(projOrId);
  return found ? found.slug || found.id : String(projOrId);
}

export function projectHref(projOrId, suffix = '') {
  const slug = projectSlug(projOrId);
  const tail = suffix ? (suffix.startsWith('/') ? suffix : `/${suffix}`) : '';
  return appHref(`/projects/${encodeURIComponent(slug)}${tail}`);
}

export function storeDisplayName(domainOrName) {
  const raw = String(domainOrName || '').trim();
  if (!raw) return 'Store';
  const low = raw.toLowerCase().replace(/^www\./, '');
  const found = state.retailers.find((r) => (r.domain || '').toLowerCase() === low);
  if (found && (found.display_name || found.name)) return found.display_name || found.name;
  return raw;
}

export function termButton(termId, label) {
  const ui = state.config.ui_settings;
  const g = state.glossary.find((x) => x.id === termId || x.term.toLowerCase().startsWith(termId.toLowerCase()));
  const text = label || (g ? g.term : termId);
  if (!ui.inline_tooltips || !g) return esc(text);
  return `<button class="term" type="button" data-term="${esc(g.id)}">${esc(text)}</button>`;
}

let toastTimer = null;

export function dismissToast() {
  const root = document.getElementById('toastRoot');
  clearTimeout(toastTimer);
  toastTimer = null;
  if (root) {
    root.innerHTML = '';
    root._undo = null;
  }
}

export function toast(msg, undoFn = null) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  clearTimeout(toastTimer);
  root.innerHTML = `<div class="toast" role="status">${esc(msg)}${undoFn ? '<button type="button" data-act="undo">Undo</button>' : ''}</div>`;
  root._undo = undoFn;

  const el = root.firstElementChild;
  if (el) {
    // Desktop: left-click or right-click anywhere outside action buttons dismisses
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      dismissToast();
    });
    el.addEventListener('contextmenu', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      dismissToast();
    });
    // Mobile: 4-way swipe (left, right, up, down) dismisses
    let startX = 0;
    let startY = 0;
    let dragging = false;
    el.addEventListener(
      'touchstart',
      (e) => {
        if (e.target.closest('button') || e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        dragging = true;
        el.style.transition = 'none';
      },
      { passive: true }
    );
    el.addEventListener(
      'touchmove',
      (e) => {
        if (!dragging || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        el.style.transform = `translate(calc(-50% + ${dx}px), ${dy}px)`;
        const dist = Math.hypot(dx, dy);
        el.style.opacity = String(Math.max(0.2, 1 - dist / 120));
      },
      { passive: true }
    );
    el.addEventListener('touchend', (e) => {
      if (!dragging) return;
      dragging = false;
      const t = e.changedTouches[0];
      const dx = t ? t.clientX - startX : 0;
      const dy = t ? t.clientY - startY : 0;
      if (Math.hypot(dx, dy) >= 36) {
        dismissToast();
      } else {
        el.style.transition = 'transform .15s ease, opacity .15s ease';
        el.style.transform = '';
        el.style.opacity = '';
      }
    });
  }

  toastTimer = setTimeout(() => {
    dismissToast();
  }, 6000);
}

export function svgDataUrl(rawSvg) {
  const s = String(rawSvg || '').trim();
  if (!s) return '';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
}

export function safeExternalUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {}
  return '';
}

export function plainWarningText(htmlStr) {
  return String(htmlStr || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

// ---- Automatic glossary links in warning and check texts ----
let _termMatchers = null;
let _termMatchersFor = null;

function termMatchers() {
  if (_termMatchersFor === state.glossary && _termMatchers) return _termMatchers;
  const out = [];
  for (const g of state.glossary || []) {
    const title = String(g.term || '');
    const main = title.replace(/\s*\(.*\)\s*$/, '').trim();
    const paren = (title.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
    const names = new Set();
    const isCode = (w) => /^[A-Z0-9][A-Za-z0-9.+-]{1,7}$/.test(w) && /[A-Z]/.test(w) && w !== w.toLowerCase();
    if (main.includes(' ')) names.add(main);
    // One-word titles: a code in capitals (GPIO, I2C, LED), or a long word with one clear meaning.
    // Short everyday words (power, relay, diode) are not linked: their meaning in a sentence is often different.
    else if (/^[A-Z0-9]{2,}$/.test(main) || main.length >= 7) names.add(main);
    // A short code in brackets (PCM, Li-Po, mAh, LDR): only one code, no "/" lists, at least 2 characters.
    if (paren && !/[\/\s]/.test(paren) && paren.length >= 2 && (isCode(paren) || /^[a-z]+[A-Z]/.test(paren))) names.add(paren);
    for (const n of names) {
      const exact = n.length <= 8 && /[A-Z]/.test(n) && n === n.toUpperCase();
      // Plural forms (pin -> pins, address -> addresses) link to the same term.
      const re = new RegExp(`(^|[^\\w-])(${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:es|s)?)(?![\\w-])`, exact ? '' : 'i');
      out.push({ id: g.id, len: n.length, re });
    }
  }
  out.sort((a, b) => b.len - a.len);
  _termMatchers = out;
  _termMatchersFor = state.glossary;
  return out;
}

/**
 * Wrap the first mention of known glossary terms in an HTML-escaped text with term buttons.
 * Text inside tags or existing buttons is never changed. At most `max` links per text.
 */
export function linkGlossaryTerms(html, max = 3) {
  const ui = state.config.ui_settings;
  if (!ui.inline_tooltips || !html || !(state.glossary || []).length) return html;
  const parts = String(html).split(/(<button[\s\S]*?<\/button>|<[^>]+>)/);
  const used = new Set();
  let count = 0;
  for (const m of termMatchers()) {
    if (count >= max) break;
    if (used.has(m.id)) continue;
    for (let i = 0; i < parts.length; i += 2) {
      const seg = parts[i];
      const hit = seg.match(m.re);
      if (!hit) continue;
      const at = hit.index + hit[1].length;
      const word = hit[2];
      parts[i] = seg.slice(0, at);
      parts.splice(
        i + 1,
        0,
        `<button class="term" type="button" data-term="${esc(m.id)}">${word}</button>`,
        seg.slice(at + word.length)
      );
      used.add(m.id);
      count += 1;
      break;
    }
  }
  // A glossary button is its own box, so the line could break before the mark after it: keep them together.
  return parts.join('').replace(/(<button class="term"[^>]*>[^<]*<\/button>)([.,:;!?)]+)/g, '<span class="nowrap">$1$2</span>');
}
