import test from 'node:test';
import { projectPages } from './browser.mjs';
test('project pages, desktop', projectPages('desktop'));
