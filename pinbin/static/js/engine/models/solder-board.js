// 3D models of boards that you solder: each part as it stands on such a board, the wires on its back, and the whole project from its plan.
// y 0 is the side of the board with the parts. Each part is built around its first leg, and then turned to its place.
import { PITCH, marksC, silk } from '../drawing.js';
import { BLACK } from '../core.js';
import { EC } from '../parts/boards.js';
import { KNOBCAP } from '../parts/modules.js';
import { legsAt } from '../fit.js';
import { PADS } from '../solder-fit.js';
import { SCREEN, drawingOf, standsAt } from '../solder-drawing.js';
import { P3 } from './boards.js';
import { M3 } from './index.js';

export function SOLDER3(K) {
  const { exact, desk, T, V, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, mesh, group, round, plate, bx, cyl, lathe, many, tube, print, ink, pinGeo, joint, ring, holeAt, lead, resBody, sockets, enc3 } = K, P1 = PITCH;
  let j0; const once = () => j0 ||= joint(.86), low = (g, x, z, d = 3) => mesh(g, new T.CylinderGeometry(.26, .26, d, 8), tin(), x, -d / 2 + .2, z), drop = (g, x, z) => { const m = mesh(g, once(), solder(), x, -1.6, z); m.rotation.x = pi; m.userData.drop = 1; return m; }; // drop: the solder at a leg, on the back
  const legs2 = (g, l, y = 1.2) => l.forEach(([x, z]) => { lead(g, [[x, -2.8, z], [x, y, z]], tin(), .27); drop(g, x, z); });
  const rowOf = (names, dx, dz) => names.map((n, i) => [i * dx * P1, i * dz * P1]);

  // ---- The board and its parts. l: the places of the legs, in millimetres from the first one
  const board = b => { const g = group(), [w, h] = b.size, s = round(-w / 2, -h / 2, w, h, .5), hs = []; b.posts.forEach(([x, z]) => holeAt(s, x, z, 1.05)); mesh(g, plate(s, 1.6), mask('#0b5540'), 0, -1.6, 0); for (let c = 1; c <= b.cols; c++) for (let r = 1; r <= b.rows; r++) hs.push([(c - (b.cols + 1) / 2) * P1, 0, (r - (b.rows + 1) / 2) * P1]); for (const y of [.002, -1.638]) many(g, ring(.88, .48), std('#cfd1d2', .32, 1), hs.map(h => [h[0], y, h[2]])); const d = new T.CircleGeometry(.48, 14); many(g, d.clone().rotateX(-pi / 2), std('#0d1f1a', .9), hs.map(h => [h[0], .012, h[2]])); many(g, d.clone().rotateX(pi / 2), std('#0d1f1a', .9), hs.map(h => [h[0], -1.612, h[2]])); return g; };
  const res = (bands, [, [x2]]) => { const g = group(), y = 1.35; resBody(g, bands, x2 / 2, y, 0); lead(g, [[0, -2.8, 0], [0, y, 0], [x2, y, 0], [x2, -2.8, 0]]); drop(g, 0, 0); drop(g, x2, 0); return g; };
  const cer = l => { const g = group(), x = l[1][0] / 2, m = phy('#dca414', .35, { clearcoat: .7, clearcoatRoughness: .15 }); { const e = new T.SphereGeometry(1, 40, 28), p = e.attributes.position, soft = c => Math.sign(c) * Math.abs(c) ** .62; for (let i = 0; i < p.count; i++) p.setXYZ(i, soft(p.getX(i)) * 1.8, soft(p.getY(i)) * 1.8, soft(p.getZ(i)) * .95); e.computeVertexNormals(); mesh(g, e, m, x, 3.3, 0); } legs2(g, l, 2); const o = group(g, x, 3.4, 0); for (const s of [1, -1]) { const p = print(o, 3, 1.8, 0, k => ink(k, 1.5, 1.4, 1.3, '104', '#241c08', 700), 60); p.rotation.set(0, s > 0 ? 0 : pi, 0); p.position.set(0, 0, s * .97); } return g; };
  const c47 = l => { const g = group(), o = group(g, P1 / 2, 0, 0); /* minus and its stripe point along +x */ lathe(o, [[2, .3], [2.4, .5], [2.5, .9], [2.35, 1.3], [2.5, 1.7], [2.5, 7.1], [2.2, 7.4]], std('#141a2c', .35), 0, 0, 0, 40); cyl(o, 0, 7.1, 0, 2.2, .25, alu()); const s = mesh(o, new T.CylinderGeometry(2.515, 2.515, 5, 20, 1, true, pi / 2 - .45, .9), std('#cfd6e2', .4), 0, 4.4, 0); s.castShadow = false; legs2(g, l); return g; };
  const slide = l => { const g = group(), u = exact.slide(0); u.position.set(0, 0, P1); g.add(u); l.forEach(p => drop(g, ...p)); return g; };
  const white = () => std('#f2f1ec', .42), jst = l => { const g = group(), x = 0, z = P1 / 2, s = round(x - 2.25, z - 3.1, 4.5, 6.2, .3); s.holes.push(round(x - 1.6, z - 2.4, 3.2, 4.8, .2, new T.Path())); mesh(g, plate(s, 5.8), white(), 0, .15, 0); bx(g, x - 2.1, .15, z - 2.9, 4.2, .5, 5.8, white(), .1, .05); for (const [p, q] of l) { const h = z + (q - z) * .787; bx(g, p - .28, .4, h - .28, .56, 4.6, .56, tin(), .08, .05); low(g, p, q); drop(g, p, q); } return g; };
  const plugIn = (g, [p, m], from, bends) => { // The plug of a battery cable, in a socket whose plus is at p and minus at m. from: where the red and the black wire start. bends: points on their way
    const x = (p[0] + m[0]) / 2, z = (p[1] + m[1]) / 2, l = Math.hypot(m[0] - p[0], m[1] - p[1]), u = [(m[0] - p[0]) / l, (m[1] - p[1]) / l], o = group(g, x, 0, z); o.rotation.y = Math.atan2(u[0], u[1]); bx(o, -1.5, 2.9, -2.3, 3, 5.4, 4.6, white(), .2, .12);
    from.forEach((q, i) => { const s = i ? 1 : -1, a = x + s * u[0], b = z + s * u[1]; tube(g, [q, ...bends[i], [a, 10.6, b], [a, 8, b]], .5, phy(i ? '#17181a' : '#b81410', .42), 1.6, 12); }); };
  const sock = l => { const g = group(); sockets(g, l, .1); l.forEach(([x, z]) => { low(g, x, z); drop(g, x, z); }); return g; };
  const aht = l => { const g = group(), x = 0, z = 1.5 * P1; bx(g, x - .8, 2.4, z - 7.7, 1.6, 11.6, 15.4, mask('#3f1768'), .3, .06); bx(g, x + .8, 8.2, z - 4.8, .95, 3.2, 3.2, white(), .1, .1); bx(g, x + .8, 8.4, z + 1.8, .85, 2.2, 2.6, steel(), .1, .1); [-2, 0, 2].forEach(d => bx(g, x + .8, 5, z + d - .6, .5, .7, 1.3, epoxy(), .05, .04)); l.forEach(([p, q]) => { bx(g, p - 1.2, .1, q - 1.2, 2.4, 2.4, 2.4, black(), .3, .1); low(g, p, q); drop(g, p, q); }); const o = group(g, x + .83, 0, z); o.rotation.y = pi / 2; const t = print(o, 15, 1.4, 0, k => ['VIN', 'GND', 'SCL', 'SDA'].forEach((n, i) => ink(k, 7.5 + 1.5 * P1 - i * P1, 1.1, 1, n)), 50); t.rotation.set(0, 0, 0); t.position.set(0, 3.7, 0); return g; };
  const enc = l => { const g = group(), k = enc3(-3); k.position.set(0, .2, EC.back); g.add(k); l.forEach(p => drop(g, ...p)); return g; };
  const cap = () => { const g = group(), k = desk.kcap().g, r = KNOBCAP.screw.d / 2; k.position.set(-r, 9, -r); g.add(k); return g; }; // Its brass tube stands on the thread of the knob
  function xiao(plug) { // The model of the part itself, with its two rows of pins, and its USB socket to the right
    const g = group(), y = 11, x = -3 * P1, z = 3 * P1, u = exact.xiao({ pins: 1 }); u.rotation.y = -pi / 2; u.position.set(x + 10.5, y + 1, z - 8.9); g.add(u);
    if (plug) plugIn(g, plug, [[x + .3, y - .1, z - 4.4], [x + 2.2, y - .1, z - 4.4]], [[[x - 2, 9.6, z - 5.4], [x - 8.6, 9.8, z - 3.4]], [[x + .6, 8.4, z - 3.2], [x - 7.6, 9.2, z - 1.2]]]); return g;
  }
  function screen(l, face = 1) {
    const g = group(), y = 11, { x, y: z } = SCREEN, e = 1.45 - z, a = Math.asin(11.5 / 19), s = new T.Shape(); s.moveTo(-11.5, e); s.lineTo(-11.5, 19 * Math.cos(a)); s.absarc(0, 0, 19, pi / 2 + a, pi / 2 - a + 2 * pi, false); s.lineTo(11.5, e); s.closePath(); for (const k of [-1, 1]) holeAt(s, k * 10.1, e - 5.4, 1.1); const m = plate(s, 1.2, { curveSegments: 60 }); mesh(g, m, mask('#0a3a74'), x, y, z); many(g, ring(1.65, 1.1), std('#cfd1d2', .32, 1), [-1, 1].map(k => [x + k * 10.1, y + 1.2, z + e - 5.4]));
    const p = l, names = PADS.round.legs.map(q => q[0]); many(g, ring(.95, .45), gold(), p.map(q => [q[0], y + 1.2, q[1]])); many(g, joint(.75), solder(), p.map(q => [q[0], y + 1.2, q[1]])); p.forEach(q => bx(g, q[0] - 1.24, y - 2.5, q[1] - 1.24, 2.48, 2.45, 2.48, black(), .35, .1)); many(g, pinGeo(10.4), gold(), p.map(q => [q[0], y - 4.6, q[1]]));
    print(group(g, x - 11, 0, z + 18), 22, e - 18, y + 1.212, k => marksC(k, names.flatMap((n, i) => silk(n, p[i][0] - x + 11.45, 4.1, .9, -90))), 60);
    { const f = new T.Shape(); f.moveTo(-8.5, 15); f.lineTo(8.5, 15); f.lineTo(8.5, 17.2); f.lineTo(7.4, 20.4); f.lineTo(-7.4, 20.4); f.lineTo(-8.5, 17.2); f.closePath(); mesh(g, plate(f, 1.7), phy('#0b0a0a', .2, { clearcoat: .8, clearcoatRoughness: .1 }), x, y + 1.2, z); bx(g, x - 7.2, y + 1.2, z + 19.6, 14.4, 1.2, 1.1, std('#3a2410', .35), .3, .3); } cyl(g, x, y + 1.2, z, 17.9, .95, std('#c8cacc', .3, .9), 17.9, 90); lathe(g, [[17.75, 2.15], [17.75, 2.85], [17.6, 2.95], [0, 2.95]], phy('#040405', .16, { clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .35 }), x, y, z, 90);
    if (face) { const c = document.createElement('canvas'); c.width = c.height = 900; const k = c.getContext('2d'); k.translate(450, 450); k.beginPath(); k.arc(0, 0, 446, 0, 7); k.fillStyle = '#080d18'; k.fill(); for (let i = 0; i < 60; i++) { k.save(); k.rotate(i * pi / 30); k.fillStyle = i % 5 ? '#4d5a70' : '#e8ecf4'; k.fillRect(i % 5 ? -2.5 : -6, -425, i % 5 ? 5 : 12, i % 5 ? 18 : 44); k.restore(); } const hand = (r, l, w, cl) => { k.save(); k.rotate(r); k.fillStyle = cl; k.fillRect(-w / 2, -l, w, l + 40); k.restore(); }; hand((10 + 9 / 60) * pi / 6, 220, 26, '#f4f6fa'); hand(9 * pi / 30, 340, 18, '#f4f6fa'); hand(36 * pi / 30, 370, 6, '#ff8a1f'); k.beginPath(); k.arc(0, 0, 20, 0, 7); k.fillStyle = '#ff8a1f'; k.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const o = mesh(g, new T.CircleGeometry(16.2, 80), new T.MeshBasicMaterial({ map: t, toneMapped: false }), x, y + 2.97, z); o.rotation.x = -pi / 2; o.castShadow = o.receiveShadow = false; } return g;
  }
  const amber = o => std('#c46a08', .3, 0, { transparent: true, opacity: o }), box = (w, h, d, x, y, z, m, ...o) => { const g = group(); bx(g, x, y, z, w, h, d, m, ...o); return g; };
  const bat = plug => { const g = group(), u = exact.cell(0); u.position.set(-18.5, .3, -12.7); g.add(u); if (plug) plugIn(g, plug, [[-18.3, 4.6, 5.5], [-18.3, 4.6, 3]], [[[-21.2, 5, 8.5]], [[-22.6, 5.6, 6.5]]]); return g; };
  const tape = () => box(39, .12, 27, -19.5, .06, -13.5, amber(.8), .1, .03), spacer = () => { const g = group(); bx(g, -9, .1, -1.9, 18, 10.8, 3.8, std('#e6e4dc', .4), .4, .15); bx(g, -10, .1, -2.2, 20, 1.2, 4.4, std('#e6e4dc', .4), .3, .1); return g; };
  const posts = b => { const g = group(), [w, h] = b.size, c = b.posts.map(q => q.slice(0, 2)), s = round(-w / 2, -h / 2, w, h, 2.5); c.forEach(p => { holeAt(s, ...p, 1.1); cyl(g, p[0], -9.6, p[1], 1.95, 8, std('#c8a248', .3, .9), 1.95, 6); cyl(g, p[0], -11.9, p[1], 1.75, .8, steel()); cyl(g, p[0], .05, p[1], 1.75, .8, steel()); }); const m = mesh(g, plate(s, 1.5), std('#1b1f26', .2, 0, { transparent: true, opacity: .5, depthWrite: false }), 0, -11.1, 0); m.castShadow = false; m.renderOrder = 4; return g; };
  // Each wire takes the first height that stays clear of the wires before it
  const thinCoat = c => phy(c == BLACK ? '#17181a' : c, .42, { clearcoat: .3 });
  function wire3(pr, w, laid) {
    const g = group(), p = pr.path(w), n = p.length - 1, len = p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), y0 = -2.4, e = Math.min(.45, 1.6 / len), at3 = d => p.map((q, i) => { const t = i / n, k = Math.min(1, Math.min(t, 1 - t) / e); return [q[0], y0 + (d - y0) * k * k * (3 - 2 * k), q[1]]; });
    let best = null; for (let i = 0; i < 25; i++) { const c = at3(-2.75 - i * .25); let m = 9; for (const o of laid) for (const a of c) { if (Math.min(Math.hypot(a[0] - c[0][0], a[2] - c[0][2]), Math.hypot(a[0] - c[n][0], a[2] - c[n][2])) < 1.3) continue; for (const b of o) m = Math.min(m, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } if (!best || m > best[0]) best = [m, c]; if (m > 1.02) break; }
    const c = best[1]; laid.push(c); const curve = new T.CatmullRomCurve3(c.map(q => V(...q))); mesh(g, new T.TubeGeometry(curve, Math.max(48, n * 3), w.bare ? .3 : .24, 8), tin()); if (!w.bare) { const t = Math.min(.25, .9 / len), l = Array.from({ length: n + 9 }, (_, i) => curve.getPointAt(t + (1 - 2 * t) * i / (n + 8))); mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(l), Math.max(48, n * 3), .5, 10), thinCoat(w.c)); }
    for (const k of [w.a, w.b]) { const [x, z] = pr.mm(k); mesh(g, new T.SphereGeometry(.95, 18, 12), solder(), x, -2.15, z).scale.set(1, .8, 1); } g.userData.gap = best[0]; g.userData.paint = thinCoat; return g;
  }
  // How each part stands. l: its legs. o: the part of the project. pr: the project. far: another point, seen from this part
  const STAND = {
    res: (l, o) => res(o.p.m3[1], l), c104: cer, c47, slide, jst, sockets: sock, aht, enc2: enc, kcap: cap, xiao: (l, o, pr, far) => xiao(o.plug && ['plus', 'minus'].map(n => far(`${o.plug}.${n}`))), round: l => screen(l),
    tape, lipo: (l, o, pr, far) => bat(o.plug && ['plus', 'minus'].map(n => far(`${o.plug}.${n}`))), spacer, 'post-8': (l, o, pr) => posts(pr.board),
  };
  // ---- A whole project, from its plan
  function soldered(pr) {
    const g = group(), it = [], put = (k, id, o) => { o.userData = { ...o.userData, k, id }; g.add(o); it.push(o); };
    const inPlace = id => { const o = M3?.cur?.it?.find(o => o.userData.id == id); return !(o && (!o.visible || o.position.y > 1)); }; // Is this row of sockets on the board at this moment?
    P3[pr.id] = k => { const [x, z] = pr.mm(k), h = String(Array.isArray(k) ? k : pr.AT[k]), row = pr.rowsOf.find(o => o.holes.some(q => String(q) == h)); return [x, M3?.under() ? -2.4 : row && inPlace(row.id) ? 8.6 : .3, z]; }; // A pin goes into its socket. Before the socket is on the board, the hole itself counts
    put('obj', pr.base[0], board(pr.board));
    for (const o of Object.values(pr.cast)) {
      const [x, z, turn] = standsAt(pr, o), a = -turn * pi / 2, at = pr.plan.place[o.id], q = group(g, x, 0, z), far = k => { const [u, v] = pr.mm(k), c = Math.cos(a), s = Math.sin(a); return [(u - x) * c - (v - z) * s, (u - x) * s + (v - z) * c]; };
      q.rotation.y = a; q.add(drawingOf(o, STAND)(o.f.legs ? legsAt(o.f, { x: 0, y: 0, turn: 0, span: at.span }).map(([, u, v]) => [u * P1, v * P1]) : [], o, pr, far)); const holder = group(); holder.add(q); put('obj', o.id, holder); // The holder moves up and down when the picture lifts a part
    }
    const laid = []; pr.wires().forEach(w => put('wire', w.id, wire3(pr, w, laid))); return { g, it, fam: pr.id, max: 2.95, view: [-.38, .72] };
  }
  const mid = f => { const g = group(), o = f(), sold = []; o.traverse(m => m.userData.drop && sold.push(m)); sold.forEach(m => m.removeFromParent()); /* a loose part has no solder yet */ const b = new T.Box3().setFromObject(o), c = b.getCenter(V(0, 0, 0)); o.position.sub(c); g.add(o); return g; }, one = (f, view = [-.4, .8]) => () => ({ g: mid(f), view });
  return { soldered, parts: { // One part from close by
    round: one(() => screen(rowOf(PADS.round.legs, 1, 0))), aht: one(() => aht(rowOf(PADS.aht.legs, 0, 1)), [.95, 1]), c104: one(() => { const g = group(), o = cer([[0, 0], [P1, 0]]); o.rotation.y = -pi / 2; g.add(o); return g; }, [-.4, 1.1]), pb: one(() => board(PADS.pb.board)), spacer: one(spacer),
  } };
}
