// node solder.mjs <project> [seed] [steps] [milliseconds] [file.json]   plans the wires on the back of a board that you solder, for every variant.
import { writeFileSync } from 'node:fs'; import { read } from './load.mjs';
const [id = 'kadran', seed = 1, steps = 60000, ms = 10000, file] = process.argv.slice(2), need = JSON.parse(read(`projects/${id}.board.json`)), solderer = new Function(read('w-solder.js') + ';return solderer')(), S = solderer(need), t = Date.now();
const { s, guess } = S.search({ seed: +seed, steps: +steps }), out = {}; let sum = 0; const t1 = Date.now();
const [first, ...others] = Object.keys(need.variants), say = (v, r) => { out[v] = r.wires; sum += r.J.score; console.log(seed, v, 'score', r.J.score.toFixed(0), 'bad', JSON.stringify(r.J.bad), 'crossings', r.J.crossings, 'len', r.J.len.toFixed(0), 'bends', r.J.bends, r.tries ? 'tries ' + r.tries : ''); };
const r = S.refine(s, first, { seed: +seed, ms: +ms }); if (!r) { console.log(seed, 'no way'); process.exit(1); } say(first, r); for (const v of others) say(v, S.variant(r.s, r.wires, v));
const place = Object.fromEntries(Object.entries(s.place).map(([k, p]) => [k, p.pads])); console.log(seed, 'guess', guess.toFixed(0), 'total', sum.toFixed(0), (t1 - t) / 1000, (Date.now() - t1) / 1000, 's', JSON.stringify(place), JSON.stringify(s.pin));
if (file) writeFileSync(file, JSON.stringify({ score: +sum.toFixed(1), at: Object.assign({}, ...Object.values(place)), pin: s.pin, wires: out }));
