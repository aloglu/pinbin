// Runs the modules of the page without a browser. Needs: node --experimental-vm-modules
import { parser } from '@lezer/cpp';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url), SERVER = ['node/agent.js', 'node/shape.js'], PAGE = ['static/js/resistor.js', 'static/js/breadboard.js', 'static/js/project-details.js', 'static/js/actions.js'];
// Stryker switches one mistake on at a time and names it here. The modules run in a world of their own, so they need to hear it too. Without this, no mistake is ever on, and all of them survive.
const mistake = process.env.__STRYKER_ACTIVE_MUTANT__ ? { process: { env: { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ } } } : {};
const nothing = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }; // A page with nothing on it
const source = new Map();

export const text = file => readFileSync(new URL('pinbin/' + file, ROOT), 'utf8');
export const python = (code, input = '') => execFileSync(process.env.PYTHON || 'python3', ['-c', code], { cwd: ROOT, input, maxBuffer: 1e8 }).toString();

// The records of the sample workshop, with the two example projects. drafts: also a draft
export const sample = (drafts = false) => JSON.parse(python(`import json, tempfile
from pinbin.store import Store
from tests.sample import fill
with tempfile.TemporaryDirectory() as d:
    fill(d, True, ${drafts ? 'True' : 'False'})
    s = Store(d + "/pinbin.db"); a = s.all(); s.close()
print(json.dumps(a))`));

// Each call gives a new copy of the modules, like another device that opens the page.
// instead: other text for a file, such as { 'node/planner.js': '…' }.
// The answer is a function that runs a piece of code. The code can use everything that the modules export.
export async function load(workshop = {}, globals = {}, instead = {}) {
  const context = vm.createContext({ console, setTimeout, clearTimeout, structuredClone, crypto, AbortSignal, URL, document: nothing, ...mistake, ...globals }), modules = new Map();
  const get = url => {
    if (!source.has(url)) source.set(url, readFileSync(new URL(url), 'utf8'));
    if (!modules.has(url)) modules.set(url, new vm.SourceTextModule(instead[url.slice(new URL('pinbin/', ROOT).href.length)] ?? source.get(url), { context, identifier: url }));
    return modules.get(url);
  };
  let files;
  for (const file of [...SERVER, ...PAGE]) {
    const m = get(new URL('pinbin/' + file, ROOT).href);
    if (m.status == 'unlinked') await m.link((name, from) => name == '@lezer/cpp'
      ? new vm.SyntheticModule(['parser'], function () { this.setExport('parser', parser); }, { context })
      : get(new URL(name, from.identifier).href));
    await m.evaluate();
    if (file == SERVER.at(-1)) files = [...modules.keys()]; // What the server needs
  }
  for (const m of modules.values()) for (const name of Object.keys(m.namespace)) Object.defineProperty(context, name, { get: () => m.namespace[name], configurable: true });
  const run = code => vm.runInContext(code, context);
  run('take')({ version: 1, part: [], buy: [], project: [], build: [], ...workshop });
  run.files = files;
  return run;
}
