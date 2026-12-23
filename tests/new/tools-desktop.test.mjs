import test from 'node:test';
import { tools } from './browser.mjs';
test('find a resistor and the holes of a breadboard, desktop', tools('desktop'));
