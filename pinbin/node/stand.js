// Does a 3D model stand in its holes? The agent writes how it stands, and a wrong number lets the part float above the breadboard or sink into it.
import { bounds, laid, moved } from '../static/js/engine/own-shape.js';
import { PLUGS, faceOf, gapsOf, lieOf, seatOf, socketOf } from '../static/js/engine/fit.js';
import { PITCH } from '../static/js/engine/drawing.js';

const boxes = (d, items) => laid(d, items, undefined, 1).flatMap(({ i, at }) => { const r = bounds(i); return at.map(o => { const l = [r[0], r[3]].flatMap(x => [r[1], r[4]].flatMap(y => [r[2], r[5]].map(z => moved(o, [x, y, z])))); return [0, 1, 2].map(k => [Math.min(...l.map(p => p[k])), Math.max(...l.map(p => p[k]))]); }); });
const n1 = v => +v.toFixed(1);
// Does the plug of the USB cable go into the socket of the model? Then one thing of the model is around its metal
export function plugged(d, fit) {
  const b = fit?.board, own = Array.isArray(fit?.legs); if (!d?.items || !Array.isArray(b?.usb)) return []; const items = own ? seatOf(d, fit) : d.stand?.items || [{ is: 'self' }]; if (!items) return [];
  const plug = PLUGS[socketOf(b)]; if (!plug) return [];
  const [w, h] = plug.metal, [x, y, up] = b.usb, z = up + (own ? faceOf(d, fit) : 0), all = boxes(d, items), about = (r, v, half) => r[0] <= v - half + .3 && r[1] >= v + half - .3;
  if (all.some(([a, c, e]) => about(e, z, h / 2) && (about(a, x, w / 2) && about(c, y, 1) || about(a, x, 1) && about(c, y, w / 2)))) return [];
  return [`board.usb: the model has no USB socket around that place, so the plug of the cable hangs in the air. usb must be the middle of the socket: x, y, and the height above the face of the board`];
}
// A loose part has its pins in two places: in its record, for the wires, and in its model, for the picture. If they differ, the plug hangs in the air beside the pin
export function apart(d, fit) {
  const k = ['board', 'screen', 'beside'].find(k => fit?.[k]?.pins), b = fit?.[k]; if (!b || !d?.items || Array.isArray(fit.legs)) return [];
  const l = gapsOf(d, b.pins, lieOf(d, b)), off = l.filter(g => g[1] !== null && +g[1].toFixed(2) > 1).sort((a, c) => c[1] - a[1]), none = l.filter(g => g[1] === null), names = l => `${l.slice(0, 4).join(', ')}${l.length > 4 ? ` and ${l.length - 4} more` : ''}`, out = [];
  if (off.length) out.push(`${k}.pins: these pins are not where the 3D model has them: ${names(off.map(([n, g]) => `${n} (${n1(g)} mm)`))}. Then a plug hangs in the air beside its pin. Compare both places with the photo, and correct the wrong one`);
  if (none.length) out.push(`pins: the 3D model has no pin with the name ${names(none.map(g => g[0]))}, so Pinbin cannot compare its place with ${k}.pins. Use the same names in both`);
  return out;
}
export function standing(d, fit) { // d: the model. fit: where the legs of the part are. The answer is a list of texts for the agent
  if (!Array.isArray(fit?.legs)) return [];
  if (!d?.stand?.items) return d?.items && !fit.board ? ['stand: this part stands in a breadboard, so its 3D model needs stand. Without stand, projects show a plain gray block instead of the model. See "How it stands in a project" in guide("model").'] : [];
  const all = boxes(d, d.stand.items), legs = fit.legs.filter(l => l.slice(1).every(Number.isFinite)), out = [];
  const at = ([, x, y]) => all.filter(([a, b]) => x * PITCH > a[0] - .8 && x * PITCH < a[1] + .8 && y * PITCH > b[0] - .8 && y * PITCH < b[1] + .8).map(b => b[2][0]), low = legs.map(l => Math.min(...at(l))), up = legs.filter((l, i) => low[i] > -1);
  if (up.length) { const z = Math.min(...up.map(l => low[legs.indexOf(l)])); out.push(`stand: nothing goes into the hole of ${up.slice(0, 4).map(l => l[0]).join(', ')}${up.length > 4 ? ` and ${up.length - 4} more` : ''}. ${Number.isFinite(z) ? `The lowest point there is at z ${n1(z)}, so the part floats. A leg must go to about z -4.` : 'The model has nothing at that place. Compare the places of the legs in fit with stand.'}`); }
  const deep = all.filter(([a, b, c]) => a[1] - a[0] > 3 && b[1] - b[0] > 3 && c[0] < -.5).map(b => b[2][0]); // A leg is thin, so anything wider belongs above the holes
  if (deep.length) out.push(`stand: a part of the body is at z ${n1(Math.min(...deep))}. The surface of the breadboard is at z 0, so the part sinks into it.`);
  return out;
}
