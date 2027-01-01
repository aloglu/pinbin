// The words of a project: its steps, wires, parts, checks and program, and its rows in the lists.
import { ST } from './state.js';
import { BLACK, COLORS, KINDS, P, PLAN, WHITE, and, cap0, colorOf, cut, holders, inkOn, misled, needsOf, slug, taken, takenSay, wireKey } from './engine/core.js';
import { SRC } from './engine/sources.js';
import { FIELD, PROJECT, byName, search, waiting } from './records.js';
import { I, esc, lab, txt, units } from './text.js';
import { $, $$, toast } from './dom.js';
import { M3 } from './engine/models/index.js';
import { NOW, drafts, flatSteps, isArchived, isDone, projects, recordOf, stateOf, want } from './projects.js';
import { key, onPage } from './router.js';
import { button, called, headRow, num, pic, row, rowTo } from './rows.js';
import { endName, wireNow } from './project-view.js';
import { paint } from './page.js';

// What Keep does besides the project itself
export function alsoSay(d) {
  const say = d.actions.filter(a => a.id != d.project).map(a => {
    const x = (d.parts || []).find(p => p.id == a.id), n = id => ((d.parts || []).find(p => p.id == id) || P[id])?.name || id;
    if (a.kind == 'buy') return `puts ${a.data.want} × ${n(a.data.part)} on your To Buy list`;
    if (a.do == 'create') return `adds ${x?.name || a.id} to your parts`;
    return x ? `changes ${x.name} (${Object.keys(a.set).map(k => FIELD[k]).join(', ')})` : 'changes your To Buy list';
  });
  if (PROJECT[d.project]) say.unshift(`replaces what is in ${PROJECT[d.project].name} now`);
  return say.length ? ` Keep also ${and(say)}.` : '';
}
export const leftOver = pr => { // Wires of another variant that are already on the real board
  const now = ST.v[pr.id], current = new Set(pr.wires().map(wireKey)), old = new Set();
  try {
    for (const v of pr.variants) if (v.id != now) {
      ST.v[pr.id] = v.id;
      for (const w of pr.wires()) if (!current.has(wireKey(w)) && NOW[pr.id].done.has(slug(w.t))) old.add(w.t);
    }
  } finally { ST.v[pr.id] = now; }
  return [...old];
};

// ---- Words
export const haveSay = (p, n) => ST.guest ? n : p.count ? `${n}, not counted` : p.own ? `${n} of ${p.own}` : p.ord ? `${p.ord} ordered` : 'None'; // 2 of 5: the project needs 2, and there are 5
const kindSay = w => w.bare ? 'Cut-off resistor leg' : `${w.plugEnd ? cap0(w.plugEnd) + ' to bare wire' : w.k && KINDS[w.k] || 'Thin wire'}, ${colorOf(w.c)}`;
// Where a wire ends: the short name, and a sentence that says where to find it
function endSay(w, k, pr) {
  const s = w[k == 'a' ? 'A' : 'B'], bare = x => x.replace(/^(hole|the) /, '').replace(/^[a-z]{3}/, cap0), m = /^(.*?) \((.*)\)$/.exec(s) || !pr.solder && /^(.*?), (.*)$/.exec(s);
  if (m) return [bare(m[1]), `${bare(m[1])} is ${m[2]}.`];
  const c = /^the (.* leg of the capacitor) (.*)$/.exec(s);
  return c ? [bare(c[1]), `This capacitor is ${c[2]}.`] : [bare(s), ''];
}
const refLine = keys => keys ? `<p><small>${keys.split(' ').map(k => SRC[k]).filter(s => s?.[0]).map(s => s[1] ? `<a class="t" href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>` : esc(s[0])).join(', ')}</small></p>` : '';
const resultRows = s => (s.res || []).map(([n, k, t]) => `<p class="rs"><b>${esc(units(n))}</b><span>${{ ok: '<i class="s good">Good</i>', stop: '<i class="s stop">Stop</i>' }[k] || ''}${txt(t)}</span></p>`).join(''); // Every result of a test and what it means

// ---- A wire: which one to take, where it goes, and why. Where it goes is the biggest. The colors open only when the person asks for them.
// Black on a dark page and white on a light page are a little grayer, so the block needs no border.
export const block = c => `--on:${inkOn(c)};--w:${c == BLACK ? `light-dark(${c},#454c53)` : c == WHITE ? `light-dark(#d2d6d4,${c})` : c}`;
function wireSay(pr, w, why, open) {
  const E = [endSay(w, 'a', pr), endSay(w, 'b', pr)], find = E.map(e => e[1]).filter(Boolean).join(' '), warn = misled(w);
  const colors = `<span class="pal cs" role="group" aria-label="Color of your wire">${Object.entries(COLORS).map(([n, c]) => `<button data-c="${n}" aria-pressed="${c == w.c}"><i style="${block(c)}"></i>${n}</button>`).join('')}</span>`;
  const take = w.bare || pr.draft || ST.guest ? `<i style="background:${w.c}"></i><span>${kindSay(w)}</span>` : `<button data-pal="${esc(w.id)}" title="Change color" aria-label="${kindSay(w)}. Change color" aria-expanded="${open}"><i style="${block(w.c)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></i><span>${kindSay(w)}</span></button>${open ? colors : ''}`;
  const reason = `${find ? `<p class="find0">${esc(units(find))}</p>` : ''}<p class="why">${warn ? `${lab('check')}${cap0(colorOf(w.c))} usually means ${warn}. ` : ''}${txt(why)}</p>`;
  const ends = [w.a, w.b].map((k, i) => {
    const label = !w.plug ? '' : k == w.plug ? cap0(w.plugEnd) + ' end · ' : 'Bare end · ';
    return `<b>${wireRing(pr, k)}${esc(label)}${esc(units(E[i][0]))}</b>`;
  });
  if (w.plug == w.a) ends.reverse();
  return { take, text: `<p class="ends">${ends.join('')}</p>${reason}` };
}
export function recolor(pr, w, name) {
  want(pr.id, { wires: { [w.id]: COLORS[name] == w.plan ? null : name } }, `Wire color: ${w.t}`);
  M3?.recolor(pr.id, w.id, w.c, COLORS[name]);
}

// ---- What the page says about the chosen thing in a project, and what stands in its tabs
export const PROJECT_TABS = pr => ['Steps', 'Wires', 'Parts', 'Checks', ...pr.program ? ['Program'] : []];
export function readProject(pr, k, i) {
  const n = NOW[pr.id];
  if (k == 'step') {
    const S = flatSteps(pr), s = S[i], w = s.wire && wireNow(), title = `${i + 1}. ${esc(units(s.t)).replace('+ to −', '+\u00a0to\u00a0−')}`;
    const more = [
      s.copy && '<button class="b k" data-copy>Copy program</button>',
      s.url && `<a class="b" href="${esc(s.url[0])}" target="_blank" rel="noopener">${esc(s.url[1])}</a>`,
      /^look-size-/.test(s.go?.[0]) && !ST.guest && `<button class="b" data-go="${s.go[0].replace('look-size', 'find-resistor')}">See its stripes</button>`,
    ].filter(Boolean).join('');
    return { title, ...w ? wireSay(pr, w, s.why, ST.pal) : { text: `<p>${txt(s.b)}</p>${resultRows(s)}${refLine(s.src)}` }, does: more };
  }
  if (k == 'wire') { const W = pr.wires(), w = W[i]; return { title: esc(units(w.t)), ...wireSay(pr, w, w.why, ST.pal) }; }
  if (k == 'chk') { const C = pr.checks(), c = C[i]; return { title: `${lab(c[0])} ${esc(units(c[1]))}`, text: `<p>${txt(c[2])}</p>${refLine(c[4])}` }; }
  if (k == 'help') { const H = pr.help(), h = H[i]; return { title: esc(units(h[0])), text: `<p>${txt(h[1])}</p>` }; }
  if (k == 'var') {
    const v = pr.variants.find(x => x.id == ST.v[pr.id]), x = leftOver(pr);
    return { title: esc(v.title), text: `<p>${txt(v.say)}</p>${x.length ? `<p>You already soldered these wires of the other variant. Remove them first: ${esc(x.join(', '))}.</p>` : ''}` };
  }
  if (k == 'obj') {
    const p = P[recordOf(pr, i)], need = needsOf(pr).find(x => x[0] == p.id)?.[1], short = need && !p.count && p.own < need, listed = short && waiting(p.id, 'buy').length;
    const have = p.count ? 'You did not count yours yet.' : `You have ${p.own || 'none'}.`, coming = p.ord ? ` ${p.ord} ${p.ord == 1 ? 'is' : 'are'} on the way.` : '';
    return { title: esc(units(p.name)), text: `<p>${txt(p.what)}</p>${need ? `<p>This project needs ${need}.${ST.guest ? '' : ` ${esc(have)}${coming}`}${holders(p.id, pr).map(([who1, m]) => ` ${cap0(who1)} has ${m}.`).join('')}</p>` : ''}`, does: p.ghost || ST.guest ? '' : `${short && !p.ord && !listed ? button('want', 'Put on the To Buy list') : ''}<button class="b k" data-does="open">Open part</button>` };
  }
  const late = takenSay(pr);
  if (pr.draft) return { text: `${pr.saved ? `<p>${txt(pr.saved)}</p>` : ''}<p>This is only a draft. Nothing is saved yet.${esc(alsoSay(pr.draft))}</p>${late ? `<p>${lab('check')} ${esc(late)}</p>` : ''}`, does: `${button('bin', 'Delete', 0, 1)}<button class="b" data-start>Show the steps</button>${button('accept', 'Keep', 1)}` };
  return { text: late ? `<p>${lab('check')} ${esc(late)}</p>` : `<p>${txt(pr.saved)}</p>`, does: `${n.count ? button('apart', 'I took it apart') : ''}<button class="b k" data-start>${n.next < 0 || ST.guest ? 'Show the steps' : n.count ? `Go on with step ${n.next + 1}` : 'Start'}</button>` };
}

// The bar of all steps. With a mouse, each piece says which step it is, and a press opens it: see gestures.js. On a phone the pieces are too small for a finger, so there it only shows how far the person is.
export function barsOf(pr, now = -1) { // Every group of steps starts after a wider gap. The buttons and the list of steps do the same for the keyboard
  let n = 0;
  return `<div class="bars" aria-hidden="true">${pr.steps().map(([, l]) => `<span style="flex:${l.length}">${l.map(s => `<i data-bar="${n}" class="${n++ == now ? 'n ' : ''}${isDone(pr.id, s) ? 'o' : ''}"></i>`).join('')}</span>`).join('')}</div>`;
}

export const tally = pr => {
  const l = pr.checks().map(c => c[0]), stop = l.filter(k => k == 'stop').length, check1 = l.filter(k => k == 'check').length;
  return (stop ? `<span class="s stop">${stop} Stop</span>` : '') + (check1 ? `<span class="s check">${check1} to check</span>` : '');
};
export function projectBody(pr, tab) {
  const head = (t, n = '') => `<li class="g">${esc(t)}<span>${n}</span></li>`;
  if (tab == 'Steps') {
    const W = Object.fromEntries(pr.wires().map(w => [w.id, w]));
    let n = 0;
    return `<ul>${pr.steps().map(([g, l]) => {
      const k = l.filter(s => isDone(pr.id, s)).length;
      return head(g, pr.draft || ST.guest ? '' : k == l.length ? `<b class="st ok">${I.ok}Done</b>` : `${k} of ${l.length}`) + l.map(s => { const kind = KINDS[W[s.wire]?.k]; return row('step', n++, esc(units(s.t)), s.c ? `${kind ? `<span>${kind}</span>` : ''}<i style="background:${s.c}"></i>` : '', num(isDone(pr.id, s) ? I.ok : n)); }).join('');
    }).join('')}</ul>`;
  }
  if (tab == 'Wires') return `<ul>${pr.wires().map((w, i) => row('wire', i, esc(units(w.t)), esc(`${endName(pr, w.a)} to ${endName(pr, w.b)}`), num(`<i style="background:${w.c}"></i>`))).join('')}</ul>`;
  if (tab == 'Checks') return `<ul>${pr.checks().map((c, i) => row('chk', i, esc(units(c[1])), lab(c[0]))).join('')}${head('If something is wrong')}${pr.help().map((h, i) => row('help', i, esc(units(h[0])))).join('')}</ul>`;
  if (tab == 'Program') return `<div class="cp"><button class="b k" data-copy>Copy program</button></div><pre class="code" id="code" tabindex="0">${esc(pr.program).replace(/\/\/.*/g, '<i>$&</i>')}</pre>`;
  const busy = new Set(taken(pr).map(x => x.id));
  return `<ul>${needsOf(pr).map(([k, n]) => row('obj', k, called(P[k]), busy.has(k) ? '<b class="s check">In use</b>' : esc(haveSay(P[k], n)), pic(P[k]))).join('')}</ul>`;
}

// ---- The list
const PROJECT_GROUPS = [['draft', 'Drafts'], ['building', 'In progress'], ['built', 'Built'], ['plan', 'Plans']];
export const stateRow = pr => { const [k, t] = stateOf(pr); return k == 'built' ? `<span class="s built">${I.tick}${t}</span>` : `<span class="st wait">${t}</span>`; };
export const oldMark = `<span class="s old">${I.box}Archived</span>`;
const projectRow = pr => rowTo('project-' + pr.id, () => `<b>${esc(pr.name)}</b>`, () => ST.guest ? '' : isArchived(pr) && ST.q.trim() ? oldMark : stateRow(pr), () => isArchived(pr) && !ST.q.trim() ? '<span class="l deep"></span>' : '');
const archiveRow = (n, open) => Object.assign(() => `<button class="r" data-archive aria-expanded="${open}">${I.box}<span class="n">Archive</span><span class="v">${n}</span></button>`, { archive: 1 });
export function projectRows() { // The archive stands at the end, and it is closed
  const all = [...drafts(), ...projects()].sort(byName), old = all.filter(isArchived), here = onPage() && ST.cur[0] == 'project' && PLAN[ST.cur[1]], open = ST.archive ?? (!!here && isArchived(here));
  const groups = ST.guest ? [['', 'Projects']] : PROJECT_GROUPS; // How far a build is belongs to the person
  return [...groups.flatMap(([k, t]) => { const l = all.filter(pr => (!k || stateOf(pr)[0] == k) && !isArchived(pr)); return l.length ? [headRow(t), ...l.map(projectRow)] : []; }),
    ...old.length ? [archiveRow(old.length, open), ...open ? old.map(projectRow) : []] : []];
}
export const findProjects = q => search(q, [...drafts(), ...projects()].map(pr => ({ id: pr.id, name: cut(pr.name), more: ['project'], type: [], place: [], say: cut(pr.goal) }))).map(id => projectRow(PLAN[id]));

// ---- The program
export function copied() {
  toast('Copied. Now paste it into the Arduino app.');
  $$('[data-copy]').forEach(e => { e.textContent = 'Copied'; e.classList.add('did'); setTimeout(() => { e.textContent = 'Copy program'; e.classList.remove('did'); }, 2500); });
}
export async function copyProgram(pr) {
  try { await navigator.clipboard.writeText(pr.program); return copied(); } catch { /* The browser does not allow it. Select the text instead. */ }
  ST.tab[key(ST.cur)] = 'Program'; ST.sel = null; paint();
  const r = document.createRange(); r.selectNodeContents($('#code'));
  getSelection().removeAllRanges(); getSelection().addRange(r);
  toast('The program is selected. Copy it now.');
}
const wireRing = (pr, k) => `<i class="ri ${k[1] == '.' || pr.solder ? 'dk' : 'lt'}"></i>`; // The same color as the ring in the picture
