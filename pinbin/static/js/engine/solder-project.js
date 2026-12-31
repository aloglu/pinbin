// From the data of a project on a board for solder to everything on its page: wires, steps, checks, help and drawings. No project is named here.
// The data says which parts there are, what connects to what, and what the person does after soldering. The layout says where each part stands and which way each wire takes on the back.
// A hole is [column, row], seen from the side with the parts. A point is a part and its leg, such as screen.VCC. The middle of the board is 0, 0, in millimeters.
import { ST } from '../state.js';
import { BLACK, BLUE, BROWN, COLORS, GREEN, GRAY, KINDS, ORANGE, P, PURPLE, RED, WHITE, YEL, asBuilt, cap0, colorChecks, slug } from './core.js';
import { APART, act, meterStep } from './steps.js';
import { legsAt } from './fit.js';
import { solderElectric } from './solder-electric.js';
import { PLAIN, offPadsOf, padsOf, powerName } from './solder-fit.js';
import { SRC, rowsOf as srcRows, srcKeys } from './sources.js';
import { softPath, solderCheck } from './solder.js';
import { flatBoard } from './solder-drawing.js';

const SIGNAL = [BLUE, YEL, GREEN, WHITE, BROWN, ORANGE, PURPLE, GRAY], ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const JOB = { ground: 'g', power: 'p' }, holes = (n, w) => `${n} ${n == 1 ? 'hole' : 'holes'} ${w}`, SIDES = [['left', 'right'], ['upper', 'lower']];
const PLUGGABLE = new Set(['pin', 'socket']);

function stripsNeeded(lens, row, loss = 0) {
  if (!loss) return Math.ceil(lens.reduce((a, b) => a + b, 0) / row);
  const bins = [];
  for (const len of [...lens].sort((a, b) => b - a)) {
    const i = bins.findIndex(rem => rem >= len), use = rem => len == rem ? len : len + loss;
    if (i >= 0) bins[i] = Math.max(0, bins[i] - use(bins[i]));
    else bins.push(Math.max(0, row - use(row)));
  }
  return bins.length;
}

// The parts of a project, with what Pinbin knows about how they sit on the board. First the ones that you solder, in that order.
function solderCast(data) {
  const first = (data.solder || []).flatMap(s => s.on), rank = id => first.includes(id) ? first.indexOf(id) : 99;
  return Object.fromEntries(Object.entries(data.with).sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : 1)).map(([id, o]) => {
    const p = P[o.part], f0 = o.beside ? offPadsOf(o.part) : padsOf(o.part);
    if (!p) throw Error('No record of ' + o.part);
    if (!f0) throw Error(`Pinbin does not know how ${o.part} sits on a board for solder`);
    const f = f0.row ? { ...f0, legs: Array.from({ length: o.n }, (_, i) => [String(i + 1), i, 0]) } : f0;
    const seatRow = !!(f.row && !Object.keys(o.legs || {}).length);
    const contact = f.contact || (f.row ? 'socket' : o.beside ? (f.plain || f.bends ? 'lead' : 'pin') : 'pad');
    return [id, { legs: {}, ...o, id, p, f, off: !!o.beside, seatRow, contact, me: o.me || f.me }];
  }));
}

export function makeSolder(data, plan) {
  for (const p of [data.board, data.wire]) if (p && !P[p]) throw Error('No record of ' + p);
  const cast = solderCast(data), all = Object.values(cast), board = padsOf(data.board).board, { cols, rows } = board, { XY } = solderCheck(board);
  const AT = {}, OFF_PT = {}, rowsOf = all.filter(o => o.seatRow), offParts = all.filter(o => o.off); // AT: on-board holes; OFF_PT: off-board pin coords in mm
  for (const o of all) {
    if (o.in) continue;
    const at = plan.place[o.id];
    if (o.off) {
      if (!at?.off) throw Error(`The layout has no place for ${o.id}`);
      for (const [n] of o.f.legs || []) { const rel = o.f.pins?.[n] || [0, 0]; OFF_PT[`${o.id}.${n}`] = [+(at.off[0] + rel[0]).toFixed(2), +(at.off[1] + rel[1]).toFixed(2)]; }
      continue;
    }
    if (at?.mm || !o.f.legs) continue;
    if (!at) throw Error(`The layout has no place for ${o.id}`);
    for (const [n, x, y] of legsAt(o.f, at)) {
      if (o.seatRow) (o.holes ||= []).push([x, y]);
      else { AT[`${o.id}.${n}`] = [x, y]; if (o.f.row) (o.holes ||= []).push([x, y]); }
    }
  }
  const ALL_KEYS = [...Object.keys(AT), ...Object.keys(OFF_PT)];
  const holeOf = k => Array.isArray(k) ? k : AT[k], mm = k => Array.isArray(k) ? XY(k) : AT[k] ? XY(AT[k]) : OFF_PT[k], split = k => { const i = k.indexOf('.'); return [cast[k.slice(0, i)], k.slice(i + 1)]; };
  for (const [k, l] of Object.entries(data.sources || {})) SRC[`${data.id}/${k}`] = Object.assign([...l], { own: 1 }); // own: it stays when the records change
  const src = keys => keys && keys.split(' ').map(k => data.sources?.[k] ? `${data.id}/${k}` : k).join(' ');

  // ---- Variants. Each one can send a leg somewhere else.
  const variants = data.variants || [{ id: 'all' }], now = () => variants.find(v => v.id == ST.v?.[data.id]) || variants[0], here = x => !x || x == now().id;
  const netOf = (k, v = now()) => { const [o, n] = split(k); return v.legs && k in v.legs ? v.legs[k] : o.legs[n]; };
  const boardNetsNow = (v = now()) => { const l = {}; for (const k of Object.keys(AT)) { const n = netOf(k, v); if (n) (l[n] ||= []).push(k); } return l; };
  const allNetsNow = (v = now()) => { const l = {}; for (const k of ALL_KEYS) { const n = netOf(k, v); if (n) (l[n] ||= []).push(k); } return l; };
  const jobOf = net => net == 'GND' ? 'g' : JOB[data.nets?.[net]?.job] || 's', brain = all.find(o => o.f.supply), pinOf = net => { const k = ALL_KEYS.find(q => split(q)[0] == brain && netOf(q) == net); return k ? split(k)[1] : undefined; };

  // ---- Names. Left and right swap when the board lies on its face, so a leg has a name for each side. bk: seen from the back.
  const flipped = (c, bk) => bk ? cols + 1 - c : c;
  const lineOf = o => { // Parts with long legs that stand in one row, one after the other. A person sees them as one line
    const row = q => { const l = q.f.legs.map(([n]) => AT[`${q.id}.${n}`]); return l.every(h => h && h[1] == l[0][1]) && l[0][1]; }, y = !o.off && o.f.bends && row(o); return y ? all.filter(q => !q.off && q.f.bends && row(q) === y).flatMap(q => q.f.legs.map(([n]) => `${q.id}.${n}`)).sort((a, b) => AT[a][0] - AT[b][0]) : [];
  };
  const placeSay = (o, k, bk) => { // The name of a leg that looks like the others: from where it is
    const l = o.f.legs.map(([n]) => `${o.id}.${n}`), across = AT[l[0]][1] == AT[l[1]][1], v = q => across ? flipped(AT[q][0], bk) : AT[q][1], i = l.sort((a, b) => v(a) - v(b)).indexOf(k);
    return l.length == 3 ? (across ? ['left', 'middle', 'right'] : ['top', 'middle', 'bottom'])[i] : SIDES[+!across][i];
  };
  const first = (o, bk) => flipped(AT[`${o.id}.${o.f.legs[0][0]}`][0], bk);
  const about = (o, bk) => { const t = bk ? o.by : o.for; return t ? ' ' + t.replace(/\{side (\w+)\}/, (_, id) => first(o, bk) < first(cast[id], bk) ? 'left' : 'right') : ''; }; // While the parts go in, the job of a part says more than its place, because its neighbors are not there yet
  function legSay(k, bk) {
    const [o, n] = split(k);
    if (o.off) return `${o.f.say?.[n] || n} of ${o.me}`;
    if (o.f.row) return `${o.f.say?.[n] || (o.contact == 'socket' ? `hole ${n}` : `pin ${n}`)} of ${o.me}`;
    const l = lineOf(o);
    if (l.length > 2) { const i = bk ? l.length - 1 - l.indexOf(k) : l.indexOf(k), j = Math.min(i, l.length - 1 - i), side = i == j ? 'left' : 'right'; return j ? `the ${ORDER[j]} resistor leg from the ${side}` : `the resistor leg at the ${side} end`; }
    return o.f.plain ? `the ${placeSay(o, k, bk)} leg of ${o.me}${about(o, bk)}` : `${o.f.say?.[n] || n} of ${o.me}`;
  }
  // Finding a hole without letters: from a known hole, a person counts to this one. have: the parts that are on the board already.
  function from(k, bk, have) {
    const t = holeOf(k), vc = c => flipped(c, bk), leg = !Array.isArray(k) && !split(k)[0].f.seat && !split(k)[0].f.row && have.includes(split(k)[0].id) && legSay(k, bk); if (leg) return { say: leg };
    for (const o of [...rowsOf, ...all.filter(q => q.f.row && !q.seatRow)]) if (have.includes(o.id) && o.holes) { const l = [...o.holes].sort((a, b) => vc(a[0]) - vc(b[0])), i = l.findIndex(h => String(h) == String(t)), j = Math.min(i, l.length - 1 - i); if (i >= 0) return { say: l.length % 2 && j == (l.length - 1) / 2 ? `the middle hole of ${o.me}` : `the ${ORDER[j]} hole from the ${i == j ? 'left' : 'right'} in ${o.me}` }; }
    const L = [[1, 1], [cols, 1], [1, rows], [cols, rows]].map(h => [h, `the ${h[1] == 1 ? 'top' : 'bottom'} ${vc(h[0]) == 1 ? 'left' : 'right'} corner hole`]);
    for (const o of all) if (!o.off && o.f.legs && !o.f.row && !o.f.seat && have.includes(o.id)) for (const [n] of o.f.legs) L.push([AT[`${o.id}.${n}`], legSay(`${o.id}.${n}`, bk)]);
    for (const o of all.filter(q => q.f.row && q.holes)) if (have.includes(o.id)) for (const h of [o.holes[0], o.holes.at(-1)]) L.push([h, `the ${vc(h[0]) == Math.min(...o.holes.map(q => vc(q[0]))) ? 'left' : 'right'} end of ${o.me}`]);
    const [m, n] = L.map(l => [l, Math.abs(vc(t[0]) - vc(l[0][0])) + Math.abs(t[1] - l[0][1]) + (t[0] != l[0][0] && t[1] != l[0][1] ? 2.5 : 0)]).sort((a, b) => a[1] - b[1])[0]; if (!n) return { say: m[1] };
    const dc = vc(t[0]) - vc(m[0][0]), dr = t[1] - m[0][1]; return { from: m[0], to: t, dc, dr, say: `the hole ${[dr && holes(Math.abs(dr), dr < 0 ? 'up' : 'down'), dc && holes(Math.abs(dc), dc < 0 ? 'left' : 'right')].filter(Boolean).join(' and ')} from ${m[1]}` };
  }
  const SOLDERED = all.filter(o => !o.off && o.f.legs && !o.f.seat).map(o => o.id), spot = k => from(k, 1, SOLDERED).say, endSay = k => { const o = split(k)[0]; return o.off ? legSay(k, 0) : o.f.seat || o.f.row ? `${legSay(k, 1)} (${spot(k)})` : spot(k); }; // The end of a wire, seen from the back
  const frontSay = k => { const o = split(k)[0]; return o.off || o.f.row ? legSay(k, 0) : `${legSay(k, 0)} (${from(k, 0, SOLDERED).say})`; };
  const show = k => { if (Array.isArray(k)) return ''; const [o, n] = split(k), tag = o.tag || o.f.tag, t = o.f.tags?.[n]; return tag ? tag + (t ? ' ' + t : '') : t || n; };

  // ---- Words with places in them
  const delta = (a, b) => [AT[b][0] - AT[a][0], AT[b][1] - AT[a][1]];
  function fill(t, o, at) { // o: the part whose legs need no name in front. at: how to find a hole at this moment
    const full = k => { const q = k.includes('.') ? k : `${o?.id}.${k}`; if (!AT[q] && !OFF_PT[q]) throw Error(`${data.id}: nothing is called ${k}`); return q; };
    return t.replace(/\{([^{}]+)\}/g, (_, s) => {
      if (s == 'me' && o) return o.me; if (s == 'Me' && o) return cap0(o.me);
      const [op, ...a] = s.split(' '); if (s == 'variant') return fill(now().about || ''); if (op == 'pin') { const p = pinOf(a[0]); if (!p) throw Error(`${data.id}: no pin is connected to ${a[0]}`); return p; }
      if (op == 'at') { const q = full(a[0]); return OFF_PT[q] ? frontSay(q) : (at || spot)(q); } if (op == 'end') return endSay(full(a[0]));
      if (op != 'way' && op != 'next') throw Error(`${data.id}: nothing is called ${s}`);
      const [dc, dr] = delta(full(a[0]), full(a[1])); if (op == 'next') return Math.abs(dc) + Math.abs(dr) == 1 ? `the hole ${dc ? `to the ${dc < 0 ? 'left' : 'right'} of` : dr < 0 ? 'above' : 'below'} it` : `the hole ${dc ? holes(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : holes(Math.abs(dr), dr < 0 ? 'up' : 'down')}`;
      return dc ? holes(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : holes(Math.abs(dr), dr < 0 ? 'up' : 'down');
    });
  }

  // ---- Off-board wires (deterministic from netlist + contact kinds)
  const contactOf = k => split(k)[0].contact;
  const wireKind = (a, b) => {
    const [ca, cb] = [contactOf(a), contactOf(b)];
    if (ca == 'socket' && cb == 'socket') return 'mm';
    if (ca == 'pin' && cb == 'pin') return 'ff';
    if (ca == 'pin' && cb == 'socket' || ca == 'socket' && cb == 'pin') return 'mf';
    return 'wire';
  };
  function extWires(v = now()) {
    if (!offParts.length) return [];
    const out = [], used = {}, nets = allNetsNow(v);
    const rank = k => { const o = split(k)[0]; return o.f.row ? 0 : PLUGGABLE.has(o.contact) ? 1 : 2; };
    for (const job of ['g', 's', 'p']) for (const [net, pts] of Object.entries(nets)) {
      if (jobOf(net) != job) continue;
      const onPts = pts.filter(k => AT[k]), offPts = pts.filter(k => OFF_PT[k]);
      if (!offPts.length) continue;
      if (onPts.length) {
        for (const op of offPts) {
          const bp = [...onPts].sort((x, y) => rank(x) - rank(y) || (used[x] || 0) - (used[y] || 0) || Math.hypot(mm(x)[0] - mm(op)[0], mm(x)[1] - mm(op)[1]) - Math.hypot(mm(y)[0] - mm(op)[0], mm(y)[1] - mm(op)[1]))[0];
          used[bp] = (used[bp] || 0) + 1;
          const [a, b] = split(op)[0] == brain ? [op, bp] : [bp, op];
          out.push({ net, a, b, k: wireKind(a, b), off: 1 });
        }
      } else if (offPts.length > 1) {
        const ordered = [...offPts].sort((x, y) => (split(y)[0] == brain) - (split(x)[0] == brain));
        for (let i = 1; i < ordered.length; i++) out.push({ net, a: ordered[i - 1], b: ordered[i], k: wireKind(ordered[i - 1], ordered[i]), off: 1 });
      }
    }
    return out;
  }

  // ---- Wires. The layout says which points they join. The data can say what a wire is for: at its end, between two parts, or for the whole connection.
  const isBare = w => !w.off && (() => { const [d, e] = delta(w.a, w.b); return Math.abs(d) + Math.abs(e) == 1 && [w.a, w.b].every(k => split(k)[0].f.bends); })(); // Two long legs side by side: bend one over
  const wordsOf = w => { const a = split(w.a)[0], b = split(w.b)[0], own = now().wiring || {}, l = data.wiring || {}, n = data.nets?.[w.net]; return own[w.b] || l[`${a.id} ${b.id}`] || l[`${b.id} ${a.id}`] || l[w.b] || [n?.name || cap0(b.me.replace(/^the /, '')) + (b.f.plain ? '' : `, ${show(w.b)}`), n?.why || `It joins ${legSay(w.a, w.off ? 0 : 1)} and ${legSay(w.b, w.off ? 0 : 1)}.`, n?.color || n?.colour]; };
  const careful = w => { if (w.off) return ''; const [o, n] = split(w.a), g = o.f.supply?.[n] && Object.keys(AT).find(k => split(k)[0] == o && split(k)[1] == 'GND'), [d, e] = g ? delta(w.a, g) : []; return g && Math.abs(d) + Math.abs(e) == 1 ? ` Count carefully: GND is the hole next to ${n}.` : ''; };
  const drawn = () => { // As planned, before the person chose other colors
    const ext = extWires(), allRaw = [...plan.wires[now().id], ...ext];
    const nets = [...new Set(allRaw.map(w => w.net))].filter(n => jobOf(n) == 's'), seenId = {};
    const mk = w => {
      const job = jobOf(w.net), [t, why, c] = wordsOf(w), bare = isBare(w), baseId = `${w.off ? 'x' : ''}${job}-${w.b}`;
      seenId[baseId] = (seenId[baseId] || 0) + 1; const id = seenId[baseId] > 1 ? `${baseId}-${seenId[baseId]}` : baseId;
      return { ...w, id, job, t, why: (bare ? 'Use a piece that you cut off a resistor leg. The holes are next to each other.' : fill(why)) + careful(w), under: !w.off, c: bare ? '#c3c7ca' : COLORS[c] || (job == 'g' ? BLACK : job == 'p' ? RED : SIGNAL[nets.indexOf(w.net) % SIGNAL.length]), ...(bare && { bare: 1 }), A: w.off ? frontSay(w.a) : endSay(w.a), B: w.off ? frontSay(w.b) : endSay(w.b) };
    };
    const W = allRaw.map(mk);
    for (const w of W) { const l = W.filter(v => slug(v.t) == slug(w.t)); if (l.length > 1) l.forEach((v, i) => { v.t += ' ' + (i + 1); }); } return W;
  };
  const wires = () => asBuilt(data.id, drawn()), ends = k => pr.wires().filter(w => w.b == k).map(w => w.id);
  const things = l => (l || []).flatMap(k => k.includes('.') ? ends(k) : [k]); // A point stands for the wires that end there

  // ---- Is the layout right? This does not use the planner.
  const helped = (W, v) => all.filter(o => !o.off && o.helps && !cast[o.helps]?.off).flatMap(o => o.f.legs.map(([n]) => { // Points that need a wire of their own between them: a capacitor and the part that it helps
    const k = `${o.id}.${n}`, l = Object.keys(AT).filter(q => split(q)[0].id == o.helps && netOf(q, v) == netOf(k, v)); return [k, l.find(q => W.some(w => [w.a, w.b].includes(k) && [w.a, w.b].includes(q))) || l[0]]; }).filter(x => x[1]));
  const judge = (W, v = now()) => { const bw = W.filter(w => !w.off); return solderCheck({ ...board, always: Object.keys(AT), together: helped(bw, v) }).judge(bw, AT, Object.fromEntries(Object.entries(boardNetsNow(v)).filter(([, l]) => l.length > 1))); };
  const seats = () => all.filter(o => !o.off && o.f.seat).flatMap(o => o.f.legs.map(([n]) => `${o.id}.${n}`)).filter(k => !rowsOf.some(r => r.holes.some(h => String(h) == String(AT[k])))); // A pin without a socket under it
  function wrong() { // Mistakes of the layout itself, for every variant
    const l = [], used = {}, name = k => legSay(k, 1); for (const [k, h] of Object.entries(AT)) { if (h[0] < 1 || h[0] > cols || h[1] < 1 || h[1] > rows) l.push(`${name(k)} is outside the board`); if (used[h]) l.push(`${name(k)} and ${name(used[h])} are in the same hole`); used[h] = k; }
    for (const k of seats()) l.push(`${name(k)} has no socket under it`);
    for (const o of rowsOf) for (const h of o.holes) if (used[h] && !split(used[h])[0].f.seat) l.push(`${o.me} covers the hole of ${name(used[h])}`);
    for (const v of variants) if (!plan.wires[v.id]) l.push(`the layout has no wires for ${v.id}`); else for (const [kind, k, w] of judge(plan.wires[v.id], v).bad) l.push(`${kind}: ${[k, w].filter(Boolean).join(', ')}`);
    return [...new Set(l)];
  }
  const stops = (W, J) => J.bad.map(([kind, k, w]) => { const n = W.find(x => x.a + '-' + x.b == w), name = n ? `“${n.t}”` : 'A wire'; return ['stop', kind == 'covers' ? 'A wire lies over a point that you still need' : 'A wire of this plan is wrong', `${kind == 'covers' ? `${name} lies over ${legSay(k, 1)}. You cannot solder that point anymore.` : `${name} does not join what this project needs.`} Do not solder. Your agent must correct the plan first.`, n ? [n.id] : null]; });

  // ---- Steps, always in the safe order: tests without power, parts, ground, signals, power wires, beep tests, external parts and wires, and only then what the project adds: USB first, the battery last
  const battery = all.find(o => o.f.power), given = s => act(s.t, fill(s.b), things(s.on), { ...(s.pts && { pts: s.pts }), ...(s.lift && { lift: s.lift, ...(s.lift.some(i => cast[i].f.seat) && { dip: 7.4 }) }), ...(s.side && { under: s.side == 'back' }), ...(s.off && { off: s.off }), ...(s.res && { res: s.res }), ...(s.src && { src: src(s.src) }), ...(s.copy && { copy: true }), ...(s.url && { url: s.url }) }); // dip: how deep pins go into their sockets
  const beep = (t, a, b, say, res, under = true) => act(t, `${say ? say + ' ' : ''}Beep test: put one tip on ${under ? endSay(a) : frontSay(a)}. Put the other on ${under ? endSay(b) : frontSay(b)}.`, [], { pts: [a, b], under, res });
  const labelOf = o => o.name || (o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : '');
  const preTests = () => {
    const raw = all.filter(o => o.f.test).map(o => ({ o, t: fill(o.f.test.t, o), b: fill(o.test || o.f.test.b, o) }));
    for (const x of raw) {
      const g = raw.filter(y => slug(y.t) == slug(x.t));
      if (g.length < 2) continue;
      const ls = g.map(y => labelOf(y.o)), nums = ls.map(l => x.t + (/ \d+$/.exec(l)?.[0] || ''));
      if (new Set(nums.map(slug)).size == g.length) g.forEach((y, i) => { y.t = nums[i]; });
      else if (ls.every(Boolean) && new Set(ls.map(slug)).size == g.length) g.forEach((y, i) => { y.t = `${y.t}: ${ls[i]}`; });
      else g.forEach((y, i) => { y.t = `${y.t} ${i + 1}`; });
    }
    return raw.map(x => act(x.t, x.b, [], { res: x.o.f.test.res }));
  };
  function steps() {
    const W = pr.wires(), boardW = W.filter(w => !w.off), extW = W.filter(w => w.off), have = [];
    const of = j => boardW.filter(w => w.job == j).map(w => act(w.t, `Solder one end to ${w.A}. The other goes to ${w.B}. ${w.why}`, [w.id], { wire: w.id, c: w.c, why: w.why, under: true }));
    const ofExt = j => extW.filter(w => w.job == j).map(w => act(w.t, `${w.k == 'wire' ? `Solder one end to ${w.A}. Connect the other end to ${w.B}.` : `Take a ${KINDS[w.k].toLowerCase()} wire. Connect ${w.A} to ${w.B}.`} ${w.why}`, [w.id], { wire: w.id, c: w.c, why: w.why, under: false }));
    const pinAt = h => Object.keys(AT).find(k => String(AT[k]) == String(h)) || h;
    const plainPut = o => o.f.legs?.length >= 2 ? `One leg goes into {at ${o.f.legs[0][0]}}. The other goes {way ${o.f.legs[0][0]} ${o.f.legs[1][0]}}. Either way around works.` : PLAIN;
    const put = s => { // Its words can count only from what is on the board already
      let path = null; const o = cast[s.on[0]], at = k => { const q = from(k, 0, have); path ||= q.from && q; return q.say; }, b = !s.b && o.f.row ? `Solder ${o.me} (${o.n} holes) from ${at(o.holes[0])} to ${at(o.holes.at(-1))}.` : fill(s.b || o.f.put || plainPut(o), o, at); have.push(...s.on);
      const title = s.t || (() => { const t = o.name || (o.f.row || o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : o.p.name.split(',')[0]); return W.some(w => slug(w.t) == slug(t)) ? `${t} in place` : t; })();
      return Object.assign(act(title, b, s.on, { pts: s.pts || s.on.flatMap(i => cast[i].f.row ? [pinAt(cast[i].holes[0]), pinAt(cast[i].holes.at(-1))] : cast[i].f.legs.map(([n]) => `${i}.${n}`)), lift: s.on, path, under: false }), !s.t ? { _auto: 1 } : {});
    };
    const puts = data.solder.map(put);
    for (const s of puts) { if (!s._auto) continue; const g = puts.filter(q => q._auto && slug(q.t) == slug(s.t)); if (g.length > 1) g.forEach((q, i) => { q.t += ' ' + (i + 1); }); }
    for (const s of puts) delete s._auto;
    const offSteps = offParts.map(o => {
      const t0 = o.name || (o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : o.p.name.split(',')[0]);
      const t = W.some(w => slug(w.t) == slug(t0)) || puts.some(s => slug(s.t) == slug(t0)) ? `${t0} beside the board` : t0;
      return act(t, o.f.put ? fill(o.f.put, o) : `Place ${o.me} beside the board, with all power unplugged.`, [o.id], { under: false });
    });
    for (const s of offSteps) { const g = offSteps.filter(q => slug(q.t) == slug(s.t)); if (g.length > 1) g.forEach((q, i) => { q.t += ' ' + (i + 1); }); }
    const brainGnd = brain && `${brain.id}.${(brain.f.gndPins || ['GND']).find(g => netOf(`${brain.id}.${g}`)) || 'GND'}`;
    const supplyOf = under => brain ? Object.keys(brain.f.supply).filter(n => !under || AT[`${brain.id}.${n}`]).map(n => { const k = `${brain.id}.${n}`; return beep(`${powerName(brain.f, n)} and ground`, k, brainGnd, '', APART(netOf(k) && ALL_KEYS.some(q => q != k && netOf(q) == netOf(k))), under); }) : [];
    const supply = brain && !brain.off ? supplyOf(true) : [];
    const extSupply = brain && brain.off ? Object.keys(brain.f.supply).filter(n => netOf(`${brain.id}.${n}`)).map(n => { const k = `${brain.id}.${n}`; return beep(`${powerName(brain.f, n)} and ground`, k, brainGnd, '', APART(ALL_KEYS.some(q => q != k && netOf(q) == netOf(k))), false); }) : [];
    const tests = (data.tests || []).filter(s => here(s.only)), batPair = battery?.plug && [`${battery.plug}.plus`, `${battery.plug}.minus`], batBeep = batPair && !tests.some(s => batPair.includes(s.a) && batPair.includes(s.b)) ? [beep('Battery plus and minus', batPair[0], batPair[1], '', APART())] : [];
    return [
      ['Get ready', [
        battery ? act('Keep the battery and USB away', 'You solder everything without power. Put the battery somewhere safe. The steps say when it comes in.') : act('Keep USB away', 'You solder everything without power. The steps say when the cable comes in.'),
        act('Hold the board upright', board.size[0] == board.size[1] ? `Count the holes: ${cols} across and ${rows} down. Make a small pen mark at the top edge. All steps use this direction. If you count something else, stop.` : (() => { const top = board.size[0] < board.size[1] ? 'short' : 'long', side = top == 'short' ? 'long' : 'short'; return `Count the holes: ${cols} along a ${top} edge and ${rows} along a ${side} edge. Put a ${top} edge at the top and make a small pen mark there. All steps use this direction. If you count something else, stop.`; })(), [data.board]),
        act('Solder safely', 'The tip of the iron burns you immediately. Keep it in its stand. Open a window and wear glasses. Wash your hands when you are finished.'),
        meterStep(), ...preTests(),
      ]],
      ['Solder the parts, low ones first', puts],
      ['Ground wires, on the back', of('g').map((s, i) => i ? s : { ...s, b: 'Turn the board over like a page. ' + s.b, why: 'First turn the board over like a page. Bend each wire as in the picture, so that it covers no point that you still need. ' + s.why })],
      ['Signal wires', of('s')], ['Power wires', of('p')],
      ['Check before you add power', [
        ...supply, ...batBeep, ...tests.map(s => beep(s.t, s.a, s.b, s.say, s.res == 'apart' ? APART() : s.res, !(OFF_PT[s.a] || OFF_PT[s.b]))),
        ...(rowsOf.length ? [act('Pins next to each other', 'Touch each socket pin and the pin next to it with the meter.', rowsOf.map(o => o.id), { under: true, res: [['No beep', 'ok', 'The two pins do not touch.'], ['Keeps beeping', '', 'Fine if a wire joins them. If not, remove the solder.'], ['On and off', 'stop', 'Something is loose. Find it.']] })] : []),
      ]],
      ...(offParts.length ? [
        ['External parts', offSteps],
        ['External ground wires', ofExt('g')],
        ['External signal wires', ofExt('s')],
        ['External power wires', ofExt('p')],
        ...(extSupply.length ? [['Check the whole assembly', extSupply]] : []),
      ] : []),
      ...data.stages.map(s => [s.name, s.try.filter(x => here(x.only)).map(given)]),
    ].filter(g => g[1].length);
  }

  // ---- What it needs, and where each part is in the picture
  const obj = {}, needs = {}; for (const o of all) (obj[o.part] ||= []).push(o.id);
  for (const [part, l] of Object.entries(obj)) {
    const f = padsOf(part);
    needs[part] = f?.row ? stripsNeeded(l.map(i => cast[i].n || 1), f.row, f.cutLoss || 0) : l.reduce((s, i) => s + (cast[i].n || 1), 0);
  }
  obj[data.board] = [data.board]; needs[data.board] = 1;
  if (data.wire) { needs[data.wire] = 1; Object.defineProperty(obj, data.wire, { get: () => pr.wires().filter(w => !w.bare && (!w.off || w.k == 'wire')).map(w => w.id), enumerable: true }); }
  const baseExt = extWires(variants[0]);
  for (const k of ['mm', 'mf', 'ff']) {
    const n = baseExt.filter(w => w.k == k).length;
    if (n) { needs[k] = n; Object.defineProperty(obj, k, { get: () => pr.wires().filter(w => w.k == k).map(w => w.id), enumerable: true }); }
  }
  const [bw, bh] = board.size;
  let bx0 = -bw / 2 - 9, by0 = -bh / 2 - 4, bx1 = bw / 2 + 15, by1 = bh / 2 + 4;
  for (const o of offParts) {
    const p = plan.place[o.id];
    if (p?.off) { const [w, h] = p.size || o.f.size || [20, 14]; bx0 = Math.min(bx0, p.off[0] - 6); by0 = Math.min(by0, p.off[1] - 6); bx1 = Math.max(bx1, p.off[0] + w + 6); by1 = Math.max(by1, p.off[1] + h + 6); }
  }
  const box = [bx0, by0, bx1 - bx0, by1 - by0].map(v => +v.toFixed(1)), pr = {
    made: 1, solder: 1, two: 1, id: data.id, name: data.name, goal: data.goal, get saved() { return fill(data.about || ''); }, ...(data.code && { program: data.code }), data, plan, cast, board, box, base: [data.board], obj, needs: Object.entries(needs), part: Object.fromEntries(all.map(o => [o.id, o.part])), AT, OFF_PT, rowsOf, loose: {},
    ...(data.variants && { variants: data.variants.map(v => ({ ...v, get on() { return things(v.on); } })) }), wires, steps, show, wrong, legSay, from, mm, judge,
    point: k => { const [x, y] = mm(k); return [ST.side ? 2 * box[0] + box[2] - x : x, y]; }, path: w => w.off ? [mm(w.a), mm(w.b)] : softPath(w.path), // The way of a wire on the back, as points in millimeters. 3D and flat use the same one
    checks() {
      const W = pr.wires(), J = judge(W), E = solderElectric({ all, cast, netOf: k => netOf(k), legSay, wire: P[data.wire] }), kind = k => E.filter(c => c[0] == k).map(c => c.with(3, c[3].flatMap(q => q.includes('.') ? W.filter(w => [w.a, w.b].includes(q)).map(w => w.id) : [q]))), wrong = J.bad.length || kind('stop').length;
      const open = [], addOpen = (k, t, b, id, s) => { const was = open.find(c => c[1] == t); if (was) { if (!was[3].includes(id)) was[3].push(id); } else open.push(s !== undefined ? [k, t, b, [id], s] : [k, t, b, [id]]); };
      for (const o of [...all, ...(P[data.board] ? [{ id: data.board, part: data.board, p: P[data.board] }] : [])]) if (o.p) {
        for (const [k, t, b, s] of o.p.fit?.checks || []) addOpen(k, t, b, o.id, typeof s == 'string' ? s : srcRows(o.part, s));
        if (o.p.unsure) addOpen('check', `Nobody has checked your ${o.p.name.split(',')[0]}`, 'Your agent has not compared your own part with the maker’s page. Read what is printed on it, and look at its legs. If anything differs from this plan, stop and tell your agent.', o.id);
        for (const c of o.p.check || []) addOpen('check', c.title, c.say, o.id, c.src !== undefined ? srcRows(o.part, c.src) : [...new Set(srcKeys(o))].slice(0, 1).join(' '));
      }
      // Physical contact checks for off-board wires
      const extChecks = [], jumperHits = {};
      for (const w of W.filter(x => x.off)) {
        const ca = contactOf(w.a), cb = contactOf(w.b);
        if (PLUGGABLE.has(ca) != PLUGGABLE.has(cb)) extChecks.push(['check', 'Wire mixes a plug and a bare end', `One end of ${w.t} is a plug contact and the other is bare. Add a header or socket on the board, or strip and solder one end.`, [w.id]]);
        if (w.k != 'wire') for (const end of [w.a, w.b]) if (PLUGGABLE.has(contactOf(end))) (jumperHits[end] ||= []).push(w.id);
      }
      for (const [end, ids] of Object.entries(jumperHits)) if (ids.length > 1) extChecks.push(['check', 'Two jumper wires share one contact', `${cap0(frontSay(end))} has ${ids.length} jumper wires. One pin or socket holds one jumper wire. Add another header pin, or join these wires on the board.`, ids]);
      const l = [...stops(W, J), ...kind('stop'), ...kind('check'), ...extChecks, ...open.filter(c => c[0] == 'check'), ...(data.checks || []).filter(c => here(c[5])).map(([k, t, b, on, s]) => [k, t, fill(b), things(on), src(s)]), ...(wrong ? [] : [
        ['none', 'No wire covers a point that you need', 'Pinbin measured the way of every wire. No solder point gets more than two wires.', null],
        ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. Solder on your real board still can, so do the beep tests.', W.filter(w => w.job != 's').map(w => w.id)], ...kind('none'), ...open.filter(c => c[0] == 'none'),
      ])], rank = c => ['stop', 'check', 'none'].indexOf(c[0]);
      return colorChecks(pr, l.sort((a, b) => rank(a) - rank(b))); // The sort keeps the order inside each kind
    },
    help: () => (data.help || []).map(([t, b, on]) => [t, fill(b), things(on)]),
    seenFromBack: () => !!ST.side, flat: (on, gone) => flatBoard(pr, on, gone),
  };
  return pr;
}
