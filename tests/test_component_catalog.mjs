import assert from 'node:assert/strict';
import { models, boardContacts, position, stripLabel } from '../app/static/js/components/catalog.js';

assert.equal(new Set(models.map(m => m.id)).size, models.length);
const board = models.find(m => m.id === 'xiao');
const fixture = { name: 'XIAO ESP32S3', electrical_facts: {
  arduino_board: 'XIAO_ESP32S3', usb: 'top',
  pins: ['L', 'R'].flatMap(side => Array.from({length: 7}, (_, i) => ({side, label: side + i}))),
}};
const labels = fixture.electrical_facts.pins.map(p => p.label);
assert.deepEqual(boardContacts(board, [fixture, fixture]), labels);
assert.equal(boardContacts(board, [{name: fixture.name}]), null);
for (const change of [
  f => delete f.pins,
  f => f.usb = 'bottom', f => f.pins.pop(), f => f.pins.push(null),
  f => f.pins[0].label = ' ', f => f.pins[0].label = 'L1', f => f.pins.reverse(),
]) {
  const other = structuredClone(fixture);
  change(other.electrical_facts);
  assert.equal(boardContacts(board, [fixture, other]), null);
}
assert.equal(position(board, 7), 'Right 1');
assert.equal(position(board, 7, true), 'Left 1');
assert.equal(board.markings[7], 'VUSB');
assert.equal(boardContacts(board, [fixture])[7], 'R0');
assert.equal(position(board, 6), 'Left 7');
const breadboard = models.find(m => m.family === 'breadboard');
assert.equal(stripLabel(breadboard, 29), 'A–E 30');
assert.equal(stripLabel(breadboard, 30), 'F–J 1');
// Header order from the front photo with the pins below the display.
assert.deepEqual(models.find(m => m.id === 'gc9a01').contacts.map(c => c[0]),
  ['RST', 'CS', 'DC', 'SDA', 'SCL', 'GND', 'VCC']);
