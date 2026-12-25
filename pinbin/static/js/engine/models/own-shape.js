// The 3D model of a part whose record brings it. See ../own-shape.js for the numbers. This file knows shapes, and it knows no part.
import { marksC } from '../drawing.js';
import { colorOf3, laid, marksOf } from '../own-shape.js';

export const OWN3 = K => {
  const { T, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, mesh, group, round, plate, bx, lathe, many, print, legs, flip, pinGeo, joint, ring, holeAt, sockets } = K;
  const calm = { envMapIntensity: .6 }, made = { gold, tin, alu, steel, solder, chip: epoxy, board: c => mask(c || '#1f5f3a'), satin: c => phy(c || '#101117', .6, { specularIntensity: .3, ...calm }), metal: c => std(c || '#c9cbcc', .42, .8), black: c => c ? std(c, .55) : black(), glass: c => phy(c || '#e9ebe6', .2, { clearcoat: 1, ...calm }),
    glossy: c => phy(c || '#17191b', .14, { clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: .5 }), plastic: c => phy(c || '#e9ebec', .5, { clearcoat: .2, clearcoatRoughness: .4, envMapIntensity: .5 }), matte: c => std(c || '#8a8d90', .8) }, of = i => (made[i.as] || made.matte)(colorOf3(i));
  const path = (l, s) => { l.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, tips = { up: null, down: null, back: ['x', -pi / 2], front: ['x', pi / 2], left: ['z', pi / 2], right: ['z', -pi / 2] };
  const outward = l => { let s = 0; const p = [[0, l[0][1]], ...l, [0, l.at(-1)[1]]]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }); return s < 0 ? [...l].reverse() : l; }; // A surface that points inward would be invisible
  const ONE = { // o: the place of this one thing
    plate(o, i) { const b = i.bevel || 0, t = i.high, s = i.line ? path(i.line, new T.Shape()) : round(b, b, i.size[0] - 2 * b, i.size[1] - 2 * b, i.r || .01); for (const q of i.holes || []) if (q.length == 3) holeAt(s, ...q); else s.holes.push(round(q[0] - b, q[1] - b, q[2] + 2 * b, q[3] + 2 * b, .02, new T.Path())); mesh(o, plate(s, t - 2 * b, b ? { bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 14 } : { curveSegments: 32 }), i.edge ? [of(i), std(i.edge, .85)] : of(i), 0, b, 0); },
    box(o, i) { const [w, d, h] = i.size; bx(o, 0, 0, 0, w, h, d, of(i), i.r ?? .1, i.bevel ?? Math.min(.12, w / 5, d / 5, h / 5)); },
    round(o, i) { const a = lathe(o, outward(i.line), of(i)), t = tips[i.to || 'up']; if (t) a.rotation[t[0]] = t[1]; },
    rail(o, i) { const x = i.along == 'x', to = l => x ? l.map(([u, v]) => [-u, v]) : l, s = path(to(i.line), new T.Shape()); for (const h of i.holes || []) s.holes.push(path(to(h), new T.Path())); const a = mesh(o, new T.ExtrudeGeometry(s, { depth: i.long, bevelEnabled: false }), of(i)); if (x) a.rotation.y = pi / 2; },
    chip(o, i) { const [w, d, h] = i.size; bx(o, 0, .12, 0, w, h, d, epoxy(), .1, .1); legs(o, 0, 0, 0, w, d, i.legs, h); const b = group(o, w, 0, d); b.rotation.y = pi; legs(b, 0, 0, 0, w, d, i.legs, h); },
    small(o, i) { const [w, d, h] = i.size, x = w > d, k = x ? w : d, on = (from, long, z, high, inset, m, r, b) => x ? bx(o, from, z, inset, long, high, d - 2 * inset, m, r, b) : bx(o, inset, z, from, w - 2 * inset, high, long, m, r, b); // The part itself, its two metal ends and the solder below them
      for (const f of [0, k * .72]) on(f, k * .28, 0, Math.min(.2, h / 2), 0, solder(), .15, .05); for (const f of [k * .17, k * .69]) on(f, k * .14, 0, h, 0, solder(), .05, .04); on(k * .3, k * .4, .01, h, .03, of(i), .05, .03); },
    socket(o, i) { sockets(o, Array.from({ length: i.n }, (_, n) => [n * 2.54, 0]), 0, i.high); },
    print(o, i) { const [w, h] = i.size; print(o, w, h, .012, k => marksC(k, marksOf(i.marks, String)), Math.min(60, 2300 / Math.max(w, h))); },
  };
  const MANY = { // The same thing at many places
    pad(o, i, at) { many(o, ring(i.r, i.hole || .01), gold(), at.map(([x, y, z]) => [x, y + .002, z])); if (i.hole) many(o, new T.CircleGeometry(i.hole, 16).rotateX(-pi / 2), std('#15181b', .9), at.map(([x, y, z]) => [x, y + .02, z])); },
    joint(o, i, at) { many(o, joint(i.r), solder(), at); },
    pin(o, i, at) { const down = i.to == 'down', e = pinGeo(i.long).clone(); if (!down) e.rotateX(pi); e.translate(0, (down ? -1 : 1) * i.long / 2, 0); many(o, e, i.as ? of(i) : gold(), at); if (i.base) for (const [x, y, z] of at) bx(o, x - 1.25, y, z - 1.25, 2.5, 2.5, 2.5, black(), .35, .1); },
  };
  return (d, pins) => {
    const g = group(), back = flip(g, d.size[0]), [turn, tilt] = d.view || [-23, 40]; back.position.y = -(d.thick || 0);
    for (const { i, at, back: b } of laid(d)) {
      const to = b ? back : g; if (MANY[i.is]) { MANY[i.is](to, i, at.map(o => [o.x, o.z, o.y])); continue; }
      for (const o of at) { const u = group(to, o.x, o.z, o.y); u.rotation.y = -o.a * pi / 180; ONE[i.is]?.(u, i); }
    }
    return { g, view: [turn * pi / 180, tilt * pi / 180], pins: (d.pins || []).map(({ at: [x, y, z = 0] }) => [x, z, y]) };
  };
};
