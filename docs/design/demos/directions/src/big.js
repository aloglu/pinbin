// A workshop of about 400 parts and 40 projects. All fictional. It tests how the design holds up when the workshop grows.
DRAWERS.push(['A7', 'Chips', 2], ['A8', 'Coils, regulators', 2], ['B5', 'Gas, water, touch', 3], ['B6', 'Radio, memory', 3], ['B7', 'Relays, motor drivers', 3], ['B8', 'Power modules', 3], ['C4', 'Batteries', 4], ['C5', 'Plugs, terminals', 4], ['C6', 'Motors', 4], ['C7', 'Screws, stand-offs', 4], ['C8', 'Cables', 4]);
DRAWERS.sort((a, b) => a[0] < b[0] ? -1 : 1);
const TYPES = [['Controller boards', 'pico'], ['Sensors', 'sonar'], ['Displays', 'oled'], ['Lights', 'ledr'], ['Buttons and knobs', 'btn'], ['Motors', 'servo'], ['Sound', 'buzz'], ['Radio, memory and drivers', 'nrf24l01'], ['Resistors', 'r330'], ['Capacitors', 'ely'], ['Diodes and coils', 'diode'], ['Transistors', 'npn'], ['Chips', 'ne555'], ['Power', 'aa'], ['Wires and plugs', 'mm'], ['Breadboards', 'bread'], ['Screws and stand-offs', 'm3-8']];
Object.entries({ Light: 'Lights', Resistor: 'Resistors', Capacitor: 'Capacitors', Diode: 'Diodes and coils', Transistor: 'Transistors', Button: 'Buttons and knobs', Switch: 'Buttons and knobs', Potentiometer: 'Buttons and knobs', Sensor: 'Sensors', Display: 'Displays', Sound: 'Sound', Motor: 'Motors', Controller: 'Controller boards', Breadboard: 'Breadboards', Board: 'Breadboards', Connector: 'Wires and plugs', Wire: 'Wires and plugs', Cable: 'Wires and plugs', Power: 'Power' }).forEach(([k, t]) => Object.values(P).forEach(p => { if (p.kind == k) p.type = t; }));
const CROP3 = []; // Parts that show only the body in the list
// ---- Simple flat drawings for part families
const FACE = {
  chip: (w, h) => chip(w / 2 - 2.2, h / 2 - 2.6, 4.4, 5, 5), can: (w, h) => C(w / 2, h / 2 - 1, Math.min(w, h) * .33, 'url(#can)', 'class="ol"') + C(w / 2, h / 2 - 1, Math.min(w, h) * .25, 'url(#mesh)'), dome: (w, h) => C(w / 2, h / 2 - 1, Math.min(w, h) * .34, '#f4f5f4', 'class="ol"'),
  tiny: (w, h) => R(w / 2 - 1.3, h / 2 - 2, 2.6, 2.6, '#c9cdd1', .3, 'class="ol"') + C(w / 2, h / 2 - .7, .5, '#22262a') + smd(w / 2 - 4.4, h / 2 - 1) + smd(w / 2 + 2.6, h / 2 - 1), screen: (w, h) => R(1.4, 3.6, w - 2.8, h - 6.4, '#0c0e10', .3, 'class="ol"') + R(3, 5, w - 6, h - 9.4, '#123044'), green: (w, h) => R(3, 5, w - 6, h - 9, '#25282a', .5) + R(6, 8, w - 12, h - 15, '#a8c93a', .3),
  paper: (w, h) => R(1.6, 3, w - 3.2, h - 5.4, '#e9e9e4', .3, 'class="ol"') + R(4, 6, w * .45, 1.6, '#222') + R(4, 9, w * .3, 1.2, '#555'), matrix: (w, h) => R(2, 3.6, w - 4, h - 6, '#1a1c1f', .3) + seq(8, r => seq(Math.round(8 * Math.max(1, Math.round((w - 4) / (h - 6)))), c => C(3.4 + c * (w - 6.8) / (8 * Math.max(1, Math.round((w - 4) / (h - 6))) - 1), 5 + r * (h - 8.8) / 7, .62, (r * c) % 5 == 1 ? '#ff4434' : '#4a4e52'))),
  ring: (w, h) => C(w / 2, h / 2, w * .3, 'var(--floor)') + seq(12, i => { const a = i * pi2 / 12; return R(w / 2 + Math.cos(a) * w * .4 - 1.4, h / 2 + Math.sin(a) * w * .4 - 1.4, 2.8, 2.8, '#f4f5f4', .3, 'class="ol"'); }), relay: (w, h) => R(w * .3, 2.4, w * .55, h - 7, '#2467b4', .4, 'class="ol"') + T(w * .57, h / 2 - .4, 1.7, 'RELAY') + R(.6, 3, w * .2, h - 9, '#2f9a44', .3, 'class="ol"'),
  heat: (w, h) => R(w / 2 - 6, 2.4, 12, 9, '#2b2e31', .3, 'class="ol"') + seq(6, i => R(w / 2 - 5 + i * 1.9, 2.4, .5, 9, '#5c6165')) + R(1, h - 12, 5, 7, '#2467b4', .3), coil: (w, h) => R(w * .52, 3, 6.6, 6.6, '#3a3d40', .8, 'class="ol"') + C(w * .52 + 3.3, 6.3, 2.2, '#8a5a2a') + chip(3, 3.6, 4, 4, 4), usb: (w, h) => R(w / 2 - 4, 0, 8, 5.4, 'url(#mt)', .5, 'class="ol"') + chip(w / 2 - 2, h / 2 - .4, 4, 4, 4), antenna: (w, h) => L(`M3 2V5H5V2H7V5H9V2H${n2(w - 3)}`, '#e0b64a', .5) + R(w / 2 - 4, h / 2 - 2.4, 8, 7, 'url(#mt)', .3, 'class="ol"'),
  probe: (w, h) => R(w * .2, 0, w * .2, h * .6, '#d9ae4a', .4) + R(w * .6, 0, w * .2, h * .6, '#d9ae4a', .4), slot: (w, h) => R(w / 2 - 7, 2, 14, 13, 'url(#mt)', .4, 'class="ol"') + T(w / 2, 9, 1.8, 'microSD', '#555b60'), stick: (w, h) => C(w / 2, h / 2 - 1, 9, '#2b2e31', 'class="ol"') + C(w / 2, h / 2 - 1, 5.4, '#4a4e52'), strip: (w, h) => seq(8, i => R(2.6 + i * (w - 9) / 7, h / 2 - 2, 4, 4, '#f4f5f4', .4, 'class="ol"')), touch: (w, h) => C(w / 2, h / 2 - 1.4, Math.min(w, h) * .26, 'none', 'stroke="#fff" stroke-width=".5"'), mcu: (w, h) => chip(w / 2 - 3.5, h / 2 - 3.5, 7, 7, 8) + smd(w / 2 - 6, h * .2) + smd(w / 2 + 4, h * .2),
}; const pi2 = Math.PI * 2;
const module = (w, h, col, name, pins, face) => [w, h + (pins ? 4 : 0), () => { const x = w / 2 - (pins - 1) * 1.27; return (pins ? seq(pins, i => pinDown(x + i * 2.54, h - 2, 6)) : '') + pcb(w, h, col, .8) + (w > 13 ? mount(2, 2, .9) + mount(w - 2, 2, .9) : '') + FACE[face](w, h) + (pins ? seq(pins, i => pad(x + i * 2.54, h - 1.7)) : ''); }];
const board = (w, h, col, n, face) => [w, h, () => pcb(w, h, col, 1) + seq(n, i => { const y = (h - (n - 1) * 2.54) / 2 + i * 2.54; return pad(1.6, y) + pad(w - 1.6, y); }) + R(w / 2 - 4, -1, 8, 6, 'url(#mt)', .5, 'class="ol"') + (face == 'antenna' ? R(w / 2 - 7, h * .52, 14, h * .36, 'url(#mt)', .5, 'class="ol"') + L(`M${w / 2 - 6} ${n2(h - 1.4)}H${w / 2 + 6}`, '#e0b64a', .5) + chip(w / 2 - 2.5, h * .3, 5, 5, 5) : FACE.mcu(w, h * 1.1))];
const dip = n => [10, n / 2 * 2.54 + .6, () => seq(n / 2, i => R(0, 1.1 + i * 2.54, 10, .9, '#c9cdd1')) + R(1.6, 0, 6.8, n / 2 * 2.54, 'url(#blk)', .4, 'class="ol"') + C(5, .3, .9, '#0c0d0e') + C(2.7, 1.6, .4, '#5c6165')];
const to220 = [10, 29, () => seq(3, i => R(2 + i * 2.54, 14, .9, 14.6, '#a9aeb3')) + R(0, 0, 10, 7, 'url(#mt)', .3, 'class="ol"') + C(5, 3.2, 1.8, 'var(--floor)') + R(0, 6, 10, 9, '#2b2e31', .3, 'class="ol"')];
const plug = (n, p, col = '#f1efe6') => [n * p + 2, 8, () => R(0, 0, n * p + 2, 8, col, .4, 'class="ol"') + seq(n, i => R(1 + i * p + p / 2 - .5, 2.4, 1, 3.4, '#8a8f94', .1))];
const screwT = n => [n * 5.08, 8, () => R(0, 0, n * 5.08, 8, '#2f9a5a', .3, 'class="ol"') + seq(n, i => C(2.54 + i * 5.08, 4, 1.8, '#c9cdd1', 'class="ol"') + R(1 + i * 5.08, 3.7, 3.1, .6, '#5c6165'))];
const wireArt = c => [40, 16, () => L('M2 12C10 2 16 14 22 6S34 3 38 9', c == '#1d2022' ? '#000' : c, 2.2) + L('M.4 13L2 12M38 9L39.6 10.4', '#c08a4a', .8)];
const cableArt = c => [44, 22, () => L('M8 6C22 6 16 16 27 16H35', c, 3) + R(.4, 2.6, 9, 6.8, '#2b2e31', 1, 'class="ol"') + R(33, 12, 10, 7, '#2b2e31', 1, 'class="ol"')];
const cell = (w, h, c, t) => [w, h, () => R(0, 0, w, h, c, 1.4, 'class="ol"') + T(w / 2, h / 2 + 1.4, Math.min(4, h / 4), t, '#fff') + L(`M${w * .4} 0V-0M${w * .6} 0V0`, '#d8322b', .8)];
const screwArt = l => [l + 4, 6, () => R(0, .4, 2.4, 5.2, '#c9cdd1', .8, 'class="ol"') + R(2.4, 1.7, l, 2.6, '#dcdfe1', .2, 'class="ol"') + seq(Math.floor(l / 1.2), i => R(3 + i * 1.2, 1.7, .25, 2.6, '#8a8f94'))];
const post3 = l => [l + 5, 6, () => R(0, .6, l, 4.8, '#d9ae4a', .2, 'class="ol"') + R(l, 1.8, 5, 2.4, '#e7c56c', .2, 'class="ol"')];
const round0 = (d, c, in0 = '') => [d, d, () => C(d / 2, d / 2, d / 2 - .1, c, 'class="ol"') + in0];
const motorArt = (l, h, c = '#c9cdd1') => [l + 8, h, () => R(0, 0, l, h, c, h / 6, 'class="ol"') + R(l, h * .32, 1.6, h * .36, '#a9aeb3') + R(l + 1.6, h / 2 - 1, 6.4, 2, '#8a8f94') + R(l * .7, 0, .5, h, '#8a8f94')];
const ledArt = (c, k = 1) => [6.2 * k, 18, () => `<g transform="scale(${k} 1)">${L('M1.73 5V17.6M4.27 5V15', '#a9aeb3', .55)}</g><g transform="scale(${k})">${ledHead(c, '#0003')}</g>`];
// ---- Records. Each line: name | model | owned | what it does | care (when it matters)
const slug = t => t.toLowerCase().replace(/µ/g, 'u').replace(/ω/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const NOTE = { 'Sensors': 'Nobody has checked the order of its pins yet. Read the letters next to the pins on yours, and follow those.', 'Displays': 'Nobody has checked the order of its pins yet. Read the letters next to the pins on yours, and follow those.', 'Radio, memory and drivers': 'Nobody has checked the order of its pins yet. Read the letters next to the pins on yours, and follow those.', 'Controller boards': 'Boards that look the same can have their pins in a different order. Read the letters on yours, and follow those.', 'Chips': 'The dot or the notch shows where pin 1 is. Ask your agent to look up the other pins before you connect it.', 'Transistors': 'The legs can be in a different order on yours. Look up the exact name printed on it before you connect it.', 'Motors': 'It needs more electricity than a pin on your board can give. Give it its own power, or the board can restart or break.' };
function lot(type, bin, art, text, o = {}) {
  text.trim().split('\n').forEach((line, i) => {
    const [name, model, own, what, care] = line.split('|').map(t => t.trim()), id = slug(model || name); if (P[id]) throw Error('Twice: ' + id);
    const pinny = NOTE[type] && !care, a = typeof art == 'function' ? art(name, model, i) : art; ART[id] = a;
    part(id, name, type, bin, +own, {}, what, care || NOTE[type] || 'Unplug the power before you add it to a project.', { type, model: model || undefined, un: pinny ? 1 : 0, ...(typeof o == 'function' ? o(name, model, i) : o) });
  });
}
P.r220.care = 'Bands: red, red, brown, gold.';
const val = (v, u) => v >= 1e6 ? +(v / 1e6).toFixed(2) + '\u00a0M' + u : v >= 1e3 ? +(v / 1e3).toFixed(2) + '\u00a0k' + u : v + '\u00a0' + u, HUES = 'black brown red orange yellow green blue violet grey white'.split(' ');
for (const d of [1, 10, 100, 1e3, 1e4, 1e5]) for (const e of d == 1e5 ? [10] : [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82]) {
  const v = e * d, id = 'r' + v; if (P[id]) continue; const s = String(e), z = Math.log10(d), b = [HUES[+s[0]], HUES[+s[1]], HUES[z], 'gold'].join(', ');
  ART[id] = [20, 2.8, () => L('M.4 1.4H7M13 1.4H19.6', '#a9aeb3', .55) + `<g transform="translate(10 1.4)">${resistor(v)}</g>`]; CROP3.push(id);
  part(id, `Resistor, ${val(v, 'Ω')}`, 'Resistor', v < 2000 ? 'A2' : 'A3', 4 + (e * 7 + z * 11) % 22, {}, `${v < 100 ? 'It holds electricity back only a little. An LED usually needs a larger one.' : v < 220 ? 'It holds electricity back a little. Most LEDs need a larger one.' : v < 1000 ? 'It holds electricity back, so that only a little gets through. This is a good size for one LED.' : v < 1e4 ? 'It lets only a little electricity through. This size is common with sensors.' : 'It lets very little electricity through. This size is common with buttons and sensors, not with lights.'}${v >= 1e3 ? ` ${val(v, 'Ω')} is ${v.toLocaleString('en')} Ω.` : ''}`, `Bands: ${b}.`, { type: 'Resistors', m3: ['res', v] });
}
[[10, 'pF', '10'], [22, 'pF', '22'], [47, 'pF', '47'], [100, 'pF', '101'], [220, 'pF', '221'], [470, 'pF', '471'], [1, 'nF', '102'], [2.2, 'nF', '222'], [4.7, 'nF', '472'], [10, 'nF', '103'], [22, 'nF', '223'], [47, 'nF', '473'], [220, 'nF', '224'], [470, 'nF', '474'], [1, 'µF', '105']].forEach(([v, u, c], i) => { const id = slug(`cer-${v}${u}`); ART[id] = [7.4, 14, () => ART.cer[2]().replace('104', c)]; CROP3.push(id); part(id, `Ceramic capacitor, ${v}\u00a0${u}`, 'Capacitor', 'A4', 6 + i * 5 % 17, {}, 'It works like a tiny rechargeable battery that fills and empties very fast. Next to a chip, it keeps the power steady.', `It works either way around. The number ${c} on it is its size: ${v}\u00a0${u}.`, { type: 'Capacitors' }); });
[[1, 5, 11], [2.2, 5, 11], [4.7, 5, 11], [10, 5, 11], [22, 5, 11], [47, 5, 11], [220, 8, 12], [330, 8, 12], [470, 8, 12], [1000, 10, 16], [2200, 12.5, 20]].forEach(([v, d, h], i) => { const id = slug('ely-' + v); ART[id] = [11, 24, () => ART.ely[2]().replace('100 µF', v + ' µF')]; CROP3.push(id); part(id, `Electrolytic capacitor, ${v}\u00a0µF`, 'Capacitor', 'A4', 2 + i * 3 % 8, {}, 'It stores a little electricity, like a very small rechargeable battery. It keeps the power steady, for example when a motor starts.', 'It works one way around only. The stripe marks the minus leg. The wrong way around, or with more volts than the number printed on it, it can burst.', { type: 'Capacitors', m3: ['ely', v + ' µF', d, h] }); });
const LEDX = { Blue: ['b', '#3b6fe0'], White: ['w', '#f1f3f4'], Orange: ['o', '#f07f1b'], Red: ['r', '#ef3b2f'], Green: ['g', '#35b757'], Yellow: ['y', '#f7c931'], Clear: ['w', '#e9eef2'] };
lot('Lights', 'A1', n => { const k = Object.keys(LEDX).find(c => n.startsWith(c)); return ledArt(LEDX[k]?.[1] || '#f1f3f4', /3 mm/.test(n) ? .62 : 1); }, `
Blue LED, 5 mm||8|A small blue light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
White LED, 5 mm||12|A small white light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
Orange LED, 5 mm||6|A small orange light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
Red LED, 3 mm||15|A very small red light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
Green LED, 3 mm||13|A very small green light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
Yellow LED, 3 mm||10|A very small yellow light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
Blue LED, 3 mm||9|A very small blue light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.
White LED, 3 mm||7|A very small white light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.|Always use a [[resistor]] with it. Without one, the LED can burn out.`, n => ({ m3: ['led', LEDX[n.split(' ')[0]][0], /3 mm/.test(n) ? .62 : 1] }));
lot('Lights', 'A1', n => /Laser/.test(n) ? module(15, 18, '#8d2a2a', '', 3, 'tiny') : ledArt('#e9eef2'), `
Three-colour LED, 5 mm||4|Three lights in one: red, green and blue. Your program can mix them into other colours.|Each colour needs its own [[resistor]]. Its longest leg is shared by all three. On some it is plus, on others it is minus.
Infrared LED, 5 mm||5|It makes a light that you cannot see. A TV remote control has one of these.|Always use a [[resistor]] with it. Without one, the LED can burn out. Do not look into it from close by.
Laser dot|KY-008|1|It makes a small red dot.|Never point it at a face or a mirror.`);
lot('Diodes and coils', 'A5', n => [24, 3, () => /1N4148|Zener/.test(n) ? L('M.4 1.5H23.6', '#a9aeb3', .6) + R(9.6, .5, 4.8, 2, '#d9773a', .8, 'class="ol"') + R(13, .5, .7, 2, '#1d2022') : ART.diode[2]().replace('1N4007', '')], `
Small signal diode, 1N4148||24|It lets electricity through one way and blocks it the other way. This small one is for signals, not for motors.|The black band marks the end where the electricity comes out.
Diode, 1N4001||8|It lets electricity through one way and blocks it the other way. It can protect a project if you connect a battery the wrong way around.|The grey band marks the end where the electricity comes out.
Low-loss diode, 1N5817||6|It lets electricity through one way and blocks it the other way. It wastes less than a normal diode, which helps with batteries.|The grey band marks the end where the electricity comes out.
Low-loss diode, 1N5819||9|It lets electricity through one way and blocks it the other way. It wastes less than a normal diode, which helps with batteries.|The grey band marks the end where the electricity comes out.
Zener diode, 3.3 V||5|It does not let a [[voltage]] go above about 3.3 V. This can protect a part.|Always use a [[resistor]] with it. Without one, it can burn out.
Zener diode, 4.7 V||4|It does not let a [[voltage]] go above about 4.7 V. This can protect a part.|Always use a [[resistor]] with it. Without one, it can burn out.
Zener diode, 5.1 V||6|It does not let a [[voltage]] go above about 5.1 V. This can protect a part.|Always use a [[resistor]] with it. Without one, it can burn out.
Zener diode, 9.1 V||3|It does not let a [[voltage]] go above about 9.1 V. This can protect a part.|Always use a [[resistor]] with it. Without one, it can burn out.
Zener diode, 12 V||3|It does not let a [[voltage]] go above about 12 V. This can protect a part.|Always use a [[resistor]] with it. Without one, it can burn out.`);
lot('Diodes and coils', 'A8', [24, 4, () => L('M.4 2H23.6', '#a9aeb3', .7) + R(8, .3, 8, 3.4, '#4a8a5c', 1.4, 'class="ol"') + [9.6, 11.4, 13.2].map((x, i) => R(x, .4, .8, 3.2, ['#7a4021', '#16110f', '#c9a03c'][i])).join('')], ['10', '47', '100', '220', '470'].map((v, i) => `Coil, ${v}\u00a0µH||${3 + i}|A small coil of wire. You find it mostly in power supplies, where it helps to keep the power steady. A first project rarely needs one.|It gets hot when too much electricity goes through it.`).join('\n'));
const to92 = [5.4, 18, () => L('M1.4 5V17.6M2.7 5V17.6M4 5V17.6', '#a9aeb3', .45) + R(.3, .3, 4.8, 5, 'url(#blk)', .7, 'class="ol"')];
lot('Transistors', 'A5', to92, ['2N3904|14', '2N3906|10', 'BC547|18', 'BC557|12', 'BC337|7', 'S8050|9', 'S8550|9', '2N7000|6', 'BS170|4'].map(t => { const [m, n] = t.split('|'); return `Transistor, ${m}||${n}|A switch that a program can use. A little electricity on one leg turns on a lot more through the other two.|`; }).join('\n'));
lot('Transistors', 'A5', to220, ['IRLZ44N|4', 'IRF520|3', 'IRF540N|2', 'TIP120|5', 'TIP31C|3', 'BD139|4'].map(t => { const [m, n] = t.split('|'); return `Large transistor, ${m}||${n}|A strong switch that a program can use. It turns motors and bright lights on and off, which a board pin cannot do.|`; }).join('\n'));
const CH = `8|Timer|NE555|7|It turns something on and off again and again, without a program. It can make a light blink or a buzzer beep.
8|Signal amplifier, two parts|LM358|5|It makes a weak signal stronger, for example from a sensor. It has two separate halves.
14|Signal amplifier, four parts|LM324|3|It makes a weak signal stronger, for example from a sensor. It has four separate parts.
8|Voltage comparer|LM393|4|It tells you if a sensor is above or below a level that you set, for example if it is dark enough.
16|Eight more pins for lights|74HC595|6|Your board can run out of pins. This chip uses three of them to turn eight things on and off, such as eight LEDs.
16|Eight more pins for buttons|74HC165|3|Your board can run out of pins. This chip uses three of them to read eight buttons.
14|AND logic, four parts|74HC08|2|It turns something on only when two things are on at the same time.
14|OR logic, four parts|74HC32|2|It turns something on when at least one of two things is on.
14|NAND logic, four parts|74HC00|3|It turns something off only when two things are on at the same time.
14|Inverter, six parts|74HC04|2|It gives the opposite. When you send on, it gives off. When you send off, it gives on.
14|Inverter that cleans signals|74HC14|3|It cleans up a shaky signal, for example from a button, so that it is clearly on or off. It also gives the opposite.
14|Signal strengthener|74HC125|2|It repeats a signal with more strength, so that one pin can control several parts.
16|One-of-eight chooser|74HC138|2|It turns on one of eight things, and you choose which. Your board needs only three pins for this.
16|Counter with ten outputs|CD4017|3|It turns on ten things one after the other, for example a row of LEDs.
16|Eight-way signal switch|CD4051|2|It lets one pin of your board listen to eight sensors, one at a time.
16|Switch for seven motors|ULN2003|4|It turns up to seven small motors or other strong parts on and off, because a board pin is too weak for them.
16|Motor driver|L293D|3|It runs two small motors, forward and backward.
4|Light coupler|PC817|8|It passes a signal on as light. No wire goes from one side to the other, so a fault on one side cannot reach the other side.
28|Sixteen more pins|MCP23017|2|It gives your board sixteen more pins.
16|Voltage reader, eight inputs|MCP3008|2|It reads up to eight knobs or simple sensors. It is useful with a board that cannot read them itself.
8|Clock chip|DS1307|1|A clock. With a small battery, it keeps the time when the project is unplugged.
8|Tiny computer chip|ATTINY85|3|A tiny computer for one small program, for example to make an LED blink.
28|Arduino chip|ATMEGA328P|1|The computer inside many Arduino boards.
8|Sound amplifier, two parts|TL072|3|It makes a quiet sound signal stronger, for example from a microphone.
8|Memory, 32 kB|24LC256|2|It keeps data when the power is off.
24|LED driver, 64 lights|MAX7219|2|It controls 64 LEDs, and your board needs only three pins for this.
8|Small speaker amplifier|LM386|3|It makes sound loud enough for a small speaker.`.split('\n').map(l => l.split('|'));
lot('Chips', 'A7', (n, m, i) => dip(+CH[i][0]), CH.map(c => c.slice(1).join('|')).join('\n'), (n, m, i) => ({ m3: ['dip', +CH[i][0], m] }));
const MOD = (list, w, h, col) => { const L0 = list.trim().split('\n').map(l => l.split('|')); return [(n, m, i) => module(...(L0[i][5] ? L0[i][5].split(',').map(Number) : [w, h]), L0[i][6]?.trim() || col, m, +L0[i][4], L0[i][7]?.trim() || 'chip'), L0.map(l => l.slice(0, 4).join('|')).join('\n')]; };
const mods = (type, bin, w, h, col, list) => lot(type, bin, ...MOD(list, w, h, col));
// name | model | owned | what | pins | w,h | colour | face
mods('Sensors', 'B1', 18, 14, '#2a5fa8', `
Laser distance sensor, 2 m|VL53L0X|2|It measures how far away something is, with a light that you cannot see.|6|||tiny
Laser distance sensor, 4 m|VL53L1X|1|It measures how far away something is, with a light that you cannot see.|6|||tiny
Tilt and turn sensor|MPU6050|3|It notices when you move, tilt or turn it. Phones use a similar part to turn the picture.|8|21,16
Movement sensor|ADXL345|1|It notices when you move or tilt it.|8|21,16
Movement sensor and compass|MPU9250|1|It notices when you move or turn it, and which way it points.|10|26,16
Compass|HMC5883L|1|It finds north. Metal and motors disturb it.|5
Small motion sensor|AM312|3|It notices when a person or an animal moves in front of it.|3|11,13|#2b7d4c|dome
Radar motion sensor|RCWL-0516|2|It notices movement, also through thin walls.|5|18,36
Radar presence sensor|LD2410|1|It notices a person, also one who sits still.|5|16,35|#22272a
Obstacle sensor|FC-51|4|It notices an object close to it.|3|14,32|#22272a|tiny
Line sensor|TCRT5000|3|It sees if the surface in front of it is dark or light. A small robot can use it to follow a line.|4|14,32|#2a5fa8|tiny
Magnet sensor|KY-024|2|It notices a magnet nearby. A small screw on it sets how near.|4|15,32|#22272a
Magnet switch chip|A3144|6|It turns on when a magnet is near, for example on a door.|3|8,10|#22272a
Vibration sensor|SW-420|2|It notices shaking.|3|14,32|#2a5fa8|can
Tilt switch|SW-520D|5|It turns on or off when you tilt it. A small ball inside makes the contact.|2|7,14|#8a8f94|can
Knock sensor|KY-031|1|It notices a tap.|3|15,18|#22272a`);
mods('Sensors', 'B2', 16, 14, '#6a3a94', `
Temperature and pressure sensor|BMP280|3|It measures temperature and air pressure.|6|||tiny
Weather sensor|BME280|2|It measures temperature, damp and air pressure.|4|||tiny
Pressure sensor|BMP180|1|It measures temperature and air pressure.|4|||tiny
Temperature sensor, more exact|DHT22|2|It measures temperature and how damp the air is.|4|15,25|#e9ebea|touch
Temperature sensor, one wire|DS18B20|4|It measures temperature. You can connect many of them to the same wire.|3|6,8|#2b2e31|tiny
Temperature probe, waterproof|DS18B20-W|2|It measures temperature in water.|3|8,38|#8a8f94|can
Temperature and damp sensor|SHT31|1|It measures temperature and how damp the air is.|4|||tiny
Temperature and damp sensor, small|AHT20|2|It measures temperature and how damp the air is.|4|||tiny
Temperature sensor, voltage output|TMP36|3|It measures temperature. The [[voltage]] on its middle leg goes up when it gets warmer, and your program reads that.|3|6,8|#2b2e31|tiny
Temperature sensor, simple|LM35|2|It measures temperature. The [[voltage]] on its middle leg goes up when it gets warmer, and your program reads that.|3|6,8|#2b2e31|tiny
Brightness sensor|BH1750|2|It measures how bright the light is.|5|19,14|#2a5fa8|tiny
Light level sensor|TSL2561|1|It measures how bright the light is.|5|19,14|#2a5fa8|tiny
Colour sensor|TCS34725|1|It measures the colour of a surface.|7|20,20|#22272a|tiny
Gesture sensor|APDS-9960|1|It notices a hand that moves over it.|6|20,15|#6a3a94|tiny
Sunlight sensor, UV|ML8511|1|It measures the part of sunlight that burns skin.|5|13,13|#6a3a94|tiny
Flame sensor|KY-026|2|It notices the light of a flame.|4|15,34|#8d2a2a|tiny
Rain sensor|YL-83|1|It notices drops of water on a plate.|2|40,54|#c9cdd1|probe`);
mods('Sensors', 'B5', 20, 32, '#2a5fa8', `
Smoke and gas sensor|MQ-2|2|It notices smoke and some gases.|4|||can
Alcohol sensor|MQ-3|1|It notices alcohol in the air.|4|||can
Air quality sensor|MQ-135|2|It notices when the air gets worse, for example from smoke or many people. It does not say what is in the air.|4|||can
Air quality sensor, digital|SGP30|1|It estimates how stale the air is.|4|17,17|#6a3a94|tiny
Air quality sensor, indoor|CCS811|1|It estimates how stale the air is.|8|20,15|#6a3a94|tiny
Soil sensor, sealed|SEN0193|4|It measures how wet the soil is. The metal does not touch the soil.|3|23,98|#22272a|probe
Soil sensor, bare metal|YL-69|2|It measures how wet the soil is. The bare metal rusts, so it stops working after some months.|2|20,60|#22272a|probe
Water level sensor|HW-038|2|It measures how much of it is in water.|3|20,62|#8d2a2a|probe
Water flow sensor|YF-S201|1|It measures how fast water moves through a pipe.|3|36,30|#22272a|can
Touch sensor|TTP223|6|It works like a button, but nothing moves.|3|11,15|#8d2a2a|touch
Weight sensor amplifier|HX711|2|A weight sensor gives a very weak signal. This board makes it strong enough for your program to read.|4|21,34|#2f8f55
Weight sensor bar, 5 kg|TAL220|1|A metal bar that bends a tiny bit when you put weight on it. It needs a weight sensor amplifier to work.|4|13,55|#c9cdd1|tiny
Heartbeat sensor|MAX30102|1|It counts your heartbeats when you put a finger on it. It is not a medical tool.|7|14,14|#22272a|tiny
Fingerprint reader|AS608|1|It compares a finger with saved ones.|4|21,56|#22272a|screen
Sound level sensor|KY-037|2|It notices loud sounds.|4|15,36|#8d2a2a|can
Microphone, digital|INMP441|1|A microphone for your program. It sends sound as numbers.|6|14,14|#6a3a94|touch
Microphone with amplifier|MAX9814|2|A microphone that makes sound strong enough for your board to read.|5|15,26|#6a3a94|can
Current sensor, 5 A|ACS712|2|It measures how much electricity goes through a wire, for example to a motor. That amount is called [[current]].|3|13,31|#2a5fa8
Current and voltage sensor|INA219|2|It measures how much power your project uses. This helps to guess how long a battery lasts.|6|25,22|#6a3a94`);
P['ds18b20-w'].model = 'DS18B20';
mods('Displays', 'B3', 27, 27, '#1c4f9c', `
Small screen, 1.3 inch|SH1106|1|A small screen for text and simple pictures.|4|35,33||screen
Text screen, 2 rows|LCD1602|2|It shows two rows of 16 letters.|16|80,36|#2f8f55|green
Text screen, 4 rows|LCD2004|1|It shows four rows of 20 letters.|16|98,60|#2f8f55|green
Phone-style screen|NOKIA-5110|1|A small grey screen that uses little power.|8|43,45|#8d2a2a|paper
Colour screen, 1.8 inch|ST7735|2|A small colour screen.|8|35,56|#8d2a2a|screen
Colour screen, 2.8 inch|ILI9341|1|A colour screen that you can touch.|14|50,86|#8d2a2a|screen
Round colour screen|GC9A01|1|A round colour screen, 1.28 inch.|7|36,40|#22272a|screen
Paper-like screen, 2.13 inch|EPD-213|1|It keeps its picture without power.|8|59,30|#2a5fa8|paper
Paper-like screen, 2.9 inch|EPD-290|1|It keeps its picture without power.|8|79,37|#2a5fa8|paper
Light grid, 8 × 8|MAX7219-8X8|2|64 red lights in a square.|5|32,50|#2f8f55|matrix
Light grid, 32 × 8|MAX7219-32X8|1|256 red lights in a row of four squares.|5|128,38|#2f8f55|matrix
Light ring, 12 colours|WS2812-12|2|12 lights in a circle. Each can have its own colour.|0|37,37|#22272a|ring
Light ring, 16 colours|WS2812-16|1|16 lights in a circle. Each can have its own colour.|0|45,45|#22272a|ring
Light stick, 8 colours|WS2812-8|3|Eight lights in a row. Each can have its own colour.|0|54,10|#22272a|strip
Light strip, 1 m|WS2812B|2|60 lights on a bendable strip. Each can have its own colour.|0|66,10|#e9ebea|strip
Number display, 1 digit|5161AS|4|It shows one number.|5|13,19|#22272a|matrix
Bar of ten lights|LED-BAR-10|2|Ten small lights in a row.|10|26,10|#22272a|strip`);
lot('Controller boards', 'C1', (n, m) => board(...{ 'UNO-R3': [53, 69, '#1c7f8a', 14, 'mcu'], NANO: [18, 45, '#1c5fa8', 15, 'mcu'], 'PRO-MINI': [18, 33, '#1c5fa8', 12, 'mcu'], 'MEGA-2560': [53, 102, '#1c7f8a', 26, 'mcu'], 'PICO-W': [21, 51, '#1f7a45', 20, 'antenna'], 'PICO-2': [21, 51, '#1f7a45', 20, 'mcu'], 'ESP32-C3': [18, 23, '#22272a', 8, 'antenna'], 'ESP32-S3': [28, 63, '#22272a', 22, 'antenna'], 'ESP32-CAM': [27, 40, '#22272a', 8, 'antenna'], NODEMCU: [26, 49, '#22272a', 15, 'antenna'], 'D1-MINI': [26, 34, '#1c5fa8', 8, 'antenna'], MICROBIT: [52, 42, '#22272a', 2, 'mcu'], STM32F103: [23, 53, '#1c5fa8', 20, 'mcu'], XIAO: [18, 21, '#22272a', 7, 'mcu'], DIGISPARK: [19, 26, '#1c5fa8', 3, 'mcu'], 'PI-ZERO-2W': [30, 65, '#1f7a45', 20, 'mcu'] }[m]), `
Arduino Uno|UNO-R3|2|A small computer on a board, popular for first projects. Its signal pins work at 5 V, not at 3.3 V.|
Arduino Nano|NANO|3|A small computer on a board. It fits on a [[breadboard]].|
Arduino Pro Mini|PRO-MINI|1|A very small computer on a board. It has no USB socket, so you need a USB to serial adapter to send a program to it.|
Arduino Mega|MEGA-2560|1|A large computer board with many pins, for projects with many parts.|
Raspberry Pi Pico W|PICO-W|1|A Raspberry Pi Pico that can also use Wi-Fi.|
Raspberry Pi Pico 2|PICO-2|1|A newer and faster Pico.|
ESP32-C3 mini board|ESP32-C3|2|A very small board with Wi-Fi and Bluetooth.|
ESP32-S3 board|ESP32-S3|1|A fast board with Wi-Fi and Bluetooth.|
Camera board|ESP32-CAM|1|A small board with a camera and Wi-Fi.|
Wi-Fi board, ESP8266|NODEMCU|2|An older board with Wi-Fi.|
Wi-Fi board, small|D1-MINI|3|A small board with Wi-Fi.|
BBC micro:bit|MICROBIT|1|A board for beginners, with buttons and lights.|
Blue Pill board|STM32F103|1|A fast, cheap board. It is harder to set up.|
Thumb-size board|XIAO|1|A very small board with a USB-C socket.|
USB stick board|DIGISPARK|2|A tiny board that plugs into a USB port.|
Raspberry Pi Zero 2 W|PI-ZERO-2W|1|A small computer that runs Linux.|`);
mods('Radio, memory and drivers', 'B6', 16, 29, '#22272a', `
Short-range radio|nRF24L01|4|It sends small messages between two boards.|8|15,29||antenna
Bluetooth module|HC-05|2|It connects a board to a phone.|6|16,37|#2a5fa8|antenna
Longer-range radio|HC-12|2|It sends small messages over a longer distance.|5|14,28|#2f8f55|antenna
Very long-range radio|SX1278|2|It sends small messages over kilometres.|8|17,16|#2a5fa8|antenna
Card reader|RC522|1|It reads key cards and tags.|8|40,60|#2a5fa8|touch
Card and phone reader|PN532|1|It reads key cards, tags and some phones.|8|43,41|#8d2a2a|touch
Location receiver|NEO-6M|1|It finds your position outdoors.|4|25,35|#2a5fa8|antenna
Exact clock|DS3231|3|It keeps the time, also without power. A coin battery runs it.|6|22,38|#2a5fa8
Simple clock|DS1302|1|It keeps the time with a coin battery.|5|23,44|#2a5fa8
Memory card slot|SD-MICRO|3|It saves data on a microSD card.|6|24,42|#2a5fa8|slot
Remote control receiver|VS1838B|4|It receives signals from a remote control.|3|8,10|#2b2e31|tiny
Radio sender, 433 MHz|FS1000A|2|It sends simple radio signals.|3|19,19|#2f8f55|coil
Radio receiver, 433 MHz|XY-MK-5V|2|It receives simple radio signals.|4|30,14|#2f8f55|coil
Voltage level changer|BSS138|4|Some parts work at 3.3 V and others at 5 V. This board goes between them, so that the 5 V side does not break the 3.3 V side.|6|13,16|#8d2a2a
USB to serial adapter|CP2102|2|Some boards have no USB socket. This adapter connects them to your computer.|6|16,27|#8d2a2a|usb
USB to serial adapter, 5 V|FT232RL|1|Some boards have no USB socket. This adapter connects them to your computer.|6|18,36|#8d2a2a|usb`);
mods('Radio, memory and drivers', 'B7', 26, 34, '#22272a', `
Relay, one|SRD-05-1|4|A switch that your program can turn on and off. You hear it click. It can switch things that are too strong for a board pin.|3|26,34|#2a5fa8|relay
Relay, two|SRD-05-2|2|Two switches that your program can turn on and off. You hear them click. They can switch things that are too strong for a board pin.|4|39,51|#2a5fa8|relay
Relay, four|SRD-05-4|1|Four switches that your program can turn on and off. You hear them click. They can switch things that are too strong for a board pin.|6|75,55|#2a5fa8|relay
Motor driver, two motors|L298N|2|A board pin is too weak for a motor. This board goes between them and runs two motors, forward and backward.|6|43,43|#8d2a2a|heat
Motor driver, small|TB6612|2|A board pin is too weak for a motor. This board goes between them and runs two small motors, forward and backward.|8|20,20|#8d2a2a
Step motor driver|A4988|4|It runs a step motor. Your program says how many steps the motor turns.|8|15,20|#8d2a2a
Step motor driver, stronger|DRV8825|3|It runs a step motor. Your program says how many steps the motor turns.|8|15,20|#6a3a94
Servo driver, 16 motors|PCA9685|1|It controls up to 16 servo motors, and your board needs only two pins for this.|6|62,25|#2a5fa8|strip
Transistor switch board|IRF520-M|3|It lets your program turn a strong light or a motor on and off.|3|25,33|#8d2a2a|heat
Light coupler board|PC817-4|1|It passes four signals on as light. No wire goes from one side to the other, so a fault on one side cannot reach the other side.|8|34,40|#2f8f55
Music player|DFPLAYER|2|It plays sound files from a memory card.|8|20,21|#22272a|slot
Speaker amplifier, 3 W|PAM8403|3|It makes sound loud enough for two small speakers.|5|22,18|#22272a
Speaker amplifier, digital|MAX98357A|1|It plays digital sound on a speaker.|7|18,18|#6a3a94`);
['srd-05-1', 'srd-05-2', 'srd-05-4'].forEach(i => { P[i].care = 'Never connect it to a wall socket. That can kill you. Use it only with batteries or USB power. Nobody has checked the order of its pins yet.'; });
const POT = k => [16, 22, () => ART.pot[2]().replace('B10K', k)];
lot('Buttons and knobs', 'A6', (n) => /Knob/.test(n) ? POT(n.match(/[\d.]+/)[0] + 'K') : /Small knob/.test(n) ? POT('') : /Keypad/.test(n) ? [66, 72, () => R(0, 0, 66, 72, '#2b2e31', 2, 'class="ol"') + seq(16, i => R(5 + i % 4 * 14.6, 6 + (i >> 2) * 16, 12, 12, i % 4 == 3 ? '#c8322b' : '#2467b4', 1))] : /Joystick/.test(n) ? module(26, 34, '#22272a', '', 5, 'stick') : /Arcade|button, 6|Panel/.test(n) ? round0(/6 mm/.test(n) ? 6.4 : 30, /red/i.test(n) ? '#d8322b' : /green/i.test(n) ? '#2f9a44' : /6 mm/.test(n) ? '#b9bdc1' : '#f0b81c', C(/6 mm/.test(n) ? 3.2 : 15, /6 mm/.test(n) ? 3.2 : 15, /6 mm/.test(n) ? 1.8 : 11, '#0003')) : /Turn/.test(n) ? POT('') : [18, 12, () => R(0, 2, 18, 9, '#2b2e31', .6, 'class="ol"') + R(6, 0, 6, 8, /Rocker/.test(n) ? '#d8322b' : '#c9cdd1', 1, 'class="ol"') + seq(3, i => R(3 + i * 5, 10, 1.4, 2, '#c9cdd1'))], `
Push button, 6 mm||22|Electricity can go through it only while you press it.|It has four legs, but two and two are already connected inside. If it always seems pressed, turn it a quarter turn.
Arcade button, red||2|A large button, as on a game machine. Electricity can go through it only while you press it.|It can have more than two contacts. Look for the letters COM and NO next to them, and use those two.
Arcade button, green||2|A large button, as on a game machine. Electricity can go through it only while you press it.|It can have more than two contacts. Look for the letters COM and NO next to them, and use those two.
Arcade button, yellow||1|A large button, as on a game machine. Electricity can go through it only while you press it.|It can have more than two contacts. Look for the letters COM and NO next to them, and use those two.
Toggle switch, small||5|An on and off switch. It stays where you put it.|Unplug the power before you add it to a project.
Rocker switch||4|An on and off switch. It stays where you put it.|Use it with batteries or USB power only. Never connect it to a wall socket.
Switch block, 4 parts||3|Four tiny on and off switches in one block. You set them once, for example to choose an option.|Use a pen tip to move them.
Switch block, 8 parts||2|Eight tiny on and off switches in one block. You set them once, for example to choose an option.|Use a pen tip to move them.
End-stop switch||6|A switch with a small lever. A moving part pushes the lever, and your program then knows that it must stop.|Look for the letters COM and NO next to the contacts, and use those two.
Magnet door switch||4|It turns on when a magnet is near. Put the magnet on a door and the switch next to it, and your program knows if the door is open.|The glass inside can break. Do not bend its legs.
Turn knob with clicks|EC11|3|A knob without an end. It clicks as you turn it, and your program knows which way you turned.|Nobody has checked its legs yet. Ask your agent to look them up before you connect it.
Joystick|KY-023|2|A small stick, as on a game controller. Your program reads where you push it, and if you press it down.|The letters next to its pins tell you which wire goes where.
Keypad, 16 keys||1|Sixteen buttons in a square. They share eight wires, and your program finds out which one you pressed.|Do not bend the flat cable sharply.
Knob, 1 kΩ||2|A knob like the volume knob on a radio. You turn it, and your program can read how far.|It stops at both ends. Do not force it.
Knob, 5 kΩ||3|A knob like the volume knob on a radio. You turn it, and your program can read how far.|It stops at both ends. Do not force it.
Knob, 50 kΩ||2|A knob like the volume knob on a radio. You turn it, and your program can read how far.|It stops at both ends. Do not force it.
Knob, 100 kΩ||4|A knob like the volume knob on a radio. You turn it, and your program can read how far.|It stops at both ends. Do not force it.
Small knob for a screwdriver, 10 kΩ||8|A tiny knob that you set once with a screwdriver, for example to set how bright a screen is.|It stops at both ends. Do not force it.`);
lot('Motors', 'C6', (n, m) => /Servo|servo/.test(n) ? ART.servo : /Fan/.test(n) ? [40, 40, () => R(0, 0, 40, 40, '#2b2e31', 2, 'class="ol"') + C(20, 20, 17.6, '#4a4e52') + seq(7, i => `<path d="M20 20Q26 10 21 3.4 32 6 28 17Z" fill="#1d2022" transform="rotate(${i * 51.4} 20 20)"/>`) + C(20, 20, 6, '#c9cdd1', 'class="ol"')] : /coin/.test(n) ? round0(10, '#c9cdd1') : /Step motor/.test(n) ? [42, 42, () => R(0, 0, 42, 42, '#c9cdd1', 4, 'class="ol"') + R(5, 5, 32, 32, '#2b2e31', 3) + C(21, 21, 11, '#c9cdd1') + C(21, 21, 2.5, '#7e8489', 'class="ol"')] : /Gear/.test(n) ? motorArt(60, 20, '#f0b81c') : motorArt(26, 20), `
Servo motor, metal gears|MG90S|2|It turns an arm to an angle and holds it there.|
Servo motor, strong|MG996R|1|It turns an arm to an angle and holds it there. It is stronger than the small one.|
Small motor|FA-130|5|It spins when it has power.|
Gear motor, yellow|TT-MOTOR|4|A slow motor for a small robot.|
Gear motor, tiny|N20|2|A small, slow motor with metal gears.|
Step motor, small|28BYJ-48|3|It turns in small steps. Your program counts the steps, so it always knows the position.|
Step motor, large|NEMA-17|1|A strong motor that turns in small steps. Many 3D printers use it.|
Shaking motor, coin||6|It shakes, like a phone.|
Water pump, 5 V||2|It moves water through a thin tube.|Keep the motor side dry. Do not run it without water.
Fan, 5 V||3|It moves air.|Keep fingers away from the blades.
Fan, 12 V||1|It moves air.|It needs 12 V. A USB port cannot power it.`);
lot('Sound', 'B4', n => /Speaker/.test(n) ? [40, 40, () => C(20, 20, 19.8, '#8a8f94', 'class="ol"') + C(20, 20, 16.4, '#2b2e31') + C(20, 20, 6, '#4a4e52')] : round0(12, /disc/.test(n) ? '#d9ae4a' : '#2b2e31', C(6, 6, /disc/.test(n) ? 3.8 : 1, /disc/.test(n) ? '#eef0f1' : '#050607')), `
Buzzer for tones||4|It plays notes. Your program chooses each note.|If you only connect it to power, you hear nothing. It needs a program.
Sound disc||6|It makes a quiet sound. It can also notice a tap.|The disc cracks easily.
Speaker, small, 8 Ω||3|It plays sound. It needs an amplifier.|Do not connect it straight to a board pin. This can break the board.
Speaker, 3 W, 4 Ω||2|It plays sound. It needs an amplifier.|Do not connect it straight to a board pin. This can break the board.`);
lot('Power', 'B8', (n, m) => module(...(/TP4056/.test(m) ? [17, 28, '#2a5fa8', m, 0, 'usb'] : /LM2596|XL6009/.test(m) ? [21, 43, '#2a5fa8', m, 0, 'coil'] : /MB102/.test(m) ? [32, 53, '#22272a', m, 0, 'usb'] : [17, 24, '#2a5fa8', m, 0, 'coil'])), `
Charger for one Li-Po battery|TP4056|4|It charges one Li-Po battery from USB.|It can charge too fast for a small battery, and that is dangerous. Ask your agent to check it with your battery before the first charge.
Voltage booster|MT3608|3|It turns a low [[voltage]] into a higher one, for example 3.7 V from a battery into 5 V.|A small screw sets how many volts come out. Set it with a meter first. Too many volts can break the part that you connect.
Voltage booster, strong|XL6009|1|It turns a low [[voltage]] into a higher one, for example 3.7 V from a battery into 5 V.|A small screw sets how many volts come out. Set it with a meter first. Too many volts can break the part that you connect.
Voltage reducer|LM2596|2|It turns a high [[voltage]] into a lower one, for example 12 V into 5 V.|A small screw sets how many volts come out. Set it with a meter first. Too many volts can break the part that you connect.
Voltage reducer, small|MP1584|4|It turns a high [[voltage]] into a lower one, for example 12 V into 5 V.|A small screw sets how many volts come out. Set it with a meter first. Too many volts can break the part that you connect.
3.3 V supply board|AMS1117|3|It turns 5 V into 3.3 V, for parts that cannot take 5 V.|It can get hot. Do not touch it while it works.
Breadboard power board|MB102|2|It plugs into a [[breadboard]] and gives power to its long lines. You choose 3.3 V or 5 V.|Two small caps on the pins set the voltage, one for each side. Check both before you plug it in.`);
lot('Power', 'A8', to220, `
Regulator, 5 V|L7805|4|It takes a higher [[voltage]] and always gives 5 V.|It can get hot. Its three legs are different, so ask your agent to look them up before you connect it.
Regulator, 9 V|L7809|2|It takes a higher [[voltage]] and always gives 9 V.|It can get hot. Its three legs are different, so ask your agent to look them up before you connect it.
Regulator, 12 V|L7812|2|It takes a higher [[voltage]] and always gives 12 V.|It can get hot. Its three legs are different, so ask your agent to look them up before you connect it.
Regulator, 3.3 V|LD1117V33|5|It takes a higher [[voltage]] and always gives 3.3 V.|Its legs are in a different order from the 5 V one. Ask your agent to look them up before you connect it.
Regulator, adjustable|LM317|3|It takes a higher [[voltage]] and gives a lower one. Two resistors set how many volts come out.|It can get hot. Its three legs are different, so ask your agent to look them up before you connect it.`);
const HOLD = n => [58, 16 * n, () => R(0, 0, 58, 16 * n, '#2b2e31', 1.8, 'class="ol"') + seq(n, i => R(4, 1.6 + i * 16, 48, 12.8, '#ece9df', .8, 'class="ol"') + R(38, 1.6 + i * 16, 14, 12.8, '#d97a2b', .8))];
lot('Power', 'C4', n => /× AA|1 × AA/.test(n) ? HOLD(+n.match(/(\d) ×/)[1]) : /18650/.test(n) ? HOLD(/two/.test(n) ? 2 : 1) : /Li-Po/.test(n) ? cell(34, 50, '#b9bdc1', n.match(/\d+ mAh/)[0]) : /coin/i.test(n) ? round0(20, '#c9cdd1', T(10, 11, 3, 'CR2032', '#555b60')) : /clip/.test(n) ? [26, 14, () => R(0, 0, 26, 14, '#2b2e31', 2, 'class="ol"') + C(7, 7, 4, '#c9cdd1') + C(19, 7, 4, '#c9cdd1')] : [44, 60, () => R(0, 0, 44, 60, '#2b2e31', 4, 'class="ol"') + R(12, 60, 3, 0, '#c9cdd1')], `
Battery holder, 1 × AA||2|It holds one AA battery, about 1.5 V.|If the two bare wire ends touch, the batteries can get very hot.
Battery holder, 3 × AA||3|It holds three AA batteries. Together, new ones give about 4.5 V.|If the two bare wire ends touch, the batteries can get very hot.
Battery holder, 4 × AA||2|It holds four AA batteries. Together, new ones give about 6 V.|If the two bare wire ends touch, the batteries can get very hot.
Battery clip, 9 V||4|It clips onto a 9 V battery and gives you two wires.|If the two bare wire ends touch, the batteries can get very hot.
Holder, one 18650||2|It holds one 18650, a round battery that you can charge. It looks like a large AA battery.|Use only batteries with the word “protected” on them. A [[short circuit]] can start a fire.
Holder, two 18650||1|It holds two 18650s, round batteries that you can charge. They look like large AA batteries.|Use only batteries with the word “protected” on them. A [[short circuit]] can start a fire.
Holder for a coin battery||3|It holds one CR2032 battery.|Never charge a CR2032. Keep coin batteries away from children.
Coin battery, CR2032||8|A small 3 V battery.|Never charge it. Keep it away from children.
Li-Po battery, 500 mAh||1|A flat battery that you can charge.|Do not bend, cut or pierce it. Stop using it if it swells.
Li-Po battery, 1000 mAh||2|A flat battery that you can charge.|Do not bend, cut or pierce it. Stop using it if it swells.
Li-Po battery, 2000 mAh||1|A flat battery that you can charge.|Do not bend, cut or pierce it. Stop using it if it swells.
Wall supply, 5 V 2 A||3|It gives 5 V from a wall socket.|Do not open it.
Wall supply, 12 V 1 A||1|It gives 12 V from a wall socket.|12 V breaks most small computer boards. Read the label before you plug it in.`);
ART.link = [22, 12, () => ['#1d2022', '#d8322b', '#f0b81c'].map((c, i) => { const w = 7 + i * 6, y = 1.6 + i * 4; return L(`M1 ${y + 1.6}V${y}H${w}V${y + 1.6}`, '#c9cdd1', .7) + L(`M1.4 ${y}H${w - .4}`, c == '#1d2022' ? '#000' : c, 1.5); }).join('')];
part('link', 'Wire link, short', 'Wire', 'C3', 48, {}, 'A short, stiff wire that connects two holes on a [[breadboard]]. It lies flat, so the board stays tidy.', 'Push both ends in fully. The bare ends must not touch other metal.', { type: 'Wires and plugs' });
ART.ff = [40, 16, () => jumper(['#2a6fd0', '#f0b81c', '#2f9a4c', '#e9ebea', '#7d43a8'], 1)]; part('ff', 'Jumper wire, socket to socket', 'Wire', 'C3', 24, {}, 'A wire with a socket at both ends. It connects two parts that have pins.', 'Push the socket all the way onto the pin. A loose one stops working when you touch it.', { type: 'Wires and plugs' });
lot('Wires and plugs', 'C3', n => wireArt({ red: '#d8322b', black: '#1d2022', yellow: '#f0b81c', blue: '#2a6fd0', green: '#2f9a4c', white: '#e4e4df' }[n.match(/red|black|yellow|blue|green|white/)?.[0]] || '#1d2022'), ['red', 'black', 'yellow', 'blue', 'green', 'white'].map((c, i) => `Wire on a roll, ${c}, 5 m||1|Soft wire on a roll. You cut off as much as you need.|Take the plastic off both ends before you use it. Only bare metal makes contact.`).join('\n'));
lot('Wires and plugs', 'C5', n => /Screw/.test(n) ? screwT(+n.match(/\d/)[0]) : /strip/.test(n) ? [51, 9, () => R(0, 1, 51, 7, '#2b2e31', .3, 'class="ol"') + seq(20, i => R(.8 + i * 2.54, 3, 1.1, 2.6, '#8a8f94'))] : /Plug|Shell/.test(n) ? plug(+n.match(/\d/)[0], /2.5/.test(n) ? 2.5 : 2, /Shell/.test(n) ? '#2b2e31' : undefined) : /Clip leads/.test(n) ? wireArt('#d8322b') : /Lever/.test(n) ? [18, 14, () => R(0, 0, 18, 14, '#c9cdd1', 1, 'class="ol"') + seq(3, i => R(1 + i * 5.6, 2, 4.6, 9, '#f07f1b', .5, 'class="ol"'))] : [14, 9, () => R(0, 0, 14, 9, '#2b2e31', .6, 'class="ol"') + C(3, 4.5, 2.4, '#8a8f94')], `
Socket strip, 20 holes||5|A row of holes that a part with pins plugs into.|Cut it through a hole. You lose that hole.
Pin strip, bent, 20 pins||3|A row of pins with a bend. It holds a board at a right angle.|Wear eye protection when you snap it.
Screw terminal, 2 wires||12|It holds two bare wires with screws.|Pull each wire gently to check it.
Screw terminal, 3 wires||6|It holds three bare wires with screws.|Pull each wire gently to check it.
Plug set, 2 wires, 2.0 mm||8|A small plug that fits one way only.|The red wire is not always plus. Check it with a meter before you connect it.
Plug set, 3 wires, 2.0 mm||4|A small plug that fits one way only.|Check each wire before you add power.
Plug set, 4 wires, 2.0 mm||4|A small plug that fits one way only.|Check each wire before you add power.
Plug set, 2 wires, 2.5 mm||6|A plug that fits one way only.|The red wire is not always plus. Check it with a meter before you connect it.
Plug set, 3 wires, 2.5 mm||5|A plug that fits one way only.|Check each wire before you add power.
Plug set, 4 wires, 2.5 mm||5|A plug that fits one way only.|Check each wire before you add power.
Shells for jumper wires, 1 hole||40|A small black cover for the end of a wire, so that bare metal does not touch other metal.|Push the metal end in until it clicks.
Lever connector, 3 wires||9|It joins three wires without tools.|Close the levers fully. Pull each wire to check it.
Clip leads, set of 10||1|Wires with clips for quick tests.|The clips can touch each other. Keep them apart.
Round power socket||5|It accepts the round plug of a wall supply.|Usually the inner contact is plus, but not always. Check it with a meter first.`);
lot('Wires and plugs', 'C8', n => cableArt(/C/.test(n) ? '#e4e4df' : '#2b2e31'), `
USB cable, USB-C||4|It carries power and programs from a computer to a board.|Some cables carry power only.
USB cable, mini||1|It fits older boards.|Some cables carry power only.
USB cable, square plug||2|It fits an Arduino Uno.|Some cables carry power only.`);
lot('Breadboards', 'C2', n => /Breadboard/.test(n) ? [/mini/.test(n) ? 47 : 165, /mini/.test(n) ? 35 : 54, () => { const w = /mini/.test(n) ? 47 : 165; return R(0, 0, w, /mini/.test(n) ? 35 : 54, '#f3f1ea', 1.4, 'class="ol"') + seq(10, r => seq(Math.floor((w - 6) / 2.54), c => R(3.4 + c * 2.54, (/mini/.test(n) ? 3 : 11) + r * 2.54 + (r > 4 ? 5 : 0), .9, .9, '#45484a'))); }] : [70, /7 ×|Stripe/.test(n) ? 50 : 40, () => pcb(70, /7 ×|Stripe/.test(n) ? 50 : 40, /Stripe/.test(n) ? '#c98d4e' : '#2f8f55', .8) + seq(12, r => seq(25, c => C(4 + c * 2.54, 4 + r * 2.54, .6, '#d9ae4a')))], `
Breadboard, full size||1|A long [[breadboard]] for larger projects. You push parts and wires into its holes.|On some of these boards, the long lines stop in the middle. A part in the second half then gets no power.
Breadboard, mini||4|A small [[breadboard]] for a few parts. It has no long lines for power.|Unplug the power before you move a part or a wire.
Solder board, 7 × 5 cm||3|A board for parts that you want to solder in place.|The holes are not connected to each other.
Solder board, 7 × 4 cm||5|A board for parts that you want to solder in place.|The holes are not connected to each other.
Stripe board||2|A board for a project that you want to keep. You solder the parts in place.|All holes in one line are connected. Two parts in the same line are therefore connected too.`);
lot('Screws and stand-offs', 'C7', n => /Screw/.test(n) ? screwArt(+n.match(/× (\d+)/)[1]) : /Stand/.test(n) ? post3(+n.match(/, (\d+)\s/)[1]) : [8, 8, () => /Zip/.test(n) ? R(0, 3, 8, 2, '#2b2e31', .4) : `<path d="M4 .4L7.2 2.2V5.8L4 7.6L.8 5.8V2.2Z" fill="#c9cdd1" class="ol"/>` + C(4, 4, 1.6, 'var(--floor)')], `
Screw, M2 × 6 mm|m2-6|30|It fits the holes of many small sensor boards.|Do not overtighten it.
Screw, M2 × 10 mm|m2-10|18|It fits the holes of many small sensor boards.|Do not overtighten it.
Screw, M2.5 × 6 mm|m2.5-6|22|It fits the holes of a Raspberry Pi.|Do not overtighten it.
Screw, M2.5 × 10 mm|m2.5-10|16|It fits the holes of a Raspberry Pi.|Do not overtighten it.
Screw, M3 × 8 mm|m3-8|45|A common screw for boxes and boards.|Do not overtighten it.
Screw, M3 × 12 mm|m3-12|32|A common screw for boxes and boards.|Do not overtighten it.
Screw, M3 × 20 mm|m3-20|14|A common screw for boxes and boards.|Do not overtighten it.
Nut, M2||40|It holds an M2 screw.|A loose nut can touch two metal parts and cause a [[short circuit]].
Nut, M2.5||30|It holds an M2.5 screw.|A loose nut can touch two metal parts and cause a [[short circuit]].
Nut, M3||60|It holds an M3 screw.|A loose nut can touch two metal parts and cause a [[short circuit]].
Stand-off, M2.5, 10 mm||16|A small post that holds a board above the table, so that the pins under it touch nothing.|Electricity goes through metal ones. Keep them away from pins.
Stand-off, M3, 10 mm||20|A small post that holds a board above the table, so that the pins under it touch nothing.|Electricity goes through metal ones. Keep them away from pins.
Stand-off, M3, 20 mm||12|A small post that holds a board above the table, so that the pins under it touch nothing.|Electricity goes through metal ones. Keep them away from pins.
Zip ties, small||80|They hold wires together.|Cut the end flat. A sharp end can scratch you.`);
Object.values(P).filter(p => p.type == 'Screws and stand-offs').forEach(p => p.model = undefined);
{ const F = { pF: 1, nF: 1e3, 'µF': 1e6, 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, 'µH': 1 }; Object.values(P).forEach(p => { const m = /([\d.]+)\s(pF|nF|µF|kΩ|MΩ|Ω|µH)/.exec(p.name); p.ord = m ? m[1] * F[m[2]] : 0; }); }
// ---- Projects. Each line: name | state | goal | parts (id or id*count)
P.mm.use = { ...P.mm.use }; delete P.mm.use.parking; P.link.use.parking = 4; PROJECTS.parking.needs = PROJECTS.parking.needs.map(n => n[0] == 'mm' ? ['link', 4] : n); PROJECTS.parking.fixNeeds = PROJECTS.parking.fixNeeds.map(n => n[0] == 'mm' ? ['link', 6] : n);
`Plant water helper|Building|A pump gives water when the soil is dry.|d1-mini sen0193 water-pump-5-v irf520-m diode mb102
Room weather screen|Building|A screen shows the temperature and how damp the air is.|esp32-c3 bme280 sh1106 mini1
Desk lamp with a knob|Plan|You turn a knob to make the light brighter.|nano ws2812-12 pot ely-1000 r470
Mailbox alert|Plan|Your phone tells you when someone opens the mailbox.|xiao magnet-door-switch tp4056 li-po-battery-500-mah r10000
Laundry finished alert|Plan|A message tells you when the machine stops shaking.|d1-mini sw-420 usb
Window open reminder|Idea|A light reminds you to close the window.|magnet-door-switch blue-led-5-mm r330
Bird box camera|Idea|A camera shows the birds in the garden.|esp32-cam wall-supply-5-v-2-a
Stair lights|Idea|Lights turn on when someone walks up the stairs.|ws2812b am312*2 nano
Cat food timer|Idea|A motor opens the food box at a set time.|mg90s ds3231 nano
Tea timer|Idea|Three lights show how long the tea has been in the cup.|attiny85 ledr ledy ledg r330*3 push-button-6-mm
Music box|Idea|A box plays a song when you open it.|dfplayer speaker-small-8 ldr
Garage door light|Idea|A light turns on when the door opens.|srd-05-1 rcwl-0516
Reading light|Built|A small light for a book.|white-led-5-mm*2 r100 battery-holder-3-aa toggle-switch-small
Kitchen timer|Built|A beep tells you when the time is over.|seg buzz push-button-6-mm*2 pro-mini
Fridge temperature log|Built|It saves the fridge temperature every ten minutes.|ds18b20-w sd-micro nano r4700
Aquarium light|Built|The light follows the time of day.|ds1302 large-transistor-irlz44n uno-r3
Baby room thermometer|Built|The colour of a light shows if the room is too warm.|dht three-colour-led-5-mm r220*3 nano
Key finder|Built|A box beeps when you press a button.|fs1000a xy-mk-5v
Moon lamp|Built|A round lamp with a touch button.|ttp223 white-led-3-mm*4 r220
Name sign with lights|Built|Your name in lights.|ws2812-8*2 digispark
Desk fan switch|Built|A knob sets the speed of a small fan.|fan-5-v ec11 large-transistor-irf520
Quiz buttons|Built|The first person to press gets a light.|arcade-button-red arcade-button-green ledr r330
Noise meter|Built|A bar of lights shows how loud the room is.|max9814 led-bar-10 r330*10
Small robot car|Built|A car that stops in front of a wall.|tt-motor*2 l298n mpu6050
Star projector|Taken apart|Small lights drew stars on the ceiling.|white-led-3-mm r220 n20
Morse key|Taken apart|A button and a tone for practice.|push-button-6-mm buzzer-for-tones
Egg timer|Taken apart|It counted down from six minutes.|seg push-button-6-mm
Light-following toy|Taken apart|It turned towards the light.|ldr servo
Rain warning|Taken apart|It beeped when it started to rain.|yl-83 buzz
Step counter|Taken apart|It counted steps.|adxl345 oled
Door code lock|Taken apart|A code opened a small box.|keypad-16-keys servo
Coin sorter|Taken apart|It sorted coins by size.|tcrt5000 servo
Colour guessing game|Taken apart|It asked you to match a colour.|tcs34725 ws2812-8
Paper clock|Taken apart|A paper-like screen showed the time.|epd-213 ds3231
Reaction game|Taken apart|It measured how fast you pressed a button.|ledg push-button-6-mm r330
Cold drink checker|Taken apart|It showed when a drink was cold.|ds18b20 ledr r4700
Wi-Fi strength meter|Taken apart|It showed how strong the Wi-Fi was.|nodemcu oled`.split('\n').forEach((l, i) => {
  const [name, state, goal, ids] = l.split('|'), id = slug(name), needs = ids.split(' ').map(t => { const [k, n] = t.split('*'), m = k == 'mini1' ? 'breadboard-mini' : k; if (!P[m]) throw Error(`${name}: no part ${m}`); return [m, +n || 1]; });
  PROJECTS[id] = { id, name, state, goal, needs, saved: { Building: 'You are building this now.', Plan: 'Your agent saved this plan. Its wiring is not drawn yet.', Idea: 'An idea only. Nobody has checked it.', Built: 'You finished this build.', 'Taken apart': 'You took this apart. Its parts are back in their drawers.' }[state] };
  if (state != 'Taken apart') needs.forEach(([k, n]) => { P[k].use[id] = n; if (used(P[k]) > P[k].own) P[k].own = used(P[k]); });
});
// ---- Search. The best match comes first: whole words in the name, then the model, then the rest.
const tidy = t => t.toLowerCase().replace(/\u00a0/g, ' ').replace(/µ/g, 'u').replace(/ω/g, 'ohm').replace(/(\d)k(\d)/g, '$1.$2k').replace(/(\d) (?=(p|n|u|k|m)?(f|v|a|ohm|h|w|k|m|cm|mm)\b)/g, '$1');
const cut = t => tidy(t).split(/[^a-z0-9.]+/).filter(Boolean);
const BOOK = [...Object.values(P).map(p => ({ kind: 'part', id: p.id, name: cut(p.name), more: [...cut(p.model || ''), tidy(p.model || '')], type: cut(p.type), say: cut(plain(p.what)) })), ...Object.values(PROJECTS).map(p => ({ kind: 'project', id: p.id, name: cut(p.name), more: [], type: ['project', 'projects', ...cut(p.state)], say: cut(p.goal) }))];
function search(q) {
  const w = cut(q).map(t => t.length > 3 ? t.replace(/s$/, '') : t); if (!w.length) return [];
  const best = (l, t, a, b, c) => l.reduce((m, x) => Math.max(m, x == t || x == t + 's' ? a : x.startsWith(t) ? b : t.length > 2 && x.includes(t) ? c : 0), 0);
  return BOOK.map(e => { let n = 0; for (const t of w) { const s = Math.max(best(e.name, t, 100, 60, 25), best(e.more, t, 90, 50, 25), best(e.type, t, 18, 14, 0), best(e.say, t, 10, 7, 3)); if (!s) return null; n += s; } return [n - e.name.length + (e.kind == 'project' ? 2 : 0) + (cut(q)[0] == e.name[0] ? 4 : 0), e]; }).filter(Boolean).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
for (const p of Object.values(P)) if (/ LED, 5 mm$/.test(p.name) && !/^(Three|Infra)/.test(p.name)) p.src ||= ['led'];
