// Who can open Pinbin: the passkeys of the person, and the keys of their agents. The server keeps them: see keys.py.
import { ST } from './state.js';
import { signIn } from './changes.js';
import { I, esc } from './text.js';
import { $, askName, sure, toast } from './dom.js';
import { deviceName, makePasskey, post, whyNot } from './passkey.js';
import { list } from './list.js';

let KEYS = null; // Nothing: this Pinbin has another sign-in, or none
const shown = () => ST.list == 'settings' && !ST.q.trim() && list(); // Only Settings shows them

// An answer of the server, or a message that says why there is none
async function ask(url, body, method) {
  try { const got = await post(url, body, method); if (got.passkeys) { KEYS = got; shown(); } return got; } catch (e) { if (e.status == 401) signIn('You are signed out.'); else { const t = whyNot(e); if (t) toast(t); } return null; }
}
export const takeKeys = on => on && ask('/api/keys', undefined, 'GET');

const mcp = () => location.origin + '/mcp';
export async function copyMcp(b) {
  try { await navigator.clipboard.writeText(mcp()); b.textContent = 'Copied'; b.classList.add('did'); } catch { toast('This browser did not let Pinbin copy. Select the address instead.'); }
}
const day = s => new Date(s * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const item = (k, what, about, more = '') => `<li class="r key"><span class="n">${esc(k.name)}<small>${about}</small></span>${more}${what ? `<button class="b bad" data-${what}="${esc(k.id)}" aria-label="Remove ${esc(k.name)}">Remove</button>` : ''}</li>`;

export const keysBody = () => !KEYS ? '' : `<li class="set"><h2>Sign-in</h2><p>You open Pinbin with a passkey: your face, your finger or the code of your device.</p><ul>${
  KEYS.passkeys.map(k => item(k, KEYS.passkeys.length > 1 && 'passkey', k.here ? 'You use it now' : `Last sign-in: ${day(k.used)}`, `<button class="sq" data-rename="${esc(k.id)}" aria-label="Rename ${esc(k.name)}" title="Rename">${I.pen}</button>`)).join('')}</ul><button class="r act" data-new-passkey><span class="n">Add a passkey</span></button><button class="r act" data-sign-out><span class="n">Sign out</span></button></li>
  <li class="set"><h2>Agents</h2><p>Give your agent this address. It opens a page of Pinbin, and there you allow it. It can change your records, but it cannot reach these settings.</p><ul><li class="r key"><span class="n url">${esc(mcp())}</span><button class="b" data-copy-mcp>Copy</button></li>${
  KEYS.agents.map(k => item(k, 'agent', `${k.site ? esc(k.site) + '. ' : ''}${k.used ? `Last used: ${day(k.used)}` : 'Not used yet'}`)).join('')}</ul></li>`;

export const newPasskey = () => askName('Add a passkey', deviceName(), 'Go on', addPasskey);
export function renamePasskey(id) {
  const k = KEYS.passkeys.find(x => x.id == id);
  askName('Rename this passkey', k.name, 'Save', async name => { if (name != k.name && await ask(`/api/passkeys/${id}`, { name }, 'PATCH')) toast(`The passkey is called ${name} now.`); });
}
async function addPasskey(name) {
  const o = await ask('/api/passkeys/ask', { code: '' });
  if (!o) return;
  let credential;
  try { credential = await makePasskey(o); } catch (e) { const t = whyNot(e); if (t) toast(t); return; }
  if (await ask('/api/passkeys', { code: '', credential, name })) toast('Pinbin has the new passkey.');
}
export function removePasskey(id) {
  const k = KEYS.passkeys.find(x => x.id == id);
  sure(`Remove ${k.name}`, `Each device that signed in with this passkey must sign in again.${k.here ? ' This device too.' : ''}`, 'Remove', async () => { if (await ask(`/api/passkeys/${id}`, undefined, 'DELETE')) { if (k.here) location.reload(); else toast('The passkey is removed.'); } });
}
export function removeAgent(id) {
  const k = KEYS.agents.find(x => x.id == id);
  sure(`Remove ${k.name}`, 'This agent cannot open Pinbin after that.', 'Remove', async () => { if (await ask(`/api/agents/${id}`, undefined, 'DELETE')) toast('The agent is removed.'); });
}
export const signOut = () => sure('Sign out', 'This device then needs your passkey again.', 'Sign out', async () => { if (await ask('/api/sign-out', {})) location.reload(); }, true);
