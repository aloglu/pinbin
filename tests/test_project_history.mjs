import assert from 'node:assert/strict';
import { projectHistory } from '../app/static/js/components/project-history.js';

assert.equal(projectHistory([]), '');
assert.equal(projectHistory(undefined), '');
const first = {title:'First test', observation:'<img>', source:'<script>', recorded_at:'2026-01-01T10:00:00Z'};
const events = [first, {...first, title:'Later test', variant_name:'<Desk>', change:'Swap', reason:'Loose',
  result:'Works', suspected_cause:'<wire>'}];
const html = projectHistory(events);
assert.ok(html.indexOf('Later test') < html.indexOf('First test'));
assert.equal(events[0], first);
assert.equal(html.match(/<details open>/g).length, 1);
assert.equal(html.match(/Possible cause/g).length, 1);
assert.match(html, /Recorded 2026-01-01 · &lt;Desk&gt;/);
assert.doesNotMatch(html, /<img>|<script>|<Desk>|<wire>|undefined/);
