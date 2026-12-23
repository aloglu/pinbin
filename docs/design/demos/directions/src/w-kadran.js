// Kadran V2 in two variants. Parts, holes, wires and steps come from the owner’s guide. The page around them is Pinbin’s own.
// A hole is [column 1 to 18, row 1 to 24], seen from the side with the parts. The middle of the board is 0, 0.
const KX = c => (c - 9.5) * PITCH, KZ = r => (r - 12.5) * PITCH;
const KH = { D0: [18, 18], D1: [17, 18], D2: [16, 18], D3: [15, 18], D4: [14, 18], D5: [13, 18], D6: [12, 18], '5V': [18, 24], GND: [17, 24], '3V3': [16, 24], D10: [15, 24], D9: [14, 24], D8: [13, 24], D7: [12, 24], RST: [6, 16], CS: [7, 16], DC: [8, 16], SDA: [9, 16], SCL: [10, 16], sGND: [11, 16], VCC: [12, 16], r1a: [4, 14], r1b: [8, 14], r2a: [9, 14], r2b: [13, 14], xP: [10, 20], xM: [10, 21], sw1: [1, 17], sw2: [1, 18], sw3: [1, 19], cAdcA: [9, 15], cAdcB: [11, 15], cElP: [15, 14], cElN: [16, 14], cDecP: [15, 16], cDecN: [16, 16], jstP: [2, 14], jstN: [2, 15], eVIN: [18, 5], eGND: [18, 6], eSCL: [18, 7], eSDA: [18, 8], cEnvP: [17, 5], cEnvN: [17, 6], encA: [5, 24], encG: [6, 24], encB: [7, 24], encSW: [5, 18], encSG: [7, 18] };
const XPINS = [['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'], ['5V', 'GND', '3V3', 'D10', 'D9', 'D8', 'D7']], SPINS = ['RST', 'CS', 'DC', 'SDA', 'SCL', 'sGND', 'VCC'];
// ---- Parts
const KAD3D = ['From your guide', 'The size and the place come from your Kadran guide. Pinbin has not measured your copy.'];
const kpart = (id, name, type, n, what, care, more = {}) => part(id, name, type, n, what, care, { src: ['kad'], m3d: KAD3D, m3: ['own'], ...more });
kpart('xiao', 'XIAO ESP32-S3', 'Boards', 1, 'The small computer of Kadran. It runs the program, connects to Wi-Fi and charges the battery.', 'Its pins work with 3.3 V. More than that can break it. The two battery pads on its back sit close together, so no solder may join them.', { model: 'Seeed Studio', src: ['xiao', 'kad'], facts: [['Power out', '3.3 V', 'Its 3V3 pin feeds the screen and the sensor. All of them together can take 700 mA.'], ['Board', '21 × 17.8 mm']], check: ['The makers give two charging values', 'The maker’s page names 100 mA and 50 mA. It is not clear which one is for your board. Both are low for a 500 mAh battery, but look at your board’s version before you charge.', 'Check first', 'xiao'] });
P.xiao.check[2] = 'Not checked yet';
kpart('round', 'Round screen, 1.28 inch', 'Screens', 1, 'The face of Kadran. It shows 240 by 240 dots in colour.', 'It gets its power from the 3.3 V pin of the XIAO. Nobody has measured yet how much electricity it needs.', { model: 'GC9A01', un: 1 });
kpart('kcap', 'Black cap for the knob', 'Buttons and knobs', 1, 'It goes onto the shaft of the knob, so that you can hold it well. An orange line shows how far you turned it.', 'Put it on after all soldering is finished. Close its small side screw gently.', { model: 'HT1250, 16.5 mm' });
kpart('aht', 'Air sensor', 'Sensors', 1, 'It measures the temperature, how damp the air is, and the air pressure.', 'Read the small letters on your board first. Some makers put the four pins in another order. The wrong order can break it.', { model: 'AHT20 and BMP280', ord: 1, un: 1 });
kpart('r220000', 'Resistor, 220 kΩ', 'Small parts', 2, 'It lets almost no electricity through. Two of them bring the battery voltage down to half, so that the XIAO can measure it.', 'With five bands: red, red, black, orange, brown. It is not on your list by name. Look in your resistor kit, and measure one with your meter.', { m3: ['res', [2, 2, 0, 3, 1]], m3d: SHAPE3, count: 'Maybe in your kit' });
kpart('c104', 'Small capacitor, 100 nF', 'Small parts', 3, 'It holds a little electricity, like a very small water tank. When a part next to it needs more for a moment, it helps out.', 'It works either way around. The number 104 is printed on it.', { ord: 20 });
kpart('c47', 'Capacitor, 47 µF', 'Small parts', 1, 'A bigger tank for electricity. The XIAO needs a lot for a moment when it uses Wi-Fi, and this part helps out.', 'It works one way around only. The pale stripe marks minus. The wrong way around, it can burst.', { model: '25 V', ord: 20 });
kpart('lipo', 'Battery, 500 mAh', 'Power', 1, 'A flat battery that you can charge. It gives about 3.7 V.', 'Never bend it, press on it or make a hole in it. It can catch fire. If it swells or smells, stop using it. Read the number on it: this plan is for PX612537, not for the longer PX502251.', { model: 'PX612537', own: 2 }); P.lipo.own = 2;
// The side that shows the most opens first in a flat drawing. These backs are not drawn in detail, because there is no photo of them yet.
P.aht.face = 'right'; P.c104.face = P.c47.face = 'front'; P.uno.undrawn = P.xiao.undrawn = P.round.undrawn = 'bottom'; P.aht.undrawn = 'left';
kpart('slide', 'Slide switch', 'Buttons and knobs', 1, 'It connects the battery or cuts it off. The lever points out of the left side of the board.', 'With USB in, Kadran runs even when the switch is OFF. The battery charges only when the switch is ON.', { model: 'SK-12D07', ord: 4 });
kpart('jst', 'Battery socket and plug', 'Wires and sockets', 2, 'A small white socket with a plug that fits one way only. One is for the battery and one is for the XIAO, so you can take both off without solder.', 'Sellers do not agree on which side is plus. Measure the plug with your meter before you use it.', { model: 'JST-PH, 2 pins', ord: 20 });
kpart('sock7', 'Socket row, 7 holes', 'Wires and sockets', 3, 'A row of holes on legs. You solder the row, and the board above it stays removable.', 'Your list has long rows. Cut them to seven holes. You lose one hole at each cut.', { count: 'Cut from a row' });
kpart('pb', 'Board for solder, 5 × 7 cm', 'Boards to build on', 1, 'A board with 18 by 24 holes. Nothing in it is connected. You solder the parts in, and you add every wire yourself.', 'Its holes have no names. The steps count from a corner or from a part that is already there.', { ord: 2, src: ['kad'] });
kpart('thin', 'Thin wire with cover', 'Wires and sockets', 1, 'You cut it to length and solder it to the back of the board.', 'Remove only 1 or 2 mm of the cover at each end. A long bare end can touch the next pin. You ordered only yellow and orange. At each wire, tap the colour that you use, and the plan changes with you.', { count: 'Ordered', m3d: SHAPE3 });
kpart('spacer', 'Hard support block', 'Screws and covers', 1, 'It holds up the far edge of the screen, so that nobody can press the screen into the battery.', 'It must be 10.8 mm high. Check that the screen sits on the block and not on the battery.', { count: 'Not on your list' });
kpart('tape', 'Yellow heat tape', 'Screws and covers', 1, 'It covers the metal under the battery. It does not carry electricity, and heat does not hurt it.', 'Cut all legs short before you put it on. A sharp leg goes through the tape.', { model: 'Kapton, 20 mm' });
kpart('post', 'Back cover on four posts', 'Screws and covers', 1, 'A dark plate that covers the solder on the back. Four metal posts of 8 mm hold it.', 'Without it, a coin or a wire on your desk can connect two points on the back.', { ord: 12, model: 'M2 posts, 8 mm' });
SRC.xiao = ['XIAO ESP32-S3 page', 'https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/', 'The maker’s page']; SRC.gc = ['Screen program parts by Adafruit', 'https://github.com/adafruit/Adafruit_GC9A01A', 'The makers of the program part that talks to the screen'];
// ---- Wires. All black ones first, then the signals, then the red ones. In this order, no wire covers a point that you still need.
const KNAME = { GND: 'GND of the XIAO', '3V3': '3V3 of the XIAO', '5V': '5V of the XIAO', sGND: 'GND of the screen', VCC: 'VCC of the screen', RST: 'RST of the screen', CS: 'CS of the screen', DC: 'DC of the screen', SDA: 'SDA of the screen', SCL: 'SCL of the screen' };
const KSHORT = { sGND: 'GND', r1a: 'Resistor', r1b: 'Resistor', r2a: 'Resistor', r2b: 'Resistor', xP: 'XIAO +', xM: 'XIAO −', sw1: 'OFF', sw2: 'Middle', sw3: 'ON', cAdcA: '100 nF', cAdcB: '100 nF', cElP: '47 µF +', cElN: '47 µF −', cDecP: '100 nF', cDecN: '100 nF', jstP: 'Battery +', jstN: 'Battery −', eVIN: 'VIN', eGND: 'GND', eSCL: 'SCL', eSDA: 'SDA', cEnvP: '100 nF', cEnvN: '100 nF', encA: 'CLK', encG: 'Knob GND', encB: 'DT', encSW: 'Knob SW', encSG: 'Knob GND' };
const kv = () => typeof ST == 'object' && ST.v?.kadran || 'v2', V2 = 'v2', D0 = 'd0', back = 1;
const kwire = (id, a, b, c, t, why, o = {}) => ({ id, a, b, c, t, why, under: true, ...o });
const kwires = v => asBuilt('kadran', kplan(v)), kplan = (v = kv()) => [
  kwire('g1', 'sGND', 'cAdcB', BLACK, 'Screen ground to capacitor', 'All ground wires together make one [[ground]]. This is the first piece.'),
  kwire('g2', 'cAdcB', 'r2b', BLACK, 'Capacitor to resistor', 'It continues the ground line.'),
  kwire('g3', 'r2b', 'cDecN', BLACK, 'Resistor to screen capacitor', 'It continues the ground line.'),
  kwire('g4', 'cDecN', 'cElN', BLACK, 'Ground of the two capacitors', 'It takes ground to the minus leg of the big capacitor.'),
  kwire('g5', 'cEnvN', 'eGND', BLACK, 'Sensor ground', 'It is the way back for the electricity that the sensor uses.'),
  kwire('g6', 'cElN', 'cEnvN', BLACK, 'Ground up to the sensor', 'It takes the ground line up to the sensor.'),
  kwire('g7', 'encG', 'encSG', BLACK, 'Knob ground', 'The knob has two ground legs, one for the knob and one for its button. This wire joins them.'),
  kwire('g8', 'jstN', 'xM', BLACK, 'Battery minus', 'It is the way back to the battery. It joins the other ground wires inside the XIAO.'),
  kwire('g9', 'GND', 'encG', BLACK, 'XIAO ground to knob', 'The knob gets its ground from the XIAO.', { bend: 5 }),
  kwire('g10', 'GND', 'sGND', BLACK, 'XIAO ground to screen', 'It joins the ground line to the XIAO. Lead it around the other pins, as in the picture.', { via: [-1.5, 11] }),
  kwire('s1', 'D10', 'SDA', YEL, 'Screen, SDA', 'It carries the picture to the screen.'),
  kwire('s2', 'D8', 'SCL', ORANGE, 'Screen, SCL', 'It keeps the messages in step, like a drum.'),
  kwire('s3', 'r1b', 'r2a', '#c3c7ca', 'Join the two resistors', 'Use a piece that you cut off a resistor leg. The holes are next to each other.', { bare: 1 }),
  kwire('s4', 'r2a', 'cAdcA', GREY, 'Resistors to capacitor', 'The small capacitor keeps the battery measurement calm.'),
  kwire('s5', 'D5', 'cAdcA', GREY, 'Battery measurement', 'Pin D5 measures half of the battery voltage here.'),
  kwire('s6', 'D2', 'encA', BROWN, 'Knob, CLK', 'It tells the XIAO that the knob turns.', { bend: -1 }),
  kwire('s7', 'D1', 'DC', GREEN, 'Screen, DC', 'It tells the screen if the next message is a picture or a command.', { bend: .5 }),
  kwire('s8', 'D6', 'eSCL', GREEN, 'Sensor, SCL', 'It keeps the messages of the sensor in step.', { bend: -1 }),
  kwire('s9', 'D4', 'encSW', PURPLE, 'Knob button', 'It tells the XIAO that you pressed the knob.'),
  kwire('s10', 'D3', 'CS', BLUE, 'Screen, CS', 'It tells the screen that a message is for it.'),
  ...(v == V2 ? [kwire('s11', 'D0', 'RST', WHITE, 'Screen restart', 'The program can restart the screen through this wire.')] : []),
  kwire('s12', 'D7', 'eSDA', BLUE, 'Sensor, SDA', 'It brings the measurements to the XIAO.', { bend: 1.5 }),
  kwire('s13', 'D9', 'encB', ORANGE, 'Knob, DT', 'With CLK, it shows the direction in which you turn the knob.'),
  kwire('p1', '3V3', 'VCC', RED, 'Screen power', 'It brings 3.3 V to the screen. Count carefully: GND is the hole next to 3V3. The wrong one can break the screen.', { bend: .5 }),
  kwire('p2', 'cEnvP', 'eVIN', RED, 'Sensor power', 'It brings 3.3 V from the small capacitor to the sensor.'),
  kwire('p3', 'cDecP', 'cElP', RED, 'Plus of the two capacitors', 'It takes 3.3 V to the plus leg of the big capacitor.'),
  v == V2 ? kwire('p4', 'VCC', 'cDecP', RED, 'Screen power to capacitor', 'The small capacitor gets its 3.3 V from the screen pin.') : kwire('p4d', '3V3', 'cDecP', RED, 'XIAO power to capacitor', 'The small capacitor gets its 3.3 V straight from the XIAO. The screen pin has no space for a third wire.'),
  kwire('p5', 'jstP', 'sw2', RED, 'Battery plus to the switch', 'The electricity of the battery goes through the switch first.'),
  kwire('p6', 'sw3', 'r1a', RED, 'Switch to resistor', 'With the switch ON, the XIAO can measure the battery.'),
  kwire('p7', 'sw3', 'xP', RED, 'Switch to the XIAO', 'With the switch ON, the battery feeds the XIAO.'),
  kwire('p8', 'cElP', 'cEnvP', RED, 'Power up to the sensor', 'It takes 3.3 V up to the sensor.'),
  ...(v == D0 ? [kwire('p9d', 'VCC', 'RST', RED, 'Hold the screen’s restart pin', 'This pin must have 3.3 V while the screen works. In V2, pin D0 does this. Here a wire does it, so D0 is free.')] : []),
];
// ---- Finding a hole without letters: count from a corner, or from a part that is already on the board
const KSOCK = [['sockU', 'the upper XIAO socket', 12, 18], ['sockL', 'the lower XIAO socket', 12, 24], ['sockS', 'the screen socket', 6, 16]];
const KLEG = { r1a: ['res', 'the outer leg of the left resistor'], r1b: ['res', 'the inner leg of the left resistor'], r2a: ['res', 'the inner leg of the right resistor'], r2b: ['res', 'the outer leg of the right resistor'], cAdcA: ['capAdc', 'the first leg of the capacitor under the resistors'], cAdcB: ['capAdc', 'the second leg of the capacitor under the resistors'], cEnvP: ['capEnv', 'the upper leg of the capacitor next to the sensor'], cEnvN: ['capEnv', 'the lower leg of the capacitor next to the sensor'], cDecP: ['capDec', 'the first leg of the capacitor next to the screen socket'], cDecN: ['capDec', 'the second leg of the capacitor next to the screen socket'], cElP: ['c47', 'the plus leg of the big capacitor'], cElN: ['c47', 'the minus leg of the big capacitor'], sw1: ['slide', 'the top leg of the switch'], sw2: ['slide', 'the middle leg of the switch'], sw3: ['slide', 'the bottom leg of the switch'], jstP: ['jstB', 'plus of the battery socket'], jstN: ['jstB', 'minus of the battery socket'], xP: ['jstX', 'plus of the XIAO battery socket'], xM: ['jstX', 'minus of the XIAO battery socket'], eVIN: ['aht', 'VIN of the sensor'], eGND: ['aht', 'GND of the sensor'], eSCL: ['aht', 'SCL of the sensor'], eSDA: ['aht', 'SDA of the sensor'], encA: ['enc', 'CLK of the knob'], encG: ['enc', 'GND of the knob'], encB: ['enc', 'DT of the knob'], encSW: ['enc', 'SW of the knob'], encSG: ['enc', 'the second GND of the knob'] };
const KORD = ['first', 'second', 'third', 'fourth'], many = (n, w) => `${n} ${n == 1 ? 'hole' : 'holes'} ${w}`;
function kref(k, bk, have) { // From which known hole a person counts to this one. have: the parts that are on the board already
  const t = KH[k], vc = c => bk ? 19 - c : c, lr = c => vc(c) < 10 ? 'left' : 'right'; if (KLEG[k] && have.includes(KLEG[k][0])) return { say: KLEG[k][1] };
  for (const [id, n, c0, row] of KSOCK) if (row == t[1] && t[0] >= c0 && t[0] < c0 + 7 && have.includes(id)) { const i = Math.abs(vc(t[0]) - Math.min(vc(c0), vc(c0 + 6))); return { say: i == 3 ? `the middle hole of ${n}` : `the ${KORD[Math.min(i, 6 - i)]} hole from the ${i < 3 ? 'left' : 'right'} in ${n}` }; }
  const L = [[1, 1], [18, 1], [1, 24], [18, 24]].map(h => [h, `the ${h[1] == 1 ? 'top' : 'bottom'} ${lr(h[0])} corner hole`]); for (const l in KLEG) if (have.includes(KLEG[l][0])) L.push([KH[l], KLEG[l][1]]); for (const [id, n, c0, row] of KSOCK) if (have.includes(id)) for (const c of [c0, c0 + 6]) L.push([[c, row], `the ${vc(c) < vc(c0 * 2 + 6 - c) ? 'left' : 'right'} end of ${n}`]);
  const [m, n] = L.map(l => [l, Math.abs(vc(t[0]) - vc(l[0][0])) + Math.abs(t[1] - l[0][1]) + (t[0] != l[0][0] && t[1] != l[0][1] ? 2.5 : 0)]).sort((a, b) => a[1] - b[1])[0]; if (!n) return { say: m[1] };
  const dc = vc(t[0]) - vc(m[0][0]), dr = t[1] - m[0][1]; return { from: m[0], to: t, dc, dr, say: `the hole ${[dr && many(Math.abs(dr), dr < 0 ? 'up' : 'down'), dc && many(Math.abs(dc), dc < 0 ? 'left' : 'right')].filter(Boolean).join(' and ')} from ${m[1]}` };
}
const kspot = (k, bk, have) => kref(k, bk, have).say;
const KALL = ['res', 'capAdc', 'capEnv', 'capDec', 'c47', 'slide', 'jstB', 'jstX', 'sockL', 'sockU', 'sockS', 'aht', 'enc'], kend = k => { const s = kspot(k, 1, KALL); return KNAME[k] || /^D\d/.test(k) ? `${KNAME[k] || k + ' of the XIAO'} (${s})` : s; };
const KFIT = []; // The parts, low ones first: id, title, legs, text. $a and $b stand for the places of the legs.
const fit = (id, t, legs, b, on = [id]) => KFIT.push({ id, t, legs, b, on });
fit('res', 'Two 220 kΩ resistors', ['r1a', 'r1b', 'r2a', 'r2b'], 'They lie in one row. The left leg goes into $a. Its other leg goes 4 holes to the right. The second resistor starts in the next hole. Either way around works.', ['r1', 'r2']);
fit('capAdc', 'First small capacitor', ['cAdcA', 'cAdcB'], 'One leg goes into $a. The other goes 2 holes to the right of it. Either way around works.');
fit('capEnv', 'Second small capacitor', ['cEnvP', 'cEnvN'], 'One leg goes into $a. The other goes into the hole below it. Either way around works.');
fit('capDec', 'Third small capacitor', ['cDecP', 'cDecN'], 'One leg goes into $a. The other goes into the hole to the right of it. Either way around works.');
fit('c47', 'Big capacitor', ['cElP', 'cElN'], 'The plus leg goes into $a. The leg next to the pale stripe is minus. It goes into the hole to the right. Check this twice: the wrong way around, it can burst.');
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
    { id: V2, name: 'V2', title: 'V2: the program restarts the screen', say: 'A wire goes from pin D0 to RST on the screen. The program can then restart the screen by itself if the picture goes wrong. All 11 signal pins of the XIAO are in use.', on: ['s11', 'p4'] },
    { id: D0, name: 'V2, D0 free', title: 'V2 with pin D0 free', say: 'RST on the screen gets 3.3 V all the time, so pin D0 is free for something new, such as a light. Two power wires change place, one signal wire goes away, and one line in the program changes. The parts stay the same.', on: ['p4d', 'p9d'] },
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
      ['Ground wires, on the back', ws('g').map((s, i) => i ? s : { ...s, b: 'Turn the board over like a page. ' + s.b, why: 'First turn the board over like a page. ' + s.why })],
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
        act('Solder the plug to the XIAO', 'Take a plug with two wires and cut them to about 5 cm. On the back of the XIAO, solder red to BAT+ and black to BAT−. No solder may join the two pads.', ['xiao']),
        act('Put the XIAO in', 'Push its white plug into the second socket. Then push the XIAO into its two rows. The USB side points to the right.', ['xiao'], { pts: ['D6', 'D0', 'D7', '5V'], lift: ['xiao'], dip: 7.4, under: false }),
        act('Put the screen in', 'RST is on the left and VCC is on the right.', ['screen'], { pts: ['RST', 'VCC'], lift: ['screen'], dip: 7.4, under: false }),
        act('Put the cap on the knob', 'Push the black cap onto the knob and close its small side screw.', ['cap', 'enc'], { lift: ['cap'], under: false }),
        ...(kv() == D0 ? [act('Change one line of the program', 'The program still uses D0 for the screen. Change lcd(D3,D1,D0) to lcd(D3,D1,-1). The screen then gets its restart as a message. Nobody has tried this on your screen yet.', ['xiao', 'screen'], { src: 'gc' })] : []),
        act('Connect the USB cable', 'The battery is still away, and the switch is OFF. Look at the screen.', ['xiao', 'screen'], { res: [['Heat or a smell', 'stop', OFF], ['The clock starts', 'ok', 'Go on.'], ['It stays dark', 'stop', 'Unplug. Check the wires of the screen.']] }),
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
  checks: () => colourChecks(KADRAN, [
    ['check', 'The battery plug can be the wrong way around', 'Sellers do not agree on which side is plus. The wrong way around breaks the XIAO and can start a fire. Measure the plug before you push it in.', ['jstB', 'bat'], 'kad'],
    ['check', 'The sensor can have another pin order', 'This plan needs VIN, GND, SCL, SDA. Some makers use SCL, GND, SDA, VIN. Read the letters on yours before you solder it.', ['aht', 'p2', 'g5', 's8', 's12'], 'kad'],
    ['check', 'Only one of your two battery types fits', 'This plan is for the short one, PX612537. The longer one, PX502251, does not fit under the screen.', ['bat', 'screen'], 'kad'],
    kv() == D0 ? ['check', 'The program must change first', 'The program still uses pin D0 for the screen. Change one line, as the steps say. Nobody has tried this on your screen.', ['p9d', 'screen'], 'gc'] : ['check', 'The knob shares a pin with the screen program', 'Pin D9 belongs to the screen program at first. Your program must start the screen, and then the knob.', ['s13', 'enc'], 'kad'],
    ['check', 'The program does not know the knob yet', 'Your saved program knows one button. It does not know the turning knob or the air sensor. Both stay silent until the program changes.', ['enc', 'aht'], 'kad'],
    ['check', 'Nobody has checked this plan again', 'The wires come from your own guide. Before you solder, your agent must compare each wire with the makers’ pages.', null, 'kad'],
    ['check', 'Kadran needs a blue knob', 'You press this knob to choose something. Your black one probably has no button. Wait for the blue ones, and test the button of one before you solder it.', ['enc', 's9'], 'desk knob'],
    ['check', 'The knob legs moved one row', 'Your guide puts the two rows of the knob 5 holes apart. A maker’s drawing says 14.5 mm, and that is closer to 6 holes. So this plan uses 6. Hold your knob against the board before you solder it.', ['enc'], 'ec11'],
    ['none', 'No point gets more than two wires', 'More than two wires on one point are hard to solder well.', null],
    ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. Solder on your real board still can, so do the beep tests.', ['p1', 'g10']],
  ]),
  help: () => [
    ['Something gets hot or smells', 'Unplug USB and put the switch to OFF. If the battery is hot or swollen, do not touch it. Move away from it and keep other people away.', ['bat', 'xiao']],
    ['The screen stays dark', 'Unplug USB and switch OFF. Check that RST is on the left and VCC is on the right. Then check the wires 3V3 to VCC and GND to GND.', ['screen', 'p1', 'g10']],
    ['The battery does not charge', 'It charges only when USB is in and the switch is ON.', ['slide', 'p5', 'p7']],
    ['It runs with USB, but not with the battery', 'Switch OFF. Check both white plugs, then measure the battery again.', ['jstB', 'jstX', 'slide']],
  ],
  flat(on, gone, sel) { return kflat(on, gone, sel); }, point(k) { const [c, r] = KH[k] || k; return [typeof ST == 'object' && ST.side ? 6 - KX(c) : KX(c), KZ(r)]; }, // k: a name, or [column, row]
};
// The way of a wire on the back, as points in millimetres. 3D and flat use the same one.
const kpath = w => { const [x0, z0] = [KX(KH[w.a][0]), KZ(KH[w.a][1])], [x1, z1] = [KX(KH[w.b][0]), KZ(KH[w.b][1])], l = Math.hypot(x1 - x0, z1 - z0), b = w.bend || 0, [cx, cz] = w.via || [(x0 + x1) / 2 - (z1 - z0) / l * b * 2, (z0 + z1) / 2 + (x1 - x0) / l * b * 2]; return Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * z0 + 2 * t * (1 - t) * cz + t * t * z1]; }); };
const SCR = [KX(9), KZ(16) + 1.45 - 26], KBAT = [KX(9), -14.5];
const KBOARD = R(-25, -35, 50, 70, '#116247', .5, 'class="ol"') + [[-23.2, -33.2], [23.2, -33.2], [-23.2, 33.2], [23.2, 33.2]].map(p => C(...p, .95, 'var(--floor,#ccc)')).join('') + `<path d="${seq(18, c => seq(24, r => `M${n2(KX(c + 1) - .85)} ${n2(KZ(r + 1))}a.85 .85 0 1 0 1.7 0a.85 .85 0 1 0 -1.7 0`))}" fill="#c9cbcc"/><path d="${seq(18, c => seq(24, r => `M${n2(KX(c + 1) - .4)} ${n2(KZ(r + 1))}a.4 .4 0 1 0 .8 0a.4 .4 0 1 0 -.8 0`))}" fill="#1c2b26"/>`;
function kflat(on, gone, sel) {
  const bk = typeof ST == 'object' && ST.side, lit = on ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', g = (id, s) => `<g class="${cl(id)}" data-k="obj" data-i="${id}">${s}</g>`, at = k => [KX(KH[k][0]), KZ(KH[k][1])];
  const cap = (a, b, c = '#eab628') => { const [x, y] = at(a), [x2, y2] = at(b), v = x == x2; return R((x + x2) / 2 - (v ? .9 : 1.7), (y + y2) / 2 - (v ? 1.7 : .9), v ? 1.8 : 3.4, v ? 3.4 : 1.8, c, .7, 'class="ol"'); }, sock = (a, n = 7) => { const [x, y] = at(a); return R(x - 1.27, y - 1.27, n * PITCH, 2.54, '#17191b', .2, 'class="ol"') + seq(n, i => R(x + i * PITCH - .45, y - .45, .9, .9, '#5b6064')); }, jst = a => { const [x, y] = at(a); return R(x - 2.25, y + 1.27 - 3.1, 4.5, 6.2, '#f2f1ec', .3, 'class="ol"') + [0, 1].map(i => C(x, y + i * PITCH, .4, '#8e949e')).join(''); };
  const wires = kwires().map(w => { const d = 'M' + kpath(w).map(p => p.map(n2).join(' ')).join('L'); return `<g class="wire ${cl(w.id)}" data-w="${w.id}">${w.bare ? '' : L(d, w.c == BLACK ? '#000' : '#0006', 1.4)}${L(d, w.c, w.bare ? .6 : 1.05)}${[w.a, w.b].map(k => C(...at(k), .95, '#d7dadd', 'class="ol"')).join('')}<path d="${d}" class="hit"/></g>`; }).join('');
  const [sx, sy] = SCR, [bx, by] = KBAT, e = at('encG'), xc = KX(15), xz = KZ(21), parts = g('r1', resAtK([2, 2, 0, 3, 1], at('r1a'), at('r1b'))) + g('r2', resAtK([2, 2, 0, 3, 1], at('r2a'), at('r2b'))) + g('capAdc', cap('cAdcA', 'cAdcB')) + g('capEnv', cap('cEnvP', 'cEnvN')) + g('capDec', cap('cDecP', 'cDecN')) + g('c47', C(at('cElP')[0] + 1.27, at('cElP')[1], 2.5, '#232836', 'class="ol"') + R(at('cElP')[0] + 2.7, at('cElP')[1] - 1.4, .7, 2.8, '#d8dce2', .2))
    + g('slide', R(at('sw1')[0] - 2.15, at('sw1')[1] - 1.8, 4.3, 8.6, 'url(#mt)', .3, 'class="ol"') + R(at('sw1')[0] - 5.6, at('sw2')[1] + 0, 3.6, 2.2, '#1c1e20', .2, 'class="ol"')) + g('jstB', jst('jstP')) + g('jstX', jst('xP')) + g('sockU', sock('D6')) + g('sockL', sock('D7')) + g('sockS', sock('RST')) + g('aht', R(at('eVIN')[0] - .8, at('eVIN')[1] - 3.9, 1.6, 15.4, '#55277a', .2, 'class="ol"') + R(at('eVIN')[0] + .8, at('eVIN')[1] - .8, .9, 3.2, '#f0efe9') + R(at('eVIN')[0] + .8, at('eVIN')[1] + 5.4, .9, 2.6, '#c3c7cb'))
    + g('enc', `<g transform="translate(${n2(e[0])} ${n2(e[1] - EC.back)}) rotate(180)">${encTop()}</g>`) + g('cap', `<g transform="translate(${n2(e[0])} ${n2(e[1] - EC.back)})">${kcapTop()}</g>`) + g('xiao', `<g transform="translate(${n2(xc)} ${n2(xz)})">${xiaoTop()}</g>`)
    + g('tape', R(bx - 19.5, by - 13.5, 39, 27, '#d98a1c', .2, 'opacity=".75" class="ol"')) + g('bat', R(bx - 18.5, by - 12.5, 37, 25, '#c9ccce', 1.4, 'class="ol"') + R(bx - 18.5, by - 12.5, 4.6, 25, '#d98a1c', 1) + T(bx + 3, by + 1, 3, 'PX612537', '#2a2c2e')) + g('spacer', R(sx - 9, -33.3, 18, 3.8, '#e6e4dc', .4, 'class="ol"')) + g('screen', `<g transform="translate(${n2(sx)} ${n2(sy)})">${roundTop()}</g>`);
  const post = g('post', [[-23.2, -33.2], [23.2, -33.2], [-23.2, 33.2], [23.2, 33.2]].map(p => C(...p, 1.9, '#c8a248', 'class="ol"')).join(''));
  return bk ? `<g transform="translate(${n2(2 * (KADRAN.box[0]) + KADRAN.box[2] - 0)} 0) scale(-1 1)">${`<g class="${lit ? 'half' : ''}">${KBOARD}</g>`}${wires}${post}</g>` : `<g class="${lit ? 'half' : ''}" data-k="obj" data-i="pb">${KBOARD}</g>${parts}`;
}
const resAtK = (v, [x1, y], [x2]) => L(`M${n2(x1)} ${n2(y)}H${n2(x2)}`, '#a9aeb3', .55) + `<g transform="translate(${n2((x1 + x2) / 2)} ${n2(y)})">${res5(v)}</g>`;
const xiaoTop = () => R(-10.5, -8.9, 21, 17.8, '#141618', 1.4, 'class="ol"') + seq(7, i => [-7.62, 7.62].map(y => R(-8.6 + i * PITCH + .5 - .02, y - .8 + (y > 0 ? .5 : -.5), 1.4, 1.6, '#d9ae4a', .3)).join('')) + R(-7.8, -4.9, 11.2, 9.8, 'url(#mt)', .5, 'class="ol"') + R(4.6, -4.5, 7.4, 9, 'url(#mt)', 1, 'class="ol"') + T(-2.2, .6, 1.4, 'ESP32-S3', '#4d5358');
const kcapTop = () => C(0, 0, 8.25, '#1a1b1e', 'class="ol"') + C(0, 0, 6.8, '#d4d6da') + R(-.5, -6, 1, 5, '#ef8b22');
const roundTop = () => `<path d="M-11.5 15.12V26H11.5V15.12A19 19 0 1 0 -11.5 15.12Z" fill="#0f4a86" class="ol"/>` + C(0, 0, 17.9, '#0a0b0d', 'class="ol"') + C(0, 0, 16.2, '#101725') + T(0, 2.6, 8, '10:09', '#f4f4f0', 'font-weight="600"') + SPINS.map((p, i) => T((i - 3) * PITCH, 22.4, 1.3, p == 'sGND' ? 'GND' : p)).join('') + SPINS.map((p, i) => C((i - 3) * PITCH, 24.55, .8, '#d7dadd')).join('');
Object.assign(ART, {
  xiao: [23, 18, () => `<g transform="translate(10.6 9)">${xiaoTop()}</g>`], round: [38, 45, () => `<g transform="translate(19 19)">${roundTop()}</g>`], kcap: [17, 17, () => `<g transform="translate(8.5 8.5)">${kcapTop()}</g>`],
  aht: [15.4, 13, () => R(0, 0, 15.4, 11.6, '#55277a', .3, 'class="ol"') + R(2.6, 2.6, 3.2, 3.2, '#f0efe9', .2) + R(9.4, 2.8, 2.6, 2.2, '#c3c7cb', .2) + seq(4, i => C(3.9 + i * 2.54, 10, .8, '#d9ae4a')) + T(7.7, 8.2, 1.2, 'VIN GND SCL SDA')], r220000: [20, 2.8, () => L('M.4 1.4H19.6', '#a9aeb3', .55) + `<g transform="translate(10 1.4)">${res5([2, 2, 0, 3, 1])}</g>`],
  c104: [6, 10, () => L('M1.7 5V9.6M4.3 5V9.6', '#a9aeb3', .5) + R(.6, .4, 4.8, 5, '#eab628', 1.4, 'class="ol"') + T(3, 3.6, 1.9, '104', '#241c08')], c47: [7, 14, () => L('M2.3 8V13.6M4.7 8V12', '#a9aeb3', .5) + R(1, .4, 5, 8, '#232836', .6, 'class="ol"') + R(4.5, .4, 1, 8, '#d8dce2')],
  lipo: [38, 26, () => R(.5, .5, 37, 25, '#c9ccce', 1.4, 'class="ol"') + R(.5, .5, 4.6, 25, '#d98a1c', 1) + T(21, 12, 3, 'PX612537', '#2a2c2e') + T(21, 16.4, 2.6, '3.7 V 500 mAh', '#2a2c2e')], slide: [10, 10, () => R(4, .7, 4.3, 8.6, 'url(#mt)', .3, 'class="ol"') + R(.5, 5, 3.6, 2.2, '#1c1e20', .2, 'class="ol"')], jst: [14, 7, () => R(.4, .4, 4.5, 6.2, '#f2f1ec', .3, 'class="ol"') + C(2.6, 2.4, .4, '#8e949e') + C(2.6, 4.6, .4, '#8e949e') + R(7, 1, 3.4, 5, '#f2f1ec', .3, 'class="ol"') + L('M10.4 2.4H13.6', '#d8322b', .9) + L('M10.4 4.6H13.6', '#22262a', .9)],
  sock7: [18, 2.8, () => R(.1, .13, 17.78, 2.54, '#17191b', .2, 'class="ol"') + seq(7, i => R(.95 + i * PITCH, .95, .9, .9, '#5b6064'))], pb: [50, 70, () => `<g transform="translate(25 35)">${KBOARD}</g>`], thin: [30, 12, () => [[1.5, '#22262a'], [4.5, '#d8322b'], [7.5, '#2f9a4c'], [10.5, '#2a6fd0']].map(([y, c]) => L(`M1 ${y}H29`, '#c3c7ca', .45) + L(`M3 ${y}H27`, c, 1.05)).join('')],
  spacer: [20, 5, () => R(.5, .5, 18, 3.8, '#e6e4dc', .4, 'class="ol"')], tape: [30, 22, () => C(11, 11, 10.5, '#d98a1c', 'class="ol"') + C(11, 11, 6, '#e9e4d8', 'class="ol"') + R(11, .5, 18, 4, '#d98a1c', .2, 'class="ol"')], post: [50, 70, () => `<rect x=".5" y=".5" width="49" height="69" rx="2.5" fill="#3a3f46" class="ol"/>` + [[1.8, 1.8], [48.2, 1.8], [1.8, 68.2], [48.2, 68.2]].map(p => C(...p, 1.7, '#c8a248', 'class="ol"')).join('')],
});
PLAN.kadran = KADRAN;
DESK.push({ name: 'the Kadran desk test', of: 'kadran', has: [['xiao', 1], ['round', 1], ['btn', 1], ['bread', 1], ['mf', 7]] }); // The first try of Kadran without solder still has these
