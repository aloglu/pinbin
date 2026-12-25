// Short names for the page's elements, messages, and a question before something is lost.
import { esc } from './text.js';

export const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
let toastT; export function toast(msg, undo, word = 'Undo') { let t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button>${word}</button>` : ''}`; t.hidden = false; if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 15000 : 6000); }// Settings, questions before something is lost, and the details: all words about the open page stand in one column.
// On a large screen the list stays, and the details stand in a window over the picture. On a phone, a page takes the place of the list.
export const stacked = () => { const { clientWidth: w, clientHeight: h } = $('#pg'); return w < 900 && h > w; }; // The words stand below the picture. Otherwise they stand beside it.

// ---- A question before something is lost
export function sure(title, text, word, act, calm) { // calm: nothing is lost, so the button is blue and not red
  const d = $('#ask');
  d.innerHTML = `<h2 id="ask-t">${esc(title)}</h2><p>${esc(text)}</p><form method="dialog"><button class="b" value="">Cancel</button><button class="b ${calm ? 'k' : 'bad'}" value="yes">${esc(word)}</button></form>`;
  d.onclose = () => { const yes = d.returnValue == 'yes'; d.returnValue = ''; if (yes) act(); }; // A slow browser can tell about two closed windows at once. One yes counts once
  d.returnValue = ''; d.showModal();
}
// A window for one name. The field starts with a name that the person can keep
export function askName(title, name, word, act) {
  const d = $('#ask');
  d.innerHTML = `<h2 id="ask-t">${esc(title)}</h2><form method="dialog"><label for="ask-n">Name</label><input id="ask-n" maxlength="40" autocomplete="off" value="${esc(name)}"><button class="b" value="" type="button">Cancel</button><button class="b k" value="yes">${esc(word)}</button></form>`;
  $('[type=button]', d).onclick = () => d.close(); // The first real button of a form is the one that Enter presses
  d.onclose = () => { const yes = d.returnValue == 'yes', now = $('#ask-n').value.trim(); d.returnValue = ''; if (yes && now) act(now); };
  d.returnValue = ''; d.showModal(); $('#ask-n').select();
}
export const small = () => $('#pg').clientWidth < 900;
// The name of the chosen row is bold. Bold letters are wider, so they stand a little closer: each text starts and ends where it did before, and nothing moves
export function bolden(root) {
  for (const e of $$('.r:is([aria-current=true],[aria-pressed=true],[aria-expanded=true],.on) > :is(.n,.v)', root)) {
    const text = [...e.childNodes].find(n => n.nodeType == 3 && n.data.trim()); if (!text) continue;
    const r = document.createRange(), wide = weight => { e.style.fontWeight = weight; r.selectNode(text); return r.getBoundingClientRect().width; };
    Object.assign(e.style, { letterSpacing: 0, whiteSpace: 'nowrap' });
    const more = wide(600) - wide(400);
    Object.assign(e.style, { fontWeight: 600, whiteSpace: '', letterSpacing: -more / text.length + 'px' });
  }
}
export const grow = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; };
