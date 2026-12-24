import test from 'node:test';
import { wander } from './ways.mjs';
for (const seed of [7, 2026]) test(`any way, sideways, ${seed}`, { concurrency: true }, wander('sideways', seed));
