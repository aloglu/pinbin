// Generic UI/UX checks that run on any Pinbin screen inside the browser (no external packages).
// Each check returns findings: { check, where, detail }. The rules are general (WCAG 2.2 and layout
// basics), so they find new faults on new screens without new test code.
//
// Checks:
//   overflow     the page is wider than the screen (sideways scroll)
//   squeezed     text squeezed into a very narrow box (one or two words per line)
//   clipped      text cut off without an ellipsis (…)
//   spill        text (for example a long link) that runs out of its box
//   offscreen    a control partly outside the screen and not in a sideways-scroll area
//   covered      a control covered by another element at its centre (a click would miss it)
//   target       a touch control smaller than 24 x 24 CSS pixels (WCAG 2.2, 2.5.8)
//   name         a control, image or form field without an accessible name (WCAG 4.1.2, 1.1.1)
//   dup-id       two elements with the same id
//   contrast     text contrast below 4.5:1 (3:1 for large text, WCAG 1.4.3; 3:1 for a lone symbol, WCAG 1.4.11)
//   tiny-text    text smaller than 11 CSS pixels
//   broken-img   an image that did not load

export const AUDIT_SOURCE = String.raw`
(() => {
  const out = [];
  const add = (check, el, detail) => out.push({ check, where: describe(el), detail });
  const W = window.innerWidth;
  const H = window.innerHeight;
  const touch = matchMedia('(pointer: coarse)').matches;

  function describe(el) {
    if (!el || el === document) return 'document';
    const parts = [];
    let e = el;
    for (let i = 0; e && e.nodeType === 1 && i < 3; i++, e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) s += '#' + e.id;
      else if (e.classList.length) s += '.' + [...e.classList].slice(0, 2).join('.');
      parts.unshift(s);
    }
    const t = (el.innerText || el.getAttribute?.('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return parts.join(' > ') + (t ? ' "' + t + '"' : '');
  }
  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      if (e.hidden || e.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    }
    return true;
  }
  function ownText(el) {
    return [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  }
  function inScroller(el, axis) {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const ov = axis === 'x' ? cs.overflowX : cs.overflowY;
      if ((ov === 'auto' || ov === 'scroll') && (axis === 'x' ? e.scrollWidth > e.clientWidth : e.scrollHeight > e.clientHeight)) return true;
    }
    return false;
  }

  // overflow
  if (document.documentElement.scrollWidth > W + 1) add('overflow', document, document.documentElement.scrollWidth + 'px wide on a ' + W + 'px screen');

  const all = [...document.querySelectorAll('body *')].filter((el) => !['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(el.tagName));
  const shown = all.filter(visible);

  // text checks
  for (const el of shown) {
    if (el.closest('svg')) continue;
    const txt = ownText(el);
    if (!txt) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (el.matches('textarea,input,select')) continue; // a field's own text is its value, checked elsewhere
    const words = txt.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    const lines = Math.round(r.height / lh);
    if (words >= 5 && lines >= 4 && words / Math.max(1, lines) < 1.6) add('squeezed', el, Math.round(r.width) + 'px wide, ' + lines + ' lines');
    const cut = (cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1;
    if (cut && cs.textOverflow !== 'ellipsis' && !inScroller(el, 'x')) add('clipped', el, 'text needs ' + el.scrollWidth + 'px, box is ' + el.clientWidth + 'px');
    // Text that leaves its box: measure the text itself, because a box with visible overflow does not grow.
    if (!cut && !el.matches('textarea,input,select,svg *') && cs.display !== 'inline' && cs.whiteSpace !== 'nowrap' && !/auto|scroll/.test(cs.overflowX) && !inScroller(el, 'x')) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      if (tr.right > box.right + 2) add('spill', el, 'text reaches ' + Math.round(tr.right) + 'px, box ends at ' + Math.round(box.right) + 'px');
    }
    const fs = parseFloat(cs.fontSize);
    if (fs < 11) add('tiny-text', el, fs + 'px');
    // contrast
    const fg = parse(cs.color);
    const bg = background(el);
    // Fully transparent text is a layer on purpose (for example a code editor over its coloured copy).
    if (fg && bg && fg[3] > 0) {
      const ratio = contrast(blend(fg, bg), bg);
      const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700);
      // A lone symbol (for example ✓ in a badge) is a graphic: WCAG 1.4.11 asks 3:1.
      const symbol = /^[^\p{L}\p{N}]{1,2}$/u.test(txt);
      const need = large || symbol ? 3 : 4.5;
      if (ratio < need && !el.closest('[disabled],[aria-disabled="true"]')) add('contrast', el, ratio.toFixed(2) + ':1, needs ' + need + ':1');
    }
  }

  // A row that is scrolled out of its own list is not covered: the person scrolls the list to reach it.
  function scrolledOut(el, x, y) {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(e).overflowY) || e.scrollHeight <= e.clientHeight) continue;
      const r = e.getBoundingClientRect();
      if (y < r.top || y > r.bottom || x < r.left || x > r.right) return true;
    }
    return false;
  }

  // A fixed or sticky bar covers the page while it scrolls; that is a fault only if the page cannot scroll the
  // control out from under the bar. (The test also audits each screen scrolled to the bottom.)
  const maxScroll = document.documentElement.scrollHeight - H;
  const canDown = scrollY < maxScroll - 1;
  const canUp = scrollY > 1;
  const moves = (l, low) => (low ? l.scrollTop < l.scrollHeight - l.clientHeight - 1 : l.scrollTop > 1);
  const scrollerOf = (el) => {
    for (let l = el.parentElement; l && l !== document.body; l = l.parentElement) if (/auto|scroll/.test(getComputedStyle(l).overflowY) && l.scrollHeight > l.clientHeight) return l;
    return null;
  };
  function scrollsFree(hit, el) {
    for (let e = hit; e && e.nodeType === 1; e = e.parentElement) {
      const pos = getComputedStyle(e).position;
      if (pos === 'fixed' || pos === 'sticky') {
        const br = e.getBoundingClientRect();
        // A bar over a list that scrolls by itself: the list moves the row out from under it.
        const list = scrollerOf(el);
        if (list && (pos === 'fixed' || list.contains(e))) return moves(list, br.top > H / 2);
        return br.top > H / 2 ? canDown : canUp;
      }
    }
    return false;
  }
  // While a modal sheet or dialog is open (its backdrop is shown), the page behind it is covered on purpose.
  // A native modal makes everything outside it inert, including an open side panel.
  const nativeModal = document.querySelector('dialog:modal');
  const modalOpen = shown.some((e) => e.matches('[id$="Backdrop"],[class*="backdrop"]'));
  // controls
  const controls = shown.filter((el) => el.matches('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=link],[tabindex]:not([tabindex="-1"])'));
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !inScroller(el, 'x') && getComputedStyle(el).position !== 'fixed') add('offscreen', el, 'left ' + Math.round(r.left) + ', right ' + Math.round(r.right));
    // covered: only for controls inside the screen
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const behindModal = nativeModal ? !nativeModal.contains(el) : modalOpen && !el.closest('aside,[role=dialog],[class*="sheet"]');
    if (cx > 0 && cx < W && cy > 0 && cy < H && !behindModal && !scrolledOut(el, cx, cy)) {
      const hit = document.elementFromPoint(cx, cy);
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el) && !(el.labels && [...el.labels].some((l) => l.contains(hit)))) {
        const blocker = hit.closest('a,button,input,select,textarea,label,[role],[tabindex]') || hit;
        // A modal backdrop covers the page on purpose while a dialog or sheet is open.
        const modal = hit.closest('[id$="Backdrop"],[class*="backdrop"],[role=dialog][aria-modal=true]');
        if (!blocker.contains(el) && !modal && !scrollsFree(hit, el)) add('covered', el, 'covered by ' + describe(hit));
      }
    }
    // target size (touch only; links inside running text are excused by WCAG)
    // data-hit-slop: the app also accepts taps this many screen pixels around the element (see main.js).
    const slop = 2 * (Number(el.getAttribute('data-hit-slop')) || 0);
    if (touch && (r.width + slop < 24 || r.height + slop < 24)) {
      const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement && ownText(el.parentElement);
      if (!inline) add('target', el, Math.round(r.width) + ' x ' + Math.round(r.height) + 'px');
    }
    // accessible name
    if (el.matches('a,button,[role=button],[role=tab],[role=link]')) {
      const label = (el.getAttribute('aria-label') || '').trim() || (el.getAttribute('title') || '').trim()
        || (el.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join('').trim()
        || el.textContent.trim() || [...el.querySelectorAll('img[alt]')].map((i) => i.alt).join('').trim();
      if (!label) add('name', el, 'control has no name');
    }
    if (el.matches('input:not([type=button]):not([type=submit]):not([type=reset]),select,textarea')) {
      const named = (el.labels && el.labels.length) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title');
      if (!named) add('name', el, 'form field has no label');
    }
  }
  for (const img of shown.filter((el) => el.tagName === 'IMG')) {
    if (!img.hasAttribute('alt')) add('name', img, 'image has no alt text');
    if (img.complete && img.naturalWidth === 0) add('broken-img', img, img.getAttribute('src') || '');
  }
  for (const el of shown.filter((e) => e.getAttribute('role') === 'img' && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby'))) {
    add('name', el, 'role=img has no label');
  }

  // duplicate ids (all elements, shown or not)
  const seen = new Map();
  for (const el of all) if (el.id) seen.set(el.id, (seen.get(el.id) || 0) + 1);
  for (const [id, n] of seen) if (n > 1) out.push({ check: 'dup-id', where: '#' + id, detail: n + ' elements' });

  return out;

  function parse(c) {
    const m = String(c).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  function blend(fg, bg) {
    const a = fg[3];
    return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
  }
  function background(el) {
    // The first solid background below the text. Images or gradients: unknown, so the check is skipped.
    let layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
    }
    if (!layers.length) layers = [[255, 255, 255, 1]];
    let base = layers.pop();
    if (base[3] < 1) base = blend(base, [255, 255, 255, 1]);
    while (layers.length) base = blend(layers.pop(), base);
    return base;
  }
  function lum(c) {
    const f = (v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function contrast(a, b) {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
})()
`;

/** Stop CSS transitions and animations, so the audit never measures a colour in the middle of a fade. */
export const FREEZE_SOURCE = `(() => {
  if (!document.getElementById('ui-audit-freeze')) {
    const st = document.createElement('style');
    st.id = 'ui-audit-freeze';
    st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
    document.head.appendChild(st);
  }
  return true;
})()`;

/** Run the audit in the current page. Returns a list of findings. */
export async function auditPage(cdp) {
  await cdp.send('Runtime.evaluate', { expression: FREEZE_SOURCE });
  await new Promise((r) => setTimeout(r, 50));
  const res = await cdp.send('Runtime.evaluate', { expression: AUDIT_SOURCE, returnByValue: true });
  if (res.exceptionDetails) throw new Error(`UI audit script failed: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
  return res.result.value || [];
}
