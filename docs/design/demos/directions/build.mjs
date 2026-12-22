// node build.mjs — joins the shared records, drawings and wiring with each direction into one page.
import { readFileSync as r, writeFileSync as w } from 'node:fs';
const s = f => r(new URL('./src/' + f, import.meta.url), 'utf8');
const join = l => l.map(f => f == 'data.js' || f == 'big.js' || f == 'look.js' ? s(f).replace(/(\d) (?=(V|mA|mm|cm|m|kΩ|Ω|nF|µF|A)(?![A-Za-z]))/g, '$1\u00a0') : s(f)).join('\n');
// Cabinet, Mat and Index were rejected. Their pages stay as they were built.
for (const n of ['plain']) {
  const js = join(['art.js', 'data.js', 'scene.js', ...(n == 'plain' ? ['big.js', 'look.js', 'models.js'] : ['ui.js'])]);
  let h; try { h = s(n + '.html'); } catch { continue; }
  w(new URL(`./${n}.html`, import.meta.url), h.replace('/*BASE*/', () => s('base.css')).replace('/*SHARED*/', () => js));
}
