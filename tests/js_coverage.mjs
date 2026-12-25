// How much of the JavaScript in pinbin/ the tests run, from the coverage files of V8.
// Usage: node tests/js_coverage.mjs DIR… [--show-uncovered] [--save FILE]     DIR: from NODE_V8_COVERAGE (Node) and PINBIN_COVERAGE_DIR (browser)
// --save writes all of it into one small file, and prints nothing. The folder of such files is a DIR too, so several computers can each do a part.
// A line counts when one character of it ran. Empty lines, brackets and comments do not count.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = [path.join(ROOT, 'pinbin', 'static', 'js'), path.join(ROOT, 'pinbin', 'node')];

const args = process.argv.slice(2);
const SHOW = args.includes('--show-uncovered');
const SAVE = args.includes('--save') ? args.splice(args.indexOf('--save'), 2)[1] : '';
const dirs = args.filter((a) => !a.startsWith('--'));

/** Map the address of a script to one of our files, or '' when it is not one of ours. */
function fileOf(url) {
  const web = url.match(/^http:\/\/[^/]+\/static\/(?:v-\w+\/)?(js\/.+\.js)$/);
  const p = web ? path.join(ROOT, 'pinbin', 'static', web[1]) : url.startsWith('file://') ? fileURLToPath(url) : '';
  return p.endsWith('.js') && DIRS.some((d) => p.startsWith(d + path.sep)) ? p : '';
}

// file -> Map("start:end" -> highest count seen). Each snapshot can reset counts, so the ranges of all
// snapshots are merged first (highest count per range), and the innermost range decides each character.
const rangesByFile = new Map();

function addScript(file, functions) {
  const m = rangesByFile.get(file) || new Map();
  for (const f of functions) {
    for (const r of f.ranges) {
      const k = `${r.startOffset}:${r.endOffset}`;
      m.set(k, Math.max(m.get(k) ?? 0, r.count));
    }
  }
  rangesByFile.set(file, m);
}

for (const dir of dirs) {
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const data = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
    for (const script of data.result || []) {
      const file = fileOf(script.url);
      if (file && fs.existsSync(file)) addScript(file, script.functions || []);
    }
  }
}

if (SAVE) {
  const result = [...rangesByFile].map(([file, m]) => ({ url: pathToFileURL(file).href, functions: [{ ranges: [...m].map(([k, count]) => ({ startOffset: Number(k.split(':')[0]), endOffset: Number(k.split(':')[1]), count })) }] }));
  fs.writeFileSync(SAVE, JSON.stringify({ result }));
  process.exit();
}

// file -> Uint8Array (1 = ran at least once, per character)
const ran = new Map();
for (const [file, m] of rangesByFile) {
  const len = fs.readFileSync(file, 'utf8').length;
  const counts = new Int32Array(len).fill(0);
  const ranges = [...m].map(([k, count]) => {
    const [a, b] = k.split(':').map(Number);
    return { a, b, count };
  });
  // Outer ranges first (start ascending, longer first), so inner ranges override them.
  ranges.sort((x, y) => x.a - y.a || y.b - x.b);
  for (const r of ranges) for (let i = r.a; i < Math.min(r.b, len); i++) counts[i] = r.count;
  ran.set(file, counts.map((c) => (c > 0 ? 1 : 0)));
}

function countable(line) {
  const t = line.trim();
  return t && !/^(\/\/|\/\*|\*|[{}()[\];,]+$)/.test(t);
}

const allFiles = DIRS.flatMap((d) => fs.readdirSync(d, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(d, f)));

let totalLines = 0;
let totalRan = 0;
const rows = [];
for (const file of allFiles.sort()) {
  const src = fs.readFileSync(file, 'utf8');
  const mark = ran.get(file);
  let off = 0;
  let lines = 0;
  let hit = 0;
  const missed = [];
  src.split('\n').forEach((line, idx) => {
    if (countable(line)) {
      lines++;
      let any = false;
      if (mark) {
        for (let i = 0; i < line.length; i++) {
          if (line[i] !== ' ' && mark[off + i]) {
            any = true;
            break;
          }
        }
      }
      if (any) hit++;
      else missed.push(idx + 1);
    }
    off += line.length + 1;
  });
  totalLines += lines;
  totalRan += hit;
  rows.push({ file: path.relative(ROOT, file), lines, hit, missed });
}

for (const r of rows) {
  const pct = r.lines ? ((100 * r.hit) / r.lines).toFixed(0) : '100';
  console.log(`${pct.padStart(4)}%  ${String(r.hit).padStart(5)}/${String(r.lines).padEnd(5)} ${r.file}`);
  if (SHOW && r.missed.length) console.log(`        not run: ${r.missed.join(', ')}`);
}
const total = totalLines ? (100 * totalRan) / totalLines : 100;
console.log(`TOTAL ${total.toFixed(1)}%  (${totalRan}/${totalLines} lines)`);
