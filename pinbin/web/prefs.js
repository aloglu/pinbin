// The settings of this device: which layout, and light or dark. This runs before the page is drawn, so nothing jumps.
const PREFS = { layout: ['bench', 'columns'], theme: ['device', 'light', 'dark'] }; // The first one is what everybody gets. v: 2 since Bench is the first one. An older choice of the layout does not count
const PREF = (() => { let l = {}; try { l = JSON.parse(localStorage.getItem('pinbin-settings')) || {}; if (!l.v) delete l.layout; } catch { /* A private window */ } return Object.fromEntries(Object.entries(PREFS).map(([k, v]) => [k, v.includes(l[k]) ? l[k] : v[0]])); })();
const bench = () => PREF.layout == 'bench';

function wear() { // The styles look at these two
  const d = typeof document == 'undefined' ? null : document.documentElement?.dataset;
  if (!d) return; // The server runs the words of the page too, without a page
  d.layout = PREF.layout;
  if (PREF.theme == 'device') delete d.theme; else d.theme = PREF.theme;
}
function prefer(k, v) {
  if (!PREFS[k]?.includes(v)) return;
  PREF[k] = v;
  try { localStorage.setItem('pinbin-settings', JSON.stringify({ v: 2, ...PREF })); } catch { /* A private window: it lasts until the page closes */ }
  wear();
}
wear();
