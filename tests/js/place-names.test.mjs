// The names in the picture of a project: no line crosses another line, no name covers another one, and a name moves only when it must
import test from 'node:test';
import assert from 'node:assert/strict';
import { cross, endOf, faults, HIGH, placeNames, through } from '../../pinbin/static/js/place-names.js';

const ROOM = [4, 4, 600, 400], name = (x, y, bx, by, w = 50) => ({ at: [x, y], w, box: [bx, by] }), boxes = l => l.map(p => p.b.slice(0, 2));
const apart = (p, q) => Math.max(p.b[0], q.b[0]) - Math.min(p.b[0] + p.w, q.b[0] + q.w) >= 3 || Math.abs(p.b[1] - q.b[1]) - HIGH >= 3;
function good(l, legs = []) {
  for (const [i, p] of l.entries()) {
    assert.ok(p.b[0] >= ROOM[0] && p.b[0] + p.w <= ROOM[2] && p.b[1] >= ROOM[1] && p.b[1] + HIGH <= ROOM[3], 'inside the picture');
    assert.ok(!through(p.at, p.at, p.b), 'not on its own point'); assert.ok(!legs.some(([a, b]) => through(a, b, p.b)), 'no leg goes through it');
    for (const q of l.slice(i + 1)) { assert.ok(!cross(p.at, p.e, q.at, q.e), 'no lines cross'); assert.ok(apart(p, q), 'next to each other'); assert.ok(!through(p.at, p.e, q.b) && !through(q.at, q.e, p.b), 'no line goes through a name'); }
  }
}

test('the line of a name ends at the side of its box that is near', () => {
  assert.deepEqual(endOf([100, 100], [130, 90, 50]), [130, 104]); assert.deepEqual(endOf([100, 100], [20, 90, 50]), [70, 104]); // Beside it: the middle of the side
  assert.deepEqual(endOf([100, 100], [80, 130, 50]), [105, 130]); assert.deepEqual(endOf([100, 100], [80, 40, 50]), [105, 68]); // Below and above it
});

test('two lines cross, or they do not', () => {
  assert.equal(cross([0, 0], [10, 10], [0, 10], [10, 0]), true); assert.equal(cross([0, 0], [10, 0], [0, 5], [10, 5]), false);
  assert.equal(cross([0, 0], [4, 4], [0, 10], [10, 0]), false); assert.equal(cross([0, 10], [10, 0], [0, 0], [4, 4]), false); // It ends before the other line, from both sides
  assert.equal(cross([0, 0], [10, 10], [10, 10], [20, 0]), false); // They only touch
});

test('a line goes through a box', () => {
  const box = [10, 10, 50]; assert.equal(through([0, 20], [100, 20], box), true); assert.equal(through([0, 5], [100, 5], box), false); assert.equal(through([20, 0], [20, 100], box), true); assert.equal(through([5, 0], [5, 100], box), false);
  assert.equal(through([0, 20], [9, 20], box), false); assert.equal(through([0, 0], [20, 20], box), true); assert.equal(through([0, 40], [70, 40], box), false); assert.equal(through([0, 40], [70, 40], box, 5), true); // With 5 pixels of air
});

test('names without a fault keep their usual places', () => {
  const l = [name(100, 100, 30, 60), name(200, 100, 230, 60)], r = placeNames(l, ROOM); assert.equal(faults(r), 0); assert.deepEqual(boxes(r), [[30, 60], [230, 60]]); good(r);
  assert.deepEqual(placeNames([{ ...l[0], end: [55, 88] }], ROOM)[0].e, [55, 88]); // The usual end of a line counts too
  assert.deepEqual(placeNames([name(590, 390, 598, 398)], ROOM)[0].b.slice(0, 2).map((v, i) => v <= [550, 372][i]), [true, true]); // Never outside the picture
});

test('names with crossed lines change places', () => { // The picture that the owner sent: the upper point had the lower name
  const l = [name(55, 55, 125, 77, 40), name(91, 111, 125, 42, 40)], before = l.map(p => ({ ...p, b: [...p.box, p.w], e: endOf(p.at, [...p.box, p.w]) })); assert.ok(faults(before) >= 600);
  const r = placeNames(l, ROOM); good(r); assert.ok(r[0].b[1] < r[1].b[1]);
});

test('a name does not cover a ring, another name or a leg', () => {
  good(placeNames([name(100, 100, 80, 90), name(200, 100, 230, 90)], ROOM)); good(placeNames([name(100, 100, 175, 90), name(200, 100, 230, 90)], ROOM)); good(placeNames([name(100, 100, 120, 130), name(130, 100, 125, 135)], ROOM));
  const legs = [[[150, 0], [150, 100]]], r = placeNames([name(100, 60, 130, 50)], ROOM, { legs }); assert.equal(through(...legs[0], [130, 50, 50]), true); good(r, legs);
});

test('a name leaves a wire free if there is room', () => {
  const wire = Array.from({ length: 20 }, (_, i) => [100 + i * 6, 122]), l = [name(100, 100, 114, 122)]; assert.deepEqual(boxes(placeNames(l, ROOM)), [[114, 122]]);
  const [{ b }] = placeNames(l, ROOM, { avoid: wire }); assert.ok(!wire.some(([x, y]) => x > b[0] && x < b[0] + 50 && y > b[1] && y < b[1] + HIGH), b.join());
});

test('while the view moves, a name stays with its point', () => {
  const l = [name(100, 100, 30, 60), name(200, 100, 230, 60)], was = [[-70, -40], [20, 20]]; assert.deepEqual(boxes(placeNames(l, ROOM, { was })), [[30, 60], [220, 120]]);
  const later = l.map(p => ({ ...p, at: [p.at[0] + 40, p.at[1] + 30], box: [0, 0] })); assert.deepEqual(boxes(placeNames(later, ROOM, { was })), [[70, 90], [260, 150]]); // Its usual place does not count
  assert.deepEqual(boxes(placeNames(l, ROOM, { was: [was[0], undefined] })), [[30, 60], [230, 60]]); // A name that comes into the picture gets its usual place
});

test('only the name with a fault moves, and only a little', () => {
  const l = [name(100, 100, 0, 0), name(150, 160, 0, 0), name(400, 300, 0, 0)], was = [[22, 12], [-10, -30], [22, 12]], r = placeNames(l, ROOM, { was }); good(r);
  const moved = r.map((p, i) => Math.hypot(p.b[0] - p.at[0] - was[i][0], p.b[1] - p.at[1] - was[i][1])); assert.equal(moved.filter(Boolean).length, 1, moved.join()); assert.equal(moved[2], 0); assert.ok(Math.max(...moved) < 80, moved.join());
});

test('names stay good and calm while their points turn around each other', () => {
  const at = t => [[0, 0], [60, 0], [0, 40], [60, 40]].map(([x, y]) => { const a = x - 30, b = y - 20; return [300 + a * Math.cos(t) - b * Math.sin(t), 200 + (a * Math.sin(t) + b * Math.cos(t)) * .6]; });
  let was = null, moves = 0; for (let i = 0; i < 400; i++) {
    const r = placeNames(at(i * Math.PI / 200).map(([x, y]) => name(x, y, x + 20, y + 20, 45)), ROOM, { was }); good(r);
    const off = r.map(p => [p.b[0] - p.at[0], p.b[1] - p.at[1]]); if (was) moves += off.filter((o, j) => Math.hypot(o[0] - was[j][0], o[1] - was[j][1]) > 30).length; was = off; // A smaller move is a slide that nobody sees as a jump
  } assert.ok(moves > 0 && moves < 28, `${moves} jumps of 4 names in one full turn`);
});
