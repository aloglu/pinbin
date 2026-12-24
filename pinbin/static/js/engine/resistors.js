// The colour code of resistors.
import { BAND } from './drawing.js';

// ---- Resistor bands. 0 to 9 are the digits. 10 is gold and 11 is silver.
export const HUE = ['Black', 'Brown', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Violet', 'Grey', 'White', 'Gold', 'Silver'], HUEC = [...BAND, '#c9a03c', '#b4b8bc'];
export const TOL = { 1: 1, 2: 2, 5: .5, 6: .25, 7: .1, 10: 5, 11: 10 }, NB = '\u00a0';
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], E96 = Array.from({ length: 96 }, (_, i) => Math.round(100 * 10 ** (i / 96)));
export const bandJob = (n, i) => i == n - 1 ? 'tol' : i == n - 2 ? 'mul' : 'dig';
const pow = m => m == 10 ? -1 : m == 11 ? -2 : m;
export const bandOhm = v => { const n = v.length, d = +v.slice(0, n - 2).join(''), e = pow(v[n - 2]); return e < 0 ? d / 10 ** -e : d * 10 ** e; };
export const bandsFor = (ohm, n = 4) => { let k = n - 2, e = 0, v = ohm; while (Math.round(v) >= 10 ** k) { v /= 10; e++; } while (v < 10 ** (k - 1) - 1e-9) { v *= 10; e--; } return [...String(Math.round(v)).split('').map(Number), e == -1 ? 10 : e == -2 ? 11 : e, n == 4 ? 10 : 1]; };
export const bandCommon = v => { const d = +v.slice(0, -2).join(''); return v.length == 4 ? E24.includes(d) : E96.includes(d) || d % 10 == 0 && E24.includes(d / 10); };
// The same bands from the other end, when that is also a common value
export const bandBack = v => { const r = [...v].reverse(), n = r.length, o = r[0] > 0 && r.slice(0, -2).every(c => c < 10) && MUL[r[n - 2]] && TOL[r[n - 1]] && bandCommon(r) ? bandOhm(r) : 0; return o && o != bandOhm(v) ? o : 0; };
export const MUL = ['×1', '×10', '×100', '×1k', '×10k', '×100k', '×1M']; MUL[10] = '×0.1'; MUL[11] = '×0.01';
export const numOf = p => /number (\d+)/.exec(p.care)?.[1];
// Where the bands are in the picture, in millimetres from the middle
export const BANDX = { 4: [[-2.35, -1.75], [-1.2, -.7], [-.25, .25], [1.55, 2.05]], 5: [[-2.4, -1.85], [-1.3, -.88], [-.5, -.08], [.3, .72], [1.75, 2.25]] };
