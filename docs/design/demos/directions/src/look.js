// Look up: read a part, choose a part, see how something connects, and what a word means.
// Everything ends at the parts that the workshop holds. Sources were read on 22 December 2026.
Object.assign(SRC, {
  cap: ['Vishay K series sheet', 'https://www.vishay.com/docs/45171/kseries.pdf', 'Maker’s document'],
  col: ['Colour code table, IEC 60062', 'https://en.wikipedia.org/wiki/Electronic_color_code', 'A summary of the standard, not the standard itself'],
  led: ['5 mm LED sheet from Artekit', 'https://www.artekit.eu/resources/led_5mm/doc/5mm%20leds%20all%20color+UV%20LEDs.pdf', 'One maker’s document. Your LED can differ'],
});
Object.assign(WORDS, {
  'Polarity': 'Plus and minus. Some parts work one way around only, like a battery in a remote control. The wrong way around, they do not work, or they break.',
  'Signal': 'A message sent through a wire. The electricity in the wire goes on and off, and the part at the other end understands that. A button press is a simple example.',
});
// ---- Resistor bands. 0 to 9 are the digits. 10 is gold and 11 is silver.
const HUE = ['Black', 'Brown', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Violet', 'Grey', 'White', 'Gold', 'Silver'], HUEC = [...BAND, '#c9a03c', '#b4b8bc'];
const TOL = { 1: 1, 2: 2, 5: .5, 6: .25, 7: .1, 10: 5, 11: 10 }, NB = '\u00a0';
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], E96 = Array.from({ length: 96 }, (_, i) => Math.round(100 * 10 ** (i / 96)));
const bandJob = (n, i) => i == n - 1 ? 'tol' : i == n - 2 ? 'mul' : 'dig', pow = m => m == 10 ? -1 : m == 11 ? -2 : m;
const bandOhm = v => { const n = v.length, d = +v.slice(0, n - 2).join(''), e = pow(v[n - 2]); return e < 0 ? d / 10 ** -e : d * 10 ** e; };
const bandsFor = (ohm, n = 4) => { let k = n - 2, e = 0, v = ohm; while (Math.round(v) >= 10 ** k) { v /= 10; e++; } while (v < 10 ** (k - 1) - 1e-9) { v *= 10; e--; } return [...String(Math.round(v)).split('').map(Number), e == -1 ? 10 : e == -2 ? 11 : e, n == 4 ? 10 : 1]; };
const bandCommon = v => { const d = +v.slice(0, -2).join(''); return v.length == 4 ? E24.includes(d) : E96.includes(d) || d % 10 == 0 && E24.includes(d / 10); };
// The same bands from the other end, when that is also a common value
const bandBack = v => { const r = [...v].reverse(), n = r.length, o = r[0] > 0 && r.slice(0, -2).every(c => c < 10) && MUL[r[n - 2]] && TOL[r[n - 1]] && bandCommon(r) ? bandOhm(r) : 0; return o && o != bandOhm(v) ? o : 0; };
const MUL = ['×1', '×10', '×100', '×1k', '×10k', '×100k', '×1M']; MUL[10] = '×0.1'; MUL[11] = '×0.01';
const zeros = m => m == 10 ? '÷ 10' : m == 11 ? '÷ 100' : m ? `+ ${m} ${m == 1 ? 'zero' : 'zeros'}` : 'no zeros';
// ---- Capacitor number, in picofarads. A missing third digit is null.
const codePf = v => +(v[0] + '' + v[1]) * 10 ** (v[2] ?? 0), farad = pf => pf >= 1e6 ? +(pf / 1e6).toPrecision(3) + NB + 'µF' : pf >= 1e3 ? +(pf / 1e3).toPrecision(3) + NB + 'nF' : pf + NB + 'pF';
const pfOf = p => { const m = /([\d.]+)\u00a0?\s?(pF|nF|µF)/.exec(p.name); return m ? Math.round(m[1] * { pF: 1, nF: 1e3, 'µF': 1e6 }[m[2]] * 100) / 100 : 0; }, numOf = p => /number (\d+)/.exec(p.care)?.[1];
const CERS = Object.values(P).filter(p => /^cer/.test(p.id)), RESS = Object.values(P).filter(p => /^r\d+$/.test(p.id));
const closest = (l, f, v) => l.reduce((a, b) => Math.abs(Math.log(f(b) / v)) < Math.abs(Math.log(f(a) / v)) ? b : a);
// ---- LED and its resistor. The voltages are typical values from makers’ sheets.
const VF = { ledr: 2, 'orange-led-5-mm': 2, ledy: 2.1, ledg: 2.2, 'blue-led-5-mm': 3.3, 'white-led-5-mm': 3.2 }, LEDCOL = { ledr: 'r', 'orange-led-5-mm': 'o', ledy: 'y', ledg: 'g', 'blue-led-5-mm': 'b', 'white-led-5-mm': 'w' };
const FEED = { pico: ['Pico signal pin', 3.3, 'pico'], aa: ['Two AA batteries', 3, 'aa'], usb: ['USB power', 5, 'usb'] };
const OHMS = [0, 10, 47, 100, 150, 220, 330, 470, 680, 1000, 2200, 4700, 10000], LEDMAX = 20, PINMAX = 12;
const ledMa = (feed, led, ohm) => { const v = FEED[feed][1] - VF[led]; return v <= .05 ? 0 : ohm ? v / ohm * 1000 : Infinity; };
function ledSays(feed, led, ohm) { // The result, a short title, what happens, and the numbers behind it
  const [name, v] = FEED[feed], i = ledMa(feed, led, ohm), left = +(v - VF[led]).toFixed(1), colour = P[led].name.split(' ')[0].toLowerCase(), ma = +i.toPrecision(2) + NB + 'mA', o = ohm ? val(ohm, 'Ω') : '', pin = feed == 'pico';
  const sum = `${v}${NB}V minus about ${VF[led]}${NB}V for the LED is ${left}${NB}V. ${left}${NB}V ÷ ${o} is about ${ma}.`;
  if (!ohm) return ['stop', 'The LED can burn out', `Nothing holds the electricity back, so far too much goes through the LED.${pin ? ' This can break the Pico too.' : ''} Do not build this.`, ''];
  if (left < .3) return ['check', 'Not enough power for this LED', `A ${colour} LED takes about ${VF[led]}${NB}V, and the resistor needs some too. ${{ pico: 'A Pico pin gives', aa: 'Two AA batteries give', usb: 'USB power gives' }[feed]} only ${v}${NB}V, so the LED stays dark or very weak. Choose another colour, or USB power.`, ''];
  if (i > LEDMAX) return ['stop', 'The LED can burn out', `${o} holds back too little. ${ma} goes through the LED, and it can take only ${LEDMAX}${NB}mA. Choose a higher number of ohms.`, sum];
  if (pin && i > PINMAX) return ['check', 'Too much for a Pico pin', `${ma} goes through. The LED can take that, but a Pico pin is made to give ${PINMAX}${NB}mA at most. Choose a higher number of ohms.`, sum];
  if (i > 15) return ['check', 'Too close to the limit', `${ma} goes through the LED. It can take ${LEDMAX}${NB}mA, but not every LED is the same. Choose a higher number of ohms.`, sum];
  return ['none', ledGlow(i), i < 1 ? `${o} lets very little electricity through: ${ma}. The LED is fine, but hard to see in daylight.` : `${o} lets ${ma} through the LED. It can take ${LEDMAX}${NB}mA, so it does not burn out.`, sum];
}
const ledGlow = i => i < 1 ? 'A weak light' : i < 3 ? 'A soft light' : 'A clear light';
const ledBest = (feed, led) => { const l = OHMS.filter(o => o && free(P['r' + o]) && ledSays(feed, led, o)[0] == 'none'); return l.find(o => ledMa(feed, led, o) <= 6.5) || 0; };
// ---- Breadboard strips: 0 to 29 upper columns, 30 to 59 lower columns, 60 to 63 long lines, 64 the gap
const LINES = ['tn', 'tp', 'bp', 'bn'], stripHoles = i => i == 64 ? [] : i >= 60 ? Array.from({ length: 30 }, (_, c) => c + 1).filter(railHas).map(c => LINES[i - 60] + c) : (i < 30 ? 'jihgf' : 'edcba').split('').map(r => r + (i % 30 + 1));
const stripBox = i => { if (i == 64) return [4, 25.9, 80, 28.5]; const h = stripHoles(i), a = hole(h[0]), b = hole(h.at(-1)); return [a[0] - 1.25, a[1] - 1.25, b[0] + 1.25, b[1] + 1.25]; };
const stripName = i => i == 64 ? 'Not connected' : i >= 60 ? (LINES[i - 60][1] == 'n' ? '− line' : '+ line') : 'Column ' + (i % 30 + 1);
const stripAt = (x, y) => { let n = -1, d = 3; for (let i = 0; i < 65; i++) { const [a, b, c, e] = stripBox(i), q = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - e)); if (q < d) { d = q; n = i; } } return n; };
const stripSays = i => i == 64 ? ['The middle gap', 'The holes above the gap are not connected to the holes below it. Put a chip or a Pico across the gap. Its left and right pins then stay apart.']
  : i >= 60 ? [`The ${i < 62 ? 'top' : 'bottom'} ${LINES[i - 60][1] == 'n' ? '− line' : '+ line'}`, LINES[i - 60][1] == 'n' ? `All ${stripHoles(i).length} holes in this line are connected. Use it for [[ground]], so that many parts can share it. First connect the line to a GND pin with a black wire.` : `All ${stripHoles(i).length} holes in this line are connected. Use it to bring power to many parts. It has no power of its own. A red wire must bring the power to it.`]
  : [`Holes ${stripHoles(i)[0]} to ${stripHoles(i)[4]}`, 'A metal strip under the board connects these five holes. To connect two parts, put one leg of each in the same five. Never put both legs of one part there. The electricity then goes around the part.'];
// ---- What the pictures of these pages show
const BANDX = { 4: [[-2.35, -1.75], [-1.2, -.7], [-.25, .25], [1.55, 2.05]], 5: [[-2.4, -1.85], [-1.3, -.88], [-.5, -.08], [.3, .72], [1.75, 2.25]] };
const HALO = { r: '#ff2a12', g: '#22e05a', y: '#ffc21a', b: '#2f6bff', w: '#eef4ff', o: '#ff7a14' }, RIG = { led: ['h15', 'h16'], res: ['f11', 'f15'], plus: ['tp11', 'j11'], minus: ['j16', 'tn16'] };
const rigData = () => { const s = LK.led, i = ledMa(s.feed, s.led, s.ohm); return { c: LEDCOL[s.led], ohm: s.ohm, ma: Math.min(i, 40) }; };
// ---- The pages. at: which tab is open. opts: key, picture, name, value
for (const p of Object.values(P)) if (/ LED, 5 mm$/.test(p.name) && !/^(Three|Infra)/.test(p.name)) p.src ||= ['led'];
const LK = { bands: [1, 0, 3, 10], code: [1, 0, 4], led: { ohm: 220, led: 'ledr', feed: 'pico' }, strip: 11 };
const sw = c => `<span class="l"><i class="sw" style="background:${c}"></i></span>`, own = p => `${free(p)} free in drawer ${p.bin}.`, have = p => free(p) ? `You have ${free(p)} free in drawer ${p.bin}.` : `All of yours are in use. They belong in drawer ${p.bin}.`, open = p => `<a class="b" href="#part-${p.id}">Open part</a>`, refs = (...k) => k.map(x => `<a class="t" href="${SRC[x][1]}" target="_blank" rel="noopener">${SRC[x][0]}</a>`).join(', '), srcs = o => 'Sources: ' + Object.entries(o).map(([n, x]) => `<a class="t" href="${SRC[x][1]}" target="_blank" rel="noopener" aria-label="${SRC[x][0]}">${n}</a>`).join(', ') + '.';
const LOOK = {
  bands: {
    name: 'Resistor bands', get goal() { return LK.bands.length == 4 ? 'Hold the gold or silver band on the right.' : 'The wider space goes before the last band, on the right.'; }, ask: 'Colour bands on a resistor', pic: 'r10000', head: 'What is this part?',
    tabs: () => LK.bands.map((_, i) => 'Band ' + (i + 1)),
    opts: at => { const n = LK.bands.length, j = bandJob(n, at), l = j == 'dig' ? HUE.slice(0, 10).map((_, i) => i).slice(at ? 0 : 1) : j == 'mul' ? [0, 1, 2, 3, 4, 5, 6, 10, 11] : Object.keys(TOL).map(Number).sort((a, b) => (b > 9) - (a > 9) || a - b); return l.map(c => [c, sw(HUEC[c]), HUE[c], j == 'dig' ? c : j == 'mul' ? zeros(c) : `${TOL[c]}${NB}% off at most`]); },
    now: at => LK.bands[at], set: (at, k) => { LK.bands[at] = +k; }, chips: () => LK.bands.map((c, i) => { const j = bandJob(LK.bands.length, i); return j == 'dig' ? '' + c : j == 'mul' ? MUL[c] : TOL[c] + '%'; }),
    take: a => { const w = a.split('-').map(t => HUE.findIndex(h => h.toLowerCase() == t)); if (/^\d+$/.test(a)) LK.bands = bandsFor(+a); else if (w.length >= 4 && w.length < 6 && w.every(x => x >= 0)) LK.bands = w; },
    read() {
      const v = LK.bands, ohm = bandOhm(v), ok = bandCommon(v), back = ok && bandBack(v), p = closest(RESS, q => +q.id.slice(1), ohm), same = Math.abs(+p.id.slice(1) / ohm - 1) < .001;
      return `<h2>${ok ? `This is a ${val(ohm, 'Ω')} resistor` : `${val(ohm, 'Ω')} is an unusual size`}</h2><p>${ok ? `${ohm >= 1e3 && !back ? `${ohm >= 1e6 ? 'M means million' : 'k means thousand'}: ${ohm.toLocaleString('en')}${NB}Ω. ` : ''}${same ? have(p) : `You do not have one. Your closest is ${val(+p.id.slice(1), 'Ω')}: ${own(p)}`}` : `You are probably reading it from the wrong end, or one colour is different. Turn it around and try again. ${v.length == 4 ? 'The gold or silver band is on the right.' : 'The wider space is before the last band.'}`}</p>${back ? `<p>Careful: from the other end, the same colours mean ${val(back, 'Ω')}. The wider space goes on the right.</p>` : ''}${ok ? open(p) : ''}`;
    },
  },
  code: {
    name: 'Capacitor number', goal: 'The number on the round part tells you its size.', ask: 'Number on a capacitor', pic: 'cer', head: 'What is this part?',
    tabs: () => ['Digit 1', 'Digit 2', 'Digit 3'],
    opts: at => (at == 2 ? [0, 1, 2, 3, 4, 5, 6, -1] : at ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6, 7, 8, 9]).map(d => [d, '', d < 0 ? 'No third digit' : '' + d, at == 2 && d >= 0 ? zeros(d) : '']),
    now: at => LK.code[at] ?? -1, set: (at, k) => { LK.code[at] = +k < 0 ? null : +k; }, chips: () => LK.code.map((d, i) => d === null ? 'None' : i == 2 ? MUL[d] : '' + d),
    take: a => { if (/^[1-9]\d[0-6]?$/.test(a)) LK.code = [+a[0], +a[1], a[2] ? +a[2] : null]; },
    read() {
      const pf = codePf(LK.code), p = closest(CERS, pfOf, pf), same = Math.abs(pfOf(p) / pf - 1) < .001, also = pf >= 1e5 && pf < 1e6 ? `${+(pf / 1e6).toPrecision(3)}${NB}µF` : pf >= 1e3 && pf < 1e4 ? `${pf.toLocaleString('en')}${NB}pF` : '';
      return `<h2>This is a ${farad(pf)} capacitor</h2><p>${also ? `Some shops write ${also}. It is the same. ` : ''}${same ? have(p) : `You do not have one. Your closest is ${farad(pfOf(p))}: ${own(p)}`}</p><p>If there is a letter after the number, ignore it.</p>${open(p)}`;
    },
  },
  led: {
    name: 'Resistor for an LED', goal: 'Without one, an LED can burn out.', ask: 'Resistor for an LED', pic: 'ledr', head: 'Which one do I need?',
    tabs: () => ['Resistor', 'LED', 'Power'],
    opts: at => { const s = LK.led, best = ledBest(s.feed, s.led); return at == 0 ? OHMS.map(o => { const r = ledSays(s.feed, s.led, o)[0], i = ledMa(s.feed, s.led, o); return [o, o ? pic('r' + o) : '<span class="l"></span>', o ? val(o, 'Ω') : 'No resistor', r == 'none' ? (o == best ? '<b>Good choice</b>' : ledGlow(i)) : lab(r)]; }) : at == 1 ? Object.keys(VF).map(k => [k, pic(k), P[k].name, `needs ${VF[k]}${NB}V`]) : Object.entries(FEED).map(([k, f]) => [k, pic(f[2]), f[0], f[1] + NB + 'V']); },
    now: at => [LK.led.ohm, LK.led.led, LK.led.feed][at], set: (at, k) => { LK.led[['ohm', 'led', 'feed'][at]] = at ? k : +k; },
    take: a => { if (VF[a]) { LK.led.led = a; LK.led.ohm = ledBest(LK.led.feed, a) || 330; } else if (OHMS.includes(+a)) LK.led.ohm = +a; },
    read() { const s = LK.led, [r, t, b, sum] = ledSays(s.feed, s.led, s.ohm), p = s.ohm ? P['r' + s.ohm] : null; return `<h2>${lab(r)} ${t}</h2><p>${txt(mark(b))}</p>${r == 'none' ? `<p>${have(p)} <a class="t" href="#part-${p.id}">Open part</a></p>` : ''}<p><small>${sum ? sum + ' ' : ''}${srcs({ LED: 'led', Pico: 'rp' })}</small></p>`; },
  },
  holes: {
    name: 'Holes in a breadboard', goal: 'Touch a hole to see which holes are connected to it.', ask: 'Holes in a breadboard', pic: 'bread', head: 'How does it connect?',
    tabs: () => ['Connected holes'], opts: () => [[LK.strip < 30 ? LK.strip : 11, '', 'Short column', '5 connected'], [60, '', 'Long line, −', stripHoles(60).length + ' connected'], [61, '', 'Long line, +', stripHoles(61).length + ' connected'], [64, '', 'Middle gap', 'not connected']],
    now: () => LK.strip >= 60 && LK.strip < 64 ? 'np'.indexOf(LINES[LK.strip - 60][1]) + 60 : LK.strip < 60 ? LK.strip < 30 ? LK.strip : 11 : 64, set: (at, k) => { LK.strip = +k; }, take() {},
    read() { const [t, b] = stripSays(LK.strip); return `<h2>${t}</h2><p>${txt(b)}</p>`; },
  },
};
// Parts lead to the page that helps with them.
const lookFor = p => /^r\d+$/.test(p.id) ? ['look-bands-' + p.id.slice(1), 'Read its colour bands'] : numOf(p) ? ['look-code-' + numOf(p), 'Read its number'] : VF[p.id] ? ['look-led-' + p.id, 'Choose its resistor'] : p.id == 'bread' ? ['look-holes', 'See which holes are connected'] : null;
// ---- Words. Each one shows on the Parking helper: what to keep clear, what it means there, and where to go next.
const WORD = {
  'Breadboard': [['bread'], 'In Parking helper, it holds the Pico, the LED and the resistors.', ['look-holes', 'type-breadboards']],
  'Current': [['p1', 'p2', 'sonar', 'g1', 'g2'], 'Here, electricity flows to the sensor through the red wires and comes back through the black wires.', ['look-led', 'word-voltage', 'word-ground']],
  'GPIO pin': [['s1', 's2', 'pico'], 'Here, pin GP17 tells the sensor to measure, GP16 gets the answer, and GP15 turns on the LED.', ['part-pico', 'word-signal']],
  'Ground': [['g1', 'g2', 'g3', 'g4'], 'Here, the black wires are the way back. Connect them first.', ['word-short-circuit', 'word-voltage']],
  'LED': [['led'], 'Here, it turns on when the car is close enough to the wall.', ['look-led', 'word-polarity', 'type-lights']],
  'Polarity': [['led'], 'Here, the LED is one of those parts. Its long leg is plus and its short leg is minus.', ['word-led', 'part-ely', 'part-diode']],
  'Resistor': [['r330'], 'Here, it protects the red LED. Without it, the LED can burn out.', ['look-led', 'look-bands', 'type-resistors']],
  'Short circuit': [['p1', 'p2', 'g1', 'g2'], 'Here, it happens if the bare metal of a red wire touches the bare metal of a black wire.', ['word-ground', 'word-voltage']],
  'Signal': [['s1', 's2'], 'Here, the blue wire tells the sensor to measure. The yellow wire brings the answer back.', ['word-gpio-pin', 'word-voltage-divider']],
  'Voltage': [['p1', 'p2'], 'Here, the red wires bring 5 V to the sensor. The signal pins of the Pico work at 3.3 V, and 5 V can break them.', ['word-current', 'word-voltage-divider']],
  'Voltage divider': [['s2', 's3', 'r1000', 'r2000', 'g5'], 'Here, the sensor answers with 5 V, and that can break the Pico. These two resistors solve it.', ['project-parking', 'word-voltage', 'word-resistor'], 1],
};
const WSLUG = Object.fromEntries(Object.keys(WORD).map(w => [slug(w), w]));
// Makes the first use of a known word in a plain text open its meaning.
const KNOWN = [['voltage divider', 'voltage divider'], ['breadboard', 'breadboard'], ['resistors?', 'resistor'], ['LEDs?', 'LED'], ['ground', 'ground'], ['GND', 'ground']];
const mark = t => { const done = new Set([...t.matchAll(/\[\[([^\]|]+)/g)].map(m => m[1])); for (const [re, k] of KNOWN) { if (done.has(k)) continue; let hit = false; t = t.split(/(\[\[.*?\]\])/).map(s => s.startsWith('[[') || hit ? s : s.replace(RegExp(`\\b${re}\\b`), m => { hit = true; return `[[${k}|${m}]]`; })).join(''); if (hit) done.add(k); } return t; };
// ---- Search also knows words, these pages, and what is printed on a part.
Object.keys(WORD).forEach(w => BOOK.push({ kind: 'word', id: slug(w), name: cut(w), more: [], type: ['word'], say: [] }));
Object.entries(LOOK).forEach(([id, l]) => BOOK.push({ kind: 'look', id, name: cut(l.ask), more: cut(l.name), type: [], say: cut(l.goal) }));
function answer(q) { // “brown black orange” and “104”
  const w = q.toLowerCase().split(/[^a-z0-9]+/).filter(x => x && x != 'and').map(x => ({ gray: 'grey', purple: 'violet' }[x] || x)), h = w.map(x => HUE.findIndex(n => n.toLowerCase() == x));
  if (h.length >= 3 && h.length <= 5 && h.every(x => x >= 0) && h[0] > 0 && h[0] < 10) { const v = h.length == 3 ? [...h, 10] : h, dig = v.slice(0, -2); if (dig.some(x => x > 9) || !MUL[v.at(-2)] || !TOL[v.at(-1)]) return null; const ohm = bandOhm(v), p = P['r' + ohm]; return { hash: 'look-bands-' + v.map(x => HUE[x].toLowerCase()).join('-'), pic: 'r10000', name: h.map((x, i) => i ? HUE[x].toLowerCase() : HUE[x]).join(', '), val: val(ohm, 'Ω'), part: p }; }
  const m = /^([1-9]\d[0-6])[jkm]?$/.exec(q.trim().toLowerCase()); if (m) { const pf = codePf([+m[1][0], +m[1][1], +m[1][2]]); return { hash: 'look-code-' + m[1], pic: 'cer', name: m[1] + ' on a capacitor', val: farad(pf), part: CERS.find(p => pfOf(p) == pf) }; }
  return null;
}
