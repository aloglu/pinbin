// Fictional sample records, the same in every direction. Sources were read on 22 December 2026.
const DRAWERS = [
  ['A1', 'LEDs', 2], ['A2', 'Resistors, small', 2], ['A3', 'Resistors, large', 2], ['A4', 'Capacitors', 2], ['A5', 'Diodes, transistors', 2], ['A6', 'Buttons, knobs', 2],
  ['B1', 'Distance, motion', 3], ['B2', 'Weather, light', 3], ['B3', 'Displays', 3], ['B4', 'Sound, movement', 3],
  ['C1', 'Controller boards', 4], ['C2', 'Breadboards', 4], ['C3', 'Wires, power', 4]];
const SRC = {
  pico: ['Raspberry Pi Pico datasheet', 'https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf', 'Maker’s document'],
  rp: ['RP2040 datasheet, digital pin limits', 'https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf', 'Maker’s document'],
  son: ['HC-SR04 sheet from Elecfreaks', 'https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf', 'One maker’s document. Your copy can differ'],
};
// id: name, kind, drawer, owned, used in projects, one-line meaning, care note
const P = {}; const part = (id, name, kind, bin, own, use, what, care, more = {}) => P[id] = { id, name, kind, bin, own, use, what, care, ...more };
part('ledr', 'Red LED, 5 mm', 'Light', 'A1', 14, { parking: 1 }, 'A small red light, or [[LED]]. [[Current]] can pass through it in one direction only.', 'Always use a [[resistor]] with it. Without one, it can burn out.');
part('ledg', 'Green LED, 5 mm', 'Light', 'A1', 9, {}, 'A small green light, or [[LED]]. [[Current]] can pass through it in one direction only.', 'Always use a [[resistor]] with it.');
part('ledy', 'Yellow LED, 5 mm', 'Light', 'A1', 11, { night: 1 }, 'A small yellow light, or [[LED]]. [[Current]] can pass through it in one direction only.', 'Always use a [[resistor]] with it.');
part('r220', 'Resistor, 220 Ω', 'Resistor', 'A2', 18, {}, 'It limits [[current]]. Either leg can go first.', 'Read the colour bands before you use it.');
part('r330', 'Resistor, 330 Ω', 'Resistor', 'A2', 22, { parking: 1 }, 'It limits [[current]]. Use it to protect an LED.', 'Bands: orange, orange, brown, gold.');
part('r1000', 'Resistor, 1 kΩ', 'Resistor', 'A2', 16, {}, 'It limits [[current]]. 1 kΩ is 1,000 Ω.', 'Bands: brown, black, red, gold.');
part('r2000', 'Resistor, 2 kΩ', 'Resistor', 'A3', 8, {}, 'It limits [[current]]. 2 kΩ is 2,000 Ω.', 'Bands: red, black, red, gold.');
part('r10000', 'Resistor, 10 kΩ', 'Resistor', 'A3', 25, { night: 1 }, 'It lets only a little [[current]] pass. 10 kΩ is 10,000 Ω.', 'Bands: brown, black, orange, gold.');
part('r100000', 'Resistor, 100 kΩ', 'Resistor', 'A3', 12, {}, 'It lets very little [[current]] pass. 100 kΩ is 100,000 Ω.', 'Bands: brown, black, yellow, gold.');
part('cer', 'Ceramic capacitor, 100 nF', 'Capacitor', 'A4', 20, {}, 'It smooths small, fast changes in [[voltage]].', 'The number 104 on the body means 100 nF. Either leg can go first.');
part('ely', 'Electrolytic capacitor, 100 µF', 'Capacitor', 'A4', 6, {}, 'It stores a little energy and smooths slow changes in [[voltage]].', 'Direction matters. The stripe marks the minus leg. If you reverse it, it can burst.');
part('diode', 'Diode, 1N4007', 'Diode', 'A5', 10, {}, 'It lets [[current]] pass in one direction only.', 'The grey band marks the end where the current leaves.');
part('npn', 'Transistor, 2N2222', 'Transistor', 'A5', 7, { night: 1 }, 'A small electronic switch. A weak signal turns a larger [[current]] on and off.', 'The leg order differs between makers. Check yours before you wire it.', { un: 1 });
part('btn', 'Push button, 12 mm', 'Button', 'A6', 5, { chime: 1 }, 'It connects two sides while you press it.', 'The legs work in pairs. Find the pairs with a meter.');
part('sw', 'Slide switch', 'Switch', 'A6', 4, {}, 'It connects the middle leg to one of the outer legs.', 'The largest safe [[current]] is not known. Do not use it for motors.', { un: 1 });
part('pot', 'Knob, 10 kΩ', 'Potentiometer', 'A6', 3, {}, 'A [[resistor]] that you change when you turn it. It is also called a potentiometer.', 'Turn it gently at both ends.');
part('sonar', 'Distance sensor', 'Sensor', 'B1', 2, { parking: 1 }, 'It measures how far away something is. It sends a sound that you cannot hear, then waits for it to come back.', 'It works from 2 cm to 4 m. Soft or angled surfaces can give wrong results.', {
  model: 'HC-SR04', src: ['son'], facts: [['Needs', '5 V'], ['Uses', '15 mA'], ['Measures', '2 cm to 4 m'], ['Board', '45 × 20 mm']],
  check: ['Compare the pin letters', 'This order comes from one maker’s sheet. Other makers can change it. Read the letters on your board before you wire it.']
});
part('pir', 'Motion sensor', 'Sensor', 'B1', 2, { chime: 1 }, 'It notices when a warm body moves.', 'Pin order is not checked. The dome can hide the letters. Lift it to read them.', { model: 'HC-SR501', un: 1 });
part('dht', 'Temperature sensor', 'Sensor', 'B2', 1, {}, 'It measures temperature and how damp the air is.', 'Pin order is not checked. Read the letters on your board.', { model: 'DHT11', un: 1 });
part('ldr', 'Light sensor', 'Sensor', 'B2', 6, { night: 1 }, 'A [[resistor]] that changes with light. More light lets more [[current]] pass.', 'Either leg can go first.');
part('oled', 'Small screen, 0.96 inch', 'Display', 'B3', 2, {}, 'A small screen for text and simple pictures.', 'Pin order is not checked. Some versions swap GND and VCC. Read the letters on your board.', { un: 1 });
part('seg', 'Number display, 4 digits', 'Display', 'B3', 1, {}, 'It shows four large numbers. It is good for a clock or a timer.', 'Pin order is not checked. Read the letters on your board.', { model: 'TM1637', un: 1 });
part('buzz', 'Buzzer', 'Sound', 'B4', 3, { chime: 1 }, 'It makes a beep when it has power.', 'The plus sign marks the plus leg.');
part('servo', 'Small servo motor', 'Motor', 'B4', 2, {}, 'It turns an arm to an angle and holds it there.', 'It can need more [[current]] than a controller pin can give. Do not power it from a pin.', { model: 'SG90', un: 1 });
part('pico', 'Raspberry Pi Pico', 'Controller', 'C1', 2, { parking: 1 }, 'A small computer that runs one program. Its [[GPIO pin|pins]] read sensors and turn things on.', 'Its signal pins work at 3.3 V. Do not connect 5 V to them.', {
  src: ['pico', 'rp'], facts: [['Power in', 'USB, 5 V'], ['Signal pins', '3.3 V'], ['Pins', '40'], ['Board', '21 × 51 mm']],
  check: ['Keep signal pins at 3.3 V', 'The chip can be damaged above about 3.8 V. Some sensors send 5 V.']
});
part('esp32', 'ESP32 board', 'Controller', 'C1', 1, { chime: 1 }, 'A small computer with Wi-Fi and Bluetooth.', 'Boards that look the same can have different pins. Read the letters on yours.', { un: 1 });
part('bread', 'Breadboard, half size', 'Breadboard', 'C2', 2, { parking: 1 }, 'A board with holes that hold and connect parts. You do not need to solder. See [[breadboard]].', 'Unplug all power before you move a part.');
part('perf', 'Solder board, 5 × 3.5 cm', 'Board', 'C2', 4, {}, 'A board for parts that you want to solder in place.', 'The holes are not connected to each other.');
part('head', 'Pin strip, 20 pins', 'Connector', 'C2', 6, {}, 'A row of pins. You can snap it to the length that you need.', 'Wear eye protection when you snap it.');
part('mm', 'Jumper wire, pin to pin', 'Wire', 'C3', 31, { parking: 4, chime: 5 }, 'A wire that joins two [[breadboard]] holes.', 'The colour changes nothing. Use black for [[ground]] and red for power, so that you can check your work.');
part('mf', 'Jumper wire, pin to socket', 'Wire', 'C3', 20, { parking: 4 }, 'A wire that joins a part with pins to a [[breadboard]] hole.', 'Push the socket fully onto the pin.');
part('usb', 'USB cable, micro', 'Cable', 'C3', 3, { parking: 1 }, 'It carries power and programs from a computer to a board.', 'Some cables carry power only. They cannot send a program.');
part('aa', 'Battery holder, 2 × AA', 'Power', 'C3', 1, {}, 'It holds two AA batteries. Together, new ones give about 3 V.', 'Do not let the two bare wire ends touch. Take the batteries out before you wire it.');

// Pins: name, short role, group, plain meaning. Positions are in the drawing’s millimetres.
const PINS = {
  sonar: [['Vcc', 'Power in', 'pow', 'Connect it to 5 V. Connect it after the ground wire.'], ['Trig', 'Start signal', 'sig', 'The controller sends a short signal here to start a measurement.'], ['Echo', 'Answer', 'hot', 'The sensor answers here. The answer is a 5 V signal, and a Pico pin cannot take 5 V.'], ['Gnd', 'Ground', 'gnd', 'Connect this pin first. All parts share the same [[ground]].']].map((p, i) => ({ n: i + 1, name: p[0], role: p[1], g: p[2], say: p[3], x: 18.69 + i * 2.54, y: 24.6, side: 'b' })),
  ledr: [['Long leg', 'Plus', 'pow', 'Current enters here. Connect a [[resistor]] on this side or on the other side.'], ['Short leg', 'Minus', 'gnd', 'Current leaves here. Connect it towards [[ground]].']].map((p, i) => ({ n: i + 1, name: p[0], role: p[1], g: p[2], say: p[3], x: 1.73 + i * 2.54, y: i ? 14.6 : 17, side: 'b' })),
};
PINS.ledg = PINS.ledy = PINS.ledr;
{
  const l = 'GP0 GP1 GND GP2 GP3 GP4 GP5 GND GP6 GP7 GP8 GP9 GND GP10 GP11 GP12 GP13 GND GP14 GP15 GP16 GP17 GND GP18 GP19 GP20 GP21 GND GP22 RUN GP26 GP27 AGND GP28 ADC_VREF 3V3 3V3_EN GND VSYS VBUS'.split(' ');
  const o = { VBUS: ['5 V from USB', 'pow', 'This pin gives 5 V while USB is plugged in. Never join it to a signal pin.'], VSYS: ['Power in', 'pow', 'The main power input of the board. It accepts 1.8 V to 5.5 V.'], '3V3': ['3.3 V out', 'pow', 'This pin gives 3.3 V to small parts. Keep the total below 300 mA.'], '3V3_EN': ['Power switch', 'oth', 'If you join this pin to ground, the board turns off. Leave it empty.'], ADC_VREF: ['Measuring reference', 'oth', 'The board uses this pin to compare voltages. Leave it empty.'], RUN: ['Reset', 'oth', 'If you join this pin to ground, the board restarts. Leave it empty.'], AGND: ['Quiet ground', 'gnd', 'A [[ground]] for exact measurements. You can also use it as normal ground.'], GND: ['Ground', 'gnd', 'All [[ground]] pins on this board are connected to each other.'] };
  const u = { GP15: 'The red LED uses it in Parking helper.', GP16: 'The Echo wire uses it in Parking helper.', GP17: 'The Trig wire uses it in Parking helper.' };
  PINS.pico = l.map((name, i) => { const [role, g, say] = o[name] || ['Signal, 3.3 V', 'sig', `A signal [[GPIO pin|pin]]. It reads a signal or turns something on. ${u[name] || 'It is not in use.'}`]; const L = i < 20; return { n: i + 1, name, role, g, say, x: L ? 1.61 : 19.39, y: 2.67 + (L ? i : 39 - i) * 2.54, side: L ? 'l' : 'r' }; });
}
const WORDS = {
  'LED': 'A part that makes light. LED means light-emitting diode. Current can pass through it in one direction only.',
  'Ground': 'The shared return path for current. It is the 0 V side of a circuit, and all parts must connect to it. Its short name is GND.',
  'Current': 'The amount of electricity that moves through a wire. The unit is the ampere (A). 1,000 mA is 1 A.',
  'Voltage': 'The push that moves electricity through a circuit. The unit is the volt (V). Too much voltage can damage a part.',
  'Resistor': 'A part that limits current. The unit is the ohm (Ω). More ohms let less current pass.',
  'Breadboard': 'A board with holes for parts and wires. Each short column of five holes is connected inside. The long lines at the edges carry power and ground.',
  'GPIO pin': 'A pin that a program controls. It can read a signal or turn something on. GPIO means general-purpose input/output.',
  'Voltage divider': 'Two resistors that make a voltage smaller. You take the smaller voltage from the point between them.',
  'Short circuit': 'A direct path between power and ground. It can make parts hot very quickly. Unplug the power immediately.',
};
const PROJECTS = {
  parking: {
    id: 'parking', name: 'Parking helper', state: 'Plan', goal: 'A red light turns on when the car is 30 cm from the garage wall.', saved: 'Your agent saved this plan on 21 December.',
    needs: [['pico', 1], ['sonar', 1], ['ledr', 1], ['r330', 1], ['bread', 1], ['mm', 4], ['mf', 4], ['usb', 1]], fixNeeds: [['r1000', 1], ['r2000', 1], ['mm', 6]]
  },
  night: { id: 'night', name: 'Night light', state: 'Idea', goal: 'A yellow light turns on when the room gets dark.', saved: 'Your agent saved this idea on 12 December.', needs: [['ldr', 1], ['ledy', 1], ['npn', 1], ['r10000', 1]] },
  chime: { id: 'chime', name: 'Door chime', state: 'Built', goal: 'A buzzer sounds when someone comes to the door.', saved: 'You finished this build on 30 November.', needs: [['esp32', 1], ['pir', 1], ['buzz', 1], ['btn', 1], ['mm', 5]] },
};
const STOP = {
  title: 'Do not connect the Echo wire', body: 'The sensor sends 5 V through this wire. The Pico pin can be damaged above about 3.8 V.', src: ['son', 'rp'],
  fix: 'Add two resistors to the Echo wire. Together they are a [[voltage divider]], and they lower 5 V to about 3.3 V.',
  ask: 'In Pinbin, change the Parking helper plan. Add a 1 kΩ and a 2 kΩ resistor to the Echo wire, as a voltage divider. Then run the checks again.',
  after: 'With this fix: 5 V × 2 ÷ 3 = 3.3 V. This is a calculation. Nobody has measured it.'
};
const checks = fix => [
  fix ? ['check', 'Echo signal is about 3.3 V', STOP.after] : ['stop', STOP.title, STOP.body],
  ['check', 'Compare the pin letters', 'Read Vcc, Trig, Echo and Gnd on your sensor. They must be in the same order as in this drawing.'],
  ['none', 'Power and ground do not touch', 'No wire in this plan joins them. Look for loose wires on the real board too.'],
  ['none', 'The LED has a resistor', 'The 330 Ω resistor keeps the current to about 4 mA for a typical red LED.'],
];
const RESULT = { stop: 'Stop', check: 'Check this', none: 'No problem found' };
// Steps always follow the safe order. on = wires and parts that the step shows.
const steps = fix => [
  ['Unplug the USB cable', 'Keep it unplugged until the last step.', []],
  ['Press the Pico into the breadboard', 'Put pin 1 in hole c1. The USB socket points to the left.', ['pico']],
  [`Add the ${fix ? 'five' : 'four'} black ground wires`, 'These come before all other wires.', ['g1', 'g2', 'g3', 'g4', ...(fix ? ['g5'] : [])]],
  ['Add the LED and its resistor', 'Put the long leg in b24 and the short leg in b25. The resistor goes from a20 to a24.', ['led', 'r330']],
  fix ? ['Add the signal wires and two resistors', 'The 1 kΩ resistor goes from h23 to h27. The 2 kΩ resistor goes from f23 to f28.', ['s1', 's2', 's3', 'r1000', 'r2000']] : ['Add the signal wires', 'Stop at the Echo wire. It needs a fix first.', ['s1', 's2'], 'stop'],
  ['Add the two red 5 V wires', 'Nothing has power yet.', ['p1', 'p2']],
  ['Check before you add power', 'Look at each wire again. No bare metal can touch other metal. With a meter, check that 5 V and ground do not connect.', []],
  fix ? ['Plug in the USB cable last', 'If a part gets hot or smells, unplug it immediately.', ['pico']] : ['Plug in the USB cable last', 'Not yet. This plan still has a Stop.', [], 'stop'],
];
