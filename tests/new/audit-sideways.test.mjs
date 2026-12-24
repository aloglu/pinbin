import test from 'node:test';
import { audit } from './browser.mjs';
for (const what of ['parts', 'projects']) for (const theme of ['light', 'dark']) test(`audit of ${what}, sideways, ${theme}`, { concurrency: 2 }, audit('sideways', what, theme));
