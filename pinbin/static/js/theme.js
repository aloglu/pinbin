// Light or dark, as the person chose it on this device. It is a plain script, so it runs before the page is drawn, and nothing changes its colour in front of them.
try {
  const { theme } = JSON.parse(localStorage.getItem('pinbin-settings')) || {};
  if (theme == 'light' || theme == 'dark') document.documentElement.dataset.theme = theme;
} catch { /* A private window */ }
