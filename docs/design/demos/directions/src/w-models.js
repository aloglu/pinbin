// 3D models for the owner's real parts. The Arduino and the screen are measured on the owner's photos.
const P3 = {}; // Where a named contact is in 3D
// Letters of 5 by 7 dots, as a text screen shows them. Each number is one column, lowest bit at the top.
const DOTS = Object.fromEntries('  0 0 0 0 0|0 3e 51 49 45 3e|1 0 42 7f 40 0|2 72 49 49 49 46|3 21 41 49 4d 33|4 18 14 12 7f 10|5 27 45 45 45 39|6 3c 4a 49 49 31|7 41 21 11 9 7|8 36 49 49 49 36|9 46 49 49 29 1e|: 0 0 14 0 0|! 0 0 5f 0 0|L 7f 40 40 40 40|P 7f 9 9 9 6|S 26 49 49 49 32|T 3 1 7f 1 3|a 20 54 54 78 40|d 38 44 44 28 7f|e 38 54 54 54 18|f 0 8 7e 9 2|g 8 54 54 58 3c|i 0 44 7d 40 0|m 7c 4 78 4 78|n 7c 8 4 4 78|o 38 44 44 44 38|p 7c 14 14 18 8|r 7c 8 4 4 8|s 48 54 54 54 24|t 4 4 3f 44 24|u 3c 40 40 20 7c'.split('|').map(l => [l[0], l.slice(2).trim().split(' ').map(h => parseInt(h, 16))]));
function MORE3(K) {
  const { T, V, pi, std, phy, mask, gold, tin, alu, steel, solder, black, epoxy, pvc, mesh, group, round, plate, bx, cyl, lathe, many, tube, cable, print, ink, smd, legs, chip3, flip, pinGeo, joint, ring, holeAt, TOP, bread, lead, resBody, ledTop, dropAll } = K;
  const SC = { c: '#8f7a66', r: '#1f2022', l: '#f3f1e4', q: '#1f2022' };
  const smds = (g, l, y = 0) => l.forEach(([x, z, w, h, k]) => { if (w > h) return smd(g, x, y, z, w, h, SC[k], k == 'c' ? .75 : .5); const o = group(g, x + w, y, z); o.rotation.y = -pi / 2; smd(o, 0, 0, 0, h, w, SC[k], k == 'c' ? .75 : .5); });
  const text = (k, l) => l.forEach(([x, y, t, r, s = 1.35]) => { k.save(); k.translate(x, y); if (r) k.rotate(-pi / 2); ink(k, 0, 0, s, t, '#eef1f2', 500); k.restore(); });
  const turned = (g, x, z, f, a = pi / 2) => { const o = group(g, x, 0, z); o.rotation.y = a; f(o); return o; };
  const sockets = (g, at, y, h = 8.5) => { // One row of sockets: black walls with real, deep openings
    const [x, z] = at[0], n = at.length, w = n * 2.54, c = black(); bx(g, x - 1.27, y, z - 1.27, w, h - 5, 2.54, c, .1, .05); const y0 = y + h - 5;
    bx(g, x - 1.27, y0, z - 1.27, w, 5, .75, c, .05, .05); bx(g, x - 1.27, y0, z + .52, w, 5, .75, c, .05, .05); for (let i = 0; i <= n; i++) bx(g, x - 1.27 + i * 2.54 - (i ? .72 : 0) + (i && i < n ? .0 : 0), y0, z - 1.1, i && i < n ? 1.44 : .72, 5, 2.2, c, .05, .05);
  };
  // ---- Arduino. The top of the board is at y 0.
  function uno() {
    const g = group(), t = 1.6, X = UNO.x, Z = UNO.y, s = new T.Shape(); UNO.edge.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); UNO.hole.forEach(p => holeAt(s, ...p, 1.6)); mesh(g, plate(s, t), mask('#06306e'), 0, -t, 0);
    const pins = Object.values(UNO.pin), pads = [...pins, ...Object.values(UNO.top).map(p => [p[0], 5.08]), ...Object.values(UNO.low).map(p => [p[0], 48.26])], extra = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) extra.push([X(1612) + c * 2.54, Z(850) + r * 2.9]); for (let i = 0; i < 4; i++) extra.push([X(672) + i * 2.54, Z(800)]);
    print(g, 68.58, 53.34, .012, k => {
      k.strokeStyle = '#124a94'; k.lineWidth = .2; k.lineJoin = 'round'; const w = (...p) => { k.beginPath(); k.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) k.lineTo(p[i], p[i + 1]); k.stroke(); };
      for (let i = 0; i < 10; i++) w(18.8 + i * 2.54, 5.4, 18.8 + i * 2.54, 11 + (i % 3), 31 + i * .7, 15 + (i % 3) * .6, 39.2 + i * .55, 21.5); for (let i = 0; i < 8; i++) w(45.7 + i * 2.54, 5.4, 45.7 + i * 2.54, 12.2, 47 + i * .4, 14 + i * .3, 46 - i * .1, 22 + i * .6); for (let i = 0; i < 6; i++) w(50.8 + i * 2.54, 48, 50.8 + i * 2.54, 46.6 - i * .2, 45 - i * .5, 40 - i * .8, 44 - i * .6, 30.6); for (let i = 0; i < 6; i++) w(29 + i * .7, 12 + i * 2, 36 - i * .3, 20 + i * 1.6, 38, 23.4 + i * .8);
      k.strokeStyle = '#eef1f2'; k.lineWidth = .28; w(24, 9.75, 53, 9.75); w(65, 1, 65, 1); w(26, 42.7, 47, 42.7); w(50, 42.7, 64.8, 42.7); k.lineWidth = .22; k.strokeRect(X(640) - 1, Z(445), 13.6, 6.2); k.strokeRect(X(625), Z(765), 10.6, 2.9); k.strokeRect(X(765), Z(1205), 7.8, 3.4); for (let r = 0; r < 3; r++) { k.strokeRect(X(1580), Z(823) + r * 2.85, 2.9, 2.75); k.strokeRect(X(1580) + 2.9, Z(823) + r * 2.85, 7.5, 2.75); }
      text(k, UNO.silk);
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
    smds(g, UNO.smd); { const p = []; for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) p.push([X(1728) + c * 2.54, 0, Z(658) + r * 2.54]); p.forEach(q => bx(g, q[0] - 1.25, 0, q[2] - 1.25, 2.5, 2.5, 2.5, black(), .35, .1)); many(g, pinGeo(8.2), gold(), p.map(q => [q[0], 4.4, q[2]]).map(q => q)); }
    many(g, joint(.72).clone().rotateX(pi), solder(), pins.map(p => [p[0], -t, p[1]])); many(g, new T.CylinderGeometry(.3, .25, 1.4, 8), solder(), pins.map(p => [p[0], -t - .8, p[1]]));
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
      for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const d = DOTS[l[r]?.[i] || ' '] || DOTS[' '], x = 4.9 + i * 3.55, y = 1.35 + r * 5.95; for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) { k.fillStyle = d[a] >> b & 1 ? '#f4f8ff' : '#ffffff12'; k.fillRect(x + a * .6, y + b * .7, .55, .65); } }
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
  const LOW = 11; // Height of the screen's front above the table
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
  const npn = (d = -4, up = 3.6, s = -1) => { // s: the flat side looks to -z or +z
    const g = group(), a = .55, q = new T.Shape(); q.absarc(0, 0, 2.35, -a, pi + a); q.closePath(); const m = mesh(g, plate(q, 4.6, { curveSegments: 40, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }), epoxy(), 0, up, 0); m.rotation.y = s < 0 ? 0 : pi; const w = group(g, 0, up + 2.4, s * 1.34); const c = print(w, 4, 3.6, 0, k => { ink(k, 2, 1.5, 1.05, '2N', '#a9acaf', 400); ink(k, 2, 2.8, 1.05, '2222', '#a9acaf', 400); }, 60); c.rotation.set(0, s < 0 ? pi : 0, 0); c.position.set(0, 0, 0);
    for (const x of [-1, 0, 1]) lead(g, [[x * 2.54, d, 0], [x * 2.54, .6, 0], [x * 1.27, 2.4, 0], [x * 1.27, up + .4, 0]], tin(), .24); return g; };
  const plug = () => { const g = group(); bx(g, 0, -5.25, -5.85, 12, 10.5, 11.7, steel(), .2, .2); bx(g, -17, -6.2, -6.8, 18, 12.4, 13.6, std('#1c1d1f', .5), 2, .9); lathe(g, [[2.4, 0], [3.4, 0], [2.9, 6], [2.4, 9], [0, 9]], black(), 0, 0, 0, 24).rotation.z = pi / 2; g.children.at(-1).position.set(-17, 0, 0); return g; };
  // ---- Wires. A jumper wire has a black sleeve at each end.
  const sleeve = (g, x, y, z) => { bx(g, x - 1.24, y + .1, z - 1.24, 2.48, 14, 2.48, black(), .15, .1); mesh(g, pinGeo(7), gold(), x, y - 3, z); };
  const coat = c => pvc(c == BLACK ? '#17181a' : c);
  const jumper = (w, a, b, at) => { // a, b: the points where the ends meet the surface. at: how the first end sits
    const g = group(), m = coat(w.c); g.userData.paint = coat; sleeve(g, ...b); const t = [b[0], b[1] + 14, b[2]], d = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (at == 'left') { bx(g, a[0] - 7.1, a[1] - 1.24, a[2] - 1.24, 14, 2.48, 2.48, black(), .15, .1); const L = 10 + d * .12, l = TIMER.loop([a[0], a[2]], [b[0], b[2]]), n = l.length, up = l.map((q, i) => i < 2 ? a[1] + i * .5 : i == n - 1 ? t[1] + 4 : i == n - 2 ? t[1] + L * .75 : a[1] + 2 + (t[1] + L * .8 - a[1] - 2) * (i - 1) / (n - 3)); cable(g, [...l.map((q, i) => [q[0], up[i], q[1]]), [b[0], t[1] - .6, b[2]]], .72, m); return g; }
    sleeve(g, ...a); const s = [a[0], a[1] + 14, a[2]], L = 8 + d * .16, u = (b[0] - a[0]) * .16, v = (b[2] - a[2]) * .16; cable(g, [[s[0], s[1] - .6, s[2]], [s[0], s[1] + 4, s[2]], [s[0] + u, s[1] + L * .75, s[2] + v], [(s[0] + t[0]) / 2, Math.max(s[1], t[1]) + L, (s[2] + t[2]) / 2], [t[0] - u, t[1] + L * .75, t[2] - v], [t[0], t[1] + 4, t[2]], [t[0], t[1] - .6, t[2]]], .72, m); return g;
  };
  const link = (w, a, b) => { const g = group(); g.userData.paint = coat; const y = a[1] + 1.5; tube(g, [[a[0], a[1] - 3, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], a[1] - 3, b[2]]], .3, tin(), 1.1); tube(g, [[a[0], a[1] + .25, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], [b[0], a[1] + .25, b[2]]], .62, coat(w.c), 1.1); return g; };
  // ---- The assembled knob timer
  const UY = 5.2;
  P3.timer = k => { const [x, z] = TIMER.point(k); return [x, k[1] != '.' ? TOP : k[0] == 'U' ? UY + 8.5 : LOW - 1.6 - 4.1 - 1.3, z]; };
  function timer() {
    const g = group(), it = [], put = (k, id, o) => { o.userData = { ...o.userData, k, id }; g.add(o); it.push(o); return o; };
    put('obj', 'bread', bread().g).userData.holes = 1; const u = uno(); u.position.set(UNO.at[0], UY, UNO.at[1]); put('obj', 'uno', u).userData.holes = 1; const s = lcd(['Set: 25 min', 'Press to start']); s.g.position.set(LCD.at[0], LOW, LCD.at[1]); s.g.remove(s.on); put('obj', 'lcd', s.g); s.on.position.copy(s.g.position); put('obj', 'lcdon', s.on);
    { const P = PITCH, sit = (id, o, dx = 0, dz = 0) => { const at = TIMER.at[id], q = group(); q.position.set(2.63 + at.x * P, TOP, 5.41 + at.y * P); q.rotation.y = -at.turn * pi / 2; o.position.x += dx; o.position.z += dz; q.add(o); return put('obj', id, q); };
      const led = group(); ledTop(led, 'r', P / 2, 5, 0); for (const x of [0, P]) lead(led, [[x, -3, 0], [x, 5.6, 0]], tin(), .25);
      const res = (v, l) => { const o = group(); resBody(o, v, 0, 0, 0); lead(o, [[-l / 2, -4.5, 0], [-l / 2, 0, 0], [l / 2, 0, 0], [l / 2, -4.5, 0]]); o.position.set(l / 2, 1.5, 0); return o; };
      sit('ec11', enc3(), 0, EC.back); sit('btn', btn(), P, 2.5 * P); sit('led', led); sit('r220', res([2, 2, 0, 0, 1], TIMER.at.r220.span * P)); sit('r1000', res([1, 0, 0, 1, 1], TIMER.at.r1000.span * P)); sit('buzz', buzz(), 1.5 * P); sit('npn', npn()); }
    { const q = group(), p = plug(); p.position.set(UNO.at[0] - 12, UY + 5.4, UNO.at[1] + 15); q.add(p); const x = p.position.x - 24, z = p.position.z; cable(q, [[x + 4, UY + 5.4, z], [x - 14, 6, z + 2], [x - 50, 2.6, z + 30], [x - 110, 2.6, z + 44], [x - 220, 2.6, z + 30]], 2.3, std('#1c1d1f', .55)); put('obj', 'usb', q); }
    TIMER.wires().forEach(w => { const a = P3.timer(w.a), b = P3.timer(w.b); put('wire', w.id, w.k == 'link' ? link(w, a, b) : jumper(w, a, b, w.a[0] == 'L' ? 'left' : '')); });
    return { g, it, fam: 'timer', max: 1.5, view: [-.13, .56], focus: [-92, 0, -54, 88, 24, 60], say: s.show };
  }
  // ---- One part from close by
  const lay = (g, d = 0) => { const o = group(); o.add(g); g.rotation.x = -pi / 2; return o; };
  const pair = (f) => { const g = group(); [[0, '#2a6fd0'], [7, '#2f9a4c'], [14, '#d8322b']].forEach(([z, c]) => { const s = (x, d, fe) => { const o = group(g, x, 1.3, z); o.rotation.z = d * pi / 2; bx(o, -1.24, 0, -1.24, 2.48, 14, 2.48, black(), .15, .1); if (!fe) mesh(o, pinGeo(7), gold(), 0, -3, 0); }; s(-40, -1); s(40, 1, f); cable(g, [[-26, 1.3, z], [-18, 1.4, z + 1], [-6, 1.2, z - 1.6], [8, 1.2, z + 1.8], [19, 1.4, z], [26, 1.3, z]], .72, pvc(c)); }); return { g, view: [-.3, .75] }; };
  return {
    timer,
    uno() { const g = group(), u = uno(); u.rotation.y = -pi / 2; u.position.set(53.34, 0, 6.2); g.add(u); return { g, low: 3, pins: PINS.uno.map(p => [p.x, 8.5, p.y]), out: 5, view: [-.42, .6] }; },
    lcd() { const g = group(), s = lcd(null); g.add(s.g); return { g, pins: PINS.lcd.map((p, i) => [-1.2, s.pinY, p.y]), view: [-.28, .55], back: 1 }; },
    btn: () => ({ g: btn(-3.6), view: [-.5, .8] }), enc2() { return this.ec11(); }, ec11: () => { const g = group(), k = enc3(-3.5, 0); k.rotation.y = pi; g.add(k); return { g, view: [-.62, 1.0] }; }, buzz: () => ({ g: buzz(-7.6), view: [-.45, .95] }),
    npn: () => { const u = npn(-14, 0.6 + 3, 1); return { g: lay(u), view: [-.35, .7] }; },
    mm: () => pair(0), mf: () => pair(1),
    link() { const g = group(); [[0, 24, RED], [6, 15, BLACK], [12, 9, YEL]].forEach(([z, l, c]) => { const q = link({ c }, [0, 3, z], [l, 3, z]); g.add(q); }); return { g, view: [-.4, .85] }; },
    usbb() { const g = group(), p = plug(); p.position.y = 6.2; g.add(p); cable(g, [[-24, 6.2, 0], [-40, 4, 0], [-62, 2.4, 14], [-40, 2.4, 34], [-18, 3.4, 36], [-8, 4, 36]], 2.3, std('#1c1d1f', .55)); const a = group(g, -8, 4, 36); bx(a, 0, -4, -8, 18, 8, 16, std('#1c1d1f', .5), 1.6, .7); bx(a, 18, -2.25, -6, 18.8, 4.5, 12, steel(), .2, .15); return { g, view: [.5, .85] }; },
    ...(typeof KAD3 == 'function' ? KAD3({ ...K, smds, text, enc3, jumper, link, sockets, sleeve, lay }) : {}),
  };
}
for (const k of ['uno', 'lcd', 'ec11', 'enc2', 'btn', 'buzz', 'npn', 'mm', 'mf', 'link', 'usbb']) P[k].m3 ||= ['own'];
