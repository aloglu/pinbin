// The 3D model of a part whose record brings it. See ../own-shape.js for the numbers. This file knows shapes, and it knows no part.
import { marksC } from '../drawing.js';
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
  const inside = q => Array.isArray(q[0]) ? path(q, new T.Path()) : null;
  const ONE = { // o: the place of this one thing
    plate(o, i) { const [b, v = b] = [].concat(i.bevel || 0), t = i.high, s = i.line ? path(around(i.line), new T.Shape()) : round(b, b, i.size[0] - 2 * b, i.size[1] - 2 * b, i.r || .01); for (const q of i.holes || []) if (inside(q)) s.holes.push(inside(q)); else if (q.length == 3) holeAt(s, ...q); else s.holes.push(round(q[0] - b, q[1] - b, q[2] + 2 * b, q[3] + 2 * b, .02, new T.Path())); const e = plate(s, t - 2 * v, b ? { bevelEnabled: true, bevelSize: b, bevelThickness: v, bevelSegments: 3, curveSegments: 14, ...i.inset && { bevelOffset: -b } } : { curveSegments: 32 }); if (i.taper) { const p = e.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 - (1 - i.taper) * (p.getY(k) + v) / t; p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); } e.computeVertexNormals(); } mesh(o, i.smooth ? smoothed(e) : e, i.edge ? [of(i), std(i.edge, .85)] : of(i), 0, v, 0); },
    rod(o, i) { const h = i.high; if (i.hole) { const s = new T.Shape(); s.absarc(0, 0, i.r, 0, 2 * pi); holeAt(s, 0, 0, i.hole); mesh(o, plate(s, h, { curveSegments: 24 }), of(i)); return; } const [from, long] = i.sweep || [0, 360]; mesh(o, new T.CylinderGeometry(i.r2 ?? i.r, i.r, h, i.sides || 32, 1, !!i.open, from * pi / 180, long * pi / 180), of(i), 0, h / 2, 0); },
    sheet(o, i) { if (i.size) mesh(o, new T.PlaneGeometry(...i.size).rotateX(-pi / 2), of(i), i.size[0] / 2, 0, i.size[1] / 2); else mesh(o, new T.CircleGeometry(i.r, 32).rotateX(-pi / 2), of(i)); },
    ball(o, i) { const [w, d, h] = i.size, q = i.square, e = new T.SphereGeometry(1, 40, 28, 0, 2 * pi, 0, i.half ? pi / 2 : pi); if (q) { const p = e.attributes.position, f = c => Math.sign(c) * Math.abs(c) ** q; for (let k = 0; k < p.count; k++) p.setXYZ(k, f(p.getX(k)), f(p.getY(k)), f(p.getZ(k))); } e.scale(w / 2, h / 2, d / 2); if (q) e.computeVertexNormals(); mesh(o, e, of(i)); },
    faces(o, i) { const p = i.faces.flatMap(f => f.slice(2).flatMap((_, k) => [f[0], f[k + 1], f[k + 2]])).flatMap(k => { const [x, y, z] = i.points[k]; return [x, z, y]; }), e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); e.computeVertexNormals(); mesh(o, e, of(i)); },
    ring(o, i) { mesh(o, new T.TorusGeometry(i.r, i.thick / 2, 12, 48, (i.long || 360) * pi / 180).rotateX(pi / 2), of(i)); },
    tube(o, i) { const l = i.line.map(([x, y, z = 0]) => [x, z, y]), m = of(i), a = i.soft ? mesh(o, new T.TubeGeometry(new T.CatmullRomCurve3(l.map(q => V(...q)), false, 'centripetal'), Math.min(200, l.length * 14), i.r, 12), m) : tube(o, l, i.r, m, i.bend ?? 1, 10), c = a.geometry.parameters.path;
      for (const [at, to] of [[0, -1], [1, 1]]) mesh(o, new T.CircleGeometry(i.r, 12).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), c.getTangent(at).multiplyScalar(to))), m, ...c.getPoint(at)); }, // Its two ends are closed
    box(o, i) { const [w, d, h] = i.size; bx(o, 0, 0, 0, w, h, d, of(i), i.r ?? .1, i.bevel ?? Math.min(.12, w / 5, d / 5, h / 5)); },
    round(o, i) { const [from, long] = i.sweep || [0, 360], a = mesh(o, new T.LatheGeometry(outward(i.line).map(p => new T.Vector2(...p)), 56, from * pi / 180, long * pi / 180), of(i)), t = tips[i.to || 'up']; if (t) a.rotation[t[0]] = t[1]; },
    rail(o, i) { const x = i.along == 'x', to = l => x ? l.map(([u, v]) => [-u, v]) : l, s = path(around(to(i.line)), new T.Shape()); for (const h of i.holes || []) s.holes.push(path(to(h), new T.Path())); const a = mesh(o, new T.ExtrudeGeometry(s, { depth: i.long, bevelEnabled: false }), of(i)); if (x) a.rotation.y = pi / 2; },
    chip(o, i) { const [w, d, h] = i.size; bx(o, 0, .12, 0, w, h, d, epoxy(), .1, .1); legs(o, 0, 0, 0, w, d, i.legs, h); const b = group(o, w, 0, d); b.rotation.y = pi; legs(b, 0, 0, 0, w, d, i.legs, h); },
    small(o, i) { const [w, d, h] = i.size, x = w > d, k = x ? w : d, on = (from, long, z, high, inset, m, r, b) => x ? bx(o, from, z, inset, long, high, d - 2 * inset, m, r, b) : bx(o, inset, z, from, w - 2 * inset, high, long, m, r, b); // The part itself, its two metal ends and the solder below them
      for (const f of [0, k * .72]) on(f, k * .28, 0, Math.min(.2, h / 2), 0, solder(), .15, .05); for (const f of [k * .17, k * .69]) on(f, k * .14, 0, h, 0, solder(), .05, .04); on(k * .3, k * .4, .01, h, .03, of(i), .05, .03); },
    socket(o, i) { sockets(o, Array.from({ length: i.n }, (_, n) => [n * 2.54, 0]), 0, i.high); },
    print(o, i) { const [w, h] = i.size, p = print(o, w, h, .012, k => { marksC(k, marksOf(i.marks, String)); if (i.holes) { k.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of i.holes) { k.beginPath(); k.arc(x, y, r, 0, 2 * pi); k.fill(); } } }, Math.min(60, 2300 / Math.max(w, h)), stuff[i.as] ? { roughness: stuff[i.as].rough ?? .6, metalness: stuff[i.as].metal || 0, envMapIntensity: stuff[i.as].light ?? 1 } : {});
      if (i.lit) p.material = new T.MeshBasicMaterial({ map: p.material.map, transparent: true, toneMapped: false }); // A screen gives its own light
      if (i.bent) { const up = i.along == 'y', n = Math.min(400, Math.max(8, Math.ceil((up ? w : h) / i.bent / 2 / Math.acos(Math.max(0, 1 - .003 / i.bent))))), e = new T.PlaneGeometry(w, h, up ? n : 1, up ? 1 : n), a = e.attributes.position; for (let k = 0; k < a.count; k++) { const [[x, y, z]] = bentAt(i, a.getX(k) + w / 2, h / 2 - a.getY(k), .012); a.setXYZ(k, x - w / 2, h / 2 - y, z - .012); } e.computeVertexNormals(); // So many pieces that no flat one goes into the round thing
        p.geometry.dispose(); p.geometry = e; } },
  };
  // A cut-out has flat sides. This makes the round ones smooth, and sharp edges stay sharp
  const smoothed = (e, sharp = .8) => {
    const p = e.attributes.position, n = e.attributes.normal, at = new Map(), a = V(0, 0, 0), b = V(0, 0, 0), out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e3)).join(); at.has(k) ? at.get(k).push(i) : at.set(k, [i]); }
    for (const l of at.values()) for (const i of l) { a.fromBufferAttribute(n, i); const t = V(0, 0, 0); for (const j of l) if (b.fromBufferAttribute(n, j).dot(a) > sharp) t.add(b); t.normalize().toArray(out, i * 3); }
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
