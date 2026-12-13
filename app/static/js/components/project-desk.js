// Explore the saved design without changing build progress or proposing new wires.
import { state, esc, isGuest, projectHref, phPart, plainWarningText, sevGlyph, sv } from '../state.js';
import { physicalNets } from '../circuit.js';
import { resolveProjectItem } from '../rules.js';
import { pairedEnds } from './jumper.js';
import { modelContact } from './catalog.js';
import { modelPreview, wireStop } from './part-model.js';

export function savedConnections(project) {
  return physicalNets((project.nets || []).filter(net => !net.suggested)).map(net => ({
    ...net,
    title: (net.name || 'Wire') + (net.section ? ' · ' + net.section : ''),
  }));
}

function partArt(part) {
  if (!part.src?.image_path && part.src) {
    const preview = modelPreview(part.src, !part.owned);
    if (preview) return preview;
  }
  return phPart(part.src || part);
}

export function projectParts(project, compact = false) {
  // Match the parts counted in the project summary, including common parts.
  const items = (project.items || []).filter(item =>
    !item.variant_id || item.variant_id === project.selected_variant_id);
  const parts = (compact ? items.slice(0, 3) : items)
    .map(item => resolveProjectItem(project, item.ref)).filter(Boolean);
  if (compact) {
    return `<div class="project-samples" aria-hidden="true">${parts.map(partArt).join('')}</div>`;
  }
  if (!parts.length) return '<p class="dim">No parts in this project yet.</p>';
  return `<div class="desk-parts">${parts.map(part => `
    <button type="button" data-sel="node:${esc(part.ref)}">
      <span class="desk-art">${partArt(part)}</span>
      <span class="desk-label">${esc(part.ref)} · ${part.owned ? 'Owned' : 'To buy'}</span>
      <b>${esc(part.displayName)}</b>
    </button>`).join('')}</div>`;
}

export function traceStops(project, net) {
  const stops = net.conns || [];
  const pair = pairedEnds(stops.map(([ref, pin]) => ({ ref, pin, item: resolveProjectItem(project, ref)?.src })));
  const details = `<button type="button" class="btn" data-sel="net:${esc(net.id)}">Wire details</button>`;
  if (pair) {
    return `<p class="trace-pins">${stops.map(([ref, pin]) => esc(ref + ' · ' + pin)).join(' — ')}</p>
      <build-jumper data-project="${esc(project.id)}" data-net="${esc(net.id)}" data-group="${(net.section || 1) - 1}"></build-jumper>${details}`;
  }
  return `<div class="trace-stops">${stops.map(([ref, pin]) => {
    const part = resolveProjectItem(project, ref);
    const stop = wireStop(part, ref, pin, false);
    return `<div class="trace-end">${part && !modelContact(part.src, pin) ? `<div class="trace-art">${partArt(part)}</div>` : ''}${stop}</div>`;
  }).join('')}</div>
  ${details}`;
}

export function mountTrace(root, project) {
  const nets = savedConnections(project);
  const picker = root.querySelector('select');
  const output = root.querySelector('.trace-output');
  // A stock or check update can rebuild the page. Keep the same section of the wire.
  const previous = state.traceSelection.get(project.id);
  const selected = state.sel?.startsWith('net:') ? state.sel.slice(4) : previous?.id;
  const match = nets.findIndex(net => net.id === selected && net.section === previous?.section);
  picker.selectedIndex = match >= 0 ? match : Math.max(0, nets.findIndex(net => net.id === selected));
  const draw = () => {
    const following = output.querySelector('.sel[data-sel]');
    const net = nets[picker.selectedIndex];
    state.traceSelection.set(project.id, {id: net.id, section: net.section});
    output.innerHTML = traceStops(project, net);
    if (following) output.querySelector('[data-sel]').click();
    root.querySelector('output').textContent = (picker.selectedIndex + 1) + ' / ' + nets.length;
  };
  picker.onchange = draw;
  root.querySelectorAll('[data-cycle]').forEach(button => {
    button.onclick = () => {
      picker.selectedIndex = (picker.selectedIndex + Number(button.dataset.cycle) + nets.length) % nets.length;
      draw();
    };
  });
  draw();
}

function trace(project) {
  const nets = savedConnections(project);
  if (!nets.length) return '<p class="dim">No saved wires yet.</p>';
  return `<project-trace data-project="${esc(project.id)}">
    <div class="trace-toolbar">
      <select aria-label="Saved connection">${nets.map(net => `<option>${esc(net.title)}</option>`).join('')}</select>
      <output></output>
      ${nets.length > 1 ? [-1, 1].map(n => `<button class="btn" type="button" data-cycle="${n}" aria-label="${n < 0 ? 'Previous' : 'Next'} wire">
        ${sv(n < 0 ? '<path d="M15 5l-7 7 7 7"/>' : '<path d="M9 5l7 7-7 7"/>')}</button>`).join('') : ''}
    </div>
    <div class="trace-output" aria-live="polite"></div>
    <p class="dim">This view shows saved pin labels. Use the build guide for the order of work.</p>
  </project-trace>`;
}

function nextAction(project, next) {
  if (next.act) return `<button type="button" class="btn ink" data-sel="${esc(next.act)}">Review check</button>`;
  if (next.href) return `<a href="${esc(next.href)}" class="btn ink">Open shopping</a>`;
  const missing = project.readiness?.to_buy_count || project.readiness?.shortages?.length;
  if (!missing && !project.nets?.length && !isGuest() && !project.archived) {
    return `<a class="btn ink" href="${projectHref(project, 'edit')}">Edit project</a>`;
  }
  if (missing || !project.nets?.length) {
    return '<button type="button" class="btn ink" data-view="list">Review parts</button>';
  }
  return '<button type="button" class="btn ink" data-view="build">Open build guide</button>';
}

export function projectDesk(project, next, checks) {
  const variant = project.variants?.find(v => v.id === project.selected_variant_id);
  return `${variant ? `<p class="desk-variant">Parts for ${esc(variant.name)}. All versions share the same wiring.</p>` : ''}
  <div class="project-desk">
    <div class="desk-context">
    <section class="desk-start">
      <div class="desk-label">Next step</div>
      <h2>${esc(next.t)}</h2>
      <p>${esc(next.s)}</p>
      ${nextAction(project, next)}
      ${project.current_state ? `<div class="desk-note"><div class="desk-label">Current build</div><p>${esc(project.current_state)}</p></div>` : ''}
      ${project.next_steps ? `<div class="desk-note"><div class="desk-label">Your plan</div><p>${esc(project.next_steps)}</p></div>` : ''}
    </section>
    <section class="desk-checks">
      <h2>Open checks <small>${checks.length}</small></h2>
      ${checks.map(w => `<button type="button" data-sel="warn:${esc(w.id)}">
        <span class="sev ${esc(w.sev)}">${sevGlyph(w.sev)}</span>${esc(plainWarningText(w.t))}
      </button>`).join('') || '<p class="dim">No open checks. Inspect the circuit before you connect power.</p>'}
    </section>
    </div>
    <div class="desk-visuals">
    <section class="desk-trace"><h2>Trace a wire</h2>${trace(project)}</section>
    <section class="desk-inspect">
      <h2>Inspect a part</h2>${projectParts(project)}
    </section>
    </div>
  </div>`;
}
