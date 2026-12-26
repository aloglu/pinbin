// One picture with a model from all sides, both flat drawings, and the photos of the real part. Look at it before you call a model done.
//   node tests/browser/model-sheet.mjs /path/model.json /path/sheet.png [front.jpg back.jpg …]     DARK=1 for the dark theme
// model.json holds the data of newshape.
// Read "How a model is made" in docs/DESIGN.md. The photos of the owner stay out of the repository.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, server } from './open.mjs';

const [model, out, ...photos] = process.argv.slice(2), after = [], W = 640, H = 520;
if (!model || !out) { console.error('Usage: node tests/browser/model-sheet.mjs MODEL.json OUT.png [PHOTO…]'); process.exit(2); }
const VIEWS = { 'from above': [0, .02], 'from below': [0, 3.12], 'USB or top edge': [Math.PI, 1.25], 'bottom edge': [0, 1.25], 'left corner': [-.7, .95], 'right corner': [.7, .95], 'low, from the left': [-1.57, 1.4], 'below, corner': [.7, 2.2] };
try {
  const p = await open(await server({ after: f => after.push(f) }), 'desktop', 'painted'), pics = photos.map(f => [path.basename(f), `data:image/${/png$/i.test(f) ? 'png' : 'jpeg'};base64,${readFileSync(f, 'base64')}`]);
  after.push(() => p.close());
  if (process.env.DARK) await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await p.go('part-uno'); await p.is('M3?.cur?.ready', 'the models');
  const look = await p.evaluate(`const d = ${JSON.stringify(JSON.parse(readFileSync(model, 'utf8')))}; return learn('sheet', d, d.pins?.map(q => ({ name: q.name })))`); if (!look) throw new Error('Pinbin cannot draw this model.');
  const shot = async name => { const clip = await p.evaluate(`const r = document.querySelector('#view').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }`); pics.push([name, 'data:image/png;base64,' + (await p.send('Page.captureScreenshot', { format: 'png', clip })).data]); };
  const settled = `M3.cur?.ready && !view.classList.contains('soon')`, part = `{ id: 'sheet', name: 'sheet', look: '${look}', ...SHAPES['${look}'] }`;
  await p.evaluate(`document.querySelector('#toast')?.remove(); setMode('3d'); showPart(${part}, true)`); await p.is(settled, 'the model'); await new Promise(r => setTimeout(r, 1200)); // It turns a little when it opens
  for (const [name, [a, q]] of Object.entries(VIEWS)) { await p.evaluate(`M3.reset?.(false); M3.eye.a = ${a}; M3.eye.p = ${q}; M3.cur.moved = 2; M3.zoom(1, 1, 1); await new Promise(r => setTimeout(r, 250))`); await shot(name); }
  for (const side of ['top', 'bottom']) { await p.evaluate(`if (!isFlat()) setMode('flat'); setSide('${side}'); await new Promise(r => setTimeout(r, 400))`); await shot(`flat, ${side}`); }
  const cols = 4, rows = Math.ceil(pics.length / cols), size = { width: cols * W, height: rows * H };
  await p.send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false });
  const { frameTree } = await p.send('Page.getFrameTree');
  await p.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},${W}px);font:18px sans-serif;background:#fff;color:#000}figure{margin:0;height:${H}px;overflow:hidden}img{width:100%;height:${H - 28}px;object-fit:contain}</style>${pics.map(([n, src]) => `<figure><figcaption>${n.replace(/[<&]/g, '')}</figcaption><img src="${src}"></figure>`).join('')}` });
  await p.evaluate(`await Promise.all([...document.images].map(i => i.decode()))`);
  writeFileSync(out, Buffer.from((await p.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, ...size, scale: 1 }, captureBeyondViewport: true })).data, 'base64'));
  console.log(`${out}: ${pics.length} pictures`);
} finally { for (const f of after.reverse()) await f(); }
