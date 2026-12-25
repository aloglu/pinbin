// Settings: the fourth list, next to Parts, Projects and To Buy. They belong to this device. theme.js reads them before the page is drawn.
import { M3 } from './engine/models/index.js';
import { is3 } from './part-view.js';
import { list } from './list.js';
import { backupBody } from './backup.js';
import { keysBody } from './keys.js';
import { missingBody } from './missing.js';
import { placesBody } from './places.js';

const KEY = 'pinbin-settings';
const CHOICES = { theme: [['device', 'Same as this device'], ['light', 'Light'], ['dark', 'Dark']] }; // The first one is what everybody gets
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(); // In a private window there may be none
export const PREF = Object.fromEntries(Object.entries(CHOICES).map(([k, l]) => [k, l.some(([v]) => v == saved[k]) ? saved[k] : l[0][0]]));

export const settingsBody = () => `<li class="set"><h2 id="set-theme">Colours</h2><div role="radiogroup" aria-labelledby="set-theme">${CHOICES.theme.map(([v, n]) => `<button class="opt" role="radio" aria-checked="${PREF.theme == v}" data-set="theme" data-to="${v}">${n}</button>`).join('')}</div><p>This setting is for this device only. Your phone and your computer can have different ones.</p></li>${missingBody()}${placesBody()}${backupBody}${keysBody()}`;

export function setTo(k, v) {
  if (!CHOICES[k]?.some(([x]) => x == v)) return;
  PREF[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(PREF)); } catch { /* A private window: it lasts until the page closes */ }
  if (PREF.theme == 'device') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = PREF.theme;
  list(); if (M3 && is3()) M3.draw();
}
