// The page for the sign-in. It stands at the address that the person wanted, so afterwards this address opens.
import { canPasskey, deviceName, makePasskey, post, usePasskey, whyNot } from './passkey.js';

const $ = id => document.getElementById(id), say = t => { $('said').textContent = t; };
const code = () => { $('known').hidden = true; $('new').hidden = false; $('code').focus(); };

async function go(b, act) {
  b.disabled = true; say('');
  try { await act(); location.reload(); } catch (e) { say(whyNot(e)); b.disabled = false; }
}
$('in').onclick = e => go(e.target, async () => post('/api/sign-in', { credential: await usePasskey(await post('/api/sign-in/ask')) }));
$('lost').onclick = code;
$('new').onsubmit = e => {
  e.preventDefault();
  go(e.submitter || e.target.querySelector('.b'), async () => { const { value } = $('code'); await post('/api/passkeys', { code: value, credential: await makePasskey(await post('/api/passkeys/ask', { code: value })), name: $('name').value.trim() || deviceName() }); });
};
$('name').value = deviceName();
if (document.body.dataset.new !== undefined) code();
if (!canPasskey()) say('This browser cannot use passkeys. Open Pinbin with another browser, or at an address with https.');
