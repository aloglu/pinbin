// Pictures of a 3D model for the agent that makes it, and what looks wrong in them. No browser and no graphics chip: a small drawing program fills each triangle.
// The model itself comes from the same code as the page. Only the light is simpler here.
// Without the package @napi-rs/canvas, Pinbin works as before, and there are only no pictures.
import { SHAPES } from '../static/js/engine/shapes.js';
import { FONTS, slants, wide } from '../static/js/engine/letters.js';
import { bentAt, laid, marksOf, moved, outer } from '../static/js/engine/own-shape.js';

const FINE = 2, LIGHT = [-.36, .86, .36], PAPER = '#eceef0', INK = '#1b1c1e', RED = '#c22a1f';
// How each picture looks at the part: to the right, up, and toward the person. In three.js, y goes up and z toward the person
const SIDE = {
  top: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], bottom: [[-1, 0, 0], [0, 0, -1], [0, -1, 0]], front: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  back: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], left: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], right: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
};
const SAY = { top: 'From above', bottom: 'From below, turned over like a page', first: 'As the person sees it first', behind: 'From behind and below', front: 'From the front', back: 'From the back', left: 'From the left', right: 'From the right' };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], RAD = Math.PI / 180;
const slanted = (turn, tilt) => { const [sa, ca, sp, cp] = [turn, tilt].flatMap(v => [Math.sin(v * RAD), Math.cos(v * RAD)]); return [[ca, 0, -sa], [-cp * sa, sp, -cp * ca], [sp * sa, cp, sp * ca]]; };

let tools; // three.js, the canvas and the models of the page. false: the canvas is not there
async function ready() {
  if (tools !== undefined) return tools;
  let c; try { c = await import('@napi-rs/canvas'); } catch { return tools = false; }
  const font = (f, name) => c.GlobalFonts.registerFromPath(new URL(`../static/fonts/print-${f}.woff2`, import.meta.url).pathname, name); font('sans-400', 'Arial');
  for (const f of FONTS) for (const w of [400, 700]) { font(`${f}-${w}`, 'Print ' + f); if (slants(f)) font(`${f}-${w}-slanted`, `Print ${f} slanted`); } // The same letters as on the page
  globalThis.document ??= { createElement: () => c.createCanvas(1, 1) }; globalThis.Path2D ??= c.Path2D;
  const T = await import('../static/vendor/three.module.min.js'), { models } = await import('../static/js/engine/models/index.js'), M3 = models(T);
  return tools = { T, canvas: c.createCanvas, clean: c.clearAllCache, make: d => { SHAPES.picture = { m3: ['data', d] }; return M3.make('picture').g; } };
}

// ---- From the model to pieces of one material. n: the number of the thing in the record. Copies share their triangles, because the server has little memory
function pieces({ T }, g, n) {
  const out = [], M = new T.Matrix4(), N = new T.Matrix3(); g.updateMatrixWorld(true);
  g.traverse(m => {
    if (!m.isMesh) return;
    const e = m.geometry, p = e.attributes.position, q = e.attributes.normal, uv = e.attributes.uv, tint = e.attributes.color, at = e.index, all = at ? at.count : p.count;
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      if (m.isInstancedMesh) { m.getMatrixAt(k, M); M.premultiply(m.matrixWorld); } else M.copy(m.matrixWorld);
      N.getNormalMatrix(M); const one = { p: p.array, q: q.array, points: p.count, at: at?.array, M: [...M.elements], N: [...N.elements], flipped: M.determinant() < 0, n };
      for (const { start, count, materialIndex: w } of Array.isArray(m.material) ? e.groups : [{ start: 0, count: all, materialIndex: 0 }]) {
        const s = [].concat(m.material)[w];
        out.push({ ...one, start, end: Math.min(start + count, all), uv: s.map && uv?.array, tint: s.vertexColors && tint?.array, map: s.map?.image, own: s.isMeshBasicMaterial, c: [s.color.r, s.color.g, s.color.b], metal: s.metalness || 0, see: s.transparent && !s.map ? s.opacity : 1, both: s.side == T.DoubleSide });
      }
    }
  });
  return out;
}

// Each thing alone, also one inside a group: { i: the thing, item: the same with its groups around it, say: how a message names it }
export const alone = (items, say = 'items', wrap = i => i) => items.flatMap((i, n) => i.is == 'group' ? alone(i.items, `${say} ${n}: items`, x => wrap({ ...i, items: [x] })) : [{ i, item: wrap(i), say: `${say} ${n} (${i.is}${i.as ? ', ' + i.as : ''})` }]);

// ---- One picture: each point gets the nearest surface
const FULL = 65535, WHITE = 55000, SHINE = Float32Array.from({ length: 4096 }, (_, k) => { const v = k / 4095; return 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055); }), LINEAR = Float32Array.from({ length: 256 }, (_, k) => (k / 255) ** 2.2), shine = v => SHINE[v >> 4], light = v => Math.min(1, v) * FULL; // From light to the number in the picture
function smaller(map, ratio) { // The print in about the size of the picture, or thin lines break. Each point is the middle of k × k points
  const k = Math.max(1, Math.floor(ratio)), { w: W, h: H, d: all } = map; if (k == 1) return map; if (map.last?.k == k) return map.last;
  const w = Math.max(1, Math.floor(W / k)), h = Math.max(1, Math.floor(H / k));
  const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, see = 0; for (let j = y * k; j < y * k + k && j < H; j++) for (let i = x * k; i < x * k + k && i < W; i++) { const o = (j * W + i) * 4, s = all[o + 3]; r += all[o] * s; g += all[o + 1] * s; b += all[o + 2] * s; see += s; }
    if (see) { const o = (y * w + x) * 4; d[o] = r / see; d[o + 1] = g / see; d[o + 2] = b / see; d[o + 3] = see / k ** 2; }
  }
  return map.last = { k, w, h, d };
}
const kept = {}, room = (name, Kind, size, empty) => { if (!(kept[name]?.length >= size)) kept[name] = new Kind(size); return empty === undefined ? kept[name] : kept[name].fill(empty, 0, size); }; // Each picture uses the same memory again
function paint(t, meshes, [r, u, f], W, H, scale, mid) {
  const size = W * H, near = room('near', Float32Array, size, -1e9), rgb = room('rgb', Uint16Array, size * 3), who = room('who', Int16Array, size, -1), inside = room('inside', Float32Array, size, -1e9), whose = room('whose', Int16Array, size, -1), glass = [];
  const cx = W / 2 - scale * dot(mid, r), cy = H / 2 + scale * dot(mid, u);
  const pass = (m, late) => {
    const { p, q, M, N, points } = m, [X, Y, Z, L] = ['X', 'Y', 'Z', 'L'].map(k => room(k, Float32Array, points));
    for (let i = 0; i < points; i++) {
      const a = i * 3, x = M[0] * p[a] + M[4] * p[a + 1] + M[8] * p[a + 2] + M[12], y = M[1] * p[a] + M[5] * p[a + 1] + M[9] * p[a + 2] + M[13], z = M[2] * p[a] + M[6] * p[a + 1] + M[10] * p[a + 2] + M[14];
      X[i] = cx + scale * (x * r[0] + y * r[1] + z * r[2]); Y[i] = cy - scale * (x * u[0] + y * u[1] + z * u[2]); Z[i] = x * f[0] + y * f[1] + z * f[2];
      const nx = N[0] * q[a] + N[3] * q[a + 1] + N[6] * q[a + 2], ny = N[1] * q[a] + N[4] * q[a + 1] + N[7] * q[a + 2], nz = N[2] * q[a] + N[5] * q[a + 1] + N[8] * q[a + 2], long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      const l = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / long, face = (nx * f[0] + ny * f[1] + nz * f[2]) / long, side = m.both && face < 0 ? -1 : 1;
      L[i] = m.own ? 1 : .34 + .5 * Math.max(0, l * side) + .3 * Math.max(0, face * side) + m.metal * .25 * Math.max(0, l * side) ** 6;
    }
    const tex = m.map && smaller(m.map, m.map.w / Math.max(1, scale * width3(m)));
    for (let k = m.start; k + 2 < m.end; k += 3) {
      const a = m.at ? m.at[k] : k, b = m.at ? m.at[k + 1] : k + 1, c = m.at ? m.at[k + 2] : k + 2, area = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]); if (Math.abs(area) < 1e-9) continue;
      const seen = m.both || area < 0 != m.flipped; if (late && !seen) continue;
      const ya = Y[a], yb = Y[b], yc = Y[c], y1 = Math.max(0, Math.ceil((ya < yb ? ya < yc ? ya : yc : yb < yc ? yb : yc) - .5)), y2 = Math.min(H - 1, Math.floor((ya > yb ? ya > yc ? ya : yc : yb > yc ? yb : yc) - .5)); if (y1 > y2) continue; // Most triangles of a thin wire lie between two lines of points
      const db = (Y[c] - Y[a]) / area, dc = (Y[a] - Y[b]) / area, da = -db - dc;
      for (let y = y1; y <= y2; y++) {
        // In this line, each corner has a share that grows by the same step from point to point. All three must be above 0
        const py = y + .5 - Y[a], b0 = ((.5 - X[a]) * (Y[c] - Y[a]) - py * (X[c] - X[a])) / area, c0 = ((X[b] - X[a]) * py - (Y[b] - Y[a]) * (.5 - X[a])) / area, a0 = 1 - b0 - c0; let from = 0, to = W - 1;
        if (da > 1e-12) from = Math.max(from, Math.ceil((-1e-6 - a0) / da)); else if (da < -1e-12) to = Math.min(to, Math.floor((-1e-6 - a0) / da)); else if (a0 < -1e-6) to = -1;
        if (db > 1e-12) from = Math.max(from, Math.ceil((-1e-6 - b0) / db)); else if (db < -1e-12) to = Math.min(to, Math.floor((-1e-6 - b0) / db)); else if (b0 < -1e-6) to = -1;
        if (dc > 1e-12) from = Math.max(from, Math.ceil((-1e-6 - c0) / dc)); else if (dc < -1e-12) to = Math.min(to, Math.floor((-1e-6 - c0) / dc)); else if (c0 < -1e-6) to = -1;
      for (let x = from; x <= to; x++) {
        const wb = b0 + db * x, wc = c0 + dc * x, wa = 1 - wb - wc, o = y * W + x, z = wa * Z[a] + wb * Z[b] + wc * Z[c];
        if (!seen) { if (z > inside[o]) { inside[o] = z; whose[o] = m.n; } continue; }
        if (late ? z < near[o] - .03 : z <= near[o]) continue;
        const l = wa * L[a] + wb * L[b] + wc * L[c]; let cr = m.c[0], cg = m.c[1], cb = m.c[2], see = m.see;
        if (m.tint) { cr *= wa * m.tint[a * 3] + wb * m.tint[b * 3] + wc * m.tint[c * 3]; cg *= wa * m.tint[a * 3 + 1] + wb * m.tint[b * 3 + 1] + wc * m.tint[c * 3 + 1]; cb *= wa * m.tint[a * 3 + 2] + wb * m.tint[b * 3 + 2] + wc * m.tint[c * 3 + 2]; }
        if (tex) {
          const tu = wa * m.uv[a * 2] + wb * m.uv[b * 2] + wc * m.uv[c * 2], tv = 1 - (wa * m.uv[a * 2 + 1] + wb * m.uv[b * 2 + 1] + wc * m.uv[c * 2 + 1]), q = (Math.min(tex.h - 1, Math.max(0, Math.floor(tv * tex.h))) * tex.w + Math.min(tex.w - 1, Math.max(0, Math.floor(tu * tex.w)))) * 4;
          see = tex.d[q + 3] / 255; if (!see) continue; cr = LINEAR[tex.d[q]]; cg = LINEAR[tex.d[q + 1]]; cb = LINEAR[tex.d[q + 2]];
        }
        const e = o * 3; cr = light(cr * l); cg = light(cg * l); cb = light(cb * l); if (late) { if (near[o] < -1e8) rgb[e] = rgb[e + 1] = rgb[e + 2] = WHITE; rgb[e] += (cr - rgb[e]) * see; rgb[e + 1] += (cg - rgb[e + 1]) * see; rgb[e + 2] += (cb - rgb[e + 2]) * see; if (near[o] < -1e8) { near[o] = z; who[o] = -2; } } else { rgb[e] = cr; rgb[e + 1] = cg; rgb[e + 2] = cb; near[o] = z; who[o] = m.n; }
      } }
    }
  };
  for (const m of meshes) m.map || m.see < 1 ? glass.push(m) : pass(m);
  const solid = near.slice(0, size);
  // The surfaces that the person sees from their inner side. The page draws nothing there
  const all = new Map(), n = new Map(), open = []; for (let o = 0; o < size; o++) { if (who[o] >= 0) all.set(who[o], (all.get(who[o]) || 0) + 1); if (whose[o] >= 0 && inside[o] > solid[o] + .06) n.set(whose[o], (n.get(whose[o]) || 0) + 1); }
  for (const [i, count] of n) if (count / scale ** 2 > .12 && count > .02 * (all.get(i) || 0)) open.push(i);
  for (const m of glass) pass(m, true);
  const w = W / FINE, h = H / FINE, c = t.canvas(w, h), k = c.getContext('2d'), img = k.createImageData(w, h); // Each point of the picture is the middle of FINE × FINE points
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let seen = 0, red = 0, green = 0, blue = 0; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const o = (y * FINE + j) * W + x * FINE + i, e = o * 3; if (near[o] > -1e8) { seen++; red += shine(rgb[e]); green += shine(rgb[e + 1]); blue += shine(rgb[e + 2]); } }
    if (seen) { const o = (y * w + x) * 4; img.data[o] = red / seen; img.data[o + 1] = green / seen; img.data[o + 2] = blue / seen; img.data[o + 3] = 255 * seen / FINE ** 2; }
  }
  k.putImageData(img, 0, 0); return { c, W, H, solid: f.includes(1) || f.includes(-1) ? solid : null, open, scale, at: p => [cx + scale * dot(p, r), cy - scale * dot(p, u), dot(p, f)], f };
}
const width3 = m => m.wide ??= (() => { // How wide the whole print is, in mm. One of its triangles says it, because the ends of a label can meet behind a can
  const { p, uv, M } = m, l = [0, 1, 2].map(k => m.at ? m.at[m.start + k] : m.start + k), [a, b] = [[0, 1], [1, 2], [2, 0]].map(([x, y]) => [l[x], l[y]]).sort(([a, b], [c, d]) => Math.abs(uv[c * 2] - uv[d * 2]) - Math.abs(uv[a * 2] - uv[b * 2]) || Math.abs(uv[a * 2 + 1] - uv[b * 2 + 1]) - Math.abs(uv[c * 2 + 1] - uv[d * 2 + 1]))[0];
  const v = [0, 1, 2].map(k => p[a * 3 + k] - p[b * 3 + k]); return Math.hypot(...[0, 1, 2].map(k => M[k] * v[0] + M[k + 4] * v[1] + M[k + 8] * v[2])) / Math.abs(uv[a * 2] - uv[b * 2]);
})();

// ---- What looks wrong. A word to the agent, and never a reason to refuse the model
const LOOSE = .4, few = (l, n = 6) => l.slice(0, n).join(', ') + (l.length > n ? ` and ${l.length - n} more` : '');
const quoted = (l, n) => few([...new Set(l)].map(t => `“${t}”`), n);
const CLOSE = { faces: 'A face is missing, or it names its corners the wrong way around. Seen from outside, the corners go around against the clock.', round: 'An end is open. Let line start and end at radius 0. If it is open in the middle, let line end where it starts.', rod: 'It is open. Leave open out, or use hole.', '': 'Look at them there, and close them.' };
function hollow(things, views) {
  const out = new Map(); for (const [name, v] of Object.entries(views)) for (const i of v.open) if (!['print', 'sheet', 'pad'].includes(things[i].i.is)) out.set(i, [...out.get(i) || [], name]);
  const by = new Map(); for (const [i, l] of [...out].sort((a, b) => a[0] - b[0])) { const k = Object.hasOwn(CLOSE, things[i].i.is) ? things[i].i.is : ''; by.set(k, [...by.get(k) || [], `${things[i].say} in ${quoted(l.map(v => SAY[v]), 2)}`]); }
  return [...by].map(([k, l]) => `The person looks into or through these things: ${few(l)}. ${CLOSE[k]}`);
}
const naturalOf = ([t, , , h, , , , weight, slanted, font]) => h * wide(String(t), FONTS.includes(font) ? font : 'sans', weight || 400, slanted); // As wide as the font makes these words
function pressed(things) { // Words whose width is a guess: far from the width that the font gives them
  return things.flatMap(({ i, say }) => i.is != 'print' ? [] : i.marks.filter(m => m[0] == 'words' && m[5]).map(m => [m, m[5] / naturalOf(m.slice(1))]).filter(([, k]) => k < .6 || k > 1.7).map(([m, k]) => `${say}: the words ${quoted([m[1]])} are ${k < 1 ? 'pressed' : 'pulled'} to ${Math.round(k * 100)}% of their usual width. Look at the photo again: the height, the width or the font is not right. The width null keeps the usual one.`)).slice(0, 4);
}
const spotsOf = ([kind, ...a]) => { // Some points of a mark, and its words
  if (kind == 'text' || kind == 'words') { const [t, x, y, h, w] = a, wide = kind == 'words' ? w ?? naturalOf(a) : String(t).length * h * .75, turn = (kind == 'words' ? a[6] : w) * RAD || 0, from = kind == 'words' ? 0 : -wide / 2; return [[.1, .3, .5, .7, .9].map(k => { const u = from + k * wide, v = -h * .4; return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]; }), String(t)]; }
  if (kind == 'around') return [marksOf([[kind, ...a]], String).map(({ x, y, l, r, s }) => [x + l / 2 * Math.cos(r * RAD) + s * .35 * Math.sin(r * RAD), y + l / 2 * Math.sin(r * RAD) - s * .35 * Math.cos(r * RAD)]), String(a[0])]; // The middle of each letter
  if (kind == 'line' || kind == 'area') return [a[0]]; if (kind == 'dot') return [[[a[0], a[1]]]]; if (kind == 'frame') return [[[a[0], a[1]], [a[0] + a[2], a[1]], [a[0] + a[2], a[1] + a[3]], [a[0], a[1] + a[3]]]]; return [[]]; // The points of a path are not known here
};
const under = (v, p, reach = 0) => { // The highest surface near this point, seen from the side of this picture. Nothing: null
  const [x, y] = v.at(p), n = Math.round(reach * v.scale); let top = -1e9; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = Math.floor(x) + i, w = Math.floor(y) + j; if (u >= 0 && w >= 0 && u < v.W && w < v.H) top = Math.max(top, v.solid[w * v.W + u]); } return top < -1e8 ? null : top;
};
function labels(d, things, views) { // Print that lies on nothing, and words that something covers
  const out = [], sides = Object.values(views).filter(v => v.solid), curved = things.some(({ i }) => ['round', 'rod'].includes(i.is));
  for (const { i, item, say } of things) {
    if (i.is != 'print') continue;
    const air = [], hidden = [], much = i.bent ? .4 : .51; let more = 0; // On something round, only a part of a wrong print is in the air
    for (const { at, back } of laid(d, [item])) for (const o of at) {
      const world = p => { const [x, y, z] = moved(o, p); return back ? [d.size[0] - x, -(d.thick || 0) - z, y] : [x, z, y]; };
      const high = ([x, y]) => { // How far this point is above the surface below it. null: no picture looks at it from the front
        const [p, n] = i.bent ? bentAt(i, x, y) : [[x, y, 0], [0, 0, 1]], q = world(p), up = world(p.map((v, k) => v + n[k])).map((v, k) => v - q[k]), v = sides.find(v => dot(v.f, up) > (i.bent ? .94 : .999)); if (!v) return null;
        const s = under(v, q), g = s === null ? 9 : dot(q, v.f) - s; return g < -3 && !v.f[1] ? null : g; // Another thing stands far in front of this side: the person can turn the part
      };
      const drawn = ([x, y]) => x >= 0 && y >= 0 && x <= i.size[0] && y <= i.size[1] && !(i.holes || []).some(([u, v, r]) => Math.hypot(x - u, y - v) < r); // The print ends at its edge and at its holes
      for (const m of i.marks) { const [l, words] = spotsOf(m), gap = l.filter(drawn).map(high).filter(g => g !== null); if (!gap.length) continue; if (gap.filter(g => g > LOOSE).length >= gap.length * much) words ? air.push(words) : more++; else if (words && gap.filter(g => g < (i.bent ? -.15 : -.05)).length >= gap.length * much) hidden.push(words); }
    }
    if (air.length || more) out.push(`${say}: ${[air.length && `the words ${quoted(air)}`, more && `${more} other mark${more > 1 ? 's' : ''}`].filter(Boolean).join(' and ')} ${air.length || more > 1 ? 'lie' : 'lies'} on nothing: no surface is within ${LOOSE} mm below them.${curved && air.length ? ' For a label around something round, use bent and along.' : ''}`);
    if (hidden.length) out.push(`${say}: something covers the words ${quoted(hidden)}.`);
  }
  return out;
}
function loosePins(d, views) {
  const out = []; for (const p of d.pins || []) { const [x, y, z] = p.at, back = d.thick && z <= -d.thick, v = views[back ? 'bottom' : 'top'], s = under(v, [x, z, y], 1), high = s === null ? null : back ? -s : s; if (s === null) out.push(`the pin ${p.name} is beside the part. Nothing is within 1 mm of its place.`); else if (back ? high - z > 1.5 : z - high > 1.5) out.push(`the pin ${p.name} is in the air: its z is ${z}, and the surface there is at ${+high.toFixed(1)}.`); }
  return out.length > 8 ? [...out.slice(0, 8), `and ${out.length - 8} more pins.`] : out;
}

// ---- The sheet with all pictures
const GAP = 14, WIDE = 1500, HEAD = 26;
export async function picture(d) { // null: no pictures on this computer
  const t = await ready(); if (!t) return null;
  const things = alone(d.items), meshes = things.flatMap(({ item }, n) => pieces(t, t.make({ ...d, items: [item], pins: [] }), n)), [x1, y1, z1, x2, y2, z2] = outer(d), mid = [(x1 + x2) / 2, (z1 + z2) / 2, (y1 + y2) / 2], [turn, tilt] = d.view || [-23, 40];
  const corners = [x1, x2].flatMap(x => [z1, z2].flatMap(y => [y1, y2].map(z => [x, y, z]))), space = ([r, u]) => [r, u].map(e => { const l = corners.map(p => dot(p, e)); return Math.max(...l) - Math.min(...l); });
  const cell = (name, eye, wide, high) => { const [w, h] = space(eye), pad = 12, scale = Math.min((wide - 2 * pad) / w, (high - 2 * pad) / h, 40), H = Math.min(high, Math.ceil(h * scale + 2 * pad)); return { say: SAY[name] + (d.unseen?.includes(name) ? '. No photo shows it' : ''), name, eye, wide, H, scale }; };
  const half = (WIDE - 3 * GAP) / 2, quarter = (WIDE - 5 * GAP) / 4, pins = d.pins || [], onBack = p => d.thick && p.at[2] <= -d.thick;
  const rows = [[cell('top', SIDE.top, half, 700), cell('bottom', SIDE.bottom, half, 700)], [cell('first', slanted(turn, tilt), half, 560), cell('behind', slanted(180 + turn, 125), half, 560)], ['front', 'back', 'left', 'right'].map(k => cell(k, SIDE[k], quarter, 360))];
  const [above, below] = rows[0], marked = [[above, pins.filter(p => !onBack(p)), 'The pins and their names'], [below, pins.filter(onBack), 'The pins on the back']].filter(([, l]) => l.length).map(([c, l, say]) => ({ ...c, say, pins: l })); if (marked.length) rows.splice(1, 0, marked);
  const read = new Map(), most = FINE * Math.max(...rows.flat().map(c => c.scale)); // Read each print once and keep it small: the canvas does not give its memory back at once
  for (const m of meshes) if (m.map) { const { width: w, height: h } = m.map; if (!read.has(m.map)) read.set(m.map, smaller({ w, h, d: m.map.getContext('2d').getImageData(0, 0, w, h).data }, w / Math.max(1, most * width3(m)))); m.map = read.get(m.map); }
  t.clean();
  const views = {}; for (const c of rows.flat()) { if (!c.pins) views[c.name] = paint(t, meshes, c.eye, Math.round(c.wide) * FINE, c.H * FINE, c.scale * FINE, mid); }
  const sheet = rows => {
    const high = rows.map(l => HEAD + Math.max(...l.map(c => c.H)) + GAP), page = t.canvas(WIDE, high.reduce((a, b) => a + b, GAP)), k = page.getContext('2d'); k.fillStyle = PAPER; k.fillRect(0, 0, page.width, page.height); k.imageSmoothingQuality = 'high'; let y = GAP;
    rows.forEach((l, n) => { let x = GAP; for (const c of l) { k.fillStyle = INK; k.font = '600 16px Arial'; k.textAlign = 'left'; k.fillText(c.say, x, y + 16); k.save(); k.translate(x, y + HEAD); c.pins ? named(k, c) : k.drawImage(views[c.name].c, 0, 0, c.wide, c.H); k.restore(); x += c.wide + GAP; } y += high[n]; });
    return page.toBuffer('image/png').toString('base64');
  };
  const named = (k, { pins, name, wide, H }) => { // The same picture, smaller and pale, with a red ring and the name at each pin
    const v = views[name], s = Math.min((wide - 120) / wide, (H - 120) / H), left = (1 - s) * wide / 2, top = (1 - s) * H / 2, R = Math.max(3, v.scale / FINE * s * .5); k.globalAlpha = .45; k.drawImage(v.c, left, top, wide * s, H * s); k.globalAlpha = 1; k.font = '600 13px Arial'; k.strokeStyle = k.fillStyle = RED; k.lineWidth = 2;
    for (const p of pins) {
      const [x, y] = v.at([p.at[0], p.at[2], p.at[1]]), side = name == 'bottom' ? { l: 'r', r: 'l' }[p.side] || p.side : p.side, before = side == 'l' || side == 'b'; k.save(); k.translate(left + x / FINE * s, top + y / FINE * s); k.beginPath(); k.arc(0, 0, R, 0, 7); k.stroke();
      if (side == 't' || side == 'b') k.rotate(-Math.PI / 2); k.textAlign = before ? 'right' : 'left'; k.fillText(p.name, before ? -R - 4 : R + 4, 4.5); k.restore();
    }
  };
  return { png: [sheet(rows.slice(0, -2)), sheet(rows.slice(-2))], hints: [...loosePins(d, views), ...labels(d, things, views), ...pressed(things), ...hollow(things, views)] };
}
