// A note can have bold words, headings, lists and links. A place is a word in the record of each part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const part = (id, name, place, more = {}) => ({ id, rev: 3, name, type: 'Small parts', owned: 1, ...place ? { place } : {}, ...more });
const js = await load({ part: [part('led', 'Red LED', 'Drawer 2'), part('btn', 'Button', 'Drawer 2'), part('fan', 'Fan', 'Blue box'), part('cap', 'Capacitor', '', { note: '# From the **old** lamp\nSee [the shop](https://shop.example/zebra)' })], buy: [] });
const call = (f, ...a) => js(`${f}(${a.map(x => JSON.stringify(x)).join(', ')})`);
const md = t => call('markdown', t), bare = t => call('unmarked', t);
const link = (url, name) => `<a class="t" href="${url}" target="_blank" rel="noopener">${name}</a>`;

test('a note without signs stays as the person typed it', () => {
  assert.equal(md('The cable is loose'), '<p>The cable is loose</p>');
  assert.equal(md('One\nTwo\r\nThree'), '<p>One<br>Two<br>Three</p>');
  assert.equal(md('One\n\nTwo'), '<p>One</p><p>Two</p>');
  for (const t of ['5*3*2 = 30', '2 * 3 * 4', 'GPIO_NUM_4 and GPIO_NUM_5', '#1 is broken', '-5 V', '**', 'a_b_c', '3.3 V', '[a note](no address)']) assert.equal(md(t), `<p>${t}</p>`);
  assert.equal(md(''), '');
});

test('bold, italic, headings and lists', () => {
  assert.equal(md('**Do not** use *this* or _that_.'), '<p><b>Do not</b> use <i>this</i> or <i>that</i>.</p>');
  assert.equal(md('***Stop***'), '<p><b><i>Stop</i></b></p>');
  assert.equal(md('**One** and **two**'), '<p><b>One</b> and <b>two</b></p>');
  assert.equal(md('# Big\nText\n### Small'), '<h4>Big</h4><p>Text</p><h4>Small</h4>');
  assert.equal(md('- one\n* **two**\n\nEnd'), '<ul><li>one</li><li><b>two</b></li></ul><p>End</p>');
  assert.equal(md('Do:\n1. one\n2. two'), '<p>Do:</p><ol><li>one</li><li>two</li></ol>');
  assert.equal(md('3) three\n4) four'), '<ol start="3"><li>three</li><li>four</li></ol>');
});

test('links', () => {
  assert.equal(md('See [the *shop*](https://a.example/x_y_z).'), `<p>See ${link('https://a.example/x_y_z', 'the *shop*')}.</p>`);
  assert.equal(md('**[Shop](https://a.example)**'), `<p><b>${link('https://a.example', 'Shop')}</b></p>`);
  assert.equal(md('Go to https://a.example/b_c_d?e=1&f=2.'), `<p>Go to ${link('https://a.example/b_c_d?e=1&amp;f=2', 'https://a.example/b_c_d?e=1&amp;f=2')}.</p>`);
  assert.equal(md('[W](https://a.example/wiki/Fuse_(electrical))'), `<p>${link('https://a.example/wiki/Fuse_(electrical)', 'W')}</p>`);
  assert.equal(md('**https://a.example**'), `<p><b>${link('https://a.example', 'https://a.example')}</b></p>`);
});

test('a note can never put its own code in the page', () => {
  assert.equal(md('<img src=x onerror=alert(1)>'), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
  assert.equal(md('[x](javascript:alert(1))'), '<p>[x](javascript:alert(1))</p>');
  assert.equal(md('[x](data:text/html,1)'), '<p>[x](data:text/html,1)</p>');
  for (const t of ['[x](https://a.example/"onclick="alert(1))', '[<b onclick=x>](https://a.example)', '# <script>', '- <i a="b">', '**<u>**', 'https://a.example/"><script>', '\uE0000\uE001 **a**', '\uE0007\uE001']) {
    const out = md(t).replace(/<\/?(p|b|i|h4|ul|ol|li|br)>|<a class="t" href="https?:\/\/[^"<>]*" target="_blank" rel="noopener">|<\/a>/g, '');
    assert.ok(!/[<>"]/.test(out), `${t} → ${md(t)}`);
  }
});

test('a long note with many signs takes no time', () => {
  const t0 = performance.now();
  for (const t of ['*'.repeat(2000), '_a'.repeat(1000), '['.repeat(2000), '**a '.repeat(500), '[a](https://a('.repeat(140), '- '.repeat(1000), 'https://'.repeat(250), ' '.repeat(2000)]) { md(t); bare(t); }
  assert.ok(performance.now() - t0 < 500);
});

test('the search and the row show the words without the signs', () => {
  assert.equal(bare('# From the **old** lamp\n\n- _one_\nSee [the shop](https://a.example)'), 'From the old lamp\none\nSee the shop');
  assert.equal(call('firstLine', '\n\n## **Loose** cable\nMore'), 'Loose cable'); assert.equal(call('firstLine', ''), '');
  assert.deepEqual([...call('search', 'old lamp')], ['cap']); assert.deepEqual([...call('search', 'shop')], ['cap']); assert.deepEqual([...call('search', 'zebra')], []);
  assert.equal(js(`didSay({ do: 'edit', set: { note: [null, '**Loose** cable'] } })`), 'Note: Loose cable');
  assert.equal(js(`didSay({ do: 'edit', set: { note: ['*Old*', '# New'] } })`), 'Note: Old → New');
});

const edits = code => js(code).map(a => [a.id, a.set.place]);
test('a place keeps its spelling', () => {
  assert.equal(call('placeLike', 'drawer 2'), 'Drawer 2'); assert.equal(call('placeLike', 'Drawer 3'), 'Drawer 3');
  assert.equal(call('placeLike', 'drawer 2', 'Drawer 2'), 'drawer 2'); // This place gets the other spelling
  assert.equal(call('spotOf', '=%E0'), '', 'bad percent encoding never throws');
});

test('a part takes the spelling of a place that exists, except when it is alone there', () => {
  assert.equal(js(`placeFor(P.led, 'blue BOX')`), 'Blue box'); assert.equal(js(`placeFor(P.led, 'drawer 2')`), 'Drawer 2');
  assert.equal(js(`placeFor(P.fan, 'blue BOX')`), 'blue BOX'); assert.equal(js(`placeFor(P.cap, '')`), ''); assert.equal(js(`placeFor(P.cap, 'Desk')`), 'Desk');
});

test('only the parts that change are in the change', () => {
  assert.deepEqual([...edits(`placeEdits('Drawer 2', 'Drawer 2', new Set(['fan', 'cap']), new Set(['btn']))`)].map(x => [...x]).sort(), [['btn', ''], ['cap', 'Drawer 2'], ['fan', 'Drawer 2']]);
  assert.deepEqual([...edits(`placeEdits('Drawer 2', 'Desk', new Set(), new Set(['btn']))`)].map(x => [...x]).sort(), [['btn', ''], ['led', 'Desk']]);
  assert.deepEqual([...edits(`placeEdits('Drawer 2', '')`)].map(x => [...x]).sort(), [['btn', ''], ['led', '']]);
  assert.deepEqual([...edits(`placeEdits('', 'Desk', new Set(['cap']))`)].map(x => [...x]), [['cap', 'Desk']]); // A new place never takes the other parts without a place
  assert.equal(js(`placeEdits('Drawer 2', 'Drawer 2').length`), 0);
  assert.deepEqual([...edits(`placeEdits('Drawer 2', 'Desk', new Set(), new Set(['fan']))`)].map(x => [...x]).sort(), [['btn', 'Desk'], ['led', 'Desk']]); // Another device moved the fan in the meantime
  assert.equal(js(`placeEdits('Drawer 2', 'Desk')[0].rev`), 3);
});
