import test from 'node:test';
import { benchPages } from './browser.mjs';
test('Settings and the usual ways, desktop', benchPages('desktop'));
