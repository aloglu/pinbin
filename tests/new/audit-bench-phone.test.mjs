import test from 'node:test';
import { auditBench } from './browser.mjs';
for (const theme of ['light', 'dark']) test(`audit of Bench, phone, ${theme}`, { concurrency: true }, auditBench('phone', theme));
