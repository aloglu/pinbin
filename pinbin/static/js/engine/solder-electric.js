// The electricity of a project on a board for solder: which voltage each point gets, for every position of a switch and with each button pressed. No project is named here.
// The numbers of the parts come from their records. See solder-fit.js. This uses only the connections. If the wires really make these connections is another check, judge() in solder.js.
import { and, cap0 } from './core.js';
import { FIT, voltsOf } from './fit.js';
import { programPins } from './pins.js';
import { bare, circuit, pinRole } from './project.js';
import { busFaults, supplyFaults, ASK, MILD, closeLight, dark, diodeNoMax, guardOf, howHot, mosLow, mosNoVgs, noDiode, openDiode, smallDiode, swapped, tooHot, transHot, transNoMax, transOver, transSwap, transWeak, warmHot, whichCoil, wireFlow } from './limits.js';
import { CLEAR, ENDLESS, choices, lit, solve } from './solve.js';
import { powerName } from './solder-fit.js';

const ON = .97; // A pin that gets almost all of the voltage that it gives itself is on. Less than that comes from resistors that share the voltage
const V = v => `${+v.toFixed(1)} V`, ma = i => `${+i.toPrecision(2)} mA`, uniq = l => [...new Set(l)], NO = ' Do not solder. Your agent must correct the plan first.';

export const waysOf = o => o.f.ways || [];

// The assembly solver may find the same fault as the circuit check. Combine
// matching explanations and keep every affected part, wire and source.
export function solderElectric(project) {
  const rows = assembly(project);
  if (!project.program) return rows;
  const seen = new Map();
  for (const row of rows) {
    const [level, title, body, on, source] = row;
    const reason = body.replace(/ Do not build this\. Tell your agent\.$/, '').replace(NO, '');
    const key = JSON.stringify([level, title, reason, source]);
    const old = seen.get(key);
    if (old) old[3] = uniq([...old[3], ...on]);
    else seen.set(key, row);
  }
  return [...seen.values()];
}

function assembly({ all, cast, netOf, power, legSay, program = '', wire, wires = [], wireParts = {} }) { // wire: the record of the hookup wire; wires/wireParts: actual wires and jumper records
  // Match a fault by part or pin. Keep the common explanation and add
  // the assembly contacts. Separate faults on the same net must stay visible.
  const faults = new Map();
  const L = [], stop = (t, b, on, cause) => {
    const first = faults.get(cause);
    if (first) first[3] = uniq([...first[3], ...on]);
    else L.push(['stop', t, b + NO, on]);
  }, check = (t, b, on, src) => L.push(['check', t, b, on, src]), net = (o, n) => netOf(`${o.id}.${n}`), legs = o => o.f.legs.map(l => l[0]).filter(n => net(o, n)), said = new Set(), once = (k, f) => { if (!said.has(k)) { said.add(k); f(); } };
  const parts = all.filter(o => o.f.legs && !o.f.row), brain = all.find(o => o.f.supply), cell = all.find(o => o.f.power && !o.in), innerCells = all.filter(o => o.f.power && o.in), sock = o => o && cast[o.plug], pinName = n => `Pin ${n} of ${brain.me}`, supply = n => `the ${powerName(brain.f, n)} pin of ${brain.me}`, gives = Object.keys(brain?.f.supply || {}).filter(n => net(brain, n)), gndPins = brain?.f.gndPins || FIT[brain?.part]?.hubs?.GND || ['GND'], ask = ASK;

  // Numeric calls on fixed pins use the same signal limits as named calls.
  if (brain && program) {
    const fixed = new Map();
    for (const leg of legs(brain)) {
      const number = brain.f.pin?.num?.[leg] ?? leg;
      if (/^A?\d+$/.test(number)) fixed.set(String(number), net(brain, leg));
    }
    const calls = programPins(program).calls;
    program += '\n' + calls.replace(/\((A?\d+)\b/g, (m, n) => fixed.has(n) ? '(' + fixed.get(n) : m);
  }
  L.push(...busFaults(parts, net, { id: brain?.id, bus: FIT[brain?.part]?.bus, same: FIT[brain?.part]?.same, power }, bare(program)));

  const pins = brain ? legs(brain).filter(n => !gndPins.includes(n) && !brain.f.supply[n]) : [];
  const signals = new Set(pins.map(n => net(brain, n)));
  L.push(...supplyFaults(parts.filter(o => o != brain), net, n => signals.has(n)));

  // ---- Legs that go nowhere
  for (const o of parts) {
    const has = legs(o), lost = o.f.legs.map(l => l[0]).filter(n => !has.includes(n) && !o.f.free?.includes(n)
      && !(o == brain && (o.f.supply[n] || gndPins.includes(n) && gndPins.some(p => net(o, p) == 'GND')))), half = waysOf(o).filter(w => w.press).flatMap(w => has.includes(w.from) == has.includes(w.to) ? [] : [has.includes(w.from) ? w.to : w.from]);
    for (const n of uniq([...lost, ...half])) stop(`${cap0(o.me)} has a leg without a wire`, `The plan does not say where ${legSay(`${o.id}.${n}`, 0)} goes.`, [o.id]);
    if (!lost.length && o != brain && has.length < 2) stop(`${cap0(o.me)} does nothing here`, 'Only one of its legs has a wire. Electricity needs a way in and a way out.', [o.id]);
    if (o != brain && (o.f.gets ? !(o.f.ma > 0) : !waysOf(o).length && (!o.f.ways || o.f.volts || o.f.needs || FIT[o.part]))) check(`Pinbin has no numbers for ${o.me}`, `Nobody has entered what this part can take, so no check covers it. ${ask}`, [o.id]);
  }
  const ways = parts.flatMap(o => waysOf(o).map(w => ({ ...w, o, a: net(o, w.from), b: net(o, w.to) }))).filter(w => w.a && w.b);
  for (const w of ways) if (w.a == w.b && !w.at) once(w.o.id, () => stop(`${cap0(w.o.me)} does nothing here`, `${cap0(legSay(`${w.o.id}.${w.from}`, 0))} and ${legSay(`${w.o.id}.${w.to}`, 0)} go to the same connection.`, [w.o.id]));

  // ---- What gives power. The battery input also gives power, because the board charges the battery there. Its minus is the ground of the board. Internally tied pins (same) are joined before solving.
  const end = (o, n) => sock(o) && net(sock(o), n), [plus, minus, inPlus, inMinus] = [end(cell, 'plus'), end(cell, 'minus'), end(brain, 'plus'), end(brain, 'minus')];
  const joined = [...(inMinus ? [[inMinus, 'GND']] : [])];
  for (const o of parts) for (const grp of o.f.same || []) {
    const wired = grp.map(p => net(o, p)).filter(Boolean);
    for (let i = 1; i < wired.length; i++) if (wired[i] != wired[0]) joined.push([wired[0], wired[i]]);
  }
  const volts = cell ? Array.isArray(cell.f.power) ? cell.f.power : [] : [brain?.f.charge, brain?.f.charge]; // Of the battery: empty and full. Without a battery in the plan: what its input gives
  const given = v => root => { const g = root('GND'), l = [{ net: 'GND', v: 0, kind: 'minus', me: 'minus' }]; for (const n of gives) { const sup = brain.f.supply[n], sv = !cell || sup.usb || sup.boost || v === undefined ? sup.volts : Math.min(sup.volts, Math.max(0, v - (sup.drop || 0))); l.push({ net: net(brain, n), v: sv, kind: n, me: supply(n), on: brain.id }); }
    if (inPlus) l.push({ net: inPlus, v, kind: 'cell', me: `the battery input of ${brain.me}`, on: sock(brain).id }); if (plus && minus && root(minus) == g) l.push({ net: plus, v, kind: 'cell', me: cell.me, on: sock(cell).id }); return l; };
  const ohms = ways.filter(w => w.ohm !== undefined && !w.press && !w.at), soft = ways.filter(w => (w.v || w.ma) && w.ohm === undefined && !(w.ma && w.o.f.gets)).flatMap(w => w.v && !w.one ? [w, { ...w, a: w.b, b: w.a }] : [w]), picked = choices(ways.filter(w => w.press || w.at));
  // A contact with resistance conducts only while closed. Keep its state with the result for heat checks.
  const states = picked.map(c => {
    const closed = [], resistors = [...ohms];
    for (const w of c) (w.ohm > 0 ? resistors : closed).push(w);
    return { closed, resistors };
  });
  const simulate = ({ closed, resistors }, fixed, how, scale = 1) => {
    const active = scale == 1 ? resistors : resistors.map(w => ({ ...w, ohm: w.ohm * scale }));
    const result = how(closed, joined, fixed, active, soft);
    result.resistors = resistors;
    return result;
  };
  const run = (v, extra = [], how = solve) => states.map(c => simulate(c, root => [...given(v)(root), ...extra], how)), full = run(volts[1]);
  if (picked.partial) check('Pinbin did not check every button combination', 'This plan has many buttons or switches. Pinbin checked them alone, in pairs, and all together, not every combination.', uniq(ways.filter(w => w.press).map(w => w.o.id)));

  // ---- The battery, and shortcuts from plus to minus
  const ground = !!cell && full.some(s => s.root(minus) == s.root('GND'));
  if (cell) {
    const on = [cell.id, sock(cell)?.id, sock(brain)?.id].filter(Boolean);
    if (!inPlus) stop('The battery needs a battery input', `Only a board that can charge a lithium battery can work with ${cell.me}. This plan has no wires from it to such an input.`, on);
    else if (!ground && full.some(s => s.root(plus) == s.root('GND'))) stop('The battery is the wrong way around', `Its plus goes to minus of ${brain.me}. This can break ${brain.me} and start a fire.`, on);
    else if (!ground && full.some(s => s.root(minus) == s.root(inPlus))) stop('The battery is the wrong way around', `Its minus goes to plus of ${brain.me}. This can break ${brain.me} and start a fire.`, on);
    else if (!ground) stop('The battery has no way back', `Its minus does not go to minus of ${brain.me}, so nothing works.`, on);
    else if (!full.some(s => s.root(plus) == s.root(inPlus))) stop(`The battery does not reach ${brain.me}`, `Its plus does not go to plus of the battery input of ${brain.me}.`, on);
  }
  const known = []; // With more closed contacts, a mistake that is known already comes again. It needs no second message
  for (const s of full) {
    const loose = cell && plus && minus && s.root(minus) != s.root('GND'), batShort = loose && s.root(plus) == s.root(minus), p2g = loose && ground && s.root(plus) == s.root('GND'), m2p = loose && ground && inPlus && s.root(minus) == s.root(inPlus), batRev = !batShort && (p2g || m2p);
    if (!(s.clash.length || batShort || batRev) || known.some(c => c.every(w => s.closed.includes(w)))) continue;
    known.push(s.closed);
    const use = uniq(s.closed.map(w => w.o.me)), when = use.length ? `When you use ${and(use)}, ` : '', say = t => when ? when + t : cap0(t), ids = s.closed.map(w => w.o.id);
    for (const [a, b] of s.clash) once([a.kind, b.kind, ...ids].sort().join(), () => {
      const on = uniq([a.on, b.on, ...ids].filter(Boolean)), to = [a, b].find(x => x.kind != 'minus');
      if (a.kind == 'minus' || b.kind == 'minus') stop('Plus can touch minus', say(`plus goes straight to minus, from ${to.me}. Wires can get very hot, and a fire can start.`), on);
      else stop('Two sources of power touch', say(`${a.me} touches ${b.me}. One of them can break the other.`), on);
    });
    if (batShort) once(['bat-short', ...ids].sort().join(), () => stop('Plus can touch minus', say(`plus goes straight to minus, from ${cell.me}. Wires can get very hot, and a fire can start.`), uniq([cell.id, sock(cell)?.id, ...ids].filter(Boolean))));
    if (batRev) once(['bat-rev', ...ids].sort().join(), () => {
      const why = p2g && m2p ? `plus and minus of ${cell.me} are swapped.` : p2g ? `plus of ${cell.me} goes to minus of ${brain.me}.` : `minus of ${cell.me} goes to plus of ${brain.me}.`;
      stop('The battery is the wrong way around', say(`${why} This can break ${brain.me} and start a fire.`), uniq([cell.id, sock(cell)?.id, sock(brain)?.id, ...ids].filter(Boolean)));
    });
  }
  if (L.some(l => l[0] == 'stop')) return L; // Without these, the voltages mean nothing
  // Analyze the actual variant, including off-board components. Supply pin labels
  // need not be voltage names. A voltage name alone never creates a source.
  if (program && brain?.f.pin?.volts) {
    const common = fixedCircuit(brain, parts, net, legs, gndPins, program, !!cell, faults);
    L.push(...common);
  }

  if (cell && cell.f.recharge === false) stop(`${cap0(cell.me)} cannot be charged`, `${cap0(brain.me)} charges any battery on its battery input. A charger can make ${cell.me} leak, burst or start a fire.`, [cell.id, brain.id]);
  if (cell && cell.f.recharge !== false) {
    if (volts.length && brain.f.charge && brain.f.charge != volts[1]) stop(`${cap0(cell.me)} does not fit the battery input`, brain.f.charge > volts[1] ? `${cap0(brain.me)} charges a battery up to ${V(brain.f.charge)}, and this one is full at ${V(volts[1])}. Too much can start a fire.` : `A full one has ${V(volts[1])}, and the battery input of ${brain.me} can take ${V(brain.f.charge)}. More can break it.`, [cell.id, brain.id]);
    if (!brain.f.charge) check(`Pinbin does not know how ${brain.me} charges`, `Its record does not say at how many volts it stops${brain.f.chargeMa ? '' : ' or with how many mA'}. A battery that gets too much can start a fire. ${ask}`, [brain.id, cell.id]);
    if (brain.f.chargeMa && cell.f.chargeMax && brain.f.chargeMa > cell.f.chargeMax) stop(`${cap0(brain.me)} charges ${cell.me} too fast`, `${cap0(brain.me)} charges with ${brain.f.chargeMa} mA, and ${cell.me} can take ${cell.f.chargeMax} mA at most. Too much can start a fire.`, [cell.id, brain.id]);
    else if (cell.f.recharge === undefined && !cell.f.chargeMax) check(`Pinbin does not know how ${cell.me} charges`, `Its record does not say if it can be charged or with how many mA. A charger on the wrong battery, or too many mA, can start a fire. ${ask}`, [cell.id, brain.id]);
    else if (cell.f.recharge === undefined) check(`Pinbin does not know if ${cell.me} can be charged`, `Its record does not say if it can be charged. A charger on the wrong battery can start a fire. ${ask}`, [cell.id, brain.id]);
    if (brain.f.charge && !brain.f.chargeMa && !cell.f.chargeMax && cell.f.recharge !== undefined) check('Pinbin does not know the charge current', `Neither record says how many mA ${brain.me} charges with or how much ${cell.me} can take. Too much can start a fire. ${ask}`, [brain.id, cell.id]);
    else {
      if (brain.f.charge && !brain.f.chargeMa) check(`Pinbin does not know how fast ${brain.me} charges`, `Its record does not say how many mA it charges with. Too much for ${cell.me} can start a fire. ${ask}`, [brain.id, cell.id]);
      if (cell.f.recharge !== undefined && !cell.f.chargeMax) check(`Pinbin does not know how fast ${cell.me} can charge`, `Its record does not say how many mA it can take while it charges. Too much can start a fire. ${ask}`, [cell.id, brain.id]);
    }
  }
  // ---- Batteries installed inside another component (e.g. a coin cell inside a clock module)
  const innerGood = [];
  for (const c of innerCells) {
    const host = cast[c.in], h = host?.f.holder, ch = h?.charge, chMa = h?.chargeMa, cVolts = Array.isArray(c.f.power) ? c.f.power : [];
    const on = [c.id, host.id];
    if (ch === undefined) {
      check(`Pinbin does not know if ${host.me} charges ${c.me}`, `The record of ${host.me} does not say if its battery holder charges the battery. A charger on a non-rechargeable battery can start a fire. ${ask}`, on);
    } else if (typeof ch == 'number') {
      if (c.f.recharge === false) stop(`${cap0(c.me)} cannot be charged`, `${cap0(host.me)} charges any battery in its holder. A charger can make ${c.me} leak, burst or start a fire.`, on);
      else {
        if (cVolts.length && ch != cVolts[1]) stop(`${cap0(c.me)} does not fit ${host.me}`, ch > cVolts[1] ? `${cap0(host.me)} charges a battery up to ${V(ch)}, and this one is full at ${V(cVolts[1])}. Too much can start a fire.` : `A full one has ${V(cVolts[1])}, and ${host.me} charges up to ${V(ch)}. More can break it.`, on);
        if (chMa && c.f.chargeMax && chMa > c.f.chargeMax) stop(`${cap0(host.me)} charges ${c.me} too fast`, `${cap0(host.me)} charges with ${chMa} mA, and ${c.me} can take ${c.f.chargeMax} mA at most. Too much can start a fire.`, on);
        if (c.f.recharge === undefined) check(`Pinbin does not know if ${c.me} can be charged`, `Its record does not say if it can be charged. A charger on the wrong battery can start a fire. ${ask}`, on);
        if (!chMa && !c.f.chargeMax && c.f.recharge !== undefined) check('Pinbin does not know the charge current', `Neither record says how many mA ${host.me} charges with or how much ${c.me} can take. Too much can start a fire. ${ask}`, on);
        else {
          if (!chMa) check(`Pinbin does not know how fast ${host.me} charges`, `Its record does not say how many mA it charges with. Too much for ${c.me} can start a fire. ${ask}`, on);
          if (c.f.recharge !== undefined && !c.f.chargeMax) check(`Pinbin does not know how fast ${c.me} can charge`, `Its record does not say how many mA it can take while it charges. Too much can start a fire. ${ask}`, on);
        }
      }
    }
    if (h?.volts && cVolts.length) {
      if (cVolts[1] > h.volts[1] + 1e-9) stop(`${cap0(c.me)} gives too much for ${host.me}`, `A full one has ${V(cVolts[1])}, and ${host.me} takes ${V(h.volts[1])} at most.`, on);
      else if (cVolts[1] < h.volts[0] - 1e-9) stop(`${cap0(c.me)} gives too little for ${host.me}`, `A full one has ${V(cVolts[1])}, and ${host.me} needs at least ${V(h.volts[0])}.`, on);
    } else if (!h?.volts && cVolts.length) {
      check(`Pinbin does not know what voltage ${host.me} takes for ${c.me}`, `The record of ${host.me} does not say what battery voltage its holder takes. ${ask}`, on);
    }
    if (h?.charge === false && h?.volts && cVolts.length && !L.some(x => (x[0] == 'stop' || x[0] == 'check') && x[3]?.includes(c.id))) {
      innerGood.push([`${cap0(c.me)} fits ${host.me}`, `${cap0(host.me)} does not charge ${c.me}, and ${V(cVolts[1])} fits its holder.`, on, h.src || '']);
    }
  }
  const mute = [...gives.some(n => !brain.f.supply[n].volts) ? [brain] : [], ...inPlus && !volts[1] ? [cell || brain] : []]; // No number, no check: say so, and do not guess
  if (mute.length) { check(`Pinbin does not know the voltage of ${and(uniq(mute.map(o => o.me)))}`, `${mute.length > 1 ? 'Their records do' : 'Its record does'} not say how many volts ${mute.length > 1 ? 'they give' : 'it gives'}. So no check covers the voltages of this project. ${ask}`, uniq(mute.map(o => o.id))); return L; }

  // ---- What each part gets
  const low = run(volts[0]), most = (l, f) => l.reduce((m, s) => { const v = f(s); return v === undefined ? m : Math.max(m ?? -Infinity, v); }, undefined), good = [], fed = [], src = o => o.f.src;
  for (const o of parts) for (const [n, lo, hi] of o.f.gets || []) {
    const [p, g] = [net(o, n), net(o, o.f.returnLeg || 'GND')], across = s => s.of(p) === undefined || s.of(g) === undefined ? undefined : s.of(p) - s.of(g);
    // A program can switch a small load. The common circuit check counts
    // the current against the pin, its group and the board.
    const switched = o.f.ma > 0 && signals.has(p) && brain.f.pin?.volts && pinRole(program, p) == 'out' && full.every(s => !s.held(p));
    const high = switched ? run(volts[1], [{ net: p, v: brain.f.pin.volts, kind: 'pin' }]) : full;
    const top = most(high, across), least = high.reduce((m, s) => { const v = across(s); return v === undefined ? m : Math.min(m ?? Infinity, v); }, undefined), empty = most(switched ? high : low, across), best = high.find(s => across(s) == top);
    if (full.every(s => s.root(g) != s.root('GND')) && !(least < -.01)) stop(`${cap0(o.me)} has no ground`, `${cap0(legSay(`${o.id}.GND`, 0))} does not go to ground, so the electricity has no way back.`, [o.id], 'ground:' + o.id);
    else if (least < -.01) stop(`${cap0(o.me)} is the wrong way around`, `Plus and minus are swapped at ${o.me}. This can break it.`, [o.id]);
    else if (top === undefined || !top) stop(`${cap0(o.me)} gets no power`, `Nothing brings power to ${legSay(`${o.id}.${n}`, 0)}.`, [o.id]);
    else if (faults.has('supply:' + o.id) && (top > hi || empty < lo)) continue;
    else if (top > hi) stop(`${cap0(o.me)} gets too much`, `It can get ${V(top)}, and it can take ${V(hi)}. More can break it.`, [o.id]);
    else if (!best.held(p)) stop(`${cap0(o.me)} gets its power through a resistor`, 'The resistor holds too much back, so the part does not work well.', [o.id]);
    else if (empty < lo) stop(`${cap0(o.me)} gets too little`, `It can get only ${V(empty)}, and it needs ${V(lo)}.`, [o.id]);
    else { fed.push([o, best.held(p), top, empty]); const { kind } = best.held(p); if (cell && brain.f.supply[kind]?.usb) check(`${cap0(o.me)} works only with USB`, `It gets its power from ${supply(kind)}. When only the battery gives power, there is nothing on that pin.`, [o.id], brain.part); }
  }

  // ---- The pins of the main board
  const { pin } = brain?.f || {}, canDrive = !!(pin && ['ma', 'volts', 'most'].every(k => pin[k])), canMeasure = !!(canDrive && ['reads', 'low', 'high'].every(k => pin[k]) && pin.measure), sure = brain?.off && pin?.low === undefined ? canDrive : canMeasure, shine = soft.length ? run(volts[1], [], lit) : full, seen = [...shine], pairs = [], by = {}, wild = s => soft.some(w => w.v && s.through(w) > ENDLESS), actNets = []; for (const n of pins) (by[net(brain, n)] ||= []).push(n);
  for (const [n, l] of Object.entries(by)) {
    const on = l.map(q => `${brain.id}.${q}`), top = most(full, s => s.of(n)), near = uniq(ohms.filter(w => w.a == n || w.b == n).map(w => w.o.id)), still = full[0];
    if (l.length > 1) check(`${and(l)} touch each other`, `These pins of ${brain.me} are on the same connection. If the program sends different signals on them, ${brain.me} can break.`, on);
    if (top > pin?.most) { stop(`${pinName(l[0])} gets too much`, `It can get ${V(top)}, and it can take ${V(pin.most)}. More can break it.`, [...on, ...near], 'voltage:' + l[0]); continue; }
    const role = pinRole(program, n);
    const short = full.find(s => s.held(n));
    if (short && role == 'out') {
      stop(pinName(l[0]) + ' sends into a power wire', 'The program can connect this pin straight to plus or ground. This can break the board.', [...on, ...short.closed.map(w => w.o.id)], 'short:' + l[0]);
      continue;
    }
    if (role == 'in') {
      if (canMeasure && top > pin.reads && pin.measure.includes(l[0])) check(pinName(l[0]) + ' cannot measure all of it', 'The voltage can go above ' + V(pin.reads) + '.', on);
      continue;
    }
    if (still.held(n)) { check(`${pinName(l[0])} is on ${still.held(n).kind == 'minus' ? 'ground' : 'plus'}`, 'The program must never send a signal on this pin. That can break it.', on); continue; }
    if (!sure) continue;
    const how = soft.length ? lit : solve, mine = l => l.filter(s => s.held(n).kind == 'pin'), sent = mine([0, pin.volts].flatMap(v => run(volts[1], [{ net: n, v, kind: 'pin' }], how))); seen.push(...sent);
    // A light or a motor can stand between two pins. So here all other pins give the opposite. Pinbin does not know which pins only listen, so this counts only for such a part
    const two = soft.length ? mine([0, pin.volts].flatMap(v => run(volts[1], [{ net: n, v, kind: 'pin' }, ...Object.keys(by).filter(q => q != n && pinRole(program, q) != 'in').map(q => ({ net: q, v: pin.volts - v, kind: 'other pin' }))], lit))) : []; pairs.push(...two);
    const okRun = s => !soft.length || !wild(s), capSoft = s => Math.min(Math.abs(s.out(n)) * 1000, soft.reduce((a, w) => a + s.through(w), 0));
    const meas = canMeasure && top > pin.low && top < ON * pin.volts && !soft.some(w => sent.filter(okRun).some(s => s.through(w) > .01));
    if (!meas || role == 'out') actNets.push(n);
    const flows = [...sent.map(s => [Math.abs(s.out(n)) * 1000, s]), ...two.map(s => [capSoft(s), s])].filter(f => okRun(f[1])), [flow, worst] = flows.sort((a, b) => b[0] - a[0])[0] || [], load = flow > pin.ma && soft.find(w => w.ma && worst.through(w) * 2 > flow);
    if (load) stop(`${cap0(load.o.me)} needs more than a pin can give`, `It needs about ${Math.round(flow)} mA, and a pin of ${brain.me} can give about ${pin.ma} mA. It needs a transistor in between.`, [load.o.id, ...on], 'load:' + load.o.id);
    else if (flow > pin.ma) stop(`${pinName(l[0])} must give too much`, `It can be about ${Math.round(flow)} mA, and a pin of ${brain.me} can give about ${pin.ma} mA. The resistor needs more Ω.`, [...on, ...near]);
    else if (canMeasure && top > pin.low && top < ON * pin.volts) { // Resistors make a voltage in between, so the program must measure it
      if (!pin.measure.includes(l[0])) top < pin.high && check(`${pinName(l[0])} cannot measure`, `It gets a voltage between plus and minus here. This pin only knows on and off. Use ${and(pin.measure.slice(0, 3))} or another pin that can measure.`, on, brain.part);
      else if (top > pin.reads) check(`${pinName(l[0])} cannot measure all of it`, `It can get ${V(top)}. Above ${V(pin.reads)}, the number stays the same.`, on, pin.src);
      else good.push([`${pinName(l[0])} gets ${V(top)} at most`, `The resistors lower the voltage first. This pin can measure up to ${V(pin.reads)}, and more than ${V(pin.most)} can break it.`, [...on, ...near], pin.src]);
    }
  }

  if (pins.length && (!canDrive || (pin && !brain.off && !canMeasure))) check(`Pinbin has no numbers for the pins of ${brain.me}`, `Its record does not say all that they can give and take, so no check covers them. ${ask}`, [brain.id]);
  const howAll = soft.length ? lit : solve, okAll = s => !soft.length || !wild(s);
  const allHi = sure && actNets.length ? run(volts[1], actNets.map(n => ({ net: n, v: pin.volts, kind: 'pin' })), howAll).filter(okAll) : [];
  const allLo = sure && actNets.length ? run(volts[1], actNets.map(n => ({ net: n, v: 0, kind: 'pin' })), howAll).filter(okAll) : [];
  const totalFor = (sub, v) => {
    const val = (s, cap) => {
      const m = sub.map(n => { const h = s.held(n); return h && ['pin', 'other pin'].includes(h.kind) && h.v === v ? Math.max(0, (v ? s.out(n) : -s.out(n)) * 1000) : 0; });
      const tot = m.reduce((a, x) => a + x, 0);
      return [cap ? Math.min(tot, soft.reduce((a, w) => a + s.through(w), 0)) : tot, sub.filter((_, i) => m[i] > .01).flatMap(n => by[n].map(q => `${brain.id}.${q}`))];
    };
    const runs = [...(v ? allHi : allLo).map(s => val(s, false)), ...pairs.filter(okAll).map(s => val(s, true))];
    return runs.sort((a, b) => b[0] - a[0])[0] || [0, []];
  };
  const [ownOut, outPins] = totalFor(actNets, pin?.volts), [ownIn, inPins] = totalFor(actNets, 0);
  if (sure) {
    if (pin.all && ownOut > pin.all + .01) stop('The pins together give too much', `It is about ${Math.round(ownOut)} mA, and all pins of ${brain.me} together can give ${pin.all} mA.`, outPins);
    if (pin.all && ownIn > pin.all + .01) stop('The pins together take too much', `It is about ${Math.round(ownIn)} mA, and all pins of ${brain.me} together can take ${pin.all} mA.`, inPins);
    if (!pin.all && Math.max(ownOut, ownIn) > 50) check(`Pinbin does not know what all pins of ${brain.me} can give`, `The pins use about ${Math.round(Math.max(ownOut, ownIn))} mA together, and the record of ${brain.me} does not say their total limit. ${ask}`, uniq([...outPins, ...inPins]));
    for (const g of pin.groups || []) {
      const inG = actNets.filter(n => by[n].some(p => g.pins.includes(p))); if (!inG.length) continue;
      const [gOut, gOnOut] = totalFor(inG, pin.volts), [gIn, gOnIn] = totalFor(inG, 0);
      if (g.out && gOut > g.out + .01) stop('One group of pins gives too much', `These pins together give about ${Math.round(gOut)} mA, and that group on ${brain.me} can give ${g.out} mA.`, gOnOut);
      if (g.in && gIn > g.in + .01) stop('One group of pins takes too much', `These pins together take about ${Math.round(gIn)} mA, and that group on ${brain.me} can take ${g.in} mA.`, gOnIn);
    }
  }

  // ---- Lights, diodes and loads: with each pin on and off
  const every = [...seen, ...pairs], okFed = new Set(fed.map(f => f[0])), capGood = [];
  for (const w of ways.filter(w => w.cap)) {
    const across = s => s.of(w.a) === undefined || s.of(w.b) === undefined ? undefined : s.of(w.a) - s.of(w.b), top = most(every, across), back = most(every, s => across(s) === undefined ? undefined : -across(s)), peak = Math.max(top ?? 0, back ?? 0), me = cap0(w.o.me);
    if (w.one && back > .01) stop(`${me} is the wrong way around`, 'Its plus leg goes to minus. It can get hot and burst.', [w.o.id]);
    else if (peak > w.cap + 1e-9) stop(`${me} gets too much`, `It can get ${V(peak)}, and it can take ${V(w.cap)}. It can burst.`, [w.o.id]);
    else if (w.one && top > .01) capGood.push([`Plus goes to plus of ${w.o.me}`, `In this plan, its minus leg goes to ground. It gets ${V(top)}, and it can take ${V(w.cap)}. Solder it the same way around.`, [w.o.id]]);
  }
  good.unshift(...capGood);
  for (const o of parts) if (okFed.has(o)) for (const [n] of o.f.gets || []) {
    const p = net(o, n), baseV = most(full, s => s.of(p)) ?? fed.find(([part]) => part == o)?.[2];
    let askedHears = false, askedSends = false;
    for (const q of legs(o)) if (q != n && q != (o.f.returnLeg || 'GND')) {
      const lim = s => Math.min(o.f.io ?? Infinity, o.f.io !== undefined && o.f.over === undefined ? Infinity : (s.of(p) ?? baseV ?? 0) + (o.f.over || 0));
      if (every.some(s => s.of(net(o, q)) > lim(s) + 1e-9)) stop(`${cap0(o.me)} gets too much at ${q}`, `This leg can get ${V(most(every, s => s.of(net(o, q))))}. ${o.f.io !== undefined && o.f.over === undefined ? `It can take ${V(o.f.io)} at most.` : o.f.over ? `It can take only ${o.f.over} V more than ${o.me} gets.` : `That is more than ${o.me} gets, and its record does not say that it can take more.`}`, [`${o.id}.${q}`, o.id]);
      const qn = net(o, q);
      if (by[qn] && pin?.volts && !o.f.gives?.includes(q)) {
        if (o.f.hears !== undefined && o.f.hears > pin.volts + 1e-9 && !askedHears) { askedHears = true; stop(`${cap0(o.me)} does not notice ${V(pin.volts)}`, `It needs ${V(o.f.hears)} to notice a signal, and ${brain.me} sends ${V(pin.volts)}. It needs a part in between.`, [o.id]); }
        else if (o.f.hears === undefined && o.f.volts && baseV > pin.volts + .01 && !askedHears) { askedHears = true; check(`Does ${o.me} notice ${V(pin.volts)}?`, `It gets ${V(baseV)}, and ${brain.me} sends only ${V(pin.volts)}. Nobody has entered how many volts it needs to notice a signal. It breaks nothing, but it can fail.`, [o.id]); }
      }
      if (by[qn] && pin?.most && o.f.volts && baseV > pin.most + .01 && !o.f.gives && o.f.sends === undefined && !askedSends) {
        askedSends = true; check(`Which pins of ${o.me} send?`, `It gets ${V(baseV)}, and a pin of ${brain.me} can take only ${V(pin.most)}. Its record does not say which of its pins send something. Ask your agent before you connect it.`, [o.id]);
      }
    }
  }
  // ---- External/adapted breadboard limits: needs, gives/sends signals back to the main board or other parts, and competing signal drivers
  for (const o of parts) if (o != brain && o.f.needs && pin?.volts && Math.abs(o.f.needs - pin.volts) > .01) {
    stop(`${cap0(o.me)} does not fit ${V(pin.volts)}`, `${cap0(brain.me)} works with ${V(pin.volts)}, and ${o.me} is made for ${V(o.f.needs)}.`, [o.id]);
  }
  const drivers = [], signalFlow = {}, supplyDraw = {};
  for (const o of parts) for (const l of o.f.gives || []) {
    const n = net(o, l); if (!n) continue;
    const driver = { o, l, n };
    drivers.push(driver);
    const h = full.find(s => s.held(n))?.held(n);
    if (h) { stop(`${cap0(o.me)} pushes against ${h.kind == 'minus' ? 'ground' : h.me}`, `Leg ${l} sends a signal, and it goes straight to ${h.kind == 'minus' ? 'ground' : h.me}. This can break ${o.me}.`, [o.id]); continue; }
    // An invalid supply is already a Stop. Never infer an output voltage
    // from that supply. An explicit signal level is still checked.
    if (faults.has('supply:' + o.id) && o.f.sends === undefined) continue;
    // A switched supply is high only in the run that drives its pin.
    // Its rated maximum voltage is not the voltage at the output.
    const powV = fed.find(([part]) => part == o)?.[2] ?? (o.f.gets?.[0] ? most(full, s => s.of(net(o, o.f.gets[0][0]))) : undefined);
    const sigV = typeof o.f.sends == 'number' ? o.f.sends : powV ?? o.f.needs ?? o.f.volts?.[1];
    if (sigV !== undefined) {
      driver.v = sigV;
      const sigRuns = run(volts[1], [{ net: n, v: sigV, kind: 'drv' }], howAll);
      const driven = sigRuns.filter(okAll);
      seen.push(...driven);
      every.push(...sigRuns);
      const peak = most(driven, s => Math.abs(s.out(n)) * 1000) || 0;
      signalFlow[n] = Math.max(signalFlow[n] || 0, peak);
      const source = fed.find(([part]) => part == o)?.[1];
      if (source) supplyDraw[source.kind] = (supplyDraw[source.kind] || 0) + peak;
      if (pin?.most) for (const [pn, pl] of Object.entries(by)) {
        const top = most(sigRuns, s => s.of(pn));
        if (top > pin.most + 1e-9) stop(`${pinName(pl[0])} gets too much`, `${cap0(o.me)} can send ${V(top)}, and ${pinName(pl[0])} can take ${V(pin.most)} at most. More can break it.`, [o.id, `${brain.id}.${pl[0]}`], 'voltage:' + pl[0]);
      }
      for (const q of parts) if (q != o && q != brain) for (const ql of legs(q)) {
        const qn = net(q, ql); if (!qn) continue;
        const top = most(sigRuns, s => s.of(qn));
        const qLim = q.f.io ?? (q.f.gets?.[0] ? (most(full, s => s.of(net(q, q.f.gets[0][0]))) ?? 0) + (q.f.over || 0) : undefined);
        if (top !== undefined && qLim !== undefined && top > qLim + 1e-9 && ql != 'GND' && !q.f.gets?.some(g => g[0] == ql)) {
          stop(`${cap0(q.me)} gets too much at ${ql}`, `${cap0(o.me)} can send ${V(top)}, and ${q.me} can take ${V(qLim)} at most.`, [q.id, o.id]);
        }
      }
    }
  }
  for (const [i, a] of drivers.entries()) for (const b of drivers.slice(i + 1)) {
    if (a.o.f.both?.includes(a.l) && b.o.f.both?.includes(b.l)) continue;
    if (full.some(s => s.root(a.n) == s.root(b.n))) {
      check('Two parts send on the same wire', 'Two outputs can touch. If they send different signals at the same time, one can break. Ask your agent if they may share a wire.', uniq([a.o.id, b.o.id]));
    }
  }
  const hiV = v => Math.abs(v - 5) < .01 ? v * 1.05 : v;
  let everyHi = null;
  const worstLight = w => {
    if (!everyHi) {
      const gHi = root => given(volts[1])(root).map(f => ({ ...f, v: hiV(f.v) }));
      const runH = (extra = []) => states.map(c => simulate(c, root => [...gHi(root), ...extra], lit, .95));
      const allH = runH();
      for (const { n, v } of drivers) if (v !== undefined) allH.push(...runH([{ net: n, v: hiV(v), kind: 'drv' }]));
      if (sure) {
        const pv = hiV(pin.volts);
        for (const n of actNets) {
          allH.push(...[0, pv].flatMap(v => runH([{ net: n, v, kind: 'pin' }])).filter(s => s.held(n).kind == 'pin'));
          allH.push(...[0, pv].flatMap(v => runH([{ net: n, v, kind: 'pin' }, ...Object.keys(by).filter(q => q != n && pinRole(program, q) != 'in').map(q => ({ net: q, v: pv - v, kind: 'other pin' }))])).filter(s => s.held(n).kind == 'pin'));
        }
      }
      everyHi = allH.filter(s => !soft.some(x => x.v && s.through(x) > ENDLESS));
    }
    return Math.max(0, ...everyHi.map(s => s.through(w)));
  };
  for (const w of soft) {
    const top = Math.max(...every.map(s => s.through(w))), back = Math.max(...every.map(s => -s.across(w))), { me, id } = w.o, on = [id], bare = every.find(s => s.held(w.a) && s.held(w.b) && s.across(w) > .01) || (w.v ? every.find(s => s.through(w) > ENDLESS) : null); // bare: nothing holds the electricity back
    if (w.gate) { if (bare) stop(`${cap0(me)} has no resistor`, `Far too much can go from the pin into ${me}. Both can break.`, on); continue; }
    if (w.one && !w.diode && !top && !bare && back > .01) once('back' + id, () => stop(...(w.max ? dark : swapped)(me), on));
    else if (w.v && bare) stop(...(!w.diode ? [`${cap0(me)} has no resistor`, `Nothing holds the electricity back, so far too much goes through ${me}.`] : -bare.out('GND') * 1000 > ENDLESS ? openDiode(me) : ['Two sources of power touch', `Electricity goes through ${me} from one to the other, and nothing holds it back. One of them can break the other.`]), on);
    else if (w.max && top > w.max + .01) stop(`Too much goes through ${me}`, `About ${+top.toPrecision(2)} mA goes through ${me}. It can take ${w.max} mA. It needs a resistor with more Ω.`, on);
    else if (w.max && !w.diode && top) {
      const hi = worstLight(w);
      if (hi > w.max + .01) once('ledc' + id, () => check(...closeLight(me, ma(hi), w.max), on));
      else once('ok' + id, () => good.push([`${cap0(me)} has a resistor`, `At most ${Math.ceil(top - .01)} mA goes through ${me}. It can take ${w.max} mA.`, on, src(w.o)]));
    }
    if (!w.ma) continue;
    // A coil pushes back on the side where the electricity comes out. Two pins can turn it both ways, and then each way needs its diodes
    const runs = [1, -1].filter(d => (d > 0 || !w.one) && every.some(s => s.across(w) * d > .01)); if (!runs.length) continue;
    const sups = uniq([...gives.map(n => net(brain, n)), ...(inPlus ? [inPlus] : [])]);
    if (w.coil) {
      const gs = runs.map(d => guardOf(ways, w, ...(d > 0 ? [w.a, w.b] : [w.b, w.a]), sups));
      if (gs.some(g => g.status == 'none')) once('coil' + id, () => stop(...noDiode(me), on));
      else if (gs.some(g => g.status == 'small')) { const d = gs.find(g => g.status == 'small').diodes[0]; once('coils' + id + d.o.id, () => stop(...smallDiode(d.o.me, me, d.max, Math.round(w.ma)), uniq([...on, d.o.id]))); }
      else if (gs.some(g => g.status == 'missing')) { const d = gs.find(g => g.status == 'missing').diodes[0]; once('coilm' + id + d.o.id, () => check(...diodeNoMax(d.o.me, me, Math.round(w.ma)), uniq([...on, d.o.id]))); }
    } else if (w.coil === undefined) once('coil' + id, () => check(...whichCoil(me), on));
  }
  // ---- Transistors: collector-emitter current, swapped C/E, BJT base drive, MOSFET gate voltage
  for (const o of parts) {
    const gWay = ways.find(w => w.o == o && w.gate), cWay = ways.find(w => w.o == o && w.press && !w.gate);
    if (!gWay || !cWay) continue;
    const sense = cWay.ohm > 0 ? cWay.ohm : CLEAR;
    const cRuns = states.filter(c => c.closed.includes(cWay) || c.resistors.includes(cWay)).flatMap(c => {
      const active = cWay.ohm > 0 ? c : { closed: c.closed.filter(w => w != cWay), resistors: [...c.resistors, { ...cWay, ohm: sense }] };
      const runs = [simulate(active, given(volts[1]), lit)];
      if (sure && actNets.length) runs.push(simulate(active, root => [...given(volts[1])(root), ...actNets.map(n => ({ net: n, v: pin.volts, kind: 'pin' }))], lit));
      return runs;
    }).filter(okAll);
    const cur = s => s.of(cWay.a) === undefined || s.of(cWay.b) === undefined ? 0 : (s.of(cWay.a) - s.of(cWay.b)) / sense * 1000;
    const fwdI = Math.max(0, ...cRuns.map(cur)), revI = Math.max(0, ...cRuns.map(s => -cur(s))), iC = Math.max(fwdI, revI);
    if (cWay.one && revI > .01 && fwdI <= .01) once('back' + o.id, () => stop(...transSwap(o.me, cWay.from, cWay.to), [o.id]));
    if (iC > .01) {
      if (cWay.max && iC > cWay.max + .01) once('tmax' + o.id, () => stop(...transOver(o.me, ma(iC), cWay.max), [o.id]));
      else if (!cWay.max) once('tnomax' + o.id, () => check(...transNoMax(o.me, ma(iC)), [o.id]));
    }
    if (gWay.v !== undefined) {
      const bare = every.some(s => s.held(gWay.a) && s.held(gWay.b) && s.across(gWay) > .01 || s.through(gWay) > ENDLESS);
      const iB = bare ? 0 : Math.max(0, ...every.filter(okAll).map(s => s.through(gWay)));
      if (iC > .01 && iB > .01) {
        if (gWay.gain && iB * gWay.gain < iC - .01) once('tbase' + o.id, () => stop(...transWeak(o.me, ma(iB), ma(iC), gWay.gain), [o.id]));
        else if (iB < iC / 10 - .01) once('tbase' + o.id, () => check(...transHot(o.me, ma(iB), ma(iC / 10)), [o.id]));
      }
    } else if (iC > .01) {
      const maxVgs = Math.max(0, ...every.filter(okAll).map(s => s.of(gWay.a) === undefined || s.of(gWay.b) === undefined ? 0 : s.of(gWay.a) - s.of(gWay.b)));
      if (maxVgs > .01) {
        if (gWay.vgs === undefined) once('mvgs' + o.id, () => check(...mosNoVgs(o.me), [o.id]));
        else if (maxVgs < gWay.vgs - .01) once('mvgs' + o.id, () => stop(...mosLow(o.me, V(maxVgs), gWay.vgs), [o.id]));
      }
    }
  }

  // ---- Resistors get hot, also from a pin that gives power
  const cold = [];
  for (const w of ways.filter(w => w.ohm > 0)) {
    const watt = most(seen, s => !s.resistors.includes(w) || s.of(w.a) === undefined || s.of(w.b) === undefined ? undefined : (s.of(w.a) - s.of(w.b)) ** 2 / w.ohm);
    if (watt > w.watt + 1e-9) stop(...tooHot(w.o.me, watt, w.watt), [w.o.id]);
    else if (w.watt && watt > w.watt / 2 + 1e-9) check(...warmHot(w.o.me, watt, w.watt), [w.o.id]);
    else if (watt && !w.watt) cold.push([w.o, watt]);
  }
  if (cold.some(([, watt]) => watt > MILD + 1e-9)) check(...howHot(and(uniq(cold.map(c => c[0].me))), Math.max(...cold.map(c => c[1])), cold.length > 1), uniq(cold.map(c => c[0].id)));

  // ---- All parts on one pin that gives power together
  const pinSupply = pin?.volts && (Object.keys(brain?.f.supply || {}).find(n => brain.f.supply[n].volts == pin.volts && !brain.f.supply[n].usb) || Object.keys(brain?.f.supply || {}).find(n => brain.f.supply[n].volts == pin.volts));
  const supplies = uniq([...gives, ...(pinSupply && ownOut > .01 ? [pinSupply] : [])]);
  // What the battery gives straight to the parts, without the main board. One of its two sides can be off, so each one counts by itself
  const fromCell = [...new Set([inPlus, plus].filter(Boolean))], cellGives = brain && cell ? most(shine.filter(s => !soft.length || !wild(s)), s => [...new Map(fromCell.filter(n => s.held(n)?.kind == 'cell').map(n => [s.root(n), Math.max(0, s.out(n) * 1000)])).values()].reduce((a, v) => a + v, 0)) ?? 0 : 0;
  let flow = (cell && brain ? brain.f.chargeMa || 0 : 0) + cellGives + fed.filter(f => f[1].kind == 'cell').reduce((s, f) => s + (f[0].f.ma || 0), 0) + (pinSupply ? 0 : ownOut); // The wire to ground can carry all of it, and the wires of a battery also what charges it
  const strong = [], netFlow = { ...signalFlow };
  for (const n of supplies) {
    const { spare, src: from } = brain.f.supply[n], wired = gives.includes(n), eat = fed.filter(f => f[1].kind == n).map(f => f[0]), calm = shine.filter(s => !soft.length || !wild(s)), back = wired && seen.some(s => (!soft.length || !wild(s)) && s.out(net(brain, n)) * 1000 < -.01);
    const base = wired ? most(calm, s => Math.max(0, s.out(net(brain, n)) * 1000)) ?? 0 : 0;
    const sinkExtra = wired ? Math.max(0, (most(allLo, s => Math.max(0, s.out(net(brain, n)) * 1000)) ?? 0) - base) : 0;
    const pinDraw = n == pinSupply ? ownOut : 0;
    const sum = eat.reduce((s, o) => s + (o.f.ma || 0), base + sinkExtra + pinDraw + (supplyDraw[n] || 0)), pinOf = `${powerName(brain.f, n)} pin`, on = uniq([brain.id, ...eat.map(o => o.id), ...(pinDraw > .01 ? outPins : []), ...(sinkExtra > .01 ? inPins : [])]), need = `about ${Math.ceil(sum - 1e-9)} mA`;
    flow += sum;
    if (wired) netFlow[net(brain, n)] = Math.max(netFlow[net(brain, n)] || 0, sum);
    if (back) stop(`Electricity goes backward into the ${pinOf}`, `Another source pushes electricity back into the ${pinOf} of ${brain.me}. This can break ${brain.me}.`, [brain.id]);
    if (sum > spare + .01) stop(`The ${pinOf} must give too much`, `The parts need about ${Math.round(sum)} mA. ${cap0(brain.me)} has about ${spare} mA left for them.`, on);
    else if (sum > 1e-9 && !spare) check(`Pinbin does not know what the ${pinOf} can give`, `The parts need ${need} from it. The record of ${brain.me} does not say how much it has left. ${ask}`, on);
    else if (eat.length && eat.every(o => o.f.ma > 0)) { const like = eat.filter(o => o.f.like); strong.push([`The ${pinOf} is strong enough`, `${cap0(and(eat.map(o => o.me)))} ${eat.length > 1 ? 'need' : 'needs'} ${need}. ${cap0(brain.me)} has about ${spare} mA left for them.${like.length ? ` The number for ${and(like.map(o => o.me))} comes from a similar one. Nobody has measured yours.` : ''}`, on, uniq([from, ...like.map(o => o.f.like)]).filter(Boolean).join(' ')]); }
  }
  netFlow.GND = flow;
  if (inPlus) netFlow[inPlus] = Math.max(netFlow[inPlus] || 0, (brain?.f.chargeMa || 0) + cellGives + fed.filter(f => f[1].kind == 'cell').reduce((s, f) => s + (f[0].f.ma || 0), 0));
  for (const n of Object.keys(by)) netFlow[n] = Math.max(netFlow[n] || 0, most(every.filter(okAll), s => Math.abs(s.out(n)) * 1000) || 0);
  {
    const l = brain && wireFlow(wire, flow); if (l) (l[0] == 'stop' ? stop : check)(l[1], l[2], [brain.id]);
    const byKind = {};
    for (const w of wires) if (w.off && w.k && wireParts[w.k]) {
      const i = netFlow[w.net] ?? flow, cur = byKind[w.k] ||= { i: 0, on: [] };
      if (i > cur.i + .01) Object.assign(cur, { i, on: [w.id] }); else if (i > cur.i - .01) cur.on.push(w.id);
    }
    for (const [k, { i, on }] of Object.entries(byKind)) {
      const r = wireFlow(wireParts[k], i);
      if (!r && !wireParts[k].fit?.amps && i > 0) check('Check the jumper wire limit', 'The record of ' + wireParts[k].name + ' does not say how much current it can carry. ' + ask, on);
      if (r) (r[0] == 'stop' ? stop : check)(r[1], r[2], on);
    }
  }
  if (L.some(l => l[0] == 'stop')) return L;
  if (fed.length) {
    const g = {}; for (const [o, s, top, empty] of fed) (g[top == empty ? V(top) : `${+empty.toFixed(1)} to ${V(top)}`] ||= []).push([o.me, s]);
    good.unshift(['No part gets too much voltage', `${Object.entries(g).map(([v, l]) => `${cap0(and(l.map(x => x[0])))} ${l.length > 1 ? 'get' : 'gets'} ${v}.`).join(' ')} ${fed.length > 1 ? 'Each of them' : 'It'} can take that.`, fed.map(f => f[0].id), uniq(fed.map(f => src(f[0])).filter(Boolean)).join(' ')]);
  }
  good.push(...strong, ...innerGood);
  return [...L, ...good.map(([t, b, on, s]) => ['none', t, b, on, s])];
}

// The common checks need only connections and limits. Battery voltage, charging,
// wire gauges and physical continuity stay with the assembly solver above.
function fixedCircuit(brain, parts, net, legs, ground, program, battery, faults) {
  const { pin, supply } = brain.f, record = FIT[brain.part], rails = new Map(), spare = {}, assigned = {};
  for (const [name, s] of Object.entries(supply)) {
    const rail = String(s.volts).replace('.', 'V') + (Number.isInteger(s.volts) ? 'V' : '');
    if (s.volts && net(brain, name)) rails.set(net(brain, name), rail);
    if (s.spare) spare[rail] = s.spare;
  }
  for (const n of legs(brain)) if (!ground.includes(n) && !supply[n]) assigned[net(brain, n)] = 'U.' + n;
  const board = { ...record, same: record?.same || [], me: brain.me, volts: pin.volts, most: pin.most, pinMax: pin.ma, all: pin.all, groups: pin.groups, spare };
  const cast = {};
  for (const o of parts) if (o != brain) {
    const f = { ...o.f }, wired = Object.fromEntries(legs(o).map(n => [n, rails.get(net(o, n)) || (voltsOf(net(o, n)) ? 'unfed_' + net(o, n) : net(o, n))]));
    if (f.gets?.length == 1) {
      const [from, lo, hi] = f.gets[0];
      f.volts ??= [lo, hi];
      if (f.ma > 0 && !f.ways?.some(w => w.ma && w.from == from)) f.ways = [...f.ways || [], { from, to: f.returnLeg || 'GND', one: 1, ma: f.ma }];
    }
    cast[o.id] = { ...o, legs: wired, f };
  }
  return circuit({ cast, main: { f: board }, data: { board: brain.part }, plan: { pin: assigned }, program, wires: () => [], battery, faults });
}
