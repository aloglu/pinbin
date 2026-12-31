import { ST } from './state.js';
import { photoOf } from './rows.js';
import { ART, draw, n2 } from './engine/drawing.js';
import { PINS, cap0 } from './engine/core.js';
import { esc } from './text.js';
import { $, $$, small } from './dom.js';
import { M3, stopModels } from './engine/models/index.js';
import { FIND, FINDER, bandSay } from './resistor.js';
import { boardOf, stripsFlat, stripsOver } from './breadboard.js';
import { planNow, resetScene, sceneAtHome, sceneBoard, sceneMode, sceneNames, sceneSide, turnScene } from './project-view.js';
import { hull, placeBeside, spread, together } from './place-names.js';
import { ROOM, air, pinNow } from './details.js';

const stripeNames = xs => { const big = !small(); return spread(xs, FIND.v.map((c, i) => bandSay(FIND.v, i).length * (big ? 11.5 : 9.5) + (big ? 14 : 9)), 2, view.clientWidth - 2 - room()); };// The picture of a part: a 3D model, a flat drawing of each side, or a photo. All of them keep the chosen pin.
// The moves of the picture are here too, for parts and for projects. The picture of a project itself is in project-view.js.
export const FLAT = { mt: '#c9ccce', mh: '#c9ccce', can: '#cfd2d4', mesh: '#3c4043', blk: '#2b2e31' };

export const view = $('#view'), SIDES = ['top', 'bottom', 'front', 'back', 'left', 'right'];
export const VIEW = { mode: '3d', face: 'top', turned: false, x: 0, y: 0, k: 1, moved: false }; // x, y and k: where the flat picture is, and how big
export let HOT = []; // The part in the picture, and the labels on it that a tap can hit
let DOTS = []; // Screen positions of the drawn pins, so clicks hit the exact dot shown
export function nearPin(x, y, d) { let n = -1; DOTS.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; n = i; } }); return n; }

export const isFlat = () => VIEW.mode == 'flat', is3 = () => view.classList.contains('d3');
export const pinsOf = p => PINS[p.look] || p.pins || [];
const modesOf = p => [p.look && '3d', p.look && 'flat', p.photo && 'photo'].filter(Boolean);
const modeOf = p => { const l = modesOf(p); return l.includes(VIEW.mode) ? VIEW.mode : l[0] || ''; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const room = () => ROOM; // What the details cover at the right edge of the picture

// A model that is not made yet takes a moment. The words come first, and the picture follows.
let due = null;
export let next = 0;
export function empty() { // The person chose 3D, so a flat drawing must not come first and then go away again
  view.classList.remove('d3'); view.classList.add('soon'); M3?.rest(); // The model before this one draws no more
  $('#flat').innerHTML = $('#over').innerHTML = ''; ST.drawnFlat = null;
}
export function soon(it, key, show) { // true: not now
  if (M3.has(key) || due == key) { due = null; return false; }
  empty();
  if (!isFlat()) $$('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode == '3d')); // The buttons look as they will in a moment
  $('#reset').setAttribute('aria-disabled', !ST.sel);
  cancelAnimationFrame(next); // Two frames later, the browser has shown the words
  next = requestAnimationFrame(() => { next = requestAnimationFrame(() => setTimeout(() => { if (ST.shown == it && M3 && !M3.has(key)) { due = key; show(); } })); });
  return true;
}

export function showHoles(on) { // The metal in a breadboard shows best from straight above. Afterward, the picture is again as it was.
  if (on && !VIEW.back) Object.assign(VIEW, { back: VIEW.mode, mode: 'flat', face: 'top', x: 0, y: 0, k: 1, moved: false });
  else if (!on && VIEW.back) Object.assign(VIEW, { mode: VIEW.mode == 'flat' ? VIEW.back : VIEW.mode, back: '' });
}
export const stripNow = () => ST.sel?.[0] == 'strip' && boardOf(ST.shown) ? ST.sel[1] : -1;

export function showPart(p, fresh) {
  ST.shown = p;
  if (fresh) Object.assign(VIEW, { x: 0, y: 0, k: 1, moved: false, turned: false, face: p.face || 'top' });
  const mode = modeOf(p), l = modesOf(p), d2 = mode == 'flat';
  $$('#mode button').forEach(b => { b.hidden = !l.includes(b.dataset.mode); b.setAttribute('aria-pressed', b.dataset.mode == mode); });
  $('#mode').hidden = l.length < 2;
  $('#tool').hidden = !mode;
  $('#blank').hidden = !!mode;
  const img = $('#photo');
  img.hidden = mode != 'photo';
  if (mode == 'photo' && img.getAttribute('src') != photoOf(p)) { img.removeAttribute('src'); img.src = photoOf(p); } // First nothing, or the browser shows the last photo until the new one is here
  $('#flat').hidden = mode == 'photo' || !mode;
  $('#boards').hidden = true;
  $('#sides').hidden = !d2 || ST.models == 'none';
  if (d2) $('#sides').innerHTML = SIDES.map(s => `<button data-side="${s}" data-bold="${cap0(s)}" aria-pressed="${VIEW.face == s}">${cap0(s)}</button>`).join('');
  $('#undrawn').hidden = !(d2 && [p.undrawn].flat().includes(VIEW.face));
  $('#turn').hidden = mode != '3d' || !p.two || !M3;
  view.classList.toggle('ph', mode == 'photo'); view.classList.toggle('fr', p == FINDER);

  if (ST.models == 'coming' && (mode == '3d' || d2 && VIEW.face != 'top')) return empty();
  const W = view.clientWidth, H = view.clientHeight;
  let d3 = false;
  if (W && H && M3 && (mode == '3d' || d2 && VIEW.face != 'top')) {
    if (soon(p, p.look, () => showPart(p, fresh || !VIEW.moved))) return;
    const n = PINS[p.look]?.length || 0, thin = small(), pad = !$('#undrawn').hidden ? [14, 44, thin ? 74 : 90, 14] : n > 8 ? [thin ? 50 : 70, 14, thin ? 110 : 120, 18] : PINS[p.look]?.some(q => q.side == 't') ? [30, 60, 74, 60] : n && PINS[p.look][0].side == 'r' ? [16, 14, 136, 34] : n && PINS[p.look][0].side == 'l' ? [84, 14, PINS[p.look].some(q => q.side == 'r') ? 120 : 74, 34] : n ? [16, 14, 74, 72] : [40, 30, 90, 34];
    if (d2 && VIEW.face == 'bottom') [pad[0], pad[2]] = [Math.max(16, pad[2] - 58), Math.max(74, pad[0] + 58)]; // Seen from below, left and right change places. The buttons stay at the right
    const more = air(W - room(), H, n); pad[2] = Math.max(8, pad[2] - 58) + room(); if (thin) { pad[1] = Math.min(pad[1], 8); pad[3] = Math.min(pad[3], n > 8 ? 8 : 60); } more.forEach((m, i) => pad[i] += m); if (roles() && n > 8 && (!d2 || VIEW.face == 'bottom')) { pad[0] += 60; pad[2] += 60; }
    d3 = M3.show(view, p.look, { side: d2 ? VIEW.face : null, over: labels, pad, data: p.data });
    if (!d3) stopModels();
  }
  view.classList.toggle('d3', d3);
  if (!d3) view.classList.remove('soon'); // A model that was on its way is not needed any more
  const what = { '3d': d3 ? '3D model. Arrow keys turn it.' : 'Drawing.', flat: `Flat drawing, ${VIEW.face}.`, photo: 'Photo.', '': 'No picture yet.' }[mode];
  view.setAttribute('aria-label', `${p.name}. ${what}${mode ? ' Plus and minus change the size.' : ''}`);
  if (!W || !H || !mode) { $('#over').innerHTML = ''; return; }
  if (!d3) { if (mode != 'photo') figure(p); settleFlat(); }
}

const legsUnder = look => { const l = PINS[look] || []; return l[0]?.side == 'b' && ART[look][1] - Math.max(...l.map(q => q.y)) > 1.5; }; // The legs are below the part, so their names stand below the whole picture
// ---- The flat drawing with its pin names. When space is short, only the chosen pin has a name.
export function figure(p) {
  ST.drawnFlat = p;
  const all0 = view.clientWidth, cover = room(), W = all0 - cover, H = view.clientHeight, [w, h] = ART[p.look], pins = PINS[p.look] || [], below = pins[0]?.side == 'b', above = pins.some(q => q.side == 't');
  const beside = pins.length > 0 && !below && (pins[0].side == 'l' || pins.length > 8), chosen = pinNow(), down = below || pins.length > 8 ? [] : pins.filter(q => q.side == 'b').sort((a, b) => a.x - b.x); // A few names below a part that has the others beside it
  const thin = small(), showRo = roles() && pins.length > 8, [ax, ay] = air(W, H, pins.length);
  const roPad = showRo ? Math.max(60, Math.min(200, Math.max(0, ...pins.map(q => q.role ? chipW(q.name) + chipW(q.role) : 0)))) : 0;
  const mx = beside ? Math.max((thin ? 50 : 70) + ax, thin ? 50 : 70 + roPad) : (pins[0]?.side == 'r' ? 84 : 60) + ax, mb = (below || down.length ? 62 : thin ? 8 : 18) + ay, mt = (above ? 62 : thin ? 8 : 14) + ay, s = Math.min((W - 2 * mx) / w, (H - mt - mb) / h, p == FINDER ? 64 : Infinity);
  const x0 = (W - w * s) / 2, y0 = mt + Math.max(0, (H - mt - mb - h * s) / 2), pitch = 2.54 * s, all = !beside || pins.length <= 8 || pitch >= 16;
  const gap = above ? clamp(pitch * 2, 46, 64) : clamp(pitch * 2, 58, 96), mid = pins.reduce((a, q) => a + q.x, 0) / (pins.length || 1), own = p == FINDER && stripeNames(pins.map(q => x0 + q.x * s)), rowOf = q => pins.filter(p => p.side == q.side).sort((a, b) => a.x - b.x), by = y0 + (above || legsUnder(p.look) ? h : Math.max(0, ...pins.map(q => q.y))) * s + 26;
  const one = (q, i) => {
    if (q.under || q.inner && i != chosen) return [false, '']; // On the other side, or its name would cover another name
    const x = x0 + q.x * s, y = y0 + q.y * s, on = i == chosen, tw = q.name.length * 8.4 + 14;
    let line, box, text, touch, ro = '';
    if (below) {
      const row = rowOf(q), slot = row.map(p => Math.max(gap, p.name.length * 8.4 + 20)), sum = l => l.reduce((a, b) => a + b, 0), j = row.indexOf(q), cx = own ? own[i] : clamp(x0 + mid * s - sum(slot) / 2, 4, Math.max(4, W - 4 - sum(slot))) + sum(slot.slice(0, j)) + slot[j] / 2, bw = Math.max(gap - 8, tw), up = q.side == 't', ty = up ? y0 - 56 : by;
      line = up ? `M${x} ${y}V${ty + 44}L${cx} ${ty + 32}V${ty + 30}` : `M${x} ${y}V${by - 14}L${cx} ${by - 2}V${by}`; box = [cx - bw / 2, ty, bw, 30]; text = [cx, ty + 20, 'middle']; touch = up ? [cx - gap / 2, ty - 6, gap, y + 8 - ty] : [cx - gap / 2, y - 8, gap, by + 40 - y];
    } else if (down.includes(q)) {
      const ws = down.map(p => Math.max(gap, p.name.length * 8.4 + 20)), cx = spread(down.map(p => x0 + p.x * s), ws, 4, W - 4)[down.indexOf(q)], ty = y0 + h * s + 20;
      line = `M${x} ${y}V${ty - 10}L${cx} ${ty}`; box = [cx - tw / 2, ty, tw, 30]; text = [cx, ty + 20, 'middle']; touch = [cx - gap / 2, y, gap, ty + 34 - y];
    } else {
      const left = q.side == 'l', far = pins.length > 8 ? roles() ? 76 : 30 : 14, edge = left ? x0 : x0 + w * s, inset = left ? q.x : w - q.x;
      const outEdge = inset > 3.5 ? Math.max(14, far - 2 * s) : Math.max(14, far - inset * s);
      const e = pins.length > 8 ? left ? edge - outEdge : edge + outEdge : left ? x0 - 14 : x0 + w * s + 14;
      const few = pins.length <= 8 && pins.filter(p => p.side == q.side).sort((a, b) => a.y - b.y), near = few && few.length > 1 && Math.min(...few.slice(1).map((p, j) => p.y - few[j].y)) * s < 30;
      if (near) { // Close together: the names spread out, and their lines bend
        const t = y0 + few.reduce((a, p) => a + p.y, 0) / few.length * s + (few.indexOf(q) - (few.length - 1) / 2) * 34, k = left ? Math.max(tw + 2, e - 22) : Math.min(W - 2 - tw, e + 22);
        const k1 = left ? Math.max(k, LEFT0 + tw) : k; line = `M${x} ${y}H${e}L${k1} ${t}`; box = [left ? k1 - tw : k1, t - 14, tw, 28]; text = [k1 + (left ? -7 : 7), t + 5, left ? 'end' : 'start']; touch = [left ? 0 : W / 2, t - 17, W / 2, 34];
      } else {
        const bx = clamp(left ? e - tw : e, LEFT0, W - tw - 4), bh = all ? Math.min(26, pitch - 2) : 26, end = left ? bx + tw : bx;
        line = `M${x} ${y}H${end}`; box = [bx, y - bh / 2, tw, bh];
        text = [left ? end - 7 : end + 7, y + 5, left ? 'end' : 'start']; touch = [left ? 0 : W / 2, y - pitch / 2, W / 2, pitch];
        if (all) ro = roleBy(q, left, box);
      }
    }
    const rect = (c, r) => `<rect class="${c}" x="${n2(r[0])}" y="${n2(r[1])}" width="${n2(r[2])}" height="${n2(r[3])}"/>`;
    return [on, `<g class="pin ${on ? 'on' : ''}" data-k="pin" data-i="${i}">${all || on ? `<path d="${line}"/>${rect('bx', box)}<text x="${n2(text[0])}" y="${n2(text[1])}" text-anchor="${text[2]}">${esc(q.name)}</text>${ro}` : ''}${on || below ? `<circle cx="${n2(x)}" cy="${n2(y)}" r="${clamp(s * .7, 4, 7)}"/>` : ''}${rect('hz', touch)}</g>`];
  };
  $('#flat').innerHTML = `<svg class="art" viewBox="0 0 ${all0} ${H}" role="img" aria-label="${esc(p.name)}, seen from above"><g transform="translate(${x0} ${y0}) scale(${s})">${draw(p.look)}${stripNow() < 0 ? '' : stripsFlat(boardOf(p), stripNow())}</g>${pins.map(one).sort((a, b) => a[0] - b[0]).map(q => q[1]).join('')}</svg>`;
}

// ---- Names on the 3D model. px turns a 3D point into pixels.
const chipW = t => t.length * 8.4 + 14;
export const LEFT0 = 4; // Where a name can start at the left
const roles = () => view.clientWidth - room() > 900; // On a large picture, each pin also says what it does
const roleBy = (p, left, box) => roles() && p.role ? `<text class="ro" x="${n2(left ? box[0] - 8 : box[0] + box[2] + 8)}" y="${n2(box[1] + box[3] / 2 + 5)}" text-anchor="${left ? 'end' : 'start'}">${esc(p.role)}</text>` : '';
export function named(i, name, on, from, to, box, anchor) {
  HOT.push({ i, x: box[0], y: box[1] - 2, w: box[2], h: box[3] + 4 });
  return `<g class="pin ${on ? 'on' : ''}"><path d="M${n2(from[0])} ${n2(from[1])}L${n2(to[0])} ${n2(to[1])}"/><circle cx="${n2(from[0])}" cy="${n2(from[1])}" r="4.5"/><rect class="bx" x="${n2(box[0])}" y="${n2(box[1])}" width="${n2(box[2])}" height="${n2(box[3])}"/><text x="${n2(anchor ?? box[0] + box[2] / 2)}" y="${n2(box[1] + box[3] / 2 + 5)}" text-anchor="middle">${esc(name)}</text></g>`;
}

function rowBelow(q, names, chosen, end = 0, top) { // One name under (or above) each pin, or under the whole model
  const W = view.clientWidth, H = view.clientHeight, n = q.length, g = Math.min(62, (W - 6 - room()) / n), above = top !== undefined, pins = PINS[ST.shown.look] || [];
  const ro = roles() && pins.some(p => p.role) ? pins.map(p => p.role || '') : null;
  const wide = names.map((t, i) => Math.max(Math.min(54, g - 6), chipW(t), ro?.[i] ? chipW(ro[i]) : 0) + 10);
  const showRo = ro && wide.reduce((a, b) => a + b, 0) <= W - room() - 8;
  const slot = showRo ? wide : names.map(t => Math.max(Math.min(54, g - 6), chipW(t)) + 6), order = q.map((p, i) => i).sort((a, b) => q[a][0] - q[b][0]);
  const y = above ? Math.max(showRo ? 24 : 4, Math.min(top - 44, ...q.map(p => p[1] - 60))) : Math.min(H - (showRo ? 52 : 36), Math.max(end + 14, ...q.map(p => p[1] + 30)));
  const cx = spread(order.map(i => q[i][0]), order.map(i => slot[i]), LEFT0, Math.max(LEFT0 + 1, W - room() - 4));
  return order.map((i, j) => { const w = Math.max(Math.min(54, g - 6), chipW(names[i])), x = cx[j] - w / 2; return named(i, names[i], i == chosen, q[i], [cx[j], above ? y + 30 : y], [x, y, w, 30]) + (showRo && ro[i] ? `<text class="ro" x="${n2(cx[j])}" y="${n2(above ? y - 8 : y + 44)}" text-anchor="middle">${esc(ro[i])}</text>` : ''); }).join('');
}

export const around = px => { const { min: a, max: b } = M3.cur.box, l = [a.x, b.x].flatMap(x => [a.y, b.y].flatMap(y => [a.z, b.z].map(z => px(M3.V(x, y, z))))), xs = l.map(p => p[0]), ys = l.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }; // The place of the whole model on the screen
function underEach(q, names, chosen, end) { // The names of the stripes, on one line under the resistor
  const y = Math.min(view.clientHeight - 34, end + 10), at = q.map((p, i) => i).sort((a, b) => q[a][0] - q[b][0]), x = stripeNames(at.map(i => q[i][0]));
  return at.map((i, j) => named(i, names[i], i == chosen, q[i], [x[j], y + 2], [x[j] - 14, y, 28, 30])).join('');
}
const HULLS = new WeakMap(); // The outermost points of a model, so that each picture needs few of them
function outer(pts) {
  if (!HULLS.has(pts)) { const n = 240, best = new Set(); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), t = i * 2.39996, d = M3.V(r * Math.cos(t), y, r * Math.sin(t)); best.add(pts.reduce((a, p) => p.dot(d) > a.dot(d) ? p : a)); } HULLS.set(pts, [...best]); }
  return HULLS.get(pts);
}
let LAST = {}; // The side where each name stood, so that a name does not jump to and fro while the model turns
function besideEach(q, names, chosen, px) { // Each name stands outside the model, on the side that is nearer to its pin
  const look = ST.shown.look, at = M3.pins(), wide = names.map(t => Math.max(34, chipW(t))), group = together(at.map(p => p.toArray()));
  if (q.length > 1 && new Set(group).size == 1) { // One row of close pins turned across the screen: put names below or above so lines never cross other pins
    const xs = q.map(p => p[0]), ys = q.map(p => p[1]), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
    const flat = LAST.look == look && M3.cur.moved && LAST.below ? dy <= dx * 1.3 : dx > dy * 1.3 && dx > 6;
    if (flat) { const [, top, , end] = around(px), midY = ys.reduce((a, y) => a + y, 0) / ys.length; LAST = { look, below: true }; return midY - top < end - midY && top > 50 ? rowBelow(q, names, chosen, 0, top) : rowBelow(q, names, chosen, end); }
  }
  const was = LAST.look == look && M3.cur.moved ? LAST.left : PINS[look].map(p => ({ l: true, r: false })[p.side]), l = placeBeside(q, wide, group, hull(outer(M3.cur.pts).map(px)), [LEFT0, 4, view.clientWidth - 4 - room(), view.clientHeight - 4], was); LAST = { look, left: l.map(p => p.left) };
  return l.map((p, i) => [i == chosen, named(i, names[i], i == chosen, q[i], p.end, [...p.at, wide[i], 30]) + roleBy(PINS[look][i], p.left, [...p.at, wide[i], 30])]).sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
}

function alongEdges(q, pins, chosen, px) { // Many pins on two edges: each name continues the line of its pin
  const W = view.clientWidth, bw = ART[ST.shown.look]?.[0] || 0, mp = M3.pins(), under = M3.under();
  const yOf = (p, i) => !under && p.through ? 0 : mp[i].y;
  const out = pins.map((p, i) => px(M3.V(p.x + (p.side == 'l' ? -4 : 4), yOf(p, i), p.y)));
  const gaps = ['l', 'r'].flatMap(side => { const ys = pins.map((p, i) => !p.under && !p.inner && p.side == side ? q[i][1] : null).filter(v => v !== null).sort((a, b) => a - b); return ys.slice(1).map((y, j) => y - ys[j]); });
  const gap = gaps.length ? Math.min(...gaps) : Math.abs(q[1][1] - q[0][1]), ref = pins.findIndex(p => !p.under && 'lr'.includes(p.side));
  const ri = ref >= 0 ? ref : 0, flat = Math.abs(out[ri][0] - q[ri][0]) / (Math.hypot(out[ri][0] - q[ri][0], out[ri][1] - q[ri][1]) || 1) > .6, all = gap >= 16 && flat;
  return pins.map((p, i) => {
    const on = i == chosen;
    if (p.under ? !on || !under : !on && (!all || p.inner || under && !p.through && p.z > .5)) return ''; // A pin on the back has its name only there; a top-only part hides on the back unless chosen
    const dx = out[i][0] - q[i][0], dy = out[i][1] - q[i][1], l = Math.hypot(dx, dy) || 1, far = roles() ? 76 : 30;
    const inset = p.side == 'l' ? p.x : bw - p.x, edgePt = bw && inset > 3.5 ? px(M3.V(p.side == 'l' ? 0 : bw, yOf(p, i), p.y)) : null;
    const past = edgePt ? Math.max(0, ((edgePt[0] - q[i][0]) * dx + (edgePt[1] - q[i][1]) * dy) / l) : 0;
    const e = [q[i][0] + dx / l * (past + far), q[i][1] + dy / l * (past + far)], w = chipW(p.name), h = on ? 28 : Math.min(24, gap - 2);
    const box = [clamp(dx < 0 ? e[0] - w : e[0], LEFT0, W - w - 4 - room()), e[1] - h / 2, w, h];
    return [on, named(i, p.name, on, q[i], e, box) + (all ? roleBy(p, dx < 0, box) : '')];
  }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
}

function twoRows(q, pins, chosen, px) { // Legs in two rows below the part. From above the part hides them, so only the chosen one has a name there.
  const W = view.clientWidth, H = view.clientHeight, one = i => named(i, pins[i].name, true, q[i], [q[i][0], q[i][1] + 22], [clamp(q[i][0] - chipW(pins[i].name) / 2, 2, W - room() - chipW(pins[i].name)), Math.min(H - 32, q[i][1] + 22), chipW(pins[i].name), 28]);
  if (!M3.under()) return chosen >= 0 ? one(chosen) : '';
  const rows = ['t', 'b'].map(s => pins.map((p, i) => i).filter(i => pins[i].side == s).sort((a, b) => q[a][0] - q[b][0])), mean = l => l.reduce((a, i) => a + q[i][1], 0) / l.length; if (mean(rows[0]) > mean(rows[1])) rows.reverse();
  const [, top, , end] = around(px), step = rows.flatMap(l => l.slice(1).map((i, j) => Math.abs(q[i][0] - q[l[j]][0]))), g = Math.max(38, Math.min(62, step.length ? Math.min(...step) : 48));
  return rows.map((l, low) => { const y = low ? Math.min(H - 34, end + 16) : Math.max(4, top - 46), mid = l.reduce((a, i) => a + q[i][0], 0) / l.length; return l.map((i, j) => { const cx = mid + (j - (l.length - 1) / 2) * g; return named(i, pins[i].name, i == chosen, q[i], [cx, low ? y : y + 30], [cx - g / 2 + 3, y, g - 6, 30]); }).join(''); }).join('');
}

function labels(px) {
  if (modeOf(ST.shown) == 'photo' || isFlat() && VIEW.face == 'top') return; // The model finished after a tap on Flat or Photo
  const pins = PINS[ST.shown.look] || [], under = M3.under(), q = (M3.pins() || []).map((v, i) => px(!under && pins[i]?.through ? M3.V(v.x, 0, v.z) : v)), chosen = pinNow(), names = pins.map(p => p.name), side = isFlat() && !['top', 'bottom'].includes(VIEW.face);
  HOT = []; DOTS = q;
  let s = '';
  if (stripNow() >= 0 && !isFlat() && !M3.under()) { const b = boardOf(ST.shown), y = b.top + .02; s = stripsOver(b, stripNow(), (x, z) => px(M3.V(x, y, z))); }
  if (q.length && pins.length) {
    const xs = q.map(p => p[0]).sort((a, b) => a - b), apart = pins.length <= 8 && xs.every((x, i) => !i || x - xs[i - 1] > 14);
    if (side && ST.shown != FINDER) s = apart ? rowBelow(q, names, chosen) : chosen >= 0 ? named(chosen, names[chosen], true, q[chosen], [q[chosen][0], q[chosen][1] - 16], [q[chosen][0] - chipW(names[chosen]) / 2, q[chosen][1] - 46, chipW(names[chosen]), 30]) : '';
    else if (ST.shown == FINDER) s = underEach(q, names, chosen, around(px)[3]);
    else if (pins.every(p => p.side == 't' || p.side == 'b') && pins.some(p => p.side == 't') && pins.some(p => p.side == 'b')) s = twoRows(q, pins, chosen, px);
    else if (pins.length > 8) s = alongEdges(q, pins, chosen, px);
    else if (pins[0].side == 'b') { const xs = q.map(p => p[0]), ys = q.map(p => p[1]), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys); s = dy > dx * 1.3 && dy > 6 ? besideEach(q, names, chosen, px) : rowBelow(q, names, chosen, legsUnder(ST.shown.look) ? around(px)[3] : 0); }
    else s = besideEach(q, names, chosen, px);
  }
  if (ST.shown == FINDER && q.length) { const [, top, , end] = around(px), x = q.map(p => p[0]); q.forEach((p, i) => { const g = 1 / 0, a = Math.min(...x.map(v => v < p[0] ? (p[0] - v) / 2 : g), 30), b = Math.min(...x.map(v => v > p[0] ? (v - p[0]) / 2 : g), 30); HOT.push({ i, x: p[0] - a, y: top, w: a + b, h: end - top }); }); } // Each stripe can be pressed
  $('#over').innerHTML = s;
  tools();
}

// ---- Moving the picture
export function settleFlat() { // The flat drawing or the photo never leaves the view
  const pr = planNow();
  const W = view.clientWidth, H = view.clientHeight;
  VIEW.k = clamp(VIEW.k, 1, 8); VIEW.x = clamp(VIEW.x, W * (1 - VIEW.k), 0); VIEW.y = clamp(VIEW.y, H * (1 - VIEW.k), 0);
  const e = !pr && modeOf(ST.shown) == 'photo' ? $('#photo') : $('#flat svg');
  if (e) e.style.transform = VIEW.k == 1 ? '' : `translate(${VIEW.x}px,${VIEW.y}px) scale(${VIEW.k})`;
  if (pr) return sceneNames();
  $('#over').innerHTML = '';
  tools();
}
const atStart = () => planNow() ? sceneAtHome() : (is3() ? !M3.cur.moved : !VIEW.moved) && (!isFlat() || VIEW.face == (ST.shown.face || 'top')) && !VIEW.turned;
export const tools = () => { $('#fold').setAttribute('aria-pressed', !ST.shut); $('#reset').setAttribute('aria-disabled', atStart()); };

export function resetView() {
  if (planNow()) return resetScene();
  if (atStart()) return;
  Object.assign(VIEW, { x: 0, y: 0, k: 1, moved: false, turned: false, face: ST.shown.face || 'top' });
  showPart(ST.shown);
  if (is3()) M3.reset(true);
}
export function zoomBy(f, x = (view.clientWidth - room()) / 2, y = view.clientHeight / 2) {
  if (is3()) return M3.zoom(f, x, y);
  if (!planNow() && !modeOf(ST.shown)) return;
  const k = clamp(VIEW.k / f, 1, 8), r = k / VIEW.k;
  Object.assign(VIEW, { x: x - (x - VIEW.x) * r, y: y - (y - VIEW.y) * r, k, moved: k > 1 });
  settleFlat();
}
export function panBy(dx, dy) {
  if (is3()) return M3.pan(dx, dy);
  if (VIEW.k == 1) return;
  VIEW.x += dx; VIEW.y += dy; VIEW.moved = true; settleFlat();
}
export function setMode(m) { if (planNow()) return sceneMode(m); Object.assign(VIEW, { mode: m, x: 0, y: 0, k: 1, moved: false }); if ($('#photo')) $('#photo').style.transform = ''; showPart(ST.shown); }
export function setSide(s) {
  if (planNow()) sceneSide(s); else { Object.assign(VIEW, { face: s, x: 0, y: 0, k: 1, moved: false }); showPart(ST.shown); }
  $(`[data-side=${s}]`)?.focus({ preventScroll: true });
}
export function setBoard(b) {
  if (!planNow()) return;
  sceneBoard(b);
  $(`[data-board="${b}"]`)?.focus({ preventScroll: true });
}
export function turnOver() { if (planNow()) return turnScene(); M3.over2(true); VIEW.turned = M3.under(); tools(); }
