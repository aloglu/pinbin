// What a stranger sees after the first start: no part, no project, nothing to buy. Each page says so in words, and looks right.
import assert from 'node:assert/strict';
import { auditPage } from './audit.mjs';
import { saveCoverage } from './cdp.mjs';
import { open, server, wait } from './open.mjs';

const PAGES = { '/parts': /^There are no parts yet\. Your agent can add them\.$/, '/to-buy': /^Nothing to buy\./, '/projects': /^There are no projects yet\.$/ };
const SETTINGS = ['', '/history', '/incomplete', '/storage', '/colors', '/backup'];

export const empty = size => async t => {
  const p = await open(await server(t, 'empty'), size == 'desktop' ? 'desktop' : 'mobile-portrait', true), found = [];
  t.after(async () => { await saveCoverage(p); await p.close(); });
  const look = async name => { await wait(200); found.push(...(await auditPage(p)).map(f => `${name}: ${f.check}, ${f.where}, ${f.detail}`)); };

  await t.test('each list says that it is empty', async () => {
    for (const [page, says] of Object.entries(PAGES)) {
      await p.go(page); assert.deepEqual((await p.all('#ls li')).filter(l => !says.test(l)), [], page); assert.equal((await p.all('#ls li')).length, 1, page); await look(page);
      assert.equal(await p.evaluate(`return document.querySelectorAll('#rows a, #rows [data-k]').length`), 0, `${page} shows a thing that nobody has`);
    }
  });

  await t.test('no page of the settings names a thing that nobody has', async () => {
    for (const page of SETTINGS) { await p.go('/settings' + page); await look('/settings' + page); assert.equal(await p.evaluate(`return document.querySelectorAll('a[href*="/parts/"], a[href*="/projects/"]').length`), 0, page); }
  });
  assert.deepEqual(found, []); assert.deepEqual(p.errors, []);
};
