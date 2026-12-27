// History: everything that changed in Pinbin. The changes of the records and the events (sign-ins, agents, links, backups) come as one list: see log.py.
import { ST } from './state.js';
import { VERSION, didSay } from './records.js';
import { signIn, signedOut } from './changes.js';
import { clock, esc, units, when, who } from './text.js';
import { doneBy, goRow, row } from './rows.js';
import { itemOf, key, pageOf } from './router.js';
import { $, $$, toast } from './dom.js';
import { scrollFar, scroller } from './details.js';
import { paint } from './page.js';

const MANY = 50; // Rows that come at once
let ROWS = null, NEXT = null, asked = -1, failed = false; // asked: the version of the records that these rows belong to

async function get(query) {
  try { const r = await fetch('/api/log?' + query, { redirect: 'manual' }); if (signedOut(r)) signIn('You are signed out.'); return r.ok ? await r.json() : null; } catch { return null; }
}
const here = () => !!ST.cur && key(ST.cur) == 'set-history';
export async function readAll(fresh) { // The newest rows, each time when the page opens and after each change. As many as before, so the open row stays
  if (!fresh && asked == VERSION) return;
  const now = asked = VERSION, got = await get('limit=' + Math.min(1000, Math.max(MANY, ROWS?.length || 0)));
  if (now != asked) return; // A newer question is on its way
  const same = got && !failed && JSON.stringify([ROWS, NEXT]) == JSON.stringify([got.rows, got.next]);
  failed = !got; if (got) { ROWS = got.rows; NEXT = got.next; }
  if (here() && !same) stay(paint);
  if (!got) asked = -2; // So the next look at it asks again. Only after the painting, because that is a look too, and the page would ask without an end
}
export async function older() {
  const from = ROWS, got = await get(`limit=${MANY}` + Object.entries(NEXT).map(([k, n]) => n ? `&${k}=${n}` : '').join(''));
  if (!got) return toast('Pinbin does not answer.');
  if (ROWS != from) return; // The list is a new one now
  ROWS = [...ROWS, ...got.rows]; NEXT = got.next; paint();
}
function stay(draw) { // A new row comes at the top. The open row, or the first one on the screen, keeps its place
  const id = e => e.dataset.log || e.dataset.i, at = e => e.getBoundingClientRect().top, all = () => $$('#rows [data-log], #rows [data-k=log]'), top = Math.max(at($('#rows')), at(scroller())) + 1;
  const e = ST.sel ? all().find(x => id(x) == ST.sel[1]) : scroller().scrollTop > 0 && all().find(x => at(x) >= top), was = e && at(e);
  draw();
  const now = e && all().find(x => id(x) == id(e)), s = scroller(); if (now) scrollFar(s, s.scrollTop + at(now) - was);
}

// ---- What a row says
const many = (n, one, more = one + 's') => `${n} ${n == 1 ? one : more}`;
const day = at => new Date(at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
const dayName = at => { const t = new Date(), y = new Date(t); y.setDate(t.getDate() - 1); const d = day(at); return d == day(t) ? 'Today' : d == day(y) ? 'Yesterday' : d.replace(`, ${t.getFullYear()}`, ''); };
const GONE = 'A record that is gone';
const sharedAs = e => e.record == '*' ? 'All of Pinbin' : e.name || GONE;
const EVENT = { // The name of the row, the words below it, and what the open row adds. A row without that does not open
  'signed in': e => ['Signed in', e.name],
  'signed out': e => ['Signed out', e.name],
  'sign-in refused': e => ['Sign-in refused', many(e.tries, 'try', 'tries'), `${e.tries > 1 ? `The last try was on ${when(e.last)}. ` : ''}Somebody tried to open Pinbin, and Pinbin did not let them in. It can be you, if your device was too slow or a code was wrong.`],
  'passkey added': e => ['Passkey added', e.name],
  'passkey renamed': e => ['Passkey renamed', `${e.was} → ${e.name}`],
  'passkey removed': e => ['Passkey removed', e.name, 'Each device that signed in with it is signed out.'],
  'code made': () => ['Code for a new passkey', '', 'Somebody made it on the computer that runs Pinbin.'],
  'agent allowed': e => ['Agent allowed', e.name, e.site ? `Its website is ${e.site}.` : 'It is a program on your own device.'],
  'agent refused': e => ['Agent refused', e.name],
  'agent removed': e => ['Agent removed', e.name],
  'agent expired': e => ['Agent expired', e.name, 'It did not use Pinbin for a long time, so its key ended.'],
  'agent stopped': e => ['Agent stopped', e.name, 'Somebody used an old key of this agent again. Perhaps another person has a copy, so Pinbin stopped the agent. You can allow it again.'],
  'link started': e => [sharedAs(e), 'Shared with a link'],
  'link stopped': e => [sharedAs(e), 'Sharing stopped'],
  'backup saved': () => ['Backup downloaded', ''],
  restored: e => ['Restored from a file', `The records of ${day(e.until)}`, 'The records from the file took the place of the others. So the changes that you made after this file are not in this list.'],
};

// The things that a change is about. A row of To Buy and the count of its part are one thing. A draft that became a project is gone
const thingsOf = did => {
  const all = {};
  for (const d of did) (all[d.on] ||= { on: d.on, of: d.of, name: d.name, did: [] }).did.push(d);
  return Object.values(all).map(t => ({ ...t, did: t.did.some(d => d.kind != 'draft') ? t.did.filter(d => d.kind != 'draft') : t.did }));
};
const countOf = things => ['part', 'project', 'organizer', 'draft'].flatMap(k => { const n = things.filter(t => t.of == k).length; return n ? [many(n, k)] : []; }).join(', ');
const didAll = did => did.map(didSay).filter(Boolean).join('. ');

// All that somebody did on one day for a project that they build is one row: from the oldest value to the newest one
const together = l => {
  const started = l.some(c => c.did[0].do == 'create'), say = started ? ['Started'] : [], set = {};
  for (const c of l.toReversed()) for (const [k, [was, now]] of Object.entries(c.did[0].set || {})) set[k] = [set[k] ? set[k][0] : was, now];
  const { done, ...rest } = set, n = done ? (done[1] || 0) - (!started && done[0] || 0) : 0;
  if (n) say.push(n > 0 ? `${many(n, 'step')} done` : `${many(-n, 'step')} cleared`);
  for (const k in rest) if (rest[k][0] !== rest[k][1] || rest[k][1] === true) say.push(didSay({ do: 'edit', set: { [k]: rest[k] } }));
  return say.join('. ') || 'Marked, and cleared again';
};
const isBuild = c => c.did?.length == 1 && c.did[0].kind == 'build';

// The rows of the page. c: the change or the event. l: the changes of a group. more: what an open event adds
let VIEW = [];
export const logRows = (rows = ROWS) => {
  const out = [], groups = {}, line = (...l) => l.filter(Boolean).join('. ');
  for (const c of rows) {
    const d = dayName(c.at), by = /^agent/.test(c.actor) ? `By ${who(c).replace('Your', 'your')}` : '', base = { day: d, c, by, val: c.undone ? 'Undone' : clock(c.at) };
    if (c.event) {
      const [name, about, more] = EVENT[c.what]?.(c) || [c.what, '']; out.push({ ...base, id: 'e' + c.event, name, about, more });
    } else if (isBuild(c)) {
      const id = encodeURIComponent([d, c.did[0].id, c.actor]); // An agent chooses its own name, so it can have any sign
      if (groups[id]) groups[id].l.push(c); else out.push(groups[id] = { ...base, id, name: c.did[0].name, l: [c], things: thingsOf(c.did) });
    } else {
      const things = thingsOf(c.did), one = things.length == 1 && things[0];
      out.push({ ...base, id: 'c' + c.id, things, name: one ? one.name : c.message, about: line(one ? didAll(one.did) : countOf(things), by) });
    }
  }
  for (const g of Object.values(groups)) { g.about = line(g.l.length > 1 ? together(g.l) : g.c.message, g.by); if (g.l.length < 2) g.l = null; }
  return out;
};
export const logNow = () => VIEW.find(r => r.id == ST.sel?.[1])?.c;

const flat = (name, val) => `<li class="r"><span class="n">${esc(name)}</span><span class="v">${esc(val)}</span></li>`;
const thing = (t, say = '') => { // Something that is gone has no page
  const h = { part: 'part-', project: 'project-', draft: 'project-', organizer: 'set-storage:' }[t.of] + t.on;
  return itemOf(pageOf(h)) ? goRow(h, units(esc(t.name)), esc(say)) : flat(t.name, say);
};
const list = html => `<ul class="wide inner">${html}</ul>`;
export function readLog(id) { // The open row
  const r = VIEW.find(x => x.id == id); if (!r) return { text: '' };
  const { c, l, more, things } = r;
  if (c.event) return { text: `<p>${when(c.at)}.${more ? ` ${esc(more)}` : ''}</p>`, after: c.on ? list(thing(c)) : '' };
  if (l) return { text: `<p>${esc(who(c))}, ${when(l.at(-1).at)} to ${clock(c.at)}.</p>`, after: list(thing(things[0]) + l.map(x => flat(x.message, x.undone ? 'Undone' : clock(x.at))).join('')) };
  const all = things.length > 1, does = !c.did.length || c.undone || c.did.some(d => d.do == 'create') ? '' : 'takeBack';
  return { text: doneBy(`${esc(who(c))}, ${when(c.at)}.${all ? '' : ` ${esc(c.message)}.`}${all && does ? ' Undo takes back all of it.' : ''}`, does, c.undone),
    after: things.length ? list(things.map(t => thing(t, all ? didAll(t.did).replace(/^Place: /, '') : '')).join('')) : '' };
}

const rowOf = r => {
  const name = `${units(esc(r.name))}${r.about ? `<small class="md">${esc(r.about)}</small>` : ''}`;
  return r.c.event && !r.more && !r.c.on ? `<li class="r" data-log="${r.id}"><span class="n">${name}</span><span class="v">${r.val}</span></li>` : row('log', r.id, name, r.val);
};
export function logBody() {
  if (!ROWS) return `<p class="none0 ${failed ? '' : 'soon'}">${failed ? 'Pinbin does not answer. Open this again in a moment.' : 'One moment.'}</p>`;
  VIEW = logRows();
  return VIEW.map((r, i) => `${r.day == VIEW[i - 1]?.day ? '' : `${i ? '</ul>' : ''}<h3>${r.day}</h3><ul>`}${rowOf(r)}`).join('') + (VIEW.length ? '</ul>' : '<p class="none0">Nothing has changed yet.</p>') + (NEXT ? '<button class="r act" data-older><span class="n">Show older changes</span></button>' : '');
}
