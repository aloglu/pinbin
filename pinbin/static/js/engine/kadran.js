// Kadran V2 in two variants. The parts and the connections come from the owner’s guide. The solder planner chose the ways of the wires, the places of the small parts and four pins.
// A hole is [column 1 to 18, row 1 to 24], seen from the side with the parts. The middle of the board is 0, 0.
import { ST } from '../state.js';
import { ART, C, L, PITCH, R, T, marksF, mount, n2, seq, silk } from './drawing.js';
import { BLACK, BLUE, BROWN, DESK, GREEN, GREY, ORANGE, PLAN, PURPLE, RED, WHITE, YEL, asBuilt, colourChecks } from './core.js';
import { APART, EC, OFF, act, encTop, meterStep, res5 } from './parts/boards.js';
import { netsOf, softPath, solderer, wireOrder } from './solder.js';
import { KADRAN_BOARD } from './kadran-board.js';
import { cellTop, xiaoTop } from './parts/xiao-and-power.js';
import { knobTop } from './parts/modules.js';

export const KX = c => (c - 9.5) * PITCH, KZ = r => (r - 12.5) * PITCH;
const { need: KNEED, plan: KPLAN } = KADRAN_BOARD;
export const KH = { ...KNEED.at, ...KPLAN.at };
const KBOARD0 = solderer(KNEED);
export const SPINS = ['RST', 'CS', 'DC', 'SDA', 'SCL', 'sGND', 'VCC'];
// ---- Parts
// ---- Wires. The plan says which points they join. The words come from the point where a wire ends.
const KNAME = { GND: 'GND of the XIAO', '3V3': '3V3 of the XIAO', '5V': '5V of the XIAO', sGND: 'GND of the screen', VCC: 'VCC of the screen', RST: 'RST of the screen', CS: 'CS of the screen', DC: 'DC of the screen', SDA: 'SDA of the screen', SCL: 'SCL of the screen' };
const KSHORT = { sGND: 'GND', r1a: 'Resistor', r1b: 'Resistor', r2a: 'Resistor', r2b: 'Resistor', xP: 'XIAO +', xM: 'XIAO −', sw1: 'OFF', sw2: 'Middle', sw3: 'ON', cAdcA: '100 nF', cAdcB: '100 nF', cElP: '47 µF +', cElN: '47 µF −', cDecP: '100 nF', cDecN: '100 nF', jstP: 'Battery +', jstN: 'Battery −', eVIN: 'VIN', eGND: 'GND', eSCL: 'SCL', eSDA: 'SDA', cEnvP: '100 nF', cEnvN: '100 nF', encA: 'CLK', encG: 'Knob GND', encB: 'DT', encSW: 'Knob SW', encSG: 'Knob GND' };
const kv = () => ST.v?.kadran || 'v2', V2 = 'v2', D0 = 'd0';
const KTO = { // For the end of each wire: its name, and why it is there
  sGND: ['Screen ground', 'It is the way back for the electricity that the screen uses.'], cAdcB: ['Ground for the battery measurement', 'The small capacitor needs ground to keep the measurement calm.'], r2b: ['Ground of the resistors', 'The two resistors end at ground. Without it, the battery measurement is wrong.'],
  cDecN: ['Ground of the screen capacitor', 'This capacitor helps the screen. Its other leg gets 3.3 V later.'], cElN: ['Ground of the big capacitor', 'Its minus leg belongs to ground. The pale stripe marks this leg.'], cEnvN: ['Ground of the sensor capacitor', 'This capacitor helps the sensor. Its other leg gets 3.3 V later.'],
  eGND: ['Sensor ground', 'It is the way back for the electricity that the sensor uses.'], encG: ['Knob ground', 'The knob needs ground to show that it turns.'], encSG: ['Ground of the knob button', 'The button inside the knob has a ground leg of its own.'], xM: ['Battery minus', 'It is the way back to the battery. It joins the other ground wires inside the XIAO.'],
  SDA: ['Screen, SDA', 'It carries the picture to the screen.', YEL], SCL: ['Screen, SCL', 'It keeps the messages in step, like a drum.', ORANGE], DC: ['Screen, DC', 'It tells the screen if the next message is a picture or a command.', GREEN], CS: ['Screen, CS', 'It tells the screen that a message is for it.', BLUE], s_RST: ['Screen restart', 'The program can restart the screen through this wire.', WHITE],
  encA: ['Knob, CLK', 'It tells the XIAO that the knob turns.', BROWN], encB: ['Knob, DT', 'With CLK, it shows the direction in which you turn the knob.', ORANGE], encSW: ['Knob button', 'It tells the XIAO that you pressed the knob.', PURPLE], eSCL: ['Sensor, SCL', 'It keeps the messages of the sensor in step.', GREEN], eSDA: ['Sensor, SDA', 'It brings the measurements to the XIAO.', BLUE],
  VCC: ['Screen power', 'It brings 3.3 V to the screen.'], cDecP: ['Power of the screen capacitor', 'When the screen needs more electricity for a moment, this capacitor helps out.'], cElP: ['Power of the big capacitor', 'It takes 3.3 V to the plus leg. The pale stripe marks the other leg.'], cEnvP: ['Power of the sensor capacitor', 'When the sensor needs more electricity for a moment, this capacitor helps out.'], eVIN: ['Sensor power', 'It brings 3.3 V to the sensor.'],
  p_RST: ['Hold the screen’s restart pin', 'This pin must have 3.3 V while the screen works. In V2, pin D0 does this. Here a wire does it, so D0 is free.'], sw2: ['Battery plus to the switch', 'The electricity of the battery goes through the switch first.'], r1a: ['Battery voltage to the resistors', 'With the switch ON, the XIAO can measure the battery.'], xP: ['Switch to the XIAO', 'With the switch ON, the battery feeds the XIAO.'],
};
const ktell = w => { // The points of the battery measurement can come in any order, so their words depend on both ends
  if (w.net != 'HALF') return KTO[w.id] || KTO[w.b]; const two = [w.a, w.b].every(k => /^r/.test(k)); return two ? ['Join the two resistors', kbare(w) ? 'Use a piece that you cut off a resistor leg. The holes are next to each other.' : 'Between them, the battery voltage is only half.', GREY] : w.a == KPLAN.pin.HALF ? ['Battery measurement', `Pin ${w.a} measures half of the battery voltage here.`, GREY] : ['Capacitor of the battery measurement', 'The small capacitor keeps the battery measurement calm.', GREY]; };
const kbare = w => Math.abs(KH[w.a][0] - KH[w.b][0]) + Math.abs(KH[w.a][1] - KH[w.b][1]) == 1 && [w.a, w.b].every(k => /^r/.test(k)); // Two resistor legs side by side
const kplan = (v = kv()) => wireOrder(KNEED, KPLAN, v).map(w => { const [t, why, c] = ktell(w), bare = kbare(w); return { ...w, t, why: why + (w.a == '3V3' ? ' Count carefully: GND is the hole next to 3V3.' : ''), under: true, c: bare ? '#c3c7ca' : c || (w.job == 'g' ? BLACK : RED), ...(bare && { bare: 1 }) }; });
export const kwires = v => asBuilt('kadran', kplan(v));
const kid = (...l) => { const W = kplan(); return l.map(k => W.find(w => w.b == k)?.id).filter(Boolean); }; // kid: the wires that end at these points
const kjudge = W => { const at = Object.fromEntries(Object.entries(KH)); return KBOARD0.judge(W, at, netsOf(KNEED, KPLAN, kv())); };
const kstops = W => kjudge(W).bad.map(([kind, k, w]) => { const n = W.find(x => x.a + '-' + x.b == w), name = n ? `“${n.t}”` : 'A wire', on = n ? [n.id] : null; return ['stop', kind == 'covers' ? 'A wire lies over a point that you still need' : 'A wire of this plan is wrong', `${kind == 'covers' ? `${name} lies over ${KNAME[k] || kleg(k, 1)?.[1] || k}. You cannot solder that point anymore.` : `${name} does not join what this project needs.`} Do not solder. Your agent must correct the plan first.`, on]; });
// ---- Finding a hole without letters: count from a corner, or from a part that is already on the board
const KSOCK = [['sockU', 'the upper XIAO socket', 12, 18], ['sockL', 'the lower XIAO socket', 12, 24], ['sockS', 'the screen socket', 6, 16]];
// A leg gets its name from what a person sees: left and right swap when the board lies on its face.
const KFOR = { capAdc: ['for the battery measurement', 'next to the resistors'], capEnv: ['for the sensor', 'next to the sensor'], capDec: ['for the screen', 'next to the screen socket'] }, KCAP = Object.fromEntries([['capAdc', 'cAdcA', 'cAdcB'], ['capEnv', 'cEnvP', 'cEnvN'], ['capDec', 'cDecP', 'cDecN']].flatMap(([id, p, q]) => [[p, [id, q]], [q, [id, p]]])), KRES = ['r1a', 'r1b', 'r2a', 'r2b'].sort((a, b) => KH[a][0] - KH[b][0]);
export function kleg(k, bk) {
  const c = KCAP[k], i = KRES.indexOf(k), flip = d => bk ? -d : d; if (i >= 0) { const n = bk ? 3 - i : i; return ['res', n % 3 ? `the second resistor leg from the ${n < 2 ? 'left' : 'right'}` : `the resistor leg at the ${n ? 'right' : 'left'} end`]; } if (!c) return KLEG[k];
  const dc = flip(KH[k][0] - KH[c[1]][0]), dr = KH[k][1] - KH[c[1]][1]; const side = bk && c[0] == 'capAdc' ? `, on the ${flip(KH.cAdcA[0] - KH.cDecP[0]) < 0 ? 'left' : 'right'}` : ''; // On the back, a place says more than a job. While the parts go in, the job says more, because the sensor and the screen socket are not there yet.
  return [c[0], `the ${dc ? dc < 0 ? 'left' : 'right' : dr < 0 ? 'upper' : 'lower'} leg of the capacitor ${KFOR[c[0]][bk]}${side}`];
}
const KLEG = { cElP: ['c47', 'the plus leg of the big capacitor'], cElN: ['c47', 'the minus leg of the big capacitor'], sw1: ['slide', 'the top leg of the switch'], sw2: ['slide', 'the middle leg of the switch'], sw3: ['slide', 'the bottom leg of the switch'], jstP: ['jstB', 'plus of the battery socket'], jstN: ['jstB', 'minus of the battery socket'], xP: ['jstX', 'plus of the XIAO battery socket'], xM: ['jstX', 'minus of the XIAO battery socket'], eVIN: ['aht', 'VIN of the sensor'], eGND: ['aht', 'GND of the sensor'], eSCL: ['aht', 'SCL of the sensor'], eSDA: ['aht', 'SDA of the sensor'], encA: ['enc', 'CLK of the knob'], encG: ['enc', 'GND of the knob'], encB: ['enc', 'DT of the knob'], encSW: ['enc', 'SW of the knob'], encSG: ['enc', 'the second GND of the knob'] };
const KORD = ['first', 'second', 'third', 'fourth'];
export const many = (n, w) => `${n} ${n == 1 ? 'hole' : 'holes'} ${w}`;
function kref(k, bk, have) { // From which known hole a person counts to this one. have: the parts that are on the board already
  const t = KH[k], vc = c => bk ? 19 - c : c, lr = c => vc(c) < 10 ? 'left' : 'right'; const leg = kleg(k, bk); if (leg && have.includes(leg[0])) return { say: leg[1] };
  for (const [id, n, c0, row] of KSOCK) if (row == t[1] && t[0] >= c0 && t[0] < c0 + 7 && have.includes(id)) { const i = Math.abs(vc(t[0]) - Math.min(vc(c0), vc(c0 + 6))); return { say: i == 3 ? `the middle hole of ${n}` : `the ${KORD[Math.min(i, 6 - i)]} hole from the ${i < 3 ? 'left' : 'right'} in ${n}` }; }
  const L = [[1, 1], [18, 1], [1, 24], [18, 24]].map(h => [h, `the ${h[1] == 1 ? 'top' : 'bottom'} ${lr(h[0])} corner hole`]); for (const l of [...KRES, ...Object.keys(KCAP), ...Object.keys(KLEG)]) { const g = kleg(l, bk); if (have.includes(g[0])) L.push([KH[l], g[1]]); } for (const [id, n, c0, row] of KSOCK) if (have.includes(id)) for (const c of [c0, c0 + 6]) L.push([[c, row], `the ${vc(c) < vc(c0 * 2 + 6 - c) ? 'left' : 'right'} end of ${n}`]);
  const [m, n] = L.map(l => [l, Math.abs(vc(t[0]) - vc(l[0][0])) + Math.abs(t[1] - l[0][1]) + (t[0] != l[0][0] && t[1] != l[0][1] ? 2.5 : 0)]).sort((a, b) => a[1] - b[1])[0]; if (!n) return { say: m[1] };
  const dc = vc(t[0]) - vc(m[0][0]), dr = t[1] - m[0][1]; return { from: m[0], to: t, dc, dr, say: `the hole ${[dr && many(Math.abs(dr), dr < 0 ? 'up' : 'down'), dc && many(Math.abs(dc), dc < 0 ? 'left' : 'right')].filter(Boolean).join(' and ')} from ${m[1]}` };
}
export const kspot = (k, bk, have) => kref(k, bk, have).say;
const KALL = ['res', 'capAdc', 'capEnv', 'capDec', 'c47', 'slide', 'jstB', 'jstX', 'sockL', 'sockU', 'sockS', 'aht', 'enc'], kend = k => { const s = kspot(k, 1, KALL); return KNAME[k] || /^D\d/.test(k) ? `${KNAME[k] || k + ' of the XIAO'} (${s})` : s; };
export const KFIT = [];
const kway = (a, b) => { const dc = KH[b][0] - KH[a][0], dr = KH[b][1] - KH[a][1]; return dc ? many(Math.abs(dc), `to the ${dc < 0 ? 'left' : 'right'}`) : many(Math.abs(dr), dr < 0 ? 'up' : 'down'); }; // The parts, low ones first: id, title, legs, text. $a and $b stand for the places of the legs.
export const fit = (id, t, legs, b, on = [id]) => KFIT.push({ id, t, legs, b, on });
fit('res', 'Two 220 kΩ resistors', KRES, `They lie in one row. The left leg goes into $a. Its other leg goes ${kway(KRES[0], KRES[1])}. The second resistor starts in the next hole. Either way around works.`, ['r1', 'r2']);
for (const [id, t, a, b] of [['capAdc', 'Small capacitor for the battery measurement', 'cAdcA', 'cAdcB'], ['capEnv', 'Small capacitor for the sensor', 'cEnvP', 'cEnvN'], ['capDec', 'Small capacitor for the screen', 'cDecP', 'cDecN']]) fit(id, t, [a, b], `One leg goes into $a. The other goes ${kway(a, b)}. Either way around works.`);
fit('c47', 'Big capacitor', ['cElP', 'cElN'], `The plus leg goes into $a. The leg next to the pale stripe is minus. It goes ${kway('cElP', 'cElN')}. Check this twice: the wrong way around, it can burst.`);
fit('slide', 'Slide switch', ['sw1', 'sw2', 'sw3'], 'Cut off or flatten its two wide metal tabs. Its three legs go into the left column: $a, and the two holes below it. The lever points out of the board.');
fit('jstB', 'Battery socket', ['jstP', 'jstN'], 'Plus goes into $a. Minus goes into the hole below it. Its legs are a little too close together for the holes, so bend them apart gently.');
fit('jstX', 'Second socket, for the XIAO', ['xP', 'xM'], 'Plus goes into $a. Minus goes into the hole below it. Turn it the same way as the battery socket.');
fit('sockL', 'Lower XIAO socket', ['D7', '5V'], 'Cut a row of seven holes. Its right end goes into $b. The rest goes to the left, in the bottom row. Solder one end first, check that it stands straight, then solder the rest.');
fit('sockU', 'Upper XIAO socket', ['D6', 'D0'], 'It goes 6 rows above the first one, in the same columns. Plug the XIAO in to hold both straight. Solder one end of each, take the XIAO out, then solder the rest.');
fit('sockS', 'Screen socket', ['RST', 'VCC'], 'Its right end goes into $b. The rest goes to the left, in the same row. Solder one end first and check that it stands straight.');
fit('aht', 'Air sensor', ['eVIN', 'eGND', 'eSCL', 'eSDA'], 'First read the letters on your sensor. From top to bottom, they must be VIN, GND, SCL, SDA. If yours are different, stop and tell your agent. It stands in the right column. VIN goes into $a.');
fit('enc', 'Turning knob', ['encSW', 'encSG', 'encA', 'encG', 'encB'], 'Use a blue one. Flatten its two wide metal tabs. The three legs go into the bottom row: the middle one goes into $x. The two other legs go 6 rows higher. Bend them out gently, because they are a little too close. Leave the black cap off for now.');
const fitPart = { r1: 'r220000', r2: 'r220000', capAdc: 'c104', capEnv: 'c104', capDec: 'c104', jstB: 'jst', jstX: 'jst', sockL: 'sock7', sockU: 'sock7', sockS: 'sock7', enc: 'enc2', cap: 'kcap', screen: 'round', bat: 'lipo', usb: 'usbb' };
const KADRAN = {
  id: 'kadran', name: 'Kadran', state: 'Waits for parts', goal: 'A small clock with a round screen.', two: 1, fam: 'kadran', box: [-34, -39, 74, 78], base: ['pb'], part: fitPart,
  get saved() { return `You turn the knob to change the clock face, and a sensor shows the air in the room. ${kv() == V2 ? 'This is V2.' : 'This is V2 with pin D0 free.'} You solder it on a board of 5 × 7 cm.`; },
  variants: [
    { id: V2, name: 'V2', title: 'V2: the program restarts the screen', say: 'A wire goes from pin D0 to RST on the screen. The program can then restart the screen by itself if the picture goes wrong. All 11 signal pins of the XIAO are in use.', on: ['s_RST'] },
    { id: D0, name: 'V2, D0 free', title: 'V2 with pin D0 free', say: 'RST on the screen gets 3.3 V all the time, so pin D0 is free for something new, such as a light. One wire goes to another place, and one line in the program changes. The parts and all other wires stay the same.', on: ['p_RST'] },
  ],
  obj: { r220000: ['r1', 'r2'], c104: ['capAdc', 'capEnv', 'capDec'], jst: ['jstB', 'jstX'], sock7: ['sockU', 'sockL', 'sockS'], enc2: ['enc'], kcap: ['cap'], round: ['screen'], lipo: ['bat'], get thin() { return kwires().filter(w => !w.bare).map(w => w.id); } },
  needs: [['xiao', 1], ['round', 1], ['enc2', 1], ['kcap', 1], ['aht', 1], ['slide', 1], ['pb', 1], ['r220000', 2], ['c104', 3], ['c47', 1], ['jst', 2], ['sock7', 3], ['thin', 1], ['lipo', 1], ['tape', 1], ['spacer', 1], ['post', 4]],
  key3: () => 'kadran-' + kv(), wires: () => kwires().map(w => ({ ...w, A: kend(w.a), B: kend(w.b) })), show: k => KSHORT[k] || k,
  steps() {
    const W = this.wires(), have = [], ws = l => W.filter(w => w.id[0] == l).map(w => act(w.t, `Solder one end to ${w.A}. The other goes to ${w.B}. ${w.why}`, [w.id], { wire: w.id, c: w.c, why: w.why, under: true })), beep = (t, a, b, x, res) => act(t, `${x}Beep test: put one tip on ${kend(a)}. Put the other on ${kend(b)}.`, [], { pts: [a, b], under: true, res });
    return [
      ['Get ready', [
        act('Keep the battery and USB away', 'You solder everything without power. Put the battery somewhere safe. The steps say when it comes in.'),
        act('Hold the board upright', 'Count the holes: 18 along a short edge and 24 along a long edge. Put a short edge at the top and make a small pen mark there. All steps use this direction. If you count something else, stop.', ['pb']),
        act('Solder safely', 'The tip of the iron burns you immediately. Keep it in its stand. Open a window and wear glasses. Wash your hands when you are finished.'),
        meterStep(),
        act('Test the slide switch', 'Do this before you solder it. Touch the middle leg and one outer leg with the meter. Move the lever to both ends.', [], { res: [['No beep', 'stop', 'Do not use this switch.'], ['At one end', 'ok', 'The switch works.'], ['Keeps beeping', 'stop', 'Do not use this switch.']] }),
        act('Test the button of the knob', 'Do this before you solder it. Use a blue knob, because your black one probably has no button. Touch the two legs that stand alone with the meter, and press the knob.', [], { res: [['No beep', 'stop', 'Do not use this knob.'], ['When pressed', 'ok', 'The button works.'], ['Keeps beeping', 'stop', 'Do not use this knob.']] }),
      ]],
      ['Solder the parts, low ones first', KFIT.map(f => { let path = null; const at = k => { const q = kref(k, 0, have); path ||= q.from && q; return q.say; }, b = f.b.replace('$a', () => at(f.legs[0])).replace('$b', () => at(f.legs[1])).replace('$x', () => at('encG')); have.push(f.id); return act(f.t, b, f.on, { pts: f.legs, lift: f.on, path, under: false }); })],
      ['Ground wires, on the back', ws('g').map((s, i) => i ? s : { ...s, b: 'Turn the board over like a page. ' + s.b, why: 'First turn the board over like a page. Bend each wire as in the picture, so that it covers no point that you still need. ' + s.why })],
      ['Signal wires', ws('s')], ['Power wires', ws('p')],
      ['Check before you add power', [
        beep('3.3 V and ground', '3V3', 'GND', '', APART(1)),
        beep('5 V and ground', '5V', 'GND', '', APART()),
        beep('Battery plus and minus', 'jstP', 'jstN', 'Put the switch to ON. ', APART()),
        beep('Battery plus and D5', 'jstP', 'D5', 'The switch stays ON. ', APART()),
        beep('The switch', 'jstP', 'xP', 'Move the switch to ON, then to OFF. ', [['No beep', '', 'Solder is missing. Look at the switch and its wires.'], ['Only when ON', 'ok', 'The switch works.'], ['Keeps beeping', 'stop', 'Solder joins two legs. Remove it.']]),
        act('Pins next to each other', 'Touch each socket pin and the pin next to it with the meter.', ['sockU', 'sockL', 'sockS'], { under: true, res: [['No beep', 'ok', 'The two pins do not touch.'], ['Keeps beeping', '', 'Fine if a wire joins them. If not, remove the solder.'], ['On and off', 'stop', 'Something is loose. Find it.']] }),
        ...(kv() == D0 ? [beep('Restart pin of the screen', 'RST', 'VCC', '', [['No beep', '', 'The wire between them is missing or loose.'], ['Keeps beeping', 'ok', 'One wire joins them. Both points then have 3.3 V.'], ['On and off', '', 'The wire is loose. Solder it again.']])] : []),
      ]],
      ['First try, without the battery', [
        act('Put the new program on the XIAO', `Connect only the XIAO to the computer. Ask your agent to load the Kadran program that knows the knob and the air sensor.${kv() == D0 ? ' First change lcd(D3,D1,D0) to lcd(D3,D1,-1).' : ''} Then take USB out.`, ['xiao'], { under: false, ...(kv() == D0 && { src: 'gc' }) }),
        act('Solder the plug to the XIAO', 'Take a plug with two wires and cut them to about 5 cm. On the back of the XIAO, solder red to BAT+ and black to BAT−. No solder may join the two pads.', ['xiao']),
        act('Put the XIAO in', 'Push its white plug into the second socket. Then push the XIAO into its two rows. The USB side points to the right.', ['xiao'], { pts: ['D6', 'D0', 'D7', '5V'], lift: ['xiao'], dip: 7.4, under: false }),
        act('Put the screen in', 'RST is on the left and VCC is on the right.', ['screen'], { pts: ['RST', 'VCC'], lift: ['screen'], dip: 7.4, under: false }),
        act('Put the cap on the knob', 'Push the cap onto the knob and close its small side screw.', ['cap', 'enc'], { lift: ['cap'], under: false }),
        act('Connect the USB cable', 'The battery is still away, and the switch is OFF. Look at the screen.', ['xiao', 'screen'], { res: [['Heat or a smell', 'stop', OFF], ['The clock starts', 'ok', 'Go on.'], ['It stays dark', 'stop', 'Unplug. Check the wires of the screen.']] }),
        act('Try the knob', 'Turn the knob one click to the right. Then press it once.', ['enc', ...kid('encA', 'encB', 'encSW')], { under: false, res: [['Next picture', 'ok', 'It must change with the turn and with the press.'], ['It goes back', '', 'Left and right are swapped. Tell your agent.'], ['Nothing', 'stop', 'Unplug. Check the wires of the knob.']] }),
        act('Try the air sensor', 'Turn the knob one click to the left from Terminal, the first picture. The last picture, Air, shows the air in your room.', ['aht', ...kid('eSCL', 'eSDA')], { under: false, res: [['Three numbers', 'ok', 'The sensor works. The heat of the parts can add a little.'], ['Some lines', '', 'One of its two chips does not answer. Tell your agent.'], ['Only lines', 'stop', 'Unplug. Read the letters at the sensor pins again.']] }),
        act('Unplug USB and take the screen out', 'The battery goes under the screen. Lift the screen straight up.', ['sockS'], { off: ['screen'] }),
      ]],
      ['Add the battery last', [
        act('Tape under the battery', 'Cut all legs on the back short first. Then cover the holes under the battery with yellow tape.', ['tape']),
        act('Support block', 'Glue it to the top edge. It must hold the screen, so that nobody can press the screen into the battery.', ['spacer']),
        act('Measure the battery plug', 'Set your meter to DC volts. Hold red on the red wire and black on the black wire. Then compare the plug with the socket: red must go to plus.', ['jstB'], { res: [['3.0–4.2 V', 'ok', 'The number is right.'], ['A minus sign', 'stop', 'Plus and minus are swapped.'], ['Another number', 'stop', 'Do not use this battery.']] }),
        act('Plug in the battery', 'The switch is OFF, and USB is out. Fix the battery with thin tape. Then push its plug into the battery socket. Nothing may press on the battery.', ['bat', 'jstB']),
        act('Measure at D5', 'Set your meter to DC volts. Red goes to D5 and black goes to GND, as in the picture. Put the switch to ON, then to OFF.', [], { pts: ['D5', 'GND'], under: true, res: [['ON: 1.6–2.1 V', 'ok', 'This is half of the battery.'], ['OFF: almost 0', 'ok', 'The switch cuts the battery off.'], ['Anything else', 'stop', 'Leave the switch OFF. Look for the mistake.']] }),
        act('Put the screen back', 'The switch is OFF. Push the screen in, then switch ON.', ['screen']),
        act('Back cover', 'Switch OFF. Screw the four posts and the dark plate to the back.', ['post']),
      ]],
    ];
  },
  checks: () => { const W = KADRAN.wires(), J = kjudge(W), to = k => W.find(w => w.b == k)?.a; return colourChecks(KADRAN, [
    ...kstops(W),
    ['check', 'The battery plug can be the wrong way around', 'Sellers do not agree on which side is plus. The wrong way around breaks the XIAO and can start a fire. Measure the plug before you push it in.', ['jstB', 'bat'], 'kad'],
    ['check', 'The sensor can have another pin order', 'This plan needs VIN, GND, SCL, SDA. Some makers use SCL, GND, SDA, VIN. Read the letters on yours before you solder it.', ['aht', ...kid('eVIN', 'eGND', 'eSCL', 'eSDA')], 'kad'],
    ['check', 'Only one of your two battery types fits', 'This plan is for the short one, PX612537. The longer one, PX502251, does not fit under the screen.', ['bat', 'screen'], 'kad'],
    ...(kv() == D0 ? [['check', 'The program must change first', 'The program still uses pin D0 for the screen. Change one line, as the steps say. Nobody has tried this on your screen.', ['p_RST', 'screen'], 'gc']] : []),
    ['check', 'Kadran needs its new program', `Your saved program knows one button only. The new one also reads the knob on ${to('encA')} and ${to('encB')}, and the air sensor on ${to('eSCL')} and ${to('eSDA')}. An agent wrote it, and nobody has tried it on a real board. Some pins differ from your guide.`, ['xiao', 'enc', 'aht', ...kid('encA', 'encB', 'eSCL', 'eSDA')], 'xiao'],
    ['none', 'The pins match the makers’ pages', 'On 23 December 2026, an agent compared the pins and the voltage of the XIAO, the screen and the sensor chips with their pages. Your own boards can still differ, so read the letters on them.', ['xiao', 'screen', 'aht'], 'xiao'],
    ['check', 'Kadran needs a blue knob', 'You press this knob to choose something. Your black one probably has no button. Wait for the blue ones, and test the button of one before you solder it.', ['enc', ...kid('encSW')], 'desk knob'],
    ['check', 'The knob legs moved one row', 'Your guide puts the two rows of the knob 5 holes apart. A maker’s drawing says 14.5 mm, and that is closer to 6 holes. So this plan uses 6. Hold your knob against the board before you solder it.', ['enc'], 'ec11'],
    ...(J.bad.length ? [] : [
      ['none', 'No wire covers a point that you need', 'Pinbin measured the way of every wire. No solder point gets more than two wires.', null],
      ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. Solder on your real board still can, so do the beep tests.', kid('VCC', 'sGND')],
    ]),
  ]); },
  help: () => [
    ['Something gets hot or smells', 'Unplug USB and put the switch to OFF. If the battery is hot or swollen, do not touch it. Move away from it and keep other people away.', ['bat', 'xiao']],
    ['The screen stays dark', 'Unplug USB and switch OFF. Check that RST is on the left and VCC is on the right. Then check the wires to VCC and GND of the screen.', ['screen', ...kid('VCC', 'sGND')]],
    ['The battery does not charge', 'It charges only when USB is in and the switch is ON.', ['slide', ...kid('sw2', 'xP')]],
    ['It runs with USB, but not with the battery', 'Switch OFF. Check both white plugs, then measure the battery again.', ['jstB', 'jstX', 'slide']],
  ],
  flat(on, gone, sel) { return kflat(on, gone, sel); }, point(k) { const [c, r] = KH[k] || k; return [ST.side ? 6 - KX(c) : KX(c), KZ(r)]; }, // k: a name, or [column, row]
};
// The way of a wire on the back, as points in millimetres. 3D and flat use the same one.
export const kpath = w => softPath(w.path);
export const SCR = [KX(9), KZ(16) + 1.45 - 26], KBAT = [KX(9), -14.5];
const KBOARD = R(-25, -35, 50, 70, '#116247', .5, 'class="ol"') + [[-23.2, -33.2], [23.2, -33.2], [-23.2, 33.2], [23.2, 33.2]].map(p => C(...p, .95, 'var(--floor,#ccc)')).join('') + `<path d="${seq(18, c => seq(24, r => `M${n2(KX(c + 1) - .85)} ${n2(KZ(r + 1))}a.85 .85 0 1 0 1.7 0a.85 .85 0 1 0 -1.7 0`))}" fill="#c9cbcc"/><path d="${seq(18, c => seq(24, r => `M${n2(KX(c + 1) - .4)} ${n2(KZ(r + 1))}a.4 .4 0 1 0 .8 0a.4 .4 0 1 0 -.8 0`))}" fill="#1c2b26"/>`;
function kflat(on, gone, sel) {
  const bk = ST.side, lit = on ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', g = (id, s) => `<g class="${cl(id)}" data-k="obj" data-i="${id}">${s}</g>`, at = k => [KX(KH[k][0]), KZ(KH[k][1])];
  const cap = (a, b, c = '#eab628') => { const [x, y] = at(a), [x2, y2] = at(b), v = x == x2; return R((x + x2) / 2 - (v ? .9 : 1.7), (y + y2) / 2 - (v ? 1.7 : .9), v ? 1.8 : 3.4, v ? 3.4 : 1.8, c, .7, 'class="ol"'); }, sock = (a, n = 7) => { const [x, y] = at(a); return R(x - 1.27, y - 1.27, n * PITCH, 2.54, '#17191b', .2, 'class="ol"') + seq(n, i => R(x + i * PITCH - .45, y - .45, .9, .9, '#5b6064')); }, jst = a => { const [x, y] = at(a); return R(x - 2.25, y + 1.27 - 3.1, 4.5, 6.2, '#f2f1ec', .3, 'class="ol"') + [0, 1].map(i => C(x, y + i * PITCH, .4, '#8e949e')).join(''); };
  const wires = kwires().map(w => { const d = 'M' + kpath(w).map(p => p.map(n2).join(' ')).join('L'); return `<g class="wire ${cl(w.id)}" data-w="${w.id}">${w.bare ? '' : L(d, w.c == BLACK ? '#000' : '#0006', 1.4)}${L(d, w.c, w.bare ? .6 : 1.05)}${[w.a, w.b].map(k => C(...at(k), .95, '#d7dadd', 'class="ol"')).join('')}<path d="${d}" class="hit"/></g>`; }).join('');
  const [sx, sy] = SCR, [bx, by] = KBAT, e = at('encG'), xc = KX(15), xz = KZ(21), parts = g('r1', resAtK([2, 2, 0, 3, 1], at('r1a'), at('r1b'))) + g('r2', resAtK([2, 2, 0, 3, 1], at('r2a'), at('r2b'))) + g('capAdc', cap('cAdcA', 'cAdcB')) + g('capEnv', cap('cEnvP', 'cEnvN')) + g('capDec', cap('cDecP', 'cDecN')) + g('c47', (([x, y], [u, w]) => `<g transform="translate(${n2((x + u) / 2)} ${n2((y + w) / 2)}) rotate(${Math.atan2(w - y, u - x) * 180 / Math.PI})">${C(0, 0, 2.5, '#232836', 'class="ol"')}${R(1.43, -1.4, .7, 2.8, '#d8dce2', .2)}</g>`)(at('cElP'), at('cElN')))
    + g('slide', R(at('sw1')[0] - 2.15, at('sw1')[1] - 1.8, 4.3, 8.6, 'url(#mt)', .3, 'class="ol"') + R(at('sw1')[0] - 5.6, at('sw2')[1] + 0, 3.6, 2.2, '#1c1e20', .2, 'class="ol"')) + g('jstB', jst('jstP')) + g('jstX', jst('xP')) + g('sockU', sock('D6')) + g('sockL', sock('D7')) + g('sockS', sock('RST')) + g('aht', R(at('eVIN')[0] - .8, at('eVIN')[1] - 3.9, 1.6, 15.4, '#55277a', .2, 'class="ol"') + R(at('eVIN')[0] + .8, at('eVIN')[1] - .8, .9, 3.2, '#f0efe9') + R(at('eVIN')[0] + .8, at('eVIN')[1] + 5.4, .9, 2.6, '#c3c7cb'))
    + g('enc', `<g transform="translate(${n2(e[0])} ${n2(e[1] - EC.back)}) rotate(180)">${encTop()}</g>`) + g('cap', `<g transform="translate(${n2(e[0])} ${n2(e[1] - EC.back)})">${knobTop('screw', 1)}</g>`) + g('xiao', `<g transform="translate(${n2(xc)} ${n2(xz)}) rotate(90)">${xiaoTop()}</g>`)
    + g('tape', R(bx - 19.5, by - 13.5, 39, 27, '#d98a1c', .2, 'opacity=".75" class="ol"')) + g('bat', `<g transform="translate(${n2(bx - 18.5)} ${n2(by - 12.7)})">${cellTop(0)}</g>`) + g('spacer', R(sx - 9, -33.3, 18, 3.8, '#e6e4dc', .4, 'class="ol"')) + g('screen', `<g transform="translate(${n2(sx)} ${n2(sy)})">${roundTop()}</g>`);
  const post = g('post', [[-23.2, -33.2], [23.2, -33.2], [-23.2, 33.2], [23.2, 33.2]].map(p => C(...p, 1.9, '#c8a248', 'class="ol"')).join(''));
  return bk ? `<g transform="translate(${n2(2 * (KADRAN.box[0]) + KADRAN.box[2] - 0)} 0) scale(-1 1)">${`<g class="${lit ? 'half' : ''}">${KBOARD}</g>`}${wires}${post}</g>` : `<g class="${lit ? 'half' : ''}" data-k="obj" data-i="pb">${KBOARD}</g>${parts}`;
}
const resAtK = (v, [x1, y], [x2]) => L(`M${n2(x1)} ${n2(y)}H${n2(x2)}`, '#a9aeb3', .55) + `<g transform="translate(${n2((x1 + x2) / 2)} ${n2(y)})">${res5(v)}</g>`;
const roundTop = () => `<path d="M-11.5 15.12V26H11.5V15.12A19 19 0 1 0 -11.5 15.12Z" fill="#0f4a86" class="ol"/>` + C(0, 0, 17.9, '#0a0b0d', 'class="ol"') + C(0, 0, 16.2, '#101725') + T(0, 2.6, 8, '10:09', '#f4f4f0', 'font-weight="600"') + [-10.1, 10.1].map(x => mount(x, 20.6, 1.1)).join('') + `<path d="M-8.5 17.2H8.5L7.4 20.6H-7.4Z" fill="#15110e" class="ol"/>` + marksF(SPINS.flatMap((p, i) => silk(p == 'sGND' ? 'GND' : p, (i - 3) * PITCH + .45, 22.1, .9, -90))) + SPINS.map((p, i) => C((i - 3) * PITCH, 24.55, .8, '#d7dadd')).join('');
Object.assign(ART, {
  round: [38, 45, () => `<g transform="translate(19 19)">${roundTop()}</g>`],
  aht: [15.4, 13, () => R(0, 0, 15.4, 11.6, '#55277a', .3, 'class="ol"') + R(2.6, 2.6, 3.2, 3.2, '#f0efe9', .2) + R(9.4, 2.8, 2.6, 2.2, '#c3c7cb', .2) + seq(4, i => C(3.9 + i * 2.54, 10, .8, '#d9ae4a')) + T(7.7, 8.2, 1.2, 'VIN GND SCL SDA')], r220000: [20, 2.8, () => L('M.4 1.4H19.6', '#a9aeb3', .55) + `<g transform="translate(10 1.4)">${res5([2, 2, 0, 3, 1])}</g>`],
  c104: [6, 10, () => L('M1.7 5V9.6M4.3 5V9.6', '#a9aeb3', .5) + R(.6, .4, 4.8, 5, '#eab628', 1.4, 'class="ol"') + T(3, 3.6, 1.9, '104', '#241c08')],
  sock7: [18, 2.8, () => R(.1, .13, 17.78, 2.54, '#17191b', .2, 'class="ol"') + seq(7, i => R(.95 + i * PITCH, .95, .9, .9, '#5b6064'))], pb: [50, 70, () => `<g transform="translate(25 35)">${KBOARD}</g>`], thin: [30, 12, () => [[1.5, '#22262a'], [4.5, '#d8322b'], [7.5, '#2f9a4c'], [10.5, '#2a6fd0']].map(([y, c]) => L(`M1 ${y}H29`, '#c3c7ca', .45) + L(`M3 ${y}H27`, c, 1.05)).join('')],
  spacer: [20, 5, () => R(.5, .5, 18, 3.8, '#e6e4dc', .4, 'class="ol"')], post: [50, 70, () => `<rect x=".5" y=".5" width="49" height="69" rx="2.5" fill="#3a3f46" class="ol"/>` + [[1.8, 1.8], [48.2, 1.8], [1.8, 68.2], [48.2, 68.2]].map(p => C(...p, 1.7, '#c8a248', 'class="ol"')).join('')],
});
PLAN.kadran = KADRAN;
export const SOLDERED = { kadran: KADRAN_BOARD }; // The projects on a board for solder. They are still files of Pinbin, and not records
DESK.push({ name: 'the Kadran desk test', of: 'kadran', has: [['xiao', 1], ['round', 1], ['btn', 1], ['bread', 1], ['mf', 7]] }); // The first try of Kadran without solder still has these
