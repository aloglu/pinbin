// Passkeys in the browser. The server sends its question as JSON, and the browser wants bytes. Each answer goes back as JSON.
const bytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const list = l => l?.map(c => ({ ...c, id: bytes(c.id) }));
const answer = (c, ...names) => ({ id: c.id, rawId: text(c.rawId), type: c.type, clientExtensionResults: {}, response: Object.fromEntries(names.map(n => [n, text(c.response[n])])) });

export const canPasskey = () => !!globalThis.PublicKeyCredential;
export const usePasskey = async o => answer(await navigator.credentials.get({ publicKey: { ...o, challenge: bytes(o.challenge), allowCredentials: list(o.allowCredentials) } }), 'clientDataJSON', 'authenticatorData', 'signature');
export const makePasskey = async o => answer(await navigator.credentials.create({ publicKey: { ...o, challenge: bytes(o.challenge), user: { ...o.user, id: bytes(o.user.id) }, excludeCredentials: list(o.excludeCredentials) } }), 'clientDataJSON', 'attestationObject');

// What went wrong at the device, in words. Nothing: the person closed the window
export const whyNot = e => e.name == 'NotAllowedError' || e.name == 'AbortError' ? '' : e.name == 'InvalidStateError' ? 'This device has a passkey for Pinbin already.' : e.name == 'SecurityError' ? 'Passkeys do not work at this address. Open Pinbin at the address that is set on the server.' : e.said || 'This device could not make or use a passkey.';

export async function post(url, body, method = 'POST') { // The answer, or an error with words for the person
  let r;
  try { r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body), redirect: 'manual' }); } catch { throw Object.assign(Error(), { said: 'Pinbin does not answer.' }); }
  const got = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(), { status: r.status, said: got.detail || 'Pinbin does not answer.' });
  return got;
}

export function deviceName(agent = navigator.userAgent, touch = navigator.maxTouchPoints) { // A list of passkeys needs names
  const on = [['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], [touch > 1 ? 'iPad' : 'Mac', /Macintosh/], ['Chromebook', /CrOS/], ['Linux', /Linux/]].find(([, re]) => re.test(agent))?.[0] || 'Device';
  const by = [['Edge', /Edg/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]].find(([, re]) => re.test(agent))?.[0];
  return by ? `${on}, ${by}` : on;
}
