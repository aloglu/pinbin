// Which files make up the workshop page, in order. The page, the tests and the planner all read them through here.
import { readFileSync as r, existsSync } from 'node:fs';
// The drawings, the models and the planners belong to the real Pinbin. Only the texts and the pages of the demos are here.
const HOME = new URL('../../../../pinbin/', import.meta.url), at = f => [new URL('./src/' + f, import.meta.url), new URL('web/engine/' + f, HOME), new URL(f, HOME)].find(u => existsSync(u));
export const read = f => r(at(f), 'utf8');
export const PAGE = ['art.js', 'core.js', 'sources.js', 'shapes.js', 'w-data.js', 'util.js', 'look.js', 'lookup.js', 'boards.js', 'route.js', 'solder.js', 'fit.js', 'make.js', 'flat.js', 'projects', 'boards', 'kadran.js', 'family.js', 'exact.js', 'pico2.js', 'desk.js', 'family3.js', 'exact3.js', 'desk3.js', 'parts3.js', 'kadran3.js', 'models.js'];
// A project is data only: pinbin/projects/<id>.json, its layout, and its program. A layout made on the desk wins over a planned one.
export const PROJECTS = ['timer', 'night'].filter(id => at(`projects/${id}.json`));
export const project = id => { const data = JSON.parse(read(`projects/${id}.json`)), file = ['desk', 'plan'].map(k => `projects/${id}.${k}.json`).find(f => at(f)); return { data, plan: file ? JSON.parse(read(file)) : null, code: read(`projects/${data.program}/${data.program}.ino`) }; };
// A board that you solder: what it needs, and the plan that solder.mjs made for it
export const BOARDS = ['kadran'];
const units = t => t.replace(/(\d) (?=(V|mA|mm|cm|m|kΩ|MΩ|Ω|nF|µF|A)(?![A-Za-z0-9]))/g, '$1\u00a0');
const js = v => JSON.stringify(v).replace(/<\//g, '<\\/');
export const code = (files = PAGE, nice = 0) => files.map(f => f == 'boards' ? 'const SOLDERED = {};\n' + BOARDS.map(id => `SOLDERED.${id} = { need: ${js(JSON.parse(read(`projects/${id}.board.json`)))}, plan: ${js(JSON.parse(read(`projects/${id}.plan.json`)))} };`).join('\n') : f == 'projects' ? PROJECTS.map(project).filter(p => p.plan).map(p => `PLAN.${p.data.id} = make(${nice ? units(js(p.data)) : js(p.data)}, ${js(p.plan)}, ${js(p.code)});`).join('\n') : nice && /core|sources|shapes|data|big|look|boards|fit|kadran\.js/.test(f) ? units(read(f)) : read(f)).join('\n');
