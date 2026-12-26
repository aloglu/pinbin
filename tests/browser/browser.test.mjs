// Every page and every way through Pinbin, on a desktop and on a phone. To run some of them: --test-name-pattern='drafts, phone'. PART=3/10 runs the third of ten parts
import { suite, test } from 'node:test';
import { inPart } from './part.mjs';
import * as pages from './pages.mjs';
import * as ways from './ways.mjs';
import { hands } from './hands.mjs';
import { organizers } from './organizers.mjs';
import { history } from './history.mjs';
import { newModel } from './own-model.mjs';
import { sharing } from './share.mjs';
import { signingIn } from './keys.mjs';
import { empty } from './empty.mjs';
import { boards } from './boards.mjs';
import { wiring } from './wiring.mjs';

const parent = process.ppid;
setInterval(() => process.ppid == parent || process.exit(1), 1000).unref(); // When somebody kills the test run, this process stops too, and the guards in cdp.mjs clean up

const BOTH = ['desktop', 'phone'], ALL = [...BOTH, 'sideways'];
const TESTS = [
  ['parts and the list', pages.use, BOTH],
  ['project steps', pages.projectSteps, BOTH],
  ['project pages', pages.projectPages, BOTH],
  ['the names in each step', pages.stepNames, BOTH],
  ['what the agent adds', pages.fromAgent, BOTH],
  ['drafts', pages.drafts, BOTH],
  ['the model stays light', pages.light, BOTH],
  ['every kind of model', pages.models, BOTH],
  ['a new model from the agent', newModel, BOTH],
  ['find a resistor and the holes of a breadboard', pages.tools, BOTH],
  ['Settings and the usual ways', pages.benchPages, BOTH],
  ['organizers with drawers', organizers, BOTH],
  ['the history of everything', history, BOTH],
  ['the picture follows the hand', hands, BOTH],
  ['a link for somebody else', sharing, ALL],
  ['more kinds of boards', boards, BOTH],
  ['where a wire goes', wiring, BOTH],
  ['a new Pinbin is empty', empty, BOTH],
  ['the sign-in with a passkey', signingIn, BOTH],
  ['ways through Pinbin', ways.ways, ALL],
  ['rows that open', ways.rowsOpen, ALL],
  ['addresses, and loading the page', ways.arriving, BOTH],
];

const RUNS = Object.fromEntries([
  ...TESTS.flatMap(([name, run, sizes]) => sizes.map(size => [`${name}, ${size}`, run(size)])),
  ...ALL.flatMap(size => [7, 2026].map(seed => [`any way ${seed}, ${size}`, ways.wander(size, seed)])),
  ...ALL.flatMap(size => ['parts', 'projects'].flatMap(what => ['light', 'dark'].map(theme => [`audit of ${what}, ${theme}, ${size}`, pages.audit(size, what, theme)]))),
]);

suite('Pinbin in a browser', { concurrency: Number(process.env.BROWSERS) || 3 }, () => {
  for (const name of inPart(Object.keys(RUNS), process.env.PART)) test(name, RUNS[name]);
});
