import test from 'node:test';
import { auditProjects } from './browser.mjs';
for (const theme of ['light', 'dark']) test(`audit of projects, sideways, ${theme}`, { concurrency: true }, auditProjects('sideways', theme));
