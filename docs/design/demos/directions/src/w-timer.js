// The knob timer. Every wire end is a named contact. All positions are in the breadboard’s millimetres.
// Arduino positions with a photo mark are measured on the owner’s photo: 20.35 pixels are 1 mm. The pin rows are the standard Uno places.
const UNO = { at: [-84, .3], w: 68.58, h: 53.34, x: p => (p - 405) / 20.35, y: p => (p - 208) / 20.25 };
UNO.top = Object.fromEntries('SCL SDA AREF GND 13 12 11 10 9 8'.split(' ').map((n, i) => [n, [18.8 + i * 2.54, 2.54]]).concat('7 6 5 4 3 2 1 0'.split(' ').map((n, i) => [n, [45.72 + i * 2.54, 2.54]])));
UNO.low = Object.fromEntries('NC 5V. RES 3.3V 5V GND2 GND3 VIN'.split(' ').map((n, i) => [n, [27.94 + i * 2.54, 50.8]]).concat('A0 A1 A2 A3 A4 A5'.split(' ').map((n, i) => [n, [50.8 + i * 2.54, 50.8]])));
UNO.pin = { ...UNO.top, ...UNO.low }; UNO.row = r => Object.entries(r).sort((a, b) => a[1][0] - b[1][0]); // Left to right. JavaScript puts number names first.
 UNO.hole = [[15.24, 2.54], [66.04, 17.78], [66.04, 45.72], [13.97, 50.8]];
UNO.edge = [[0, 0], [66.04, 0], [66.04, 11.43], [68.58, 13.97], [68.58, 46.99], [66.04, 49.53], [66.04, 53.34], [0, 53.34]];
UNO.smd = [[648, 412, 60, 28, 'c'], [732, 412, 60, 28, 'c'], [815, 412, 64, 28, 'c'], [535, 668, 60, 28, 'c'], [535, 716, 60, 28, 'c'], [698, 845, 62, 30, 'c'], [820, 843, 62, 30, 'c'], [862, 642, 26, 62, 'c'], [608, 912, 26, 62, 'c'], [756, 912, 26, 62, 'c'], [1556, 565, 28, 62, 'c'], [1556, 742, 28, 62, 'c'], [533, 785, 26, 62, 'r'], [583, 787, 26, 62, 'r'], [1557, 652, 26, 62, 'r'], [1600, 672, 24, 62, 'r'], [440, 716, 62, 26, 'r'], [918, 761, 66, 26, 'c'], ...[471, 512, 600, 640, 728, 858].map(y => [918, y - 13, 66, 26, 'r']), ...[428, 557, 687, 813].map(y => [918, y - 13, 66, 26, 'l'])].map(([x, y, w, h, k]) => [UNO.x(x), UNO.y(y), w / 20.35, h / 20.35, k]);
UNO.silk = [[785, 367, 'SCL'], [851, 367, 'SDA'], [902, 376, 'AREF', 1], [953, 370, 'GND', 1], [1005, 386, '13', 1], [1058, 386, '12', 1], [1112, 376, '~11', 1], [1163, 376, '~10', 1], [1210, 376, '~9', 1], [1262, 370, '8', 1], [1343, 372, '7', 1], [1395, 376, '~6', 1], [1446, 376, '~5', 1], [1500, 372, '4', 1], [1550, 376, '~3', 1], [1602, 368, '2', 1], [1655, 368, '1', 1], [1706, 366, '0', 1], [1656, 430, 'TX→', 1], [1704, 430, 'RX←', 1], [1330, 437, 'DIGITAL PWM(~)', 0, 2.1], [1302, 484, 'V170', 0, 1.6], [1137, 1019, 'POWER', 0, 1.8], [1546, 1030, 'ANALOG IN', 0, 1.8], [1033, 1105, '5V.', 1], [1084, 1103, 'RES', 1], [1135, 1102, '3.3V', 1], [1190, 1100, '5V', 1], [1240, 1102, 'GND', 1], [1292, 1102, 'GND', 1], [1344, 1102, 'VIN', 1], ...[1454, 1499, 1556, 1608, 1660, 1712].map((x, i) => [x, 1112, 'A' + i, 1]), [1008, 434, 'ON'], [1010, 564, 'RX'], [1010, 690, 'TX'], [1002, 820, 'L'], [1762, 625, 'ISCP'], [1306, 892, 'RX', 0, 1.2], [1391, 892, 'TX', 0, 1.2], [1458, 892, '5V', 0, 1.2], [1540, 892, 'GND', 0, 1.2], [1306, 933, 'SCL', 0, 1.2], [1387, 933, 'SDA', 0, 1.2], [1458, 933, '5V', 0, 1.2], [1540, 933, 'GND', 0, 1.2], [1302, 972, '3.3V', 0, 1.2], [1384, 972, '3.3V', 0, 1.2], [1466, 972, 'GND', 0, 1.2], [1540, 972, 'GND', 0, 1.2]].map(([x, y, t, r, s]) => [UNO.x(x), UNO.y(y), t, r, s || 1.35]);
// The screen. Front positions: 16.9 pixels are 1 mm. Back positions: 20.69 pixels are 1 mm, seen from the back.
const LCD = { at: [2, -54], w: 80, h: 36, bx: p => (p - 205) / 20.69, by: p => (p - 450) / 20.69, pins: ['GND', 'VCC', 'SDA', 'SCL'], pads: 'GND VDD VO RS RW E D0 D1 D2 D3 D4 D5 D6 D7 BLA BLK'.split(' ') };
LCD.pinY = i => 6.2 + i * 2.54; LCD.tip = 81.4; LCD.padX = i => 8.05 + i * 2.54;
LCD.back = { chip: [48.3, 4, 7.8, 10.5], box: [59.9, 4.4, 7.7, 7.5], cap: [25.6, 6.3, 9.6, 5.3], blobs: [[26.7, 17.6, 5.4], [52.9, 18.4, 6]], board: [32, .6, 42.9, 19.3],
  smd: [[1048, 548, 26, 84, 'r'], [1101, 548, 26, 84, 'c'], [1000, 660, 26, 84, 'r'], [1052, 660, 26, 84, 'r'], [1103, 660, 26, 84, 'r'], [949, 662, 26, 78, 'l'], [1062, 792, 82, 28, 'r'], [1174, 792, 82, 28, 'r'], [1286, 792, 82, 28, 'r'], [568, 543, 102, 34, 'r'], [1640, 890, 72, 30, 'r'], [1640, 937, 72, 30, 'r'], [1460, 890, 76, 28, 'r'], [952, 590, 42, 30, 'q']].map(([x, y, w, h, k]) => [LCD.bx(x), LCD.by(y), w / 20.69, h / 20.69, k]),
  silk: [[1642, 581, 'GND', 1.5], [1642, 636, 'VCC', 1.5], [1642, 690, 'SDA', 1.5], [1642, 745, 'SCL', 1.5], [1666, 812, 'HW-61', 1.6], [962, 770, 'POWER', 1.5], [908, 556, 'LED', 1.5], [1466, 833, 'A0', 1.4], [1512, 833, 'A1', 1.4], [1558, 833, 'A2', 1.4]].map(([x, y, t, s]) => [LCD.bx(x), LCD.by(y) + .5, t, s]),
  low: [[710, 547, 'R8', 1.7], [775, 1118, 'RoHS', 2.8], [514, 877, 'C2', 1.7], [515, 947, 'C3', 1.7], [430, 778, 'U3', 1.7], [877, 910, 'U2', 1.7], [1166, 935, 'U1', 1.7], [1595, 906, 'R2', 1.6], [1595, 955, 'R1', 1.6], [342, 696, 'J1', 1.4], [545, 697, 'J2J3', 1.4], [852, 502, '16', 1.6], [224, 666, 'A', 1.4], [220, 988, 'K', 1.4]].map(([x, y, t, s]) => [LCD.bx(x), LCD.by(y) + .5, t, s]) };
PINS.uno = [...UNO.row(UNO.low), ...UNO.row(UNO.top)].map(([name, [x, y]], i) => {
  const T0 = { '5V': ['5 V out', 'pow', 'It gives 5 V to other parts. In Knob timer, it feeds the + line of the breadboard.'], '5V.': ['Not for power', 'oth', 'It only tells other boards that this one works at 5 V. Do not take power from it. Leave it empty.'], '3.3V': ['3.3 V out', 'pow', 'It gives 3.3 V to small parts. All of them together can use 50 mA.'], RES: ['Reset', 'oth', 'It restarts the Arduino when you connect it to ground. The red button does the same. Leave it empty.'], VIN: ['Power in', 'pow', 'Another way to power the Arduino, with 7 V to 12 V. You do not need it when you use the USB cable. Leave it empty.'], NC: ['Nothing', 'oth', 'This one is not connected. It has no letters on the board. Leave it empty.'], AREF: ['Measuring reference', 'oth', 'It is only for special measurements. Leave it empty.'], SDA: ['Messages', 'sig', 'It carries the messages to the screen. In Knob timer, it goes to SDA on the screen.'], SCL: ['Beat', 'sig', 'It keeps the messages to the screen in step, like a drum. In Knob timer, it goes to SCL on the screen.'], 0: ['Used by USB', 'oth', 'The computer uses it to send your program. Leave it empty.'], 1: ['Used by USB', 'oth', 'The computer uses it to send your program. Leave it empty.'], A4: ['Same as SDA', 'sig', 'Inside the board, it is connected to SDA. The screen uses SDA, so leave this one empty.'], A5: ['Same as SCL', 'sig', 'Inside the board, it is connected to SCL. The screen uses SCL, so leave this one empty.'] };
  const u = { A0: 'In Knob timer, it notices when you press the button.', 2: 'In Knob timer, it notices when you turn the knob.', 3: 'In Knob timer, it shows in which direction you turn the knob.', 8: 'In Knob timer, it turns the sound on.', 9: 'In Knob timer, it turns the red light on.' }, g = /^GND/.test(name), a = /^A\d/.test(name);
  const [role, k, say] = T0[name] || (g ? ['Ground', 'gnd', 'The way back for the electricity, called [[ground]]. All three GND sockets do the same.'] : [a ? 'Can measure' : 'On or off', 'sig', `${a ? 'Your program can measure here, for example how bright a room is. It can also notice a button.' : 'Your program can turn something on here, or notice a button.'} ${u[name] || 'Nothing uses it yet.'}`]);
  return { n: i + 1, name: g ? 'GND' : name, role, g: k, say, x: UNO.h - y, y: x + 6.2, side: i < 14 ? 'l' : 'r', key: name };
});
PINS.lcd = [['GND', 'Ground', 'gnd', 'The way back for the electricity, called [[ground]]. Connect this pin first.'], ['VCC', 'Power in', 'pow', 'Power for the screen. It needs 5 V.'], ['SDA', 'Messages', 'sig', 'The letters for the screen come in here. It goes to SDA on the Arduino.'], ['SCL', 'Beat', 'sig', 'It keeps the messages in step, like a drum. It goes to SCL on the Arduino.']].map(([name, role, g, say], i) => ({ n: i + 1, name, role, g, say, x: 80.6, y: LCD.pinY(i), side: 'r' }));
PINS.ledr = [['Long leg', 'Plus', 'pow', 'Electricity goes in here. Put a [[resistor]] on this side or on the other side. Both work.'], ['Short leg', 'Minus', 'gnd', 'Electricity comes out here. Connect this leg to [[ground]].']].map((p, i) => ({ n: i + 1, name: p[0], role: p[1], g: p[2], say: p[3], x: 1.73 + i * 2.54, y: i ? 14.6 : 17, side: 'b' }));

const TIMER = {
  id: 'timer', name: 'Knob timer', state: 'Plan', goal: 'Choose 1 to 60 minutes with a knob.', saved: 'Press the button to start. When the time is up, a red light flashes and a buzzer sounds. It runs from USB. It needs no battery and no solder.',
  box: [-93, -58, 182, 116], fam: 'timer', word: 'Breadboard with the Arduino, the screen, the knob, the button, the light and the buzzer',
  needs: [['uno', 1], ['lcd', 1], ['bread', 1], ['ec11', 1], ['btn', 1], ['ledr', 1], ['r220', 1], ['buzz', 1], ['npn', 1], ['r1000', 1], ['mf', 4], ['mm', 7], ['link', 5], ['usbb', 1]],
  base: ['bread', 'uno', 'lcd'], obj: { ledr: ['led'], usbb: ['usb'], mf: ['g2', 's1', 's2', 'p1'], mm: ['g1', 's3', 's4', 's7', 's5', 's6', 'p3'], link: ['g3', 'g4', 'g5', 'g6', 'p4'] },
  show: k => /^U.GND/.test(k) ? 'GND' : '',
  point(k) { if (k[1] != '.') return hole(k); const n = k.slice(2); return k[0] == 'U' ? [UNO.at[0] + UNO.pin[n][0], UNO.at[1] + UNO.pin[n][1]] : [LCD.at[0] + LCD.w - LCD.tip, LCD.at[1] + LCD.pinY(LCD.pins.indexOf(n))]; },
  seats: [...['g4', 'g5', 'g6', 'c4', 'c6'].map(h => ['ec11', h]), ...['c10', 'c12', 'f10', 'f12'].map(h => ['btn', h]), ['led', 'h18'], ['led', 'h19'], ['r220', 'f14'], ['r220', 'f18'], ['buzz', 'a24'], ['buzz', 'a27'], ['npn', 'd27'], ['npn', 'd28'], ['npn', 'd29'], ['r1000', 'e28'], ['r1000', 'g28']],
  wires: () => [
    { id: 'g1', a: 'U.GND', b: 'tn1', c: BLACK, t: 'Arduino ground', A: 'GND on the Arduino, next to 13', B: 'the − line at the back', la: 'GND', why: 'It turns the whole − line into [[ground]]. All other black wires can then use this line.', k: 'mm' },
    { id: 'g2', a: 'L.GND', b: 'tn4', c: BLACK, t: 'Screen ground', A: 'GND on the screen', B: 'the − line at the back', la: 'GND', why: 'It is the way back for the electricity that the screen uses.', k: 'mf' },
    { id: 'g3', a: 'j5', b: 'tn5', c: BLACK, t: 'Knob ground', A: 'hole j5, behind the middle leg of the knob', B: 'the − line at the back', why: 'When you turn the knob, it connects its two outer legs to this wire for a moment. The program counts that.', k: 'link' },
    { id: 'g4', a: 'j12', b: 'tn11', c: BLACK, t: 'Button ground', A: 'hole j12, behind the button', B: 'the − line at the back', why: 'When you press the button, it connects pin A0 to ground. The program notices that.', k: 'link' },
    { id: 'g5', a: 'j19', b: 'tn19', c: BLACK, t: 'Light ground', A: 'hole j19, behind the short leg of the LED', B: 'the − line at the back', why: 'It is the way back for the electricity that goes through the light.', k: 'link' },
    { id: 'g6', a: 'e29', b: 'tn29', c: BLACK, t: 'Sound ground', A: 'hole e29, behind the right leg of the transistor', B: 'the − line at the back', why: 'It is the way back for the electricity that goes through the buzzer.', k: 'link' },
    { id: 's1', a: 'L.SDA', b: 'U.SDA', c: BLUE, t: 'Screen, SDA', A: 'SDA on the screen', B: 'SDA on the Arduino', la: 'SDA', lb: 'SDA', why: 'It carries the letters to the screen. The two names are the same.', k: 'mf' },
    { id: 's2', a: 'L.SCL', b: 'U.SCL', c: YEL, t: 'Screen, SCL', A: 'SCL on the screen', B: 'SCL on the Arduino', la: 'SCL', lb: 'SCL', why: 'It keeps the messages in step. The two names are the same.', k: 'mf' },
    { id: 's3', a: 'j4', b: 'U.2', c: GREEN, t: 'Knob signal 1', A: 'hole j4, behind the left leg of the knob', B: '2 on the Arduino', lb: '2', why: 'It tells the Arduino that you turn the knob.', k: 'mm' },
    { id: 's4', a: 'j6', b: 'U.3', c: WHITE, t: 'Knob signal 2', A: 'hole j6, behind the right leg of the knob', B: '3 on the Arduino', lb: '3', why: 'Together with the first one, it shows the direction in which you turn.', k: 'mm' },
    { id: 's7', a: 'a10', b: 'U.A0', c: BROWN, t: 'Button signal', A: 'hole a10, in front of the button', B: 'A0 on the Arduino', lb: 'A0', why: 'It tells the Arduino that you press the button.', k: 'mm' },
    { id: 's5', a: 'j14', b: 'U.9', c: ORANGE, t: 'Red light', A: 'hole j14, behind the resistor', B: '9 on the Arduino', lb: '9', why: 'The Arduino turns the red light on through this wire.', k: 'mm' },
    { id: 's6', a: 'j28', b: 'U.8', c: PURPLE, t: 'Sound', A: 'hole j28, behind the 1 kΩ resistor', B: '8 on the Arduino', lb: '8', why: 'The Arduino turns the sound on through this wire.', k: 'mm' },
    { id: 'p1', a: 'L.VCC', b: 'tp5', c: RED, t: 'Screen power', A: 'VCC on the screen', B: 'the + line at the back', la: 'VCC', why: 'It brings 5 V to the screen.', k: 'mf' },
    { id: 'p4', a: 'e24', b: 'tp23', c: RED, t: 'Sound power', A: 'hole e24, behind the + leg of the buzzer', B: 'the + line at the back', why: 'The buzzer gets its power from here. The transistor turns it on and off.', k: 'link' },
    { id: 'p3', a: 'U.5V', b: 'tp2', c: RED, t: 'Arduino power', A: '5V on the Arduino, next to 3.3V', B: 'the + line at the back', la: '5V', why: 'It brings 5 V to the whole + line. Use the socket with 5V, not the one with 5V and a dot.', k: 'mm' },
  ],
};
const ofA = w => w.A + (w.A.includes(',') ? ',' : ''), act = (t, b, on = [], o = {}) => ({ t, b, on, ...o }), wireStep = (id, more = '') => { const w = TIMER.wires().find(w => w.id == id); return act(`${w.t}`, `Connect ${ofA(w)} to ${w.B}. ${more || w.why}`, [id], { wire: id, c: w.c }); };
const place = (t, b, id, pts, o = {}) => act(t, b, [id], { pts, lift: [id], ...o }); // The picture holds the part above its holes
TIMER.steps = () => [
  ['Get ready', [
    act('Unplug everything', 'Pull out the USB cable. Leave the round black socket of the Arduino empty too. Without power, a wrong wire cannot break anything while you build.'),
    act('Turn the breadboard', 'Put it in front of you with the letter a on your side and the letter j at the back. Number 1 is then on the left. The picture uses the same letters and numbers.', ['bread']),
    act('Test the two long lines', 'Do this for the − line and the + line at the back. Push a wire into the first and the last hole of the line. Set your meter to the beep test and touch both wires. If it does not beep, the line is cut in the middle. Stop and tell your agent.', ['bread'], { pts: ['tn1', 'tn29'] }),
  ]],
  ['Push in the parts', [
    place('Knob', 'First bend its two wide metal tabs out, so that they lie flat. The row of three legs goes to the back, into g4, g5 and g6. The two other legs go into c4 and c6. They are a little too close together, so bend them out gently.', 'ec11', ['g4', 'g5', 'g6', 'c4', 'c6']),
    act('Test turning', 'Push a wire into j5 and one into j6. Set your meter to the beep test and touch both wires. Turn the knob slowly. The beep must come and go. If it does not, the legs do not reach the metal inside the holes. Stop and tell your agent. Then pull the wires out.', ['ec11'], { pts: ['j5', 'j6'] }),
    place('Button', 'It sits across the middle gap. Its legs go into c10, c12, f10 and f12. It fits only one way. If it does not go in, turn it a quarter turn. Push it down until it sits flat.', 'btn', ['c10', 'c12', 'f10', 'f12']),
    act('Test the button', 'Push a wire into a10 and one into j12. Touch both with the meter, still set to the beep test. It must beep only while you press the button. If it does not, stop and tell your agent. Then pull the wires out.', ['btn'], { pts: ['a10', 'j12'] }),
    place('Red LED', 'The long leg goes into h18. The short leg goes into h19. The wrong way around it stays dark, but it does not break.', 'led', ['h18', 'h19']),
    place('220 Ω resistor', 'Bend its legs down. Put one into f14 and the other into f18, either way around. Its bands are red, red, black, black, brown. With four bands: red, red, brown, gold.', 'r220', ['f14', 'f18'], { go: ['look-bands-red-red-black-black-brown', 'Read the bands'] }),
  ]],
  ['Black wires: ground', ['g1', 'g2', 'g3', 'g4', 'g5'].map(i => wireStep(i, i == 'g1' ? 'Any hole in this line works. All other black wires can then use the same line.' : ''))],
  ['Colour wires: signals', ['s1', 's2', 's3', 's4', 's7', 's5'].map(i => wireStep(i))],
  ['Red wires: power', ['p1', 'p3'].map(i => wireStep(i, i == 'p3' ? 'Look closely: one socket says 5V with a dot. Do not use that one. Nothing is on yet, because the USB cable is still unplugged.' : ''))],
  ['Check before you add power', [
    act('Compare every wire', 'Go through the black, colour and red wires once more. Look at the picture, then at your board. Bare metal must not touch other bare metal.', ['g1', 'g2', 'g3', 'g4', 'g5', 's1', 's2', 's3', 's4', 's7', 's5', 'p1', 'p3']),
    act('Beep test from + to −', 'Push a wire into the + line and one into the − line. Set the meter to the beep test and touch both wires. One short beep is fine. If it keeps beeping, there is a [[short circuit]]. Do not add power. Find the wrong wire first.', ['bread'], { pts: ['tp28', 'tn28'] }),
  ]],
  ['First try, without sound', [
    act('Plug in the USB cable', 'Connect the Arduino to your computer. The small light named ON must come on, and the screen must light up. Do not press the button yet. If something gets hot or smells, unplug the cable immediately.', ['usb', 'uno', 'lcd']),
    act('Get the Arduino app', 'Install the free Arduino app and open it. In the menu Tools, open Board and choose Arduino Uno. Then open Port and choose the new one.', ['usb', 'uno'], { url: ['https://www.arduino.cc/en/software', 'Get the app'] }),
    act('Send the program', 'Copy the program. In the app, open an empty sketch, delete what is in it, and paste. Then press the arrow at the top left. After a moment it says: Done uploading.', ['usb', 'uno'], { copy: 1 }),
    act('Read the screen', 'It must say Set, and a number of minutes. If you see only light or only blocks, turn the small screw on the blue box at the back of the screen. Turn it slowly until the letters are clear.', ['lcd'], { lcd: 1 }),
    act('Try it for one minute', 'Turn the knob to the left until it says 1 min. Press the button. After one minute the red light must flash. Press the button to stop it. While the time runs, you can also hold the button down for one second to cancel.', ['ec11', 'btn', 'led', 'lcd'], { lcd: 1 }),
  ]],
  ['Add the sound', [
    act('Unplug the USB cable again', 'Never add parts while the power is on.'),
    place('Buzzer', 'The leg next to the plus sign goes into a24. The other leg goes into a27. The buzzer covers a few holes. That is fine.', 'buzz', ['a24', 'a27']),
    place('Transistor', 'Its three legs go into d27, d28 and d29. Bend the outer legs a little apart. Turn the flat side away from you.', 'npn', ['d27', 'd28', 'd29']),
    place('1 kΩ resistor', 'Put one leg into e28 and the other into g28, either way around. Its bands are brown, black, black, brown, brown. With four bands: brown, black, red, gold.', 'r1000', ['e28', 'g28'], { go: ['look-bands-brown-black-black-brown-brown', 'Read the bands'] }),
    wireStep('g6'), wireStep('s6'), wireStep('p4'),
    act('Beep test again', 'Do the same test from the + line to the − line. If it keeps beeping, do not add power. Look at the new parts first.', ['bread'], { pts: ['tp28', 'tn28'] }),
    act('Plug in the USB cable last', 'The program is still in the Arduino, so you do not send it again. Set 1 minute and press the button. At the end, the light flashes and the buzzer beeps. The sound stops by itself after one minute.', ['usb', 'buzz', 'led', 'lcd'], { lcd: 1 }),
  ]],
];
TIMER.checks = () => [
  ['check', 'The knob fits tightly', 'A maker’s drawing puts its two rows of legs 14.5 mm apart. The holes are 15.2 mm apart, and the legs are short. If the knob does not stay in place or the test does not beep, stop and tell your agent.', ['ec11'], 'ec11'],
  ['check', 'The transistor can be the other way around', 'Two makers put the outer legs in opposite places. If the sound is weak or missing, unplug the USB cable and turn the transistor half a turn. It stays in the same three holes. The wrong way around does not break it.', ['npn'], 'p2n ksp'],
  ['check', 'The long lines must not be cut', 'On some breadboards, the long lines stop in the middle. The light and the sound would then have no ground. The beep test in Get ready finds this.', ['bread']],
  ['check', 'Your computer can refuse the chip', 'Your photo shows the chip ATmega328PB. Most of these work as an Arduino Uno. If the app shows a message with the word “signature”, give it to your agent.', ['uno'], 'photo chip'],
  ['none', 'The screen has the same pin order', 'Your photo shows GND, VCC, SDA and SCL, in this order. The picture uses the same order.', ['g2', 'p1', 's1', 's2', 'lcd'], 'photo'],
  ['none', 'The red light has a resistor', 'With 220 Ω, about 14 mA goes through the LED. The LED can take 20 mA, and a pin of the Arduino can give 20 mA.', ['led', 'r220', 's5'], 'led uno'],
  ['none', 'The buzzer does not load the pin', 'The pin sends only about 4 mA into the transistor. The buzzer gets its power from the red line. Nobody has measured your buzzer.', ['buzz', 'npn', 'r1000', 's6'], 'buz uno'],
  ['none', 'The knob and the button get no red wire', 'They only connect a signal wire to ground when you turn or press them. No wire brings them power, so a wrong turn cannot break them.', ['ec11', 'btn', 'g3', 'g4', 's3', 's4', 's7'], 'ec11'],
  ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. A loose wire on your real board still can, so do the beep test before you add power.', ['g1', 'p3']],
];
TIMER.help = () => [
  ['The screen stays dark', 'Unplug the USB cable. Check the black wire on GND and the red wire on VCC. Then check the two long wires that come from the Arduino. Push every socket all the way on.', ['g1', 'g2', 'p1', 'p3']],
  ['The screen has light but no letters', 'Turn the small screw on the blue box at the back of the screen. Turn it slowly in both directions. This is normal with a new screen.', ['lcd']],
  ['The red light blinks three times, again and again', 'The Arduino cannot find the screen. Unplug the USB cable. Check that SDA goes to SDA and SCL goes to SCL. Push the sockets all the way on.', ['s1', 's2']],
  ['The number jumps, or turning does nothing', 'Unplug the USB cable. Push the knob down firmly. Check the wires at j4, j5 and j6.', ['ec11', 'g3', 's3', 's4']],
  ['The knob works backwards', 'Unplug the USB cable. Then swap the green wire and the white wire at the Arduino, in 2 and 3.', ['s3', 's4']],
  ['The number changes only at every second click', 'Some knobs work this way. Find PER_CLICK = 4 in the program and change the 4 to 2. Then send the program again.', ['ec11']],
  ['Pressing the button does nothing', 'Unplug the USB cable. Push the button down until it sits flat. Check the wires at a10 and j12.', ['btn', 's7', 'g4']],
  ['The red light never comes on', 'Unplug the USB cable. The LED is probably the wrong way around, so turn it. The long leg goes into h18.', ['led', 'r220', 's5', 'g5']],
  ['The sound is weak or missing', 'Unplug the USB cable. Turn the transistor half a turn. If that does not help, check that the plus leg of the buzzer is in a24.', ['buzz', 'npn', 'p4', 'g6']],
  ['The computer does not find the Arduino', 'Try another USB cable first, because some only charge. If the ON light is on but the app shows no port, your computer can need a driver for the chip CH340. Ask your agent for the right one.', ['usb', 'uno']],
];
TIMER.program = /*PROGRAM*/;
// ---- Flat drawings, from the same numbers
const SMDC = { c: '#8f7a66', r: '#26282b', l: '#eceade', q: '#26282b' };
const smdF = l => l.map(([x, y, w, h, k]) => R(x, y, w, h, '#d7dadd', .1) + (w > h ? R(x + w * .24, y, w * .52, h, SMDC[k]) : R(x, y + h * .24, w, h * .52, SMDC[k]))).join('');
const silkF = l => l.map(([x, y, t, r, s = 1.35]) => T(0, 0, s, t, '#fff', `transform="translate(${n2(x)} ${n2(y)})${r === 1 ? ' rotate(-90)' : ''}"`)).join('');
const unoFlat = () => {
  const poly = (l, f) => `<path d="M${l.map(p => p.join(' ')).join('L')}Z" fill="${f}" class="ol"/>`, X = UNO.x, Y = UNO.y;
  let s = poly(UNO.edge, '#0f4a93') + UNO.hole.map(p => mount(...p, 1.6)).join('') + smdF(UNO.smd) + silkF(UNO.silk);
  s += R(-6.2, 9, 16.2, 12, 'url(#mt)', .4, 'class="ol"') + R(-1.8, 41, 14, 9, '#1b1d1f', .5, 'class="ol"') + R(X(440), Y(215), 8.1, 5.9, 'url(#mt)', .4, 'class="ol"') + C(X(522), Y(275), 1.7, '#e0525a');
  s += R(X(640), Y(460), 11.3, 4.4, 'url(#mt)', 2.2, 'class="ol"') + R(X(1437), Y(600), 5.3, 11.6, 'url(#mt)', 2.6, 'class="ol"') + chip(X(1198), Y(675), 6.4, 6.4, 8) + R(X(645), Y(622), 10, 3.9, 'url(#blk)', .2) + R(X(848), Y(893), 3.9, 4.9, 'url(#blk)', .2) + R(X(455), Y(878), 3.5, 6.5, 'url(#blk)', .2);
  s += [690, 843].map(x => C(X(x), Y(1085), 3.5, 'url(#mt)', 'class="ol"')).join('') + seq(6, i => C(X(1728) + (i % 2) * 2.54, Y(658) + (i >> 1) * 2.54, .6, '#e0b050'));
  s += [[17.53, 1.27, 25.4], [44.45, 1.27, 20.32], [26.67, 49.53, 20.32], [49.53, 49.53, 15.24]].map(([x, y, w]) => R(x, y, w, 2.54, '#17191b', .2, 'class="ol"')).join('') + Object.values(UNO.pin).map(([x, y]) => R(x - .45, y - .45, .9, .9, '#5b6064')).join('');
  return s;
};
const lcdFlat = (t = 0) => pcb(80, 36, '#1f7a45', .6) + [[2.5, 2.5], [77.5, 2.5], [2.5, 33.5], [77.5, 33.5]].map(p => mount(...p, 1.4)).join('') + seq(16, i => C(LCD.padX(i), 1.7, .85, '#d5d8da')) + LCD.pads.map((n, i) => T(LCD.padX(i), 4.6, 1.2, n)).join('') + R(2.8, 5.4, 74.2, 25.3, '#17181b', .5, 'class="ol"') + R(6.7, 10.9, 66.1, 14.2, t ? '#1a45d6' : '#0c1030', .3) + (t || []).map((l, i) => T(11.6, 16.8 + i * 6, 5.2, l, '#fff', 'style="text-anchor:start" textLength="' + n2(l.length * 3.5) + '" font-family="monospace"')).join('');
const lcdPins = () => PINS.lcd.map(p => R(74, p.y - .32, 7.4, .64, '#c9b070', .1, 'class="ol"')).join('') + R(71.5, 4.9, 2.9, 10.2, '#17191b', .2);
const lcdBack = () => pcb(80, 36, '#1f7a45', .6) + [[2.5, 2.5], [77.5, 2.5], [2.5, 33.5], [77.5, 33.5]].map(p => mount(...p, 1.4)).join('') + LCD.back.blobs.map(b => C(...b, '#141517', 'class="ol"')).join('') + silkF(LCD.back.low.map(([x, y, t, s]) => [x, y, t, 0, s])) + R(...LCD.back.board, '#101214', .3, 'class="ol"') + seq(16, i => C(33.6 + i * 2.54, 1.9, .8, '#d5d8da')) + smdF(LCD.back.smd) + chip(...LCD.back.chip, 8) + R(...LCD.back.box, '#2c6fd6', .3, 'class="ol"') + C(63.8, 7.9, 2.2, '#c9b070') + L('M62.6 7.9H65M63.8 6.7V9.1', '#5d4a20', .5) + R(...LCD.back.cap, '#17191b', .2) + silkF(LCD.back.silk.map(([x, y, t, s]) => [x, y, t, 0, s])) + lcdPins();
ART.uno = [53.34, 74.8, () => `<g transform="translate(53.34 6.2) rotate(90)">${unoFlat()}</g>`];
ART.lcd = [81.4, 36, () => ST?.side ? `<g transform="translate(80 0) scale(-1 1)">${R(-1.4, 5.8, 2, .64, '#c9b070') + R(-1.4, 8.4, 2, .64, '#c9b070') + R(-1.4, 10.9, 2, .64, '#c9b070') + R(-1.4, 13.5, 2, .64, '#c9b070')}</g><g transform="translate(1.4 0)">${lcdFlat()}</g>` : lcdBack()];
ART.link = [22, 12, () => [[1, '#d8322b', 20], [5, '#22262a', 14], [9, '#f0b81c', 8]].map(([y, c, w]) => L(`M1 ${y}H${w}`, '#b7bcc1', .6) + L(`M2.4 ${y}H${w - 1.4}`, c, 1.4)).join('')];
ART.usbb = [48, 22, () => L('M14 6C26 6 18 16 30 16H36', '#1b1d1f', 4) + R(.4, 1, 8, 10, 'url(#mt)', .8, 'class="ol"') + R(7, 0, 13, 12, 'url(#blk)', 1.4, 'class="ol"') + R(33, 12, 7, 8, 'url(#blk)', 1, 'class="ol"') + R(40, 13.4, 6, 5.2, 'url(#mt)', .4, 'class="ol"')];
// The knob from above. Its middle is at 0, 0 and the row of three legs is at the back. The rows are a little wider than on the drawing, so that they reach the holes.
const EC = { back: 7.88, front: 7.36, w: 11.7, d: 12, h: 4.5 }, encTop = (flat = 1) => L(`M-2.54 -5.8V${-EC.back}M0 -5.8V${-EC.back}M2.54 -5.8V${-EC.back}M-2.54 5.8V${EC.front}M2.54 5.8V${EC.front}`, '#a9aeb3', .8) + (flat ? R(-8.4, -1.3, 16.8, 2.6, 'url(#mt)', .2, 'class="ol"') : '') + R(-6.1, -6, 12.2, 12, '#1d1f21', .4, 'class="ol"') + R(-5.9, -5.3, 11.8, 10.6, 'url(#mt)', .3) + R(-4.6, -5.9, 9.2, 11.8, 'url(#mt)', .3) + C(0, 0, 4.4, '#4d5154', 'class="ol"') + C(0, 0, 3.5, '#83878b') + `<path d="M-2.6 -1.5H2.6A3 3 0 1 1 -2.6 -1.5Z" fill="#dfe1e3" class="ol"/>`;
ART.ec11 = ART.enc2 = [17, 17, () => `<g transform="translate(8.5 8.6)">${encTop(0)}</g>`];
const buzzTop = () => C(0, 0, 6, 'url(#blk)', 'class="ol"') + C(0, 0, 1.1, '#050607') + T(-3.8, .8, 3, '+', '#e4e6e7');
const npnTop = () => `<path d="M-2.2 -1.1H2.2A2.4 2.4 0 1 1 -2.2 -1.1Z" fill="#26292c" class="ol"/>`; // The flat side is at the back
// One path for a wire. End pieces of jumper wires are black.
function wireF(w, P, cl, sel) {
  const [x1, y1] = P(w.a), [x2, y2] = P(w.b), dx = x2 - x1, dy = y2 - y1, lk = w.k == 'link', k = Math.min(16, Math.hypot(dx, dy) * .16), side = w.a[0] == 'L' ? -1 : 0;
  const d = lk ? `M${n2(x1)} ${n2(y1)}L${n2(x2)} ${n2(y2)}` : side ? `M${n2(x1)} ${n2(y1)}C${n2(x1 - 22)} ${n2(y1)} ${n2(x2)} ${n2(y2 - 26)} ${n2(x2)} ${n2(y2)}` : `M${n2(x1)} ${n2(y1)}C${n2(x1 + dx * .3)} ${n2(y1 + dy * .3 - k)} ${n2(x1 + dx * .7)} ${n2(y1 + dy * .7 - k)} ${n2(x2)} ${n2(y2)}`;
  const cap = (k, x, y) => k[1] == '.' && k[0] == 'L' ? R(x - 6, y - 1.1, 12, 2.2, '#1d2022', .3) : lk ? C(x, y, .75, '#b7bcc1') : R(x - 1.15, y - 1.15, 2.3, 2.3, '#1d2022', .3) + C(x, y, .45, w.c == BLACK ? '#888' : w.c);
  return `<g class="wire ${cl(w.id)} ${sel == w.id ? 'sel' : ''}" data-w="${w.id}" aria-label="${esc(w.t)}">${L(d, w.c == BLACK ? '#000' : '#0006', 1.75)}${L(d, w.c, 1.35)}${cap(w.a, x1, y1)}${cap(w.b, x2, y2)}<path d="${d}" class="hit"/></g>`;
}
TIMER.flat = (on, gone, sel, screen) => {
  const lit = on?.length ? new Set(on) : null, cl = id => gone.includes(id) ? 'gone' : lit && !lit.has(id) ? 'dim' : '', at = (id, k, dx, s, dy = 0) => { const [x, y] = hole(k); return `<g class="${cl(id)}" data-k="obj" data-i="${id}" transform="translate(${n2(x + dx)} ${n2(y + dy)})">${s}</g>`; }, [lx, ly] = hole('h18');
  return `<g class="${cl('usb')}" data-k="obj" data-i="usb">${L('M-118 40C-112 15.3 -106 15.3 -100 15.3', '#1b1d1f', 4.2)}${R(-106, 9.8, 16.5, 11, 'url(#blk)', 1.2, 'class="ol"')}</g><g class="${cl('uno')}" data-k="obj" data-i="uno" transform="translate(${UNO.at})">${unoFlat()}</g><g class="${cl('lcd')}" data-k="obj" data-i="lcd" transform="translate(${LCD.at})"><g transform="translate(80 0) scale(-1 1)">${lcdPins()}</g>${lcdFlat(screen)}</g><g class="${cl('bread')}" data-k="obj" data-i="bread">${breadboard()}</g>`
    + at('ec11', 'g5', 0, encTop(), EC.back) + at('btn', 'c11', 0, `<g transform="rotate(90) translate(-7 -6)">${draw('btn')}</g>`, -2.5 * PITCH) + `<g class="${cl('led')}" data-k="obj" data-i="led">${L(`M${n2(lx)} ${n2(ly)}V${n2(ly - 4)}M${n2(lx + PITCH)} ${n2(ly)}V${n2(ly - 4)}`, '#a9aeb3', .55)}<g transform="translate(${n2(lx - 1.73)} ${n2(ly - 9)})">${ledHead('#ef3b2f', '#c4201a')}</g></g><g class="${cl('r220')}" data-k="obj" data-i="r220">${resAt5([2, 2, 0, 0, 1], 'f14', 'f18')}</g><g class="${cl('r1000')}" data-k="obj" data-i="r1000">${resAt5([1, 0, 0, 1, 1], 'e28', 'g28')}</g>`
    + at('buzz', 'a24', 1.5 * PITCH, buzzTop()) + at('npn', 'd28', 0, npnTop()) + TIMER.wires().map(w => wireF(w, TIMER.point, cl, sel)).join('');
};
const res5 = v => R(-3.25, -1.12, 6.5, 2.24, '#79aecb', .8, 'class="ol"') + BANDX[5].map((b, i) => R(b[0], -1.12, b[1] - b[0], 2.24, HUEC[v[i]])).join('');
const resAt5 = (v, a, b) => { const [x1, y1] = hole(a), [x2, y2] = hole(b); return L(`M${n2(x1)} ${n2(y1)}L${n2(x2)} ${n2(y2)}`, '#a9aeb3', .55) + `<g transform="translate(${n2((x1 + x2) / 2)} ${n2((y1 + y2) / 2)}) rotate(${n2(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI)})">${res5(v)}</g>`; };
for (const k of ['r220', 'r1000']) ART[k] = [20, 2.8, () => L('M.4 1.4H19.6', '#a9aeb3', .55) + `<g transform="translate(10 1.4)">${res5(P[k].m3[1])}</g>`];
const PLAN = { timer: TIMER };
