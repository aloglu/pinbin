import assert from 'node:assert/strict';
import { matchesProject, profileDraft, profileErrors, profilePayload, projectProfile } from '../app/static/js/components/project-profile.js';

const project = {name:'Desk prototype', aliases:['Kadran','Other'], purpose:'<script>', current_state:'Works',
  next_steps:'Inspect the wire.', firmware_ref:{repository:'owner/repo', folder:'clock', revision:'a'.repeat(40)}};
assert.ok(matchesProject(project, ' kADr '));
assert.ok(matchesProject(project, 'desk'));
assert.ok(!matchesProject(project, 'wire'));
assert.equal(projectProfile({}), '');
assert.doesNotMatch(projectProfile({...project, firmware_url:'javascript:alert()'}), /<script>|href/);
const draft = profileDraft(project);
const {name, ...fields} = project;
assert.deepEqual(profilePayload(draft), fields);
assert.deepEqual(profileErrors(draft), {});
assert.equal(profilePayload(profileDraft()).firmware_ref, null);
assert.deepEqual(Object.keys(profileErrors({...draft, repository:'x/..', folder:'../a', revision:'HEAD'})),
  ['repository', 'folder', 'revision']);
