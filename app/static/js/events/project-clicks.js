// Click handlers for Projects list, wiring map, One part view, Code Lab, Wokwi export, and live simulator.
import { isGuest, state, projectById, toast } from '../state.js';
import {
  findMcuRef,
  applyMapFocus,
  initMapViewport,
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
import {
  setBuildPhase,
  advanceBuildPhase,
  toggleBuildMap,
  toggleBuildPinout,
  selectBuildStep,
  stepBuildWire,
  toggleNetWired,
  isNetWiredInProject,
  resetBuildProgress,
  syncBuildStageInPlace,
} from '../views/project-build.js';
import { mapNetsForProject } from '../build-guide.js';
import { exportProjectMap } from '../map-export.js';
import { exportBuildSteps } from '../build-export.js';

export function handleProjectClicks(e, tgt, { route, render, syncProjectTabUrl, updateProjectSelection, setMenuOpen }) {
  // Stop checkbox clicks from triggering parent row / warn inspector clicks (change event handles toggle)
  if (tgt.matches('input[data-done], input[data-wire-check], input[data-map-export-steps], input[data-build-flag], input[data-build-gnd]')) {
    e.stopPropagation();
    return true;
  }

  // Physical build workbench actions
  const syncProject = (pid) => {
    if (!updateProjectSelection || !updateProjectSelection(pid, false)) applyMapFocus(pid);
  };
  const buildPhase = tgt.closest('[data-build-phase]');
  if (buildPhase) {
    const [pid, phaseKey] = buildPhase.dataset.buildPhase.split('|');
    setBuildPhase(pid, phaseKey, render, applyMapFocus);
    return true;
  }
  const buildAdv = tgt.closest('[data-build-advance]');
  if (buildAdv) {
    const [pid, phaseKey] = buildAdv.dataset.buildAdvance.split('|');
    advanceBuildPhase(pid, phaseKey, render, applyMapFocus);
    return true;
  }
  const buildMapTog = tgt.closest('[data-build-map-toggle]');
  if (buildMapTog) {
    toggleBuildMap(buildMapTog.dataset.buildMapToggle, render, initMapViewport, applyMapFocus);
    return true;
  }
  const buildPinoutTog = tgt.closest('[data-build-pinout-toggle]');
  if (buildPinoutTog) {
    toggleBuildPinout(buildPinoutTog.dataset.buildPinoutToggle, render, applyMapFocus);
    return true;
  }
  if (tgt.closest('[data-gnd-toggle]')) {
    state.showGnd = !state.showGnd;
    render();
    return true;
  }
  if (tgt.closest('[data-build-clear-sel]')) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    state.sel = null;
    if (pid) {
      applyMapFocus(pid);
      syncBuildStageInPlace(pid, applyMapFocus);
    }
    return true;
  }
  const buildStep = tgt.closest('[data-build-step]');
  if (buildStep) {
    const [pid, delta] = buildStep.dataset.buildStep.split('|');
    stepBuildWire(pid, Number(delta), render, applyMapFocus);
    return true;
  }
  const buildMark = tgt.closest('[data-build-mark]');
  if (buildMark) {
    if (isGuest()) return true;
    const [pid, nid] = buildMark.dataset.buildMark.split('|');
    const proj = projectById(pid);
    const net = mapNetsForProject(proj, { showGnd: true }).find((n) => n.id === nid);
    if (net) {
      const curWired = isNetWiredInProject(proj, net);
      toggleNetWired(pid, nid, !curWired, render, applyMapFocus, { advance: !curWired });
    }
    return true;
  }
  const buildPick = tgt.closest('[data-build-pick]');
  if (buildPick) {
    if (tgt.closest('.brow-chk')) return true;
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) selectBuildStep(pid, buildPick.dataset.buildPick, render, applyMapFocus);
    return true;
  }
  const buildReset = tgt.closest('[data-build-reset]');
  if (buildReset) {
    if (isGuest() || buildReset.disabled) return true;
    resetBuildProgress(buildReset.dataset.buildReset, render, applyMapFocus);
    return true;
  }
  const mapModeBtn = tgt.closest('[data-map-mode]');
  if (mapModeBtn) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    if (pid) {
      const mode = mapModeBtn.dataset.mapMode;
      state.mapMode[pid] = mode;
      syncProjectTabUrl(pid, mode === 'one-part' || mode === 'breadboard' ? mode : 'map');
      render();
    }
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
      const nextView = viewBtn.dataset.view;
      state.projView[pid] = nextView;
      state.sel = null;
      const urlKey = nextView === 'map' && state.mapMode[pid] === 'one-part' ? 'one-part' : nextView;
      syncProjectTabUrl(pid, urlKey);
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
    if (setMenuOpen) setMenuOpen(null);
    if (proj && !mapExp.disabled) {
      mapExp.disabled = true;
      exportProjectMap(proj, mapExp.dataset.mapExport, { includeBuildSteps: Boolean(state.mapExportSteps) })
        .catch((err) => toast(err.message || 'Could not export wiring map'))
        .finally(() => {
          mapExp.disabled = false;
        });
    }
    return true;
  }
  const buildExp = tgt.closest('[data-build-export]');
  if (buildExp) {
    const r = route();
    const pid = r.startsWith('p-') ? r.slice(2) : null;
    const proj = pid ? projectById(pid) : null;
    if (setMenuOpen) setMenuOpen(null);
    if (proj && !buildExp.disabled) {
      buildExp.disabled = true;
      exportBuildSteps(proj, buildExp.dataset.buildExport)
        .catch((err) => toast(err.message || 'Could not export build steps'))
        .finally(() => {
          buildExp.disabled = false;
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
        if (focBtn.dataset.mapModeTo) state.mapMode[pid] = focBtn.dataset.mapModeTo;
        syncProjectTabUrl(pid, focBtn.dataset.mapModeTo === 'one-part' ? 'one-part' : focBtn.dataset.viewTo);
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
