// The 3D model of a part whose record brings it. See ../own-shape.js for the numbers. This file knows shapes, and it knows no part.
import { fontsOf, marksC } from '../drawing.js';
import { bodyRings, corners, curved, endRings, sidesOf, windingRows } from '../curves.js';
import { bentAt, colorOf3, laid, marksOf } from '../own-shape.js';

export const OWN3 = K => {
  const { T, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, mesh, group, round, plate, bx, many, print, legs, flip, pinGeo, joint, ring, holeAt, sockets, tube, V } = K;
  const calm = { envMapIntensity: .6 }, made = { gold, tin, alu, steel, solder, chip: epoxy, board: c => mask(c || '#1f5f3a'), satin: c => phy(c || '#101117', .6, { specularIntensity: .3, ...calm }), metal: c => std(c || '#c9cbcc', .42, .8), black: c => c ? std(c, .55) : black(), glass: c => phy(c || '#e9ebe6', .2, { clearcoat: 1, ...calm }),
    glossy: c => phy(c || '#17191b', .14, { clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: .5 }), plastic: c => phy(c || '#e9ebec', .5, { clearcoat: .2, clearcoatRoughness: .4, envMapIntensity: .5 }), matte: c => std(c || '#8a8d90', .8) }, own = (e, c = e.color) => { // A material that the model brings itself
      const o = { ...e.light !== undefined && { envMapIntensity: e.light }, ...e.see && { transparent: true, opacity: e.see, depthWrite: false }, ...e.both && { side: T.DoubleSide } }, r = e.rough ?? .6;
      return e.coat || e.shine !== undefined || e.gloss !== undefined ? phy(c, r, { metalness: e.metal || 0, clearcoat: e.coat || 0, clearcoatRoughness: e.gloss || 0, specularIntensity: e.shine ?? 1, ...o }) : std(c, r, e.metal || 0, o); };
  let stuff = {}; const of = i => stuff[i.as] ? own(stuff[i.as], colorOf3(i)) : (made[i.as] || made.matte)(colorOf3(i));
  const path = (l, s) => { l.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, tips = { up: null, down: null, back: ['x', -pi / 2], front: ['x', pi / 2], left: ['z', pi / 2], right: ['z', -pi / 2] };
  const outward = l => { let s = 0; const p = [[0, l[0][1]], ...l, [0, l.at(-1)[1]]]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }); return s < 0 ? [...l].reverse() : l; }; // A surface that points inward would be invisible
  const around = l => l.reduce((s, [x, y], k) => { const [u, v] = l[(k + 1) % l.length]; return s + x * v - u * y; }, 0) < 0 ? [...l].reverse() : l; // The other way around, three.js builds the walls of its holes inside out, and the person looks through them
  const inside = q => Array.isArray(q[0]) ? path(curved(q), new T.Path()) : null, facets = e => { e = e.toNonIndexed(); e.computeVertexNormals(); return e; };
  // Rows of points become one surface. Between two rows that lie at the same place, the light changes at once. A fourth number of a point says how light it is
  const skin = (rows, closed) => {
    const w = rows[0].length, all = rows.flat(), to = closed ? w : w - 1, at = []; for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c < to; c++) { const a = r * w + c, b = r * w + (c + 1) % w; at.push(a, b, b + w, a, b + w, a + w); }
    const v = k => all[k], six = at.reduce((s, _, k) => { if (k % 3) return s; const [a, b, c] = [v(at[k]), v(at[k + 1]), v(at[k + 2])]; return s + a[0] * (b[2] * c[1] - b[1] * c[2]) + a[2] * (b[1] * c[0] - b[0] * c[1]) + a[1] * (b[0] * c[2] - b[2] * c[0]); }, 0); if (six < 0) for (let k = 0; k < at.length; k += 3) [at[k + 1], at[k + 2]] = [at[k + 2], at[k + 1]]; // Its front looks outward
    const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(all.flatMap(([x, y, z]) => [x, z, y]), 3)); if (all[0].length > 3) e.setAttribute('color', new T.Float32BufferAttribute(all.flatMap(p => [p[3], p[3], p[3]]), 3)); e.setIndex(at); e.computeVertexNormals(); return e;
  }, tinted = new Map(), tint = m => { if (!tinted.has(m)) { const t = m.clone(); t.vertexColors = true; tinted.set(m, t); } return tinted.get(m); };
  const ONE = { // o: the place of this one thing
    plate(o, i) { const [b, v = b] = [].concat(i.bevel || 0), t = i.high, s = i.line ? path(around(curved(i.line)), new T.Shape()) : round(b, b, i.size[0] - 2 * b, i.size[1] - 2 * b, i.r || .01); for (const q of i.holes || []) if (inside(q)) s.holes.push(inside(q)); else if (q.length == 3) holeAt(s, ...q); else s.holes.push(round(q[0] - b, q[1] - b, q[2] + 2 * b, q[3] + 2 * b, .02, new T.Path())); const fine = Math.max(0, ...(i.holes || []).map(q => q.length == 3 && !inside(q) ? sidesOf(q[2]) / 2 : 0)), e = plate(s, t - 2 * v, b ? { bevelEnabled: true, bevelSize: b, bevelThickness: v, bevelSegments: 3, curveSegments: Math.max(12, fine), ...i.inset && { bevelOffset: -b } } : { curveSegments: Math.max(12, fine) }); if (i.taper) { const p = e.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 - (1 - i.taper) * (p.getY(k) + v) / t; p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); } e.computeVertexNormals(); } mesh(o, smoothed(e, !i.smooth), i.edge ? [of(i), std(i.edge, .85)] : of(i), 0, v, 0); },
    rod(o, i) { const h = i.high; const n = i.sides || sidesOf(Math.max(i.r, i.r2 || 0)); if (i.hole) { const s = new T.Shape(); if (i.sides) path(Array.from({ length: n }, (_, k) => [i.r * Math.cos(k / n * 2 * pi), i.r * Math.sin(k / n * 2 * pi)]), s); else s.absarc(0, 0, i.r, 0, 2 * pi); holeAt(s, 0, 0, i.hole); mesh(o, smoothed(plate(s, h, { curveSegments: n / (i.sides ? 1 : 2) }), true), of(i)); return; } const [from, long] = i.sweep || [0, 360]; const e = new T.CylinderGeometry(i.r2 ?? i.r, i.r, h, n, 1, !!i.open, from * pi / 180, long * pi / 180); mesh(o, i.sides < 13 ? facets(e) : e, of(i), 0, h / 2, 0); }, // A nut has flat sides
    sheet(o, i) { if (i.size) mesh(o, new T.PlaneGeometry(...i.size).rotateX(-pi / 2), of(i), i.size[0] / 2, 0, i.size[1] / 2); else mesh(o, new T.CircleGeometry(i.r, sidesOf(i.r)).rotateX(-pi / 2), of(i)); },
    ball(o, i) { const [w, d, h] = i.size, q = i.square, n = sidesOf(Math.max(w, d) / 2, 40), e = new T.SphereGeometry(1, n, Math.ceil(n * .7), 0, 2 * pi, 0, i.half ? pi / 2 : pi); if (q) { const p = e.attributes.position, f = c => Math.sign(c) * Math.abs(c) ** q; for (let k = 0; k < p.count; k++) p.setXYZ(k, f(p.getX(k)), f(p.getY(k)), f(p.getZ(k))); } e.scale(w / 2, h / 2, d / 2); if (q) e.computeVertexNormals(); mesh(o, e, of(i)); },
    faces(o, i) { const p = i.faces.flatMap(f => f.slice(2).flatMap((_, k) => [f[0], f[k + 1], f[k + 2]])).flatMap(k => { const [x, y, z] = i.points[k]; return [x, z, y]; }), e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); e.computeVertexNormals(); mesh(o, i.smooth ?? i.faces.length >= 40 ? smoothed(e) : e, of(i)); }, // So many pieces show something soft
    ring(o, i) { mesh(o, new T.TorusGeometry(i.r, i.thick / 2, 12, sidesOf(i.r, 48), (i.long || 360) * pi / 180).rotateX(pi / 2), of(i)); },
    tube(o, i) { const l = i.line.map(([x, y, z = 0]) => [x, z, y]), m = of(i), n = Math.min(32, sidesOf(i.r, 12)), gentle = l.length > 5 && l.every((q, k) => !k || k == l.length - 1 || V(...q).sub(V(...l[k - 1])).angleTo(V(...l[k + 1]).sub(V(...q))) < .65), a = i.soft || gentle ? (() => { const c = new T.CatmullRomCurve3(l.map(q => V(...q)), false, 'centripetal'), s = Math.max(Math.min(200, l.length * 14), l.length * 6); c.arcLengthDivisions = Math.max(200, s); return mesh(o, new T.TubeGeometry(c, s, i.r, n), m); })() : tube(o, l, i.r, m, i.bend ?? 1, n), c = a.geometry.parameters.path;
      for (const [at, to] of [[0, -1], [1, 1]]) mesh(o, new T.CircleGeometry(i.r, n).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), c.getTangent(at).multiplyScalar(to))), m, ...c.getPoint(at)); }, // Its two ends are closed
    box(o, i) { const [w, d, h] = i.size; bx(o, 0, 0, 0, w, h, d, of(i), i.r ?? .1, i.bevel ?? Math.min(.12, w / 5, d / 5, h / 5)); },
    round(o, i) { const [from, long] = i.sweep || [0, 360], a = mesh(o, new T.LatheGeometry(corners(curved(outward(i.line), true)).map(p => new T.Vector2(...p)), sidesOf(Math.max(...i.line.map(p => p[0])), 56), from * pi / 180, long * pi / 180), of(i)), t = tips[i.to || 'up']; if (t) a.rotation[t[0]] = t[1]; },
    rail(o, i) { const x = i.along == 'x', to = l => x ? l.map(([u, v]) => [-u, v]) : l, s = path(around(curved(to(i.line))), new T.Shape()); for (const h of i.holes || []) s.holes.push(path(curved(to(h)), new T.Path())); const a = mesh(o, smoothed(new T.ExtrudeGeometry(s, { depth: i.long, bevelEnabled: false })), of(i)); if (x) a.rotation.y = pi / 2; },
    body(o, i) { mesh(o, skin(bodyRings(i), true), of(i)); },
    coil(o, i) {
      const m = of(i), h = i.hole || 0, r = i.r - i.thick / 2, put = e => mesh(o, e, e.attributes.color ? tint(m) : m); put(skin(windingRows(i))); mesh(o, new T.LatheGeometry([[r, i.high], [h, i.high], [h, i.high], ...h ? [[h, 0], [h, 0]] : [[0, 0]], [r, 0]].map(p => new T.Vector2(...p)), sidesOf(i.r, 48)), m);
      if (i.end) { const l = endRings(i), cut = p => p.map(() => [0, 1, 2, 3].map(k => p.reduce((s, q) => s + q[k], 0) / p.length)); put(skin([cut(l[0]), l[0], ...l, l.at(-1), cut(l.at(-1))], true)); }
    },
    chip(o, i) { const [w, d, h] = i.size; bx(o, 0, .12, 0, w, h, d, epoxy(), .1, .1); legs(o, 0, 0, 0, w, d, i.legs, h); const b = group(o, w, 0, d); b.rotation.y = pi; legs(b, 0, 0, 0, w, d, i.legs, h); },
    small(o, i) { const [w, d, h] = i.size, x = w > d, k = x ? w : d, on = (from, long, z, high, inset, m, r, b) => x ? bx(o, from, z, inset, long, high, d - 2 * inset, m, r, b) : bx(o, inset, z, from, w - 2 * inset, high, long, m, r, b); // The part itself, its two metal ends and the solder below them
      for (const f of [0, k * .72]) on(f, k * .28, 0, Math.min(.2, h / 2), 0, solder(), .15, .05); for (const f of [k * .17, k * .69]) on(f, k * .14, 0, h, 0, solder(), .05, .04); on(k * .3, k * .4, .01, h, .03, of(i), .05, .03); },
    socket(o, i) { sockets(o, Array.from({ length: i.n }, (_, n) => [n * 2.54, 0]), 0, i.high); },
    print(o, i) { const [w, h] = i.size, marks = marksOf(i.marks, String), p = print(o, w, h, .012, k => { k.globalCompositeOperation = 'source-over'; marksC(k, marks); if (i.holes) { k.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of i.holes) { k.beginPath(); k.arc(x, y, r, 0, 2 * pi); k.fill(); } } }, Math.min(60, 2300 / Math.max(w, h)), stuff[i.as] ? { roughness: stuff[i.as].rough ?? .6, metalness: stuff[i.as].metal || 0, envMapIntensity: stuff[i.as].light ?? 1 } : {}, fontsOf(marks));
      if (i.lit) p.material = new T.MeshBasicMaterial({ map: p.material.map, transparent: true, alphaTest: .02, toneMapped: false }); // A screen gives its own light
      if (i.bent) { const up = i.along == 'y', n = Math.min(400, Math.max(8, Math.ceil((up ? w : h) / i.bent / 2 / Math.acos(Math.max(0, 1 - .003 / i.bent))))), e = new T.PlaneGeometry(w, h, up ? n : 1, up ? 1 : n), a = e.attributes.position; for (let k = 0; k < a.count; k++) { const [[x, y, z]] = bentAt(i, a.getX(k) + w / 2, h / 2 - a.getY(k), .012); a.setXYZ(k, x - w / 2, h / 2 - y, z - .012); } e.computeVertexNormals(); // So many pieces that no flat one goes into the round thing
        p.geometry.dispose(); p.geometry = e; } },
  };
  // A cut-out has flat sides. This makes the round ones smooth, and sharp edges stay sharp. walls: only around, and an edge that catches the light stays as it is
  const smoothed = (e, walls, sharp = .8) => {
    const pa = e.attributes.position.array, na = e.attributes.normal.array, cnt = e.attributes.position.count, at = new Map(), out = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) { const o = i * 3, k = `${Math.round(pa[o] * 1e3)},${Math.round(pa[o + 1] * 1e3)},${Math.round(pa[o + 2] * 1e3)}`; const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
    for (const l of at.values()) {
      const m = l.length;
      for (let a = 0; a < m; a++) {
        const i = l[a], oi = i * 3, ax = na[oi], ay = na[oi + 1], az = na[oi + 2];
        let tx = 0, ty = 0, tz = 0;
        for (let b = 0; b < m; b++) {
          const oj = l[b] * 3, bx = na[oj], by = na[oj + 1], bz = na[oj + 2];
          if (ax * bx + ay * by + az * bz > sharp && !(walls && Math.abs(ay - by) > .02)) { tx += bx; ty += by; tz += bz; }
        }
        const len = Math.hypot(tx, ty, tz) || 1;
        out[oi] = tx / len; out[oi + 1] = ty / len; out[oi + 2] = tz / len;
      }
    }
    e.setAttribute('normal', new T.BufferAttribute(out, 3)); return e;
  };
  // Where a thing stands, for three.js
  const stand = (u, o) => { u.position.set(o.x, o.z, o.y); if (o.m) { const [a, b, c, d, e, f, g, h, i] = o.m, M = new T.Matrix4().set(a, c, b, 0, g, i, h, 0, d, f, e, 0, 0, 0, 0, 1); u.quaternion.setFromRotationMatrix(M); } else u.rotation.y = -o.a * pi / 180; return u; };
  const often = (to, i, at) => { // Many copies of one thing are one piece for the chip that draws
    const one = group(); ONE[i.is](one, i); for (const m of [...one.children]) { m.updateMatrix(); const a = new T.InstancedMesh(m.geometry, m.material, at.length), u = new T.Object3D(), M = new T.Matrix4(); at.forEach((o, k) => { stand(u, o).updateMatrix(); a.setMatrixAt(k, M.multiplyMatrices(u.matrix, m.matrix)); }); a.castShadow = m.castShadow; a.receiveShadow = true; to.add(a); }
  };
  const MANY = { // The same thing at many places
    pad(o, i, at) { many(o, ring(i.r, i.hole || .01), gold(), at.map(([x, y, z]) => [x, y + .002, z])); if (i.hole) many(o, new T.CircleGeometry(i.hole, 16).rotateX(-pi / 2), std('#15181b', .9), at.map(([x, y, z]) => [x, y + .02, z])); },
    joint(o, i, at) { many(o, joint(i.r), solder(), at); },
    pin(o, i, at) { const down = i.to == 'down', e = pinGeo(i.long).clone(); if (!down) e.rotateX(pi); e.translate(0, (down ? -1 : 1) * i.long / 2, 0); many(o, e, i.as ? of(i) : gold(), at); if (i.base) for (const [x, y, z] of at) bx(o, x - 1.25, y, z - 1.25, 2.5, 2.5, 2.5, black(), .35, .1); },
  };
  const whole = (d, items = d.items) => {
    stuff = d.stuff || {}; const g = group(), back = flip(g, d.size[0]); back.position.y = -(d.thick || 0);
    for (const { i, at, back: b } of laid(d, items)) {
      const to = b ? back : g; if (at.length > 11 && ONE[i.is] && !['print', 'chip', 'socket', 'small'].includes(i.is)) { often(to, i, at); continue; } if (MANY[i.is] && !at.some(o => o.m)) { MANY[i.is](to, i, at.map(o => [o.x, o.z, o.y])); continue; }
      for (const o of at) { const u = stand(group(to), o); MANY[i.is] ? MANY[i.is](u, i, [[0, 0, 0]]) : ONE[i.is]?.(u, i); }
    }
    return g;
  };
  return {
    data: d => { const [turn, tilt] = d.view || [-23, 40]; return { g: whole(d), view: [turn * pi / 180, tilt * pi / 180], pins: (d.pins || []).map(({ at: [x, y, z = 0] }) => [x, z, y]) }; },
    standing: (d, items) => { // As it stands in a project. self: the whole model, also with its back
      const g = whole(d, items.filter(i => i.is != 'self')); for (const i of items) if (i.is == 'self') for (const o of laid(d, [{ ...i, is: 'box' }])[0].at) stand(group(g), o).add(whole(d)); return g;
    },
  };
};
