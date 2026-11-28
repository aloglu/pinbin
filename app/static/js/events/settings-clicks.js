// Click handlers for the Settings screen (appearance, bins, assistant/MCP, guest pass, backups, wipe).
import { api } from '../api.js';
import { state, toast } from '../state.js';
import {
  patchMcpSetting,
  rotateMcpTokenNow,
  toggleGuestPassNow,
  rotateGuestPassNow,
  wipeEverythingNow,
} from '../views/settings.js';

export function handleSettingsClicks(e, tgt, { render, persistUiSetting, loadAllData }) {
  const setSec = tgt.closest('[data-setsec]');
  if (setSec) {
    e.preventDefault();
    state.set.sec = setSec.dataset.setsec;
    state.set.confirm = null;
    state.set.renaming = null;
    render();
    window.scrollTo(0, 0);
    return true;
  }
  const uiSet = tgt.closest('[data-ui-set]');
  if (uiSet) {
    const [k, v] = uiSet.dataset.uiSet.split('|');
    if (k === 'view_mode') state.inv.view = v;
    persistUiSetting({ [k]: v });
    render();
    return true;
  }
  const uiTog = tgt.closest('[data-ui-tog]');
  if (uiTog) {
    const k = uiTog.dataset.uiTog;
    const curVal = state.config.ui_settings[k] !== false;
    persistUiSetting({ [k]: !curVal });
    render();
    return true;
  }
  const renBtn = tgt.closest('[data-rename-bin]');
  if (renBtn) {
    state.set.renaming = renBtn.dataset.renameBin;
    render();
    const inp = document.querySelector('[data-renform] input');
    if (inp) {
      inp.focus();
      inp.select();
    }
    return true;
  }
  const copyBtn = tgt.closest('[data-copy]');
  if (copyBtn) {
    const txt = copyBtn.dataset.copy;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(
        () => toast('Copied to clipboard'),
        () => toast('Copy failed')
      );
    } else {
      toast(txt);
    }
    return true;
  }
  const mcpSet = tgt.closest('[data-mcp-set]');
  if (mcpSet) {
    const [k, v] = mcpSet.dataset.mcpSet.split('|');
    patchMcpSetting({ [k]: v }, render);
    return true;
  }
  const mcpTog = tgt.closest('[data-mcp-tog]');
  if (mcpTog) {
    const k = mcpTog.dataset.mcpTog;
    const curVal = Boolean(state.set.mcp && state.set.mcp[k]);
    patchMcpSetting({ [k]: !curVal }, render);
    return true;
  }
  if (tgt.closest('[data-tok-tog]')) {
    state.set.tokenShown = !state.set.tokenShown;
    render();
    return true;
  }
  if (tgt.closest('[data-guest-tog]')) {
    toggleGuestPassNow(render);
    return true;
  }
  if (tgt.closest('[data-guest-link-tog]')) {
    state.set.guestLinkShown = !state.set.guestLinkShown;
    render();
    return true;
  }
  const confOpen = tgt.closest('[data-confirm]');
  if (confOpen) {
    const id = confOpen.dataset.confirm;
    state.set.confirm = state.set.confirm === id ? null : id;
    state.set.wipeText = '';
    render();
    if (state.set.confirm === 'wipe') {
      const inp = document.getElementById('wipeIn');
      if (inp) inp.focus();
    }
    return true;
  }
  if (tgt.closest('[data-confirm-cancel]')) {
    state.set.confirm = null;
    state.set.wipeText = '';
    render();
    return true;
  }
  const confDo = tgt.closest('[data-confirm-do]');
  if (confDo) {
    const id = confDo.dataset.confirmDo;
    if (id === 'token') rotateMcpTokenNow(render);
    else if (id === 'guest-rotate') rotateGuestPassNow(render);
    else if (id === 'restore') {
      const inp = document.getElementById('restoreZipInput');
      if (inp) inp.click();
    } else if (id === 'wipe' && state.set.wipeText === 'delete') {
      wipeEverythingNow(loadAllData);
    }
    return true;
  }
  if (tgt.closest('[data-backup-dl]')) {
    setTimeout(() => {
      api
        .getConfig()
        .then((cfg) => {
          state.config = cfg;
          render();
        })
        .catch(() => {});
    }, 1000);
    return true;
  }

  return false;
}
