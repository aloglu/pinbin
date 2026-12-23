// Which files make up the workshop page, in order. The page, the tests and the planner all read them through here.
import { readFileSync as r, existsSync } from 'node:fs';
export const read = f => r(new URL('./src/' + f, import.meta.url), 'utf8');
export const PAGE = ['art.js', 'w-data.js', 'util.js', 'look.js', 'w-look.js', 'w-boards.js', 'w-route.js', 'w-solder.js', 'w-fit.js', 'w-make.js', 'w-flat.js', 'projects', 'boards', 'w-kadran.js', 'w-models.js', 'w-kadran3.js', 'models.js'];
// A project is data only: src/projects/<id>.json, its layout, and its program. A layout made on the desk wins over a planned one.
export const PROJECTS = ['timer', 'night'].filter(id => existsSync(new URL(`./src/projects/${id}.json`, import.meta.url)));
export const project = id => { const data = JSON.parse(read(`projects/${id}.json`)), file = ['desk', 'plan'].map(k => `projects/${id}.${k}.json`).find(f => existsSync(new URL('./src/' + f, import.meta.url))); return { data, plan: file ? JSON.parse(read(file)) : null, code: read(`${data.program}/${data.program}.ino`) }; };
// A board that you solder: what it needs, and the plan that solder.mjs made for it
export const BOARDS = ['kadran'];
const units = t => t.replace(/(\d) (?=(V|mA|mm|cm|m|kΩ|MΩ|Ω|nF|µF|A)(?![A-Za-z0-9]))/g, '$1\u00a0');
const js = v => JSON.stringify(v).replace(/<\//g, '<\\/');
export const code = (files = PAGE, nice = 0) => files.map(f => f == 'boards' ? 'const SOLDERED = {};\n' + BOARDS.map(id => `SOLDERED.${id} = { need: ${js(JSON.parse(read(`projects/${id}.board.json`)))}, plan: ${js(JSON.parse(read(`projects/${id}.plan.json`)))} };`).join('\n') : f == 'projects' ? PROJECTS.map(project).filter(p => p.plan).map(p => `PLAN.${p.data.id} = make(${nice ? units(js(p.data)) : js(p.data)}, ${js(p.plan)}, ${js(p.code)});`).join('\n') : nice && /data|big|look|boards|fit|w-kadran\.js/.test(f) ? units(read(f)) : read(f)).join('\n');
