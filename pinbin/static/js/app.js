// The start of the page. It listens to the person and to the server, and then draws the page for the first time.
import { ST } from './state.js';
import { onList, orderOf, take } from './records.js';
import { $, $$, grow, small, sure, toast } from './dom.js';
import { M3, boot3, stopModels } from './engine/models/index.js';
import { FIND, findCount, findHash, findHue, findSize, ohmsOf, openFind } from './resistor.js';
import { hooks } from './changes.js';
import { forgetWants, saveWaiting } from './projects.js';
import { entry, goBack, goTo, isList, itemOf, keepAt, key, keyOf, look0, onPage, pageOf, route, setQ, urlOf, went } from './router.js';
import { planNow, stepNow } from './project-view.js';
import { FLAT, is3, resetView, setBoard, setMode, setSide, turnOver, view, zoomBy } from './part-view.js';
import { chooseBackup, homeScreen, shareBackup } from './backup.js';
import { setTo } from './settings.js';
import { copyMcp, newPasskey, removeAgent, removePasskey, renamePasskey, signOut, takeKeys } from './keys.js';
import { sendList, share, shareAll, takeLinks } from './share.js';
import { NEW, nameIt, tapWord } from './details.js';
import { KEEP, closeSearch, list, openSearch, rowsIn, seek, showArchive, step } from './list.js';
import { DOES, allArrived, count, goInside, inProject, news, pick, saveCount, saveField, typing, write, written } from './actions.js';
import { forgetName, naming, removeSpot, saveSpot, spotWork } from './places.js';
import { older } from './log.js';
import { putPart, showGap } from './missing.js';
import { decide, lookIn, moveTo } from './organizers.js';
import { editing, forgetEdit, inEditor, isPress, nextDrawer, removeOrganizer, saveOrganizer, unsaved } from './organizer-edit.js';
import { chosenParts, findParts, forgetParts, putPress, tick } from './put-parts.js';
import { paint } from './page.js';
import './gestures.js';

document.addEventListener('keydown', e => { if ((e.key == 'Enter' || e.key == ' ') && e.target.matches?.('g[role=button]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(FLAT).map(([k, c]) => `<linearGradient id="${k}"><stop stop-color="${c}"/></linearGradient>`).join('')}<pattern id="grille" width=".9" height=".9" patternUnits="userSpaceOnUse"><circle cx=".45" cy=".45" r=".2" fill="#17191b"/></pattern></defs></svg>`);
for (const e of ['pointerdown', 'wheel']) addEventListener(e, () => { ST.glide = null; }, { capture: true, passive: true }); // The person takes over

// ---- Painting
// A press goes down and then up. If the page draws its controls again in between, the button under the finger is a new one and the press is lost. So a paint waits until the person lets go.
let letGo;
const released = () => { clearTimeout(letGo); ST.held = false; if (ST.owed) setTimeout(() => ST.owed && paint(ST.owed)); };
addEventListener('pointerdown', () => { clearTimeout(letGo); ST.held = true; }, true);
addEventListener('pointerup', () => { clearTimeout(letGo); letGo = setTimeout(released, 100); }, true); // On a touch screen, the click comes a little later
for (const e of ['click', 'pointercancel']) addEventListener(e, released, true);
addEventListener('blur', released); // The window itself, not a control in it
// Work that is not saved yet, on a page of an organizer. A press that leads away asks first. After the Back of the browser, the work is still there
const work = () => { const [, id, what] = /^set-storage:([^:]+)(?::(.+))?$/.exec(ST.cur ? key(ST.cur) : '') || []; return !!id && onPage() && (id[0] == '=' && spotWork(id, what) || (id == '+' ? unsaved('') : what == 'change' ? unsaved(id) : !!what && chosenParts(`set-storage:${id}:${what}`) > 0)); };
const away = go => work() ? sure('Leave without saving', 'Your changes on this page are not saved.', 'Leave', () => { forgetEdit(); forgetParts(); forgetName(); go(); }) : go();
// The browser asks too when somebody closes it. It hears about this only while there is such work, because a page that always listens is slower to come back
const leaving = e => { if (work()) e.preventDefault(); };
let watch = 0; const watching = () => { clearTimeout(watch); if (!work()) return removeEventListener('beforeunload', leaving); addEventListener('beforeunload', leaving); watch = setTimeout(watching, 300); };
for (const what of ['input', 'change', 'click', 'keyup', 'popstate']) addEventListener(what, () => { clearTimeout(watch); watch = setTimeout(watching); });
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-page],[data-back]');
  if (a) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // The browser opens another tab or window
    e.preventDefault(); saveCount();
    if (work()) return away(() => { if (a.dataset.back !== undefined) goBack(a.dataset.back); else if (a.closest('#rows')) goInside(a.dataset.page); else goTo(a.dataset.page); });
    if (a.dataset.back !== undefined) return goBack(a.dataset.back);
    const to = a.dataset.page;
    if (to == ST.list && !(small() && route())) return ST.q ? closeSearch() : null; // This list is open already. Another entry would make one press on Back do nothing
    if (onPage() && to == key(ST.cur)) { ST.shut = false; if (small()) { setQ(''); $('#find').blur(); } if (ST.entry.step !== undefined) { ST.home = true; goBack(); } else { if (ST.here != to) { ST.here = to; keepAt(); } paint('size'); } return; } // This page too. Beside a list, only the address changes
    if (a.closest('#rows, #open')) { ST.next = a.dataset.at ? ['drawer', +a.dataset.at] : null; return goInside(to); }
    ST.leaving = look0();
    return goTo(to);
  }
  if (homeScreen() && e.target.closest('[data-backup]')) { e.preventDefault(); return shareBackup(); }
  const b = e.target.closest('button,[data-k],[data-w]');
  if (ST.pal && !e.target.closest('.pal') && b?.dataset.pal === undefined) { ST.pal = false; $('#rows .pal')?.remove(); $('#rows [data-pal]')?.setAttribute('aria-expanded', 'false'); } // A press beside the colors closes them, and still does what it does. A new painting would take its button away
  if (!b) return;
  if (b.closest('#rows')) ST.hold = [nameIt(b), b.getBoundingClientRect().top]; // The control stays under the finger, also when something above it closes
  const d = b.dataset, pr = planNow();
  if (pr && inProject(pr, b, d)) return;
  if (d.share !== undefined) share();
  else if (d.sendList !== undefined) sendList();
  else if (d.set) setTo(d.set, d.to);
  else if (d.gap) showGap(d.gap);
  else if (d.drawer) moveTo(ST.cur[1], d.drawer);
  else if (d.o == 'save') saveOrganizer();
  else if (d.o == 'gone') removeOrganizer();
  else if (d.o == 'spot') saveSpot();
  else if (d.o == 'nospot') removeSpot();
  else if (d.o == 'keep' || d.o == 'drop') decide(d.o == 'keep', d.at);
  else if (d.o) { if (isPress(d.o)) inEditor(d.o, d.at); else putPress[d.o](d.at); }
  else if (d.archive !== undefined) { ST.archive = b.ariaExpanded != 'true'; list(); showArchive(); }
  else if (d.older !== undefined) older();
  else if (d.restore !== undefined) chooseBackup();
  else if (d.passkey) removePasskey(d.passkey);
  else if (d.rename) renamePasskey(d.rename);
  else if (d.agent) removeAgent(d.agent);
  else if (d.newPasskey !== undefined) newPasskey();
  else if (d.copyMcp !== undefined) copyMcp(b);
  else if (d.shareAll) shareAll(d.shareAll, b);
  else if (d.signOut !== undefined) signOut();
  else if (d.home !== undefined) { ST.home = true; if (ST.entry.step !== undefined) goBack(); else { ST.sel = ST.term = null; ST.home = false; paint(); } }
  else if (d.does) DOES[d.does]();
  else if (d.go) goInside(d.go);
  else if (d.hue) { const [, i] = ST.sel; findHue(i, +d.hue); ST.sel = ['pin', Math.min(i + 1, FIND.v.length - 1)]; found(); } // The next stripe is ready for its color
  else if (d.bands) { findCount(+d.bands); found(); }
  else if (d.around !== undefined) { FIND.v.reverse(); found(); }
  else if (d.add) { count(d.of, n => n + +d.add); paint(); }
  else if (d.all) { const l = onList().filter(x => x.state == 'ordered' && orderOf(x) == d.all).map(x => x.id); allArrived(l, d.all); }
  else if (d.unword !== undefined) { ST.term = null; paint(); }
  else if (d.word) tapWord(b);
  else if (d.k) { pick(d.k, d.i); if (d.k == 'edit' && e.detail) { const f = $('#rows .un [data-f]'); if (f && !f.value && f.tagName != 'SELECT') f.focus({ preventScroll: true }); } } // An empty field is ready for the text. A key that only walks along the rows does not go into it
  else if (d.nav) pick(ST.sel[0], ST.sel[1] + +d.nav);
  else if (d.tab) { ST.tab[key(ST.cur)] = d.tab; ST.sel = null; paint(); }
  else if (d.mode) setMode(d.mode);
  else if (d.board) setBoard(d.board);
  else if (d.side) setSide(d.side);
  else if (d.z) zoomBy(+d.z);
  else if (b.id == 'turn') turnOver();
  else if (b.id == 'reset') resetView();
  else if (b.id == 'seek') openSearch();
  else if (b.id == 'clr') closeSearch();
  else if (b.id == 'fold') { ST.shut = !ST.shut; paint('model'); }
});
$('#find').addEventListener('input', e => { ST.q = e.target.value; list(true); });
$('#find').addEventListener('focusout', () => setTimeout(() => { if (ST.seeking && !ST.q && !document.activeElement?.closest?.('.find')) seek(false); }, 200)); // Nobody wrote anything. The wait is for a press on the ×
$('#ls').addEventListener('scroll', () => { if (!$('#ls').clientHeight) return; KEEP[ST.q ? 'found' : ST.list] = $('#ls').scrollTop; rowsIn(); }, { passive: true });
const found = typed => { FIND.typed = typed ?? null; ST.here = findHash(); history.replaceState(entry(), '', urlOf(ST.here)); paint(); }; // The address follows, so a new load of the page shows the same resistor
$('#open').addEventListener('input', e => naming(e.target) || editing(e.target)); // On a phone, the title stands in the bar
$('#rows').addEventListener('input', e => {
  if (naming(e.target) || editing(e.target)) return;
  if (e.target.dataset.oFind !== undefined) return findParts(e.target);
  if (e.target.dataset.size !== undefined) { const t = e.target.value, ohm = ohmsOf(t); if (ohm) findSize(ohm); return found(t); }
  const f = e.target.dataset.f; if (!f || e.target.tagName == 'SELECT') return;
  if (/owned|want/.test(f)) { const n = e.target.value.replace(/\D/g, ''); if (n != e.target.value) e.target.value = n; if (n !== '') { count(f, () => +n); clearTimeout(ST.pend.timer); } return; }
  typing(f, e.target.value);
  if (e.target.tagName == 'TEXTAREA') grow(e.target);
});
// The size is finished when the person presses Enter or leaves the field. The page replaces the field at each letter, so “change” does not tell this.
const sizeDone = () => { if (FIND.typed !== null) found(); };
$('#rows').addEventListener('focusout', e => { if (e.target.dataset.size !== undefined && !ST.redraw) setTimeout(sizeDone); }); // First the next control gets the focus
$('#rows').addEventListener('keydown', e => { if (e.target.dataset.size !== undefined && e.key == 'Enter') sizeDone(); });
$('#rows').addEventListener('change', e => { const f = e.target.dataset.f; if (e.target.dataset.tick) return tick(e.target.dataset.tick, e.target.checked); if (e.target.dataset.oKind !== undefined) return findParts(e.target); if (f == 'place' && /^@/.test(e.target.value)) return lookIn(e.target.value.slice(1)); if (e.target.dataset.put) return putPart(e.target); if (/owned|want/.test(f)) { if (ST.pend) saveCount(); else paint(); } else if (e.target.value == NEW) write(f); else if (f) saveField(e.target); });
$('#rows').addEventListener('focusout', () => { if (ST.write && !ST.redraw) setTimeout(written); });
addEventListener('keydown', e => {
  const t = e.target;
  if (t.id == 'find') {
    if (e.key == 'Enter' && ST.q) $('#ls a')?.click();
    if (e.key == 'Escape') closeSearch();
    if (e.key == 'ArrowDown') { e.preventDefault(); step(-1, 1); }
    return;
  }
  if (t.dataset?.size !== undefined) { if (e.key == 'Enter') t.blur(); return; }
  if (t.closest?.('.set, h1') && /^(INPUT|SELECT)$/.test(t.tagName)) { if (e.key == 'Enter' && t.tagName == 'INPUT') { e.preventDefault(); if (t.type != 'checkbox') nextDrawer(t); } if (e.key == 'Escape') t.blur(); return; }
  if (t.dataset?.f) {
    if (e.key == 'Enter' && t.tagName == 'INPUT') t.blur();
    if (/owned|want/.test(t.dataset.f) && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); count(t.dataset.f, n => n + (e.key == 'ArrowUp' ? 1 : -1)); paint(); }
    return;
  }
  if (e.key == '/' && (!ST.guest || ST.base)) { e.preventDefault(); openSearch(); }
  if (e.key == 'Escape' && onPage() && !$('#ask').open) { if (ST.term || ST.pal) { ST.term = null; ST.pal = false; paint(); } else if (ST.entry.step === undefined && ST.cur[0] != 'find' && ST.sel) { ST.sel = null; paint(); } else away(goBack); return; } // One thing at a time: a word, the open row, the step, and then the page that opened this one
  if (stepNow() && !view.contains(t) && /^Arrow(Left|Right)$/.test(e.key)) $(`#rows [data-nav="${e.key == 'ArrowLeft' ? -1 : 1}"]`)?.click();
  if (/^Arrow(Up|Down|Left|Right)$/.test(e.key) && t.getAttribute?.('role') == 'radio') {
    e.preventDefault();
    const l = $$('[role=radio]', t.closest('[role=radiogroup]') || document), next = l[(l.indexOf(t) + (/Up|Left/.test(e.key) ? -1 : 1) + l.length) % l.length];
    next?.focus(); next?.click();
    return;
  }
  if (/^Arrow(Up|Down)$/.test(e.key) && t.matches?.('.r')) {
    e.preventDefault();
    const d = e.key == 'ArrowDown' ? 1 : -1, l = t.closest('#ls li');
    if (l) return step(+l.dataset.n, d);
    const all = $$('a.r,button.r', $('#rows')), n = all[all.indexOf(t) + d];
    n?.focus(); if (n?.dataset.k) n.click();
  }
});
addEventListener('popstate', () => { const was = ST.here; ST.here = history.state?.at || keyOf(location.pathname) || 'parts'; if (ST.here != was || history.state?.n != ST.entry.n) went(); });
// A ring shows where the keyboard is. Nobody needs it after a press with a finger or a mouse
addEventListener('keydown', e => { if (/^(Tab|Arrow|Enter$|Escape$)/.test(e.key)) document.documentElement.dataset.keys = ''; }, true);
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);

let size = '', later;
new ResizeObserver(() => { const s = $('#pg').clientWidth + ',' + $('#pg').clientHeight, first = !size; if (s == size) return; size = s; if (first) return; clearTimeout(later); later = setTimeout(() => { ST.drawnRows = ''; paint('size'); }, 80); }).observe($('#pg'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => M3 && is3() && M3.draw());
document.fonts?.ready.then(() => { ST.drawnRows = ''; paint('size'); });

// Another device can change something. Look again when the person comes back, and four times a minute, because the agent can work at the same time. A project can lie on the desk with two devices next to it, so look there every 5 seconds.
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveCount(); const f = document.activeElement; if (f?.dataset?.f && !/owned|want/.test(f.dataset.f)) saveField(f); } else news(); });
let ticks = 0;
setInterval(() => { if (!document.hidden && (++ticks % 3 == 0 || planNow() && route())) news(); }, 5000);

hooks.paint = paint; hooks.toast = toast;
{ // Everything that came with the page
  const first = JSON.parse($('#workshop').textContent);
  ST.types = first.types; ST.guest = first.guest || ''; ST.base = first.base || ''; takeLinks(first.links); take(first); takeKeys(first.keys);
  if (ST.guest) { forgetWants(); $('#app').classList.add(ST.base ? 'visitor' : 'guest'); if (ST.base) $$('#lists a').forEach(a => { a.href = ST.base + a.getAttribute('href'); }); }
}
if (ST.guest && !ST.base) ST.here = ST.guest;
else { // Which page is this? Links from before 24 December 2026 look like /#part-led
  const old = !ST.guest && /^#(parts|projects|shopping|settings|(?:part|project|buy|find)-.+)$/.exec(location.hash)?.[1], h = old ? old.replace('shopping', 'to-buy') : keyOf(location.pathname);
  ST.here = isList(h) || itemOf(pageOf(h)) ? h : 'parts';
  const draft = /^project-(draft-\d+)$/.exec(old)?.[1];
  if (draft && ST.here == 'parts') location.replace('/drafts/' + draft); // The server knows what became of it
  if (old || ST.here != h) history.replaceState(old ? null : history.state, '', urlOf(ST.here));
  if (ST.here != h) toast('There is no such page in Pinbin. It has another address, or somebody removed it.');
  openFind(ST.here);
}
if (history.state?.way) { // The same place after a new load of the page
  ST.entry = history.state; if (ST.entry.step !== undefined) ST.returned = { sel: ['step', ST.entry.step] };
  if (!route() && itemOf(pageOf(ST.entry.page))) ST.cur = pageOf(ST.entry.page);
}
paint(); keepAt(); saveWaiting();
$('#app').classList.add('ready'); // Everything has its place now, so the person sees the page at once and not in pieces
// The page works at once. The 3D models come a moment later.
import('../vendor/three.module.min.js').then(three => { boot3(three); ST.models = 'here'; }).catch(e => { stopModels(); ST.models = 'none'; console.warn(e); }).then(() => paint('model'));
