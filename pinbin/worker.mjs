// One job for the server, from standard input to standard output. It uses the same code as the page, so both always say the same.
// { do: 'check', before, after, projects: [ids], fits: [ids], stay: [ids] }: is each project right, and which layout does it get? stay: these must keep theirs.
// { do: 'tell', workshop, project }: everything that the page says about it, as text.
import { readFileSync, readdirSync } from 'node:fs';
import { once, WORDS_ONLY } from './load.mjs';

const job = JSON.parse(readFileSync(0, 'utf8')), HERE = new URL('./projects/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, HERE), 'utf8'));
const SOLDERED = Object.fromEntries(readdirSync(HERE).filter(f => f.endsWith('.board.json')).map(f => f.split('.')[0]).map(id => [id, { need: json(`${id}.board.json`), plan: json(`${id}.plan.json`) }]));
const answer = (workshop, ask) => once([...WORDS_ONLY, 'engine/plan.js', '../agent.js'], workshop, ask, {
  SOLDERED, ST: { v: {}, wire: {}, tab: {}, at: {}, sel: null }, M3: undefined, JOB: job, console: { log() {}, warn() {}, error() {} }, fetch: () => { throw new Error('no network'); }, paint() {},
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
});
const out = job.do == 'tell' ? answer(job.workshop, 'tell(JOB.project)') : answer({ ...job.after, project: [] }, 'checkAll(JOB.before, JOB.after, JOB.projects, JOB.fits, JOB.stay)');
process.stdout.write(JSON.stringify(out));
