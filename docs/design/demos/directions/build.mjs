// node build.mjs — joins the shared records, drawings and projects with each direction into one page.
import { writeFileSync as w } from 'node:fs'; import { read, code, PAGE } from './load.mjs';
// Cabinet, Mat and Index were rejected. Their pages stay as they were built.
const PAGES = { plain: ['art.js', 'data.js', 'scene.js', 'util.js', 'big.js', 'look.js', 'models.js'], workshop: PAGE };
for (const [n, files] of Object.entries(PAGES)) w(new URL(`./${n}.html`, import.meta.url), read(n + '.html').replace('/*BASE*/', () => read('base.css')).replace('/*SHARED*/', () => code(files, 1)));
