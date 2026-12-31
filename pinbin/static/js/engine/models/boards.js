// 3D models of a project on the desk, from its plan: the loose boards, the parts in the breadboard, the wires and the USB cable. No part is named here. Each one comes from its record.
import { OWN3 } from './own-shape.js';
import { BREADS, PITCH, breadWith } from '../drawing.js';
import { BLACK, P, PLAN } from '../core.js';
import { DOTS } from '../dots.js';
import { PLUGS, bodyOf, flatWay, holeMm, inLed, inTo92, legsAt, seatOf, sideDir, socketOf } from '../fit.js';
import { FAM3 } from './families.js';
import { SOLDER3 } from './solder-board.js';

export const P3 = {}; // Where a named contact is in 3D
export function MORE3(K) {
  const { T, pi, std, gold, tin, steel, black, epoxy, pvc, mesh, group, round, plate, bx, cyl, lathe, tube, cable, print, ink, pinGeo, TOP, bread, lead, resBody, ledTop, dropAll } = K;
  const sockets = (g, at, y, h = 8.5) => { // One row of sockets: black walls with real, deep openings
    const [x, z] = at[0], n = at.length, w = n * 2.54, c = black(); bx(g, x - 1.27, y, z - 1.27, w, h - 5, 2.54, c, .1, .05); const y0 = y + h - 5;
    bx(g, x - 1.27, y0, z - 1.27, w, 5, .75, c, .05, .05); bx(g, x - 1.27, y0, z + .52, w, 5, .75, c, .05, .05); for (let i = 0; i <= n; i++) bx(g, x - 1.27 + i * 2.54 - (i ? .72 : 0) + (i && i < n ? .0 : 0), y0, z - 1.1, i && i < n ? 1.44 : .72, 5, 2.2, c, .05, .05);
  };
  // The TO-92 shape. d: how far down its legs go. up: how high its body is. s: the flat side looks to -z or +z. say: the letters on it
  const npn = (d, up, s, say) => { // s: the flat side looks to -z or +z
    const g = group(), a = .55, q = new T.Shape(); q.absarc(0, 0, 2.35, -a, pi + a); q.closePath(); const m = mesh(g, plate(q, 4.6, { curveSegments: 40, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }), epoxy(), 0, up, 0); m.rotation.y = s < 0 ? 0 : pi; const w = group(g, 0, up + 2.4, s * 1.34); const c = print(w, 4, 3.6, 0, k => { say.forEach((t, i) => ink(k, 2, 1.5 + i * 1.3, 1.05, t, '#a9acaf', 400)); }, 60); c.rotation.set(0, s < 0 ? pi : 0, 0); c.position.set(0, 0, 0);
    for (const x of [-1, 0, 1]) lead(g, [[x * 2.54, d, 0], [x * 2.54, .6, 0], [x * 1.27, 2.4, 0], [x * 1.27, up + .4, 0]], tin(), .24); return g; };
  const plug = (kind = 'B') => { // Its body ends at x = 0, the metal goes on to the right, and the cable starts at the left
    const g = group(), { metal: [w, h, l], body: [a, b, c], front, wire } = PLUGS[kind]; bx(g, -.5, -h / 2, -w / 2, l + .5, h, w, steel(), kind == 'C' ? h / 2 - .05 : .2, .1);
    bx(g, -c, -b / 2, -a / 2, c, b, a, std('#1c1d1f', .5), 2, .9); lathe(g, [[wire + .1, 0], [wire + 1.1, 0], [wire + .6, 6], [wire + .1, 9], [0, 9]], black(), 0, 0, 0, 24).rotation.z = pi / 2; g.children.at(-1).position.set(-c, 0, 0); g.userData = { front, back: -c - 7, wire }; return g; };
  // ---- Wires. A jumper wire has a black sleeve at each end. A socket end has an opening and no metal pin. dir: [dx, dz] if the sleeve lies flat along an edge.
  const sleeve = (g, x, y, z, hollow, dir) => {
    const s = group(g, x, y, z);
    if (dir) { if (dir[0]) s.rotation.z = -dir[0] * pi / 2; else s.rotation.x = dir[1] * pi / 2; }
    const y0 = dir && hollow ? -5.2 : .1; // A flat socket slides back over the pin of the part
    bx(s, -1.24, y0, -1.24, 2.48, 14, 2.48, black(), .15, .1);
    if (hollow) bx(s, -.7, y0 - .06, -.7, 1.4, .2, 1.4, std('#0a0b0c', .9), .05, .02);
    else mesh(s, pinGeo(7), gold(), 0, -3, 0);
  };
  const coat = c => pvc(c == BLACK ? '#17181a' : c);
  const jumper = (w, a, b, way, hollow, dir) => { // a, b: the points where the ends meet the surface. way: the line it takes when the first end lies flat, seen from above. hollow: 'a' or 'b' if that end is a socket. dir: [dx, dz] if end a lies flat
    const g = group(), m = coat(w.c); g.userData.paint = coat; sleeve(g, ...b, hollow == 'b'); const t = [b[0], b[1] + 14, b[2]], d = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (way) { bx(g, a[0] - 7.1, a[1] - 1.24, a[2] - 1.24, 14, 2.48, 2.48, black(), .15, .1); const L = 10 + d * .12, l = way, n = l.length, up = l.map((q, i) => i < 2 ? a[1] + i * .5 : i == n - 1 ? t[1] + 4 : i == n - 2 ? t[1] + L * .75 : a[1] + 2 + (t[1] + L * .8 - a[1] - 2) * (i - 1) / (n - 3)); cable(g, [...l.map((q, i) => [q[0], up[i], q[1]]), [b[0], t[1] - .6, b[2]]], .72, m); return g; }
    sleeve(g, ...a, hollow == 'a', dir);
    if (dir) { const back = hollow == 'a' ? 8.5 : 13.8, s = [a[0] + dir[0] * back, a[1], a[2] + dir[1] * back], s1 = [s[0] + dir[0] * 4, s[1] + .6, s[2] + dir[1] * 4], L = 8 + d * .14, top = Math.max(s1[1], t[1]) + L * .8, u = (b[0] - s1[0]) * .18, v = (b[2] - s1[2]) * .18; cable(g, [s, s1, [s1[0] + dir[0] * 4 + u, s1[1] + (top - s1[1]) * .45, s1[2] + dir[1] * 4 + v], [(s1[0] + t[0]) / 2, top, (s1[2] + t[2]) / 2], [t[0] - u, t[1] + L * .7, t[2] - v], [t[0], t[1] + 4, t[2]], [t[0], t[1] - .6, t[2]]], .72, m); return g; }
    const s = [a[0], a[1] + 14, a[2]], L = 8 + d * .16, u = (b[0] - a[0]) * .16, v = (b[2] - a[2]) * .16; cable(g, [[s[0], s[1] - .6, s[2]], [s[0], s[1] + 4, s[2]], [s[0] + u, s[1] + L * .75, s[2] + v], [(s[0] + t[0]) / 2, Math.max(s[1], t[1]) + L, (s[2] + t[2]) / 2], [t[0] - u, t[1] + L * .75, t[2] - v], [t[0], t[1] + 4, t[2]], [t[0], t[1] - .6, t[2]]], .72, m); return g;
  };
  const link = (w, a, b) => { const g = group(); g.userData.paint = coat; const y = a[1] + 1.5; tube(g, [[a[0], a[1] - 3, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], a[1] - 3, b[2]]], .3, tin(), 1.1); tube(g, [[a[0], a[1] + .25, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], a[1] + .25, b[2]]], .62, coat(w.c), 1.1); return g; };
  // ---- Parts as they stand in a breadboard. The first leg is at 0, 0, and the holes are at y 0. A ready-made model knows how it stands. Every other model says it, in its field stand.
  const own = OWN3({ ...K, sockets });
  const dash = (v, l) => { const o = group(); resBody(o, v, 0, 0, 0); lead(o, [[-l / 2, -4.5, 0], [-l / 2, 0, 0], [l / 2, 0, 0], [l / 2, -4.5, 0]]); o.position.set(l / 2, 1.5, 0); return o; };
  const P1 = PITCH, P2 = PITCH / 2, light = c => { const g = group(); ledTop(g, c[0], P2, 5, 0); for (const x of [0, P1]) lead(g, [[x, -3, 0], [x, 5.6, 0]], tin(), .25); return g; };
  const block = (o, p) => { const g = group(), m = std('#3a3f44', .6), up = o.f.tall || 6; for (const s of bodyOf(o.f, p.span)) s.w ? bx(g, s.x - s.w / 2, .4, s.y - s.h / 2, s.w, up, s.h, m, Math.min(.5, s.w / 3, s.h / 3), .2) : s.a[0] == s.b[0] ? cyl(g, s.a[0], .4, s.a[1], s.r, up, m) : bx(g, s.a[0] - s.r, .4, s.a[1] - s.r, s.b[0] - s.a[0] + 2 * s.r, 2 * s.r, 2 * s.r, m, .2, .1); for (const [, x, y] of legsAt(o.f, { x: 0, y: 0, turn: 0, span: p.span })) lead(g, [[x * P1, -4, y * P1], [x * P1, 1, y * P1]], tin(), .3); return g; };
  const standOf = (o, p) => {
    const [is, d] = o.p.m3 || []; if (is == 'data' && d.stand) return own.standing(d, d.stand.items); if (is == 'res' && o.f.body == 'rod') return dash(d, p.span * P1);
    if (inLed(o)) return light(d); if (inTo92(o)) { const g = npn(-4, 3.6, flatWay(o), o.p.m3.slice(1)); g.position.set(o.f.legs[1][1] * P1, 0, o.f.legs[1][2] * P1); return g; }
    return block(o, p); // Pinbin does not know how it stands, so this shows its true outline as a plain block
  };
  // Letters on a screen of 5 by 8 dots for each place. s: how the record describes the screen. l: the text of each line
  const letters = (s, l) => {
    const g = group(), [w, h] = s.size, px = 20, c = document.createElement('canvas'), k = c.getContext('2d'), G = k.createLinearGradient(w, 0, 0, 0); c.width = w * px; c.height = h * px; k.scale(px, px); s.glow.forEach((q, i, a) => G.addColorStop([0, .35, 1][a.length < 3 ? i * 2 : i], q)); k.fillStyle = G; k.fillRect(0, 0, w, h);
    for (let r = 0; r < s.rows; r++) for (let i = 0; i < s.cols; i++) { const d = DOTS[l[r]?.[i]] || DOTS[' '], x = s.first[0] + i * s.step[0], y = s.first[1] + r * s.step[1]; for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) { k.fillStyle = d[a] >> b & 1 ? '#f4f8ff' : '#ffffff12'; k.fillRect(x + a * .6, y + b * .7, .55, .65); } }
    const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const a = mesh(g, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: x, toneMapped: false }), s.at[0] + w / 2, s.at[2], s.at[1] + h / 2); a.rotation.x = -pi / 2; a.castShadow = a.receiveShadow = false; g.userData.lit = 1; return g;
  };
  // ---- A whole project on the desk, from its plan
  function desk(pr) {
    const g = group(), it = [], put = (k, id, o) => { o.userData = { ...o.userData, k, id }; g.add(o); it.push(o); return o; }, F = Object.fromEntries(Object.entries(pr.loose).map(([m, id]) => [m, (pr.cast[id] || pr.main).f])), M = pr.main;
    P3[pr.id] = k => { const [x, z] = pr.point(k); return [x, k[1] == '.' ? F[k[0]].high[0] + F[k[0]].high[1] : TOP, z]; };
    for (const [id, x] of [['bread', pr.grid.left], ...pr.grid.two ? [['bread2', BREADS.half.W]] : []]) { const table = bread(pr.grid.two ? breadWith(BREADS.half, pr.grid.railOrder) : pr.grid).g; table.position.x = x; put('obj', id, table).userData.holes = 1; }
    if (M.f.seat) { // A main board with pins stands in the breadboard
      const f = M.f, at = pr.plan.place[M.id], [x, z] = holeMm(at.x, at.y), q = group(), d = P[M.id].m3?.[0] == 'data' && P[M.id].m3[1], l = d && seatOf(d, f); q.position.set(x, TOP, z); q.rotation.y = -f.turns[0] * pi / 2; q.add(l ? own.standing(d, l) : block({ f }, { span: 0 })); put('obj', M.id, q);
    }
    for (const [m, id] of Object.entries(pr.loose)) { // Loose boards, with their corner at the place that their record names
      const f = F[m], [x, z] = pr.moved({ f }), d = P[pr.cast[id]?.part || id].m3?.[1], s = d?.items ? own.standing(d, d.stand?.items || [{ is: 'self' }]) : slab(f); s.position.set(x, f.high[0], z); put('obj', id, s).userData.holes = +(m == 'U');
      if (f.shows && pr.screen) { const on = letters(f.shows, pr.screen); on.position.copy(s.position); put('obj', id + ':on', on); } // What shows only while the power is on
    }
    for (const o of Object.values(pr.cast)) if (!o.f.mark) { const at = pr.plan.place[o.id], q = group(), [x, z] = holeMm(at.x, at.y); q.position.set(x, TOP, z); q.rotation.y = -at.turn * pi / 2; q.add(standOf(o, at)); put('obj', o.id, q); }
    { const [ux, uz, up] = pr.usb, y0 = up + (M.f.seat ? TOP : 0), q = group(), p = plug(socketOf(M.f)), { front, back, wire } = p.userData; p.position.set(ux - front, y0, uz); q.add(p); const x = p.position.x + back, z = p.position.z; cable(q, [[x + 4, y0, z], [x - 14, 6, z + 2], [x - 50, 2.6, z + 30], [x - 110, 2.6, z + 44], [x - 220, 2.6, z + 30]], wire, std('#1c1d1f', .55)); put('obj', 'usb', q); }
    const hollowEnd = (w, end) => w.k == 'mf' && w[end][1] == '.' && F[w[end][0]]?.wire == 'mf';
    pr.wires().forEach(w => { const a = P3[pr.id](w.a), b = P3[pr.id](w.b), dir = w.a[1] == '.' ? sideDir(F[w.a[0]], w.a.slice(2)) : null; put('wire', w.id, w.k == 'link' ? link(w, a, b) : jumper(w, a, b, pr.path(w), hollowEnd(w, 'a') ? 'a' : hollowEnd(w, 'b') ? 'b' : w.k == 'mf' ? 'a' : '', dir)); });
    const [x, y, w, h] = pr.box; return { g, it, fam: pr.id, max: 1.5, view: [-.13, .56], focus: [x + 1, 0, y + 4, x + w - 1, 24, y + h + 2] };
  }
  const slab = f => { const g = group(); bx(g, 0, -1.6, 0, f.size[0], 1.6, f.size[1], std('#3a3f44', .6)); return g; }; // A board without a model
  const soldered = SOLDER3({ ...K, own, sockets, npn });
  return {
    data: own.data, family: FAM3({ ...K, sockets, npn, plug, link }),
    project: k => { const id = /^project (\S+)/.exec(k)?.[1] || k, pr = PLAN[id]; return pr?.solder ? soldered(pr) : pr?.made ? desk(pr) : null; }, // The key of a project names its version too, so a new layout gets a new model
  };
}
