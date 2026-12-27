// What the page says about the records, and how it finds them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, python } from './load.mjs';

const part = (id, name, more = {}) => ({ id, rev: 1, name, type: 'Small parts', owned: 0, ...more });
const buy = (id, p, want, state, order) => ({ id, rev: 1, part: p, want, state, order });
const WORKSHOP = {
  part: [
    part('res', 'Resistor, 220 Ω', { owned: 20, what: 'It holds electricity back.', place: 'Blue box' }),
    part('res2', 'Resistor, 2.2 kΩ', { owned: 3 }),
    part('led', 'Red LED', { owned: 5, type: 'Lights and sound', what: 'It needs a [[resistor]] of [[Ground|the blue]] kind.', note: 'From the old lamp' }),
    part('kit', 'Box of screws', { count: 'About 100' }), part('air', 'Air sensor'), part('cap', 'Capacitor'), part('fan', 'Fan'), part('uno', 'Arduino', { model: 'CH340' }),
  ],
  buy: [buy('b1', 'air', 2, 'ordered', 'Blue shop'), buy('b2', 'air', 1, 'ordered', ''), buy('b3', 'cap', 9, 'buy', ''), buy('b4', 'fan', 1, 'arrived', ''), buy('b5', 'res', 9, 'ordered', '')],
};
const js = await load(WORKSHOP);
const found = q => [...js(`search(${JSON.stringify(q)})`)];

test('the code itself knows no part, no drawing, no pin, no source and no project', async () => { // Everything comes from the records of the person
  const TABLES = ['P', 'PLAN', 'PINS', 'ART', 'SHAPES', 'FIT', 'PADS', 'SRC', 'ORG'], empty = await load(), has = Object.fromEntries(TABLES.map(t => [t, [...empty(`Object.keys(${t})`)]]).filter(([, l]) => l.length));
  assert.deepEqual(has, { PINS: ['bands'], ART: ['bands'] }, 'only the resistor of the tool that reads the stripes'); assert.deepEqual([...empty(`search('a')`)], []); assert.deepEqual([...empty('places()')], []);
  assert.equal(js('Object.keys(P).length'), WORKSHOP.part.length);
});

test('the count says what is there, then what is on its way', () => {
  const says = id => js(`countSay(P['${id}'])`);
  assert.equal(says('res'), '20 owned');
  assert.equal(says('kit'), 'Not counted');
  assert.equal(says('air'), '3 ordered');
  assert.equal(says('cap'), 'To buy');
  assert.equal(says('fan'), 'None'); // It arrived, and then somebody counted none
});

test('a part that the person does not have yet stands in To Buy only', () => {
  const row = id => js(`toCome(P['${id}'])?.id`); assert.deepEqual(['air', 'cap'].map(row).map(x => js(`BUY['${x}'].part`)), ['air', 'cap'], 'ordered, and still to buy'); for (const id of ['kit', 'fan', 'res']) assert.equal(row(id), undefined, id);
  const c = js(`(p => { const n = p.owned, before = !!toCome(p); p.owned = 1; const after = !!toCome(p); p.owned = n; return [before, after].join(); })(P.cap)`); assert.equal(c, 'true,false', 'with one of them it is a part, also when more are on the list');
});

test('similar parts are the same kind of thing', () => {
  const kin = (name, names) => [...js(`similarTo({ id: 'me', name: ${JSON.stringify(name)}, type: 'A' }, ${JSON.stringify(names.map((n, i) => ({ id: 'x' + i, name: n, type: 'A' })).concat({ id: 'me', name, type: 'A' }, { id: 'far', name, type: 'B' }))}).map(x => x.name)`)];
  assert.deepEqual(kin('Red LED, 5 mm', ['Buzzer', 'Yellow LED, 5 mm', 'Box of LEDs, 90 pieces']), ['Box of LEDs, 90 pieces', 'Yellow LED, 5 mm', 'Buzzer']); // The same kind first
  const eight = ['Brush', 'Meter', 'Solder', 'Stand', 'Tweezers', 'Cutter', 'Mat', 'Iron'];
  assert.equal(kin('Pump', eight).length, 8);
  assert.deepEqual(kin('Pump', [...eight, 'Glue']), []); // Too many other things
  assert.deepEqual(kin('Pump', [...eight, 'Small pump']), ['Small pump']);
});

test('search looks at the name first, then the other fields', () => {
  assert.deepEqual(found('resistor'), ['res', 'res2', 'led']);
  assert.deepEqual(found('220'), ['res']);
  assert.deepEqual(found('2k2'), ['res2']); // The way that it is printed on some parts
  assert.deepEqual(found('ch340'), ['uno']);
  assert.deepEqual(found('blue box'), ['res']);
  assert.deepEqual(found('lamp red'), ['led']); // Each word may come from another field
  assert.deepEqual(found('red zebra'), []);
  assert.deepEqual(found('  '), []);
});

test('a part takes its drawing only from its own record, never from its name or its id', async () => {
  const j = await load({ part: [part('uno', 'Arduino Uno'), part('my-red', 'B', { shape: { ready: 'led', color: 'red' } }), part('thing', 'C', { look: 'ledr' })] }); // look: from an older Pinbin
  assert.equal(j('P.uno.look'), '');
  assert.match(j('P["my-red"].look'), /^own-my-red-/);
  assert.ok(j('P["my-red"].m3 === SHAPES[P["my-red"].look].m3 && P["my-red"].m3[0] == "led"'));
  assert.equal(j('P.thing.look'), '');
});

test('newer records replace the old ones completely', async () => {
  const j = await load(WORKSHOP);
  j(`take({ version: 9, part: [{ id: 'new', rev: 1, name: 'New lamp', type: 'Lights and sound', owned: 1 }], buy: [], project: [], build: [] })`);
  assert.equal(j('Object.keys(P).join()'), 'new');
  assert.equal(j('Object.keys(BUY).length + "," + VERSION'), '0,9');
  assert.equal(j('search("resistor").length + "," + search("lamp").length'), '0,1');
});

test('history says what each change did', () => {
  const say = d => js(`didSay(${JSON.stringify(d)})`);
  assert.equal(say({ do: 'count', was: 3, now: 5 }), '3 → 5 owned');
  assert.equal(say({ do: 'create', kind: 'part' }), 'Added to Pinbin');
  assert.equal(say({ do: 'create', kind: 'buy' }), 'On the To Buy list');
  assert.equal(say({ do: 'remove' }), 'Removed');
  assert.equal(say({ do: 'restore' }), 'Brought back');
  const set = (k, was, now) => say({ do: 'edit', set: { [k]: [was, now] } });
  assert.equal(set('place', null, 'Red box'), 'Place: Red box');
  assert.equal(set('place', 'Red box', 'Shelf'), 'Place: Red box → Shelf');
  assert.equal(set('place', 'Red box', null), 'Place cleared');
  assert.equal(set('note', null, 'x'.repeat(60)), 'Note changed');
  assert.equal(set('facts', null, []), 'Facts changed');
  assert.equal(set('state', 'buy', 'ordered'), 'Ordered');
  assert.equal(set('want', 1, 4), 'Number to buy: 1 → 4');
});

test('each field of a record has a name in words', async () => {
  const keys = JSON.parse(python('import json; from pinbin.kinds import KINDS; print(json.dumps(sorted({k for f in KINDS.values() for k in f})))'));
  assert.deepEqual(keys.filter(k => !js(`FIELD['${k}']`)), []);
});
