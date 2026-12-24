// The page: the list on the left, the picture, and the details in a window on the picture. On a phone, a page takes the place of the list.
const ST = { sel: null, term: null, tab: {}, pal: false, side: 0, v: {}, wire: {}, at: {} }; // The chosen row, the word that is explained, and the open tab of each page. For projects: open colours, turned over, the variant, the wire colours, and the last step
let Q = '', LIST = 'parts', cur = null, painted = ''; // The search, the open list, the open page [kind, id], and the page that is on the screen
const small = () => $('#pg').clientWidth < 900;
const DRAFT = {}; // Text that is typed but not saved yet
let PEND = null; // A count that is still changing: { f, id, base, now }
const SENT = {}; // Counts that are on their way to the server. Until it answers, the record still has the old number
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
const itemOf = r => { const [k, id] = r || []; return k == 'find' ? id == 'resistor' && FINDER : k == 'part' ? P[id]?.ghost ? null : P[id] : k == 'project' ? [...drafts(), ...projects()].find(pr => pr.id == id) : BUY[id] && BUY[id].state != 'arrived' ? BUY[id] : null; };
const partNow = () => cur && (cur[0] == 'find' ? FINDER : cur[0] == 'part' ? P[cur[1]] : P[BUY[cur[1]]?.part]); // On the page of a project: nothing

// Inside the page, a page has a key, such as part-uno or project-draft-3, because an id never changes. Outside, it has an address with its name: /parts/arduino-uno-copy.
const LISTS = { parts: 'Parts', projects: 'Projects', 'to-buy': 'To Buy' }, PLACES = { parts: () => P, projects: () => PROJECT, drafts: () => DRAFTS, 'to-buy': () => BUY };
const pageOf = h => { const m = /^(find)-(resistor)(?:-|$)/.exec(h) || /^(part|buy|project)-(.+)$/.exec(h || ''); return m && [m[1], m[2]]; };
const route = () => { const r = pageOf(HERE); return r && itemOf(r) ? r : null; };
const key = r => r.join('-');
const nameOf = h => { const [k, id] = pageOf(h) || []; return k == 'find' ? FINDER.name : k == 'part' ? P[id]?.name : k == 'project' ? PLAN[id]?.name : k ? 'To Buy' : 'the list'; };
function urlOf(h) {
  const [k, id] = pageOf(h) || [];
  if (!k) return '/' + (h || 'parts');
  if (k == 'find') return '/find-a-resistor' + h.replace(/^find-resistor-?/, '/').replace(/\/$/, '');
  const place = k == 'part' ? 'parts' : k == 'buy' ? 'to-buy' : DRAFTS[id] ? 'drafts' : 'projects';
  return `/${place}/${PLACES[place]()[id]?.path || id}`;
}
function keyOf(path) { // The other way around. Nothing: there is no such page
  const [, place, name] = /^\/([^/]*)\/?(.*)$/.exec(path) || [], all = PLACES[place]?.();
  if (!place) return 'parts';
  if (place == 'find-a-resistor') return 'find-resistor' + (name && '-' + name);
  if (!name) return isList(place) ? place : '';
  const id = Object.values(all || {}).find(r => r.path == name)?.id || name, h = `${{ parts: 'part', 'to-buy': 'buy' }[place] || 'project'}-${id}`;
  return all && itemOf(pageOf(h)) ? h : '';
}

// ---- Going somewhere, and back
// HERE: the key of what the address shows. A place is what the browser’s Back leads to: a list, a page, or a page with “/step” when one step is open. Each entry of the browser’s history remembers
// n: its number. way: the places before it. from, root: the page that opened it, and the first page of that row. page: what the details showed beside a list. step: the open step.
let AT = { n: 0, way: [], from: '', root: '' }, PLACE = '', HERE = 'parts', opened = false, returned = null, LEAVING = null, GOING = 0, HOME = false, SHOW1 = false;
const LIST_OF = { part: 'parts', find: 'parts', buy: 'to-buy', project: 'projects' }, LEFT = {}; // What each entry looked like when the person left it
const onPage = () => !!cur && (!!route() || !small()), isList = x => !!LISTS[x] || x == 'settings';
const whereNow = () => onPage() ? key(cur) + (ST.sel?.[0] == 'step' ? '/step' : '') : LIST;
const lsTop = () => $('#ls').clientHeight ? $('#ls').scrollTop : KEEP[Q ? 'found' : LIST] || 0;
const look0 = () => ({ sel: ST.sel, top: scroller()?.scrollTop, list: LIST, q: Q, ls: lsTop() });
const entry = () => ({ ...AT, at: HERE }), keepAt = () => history.replaceState(entry(), '');
const setQ = q => { Q = q; $('#find').value = q; seek(!!q); };
function goTo(h) { // Another page of Pinbin
  if (!h || h == HERE) return;
  history.pushState(null, '', urlOf(h)); HERE = h; went();
}

function moved() { // The address changed, or Back went to another entry of the same page
  const old = history.state?.way && history.state, r = route(), solo = small();
  LEFT[AT.n] = LEAVING || look0(); LEAVING = null; GOING = 0;
  if (old) {
    const v = LEFT[old.n] || {}, sel = HOME || v.sel?.[0] == 'step' ? null : v.sel || null;
    const steps = AT.step !== undefined && old.step === undefined && old.page == AT.page; // Out of a step: the list shows the step where the person was
    AT = old;
    returned = { sel: AT.step === undefined ? sel : ['step', AT.step], top: steps ? undefined : v.top };
    if (!r && itemOf(pageOf(AT.page))) cur = pageOf(AT.page);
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
  if (r && !old && !opened && !Q && inList(key(r)) < 0) { LIST = LIST_OF[r[0]]; delete KEEP[LIST]; LSTOP = undefined; } // Not from the list
  SHOW1 = !!r && !old && !opened; opened = HOME = false; openFind(HERE);
}
function settle() { // After each painting. A step is a place of its own, so Back leaves the step and not the project.
  const step = onPage() && ST.sel?.[0] == 'step' ? ST.sel[1] : undefined, page = cur ? key(cur) : '';
  if (LEAVING && page == AT.page && (step === undefined) != (AT.step === undefined)) {
    LEFT[AT.n] = LEAVING;
    AT = { ...AT, n: AT.n + 1, way: [...AT.way, PLACE].slice(-60), page, step }; delete LEFT[AT.n];
    history.pushState(entry(), '');
  } else if (page != AT.page || step !== AT.step) { AT = { ...AT, page, step }; keepAt(); }
  LEAVING = null; PLACE = whereNow();
}
function swap(h) { HERE = h; history.replaceState(entry(), '', urlOf(h)); returned = { sel: null, top: 0 }; openFind(h); paint(); } // Another page in the same place, for a page that is gone
const backTo = () => AT.step !== undefined ? key(cur) : AT.from || (small() ? LIST : ''); // Where the arrow and Escape lead
function goBack() {
  const t = backTo(), list = isList(t), i = AT.way.findLastIndex(x => list ? isList(x) : x == t);
  if (!t || Date.now() - GOING < 600) return; // The browser needs a moment. A second press must not go farther
  if (i >= 0) { GOING = Date.now(); return history.go(i - AT.way.length); }
  if (AT.step !== undefined) { ST.sel = ST.term = null; paint(); } else swap(t.split('/')[0]);
}
const backLink = (inside = '') => { const t = backTo(), h = t.split('/')[0]; return `<a class="sq" data-back href="${urlOf(h)}" aria-label="Back to ${isList(h) ? 'the list' : esc(AT.step !== undefined ? 'all steps' : nameOf(h))}">${I.l}${inside}</a>`; };

// ---- One row, used for everything
const eq = (k, i) => ST.sel && ST.sel[0] == k && ST.sel[1] == i;
const row = (k, i, name, val = '', lead = '') => {
  const on = !!eq(k, i), opens = !['step', 'strip'].includes(k) && cur[0] != 'find'; // A row opens and shows its explanation
  return `<li><button class="r" data-k="${k}" data-i="${i}" ${opens ? `aria-expanded="${on}"` : `aria-pressed="${on}"`}>${lead}<span class="n">${name}</span>${val ? `<span class="v">${val}</span>` : ''}</button>${opens && on && rowOpen() ? rowSay() : ''}</li>`;
};
const link = (h, name, val = '', lead = '') => `<a class="r" href="${urlOf(h)}" data-page="${h}">${lead}<span class="n">${name}</span>${val ? `<span class="v">${val}</span>` : ''}</a>`;
const num = n => `<span class="l num">${n}</span>`;
const CROP = { npn: [0, 0, 5.4, 6], link: [0, 0, 22, 12], lcd: [0, 0, 82, 36], ledr: [0, 0, 6.2, 6.4], ledy: [0, 0, 6.2, 6.4], ldr: [0, 0, 6, 6] };
for (const k in SHAPES) if (SHAPES[k].m3?.[0] == 'res') CROP[k] = [5, -.3, 10, 3.4];
const pic = p => {
  if (p.look) return `<span class="l">${(CROP[p.look] ||= ART[p.look][3]) ? `<svg class="art" viewBox="${CROP[p.look].join(' ')}" aria-hidden="true">${draw(p.look)}</svg>` : svgOf(p.look, .6)}</span>`;
  return `<span class="l">${p.photo ? `<img class="th" src="/photos/${p.photo}" alt="" loading="lazy">` : ''}</span>`;
};

// ---- The list on the left. It draws only the rows in view.
const KEEP = {}, ROWH = 64; // How high a row is. The styles have the same number.
let UP = 0, LS = [], /* UP: a heading at the top needs less space above it, so all rows move up */ drawn = '', LSTOP = null; // LSTOP: where the list must stand after the next painting
const headRow = (t, more = '') => Object.assign(() => `<h3><span>${t}</span>${more}</h3>`, { head: 1 });
const rowTo = (h, ...a) => Object.assign(() => link(h, ...a.map(x => typeof x == 'function' ? x() : x)), { to: h }); // to: the page that it opens
// Two parts can have the same name, such as two copies of one board with another chip. Then the model stands below it.
const twins = p => p.model && Object.values(P).some(x => x != p && x.name.toLowerCase() == p.name.toLowerCase());
const called = p => units(esc(p.name)) + (twins(p) ? `<small class="md">${esc(p.model)}</small>` : '');
const partRow = p => rowTo('part-' + p.id, () => called(p), () => esc(countSay(p)), () => pic(p));
const buyRow = b => rowTo('buy-' + b.id, () => called(P[b.part]), () => b.want, () => pic(P[b.part]));

function rowsFor() {
  if (Q.trim()) {
    const l = search(Q), size = findFor(Q), tool = size && (() => link(size > 0 ? 'find-resistor-' + size : 'find-resistor', FINDER.name, size > 0 ? val(size, 'Ω') : '', `<span class="l">${svgOf('bands', .2)}</span>`)), rows = [...findProjects(Q), ...l.map(id => partRow(P[id]))];
    if (tool) rows.splice(size > 0 && P[l[0]] && ohmOf(P[l[0]]) == size ? 1 : 0, 0, tool); // The part itself comes first
    return rows;
  }
  if (LIST == 'settings') return [];
  if (LIST == 'projects') return projectRows();
  const byPart = (a, b) => byName(P[a.part], P[b.part]);
  if (LIST == 'to-buy') {
    const l = onList(), buy = l.filter(b => b.state == 'buy').sort(byPart), orders = [...new Set(l.filter(b => b.state == 'ordered').map(orderOf))].sort();
    return [...buy.length ? [headRow('Not ordered yet'), ...buy.map(buyRow)] : [], ...orders.flatMap(o => {
      const of = l.filter(b => b.state == 'ordered' && orderOf(b) == o).sort(byPart);
      return [headRow(esc(o), of.length > 1 ? `<button data-all="${esc(o)}">All arrived</button>` : ''), ...of.map(buyRow)];
    })];
  }
  return WORKSHOP.types.flatMap(t => { const l = Object.values(P).filter(p => p.type == t).sort(byName); return l.length ? [headRow(t), ...l.map(partRow)] : []; });
}

function list(reset) {
  LS = rowsFor(); drawn = ''; UP = LS[0]?.head ? 16 : 0;
  const n = LS.length, el = $('#ls ul');
  $$('#bar [data-page]').forEach(a => a.setAttribute('aria-current', LIST == a.dataset.page));
  $('#hits').textContent = Q.trim() && `${n} ${n == 1 ? 'result' : 'results'}`;
  searching();
  el.style.height = n ? n * ROWH - UP + 'px' : 'auto';
  if (reset) $('#ls').scrollTop = 0;
  if (n) return rowsIn();
  drawn = 'none';
  el.innerHTML = LIST == 'settings' && !Q.trim() ? settingsBody() : `<li class="none0">${Q.trim() ? `Nothing matches “${esc(Q)}”.` : LIST == 'to-buy' ? 'Nothing to buy. To add something, open a part and press “Put on the To Buy list”.' : LIST == 'projects' ? 'There are no projects yet.' : 'There are no parts yet. Your agent can add them.'}</li>`;
}

function rowsIn(keep) { // keep: a row that must exist, for the keyboard
  if (drawn == 'none') return;
  const el = $('#ls'), a = Math.max(0, Math.floor(el.scrollTop / ROWH) - 5), b = Math.min(LS.length, Math.ceil((el.scrollTop + el.clientHeight) / ROWH) + 5);
  const at = document.activeElement?.closest?.('#ls li'), f = keep ?? (at ? +at.dataset.n : -1), now = onPage() ? inList(key(cur)) < 0 && AT.root || key(cur) : '', sig = [a, b, now, f].join();
  if (sig == drawn) return;
  drawn = sig;
  const ns = Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
  if (LS[f] && !ns.includes(f)) ns.push(f);
  $('#ls ul').innerHTML = ns.map(i => `<li data-n="${i}" style="top:${i * ROWH - UP}px" aria-setsize="${LS.length}" aria-posinset="${i + 1}">${LS[i]()}</li>`).join('');
  $(`#ls [data-page="${CSS.escape(now)}"]`)?.setAttribute('aria-current', 'true');
  if (LS[f]) $(`#ls li[data-n="${f}"] a`)?.focus({ preventScroll: true });
}

function step(n, d) { // The arrow keys go to the next row that is not a heading
  for (n += d; LS[n]; n += d) {
    if (LS[n].head) continue;
    const el = $('#ls'), y = n * ROWH - UP;
    if (y < el.scrollTop) el.scrollTop = y; else if (y + ROWH > el.scrollTop + el.clientHeight) el.scrollTop = y + ROWH - el.clientHeight;
    return rowsIn(n);
  }
}

// ---- What the page says about the chosen thing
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
  if (cur[0] == 'project') return readProject(PLAN[cur[1]], k, i);
  if (cur[0] == 'find') return readFind(i);
  if (k == 'strip') return readStrip(p, i);
  if (k == 'pin') { const l = pinsOf(p), q = l[i], use = p.look ? pinUse(p.look, q.key || q.name) : ''; return { title: `${esc(q.name)}${q.role ? ': ' + esc(q.role[0].toLowerCase() + q.role.slice(1)) : ''}`, text: q.say || use ? `<p>${txt([q.say, use].filter(Boolean).join(' '))}</p>` : '<p>Pinbin has no explanation for this pin yet.</p>' }; }
  if (k == 'fact') { const f = p.facts[i]; return { title: `${esc(f.name)}: ${esc(units(f.value))}`, text: `${f.say ? `<p>${txt(f.say)}</p>` : ''}${srcSay(p, f.src)}` }; }
  if (k == 'm3d') return { title: `3D model: ${p.m3d[0].toLowerCase()}`, text: `<p>${p.m3d[1]}</p>` };
  if (k == 'past') {
    const c = HIST.rows?.[i];
    if (c) {
      const n = c.count - 1, undone = c.undone ? ' It is undone now.' : '';
      return { title: c.did.map(didSay).map(esc).join('. '), text: `<p>${who(c)}, ${when(c.at)}. ${esc(c.message)}.${undone}</p>${n > 0 && !c.undone ? `<p>This change was also for ${n} other ${n == 1 ? 'record' : 'records'}. Undo takes back all of it.</p>` : ''}`, does: c.undone || c.did.some(d => d.do == 'create') ? '' : button('undo', 'Undo') };
    }
  }
  if (b) {
    return b.state == 'buy'
      ? { title: `To buy: ${b.want}`, text: `<p>${txt(p.what)}</p><p><small>Press Ordered after you buy it. Press Arrived when you have it, and Pinbin adds ${b.want} to your count.</small></p>`, does: button('ordered', 'Ordered') + button('arrived', 'Arrived', 1) }
      : { title: `Ordered: ${b.want}`, text: `<p>${b.want == 1 ? 'When it is here, press Arrived. Pinbin then adds it to your count.' : `When they are here, count them and press Arrived. Pinbin then adds ${b.want} to your count.`}</p>`, does: button('arrived', 'Arrived', 1) };
  }
}

// ---- The details
const tabsOf = p => cur[0] == 'project' ? PROJECT_TABS(PLAN[cur[1]]) : cur[0] != 'part' ? [''] : [...pinsOf(p).length ? [/^led/.test(p.look) ? 'Legs' : 'Pins'] : [], 'Similar', ...boardOf(p) ? ['Holes'] : [], 'History'];
const pinNow = () => ST.sel?.[0] == 'pin' ? ST.sel[1] : -1;
const tabNow = () => { const l = tabsOf(partNow()), t = ST.tab[key(cur)]; return l.includes(t) ? t : l[0]; };
const draftKey = f => key(cur) + '.' + f;

function stepper(f, label, now, least, hint = '') {
  const v = PEND && PEND.id == cur[1] && PEND.f == f ? PEND.now : SENT[f + cur[1]]?.now ?? now;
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
    return `<ul>${stepper('want', 'Number', b.want, 1)}${field('order', 'Order', 'Shop or parcel')}${field('price', 'Price', 'With its currency')}${field('note', 'Note', 'Write a note', 1)}${b.link ? `<li><a class="r" href="${esc(b.link)}" target="_blank" rel="noopener"><span class="n">Shop page</span><span class="v">${esc(new URL(b.link).hostname.replace(/^www\./, ''))}</span></a></li>` : ''}${goRow('part-' + p.id, 'Part', esc(countSay(p)))}<li><button class="r act" data-does="remove"><span class="n">Remove from the list</span></button></li></ul>`;
  }
  if (tab == 'History') {
    if (HIST.id != p.id || !HIST.rows) return `<p class="none0">${HIST.failed ? 'Pinbin does not answer. Open this again in a moment.' : 'One moment.'}</p>`;
    return `<ul>${HIST.rows.map((c, i) => row('past', i, c.did.map(didSay).map(esc).join('. '), c.undone ? 'Undone' : when(c.at))).join('')}</ul>`;
  }
  return `<ul>${pinsOf(p).map((q, i) => row('pin', i, esc(q.name), esc(q.role || ''), tab == 'Legs' ? num(i + 1) : '')).join('')}</ul>`;
}
const goRow = (h, name, val1) => `<li><a class="r go" href="${urlOf(h)}" data-page="${h}"><span class="n">${name}</span><span class="v">${val1}</span></a></li>`;
function detailRows(p) {
  const buys = buysOf(p);
  return `<ul>${stepper('owned', 'Owned', p.count && !p.owned ? '' : p.owned, 0, p.count)}
    ${buys.map(x => goRow('buy-' + x.id, esc(stateSay(x)), x.want)).join('')}
    ${usesOf(p.id).map(([pr, n]) => goRow('project-' + pr.id, esc(pr.name), pr.done ? `has ${n} now` : `needs ${n}`)).join('')}${DESK.flatMap(d => d.has.filter(h => h[0] == p.id).map(h => `<li class="r"><span class="n">${esc(cap0(d.name.replace('the ', '')))}</span><span class="v">has ${h[1]} now</span></li>`)).join('')}
    ${field('place', 'Place', 'For example: blue box')}${field('note', 'Note', 'Write a note', 1)}
    ${(p.facts || []).map((f, i) => row('fact', i, esc(f.name), esc(units(f.value)))).join('')}
    ${isResistor(p) ? `<li><button class="r act" data-go="find-resistor${ohmOf(p) ? '-' + ohmOf(p) : ''}"><span class="n">${ohmOf(p) ? 'See its stripes' : 'Find a resistor by its stripes'}</span></button></li>` : ''}${p.look && p.m3d ? row('m3d', 0, '3D model', p.m3d[0]) : ''}${buys.some(x => x.state == 'buy') ? '' : `<li><button class="r act" data-does="want"><span class="n">Put on the To Buy list</span></button></li>`}</ul>
    <datalist id="places">${places().map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
}

// ---- Painting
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
  const gone = /^project-(draft-\d+)$/.exec(HERE)?.[1], kept = gone && !DRAFTS[gone] && DRAFT_OF[gone];
  if (kept && PROJECT[kept]) return swap('project-' + kept); // The draft that was open is a project now
  const r = route(), h = HERE, was = LIST;
  if (r) cur = r;
  if (cur && !itemOf(cur)) cur = null;
  if (isList(h)) LIST = h; else if (r && (!painted || small() && !Q)) LIST = LIST_OF[r[0]];
  if (was != LIST && LSTOP === null) setQ('');
  const gone1 = !$('#ls').clientHeight, y = LSTOP === undefined ? LSTOP : LSTOP ?? (was != LIST || gone1 ? KEEP[LIST] : $('#ls').scrollTop); LSTOP = null;
  if (location.pathname != urlOf(r || isList(h) ? h : LIST)) history.replaceState(entry(), '', urlOf(r || isList(h) ? h : LIST)); // The record got another name, or this is “/”
  $('#app').classList.toggle('item', !!r); searching(); // First, because a list that is hidden has no height and gets no rows
  list(); if (!cur && !stacked()) cur = firstPage();
  if (y !== undefined) $('#ls').scrollTop = y; else if (cur) showInList(key(cur));
  if (SHOW1 && !small()) showInList(key(cur)); // Somebody typed the address. After a press in the list, the row is on the screen already
  SHOW1 = false;
  rowsIn();
  $('#app').classList.toggle('empty', !cur);
  const name = cur && (cur[0] == 'project' ? esc(PLAN[cur[1]].name) : called(partNow())); titleBar(r && name);
  document.title = r ? `${r[0] == 'project' ? PLAN[r[1]].name : partNow().name} · Pinbin` : 'Pinbin';
  $('#app').classList.toggle('shut', SHUT);
  if (!cur || stacked() && !r) { painted ||= 'list'; returned = null; return; }

  const now = key(cur), fresh = painted != now, p = partNow(), it = itemOf(cur);
  if (fresh) { Object.assign(ST, { term: null, sel: returned?.sel || null, pal: false }); }
  else if (returned) Object.assign(ST, { term: null, sel: returned.sel, pal: false });
  painted = now;
  const pr = cur[0] == 'project' && it, tab = tabNow();
  $('#app').classList.toggle('fr', cur[0] == 'find');
  if (cur[0] == 'find') { if (ST.sel?.[0] != 'pin') ST.sel = ['pin', 0]; ST.sel[1] = Math.min(ST.sel[1], FIND.v.length - 1); } // One stripe is always chosen, and on the page of a breadboard one strip
  else if (tab == 'Holes' && ST.sel?.[0] != 'strip') ST.sel = ['strip', stripStart(boardOf(p))];
  showHoles(tab == 'Holes');
  drawDetails(p, pr, name, fresh, returned?.top); returned = null;
  if (pr) showProject(pr, fresh || resized == 'model' && !VIEW.moved); else showPart(p, fresh || resized == 'model' && !VIEW.moved);
  if (tab == 'History') past(p.id);
}
function firstPage() {
  return pageOf(LS.map(f => f.to).find(Boolean) || Object.keys(P).slice(0, 1).map(id => 'part-' + id)[0]);
}
const inList = now => LS.findIndex(f => f.to == now);
function showInList(now) { // Only when the row is not on the screen
  const n = inList(now), e = $('#ls'), y = n * ROWH - UP; if (n < 0 || y >= e.scrollTop && y + ROWH <= e.scrollTop + e.clientHeight) return;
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
  const it = itemOf(cur), saved = SENT[f + cur[1]]?.now ?? (f == 'owned' ? it.owned : it.want);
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
  const sent = SENT[f + id] = { now }, job = f == 'owned' ? change('Counted', () => [...now == base ? [] : [{ do: 'count', id, was: base, now }], ...P[id]?.count ? [{ do: 'edit', id, rev: P[id].rev, set: { count: '' } }] : []], `${p.name}: ${now} owned.`)
    : change('Changed the number to buy', () => [{ do: 'edit', id, rev: BUY[id].rev, set: { want: now } }], `${p.name}: ${now} to buy.`);
  job.then(status => {
    if (SENT[f + id] == sent) delete SENT[f + id];
    if (status != 200 && PEND?.id == id && PEND.f == f) PEND.base = (f == 'owned' ? P : BUY)[id]?.[f] ?? PEND.base; // It was not saved, so the next change starts from what the server has
    paint();
  });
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
  want() { const id = 'buy-' + newRef().slice(4, 16), part = cur[0] == 'project' ? recordOf(PLAN[cur[1]], ST.sel[1]) : cur[1]; change('Added to To Buy', () => [{ do: 'create', kind: 'buy', id, data: { part, want: 1, state: 'buy' } }], `${P[part].name} is on your To Buy list.`); },
  ordered() { const id = cur[1]; change('Ordered', () => [{ do: 'edit', id, rev: BUY[id].rev, set: { state: 'ordered' } }], 'Marked as ordered.'); },
  arrived() { saveCount(); arrive([cur[1]], 'Arrived'); },
  open() { goInside('part-' + recordOf(PLAN[cur[1]], ST.sel[1])); },
  remove() { const id = cur[1], p = partNow(); sure('Remove from the list', `${p.name} stays in Pinbin. Only the row in To Buy goes away.`, 'Remove', () => change('Removed from To Buy', () => [{ do: 'remove', id, rev: BUY[id].rev }], `${p.name} is off the list.`).then(s => s == 200 && leave(p.id))); },
  decide() { if (AT.step !== undefined) { HOME = true; goBack(); } else { ST.sel = null; paint(); } },
  accept() { const { id, rev } = planNow().draft, { name } = planNow(); change(`Kept the draft ${name}`, () => [{ do: 'keep', id, rev }], `${name} is one of your projects now.`); },
  bin() { const { id, rev } = planNow().draft, { name } = planNow(); sure('Delete this draft', 'Only this plan goes away. Your parts and projects stay as they are.', 'Delete', () => change(`Deleted the draft ${name}`, () => [{ do: 'remove', id, rev }], 'The draft is deleted.').then(s => { if (s == 200 && HERE == 'project-' + id) closed('projects'); })); },
  apart() { const pr = PLAN[cur[1]]; sure('I took it apart', `Pinbin clears the steps that you marked in ${pr.name}. Its parts are free for other projects.`, 'Clear the steps', () => takeApart(pr)); },
  undo() { const c = HIST.rows[ST.sel[1]]; ST.sel = null; undo(c.id); },
};
function arrive(ids, message) {
  const part = BUY[ids[0]].part, l = ids.map(id => BUY[id]);
  const done = l.length > 1 ? `${l.length} parts arrived. Pinbin counted them.` : `${P[part].name}: ${l[0].want} more.`;
  return change(message, () => ids.map(id => BUY[id]).filter(b => b && b.state != 'arrived').flatMap(b => [{ do: 'edit', id: b.id, rev: b.rev, set: { state: 'arrived' } }, { do: 'add', id: b.part, more: b.want }]), done).then(s => s == 200 && leave(part));
}
function leave(part) { // The open row of To Buy is gone, so show the part
  if (route() || !/^buy-/.test(HERE) && cur && itemOf(cur)) return;
  closed('to-buy', 'part-' + part);
}
function closed(l, page) { // The open page is gone: back to its list, or beside the list to another page
  if (small()) { if (AT.from) { AT = { ...AT, from: '', step: undefined }; keepAt(); } LIST = l; GOING = 0; return goBack(); }
  AT = { ...AT, from: '', root: '' }; swap(page || l);
}

const TAB_OF = { strip: 'Holes', step: 'Steps', wire: 'Wires', obj: 'Parts', chk: 'Checks', help: 'Checks' };
function pick(k, i) {
  if (rowOpen() && ST.sel[0] == k && ST.sel[1] == i) { ST.sel = null; return paint(); } // The same row again closes it
  if (onPage()) LEAVING ||= look0();
  SHUT = false; ST.term = null; ST.pal = false; ST.sel = [k, k == 'obj' ? i : +i];
  if (k == 'pin' && cur[0] != 'find') ST.tab[key(cur)] = tabsOf(partNow()).find(t => /^(Pins|Legs)$/.test(t));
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
  else return false;
  return true;
}
function goInside(h) { saveCount(); LEAVING = look0(); opened = true; goTo(h); } // From one page to another
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-page],a[data-back]');
  if (a) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // The browser opens another tab or window
    e.preventDefault(); saveCount();
    if (a.dataset.back !== undefined) return goBack();
    const to = a.dataset.page;
    if (to == LIST && !(small() && route())) return Q ? closeSearch() : null; // This list is open already. Another entry would make one press on Back do nothing
    if (onPage() && to == key(cur)) { SHUT = false; if (small()) { setQ(''); $('#find').blur(); } if (AT.step !== undefined) { HOME = true; goBack(); } else { if (HERE != to) { HERE = to; keepAt(); } paint('size'); } return; } // This page too. Beside a list, only the address changes
    if (a.closest('#rows')) return goInside(to);
    LEAVING = look0();
    return goTo(to);
  }
  const b = e.target.closest('button,[data-k],[data-w]'); if (!b) return;
  if (b.closest('#rows')) HOLD = [nameIt(b), b.getBoundingClientRect().top]; // The control stays under the finger, also when something above it closes
  const d = b.dataset, pr = planNow();
  if (pr && inProject(pr, b, d)) return;
  if (d.set) setTo(d.set, d.to);
  else if (d.home !== undefined) { HOME = true; if (AT.step !== undefined) goBack(); else { ST.sel = ST.term = null; HOME = false; paint(); } }
  else if (d.does) DOES[d.does]();
  else if (d.go) goInside(d.go);
  else if (d.hue) { const [, i] = ST.sel; findHue(i, +d.hue); ST.sel = ['pin', Math.min(i + 1, FIND.v.length - 1)]; found(); } // The next stripe is ready for its colour
  else if (d.bands) { findCount(+d.bands); found(); }
  else if (d.around !== undefined) { FIND.v.reverse(); found(); }
  else if (d.add) { count(d.of, n => n + +d.add); paint(); }
  else if (d.all) { const l = onList().filter(x => x.state == 'ordered' && orderOf(x) == d.all).map(x => x.id); arrive(l, `Arrived: ${d.all}`); }
  else if (d.unword !== undefined) { ST.term = null; paint(); }
  else if (d.word) tapWord(b);
  else if (d.k) pick(d.k, d.i);
  else if (d.nav) pick(ST.sel[0], ST.sel[1] + +d.nav);
  else if (d.tab) { ST.tab[key(cur)] = d.tab; ST.sel = null; paint(); }
  else if (d.mode) setMode(d.mode);
  else if (d.side) setSide(d.side);
  else if (d.z) zoomBy(+d.z);
  else if (b.id == 'turn') turnOver();
  else if (b.id == 'reset') resetView();
  else if (b.id == 'seek') openSearch();
  else if (b.id == 'clr') closeSearch();
  else if (b.id == 'fold') { SHUT = !SHUT; paint('model'); }
});
// ---- The search. It opens over the names of the lists, or over the name of a page, and nothing else changes its place
let SEEK = false, PGTOP = 0; // PGTOP: how far the person had scrolled on a phone before the results took the place of the page
function seek(on) { SEEK = on; $('#bar .find').hidden = !on; $('#seek').ariaExpanded = on; }
function searching() { // The results take the place of an open page on a phone. Afterwards, the page is as it was
  const c = $('#app').classList, was = c.contains('q');
  if (was == !!Q) return;
  if (Q) PGTOP = $('#pg').scrollTop;
  c.toggle('q', !!Q);
  if (!Q && c.contains('item')) $('#pg').scrollTop = PGTOP;
}
function openSearch() { seek(true); $('#find').focus(); $('#find').select(); }
function closeSearch() { setQ(''); list(); $('#ls').scrollTop = KEEP[LIST] || 0; rowsIn(); $('#seek').focus({ preventScroll: true }); }
$('#find').addEventListener('input', e => { Q = e.target.value; list(true); });
$('#find').addEventListener('focusout', () => setTimeout(() => { if (SEEK && !Q && !document.activeElement?.closest?.('.find')) seek(false); }, 200)); // Nobody wrote anything. The wait is for a press on the ×
$('#ls').addEventListener('scroll', () => { if (!$('#ls').clientHeight) return; KEEP[Q ? 'found' : LIST] = $('#ls').scrollTop; rowsIn(); }, { passive: true });
const found = typed => { FIND.typed = typed ?? null; HERE = findHash(); history.replaceState(entry(), '', urlOf(HERE)); paint(); }; // The address follows, so a new load of the page shows the same resistor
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
    if (e.key == 'Escape') closeSearch();
    if (e.key == 'ArrowDown') { e.preventDefault(); step(-1, 1); }
    return;
  }
  if (t.dataset?.size !== undefined) { if (e.key == 'Enter') t.blur(); return; }
  if (t.dataset?.f) {
    if (e.key == 'Enter' && t.tagName == 'INPUT') t.blur();
    if (/owned|want/.test(t.dataset.f) && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); count(t.dataset.f, n => n + (e.key == 'ArrowUp' ? 1 : -1)); paint(); }
    return;
  }
  if (e.key == '/') { e.preventDefault(); openSearch(); }
  if (e.key == 'Escape' && onPage() && !$('#ask').open) { if (ST.term || ST.pal) { ST.term = null; ST.pal = false; paint(); } else if (AT.step === undefined && cur[0] != 'find' && !['strip'].includes(ST.sel?.[0]) && ST.sel) { ST.sel = null; paint(); } else goBack(); return; } // One thing at a time: a word, the open row, the step, and then the page that opened this one
  if (stepNow() && !view.contains(t) && /^Arrow(Left|Right)$/.test(e.key)) $(`#rows [data-nav="${e.key == 'ArrowLeft' ? -1 : 1}"]`)?.click();
  if (/^Arrow(Up|Down)$/.test(e.key) && t.matches?.('.r')) {
    e.preventDefault();
    const d = e.key == 'ArrowDown' ? 1 : -1, l = t.closest('#ls li');
    if (l) return step(+l.dataset.n, d);
    const all = $$('a.r,button.r', $('#rows')), n = all[all.indexOf(t) + d];
    n?.focus(); if (n?.dataset.k) n.click();
  }
});
const FILES = document.currentScript.src.replace(/[^/]*$/, ''), MINE = /\/web\/(v-\w+)\//.exec(FILES)?.[1];
function went() { // The address changed
  if (served && served != MINE) { saveCount(); if (!history.state) { AT = { n: AT.n + 1, way: [...AT.way, PLACE].slice(-60), from: '', root: '' }; keepAt(); } line.then(() => location.reload()); return; } // Pinbin itself is new, and this page is old. The person goes somewhere else now, so a new page loses nothing
  if (!$('#toast button')) $('#toast').hidden = true;
  const from = painted; moved();
  if (small() && route()) $('#find').blur();
  paint();
  if (stacked() && !route()) $(`#ls [data-page="${CSS.escape(from)}"]`)?.focus({ preventScroll: true }); // A person with a keyboard goes on from there
}
addEventListener('popstate', () => { const was = HERE; HERE = history.state?.at || keyOf(location.pathname) || 'parts'; if (HERE != was || history.state?.n != AT.n) went(); });
// A ring shows where the keyboard is. Nobody needs it after a press with a finger or a mouse
addEventListener('keydown', e => { if (/^(Tab|Arrow|Enter$|Escape$)/.test(e.key)) document.documentElement.dataset.keys = ''; }, true);
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);

let size = '', later;
new ResizeObserver(() => { const s = $('#pg').clientWidth + ',' + $('#pg').clientHeight, first = !size; if (s == size) return; size = s; if (first) return; clearTimeout(later); later = setTimeout(() => { drawn = ''; paint('size'); }, 80); }).observe($('#pg'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => M3 && is3() && M3.draw());
document.fonts?.ready.then(() => { drawn = ''; paint('size'); });

// Another device can change something. Look again when the person comes back, and four times a minute, because the agent can work at the same time. A project can lie on the desk with two devices next to it, so look there every 5 seconds.
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveCount(); const f = document.activeElement; if (f?.dataset?.f && !/owned|want/.test(f.dataset.f)) saveField(f); } else news(); });
const news = () => { saveWaiting(); line = line.then(() => refresh()); };
let ticks = 0;
setInterval(() => { if (!document.hidden && (++ticks % 3 == 0 || planNow() && route())) news(); }, 5000);

{ // Which page is this? Links from before 24 December 2026 look like /#part-uno
  const old = /^#(parts|projects|shopping|settings|(?:part|project|buy|find)-.+)$/.exec(location.hash)?.[1], h = old ? old.replace('shopping', 'to-buy') : keyOf(location.pathname);
  HERE = isList(h) || itemOf(pageOf(h)) ? h : 'parts';
  const draft = /^project-(draft-\d+)$/.exec(old)?.[1];
  if (draft && HERE == 'parts') location.replace('/drafts/' + draft); // The server knows what became of it
  if (old || HERE != h) history.replaceState(old ? null : history.state, '', urlOf(HERE));
  if (HERE != h) toast('There is no such page in Pinbin. It has another address, or somebody removed it.');
  openFind(HERE);
}
if (history.state?.way) { // The same place after a new load of the page
  AT = history.state; if (AT.step !== undefined) returned = { sel: ['step', AT.step] };
  if (!route() && itemOf(pageOf(AT.page))) cur = pageOf(AT.page);
}
paint(); keepAt(); saveWaiting();
$('#app').classList.add('ready'); // Everything has its place now, so the person sees the page at once and not in pieces
{ // The page works at once. The 3D models come a moment later.
  const s = document.createElement('script');
  s.src = FILES + 'engine/three.min.js';
  s.onload = () => { try { boot3(); MODELS = 'here'; } catch (e) { M3 = null; MODELS = 'none'; console.warn(e); } paint('model'); };
  s.onerror = () => { MODELS = 'none'; paint('model'); };
  document.body.append(s);
}
