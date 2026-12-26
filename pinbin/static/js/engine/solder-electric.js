// The electricity of a project on a board for solder: which voltage each point gets, for every position of a switch and with each button pressed. No project is named here.
// The numbers of the parts come from their records. See solder-fit.js. This uses only the connections. If the wires really make these connections is another check, judge() in solder.js.
import { and, cap0 } from './core.js';
import { powerName } from './solder-fit.js';

const ON = .97; // A pin that gets almost all of the voltage that it gives itself is on. Less than that comes from resistors that share the voltage
const V = v => `${+v.toFixed(1)} V`, uniq = l => [...new Set(l)], NO = ' Do not solder. Your agent must correct the plan first.';

// ---- What is connected, and what the person can move. Each part has ways: a resistor (ohm), a contact that closes (press, or at: a position of a switch), or a capacitor (cap), which lets nothing through.
export const waysOf = o => o.f.ways || [];
function choices(ways) { // The things that can be closed at the same time. First nothing, so the first mistake that is found has the fewest causes
  const parts = uniq(ways.filter(w => w.at).map(w => w.o)), press = ways.filter(w => w.press); let l = [[]];
  for (const o of parts) l = l.flatMap(c => [c, ...uniq(ways.filter(w => w.o == o && w.at).map(w => w.at)).map(at => [...c, ...ways.filter(w => w.o == o && w.at == at)])]);
  return l.flatMap(c => [c, ...press.map(w => [...c, w]), ...press.length > 1 ? [[...c, ...press]] : []]).sort((a, b) => a.length - b.length);
}
// The voltage of every connection when these contacts are closed. A connection without a voltage has nothing that holds it. fixed: the voltages that something gives.
function solve(closed, joined, fixed, ohms) {
  const up = {}, root = n => up[n] === undefined ? n : root(up[n]), join = (a, b) => { a = root(a); b = root(b); if (a != b) up[a] = b; };
  for (const [a, b] of [...joined, ...closed.map(w => [w.a, w.b])]) join(a, b);
  const at = {}, clash = []; for (const s of fixed(root)) { const r = root(s.net), was = at[r]; if (was && was.kind != s.kind) clash.push([was, s]); at[r] ||= s; }
  const l = ohms.map(w => ({ ...w, x: root(w.a), y: root(w.b) })).filter(w => w.x != w.y), v = Object.fromEntries(Object.entries(at).map(([r, s]) => [r, s.v])), free = [], reach = Object.keys(at);
  for (const r of reach) for (const w of l) for (const [p, q] of [[w.x, w.y], [w.y, w.x]]) if (p == r && !reach.includes(q)) { reach.push(q); free.push(q); }
  const m = free.map((n, i) => { const row = Array(free.length + 1).fill(0); for (const w of l) for (const [p, q] of [[w.x, w.y], [w.y, w.x]]) if (p == n) { row[i] += 1 / w.ohm; if (at[q]) row[free.length] += at[q].v / w.ohm; else row[free.indexOf(q)] -= 1 / w.ohm; } return row; }); // What comes in goes out again
  for (let i = 0; i < free.length; i++) for (let j = 0; j < free.length; j++) if (j != i) { const f = m[j][i] / m[i][i]; for (let k = i; k <= free.length; k++) m[j][k] -= f * m[i][k]; }
  free.forEach((n, i) => { v[n] = m[i][free.length] / m[i][i]; });
  return { closed, clash, root, of: n => v[root(n)], held: n => at[root(n)], out: n => l.reduce((s, w) => s + (w.x == root(n) ? v[w.x] - v[w.y] : w.y == root(n) ? v[w.y] - v[w.x] : 0) / w.ohm, 0) || 0 };
}

export function solderElectric({ all, cast, netOf, legSay }) {
  const L = [], stop = (t, b, on) => L.push(['stop', t, b + NO, on]), check = (t, b, on, src) => L.push(['check', t, b, on, src]), net = (o, n) => netOf(`${o.id}.${n}`), legs = o => o.f.legs.map(l => l[0]).filter(n => net(o, n)), said = new Set(), once = (k, f) => { if (!said.has(k)) { said.add(k); f(); } };
  const parts = all.filter(o => o.f.legs && !o.f.row), brain = all.find(o => o.f.supply), cell = all.find(o => o.f.power), sock = o => o && cast[o.plug], pinName = n => `Pin ${n} of ${brain.me}`, supply = n => `the ${powerName(brain.f, n)} pin of ${brain.me}`, gives = Object.keys(brain?.f.supply || {}).filter(n => net(brain, n)), ask = 'Ask your agent for the maker’s sheet before you add power.';

  // ---- Legs that go nowhere
  for (const o of parts) {
    const has = legs(o), lost = o.f.legs.map(l => l[0]).filter(n => !has.includes(n) && !o.f.free?.includes(n)), half = waysOf(o).filter(w => w.press).flatMap(w => has.includes(w.from) == has.includes(w.to) ? [] : [has.includes(w.from) ? w.to : w.from]);
    for (const n of uniq([...lost, ...half])) stop(`${cap0(o.me)} has a leg without a wire`, `The plan does not say where ${legSay(`${o.id}.${n}`, 0)} goes.`, [o.id]);
    if (!lost.length && o != brain && has.length < 2) stop(`${cap0(o.me)} does nothing here`, 'Only one of its legs has a wire. Electricity needs a way in and a way out.', [o.id]);
    if (!waysOf(o).length && !o.f.ways && !o.f.gets && o != brain) check(`Pinbin has no numbers for ${o.me}`, `Nobody has entered what this part can take, so no check covers it. ${ask}`, [o.id]);
  }
  const ways = parts.flatMap(o => waysOf(o).map(w => ({ ...w, o, a: net(o, w.from), b: net(o, w.to) }))).filter(w => w.a && w.b);
  for (const w of ways) if (w.a == w.b && !w.at) once(w.o.id, () => stop(`${cap0(w.o.me)} does nothing here`, `${cap0(legSay(`${w.o.id}.${w.from}`, 0))} and ${legSay(`${w.o.id}.${w.to}`, 0)} go to the same connection.`, [w.o.id]));

  // ---- What gives power. The battery input also gives power, because the board charges the battery there. Its minus is the ground of the board
  const end = (o, n) => sock(o) && net(sock(o), n), [plus, minus, inPlus, inMinus] = [end(cell, 'plus'), end(cell, 'minus'), end(brain, 'plus'), end(brain, 'minus')], joined = inMinus ? [[inMinus, 'GND']] : [];
  const volts = cell ? Array.isArray(cell.f.power) ? cell.f.power : [] : [brain?.f.charge, brain?.f.charge]; // Of the battery: empty and full. Without a battery in the plan: what its input gives
  const given = v => root => { const g = root('GND'), l = [{ net: 'GND', v: 0, kind: 'minus', me: 'minus' }]; for (const n of gives) l.push({ net: net(brain, n), v: brain.f.supply[n].volts, kind: n, me: supply(n), on: brain.id });
    if (inPlus) l.push({ net: inPlus, v, kind: 'cell', me: `the battery input of ${brain.me}`, on: sock(brain).id }); if (plus && minus && root(minus) == g) l.push({ net: plus, v, kind: 'cell', me: cell.me, on: sock(cell).id }); return l; };
  const ohms = ways.filter(w => w.ohm), run = (v, extra = []) => choices(ways.filter(w => w.press || w.at)).map(c => solve(c, joined, root => [...given(v)(root), ...extra], ohms)), full = run(volts[1]);

  // ---- The battery, and shortcuts from plus to minus
  if (cell) {
    const on = [cell.id, sock(cell)?.id, sock(brain)?.id].filter(Boolean), ground = full.some(s => s.root(minus) == s.root('GND'));
    if (!inPlus) stop('The battery needs a battery input', `Only a board that can charge a lithium battery can work with ${cell.me}. This plan has no wires from it to such an input.`, on);
    else if (!ground && full.some(s => s.root(plus) == s.root('GND'))) stop('The battery is the wrong way around', `Its plus goes to minus of ${brain.me}. This can break ${brain.me} and start a fire.`, on);
    else if (!ground) stop('The battery has no way back', `Its minus does not go to minus of ${brain.me}, so nothing works.`, on);
    else if (!full.some(s => s.root(plus) == s.root(inPlus))) stop(`The battery does not reach ${brain.me}`, `Its plus does not go to plus of the battery input of ${brain.me}.`, on);
  }
  const known = []; // With more closed contacts, a mistake that is known already comes again. It needs no second message
  for (const s of full) if (s.clash.length && !known.some(c => c.every(w => s.closed.includes(w))) && known.push(s.closed)) for (const [a, b] of s.clash) once([a.kind, b.kind, ...s.closed.map(w => w.o.id)].sort().join(), () => {
    const use = uniq(s.closed.map(w => w.o.me)), when = use.length ? `When you use ${and(use)}, ` : '', on = uniq([a.on, b.on, ...s.closed.map(w => w.o.id)].filter(Boolean)), to = [a, b].find(x => x.kind != 'minus'), say = t => when ? when + t : cap0(t);
    if (a.kind == 'minus' || b.kind == 'minus') stop('Plus can touch minus', say(`plus goes straight to minus, from ${to.me}. Wires can get very hot, and a fire can start.`), on);
    else stop('Two sources of power touch', say(`${a.me} touches ${b.me}. One of them can break the other.`), on);
  });
  if (L.some(l => l[0] == 'stop')) return L; // Without these, the voltages mean nothing
  if (cell && volts.length && brain.f.charge && brain.f.charge != volts[1]) stop(`${cap0(cell.me)} does not fit the battery input`, brain.f.charge > volts[1] ? `${cap0(brain.me)} charges a battery up to ${V(brain.f.charge)}, and this one is full at ${V(volts[1])}. Too much can start a fire.` : `A full one has ${V(volts[1])}, and the battery input of ${brain.me} can take ${V(brain.f.charge)}. More can break it.`, [cell.id, brain.id]);
  if (cell && !brain.f.charge) check(`Pinbin does not know how ${brain.me} charges`, `Its record does not say at how many volts it stops. A battery that gets too much can start a fire. ${ask}`, [brain.id, cell.id]);
  const dark = [...gives.some(n => !brain.f.supply[n].volts) ? [brain] : [], ...inPlus && !volts[1] ? [cell || brain] : []]; // No number, no check: say so, and do not guess
  if (dark.length) { check(`Pinbin does not know the voltage of ${and(uniq(dark.map(o => o.me)))}`, `${dark.length > 1 ? 'Their records do' : 'Its record does'} not say how many volts ${dark.length > 1 ? 'they give' : 'it gives'}. So no check covers the voltages of this project. ${ask}`, uniq(dark.map(o => o.id))); return L; }

  // ---- What each part gets
  const low = run(volts[0]), most = (l, f) => l.reduce((m, s) => { const v = f(s); return v === undefined ? m : Math.max(m ?? -Infinity, v); }, undefined), good = [], fed = [], src = o => o.f.src;
  for (const o of parts) for (const [n, lo, hi] of o.f.gets || []) {
    const [p, g] = [net(o, n), net(o, 'GND')], across = s => s.of(p) === undefined || s.of(g) === undefined ? undefined : s.of(p) - s.of(g), top = most(full, across), empty = most(low, across), best = full.find(s => across(s) == top);
    if (full.every(s => s.root(g) != s.root('GND')) && !(top < 0)) stop(`${cap0(o.me)} has no ground`, `${cap0(legSay(`${o.id}.GND`, 0))} does not go to ground, so the electricity has no way back.`, [o.id]);
    else if (top === undefined || !top) stop(`${cap0(o.me)} gets no power`, `Nothing brings power to ${legSay(`${o.id}.${n}`, 0)}.`, [o.id]);
    else if (top < 0) stop(`${cap0(o.me)} is the wrong way around`, `Plus and minus are swapped at ${o.me}. This can break it.`, [o.id]);
    else if (top > hi) stop(`${cap0(o.me)} gets too much`, `It can get ${V(top)}, and it can take ${V(hi)}. More can break it.`, [o.id]);
    else if (!best.held(p)) stop(`${cap0(o.me)} gets its power through a resistor`, 'The resistor holds too much back, so the part does not work well.', [o.id]);
    else if (empty < lo) stop(`${cap0(o.me)} gets too little`, `It can get only ${V(empty)}, and it needs ${V(lo)}.`, [o.id]);
    else { fed.push([o, best.held(p), top, empty]); const { kind } = best.held(p); if (cell && brain.f.supply[kind]?.usb) check(`${cap0(o.me)} works only with USB`, `It gets its power from ${supply(kind)}. When only the battery gives power, there is nothing on that pin.`, [o.id], brain.part); }
    for (const q of legs(o)) if (q != n && q != 'GND' && full.some(s => s.of(net(o, q)) > (s.of(p) ?? 0) + (o.f.over || 0) + 1e-9)) stop(`${cap0(o.me)} gets too much at ${q}`, `This leg can get ${V(most(full, s => s.of(net(o, q))))}. ${o.f.over ? `It can take only ${o.f.over} V more than ${o.me} gets.` : `That is more than ${o.me} gets, and its record does not say that it can take more.`}`, [`${o.id}.${q}`, o.id]);
  }
  for (const w of ways.filter(w => w.cap)) {
    const across = s => s.of(w.a) === undefined || s.of(w.b) === undefined ? undefined : s.of(w.a) - s.of(w.b), top = most(full, across), back = most(full, s => across(s) === undefined ? undefined : -across(s)), me = cap0(w.o.me);
    if (w.one && back > .01) stop(`${me} is the wrong way around`, 'Its plus leg goes to minus. It can get hot and burst.', [w.o.id]);
    else if (w.one && Math.max(top, back) > w.cap) stop(`${me} gets too much`, `It can get ${V(top)}, and it can take ${V(w.cap)}. It can burst.`, [w.o.id]);
    else if (w.one && top) good.push([`Plus goes to plus of ${w.o.me}`, `In this plan, its minus leg goes to ground. It gets ${V(top)}, and it can take ${V(w.cap)}. Solder it the same way around.`, [w.o.id]]);
  }

  // ---- The pins of the main board
  const { pin } = brain?.f || {}, pins = brain ? legs(brain).filter(n => n != 'GND' && !brain.f.supply[n]) : [], sure = pin && ['ma', 'reads', 'volts', 'most', 'low', 'high'].every(k => pin[k]) && pin.measure, seen = [...full], by = {}; for (const n of pins) (by[net(brain, n)] ||= []).push(n);
  for (const [n, l] of Object.entries(by)) {
    const on = l.map(q => `${brain.id}.${q}`), top = most(full, s => s.of(n)), near = uniq(ohms.filter(w => w.a == n || w.b == n).map(w => w.o.id)), still = full[0];
    if (l.length > 1) check(`${and(l)} touch each other`, `These pins of ${brain.me} are on the same connection. If the program sends different signals on them, ${brain.me} can break.`, on);
    if (top > pin?.most) { stop(`${pinName(l[0])} gets too much`, `It can get ${V(top)}, and it can take ${V(pin.most)}. More can break it.`, [...on, ...near]); continue; }
    if (still.held(n)) { check(`${pinName(l[0])} is on ${still.held(n).kind == 'minus' ? 'ground' : 'plus'}`, 'The program must never send a signal on this pin. That can break it.', on); continue; }
    if (!sure) continue;
    const sent = [0, pin.volts].flatMap(v => run(volts[1], [{ net: n, v, kind: 'pin' }])).filter(s => s.held(n).kind == 'pin'), flow = Math.max(...sent.map(s => Math.abs(s.out(n)) * 1000)); seen.push(...sent);
    if (flow > pin.ma) stop(`${pinName(l[0])} must give too much`, `It can be about ${Math.round(flow)} mA, and a pin of ${brain.me} can give about ${pin.ma} mA. The resistor needs more Ω.`, [...on, ...near]);
    else if (top > pin.low && top < ON * pin.volts) { // Resistors make a voltage in between, so the program must measure it
      if (!pin.measure.includes(l[0])) top < pin.high && check(`${pinName(l[0])} cannot measure`, `It gets a voltage between plus and minus here. This pin only knows on and off. Use ${and(pin.measure.slice(0, 3))} or another pin that can measure.`, on, brain.part);
      else if (top > pin.reads) check(`${pinName(l[0])} cannot measure all of it`, `It can get ${V(top)}. Above ${V(pin.reads)}, the number stays the same.`, on, pin.src);
      else good.push([`${pinName(l[0])} gets ${V(top)} at most`, `The resistors lower the voltage first. This pin can measure up to ${V(pin.reads)}, and more than ${V(pin.most)} can break it.`, [...on, ...near], pin.src]);
    }
  }

  if (pins.length && !sure) check(`Pinbin has no numbers for the pins of ${brain.me}`, `Its record does not say all that they can give and take, so no check covers them. ${ask}`, [brain.id]);

  // ---- Resistors get hot, also from a pin that gives power
  const cold = [];
  for (const w of ohms) {
    const watt = most(seen, s => s.of(w.a) === undefined || s.of(w.b) === undefined ? undefined : (s.of(w.a) - s.of(w.b)) ** 2 / w.ohm);
    if (watt > w.watt) stop(`${cap0(w.o.me)} gets too hot`, `It must take ${+watt.toPrecision(2)} W, and it can take ${w.watt} W. It needs more Ω.`, [w.o.id]);
    else if (watt && !w.watt) cold.push([w.o, watt]);
  }
  if (cold.length) check(`Pinbin does not know how hot ${and(uniq(cold.map(c => c[0].me)))} can get`, `No record says how many W ${cold.length > 1 ? 'they' : 'it'} can take. Here it is up to ${+Math.max(...cold.map(c => c[1])).toPrecision(2)} W. ${ask}`, uniq(cold.map(c => c[0].id)));

  // ---- All parts on one pin that gives power together
  const strong = []; for (const n of gives) {
    const { spare, src: from } = brain.f.supply[n], eat = fed.filter(f => f[1].kind == n).map(f => f[0]), sum = eat.reduce((s, o) => s + o.f.ma, most(full, s => s.out(net(brain, n)) * 1000)), pinOf = `${powerName(brain.f, n)} pin`, on = [brain.id, ...eat.map(o => o.id)], need = `about ${Math.ceil(sum - 1e-9)} mA`;
    if (sum > spare) stop(`The ${pinOf} must give too much`, `The parts need about ${Math.round(sum)} mA. ${cap0(brain.me)} has about ${spare} mA left for them.`, on);
    else if (sum > 1e-9 && !spare) check(`Pinbin does not know what the ${pinOf} can give`, `The parts need ${need} from it. The record of ${brain.me} does not say how much it has left. ${ask}`, on);
    else if (eat.length) { const like = eat.filter(o => o.f.like); strong.push([`The ${pinOf} is strong enough`, `${cap0(and(eat.map(o => o.me)))} ${eat.length > 1 ? 'need' : 'needs'} ${need}. ${cap0(brain.me)} has about ${spare} mA left for them.${like.length ? ` The number for ${and(like.map(o => o.me))} comes from a similar one. Nobody has measured yours.` : ''}`, on, uniq([from, ...like.map(o => o.f.like)]).filter(Boolean).join(' ')]); }
  }
  if (L.some(l => l[0] == 'stop')) return L;
  if (fed.length) {
    const g = {}; for (const [o, s, top, empty] of fed) (g[top == empty ? V(top) : `${+empty.toFixed(1)} to ${V(top)}`] ||= []).push([o.me, s]);
    good.unshift(['No part gets too much voltage', `${Object.entries(g).map(([v, l]) => `${cap0(and(l.map(x => x[0])))} ${l.length > 1 ? 'get' : 'gets'} ${v}.`).join(' ')} ${fed.length > 1 ? 'Each of them' : 'It'} can take that.`, fed.map(f => f[0].id), uniq(fed.map(f => src(f[0])).filter(Boolean)).join(' ')]);
  }
  good.push(...strong);
  return [...L, ...good.map(([t, b, on, s]) => ['none', t, b, on, s])];
}
