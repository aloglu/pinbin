// The page's files share one space of names, so no two of them may use the same one.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { SCRIPTS, text } from './page.mjs';

test('each name at the top of a file belongs to one file only', () => {
  assert.ok(SCRIPTS.length > 15);
  // The language itself refuses a second const or let. It accepts a second function, so look for those by hand.
  assert.doesNotThrow(() => new vm.Script(SCRIPTS.map(text).join('\n;\n')));
  const owner = {}, twice = [];
  for (const f of SCRIPTS) for (const [, n] of text(f).matchAll(/^(?:async )?function\*? (\w+)/gm)) {
    if (owner[n]) twice.push(`${n}: ${owner[n]} and ${f}`);
    owner[n] = f;
  }
  assert.ok(Object.keys(owner).length > 50);
  assert.deepEqual(twice, []);
});
