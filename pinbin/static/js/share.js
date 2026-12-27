// A link that shows one part or one project to somebody else. They can only look, and only at this one. The server decides what they get: see share.py.
import { ST } from './state.js';
import { P, PLAN } from './engine/core.js';
import { byName, onList } from './records.js';
import { signIn, signedOut } from './changes.js';
import { esc } from './text.js';
import { $, sure, toast } from './dom.js';
import { paint } from './page.js';

export let LINKS = {}; // The key of each shared record
export const takeLinks = l => { LINKS = l || {}; };
const linkOf = id => LINKS[id] && `${location.origin}/share/${LINKS[id]}`;

// The link that shows all of Pinbin stands in Settings. Its key is *, because it belongs to no record
export const allSay = () => LINKS['*'] ? 'On' : 'Off';
export const allBody = () => LINKS['*'] ? `<ul><li class="r key"><span class="n url">${esc(linkOf('*'))}</span><button class="b" data-share-all="send">${phone() ? 'Send' : 'Copy'}</button></li></ul><button class="r act" data-share-all="stop"><span class="n">Stop sharing</span></button>` : '<button class="r act" data-share-all="start"><span class="n">Make a link</span></button>';
export async function shareAll(what, b) {
  if (what == 'start') return ask('/api/links/*', 'POST');
  if (what == 'send') return send('Pinbin', linkOf('*'), b);
  sure('Stop sharing Pinbin', 'The link stops working for everybody who has it. If you share Pinbin again later, you get a new link.', 'Stop sharing', async () => { if (await ask('/api/links/*', 'DELETE')) toast('Pinbin is not shared now.'); });
}

export function shareButton() { // For the open page. A draft is not a project yet
  const [k, id] = ST.cur || [];
  if (ST.guest || !(k == 'part' || k == 'project' && !PLAN[id]?.draft)) return '';
  return `<button class="sq${LINKS[id] ? ' on' : ''}" data-share aria-label="${LINKS[id] ? 'Shared. Show the link' : 'Share'}" title="${LINKS[id] ? 'Shared' : 'Share'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M8 11H5v9.5h14V11h-3"/></svg></button>`;
}

async function ask(url, method) { // True: LINKS are the newest ones now
  try {
    const r = await fetch(url, { method, redirect: 'manual' });
    if (signedOut(r)) signIn('You are signed out.');
    else if (r.ok) { const l = await r.json(), same = JSON.stringify(l) == JSON.stringify(LINKS); takeLinks(l); if (!same) paint(); return true; }
    else toast('Pinbin cannot share this.');
  } catch { toast('Pinbin does not answer.'); }
  return false;
}

// A phone has a list of apps for a link. On a computer, a copy is quicker
export const phone = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
async function send(name, url, b) {
  if (phone()) return navigator.share({ title: name, url }).catch(() => {}); // The person closed the list, or the browser wants one more tap
  try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; b.classList.add('did'); } catch { $('#share-link')?.select(); } // The browser does not allow it
}

// The list To Buy goes into a message as plain text, so nothing becomes public. Only what nobody ordered yet, and without prices and notes
export const toBuy = () => onList().filter(b => b.state == 'buy').map(b => ({ ...b, p: P[b.part] })).sort((a, b) => byName(a.p, b.p));
export const listText = () => toBuy().map(({ want, link, p }) => `${want} × ${p.name}${p.model ? ` (${p.model})` : ''}${link ? '\n' + link : ''}`).join('\n\n');
export const sendListButton = () => `<button data-send-list>${phone() ? 'Send list' : 'Copy list'}</button>`;
export async function sendList() {
  if (phone()) return navigator.share({ text: listText() }).catch(() => {}); // The person closed the list of apps
  try { await navigator.clipboard.writeText(listText()); toast('The list is copied. Paste it into a message.'); } catch { toast('This browser does not let Pinbin copy the list.'); }
}

export async function share() {
  const [kind, id] = ST.cur, { name } = (kind == 'part' ? P : PLAN)[id], d = $('#ask');
  const show = () => {
    const url = linkOf(id), word = phone() ? 'Send link' : 'Copy link';
    d.innerHTML = `<h2 id="ask-t">Share ${esc(name)}</h2><p>Anyone with the link can look at this ${kind}. They cannot change anything, and they do not see your other parts and projects.</p>${
      url ? `<input id="share-link" aria-label="Link" readonly value="${esc(url)}">` : ''}<form method="dialog">${url ? '<button class="b bad off" value="stop">Stop sharing</button>' : ''}<button class="b" value="">Close</button><button class="b k" type="button" data-send autofocus>${word}</button></form>`;
    $('[data-send]', d).onclick = async e => {
      if (!linkOf(id)) { e.target.disabled = true; if (!await ask(`/api/links/${id}`, 'POST')) return d.close(); show(); }
      if (d.open) send(name, linkOf(id), $('[data-send]', d));
    };
  };
  d.onclose = () => { const stop = d.returnValue == 'stop'; d.returnValue = ''; if (stop) sure(`Stop sharing ${name}`, 'The link stops working for everybody who has it. If you share this again later, you get a new link.', 'Stop sharing', async () => { if (await ask(`/api/links/${id}`, 'DELETE')) toast(`${name} is not shared now.`); }); };
  d.returnValue = ''; show(); d.showModal();
  const was = LINKS[id];
  if (await ask('/api/links') && d.open && LINKS[id] != was && $('[data-send]', d)) show(); // Another device can have started or stopped it
}
