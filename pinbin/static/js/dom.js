// Short names for the page's elements, messages, and a question before something is lost.
import { esc } from './text.js';

// Shared behaviour
export const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
let toastT; export function toast(msg, undo, word = 'Undo') { let t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button>${word}</button>` : ''}`; t.hidden = false; if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 15000 : 6000); }// Settings, questions before something is lost, and the details: all words about the open page stand in one column.
// On a large screen the list stays, and the details stand in a window over the picture. On a phone, a page takes the place of the list.
export const stacked = () => { const { clientWidth: w, clientHeight: h } = $('#pg'); return w < 900 && h > w; }; // The words stand below the picture. Otherwise they stand beside it.

// ---- A question before something is lost
export function sure(title, text, word, act) {
  const d = $('#ask');
  d.innerHTML = `<h2 id="ask-t">${esc(title)}</h2><p>${esc(text)}</p><form method="dialog"><button class="b" value="">Cancel</button><button class="b k" value="yes">${esc(word)}</button></form>`;
  d.onclose = () => { const yes = d.returnValue == 'yes'; d.returnValue = ''; if (yes) act(); }; // A slow browser can tell about two closed windows at once. One yes counts once
  d.returnValue = ''; d.showModal();
}
export const small = () => $('#pg').clientWidth < 900;
export const grow = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; };
