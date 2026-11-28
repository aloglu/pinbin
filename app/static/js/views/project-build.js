// Dedicated 6-phase Build workbench: guides a complete electronics novice through
// one safe physical phase at a time (Power OFF Prep -> Ground -> Signals -> Power rails ->
// Pre-power safety checks -> Connect power/battery LAST) alongside a sticky Wiring Map.
import { api } from '../api.js';
import {
  state,
  esc,
  sv,
  projectById,
  projectHref,
  isGuest,
  toast,
  sevGlyph,
  plainWarningText,
} from '../state.js';
import { resolveProjectItem, warningsOfProject } from '../rules.js';
import {
  buildSafeGuide,
  orderedBuildNets,
  netBuildPhase,
  describeWireStep,
  kindLabelOfNet,
} from '../build-guide.js';

export const BUILD_PHASES = [
  {
    key: 'prep',
    num: 1,
    short: 'Prep',
    title: 'Before you start (Power OFF)',
    desc: 'Unplug power and clear your desk before touching any wires.',
  },
  {
    key: 'ground',
    num: 2,
    short: 'Ground',
    title: 'Ground (GND) connections',
    desc: 'Connect shared ground wires first so every part shares the same reference.',
  },
  {
    key: 'signals',
    num: 3,
    short: 'Signals',
    title: 'Signals, sensors, displays & buttons',
    desc: 'Wire data and control pins while USB and battery power stay OFF.',
  },
  {
    key: 'rails',
    num: 4,
    short: 'Rails',
    title: 'Power rails (still unpowered)',
    desc: 'Wire regulated 3.3 V and 5 V rails while power stays OFF. Check every voltage label.',
  },
  {
    key: 'checks',
    num: 5,
    short: 'Checks',
    title: 'Before you power on',
    desc: 'Review safety warnings, polarity, and short-circuit checks before turning power on.',
  },
  {
    key: 'power',
    num: 6,
    short: 'Power',
    title: 'Connect power / battery LAST',
    desc: 'Only after finishing Phases 1 to 5, connect the battery or USB cable and watch for heat.',
  },
];

const PHASE_KEYS = BUILD_PHASES.map((p) => p.key);

export function getBuildState(pid) {
  if (!pid) {
    return {
      phase: null,
      netId: null,
      mapOpen: false,
      prepDone: false,
      gndDone: false,
      gndChecks: {},
      checksDone: false,
      powerDone: false,
    };
  }
  if (!state.buildMode[pid]) {
    state.buildMode[pid] = {
      phase: null,
      netId: null,
      mapOpen: false,
      prepDone: false,
      gndDone: false,
      gndChecks: {},
      checksDone: false,
      powerDone: false,
    };
  }
  if (!state.buildMode[pid].gndChecks) state.buildMode[pid].gndChecks = {};
  return state.buildMode[pid];
}

export function wiredProgressOfProject(proj) {
  const nets = proj?.nets || [];
  const total = nets.length;
  const done = nets.filter((n) => Boolean(n.wired)).length;
  return { done, total };
}

function netsForPhase(guide, phaseKey) {
  if (phaseKey === 'ground') return guide.explicitGroundNets;
  if (phaseKey === 'signals') return guide.signalNets;
  if (phaseKey === 'rails') return guide.railNets;
  if (phaseKey === 'power') return guide.powerNets;
  return [];
}

function phaseStatus(guide, b, phaseKey) {
  if (phaseKey === 'prep') {
    return { done: Boolean(b.prepDone), empty: false, badge: '' };
  }
  if (phaseKey === 'ground') {
    if (guide.explicitGroundNets.length) {
      const t = guide.explicitGroundNets.length;
      const d = guide.explicitGroundNets.filter((n) => n.wired).length;
      return { done: d === t, empty: false, badge: `${d}/${t}` };
    }
    if (guide.autoGroundSteps.length) {
      const t = guide.autoGroundSteps.length;
      const d = b.gndDone
        ? t
        : guide.autoGroundSteps.filter((_, i) => Boolean(b.gndChecks?.[i])).length;
      return { done: b.gndDone || d === t, empty: false, badge: `${d}/${t}` };
    }
    return { done: true, empty: true, badge: '—' };
  }
  if (phaseKey === 'signals') {
    const t = guide.signalNets.length;
    if (!t) return { done: true, empty: true, badge: '—' };
    const d = guide.signalNets.filter((n) => n.wired).length;
    return { done: d === t, empty: false, badge: `${d}/${t}` };
  }
  if (phaseKey === 'rails') {
    const t = guide.railNets.length;
    if (!t) return { done: true, empty: true, badge: '—' };
    const d = guide.railNets.filter((n) => n.wired).length;
    return { done: d === t, empty: false, badge: `${d}/${t}` };
  }
  if (phaseKey === 'checks') {
    const openIssues = guide.projectChecks.filter((c) => !c.done);
    const hasDanger = openIssues.some((c) => c.sev === 'danger');
    return {
      done: Boolean(b.checksDone),
      empty: false,
      warn: !b.checksDone && hasDanger,
      badge: !b.checksDone && openIssues.length ? `${openIssues.length}` : '',
    };
  }
  if (phaseKey === 'power') {
    if (guide.powerNets.length) {
      const t = guide.powerNets.length;
      const d = guide.powerNets.filter((n) => n.wired).length;
      return { done: d === t, empty: false, badge: `${d}/${t}` };
    }
    return { done: Boolean(b.powerDone), empty: false, badge: '' };
  }
  return { done: false, empty: false, badge: '' };
}

function resolveActivePhase(proj, guide, b) {
  if (b.phase && PHASE_KEYS.includes(b.phase)) return b.phase;
  const { done } = wiredProgressOfProject(proj);
  if (done === 0 && !b.prepDone) {
    b.phase = 'prep';
    return 'prep';
  }
  for (const p of BUILD_PHASES) {
    if (p.key === 'prep' && done > 0) continue;
    const st = phaseStatus(guide, b, p.key);
    if (!st.done && !st.empty) {
      b.phase = p.key;
      return p.key;
    }
  }
  b.phase = 'power';
  return 'power';
}

function currentPhaseNet(phaseNets, b) {
  if (!phaseNets.length) return null;
  if (b.netId) {
    const hit = phaseNets.find((n) => n.id === b.netId);
    if (hit) return hit;
  }
  const firstOpen = phaseNets.find((n) => !n.wired) || phaseNets[0];
  b.netId = firstOpen.id;
  return firstOpen;
}

function firstIncompleteBeforePower(guide, b) {
  for (const key of ['prep', 'ground', 'signals', 'rails', 'checks']) {
    const st = phaseStatus(guide, b, key);
    if (!st.done && !st.empty) {
      return BUILD_PHASES.find((p) => p.key === key) || null;
    }
  }
  return null;
}

/**
 * Ensure state.sel aligns with the active Build phase before rendering the Build tab.
 */
export function initBuildTabSelection(proj) {
  if (!proj || !(proj.nets || []).length) return;
  const guide = buildSafeGuide(proj);
  const b = getBuildState(proj.id);
  const activePhase = resolveActivePhase(proj, guide, b);
  const phaseNets = netsForPhase(guide, activePhase);
  if (phaseNets.length) {
    const cur = currentPhaseNet(phaseNets, b);
    if (cur && (!state.sel || state.sel.startsWith('net:'))) {
      state.sel = `net:${cur.id}`;
    }
  } else if (state.sel && state.sel.startsWith('net:')) {
    state.sel = null;
  }
}

function wireKindBadge(net) {
  const kind = net.kind || 'sig';
  return `<span class="bkind"><i style="background:var(--${esc(kind)})"></i>${esc(kindLabelOfNet(net))}</span>`;
}

function netEndpointsSummary(proj, net) {
  const desc = describeWireStep(proj, net);
  return desc.stops.map((s) => (s.pin ? `${s.name} (${s.pin})` : s.name)).join(' → ');
}

function renderBuildHeaderInner(proj, guide, b, activePhase) {
  const guest = isGuest();
  const { done, total } = wiredProgressOfProject(proj);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const curMeta = BUILD_PHASES.find((p) => p.key === activePhase) || BUILD_PHASES[0];
  const dlIcon = sv('<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>');
  const chevIcon = sv('<path d="m6 9 6 6 6-6"/>');
  const expOpen = state.menu === 'build-export';
  const hasAnyProgress =
    done > 0 ||
    b.prepDone ||
    b.gndDone ||
    b.checksDone ||
    b.powerDone ||
    Object.values(b.gndChecks || {}).some(Boolean);

  return `<div class="bhead-info">
      <div class="bhead-prog">
        <b class="num">${done}/${total} wires connected</b>
        <span class="meter" aria-hidden="true"><i style="width:${pct}%"></i></span>
        <span class="dim bhead-phase">Phase ${curMeta.num} of ${BUILD_PHASES.length} · ${esc(curMeta.short)}</span>
      </div>
    </div>
    <div class="bhead-acts">
      <div class="mn">
        <button type="button" class="btn mnb" data-menu="build-export" aria-expanded="${expOpen}" title="Export build guide as PNG, PDF, or Markdown">${dlIcon}<span>Export</span>${chevIcon}</button>
        <div class="mnp mnp-exp" ${expOpen ? '' : 'hidden'}>
          <button type="button" data-build-export="png">${dlIcon}<span>Download PNG</span></button>
          <button type="button" data-build-export="pdf">${dlIcon}<span>Download PDF</span></button>
          <button type="button" data-build-export="md">${dlIcon}<span>Download Markdown (.md)</span></button>
        </div>
      </div>
      ${
        guest
          ? ''
          : `<button type="button" class="btn quiet" data-build-reset="${esc(proj.id)}" ${
              hasAnyProgress ? '' : 'disabled'
            }>Reset</button>`
      }
    </div>`;
}

function renderStepperInner(proj, guide, b, activePhase) {
  return BUILD_PHASES.map((p) => {
    const st = phaseStatus(guide, b, p.key);
    const isCur = p.key === activePhase;
    const cls = [
      'bpill',
      isCur ? 'cur' : '',
      st.done ? 'done' : '',
      st.empty ? 'empty' : '',
      st.warn ? 'warn' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `<button type="button" class="${cls}" data-build-phase="${esc(proj.id)}|${p.key}" aria-current="${
      isCur ? 'step' : 'false'
    }">
      <span class="bpill-num">${st.done ? '✓' : p.num}</span>
      <span class="bpill-lbl">${esc(p.short)}</span>
      ${st.badge ? `<span class="bpill-cnt mono">${esc(st.badge)}</span>` : ''}
    </button>`;
  }).join('');
}

function renderMapFloatBar(proj) {
  const sel = state.sel;
  if (!sel || sel.startsWith('net:')) return '';
  const idx = sel.indexOf(':');
  const type = sel.slice(0, idx);
  const id = sel.slice(idx + 1);
  if (type === 'node') {
    const x = resolveProjectItem(proj, id);
    if (!x) return '';
    const sub = x.owned
      ? x.src?.location
        ? `owned · bin ${x.src.location}`
        : 'owned'
      : 'to buy';
    return `<div class="bfloat-bar">
      <span><b>${esc(x.displayName)}</b> <span class="dim">· ${esc(sub)}</span></span>
      <button type="button" class="code-float-x" data-build-clear-sel aria-label="Close">✕</button>
    </div>`;
  }
  if (type === 'warn') {
    const w = warningsOfProject(proj).find((q) => q.id === id);
    if (!w) return '';
    const done = w.src === 'assistant' && w.is_done;
    return `<div class="bfloat-bar">
      <span class="sev ${done ? 'done' : esc(w.sev)}">${sevGlyph(w.sev, done)}</span>
      <span>${esc(plainWarningText(w.t))}</span>
      <button type="button" class="code-float-x" data-build-clear-sel aria-label="Close">✕</button>
    </div>`;
  }
  return '';
}

function renderMobileMapToggleInner(proj, guide, b, activePhase) {
  const mapIcon = sv('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14"/>');
  const chevIcon = sv(b.mapOpen ? '<path d="m18 15-6-6-6 6"/>' : '<path d="m6 9 6 6 6-6"/>');
  const phaseNets = netsForPhase(guide, activePhase);
  const cur = phaseNets.length ? currentPhaseNet(phaseNets, b) : null;
  const sub = cur ? `Highlighting: ${cur.name}` : 'Tap any wire to highlight it';
  return `<button type="button" class="bmap-tog-btn" data-build-map-toggle="${esc(proj.id)}" aria-expanded="${Boolean(
    b.mapOpen
  )}">
    <span class="bmap-tog-l">${mapIcon}<b>${b.mapOpen ? 'Hide wiring map' : 'Show wiring map'}</b></span>
    <span class="bmap-tog-r"><span class="dim">${esc(sub)}</span>${chevIcon}</span>
  </button>`;
}

function renderWirePhaseBody(proj, phaseNets, cur, phaseKey) {
  const guest = isGuest();
  const total = phaseNets.length;
  const doneInPhase = phaseNets.filter((n) => n.wired).length;
  const allPhaseDone = total > 0 && doneInPhase === total;
  const curIdx = Math.max(0, phaseNets.findIndex((n) => n.id === cur.id));
  const curDesc = describeWireStep(proj, cur);
  const ws = warningsOfProject(proj).filter((w) => w.sev !== 'ok' && (w.on.nets || []).includes(cur.id));
  const checkIcon = sv('<path d="M5 13l4 4L19 7"/>');

  const stopsHtml = curDesc.stops
    .map((s) => {
      const bin = s.bin ? `<span class="faint mono">bin ${esc(s.bin)}</span>` : '';
      const missBadge = s.missing ? '<span class="tag bstop-miss">missing part</span>' : '';
      return `<div class="bstop${s.missing ? ' miss' : ''}">
        <div class="bstop-name"><b>${esc(s.name)}</b>${bin}${missBadge}</div>
        ${s.pin ? `<span class="bstop-pin mono">${esc(s.pin)}</span>` : '<span class="faint mono">—</span>'}
      </div>`;
    })
    .join('');

  const warnsHtml =
    ws.length || curDesc.tips.length
      ? `<div class="bstep-warns">
          ${ws
            .map(
              (w) =>
                `<div class="bwarn ${esc(w.sev)}"><span class="sev ${esc(w.sev)}">${sevGlyph(
                  w.sev,
                  false
                )}</span><span>${w.t}</span></div>`
            )
            .join('')}
          ${curDesc.tips
            .map(
              (t) =>
                `<div class="bwarn ${esc(t.sev)}"><span class="sev ${esc(t.sev === 'info' ? 'ok' : t.sev)}" style="${
                  t.sev === 'info' ? 'background:var(--ink-3)' : ''
                }">${t.sev === 'info' ? 'i' : sevGlyph(t.sev, false)}</span><span>${esc(t.text)}</span></div>`
            )
            .join('')}
        </div>`
      : '';

  const rowsHtml = phaseNets
    .map((n, i) => {
      const isCur = n.id === cur.id;
      const wired = Boolean(n.wired);
      return `<div class="brow ${isCur ? 'cur' : ''} ${wired ? 'done' : ''}" data-build-pick="${esc(n.id)}">
        ${
          guest
            ? `<span class="brow-guest ${wired ? 'ok' : ''}">${wired ? '✓' : '○'}</span>`
            : `<label class="brow-chk" title="${wired ? 'Mark unwired' : 'Mark wired'}">
                <input class="tick" type="checkbox" data-wire-check="${esc(proj.id)}|${esc(n.id)}" ${
                wired ? 'checked' : ''
              } aria-label="Wire ${esc(n.name)} connected">
              </label>`
        }
        <i class="bdot" style="background:var(--${esc(n.kind || 'sig')})"></i>
        <div class="brow-txt">
          <b><span class="mono faint">${i + 1}.</span> ${esc(n.name)}</b>
          <span class="dim">${esc(netEndpointsSummary(proj, n))}</span>
        </div>
        ${wired ? '<span class="brow-done mono">wired</span>' : ''}
      </div>`;
    })
    .join('');

  return `${
    allPhaseDone
      ? `<div class="bcheck-done">
          <span class="sev ok">✓</span>
          <span><b>All ${total} wire${total === 1 ? '' : 's'} in this phase connected.</b> Continue to the next phase when ready.</span>
        </div>`
      : ''
  }
  <div class="bstep ${cur.wired ? 'wired' : ''} ${phaseKey === 'power' ? 'power-last' : ''}">
    <div class="bstep-top">
      <span class="mono faint">Wire ${curIdx + 1} of ${total}</span>
      ${wireKindBadge(cur)}
      <b>${esc(cur.name)}</b>
      ${cur.wired ? '<span class="tag bstep-tag">✓ Wired</span>' : ''}
    </div>
    <p class="bstep-action">${esc(curDesc.action)}</p>
    <div class="bstep-conns">${stopsHtml}</div>
    ${warnsHtml}
    <div class="bstep-acts${guest ? ' guest' : ''}">
      <button type="button" class="btn" data-build-step="${esc(proj.id)}|-1" ${total <= 1 ? 'disabled' : ''}>← Prev</button>
      ${
        guest
          ? ''
          : `<button type="button" class="btn ${cur.wired ? '' : 'ink'} bstep-primary" data-build-mark="${esc(
              proj.id
            )}|${esc(cur.id)}">
              ${cur.wired ? '↺ Mark unwired' : `${checkIcon}Mark wired`}
            </button>`
      }
      <button type="button" class="btn" data-build-step="${esc(proj.id)}|1" ${total <= 1 ? 'disabled' : ''}>Next →</button>
    </div>
  </div>
  ${total > 1 ? `<div class="blist" role="list" aria-label="Wires in this phase">${rowsHtml}</div>` : ''}`;
}

function renderActivePhaseStage(proj, guide, b, activePhase) {
  const guest = isGuest();
  const phaseIdx = Math.max(0, BUILD_PHASES.findIndex((p) => p.key === activePhase));
  const p = BUILD_PHASES[phaseIdx];
  const prevP = phaseIdx > 0 ? BUILD_PHASES[phaseIdx - 1] : null;
  const nextP = phaseIdx < BUILD_PHASES.length - 1 ? BUILD_PHASES[phaseIdx + 1] : null;
  const st = phaseStatus(guide, b, activePhase);

  let bodyHtml = '';
  if (activePhase === 'prep') {
    bodyHtml = `<ol class="bprep-cards">
        ${guide.prepSteps
          .map(
            (text, i) => `<li class="bprep-item">
              <span class="bprep-num">${i + 1}</span>
              <span>${esc(text)}</span>
            </li>`
          )
          .join('')}
      </ol>
      <div class="bstage-tools">
        <button type="button" class="btn" data-gotool="pinout">Open Bench pinout diagrams</button>
        ${
          guest
            ? ''
            : `<label class="wire-check-row bstage-confirm">
                <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|prepDone" ${
                b.prepDone ? 'checked' : ''
              }>
                <span>Power is unplugged and my desk is clear</span>
              </label>`
        }
      </div>`;
  } else if (activePhase === 'ground') {
    if (guide.explicitGroundNets.length) {
      const cur = currentPhaseNet(guide.explicitGroundNets, b);
      bodyHtml = renderWirePhaseBody(proj, guide.explicitGroundNets, cur, 'ground');
    } else if (guide.autoGroundSteps.length) {
      bodyHtml = `<p class="bstage-note">Ground (<code>GND</code>) is the shared return path for electricity. Every part needs a GND wire even though the simplified Map hides GND lines.</p>
        <div class="bgnd-cards">
          ${guide.autoGroundSteps
            .map((g, i) => {
              const checked = Boolean(b.gndDone || b.gndChecks?.[i]);
              return `<label class="bgnd-card${g.warn ? ' warn' : ''}${checked ? ' done' : ''}">
                ${
                  guest
                    ? `<span class="brow-guest">${g.warn ? '!' : '•'}</span>`
                    : `<input class="tick" type="checkbox" data-build-gnd="${esc(proj.id)}|${i}" ${
                        checked ? 'checked' : ''
                      }>`
                }
                <div class="bgnd-body">
                  <div class="bgnd-route"><b>${esc(g.from)}</b> <span class="faint">→</span> <b>${esc(g.to)}</b></div>
                  <div class="bgnd-note">${g.warn ? '<span class="sev danger">!</span> ' : ''}${esc(g.note)}</div>
                </div>
              </label>`;
            })
            .join('')}
        </div>`;
    } else {
      bodyHtml = `<p class="bstage-note">No separate ground wires are listed for this project. Continue to Phase 3.</p>`;
    }
  } else if (activePhase === 'signals') {
    if (guide.signalNets.length) {
      const cur = currentPhaseNet(guide.signalNets, b);
      bodyHtml = renderWirePhaseBody(proj, guide.signalNets, cur, 'signals');
    } else {
      bodyHtml = `<p class="bstage-note">No signal, sensor, or button wires are listed in this project. Continue to Phase 4.</p>`;
    }
  } else if (activePhase === 'rails') {
    if (guide.railNets.length) {
      const cur = currentPhaseNet(guide.railNets, b);
      bodyHtml = renderWirePhaseBody(proj, guide.railNets, cur, 'rails');
    } else {
      bodyHtml = `<p class="bstage-note">No separate 3.3 V or 5 V power rail wires are listed in this project. Continue to Phase 5.</p>`;
    }
  } else if (activePhase === 'checks') {
    const projectChecksHtml = guide.projectChecks.length
      ? `<div class="bcheck-group">
          <span class="k">Project checks (${guide.projectChecks.length})</span>
          <div class="brem-list">
            ${guide.projectChecks
              .map((c) => {
                const isAst = c.src === 'assistant';
                return `<div class="bwarn ${esc(c.sev)}${c.done ? ' done' : ''}">
                  ${
                    isAst && !guest
                      ? `<input class="tick" type="checkbox" data-done="${esc(proj.id)}|${esc(c.id)}" ${
                          c.done ? 'checked' : ''
                        } aria-label="Mark check done">`
                      : `<span class="sev ${c.done ? 'done' : esc(c.sev)}">${sevGlyph(c.sev, c.done)}</span>`
                  }
                  <span>${esc(c.text)}</span>
                </div>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

    const remindersHtml = `<div class="bcheck-group">
        <span class="k">Physical &amp; safety checks before turning power on</span>
        <div class="brem-list">
          ${guide.reminders
            .map(
              (r) => `<div class="bwarn ${esc(r.sev)}">
                <span class="sev ${esc(r.sev === 'info' ? 'ok' : r.sev)}" style="${
                  r.sev === 'info' ? 'background:var(--ink-3)' : ''
                }">${r.sev === 'info' ? 'i' : sevGlyph(r.sev, false)}</span>
                <span><b>${esc(r.title)}:</b> ${esc(r.body)}</span>
              </div>`
            )
            .join('')}
        </div>
      </div>`;

    bodyHtml = `${projectChecksHtml}${remindersHtml}${
      guest
        ? ''
        : `<label class="wire-check-row bstage-confirm">
            <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|checksDone" ${
            b.checksDone ? 'checked' : ''
          }>
            <span>I inspected every wire and safety check above</span>
          </label>`
    }`;
  } else if (activePhase === 'power') {
    const blocker = firstIncompleteBeforePower(guide, b);
    const stopBanner = blocker
      ? `<div class="bstop-guard">
          <div class="bstop-guard-txt">
            <span class="sev danger">!</span>
            <span><b>Stop — finish Phase ${blocker.num} (${esc(blocker.short)}) first.</b> Complete all ground, signal, power rail, and safety checks before connecting power or a battery.</span>
          </div>
          <button type="button" class="btn" data-build-phase="${esc(proj.id)}|${blocker.key}">Go to Phase ${
          blocker.num
        }: ${esc(blocker.short)}</button>
        </div>`
      : '';

    if (guide.powerNets.length) {
      const cur = currentPhaseNet(guide.powerNets, b);
      bodyHtml = `${stopBanner}${renderWirePhaseBody(proj, guide.powerNets, cur, 'power')}`;
    } else {
      bodyHtml = `${stopBanner}
        <div class="bpower-usb">
          <ol class="bprep-cards">
            <li class="bprep-item"><span class="bprep-num">1</span><span>Plug the USB cable into your microcontroller board to supply power.</span></li>
            <li class="bprep-item"><span class="bprep-num">2</span><span>Watch for power LEDs and gently feel near the board for heat. Unplug immediately if any chip or wire gets warm or smells hot.</span></li>
            <li class="bprep-item"><span class="bprep-num">3</span><span>Open the <b>Code</b> tab to review or simulate your program before uploading.</span></li>
          </ol>
          ${
            guest
              ? ''
              : `<label class="wire-check-row bstage-confirm">
                  <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|powerDone" ${
                  b.powerDone ? 'checked' : ''
                }>
                  <span>Power connected safely</span>
                </label>`
          }
        </div>`;
    }
  }

  // Primary footer action button
  let nextBtnHtml = '';
  if (nextP) {
    const isNonWireConfirm =
      !guest &&
      (activePhase === 'prep' ||
        (activePhase === 'ground' && !guide.explicitGroundNets.length && guide.autoGroundSteps.length > 0) ||
        activePhase === 'checks');
    if (isNonWireConfirm && !st.done) {
      const ctaText =
        activePhase === 'prep'
          ? `Power is OFF · Next: ${nextP.short} →`
          : activePhase === 'ground'
          ? `Ground done · Next: ${nextP.short} →`
          : `Checks done · Next: ${nextP.short} →`;
      nextBtnHtml = `<button type="button" class="btn ink" data-build-advance="${esc(proj.id)}|${activePhase}">${esc(
        ctaText
      )}</button>`;
    } else {
      nextBtnHtml = `<button type="button" class="btn${st.done ? ' ink' : ''}" data-build-phase="${esc(
        proj.id
      )}|${nextP.key}">Phase ${nextP.num}: ${esc(nextP.short)} →</button>`;
    }
  } else {
    nextBtnHtml = `<button type="button" class="btn${st.done ? ' ink' : ''}" data-view="code">Open Code tab →</button>`;
  }

  return `<div class="bstage-head">
      <div class="bstage-kicker">
        <span class="bphase-badge">Phase ${p.num} of ${BUILD_PHASES.length}</span>
        ${st.done ? '<span class="tag bstep-tag">✓ Complete</span>' : ''}
      </div>
      <h2>${esc(p.title)}</h2>
      <p class="dim bstage-desc">${esc(p.desc)}</p>
    </div>
    <div class="bstage-body">${bodyHtml}</div>
    <div class="bphase-foot">
      ${
        prevP
          ? `<button type="button" class="btn quiet" data-build-phase="${esc(proj.id)}|${prevP.key}">← Phase ${
              prevP.num
            }: ${esc(prevP.short)}</button>`
          : '<span></span>'
      }
      ${nextBtnHtml}
    </div>`;
}

export function renderProjectBuildView(proj, renderMapSvg) {
  const guest = isGuest();
  const nets = proj?.nets || [];
  if (!nets.length) {
    return `<div class="map-empty">
      <p>${
        guest
          ? 'No wiring steps in this project yet.'
          : 'No wiring steps yet. Add connections in <b>Edit project</b>, or ask your assistant to create the wiring list.'
      }</p>
      <div class="chips">
        ${guest ? '' : `<a class="btn ink" href="${projectHref(proj, 'edit')}">Add wiring</a>`}
        <button class="btn" type="button" data-view="list">View parts (${(proj.items || []).length})</button>
      </div>
    </div>`;
  }

  const guide = buildSafeGuide(proj);
  const b = getBuildState(proj.id);
  const activePhase = resolveActivePhase(proj, guide, b);

  return `<section class="bwork-root" id="build-workbench" aria-label="Physical build workbench">
    <div class="bhead" id="build-head-slot">${renderBuildHeaderInner(proj, guide, b, activePhase)}</div>
    <nav class="bstepper" id="build-stepper-slot" aria-label="Build phases">${renderStepperInner(
      proj,
      guide,
      b,
      activePhase
    )}</nav>
    <div class="bmap-tog" id="build-map-tog-slot">${renderMobileMapToggleInner(proj, guide, b, activePhase)}</div>

    <div class="bwork">
      <div class="bwork-map${b.mapOpen ? ' open' : ''}" id="build-map-pane">
        <div class="mapwrap build-on" id="mapwrap">
          <div class="zoom">
            <button class="btn" type="button" data-zoom="out" aria-label="Zoom out">−</button>
            <button class="btn" type="button" data-zoom="fit" title="Reset view to fit">Fit</button>
            <button class="btn" type="button" data-zoom="in" aria-label="Zoom in">+</button>
          </div>
          <div class="mapstage" id="mapstage">${renderMapSvg(proj)}</div>
          <div class="map-floatbar" id="build-selbar-slot">${renderMapFloatBar(proj)}</div>
          <div class="maphint" aria-hidden="true">Drag to pan · Ctrl+scroll to zoom</div>
        </div>
        <div class="bmap-cap faint">
          Dimmed dashed lines = connected · GND is not drawn on the map · Tap any wire to jump to its step
        </div>
      </div>

      <article class="bstage" id="build-stage-slot">
        ${renderActivePhaseStage(proj, guide, b, activePhase)}
      </article>
    </div>
  </section>`;
}

export function syncBuildStageInPlace(pid, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj) return false;
  const root = document.getElementById('build-workbench');
  if (!root) return false;

  const guide = buildSafeGuide(proj);
  const b = getBuildState(pid);
  const activePhase = resolveActivePhase(proj, guide, b);

  // Sync .wired class on every SVG net group without rebuilding the SVG pan/zoom stage
  const svg = document.getElementById('map');
  if (svg) {
    const wiredById = new Map((proj.nets || []).map((n) => [n.id, Boolean(n.wired)]));
    svg.querySelectorAll('[data-sel^="net:"]').forEach((g) => {
      const nid = g.dataset.sel.slice(4);
      g.classList.toggle('wired', Boolean(wiredById.get(nid)));
    });
  }

  // Sync Build tab counter badge in .cattabs
  const buildTabBtn = document.querySelector('.cattabs [data-view="build"]');
  if (buildTabBtn) {
    const { done, total } = wiredProgressOfProject(proj);
    let badge = buildTabBtn.querySelector('.fc');
    if (done > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'fc';
        buildTabBtn.appendChild(badge);
      }
      badge.textContent = `${done}/${total}`;
    } else if (badge) {
      badge.remove();
    }
  }

  const headSlot = document.getElementById('build-head-slot');
  const stepSlot = document.getElementById('build-stepper-slot');
  const togSlot = document.getElementById('build-map-tog-slot');
  const stageSlot = document.getElementById('build-stage-slot');
  const selSlot = document.getElementById('build-selbar-slot');
  if (headSlot) headSlot.innerHTML = renderBuildHeaderInner(proj, guide, b, activePhase);
  if (stepSlot) stepSlot.innerHTML = renderStepperInner(proj, guide, b, activePhase);
  if (togSlot) togSlot.innerHTML = renderMobileMapToggleInner(proj, guide, b, activePhase);
  if (stageSlot) stageSlot.innerHTML = renderActivePhaseStage(proj, guide, b, activePhase);
  if (selSlot) selSlot.innerHTML = renderMapFloatBar(proj);

  if (applyMapFocusFn) applyMapFocusFn(pid);
  return true;
}

export function setBuildPhase(pid, phaseKey, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || !PHASE_KEYS.includes(phaseKey)) return;
  const guide = buildSafeGuide(proj);
  const b = getBuildState(pid);
  b.phase = phaseKey;
  const phaseNets = netsForPhase(guide, phaseKey);
  if (phaseNets.length) {
    const cur = currentPhaseNet(phaseNets, b);
    state.sel = cur ? `net:${cur.id}` : null;
  } else {
    state.sel = null;
  }
  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
}

export function advanceBuildPhase(pid, currentPhaseKey, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj) return;
  const guide = buildSafeGuide(proj);
  const b = getBuildState(pid);
  if (!isGuest()) {
    if (currentPhaseKey === 'prep') b.prepDone = true;
    else if (currentPhaseKey === 'ground') {
      b.gndDone = true;
      guide.autoGroundSteps.forEach((_, i) => {
        b.gndChecks[i] = true;
      });
    } else if (currentPhaseKey === 'checks') {
      b.checksDone = true;
    }
  }
  const idx = PHASE_KEYS.indexOf(currentPhaseKey);
  const nextKey = idx >= 0 && idx < PHASE_KEYS.length - 1 ? PHASE_KEYS[idx + 1] : currentPhaseKey;
  setBuildPhase(pid, nextKey, renderFn, applyMapFocusFn);
}

export function toggleBuildMap(pid, renderFn, initMapViewportFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj) return;
  const b = getBuildState(pid);
  b.mapOpen = !b.mapOpen;
  const pane = document.getElementById('build-map-pane');
  const togSlot = document.getElementById('build-map-tog-slot');
  if (pane && togSlot) {
    const guide = buildSafeGuide(proj);
    const activePhase = resolveActivePhase(proj, guide, b);
    pane.classList.toggle('open', b.mapOpen);
    togSlot.innerHTML = renderMobileMapToggleInner(proj, guide, b, activePhase);
    if (b.mapOpen) {
      if (initMapViewportFn) initMapViewportFn(pid);
      if (applyMapFocusFn) applyMapFocusFn(pid);
    }
    return;
  }
  renderFn();
}

export function selectBuildNetFromMap(pid, netId) {
  const proj = projectById(pid);
  if (!proj || !netId) return;
  const net = (proj.nets || []).find((n) => n.id === netId);
  if (!net) return;
  const b = getBuildState(pid);
  b.phase = netBuildPhase(net, proj);
  b.netId = netId;
}

export function selectBuildStep(pid, netId, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || !netId) return;
  const net = (proj.nets || []).find((n) => n.id === netId);
  if (!net) return;
  const b = getBuildState(pid);
  b.phase = netBuildPhase(net, proj);
  b.netId = netId;
  state.sel = `net:${netId}`;
  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
}

export function stepBuildWire(pid, delta, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj) return;
  const guide = buildSafeGuide(proj);
  const b = getBuildState(pid);
  const activePhase = resolveActivePhase(proj, guide, b);
  const phaseNets = netsForPhase(guide, activePhase);
  if (!phaseNets.length) return;
  const cur = currentPhaseNet(phaseNets, b);
  const idx = Math.max(0, phaseNets.findIndex((n) => n.id === cur?.id));
  const nextIdx = (idx + delta + phaseNets.length) % phaseNets.length;
  selectBuildStep(pid, phaseNets[nextIdx].id, renderFn, applyMapFocusFn);
}

export function toggleBuildFlag(pid, flagKey, checked, renderFn, applyMapFocusFn) {
  if (isGuest()) return;
  const b = getBuildState(pid);
  if (flagKey === 'prepDone' || flagKey === 'gndDone' || flagKey === 'checksDone' || flagKey === 'powerDone') {
    b[flagKey] = Boolean(checked);
    if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
  }
}

export function toggleBuildGroundItem(pid, idx, checked, renderFn, applyMapFocusFn) {
  if (isGuest()) return;
  const proj = projectById(pid);
  if (!proj) return;
  const guide = buildSafeGuide(proj);
  const b = getBuildState(pid);
  if (!checked && b.gndDone) {
    // Expand gndDone into individual ticks before unchecking this single row
    guide.autoGroundSteps.forEach((_, i) => {
      b.gndChecks[i] = true;
    });
    b.gndDone = false;
  }
  b.gndChecks[idx] = Boolean(checked);
  if (
    guide.autoGroundSteps.length > 0 &&
    guide.autoGroundSteps.every((_, i) => Boolean(b.gndChecks[i]))
  ) {
    b.gndDone = true;
  }
  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
}

export async function toggleNetWired(pid, netId, wired, renderFn, applyMapFocusFn, { advance = false } = {}) {
  const proj = projectById(pid);
  if (!proj || isGuest()) return;
  const nets = orderedBuildNets(proj);
  const net = nets.find((n) => n.id === netId);
  if (!net) return;

  const prev = Boolean(net.wired);
  const nextVal = Boolean(wired);
  net.wired = nextVal;

  const b = getBuildState(pid);
  const inBuild = Boolean(document.getElementById('build-workbench'));
  if (advance && nextVal && inBuild) {
    const guide = buildSafeGuide(proj);
    const activePhase = resolveActivePhase(proj, guide, b);
    const phaseNets = netsForPhase(guide, activePhase);
    const curIdx = phaseNets.findIndex((n) => n.id === netId);
    const nextOpen =
      phaseNets.slice(curIdx + 1).find((n) => !n.wired) ||
      phaseNets.slice(0, curIdx).find((n) => !n.wired);
    if (nextOpen) {
      b.netId = nextOpen.id;
      state.sel = `net:${nextOpen.id}`;
    }
  }

  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();

  try {
    const updated = await api.patchProjectNet(pid, netId, { wired: nextVal });
    if (updated && updated.id) {
      Object.assign(proj, updated);
    }
  } catch (err) {
    net.wired = prev;
    if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
    toast(err.message || 'Could not update wire progress');
  }
}

export async function resetBuildProgress(pid, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || isGuest()) return;
  const nets = orderedBuildNets(proj);
  const prevWiredIds = nets.filter((n) => n.wired).map((n) => n.id);
  const b = getBuildState(pid);
  const prevLocal = {
    prepDone: b.prepDone,
    gndDone: b.gndDone,
    gndChecks: { ...b.gndChecks },
    checksDone: b.checksDone,
    powerDone: b.powerDone,
    phase: b.phase,
  };

  nets.forEach((n) => {
    n.wired = false;
  });
  b.prepDone = false;
  b.gndDone = false;
  b.gndChecks = {};
  b.checksDone = false;
  b.powerDone = false;
  b.phase = 'prep';
  b.netId = nets[0] ? nets[0].id : null;
  state.sel = null;

  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();

  if (!prevWiredIds.length) {
    toast('Build progress reset');
    return;
  }

  try {
    const updated = await api.resetProjectNetsWired(pid);
    if (updated && updated.id) Object.assign(proj, updated);
    toast('Build progress reset', async () => {
      prevWiredIds.forEach((nid) => {
        const n = (proj.nets || []).find((x) => x.id === nid);
        if (n) n.wired = true;
      });
      Object.assign(b, prevLocal);
      if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
      try {
        for (const nid of prevWiredIds) {
          await api.patchProjectNet(pid, nid, { wired: true });
        }
      } catch (err) {
        toast(err.message || 'Could not restore build progress');
      }
    });
  } catch (err) {
    prevWiredIds.forEach((nid) => {
      const n = (proj.nets || []).find((x) => x.id === nid);
      if (n) n.wired = true;
    });
    Object.assign(b, prevLocal);
    if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
    toast(err.message || 'Could not reset build progress');
  }
}
