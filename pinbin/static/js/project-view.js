// The picture of a project: its 3D model or its flat drawing, with rings and names at the chosen place.
// Pinbin shows the chosen holes, wire or part from close by. If the person moves the view, it stays there until they press Reset.
import { ST } from './state.js';
import { n2, onRight } from './engine/drawing.js';
import { P, PLAN, cap0, needsOf } from './engine/core.js';
import { esc } from './text.js';
import { $, $$, small } from './dom.js';
import { plugAt, voltSay } from './engine/fit.js';
import { P3 } from './engine/models/boards.js';
import { sideDir } from './engine/fit.js';
import { M3, stopModels } from './engine/models/index.js';
import { flatSteps, recordOf } from './projects.js';
import { LEFT0, SIDES, VIEW, clamp, empty, is3, isFlat, room, settleFlat, soon, tools, view } from './part-view.js';
import { air } from './details.js';
import { pick } from './actions.js';
import { HIGH, endOf, placeNames } from './place-names.js';

const LIFT = 14, LEAST = 50; // Millimeters: how high a part or a wire hangs above its holes, and how much height stays in view
const TURNS = [-.12, -.34, .3, -.6, .6]; // How the board can turn for a wire, the usual one first. A wire that runs from front to back covers its own hole at the usual one
const big = (pr, id) => id == 'usb' || /:on$/.test(id) || pr.base.includes(id); // Too big to come close to
let aimed = '', chosen0 = ''; // What the view was made for, and what was chosen then

export const planNow = () => ST.cur?.[0] == 'project' ? PLAN[ST.cur[1]] : null;
export const stepNow = () => { const pr = planNow(); return pr && ST.sel?.[0] == 'step' ? flatSteps(pr)[ST.sel[1]] : null; };
export function wireNow() {
  const pr = planNow(), [k, i] = ST.sel || [];
  if (!pr) return null;
  const id = k == 'wire' ? pr.wires()[i]?.id : k == 'step' ? flatSteps(pr)[i]?.wire : null;
  return id ? pr.wires().find(w => w.id == id) : null;
}
const wireNames = (pr, w) => [w.a, w.b].map((k, i) => endName(pr, k) + (w.pins?.[i] ? ' · ' + w.pins[i] : '')); // The hole, and the name that stands at the pin next to it
export const endName = (pr, k) => typeof k != 'string' ? '' : pr.show?.(k) || (/^[tb][np]/.test(k) ? (k[1] == 'n' ? '−' : '+') + ' line' + (pr.grid?.two ? onRight(k) ? ' (right)' : ' (left)' : '') + (k[1] == 'p' && pr.need?.pows?.length > 1 ? `, ${voltSay(pr.need.pows[+(k[0] == 'b')])}` : '') : k.replace(/^[UL]\./, ''));

const riseNow = () => !planNow()?.solder && !!stepNow()?.wire; // A step shows the wire above its empty holes. On a board for solder, a wire lies on its way and a dark board hides a dark wire, so there it stays in its place and the board gets lighter
function goneAt(pr, i) { // What is not there yet at this step. Unplugging takes the cable away again.
  const S = flatSteps(pr), all = new Set(S.flatMap(s => s.on)), now = new Set(pr.base);
  for (const s of S.slice(0, i + 1)) { if (/^Unplug/.test(s.t)) now.delete('usb'); (s.off || []).forEach(x => now.delete(x)); s.on.forEach(x => now.add(x)); }
  return [...all].filter(x => !now.has(x));
}
const withBoards = (pr, ids) => ids.flatMap(id => { const w = pr.wires().find(x => x.id == id); return w ? [id, ...[w.a, w.b].flatMap(k => k[1] == '.' && pr.loose?.[k[0]] || []), ...w.pin && !pr.loose.U ? [pr.main.id] : []] : [id]; });
function litNow() { // [what stays clear, or null for everything; what is not there yet]
  const pr = planNow(), [k, i] = ST.sel || [];
  if (!pr) return [null, []];
  if (k == 'wire') return [withBoards(pr, [pr.wires()[i].id]), []];
  if (k == 'obj') return [pr.obj?.[i] || [i], []];
  if (k == 'chk') return [pr.checks()[i][3], []];
  if (k == 'help') return [pr.help()[i][2], []];
  if (k == 'var') return [pr.variants.find(v => v.id == ST.v[pr.id]).on, []];
  if (k == 'step') { const S = flatSteps(pr), s = S[i], W = pr.wires().map(w => w.id); return [riseNow() ? [s.wire, ...new Set([...pr.base, ...S.flatMap(s => s.on)])].filter(id => id == s.wire || !W.includes(id)) : s.on.length ? s.wire ? withBoards(pr, s.on) : s.on : s.pts ? [] : null, goneAt(pr, i)]; } // The person counts holes for a wire, so the board and the parts stay clear
  return [null, []];
}
const screensOf = pr => pr.screens || []; // The loose boards that are not the main board
const screenOn = () => { const [k, i] = ST.sel || []; return k == 'step' ? !goneAt(planNow(), i).includes('usb') : !k || k == 'obj' && !!screensOf(planNow()).includes(i); }; // The screen is dark until the cable is in
const sideNow = pr => { // Which side the chosen thing is on. null: it does not matter
  const [k, i] = ST.sel || [], w = wireNow();
  if (w) return w.under ?? null;
  if (k == 'step') return flatSteps(pr)[i].under ?? null;
  const l = ['obj', 'chk', 'help', 'var'].includes(k) && litNow()[0];
  return l?.length ? l.every(id => pr.wires().find(x => x.id == id)?.under) : null;
};
const boardNow = pr => { // Which board the chosen thing belongs to, or 'all' for the whole assembly
  if (!pr.boards) return null;
  const [k, i] = ST.sel || [];
  if (k == 'step') return flatSteps(pr)[i]?.board || 'all';
  if (k == 'wire') return pr.wires()[i]?.board || 'all';
  if (k == 'obj' && pr.boards.some(b => b.id == i)) return i;
  const l = ['obj', 'chk', 'help', 'var'].includes(k) && litNow()[0];
  if (!l?.length) return 'all';
  const bs = new Set();
  for (const id of l) {
    if (pr.boards.some(b => b.id == id)) bs.add(id);
    else if (pr.cast?.[id]) { if (pr.cast[id].boardId) bs.add(pr.cast[id].boardId); else return 'all'; }
    else { const w = pr.wires().find(x => x.id == id); if (w) { if (w.board && w.board != 'all') bs.add(w.board); else return 'all'; } }
  }
  return bs.size == 1 ? [...bs][0] : 'all';
};

const inScope = (pr, k) => !pr.boards || pr.scope() == 'all' || Array.isArray(k) || pr.cast?.[k.slice(0, k.indexOf('.'))]?.boardId == pr.scope();
const wireInScope = (pr, w) => !pr.boards || pr.scope() == 'all' || w.board == pr.scope();
const idInScope = (pr, id) => !pr.boards || pr.scope() == 'all' || id == pr.scope() || pr.cast?.[id]?.boardId == pr.scope() || pr.wires().find(x => x.id == id)?.board == pr.scope();

// ---- Where the view goes
function nearNow(pr) { // The contacts and the things to look at
  const w = wireNow(), s = stepNow(), l = (litNow()[0] || []).filter(id => idInScope(pr, id)), few = (riseNow() ? [s.wire] : l).filter(id => !big(pr, id));
  const wOk = w && wireInScope(pr, w), pts = wOk ? [w.a, w.b] : (s?.pts || []).filter(k => inScope(pr, k)), from = s?.path && (!pr.boards || !s.board || s.board == pr.scope()) ? [s.path.from] : [];
  return { pts, from, ids: few.length > 6 ? [] : few.length ? few : l.length == 1 && [pr.main?.id, ...pr.base.slice(1)].includes(l[0]) ? l : [], plug: s && !riseNow() && pr.main?.f.seat && l.includes('usb') ? plugAt(pr.main.f, pr.usb) : null }; // plug: the end of the USB cable belongs to this step. The rest of the cable is too long
}
const focusNow = pr => { const { pts, ids } = nearNow(pr); return pts.length ? pts.map(k => M3.V(...P3[pr.id](k))) : ids.map(M3.mid).filter(Boolean); };
function aim(pr) {
  const { pts, from, ids, plug } = nearNow(pr), [a, p] = riseNow() ? [TURNS[0], .42] : stepNow()?.lift ? [-.3, .98] : M3.cur.view, look = ST.side ? [Math.PI - a, Math.PI - p] : [a, p], ps = [];
  if (!pts.length && !ids.length) return { view: look, min: 0 };
  for (const k of [...pts, ...from]) { const [x, y, z] = P3[pr.id](k); for (const d of [-6, 6]) ps.push(M3.V(x + d, y, z), M3.V(x, y, z + d)); }
  for (const [x, z] of plug || []) ps.push(M3.V(x, M3.TOP + pr.usb[2], z));
  if (riseNow()) ps.push(...M3.points(ids[0]));
  const b = new M3.T.Box3();
  if (!riseNow()) M3.cur.it.filter(o => o.visible && ids.includes(o.userData.id)).forEach(o => b.expandByObject(o));
  if (!b.isEmpty()) for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) ps.push(M3.V(x, y, z));
  const w = { ps, view: look, min: LEAST * (small() ? 1 : 1.5), pad: (small() ? [22, 22, 22, 46] : [60, 56, 60, 64]).map((v, i) => i == 2 ? v + room() : v) };
  if (!riseNow() || isFlat()) return w;
  const at = pts.map(k => M3.V(...P3[pr.id](k))), own = [ids[0], pr.base[0], ...pts.map(k => k[1] == '.' && pr.loose?.[k[0]])], [best, over] = M3.clearest(w, TURNS, at, ids[0], litNow()[0].filter(id => !own.includes(id))), main = id => id == pr.main?.id;
  M3.dim(over.filter(id => !main(id)), over.filter(main), at); // A part in front of a hole becomes glass. The main board stays clear, because the person reads the names on it, and only gets an opening
  return best;
}
function spotOf(pr, [x, y]) { // Where a place in mm is in the flat drawing, in pixels
  const [a, b, w, h] = pr.box, W = view.clientWidth - room(), H = view.clientHeight, s = Math.min(W / w, H / h);
  return [VIEW.x + VIEW.k * ((W - w * s) / 2 + (x - a) * s), VIEW.y + VIEW.k * ((H - h * s) / 2 + (y - b) * s)];
}
const flatPoint = (pr, k, dx = 0, dy = 0) => { const [x, y] = pr.point(k); return spotOf(pr, [x + dx, y + dy]); }; // The same for a contact
function flatBox(pr) { // The same things in the flat drawing: [left, top, right, bottom] in pixels, before it gets bigger
  const { pts, from, ids, plug } = nearNow(pr), o = view.getBoundingClientRect(), q = [...pts, ...from].flatMap(k => [flatPoint(pr, k, -6, -6), flatPoint(pr, k, 6, 6)]);
  if (ids.length && plug) q.push(...plug.map(p => spotOf(pr, p)));
  for (const e of $$('#flat [data-w],#flat [data-k=obj]')) {
    const b = ids.includes(e.dataset.w || e.dataset.i) && e.getBoundingClientRect();
    if (b?.width) q.push([b.left - o.left, b.top - o.top], [b.right - o.left, b.bottom - o.top]);
  }
  if (!q.length) return null;
  const x = q.map(p => (p[0] - VIEW.x) / VIEW.k), y = q.map(p => (p[1] - VIEW.y) / VIEW.k);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}
const flatSees = pr => nearNow(pr).pts.every(k => { const [x, y] = flatPoint(pr, k); return x > 8 && x < view.clientWidth - 8 - room() && y > 8 && y < view.clientHeight - 8; });
function flatAim(pr) {
  const W = view.clientWidth, H = view.clientHeight;
  settleFlat();
  const b = flatBox(pr);
  if (!b) Object.assign(VIEW, { x: 0, y: 0, k: 1 });
  else {
    const most = H / Math.min((W - room()) / pr.box[2], H / pr.box[3]) / LEAST, k = clamp(Math.min((W - 50 - room()) / (b[2] - b[0]), (H - 80) / (b[3] - b[1]), most), 1, 8);
    Object.assign(VIEW, { k, x: (W - room()) / 2 - (b[0] + b[2]) / 2 * k, y: H / 2 - (b[1] + b[3]) / 2 * k });
  }
  settleFlat();
}

// ---- Showing it
// fresh: true for a new page, 'turn' when only the side changed, 'side' for another way of looking
export function showProject(pr, fresh) {
  ST.shown = pr;
  const flat = isFlat(), chosen = JSON.stringify([ST.cur, ST.sel, ST.v]), moved = chosen != chosen0;
  chosen0 = chosen;
  if (pr.boards && (fresh === true || moved && fresh != 'board')) ST.board[pr.id] = boardNow(pr) || 'all';
  const two = !!pr.two;
  if (fresh === true) { Object.assign(VIEW, { x: 0, y: 0, k: 1, moved: false, turned: false, face: 'top' }); ST.side = 0; }
  if (!two) { ST.side = 0; if (VIEW.face == 'bottom') VIEW.face = 'top'; }
  if (moved && flat) { // A side view hides holes, so a new choice shows the top or the bottom again
    const s = sideNow(pr);
    if (s !== null && two) VIEW.face = s ? 'bottom' : 'top'; else if (VIEW.face != 'bottom' || !two) VIEW.face = 'top';
    ST.side = +(VIEW.face == 'bottom');
  }
  $$('#mode button').forEach(b => { b.hidden = b.dataset.mode == 'photo'; });
  $('#mode').hidden = ST.models == 'none'; $('#tool').hidden = false; $('#blank').hidden = $('#photo').hidden = $('#undrawn').hidden = true;
  $('#flat').hidden = false; view.classList.remove('ph');
  $('#boards').hidden = !pr.boards;
  if (pr.boards) {
    const curB = pr.scope();
    $('#boards').innerHTML = [{ id: 'all', name: 'All' }, ...pr.boards].map(b => `<button data-board="${esc(b.id)}" data-bold="${esc(b.name)}" aria-pressed="${curB == b.id}">${esc(b.name)}</button>`).join('');
  }
  $('#sides').hidden = !flat || ST.models == 'none';
  if (flat) $('#sides').innerHTML = SIDES.map(s => `<button data-side="${s}" data-bold="${cap0(s)}" aria-pressed="${VIEW.face == s}">${cap0(s)}</button>`).join('');
  $('#turn').hidden = !two || flat && ST.models != 'none';
  const W = view.clientWidth, H = view.clientHeight;
  if (!W || !H) return;

  const from = flat && !(VIEW.face == 'top' || VIEW.face == 'bottom' && two) ? VIEW.face : null;
  if (ST.models == 'coming' && (!flat || from)) { chosen0 = ''; return empty(); }
  let d3 = !!M3 && (!flat || !!from);
  if (d3 && soon(pr, pr.key3?.() || pr.id, () => showProject(pr, fresh || !VIEW.moved))) { chosen0 = ''; return; }
  if (d3) {
    let [on, gone] = litNow();
    if (pr.screen) { const l = screensOf(pr); if (!screenOn()) gone = [...gone, ...l.map(i => i + ':on')]; if (on) on = [...on, ...l.filter(i => on.includes(i)).map(i => i + ':on')]; }
    const rise = riseNow(), up = rise ? from ? null : [stepNow().wire] : stepNow()?.lift;
    d3 = M3.show(view, pr.key3?.() || pr.id, { side: from, lit: on, gone, glass: rise, up: up && { on: up, by: LIFT }, over: sceneNames, pad: (small() ? [4, 6, 0, 6] : [16, 20, 10, 16]).map((v, i) => (i == 2 ? v + room() : v) + air(W - room(), H)[i] / 2) });
    if (!d3) stopModels();
  }
  view.classList.toggle('d3', d3);
  if (!d3) view.classList.remove('soon');
  $$('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode == (d3 && !from ? '3d' : 'flat')));
  view.setAttribute('aria-label', `${pr.name}. ${d3 && !from ? '3D model. Arrow keys turn it.' : `Flat drawing, ${VIEW.face}.`} Plus and minus change the size.`);
  if (two && moved && !flat) { const s = sideNow(pr); if (s !== null) ST.side = +s; else if (d3 && M3.cur.moved) ST.side = +M3.under(); }
  if (!d3) {
    M3?.rest(); // A 3D picture that still waits would put its own rings over the flat drawing
    const [on, gone] = litNow();
    ST.drawnFlat = pr;
    $('#flat').innerHTML = `<svg class="art" viewBox="${pr.box.map(n2).join(' ')}" style="padding-right:${room()}px" role="img" aria-label="Wiring of ${esc(pr.name)}">${pr.flat(on, gone, wireNow()?.id, screenOn() ? pr.screen : null)}</svg>`;
    if (moved && VIEW.moved && !flatSees(pr)) VIEW.moved = false;
    return VIEW.moved ? settleFlat() : flatAim(pr);
  }
  const c = M3.cur;
  if (c.moved) { // Never leave the chosen thing outside the picture
    if (!from && two && !!ST.side != M3.under()) M3.over2();
    const f = focusNow(pr);
    if (moved && f.length && !M3.sees(f, 1)) c.moved = 0;
  }
  const sig = JSON.stringify([chosen, ST.side, ST.board?.[pr.id] || '', from, W, H]), w = aim(pr);
  if (sig != aimed || !c.want || fresh == 'reset') M3.look(w, !fresh || fresh == 'turn' || fresh == 'board' || fresh == 'reset'); else c.want = w;
  aimed = sig;
}

// ---- Rings and names
// Each of these gives names with their usual places: { t: the words, at: the point, w: the width, box, end: where the line ends }. Then place-names.js looks for faults
function nameTag(x, y, t, o = {}) { // o.dir: to the left (-1) or right (1). o.low: below the point. o.on: this many pixels to the right, because the name next to it had no room
  const w = t.length * 8.6 + 16, by = o.low ? Math.min(view.clientHeight - 32, y + 22) : Math.max(4, y - 44), l0 = LEFT0, bx = clamp(x - w / 2 + (o.dir || 0) * (w / 2 + 14) + (o.on || 0), l0, Math.max(l0, view.clientWidth - w - 6 - room()));
  return { t, at: [x, y], w, box: [bx, by], end: [bx + w / 2, o.low ? by : by + HIGH] };
}
let last = null; // The names of the picture before this one: { sig, off: for each name, how far its box is from its point, now: the same, but on its way there }
function tags(l, px, legs, avoid) { // The names in their places. While somebody moves the view, each name stays with its point as long as it can, and then it slides to a better place
  l.forEach((p, i) => { p.id = p.t + ' ' + l.slice(0, i).filter(q => q.t == p.t).length; }); // Both ends of a wire can have the same name
  const moved = px ? M3.cur.moved : VIEW.moved; if (moved) l = l.filter(({ at: [x, y] }) => x > LEFT0 && y > 0 && x < view.clientWidth - room() && y < view.clientHeight); // The name of a hole outside the picture would only be in the way
  if (!l.length) return '';
  const sig = JSON.stringify([ST.cur, ST.sel, ST.v, ST.board?.[planNow()?.id] || '', !!px]), was = moved && last?.sig == sig ? last : null;
  const n = placeNames(l, [LEFT0, 4, view.clientWidth - 6 - room(), view.clientHeight - 4], { legs, avoid, was: was && l.map(p => was.off[p.id]) }), off = n.map(p => [p.b[0] - p.at[0], p.b[1] - p.at[1]]);
  const ease = was && !matchMedia('(prefers-reduced-motion: reduce)').matches, now = off.map((o, i) => o.map((v, j) => { const a = ease && was.now[n[i].id] ? was.now[n[i].id][j] : v; return Math.abs(v - a) < 1 ? v : a + (v - a) * .22; })), way = now.some((o, i) => o.some((v, j) => v != off[i][j]));
  const byId = a => Object.fromEntries(n.map((p, i) => [p.id, a[i]])), next = last = { sig, off: { ...was?.off, ...byId(off) }, now: byId(now) }; if (way) requestAnimationFrame(() => { if (last == next) px ? M3.draw() : sceneNames(); });
  return n.map((p, i) => {
    const b = [p.at[0] + now[i][0], p.at[1] + now[i][1], p.w], [u, v] = way ? endOf(p.at, b) : p.e, d = `M${n2(p.at[0])} ${n2(p.at[1])}L${n2(u)} ${n2(v)}`;
    return `<g class="tag"><path class="hl" d="${d}"/><path d="${d}"/><rect x="${n2(b[0])}" y="${n2(b[1])}" width="${n2(p.w)}" height="${HIGH}"/><text x="${n2(b[0] + p.w / 2)}" y="${n2(b[1] + 19.5)}" text-anchor="middle">${esc(p.t)}</text></g>`;
  }).join('');
}
function pairOn(q, n, dir) { // Two names next to each other at an edge of the view: both move by what one of them has too little
  if (!dir(0)) return 0; const w = i => n[i].length * 8.6 + 16, l = dir(0) < 0 ? 0 : 1; return Math.min(0, view.clientWidth - 6 - room() - w(1 - l) - q[1 - l][0] - 14) || Math.max(0, LEFT0 - q[l][0] + 14 + w(l));
}
// Names of many holes. The front row has its names below. A row behind it has them at the side, or above in the flat drawing, so that no line crosses a hole.
function nameTags(q, n, flat, side) { // side: 1 or -1 puts the names of a column of holes on one side
  const W = view.clientWidth, H = view.clientHeight, o = q.map((p, i) => ({ x: p[0], y: p[1], t: n[i], w: n[i].length * 8.6 + 14 }));
  const low = Math.max(...o.map(p => p.y)), left = Math.min(...o.map(p => p.x)), right = Math.max(...o.map(p => p.x));
  const s = [];
  const put = (p, x, y, ex, ey) => {
    y = clamp(y, 4, H - 32); x = clamp(x, LEFT0, Math.max(LEFT0, W - 6 - room() - p.w));
    s.push({ t: p.t, at: [p.x, p.y], w: p.w, box: [x, y], end: [ex, ey] });
  };
  const spread = (l, at, size, gap) => { // Next to each other, as close to their points as they fit
    let e = -1e9;
    for (const p of l) { p.at = Math.max(p[at] - size(p) / 2, e); e = p.at + size(p) + gap; }
    const d = l.reduce((a, p) => a + p.at + size(p) / 2 - p[at], 0) / l.length;
    for (const p of l) p.at -= d;
  };
  const row = (l, y, ey) => { l.sort((a, b) => a.x - b.x); spread(l, 'x', p => p.w, 6); const more = l.length ? Math.max(0, LEFT0 - l[0].at) : 0; for (const p of l) p.at += more; for (const p of l) put(p, p.at, y, p.at + p.w / 2, ey); };
  const stack = (l, toLeft) => {
    const top = Math.min(...l.map(p => p.y)) - 14;
    l.sort((a, b) => side ? a.y - b.y : toLeft ? a.x - b.x : b.x - a.x);
    if (side) spread(l, 'y', () => 28, 4);
    l.forEach((p, i) => { const y = clamp(side ? p.at : top + i * 34, 4, H - 32), x = toLeft ? Math.max(LEFT0, left - 34 - p.w) : Math.min(W - 6 - room() - p.w, right + 34); put(p, x, y, toLeft ? x + p.w : x, y + 14); });
  };
  if (side) { stack(o, side < 0); return s; }
  const back = o.filter(p => low - p.y > 34), top = Math.min(...back.map(p => p.y));
  row(o.filter(p => low - p.y <= 34), low + 26, low + 28);
  if (!back.length) return s;
  if (flat) row(back, top - 54, top - 28);
  else if (right - left > 120) { const m = (left + right) / 2, l = back.filter(p => p.x < m), r = back.filter(p => p.x >= m); if (l.length) stack(l, true); if (r.length) stack(r, false); }
  else stack(back, left > 38 + Math.max(...back.map(p => p.w)));
  return s;
}

const boxesOf = tags => [...tags.matchAll(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g)].map(m => m.slice(1).map(Number));
const linesOf = tags => [...tags.matchAll(/<path d="M(\S+) (\S+)L(\S+) (\S+)"/g)].flatMap(m => { const [a, b, c, d] = m.slice(1).map(Number); return [.2, .4, .6, .8].map(f => [a + (c - a) * f, b + (d - b) * f]); }); // Some points on the line of each name
// The place for the words at the counted holes, such as 2 down. They stay at their usual place, unless they cover a name there. On a small screen, a place near another hole of the way can be free
export function freePlace(usual, holes, w, names, points) { // points: what the words can cover only if there is no other place
  const W = view.clientWidth, H = view.clientHeight, fit = ([x, y]) => [clamp(x, LEFT0, W - w - 6 - room()), clamp(y, 4, H - 26)], shared = (a, b, c, d) => Math.max(0, Math.min(a + b, c + d) - Math.max(a, c));
  const covers = ([x, y]) => names.reduce((n, [u, v, b, h]) => n + shared(x, w, u, b) * shared(y, 24, v, h), 0), near = ([x, y]) => [...points, ...holes].reduce((n, h) => n + shared(x, w, h[0] - 6, 12) * shared(y, 24, h[1] - 6, 12), 0);
  const at = fit(usual); if (!covers(at)) return at;
  const l = holes.flatMap(([x, y]) => [[x + 22, y - 12], [x - w - 22, y - 12], [x - w / 2, y + 14], [x - w / 2, y - 38]]).map(fit), cost = l.map(p => 100 * covers(p) + near(p) + Math.hypot(p[0] - at[0], p[1] - at[1]) / 10);
  return l[cost.indexOf(Math.min(...cost))];
}

export function sceneNames(px) { // px: from a 3D point to pixels. Without it, the flat drawing is on.
  const pr = planNow();
  if (!pr) return;
  const w = wireNow(), s = stepNow(), W = view.clientWidth, H = view.clientHeight;
  const at = px ? (k, dx = 0, dz = 0, dy = 0) => { const [x, y, z] = P3[pr.id](k); return px(M3.V(x + dx, y + dy, z + dz)); } : (k, dx, dz) => flatPoint(pr, k, dx, dz);
  const way = l => 'M' + l.map(p => p.slice(0, 2).map(n2).join(' ')).join('L'), line = (d, c = '') => `<path class="hl ${c}" d="${d}"/><path class="${c}" d="${d}"/>`;
  const ring = (k, r = 1.15) => { // It lies on the board, but it never gets too small to see
    const c = at(k), ex = at(k, 1), ez = at(k, 0, 1), scale = Math.max(Math.hypot(ex[0] - c[0], ex[1] - c[1]), Math.hypot(ez[0] - c[0], ez[1] - c[1])) || 1, R = Math.max(r, 6.5 / scale);
    return line(way(Array.from({ length: 20 }, (_, i) => at(k, R * Math.cos(i * Math.PI / 10), R * Math.sin(i * Math.PI / 10)))) + 'Z', k[1] == '.' || pr.solder ? 'dk' : 'lt');
  };
  let out = '';
  if (w && wireInScope(pr, w)) {
    const a = at(w.a), b = at(w.b), d = a[0] < b[0] ? -1 : 1, two = wireNames(pr, w), on = Math.abs(a[1] - b[1]) < 34 ? pairOn([a, b], two, i => i ? -d : d) : 0, r = w.k && w.k != 'link' ? 1.9 : 1.25;
    const flatEnd = k => k == w.a && k[1] == '.' && (pr.path(w) || sideDir((pr.cast[pr.loose[k[0]]] || pr.main)?.f, k.slice(2)));
    const rise = px && !isFlat() && riseNow(), dipOf = k => w.k == 'link' ? 3 : flatEnd(k) ? 1.24 : w.k == 'mf' && k[1] == '.' && pr.need?.wire(k) == 'mf' ? 0 : 6.5, hang = rise ? [w.a, w.b].map(k => [at(k, 0, 0, LIFT - dipOf(k)), at(k)]) : [], names = tags([nameTag(a[0], a[1], two[0], { dir: d, on, low: rise }), nameTag(b[0], b[1], two[1], { dir: -d, on, low: rise })], px, hang, rise && M3.points(w.id).map(px));
    out = `<g class="rg">${hang.map(l => line(way(l), 'th')).join('')}</g>` + names + `<g class="rg">${ring(w.a, r)}${ring(w.b, r)}</g>`;
  } else if (s?.pts) {
    const pts = s.pts.filter(k => inScope(pr, k));
    if (pts.length) {
      const up = !!s.lift, q = pts.map(k => at(k)), n = pts.map(k => endName(pr, k)), c = (!pr.boards || !s.board || s.board == pr.scope()) ? s.path : null, under = px ? M3.under() : ST.side;
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]), wide = Math.max(...xs) - Math.min(...xs), tall = Math.max(...ys) - Math.min(...ys), pair = q.length == 2;
      const column = up && wide < 60 && wide < tall && (pair || wide < 30) && (tall < 90 || !pair), side = Math.max(...xs) > W - 190 || c?.dc < 0 ? -1 : 1;
      const dir = i => !pair || !(wide < 130 || px && c?.dr < 0) ? 0 : q[i][0] < q[1 - i][0] || q[i][0] == q[1 - i][0] && i == 0 ? -1 : 1;
      const legs = up && px ? pts.map(k => [at(k, 0, 0, LIFT - (s.dip || 3.2)), at(k)]) : [];
      const names = tags(new Set(n).size < n.length ? [] : column ? nameTags(q, n, !px, side) : q.length > 2 ? nameTags(q, n, !px) : q.map((p, i) => nameTag(p[0], p[1], n[i], { low: up && (px || !(c?.dr < 0)), dir: dir(i), on: pair && pairOn(q, n, dir) })), px, legs);
      let count = '', say = '';
      if (c && !under) { // Count along the rows from a hole that is easy to find
        const [fc, fr] = c.from, tr = c.to[1], holes = [...Array.from({ length: Math.abs(c.dr) + 1 }, (_, i) => [fc, fr + i * Math.sign(c.dr)]), ...Array.from({ length: Math.abs(c.dc) }, (_, i) => [fc + (i + 1) * Math.sign(c.dc), tr])].map(h => at(h));
        const words1 = [c.dr && `${Math.abs(c.dr)} ${c.dr < 0 ? 'up' : 'down'}`, c.dc && `${Math.abs(c.dc)} ${c.dc < 0 ? 'left' : 'right'}`].filter(Boolean).join(', '), p = holes[Math.round(Math.abs(c.dr || c.dc) / 2)];
        const tw = words1.length * 8.2 + 12, dx = c.dr ? c.dc < 0 ? 12 : -tw - 12 : -tw / 2, [x, y] = freePlace([p[0] + dx, p[1] + (c.dr ? -12 : names ? -38 : 14)], holes, tw, boxesOf(names), [...q, ...linesOf(names), ...legs.flatMap(([[a, b], [c, d]]) => [0, .3, .6].map(f => [a + (c - a) * f, b + (d - b) * f]))]); // Not on the legs that hang above the holes, and not on a line to a name
        count = line(way(holes), 'th') + holes.slice(0, -1).map((h, i) => `<circle cx="${n2(h[0])}" cy="${n2(h[1])}" r="${i ? 3.2 : 5.5}"/>`).join('');
        say = `<g class="tag"><rect x="${n2(x)}" y="${n2(y)}" width="${n2(tw)}" height="24"/><text x="${n2(x + tw / 2)}" y="${n2(y + 17)}" text-anchor="middle">${words1}</text></g>`;
      }
      count += legs.map(([a, b]) => line(way([a, b]), 'th') + `<circle cx="${n2(b[0])}" cy="${n2(b[1])}" r="2.6"/>`).join('');
      out = names + `<g class="rg">${count}${pts.map(k => ring(k)).join('')}</g>` + say;
    }
  }
  $('#over').innerHTML = out;
  tools();
}

// ---- Moving it, and going back
const homeSide = () => { const pr = planNow(); return pr ? +(sideNow(pr) ?? 0) : 0; };
const homeBoard = () => { const pr = planNow(); return pr?.boards ? (boardNow(pr) || 'all') : null; };
export const sceneAtHome = () => { const pr = planNow(); return (!pr.boards || pr.scope() == homeBoard()) && (isFlat() && !$('#sides').hidden ? VIEW.face == (homeSide() && pr.two ? 'bottom' : 'top') : !pr.two || !!ST.side == !!homeSide()) && !(is3() ? M3.cur.moved : VIEW.moved); }; // Is this the view that Pinbin chose?
// Reset goes back to the view that Pinbin chose for the open step or thing
export function resetScene() { if (!sceneAtHome()) refocus(); }
function refocus() {
  const pr = planNow();
  if (pr.boards) ST.board[pr.id] = homeBoard();
  ST.side = pr.two ? homeSide() : 0;
  Object.assign(VIEW, { face: ST.side ? 'bottom' : 'top', moved: false });
  if (isFlat()) return showProject(pr, 'reset');
  if (!is3()) { Object.assign(VIEW, { x: 0, y: 0, k: 1 }); return showProject(pr, 'reset'); }
  M3.cur.moved = 0; showProject(pr, 'reset');
}
export function sceneBoard(b) {
  const pr = planNow();
  if (!pr?.boards) return;
  ST.board[pr.id] = b;
  if (b == 'all') ST.side = 0;
  Object.assign(VIEW, { face: b == 'all' ? 'top' : (ST.side ? 'bottom' : 'top'), x: 0, y: 0, k: 1, moved: false });
  showProject(pr, 'board');
}
export function turnScene() {
  const pr = planNow();
  if (!is3()) { ST.side = +!ST.side; return showProject(pr, 'turn'); }
  if (!M3.cur.moved) { ST.side = +!ST.side; M3.look(aim(pr), true); } else { M3.over2(true); ST.side = +M3.under(); }
}
export function sceneMode(m) {
  const pr = planNow();
  if (pr.two && is3() && !isFlat()) ST.side = +M3.under();
  VIEW.mode = m;
  if (isFlat()) VIEW.face = pr.two && ST.side ? 'bottom' : 'top';
  showProject(pr, 'side');
}
export function sceneSide(s) { VIEW.face = s; ST.side = +(s == 'bottom'); VIEW.moved = false; showProject(planNow(), 'turn'); }
export function tapScene(k, id) {
  const pr = planNow();
  if (k == 'wire') return pick('wire', pr.wires().findIndex(w => w.id == id));
  const o = recordOf(pr, id);
  if (P[o]) pick('obj', needsOf(pr).some(n => n[0] == o) ? o : id);
}
