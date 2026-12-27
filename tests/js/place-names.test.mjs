// The names in the picture of a project: no line crosses another line, no name covers another one, and a name moves only when it must
import test from 'node:test';
import assert from 'node:assert/strict';
import { cross, endOf, faults, HIGH, hull, placeBeside, placeNames, reachAt, through, together } from '../../pinbin/static/js/place-names.js';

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

test('the outline around points, and how far it reaches at a height', () => {
  const box = hull([[0, 0], [100, 0], [100, 50], [0, 50], [40, 20], [50, 0]]);
  assert.deepEqual(new Set(box.map(String)), new Set(['0,0', '100,0', '100,50', '0,50'])); // A point inside or on an edge is no corner
  assert.deepEqual(reachAt(box, 10, 20), [0, 100]); assert.deepEqual(reachAt(box, 50, 60), [0, 100]); assert.equal(reachAt(box, 51, 60), null);
  assert.deepEqual(reachAt(hull([[0, 50], [50, 0], [100, 50]]), 0, 25), [25, 75]); // A roof is narrow at the top
  assert.deepEqual(hull([[3, 4], [1, 2]]), [[1, 2], [3, 4]]); assert.equal(reachAt([], 0, 9), null);
});

test('pins that stand together form a group, also through each other', () => {
  assert.deepEqual(together([[0, 0, 0], [5, 0, 0], [10, 0, 0], [16, 0, 0], [16, 0, 5]]), [0, 0, 0, 3, 3]); // 6 mm apart is not together any more
  assert.deepEqual(together([[0, 0, 0], [10, 0, 0], [5, 0, 0]]), [0, 0, 0]); assert.deepEqual(together([]), []);
});

const VIEW = [4, 4, 396, 296], BOARD = [[100, 100], [300, 100], [300, 200], [100, 200]];
const beside = (q, group, { shape = BOARD, was, room = VIEW, w = 40 } = {}) => {
  const l = placeBeside(q, q.map(() => w), group, shape, room, was);
  l.forEach((p, i) => {
    assert.ok(p.at[0] >= room[0] && p.at[0] + w <= room[2] && p.at[1] >= room[1] && p.at[1] + 30 <= room[3], 'inside the picture'); assert.deepEqual(p.end, [p.left ? p.at[0] + w : p.at[0], p.at[1] + 15]);
    l.slice(i + 1).forEach((o, k) => { const j = i + 1 + k; assert.ok(!cross(q[i], p.end, q[j], o.end), 'no lines cross'); assert.ok(p.left != o.left || Math.abs(p.at[1] - o.at[1]) >= 33.9, 'names do not touch'); });
  });
  return l;
};
test('each name of a small part goes to the side of its pin, outside the part', () => {
  const l = beside([[110, 120], [110, 180], [290, 110], [290, 125], [290, 140]], [0, 1, 2, 2, 2]);
  assert.deepEqual(l.map(p => p.left), [true, true, false, false, false]);
  assert.deepEqual(l.map(p => p.end[0]), [84, 84, 316, 316, 316]); assert.deepEqual(l.slice(0, 2).map(p => p.end[1]), [120, 180]); // A name with space stands at the height of its pin
  assert.ok(Math.abs(l[3].end[1] - 125) < 1); // Names of close pins spread out around the middle of their pins
  assert.deepEqual(beside([[150, 120]], [0]).map(p => p.end[0]), [86]); // A pin inside the part: the name stands beside the part, not on it
  assert.deepEqual(beside([[120, 100], [270, 100]], [0, 0]).map(p => p.left), [true, true]); // A group stays together
});
test('a name changes its side only if the other side is clearly nearer, or if there is no room', () => {
  const at = x => [[x, 150]], side = (x, was, more) => beside(at(x), [0], { was, ...more })[0].left;
  assert.equal(side(200), true); assert.equal(side(210), false);
  assert.equal(side(210, [true]), true); assert.equal(side(221, [true]), false); assert.equal(side(190, [false]), false); assert.equal(side(179, [false]), true); // 40 pixels
  assert.deepEqual(beside([[205, 120], [205, 140]], [0, 0], { was: [undefined, true] }).map(p => p.left), [true, true]); // One known side is enough for its group
  assert.equal(side(190), true); assert.equal(side(190, [], { room: [60, 4, 396, 296] }), false); // There is no room for the name at the left
});
test('names of a row that lies across do not cross their lines', () => {
  for (const down of [-8, 0, 8]) beside([0, 1, 2, 3, 4].map(i => [120 + i * 15, 205 + i * down / 4]), [0, 0, 0, 0, 0]);
  const l = beside([[110, 10], [110, 14]], [0, 0]); assert.deepEqual(l.map(p => p.at[1]), [6, 40]); // At the top edge, names move down
});
