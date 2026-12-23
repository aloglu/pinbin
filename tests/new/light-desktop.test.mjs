import test from 'node:test';
import { light } from './browser.mjs';
test('the model stays light, desktop', light('desktop'));
