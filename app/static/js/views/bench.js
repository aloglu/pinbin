// Bench screen: interactive board pinouts, breadboard, resistor bands, multimeter dial, calculators, and bin QR labels.
import { state, esc, partById, shoppingById, isGuest, svgDataUrl } from '../state.js';
import { secBarHtml } from '../secbar.js';
import { boardSpec, itemFacts, pinNamesFor, pinsBySide } from '../board-spec.js';

const PK = {
  pwr: ['var(--v5)', 'Power in'],
  v33: ['var(--v33)', '3.3 V out'],
  gnd: ['var(--ink)', 'Ground'],
  io: ['var(--i2c)', 'Free to use'],
  inp: ['var(--spi)', 'Input only'],
  strap: ['var(--check)', 'Careful at start-up'],
  ser: ['var(--ink-3)', 'USB link'],
  ctrl: ['var(--ink-3)', 'Control'],
};

// Board pinouts are drawn ONLY from each board part's own data (electrical_facts.pins).
// Pinbin keeps no board tables in code; a board without data shows a request for it.

/** Plain-language description of one pin, built from its data. */
function pinDescription(p) {
  const bits = [];
  if (p.note) bits.push(String(p.note).trim().replace(/\.?$/, '.'));
  if (p.gpio) bits.push(`Chip pin: ${p.gpio}.`);
  if (p.adc) bits.push('Can read a changing voltage (analog input).');
  if (p.wake) bits.push('Can wake the chip from deep sleep.');
  return bits.join(' ') || 'No note in the board data.';
}

/** Drawing rows for a board, from its data: [label, kind, description, chip pin]. */
function boardDrawing(spec) {
  const { L, R, other } = pinsBySide(spec);
  const row = (p) => [p.label, PK[p.kind] ? p.kind : 'io', pinDescription(p), p.gpio || ''];
  return { title: spec.title, chip: '', usb: spec.usb, L: L.map(row), R: R.map(row), other: other.map(row) };
}

/** Where the board facts came from, in one line for the user. */
function boardSourceLine(spec) {
  if (spec.verified) {
    const links = spec.sources
      .slice(0, 3)
      .map((u) => {
        let host = u;
        try {
          host = new URL(u).hostname;
        } catch (_) {
          /* keep raw */
        }
        return `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(host)}</a>`;
      })
      .join(', ');
    return `<p class="faint board-src">Pin list source: ${links}. Still compare each pin with the labels printed on your board.</p>`;
  }
  return `<p class="board-src board-src-warn"><b>Not verified.</b> No source page in this board's data confirms its pin list. Compare each pin with the labels printed on your real board before you connect a wire.</p>`;
}

export function builtinBoardUsbSide(obj) {
  const usb = String(itemFacts(obj).usb || '').toLowerCase();
  return usb === 'bottom' ? 'bottom' : 'top';
}

export function builtinBoardRegMa(obj) {
  const explicit = Number(itemFacts(obj).reg_ma);
  return Number.isFinite(explicit) && explicit > 0 ? explicit : null;
}

/**
 * Resolve a board pin label (e.g. "D1") to all equivalent pin names from the board's own data
 * (e.g. ["D1", "GPIO3"]), so wake/strap checks match printed labels. Without data: the label only.
 */
export function resolveBoardPinAliases(boardObj, rawPin) {
  const spec = boardSpec(boardObj);
  const out = new Set();
  for (const tok of expandPinLabelList(rawPin)) for (const n of pinNamesFor(spec, tok)) out.add(n);
  return [...out];
}

function expandPinLabelList(raw) {
  const s = String(raw || '').trim();
  if (!s) return [];
  const m = s.match(/^(GPIO|GP|D|A)(\d+(?:\/\d+)+)$/i);
  if (m) {
    const pfx = m[1].toUpperCase();
    return m[2].split('/').map((num) => `${pfx}${num}`);
  }
  return s
    .split(/[\/,\s]+/)
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
}

/** Bench tool key for a part that has a pinout to show (data pin list or an SVG), else ''. */
export function benchToolForBoard(src, kind = 'part') {
  if (!src) return '';
  return boardSpec(src) || src.pinout_svg || src.category === 'Microcontrollers' ? `${kind}:${src.id}` : '';
}

export function renderMiniBoardPinout(boardObj, highlightPinRaw = '') {
  const spec = boardSpec(boardObj);
  if (!spec) return null;
  const b = boardDrawing(spec);
  if (!b.L.length && !b.R.length) return null;

  const targetPins = new Set(expandPinLabelList(highlightPinRaw).flatMap((t) => pinNamesFor(spec, t)));
  const n = Math.max(b.L.length, b.R.length);
  const top = b.usb !== 'bottom';
  const rowStep = 22;
  const boardY = top ? 36 : 14;
  const boardH = n * rowStep + 10;
  const H = boardY + boardH + (top ? 14 : 34);

  const renderPin = (side, i, [nm, kind, _desc, alias]) => {
    const y = boardY + 15 + i * rowStep;
    const x = side === 'L' ? 128 : 252;
    const lx = side === 'L' ? 112 : 268;
    const norm = nm.toUpperCase();
    const aliasNorm = alias ? String(alias).toUpperCase() : '';
    const isHit =
      targetPins.has(norm) ||
      (aliasNorm && targetPins.has(aliasNorm)) ||
      (norm === '3.3V' && targetPins.has('3V3')) ||
      (norm === '3V3' && targetPins.has('3.3V'));
    const col = PK[kind]?.[0] || 'var(--ink-3)';
    const op = targetPins.size && !isHit ? '0.35' : '1';
    const shownLabel = alias ? `${nm} (${alias})` : nm;
    return `<g opacity="${op}">
      ${isHit ? `<circle cx="${x}" cy="${y}" r="9.5" fill="none" stroke="${col}" stroke-width="2" opacity="0.45"/>` : ''}
      <circle cx="${x}" cy="${y}" r="${isHit ? '6.2' : '4.8'}" fill="${isHit ? col : 'var(--raised)'}" stroke="${col}" stroke-width="${isHit ? '2.2' : '1.6'}"/>
      <text x="${lx}" y="${y + 3.5}" text-anchor="${side === 'L' ? 'end' : 'start'}" class="mpin-lbl${isHit ? ' hit' : ''}">${esc(shownLabel)}</text>
    </g>`;
  };

  return {
    title: b.title,
    svg: `<svg viewBox="0 0 380 ${H}" class="mini-pinout-svg" role="img" aria-label="${esc(b.title)} physical pinout">
      <rect x="114" y="${boardY}" width="152" height="${boardH}" rx="8" fill="var(--surface)" stroke="var(--ink-3)" stroke-width="1.3"/>
      ${
        b.usb
          ? `<rect x="166" y="${top ? 22 : boardY + boardH - 8}" width="48" height="20" rx="4" fill="var(--bg)" stroke="var(--ink-3)"/>
      <text x="190" y="${top ? 35.5 : boardY + boardH + 5.5}" text-anchor="middle" class="mpin-usb">USB</text>`
          : ''
      }
      ${b.L.map((p, i) => renderPin('L', i, p)).join('')}
      ${b.R.map((p, i) => renderPin('R', i, p)).join('')}
    </svg>`,
  };
}

const PIN_FILTERS = [
  ['', 'All'],
  ['i2c', 'I2C'],
  ['spi', 'SPI'],
  ['uart', 'UART'],
  ['adc', 'ADC'],
  ['pwm', 'PWM / DAC'],
  ['wake', 'Wake'],
  ['strap', 'Strapping'],
  ['power', 'Power'],
];

function pinCapabilities([nm, kind, desc]) {
  const caps = new Set();
  const d = String(desc || '');
  const n = String(nm || '');
  if (/\bi2c\b|\bsda\b|\bscl\b/i.test(d)) caps.add('i2c');
  if (/\bspi\b|\bmosi\b|\bmiso\b|\bsck\b/i.test(d)) caps.add('spi');
  if (/\buart\b|\btx\d?\b|\brx\d?\b|serial/i.test(d)) caps.add('uart');
  if (/\badc\b|\banalog\b/i.test(d) || /^A\d+$/.test(n)) caps.add('adc');
  if (/\bpwm\b|\bdac\b/i.test(d)) caps.add('pwm');
  if (/\bwake\b/i.test(d)) caps.add('wake');
  if (kind === 'strap' || /\bstrap/i.test(d)) caps.add('strap');
  if (kind === 'pwr' || kind === 'v33' || kind === 'gnd') caps.add('power');
  return caps;
}

function detectMultimeterTag() {
  const dmmPart = (state.parts || []).find((p) => {
    const hay = `${p.name || ''} ${p.subtitle || ''}`.toLowerCase();
    return p.category === 'Tools' && (hay.includes('multimeter') || hay.includes('dmm'));
  });
  if (!dmmPart) return '';
  const m = String(dmmPart.name || '').match(/\b([A-Z]{1,4}\d{2,4}[A-Z0-9+-]*)\b/);
  return m ? m[1] : '';
}

function buildToolCatalog() {
  const catalog = {};

  // Boards come from the user's own parts and shopping items; their pinouts come from their data.
  const candidates = [
    ...(state.parts || [])
      .filter((p) => p.category === 'Microcontrollers' || p.pinout_svg || boardSpec(p))
      .map((p) => ({ src: p, tag: 'owned', kind: 'part' })),
    ...(state.shopping || [])
      .filter((s) => s.category === 'Microcontrollers' || boardSpec(s))
      .map((s) => ({ src: s, tag: 'buying', kind: 'shop' })),
  ];

  for (const { src, tag, kind } of candidates) {
    const spec = boardSpec(src);
    catalog[`${kind}:${src.id}`] = {
      t: src.name,
      g: 'Boards',
      tag,
      partId: src.id,
      kind,
      d: spec
        ? 'Tap a pin to see what it does and what your projects use it for.'
        : src.pinout_svg
        ? 'Assistant-supplied board pinout diagram.'
        : 'No verified pin list yet.',
    };
  }

  // Keep the first inventory board as the default tool.
  catalog.models = {
    g: 'Library',
    t: 'Component models',
    d: 'Explore a sample part. Check your own part before you use it.',
  };

  // Guides
  catalog.bb = {
    t: 'Breadboard',
    g: 'Guides',
    d: 'Tap a hole to see which other holes it connects to inside the board.',
  };
  catalog.res = {
    t: 'Resistor bands',
    g: 'Guides',
    d: 'Pick the colours you see. Read from the end where the bands sit closest together.',
  };
  catalog.dmm = {
    t: 'Multimeter dial',
    g: 'Guides',
    tag: detectMultimeterTag(),
    d: 'Pick what you want to check. The dial shows where to turn it, and where the leads go.',
  };

  // Calculators
  catalog.led = { t: 'LED resistor', g: 'Calculators', d: 'Works out the resistor an LED needs.' };
  catalog.div = { t: 'Voltage divider', g: 'Calculators', d: 'Works out the voltage between two resistors.' };
  catalog.ohm = { t: 'Ohm’s law', g: 'Calculators', d: 'Enter two of volts, amps and ohms; get the third.' };
  catalog.batt = { t: 'Battery life', g: 'Calculators', d: 'How long a battery lasts at a given current.' };

  // Labels (owner-only workshop QR sticker printing)
  if (!isGuest()) {
    catalog.qr = {
      t: 'Bin QR labels',
      g: 'Labels',
      d: 'Print QR labels for your storage bins. Scanning one opens Inventory filtered to that bin.',
    };
  }

  return catalog;
}

function projectPinUsageForBoard(src, kind, spec) {
  const usage = {};
  let projName = '';
  for (const pr of state.projects || []) {
    if (pr.archived) continue;
    const mcu = (pr.items || []).find((it) => (kind === 'shop' ? it.shopping_item_id : it.part_id) === src.id);
    if (!mcu) continue;
    projName = pr.name;
    for (const net of pr.nets || []) {
      const mConn = (net.conns || []).find(([r]) => r === mcu.ref);
      if (!mConn || !mConn[1]) continue;
      for (const p of expandPinLabelList(mConn[1])) {
        for (const n of pinNamesFor(spec, p)) usage[n] = net.name || 'used';
      }
    }
    break;
  }
  return { projName, usage };
}

function renderBoardTool(id, toolDef) {
  const src = toolDef.kind === 'shop' ? shoppingById(toolDef.partId) : partById(toolDef.partId);
  if (!src) return '';
  const spec = boardSpec(src);
  if (!spec) {
    if (src.pinout_svg) {
      return `<figure class="pinout"><div class="pinout-art"><img src="${esc(svgDataUrl(src.pinout_svg))}" alt="${esc(
        src.name
      )} pinout" style="display:block;width:100%;height:auto"></div></figure>
      <p class="board-src board-src-warn"><b>Picture only.</b> Pinbin cannot check pins against a picture. Ask your assistant to add this board's pin list from the maker's official pinout page.</p>`;
    }
    return `<div class="readout"><p><b>Pinbin has no pin list for this board yet.</b></p>
      <p>Pinbin does not guess pin facts, because a wrong pin can damage a part. Ask your assistant: “Add the official pin list for ${esc(
        src.name
      )} to Pinbin, with the source page.”</p>
      <p class="faint">Until then, use the labels printed on the board itself.</p></div>`;
  }
  const b = boardDrawing(spec);
  if (!b.L.length && !b.R.length) {
    return `${boardSourceLine(spec)}<div class="readout"><p>The board data lists its pins but not which side each pin is on, so Pinbin cannot draw it.</p></div>`;
  }
  const { projName, usage } = projectPinUsageForBoard(src, toolDef.kind, spec);
  const n = Math.max(b.L.length, b.R.length);
  const top = b.usb !== 'bottom';
  const H = (top ? 70 : 40) + n * 30 + (top ? 20 : 50);
  const all = [...b.L.map((p, i) => [...p, 'L', i]), ...b.R.map((p, i) => [...p, 'R', i])];
  const cur = all.find((p) => `${id}:${p[0]}:${p[4]}:${p[5]}` === state.bench.pin);

  const capCounts = {};
  for (const p of all) {
    for (const c of pinCapabilities(p)) {
      capCounts[c] = (capCounts[c] || 0) + 1;
    }
  }
  const availFilters = PIN_FILTERS.filter(([k]) => !k || capCounts[k] > 0);
  const activePinf = state.bench.pinf && capCounts[state.bench.pinf] ? state.bench.pinf : '';

  const art = (compact) => {
    const boardY = top ? 50 : 20;
    const boardH = n * 30 + 10;
    const boardCx = 240;
    const pillWidth = (nm) => Math.round(String(nm || '').length * 7.8 + 16);
    const usageOf = (nm, alias) =>
      usage[nm.toUpperCase()] || (alias ? usage[String(alias).toUpperCase()] : '') || '';
    const useWidth = (u) => (u ? Math.ceil(String(u).length * 7.0) : 0);
    const maxPillL = Math.max(58, ...b.L.map(([nm]) => pillWidth(nm)));
    const maxPillR = Math.max(58, ...b.R.map(([nm]) => pillWidth(nm)));
    const useXL = 125 - maxPillL - 12;
    const useXR = 355 + maxPillR + 12;
    const maxUseL = compact ? 0 : Math.max(0, ...b.L.map(([nm, , , alias]) => useWidth(usageOf(nm, alias))));
    const maxUseR = compact ? 0 : Math.max(0, ...b.R.map(([nm, , , alias]) => useWidth(usageOf(nm, alias))));
    const leftNeed = compact
      ? 125 - maxPillL - 8
      : maxUseL
      ? useXL - maxUseL - 10
      : 125 - maxPillL - 14;
    const rightNeed = compact
      ? 355 + maxPillR + 8
      : maxUseR
      ? useXR + maxUseR + 10
      : 355 + maxPillR + 14;
    const minHalf = compact ? 192 : 310;
    const half = Math.ceil(Math.max(minHalf, boardCx - leftNeed, rightNeed - boardCx));
    const vbX = boardCx - half;
    const vbW = half * 2;
    const leftEdge = vbX + 4;
    const rightEdge = vbX + vbW - 4;
    const pin = (side, i, [nm, k, desc, alias]) => {
      const y = (top ? 70 : 40) + i * 30;
      const x = side === 'L' ? 150 : 330;
      const key = `${id}:${nm}:${side}:${i}`;
      const on = state.bench.pin === key;
      const isMatch = activePinf ? pinCapabilities([nm, k, desc]).has(activePinf) : false;
      const u = usageOf(nm, alias);
      const rx = side === 'L' ? leftEdge : x - 14;
      const rw = side === 'L' ? x + 14 - leftEdge : rightEdge - (x - 14);
      const labelX = side === 'L' ? 118 : 362;
      const useX = side === 'L' ? useXL : useXR;
      const col = PK[k][0];
      const pillW = pillWidth(nm);
      const pillX = side === 'L' ? 125 - pillW : 355;
      return `<g class="bp${on ? ' on' : ''}${isMatch ? ' match' : ''}" data-pin="${esc(key)}" style="--pc:${col}" role="button" tabindex="0" aria-label="${esc(nm)}${
        u ? `: ${esc(u)}` : ''
      }">
        <rect class="bp-hit" x="${rx}" y="${y - 14}" width="${rw}" height="28" fill="transparent"/>
        <rect class="bp-pill" x="${pillX}" y="${y - 11}" width="${pillW}" height="22" rx="5"/>
        ${on ? `<circle class="bp-halo" cx="${x}" cy="${y}" r="12.5"/>` : ''}
        <circle class="bp-pad" cx="${x}" cy="${y}" r="8.5" fill="${on ? col : 'var(--raised)'}" stroke="${col}" stroke-width="2.2"/>
        ${on ? `<circle class="bp-core" cx="${x}" cy="${y}" r="3"/>` : ''}
        <text x="${labelX}" y="${y + 4}" text-anchor="${
        side === 'L' ? 'end' : 'start'
      }" class="bn">${esc(nm)}</text>
        ${
          u && !compact
            ? `<text x="${useX}" y="${y + 4}" text-anchor="${
                side === 'L' ? 'end' : 'start'
              }" class="bu">${esc(u)}</text>`
            : ''
        }
      </g>`;
    };
    const vb = `${vbX} 0 ${vbW} ${H}`;
    return `<svg viewBox="${vb}" class="board2 ${compact ? 'compact' : 'wide'}${activePinf ? ' filtering' : ''}" role="img" aria-label="${esc(
      b.title
    )} pinout">
      <rect x="130" y="${boardY}" width="220" height="${boardH}" rx="10" fill="var(--surface)" stroke="var(--ink-3)" stroke-width="1.4"/>
      ${
        b.usb
          ? `<rect x="210" y="${top ? 34 : n * 30 + 22}" width="60" height="26" rx="5" fill="var(--bg)" stroke="var(--ink-3)"/>
      <text x="240" y="${top ? 51 : n * 30 + 39}" text-anchor="middle" class="bu">USB</text>`
          : ''
      }
      ${b.L.map((p, i) => pin('L', i, p)).join('')}
      ${b.R.map((p, i) => pin('R', i, p)).join('')}
    </svg>`;
  };

  const used = all.filter((p) => usage[p[0]]);
  const pinFilterBar =
    availFilters.length > 1
      ? `<div class="pinf" role="group" aria-label="Filter pins by function">${availFilters
          .map(
            ([k, label]) =>
              `<button type="button" class="tag f" data-pinf="${esc(k)}" aria-pressed="${activePinf === k}">${esc(label)}${
                k ? `<span class="fc">${capCounts[k]}</span>` : ''
              }</button>`
          )
          .join('')}</div>`
      : '';
  const otherPins = b.other.length
    ? `<h3 class="tool-sub">Pads and pins not on the two edges</h3>
       <div class="lgroup pinlist">${b.other
         .map(
           (p) =>
             `<div class="li"><span class="pdot" style="border-color:${PK[p[1]][0]}"></span><span class="lt"><b class="mono">${esc(
               p[0]
             )}</b><span>${esc(PK[p[1]][1])} · ${esc(p[2])}</span></span></div>`
         )
         .join('')}</div>`
    : '';
  return `${boardSourceLine(spec)}${pinFilterBar}<figure class="pinout">
      <div class="pinout-art">${art(false)}${art(true)}</div>
      <figcaption class="legend2">${[...new Set(all.map((p) => p[1]))]
        .map((k) => `<span><i style="border-color:${PK[k][0]}"></i>${PK[k][1]}</span>`)
        .join('')}<span class="faint">Top view · chip facing up</span></figcaption>
    </figure>
    <div class="readout">${
      cur
        ? `<div class="ro-h"><b class="mono">${esc(cur[0])}</b><span class="dim">${PK[cur[1]][1]}</span></div>
           <p>${esc(cur[2])}</p>
           ${
             projName
               ? `<p>${
                   usage[cur[0]]
                     ? `In ${esc(projName)}: <b>${esc(usage[cur[0]])}</b>`
                     : `<span class="faint">Not used in ${esc(projName)}.</span>`
                 }</p>`
               : ''
           }`
        : '<span class="faint">Tap any pin on the board to see what it does.</span>'
    }</div>
    ${
      used.length
        ? `<h3 class="tool-sub">Used in ${esc(projName)}</h3>
           <div class="lgroup pinlist">${used
             .map(
               (p) =>
                 `<button type="button" class="li ${`${id}:${p[0]}:${p[4]}:${p[5]}` === state.bench.pin ? 'on' : ''}" data-pin="${esc(
                   `${id}:${p[0]}:${p[4]}:${p[5]}`
                 )}"><span class="pdot" style="border-color:${PK[p[1]][0]}"></span><span class="lt"><b class="mono">${esc(
                   p[0]
                 )}</b><span>${esc(usage[p[0]])}</span></span></button>`
             )
             .join('')}</div>`
        : ''
    }${otherPins}`;
}

function renderBreadboardTool() {
  const mini = (state.bench.bb || 'mini') === 'mini';
  const cols = mini ? 17 : 30;
  const P = 16;
  const x0 = 40;
  const rowsY = (r) => (mini ? 40 : 76) + (r < 5 ? r : r + 1.4) * P;
  const hot = state.bench.bbHot || '';

  let holes = '';
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < 10; r++) {
      const grp = `t${c}${r < 5 ? 'a' : 'f'}`;
      holes += `<rect class="hole ${hot === grp ? 'on' : ''}" data-bb="${grp}" x="${x0 + c * P - 4}" y="${
        rowsY(r) - 4
      }" width="8" height="8" rx="1.5"/>`;
    }
  }

  let rails = '';
  if (!mini) {
    [
      ['r1', 22, '+', 'var(--v5)'],
      ['r2', 38, '−', 'var(--ink-3)'],
      ['r3', 76 + 11.4 * P + 18, '+', 'var(--v5)'],
      ['r4', 76 + 11.4 * P + 34, '−', 'var(--ink-3)'],
    ].forEach(([id, y, sym, col]) => {
      rails += `<text x="${x0 - 22}" y="${y + 4}" class="bn" style="fill:${col}">${sym}</text>`;
      for (let c2 = 0; c2 < cols; c2++) {
        if (c2 % 6 === 5) continue;
        rails += `<rect class="hole ${hot === id ? 'on' : ''}" data-bb="${id}" x="${x0 + c2 * P - 4}" y="${
          y - 4
        }" width="8" height="8" rx="1.5"/>`;
      }
    });
  }

  const W = x0 + cols * P + 20;
  const H = mini ? 40 + 11.4 * P + 20 : 76 + 11.4 * P + 60;
  const lab =
    'abcdefghij'
      .split('')
      .map((ch, r) => `<text x="${x0 - 22}" y="${rowsY(r) + 4}" class="bu">${ch}</text>`)
      .join('') +
    Array.from({ length: cols }, (_, c) =>
      c % 5 === 0 || c === cols - 1
        ? `<text x="${x0 + c * P}" y="${(mini ? 40 : 76) - 14}" text-anchor="middle" class="bu">${c + 1}</text>`
        : ''
    ).join('');

  const msg = !hot
    ? 'Tap any hole.'
    : hot.startsWith('t')
    ? `Column ${parseInt(hot.slice(1), 10) + 1}, rows ${
        hot.endsWith('a') ? 'a–e' : 'f–j'
      } are joined. Anything plugged into these 5 holes is connected. The middle gap separates them from rows ${
        hot.endsWith('a') ? 'f–j' : 'a–e'
      }.`
    : 'This whole rail is joined along the board. Makers place the + and − rails differently: use the + and − marks and the red and blue lines printed on YOUR board. Some long boards split a rail in the middle: check with the multimeter (continuity beep).';

  return `<div class="ctl" style="margin-bottom:12px">
      <div class="tabs" role="group" aria-label="Board">
        <button type="button" data-bbk="mini" aria-pressed="${mini}">Mini · 170</button>
        <button type="button" data-bbk="half" aria-pressed="${!mini}">Half · 400</button>
      </div>
      <span class="faint">${
        mini
          ? '170-point board: 17 columns, no power rails.'
          : '400-point board: 30 columns, and power rails at the top and bottom.'
      }</span>
    </div>
    <div class="tool-fig"><svg viewBox="0 0 ${W} ${H}" class="bbsvg" role="img" aria-label="Breadboard">
      <rect x="${x0 - 34}" y="${mini ? 14 : 6}" width="${W - x0 + 26}" height="${H - (mini ? 20 : 12)}" rx="8" fill="var(--surface)" stroke="var(--ink-3)"/>
      <rect x="${x0 - 10}" y="${rowsY(4) + 8}" width="${cols * P + 4}" height="${P * 1.4 - 14}" rx="2" fill="var(--bg)"/>
      ${lab}${holes}${rails}
    </svg></div>
    <div class="readout">${msg}</div>`;
}

const BANDS = [
  ['black', '#111', 0],
  ['brown', '#7a4a21', 1],
  ['red', '#d6322c', 2],
  ['orange', '#f07a1a', 3],
  ['yellow', '#f2cf1d', 4],
  ['green', '#2e9a50', 5],
  ['blue', '#2f5bd3', 6],
  ['violet', '#7c4ddb', 7],
  ['grey', '#8a8c8f', 8],
  ['white', '#f4f4f2', 9],
];

const ohmFmt = (v) =>
  v >= 1e6 ? `${+(v / 1e6).toFixed(2)} MΩ` : v >= 1e3 ? `${+(v / 1e3).toFixed(2)} kΩ` : `${+v.toFixed(1)} Ω`;

// Multiplier band: the ten digit colours (×10^n), plus gold (×0.1) and silver (×0.01). Standard colour code.
const MULT = [...BANDS, ['gold', '#C9A441', -1], ['silver', '#B8BCC2', -2]];
// Tolerance band (standard colour code). Common: gold on 4-band, brown on 5-band resistors.
const TOL = [
  ['brown', '#7a4a21', '±1%'],
  ['red', '#d6322c', '±2%'],
  ['gold', '#C9A441', '±5%'],
  ['silver', '#B8BCC2', '±10%'],
];

function renderResistorTool() {
  const five = state.bench.resN === 5;
  const digits = five ? state.bench.res5.slice(0, 3) : state.bench.res.slice(0, 2);
  const m = five ? state.bench.res5[3] : state.bench.res[2];
  const tol = TOL[state.bench.resTol ?? (five ? 0 : 2)] || TOL[2];
  const base = digits.reduce((acc, d) => acc * 10 + BANDS[d][2], 0);
  const val = base * Math.pow(10, MULT[m][2]);
  // Presets as band indices: 4-band [d1, d2, mult], 5-band [d1, d2, d3, mult].
  const presets = [
    ['220 Ω', [2, 2, 1], [2, 2, 0, 1], 'Often used with an LED. Check the value with the LED resistor calculator.'],
    ['1 kΩ', [1, 0, 2], [1, 0, 0, 1], 'Voltage divider top (5 V → 3.3 V)'],
    ['2 kΩ', [2, 0, 2], [2, 0, 0, 1], 'Voltage divider bottom (5 V → 3.3 V)'],
    ['10 kΩ', [1, 0, 3], [1, 0, 0, 2], 'Pull-up / pull-down resistor'],
  ];
  const bandCols = five ? ['1st digit', '2nd digit', '3rd digit', 'Multiplier'] : ['1st digit', '2nd digit', 'Multiplier'];
  const cur = five ? state.bench.res5 : state.bench.res;
  const drawn = [...digits.map((d) => BANDS[d][1]), MULT[m][1]];

  return `<div class="tabs" role="group" aria-label="Number of bands" style="margin-bottom:10px">
      <button type="button" data-rbands="4" aria-pressed="${!five}">4 bands</button>
      <button type="button" data-rbands="5" aria-pressed="${five}">5 bands</button>
    </div>
    <p class="faint">Count the bands on your resistor first. Many metal film resistors have 5 bands. Read from the end where the bands sit closest together; the tolerance band is often a little apart. If you are not sure, measure the resistor with a multimeter (Ω).</p>
    <div class="tool-fig"><svg viewBox="0 0 420 90" class="ressvg" role="img" aria-label="${five ? 5 : 4}-band resistor">
      <line x1="0" y1="45" x2="420" y2="45" stroke="var(--ink-3)" stroke-width="4"/>
      <rect x="100" y="18" width="220" height="54" rx="26" fill="#D9C49A"/>
      ${drawn.map((c, i) => `<rect x="${(five ? 128 : 140) + i * (five ? 30 : 36)}" y="18" width="16" height="54" fill="${c}"/>`).join('')}
      <rect x="282" y="18" width="16" height="54" fill="${tol[1]}"/>
    </svg></div>
    <div class="bigval num">${ohmFmt(val)} <span class="faint" style="font-size:14px">${tol[2]}</span></div>
    <div class="rb">${bandCols
      .map((lab, bi) => {
        const isMult = bi === bandCols.length - 1;
        const opts = isMult ? MULT : BANDS;
        return `<div class="rcol"><span class="k">${lab}</span>${opts
          .map(
            ([nm, c], ci) =>
              `<button class="sw" type="button" data-band="${bi}:${ci}" aria-pressed="${cur[bi] === ci}"><i style="background:${c}"></i>${nm}</button>`
          )
          .join('')}</div>`;
      })
      .join('')}<div class="rcol"><span class="k">Tolerance</span>${TOL.map(
        ([nm, c, t], ti) =>
          `<button class="sw" type="button" data-rtol="${ti}" aria-pressed="${tol === TOL[ti]}"><i style="background:${c}"></i>${nm} ${t}</button>`
      ).join('')}</div></div>
    <h3 class="tool-sub">Common values</h3>
    <div class="lgroup">${presets
      .map(
        ([t, v4, v5, why]) =>
          `<button class="li" type="button" data-rpre="${(five ? v5 : v4).join(',')}"><span class="lt"><b class="num">${t}</b><span>${esc(
            why
          )}</span></span><span class="faint">Set bands</span></button>`
      )
      .join('')}</div>`;
}

// General multimeter guide. Dial layouts differ between meters, so the text names symbols and sockets,
// never positions or ranges of one model.
const DIAL = [
  ['off', 'OFF', 0, 'Turn it off when you finish. The battery lasts much longer.', '', ''],
  [
    'vdc',
    'V⎓',
    -60,
    'Measures DC voltage: batteries, USB, your 3.3 V and 5 V rails.',
    'Red lead in the V socket (often marked VΩ), black in COM. Touch red to the point, black to GND.',
    'If you choose ranges yourself, use the smallest range that is higher than the voltage you expect. An auto-ranging meter chooses the range itself.',
  ],
  [
    'vac',
    'V~',
    -100,
    'Measures AC voltage, like mains. You will not need it for these projects.',
    'Red in the V socket, black in COM.',
    'Do not measure mains yourself.',
  ],
  [
    'ohm',
    'Ω',
    40,
    'Measures resistance: check a resistor’s value.',
    'Red in the V/Ω socket, black in COM. Power must be OFF. Measure the resistor out of the circuit: other parts change the reading.',
    'Measuring a powered circuit gives wrong readings and can damage the meter.',
  ],
  [
    'cont',
    '·)))',
    75,
    'Beeps when two points connect: find broken wires, bad joints, or check a breadboard row.',
    'Red in the V/Ω socket, black in COM. Power must be OFF.',
    '',
  ],
  [
    'diode',
    '▸|',
    105,
    'Diode test: shows which way a diode or LED conducts. On many meters it shares a position with the beep; look for the diode symbol.',
    'Red in the V/Ω socket, black in COM. Power must be OFF. Touch the two legs, then swap the leads. In one direction the meter shows a voltage; in the other it shows OL. When it shows a voltage, the red lead touches the + side (anode).',
    '',
  ],
  [
    'adc',
    'A⎓',
    135,
    'Measures current: how much your circuit draws.',
    'Move the red lead to the A or mA socket. The meter goes IN the wire (the current flows through it), not across two points. If you do not know the current, start with the highest current socket and range.',
    'Each current socket has a maximum printed next to it; more can blow the meter’s fuse. Move the red lead back to the V socket afterwards: measuring voltage with the lead in a current socket makes a short circuit.',
  ],
  [
    'ncv',
    'NCV',
    170,
    'Beeps near a live mains wire without touching it. Not every meter has this.',
    'No leads needed.',
    'A silent NCV does not prove a wire is safe.',
  ],
];

const DTASKS = [
  ['Is my 3.3 V rail really 3.3 V?', 'vdc'],
  ['Is this battery charged?', 'vdc'],
  ['What value is this resistor?', 'ohm'],
  ['Is this wire or joint broken?', 'cont'],
  ['Which way round is this diode or LED?', 'diode'],
  ['How much current does my circuit draw?', 'adc'],
];

export function updateDmmDialInPlace(dialId, dtask) {
  const cur = DIAL.find((d) => d[0] === dialId) || DIAL[1];
  const ptr = document.querySelector('.dialsvg .ptr');
  if (!ptr) return false;
  ptr.style.transform = `rotate(${cur[2]}deg)`;
  document.querySelectorAll('.dialsvg .dpos').forEach((g) => {
    const on = g.dataset.dial === cur[0];
    const c = g.querySelector('circle');
    const t = g.querySelector('text');
    if (c) c.setAttribute('fill', on ? 'var(--ink)' : 'transparent');
    if (t) t.style.fill = on ? 'var(--bg)' : 'var(--ink)';
  });
  document.querySelectorAll('.dmm-side [data-dtask]').forEach((b) => {
    const on = dtask !== null && Number(b.dataset.dtask) === dtask;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
  const ro = document.querySelector('.tool .readout');
  if (ro) {
    ro.innerHTML = `<div><b>${cur[1]}</b> <span class="dim">${esc(cur[3])}</span></div>
      ${cur[4] ? `<p>${esc(cur[4])}</p>` : ''}
      ${cur[5] ? `<p class="warnline"><span class="sev danger">!</span><span>${esc(cur[5])}</span></p>` : ''}`;
  }
  return true;
}

function renderDmmTool() {
  const cur = DIAL.find((d) => d[0] === (state.bench.dial || 'vdc')) || DIAL[1];
  return `<div class="dmm">
      <div class="tool-fig"><svg viewBox="0 0 260 260" class="dialsvg" role="img" aria-label="Multimeter dial">
        <circle cx="130" cy="130" r="118" fill="var(--surface)" stroke="var(--ink-3)"/>
        <circle cx="130" cy="130" r="46" fill="var(--raised)" stroke="var(--ink-3)" stroke-width="1.5"/>
        ${DIAL.map(([id, lab, ang]) => {
          const rad = ((ang - 90) * Math.PI) / 180;
          const x = 130 + Math.cos(rad) * 88;
          const y = 130 + Math.sin(rad) * 88;
          return `<g class="dpos" data-dial="${id}" role="button" tabindex="0">
            <circle cx="${x}" cy="${y}" r="20" fill="${cur[0] === id ? 'var(--ink)' : 'transparent'}"/>
            <text x="${x}" y="${y + 4}" text-anchor="middle" class="dl" style="fill:${
            cur[0] === id ? 'var(--bg)' : 'var(--ink)'
          }">${lab}</text>
          </g>`;
        }).join('')}
        <g class="ptr" style="transform:rotate(${cur[2]}deg);transform-origin:130px 130px">
          <rect x="125" y="62" width="10" height="70" rx="5" fill="var(--ink)"/>
        </g>
      </svg></div>
      <div class="dmm-side">
        <h3 class="tool-sub" style="margin-top:0">What do you want to check?</h3>
        <div class="lgroup">${DTASKS.map(
          ([t, d], i) =>
            `<button type="button" class="li ${state.bench.dtask === i ? 'on' : ''}" ${
              state.bench.dtask === i ? 'aria-current="true"' : ''
            } data-dial="${d}" data-dtask="${i}"><span class="lt"><b>${esc(t)}</b></span></button>`
        ).join('')}</div>
      </div>
    </div>
    <p class="faint dmm-note">Your meter’s dial can look different. Find the same symbol on your meter, not the same position.</p>
    <div class="readout">
      <div><b>${cur[1]}</b> <span class="dim">${esc(cur[3])}</span></div>
      ${cur[4] ? `<p>${esc(cur[4])}</p>` : ''}
      ${cur[5] ? `<p class="warnline"><span class="sev danger">!</span><span>${esc(cur[5])}</span></p>` : ''}
    </div>`;
}

const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const nextE12 = (r) => {
  const d = Math.pow(10, Math.floor(Math.log10(r)));
  for (const e of E12) if (e * d >= r - 1e-9) return e * d;
  return 10 * d;
};

const numIn = (id, label, val, unit, step = 'any') =>
  `<label class="fld"><span>${esc(label)}</span><span class="inu"><input id="${id}" type="number" inputmode="decimal" step="${step}" value="${esc(
    val
  )}" data-calc="${id}"><em>${esc(unit)}</em></span></label>`;

export function computeCalcOutputs(id) {
  const c = state.bench.calc;
  if (id === 'led') {
    const r = Math.max(0, (c.ledV - c.ledVf) / Math.max(0.0001, c.ledI / 1000));
    const e = r > 0 ? nextE12(r) : 0;
    // Real current and power with the chosen standard resistor (not the target current).
    const iReal = e > 0 ? (c.ledV - c.ledVf) / e : 0;
    const p = iReal * iReal * e * 1000;
    // Keep at least 2x margin on the resistor's power rating.
    const rating = [
      [125, '1/4 W'],
      [250, '1/2 W'],
      [500, '1 W'],
    ].find(([lim]) => p <= lim / 2);
    const ratingText = rating
      ? `A ${rating[1]} resistor or bigger is enough (at least 2× margin).`
      : 'This is a lot of power for a small resistor. Lower the current or ask for help.';
    return [
      r > 0 ? ohmFmt(e) : '—',
      r > 0
        ? `Exact: ${ohmFmt(r)}. Use the next standard value up: ${ohmFmt(e)}. The LED then gets about ${(iReal * 1000).toFixed(
            1
          )} mA, and the resistor turns ${p.toFixed(0)} mW into heat. ${ratingText} Check that this current is below the maximum in your LED's datasheet.`
        : 'The supply must be higher than the LED voltage.',
    ];
  }
  if (id === 'div') {
    const denom = Number(c.dR1) + Number(c.dR2);
    const v = denom > 0 ? (Number(c.dVin) * Number(c.dR2)) / denom : 0;
    const safe = v <= 3.3;
    return [
      `${v.toFixed(2)} V`,
      safe
        ? '<span class="sev ok">✓</span> At or below 3.3 V. Check the maximum pin voltage in your board\'s datasheet.'
        : '<span class="sev danger">!</span> Above 3.3 V: this can be too high for a 3.3 V pin. Make R2 smaller or R1 bigger, and check the maximum pin voltage in your board\'s datasheet.',
    ];
  }
  if (id === 'ohm') {
    const sol = c.oSolve;
    const V = sol === 'V' ? (c.oI / 1000) * c.oR : c.oV;
    const I = sol === 'I' ? (c.oV / Math.max(0.0001, c.oR)) * 1000 : c.oI;
    const R = sol === 'R' ? c.oV / Math.max(0.000001, c.oI / 1000) : c.oR;
    return [
      sol === 'V' ? `${V.toFixed(2)} V` : sol === 'I' ? `${I.toFixed(1)} mA` : ohmFmt(R),
      `Power: ${(V * I).toFixed(0)} mW.`,
    ];
  }
  if (id === 'batt') {
    const h = (c.bCap / Math.max(0.0001, c.bMa)) * 0.85;
    return [
      h >= 48 ? `${(h / 24).toFixed(1)} days` : `${h.toFixed(1)} hours`,
      'Capacity ÷ current × 0.85. This is an estimate: an old battery, cold, and the voltage at which your board stops make the real time shorter.',
    ];
  }
  return ['—', ''];
}

function renderCalcTool(id) {
  const c = state.bench.calc;
  const [out1, out2] = computeCalcOutputs(id);

  if (id === 'led') {
    return `<div class="calc2">${numIn('ledV', 'Supply', c.ledV, 'V')}${numIn(
      'ledVf',
      'LED forward voltage',
      c.ledVf,
      'V'
    )}${numIn('ledI', 'Current', c.ledI, 'mA')}</div>
      <div class="ef tfield"><span>LED colour</span><div class="tabs" role="group" aria-label="LED colour">${[
        // Low end of typical ranges (red/yellow/green about 1.6–2.4 V, blue/white about 2.8–4.0 V):
        // a lower value gives a bigger resistor, so the real current is at or below the target.
        ['Red / yellow / green', 1.6],
        ['Blue / white', 2.8],
      ]
        .map(([t, v]) => `<button type="button" data-cset="ledVf:${v}" aria-pressed="${Number(c.ledVf) === v}">${t}</button>`)
        .join('')}</div></div>
      <p class="faint">The colour buttons fill in the low end of the typical forward voltage. Then the real current is at or below your target, and the LED can only be a little dimmer. Use the value and the maximum current from your LED's datasheet when you have them.</p>
      <div class="bigval num" id="calcOut">${out1}</div>
      <p class="dim" id="calcOut2">${out2}</p>`;
  }
  if (id === 'div') {
    return `<div class="calc2">${numIn('dVin', 'Voltage in', c.dVin, 'V')}${numIn(
      'dR1',
      'R1 (top)',
      c.dR1,
      'Ω',
      100
    )}${numIn('dR2', 'R2 (bottom)', c.dR2, 'Ω', 100)}</div>
      <div class="chips" style="margin:12px 0 4px">
        <span class="k">Presets</span>
        <button class="tag f" type="button" data-cset="dVin:5,dR1:1000,dR2:2000">5 V signal → 3.3 V MCU</button>
        <button class="tag f" type="button" data-cset="dVin:4.2,dR1:100000,dR2:100000">1S Li-Po sense (4.2 V → 2.1 V)</button>
      </div>
      <div class="bigval num" id="calcOut">${out1}</div>
      <p class="dim" id="calcOut2">${out2}</p>`;
  }
  if (id === 'ohm') {
    const sol = c.oSolve;
    return `<div class="tabs" role="group" aria-label="Solve for" style="margin-bottom:12px">${[
      ['V', 'Volts'],
      ['I', 'Amps'],
      ['R', 'Ohms'],
    ]
      .map(([k2, t]) => `<button type="button" data-osolve="${k2}" aria-pressed="${sol === k2}">Find ${t.toLowerCase()}</button>`)
      .join('')}</div>
      <div class="calc2">${sol !== 'V' ? numIn('oV', 'Voltage', c.oV, 'V') : ''}${
      sol !== 'I' ? numIn('oI', 'Current', c.oI, 'mA') : ''
    }${sol !== 'R' ? numIn('oR', 'Resistance', c.oR, 'Ω') : ''}</div>
      <div class="bigval num" id="calcOut">${out1}</div>
      <p class="dim" id="calcOut2">${out2}</p>`;
  }
  if (id === 'batt') {
    return `<div class="calc2">${numIn('bCap', 'Battery', c.bCap, 'mAh')}${numIn(
      'bMa',
      'Average current',
      c.bMa,
      'mA'
    )}</div>
      <p class="faint">Use the current that you measured (Bench → Multimeter dial → current), or the values in your parts' datasheets. Sleep currents differ a lot between boards.</p>
      <div class="bigval num" id="calcOut">${out1}</div>
      <p class="dim" id="calcOut2">${out2}</p>`;
  }
  return '';
}

function renderQrLabelsTool() {
  const byBin = new Map();
  for (const p of state.parts || []) {
    const bin = (p.location || '').trim();
    if (!bin) continue;
    if (!byBin.has(bin)) byBin.set(bin, []);
    byBin.get(bin).push(p.name);
  }
  for (const extra of state.bench.qrExtra || []) {
    if (extra && !byBin.has(extra)) byBin.set(extra, []);
  }
  const bins = [...byBin.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  const origin = location.origin;

  return `<div class="qr-bar">
      <form data-qrform style="display:flex;gap:8px;align-items:center">
        <input class="ei" name="bin" placeholder="Add label, e.g. A1" autocomplete="off" aria-label="New bin label">
        <button class="btn" type="submit">+ Add label</button>
      </form>
      <span style="flex:1"></span>
      <button class="btn ink" type="button" data-print-qr ${bins.length ? '' : 'disabled'}>Print labels</button>
    </div>
    ${
      bins.length
        ? `<div class="qrgrid">${bins
            .map(([bin, names]) => {
              const targetUrl = `${origin}/?bin=${encodeURIComponent(bin)}`;
              const qrSrc = `/api/qr?text=${encodeURIComponent(targetUrl)}`;
              return `<div class="qrcard">
                <div class="qrbox"><img src="${qrSrc}" alt="QR code for bin ${esc(bin)}" loading="lazy"></div>
                <div class="qrmeta">
                  <span class="k">Bin</span>
                  <span class="qrbin">${esc(bin)}</span>
                  <span class="qrsub">${
                    names.length ? `${names.length} part${names.length === 1 ? '' : 's'}` : 'Empty bin'
                  }</span>
                  ${names.length ? `<span class="qrsub faint">${esc(names.slice(0, 2).join(', '))}</span>` : ''}
                </div>
              </div>`;
            })
            .join('')}</div>`
        : `<div class="map-empty">
            <p>None of your parts have a bin assigned yet. Add a bin name above to preview a label, or assign bins to parts in Inventory.</p>
          </div>`
    }`;
}

export function renderBenchView() {
  const catalog = buildToolCatalog();
  const keys = Object.keys(catalog);
  const id = catalog[state.bench.tool] ? state.bench.tool : keys[0];
  state.bench.tool = id;
  const tl = catalog[id];

  const groups = ['Library', 'Boards', 'Guides', 'Calculators', 'Labels'];
  const nav = `<nav class="tools2" aria-label="Tools">${groups
    .map((g) => {
      const entries = Object.entries(catalog).filter(([, t]) => t.g === g);
      if (!entries.length) return '';
      return `<div class="sh"><h2>${esc(g)}</h2></div>
        <div class="lgroup">${entries
          .map(
            ([k, t]) =>
              `<button type="button" class="tl li ${k === id ? 'on' : ''}" ${
                k === id ? 'aria-current="true"' : ''
              } data-tool="${esc(k)}"><span class="lt"><b>${esc(t.t)}</b></span>${
                t.tag ? `<span class="faint">${esc(t.tag)}</span>` : ''
              }</button>`
          )
          .join('')}</div>`;
    })
    .join('')}</nav>`;

  let body = '';
  if (id === 'models') body = '<component-library></component-library>';
  else if (tl.g === 'Boards') body = renderBoardTool(id, tl);
  else if (id === 'bb') body = renderBreadboardTool();
  else if (id === 'res') body = renderResistorTool();
  else if (id === 'dmm') body = renderDmmTool();
  else if (id === 'qr') body = renderQrLabelsTool();
  else body = renderCalcTool(id);

  const secItems = Object.entries(catalog).map(([k, t]) => [k, t.t, t.g]);

  return `<div class="screen full"><div class="work">
    <div class="pagehead">
      <div class="ph-title">
        <h1>Bench</h1>
        <span class="sub">${isGuest() ? 'Boards, guides and calculators' : 'Boards, guides, calculators and bin labels'}</span>
      </div>
    </div>
    ${secBarHtml('bench', secItems, id)}
    <div class="bench3">
      ${nav}
      <section class="tool">
        <div class="tool-h">
          <h2>${esc(tl.t)}</h2>
          <p class="dim">${esc(tl.d)}</p>
        </div>
        ${body}
      </section>
    </div>
  </div></div>`;
}
