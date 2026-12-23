import test from 'node:test';
import { fromAgent } from './browser.mjs';
test('what the agent adds, desktop', fromAgent('desktop'));
