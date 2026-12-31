// From the data of a project on a board for solder to everything on its page: wires, steps, checks, help and drawings. No project is named here.
// The data says which parts there are, what connects to what, and what the person does after soldering. The layout says where each part stands and which way each wire takes on the back.
// A hole is [column, row], seen from the side with the parts. A point is a part and its leg, such as screen.VCC. The middle of the board is 0, 0, in millimeters.
import { ST } from '../state.js';
import { BLACK, BLUE, BROWN, COLORS, GREEN, GRAY, ORANGE, P, PURPLE, RED, WHITE, YEL, asBuilt, cap0, colorChecks, slug } from './core.js';
import { APART, act, meterStep } from './steps.js';
import { legsAt } from './fit.js';
import { solderElectric } from './solder-electric.js';
import { PLAIN, padsOf, powerName } from './solder-fit.js';
import { SRC, rowsOf as srcRows, srcKeys } from './sources.js';
import { softPath, solderCheck } from './solder.js';
import { flatBoard } from './solder-drawing.js';

const SIGNAL = [BLUE, YEL, GREEN, WHITE, BROWN, ORANGE, PURPLE, GRAY], ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const JOB = { ground: 'g', power: 'p' }, holes = (n, w) => `${n} ${n == 1 ? 'hole' : 'holes'} ${w}`, SIDES = [['left', 'right'], ['upper', 'lower']];

// The parts of a project, with what Pinbin knows about how they sit on the board. First the ones that you solder, in that order.
function solderCast(data) {
  const first = (data.solder || []).flatMap(s => s.on), rank = id => first.includes(id) ? first.indexOf(id) : 99;
  return Object.fromEntries(Object.entries(data.with).sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : 1)).map(([id, o]) => {
    const p = P[o.part], f = padsOf(o.part);
    if (!p) throw Error('No record of ' + o.part);
    if (!f) throw Error(`Pinbin does not know how ${o.part} sits on a board for solder`);
    return [id, { legs: {}, ...o, id, p, f: f.row ? { ...f, legs: Array.from({ length: o.n }, (_, i) => [String(i + 1), i, 0]) } : f, me: o.me || f.me }];
  }));
}

export function makeSolder(data, plan) {
  for (const p of [data.board, data.wire]) if (p && !P[p]) throw Error('No record of ' + p);
  const cast = solderCast(data), all = Object.values(cast), board = padsOf(data.board).board, { cols, rows } = board, { XY } = solderCheck(board);
  const AT = {}, rowsOf = all.filter(o => o.f.row); // AT: the hole of each leg. A row of sockets has no points of its own, because the wires go to the pins of the board that stands in it
  for (const o of all) { const at = plan.place[o.id]; if (at?.mm || !o.f.legs) continue; if (!at) throw Error(`The layout has no place for ${o.id}`); for (const [n, x, y] of legsAt(o.f, at)) { if (o.f.row) (o.holes ||= []).push([x, y]); else AT[`${o.id}.${n}`] = [x, y]; } }
  const holeOf = k => Array.isArray(k) ? k : AT[k], mm = k => XY(holeOf(k)), split = k => { const [id, n] = k.split('.'); return [cast[id], n]; };
  for (const [k, l] of Object.entries(data.sources || {})) SRC[`${data.id}/${k}`] = Object.assign([...l], { own: 1 }); // own: it stays when the records change
  const src = keys => keys && keys.split(' ').map(k => data.sources?.[k] ? `${data.id}/${k}` : k).join(' ');

  // ---- Variants. Each one can send a leg somewhere else.
  const variants = data.variants || [{ id: 'all' }], now = () => variants.find(v => v.id == ST.v?.[data.id]) || variants[0], here = x => !x || x == now().id;
  const netOf = (k, v = now()) => { const [o, n] = split(k); return v.legs && k in v.legs ? v.legs[k] : o.legs[n]; };
  const netsNow = (v = now()) => { const l = {}; for (const k of Object.keys(AT)) { const n = netOf(k, v); if (n) (l[n] ||= []).push(k); } return l; };
  const jobOf = net => net == 'GND' ? 'g' : JOB[data.nets?.[net]?.job] || 's', brain = all.find(o => o.f.supply), pinOf = net => Object.keys(AT).find(k => split(k)[0] == brain && netOf(k) == net)?.split('.')[1];

  // ---- Names. Left and right swap when the board lies on its face, so a leg has a name for each side. bk: seen from the back.
  const flipped = (c, bk) => bk ? cols + 1 - c : c;
  const lineOf = o => { // Parts with long legs that stand in one row, one after the other. A person sees them as one line
    const row = q => { const l = q.f.legs.map(([n]) => AT[`${q.id}.${n}`]); return l.every(h => h[1] == l[0][1]) && l[0][1]; }, y = o.f.bends && row(o); return y ? all.filter(q => q.f.bends && row(q) === y).flatMap(q => q.f.legs.map(([n]) => `${q.id}.${n}`)).sort((a, b) => AT[a][0] - AT[b][0]) : [];
  };
  const placeSay = (o, k, bk) => { // The name of a leg that looks like the others: from where it is
    const l = o.f.legs.map(([n]) => `${o.id}.${n}`), across = AT[l[0]][1] == AT[l[1]][1], v = q => across ? flipped(AT[q][0], bk) : AT[q][1], i = l.sort((a, b) => v(a) - v(b)).indexOf(k);
    return l.length == 3 ? (across ? ['left', 'middle', 'right'] : ['top', 'middle', 'bottom'])[i] : SIDES[+!across][i];
  };
  const first = (o, bk) => flipped(AT[`${o.id}.${o.f.legs[0][0]}`][0], bk);
  const about = (o, bk) => { const t = bk ? o.by : o.for; return t ? ' ' + t.replace(/\{side (\w+)\}/, (_, id) => first(o, bk) < first(cast[id], bk) ? 'left' : 'right') : ''; }; // While the parts go in, the job of a part says more than its place, because its neighbors are not there yet
  function legSay(k, bk) {
    const [o, n] = split(k), l = lineOf(o);
    if (l.length > 2) { const i = bk ? l.length - 1 - l.indexOf(k) : l.indexOf(k), j = Math.min(i, l.length - 1 - i), side = i == j ? 'left' : 'right'; return j ? `the ${ORDER[j]} resistor leg from the ${side}` : `the resistor leg at the ${side} end`; }
    return o.f.plain ? `the ${placeSay(o, k, bk)} leg of ${o.me}${about(o, bk)}` : `${o.f.say?.[n] || n} of ${o.me}`;
  }
  // Finding a hole without letters: from a known hole, a person counts to this one. have: the parts that are on the board already.
  function from(k, bk, have) {
    const t = holeOf(k), vc = c => flipped(c, bk), leg = !Array.isArray(k) && !split(k)[0].f.seat && have.includes(split(k)[0].id) && legSay(k, bk); if (leg) return { say: leg };
    for (const o of rowsOf) if (have.includes(o.id)) { const l = [...o.holes].sort((a, b) => vc(a[0]) - vc(b[0])), i = l.findIndex(h => String(h) == String(t)), j = Math.min(i, l.length - 1 - i); if (i >= 0) return { say: l.length % 2 && j == (l.length - 1) / 2 ? `the middle hole of ${o.me}` : `the ${ORDER[j]} hole from the ${i == j ? 'left' : 'right'} in ${o.me}` }; }
    const L = [[1, 1], [cols, 1], [1, rows], [cols, rows]].map(h => [h, `the ${h[1] == 1 ? 'top' : 'bottom'} ${vc(h[0]) == 1 ? 'left' : 'right'} corner hole`]);
    for (const o of all) if (o.f.legs && !o.f.row && !o.f.seat && have.includes(o.id)) for (const [n] of o.f.legs) L.push([AT[`${o.id}.${n}`], legSay(`${o.id}.${n}`, bk)]);
    for (const o of rowsOf) if (have.includes(o.id)) for (const h of [o.holes[0], o.holes.at(-1)]) L.push([h, `the ${vc(h[0]) == Math.min(...o.holes.map(q => vc(q[0]))) ? 'left' : 'right'} end of ${o.me}`]);
    const [m, n] = L.map(l => [l, Math.abs(vc(t[0]) - vc(l[0][0])) + Math.abs(t[1] - l[0][1]) + (t[0] != l[0][0] && t[1] != l[0][1] ? 2.5 : 0)]).sort((a, b) => a[1] - b[1])[0]; if (!n) return { say: m[1] };
    const dc = vc(t[0]) - vc(m[0][0]), dr = t[1] - m[0][1]; return { from: m[0], to: t, dc, dr, say: `the hole ${[dr && holes(Math.abs(dr), dr < 0 ? 'up' : 'down'), dc && holes(Math.abs(dc), dc < 0 ? 'left' : 'right')].filter(Boolean).join(' and ')} from ${m[1]}` };
  }
  const SOLDERED = all.filter(o => o.f.legs && !o.f.seat).map(o => o.id), spot = k => from(k, 1, SOLDERED).say, endSay = k => split(k)[0].f.seat ? `${legSay(k, 1)} (${spot(k)})` : spot(k); // The end of a wire, seen from the back
  const show = k => { if (Array.isArray(k)) return ''; const [o, n] = split(k), tag = o.tag || o.f.tag, t = o.f.tags?.[n]; return tag ? tag + (t ? ' ' + t : '') : t || n; };

  // ---- Words with places in them
  const delta = (a, b) => [AT[b][0] - AT[a][0], AT[b][1] - AT[a][1]];
  function fill(t, o, at) { // o: the part whose legs need no name in front. at: how to find a hole at this moment
    const full = k => { const q = k.includes('.') ? k : `${o?.id}.${k}`; if (!AT[q]) throw Error(`${data.id}: nothing is called ${k}`); return q; };
    return t.replace(/\{([^{}]+)\}/g, (_, s) => {
      const [op, ...a] = s.split(' '); if (s == 'variant') return fill(now().about || ''); if (op == 'pin') { const p = pinOf(a[0]); if (!p) throw Error(`${data.id}: no pin is connected to ${a[0]}`); return p; }
      if (op == 'at') return (at || spot)(full(a[0])); if (op == 'end') return endSay(full(a[0]));
      if (op != 'way' && op != 'next') throw Error(`${data.id}: nothing is called ${s}`);
      const [dc, dr] = delta(full(a[0]), full(a[1])); if (op == 'next') return Math.abs(dc) + Math.abs(dr) == 1 ? `the hole ${dc ? `to the ${dc < 0 ? 'left' : 'right'} of` : dr < 0 ? 'above' : 'below'} it` : `the hole ${dc ? holes(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : holes(Math.abs(dr), dr < 0 ? 'up' : 'down')}`;
      return dc ? holes(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : holes(Math.abs(dr), dr < 0 ? 'up' : 'down');
    });
  }

  // ---- Wires. The layout says which points they join. The data can say what a wire is for: at its end, between two parts, or for the whole connection.
  const isBare = w => { const [d, e] = delta(w.a, w.b); return Math.abs(d) + Math.abs(e) == 1 && [w.a, w.b].every(k => split(k)[0].f.bends); }; // Two long legs side by side: bend one over
  const wordsOf = w => { const a = split(w.a)[0], b = split(w.b)[0], own = now().wiring || {}, l = data.wiring || {}, n = data.nets?.[w.net]; return own[w.b] || l[`${a.id} ${b.id}`] || l[`${b.id} ${a.id}`] || l[w.b] || [n?.name || cap0(b.me.replace(/^the /, '')) + (b.f.plain ? '' : `, ${show(w.b)}`), n?.why || `It joins ${legSay(w.a, 1)} and ${legSay(w.b, 1)}.`, n?.color || n?.colour]; };
  const careful = w => { const [o, n] = split(w.a), g = o.f.supply?.[n] && Object.keys(AT).find(k => split(k)[0] == o && split(k)[1] == 'GND'), [d, e] = g ? delta(w.a, g) : []; return g && Math.abs(d) + Math.abs(e) == 1 ? ` Count carefully: GND is the hole next to ${n}.` : ''; };
  const drawn = () => { // As planned, before the person chose other colors
    const nets = [...new Set(plan.wires[now().id].map(w => w.net))].filter(n => jobOf(n) == 's'), W = plan.wires[now().id].map(w => { const job = jobOf(w.net), [t, why, c] = wordsOf(w), bare = isBare(w); return { ...w, id: `${job}-${w.b}`, job, t, why: (bare ? 'Use a piece that you cut off a resistor leg. The holes are next to each other.' : fill(why)) + careful(w), under: true, c: bare ? '#c3c7ca' : COLORS[c] || (job == 'g' ? BLACK : job == 'p' ? RED : SIGNAL[nets.indexOf(w.net) % SIGNAL.length]), ...(bare && { bare: 1 }), A: endSay(w.a), B: endSay(w.b) }; });
    for (const w of W) { const l = W.filter(v => slug(v.t) == slug(w.t)); if (l.length > 1) l.forEach((v, i) => { v.t += ' ' + (i + 1); }); } return W;
  };
  const wires = () => asBuilt(data.id, drawn()), ends = k => pr.wires().filter(w => w.b == k).map(w => w.id);
  const things = l => (l || []).flatMap(k => k.includes('.') ? ends(k) : [k]); // A point stands for the wires that end there

  // ---- Is the layout right? This does not use the planner.
  const helped = (W, v) => all.filter(o => o.helps).flatMap(o => o.f.legs.map(([n]) => { // Points that need a wire of their own between them: a capacitor and the part that it helps
    const k = `${o.id}.${n}`, l = Object.keys(AT).filter(q => split(q)[0].id == o.helps && netOf(q, v) == netOf(k, v)); return [k, l.find(q => W.some(w => [w.a, w.b].includes(k) && [w.a, w.b].includes(q))) || l[0]]; }).filter(x => x[1]));
  const judge = (W, v = now()) => solderCheck({ ...board, always: Object.keys(AT), together: helped(W, v) }).judge(W, AT, Object.fromEntries(Object.entries(netsNow(v)).filter(([, l]) => l.length > 1)));
  const seats = () => all.filter(o => o.f.seat).flatMap(o => o.f.legs.map(([n]) => `${o.id}.${n}`)).filter(k => !rowsOf.some(r => r.holes.some(h => String(h) == String(AT[k])))); // A pin without a socket under it
  function wrong() { // Mistakes of the layout itself, for every variant
    const l = [], used = {}, name = k => legSay(k, 1); for (const [k, h] of Object.entries(AT)) { if (h[0] < 1 || h[0] > cols || h[1] < 1 || h[1] > rows) l.push(`${name(k)} is outside the board`); if (used[h]) l.push(`${name(k)} and ${name(used[h])} are in the same hole`); used[h] = k; }
    for (const k of seats()) l.push(`${name(k)} has no socket under it`);
    for (const o of rowsOf) for (const h of o.holes) if (used[h] && !split(used[h])[0].f.seat) l.push(`${o.me} covers the hole of ${name(used[h])}`);
    for (const v of variants) if (!plan.wires[v.id]) l.push(`the layout has no wires for ${v.id}`); else for (const [kind, k, w] of judge(plan.wires[v.id], v).bad) l.push(`${kind}: ${[k, w].filter(Boolean).join(', ')}`);
    return [...new Set(l)];
  }
  const stops = (W, J) => J.bad.map(([kind, k, w]) => { const n = W.find(x => x.a + '-' + x.b == w), name = n ? `“${n.t}”` : 'A wire'; return ['stop', kind == 'covers' ? 'A wire lies over a point that you still need' : 'A wire of this plan is wrong', `${kind == 'covers' ? `${name} lies over ${legSay(k, 1)}. You cannot solder that point anymore.` : `${name} does not join what this project needs.`} Do not solder. Your agent must correct the plan first.`, n ? [n.id] : null]; });

  // ---- Steps, always in the safe order: tests without power, parts, ground, signals, power wires, beep tests, and only then what the project adds: USB first, the battery last
  const battery = all.find(o => o.f.power), given = s => act(s.t, fill(s.b), things(s.on), { ...(s.pts && { pts: s.pts }), ...(s.lift && { lift: s.lift, ...(s.lift.some(i => cast[i].f.seat) && { dip: 7.4 }) }), ...(s.side && { under: s.side == 'back' }), ...(s.off && { off: s.off }), ...(s.res && { res: s.res }), ...(s.src && { src: src(s.src) }) }); // dip: how deep pins go into their sockets
  const beep = (t, a, b, say, res) => act(t, `${say ? say + ' ' : ''}Beep test: put one tip on ${endSay(a)}. Put the other on ${endSay(b)}.`, [], { pts: [a, b], under: true, res });
  function steps() {
    const W = pr.wires(), have = [], of = j => W.filter(w => w.job == j).map(w => act(w.t, `Solder one end to ${w.A}. The other goes to ${w.B}. ${w.why}`, [w.id], { wire: w.id, c: w.c, why: w.why, under: true }));
    const pinAt = h => Object.keys(AT).find(k => String(AT[k]) == String(h)) || h;
    const put = s => { // Its words can count only from what is on the board already
      let path = null; const o = cast[s.on[0]], at = k => { const q = from(k, 0, have); path ||= q.from && q; return q.say; }, b = !s.b && o.f.row ? `Solder ${o.me} (${o.n} holes) from ${at(o.holes[0])} to ${at(o.holes.at(-1))}.` : fill(s.b || o.f.put || PLAIN, o, at); have.push(...s.on);
      const title = s.t || (() => { const t = o.name || (o.f.row || o.me != o.f.me ? cap0(o.me.replace(/^the /, '')) : o.p.name.split(',')[0]); return W.some(w => slug(w.t) == slug(t)) ? `${t} in place` : t; })();
      return act(title, b, s.on, { pts: s.pts || s.on.flatMap(i => cast[i].f.row ? [pinAt(cast[i].holes[0]), pinAt(cast[i].holes.at(-1))] : cast[i].f.legs.map(([n]) => `${i}.${n}`)), lift: s.on, path, under: false });
    };
    const supply = brain ? Object.keys(brain.f.supply).map(n => { const k = `${brain.id}.${n}`; return beep(`${powerName(brain.f, n)} and ground`, k, `${brain.id}.GND`, '', APART(netOf(k) && Object.keys(AT).some(q => q != k && netOf(q) == netOf(k)))); }) : []; // A pin that gives power to parts can beep one time, because they fill up
    const tests = (data.tests || []).filter(s => here(s.only)), batPair = battery?.plug && [`${battery.plug}.plus`, `${battery.plug}.minus`], batBeep = batPair && !tests.some(s => batPair.includes(s.a) && batPair.includes(s.b)) ? [beep('Battery plus and minus', batPair[0], batPair[1], '', APART())] : [];
    return [
      ['Get ready', [
        battery ? act('Keep the battery and USB away', 'You solder everything without power. Put the battery somewhere safe. The steps say when it comes in.') : act('Keep USB away', 'You solder everything without power. The steps say when the cable comes in.'),
        act('Hold the board upright', board.size[0] == board.size[1] ? `Count the holes: ${cols} across and ${rows} down. Make a small pen mark at the top edge. All steps use this direction. If you count something else, stop.` : (() => { const top = board.size[0] < board.size[1] ? 'short' : 'long', side = top == 'short' ? 'long' : 'short'; return `Count the holes: ${cols} along a ${top} edge and ${rows} along a ${side} edge. Put a ${top} edge at the top and make a small pen mark there. All steps use this direction. If you count something else, stop.`; })(), [data.board]),
        act('Solder safely', 'The tip of the iron burns you immediately. Keep it in its stand. Open a window and wear glasses. Wash your hands when you are finished.'),
        meterStep(), ...all.filter(o => o.f.test).map(o => act(o.f.test.t, o.test || o.f.test.b, [], { res: o.f.test.res })),
      ]],
      ['Solder the parts, low ones first', data.solder.map(put)],
      ['Ground wires, on the back', of('g').map((s, i) => i ? s : { ...s, b: 'Turn the board over like a page. ' + s.b, why: 'First turn the board over like a page. Bend each wire as in the picture, so that it covers no point that you still need. ' + s.why })],
      ['Signal wires', of('s')], ['Power wires', of('p')],
      ['Check before you add power', [
        ...supply, ...batBeep, ...tests.map(s => beep(s.t, s.a, s.b, s.say, s.res == 'apart' ? APART() : s.res)),
        ...(rowsOf.length ? [act('Pins next to each other', 'Touch each socket pin and the pin next to it with the meter.', rowsOf.map(o => o.id), { under: true, res: [['No beep', 'ok', 'The two pins do not touch.'], ['Keeps beeping', '', 'Fine if a wire joins them. If not, remove the solder.'], ['On and off', 'stop', 'Something is loose. Find it.']] })] : []),
      ]],
      ...data.stages.map(s => [s.name, s.try.filter(x => here(x.only)).map(given)]),
    ].filter(g => g[1].length);
  }

  // ---- What it needs, and where each part is in the picture
  const obj = {}, needs = {}; for (const o of all) (obj[o.part] ||= []).push(o.id);
  for (const [part, l] of Object.entries(obj)) { const n = l.reduce((s, i) => s + (cast[i].n || 1), 0), { row } = padsOf(part); needs[part] = row ? Math.ceil(n / row) : n; }
  obj[data.board] = [data.board]; needs[data.board] = 1;
  if (data.wire) { needs[data.wire] = 1; Object.defineProperty(obj, data.wire, { get: () => pr.wires().filter(w => !w.bare).map(w => w.id), enumerable: true }); }
  const [bw, bh] = board.size, box = [-bw / 2 - 9, -bh / 2 - 4, bw + 24, bh + 8], pr = {
    made: 1, solder: 1, two: 1, id: data.id, name: data.name, goal: data.goal, get saved() { return fill(data.about || ''); }, data, plan, cast, board, box, base: [data.board], obj, needs: Object.entries(needs), part: Object.fromEntries(all.map(o => [o.id, o.part])), AT, rowsOf, loose: {},
    ...(data.variants && { variants: data.variants.map(v => ({ ...v, get on() { return things(v.on); } })) }), wires, steps, show, wrong, legSay, from, mm, judge,
    point: k => { const [x, y] = mm(k); return [ST.side ? 2 * box[0] + box[2] - x : x, y]; }, path: w => softPath(w.path), // The way of a wire on the back, as points in millimeters. 3D and flat use the same one
    checks() {
      const W = pr.wires(), J = judge(W), E = solderElectric({ all, cast, netOf: k => netOf(k), legSay, wire: P[data.wire] }), kind = k => E.filter(c => c[0] == k).map(c => c.with(3, c[3].flatMap(q => q.includes('.') ? W.filter(w => [w.a, w.b].includes(q)).map(w => w.id) : [q]))), wrong = J.bad.length || kind('stop').length;
      const open = [], addOpen = (k, t, b, id, s) => { const was = open.find(c => c[1] == t); if (was) { if (!was[3].includes(id)) was[3].push(id); } else open.push(s !== undefined ? [k, t, b, [id], s] : [k, t, b, [id]]); };
      for (const o of [...all, ...(P[data.board] ? [{ id: data.board, part: data.board, p: P[data.board] }] : [])]) if (o.p) {
        for (const [k, t, b, s] of o.p.fit?.checks || []) addOpen(k, t, b, o.id, typeof s == 'string' ? s : srcRows(o.part, s));
        if (o.p.unsure) addOpen('check', `Nobody has checked your ${o.p.name.split(',')[0]}`, 'Your agent has not compared your own part with the maker’s page. Read what is printed on it, and look at its legs. If anything differs from this plan, stop and tell your agent.', o.id);
        for (const c of o.p.check || []) addOpen('check', c.title, c.say, o.id, c.src !== undefined ? srcRows(o.part, c.src) : [...new Set(srcKeys(o))].slice(0, 1).join(' '));
      }
      const l = [...stops(W, J), ...kind('stop'), ...kind('check'), ...open.filter(c => c[0] == 'check'), ...(data.checks || []).filter(c => here(c[5])).map(([k, t, b, on, s]) => [k, t, fill(b), things(on), src(s)]), ...(wrong ? [] : [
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
