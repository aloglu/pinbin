// node build.mjs — joins the shared records, drawings and wiring with each direction into one page.
import { readFileSync as r, writeFileSync as w } from 'node:fs';
const s = f => r(new URL('./src/' + f, import.meta.url), 'utf8');
const join = l => l.map(f => /data|big|look|w-timer|w-kadran\.js/.test(f) ? s(f).replace(/(\d) (?=(V|mA|mm|cm|m|kΩ|Ω|nF|µF|A)(?![A-Za-z0-9]))/g, '$1\u00a0') : s(f)).join('\n');
// Cabinet, Mat and Index were rejected. Their pages stay as they were built.
const PAGES = {
  plain: ['art.js', 'data.js', 'scene.js', 'util.js', 'big.js', 'look.js', 'models.js'],
  workshop: ['art.js', 'w-data.js', 'util.js', 'look.js', 'w-look.js', 'w-timer.js', 'w-route.js', 'w-kadran.js', 'w-models.js', 'w-kadran3.js', 'models.js'],
};
for (const [n, files] of Object.entries(PAGES)) {
  const js = join(files).replace('/*PROGRAM*/', () => JSON.stringify(s('knob_timer/knob_timer.ino')).replace(/<\//g, '<\\/'));
  w(new URL(`./${n}.html`, import.meta.url), s(n + '.html').replace('/*BASE*/', () => s('base.css')).replace('/*SHARED*/', () => js));
}
