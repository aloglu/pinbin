// Look up pages for the real workshop: only those that help with these projects.
delete LOOK.code; delete LOOK.led;
LOOK.bands.read = () => {
  const v = LK.bands, ohm = bandOhm(v), ok = bandCommon(v), back = ok && bandBack(v), p = P['r' + ohm], job = sizeUse(ohm);
  return `<h2>${ok ? `This is a ${val(ohm, 'Ω')} resistor` : `${val(ohm, 'Ω')} is an unusual size`}</h2><p>${ok ? `${ohm >= 1e3 && !back ? `${ohm >= 1e6 ? 'M means million' : 'k means thousand'}: ${ohm.toLocaleString('en')}${NB}Ω. ` : ''}${job || 'None of your projects uses this size.'}` : `You are probably reading it from the wrong end, or one colour is different. Turn it around and try again. ${v.length == 4 ? 'The gold or silver band is on the right.' : 'The wider space is before the last band.'}`}</p>${back ? `<p>Careful: from the other end, the same colours mean ${val(back, 'Ω')}. The wider space goes on the right. To be sure, measure it with your meter.</p>` : ''}${ok && p ? `<a class="b" href="#part-${p.id}">Open part</a>` : ''}`;
};
LK.bands = [2, 2, 0, 0, 1];
// The other way around: choose a size and see its colours. It shares the bands with the page above.
const SIZES = [1, 10, 100, 1e3, 1e4].map(k => E24.map(v => v * k)); SIZES[4].push(1e6);
const hues = v => v.map(c => HUE[c].toLowerCase()).join(', '), sizeUse = ohm => { const id = Object.keys(P).find(k => P[k].m3?.[0] == 'res' && bandOhm(P[k].m3[1]) == ohm), l = Object.values(PLAN).filter(p => p.needs.some(n => n[0] == id)).map(p => p.name); return l.length ? `You find it in ${l.join(' and ')}.` : ''; };
const READ = LOOK.bands; delete LOOK.bands;
Object.assign(READ, { name: 'Find a resistor by colour', ask: 'Find a resistor by colour', row: 'Find by colour', head: 'Resistors' });
Object.assign(LOOK.holes, { name: 'Connected holes', ask: 'Connected holes in a breadboard', row: 'Connected holes', head: 'Breadboard' }); // Headings name a thing. They never ask a question.
Object.assign(LOOK, {
  size: {
    name: 'Find a resistor by size', goal: 'Choose a size to see its colours.', ask: 'Find a resistor by size', row: 'Find by size', pic: 'r220', head: 'Resistors', grid: 4,
    tabs: () => ['Sizes'], chips: () => LK.bands.map(c => HUE[c]), now: () => bandOhm(LK.bands), set: (at, k) => { LK.bands = bandsFor(+k, LK.bands.length); },
    opts: () => SIZES.flatMap(l => [[null, '', `${val(l[0], 'Ω')} to ${val(l.at(-1), 'Ω')}`, ''], ...l.map(o => [o, '', val(o, 'Ω'), ''])]),
    take: a => { if (+a >= 1 && +a <= 1e7) LK.bands = bandsFor(+a, LK.bands.length); },
    read() {
      const v = LK.bands, ohm = bandOhm(v), n = 9 - v.length, p = P['r' + ohm];
      return `<h2>${val(ohm, 'Ω')}: ${hues(v)}</h2><p>With ${n == 4 ? 'four' : 'five'} bands: ${hues(bandsFor(ohm, n))}. The last band can differ. It only says how exact the resistor is.</p><p>To be sure, set your meter to Ω and touch both legs. It must show about ${val(ohm, 'Ω')}.</p>${p ? `<a class="b" href="#part-${p.id}">Open part</a>` : ''}`;
    },
  },
  bands: READ, holes: (h => (delete LOOK.holes, h))(LOOK.holes),
});
// “220 ohm”, “4.7k” and “4k7” in the search
const sizeOf = q => { const t = q.toLowerCase().replace(/\u00a0/g, ' ').replace(/ω|\b(ohms?|resistors?)\b|(?<=[\dkm])ohms?\b/g, '').replace(/\s+/g, '').replace(',', '.'), m = /^(\d+(?:\.\d+)?)([kmr]?)$/.exec(t) || /^(\d+)([kmr])(\d+)$/.exec(t); if (!m) return 0; const o = Math.round((m[3] ? +(m[1] + '.' + m[3]) : +m[1]) * { k: 1e3, m: 1e6 }[m[2]] || (m[3] ? +(m[1] + '.' + m[3]) : +m[1])); return o >= 10 && o <= 1e6 && SIZES.some(l => l.includes(o)) ? o : 0; };
const inWords = answer; answer = q => { const o = sizeOf(q); return o ? { hash: 'look-size-' + o, pic: 'r220', name: 'Colours of ' + val(o, 'Ω'), val: '', part: P['r' + o] } : inWords(q); };
for (const k in WORD) delete WORD[k]; for (const k in WSLUG) delete WSLUG[k];
const SHOWN = 'timer'; // The project that explains the words
// Each word shows on Knob timer: what to keep clear, what it means there, and where to go next
Object.assign(WORD, {
  'Breadboard': [['bread'], 'In Knob timer, it holds the knob, the button, the light and the sound.', ['look-holes', 'part-bread']],
  'Current': [['g1', 'p3', 'uno'], 'Here, electricity comes in through the power wires and goes back through the ground wires.', ['word-voltage', 'word-ground']],
  'Ground': [['g1', 'g2', 'g3', 'g4', 'g5', 'g6'], 'Here, the ground wires are the way back. Connect them first.', ['word-short-circuit', 'word-voltage']],
  'LED': [['led'], 'Here, it flashes when the time is up.', ['word-polarity', 'part-ledr']],
  'Polarity': [['led', 'buzz'], 'Here, the LED and the buzzer are such parts. Look for the long leg and the plus sign.', ['part-ledr', 'part-buzz']],
  'Resistor': [['r220', 'r1000'], 'Here, one protects the red LED. The other sits in front of the transistor.', ['look-size', 'look-bands', 'part-r220']],
  'Short circuit': [['p1', 'p3', 'g1'], 'Here, it happens if the bare metal of a power wire touches the bare metal of a ground wire.', ['word-ground', 'word-voltage']],
  'Signal': [['s1', 's2', 's3', 's4', 's5', 's6', 's7'], 'Here, the signal wires do this job. The knob and the button send them. The screen and the light get them.', ['part-uno', 'part-lcd']],
  'Voltage': [['p1', 'p3', 'p4'], 'Here, the power wires bring 5 V to the screen and the buzzer.', ['word-current', 'word-short-circuit']],
});
Object.keys(WORD).forEach(w => WSLUG[slug(w)] = w);
