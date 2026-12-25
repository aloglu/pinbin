// Every page and every way through Pinbin, on a desktop and on a phone. To run some of them: --test-name-pattern='drafts, phone'
import { suite, test } from 'node:test';
import * as pages from './pages.mjs';
import * as ways from './ways.mjs';
import { hands } from './hands.mjs';
import { organizers } from './organizers.mjs';
import { history } from './history.mjs';
import { sharing } from './share.mjs';
import { signingIn } from './keys.mjs';

const parent = process.ppid;
setInterval(() => process.ppid == parent || process.exit(1), 1000).unref(); // When somebody kills the test run, this process stops too, and the guards in cdp.mjs clean up

const BOTH = ['desktop', 'phone'], ALL = [...BOTH, 'sideways'];
const TESTS = [
  ['parts and the list', pages.use, BOTH],
  ['project steps', pages.projectSteps, BOTH],
  ['project pages', pages.projectPages, BOTH],
  ['what the agent adds', pages.fromAgent, BOTH],
  ['drafts', pages.drafts, BOTH],
  ['the model stays light', pages.light, BOTH],
  ['parts that come in families', pages.family, BOTH],
  ['parts that are copied from photos', pages.exact, BOTH],
  ['find a resistor and the holes of a breadboard', pages.tools, BOTH],
  ['Settings and the usual ways', pages.benchPages, BOTH],
  ['organizers with drawers', organizers, BOTH],
  ['the history of everything', history, BOTH],
  ['the picture follows the hand', hands, BOTH],
  ['a link for somebody else', sharing, ALL],
  ['the sign-in with a passkey', signingIn, BOTH],
  ['ways through Pinbin', ways.ways, ALL],
  ['rows that open', ways.rowsOpen, ALL],
  ['addresses, and loading the page', ways.arriving, BOTH],
];

suite('Pinbin in a browser', { concurrency: Number(process.env.BROWSERS) || 3 }, () => {
  for (const [name, run, sizes] of TESTS) for (const size of sizes) test(`${name}, ${size}`, run(size));
  for (const size of ALL) {
    for (const seed of [7, 2026]) test(`any way ${seed}, ${size}`, ways.wander(size, seed));
    for (const what of ['parts', 'projects']) for (const theme of ['light', 'dark']) test(`audit of ${what}, ${theme}, ${size}`, pages.audit(size, what, theme));
  }
});
