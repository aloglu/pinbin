// Load files of the page without a browser. They are classic scripts that share one space of names.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const WEB = new URL('../../pinbin/web/', import.meta.url);
export const text = f => readFileSync(new URL(f, WEB), 'utf8');
export const SCRIPTS = [...text('index.html').matchAll(/<script src="\/web\/([^"]+)"/g)].map(m => m[1]);

export function load(files, workshop, more = {}) {
  const c = vm.createContext({ console, setTimeout, clearTimeout, crypto, ...more });
  vm.runInContext(`const WORKSHOP = ${JSON.stringify({ version: 1, types: [], part: [], buy: [], build: [], ...workshop })};`, c);
  for (const f of files) vm.runInContext(text(f), c, { filename: new URL(f, WEB).href });
  return js => vm.runInContext(js, c);
}
