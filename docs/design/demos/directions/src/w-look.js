// Look up pages for the real workshop: only the two that help with these projects.
delete LOOK.code; delete LOOK.led;
LOOK.bands.read = () => {
  const v = LK.bands, ohm = bandOhm(v), ok = bandCommon(v), back = ok && bandBack(v), p = P['r' + ohm], job = { 220: 'Knob timer uses one for the red light.', 1000: 'Knob timer uses one for the sound.', 220000: 'Kadran uses two of these.' }[ohm];
  return `<h2>${ok ? `This is a ${val(ohm, 'Ω')} resistor` : `${val(ohm, 'Ω')} is an unusual size`}</h2><p>${ok ? `${ohm >= 1e3 && !back ? `${ohm >= 1e6 ? 'M means million' : 'k means thousand'}: ${ohm.toLocaleString('en')}${NB}Ω. ` : ''}${job || 'Neither project uses this size.'}` : `You are probably reading it from the wrong end, or one colour is different. Turn it around and try again. ${v.length == 4 ? 'The gold or silver band is on the right.' : 'The wider space is before the last band.'}`}</p>${back ? `<p>Careful: from the other end, the same colours mean ${val(back, 'Ω')}. The wider space goes on the right. To be sure, measure it with your meter.</p>` : ''}${ok && p ? `<a class="b" href="#part-${p.id}">Open part</a>` : ''}`;
};
LK.bands = [2, 2, 0, 0, 1];
for (const k in WORD) delete WORD[k]; for (const k in WSLUG) delete WSLUG[k];
// Each word shows on Knob timer: what to keep clear, what it means there, and where to go next
Object.assign(WORD, {
  'Breadboard': [['bread'], 'In Knob timer, it holds the knob, the button, the light and the sound.', ['look-holes', 'part-bread']],
  'Current': [['g1', 'p3', 'uno'], 'Here, electricity comes in through the red wires and goes back through the black wires.', ['word-voltage', 'word-ground']],
  'Ground': [['g1', 'g2', 'g3', 'g4', 'g5', 'g6'], 'Here, the black wires are the way back. Connect them first.', ['word-short-circuit', 'word-voltage']],
  'LED': [['led'], 'Here, it flashes when the time is up.', ['word-polarity', 'part-ledr']],
  'Polarity': [['led', 'buzz'], 'Here, the LED and the buzzer are such parts. Look for the long leg and the plus sign.', ['part-ledr', 'part-buzz']],
  'Resistor': [['r220', 'r1000'], 'Here, one protects the red LED. The other sits in front of the transistor.', ['look-bands', 'part-r220']],
  'Short circuit': [['p1', 'p3', 'g1'], 'Here, it happens if the bare metal of a red wire touches the bare metal of a black wire.', ['word-ground', 'word-voltage']],
  'Signal': [['s1', 's2', 's3', 's4', 's5', 's6'], 'Here, the coloured wires carry signals. The knob and the button send them, and the screen and the light get them.', ['part-uno', 'part-lcd']],
  'Voltage': [['p1', 'p2', 'p3', 'p4'], 'Here, the red wires bring 5 V to the screen, the knob and the buzzer.', ['word-current', 'word-short-circuit']],
});
Object.keys(WORD).forEach(w => WSLUG[slug(w)] = w);
