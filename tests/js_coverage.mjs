// Line coverage report for Pinbin's browser JavaScript, from V8 coverage files: the old app (app/static/js) and the new page (pinbin/web).
// The drawing engine (pinbin/web/engine) is not counted. Its own tests run in docs/design/demos/directions.
// Inputs: files written by NODE_V8_COVERAGE=<dir> (Node tests) and PINBIN_COVERAGE_DIR=<dir> (browser test).
//
// Usage:
//   node tests/js_coverage.mjs <coverage-dir> [<coverage-dir> ...] [--min=<percent>] [--show-uncovered]
//
// A line counts as "run" when at least one non-blank character on it ran. Lines with only blanks,
// brackets or comments are not counted. With --min, the script exits with code 1 if the total is lower.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'app', 'static', 'js');
const WEB = path.join(ROOT, 'pinbin', 'web');

const args = process.argv.slice(2);
const dirs = args.filter((a) => !a.startsWith('--'));
const minArg = args.find((a) => a.startsWith('--min='));
const MIN = minArg ? Number(minArg.split('=')[1]) : null;
const SHOW = args.includes('--show-uncovered');

/** Map a script URL to one of our files, or '' when it is not one of ours. */
function fileOf(url) {
  let p = url;
  const web = url.match(/^http:\/\/[^/]+\/web\/(?:v-\w+\/)?([\w-]+\.js)$/);
  if (web) return path.join(WEB, web[1]);
  if (p.startsWith('file://')) p = fileURLToPath(p);
  else {
    const m = p.match(/\/static\/(?:v\/[^/]+\/)?(js\/.+?)(?:\?.*)?$/);
    if (!m) return '';
    p = path.join(ROOT, 'app', 'static', m[1]);
  }
  return (p.startsWith(JS_DIR + path.sep) || path.dirname(p) === WEB) && p.endsWith('.js') ? p : '';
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

const allFiles = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) allFiles.push(p);
  }
})(JS_DIR);
for (const f of fs.readdirSync(WEB)) if (f.endsWith('.js')) allFiles.push(path.join(WEB, f));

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
if (MIN !== null && total < MIN) {
  console.error(`JavaScript coverage ${total.toFixed(1)}% is below the minimum ${MIN}%.`);
  process.exit(1);
}
