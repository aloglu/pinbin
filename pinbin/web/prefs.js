// The setting of this device: light or dark. This runs before the page is drawn, so nothing changes its colour in front of the person.
const PREFS = { theme: ['device', 'light', 'dark'] }; // The first one is what everybody gets
const PREF = (() => { let l = {}; try { l = JSON.parse(localStorage.getItem('pinbin-settings')) || {}; } catch { /* A private window */ } return Object.fromEntries(Object.entries(PREFS).map(([k, v]) => [k, v.includes(l[k]) ? l[k] : v[0]])); })();

function wear() { // The styles look at this
  const d = typeof document == 'undefined' ? null : document.documentElement?.dataset;
  if (!d) return; // The server runs the words of the page too, without a page
  if (PREF.theme == 'device') delete d.theme; else d.theme = PREF.theme;
}
function prefer(k, v) {
  if (!PREFS[k]?.includes(v)) return;
  PREF[k] = v;
  try { localStorage.setItem('pinbin-settings', JSON.stringify(PREF)); } catch { /* A private window: it lasts until the page closes */ }
  wear();
}
wear();
