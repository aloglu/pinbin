// Find a resistor, and the holes of a breadboard: the numbers behind the two pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const part = (id, name, owned, more = {}) => ({ id, rev: 1, name, type: 'Small parts', owned, ...more });
const js = await load({
  part: [part('r220', 'Resistor, 220 Ω', 9), part('r470', 'Resistor, 470 Ω', 0, { fit: { ohm: 470 } }), part('odd', 'Resistor, 4.7 kΩ', 0, { count: 'Some' }), part('maybe', 'Resistor, 33 Ω', 0, { count: 'Maybe in your box' }), part('kit', 'Box of resistors, 300 pieces', 1), part('ldr', 'Light resistor board', 1), part('bread', 'Breadboard', 2, { shape: { ready: 'breadboard', size: 'half' } }), part('bread-long', 'Breadboard', 1, { shape: { ready: 'breadboard', size: 'full' } }), part('bread-tiny', 'Breadboard', 1, { shape: { ready: 'breadboard', size: 'mini', color: '#b3282d' } })],
}), get = x => JSON.parse(js(`JSON.stringify(${x})`));

// The color code of IEC 60062: black 0, brown 1, red 2, orange 3, yellow 4, green 5, blue 6, violet 7, gray 8, white 9. Gold is ×0.1 or 5 %, silver ×0.01 or 10 %, brown 1 %, red 2 %.
const CODE = [
  [220, 5, 'Red Red Black Black Brown'], [220, 4, 'Red Red Brown Gold'], [4700, 4, 'Yellow Violet Red Gold'], [4700, 5, 'Yellow Violet Black Brown Brown'], [1e6, 4, 'Brown Black Green Gold'], [1e6, 5, 'Brown Black Black Yellow Brown'],
  [10000, 5, 'Brown Black Black Red Brown'], [330, 4, 'Orange Orange Brown Gold'], [68000, 4, 'Blue Gray Orange Gold'], [4.7, 4, 'Yellow Violet Gold Gold'], [4.7, 5, 'Yellow Violet Black Silver Brown'], [91, 5, 'White Brown Black Gold Brown'],
];
test('a size gives its stripes, and the stripes give the size', () => {
  for (const [ohm, n, want] of CODE) {
    assert.equal(get(`(FIND.v = bandsFor(10, ${n}), findSize(${ohm}), FIND.v.map(c => HUE[c]).join(' '))`), want, `${ohm} with ${n}`);
    assert.ok(Math.abs(get('bandOhm(FIND.v)') - ohm) < ohm * 1e-9);
  }
});

test('what each stripe means, and which colors it can have', () => {
  assert.deepEqual(get('(FIND.v = [2, 2, 0, 0, 1], FIND.v.map((c, i) => bandSay(FIND.v, i).replace(NB, " ")))'), ['2', '2', '0', '×1', '±1 %']);
  assert.deepEqual(get('(FIND.v = [4, 7, 2, 10], FIND.v.map((c, i) => bandSay(FIND.v, i).replace(NB, " ")))'), ['4', '7', '×100', '±5 %']);
  const can = i => get(`huesFor([4, 7, 2, 10], ${i}).filter(h => h[1]).map(h => HUE[h[0]]).join(' ')`), all = 'Brown Red Orange Yellow Green Blue Violet Gray White';
  assert.equal(can(0), all); assert.equal(can(1), 'Black ' + all);
  assert.equal(can(2), 'Black Brown Red Orange Yellow Green Blue Gold Silver'); assert.equal(can(3), 'Brown Red Green Blue Violet Gold Silver');
  for (const i of [0, 1, 2, 3]) assert.deepEqual(get(`huesFor([4, 7, 2, 10], ${i}).slice(0, 8).map(h => h[0])`), [0, 1, 2, 3, 4, 5, 6, 7]); // The colors keep their places
});

test('the size can be written in every usual way', () => {
  for (const [t, ohm] of [['220', 220], ['220 ohm', 220], ['220 Ω', 220], ['4.7k', 4700], ['4,7 k', 4700], ['4k7', 4700], ['4.7 kΩ', 4700], ['1M', 1e6], ['2m2', 2.2e6], ['4R7', 4.7], ['10 kohms', 10000], ['330 ohm resistor', 330]]) assert.equal(get(`ohmsOf(${JSON.stringify(t)})`), ohm, t);
  for (const t of ['', 'red', '0', '-5', '4.7.1', '99M', '1e3', '220 mm', 'k']) assert.equal(get(`ohmsOf(${JSON.stringify(t)})`), 0, t);
});

test('changes keep what the person set', () => {
  assert.deepEqual(get('(FIND.v = [2, 2, 0, 0, 2], findSize(1000), FIND.v)'), [1, 0, 0, 1, 2]); // The last stripe stays
  assert.deepEqual(get('(FIND.v = [2, 2, 1, 10], findSize(4990), FIND.v)'), [4, 9, 9, 1, 1]); // Three digits need five stripes
  assert.deepEqual(get('(FIND.v = [2, 2, 0, 0, 1], findCount(4), FIND.v)'), [2, 2, 1, 10]);
  assert.deepEqual(get('(FIND.v = [2, 2, 1, 11], findCount(4), FIND.v)'), [2, 2, 1, 11]);
  assert.deepEqual(get('(FIND.v = [2, 2, 1, 10], findHue(1, 7), FIND.v)'), [2, 7, 1, 10]);
  assert.equal(get('(openFind("find-resistor-4700"), bandOhm(FIND.v))'), 4700);
  assert.deepEqual(get('(FIND.v = [2, 2, 1, 11], openFind("find-resistor-220"), FIND.v)'), [2, 2, 1, 11]); // The same size: nothing changes
  assert.equal(get('(openFind("find-resistor-abc"), openFind("part-uno"), bandOhm(FIND.v))'), 220);
});

test('it names the part that the person owns, and says when there is none', () => {
  const said = ohm => get(`(FIND.typed = null, FIND.v = bandsFor(${ohm}, 5), readFind(0))`), clean = t => t.replaceAll('\u00a0', ' ');
  assert.equal(clean(said(220).title), '220 Ω. You own 9.'); assert.match(said(220).does, /data-go="part-r220"/);
  assert.equal(clean(said(470).title), '470 Ω. You own none.');
  assert.equal(clean(said(4700).title), '4.7 kΩ. Not counted yet.');
  assert.equal(clean(said(33).title), '33 Ω. Not counted yet.');
  const none = said(560); assert.equal(clean(none.title), '560 Ω'); assert.match(none.text, /Look in your box of resistors, 300 pieces\./); assert.match(none.does, /part-kit/);
  assert.match(get('(FIND.v = [2, 3, 0, 0, 1], findHue(1, 3), readFind(0).text)'), /not a usual size/); // 230 Ω is in no usual row of sizes
  assert.match(get('(FIND.v = [2, 2, 0, 0, 1], FIND.typed = "22x", readFind(0).text)'), /cannot read this size/);
  assert.equal(get('isResistor(P.ldr)'), false); assert.equal(get('isResistor(P.kit)'), true);
});

test('the search offers it for a size or a word about resistors', () => {
  for (const [q, want] of [['220 ohm', 220], ['4k7', 4700], ['220', 220], ['470', 470], ['resistor', 'any'], ['stripes', 'any'], ['res', 'any'], ['find resistor', 'any'], ['5', 0], ['16', 16], ['235', 0], ['re', 0], ['red led', 0], ['screw', 0], ['', 0]]) assert.equal(get(`findFor(${JSON.stringify(q)})`), want, q);
});

test('names under the stripes never touch, and stay inside', () => {
  for (const [xs, ws, from, to] of [[[70, 102, 127, 152, 198], [18, 18, 18, 60, 55], 2, 330], [[10, 20, 30], [40, 40, 40], 0, 200], [[180, 190, 195], [40, 40, 40], 0, 200]]) {
    const x = get(`spread(${JSON.stringify(xs)}, ${JSON.stringify(ws)}, ${from}, ${to})`);
    x.forEach((v, i) => { assert.ok(v - ws[i] / 2 >= from - .01 && v + ws[i] / 2 <= to + .01, `inside: ${x}`); if (i) assert.ok(v - x[i - 1] >= (ws[i] + ws[i - 1]) / 2 - .5, `apart: ${x}`); });
  }
  assert.deepEqual(get('spread([50, 150], [20, 20], 0, 300)'), [50, 150]); // Enough space: straight under the stripe
});

test('the metal joins the right holes on each kind of breadboard', () => { // 400, 830 and 170 holes: the maker’s sheets of BB400, BB830 and BB170
  for (const [k, holes, cols, lines, long] of [['half', 400, 30, 4, 25], ['full', 830, 63, 4, 50], ['mini', 170, 17, 0, 0], ['screw', 170, 17, 0, 0]]) {
    const l = get(`stripsOf(BREADS.${k})`), of = x => l.filter(s => s.k == x), at = l.flatMap(s => s.at.map(p => p.map(v => v.toFixed(2)).join()));
    assert.equal(at.length, holes, k); assert.equal(new Set(at).size, holes); // Each hole belongs to one strip only
    assert.equal(of('five').length, 2 * cols); assert.ok(of('five').every(s => s.at.length == 5 && new Set(s.at.map(p => p[0])).size == 1));
    assert.equal(of('minus').length + of('plus').length, lines); assert.ok([...of('minus'), ...of('plus')].every(s => s.at.length == long && new Set(s.at.map(p => p[1])).size == 1));
    assert.equal(of('gap').length, 1);
    l.forEach((s, i) => s.at.forEach(([x, y]) => assert.equal(get(`stripNear(BREADS.${k}, ${x}, ${y})`), i))); // A press on a hole finds its own strip
  }
});

test('names of holes agree with the board, and the lines have their warning', () => {
  const ten = get('readStrip(P.bread, 39)'), at = get('stripsOf(BREADS.half)[39].at'); assert.match(ten.title, /a10 to e10/); assert.deepEqual(at.at(-1), get("hole('a10')")); assert.deepEqual(at[0], get("hole('e10')"));
  assert.match(get('readStrip(P.bread, 0).title'), /f1 to j1/); assert.deepEqual(get('stripsOf(BREADS.half)[0].at[0]'), get("hole('j1')"));
  assert.match(get("readStrip(P['bread-tiny'], 3).title"), /^These five/); // No names are printed on it
  const l = get('stripsOf(BREADS.half)').map((s, i) => [s, i]).filter(([s]) => /us$/.test(s.k));
  assert.deepEqual(l.map(([s]) => [s.k, s.front]), [['minus', false], ['plus', false], ['minus', true], ['plus', true]]); assert.deepEqual(l[3][0].at[0], get("hole('bp1')"));
  for (const [, i] of l) assert.match(get(`readStrip(P.bread, ${i}).text`), /cut the line in the middle.*A beep: one line. Silence: two lines/);
  assert.match(get('readStrip(P.bread, 64).title'), /Nothing is joined/);
  // A breadboard with +-+- rails swaps the + and − metal strips on both sides
  const flipped = get(`stripsOf(boardOf({ look: 1, m3: ['bread', 'half', '#f3f1ea', '+-+-'] }))`).filter(s => /us$/.test(s.k)).sort((a, b) => a.at[0][1] - b.at[0][1]);
  assert.deepEqual(flipped.map(s => [s.k, s.front]), [['plus', false], ['minus', false], ['plus', true], ['minus', true]]);
  assert.deepEqual(flipped[0].at[0], get(`hole('tp1', breadWith(BREADS.half, '+-+-'))`));
  assert.deepEqual(flipped[3].at[0], get(`hole('bn1', breadWith(BREADS.half, '+-+-'))`));
});
