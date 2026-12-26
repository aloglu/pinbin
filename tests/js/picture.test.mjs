// The pictures of a 3D model that an agent gets, and what looks wrong in them. Each model here is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { text as file } from './load.mjs';
import { wrongShape } from '../../pinbin/node/shape.js';
import { alone, picture } from '../../pinbin/node/picture.js';

const FROM = { title: 'Invented', text: 'For a test.' }, BOARD = { is: 'plate', size: [20, 10], at: [0, 0, -1.6], high: 1.6, as: 'board', color: '#123a7a' };
const model = (items, more = {}) => ({ from: FROM, size: [20, 10], thick: 1.6, items: [BOARD, ...items], ...more }), hints = async (...a) => (await picture(model(...a))).hints;
const none = async (...a) => assert.deepEqual(await hints(...a), []), one = async (re, ...a) => { const l = await hints(...a); assert.equal(l.length, 1, l.join('\n')); assert.match(l[0], re); };
const P = [[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0], [0, 0, 4], [4, 0, 4], [4, 4, 4], [0, 4, 4]], OUT = [[4, 7, 6, 5], [0, 1, 2, 3], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]; // Seen from outside, the corners of each face go around against the clock
const cube = (faces, more = {}) => ({ is: 'faces', points: P, faces, at: [6, 3, 0], color: '#cc3322', ...more }), text = (t, x, y, at = [0, 0, 0]) => ({ is: 'print', size: [20, 10], at, marks: [['text', t, x, y, 1.5]] });
const pixels = async png => { const i = await loadImage(Buffer.from(png, 'base64')), c = createCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); return { w: i.width, h: i.height, at: (u, v) => [...x.getImageData(u, v, 1, 1).data].slice(0, 3) }; };
const count = (p, is, [x1, y1, x2, y2] = [0, 0, p.w, p.h]) => { let n = 0; for (let y = y1; y < y2; y += 2) for (let x = x1; x < x2; x += 2) if (is(p.at(x, y))) n++; return n; };
const reds = ([r, g, b]) => r > 120 && g < 70 && b < 70, blues = ([r, g, b]) => b > r + 40;

test('a thing with a face that is missing or turned around', async () => {
  await none([cube(OUT)]); await one(/^The person looks into or through these things: items 1 \(faces\) in “From above”.*against the clock\.$/, [cube(OUT.map(f => [...f].reverse()))]); await one(/items 1 \(faces\)/, [cube(OUT.slice(1))]);
  await one(/items 1: items 0 \(faces\)/, [{ is: 'group', at: [1, 1, 0], items: [cube(OUT.slice(1), { at: [2, 2, 0] })] }]);
});

test('a round thing and a rod that are open', async () => {
  const round = line => ({ is: 'round', at: [10, 5, 0], line, as: 'black' });
  await none([round([[0, 0], [3, 0], [3, 5], [0, 5]])]); await one(/items 1 \(round, black\).*An end is open/, [round([[3, 0], [3, 5]])]); await none([round([[2, 0], [3, 0], [3, 5], [2, 5], [2, 0]])]);
  const rod = more => ({ is: 'rod', at: [10, 5, 0], r: 3, high: 5, ...more }); await none([rod()]); await none([rod({ hole: 2 })]); await one(/items 1 \(rod\).*Leave open out/, [rod({ open: true })]);
});

test('an opening in a rail and in a plate, and the ends of a wire: the page draws their inner sides', async () => {
  const L = [[0, 0], [6, 0], [6, 3], [0, 3]], H = [[1, 1], [5, 1], [5, 2], [1, 2]];
  for (const along of ['x', 'y']) for (const line of [L, [...L].reverse()]) for (const hole of [H, [...H].reverse()]) await none([{ is: 'rail', along, line, holes: [hole], long: 5, at: [7, 2, 0], as: 'steel' }]);
  const O = [[0, 0], [8, 0], [8, 6], [0, 6]], I = [[2, 2], [6, 2], [6, 4], [2, 4]]; for (const line of [O, [...O].reverse()]) for (const hole of [I, [...I].reverse()]) await none([{ is: 'plate', line, holes: [hole], high: 3, at: [5, 2, 0], color: '#888888' }]);
  for (const soft of [false, true]) await none([{ is: 'tube', line: [[4, 5, 2], [10, 5, 2], [16, 3, 4]], r: 1.5, soft, color: '#cc3322' }]);
});

test('words and marks that lie on nothing, and words that something covers', async () => {
  await none([text('GOOD', 10, 5)]); await one(/^items 1 \(print\): the words “HIGH” lie on nothing: no surface is within 0\.4 mm below them\.$/, [text('HIGH', 10, 5, [0, 0, 2])]); await none([text('NEAR', 10, 5, [0, 0, .3])]);
  await one(/: something covers the words “UNDER”\.$/, [text('UNDER', 10, 5), { is: 'box', size: [12, 6, 2], at: [4, 2, 0], color: '#222222' }]);
  const dots = n => ({ is: 'print', size: [20, 10], at: [0, 0, 3], marks: Array.from({ length: n }, (_, k) => ['dot', 3 + k, 3, .4]) }); await one(/: 1 other mark lies on nothing/, [dots(1)]); await one(/: 2 other marks lie on nothing/, [dots(2)]);
  await one(/the words “A” and 1 other mark lie on nothing/, [{ is: 'print', size: [20, 10], at: [0, 0, 3], marks: [['words', 'A', 3, 3, 1, 1], ['line', [[1, 1], [5, 1]], .3]] }]);
  const box = { is: 'box', size: [9, 10, 2], at: [11, 0, 0], color: '#222222' }, small = marks => ({ is: 'print', size: [8, 10], at: [0, 0, 0], holes: [[4, 5, 1.5]], marks }); await none([box, small([['text', 'AWAY', 15, 5, 1.5], ['line', [[12, 2], [18, 2]], .3]])]); await one(/covers the words “UNDER”/, [box, { ...text('UNDER', 15, 5), holes: [[4, 5, 1.5]] }]); // Nobody sees a mark beside the print
  const hole = { ...BOARD, holes: [[4, 5, 1.5]] }, ring = [['dot', 4, 5, 2.2]]; assert.deepEqual((await picture({ ...model([small(ring)]), items: [hole, small(ring)] })).hints, []); assert.match((await picture({ ...model([]), items: [hole, { ...small(ring), holes: undefined }] })).hints[0], /1 other mark lies on nothing/); // A ring around a hole
  await none([{ ...text('BACK', 10, 5), side: 'back' }]); await one(/“BACK” lie on nothing/, [{ ...text('BACK', 10, 5, [0, 0, 2]), side: 'back' }]);
});

test('words around a point: on the part, in the air and covered', async () => {
  const round = (at, more = 0) => ({ is: 'print', size: [20, 10], at, marks: [['around', 'ROUND', 10, 5, 3, 1.5, more, '#ffffff']] }); await none([round([0, 0, 0])]); await one(/the words “ROUND” lie on nothing/, [round([0, 0, 2])]);
  await one(/covers the words “ROUND”/, [round([0, 0, 0]), { is: 'box', size: [10, 4.9, 1], at: [5, 0, 0], color: '#222222' }]); await none([round([0, 0, 0], 180), { is: 'box', size: [10, 1.6, 1], at: [5, 0, 0], color: '#222222' }]);
});

test('words that are far from the usual width of their font', async () => {
  const say = (t, w, ...more) => ({ is: 'print', size: [20, 10], marks: [['words', t, 1, 5, 2, w, '#ffffff', 0, ...more]] }), own = 2 * (3 * .556 + .833); // 200m, from the table of Arial
  await none([say('200m', own)]); await none([say('200m', null)]); await none([say('200m', own * .7)]); await one(/^items 1 \(print\): the words “200m” are pressed to 50% of their usual width\..*null keeps/, [say('200m', own / 2)]); await one(/pulled to 200%/, [say('200m', own * 2)]);
  await one(/pressed to 5\d%/, [say('ilil', 1, 400, 0, 'sans')]); await none([say('ilil', 4 * 1.2, 400, 0, 'mono')]); assert.equal((await hints(Array(9).fill(say('200m', own / 2)))).length, 4);
});

test('the example in the guide with a wire on a reel is right', async () => {
  const items = [JSON.parse([...file('guide/model.md').matchAll(/```\n([^]*?)```/g)].map(m => m[1]).find(t => t.includes('"coil"')))], d = { from: FROM, size: [40, 40], items }; assert.deepEqual(wrongShape('x', d, []), []); assert.deepEqual((await picture(d)).hints, []);
});

test('a label around something round: on it, in the air, with the wrong direction, and all the way around', async () => {
  const can = { is: 'round', at: [10, 5, 0], line: [[0, 0], [4, 0], [4, 12], [0, 12]], as: 'black' }, W = 8 * Math.PI - .01, label = (w, more, turn = 0) => ({ is: 'group', at: [10, 5, 0], turn, items: [{ is: 'print', size: [w, 6], at: [-w / 2, 4, 9], tilt: 90, bent: 4, along: 'y', marks: [['area', [[0, 0], [w, 0], [w, 6], [0, 6]], '#c21f1f'], ['words', 'LABEL', w / 2 - 4, 4, 3, 8, '#ffffff']], ...more }] });
  await none([can, label(10)]); await none([can, label(10, {}, 90)]); await one(/the words “LABEL” and 1 other mark lie on nothing: .* use bent and along\.$/, [can, label(10, { bent: 40 })]); await one(/“LABEL”.* lie on nothing/, [can, label(10, { along: 'x' })]); await one(/“LABEL”.* lie on nothing/, [can, label(10, { at: [-5, 5, 9] })]);
  await one(/covers the words “LABEL”/, [can, label(10, { at: [-5, 3.7, 9] })]);
  await none([can, label(W)]); const p = await pixels((await picture(model([can, label(W)]))).png[1]); // From each side, the label is red, and as strong as its color
  for (let k = 0; k < 4; k++) { const x = Math.round(14 + k * (1430 / 4 + 14)); assert.ok(count(p, reds, [x, 500, Math.min(p.w, x + 357), p.h]) > 200, `side ${k}`); }
});

test('the can in the guide: it is right, and its label is where the guide says', async () => {
  const can = JSON.parse([...file('guide/model.md').matchAll(/```\n([^]*?)```/g)].map(m => m[1]).find(t => t.includes('"bent"'))), at = async turn => { const c = structuredClone(can), p = c.items[1].items[0]; c.items[1].turn = turn; p.marks.push(['area', [[0, 0], [20, 0], [20, 3], [0, 3]], '#c21f1f']); const d = { from: FROM, size: [22, 22], items: [{ ...c, at: [11, 11, 0] }] }; assert.deepEqual(wrongShape('x', d, []), []); const r = await picture(d); assert.deepEqual(r.hints, []); const s = await pixels(r.png[1]); return [0, 1, 2, 3].map(k => count(s, reds, [14 + k * 371, s.h - 340, 14 + k * 371 + 357, s.h])); };
  for (const [turn, side] of [[0, 0], [180, 1], [90, 2], [270, 3]]) { const l = await at(turn); assert.equal(l.indexOf(Math.max(...l)), side, `turn ${turn}: ${l}`); } // The pictures: front, back, left, right
});

test('glass with nothing behind it is light, and shows nothing of the model before it', async () => {
  const glass = { ...model([]), stuff: { pane: { color: '#ffffff', see: 0.3 } }, items: [{ is: 'box', size: [20, 10, 4], at: [0, 0, 0], as: 'pane' }] }, red = model([cube(OUT, { at: [8, 3, 0] })]); assert.deepEqual(wrongShape('x', glass, []), []);
  const first = (await picture(glass)).png; await picture(red); const again = (await picture(glass)).png; assert.deepEqual(again, first); const p = await pixels(first[0]); assert.ok(p.at(378, 200).every(v => v > 200), String(p.at(378, 200)));
});

test('a pin beside the part, and one in the air', async () => {
  const pin = (...at) => ({ pins: [{ name: 'SIG', at, kind: 'sig', side: 't' }] });
  await none([], pin(5, 5, .5)); await one(/^the pin SIG is beside the part/, [], pin(5, 14, .5)); await one(/^the pin SIG is in the air: its z is 4, and the surface there is at 0\.$/, [], pin(5, 5, 4));
  await none([], pin(5, 5, -1.6)); await one(/in the air: its z is -6, and the surface there is at -1\.6\./, [], pin(5, 5, -6));
  const l = await hints([], { pins: Array.from({ length: 12 }, (_, k) => ({ name: `P${k}`, at: [5, 40 + k, 0], kind: 'sig', side: 'l' })) }); assert.equal(l.length, 9); assert.equal(l[8], 'and 4 more pins.');
});

test('the two pictures: colors, places, both sides and the names of the pins', async () => {
  const d = model([cube(OUT, { at: [14, 3, 0] })], { unseen: ['left'], pins: [{ name: 'SIG', at: [3, 5, .2], kind: 'sig', side: 't' }] }), [a, b] = await Promise.all((await picture(d)).png.map(pixels)); assert.equal(a.w, 1500); assert.equal(b.w, 1500); assert.ok(a.h < 1400 && b.h < 1100);
  const top = [14, 40, 742, 390], low = [758, 40, 1486, 390]; assert.ok(count(a, blues, top) > 5000 && count(a, blues, low) > 5000);
  assert.equal(count(a, reds, [14, 40, 378, 390]), 0, 'the cube is on the right'); assert.ok(count(a, reds, [378, 40, 742, 390]) > 1000); assert.equal(count(a, reds, low), 0, 'the board covers it from below');
  const bare = await pixels((await picture(model([cube(OUT, { at: [14, 3, 0] })]))).png[0]); assert.ok(a.h > bare.h + 100, 'a row more for the pins'); assert.ok(count(a, reds, [14, bare.h, 378, a.h]) > 5, 'a red ring at the pin');
});

test('the name of a thing inside groups', () => assert.deepEqual(alone([{ is: 'box' }, { is: 'group', items: [{ is: 'pad' }, { is: 'group', items: [{ is: 'round', as: 'tin' }] }] }]).map(t => t.say), ['items 0 (box)', 'items 1: items 0 (pad)', 'items 1: items 1: items 0 (round, tin)']));
