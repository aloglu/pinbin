// The 3D model of one part as a file, for another person with Pinbin. The file has only the model and the name of the part: no photo, no place, no note and nothing about its owner.
// A file from somebody else is not trusted. The server checks it like a model from an agent, and it waits for Keep or Delete.

const KIND = '3D model', FORMAT = 1, isO = v => !!v && typeof v == 'object' && !Array.isArray(v), quoted = l => l.map(n => n.name).join(', ');

export const modelFile = p => { const { from: _from, ...shape } = p.shape; return { pinbin: KIND, format: FORMAT, name: p.name, shape }; }; // from: where the model came from. It can name photos of the owner

// What the file gives this part: { shape }, or { wrong } with what to tell the person. pins: the pins of the part record. Each name must stand at its own pin, so the order of the record counts
export function fromFile(text, pins = []) {
  let f; try { f = JSON.parse(text); } catch { f = null; }
  if (!isO(f) || f.pinbin !== KIND || !isO(f.shape)) return { wrong: 'This file has no 3D model from Pinbin.' };
  if (f.format !== FORMAT) return { wrong: 'This file is from a newer Pinbin. Update your Pinbin first.' };
  const shape = { ...f.shape, from: { title: 'From a file', text: `Somebody saved this model as “${String(f.name || 'a part').slice(0, 80)}”. Compare it with your own part.` } };
  if ('ready' in shape) return { shape };
  const own = Array.isArray(shape.pins) && shape.pins.every(isO) ? [...shape.pins] : [], says = l => l.length ? `the pins ${quoted(l)}` : 'no pins';
  delete shape.pins; if (!pins.length) return { shape }; // This record has no pins, so the model gets no names
  const l = pins.map(q => { const i = own.findIndex(o => o.name === q.name); return i < 0 ? null : own.splice(i, 1)[0]; });
  return l.includes(null) || own.length ? { wrong: `This is the model of another part. It has ${says(f.shape.pins?.filter?.(isO) || [])}, and your part has ${says(pins)}.` } : { shape: { ...shape, pins: l } };
}
