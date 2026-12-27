// The questions that every check of data asks. Each message says what to change.
export const KEY = /^[a-z][a-z0-9]{0,11}$/, NET = /^[A-Za-z_]\w{0,23}$/, LEG = /^\w{1,10}$/;
export const isO = v => !!v && typeof v == 'object' && !Array.isArray(v), isT = (v, n = 330) => typeof v == 'string' && !!v.trim() && v.length <= n, isN = (v, a, b) => typeof v == 'number' && v >= a && v <= b;
export const isL = (v, max, min = 1) => Array.isArray(v) && v.length >= min && v.length <= max;

export function asker(where) { // Collects messages. ask(true or false, message)
  const bad = [], ask = (ok, say) => { if (!ok) bad.push(`${where}: ${say}`); return !!ok; };
  ask.bad = bad;
  ask.only = (o, l, at = '') => { for (const k in o) ask(l.includes(k), `${at}${k} is not a field. Use: ${l.join(', ')}`); };
  ask.results = (l, at) => { // It names a text that is too long, so that nobody must count all of them
    const good = r => Array.isArray(r) && r.length == 3 && isT(r[0], 30) && ['', 'ok', 'stop'].includes(r[1]) && isT(r[2], 90), no = Array.isArray(l) && l.find(r => !good(r)), long = Array.isArray(no) && [[no[0], 30], [no[2], 90]].find(([t, n]) => typeof t == 'string' && t.length > n);
    ask(l === undefined || isL(l, 5) && !no, `${at}res must be a list such as [["Keeps beeping", "ok", "It works."]], with at most 5 rows. The second word is "ok", "stop" or "". The first text has at most 30 characters, and the last one 90${long ? `. This one has ${long[0].length}: “${long[0]}”` : ''}`);
  };
  return ask;
}
