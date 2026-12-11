// Breadboard layout: where each part and each jumper wire goes on a real breadboard.
// Pure module (no DOM, no app state), so Node tests can import it.
//
// Breadboard geometry (the standard solderless breadboard, 0.1 inch = 2.54 mm hole pitch):
// - Numbered rows. In each row, holes a-e are one connected strip, and holes f-j are another strip.
// - A 0.3 inch gap separates e and f. So, in 0.1 inch steps: a=0 ... e=4, f=7 ... j=11.
// - Power rails ("+" and "-" lines) run along the long sides. They are not connected to the strips. A mini
//   breadboard has no rails: power and ground then go to a free strip ("bus strip") of their own.
//
// Safety rule: one strip may hold only ONE part pin. Two pins in one strip are connected, which can be a short
// circuit. The layout is checked for this before it is shown; if the check fails, there is no layout.
//
// Safety rule: two nets that the wiring keeps apart are never joined. Only one ground net goes to the "-" rails.
// Another ground net (for example a charger B- that must stay apart from OUT-) gets its own wires.
//
// Facts come only from part data: pin labels, sides and order (electrical_facts.pins), the part kind,
// header_spacing (distance between the two pin rows, in holes), and the breadboard size (bb_rows, bb_rails of the
// project's breadboard). Pinbin never guesses these.

import { physicalNets } from './circuit.js';

export const COLS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const POS = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 7, g: 8, h: 9, i: 10, j: 11 };
// Used only when the project has no breadboard with a known size; the view tells the user so.
export const DEFAULT_BOARD = { rows: 63, rails: 4 };
const RAILS = { 0: { plus: [], minus: [] }, 2: { plus: ['top+'], minus: ['top-'] }, 4: { plus: ['top+', 'bottom+'], minus: ['top-', 'bottom-'] } };

/** Size of the project's breadboard from its data: { rows, rails, ref, name }, or null when no breadboard has bb_rows and bb_rails. */
export function breadboardOf(items) {
  for (const it of items || []) {
    const f = factsOf(it);
    if (f.kind === 'breadboard' && Number.isInteger(f.bb_rows) && f.bb_rails in RAILS) {
      return { rows: f.bb_rows, rails: f.bb_rails, ref: it.ref, name: it.displayName || it.name || it.ref };
    }
  }
  return null;
}

// Parts with two wire legs that plug straight into the board (one strip for each leg).
// Leg distance in rows: LEDs and ceramic capacitors have legs 0.1 inch apart; resistor and diode legs are bent wider.
const TWO_LEG = { led: 1, capacitor: 1, resistor: 4, diode: 4 };

const half = (col) => (POS[col] <= 4 ? 'L' : 'R');
export const stripOf = (row, col) => `${row}${half(col)}`;

function factsOf(item) {
  const f = item?.facts || item?.electrical_facts || item?.src?.electrical_facts || {};
  return f && typeof f === 'object' ? f : {};
}

/** Columns for a part with two pin rows that straddles the middle gap, or null if it cannot. */
export function straddleColumns(spacing) {
  // Each side needs at least one free hole for a wire: left column b..e, right column f..i.
  let best = null;
  for (const l of ['b', 'c', 'd', 'e']) {
    for (const r of ['f', 'g', 'h', 'i']) {
      if (POS[r] - POS[l] !== spacing) continue;
      const free = Math.min(POS[l], 11 - POS[r]);
      if (!best || free > best.free) best = { left: l, right: r, free };
    }
  }
  return best ? { left: best.left, right: best.right } : null;
}

/** Why a part is not on the breadboard, in words for the user (keys: the `reason` of an 'off' part). */
export const OFF_REASON = {
  no_spacing: 'its data has no header_spacing (the distance between its pin rows)',
  spacing:
    'the board covers the free holes on one side, so no wire can reach those pins. Use two breadboards side by side, with one pin row on each',
  shape: 'its pin shape does not fit a breadboard',
  no_pins: 'its data has no pin list',
  leads: 'it is a battery: connect its wires with jumper wires, and keep it off the breadboard',
};

function classify(item) {
  const f = factsOf(item);
  const kind = String(f.kind || '');
  // A battery has wire leads or sits in its own holder: it never plugs into the breadboard.
  if (kind === 'battery') return { type: 'off', reason: 'leads' };
  const pins = (Array.isArray(f.pins) ? f.pins : []).filter((p) => p && p.label);
  const left = pins.filter((p) => p.side === 'L');
  const right = pins.filter((p) => p.side === 'R');
  if (left.length && right.length) {
    const cols = Number.isInteger(f.header_spacing) ? straddleColumns(f.header_spacing) : null;
    if (!cols) return { type: 'off', reason: Number.isInteger(f.header_spacing) ? 'spacing' : 'no_spacing' };
    return { type: 'dual', left, right, cols };
  }
  if (kind in TWO_LEG) return { type: 'two_leg', span: TWO_LEG[kind], pins };
  const row = pins.filter((p) => p.side !== 'L' && p.side !== 'R');
  if (pins.length >= 2 && (row.length === pins.length || left.length === pins.length || right.length === pins.length)) {
    return { type: 'single', pins };
  }
  return { type: 'off', reason: pins.length ? 'shape' : 'no_pins' };
}

/**
 * Lay out a project on a breadboard.
 * items: [{ ref, name, facts }] (resolved project items), nets: project nets ({ id, name, kind, conns }).
 * Returns { ok, rows, parts, wires, problems }.
 */
export function layoutBreadboard(items, nets, { rows: maxRow = DEFAULT_BOARD.rows, rails = DEFAULT_BOARD.rails } = {}) {
  nets = physicalNets(nets || []);
  const railSet = RAILS[rails] || RAILS[DEFAULT_BOARD.rails];
  const problems = [];
  for (const item of items || []) {
    const f = factsOf(item);
    const check = item.src?.source_check || item.source_check;
    if (f.unverified?.includes('pins') || f.unverified?.includes('header_spacing') ||
        check?.facts?.pins === 'not_found' || check?.stale) {
      if (nets.some(n => n.conns?.some(([ref]) => ref === item.ref))) {
        problems.push({ code: 'pin_order', detail: item.ref });
      }
    }
  }
  const parts = [];
  const pinHole = new Map(); // `${ref}|${PIN}` -> { row, col }
  const holes = []; // every part pin in a hole: { ref, pin, row, col }
  const covered = []; // holes under a board body: { row, col }
  const used = new Set(); // `${row}${col}` holes in use
  const usedStrips = new Set(); // strips with at least one hole in use (stripOf)
  const use = (r, col) => {
    used.add(`${r}${col}`);
    usedStrips.add(stripOf(r, col));
  };
  let row = 1;

  const usedRefs = new Set((nets || []).flatMap((n) => (n.conns || []).map((c) => String(c[0]))));
  const occupy = (ref, pin, r, col, names = []) => {
    const key = `${ref}|${String(pin).toUpperCase()}`;
    pinHole.set(key, { row: r, col });
    // Other names of the pin in its data (chip name, also): a wire may use them. The printed label wins.
    for (const n of names) {
      const k = `${ref}|${String(n).toUpperCase()}`;
      if (n && !pinHole.has(k)) pinHole.set(k, { row: r, col });
    }
    holes.push({ ref, pin: String(pin), names: [String(pin), ...names.map(String)], row: r, col });
    use(r, col);
  };

  // Placement order: boards (two pin rows, across the middle gap) first. Then the other parts, the part with the most
  // wire ends first; with the same number of ends, the part with more pins first. The sort is stable, so equal
  // parts keep the project order. Parts with one pin row stand at the two long edges: column a
  // (left half) and column j (right half). Each part goes to the edge with the most free rows.
  const endsOf = new Map();
  for (const n of nets || []) for (const c of n.conns || []) endsOf.set(String(c[0]), (endsOf.get(String(c[0])) || 0) + 1);
  const entries = items
    .map((it) => ({ it, c: classify(it) }))
    .filter((e) => usedRefs.has(e.it.ref))
    .sort(
      (a, b) =>
        (a.c.type === 'dual' ? 0 : 1) - (b.c.type === 'dual' ? 0 : 1) ||
        (endsOf.get(b.it.ref) || 0) - (endsOf.get(a.it.ref) || 0) ||
        rowsOf(b.c) - rowsOf(a.c)
    );
  const lanes = { a: 1, j: 1 };

  for (const { it, c } of entries) {
    const name = it.displayName || it.name || it.ref;
    if (c.type === 'dual') {
      const n = Math.max(c.left.length, c.right.length);
      if (row + n - 1 > maxRow) {
        problems.push({ code: 'too_big', detail: name });
        continue;
      }
      c.left.forEach((p, i) => occupy(it.ref, p.label, row + i, c.cols.left, aliases(p)));
      c.right.forEach((p, i) => occupy(it.ref, p.label, row + i, c.cols.right, aliases(p)));
      // The board body covers the holes between its two pin rows: no wire may go there.
      for (let r = row; r < row + n; r++) {
        for (const col of COLS) {
          if (POS[col] > POS[c.cols.left] && POS[col] < POS[c.cols.right]) {
            use(r, col);
            covered.push({ row: r, col });
          }
        }
      }
      parts.push({ ref: it.ref, name, type: 'dual', rows: [row, row + n - 1], cols: c.cols });
      row += n + 1;
      lanes.a = row;
      lanes.j = row;
    } else if (c.type === 'single' || c.type === 'two_leg') {
      const labels =
        c.type === 'two_leg'
          ? legLabels(it, nets, c.pins)
          : c.pins.map((p) => p.label);
      const rowsNeeded = c.type === 'two_leg' ? c.span + 1 : labels.length;
      // The edge with the most free rows (the left edge when both are the same). If the part does not fit there, it
      // cannot fit at the other edge either.
      const col = lanes.j < lanes.a ? 'j' : 'a';
      const start = lanes[col];
      if (start + rowsNeeded - 1 > maxRow) {
        problems.push({ code: 'too_big', detail: name });
        continue;
      }
      if (c.type === 'two_leg') {
        occupy(it.ref, labels[0], start, col);
        occupy(it.ref, labels[1], start + c.span, col);
      } else {
        labels.forEach((l, i) => occupy(it.ref, l, start + i, col, aliases(c.pins[i])));
      }
      parts.push({ ref: it.ref, name, type: c.type, rows: [start, start + rowsNeeded - 1], col, legs: labels });
      lanes[col] = start + rowsNeeded + 1;
    } else {
      parts.push({ ref: it.ref, name, type: 'off', reason: c.reason });
    }
  }

  // Rails: one supply voltage on each "+" rail, in wiring order. One ground net on the "-" rail: the ground net
  // with the most ends (the common ground). Every other ground net keeps its own wires, so it stays apart.
  // Without rails, each power and ground net gets a bus strip in a free row.
  const railOf = {};
  const keyOf = (n) => n.section ? JSON.stringify([n.id ?? n.name, n.section]) : n.id ?? n.name;
  const isPower = (n) => n.kind === 'v33' || n.kind === 'v5' || (n.kind !== 'gnd' && n.kind !== 'bat' && Number(n.rail) > 0);
  const powerNets = (nets || []).filter((n) => !n.section && isPower(n));
  const gndNets = (nets || []).filter((n) => !n.section && n.kind === 'gnd');
  powerNets.forEach((n, i) => {
    if (i < railSet.plus.length) railOf[keyOf(n)] = railSet.plus[i];
  });
  const mainGnd = gndNets.reduce((best, n) => (!best || (n.conns || []).length > (best.conns || []).length ? n : best), null);
  if (mainGnd && railSet.minus.length) railOf[keyOf(mainGnd)] = 'top-';
  // A bus strip only helps when three or more wire ends meet. Two ends get one direct wire.
  const busNets = rails === 0 ? [...gndNets, ...powerNets].filter((n) => (n.conns || []).filter((c) => Array.isArray(c) && c[1]).length >= 3) : [];

  const wires = [];
  const freeHole = (pos) => {
    // A free hole in the same strip, nearest to the pin first, never under a board body.
    const side = POS[pos.col] <= 4 ? ['a', 'b', 'c', 'd', 'e'] : ['f', 'g', 'h', 'i', 'j'];
    const order = side.slice().sort((x, y) => Math.abs(POS[x] - POS[pos.col]) - Math.abs(POS[y] - POS[pos.col]));
    for (const col of order) {
      if (!used.has(`${pos.row}${col}`)) {
        use(pos.row, col);
        return { row: pos.row, col };
      }
    }
    problems.push({ code: 'strip_full', detail: `${pos.row}${pos.col}` });
    return null;
  };
  const pinsByRef = new Map(items.map((it) => [it.ref, (factsOf(it).pins || []).filter((p) => p && p.label)]));
  const endOf = (ref, pin) => {
    const h = pinHole.get(`${ref}|${String(pin).toUpperCase()}`);
    if (h) return freeHole(h);
    const pins = pinsByRef.get(ref) || [];
    const known = pins.some((p) => [p.label, ...aliases(p)].some((n) => String(n || '').toUpperCase() === String(pin).toUpperCase()));
    // A part with a pin list has each of its pins in it. A pin that is not in the list does not exist.
    if (pins.length && !known) {
      problems.push({ code: 'unknown_pin', ref, pin: String(pin) });
      return { off: ref, pin: String(pin), unknown: true };
    }
    return { off: ref, pin: String(pin) };
  };

  // Bus strips (breadboard without rails): strips with no hole in use. Rows after all parts first, then free rows
  // between parts; left half before right half in each row.
  const buses = [];
  const takeStrip = (key) => {
    const lastPart = Math.max(0, ...parts.filter((p) => p.rows).map((p) => p.rows[1]));
    const order = [];
    for (let r = lastPart + 1; r <= maxRow; r++) order.push(r);
    for (let r = 1; r <= Math.min(lastPart, maxRow); r++) order.push(r);
    for (const r of order) {
      for (const half of ['L', 'R']) {
        if (usedStrips.has(`${r}${half}`)) continue;
        const cols = half === 'L' ? COLS.slice(0, 5) : COLS.slice(5);
        // Reserve the strip now: a later bus must not take it.
        for (const c of cols) use(r, c);
        buses.push({ net: key, row: r, half });
        return { net: key, row: r, cols };
      }
    }
    problems.push({ code: 'no_bus_room', detail: String(key) });
    return null;
  };
  const busHoles = (key, count) => {
    // Holes for `count` wire ends in bus strips of one net. A strip has 5 holes; when more are needed, the last hole
    // of a strip takes a link wire to the next strip of the same net.
    const out = [];
    const links = [];
    let strip = takeStrip(key);
    while (strip && out.length < count) {
      const room = strip.cols.length;
      const left = count - out.length;
      const use = left <= room ? left : room - 1;
      for (let i = 0; i < use; i++) out.push({ row: strip.row, col: strip.cols[i] });
      if (out.length < count) {
        const next = takeStrip(key);
        if (next) {
          links.push({ from: { row: strip.row, col: strip.cols[room - 1] }, to: { row: next.row, col: next.cols[0] } });
          next.cols = next.cols.slice(1);
        }
        strip = next;
      }
    }
    if (!strip) return null;
    return { holes: out, links };
  };

  let gndRails = 0;
  for (const n of nets || []) {
    const conns = (n.conns || []).filter((c) => Array.isArray(c) && c.length >= 2 && c[1]);
    if (n.section && conns.length < 2) problems.push({ code: 'open_chain', detail: n.name });
    const key = keyOf(n);
    const rail = railOf[key];
    if (rail) {
      for (const [ref, pin] of conns) {
        const from = endOf(ref, pin);
        if (from) wires.push({ net: key, name: n.name, kind: n.kind, from, to: { rail } });
      }
      if (n.kind === 'gnd') gndRails = 1;
    } else if (busNets.includes(n)) {
      const ends = conns.map(([ref, pin]) => endOf(ref, pin)).filter(Boolean);
      const bus = busHoles(key, ends.length);
      if (!bus) continue;
      ends.forEach((from, i) => wires.push({ net: key, name: n.name, kind: n.kind, from, to: { ...bus.holes[i], bus: true } }));
      for (const l of bus.links) wires.push({ net: key, name: n.name, kind: n.kind, from: { ...l.from, bus: true }, to: { ...l.to, bus: true } });
    } else {
      const ends = conns.map(([ref, pin]) => endOf(ref, pin)).filter(Boolean);
      // A chain of wires: part 1 to part 2, part 2 to part 3, ... A middle part gets a second free hole in its strip
      // (one wire end in each hole; the holes of a strip are connected).
      for (let i = 1; i < ends.length; i++) {
        const prev = ends[i - 1];
        const from = i > 1 && prev.row ? freeHole(prev) : prev;
        if (from) wires.push({ net: key, name: n.name, kind: n.kind || 'sig', from, to: ends[i] });
      }
    }
  }
  if (gndRails && railSet.minus.includes('bottom-') && Object.values(railOf).includes('bottom+')) {
    // Parts on the bottom half use the bottom "-" rail: join it to the top "-" rail.
    wires.push({ net: 'gnd-rails', name: 'Join the GND rails', kind: 'gnd', from: { rail: 'top-' }, to: { rail: 'bottom-' } });
  }

  // Rows in use: up to the last row of the last placed part or bus strip (the gap row after a part is not counted).
  const lastRow = Math.max(1, ...parts.filter((p) => p.rows).map((p) => p.rows[1]), ...buses.map((b) => b.row));
  // The pins of each net, as the wiring names them: the safety check uses them to test each strip.
  const netPins = Object.fromEntries((nets || []).map((n) => [keyOf(n), (n.conns || []).filter((c) => Array.isArray(c) && c[1]).map(([r, p]) => `${r}|${String(p).toUpperCase()}`)]));
  const result = { rows: lastRow, maxRow, rails, parts, holes, covered, buses, wires, netPins, problems };
  problems.push(...verifyLayout(result));
  const blocking = problems.filter((p) => BLOCKING.has(p.code));
  return { ok: blocking.length === 0, ...result, wires: blocking.length ? [] : wires };
}

const BLOCKING = new Set(['pin_order', 'open_chain', 'shared_strip', 'strip_full', 'hole_twice', 'under_board', 'off_board', 'mixed_strip', 'no_bus_room', 'no_rail']);

/**
 * Safety check of a finished layout, independent of how it was made:
 * - two part pins in one strip (a short circuit),
 * - two things in one hole,
 * - a wire end under a board body,
 * - a hole outside the breadboard,
 * - wire ends of two different nets in one strip (a short circuit between the nets),
 * - a wire to a rail that the breadboard does not have.
 */
export function verifyLayout(lay) {
  const out = [];
  const maxRow = Number.isInteger(lay.maxRow) ? lay.maxRow : DEFAULT_BOARD.rows;
  const rails = RAILS[lay.rails ?? DEFAULT_BOARD.rails] || RAILS[DEFAULT_BOARD.rails];
  const strips = new Map();
  for (const h of lay.holes || []) {
    const st = stripOf(h.row, h.col);
    if (strips.has(st)) out.push({ code: 'shared_strip', detail: `${strips.get(st)} and ${h.ref} ${h.pin} share strip ${st}` });
    else strips.set(st, `${h.ref} ${h.pin}`);
  }
  const seen = new Set();
  const under = new Set((lay.covered || []).map((h) => `${h.row}${h.col}`));
  const ends = (lay.wires || []).flatMap((w) => [w.from, w.to]).filter((e) => e && e.row);
  for (const h of [...(lay.holes || []), ...ends]) {
    const k = `${h.row}${h.col}`;
    if (!(h.row >= 1 && h.row <= maxRow && h.col in POS)) out.push({ code: 'off_board', detail: k });
    if (seen.has(k)) out.push({ code: 'hole_twice', detail: k });
    seen.add(k);
  }
  for (const e of ends) if (under.has(`${e.row}${e.col}`)) out.push({ code: 'under_board', detail: `${e.row}${e.col}` });
  // Each strip carries one net. In a strip with a part pin, every wire must belong to a net that has that pin
  // (two nets that share a pin are joined by the wiring data itself). In a strip without a part pin (a bus strip),
  // all wires must belong to one net.
  const pinOfStrip = new Map((lay.holes || []).map((h) => [stripOf(h.row, h.col), h]));
  const netOfStrip = new Map();
  const netPins = lay.netPins || {};
  for (const w of lay.wires || []) {
    for (const e of [w.from, w.to]) {
      if (!e || !e.row) continue;
      const st = stripOf(e.row, e.col);
      const pin = pinOfStrip.get(st);
      if (pin) {
        const has = (netPins[w.net] || []).some((k) => (pin.names || [pin.pin]).some((n) => k === `${pin.ref}|${String(n).toUpperCase()}`));
        if (!has) out.push({ code: 'mixed_strip', detail: `${w.net} reaches ${pin.ref} ${pin.pin} in strip ${st}` });
      } else if (netOfStrip.has(st) && netOfStrip.get(st) !== w.net) {
        out.push({ code: 'mixed_strip', detail: `${netOfStrip.get(st)} and ${w.net} share strip ${st}` });
      } else netOfStrip.set(st, w.net);
    }
  }
  // A rail carries one net, and only rails that the breadboard has. The join wire links the two "-" rails.
  const netOfRail = new Map();
  for (const w of lay.wires || []) {
    for (const e of [w.from, w.to]) {
      if (!e || !e.rail) continue;
      if (![...rails.plus, ...rails.minus].includes(e.rail)) out.push({ code: 'no_rail', detail: e.rail });
      if (w.net === 'gnd-rails') continue;
      if (netOfRail.has(e.rail) && netOfRail.get(e.rail) !== w.net) out.push({ code: 'mixed_strip', detail: `${netOfRail.get(e.rail)} and ${w.net} share the ${e.rail} rail` });
      else netOfRail.set(e.rail, w.net);
    }
  }
  return out;
}

/** Rows that a part with one pin row (or two legs) needs on the breadboard. */
function rowsOf(c) {
  if (c.type === 'two_leg') return c.span + 1;
  if (c.type === 'single') return c.pins.length;
  return 0;
}

/** Other names of a pin in its data: chip pin name and `also` names. */
function aliases(p) {
  return p ? [p.gpio, ...(Array.isArray(p.also) ? p.also : [])].filter(Boolean) : [];
}

/** The two leg labels of a two-leg part: from its pin data, else from the labels that the wiring uses. */
function legLabels(item, nets, pins) {
  if (pins.length >= 2) return [pins[0].label, pins[1].label];
  const seen = [];
  for (const n of nets || []) {
    for (const [ref, pin] of n.conns || []) {
      if (ref === item.ref && pin && !seen.includes(pin)) seen.push(pin);
    }
  }
  while (seen.length < 2) seen.push(seen.length ? '2' : '1');
  return seen.slice(0, 2);
}

/** Fixed texts of the Breadboard view (plain STE; tests/test_ste_lint.py checks them). */
export const BB_TEXT = {
  pinOrder: 'Check the pin order and spacing on each part below. Pinbin cannot assign holes until you confirm the pin data.',
  blocked: 'Pinbin cannot show a safe breadboard layout for this project.',
  shared: 'Two connections would share one strip of holes, and that can cause a short circuit.',
  noRoom: 'The breadboard has no free row for the power and ground wires.',
  followMap: 'Follow the Map and the Build guide.',
  size: (bb) => `A layout for ${bb.name}: ${bb.rows} rows, ${bb.rails ? `${bb.rails} power rail lines` : 'no power rails'}.`,
  noSize: (d) =>
    `This project has no breadboard with a known size (bb_rows and bb_rails in its data). This layout is for a full-size breadboard with ${d.rows} rows and ${d.rails} power rail lines. Count the rows on your breadboard before you start.`,
  bus: 'This breadboard has no power rails. Each power connection and each ground connection has its own free strip of 5 holes. Pinbin calls it a bus strip.',
  apart: 'These ground connections do not go to the − rail, because the wiring keeps them apart from the main ground:',
  apartDo: 'Do not connect them to the − rail.',
  unknown: 'Some wires go to a pin that the part does not have.',
  unknownDo: 'Do not connect these wires. Correct the wiring first:',
  stopWire: (part, pin) => `Do not connect this wire. ${part} has no pin ${pin}.`,
  tooBig: 'These parts do not fit on this breadboard:',
  tooBigDo: 'Use a larger breadboard, or connect them with jumper wires.',
};

/** Plain text for one end of a wire. */
export function endText(end, names = {}) {
  if (!end) return '?';
  if (end.rail) return { 'top+': 'the top + rail', 'top-': 'the top − rail', 'bottom+': 'the bottom + rail', 'bottom-': 'the bottom − rail' }[end.rail];
  if (end.off) return `pin ${end.pin} of ${names[end.off] || end.off}`;
  return `hole ${end.row}${end.col}`;
}
