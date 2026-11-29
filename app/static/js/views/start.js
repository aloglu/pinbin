// "Start here": the first steps for a new user, and a first project (blink an LED) built from their own parts.
// The plan comes from the server (app/start_project.py); this view only shows it.
import { state, esc, appHref, isGuest } from '../state.js';
import { api } from '../api.js';

const SAFETY_TERMS = [
  ['short-circuit', 'Short circuit', 'what happens when power touches GND, and how to prevent it.'],
  ['polarity', 'Polarity', 'why some parts work only one way round.'],
  ['ground', 'Common ground', 'why every part needs a wire to GND.'],
  ['current-limiting-resistor', 'Current-limiting resistor', 'why an LED always needs a resistor.'],
  ['lipo-battery', 'Li-Po battery', 'how to handle a soft battery safely.'],
];

export async function loadStartPlan(renderFn) {
  const st = state.start;
  if (st.loading) return;
  st.loading = true;
  try {
    st.plan = await api.getStartPlan();
    st.error = '';
  } catch (err) {
    st.error = err.message || String(err);
  } finally {
    st.loading = false;
    st.loaded = true;
    renderFn();
  }
}

export async function createStartProject(renderFn, reloadFn, goFn) {
  const st = state.start;
  if (st.busy) return;
  st.busy = true;
  renderFn();
  try {
    const res = await api.createStartProject();
    st.loaded = false;
    await reloadFn();
    if (res.created) goFn(`/projects/${encodeURIComponent(res.slug)}/build`);
  } catch (err) {
    st.error = err.message || String(err);
  } finally {
    st.busy = false;
    renderFn();
  }
}

function planHtml(plan, guest) {
  if (!plan) return '<p class="faint">Pinbin is reading your parts…</p>';
  if (!plan.ok) {
    if (plan.problem === 'board_data') {
      return `<p>Pinbin cannot plan the project yet. The data of <b>${esc(plan.board)}</b> does not have: ${esc(
        plan.missing.join(', ')
      )}. Ask your AI assistant to add it from the maker's page.</p>`;
    }
    const without = plan.boards_without_pins || [];
    return `<p>Pinbin needs a microcontroller board with a pin list in its data.</p>${
      without.length
        ? `<p>You have ${esc(without.join(', '))}, but the data has no pin list. Ask your AI assistant to add the pin list from the maker's official pinout page.</p>`
        : '<p>Add your board in the Inventory, then ask your AI assistant to add its pin list from the maker\'s page.</p>'
    }`;
  }
  return `<p>Pinbin uses <b>${esc(plan.board)}</b>. The LED goes on pin <b>${esc(plan.pin)}</b>, through a resistor of <b>${esc(
    String(plan.resistor_ohms)
  )} Ω</b>, to <b>${esc(plan.gnd)}</b>. The resistor keeps the current at 10 mA or less.</p>
    <ul class="start-parts">${plan.items
      .map((i) => `<li>${esc(i.name)} <span class="faint">${i.owned ? 'you have it' : 'goes on your shopping list'}</span></li>`)
      .join('')}</ul>
    ${
      guest
        ? ''
        : `<button type="button" class="btn ink" data-start-create ${state.start.busy ? 'disabled' : ''}>${
            state.start.busy ? 'Creating…' : 'Create my first project'
          }</button>`
    }`;
}

export function renderStartView() {
  const guest = isGuest();
  const st = state.start;
  return `<div class="screen full"><div class="work start">
    <div class="pagehead"><div class="ph-title"><h1>Start here</h1><span class="sub">Your first steps with Pinbin</span></div></div>

    <section class="start-sec">
      <h2>1. What Pinbin does</h2>
      <p>Pinbin keeps a list of your parts, plans your projects with safe wiring steps, and makes your shopping list. The Glossary explains each word in plain English. The Bench has pinouts and calculators.</p>
    </section>

    <section class="start-sec">
      <h2>2. Learn the safety basics first</h2>
      <p>Read these five words before you connect any wire:</p>
      <ul class="start-terms">${SAFETY_TERMS.map(
        ([id, name, why]) => `<li><a href="${appHref('/glossary')}" data-start-term="${esc(id)}">${esc(name)}</a>: ${esc(why)}</li>`
      ).join('')}</ul>
    </section>

    <section class="start-sec">
      <h2>3. Connect your AI assistant</h2>
      <p>Your AI assistant adds the facts of each part from the maker's page, and plans the wiring. Pinbin then checks the plan. ${
        guest ? '' : `Find the connection steps in <a href="${appHref('/settings')}">Settings</a>.`
      }</p>
    </section>

    <section class="start-sec">
      <h2>4. Your first project: blink an LED</h2>
      ${st.error ? `<p class="err">${esc(st.error)}</p>` : ''}
      ${planHtml(st.plan, guest)}
    </section>
  </div></div>`;
}
