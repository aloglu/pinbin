// Connection names refer to constants, never to indexes or helper parameters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assignPins, programPins } from '../../pinbin/static/js/engine/pins.js';
import { pinRole, jobOf } from '../../pinbin/static/js/engine/project.js';
import { projectWarnings } from '../../pinbin/static/js/engine/limits.js';
import { programCheck, programError } from '../../pinbin/node/program.js';

const sketch = (decl, body) => `const byte LEFT = 4, RIGHT{5};\n${decl}\nvoid setup() { ${body} }\nvoid loop() {}`;
test('read pin uses through lists, parameters, structures, objects and conditional expressions', () => {
  const list = 'const byte P[] = {LEFT, RIGHT};';
  for (const [head, body] of [
    [list, 'for (int i = 0; i < 2; ++i) digitalWrite(P[i], HIGH);'],
    [list, 'for (byte p : P) { pinMode(p, OUTPUT); }'],
    ['void send(int p) { digitalWrite(p, HIGH); }', 'send(LEFT); send(RIGHT);'],
    ['', 'bool first = false; digitalWrite(first ? LEFT : RIGHT, HIGH);'],
    ['struct Channel { byte id; bool on; }; Channel c[] = {{LEFT, false}, {RIGHT, true}};', 'for (auto &q : c) digitalWrite(q.id, HIGH);'],
    ['class Channel { byte id; public: Channel(byte p) : id(p) {} void send() { digitalWrite(id, HIGH); } }; Channel a(LEFT), b(RIGHT);', 'a.send(); b.send();']
  ]) {
    const code = sketch(head, body);
    assert.equal(programError(code), '');
    assert.deepEqual([...programPins(code).uses].sort(), ['LEFT', 'RIGHT'], body);
    assert.equal(programPins(code).unresolved.size, 0);
    for (const n of ['LEFT', 'RIGHT']) assert.equal(pinRole(code, n), 'out');
  }
  const one = sketch(list, 'analogRead(P[1]);');
  assert.equal(jobOf(one, 'RIGHT'), 'measure');
  assert.equal(jobOf(one, 'LEFT'), 'any');
  assert.ok(projectWarnings([], sketch('', 'digitalRead(choosePin());'), 'main').some(c => c[1] == 'Check the program pins'));
});

test('rewrite only the pin declarations, even for the last enum member and a longer pin number', () => {
  for (const source of ['const byte LEFT = 4, RIGHT{5};', 'enum Pins { LEFT = 4, RIGHT = 5 };', '#define LEFT 4\n#define RIGHT 5']) {
    const rest = '\n// LEFT = 4;\nvoid setup() { const char *s = "RIGHT = 5;"; digitalWrite(RIGHT, HIGH); } void loop() {}';
    const code = assignPins(source + rest, { LEFT: true, RIGHT: true }, n => n == 'LEFT' ? 23 : 14);
    assert.equal(code, source.replace('4', '23').replace('5', '14') + rest);
    assert.equal(programError(code), '');
  }
});

test('follow aliases, modes, casts and numeric bases without guessing at an expression', () => {
  const source = sketch('const byte ALIAS = LEFT; void mode(byte n, byte kind) { pinMode(n, kind); }',
    'mode(ALIAS, INPUT_PULLUP); mode((byte) RIGHT, OUTPUT);');
  assert.equal(pinRole(source, 'LEFT'), 'in');
  assert.equal(pinRole(source, 'RIGHT'), 'out');
  assert.equal(programPins(source).unresolved.size, 0);
  assert.deepEqual([...programPins(sketch('', 'digitalRead(0x04); digitalRead(0b101u);')).uses], ['4', '5']);
  const calc = 'enum Pins { LIGHT = 1 + 2 }; void setup() { digitalWrite(LIGHT, HIGH); } void loop() {}';
  assert.deepEqual([...programPins(calc).unresolved], ['digitalWrite']);
  assert.equal(assignPins(calc, { LIGHT: true }, () => 8), calc);
  assert.equal(pinRole(sketch('', 'digitalWrite(pickPin(), HIGH);'), 'LEFT'), 'unknown');
});

test('distinguish a pin argument from a count, expression, field or index', () => {
  const read = arg => programPins(sketch('const int P[] = { LEFT, RIGHT };', 'digitalRead(' + arg + ');'));
  for (const arg of ['(LEFT)', 'byte(LEFT)', 'uint16_t(LEFT)', 'int(LEFT)', 'digitalPinToInterrupt(LEFT)', 'P[0]']) {
    assert.deepEqual([...read(arg).uses], ['LEFT'], arg);
    assert.equal(read(arg).unresolved.size, 0, arg);
  }
  for (const arg of ['choose(LEFT)', 'tinybyte(LEFT)', 'byteCount(LEFT)', 'P[12]', 'library.pin', 'device->id', 'LEFT + RIGHT']) {
    assert.deepEqual([...read(arg).uses], [], arg);
    assert.deepEqual([...read(arg).unresolved], ['digitalRead'], arg);
  }
  assert.deepEqual([...read('LED_BUILTIN').uses], []);
  assert.equal(read('LED_BUILTIN').unresolved.size, 0);
  for (const index of ['i', 'i2']) assert.deepEqual([...read('P[' + index + ']').uses], ['LEFT', 'RIGHT']);
  for (const index of ['1u', '0x1', '0b1']) assert.deepEqual([...read('P[' + index + ']').uses], ['RIGHT']);
  const mixed = sketch('const int DELAY = 10;', 'shiftOut(LEFT, RIGHT, MSBFIRST, DELAY);');
  assert.deepEqual([...programPins(mixed).uses], ['LEFT', 'RIGHT']);
  assert.equal(assignPins(mixed, { RIGHT: 1 }, () => 20), mixed.replace('{5}', '{20}'));
  const source = 'enum class Out { A = 4 }; void setup() { digitalWrite(Out::A, HIGH); } void loop() {}';
  assert.deepEqual([...programPins(source).uses], ['A']);
  for (const mode of ['0', '1', 'OUTPUT', 'INPUT_PULLDOWN']) assert.equal(programPins(sketch('', 'pinMode(LEFT, ' + mode + ');')).unresolved.size, 0);
  assert.deepEqual([...programPins(sketch('', 'pinMode(LEFT, getMode());')).unresolved], ['pinMode']);
});

test('the condition in a pin expression is not the receiving pin', () => {
  const code = sketch('const byte MODE = 3;', 'pinMode(MODE, INPUT_PULLUP); analogWrite(MODE ? LEFT : RIGHT, 120);');
  assert.equal(jobOf(code, 'MODE'), 'any');
  assert.equal(pinRole(code, 'MODE'), 'in');
  for (const n of ['LEFT', 'RIGHT']) assert.equal(jobOf(code, n), 'dim');
});

test('array dimensions are not pins and each subscript selects from the previous row', () => {
  const list = 'const byte GRID[2][2] = {{LEFT, RIGHT}, {RIGHT, LEFT}};';
  const pins = index => [...programPins(sketch(list, 'digitalWrite(GRID' + index + ', HIGH);')).uses];
  assert.deepEqual(pins('[0][1]'), ['RIGHT']);
  assert.deepEqual(pins('[1][1]'), ['LEFT']);
  assert.deepEqual(pins('[i][1]'), ['RIGHT', 'LEFT']);
  assert.deepEqual(pins('[0][j]'), ['LEFT', 'RIGHT']);
  assert.deepEqual(pins('[i][j]'), ['LEFT', 'RIGHT']);
  assert.deepEqual(pins('[2][0]'), []);
});

test('ordinary C++ syntax and compiler extensions do not hide a real error', () => {
  const wrap = body => 'void setup() {\n  ' + body + '\n}\nvoid loop() {}';
  for (const body of ['value = ~value;', 'port.write(~value);', 'print("%" PRIu32 " ticks", value);',
    'if (not a and b or c) act();', 'if IS_READY(key) act();']) {
    assert.equal(programError(wrap(body)), '', body);
    assert.match(programError(wrap(body + '\nint missing = ;')), /syntax/, body);
  }
  for (const body of ['port.write(~value)', 'value = ~;', 'print("%" PRIu32 " ticks", value)', 'if (true { tick(); }', 'value = ~value; {'])
    assert.match(programError(wrap(body)), /syntax/, body);
  for (const decl of ['struct Packet { int n; } __attribute__((packed));',
    'struct Packet { int n; } __attribute__((aligned(4)));', 'class Light { public: void start() {}; void end() {}; };',
    '#include "port.h"\r\n#include "log.h"\r\n'])
    assert.equal(programError(decl + '\n' + wrap('')), '', decl);
  const example = wrap('value = ~value;').replaceAll('\n', '\r\n');
  assert.match(programCheck(example).check, /line 2\..*Compile/);
  assert.deepEqual(programCheck(wrap('value = !value;')), {});
});

test('different conditional builds can supply the entry points or open one shared block', () => {
  const defs = 'void setup() {}\nvoid loop() {}';
  const choice = '#if FIRST\n' + defs + '\n#elif SECOND\n' + defs + '\n#else\n' + defs + '\n#endif\n';
  assert.match(programCheck(choice).check, /line 2/);
  assert.equal(programError('#ifndef ALT\n#if FAST\n' + defs + '\n#else\n' + defs + '\n#endif\n#else\n' + defs + '\n#endif'), '');
  for (const bad of [defs + '\nvoid loop() {}', '#ifdef READY\n' + defs + '\n' + defs + '\n#endif',
    '#if ACTIVE\nvoid setup() {}\n#endif', 'void loop() {}\n// void setup() {}'])
    assert.match(programError(bad), /setup and loop/);
  const shared = 'void setup() {\n#if MODE\nif (a) {\n#else\nif (b) {\n#endif\nwork();\n}\n}\nvoid loop() {}';
  assert.match(programCheck(shared).check, /line 4/);
  assert.match(programError(shared.replace('work();', 'work()')), /syntax/);
  assert.match(programError(shared.replace('if (b)', 'if (b')), /syntax/);
});

test('preserve diagnostic lines and distinguish directives from the rest of a sketch', () => {
  const defs = 'void setup ( void ) { }\nvoid loop ( ) { }';
  assert.deepEqual(programCheck('  # ifdef OPTIONAL\nint x;\n # endif\n' + defs), {});
  const both = '  # ifdef BOARD\n' + defs + '\n # else\n' + defs + '\n # endif';
  assert.match(programCheck(both).check, /line [24]/);
  const prefix = 'struct Point { int x; } __attribute__((\npacked\n));\n';
  assert.match(programError(prefix + 'void setup() {\nint x = ;\n}\nvoid loop() {}'), /line 5/);
  const extra = 'struct Lamp { ~Lamp() {} };\nvoid setup(){\n x = ~x;\n if  IS_HIGH(3)   f();\n print("%"   PRIu32  " ticks", x);\n}\nvoid loop(){}';
  assert.match(programCheck(extra.replaceAll('\n', '\r')).check, /line 3/);
  assert.match(programError(extra.replace('~x;', '~x')), /syntax/);
});

test('unreadable or deeply nested indexes cannot supply a pin number', () => {
  const grid = 'const byte GRID[2][2] = {{LEFT, RIGHT}, {RIGHT, LEFT}};';
  const read = index => programPins(sketch(grid, 'digitalRead(GRID' + index + ');'));
  assert.deepEqual([...read('[0][1 - i]').uses], ['LEFT', 'RIGHT']);
  for (const index of ['[0][1][0]', '[0][0] + n', '[0][20]']) {
    assert.deepEqual([...read(index).uses], []);
    assert.deepEqual([...read(index).unresolved], ['digitalRead']);
  }
  for (const count of [12, 13]) {
    const nested = 'const byte P' + '[1]'.repeat(count) + ' = ' + '{'.repeat(count) + 'LEFT' + '}'.repeat(count) + ';';
    const info = programPins(sketch(nested, 'digitalRead(P' + '[0]'.repeat(count) + ');'));
    assert.deepEqual([...info.uses], count == 12 ? ['LEFT'] : []);
    assert.equal(info.unresolved.has('digitalRead'), count == 13);
  }
});
