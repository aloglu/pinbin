// What the checks for a breadboard and the checks for a board for solder share. No part is named here, and each number of a part comes from its record.
import { cap0 } from './core.js';

export const ASK = 'Ask your agent for the maker’s sheet before you add power.';
// A coil, as in a motor or a relay, pushes back with many volts at the moment when it stops. A diode beside it leads this around: from the minus side of the coil to its plus side. A resistor on that way must be small: all that goes through the coil goes through it too, and with more than PUSH volts there the push is not led around.
// ways: what can carry electricity, each with a and b. high, low: the two sides of the coil while it runs.
const PUSH = 5; // V
export function guarded(ways, coil, high, low) {
  const seen = new Set(), todo = [[low, false]]; for (const [n, diode] of todo) {
    if (n == high && diode) return true; if (seen.has(n + diode)) continue; seen.add(n + diode);
    for (const w of ways) if (w.o != coil.o && (w.diode || w.ohm && w.ohm * coil.ma / 1000 <= PUSH)) for (const [a, b] of w.diode ? [[w.a, w.b]] : [[w.a, w.b], [w.b, w.a]]) if (a == n) todo.push([b, diode || !!w.diode]);
  }
  return false;
}
export const noDiode = me => [`${cap0(me)} has no diode`, `When ${me} stops, it pushes back for a moment with many volts. This can break the part that switches it. It needs a diode beside it that takes this push.`];
export const whichCoil = me => [`Does ${me} need a diode?`, `A motor or a relay pushes back with many volts when it stops, and then it needs a diode beside it. The record of ${me} does not say if it does this. ${ASK}`];
export const swapped = me => [`${cap0(me)} is the wrong way around`, `Plus and minus are swapped at ${me}. This can break it.`];
export const dark = me => [`${cap0(me)} is the wrong way around`, `Nothing can go through ${me} like this, so it stays dark.`];
export const openDiode = me => [`${cap0(me)} is the wrong way around`, 'It leads plus straight to minus. Wires can get very hot.'];
export const tooHot = (me, watt, max) => [`${cap0(me)} gets too hot`, `It must take ${+watt.toPrecision(2)} W, and it can take ${max} W. It needs more Ω.`];
export const howHot = (who, watt, many) => [`Pinbin does not know how hot ${who} can get`, `No record says how many W ${many ? 'they' : 'it'} can take. Here it is up to ${+watt.toPrecision(2)} W. ${ASK}`];
export const transOver = (me, flow, max) => [`Too much goes through ${me}`, `It must switch about ${flow}, and ${me} can take ${max} mA at most. It can get very hot and break. It needs a stronger transistor.`];
export const transNoMax = (me, flow) => [`Pinbin does not know what ${me} can switch`, `It must switch about ${flow}, and its record does not say how many mA it can take. ${ASK}`];
export const transSwap = (me, a, b) => [`${cap0(me)} is the wrong way around`, `Legs ${a} and ${b} are swapped at ${me}. This can break it.`];
export const transHot = (me, base, need) => [`${cap0(me)} can get hot`, `Its base gets only about ${base}, and the load needs about ${need} to turn it all the way on. It can get hot. Ask your agent if the base resistor needs less Ω.`];
export const transWeak = (me, base, load, gain) => [`${cap0(me)} does not turn all the way on`, `Its base gets about ${base}, and with a gain of ${gain} it cannot switch ${load}. It can get very hot and break. Use a smaller base resistor or another transistor.`];
export const mosLow = (me, got, need) => [`${cap0(me)} does not turn all the way on`, `Its gate gets ${got}, and ${me} needs ${need} V there to turn all the way on. It can get very hot and break. Use a transistor made for this voltage.`];
export const mosNoVgs = me => [`Pinbin does not know what voltage turns ${me} on`, `Its record does not say how many volts its gate needs to turn all the way on. ${ASK}`];
