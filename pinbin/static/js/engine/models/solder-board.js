// 3D models of a project on a board that you solder, from its plan: the board, each part as it stands there, and the wires on its back. No part is named here. Each one comes from its record.
// y 0 is the side of the board with the parts. Each part is built around its first leg, and then turned to its place.
import { PITCH } from '../drawing.js';
import { BLACK } from '../core.js';
import { flatWay, inLed, inTo92, legsAt, lieOf, sideDir } from '../fit.js';
import { standsAt } from '../solder-drawing.js';
import { P3 } from './boards.js';
import { M3 } from './index.js';

export function SOLDER3(K) {
  const { own, T, V, pi, std, phy, mask, alu, steel, gold, black, solder, tin, mesh, group, round, plate, bx, cyl, lathe, many, tube, cable, joint, ring, holeAt, lead, resBody, ledTop, npn, sockets, sleeve } = K, P1 = PITCH, white = () => std('#f2f1ec', .42);
  let j0; const once = () => j0 ||= joint(.86), low = (g, x, z, d = 3) => mesh(g, new T.CylinderGeometry(.26, .26, d, 8), tin(), x, -d / 2 + .2, z), drop = (g, x, z) => { const m = mesh(g, once(), solder(), x, -1.6, z); m.rotation.x = pi; m.userData.drop = 1; return m; }; // drop: the solder at a leg, on the back
  const legs2 = (g, l, y = 1.2) => l.forEach(([x, z]) => { lead(g, [[x, -2.8, z], [x, y, z]], tin(), .27); drop(g, x, z); });

  // ---- The board and its parts. l: the places of the legs, in millimeters from the first one
  const board = b => { const g = group(), [w, h] = b.size, s = round(-w / 2, -h / 2, w, h, .5), hs = []; b.posts.forEach(([x, z]) => holeAt(s, x, z, 1.05)); mesh(g, plate(s, 1.6), mask('#0b5540'), 0, -1.6, 0); for (let c = 1; c <= b.cols; c++) for (let r = 1; r <= b.rows; r++) hs.push([(c - (b.cols + 1) / 2) * P1, 0, (r - (b.rows + 1) / 2) * P1]); for (const y of [.002, -1.638]) many(g, ring(.88, .48), std('#cfd1d2', .32, 1), hs.map(h => [h[0], y, h[2]])); const d = new T.CircleGeometry(.48, 14); many(g, d.clone().rotateX(-pi / 2), std('#0d1f1a', .9), hs.map(h => [h[0], .012, h[2]])); many(g, d.clone().rotateX(pi / 2), std('#0d1f1a', .9), hs.map(h => [h[0], -1.612, h[2]])); return g; };
  const res = (bands, [, [x2]]) => { const g = group(), y = 1.35; resBody(g, bands, x2 / 2, y, 0); lead(g, [[0, -2.8, 0], [0, y, 0], [x2, y, 0], [x2, -2.8, 0]]); drop(g, 0, 0); drop(g, x2, 0); return g; };
  const ely = (l, d, h) => { const g = group(), r = d / 2, o = group(g, l[1][0] / 2, 0, 0); /* minus and its stripe point along +x */ lathe(o, [[r - .5, .3], [r - .1, .5], [r, .9], [r - .15, 1.3], [r, 1.7], [r, h + .1], [r - .3, h + .4]], std('#141a2c', .35), 0, 0, 0, 40); cyl(o, 0, h + .1, 0, r - .3, .25, alu()); const s = mesh(o, new T.CylinderGeometry(r + .015, r + .015, h - 2, 20, 1, true, pi / 2 - .45, .9), std('#cfd6e2', .4), 0, h / 2 + .9, 0); s.castShadow = false; legs2(g, l); return g; };
  const plugIn = (g, [p, m], from, bends) => { // The plug of a battery cable, in a socket whose plus is at p and minus at m. from: where the red and the black wire start. bends: points on their way
    const x = (p[0] + m[0]) / 2, z = (p[1] + m[1]) / 2, l = Math.hypot(m[0] - p[0], m[1] - p[1]), u = [(m[0] - p[0]) / l, (m[1] - p[1]) / l], o = group(g, x, 0, z); o.rotation.y = Math.atan2(u[0], u[1]); bx(o, -1.5, 2.9, -2.3, 3, 5.4, 4.6, white(), .2, .12);
    from.forEach((q, i) => { const s = i ? 1 : -1, a = x + s * u[0], b = z + s * u[1]; tube(g, [q, ...bends[i], [a, 10.6, b], [a, 8, b]], .5, phy(i ? '#17181a' : '#b81410', .42), 1.6, 12); }); };
  const sock = l => { const g = group(); sockets(g, l, .1); l.forEach(([x, z]) => { low(g, x, z); drop(g, x, z); }); return g; };
  const BASE = 2.5; // How high the black plastic of a row of pins is. A plug slides down the pin until it touches it
  const pinRow = l => { const g = group(), [x0, z0] = l[0]; bx(g, x0 - 1.27, 0, z0 - 1.27, l.length * 2.54, BASE, 2.54, black(), .1, .05); l.forEach(([x, z]) => { bx(g, x - .32, 0, z - .32, .64, 8.5, .64, gold()); low(g, x, z); drop(g, x, z); }); return g; };
  const posts = b => { const g = group(), [w, h] = b.size, c = b.posts.map(q => q.slice(0, 2)), s = round(-w / 2, -h / 2, w, h, 2.5); c.forEach(p => { holeAt(s, ...p, 1.1); cyl(g, p[0], -9.6, p[1], 1.95, 8, std('#c8a248', .3, .9), 1.95, 6); cyl(g, p[0], -11.9, p[1], 1.75, .8, steel()); cyl(g, p[0], .05, p[1], 1.75, .8, steel()); }); const m = mesh(g, plate(s, 1.5), std('#1b1f26', .2, 0, { transparent: true, opacity: .5, depthWrite: false }), 0, -11.1, 0); m.castShadow = false; m.renderOrder = 4; return g; };
  // How a part stands. l: its legs. pr: the project. far: another point, seen from this part. A ready-made model knows how it stands. Every other model says it, in its field stand.
  function standOf(o, l, pr, far) {
    const [is, d, ...more] = o.p.m3 || [], g = group();
    if (o.in) return g;
    if (o.off) {
      if (is == 'data' && d.items) g.add(own.standing(d, lieOf(d, o.f)));
      else if (o.f.row) { const l = (o.f.legs || []).map(([n]) => o.f.pins?.[n] || [0, 0]); return o.contact == 'pin' ? pinRow(l) : sock(l); }
      else { const [w, h] = pr.plan.place[o.id]?.size || o.f.size || [20, 14]; bx(g, 0, -1.6, 0, w, 1.6, h, std('#3a3f44', .6)); }
      return g;
    }
    if (o.f.corner) return posts(pr.boards?.find(b => b.id == o.boardId)?.spec || pr.board); if (o.f.row) return o.contact == 'pin' ? pinRow(l) : sock(l); if (is == 'res') return res(d, l); if (is == 'ely' && l.length == 2) return ely(l, ...more);
    if (inLed(o)) { ledTop(g, d[0], P1 / 2, 5, 0); l.forEach(([x, z]) => { lead(g, [[x, -2.8, z], [x, 5.6, z]], tin(), .25); drop(g, x, z); }); return g; }
    if (inTo92(o)) { const m = npn(-2.8, 3.6, flatWay(o), o.p.m3.slice(1)); m.position.set(o.f.legs[1][1] * P1, 0, o.f.legs[1][2] * P1); g.add(m); l.forEach(p => drop(g, ...p)); return g; }
    if (is == 'data' && d.stand) { const m = own.standing(d, d.stand.items); if (o.f.seat) m.position.y += 8.5; g.add(m); } else l.forEach(([x, z]) => low(g, x, z)); // Without a model, only its legs show
    if (!o.f.seat) l.forEach(p => drop(g, ...p)); if (o.plug && o.f.plug) plugIn(g, ['plus', 'minus'].map(n => far(`${o.plug}.${n}`)), o.f.plug.from, o.f.plug.via); return g;
  }
  // Each wire takes the first height that stays clear of the wires before it
  const thinCoat = c => phy(c == BLACK ? '#17181a' : c, .42, { clearcoat: .3 });
  function extWire3(pr, w, a, b) {
    const g = group(); g.userData.paint = thinCoat;
    const ends = [[w.a, a], [w.b, b]].map(([k, [x, y, z]]) => { // Each end has its own plug, or a bare end for solder
      if (!w.k && w.plug != k) return [[x, y, z], [x, y + 4, z]];
      const [id, pin] = k.split('.'), o = pr.cast[id], hollow = o.contact == 'pin', dir = o.off ? sideDir(o.f, pin) : null; sleeve(g, x, hollow && o.f.row ? BASE - .1 : y, z, hollow, dir);
      if (dir) { const s = hollow ? 8.5 : 13.8; return [[x + dir[0] * s, y, z + dir[1] * s], [x + dir[0] * (s + 4), y + .6, z + dir[1] * (s + 4)], dir]; }
      const t = (hollow && o.f.row ? BASE : y) + 13.5; return [[x, t, z], [x, t + 4.5, z]];
    });
    const [[a0, a1, da], [b0, b1, db]] = ends, u = b1[0] - a1[0], v = b1[2] - a1[2], L = 4 + Math.hypot(u, v) * .16, top = Math.max(a1[1], b1[1]) + L;
    const bend = ([x, y, z], dir, s) => dir ? [x + dir[0] * 4 + s * u, y + (top - y) * .45, z + dir[1] * 4 + s * v] : [x + s * u, y + L * .7, z + s * v]; // A soft bend, as in the wires of a breadboard
    cable(g, [a0, a1, bend(a1, da, .16), [(a1[0] + b1[0]) / 2, top, (a1[2] + b1[2]) / 2], bend(b1, db, -.16), b1, b0], .65, thinCoat(w.c));
    return g;
  }
  function wire3(pr, w, laid) {
    const g = group(), p = pr.path(w), n = p.length - 1, len = p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), y0 = -2.4, e = Math.min(.45, 1.6 / len), at3 = d => p.map((q, i) => { const t = i / n, k = Math.min(1, Math.min(t, 1 - t) / e); return [q[0], y0 + (d - y0) * k * k * (3 - 2 * k), q[1]]; });
    let best = null; for (let i = 0; i < 25; i++) { const c = at3(-2.75 - i * .25); let m = 9; for (const o of laid) for (const a of c) { if (Math.min(Math.hypot(a[0] - c[0][0], a[2] - c[0][2]), Math.hypot(a[0] - c[n][0], a[2] - c[n][2])) < 1.3) continue; for (const b of o) m = Math.min(m, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } if (!best || m > best[0]) best = [m, c]; if (m > 1.02) break; }
    const c = best[1]; laid.push(c); const curve = new T.CatmullRomCurve3(c.map(q => V(...q))); mesh(g, new T.TubeGeometry(curve, Math.max(48, n * 3), w.bare ? .3 : .24, 8), tin()); if (!w.bare) { const t = Math.min(.25, .9 / len), l = Array.from({ length: n + 9 }, (_, i) => curve.getPointAt(t + (1 - 2 * t) * i / (n + 8))); mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(l), Math.max(48, n * 3), .5, 10), thinCoat(w.c)); }
    for (const k of [w.a, w.b]) { const [x, z] = pr.mm(k); mesh(g, new T.SphereGeometry(.95, 18, 12), solder(), x, -2.15, z).scale.set(1, .8, 1); } g.userData.gap = best[0]; g.userData.paint = thinCoat; return g;
  }
  // ---- A whole project, from its plan
  return function soldered(pr) {
    const g = group(), it = [], put = (k, id, o) => { o.userData = { ...o.userData, k, id }; g.add(o); it.push(o); };
    const scope = pr.scope ? pr.scope() : (pr.boards ? 'all' : pr.base[0]), multi = !!pr.boards;
    const boards = multi ? (scope == 'all' ? pr.boards : pr.boards.filter(b => b.id == scope)) : [{ id: pr.base[0], spec: pr.board, at: [0, 0] }];
    const shown = !multi || scope == 'all' ? Object.values(pr.cast) : Object.values(pr.cast).filter(o => o.boardId == scope);
    const inPlace = id => { const o = M3?.cur?.it?.find(o => o.userData.id == id); return !(o && (!o.visible || o.position.y > 1)); }; // Is this row of sockets on the board at this moment?
    // Top-side physical contact for permanent 3D cable geometry (independent of camera flip or previous scene state)
    const offHeight = k => {
      const [id, pin] = k.split('.'), o = pr.cast[id];
      if (o.f.row) return o.contact == 'pin' ? 6 : 8.6;
      return (o.f.high?.[0] || 0) + (o.f.pins?.[pin]?.[2] ?? o.f.high?.[1] ?? 0);
    };
    const contact3 = k => {
      const [x, z] = pr.mm(k);
      if (!Array.isArray(k) && pr.OFF_PT?.[k]) return [x, offHeight(k), z];
      const h = String(Array.isArray(k) ? k : pr.AT[k]), bid = !Array.isArray(k) ? pr.cast[k.split('.')[0]]?.boardId : (scope != 'all' ? scope : boards[0].id);
      const row = pr.rowsOf.find(o => (!bid || o.boardId == bid) && o.holes.some(q => String(q) == h)), own = !Array.isArray(k) && pr.cast[k.split('.')[0]];
      return [x, row ? 8.6 : own?.f?.row ? (own.contact == 'pin' ? 6 : 8.6) : .3, z];
    };
    P3[pr.id] = k => {
      const [x, z] = pr.mm(k);
      if (!Array.isArray(k) && pr.OFF_PT?.[k]) return [x, offHeight(k), z];
      const h = String(Array.isArray(k) ? k : pr.AT[k]), bid = !Array.isArray(k) ? pr.cast[k.split('.')[0]]?.boardId : (scope != 'all' ? scope : boards[0].id);
      const row = pr.rowsOf.find(o => (!bid || o.boardId == bid) && o.holes.some(q => String(q) == h)), own = !Array.isArray(k) && pr.cast[k.split('.')[0]];
      return [x, M3?.under() ? -2.4 : row && inPlace(row.id) ? 8.6 : own?.f?.row ? (own.contact == 'pin' ? 6 : 8.6) : .3, z];
    }; // A pin goes into its socket. Before the socket is on the board, the hole itself counts
    for (const b of boards) {
      const m = board(b.spec), [dx, dz] = multi && scope == 'all' ? b.at : [0, 0];
      m.position.set(dx, 0, dz); put('obj', b.id, m);
    }
    for (const o of shown) {
      const [x, z, turn] = standsAt(pr, o), a = -turn * pi / 2, at = pr.plan.place[o.id], q = group(g, x, 0, z), far = k => { const [u, v] = pr.mm(k), c = Math.cos(a), s = Math.sin(a); return [(u - x) * c - (v - z) * s, (u - x) * s + (v - z) * c]; };
      q.rotation.y = a; q.position.y = standsAt(pr, o)[3] || 0; q.add(standOf(o, !o.off && o.f.legs ? legsAt(o.f, { x: 0, y: 0, turn: 0, span: at.span }).map(([, u, v]) => [u * P1, v * P1]) : [], pr, far)); const holder = group(); holder.add(q); put('obj', o.id, holder); // The holder moves up and down when the picture lifts a part
    }
    const laidByBoard = {};
    pr.wires().filter(w => !multi || scope == 'all' || !w.off && w.board == scope).forEach(w => {
      if (w.off) put('wire', w.id, extWire3(pr, w, contact3(w.a), contact3(w.b)));
      else put('wire', w.id, wire3(pr, w, laidByBoard[w.board || 'one'] ||= []));
    });
    return { g, it, fam: pr.id, max: 2.95, view: [-.38, .72] };
  };
}
