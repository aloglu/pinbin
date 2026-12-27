// The 3D models of the families in ../parts/families.js. Sizes are in millimeters. A part lies or stands as it would on a desk, and in the same position as its flat drawing.
import { BREADS, PITCH, breadWith } from '../drawing.js';
import { BLACK, RED, YEL } from '../core.js';
import { wide } from '../parts/families.js';
import { PLUGS } from '../fit.js';

export function FAM3(K) {
  const { T, pi, std, phy, gold, tin, steel, black, epoxy, mesh, group, round, plate, bx, cyl, lathe, many, cable, print, ink, pinGeo, join, holeAt, lead, sockets, bread, npn, res3, led3, dip3, ely3, pvc, plug, link } = K;
  const line = n => Array.from({ length: n }, (_, i) => PITCH / 2 + i * PITCH), shape = (g, m, at) => { const e = g.children.at(-1); e.removeFromParent(); return many(g, e.geometry, m, at); }; // The last mesh becomes many copies
  const plastic = c => std(c, .5);

  const turned = [-.8, .75]; // A long row fills the picture better from corner to corner

  // A metal pin with a point at both ends, along y from a to b
  const spike = (a, b, w = .64) => { const m = (a + b) / 2, e = pinGeo(b - m, w).clone(), f = e.clone(); e.rotateX(pi); const h = (b - m) / 2; e.translate(0, m + h, 0); f.translate(0, m - h, 0); return join([e, f]); };
  // A pin that comes out of the plastic and turns down. z is where it starts, and y0 is the height of the long part.
  const elbow = (z1, z0, y0, down, w = .64) => { // Seen from the side: z to the right, y up
    const s = new T.Shape(), h = w / 2; s.moveTo(z1 - .3, y0 + h); s.lineTo(z0 + .5, y0 + h); s.absarc(z0 + .5, y0 + h - .5 - h, .5 + h, pi / 2, pi); s.lineTo(z0 - h, down + .4); s.lineTo(z0 - h * .5, down); s.lineTo(z0 + h * .5, down); s.lineTo(z0 + h, down + .4); s.lineTo(z0 + h, y0 - h); s.lineTo(z1 - .3, y0 - h); s.lineTo(z1, y0 - h * .5); s.lineTo(z1, y0 + h * .5); s.closePath();
    const e = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 6 }); e.rotateY(-pi / 2); e.translate(h, 0, 0); return e;
  };

  function pins(n, { c = '#1b1c1e', long = 6.1, short = 3, bent } = {}) {
    const g = group(), m = c == '#1b1c1e' ? black() : plastic(c), x = line(n);
    if (bent) { // It stands on its short, bent ends
      bx(g, -1.25, 0, 0, 2.5, 2.5, 2.5, m, .45, .1); shape(g, m, x.map(v => [v, .4, 2.6])); many(g, elbow(11.1, .8, 1.65, -3), gold(), x.map(v => [v, 0, 0])); return { g, view: [-.85, .95] };
    }
    const u = group(g); bx(u, -1.25, 0, -1.25, 2.5, 2.5, 2.5, m, .5, .1); shape(u, m, x.map(v => [v, 0, 0])); many(u, spike(-short, 2.5 + long), gold(), x.map(v => [v, 0, 0])); u.rotation.x = -pi / 2; u.position.set(0, 1.25, 2.5 + long); return { g, view: turned };
  }

  function socks(n, { bent, round: fine } = {}) {
    const g = group(), x = line(n), u = group(g);
    if (fine) { // Turned metal cups, open at the top
      bx(u, 0, 0, 0, wide(n), 2.9, 2.54, black(), .1, .05); const cup = new T.LatheGeometry([[.45, -.6], [.45, .28], [.62, .5], [.88, .5], [.88, 0]].map(p => new T.Vector2(...p)), 24); many(u, cup, std('#e6b554', .3, 1, { side: T.DoubleSide }), x.map(v => [v, 2.9, 1.27])); many(u, new T.CircleGeometry(.62, 20).rotateX(-pi / 2), std('#0c0c0d', .9), x.map(v => [v, 2.93, 1.27])); many(u, new T.CylinderGeometry(.27, .25, 3.2, 12), gold(), x.map(v => [v, -1.6, 1.27])); many(u, new T.CylinderGeometry(.68, .68, .8, 16), gold(), x.map(v => [v, -.35, 1.27]));
      return { g, view: turned };
    }
    sockets(u, x.map(v => [v, 1.27]), 0); many(u, new T.BoxGeometry(.9, .2, .2).translate(0, 0, 0), std('#b9954a', .4, 1), x.flatMap(v => [[v, 7.6, .95], [v, 7.6, 1.59]]));
    if (!bent) { many(u, new T.BoxGeometry(.62, 3.2, .25), tin(), x.map(v => [v, -1.6, 1.27])); return { g, view: n > 20 ? turned : [-.42, .72] }; }
    u.rotation.x = pi / 2; u.position.set(0, 2.54, 2.4); many(g, elbow(2.6, .4, 1.27, -3, .5), tin(), x.map(v => [v, 0, 0])); return { g, view: [-.85, .98] }; // The openings look to the person
  }

  // Two makers' sheets give these sizes: Vishay DO-41 for the black ones, and Vishay DO-35 for the glass one.
  function diode({ d, l, lead: w, c = '#1b1c1e', band = '#c9ccce', name = '', glass }) {
    const g = group(), u = group(g), r = d / 2, b = Math.min(.3, r / 3), ends = [[0, -l / 2], [r - b, -l / 2], [r, -l / 2 + b], [r, l / 2 - b], [r - b, l / 2], [0, l / 2]]; u.rotation.z = -pi / 2;
    const m = lathe(u, ends, glass ? phy(c, .08, { transparent: true, opacity: .62, clearcoat: 1, clearcoatRoughness: .05 }) : epoxy(), 0, 0, 0, 40); if (glass) { m.renderOrder = 2; for (const s of [-1, 1]) cyl(u, 0, s > 0 ? .16 : -l / 2, 0, r * .62, l / 2 - .16, std('#b0613a', .4, .8)); cyl(u, 0, -.16, 0, r * .4, .32, std('#2a2c2f', .5, .4)); }
    lathe(u, [[r + .01, l / 2 - l * .24], [r + .01, l / 2 - l * .11]], std(band, .5), 0, 0, 0, 40); lead(g, [[-15, 0, 0], [15, 0, 0]], tin(), w / 2);
    if (name) { const t = print(group(g, 0, 0, 0), l * .7, r, 0, k => ink(k, l * .35, r * .68, 1, name, '#b4b7b9', 400), 60); const e = new T.CylinderGeometry(r + .012, r + .012, l * .7, 20, 1, true, -.5, 1); e.rotateZ(pi / 2); t.geometry.dispose(); t.geometry = e; const q = e.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, 1 - q.getY(i), q.getX(i)); t.rotation.set(-pi / 2 + .35, 0, 0); t.position.set(-l * .13, 0, 0); }
    return { g, low: r, view: [-.3, .8] };
  }

  const to92 = (a, b) => { const g = group(), o = npn(-13.5, 3.6, 1, [a, b]); o.rotation.x = -pi / 2; g.add(o); return { g, view: [-.35, .7] }; };

  // JEDEC TO-220AB: 10.2 mm wide, a hole of 3.7 mm, and legs 2.54 mm apart. It lies on its metal back.
  function to220(name) {
    const g = group(), s = round(0, 0, 10.2, 15, .3); holeAt(s, 5.1, 2.8, 1.85); mesh(g, plate(s, 1.3, { curveSegments: 32 }), steel(), 0, 0, 0); bx(g, 0, .25, 6.4, 10.2, 4.2, 9.1, epoxy(), .15, .3); cyl(g, 2, 4.4, 8, .7, .06, std('#17181a', .8));
    print(group(g, 0, 0, 6.4), 10.2, 9.1, 4.47, k => ink(k, 5.1, 5.6, 1.7, name, '#a9acaf', 400), 50);
    for (const x of [2.56, 5.1, 7.64]) { bx(g, x - .7, 2.4, 15.2, 1.4, .5, 3.6, tin(), .1, .06); bx(g, x - .42, 2.4, 18.4, .84, .5, 10.4, tin(), .1, .06); } return { g, view: [-.4, .75] };
  }

  // M2: the thread climbs .4 mm with each turn. One lies on its side, and one stands on its head.
  function screw(d, l) {
    const one = () => { const g = group(), m = steel(), p = [[0, 0], [d / 2 - .25, 0]]; for (let y = 0; y < l - .05; y += .4) p.push([d / 2 - .22, y], [d / 2, y + .2]); p.push([d / 2 - .22, l], [d / 2, l]); lathe(g, p, m, 0, 0, 0, 40); lathe(g, [[0, l], [1.9, l], [1.9, l + .5], [1.7, l + 1], [1.2, l + 1.35], [.6, l + 1.5], [0, l + 1.52]], m, 0, 0, 0, 48); for (const a of [0, pi / 2]) { const o = group(g, 0, l + 1.02, 0); o.rotation.y = a; bx(o, -1, 0, -.2, 2, .52, .4, std('#1c1d1f', .8), .1, .05); } return g; };
    const g = group(), a = one(), b = one(); a.rotation.set(pi / 2 - Math.atan((1.9 - d / 2) / l), 0, 0); a.position.set(3.9, d / 2, .4); a.updateMatrixWorld(true); a.position.y -= new T.Box3().setFromObject(a).min.y; b.rotation.x = pi; b.position.set(9, l + 1.52, 2); g.add(a, b); return { g, view: [.5, .85] };
  }
  function post(h) {
    const g = group(), s = new T.Shape(); for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](2 * Math.cos(i * pi / 3), 2 * Math.sin(i * pi / 3)); s.closePath(); holeAt(s, 0, 0, .95); const brass = std('#cda44a', .3, 1); mesh(g, plate(s, h - .4, { bevelEnabled: true, bevelSize: .15, bevelThickness: .2, bevelOffset: -.15, bevelSegments: 2, curveSegments: 24 }), brass, 0, .2, 0);
    const t = [[.97, 0]]; for (let y = 0; y < Math.min(h / 2, 4); y += .4) t.push([.96, h - y - .2], [.82, h - y - .4]); lathe(g, t.slice(1), std('#8a6c2c', .5, .9, { side: T.DoubleSide }), 0, 0, 0, 28); cyl(g, 0, h - 4.2, 0, .9, .1, std('#17130a', .9)); const o = g.clone(); o.rotation.z = -pi / 2; o.position.set(4.5, Math.sqrt(3), 4.5); const all = group(); all.add(g, o); return { g: all, view: [.5, .95] };
  }
  const cap = c => { // Hollow below, with a socket for the stem of the button
    const g = group(), m = phy(c, .5, { clearcoat: .25, clearcoatRoughness: .3, envMapIntensity: .8, side: T.DoubleSide }); lathe(g, [[5.3, .1], [6.3, 0], [6.45, .15], [6.45, 1.1], [6.3, 1.3], [5.85, 1.45], [5.75, 7], [5.6, 7.6], [5.1, 7.95], [0, 8.05]], m, 0, 0, 0, 72); lathe(g, [[5.3, .1], [5, 6.9], [0, 6.9]], m, 0, 0, 0, 60); lathe(g, [[1.75, 6.9], [1.75, 1.2], [2.7, 1.2], [2.7, 6.9]], m, 0, 0, 0, 40); return { g, view: [-.4, .95] };
  };
  const magnet = (d, h) => { const g = group(), r = d / 2, b = Math.min(.18, h / 4); lathe(g, [[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]], std('#d8dadd', .16, 1), 0, 0, 0, 80); return { g, view: [-.4, .95] }; };

  // w × h × t: the number on a battery often says its size. 402030 is 4.0 mm thick, 20 mm wide and 30 mm long.
  function lipo(name, w, h, t, low) {
    const g = group(), f = std('#b9bbbd', .42, .55), amber = std('#c46a08', .3, 0, { transparent: true, opacity: .9 }); bx(g, 3.6, 0, .4, w - 3.6, t, h - .8, f, 1.4, 1.1); for (const z of [.1, h - .5]) bx(g, 3.6, .8, z, w - 3.6, t * .6, .4, f, .1, .08); bx(g, 0, .3, .2, 4.8, t - .6, h - .4, amber, .8, .5);
    print(group(g, 6, 0, h / 2 - 6), w - 8, 12, t + .015, k => { ink(k, (w - 8) / 2, 5, 3, name, '#222427', 500); ink(k, (w - 8) / 2, 9, 2.2, low, '#222427', 400); }, 30);
    [['#b81410', .30], ['#17181a', .44]].forEach(([c, q], i) => { const z = h * q; cable(g, [[1.4, t / 2, z], [-4, t / 2, z], [-10 - i * 1.6, 1.4, z + 5], [-9 - i * 1.6, .7, h + 1 + i], [4, .7, h + 6 + i * 1.7], [24, .7, h + 5 + i * 1.7]], .65, phy(c, .42)); cyl(g, 0, 0, 0, .3, 3, tin()); const e = g.children.at(-1); e.rotation.z = pi / 2; e.position.set(25.3, .7, h + 5 + i * 1.7); });
    return { g, view: [-.4, .8] };
  }
  const tact = () => { // 6 × 6 mm, and 4.3 mm to the top of the button
    const g = group(); bx(g, -3, .2, -3, 6, 2.9, 6, black(), .3, .12); bx(g, -2.8, 3, -2.8, 5.6, .35, 5.6, steel(), .3, .08); for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) cyl(g, x, 3.3, z, .4, .2, black()); cyl(g, 0, 3.2, 0, 1.75, 1.1, std('#17181a', .5), 1.7);
    for (const x of [-1, 1]) for (const z of [-2.25, 2.25]) { bx(g, x < 0 ? -3.4 : 2.7, 1.1, z - .35, .7, .3, .7, tin(), .1, .06); bx(g, x < 0 ? -3.4 : 3.1, -3.4, z - .35, .3, 4.7, .7, tin(), .1, .06); } return { g, view: [-.5, .8] };
  };
  // Jumper wires with a pin or a socket at each end, and short wires that somebody bent
  function wires(k) {
    const g = group(); if (k == 'bent') { [[0, 24, RED], [6, 15, BLACK], [12, 9, YEL]].forEach(([z, l, c]) => g.add(link({ c }, [0, 3, z], [l, 3, z]))); return { g, view: [-.4, .85] }; }
    const end = { 'pin to pin': [0, 0], 'pin to socket': [0, 1], 'socket to socket': [1, 1] }[k];
    [[0, '#2a6fd0'], [7, '#2f9a4c'], [14, '#d8322b']].forEach(([z, c]) => { const s = (x, d, open) => { const o = group(g, x, 1.3, z); o.rotation.z = d * pi / 2; bx(o, -1.24, 0, -1.24, 2.48, 14, 2.48, black(), .15, .1); if (!open) mesh(o, pinGeo(7), gold(), 0, -3, 0); }; s(-40, -1, end[0]); s(40, 1, end[1]); cable(g, [[-26, 1.3, z], [-18, 1.4, z + 1], [-6, 1.2, z - 1.6], [8, 1.2, z + 1.8], [19, 1.4, z], [26, 1.3, z]], .72, pvc(c)); }); return { g, view: [-.3, .75] };
  }
  function usb(kind) { // One plug for the board, and one flat plug, type A
    const g = group(), p = plug(kind), { back, wire } = p.userData, y = PLUGS[kind || 'B'].body[1] / 2, m = std('#1c1d1f', .55); p.position.y = y; g.add(p); cable(g, [[back + 1, y, 0], [-40, 4, 0], [-62, 2.4, 14], [-40, 2.4, 34], [-18, 3.4, 36], [-8, 4, 36]], wire, m); const a = group(g, -8, 4, 36); bx(a, 0, -4, -8, 18, 8, 16, std('#1c1d1f', .5), 1.6, .7); bx(a, 18, -2.25, -6, 18.8, 4.5, 12, steel(), .2, .15); return { g, view: [.5, .85] };
  }
  const boards = (k, c = '#f3f1ea', rails) => ({ g: bread(breadWith(BREADS[k], rails), c).g, view: k == 'full' ? [-.5, .7] : k == 'half' ? [-.4, .72] : [-.42, .75] });
  const made = { bread: boards, res: res3, led: led3, dip: dip3, ely: ely3, wires, usb, pins, sockets: socks, diode, to92, to220, screw, post, cap, magnet, lipo, tact };
  return m => made[m[0]]?.(...m.slice(1)) || null;
}
