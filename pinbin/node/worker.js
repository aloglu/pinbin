// One job for the server, from standard input to standard output. It uses the same code as the page, so both always say the same.
// { do: 'check', before, after, projects: [ids], fits: [ids], stay: [ids] }: is each project right, and which layout does it get? stay: these must keep theirs.
// { do: 'shapes', all: [[id, shape, pins]] }: what is wrong with each 3D model that comes with a part.
// { do: 'sizes', all: [[look, drawer]] }: look can also be the two sides of a part that brings its own model. The answer is the parts that are too large for their drawer, each with its two sides in mm.
// { do: 'tell', workshop, project }: everything that the page says about it, as text.
import { readFileSync } from 'node:fs';
import { take } from '../static/js/records.js';
import { sizeOf, tooLarge } from '../static/js/engine/size.js';
import { checkAll, tell } from './agent.js';
import { wrongShape } from './shape.js';

const EMPTY = { version: 1, part: [], buy: [], project: [], build: [] };
const job = JSON.parse(readFileSync(0, 'utf8'));
console.log = console.warn = console.error = () => {}; // Only the answer goes to standard output
if (job.do == 'tell') take({ ...EMPTY, ...job.workshop });
process.stdout.write(JSON.stringify(job.do == 'shapes' ? job.all.flatMap(a => wrongShape(...a)) : job.do == 'sizes' ? job.all.map(([look, drawer]) => tooLarge(look, drawer) ? sizeOf(look) : null) : job.do == 'tell' ? tell(job.project) : checkAll(job.before, job.after, job.projects, job.fits, job.stay)));
