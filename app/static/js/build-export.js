// Client-side PNG, PDF, and Markdown export for 6-phase safe Physical Build guides.
// Consumes the shared build-guide.js engine and reuses font/PDF helpers from map-export.js.
import { esc, sevGlyph, toast, plainWarningText } from './state.js';
import { warningsOfProject } from './rules.js';
import {
  buildSafeGuide,
  describeWireStep,
  kindLabelOfNet,
} from './build-guide.js';
import {
  currentPalette,
  getEmbeddedFontCss,
  wrapLines,
  slugify,
  renderSvgToCanvas,
  buildPdfBlobFromCanvases,
  triggerDownload,
} from './map-export.js';

function netWarningsData(proj, netId) {
  return warningsOfProject(proj)
    .filter((w) => w.sev !== 'ok' && (w.on.nets || []).includes(netId))
    .map((w) => ({
      sev: w.sev,
      done: w.src === 'assistant' && Boolean(w.is_done),
      text: plainWarningText(w.t),
    }));
}

function appendMarkdownNets(lines, proj, nets, startNum) {
  let num = startNum;
  for (const n of nets) {
    const desc = describeWireStep(proj, n);
    const mark = n.wired ? 'x' : ' ';
    const kind = kindLabelOfNet(n);
    const stopText = desc.wires.map((wire) => wire
      .map((s) => {
        const pinPart = s.pin ? ` \`${s.pin}\`` : '';
        const binPart = s.bin ? ` _(bin ${s.bin})_` : '';
        const missPart = s.missing ? ' **(missing part)**' : '';
        return `**${s.name}**${pinPart}${binPart}${missPart}`;
      })
      .join(' → ')).join(' / New wire: ');
    lines.push(`${num}. [${mark}] **${n.name}** (${kind}) — ${stopText}`);
    lines.push(`   - *Action:* ${desc.action}`);
    for (const t of desc.tips) {
      const label = t.sev === 'danger' ? 'WARNING' : t.sev === 'check' ? 'Check' : 'Tip';
      lines.push(`   - **${label}:** ${t.text}`);
    }
    for (const w of netWarningsData(proj, n.id)) {
      const tag = w.sev === 'danger' ? 'WARNING' : 'Check';
      lines.push(`   - **${tag}:** ${w.text}`);
    }
    num += 1;
  }
  return num;
}

export function buildStepsMarkdown(proj) {
  const guide = buildSafeGuide(proj);
  const total = guide.orderedNets.length;
  const done = guide.orderedNets.filter((n) => Boolean(n.wired)).length;
  const dateStr = new Date().toISOString().slice(0, 10);

  const lines = [];
  lines.push(`# ${proj.name || 'Project'} — Safe Physical Build Guide`);
  lines.push('');
  if (proj.description) {
    lines.push(proj.description.trim());
    lines.push('');
  }
  lines.push(`- **Progress:** ${done}/${total} wires connected`);
  lines.push(`- **Exported:** ${dateStr}`);
  lines.push('- **Safe build order:** Power OFF → Ground (GND) → Signals → Power rails → Pre-power checks → Connect power LAST');
  lines.push('');

  // Phase 1: Prep (Power OFF)
  lines.push('## 1. Before You Start (Power OFF)');
  lines.push('');
  for (const s of guide.prepSteps) {
    lines.push(`- [ ] ${s}`);
  }
  lines.push('');
  if (guide.solder.parts.length) {
    lines.push(`### Solder the pin headers first: ${guide.solder.parts.join(', ')}`);
    lines.push('');
    for (const s of guide.solder.steps) lines.push(`- [ ] ${s}`);
    lines.push('');
  }
  if (guide.pads.pads.length) {
    lines.push(`### Solder wires to small pads: ${guide.pads.pads.map((p) => `${p.pin} on ${p.part}`).join(', ')}`);
    lines.push('');
    for (const s of guide.pads.steps) lines.push(`- [ ] ${s}`);
    lines.push('');
  }

  // Phase 2: Ground (GND)
  lines.push('## 2. Ground (GND) Connections');
  lines.push('');
  if (guide.explicitGroundNets.length) {
    appendMarkdownNets(lines, proj, guide.explicitGroundNets, 1);
  } else if (guide.autoGroundSteps.length) {
    lines.push('Ground (`GND`) is the shared return path for electricity. These ground wires are **auto-suggested** because this project does not have saved `GND` nets yet — verify every printed `GND` label on your physical boards.');
    lines.push('');
    for (const g of guide.autoGroundSteps) {
      const prefix = g.warn ? '**IMPORTANT:** ' : '';
      lines.push(`- [ ] **${g.from}** → **${g.to}** — ${prefix}${g.note}`);
    }
  } else {
    lines.push('- [ ] Stop. Check the ground wires against each part’s pin list. Keep separate ground paths apart.');
  }
  lines.push('');

  // Phase 3: Signal, Sensor, Display & Button Wires
  let wireNum = 1;
  if (guide.signalNets.length) {
    lines.push('## 3. Signal, Sensor, Display, and Button Wires (Power OFF)');
    lines.push('');
    wireNum = appendMarkdownNets(lines, proj, guide.signalNets, wireNum);
    lines.push('');
  }

  // Phase 4: Power Distribution Rails
  if (guide.railNets.length) {
    lines.push('## 4. Power Distribution Rails (Still Unpowered)');
    lines.push('');
    wireNum = appendMarkdownNets(lines, proj, guide.railNets, wireNum);
    lines.push('');
  }

  // Phase 5: Pre-power Safety & Physical Checks
  lines.push('## 5. Before You Power On (Safety & Physical Checks)');
  lines.push('');
  for (const c of guide.projectChecks) {
    const mark = c.done ? 'x' : ' ';
    const tag = c.sev === 'danger' ? 'WARNING' : 'Check';
    lines.push(`- [${mark}] **${tag}:** ${c.text} ${c.detail}`);
  }
  for (const r of guide.reminders) {
    const tag = r.sev === 'danger' ? 'WARNING' : r.sev === 'check' ? 'Check' : 'Note';
    lines.push(`- [ ] **${tag} — ${r.title}:** ${r.body}`);
  }
  lines.push('');

  // Phase 6: Connect Power / Battery LAST
  lines.push('## 6. Connect Power / Battery LAST');
  lines.push('');
  if (guide.powerStop) {
    lines.push(`**STOP. ${guide.powerStop}**`);
  } else if (guide.powerNets.length) {
    appendMarkdownNets(lines, proj, guide.powerNets, wireNum);
  } else {
    lines.push('- [ ] After you finish all checks in Step 5, plug the USB cable into the microcontroller to turn on power.');
  }
  if (!guide.powerStop && guide.upload.steps.length) {
    lines.push('');
    lines.push('## Upload your program');
    lines.push('');
    guide.upload.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Render the 6-phase Safe Physical Build Guide into SVG markup starting at (x, y).
 * Shared by both standalone Build Steps sheets and combined Map + Build Steps PNGs.
 */
export function buildStepsSectionSvg(proj, pal, { x, y, width, showHeading = true }) {
  const guide = buildSafeGuide(proj);
  const nets = guide.orderedNets;
  if (!nets.length) return { svg: '', height: 0 };

  let curY = y;
  const out = [];

  if (showHeading) {
    const done = nets.filter((n) => Boolean(n.wired)).length;
    out.push(`<text class="bs-sec" x="${x}" y="${curY}">Safe physical build guide (power OFF until Step 6)</text>`);
    out.push(
      `<text class="bs-stamp" x="${x + width}" y="${curY}">${done}/${nets.length} wires connected</text>`
    );
    curY += 16;
  }

  const rowPadX = 12;
  const rowPadY = 9;
  const rowGap = 7;
  const chkSize = 14;
  const textX = x + rowPadX + chkSize + 10;
  const availW = width - (textX - x) - rowPadX;
  const maxCharsConn = Math.max(36, Math.floor(availW / 6.7));
  const maxCharsWarn = Math.max(34, Math.floor((availW - 22) / 6.6));
  const maxCharsBox = Math.max(44, Math.floor((width - 36) / 6.5));

  const renderPhaseTitle = (title) => {
    curY += 4;
    out.push(`<text class="bs-phase" x="${x}" y="${curY + 11}">${esc(title)}</text>`);
    curY += 18;
  };

  const renderBulletCard = (items, borderCol = pal.line) => {
    const wrapped = items.map((it) => ({
      warn: Boolean(it.warn),
      lines: wrapLines(it.text, maxCharsBox, Infinity),
    }));
    const bodyH = wrapped.reduce((acc, w) => acc + w.lines.length * 15 + 5, 0);
    const cardH = rowPadY * 2 + Math.max(16, bodyH - 5);
    out.push(
      `<rect x="${x}" y="${curY}" width="${width}" height="${cardH}" rx="6" fill="${pal.raised}" stroke="${borderCol}" stroke-width="1"/>`
    );
    let ly = curY + rowPadY + 11;
    wrapped.forEach((w) => {
      out.push(`<circle cx="${x + 16}" cy="${ly - 3.5}" r="2.5" fill="${w.warn ? pal.danger : pal.ink3}"/>`);
      w.lines.forEach((ln) => {
        out.push(`<text class="bs-note${w.warn ? ' warn' : ''}" x="${x + 25}" y="${ly}">${esc(ln)}</text>`);
        ly += 15;
      });
      ly += 5;
    });
    curY += cardH + rowGap;
  };

  let wireNum = 1;
  const renderNetCards = (list) => {
    list.forEach((n) => {
      const desc = describeWireStep(proj, n);
      const kind = n.kind || 'sig';
      const col = pal[kind] || pal.sig;
      const wired = Boolean(n.wired);
      const kindLbl = kindLabelOfNet(n);
      const stopStr = desc.wires.map((wire) => wire
        .map((s) => `${s.name}${s.pin ? ` [${s.pin}]` : ''}${s.bin ? ` (bin ${s.bin})` : ''}${s.missing ? ' [MISSING]' : ''}`)
        .join('  →  ')).join(' / New wire: ');
      const connLines = wrapLines(stopStr, maxCharsConn, Infinity);

      // Combine wire warnings and high-priority (danger/check) beginner tips
      const alerts = [
        ...netWarningsData(proj, n.id).map((w) => ({ sev: w.sev, text: w.text })),
        ...desc.tips.filter((t) => t.sev !== 'info').map((t) => ({ sev: t.sev, text: t.text })),
      ];
      const warnRows = alerts.map((w) => ({
        ...w,
        lines: wrapLines(w.text, maxCharsWarn, 2),
      }));

      const topH = 18;
      const connH = connLines.length * 16;
      const warnH = warnRows.reduce((acc, wr) => acc + 5 + wr.lines.length * 15, 0);
      const cardH = rowPadY * 2 + topH + 3 + connH + warnH;

      const borderCol = wired ? pal.ok : desc.phase === 'power' ? pal.check : pal.line;
      out.push(
        `<rect x="${x}" y="${curY}" width="${width}" height="${cardH}" rx="6" fill="${pal.raised}" stroke="${borderCol}" stroke-width="1"/>`
      );

      // Checkbox
      const chkX = x + rowPadX;
      const chkY = curY + rowPadY + 1;
      out.push(
        `<rect x="${chkX}" y="${chkY}" width="${chkSize}" height="${chkSize}" rx="3" fill="${
          wired ? pal.ok : pal.surface
        }" stroke="${wired ? pal.ok : pal.ink3}" stroke-width="1.2"/>`
      );
      if (wired) {
        out.push(
          `<path d="M${chkX + 3.2} ${chkY + 7.2} L${chkX + 6} ${chkY + 10.2} L${chkX + 11} ${
            chkY + 4.2
          }" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
        );
      }

      const titleY = curY + rowPadY + 12;
      out.push(
        `<text class="bs-title${wired ? ' done' : ''}" x="${textX}" y="${titleY}">${esc(`${wireNum}. ${n.name}`)}</text>`
      );

      const pillW = Math.max(54, kindLbl.length * 6.8 + 22);
      const pillX = x + width - rowPadX - pillW;
      const pillY = curY + rowPadY - 1;
      out.push(
        `<rect x="${pillX}" y="${pillY}" width="${pillW}" height="18" rx="4" fill="${pal.hair}"/>` +
          `<circle cx="${pillX + 10}" cy="${pillY + 9}" r="3.8" fill="${col}"/>` +
          `<text class="bs-kind" x="${pillX + 18}" y="${pillY + 12.5}">${esc(kindLbl)}</text>`
      );

      let lineY = curY + rowPadY + topH + 13;
      connLines.forEach((ln) => {
        out.push(`<text class="bs-conn" x="${textX}" y="${lineY}">${esc(ln)}</text>`);
        lineY += 16;
      });

      warnRows.forEach((wr) => {
        lineY += 4;
        const wCol = wr.sev === 'danger' ? pal.danger : pal.check;
        const wFg = wr.sev === 'check' ? '#1a1400' : '#ffffff';
        const glyph = sevGlyph(wr.sev, false);
        out.push(
          `<circle cx="${textX + 6.5}" cy="${lineY - 4}" r="6.5" fill="${wCol}"/>` +
            `<text class="bs-sev" x="${textX + 6.5}" y="${lineY - 3.5}" fill="${wFg}">${esc(glyph)}</text>`
        );
        wr.lines.forEach((wln, wi) => {
          out.push(`<text class="bs-warn" x="${textX + 19}" y="${lineY + wi * 15}">${esc(wln)}</text>`);
        });
        lineY += (wr.lines.length - 1) * 15 + 15;
      });

      curY += cardH + rowGap;
      wireNum += 1;
    });
  };

  // Phase 1: Prep (Power OFF)
  renderPhaseTitle('1. Before you start (Power OFF)');
  renderBulletCard(guide.prepSteps.map((text) => ({ text, warn: false })));
  if (guide.solder.parts.length) {
    renderPhaseTitle(`Solder the pin headers first: ${guide.solder.parts.join(', ')}`);
    renderBulletCard(guide.solder.steps.map((text) => ({ text, warn: false })));
  }
  if (guide.pads.pads.length) {
    renderPhaseTitle(`Solder wires to small pads: ${guide.pads.pads.map((p) => `${p.pin} on ${p.part}`).join(', ')}`);
    renderBulletCard(guide.pads.steps.map((text) => ({ text, warn: false })));
  }

  // Phase 2: Ground (GND)
  renderPhaseTitle('2. Ground (GND) connections');
  if (guide.explicitGroundNets.length) {
    renderNetCards(guide.explicitGroundNets);
  } else if (guide.autoGroundSteps.length) {
    renderBulletCard(
      guide.autoGroundSteps.map((g) => ({
        text: `${g.from} → ${g.to} (${g.note})`,
        warn: g.warn,
      }))
    );
  }

  // Phase 3: Signal, Sensor, Display & Button wires
  if (guide.signalNets.length) {
    renderPhaseTitle('3. Signal, sensor, display, and button wires (Power OFF)');
    renderNetCards(guide.signalNets);
  }

  // Phase 4: Power rails
  if (guide.railNets.length) {
    renderPhaseTitle('4. Power distribution rails (still unpowered)');
    renderNetCards(guide.railNets);
  }

  // Phase 5: Pre-power safety & physical checks
  renderPhaseTitle('5. Before you power on (safety and physical checks)');
  const preItems = [
    ...guide.projectChecks.map((c) => ({ text: [c.text, c.detail].join(' '), warn: c.sev === 'danger' })),
    ...guide.reminders.map((r) => ({ text: `${r.title}: ${r.body}`, warn: r.sev === 'danger' })),
  ];
  renderBulletCard(preItems, preItems.some((i) => i.warn) ? pal.danger : pal.check);

  // Phase 6: Connect power / battery LAST
  renderPhaseTitle('6. Connect power / battery LAST');
  if (guide.powerStop) {
    renderBulletCard([{ text: guide.powerStop, warn: true }], pal.danger);
  } else if (guide.powerNets.length) {
    renderNetCards(guide.powerNets);
  } else {
    renderBulletCard([
      {
        text: 'After you finish all checks in Step 5, plug the USB cable into the microcontroller to turn on power.',
        warn: false,
      },
    ]);
  }
  if (!guide.powerStop && guide.upload.steps.length) {
    renderPhaseTitle('Upload your program');
    renderBulletCard(guide.upload.steps.map((text, i) => ({ text: `${i + 1}. ${text}`, warn: false })));
  }

  return { svg: out.join('\n  '), height: curY - y - rowGap };
}

export function buildStepsSvgCss(pal) {
  return `
.bs-sec { font-family: ${pal.sans}; font-size: 12px; font-weight: ${pal.wStrong}; fill: ${pal.ink2}; }
.bs-phase { font-family: ${pal.sans}; font-size: 12px; font-weight: ${pal.wStrong}; fill: ${pal.ink}; }
.bs-stamp { font-family: ${pal.mono}; font-size: 11px; font-weight: 500; fill: ${pal.ink3}; text-anchor: end; }
.bs-title { font-family: ${pal.sans}; font-size: 13px; font-weight: ${pal.wStrong}; fill: ${pal.ink}; }
.bs-title.done { fill: ${pal.ink3}; text-decoration: line-through; }
.bs-kind { font-family: ${pal.mono}; font-size: 10.5px; font-weight: 600; fill: ${pal.ink2}; }
.bs-conn { font-family: ${pal.mono}; font-size: 11.5px; font-weight: 500; fill: ${pal.ink2}; }
.bs-note { font-family: ${pal.sans}; font-size: 11.5px; font-weight: ${pal.wBody}; fill: ${pal.ink2}; }
.bs-note.warn { fill: ${pal.ink}; font-weight: ${pal.wMid}; }
.bs-warn { font-family: ${pal.sans}; font-size: 11.5px; font-weight: ${pal.wMid}; fill: ${pal.ink}; }
.bs-sev { font-family: ${pal.mono}; font-size: 9.5px; font-weight: 700; text-anchor: middle; dominant-baseline: central; }
`;
}

export async function buildStepsSheetSvg(proj, { forceLight = false } = {}) {
  const nets = proj?.nets || [];
  if (!nets.length) return null;

  const pal = currentPalette(forceLight);
  const fontCss = await getEmbeddedFontCss();

  const pad = 28;
  const innerW = 740;
  const sheetW = innerW + pad * 2;
  const descLines = proj.description ? wrapLines(proj.description, Math.floor((innerW - 140) / 7.2), 2) : [];
  const headerH = 26 + (descLines.length ? 8 + descLines.length * 17 : 0) + 18;
  const curY = pad + headerH;

  const stepsBlock = buildStepsSectionSvg(proj, pal, {
    x: pad,
    y: curY,
    width: innerW,
    showHeading: true,
  });

  const sheetH = curY + stepsBlock.height + pad;
  const dateStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const descSvg = descLines
    .map((ln, i) => `<text class="sh-sub" x="${pad}" y="${pad + 39 + i * 17}">${esc(ln)}</text>`)
    .join('');

  const css = `
${fontCss}
.sh-title { font-family: ${pal.sans}; font-size: 20px; font-weight: ${pal.wStrong}; fill: ${pal.ink}; }
.sh-sub { font-family: ${pal.sans}; font-size: 12.5px; font-weight: ${pal.wBody}; fill: ${pal.ink2}; }
.sh-stamp { font-family: ${pal.mono}; font-size: 11px; font-weight: 500; fill: ${pal.ink3}; text-anchor: end; }
${buildStepsSvgCss(pal)}
`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}">
  <defs>
    <style><![CDATA[${css}]]></style>
  </defs>
  <rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="${pal.outerBg}"/>
  <text class="sh-title" x="${pad}" y="${pad + 18}">${esc(proj.name)}</text>
  <text class="sh-stamp" x="${sheetW - pad}" y="${pad + 17}">Pinbin · Safe build guide · ${esc(dateStr)}</text>
  ${descSvg}
  ${stepsBlock.svg}
</svg>`;

  return { svg, width: sheetW, height: sheetH, outerBg: pal.outerBg };
}

export async function exportBuildSteps(proj, format) {
  if (!proj || !(proj.nets || []).length) {
    toast('No build steps to export yet');
    return;
  }
  const fmt = format === 'pdf' ? 'pdf' : format === 'md' ? 'md' : 'png';
  const filename = `${slugify(proj.name)}-build-steps.${fmt}`;

  if (fmt === 'md') {
    const md = buildStepsMarkdown(proj);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    triggerDownload(blob, filename);
    toast(`Downloaded ${filename}`);
    return;
  }

  const sheet = await buildStepsSheetSvg(proj, { forceLight: fmt === 'pdf' });
  if (!sheet) {
    toast('No build steps to export yet');
    return;
  }
  const canvas = await renderSvgToCanvas(sheet.svg, sheet.width, sheet.height, sheet.outerBg);
  if (fmt === 'png') {
    const blob = await new Promise((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode PNG'))), 'image/png')
    );
    triggerDownload(blob, filename);
  } else {
    const pdfBlob = await buildPdfBlobFromCanvases([canvas], `${proj.name} — Safe Build Guide`);
    triggerDownload(pdfBlob, filename);
  }
  toast(`Downloaded ${filename}`);
}
