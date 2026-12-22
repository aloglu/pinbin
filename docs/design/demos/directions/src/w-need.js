// What Knob timer needs, without any place in it: the parts, what connects to what, and what the pins of the board can do.
// Legs count in holes from the first leg. y grows from j to a, and the middle gap is two holes wide. Sizes come from the same records as the drawings.
// Pins: Arduino's own file pins_arduino.h (ArduinoCore-avr, standard) puts SDA on A4 and SCL on A5, and lets only 2 and 3 notice a change.
TIMER.need = () => {
  const box = (x, y, w, h) => ({ x, y, w, h }), rod = n => [{ a: [n * PITCH / 2 - 2.1, 0], b: [n * PITCH / 2 + 2.1, 0], r: 1.15 }, { a: [0, 0], b: [n * PITCH, 0], r: .3 }], pins = '4 5 6 7 8 9 10 11 12 A0 A1 A2 A3'.split(' ').map(n => 'U.' + n);
  return {
    point: k => TIMER.point(k), wire: k => k[0] == 'L' ? 'mf' : 'mm',
    // How far the loose boards may move on the desk (left, right, back, front) in millimetres, and the room that each one needs. The screen needs room for its wires on the left.
    desk: { U: [-40, 0, -60, 20], L: [-20, 20, -25, 0] }, sight: (d, [x, y] = d.L || [0, 0]) => ({ x: LCD.at[0] + 40 + x, y: LCD.at[1] + LCD.h + 7 + y, w: 34, h: 9 }), // sight: the strip in front of the screen. A high wire there hides the text.
    rooms: (d, [ux, uy] = d.U || [0, 0], [lx, ly] = d.L || [0, 0]) => [['uno', [UNO.at[0] - 12 + ux, UNO.at[1] + uy, UNO.at[0] + UNO.w + 6 + ux, UNO.at[1] + UNO.h + uy]], ['lcd', [LCD.at[0] - 26 + lx, LCD.at[1] + ly, LCD.at[0] + LCD.w + lx, LCD.at[1] + LCD.h + ly]], ['bread', [0, 0, 84, 54]]],
    path: (w, a, b) => w.a[0] == 'L' ? TIMER.loop(a, b) : null,
    nets: {
      GND: { kind: 'gnd', hub: ['tn', 'bn'], pins: ['U.GND', 'U.GND2', 'U.GND3'], on: ['L.GND'] }, '5V': { kind: 'pow', hub: ['tp', 'bp'], pins: ['U.5V'], on: ['L.VCC'] },
      SDA: { pins: ['U.SDA', 'U.A4'], on: ['L.SDA'] }, SCL: { pins: ['U.SCL', 'U.A5'], on: ['L.SCL'] }, KNOB_1: { pins: ['U.2', 'U.3'] }, KNOB_2: { pins: ['U.2', 'U.3'] }, BUTTON: { pins }, LIGHT: { pins }, BUZZER: { pins, stage: 1 }, lamp: {}, base: { stage: 1 }, coil: { stage: 1 },
    },
    parts: {
      ec11: { legs: () => [['B', -1, 0], ['C', 0, 0], ['A', 1, 0], ['s1', -1, 6], ['s2', 1, 6]], net: { B: 'KNOB_1', C: 'GND', A: 'KNOB_2' }, body: () => [box(0, EC.back, 12.2, 12), box(0, EC.back, 16.8, 2.6)], turns: [0, 2], hand: 1, finger: 4 },
      btn: { legs: () => [['p', 0, 0], ['q', 2, 0], ['r', 0, 5], ['s', 2, 5]], net: { q: 'GND', r: 'BUTTON' }, body: () => [box(PITCH, 2.5 * PITCH, 12, 12)], turns: [0, 2], hand: 1, finger: 4 }, // Corner to corner. The other two legs stay alone, because nobody measured which ones join inside.
      led: { legs: () => [['plus', 0, 0], ['minus', 1, 0]], net: { plus: 'lamp', minus: 'GND' }, body: () => [{ a: [PITCH / 2, 0], b: [PITCH / 2, 0], r: 2.9 }], turns: [0, 2], clear: 1 },
      r220: { legs: n => [['1', 0, 0], ['2', n, 0]], net: { 1: 'LIGHT', 2: 'lamp' }, body: rod, turns: [0, 1, 2, 3], spans: [4, 5] },
      buzz: { stage: 1, legs: () => [['plus', 0, 0], ['minus', 3, 0]], net: { plus: '5V', minus: 'coil' }, body: () => [{ a: [1.5 * PITCH, 0], b: [1.5 * PITCH, 0], r: 6 }], turns: [0, 1, 2, 3] },
      npn: { stage: 1, legs: () => [['C', -1, 0], ['B', 0, 0], ['E', 1, 0]], net: { C: 'coil', B: 'base', E: 'GND' }, body: () => [box(0, .65, 4.8, 3.6)], turns: [0, 2] },
      r1000: { stage: 1, legs: n => [['1', 0, 0], ['2', n, 0]], net: { 1: 'BUZZER', 2: 'base' }, body: rod, turns: [0, 1, 2, 3], spans: [4, 5] },
    },
    start: TIMER.at,
  };
};
