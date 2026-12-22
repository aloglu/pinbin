// node plan.mjs [seed] [runs] [steps] [move|fixed] [file.json]   searches a breadboard layout for Knob timer and prints it next to the plan on the desk.
// The saved plan came from: node plan.mjs 34 4 80000 move src/plan-timer.json (about 3 minutes)
import { readFileSync as r } from 'node:fs'; import vm from 'node:vm';
const f = ['art.js', 'w-data.js', 'util.js', 'look.js', 'w-look.js', 'w-timer.js', 'w-route.js', 'w-need.js', 'w-plan.js'].map(x => r(new URL('./src/' + x, import.meta.url), 'utf8')).join('\n');
globalThis.ST = { v: {}, side: 0 }; const { TIMER, planner } = new Function('document','window',f.replace('/*PROGRAM*/', '""') + ';return {TIMER,planner}')({ addEventListener() {} }, {});
const p = planner(TIMER.need()), net = { g1: 'GND', g2: 'GND', g3: 'GND', g4: 'GND', g5: 'GND', g6: 'GND', s1: 'SDA', s2: 'SCL', s3: 'KNOB_1', s4: 'KNOB_2', s7: 'BUTTON', s5: 'LIGHT', s6: 'BUZZER', p1: '5V', p4: '5V', p3: '5V' };
const old = { place: TIMER.need().start, wires: TIMER.wires().map(w => ({ slot: w.id, net: net[w.id], a: w.a, b: w.b, k: w.k, st: /g6|s6|p4/.test(w.id) ? 1 : 0 })) };
const say = (n, J) => console.log(n, 'score', J.score.toFixed(0), 'bad', JSON.stringify(J.bad), 'crossings', J.crossings, 'late', JSON.stringify(J.late), 'hand', JSON.stringify(J.hand), 'view', JSON.stringify(J.view), 'tall', J.tall, 'len', J.len.toFixed(0), 'slant', J.slant, 'tight', J.tight.toFixed(2));
say('now', p.judge(old));
const t = Date.now(), b = p.search({ seed: +process.argv[2] || 1, runs: +process.argv[3] || 3, steps: +process.argv[4] || 20000, moves: process.argv[5] != 'fixed', log: (...a) => console.log(a.join(' ')) }); console.log((Date.now() - t) / 1000, 's');
say('best', b.judge); console.log(JSON.stringify(b.judge.cross)); console.log(JSON.stringify(b.desk), JSON.stringify(b.place)); for (const s of b.judge.order) { const w = b.wires.find(w => w.slot == s); console.log(w.slot.padEnd(10), w.net.padEnd(7), w.k.padEnd(5), w.a, '→', w.b); }
if (process.argv[6]) (await import('node:fs')).writeFileSync(process.argv[6], JSON.stringify({ place: b.place, desk: b.desk, wires: b.wires, pin: b.pin, order: b.judge.order, score: b.judge.score, crossings: b.judge.crossings }));
