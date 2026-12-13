// Dedicated 6-phase Build workbench: guides a complete electronics novice through
// one safe physical phase at a time (Power OFF Prep -> Ground -> Signals -> Power rails ->
// Pre-power safety checks -> Connect power/battery LAST) alongside a sticky Wiring Map.
// All four wiring phases (Ground, Signals, Rails, Power) share one consistent wire-step UI.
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
  linkGlossaryTerms,
} from '../state.js';
import { resolveProjectItem, warningsOfProject } from '../rules.js';
import {
  buildSafeGuide,
  orderedBuildNets,
  mapNetsForProject,
  netBuildPhase,
  describeWireStep,
  kindLabelOfNet,
} from '../build-guide.js';
import { renderMiniBoardPinout } from './bench.js';

export const BUILD_PHASES = [
  {
    key: 'prep',
    num: 1,
    short: 'Prep',
    title: 'Before you start (Power OFF)',
    desc: 'Unplug power and clear your desk before you touch any wires.',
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
    desc: 'Review the safety warnings, polarity and short-circuit checks before you turn on power.',
  },
  {
    key: 'power',
    num: 6,
    short: 'Power',
    title: 'Connect power / battery LAST',
    desc: 'Connect the battery or USB cable only after you finish Phases 1 to 5. Then watch for heat.',
  },
];

const PHASE_KEYS = BUILD_PHASES.map((p) => p.key);

export function getBuildState(pid) {
  if (!pid) {
    return {
      phase: null,
      netId: null,
      mapOpen: false,
      pinoutOpen: false,
      autoWired: {},
      prepDone: false,
      solderDone: false,
      padsDone: false,
      checksDone: false,
      powerDone: false,
    };
  }
  if (!state.buildMode[pid]) {
    state.buildMode[pid] = {
      phase: null,
      netId: null,
      mapOpen: false,
      pinoutOpen: false,
      autoWired: {},
      prepDone: false,
      solderDone: false,
      padsDone: false,
      checksDone: false,
      powerDone: false,
    };
  }
  if (!state.buildMode[pid].autoWired) state.buildMode[pid].autoWired = {};
  return state.buildMode[pid];
}

export function isNetWiredInProject(proj, net) {
  if (!proj || !net) return false;
  if (net.suggested) return Boolean(getBuildState(proj.id).autoWired[net.id]);
  return Boolean(net.wired);
}

export function wiredProgressOfProject(proj) {
  const nets = proj?.nets || [];
  const total = nets.length;
  const done = nets.filter((n) => Boolean(n.wired)).length;
  return { done, total };
}

function netsForPhase(guide, phaseKey) {
  if (phaseKey === 'ground') return guide.groundNets;
  if (phaseKey === 'signals') return guide.signalNets;
  if (phaseKey === 'rails') return guide.railNets;
  if (phaseKey === 'power') return guide.powerNets;
  return [];
}

function findMcuItem(proj) {
  const items = proj?.items || [];
  const raw = items.find((x) => x.role === 'mcu') || items.find((x) => x.category === 'Microcontrollers');
  return raw ? resolveProjectItem(proj, raw.ref) : null;
}

function phaseStatus(proj, guide, b, phaseKey) {
  if (phaseKey === 'prep') {
    // Parts with loose pin headers must be soldered before any wire goes in.
    const needSolder = (guide.solder?.parts || []).length > 0;
    const needPads = (guide.pads?.pads || []).length > 0;
    return {
      done: Boolean(b.prepDone) && (!needSolder || Boolean(b.solderDone)) && (!needPads || Boolean(b.padsDone)),
      empty: false,
      badge: '',
    };
  }
  if (phaseKey === 'ground' || phaseKey === 'signals' || phaseKey === 'rails') {
    const list = netsForPhase(guide, phaseKey);
    const t = list.length;
    if (!t) return { done: true, empty: true, badge: '—' };
    const d = list.filter((n) => isNetWiredInProject(proj, n)).length;
    return { done: d === t, empty: false, badge: `${d}/${t}` };
  }
  if (phaseKey === 'checks') {
    const openIssues = guide.projectChecks.filter((c) => !c.done);
    const hasDanger = openIssues.some((c) => c.sev === 'danger');
    return {
      done: Boolean(b.checksDone) && !guide.powerStop,
      empty: false,
      warn: hasDanger,
      badge: (!b.checksDone || guide.powerStop) && openIssues.length ? `${openIssues.length}` : '',
    };
  }
  if (phaseKey === 'power') {
    if (guide.powerStop || firstIncompleteBefore(proj, guide, b, 'power')) return { done: false, empty: false, badge: '' };
    if (guide.powerNets.length) {
      const t = guide.powerNets.length;
      const d = guide.powerNets.filter((n) => isNetWiredInProject(proj, n)).length;
      return { done: d === t, empty: false, badge: `${d}/${t}` };
    }
    return { done: Boolean(b.powerDone), empty: false, badge: '' };
  }
  return { done: false, empty: false, badge: '' };
}

function resolveActivePhase(proj, guide, b) {
  // A tick in this tab only applies to the wiring and checks the user saw.
  const plan = JSON.stringify([
    proj.nets.map(n => [n.id, n.kind, n.rail, n.chain, n.wake, n.conns]),
    guide.projectChecks, proj.selected_variant_id,
  ]);
  if (b.plan !== plan) {
    b.plan = plan;
    b.autoWired = {};
    b.checksDone = false;
    b.powerDone = false;
  }
  if (guide.powerStop || firstIncompleteBefore(proj, guide, b, 'checks')) b.checksDone = false;
  if (!b.checksDone) b.powerDone = false;
  if (b.phase && PHASE_KEYS.includes(b.phase)) return b.phase;
  const { done } = wiredProgressOfProject(proj);
  if (done === 0 && !b.prepDone) {
    b.phase = 'prep';
    return 'prep';
  }
  for (const p of BUILD_PHASES) {
    if (p.key === 'prep' && done > 0) continue;
    const st = phaseStatus(proj, guide, b, p.key);
    if (!st.done && !st.empty) {
      b.phase = p.key;
      return p.key;
    }
  }
  b.phase = 'power';
  return 'power';
}

function currentPhaseNet(proj, phaseNets, b) {
  if (!phaseNets.length) return null;
  if (b.netId) {
    const hit = phaseNets.find((n) => n.id === b.netId);
    if (hit) return hit;
  }
  const firstOpen = phaseNets.find((n) => !isNetWiredInProject(proj, n)) || phaseNets[0];
  b.netId = firstOpen.id;
  return firstOpen;
}

/**
 * Find the earliest incomplete phase strictly before `activePhase` so every phase (2..6)
 * warns the user when earlier required steps are unfinished.
 */
function firstIncompleteBefore(proj, guide, b, activePhase) {
  const idx = PHASE_KEYS.indexOf(activePhase);
  if (idx <= 0) return null;
  for (let i = 0; i < idx; i++) {
    const p = BUILD_PHASES[i];
    const st = phaseStatus(proj, guide, b, p.key);
    if (!st.done && !st.empty) return p;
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
    const cur = currentPhaseNet(proj, phaseNets, b);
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
  return desc.wires.map((wire) => wire.map((s) => (s.pin ? `${s.name} (${s.pin})` : s.name)).join(' → ')).join(' / New wire: ');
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
    b.checksDone ||
    b.powerDone ||
    Object.values(b.autoWired || {}).some(Boolean);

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
    const st = phaseStatus(proj, guide, b, p.key);
    const isCur = p.key === activePhase;
    const cls = [
      'bpill',
      isCur ? 'cur' : '',
      st.done ? 'done' : '',
      st.empty ? 'empty' : '',
      st.warn ? 'is-warn' : '',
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
  const cur = phaseNets.length ? currentPhaseNet(proj, phaseNets, b) : null;
  const sub = cur ? `Highlighting: ${cur.name}` : 'Tap any wire to highlight it';
  return `<button type="button" class="bmap-tog-btn" data-build-map-toggle="${esc(proj.id)}" aria-expanded="${Boolean(
    b.mapOpen
  )}">
    <span class="bmap-tog-l">${mapIcon}<b>${b.mapOpen ? 'Hide wiring map' : 'Show wiring map'}</b></span>
    <span class="bmap-tog-r"><span class="dim">${esc(sub)}</span>${chevIcon}</span>
  </button>`;
}

function renderWirePhaseBody(proj, phaseNets, cur, phaseKey, b) {
  const guest = isGuest();
  const total = phaseNets.length;
  const doneInPhase = phaseNets.filter((n) => isNetWiredInProject(proj, n)).length;
  const allPhaseDone = total > 0 && doneInPhase === total;
  const curIdx = Math.max(0, phaseNets.findIndex((n) => n.id === cur.id));
  const curWired = isNetWiredInProject(proj, cur);
  const remainingOthers = phaseNets.some((n) => n.id !== cur.id && !isNetWiredInProject(proj, n));
  const curDesc = describeWireStep(proj, cur);
  const ws = warningsOfProject(proj).filter((w) => w.sev !== 'ok' && (w.on.nets || []).includes(cur.id));
  const checkIcon = sv('<path d="M5 13l4 4L19 7"/>');
  const chipIcon = sv('<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M9.5 4v3M14.5 4v3M9.5 17v3M14.5 17v3M4 9.5h3M4 14.5h3M17 9.5h3M17 14.5h3"/>');

  // Optional physical board pinout preview for known built-in microcontrollers (toggleable, collapsed by default)
  const mcu = findMcuItem(proj);
  const mcuStop = mcu ? curDesc.stops.find((s) => s.ref === mcu.ref) : null;
  const miniPinout = mcu && mcuStop ? renderMiniBoardPinout(mcu, mcuStop.pin) : null;
  const pinoutSectionHtml = miniPinout
    ? `<div class="bpinout-row">
        <button type="button" class="btn quiet bpinout-tog" data-build-pinout-toggle="${esc(proj.id)}" aria-expanded="${Boolean(
          b.pinoutOpen
        )}">
          ${chipIcon}<span>${b.pinoutOpen ? 'Hide board pinout' : `Show ${esc(miniPinout.title)} pinout`}</span>
        </button>
        ${
          b.pinoutOpen
            ? `<div class="mini-pinout-wrap">
                ${miniPinout.svg}
                <p class="faint mini-pinout-cap">Top view (chip facing up) · Highlighted: <b class="mono">${esc(
                  mcuStop.pin || 'GND'
                )}</b> · Always verify printed labels on your physical board.</p>
              </div>`
            : ''
        }
      </div>`
    : '';

  const stopsHtml = curDesc.wires.map((wire, index) => {
    const rows = wire
      .map((s) => {
        const bin = s.bin ? `<span class="faint mono">bin ${esc(s.bin)}</span>` : '';
        const missBadge = s.missing ? '<span class="tag bstop-miss">missing part</span>' : '';
        return `<div class="bstop${s.missing ? ' miss' : ''}">
          <div class="bstop-name"><b>${esc(s.name)}</b>${bin}${missBadge}</div>
          ${s.pin ? `<span class="bstop-pin mono">${esc(s.pin)}</span>` : '<span class="faint mono">—</span>'}
        </div>`;
      })
      .join('');
    if (cur.suggested || phaseKey === 'power' || wire.length < 2) return rows;
    return rows + `<build-jumper data-project="${esc(proj.id)}" data-net="${esc(cur.id)}" data-group="${index}"></build-jumper>`;
  }).join('<b>New wire</b>');

  const warnsHtml =
    ws.length || curDesc.tips.length
      ? `<div class="bstep-warns">
          ${ws
            .map(
              (w) =>
                `<div class="bwarn ${esc(w.sev)}"><span class="sev ${esc(w.sev)}">${sevGlyph(
                  w.sev,
                  false
                )}</span><span>${linkGlossaryTerms(w.t)}</span></div>`
            )
            .join('')}
          ${curDesc.tips
            .map(
              (t) =>
                `<div class="bwarn ${esc(t.sev)}"><span class="sev ${esc(t.sev === 'info' ? 'ok' : t.sev)}" style="${
                  t.sev === 'info' ? 'background:var(--ink-3)' : ''
                }">${t.sev === 'info' ? 'i' : sevGlyph(t.sev, false)}</span><span>${linkGlossaryTerms(esc(t.text))}</span></div>`
            )
            .join('')}
        </div>`
      : '';

  const rowsHtml = phaseNets
    .map((n, i) => {
      const isCur = n.id === cur.id;
      const wired = isNetWiredInProject(proj, n);
      return `<div class="brow ${isCur ? 'cur' : ''} ${wired ? 'done' : ''}" data-build-pick="${esc(n.id)}">
        ${
          guest
            ? `<span class="brow-guest ${wired ? 'ok' : ''}">${wired ? '✓' : '○'}</span>`
            : `<label class="brow-chk" title="${wired ? 'Undo' : 'Mark connected'}">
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
        ${wired ? '<span class="brow-done mono">done</span>' : ''}
      </div>`;
    })
    .join('');

  const primaryLabel = curWired
    ? '↺ Undo'
    : remainingOthers
    ? 'Done — next wire →'
    : `${checkIcon}Wire connected`;

  return `${
    allPhaseDone
      ? `<div class="bcheck-done">
          <span class="sev ok">✓</span>
          <span><b>All ${total} wire${total === 1 ? '' : 's'} in this phase connected.</b> Continue to the next phase when ready.</span>
        </div>`
      : ''
  }
  <div class="bstep ${curWired ? 'wired' : ''} ${phaseKey === 'power' ? 'power-last' : ''}">
    <div class="bstep-top">
      <span class="mono faint">Wire ${curIdx + 1} of ${total}</span>
      ${wireKindBadge(cur)}
      <b>${esc(cur.name)}</b>
      ${cur.suggested ? '<span class="tag bstep-sugg">Suggested — verify on board</span>' : ''}
      ${curWired ? '<span class="tag bstep-tag">✓ Connected</span>' : ''}
    </div>
    <p class="bstep-action">${esc(curDesc.action)}</p>
    <div class="bstep-conns">${stopsHtml}</div>
    ${pinoutSectionHtml}
    ${warnsHtml}
    <div class="bstep-acts${guest ? ' guest' : ''}">
      <button type="button" class="btn" data-build-step="${esc(proj.id)}|-1" ${curIdx <= 0 ? 'disabled' : ''}>← Prev</button>
      ${
        guest
          ? ''
          : `<button type="button" class="btn ${curWired ? '' : 'ink'} bstep-primary" data-build-mark="${esc(
              proj.id
            )}|${esc(cur.id)}">${primaryLabel}</button>`
      }
      <button type="button" class="btn" data-build-step="${esc(proj.id)}|1" ${curIdx >= total - 1 ? 'disabled' : ''}>Next →</button>
    </div>
  </div>
  ${total > 1 ? `<div class="blist" role="list" aria-label="Wires in this phase">${rowsHtml}</div>` : ''}`;
}

function renderIncompleteGuard(proj, guide, b, activePhase) {
  const blocker = firstIncompleteBefore(proj, guide, b, activePhase);
  if (!blocker) return '';
  const isDanger = blocker.key === 'prep' || activePhase === 'power';
  const msg =
    blocker.key === 'prep'
      ? `<b>Stop — complete Phase 1 (${esc(blocker.short)}) first.</b> Confirm USB and battery power are unplugged before wiring or moving on.`
      : activePhase === 'power'
      ? `<b>Stop — complete Phase ${blocker.num} (${esc(blocker.short)}) first.</b> Finish all ground, signal, power rail and safety checks before you connect power or a battery.`
      : `<b>Complete Phase ${blocker.num} (${esc(blocker.short)}) first.</b> Finish the earlier phases in order before you continue.`;

  return `<div class="bstop-guard ${isDanger ? 'danger' : 'caution'}">
      <div class="bstop-guard-txt">
        <span class="sev ${isDanger ? 'danger' : 'check'}">${isDanger ? '!' : '?'}</span>
        <span>${msg}</span>
      </div>
      <button type="button" class="btn" data-build-phase="${esc(proj.id)}|${blocker.key}">Go to Phase ${
    blocker.num
  }: ${esc(blocker.short)}</button>
    </div>`;
}

function renderSolderSection(proj, guide, b, guest) {
  const { parts, steps } = guide.solder || { parts: [], steps: [] };
  if (!parts.length) return '';
  return `<section class="bcheck-group bsolder" aria-label="Solder the pin headers">
      <span class="k">Solder the pin headers first</span>
      <p class="bstage-note">The pin headers of these parts are loose, so solder them before you connect any wire: <b>${parts
        .map(esc)
        .join(', ')}</b>.</p>
      <ol class="bprep-cards">
        ${steps.map((t, i) => `<li class="bprep-item"><span class="bprep-num">${i + 1}</span><span>${linkGlossaryTerms(esc(t))}</span></li>`).join('')}
      </ol>
      ${
        guest
          ? ''
          : `<label class="wire-check-row bstage-confirm">
              <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|solderDone" ${b.solderDone ? 'checked' : ''}>
              <span>The headers are soldered, and I checked every joint</span>
            </label>`
      }
    </section>`;
}

function renderPadSection(proj, guide, b, guest) {
  const { pads, steps } = guide.pads || { pads: [], steps: [] };
  if (!pads.length) return '';
  return `<section class="bcheck-group bpads" aria-label="Solder wires to pads">
      <span class="k">Solder wires to small pads</span>
      <p class="bstage-note">Some wires end on a solder pad, not on a header pin: <b>${pads
        .map((p) => `${esc(p.pin)} on ${esc(p.part)}`)
        .join(', ')}</b>. Solder these wires before you continue.</p>
      <ol class="bprep-cards">
        ${steps.map((t, i) => `<li class="bprep-item"><span class="bprep-num">${i + 1}</span><span>${linkGlossaryTerms(esc(t))}</span></li>`).join('')}
      </ol>
      ${
        guest
          ? ''
          : `<label class="wire-check-row bstage-confirm">
              <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|padsDone" ${b.padsDone ? 'checked' : ''}>
              <span>The pad wires are soldered and insulated, and the pads do not beep</span>
            </label>`
      }
    </section>`;
}

function renderUploadSection(guide) {
  const { language, steps } = guide.upload || { steps: [] };
  if (!steps.length) return '';
  const tool = language === 'micropython' ? 'MicroPython and Thonny' : 'the Arduino IDE';
  return `<section class="bcheck-group bupload" aria-label="Upload your program">
      <span class="k">Upload your program (${esc(tool)})</span>
      <ol class="bprep-cards">
        ${steps.map((t, i) => `<li class="bprep-item"><span class="bprep-num">${i + 1}</span><span>${esc(t)}</span></li>`).join('')}
      </ol>
    </section>`;
}

function renderActivePhaseStage(proj, guide, b, activePhase) {
  const guest = isGuest();
  const phaseIdx = Math.max(0, BUILD_PHASES.findIndex((p) => p.key === activePhase));
  const p = BUILD_PHASES[phaseIdx];
  const prevP = phaseIdx > 0 ? BUILD_PHASES[phaseIdx - 1] : null;
  const nextP = phaseIdx < BUILD_PHASES.length - 1 ? BUILD_PHASES[phaseIdx + 1] : null;
  const st = phaseStatus(proj, guide, b, activePhase);
  const guardHtml = renderIncompleteGuard(proj, guide, b, activePhase);

  const locked = activePhase === 'power' && (guardHtml || guide.powerStop);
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
      ${renderSolderSection(proj, guide, b, guest)}
      ${renderPadSection(proj, guide, b, guest)}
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
  } else if (activePhase === 'ground' || activePhase === 'signals' || activePhase === 'rails') {
    const phaseNets = netsForPhase(guide, activePhase);
    if (phaseNets.length) {
      const cur = currentPhaseNet(proj, phaseNets, b);
      bodyHtml = `${guardHtml}${renderWirePhaseBody(proj, phaseNets, cur, activePhase, b)}`;
    } else {
      const emptyMsg =
        activePhase === 'ground'
          ? 'No separate ground wires are listed for this project. Continue to Phase 3.'
          : activePhase === 'signals'
          ? 'No signal, sensor, or button wires are listed in this project. Continue to Phase 4.'
          : 'No separate 3.3 V or 5 V power rail wires are listed in this project. Continue to Phase 5.';
      bodyHtml = `${guardHtml}<p class="bstage-note">${emptyMsg}</p>`;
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
                  <span><b>${linkGlossaryTerms(esc(c.text))}</b>${c.detail ? `<br>${linkGlossaryTerms(esc(c.detail))}` : ''}</span>
                </div>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

    const remindersHtml = `<div class="bcheck-group">
        <span class="k">Physical &amp; safety checks before you turn on power</span>
        <div class="brem-list">
          ${guide.reminders
            .map(
              (r) => `<div class="bwarn ${esc(r.sev)}">
                <span class="sev ${esc(r.sev === 'info' ? 'ok' : r.sev)}" style="${
                  r.sev === 'info' ? 'background:var(--ink-3)' : ''
                }">${r.sev === 'info' ? 'i' : sevGlyph(r.sev, false)}</span>
                <span><b>${esc(r.title)}:</b> ${linkGlossaryTerms(esc(r.body))}</span>
              </div>`
            )
            .join('')}
        </div>
      </div>`;

    bodyHtml = `${guardHtml}${projectChecksHtml}${remindersHtml}${
      guide.powerStop ? `<p class="bstage-note">${esc(guide.powerStop)}</p>` : guest || guardHtml
        ? ''
        : `<label class="wire-check-row bstage-confirm">
            <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|checksDone" ${
            b.checksDone ? 'checked' : ''
          }>
            <span>I inspected every wire and safety check above</span>
          </label>`
    }`;
  } else if (activePhase === 'power') {
    if (guardHtml || guide.powerStop) {
      bodyHtml = guardHtml + (guide.powerStop ? `<p class="bstage-note">${esc(guide.powerStop)}</p>` : '');
    } else if (guide.powerNets.length) {
      const cur = currentPhaseNet(proj, guide.powerNets, b);
      bodyHtml = `${guardHtml}${renderWirePhaseBody(proj, guide.powerNets, cur, 'power', b)}`;
    } else {
      bodyHtml = `${guardHtml}
        <div class="bpower-usb">
          <ol class="bprep-cards">
            <li class="bprep-item"><span class="bprep-num">1</span><span>${esc(guide.usbStep)}</span></li>
            <li class="bprep-item"><span class="bprep-num">2</span><span>Look for a power LED (some boards have none, or turn it off on battery power). Hold a finger near, not on, each chip for a few seconds to feel for heat. Unplug at once if any chip, wire or battery gets warm or smells hot.</span></li>
            <li class="bprep-item"><span class="bprep-num">3</span><span>Open the <b>Code</b> tab to review or simulate your program before you upload it.</span></li>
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

  if (activePhase === 'power' && !guardHtml && !guide.powerStop) bodyHtml += renderUploadSection(guide);

  // Primary footer action button
  let nextBtnHtml = '';
  if (nextP && !(activePhase === 'checks' && (guide.powerStop || guardHtml))) {
    const isNonWireConfirm = !guest && (activePhase === 'prep' || activePhase === 'checks');
    if (isNonWireConfirm && !st.done) {
      const ctaText =
        activePhase === 'prep'
          ? `Power is OFF · Next: ${nextP.short} →`
          : `Checks done · Next: ${nextP.short} →`;
      nextBtnHtml = `<button type="button" class="btn ink" data-build-advance="${esc(proj.id)}|${activePhase}">${esc(
        ctaText
      )}</button>`;
    } else {
      nextBtnHtml = `<button type="button" class="btn${st.done ? ' ink' : ''}" data-build-phase="${esc(
        proj.id
      )}|${nextP.key}">Phase ${nextP.num}: ${esc(nextP.short)} →</button>`;
    }
  } else if (activePhase === 'power' && !guardHtml && !guide.powerStop) {
    nextBtnHtml = `<button type="button" class="btn${st.done ? ' ink' : ''}" data-view="code">Open Code tab →</button>`;
  }

  return `<div class="bstage-head">
      <div class="bstage-kicker">
        <span class="bphase-badge">Phase ${p.num} of ${BUILD_PHASES.length}</span>
        ${st.done ? '<span class="tag bstep-tag">✓ Complete</span>' : ''}
      </div>
      <h2>${locked ? 'Keep power off' : esc(p.title)}</h2>
      <p class="dim bstage-desc">${locked ? 'Leave USB power and the battery disconnected.' : esc(p.desc)}</p>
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
  const gndVisible = Boolean(state.showGnd);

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
            <span class="mapsep" aria-hidden="true"></span>
            <button class="btn gnd-tog" type="button" data-gnd-toggle aria-pressed="${gndVisible}" title="Show or hide Ground (GND) lines">
              <i class="gnd-sw" aria-hidden="true"></i><span>GND</span>
            </button>
          </div>
          <div class="mapstage" id="mapstage">${renderMapSvg(proj, { showGnd: gndVisible })}</div>
          <div class="map-floatbar" id="build-selbar-slot">${renderMapFloatBar(proj)}</div>
          <div class="maphint" aria-hidden="true">Drag to pan · Ctrl+scroll to zoom</div>
        </div>
        <div class="bmap-cap faint">
          Dimmed dashed lines = connected · Dark bottom rail = GND · Tap any wire to jump to its step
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

  // Sync .wired class on every SVG net group (both DB nets and suggested ground nets)
  const svg = document.getElementById('map');
  if (svg) {
    const allNets = mapNetsForProject(proj, { showGnd: true });
    const wiredById = new Map(allNets.map((n) => [n.id, isNetWiredInProject(proj, n)]));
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
  const needMapRebuild = phaseKey === 'ground' && !state.showGnd;
  if (needMapRebuild) state.showGnd = true;
  b.phase = phaseKey;
  const phaseNets = netsForPhase(guide, phaseKey);
  if (phaseNets.length) {
    const cur = currentPhaseNet(proj, phaseNets, b);
    state.sel = cur ? `net:${cur.id}` : null;
  } else {
    state.sel = null;
  }
  if (needMapRebuild || !syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
}

export function advanceBuildPhase(pid, currentPhaseKey, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj) return;
  const b = getBuildState(pid);
  if (currentPhaseKey === 'checks' && buildSafeGuide(proj).powerStop) return;
  if (!isGuest()) {
    if (currentPhaseKey === 'prep') b.prepDone = true;
    else if (currentPhaseKey === 'checks') b.checksDone = true;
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

export function toggleBuildPinout(pid, renderFn, applyMapFocusFn) {
  const b = getBuildState(pid);
  b.pinoutOpen = !b.pinoutOpen;
  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
}

export function selectBuildNetFromMap(pid, netId) {
  const proj = projectById(pid);
  if (!proj || !netId) return;
  const allNets = mapNetsForProject(proj, { showGnd: true });
  const net = allNets.find((n) => n.id === netId);
  if (!net) return;
  const b = getBuildState(pid);
  b.phase = netBuildPhase(net, proj);
  b.netId = netId;
}

export function selectBuildStep(pid, netId, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || !netId) return;
  const allNets = mapNetsForProject(proj, { showGnd: true });
  const net = allNets.find((n) => n.id === netId);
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
  const cur = currentPhaseNet(proj, phaseNets, b);
  const idx = Math.max(0, phaseNets.findIndex((n) => n.id === cur?.id));
  const nextIdx = Math.max(0, Math.min(phaseNets.length - 1, idx + delta));
  if (nextIdx === idx) return;
  selectBuildStep(pid, phaseNets[nextIdx].id, renderFn, applyMapFocusFn);
}

export function toggleBuildFlag(pid, flagKey, checked, renderFn, applyMapFocusFn) {
  if (isGuest()) return;
  const b = getBuildState(pid);
  if (checked && ['checksDone', 'powerDone'].includes(flagKey)) {
    const proj = projectById(pid);
    if (!proj || buildSafeGuide(proj).powerStop) return;
  }
  if (['prepDone', 'solderDone', 'padsDone', 'checksDone', 'powerDone'].includes(flagKey)) {
    b[flagKey] = Boolean(checked);
    if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();
  }
}

export async function toggleNetWired(pid, netId, wired, renderFn, applyMapFocusFn, { advance = false } = {}) {
  const proj = projectById(pid);
  if (!proj || isGuest()) return;
  const allNets = mapNetsForProject(proj, { showGnd: true });
  const net = allNets.find((n) => n.id === netId);
  if (!net) return;

  const b = getBuildState(pid);
  const nextVal = Boolean(wired);
  const prev = isNetWiredInProject(proj, net);

  if (net.suggested) {
    b.autoWired[netId] = nextVal;
  } else {
    net.wired = nextVal;
  }

  const inBuild = Boolean(document.getElementById('build-workbench'));
  if (advance && nextVal && inBuild) {
    const guide = buildSafeGuide(proj);
    const activePhase = resolveActivePhase(proj, guide, b);
    const phaseNets = netsForPhase(guide, activePhase);
    const curIdx = phaseNets.findIndex((n) => n.id === netId);
    const nextOpen =
      phaseNets.slice(curIdx + 1).find((n) => !isNetWiredInProject(proj, n)) ||
      phaseNets.slice(0, curIdx).find((n) => !isNetWiredInProject(proj, n));
    if (nextOpen) {
      b.netId = nextOpen.id;
      state.sel = `net:${nextOpen.id}`;
    }
  }

  if (!syncBuildStageInPlace(pid, applyMapFocusFn)) renderFn();

  if (net.suggested) return;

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
    checksDone: b.checksDone,
    powerDone: b.powerDone,
    autoWired: { ...b.autoWired },
    phase: b.phase,
  };

  nets.forEach((n) => {
    n.wired = false;
  });
  b.prepDone = false;
  b.checksDone = false;
  b.powerDone = false;
  b.autoWired = {};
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
