// Realistic 3D models, in millimeters. x and z are the drawing’s x and y. y is the height.
import { BREADS, PITCH } from '../drawing.js';
import { SHAPES } from '../shapes.js';
import { BANDX, HUEC, bandsFor } from '../resistors.js';
import { MORE3 } from './boards.js';

export let M3 = null; // The models, or nothing: this browser cannot show them
export function stopModels() { M3 = null; }
export function boot3(T) { M3 = models(T); } // T: the three.js library. It comes after the page
export const models = T => {
  const V = (x, y, z) => new T.Vector3(x, y, z), pi = Math.PI;
  // ---- Materials
  const cache = {}, once = (k, f) => cache[k] ||= f();
  const std = (c, r, m = 0, o = {}) => once('m' + c + r + m + JSON.stringify(o), () => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }));
  const phy = (c, r, o = {}) => once('p' + c + r + JSON.stringify(o), () => new T.MeshPhysicalMaterial({ color: c, roughness: r, ...o }));
  const mask = c => phy(c, .55, { clearcoat: .35, clearcoatRoughness: .3, specularIntensity: .5 }), gold = () => std('#e6b554', .3, 1), tin = () => std('#d3d5d7', .28, 1), alu = () => std('#dcdee0', .36, 1), steel = () => std('#bfc3c6', .24, 1);
  const solder = () => std('#c9ccce', .2, 1), black = () => std('#1b1c1e', .55), epoxy = () => std('#232427', .72), pvc = c => phy(c, .42, { clearcoat: .35, clearcoatRoughness: .4 });
  const vert = (r, side) => once('v' + r + side, () => new T.MeshStandardMaterial({ vertexColors: true, roughness: r, side: side || T.FrontSide }));
  // ---- Shapes
  const mesh = (g, geo, m, x = 0, y = 0, z = 0) => { const a = new T.Mesh(geo, m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; g.add(a); return a; };
  const group = (g, x = 0, y = 0, z = 0) => { const a = new T.Group(); a.position.set(x, y, z); g?.add(a); return a; };
  const round = (x, y, w, h, r, s = new T.Shape()) => { r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -pi / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, pi / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, pi / 2, pi); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, pi, 1.5 * pi); const all = s.getPoints; s.getPoints = n => { const p = all.call(s, n); return p.filter((a, i) => a.distanceTo(p[(i + 1) % p.length]) > 1e-6); }; return s; }; // Two points in one place would break the bevel at a corner
  const plate = (s, t, o = {}) => { const e = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10, ...o }); e.rotateX(pi / 2); e.translate(0, t, 0); return e; };
  // A box from its lowest corner, with small rounded edges that catch the light. Tiny sub-millimeter pieces use a plain box: their bevel is smaller than a pixel
  const bx = (g, x, y, z, w, h, d, m, r = .2, b = Math.min(.12, w / 5, h / 5, d / 5)) => mesh(g, once(['b', w, h, d, r, b].join(), () => {
    if (b <= .055 && r <= .16 || Math.min(w, h, d) <= .7 && r <= .16) return new T.BoxGeometry(w, h, d).translate(w / 2, h / 2, d / 2);
    const cs = r <= .5 ? 2 : Math.min(5, Math.ceil(r * 2)), bs = b > .15 ? 2 : 1;
    const e = new T.ExtrudeGeometry(round(b, b, w - 2 * b, d - 2 * b, r), { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: bs, curveSegments: cs });
    e.rotateX(pi / 2); e.translate(0, h - b, 0); return e;
  }), m, x, y, z);
  const cyl = (g, x, y, z, r, h, m, r2 = r, n = 32) => mesh(g, new T.CylinderGeometry(r2, r, h, n), m, x, y + h / 2, z);
  const lathe = (g, pts, m, x = 0, y = 0, z = 0, n = 56) => mesh(g, new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), m, x, y, z);
  const many = (g, geo, m, at) => { const a = new T.InstancedMesh(geo, m, at.length), M = new T.Matrix4(); at.forEach((p, i) => a.setMatrixAt(i, M.makeTranslation(...p))); a.castShadow = a.receiveShadow = true; g.add(a); return a; };
  // A line of points with rounded corners, as a tube.
  const tube = (g, pts, r, m, bend = 1, n = 10) => {
    const c = new T.CurvePath(), p = pts.map(q => V(...q)); let a = p[0];
    for (let i = 1; i < p.length; i++) { if (i == p.length - 1) { c.add(new T.LineCurve3(a, p[i])); break; } const u = p[i - 1].clone().sub(p[i]), w = p[i + 1].clone().sub(p[i]), b = Math.min(bend, u.length() / 2.01, w.length() / 2.01), s = p[i].clone().add(u.setLength(b)), e = p[i].clone().add(w.setLength(b)); c.add(new T.LineCurve3(a, s)); c.add(new T.QuadraticBezierCurve3(s, p[i], e)); a = e; }
    return mesh(g, new T.TubeGeometry(c, pts.length * 14, r, n), m);
  };
  const cable = (g, pts, r, m) => mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => V(...q)), false, 'centripetal'), 72, r, 12), m);
  let letters = [];
  // Print on a surface: fn draws in millimeters.
  const print = (g, w, h, y, fn, px = 26, o = {}, fonts = []) => {
    const c = document.createElement('canvas'); c.width = w * px; c.height = h * px; const k = c.getContext('2d'); k.scale(px, px); k.textAlign = 'center'; fn(k); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const late = fonts.filter(f => document.fonts && !document.fonts.check(f)); if (late.length) letters.push(Promise.all(late.map(f => document.fonts.load(f))).then(() => { k.clearRect(0, 0, w, h); fn(k); t.needsUpdate = true; draw3(); }, () => { })); // The picture waits for its letters
    const a = mesh(g, new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .02, roughness: .6, polygonOffset: true, polygonOffsetUnits: -2, ...o }), w / 2, y, h / 2); a.rotation.x = -pi / 2; a.castShadow = false; return a;
  };
  const ink = (k, x, y, s, t, c = '#f4f4f0', w = 600) => { k.save(); k.translate(x, y); k.scale(s / 40, s / 40); k.fillStyle = c; k.font = `${w} 40px Arial, 'Liberation Sans', Helvetica, sans-serif`; k.fillText(t, 0, 0); k.restore(); };
  const legs = (g, x, y, z, w, d, n, h, m = tin()) => many(g, once('gull', () => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.75, 0); s.lineTo(.75, .16); s.lineTo(.45, .16); s.lineTo(.3, .9); s.lineTo(-.4, .9); s.lineTo(-.4, .74); s.lineTo(.17, .74); s.lineTo(.3, 0); const e = new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }); e.translate(0, 0, -.2); return e; }), m, Array.from({ length: n }, (_, i) => [x + w, y, z + (i + .5) * d / n]));
  const flip = (g, w) => { const b = group(g, w, 0, 0); b.rotation.z = pi; return b; }; // Draw on the underside
  const pinGeo = (l, w = .62) => once('pin' + l + w, () => { const e = new T.CylinderGeometry(w * .707, w * .707, l - .8, 4), t = new T.CylinderGeometry(w * .707, w * .3, .8, 4); e.rotateY(pi / 4); t.rotateY(pi / 4); e.translate(0, .4, 0); t.translate(0, -l / 2 + .4, 0); return join([e, t]); });
  const join = gs => { const p = [], n = [], c = []; let hc = false; for (let g of gs) { hc ||= !!g.attributes.color; g = g.index ? g.toNonIndexed() : g; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); if (g.attributes.color) c.push(...g.attributes.color.array); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); if (hc) g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
  const joint = r => once('joint' + r, () => new T.LatheGeometry([[r, 0], [r * .82, .12], [r * .55, .5], [r * .42, .95], [0, 1.1]].map(p => new T.Vector2(...p)), 18));
  const ring = (r, i) => once('ring' + r + i, () => { const s = new T.Shape(); s.absarc(0, 0, r, 0, 2 * pi); const h = new T.Path(); h.absarc(0, 0, i, 0, 2 * pi, true); s.holes.push(h); return plate(s, .035, { curveSegments: 20 }); });
  const holeAt = (s, x, y, r) => { const h = new T.Path(); h.absarc(x, y, r, 0, 2 * pi, true); s.holes.push(h); };

  // ---- Breadboard. The top is at y 8.5 and every hole has real depth.
  const TOP = 8.5;
  function bread(o = BREADS.half, color = '#f3f1ea') { // o: one of BREADS in ../drawing.js
    const g = group(), { W, D, top: TOP, x0 } = o, xAt = c => x0 + c * PITCH, out = [[], [], []], deep = [[], [], []]; let [P, N, K] = out; const rows = o.rows, rails = o.rails.map(r => r[0]), xs = Array.from({ length: o.n }, (_, i) => xAt(i + 1)), h = o.wide || .72, n = .47, dy = o.deep || .45;
    const base = new T.Color(color), q = (a, b, c, d, s1 = 1, s2 = s1) => { const u = V(...b).sub(V(...a)), w = V(...d).sub(V(...a)), m = u.cross(w).normalize(); for (const [p, s] of [[a, s1], [b, s1], [c, s2], [a, s1], [c, s2], [d, s2]]) { P.push(...p); N.push(m.x, m.y, m.z); K.push(base.r * s, base.g * s, base.b * s); } };
    const flat = (x1, z1, x2, z2, y = TOP, s = 1) => { if (x2 - x1 > 20) { let x = x1; for (const e of [...xs.flatMap(v => [v - h, v + h]), x2]) { flat(x, z1, e, z2, y, s); x = e; } return; } if (x2 - x1 > 1e-4 && z2 - z1 > 1e-4) q([x1, y, z2], [x2, y, z2], [x2, y, z1], [x1, y, z1], s); };
    const frame = (x, z, r1, y1, r2, y2, s1, s2) => { for (const [ax, az, bx, bz] of [[-1, -1, -1, 1], [-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1]]) q([x + ax * r1, y1, z + az * r1], [x + bx * r1, y1, z + bz * r1], [x + bx * r2, y2, z + bz * r2], [x + ax * r2, y2, z + az * r2], s1, s2); };
    const c = .5, cuts = o.slot ? [[15.2, 20.4]] : [[9.45, 9.85, 7.7, .3], [25.9, 28.5, 5.4, .75], [44.15, 44.55, 7.7, .3]]; let z = c; const ev = [...rows.map(r => ({ z: r - h, r })), ...cuts.map(k => ({ z: k[0], k }))].sort((a, b) => a.z - b.z);
    for (const e of ev) { flat(c, z, W - c, e.z); if (e.k) { const [a, b, y, s] = e.k; if (o.slot) { z = b; continue; } q([W - c, TOP, a], [c, TOP, a], [c, y, a], [W - c, y, a], .9, s); q([c, TOP, b], [W - c, TOP, b], [W - c, y, b], [c, y, b], .9, s); flat(c, a, W - c, b, y, s); z = b; continue; } let x = c; for (const [i, hx] of xs.entries()) { if (rails.includes(e.r) && !o.has(i + 1)) continue; flat(x, e.z, hx - h, e.z + 2 * h); frame(hx, e.r, h, TOP, n, TOP - dy, .93, .62); [P, N, K] = deep; frame(hx, e.r, n, TOP - dy, n, TOP - 4, .42, .02); flat(hx - n, e.r - n, hx + n, e.r + n, TOP - 4, .015); [P, N, K] = out; x = hx + h; } flat(x, e.z, W - c, e.z + 2 * h); z = e.z + 2 * h; } flat(c, z, W - c, D - c);
    const y = TOP - c; for (const [a, b, u, w] of [[[c, c], [c, D - c], [0, 0], [0, D]], [[c, D - c], [W - c, D - c], [0, D], [W, D]], [[W - c, D - c], [W - c, c], [W, D], [W, 0]], [[W - c, c], [c, c], [W, 0], [0, 0]]]) { q([u[0], y, u[1]], [w[0], y, w[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]]); q([u[0], 0, u[1]], [w[0], 0, w[1]], [w[0], y, w[1]], [u[0], y, u[1]], .96); }
    for (const [a, m] of [[out, vert(o.slot ? .8 : .48)], [deep, once('deep', () => new T.MeshLambertMaterial({ vertexColors: true }))]]) { const e = new T.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, i) => e.setAttribute(k, new T.Float32BufferAttribute(a[i], 3))); mesh(g, e, m); }
    if (o.slot) { // The middle is a piece of its own, with a real groove and real holes for screws
      const m = std(color, .8), s = round(c, 15.2, W - 2 * c, 5.2, .01), [a, b] = o.slot; s.holes.push(round(a, 16.4, b - a, 2.8, .2, new T.Path())); (o.screws || []).forEach(x => holeAt(s, x, 17.8, 1.9)); mesh(g, plate(s, 4, { curveSegments: 24 }), m, 0, TOP - 4, 0); mesh(g, new T.PlaneGeometry(b - a, 2.8).rotateX(-pi / 2), m, (a + b) / 2, TOP - 3.4, 17.8);
      for (const x of o.screws || []) { mesh(g, ring(1.92, 1.1), m, x, TOP - 2, 17.8); mesh(g, new T.CircleGeometry(1.1, 20).rotateX(-pi / 2), std('#17181a', .9), x, TOP - 3.9, 17.8); }
    }
    { const f = mesh(g, new T.PlaneGeometry(W, D), std('#e9d9a8', .8), W / 2, .01, D / 2); f.rotation.x = pi / 2; } // Sticky back
    if (o.marks) print(g, W, D, TOP + .012, k => {
      for (const [zz, d, plus] of o.rails) { k.fillStyle = plus ? '#cf2a22' : '#2a55b8'; k.fillRect(4, zz + d - .14, W - 8, .28); for (const x of [2, W - 2]) { k.fillRect(x - .7, zz - .13, 1.4, .26); if (plus) k.fillRect(x - .13, zz - .7, .26, 1.4); } }
      'jihgfedcba'.split('').forEach((r, i) => [2.5, W - 2.4].forEach(x => { k.save(); k.translate(x, o.rows[i + 2]); k.rotate(-pi / 2); ink(k, 0, .5, 1.6, r, '#77746c', 400); k.restore(); })); o.marks.forEach(c => [11.55, 43.35].forEach(z => ink(k, xAt(c), z, 1.45, c, '#77746c', 400)));
    }, W > 100 ? 18 : 24);
    return { g, view: [-.4, .72] };
  }

  // ---- Small parts
  const lead = (g, pts, m = tin(), r = .27) => tube(g, pts, r, m, .9, 8);
  function resBody(g, ohm, x, y, z) { // Lies along x, with its middle at x,y,z. ohm: a value, or a list of bands
    const v = Array.isArray(ohm) ? ohm : bandsFor(ohm), cs = v.map(c => HUEC[c]), bands = BANDX[v.length];
    const st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, sm = u => { const a = Math.abs(u); return Math.max(.28, (.95 + .19 * st(1.15, 1.75, a)) * (a > 2.65 ? Math.sqrt(Math.max(0, 1 - ((a - 2.65) / .6) ** 2)) : 1)); }, us = []; for (let u = -3.25; u <= 3.2501; u += .05) us.push(u); bands.forEach(b => b.forEach(u => us.push(u - .001, u + .001))); us.sort((a, b) => a - b);
    const L = new T.LatheGeometry(us.map(u => new T.Vector2(sm(u), u)), 28), col = [], body = new T.Color(v.length == 5 ? '#79aecb' : '#dcc091'), p = L.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i), k = bands.findIndex(b => u > b[0] && u < b[1]), c = k < 0 ? body : new T.Color(cs[k]); col.push(c.r, c.g, c.b); }
    L.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const a = mesh(g, L, vert(.42), x, y, z); a.rotation.z = -pi / 2;
    v.forEach((c, i) => { if (c < 10) return; const [p, q] = bands[i], r = lathe(g, Array.from({ length: 7 }, (_, k) => { const u = p + (q - p) * k / 6; return [sm(u) + .012, u]; }), std(c == 10 ? '#d9a02c' : '#c3c7ca', .34, 1), x, y, z, 40); r.rotation.z = -pi / 2; }); return a; // Gold and silver are metal paint
  }
  const res3 = ohm => { const g = group(); resBody(g, ohm, 0, 0, 0); lead(g, [[-15, 0, 0], [15, 0, 0]]); return { g, low: 1.15, view: [-.3, .8] }; };
  const LEDC = { r: '#c00a06', g: '#07802a', y: '#e0a000', b: '#0d36b8', w: '#e9eef2', o: '#d94e04' };
  function ledTop(g, c, x, y, z, k = 1, mat = null) { // 5 mm head. The flat edge is on the short-leg side (+x)
    const h = group(g, x, y, z); h.scale.setScalar(k); const m = mat || once('led' + c, () => new T.MeshPhysicalMaterial({ color: LEDC[c], roughness: .12, transparent: true, opacity: c == 'w' ? .6 : .88, clearcoat: 1, clearcoatRoughness: .06, emissive: LEDC[c], emissiveIntensity: .1 }));
    const sh = new T.Shape(); const a = Math.acos(2.5 / 2.9); sh.absarc(0, 0, 2.9, a, 2 * pi - a); sh.closePath(); const f = mesh(h, plate(sh, 1, { curveSegments: 40 }), m); f.renderOrder = 2;
    const pr = [[2.5, 1], [2.5, 6.1]]; for (let i = 1; i <= 14; i++) { const t = i / 14 * pi / 2; pr.push([2.5 * Math.cos(t), 6.1 + 2.5 * Math.sin(t)]); } const d = lathe(h, pr, m); d.renderOrder = 3;
    bx(h, .25, .4, -.6, 1.5, 3.6, 1.2, tin(), .2, .05); lathe(h, [[0, 4], [.55, 4], [1, 4.8], [.85, 4.8], [.45, 4.25], [0, 4.25]], tin(), .85, 0, 0, 20); bx(h, -1.7, .4, -.35, .7, 3.9, .7, tin(), .1, .05);
  }
  const led3 = (c, k = 1) => { const g = group(), u = group(g); ledTop(u, c[0], 0, 0, 0, k); lead(u, [[-1.27, .6, 0], [-1.27, -25, 0]], tin(), .25); lead(u, [[1.27, .6, 0], [1.27, -22.5, 0]], tin(), .25); u.rotation.x = -pi / 2; return { g, low: 2.9 * k, pins: [[-1.27, 0, 24], [1.27, 0, 21.5]], view: [-.35, .8] }; };
  const dip3 = (n, name) => { const g = group(), l = n / 2 * 2.54 - .5, w = 6.35; bx(g, 0, 0, 0, w, 3.3, l, epoxy(), .12, .25); const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(1.05, 0); s.lineTo(1.2, -5.6); s.lineTo(.95, -5.6); s.lineTo(.8, -.25); s.lineTo(0, -.25); const wide = new T.Shape(); [[0, 0], [1.05, 0], [1.108, -2.2], [.858, -2.2], [.8, -.25], [0, -.25]].forEach((p, i) => i ? wide.lineTo(...p) : wide.moveTo(...p)); const cut = (s, d) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), e = join([cut(s, .46), cut(wide, 1.52)]); // TI drawing 4040049 (JEDEC MS-001): 1.14 to 1.78 mm wide near the body, and 0.38 to 0.53 mm at the end
    const f = e.clone(); f.rotateY(pi); const z = Array.from({ length: n / 2 }, (_, i) => l / 2 + (i - (n / 2 - 1) / 2) * 2.54); many(g, e, tin(), z.map(q => [w - .1, 1.7, q])); many(g, f, tin(), z.map(q => [.1, 1.7, q])); print(g, w, l, 3.31, k => { k.fillStyle = '#0d0e0f'; k.beginPath(); k.arc(w / 2, 0, 1, 0, 7); k.fill(); k.beginPath(); k.arc(1.1, 1.3, .4, 0, 7); k.fill(); k.translate(w / 2, l / 2); k.rotate(-pi / 2); ink(k, 0, .6, Math.min(1.7, l / name.length * 1.3), name, '#b4b7b9', 400); }, 40); return { g, low: 3.9, view: [-.55, .8] }; };
  const ely3 = (name, d, h) => { const g = group(), u = group(g); const sl = std('#1d2c55', .35), p = [[d / 2 - .5, 0], [d / 2 - .1, .3], [d / 2, .7], [d / 2, 1.5], [d / 2 - .3, 1.9], [d / 2 - .3, 2.1], [d / 2, 2.5], [d / 2, h - .5], [d / 2 - .4, h]]; lathe(u, p, sl); cyl(u, 0, h - .3, 0, d / 2 - .4, .25, alu()); cyl(u, 0, 0, 0, d / 2 - .5, .3, black()); const s = mesh(u, new T.CylinderGeometry(d / 2 + .015, d / 2 + .015, h - 3.1, 24, 1, true, pi / 2 - .45, .9), std('#cdd4e4', .4), 0, 2.6 + (h - 3.1) / 2, 0); s.castShadow = false; { const l = h - 3.4, w = d * .78, t = print(u, l, w, 0, k => ink(k, l / 2, w / 2 + .55, Math.min(1.75, l / name.length * 1.55), name, '#dfe4ef', 500), 50), e = new T.CylinderGeometry(d / 2 + .012, d / 2 + .012, l, 24, 1, true, -.78, 1.56), q = e.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i), 1 - q.getX(i)); t.geometry.dispose(); t.geometry = e; t.rotation.set(0, 0, 0); t.position.set(0, 2.4 + l / 2, 0); } lead(u, [[-d / 5, .2, 0], [-d / 5, -16, 0]]); lead(u, [[d / 5, .2, 0], [d / 5, -13.5, 0]]); u.rotation.x = -pi / 2; return { g, low: d / 2, view: [.62, .8] }; };

  const dropAll = g => { while (g.children.length) { const o = g.children[0]; g.remove(o); o.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { m.geometry.dispose(); m.material.map?.dispose(); } }); } };
  // One resistor from close by. Its bands change.
  function bands3(v) {
    const g = group(), u = group(g), m = { g, low: 1.15, focus: [-3.3, -1.1, -1.1, 3.3, 1.1, 1.1], view: [0, .3] }; lead(g, [[-15, 0, 0], [15, 0, 0]]);
    m.set = c => { dropAll(u); resBody(u, c, 0, 0, 0); m.pins = BANDX[c.length].map(b => [(b[0] + b[1]) / 2, 0, 1.1]); }; m.set(v); return m;
  }
  // The parts and the projects of the other files here
  const own3 = MORE3({ T, V, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, pvc, mesh, group, round, plate, bx, cyl, lathe, many, tube, cable, print, ink, legs, flip, pinGeo, join, joint, ring, holeAt, TOP, bread, lead, resBody, ledTop, dropAll, res3, led3, dip3, ely3 });
  const make = (id, d) => { const m3 = SHAPES[id]?.m3; return !m3 ? own3.project(id) || (id == 'bands' ? bands3(d) : null) : m3[0] == 'data' ? own3.data(m3[1]) : own3.family(m3); };

  // ---- Fewer pieces to draw. Meshes of one thing with the same material become one mesh. The originals stay, out of sight: a tap, the flat sides and another wire color use them.
  const MANY = 3000, JOIN = ['position', 'normal', 'uv', 'color']; // MANY: copies of a shape with more corners than this together stay as they are
  function pack(o) {
    const sets = {}, back = new T.Matrix4(); o.updateWorldMatrix(true, true); back.copy(o.matrixWorld).invert();
    o.traverse(m => {
      if (m != o) m.matrixAutoUpdate = false; // Inside a thing, nothing moves
      const a = m.isMesh && m.material, e = m.geometry; if (!a || Array.isArray(a) || a.transparent || a.transmission > 0 || !e.attributes.normal || m.children.length) return;
      if (m.isInstancedMesh && m.count * e.attributes.position.count > MANY) { m.material = once('many' + a.uuid, () => a.clone()); return; } // Its own material: many copies need another program in the chip, and to change back and forth takes long
      const need = JOIN.filter(n => n == 'uv' ? a.map || a.alphaMap || a.emissiveMap : n != 'color' || a.vertexColors); if (need.some(n => !e.attributes[n])) return;
      (sets[[a.uuid, m.castShadow, m.receiveShadow]] ||= { need, l: [] }).l.push(m);
    });
    const packs = [], hid = [], at = new T.Matrix4(), one = new T.Matrix4(), N = new T.Matrix3();
    for (const { need, l } of Object.values(sets)) {
      if (l.length < 2 && !l[0].isInstancedMesh) continue;
      let n = 0, k = 0; for (const m of l) { const e = m.geometry, c = m.isInstancedMesh ? m.count : 1; n += c * e.attributes.position.count; k += c * (e.index ? e.index.count : e.attributes.position.count); }
      const out = Object.fromEntries(need.map(q => [q, new Float32Array(n * (q == 'uv' ? 2 : 3))])), idx = n > 65535 ? new Uint32Array(k) : new Uint16Array(k); let i0 = 0, j = 0;
      for (const m of l) for (let c = 0; c < (m.isInstancedMesh ? m.count : 1); c++) {
        const e = m.geometry, p = e.attributes.position, q = e.attributes.normal, len = p.count; at.multiplyMatrices(back, m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(c, one); at.multiply(one); } N.getNormalMatrix(at);
        const a = p.array, b = q.array, A = out.position, B = out.normal, f = at.elements, h = N.elements;
        for (let i = 0, t = i0 * 3; i < len * 3; i += 3, t += 3) {
          const x = a[i], y = a[i + 1], z = a[i + 2], nx = b[i], ny = b[i + 1], nz = b[i + 2]; for (let d = 0; d < 3; d++) A[t + d] = f[d] * x + f[d + 4] * y + f[d + 8] * z + f[d + 12];
          const X = h[0] * nx + h[3] * ny + h[6] * nz, Y = h[1] * nx + h[4] * ny + h[7] * nz, Z = h[2] * nx + h[5] * ny + h[8] * nz, s = Math.sqrt(X * X + Y * Y + Z * Z) || 1; B[t] = X / s; B[t + 1] = Y / s; B[t + 2] = Z / s;
        }
        if (out.uv) out.uv.set(e.attributes.uv.array, i0 * 2); if (out.color) out.color.set(e.attributes.color.array, i0 * 3);
        const I = e.index?.array, cnt = I ? I.length : len, turned = at.determinant() < 0; for (let i = 0; i < cnt; i++) { const r = turned ? i - i % 3 + 2 - i % 3 : i; idx[j++] = i0 + (I ? I[r] : r); } i0 += len;
      }
      const e = new T.BufferGeometry(); for (const q of need) e.setAttribute(q, new T.BufferAttribute(out[q], q == 'uv' ? 2 : 3)); e.setIndex(new T.BufferAttribute(idx, 1));
      const a = new T.Mesh(e, l[0].material); Object.assign(a, { castShadow: l[0].castShadow, receiveShadow: l[0].receiveShadow, raycast: () => {}, boundingBox: new T.Box3() }); a.layers.mask = l[0].layers.mask; a.userData.pack = 1; o.add(a); packs.push(a); hid.push(...l); // The box is empty, because the originals say how big the thing is
    }
    o.userData.packs = packs; o.userData.hid = hid; packed(o, true);
  }
  const packed = (o, on) => { o.userData.packs?.forEach(a => a.visible = on); o.userData.hid?.forEach(a => a.visible = !on); };
  const unpack = o => { packed(o, false); o.userData.packs?.forEach(a => { a.removeFromParent(); a.geometry.dispose(); }); o.userData.packs = o.userData.hid = null; };
  const things = c => c.it || [c.g];

  // ---- Viewer: one canvas for every model
  let gl, scene, cam, sun, floor, veil, vs, vc, cur = null, host, svg, done, over, dirty = 0, resting = false, shade = 1; const store = {}, eye = { a: 0, p: 1, d: 100, at: V(0, 0, 0) };
  // Things that are not metal reflect only this share of the lamps and the sun. With all of it, a black board turned gray from some sides, and nobody could read its letters
  const SHINE = .35, LESS = { 'reflectedLight.directSpecular + reflectedLight.indirectSpecular;': `( reflectedLight.directSpecular + reflectedLight.indirectSpecular ) * mix( ${SHINE}, 1.0, metalnessFactor );`, '+ clearcoatSpecularIndirect ) * material.clearcoat;': `+ clearcoatSpecularIndirect ) * material.clearcoat * ${SHINE};` };
  for (const [was, now] of Object.entries(LESS)) T.ShaderLib.physical.fragmentShader = T.ShaderLib.physical.fragmentShader.replace(was, now); // The browser test measures it, because a new version of three.js can have other words here
  function start() {
    if (gl !== undefined) return gl; const cv = document.createElement('canvas'); try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch { return gl = null; }
    gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.debug.checkShaderErrors = false; gl.autoClear = false;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(24, 1, 5, 2000);
    { const r = new T.Scene(), b = (c, i, w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); r.add(m); }; b('#c9cbd0', .62, 40, 40, 40, 0, 0, 0); b('#ffffff', 6, 13, .2, 9, -5, 17, -9); b('#fff6ea', 6, .2, 9, 14, -18, 5, 4); b('#eaf1ff', 3.4, .2, 12, 8, 18, 4, -5); b('#ffffff', 4, 12, 5, .2, 4, 8, 18); b('#ffffff', 2.5, 22, 2, .2, 0, 6, -18); b('#77746e', .5, 40, .2, 40, 0, -17, 0); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(r, .025).texture; pm.dispose(); }
    sun = new T.DirectionalLight('#fff8ee', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3.2; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.layers.enableAll(); scene.add(sun, sun.target);
    floor = new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.ShadowMaterial({ opacity: .28 })); floor.rotation.x = -pi / 2; floor.receiveShadow = true; scene.add(floor);
    vs = new T.Scene(); vc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ transparent: true, opacity: .8, toneMapped: false, depthTest: false, depthWrite: false })); vs.add(veil);
    cv.addEventListener('webglcontextrestored', () => { shade = 1; draw3(); }); gl.domElement.setAttribute('aria-hidden', 'true'); return gl;
  }
  // A flat drawing of one side, made from the model: seen from very far away, so nothing gets smaller with distance. No shadow and no shine, only a thin line at each edge.
  const FACES = { top: [0, 0], bottom: [0, pi], front: [0, pi / 2], back: [pi, pi / 2], left: [-pi / 2, pi / 2], right: [pi / 2, pi / 2] }, FOV = 24, FAR = .6; let face = null, held = null, amb, head; const skins = new Map();
  const skin = m => { if (!skins.has(m)) skins.set(m, new T.MeshLambertMaterial({ color: m.color, map: m.map || null, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest, emissive: m.emissive || '#000', emissiveMap: m.emissiveMap || null, emissiveIntensity: Math.min(1, m.emissiveIntensity ?? 1), vertexColors: m.vertexColors, side: m.side, transparent: m.transparent || m.transmission > 0, opacity: m.transmission > 0 ? .75 : m.opacity, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, toneMapped: false })); return skins.get(m); };
  const inkLine = () => once('inkLine', () => new T.LineBasicMaterial({ color: '#000', transparent: true, opacity: .5, toneMapped: false }));
  function dress(c, on) {
    if (!!c.flat == !!on) return; c.flat = on; shade = 1; things(c).forEach(o => packed(o, !on)); const l = []; c.g.traverse(o => o.isMesh && !o.userData.pack && l.push(o));
    for (const o of l) {
      const u = o.userData; u.real ??= o.material; o.material = on ? Array.isArray(u.real) ? u.real.map(skin) : skin(u.real) : u.real;
      if (on && u.edge === undefined) { u.edge = null; if (!o.isInstancedMesh && !Array.isArray(u.real) && !u.real.map && !u.real.transparent && !/Plane|Shape|Tube/.test(o.geometry.type)) { let q = o.geometry; if (u.real.vertexColors) { q.computeBoundingBox(); const b = q.boundingBox, s = b.getSize(V(0, 0, 0)), m = b.getCenter(V(0, 0, 0)); q = new T.BoxGeometry(s.x, s.y, s.z).translate(m.x, m.y, m.z); } const e = new T.LineSegments(new T.EdgesGeometry(q, 40), inkLine()); e.raycast = () => {}; e.layers.mask = o.layers.mask; o.add(u.edge = e); } }
      if (on && !u.caps && o.geometry.type == 'TubeGeometry') { const { path, radius } = o.geometry.parameters; u.caps = [0, 1].map(k => { const c = new T.Mesh(once('cap' + radius, () => new T.CircleGeometry(radius, 14)), once('capm' + u.real.uuid, () => { const m = skin(u.real).clone(); m.side = T.DoubleSide; return m; })); c.position.copy(path.getPointAt(k)); c.quaternion.setFromUnitVectors(V(0, 0, 1), path.getTangentAt(k)); c.layers.mask = o.layers.mask; c.raycast = () => {}; o.add(c); return c; }); } // A wire is a tube, so close its ends
      if (u.edge) u.edge.visible = !!on; u.caps?.forEach(c => c.visible = !!on);
    }
  }
  function setFace(f) {
    dress(cur, !!f); if (f == face && (!f || cur.faced == f)) return; const was = face; face = f; cur.faced = f; anim = null; if (f && !was) held = cur.moved ? { c: cur, moved: cur.moved, eye: { ...eye, at: eye.at.clone() } } : null;
    if (!amb) { amb = new T.AmbientLight('#fff', pi * .5); head = new T.DirectionalLight('#fff', pi * .5); amb.layers.enableAll(); head.layers.enableAll(); scene.add(amb, head, head.target); scene.userData.env = scene.environment; }
    amb.visible = head.visible = !!f; sun.visible = floor.visible = !f; scene.environment = f ? null : scene.userData.env; cam.fov = f ? FAR : FOV; const s = cur.box.getSize(V(0, 0, 0)).length(); cam.near = s * .05; cam.far = s * 30; cam.updateProjectionMatrix(); cur.moved = 0;
    if (host.clientWidth) { settle(); if (!f && held?.c == cur) { Object.assign(eye, held.eye); cur.moved = held.moved; } } if (!f) held = null;
  }
  const place = () => { eye.p = Math.max(face ? 0 : .02, Math.min(face ? pi : cur.max, eye.p)); if (face) { const s = cur.box.getSize(V(0, 0, 0)).length() * 2; cam.near = Math.max(.1, eye.d - s); cam.far = eye.d + s; cam.updateProjectionMatrix(); } cam.position.setFromSphericalCoords(eye.d, eye.p, eye.a).add(eye.at); cam.up.set(0, 1, 0); if (eye.p < .03 || eye.p > pi - .03) cam.up.set(-Math.sin(eye.a), 0, -Math.cos(eye.a)); if (face) { head.position.copy(cam.position); head.target.position.copy(eye.at); head.target.updateMatrixWorld(); } cam.lookAt(eye.at); cam.updateMatrixWorld(); };
  const P0 = V(0, 0, 0), px = v => { const p = P0.copy(v).project(cam); return [(p.x + 1) / 2 * host.clientWidth, (1 - p.y) / 2 * host.clientHeight, p.z]; };
  const M0 = new T.Matrix4(), reach = (l, W, H) => { // The edges of these points on the screen: left, right, top, bottom
    const e = M0.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements; let x1 = 1 / 0, x2 = -1 / 0, y1 = 1 / 0, y2 = -1 / 0;
    for (const { x, y, z } of l) { const w = e[3] * x + e[7] * y + e[11] * z + e[15], a = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w + 1) / 2 * W, b = (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w) / 2 * H; if (a < x1) x1 = a; if (a > x2) x2 = a; if (b < y1) y1 = b; if (b > y2) y2 = b; } return [x1, x2, y1, y2];
  };
  function fit(m = cur.pad) { // Fill the free space: m is [left, top, right, bottom] in pixels
    const b = cur.box, W = host.clientWidth, H = host.clientHeight; eye.at.copy(b.getCenter(V(0, 0, 0))); [eye.a, eye.p] = face ? FACES[face] : cur.view; const c = cur.pts; cam.aspect = W / H; cam.updateProjectionMatrix(); eye.d = 4 * b.getSize(V(0, 0, 0)).length();
    for (let i = 0; i < 9; i++) { place(); const [x1, x2, y1, y2] = reach(c, W, H); eye.d *= Math.max((x2 - x1) / (W - m[0] - m[2]), (y2 - y1) / (H - m[1] - m[3])); place(); slide((x1 + x2) / 2 - (m[0] + (W - m[2])) / 2, (y1 + y2) / 2 - (m[1] + (H - m[3])) / 2); } cur.d = eye.d;
  }
  const middle = m => { const W = host.clientWidth, H = host.clientHeight; for (let i = 0; i < 3; i++) { place(); const [x1, x2, y1, y2] = reach(cur.pts, W, H); slide((x1 + x2) / 2 - (m[0] + (W - m[2])) / 2, (y1 + y2) / 2 - (m[1] + (H - m[3])) / 2); } }; // The same place on the screen from farther away
  // The view that Pinbin chooses. cur.want: { ps: the points to show, view: [turn, tilt], pad, min: the least height in millimeters that stays in view }
  let anim = null, shown0 = ''; const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function startGlide(from) {
    anim = null; if (calm() || cur.w != host.clientWidth || cur.h != host.clientHeight) return;
    const to = { ...eye, at: eye.at.clone() }, turn = Math.round((from.a - to.a) / 2 / pi) * 2 * pi; from.a -= turn;
    if (Math.abs(from.a - to.a) + Math.abs(from.p - to.p) + Math.abs(Math.log(from.d / to.d)) + from.at.distanceTo(to.at) / to.d < .01) return;
    anim = { from, to, t: performance.now() }; Object.assign(eye, from, { at: from.at.clone() });
  }
  function settle(smooth) {
    const from = { ...eye, at: eye.at.clone() }, w = cur.want, sig = [host.clientWidth, host.clientHeight, cur.pad, cur.view, face].join(); if (!w?.ps || cur.dFor != sig) fit(); cur.dFor = sig; // With other points to show, only the distance of the whole thing counts here, and that stays the same
    if (w) { const o = [cur.pts, cur.box, cur.view, cur.d]; if (w.ps) { cur.pts = w.ps; cur.box = new T.Box3().setFromPoints(w.ps); } cur.view = w.view; fit(w.pad || cur.pad); const far = w.min / 2 / Math.tan(cam.fov * pi / 360); if (eye.d < far) { eye.d = far; middle(w.pad || cur.pad); } [cur.pts, cur.box, cur.view, cur.d] = o; }
    if (smooth) startGlide(from); else anim = null;
  }
  function glide() { const { from, to, t } = anim, k = Math.min(1, (performance.now() - t) / 420), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; eye.a = from.a + (to.a - from.a) * e; eye.p = from.p + (to.p - from.p) * e; eye.d = from.d * (to.d / from.d) ** e; eye.at.lerpVectors(from.at, to.at, e); if (k < 1) draw3(); else anim = null; }
  const look = (w, smooth) => { cur.want = w; if (!cur.moved) settle(smooth); draw3(); };
  const refit = () => { const v = cur.view; cur.view = [eye.a, eye.p]; fit(); cur.view = v; };
  const slide = (dx, dy) => { const k = 2 * eye.d * Math.tan(cam.fov * pi / 360) / host.clientHeight, r = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0), u = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 1); eye.at.addScaledVector(r, dx * k).addScaledVector(u, -dy * k); };
  // Glass: the clear things stay in full color, and the others lie over them like glass. The picture with everything in it is kept, and it comes back over the clear things at .3 of its strength.
  let shot = null, pane = null;
  function seen() {
    const { x, y } = gl.getDrawingBufferSize(new T.Vector2()); if (shot?.image.width != x || shot.image.height != y) { shot?.dispose(); shot = new T.FramebufferTexture(x, y); } gl.copyFramebufferToTexture(new T.Vector2(), shot);
    pane ??= new T.ShaderMaterial({ uniforms: { shot: { value: null } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D shot; varying vec2 at; void main() { gl_FragColor = vec4(texture2D(shot, at).rgb, .3); }' }); pane.uniforms.shot.value = shot;
  }
  let cuts = null; const openings = ps => { // Discs that nobody sees, in front of everything. What comes later does not show there
    if (!cuts) { cuts = new T.Scene(); const m = new T.ShaderMaterial({ colorWrite: false, depthFunc: T.AlwaysDepth, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = -gl_Position.w; }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', side: T.DoubleSide }), g = new T.CircleGeometry(1.3, 24).rotateX(-pi / 2); for (let i = 0; i < 2; i++) { const o = new T.Mesh(g, m); o.frustumCulled = false; o.layers.enableAll(); cuts.add(o); } }
    cuts.children.forEach((o, i) => { o.visible = !!ps[i]; if (ps[i]) o.position.copy(ps[i]); }); return cuts;
  };
  function render() {
    dirty = 0; if (resting || !cur?.ready || !host?.isConnected) return; const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; if (cur.w != W || cur.h != H) { gl.setSize(W, H, false); if (cur.w) { cam.aspect = W / H; cam.updateProjectionMatrix(); } if (!cur.moved) settle(); else if (cur.moved == 2) refit(); cur.w = W; cur.h = H; } if (anim) glide();
    place(); { const l = sun.target.position, y = Math.abs(sun.position.y - l.y) * (eye.p > pi / 2 ? -1 : 1); if (sun.position.y != l.y + y) { sun.position.y = l.y + y; shade = 1; } } const bg = getComputedStyle(host).backgroundColor, dark = new T.Color(bg).getHSL({}).l < .3; gl.setClearColor(new T.Color(bg), 1); veil.material.color.set(bg); if (face) { inkLine().color.set(dark ? '#fff' : '#000'); inkLine().opacity = dark ? .35 : .5; } floor.material.opacity = dark ? .55 : .26; gl.clear(); cam.layers.set(0); if (!face && shade) { gl.shadowMap.needsUpdate = true; shade = 0; } gl.render(scene, cam); // The shadow follows the things and the light, not the eye
   
    if (cur.lit) { const clear = cur.glass; if (clear) seen(); veil.material.opacity = clear ? 1 : .8; gl.render(vs, vc); gl.clearDepth();
      // Nothing covers the chosen thing, except the board that it goes into: a pin inside a hole must not show through.
      if (!face) { scene.overrideMaterial = once('unseen', () => new T.MeshBasicMaterial({ colorWrite: false })); cam.layers.set(2); gl.render(scene, cam); scene.overrideMaterial = null; }
      cam.layers.set(1); gl.render(scene, cam); if (cur.open) { gl.render(openings(cur.open), cam); cam.layers.set(3); gl.render(scene, cam); } cam.layers.set(0); if (clear) { const m = veil.material; veil.material = pane; gl.render(vs, vc); veil.material = m; } } host.classList.remove('soon'); over?.(px);
  }
  const recolor = (plan, id, from, to) => { // A wire gets another color. The shape stays, so nothing has to be built again.
    for (const k in store) { const c = store[k], o = (k + ' ').replace('project ', '').startsWith(plan) && c.it?.find(x => x.userData.id == id && x.userData.paint); if (!o) continue; const was = !!c.flat; unpack(o); const a = o.userData.paint(from), b = o.userData.paint(to), l = []; dress(c, 0); o.traverse(m => m.isMesh && m.material == a && l.push(m)); for (const m of l) { m.material = b; m.userData.real = b; m.userData.caps?.forEach(q => m.remove(q)); m.userData.caps = undefined; } dress(c, 0); pack(o); dress(c, was); } draw3();
  };
  const draw3 = () => { if (!dirty) dirty = requestAnimationFrame(render); };
  // The graphics chip needs a moment to get ready for new materials. The page does not wait for it, and the picture comes when it is ready.
  const ready = c => { if (c.ready !== undefined) return; c.ready = false; const go = () => { if (!c.ready) { c.ready = true; draw3(); } }; Promise.all([gl.compileAsync(scene, cam), ...c.letters || []]).then(go, go); setTimeout(go, 6000); };
  // ids: these clear things do not stay clear. open: these stay clear, but they get an opening at each of the points ps, as wide as a ring
  const dim = (ids = [], open = [], ps = []) => {
    const on = new Set(cur.on.filter(id => !ids.includes(id))); cur.open = open.length ? ps : null;
    cur.it?.forEach(x => { const id = x.userData.id, y = on.has(id), l = { 1: y && !open.includes(id), 2: !!x.userData.holes && !y, 3: y && open.includes(id) }; x.traverse(z => { for (const k in l) if (l[k]) z.layers.enable(+k); else z.layers.disable(+k); }); }); draw3();
  };
  // Which of these things stand between the eye and a point? A point counts as a small ring, as wide as a hole of a breadboard.
  function before(ps, ids) {
    place(); cur.g.updateMatrixWorld(); const r = new T.Raycaster(), l = cur.it.filter(o => o.visible && ids.includes(o.userData.id)), out = new Set(), to = V(0, 0, 0);
    for (const p of ps) for (const [x, z] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { to.copy(p).add(V(x, 0, z)).sub(cam.position); r.far = to.length() - 1; r.set(cam.position, to.normalize()); for (const o of l) if (!out.has(o.userData.id) && r.intersectObject(o, true).length) out.add(o.userData.id); }
    return [...out];
  }
  // The first of these turns where the thing itself covers no point, and what else covers one there. The view does not move. w: as for look
  function clearest(w, turns, ps, id, others) {
    const was = [{ ...eye, at: eye.at.clone() }, cur.want, anim], at = a => { cur.want = { ...w, view: [w.view[1] > pi / 2 ? pi - a : a, w.view[1]] }; settle(); return cur.want; };
    const a = turns.find(a => { at(a); return !before(ps, [id]).length; }) ?? turns[0], best = at(a), over = before(ps, others); Object.assign(eye, was[0]); [, cur.want, anim] = was; place(); return [best, over];
  }
  const points = id => { const o = cur.it.find(o => o.userData.id == id), l = []; o?.updateMatrixWorld(true); o?.traverse(m => { const p = m.isMesh && m.geometry.attributes.position; if (p) for (let i = 0, d = Math.ceil(p.count / 90); i < p.count; i += d) l.push(V(0, 0, 0).fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }); return l; }; // Some points on the surface of a thing
  // key: a part id, or a project. lit: ids to keep clear. gone: ids that are not there yet. glass: the others stay visible over the clear things.
  function show(el, key, { lit, up, side = null, gone = [], pad = [30, 24, 30, 24], over: o, data, glass } = {}) {
    if (!start()) return false; resting = false; host = el; over = o; const id = key; if (gl.domElement.parentNode != el) el.prepend(gl.domElement);
    const c = store[id] ||= (() => { letters = []; const m = make(key, data); m.letters = letters; m.sig = JSON.stringify(data); m.g.updateMatrixWorld(true); m.box = new T.Box3().setFromObject(m.g); m.pts = []; m.g.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh) o.computeBoundingBox(); else o.geometry.computeBoundingBox(); const b = o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) m.pts.push(V(x, y, z).applyMatrix4(o.matrixWorld)); }); if (m.focus) { m.pts = []; const f = m.focus; for (const x of [f[0], f[3]]) for (const y of [f[1], f[4]]) for (const z of [f[2], f[5]]) m.pts.push(V(x, y, z)); } if (m.focus && m.it) m.box = new T.Box3().setFromPoints(m.pts); m.max ??= key == 'parking' || key == 'ledrig' ? 1.5 : 2.9; if (!m.set) things(m).forEach(pack); return m; })(); if (c.set && c.sig != JSON.stringify(data)) { c.set(data); c.sig = JSON.stringify(data); shade = 1; }
    if (cur != c) { if (cur) { scene.remove(cur.g); cur.kept = cur.moved && !face ? { moved: cur.moved, eye: { ...eye, at: eye.at.clone() } } : null; } const old = cur; cur = c; scene.add(c.g); const b = c.box, s = b.getSize(V(0, 0, 0)).length(), m = b.getCenter(V(0, 0, 0)); floor.position.y = b.min.y - .02; sun.position.copy(m).add(V(-.42, 1, -.3).setLength(s * 1.6)); sun.target.position.copy(m); Object.assign(sun.shadow.camera, { left: -s * .62, right: s * .62, top: s * .62, bottom: -s * .62, near: 1, far: s * 4 }); sun.shadow.camera.updateProjectionMatrix(); cam.near = s * .05; cam.far = s * 30; if (old?.it && c.it && old.moved && old.fam == c.fam) { c.moved = old.moved; c.d ??= old.d; cam.updateProjectionMatrix(); } else if (c.kept) { c.moved = c.kept.moved; Object.assign(eye, c.kept.eye); cam.updateProjectionMatrix(); } else c.moved = 0; c.w = 0; anim = null; }
    if (!c.moved && String(c.pad) != String(pad)) c.w = 0; c.pad = pad; c.lit = lit ? 1 : 0; c.glass = !!glass; c.on = lit || []; c.it?.forEach(x => { x.visible = !gone.includes(x.userData.id); x.position.y = (x.userData.y0 ??= x.position.y) + (up?.on.includes(x.userData.id) ? up.by : 0); }); dim(); const sig = JSON.stringify([id, gone, up]); if (sig != shown0) { shown0 = sig; shade = 1; } if (side || face) setFace(side); ready(c); draw3(); return true;
  }
  const mid = id => { const o = cur.it?.find(x => x.userData.id == id); return o?.userData.mid ? o.userData.mid : o ? new T.Box3().setFromObject(o).getCenter(V(0, 0, 0)) : null; };
  const zoom = (f, x, y) => { anim = null; cur.moved = 1; const d = eye.d; eye.d = Math.max(cur.d * .12, Math.min(cur.d * 2, eye.d * f)); if (x !== undefined) { const k = 1 - eye.d / d; slide((x - host.clientWidth / 2) * k, (y - host.clientHeight / 2) * k); } draw3(); };
  // A turn goes around the middle of the free space, because the details can cover a part of the picture
  const turn = (dx, dy) => { const [l, t, r, b] = cur.pad || [0, 0, 0, 0], x = (l - r) / 2, y = (t - b) / 2; anim = null; cur.moved = 1; place(); slide(x, y); eye.a -= dx * .0085; eye.p -= dy * .0085; place(); slide(-x, -y); draw3(); }, pan = (dx, dy) => { anim = null; cur.moved = 1; slide(-dx, -dy); draw3(); }, reset = smooth => { cur.moved = 0; settle(smooth); draw3(); };
  function at(x, y) { // What is under this point
    const r = new T.Raycaster(), W = host.clientWidth, H = host.clientHeight; let best = null; for (const [dx, dy] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7], [6, 6], [-6, -6], [6, -6], [-6, 6]]) { r.setFromCamera(new T.Vector2((x + dx) / W * 2 - 1, 1 - (y + dy) / H * 2), cam); const h = r.intersectObjects(cur.it.filter(o => o.visible), true)[0]; if (!h) continue; let o = h.object; while (o && !o.userData.k) o = o.parent; if (o?.userData.k == 'wire') return o.userData; best ||= o?.userData; } return best;
  }
  const plane = (x, y, h = TOP) => { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x / host.clientWidth * 2 - 1, 1 - y / host.clientHeight * 2), cam); const p = r.ray.intersectPlane(new T.Plane(V(0, 1, 0), -h), V(0, 0, 0)); return p && [p.x, p.z]; };
  const near = (x, y, d) => { let n = -1; (cur.pins || []).forEach((p, i) => { const q = px(V(...p)), e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; n = i; } }); return n; };
  // The same thing seen from the other side, turned over like a page. The far edge stays at the top.
  const under = () => !!cur && (anim ? anim.to.p : eye.p) > pi / 2, over2 = smooth => { const from = { ...eye, at: eye.at.clone() }, base = anim ? anim.to : eye; anim = null; eye.p = pi - base.p; eye.a = pi - base.a; eye.d = base.d; eye.at.copy(base.at); if (cur.moved != 1) { cur.moved = 2; refit(); } if (smooth) startGlide(from); draw3(); }; // moved 2: turned over, but still the whole thing
  const sees = (ps, all) => { place(); const right = Math.max(16, cur.pad?.[2] || 0); return ps[all ? 'every' : 'some'](v => { const [x, y] = px(v); return x > 16 && x < host.clientWidth - right && y > 16 && y < host.clientHeight - 16; }); }; // Is one of these points on the screen?
  return { T, recolor, sees, dim, before, clearest, points, look, eye, under, over2, plane, TOP, near, show, draw: draw3, rest: () => { resting = true; }, zoom, turn, pan, reset, at, mid, pins: () => cur.pins?.map(p => V(...p)), V, get cur() { return cur; }, get camera() { return cam; }, render, make, has: k => !!store[k] };
};
