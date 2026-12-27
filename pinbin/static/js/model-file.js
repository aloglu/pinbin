// Save the 3D model of a part as a file, or choose one. What stands in the file: see engine/model-file.js.
import { P } from './engine/core.js';
import { fromFile, modelFile } from './engine/model-file.js';
import { change } from './changes.js';
import { homeScreen } from './backup.js';
import { ST } from './state.js';
import { toast } from './dom.js';
import { paint } from './page.js';

const MOST = 400000; // A model from an agent has at most 90000 letters

export async function saveModel(id) {
  const p = P[id], file = new File([JSON.stringify(modelFile(p))], `${p.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'model'}.json`, { type: 'application/json' });
  if (homeScreen()) return navigator.canShare?.({ files: [file] }) ? navigator.share({ files: [file] }).catch(() => {}) : toast('This phone cannot save the file here. Open Pinbin in Safari and save it there.');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

let field = null; // It stays here while the person chooses. Otherwise the browser can throw it away
export function chooseModel(id) {
  field = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  field.onchange = async () => {
    const file = field.files[0], { shape, wrong } = !file ? {} : file.size > MOST ? { wrong: 'This file has no 3D model from Pinbin.' } : fromFile(await file.text(), P[id]?.pins);
    if (wrong) return toast(wrong);
    if (shape && P[id]) change('Added a 3D model from a file', () => P[id] && [{ do: 'edit', id, rev: P[id].rev, set: { newshape: shape } }], 'The new model waits for Keep or Delete.').then(s => { if (s == 200 && ST.cur?.[1] == id) { ST.sel = null; paint(); } });
  };
  field.click();
}
