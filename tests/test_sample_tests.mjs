import assert from 'node:assert/strict';
import { sampleTests } from '../app/static/js/components/sample-tests.js';

assert.equal(sampleTests({}),'');
const sample = {sample:'<img>', recorded_at:'2026-01-01', source:'<script>', orientation:'Back',
  conflicts:['continuity'], unmatched_pins:['<old>'], photo:'part', photo_current:false,
  contacts:[{leg:'A',position:'<top>'},{leg:'B'}],
  readings:[{first:'A',second:'B',state:'<open>',beep:false}]};
const html=sampleTests({sample_tests:[sample],image_path:'other.webp'});
assert.doesNotMatch(html,/<img|<script|<old>|<top>|<open>|other.webp/);
assert.match(html,/Tests disagree on meter readings/);
assert.match(html,/&lt;old&gt;/);
assert.match(html,/No beep/);
assert.match(html,/original photo is no longer available/);
assert.match(sampleTests({sample_tests:[{...sample,photo_current:true}],image_path:'linked.webp'}),/linked.webp/);
