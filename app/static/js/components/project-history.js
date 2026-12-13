import { esc } from '../state.js';

const fields = [
  ['observation', 'What happened'],
  ['change', 'What changed'],
  ['reason', 'Why'],
  ['result', 'Result'],
  ['suspected_cause', 'Possible cause'],
  ['source', 'Source'],
];

function eventDetails(event, latest) {
  const rows = fields.filter(([key]) => event[key]).map(([key, label]) =>
    `<dt>${label}</dt><dd>${esc(event[key])}</dd>`
  ).join('');
  return `<details${latest ? ' open' : ''}>
    <summary>${esc(event.title)}
      <small>Recorded ${esc(event.recorded_at.slice(0, 10))}${event.variant_name ? ' · ' + esc(event.variant_name) : ''}</small>
    </summary>
    <dl>${rows}</dl>
  </details>`;
}

export function projectHistory(history) {
  if (!history?.length) return '';
  return `<section class="project-history">
    <h2>Project history</h2>
    <p>These reports describe earlier tests. They do not clear safety checks.</p>
    ${[...history].reverse().map((event, i) => eventDetails(event, i === 0)).join('')}
  </section>`;
}
