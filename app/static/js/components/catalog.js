// Reference models are illustrations. Never use them to populate electrical_facts.
// A model supplies its own controls and geometry through a shared family.
import { pinsBySide } from '../board-spec.js';

export const models = [
  {
    id: 'xiao', family: 'board', title: 'XIAO ESP32S3', tab: 'XIAO',
    board: 'XIAO_ESP32S3', rows: 7,
    // Text visible on the photographed sample. Never use a marking as a pin alias.
    markings: { 7: 'VUSB' },
    source: 'Seeed Studio pin map', url: 'https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/',
    note: 'Keep the USB socket at the top. The sides swap when you turn the board over. Check the marks on your board.',
  },
  {
    id: 'gc9a01', family: 'screen', title: 'GC9A01', tab: 'Display',
    header: 'Adafruit_GC9A01A.h',
    source: 'Seven-pin module photo · front view',
    note: 'This example has the pins at the bottom. Other screens can use a different order.',
    clockNote: 'The clock uses the time on this device.',
    contacts: [
      ['RST', 'Reset', 'Restarts the screen controller.'],
      ['CS', 'Chip select', 'Tells the screen to listen to the board.'],
      ['DC', 'Data or command', 'Tells the screen whether to expect a command or picture data.'],
      ['SDA', 'Picture data', 'Carries the picture from the board to the screen.'],
      ['SCL', 'Clock signal', 'Each pulse tells the screen when to read one bit of data.'],
      ['GND', 'Ground', 'Gives the current a path back to the board.'],
      ['VCC', 'Power input', 'The label alone does not tell you the correct voltage.'],
    ],
  },
  {
    id: 'sx27', family: 'button', title: 'Push button', tab: 'Button',
    source: 'SX 27 sample · photos and meter tests',
    note: 'Look at the underside with the mark `SX` above 27. The two marked legs are apart until you press the button. Other buttons can differ.',
    // Positions refer to the underside. Only these two physical positions were confirmed.
    contacts: [['1', 'Top left'], ['4', 'Bottom right']],
  },
  {
    id: 'half', family: 'breadboard', title: 'Breadboard', tab: 'Breadboard',
    columns: 30, banks: ['A–E', 'F–J'],
    source: 'Adafruit breadboard guide', url: 'https://learn.adafruit.com/breadboards-for-beginners/breadboards',
    note: 'This example shows only the center section. The long power strips are outside this view. The center gap keeps the two sides apart.',
  },
];

// Refuse to infer a pin map from a product name, an incomplete record or conflicting copies.
export function boardContacts(model, parts) {
  const layouts = [];
  for (const part of parts) {
    const facts = part.electrical_facts;
    if (facts?.arduino_board !== model.board) continue;
    if (!Array.isArray(facts.pins) || facts.usb !== 'top' || facts.pins.some(pin => !pin)) return null;
    const { L, R } = pinsBySide(facts);
    if (L.length !== model.rows || R.length !== model.rows) return null;
    const labels = [...L, ...R].map(pin => typeof pin.label === 'string' && pin.label.trim());
    if (labels.some(label => !label) || new Set(labels).size !== labels.length) return null;
    layouts.push(labels);
  }
  const first = layouts[0];
  return first && layouts.every(list => list.every((label, i) => label === first[i])) ? first : null;
}

export function position(model, i, back = false) {
  const left = (i < model.rows) !== back;
  return (left ? 'Left ' : 'Right ') + (i % model.rows + 1);
}

export function stripLabel(model, index) {
  return model.banks[Math.floor(index / model.columns)] + ' ' + (index % model.columns + 1);
}

// A match offers a visual reference only. It never supplies facts to a project.
export function modelFor(item) {
  const f = item?.electrical_facts;
  if (!f) return null;
  const pins = Array.isArray(f.pins) ? f.pins.map(p => p?.label) : [];
  const matches = models.filter(m => {
    switch (m.family) {
      case 'board':
        return f.kind === 'mcu' && f.arduino_board === m.board;
      case 'screen':
        return f.kind === 'display' && f.arduino_header === m.header &&
          pins.length === m.contacts.length && m.contacts.every(([label], i) => pins[i] === label);
      case 'breadboard':
        return f.kind === 'breadboard' && f.bb_rows === m.columns;
      case 'button':
        // Two logical contacts do not establish the four physical leg positions.
        return f.kind === 'button' && pins.length === 2 && pins[0] === '1' && pins[1] === '2' &&
          /\btactile\b/i.test(item.name) && /\bnormally open\b/i.test(item.subtitle);
      default:
        return false;
    }
  });
  return matches.length === 1 ? matches[0] : null;
}

// Resolve one saved wire end to one visible contact. A logical button contact,
// a breadboard group and an unplaced board pad do not identify a model pin.
export function modelContact(item, raw) {
  const model = modelFor(item);
  if (!model || !['screen', 'board'].includes(model.family)) return null;
  const token = value => typeof value === 'string' ? value.trim().toUpperCase() : '';
  const wanted = token(raw);
  if (!wanted || /[,/\s]/.test(wanted)) return null;

  const facts = item.electrical_facts;
  const board = model.family === 'board';
  const labels = board ? boardContacts(model, [item]) : model.contacts.map(c => c[0]);
  if (!labels) return null;
  // Include hidden pins when checking for ambiguous names. Do not treat
  // a number as a chip pin or a printed photo mark as an alias.
  const matches = facts.pins.filter(pin => {
    const aliases = Array.isArray(pin.also) ? pin.also : [];
    return [pin.label, pin.gpio, ...aliases].some(name => token(name) === wanted);
  });
  if (matches.length !== 1) return null;
  const { L, R } = pinsBySide(facts);
  const index = (board ? [...L, ...R] : facts.pins).indexOf(matches[0]);
  return index < 0 ? null : { model, labels, index };
}
