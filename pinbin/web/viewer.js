// The picture of a part: a 3D model, a flat drawing of each side, or a photo. All of them keep the chosen pin.
// The moves of the picture are here too, for parts and for projects. The picture of a project itself is in scene.js.
const FLAT = { mt: '#c9ccce', mh: '#c9ccce', can: '#cfd2d4', mesh: '#3c4043', dome: '#f4f5f4', blk: '#2b2e31' };
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(FLAT).map(([k, c]) => `<linearGradient id="${k}"><stop stop-color="${c}"/></linearGradient>`).join('')}<linearGradient id="gloss"><stop stop-opacity="0"/></linearGradient><pattern id="grille" width=".9" height=".9" patternUnits="userSpaceOnUse"><circle cx=".45" cy=".45" r=".2" fill="#17191b"/></pattern></defs></svg>`);

const view = $('#view'), SIDES = ['top', 'bottom', 'front', 'back', 'left', 'right'];
const VIEW = { mode: '3d', face: 'top', turned: false, x: 0, y: 0, k: 1, moved: false }; // x, y and k: where the flat picture is, and how big
let MODELS = 'coming'; // The 3D models come after the page. here, or none: this browser cannot show them
let shown = null, HOT = []; // The part in the picture, and the labels on it that a tap can hit

const isFlat = () => VIEW.mode == 'flat', is3 = () => view.classList.contains('d3');
const pinsOf = p => PINS[p.look] || p.pins || [];
const modesOf = p => [p.look && '3d', p.look && 'flat', p.photo && 'photo'].filter(Boolean);
const modeOf = p => { const l = modesOf(p); return l.includes(VIEW.mode) ? VIEW.mode : l[0] || ''; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const room = () => ROOM; // What the details cover at the right edge of the picture

// A model that is not made yet takes a moment. The words come first, and the picture follows.
let drawnFlat = null, due = null, next = 0;
function empty() { // The person chose 3D, so a flat drawing must not come first and then go away again
  view.classList.remove('d3'); view.classList.add('soon'); M3?.rest(); // The model before this one draws no more
  $('#flat').innerHTML = $('#over').innerHTML = ''; drawnFlat = null;
}
function soon(it, key, show) { // true: not now
  if (M3.has(key) || due == key) { due = null; return false; }
  empty();
  if (!isFlat()) $$('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode == '3d')); // The buttons look as they will in a moment
  $('#reset').setAttribute('aria-disabled', !ST.sel);
  cancelAnimationFrame(next); // Two frames later, the browser has shown the words
  next = requestAnimationFrame(() => { next = requestAnimationFrame(() => setTimeout(() => { if (shown == it && M3 && !M3.has(key)) { due = key; show(); } })); });
  return true;
}

function showHoles(on) { // The metal in a breadboard shows best from straight above. Afterwards, the picture is again as it was.
  if (on && !VIEW.back) Object.assign(VIEW, { back: VIEW.mode, mode: 'flat', face: 'top', x: 0, y: 0, k: 1, moved: false });
  else if (!on && VIEW.back) Object.assign(VIEW, { mode: VIEW.mode == 'flat' ? VIEW.back : VIEW.mode, back: '' });
}
const stripNow = () => ST.sel?.[0] == 'strip' && boardOf(shown) ? ST.sel[1] : -1;

function showPart(p, fresh) {
  shown = p;
  if (fresh) Object.assign(VIEW, { x: 0, y: 0, k: 1, moved: false, turned: false, face: p.face || 'top' });
  const mode = modeOf(p), l = modesOf(p), d2 = mode == 'flat';
  $$('#mode button').forEach(b => { b.hidden = !l.includes(b.dataset.mode); b.setAttribute('aria-pressed', b.dataset.mode == mode); });
  $('#mode').hidden = l.length < 2;
  $('#tool').hidden = !mode;
  $('#blank').hidden = !!mode;
  const img = $('#photo');
  img.hidden = mode != 'photo';
  if (mode == 'photo' && img.getAttribute('src') != '/photos/' + p.photo) { img.removeAttribute('src'); img.src = '/photos/' + p.photo; } // First nothing, or the browser shows the last photo until the new one is here
  $('#flat').hidden = mode == 'photo' || !mode;
  $('#sides').hidden = !d2 || MODELS == 'none';
  if (d2) $('#sides').innerHTML = SIDES.map(s => `<button data-side="${s}" data-bold="${cap0(s)}" aria-pressed="${VIEW.face == s}">${cap0(s)}</button>`).join('');
  $('#undrawn').hidden = !(d2 && p.undrawn == VIEW.face);
  $('#turn').hidden = mode != '3d' || !p.two || !M3;
  view.classList.toggle('ph', mode == 'photo'); view.classList.toggle('fr', p == FINDER);

  if (MODELS == 'coming' && (mode == '3d' || d2 && VIEW.face != 'top')) return empty();
  const W = view.clientWidth, H = view.clientHeight;
  let d3 = false;
  if (W && H && M3 && (mode == '3d' || d2 && VIEW.face != 'top')) {
    if (soon(p, p.look, () => showPart(p, fresh || !VIEW.moved))) return;
    const n = PINS[p.look]?.length || 0, thin = small(), pad = !$('#undrawn').hidden ? [14, 44, thin ? 74 : 90, 14] : n > 8 ? [thin ? 50 : 70, 14, thin ? 110 : 120, 18] : p.look == 'lcd' ? [thin ? 66 : 90, 20, thin ? 66 : 90, 20] : PINS[p.look]?.some(q => q.side == 't') ? [30, 60, 74, 60] : n && PINS[p.look][0].side == 'r' ? [16, 14, 136, 34] : n && PINS[p.look][0].side == 'l' ? [84, 14, PINS[p.look].some(q => q.side == 'r') ? 120 : 74, 34] : n ? [16, 14, 74, 72] : [40, 30, 90, 34];
    if (d2 && VIEW.face == 'bottom') [pad[0], pad[2]] = [Math.max(16, pad[2] - 58), Math.max(74, pad[0] + 58)]; // Seen from below, left and right change places. The buttons stay at the right
    const more = air(W - room(), H, n); pad[2] = Math.max(8, pad[2] - 58) + room(); if (thin) { pad[1] = Math.min(pad[1], 8); pad[3] = Math.min(pad[3], n > 8 ? 8 : 60); } more.forEach((m, i) => pad[i] += m); if (roles() && n > 8) { pad[0] += 60; pad[2] += 60; }
    d3 = M3.show(view, p.look, { side: d2 ? VIEW.face : null, over: labels, pad, data: p.data });
    if (!d3) M3 = null;
  }
  view.classList.toggle('d3', d3);
  const what = { '3d': d3 ? '3D model. Arrow keys turn it.' : 'Drawing.', flat: `Flat drawing, ${VIEW.face}.`, photo: 'Photo.', '': 'No picture yet.' }[mode];
  view.setAttribute('aria-label', `${p.name}. ${what}${mode ? ' Plus and minus change the size.' : ''}`);
  if (!W || !H || !mode) { $('#over').innerHTML = ''; return; }
  if (!d3) { if (mode != 'photo') figure(p); settleFlat(); }
}

const legsUnder = look => { const l = PINS[look] || []; return l[0]?.side == 'b' && ART[look][1] - Math.max(...l.map(q => q.y)) > 1.5; }; // The legs are below the part, so their names stand below the whole picture
// ---- The flat drawing with its pin names. When space is short, only the chosen pin has a name.
function figure(p) {
  drawnFlat = p;
  const all0 = view.clientWidth, cover = room(), W = all0 - cover, H = view.clientHeight, [w, h] = ART[p.look], pins = PINS[p.look] || [], below = pins[0]?.side == 'b', above = pins.some(q => q.side == 't');
  const beside = pins.length > 0 && !below && (pins[0].side == 'l' || pins.length > 8), chosen = pinNow();
  const mx = beside ? 104 : pins[0]?.side == 'r' ? 84 : 60, mb = below ? 62 : 24, mt = above ? 62 : below ? 18 : 24, s = Math.min((W - 2 * mx) / w, (H - mt - mb) / h, p == FINDER ? 64 : Math.max(15, 180 / Math.max(w, h))); // A very small part still fills 180 pixels
  const x0 = (W - w * s) / 2, y0 = mt + Math.max(0, (H - mt - mb - h * s) / 2), pitch = 2.54 * s, all = !beside || pins.length <= 8 || pitch >= 16;
  const gap = above ? clamp(pitch * 2, 46, 64) : clamp(pitch * 2, 58, 96), mid = pins.reduce((a, q) => a + q.x, 0) / (pins.length || 1), own = p == FINDER && stripeNames(pins.map(q => x0 + q.x * s)), rowOf = q => pins.filter(p => p.side == q.side).sort((a, b) => a.x - b.x), by = y0 + (above || legsUnder(p.look) ? h : Math.max(0, ...pins.map(q => q.y))) * s + 26;
  const one = (q, i) => {
    if (q.under) return [false, '']; // On the other side
    const x = x0 + q.x * s, y = y0 + q.y * s, on = i == chosen, tw = q.name.length * 8.4 + 14;
    let line, box, text, touch;
    if (below) {
      const row = rowOf(q), slot = row.map(p => Math.max(gap, p.name.length * 8.4 + 20)), sum = l => l.reduce((a, b) => a + b, 0), j = row.indexOf(q), cx = own ? own[i] : clamp(x0 + mid * s - sum(slot) / 2, 4, Math.max(4, W - 4 - sum(slot))) + sum(slot.slice(0, j)) + slot[j] / 2, bw = Math.max(gap - 8, tw), up = q.side == 't', ty = up ? y0 - 56 : by;
      line = up ? `M${x} ${y}V${ty + 44}L${cx} ${ty + 32}V${ty + 30}` : `M${x} ${y}V${by - 14}L${cx} ${by - 2}V${by}`; box = [cx - bw / 2, ty, bw, 30]; text = [cx, ty + 20, 'middle']; touch = up ? [cx - gap / 2, ty - 6, gap, y + 8 - ty] : [cx - gap / 2, y - 8, gap, by + 40 - y];
    } else {
      const left = q.side == 'l', e = left ? x0 - 14 : x0 + w * s + 14, few = pins.length <= 8 && pins.filter(p => p.side == q.side).sort((a, b) => a.y - b.y), near = few && few.length > 1 && Math.min(...few.slice(1).map((p, j) => p.y - few[j].y)) * s < 30;
      if (near) { // Close together: the names spread out, and their lines bend
        const t = y0 + few.reduce((a, p) => a + p.y, 0) / few.length * s + (few.indexOf(q) - (few.length - 1) / 2) * 34, k = left ? Math.max(tw + 2, e - 22) : Math.min(W - 2 - tw, e + 22);
        const k1 = left ? Math.max(k, LEFT0 + tw) : k; line = `M${x} ${y}H${e}L${k1} ${t}`; box = [left ? k1 - tw : k1, t - 14, tw, 28]; text = [k1 + (left ? -7 : 7), t + 5, left ? 'end' : 'start']; touch = [left ? 0 : W / 2, t - 17, W / 2, 34];
      } else {
      line = `M${x} ${y}H${e}`; box = all ? [left ? e - tw : e, y - Math.min(13, pitch / 2 - 1), tw, Math.min(26, pitch - 2)] : [left ? e - tw : e, y - 13, tw, 26];
      text = [left ? e - 7 : e + 7, y + 5, left ? 'end' : 'start']; touch = [left ? 0 : W / 2, y - pitch / 2, W / 2, pitch]; }
    }
    const rect = (c, r) => `<rect class="${c}" x="${n2(r[0])}" y="${n2(r[1])}" width="${n2(r[2])}" height="${n2(r[3])}"/>`;
    return [on, `<g class="pin ${on ? 'on' : ''}" data-k="pin" data-i="${i}">${all || on ? `<path d="${line}"/>${rect('bx', box)}<text x="${n2(text[0])}" y="${n2(text[1])}" text-anchor="${text[2]}">${esc(q.name)}</text>` : ''}${on || below ? `<circle cx="${n2(x)}" cy="${n2(y)}" r="${clamp(s * .7, 4, 7)}"/>` : ''}${rect('hz', touch)}</g>`];
  };
  $('#flat').innerHTML = `<svg class="art" viewBox="0 0 ${all0} ${H}" role="img" aria-label="${esc(p.name)}, seen from above"><g transform="translate(${x0} ${y0}) scale(${s})">${draw(p.look)}${stripNow() < 0 ? '' : stripsFlat(boardOf(p), stripNow())}</g>${pins.map(one).sort((a, b) => a[0] - b[0]).map(q => q[1]).join('')}</svg>`;
}

// ---- Names on the 3D model. px turns a 3D point into pixels.
const chipW = t => t.length * 8.4 + 14;
const LEFT0 = 4; // Where a name can start at the left
const roles = () => view.clientWidth - room() > 900; // On a large picture, each pin also says what it does
const roleBy = (p, left, box) => roles() && p.role ? `<text class="ro" x="${n2(left ? box[0] - 8 : box[0] + box[2] + 8)}" y="${n2(box[1] + box[3] / 2 + 5)}" text-anchor="${left ? 'end' : 'start'}">${esc(p.role)}</text>` : '';
function named(i, name, on, from, to, box, anchor) {
  HOT.push({ i, x: box[0], y: box[1] - 2, w: box[2], h: box[3] + 4 });
  return `<g class="pin ${on ? 'on' : ''}"><path d="M${n2(from[0])} ${n2(from[1])}L${n2(to[0])} ${n2(to[1])}"/><circle cx="${n2(from[0])}" cy="${n2(from[1])}" r="4.5"/><rect class="bx" x="${n2(box[0])}" y="${n2(box[1])}" width="${n2(box[2])}" height="${n2(box[3])}"/><text x="${n2(anchor ?? box[0] + box[2] / 2)}" y="${n2(box[1] + box[3] / 2 + 5)}" text-anchor="middle">${esc(name)}</text></g>`;
}

function rowBelow(q, names, chosen, end = 0) { // One name under each pin, or under the whole model
  const W = view.clientWidth, H = view.clientHeight, n = q.length, g = Math.min(62, (W - 6 - room()) / n), y = Math.min(H - 36, Math.max(end + 14, ...q.map(p => p[1] + 30)));
  const wide = names.map(t => Math.max(Math.min(54, g - 6), chipW(t)) + 6), order = q.map((p, i) => i).sort((a, b) => q[a][0] - q[b][0]), all = wide.reduce((a, b) => a + b, 0);
  let x = clamp(q.reduce((a, p) => a + p[0], 0) / n - all / 2, 4, Math.max(4, W - room() - all));
  return order.map(i => { const w = wide[i] - 6, s = named(i, names[i], i == chosen, q[i], [x + w / 2, y], [x, y, w, 30]); x += wide[i]; return s; }).join('');
}

const around = px => { const { min: a, max: b } = M3.cur.box, l = [a.x, b.x].flatMap(x => [a.y, b.y].flatMap(y => [a.z, b.z].map(z => px(M3.V(x, y, z))))), xs = l.map(p => p[0]), ys = l.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }; // The place of the whole model on the screen
function underEach(q, names, chosen, end) { // The names of the stripes, on one line under the resistor
  const y = Math.min(view.clientHeight - 34, end + 10), at = q.map((p, i) => i).sort((a, b) => q[a][0] - q[b][0]), x = stripeNames(at.map(i => q[i][0]));
  return at.map((i, j) => named(i, names[i], i == chosen, q[i], [x[j], y + 2], [x[j] - 14, y, 28, 30])).join('');
}
function eachSide(q, names, chosen, px) { // One pin at each end: the name stands outside the model, on the side of its pin
  const W = view.clientWidth, H = view.clientHeight, [a, , b] = around(px), first = q[0][0] <= q[1][0] ? 0 : 1;
  if (Math.abs(q[0][0] - q[1][0]) < 50) return rowBelow(q, names, chosen);
  return q.map((p, i) => { const w = Math.max(34, chipW(names[i])), left = i == first, y = clamp(p[1] - 15, 4, H - 34), x = left ? Math.max(LEFT0, a - 18 - w) : Math.min(W - 4 - room() - w, b + 18); return named(i, names[i], i == chosen, p, [left ? x + w : x, y + 15], [x, y, w, 30]); }).join('');
}
function columnBeside(q, names, chosen) { // One name next to each pin
  const W = view.clientWidth, H = view.clientHeight, n = q.length, g = 34, left = q.reduce((a, p) => a + p[0], 0) / n < (W - room()) / 2, mid = q.reduce((a, p) => a + p[1], 0) / n;
  const y0 = Math.max(4, Math.min(H - g * n - 4, mid - g * (n - 1) / 2 - 15)), order = q.map((p, i) => i).sort((a, b) => q[a][1] - q[b][1]);
  return order.map((i, j) => {
    const w = Math.max(46, chipW(names[i])), y = y0 + j * g, x = left ? Math.max(LEFT0, Math.min(...q.map(p => p[0])) - 26 - w) : Math.min(W - 4 - room() - w, Math.max(...q.map(p => p[0])) + 26);
    return named(i, names[i], i == chosen, q[i], [left ? x + w : x, y + 15], [x, y, w, 30]) + roleBy(PINS[shown.look][i], left, [x, y, w, 30]);
  }).join('');
}

function alongEdges(q, pins, chosen, px) { // Many pins on two edges: each name continues the line of its pin
  const W = view.clientWidth, y3 = M3.pins()[0].y, gap = Math.abs(q[1][1] - q[0][1]), out = pins.map(p => px(M3.V(p.x + (p.side == 'l' ? -4 : 4), y3, p.y)));
  const flat = Math.abs(out[0][0] - q[0][0]) / Math.hypot(out[0][0] - q[0][0], out[0][1] - q[0][1]) > .6, all = gap >= 16 && flat;
  return pins.map((p, i) => {
    const on = i == chosen;
    if (p.under ? !on || !M3.under() : !on && !all) return ''; // A pin on the back has its name only there, and only when it is chosen, because names are printed around it
    const dx = out[i][0] - q[i][0], dy = out[i][1] - q[i][1], l = Math.hypot(dx, dy) || 1, far = roles() ? 76 : 30, e = [q[i][0] + dx / l * far, q[i][1] + dy / l * far], w = chipW(p.name), h = on ? 28 : Math.min(24, gap - 2);
    const box = [clamp(dx < 0 ? e[0] - w : e[0], LEFT0, W - w - 4 - room()), e[1] - h / 2, w, h];
    return [on, named(i, p.name, on, q[i], e, box) + (all ? roleBy(p, dx < 0, box) : '')];
  }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
}

function twoRows(q, pins, chosen, px) { // Legs in two rows below the part. From above the part hides them, so only the chosen one has a name there.
  const W = view.clientWidth, H = view.clientHeight, one = i => named(i, pins[i].name, true, q[i], [q[i][0], q[i][1] + 22], [clamp(q[i][0] - chipW(pins[i].name) / 2, 2, W - room() - chipW(pins[i].name)), Math.min(H - 32, q[i][1] + 22), chipW(pins[i].name), 28]);
  if (!M3.under()) return chosen >= 0 ? one(chosen) : '';
  const rows = ['t', 'b'].map(s => pins.map((p, i) => i).filter(i => pins[i].side == s).sort((a, b) => q[a][0] - q[b][0])), mean = l => l.reduce((a, i) => a + q[i][1], 0) / l.length; if (mean(rows[0]) > mean(rows[1])) rows.reverse();
  const [, top, , end] = around(px), g = Math.max(38, Math.min(62, Math.abs(q[rows[0][1]][0] - q[rows[0][0]][0])));
  return rows.map((l, low) => { const y = low ? Math.min(H - 34, end + 16) : Math.max(4, top - 46), mid = l.reduce((a, i) => a + q[i][0], 0) / l.length; return l.map((i, j) => { const cx = mid + (j - (l.length - 1) / 2) * g; return named(i, pins[i].name, i == chosen, q[i], [cx, low ? y : y + 30], [cx - g / 2 + 3, y, g - 6, 30]); }).join(''); }).join('');
}

function labels(px) {
  if (modeOf(shown) == 'photo' || isFlat() && VIEW.face == 'top') return; // The model finished after a tap on Flat or Photo
  const pins = PINS[shown.look] || [], q = (M3.pins() || []).map(px), chosen = pinNow(), names = pins.map(p => p.name), side = isFlat() && !['top', 'bottom'].includes(VIEW.face);
  HOT = [];
  let s = '';
  if (stripNow() >= 0 && !isFlat() && !M3.under()) { const b = boardOf(shown), y = b.top + .02; s = stripsOver(b, stripNow(), (x, z) => px(M3.V(x, y, z))); }
  if (q.length && pins.length) {
    const xs = q.map(p => p[0]).sort((a, b) => a - b), apart = pins.length <= 8 && xs.every((x, i) => !i || x - xs[i - 1] > 14);
    if (side && shown != FINDER) s = apart ? rowBelow(q, names, chosen) : chosen >= 0 ? named(chosen, names[chosen], true, q[chosen], [q[chosen][0], q[chosen][1] - 16], [q[chosen][0] - chipW(names[chosen]) / 2, q[chosen][1] - 46, chipW(names[chosen]), 30]) : '';
    else if (shown == FINDER) s = underEach(q, names, chosen, around(px)[3]);
    else if (pins.some(p => p.side == 't')) s = twoRows(q, pins, chosen, px);
    else if (pins.length > 8) s = alongEdges(q, pins, chosen, px);
    else if (pins.length == 2 && pins[0].side != pins[1].side) s = eachSide(q, names, chosen, px);
    else s = pins[0].side == 'b' ? rowBelow(q, names, chosen, legsUnder(shown.look) ? around(px)[3] : 0) : columnBeside(q, names, chosen);
  }
  if (shown == FINDER && q.length) { const [, top, , end] = around(px), x = q.map(p => p[0]); q.forEach((p, i) => { const g = 1 / 0, a = Math.min(...x.map(v => v < p[0] ? (p[0] - v) / 2 : g), 30), b = Math.min(...x.map(v => v > p[0] ? (v - p[0]) / 2 : g), 30); HOT.push({ i, x: p[0] - a, y: top, w: a + b, h: end - top }); }); } // Each stripe can be pressed
  $('#over').innerHTML = s;
  tools();
}

// ---- Moving the picture
function settleFlat() { // The flat drawing or the photo never leaves the view
  const pr = planNow();
  const W = view.clientWidth, H = view.clientHeight;
  VIEW.k = clamp(VIEW.k, 1, 8); VIEW.x = clamp(VIEW.x, W * (1 - VIEW.k), 0); VIEW.y = clamp(VIEW.y, H * (1 - VIEW.k), 0);
  const e = !pr && modeOf(shown) == 'photo' ? $('#photo') : $('#flat svg');
  if (e) e.style.transform = VIEW.k == 1 ? '' : `translate(${VIEW.x}px,${VIEW.y}px) scale(${VIEW.k})`;
  if (pr) return sceneNames();
  $('#over').innerHTML = '';
  tools();
}
const atStart = () => planNow() ? sceneAtHome() : (is3() ? !M3.cur.moved : !VIEW.moved) && (!isFlat() || VIEW.face == (shown.face || 'top')) && !VIEW.turned;
const tools = () => { $('#fold').setAttribute('aria-pressed', !SHUT); $('#reset').setAttribute('aria-disabled', atStart()); };

function resetView() {
  if (planNow()) return resetScene();
  if (atStart()) return;
  Object.assign(VIEW, { x: 0, y: 0, k: 1, moved: false, turned: false, face: shown.face || 'top' });
  showPart(shown);
  if (is3()) M3.reset(true);
}
function zoomBy(f, x = (view.clientWidth - room()) / 2, y = view.clientHeight / 2) {
  if (is3()) return M3.zoom(f, x, y);
  if (!planNow() && !modeOf(shown)) return;
  const k = clamp(VIEW.k / f, 1, 8), r = k / VIEW.k;
  Object.assign(VIEW, { x: x - (x - VIEW.x) * r, y: y - (y - VIEW.y) * r, k, moved: k > 1 });
  settleFlat();
}
function panBy(dx, dy) {
  if (is3()) return M3.pan(dx, dy);
  if (VIEW.k == 1) return;
  VIEW.x += dx; VIEW.y += dy; VIEW.moved = true; settleFlat();
}
function setMode(m) { if (planNow()) return sceneMode(m); Object.assign(VIEW, { mode: m, x: 0, y: 0, k: 1, moved: false }); if ($('#photo')) $('#photo').style.transform = ''; showPart(shown); }
function setSide(s) {
  if (planNow()) sceneSide(s); else { Object.assign(VIEW, { face: s, x: 0, y: 0, k: 1, moved: false }); showPart(shown); }
  $(`[data-side=${s}]`)?.focus({ preventScroll: true });
}
function turnOver() { if (planNow()) return turnScene(); M3.over2(); VIEW.turned = M3.under(); tools(); }

{ // One finger or a left drag turns. Two fingers or a right drag move the picture. A pinch or the wheel changes the size.
  const down = new Map(), xy = e => { const b = view.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let far = false, right = false, many = false;
  view.addEventListener('pointerdown', e => {
    if (!down.size) far = many = false;
    down.set(e.pointerId, xy(e)); right = e.button == 2 || e.shiftKey; many ||= down.size > 1;
  });
  view.addEventListener('pointermove', e => {
    const a = down.get(e.pointerId);
    if (!a) return;
    const b = xy(e), dx = b[0] - a[0], dy = b[1] - a[1];
    if (!far && !many) { if (Math.hypot(dx, dy) < 7) return; far = true; view.setPointerCapture(e.pointerId); down.set(e.pointerId, b); return; }
    if (down.size == 1) { if (is3() && !isFlat() && !right) M3.turn(dx, dy); else panBy(dx, dy); down.set(e.pointerId, b); return; }
    const two = () => { const [p, q] = [...down.values()]; return [Math.hypot(p[0] - q[0], p[1] - q[1]), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }, was = two();
    far = true; down.set(e.pointerId, b);
    const now = two();
    panBy(now[1] - was[1], now[2] - was[2]);
    if (now[0] > 8) zoomBy(was[0] / now[0], now[1], now[2]);
  });
  const up = e => { if (down.delete(e.pointerId) && e.type == 'pointerup' && !far && !many && !down.size && is3() && e.button == 0) tap(...xy(e)); };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  view.addEventListener('click', e => { if (far) { e.stopPropagation(); e.preventDefault(); } }, true);
  view.addEventListener('contextmenu', e => { e.preventDefault(); });
  view.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -60, 60) * .004), ...xy(e)); }, { passive: false });
  view.addEventListener('keydown', e => {
    if (e.target != view) return;
    const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (a) { if (is3() && !isFlat() && !e.shiftKey) M3.turn(a[0] * 24, a[1] * 24); else panBy(-a[0] * 40, -a[1] * 40); }
    else if (e.key == '+' || e.key == '=') zoomBy(.8); else if (e.key == '-') zoomBy(1.25); else if (e.key == '0') resetView(); else return;
    e.preventDefault(); e.stopPropagation();
  });
  const tap = (x, y) => {
    if (planNow()) { const o = M3.at(x, y); if (o) tapScene(o.k, o.id); return; }
    if (stripNow() >= 0) { const b = boardOf(shown), q = !isFlat() && !M3.under() && M3.plane(x, y, b.top), n = q ? stripNear(b, ...q) : -1; if (n >= 0) pick('strip', n); return; }
    const h = HOT.find(h => x >= h.x - 4 && x <= h.x + h.w + 4 && y >= h.y - 4 && y <= h.y + h.h + 4), i = h ? h.i : PINS[shown.look] ? M3.near(x, y, 24) : -1;
    if (i >= 0) pick('pin', i);
  };
}
