// Part type (`kind`) and hazards, read only from a part's electrical_facts (mirror of app/part_facts.py).
// Pinbin never decides what a part is, or how it can hurt someone, from the part's name.
// `hazards: []` means "checked: no special hazard"; a missing `hazards` key means "not known".
// Pure module (no DOM, no app state), so Node tests can import it.

export const NON_ELECTRICAL_KINDS = new Set(['breadboard', 'wire', 'material', 'tool']);
export const SERIES_KINDS = new Set(['switch', 'diode', 'resistor', 'capacitor']);

function factsOf(item) {
  const f = item?.facts || item?.electrical_facts || item?.src?.electrical_facts || {};
  return f && typeof f === 'object' ? f : {};
}

export function partKind(item) {
  return String(factsOf(item).kind || '');
}

export function hazardsKnown(item) {
  return Array.isArray(factsOf(item).hazards);
}

export function hasHazard(item, hazard) {
  const hz = factsOf(item).hazards;
  return Array.isArray(hz) && hz.includes(hazard);
}

export function isElectricalPart(item) {
  if (!item || item.role === 'material') return false;
  return !NON_ELECTRICAL_KINDS.has(partKind(item));
}

/** Which classification fields are missing on an electrical part: 'kind', 'hazards'. */
export function unclassified(item) {
  if (!item || item.role === 'material') return [];
  const k = partKind(item);
  const missing = [];
  if (!k) missing.push('kind');
  if (!NON_ELECTRICAL_KINDS.has(k) && !hazardsKnown(item)) missing.push('hazards');
  return missing;
}

export const isLipoPart = (x) => hasHazard(x, 'lipo');
/** Pin headers as delivered: 'soldered', 'loose' (the user must solder them), 'none', or '' (not in the data). */
export const headersOf = (x) => String(factsOf(x).headers || '');
export const isChargerPart = (x) => hasHazard(x, 'charger');
export const isCoinCellPart = (x) => hasHazard(x, 'coin_cell');
export const isInductivePart = (x) => hasHazard(x, 'inductive');

// ---- Pin data of any part (electrical_facts.pins): kind and optional role ----

function pinsOf(item) {
  const p = factsOf(item).pins;
  return Array.isArray(p) ? p : [];
}

function pinMatches(p, label) {
  const want = String(label || '').trim().toUpperCase();
  if (!want) return false;
  return [p.label, p.gpio, ...(p.also || [])].some((n) => String(n || '').toUpperCase() === want);
}

/** True when the part's pin list has a pin with this name (label, chip name or other name; any case). */
export function hasPin(item, label) {
  return pinsOf(item).some((x) => x && pinMatches(x, label));
}

/** Printed labels of the part's pins in its data, each once, in list order ([] when the data has no pin list). */
export function pinLabels(item) {
  return [...new Set(pinsOf(item).map((p) => String((p && p.label) || '').trim()).filter(Boolean))];
}

/** Role of the pin with this label in the part's data ('' when the data does not say). */
export function pinRoleOf(item, label) {
  const p = pinsOf(item).find((x) => pinMatches(x, label));
  return (p && p.role) || '';
}

/** Printed label of the first pin with this role ('' when the data has none). */
export function pinLabelWithRole(item, role) {
  const p = pinsOf(item).find((x) => x.role === role);
  return p ? p.label : '';
}

/** Printed label of the part's common ground pin from its data: kind 'gnd' and not a battery or load negative. */
export function groundPinLabel(item) {
  const p = pinsOf(item).find((x) => x.kind === 'gnd' && x.role !== 'battery_neg' && x.role !== 'load_neg');
  return p ? p.label : '';
}

// ---- Glossary concepts (mirror of app/glossary_concepts.py concepts_of_item) ----
// The valid fixed concepts come from the server (config.glossary_concepts); interfaces are an open list.

const SKIP_KINDS = new Set(['material', 'tool', 'module', 'other']);
const FACT_CONCEPTS = ['vin', 'io', 'logic', 'i2c', 'out', 'vout', 'ma', 'reg_ma', 'mah', 'charge_ma', 'power_path', 'protected', 'strap', 'wake'];
const INTERFACE_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/;

function isEmptyFact(v) {
  if (v === null || v === undefined || v === '') return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v).length === 0;
  return false;
}

/** Concepts that one part or shopping item uses, read only from its electrical_facts. */
export function conceptsOfItem(item, validFixed) {
  const f = factsOf(item);
  const out = [];
  const kind = String(f.kind || '');
  if (kind && !SKIP_KINDS.has(kind)) out.push(`kind:${kind}`);
  for (const h of Array.isArray(f.hazards) ? f.hazards : []) out.push(`hazard:${h}`);
  for (const p of pinsOf(item)) {
    if (p && p.kind && p.kind !== 'nc') out.push(`pin_kind:${p.kind}`);
    if (p && p.role) out.push(`pin_role:${p.role}`);
  }
  const ifaces = [];
  for (const i of Array.isArray(f.interfaces) ? f.interfaces : []) {
    const v = String(i || '').trim().toLowerCase();
    if (INTERFACE_RE.test(v)) ifaces.push(`interface:${v}`);
  }
  for (const k of FACT_CONCEPTS) if (!isEmptyFact(f[k])) out.push(`fact:${k}`);
  const fixed = out.filter((c) => !validFixed || validFixed.has(c));
  return [...new Set([...fixed, ...ifaces])];
}
