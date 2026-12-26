// Where the facts in the checks and the steps come from: a name, an address, and what it is. Nothing is in it at the start.
// The name of a source is the id of its part and the number of its row, such as my-sensor/0. The id alone is the first row with an address. A project can bring its own.
export const SRC = {};
export function takeSources(parts) {
  for (const k of Object.keys(SRC)) if (!SRC[k].own) delete SRC[k];
  for (const p of parts) (p.src || []).forEach((s, i) => { if (!s.url) return; SRC[`${p.id}/${i}`] = [s.name, s.url, s.say || '']; SRC[p.id] ||= SRC[`${p.id}/${i}`]; });
}
export const srcKeys = o => (o.p.src || []).flatMap((s, i) => s.url ? [`${o.part}/${i}`] : []);
export const rowsOf = (id, l) => [l ?? []].flat().map(i => `${id}/${i}`).join(' '); // The rows that a record names in its own list
