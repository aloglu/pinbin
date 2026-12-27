// The details: all words about the open page stand in one column.
// On a large screen the list stays, and the details stand in a window over the picture. On a phone, a page takes the place of the list.
import { DRAFT, HIST, SENT, ST } from './state.js';
import { DESK, P, PLAN, WORDS, cap0 } from './engine/core.js';
import { BUY, VERSION, countSay, didSay, isListed, onList, organizers, placeSay, places, similarTo, waiting } from './records.js';
import { I, esc, txt, units, when, who } from './text.js';
import { $, $$, bolden, grow, small, stacked } from './dom.js';
import { pinUse } from './engine/project.js';
import { findBody, isResistor, ohmOf, readFind } from './resistor.js';
import { HUEC, bandsFor } from './engine/resistors.js';
import { boardOf, holesBody, readStrip } from './breadboard.js';
import { historyOf } from './changes.js';
import { NOW, flatSteps, isArchived, isDone, usesOf } from './projects.js';
import { backLink, cameFrom, itemOf, key, nameOf, partNow, urlOf } from './router.js';
import { button, doneBy, goRow, num, partRow, row } from './rows.js';
import { clamp, pinsOf } from './part-view.js';
import { PROJECT_TABS, barsOf, oldMark, projectBody, readProject, stateRow, tally } from './project-details.js';
import { shareButton } from './share.js';
import { firstLine, markdown } from './markdown.js';
import { settingBody } from './settings.js';
import { readLog } from './log.js';
import { drawersFor, partsOf } from './organizers.js';
import { paint } from './page.js';

// Empty space around the picture on a large screen, so a small part does not fill all of it
export const air = (W, H, pins = 0) => { const k = pins > 14 ? .4 : 1; return W < 700 ? [0, 0, 0, 0] : [W * .15 * k, H * .11 * k, W * .15 * k, H * .11 * k]; }; // The names of many pins need a bigger part

// ---- The column of the details
export let ROOM = 0; // Beside the list, the details stand in a window over the picture. SHUT: the person put it away. ROOM: how much of the picture it covers
const pageButtons = () => { // What the person can do with the whole page: put the part on the list To Buy or the project in the archive, and share it
  const [k, id] = ST.cur || [], b = k == 'part' && waiting(id, 'buy')[0], t = b ? 'On your To Buy list' : 'Put on the To Buy list';
  if (k == 'set') return itemOf(ST.cur)?.buttons?.() || '';
  const pr = k == 'project' && !ST.guest && PLAN[id], old = pr && isArchived(pr), say = old ? 'Bring back from the archive' : 'Put in the archive';
  return `${pr && !pr.draft ? `<button class="sq cart${old ? ' on' : ''}" data-does="archive" aria-label="${say}" title="${say}">${I.box}</button>` : ''}${k == 'part' && !ST.guest ? `<button class="sq cart${b ? ' on' : ''}" ${b ? `data-go="buy-${b.id}"` : 'data-does="want"'} aria-label="${t}" title="${t}">${I.cart}</button>` : ''}${shareButton()}`;
};
const title = name => itemOf(ST.cur)?.title?.() || name; // A page can have a field for its name, in the place of the title
// A page of Settings has the pages above it in one line with its title, so no title moves on the way in: Storage › Desk organizer
const path = () => (itemOf(ST.cur).up || []).map(([h, t]) => `<a data-back="${h}" href="${urlOf(h)}">${esc(t)}</a>${I.r}`).join('');
const detailsHead = name => small() ? '' : ST.cur[0] == 'set' ? `<header class="top"><div class="path">${path()}<h1>${title(name)}</h1></div><span class="go">${pageButtons()}</span></header>` : `<header class="top">${cameFrom() ? backLink(`<span>${esc(nameOf(cameFrom().split('/')[0]))}</span>`) : ''}<h1>${title(name)}</h1><span class="go">${pageButtons()}</span></header>`;
export const rowOpen = () => ['edit', 'used', 'strip', 'fact', 'pin', 'past', 'wire', 'obj', 'chk', 'help', 'm3d', 'log'].includes(ST.sel?.[0]) && ST.cur[0] != 'find'; // The chosen row opens, and its explanation stands in it
export function rowSay() {
  const { take = '', text, does = '', after = '' } = read(); // after: a row that leads to another page
  return `<div class="un">${take ? `<div class="take">${take}</div>` : ''}${text}${does ? `<p class="acts">${does}</p>` : ''}</div>${after}`;
}

function stepBody(pr) { // One step: what to take, where it goes, and Done
  const S = flatSteps(pr), i = ST.sel[1], s = S[i], r = read(), d = isDone(pr.id, s), next1 = S.slice(i + 1, i + 5);
  return `<div class="step"><div class="at"><button class="sq" data-nav="-1" aria-label="Previous step" ${i ? '' : 'disabled'}>${I.l}</button><span>Step ${i + 1} of ${S.length}</span><button class="sq" data-nav="1" aria-label="Next step" ${i < S.length - 1 ? '' : 'disabled'}>${I.r}</button><button class="all" data-home>${pr.draft ? 'All of the draft' : 'All steps'}</button></div>
    ${barsOf(pr, i)}<h2>${esc(units(s.t))}</h2>${r.take ? `<div class="take">${r.take}</div>` : ''}<div class="tx">${r.text}</div>${r.does ? `<p class="acts">${r.does}</p>` : ''}</div>
    <p class="do">${pr.draft ? button('decide', 'Decide') : ST.guest ? i < S.length - 1 ? '<button class="b k" data-nav="1">Next step</button>' : '<button class="b" data-home>All steps</button>' : `${d ? `<span class="st ok">${I.ok}You did this step</span>` : ''}<button class="b ${s.copy || d ? '' : 'k'}" data-done="${i}">${d ? 'Not done' : 'Done'}</button>`}</p>
    ${next1.length ? `<h3>Next</h3><ul>${next1.map((x, j) => row('step', i + 1 + j, esc(units(x.t)), x.c ? `<i style="background:${x.c}"></i>` : '', num(isDone(pr.id, x) ? I.ok : i + 2 + j))).join('')}</ul>` : ''}`;
}

function detailsBody(p, pr, name) {
  const up = detailsHead(name), ts = tabsOf(p), tab = tabNow();
  if (pr && ST.sel?.[0] == 'step') return up + stepBody(pr);
  if (ST.cur[0] == 'set') return up + settingBody(ST.cur[1]);
  const strip = ts[0] ? `<div class="tabs">${ts.map(t => `<button data-tab="${t}" data-bold="${t}" aria-pressed="${t == tab}">${t}</button>`).join('')}</div>` : '';
  if (pr) {
    const r = ST.sel?.[0] == 'var' ? read() : readProject(pr), n = NOW[pr.id], some = !pr.draft && n.count && n.count < n.of;
    return `${up}<div class="in"><p class="say">${pr.draft ? '<b>Draft.</b> ' : ''}${esc(pr.goal)}</p>${pr.draft ? '' : `<p class="now">${ST.guest ? '' : stateRow(pr) + (isArchived(pr) ? oldMark : '')}${tally(pr) && `<button data-checks title="Show the checks">${tally(pr)}</button>`}</p>`}${pr.variants ? `<div class="sgs pv" role="group" aria-label="Variant">${pr.variants.map(v => `<button class="b sg" data-v="${v.id}" data-bold="${esc(v.name)}" aria-pressed="${ST.v[pr.id] == v.id}">${esc(v.name)}</button>`).join('')}</div>` : ''}<div class="tx">${r.text}</div>${some ? `<p class="how">${n.count} of ${n.of} steps done</p>${barsOf(pr)}` : ''}<p class="acts">${readProject(pr).does}</p></div>${strip}${projectBody(pr, tab)}`;
  }
  if (ST.cur[0] == 'find') { const r = read(); return `${up}<div class="in"><h2>${r.title}</h2><div class="tx">${r.text}</div>${r.does ? `<p class="acts">${r.does}</p>` : ''}</div>${findBody()}`; }
  if (ST.cur[0] == 'buy') {
    const r = read(null);
    return `${up}<div class="in"><h2>${r.title}</h2><div class="tx">${r.text}</div><p class="acts">${r.does}</p></div>${body()}`;
  }
  const l = cares(p);
  return `${up}<div class="in"><p class="say">${txt(p.what) || 'Pinbin knows nothing about this part yet.'}</p>${l.map(c => `<div class="care">${c[3] == 'Check first' ? `<b>${c[0]}.</b> ` : ''}${txt(c[1])}${c[3] == 'Not checked' ? ' <b>Not checked.</b>' : ''}</div>`).join('')}${p.waits ? newModel(p) : ''}</div>${groupsOf(p)}${strip}${body(tab)}`;
}
// The model that an agent sent stands in the picture, and waits here for a yes
const newModel = p => `<div class="tx"><p><b>New 3D model.</b> ${esc(p.m3d[1])}</p><p>It is only a draft. Nothing is saved yet.</p></div><p class="acts">${button('dropModel', 'Delete', 0, 1)}${button('keepModel', 'Keep', 1)}</p>`;
// Where the facts come from: each source with what it is and its website
const srcList = p => `<ul class="srcs">${p.src.filter(s => s.name).map(s => { const words = `<b>${esc(s.name)}</b>${s.say ? `<span>${esc(s.say)}</span>` : ''}${s.url ? `<small>${esc(siteOf(s.url))}</small>` : ''}`; return `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${words}${I.out}</a>` : `<div>${words}</div>`}</li>`; }).join('')}</ul>`;
// On a phone, the name of the open page stands in place of the lists, with the arrow back before it
export function titleBar(name) {
  const o = $('#open'), html = name && small() ? `${backLink()}<h1>${title(name)}</h1>${pageButtons()}` : '';
  if (o.innerHTML != html) { const f = o.contains(document.activeElement) && document.activeElement.selectionStart; o.innerHTML = html; const field = $('input', o); if (field && typeof f == 'number') { field.focus({ preventScroll: true }); field.setSelectionRange(f, f); } } // Somebody can write in the title at this moment
  o.hidden = !html;
  const h = $('h1', o); if (h) { h.className = ''; if (h.scrollHeight > o.clientHeight) h.className = 'long'; } // The bar keeps its height, so a long name gets smaller letters and a third line
}

// The meaning of an underlined word stands directly below its text. ST.term: the word, and which one it is in the column
function explainWord() {
  const [w, n] = ST.term, at = $$('#rows .w')[n]?.closest('p,.care');
  if (!at || !WORDS[w]) { ST.term = null; return; }
  at.insertAdjacentHTML('afterend', `<div class="wd"><b>${esc(w)}.</b> ${WORDS[w]}<button class="sq" data-unword aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`);
}
export function tapWord(b) {
  const now = [b.dataset.word, $$('#rows .w').indexOf(b)];
  ST.term = ST.term?.join() == now.join() ? null : now;
  paint(); $('#rows .wd')?.scrollIntoView({ block: 'nearest' });
}

export const scroller = () => stacked() ? $('#pg') : $('#rows .sc');
export function scrollFar(s, y, high = 0) { // Go there, also when what follows is too short for it: then empty space comes at the end
  const box = $('#rows .sc'), end = s.scrollHeight > s.clientHeight || !box.lastElementChild ? s.scrollHeight : box.lastElementChild.getBoundingClientRect().bottom - s.getBoundingClientRect().top; // A short page is reported as high as the screen
  const more = y + Math.max(high, s.clientHeight) - end; if (y > 0 && more > 0) box.insertAdjacentHTML('beforeend', `<div style="flex:none;height:${Math.ceil(more)}px"></div>`);
  s.scrollTop = y;
}
export const nameIt = e => e.tagName + Object.entries(e.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`).join('');
const inPicture = ['pin', 'wire', 'obj', 'strip', 'step']; // On a phone, the picture comes along only for something that is in it
export const gliding = () => !!ST.glide;
function glide(s, to) { // A short move, so the eye can follow the row. It always arrives, also when the browser draws nothing for a moment
  const g = ST.glide = { to }, from = s.scrollTop, t0 = performance.now(), next1 = t => { if (ST.glide != g) return; const k = clamp((t - t0) / 180, 0, 1); s.scrollTop = from + (to - from) * (1 - (1 - k) ** 3); if (k < 1) requestAnimationFrame(next1); };
  requestAnimationFrame(next1); setTimeout(() => { if (ST.glide == g) { s.scrollTop = to; ST.glide = null; } }, 260);
}
let was0 = '', sel0 = ''; // What the column showed, and what was chosen. HOLD: the control that the person pressed, and its place on the screen. GLIDE: where the page is moving to
export function drawDetails(p, pr, name, fresh, back) { // back: how far the person had scrolled, when they come back to this page
  const a = document.activeElement, focus = a?.closest?.('#rows') && (Object.keys(a.dataset).length || a.id) ? [Object.keys(a.dataset).length ? nameIt(a) : `#${CSS.escape(a.id)}`, a.dataset.done !== undefined || a.dataset.start !== undefined ? '[data-done]' : ''] : null, range = focus && /INPUT|TEXTAREA/.test(a.tagName) ? [a.selectionStart, a.selectionEnd] : null;
  const old = scroller(), top = gliding() ? ST.glide.to : old?.scrollTop || 0, high = old?.clientHeight || 0, across = $('#code')?.scrollLeft || 0, step1 = ST.sel?.[0] == 'step', now = key(ST.cur) + (step1 ? ' step ' + ST.sel[1] : ''), left = back === undefined && was0.startsWith(key(ST.cur) + ' step') && !step1, sel1 = now + JSON.stringify(ST.sel), held = ST.hold;
  ST.hold = ST.glide = null;
  ST.redraw = true; $('#rows').innerHTML = small() ? `<div class="sc" data-t="${tabNow()}">${detailsBody(p, pr, name)}</div>` : detailsBody(p, pr, name).replace(/^(<header.*?<\/header>)([^]*)$/, (all, h, t) => `${h}<div class="sc" data-t="${tabNow()}">${t}</div>`); ST.redraw = false;
  $('#app').classList.toggle('on', inPicture.includes(ST.sel?.[0]));
  ROOM = small() || ST.shut || ST.cur[0] == 'set' ? 0 : $('#rows').offsetWidth + 16; $('#main').style.setProperty('--room', ROOM + 'px');
  $$('#rows textarea').forEach(grow); bolden($('#rows'));
  if (across && $('#code')) $('#code').scrollLeft = across;
  const s = scroller(), same = now == was0 && !fresh, to = y => scrollFar(s, y, high);
  let y = back ?? (same ? top : 0);
  to(y);
  const pressed = back === undefined && same && held && $('#rows ' + held[0]);
  if (pressed) to(y = Math.max(0, y + pressed.getBoundingClientRect().top - held[1]));
  const e = back !== undefined || sel1 == sel0 ? null : left ? $(`#rows [data-k=step][data-i="${ST.at[ST.cur[1]]}"]`) : step1 || ST.cur[0] == 'find' ? null : $('#rows .un')?.parentElement || $('#rows .r[aria-pressed=true]');
  const sel0b = sel0; was0 = now; sel0 = sel1;
  if (small() && ST.sel?.[0] == 'drawer' && back === undefined && sel1 != sel0b) { const box = s.getBoundingClientRect(), over = Math.min($('#rows .panel').getBoundingClientRect().top - box.bottom + 240, $('#rows .drawer[aria-pressed=true]').getBoundingClientRect().top - Math.max(box.top, 56) - 8); if (over > 0) glide(s, s.scrollTop + over); } // The chosen drawer stays in view, with the start of what is in it
  if (e) { // A new choice is on the screen, below what stays at the top. After that, the person can scroll away from it
    const b = e.getBoundingClientRect(), c = s.getBoundingClientRect(), t = stacked() ? Math.max(c.top, $('#list').getBoundingClientRect().bottom, $('#app').classList.contains('on') ? $('#main').getBoundingClientRect().bottom : 0) : c.top, head = $('#rows .g') ? 46 : 0;
    const by = left ? b.top - t - head - (c.bottom - t) / 3 : b.top < t + head ? b.top - t - head : b.bottom > c.bottom ? Math.min(b.bottom - c.bottom, b.top - t - head) : 0;
    if (Math.abs(by) > 1) { if (pressed && !matchMedia('(prefers-reduced-motion: reduce)').matches) glide(s, s.scrollTop + by); else s.scrollTop += by; }
  }
  if (ST.term) explainWord();
  if (ST.pal) { $('#rows .cs')?.scrollIntoView({ block: 'nearest' }); $('#rows .take')?.scrollIntoView({ block: 'nearest' }); } // The button that opened them stays in view too
  if (focus && !fresh) { const f = $('#rows ' + focus[0]) || (focus[1] ? $('#rows ' + focus[1]) : null); f?.focus({ preventScroll: true }); if (range && f?.setSelectionRange) f.setSelectionRange(...range); }
}

// ---- What the page says about the chosen thing
const srcSay = (p, i) => {
  const l = i === undefined ? p.src || [] : [p.src?.[i]].filter(Boolean), one = s => s.url ? `<a class="t" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name);
  if (l.length && !l.some(s => s.name)) return '<p><small>The source is a private note of the person who shared this.</small></p>'; // share.py leaves out its words
  if (!l.length) return '<p><small>Pinbin has no source for this. Treat it as general advice.</small></p>';
  return `<p><small>${l.length == 1 ? `${one(l[0])}.${l[0].say ? ` ${esc(l[0].say)}.` : ''}` : l.filter(s => s.name).map(one).join(', ') + '.'}</small></p>`;
};
const buysOf = p => onList().filter(x => x.part == p.id);
const stateSay = b => b.state == 'buy' ? 'To buy' : b.order ? 'Ordered, ' + b.order : 'Ordered';
const cares = p => [...(p.check || []).map(c => [esc(c.title), c.say, c.src, 'Check first']), ...p.care ? [[p.unsure ? 'Before you connect it' : 'Take care', p.care, undefined, p.unsure ? 'Not checked' : '']] : []];

export function read(sel = ST.sel) { // Without a choice: what the page itself says
  const p = partNow(), [k, i] = sel || [], b = ST.cur[0] == 'buy' && BUY[ST.cur[1]];
  if (ST.cur[0] == 'project') return readProject(PLAN[ST.cur[1]], k, i);
  if (ST.cur[0] == 'find') return readFind(i);
  if (k == 'log') return readLog(i);
  if (k == 'edit') return NUMBERS[i] ? { text: stepper(i) } : field(i, ...FIELDS[i]);
  if (k == 'strip') { const s = readStrip(p, i); return { title: s.title, text: `<p><b>${s.title}.</b></p>${s.text}` }; }
  if (k == 'pin') { const l = pinsOf(p), q = l[i], use = q.key || l.filter(o => o.name == q.name).length == 1 ? pinUse(p.id, q.key || q.name) : ''; return { title: `${esc(q.name)}${q.role ? ': ' + esc(q.role[0].toLowerCase() + q.role.slice(1)) : ''}`, text: q.say || use ? `<p>${txt([q.say, use].filter(Boolean).join(' '))}</p>` : '<p>Pinbin has no explanation for this pin yet.</p>' }; }
  if (k == 'fact') { const f = p.facts[i]; return { title: `${esc(f.name)}: ${esc(units(f.value))}`, text: `${f.say ? `<p>${txt(f.say)}</p>` : ''}${srcSay(p, f.src)}` }; }
  if (k == 'used') return { text: `<ul class="wide">${projectsOf(p).map(([h, name, say, n]) => h ? goRow(h, name, `${say} ${n}`) : `<li class="r"><span class="n">${name}</span><span class="v">${say} ${n}</span></li>`).join('')}</ul>` };
  if (k == 'm3d') { const m = modelOf(p); return { title: `3D model: ${m ? esc(p.m3d[0].toLowerCase()) : 'none'}`, text: `<p>${m ? esc(p.m3d[1]) : 'Your agent can make one. Or use a file that somebody saved in their Pinbin.'}</p>`, does: p.waits ? '' : (m && p.shape ? button('saveModel', 'Save as a file') : '') + button('useModel', 'Use a file') }; }
  if (k == 'past') {
    const c = HIST.rows?.[i];
    if (c) {
      const n = c.count - 1, does = c.undone || c.did.some(d => d.do == 'create') ? '' : 'undo';
      return { title: c.did.map(didSay).map(esc).join('. '), text: doneBy(`${esc(who(c))}, ${when(c.at)}. ${esc(c.message)}.${n > 0 && does ? ` This change was also for ${n} other ${n == 1 ? 'record' : 'records'}. Undo takes back all of it.` : ''}`, does, c.undone) };
    }
  }
  if (b) {
    return b.state == 'buy'
      ? { title: `To buy: ${b.want}`, text: `<p>${txt(p.what)}</p><p><small>Press Ordered after you buy it. Press Arrived when you have it, and Pinbin adds ${b.want} to your count.</small></p>`, does: button('ordered', 'Ordered') + button('arrived', 'Arrived', 1) }
      : { title: `Ordered: ${b.want}`, text: `<p>${b.want == 1 ? 'When it is here, press Arrived. Pinbin then adds it to your count.' : `When they are here, count them and press Arrived. Pinbin then adds ${b.want} to your count.`}</p>`, does: button('arrived', 'Arrived', 1) };
  }
}

// ---- The details
export const tabsOf = p => ST.cur[0] == 'project' ? PROJECT_TABS(PLAN[ST.cur[1]]) : ST.cur[0] != 'part' ? [''] : [...pinsOf(p).length ? [p.m3?.[0] == 'led' ? 'Legs' : 'Pins'] : [], ...!ST.guest && boardOf(p) ? ['Holes'] : [], ...p.src?.some(s => s.name) || !ST.guest ? ['Sources'] : [], ...ST.guest ? [] : ['History'], ...(!ST.guest || ST.base) && similarTo(p, Object.values(P).filter(isListed)).length ? ['Similar'] : []];
const modelOf = p => !ST.guest && p.look && p.m3d;
export const pinNow = () => ST.sel?.[0] == 'pin' ? ST.sel[1] : -1;
export const tabNow = () => { const l = tabsOf(partNow()), t = ST.tab[key(ST.cur)]; return l.includes(t) ? t : l[0]; };
export const draftKey = f => key(ST.cur) + '.' + f;

const NUMBERS = { owned: ['Owned', 0], want: ['Number', 1] }; // The name, and the lowest number
const numberNow = f => { // The number that the person sees, also while it is on its way to the server. '': nobody counted this part yet
  const it = itemOf(ST.cur);
  return ST.pend && ST.pend.id == ST.cur[1] && ST.pend.f == f ? ST.pend.now : SENT[f + ST.cur[1]]?.now ?? (f == 'owned' && it.count && !it.owned ? '' : it[f]);
};
function stepper(f) { // One field, with less and more at its ends
  const v = numberNow(f), [label, least] = NUMBERS[f];
  return `<div class="ct"><button class="sq" data-add="-1" data-of="${f}" aria-label="One less" ${v === '' || v <= least ? 'disabled' : ''}>${I.m}</button><input id="f-${f}" data-f="${f}" aria-label="${label}" inputmode="numeric" autocomplete="off" value="${v}" ${v === '' ? 'placeholder="?"' : ''}><button class="sq" data-add="1" data-of="${f}" aria-label="One more">${I.p}</button></div>`;
}
const countRow = f => row('edit', f, NUMBERS[f][0], numberNow(f) === '' ? 'Not counted' : String(numberNow(f)));
export const NEW = ' new'; // No place starts with a space
function field(f, label, hint) {
  const saved = itemOf(ST.cur)[f] || '', k = draftKey(f); if (DRAFT[k] === saved) delete DRAFT[k]; // It is saved, so a later change from another device must show
  const v = DRAFT[k] ?? saved, name = `id="f-${f}" data-f="${f}" aria-label="${label}"`, at = `${name} placeholder="${hint}" autocomplete="off"`;
  if (f == 'note') return saved && ST.write != k && DRAFT[k] === undefined ? { text: `<div class="nt">${markdown(saved)}</div>`, does: button('write', 'Edit') }
    : { text: `<textarea ${at} rows="4" maxlength="2000">${esc(v)}</textarea><p class="hint"><small>**bold** &nbsp; *italic* &nbsp; # heading &nbsp; - list &nbsp; [name](link)</small></p>` };
  if (f == 'place' && (places().length || organizers().length) && ST.write != k) {
    const p = partNow(), look = ST.move?.[0] == p.id ? ST.move[1] : partsOf(v)[0], { text, after } = drawersFor(p); // The list has the organizers too, and the drawers of the chosen one stand below it
    return { after, text: `<div class="pick"><select ${name}><option value="">None</option>${organizers().map(o => `<option value="@${o.id}"${o.id == look ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}${[...new Set([...places(), v])].filter(t => t && !t.startsWith('@')).map(t => `<option value="${esc(t)}"${t == v && !look ? ' selected' : ''}>${esc(t)}</option>`).join('')}<option value="${NEW}">New place…</option></select></div>${text}` };
  }
  return { text: `<input ${at} maxlength="60" value="${esc(ST.write == k ? DRAFT[k] ?? '' : v)}">` }; // A new place starts with an empty field
}
const FIELDS = { place: ['Place', 'For example: blue box'], note: ['Note', 'Write a note'], order: ['Order', 'Shop or package'], price: ['Price', 'With its currency'] };
export const editRow = f => { // What the person wrote stands in its row. The row opens, and its field stands in it
  const saved = itemOf(ST.cur)[f] || '', d = DRAFT[draftKey(f)];
  return row('edit', f, FIELDS[f][0], d !== undefined && d.trim() != saved ? '<span class="uns">Not saved yet</span>' : esc(f == 'note' ? firstLine(saved) : f == 'place' ? placeSay(saved) : saved) || 'None');
};

const siteOf = link => { try { return new URL(link).hostname.replace(/^www\./, ''); } catch { return 'Link'; } }; // An old record can have a link that is no address
export function body(tab) {
  if (ST.cur[0] == 'project') return projectBody(PLAN[ST.cur[1]], tab);
  const p = partNow(), b = BUY[ST.cur[1]];
  if (ST.cur[0] == 'find') return findBody();
  if (ST.cur[0] == 'buy') {
    return `<ul>${countRow('want')}${['order', 'price', 'note'].map(editRow).join('')}${b.link ? `<li><a class="r" href="${esc(b.link)}" target="_blank" rel="noopener"><span class="n">Shop page</span><span class="v">${esc(siteOf(b.link))}</span></a></li>` : ''}${goRow('part-' + p.id, 'Part', esc(countSay(p)))}</ul><p class="acts end"><button class="b bad" data-does="remove">Remove from the list</button></p>`;
  }
  if (tab == 'Sources') return `${p.src?.length ? srcList(p) : ''}${ST.guest ? '' : `<ul>${row('m3d', 0, '3D model', modelOf(p) ? esc(p.m3d[0]) : 'None')}</ul>`}`;
  if (tab == 'History') return `<ul>${pastRows(p)}</ul>`;
  if (tab == 'Similar') return `<ul>${similarTo(p, Object.values(P).filter(isListed)).map(x => `<li>${partRow(x)()}</li>`).join('')}</ul>`;
  if (tab == 'Holes') return `<ul>${holesBody(p, ST.sel?.[0] == 'strip' ? ST.sel[1] : -1)}</ul>`;
  return `<ul>${pinsOf(p).map((q, i) => row('pin', i, esc(q.name), esc(q.role || ''), tab == 'Legs' ? num(i + 1) : '')).join('')}</ul>`;
}
const group = (name, rows) => rows ? `<h3>${name}</h3><ul>${rows}</ul>` : '';
const stripesOf = p => `<span class="strs">${(p.m3?.[0] == 'res' ? p.m3[1] : bandsFor(ohmOf(p), 5)).map(c => `<i style="background:${HUEC[c]}"></i>`).join('')}</span>`;
export const pastRows = p => HIST.id != p.id || !HIST.rows ? `<li class="none0 ${HIST.failed ? '' : 'soon'}">${HIST.failed ? 'Pinbin does not answer. Open this again in a moment.' : 'One moment.'}</li>`
  : HIST.rows.map((c, i) => row('past', i, c.did.map(didSay).map(esc).join('. '), c.undone ? 'Undone' : when(c.at))).join('');
const projectsOf = p => [...usesOf(p.id).map(([pr, n]) => ['project-' + pr.id, esc(pr.name), pr.done ? 'has' : 'needs', n]), ...DESK.flatMap(d => d.has.filter(h => h[0] == p.id).map(h => ['', esc(cap0(d.name.replace('the ', ''))), 'has', esc(h[1])]))];
function usedRow(p) { // One project stands in the list. More of them stand together in a row that opens
  const l = projectsOf(p), [h, name, say, n] = l[0] || []; if (!l.length) return '';
  if (l.length > 1) return row('used', 0, 'Projects', l.length);
  const words = `${say == 'has' ? 'In' : 'Needed for'} ${name}`; return h ? goRow(h, words, n) : `<li class="r"><span class="n">${words}</span><span class="v">${n}</span></li>`;
}
function groupsOf(p) { // Above the tabs: what the person has and where it is, then what the part is
  const own = !ST.guest;
  const facts = (p.facts || []).map((f, i) => row('fact', i, esc(f.name), esc(units(f.value)))).join('') + (own && isResistor(p) ? ohmOf(p) ? goRow('find-resistor-' + ohmOf(p), 'Stripes', stripesOf(p)) : goRow('find-resistor', 'Find a resistor by its stripes', '') : '');
  return `${own ? group('In your workshop', `${countRow('owned')}${usedRow(p)}${buysOf(p).map(x => goRow('buy-' + x.id, esc(stateSay(x)), x.want)).join('')}${editRow('place')}${editRow('note')}`) : ST.base ? group('In this workshop', `${p.owned === undefined ? '' : `<li class="r"><span class="n">Owned</span><span class="v">${p.count && !p.owned ? 'Not counted' : p.owned}</span></li>`}${projectsOf(p).map(([h, name, , n]) => goRow(h, `Part of ${name}`, n)).join('')}`) : ''}${group('About this part', facts)}`;
}

export async function past(id) { // History comes from the server when somebody looks at it
  if (HIST.id == id && HIST.version == VERSION) return;
  if (HIST.id != id) HIST.rows = null;
  Object.assign(HIST, { id, version: VERSION, failed: false });
  const now = VERSION, rows = await historyOf(id), here = ST.cur && key(ST.cur) == 'part-' + id && tabNow() == 'History';
  if (HIST.id != id || HIST.version != now) return; // A newer question is on its way
  if (rows && here && ST.sel?.[0] == 'past') { const open = HIST.rows?.[ST.sel[1]]?.id, i = rows.findIndex(c => c.id == open); ST.sel = i < 0 ? null : ['past', i]; } // A new change moves the rows down. Undo must stay with the row that is open
  HIST.failed = !rows; if (rows) HIST.rows = rows;
  if (here) paint();
  if (!rows) HIST.version = -1; // So the next look at it asks again
}
