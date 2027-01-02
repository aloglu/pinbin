// One job for the server, from standard input to standard output. It uses the same code as the page, so both always say the same.
// { do: 'check', before, after, projects: [ids], fits: [ids], stay: [ids] }: is each project right, and which layout does it get? stay: these must keep theirs.
// { do: 'shapes', all: [[id, shape, pins]] }: what is wrong with each 3D model that comes with a part.
// { do: 'sizes', all: [[record, drawer]] }: the parts that are too large for their drawer, each with its two sides in mm, or null.
// { do: 'picture', shape, fit }: two pictures of a 3D model from all sides, and what looks wrong. fit: where the legs of the part are, if its record says it. null: this computer cannot draw them.
// { do: 'pins', all: [[shape, fit]] }: for each loose part, where its record and its 3D model have a pin at different places.
// { do: 'tell', workshop, project }: everything that the page says about it, as text.
import { readFileSync } from 'node:fs';
import { partOf, take } from '../static/js/records.js';
import { sizeOf, tooLarge } from '../static/js/engine/size.js';
import { checkAll, tell } from './agent.js';
import { feasibility } from './feasibility.js';
import { picture } from './picture.js';
import { wrongShape } from './shape.js';
import { apart, plugged, standing } from './stand.js';

const EMPTY = { version: 1, part: [], buy: [], project: [], build: [] };
const job = JSON.parse(readFileSync(0, 'utf8'));
console.log = console.warn = console.error = () => {}; // Only the answer goes to standard output
if (job.do == 'tell' || job.do == 'feasibility') take({ ...EMPTY, ...job.workshop });
process.stdout.write(JSON.stringify(job.do == 'feasibility' ? feasibility(job.goal, job.ids, job.method) : job.do == 'picture' ? await picture(job.shape).then(r => r && { ...r, hints: [...r.hints, ...standing(job.shape, job.fit), ...plugged(job.shape, job.fit), ...apart(job.shape, job.fit)] }) : job.do == 'pins' ? job.all.map(([shape, fit]) => apart(shape, fit)) : job.do == 'shapes' ? job.all.flatMap(a => wrongShape(...a)) : job.do == 'sizes' ? job.all.map(([r, drawer]) => { const { look } = partOf(r); return tooLarge(look, drawer) ? sizeOf(look) : null; }) : job.do == 'tell' ? tell(job.project) : checkAll(job.before, job.after, job.projects, job.fits, job.stay)));
