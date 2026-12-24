// The page: the list on the left, the picture with its explanation in the middle, and the details on the right.
const ST = { sel: null, word: null, tab: {}, pal: false, side: 0, v: {}, wire: {}, at: {} }; // The chosen row, the open word, and the open tab of each page. For projects: open colours, turned over, the variant, the wire colours, and the last step
let Q = '', LIST = 'parts', cur = null, painted = ''; // The search, the open list, the open page [kind, id], and the page that is on the screen
const small = () => $('#pg').clientWidth < 900, hash = () => location.hash.slice(1);
const DRAFT = {}; // Text that is typed but not saved yet
let PEND = null; // A count that is still changing: { kind, id, base, now }
const HIST = { id: '', version: -1, rows: null, failed: false };

const I = {
  l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l7 7-7 7"/></svg>',
  ok: '<svg class="ok" viewBox="0 0 24 24" aria-label="Done"><path d="M4 13l5 5L20 6"/></svg>',
  p: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', m: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
};
const units = t => t.replace(/(\d) (?=(V|mA|mAh|A|mm|cm|m|kΩ|MΩ|Ω|nF|µF)(?![A-Za-z0-9]))/g, '$1\u00a0').replace(/(\d) × (?=\d)/g, '$1\u00a0×\u00a0');
const txt = t => words(units(mark(t)).replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, (all, w, l) => WORDS[cap0(w)] ? all : (l || '|' + w).slice(1))).replace(/class="word"/g, 'class="w"'); // Only words that Pinbin explains get a line under them
const lab = k => `<span class="s ${k}">${{ stop: 'Stop', check: 'Check first', none: 'No problem found' }[k]}</span>`;
const when = at => { const d = new Date(at), o = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }; if (d.getFullYear() != new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleString('en-GB', o); };
const who = c => ({ owner: 'You', agent: 'Your agent', import: 'Import from the old Pinbin' })[c.actor] || c.actor;

// ---- Which page is open
const itemOf = ([k, id]) => k == 'find' ? id == 'resistor' && FINDER : k == 'part' ? P[id]?.ghost ? null : P[id] : k == 'project' ? [...drafts(), ...projects()].find(pr => pr.id == id) : BUY[id] && BUY[id].state != 'arrived' ? BUY[id] : null;
const partNow = () => cur && (cur[0] == 'find' ? FINDER : cur[0] == 'part' ? P[cur[1]] : P[BUY[cur[1]]?.part]); // On the page of a project: nothing
const route = () => { const m = /^(find)-(resistor)(?:-|$)/.exec(hash()) || /^(part|buy|project)-(.+)$/.exec(hash()), r = m && [m[1], m[2]]; return r && itemOf(r) ? r : null; };
const key = r => r.join('-');
const nameOf = h => { const [, k, id] = /^(part|buy|project|find)-(.+)$/.exec(h) || []; return k == 'find' ? FINDER.name : k == 'part' ? P[id]?.name : k == 'project' ? PLAN[id]?.name : k ? 'Shopping list' : 'the list'; };

// ---- Going somewhere, and back
// A place is what the browser’s Back leads to: a list, a page, or a page with “/step” when one step is open. Each entry of the browser’s history remembers
// n: its number. way: the places before it. from, root: the page that opened it, and the first page of that row. page: what the details showed beside a list. step: the open step.
let AT = { n: 0, way: [], from: '', root: '' }, PLACE = '', HERE = '', opened = false, returned = null, LEAVING = null, GOING = 0, HOME = false, SHOW1 = false;
const LIST_OF = { part: 'parts', find: 'parts', buy: 'shopping', project: 'projects' }, LEFT = {}; // What each entry looked like when the person left it
const onPage = () => !!cur && (!!route() || !small()), isList = x => !!TABS[x] || x == 'settings';
const whereNow = () => onPage() ? key(cur) + (bench() && ST.sel?.[0] == 'step' ? '/step' : '') : LIST;
const lsTop = () => $('#ls').clientHeight ? $('#ls').scrollTop : KEEP[Q ? 'found' : LIST] || 0;
const look0 = () => ({ sel: ST.sel, top: scroller()?.scrollTop, list: LIST, q: Q, ls: lsTop() });
const keepAt = () => history.replaceState(AT, '');
const setQ = q => { Q = q; $('#find').value = q; $('#clr').hidden = !q; };

function moved() { // The address changed, or Back went to another entry of the same page
  const old = history.state?.way && history.state, r = route(), solo = small();
  LEFT[AT.n] = LEAVING || look0(); LEAVING = null; GOING = 0;
  if (old) {
    const v = LEFT[old.n] || {}, sel = HOME || bench() && v.sel?.[0] == 'step' ? null : v.sel || null;
    const steps = AT.step !== undefined && old.step === undefined && old.page == AT.page; // Out of a step: the list shows the step where the person was
    AT = old;
    returned = { sel: AT.step === undefined ? sel : ['step', AT.step], top: steps ? undefined : v.top };
    if (!r && AT.page) { const m = /^(find|part|buy|project)-(.+)$/.exec(AT.page); if (m && itemOf([m[1], m[2]])) cur = [m[1], m[2]]; }
    if (v.list && (solo || v.list != LIST)) { LIST = v.list; setQ(v.q); LSTOP = v.ls; }
  } else { // A new place
    const from = r ? opened && !isList(PLACE) ? PLACE : '' : solo ? '' : AT.from;
    AT = { n: AT.n + 1, way: [...AT.way, PLACE].slice(-60), from, root: from && (AT.root || from.split('/')[0]) };
    delete LEFT[AT.n];
    if (r) returned = { sel: null, top: 0 }; else if (!solo && ST.sel?.[0] == 'step') AT.step = ST.sel[1]; // Beside another list, the page stays as it is
    if (r && solo) setQ('');
    keepAt();
  }
  if (r) SHUT = false;
  if (r && !old && !opened && !Q && inList(key(r)) < 0) { LIST = LIST_OF[r[0]]; delete KEEP[LIST]; LSTOP = undefined; } // Somebody typed the address
  SHOW1 = !!r && !old && !opened; opened = HOME = false; HERE = hash(); openFind(HERE);
}
function settle() { // After each painting. A step is a place of its own, so Back leaves the step and not the project.
  const step = onPage() && bench() && ST.sel?.[0] == 'step' ? ST.sel[1] : undefined, page = cur ? key(cur) : '';
  if (LEAVING && page == AT.page && (step === undefined) != (AT.step === undefined)) {
    LEFT[AT.n] = LEAVING;
    AT = { ...AT, n: AT.n + 1, way: [...AT.way, PLACE].slice(-60), page, step }; delete LEFT[AT.n];
    history.pushState(AT, '');
  } else if (page != AT.page || step !== AT.step) { AT = { ...AT, page, step }; keepAt(); }
  LEAVING = null; PLACE = whereNow();
}
function swap(h) { history.replaceState(AT, '', '#' + h); returned = { sel: null, top: 0 }; HERE = hash(); openFind(HERE); paint(); } // Another page in the same place, for a page that is gone
const backTo = () => AT.step !== undefined ? key(cur) : AT.from || (small() ? LIST : ''); // Where the arrow and Escape lead
function goBack() {
  const t = backTo(), list = isList(t), i = AT.way.findLastIndex(x => list ? isList(x) : x == t);
  if (!t || Date.now() - GOING < 600) return; // The browser needs a moment. A second press must not go farther
  if (i >= 0) { GOING = Date.now(); return history.go(i - AT.way.length); }
  if (AT.step !== undefined) { ST.sel = ST.term = null; paint(); } else swap(t.split('/')[0]);
}
const backLink = (inside = '') => { const t = backTo(), h = t.split('/')[0]; return `<a class="sq" data-back href="#${h}" aria-label="Back to ${isList(h) ? 'the list' : esc(AT.step !== undefined ? 'all steps' : nameOf(h))}">${I.l}${inside}</a>`; };

// ---- One row, used for everything
const eq = (k, i) => ST.sel && ST.sel[0] == k && ST.sel[1] == i;
const row = (k, i, name, val = '', lead = '') => {
  const on = !!eq(k, i), opens = bench() && !['step', 'strip'].includes(k) && cur[0] != 'find'; // In Bench, a row opens and shows its explanation
  return `<li><button class="r" data-k="${k}" data-i="${i}" ${opens ? `aria-expanded="${on}"` : `aria-pressed="${on}"`}>${lead}<span class="n">${name}</span>${val ? `<span class="v">${val}</span>` : ''}</button>${opens && on && rowOpen() ? rowSay() : ''}</li>`;
};
const link = (h, name, val = '', lead = '') => `<a class="r" href="#${h}">${lead}<span class="n">${name}</span>${val ? `<span class="v">${val}</span>` : ''}</a>`;
const num = n => `<span class="l num">${n}</span>`;
const CROP = { npn: [0, 0, 5.4, 6], link: [0, 0, 22, 12], lcd: [0, 0, 82, 36], ledr: [0, 0, 6.2, 6.4], ledy: [0, 0, 6.2, 6.4], ldr: [0, 0, 6, 6] };
for (const k in SHAPES) if (SHAPES[k].m3?.[0] == 'res') CROP[k] = [5, -.3, 10, 3.4];
const pic = p => {
  if (p.look) return `<span class="l">${(CROP[p.look] ||= ART[p.look][3]) ? `<svg class="art" viewBox="${CROP[p.look].join(' ')}" aria-hidden="true">${draw(p.look)}</svg>` : svgOf(p.look, .6)}</span>`;
  return `<span class="l">${p.photo ? `<img class="th" src="/photos/${p.photo}" alt="" loading="lazy">` : ''}</span>`;
};

// ---- The list on the left. It draws only the rows in view.
const KEEP = {}, TABS = { parts: 'Parts', projects: 'Projects', shopping: 'Shopping' }, rowH = () => bench() ? 64 : 48; // How high a row is. The styles have the same numbers.
let LS = [], drawn = '', LSTOP = null; // LSTOP: where the list must stand after the next painting
const headRow = (t, more = '') => () => `<h3><span>${t}</span>${more}</h3>`;
const rowTo = (h, ...a) => Object.assign(() => link(h, ...a.map(x => typeof x == 'function' ? x() : x)), { to: h }); // to: the page that it opens
const partRow = p => rowTo('part-' + p.id, () => units(esc(p.name)), () => esc(countSay(p)), () => pic(p));
const buyRow = b => rowTo('buy-' + b.id, () => units(esc(P[b.part].name)), () => b.want, () => pic(P[b.part]));

function rowsFor() {
  if (Q.trim()) {
    const l = search(Q), size = findFor(Q), tool = size && (() => link(size > 0 ? 'find-resistor-' + size : 'find-resistor', FINDER.name, size > 0 ? val(size, 'Ω') : '', `<span class="l">${svgOf('bands', .2)}</span>`)), rows = [...findProjects(Q), ...l.map(id => partRow(P[id]))];
    if (tool) rows.splice(size > 0 && P[l[0]] && ohmOf(P[l[0]]) == size ? 1 : 0, 0, tool); // The part itself comes first
    return rows;
  }
  if (LIST == 'settings') return [];
  if (LIST == 'projects') return projectRows();
  const byPart = (a, b) => byName(P[a.part], P[b.part]);
  if (LIST == 'shopping') {
    const l = onList(), buy = l.filter(b => b.state == 'buy').sort(byPart), orders = [...new Set(l.filter(b => b.state == 'ordered').map(orderOf))].sort();
    return [...buy.length ? [headRow('To buy'), ...buy.map(buyRow)] : [], ...orders.flatMap(o => {
      const of = l.filter(b => b.state == 'ordered' && orderOf(b) == o).sort(byPart);
      return [headRow(esc(o), of.length > 1 ? `<button data-all="${esc(o)}">All arrived</button>` : ''), ...of.map(buyRow)];
    })];
  }
  return WORKSHOP.types.flatMap(t => { const l = Object.values(P).filter(p => p.type == t).sort(byName); return l.length ? [headRow(t), ...l.map(partRow)] : []; });
}

function list(reset) {
  LS = rowsFor(); drawn = '';
  const n = LS.length, el = $('#ls ul');
  $('#bar').innerHTML = Q.trim() ? `<div class="sub"><h2 role="status">${n} ${n == 1 ? 'result' : 'results'}</h2></div>` : `<div class="tabs">${Object.entries(TABS).map(([h, t]) => `<a href="#${h}" aria-current="${LIST == h}">${t}</a>`).join('')}<a class="gear" href="#settings" aria-label="Settings" title="Settings" aria-current="${LIST == 'settings'}">${GEAR}</a></div>`;
  $('#app').classList.toggle('q', !!Q);
  el.style.height = n ? n * rowH() + 'px' : 'auto';
  if (reset) $('#ls').scrollTop = 0;
  if (n) return rowsIn();
  drawn = 'none';
  el.innerHTML = LIST == 'settings' && !Q.trim() ? settingsBody() : `<li class="none0">${Q.trim() ? `Nothing matches “${esc(Q)}”.` : LIST == 'shopping' ? 'Nothing to buy. To add something, open a part and press “Add to shopping list”.' : LIST == 'projects' ? 'There are no projects yet.' : 'There are no parts yet. Your agent can add them.'}</li>`;
}

function rowsIn(keep) { // keep: a row that must exist, for the keyboard
  if (drawn == 'none') return;
  const el = $('#ls'), a = Math.max(0, Math.floor(el.scrollTop / rowH()) - 5), b = Math.min(LS.length, Math.ceil((el.scrollTop + el.clientHeight) / rowH()) + 5);
  const at = document.activeElement?.closest?.('#ls li'), f = keep ?? (at ? +at.dataset.n : -1), now = onPage() ? inList(key(cur)) < 0 && AT.root || key(cur) : '', sig = [a, b, now, f].join();
  if (sig == drawn) return;
  drawn = sig;
  const ns = Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
  if (LS[f] && !ns.includes(f)) ns.push(f);
  $('#ls ul').innerHTML = ns.map(i => `<li data-n="${i}" style="top:${i * rowH()}px" aria-setsize="${LS.length}" aria-posinset="${i + 1}">${LS[i]()}</li>`).join('');
  $(`#ls [href="#${CSS.escape(now)}"]`)?.setAttribute('aria-current', 'true');
  if (LS[f]) $(`#ls li[data-n="${f}"] a`)?.focus({ preventScroll: true });
}

function step(n, d) { // The arrow keys go to the next row that is not a heading
  for (n += d; LS[n]; n += d) {
    if (LS[n]().startsWith('<h3')) continue;
    const el = $('#ls'), y = n * rowH();
    if (y < el.scrollTop) el.scrollTop = y; else if (y + rowH() > el.scrollTop + el.clientHeight) el.scrollTop = y + rowH() - el.clientHeight;
    return rowsIn(n);
  }
}

// ---- The explanation under the picture: heading, text and buttons each have a fixed place
function explain({ title, take = '', text, does = '', mark: done = '', n = 0, i = 0 }) { // take: the wire to take. mark: the button that says a step is done. On a phone it stands next to the arrows.
  const R = $('#read'), wide = !small() && view.clientWidth >= 600, nav = n > 1 ? `<nav>${small() ? done : ''}<button class="sq" data-nav="-1" aria-label="Previous" ${i ? '' : 'disabled'}>${I.l}</button><button class="sq" data-nav="1" aria-label="Next" ${i < n - 1 ? '' : 'disabled'}>${I.r}</button></nav>` : '';
  const taken1 = take && `<div class="take">${take}</div>`, acts = does + (small() ? '' : done), was = R.querySelector('[data-pal]');
  const html = `${title ? `<div class="h"><h2>${title}</h2>${wide ? taken1 : ''}</div>` : ''}<div class="tx">${wide ? '' : taken1}${text}</div>${acts || nav ? `<div class="dk">${acts ? `<div class="ac">${acts}</div>` : ''}${nav}</div>` : ''}`;
  if (was && take && R.dataset.of == title + was.dataset.pal && html.includes(`data-pal="${was.dataset.pal}"`) && was.ariaExpanded != String(ST.pal)) { // Only the colours open or close. The button stays, so its arrow can turn.
    was.ariaExpanded = ST.pal; R.querySelectorAll('.cs,.find0,.why').forEach(e => e.remove()); R.querySelector('.ends').insertAdjacentHTML('afterend', text.slice(text.indexOf('</p>') + 4));
  } else R.innerHTML = html;
  R.dataset.of = title + (R.querySelector('[data-pal]')?.dataset.pal || '');
  R.classList.toggle('wr', !!take); R.scrollTop = 0;
}
const srcSay = (p, i) => {
  const l = i === undefined ? p.src || [] : [p.src?.[i]].filter(Boolean), one = s => s.url ? `<a class="t" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name);
  if (!l.length) return '<p><small>Pinbin has no source for this. Treat it as general advice.</small></p>';
  return `<p><small>${l.length == 1 ? `${one(l[0])}.${l[0].say ? ` ${esc(l[0].say)}.` : ''}` : l.map(one).join(', ') + '.'}</small></p>`;
};
const buysOf = p => onList().filter(x => x.part == p.id);
const stateSay = b => b.state == 'buy' ? 'To buy' : b.order ? 'Ordered, ' + b.order : 'Ordered';
const cares = p => [...(p.check || []).map(c => [esc(c.title), c.say, c.src, 'Check first']), ...p.care ? [[p.unsure ? 'Before you connect it' : 'Take care', p.care, undefined, p.unsure ? 'Not checked yet' : '']] : []];
const button = (does, t, main) => `<button class="b ${main ? 'k' : ''}" data-does="${does}">${t}</button>`;

function read() {
  const p = partNow(), [k, i] = ST.sel || [], b = cur[0] == 'buy' && BUY[cur[1]];
  if (ST.word) return { title: ST.word, text: `<p>${WORDS[ST.word]}</p>`, does: '<button class="b" data-unword>Close</button>' };
  if (cur[0] == 'project') return readProject(PLAN[cur[1]], k, i);
  if (cur[0] == 'find') return readFind(i);
  if (k == 'strip') return readStrip(p, i);
  if (k == 'pin') { const l = pinsOf(p), q = l[i], use = p.look ? pinUse(p.look, q.key || q.name) : ''; return { title: `${esc(q.name)}${q.role ? ': ' + esc(q.role[0].toLowerCase() + q.role.slice(1)) : ''}`, text: q.say || use ? `<p>${txt([q.say, use].filter(Boolean).join(' '))}</p>` : '<p>Pinbin has no explanation for this pin yet.</p>', n: l.length, i }; }
  if (k == 'fact') { const f = p.facts[i]; return { title: `${esc(f.name)}: ${esc(units(f.value))}`, text: `${f.say ? `<p>${txt(f.say)}</p>` : ''}${srcSay(p, f.src)}`, n: p.facts.length, i }; }
  if (k == 'm3d') return { title: `3D model: ${p.m3d[0].toLowerCase()}`, text: `<p>${p.m3d[1]}</p>` };
  if (k == 'past') {
    const c = HIST.rows?.[i];
    if (c) {
      const n = c.count - 1, undone = c.undone ? ' It is undone now.' : '';
      return { title: c.did.map(didSay).map(esc).join('. '), text: `<p>${who(c)}, ${when(c.at)}. ${esc(c.message)}.${undone}</p>${n > 0 && !c.undone ? `<p>This change was also for ${n} other ${n == 1 ? 'record' : 'records'}. Undo takes back all of it.</p>` : ''}`, does: c.undone || c.did.some(d => d.do == 'create') ? '' : button('undo', 'Undo'), n: HIST.rows.length, i };
    }
  }
  if (k == 'use') { const l = usesOf(p.id), [pr, m] = l[i]; return { title: esc(pr.name), text: `<p>${txt(pr.goal)} It ${pr.done ? 'has' : 'needs'} ${m} of these.</p>`, does: button('open', 'Open'), n: l.length, i }; }
  if (k == 'listed') { const l = buysOf(p), x = l[i]; if (x) return { title: `${esc(stateSay(x))}: ${x.want}`, text: `<p>${x.state == 'buy' ? 'It is on your shopping list.' : 'It is on its way to you.'}</p>`, does: button('open', 'Open'), n: l.length, i }; }
  if (b) {
    if (k == 'whole') return { title: esc(p.name), text: `<p>${txt(p.what)}</p>`, does: button('open', 'Open') };
    return b.state == 'buy'
      ? { title: `To buy: ${b.want}`, text: `<p>${txt(p.what)}</p><p><small>Press Ordered after you buy it. Press Arrived when you have it, and Pinbin adds ${b.want} to your count.</small></p>`, does: button('ordered', 'Ordered') + button('arrived', 'Arrived', 1) }
      : { title: `Ordered: ${b.want}`, text: `<p>${b.want == 1 ? 'When it is here, press Arrived. Pinbin then adds it to your count.' : `When they are here, count them and press Arrived. Pinbin then adds ${b.want} to your count.`}</p>`, does: button('arrived', 'Arrived', 1) };
  }
  const c = cares(p)[k == 'care' ? i : 0];
  return c ? { title: c[0], text: `<p>${txt(c[1])}</p>${srcSay(p, c[2])}` } : { text: `<p>${txt(p.what) || 'Pinbin knows nothing about this part yet.'}</p>` };
}

// ---- The details on the right
const tabsOf = p => cur[0] == 'project' ? PROJECT_TABS(PLAN[cur[1]]) : cur[0] == 'buy' ? ['Shopping'] : cur[0] == 'find' ? ['Resistor'] : ['Details', ...boardOf(p) ? ['Holes'] : [], ...pinsOf(p).length ? [/^led/.test(p.look) ? 'Legs' : 'Pins'] : [], 'History'];
const pinNow = () => ST.sel?.[0] == 'pin' ? ST.sel[1] : -1;
const tabNow = () => {
  if (bench()) return benchTab();
  const l = tabsOf(partNow()), t = ST.tab[key(cur)]; return l.includes(t) ? t : l[0];
};
const draftKey = f => key(cur) + '.' + f;

function stepper(f, label, now, least, hint = '') {
  const v = PEND && PEND.id == cur[1] && PEND.f == f ? PEND.now : now;
  return `<li class="r"><label class="n" for="f-${f}">${label}</label><span class="ct"><button class="sq" data-add="-1" data-of="${f}" aria-label="One less" ${v !== '' && v <= least || v === '' ? 'disabled' : ''}>${I.m}</button><input id="f-${f}" data-f="${f}" inputmode="numeric" autocomplete="off" value="${v}" ${hint ? `placeholder="${esc(hint)}"` : ''}><button class="sq" data-add="1" data-of="${f}" aria-label="One more">${I.p}</button></span></li>`;
}
function field(f, label, hint, long) {
  const saved = itemOf(cur)[f] || '', d = DRAFT[draftKey(f)], v = d ?? saved, at = `id="f-${f}" data-f="${f}" placeholder="${hint}" autocomplete="off"`, flag = d !== undefined && d.trim() != saved ? '<span class="uns">Not saved yet</span>' : '';
  return `<li class="r fd ${long ? 'long' : ''}"><label class="n" for="f-${f}">${label}${flag}</label>${long ? `<textarea ${at} rows="1" maxlength="2000">${esc(v)}</textarea>` : `<input ${at} maxlength="60" value="${esc(v)}" ${f == 'place' ? 'list="places"' : ''}>`}</li>`;
}

function body(tab) {
  if (cur[0] == 'project') return projectBody(PLAN[cur[1]], tab);
  const p = partNow(), b = BUY[cur[1]];
  if (cur[0] == 'find') return findBody();
  if (tab == 'Holes') return holesBody(p, ST.sel[1]);
  if (cur[0] == 'buy') {
    return `<ul>${stepper('want', 'Number', b.want, 1)}${field('order', 'Order', 'Shop or parcel')}${field('price', 'Price', 'With its currency')}${field('note', 'Note', 'Write a note', 1)}${b.link ? `<li><a class="r" href="${esc(b.link)}" target="_blank" rel="noopener"><span class="n">Shop page</span><span class="v">${esc(new URL(b.link).hostname.replace(/^www\./, ''))}</span></a></li>` : ''}${bench() ? `<li><button class="r go" data-go="part-${p.id}"><span class="n">Part</span><span class="v">${esc(countSay(p))}</span></button></li>` : row('whole', 0, 'Part', esc(countSay(p)))}<li><button class="r act" data-does="remove"><span class="n">Remove from the list</span></button></li></ul>`;
  }
  if (tab == 'History') {
    if (HIST.id != p.id || !HIST.rows) return `<p class="none0">${HIST.failed ? 'Pinbin does not answer. Open this again in a moment.' : 'One moment.'}</p>`;
    return `<ul>${HIST.rows.map((c, i) => row('past', i, c.did.map(didSay).map(esc).join('. '), c.undone ? 'Undone' : when(c.at))).join('')}</ul>`;
  }
  if (tab != 'Details') return `<ul>${pinsOf(p).map((q, i) => row('pin', i, esc(q.name), esc(q.role || ''), tab == 'Legs' ? num(i + 1) : '')).join('')}</ul>`;
  return `<p class="p">${txt(p.what)}</p>${detailRows(p)}`;
}
function detailRows(p) {
  const buys = buysOf(p), go = (k, i, h, name, val1) => bench() ? `<li><button class="r go" data-go="${h}"><span class="n">${name}</span><span class="v">${val1}</span></button></li>` : row(k, i, name, val1);
  return `<ul>${stepper('owned', 'Owned', p.count && !p.owned ? '' : p.owned, 0, p.count)}
    ${buys.map((x, i) => go('listed', i, 'buy-' + x.id, esc(stateSay(x)), x.want)).join('')}
    ${usesOf(p.id).map(([pr, n], i) => go('use', i, 'project-' + pr.id, esc(pr.name), pr.done ? `has ${n} now` : `needs ${n}`)).join('')}${DESK.flatMap(d => d.has.filter(h => h[0] == p.id).map(h => `<li class="r"><span class="n">${esc(cap0(d.name.replace('the ', '')))}</span><span class="v">has ${h[1]} now</span></li>`)).join('')}
    ${field('place', 'Place', 'For example: blue box')}${field('note', 'Note', 'Write a note', 1)}
    ${(p.facts || []).map((f, i) => row('fact', i, esc(f.name), esc(units(f.value)))).join('')}${bench() ? '' : cares(p).map((c, i) => row('care', i, c[0], c[3] == 'Check first' ? lab('check') : c[3])).join('')}
    ${isResistor(p) ? `<li><button class="r act" data-go="find-resistor${ohmOf(p) ? '-' + ohmOf(p) : ''}"><span class="n">${ohmOf(p) ? 'See its stripes' : 'Find a resistor by its stripes'}</span></button></li>` : ''}${p.look && p.m3d ? row('m3d', 0, '3D model', p.m3d[0]) : ''}${buys.some(x => x.state == 'buy') ? '' : `<li><button class="r act" data-does="want"><span class="n">Add to shopping list</span></button></li>`}</ul>
    <datalist id="places">${places().map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
}

// ---- Painting
let lastRows = ''; // The rows of the open project, without what is chosen

// A press goes down and then up. If the page draws its controls again in between, the button under the finger is a new one and the press is lost. So a paint waits until the person lets go.
let HELD = false, OWED = '', letGo, REDRAW = false;
const released = () => { clearTimeout(letGo); HELD = false; if (OWED) setTimeout(() => OWED && paint(OWED)); };
addEventListener('pointerdown', () => { clearTimeout(letGo); HELD = true; }, true);
addEventListener('pointerup', () => { clearTimeout(letGo); letGo = setTimeout(released, 100); }, true); // On a touch screen, the click comes a little later
for (const e of ['click', 'pointercancel']) addEventListener(e, released, true);
addEventListener('blur', released); // The window itself, not a control in it

function paint(resized) {
  if (HELD) { if (OWED != 'model') OWED = resized || 'later'; return; }
  OWED = '';
  draw1(resized); settle();
}
function draw1(resized) {
  syncBuilds();
  const gone = /^project-(draft-\d+)$/.exec(hash())?.[1], kept = gone && !DRAFTS[gone] && DRAFT_OF[gone];
  if (kept && PROJECT[kept]) return swap('project-' + kept); // The draft that was open is a project now
  const r = route(), h = hash(), was = LIST;
  if (r) cur = r;
  if (cur && !itemOf(cur)) cur = null;
  if (isList(h) || !h) LIST = h || 'parts'; else if (r && (!painted || bench() && small() && !Q)) LIST = LIST_OF[r[0]];
  if (was != LIST && LSTOP === null) setQ('');
  const gone1 = !$('#ls').clientHeight, y = LSTOP === undefined ? LSTOP : LSTOP ?? (was != LIST || gone1 ? KEEP[LIST] : $('#ls').scrollTop); LSTOP = null;
  $('#app').classList.toggle('item', !!r); $('#app').classList.toggle('q', !!Q); // First, because a list that is hidden has no height and gets no rows
  list(); if (!cur && !stacked()) cur = firstPage();
  if (y !== undefined) $('#ls').scrollTop = y; else if (cur) showInList(key(cur));
  if (SHOW1 && !small()) showInList(key(cur)); // Somebody typed the address. After a press in the list, the row is on the screen already
  SHOW1 = false;
  rowsIn();
  $('#app').classList.toggle('empty', !cur);
  benchName(r, r && (r[0] == 'project' ? PLAN[r[1]].name : partNow().name));
  $('#app').classList.toggle('shut', SHUT);
  if (!cur || stacked() && !r) { painted ||= 'list'; returned = null; return; }

  const now = key(cur), fresh = painted != now, p = partNow(), it = itemOf(cur), a = document.activeElement;
  if (fresh) { Object.assign(ST, { word: null, term: null, sel: returned?.sel || null, pal: false }); }
  else if (returned) Object.assign(ST, { word: null, term: null, sel: returned.sel, pal: false });
  painted = now;
  const pr = cur[0] == 'project' && it, wn = pr ? tally(pr) : '';
  $('#main').classList.toggle('pr', !!pr);
  $('#app').classList.toggle('fr', cur[0] == 'find');
  const back = AT.from.split('/')[0], tabs = tabsOf(p), tab = tabNow(), find = cur[0] == 'find', say = back ? nameOf(back) : '';
  if (!bench()) $('#hd').innerHTML = `<a class="sq ${back ? 'on' : ''}" id="back" data-back href="#${back || LIST}" aria-label="Back to ${say || 'the list'}">${I.l}${back ? `<span>${esc(say)}</span>` : ''}</a><div><h1>${units(esc(pr ? pr.name : p.name))}</h1><p>${pr ? (pr.draft ? '<b>Draft.</b> ' : '') + esc(pr.goal) : find ? 'Hold it with the wider gap on the right.' : cur[0] == 'buy' ? (it.state == 'buy' ? 'On your shopping list' : esc(stateSay(it))) : esc([p.model, p.type].filter(Boolean).join(', '))}</p></div>${pr?.variants ? `<span class="sgs pv" role="group" aria-label="Variant">${pr.variants.map(v => `<button class="b sg" data-v="${v.id}" aria-pressed="${ST.v[pr.id] == v.id}">${esc(v.name)}</button>`).join('')}</span>` : ''}${wn ? `<button class="wn" data-checks title="Show the checks">${wn}</button>` : ''}`;
  if (find) { if (ST.sel?.[0] != 'pin') ST.sel = ['pin', 0]; ST.sel[1] = Math.min(ST.sel[1], FIND.v.length - 1); } // One stripe is always chosen, and on the page of a breadboard one strip
  else if (tab == 'Holes' && ST.sel?.[0] != 'strip') ST.sel = ['strip', stripStart(boardOf(p))];
  showHoles(tab == 'Holes');
  if (bench()) {
    benchRows(p, pr, fresh, returned?.top); returned = null; lastRows = '';
    if (pr) showProject(pr, fresh || resized == 'model' && !VIEW.moved); else showPart(p, fresh || resized == 'model' && !VIEW.moved);
    if (tab == 'History') past(p.id);
    return;
  }
  explain(read());

  const old = $('#rows .sc'), top = fresh ? returned?.top || 0 : old?.dataset.t == tab ? old.scrollTop : 0, across = $('#code')?.scrollLeft || 0;
  returned = null;
  const focus = a?.closest?.('#rows,#read') && (a.dataset.f ? `[data-f="${a.dataset.f}"]` : a.dataset.k ? `.r[data-k="${a.dataset.k}"][data-i="${a.dataset.i}"]` : a.dataset.add ? `[data-add="${a.dataset.add}"][data-of="${a.dataset.of}"]` : a.dataset.size !== undefined ? '[data-size]' : a.dataset.hue ? `[data-hue="${a.dataset.hue}"]` : a.dataset.bands ? `[data-bands="${a.dataset.bands}"]` : a.dataset.around !== undefined ? '[data-around]' : a.dataset.tab ? `[data-tab="${a.dataset.tab}"]` : a.dataset.nav ? `[data-nav="${a.dataset.nav}"]` : a.dataset.done !== undefined || a.dataset.start !== undefined ? '[data-done]' : a.dataset.c || a.dataset.pal !== undefined ? '[data-pal]' : a.dataset.does || a.dataset.unword !== undefined ? '#read button' : '') || a?.dataset?.v && `[data-v="${a.dataset.v}"]`, range = a?.dataset?.f || a?.dataset?.size !== undefined ? [a.selectionStart, a.selectionEnd] : null;
  const all = `${tabs.length > 1 ? `<div class="tabs">${tabs.map(t => `<button data-tab="${t}" aria-pressed="${t == tab}">${t}</button>`).join('')}</div>` : `<h2 class="tabs one">${tabs[0]}</h2>`}<div class="sc" data-t="${tab}">${body(tab)}</div>`;
  const press = /aria-pressed="(true|false)"/g, same = all.replace(press, 'aria-pressed');
  if (pr && same == lastRows) { // Only another row is chosen, so the list stays
    const on = [...all.matchAll(press)];
    $$('#rows [aria-pressed]').forEach((e, i) => { if (e.getAttribute('aria-pressed') != on[i][1]) e.setAttribute('aria-pressed', on[i][1]); });
  } else { REDRAW = true; $('#rows').innerHTML = all; REDRAW = false; }
  lastRows = pr ? same : '';
  $$('#rows textarea').forEach(grow);
  const sc = $('#rows .sc'), on = $('[aria-pressed=true].r', sc);
  sc.scrollTop = top; if (across && $('#code')) $('#code').scrollLeft = across;
  if (on) { const b = on.getBoundingClientRect(), c = sc.getBoundingClientRect(), head = $('.g', sc) ? 46 : 0; if (b.top < c.top + head) sc.scrollTop -= c.top + head - b.top; else if (b.bottom > c.bottom) sc.scrollTop += b.bottom - c.bottom; }
  if (pr) showProject(pr, fresh || resized == 'model' && !VIEW.moved); else showPart(p, fresh || resized == 'model' && !VIEW.moved);
  if (focus && !fresh) { const e = $(focus); e?.focus({ preventScroll: true }); if (range && e?.setSelectionRange) e.setSelectionRange(...range); }
  if (tab == 'History') past(p.id);
}
function firstPage() {
  const h = LS.map(f => /href="#(part|buy|project)-([^"]+)"/.exec(f())).find(Boolean) || Object.keys(P).slice(0, 1).map(id => ['', 'part', id])[0];
  return h ? [h[1], h[2]] : null;
}
const inList = now => LS.findIndex(f => f.to == now);
function showInList(now) { // Only when the row is not on the screen
  const n = inList(now), e = $('#ls'), y = n * rowH(); if (n < 0 || y >= e.scrollTop && y + rowH() <= e.scrollTop + e.clientHeight) return;
  e.scrollTop = Math.max(0, y - e.clientHeight / 3); rowsIn();
}
const grow = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; };

async function past(id) { // History comes from the server when somebody looks at it
  if (HIST.id == id && HIST.version == VERSION) return;
  if (HIST.id != id) HIST.rows = null;
  Object.assign(HIST, { id, version: VERSION, failed: false });
  const rows = await historyOf(id);
  if (HIST.id != id) return;
  HIST.failed = !rows; if (rows) HIST.rows = rows;
  if (cur && key(cur) == 'part-' + id && tabNow() == 'History') paint();
}

// ---- What a person can change
function count(f, value) { // The number changes at once. Pinbin saves it a moment after the last press.
  const it = itemOf(cur), saved = f == 'owned' ? it.owned : it.want;
  if (PEND && (PEND.id != cur[1] || PEND.f != f)) saveCount();
  PEND ||= { f, id: cur[1], base: saved, now: saved };
  PEND.now = clamp(value(PEND.now), f == 'owned' ? 0 : 1, 9999);
  clearTimeout(PEND.timer); PEND.timer = setTimeout(saveCount, 1000);
}
function saveCount() {
  if (!PEND) return;
  const { f, id, base, now, timer } = PEND, p = f == 'owned' ? P[id] : P[BUY[id].part];
  clearTimeout(timer); PEND = null;
  if (now == base && !(f == 'owned' && p.count)) return paint();
  if (f == 'owned') change('Counted', () => [...now == base ? [] : [{ do: 'count', id, was: base, now }], ...P[id]?.count ? [{ do: 'edit', id, rev: P[id].rev, set: { count: '' } }] : []], `${p.name}: ${now} owned.`);
  else change('Changed the number to buy', () => [{ do: 'edit', id, rev: BUY[id].rev, set: { want: now } }], `${p.name}: ${now} to buy.`);
}

const SAID = { place: 'Moved', note: 'Changed the note', order: 'Changed the order', price: 'Changed the price' };
function saveField(e) {
  const [kind, id] = cur, f = e.dataset.f, k = draftKey(f), val = e.value.trim(), rec = () => (kind == 'part' ? P : BUY)[id], base = rec()[f] || '', rev = rec().rev;
  if (val == base) { delete DRAFT[k]; return; }
  DRAFT[k] = val;
  const save = (from, at) => change(SAID[f], () => {
    const r = rec(), now = r?.[f] || '';
    return !r || now == val ? null : [{ do: 'edit', id, rev: now == from ? r.rev : at, set: { [f]: val } }];
  }, f == 'place' ? (val ? `Place: ${val}.` : 'Place cleared.') : `${FIELD[f]} saved.`).then(status => {
    if (status == 200) { if (DRAFT[k] == val) delete DRAFT[k]; }
    else if (status == 409) { const r = rec(); if (r) toast(`${FIELD[f]} was changed on another device: “${(r[f] || 'empty').slice(0, 80)}”. Your text is not saved.`, () => save(r[f] || '', r.rev), 'Save mine'); }
    paint();
  });
  save(base, rev);
}

const DOES = {
  want() { const id = 'buy-' + newRef().slice(4, 16), part = cur[0] == 'project' ? recordOf(PLAN[cur[1]], ST.sel[1]) : cur[1]; change('Added to the shopping list', () => [{ do: 'create', kind: 'buy', id, data: { part, want: 1, state: 'buy' } }], `${P[part].name} is on your shopping list.`); },
  ordered() { const id = cur[1]; change('Ordered', () => [{ do: 'edit', id, rev: BUY[id].rev, set: { state: 'ordered' } }], 'Marked as ordered.'); },
  arrived() { saveCount(); arrive([cur[1]], 'Arrived'); },
  open() { const [k, i] = ST.sel; LEAVING = look0(); opened = true; location.hash = k == 'listed' ? '#buy-' + buysOf(partNow())[i].id : k == 'use' ? '#project-' + usesOf(partNow().id)[i][0].id : k == 'obj' ? '#part-' + recordOf(PLAN[cur[1]], i) : '#part-' + partNow().id; },
  remove() { const id = cur[1], p = partNow(); sure('Remove from the list', `${p.name} stays in Pinbin. Only the row on the shopping list goes away.`, 'Remove', () => change('Removed from the shopping list', () => [{ do: 'remove', id, rev: BUY[id].rev }], `${p.name} is off the list.`).then(s => s == 200 && leave(p.id))); },
  decide() { if (AT.step !== undefined) { HOME = true; goBack(); } else { ST.sel = null; paint(); } },
  accept() { const { id, rev } = planNow().draft, { name } = planNow(); change(`Kept the draft ${name}`, () => [{ do: 'keep', id, rev }], `${name} is one of your projects now.`); },
  bin() { const { id, rev } = planNow().draft, { name } = planNow(); sure('Delete this draft', 'Only this plan goes away. Your parts and projects stay as they are.', 'Delete', () => change(`Deleted the draft ${name}`, () => [{ do: 'remove', id, rev }], 'The draft is deleted.').then(s => { if (s == 200 && hash() == 'project-' + id) closed('projects'); })); },
  apart() { const pr = PLAN[cur[1]]; sure('I took it apart', `Pinbin clears the steps that you marked in ${pr.name}. Its parts are free for other projects.`, 'Clear the steps', () => takeApart(pr)); },
  undo() { const c = HIST.rows[ST.sel[1]]; ST.sel = null; undo(c.id); },
};
function arrive(ids, message) {
  const part = BUY[ids[0]].part, l = ids.map(id => BUY[id]);
  const done = l.length > 1 ? `${l.length} parts arrived. Pinbin counted them.` : `${P[part].name}: ${l[0].want} more.`;
  return change(message, () => ids.map(id => BUY[id]).filter(b => b && b.state != 'arrived').flatMap(b => [{ do: 'edit', id: b.id, rev: b.rev, set: { state: 'arrived' } }, { do: 'add', id: b.part, more: b.want }]), done).then(s => s == 200 && leave(part));
}
function leave(part) { // The open row of the shopping list is gone, so show the part
  if (route() || !/^buy-/.test(hash()) && cur && itemOf(cur)) return;
  closed('shopping', 'part-' + part);
}
function closed(l, page) { // The open page is gone: back to its list, or beside the list to another page
  if (small()) { if (AT.from) { AT = { ...AT, from: '', step: undefined }; keepAt(); } LIST = l; GOING = 0; return goBack(); }
  AT = { ...AT, from: '', root: '' }; swap(page || l);
}

const TAB_OF = { strip: 'Holes', step: 'Steps', wire: 'Wires', obj: 'Parts', chk: 'Checks', help: 'Checks' };
function pick(k, i) {
  if (bench() && rowOpen() && ST.sel[0] == k && ST.sel[1] == i) { ST.sel = null; return paint(); } // The same row again closes it
  if (onPage()) LEAVING ||= look0();
  SHUT = false; ST.word = ST.term = null; ST.pal = false; ST.sel = [k, k == 'obj' ? i : +i];
  if (k == 'pin' && cur[0] != 'find') ST.tab[key(cur)] = (bench() ? benchTabs : tabsOf)(partNow()).find(t => /^(Pins|Legs)$/.test(t));
  if (TAB_OF[k]) ST.tab[key(cur)] = TAB_OF[k];
  if (k == 'step') ST.at[cur[1]] = +i;
  paint();
}

// ---- Events
function inProject(pr, b, d) { // The presses that only a project has
  if (d.done !== undefined) {
    const S = flatSteps(pr), n = +d.done, yes = !isDone(pr.id, S[n]);
    setDone(pr, S[n], yes);
    if (yes && n < S.length - 1) pick('step', n + 1); else paint();
  } else if (d.start !== undefined) { // The step where the person was, or the first open one
    const S = flatSteps(pr), a = ST.at[pr.id];
    pick('step', S[a] && !isDone(pr.id, S[a]) ? a : Math.max(0, NOW[pr.id].next));
  } else if (d.copy !== undefined) copyProgram(pr);
  else if (d.checks !== undefined) pick('chk', 0);
  else if (d.pal !== undefined) { ST.pal = !ST.pal; paint(); }
  else if (d.c) { ST.pal = false; recolour(pr, wireNow(), d.c); paint(); }
  else if (d.v) { if (ST.v[pr.id] != d.v) want(pr.id, { variant: d.v }, `Variant: ${pr.variants.find(v => v.id == d.v).name}`); pick('var', 0); }
  else if (d.w) tapScene('wire', d.w);
  else if (d.k == 'obj' && b.closest('#flat')) tapScene('obj', d.i);
  else if (b.id == 'refocus') { refocus(); view.focus({ preventScroll: true }); }
  else return false;
  return true;
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a) {
    saveCount();
    if (a.dataset.back !== undefined && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); return goBack(); }
    const to = a.hash.slice(1);
    if (to == LIST && !(small() && route())) return e.preventDefault(); // This list is open already. Another entry would make one press on Back do nothing
    if (onPage() && to == key(cur)) { e.preventDefault(); SHUT = false; if (small()) { setQ(''); $('#find').blur(); } if (AT.step !== undefined) { HOME = true; goBack(); } else paint('size'); return; } // This page too
    opened = !!a.closest('#rows'); LEAVING = look0();
    return;
  }
  const b = e.target.closest('button,[data-k],[data-w]'); if (!b) return;
  if (b.closest('#rows')) HOLD = [nameIt(b), b.getBoundingClientRect().top]; // The control stays under the finger, also when something above it closes
  const d = b.dataset, pr = planNow();
  if (pr && inProject(pr, b, d)) return;
  if (d.set) setTo(d.set, d.to);
  else if (d.home !== undefined) { HOME = true; if (AT.step !== undefined) goBack(); else { ST.sel = ST.term = null; HOME = false; paint(); } }
  else if (d.does) DOES[d.does]();
  else if (d.go) { saveCount(); LEAVING = look0(); opened = true; location.hash = d.go; }
  else if (d.hue) { const [, i] = ST.sel; findHue(i, +d.hue); ST.sel = ['pin', Math.min(i + 1, FIND.v.length - 1)]; found(); } // The next stripe is ready for its colour
  else if (d.bands) { findCount(+d.bands); found(); }
  else if (d.around !== undefined) { FIND.v.reverse(); found(); }
  else if (d.add) { count(d.of, n => n + +d.add); paint(); }
  else if (d.all) { const l = onList().filter(x => x.state == 'ordered' && orderOf(x) == d.all).map(x => x.id); arrive(l, `Arrived: ${d.all}`); }
  else if (d.unword !== undefined) { ST.word = ST.term = null; paint(); }
  else if (d.word && bench()) tapWord(b);
  else if (d.word) { ST.word = d.word; paint(); }
  else if (d.k) pick(d.k, d.i);
  else if (d.nav) pick(ST.sel[0], ST.sel[1] + +d.nav);
  else if (d.tab) { ST.tab[key(cur)] = d.tab; ST.sel = null; paint(); }
  else if (d.mode) setMode(d.mode);
  else if (d.side) setSide(d.side);
  else if (d.z) zoomBy(+d.z);
  else if (b.id == 'turn') turnOver();
  else if (b.id == 'reset') resetView();
  else if (b.id == 'clr') { setQ(''); list(); $('#ls').scrollTop = KEEP[LIST] || 0; rowsIn(); $('#find').focus(); }
  else if (b.id == 'fold') { SHUT = !SHUT; paint('model'); }
});
$('#find').addEventListener('input', e => { Q = e.target.value; $('#clr').hidden = !Q; list(true); });
$('#ls').addEventListener('scroll', () => { if (!$('#ls').clientHeight) return; KEEP[Q ? 'found' : LIST] = $('#ls').scrollTop; rowsIn(); }, { passive: true });
const found = typed => { FIND.typed = typed ?? null; history.replaceState(AT, '', '#' + findHash()); HERE = hash(); paint(); }; // The address follows, so a new load of the page shows the same resistor
$('#rows').addEventListener('input', e => {
  if (e.target.dataset.size !== undefined) { const t = e.target.value, ohm = ohmsOf(t); if (ohm) findSize(ohm); return found(t); }
  const f = e.target.dataset.f; if (!f) return;
  if (/owned|want/.test(f)) { const n = e.target.value.replace(/\D/g, ''); if (n != e.target.value) e.target.value = n; if (n !== '') { count(f, () => +n); clearTimeout(PEND.timer); } return; }
  DRAFT[draftKey(f)] = e.target.value;
  if (e.target.tagName == 'TEXTAREA') grow(e.target);
});
// The size is finished when the person presses Enter or leaves the field. The page replaces the field at each letter, so “change” does not tell this.
const sizeDone = () => { if (FIND.typed !== null) found(); };
$('#rows').addEventListener('focusout', e => { if (e.target.dataset.size !== undefined && !REDRAW) setTimeout(sizeDone); }); // First the next control gets the focus
$('#rows').addEventListener('keydown', e => { if (e.target.dataset.size !== undefined && e.key == 'Enter') sizeDone(); });
$('#rows').addEventListener('change', e => { const f = e.target.dataset.f; if (/owned|want/.test(f)) { if (PEND) saveCount(); else paint(); } else if (f) saveField(e.target); });
addEventListener('keydown', e => {
  const t = e.target;
  if (t.id == 'find') {
    if (e.key == 'Enter' && Q) $('#ls a')?.click();
    if (e.key == 'Escape') $('#clr').click();
    if (e.key == 'ArrowDown') { e.preventDefault(); step(-1, 1); }
    return;
  }
  if (t.dataset?.size !== undefined) { if (e.key == 'Enter') t.blur(); return; }
  if (t.dataset?.f) {
    if (e.key == 'Enter' && t.tagName == 'INPUT') t.blur();
    if (/owned|want/.test(t.dataset.f) && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); count(t.dataset.f, n => n + (e.key == 'ArrowUp' ? 1 : -1)); paint(); }
    return;
  }
  if (e.key == '/') { e.preventDefault(); if (!bench() && small() && route()) goBack(); $('#find').focus(); }
  if (bench() && e.key == 'Escape' && onPage() && !$('#ask').open) { if (ST.term || ST.pal) { ST.term = null; ST.pal = false; paint(); } else if (AT.step === undefined && cur[0] != 'find' && !['strip'].includes(ST.sel?.[0]) && ST.sel) { ST.sel = null; paint(); } else goBack(); return; } // One thing at a time: a word, the open row, the step, and then the page that opened this one
  if (bench() && stepNow() && !view.contains(t) && /^Arrow(Left|Right)$/.test(e.key)) $(`#rows [data-nav="${e.key == 'ArrowLeft' ? -1 : 1}"]`)?.click();
  if (/^Arrow(Up|Down)$/.test(e.key) && t.matches?.('.r')) {
    e.preventDefault();
    const d = e.key == 'ArrowDown' ? 1 : -1, l = t.closest('#ls li');
    if (l) return step(+l.dataset.n, d);
    const all = $$('a.r,button.r', $('#rows')), n = all[all.indexOf(t) + d];
    n?.focus(); if (n?.dataset.k) n.click();
  }
});
const FILES = document.currentScript.src.replace(/[^/]*$/, ''), MINE = /\/web\/(v-\w+)\//.exec(FILES)?.[1];
addEventListener('hashchange', () => {
  if (served && served != MINE) { saveCount(); if (!history.state) { AT = { n: AT.n + 1, way: [...AT.way, PLACE].slice(-60), from: '', root: '' }; keepAt(); } line.then(() => location.reload()); return; } // Pinbin itself is new, and this page is old. The person goes somewhere else now, so a new page loses nothing
  if (!$('#toast button')) $('#toast').hidden = true;
  const from = painted; moved();
  if (small() && route()) $('#find').blur();
  paint();
  if (stacked()) { if (!route()) $(`#ls [href="#${CSS.escape(from)}"]`)?.focus({ preventScroll: true }); if (!bench() || !route()) $('#pg').scrollTo(0, 0); }
});

let size = '', later;
new ResizeObserver(() => { const s = $('#pg').clientWidth + ',' + $('#pg').clientHeight, first = !size; if (s == size) return; size = s; if (first) return; clearTimeout(later); later = setTimeout(() => { drawn = ''; paint('size'); }, 80); }).observe($('#pg'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => M3 && is3() && M3.draw());
document.fonts?.ready.then(() => { drawn = ''; paint('size'); });

// Another device can change something. Look again when the person comes back, and four times a minute, because the agent can work at the same time. A project can lie on the desk with two devices next to it, so look there every 5 seconds.
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveCount(); const f = document.activeElement; if (f?.dataset?.f && !/owned|want/.test(f.dataset.f)) saveField(f); } else news(); });
const news = () => { saveWaiting(); line = line.then(() => refresh()); };
let ticks = 0;
setInterval(() => { if (!document.hidden && (++ticks % 3 == 0 || planNow() && route())) news(); }, 5000);

addEventListener('popstate', () => { if (hash() == HERE && history.state?.way && history.state.n != AT.n) { moved(); paint(); } }); // Back inside one page: from a step to the project. For another address, hashchange comes too

arrange(); HERE = hash(); openFind(HERE);
if (history.state?.way) { // The same place after a new load of the page
  AT = history.state; if (AT.step !== undefined) returned = { sel: ['step', AT.step] };
  const m = !route() && /^(find|part|buy|project)-(.+)$/.exec(AT.page || ''); if (m && itemOf([m[1], m[2]])) cur = [m[1], m[2]];
}
paint(); keepAt(); saveWaiting();
{ // The page works at once. The 3D models come a moment later.
  const s = document.createElement('script');
  s.src = FILES + 'engine/three.min.js';
  s.onload = () => { try { boot3(); paint('model'); } catch (e) { M3 = null; console.warn(e); } };
  document.body.append(s);
}
