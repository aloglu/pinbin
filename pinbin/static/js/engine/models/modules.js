// 3D models of the parts in ../parts/pico2.js and ../parts/modules.js, from the same numbers. Heights are estimates where a photo looks straight down and no sheet gives them.
import { area, marksC, silk, trace, typed } from '../drawing.js';
import { PINS } from '../core.js';
import { PICO2 } from '../parts/pico2.js';
import { BYJ, COIN, HOLD6, HOLED, KEYS, KNOBCAP, POT, REMOTE, SEG, SG, SLIDER, TILT, dot, gearLine, knobMarks, typedBoard } from '../parts/modules.js';

export function DESK3(K) {
  const { T, V, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, mesh, group, round, plate, bx, cyl, lathe, many, print, flip, pinGeo, joint, ring, holeAt } = K;
  const brass = () => std('#d3a13c', .3, 1), spin = (g, x, z, a) => { const o = group(g, x, 0, z); o.rotation.y = a; return o; }, path = l => l.reduce((s, p, i) => (i ? s.lineTo(...p) : s.moveTo(...p), s), new T.Shape()), tubeOf = (g, pts, r, m, n = 160, k = 12) => mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => V(...q)), false, 'centripetal'), n, r, k), m), shiny = c => phy(c, .42, { clearcoat: .3 });
  // A cut-out shape has flat sides. This makes the round ones smooth and keeps the sharp edges.
  const soft = (e, sharp = .8) => {
    const p = e.attributes.position, n = e.attributes.normal, at = new Map(), a = new T.Vector3(), b = new T.Vector3(), out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e3)).join(); at.has(k) ? at.get(k).push(i) : at.set(k, [i]); }
    for (const l of at.values()) for (const i of l) { a.fromBufferAttribute(n, i); const t = new T.Vector3(); for (const j of l) if (b.fromBufferAttribute(n, j).dot(a) > sharp) t.add(b); t.normalize().toArray(out, i * 3); }
    e.setAttribute('normal', new T.BufferAttribute(out, 3)); return e;
  };
  const wall = (g, r, h, m, x, y, z, from = 0, sweep = 2 * pi) => mesh(g, new T.CylinderGeometry(r, r, h, 56, 1, true, from, sweep), m, x, y + h / 2, z); // Only the outside of a cylinder
  // A wall that shows a print. fn draws in millimetres, x to the right and y down. It stands at z and looks to +z.
  const label = (g, x, y, z, w, h, fn, px = 40, o = {}) => { const u = group(g, x, y, z); u.rotation.x = pi / 2; return print(u, w, h, .012, fn, px, o); };

  // ---- Raspberry Pi Pico 2, without pins, as it comes. The top of the board is at y 0.
  function pico2() {
    const g = group(), P2 = PICO2, { w, h, pinX, pinY } = P2, t = 1, s = new T.Shape(), b = .45, ys = Array.from({ length: 20 }, (_, i) => pinY(i)), at = ys.flatMap(z => pinX.map(x => [x, z])), dz = P2.debugY;
    s.moveTo(.5, 0); s.lineTo(w - .5, 0); s.absarc(w - .5, .5, .5, -pi / 2, 0); for (const y of ys) s.absarc(w, y, b, -pi / 2, pi / 2, true); s.lineTo(w, h - .5); s.absarc(w - .5, h - .5, .5, 0, pi / 2); for (const x of [...P2.debug].reverse()) s.absarc(x, h, b, 0, pi, true); s.lineTo(.5, h); s.absarc(.5, h - .5, .5, pi / 2, pi); for (const y of [...ys].reverse()) s.absarc(0, y, b, pi / 2, -pi / 2, true); s.lineTo(0, .5); s.absarc(.5, .5, .5, pi, 1.5 * pi);
    at.forEach(p => holeAt(s, ...p, .5)); P2.debug.forEach(x => holeAt(s, x, dz, .5)); P2.holes.forEach(p => holeAt(s, ...p, 1.05)); mesh(g, plate(s, t, { curveSegments: 14 }), mask('#12784f'), 0, -t, 0);
    const gilt = std('#e3ab45', .32, 1), bare = std('#b9b44a', .7), pad = (sq, l) => { const q = new T.Shape(); q.moveTo(0, -.8); if (sq) { q.lineTo(l, -.8); q.lineTo(l, .8); } else { q.lineTo(l - .8, -.8); q.absarc(l - .8, 0, .8, -pi / 2, pi / 2); } q.lineTo(0, .8); q.lineTo(0, b); q.absarc(0, 0, b, pi / 2, -pi / 2, true); q.closePath(); holeAt(q, 1.61, 0, .5); return plate(q, .035); };
    const kinds = [[0, pad(0, 2.45)], [1, pad(1, 2.4)]]; for (const [sq, geo] of kinds) { const rows = ys.filter((_, i) => P2.square.includes(i) == !!sq), back = geo.clone().rotateY(pi); for (const y of [0, -t - .035]) { many(g, geo, gilt, rows.map(z => [0, y, z])); many(g, back, gilt, rows.map(z => [w, y, z])); const up = geo.clone().rotateY(pi / 2), l = P2.debug.filter((_, i) => (i == 1) == !!sq); many(g, up, gilt, l.map(x => [x, y, h])); } }
    const inside = std('#d9a03c', .4, 1, { side: T.DoubleSide }); many(g, new T.CylinderGeometry(.49, .49, t, 20, 1, true), inside, [...at, ...P2.debug.map(x => [x, dz])].map(p => [p[0], -t / 2, p[1]])); for (const [x, a] of [[0, 0], [w, pi]]) many(g, new T.CylinderGeometry(b, b, t, 12, 1, true, a, pi), inside, ys.map(z => [x, -t / 2, z])); many(g, new T.CylinderGeometry(b, b, t, 12, 1, true, pi / 2, pi), inside, P2.debug.map(x => [x, -t / 2, h]));
    const deep = { [P2.green]: '#0f8a56', [P2.deep]: '#085236', [P2.light]: '#46ab7c', '#07472c': '#063a24' }, tint = l => l.map(o => deep[o.c] ? { ...o, c: deep[o.c] } : o); // The light in the 3D view makes the same green lighter
    print(g, w, h, .01, k => { marksC(k, tint([area(`M0 0H${w}V${h}H0Z`, P2.green), ...P2.tracks, ...P2.vias.map(p => dot(...p, .17, '#0a4f36')), ...P2.tests.map(p => dot(...p, .9, '#8c7a45')), ...P2.front])); k.globalCompositeOperation = 'destination-out'; for (const p of [...at.map(p => [...p, .5]), ...P2.debug.map(x => [x, dz, .5]), ...P2.holes.map(p => [...p, 1.05]), ...ys.flatMap(y => [[0, y, b], [w, y, b]]), ...P2.debug.map(x => [x, h, b])]) { k.beginPath(); k.arc(...p, 0, 7); k.fill(); } }, 44, { roughness: .55, envMapIntensity: .5 });
    for (const y of [.012, -t - .05]) many(g, ring(1.9, 1.05), bare, P2.holes.map(p => [p[0], y, p[1]])); many(g, new T.CylinderGeometry(.52, .52, .04, 28), gilt, P2.tests.map(p => [p[0], .03, p[1]])); many(g, new T.CylinderGeometry(.28, .28, .04, 18), gilt, [[11.1, .03, 20.3], [11.1, .03, 20.9]]);
    // Small parts. The metal ends of all of them are one mesh, and so is each colour.
    for (const [x, z, a, d, kind, r = 0] of P2.small) { const o = spin(g, x, z, -r * pi / 180), long = a > d, big = Math.max(a, d) > 1.2, y = big ? .62 : .36, e = (long ? a : d) * .26, m = std({ c: '#b98a4e', r: '#1d1f21', l: '#f3e8bd' }[kind], kind == 'l' ? .3 : .55);
      if (long) { bx(o, -a / 2, 0, -d / 2, e, y, d, solder(), .06, .05); bx(o, a / 2 - e, 0, -d / 2, e, y, d, solder(), .06, .05); bx(o, -a / 2 + e * .9, 0, -d / 2 + .02, a - 1.8 * e, y * .96, d - .04, m, .05, .04); } else { bx(o, -a / 2, 0, -d / 2, a, y, e, solder(), .06, .05); bx(o, -a / 2, 0, d / 2 - e, a, y, e, solder(), .06, .05); bx(o, -a / 2 + .02, 0, -d / 2 + e * .9, a - .04, y * .96, d - 1.8 * e, m, .05, .04); } }
    const flat = (l, y, words, px = 70) => { const [x, z, a, d] = l; print(group(g, x, 0, z), a, d, y, k => { k.translate(-x, -z); marksC(k, words); }, px); };
    { const [x, z, a, d] = P2.chip, p = Array.from({ length: 15 }, (_, i) => .7 + i * .4); bx(g, x, .02, z, a, .85, d, epoxy(), .1, .07); flat(P2.chip, .885, P2.chipWords); many(g, new T.BoxGeometry(.34, .08, .2), solder(), p.flatMap(q => [[x + .02, .05, z + q], [x + a - .02, .05, z + q]])); many(g, new T.BoxGeometry(.2, .08, .34), solder(), p.flatMap(q => [[x + q, .05, z + .02], [x + q, .05, z + d - .02]])); }
    { const [x, z, a, d] = P2.memory; bx(g, x, .08, z, a, .7, d, epoxy(), .06, .06); flat(P2.memory, .795, P2.otherWords); many(g, new T.BoxGeometry(.24, .1, .5), solder(), Array.from({ length: 4 }, (_, i) => x + .25 + i * .5).flatMap(q => [[q, .06, z - .2], [q, .06, z + d + .2]])); }
    { const [x, z, a, d] = P2.power; bx(g, x, .02, z, a, .75, d, epoxy(), .06, .06); flat(P2.power, .785, P2.otherWords); many(g, new T.BoxGeometry(.36, .08, .24), solder(), Array.from({ length: 5 }, (_, i) => z + .27 + i * .48).flatMap(q => [[x - .08, .05, q], [x + a + .08, .05, q]])); }
    bx(g, 15.35, 0, 9.3, 2.55, .12, 3, solder(), .08, .04); P2.coils.forEach(([x, z, a, d], i) => bx(g, x, .08, z, a, i ? .95 : 1.15, d, std('#2a2c2f', .75), .25, .12)); cyl(g, 12.05, 1.03, 19.05, .17, .01, std('#c9ccce', .6));
    { const [x, z, a, d] = P2.diode; bx(g, x, .1, z, a, 1, d, epoxy(), .12, .12); flat(P2.diode, 1.115, P2.otherWords); for (const q of [z - .65, z + d - .25]) bx(g, x + .28, 0, q, a - .56, .4, .9, solder(), .06, .05); }
    { const [x, z, a, d] = P2.sot; bx(g, x, .08, z, a, .8, d, epoxy(), .06, .07); for (const [u, v] of [[16.75, 17.4], [16.25, 18.55], [17.25, 18.55]]) bx(g, u, .02, v, .3, .16, .65, solder(), .04, .03); }
    { const [x, z, a, d] = P2.clock; for (const [u, v] of [[x - .25, z - .2], [x + a - .75, z - .2], [x - .25, z + d - .7], [x + a - .75, z + d - .7]]) bx(g, u, 0, v, 1, .1, .9, solder(), .05, .03); bx(g, x, .04, z, a, .3, d, gilt, .3, .05); bx(g, x + .1, .3, z + .1, a - .2, .42, d - .2, std('#a8a29a', .34, .85), .3, .08); flat(P2.clock, .73, P2.otherWords); }
    { // The button with the name BOOTSEL
      const [x, z, a, d] = P2.key; for (const [u, v] of [[.15, -.45], [2.35, -.45], [.15, d - .15], [2.35, d - .15]]) bx(g, x + u, 0, z + v, .65, .25, .6, solder(), .06, .05); bx(g, x, .05, z, a, 1.3, d, std('#2a2c2f', .6), .2, .08); const q = path([[.75, .1], [a - .75, .1], [a - .1, .95], [a - .1, d - .95], [a - .75, d - .1], [.75, d - .1], [.1, d - .95], [.1, .95]]); q.closePath(); mesh(g, plate(q, .14), std('#8f9397', .4, .9), x, 1.33, z); for (const [u, v] of [[.02, .02], [a - .8, .02], [.02, d - .8], [a - .8, d - .8]]) bx(g, x + u, 1.3, z + v, .78, .2, .78, std('#e9eaea', .35, .4), .2, .06); bx(g, x + .55, 1.4, z + .45, 2.4, .65, 3.2, std('#f3ead7', .5), 1.1, .18); }
    { // Micro USB. Its opening is narrow below and looks away from the board, and its lips bend outwards.
      const [x, z, a, l] = P2.usb, u = group(g, x + a / 2, .03, z), H = 2.6, out = [[-2.75, 0], [2.75, 0], [3.75, .95], [3.75, H], [-3.75, H], [-3.75, .95]], small = out.map(([p, q]) => [p * .92, q * .82 + .22]), q = path(out); q.closePath(); const hole = new T.Path(); small.forEach((p, i) => i ? hole.lineTo(...p) : hole.moveTo(...p)); hole.closePath(); q.holes.push(hole); mesh(u, new T.ExtrudeGeometry(q, { depth: l - .75, bevelEnabled: false }), steel(), 0, 0, .7); const lid = path(out); lid.closePath(); mesh(u, new T.ExtrudeGeometry(lid, { depth: .3, bevelEnabled: false }), steel(), 0, 0, l - .3);
      { const p = [], wide = small.map(([v, y]) => [v * 1.17, (y - 1.3) * 1.36 + 1.38]); small.forEach((c, i) => { const j = (i + 1) % 6, e = small[j], f = wide[i], h2 = wide[j], cut = .06, k = (m, n) => [m[0] + (n[0] - m[0]) * cut, m[1] + (n[1] - m[1]) * cut], [c1, e1, f1, h1] = [k(c, e), k(e, c), k(f, h2), k(h2, f)]; p.push(...c1, .8, ...e1, .8, ...h1, 0, ...c1, .8, ...h1, 0, ...f1, 0); }); const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); e.computeVertexNormals(); mesh(u, e, std('#bfc3c6', .24, 1, { side: T.DoubleSide })); }
      mesh(u, (() => { const e = path(small); e.closePath(); return new T.ExtrudeGeometry(e, { depth: .2, bevelEnabled: false }); })(), std('#0d0e0f', .85), 0, 0, 4.2); bx(u, -1.75, 1.35, 1.2, 3.5, .55, 3.2, std('#141517', .6), .08, .06); many(u, new T.BoxGeometry(.3, .05, 2.6), gold(), [-1.3, -.65, 0, .65, 1.3].map(v => [v, 1.33, 2.6]));
      print(group(u, -a / 2, 0, 0), a, l, H + .015, k => marksC(k, [...[1.15, 5.85].map(v => trace(`M${v} 1.45V2.5M${v + .05} 1.45h.35`, '#5d6266', .4)), ...[.85, 5.25].map(v => area(`M${v} 4.35h1.6v.75h-1.6Z`, '#26282b')), area('M3.1 4.55h1.5v.5h-1.5Z', '#26282b')]), 40);
      for (const v of [6.7, 12.4]) bx(g, v, 0, 3.55, 2.1, .3, 1.55, solder(), .1, .08); many(g, new T.BoxGeometry(.3, .14, 1.1), solder(), Array.from({ length: 5 }, (_, i) => [9.25 + i * .65, .08, 4.65])); for (const v of [x - .05, x + a - .45]) bx(g, v, 0, .3, .5, 1, 1.5, steel(), .1, .08);
    }
    const k = flip(g, w); k.position.y = -t; print(k, w, h, .02, c => { marksC(c, P2.back); }, 44, { roughness: .5 }); P2.pads.forEach(([x, z]) => mesh(k, plate(round(x - .73, z - .73, 1.46, 1.46, .22), .035), gilt)); for (const [x, z, a, d] of P2.posts) { mesh(k, plate(round(x - a / 2 - .2, z - d / 2 - .15, a + .4, d + .3, .6), .035), solder()); const e = mesh(k, new T.SphereGeometry(1, 20, 10, 0, 2 * pi, 0, pi / 2), solder(), x, .03, z); e.scale.set(a / 2, .5, d / 2); }
    return { g, pins: PINS.pico2.map(p => [p.x, p.under ? -1.1 : .06, p.y - P2.up]), view: [-.32, .66] };
  }

  // ---- Number displays. The black front looks up, and its bottom is at y 0.
  function seg(k) {
    const g = group(), { w } = k, S = SEG, body = std(S.body, .5), t = S.t, s = round(0, 0, w, S.h, .3); s.holes.push(round(.9, .9, w - 1.8, S.h - 1.8, .2, new T.Path())); mesh(g, plate(s, t - S.low - .5), body, 0, S.low, 0);
    { const f = k.back ? 1.9 : 1; for (const x of [0, w - f]) for (const z of [0, S.h - f]) bx(g, x, 0, z, f, S.low + .4, f, body, .2, .08); } bx(g, 0, t - .55, 0, w, .55, S.h, body, .3, .05);
    print(g, w, S.h, t + .05, c => { marksC(c, [area(`M.3 .3H${w - .3}V${S.h - .3}H.3Z`, S.face), ...k.face]); }, 30, { roughness: .42, envMapIntensity: .35 }).receiveShadow = false; bx(g, .8, 2.3, .8, w - 1.6, 2, S.h - 1.6, phy('#25272a', .25, { clearcoat: .8, clearcoatRoughness: .1 }), .1, .05);
    if (k.back) { const b = flip(g, w); b.position.y = 2.3; print(b, w, S.h, .015, c => marksC(c, k.back), 30, { roughness: .35 }); label(g, 0, t, S.h, w, t, c => marksC(c, k.side)); }
    many(g, new T.CylinderGeometry(.5, .62, .35, 20), solder(), k.legs.map(p => [p[0], 2.15, p[1]])); many(g, pinGeo(8.2, .51), tin(), k.legs.map(p => [p[0], -1.1, p[1]]));
    return { g, pins: k.legs.map(p => [p[0], -4.2, p[1]]), view: k.back ? [-.3, .7] : [-.55, .85] };
  }

  // ---- Slide switches with three legs. The middle leg is at 0, 0, and the lower edge of the case at y 0.
  function slider(k) {
    const g = group(), { l, w, h, lever, ears, full, ear, holes, hole, metal } = SLIDER[k], bare = k == 'bare', m = bare ? std('#26282b', .42, .25) : steel(), t = .4, base = std('#8a4a2b', .7), edge = std('#c98a62', .8), top = (() => { const s = full ? round(-full / 2, -ear / 2, full, ear, .8) : round(-l / 2, -w / 2, l, w, .15); const o = round(-3.3, -1.6, 6.6, 3.2, .3, new T.Path()); s.holes.push(o); if (full) for (const q of [-1, 1]) holeAt(s, q * holes / 2, 0, hole); return s; })();
    mesh(g, plate(top, t, { curveSegments: 28 }), m, 0, h - t, 0); if (full) for (const q of [-1, 1]) bx(g, -l / 2, h - .55, q > 0 ? ear / 2 - .1 : -w / 2, l, .55, (w - ear) / 2 + .1, m, .1, .1);
    for (const q of [-1, 1]) { bx(g, -l / 2, 1.1, q > 0 ? w / 2 - t : -w / 2, l, h - 1.2, t, m, .1, .08); for (const x of [-3.45, 1.35]) { bx(g, x + .1, -.15, q > 0 ? w / 2 - t : -w / 2, 2, 1.5, t, m, .1, .08); bx(g, x + (bare ? .1 : .3), -.35, q > 0 ? w / 2 - 1.1 : -w / 2 + .1, bare ? 1 : 1.5, .32, 1, m, .1, .06); } }
    if (!bare) for (const x of [-l / 2, l / 2 - t]) bx(g, x, 1.1, -w / 2 + .1, t, h - 1.3, w - .2, m, .08, .06);
    // The brown plate looks out between the tabs
    { const W = w / 2, X = l / 2, s = path([[-X, -W], [-3.55, -W], [-3.55, -W + .5], [-1.25, -W + .5], [-1.25, -W], [1.25, -W], [1.25, -W + .5], [3.55, -W + .5], [3.55, -W], [X, -W], [X, W], [3.55, W], [3.55, W - .5], [1.25, W - .5], [1.25, W], [-1.25, W], [-1.25, W - .5], [-3.55, W - .5], [-3.55, W], [-X, W]]); s.closePath(); mesh(g, plate(s, 1.1), base);
      for (const q of [-1, 1]) { for (const [x, a] of [[-X, X - 3.55], [-1.25, 2.5], [3.55, X - 3.55]]) bx(g, x + .02, .03, q * W - .04, a - .04, 1.04, .08, edge, .05, .03); bx(g, q * X - .04, .03, -W + .02, .08, 1.04, w - .04, edge, .05, .03); } }
    bx(g, -l / 2 + .5, 1.15, -w / 2 + .5, l - 1, h - 1.9, w - 1, std('#121314', .8), .1, .05); bx(g, -3.2, h - 1.2, -1.45, 5.2, .7, 2.9, std('#1b1c1e', .5), .15, .08);
    { const r = .16, s = new T.Shape(); s.moveTo(-1.5, 0); s.lineTo(1.5, 0); s.lineTo(1.5, lever - .25); const n = 5; for (let i = 0; i < n; i++) { const x = 1.5 - i * .6; s.lineTo(x - .12, lever); s.lineTo(x - .3, lever); s.lineTo(x - .46, lever - .28); s.lineTo(x - .6, lever - .28 + (i == n - 1 ? 0 : .06)); } s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: 2.7, bevelSize: .07, bevelThickness: r, bevelSegments: 2 }); e.translate(-1.6, h, -1.35); mesh(g, e, black()); }
    for (const i of [-1, 0, 1]) { const x = i * SLIDER.pitch; if (bare) { bx(g, x - .2, -3.6, -.4, .4, 3.8, .8, tin(), .08, .06); } else { bx(g, x - .75, -1.1, -.2, 1.5, 1.3, .4, tin(), .1, .06); bx(g, x - .35, -2, -.2, .7, 1.2, .4, tin(), .08, .06); const o = group(g, x, -1.95, 0); o.rotation.x = -.5; bx(o, -.35, -.85, -.2, .7, .95, .4, tin(), .15, .06); } mesh(g, new T.TorusGeometry(.5, .09, 8, 20, 4.4), brass(), x, -.02, .5).rotation.x = pi / 2; }
    const o = group(); o.add(g); const [X, Z] = full ? [9.85, 3] : [5.25, 3]; g.position.set(X, 0, Z); return { g: o, pins: [-1, 0, 1].map(i => [X + i * 3, bare ? -3.4 : -2.2, Z]), view: [-.32, 1.02] };
  }

  // ---- Caps for knobs. They stand on their open end.
  const teeth = (r, n, deep, flatAt) => { const p = new T.Path(); for (let i = 0; i <= n * 4; i++) { const a = -i / (n * 4) * 2 * pi, q = r - (i % 4 < 2 ? 0 : deep), x = q * Math.cos(a), y = Math.min(q * Math.sin(a), flatAt); i ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); return p; };
  function metalCap(k) {
    const o = KNOBCAP[k], g = group(), r = o.d / 2, h = o.h, m = { black: phy('#1b1d20', .4, { metalness: .65, clearcoat: .3 }), gold: std('#e3ab52', .4, .9), silver: std('#c3c6c9', .36, 1) }[k], cut = { black: std('#d5d8da', .16, 1), gold: std('#f0bd5a', .14, 1), silver: std('#eceeef', .12, 1) }[k], z0 = h - o.rim * .9, n2d = pts => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, wallT = o.n ? .55 : .4;
    if (o.n) { // Fine grooves, with a smooth ring above them and, on the silver one, below them
      const s = n2d(gearLine(o.n, r, .28, .2)); s.holes.push(new T.Path().absarc(0, 0, r - wallT, 0, 2 * pi, true)); const y1 = h - 4.1; mesh(g, soft(plate(s, y1 - o.foot, { curveSegments: 60 })), m, 0, o.foot, 0); lathe(g, [[r - wallT, 0], [r - .12, 0], [r, .15], [r, Math.max(.2, o.foot)], [r - .05, Math.max(.2, o.foot)]], m, 0, 0, 0, 90);
      lathe(g, [[r - 1, y1], [r - .02, y1], [r - .02, y1 + .35], [r - .2, y1 + .5], [r - .2, y1 + .7], [r - .02, y1 + .85], [r - .02, y1 + 1.2], [r - .2, y1 + 1.35], [r - .2, y1 + 1.55], [r - .02, y1 + 1.7], [r - .02, z0]], m, 0, 0, 0, 90);
    } else lathe(g, [[r - wallT, 0], [r - .1, 0], [r, .12], [r, z0]], m, 0, 0, 0, 90);
    { const gap = .22 / r, e = l => l.map(p => new T.Vector2(...p)); mesh(g, new T.LatheGeometry(e([[r - .02, z0], [r - o.rim, h]]), 90, pi + gap, 2 * pi - 2 * gap), cut); lathe(g, [[r - .16, z0], [r - o.rim - .02, h - .12]], k == 'silver' ? std('#6d7175', .5, .8) : cut, 0, 0, 0, 90); } // The line on the top is cut through the edge too
     lathe(g, [[r - o.rim, h - .01], [0, h - .01]], m, 0, 0, 0, 60); lathe(g, [[r - wallT, 0], [r - wallT, h - .6], [0, h - .6]], std(k == 'black' ? '#33363a' : k == 'gold' ? '#b57a2c' : '#a9adb0', .5, .8, { side: T.BackSide }), 0, 0, 0, 60);
    print(group(g, -r, 0, -r), o.d, o.d, h + .012, c => { c.translate(r, r); marksC(c, knobMarks(k)); }, 60, { roughness: .42, metalness: k == 'black' ? .25 : .55 });
    // Plastic inside: a tube with small teeth for the shaft and one flat side
    const pl = std(k == 'black' ? '#5b5f64' : k == 'gold' ? '#c9c4bb' : '#e6e6e3', .6), tubeR = k == 'gold' ? r - wallT : 4.1, s = new T.Shape(); s.absarc(0, 0, tubeR, 0, 2 * pi); s.holes.push(teeth(3.05, 18, .28, 2.45)); mesh(g, soft(plate(s, k == 'gold' ? h - 3 : h - 5, { curveSegments: 60 })), pl, 0, 1.2, 0); cyl(g, 0, h - 4.2, 0, tubeR, .4, std('#5b5a56', .8));
    if (k != 'gold') { const q = new T.Shape(); q.absarc(0, 0, r - wallT, 0, 2 * pi); q.holes.push(new T.Path().absarc(0, 0, r - 2.1, 0, 2 * pi, true)); mesh(g, soft(plate(q, h - 5, { curveSegments: 60 })), pl, 0, k == 'silver' ? 1.6 : .5, 0); for (let i = 0; i < 4; i++) { const a = group(g); a.rotation.y = i * pi / 2 + .5; bx(a, tubeR - .3, 2.2, -.9, r - 2.1 - tubeR + .6, h - 6.5, 1.8, pl, .1, .05); } }
    const all = group(); g.position.set(r, 0, r); all.add(g); return { g: all, view: [.1, .78] };
  }
  function screwCap() { // Grey plastic, a green top, and a brass tube that a small screw at the side presses on the shaft
    const o = KNOBCAP.screw, g = group(), r = o.d / 2, h = o.h, m = std('#4d5157', .62), s = path(gearLine(o.n, r, .6, .42, .5)); s.closePath(); s.holes.push(new T.Path().absarc(0, 0, r - 1.5, 0, 2 * pi, true)); const e = plate(s, h - 1.2, { curveSegments: 60 }), p = e.attributes.position; for (let i = 0; i < p.count; i++) { const q = 1 - .1 * p.getY(i) / h; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } e.computeVertexNormals(); mesh(g, soft(e), m);
    const R1 = r * .905; lathe(g, [[R1 - .56, h - 1.25], [6.86, h - .85], [6.75, h - .8]], m, 0, 0, 0, 72); lathe(g, [[6.75, h - 1], [6.7, h - .45], [6.45, h - .12], [6, h], [0, h + .12]], std('#1d8a3c', .5, 0, { envMapIntensity: .5 }), 0, 0, 0, 72); bx(g, -.48, h - .02, -5.6, .96, .16, 4.8, std('#f1f3f1', .5), .1, .05);
    lathe(g, [[r - 1.5, 0], [r - 2, 9], [0, h - 1.6]], std('#3a3d42', .7, 0, { side: T.DoubleSide }), 0, 0, 0, 60); lathe(g, [[3, .8], [3, 10], [4.35, 10], [4.35, .8], [3, .8]], std('#c79a45', .32, 1, { side: T.DoubleSide }), 0, 0, 0, 60); cyl(g, 0, 9.5, 0, 3, .2, std('#15130c', .9)); for (let i = 0; i < 7; i++) { const a = group(g); a.rotation.y = i * 2 * pi / 7; bx(a, 5.6, 1.6, -.35, 1.2, 8, .7, std('#7c8187', .6), .1, .05); }
    // The hole for the screw, in the side that the white line points away from
    { const a = group(g, 0, 5.6, r * .955); a.rotation.x = pi / 2; lathe(a, [[1.85, -.3], [1.7, .28], [1.35, .28], [1.35, -.6]], m, 0, 0, 0, 36); const c = mesh(a, new T.CylinderGeometry(1.36, 1.36, .05, 28), std('#141516', .9), 0, .13, 0); c.castShadow = false; lathe(a, [[1, 0], [.9, .05], [0, .05]], std('#8a6c34', .5, .8), 0, .13, 0, 28); }
    const all = group(); g.position.set(r, 0, r); all.add(g); return { g: all, view: [.22, .95] };
  }

  // ---- Holder for six AA batteries. The wires leave at the back.
  function aa6() {
    const g = group(), H6 = HOLD6, { w, h, t, wall: q, floor: f } = H6, m = std('#1d1f21', .5), s = round(0, 0, w, h, .8), wire = std('#b9b6b0', .28, 1); for (const i of H6.holes) holeAt(s, H6.x(i), 28.5, 1.6); for (const i of [0, 1, 2, 3, 4, 5]) { const up = H6.spring(i); if (up || i == 5) s.holes.push(round(H6.x(i) - 2.6, up ? 6 : 5, 5.2, 3.2, .4, new T.Path())); } mesh(g, plate(s, f), m);
    for (const z of [0, h - q]) bx(g, 0, .2, z, w, t - .2, q, m, .3, .25);
    // The low walls between the batteries, and at the two ends. They go up in a curve to the corners.
    const curve = (low, high, l) => { const c = new T.Shape(); c.moveTo(0, 0); c.lineTo(l, 0); c.lineTo(l, high); c.bezierCurveTo(l - 9, high, l - 9, low, l - 17, low); c.lineTo(17, low); c.bezierCurveTo(9, low, 9, high, 0, high); c.closePath(); return c; }, side = (x, th, low, high) => { const e = new T.ExtrudeGeometry(curve(low, high, h - .4), { depth: th, bevelEnabled: false, curveSegments: 16 }); e.rotateY(-pi / 2); e.translate(th, 0, 0); mesh(g, e, m, x, .7, .2); };
    for (let i = 0; i < 5; i++) side(H6.x(i) + 6.85, 1, 7.4, 14); side(.02, 1.7, 8.9, 15); side(w - 1.72, 1.7, 8.9, 15); for (const x of [1.6, w - 2.6]) bx(g, x, 8.6, 18, 1, 2.4, 21, m, .2, .2);
    print(g, w, h, f + .015, k => marksC(k, H6.marks), 14, { roughness: .8 });
    for (let i = 0; i < 6; i++) { const x = H6.x(i), up = H6.spring(i), a = spin(g, x, up ? q : h - q, up ? 0 : pi); // a: the spring. b: the brass contact at the other end
      { const p = [], turns = 5; for (let j = 0; j <= 130; j++) { const v = j / 130, r = 4.9 - 2.3 * v ** .8, y = v * turns * 2 * pi; p.push(V(r * Math.cos(y), 8.4 + r * Math.sin(y), .5 + v ** 1.15 * 9.5)); } mesh(a, new T.TubeGeometry(new T.CatmullRomCurve3(p), 260, .38, 8), wire); }
      const b = spin(g, x, up ? h - q : q, up ? pi : 0), c = lathe(b, [[2.9, 0], [2.9, .3], [2.3, .75], [1.2, .5], [1.1, 0]], brass(), 0, 8.4, 0, 36); c.rotation.x = pi / 2; const n = mesh(b, new T.SphereGeometry(1.25, 20, 10, 0, 2 * pi, 0, pi / 2), brass(), 0, 8.4, .1); n.rotation.x = pi / 2;
      for (const [u, z, r] of [[x, up ? h : 0, up ? 0 : pi]]) { const e = spin(g, u, z, r), star = new T.Shape(); for (let j = 0; j < 32; j++) { const y = j * pi / 16, d = j % 4 < 2 ? 2.7 : 2.1; j ? star.lineTo(d * Math.cos(y), d * Math.sin(y)) : star.moveTo(d * Math.cos(y), d * Math.sin(y)); } star.closePath(); mesh(e, new T.ExtrudeGeometry(star, { depth: .25, bevelEnabled: false }), brass(), 0, 8.4, .01); const d = lathe(e, [[1.6, .3], [1.3, .55], [.9, .1], [0, .05]], brass(), 0, 8.4, 0, 28); d.rotation.x = pi / 2; }
      const e = spin(g, x, up ? 0 : h, up ? pi : 0), o = lathe(e, [[3.1, .02], [2.9, .12], [2.7, .02]], m, 0, 8.4, 0, 40); o.rotation.x = pi / 2; const d = mesh(e, new T.CircleGeometry(.6, 18), std('#050506', .9), 0, 8.4, .02); d.castShadow = false; }
    for (let i = 0; i < 5; i += 2) for (const [z, x] of [[h + .01, H6.x(i) + 7.3], [-.01, H6.x(i) + 7.3]]) { const d = mesh(g, new T.PlaneGeometry(1, 4.6), std('#060607', .9), x, 8, z); if (z < 0) d.rotation.y = pi; d.castShadow = false; }
    H6.wires.forEach(([c, , l], i) => { const r = .8, p = l.map(([x, z], j) => [x, j ? j == 1 ? 1.6 : r + (i && j > 2 && j < 6 ? .1 : 0) : 3.2, z]); tubeOf(g, [[l[0][0], 4, 3], ...p], r, shiny(c)); const [x, , z] = p.at(-1), n = mesh(g, new T.CylinderGeometry(.32, .25, 4.2, 10), tin(), x - 1.6, r, z - 1.1); n.rotation.set(0, -.6, pi / 2); });
    const all = group(); g.position.z = 33; all.add(g); return { g: all, pins: H6.wires.map(([, , l]) => { const [x, z] = l.at(-1); return [x - 2, .8, z + 32]; }), view: [.42, .8] };
  }

  // ---- Boards with holes. The side for the parts is up.
  function holed(k) {
    const b = HOLED[k], g = group(), t = b.brown ? 1.2 : 1.6, s = round(0, 0, b.w, b.h, .5); b.bolts.forEach(p => holeAt(s, ...p, b.brown ? .9 : 1.05)); mesh(g, plate(s, t), b.brown ? std('#a8602a', .7) : mask('#0e5c43'), 0, -t, 0);
    const at = b.at, d = new T.CircleGeometry(b.brown ? .5 : .46, 14), dark = std(b.brown ? '#1f1108' : '#0d1f1a', .9), metal = b.brown ? std('#c5793f', .34, 1) : std('#cfd1d2', .32, 1); for (const y of b.brown ? [-t - .036] : [.002, -t - .036]) { many(g, ring(b.brown ? .95 : .88, .46), metal, at.map(p => [p[0], y, p[1]])); if (b.ends) many(g, plate(round(-1, -.74, 2, 1.48, .74), .035), metal, Array.from({ length: b.r - 2 }, (_, r) => b.y(r + 1)).flatMap(z => [[1.9, y, z], [b.w - 1.9, y, z]])); }
    many(g, d.clone().rotateX(-pi / 2), dark, at.map(p => [p[0], .012, p[1]])); many(g, d.clone().rotateX(pi / 2), dark, at.map(p => [p[0], -t - .012, p[1]])); if (b.brown) print(g, b.w, b.h, .014, c => marksC(c, typedBoard), 22); return { g, view: [-.35, .75] };
  }

  // ---- Turning knob. It lies on its back, and the shaft goes up from 0, 0.
  function pot10k() {
    const g = group(), P0 = POT, y = P0.back, r = P0.r, zinc = std('#b8a05a', .34, 1), paper = std('#c9761f', .6), m = std('#c3c6c8', .34, 1);
    lathe(g, [[0, 0], [r - .9, 0], [r - .3, .3], [r - .1, .9], [r - .1, y - 1.5]], zinc, 0, 0, 0, 72); { const s = new T.Shape(); s.moveTo(-7.5, P0.base); s.lineTo(-7.5, 4); s.absarc(0, 0, r, pi - .49, 2 * pi + .49, false); s.lineTo(7.5, P0.base); s.closePath(); mesh(g, plate(s, 1.4, { curveSegments: 40 }), paper, 0, y - 1.45, 0); print(group(g, -8.5, 0, -8.5), 17, 21, y - .035, k => { k.translate(8.5, 8.5); marksC(k, silk('B10K', 0, -6.5, 1.15, 0, { c: '#f3e3c8' })); }, 40); }
    { const s = path([[-5.6, -5.7], [5.6, -5.7], [7.8, -2.2], [7.8, 2.2], [5.6, 5.7], [-5.6, 5.7], [-7.8, 2.2], [-7.8, -2.2]]); s.closePath(); mesh(g, plate(s, .9, { bevelEnabled: true, bevelSize: .1, bevelThickness: .15, bevelSegments: 2 }), m, 0, y + .1, 0); lathe(g, [[5.4, y + 1], [5.1, y + 1.7], [3.6, P0.front]], m, 0, 0, 0, 56); bx(g, -8.6, y - .4, -1.4, .7, P0.front + 1.9 - y + .4, 2.8, m, .1, .1); } // The small tab stops the part from turning
    for (const a of [.62, pi - .62, pi + .62, -.62]) { const o = group(g); o.rotation.y = a; bx(o, 5.9, y + .9, -.85, 2.5, .32, 1.7, zinc, .2, .1); bx(o, 7.9, y - 3, -.85, .45, 4.2, 1.7, zinc, .1, .1); }
    { const p = [[3.05, P0.front - .1]]; for (let q = P0.front; q < P0.front + P0.thread - .3; q += .75) p.push([3.5, q + .12], [3.5, q + .3], [3.08, q + .55], [3.08, q + .68]); p.push([3.1, P0.front + P0.thread], [2.6, P0.front + P0.thread]); lathe(g, p, m, 0, 0, 0, 48); }
    { const top = P0.front + P0.l, y0 = top - P0.cut, n = 18; lathe(g, [[2.95, P0.front + P0.thread - .3], [2.95, y0], [0, y0]], m, 0, 0, 0, 48); for (const q of [0, 1]) { const s = new T.Shape(), c = .5, a0 = Math.asin(c / 2.95); const pts = [[Math.sqrt(2.95 ** 2 - c * c), c]]; for (let i = 0; i <= n; i++) { const a = a0 + (pi - 2 * a0) * i / n, d = i % 2 ? 2.68 : 2.95; pts.push([d * Math.cos(a), d * Math.sin(a)]); } pts.push([-Math.sqrt(2.95 ** 2 - c * c), c]); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); const e = mesh(g, plate(s, P0.cut - .3, { bevelEnabled: true, bevelSize: .12, bevelThickness: .3, bevelOffset: -.12, bevelSegments: 2 }), m, 0, y0, 0); e.rotation.y = q * pi + pi / 3; } }
    for (const i of [-1, 0, 1]) { const x = i * P0.legs; lathe(g, [[1.6, y - .06], [1.35, y + .3], [.75, y + .3], [.55, y]], tin(), x, 0, 8.5, 32); cyl(g, x, y - .2, 8.5, .62, .25, std('#5b5f63', .6)); bx(g, x - 1.15, y - 1.7, P0.base - .7, 2.3, 2.1, 1.1, tin(), .1, .08); bx(g, x - .5, y - 1.3, P0.base, 1, .45, P0.leg - P0.base, tin(), .3, .1); }
    const all = group(); g.position.set(8.5, 0, 8.5); all.add(g); return { g: all, pins: [-1, 0, 1].map(i => [8.5 + i * 5, y - 1, 24.4]), view: [-.45, .95] };
  }

  // ---- Small arm motor. The body stands on its narrow end, as in the sheet, and the shaft goes up.
  function servo() {
    const g = group(), { w, d, body: B, top, ear, earT, shaft: X } = SG, blue = phy('#1a3cc9', .25, { clearcoat: .7, clearcoatRoughness: .15 }), deep = phy('#1734b4', .28, { clearcoat: .6 }), white = std('#f3f3ef', .45);
    bx(g, 0, 0, 0, w, 4.4, d, blue, .5, .25); bx(g, 0, 4.5, 0, w, 11.8, d, blue, .5, .15); bx(g, 0, 16.4, 0, w, B - 16.4, d, blue, .5, .25);
    { const s = round(-4.6, 0, 32, d, .4); for (const q of [-1, 1]) { const x = q < 0 ? -2.1 : 24.9; holeAt(s, x, d / 2, 1.1); } mesh(g, plate(s, earT, { curveSegments: 24 }), deep, 0, ear, 0); for (const x of [-4.62, 26.1]) bx(g, x, ear - .02, d / 2 - .45, 1.32, earT + .04, .9, std('#0a1a66', .8), .05, .02); for (const x of [-2.1, 24.9]) { const e = mesh(g, new T.CylinderGeometry(.4, .4, earT + .03, 14), std('#0a1a66', .8), x, ear + earT / 2, 2.2); e.castShadow = false; } }
    lathe(g, [[6.15, B - .1], [6.15, top - .4], [5.8, top], [2.9, top], [2.9, top - .5]], deep, X, 0, d / 2, 60); { const s = new T.Shape(); s.absarc(12.4, d / 2, 2.7, 0, 2 * pi); mesh(g, plate(s, top - B - .1, { curveSegments: 28 }), deep, 0, B, 0); cyl(g, 12.4, top - .15, d / 2, .75, .1, std('#8f959a', .4, .9)); }
    cyl(g, X, top - .3, d / 2, 2.75, .5, white, 2.75, 40); { const s = path(gearLine(21, 2.35, .22, .16)); s.closePath(); holeAt(s, 0, 0, .8); mesh(g, plate(s, 3.6), white, X, top, d / 2); cyl(g, X, top + .4, d / 2, .8, .1, std('#3a3d40', .6)); }
    print(g, w, d, B + .015, k => marksC(k, silk('TOWER PRO', 18.6, 6.7, .8, -90, { c: '#6f8cff', l: 7, w: .12 })), 40);
    label(g, 1.2, 14.6, d, 20.4, 13, k => { const y = '#e9dc8e', J = '#17181a'; marksC(k, [area('M0 0H20.4V13H0Z', '#141517'), trace('M1.2 .7H19.2Q19.7 .7 19.7 1.2V11.8Q19.7 12.3 19.2 12.3H1.2Q.7 12.3 .7 11.8V1.2Q.7 .7 1.2 .7Z', y, .15), typed('TOWER PRO', 1.6, 3.5, 2.5, 15.4, { c: y, wt: 700 }), typed('TM', 17.4, 2.3, 1, 1.7, { c: y }), area('M1.4 4.4H19V9.3H1.4Z', y), typed('Micro Servo', 2, 6.7, 2.4, 16.4, { c: J, wt: 700 }), typed('Digital 9g', 5, 8.8, 1.7, 10.4, { c: J, wt: 700 }), typed('SG90', 7, 11.8, 2, 6.4, { c: y, wt: 700 })]); }, 50);
    // The cable, 250 mm long on the sheet. Here only its start.
    SG.cable.forEach((c, i) => { const z = 4.9 + i * 1.3; tubeOf(g, [[2, 3.6, z], [-1, 3.6, z], [-5, 2.6, z], [-10, .7, z + .3], [-20, .66, z + .5]], .63, shiny(c), 60); const e = mesh(g, new T.CylinderGeometry(.3, .3, 2.2, 10), tin(), -20.8, .66, z + .5); e.rotation.z = pi / 2; }); bx(g, -1.1, 1.8, 3.6, 1.4, 3.6, 5.2, black(), .4, .2);
    const all = group(); g.position.set(22.4, 0, .3); all.add(g); return { g: all, pins: SG.cable.map((_, i) => [2.6, .7, 5.7 + i * 1.3]), view: [-.45, 1.05] };
  }

  // ---- Step motor. It lies on its back, with the shaft up.
  function stepper() {
    const g = group(), { r, h, shaft, boss } = BYJ, m = std('#c9cdd0', .4, .92), blue = std('#2b78cc', .45);
    lathe(g, [[0, 0], [r - 1, 0], [r - .2, .3], [r, 1], [r, h - .9], [r - .5, h - .2], [r - 1.2, h], [0, h]], m, 0, 0, 0, 80); { const s = new T.Shape(), R0 = BYJ.holes / 2, e = BYJ.ear; s.moveTo(-R0, -e); s.lineTo(R0, -e); s.absarc(R0, 0, e, -pi / 2, pi / 2); s.lineTo(-R0, e); s.absarc(-R0, 0, e, pi / 2, 1.5 * pi); for (const q of [-1, 1]) holeAt(s, q * R0, 0, BYJ.hole); mesh(g, plate(s, .8, { curveSegments: 28 }), m, 0, h - 1, 0); }
    lathe(g, [[boss, h - .1], [boss, h + 1.3], [boss - .2, h + 1.5], [2.55, h + 1.5]], m, 0, 0, -shaft, 44); { const c = std('#c08d3a', .34, 1); cyl(g, 0, h, -shaft, 2.5, 4, c, 2.5, 40); const s = new T.Shape(), a = Math.acos(1.5 / 2.5); s.absarc(0, 0, 2.5, a, pi - a); s.absarc(0, 0, 2.5, pi + a, 2 * pi - a); s.closePath(); const e = mesh(g, plate(s, 6, { bevelEnabled: true, bevelSize: .15, bevelThickness: .2, bevelOffset: -.15, bevelSegments: 2, curveSegments: 24 }), c, 0, h + 4, -shaft); e.rotation.y = pi / 2; }
    for (const [x, z] of [[4.5, 1], [-5, 3.4], [0, 0], [6.4, -5.5]]) lathe(g, [[.75, h], [.6, h + .12], [0, h + .14]], std('#aeb2b5', .3, 1), x, 0, z, 20); many(g, new T.BoxGeometry(2.2, .6, .5), std('#6d7174', .6, .8), [0, 1, 2, 3].map(i => i * pi / 2 + .5).map(a => [Math.cos(a) * (r - .15), h - 2.4, Math.sin(a) * (r - .15)]).slice(0, 0).concat([[0, 1.6, r - .2]]));
    bx(g, -BYJ.box / 2, 2.2, 8, BYJ.box, 15.6, BYJ.out - 8, blue, .5, .35); bx(g, -5.4, 4, BYJ.out - .4, 10.8, 5, .9, std('#1c5fae', .5), .2, .15);
    { const b = flip(g, 0); print(group(b, -11, 0, -11), 22, 22, .02, k => { const G = '#2f8f5b'; k.translate(11, 11); marksC(k, [dot(0, 0, 11, '#dfe2e3'), typed('STEP MOTOR', -8, -3.4, 2.7, 16, { c: G, wt: 700 }), typed('28BYJ-48', -7, .6, 2.9, 14, { c: G, wt: 700 }), typed('5V DC', -4.2, 4.2, 2.7, 8.4, { c: G, wt: 700 })]); }, 26); }
    BYJ.cable.forEach(([c], i) => { const x = (i - 2) * 1.7, e = (i - 2) * 2.5 + 1.4; tubeOf(g, [[x, 6.5, 16], [x, 6.4, 18.5], [x + .7, 4.4 + i * .1, 22], [x * .6 + 2, 1.9, 26.5], [e, 2.6, 30.4], [e, 2.9, 32.5]], .66, shiny(c), 60); });
    { const o = nylonPlug(); o.position.set(-4.9, 0, 31); g.add(o); }
    const all = group(); g.position.set(21, 0, 14.5); all.add(g); return { g: all, pins: BYJ.cable.map((_, i) => [22.4 + (i - 2) * 2.5, 3, 49.6]), view: [-.45, .92] };
  }
  const nylonPlug = () => { const o = group(), m = std('#f2f1ec', .45); bx(o, 0, 0, 0, 12.6, 5.6, 5.8, m, .2, .15); bx(o, .8, 5.5, .6, 11, .35, 1.2, m, .1, .1); for (let i = 0; i < 5; i++) { const x = 6.3 + (i - 2) * 2.5; bx(o, x - .5, 5.55, 2.3, 1, .06, 2.2, std('#8d8b84', .7), .1, .02); const d = mesh(o, new T.PlaneGeometry(1.5, 1.7), std('#3a3b3d', .9), x, 2.8, 5.82); d.castShadow = false; } return o; };

  // ---- Flat keypad, with its cable
  function keypad() {
    const g = group(), Q = KEYS, y = .8, foil = std('#e2e2dc', .4), line = std('#b2b5b1', .35, .6); mesh(g, plate(round(0, 0, Q.w, Q.h, 3), y, { bevelEnabled: true, bevelSize: .12, bevelThickness: .1, bevelOffset: -.12, bevelSegments: 2 }), std('#222527', .55)); print(g, Q.w, Q.h, y + .17, k => marksC(k, Q.marks), 24, { roughness: .6, envMapIntensity: .5 });
    // A key stands up a very little
    const [a, b] = Q.size; [...Q.all].forEach((t, i) => { const [x, z] = Q.at(i); bx(g, x - a / 2 - .5, y + .08, z - b / 2 - .5, a + 1, .06, b + 1, std('#222527', .55), 1, .01); });
    const z0 = Q.h - 1, l = Q.l + 1, n = 60, up = v => .35 + 2.6 * Math.sin(Math.min(1, Math.max(0, v)) * pi) ** 2; const e = new T.PlaneGeometry(Q.cable, l, 1, n); e.rotateX(-pi / 2); const p = e.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, up(p.getZ(i) / l + .5)); e.computeVertexNormals(); mesh(g, e, std('#e2e2dc', .4, 0, { side: T.DoubleSide }), 34.5, 0, z0 + l / 2);
    for (let j = 0; j < 8; j++) { const q = new T.PlaneGeometry(1, l, 1, n); q.rotateX(-pi / 2); const o = q.attributes.position; for (let i = 0; i < o.count; i++) o.setY(i, up(o.getZ(i) / l + .5) + .03); q.computeVertexNormals(); mesh(g, q, line, 34.5 + (j - 3.5) * 2.4, 0, z0 + l / 2).castShadow = false; }
    bx(g, 23.6, 0, 160, 21.8, 2.5, 15, black(), .2, .1); for (let j = 0; j < 8; j++) { const x = 34.5 + (j - 3.5) * 2.54; bx(g, x - .5, 2.48, 168.4, 1, .06, 4.2, tin(), .2, .02); const d = mesh(g, new T.PlaneGeometry(.95, .95), std('#040405', .9), x, 1.25, 175.01); d.castShadow = false; }
    return { g, view: [-.35, .72] };
  }

  // ---- Small remote control
  function remote() {
    const g = group(), Q = REMOTE, { w, h, t } = Q, m = std('#2b2e32', .62), r = 5; { const s = round(.7, .7, w - 1.4, h - 1.4, r - .7), e = plate(s, t - 1.6, { bevelEnabled: true, bevelSize: .7, bevelThickness: .8, bevelSegments: 4, curveSegments: 14 }); mesh(g, e, m, 0, .8, 0); }
    mesh(g, plate(round(...Q.face, 3.6), .12), std('#141517', .5, 0, { envMapIntensity: .45 }), 0, t - .02, 0); print(g, w, h, t + .115, k => marksC(k, Q.marks), 26, { roughness: .5, envMapIntensity: .45 });
    const key = new T.SphereGeometry(5, 32, 8, 0, 2 * pi, 0, .98); key.scale(1, .06, 1); key.translate(0, -.03, 0); // Each key is a very low bubble in clear plastic
    many(g, key, phy('#ffffff', .15, { transparent: true, opacity: .1, clearcoat: 1, clearcoatRoughness: .1 }), Q.keys.map(([x, z]) => [x, t + .1, z])).renderOrder = 3;
    { const e = mesh(g, new T.SphereGeometry(2.4, 24, 12, 0, 2 * pi, 0, pi / 2), phy('#3a2a3f', .15, { clearcoat: 1 }), w / 2, t / 2, .25); e.rotation.x = -pi / 2; e.scale.set(1, .45, 1); } // The light that nobody can see leaves here
    { const b = flip(g, w); print(b, w, h, .02, k => marksC(k, [trace(`M${w / 2 - 8} ${h - 14}h16v11h-16Z`, '#15171a', .25), ...silk('CR2025', w / 2, h - 7.6, 1.6, 0, { c: '#4a4e53' })]), 16); bx(g, w / 2 - 8.5, .6, h - .55, 17, t - 2.4, .7, std('#34383d', .6), .2, .15); for (let i = 0; i < 5; i++) bx(g, w - .3, 1.8, h - 12 + i * 1.4, .35, 2.6, .5, std('#1d1f22', .7), .1, .05); }
    return { g, view: [-.35, .72] };
  }

  // ---- Tilt switch. It lies on its side, and its legs point to the right.
  function tilt() {
    const g = group(), u = group(g, 0, TILT.d / 2, TILT.d / 2), r = TILT.d / 2, l = TILT.l; u.rotation.z = -pi / 2; lathe(u, [[r - .35, .02], [r - .1, 0], [r, .25], [r, l - .4], [r - .2, l - .05], [r - .7, l], [0, l - .4]], phy('#17181a', .3, { clearcoat: .6, clearcoatRoughness: .2 }), 0, 0, 0, 56); cyl(u, 0, .02, 0, r - .3, .1, std('#c9a24c', .3, 1)); cyl(u, 0, l - .6, 0, 1.9, .55, std('#c8b98a', .6));
    { const e = new T.CylinderGeometry(r + .012, r + .012, l - 1, 40, 1, true, -1.35, 2.7); e.rotateZ(pi / 2); const o = print(group(), l - 1, 2.7 * r, 0, k => { marksC(k, [...TILT.words.map(q => ({ ...q, x: 1, y: 4.2 })), typed('LONGSHAN', 3.4, 1.7, 1.2, 7, { c: '#c9ccca' }), typed('SW-520D', 1, 6.9, 1.75, 8.2, { c: '#dfe1e0', wt: 700 })]); }, 60), q = e.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, 1 - q.getY(i), q.getX(i)); o.removeFromParent(); o.geometry.dispose(); o.geometry = e; g.add(o); o.rotation.set(-pi / 2, 0, 0); o.position.set(l / 2, r, r); }
    for (const z of [-1.2, 1.2]) { const e = mesh(g, new T.CylinderGeometry(.3, .3, TILT.leg, 14), gold(), l + TILT.leg / 2 - .1, r, r + z); e.rotation.z = pi / 2; } return { g, pins: [1.4, 3.8].map(z => [23.4, r, z]), view: [-.35, .75] };
  }

  // ---- Holder for a round flat battery. Its legs go down at 3.6 and 20 mm farther.
  function coin() {
    const g = group(), C0 = COIN, { r, h, inner, x: X } = C0, m = std('#222426', .6), s = new T.Shape(), a = Math.asin(6.1 / r); s.moveTo(0, -4.6); s.lineTo(5, -4.6); s.lineTo(X - r * Math.cos(a), -6.1); s.absarc(X, 0, r, pi + a, 3 * pi - a, false); s.lineTo(5, 4.6); s.lineTo(0, 4.6); s.closePath();
    mesh(g, soft(plate(s, 1.9, { curveSegments: 40 })), m); { const q = s.clone(), p = new T.Path(), c = Math.asin(3.4 / inner); p.moveTo(1.3, -3.4); p.lineTo(1.3, 3.4); p.lineTo(X - inner * Math.cos(c), 3.4); p.absarc(X, 0, inner, pi - c, -pi + c, true); p.closePath(); q.holes = [p]; mesh(g, soft(plate(q, h - 1.9, { curveSegments: 40 })), m, 0, 1.9, 0); }
    bx(g, 0, h - .1, -4.6, 1.3, 1.6, 9.2, m, .2, .15); bx(g, 10.6, 1.86, -3.4, 13.4, .06, 6.8, std('#0b0c0d', .9), .2, .02);
    { const k = steel(); bx(g, 2.6, 1.9, -2.3, .35, h - .6, 4.6, k, .2, .08); const e = group(g, 2.9, h + .9, 0); e.rotation.z = -.55; bx(e, 0, -.3, -2.3, 2.5, .3, 1.7, k, .2, .08); bx(e, 0, -.3, .6, 2.5, .3, 1.7, k, .2, .08); const f = group(g, 4.7, h - .5, 0); f.rotation.z = -1.35; bx(f, 0, 0, -2, 2.2, .3, 4, k, .3, .08); }
    for (const q of [-1, 1]) { const c = [[23, 2.05, q * 1.1], [20, 2.3, q * 1.1], [16, 3.4, q * 1], [12.6, 4.6, q * 1.1], [11.3, 4.1, q * 1.25]]; const p = new T.CatmullRomCurve3(c.map(v => V(...v))).getPoints(40), sh = new T.Shape(); p.forEach((v, i) => i ? sh.lineTo(v.x, v.y) : sh.moveTo(v.x, v.y)); [...p].reverse().forEach(v => sh.lineTo(v.x, v.y - .28)); sh.closePath(); mesh(g, new T.ExtrudeGeometry(sh, { depth: 1.15, bevelEnabled: false }), steel(), 0, 0, q * 1.15 - .575); } bx(g, 21.2, 1.95, -1.9, 3.2, .3, 3.8, steel(), .3, .06);
    many(g, new T.TorusGeometry(1.25, .07, 6, 28).rotateX(pi / 2), std('#34373a', .6), [[12.2, 1.92, -7.4], [20.6, 1.92, -6.6], [18.9, 1.92, 7.4], [10, 1.92, 6]]);
    for (const x of [3.6, 23.6]) bx(g, x - .15, -3.4, -.7, .3, 3.6, 1.4, tin(), .1, .08); const o = group(); g.position.set(0, 0, r); o.add(g); return { g: o, pins: [[3.6, -3, r], [23.6, -3, r]], view: [-.4, .85] };
  }

  return {
    pico2, seg4: () => seg(SEG.four), seg1: () => seg(SEG.one), 'switch-ss12': () => slider('ears'), 'switch-slide': () => slider('bare'), aa6, pot10k, servo, stepper, keypad, 'ir-remote': remote, tilt, coin,
    'kcap-black': () => metalCap('black'), 'kcap-gold': () => metalCap('gold'), 'kcap-silver': () => metalCap('silver'), kcap: screwCap, ...Object.fromEntries(Object.keys(HOLED).map(k => ['perf-' + k, () => holed(k)])),
  };
}
