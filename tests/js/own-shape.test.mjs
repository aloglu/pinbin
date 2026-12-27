// The 3D model that comes with a part record: which numbers Pinbin takes, and what it draws from them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { laid, moved } from '../../pinbin/static/js/engine/own-shape.js';
import { load, text } from './load.mjs';

const EVERY = JSON.parse(readFileSync(new URL('../models/every-shape.json', import.meta.url), 'utf8')), SHAPE = EVERY.newshape;
const js = await load(), get = x => JSON.parse(js(`JSON.stringify(${x})`)), wrong = (d, pins = EVERY.pins) => get(`wrongShape('x', ${JSON.stringify(d)}, ${JSON.stringify(pins)})`);
const near = (a, b, d = .001) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const PLATE = { is: 'plate', size: [20, 10], high: 2 }, small = (items, more = {}) => ({ from: { title: 'A', text: 'B' }, size: [20, 10], items: [PLATE, ...items], ...more });
const says = (d, re, pins = []) => { const l = wrong(d, pins); assert.ok(l.some(x => re.test(x)), `${re} is not in ${JSON.stringify(l)}`); }, fine = (d, pins = []) => assert.deepEqual(wrong(d, pins), []);

test('a model with every kind of thing is right, and so is the example in the guide', () => {
  fine(SHAPE, EVERY.pins);
  const kinds = new Set(JSON.stringify(SHAPE).match(/"is":"\w+"/g).map(x => x.slice(6, -1))); assert.deepEqual([...kinds].sort(), [...wrong(small([{ is: 'cone' }]))[0].split('one of: ')[1].split(', '), 'self'].sort(), 'every kind is in the test');
  const guide = text('guide/model.md'), d = JSON.parse(/```\n([^]*?)```/.exec(guide)[1]); fine(d, d.pins.map(p => ({ name: p.name })));
  for (const k of kinds) assert.ok(guide.includes('`' + k + '`') || guide.includes(`"is": "${k}"`), k); for (const m of get('MADE_OF')) assert.ok(guide.includes('`' + m + '`'), m);
});

test('a place: a turn goes to the right, a group moves its things, and the back is turned over like a page', () => {
  const at = d => get(`laid(${JSON.stringify(d)}).flatMap(o => o.at)`);
  const [a] = at({ items: [{ is: 'group', at: [10, 5, 1], turn: 90, items: [{ is: 'box', size: [2, 1, 1], at: [3, 0, 2], turn: 10 }] }] }); near(a.x, 10); near(a.y, 8); near(a.z, 3); near(a.a, 100); // Seen from above, right turns to the person
  assert.equal(at({ items: [{ is: 'group', every: [[0, 0], [5, 0]], items: [{ is: 'pad', every: [[0, 0], [1, 0], [2, 0]], r: 1 }] }] }).length, 6);
  const reach = i => get(`outer(${JSON.stringify({ size: [20, 10], thick: 1.6, items: [i] })})`).map(v => +v.toFixed(2));
  assert.deepEqual(reach({ is: 'box', size: [2, 1, 3], at: [4, 5, 1] }), [4, 5, 1, 6, 6, 4]);
  assert.deepEqual(reach({ is: 'box', size: [2, 1, 3], at: [4, 5], turn: 90 }), [3, 5, 0, 4, 7, 3]);
  assert.deepEqual(reach({ is: 'box', side: 'back', size: [2, 1, 3], at: [4, 5, 1] }), [14, 5, -5.6, 16, 6, -2.6]);
});

test('the room of each thing', () => {
  const room = i => get(`bounds(${JSON.stringify(i)})`).map(v => +v.toFixed(2) + 0), line = [[2, 0], [2, 5], [0, 6]];
  for (const [i, want] of [[{ is: 'round', line }, [-2, -2, 0, 2, 2, 6]], [{ is: 'round', line, to: 'back' }, [-2, -6, -2, 2, 0, 2]], [{ is: 'round', line, to: 'front' }, [-2, 0, -2, 2, 6, 2]], [{ is: 'round', line, to: 'left' }, [-6, -2, -2, 0, 2, 2]], [{ is: 'round', line, to: 'right' }, [0, -2, -2, 6, 2, 2]],
    [{ is: 'rail', line: [[0, 1], [4, 1], [4, 3]], long: 9 }, [0, 0, 1, 4, 9, 3]], [{ is: 'rail', line: [[0, 1], [4, 1], [4, 3]], long: 9, along: 'x' }, [0, 0, 1, 9, 4, 3]], [{ is: 'plate', line: [[1, 2], [5, 2], [5, 8]], high: 2 }, [1, 2, 0, 5, 8, 2]],
    [{ is: 'pin', long: 6 }, [-.32, -.32, 0, .32, .32, 6]], [{ is: 'pin', long: 6, to: 'down', base: true }, [-1.25, -1.25, -6, 1.25, 1.25, 2.5]], [{ is: 'socket', n: 3, high: 8.5 }, [-1.27, -1.27, 0, 6.35, 1.27, 8.5]], [{ is: 'chip', size: [4, 5, 1], legs: 4 }, [-.85, 0, 0, 4.85, 5, 1.12]], [{ is: 'pad', r: 1 }, [-1, -1, 0, 1, 1, .04]], [{ is: 'joint', r: 1 }, [-1, -1, 0, 1, 1, 1.1]], [{ is: 'print', size: [3, 2] }, [0, 0, 0, 3, 2, .02]]])
    assert.deepEqual(room(i), want, i.is + (i.to || i.along || ''));
});

test('the names of the pins must be the names of the record, on the part, each at its own place', () => {
  const pin = (name, at, more) => ({ name, at, kind: 'sig', side: 'b', ...more }), of = (...pins) => small([], { pins }), A = [{ name: 'A' }, { name: 'B' }];
  fine(of(pin('A', [5, 9, 1]), pin('B', [7.54, 9, 1])), A); fine(of(pin('A', [0, 0, 0]), pin('B', [20, 10, 2])), A);
  says(of(pin('B', [5, 9, 1]), pin('A', [7.54, 9, 1])), /pins 0: the name is B, but this pin of the record is A/, A);
  says(of(pin('A', [5, 9, 1])), /has 1 pins, and the part record has 2/, A); says(small([]), /has 0 pins/, A); says(of(pin('A', [5, 9, 1])), /has 1 pins, and the part record has 0/);
  says(of(pin('A', [5, 9, 1]), pin('B', [5.1, 9.1, 1])), /B is at the same place as A/, A); fine(of(pin('A', [5, 9, 1]), pin('B', [5, 9, 1.4])), A);
  for (const at of [[-.1, 5, 1], [20.1, 5, 1], [5, -.1, 1], [5, 10.1, 1], [5, 5, -1.1], [5, 5, 3.1]]) says(of(pin('A', at), pin('B', [9, 9, 1])), /A is not on the part/, A);
  says(of(pin('A', [5, 9]), pin('B', [9, 9, 1])), /at must be/, A); says(of(pin('A', [5, 9, 1], { kind: 'power' }), pin('B', [9, 9, 1])), /kind must be/, A); says(of(pin('A', [5, 9, 1], { side: 'left' }), pin('B', [9, 9, 1])), /side says/, A); says(of(pin('A', [5, 9, 1], { x: 1 }), pin('B', [9, 9, 1])), /x is not a field/, A);
  says(small([], { pins: 'A' }), /pins must be a list/, A); says(small([], { pins: [1, 2] }), /pins must be a list/, A);
});

test('size is the size of the real thing, because a drawer uses it', () => {
  fine(small([{ is: 'box', size: [2, 2, 2], at: [19, 5] }])); says(small([{ is: 'box', size: [2, 2, 2], at: [19.1, 5] }]), /from x 0 to 21\.1/);
  for (const at of [[-1.1, 5], [5, -1.1], [5, 9.1]]) says(small([{ is: 'box', size: [2, 2, 2], at }]), /Size is the whole part/);
  says(small([], { size: [30, 10] }), /but the things are only from x 0 to 20/); says(small([], { size: [20, 14] }), /only from x/); says(small([{ is: 'box', size: [1, 1, 601] }]), /601 mm high/); fine(small([{ is: 'box', size: [1, 1, 600] }]));
  for (const size of [[0, 10], [1001, 10], [20], ['20', 10], 20, undefined]) says(small([], { size }), /size must be \[width, depth\]/);
});

test('what cannot be drawn is refused, and the message says where', () => {
  for (const [i, re] of [[{ is: 'cone' }, /items 1: is must be one of/], [{ is: 'self' }, /items 1: is must be one of/], [{ is: 'constructor' }, /is must be one of/], [5, /is must be one of/], [{ is: 'box' }, /items 1: size must be \[width, depth, height\]/], [{ is: 'box', size: [1, 1, 0] }, /size must be/], [{ is: 'box', size: [1, 1, 1], colour: 1 }, /colour is not a field/],
    [{ is: 'box', size: [1, 1, 1], as: 'wood' }, /as must be one of/], [{ is: 'box', size: [1, 1, 1], color: 'red' }, /must look like #1b1c1e/], [{ is: 'box', size: [1, 1, 1], color: '#fff" onload="x' }, /must look like/], [{ is: 'box', size: [1, 1, 1], at: [1] }, /at must be/], [{ is: 'box', size: [1, 1, 1], every: [[1, 1], 5] }, /every must be/], [{ is: 'box', size: [1, 1, 1], at: [1, 1], every: [[1, 1]] }, /every must be/],
    [{ is: 'box', size: [1, 1, 1], turn: 361 }, /turn must be/], [{ is: 'box', size: [1, 1, 1], side: 'left' }, /side can only be/], [{ is: 'group', items: [{ is: 'box', size: [1, 1, 1], side: 'back' }] }, /items 1: items 0: side can only be/], [{ is: 'group', items: [] }, /items must be a list/], [{ is: 'box', size: [2, 2, 2], bevel: 1 }, /bevel must be/], [{ is: 'box', size: [2, 4, 2], r: 1.1 }, /r must be/],
    [{ is: 'plate', size: [2, 2] }, /high must be/], [{ is: 'plate', high: 1 }, /size must be \[width, depth\] in mm/], [{ is: 'plate', high: 1, line: [[0, 0], [4, 4], [4, 0], [0, 4]] }, /line crosses itself/], [{ is: 'plate', high: 1, line: [[0, 0], [4, 4]] }, /line must be 3/], [{ is: 'plate', high: 1, size: [4, 4], line: [[0, 0], [4, 0], [4, 4]] }, /not both/], [{ is: 'plate', high: 1, size: [4, 4], holes: [[0, 2, 1]] }, /holes must be/], [{ is: 'plate', high: 1, size: [4, 4], holes: [[1, 1, 3, 4]] }, /holes must be/], [{ is: 'plate', high: 1, size: [4, 4], bevel: .6 }, /bevel must be/], [{ is: 'plate', high: 1, size: [4, 4], r: 2.1 }, /r must be/],
    [{ is: 'round', line: [[0, 0], [0, 5]] }, /line must be 2 or more points \[radius, height\]/], [{ is: 'round', line: [[-1, 0], [2, 5]] }, /radius/], [{ is: 'round', line: [[1, 0], [1, 5]], to: 'down' }, /to must be up, front/], [{ is: 'rail', line: [[0, 0], [2, 0], [2, 2]] }, /long must be/], [{ is: 'rail', line: [[0, 0], [2, 0], [2, 2]], long: 3, along: 'z' }, /along must be/], [{ is: 'rail', line: [[0, 0], [2, 0], [2, 2]], long: 3, holes: [[[5, 5], [6, 5], [6, 6]]] }, /holes must be/],
    [{ is: 'pad', r: 0 }, /r must be the radius/], [{ is: 'pad', r: 1, hole: 1 }, /hole must be a radius smaller/], [{ is: 'pin', long: .5 }, /long must be 1/], [{ is: 'pin', long: 5, to: 'left' }, /to must be up or down/], [{ is: 'pin', long: 5, base: 1 }, /base must be/], [{ is: 'socket', n: 2.5, high: 8 }, /n must be/], [{ is: 'socket', n: 2, high: 5 }, /high must be 6/], [{ is: 'chip', size: [1, 1, 1], legs: 0 }, /legs must be/],
    [{ is: 'print', size: [5, 5] }, /marks must be/], [{ is: 'print', size: [5, 5], marks: [['curve', 'M0 0']] }, /marks 0: it must start with/], [{ is: 'print', size: [5, 5], marks: [['toString', 1]] }, /must start with/], [{ is: 'print', size: [5, 5], marks: [['text', '☃', 1, 1, 1]] }, /no sign for a character/], [{ is: 'print', size: [5, 5], marks: [['line', [[0, 0]], 1]] }, /write \["line", points, width, color\]/], [{ is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1, '#123456', 5]] }, /write \["dot"/], [{ is: 'print', size: [5, 5], marks: [['words', 'a', 1, 1, 1, 0]] }, /write \["words"/], [{ is: 'print', size: [5, 5], every: Array(13).fill([0, 0]), marks: [['dot', 1, 1, 1]] }, /12 places at most/]])
    says(small([i]), re);
  let deep = { is: 'box', size: [1, 1, 1] }; for (let k = 0; k < 3; k++) deep = { is: 'group', items: [deep] }; fine(small([deep])); says(small([{ is: 'group', items: [deep] }]), /three deep/);
  says(small([{ is: 'group', every: Array(80).fill([1, 1]), items: [{ is: 'pad', every: Array(80).fill([1, 1]), r: .5 }] }]), /it has 6401 things, and 5000 fit/);
  says({ ...small([]), items: [{ is: 'print', size: [20, 10], marks: [['dot', 1, 1, 1]] }] }, /at least one thing with a height/); says(small([], { items: [] }), /items must be a list/); says(small([], { from: undefined }), /from must say/); says(small([], { from: { title: 'A', text: 'B', by: 'C' } }), /from must say/);
  says(small([], { thick: -1 }), /thick must/); says(small([], { view: [0, 91] }), /view must/); says(small([], { unseen: ['under'] }), /unseen must/); says(small([], { script: 1 }), /script is not a field/); for (const d of [null, 5, 'x', [SHAPE]]) assert.equal(wrong(d).length, 1);
  assert.equal(wrong(small(Array(20).fill({ is: 'cone' }))).at(-1), 'and 8 more');
});

test('what is inside an outline, and which outline crosses itself', () => {
  const inside = (p, l) => get(`isIn(${JSON.stringify(p)}, ${JSON.stringify(l)})`), crossed = l => get(`crosses(${JSON.stringify(l)})`);
  const diamond = [[10, 4], [16, 10], [10, 16], [4, 10]], tri = [[3, 2], [11, 4], [5, 12]], corner = [[2, 3], [12, 3], [12, 6], [6, 6], [6, 13], [2, 13]];
  for (const [l, yes, no] of [[diamond, [[10, 10], [5, 10], [15, 10], [12, 7], [7, 12]], [[3, 10], [17, 10], [5, 5], [15, 5], [5, 15], [15, 15], [3, 4], [17, 4], [3, 16], [17, 16]]], [tri, [[4, 4], [10, 4], [6, 10], [5, 3]], [[11, 5], [3, 10], [9, 3], [8, 9], [2, 4], [12, 4]]], [corner, [[3, 12], [11, 4], [5, 5], [3, 6], [5, 6.5]], [[8, 8], [7, 6.5], [11, 12], [1, 4], [13, 4]]]]) {
    for (const p of yes) assert.equal(inside(p, l), true, `${p} in ${JSON.stringify(l)}`); for (const p of no) assert.equal(inside(p, l), false, `${p} not in ${JSON.stringify(l)}`);
  }
  // The same outline from each of its points, and in both directions
  const turns = l => l.flatMap((_, k) => { const t = [...l.slice(k), ...l.slice(0, k)]; return [t, [...t].reverse()]; });
  const touch = [[2, 3], [12, 3], [12, 13], [7, 3], [2, 13]]; // One of its points lies on an edge, and nothing crosses
  for (const l of [diamond, tri, corner, touch].flatMap(turns)) assert.equal(crossed(l), false, JSON.stringify(l));
  for (const l of [[[2, 3], [12, 13], [12, 3], [2, 13]], [[2, 3], [12, 3], [12, 13], [7, 1], [2, 13]], [[5, 9], [9, 2], [13, 9], [4, 5], [14, 5]]].flatMap(turns)) assert.equal(crossed(l), true, JSON.stringify(l));
});

test('each number of a thing has its own limit', () => {
  const L = [[1, 1], [9, 1], [9, 9], [1, 9]], plate = more => ({ is: 'plate', size: [20, 10], high: 2, ...more }), print = (...marks) => ({ is: 'print', size: [5, 5], marks }), rail = more => ({ is: 'rail', line: L, long: 5, ...more });
  for (const i of [plate({ holes: [[.5, .5, 12, 9]] }), plate({ holes: [[3, 3, 2.9], [15, 5, 4]] }), { is: 'plate', line: L, high: 2, bevel: .9, holes: [[5, 5, 3]] }, plate({ every: Array(13).fill([0, 0]) }), rail(), rail({ along: 'x', holes: [[[2, 2], [4, 2], [4, 4]], [[5, 5], [8, 5], [8, 8]]] }), { is: 'pin', long: 5, at: [5, 5], base: false }, { is: 'joint', r: 1, at: [5, 5] },
    print(['text', 'A', 1, 1, 1], ['text', 'A', 1, 1, 1, 90, '#123456', .2], ['words', 'A', 1, 1, 1, 3], ['line', [[0, 0], [1, 1]], .2], ['area', [[0, 0], [1, 0], [1, 1]]], ['frame', 1, 1, 2, 2, .2], ['dot', 1, 1, 1, '#ABCDEF'])]) fine(small([i]));
  const bad = [[/holes must be/, ...[[.5, 5, 1], [19.5, 5, 1], [10, .5, 1], [10, 9.5, 1], [2, 2, 0], [2, 2, -1], [2, 2, 0, 1], [2, 2, 1, 0], [2, 2, -1, 1], [2, 2, 1, -1], [15, 2, 6, 2], [2, 5, 2, 6], [-1, 2, 3, 2], [2, -1, 3, 3], [2, 2], [2, 2, 1, 'a'], [2, 2, 1, 1, 1]].flatMap(q => [plate({ holes: [q] }), plate({ holes: [[5, 5, 1], q] })]), { is: 'plate', line: L, high: 2, holes: [[1, 5, 1]] }],
    [/holes must be a list of points inside line/, ...[[[0, 2], [4, 2], [4, 4]], [[2, 2], [4, 4], [4, 2], [2, 4]], [[2, 2], [4, 4]], 5].flatMap(h => [rail({ holes: [h] }), rail({ holes: [[[2, 2], [4, 2], [4, 4]], h] })])], [/line must be 3/, rail({ line: [[1, 1], [2, 'a'], [3, 3]] }), rail({ line: 5 })], [/line crosses/, rail({ line: [[1, 1], [5, 5], [5, 1], [1, 5]] })],
    [/bevel must be/, plate({ bevel: 1.1 }), plate({ bevel: [1, 1.1] }), plate({ bevel: [5, 1] }), plate({ bevel: 'a' }), { is: 'plate', size: [1, 1], high: 3, bevel: 1 }, { is: 'plate', line: L, high: 2, bevel: 1.1 }, { is: 'box', size: [4, 4, 1], bevel: 1 }], [/r must be at most/, { is: 'plate', size: [2, 4], high: 1, r: 1.5 }, { is: 'plate', line: L, high: 1, r: .1 }], [/r must be the radius/, { is: 'joint', r: 0 }, { is: 'joint', r: 21 }],
    [/at must be \[x, y\]/, plate({ at: [1, 'a'] }), plate({ at: ['a', 1, 1] })], [/size must be/, { is: 'print', size: [5, 0], marks: [['dot', 1, 1, 1]] }, { is: 'box', size: [1, 0, 1] }], [/a color must/, ...['#12345678', 'x#123456', ['#123456'], 5].flatMap(color => [plate({ color }), plate({ edge: color })])],
    [/write \["text"/, ...[['', 1, 1, 1], ['A', 'a', 1, 1], ['A', 1, 'a', 1], ['A', 1, 1, 0], ['A', 1, 1, 51], ['A', 1, 1, 1, 361], ['A', 1, 1, 1, 0, 'red'], ['A', 1, 1, 1, 0, '#123456', 0], [5, 1, 1, 1]].map(m => print(['text', ...m]))], [/write \["words"/, ...[['', 1, 1, 1, 1], ['A', 'a', 1, 1, 1], ['A', 1, 'a', 1, 1], ['A', 1, 1, 0, 1], ['A', 1, 1, 1, 0], ['A', 1, 1, 1, 1, 'red'], ['A', 1, 1, 1, 1, null, 361], ['A', 1, 1, 1, 1, null, 0, 500], ['A', 1, 1, 1, 1, null, 0, 400, 2], ['A', 1, 1, 1, 1, null, 0, 400, 0, 'comic']].map(m => print(['words', ...m]))],
    [/write \["line"/, print(['line', [[0, 0], [1, 1]], 0]), print(['line', [[0, 0], [1, 1]], 1, 'red'])], [/write \["area"/, print(['area', [[0, 0], [1, 1]]]), print(['area', [[0, 0], [1, 1], [1, 'a']]]), print(['area', [[0, 0], [1, 0], [1, 1]], 'red'])], [/write \["frame"/, ...[['a', 1, 2, 2, 1], [1, 'a', 2, 2, 1], [1, 1, 0, 2, 1], [1, 1, 2, 0, 1], [1, 1, 2, 2, 0], [1, 1, 2, 2, 1, 'red']].map(m => print(['frame', ...m]))], [/write \["dot"/, ...[['a', 1, 1], [1, 'a', 1], [1, 1, 0], [1, 1, 1, 'red']].map(m => print(['dot', ...m]))]];
  for (const [re, ...l] of bad) for (const i of l) says(small([i]), re);
});

test('each word that the guide allows is taken', () => {
  fine(small([], { unseen: ['top', 'bottom', 'front', 'back', 'left', 'right'] })); const l = [[1, 0], [1, 5]];
  const names = ['l', 'r', 't', 'b'], pins = names.map((side, k) => ({ name: side, at: [k * 2, 5, 1], side, kind: ['pow', 'gnd', 'sig', 'oth'][k] })); fine(small([], { pins }), names.map(name => ({ name })));
  for (const i of [{ is: 'box', size: [2, 2, 2], bevel: .1, r: .5 }, { is: 'small', size: [2, 1, 1] }, { is: 'chip', size: [2, 2, 1], legs: 2 }, ...['up', 'front', 'back', 'left', 'right'].map(to => ({ is: 'round', line: l, to })), ...['up', 'down'].map(to => ({ is: 'pin', long: 1, to }))]) fine({ ...small([]), size: [20, 10], items: [PLATE, { ...i, at: [8, 5, 3] }] });
  for (const is of ['chip', 'small', 'box']) says(small([{ is, legs: 2 }]), /size must be \[width, depth, height\]/); says({ ...small([]), items: [{ is: 'pad', r: 1 }] }, /at least one thing with a height/);
});

test('the newer kinds: what each of them must have', () => {
  const T = { is: 'tube', line: [[1, 1, 1], [5, 1, 1]], r: .4 }, F = { is: 'faces', points: [[1, 1, 0], [4, 1, 0], [4, 4, 0]], faces: [[0, 1, 2]] }, rod = more => ({ is: 'rod', at: [5, 5], r: 2, high: 3, ...more }), G = { is: 'box', size: [1, 1, 1], at: [2, 2] };
  for (const i of [rod(), rod({ r2: 0 }), rod({ hole: 1.9, sides: 3 }), rod({ sides: 64, open: true, sweep: [-360, 360] }), { is: 'sheet', r: 1, at: [5, 5] }, { is: 'sheet', size: [1, 2] }, { is: 'ball', size: [2, 2, 2], at: [5, 5], half: true, square: .1 }, { is: 'ring', at: [5, 5], r: 2, thick: 1, long: 360 }, T, { ...T, bend: 50, soft: true }, F, { ...G, grid: [2, 3, 1, 1] }, { ...G, turn: 360, tilt: -360, roll: 5 }, { is: 'plate', at: [2, 2], size: [4, 4], high: 1, taper: .05, inset: true, smooth: false }, { is: 'round', at: [5, 5], line: [[1, 0], [1, 5]], sweep: [0, 1] }]) fine(small([i]));
  for (const [re, ...l] of [[/r must be the radius in mm, and r2/, rod({ r: 0 }), rod({ r2: -1 })], [/high must be the height/, rod({ high: 0 })], [/hole must be a radius smaller/, rod({ hole: 2 })], [/sides must be 3 to 64/, rod({ sides: 2 }), rod({ sides: 65 }), rod({ sides: 4.5 })], [/open must be/, rod({ open: 1 })], [/sweep must be/, rod({ sweep: [0, 0] }), rod({ sweep: [0, 361] }), rod({ sweep: 90 })], [/give size, \[width, depth\], or r/, { is: 'sheet' }, { is: 'sheet', size: [1, 1], r: 1 }, { is: 'sheet', size: [1, 0] }], [/half must be/, { is: 'ball', size: [1, 1, 1], half: 1 }], [/square must be/, { is: 'ball', size: [1, 1, 1], square: 0 }],
    [/thick the thickness/, { is: 'ring', r: 1, thick: 2 }, { is: 'ring', r: 1 }], [/long must be how many degrees/, { is: 'ring', r: 1, thick: .1, long: 361 }], [/line must be 2 to 150 points/, { ...T, line: [[1, 1, 1]] }, { ...T, line: [[1, 1], [2, 2]] }, { ...T, line: Array(151).fill([1, 1, 1]) }], [/r must be the radius/, { ...T, r: 0 }], [/bend must be/, { ...T, bend: 51 }], [/soft must be/, { ...T, soft: 'yes' }], [/points must be a list/, { ...F, faces: [[0, 1, 3]] }, { ...F, faces: [[0, 1]] }, { ...F, points: [[1, 1], [2, 2], [3, 3]] }, { ...F, faces: [] }],
    [/grid must be/, { ...G, grid: [0, 1, 1, 1] }, { ...G, grid: [1.5, 1, 1, 1] }, { ...G, grid: [61, 1, 1, 1] }, { ...G, grid: [1, 1, 1] }, { is: 'box', size: [1, 1, 1], every: [[1, 1]], grid: [1, 1, 1, 1] }], [/tilt must be degrees/, { ...G, tilt: 361 }], [/roll must be degrees/, { ...G, roll: 'a' }], [/taper must be/, { is: 'plate', size: [1, 1], high: 1, taper: 0 }], [/inset must be/, { is: 'plate', size: [1, 1], high: 1, inset: 1 }],
    [/holes must be \[x, y, radius\]/, { is: 'print', size: [4, 4], marks: [['dot', 1, 1, 1]], holes: [[1, 1, 0]] }], [/lit must be/, { is: 'print', size: [4, 4], marks: [['dot', 1, 1, 1]], lit: 1 }], [/bent must be/, { is: 'print', size: [4, 6], marks: [['dot', 1, 1, 1]], bent: .9 }], [/write \["path"/, ...[['L1 1'], ['M0 0<b>'], ['M0 0', 'red'], ['M0 0', '#ffffff', -1], ['M0 0', '#ffffff', 1, 'a'], ['M0 0', '#ffffff', 1, 0, 0, 0], ['M' + '0'.repeat(6000)]].map(m => ({ is: 'print', size: [4, 4], marks: [['path', ...m]] }))]]) for (const i of l) says(small([i]), re);
});

test('a handle, a wire on a reel and words around a point: what each of them must have', () => {
  const body = more => ({ is: 'body', line: [[2, 5, 3, 2, 2], [8, 5, 3, 3, 2]], ...more }), coil = more => ({ is: 'coil', at: [10, 5, 2], r: 4, hole: 2, high: 3, thick: .5, ...more }), print = (...marks) => ({ is: 'print', size: [20, 10], marks }), round = (...a) => print(['around', ...a]);
  for (const i of [body(), body({ square: .1, flat: true, sweep: [-360, 360] }), body({ line: Array.from({ length: 60 }, (_, k) => [k / 4 + 1, 5, 3, 1, 1]) }), coil(), coil({ hole: undefined }), coil({ hole: 3.5 }), coil({ wide: 3, woven: true }), coil({ thick: .02, high: 4 }), coil({ woven: false }), body({ flat: false }), coil({ end: [[4.3, 0, 1]] }), round('Ab', 5, 5, 2, 1, 0), round('Ab', 5, 5, 2, 1, -360, '#123456', 'in', 'mono', 700, 1, 360), print(['words', 'Ab', 5, 5, 2]), print(['words', 'Ab', 5, 5, 2, null, null, null, null, null, 'serif'])]) fine(small([i]));
  for (const [re, ...l] of [[/line must be 2 to 60 points/, body({ line: [[2, 5, 3, 2, 2]] }), body({ line: [[2, 5, 3], [8, 5, 3]] }), body({ line: [[2, 5, 3, 2, 0], [8, 5, 3, 2, 2]] }), body({ line: [[2, 5, 3, 0, 2], [8, 5, 3, 2, 2]] }), body({ line: [[2, 5, 3, 2, 2], [2, 5, 3.04, 2, 2]] }), body({ line: Array.from({ length: 61 }, (_, k) => [k / 4 + 1, 5, 3, 1, 1]) }), body({ line: 5 })], [/square must be/, body({ square: .09 }), body({ square: 1.1 })], [/flat must be/, body({ flat: 1 })], [/sweep must be/, body({ sweep: [0, 361] })],
    [/r must be the radius of the whole winding/, coil({ r: 0 }), coil({ thick: 2.1 }), coil({ thick: .01 })], [/high must be how much/, coil({ high: 0 })], [/wide must be the width/, coil({ wide: 3.1 }), coil({ wide: 0 })], [/more than 200 turns/, coil({ thick: .02, high: 4.1 })], [/hole must be the radius/, coil({ hole: 3.6 }), coil({ hole: 0 })], [/woven must be/, coil({ woven: true }), coil({ wide: 1, woven: 1 })], [/end must be/, coil({ end: [] }), coil({ end: [[4.2, 0, 1]] }), coil({ end: [[5, 0]] }), coil({ end: [[5, 0, 1], [6, 1]] }), coil({ end: Array(41).fill([5, 0, 1]) })],
    [/write \["around"/, ...[['', 5, 5, 2, 1, 0], ['A', 'a', 5, 2, 1, 0], ['A', 5, 5, 0, 1, 0], ['A', 5, 5, 2, 0, 0], ['A', 5, 5, 2, 1, 361], ['A', 5, 5, 2, 1, 0, 'red'], ['A', 5, 5, 2, 1, 0, null, 'up'], ['A', 5, 5, 2, 1, 0, null, 'in', 'comic'], ['A', 5, 5, 2, 1, 0, null, 'in', 'sans', 500], ['A', 5, 5, 2, 1, 0, null, 'in', 'sans', 400, 0, 0], ['A', 5, 5, 2, 1, 0, null, 'in', 'sans', 400, 0, 90, 5]].map(m => round(...m))],
    [/no font has the sign “中 ☃”/, print(['words', 'A中☃中', 5, 5, 2]), round('中☃', 5, 5, 2, 1, 0)], [/no sign for a character in “☃”/, print(['text', '☃', 5, 5, 2])]]) for (const i of l) says(small([i]), re);
});

test('words: their own width, and words around a point', () => {
  const marks = m => get(`marksOf(${JSON.stringify([m])})`), [own] = marks(['words', 'AVi', 1, 2, 10, null]), [set] = marks(['words', 'AVi', 1, 2, 10, 9, '#123456', 30, 700, 1, 'narrow']);
  near(own.l, 10 * (.667 + .667 + .222), .02); assert.deepEqual([own.f, own.wt, own.it, own.r], ['sans', 400, 0, 0]); assert.deepEqual([set.l, set.f, set.wt, set.it, set.r, set.c], [9, 'narrow', 700, 1, 30, '#123456']); assert.equal(marks(['words', 'A', 1, 2, 10, 5, null, 0, 400, 0, 'comic'])[0].f, 'sans');
  const ring = (...a) => marks(['around', 'HHH', 10, 20, 5, 1, ...a]), foot = o => [o.x + o.l / 2 * Math.cos(o.r * Math.PI / 180), o.y + o.l / 2 * Math.sin(o.r * Math.PI / 180)]; // The middle of the foot of a letter
  for (const [mid, way, want, turn] of [[0, 'in', [10, 15], 0], [90, 'in', [15, 20], 90], [180, 'out', [10, 25], 360], [180, 'in', [10, 25], 180]]) { const l = ring(mid, null, way), [x, y] = foot(l[1]); near(x, want[0], .001); near(y, want[1], .001); near(l[1].r, turn, .001); for (const o of l) near(Math.hypot(foot(o)[0] - 10, foot(o)[1] - 20), 5, .001); }
  assert.ok(ring(0)[0].x < ring(0)[2].x); assert.ok(ring(180, null, 'out')[0].x < ring(180, null, 'out')[2].x, 'at the bottom of a coin, the words also go from left to right'); assert.ok(ring(180)[0].x > ring(180)[2].x);
  const far = ring(0, null, 'in', 'sans', 400, 0, 90); near(far[2].r - far[0].r, 60, .001); assert.equal(marks(['around', 'A B', 0, 0, 5, 1, 0]).length, 2); // Three letters fill 90 degrees, so their middles are 60 apart
});

test('flat: a label that lies deeper than the rim of a reel is there, and a knob covers what is under it', () => {
  const flat = items => get(`flatShape(${JSON.stringify(small(items))})`), label = z => ({ is: 'print', at: [4, 2, z], size: [8, 8], marks: [['dot', 4, 4, 2.5, '#abcdef']] }), round = line => ({ is: 'round', at: [8, 6, 2], line, as: 'plastic', color: '#fedcba' });
  const rim = [[0, 0], [4, 0], [4, 2], [3.5, 2], [3.5, 1], [0, 1]], order = s => [s.indexOf('#fedcba'), s.indexOf('#abcdef'), s.lastIndexOf('#fedcba')], [a, b, c] = order(flat([round(rim), label(3)])); assert.ok(a < b && b < c, 'the reel, its label, its rim');
  const under = order(flat([round(rim), label(2.5)])); assert.ok(under[1] < under[0]); const knob = order(flat([round([[0, 0], [4, 0], [4, 1], [2, 2], [0, 2]]), label(3.5)])); assert.equal(knob[0], knob[2], 'a knob is one piece'); assert.ok(knob[1] < knob[0]);
});

test('flat: a hole in a print, at its own place', () => {
  const s = get(`flatShape(${JSON.stringify(small([{ is: 'print', at: [4, 1, 2], size: [8, 8], holes: [[3, 4, 1]], marks: [['dot', 4, 4, 2, '#abcdef']] }]))})`), [, name] = /<clipPath id="(\w+)">/.exec(s); assert.ok(s.includes(`clip-path="url(#${name})"`)); assert.match(s, /M0 0H8V8H0ZM2 4a1 1/);
});

test('own materials, the two sides, and the side that shows the most', () => {
  const stuff = s => small([{ is: 'box', size: [1, 1, 1], as: 'rubber' }], { stuff: s }); fine(stuff({ rubber: { color: '#222222', rough: .9 } })); fine(stuff({ rubber: {} })); says(small([{ is: 'box', size: [1, 1, 1], as: 'rubber' }]), /as must be one of/);
  for (const s of [{ rubber: { color: 'red' } }, { rubber: { rough: 2 } }, { rubber: { map: 1 } }, { rubber: { see: 0 } }, { rubber: { both: 1 } }, { rubber: 5 }, { tin: {}, rubber: {} }, { 'Rub ber': {} }, 5, Object.fromEntries(Array.from({ length: 41 }, (_, k) => ['m' + k, {}]))]) says({ ...small([]), stuff: s }, /stuff must give/);
  fine(small([], { two: true, face: 'front' })); says(small([], { two: 1 }), /two must be true/); says(small([], { face: 'up' }), /face must be/);
  const look = more => get(`(k => [ART[k], SHAPES[k]])(learn('x', ${JSON.stringify(small([], more))}))`); assert.equal(look({ two: true })[1].two, 1); assert.equal(look({ two: true, unseen: ['bottom'] })[1].two, undefined, 'nobody saw its back');
  const [art, shape] = look({ face: 'front' }); assert.equal(shape.face, 'front'); assert.deepEqual(art[3].map(v => +v.toFixed(2)), [-.6, -2.6, 21.2, 3.2], 'the list shows 20 × 2 mm, with a little room around it'); assert.equal(look({})[0].length, 3, 'without a face, the list shows the top');
  const seen = face => get(`draw2(${JSON.stringify({ ...small([{ is: 'box', size: [2, 2, 4], at: [1, 1, 2] }]), face })})`.replace('draw2(', '(d => ART[learn("x", d)][4])(')); assert.ok(seen('front').includes('M1 -6') || /1 -6/.test(seen('front')), seen('front')); assert.match(seen('back'), /-3 -6|-1 -6/); // The box is at the left from the front, and at the right from behind
});

test('a thing that leans: roll, then tilt, then turn', () => {
  const at = (o, p) => moved(laid({ items: [{ is: 'box', size: [1, 1, 1], ...o }] })[0].at[0], p).map(v => +v.toFixed(3) + 0);
  assert.deepEqual(at({ roll: 90 }, [0, 0, 1]), [1, 0, 0], 'its top goes to the right'); assert.deepEqual(at({ tilt: 90 }, [0, 0, 1]), [0, 1, 0], 'its top goes toward the person'); assert.deepEqual(at({ turn: 90 }, [1, 0, 0]), [0, 1, 0], 'to the right, seen from above');
  assert.deepEqual(at({ at: [5, 6, 7], roll: 90, turn: 90 }, [0, 0, 1]), [5, 7, 7]); assert.deepEqual(at({ roll: 90, tilt: 90 }, [0, 0, 1]), [1, 0, 0]); assert.deepEqual(at({ roll: 90, tilt: 90 }, [0, 1, 0]), [0, 0, -1]);
  const inGroup = moved(laid({ items: [{ is: 'group', at: [1, 1, 1], tilt: 90, items: [{ is: 'box', size: [1, 1, 1], at: [0, 0, 2] }] }] })[0].at[0], [0, 0, 1]).map(v => +v.toFixed(3)); assert.deepEqual(inGroup, [1, 4, 1], 'a group takes its things with it');
  assert.deepEqual(get(`laid({ items: [{ is: 'box', size: [1, 1, 1], at: [1, 2, 3], grid: [3, 2, 2, 5] }] })[0].at.map(o => [o.x, o.y, o.z])`), [[1, 2, 3], [3, 2, 3], [5, 2, 3], [1, 7, 3], [3, 7, 3], [5, 7, 3]]);
  const room = i => get(`bounds(${JSON.stringify(i)})`).map(v => +v.toFixed(2) + 0);
  for (const [i, want] of [[{ is: 'rod', r: 1, r2: 2, high: 5 }, [-2, -2, 0, 2, 2, 5]], [{ is: 'sheet', size: [3, 4] }, [0, 0, 0, 3, 4, 0]], [{ is: 'sheet', r: 3 }, [-3, -3, 0, 3, 3, 0]], [{ is: 'ball', size: [2, 4, 6] }, [-1, -2, -3, 1, 2, 3]], [{ is: 'ball', size: [2, 4, 6], half: true }, [-1, -2, 0, 1, 2, 3]], [{ is: 'ring', r: 2, thick: 1 }, [-2.5, -2.5, -.5, 2.5, 2.5, .5]], [{ is: 'tube', r: 1, line: [[0, 0, 0], [5, 6, 7]] }, [-1, -1, -1, 6, 7, 8]], [{ is: 'faces', points: [[1, 2, 3], [4, 5, 6], [0, 9, 4]] }, [0, 2, 3, 4, 9, 6]], [{ is: 'print', size: [4, 2 * Math.PI], bent: 2 }, [0, Math.PI - 2, -2, 4, Math.PI + 2, .02].map(v => +v.toFixed(2))]]) assert.deepEqual(room(i), want, i.is);
});

test('how a part stands in a project: its own things and the whole model', () => {
  const stand = (...items) => small([{ is: 'pad', side: 'back', at: [2, 2], r: 1 }], { stand: { items } }), self = { is: 'self', at: [-1, -2, 3] };
  fine(stand(self)); fine(stand({ is: 'box', size: [1, 1, 1] }, { ...self, turn: 90, tilt: 90, roll: 5 })); says({ ...small([]), stand: { items: [] } }, /stand must be/); says({ ...small([]), stand: 5 }, /stand must be/); says({ ...small([]), stand: { items: [self], x: 1 } }, /stand must be/); says(stand({ ...self, side: 'back' }), /stand 0: leave side out/); says(stand({ is: 'cone' }), /stand 0: is must be one of: .*self/); says(stand({ is: 'group', items: [self] }), /stand 0: items 0: is must be/); says(stand(...Array(301).fill({ is: 'pad', r: 1, every: Array(17).fill([1, 1]) })), /stand has more than 5000 things/);
  const l = get(`laid(${JSON.stringify(stand({ is: 'box', size: [1, 1, 1] }, self))}, ${JSON.stringify([{ is: 'box', size: [1, 1, 1] }, self])})`); assert.deepEqual(l.map(o => [o.i.is, o.at[0].x, o.at[0].y, o.at[0].z]), [['box', 0, 0, 0], ['plate', -1, -2, 3]], 'what is on its back is not there twice');
});

test('the limits of the whole model', () => {
  assert.deepEqual(get(`wrongShape('x', ${JSON.stringify(small([]))})`), []); const box = (size, at) => ({ is: 'box', size, at }), only = (size, ...items) => ({ ...small([]), size, items });
  for (const view of [[181, 5], [-181, 5], ['a', 5], [5, 'a'], [0, -1], [5]]) says(small([], { view }), /view must/); fine(small([], { view: [-180, 90], unseen: ['bottom', 'back'] })); says(small([], { unseen: ['top', 'under'] }), /unseen must/);
  const pads = k => ({ is: 'pad', r: .5, every: Array(k).fill([5, 5]) }), full = small([{ is: 'group', every: Array(17).fill([1, 1]), items: [pads(294)] }]); fine(full); // 1 + 17 × 294 = 4999
  fine({ ...full, items: [...full.items, box([1, 1, 1], [5, 5])] }); says({ ...full, items: [...full.items, box([1, 1, 1], [5, 5]), box([1, 1, 1], [5, 5])] }, /it has 5001 things/);
  fine(only([20, 10], box([22, 12, 1], [-1, -1]))); fine(only([20, 10], box([18, 8, 1], [1, 1]))); // 1 mm on each side is right
  for (const [size, at] of [[[18, 9, 1], [1.2, 0]], [[20, 8.5, 1], [0, 1.2]], [[18.8, 10, 1], [0, 0]], [[20, 8.8, 1], [0, 0]]]) says(only([20, 10], box(size, at)), /but the things are only from/);
  says(small([box([1, 1, 610], [5, 5, -100])]), /it is 610 mm high, and 600 fit/); fine(small([box([1, 1, 600], [5, 5, -100])]));
  const pin = (name, z) => ({ name, at: [5, 5, z], kind: 'sig', side: 'b' }); fine(small([], { pins: [pin('A', -1), pin('B', 3)] }), [{ name: 'A' }, { name: 'B' }]); says(small([], { pins: [pin('A', 1), 5] }), /pins must be a list/, [{ name: 'A' }, { name: 'B' }]);
  const balls = k => wrong({ ...small([]), items: Array(k).fill({ is: 'cone' }) }); assert.equal(balls(12).length, 12); assert.ok(!/more$/.test(balls(12).at(-1))); assert.equal(balls(13).length, 13); assert.equal(balls(13).at(-1), 'and 1 more');
});

test('a part with its model: its own picture, its size, its words and its pins', async () => {
  const { newshape, ...plain } = EVERY, rec = { id: 'thing', rev: 1, owned: 1, ...plain };
  const page = await load({ part: [{ ...rec, shape: newshape }] }), g = x => JSON.parse(page(`JSON.stringify(${x} ?? null)`)), look = g('P.thing.look');
  assert.match(look, /^own-thing-\w+$/); assert.deepEqual(g('P.thing.m3d'), ['A test', newshape.from.text]); assert.equal(g('P.thing.soon'), null); assert.equal(g('P.thing.two'), 1); assert.deepEqual(g('sizeOf(P.thing.look)'), [60, 40]);
  assert.deepEqual(g('pinsOf(P.thing)').map(p => [p.name, p.x, p.y, p.z, p.g, p.side]), [['A', 6.27, 36, 8.5, 'pow', 'b'], ['B', 8.81, 36, 8.5, 'gnd', 'b']]);
  const svg = page(`draw('${look}')`); assert.ok(svg.includes('Every shape &lt;&amp;&gt;') || svg.includes('Every shape &lt;&amp;>')); assert.ok(!/NaN|undefined/.test(svg)); assert.ok(page('art(P.thing)').includes('viewBox'));
  page(`take({ version: 2, part: [${JSON.stringify({ ...rec, rev: 2, owned: 5, shape: newshape })}], buy: [], project: [], build: [] })`); assert.equal(g('P.thing.look'), look); // A new count is no new model
  // The record got other names for its pins. A name must not stand at a wrong pin, so the picture has none, and the list still has them
  page(`take({ version: 3, part: [${JSON.stringify({ ...rec, rev: 3, pins: [{ name: 'B' }, { name: 'A' }], shape: newshape })}], buy: [], project: [], build: [] })`); assert.equal(g(`PINS['${look}']`), null); assert.deepEqual(g('pinsOf(P.thing)').map(p => p.name), ['B', 'A']);
});

test('a new model waits: only the page of the part shows it', async () => {
  const old = structuredClone(SHAPE); old.items[0].color = '#445566'; const { newshape, ...plain } = EVERY, rec = { id: 'thing', rev: 1, owned: 1, ...plain, shape: old, newshape };
  const page = await load({ part: [rec] }), g = x => JSON.parse(page(`JSON.stringify(${x} ?? null)`)); assert.notEqual(g('P.thing.look'), g('P.thing.soon.look')); assert.equal(g('P.thing.soon.waits'), 1); assert.equal(g("P.thing.waits"), null);
  page(`ST.cur = ['part', 'thing']`); assert.equal(g('partNow().look'), g('P.thing.soon.look')); page(`ST.cur = ['part', 'gone']`); assert.equal(page('partNow()'), undefined);
  assert.match(page('partRow(P.thing)()'), /New model/); assert.ok(page(`draw(P.thing.look)`).includes('#445566'));
});

test('a model that nobody checked breaks nothing: no picture, no foreign code', async () => { // Such as one from a file that somebody changed
  const bad = [{ size: [5, 5], items: [{ is: 'box', size: ['"><script>', 2, 2], color: '"><script>' }, { is: 'print', size: [5, 5], marks: [['words', '<script>', 1, 1, 1, 1, '"><b'], ['line', [['"><b', 1], [2, 2]], 1]] }] }, { items: 5, size: [1, 1] }, { size: null }, {}];
  for (const shape of bad) { const page = await load({ part: [{ id: 'x', rev: 1, name: 'X', type: 'Tools', owned: 1, shape }] }); const look = page('P.x.look'); if (look) assert.ok(!/<script|<b|NaN/.test(page('draw(P.x.look)'))); }
});

test('History says it in words', () => {
  const say = set => js(`didSay(${JSON.stringify({ do: 'edit', kind: 'part', id: 'x', set })})`);
  assert.equal(say({ newshape: [null, true] }), 'New 3D model changed'); assert.equal(say({ newshape: [true, null] }), 'New 3D model cleared'); assert.equal(say({ shape: [null, true], newshape: [true, null] }), '3D model changed');
});

test('a name stands at a pin only where the person can see that pin, and it covers no other name', () => {
  const pin = (name, side, at) => ({ name, at, kind: 'sig', side }), learnt = (pins, more = {}) => { const d = small([], { thick: 1.6, pins, ...more }); return get(`PINS[learn('x', ${JSON.stringify(d)}, ${JSON.stringify(pins.map(p => ({ name: p.name })))})]`); };
  const has = (k, pins, more) => learnt(pins, more).filter(p => p[k]).map(p => p.name);
  const back = [pin('A', 'l', [1, 5, -1.6]), pin('B', 'l', [1, 7.5, -1.59]), pin('C', 'l', [1, 2, .1]), pin('D', 'l', [5, 5, -2])]; assert.deepEqual(has('under', back), ['A', 'D']); assert.deepEqual(has('inner', back), []); // A pin on the back takes no place at the front, and it is no neighbor there
  assert.deepEqual(has('under', [pin('A', 'l', [1, 5, 0]), pin('B', 'l', [1, 7, .5])], { thick: 0 }), ['A']); // Without a board, the lowest place is z 0
  const two = (side, x1, x2, y2 = 5.5, s2 = side) => has('inner', [pin('A', side, [x1, 5, .1]), pin('B', s2, [x2, y2, .1])]);
  assert.deepEqual(two('l', 1, 4), ['B']); assert.deepEqual(two('l', 4, 1), ['A']); assert.deepEqual(two('r', 19, 16), ['B']); assert.deepEqual(two('r', 16, 19), ['A']); // The pin at the edge keeps its name, on both sides
  assert.deepEqual(two('l', 1, 4, 6.25), []); assert.deepEqual(two('l', 1, 4, 3.76), ['B']); assert.deepEqual(two('l', 1, 4, 3.75), []); // The usual 2.54 mm between two pins is enough room
  assert.deepEqual(two('l', 1, 1.5), []); assert.deepEqual(two('l', 1, 1.6), ['B']); assert.deepEqual(two('l', 1, 4, 5.5, 'r'), []); assert.deepEqual(two('b', 1, 4), []);
  assert.deepEqual(learnt([pin('A', 'l', [1, 5, .1])])[0], { n: 1, name: 'A', role: '', say: '', g: 'sig', side: 'l', x: 1, y: 5, z: .1 });
});

test('one wrong thing between right ones is found, and each limit is where the message says', () => {
  const p3 = [[0, 0, 0], [5, 0, 0], [5, 5, 0]], line = [[0, 0, 1], [5, 0, 1]], mark = m => small([{ is: 'print', size: [5, 5], at: [5, 5, 2], marks: [m] }]), one = i => small([{ at: [5, 5, 2], ...i }]);
  for (const i of [{ is: 'rod', r: 2, high: 1, sweep: [-360, 360] }, { is: 'ring', r: 2, thick: 1 }, { is: 'ring', r: 2, thick: 1, long: 90 }, { is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1]], bent: 5 / 6 }, { is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1]], bent: .8 }, { is: 'print', size: [5, 2], marks: [['dot', 1, 1, 1]], bent: .4, along: 'x' }, { is: 'print', size: [2, 5], marks: [['dot', 1, 1, 1]], bent: .4, along: 'y' }, { is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1]], lit: true, holes: [[1, 1, .5]] }, { is: 'rod', r: 2, high: 1, open: true }, { is: 'ball', size: [2, 2, 2], half: true }, { is: 'tube', line, r: 1, soft: true }, { is: 'faces', points: p3, faces: [[0, 1, 2]] }, { is: 'pin', long: 5, base: true }]) fine(one(i));
  for (const [i, re] of [[{ is: 'rod', r: 2, high: 1, sweep: [-361, 90] }, /sweep must be/], [{ is: 'rod', r: 2, high: 1, sweep: [0] }, /sweep must be/], [{ is: 'rod', r: 2, high: 1, open: 1 }, /open must be/], [{ is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1]], holes: [[1, 1, .5], [1, 1]] }, /each of the holes/], [{ is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1]], bent: .79 }, /bent must be/], [{ is: 'print', size: [5, 2], along: 'y', marks: [['dot', 1, 1, 1]], bent: .79 }, /bent must be/], [{ is: 'print', size: [5, 2], along: 'z', marks: [['dot', 1, 1, 1]], bent: 2 }, /along must be x or y/], [{ is: 'print', size: [5, 2], along: 'y', marks: [['dot', 1, 1, 1]] }, /along must be x or y, and only with bent/], [{ is: 'print', size: [5, 5], marks: [['dot', 1, 1, 1]], lit: 1 }, /lit must be/],
    [{ is: 'ring', r: 2 }, /r must be the radius of the ring/], [{ is: 'ring', thick: 1 }, /r must be the radius of the ring/], [{ is: 'ring', r: 2, thick: 1, long: 361 }, /long must be how many/], [{ is: 'tube', line: [[0, 0, 1], [5, 0]], r: 1 }, /line must be 2 to 150/], [{ is: 'tube', line, r: 1, soft: 1 }, /soft must be/], [{ is: 'faces', points: [...p3, [1, 1]], faces: [[0, 1, 2]] }, /points must be/], [{ is: 'faces', points: p3, faces: [[0, 1, 2], [0, 1]] }, /points must be/], [{ is: 'faces', points: p3, faces: [[0, 1, 2, 0, 1, 2, 0, 1, 2]] }, /points must be/],
    [{ is: 'box', size: [2, 2, 2], color: 'x#112233' }, /a color must look/], [{ is: 'box', size: [2, 2, 2], half: true }, /half is not a field/], [{ is: 'plate', size: [2, 2], high: 1, holes: [[[0, 0], [2, 2], [2, 0], [0, 2]]] }, /each of the holes/], [{ is: 'box', size: [2, 2, 2], grid: [2, 2, 1.5, 1.5], turn: 361 }, /turn must be degrees/]]) says(one(i), re);
  fine(small([{ is: 'pad', r: .5, at: [2, 2, 2], grid: [2, 2, 1.5, 1.5] }])); fine(small([{ is: 'plate', size: [4, 4], at: [5, 5, 2], high: 1, holes: [[[1, 1], [2, 1], [2, 2]]] }]));
  for (const c of ['#11223344', '#112233']) fine(mark(['dot', 1, 1, 1, c])); for (const c of ['#1122334', 'x#112233', '#112233445', 5]) says(mark(['dot', 1, 1, 1, c]), /write \["dot"/);
  for (const m of [['path', 'M0 0L1 1'], ['path', 'M0 0L1 1', '#112233', 1, 0, 0, 1, 0], ['text', 'A', 1, 1, 1, 90, '#112233', null, 5], ['text', 'A', 1, 1, 1, -360]]) fine(mark(m));
  for (const [m, re] of [[['path', 'M0 0L1 1', '#112233', 51], /write \["path"/], [['path', 'M0 0L1 1', '#112233', 1, 'x'], /write \["path"/], [['path', 'M0 0L1 1', '#112233', 1, 0, 0, 0], /write \["path"/], [['path', 'M0 0L1 1', '#112233', 1, 0, 0, 1, 361], /write \["path"/], [['path', 'L0 0M1 1'], /write \["path"/], [['path', 5], /write \["path"/], [['text', 'A', 1, 1, 1, 0, '#112233', .5, 0], /write \["text"/], [['words', 'A', 1, 1, 1, 5, '#112233', 361], /write \["words"/]]) says(mark(m), re);
  fine({ ready: 'button', from: { title: 'A', text: 'B' } }); for (const from of [5, {}, { title: 'A' }, { text: 'B' }, { title: 'A', text: 5 }, { title: 5, text: 'B' }, { title: 'x'.repeat(41), text: 'B' }, { title: 'A', text: 'B', url: 'C' }]) says({ ready: 'button', from }, /from must say where the sizes come from/);
  says({ ready: ['button'] }, /ready must be one of/); says({ ready: 'battery', text: 'CELL', size: [51, 22, 201] }, /size must be/); says({ ready: 'magnet', wide: 5, high: 3, color: ['#112233'] }, /color/);
  const stuff = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['m' + i, { color: '#222222' }])); fine(small([], { stuff: stuff(40) })); says(small([], { stuff: stuff(41) }), /stuff must give/); says(small([], { stuff: { 'rubber-x': { color: '#222222' } } }), /stuff must give/);
  says(small([], { stuff: { rubber: { color: '#222222' } }, items: [PLATE, { ...PLATE, as: 'wood' }] }), /as must be one of: .*rubber/); says(small([], { stand: { items: [{ is: 'self' }, { is: 'box', size: [0, 1, 1] }] } }), /stand 1: size must be/);
});

test('a print around something round, along x and along y', () => {
  // By hand: 1 mm along a circle with a radius of 4 mm is a quarter of a radian. A print of 4 × π mm goes around half of it, so its ends are 4 mm to the side and 4 mm down
  const H = 4 * Math.PI, at = (i, x, y, lift) => get(`bentAt(${JSON.stringify(i)}, ${x}, ${y}, ${lift || 0})`).map(l => l.map(v => +v.toFixed(3) + 0)), x = { bent: 4, size: [10, H] }, y = { bent: 4, along: 'y', size: [H, 10] };
  assert.deepEqual(at(x, 3, H / 2), [[3, +(H / 2).toFixed(3), 0], [0, 0, 1]]); assert.deepEqual(at(x, 3, H), [[3, +(H / 2 + 4).toFixed(3), -4], [0, 1, 0]]); assert.deepEqual(at(x, 3, 0), [[3, +(H / 2 - 4).toFixed(3), -4], [0, -1, 0]]);
  assert.deepEqual(at(y, H / 2, 7), [[+(H / 2).toFixed(3), 7, 0], [0, 0, 1]]); assert.deepEqual(at(y, H, 7), [[+(H / 2 + 4).toFixed(3), 7, -4], [1, 0, 0]]); assert.deepEqual(at(y, H, 7, 1), [[+(H / 2 + 5).toFixed(3), 7, -4], [1, 0, 0]], 'a little above it');
  const room = i => get(`bounds(${JSON.stringify({ is: 'print', ...i })})`).map(v => +v.toFixed(2) + 0), h = +(H / 2).toFixed(2); assert.deepEqual(room(x), [0, +(H / 2 - 4).toFixed(2), -4, 10, +(H / 2 + 4).toFixed(2), .02]); assert.deepEqual(room(y), [+(H / 2 - 4).toFixed(2), 0, -4, +(H / 2 + 4).toFixed(2), 10, .02]);
  // All the way around: it is 8 mm wide from above, and 8 mm high
  assert.deepEqual(room({ ...y, size: [2 * H, 10] }), [+(H - 4).toFixed(2), 0, -8, +(H + 4).toFixed(2), 10, .02]);
  // Flat, from above: a print that goes around half of it is 2 / π as wide, and the other half of a longer one is cut away
  const flat = i => get(`flatShape(${JSON.stringify({ size: [30, 30], items: [{ is: 'print', marks: [['dot', 1, 1, 1]], ...i }] })})`); assert.match(flat(y), /scale\(0\.637 1\)/); assert.match(flat(x), /scale\(1 0\.637\)/); assert.doesNotMatch(flat(y), /clip-?path/i);
  assert.match(flat({ ...y, size: [2 * H, 10] }), /clip-rule="evenodd" d="M6\.283 0H18\.85V10H6\.283Z"/); assert.match(flat({ ...x, size: [10, 2 * H] }), /d="M0 6\.283H10V18\.85H0Z"/);
});

test('clip paths stay unique across copies, translucent strokes use opacity, and downward header pins stay visible', () => {
  const d = { size: [20, 20], thick: 1.6, stuff: { tint: { color: '#336699', see: .4 } }, items: [{ is: 'print', size: [20, 20], holes: [[5, 5, 1]], marks: [['dot', 10, 10, 2]] }, { is: 'ring', r: 4, thick: 1, at: [10, 10, 1], as: 'tint' }], pins: [{ name: 'HDR', at: [1, 5, -10], kind: 'sig', side: 'l' }, { name: 'PAD', at: [10, 10, -1.6], kind: 'gnd', side: 'l' }] };
  const [a, b, ps] = get(`(() => { const k = learn('u1', ${JSON.stringify(d)}, [{ name: 'HDR' }, { name: 'PAD' }]); return [ART[k][2](), ART[k][2](), PINS[k]]; })()`);
  const idA = a.match(/id="(cut\d+_\w+)"/)?.[1], idB = b.match(/id="(cut\d+_\w+)"/)?.[1];
  assert.ok(idA && idB && idA !== idB, 'each draw gets its own clipPath id');
  assert.match(a, /<g opacity="0\.4"><g[^>]*><circle[^>]*stroke="#336699"/);
  assert.doesNotMatch(a, /fill-opacity/);
  assert.equal(ps[0].under, undefined); assert.equal(ps[0].through, 1);
  assert.equal(ps[1].under, 1); assert.equal(ps[1].through, undefined);
});

test('custom flat drawings build lazily and still detect back-side items in groups', () => {
  const g = { size: [10, 10], thick: 1.6, face: 'front', items: [{ is: 'group', side: 'back', items: [{ is: 'box', size: [2, 2, 1], at: [1, 1, 0] }] }] };
  const empty = { size: [10, 10], thick: 1.6, items: [{ is: 'group', side: 'back', items: [] }] };
  assert.equal(get(`SHAPES[learn('g1', ${JSON.stringify(g)})].two`), 1);
  assert.equal(get(`SHAPES[learn('g2', ${JSON.stringify(empty)})].two ?? null`), null);
  assert.equal(get(`Array.isArray(ART[learn('g1', ${JSON.stringify(g)})][3]) && typeof ART[learn('g1', ${JSON.stringify(g)})][4] == 'string'`), true);
});
