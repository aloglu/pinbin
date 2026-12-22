// Real parts for two real projects: a knob timer, and Kadran V2 in two variants. No photos, only drawings made from them.
railHas = c => c % 6; // The owner's breadboard has 400 holes, so each long line has 25, in groups of five. Their exact place is an estimate.
const BLACK = '#22262a', RED = '#d8322b', BLUE = '#2a6fd0', YEL = '#f0b81c', GREEN = '#2f9a4c', WHITE = '#e9ebea', ORANGE = '#ef8b22', PURPLE = '#7d43a8', BROWN = '#8b5a2b', GREY = '#8e949e';
const SONAR_AT = [0, 0], PICO_AT = [0, 0], SPIN = {}; // Only the Parking helper in models.js uses these
const SRC = {
  uno: ['Arduino Uno pins', 'https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf', 'Arduino’s own document. Your board is a copy of this one'],
  chip: ['ATmega328PB sheet, page 387', 'https://ww1.microchip.com/downloads/en/DeviceDoc/40001906C.pdf', 'The chip maker’s document'],
  pcf: ['PCF8574 sheet', 'https://www.ti.com/lit/ds/symlink/pcf8574.pdf', 'One maker’s document for the chip on the back'],
  lcd: ['16×2 screen sheet', 'https://www.sparkfun.com/datasheets/LCD/GDM1602K.pdf', 'Another maker’s screen of the same size'],
  p2n: ['P2N2222A sheet', 'https://www.onsemi.com/pdf/datasheet/p2n2222a-d.pdf', 'One maker’s document. Yours can differ'],
  ksp: ['KSP2222A sheet', 'https://www.onsemi.com/download/data-sheet/pdf/ksp2222a-d.pdf', 'The same kind of part with its legs the other way around'],
  buz: ['Page for a similar buzzer', 'https://www.lcsc.com/product-detail/C781860.html', 'A shop page, not a sheet for yours'],
  led: ['5 mm LED sheet', 'https://www.artekit.eu/resources/led_5mm/doc/5mm%20leds%20all%20color+UV%20LEDs.pdf', 'One maker’s document. Your LED can differ'],
  cap: ['Vishay K series sheet', 'https://www.vishay.com/docs/45171/kseries.pdf', 'Maker’s document'],
  photo: ['Your photos of 22 December 2026', '', 'They show your own copy'],
  test: ['Your meter test of 13 December 2026', '', 'It counts for the button that you tested'],
  kad: ['Your Kadran V2 guide', '', 'Pinbin has not checked this again with the makers'],
};
const TYPES = [['Boards', 'uno'], ['Screens', 'lcd'], ['Lights and sound', 'ledr'], ['Buttons and knobs', 'pot'], ['Sensors', 'aht'], ['Small parts', 'r220'], ['Power', 'lipo'], ['Wires and sockets', 'mm'], ['Boards to build on', 'bread'], ['Screws and covers', 'post']];
const P = {}, PINS = {}, BOOK = [];
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const val = (v, u) => v >= 1e6 ? +(v / 1e6).toFixed(2) + '\u00a0M' + u : v >= 1e3 ? +(v / 1e3).toFixed(2) + '\u00a0k' + u : v + '\u00a0' + u;
const tidy = t => t.toLowerCase().replace(/\u00a0/g, ' ').replace(/µ/g, 'u').replace(/ω/g, 'ohm').replace(/(\d)k(\d)/g, '$1.$2k').replace(/(\d) (?=(p|n|u|k|m)?(f|v|a|ohm|h|w|k|m|cm|mm)\b)/g, '$1');
const cut = t => tidy(t).split(/[^a-z0-9.]+/).filter(Boolean);
const part = (id, name, type, own, what, care, more = {}) => P[id] = { id, name, type, own, what, care, use: {}, ...more };
const PHOTO3 = ['From your photos', 'Your photos gave the shape, the colours and the place of each part. A maker’s sheet gave the outside size. The heights are estimates, because the photos look straight down.'];
const SHAPE3 = ['Typical shape', 'A typical shape, not a measurement of your copy.'], GUIDE3 = ['From your guide', 'The shape and size come from your Kadran guide. Pinbin has not measured your copy.'];

part('uno', 'Arduino Uno, copy', 'Boards', 1, 'A small computer on a board. It runs one program: yours. Its pins can read a knob or a button, and turn things on.', 'A pin can give 20 mA. That is enough for one small light, but not for a buzzer or a motor.', {
  model: 'SMD, CH340', src: ['uno', 'photo'], m3d: PHOTO3, facts: [['Power in', 'USB, 5 V', 'The square USB socket gives it power and programs. It is called USB type B.'], ['Signal pins', '5 V', 'They send and read 5 V. A part made for 3.3 V can break if you connect it straight to them.'], ['Each pin gives', '20 mA', 'That is enough for one small light. Anything bigger needs a switch between, such as a transistor.'], ['Board', '69 × 53 mm']],
  check: ['Your chip is a newer version', 'Pinbin had it saved as ATmega328P. Your photo shows ATmega328PB. It runs the same programs, but your computer can refuse to send them. The checks of Knob timer say what to do then.', 'From your photo', 'chip'] });
part('lcd', 'Text screen, 16 × 2', 'Screens', 1, 'It shows two lines of 16 letters. A small extra board on its back does most of the work, so that it needs only four wires.', 'It needs 5 V. If the light is on but you see no letters, turn the small screw on the blue box at the back.', {
  model: 'HW-61 on the back', two: 1, src: ['photo', 'lcd', 'pcf'], m3d: PHOTO3, facts: [['Needs', '5 V', 'Its VCC pin gets this power from the Arduino.'], ['Shows', '2 × 16', 'Two lines with room for 16 letters each.'], ['Its number', '0x27', 'Each screen of this kind has a number, so that the Arduino can call it. This one follows from the chip and the three empty spots A0, A1 and A2 in your photo. The program finds it by itself.', 'pcf'], ['Board', '80 × 36 mm']] });
part('pot', 'Knob, 10 kΩ', 'Buttons and knobs', 1, 'A knob like the volume knob on a radio. You turn it, and your program can read how far. Its full name is potentiometer.', 'It stops at both ends. Do not force it. Its legs must go into the breadboard easily. If they do not, stop and send a photo to your agent.', { model: 'B10K', un: 1, m3d: SHAPE3 });
part('btn', 'Push button, 12 mm', 'Buttons and knobs', 4, 'Electricity can go through it only while you press it.', 'It has four legs, but two and two are already connected inside. Use two legs that are across from each other, corner to corner. Your own meter test showed that this works.', { src: ['test'], m3d: SHAPE3, inUse: '1 is in the Kadran desk test.' });
part('ledr', 'Red LED, 5 mm', 'Lights and sound', 1, 'A small red light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.', 'Always use a [[resistor]] with it. Without one, the LED can burn out.', { src: ['led'], m3d: SHAPE3, count: 'At least 1', inUse: 'Your list has 5 loose LEDs and a box with 118.' });
part('buzz', 'Buzzer, 5 V', 'Lights and sound', 2, 'It makes a beep when it has power.', 'It works one way around only. The plus sign on top marks the plus leg. That leg is usually the longer one.', { model: 'Active', un: 1, src: ['buz'], m3d: SHAPE3, facts: [['Uses', 'about 30 mA', 'This is for a similar buzzer. Nobody has measured yours. A pin of the Arduino can give only 20 mA, so a transistor switches it.']] });
part('npn', 'Transistor, 2N2222', 'Small parts', 10, 'A switch that a program can use. A little electricity on its middle leg turns on a lot more through the other two.', 'Some makers put the two outer legs the other way around. In Knob timer, the wrong way around only makes the sound weak. It breaks nothing.', { un: 1, src: ['p2n', 'ksp'], m3d: SHAPE3 });
part('r220', 'Resistor, 220 Ω', 'Small parts', 10, 'It holds electricity back, so that only a little gets through. This is a good size for one LED.', 'With five bands: red, red, black, black, brown. With four: red, red, brown, gold.', { m3: ['res', [2, 2, 0, 0, 1]], m3d: SHAPE3, count: 'Some', inUse: 'Your list has 10 loose ones: 220 Ω, 1 kΩ and 10 kΩ.' });
part('r1000', 'Resistor, 1 kΩ', 'Small parts', 10, 'It lets only a little electricity through. Here it goes in front of the transistor. 1 kΩ is 1,000 Ω.', 'With five bands: brown, black, black, brown, brown. With four: brown, black, red, gold.', { m3: ['res', [1, 0, 0, 1, 1]], m3d: SHAPE3, count: 'Some', inUse: 'Your list has 10 loose ones: 220 Ω, 1 kΩ and 10 kΩ.' });
part('bread', 'Breadboard, half size', 'Boards to build on', 2, 'A [[breadboard]] lets you build without solder. You push parts and wires into the holes, and you can pull them out again.', 'Unplug the power before you move a part or a wire. On some boards, the long lines are cut in the middle, so test them first.', { m3d: ['Typical shape', 'A typical board with 400 holes. The holes of the long lines can sit a little to the left or right on yours. All holes in one line are connected, so that changes nothing.'], inUse: '1 is in the Kadran desk test.' });
part('mm', 'Jumper wire, pin to pin', 'Wires and sockets', 30, 'A wire with a pin at both ends. It fits the holes of the breadboard and the sockets of the Arduino.', 'All colours work the same. Use black for [[ground]] and red for power. You can then find a mistake faster.', { inUse: 'Some can be in the Kadran desk test.' });
part('mf', 'Jumper wire, pin to socket', 'Wires and sockets', 10, 'A wire with a pin at one end and a socket at the other. The socket goes onto a pin of the screen.', 'Push the socket all the way onto the pin. A loose one stops working when you touch it.', { inUse: '7 are in the Kadran desk test. One socket-to-socket wire plus one pin-to-pin wire works too.' });
part('link', 'Short wire, bent', 'Wires and sockets', 2, 'A short stiff wire that lies flat on the breadboard. Your box has many lengths.', 'Pick one that reaches both holes easily. A jumper wire works too.', { count: '2 boxes' });
part('usbb', 'USB cable, type B', 'Wires and sockets', 1, 'The cable with the almost square plug, like the one for a printer. It carries power and programs from a computer to the Arduino.', 'Some cables only charge. If your computer does not find the board, try another cable first.', { src: ['photo'], count: 'You have one', inUse: 'It is not in your parts list yet.' });

const WORDS = {
  'LED': 'A small light. Electricity can go through it one way only, so its two legs are different. The long leg is plus and the short leg is minus.',
  'Ground': 'The way back. Electricity leaves the battery or USB cable, goes through a part, and must come back. Without a way back, nothing works. On boards it is marked GND.',
  'Current': 'How much electricity flows, like the amount of water that flows through a pipe. It is measured in milliamperes (mA). A small LED uses 20 mA at most.',
  'Voltage': 'How hard the electricity is pushed, like the pressure in a water pipe. It is measured in volts (V). Too many volts can break a part.',
  'Resistor': 'A part that holds electricity back, like a narrow piece of a water pipe. Its size is given in ohms (Ω). More ohms let less electricity through.',
  'Breadboard': 'A board for building without solder. You push parts and wires into the holes. Metal strips under the holes connect some of them to each other.',
  'Short circuit': 'A shortcut from plus to minus that does not go through a part. Wires and batteries can get very hot, and a fire can start. Unplug the power immediately.',
};
const RESULT = { stop: 'Stop', check: 'Check first', none: 'No problem found' };
