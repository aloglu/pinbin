// Settings, questions before something is lost, and the details: all words about the open page stand in one column.
// On a large screen the list stays, and the details stand in a window over the picture. On a phone, a page takes the place of the list.
const stacked = () => { const { clientWidth: w, clientHeight: h } = $('#pg'); return w < 900 && h > w; }; // The words stand below the picture. Otherwise they stand beside it.

// Empty space around the picture on a large screen, so a small part does not fill all of it
const air = (W, H, pins = 0) => { const k = pins > 14 ? .4 : 1; return W < 700 ? [0, 0, 0, 0] : [W * .15 * k, H * .11 * k, W * .15 * k, H * .11 * k]; }; // The names of many pins need a bigger part

// ---- Settings: the fourth list, next to Parts, Projects and To Buy
const THEMES = [['device', 'Same as this device'], ['light', 'Light'], ['dark', 'Dark']];
const settingsBody = () => `<li class="set"><h2 id="set-theme">Colours</h2><div role="radiogroup" aria-labelledby="set-theme">${THEMES.map(([v, n]) => `<button class="opt" role="radio" aria-checked="${PREF.theme == v}" data-set="theme" data-to="${v}">${n}</button>`).join('')}</div><p>This setting is for this device only. Your phone and your computer can have different ones.</p></li>`;
function setTo(k, v) { prefer(k, v); list(); if (M3 && is3()) M3.draw(); }

// ---- A question before something is lost
function sure(title, text, word, act) {
  const d = $('#ask');
  d.innerHTML = `<h2 id="ask-t">${esc(title)}</h2><p>${esc(text)}</p><form method="dialog"><button class="b" value="">Cancel</button><button class="b k" value="yes">${esc(word)}</button></form>`;
  d.onclose = () => { const yes = d.returnValue == 'yes'; d.returnValue = ''; if (yes) act(); }; // A slow browser can tell about two closed windows at once. One yes counts once
  d.returnValue = ''; d.showModal();
}

// ---- The column of the details
let SHUT = false, ROOM = 0; // Beside the list, the details stand in a window over the picture. SHUT: the person put it away. ROOM: how much of the picture it covers
const detailsHead = name => small() ? '' : `<header class="top">${AT.from ? backLink(`<span>${esc(nameOf(AT.from.split('/')[0]))}</span>`) : ''}<h1>${name}</h1></header>`;
const rowOpen = () => ['fact', 'pin', 'past', 'wire', 'obj', 'chk', 'help', 'm3d'].includes(ST.sel?.[0]) && cur[0] != 'find'; // The chosen row opens, and its explanation stands in it
function rowSay() {
  const { take = '', text, does = '' } = read();
  return `<div class="un">${take ? `<div class="take">${take}</div>` : ''}${text}${does ? `<p class="acts">${does}</p>` : ''}</div>`;
}
const wireRing = (pr, k) => `<i class="ri ${k[1] == '.' || !pr.made ? 'dk' : 'lt'}"></i>`; // The same colour as the ring in the picture

function stepBody(pr) { // One step: what to take, where it goes, and Done
  const S = flatSteps(pr), i = ST.sel[1], s = S[i], r = read(), d = isDone(pr.id, s), bars = S.map((x, j) => `<i class="${j == i ? 'n' : isDone(pr.id, x) ? 'o' : ''}"></i>`).join(''), next1 = S.slice(i + 1, i + 5);
  return `<div class="step"><div class="at"><button class="sq" data-nav="-1" aria-label="Previous step" ${i ? '' : 'disabled'}>${I.l}</button><span>Step ${i + 1} of ${S.length}</span><button class="sq" data-nav="1" aria-label="Next step" ${i < S.length - 1 ? '' : 'disabled'}>${I.r}</button><button class="all" data-home>${pr.draft ? 'All of the draft' : 'All steps'}</button></div>
    <div class="bars" aria-hidden="true">${bars}</div><h2>${esc(units(s.t))}</h2>${r.take ? `<div class="take">${r.take}</div>` : ''}<div class="tx">${r.text}</div>${r.does ? `<p class="acts">${r.does}</p>` : ''}</div>
    <p class="do">${pr.draft ? button('decide', 'Decide') : `${d ? `<span class="st ok">${I.ok}You did this step</span>` : ''}<button class="b ${s.copy || d ? '' : 'k'}" data-done="${i}">${d ? 'Not done' : 'Done'}</button>`}</p>
    ${next1.length ? `<h3>Next</h3><ul>${next1.map((x, j) => row('step', i + 1 + j, esc(units(x.t)), x.c ? `<i style="background:${x.c}"></i>` : '', num(isDone(pr.id, x) ? I.ok : i + 2 + j))).join('')}</ul>` : ''}`;
}

function detailsBody(p, pr, name) {
  const up = detailsHead(name), ts = tabsOf(p), tab = tabNow();
  if (pr && ST.sel?.[0] == 'step') return up + stepBody(pr);
  const strip = ts.length > 1 ? `<div class="tabs">${ts.map(t => `<button data-tab="${t}" data-bold="${t}" aria-pressed="${t == tab}">${t}</button>`).join('')}</div>` : '';
  if (pr) {
    const r = ST.sel?.[0] == 'var' ? read() : readProject(pr), n = NOW[pr.id], some = !pr.draft && n.count && n.count < n.of;
    return `${up}<div class="in"><p class="say">${pr.draft ? '<b>Draft.</b> ' : ''}${esc(pr.goal)}</p>${pr.draft ? '' : `<p class="now">${stateRow(pr)}${tally(pr) && `<button data-checks title="Show the checks">${tally(pr)}</button>`}</p>`}${pr.variants ? `<div class="sgs pv" role="group" aria-label="Variant">${pr.variants.map(v => `<button class="b sg" data-v="${v.id}" data-bold="${esc(v.name)}" aria-pressed="${ST.v[pr.id] == v.id}">${esc(v.name)}</button>`).join('')}</div>` : ''}<div class="tx">${r.text}</div>${some ? `<div class="bars" role="img" aria-label="${n.count} of ${n.of} steps done">${flatSteps(pr).map(s => `<i class="${isDone(pr.id, s) ? 'o' : ''}"></i>`).join('')}</div>` : ''}<p class="acts">${readProject(pr).does}</p></div>${strip}${projectBody(pr, tab)}`;
  }
  if (cur[0] == 'find') { const r = read(); return `${up}<div class="in"><h2>${r.title}</h2><div class="tx">${r.text}</div>${r.does ? `<p class="acts">${r.does}</p>` : ''}</div>${findBody()}`; }
  if (cur[0] == 'buy') {
    const r = read();
    return `${up}<div class="in"><h2>${r.title}</h2><div class="tx">${r.text}</div><p class="acts">${r.does}</p></div>${body()}`;
  }
  const l = cares(p), kin = Object.values(P).filter(x => x.type == p.type).sort(byName), s = tab == 'Holes' && ST.sel?.[0] == 'strip' && readStrip(p, ST.sel[1]);
  return `${up}<div class="in"><p class="say">${txt(p.what) || 'Pinbin knows nothing about this part yet.'}</p>${l.map(c => `<div class="care">${c[3] == 'Check first' ? `<b>${c[0]}.</b> ` : ''}${txt(c[1])}${c[3] == 'Not checked yet' ? ' <b>Not checked yet.</b>' : ''}</div>`).join('')}</div>${detailRows(p)}${strip}${
    s ? `<div class="in"><h2>${s.title}</h2><div class="tx">${s.text}</div></div>` : ''}${tab == 'Similar' ? `<ul>${kin.filter(x => x != p).map(x => `<li>${partRow(x)()}</li>`).join('') || '<li class="none0">There is no other part of this kind.</li>'}</ul>` : body(tab)}${srcLine(p)}`;
}
const srcLine = p => p.src?.length ? `<p class="src0"><small>From ${p.src.map(s => s.url ? `<a class="t" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)).join(', ')}.</small></p>` : '';
// On a phone, the name of the open page stands in place of the lists, with the arrow back before it
function titleBar(name) {
  const o = $('#open'), html = name && small() ? `${backLink()}<h1>${name}</h1>` : '';
  if (o.innerHTML != html) o.innerHTML = html;
  o.hidden = !html;
}

// The meaning of an underlined word stands directly below its text. ST.term: the word, and which one it is in the column
function explainWord() {
  const [w, n] = ST.term, at = $$('#rows .w')[n]?.closest('p,.care');
  if (!at || !WORDS[w]) { ST.term = null; return; }
  at.insertAdjacentHTML('afterend', `<div class="wd"><b>${esc(w)}.</b> ${WORDS[w]}<button class="sq" data-unword aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`);
}
function tapWord(b) {
  const now = [b.dataset.word, $$('#rows .w').indexOf(b)];
  ST.term = ST.term?.join() == now.join() ? null : now;
  paint(); $('#rows .wd')?.scrollIntoView({ block: 'nearest' });
}

const scroller = () => stacked() ? $('#pg') : $('#rows .sc');
const nameIt = e => e.tagName + Object.entries(e.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`).join('');
const inPicture = ['pin', 'wire', 'obj', 'strip', 'step']; // On a phone, the picture comes along only for something that is in it
const gliding = () => !!GLIDE;
function glide(s, to) { // A short move, so the eye can follow the row. It always arrives, also when the browser draws nothing for a moment
  const g = GLIDE = { to }, from = s.scrollTop, t0 = performance.now(), next1 = t => { if (GLIDE != g) return; const k = clamp((t - t0) / 180, 0, 1); s.scrollTop = from + (to - from) * (1 - (1 - k) ** 3); if (k < 1) requestAnimationFrame(next1); };
  requestAnimationFrame(next1); setTimeout(() => { if (GLIDE == g) { s.scrollTop = to; GLIDE = null; } }, 260);
}
for (const e of ['pointerdown', 'wheel']) addEventListener(e, () => { GLIDE = null; }, { capture: true, passive: true }); // The person takes over
let was0 = '', sel0 = '', HOLD = null, GLIDE = null; // What the column showed, and what was chosen. HOLD: the control that the person pressed, and its place on the screen. GLIDE: where the page is moving to
function drawDetails(p, pr, name, fresh, back) { // back: how far the person had scrolled, when they come back to this page
  const a = document.activeElement, focus = a?.closest?.('#rows') && Object.keys(a.dataset).length ? [nameIt(a), a.dataset.done !== undefined || a.dataset.start !== undefined ? '[data-done]' : ''] : null, range = focus && /INPUT|TEXTAREA/.test(a.tagName) ? [a.selectionStart, a.selectionEnd] : null;
  const old = scroller(), top = gliding() ? GLIDE.to : old?.scrollTop || 0, high = old?.clientHeight || 0, across = $('#code')?.scrollLeft || 0, step1 = ST.sel?.[0] == 'step', now = key(cur) + (step1 ? ' step ' + ST.sel[1] : ''), left = back === undefined && was0.startsWith(key(cur) + ' step') && !step1, sel1 = now + JSON.stringify(ST.sel), held = HOLD;
  HOLD = GLIDE = null;
  REDRAW = true; $('#rows').innerHTML = small() ? `<div class="sc" data-t="${tabNow()}">${detailsBody(p, pr, name)}</div>` : detailsBody(p, pr, name).replace(/^(<header.*?<\/header>)([^]*)$/, (all, h, t) => `${h}<div class="sc" data-t="${tabNow()}">${t}</div>`); REDRAW = false;
  $('#app').classList.toggle('on', inPicture.includes(ST.sel?.[0]));
  ROOM = small() || SHUT ? 0 : $('#rows').offsetWidth + 16; $('#main').style.setProperty('--room', ROOM + 'px');
  $$('#rows textarea').forEach(grow);
  if (across && $('#code')) $('#code').scrollLeft = across;
  const s = scroller(), same = now == was0 && !fresh, to = y => { // Go there, also when what follows is too short for it
    const more = y + Math.max(high, s.clientHeight) - s.scrollHeight; if (y > 0 && more > 0) $('#rows .sc').insertAdjacentHTML('beforeend', `<div style="flex:none;height:${Math.ceil(more)}px"></div>`);
    s.scrollTop = y;
  };
  let y = back ?? (same ? top : 0);
  to(y);
  const pressed = back === undefined && same && held && $('#rows ' + held[0]);
  if (pressed) to(y = Math.max(0, y + pressed.getBoundingClientRect().top - held[1]));
  const e = back !== undefined || sel1 == sel0 ? null : left ? $(`#rows [data-k=step][data-i="${ST.at[cur[1]]}"]`) : step1 || cur[0] == 'find' ? null : $('#rows .un')?.parentElement || $('#rows .r[aria-pressed=true]');
  was0 = now; sel0 = sel1;
  if (e) { // A new choice is on the screen, below what stays at the top. After that, the person can scroll away from it
    const b = e.getBoundingClientRect(), c = s.getBoundingClientRect(), t = stacked() ? Math.max(c.top, $('#list').getBoundingClientRect().bottom, $('#app').classList.contains('on') ? $('#main').getBoundingClientRect().bottom : 0) : c.top, head = $('#rows .g') ? 46 : 0;
    const by = left ? b.top - t - head - (c.bottom - t) / 3 : b.top < t + head ? b.top - t - head : b.bottom > c.bottom ? Math.min(b.bottom - c.bottom, b.top - t - head) : 0;
    if (Math.abs(by) > 1) { if (pressed && !matchMedia('(prefers-reduced-motion: reduce)').matches) glide(s, s.scrollTop + by); else s.scrollTop += by; }
  }
  if (ST.term) explainWord();
  if (ST.pal) $('#rows .cs')?.scrollIntoView({ block: 'nearest' });
  if (focus && !fresh) { const f = $('#rows ' + focus[0]) || (focus[1] ? $('#rows ' + focus[1]) : null); f?.focus({ preventScroll: true }); if (range && f?.setSelectionRange) f.setSelectionRange(...range); }
}
