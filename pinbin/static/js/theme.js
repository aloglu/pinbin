// Light or dark, as the person chose it on this device. It is a plain script, so it runs before the page is drawn, and nothing changes its color in front of them.
try {
  const { theme } = JSON.parse(localStorage.getItem('pinbin-settings')) || {};
  if (theme == 'light' || theme == 'dark') document.documentElement.dataset.theme = theme;
} catch { /* A private window */ }

// On a phone, the bar at the top of the screen has the same color as Pinbin.
function barColor() {
  const { theme } = document.documentElement.dataset, dark = theme ? theme == 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelector('meta[name=theme-color]').content = dark ? '#121212' : '#ffffff';
}
barColor();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', barColor);
new MutationObserver(barColor).observe(document.documentElement, { attributeFilter: ['data-theme'] }); // Settings changes it
