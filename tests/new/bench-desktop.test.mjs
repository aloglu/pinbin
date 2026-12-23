import test from 'node:test';
import { benchPages } from './browser.mjs';
test('Settings and Bench, desktop', benchPages('desktop'));
