// The page where the person allows an agent. The server checks the address again, and says where the answer goes.
import { post, whyNot } from './passkey.js';

const all = document.querySelectorAll('.door button');
for (const b of all) b.onclick = async () => {
  for (const x of all) x.disabled = true;
  try { location.replace((await post('/api/allow', { query: location.search.slice(1), yes: b.id == 'yes' })).to); } catch (e) {
    if (e.status == 401) return location.reload(); // Signed out
    document.getElementById('said').textContent = whyNot(e);
    for (const x of all) x.disabled = false;
  }
};
