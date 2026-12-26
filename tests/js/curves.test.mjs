// Curved things in numbers: a soft outline, a handle, and a wire or a tape on a reel. Every expected number here comes from the size of the thing itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyRings, corners, curved, endLine, endRings, sidesOf, through, turnsOf, windingRows } from '../../pinbin/static/js/engine/curves.js';

const near = (a, b, d = .001) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), far = (p, q) => Math.hypot(...p.slice(0, 3).map((v, k) => v - q[k])), middle = l => [0, 1, 2].map(k => l.reduce((s, p) => s + p[k], 0) / l.length);
const circle = (n, r) => Array.from({ length: n }, (_, k) => [r * Math.cos(2 * Math.PI * k / n), r * Math.sin(2 * Math.PI * k / n)]);

test('a circle has so many sides that nobody sees them', () => {
  for (const r of [.5, 5, 20, 30]) assert.ok(r * (1 - Math.cos(Math.PI / sidesOf(r))) <= .0101, `${r}`); // The middle of a side is this far from the real circle
  assert.equal(sidesOf(.01), 32); assert.equal(sidesOf(.01, 12), 12); assert.equal(sidesOf(400), 160); assert.equal(sidesOf(7) % 4, 0);
});

test('points with small turns become a curve, and corners and long sides stay', () => {
  const l = curved(circle(12, 10)); assert.ok(l.length > 24); for (const p of l) near(Math.hypot(...p), 10, .02); // 12 points alone are 0.34 mm away from the circle
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]]; assert.deepEqual(curved(square), square); const bent = [[0, 0], [10, 0], [10, 10], [5, 11], [0, 10]]; assert.equal(curved(bent).length, 5, 'one small turn alone is a corner');
  const quarter = Array.from({ length: 5 }, (_, k) => [17 + 3 * Math.sin(k * Math.PI / 8), 3 - 3 * Math.cos(k * Math.PI / 8)]), plate = curved([[0, 0], ...quarter, [20, 20], [0, 20]]);
  for (const [x, y] of plate) { assert.ok(x > -1e-9 && y > -1e-9 && x < 20 + 1e-9 && y < 20 + 1e-9, `${x} ${y} is outside`); if (x > 17 && y < 3) near(Math.hypot(x - 17, y - 3), 3, .02); } // Its long sides stay straight, and its round corner has the radius of 3
  assert.ok(plate.filter(([x, y]) => x > 17 && y < 3).length > 8); const three = [[0, 0], [1, 0], [0, 1]]; assert.equal(curved(three), three);
  const open = curved(circle(12, 10).slice(0, 6), true); assert.deepEqual([open[0], open.at(-1)], [circle(12, 10)[0], circle(12, 10)[5]]); for (const p of open) near(Math.hypot(...p), 10, .15);
});

test('at a real corner, the light changes at once', () => {
  assert.deepEqual(corners([[0, 0], [5, 0], [5, 5]]), [[0, 0], [5, 0], [5, 0], [5, 5]]); assert.deepEqual(corners([[0, 0], [5, 0], [10, 1]]), [[0, 0], [5, 0], [10, 1]]);
});

test('a soft line goes through each point', () => {
  const l = [[0, 0, 0, 1], [10, 0, 0, 3], [10, 10, 5, 2]], s = through(l, 8); assert.equal(s.length, 17); for (const [k, p] of l.entries()) s[k * 8].forEach((v, i) => near(v, p[i])); assert.equal(through([[1, 1, 1], [1, 1, 1]]).length, 1);
});

const size = ring => { const m = middle(ring), y = ring.map(p => p[1]), z = ring.map(p => p[2]); return { at: m, wide: Math.max(...y) - Math.min(...y), high: Math.max(...z) - Math.min(...z) }; };
test('a handle has at each point the size that the record says', () => {
  const line = [[0, 0, 5, 4, 3], [20, 0, 5, 8, 6], [40, 0, 5, 4, 3]], l = bodyRings({ line }), at = x => l.reduce((a, r) => Math.abs(middle(r)[0] - x) < Math.abs(middle(a)[0] - x) ? r : a);
  const m = size(at(20)); near(m.wide, 8, .1); near(m.high, 6, .1); near(m.at[1], 0); near(m.at[2], 5); assert.ok(size(at(8)).wide < 7.5);
  for (const [r, x] of [[l[0], 0], [l.at(-1), 40]]) { near(middle(r)[0], x, .001); assert.ok(size(r).wide < .01, 'its ends are closed and round'); }
  const cut = bodyRings({ line, flat: true }); near(size(cut[0]).wide, 0, .001); near(size(cut[1]).wide, 4, .1); near(middle(cut[1])[0], 0); near(size(cut.at(-2)).high, 3, .1);
  const box = bodyRings({ line, square: .3 }), corner = r => Math.max(...r.map(p => Math.hypot(p[1], p[2] - 5))), mid = l => l.reduce((a, r) => size(r).wide > size(a).wide ? r : a); assert.ok(corner(mid(box)) > corner(mid(l)) + .3, 'a small number for square makes it more like a box');
});

test('a cover on a handle stands only on its own side', () => {
  const line = [[0, 0, 0, 10, 10], [30, 0, 0, 10, 10]], top = bodyRings({ line, sweep: [-45, 90] }).flat(), right = bodyRings({ line, sweep: [45, 90] }).flat(); // Somebody who goes along x has their right hand at +y
  assert.ok(top.every(p => p[2] >= -1e-6)); near(Math.max(...top.map(p => p[2])), 5, .01); assert.ok(right.every(p => p[1] >= -1e-6)); near(Math.max(...right.map(p => p[1])), 5, .01);
});

test('a ridge and a thumb guard get enough rings, and they do not turn the handle', () => {
  const line = [[0, 0, 0, 10, 10], [20, 0, 0, 10, 10], [21, 2, 0, 14, 10], [22, 0, 0, 10, 10], [60, 0, 0, 10, 10]], l = bodyRings({ line }), near21 = l.filter(r => Math.abs(middle(r)[0] - 21) < 1); assert.ok(near21.length >= 6, `${near21.length}`);
  near(Math.max(...l.flat().map(p => p[1])), 9, .15); near(Math.min(...l.flat().map(p => p[1])), -5, .3); for (const r of l) { const x = r.map(p => p[0]); assert.ok(Math.max(...x) - Math.min(...x) < 6, 'a ring stands across the handle'); }
  const many = bodyRings({ line: Array.from({ length: 60 }, (_, k) => [k * 2, k % 2, 0, k % 2 ? 12 : 9, 10]) }); assert.ok(many.length < 300); assert.ok(many.length > 60);
});

const COIL = { r: 10, hole: 4, high: 12, thick: 1 }, TAPE = { r: 10, high: 6, thick: .3, wide: 2 };
test('a winding stays between the reel and its own radius, and is closed around', () => {
  assert.equal(turnsOf(COIL), 12); assert.equal(turnsOf(TAPE), 3); assert.equal(turnsOf({ high: 1, wide: 3 }), 1);
  for (const c of [COIL, TAPE, { ...TAPE, woven: true }]) { const all = windingRows(c).flat(); for (const p of all) { const r = Math.hypot(p[0], p[1]); assert.ok(r <= c.r + (c.woven ? c.thick * .13 : .02) && r >= c.r - c.thick * 1.2, `${r}`); assert.ok(p[2] >= 0 && p[2] <= c.high); } near(Math.max(...all.map(p => p[2])), c.high); near(Math.min(...all.map(p => p[2])), 0); }
  const rows = windingRows(COIL), turn = r => Math.atan2(r[3][1], r[3][0]); assert.ok(rows.length / sidesOf(10, 48) >= 13, 'half a turn more at both ends'); near(Math.abs(turn(rows[0]) - turn(rows[sidesOf(10, 48)])) % (2 * Math.PI), 0, .001);
  assert.ok(windingRows({ ...TAPE, woven: true }).flat().some(p => p[3] < .6), 'a woven tape has dark places'); assert.ok(windingRows(TAPE).flat().every(p => p[3] == 1));
});

test('the loose end starts on the winding and ends where the record says', () => {
  for (const c of [COIL, TAPE]) {
    const end = [[14, 3, 4], [18, 9, 2]], l = endLine({ ...c, end }), rings = endRings({ ...c, end }); assert.ok(Math.hypot(l[0][0], l[0][1]) < c.r, 'its start is hidden in the winding'); assert.ok(far(l.at(-1), end[1]) < .001); assert.ok(Math.min(...l.map(p => far(p, end[0]))) < .001);
    for (const p of l) assert.ok(Math.hypot(p[0], p[1]) > c.r - c.thick, 'it does not go through the reel'); near(far(middle(rings.at(-1)), end[1]), 0, .05); const z = rings.at(-1).map(p => p[2]); near(Math.max(...z) - Math.min(...z), c.wide || c.thick, c.wide ? .15 : .1); // A tape stands on its edge, as on the reel
  }
  const close = endLine({ ...COIL, end: [[0, 10.6, 3]] }); assert.ok(close.every(p => Number.isFinite(p[0] + p[1] + p[2])));
});
