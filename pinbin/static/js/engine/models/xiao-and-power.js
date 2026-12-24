// 3D models of the parts in ../parts/xiao-and-power.js, from the same numbers. Heights are estimates where a photo looks straight down.
import { area, marksC, trace } from '../drawing.js';
import { PINS } from '../core.js';
import { CELL, ROLL, SLIDE, XIAO } from '../parts/xiao-and-power.js';

export function EXACT3(K) {
  const { T, V, pi, std, phy, mask, gold, tin, alu, steel, solder, black, mesh, group, round, plate, bx, cyl, lathe, many, tube, print, smd, flip, pinGeo, joint, ring, holeAt } = K;
  const shapeOf = (pts, s = new T.Shape()) => { pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s; }, drop = (g, x, y, z, rx, rz, h, m = solder()) => { const a = mesh(g, new T.SphereGeometry(1, 20, 10, 0, 2 * pi, 0, pi / 2), m, x, y, z); a.scale.set(rx, h, rz); return a; };

  // USB-C socket. Its opening looks away from the board, to -z. The shell starts at z 0 and is l long.
  function usbC(g, x, y, z, l) {
    const u = group(g, x, y, z), w = 8.94, h = 3.2, q = round(-w / 2, 0, w, h, 1.35); q.holes.push(round(-w / 2 + .3, .3, w - .6, h - .6, 1.08, new T.Path()));
    mesh(u, new T.ExtrudeGeometry(q, { depth: l - .3, bevelEnabled: false, curveSegments: 14 }), steel()); const e = new T.ExtrudeGeometry(round(-w / 2, 0, w, h, 1.35), { depth: .3, bevelEnabled: false, curveSegments: 14 }); mesh(u, e, steel(), 0, 0, l - .3);
    mesh(u, new T.ExtrudeGeometry(round(-w / 2 + .3, .3, w - .6, h - .6, 1.08), { depth: .2, bevelEnabled: false }), std('#0b0c0d', .9), 0, 0, 5.4); bx(u, -3.35, h / 2 - .35, .7, 6.7, .7, 4.8, std('#141517', .6), .3, .1);
    many(u, new T.BoxGeometry(.26, .04, 2.6), gold(), Array.from({ length: 12 }, (_, i) => [-2.75 + i * .5, h / 2 + .36, 2.6])); many(u, new T.BoxGeometry(.26, .04, 2.6), gold(), Array.from({ length: 12 }, (_, i) => [-2.75 + i * .5, h / 2 - .36, 2.6]));
    print(group(u, -w / 2, 0, 0), w, l, h + .012, k => marksC(k, [trace(`M1.7 ${l}v-1.05h1.15l.35 .7h2.5l.35 -.7h1.15v1.05`, '#4a4e52', .09), ...[2.2, 6.75].map(a => area(`M${a - .62} 4.55h1.24v.5h-1.24Z`, '#26282b')), ...[2.2, 6.75].map(a => area(`M${a - .5} 4.95h1v.28h-1Z`, '#eef0f1'))]), 40);
    return u;
  }

  // XIAO ESP32-S3. The top of the board is at y 0. pins: with the two rows of pins that you solder in.
  function xiao({ pins = 0 } = {}) {
    const g = group(), t = 1, { w, h, pinX, pinY, shield, label, usb } = XIAO, s = new T.Shape(), r = 2, b = .3, ys = Array.from({ length: 7 }, (_, i) => pinY(i)), at = ys.flatMap(z => pinX.map(x => [x, z]));
    s.moveTo(r, 0); s.lineTo(w - r, 0); s.absarc(w - r, r, r, -pi / 2, 0); for (const y of ys) s.absarc(w, y, b, -pi / 2, pi / 2, true); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, pi / 2); s.lineTo(r, h); s.absarc(r, h - r, r, pi / 2, pi); for (const y of [...ys].reverse()) s.absarc(0, y, b, pi / 2, -pi / 2, true); s.lineTo(0, r); s.absarc(r, r, r, pi, 1.5 * pi); at.forEach(p => holeAt(s, ...p, .46));
    mesh(g, plate(s, t), mask('#0d0f11'), 0, -t, 0);
    const gilt = std(XIAO.gilt, .34, 1), pad = (() => { const q = new T.Shape(); q.moveTo(-1.26, -.8); q.lineTo(0, -.8); q.absarc(0, 0, .8, -pi / 2, pi / 2); q.lineTo(-1.26, .8); q.lineTo(-1.26, b); q.absarc(-1.28, 0, b, pi / 2, -pi / 2, true); q.closePath(); holeAt(q, 0, 0, .46); return plate(q, .035); })(), pad2 = pad.clone().rotateY(pi);
    for (const y of [0, -t - .035]) { many(g, pad, gilt, ys.map(z => [pinX[0], y, z])); many(g, pad2, gilt, ys.map(z => [pinX[1], y, z])); }
    const tube2 = new T.CylinderGeometry(.455, .455, t, 20, 1, true), inside = std(XIAO.gilt, .4, 1, { side: T.DoubleSide }); many(g, tube2, inside, at.map(p => [p[0], -t / 2, p[1]])); for (const [x, a] of [[0, 0], [w, pi]]) many(g, new T.CylinderGeometry(b, b, t, 12, 1, true, a, pi), inside, ys.map(z => [x, -t / 2, z]));
    print(g, w, h, .012, k => marksC(k, XIAO.front), 50);
    // The metal cover and its white label
    { const [x, z, a, d] = shield, m = steel(); bx(g, x, 0, z, a, 1.75, d, m, .35, .18); const [lx, lz, lw, ld] = label; const l = mesh(g, plate(round(lx, lz, lw, ld, .35), .03), std('#f7f7f9', .5), 0, 1.75, 0); l.castShadow = false; print(group(g, lx, 0, lz), lw, ld, 1.795, k => { k.translate(-lx, -lz); marksC(k, XIAO.words); }, 70); }
    { const [x, z, a, l] = usb; usbC(g, x + a / 2, .02, z, l); many(g, new T.BoxGeometry(.28, .16, .75), solder(), Array.from({ length: 12 }, (_, i) => [5.55 + i * .58, .1, z + l + .3])); for (const k of [x - .32, x + a - .3]) for (const q of [.85, 5.1]) { bx(g, k, 0, q - .75, .62, 1.05, 1.5, steel(), .12, .08); drop(g, k + .31, 0, q, .55, 1, .3); } }
    for (const [x, z] of XIAO.keys) { bx(g, x - .85, .02, z - .95, 1.7, .62, 1.9, std('#24272a', .5), .4, .08); bx(g, x - .78, .6, z - .85, 1.56, .1, 1.7, steel(), .4, .03); lathe(g, [[.68, 0], [.66, .22], [.45, .36], [0, .4]], std('#a9adb0', .3, 1), x, .68, z, 28); for (const q of [-1.22, 1.22]) for (const e of [-.42, .12]) bx(g, x + e, 0, z + q - .12, .3, .12, .24, solder(), .04, .03); }
    XIAO.lamps.forEach(([x, z], i) => { bx(g, x - .5, 0, z - .25, .22, .4, .5, solder(), .04, .03); bx(g, x + .28, 0, z - .25, .22, .4, .5, solder(), .04, .03); bx(g, x - .28, 0, z - .24, .56, .38, .48, std(i ? '#f3e2a8' : '#f0f2ea', .3), .05, .04); });
    for (const [x, z] of [[XIAO.keys[0][0], XIAO.y(356)], [XIAO.keys[1][0], XIAO.y(333)]]) smd(g, x - .38, 0, z - .2, .76, .4, x < 9 ? '#b99a72' : '#1f2022', .3); many(g, new T.BoxGeometry(.24, .05, .24), solder(), [[193, 331], [208, 331], [193, 380], [208, 380], [643, 357], [659, 357], [643, 380], [659, 380]].map(([a, c]) => [XIAO.x(a), .025, XIAO.y(c)]));
    many(g, new T.BoxGeometry(.26, .07, .66), solder(), XIAO.camera.map(([x, z]) => [x, .035, z]));
    { const [x, z] = XIAO.antenna; bx(g, x - 1.3, 0, z - 1.3, 2.6, .35, 2.6, std('#efe6cf', .5), .12, .05); for (const [a, d] of [[-1.62, 0], [1.32, 0]]) bx(g, x + a, 0, z + d - .45, .32, .14, .9, solder(), .05, .03); bx(g, x - 1, 0, z - 1.62, 2, .14, .34, solder(), .05, .03); lathe(g, [[1, .3], [1, 1.15], [.9, 1.25], [.8, 1.2], [.78, .42], [0, .42]], std('#e0b85c', .3, 1), x, 0, z, 36); cyl(g, x, .4, z, .2, .5, std('#e0b85c', .3, 1), .16, 14); }
    // The back, in the direction of its own photo
    const k = flip(g, w); k.position.y = -t; print(k, w, h, .042, c => marksC(c, XIAO.back), 60);
    const flatPad = (x, z, a, d, q = .12) => mesh(k, plate(round(x, z, a, d, q), .035), gilt, 0, 0, 0); many(k, new T.CylinderGeometry(.6, .6, .035, 28), gilt, XIAO.dots.map(([x, z]) => [x, .0175, z])); XIAO.bat.forEach(([, x, z]) => flatPad(x - 1.07, z - .56, 2.14, 1.12, .2)); flatPad(...XIAO.heat, .03);
    XIAO.posts.forEach(([x, z, l]) => { mesh(k, plate(round(x - .5, z - l / 2, 1, l, .5), .035), gilt); drop(k, x, .03, z, .36, l / 2 - .22, .4); }); many(k, ring(.4, .3), std('#aab4bb', .6), XIAO.vias.map(([x, z]) => [x, .001, z]));
    if (pins) { at.forEach(p => { bx(g, p[0] - 1.24, -t - 2.5, p[1] - 1.24, 2.48, 2.45, 2.48, black(), .35, .1); }); many(g, pinGeo(10.4), gold(), at.map(p => [p[0], -4.6, p[1]])); many(g, joint(.72), solder(), at.map(p => [p[0], .03, p[1]])); }
    return g;
  }

  // Battery PX612537, lying on the table. Its foil is a little uneven, and two folds stand up at the long sides.
  function cell(wires = 1) {
    const g = group(), { body, tape, board, folds, words, h, t } = CELL, foil = std('#c6c9cc', .34, .72), amber = std('#d98c08', .22, .05, { transparent: true, opacity: .58 }), mid = t * .45;
    bx(g, body[0], 0, body[1], body[2], t, body[3], foil, 1.7, 1.2); bx(g, body[0] + .3, .5, .15, body[2] - .6, t * .5, h - .3, foil, 1.2, .5); for (const [x, z, w, d] of folds) { bx(g, x, .9, z, w, t - 1.6, .35, foil, .1, .1); bx(g, x, t - .95, z, w, .35, d, foil, .15, .1); }
    { const p = [body[0] + 1.6, body[1] + .8, body[2] - 2.4, body[3] - 1.6]; print(group(g, p[0], 0, p[1]), p[2], p[3], t + .02, k => { k.translate(-p[0], -p[1]); marksC(k, words); }, 46, { metalness: .2 }); }
    bx(g, board[0], mid, board[1], board[2], .8, board[3], mask('#1f6a38'), .2, .05); for (const [z, d] of [[1.2, 4.6], [14.4, 4.4]]) bx(g, board[0] + .5, mid + .8, board[1] + z, 2.4, 1, d, std('#1d1f21', .6), .15, .08); for (const z of [9, 11.9]) bx(g, board[0] - .3, mid + .8, z - .7, 3.4, .35, 1.4, solder(), .4, .1); smd(g, board[0] + .6, mid + .8, 14.2, 1.4, .7);
    { const m = bx(g, tape[0], mid - .5, tape[1], body[0] - tape[0] + .4, 2.9, tape[3], amber, .5, .3), o = bx(g, body[0] - .06, -.05, body[1] - .06, tape[0] + tape[2] - body[0], t + .1, body[3] + .12, amber, 1.2, 1); m.renderOrder = o.renderOrder = 3; m.castShadow = false; }
    if (wires) CELL.wires.forEach(([c, l], i) => { const r = .62, y = (k, n) => k == 0 ? mid + 1.3 : k == 1 ? mid + .8 : k == 2 ? 1.4 : r + (i && k > 3 && k < 9 ? 1.25 : 0), m = phy(c, .42, { clearcoat: .3 }), p = l.map((q, k) => [q[0], y(k), q[1]]); mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => V(...q)), false, 'centripetal'), 220, r, 12), m); const e = p.at(-1); const q = mesh(g, new T.CylinderGeometry(.33, .28, 2.2, 10), tin(), e[0] - 1, e[1], e[2]); q.rotation.z = pi / 2; });
    return g;
  }
  // Slide switch SK-12D07. Its middle leg is at 0, 0 and the board at y 0. ears: the two legs of its metal case
  function slide(ears = 1) {
    const g = group(), { l, w, h, pitch, strip, gap } = SLIDE, y = .35, m = steel(), brown = std('#6e3a2a', .8), L = l / 2, S = strip / 2, G = gap / 2, wall = (pts, holes = []) => { const s = shapeOf(pts); s.holes.push(...holes); const e = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }); e.rotateY(-pi / 2); return e; };
    // The front has one opening for the lever and, below it, a wider one with the brown plate in it
    mesh(g, wall([[-L, 0], [-S, 0], [-S, 1.35], [-G, 1.35], [-G, h - .4], [G, h - .4], [G, 1.35], [S, 1.35], [S, 0], [L, 0], [L, h], [-L, h]]), m, -w / 2 + .3, y, 0);
    // The back: two small feet, a wide opening below, and a bent tab under a slot at the top
    mesh(g, wall([[-L, 0], [-3.45, 0], [-3.35, -.4], [-2.65, -.4], [-S, 0], [-S, .7], [-S + .25, .95], [S - .25, .95], [S, .7], [S, 0], [2.65, -.4], [3.35, -.4], [3.45, 0], [L, 0], [L, h], [-L, h]], [round(-1, h - 2.4, 2, 2.1, .2, new T.Path())]), m, w / 2, y, 0); { const o = group(g, w / 2 - .3, y + h - 1.05, 0); o.rotation.z = .12; bx(o, 0, -1.75, -.92, .28, 1.75, 1.84, m, .1, .08); }
    bx(g, -w / 2 + .32, y + 1.2, -L + .3, w - .64, h - 1.5, l - .6, std('#0e0f10', .9), .1, .05); bx(g, -w / 2 + .1, y + h - .3, -L, w - .1, .3, l, m, .15, .1); for (const z of [-L, L - .3]) bx(g, -w / 2 + .15, y, z, w - .3, h - .1, .3, m, .1, .1);
    bx(g, -w / 2 + .32, y - .05, -L + .4, w - .64, 1, l - .8, brown, .1, .05); bx(g, -w / 2 + .08, y - .08, -S + .06, w - .16, 1.38, strip - .12, brown, .1, .06);
    { const s = new T.Shape(); [[0, -1], [3.2, -1], [3.6, -.6], [3.2, -.2], [3.2, .2], [3.6, .6], [3.2, 1], [0, 1]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: 1.7, bevelSize: .08, bevelThickness: .08, bevelSegments: 2 }); e.rotateX(pi / 2); e.translate(0, 1.85, 0); const o = mesh(g, e, black(), -w / 2 + .1, y + 1.7, 1.1); o.rotation.y = pi; }
    for (const i of [-1, 0, 1]) bx(g, -.13, -3.4, i * pitch - .3, .26, 3.7, .6, tin(), .05, .04); if (ears) for (const z of [-l / 2, l / 2 - .3]) { bx(g, -.45, -3, z, .9, 3.6, .3, m, .1, .06); }
    return g;
  }
  // Battery socket JST-PH. The middle between its two pins is at 0, 0. The pins stand along z.
  const nylon = () => std('#f2f1ec', .42);
  const socketPH = () => { const g = group(), s = round(-2.25, -2.95, 4.5, 5.9, .25); s.holes.push(round(-1.65, -2.35, 3.3, 4.7, .15, new T.Path())); mesh(g, plate(s, 3.4), nylon(), 0, .15, 0); bx(g, -2.2, .15, -2.9, 4.4, 1, 5.8, nylon(), .2, .05);
    // The upper part of the wall has two gaps on the left and one on each short side
    for (const [x, z, a, d] of [[1.65, -2.95, .6, 5.9], [-2.25, -2.95, .6, .75], [-2.25, -1.35, .6, 2.7], [-2.25, 2.2, .6, .75], [-2.25, -2.95, 1.6, .6], [.4, -2.95, 1.85, .6], [-2.25, 2.35, 1.6, .6], [.4, 2.35, 1.85, .6]]) bx(g, x, 3.5, z, a, 2.65, d, nylon(), .08, .06);
    for (const z of [-1, 1]) { const p = mesh(g, pinGeo(8.2, .5), tin(), 0, 1.2, z); p.rotation.x = pi; } return g; };
  const plugPH = (red, dark, up = 17) => { const g = group(), m = nylon(); bx(g, -1.55, 0, -2.25, 3.1, 7, 4.5, m, .15, .1); bx(g, -1.9, 3.2, -2.9, 3.8, 3.8, 5.8, m, .15, .1); for (const z of [-1, 1]) { bx(g, -1.6, 1.2, z - .45, .12, 2, .9, tin(), .05, .03); bx(g, 1.48, 1.2, z - .3, .1, 1.4, .6, std('#8c8a83', .8), .05, .02); cyl(g, 0, 6.98, z, .72, .05, std('#2a2b2d', .9)); mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 6, z), V(0, 9, z), V(-.6, 12, z * 1.1), V(-2.2, up, z * 1.5)]), 40, .58, 12), phy(z < 0 ? red : dark, .42, { clearcoat: .3 })); const c = cyl(g, -2.2, up - .15, z * 1.5, .3, 1.6, tin()); c.rotation.z = .3; mesh(g, new T.SphereGeometry(.58, 16, 8), phy(z < 0 ? red : dark, .42, { clearcoat: .3 }), -2.2, up, z * 1.5).scale.y = .25; } return g; };
  const roll = () => { const g = group(), { out, tape, in: i, w } = ROLL; lathe(g, [[tape, 0], [out, 0], [out, w], [tape, w], [tape, 0]], std('#a85208', .2, 0, { side: T.DoubleSide }), 0, 0, 0, 96); lathe(g, [[i, .1], [tape, .1], [tape, w - .1], [i, w - .1], [i, .1]], std('#efede8', .7, 0, { side: T.DoubleSide }), 0, 0, 0, 96); g.rotation.x = -pi / 2; const o = group(); o.add(g); return o; };
  return {
    exact: { xiao, usbC, cell, slide }, slide: () => ({ g: slide(), view: [-.75, .95] }), jst: () => { const g = group(); g.add(socketPH()); const p = plugPH('#b81410', '#17181a'); p.position.set(9, 0, 0); g.add(p); return { g, view: [-.62, .85] }; }, lipo: () => ({ g: cell(), view: [-.3, .75] }), tape: () => ({ g: roll(), view: [-.62, 1.15] }),
    xiao: () => { const g = group(), u = xiao(); u.position.set(0, 0, 2); g.add(u); return { g, pins: PINS.xiao.map(p => [p.x, p.under ? -1.05 : .05, p.y]), view: [-.35, .72] }; },
  };
}
