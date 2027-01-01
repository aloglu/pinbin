// Connection names refer to constants, never to indexes or helper parameters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assignPins, programPins } from '../../pinbin/static/js/engine/pins.js';
import { pinRole, jobOf } from '../../pinbin/static/js/engine/project.js';
import { projectWarnings } from '../../pinbin/static/js/engine/limits.js';
import { programError } from '../../pinbin/node/program.js';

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
