// From the data of a project on a board for solder to everything on its page: wires, steps, checks, help and drawings. No project is named here.
// The data says which parts there are, what connects to what, and what the person does after soldering. The layout says where each part stands and which way each wire takes on the back.
// A hole is [column, row], seen from the side with the parts. A point is a part and its leg, such as screen.VCC. The middle of the board is 0, 0, in millimeters.
import { ST } from '../state.js';
import { DesignError, BLACK, BLUE, BROWN, COLORS, GREEN, GRAY, KINDS, ORANGE, P, PURPLE, RED, WHITE, YEL, asBuilt, cap0, colorChecks, slug, wireKey } from './core.js';
import { APART, act, projectStep, feedNets, meterStep, stepTitle, withExtraSteps } from './steps.js';
import { FIT, legsAt, lieOf, stripes } from './fit.js';
import { footprint } from './own-shape.js';
import { applies, projectWarnings } from './limits.js';
import { solderElectric } from './solder-electric.js';
import { PLAIN, bodyBoxOf, canOverlap, hits, hitsRow, offPadsOf, padsOf, powerName, rowPins, spansOf } from './solder-fit.js';
import { SRC, rowsOf as srcRows, srcKeys } from './sources.js';
import { SOLDER, softPath, solderCheck } from './solder.js';
import { flatBoard } from './solder-drawing.js';

const SIGNAL = [BLUE, YEL, GREEN, WHITE, BROWN, ORANGE, PURPLE, GRAY], ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const ord = j => ORDER[j] || (() => { const n = j + 1, r = n % 100; return n + (r >= 11 && r <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')); })();
const JOB = { ground: 'g', power: 'p' }, holes = (n, w) => `${n} ${n == 1 ? 'hole' : 'holes'} ${w}`, SIDES = [['left', 'right'], ['upper', 'lower']];
const PLUGGABLE = new Set(['pin', 'socket']);
const sharedPlug = (point, net) => `${point} on ${net} has room for only one plug. Add a header row with a separate pin for each cable. Join those pins on the board`;

// At most 40 pieces of 80 holes. Charge each piece for one cut and give the last cut back.
// Try the smallest possible number first. Equal free lengths are interchangeable.
export function stripsNeeded(lens, row, loss = 0) {
  const size = row + loss, pieces = lens.map(n => n + loss).sort((a, b) => b - a);
  const total = pieces.reduce((a, b) => a + b, 0), seen = new Set();
  function fits(i, free) {
    if (i == pieces.length) return true;
    const key = i + ':' + free.join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    for (let j = 0; j < free.length; j++) {
      if (free[j] < pieces[i] || free[j] == free[j - 1]) continue;
      const next = free.slice();
      next[j] -= pieces[i];
      if (fits(i + 1, next.sort((a, b) => a - b))) return true;
      if (free[j] == pieces[i]) break;
    }
    return false;
  }
  for (let n = Math.ceil(total / size); n < pieces.length; n++) if (fits(0, Array(n).fill(size))) return n;
  return pieces.length;
}

const wireKindOf = (ca, cb) => {
  if (ca == 'socket' && cb == 'socket') return 'mm';
  if (ca == 'pin' && cb == 'pin') return 'ff';
  if (ca == 'pin' && cb == 'socket' || ca == 'socket' && cb == 'pin') return 'mf';
  return undefined;
};

// Build deterministic front-side cables between physical units (boards and independent external contacts) for one variant
export function planCables(data, cast, place, boardsAt, v = (data.variants || [{ id: 'all' }])[0], wires = []) {
  const multi = !!data.boards, all = Object.values(cast), offParts = all.filter(o => o.off);
  if (!offParts.length && !multi) return [];
  const boardList = multi
    ? Object.entries(data.boards).map(([id, b]) => ({ id, spec: padsOf(b.part).board, at: boardsAt?.[id]?.at || [0, 0] })).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
    : [{ id: data.board, spec: padsOf(data.board).board, at: [0, 0] }];
  const boardMap = Object.fromEntries(boardList.map(b => [b.id, b])), XYOf = Object.fromEntries(boardList.map(b => [b.id, solderCheck(b.spec).XY]));
  const AT = {}, OFF_PT = {};
  for (const o of all) {
    if (o.in) continue;
    const at = place[o.id];
    if (o.off) {
      if (!at?.off) continue;
      for (const [n] of o.f.legs || []) { const rel = o.f.pins?.[n] || [0, 0]; OFF_PT[`${o.id}.${n}`] = [+(at.off[0] + rel[0]).toFixed(2), +(at.off[1] + rel[1]).toFixed(2)]; }
    } else if (at && !at.mm && o.f.legs && !o.seatRow) {
      for (const [n, x, y] of legsAt(o.f, at)) AT[`${o.id}.${n}`] = [x, y];
    }
  }
  const split = k => { const i = k.indexOf('.'); return [cast[k.slice(0, i)], k.slice(i + 1)]; };
  const deskMm = k => {
    if (OFF_PT[k]) return OFF_PT[k];
    const bid = split(k)[0].boardId, [x, y] = XYOf[bid](AT[k]), [dx, dy] = boardMap[bid].at;
    return [+(x + dx).toFixed(2), +(y + dy).toFixed(2)];
  };
  const netOf = k => { const [o, n] = split(k); return v.legs && k in v.legs ? v.legs[k] : o.legs[n]; };
  const jobOf = net => net == 'GND' ? 'g' : JOB[data.nets?.[net]?.job] || 's';
  const brain = all.find(o => o.f.supply);
  const nets = {};
  for (const k of [...Object.keys(AT), ...Object.keys(OFF_PT)]) { const n = netOf(k); if (n) (nets[n] ||= []).push(k); }
  // Physical group of a contact: on-board pads on one board are wired together; external pins are grouped ONLY if tied internally by `same`
  const groupOf = k => {
    const [o, leg] = split(k);
    if (!OFF_PT[k]) return `b:${o.boardId}`;
    const gi = (o.f.same || []).findIndex(g => g.includes(leg));
    return gi >= 0 ? `p:${o.id}:s${gi}` : `p:${o.id}:${leg}`;
  };
  const isMainGroup = u => brain && (brain.off ? u.startsWith(`p:${brain.id}:`) : u == `b:${brain.boardId}`);
  const rankPt = k => { const o = split(k)[0]; return o.f.row ? 0 : PLUGGABLE.has(o.contact) ? 1 : 2; };
  const groupRank = u => isMainGroup(u) ? 0 : u.startsWith('b:') ? 1 : 2;
  const out = [], used = {}, soldered = {};
  const count = k => { soldered[k] = (soldered[k] || 0) + 1; };
  for (const w of wires) { count(w.a); count(w.b); }
  // A row has a solder joint on the back and one plug on the front.
  // A cable with only one plug uses a solder point only at its other end.
  const room = k => {
    const o = split(k)[0];
    if (PLUGGABLE.has(o.contact)) return used[k] ? 0 : 1;
    return o.off ? Infinity : Math.max(0, boardMap[o.boardId].spec.most - (soldered[k] || 0));
  };
  const capacity = pts => pts.reduce((sum, k) => sum + room(k), 0);
  const freePins = pts => pts.filter(k => rankPt(k) < 2 && !used[k]).length;
  for (const job of ['g', 's', 'p']) for (const [net, pts] of Object.entries(nets)) {
    if (jobOf(net) != job) continue;
    const byGrp = {};
    for (const k of pts) (byGrp[groupOf(k)] ||= []).push(k);
    const groups = Object.keys(byGrp);
    if (groups.length < 2) continue;
    groups.sort((x, y) => groupRank(x) - groupRank(y) || freePins(byGrp[y]) - freePins(byGrp[x]));
    const joined = [groups[0]], todo = groups.slice(1);
    while (todo.length) {
      // A group with one free end cannot pass the connection on. Leave
      // those groups until the boards and other branches are connected.
      const next = todo.findIndex(u => capacity(byGrp[u]) > 1);
      const [uB] = todo.splice(Math.max(0, next), 1);
      const available = joined.filter(u => capacity(byGrp[u]));
      // A legacy drawing can lack a cable list. Keep it readable even
      // when full. wrong() refuses a new plan at the overloaded point.
      const pool = available.length ? available : joined;
      const boards = pool.filter(u => u.startsWith('b:'));
      const ends = groups => {
        const points = groups.flatMap(u => byGrp[u]), free = points.filter(room);
        return free.length ? free : points;
      };
      const left = ends(boards.length ? boards : pool), right = ends([uB]);
      let best = null;
      for (const a of left) for (const b of right) {
        const score = (rankPt(a) + rankPt(b)) * 1e5 + ((used[a] || 0) + (used[b] || 0)) * 1e4
          + Math.hypot(deskMm(a)[0] - deskMm(b)[0], deskMm(a)[1] - deskMm(b)[1]) - (isMainGroup(groupOf(a)) ? 1 : 0);
        if (!best || score < best[0]) best = [score, a, b];
      }
      const [, pA, pB] = best;
      for (const k of [pA, pB]) {
        used[k] = (used[k] || 0) + 1;
        if (!PLUGGABLE.has(split(k)[0].contact)) count(k);
      }
      const [a, b] = split(pB)[0] == brain ? [pB, pA] : [pA, pB];
      const k = wireKindOf(split(a)[0].contact, split(b)[0].contact);
      out.push({ net, a, b, ...(k && { k }), ...(!OFF_PT[a] && !OFF_PT[b] && { inter: 1 }) });
      joined.push(uB);
    }
  }
  return out;
}

// The parts of a project, with what Pinbin knows about how they sit on the board. First the ones that you solder, in that order.
export function solderCast(data) {
  const first = (data.solder || []).flatMap(s => s.on), rank = id => first.includes(id) ? first.indexOf(id) : 99, multi = !!data.boards;
  return Object.fromEntries(Object.entries(data.with).sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : 1)).map(([id, o]) => {
    const p = P[o.part], f0 = o.beside ? offPadsOf(o.part) : padsOf(o.part);
    if (!p) throw Error('No record of ' + o.part);
    if (!f0) throw Error(`Pinbin does not know how ${o.part} sits on a board for solder`);
    const f = f0.row ? { ...f0, legs: Array.from({ length: o.n }, (_, i) => [String(i + 1), i, 0]), ...(o.beside && rowPins(o.n)) } : f0;
    const seatRow = !!(f.row && !Object.keys(o.legs || {}).length);
    // A mounted leg ends in a joint. Only a connector row has a free face.
    const contact = f.row ? f.contact || 'socket' : o.beside ? f.contact : 'pad';
    const boardId = o.beside || o.in ? null : (multi ? o.board || (o.plug && data.with[o.plug]?.board) : data.board);
    return [id, { legs: {}, ...o, id, p, f, off: !!o.beside, seatRow, contact, boardId, me: o.me || f.me }];
  }));
}

// An extra wire at a pad and a redundant loop have different remedies.
export function wireFault([kind, point, wire], cast, variant) {
  if (kind != 'too many wires' || wire) return `${kind}: ${[point, wire].filter(Boolean).join(', ')}`;
  const net = k => {
    const [id, leg] = k.split('.');
    return variant.legs && k in variant.legs ? variant.legs[k] : cast[id].legs[leg];
  };
  const main = Object.values(cast).find(o => o.f.supply);
  if (net(point) == 'GND' && main) {
    const spare = (main.f.gndPins || FIT[main.part]?.hubs?.GND || [])
      .map(pin => main.id + '.' + pin).filter(k => !net(k));
    if (spare.length) return `too many wires at ${point}. Add ${spare.join(' and ')} to GND in the design. Plan again to split the ground wires between the pins`;
  }
  return `too many wires at ${point}. Split the wires between more solder points on the same connection`;
}

function wornChecks() {
  return [
    ['check', 'Battery protection', "The battery needs its own protection circuit. Read the maker’s page or check it with your agent. If you cannot confirm this, use a different battery with proof of protection. Even a protected battery can burn your skin.", null],
    ['check', 'Case and skin', 'Use a hard, closed case with no metal parts inside. Keep the battery and all solder inside. Do not put pressure on the battery, bend it or make a hole in it. No metal from the circuit may touch your skin.', null],
    ['check', 'Charging and USB', 'Take it off before you charge it or connect USB. Never wear it while it charges or while a USB cable is in it. Stay with it while it charges.', null],
    ['check', 'When to take it off', 'Take it off immediately if it feels warm, swells, gets wet or smells. Do not touch a hot or swollen battery. Do not sleep with it on. Nobody has checked this on a person.', null],
  ];
}

export function makeSolder(data, plan) {
  const multi = !!data.boards;
  const boardParts = multi ? Object.values(data.boards).map(b => b.part) : [data.board];
  for (const p of [...boardParts, data.wire]) if (p && !P[p]) throw Error('No record of ' + p);
  const cast = solderCast(data), all = Object.values(cast);
  const boardList = multi
    ? Object.entries(data.boards).map(([id, b]) => ({ id, part: b.part, name: b.name, spec: padsOf(b.part).board, at: plan.boards?.[id]?.at || [0, 0] })).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
    : [{ id: data.board, part: data.board, name: P[data.board].name.split(',')[0], spec: padsOf(data.board).board, at: [0, 0] }];
  const boardMap = Object.fromEntries(boardList.map(b => [b.id, b]));
  const XYOf = Object.fromEntries(boardList.map(b => [b.id, solderCheck(b.spec).XY]));
  const scope = () => multi ? (ST.board?.[data.id] && boardMap[ST.board[data.id]] ? ST.board[data.id] : 'all') : data.board;
  const shiftOf = bid => multi && scope() == 'all' ? (boardMap[bid]?.at || [0, 0]) : [0, 0];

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
  const split = k => { const i = k.indexOf('.'); return [cast[k.slice(0, i)], k.slice(i + 1)]; };
  const holeOf = k => Array.isArray(k) ? k : AT[k];
  const localMm = (k, bid) => {
    if (Array.isArray(k)) return XYOf[bid || (scope() != 'all' ? scope() : boardList[0].id)](k);
    if (AT[k]) return XYOf[split(k)[0].boardId](AT[k]);
    return OFF_PT[k];
  };
  const deskMm = k => {
    if (OFF_PT[k]) return OFF_PT[k];
    const bid = split(k)[0].boardId, [x, y] = XYOf[bid](AT[k]), [dx, dy] = boardMap[bid].at;
    return [+(x + dx).toFixed(2), +(y + dy).toFixed(2)];
  };
  const mm = (k, bid) => {
    if (Array.isArray(k)) { const b = bid || (scope() != 'all' ? scope() : boardList[0].id), [x, y] = XYOf[b](k), [dx, dy] = shiftOf(b); return [+(x + dx).toFixed(2), +(y + dy).toFixed(2)]; }
    if (AT[k]) { const b = split(k)[0].boardId, [x, y] = XYOf[b](AT[k]), [dx, dy] = shiftOf(b); return [+(x + dx).toFixed(2), +(y + dy).toFixed(2)]; }
    return OFF_PT[k];
  };
  for (const [k, l] of Object.entries(data.sources || {})) SRC[`${data.id}/${k}`] = Object.assign([...l], { own: 1 }); // own: it stays when the records change
  const src = keys => keys && keys.split(' ').map(k => data.sources?.[k] ? `${data.id}/${k}` : k).join(' ');

  // ---- Variants. Each one can send a leg somewhere else.
  const variants = data.variants || [{ id: 'all' }], now = () => variants.find(v => v.id == ST.v?.[data.id]) || variants[0], here = x => !x || x == now().id;
  const netOf = (k, v = now()) => { const [o, n] = split(k); return v.legs && k in v.legs ? v.legs[k] : o.legs[n]; };
  const boardNetsNow = (v = now(), bid = null) => { const l = {}; for (const k of Object.keys(AT)) if (!bid || split(k)[0].boardId == bid) { const n = netOf(k, v); if (n) (l[n] ||= []).push(k); } return l; };
  const allNetsNow = (v = now()) => { const l = {}; for (const k of ALL_KEYS) { const n = netOf(k, v); if (n) (l[n] ||= []).push(k); } return l; };
  const jobOf = net => net == 'GND' ? 'g' : JOB[data.nets?.[net]?.job] || 's', brain = all.find(o => o.f.supply), pinOf = net => { const k = ALL_KEYS.find(q => split(q)[0] == brain && netOf(q) == net); return k ? split(k)[1] : undefined; };

  // ---- Names. Left and right swap when the board lies on its face, so a leg has a name for each side. bk: seen from the back.
  const flipped = (c, bk, bid) => bk ? boardMap[bid].spec.cols + 1 - c : c;
  const lineOf = o => { // Parts with long legs that stand in one row, one after the other. A person sees them as one line
    const row = q => { const l = q.f.legs.map(([n]) => AT[`${q.id}.${n}`]); return l.every(h => h && h[1] == l[0][1]) && l[0][1]; }, y = !o.off && o.f.bends && row(o); return y ? all.filter(q => !q.off && q.boardId == o.boardId && q.f.bends && row(q) === y).flatMap(q => q.f.legs.map(([n]) => `${q.id}.${n}`)).sort((a, b) => AT[a][0] - AT[b][0]) : [];
  };
  const placeSay = (o, k, bk) => { // The name of a leg that looks like the others: from where it is
    const l = o.f.legs.map(([n]) => `${o.id}.${n}`), across = AT[l[0]][1] == AT[l[1]][1], v = q => across ? flipped(AT[q][0], bk, o.boardId) : AT[q][1], i = l.sort((a, b) => v(a) - v(b)).indexOf(k);
    return l.length == 3 ? (across ? ['left', 'middle', 'right'] : ['top', 'middle', 'bottom'])[i] : SIDES[+!across][i];
  };
  const first = (o, bk) => flipped(AT[`${o.id}.${o.f.legs[0][0]}`][0], bk, o.boardId);
  const about = (o, bk) => { const t = bk ? o.by : o.for; return t ? ' ' + t.replace(/\{side (\w+)\}/, (_, id) => first(o, bk) < first(cast[id], bk) ? 'left' : 'right') : ''; }; // While the parts go in, the job of a part says more than its place, because its neighbors are not there yet
  // Match placement order, even when the order of the project fields differs.
  // Keep titles and build marks independent of the text at a wire end.
  const puts = boardList.flatMap(b => (data.solder || []).filter(s => cast[s.on[0]]?.boardId == b.id));
  const ordered = [...puts.flatMap(s => s.on.map(id => cast[id])), ...all.filter(o => o.off)];
  const endNames = new Map(), resistor = o => o.p.fit?.ohm && FIT[o.part];
  const title = o => o.name || o.p.name.split(',')[0];
  for (const o of ordered) {
    const peers = ordered.filter(q => q.me == o.me);
    const r = resistor(o);
    if (peers.length < 2 && !r) continue;
    if (o.by && o.for) continue; // Both sides already have a description.
    const put = puts.find(s => s.on.includes(o.id));
    // A single authored step can describe a whole line by position.
    if ((!plan.individualMounts || put?.b) && put?.on.length > 1 && peers.every(q => put.on.includes(q.id))) continue;
    const same = peers.filter(q => slug(title(q)) == slug(title(o)));
    const label = title(o) + (same.length > 1 ? ' ' + (same.indexOf(o) + 1) : '');
    endNames.set(o, r ? (peers.length > 1 || o.name ? `${label} (${r.me})` : r.me) : label);
  }
  const named = o => endNames.get(o) || o.me;
  function legSay(k, bk, original = false) {
    const [o, n] = split(k), who = original ? o.me : named(o), say = o.f.say?.[n] || (!original && FIT[o.part]?.say?.[n]);
    if (o.off) return `${say || n} of ${who}`;
    if (o.f.row) return `${o.f.say?.[n] || (o.contact == 'socket' ? `hole ${n}` : `pin ${n}`)} of ${who}`;
    const l = lineOf(o);
    if (l.length > 2 && (original || !endNames.has(o))) { const i = bk ? l.length - 1 - l.indexOf(k) : l.indexOf(k), j = Math.min(i, l.length - 1 - i), side = i == j ? 'left' : 'right'; return j ? `the ${ord(j)} resistor leg from the ${side}` : `the resistor leg at the ${side} end`; }
    return o.f.plain ? `the ${placeSay(o, k, bk)} leg of ${who}${about(o, bk)}` : `${say || n} of ${who}`;
  }
  // Finding a hole without letters: from a known hole, a person counts to this one. have: the parts that are on this board already.
  function from(k, bk, have, bid = !Array.isArray(k) ? split(k)[0].boardId : boardList[0].id) {
    const { cols, rows } = boardMap[bid].spec;
    const t = holeOf(k), vc = c => flipped(c, bk, bid), leg = !Array.isArray(k) && !split(k)[0].f.seat && !split(k)[0].f.row && have.includes(split(k)[0].id) && legSay(k, bk); if (leg) return { say: leg };
    for (const o of all.filter(q => q.f.row && q.boardId == bid)) if (have.includes(o.id) && o.holes) {
      const vert = o.holes.length > 1 && o.holes[0][0] == o.holes.at(-1)[0];
      const l = [...o.holes].sort((a, b) => vert ? a[1] - b[1] : vc(a[0]) - vc(b[0])), i = l.findIndex(h => String(h) == String(t)), j = Math.min(i, l.length - 1 - i);
      if (i >= 0) return { say: l.length % 2 && j == (l.length - 1) / 2 ? `the middle hole of ${named(o)}` : `the ${ord(j)} hole from the ${vert ? (i == j ? 'top' : 'bottom') : (i == j ? 'left' : 'right')} in ${named(o)}` };
    }
    const L = [[1, 1], [cols, 1], [1, rows], [cols, rows]].map(h => [h, `the ${h[1] == 1 ? 'top' : 'bottom'} ${vc(h[0]) == 1 ? 'left' : 'right'} corner hole`]);
    for (const o of all) if (!o.off && o.boardId == bid && o.f.legs && !o.f.row && !o.f.seat && have.includes(o.id)) for (const [n] of o.f.legs) L.push([AT[`${o.id}.${n}`], legSay(`${o.id}.${n}`, bk)]);
    for (const o of all.filter(q => q.f.row && q.boardId == bid && q.holes)) if (have.includes(o.id)) {
      const vert = o.holes.length > 1 && o.holes[0][0] == o.holes.at(-1)[0];
      for (const h of [o.holes[0], o.holes.at(-1)]) {
        const end = vert ? (h[1] == Math.min(...o.holes.map(q => q[1])) ? 'top' : 'bottom') : (vc(h[0]) == Math.min(...o.holes.map(q => vc(q[0]))) ? 'left' : 'right');
        L.push([h, `the ${end} end of ${named(o)}`]);
      }
    }
    const [m, n] = L.map(l => [l, Math.abs(vc(t[0]) - vc(l[0][0])) + Math.abs(t[1] - l[0][1]) + (t[0] != l[0][0] && t[1] != l[0][1] ? 2.5 : 0)]).sort((a, b) => a[1] - b[1])[0]; if (!n) return { say: m[1] };
    const dc = vc(t[0]) - vc(m[0][0]), dr = t[1] - m[0][1]; return { from: m[0], to: t, dc, dr, say: `the hole ${[dr && holes(Math.abs(dr), dr < 0 ? 'up' : 'down'), dc && holes(Math.abs(dc), dc < 0 ? 'left' : 'right')].filter(Boolean).join(' and ')} from ${m[1]}` };
  }
  const solderedOn = bid => all.filter(o => !o.off && o.boardId == bid && o.f.legs && !o.f.seat).map(o => o.id);
  const spot = k => { const bid = split(k)[0].boardId; return from(k, 1, solderedOn(bid), bid).say; };
  function located(k, back) {
    const o = split(k)[0], label = legSay(k, back);
    if (o.off) return label;
    const board = !back && multi ? ' on ' + boardMap[o.boardId].name : '';
    const place = !back && o.f.row ? label : from(k, back, solderedOn(o.boardId), o.boardId).say;
    return label + board + (place == label ? '' : ' (' + place + ')');
  }
  const endSay = k => located(k, 1), frontSay = k => located(k, 0);
  const show = k => { if (Array.isArray(k)) return ''; const [o, n] = split(k), tag = o.tag || o.f.tag, t = o.f.tags?.[n]; return tag ? tag + (t ? ' ' + t : '') : t || n; };

  // ---- Words with places in them
  const delta = (a, b) => [AT[b][0] - AT[a][0], AT[b][1] - AT[a][1]];
  function fill(t, o, at, extra = {}) { // o: the part whose legs need no name in front. at: how to find a hole at this moment
    const full = k => { const q = k.includes('.') ? k : `${o?.id}.${k}`; if (!AT[q] && !OFF_PT[q]) throw new DesignError(`${data.id}: nothing is called ${k}`); return q; };
    return t.replace(/\{([^{}]+)\}/g, (_, s) => {
      if (s in extra) return extra[s];
      if (s == 'me' && o) return o.me; if (s == 'Me' && o) return cap0(o.me);
      const [op, ...a] = s.split(' '); if (s == 'variant') return fill(now().about || ''); if (op == 'pin') { const p = pinOf(a[0]); if (!p) throw new DesignError(`${data.id}: no pin is connected to ${a[0]}`); return p; }
      if (op == 'at') { const q = full(a[0]); return OFF_PT[q] ? frontSay(q) : (at || spot)(q); } if (op == 'end') return endSay(full(a[0]));
      if (op != 'way' && op != 'next') throw new DesignError(`${data.id}: nothing is called ${s}`);
      const [dc, dr] = delta(full(a[0]), full(a[1])); if (op == 'next') return Math.abs(dc) + Math.abs(dr) == 1 ? `the hole ${dc ? `to the ${dc < 0 ? 'left' : 'right'} of` : dr < 0 ? 'above' : 'below'} it` : `the hole ${dc ? holes(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : holes(Math.abs(dr), dr < 0 ? 'up' : 'down')}`;
      return dc ? holes(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : holes(Math.abs(dr), dr < 0 ? 'up' : 'down');
    });
  }

  // ---- Off-board and inter-board cables (stored in plan.cables per variant, with fallback for legacy plans)
  const contactOf = k => split(k)[0]?.contact;
  const wireKind = (a, b) => wireKindOf(contactOf(a), contactOf(b));
  const cablesOf = (v = now()) => {
    if (!offParts.length && !multi) return [];
    const list = Array.isArray(plan.cables?.[v.id]) ? plan.cables[v.id] : planCables(data, cast, plan.place, plan.boards, v, plan.wires[v.id]);
    // A stored jumper kind can predate the mounting rule. Keep the
    // stored kind for title matching only. Check the raw value in wrong().
    return list.map(c => ({ ...c, off: 1, k: wireKind(c.a, c.b) }));
  };

  // ---- Wires. The layout says which points they join. The data can say what a wire is for: at its end, between two parts, or for the whole connection.
  const isBare = w => !w.off && (() => { const [d, e] = delta(w.a, w.b); return Math.abs(d) + Math.abs(e) == 1 && [w.a, w.b].every(k => split(k)[0].f.bends); })(); // Two long legs side by side: bend one over
  function purpose(w, a, b) {
    // The breadboard drawing can describe a rail or a particular load.
    // Only project wiring and net notes describe this soldered connection.
    const r = resistor(a) || resistor(b);
    if (r) return w.net == 'GND' ? `This connects ${r.me} to ground.` : `The resistor limits the current through its two legs.`;
    return `It joins ${legSay(w.a, w.off ? 0 : 1)} and ${legSay(w.b, w.off ? 0 : 1)}.`;
  }
  const wordsOf = (w, v) => { const a = split(w.a)[0], b = split(w.b)[0], own = v.wiring || {}, l = data.wiring || {}, n = data.nets?.[w.net]; return own[w.b] || l[`${a.id} ${b.id}`] || l[`${b.id} ${a.id}`] || l[w.b] || [n?.name || cap0((plan.namedWires ? named(b) : b.me).replace(/^the /, '')) + (b.f.plain ? '' : `, ${show(w.b)}`), n?.why || purpose(w, a, b), n?.color || n?.colour]; };
  const careful = w => { if (w.off) return ''; const [o, n] = split(w.a), g = o.f.supply?.[n] && Object.keys(AT).find(k => split(k)[0] == o && split(k)[1] == 'GND'), [d, e] = g ? delta(w.a, g) : []; return g && Math.abs(d) + Math.abs(e) == 1 ? ` Count carefully: GND is the hole next to ${n}.` : ''; };
  // A step mark must describe the same physical wire in every variant.
  // Keep the first use of a title and the existing numbers within each variant.
  const wireLists = () => {
    const used = new Map(), lists = {};
    for (const v of variants) {
      const local = plan.wires[v.id] || [];
      const list = [...local, ...cablesOf(v)].map((w, i) => {
        const [t, why, color] = wordsOf(w, v);
        const saved = plan.cables?.[v.id]?.[i - local.length];
        return { w, key: wireKey(saved ? { ...saved, off: 1 } : w), t, why, color };
      });
      for (const x of list) {
        const same = list.filter(q => slug(q.t) == slug(x.t));
        if (same.length > 1) same.forEach((q, i) => { q.t += ' ' + (i + 1); });
      }
      for (const x of list) {
        const { key } = x, base = x.t;
        let n = 1;
        x.t = stepTitle(base);
        while (used.has(slug(x.t)) && used.get(slug(x.t)) != key) x.t = stepTitle(base + ' ' + ++n);
        used.set(slug(x.t), key);
      }
      lists[v.id] = list;
    }
    return lists;
  };
  let lists;
  const drawn = () => { // As planned, before the person chose other colors
    const allRaw = (lists ||= wireLists())[now().id];
    const nets = [...new Set(allRaw.map(x => x.w.net))].filter(n => jobOf(n) == 's'), seenId = {};
    const mk = ({ w, t, why, color: c }) => {
      const job = jobOf(w.net), bare = isBare(w), plug = w.off && mixed(w), baseId = `${w.off ? 'x' : ''}${job}-${w.b}`;
      seenId[baseId] = (seenId[baseId] || 0) + 1; const id = seenId[baseId] > 1 ? `${baseId}-${seenId[baseId]}` : baseId;
      const bId = w.off ? 'all' : split(w.a)[0].boardId;
      return { ...w, id, job, ...(plug && { plug, plugEnd: plugType(plug) }), ...(multi && { board: bId }), t, why: (bare ? 'Use a piece that you cut off a resistor leg. The holes are next to each other.' + (plan.namedWires ? ' ' + fill(why) : '') : fill(why)) + careful(w), under: !w.off, c: bare ? '#c3c7ca' : COLORS[c] || (job == 'g' ? BLACK : job == 'p' ? RED : SIGNAL[nets.indexOf(w.net) % SIGNAL.length]), ...(bare && { bare: 1 }), A: w.off ? frontSay(w.a) : endSay(w.a), B: w.off ? frontSay(w.b) : endSay(w.b) };
    };
    return allRaw.map(mk);
  };
  const wires = () => asBuilt(data.id, drawn()), ends = k => pr.wires().filter(w => w.b == k).map(w => w.id);
  const things = l => (l || []).flatMap(k => k.includes('.') ? ends(k) : [k]); // A point stands for the wires that end there

  // ---- Is the layout right? This does not use the planner.
  const helped = (W, v, bid) => all.filter(o => !o.off && o.boardId == bid && o.helps && !cast[o.helps]?.off && cast[o.helps]?.boardId == bid).flatMap(o => o.f.legs.map(([n]) => { // Points that need a wire of their own between them: a capacitor and the part that it helps
    const k = `${o.id}.${n}`, l = Object.keys(AT).filter(q => split(q)[0].id == o.helps && netOf(q, v) == netOf(k, v)); return [k, l.find(q => W.some(w => [w.a, w.b].includes(k) && [w.a, w.b].includes(q))) || l[0]]; }).filter(x => x[1]));
  const judgeBoard = (W, v, bid) => {
    const bAT = Object.fromEntries(Object.entries(AT).filter(([k]) => split(k)[0].boardId == bid));
    const bw = W.filter(w => !w.off && split(w.a)[0].boardId == bid);
    const board = boardMap[bid].spec;
    const ends = {};
    for (const w of cablesOf(v)) for (const k of [w.a, w.b]) {
      if (bAT[k] && !PLUGGABLE.has(contactOf(k))) ends[k] = (ends[k] || 0) + 1;
    }
    return solderCheck({ ...board, ends, always: Object.keys(bAT), together: helped(bw, v, bid) }).judge(bw, bAT, Object.fromEntries(Object.entries(boardNetsNow(v, bid)).filter(([, l]) => l.length > 1)));
  };
  const judge = (W, v = now()) => {
    if (!multi) return judgeBoard(W, v, data.board);
    const bad = []; let crossings = 0, score = 0;
    for (const b of boardList) { const j = judgeBoard(W, v, b.id); bad.push(...j.bad); crossings += j.crossings; score += j.score; }
    return { bad, crossings, score };
  };
  const seats = () => all.filter(o => !o.off && o.f.seat).flatMap(o => o.f.legs.map(([n]) => `${o.id}.${n}`)).filter(k => !rowsOf.some(r => r.boardId == split(k)[0].boardId && r.holes.some(h => String(h) == String(AT[k])))); // A pin without a socket under it
  function wrong() { // Mistakes of the layout itself, for every variant
    const l = [], name = k => legSay(k, 1);
    if (multi) for (const o of all) if (o.boardId && plan.place[o.id]?.board != o.boardId) l.push(o.me + ' is on another board');
    if (multi) for (const b of boardList) if (!plan.boards?.[b.id]?.at) l.push(`the layout has no place for ${b.name}`);
    for (const b of boardList) {
      const boxes = [], used = {}, { cols, rows, posts } = b.spec;
      for (const [k, h] of Object.entries(AT)) if (split(k)[0].boardId == b.id) {
        if (h[0] < 1 || h[0] > cols || h[1] < 1 || h[1] > rows) l.push(`${name(k)} is outside the board`);
        if (used[h]) l.push(`${name(k)} and ${name(used[h])} are in the same hole`);
        const [px, py] = XYOf[b.id](h);
        if ((posts || []).some(q => Math.hypot(px - q[0], py - q[1]) < q[2] + SOLDER.pad - .05)) l.push(`${name(k)} hits a mounting hole`);
        used[h] = k;
      }
      for (const o of all) if (!o.off && !o.in && o.boardId == b.id && o.f.legs && !o.seatRow) {
        const at = plan.place[o.id], hs = o.f.legs.map(([n]) => AT[`${o.id}.${n}`]).filter(Boolean);
        if (o.f.turns && at && !o.f.turns.includes(at.turn || 0)) l.push(`${o.me} has an invalid turn`);
        if (o.f.legs.some(leg => leg[1] == 'n') && !spansOf(o.f).includes(at.span)) l.push(o.me + ' has an invalid leg spacing');
        if (hs.length) {
          const center = XYOf[b.id]([at.x, at.y]), box = bodyBoxOf(o, at.turn || 0, at.span).map((v, i) => v + center[i % 2]);
          for (const q of boxes) if (!canOverlap(o, q.o) && hits(box, q.box)) l.push(o.me + ' overlaps ' + q.o.me);
          boxes.push({ o, box });
        }
        if (o.edge && hs.length) {
          const ok = o.edge == 'left' ? Math.min(...hs.map(v => v[0])) == 1 : o.edge == 'right' ? Math.max(...hs.map(v => v[0])) == cols : o.edge == 'top' ? Math.min(...hs.map(v => v[1])) == 1 : Math.max(...hs.map(v => v[1])) == rows;
          if (!ok) l.push(`${o.me} is not on the ${o.edge} edge`);
        }
      }
      for (const o of rowsOf) if (o.boardId == b.id) {
        for (const h of o.holes) if (used[h] && !split(used[h])[0].f.seat) l.push(`${o.me} covers the hole of ${name(used[h])}`);
        const at = plan.place[o.id], center = XYOf[b.id]([at.x, at.y]), box = bodyBoxOf(o, at.turn || 0).map((v, i) => v + center[i % 2]);
        for (const q of boxes) if (!q.o.f.seat && hitsRow(box, q.box)) l.push(`${q.o.me} overlaps ${o.me}`); // The part in the sockets stands above its own rows
      }
    }
    for (const k of seats()) l.push(`${name(k)} has no socket under it`);
    for (const v of variants) {
      if (!plan.wires[v.id]) { l.push(`the layout has no wires for ${v.id}`); continue; }
      for (const fault of judge(plan.wires[v.id], v).bad) l.push(wireFault(fault, cast, v));
      if (multi || offParts.length) {
        const cs = plan.cables?.[v.id];
        if (!Array.isArray(cs)) { l.push(`the layout has no cables for ${v.id}`); continue; }
        const up = {}, root = x => up[x] === undefined ? x : (up[x] = root(up[x])), join = (a, b) => { a = root(a); b = root(b); if (a != b) up[a] = b; };
        for (const w of plan.wires[v.id]) join(w.a, w.b);
        for (const o of all) for (const grp of o.f.same || []) for (let i = 1; i < grp.length; i++) join(`${o.id}.${grp[0]}`, `${o.id}.${grp[i]}`);
        const occupied = new Set();
        for (const c of cs) {
          if (!((AT[c.a] || OFF_PT[c.a]) && (AT[c.b] || OFF_PT[c.b]))) { l.push(`cable endpoint missing: ${c.a} - ${c.b}`); continue; }
          if (netOf(c.a, v) != c.net || netOf(c.b, v) != c.net) { l.push(`cable does not match ${c.net}: ${c.a} - ${c.b}`); continue; }
          if (c.k !== wireKind(c.a, c.b)) { l.push(`cable kind does not match contacts: ${c.a} - ${c.b}`); continue; }
          for (const k of [c.a, c.b]) if (plugs(k)) {
            if (occupied.has(k)) l.push(sharedPlug(k, c.net));
            occupied.add(k);
          }
          join(c.a, c.b);
        }
        for (const [net, pts] of Object.entries(allNetsNow(v))) {
          if (pts.length > 1 && new Set(pts.map(root)).size > 1) l.push(`not joined across boards/external parts: ${net}`);
        }
      }
    }
    return [...new Set(l)];
  }
  const stops = (W, J) => J.bad.map(([kind, k, w]) => { const n = W.find(x => x.a + '-' + x.b == w), name = n ? `“${n.t}”` : 'A wire'; return ['stop', kind == 'covers' ? 'A wire lies over a point that you still need' : 'A wire of this plan is wrong', `${kind == 'covers' ? `${name} lies over ${legSay(k, 1)}. You cannot solder that point anymore.` : `${name} does not join what this project needs.`} Do not solder. Your agent must correct the plan first.`, n ? [n.id] : null]; });

  // ---- Steps, always in the safe order: tests without power, parts, ground, signals, power wires, beep tests, external/inter-board parts and wires, and only then what the project adds: USB first, the battery last
  const plugBat = all.find(o => o.f.power && !o.in), hasBat = all.some(o => o.f.power);
  const scopeOfList = (onIds, pts) => {
    if (!multi) return undefined;
    const bs = new Set();
    for (const id of onIds || []) { if (boardMap[id]) bs.add(id); else if (cast[id]?.boardId) bs.add(cast[id].boardId); else if (cast[id]?.off) return 'all'; }
    for (const k of pts || []) { const o = split(k)[0]; if (o?.boardId) bs.add(o.boardId); else return 'all'; }
    return bs.size == 1 ? [...bs][0] : 'all';
  };
  const given = s => act(s.t, fill(s.b), things(s.on), { ...(s.pts && { pts: s.pts }), ...(s.lift && { lift: s.lift, ...(s.lift.some(i => cast[i].f.seat) && { dip: 7.4 }) }), ...(s.side && { under: s.side == 'back' }), ...(s.off && { off: s.off }), ...(s.res && { res: s.res }), ...(s.src && { src: src(s.src) }), ...(s.copy && { copy: true }), ...(s.url && { url: s.url }), ...(multi && { board: scopeOfList(s.on, s.pts) }) }); // dip: how deep pins go into their sockets
  const beep = (t, a, b, say, res, under = true, boardId = undefined) => act(t, `${say ? say + ' ' : ''}Beep test: put one tip on ${under ? endSay(a) : frontSay(a)}. Put the other on ${under ? endSay(b) : frontSay(b)}.`, [], { pts: [a, b], under, res, ...(boardId && { board: boardId }) });
  const labelOf = o => o.name || (o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : '');
  const preTests = () => {
    const raw = all.filter(o => o.f.test).map(o => {
      const tLegs = o.f.test.legs || [], extra = tLegs.length >= 2 ? { 1: legSay(`${o.id}.${tLegs[0]}`, 0), 2: legSay(`${o.id}.${tLegs[1]}`, 0) } : {};
      const expand = t => fill(t, o, null, { ...extra, me: named(o), Me: cap0(named(o)) });
      const title = fill(o.f.test.t, o, null, tLegs.length < 2 ? {} : { 1: legSay(`${o.id}.${tLegs[0]}`, 0, true), 2: legSay(`${o.id}.${tLegs[1]}`, 0, true) });
      return { o, t: stepTitle(title), b: expand(o.test || o.f.test.b), res: o.f.test.res.map(([r, k, say]) => [expand(r), k, expand(say)]) };
    });
    for (const x of raw) {
      const g = raw.filter(y => slug(y.t) == slug(x.t));
      if (g.length < 2) continue;
      const ls = g.map(y => labelOf(y.o)), nums = ls.map(l => x.t + (/ \d+$/.exec(l)?.[0] || ''));
      if (new Set(nums.map(slug)).size == g.length && nums.every(t => slug(t).length <= 80)) g.forEach((y, i) => { y.t = nums[i]; });
      else if (ls.every(Boolean) && new Set(ls.map(slug)).size == g.length && ls.every(l => slug(`${x.t}: ${l}`).length <= 80)) g.forEach((y, i) => { y.t = `${y.t}: ${ls[i]}`; });
      else g.forEach((y, i) => { y.t = `${y.t} ${i + 1}`; });
    }
    return raw.map(x => act(x.t, x.b, [], { res: x.res, ...(x.o.f.test.t.includes('{') && { legacy: slug(x.o.f.test.t) }) }));
  };
  const holdBoardStep = b => {
    const { cols, rows, size } = b.spec, top = size[0] < size[1] ? 'short' : 'long', side = top == 'short' ? 'long' : 'short';
    const body = size[0] == size[1] ? `Count the holes: ${cols} across and ${rows} down. Make a small pen mark at the top edge. All steps use this direction. If you count something else, stop.` : `Count the holes: ${cols} along a ${top} edge and ${rows} along a ${side} edge. Put a ${top} edge at the top and make a small pen mark there. All steps use this direction. If you count something else, stop.`;
    return act(multi ? `Hold ${b.name} upright` : 'Hold the board upright', body, [b.id], { ...(multi && { board: b.id, under: false }) });
  };
  // The contact is on the part. The cable needs the opposite end.
  const plugs = k => PLUGGABLE.has(contactOf(k));
  const plugType = k => contactOf(k) == 'socket' ? 'pin' : 'socket';
  const plugAt = k => contactOf(k) == 'socket' ? `Push the pin end into the socket for ${frontSay(k)}.` : `Push the socket end onto ${frontSay(k)}.`;
  const solderAt = k => split(k)[0].off ? frontSay(k) : `the joint behind ${frontSay(k)} as seen from the front`;
  const mixed = w => plugs(w.a) != plugs(w.b) && (plugs(w.a) ? w.a : w.b);
  const plugUses = wires => {
    const hits = {};
    for (const w of wires) if (w.off) for (const k of [w.a, w.b]) if (plugs(k)) (hits[k] ||= []).push(w.id);
    return hits;
  };
  const cableStep = w => {
    const { plug } = w;
    if (plug) {
      const bare = plug == w.a ? w.b : w.a;
      return `Keep all power unplugged. Take a wire with a ${w.plugEnd} at one end and a bare end. Solder the bare end to ${solderAt(bare)}. Let the joint cool. ${plugAt(plug)}`;
    }
    if (!w.k) return `Keep all power unplugged. Solder one bare end to ${solderAt(w.a)}. Solder the other to ${solderAt(w.b)}.`;
    return `Take a ${KINDS[w.k].toLowerCase()} wire. Connect ${w.A} to ${w.B}.`;
  };
  function steps() {
    const W = pr.wires(), boardW = W.filter(w => !w.off), extW = W.filter(w => w.off), hits = plugUses(extW);
    const feeds = feedNets(all.filter(o => o != brain), (o, leg) => netOf(o.id + '.' + leg));
    const source = n => brain && `${brain.id}.${n}`;
    const supplies = Object.keys(brain?.f.supply || {});
    const switched = brain ? brain.f.legs.map(([n]) => n).filter(n => !supplies.includes(n) && feeds.has(netOf(source(n)))) : [];
    const power = new Set([...supplies, ...switched].map(n => netOf(source(n))).filter(Boolean));
    const job = w => power.has(w.net) && w.job != 'g' ? 'p' : w.job;
    const of = (j, bid = null) => boardW.filter(w => job(w) == j && (!bid || w.board == bid)).map(w => act(w.t, `Solder one end to ${w.A}. The other goes to ${w.B}. ${w.why}`, [w.id], { wire: w.id, c: w.c, why: w.why, under: true, ...(bid && { board: bid }) }));
    const ofExt = j => extW.filter(w => job(w) == j).map(w => {
      // The page shows why beside the endpoints. The agent reads the body.
      const shared = [w.a, w.b].find(k => hits[k]?.length > 1);
      const instruction = shared ? `Keep power off. See Checks for the connection at ${frontSay(shared)}.` : cableStep(w);
      const b = shared ? instruction : instruction + ' ' + w.why;
      const why = shared || !w.k ? b : w.why;
      return act(w.t, b, [w.id], { wire: w.id, c: w.c, why, under: false, ...(multi && { board: 'all' }) });
    });
    const pinAt = (h, bid) => Object.keys(AT).find(k => split(k)[0].boardId == bid && String(AT[k]) == String(h)) || h;
    const defaultPut = o => resistor(o)
      ? `Use ${named(o)}. ${stripes(o.p.fit.ohm)} ${PLAIN}`
      : o.f.plain && o.f.legs?.length == 2 ? `One leg goes into {at ${o.f.legs[0][0]}}. The other goes {way ${o.f.legs[0][0]} ${o.f.legs[1][0]}}. Either way around works.` : o.f.legs?.length ? `First read the names on it. ${o.f.legs.map(([n]) => `${n} goes into {at ${n}}`).join('. ')}.` : PLAIN;
    const putsFor = bid => {
      const have = [], list = multi ? data.solder.filter(s => cast[s.on[0]].boardId == bid) : data.solder;
      // New groups get one picture per part. A saved group keeps its single mark.
      const entries = list.flatMap(s => plan.individualMounts && s.on.length > 1 && !s.t && !s.b && !s.pts
        ? s.on.map(id => ({ on: [id], grouped: true })) : [s]);
      return entries.map(s => {
        let path = null;
        const at = k => { const q = from(k, 0, have, bid); path ||= q.from && q; return q.say; };
        const put = o => {
          const label = s.on.length > 1 ? o.name || named(o) : named(o);
          if (o.f.row) return `Solder ${label} (${o.n} holes) from ${at(o.holes[0])} to ${at(o.holes.at(-1))}.`;
          // A record can explain the orientation without specifying a hole.
          // Track the locations expanded for this part, not the words in its text.
          const names = { me: named(o), Me: cap0(named(o)) };
          let located = false;
          let text = fill(o.f.put || defaultPut(o), o, k => {
            if (split(k)[0] == o) located = true;
            return at(k);
          }, names);
          if (!located && (s.grouped || s.on.length > 1)) text += ' ' + fill(defaultPut(o), o, at, names);
          return s.on.length > 1 && !resistor(o) ? cap0(label) + '. ' + text : text;
        };
        const o = cast[s.on[0]];
        const b = s.b ? fill(s.b, o, at, { me: named(o), Me: cap0(named(o)) }) : s.on.map(id => put(cast[id])).join('\n\n');
        have.push(...s.on);
        const t = o.name || (o.f.row || o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : o.p.name.split(',')[0]);
        const title = s.t || (W.some(w => slug(w.t) == slug(t)) ? `${t} in place` : t);
        const pts = s.pts || s.on.flatMap(i => cast[i].f.row ? [pinAt(cast[i].holes[0], bid), pinAt(cast[i].holes.at(-1), bid)] : cast[i].f.legs.map(([n]) => `${i}.${n}`));
        const step = act(title, b, s.on, { pts, lift: s.on, path, under: false, ...(multi && { board: bid }) });
        return s.t ? projectStep(step) : Object.assign(step, { _auto: 1 });
      });
    };
    const putsByBoard = Object.fromEntries(boardList.map(b => [b.id, putsFor(b.id)]));
    const allPuts = Object.values(putsByBoard).flat();
    for (const s of allPuts) { if (!s._auto) continue; const g = allPuts.filter(q => q._auto && slug(q.t) == slug(s.t)); if (g.length > 1) g.forEach((q, i) => { q.t = stepTitle(q.t + ' ' + (i + 1)); }); }
    for (const s of allPuts) delete s._auto;
    const offSteps = offParts.map(o => {
      const t0 = o.name || (o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : o.p.name.split(',')[0]);
      const t = W.some(w => slug(w.t) == slug(t0)) || allPuts.some(s => slug(s.t) == slug(t0)) ? `${t0} beside the board` : t0;
      return act(t, o.f.put && !/\{(?:at|next|way) /.test(o.f.put) ? fill(o.f.put, o, null, { me: named(o), Me: cap0(named(o)) }) : `Place ${named(o)} beside the board, with all power unplugged.`, [o.id], { under: false, ...(multi && { board: 'all' }) });
    });
    for (const s of offSteps) { const g = offSteps.filter(q => slug(q.t) == slug(s.t)); if (g.length > 1) g.forEach((q, i) => { q.t = stepTitle(q.t + ' ' + (i + 1)); }); }
    const brainGnd = brain && source((brain.f.gndPins || ['GND']).find(g => netOf(source(g)) == 'GND') ||
      brain.f.legs.find(([n]) => netOf(source(n)) == 'GND')?.[0] || 'GND');
    const supplyOn = bid => brain && !brain.off && brain.boardId == bid ? Object.keys(brain.f.supply).filter(n => AT[`${brain.id}.${n}`]).map(n => { const k = `${brain.id}.${n}`; return beep(`${powerName(brain.f, n)} and ground`, k, brainGnd, '', APART(netOf(k) && ALL_KEYS.some(q => q != k && netOf(q) == netOf(k))), true, multi ? bid : undefined); }) : [];
    const assemblyTest = (n, title) => {
      const k = source(n), say = brain.off ? 'Keep power off. Leave the plugs in place. Use the metal joints on the back of the main board. Stop if you cannot reach them.' : '';
      return beep(title, k, brainGnd, say, APART(ALL_KEYS.some(q => q != k && netOf(q) == netOf(k))), !brain.off, multi ? 'all' : undefined);
    };
    const extSupply = brain && (brain.off || extW.some(w => job(w) == 'p')) ? supplies.filter(n => netOf(source(n))).map(n =>
      assemblyTest(n, `${brain.off ? '' : 'Assembly: '}${powerName(brain.f, n)} and ground`)) : [];
    const pinTests = switched.map(n => assemblyTest(n, `Switched power at ${n} and ground`));
    // A project can give its own insertion step, for example after testing
    // the empty sockets. Supply one only when this variant has none.
    const stages = data.stages.map(s => [s.name, s.try.filter(x => here(x.only)).map(x => projectStep(given(x)))]);
    const inserts = all.filter(o => !o.off && o.f.seat && !stages.some(([, steps]) => steps.some(s => s.lift?.includes(o.id)))).map(o => {
      const pins = o.f.legs.map(([n]) => o.id + '.' + n), ends = [...new Set([pins[0], pins.at(-1)])];
      const align = ends.map(k => `Line up ${legSay(k, 0)} with ${from(k, 0, solderedOn(o.boardId), o.boardId).say}.`).join(' ');
      return act(`Insert ${named(o)}`, `Keep all power unplugged. Turn the board to the front. ${align} Check every pin against the picture. Push the pins straight into the sockets. Stop if a pin does not fit.`, [o.id],
        { pts: ends, lift: [o.id], dip: 7.4, under: false, ...(multi && { board: o.boardId }) });
    });
    const tests = (data.tests || []).filter(s => here(s.only));
    const localTest = (s, bid) => !OFF_PT[s.a] && !OFF_PT[s.b] && split(s.a)[0].boardId == bid && split(s.b)[0].boardId == bid;
    const crossTests = tests.filter(s => OFF_PT[s.a] || OFF_PT[s.b] || split(s.a)[0].boardId != split(s.b)[0].boardId).map(s => projectStep(beep(s.t, s.a, s.b, s.say, s.res == 'apart' ? APART() : s.res, false, multi ? 'all' : undefined)));
    const batPair = plugBat?.plug && [`${plugBat.plug}.plus`, `${plugBat.plug}.minus`], batBoard = plugBat?.plug && cast[plugBat.plug].boardId;
    if (batPair && extW.some(w => batPair.some(k => netOf(k) == w.net))) {
      crossTests.push(beep('Assembly: battery plus and minus', ...batPair, '', APART(), false, multi ? 'all' : undefined));
    }
    const turned = new Set();
    const backWires = (job, board) => {
      const list = of(job, multi ? board.id : null);
      if (!list.length || turned.has(board.id)) return list;
      turned.add(board.id);
      const label = multi ? board.name : 'the board';
      list[0].b = `Turn ${label} over like a page. ` + list[0].b;
      list[0].why = `First turn ${label} over like a page. Bend each wire as in the picture, so that it covers no point that you still need. ` + list[0].why;
      return list;
    };
    const boardSections = !multi ? (() => {
      const bid = data.board, bTests = tests.filter(s => localTest(s, bid)), batBeep = batBoard == bid && !bTests.some(s => batPair.includes(s.a) && batPair.includes(s.b)) ? [beep('Battery plus and minus', batPair[0], batPair[1], '', APART())] : [];
      return [
        ['Solder the parts, low ones first', putsByBoard[bid]],
        ['Ground wires, on the back', backWires('g', boardList[0])],
        ['Signal wires', backWires('s', boardList[0])], ['Power wires', backWires('p', boardList[0])],
        ['Check before you add power', [
          ...supplyOn(bid), ...batBeep, ...bTests.map(s => projectStep(beep(s.t, s.a, s.b, s.say, s.res == 'apart' ? APART() : s.res, true))),
          ...(rowsOf.length ? [act('Pins next to each other', 'Touch each socket pin and the pin next to it with the meter.', rowsOf.map(o => o.id), { under: true, res: [['No beep', 'ok', 'The two pins do not touch.'], ['Keeps beeping', '', 'Fine if a wire joins them. If not, remove the solder.'], ['On and off', 'stop', 'Something is loose. Find it.']] })] : []),
        ]],
      ];
    })() : boardList.flatMap(b => {
      const bRows = rowsOf.filter(o => o.boardId == b.id);
      const bTests = tests.filter(s => localTest(s, b.id));
      const batBeep = batBoard == b.id && !bTests.some(s => batPair.includes(s.a) && batPair.includes(s.b)) ? [beep('Battery plus and minus', batPair[0], batPair[1], '', APART(), true, b.id)] : [];
      return [
        [`${b.name}: solder the parts`, putsByBoard[b.id]],
        [`${b.name}: ground wires, on the back`, backWires('g', b)],
        [`${b.name}: signal wires`, backWires('s', b)],
        [`${b.name}: power wires`, backWires('p', b)],
        [`${b.name}: check before you add power`, [
          ...supplyOn(b.id), ...batBeep, ...bTests.map(s => projectStep(beep(s.t, s.a, s.b, s.say, s.res == 'apart' ? APART() : s.res, true, b.id))),
          ...(bRows.length ? [act(`${b.name}: pins next to each other`, 'Touch each socket pin and the pin next to it with the meter.', bRows.map(o => o.id), { under: true, board: b.id, res: [['No beep', 'ok', 'The two pins do not touch.'], ['Keeps beeping', '', 'Fine if a wire joins them. If not, remove the solder.'], ['On and off', 'stop', 'Something is loose. Find it.']] })] : []),
        ]],
      ];
    });
    const wear = data.worn ? [act('Test on the desk before you wear it', 'First check that it works on battery power with USB out. Run it on the desk for several hours. Stay with it. If it does not stay cool, stop. Read the four checks before you wear it. Stop if you cannot follow them. Close the case. Only then can you wear it.')] : [];
    const mounting = [];
    const first = boardList.find(b => putsByBoard[b.id].length);
    if (first) {
      const how = act('How to solder each part', 'For each part below, put the legs through the holes from the front. Tape the part in place. Turn the board over. Solder each leg to its own metal ring. Leave room for wires at each joint. Let the joints cool. Turn the board back and remove the tape. Do not cut legs that you bend or use as wires later.', [], multi ? { board: first.id } : {});
      putsByBoard[first.id].unshift(how);
      mounting.push(how);
    }
    const extNames = multi ? (offParts.length ? ['Assembly ground wires', 'Assembly signal wires', 'Assembly power wires'] : ['Ground wires between boards', 'Signal wires between boards', 'Power wires between boards']) : ['External ground wires', 'External signal wires', 'External power wires'];
    return withExtraSteps([
      ['Get ready', [
        hasBat ? act('Keep the battery and USB away', 'You solder everything without power. Put the battery somewhere safe. The steps say when it comes in.') : act('Keep USB away', 'You solder everything without power. The steps say when the cable comes in.'),
        ...boardList.map(holdBoardStep),
        act('Solder safely', 'The tip of the iron burns you immediately. Keep it in its stand. Open a window and wear glasses. Wash your hands when you are finished.'),
        meterStep(), ...preTests(),
      ]],
      ...boardSections,
      ...(offParts.length || extW.length || crossTests.length ? [
        ...(offParts.length ? [['External parts', offSteps]] : []),
        [extNames[0], ofExt('g')],
        [extNames[1], ofExt('s')],
        [extNames[2], ofExt('p')],
        ...(extSupply.length || crossTests.length ? [['Check the whole assembly', [...extSupply, ...crossTests]]] : []),
      ] : []),
      ['Parts in sockets', inserts],
      ['Check before power', pinTests],
      ...stages,
      ['Before you wear it', wear],
    ].filter(g => g[1].length), [...inserts, ...pinTests, ...mounting, ...wear]);
  }

  // ---- What it needs, and where each part is in the picture
  const obj = {}, needs = {}; for (const o of all) (obj[o.part] ||= []).push(o.id);
  for (const [part, l] of Object.entries(obj)) {
    const f = padsOf(part);
    needs[part] = f?.row ? stripsNeeded(l.map(i => cast[i].n || 1), f.row, f.cutLoss || 0) : l.reduce((s, i) => s + (cast[i].n || 1), 0);
  }
  for (const b of boardList) { (obj[b.part] ||= []).push(b.id); needs[b.part] = (needs[b.part] || 0) + 1; }
  if (data.wire) { needs[data.wire] = 1; Object.defineProperty(obj, data.wire, { get: () => pr.wires().filter(w => !w.bare && (!w.off || !w.k)).map(w => w.id), enumerable: true }); }
  const counts = Object.fromEntries(variants.map(v => {
    const n = { ...needs };
    for (const w of cablesOf(v)) if (w.k) n[w.k] = (n[w.k] || 0) + 1;
    return [v.id, Object.entries(n)];
  }));
  for (const k of ['mm', 'mf', 'ff']) if (!(k in obj) && variants.some(v => counts[v.id].some(([id]) => id == k))) {
    Object.defineProperty(obj, k, { get: () => pr.wires().filter(w => w.k == k).map(w => w.id), enumerable: true });
  }
  const boardBox = Object.fromEntries(boardList.map(b => {
    const [bw, bh] = b.spec.size;
    return [b.id, [-bw / 2 - 9, -bh / 2 - 4, bw + 24, bh + 8].map(v => +v.toFixed(1))];
  }));
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const b of boardList) {
    const [bw, bh] = b.spec.size, [cx, cy] = b.at;
    bx0 = Math.min(bx0, cx - bw / 2 - 9); by0 = Math.min(by0, cy - bh / 2 - (multi ? 10 : 4));
    bx1 = Math.max(bx1, cx + bw / 2 + (multi ? 9 : 15)); by1 = Math.max(by1, cy + bh / 2 + 4);
  }
  for (const o of offParts) {
    const p = plan.place[o.id];
    if (p?.off) {
      const ob = o.f.offBox, [w, h] = p.size || o.f.size || [20, 14];
      const [ox0, oy0, ox1, oy1] = ob ? [p.off[0] + ob[0], p.off[1] + ob[2], p.off[0] + ob[1], p.off[1] + ob[3]] : [p.off[0], p.off[1], p.off[0] + w, p.off[1] + h];
      const d = o.p.m3?.[0] == 'data' && o.p.m3[1], out = d && footprint(d, lieOf(d, o.f)); // A socket can stand out over the edge of its board
      if (out) { bx0 = Math.min(bx0, p.off[0] + out[0] - 4); bx1 = Math.max(bx1, p.off[0] + out[1] + 4); by0 = Math.min(by0, p.off[1] + out[2] - 4); by1 = Math.max(by1, p.off[1] + out[3] + 4); }
      bx0 = Math.min(bx0, ox0 - 6); by0 = Math.min(by0, oy0 - 6); bx1 = Math.max(bx1, ox1 + 6); by1 = Math.max(by1, oy1 + 6);
    }
  }
  const allBox = [bx0, by0, bx1 - bx0, by1 - by0].map(v => +v.toFixed(1));
  const partMap = Object.fromEntries([...all.map(o => [o.id, o.part]), ...boardList.map(b => [b.id, b.part])]);
  const pr = {
    made: 1, solder: 1, get two() { return !multi || scope() != 'all'; }, id: data.id, name: data.name, goal: data.goal, get saved() { return fill(data.about || ''); }, ...(data.code && { program: data.code }), data, plan, cast,
    get board() { return boardMap[scope()]?.spec || boardList[0].spec; },
    ...(multi && { boards: boardList.map(b => ({ id: b.id, part: b.part, name: b.name, spec: b.spec, at: b.at })) }),
    scope, shiftOf,
    get box() { return !multi || scope() == 'all' ? allBox : boardBox[scope()]; },
    base: boardList.map(b => b.id), obj, get needs() { return counts[now().id]; }, part: partMap, AT, OFF_PT, rowsOf, loose: {},
    ...(data.variants && { variants: data.variants.map(v => ({ ...v, get on() { return things(v.on); } })) }), wires, steps, show, wrong, legSay, from, mm, localMm, judge,
    point: k => { const [x, y] = mm(k), b = pr.box; return [pr.seenFromBack() ? 2 * b[0] + b[2] - x : x, y]; },
    path: w => { if (w.off) return [mm(w.a), mm(w.b)]; const [dx, dy] = shiftOf(split(w.a)[0].boardId); return softPath(w.path).map(([x, y]) => [x + dx, y + dy]); }, // The way of a wire on the back, as points in millimeters. 3D and flat use the same one
    checks() {
      const W = pr.wires(), J = judge(W), E = [...projectWarnings(all, data.code, brain?.id || data.board), ...solderElectric({ all, cast, power: Object.keys(data.nets || {}).filter(n => jobOf(n) != 's'), program: data.code, netOf: k => netOf(k), legSay, wire: P[data.wire], wires: W, wireParts: { mm: P.mm, mf: P.mf, ff: P.ff } })], kind = k => E.filter(c => c[0] == k).map(c => c.with(3, c[3].flatMap(q => q.includes('.') && !W.some(w => w.id == q) ? W.filter(w => [w.a, w.b].includes(q)).map(w => w.id) : [q]))), wrong = J.bad.length || kind('stop').length;
      const open = [], addOpen = (k, t, b, id, s) => { const was = open.find(c => c[1] == t); if (was) { if (!was[3].includes(id)) was[3].push(id); } else open.push(s !== undefined ? [k, t, b, [id], s] : [k, t, b, [id]]); };
      for (const o of [...all, ...boardList.map(b => ({ id: b.id, part: b.part, p: P[b.part] }))]) if (o.p) {
        for (const [k, t, b, s, when] of FIT[o.part]?.checks || o.p.fit?.checks || []) if (applies(when, all, data.code)) addOpen(k, t, b, o.id, typeof s == 'string' ? s : srcRows(o.part, s));
        if (o.p.unsure) addOpen('check', `Nobody has checked your ${o.p.name.split(',')[0]}`, 'Your agent has not compared your own part with the maker’s page. Read what is printed on it, and look at its legs. If anything differs from this plan, stop and tell your agent.', o.id);
        for (const c of o.p.check || []) addOpen('check', c.title, c.say, o.id, c.src !== undefined ? srcRows(o.part, c.src) : [...new Set(srcKeys(o))].slice(0, 1).join(' '));
      }
      // Physical contact checks for off-board and inter-board wires
      const extChecks = [], jumperHits = plugUses(W);
      for (const w of W.filter(x => x.off)) {
        const { plug } = w;
        if (plug) extChecks.push(['check', 'Wire mixes a plug and a bare end', `For ${w.t}, get one wire with a ${w.plugEnd} end for ${frontSay(plug)} and a bare end for solder. Parts does not count this special wire. Check its current limit. Solder the bare end before you connect the plug.`, [w.id]]);
      }
      for (const [end, ids] of Object.entries(jumperHits)) if (ids.length > 1) extChecks.push(['stop', 'Two jumper wires share one contact', sharedPlug(cap0(frontSay(end)), W.find(w => w.id == ids[0]).net) + '.', ids]);
      const l = [...stops(W, J), ...kind('stop'), ...(data.worn ? wornChecks() : []), ...kind('check'), ...extChecks, ...open.filter(c => c[0] == 'check'), ...(data.checks || []).filter(c => here(c[5])).map(([k, t, b, on, s]) => [k, t, fill(b), things(on), src(s)]), ...(wrong || extChecks.some(c => c[0] == 'stop') ? [] : [
        ['none', 'No wire covers a point that you need', boardList.every(b => b.spec.most == 2) ? 'Pinbin measured the way of every wire. No solder point gets more than two wires.' : 'Each solder point is within its wire limit.', null],
        ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. Solder on your real board still can, so do the beep tests.', W.filter(w => w.job != 's').map(w => w.id)], ...kind('none'), ...open.filter(c => c[0] == 'none'),
      ])], rank = c => ['stop', 'check', 'none'].indexOf(c[0]);
      return colorChecks(pr, l.sort((a, b) => rank(a) - rank(b))); // The sort keeps the order inside each kind
    },
    help: () => (data.help || []).map(([t, b, on]) => [t, fill(b), things(on)]),
    seenFromBack: () => (!multi || scope() != 'all') && !!ST.side, flat: (on, gone) => flatBoard(pr, on, gone),
  };
  return pr;
}
