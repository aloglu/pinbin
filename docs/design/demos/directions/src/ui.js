// Shared content blocks and events. Each direction supplies paint() and its own layout.
const b0 = e => !e.target.closest('#def,[data-word]');
const ST = { fix: false, step: -1, wire: null, pin: {}, zoom: false, tab: 'steps' };
const res = k => `<b class="res ${k}">${ICON[k]}${RESULT[k]}</b>`;
const stopBlock = () => ST.fix
  ? `<section class="alert check">${res('check')}<h2>Suggested fix, not saved yet</h2><p>${STOP.after}</p><div class="acts"><button class="btn pri" data-copy>Copy request for your agent</button><button class="btn" data-fix="0">Back to saved plan</button></div><p class="ask">${STOP.ask}</p></section>`
  : `<section class="alert stop">${res('stop')}<h2>${STOP.title}</h2><p>${STOP.body}</p><p>${words(STOP.fix)}</p><div class="acts"><button class="btn pri" data-fix="1">Show the fix</button></div></section>`;
const checkBlock = p => `<section class="alert check small">${res('check')}<h2>${p.check[0]}</h2><p>${p.check[1]}</p></section>`;
const unBlock = p => p.un ? `<section class="alert check small">${res('check')}<h2>Not checked yet</h2><p>${words(p.care)}</p></section>` : '';
const stepList = () => `<ol class="steps">${steps(ST.fix).map((s, i) => `<li><button data-step="${i}" aria-pressed="${ST.step == i}"><i>${i + 1}</i><span><b>${s[0]}</b><small>${s[1]}</small></span>${s[3] ? ICON.stop : ''}</button></li>`).join('')}</ol>`;
const checkList = () => `<ul class="checks">${checks(ST.fix).map(c => `<li>${res(c[0])}<h3>${c[1]}</h3><p>${c[2]}</p></li>`).join('')}</ul>`;
const needsOf = pr => { const m = new Map(pr.needs); if (pr.id == 'parking' && ST.fix) pr.fixNeeds.forEach(([k, n]) => m.set(k, n)); return [...m]; };
const wireLine = () => { const w = wires(ST.fix).find(w => w.id == ST.wire); return w ? `<div class="wline" role="status"><i style="background:${w.c}"></i><p><b>${w.t}</b> ${w.A} to ${w.B}. ${w.why}</p><button data-unwire aria-label="Clear wire">${ICON.x}</button></div>` : ''; };
const stepLine = () => { const a = steps(ST.fix), s = a[ST.step]; return s && !ST.wire ? `<div class="wline sline" role="status"><b class="num">${ST.step + 1}</b><p><b>${s[0]}</b> ${s[1]}</p><button data-go="${ST.step - 1}" aria-label="Previous step" ${ST.step ? '' : 'disabled'}>${ICON.back}</button><button data-go="${ST.step + 1}" aria-label="Next step" class="nx" ${ST.step < a.length - 1 ? '' : 'disabled'}>${ICON.back}</button></div>` : ''; };
const wiringBox = () => { const on = ST.wire ? [ST.wire] : ST.step >= 0 ? steps(ST.fix)[ST.step][2] : []; return `<div class="wbox ${ST.zoom ? 'big' : ''}"><div class="wscroll" data-keep="w">${wiringSvg(ST.fix, on, ST.wire)}</div><button class="zoom" data-zoom aria-label="${ST.zoom ? 'Show all wiring' : 'Zoom in'}">${ST.zoom ? ICON.minus : ICON.plus}</button></div>`; };
const pinDetail = id => { const p = (PINS[id] || []).find(p => p.n == ST.pin[id]); return p ? `<div class="pdet" role="status"><b class="tag ${p.g}">${p.name}</b><p><b>${p.role}, pin ${p.n}.</b> ${words(p.say)}</p></div>` : ''; };
const srcList = p => sources(p).length ? `<ul class="src">${sources(p).map(s => `<li><a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a><small>${s[2]}</small></li>`).join('')}</ul>` : '<p class="nosrc">No source saved. Treat this as a general note.</p>';
const usedBy = p => Object.entries(p.use).map(([k, n]) => `<a href="#project-${k}">${PROJECTS[k].name}</a> uses ${n}`).join('. ');
const hash = () => { let [k, ...r] = location.hash.slice(1).split('-'); r = r.join('-'); return k == 'part' && P[r] ? ['part', r] : k == 'project' && PROJECTS[r] ? ['project', r] : k == 'drawer' && DRAWERS.some(d => d[0].toLowerCase() == r) ? ['drawer', r.toUpperCase()] : k == 'word' ? ['word', r] : ['home', '']; };
function keep(fn) { // Keeps focus and scroll positions when content changes
  const a = document.activeElement, at = a && [...a.attributes].filter(x => x.name.startsWith('data-') || x.name == 'id' || x.name == 'href').map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('');
  const pg = $('#pg'), pt = pg?.scrollTop; const sc = $$('[data-keep]').map(e => [e.dataset.keep, e.scrollLeft, e.scrollTop]); fn();
  sc.forEach(([k, x, y]) => { const e = $(`[data-keep="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y; } });
  if (pg) pg.scrollTop = pt;
  if (at && document.activeElement !== a) { const e = $(at); e?.focus({ preventScroll: true }); }
}
let onWord = (k, b) => { const d = $('#def'); d.innerHTML = `<h3>${k}</h3><p>${WORDS[k]}</p><button aria-label="Close">${ICON.x}</button>`; d.hidden = false; const r = b.getBoundingClientRect(), h = d.offsetHeight, w = d.offsetWidth; d.style.left = Math.max(16, Math.min(r.left, innerWidth - w - 16)) + 'px'; d.style.top = (r.bottom + h + 12 < innerHeight ? r.bottom + 8 : Math.max(12, r.top - h - 8)) + 'px'; const c = $('button', d); c.onclick = () => { d.hidden = true; b.focus({ preventScroll: true }); }; c.focus({ preventScroll: true }); };
document.addEventListener('click', e => {
  if (b0(e)) $('#def').hidden = true;
  const b = e.target.closest('[data-w],[data-pin],[data-step],[data-fix],[data-copy],[data-count],[data-word],[data-zoom],[data-unwire],[data-tab],[data-go]'); if (!b) return; const d = b.dataset, id = b.closest('[data-id]')?.dataset.id;
  if (d.word) return onWord(d.word, b);
  if (d.copy !== undefined) return copyAsk(b);
  if (d.count) return changeCount(P[id], +d.count, () => keep(paint));
  if (d.w) { ST.wire = ST.wire == d.w ? null : d.w; }
  else if (d.pin) ST.pin[id] = +d.pin;
  else if (d.step) { ST.step = ST.step == d.step ? -1 : +d.step; ST.wire = null; }
  else if (d.go) { ST.step = +d.go; ST.wire = null; }
  else if (d.fix) { ST.fix = d.fix == '1'; ST.wire = null; ST.step = -1; }
  else if (d.zoom !== undefined) { ST.zoom = !ST.zoom; keep(paint); const s = $('.wscroll'); if (ST.zoom && s) { s.scrollLeft = s.scrollWidth * .34; s.scrollTop = s.scrollHeight * .2; } return; }
  else if (d.unwire !== undefined) ST.wire = null;
  else if (d.tab) ST.tab = d.tab;
  keep(paint);
  if (d.step && ST.step >= 0) { const w = $('.wbox'); if (w && !w.closest('.fx') && w.getBoundingClientRect().top < 0) w.scrollIntoView({ block: 'start' }); }
});
document.addEventListener('keydown', e => {
  if (e.key == 'Escape' && !$('#def').hidden) { $('#def').hidden = true; e.stopImmediatePropagation(); return; }
  if (e.key == '/' && !/INPUT/.test(e.target.tagName)) { const f = $('#find'); if (f) { e.preventDefault(); f.focus(); } }
});
let rz, rw = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth != rw) { rw = innerWidth; keep(paint); } }, 120); });
