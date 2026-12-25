// GitHub runs the browser tests in parts. No test may get lost between them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inPart } from '../browser/part.mjs';

const NAMES = ['organizers with drawers, desktop', 'rows that open, phone', 'drafts, desktop', 'drafts, phone', 'any way 7, phone', 'something new, desktop', 'something new, phone'];

test('each test is in exactly one part, for any number of parts', () => {
  for (const of of [1, 2, 3, 7, 10]) assert.deepEqual(Array.from({ length: of }, (_, i) => inPart(NAMES, `${i + 1}/${of}`)).flat().sort(), [...NAMES].sort(), `${of} parts`);
});

test('without a part, all tests run in their order', () => {
  for (const none of [undefined, '']) assert.deepEqual(inPart(NAMES, none), NAMES);
});

test('a long test is alone while other parts have less work', () => {
  assert.deepEqual(inPart(NAMES, '1/5'), ['organizers with drawers, desktop']);
  for (const i of [2, 3, 4, 5]) assert.ok(inPart(NAMES, `${i}/5`).length, `part ${i}`);
});

test('a part that does not exist stops the run', () => {
  for (const bad of ['0/3', '4/3', '3', 'a/b', '1/0', '1/3/5', '-1/3']) assert.throws(() => inPart(NAMES, bad), /must look like/, bad);
});
