import { programPins } from './pins.js';
// What the checks for a breadboard and the checks for a board for solder share. No part is named here, and each number of a part comes from its record.
import { cap0 } from './core.js';

export const POW_LEG = /^(VCC|VDD|VIN|V\+|5V|3V3|3\.3V|VBUS|PWR)$/i;

// Some records give only a voltage range and wire colors. If the only
// possible sources are signal pins, we need the current before we can plan.
export function supplyFaults(parts, net, signal) {
  const rows = [];
  for (const o of parts) {
    const f = o.f;
    if (!(f.gets?.length || f.volts || f.needs) || f.ma > 0) continue;
    const legs = (f.legs || []).map(([l]) => l).filter(l => net(o, l) && !f.gives?.includes(l));
    const feeds = f.gets?.length ? f.gets.map(([l]) => l) : legs.filter(l => POW_LEG.test(l));
    const unknown = l => !(f.ways || []).some(w => w.ma > 0 && w.from == l);
    const onPin = l => signal(net(o, l));
    const suspect = feeds.length ? feeds.some(l => onPin(l) && unknown(l))
      : legs.some(onPin) && legs.every(l => net(o, l) == 'GND' || onPin(l)) && legs.every(unknown);
    if (suspect) rows.push(['stop', `${cap0(o.me)} needs a power pin`,
      'Only a signal pin can give it power here. Too much current can break the pin. Use a power pin with the correct voltage and current limit. To use a signal pin, get the maximum current in mA from the maker. Check the pin limit first.', [o.id]]);
  }
  return rows;
}

export const ASK = 'Ask your agent for the maker’s sheet before you add power.';
// A coil, as in a motor or a relay, pushes back with many volts at the moment when it stops. A diode beside it leads this around: from the minus side of the coil to its plus side. A resistor on that way must be small: all that goes through the coil goes through it too, and with more than PUSH volts there the push is not led around.
// ways: what can carry electricity, each with a and b. high, low: the two sides of the coil while it runs.
const PUSH = 5; // V
export function guardOf(ways, coil, high, low, supplies = []) {
  const maxOhm = PUSH / (coil.ma / 1000);
  const reach = (start, targets, diodeOk) => {
    const best = new Map(), q = [[start, false, 0, []]];
    let win = null;
    while (q.length) {
      q.sort((a, b) => a[2] - b[2]);
      const [n, hasD, ohm, ds] = q.shift(), k = `${n}|${hasD ? 1 : 0}`;
      if (best.has(k) && best.get(k) <= ohm + 1e-9) continue;
      best.set(k, ohm);
      if (hasD && targets.includes(n)) { win = { ohm, diodes: ds }; break; }
      for (const w of ways) {
        if (w.o == coil.o) continue;
        if (w.diode) {
          if (w.a == n && diodeOk(w)) q.push([w.b, true, ohm, [...ds, w]]);
        } else if (w.ohm !== undefined && !w.sense) {
          const next = ohm + w.ohm;
          if (next <= maxOhm + 1e-9) {
            if (w.a == n) q.push([w.b, hasD, next, ds]);
            else if (w.b == n) q.push([w.a, hasD, next, ds]);
          }
        }
      }
    }
    return win;
  };
  const checkTier = diodeOk => {
    const direct = reach(low, [high], diodeOk);
    if (direct) return direct;
    if (supplies.length && high != 'GND' && low != 'GND' && !supplies.includes(high) && !supplies.includes(low)) {
      const p1 = reach(low, supplies, diodeOk), p2 = reach('GND', [high], diodeOk);
      if (p1 && p2 && p1.ohm + p2.ohm <= maxOhm + 1e-9) return { ohm: p1.ohm + p2.ohm, diodes: [...p1.diodes, ...p2.diodes] };
    }
    return null;
  };
  if (checkTier(w => w.max >= coil.ma - .01)) return { status: 'ok' };
  const miss = checkTier(w => w.max === undefined || w.max >= coil.ma - .01);
  if (miss) return { status: 'missing', diodes: miss.diodes.filter(w => w.max === undefined) };
  const small = checkTier(() => true);
  if (small) return { status: 'small', diodes: small.diodes.filter(w => w.max < coil.ma - .01) };
  return { status: 'none' };
}
export const noDiode = me => [`${cap0(me)} has no diode`, `When ${me} stops, it pushes back for a moment with many volts. This can break the part that switches it. It needs a diode beside it that takes this push.`];
export const smallDiode = (me, coilMe, max, need) => [`${cap0(me)} is too small for ${coilMe}`, `When ${coilMe} stops, about ${need} mA goes through ${me}. It can take ${max} mA at most, and it can break. Use a stronger diode.`];
export const diodeNoMax = (me, coilMe, need) => [`Pinbin does not know what ${me} can take`, `When ${coilMe} stops, about ${need} mA goes through ${me}. Its record does not say how many mA it can take. ${ASK}`];
export const whichCoil = me => [`Does ${me} need a diode?`, `A motor or a relay pushes back with many volts when it stops, and then it needs a diode beside it. The record of ${me} does not say if it does this. ${ASK}`];
export const swapped = me => [`${cap0(me)} is the wrong way around`, `Plus and minus are swapped at ${me}. This can break it.`];
export const dark = me => [`${cap0(me)} is the wrong way around`, `Nothing can go through ${me} like this, so it stays dark.`];
export const openDiode = me => [`${cap0(me)} is the wrong way around`, 'It leads plus straight to minus. Wires can get very hot.'];
export const tooHot = (me, watt, max) => [`${cap0(me)} gets too hot`, `It must take ${+watt.toPrecision(2)} W, and it can take ${max} W. It needs more Ω.`];
export const warmHot = (me, watt, max) => [`${cap0(me)} gets hot`, `It must take ${+watt.toPrecision(2)} W, which is more than half of ${max} W. It gets hot, do not touch it. Use a resistor with more Ω or more W.`];
export const closeLight = (me, high, max) => [`${cap0(me)} is close to its limit`, `If the power is a little higher or the resistor has 5 % less Ω, about ${high} can go through ${me}. It can take ${max} mA. Use a resistor with more Ω.`];
export const howHot = (who, watt, many) => [`Pinbin does not know how hot ${who} can get`, `No record says how many W ${many ? 'they' : 'it'} can take. Here it is up to ${+watt.toPrecision(2)} W. ${ASK}`];
export const transOver = (me, flow, max) => [`Too much goes through ${me}`, `It must switch about ${flow}, and ${me} can take ${max} mA at most. It can get very hot and break. It needs a stronger transistor.`];
export const transNoMax = (me, flow) => [`Pinbin does not know what ${me} can switch`, `It must switch about ${flow}, and its record does not say how many mA it can take. ${ASK}`];
export const transSwap = (me, a, b) => [`${cap0(me)} is the wrong way around`, `Legs ${a} and ${b} are swapped at ${me}. This can break it.`];
export const transHot = (me, base, need) => [`${cap0(me)} can get hot`, `Its base gets only about ${base}, and the load needs about ${need} to turn it all the way on. It can get hot. Ask your agent if the base resistor needs less Ω.`];
export const transWeak = (me, base, load, gain) => [`${cap0(me)} does not turn all the way on`, `Its base gets about ${base}, and with a gain of ${gain} it cannot switch ${load}. It can get very hot and break. Use a smaller base resistor or another transistor.`];
export const mosLow = (me, got, need) => [`${cap0(me)} does not turn all the way on`, `Its gate gets ${got}, and ${me} needs ${need} V there to turn all the way on. It can get very hot and break. Use a transistor made for this voltage.`];
export const mosNoVgs = me => [`Pinbin does not know what voltage turns ${me} on`, `Its record does not say how many volts its gate needs to turn all the way on. ${ASK}`];
// The most that goes through one wire, against what its record says that it can take. Without that number, Pinbin asks above 500 mA: that is what a USB cable gives
export const wireFlow = (wire, mA) => { const amps = wire?.fit?.amps, me = wire ? `“${wire.name}”` : 'its wire', flow = `Up to about ${Math.round(mA)} mA can go through one wire.`;
  return amps && mA > amps * 1000 + .01 ? ['stop', 'A wire is too thin', `${flow} ${cap0(me)} can take ${Math.round(amps * 1000)} mA at most. It can get very hot. Use a thicker wire.`] : !amps && mA > 500 + .01 ? ['check', 'Pinbin does not know what the wires can take', `${flow} The plan does not say how much ${me} can take. ${ASK}`] : null; };

// For through-hole resistors only. Check every recorded rating, even below this threshold.
export const MILD = .1;
export const applies = (when, parts, code) => when != 'switch' || /\bINPUT_PULLDOWN\b/.test(code) ||
  parts.some(o => o.f.ways?.some(w => w.at || w.press && !o.f.ways.some(x => x.gate)));

export function projectWarnings(parts, code, board) {
  const rows = parts.filter(o => o.f.conflict).map(o => ['stop', 'Check the record of ' + o.me, o.f.conflict, [o.id]]);
  for (const o of parts) if (o.f.limitCheck) rows.push(['check', 'Check the limits of ' + o.me, o.f.limitCheck, [o.id]]);
  if (code && programPins(code).unresolved.size) rows.push(['check', 'Check the program pins', 'Pinbin cannot follow every pin in the program. Compare the pins used by ' + [...programPins(code).unresolved].join(', ') + ' with the wiring before you build.', [board]]);
  if (code) rows.push(['check', 'Check the program', 'Pinbin did not compile the program. Ask your agent to check this copy for your board and its libraries before you build.', [board]]);
  return rows;
}

// A connection name is a label. Compare what the two endpoints do.
// A device may mark SPI clock and data SCL and SDA. With a separate
// data input the SDA label is ambiguous and may even mean chip select.
const roles = new Map([
  ['SDA', 'data'], ['SCL', 'clock'], ['SCK', 'clock'], ['SCLK', 'clock'],
  ['MOSI', 'data'], ['COPI', 'data'], ['MISO', 'return data'], ['CIPO', 'return data'],
  ['SS', 'select'], ['CS', 'select']
]);
const roleOf = name => roles.get(name?.toUpperCase());
export function busFaults(parts, netOf = (o, leg) => o.legs[leg], board = {}, program = '') {
  const rows = [], signals = new Map(), pins = new Map();
  for (const [name, pin] of Object.entries(board.bus || {})) pins.set(pin, name);
  for (const group of board.same || []) if (roleOf(group[0])) for (const pin of group) pins.set(pin, group[0]);
  const main = parts.find(o => o.id == board.id);
  const fixed = new Set(['GND', ...board.power || []]);
  if (main) for (const pin of [...Object.keys(main.f?.supply || {}), ...main.f?.gndPins || []]) fixed.add(netOf(main, pin));
  const signal = n => n && !fixed.has(n) && !/^\d+V\d*$/.test(n);
  // Breadboard bus connections select a specific pin in needOf. Solder
  // connections instead name the physical pin in the project or variant.
  for (const [pin, name] of pins) {
    const n = main ? netOf(main, pin) : name;
    if (signal(n) && roleOf(name)) signals.set(n, { role: roleOf(name), at: pin });
  }
  for (const o of parts) {
    if (o == main) continue;
    const legs = o.f?.legs?.map(([leg]) => leg) || Object.keys(o.legs || {});
    const hasData = legs.some(k => /^(MOSI|COPI|DIN|SDI)$/i.test(k));
    const spi = legs.some(k => /^(SCK|SCLK|CS|SS)$/i.test(k));
    const ends = [];
    for (const leg of legs) {
      const net = netOf(o, leg);
      if (!signal(net)) continue;
      const at = o.id + '.' + leg;
      if (/^SDA$/i.test(leg) && hasData) {
        rows.push(['check', 'Check the role of ' + at, 'The part has a separate data input. Check what this leg does in the selected mode before you connect it.', [o.id]]);
        continue;
      }
      let role = roleOf(leg);
      if (spi && /^(SDI|DIN)$/i.test(leg)) role = 'data';
      if (spi && /^(SDO|DOUT)$/i.test(leg)) role = 'return data';
      if (role) ends.push({ role, net, at });
    }
    for (const { role, net, at } of ends) {
      const other = signals.get(net), label = roleOf(net);
      const conflict = other && other.role != role;
      // A software bus can use ordinary pins. A reciprocal swap on two
      // declared program pins is stronger evidence than a single label.
      const declared = n => programPins(program).uses.has(n);
      const reversed = !other && label && label != role && declared(net) &&
        ends.some(e => e.role == label && roleOf(e.net) == role && declared(e.net));
      if (conflict || reversed) {
        const why = conflict ? `${other.at} is a ${other.role} pin.` : 'The program pins for these two signals are reversed.';
        rows.push(['stop', 'The bus wires do not match', `${at} is on ${net}. ${why} Check the ${role} connection.`, [o.id]]);
      } else if (!other && label && label != role) {
        rows.push(['check', 'Check the signal at ' + at, `The connection is called ${net}. Check the pin function in the program and the part sheet.`, [o.id]]);
      }
      if (!other) signals.set(net, { role, at });
    }
  }
  return rows;
}
