// Client-side PNG, PDF, and Markdown export for Physical Build checklists.
// Reuses palette, embedded fonts, SVG rasterizer, and multi-page PDF encoder from map-export.js.
import { esc, sevGlyph, toast, plainWarningText } from './state.js';
import { warningsOfProject, resolveProjectItem } from './rules.js';
import {
  currentPalette,
  getEmbeddedFontCss,
  wrapLines,
  slugify,
  renderSvgToCanvas,
  buildPdfBlobFromCanvases,
  triggerDownload,
} from './map-export.js';

const KIND_LABELS = {
  bat: 'Battery',
  v5: '5 V',
  v33: '3.3 V',
  i2c: 'I2C',
  spi: 'SPI',
  sig: 'Signal',
};

function kindLabelOfNet(net) {
  const kind = net?.kind || 'sig';
  return net?.rail ? `${net.rail} V` : KIND_LABELS[kind] || 'Signal';
}

function netStopsData(proj, net) {
  return (net?.conns || []).map(([ref, pin]) => {
    const item = resolveProjectItem(proj, ref);
    const name = item ? item.displayName : ref;
    const bin = item?.owned && item.src?.location ? item.src.location : '';
    return { ref, name, pin: pin || '', bin };
  });
}

function netWarningsData(proj, netId) {
  return warningsOfProject(proj)
    .filter((w) => w.sev !== 'ok' && (w.on.nets || []).includes(netId))
    .map((w) => ({
      sev: w.sev,
      done: w.src === 'assistant' && Boolean(w.is_done),
      text: plainWarningText(w.t),
    }));
}

export function buildStepsMarkdown(proj) {
  const nets = proj?.nets || [];
  const total = nets.length;
  const done = nets.filter((n) => Boolean(n.wired)).length;
  const dateStr = new Date().toISOString().slice(0, 10);

  const lines = [];
  lines.push(`# ${proj.name || 'Project'} — Physical Build Steps`);
  lines.push('');
  if (proj.description) {
    lines.push(proj.description.trim());
    lines.push('');
  }
  lines.push(`- **Progress:** ${done}/${total} wires connected`);
  lines.push(`- **Exported:** ${dateStr}`);
  lines.push('');
  lines.push('## Wiring Checklist');
  lines.push('');

  nets.forEach((n, idx) => {
    const mark = n.wired ? 'x' : ' ';
    const kind = kindLabelOfNet(n);
    const stops = netStopsData(proj, n);
    const stopText = stops
      .map((s) => {
        const pinPart = s.pin ? ` \`${s.pin}\`` : '';
        const binPart = s.bin ? ` _(bin ${s.bin})_` : '';
        return `**${s.name}**${pinPart}${binPart}`;
      })
      .join(' → ');
    lines.push(`${idx + 1}. [${mark}] **${n.name}** (${kind}) — ${stopText}`);
    const warns = netWarningsData(proj, n.id);
    for (const w of warns) {
      const tag = w.sev === 'danger' ? 'WARNING' : 'Check';
      lines.push(`   - **${tag}:** ${w.text}`);
    }
  });

  const openChecks = warningsOfProject(proj).filter((w) => w.sev !== 'ok');
  if (openChecks.length) {
    lines.push('');
    lines.push('## Before You Power On');
    lines.push('');
    for (const w of openChecks) {
      const doneMark = w.src === 'assistant' && w.is_done ? 'x' : ' ';
      const tag = w.sev === 'danger' ? 'WARNING' : 'Check';
      lines.push(`- [${doneMark}] **${tag}:** ${plainWarningText(w.t)}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Render the numbered Build Steps list into SVG markup starting at (x, y).
 * Shared by both standalone Build Steps sheets and combined Map + Build Steps PNGs.
 */
export function buildStepsSectionSvg(proj, pal, { x, y, width, showHeading = true }) {
  const nets = proj?.nets || [];
  if (!nets.length) return { svg: '', height: 0 };

  let curY = y;
  const out = [];

  if (showHeading) {
    const done = nets.filter((n) => Boolean(n.wired)).length;
    out.push(`<text class="bs-sec" x="${x}" y="${curY}">Physical build steps</text>`);
    out.push(
      `<text class="bs-stamp" x="${x + width}" y="${curY}">${done}/${nets.length} wires connected</text>`
    );
    curY += 14;
  }

  const rowPadX = 12;
  const rowPadY = 10;
  const rowGap = 8;
  const chkSize = 14;
  const textX = x + rowPadX + chkSize + 10;
  const availW = width - (textX - x) - rowPadX;
  const maxCharsConn = Math.max(36, Math.floor(availW / 6.7));
  const maxCharsWarn = Math.max(34, Math.floor((availW - 22) / 6.6));

  nets.forEach((n, idx) => {
    const kind = n.kind || 'sig';
    const col = pal[kind] || pal.sig;
    const wired = Boolean(n.wired);
    const kindLbl = kindLabelOfNet(n);
    const stops = netStopsData(proj, n);
    const stopStr = stops
      .map((s) => `${s.name}${s.pin ? ` [${s.pin}]` : ''}${s.bin ? ` (bin ${s.bin})` : ''}`)
      .join('  →  ');
    const connLines = wrapLines(stopStr, maxCharsConn, 2);
    const warns = netWarningsData(proj, n.id);
    const warnRows = warns.map((w) => ({
      ...w,
      lines: wrapLines(w.text, maxCharsWarn, 2),
    }));

    const topH = 18;
    const connH = connLines.length * 16;
    const warnH = warnRows.reduce((acc, wr) => acc + 6 + wr.lines.length * 15, 0);
    const cardH = rowPadY * 2 + topH + 4 + connH + warnH;

    const borderCol = wired ? pal.ok : pal.line;
    out.push(
      `<rect x="${x}" y="${curY}" width="${width}" height="${cardH}" rx="6" fill="${pal.raised}" stroke="${borderCol}" stroke-width="1"/>`
    );

    // Checkbox square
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

    // Header row: Step number + wire name + kind badge
    const titleY = curY + rowPadY + 12;
    const stepText = `${idx + 1}. ${n.name}`;
    out.push(
      `<text class="bs-title${wired ? ' done' : ''}" x="${textX}" y="${titleY}">${esc(stepText)}</text>`
    );

    // Colored kind pill aligned to the right edge of the card
    const pillW = Math.max(54, kindLbl.length * 6.8 + 22);
    const pillX = x + width - rowPadX - pillW;
    const pillY = curY + rowPadY - 1;
    out.push(
      `<rect x="${pillX}" y="${pillY}" width="${pillW}" height="18" rx="4" fill="${pal.hair}"/>` +
        `<circle cx="${pillX + 10}" cy="${pillY + 9}" r="3.8" fill="${col}"/>` +
        `<text class="bs-kind" x="${pillX + 18}" y="${pillY + 12.5}">${esc(kindLbl)}</text>`
    );

    // Connections lines
    let lineY = curY + rowPadY + topH + 14;
    connLines.forEach((ln) => {
      out.push(`<text class="bs-conn" x="${textX}" y="${lineY}">${esc(ln)}</text>`);
      lineY += 16;
    });

    // Inline wire warnings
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
        out.push(
          `<text class="bs-warn" x="${textX + 19}" y="${lineY + wi * 15}">${esc(wln)}</text>`
        );
      });
      lineY += (wr.lines.length - 1) * 15 + 15;
    });

    curY += cardH + rowGap;
  });

  return { svg: out.join('\n  '), height: curY - y - rowGap };
}

export function buildStepsSvgCss(pal) {
  return `
.bs-sec { font-family: ${pal.sans}; font-size: 12px; font-weight: ${pal.wStrong}; fill: ${pal.ink2}; }
.bs-stamp { font-family: ${pal.mono}; font-size: 11px; font-weight: 500; fill: ${pal.ink3}; text-anchor: end; }
.bs-title { font-family: ${pal.sans}; font-size: 13.5px; font-weight: ${pal.wStrong}; fill: ${pal.ink}; }
.bs-title.done { fill: ${pal.ink3}; text-decoration: line-through; }
.bs-kind { font-family: ${pal.mono}; font-size: 10.5px; font-weight: 600; fill: ${pal.ink2}; }
.bs-conn { font-family: ${pal.mono}; font-size: 11.5px; font-weight: 500; fill: ${pal.ink2}; }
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
  const innerW = 720;
  const sheetW = innerW + pad * 2;
  const descLines = proj.description ? wrapLines(proj.description, Math.floor((innerW - 140) / 7.2), 2) : [];
  const headerH = 26 + (descLines.length ? 8 + descLines.length * 17 : 0) + 18;
  let curY = pad + headerH;

  const stepsBlock = buildStepsSectionSvg(proj, pal, {
    x: pad,
    y: curY,
    width: innerW,
    showHeading: true,
  });
  curY += stepsBlock.height;

  // Open project safety checks at bottom
  const checks = warningsOfProject(proj).filter((w) => w.sev !== 'ok');
  let checksSvg = '';
  if (checks.length) {
    curY += 16;
    checksSvg += `<line x1="${pad}" y1="${curY}" x2="${sheetW - pad}" y2="${curY}" stroke="${pal.hair}" stroke-width="1"/>`;
    curY += 20;
    checksSvg += `<text class="bs-sec" x="${pad}" y="${curY}">Before you power it</text>`;
    curY += 18;

    const maxCh = Math.floor((innerW - 28) / 6.7);
    checks.forEach((w) => {
      const done = w.src === 'assistant' && Boolean(w.is_done);
      const fill = done ? pal.surface : w.sev === 'danger' ? pal.danger : pal.check;
      const stroke = done ? pal.ok : 'none';
      const fg = done ? pal.ok : w.sev === 'check' ? '#1a1400' : '#ffffff';
      const ch = sevGlyph(w.sev, done);
      const plain = plainWarningText(w.t);
      const clipped = plain.length > maxCh ? `${plain.slice(0, maxCh - 1)}…` : plain;
      checksSvg += `<circle cx="${pad + 8}" cy="${curY}" r="7.5" fill="${fill}"${
        stroke !== 'none' ? ` stroke="${stroke}" stroke-width="1.5"` : ''
      }/><text class="bs-sev" x="${pad + 8}" y="${curY + 0.5}" fill="${fg}">${esc(ch)}</text><text class="sh-chk${
        done ? ' done' : ''
      }" x="${pad + 22}" y="${curY + 4}">${esc(clipped)}</text>`;
      curY += 22;
    });
  }

  const sheetH = curY + pad;
  const dateStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const descSvg = descLines
    .map((ln, i) => `<text class="sh-sub" x="${pad}" y="${pad + 39 + i * 17}">${esc(ln)}</text>`)
    .join('');

  const css = `
${fontCss}
.sh-title { font-family: ${pal.sans}; font-size: 20px; font-weight: ${pal.wStrong}; fill: ${pal.ink}; }
.sh-sub { font-family: ${pal.sans}; font-size: 12.5px; font-weight: ${pal.wBody}; fill: ${pal.ink2}; }
.sh-stamp { font-family: ${pal.mono}; font-size: 11px; font-weight: 500; fill: ${pal.ink3}; text-anchor: end; }
.sh-chk { font-family: ${pal.sans}; font-size: 12px; font-weight: ${pal.wMid}; fill: ${pal.ink}; }
.sh-chk.done { fill: ${pal.ink3}; text-decoration: line-through; }
${buildStepsSvgCss(pal)}
`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}" height="${sheetH}" viewBox="0 0 ${sheetW} ${sheetH}">
  <defs>
    <style><![CDATA[${css}]]></style>
  </defs>
  <rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="${pal.outerBg}"/>
  <text class="sh-title" x="${pad}" y="${pad + 18}">${esc(proj.name)}</text>
  <text class="sh-stamp" x="${sheetW - pad}" y="${pad + 17}">Pinbin · Build steps · ${esc(dateStr)}</text>
  ${descSvg}
  ${stepsBlock.svg}
  ${checksSvg}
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
    const pdfBlob = await buildPdfBlobFromCanvases([canvas], `${proj.name} — Build Steps`);
    triggerDownload(pdfBlob, filename);
  }
  toast(`Downloaded ${filename}`);
}
