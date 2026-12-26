// The letters that stand on a part. A wrong letter can be a wrong value: 200m and 200M on a meter are not the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FONTS, lineOf, SILK, slants, styleOf, unknown, wide } from '../../pinbin/static/js/engine/letters.js';
import { text } from './load.mjs';

test('no thin letter looks like another one', () => {
  const seen = new Map(); for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz123456789ıçğöşüÇĞİÖŞÜ.,:;+-/=%°µΩ') { const l = lineOf(c); assert.ok(l, c); assert.ok(!seen.has(l), `${c} looks like ${seen.get(l)}`); seen.set(l, c); assert.match(l, /^M?[\d.\-MLHVZCQA ]+$/i); }
  assert.notEqual(lineOf('m'), lineOf('M')); assert.equal(lineOf('é'), lineOf('é')); assert.equal(lineOf('☃'), undefined); assert.equal(lineOf('A'), SILK.A); assert.ok(lineOf('Ş').startsWith(SILK.S));
});

test('how wide a font makes a letter, from the tables of Arial, Times and Courier', () => { // Arimo, Tinos and Cousine have the same widths as these three
  for (const [t, font, weight, w] of [['A', 'sans', 400, .667], ['i', 'sans', 400, .222], ['m', 'sans', 400, .833], ['W', 'sans', 400, .944], ['A', 'sans', 700, .722], ['i', 'sans', 700, .278], ['A', 'serif', 400, .722], ['i', 'serif', 400, .278], ['m', 'serif', 700, .833], ['W', 'mono', 400, .6], ['i', 'mono', 700, .6], ['0', 'sans', 400, .556]]) assert.ok(Math.abs(wide(t, font, weight) - w) < .002, `${t} ${font} ${weight}: ${wide(t, font, weight)}`);
  assert.ok(Math.abs(wide('200m') - (3 * .556 + .833)) < .003); assert.ok(wide('Label', 'narrow') < wide('Label', 'sans')); assert.equal(wide(''), 0); assert.equal(wide('☃'), .6);
});

test('each font has its file, its name in the page and its license', () => {
  const css = text('static/css/app.css'), names = new Set(); assert.deepEqual(FONTS, ['sans', 'narrow', 'serif', 'mono']);
  for (const f of FONTS) for (const w of [400, 700]) for (const it of [0, 1]) { const { family, weight, lean } = styleOf(f, w, it), file = `print-${f}-${w}${it && slants(f) ? '-slanted' : ''}.woff2`; assert.equal(weight, w); assert.equal(!!lean, !!it && !slants(f), 'the others lean'); assert.ok(css.includes(file) && css.includes(family), file); assert.ok(existsSync(new URL(`../../pinbin/static/fonts/${file}`, import.meta.url)), file); names.add(file); }
  assert.equal(names.size, 12); const license = text('static/fonts/LICENSE-print.txt'); assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/); for (const f of FONTS) assert.match(license, new RegExp(`print-${f}: Copyright`)); assert.equal(styleOf('sans', 900).weight, 400);
});

test('a sign that no font has', () => { assert.deepEqual(unknown('Aş中Ω☃中'), ['中', '☃']); assert.deepEqual(unknown('200 µA ± 5% “ok” …'), []); });
