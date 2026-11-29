// Breadboard layout: where each part and each jumper wire goes on a real breadboard.
// Pure module (no DOM, no app state), so Node tests can import it.
//
// Breadboard geometry (the standard solderless breadboard, 0.1 inch = 2.54 mm hole pitch):
// - Numbered rows. In each row, holes a-e are one connected strip, and holes f-j are another strip.
// - A 0.3 inch gap separates e and f. So, in 0.1 inch steps: a=0 ... e=4, f=7 ... j=11.
// - Two power rails ("+" and "-") run along the top and two along the bottom. They are not connected to the strips.
//
// Safety rule: one strip may hold only ONE part pin. Two pins in one strip are connected, which can be a short
// circuit. The layout is checked for this before it is shown; if the check fails, there is no layout.
//
// Facts come only from part data: pin labels, sides and order (electrical_facts.pins), the part kind, and
// header_spacing (distance between the two pin rows, in holes). Pinbin never guesses these.

export const COLS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const POS = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 7, g: 8, h: 9, i: 10, j: 11 };
export const SIZES = { half: 30, full: 63 };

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
    'on one breadboard, the board covers the free holes on one side, so no wire can reach those pins (use two breadboards side by side, one pin row in each)',
  shape: 'its pin shape does not fit a breadboard',
  no_pins: 'its data has no pin list',
};

function classify(item) {
  const f = factsOf(item);
  const kind = String(f.kind || '');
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
export function layoutBreadboard(items, nets, { size = 'full' } = {}) {
  const maxRow = SIZES[size] || SIZES.full;
  const problems = [];
  const parts = [];
  const pinHole = new Map(); // `${ref}|${PIN}` -> { row, col }
  const holes = []; // every part pin in a hole: { ref, pin, row, col }
  const covered = []; // holes under a board body: { row, col }
  const used = new Set(); // `${row}${col}` holes in use
  let row = 1;

  const usedRefs = new Set((nets || []).flatMap((n) => (n.conns || []).map((c) => String(c[0]))));
  const occupy = (ref, pin, r, col) => {
    const key = `${ref}|${String(pin).toUpperCase()}`;
    pinHole.set(key, { row: r, col });
    holes.push({ ref, pin: String(pin), row: r, col });
    used.add(`${r}${col}`);
  };

  for (const it of items) {
    if (!usedRefs.has(it.ref)) continue;
    const c = classify(it);
    const name = it.displayName || it.name || it.ref;
    if (c.type === 'dual') {
      const n = Math.max(c.left.length, c.right.length);
      if (row + n - 1 > maxRow) {
        problems.push({ code: 'too_big', detail: name });
        continue;
      }
      c.left.forEach((p, i) => occupy(it.ref, p.label, row + i, c.cols.left));
      c.right.forEach((p, i) => occupy(it.ref, p.label, row + i, c.cols.right));
      // The board body covers the holes between its two pin rows: no wire may go there.
      for (let r = row; r < row + n; r++) {
        for (const col of COLS) {
          if (POS[col] > POS[c.cols.left] && POS[col] < POS[c.cols.right]) {
            used.add(`${r}${col}`);
            covered.push({ row: r, col });
          }
        }
      }
      parts.push({ ref: it.ref, name, type: 'dual', rows: [row, row + n - 1], cols: c.cols });
      row += n + 1;
    } else if (c.type === 'single' || c.type === 'two_leg') {
      const labels =
        c.type === 'two_leg'
          ? legLabels(it, nets, c.pins)
          : c.pins.map((p) => p.label);
      const rowsNeeded = c.type === 'two_leg' ? c.span + 1 : labels.length;
      if (row + rowsNeeded - 1 > maxRow) {
        problems.push({ code: 'too_big', detail: name });
        continue;
      }
      if (c.type === 'two_leg') {
        occupy(it.ref, labels[0], row, 'a');
        occupy(it.ref, labels[1], row + c.span, 'a');
      } else {
        labels.forEach((l, i) => occupy(it.ref, l, row + i, 'a'));
      }
      parts.push({ ref: it.ref, name, type: c.type, rows: [row, row + rowsNeeded - 1], col: 'a', legs: labels });
      row += rowsNeeded + 1;
    } else {
      parts.push({ ref: it.ref, name, type: 'off', reason: c.reason });
    }
  }

  // Rails: GND on both "-" rails; the first supply voltage on the top "+" rail, a second one on the bottom "+" rail.
  const railOf = {};
  const powerNets = (nets || []).filter((n) => n.kind === 'v33' || n.kind === 'v5' || (n.kind !== 'gnd' && n.kind !== 'bat' && Number(n.rail) > 0));
  powerNets.forEach((n, i) => {
    if (i < 2) railOf[n.id ?? n.name] = i === 0 ? 'top+' : 'bottom+';
  });

  const wires = [];
  const freeHole = (pos) => {
    // A free hole in the same strip, nearest to the pin first, never under a board body.
    const side = POS[pos.col] <= 4 ? ['a', 'b', 'c', 'd', 'e'] : ['f', 'g', 'h', 'i', 'j'];
    const order = side.slice().sort((x, y) => Math.abs(POS[x] - POS[pos.col]) - Math.abs(POS[y] - POS[pos.col]));
    for (const col of order) {
      if (!used.has(`${pos.row}${col}`)) {
        used.add(`${pos.row}${col}`);
        return { row: pos.row, col };
      }
    }
    problems.push({ code: 'strip_full', detail: `${pos.row}${pos.col}` });
    return null;
  };
  const endOf = (ref, pin) => {
    const h = pinHole.get(`${ref}|${String(pin).toUpperCase()}`);
    if (h) return freeHole(h);
    return { off: ref, pin: String(pin) };
  };

  let gndRails = 0;
  for (const n of nets || []) {
    const conns = (n.conns || []).filter((c) => Array.isArray(c) && c.length >= 2 && c[1]);
    const key = n.id ?? n.name;
    const rail = n.kind === 'gnd' ? 'top-' : railOf[key];
    if (rail) {
      for (const [ref, pin] of conns) {
        const from = endOf(ref, pin);
        if (from) wires.push({ net: key, name: n.name, kind: n.kind, from, to: { rail } });
      }
      if (n.kind === 'gnd') gndRails = 1;
    } else {
      const ends = conns.map(([ref, pin]) => endOf(ref, pin)).filter(Boolean);
      for (let i = 1; i < ends.length; i++) wires.push({ net: key, name: n.name, kind: n.kind || 'sig', from: ends[i - 1], to: ends[i] });
    }
  }
  if (gndRails && Object.values(railOf).includes('bottom+')) {
    // Parts on the bottom half use the bottom "-" rail: join it to the top "-" rail.
    wires.push({ net: 'gnd-rails', name: 'Join the GND rails', kind: 'gnd', from: { rail: 'top-' }, to: { rail: 'bottom-' } });
  }

  // Rows in use: up to the last row of the last placed part (the gap row after it is not counted).
  const lastRow = Math.max(1, ...parts.filter((p) => p.rows).map((p) => p.rows[1]));
  const result = { rows: lastRow, size, parts, holes, covered, wires, problems };
  problems.push(...verifyLayout(result));
  const blocking = problems.filter((p) => BLOCKING.has(p.code));
  return { ok: blocking.length === 0, ...result, wires: blocking.length ? [] : wires };
}

const BLOCKING = new Set(['shared_strip', 'strip_full', 'hole_twice', 'under_board', 'off_board']);

/**
 * Safety check of a finished layout, independent of how it was made:
 * - two part pins in one strip (a short circuit),
 * - two things in one hole,
 * - a wire end under a board body,
 * - a hole outside the breadboard.
 */
export function verifyLayout(lay) {
  const out = [];
  const maxRow = SIZES[lay.size] || SIZES.full;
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
  return out;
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

/** Plain text for one end of a wire. */
export function endText(end, names = {}) {
  if (!end) return '?';
  if (end.rail) return { 'top+': 'the top + rail', 'top-': 'the top − rail', 'bottom+': 'the bottom + rail', 'bottom-': 'the bottom − rail' }[end.rail];
  if (end.off) return `pin ${end.pin} of ${names[end.off] || end.off}`;
  return `hole ${end.row}${end.col}`;
}
