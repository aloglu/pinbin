// Projects. A plan is data from the server, and the engine turns it into steps, wires, checks and pictures.
// What the person did is a build: a record with the done steps, the colours of the wires, the variant and a state.
// The steps, wires and checks of a project stay the same until a record, a colour, the variant or the side changes. The picture asks for them many times in a second.
const TOLD = new WeakMap();
function told(pr, k, f) {
  const sig = JSON.stringify([VERSION, ST.v[pr.id], ST.wire[pr.id], ST.side]);
  let m = TOLD.get(pr);
  if (m?.sig != sig) TOLD.set(pr, m = { sig });
  return m[k] ||= Object.freeze(f());
}
const tellOnce = pr => { for (const k of ['steps', 'wires', 'checks', 'help']) { const f = pr[k].bind(pr); pr[k] = () => told(pr, k, f); } return pr; };

const MADE = {}, stateOfDone = pr => Object.defineProperties(tellOnce(pr), { done: { get: () => NOW[pr.id]?.count > 0 }, state: { get: () => stateOf(pr)[1] } }); // done: it has its parts now
function remake() { // After each change of the records. Only a project that is new or different is made again.
  takeFits();
  for (const id in MADE) if (!PROJECT[id] && !DRAFTS[id]) { delete MADE[id]; delete PLAN[id]; }
  for (const d of Object.values(PROJECT)) {
    const sig = JSON.stringify([d.rev, ...Object.values(d.with).map(o => [o.part, P[o.part]?.rev])]);
    if (!d.plan || MADE[d.id] == sig) continue;
    delete PLAN[d.id];
    try { PLAN[d.id] = stateOfDone(make(d, d.plan, d.code)); PLAN[d.id].key3 = () => `project ${d.id} ${sig}`; } catch (e) { console.warn(e); } // It needs a part that has no record
    MADE[d.id] = sig;
  }
}
// A draft is a whole project that is not saved yet. It can bring new or changed parts, and only its own page may see them.
const DRAFT_OF = {}; // The project of each draft that this page has seen
function remakeDrafts() {
  for (const d of Object.values(DRAFTS)) {
    const was = {}, sig = `${d.rev} ${VERSION}`;
    DRAFT_OF[d.id] = d.project;
    if (MADE[d.id] != sig) {
      for (const r of d.parts || []) { if (P[r.id] && !P[r.id].ghost) was[r.id] = P[r.id]; delete P[r.id]; P[r.id] = partOf(r); }
      takeFits();
      delete PLAN[d.id];
      try { PLAN[d.id] = Object.assign(stateOfDone(make({ ...d.show, id: d.id }, d.show.plan, d.show.code)), { draft: d, key3: () => `project ${d.id} ${d.rev}` }); } catch (e) { console.warn(e); }
      MADE[d.id] = sig;
      for (const r of d.parts || []) { delete P[r.id]; if (was[r.id]) P[r.id] = was[r.id]; }
      takeFits();
    }
    for (const r of d.parts || []) if (!P[r.id]) Object.defineProperty(P, r.id, { value: { ...partOf(r), ghost: 1 }, configurable: true, enumerable: false, writable: true }); // Its name and picture. No list shows it.
  }
}
const drafts = () => Object.values(PLAN).filter(pr => pr.draft);
// What Keep does besides the project itself
function alsoSay(d) {
  const say = d.actions.filter(a => a.id != d.project).map(a => {
    const x = (d.parts || []).find(p => p.id == a.id), n = id => ((d.parts || []).find(p => p.id == id) || P[id])?.name || id;
    if (a.kind == 'buy') return `puts ${a.data.want} × ${n(a.data.part)} on your shopping list`;
    if (a.do == 'create') return `adds ${x?.name || a.id} to your parts`;
    return x ? `changes ${x.name} (${Object.keys(a.set).map(k => FIELD[k]).join(', ')})` : 'changes your shopping list';
  });
  if (PROJECT[d.project]) say.unshift(`replaces what is in ${PROJECT[d.project].name} now`);
  return say.length ? ` Keep also ${and(say)}.` : '';
}
for (const id in SOLDERED) { // Some parts of these plans have another name in the records
  const pr = PLAN[id], other = SOLDERED[id].need.records || {}, name = k => other[k]?.[0] || k;
  pr.needs = needsOf(pr).map(([k, n]) => other[k] || [k, n]);
  pr.part = { ...Object.fromEntries(Object.entries(pr.part).map(([k, v]) => [k, name(v)])), ...Object.fromEntries(Object.keys(other).map(k => [k, name(k)])) };
  for (const k in other) Object.defineProperty(pr.obj, name(k), { get: () => pr.obj[k], enumerable: true });
}
const recordOf = (pr, i) => pr.part?.[i] || i; // The part record of a thing in the picture
const projects = () => Object.values(PLAN).filter(pr => !pr.draft && needsOf(pr).every(([k]) => P[k]));
const flatSteps = pr => told(pr, 'flat', () => pr.steps().flatMap(([g, l]) => l.map(s => ({ ...s, g }))));
const usesOf = part => projects().map(pr => [pr, needsOf(pr).find(n => n[0] == part)?.[1]]).filter(x => x[1]);

// ---- The build as it is now: what the server has, and what this device has not saved yet
const WANT = (() => { try { return JSON.parse(localStorage.getItem('pinbin-want')) || {}; } catch { return {}; } })();
const NOW = {};
let synced = '', silent = false; // silent: Pinbin did not answer, and the page said so already

const buildsOf = id => Object.values(BUILD).filter(b => b.project == id), buildOf = id => buildsOf(id).filter(b => b.state != 'apart').at(-1);
const isDone = (id, s) => NOW[id].done.has(slug(s.t));

function syncBuilds() {
  const sig = VERSION + JSON.stringify(WANT);
  if (sig == synced) return;
  synced = sig;
  for (const pr of [...drafts(), ...projects()]) {
    const { id } = pr, b = buildOf(id), w = WANT[id] || {}, was = b?.variant || pr.variants?.[0].id, variant = w.variant || was;
    ST.v[id] = variant;
    ST.wire[id] = Object.fromEntries(Object.entries({ ...b?.wires, ...w.wires }).filter(x => x[1]));
    const all = flatSteps(pr).map(s => slug(s.t)), done = new Set(b?.done);
    if (b?.state == 'built' && variant == was) all.forEach(s => done.add(s)); // A finished build stays finished when the words of a step change
    for (const [s, yes] of Object.entries(w.done || {})) if (yes) done.add(s); else done.delete(s);
    NOW[id] = { variant, done, count: all.filter(s => done.has(s)).length, of: all.length, next: all.findIndex(s => !done.has(s)) };
  }
}

// What a list says about a project. The state follows from the records, so nobody has to set it.
function stateOf(pr) {
  if (pr.draft) return ['draft', 'Draft'];
  const n = NOW[pr.id];
  if (n.count == n.of) return ['built', 'Built'];
  if (n.count) return ['building', `Step ${n.next + 1} of ${n.of}`];
  if (needsOf(pr).some(([k]) => !P[k].own && !P[k].count)) return ['plan', 'Waits for parts'];
  return ['plan', buildsOf(pr.id).some(b => b.state == 'apart') ? 'Taken apart' : 'Not started'];
}
for (const id in SOLDERED) stateOfDone(PLAN[id]);
remake(); remakeDrafts();
AFTER.push(remake, remakeDrafts);

// ---- Saving. A mark shows at once. It stays on this device until the server has it.
const keepWant = () => { try { localStorage.setItem('pinbin-want', JSON.stringify(WANT)); } catch { /* A private window: the marks still go to the server */ } };

function want(id, patch, say) { // patch: { done: { step: true or false }, wires: { wire: colour or null }, variant }
  const w = WANT[id] ||= {};
  for (const k of ['done', 'wires']) if (patch[k]) w[k] = { ...w[k], ...patch[k] };
  if (patch.variant) w.variant = patch.variant;
  w.say = say;
  keepWant();
  return saveBuild(id);
}

function forget(id, sent) { // The server has these. Newer presses stay.
  const w = WANT[id];
  if (!w) return;
  for (const k of ['done', 'wires']) { for (const i in sent[k]) if (w[k]?.[i] === sent[k][i]) delete w[k][i]; if (w[k] && !Object.keys(w[k]).length) delete w[k]; }
  if (w.variant == sent.variant) delete w.variant;
  if (!w.done && !w.wires && !w.variant) delete WANT[id];
  keepWant();
}

function buildActions(id, again) {
  syncBuilds();
  const b = buildOf(id), n = NOW[id], same = (x, y) => JSON.stringify(x) == JSON.stringify(y), sorted = o => Object.fromEntries(Object.entries(o || {}).sort());
  const data = { state: n.count == n.of ? 'built' : 'building', done: [...n.done].sort(), wires: sorted(ST.wire[id]), ...n.variant && { variant: n.variant } };
  if (!b) return [{ do: 'create', kind: 'build', id: `build-${id}-${buildsOf(id).length + 1}${again ? '-' + newRef().slice(4, 10) : ''}`, data: { project: id, ...data } }];
  const set = Object.fromEntries(Object.entries(data).filter(([k, v]) => !same(v, k == 'done' ? b.done || [] : k == 'wires' ? sorted(b.wires) : b[k])));
  return Object.keys(set).length ? [{ do: 'edit', id: b.id, rev: b.rev, set }] : [];
}

function saveBuild(id) {
  const job = async () => {
    for (let again = 0; again < 4 && WANT[id]; again++) { // If another device was faster, start again from the newest records. Both marks count.
      const sent = JSON.parse(JSON.stringify(WANT[id])), actions = buildActions(id, again);
      if (!actions.length) return forget(id, sent);
      const [status, got] = await post(JSON.stringify({ ref: newRef(), message: sent.say, actions }));
      if (status == 200) { silent = false; forget(id, sent); take(got.workshop); return paint(); }
      if (status == 409) { await refresh(true); continue; }
      if (!status) { if (!silent) toast('Pinbin does not answer. Your marks stay on this device, and Pinbin saves them later. If it takes long, load the page again.'); silent = true; return; }
      delete WANT[id]; keepWant(); toast(`Not saved. ${got.detail || 'Pinbin did not accept this.'}`); return paint();
    }
  };
  return line = line.then(job, job);
}
const saveWaiting = () => Object.keys(WANT).forEach(id => PLAN[id] ? saveBuild(id) : delete WANT[id]);

const setDone = (pr, s, yes) => want(pr.id, { done: { [slug(s.t)]: yes } }, (yes ? 'Done: ' : 'Not done: ') + s.t);
function takeApart(pr) {
  change(`Took ${pr.name} apart`, () => { const b = buildOf(pr.id); return b ? [{ do: 'edit', id: b.id, rev: b.rev, set: { state: 'apart' } }] : null; }, `${pr.name} is taken apart. Its parts are free.`);
}
const leftOver = pr => { // Wires of another variant that are already on the real board
  const now = ST.v[pr.id], all = {};
  for (const v of pr.variants) { ST.v[pr.id] = v.id; all[v.id] = pr.wires().map(w => w.t); }
  ST.v[pr.id] = now;
  return [...new Set(Object.values(all).flat())].filter(t => !all[now].includes(t) && NOW[pr.id].done.has(slug(t)));
};

// ---- Words
const haveSay = (p, n) => p.count ? `${n}, ${p.count.toLowerCase()}` : p.own ? `${n} of ${p.own}` : p.ord ? `${p.ord} ordered` : 'None'; // 2 of 5: the project needs 2, and there are 5
const kindSay = w => w.bare ? 'Cut-off resistor leg' : `${w.k ? KINDS[w.k] : 'Thin wire'}, ${colourOf(w.c)}`;
// Where a wire ends: the short name, and a sentence that says where to find it
function endSay(w, k, pr) {
  const s = w[k == 'a' ? 'A' : 'B'], bare = x => x.replace(/^(hole|the) /, '').replace(/^[a-z]{3}/, cap0), m = /^(.*?) \((.*)\)$/.exec(s) || pr.made && /^(.*?), (.*)$/.exec(s);
  if (m) return [bare(m[1]), `${bare(m[1])} is ${m[2]}.`];
  const c = /^the (.* leg of the capacitor) (.*)$/.exec(s);
  return c ? [bare(c[1]), `This capacitor is ${c[2]}.`] : [bare(s), ''];
}
const refLine = keys => keys ? `<p><small>${keys.split(' ').map(k => SRC[k]).filter(Boolean).map(s => s[1] ? `<a class="t" href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>` : esc(s[0])).join(', ')}</small></p>` : '';
const resultRows = s => (s.res || []).map(([n, k, t]) => `<p class="rs"><b>${esc(units(n))}</b><span>${{ ok: '<i class="s good">Good</i>', stop: '<i class="s stop">Stop</i>' }[k] || ''}${txt(t)}</span></p>`).join(''); // Every result of a test and what it means

// ---- A wire: which one to take, where it goes, and why. Where it goes is the biggest. The colours open only when the person asks for them.
// Black on a dark page and white on a light page are a little greyer, so the block needs no border.
const block = c => `--on:${inkOn(c)};--w:${c == BLACK ? `light-dark(${c},#454c53)` : c == WHITE ? `light-dark(#d2d6d4,${c})` : c}`;
function wireSay(pr, w, why, open) {
  const E = [endSay(w, 'a', pr), endSay(w, 'b', pr)], find = E.map(e => e[1]).filter(Boolean).join(' '), warn = misled(w);
  const take = w.bare || pr.draft ? `<i style="background:${w.c}"></i><span>${kindSay(w)}</span>` : `<button data-pal="${esc(w.id)}" title="Change colour" aria-label="${kindSay(w)}. Change colour" aria-expanded="${open}"><i style="${block(w.c)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></i><span>${kindSay(w)}</span></button>`;
  const colours = `<p class="cs" role="group" aria-label="Colour of your wire">${Object.entries(COLOURS).map(([n, c]) => `<button data-c="${n}" aria-pressed="${c == w.c}"><i style="${block(c)}"></i>${n}</button>`).join('')}</p>`;
  const reason = `${find ? `<p class="find0">${esc(units(find))}</p>` : ''}<p class="why">${warn ? `${lab('check')}${cap0(colourOf(w.c))} usually means ${warn}. ` : ''}${txt(why)}</p>`;
  return { take, text: `<p class="ends"><b>${esc(units(E[0][0]))}</b><svg viewBox="0 0 24 24" role="img" aria-label="to"><path d="M3 12h17M14 6l6 6-6 6"/></svg><b>${esc(units(E[1][0]))}</b></p>${open && !w.bare ? colours : reason}` };
}
function recolour(pr, w, name) {
  want(pr.id, { wires: { [w.id]: COLOURS[name] == w.plan ? null : name } }, `Wire colour: ${w.t}`);
  M3?.recolour(pr.id, w.id, w.c, COLOURS[name]);
}

// ---- What the page says about the chosen thing in a project, and what stands in its tabs
const PROJECT_TABS = pr => ['Steps', 'Wires', 'Parts', 'Checks', ...pr.program ? ['Program'] : []];
function readProject(pr, k, i) {
  const n = NOW[pr.id];
  if (k == 'step') {
    const S = flatSteps(pr), s = S[i], d = isDone(pr.id, s), w = s.wire && wireNow(), title = `${i + 1}. ${esc(units(s.t)).replace('+ to −', '+\u00a0to\u00a0−')}`;
    const more = s.copy ? '<button class="b k" data-copy>Copy program</button>' : s.url ? `<a class="b" href="${esc(s.url[0])}" target="_blank" rel="noopener">${esc(s.url[1])}</a>` : /^look-size-/.test(s.go?.[0]) ? `<button class="b" data-go="${s.go[0].replace('look-size', 'find-resistor')}">See its stripes</button>` : '';
    return { title, ...w ? wireSay(pr, w, s.why, ST.pal) : { text: `<p>${txt(s.b)}</p>${resultRows(s)}${refLine(s.src)}` }, does: more, mark: pr.draft ? button('decide', 'Decide') : `<button class="b ${s.copy || d ? '' : 'k'}" data-done="${i}">${d ? 'Not done' : 'Done'}</button>`, n: S.length, i };
  }
  if (k == 'wire') { const W = pr.wires(), w = W[i]; return { title: esc(units(w.t)), ...wireSay(pr, w, w.why, ST.pal), n: W.length, i }; }
  if (k == 'chk') { const C = pr.checks(), c = C[i]; return { title: `${lab(c[0])} ${esc(units(c[1]))}`, text: `<p>${txt(c[2])}</p>${refLine(c[4])}`, n: C.length, i }; }
  if (k == 'help') { const H = pr.help(), h = H[i]; return { title: esc(units(h[0])), text: `<p>${txt(h[1])}</p>`, n: H.length, i }; }
  if (k == 'var') {
    const v = pr.variants.find(x => x.id == ST.v[pr.id]), x = leftOver(pr);
    return { title: esc(v.title), text: `<p>${txt(v.say)}</p>${x.length ? `<p>You already soldered these wires of the other variant. Remove them first: ${esc(x.join(', '))}.</p>` : ''}` };
  }
  if (k == 'obj') {
    const p = P[recordOf(pr, i)], need = needsOf(pr).find(x => x[0] == p.id)?.[1], short = need && !p.count && p.own < need, listed = short && waiting(p.id, 'buy').length;
    const have = p.count ? `Your records say: ${p.count[0].toLowerCase() + p.count.slice(1)}.` : `You have ${p.own || 'none'}.`, coming = p.ord ? ` ${p.ord} ${p.ord == 1 ? 'is' : 'are'} on the way.` : '';
    return { title: esc(units(p.name)), text: `<p>${txt(p.what)}</p>${need ? `<p>This project needs ${need}. ${esc(have)}${coming}${holders(p.id, pr).map(([who1, m]) => ` ${cap0(who1)} has ${m}.`).join('')}</p>` : ''}`, does: p.ghost ? '' : `${short && !p.ord && !listed ? button('want', 'Add to shopping list') : ''}<button class="b k" data-does="open">Open part</button>` };
  }
  if (pr.draft && k == 'bin') return { title: 'Delete this draft', text: '<p>Only this plan goes away. Your parts and projects stay as they are.</p>', does: button('decide', 'Cancel') + button('bin', 'Delete', 1) };
  const late = takenSay(pr);
  if (pr.draft) return { text: `${pr.saved ? `<p>${txt(pr.saved)}</p>` : ''}<p>This is only a draft. Nothing is saved yet.${esc(alsoSay(pr.draft))}</p>${late ? `<p>${lab('check')} ${esc(late)}</p>` : ''}`, does: `<button class="b" data-k="bin" data-i="0">Delete</button><button class="b" data-start>Show the steps</button>${button('accept', 'Keep', 1)}` };
  return { text: late ? `<p>${lab('check')} ${esc(late)}</p>` : `<p>${txt(pr.saved)}</p>`, does: `${n.count ? button('apart', 'I took it apart') : ''}<button class="b k" data-start>${n.next < 0 ? 'Show the steps' : n.count ? `Go on with step ${n.next + 1}` : 'Start'}</button>` };
}

const tally = pr => {
  const l = pr.checks().map(c => c[0]), stop = l.filter(k => k == 'stop').length, check1 = l.filter(k => k == 'check').length;
  return (stop ? `<span class="s stop">${stop} Stop</span>` : '') + (check1 ? `<span class="s check">${check1} to check</span>` : '');
};
function projectBody(pr, tab) {
  const head = (t, n = '') => `<li class="g">${esc(t)}<span>${n}</span></li>`;
  if (tab == 'Steps') {
    const W = Object.fromEntries(pr.wires().map(w => [w.id, w]));
    let n = 0;
    return `<ul>${pr.steps().map(([g, l]) => {
      const k = l.filter(s => isDone(pr.id, s)).length;
      return head(g, pr.draft ? '' : k == l.length ? `<b class="st ok">${I.ok}Done</b>` : `${k} of ${l.length}`) + l.map(s => { const kind = KINDS[W[s.wire]?.k]; return row('step', n++, esc(units(s.t)), s.c ? `${kind ? `<span>${kind}</span>` : ''}<i style="background:${s.c}"></i>` : '', num(isDone(pr.id, s) ? I.ok : n)); }).join('');
    }).join('')}</ul>`;
  }
  if (tab == 'Wires') return `<ul>${pr.wires().map((w, i) => row('wire', i, esc(units(w.t)), esc(`${endName(pr, w.a)} to ${endName(pr, w.b)}`), num(`<i style="background:${w.c}"></i>`))).join('')}</ul>`;
  if (tab == 'Checks') return `<ul>${pr.checks().map((c, i) => row('chk', i, esc(units(c[1])), lab(c[0]))).join('')}${head('If something is wrong')}${pr.help().map((h, i) => row('help', i, esc(units(h[0])))).join('')}</ul>`;
  if (tab == 'Program') return `<div class="cp"><button class="b k" data-copy>Copy program</button></div><pre class="code" id="code" tabindex="0">${esc(pr.program).replace(/\/\/.*/g, '<i>$&</i>')}</pre>`;
  const busy = new Set(taken(pr).map(x => x.id));
  return `<ul>${needsOf(pr).map(([k, n]) => row('obj', k, esc(units(P[k].name)), busy.has(k) ? '<b class="s check">In use</b>' : esc(haveSay(P[k], n)), pic(P[k]))).join('')}</ul>`;
}

// ---- The list
const PROJECT_GROUPS = [['draft', 'Drafts'], ['building', 'In progress'], ['built', 'Built'], ['plan', 'Plans']];
const stateRow = pr => { const [k, t] = stateOf(pr); return `<span class="st ${k == 'built' ? 'ok' : 'wait'}">${k == 'built' ? I.ok : k == 'building' ? '<i></i>' : ''}${t}</span>`; };
const projectRow = pr => () => link('project-' + pr.id, `<b>${esc(pr.name)}</b>`, stateRow(pr));
const projectRows = () => PROJECT_GROUPS.flatMap(([k, t]) => { const l = [...drafts(), ...projects()].filter(pr => stateOf(pr)[0] == k).sort(byName); return l.length ? [headRow(t), ...l.map(projectRow)] : []; });
const findProjects = q => search(q, [...drafts(), ...projects()].map(pr => ({ id: pr.id, name: cut(pr.name), more: ['project'], type: [], place: [], say: cut(pr.goal) }))).map(id => projectRow(PLAN[id]));

// ---- The program
function copied() {
  toast('Copied. Now paste it into the Arduino app.');
  $$('[data-copy]').forEach(e => { e.textContent = 'Copied'; e.classList.add('did'); setTimeout(() => { e.textContent = 'Copy program'; e.classList.remove('did'); }, 2500); });
}
async function copyProgram(pr) {
  try { await navigator.clipboard.writeText(pr.program); return copied(); } catch { /* The browser does not allow it. Select the text instead. */ }
  ST.tab[key(cur)] = 'Program'; paint();
  const r = document.createRange(); r.selectNodeContents($('#code'));
  getSelection().removeAllRanges(); getSelection().addRange(r);
  toast('The program is selected. Copy it now.');
}
