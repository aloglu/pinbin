// node plan.mjs <project> [seed] [runs] [steps] [move|fixed] [file.json]   searches a breadboard layout for one project and prints it.
// The saved plans came from: node plan.mjs timer 34 4 80000 move src/plan-timer.json, and: node plan.mjs night 1 3 40000 move file.json (built since, so it is now pinbin/projects/night.desk.json)
import { writeFileSync } from 'node:fs'; import { code, project, PAGE } from './load.mjs';
globalThis.ST = { v: {}, side: 0 }; const [id = 'timer', seed, runs, steps, how, file] = process.argv.slice(2), { data, plan, code: program } = project(id);
const { planner, needOf } = new Function('document', 'window', code([...PAGE.slice(0, PAGE.indexOf('flat.js')), 'w-plan.js']) + ';return {planner,needOf}')({ addEventListener() {} }, {});
const p = planner(needOf(data, program, plan?.place)), say = (n, J) => console.log(n, 'score', J.score.toFixed(0), 'bad', JSON.stringify(J.bad), 'crossings', J.crossings, 'late', JSON.stringify(J.late), 'hand', JSON.stringify(J.hand), 'view', JSON.stringify(J.view), 'tall', J.tall, 'len', J.len.toFixed(0), 'slant', J.slant, 'tight', J.tight.toFixed(2));
if (plan) say('now', p.judge(plan));
const t = Date.now(), b = p.search({ seed: +seed || 1, runs: +runs || 3, steps: +steps || 20000, moves: how != 'fixed', log: (...a) => console.log(a.join(' ')) }); console.log((Date.now() - t) / 1000, 's');
say('best', b.judge); console.log(JSON.stringify(b.judge.cross)); console.log(JSON.stringify(b.desk), JSON.stringify(b.place)); for (const s of b.judge.order) { const w = b.wires.find(w => w.slot == s); console.log(w.slot.padEnd(10), w.net.padEnd(7), w.k.padEnd(5), w.a, '→', w.b); }
if (file) writeFileSync(file, JSON.stringify({ place: b.place, desk: b.desk, wires: b.wires, pin: b.pin, order: b.judge.order, score: b.judge.score, crossings: b.judge.crossings }));
