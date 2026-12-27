// Moves of the picture with a finger, a mouse or the wheel, and the mouse on the bar of the steps.
import { ST } from './state.js';
import { PINS, PLAN } from './engine/core.js';
import { M3 } from './engine/models/index.js';
import { boardOf, stripNear } from './breadboard.js';
import { planNow, tapScene } from './project-view.js';
import { HOT, clamp, is3, isFlat, nearPin, panBy, resetView, stripNow, view, zoomBy } from './part-view.js';
import { pick } from './actions.js';
import { $, $$ } from './dom.js';
import { esc, units } from './text.js';
import { flatSteps, isDone } from './projects.js';

{ // One finger or a left drag turns. Two fingers or a right drag move the picture. A pinch or the wheel changes the size.
  const down = new Map(), xy = e => { const b = view.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let far = false, right = false, many = false;
  view.addEventListener('pointerdown', e => {
    if (!down.size) far = many = false;
    down.set(e.pointerId, xy(e)); right = e.button == 2 || e.shiftKey; many ||= down.size > 1;
  });
  view.addEventListener('pointermove', e => {
    const a = down.get(e.pointerId);
    if (!a) return;
    const b = xy(e), dx = b[0] - a[0], dy = b[1] - a[1];
    if (!far && !many) { if (Math.hypot(dx, dy) < 7) return; far = true; view.setPointerCapture(e.pointerId); down.set(e.pointerId, b); return; }
    if (down.size == 1) { if (is3() && !isFlat() && !right) M3.turn(dx, dy); else panBy(dx, dy); down.set(e.pointerId, b); return; }
    const two = () => { const [p, q] = [...down.values()]; return [Math.hypot(p[0] - q[0], p[1] - q[1]), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }, was = two();
    far = true; down.set(e.pointerId, b);
    const now = two();
    panBy(now[1] - was[1], now[2] - was[2]);
    if (now[0] > 8) zoomBy(was[0] / now[0], now[1], now[2]);
  });
  const up = e => { if (down.delete(e.pointerId) && e.type == 'pointerup' && !far && !many && !down.size && is3() && e.button == 0) tap(...xy(e)); };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  view.addEventListener('click', e => { if (far) { e.stopPropagation(); e.preventDefault(); } }, true);
  view.addEventListener('contextmenu', e => { e.preventDefault(); });
  view.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -60, 60) * .004), ...xy(e)); }, { passive: false });
  view.addEventListener('keydown', e => {
    if (e.target != view) return;
    const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (a) { if (is3() && !isFlat() && !e.shiftKey) M3.turn(a[0] * 24, a[1] * 24); else panBy(-a[0] * 40, -a[1] * 40); }
    else if (e.key == '+' || e.key == '=') zoomBy(.8); else if (e.key == '-') zoomBy(1.25); else if (e.key == '0') resetView(); else return;
    e.preventDefault(); e.stopPropagation();
  });
  const tap = (x, y) => {
    if (planNow()) { const o = M3.at(x, y); if (o) tapScene(o.k, o.id); return; }
    if (stripNow() >= 0) { const b = boardOf(ST.shown), q = !isFlat() && !M3.under() && M3.plane(x, y, b.top), n = q ? stripNear(b, ...q) : -1; if (n >= 0) pick('strip', n); return; }
    const h = HOT.find(h => x >= h.x - 4 && x <= h.x + h.w + 4 && y >= h.y - 4 && y <= h.y + h.h + 4), i = h ? h.i : PINS[ST.shown.look] ? nearPin(x, y, 24) : -1;
    if (i >= 0) pick('pin', i);
  };
}

{ // The bar of the steps. The buttons and the list of the steps do the same for the keyboard
  const mouse = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  const near = (bar, x) => { // The nearest piece, so a gap is never a miss
    let best = null, far = Infinity;
    for (const e of $$('[data-bar]', bar)) { const b = e.getBoundingClientRect(), d = Math.max(b.left - x, x - b.right, 0); if (d < far) [best, far] = [e, d]; }
    return best;
  };
  const hide = () => { $('#tip').hidden = true; $('#rows .bars .at0')?.classList.remove('at0'); };
  function show(e) {
    const bar = e.target.closest?.('.bars'); hide();
    if (!bar || !mouse()) return;
    const piece = near(bar, e.clientX), n = +piece.dataset.bar, pr = PLAN[ST.cur[1]], s = flatSteps(pr)[n], tip = $('#tip'), here = piece.classList.contains('n'), done = isDone(pr.id, s);
    piece.classList.add('at0');
    tip.className = here ? 'n' : done ? 'o' : '';
    tip.innerHTML = `<b>Step ${n + 1}</b> ${esc(units(s.t))}${pr.draft || ST.guest ? '' : `<small>${here ? 'You are here. ' : ''}${done ? 'Done' : 'Not done yet'}</small>`}`;
    tip.hidden = false;
    const p = piece.getBoundingClientRect(), b = bar.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, p.left + p.width / 2 - w / 2)) + 'px';
    tip.style.top = b.top - tip.offsetHeight - 2 + 'px';
  }
  $('#rows').addEventListener('pointermove', show);
  $('#rows').addEventListener('pointerleave', hide);
  $('#rows').addEventListener('scroll', hide, true);
  $('#rows').addEventListener('click', e => { const bar = e.target.closest('.bars'); if (!bar || !mouse()) return; const n = +near(bar, e.clientX).dataset.bar; hide(); pick('step', n); });
}
