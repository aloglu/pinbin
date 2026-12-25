// 3D models for the owner's real parts. The Arduino and the screen are measured on the owner's photos.
import { OWN3 } from './own-shape.js';
import { PITCH, marksC, silk } from '../drawing.js';
import { BLACK, PINS, PLAN, RED, YEL } from '../core.js';
import { EC, LCD, UNO } from '../parts/boards.js';
import { FIT, bodyOf, drawnAs, flatWay, holeMm, inTo92, legsAt } from '../fit.js';
import { FAM3 } from './families.js';
import { EXACT3 } from './xiao-and-power.js';
import { DESK3 } from './modules.js';
import { SOLDER3 } from './solder-board.js';

export const P3 = {}; // Where a named contact is in 3D
// Letters of 5 by 7 dots, as a text screen shows them. Each number is one column, lowest bit at the top.
export function MORE3(K) {
  const { T, pi, std, mask, gold, tin, alu, steel, solder, black, epoxy, pvc, mesh, group, round, plate, bx, cyl, lathe, many, tube, cable, print, ink, smd, legs, chip3, flip, pinGeo, joint, ring, holeAt, TOP, bread, lead, resBody, ledTop, dropAll } = K;
  const SC = { c: '#8f7a66', r: '#1f2022', l: '#f3f1e4', q: '#1f2022' };
  const smds = (g, l, y = 0) => l.forEach(([x, z, w, h, k]) => { if (w > h) return smd(g, x, y, z, w, h, SC[k], k == 'c' ? .75 : .5); const o = group(g, x + w, y, z); o.rotation.y = -pi / 2; smd(o, 0, 0, 0, h, w, SC[k], k == 'c' ? .75 : .5); });
  const text = (k, l) => marksC(k, l.flatMap(([x, y, t, r, s = 1.35]) => silk(t, x, y, s * .74, r)));
  const turned = (g, x, z, f, a = pi / 2) => { const o = group(g, x, 0, z); o.rotation.y = a; f(o); return o; };
  const sockets = (g, at, y, h = 8.5) => { // One row of sockets: black walls with real, deep openings
    const [x, z] = at[0], n = at.length, w = n * 2.54, c = black(); bx(g, x - 1.27, y, z - 1.27, w, h - 5, 2.54, c, .1, .05); const y0 = y + h - 5;
    bx(g, x - 1.27, y0, z - 1.27, w, 5, .75, c, .05, .05); bx(g, x - 1.27, y0, z + .52, w, 5, .75, c, .05, .05); for (let i = 0; i <= n; i++) bx(g, x - 1.27 + i * 2.54 - (i ? .72 : 0) + (i && i < n ? .0 : 0), y0, z - 1.1, i && i < n ? 1.44 : .72, 5, 2.2, c, .05, .05);
  };
  const D3 = DESK3(K);
  const E3 = EXACT3(K); // The parts that are copied from photos
  // ---- Arduino. The top of the board is at y 0.
  function uno() {
    const g = group(), t = 1.6, X = UNO.x, Z = UNO.y, s = new T.Shape(); UNO.edge.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); UNO.hole.forEach(p => holeAt(s, ...p, 1.6)); mesh(g, plate(s, t), mask('#06306e'), 0, -t, 0);
    const pins = Object.values(UNO.pin), pads = [...pins, ...Object.values(UNO.top).map(p => [p[0], 5.08]), ...Object.values(UNO.low).map(p => [p[0], 48.26])], extra = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) extra.push([X(1612) + c * 2.54, Z(850) + r * 2.9]); for (let i = 0; i < 4; i++) extra.push([X(672) + i * 2.54, Z(800)]);
    print(g, 68.58, 53.34, .012, k => {
      k.strokeStyle = '#124a94'; k.lineWidth = .2; k.lineJoin = 'round'; const w = (...p) => { k.beginPath(); k.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) k.lineTo(p[i], p[i + 1]); k.stroke(); };
      for (let i = 0; i < 10; i++) w(18.8 + i * 2.54, 5.4, 18.8 + i * 2.54, 11 + (i % 3), 31 + i * .7, 15 + (i % 3) * .6, 39.2 + i * .55, 21.5); for (let i = 0; i < 8; i++) w(45.7 + i * 2.54, 5.4, 45.7 + i * 2.54, 12.2, 47 + i * .4, 14 + i * .3, 46 - i * .1, 22 + i * .6); for (let i = 0; i < 6; i++) w(50.8 + i * 2.54, 48, 50.8 + i * 2.54, 46.6 - i * .2, 45 - i * .5, 40 - i * .8, 44 - i * .6, 30.6); for (let i = 0; i < 6; i++) w(29 + i * .7, 12 + i * 2, 36 - i * .3, 20 + i * 1.6, 38, 23.4 + i * .8);
      k.strokeStyle = '#eef1f2'; k.lineWidth = .28; w(28.5, 9.97, 59.8, 9.97); w(27.4, 41.7, 47.9, 41.7); w(50.6, 41.7, 65, 41.7); k.lineWidth = .22; k.strokeRect(X(640) - 1, Z(445), 13.6, 6.2); k.strokeRect(X(625), Z(765), 10.6, 2.9); k.strokeRect(X(765), Z(1205), 7.8, 3.4); for (let r = 0; r < 3; r++) { k.strokeRect(X(1580), Z(823) + r * 2.85, 2.9, 2.75); k.strokeRect(X(1580) + 2.9, Z(823) + r * 2.85, 7.5, 2.75); }
      text(k, UNO.silk); marksC(k, UNO.names);
    }, 26);
    const all = [...pads, ...extra].map(p => [p[0], 0, p[1]]); many(g, ring(.85, .5), gold(), all); many(g, new T.CircleGeometry(.5, 16).rotateX(-pi / 2), std('#15181b', .9), all.map(p => [p[0], .02, p[2]]));
    const row = r => UNO.row(r).map(e => e[1]); sockets(g, row(UNO.top).slice(0, 10), 0); sockets(g, row(UNO.top).slice(10), 0); sockets(g, row(UNO.low).slice(0, 8), 0); sockets(g, row(UNO.low).slice(8), 0);
    // USB type B: a steel shell with an open mouth to the left
    { const u = group(g, -6.2, 0, 21); u.rotation.y = pi / 2; const q = round(0, 0, 12, 11, .5); q.holes.push((() => { const h = new T.Path(); h.moveTo(1.6, 1.4); h.lineTo(10.4, 1.4); h.lineTo(10.4, 7.4); h.lineTo(8.8, 9.4); h.lineTo(3.2, 9.4); h.lineTo(1.6, 7.4); h.closePath(); return h; })()); const e = new T.ExtrudeGeometry(q, { depth: 16.2, bevelEnabled: false, curveSegments: 6 }); mesh(u, e, steel()); bx(u, .3, .3, 12, 11.4, 10.4, .4, black(), .05, .05); bx(u, 3.3, 3.7, 1.5, 5.4, 3.2, 10, std('#f1efe8', .5), .1, .1); many(u, new T.BoxGeometry(1, .1, 6), gold(), [[4.4, 6.92, 5], [7.6, 6.92, 5], [4.4, 3.68, 5], [7.6, 3.68, 5]]); bx(g, 9.9, 0, 9.4, .5, 11.3, 11.2, steel(), .1, .1); }
    // Round power socket. Nothing goes in here.
    { const j = black(); bx(g, .6, 0, 41, 11, 11, 9, j, .4, .3); bx(g, -1.8, 0, 41, 3, 11, 9, j, .6, .3); const h = cyl(g, 0, 0, 0, 3.1, .1, std('#050506', .9)); h.rotation.z = pi / 2; h.position.set(-1.86, 6.4, 45.5); const n = cyl(g, 0, 0, 0, 1, .3, tin()); n.rotation.z = pi / 2; n.position.set(-1.9, 6.4, 45.5); bx(g, 11.4, 0, 43.4, 1, 4, 4.2, steel(), .1, .1); }
    // Restart button
    { const x = X(440), z = Z(215); bx(g, x, .3, z, 8.1 * .8, 3.1, 5.9, steel(), .3, .15); cyl(g, X(522), 3.3, Z(275), 1.65, .9, std('#dc4a55', .45)); [[X(425), Z(222)], [X(425), Z(318)], [X(577), Z(222)], [X(577), Z(318)]].forEach(([a, b]) => bx(g, a, 0, b - .4, 1.6, .5, .9, solder(), .1, .08)); }
    const can = (x, z, w, d, name) => { const r = Math.min(w, d) / 2; bx(g, x - .5, 0, z - .5, w + 1, .7, d + 1, black(), .3, .1); const e = new T.ExtrudeGeometry(round(x + .2, z + .2, w - .4, d - .4, r), { depth: 2.5, bevelSize: .2, bevelThickness: .35, bevelSegments: 3, curveSegments: 14 }); e.rotateX(pi / 2); e.translate(0, 3.6, 0); mesh(g, e, steel()); print(group(g, x, 0, z), w, d, 3.97, k => { k.translate(w / 2, d / 2); if (d > w) k.rotate(pi / 2); ink(k, 0, .6, 1.7, name, '#4c5054', 400); }, 34); };
    can(X(640), Z(460), 11.3, 4.5, '12.000'); can(X(1437), Z(600), 5.3, 11.6, 'R160HCA2B');
    { const x = X(1198), z = Z(675), w = 6.4; bx(g, x, .1, z, w, 1, w, epoxy(), .15, .1); print(group(g, x, 0, z), w, w, 1.115, k => { k.translate(w, w); k.rotate(pi); ink(k, 2.1, 2, 1.35, 'Atmel', '#a9acaf'); ink(k, 3.2, 3.3, .85, 'MEGA328PB', '#a9acaf', 400); ink(k, 2.6, 4.4, .75, 'U-TH', '#a9acaf', 400); k.fillStyle = '#0c0d0e'; k.beginPath(); k.arc(5.6, 5.6, .35, 0, 7); k.fill(); }, 70); const p = Array.from({ length: 8 }, (_, i) => .4 + i * .8); many(g, new T.BoxGeometry(1.1, .14, .32), solder(), p.flatMap(q => [[x - .5, .16, z + q], [x + w + .5, .16, z + q]])); many(g, new T.BoxGeometry(.32, .14, 1.1), solder(), p.flatMap(q => [[x + q, .16, z - .5], [x + q, .16, z + w + .5]])); }
    turned(g, X(645) + 10, Z(622), o => chip3(o, 0, 0, 0, 3.9, 10, 8, 1.4, 'CH340G', ''), -pi / 2); chip3(g, X(848), 0, Z(893), 3.9, 4.9, 4, 1.4, 'LM358', '');
    { const x = X(455), z = Z(878); bx(g, x, .1, z, 3.5, 1.6, 6.5, epoxy(), .1, .1); bx(g, x - 1.7, .05, z + 1.7, 2, .3, 3.1, solder(), .1, .05); [1, 3.25, 5.5].forEach(q => bx(g, x + 3.3, .05, z + q - .4, 1.8, .35, .8, solder(), .1, .05)); print(group(g, x, 0, z), 3.5, 6.5, 1.72, k => { k.translate(1.75, 3.25); k.rotate(-pi / 2); ink(k, 0, 0, 1.2, '1117C', '#a9acaf', 400); }, 40); }
    for (const x of [X(690), X(843)]) { const z = Z(1085); bx(g, x - 3.3, 0, z - 3.3, 6.6, .8, 6.6, black(), .8, .1); lathe(g, [[3.1, .8], [3.15, 1.2], [3.15, 5.1], [2.8, 5.4], [0, 5.4]], alu(), x, 0, z, 40); print(group(g, x - 3.1, 0, z - 3.1), 6.2, 6.2, 5.42, k => { k.beginPath(); k.arc(3.1, 3.1, 2.8, -pi * .75, pi * -.25); k.fillStyle = '#1b1c1e'; k.fill(); k.translate(3.1, 3.1); k.rotate(-pi / 2); ink(k, 0, -.3, 1.3, 'CS', '#1b1c1e'); ink(k, 0, 1, 1.3, '47', '#1b1c1e'); ink(k, 0, 2.3, 1.3, '35V', '#1b1c1e'); }, 40); }
    { const x = X(780), z = Z(1220); bx(g, x, .1, z, 5.6, 1.9, 2.5, epoxy(), .2, .15); bx(g, x - .5, .05, z + .4, .9, .8, 1.7, solder(), .1, .05); bx(g, x + 5.2, .05, z + .4, .9, .8, 1.7, solder(), .1, .05); print(group(g, x, 0, z), 5.6, 2.5, 2.015, k => { k.fillStyle = '#d5d7d9'; k.fillRect(.6, .1, .5, 2.3); ink(k, 3.2, 1.8, 1.4, 'M7', '#a9acaf', 400); }, 40); }
    smds(g, UNO.smd); // The number on each resistor, and two very small transistors
    for (const t of new Set(UNO.codes.map(c => c[0]))) { const l = UNO.codes.filter(c => c[0] == t), o = print(group(), 1.2, .6, 0, k => marksC(k, silk(t, .6, .52, .44, 0, { c: '#cfd2d4', w: .08 })), 90); l.forEach(([, x, z, r]) => { const a = group(g, x, .483, z), m = new T.Mesh(o.geometry, o.material); m.rotation.x = -pi / 2; a.rotation.y = -r * pi / 180; a.add(m); }); }
    UNO.sot.forEach(([x, z, r]) => { const o = group(g, x, 0, z); o.rotation.y = -r * pi / 180; bx(o, -.65, .1, -1.45, 1.3, 1, 2.9, epoxy(), .08, .08); [[-1.35, -.25], [.6, -1.2], [.6, .7]].forEach(p => bx(o, p[0], 0, p[1], .8, .3, .5, solder(), .05, .04)); });
    { const p = []; for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) p.push([X(1728) + c * 2.54, 0, Z(658) + r * 2.54]); p.forEach(q => bx(g, q[0] - 1.25, 0, q[2] - 1.25, 2.5, 2.5, 2.5, black(), .35, .1)); many(g, pinGeo(8.2), gold(), p.map(q => [q[0], 4.4, q[2]]).map(q => q)); }
    many(g, joint(.72).clone().rotateX(pi), solder(), pins.map(p => [p[0], -t, p[1]])); many(g, new T.CylinderGeometry(.3, .25, 1.4, 8), solder(), pins.map(p => [p[0], -t - .8, p[1]]));
    { // The back, from its own photo
      const b = flip(g, UNO.w), { x, y, lines, dots, big, six, rings } = UNO.back, f = 1 / 18.63; b.position.y = -t; const way = (c, w) => ({ d: lines, x: x(0), y: y(0), s: f, sy: 1 / 18.75, c, w });
      print(b, UNO.w, UNO.h, .012, k => { marksC(k, [way('#041d42', 1), way('#0a3a7c', .5)]); for (const [u, v] of dots) { k.fillStyle = '#041d42'; k.beginPath(); k.arc(x(u), y(v), .42, 0, 7); k.fill(); k.fillStyle = '#0a3a7c'; k.beginPath(); k.arc(x(u), y(v), .2, 0, 7); k.fill(); } }, 24);
      const hole = [...rings.map(([u, v]) => [x(u), .001, y(v)]), ...Object.values(UNO.top).map(p => [UNO.w - p[0], .001, 5.08]), ...Object.values(UNO.low).map(p => [UNO.w - p[0], .001, 48.26])]; many(b, ring(.85, .5), gold(), hole); many(b, new T.CircleGeometry(.5, 16).rotateX(-pi / 2), std('#15181b', .9), hole.map(p => [p[0], .02, p[2]]));
      big.forEach(([u, v, w, h]) => { const o = mesh(b, new T.SphereGeometry(1, 24, 10, 0, 2 * pi, 0, pi / 2), solder(), x(u), 0, y(v)); o.scale.set(w * f / 2, w > 40 ? .9 : .7, h * f / 2); }); many(b, joint(.8), solder(), six.map(([u, v]) => [x(u), 0, y(v)]));
    }
    return g;
  }
  // ---- Screen, seen from the front. The front of the green board is at y 0. The black board sits behind it.
  function lcd(lines) {
    const g = group(), t = 1.6, s = round(0, 0, 80, 36, .5), mh = [[2.5, 2.5], [77.5, 2.5], [2.5, 33.5], [77.5, 33.5]]; mh.forEach(p => holeAt(s, ...p, 1.45)); mesh(g, plate(s, t), mask('#0b5a2c'), 0, -t, 0); many(g, ring(2.3, 1.45), std('#b88a5a', .4, .8), mh.flatMap(p => [[p[0], .001, p[1]], [p[0], -t - .036, p[1]]]));
    print(g, 80, 36, .012, k => { k.strokeStyle = '#1f8f50'; k.lineWidth = .25; for (let i = 0; i < 6; i++) { k.beginPath(); k.moveTo(48 + i * 2, 31.4 + i * .5); k.lineTo(70 - i, 31.4 + i * .5); k.lineTo(75, 29 - i * .4); k.stroke(); } LCD.pads.forEach((n, i) => ink(k, LCD.padX(i), 4.75, 1.15, n)); });
    const pad = Array.from({ length: 16 }, (_, i) => [LCD.padX(i), 0, 1.7]); many(g, ring(.95, .4), gold(), pad); const e = new T.SphereGeometry(1, 20, 12); e.scale(.95, 1.1, 1.05); many(g, e, solder(), pad.map(p => [p[0], .25, p[2]]));
    bx(g, 2.8, 0, 5.4, 74.2, 6.2, 5.5, std('#121315', .4, .3), .3, .1); bx(g, 2.8, 0, 25.1, 74.2, 6.2, 5.6, std('#121315', .4, .3), .3, .1); bx(g, 2.8, 0, 10.7, 4, 6.2, 14.6, std('#121315', .4, .3), .1, .05); bx(g, 72.7, 0, 10.7, 4.3, 6.2, 14.6, std('#121315', .4, .3), .1, .05); [7.6, 28.2].forEach(z => bx(g, 4.6, 6.15, z, 70.6, .12, .28, std('#8d9196', .35, .6), .1, .05)); bx(g, 77, .1, 13, 2.5, 4.4, 11, std('#dfe0e4', .5), .4, .15);
    bx(g, 6.6, 0, 10.6, 66.4, 5.2, 14.8, std('#080b22', .3, 0, { envMapIntensity: .3 }), .1, .05);
    const on = group(g); on.userData.lit = 1; const show = l => { dropAll(on); if (!l) return; const w = 66.1, h = 14.2, c = document.createElement('canvas'); c.width = 1322; c.height = 284; const k = c.getContext('2d'); k.scale(20, 20); const G = k.createLinearGradient(w, 0, 0, 0); G.addColorStop(0, '#3f6bff'); G.addColorStop(.35, '#1f46e6'); G.addColorStop(1, '#1a3bd0'); k.fillStyle = G; k.fillRect(0, 0, w, h);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const d = LCD.dots[l[r]?.[i]] || LCD.dots[' '], x = 4.9 + i * 3.55, y = 1.35 + r * 5.95; for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) { k.fillStyle = d[a] >> b & 1 ? '#f4f8ff' : '#ffffff12'; k.fillRect(x + a * .6, y + b * .7, .55, .65); } }
      const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const a = mesh(on, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: x, toneMapped: false }), 6.7 + w / 2, 5.24, 10.9 + h / 2); a.rotation.x = -pi / 2; a.castShadow = a.receiveShadow = false; };
    show(lines);
    const b = flip(g, 80); b.position.y = -t; const B = LCD.back; // The back, in the photo's own direction
    print(b, 80, 36, .012, k => { k.strokeStyle = '#1f8f50'; k.lineWidth = .22; for (let i = 0; i < 14; i++) { k.beginPath(); k.moveTo(21 + i * .5, 16 + i); k.lineTo(27 + i * 1.6, 26 + (i % 5) * .6); k.lineTo(44 + i * 1.7, 26 + (i % 5) * .6); k.lineTo(47 + i, 21); k.stroke(); } k.strokeStyle = '#eef1f2'; k.lineWidth = .2; k.strokeRect(B.smd.at(-5)[0] - .4, B.smd.at(-5)[1] - .4, 5.7, 2.4); text(k, B.low.map(([x, y, t, s]) => [x, y, t, 0, s])); k.beginPath(); k.arc(B.blobs[0][0], B.blobs[0][1], 5.7, 0, 7); k.stroke(); k.beginPath(); k.arc(B.blobs[1][0], B.blobs[1][1], 6.3, 0, 7); k.stroke(); });
    B.blobs.forEach(([x, z, r]) => mesh(b, new T.SphereGeometry(1, 40, 20, 0, 2 * pi, 0, pi / 2), std('#121214', .3), x, 0, z).scale.set(r, 1.5, r));
    [[8, 7], [8, 28.6], [38, 28.6], [68, 28.6]].forEach(([x, z]) => { bx(b, x, .01, z, 6.5, .06, 3.8, std('#9c7352', .5, .5), .1, .02); const o = group(b, x + 3.2, .1, z + 1.5); o.rotation.y = .7; bx(o, -2.6, 0, -.25, 5.2, 1.3, .5, std('#1a1b1d', .4, .4), .1, .08); });
    const j = [4, 4.1]; bx(b, 32, 0, .7, 41, 2.5, 2.5, black(), .2, .1); const Y = 2.5, th = 1.6, [ox, oz, ow, od] = B.board; bx(b, ox, Y, oz, ow, th, od, mask('#0c0d0f'), .3, .05); const top = Y + th, q = group(b, 0, top, 0);
    const jp = Array.from({ length: 16 }, (_, i) => [33.6 + i * 2.54, 0, 1.95]); many(q, ring(.9, .4), gold(), jp); many(q, joint(.75), solder(), jp);
    print(group(q, ox, 0, oz), ow, od, .012, k => { k.translate(-ox, -oz); k.strokeStyle = '#eef1f2'; k.lineWidth = .22; k.strokeRect(32.5, .8, 40.8, 2.4); k.strokeRect(B.box[0] - .4, B.box[1] - .4, B.box[2] + .8, B.box[3] + .8); k.strokeRect(71.2, 4.6, 3.3, 10.9); B.smd.filter(s => s[1] < 19 && s[0] > 33).forEach(s => k.strokeRect(s[0] - .25, s[1] - .25, s[2] + .5, s[3] + .5)); text(k, B.silk.map(([x, y, t, s]) => [x, y, t, 0, s])); }, 40);
    smds(q, B.smd.filter(s => s[1] < 19 && s[0] > 33)); smds(b, B.smd.filter(s => !(s[1] < 19 && s[0] > 33))); { const [x, z, w, d] = B.chip; chip3(q, x, 0, z, w, d, 8, 2.2, 'PCF8574T', ''); }
    [[1515, 610], [1558, 610], [1602, 610]].forEach(([x], i) => [[806 - 0, 0]].forEach(() => { many(q, new T.BoxGeometry(.9, .16, .8), solder(), [[LCD.bx(1466 + i * 46), .08, 14.1], [LCD.bx(1466 + i * 46), .08, 16.2]]); }));
    { const [x, z, w, d] = B.box; bx(q, x, 0, z, w, 4.6, d, std('#1f63d0', .45), .2, .15); const cx = LCD.bx(1525), cz = LCD.by(612); cyl(q, cx, 4.45, cz, 2.4, .2, std('#0f3f94', .5)); lathe(q, [[2, 4.4], [2.05, 4.85], [0, 4.85]], std('#c5a65a', .35, .9), cx, 0, cz, 28); bx(q, cx - 1.4, 4.86, cz - .28, 2.8, .03, .56, std('#4c3a15', .8), .02, .01); bx(q, cx - .28, 4.86, cz - 1.4, .56, .03, 2.8, std('#4c3a15', .8), .02, .01); }
    { const [x, z, w, d] = B.cap; bx(q, x + 3.4, .2, z, w - 2.6, 4.6, d, black(), .3, .15); [z + 1.2, z + 3.7].forEach(a => { const n = mesh(q, pinGeo(8), gold(), x + 2.4, 2, a); n.rotation.z = -pi / 2; }); }
    bx(q, 71.6, 0, 5, 2.7, 2.6, 10.3, black(), .3, .1); LCD.pins.forEach((_, i) => { const n = mesh(q, pinGeo(9.4), gold(), LCD.tip - 4.7, 1.3, LCD.pinY(i)); n.rotation.z = pi / 2; });
    return { g, show, on, pinY: -t - top - 1.3 };
  }
    // ---- Small parts. Each one stands with its legs at y 0 and goes down into the holes.
  // The turning knob, from the owner's shop photos and a maker's drawing. Its middle is at 0, 0. The row of three legs is at -z.
  const enc3 = (d = -3.5, flat = 1) => {
    const g = group(), w = EC.w / 2, h = EC.h, dark = std('#74787c', .36, .9), cover = steel();
    bx(g, -w + .15, .2, -6, EC.w - .3, 3.5, 12, black(), .5, .12); cyl(g, 0, -.02, 0, 4.2, .3, black(), 4.2, 40); // black base
    { const s = round(-w, -5.3, EC.w, 10.6, .5); s.moveTo(-4.6, -5.3); holeAt(s, 0, 0, 4.35); mesh(g, plate(s, .55), cover, 0, h - .55, 0); for (const z of [-5.95, 5.31]) bx(g, -4.6, h - .56, z, 9.2, .55, .64, cover, .1, .05); }
    for (const x of [-1, 1]) { const o = group(g); o.scale.x = x; bx(o, w - .1, 1.5, -4.9, .5, h - 1.6, 9.8, cover, .15, .1); for (const z of [-4.9, 2.5]) bx(o, w - .1, .5, z, .5, 1.4, 2.4, cover, .1, .08); if (flat) { bx(o, w - .1, .15, -1.3, .5, 1.6, 2.6, cover, .1, .05); bx(o, w + .1, .12, -1.3, 2.5, .4, 2.6, cover, .15, .08); } else { bx(o, w - .1, -2.6, -.9, .5, 4.4, 1.8, cover, .1, .06); const k = bx(group(o, w + .1, -2.6, 0), 0, 0, -.9, 1.5, .45, 1.8, cover, .1, .06); k.parent.rotation.z = -.75; } }
    lathe(g, [[4.35, h - .6], [4.3, h - .15], [3.75, h + .3], [3.5, h + .7], [3.5, h + 4.6], [3.3, h + 4.9], [0, h + 4.9]], dark, 0, 0, 0, 60);
    cyl(g, 0, h + 4.9, 0, 3, .9, alu(), 3, 48); { const a = Math.asin(.5), q = new T.Shape(); q.absarc(0, 0, 3, -a, pi + a); q.closePath(); const m = mesh(g, plate(q, 9.2, { curveSegments: 48, bevelEnabled: true, bevelThickness: .35, bevelSize: .3, bevelOffset: -.3, bevelSegments: 2 }), alu(), 0, h + 5.6, 0); m.userData.d = 1; }
    for (const x of [-2.54, 0, 2.54]) { bx(g, x - .5, 2.5, -EC.back + .1, 1, .5, 2.4, tin(), .1, .06); tube(g, [[x, 2.75, -6], [x, 2.75, -EC.back], [x, d, -EC.back]], .36, tin(), .6); }
    for (const x of [-2.54, 2.54]) tube(g, [[x, 1, 5.4], [x, 1, EC.front], [x, d, EC.front]], .36, tin(), .6);
    return g;
  };
  const buzz = (d = -4) => { const g = group(); lathe(g, [[0, .6], [5.6, .6], [6, 1], [6, 9.4], [5.6, 9.9], [1.3, 9.9], [1.2, 9.6], [1.2, 7]], std('#19191b', .45), 0, 0, 0, 60); cyl(g, 0, 7, 0, 1.2, .1, std('#050506', .9)); print(group(g, -6, 0, -6), 12, 12, 9.92, k => { k.strokeStyle = '#e9ebec'; k.lineWidth = .45; k.beginPath(); k.moveTo(1.5, 6); k.lineTo(3.7, 6); k.moveTo(2.6, 4.9); k.lineTo(2.6, 7.1); k.stroke(); }, 50); lead(g, [[-3.81, d, 0], [-3.81, 1, 0]], tin(), .32); lead(g, [[3.81, d + 1, 0], [3.81, 1, 0]], tin(), .32); return g; };
  const btn = (d = -4) => { const g = group(); bx(g, -6, .4, -6, 12, 3.3, 12, black(), .8, .2); bx(g, -5.7, 3.6, -5.7, 11.4, .5, 11.4, steel(), .5, .1); [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]].forEach(p => cyl(g, p[0], 4, p[1], .75, .4, black())); cyl(g, 0, 3.8, 0, 3.4, 3.6, std('#17181a', .5), 3.3); for (const x of [-2.54, 2.54]) for (const z of [-6.35, 6.35]) lead(g, [[x, d, z], [x, 1.2, z], [x, 1.2, z * .8]], tin(), .4); return g; };
  const npn = (d = -4, up = 3.6, s = -1, say = ['2N', '2222']) => { // s: the flat side looks to -z or +z
    const g = group(), a = .55, q = new T.Shape(); q.absarc(0, 0, 2.35, -a, pi + a); q.closePath(); const m = mesh(g, plate(q, 4.6, { curveSegments: 40, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }), epoxy(), 0, up, 0); m.rotation.y = s < 0 ? 0 : pi; const w = group(g, 0, up + 2.4, s * 1.34); const c = print(w, 4, 3.6, 0, k => { say.forEach((t, i) => ink(k, 2, 1.5 + i * 1.3, 1.05, t, '#a9acaf', 400)); }, 60); c.rotation.set(0, s < 0 ? pi : 0, 0); c.position.set(0, 0, 0);
    for (const x of [-1, 0, 1]) lead(g, [[x * 2.54, d, 0], [x * 2.54, .6, 0], [x * 1.27, 2.4, 0], [x * 1.27, up + .4, 0]], tin(), .24); return g; };
  const plug = () => { const g = group(); bx(g, 0, -5.25, -5.85, 12, 10.5, 11.7, steel(), .2, .2); bx(g, -17, -6.2, -6.8, 18, 12.4, 13.6, std('#1c1d1f', .5), 2, .9); lathe(g, [[2.4, 0], [3.4, 0], [2.9, 6], [2.4, 9], [0, 9]], black(), 0, 0, 0, 24).rotation.z = pi / 2; g.children.at(-1).position.set(-17, 0, 0); return g; };
  // ---- Wires. A jumper wire has a black sleeve at each end.
  const sleeve = (g, x, y, z) => { bx(g, x - 1.24, y + .1, z - 1.24, 2.48, 14, 2.48, black(), .15, .1); mesh(g, pinGeo(7), gold(), x, y - 3, z); };
  const coat = c => pvc(c == BLACK ? '#17181a' : c);
  const jumper = (w, a, b, way) => { // a, b: the points where the ends meet the surface. way: the line it takes when the first end lies flat, seen from above
    const g = group(), m = coat(w.c); g.userData.paint = coat; sleeve(g, ...b); const t = [b[0], b[1] + 14, b[2]], d = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (way) { bx(g, a[0] - 7.1, a[1] - 1.24, a[2] - 1.24, 14, 2.48, 2.48, black(), .15, .1); const L = 10 + d * .12, l = way, n = l.length, up = l.map((q, i) => i < 2 ? a[1] + i * .5 : i == n - 1 ? t[1] + 4 : i == n - 2 ? t[1] + L * .75 : a[1] + 2 + (t[1] + L * .8 - a[1] - 2) * (i - 1) / (n - 3)); cable(g, [...l.map((q, i) => [q[0], up[i], q[1]]), [b[0], t[1] - .6, b[2]]], .72, m); return g; }
    sleeve(g, ...a); const s = [a[0], a[1] + 14, a[2]], L = 8 + d * .16, u = (b[0] - a[0]) * .16, v = (b[2] - a[2]) * .16; cable(g, [[s[0], s[1] - .6, s[2]], [s[0], s[1] + 4, s[2]], [s[0] + u, s[1] + L * .75, s[2] + v], [(s[0] + t[0]) / 2, Math.max(s[1], t[1]) + L, (s[2] + t[2]) / 2], [t[0] - u, t[1] + L * .75, t[2] - v], [t[0], t[1] + 4, t[2]], [t[0], t[1] - .6, t[2]]], .72, m); return g;
  };
  const link = (w, a, b) => { const g = group(); g.userData.paint = coat; const y = a[1] + 1.5; tube(g, [[a[0], a[1] - 3, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], a[1] - 3, b[2]]], .3, tin(), 1.1); tube(g, [[a[0], a[1] + .25, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], a[1] + .25, b[2]]], .62, coat(w.c), 1.1); return g; };
  // ---- Small parts as they stand in a breadboard. The first leg is at 0, 0, and the holes are at y 0.
  const ldr3 = (d = -4, up = 7) => { // GL5528 sheet: 5.1 by 4.3 mm, at most 2.4 mm thick, legs 0.5 mm. The window looks up.
    const g = group(), s = new T.Shape(), a = Math.asin(2.15 / 2.55); s.absarc(0, 0, 2.55, -a, a); s.absarc(0, 0, 2.55, pi - a, pi + a); s.closePath(); mesh(g, plate(s, 2, { curveSegments: 40 }), std('#e6d9bd', .45), 0, up, 0); const top = print(group(g, -2.55, 0, -2.15), 5.1, 4.3, up + 2.015, k => { k.beginPath(); k.ellipse(2.55, 2.15, 2.3, 1.95, 0, 0, 7); k.fillStyle = '#c98f55'; k.fill(); k.strokeStyle = '#5b1f17'; k.lineWidth = .3; k.lineJoin = 'round'; k.beginPath(); k.moveTo(.75, 2.9); for (let i = 0; i < 6; i++) { const x = .95 + i * .64; k.lineTo(x, i % 2 ? 3.35 : .95); k.lineTo(x + .42, i % 2 ? 3.35 : .95); } k.stroke(); }, 80);
    for (const x of [-1, 1]) lead(g, [[x * 1.27, d, 0], [x * 1.27, .6, 0], [x * 1.7, 2.6, 0], [x * 1.7, up + .2, 0]], tin(), .25); return g; };
  const dash = (v, l) => { const o = group(); resBody(o, v, 0, 0, 0); lead(o, [[-l / 2, -4.5, 0], [-l / 2, 0, 0], [l / 2, 0, 0], [l / 2, -4.5, 0]]); o.position.set(l / 2, 1.5, 0); return o; };
  const P1 = PITCH, by = (o, dx = 0, dz = 0) => { o.position.x += dx; o.position.z += dz; return o; }, STAND = {
    ec11: () => by(enc3(), 0, EC.back), btn: () => by(btn(), P1, 2.5 * P1), buzz: () => by(buzz(), 1.5 * P1), npn: () => npn(), ldr: () => by(ldr3(), P1 / 2),
    led: o => { const g = group(); ledTop(g, drawnAs(o)[3], P1 / 2, 5, 0); for (const x of [0, P1]) lead(g, [[x, -3, 0], [x, 5.6, 0]], tin(), .25); return g; }, res: (o, p) => dash(o.p.m3[1], p.span * P1),
    to92: o => by(npn(-4, 3.6, flatWay(o), o.p.m3.slice(1)), o.f.legs[1][1] * P1, o.f.legs[1][2] * P1),
    any: (o, p) => { const g = group(), m = std('#3a3f44', .6), up = o.f.tall || 6; for (const s of bodyOf(o.f, p.span)) s.w ? bx(g, s.x - s.w / 2, .4, s.y - s.h / 2, s.w, up, s.h, m, Math.min(.5, s.w / 3, s.h / 3), .2) : s.a[0] == s.b[0] ? cyl(g, s.a[0], .4, s.a[1], s.r, up, m) : bx(g, s.a[0] - s.r, .4, s.a[1] - s.r, s.b[0] - s.a[0] + 2 * s.r, 2 * s.r, 2 * s.r, m, .2, .1); for (const [, x, y] of legsAt(o.f, { x: 0, y: 0, turn: 0, span: p.span })) lead(g, [[x * P1, -4, y * P1], [x * P1, 1, y * P1]], tin(), .3); return g; }, // No model yet: its true outline as a plain block
  };
  const standOf = o => STAND[drawnAs(o)] || (/^led[ryg]$/.test(drawnAs(o)) ? STAND.led : inTo92(o) ? STAND.to92 : o.p.m3?.[0] == 'res' ? STAND.res : STAND.any);
  // Loose boards, with their contacts at the origin of their record. on: what shows only while the power is on
  const SLAB = { uno: () => ({ g: uno() }), lcd: t => { const s = lcd(t); s.g.remove(s.on); return { g: s.g, on: s.on }; } };
  // ---- A whole project on the desk, from its plan
  function desk(pr) {
    const g = group(), it = [], put = (k, id, o) => { o.userData = { ...o.userData, k, id }; g.add(o); it.push(o); return o; }, F = Object.fromEntries(Object.entries(pr.loose).map(([m, id]) => [m, FIT[pr.cast[id]?.part || id]]));
    P3[pr.id] = k => { const [x, z] = pr.point(k); return [x, k[1] == '.' ? F[k[0]].high[0] + F[k[0]].high[1] : TOP, z]; };
    put('obj', 'bread', bread().g).userData.holes = 1;
    for (const [m, id] of Object.entries(pr.loose)) { const f = F[m], [x, z] = pr.moved({ f }), s = SLAB[pr.cast[id]?.part || id](pr.screen); s.g.position.set(x, f.high[0], z); put('obj', id, s.g).userData.holes = +(m == 'U'); if (s.on) { s.on.position.copy(s.g.position); put('obj', id + 'on', s.on); } }
    for (const o of Object.values(pr.cast)) if (!o.f.mark) { const at = pr.plan.place[o.id], q = group(), [x, z] = holeMm(at.x, at.y); q.position.set(x, TOP, z); q.rotation.y = -at.turn * pi / 2; q.add(standOf(o)(o, at)); put('obj', o.id, q); }
    { const [ux, uz] = pr.moved({ f: FIT[pr.data.board] }), y0 = FIT[pr.data.board].high[0] + 5.4, q = group(), p = plug(); p.position.set(ux - 12, y0, uz + 15); q.add(p); const x = p.position.x - 24, z = p.position.z; cable(q, [[x + 4, y0, z], [x - 14, 6, z + 2], [x - 50, 2.6, z + 30], [x - 110, 2.6, z + 44], [x - 220, 2.6, z + 30]], 2.3, std('#1c1d1f', .55)); put('obj', 'usb', q); }
    pr.wires().forEach(w => { const a = P3[pr.id](w.a), b = P3[pr.id](w.b); put('wire', w.id, w.k == 'link' ? link(w, a, b) : jumper(w, a, b, pr.path(w))); });
    const [x, y, w, h] = pr.box; return { g, it, fam: pr.id, max: 1.5, view: [-.13, .56], focus: [x + 1, 0, y + 4, x + w - 1, 24, y + h + 2] };
  }
  // ---- One part from close by
  const lay = (g, d = 0) => { const o = group(); o.add(g); g.rotation.x = -pi / 2; return o; };
  const pair = (f, e) => { // f and e: a socket at the right and at the left end
     const g = group(); [[0, '#2a6fd0'], [7, '#2f9a4c'], [14, '#d8322b']].forEach(([z, c]) => { const s = (x, d, fe) => { const o = group(g, x, 1.3, z); o.rotation.z = d * pi / 2; bx(o, -1.24, 0, -1.24, 2.48, 14, 2.48, black(), .15, .1); if (!fe) mesh(o, pinGeo(7), gold(), 0, -3, 0); }; s(-40, -1, e); s(40, 1, f); cable(g, [[-26, 1.3, z], [-18, 1.4, z + 1], [-6, 1.2, z - 1.6], [8, 1.2, z + 1.8], [19, 1.4, z], [26, 1.3, z]], .72, pvc(c)); }); return { g, view: [-.3, .75] }; };
  const board = SOLDER3({ ...K, exact: E3.exact, desk: D3, enc3, sockets });
  return {
    data: OWN3({ ...K, sockets }),
    project: k => { const id = /^project (\S+)/.exec(k)?.[1] || k, pr = PLAN[id]; return pr?.solder ? board.soldered(pr) : pr?.made ? desk(pr) : null; }, // The key of a project names its version too, so a new layout gets a new model
    uno() { const g = group(), u = uno(); u.rotation.y = -pi / 2; u.position.set(53.34, 0, 6.2); g.add(u); return { g, low: 3, pins: PINS.uno.map(p => [p.x, 8.5, p.y]), out: 5, view: [-.42, .6] }; },
    lcd() { const g = group(), s = lcd(null); g.add(s.g); return { g, pins: PINS.lcd.map((p, i) => [-1.2, s.pinY, p.y]), view: [-.28, .55], back: 1 }; },
    btn: () => ({ g: btn(-3.6), view: [-.5, .8] }), enc2() { return this.ec11(); }, ec11: () => { const g = group(), k = enc3(-3.5, 0); k.rotation.y = pi; g.add(k); return { g, view: [-.62, 1.0] }; }, buzz: () => ({ g: buzz(-7.6), view: [-.45, .95] }),
    npn: () => { const u = npn(-14, 0.6 + 3, 1); return { g: lay(u), view: [-.35, .7] }; },
    ldr: () => ({ g: ldr3(-9, 1.5), view: [-.4, .72] }),
    mm: () => pair(0), mf: () => pair(1),
    link() { const g = group(); [[0, 24, RED], [6, 15, BLACK], [12, 9, YEL]].forEach(([z, l, c]) => { const q = link({ c }, [0, 3, z], [l, 3, z]); g.add(q); }); return { g, view: [-.4, .85] }; },
    usbb() { const g = group(), p = plug(); p.position.y = 6.2; g.add(p); cable(g, [[-24, 6.2, 0], [-40, 4, 0], [-62, 2.4, 14], [-40, 2.4, 34], [-18, 3.4, 36], [-8, 4, 36]], 2.3, std('#1c1d1f', .55)); const a = group(g, -8, 4, 36); bx(a, 0, -4, -8, 18, 8, 16, std('#1c1d1f', .5), 1.6, .7); bx(a, 18, -2.25, -6, 18.8, 4.5, 12, steel(), .2, .15); return { g, view: [.5, .85] }; },
    ...board.parts,
    ...FAM3({ ...K, sockets, npn, lay, pair }), ...E3, ...D3,
  };
}
