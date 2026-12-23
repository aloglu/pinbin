import test from 'node:test';
import { auditProjects } from './browser.mjs';
for (const theme of ['light', 'dark']) test(`audit of projects, phone, ${theme}`, { concurrency: true }, auditProjects('phone', theme));
