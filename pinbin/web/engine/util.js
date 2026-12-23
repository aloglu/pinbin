// Pin labels in screen pixels, around a drawing at x0,y0 with s pixels per millimetre.
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function pinLabels(id, x0, y0, s, sel, W) {
  const ps = PINS[id] || [], nb = ps.filter(p => p.side == 'b').length, side = ps.some(p => p.side == 'l');
  const gap = Math.min(116, (W - 12) / Math.max(nb, 1)), mid = ps.reduce((a, p) => a + p.x, 0) / (ps.length || 1), base = y0 + Math.max(...ps.map(p => p.y), 0) * s + 34;
  const cx = side ? 0 : Math.min(Math.max(x0 + mid * s, gap * nb / 2 + 4), W - gap * nb / 2 - 4);
  return ps.map((p, i) => {
    const px = x0 + p.x * s, py = y0 + p.y * s, on = p.n === sel; let lx, ly, w, h, line, txt;
    if (p.side == 'b') { w = gap - 8; h = 52; lx = cx + (i - (nb - 1) / 2) * gap - w / 2; ly = base; line = `M${px} ${py}V${ly - 18}L${lx + w / 2} ${ly - 4}V${ly}`; txt = `<text x="${lx + w / 2}" y="${ly + 22}" text-anchor="middle" class="pn">${esc(p.name)}</text><text x="${lx + w / 2}" y="${ly + 40}" text-anchor="middle" class="pr">${esc(p.role)}</text>`; }
    else { const l = p.side == 'l'; h = Math.min(26, 2.54 * s - 3); const nar = W < 420; w = p.name.length * (nar ? 8.8 : 9.4) + (nar ? 14 : 34); lx = l ? px - 1.61 * s - 12 - w : px + 1.61 * s + 12; ly = py - h / 2; line = `M${px} ${py}H${l ? lx + w : lx}`; txt = `${nar ? '' : `<text x="${l ? lx + 7 : lx + w - 7}" y="${py + 4.5}" text-anchor="${l ? 'start' : 'end'}" class="pd">${p.n}</text>`}<text x="${l ? lx + w - 7 : lx + 7}" y="${py + 4.5}" text-anchor="${l ? 'end' : 'start'}" class="pn">${esc(p.name)}</text>`; }
    return `<g class="pin ${p.g} ${on ? 'on' : ''}" data-pin="${p.n}" tabindex="0" role="button" aria-pressed="${on}" aria-label="Pin ${p.n}, ${esc(p.name)}: ${esc(p.role)}"><path class="pl" d="${line}"/><circle class="pc" cx="${px}" cy="${py}" r="${Math.max(4, .85 * s)}"/><rect x="${lx}" y="${ly}" width="${w}" height="${h}" rx="4"/>${txt}</g>`;
  }).join('');
}
function pinFigure(el, id, sel, maxH) { // Draws the part and its labels into el
  const W = el.clientWidth, [w, h] = ART[id], ps = PINS[id] || [], side = ps.some(p => p.side == 'l'), bot = ps.some(p => p.side == 'b');
  const ml = side ? (W < 420 ? 66 : 84) : 10, mr = side ? (W < 420 ? 100 : 124) : 10, mb = bot ? 100 : 14, s = Math.max(side ? Math.min(9, (W - ml - mr) / w) : 0, Math.min((W - ml - mr) / w, (maxH - mb - 10) / h, 22)), H = Math.round((bot ? Math.max(...ps.map(p => p.y)) : h) * s + mb + 10), x0 = ml + (W - ml - mr - w * s) / 2;
  el.innerHTML = `<svg class="art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(P[id].name)}, top view"><g transform="translate(${x0} 8) scale(${s})">${draw(id)}</g>${pinLabels(id, x0, 8, s, sel, W)}</svg>`;
}
const wiringSvg = (fix, on, sel) => `<svg class="art scene" viewBox="${BOX.join(' ')}" role="group" aria-label="Wiring of the Parking helper">${sceneArt(fix, on, sel)}</svg>`;

// Shared behaviour
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const words = t => esc(t).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, k, l) => `<button class="word" data-word="${k[0].toUpperCase() + k.slice(1)}">${l || k}</button>`);
const plain = t => t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, k, l) => l || k);
const used = p => Object.values(p.use).reduce((a, b) => a + b, 0), free = p => Math.max(0, p.own - used(p));
const hits = q => { // Names first. Descriptions count only when no name matches.
  const w = q.toLowerCase().trim().split(/\s+/).filter(Boolean), by = f => Object.values(P).filter(p => { const t = f(p).join(' ').replace(/\u00a0/g, ' ').toLowerCase(); return w.every(x => t.includes(x)); }), names = by(p => [p.name, p.kind, p.model, p.bin, DRAWERS.find(d => d[0] == p.bin)[1]]);
  return names.length ? names : by(p => [p.name, plain(p.what)]);
};
const ICON = {
  stop: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill="#d1121f"/><path d="M12 6.5v7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.5" fill="#fff"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 22.5 21h-21z" fill="#ffc61a" stroke="#1b1b1b" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="#1b1b1b" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.8" r="1.2" fill="#1b1b1b"/></svg>',
  none: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  find: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  x: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  back: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H5m6-7-7 7 7 7"/></svg>',
  plus: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
};
let toastT; function toast(msg, undo, word = 'Undo') { let t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button>${word}</button>` : ''}`; t.hidden = false; if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 15000 : 6000); }
async function copyAsk(b) { try { await navigator.clipboard.writeText(STOP.ask); toast('Copied. Paste it to your agent.'); } catch { const r = document.createRange(), e = b.parentElement.querySelector('.ask'); if (e) { r.selectNodeContents(e); getSelection().removeAllRanges(); getSelection().addRange(r); } toast('Select the text and copy it.'); } }
const counter = p => `<div class="count"><button data-count="-1" aria-label="One less">${ICON.minus}</button><output aria-live="polite"><b>${p.own}</b> owned</output><button data-count="1" aria-label="One more">${ICON.plus}</button></div>`;
function changeCount(p, d, redraw) { const o = p.own; p.own = Math.max(used(p), o + d); if (p.own == o) return toast(`${used(p)} in use. The count cannot be lower.`); redraw(); toast(`${p.name}: ${p.own} owned.`, () => { p.own = o; redraw(); }); }
document.addEventListener('keydown', e => { if ((e.key == 'Enter' || e.key == ' ') && e.target.matches?.('g[role=button]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
const sources = p => (p.src || []).map(k => SRC[k]);
