// Click handlers for Projects list, wiring map, One part view, Code Lab, Wokwi export, and live simulator.
import { isGuest, state, projectById, toast } from '../state.js';
import {
  findMcuRef,
  applyMapFocus,
  zoomMapViewport,
  toggleProjectArchive,
} from '../views/projects.js';
import {
  saveProjectCodeAction,
  generateProjectStarterAction,
  setProjectCodeLanguage,
  copyProjectCodeAction,
  toggleWokwiExportAction,
  closeWokwiExportAction,
  dismissCodeExplainAction,
  copyWokwiDiagramAction,
  copyWokwiSketchAction,
  copyWokwiLibrariesAction,
  simPlayPauseAction,
  simStepAction,
  simResetAction,
  simToggleSpeedAction,
  simClearSerialAction,
  simUpdateInputAction,
  jumpToCodeLine,
  updateCodeLivePanels,
} from '../views/project-code.js';
import { exportProjectMap } from '../map-export.js';

export function handleProjectClicks(e, tgt, { route, render, syncProjectTabUrl }) {
  // Stop checkbox click inside check-row from opening warn inspector (change event handles toggle)
  if (tgt.matches('input[data-done]')) {
    e.stopPropagation();
    return true;
  }

  const ptab = tgt.closest('[data-ptab]');
  if (ptab) {
    state.ptab = ptab.dataset.ptab;
    render();
    return true;
  }
  const tagf = tgt.closest('[data-tagf]');
  if (tagf) {
    const t = tagf.dataset.tagf;
    state.tagf = state.tagf === t ? null : t;
    render();
    return true;
  }
  const archBtn = tgt.closest('[data-archive]');
  if (archBtn) {
    if (isGuest()) return true;
    toggleProjectArchive(archBtn.dataset.archive, render);
    return true;
  }
  const viewBtn = tgt.closest('[data-view]');
  if (viewBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) {
      state.projView[pid] = viewBtn.dataset.view;
      syncProjectTabUrl(pid, viewBtn.dataset.view);
      render();
    }
    return true;
  }
  const codeLangBtn = tgt.closest('[data-code-lang]');
  if (codeLangBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) setProjectCodeLanguage(pid, codeLangBtn.dataset.codeLang, render);
    return true;
  }
  const codeActBtn = tgt.closest('[data-code-act]');
  if (codeActBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    const act = codeActBtn.dataset.codeAct;
    if (pid) {
      if (act === 'save') saveProjectCodeAction(pid, render);
      else if (act === 'generate') generateProjectStarterAction(pid, render);
      else if (act === 'copy') copyProjectCodeAction(pid);
      else if (act === 'wokwi') toggleWokwiExportAction(pid);
      else if (act === 'wokwi-close') closeWokwiExportAction(pid);
      else if (act === 'clear-sel') {
        state.sel = null;
        applyMapFocus(pid);
        updateCodeLivePanels(projectById(pid));
      } else if (act === 'clear-explain') dismissCodeExplainAction(pid);
      else if (act === 'wokwi-copy') copyWokwiDiagramAction(pid);
      else if (act === 'wokwi-sketch') copyWokwiSketchAction(pid);
      else if (act === 'wokwi-libs') copyWokwiLibrariesAction(pid);
    }
    return true;
  }
  const codeRefBtn = tgt.closest('[data-code-net], [data-code-node], [data-code-line]');
  if (codeRefBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) {
      if (codeRefBtn.dataset.codeNet) {
        state.sel = `net:${codeRefBtn.dataset.codeNet}`;
        applyMapFocus(pid);
        updateCodeLivePanels(projectById(pid));
      } else if (codeRefBtn.dataset.codeNode) {
        state.sel = `node:${codeRefBtn.dataset.codeNode}`;
        applyMapFocus(pid);
        updateCodeLivePanels(projectById(pid));
      }
      const ln = Number(codeRefBtn.dataset.codeLine);
      if (Number.isFinite(ln) && ln > 0) jumpToCodeLine(ln, pid, { scrollToEditor: true });
    }
    return true;
  }
  const simActBtn = tgt.closest('[data-sim-act]');
  if (simActBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    const act = simActBtn.dataset.simAct;
    if (pid) {
      if (act === 'play') simPlayPauseAction(pid);
      else if (act === 'step') simStepAction(pid);
      else if (act === 'speed') simToggleSpeedAction(pid);
      else if (act === 'reset') simResetAction(pid);
      else if (act === 'clear-serial') simClearSerialAction(pid);
    }
    return true;
  }
  const simBtn = tgt.closest('[data-sim-btn]');
  if (simBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) {
      const pressed = !simBtn.classList.contains('ink');
      simUpdateInputAction(pid, simBtn.dataset.simBtn, { pressed });
    }
    return true;
  }
  const simTog = tgt.closest('[data-sim-toggle]');
  if (simTog) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) {
      const on = !simTog.classList.contains('ink');
      simUpdateInputAction(pid, simTog.dataset.simToggle, { on });
    }
    return true;
  }
  const zoomBtn = tgt.closest('[data-zoom]');
  if (zoomBtn) {
    zoomMapViewport(zoomBtn.dataset.zoom);
    return true;
  }
  const mapExp = tgt.closest('[data-map-export]');
  if (mapExp) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    const proj = pid ? projectById(pid) : null;
    if (proj && !mapExp.disabled) {
      mapExp.disabled = true;
      exportProjectMap(proj, mapExp.dataset.mapExport)
        .catch((err) => toast(err.message || 'Could not export wiring map'))
        .finally(() => {
          mapExp.disabled = false;
        });
    }
    return true;
  }
  const focBtn = tgt.closest('[data-focus]');
  if (focBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) {
      const proj = projectById(pid);
      const nextRef = focBtn.dataset.focus;
      const curRef = state.focusRef[pid] || (proj ? findMcuRef(proj) : null);
      if (focBtn.dataset.viewTo) {
        state.projView[pid] = focBtn.dataset.viewTo;
        syncProjectTabUrl(pid, focBtn.dataset.viewTo);
        state.trail[pid] = [];
        state.sel = null;
      } else {
        if (curRef && curRef !== nextRef) {
          const tr = state.trail[pid] || [];
          const existingIdx = tr.indexOf(nextRef);
          state.trail[pid] = existingIdx >= 0 ? tr.slice(0, existingIdx) : [...tr, curRef].slice(-6);
        } else if (!curRef) {
          state.trail[pid] = [];
        }
        if (state.sel) {
          const isDesktop = !window.matchMedia('(max-width: 980px)').matches;
          state.sel = isDesktop && state.sel.startsWith('node:') ? `node:${nextRef}` : null;
        }
      }
      state.focusRef[pid] = nextRef;
      render();
    }
    return true;
  }

  return false;
}
