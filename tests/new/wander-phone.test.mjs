import test from 'node:test';
import { wander } from './ways.mjs';
for (const seed of [7, 2026]) test(`any way, phone, ${seed}`, { concurrency: true }, wander('phone', seed));
