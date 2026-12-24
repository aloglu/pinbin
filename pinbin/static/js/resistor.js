// Find a resistor. Its stripes give its size, and its size gives its stripes, on one page. engine/resistors.js knows the colours and what they mean.
import { ART, L, R } from './engine/drawing.js';
import { P, PINS, cap0, cut, val } from './engine/core.js';
import { esc } from './text.js';
import { BANDX, HUE, HUEC, MUL, NB, TOL, bandBack, bandCommon, bandJob, bandOhm, bandsFor } from './engine/resistors.js';
import { row } from './rows.js';

export const FIND = { v: [2, 2, 0, 0, 1], typed: null }; // The stripes from left to right, and text in the size field that is not finished yet
export const FINDER = { id: 'find', name: 'Find a resistor', look: 'bands', what: '', care: '', get data() { return FIND.v; } };

const BAND4 = '#dcc091', BAND5 = '#79aecb'; // Resistors with four stripes are usually sand-coloured, and those with five are blue
ART.bands = [7.5, 2.9, () => L('M-40 1.45H48', '#a9aeb3', .55) + R(.5, .31, 6.5, 2.28, FIND.v.length == 5 ? BAND5 : BAND4, .8, 'class="ol"') + FIND.v.map((c, i) => { const [a, b] = BANDX[FIND.v.length][i]; return `<g data-k="pin" data-i="${i}">${R(a + 3.75, .33, b - a, 2.24, HUEC[c])}${R(a + 3.55, 0, b - a + .4, 2.9, '#000', 0, 'opacity="0"')}</g>`; }).join('')];
Object.defineProperty(PINS, 'bands', { enumerable: true, get: () => FIND.v.map((c, i) => { const [a, b] = BANDX[FIND.v.length][i]; return { n: i + 1, name: bandSay(FIND.v, i), x: (a + b) / 2 + 3.75, y: 2.6, side: 'b' }; }) });

export const bandSay = (v, i) => { const c = v[i], job = bandJob(v.length, i); return job == 'dig' ? String(c) : job == 'mul' ? MUL[c] : `±${TOL[c]}${NB}%`; };
export const huesFor = (v, i) => { const job = bandJob(v.length, i); return [0, 1, 2, 3, 4, 5, 6, 7, ...job == 'dig' ? [8, 9] : [10, 11]].map(c => [c, job == 'dig' ? c > 0 || i > 0 : !!(job == 'mul' ? MUL : TOL)[c]]); }; // Always ten places, so each colour keeps its own. The second value: can this stripe have the colour? The first digit is never 0.
const sameOhm = (a, b) => Math.abs(a - b) < b * 1e-6;

// “220 ohm”, “4.7k”, “4k7” and “1M” give a number of ohms. Anything else gives 0.
export function ohmsOf(text) {
  const t = text.trim().replace(/[\s\u00a0]+/g, '').replace(/,/g, '.').replace(/(ohms?|[Ω\u2126])?(resistors?)?$/i, '');
  const m = /^(\d+(?:\.\d+)?|\.\d+)([kKmMrR]?)$/.exec(t) || /^(\d+)([kKmMrR])(\d+)$/.exec(t);
  const ohm = m ? +(m[3] ? `${m[1]}.${m[3]}` : m[1]) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] || 1) : 0;
  return ohm >= 1 && ohm <= 1e7 ? +ohm.toPrecision(12) : 0;
}
export function findSize(ohm) { // New stripes for this size. The last stripe is no part of the size, so it stays.
  const old = FIND.v, v = bandsFor(ohm, old.length);
  FIND.v = sameOhm(bandOhm(v), ohm) ? v : bandsFor(ohm, 5); // Four stripes have room for two digits only
  if (FIND.v.length == old.length) FIND.v[old.length - 1] = old.at(-1);
}
export const findCount = n => { if (n != FIND.v.length) FIND.v = bandsFor(bandOhm(FIND.v), n); };
export const findHue = (i, c) => { FIND.v = FIND.v.map((x, j) => j == i ? c : x); };
export const findHash = () => 'find-resistor-' + bandOhm(FIND.v);
export const openFind = h => { const m = /^find-resistor-(\d+(?:\.\d+)?)$/.exec(h), ohm = m && ohmsOf(m[1]); FIND.typed = null; if (ohm && !sameOhm(bandOhm(FIND.v), ohm)) findSize(ohm); };

// ---- The parts of this size
export const ohmOf = p => p.m3?.[0] == 'res' ? bandOhm(p.m3[1]) : p.fit?.ohm || (/^resistor\b/i.test(p.name) ? ohmsOf(/([\d.,]+[\s\u00a0]*[kM]?)[\s\u00a0]*Ω/.exec(p.name)?.[1] || '') : 0);
export const isResistor = p => ohmOf(p) > 0 || /\bresistors\b/i.test(p.name); // One size, or a box with many
const ofSize = ohm => Object.values(P).filter(p => !p.ghost && ohmOf(p) && sameOhm(ohmOf(p), ohm)).sort((a, b) => b.owned - a.owned)[0];
const boxOfAll = () => Object.values(P).find(p => !p.ghost && isResistor(p) && !ohmOf(p) && (p.owned || p.count));
const ownSay = p => !p.count ? `You own ${p.owned || 'none'}.` : /^(some|about|a few|many|\d)/i.test(p.count) ? `You own ${cap0(p.count).replace(/^./, c => c.toLowerCase())}.` : `${p.count}.`;

export function readFind(i) {
  const v = FIND.v, ohm = bandOhm(v), p = ofSize(ohm), box = !p && boxOfAll();
  const colours = `<div class="hues" role="group" aria-label="Colour of stripe ${i + 1}">${huesFor(v, i).map(([c, can]) => `<button data-hue="${c}" aria-pressed="${v[i] == c}" ${can ? '' : 'disabled'}><i style="background:${HUEC[c]}"></i>${HUE[c]}</button>`).join('')}</div>`;
  const say = FIND.typed !== null && !ohmsOf(FIND.typed) && FIND.typed.trim() ? 'Pinbin cannot read this size. Write it as 220, 4.7k or 1M.'
    : !bandCommon(v) ? 'This is not a usual size. Look at the colours again.'
      : p ? '' : box ? `It has no page in Pinbin. Look in your ${cap0(box.name).replace(/^./, c => c.toLowerCase())}.` : 'Pinbin has no part of this size.';
  return {
    title: `${val(ohm, 'Ω')}. ${p ? esc(ownSay(p)) : ''}`.replace(/\. $/, ''),
    text: `${say ? `<p class="fs">${esc(say)}</p>` : ''}${colours}<p><small>Some colours look almost the same. Measure the resistor with your meter before you use it.</small></p>`,
    does: p || box ? `<button class="b k" data-go="part-${(p || box).id}">Open</button>` : '',
  };
}

export function findBody() {
  const v = FIND.v, ohm = bandOhm(v), back = bandBack(v), shown1 = FIND.typed ?? val(ohm, 'Ω').replace(/Ω$/, '').replace(NB, '');
  return `<ul><li class="r"><label class="n" for="f-size">Size</label><input id="f-size" data-size autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="12" value="${esc(shown1)}"><span aria-hidden="true">Ω</span></li>
    <li class="r"><span class="n" id="n-str">Number of stripes</span><span class="sgs" role="group" aria-labelledby="n-str">${[4, 5].map(n => `<button class="b sg" data-bands="${n}" aria-pressed="${v.length == n}">${n}</button>`).join('')}</span></li>
    ${v.map((c, i) => row('pin', i, `${i + 1}. ${HUE[c]}`, bandSay(v, i), `<i class="dot" style="background:${HUEC[c]}"></i>`)).join('')}
    ${back ? `<li><button class="r act" data-around><span class="n">From the other end</span><span class="v">${val(back, 'Ω')}</span></button></li>` : ''}</ul>`;
}

// The names stand under their stripes. If two of them are too close, they move apart as little as possible. xs: the stripes. ws: how wide the names are.
export function spread(xs, ws, from, to) {
  const x = [...xs];
  for (let k = 0; k < 60; k++) {
    for (let i = 1; i < x.length; i++) { const over1 = (ws[i - 1] + ws[i]) / 2 - (x[i] - x[i - 1]); if (over1 > 0) { x[i - 1] -= over1 / 2; x[i] += over1 / 2; } }
    x.forEach((v, i) => x[i] = Math.max(from + ws[i] / 2, Math.min(to - ws[i] / 2, v)));
  }
  return x;
}

// ---- The way to this page: from the search, and from each resistor
const FINDS = ['find', 'resistor', 'resistors', 'stripe', 'stripes', 'band', 'bands', 'colour', 'colours', 'color', 'colors', 'ohm', 'ohms'];
export function findFor(q) { // Which size, or 'any'. A number alone counts only if resistors have this size.
  const ohm = ohmsOf(q), bare = /^[\d.,\s]+$/.test(q), w = cut(q);
  if (ohm) return !bare || ohm >= 10 && [4, 5].some(n => bandCommon(bandsFor(ohm, n)) && sameOhm(bandOhm(bandsFor(ohm, n)), ohm)) ? ohm : 0;
  return w.length && w.every(x => x.length > 2 && FINDS.some(f => f.startsWith(x))) ? 'any' : 0;
}
