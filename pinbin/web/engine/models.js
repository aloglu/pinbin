// Realistic 3D models, in millimetres. x and z are the drawing’s x and y. y is the height.
// Pins, holes and wire ends come from PINS, hole() and wires(), so flat and 3D cannot disagree.
const has3 = id => ['sonar', 'pico', 'bread', 'ely', 'ledr', 'ledg', 'ledy'].includes(id) || /^r\d+$|^cer/.test(id) || !!P[id]?.m3;
const from3 = id => !has3(id) ? 'None yet' : id == 'pico' ? 'From the maker’s drawing' : id == 'sonar' ? 'From one maker’s sheet' : 'Typical shape';
const est3 = id => !has3(id) ? 'Pinbin shows a simple flat drawing. An exact model needs the maker’s size drawing.' : id == 'pico' ? 'Board size and pin positions come from the maker’s drawing. The small parts are estimates.' : id == 'sonar' ? 'Board size, pin order and spacing come from one maker’s sheet. The small parts are estimates.' : /^r\d/.test(id) ? 'A typical shape. The colour bands match the value.' : 'A typical shape, not a measurement of your copy.';
let M3 = null; const boot3 = () => M3 = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), pi = Math.PI;
  // ---- Materials
  const cache = {}, once = (k, f) => cache[k] ||= f();
  const std = (c, r, m = 0, o = {}) => once('m' + c + r + m + JSON.stringify(o), () => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }));
  const phy = (c, r, o = {}) => once('p' + c + r + JSON.stringify(o), () => new T.MeshPhysicalMaterial({ color: c, roughness: r, ...o }));
  const mask = c => phy(c, .55, { clearcoat: .35, clearcoatRoughness: .3, specularIntensity: .5 }), gold = () => std('#e6b554', .3, 1), tin = () => std('#d3d5d7', .28, 1), alu = () => std('#dcdee0', .36, 1), steel = () => std('#bfc3c6', .24, 1);
  const solder = () => std('#c9ccce', .2, 1), black = () => std('#1b1c1e', .55), epoxy = () => std('#232427', .72), abs = () => std('#f4f2ec', .5), pvc = c => phy(c, .42, { clearcoat: .35, clearcoatRoughness: .4 });
  const vert = (r, side) => once('v' + r + side, () => new T.MeshStandardMaterial({ vertexColors: true, roughness: r, side: side || T.FrontSide }));
  // ---- Shapes
  const mesh = (g, geo, m, x = 0, y = 0, z = 0) => { const a = new T.Mesh(geo, m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; g.add(a); return a; };
  const group = (g, x = 0, y = 0, z = 0) => { const a = new T.Group(); a.position.set(x, y, z); g?.add(a); return a; };
  const round = (x, y, w, h, r, s = new T.Shape()) => { r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -pi / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, pi / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, pi / 2, pi); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, pi, 1.5 * pi); const all = s.getPoints; s.getPoints = n => { const p = all.call(s, n); return p.filter((a, i) => a.distanceTo(p[(i + 1) % p.length]) > 1e-6); }; return s; }; // Two points in one place would break the bevel at a corner
  const plate = (s, t, o = {}) => { const e = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10, ...o }); e.rotateX(pi / 2); e.translate(0, t, 0); return e; };
  // A box from its lowest corner, with small rounded edges that catch the light.
  const bx = (g, x, y, z, w, h, d, m, r = .2, b = Math.min(.12, w / 5, h / 5, d / 5)) => mesh(g, once(['b', w, h, d, r, b].join(), () => { const e = new T.ExtrudeGeometry(round(b, b, w - 2 * b, d - 2 * b, r), { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 }); e.rotateX(pi / 2); e.translate(0, h - b, 0); return e; }), m, x, y, z);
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
  // Print on a surface: fn draws in millimetres.
  const print = (g, w, h, y, fn, px = 26, o = {}) => {
    const c = document.createElement('canvas'); c.width = w * px; c.height = h * px; const k = c.getContext('2d'); k.scale(px, px); k.textAlign = 'center'; fn(k); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const a = mesh(g, new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, ...o }), w / 2, y, h / 2); a.rotation.x = -pi / 2; a.castShadow = false; return a;
  };
  const ink = (k, x, y, s, t, c = '#f4f4f0', w = 600) => { k.save(); k.translate(x, y); k.scale(s / 40, s / 40); k.fillStyle = c; k.font = `${w} 40px Arial, 'Liberation Sans', Helvetica, sans-serif`; k.fillText(t, 0, 0); k.restore(); };
  const smd = (g, x, y, z, w = 1.6, d = .8, c = '#1f2022', h = .5) => { const e = w * .24; bx(g, x, y, z, e, h, d, solder(), .06, .05); bx(g, x + w - e, y, z, e, h, d, solder(), .06, .05); bx(g, x + e * .9, y, z + .02, w - 1.8 * e, h * .94, d - .04, std(c, .6), .05, .04); };
  const legs = (g, x, y, z, w, d, n, h, m = tin()) => many(g, once('gull', () => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.75, 0); s.lineTo(.75, .16); s.lineTo(.45, .16); s.lineTo(.3, .9); s.lineTo(-.4, .9); s.lineTo(-.4, .74); s.lineTo(.17, .74); s.lineTo(.3, 0); const e = new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }); e.translate(0, 0, -.2); return e; }), m, Array.from({ length: n }, (_, i) => [x + w, y, z + (i + .5) * d / n]));
  const chip3 = (g, x, y, z, w, d, n, h, name, sub = '') => { // Black chip with bent legs on both sides
    bx(g, x, y + .12, z, w, h, d, epoxy(), .1, .1); legs(g, x, y, z, w, d, n, h); const o = group(g, x + w, 0, z + d); o.rotation.y = pi; legs(o, 0, y, 0, w, d, n, h);
    print(group(g, x, 0, z), w, d, y + h + .125, k => { k.fillStyle = '#111214'; k.beginPath(); k.arc(w * .2, .8, .3, 0, 7); k.fill(); k.translate(w / 2, d / 2); k.rotate(-pi / 2); ink(k, 0, 0, 1.15, name, '#a9acaf', 400); ink(k, 0, 1.2, .9, sub, '#a9acaf', 400); });
  };
  const flip = (g, w) => { const b = group(g, w, 0, 0); b.rotation.z = pi; return b; }; // Draw on the underside
  const pinGeo = (l, w = .62) => once('pin' + l + w, () => { const e = new T.CylinderGeometry(w * .707, w * .707, l - .8, 4), t = new T.CylinderGeometry(w * .707, w * .3, .8, 4); e.rotateY(pi / 4); t.rotateY(pi / 4); e.translate(0, .4, 0); t.translate(0, -l / 2 + .4, 0); return join([e, t]); });
  const join = gs => { const p = [], n = [], c = []; let hc = false; for (let g of gs) { hc ||= !!g.attributes.color; g = g.index ? g.toNonIndexed() : g; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); if (g.attributes.color) c.push(...g.attributes.color.array); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); if (hc) g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
  const joint = r => once('joint' + r, () => new T.LatheGeometry([[r, 0], [r * .82, .12], [r * .55, .5], [r * .42, .95], [0, 1.1]].map(p => new T.Vector2(...p)), 18));
  const ring = (r, i) => once('ring' + r + i, () => { const s = new T.Shape(); s.absarc(0, 0, r, 0, 2 * pi); const h = new T.Path(); h.absarc(0, 0, i, 0, 2 * pi, true); s.holes.push(h); return plate(s, .035, { curveSegments: 20 }); });
  const holeAt = (s, x, y, r) => { const h = new T.Path(); h.absarc(x, y, r, 0, 2 * pi, true); s.holes.push(h); };

  // ---- Distance sensor, HC-SR04. The board’s top is at y 0.
  function sonar() {
    const g = group(), W = 45, D = 20, t = 1.6, s = round(0, 0, W, D, .6), m = [[2.2, 2.2], [42.8, 2.2], [2.2, 17.8], [42.8, 17.8]]; m.forEach(p => holeAt(s, ...p, .95));
    mesh(g, plate(s, t), mask('#0f4f9e'), 0, -t, 0); const pads = PINS.sonar.map(p => [p.x, 0, 17.4]);
    print(g, W, D, .012, k => {
      k.strokeStyle = '#2a6cb9'; k.lineWidth = .28; k.lineJoin = 'round'; k.beginPath(); for (const p of [[18.7, 17, 18.7, 13.6, 17.6, 12.4], [21.2, 17, 21.2, 12], [23.8, 17, 23.8, 13.2, 25.2, 12], [26.3, 17, 26.3, 14.4, 28.4, 12.2, 28.4, 8.6], [17.8, 8, 19.4, 9.4, 25.6, 9.4, 27, 8]]) { k.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) k.lineTo(p[i], p[i + 1]); } k.stroke();
      ink(k, 22.5, 2.5, 2, 'HC-SR04'); PINS.sonar.forEach((p, i) => { k.save(); k.translate(p.x, 15.6); ink(k, 0, 0, .98, p.name); k.restore(); }); ink(k, 18.7, 9.2, 1.5, 'T'); ink(k, 26.3, 9.2, 1.5, 'R');
      k.strokeStyle = '#f4f4f0'; k.lineWidth = .16; k.strokeRect(17.1, 16.1, 10.8, 2.6); for (const p of m) { k.beginPath(); k.arc(...p, 1.55, 0, 7); k.stroke(); }
    }, 32);
    many(g, ring(.88, .5), gold(), pads); many(g, joint(.72), solder(), pads);
    const can = x => {
      const c = group(g, x, 0, 10); lathe(c, [[7.7, 0], [8, .25], [8, 11.5], [7.85, 11.85], [7.55, 12], [6.75, 12], [6.5, 11.8], [6.45, 10.9]], alu(), 0, 0, 0, 72); cyl(c, 0, 8.4, 0, 6.5, .1, std('#17181a', .9)); lathe(c, [[0, 9.3], [2.9, 10.3], [3, 10.4], [2.8, 10.4], [0, 9.5]], std('#b9bcbf', .4, 1, { side: T.DoubleSide }));
      const q = 640, cv = document.createElement('canvas'); cv.width = cv.height = q; const k = cv.getContext('2d'), n = 23, u = q / n; for (let i = 0; i <= n; i++) for (const [a, b] of [[0, 1], [1, 0]]) { const G = a ? k.createLinearGradient(0, i * u - u * .22, 0, i * u + u * .22) : k.createLinearGradient(i * u - u * .22, 0, i * u + u * .22, 0); G.addColorStop(0, '#4d5053'); G.addColorStop(.45, '#d9dbdd'); G.addColorStop(1, '#5b5e61'); k.fillStyle = G; if (a) k.fillRect(0, i * u - u * .2, q, u * .4); else k.fillRect(i * u - u * .2, 0, u * .4, q); }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const d = mesh(c, new T.CircleGeometry(6.5, 48), new T.MeshStandardMaterial({ map: tx, transparent: true, roughness: .45, metalness: .75 }), 0, 11.35, 0); d.rotation.x = -pi / 2;
    }; can(9.7); can(35.3);
    { const s = round(17.9, 3.5, 9.2, 3.9, 1.95); mesh(g, plate(round(17.4, 3, 10.2, 4.9, 2.4), .4), steel(), 0, 0, 0); const e = new T.ExtrudeGeometry(s, { depth: 3, bevelSize: .25, bevelThickness: .3, bevelSegments: 3, curveSegments: 14 }); e.rotateX(pi / 2); e.translate(0, 3.3, 0); mesh(g, e, steel()); print(group(g, 17.9, 0, 3.5), 9.2, 3.9, 3.62, k => ink(k, 4.6, 2.5, 1.5, '4.000', '#5d6165', 400), 30); }
    [[18.3, 11, '#8a6a45'], [20.9, 11, '#1f2022'], [23.5, 11, '#1f2022'], [18.9, 12.9, '#1f2022'], [22, 13.2, '#8a6a45'], [24.6, 13.2, '#1f2022']].forEach(p => smd(g, p[0], 0, p[1], 1.6, .8, p[2]));
    const b = flip(g, W); b.position.y = -t; // Underside: chips, small parts and the black strip that holds the pins
    chip3(b, 6, 0, 5, 4, 8.7, 7, 1.4, 'LM324', ''); chip3(b, 20.6, 0, 3.4, 4, 8.7, 7, 1.4, 'EM78P153'); chip3(b, 34.4, 0, 4.6, 4, 9.9, 8, 1.4, 'MAX232');
    [[12.8, 6], [12.8, 8], [12.8, 10], [12.8, 12], [16, 5], [16, 7], [16, 9.4], [28, 5], [28, 7], [28, 9], [28, 11], [31, 6], [31, 8.4]].forEach((p, i) => smd(b, p[0], 0, p[1], 1.6, .8, i % 3 ? '#1f2022' : '#9c7a50')); many(b, ring(.88, .5), gold(), PINS.sonar.map(p => [W - p.x, 0, 17.4]));
    PINS.sonar.forEach(p => { bx(g, p.x - 1.25, -t - 2.5, 16.2, 2.5, 2.5, 2.5, black(), .35, .12); const n = mesh(g, pinGeo(9.6), gold(), p.x, -t - 1.25, 21.6); n.rotation.x = -pi / 2; });
    return { g, pins: PINS.sonar.map(p => [p.x, -t - 1.25, 24.8]), view: [-.42, .78] };
  }

  // ---- Raspberry Pi Pico with header pins. The board’s underside is at y 0.
  function pico() {
    const g = group(), o = 1.3, t = 1, s = new T.Shape(), Y = i => 1.37 + i * 2.54; // Half holes along both long edges
    s.moveTo(.6, 0); s.lineTo(20.4, 0); s.absarc(20.4, .6, .6, -pi / 2, 0); for (let i = 0; i < 20; i++) s.absarc(21, Y(i), .42, -pi / 2, pi / 2, true); s.lineTo(21, 50.4); s.absarc(20.4, 50.4, .6, 0, pi / 2); s.lineTo(.6, 51); s.absarc(.6, 50.4, .6, pi / 2, pi); for (let i = 19; i >= 0; i--) s.absarc(0, Y(i), .42, pi / 2, -pi / 2, true); s.lineTo(0, .6); s.absarc(.6, .6, .6, pi, 1.5 * pi);
    const mt = [[4.8, 2], [16.2, 2], [4.8, 49], [16.2, 49]]; mt.forEach(p => holeAt(s, ...p, 1.05)); const b = group(g, 0, 0, o); mesh(b, plate(s, t), mask('#0b5a2c'));
    const side = f => Array.from({ length: 20 }, (_, i) => f(Y(i))).flat(), at = side(z => [[1.61, 0, z], [19.39, 0, z]]);
    const pd = once('picopad', () => { const q = new T.Shape(); q.moveTo(-1.6, -.8); q.lineTo(0, -.8); q.absarc(0, 0, .8, -pi / 2, pi / 2); q.lineTo(-1.6, .8); q.lineTo(-1.6, .43); q.absarc(-1.61, 0, .43, pi / 2, -pi / 2, true); return plate(q, .04); });
    const rt = once('picopadr', () => { const e = pd.clone(); e.rotateY(pi); return e; }); for (const y of [t, -.04]) { many(b, pd, gold(), side(z => [[1.61, y, z]])); many(b, rt, gold(), side(z => [[19.39, y, z]])); }
    const half = l => once('half' + l, () => new T.CylinderGeometry(.42, .42, t, 12, 1, true, l ? 0 : pi, pi)); const gb = std('#d9a848', .35, 1, { side: T.DoubleSide }); many(b, half(1), gb, side(z => [[0, t / 2, z]])); many(b, half(0), gb, side(z => [[21, t / 2, z]]));
    mt.forEach(p => many(b, ring(1.75, 1.05), gold(), [[p[0], t, p[1]], [p[0], -.035, p[1]]]));
    print(b, 21, 51, t + .012, k => {
      k.strokeStyle = '#1b7a42'; k.lineWidth = .22; k.lineJoin = k.lineCap = 'round'; const w = (...p) => { k.beginPath(); k.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) k.lineTo(p[i], p[i + 1]); k.stroke(); };
      for (let i = 0; i < 6; i++) { w(2.6, Y(i + 6), 4.2, Y(i + 6), 5.4 + i * .1, 21.6 + i * .85, 7, 21.6 + i * .85); w(18.4, Y(i + 6), 16.8, Y(i + 6), 15.6 - i * .1, 21.6 + i * .85, 14, 21.6 + i * .85); } for (let i = 0; i < 6; i++) { w(2.6, Y(i + 13), 4 + i * .35, Y(i + 13), 8 + i * .9, 29 + i * .3, 8 + i * .9, 27.6); w(18.4, Y(i + 13), 17 - i * .35, Y(i + 13), 13 - i * .3, 30 + i * .4, 13 - i * .25, 27.6); } w(9.6, 5, 9.6, 12, 9.2, 20); w(10.4, 5, 10.4, 12, 10, 20);
      ink(k, 10.5, 39.4, 1.75, 'Raspberry Pi'); ink(k, 10.5, 41.7, 1.75, 'Pico ©2020'); ink(k, 6.6, 15.9, 1.05, 'BOOTSEL'); ink(k, 5.3, 8.4, 1, 'LED'); ink(k, 10.5, 47.4, 1, 'DEBUG'); k.save(); k.translate(3.3, 1.9); ink(k, 0, 0, 1.2, '1'); k.restore(); k.strokeStyle = '#f4f4f0'; k.lineWidth = .15; k.strokeRect(6.6, 20.2, 7.8, 7.8); k.strokeRect(6.4, .3, 8.2, 5);
    }, 30);
    // USB socket: a folded steel shell with an open mouth
    { const u = group(b, 10.5, t, -1.3), q = round(-3.85, 0, 7.7, 2.75, .55), h = round(-3.55, .3, 7.1, 2.15, .4, new T.Path()); q.holes.push(h); const e = new T.ExtrudeGeometry(q, { depth: 5.6, bevelEnabled: false, curveSegments: 8 }); mesh(u, e, steel()); bx(u, -3.5, .3, 2.6, 7, 2.1, .3, std('#0d0e0f', .8), .05, .03); bx(u, -1.9, 1.35, .5, 3.8, .55, 2.4, std('#101112', .6), .05, .05); many(u, new T.BoxGeometry(.28, .06, 1.8), gold(), [-1.3, -.65, 0, .65, 1.3].map(x => [x, 1.33, 1.4])); [-4.5, 3.8].forEach(x => { bx(u, x, 0, 1.5, .7, .5, 1.3, steel(), .1, .06); bx(u, x, 0, 4, .7, .5, 1.3, steel(), .1, .06); }); for (const x of [-2.6, 1.9]) bx(u, x, 2.755, 1.5, .7, .02, 1.9, std('#34373a', .8), .02, .004); }
    { bx(b, 4.75, t, 9.7, 3.6, 1.5, 4.4, std('#d9dbdc', .3, 1), .2, .12); bx(b, 5.25, t + 1.5, 10.5, 2.6, .55, 2.8, std('#f7f6f1', .45), .5, .14); } // BOOTSEL button
    { bx(b, 7, t + .02, 20.6, 7, .85, 7, epoxy(), .1, .07); print(group(b, 7, 0, 20.6), 7, 7, t + .885, k => { ink(k, 3.5, 3.1, 1.25, 'RP2-B2', '#b4b7b9', 400); ink(k, 3.5, 4.7, .95, '20/47', '#b4b7b9', 400); k.fillStyle = '#0c0d0e'; k.beginPath(); k.arc(1, 6, .32, 0, 7); k.fill(); }, 60); const p = Array.from({ length: 14 }, (_, i) => 21.5 + i * .4); many(b, new T.BoxGeometry(.5, .12, .2), solder(), p.flatMap(z => [[6.95, t + .06, z], [14.05, t + .06, z]])); many(b, new T.BoxGeometry(.2, .12, .5), solder(), p.flatMap(z => [[z - 13.6, t + .06, 20.55], [z - 13.6, t + .06, 27.65]])); }
    bx(b, 11.6, t, 13.4, 3, .7, 3, epoxy(), .08, .06); bx(b, 12.2, t, 9.4, 3, 1.4, 2.6, std('#3a3c3f', .6), .3, .15); bx(b, 9, t, 31, 3.2, .35, 2.5, std('#cfc7b2', .5), .2, .05); bx(b, 9.15, t + .3, 31.15, 2.9, .45, 2.2, steel(), .3, .08); bx(b, 15.2, t, 21.2, 2, .6, 3, epoxy(), .08, .05);
    { const y = std('#f3f7d2', .3); bx(b, 4.6, t, 6.3, 1.6, .55, .8, y, .08, .06); }
    [[4.4, 17.6], [4.4, 19], [15.4, 17], [15.4, 18.4], [15.4, 25.6], [15.4, 27], [4.4, 25], [4.4, 26.4], [4.4, 29], [13.6, 6.6], [13.6, 7.9], [16.4, 9.6], [16.4, 11], [16.4, 12.4], [8.8, 18.4], [11, 18.4], [6.4, 31.4], [6.4, 32.8], [13.2, 31.4]].forEach((p, i) => smd(b, p[0], t, p[1], 1.15, .62, i % 3 ? '#a78257' : '#1f2022', .5));
    many(b, ring(.85, .45), gold(), [7.96, 10.5, 13.04].map(x => [x, t, 49.1]));
    for (const x of [1.61, 19.39]) for (let i = 0; i < 20; i++) bx(b, x - 1.25, -2.54, Y(i) - 1.265, 2.5, 2.52, 2.53, black(), .4, .1); // Header strips
    many(b, pinGeo(11.6), gold(), at.map(p => [p[0], -3.6, p[2]])); many(b, joint(.74), solder(), at.map(p => [p[0], t + .03, p[2]]));
    return { g, low: 9.4, pins: PINS.pico.map(p => [p.x, t + 1.1, p.y]), view: [-.5, .62] };
  }

  // ---- Breadboard. The top is at y 8.5 and every hole has real depth.
  const TOP = 8.5;
  function bread(o = BREADS.half, colour = '#f3f1ea') { // o: one of BREADS in family.js
    const g = group(), { W, D, top: TOP, x0 } = o, xAt = c => x0 + c * PITCH, out = [[], [], []], deep = [[], [], []]; let [P, N, K] = out; const rows = o.rows, rails = o.rails.map(r => r[0]), xs = Array.from({ length: o.n }, (_, i) => xAt(i + 1)), h = o.wide || .72, n = .47, dy = o.deep || .45;
    const base = new T.Color(colour), q = (a, b, c, d, s1 = 1, s2 = s1) => { const u = V(...b).sub(V(...a)), w = V(...d).sub(V(...a)), m = u.cross(w).normalize(); for (const [p, s] of [[a, s1], [b, s1], [c, s2], [a, s1], [c, s2], [d, s2]]) { P.push(...p); N.push(m.x, m.y, m.z); K.push(base.r * s, base.g * s, base.b * s); } };
    const flat = (x1, z1, x2, z2, y = TOP, s = 1) => { if (x2 - x1 > 20) { let x = x1; for (const e of [...xs.flatMap(v => [v - h, v + h]), x2]) { flat(x, z1, e, z2, y, s); x = e; } return; } if (x2 - x1 > 1e-4 && z2 - z1 > 1e-4) q([x1, y, z2], [x2, y, z2], [x2, y, z1], [x1, y, z1], s); };
    const frame = (x, z, r1, y1, r2, y2, s1, s2) => { for (const [ax, az, bx, bz] of [[-1, -1, -1, 1], [-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1]]) q([x + ax * r1, y1, z + az * r1], [x + bx * r1, y1, z + bz * r1], [x + bx * r2, y2, z + bz * r2], [x + ax * r2, y2, z + az * r2], s1, s2); };
    const c = .5, cuts = o.slot ? [[15.2, 20.4]] : [[9.45, 9.85, 7.7, .3], [25.9, 28.5, 5.4, .75], [44.15, 44.55, 7.7, .3]]; let z = c; const ev = [...rows.map(r => ({ z: r - h, r })), ...cuts.map(k => ({ z: k[0], k }))].sort((a, b) => a.z - b.z);
    for (const e of ev) { flat(c, z, W - c, e.z); if (e.k) { const [a, b, y, s] = e.k; if (o.slot) { z = b; continue; } q([W - c, TOP, a], [c, TOP, a], [c, y, a], [W - c, y, a], .9, s); q([c, TOP, b], [W - c, TOP, b], [W - c, y, b], [c, y, b], .9, s); flat(c, a, W - c, b, y, s); z = b; continue; } let x = c; for (const [i, hx] of xs.entries()) { if (rails.includes(e.r) && !o.has(i + 1)) continue; flat(x, e.z, hx - h, e.z + 2 * h); frame(hx, e.r, h, TOP, n, TOP - dy, .93, .62); [P, N, K] = deep; frame(hx, e.r, n, TOP - dy, n, TOP - 4, .42, .02); flat(hx - n, e.r - n, hx + n, e.r + n, TOP - 4, .015); [P, N, K] = out; x = hx + h; } flat(x, e.z, W - c, e.z + 2 * h); z = e.z + 2 * h; } flat(c, z, W - c, D - c);
    const y = TOP - c; for (const [a, b, u, w] of [[[c, c], [c, D - c], [0, 0], [0, D]], [[c, D - c], [W - c, D - c], [0, D], [W, D]], [[W - c, D - c], [W - c, c], [W, D], [W, 0]], [[W - c, c], [c, c], [W, 0], [0, 0]]]) { q([u[0], y, u[1]], [w[0], y, w[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]]); q([u[0], 0, u[1]], [w[0], 0, w[1]], [w[0], y, w[1]], [u[0], y, u[1]], .96); }
    for (const [a, m] of [[out, vert(o.slot ? .8 : .48)], [deep, once('deep', () => new T.MeshLambertMaterial({ vertexColors: true }))]]) { const e = new T.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, i) => e.setAttribute(k, new T.Float32BufferAttribute(a[i], 3))); mesh(g, e, m); }
    if (o.slot) { // The middle is a piece of its own, with a real groove and real holes for screws
      const m = std(colour, .8), s = round(c, 15.2, W - 2 * c, 5.2, .01), [a, b] = o.slot; s.holes.push(round(a, 16.4, b - a, 2.8, .2, new T.Path())); (o.screws || []).forEach(x => holeAt(s, x, 17.8, 1.9)); mesh(g, plate(s, 4, { curveSegments: 24 }), m, 0, TOP - 4, 0); mesh(g, new T.PlaneGeometry(b - a, 2.8).rotateX(-pi / 2), m, (a + b) / 2, TOP - 3.4, 17.8);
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
  const resistor3 = ohm => { const g = group(); resBody(g, ohm, 0, 0, 0); lead(g, [[-15, 0, 0], [15, 0, 0]]); return { g, low: 1.15, view: [-.3, .8] }; };
  const LEDC = { r: '#c00a06', g: '#07802a', y: '#e0a000', b: '#0d36b8', w: '#e9eef2', o: '#d94e04' };
  function ledTop(g, c, x, y, z, k = 1, mat = null) { // 5 mm head. The flat edge is on the short-leg side (+x)
    const h = group(g, x, y, z); h.scale.setScalar(k); const m = mat || once('led' + c, () => new T.MeshPhysicalMaterial({ color: LEDC[c], roughness: .12, transparent: true, opacity: c == 'w' ? .6 : .88, clearcoat: 1, clearcoatRoughness: .06, emissive: LEDC[c], emissiveIntensity: .1 }));
    const sh = new T.Shape(); const a = Math.acos(2.5 / 2.9); sh.absarc(0, 0, 2.9, a, 2 * pi - a); sh.closePath(); const f = mesh(h, plate(sh, 1, { curveSegments: 40 }), m); f.renderOrder = 2;
    const pr = [[2.5, 1], [2.5, 6.1]]; for (let i = 1; i <= 14; i++) { const t = i / 14 * pi / 2; pr.push([2.5 * Math.cos(t), 6.1 + 2.5 * Math.sin(t)]); } const d = lathe(h, pr, m); d.renderOrder = 3;
    bx(h, .25, .4, -.6, 1.5, 3.6, 1.2, tin(), .2, .05); lathe(h, [[0, 4], [.55, 4], [1, 4.8], [.85, 4.8], [.45, 4.25], [0, 4.25]], tin(), .85, 0, 0, 20); bx(h, -1.7, .4, -.35, .7, 3.9, .7, tin(), .1, .05);
  }
  const led3 = (c, k = 1) => { const g = group(), u = group(g); ledTop(u, c, 0, 0, 0, k); lead(u, [[-1.27, .6, 0], [-1.27, -25, 0]], tin(), .25); lead(u, [[1.27, .6, 0], [1.27, -22.5, 0]], tin(), .25); u.rotation.x = -pi / 2; return { g, low: 2.9 * k, pins: [[-1.27, 0, 24], [1.27, 0, 21.5]], view: [-.35, .8] }; };
  const dip3 = (n, name) => { const g = group(), l = n / 2 * 2.54 - .5, w = 6.35; bx(g, 0, 0, 0, w, 3.3, l, epoxy(), .12, .25); const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(1.05, 0); s.lineTo(1.2, -5.6); s.lineTo(.95, -5.6); s.lineTo(.8, -.25); s.lineTo(0, -.25); const e = new T.ExtrudeGeometry(s, { depth: .5, bevelEnabled: false }); e.translate(0, 0, -.25); const f = e.clone(); f.rotateY(pi); const z = Array.from({ length: n / 2 }, (_, i) => l / 2 + (i - (n / 2 - 1) / 2) * 2.54); many(g, e, tin(), z.map(q => [w - .1, 1.7, q])); many(g, f, tin(), z.map(q => [.1, 1.7, q])); print(g, w, l, 3.31, k => { k.fillStyle = '#0d0e0f'; k.beginPath(); k.arc(w / 2, 0, 1, 0, 7); k.fill(); k.beginPath(); k.arc(1.1, 1.3, .4, 0, 7); k.fill(); k.translate(w / 2, l / 2); k.rotate(-pi / 2); ink(k, 0, .6, Math.min(1.7, l / name.length * 1.3), name, '#b4b7b9', 400); }, 40); return { g, low: 3.9, view: [-.55, .8] }; };
  const ely3 = (name, d, h) => { const g = group(), u = group(g); const sl = std('#1d2c55', .35), p = [[d / 2 - .5, 0], [d / 2 - .1, .3], [d / 2, .7], [d / 2, 1.5], [d / 2 - .3, 1.9], [d / 2 - .3, 2.1], [d / 2, 2.5], [d / 2, h - .5], [d / 2 - .4, h]]; lathe(u, p, sl); cyl(u, 0, h - .3, 0, d / 2 - .4, .25, alu()); cyl(u, 0, 0, 0, d / 2 - .5, .3, black()); const s = mesh(u, new T.CylinderGeometry(d / 2 + .015, d / 2 + .015, h - 3.1, 24, 1, true, pi / 2 - .45, .9), std('#cdd4e4', .4), 0, 2.6 + (h - 3.1) / 2, 0); s.castShadow = false; { const l = h - 3.4, w = d * .78, t = print(u, l, w, 0, k => ink(k, l / 2, w / 2 + .55, Math.min(1.75, l / name.length * 1.55), name, '#dfe4ef', 500), 50), e = new T.CylinderGeometry(d / 2 + .012, d / 2 + .012, l, 24, 1, true, -.78, 1.56), q = e.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i), 1 - q.getX(i)); t.geometry.dispose(); t.geometry = e; t.rotation.set(0, 0, 0); t.position.set(0, 2.4 + l / 2, 0); } lead(u, [[-d / 5, .2, 0], [-d / 5, -16, 0]]); lead(u, [[d / 5, .2, 0], [d / 5, -13.5, 0]]); u.rotation.x = -pi / 2; return { g, low: d / 2, view: [.62, .8] }; };

  // Small ceramic capacitor. The number is on its round face.
  const dropAll = g => { while (g.children.length) { const o = g.children[0]; g.remove(o); o.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { m.geometry.dispose(); m.material.map?.dispose(); } }); } };
  function cer3(code) {
    const g = group(), u = group(g), face = group(u), m = phy('#d98a2c', .38, { clearcoat: .5, clearcoatRoughness: .3 }); mesh(u, new T.SphereGeometry(1, 48, 32), m, 0, 0, 0).scale.set(3.4, 3.4, 1.45);
    for (const x of [-1.27, 1.27]) { lathe(u, [[.3, -4.4], [.42, -4.1], [.62, -3.4], [.8, -2.6], [.5, -2]], m, x, 0, 0, 20); lead(u, [[x, -3, 0], [x, -14, 0]], tin(), .25); } u.rotation.x = -pi / 2;
    const set = t => { dropAll(face); const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const k = c.getContext('2d'); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#3d2206'; k.font = "700 250px Arial, 'Liberation Sans', sans-serif"; const n = String(t).length; [...String(t)].forEach((d, i) => k.fillText(d, 512 + (i - (n - 1) / 2) * 178, 264));
      const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const a = mesh(face, new T.SphereGeometry(1.004, 48, 24, pi / 2 - .95, 1.9, pi / 2 - .5, 1), new T.MeshStandardMaterial({ map: x, transparent: true, roughness: .9, envMapIntensity: .4 }), 0, 0, 0); a.scale.set(3.4, 3.4, 1.45); a.castShadow = false; };
    const o = { g, low: 1.45, focus: [-3.5, -1.4, -3.5, 3.5, 1.45, 4.4], view: [-.12, .5] }; o.set = t => { set(t); o.pins = [0, 1, 2].map(i => { const x = (i - (String(t).length - 1) / 2) * 1.12; return [x, 1.45 * Math.sqrt(1 - x * x / 11.6), .9]; }); }; o.set(code); return o;
  }
  // One resistor from close by. Its bands change.
  function bands3(v) {
    const g = group(), u = group(g), m = { g, low: 1.15, focus: [-3.3, -1.1, -1.1, 3.3, 1.1, 1.1], view: [0, .3] }; lead(g, [[-15, 0, 0], [15, 0, 0]]);
    m.set = c => { dropAll(u); resBody(u, c, 0, 0, 0); m.pins = BANDX[c.length].map(b => [(b[0] + b[1]) / 2, 0, 1.1]); }; m.set(v); return m;
  }
  // An LED and its resistor on a breadboard, with light that follows the current.
  function ledrig({ c, ohm, ma }) {
    const g = group(), u = group(g), m = { g, view: [-.42, .98] }, [x, z] = hole(RIG.led[0]), top = TOP + 5; g.add(bread().g); g.add(wire3({ a: RIG.plus[0], b: RIG.plus[1], c: RED }), wire3({ a: RIG.minus[0], b: RIG.minus[1], c: BLACK }));
    { const p = hole('tn8'), q = hole('e19'); m.focus = [p[0], TOP, p[1] - 1, q[0], top + 8, q[1]]; }
    const glow = (r, f) => { const k = document.createElement('canvas'); k.width = k.height = 128; const n = k.getContext('2d'), G = n.createRadialGradient(64, 64, 0, 64, 64, 64); f.forEach(([p, a]) => G.addColorStop(p, `rgba(255,255,255,${a})`)); n.fillStyle = G; n.fillRect(0, 0, 128, 128); return new T.CanvasTexture(k); };
    m.set = d => {
      dropAll(u); const b = Math.min(1, Math.sqrt(d.ma / 20)), q = group(u), h = HALO[d.c];
      const mat = new T.MeshPhysicalMaterial({ color: LEDC[d.c], roughness: .12, transparent: true, opacity: d.c == 'w' ? .7 : .9, clearcoat: 1, clearcoatRoughness: .06, emissive: h, emissiveIntensity: .06 + b * 1.7 }); ledTop(q, d.c, x + 1.27, top, z, 1, mat);
      lead(q, [[x, TOP - 3, z], [x, top + .6, z]], tin(), .25); lead(q, [[x + 2.54, TOP - 3, z], [x + 2.54, top + .6, z]], tin(), .25);
      if (d.ohm) { const [x1, zz] = hole(RIG.res[0]), [x2] = hole(RIG.res[1]), y = TOP + 1.5; resBody(q, d.ohm, (x1 + x2) / 2, y, zz); lead(q, [[x1, TOP - 3, zz], [x1, y, zz], [x2, y, zz], [x2, TOP - 3, zz]]); } else q.add(wire3({ a: RIG.res[0], b: RIG.res[1], c: RED }));
      if (b > .02) { // The light on the board, and around the head
        const p = mesh(q, new T.PlaneGeometry(34, 34), new T.MeshBasicMaterial({ map: glow(1, [[0, .75], [.25, .4], [.6, .1], [1, 0]]), color: h, transparent: true, opacity: b * .8, depthWrite: false, toneMapped: false }), x + 1.27, TOP + .05, z); p.rotation.x = -pi / 2; p.castShadow = p.receiveShadow = false; p.renderOrder = 1;
        const s = new T.Sprite(new T.SpriteMaterial({ map: glow(1, [[0, .9], [.18, .55], [.45, .16], [1, 0]]), color: h, transparent: true, opacity: b * .85, depthWrite: false, depthTest: false, toneMapped: false })); s.scale.setScalar(12 + b * 14); s.position.set(x + 1.27, top + 5.4, z); s.renderOrder = 9; q.add(s);
      }
    };
    const P2 = k => { const a = hole(k); return [a[0], a[1]]; }, H = (k, y = 1.5) => { const [a, b] = P2(k); return [a, TOP + y, b]; };
    m.path = [H('tp6', .1), H('tp11', .1), H('tp11', 2.1), H('j11', 2.1), H('j11', .1), H('f11', .1), H('f11', 2.6), H('f15', 2.6), H('f15', .1), H('h15', .1), [x, top + 4.4, z], [x + 2.54, top + 4.4, z], H('h16', .1), H('j16', .1), H('j16', 2.1), H('tn16', 2.1), H('tn16', .1), H('tn21', .1)];
    m.set({ c, ohm, ma }); return m;
  }

  // ---- The assembled Parking helper
  const LOOSE = [SONAR_AT[0], 4.2, -52]; // The sensor lies on the table behind the board. Its wires reach the same named contacts.
  const end = k => k.startsWith('S.') ? [LOOSE[0] + 18.69 + SPIN[k.slice(2)] * 2.54, LOOSE[1] - 2.85, LOOSE[2] + 18.9] : [hole(k)[0], TOP, hole(k)[1]];
  function wire3(w) {
    const g = group(), m = pvc(w.c == BLACK ? '#17181a' : w.c), a = end(w.a), b = end(w.b);
    if (w.a.startsWith('S.')) { // Jumper: a socket on the sensor pin, a pin in the hole
      bx(g, a[0] - 1.24, a[1] - 1.24, a[2], 2.48, 2.48, 14, black(), .15, .1); bx(g, a[0] - .5, a[1] + 1.2, a[2] + 4, 1, .06, 3, std('#0b0c0d', .9), .05, .02); bx(g, b[0] - 1.24, TOP + .1, b[2] - 1.24, 2.48, 14, 2.48, black(), .15, .1); mesh(g, pinGeo(7), gold(), b[0], TOP - 3, b[2]);
      const s = a[2] + 14, t = TOP + 14, dx = b[0] - a[0], lift = 7 + Math.abs(dx) * .16 + (b[2] - 5) * .5; g.userData.mid = V(b[0] - dx * .02, t + lift * .45, b[2] - 1.5); cable(g, [[a[0], a[1], s - .6], [a[0], a[1], s + 3], [a[0] + dx * .12, a[1] + 7, s + 9], [a[0] + dx * .55, t + lift * .75, s + (b[2] - s) * .45], [b[0] - dx * .04, t + lift * .8, b[2] - 4], [b[0], t + 4, b[2]], [b[0], t - .6, b[2]]], .72, m);
    } else { // Link: one short solid wire that lies close to the board
      const u = V(...b).sub(V(...a)).normalize(), y = TOP + 1.5; tube(g, [[a[0], TOP - 3, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], TOP - 3, b[2]]], .3, tin(), 1.1); tube(g, [[a[0], TOP + .25, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], TOP + .25, b[2]]], .62, m, 1.1);
    } return g;
  }
  function parking(fix) {
    const g = group(), it = [], put = (k, id, o) => { o.userData = { ...o.userData, k, id }; g.add(o); it.push(o); return o; };
    put('obj', 'bread', bread().g); const p = pico().g; p.rotation.y = pi / 2; p.position.set(PICO_AT[0], TOP + 2.54, PICO_AT[1]); put('obj', 'pico', p); const s = sonar().g; s.position.set(...LOOSE); put('obj', 'sonar', s);
    const res = (id, o, a, b) => { const q = group(), [x1, z] = hole(a), [x2] = hole(b), y = TOP + 1.5; resBody(q, o, (x1 + x2) / 2, y, z); lead(q, [[x1, TOP - 3, z], [x1, y, z], [x2, y, z], [x2, TOP - 3, z]]); put('obj', id, q); };
    res('r330', 330, 'a20', 'a24'); if (fix) { res('r1000', 1000, 'h23', 'h27'); res('r2000', 2000, 'f23', 'f28'); }
    { const q = group(), [x, z] = hole('b24'); ledTop(q, 'r', x + 1.27, TOP + 5, z); lead(q, [[x, TOP - 3, z], [x, TOP + 5.6, z]], tin(), .25); lead(q, [[x + 2.54, TOP - 3, z], [x + 2.54, TOP + 5.6, z]], tin(), .25); put('obj', 'led', q); }
    wires(fix).forEach(w => put('wire', w.id, wire3(w))); return { g, it, view: [-.3, .84] };
  }
  // Another page can add its own parts and projects.
  const own3 = typeof MORE3 == 'function' ? MORE3({ T, V, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, abs, pvc, vert, mesh, group, round, plate, bx, cyl, lathe, many, tube, cable, print, ink, smd, legs, chip3, flip, pinGeo, join, joint, ring, holeAt, TOP, bread, lead, resBody, resistor3, ledTop, led3, cer3, dropAll, wire3 }) : {};
  const colour = id => /^led([rgybwo])/.exec(id)?.[1];
  const m3Of = id => (typeof SHAPES == 'object' && SHAPES[id] || P[id])?.m3;
  const make = (id, d) => own3[id] ? own3[id](d) : own3.project?.(id) || own3.family?.(m3Of(id)) || (id == 'bands' ? bands3(d) : id == 'code' ? cer3(d) : id == 'ledrig' ? ledrig(d) : id == 'holes' ? { ...bread(), view: [-.1, .5] } : /^cer/.test(id) ? { ...cer3(numOf(P[id])), pins: null } : id == 'sonar' ? sonar() : id == 'pico' ? pico() : id == 'bread' ? bread() : m3Of(id)?.[0] == 'res' || /^r\d+$/.test(id) ? resistor3(m3Of(id)?.[1] || +id.slice(1)) : m3Of(id)?.[0] == 'led' || colour(id) ? led3(m3Of(id)?.[1] || colour(id), m3Of(id)?.[2]) : m3Of(id)?.[0] == 'dip' ? dip3(...m3Of(id).slice(1)) : m3Of(id)?.[0] == 'ely' ? ely3(...m3Of(id).slice(1)) : id == 'ely' ? ely3('100 µF', 6.3, 11) : null);

  // ---- Fewer pieces to draw. Meshes of one thing with the same material become one mesh. The originals stay, out of sight: a tap, the flat sides and another wire colour use them.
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
  // The view that Pinbin chooses. cur.want: { ps: the points to show, view: [turn, tilt], pad, min: the least height in millimetres that stays in view }
  let anim = null, shown0 = ''; const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function settle(smooth) {
    const from = { ...eye, at: eye.at.clone() }, w = cur.want, sig = [host.clientWidth, host.clientHeight, cur.pad, cur.view, face].join(); if (!w?.ps || cur.dFor != sig) fit(); cur.dFor = sig; // With other points to show, only the distance of the whole thing counts here, and that stays the same
    if (w) { const o = [cur.pts, cur.box, cur.view, cur.d]; if (w.ps) { cur.pts = w.ps; cur.box = new T.Box3().setFromPoints(w.ps); } cur.view = w.view; fit(w.pad || cur.pad); eye.d = Math.max(eye.d, w.min / 2 / Math.tan(cam.fov * pi / 360)); [cur.pts, cur.box, cur.view, cur.d] = o; }
    anim = null; if (!smooth || calm() || cur.w != host.clientWidth || cur.h != host.clientHeight) return; const to = { ...eye, at: eye.at.clone() }, turn = Math.round((from.a - to.a) / 2 / pi) * 2 * pi; from.a -= turn;
    if (Math.abs(from.a - to.a) + Math.abs(from.p - to.p) + Math.abs(Math.log(from.d / to.d)) + from.at.distanceTo(to.at) / to.d < .01) return; anim = { from, to, t: performance.now() }; Object.assign(eye, from, { at: from.at.clone() });
  }
  function glide() { const { from, to, t } = anim, k = Math.min(1, (performance.now() - t) / 420), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; eye.a = from.a + (to.a - from.a) * e; eye.p = from.p + (to.p - from.p) * e; eye.d = from.d * (to.d / from.d) ** e; eye.at.lerpVectors(from.at, to.at, e); if (k < 1) draw3(); else anim = null; }
  const look = (w, smooth) => { cur.want = w; if (!cur.moved) settle(smooth); draw3(); };
  const refit = () => { const v = cur.view; cur.view = [eye.a, eye.p]; fit(); cur.view = v; };
  const slide = (dx, dy) => { const k = 2 * eye.d * Math.tan(cam.fov * pi / 360) / host.clientHeight, r = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0), u = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 1); eye.at.addScaledVector(r, dx * k).addScaledVector(u, -dy * k); };
  function render() {
    dirty = 0; if (resting || !cur?.ready || !host?.isConnected) return; const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; if (cur.w != W || cur.h != H) { gl.setSize(W, H, false); if (cur.w) { cam.aspect = W / H; cam.updateProjectionMatrix(); } if (!cur.moved) settle(); else if (cur.moved == 2) refit(); cur.w = W; cur.h = H; } if (anim) glide();
    place(); { const l = sun.target.position, y = Math.abs(sun.position.y - l.y) * (eye.p > pi / 2 ? -1 : 1); if (sun.position.y != l.y + y) { sun.position.y = l.y + y; shade = 1; } } const bg = getComputedStyle(host).backgroundColor, dark = new T.Color(bg).getHSL({}).l < .3; gl.setClearColor(new T.Color(bg), 1); veil.material.color.set(bg); if (face) { inkLine().color.set(dark ? '#fff' : '#000'); inkLine().opacity = dark ? .35 : .5; } floor.material.opacity = dark ? .55 : .26; gl.clear(); cam.layers.set(0); if (!face && shade) { gl.shadowMap.needsUpdate = true; shade = 0; } gl.render(scene, cam); // The shadow follows the things and the light, not the eye
   
    if (cur.lit) { gl.render(vs, vc); gl.clearDepth();
      // Nothing covers the chosen thing, except the board that it goes into: a pin inside a hole must not show through.
      if (!face) { scene.overrideMaterial = once('unseen', () => new T.MeshBasicMaterial({ colorWrite: false })); cam.layers.set(2); gl.render(scene, cam); scene.overrideMaterial = null; }
      cam.layers.set(1); gl.render(scene, cam); cam.layers.set(0); } host.classList.remove('soon'); over?.(px);
  }
  const recolour = (plan, id, from, to) => { // A wire gets another colour. The shape stays, so nothing has to be built again.
    for (const k in store) { const c = store[k], o = (k + ' ').replace('project ', '').startsWith(plan) && c.it?.find(x => x.userData.id == id && x.userData.paint); if (!o) continue; const was = !!c.flat; unpack(o); const a = o.userData.paint(from), b = o.userData.paint(to), l = []; dress(c, 0); o.traverse(m => m.isMesh && m.material == a && l.push(m)); for (const m of l) { m.material = b; m.userData.real = b; m.userData.caps?.forEach(q => m.remove(q)); m.userData.caps = undefined; } dress(c, 0); pack(o); dress(c, was); } draw3();
  };
  const draw3 = () => { if (!dirty) dirty = requestAnimationFrame(render); };
  // The graphics chip needs a moment to get ready for new materials. The page does not wait for it, and the picture comes when it is ready.
  const ready = c => { if (c.ready !== undefined) return; c.ready = false; const go = () => { if (!c.ready) { c.ready = true; draw3(); } }; gl.compileAsync(scene, cam).then(go, go); setTimeout(go, 6000); };
  // key: a part id, or 'parking' with fix. lit: ids to keep clear. gone: ids that are not there yet.
  function show(el, key, { fix, lit, up, side = null, gone = [], pad = [30, 24, 30, 24], over: o, data } = {}) {
    if (!start()) return false; resting = false; host = el; over = o; const id = key + (fix ? '+' : ''); if (gl.domElement.parentNode != el) el.prepend(gl.domElement);
    const c = store[id] ||= (() => { const m = key == 'parking' ? parking(fix) : make(key, data); m.sig = JSON.stringify(data); m.g.updateMatrixWorld(true); m.box = new T.Box3().setFromObject(m.g); m.pts = []; m.g.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh) o.computeBoundingBox(); else o.geometry.computeBoundingBox(); const b = o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) m.pts.push(V(x, y, z).applyMatrix4(o.matrixWorld)); }); if (m.focus) { m.pts = []; const f = m.focus; for (const x of [f[0], f[3]]) for (const y of [f[1], f[4]]) for (const z of [f[2], f[5]]) m.pts.push(V(x, y, z)); } if (m.focus && m.it) m.box = new T.Box3().setFromPoints(m.pts); m.max ??= key == 'parking' || key == 'ledrig' ? 1.5 : 2.9; if (!m.set) things(m).forEach(pack); return m; })(); if (c.set && c.sig != JSON.stringify(data)) { c.set(data); c.sig = JSON.stringify(data); shade = 1; }
    if (cur != c) { if (cur) { scene.remove(cur.g); cur.kept = cur.moved && !face ? { moved: cur.moved, eye: { ...eye, at: eye.at.clone() } } : null; } const old = cur; cur = c; scene.add(c.g); const b = c.box, s = b.getSize(V(0, 0, 0)).length(), m = b.getCenter(V(0, 0, 0)); floor.position.y = b.min.y - .02; sun.position.copy(m).add(V(-.42, 1, -.3).setLength(s * 1.6)); sun.target.position.copy(m); Object.assign(sun.shadow.camera, { left: -s * .62, right: s * .62, top: s * .62, bottom: -s * .62, near: 1, far: s * 4 }); sun.shadow.camera.updateProjectionMatrix(); cam.near = s * .05; cam.far = s * 30; if (old?.it && c.it && old.moved && old.fam == c.fam) { c.moved = old.moved; c.d ??= old.d; cam.updateProjectionMatrix(); } else if (c.kept) { c.moved = c.kept.moved; Object.assign(eye, c.kept.eye); cam.updateProjectionMatrix(); } else c.moved = 0; c.w = 0; anim = null; }
    if (!c.moved && String(c.pad) != String(pad)) c.w = 0; c.pad = pad; c.lit = lit ? 1 : 0; const on = new Set(lit || []); c.it?.forEach(x => { const y = on.has(x.userData.id); x.visible = !gone.includes(x.userData.id); x.position.y = (x.userData.y0 ??= x.position.y) + (up?.on.includes(x.userData.id) ? up.by : 0); x.traverse(z => { if (y) z.layers.enable(1); else z.layers.disable(1); if (x.userData.holes && !y) z.layers.enable(2); else z.layers.disable(2); }); }); const sig = JSON.stringify([id, gone, up]); if (sig != shown0) { shown0 = sig; shade = 1; } if (side || face) setFace(side); ready(c); draw3(); return true;
  }
  const mid = id => { const o = cur.it?.find(x => x.userData.id == id); return o?.userData.mid ? o.userData.mid : o ? new T.Box3().setFromObject(o).getCenter(V(0, 0, 0)) : null; };
  const zoom = (f, x, y) => { anim = null; cur.moved = 1; const d = eye.d; eye.d = Math.max(cur.d * .12, Math.min(cur.d * 2, eye.d * f)); if (x !== undefined) { const k = 1 - eye.d / d; slide((x - host.clientWidth / 2) * k, (y - host.clientHeight / 2) * k); } draw3(); };
  const turn = (dx, dy) => { anim = null; cur.moved = 1; eye.a -= dx * .0085; eye.p -= dy * .0085; draw3(); }, pan = (dx, dy) => { anim = null; cur.moved = 1; slide(-dx, -dy); draw3(); }, reset = smooth => { cur.moved = 0; settle(smooth); draw3(); };
  function at(x, y) { // What is under this point
    const r = new T.Raycaster(), W = host.clientWidth, H = host.clientHeight; let best = null; for (const [dx, dy] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7], [6, 6], [-6, -6], [6, -6], [-6, 6]]) { r.setFromCamera(new T.Vector2((x + dx) / W * 2 - 1, 1 - (y + dy) / H * 2), cam); const h = r.intersectObjects(cur.it.filter(o => o.visible), true)[0]; if (!h) continue; let o = h.object; while (o && !o.userData.k) o = o.parent; if (o?.userData.k == 'wire') return o.userData; best ||= o?.userData; } return best;
  }
  const plane = (x, y, h = TOP) => { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x / host.clientWidth * 2 - 1, 1 - y / host.clientHeight * 2), cam); const p = r.ray.intersectPlane(new T.Plane(V(0, 1, 0), -h), V(0, 0, 0)); return p && [p.x, p.z]; };
  const point = k => { const e = end(k); return V(e[0], e[1] + (k.startsWith('S.') ? 1.3 : 1.6), e[2] + (k.startsWith('S.') ? 1 : 0)); };
  const near = (x, y, d) => { let n = -1; (cur.pins || []).forEach((p, i) => { const q = px(V(...p)), e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; n = i; } }); return n; };
  // The same thing seen from the other side, turned over like a page. The far edge stays at the top.
  const under = () => !!cur && (anim ? anim.to.p : eye.p) > pi / 2, over2 = () => { anim = null; eye.p = pi - eye.p; eye.a = pi - eye.a; if (cur.moved == 1) return draw3(); cur.moved = 2; refit(); draw3(); }; // moved 2: turned over, but still the whole thing
  const save = () => cur?.moved && !face ? { ...eye, at: eye.at.clone() } : null, load = v => { anim = null; Object.assign(eye, v, { at: v.at.clone() }); cur.moved = 1; cam.updateProjectionMatrix(); draw3(); };
  const sees = (ps, all) => { place(); return ps[all ? 'every' : 'some'](v => { const [x, y] = px(v); return x > 16 && x < host.clientWidth - 76 && y > 16 && y < host.clientHeight - 16; }); }; // Is one of these points on the screen?
  return { recolour, sees, look, eye, under, over2, save, load, plane, TOP, near, show, start, end, parking, pico, sonar, draw: draw3, rest: () => { resting = true; }, zoom, turn, pan, reset, at, mid, point, pins: () => cur.pins?.map(p => V(...p)), V, get cur() { return cur; }, get camera() { return cam; }, render, make, has: k => !!store[k] };
})();
