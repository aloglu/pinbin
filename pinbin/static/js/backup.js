// A backup is one file with everything. The person saves it, and can put it back later.
import { take } from './records.js';
import { queue, signIn, signedOut } from './changes.js';
import { $, sure, toast } from './dom.js';
import { paint } from './page.js';

export const backupBody = `<li class="set"><h2>Backup</h2><p>One file with all your records, their history and your photos.</p><a class="r act" href="/api/backup" download data-backup><span class="n">Download a backup</span></a><button class="r act" data-restore><span class="n">Restore from a file</span></button></li>`;

const count = (n, one) => `${n} ${n == 1 ? one : one + 's'}`;
// Pinbin on the home screen of an iPhone opens a download as a page without a way back (WebKit bug 290847). There, the share sheet saves the file.
export const homeScreen = () => navigator.standalone === true;
export async function shareBackup() {
  toast('Making the backup.');
  try {
    const r = await fetch('/api/backup', { redirect: 'manual' });
    if (signedOut(r)) return signIn('You are signed out.');
    if (!r.ok) throw Error();
    const file = new File([await r.blob()], /filename="?([^";]+)/.exec(r.headers.get('Content-Disposition'))?.[1] || 'pinbin.zip', { type: 'application/zip' });
    if (!navigator.canShare?.({ files: [file] })) return toast('This phone cannot save the file here. Open Pinbin in Safari and download it there.');
    toast('The backup is ready.', () => navigator.share({ files: [file] }).catch(() => {}), 'Save'); // The phone opens the share sheet only right after a tap
  } catch { toast('Pinbin does not answer.'); }
}

async function ask(url, body) { // The answer, or null after a message
  try {
    const r = await fetch(url, { method: 'POST', body, headers: body ? { 'Content-Type': 'application/zip' } : {}, redirect: 'manual' });
    if (signedOut(r)) { signIn('Not restored. You are signed out.'); return null; }
    const got = await r.json().catch(() => ({}));
    if (r.ok) return got;
    toast(`Not restored. ${got.detail || 'Pinbin did not accept this file.'}`);
  } catch { toast('Not restored. Pinbin does not answer.'); }
  return null;
}

async function look(file) {
  const b = $('[data-restore]'), busy = yes => { if (b) b.disabled = yes; };
  toast('Reading the file.'); busy(true);
  const f = await ask('/api/restore', file); busy(false);
  if (!f) return;
  $('#toast').hidden = true;
  const day = new Date(f.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  sure('Restore from a file', `The file is from ${day}, with ${count(f.part, 'part')}, ${count(f.project, 'project')} and ${count(f.photos, 'photo')}. It takes the place of everything that is in Pinbin now. Pinbin keeps a copy of what is there now.`, 'Restore', () => queue(async () => {
    const now = await ask(`/api/restore/${f.id}`);
    if (now) { take(now); paint(); toast('Restored from the file.'); }
  }));
}

let i = null; // The field stays here while the person chooses. Otherwise the browser can throw it away, and then the file goes nowhere
export function chooseBackup() {
  i = document.createElement('input');
  i.type = 'file'; i.accept = '.zip,application/zip';
  i.onchange = () => { if (i.files[0]) look(i.files[0]); };
  i.click();
}
