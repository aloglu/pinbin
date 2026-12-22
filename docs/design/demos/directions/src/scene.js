// The Parking helper wiring. Every wire end is a named contact. All positions are in the breadboard’s millimetres.
const SONAR_AT = [hole('a15')[0] + 1.27 - 18.69, -35], PICO_AT = [2.5, 37.5];
const SPIN = { Vcc: 0, Trig: 1, Echo: 2, Gnd: 3 };
const contact = k => k.startsWith('S.') ? [SONAR_AT[0] + 18.69 + SPIN[k.slice(2)] * 2.54, SONAR_AT[1] + 26.2] : hole(k);
const picoHole = n => n <= 20 ? 'c' + n : 'h' + (41 - n);
const BLACK = '#22262a', RED = '#d8322b', BLUE = '#2a6fd0', YEL = '#f0b81c';
const wires = fix => [
  { id: 'g1', a: 'S.Gnd', b: 'tn29', c: BLACK, t: 'Sensor ground', A: 'Gnd on the sensor', B: 'the − line, hole 29', why: 'It is the way back for the electricity that the sensor uses.' },
  { id: 'g2', a: 'j3', b: 'tn3', c: BLACK, t: 'Pico ground', A: 'Pico GND, pin 38', B: 'the − line, hole 3', why: 'It turns the whole − line into ground. Every black wire can then use any hole in that line.' },
  { id: 'g4', a: 'a18', b: 'bn18', c: BLACK, t: 'Lower ground line', A: 'Pico GND, pin 18', B: 'the lower − line, hole 18', why: 'It does the same for the lower − line, near the LED.' },
  { id: 'g3', a: 'a25', b: 'bn25', c: BLACK, t: 'LED ground', A: 'the short LED leg, hole a25', B: 'the lower − line, hole 25', why: 'It is the way back for the electricity that goes through the LED.' },
  ...(fix ? [{ id: 'g5', a: 'j28', b: 'tn28', c: BLACK, t: 'Resistor ground', A: 'the 2 kΩ resistor, hole j28', B: 'the − line, hole 28', why: 'It connects the two resistors to ground. Without this wire, they do not bring the voltage down.' }] : []),
  { id: 's1', a: 'S.Trig', b: 'j19', c: BLUE, t: 'Trig', A: 'Trig on the sensor', B: 'Pico GP17, pin 22', why: 'The Pico uses this wire to tell the sensor: measure now.' },
  fix ? { id: 's2', a: 'S.Echo', b: 'j27', c: YEL, t: 'Echo', A: 'Echo on the sensor', B: 'the 1 kΩ resistor, hole j27', why: 'The sensor answers with 5 V. The answer goes into the resistors first, not straight into the Pico.' }
    : { id: 's2', a: 'S.Echo', b: 'j20', c: YEL, t: 'Echo', A: 'Echo on the sensor', B: 'Pico GP16, pin 21', why: 'The sensor answers with 5 V through this wire. A Pico pin can take only about 3.8 V, so this wire can break the Pico.', stop: 1 },
  ...(fix ? [{ id: 's3', a: 'i20', b: 'i23', c: YEL, t: 'Lowered Echo', A: 'the point between the resistors, hole i23', B: 'Pico GP16, pin 21', why: 'The answer continues to the Pico here. It is now about 3.3 V, and the Pico can take that.' }] : []),
  { id: 'p1', a: 'j1', b: 'tp1', c: RED, t: '5 V supply', A: 'Pico VBUS, pin 40', B: 'the + line, hole 1', why: 'The Pico gets 5 V from the USB cable. This wire passes it on to the whole + line, where other parts can use it.' },
  { id: 'p2', a: 'S.Vcc', b: 'tp13', c: RED, t: 'Sensor power', A: 'Vcc on the sensor', B: 'the + line, hole 13', why: 'It takes 5 V from the + line to the sensor.' },
];
const seats = fix => [ // Legs of parts that sit in holes
  ...PINS.pico.map(p => ['pico', picoHole(p.n)]), ['led', 'b24'], ['led', 'b25'], ['r330', 'a20'], ['r330', 'a24'],
  ...(fix ? [['r1000', 'h23'], ['r1000', 'h27'], ['r2000', 'f23'], ['r2000', 'f28']] : [])];
const BOX = [-3, -37, 90, 92.5];
function wirePath(w) {
  const [x1, y1] = contact(w.a), [x2, y2] = contact(w.b), S = w.a.startsWith('S.');
  if (S) { const d = y2 - y1; return `M${n2(x1)} ${n2(y1)}C${n2(x1)} ${n2(y1 + d * .55)} ${n2(x2)} ${n2(y2 - d * .75)} ${n2(x2)} ${n2(y2)}`; }
  const b = Math.abs(x2 - x1) > 1 ? [0, -1.2] : [1.1, 0];
  return `M${n2(x1)} ${n2(y1)}Q${n2((x1 + x2) / 2 + b[0])} ${n2((y1 + y2) / 2 + b[1])} ${n2(x2)} ${n2(y2)}`;
}
const resAt = (o, a, b) => { const [x1, y] = hole(a), [x2] = hole(b); return L(`M${n2(x1)} ${n2(y)}H${n2(x2)}`, '#a9aeb3', .55) + `<g transform="translate(${n2((x1 + x2) / 2)} ${n2(y)})">${resistor(o)}</g>`; };
// on: ids to show clearly. Everything else fades. sel: the chosen wire.
function sceneArt(fix, on, sel, gone = []) {
  const lit = on && on.length ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '';
  const [lx, ly] = hole('b24');
  let s = `<g class="${lit ? 'half' : ''}">${breadboard()}</g>`;
  s += `<g class="${cl('pico')} thing" transform="translate(${PICO_AT}) rotate(-90)">${draw('pico')}</g>`;
  s += `<g class="${gone.includes('sonar') ? 'gone' : lit && !on.some(i => ['s1', 's2', 'p2', 'g1', 'sonar'].includes(i)) ? 'dim' : ''} thing" transform="translate(${SONAR_AT.map(n2)})">${draw('sonar')}</g>`;
  s += `<g class="${cl('r330')}">${resAt(330, 'a20', 'a24')}</g><g class="${cl('led')}">${L(`M${n2(lx)} ${n2(ly)}V${n2(ly - 4)}M${n2(lx + PITCH)} ${n2(ly)}V${n2(ly - 4)}`, '#a9aeb3', .55)}<g transform="translate(${n2(lx - 1.73)} ${n2(ly - 9)})">${ledHead('#ef3b2f', '#c4201a')}</g></g>`;
  if (fix) s += `<g class="${cl('r1000')}">${resAt(1000, 'h23', 'h27')}</g><g class="${cl('r2000')}">${resAt(2000, 'f23', 'f28')}</g>`;
  s += wires(fix).map(w => {
    const d = wirePath(w), ends = [w.a, w.b].map((k, i) => { const [x, y] = contact(k); return k[1] == '.' ? R(x - 1.05, y - 3.4, 2.1, 6, '#1d2022', .3) : C(x, y, .95, '#1d2022') + C(x, y, .4, w.c == BLACK ? '#777' : w.c); }).join('');
    return `<g class="wire ${cl(w.id)} ${sel == w.id ? 'sel' : ''}" data-w="${w.id}" tabindex="0" role="button" aria-label="${w.t} wire: ${w.A} to ${w.B}"><path d="${d}" class="halo"/><path class="sh2" d="${d}" transform="translate(.5 .8)"/>${L(d, w.c == BLACK ? '#000' : '#0005', 1.75)}${L(d, w.c, 1.35)}${L(d, '#fff', .3, 'opacity=".45" transform="translate(-.2 -.25)"')}${ends}<path d="${d}" class="hit"/></g>`;
  }).join('');
  if (!fix && !gone.includes('s2')) { const o = 3, k = o * .414, x = 48.7, y = -.2; s += `<g class="oct ${lit && !lit.has('s2') ? 'dim' : ''}" data-w="s2" transform="translate(${x} ${y})"><path d="M${-k} ${-o}H${k}L${o} ${-k}V${k}L${k} ${o}H${-k}L${-o} ${k}V${-k}Z" fill="#d1121f" stroke="#fff" stroke-width=".6"/>${R(-.45, -1.8, .9, 2.2, '#fff', .3)}${C(0, 1.4, .5, '#fff')}</g>`; }
  return s;
}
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
let toastT; function toast(msg, undo) { let t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; t.hidden = false; if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 15000 : 6000); }
async function copyAsk(b) { try { await navigator.clipboard.writeText(STOP.ask); toast('Copied. Paste it to your agent.'); } catch { const r = document.createRange(), e = b.parentElement.querySelector('.ask'); if (e) { r.selectNodeContents(e); getSelection().removeAllRanges(); getSelection().addRange(r); } toast('Select the text and copy it.'); } }
const counter = p => `<div class="count"><button data-count="-1" aria-label="One less">${ICON.minus}</button><output aria-live="polite"><b>${p.own}</b> owned</output><button data-count="1" aria-label="One more">${ICON.plus}</button></div>`;
function changeCount(p, d, redraw) { const o = p.own; p.own = Math.max(used(p), o + d); if (p.own == o) return toast(`${used(p)} in use. The count cannot be lower.`); redraw(); toast(`${p.name}: ${p.own} owned.`, () => { p.own = o; redraw(); }); }
document.addEventListener('keydown', e => { if ((e.key == 'Enter' || e.key == ' ') && e.target.matches?.('g[role=button]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
const sources = p => (p.src || []).map(k => SRC[k]);
