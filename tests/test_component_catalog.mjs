import { pairedEnds } from '../app/static/js/components/jumper.js';
import assert from 'node:assert/strict';
import { modelPreview, wireStop } from '../app/static/js/components/part-model.js';
import { modelContact, modelFor, models, boardContacts, position, stripLabel } from '../app/static/js/components/catalog.js';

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

// Changing a display's header order or using a related board must not select the same drawing.
const match = (facts, extra = {}) => modelFor({ ...extra, electrical_facts: facts })?.id;
assert.equal(modelFor(null), null);
assert.equal(match({}, {name: 'XIAO ESP32S3'}), undefined);
assert.equal(match({kind: 'mcu', arduino_board: 'XIAO_ESP32S3'}), 'xiao');
assert.equal(match({kind: 'mcu', arduino_board: 'XIAO_ESP32C3'}), undefined);
const screen = {
  kind: 'display', arduino_header: 'Adafruit_GC9A01A.h',
  pins: ['RST', 'CS', 'DC', 'SDA', 'SCL', 'GND', 'VCC'].map(label => ({label})),
};
assert.equal(match(screen), 'gc9a01');
assert.equal(match({...screen, arduino_header: ''}), undefined);
assert.equal(match({...screen, pins: [...screen.pins].reverse()}), undefined);
assert.equal(match({...screen, pins: [...screen.pins, null]}), undefined);
assert.equal(match({kind: 'breadboard', bb_rows: 30}), 'half');
assert.equal(match({kind: 'breadboard', bb_rows: 17}), undefined);
const button = {kind: 'button', pins: [{label:'1'}, {label:'2'}]};
assert.equal(match(button), undefined);
assert.equal(modelPreview({ electrical_facts: button }), '');
assert.match(modelPreview({ id: 'a"b', electrical_facts: button, name: 'Tactile switch', subtitle: 'Normally open' }),
  /<part-preview data-id="a&quot;b"/);
assert.equal(match(button, {name:'Tactile switch', subtitle:'Normally open'}), 'sx27');
assert.equal(match(button, {name:'Tactile switch', subtitle:'Normally closed'}), undefined);

const sampleBoard = structuredClone(fixture);
const facts = sampleBoard.electrical_facts;
facts.kind = 'mcu';
facts.pins[12] = { side: 'R', label: 'D8', gpio: 'GPIO7', also: ['SCK'] };
facts.pins.push({ label: 'PAD' });
for (const name of ['D8', ' gpio7 ', 'SCK']) {
  const contact = modelContact(sampleBoard, name);
  assert.equal(contact.index, 12);
  assert.equal(contact.labels[contact.index], 'D8');
}
for (const name of ['D8/D9', 'D8, D9', '7', 'VUSB', 'PAD', null, '']) {
  assert.equal(modelContact(sampleBoard, name), null);
}
const stopsForPair = [{item:{electrical_facts:screen},pin:'SCL'}, {item:sampleBoard,pin:'SCK'}];
assert.deepEqual(pairedEnds(stopsForPair).map(e=>e.contact.index),[12,4]);
assert.equal(pairedEnds([...stopsForPair,stopsForPair[0]]),null);
assert.equal(pairedEnds([stopsForPair[0],stopsForPair[0]]),null);
facts.pins.at(-1).also = ['sck'];
assert.equal(modelContact(sampleBoard, 'SCK'), null);
assert.equal(pairedEnds(stopsForPair),null);
facts.pins[3].side = '';
assert.equal(modelContact(sampleBoard, 'D8'), null);
assert.equal(modelContact({electrical_facts:screen}, 'SCL').index, 4);
assert.equal(modelContact({electrical_facts:screen}, 'SCK'), null);
assert.equal(modelContact({electrical_facts:button, name:'Tactile switch', subtitle:'Normally open'}, '1'), null);
assert.equal(modelContact({electrical_facts:{kind:'breadboard', bb_rows:30}}, '1'), null);
assert.equal(modelContact(null, 'D8'), null);

const display = {src:{id:'screen', electrical_facts:screen}, displayName:'Screen', owned:false};
assert.match(wireStop(display, 'DISP1', 'SCL', false), /data-source="shop"/);
assert.doesNotMatch(wireStop(display, 'DISP1', 'SCL', true), /wire-preview|Inspect/);
const stops = [
  wireStop(display, 'DISP1', 'GND', false),
  wireStop({src:{electrical_facts:button}}, 'BTN1', '2', false),
  wireStop(null, 'Unknown <part>', '', false),
].join('');
assert.equal(stops.match(/<wire-preview/g).length, 1);
assert.match(stops, /BTN1 · 2/);
assert.match(stops, /does not identify a button leg/);
assert.match(stops, /Unknown &lt;part&gt; · No pin label/);
