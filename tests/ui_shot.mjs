// Take a screenshot of one Pinbin screen (manual check of UI findings).
// Usage: PINBIN_TEST_URL=... node tests/ui_shot.mjs <route> <out.png> [desktop|mobile-portrait|mobile-landscape] [light|dark] [js-action]
import fs from 'node:fs';
import { BASE_URL, PROFILES, launchBrowser, applyProfile } from './cdp.mjs';

const [route, out, profileName = 'desktop', theme = '', action = ''] = process.argv.slice(2);
const cdp = await launchBrowser();
try {
  await applyProfile(cdp, PROFILES.find((p) => p.name === profileName));
  await cdp.send('Page.navigate', { url: `${BASE_URL}${route}` });
  await cdp.waitFor(`document.readyState === 'complete' && document.querySelector('main') && document.querySelector('main').children.length`, route, 10000);
  if (theme) await cdp.evaluate(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)}); return true;`);
  if (action) await cdp.evaluate(`${action}; return true;`);
  await new Promise((r) => setTimeout(r, 400));
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
} finally {
  await cdp.close();
}
