import test from 'node:test';
import { light } from './browser.mjs';
test('the model stays light, phone', light('phone'));
