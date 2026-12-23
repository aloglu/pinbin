import test from 'node:test';
import { auditBench } from './browser.mjs';
for (const theme of ['light', 'dark']) test(`audit of Bench, sideways, ${theme}`, { concurrency: true }, auditBench('sideways', theme));
