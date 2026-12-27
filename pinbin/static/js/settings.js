// Settings: the fourth list, next to Parts, Projects and To Buy. Each line opens its own page, in the same way as a part.
import { M3 } from './engine/models/index.js';
import { is3 } from './part-view.js';
import { backupBody } from './backup.js';
import { agentsBody, agentsSay, keysOn, signInBody, signInSay } from './keys.js';
import { missingBody, missingSay } from './missing.js';
import { placesBody, placesSay } from './places.js';
import { logBody } from './log.js';
import { organizerPage } from './organizers.js';
import { headRow, rowTo } from './rows.js';
import { allBody, allSay } from './share.js';
import { paint } from './page.js';

// The colors belong to this device. theme.js reads them before the page is drawn
const KEY = 'pinbin-settings';
const CHOICES = { theme: [['device', 'Same as this device'], ['light', 'Light'], ['dark', 'Dark']] }; // The first one is what everybody gets
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(); // In a private window there may be none
export const PREF = Object.fromEntries(Object.entries(CHOICES).map(([k, l]) => [k, l.some(([v]) => v == saved[k]) ? saved[k] : l[0][0]]));
const themeSay = () => CHOICES.theme.find(([v]) => v == PREF.theme)[1];
const themeBody = () => `<div role="radiogroup" aria-label="Colors">${CHOICES.theme.map(([v, n]) => `<button class="opt" role="radio" aria-checked="${PREF.theme == v}" tabindex="${PREF.theme == v ? 0 : -1}" data-set="theme" data-to="${v}">${n}</button>`).join('')}</div>`;

export function setTo(k, v) {
  if (!CHOICES[k]?.some(([x]) => x == v)) return;
  PREF[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(PREF)); } catch { /* A private window: it lasts until the page closes */ }
  if (PREF.theme == 'device') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = PREF.theme;
  paint(); if (M3 && is3()) M3.draw();
}

// The modules load each other in a circle, so each function is looked up when it is called.
// The key is also the end of the address: /settings/storage. now: what the list says about it. on: this Pinbin has it
const always = () => true;
const PAGES = {
  incomplete: { group: 'Workshop', name: 'Incomplete', say: 'The parts that you own, and what their records still need.', now: () => missingSay(), body: () => missingBody(), on: always },
  storage: { group: 'Workshop', name: 'Storage', say: 'Where your parts are, such as a drawer or a box.', now: () => placesSay(), body: () => placesBody(), on: always },
  colors: { group: 'This device', name: 'Colors', say: 'This setting is for this device only. Your phone and your computer can have different ones.', now: () => themeSay(), body: () => themeBody(), on: always },
  'sign-in': { group: 'Access', name: 'Sign-in', say: 'You open Pinbin with a passkey: your face, your finger or the code of your device.', now: () => signInSay(), body: () => signInBody(), on: () => keysOn() },
  agents: { group: 'Access', name: 'Agents', say: 'Give your agent this address. It opens a page of Pinbin, and there you allow it. It can change your records, but it cannot reach these settings.', now: () => agentsSay(), body: () => agentsBody(), on: () => keysOn() },
  sharing: { group: 'Access', name: 'Sharing', say: 'One link that shows your parts, with their counts and photos, and your projects. Anyone with the link can look, and cannot change anything. They do not see To Buy, places, notes, the history or Settings.', now: () => allSay(), body: () => allBody(), on: always },
  history: { group: 'Records', name: 'History', say: 'Everything that changed in Pinbin, and who did it.', now: () => '', body: () => logBody(), on: always },
  backup: { group: 'Records', name: 'Backup', say: 'One file with all your records, their history and your photos.', now: () => '', body: () => backupBody, on: always },
};
export const settingOf = id => id.startsWith('storage:') ? organizerPage(id.slice(8)) : Object.hasOwn(PAGES, id) && PAGES[id].on() ? PAGES[id] : null;
export const settingRows = () => Object.keys(PAGES).filter(settingOf).flatMap((id, i, l) => [...PAGES[id].group != PAGES[l[i - 1]]?.group ? [headRow(PAGES[id].group)] : [], rowTo('set-' + id, PAGES[id].name, PAGES[id].now)]);
export const settingBody = id => { const { say, body } = settingOf(id); return `${say ? `<p class="say">${say}</p>` : ''}<div class="set">${body()}</div>`; };
