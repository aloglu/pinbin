// One job for the server, from standard input to standard output. It uses the same code as the page, so both always say the same.
// { do: 'check', before, after, projects: [ids], fits: [ids], stay: [ids] }: is each project right, and which layout does it get? stay: these must keep theirs.
// { do: 'tell', workshop, project }: everything that the page says about it, as text.
import { readFileSync } from 'node:fs';
import { take } from '../static/js/records.js';
import { checkAll, tell } from './agent.js';

const EMPTY = { version: 1, part: [], buy: [], project: [], build: [] };
const job = JSON.parse(readFileSync(0, 'utf8'));
console.log = console.warn = console.error = () => {}; // Only the answer goes to standard output
take({ ...EMPTY, ...job.do == 'tell' ? job.workshop : { ...job.after, project: [] } });
process.stdout.write(JSON.stringify(job.do == 'tell' ? tell(job.project) : checkAll(job.before, job.after, job.projects, job.fits, job.stay)));
