// Runs the page's own code without a browser. The files are classic scripts that share one space of names.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const WEB = new URL('./web/', import.meta.url);
export const text = f => readFileSync(new URL(f, WEB), 'utf8');
export const SCRIPTS = [...text('index.html').matchAll(/<script src="\/web\/([^"]+)"/g)].map(m => m[1]);
export const WORDS_ONLY = SCRIPTS.filter(f => !/engine\/(family3|exact3|desk3|parts3|kadran3|models)|viewer|scene|page|details/.test(f)); // Everything except the pictures and the page

export function load(files, workshop, more = {}) {
  const c = vm.createContext({ console, setTimeout, clearTimeout, crypto, ...more });
  vm.runInContext(`const WORKSHOP = ${JSON.stringify({ version: 1, types: [], part: [], buy: [], project: [], build: [], ...workshop })};`, c);
  for (const f of files) vm.runInContext(text(f), c, { filename: new URL(f, WEB).href });
  return js => vm.runInContext(js, c);
}

// The same, for one answer. All files become one function, because names that are shared between files make the planner ten times slower.
export function once(files, workshop, answer, more = {}) {
  const given = { WORKSHOP: { version: 1, types: [], part: [], buy: [], project: [], build: [], ...workshop }, ...more };
  return vm.runInThisContext(`((${Object.keys(given).join(', ')}) => {\n${files.map(text).join('\n')}\nreturn ${answer};\n})`)(...Object.values(given));
}
