import { apiUrl, esc } from '../state.js';

const differences = {continuity:'meter readings', position:'leg positions', leg:'leg labels', pin:'pin links'};

function testDetail(part, test) {
  const pairs = new Map();
  for (const reading of test.readings) {
    const legs = [reading.first, reading.second].sort();
    const key = JSON.stringify(legs);
    if (!pairs.has(key)) pairs.set(key, {legs, results:[]});
    pairs.get(key).results.push(reading);
  }
  const conflicts = test.conflicts.map(key=>differences[key]).join(', ');
  const missing = test.unmatched_pins;
  const image = test.photo === 'part' ? part.image_path : part.pinout_image_path;
  const photo = !test.photo ? '' : test.photo_current && image
    ? `<img alt="Photo for this test" loading="lazy" src="${esc(apiUrl('/images/'+encodeURIComponent(image)))}">`
    : '<p>The original photo is no longer available.</p>';
  return `<details>
    <summary>${esc(test.sample)}<small>Recorded ${esc(test.recorded_at.slice(0,10))} · ${test.readings.length} ${test.readings.length===1?'reading':'readings'}</small></summary>
    ${conflicts ? `<p class="sample-alert">Tests disagree on ${esc(conflicts)}. Check the original results before you use them.</p>` : ''}
    ${missing.length ? `<p class="sample-alert">The part no longer lists these pins. Check ${esc(missing.join(', '))}.</p>` : ''}
    <p>${esc(test.source)}</p><p>${esc(test.orientation)}</p>${photo}
    <table><caption>Physical legs</caption>
    <thead><tr><th>Leg</th><th>Position</th><th>Map pin</th></tr></thead>
    <tbody>${test.contacts.map(c=>`<tr><th scope="row">${esc(c.leg)}</th><td>${esc(c.position || 'Unknown')}</td><td>${esc(c.pin || 'Unknown')}</td></tr>`).join('')}</tbody></table>
    <table><caption>Continuity test</caption>
    <thead><tr><th>Legs</th><th>Meter results</th></tr></thead>
    <tbody>${[...pairs.values()].map(({legs,results})=>`<tr><th scope="row">${esc(legs.join(' + '))}</th>
      <td>${results.map(r=>`<div>${esc(r.state)} · <b>${r.beep?'Beep':'No beep'}</b></div>`).join('')}</td></tr>`).join('')}</tbody></table>
  </details>`;
}

export function sampleTests(part) {
  const tests = part?.sample_tests;
  if (!tests?.length) return '';
  const review = tests.some(t=>t.conflicts.length || t.unmatched_pins.length);
  return `<section class="sec sample-tests"><h3>Tests on individual parts</h3>
    <p>Each test applies only to the copy named below. It does not confirm the specifications or clear any warnings.</p>
    ${review ? '<p class="sample-alert">Check the test differences before you use these results.</p>' : ''}
    ${[...tests].reverse().map(t=>testDetail(part,t)).join('')}
  </section>`;
}
