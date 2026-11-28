// Physical build checklist mode: guides a complete electronics novice through
// 6 safe physical phases (Power OFF -> Ground -> Signals -> Power rails ->
// Pre-power safety checks -> Connect power/battery LAST) while dimming wired lines on the Map.
import { api } from '../api.js';
import { state, esc, sv, projectById, isGuest, toast, sevGlyph } from '../state.js';
import { warningsOfProject } from '../rules.js';
import {
  buildSafeGuide,
  orderedBuildNets,
  netBuildPhase,
  describeWireStep,
  kindLabelOfNet,
} from '../build-guide.js';

const PHASE_META = {
  ground: { num: 2, label: 'Phase 2 · Ground (GND)' },
  signals: { num: 3, label: 'Phase 3 · Signal & module wire' },
  rails: { num: 4, label: 'Phase 4 · Power rail (still unpowered)' },
  power: { num: 6, label: 'Phase 6 · Connect power / battery LAST' },
};

export function getBuildState(pid) {
  if (!pid) return { active: false, netId: null, prepDone: false, gndDone: false };
  if (!state.buildMode[pid]) {
    state.buildMode[pid] = { active: false, netId: null, prepDone: false, gndDone: false };
  }
  return state.buildMode[pid];
}

export function isBuildModeActive(pid) {
  return Boolean(pid && !isGuest() && state.buildMode[pid]?.active);
}

export function getBuildCurrentNet(proj) {
  const nets = orderedBuildNets(proj);
  if (!nets.length) return null;
  const b = getBuildState(proj.id);
  if (b.netId) {
    const found = nets.find((n) => n.id === b.netId);
    if (found) return found;
  }
  const firstOpen = nets.find((n) => !n.wired) || nets[0];
  b.netId = firstOpen.id;
  return firstOpen;
}

export function wiredProgressOfProject(proj) {
  const nets = proj?.nets || [];
  const total = nets.length;
  const done = nets.filter((n) => Boolean(n.wired)).length;
  return { done, total };
}

function wireKindBadge(net) {
  const kind = net.kind || 'sig';
  return `<span class="bkind"><i style="background:var(--${esc(kind)})"></i>${esc(kindLabelOfNet(net))}</span>`;
}

function netEndpointsSummary(proj, net) {
  const desc = describeWireStep(proj, net);
  return desc.stops.map((s) => (s.pin ? `${s.name} (${s.pin})` : s.name)).join(' → ');
}

export function renderBuildChecklist(proj) {
  if (!proj || isGuest()) return '';
  const guide = buildSafeGuide(proj);
  const nets = guide.orderedNets;
  if (!nets.length) return '';

  const b = getBuildState(proj.id);
  const cur = getBuildCurrentNet(proj);
  const curIdx = Math.max(0, nets.findIndex((n) => n.id === cur.id));
  const curDesc = describeWireStep(proj, cur);
  const curPhaseMeta = PHASE_META[curDesc.phase] || PHASE_META.signals;
  const { done, total } = wiredProgressOfProject(proj);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const allDone = total > 0 && done === total;

  // Warn if user jumped ahead to Phase 6 (battery/power) before earlier wires are connected
  const earlierUnwired =
    curDesc.phase === 'power' &&
    nets.some((n) => netBuildPhase(n, proj) !== 'power' && !n.wired);

  const ws = warningsOfProject(proj).filter((w) => w.sev !== 'ok' && (w.on.nets || []).includes(cur.id));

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
    earlierUnwired || ws.length || curDesc.tips.length
      ? `<div class="bstep-warns">
          ${
            earlierUnwired
              ? '<div class="bwarn danger"><span class="sev danger">!</span><span><b>Stop — finish earlier steps first.</b> Connect all ground, signal, and power rail wires and review safety checks before connecting the battery or power source.</span></div>'
              : ''
          }
          ${ws
            .map(
              (w) =>
                `<div class="bwarn ${esc(w.sev)}"><span class="sev ${esc(w.sev)}">${sevGlyph(w.sev, false)}</span><span>${w.t}</span></div>`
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

  // Phase 1 (Prep) & Phase 2 (Auto-generated Ground) collapsible guide
  const gndListHtml = guide.autoGroundSteps.length
    ? `<div class="bgnd-block">
        <div class="bphase-subhead">
          <label class="wire-check-row">
            <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|gndDone" ${b.gndDone ? 'checked' : ''}>
            <span><b>Phase 2 · Ground (GND) connections</b> (${guide.autoGroundSteps.length})</span>
          </label>
        </div>
        ${
          b.gndDone
            ? ''
            : `<p class="dim bphase-note">Ground (GND) is the shared return path for electricity. Every part needs a GND wire even though the simplified Map hides GND lines.</p>
              <ul class="bgnd-list">${guide.autoGroundSteps
                .map(
                  (g) =>
                    `<li class="${g.warn ? 'warn' : ''}"><b>${esc(g.from)}</b> → <b>${esc(g.to)}</b><span class="dim"> — ${esc(
                      g.note
                    )}</span></li>`
                )
                .join('')}</ul>`
        }
      </div>`
    : '';

  const prepBoxHtml = `<div class="bphase-box">
    <div class="bphase-subhead">
      <label class="wire-check-row">
        <input class="tick" type="checkbox" data-build-flag="${esc(proj.id)}|prepDone" ${b.prepDone ? 'checked' : ''}>
        <span><b>Phase 1 · Before you start (Power OFF)</b></span>
      </label>
      <button type="button" class="btn quiet bphase-link" data-gotool="pinout">Check pinouts</button>
    </div>
    ${
      b.prepDone
        ? ''
        : `<ul class="bprep-list">${guide.prepSteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`
    }
    ${gndListHtml}
  </div>`;

  // Grouped wire checklist in strict safe build order
  const checkIcon = sv('<path d="M5 13l4 4L19 7"/>');
  const dlIcon = sv('<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>');
  const chevIcon = sv('<path d="m6 9 6 6 6-6"/>');
  const expOpen = state.menu === 'build-export';

  let lastPhase = '';
  const rowsHtml = nets
    .map((n, i) => {
      const ph = netBuildPhase(n, proj);
      const head =
        ph !== lastPhase
          ? `<div class="blist-head">${esc((PHASE_META[ph] || PHASE_META.signals).label)}</div>`
          : '';
      lastPhase = ph;
      const isCur = n.id === cur.id;
      const wired = Boolean(n.wired);
      return `${head}<div class="brow ${isCur ? 'cur' : ''} ${wired ? 'done' : ''}" data-build-pick="${esc(n.id)}">
        <label class="brow-chk" title="${wired ? 'Mark unwired' : 'Mark wired'}">
          <input class="tick" type="checkbox" data-wire-check="${esc(proj.id)}|${esc(n.id)}" ${wired ? 'checked' : ''} aria-label="Wire ${esc(n.name)} connected">
        </label>
        <i class="bdot" style="background:var(--${esc(n.kind || 'sig')})"></i>
        <div class="brow-txt">
          <b><span class="mono faint">${i + 1}.</span> ${esc(n.name)}</b>
          <span class="dim">${esc(netEndpointsSummary(proj, n))}</span>
        </div>
        ${wired ? '<span class="brow-done mono">wired</span>' : ''}
      </div>`;
    })
    .join('');

  // Phase 5: Pre-power safety checks & out-of-scope reminders
  const prePowerHtml = `<div class="bprepower">
    <span class="k">Phase 5 · Before you power on</span>
    ${
      guide.projectChecks.length
        ? `<div class="brem-list">${guide.projectChecks
            .map(
              (c) =>
                `<div class="bwarn ${esc(c.sev)}${c.done ? ' done' : ''}">
                  <span class="sev ${c.done ? 'done' : esc(c.sev)}">${sevGlyph(c.sev, c.done)}</span>
                  <span>${esc(c.text)}</span>
                </div>`
            )
            .join('')}</div>`
        : ''
    }
    <div class="brem-list">${guide.reminders
      .map(
        (r) =>
          `<div class="bwarn ${esc(r.sev)}">
            <span class="sev ${esc(r.sev === 'info' ? 'ok' : r.sev)}" style="${
              r.sev === 'info' ? 'background:var(--ink-3)' : ''
            }">${r.sev === 'info' ? 'i' : sevGlyph(r.sev, false)}</span>
            <span><b>${esc(r.title)}:</b> ${esc(r.body)}</span>
          </div>`
      )
      .join('')}</div>
    ${
      !guide.powerNets.length
        ? '<p class="dim bphase-note"><b>Phase 6 · Connect power last:</b> After finishing all checks above, plug the USB cable into your microcontroller to power on.</p>'
        : ''
    }
  </div>`;

  return `<section class="bcheck" id="build-panel" aria-label="Physical build checklist">
    <div class="bcheck-head">
      <div class="bcheck-title">
        <span class="k">physical build</span>
        <b class="num">${done}/${total} wires connected</b>
        <span class="meter" aria-hidden="true"><i style="width:${pct}%"></i></span>
      </div>
      <div class="bcheck-hacts">
        <div class="mn">
          <button type="button" class="btn mnb" data-menu="build-export" aria-expanded="${expOpen}" title="Export build steps as PNG, PDF, or Markdown">${dlIcon}<span>Export</span>${chevIcon}</button>
          <div class="mnp mnp-exp" ${expOpen ? '' : 'hidden'}>
            <button type="button" data-build-export="png">${dlIcon}<span>Download PNG</span></button>
            <button type="button" data-build-export="pdf">${dlIcon}<span>Download PDF</span></button>
            <button type="button" data-build-export="md">${dlIcon}<span>Download Markdown (.md)</span></button>
          </div>
        </div>
        <button type="button" class="btn quiet" data-build-reset="${esc(proj.id)}" ${done === 0 ? 'disabled' : ''}>Reset</button>
        <button type="button" class="btn quiet" data-build-toggle="${esc(proj.id)}">Exit</button>
      </div>
    </div>

    ${prepBoxHtml}

    ${
      allDone
        ? `<div class="bcheck-done">
            <span class="sev ok">✓</span>
            <span><b>All ${total} wires connected.</b> Complete Phase 5 checks below before turning power on.</span>
          </div>`
        : ''
    }

    <div class="bstep ${cur.wired ? 'wired' : ''} ${curDesc.phase === 'power' ? 'power-last' : ''}">
      <div class="bstep-top">
        <span class="bphase-badge">${esc(curPhaseMeta.label)}</span>
        <span class="mono faint">Wire ${curIdx + 1} of ${total}</span>
        ${wireKindBadge(cur)}
        <b>${esc(cur.name)}</b>
        ${cur.wired ? '<span class="tag bstep-tag">✓ Wired</span>' : ''}
      </div>
      <p class="bstep-action">${esc(curDesc.action)}</p>
      <div class="bstep-conns">${stopsHtml}</div>
      ${warnsHtml}
      <div class="bstep-acts">
        <button type="button" class="btn" data-build-step="${esc(proj.id)}|-1" ${total <= 1 ? 'disabled' : ''}>← Prev</button>
        <button type="button" class="btn ${cur.wired ? '' : 'ink'} bstep-primary" data-build-mark="${esc(proj.id)}|${esc(cur.id)}">
          ${cur.wired ? '↺ Mark unwired' : `${checkIcon}Mark wired`}
        </button>
        <button type="button" class="btn" data-build-step="${esc(proj.id)}|1" ${total <= 1 ? 'disabled' : ''}>Next →</button>
      </div>
    </div>

    <div class="blist" role="list">${rowsHtml}</div>
    ${prePowerHtml}
  </section>`;
}

export function syncBuildUiInPlace(pid, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj) return false;
  const wrap = document.getElementById('mapwrap');
  const slot = document.getElementById('build-panel-slot');
  if (!wrap || !slot) return false;

  const active = isBuildModeActive(pid);
  wrap.classList.toggle('build-on', active);

  // Sync .wired class on every SVG net group without rebuilding the SVG pan/zoom stage
  const svg = document.getElementById('map');
  if (svg) {
    const wiredById = new Map((proj.nets || []).map((n) => [n.id, Boolean(n.wired)]));
    svg.querySelectorAll('[data-sel^="net:"]').forEach((g) => {
      const nid = g.dataset.sel.slice(4);
      g.classList.toggle('wired', Boolean(wiredById.get(nid)));
    });
  }

  // Sync Build toggle button label & active state in Map toolbar
  const btn = wrap.querySelector('[data-build-toggle]');
  if (btn) {
    const { done, total } = wiredProgressOfProject(proj);
    btn.classList.toggle('ink', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = done > 0 ? `Build ${done}/${total}` : 'Build';
  }

  slot.innerHTML = active ? renderBuildChecklist(proj) : '';
  if (applyMapFocusFn) applyMapFocusFn(pid);
  return true;
}

export function toggleBuildMode(pid, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || isGuest()) return;
  const b = getBuildState(pid);
  b.active = !b.active;
  if (b.active) {
    const cur = getBuildCurrentNet(proj);
    state.sel = cur ? `net:${cur.id}` : null;
  } else if (state.sel && state.sel.startsWith('net:')) {
    state.sel = null;
  }
  if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();
}

export function toggleBuildFlag(pid, flagKey, checked, renderFn) {
  const b = getBuildState(pid);
  if (flagKey === 'prepDone' || flagKey === 'gndDone') {
    b[flagKey] = Boolean(checked);
    if (!syncBuildUiInPlace(pid)) renderFn();
  }
}

export function selectBuildStep(pid, netId, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || !netId) return;
  const b = getBuildState(pid);
  b.netId = netId;
  state.sel = `net:${netId}`;
  if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();
}

export function stepBuildWire(pid, delta, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  const nets = orderedBuildNets(proj);
  if (!nets.length) return;
  const cur = getBuildCurrentNet(proj);
  const idx = Math.max(0, nets.findIndex((n) => n.id === cur?.id));
  const nextIdx = (idx + delta + nets.length) % nets.length;
  selectBuildStep(pid, nets[nextIdx].id, renderFn, applyMapFocusFn);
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
  if (advance && nextVal && b.active) {
    const curIdx = nets.findIndex((n) => n.id === netId);
    const nextOpen =
      nets.slice(curIdx + 1).find((n) => !n.wired) ||
      nets.slice(0, curIdx).find((n) => !n.wired);
    if (nextOpen) {
      b.netId = nextOpen.id;
      state.sel = `net:${nextOpen.id}`;
    }
  }

  if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();

  try {
    const updated = await api.patchProjectNet(pid, netId, { wired: nextVal });
    if (updated && updated.id) {
      Object.assign(proj, updated);
    }
  } catch (err) {
    net.wired = prev;
    if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();
    toast(err.message || 'Could not update wire progress');
  }
}

export async function resetBuildProgress(pid, renderFn, applyMapFocusFn) {
  const proj = projectById(pid);
  if (!proj || isGuest()) return;
  const nets = orderedBuildNets(proj);
  const prevWiredIds = nets.filter((n) => n.wired).map((n) => n.id);
  if (!prevWiredIds.length) return;

  nets.forEach((n) => {
    n.wired = false;
  });
  const b = getBuildState(pid);
  if (nets[0]) {
    b.netId = nets[0].id;
    if (b.active) state.sel = `net:${nets[0].id}`;
  }
  if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();

  try {
    const updated = await api.resetProjectNetsWired(pid);
    if (updated && updated.id) Object.assign(proj, updated);
    toast('Build progress reset', async () => {
      prevWiredIds.forEach((nid) => {
        const n = (proj.nets || []).find((x) => x.id === nid);
        if (n) n.wired = true;
      });
      if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();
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
    if (!syncBuildUiInPlace(pid, applyMapFocusFn)) renderFn();
    toast(err.message || 'Could not reset build progress');
  }
}
