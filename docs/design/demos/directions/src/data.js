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
part('ledr', 'Red LED, 5 mm', 'Light', 'A1', 14, { parking: 1 }, 'A small red light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.', 'Always use a [[resistor]] with it. Without one, the LED can burn out.');
part('ledg', 'Green LED, 5 mm', 'Light', 'A1', 9, {}, 'A small green light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.', 'Always use a [[resistor]] with it. Without one, the LED can burn out.');
part('ledy', 'Yellow LED, 5 mm', 'Light', 'A1', 11, { night: 1 }, 'A small yellow light, called an [[LED]]. Electricity can go through it one way only: in at the long leg, out at the short leg.', 'Always use a [[resistor]] with it. Without one, the LED can burn out.');
part('r220', 'Resistor, 220 Ω', 'Resistor', 'A2', 18, {}, 'It holds electricity back, so that only a little gets through. This is a good size for one LED.', 'Bands: red, red, brown, gold.');
part('r330', 'Resistor, 330 Ω', 'Resistor', 'A2', 22, { parking: 1 }, 'It holds electricity back, so that only a little gets through. This is a good size for one LED.', 'Bands: orange, orange, brown, gold.');
part('r1000', 'Resistor, 1 kΩ', 'Resistor', 'A2', 16, {}, 'It holds electricity back, so that only a little gets through. With an LED, it gives a soft light. 1 kΩ is 1,000 Ω.', 'Bands: brown, black, red, gold.');
part('r2000', 'Resistor, 2 kΩ', 'Resistor', 'A3', 8, {}, 'It lets only a little electricity through. This size is common with sensors. 2 kΩ is 2,000 Ω.', 'Bands: red, black, red, gold.');
part('r10000', 'Resistor, 10 kΩ', 'Resistor', 'A3', 25, { night: 1 }, 'It lets very little electricity through. This size is common with buttons and sensors, not with lights. 10 kΩ is 10,000 Ω.', 'Bands: brown, black, orange, gold.');
part('r100000', 'Resistor, 100 kΩ', 'Resistor', 'A3', 12, {}, 'It lets very little electricity through. This size is common with buttons and sensors, not with lights. 100 kΩ is 100,000 Ω.', 'Bands: brown, black, yellow, gold.');
part('cer', 'Ceramic capacitor, 100 nF', 'Capacitor', 'A4', 20, {}, 'It works like a tiny rechargeable battery that fills and empties very fast. Next to a chip, it keeps the power steady.', 'It works either way around. The number 104 on it is its size: 100 nF.');
part('ely', 'Electrolytic capacitor, 100 µF', 'Capacitor', 'A4', 6, {}, 'It stores a little electricity, like a very small rechargeable battery. It keeps the power steady, for example when a motor starts.', 'It works one way around only. The stripe marks the minus leg. If you put it in the wrong way, it can burst.');
part('diode', 'Diode, 1N4007', 'Diode', 'A5', 10, {}, 'It lets electricity through one way and blocks it the other way. It can protect a project if you connect a battery the wrong way around.', 'The grey band marks the end where the electricity comes out.');
part('npn', 'Transistor, 2N2222', 'Transistor', 'A5', 7, { night: 1 }, 'A switch that a program can use. A little electricity on one leg turns on a lot more through the other two.', 'The three legs can be in a different order on yours. Look up the exact name printed on it before you connect it.', { un: 1 });
part('btn', 'Push button, 12 mm', 'Button', 'A6', 5, { chime: 1 }, 'Electricity can go through it only while you press it.', 'It has four legs, but two and two are already connected inside. If it always seems pressed, turn it a quarter turn.');
part('sw', 'Slide switch', 'Switch', 'A6', 4, {}, 'A small on and off switch. It connects the middle leg to the left leg or to the right leg.', 'Nobody has checked how much electricity it can take. Use it for small things, not for motors.', { un: 1 });
part('pot', 'Knob, 10 kΩ', 'Potentiometer', 'A6', 3, {}, 'A knob like the volume knob on a radio. You turn it, and your program can read how far. Its full name is potentiometer.', 'It stops at both ends. Do not force it.');
part('sonar', 'Distance sensor', 'Sensor', 'B1', 2, { parking: 1 }, 'It measures how far away something is. It makes a sound that is too high for you to hear, and times how long the echo takes.', 'It works from 2 cm to 4 m. Soft things, such as a curtain, can give a wrong distance.', {
  model: 'HC-SR04', src: ['son'], facts: [['Needs', '5 V', 'This is the power that it needs. Its Vcc pin gets it.'], ['Uses', '15 mA', 'This is very little. A USB cable can give much more.'], ['Measures', '2 cm to 4 m', 'Do not trust the result when something is closer or farther away.'], ['Board', '45 × 20 mm']],
  check: ['Compare the pin letters', 'On your sensor, the pins can be in a different order than in this picture. Read the letters next to the pins, and follow those.']
});
part('pir', 'Motion sensor', 'Sensor', 'B1', 2, { chime: 1 }, 'It notices when a person or an animal moves in front of it.', 'Nobody has checked the order of its pins yet. Lift the white dome gently. The letters are under it.', { model: 'HC-SR501', un: 1 });
part('dht', 'Temperature sensor', 'Sensor', 'B2', 1, {}, 'It measures temperature and how damp the air is.', 'Nobody has checked the order of its pins yet. Read the letters next to the pins on yours, and follow those.', { model: 'DHT11', un: 1 });
part('ldr', 'Light sensor', 'Sensor', 'B2', 6, { night: 1 }, 'It notices how bright it is. In bright light it lets more electricity through, and your program can read the difference.', 'It works either way around.');
part('oled', 'Small screen, 0.96 inch', 'Display', 'B3', 2, {}, 'A small screen for text and simple pictures.', 'On some of these screens, the two power pins GND and VCC are swapped. The wrong way around can break it. Read the letters on yours.', { un: 1 });
part('seg', 'Number display, 4 digits', 'Display', 'B3', 1, {}, 'It shows four large numbers. It is good for a clock or a timer.', 'Nobody has checked the order of its pins yet. Read the letters next to the pins on yours, and follow those.', { model: 'TM1637', un: 1 });
part('buzz', 'Buzzer', 'Sound', 'B4', 3, { chime: 1 }, 'It makes a beep when it has power.', 'It works one way around only. The plus sign on top marks the plus leg.');
part('servo', 'Small servo motor', 'Motor', 'B4', 2, {}, 'It turns an arm to an angle and holds it there.', 'It needs more electricity than a pin on your board can give. Give it its own power, or the board can restart or break.', { model: 'SG90', un: 1 });
part('pico', 'Raspberry Pi Pico', 'Controller', 'C1', 2, { parking: 1 }, 'A small computer on a board. It runs one program: yours. Its [[GPIO pin|pins]] can read sensors and turn things on.', 'Its signal pins work at 3.3 V. If you connect 5 V to one of them, the Pico can break.', {
  src: ['pico', 'rp'], facts: [['Power in', 'USB, 5 V', 'It gets its power through the USB cable.'], ['Signal pins', '3.3 V', 'They send and read 3.3 V. More than that can break them.'], ['Pins', '40', 'There are 20 on each long side.'], ['Board', '21 × 51 mm']],
  check: ['Keep signal pins at 3.3 V', 'Some sensors send 5 V. A Pico pin can take only about 3.8 V. Check each sensor before you connect it.']
});
part('esp32', 'ESP32 board', 'Controller', 'C1', 1, { chime: 1 }, 'A small computer with Wi-Fi and Bluetooth.', 'Boards that look the same can have their pins in a different order. Read the letters on yours, and follow those.', { un: 1 });
part('bread', 'Breadboard, half size', 'Breadboard', 'C2', 2, { parking: 1 }, 'A [[breadboard]] lets you build without solder. You push parts and wires into the holes, and you can pull them out again.', 'Unplug the power before you move a part or a wire.');
part('perf', 'Solder board, 5 × 3.5 cm', 'Board', 'C2', 4, {}, 'A board for a project that you want to keep. You solder the parts in place.', 'Its holes are not connected to each other. You must connect the parts with wire and solder.');
part('head', 'Pin strip, 20 pins', 'Connector', 'C2', 6, {}, 'A row of metal pins. You solder it to a board, so that the board fits into a breadboard. You can snap it shorter.', 'Wear eye protection when you snap it.');
part('mm', 'Jumper wire, pin to pin', 'Wire', 'C3', 31, { parking: 4, chime: 5 }, 'A wire with a pin at both ends. It connects two holes on a [[breadboard]].', 'All colours work the same. Use black for [[ground]] and red for power. You can then find a mistake faster.');
part('mf', 'Jumper wire, pin to socket', 'Wire', 'C3', 20, { parking: 4 }, 'A wire with a pin at one end and a socket at the other. It connects a sensor with pins to a [[breadboard]].', 'Push the socket all the way onto the pin. A loose one stops working when you touch it.');
part('usb', 'USB cable, micro', 'Cable', 'C3', 3, { parking: 1 }, 'It carries power and programs from a computer to a board.', 'Some cables only charge. If your computer does not find the board, try another cable first.');
part('aa', 'Battery holder, 2 × AA', 'Power', 'C3', 1, {}, 'It holds two AA batteries. Together, new ones give about 3 V.', 'If the two bare wire ends touch, the batteries can get very hot. Take the batteries out before you connect it.');

// Pins: name, short role, group, plain meaning. Positions are in the drawing’s millimetres.
const PINS = {
  sonar: [['Vcc', 'Power in', 'pow', 'Power for the sensor. It needs 5 V. Connect the ground wire first, and then this one.'], ['Trig', 'Start signal', 'sig', 'Trig is short for trigger. The Pico uses this pin to tell the sensor: measure now.'], ['Echo', 'Answer', 'hot', 'The answer comes out here. The longer this pin stays on, the farther away the object is. It sends 5 V. That is too much for a Pico pin.'], ['Gnd', 'Ground', 'gnd', 'The way back for the electricity, called [[ground]]. Connect this pin first.']].map((p, i) => ({ n: i + 1, name: p[0], role: p[1], g: p[2], say: p[3], x: 18.69 + i * 2.54, y: 24.6, side: 'b' })),
  ledr: [['Long leg', 'Plus', 'pow', 'Electricity goes in here. Put a [[resistor]] on this side or on the other side. Both work.'], ['Short leg', 'Minus', 'gnd', 'Electricity comes out here. Connect this leg to [[ground]].']].map((p, i) => ({ n: i + 1, name: p[0], role: p[1], g: p[2], say: p[3], x: 1.73 + i * 2.54, y: i ? 14.6 : 17, side: 'b' })),
};
PINS.ledg = PINS.ledy = PINS.ledr;
{
  const l = 'GP0 GP1 GND GP2 GP3 GP4 GP5 GND GP6 GP7 GP8 GP9 GND GP10 GP11 GP12 GP13 GND GP14 GP15 GP16 GP17 GND GP18 GP19 GP20 GP21 GND GP22 RUN GP26 GP27 AGND GP28 ADC_VREF 3V3 3V3_EN GND VSYS VBUS'.split(' ');
  const o = { VBUS: ['5 V from USB', 'pow', 'It gives 5 V while the USB cable is plugged in. Never connect it to a signal pin. That can break the Pico.'], VSYS: ['Power in', 'pow', 'Another way to power the Pico, for example with batteries. It takes 1.8 V to 5.5 V. You do not need it when you use the USB cable.'], '3V3': ['3.3 V out', 'pow', 'It gives 3.3 V to small parts, such as a sensor. All of them together can use up to 300 mA.'], '3V3_EN': ['Power switch', 'oth', 'It turns the Pico off when you connect it to ground. You do not need it. Leave it empty.'], ADC_VREF: ['Measuring reference', 'oth', 'It is only for very exact measurements. You do not need it. Leave it empty.'], RUN: ['Reset', 'oth', 'It restarts the Pico when you connect it to ground for a moment. You do not need it. Leave it empty.'], AGND: ['Quiet ground', 'gnd', 'A [[ground]] pin that helps with exact measurements. You can also use it like the other ground pins.'], GND: ['Ground', 'gnd', 'The way back for the electricity, called [[ground]]. All GND pins do the same, so use the closest one.'] };
  const u = { GP15: 'In Parking helper, it turns on the red LED.', GP16: 'In Parking helper, it gets the answer from the sensor.', GP17: 'In Parking helper, it tells the sensor to measure.' };
  PINS.pico = l.map((name, i) => { const [role, g, say] = o[name] || ['Signal, 3.3 V', 'sig', `Your program controls [[GPIO pin|this pin]]. It can turn something on, or read a sensor. ${u[name] || 'Nothing uses it yet.'}`]; const L = i < 20; return { n: i + 1, name, role, g, say, x: L ? 1.61 : 19.39, y: 2.67 + (L ? i : 39 - i) * 2.54, side: L ? 'l' : 'r' }; });
}
const WORDS = {
  'LED': 'A small light. Electricity can go through it one way only, so its two legs are different. The long leg is plus and the short leg is minus.',
  'Ground': 'The way back. Electricity leaves the battery or USB cable, goes through a part, and must come back. Without a way back, nothing works. On boards it is marked GND.',
  'Current': 'How much electricity flows, like the amount of water that flows through a pipe. It is measured in milliamperes (mA). A small LED uses 20 mA at most.',
  'Voltage': 'How hard the electricity is pushed, like the pressure in a water pipe. It is measured in volts (V). Too many volts can break a part.',
  'Resistor': 'A part that holds electricity back, like a narrow piece of a water pipe. Its size is given in ohms (Ω). More ohms let less electricity through.',
  'Breadboard': 'A board for building without solder. You push parts and wires into the holes. Metal strips under the holes connect some of them to each other.',
  'GPIO pin': 'A pin that your program controls. The program can turn it on, for example to light an LED. It can also read it, for example to notice a button press.',
  'Voltage divider': 'Two resistors that bring a voltage down, for example from 5 V to 3.3 V. You get the lower voltage at the point between them.',
  'Short circuit': 'A shortcut from plus to minus that does not go through a part. Wires and batteries can get very hot, and a fire can start. Unplug the power immediately.',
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
  title: 'Do not connect the Echo wire', body: 'The sensor sends 5 V through this wire. A Pico pin can take only about 3.8 V, so this wire can break the Pico.', src: ['son', 'rp'],
  fix: 'Add two resistors to the Echo wire. Together they are a [[voltage divider]], and they lower 5 V to about 3.3 V.',
  ask: 'In Pinbin, change the Parking helper plan. Add a 1 kΩ and a 2 kΩ resistor to the Echo wire, as a voltage divider. Then run the checks again.',
  after: 'The two resistors bring 5 V down to about 3.3 V. The Pico can take that. This is calculated: 5 V × 2 ÷ 3. Nobody has measured it on your board.'
};
const checks = fix => [
  fix ? ['check', 'Echo signal is about 3.3 V', STOP.after] : ['stop', STOP.title, STOP.body],
  ['check', 'Compare the pin letters', 'Your sensor has the letters Vcc, Trig, Echo and Gnd next to its pins. They must be in the same order as in this picture. If not, stop and ask your agent.'],
  ['none', 'Plus and minus do not touch', 'No wire in this plan connects plus to minus. A loose wire on your real board still can, so look before you add power.'],
  ['none', 'The LED has a resistor', 'The resistor lets only about 4 mA through the LED. The LED can take 20 mA, so it does not burn out.'],
];
const RESULT = { stop: 'Stop', check: 'Check first', none: 'No problem found' };
// Steps always follow the safe order. on = wires and parts that the step shows.
const steps = fix => [
  ['Unplug the USB cable', 'Without power, a wrong wire cannot break anything while you build. Keep the cable unplugged until the last step.', []],
  ['Press the Pico into the breadboard', 'Turn it so that the USB socket points to the left. Pin 1 goes into hole c1. Push down on both ends until it sits flat.', ['pico']],
  [`Add the ${fix ? 'five' : 'four'} black ground wires`, 'They are the way back for the electricity, so they go in before all other wires. Open Wires to see the two holes for each one.', ['g1', 'g2', 'g3', 'g4', ...(fix ? ['g5'] : [])]],
  ['Add the LED and its resistor', 'The LED works one way around only. Put its long leg in hole b24 and its short leg in b25. The resistor goes from a20 to a24, either way around.', ['led', 'r330']],
  fix ? ['Add the signal wires and two resistors', 'First put in the resistors. The 1 kΩ goes from h23 to h27. The 2 kΩ goes from f23 to f28. Then add the blue wire and the two yellow wires.', ['s1', 's2', 's3', 'r1000', 'r2000']] : ['Add the signal wires', 'Add only the blue wire, Trig. Leave out the yellow wire, Echo. It can break the Pico.', ['s1', 's2'], 'stop'],
  ['Add the two red 5 V wires', 'They will take power from the Pico to the sensor. The USB cable is still unplugged, so nothing is on yet.', ['p1', 'p2']],
  ['Check before you add power', 'Compare each wire with the picture. Bare metal must not touch. With a meter, do a beep test from + to −. A steady beep means a [[short circuit]].', []],
  fix ? ['Plug in the USB cable last', 'Watch it for a minute. If something gets hot or smells, unplug the cable immediately.', ['pico']] : ['Plug in the USB cable last', 'Do not do this yet. First fix the Stop in step 5.', [], 'stop'],
];
