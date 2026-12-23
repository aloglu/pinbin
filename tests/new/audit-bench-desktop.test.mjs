import test from 'node:test';
import { auditBench } from './browser.mjs';
for (const theme of ['light', 'dark']) test(`audit of Bench, desktop, ${theme}`, { concurrency: true }, auditBench('desktop', theme));
