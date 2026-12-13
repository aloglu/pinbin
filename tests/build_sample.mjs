import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prototype } from '../docs/design/build-step.mjs';
import { saveCoverage } from './cdp.mjs';

// Each test gets a fresh local file so its saved progress stays separate.
export async function withBuildSample(cdp, check) {
  const dir = mkdtempSync(join(tmpdir(), 'pinbin-sample-'));
  try {
    const file = join(dir,'sample.html');
    writeFileSync(file,prototype);
    await saveCoverage(cdp);
    await cdp.send('Page.navigate',{url:pathToFileURL(file).href});
    await cdp.waitFor("document.querySelector('.jumper-trace path[d]')", 'wire across both parts');
    await check();
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}
