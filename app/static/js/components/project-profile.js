import { esc } from '../state.js';

export function matchesProject(project, query) {
  const term = query.trim().toLowerCase();
  return [project.name, ...(project.aliases || [])].some(name => name.toLowerCase().includes(term));
}

export function projectProfile(project) {
  const rows = [
    ['Other names', project.aliases?.join(' · ')],
    ['Purpose', project.purpose],
    ['Current build', project.current_state],
    ['Next steps', project.next_steps],
  ].filter(([, value]) => value);
  const ref = project.firmware_ref;
  if (!rows.length && !ref) return '';
  const link = ref && project.firmware_url?.startsWith('https://github.com/')
    ? `<dt>Program on GitHub</dt><dd><a href="${esc(project.firmware_url)}" target="_blank" rel="noopener noreferrer">${esc([ref.repository, ref.folder].filter(Boolean).join('/'))} · ${esc(ref.revision.slice(0, 10))}</a>
      <small>This version can differ from the saved code and the program on the board.</small></dd>` : '';
  return `<section class="project-profile"><h2>Project summary</h2><dl>
    ${rows.map(([label, value]) => `<dt>${label}</dt><dd>${esc(value)}</dd>`).join('')}
    ${link}</dl></section><h2 class="plan-title">Project notes</h2>`;
}

export function profileDraft(project) {
  return {
    aliases: project?.aliases?.join('\n') || '',
    purpose: project?.purpose || '',
    current_state: project?.current_state || '',
    next_steps: project?.next_steps || '',
    repository: project?.firmware_ref?.repository || '',
    folder: project?.firmware_ref?.folder || '',
    revision: project?.firmware_ref?.revision || '',
  };
}

export function profilePayload(draft) {
  const repository = draft.repository.trim();
  const folder = draft.folder.trim();
  const revision = draft.revision.trim();
  return {
    aliases: draft.aliases.split('\n').map(s => s.trim()).filter(Boolean),
    purpose: draft.purpose.trim(),
    current_state: draft.current_state.trim(),
    next_steps: draft.next_steps.trim(),
    firmware_ref: repository || folder || revision ? {repository, folder, revision} : null,
  };
}

export function profileErrors(draft) {
  const errors = {};
  const ref = profilePayload(draft).firmware_ref;
  if (ref) {
    if (!/^[a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+$/i.test(ref.repository) || /\/\.{1,2}$/.test(ref.repository))
      errors.repository = 'Enter the GitHub owner and repository, for example owner/project.';
    if (ref.folder && (ref.folder.includes('\\') || ref.folder.split('/').some(s => !s || s === '.' || s === '..')))
      errors.folder = 'Enter a folder inside the repository.';
    if (!/^[0-9a-f]{40}$/i.test(ref.revision)) errors.revision = 'Enter the full 40-character commit ID.';
  }
  return errors;
}

export function profileFields(d, input, area) {
  return `${area('aliases', 'Other names', d.aliases, 'One name per line', 2)}
    ${area('purpose', 'Purpose', d.purpose, 'What do you want to achieve?', 2)}
    ${area('current_state', 'Current build', d.current_state, 'What have you built and tested?', 3)}
    ${area('next_steps', 'Next steps', d.next_steps, 'What remains to do?', 2)}
    ${input('repository', 'GitHub repository', d.repository, 'owner/project', 'Leave all three fields empty to omit the link.')}
    ${input('folder', 'Folder', d.folder, 'Optional', 'Leave this empty if the code is at the top level.')}
    ${input('revision', 'Commit ID', d.revision, '40 characters', 'This ID selects a specific version of the code.')}`;
}
