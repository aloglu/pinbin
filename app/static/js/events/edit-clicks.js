// Click handlers and unsaved-changes leave guards for Edit Part, Edit Project, and Edit Shopping Item pages.
import { state, navigate, projectSlug } from '../state.js';
import {
  clearPartDraft,
  dirtyPartCount,
  clearPhotoSlot,
  scrapeStoreIntoDraft,
  savePartEdit,
  removePartWithUndo,
} from '../views/edit-part.js';
import {
  clearProjectDraft,
  dirtyProjectCount,
  addOwnedPartToProjectDraft,
  addNewBuyItemToProjectDraft,
  addNetToProjectDraft,
  saveProjectEdit,
  deleteProjectWithUndo,
} from '../views/edit-project.js';
import {
  clearItemDraft,
  dirtyItemCount,
  saveItemEdit,
  removeItemWithUndo,
} from '../views/edit-item.js';

function interceptDirtyLink(e, tgt, dirtyCount, render) {
  const lk = tgt.closest('a[href]');
  if (lk && !lk.dataset.jump && !lk.hasAttribute('download') && lk.target !== '_blank' && dirtyCount > 0) {
    const u = new URL(lk.getAttribute('href'), location.origin);
    if (u.origin === location.origin) {
      e.preventDefault();
      state.leaveTo = u.pathname + u.search;
      render();
      const sb = document.querySelector('.savebar');
      if (sb) sb.scrollIntoView({ block: 'end' });
      return true;
    }
  }
  return false;
}

export function handleEditClicks(e, tgt, { render }) {
  if (!document.querySelector('.edit')) return false;

  // Edit Part interactions & unsaved leave guard
  if (state.partDraft) {
    if (interceptDirtyLink(e, tgt, dirtyPartCount(), render)) return true;
    if (tgt.closest('[data-stay]')) {
      state.leaveTo = null;
      render();
      return true;
    }
    if (tgt.closest('[data-discard]')) {
      const to = state.leaveTo || '/inventory';
      clearPartDraft();
      navigate(to);
      return true;
    }
    if (tgt.closest('[data-esave]')) {
      savePartEdit(render);
      return true;
    }
    const d = state.partDraft;
    const dr = tgt.closest('[data-delrow]');
    if (dr) {
      const [k, i] = dr.dataset.delrow.split('|');
      d[k].splice(Number(i), 1);
      render();
      return true;
    }
    const ar = tgt.closest('[data-addrow]');
    if (ar) {
      const k = ar.dataset.addrow;
      d[k].push(k === 'care' ? ['info', ''] : ['', '']);
      render();
      const ins = document.querySelectorAll(`[data-row^="${k}|${d[k].length - 1}|"]`);
      if (ins.length) ins[0].focus();
      return true;
    }
    const ds = tgt.closest('[data-dset]');
    if (ds) {
      const [k, v] = ds.dataset.dset.split('|');
      d[k] = v;
      render();
      return true;
    }
    const dt = tgt.closest('[data-dtoggle]');
    if (dt) {
      const [k, v] = dt.dataset.dtoggle.split('|');
      d[k] = d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v];
      render();
      return true;
    }
    const dq = tgt.closest('[data-dqty]');
    if (dq) {
      const [k, v] = dq.dataset.dqty.split('|');
      d[k] = Math.max(0, Number(d[k] || 0) + Number(v));
      render();
      return true;
    }
    const bs = tgt.closest('[data-binset]');
    if (bs) {
      d.bin = bs.dataset.binset;
      render();
      return true;
    }
    const up = tgt.closest('[data-unphoto]');
    if (up) {
      clearPhotoSlot(up.dataset.unphoto || 'photo');
      render();
      return true;
    }
    if (tgt.closest('[data-fetchstore]')) {
      scrapeStoreIntoDraft(render);
      return true;
    }
    const pr = tgt.closest('[data-premove]');
    if (pr) {
      removePartWithUndo(pr.dataset.premove, render);
      return true;
    }
  }

  // Edit Project interactions & unsaved leave guard
  if (state.projDraft) {
    if (interceptDirtyLink(e, tgt, dirtyProjectCount(), render)) return true;
    if (tgt.closest('[data-stay]')) {
      state.leaveTo = null;
      render();
      return true;
    }
    if (tgt.closest('[data-discard]')) {
      const to =
        state.leaveTo ||
        (state.projDraft.id ? `/projects/${encodeURIComponent(projectSlug(state.projDraft.id))}` : '/projects');
      clearProjectDraft();
      navigate(to);
      return true;
    }
    if (tgt.closest('[data-psave]')) {
      saveProjectEdit(render);
      return true;
    }
    const delProj = tgt.closest('[data-projdelete]');
    if (delProj) {
      deleteProjectWithUndo(delProj.dataset.projdelete, render);
      return true;
    }
    const d = state.projDraft;
    const pdr = tgt.closest('[data-pdelrow]');
    if (pdr) {
      const [k, i] = pdr.dataset.pdelrow.split('|');
      d[k].splice(Number(i), 1);
      render();
      return true;
    }
    const addMode = tgt.closest('[data-adding]');
    if (addMode) {
      const m = addMode.dataset.adding;
      d.adding = d.adding === m ? null : m;
      render();
      const focusInp = document.querySelector(d.adding === 'buy' ? '[data-pf="buyName"]' : '[data-pf="q"]');
      if (focusInp) focusInp.focus();
      return true;
    }
    const padd = tgt.closest('[data-padd]');
    if (padd) {
      addOwnedPartToProjectDraft(padd.dataset.padd);
      render();
      return true;
    }
    if (tgt.closest('[data-buyadd]')) {
      addNewBuyItemToProjectDraft();
      render();
      return true;
    }
    if (tgt.closest('[data-netadd]')) {
      addNetToProjectDraft();
      render();
      return true;
    }
    const tagDel = tgt.closest('[data-dtagdel]');
    if (tagDel) {
      d.tags = d.tags.filter((t) => t !== tagDel.dataset.dtagdel);
      render();
      return true;
    }
  }

  // Edit Shopping Item interactions & unsaved leave guard
  if (state.itemDraft) {
    if (interceptDirtyLink(e, tgt, dirtyItemCount(), render)) return true;
    if (tgt.closest('[data-stay]')) {
      state.leaveTo = null;
      render();
      return true;
    }
    if (tgt.closest('[data-discard]')) {
      const to = state.leaveTo || '/shopping';
      clearItemDraft();
      navigate(to);
      return true;
    }
    if (tgt.closest('[data-isave]')) {
      saveItemEdit(render);
      return true;
    }
    const irem = tgt.closest('[data-iremove]');
    if (irem) {
      removeItemWithUndo(irem.dataset.iremove, render);
      return true;
    }
    const d = state.itemDraft;
    const osel = tgt.closest('[data-osel]');
    if (osel) {
      d.sel = Number(osel.dataset.osel);
      render();
      return true;
    }
    const idr = tgt.closest('[data-idelrow]');
    if (idr) {
      const [k, i] = idr.dataset.idelrow.split('|');
      const idx = Number(i);
      if (k === 'offers' && d.offers.length <= 1) {
        d.offers[0] = [null, '', '', ''];
      } else {
        d[k].splice(idx, 1);
        if (k === 'offers' && d.sel >= d.offers.length) d.sel = Math.max(0, d.offers.length - 1);
      }
      render();
      return true;
    }
    const iar = tgt.closest('[data-iaddrow]');
    if (iar) {
      const k = iar.dataset.iaddrow;
      if (k === 'offers') d.offers.push([null, '', '', '']);
      else if (k === 'care') d.care.push(['info', '']);
      else d[k].push(['', '']);
      render();
      const ins = document.querySelectorAll(`[data-irow^="${k}|${d[k].length - 1}|"]`);
      if (ins.length) ins[0].focus();
      return true;
    }
    const iset = tgt.closest('[data-iset]');
    if (iset) {
      const [k, v] = iset.dataset.iset.split('|');
      d[k] = v;
      render();
      return true;
    }
    const itog = tgt.closest('[data-itoggle]');
    if (itog) {
      const [k, v] = itog.dataset.itoggle.split('|');
      d[k] = d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v];
      render();
      return true;
    }
    const iqty = tgt.closest('[data-iqty]');
    if (iqty) {
      const [k, v] = iqty.dataset.iqty.split('|');
      d[k] = Math.max(1, Number(d[k] || 1) + Number(v));
      render();
      return true;
    }
  }

  return false;
}
