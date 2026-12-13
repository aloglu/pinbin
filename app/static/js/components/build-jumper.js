import { esc, projectById } from '../state.js';
import { conductors } from '../circuit.js';
import { orderedBuildNets } from '../build-guide.js';
import { COLS, stripOf } from '../breadboard.js';
import { resolveProjectItem } from '../rules.js';
import { pairedEnds, bindColour, colourPicker, mountPair, meterHelp, pairHtml } from './jumper.js';
import { jumperRoutes } from './jumper-routes.js';
import { modelButton } from './part-model.js';
import { modelFor } from './catalog.js';

function buttonExample(part) {
  const sample = modelFor(part.src)?.family === 'button';
  return `<section class="leg-note">
    <strong>${esc(part.ref)} · Button contacts</strong>
    <p>Contact numbers do not tell you which legs to use.</p>
    ${part.project_notes ? `<p><b>Project note</b> · ${esc(part.project_notes)}</p>` : ''}
    ${sample ? `<div class="leg-sample">
      <svg viewBox="0 0 124 118" role="img" aria-label="Sample underside. Leg 1 at top left and leg 4 at bottom right.">
        <rect x="18" y="12" width="88" height="94" rx="12" fill="#343638"/>
        <path stroke="#b09b69" stroke-width="9" d="M5 41H21M5 77H21M103 41H119M103 77H119"/>
        <g fill="white" text-anchor="middle" font-family="monospace" font-size="16">
          <text x="62" y="32">SX</text><text x="62" y="98">27</text>
          <text x="31" y="46">1</text><text x="93" y="82">4</text>
        </g>
      </svg>
      <div><b>Sample · Underside</b>
      <p>On this sample, legs 1 and 2 form one pair. Legs 3 and 4 form the other. A press joins the pairs.</p>
      ${modelButton(part.src,!part.owned,part.ref)}</div>
    </div><p>Use the legs you tested in Prep. Your button can differ.</p>` : ''}
  </section>`;
}

// Show only the rows that contain jumper ends. A rail has no assigned hole.
function holeDetail(path) {
  const holes = [path.from,path.to].filter(end=>end?.row);
  if (!holes.length) return '';
  const rows = [...new Set(holes.map(end=>end.row))];
  const strips = new Set(holes.filter(end=>end.bus).map(end=>stripOf(end.row,end.col)));
  return `<div class="hole-detail">
    <small>Jumper holes · Match the letters and numbers on your breadboard.</small>
    ${rows.map(row=>`<div class="hole-row"><b>${row}</b>${COLS.map(col=>{
      const hit = holes.some(end=>end.row===row && end.col===col);
      const linked = strips.has(stripOf(row,col));
      return `<span${linked ? ' class="bus-hole"' : ''}${hit ? ` data-hole="${row}${col}"` : ''}>${col}</span>`;
    }).join('')}</div>`).join('')}
    ${strips.size ? '<small>The line joins five holes inside the board. The rings mark the ends of this jumper.</small>' : ''}
  </div>`;
}

function bindPaths(root, plan, ground) {
  const {paths,reason,board} = plan;
  const many = paths.length>1;
  const stopsOnly = many && !board;
  const intro = stopsOnly ? 'Each stop has its own colour. The list does not show a physical route.'
    : board ? 'Use these positions only if your parts match the Breadboard view.' : '';
  const rail = paths.some(p=>p.to?.rail || p.from?.rail);
  const title = ground ? 'Shared ground (GND)' : 'Shared connection';
  const common = ground ? 'These stops share one ground path.' : 'These stops connect to each other.';
  const panel = root.querySelector('.jumper-paths');
  panel.innerHTML = `${many ? `<b>${title}</b><p>${common}</p>` : ''}
    ${reason ? `<p>No hole positions. ${esc(reason)}</p>` : ''}
    ${intro ? `<p>${intro}</p>` : ''}
    ${rail ? '<p>Check that the rail is continuous. The plan does not specify a rail hole.</p>' : ''}
    ${many ? `<div class="path-list">${paths.map(path=>
      `<button type="button" aria-pressed="false"><i></i>${esc(path.label)}</button>`).join('')}</div>` : ''}
    ${paths.map(path=>`<section class="path-detail" hidden>
      ${!many && path.label ? `<b>${esc(path.label)}</b>` : ''}
      ${holeDetail(path)}
      ${colourPicker()}
    </section>`).join('')}`;
  const buttons = [...panel.querySelectorAll('.path-list button')];
  const sections = [...panel.querySelectorAll('.path-detail')];
  const activate = index => {
    sections.forEach((section,i)=>section.hidden=i!==index);
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    for (const prop of ['--wire','--edge','--pattern']) {
      root.style.setProperty(prop,sections[index].style.getPropertyValue(prop));
    }
  };
  sections.forEach((section,i)=>{
    bindColour(section,paths[i].key);
    const select = section.querySelector('select');
    const sync = ()=>{
      if (!many) return;
      const button = buttons[i];
      button.style.setProperty('--wire',section.style.getPropertyValue('--wire'));
      button.style.setProperty('--edge',section.style.getPropertyValue('--edge'));
      button.setAttribute('aria-label',paths[i].label+' · '+(select.value || 'Colour not set'));
    };
    sync();
    if (many) buttons[i].onclick=()=>activate(i);
    select.addEventListener('change',()=>{sync(); activate(i);});
  });
  activate(0);
}

export function connectJumper(root) {
  const {project, net, group} = root.dataset;
  const proj = projectById(project);
  const saved = proj?.nets.find(n=>n.id===net);
  if (!saved || saved.suggested) return;
  const wire = conductors(saved)[Number(group)];
  if (!wire || wire.length < 2) return;
  const items = proj.items.map(it=>resolveProjectItem(proj,it.ref)).filter(Boolean);
  const parts = new Map(items.map(item=>[item.ref,item]));
  const plan = jumperRoutes(proj,items,orderedBuildNets(proj),saved,Number(group),wire);
  const ends = plan.paths.length===1 && pairedEnds(wire.map(([ref,pin])=>({ref,pin,item:parts.get(ref)?.src})));
  const buttons = items.filter(item=>item.facts?.kind==='button' && wire.some(([ref])=>ref===item.ref));
  let illustration = '';
  if (ends) {
    const [board,screen] = ends;
    const label = ({contact})=>esc(contact.labels[contact.index]);
    const name = end=>esc(end.ref+' · '+end.contact.model.title);
    const [,role,explanation] = screen.contact.model.contacts[screen.contact.index];
    illustration = `<figure class="jumper-pair">
      ${pairHtml(label(board),label(screen),name(board),name(screen))}
      </figure><p><b>${esc(role)}.</b> ${esc(explanation)} Check the labels on your parts.</p>`;
  }
  root.innerHTML = '<div class="jumper-paths"></div>' + illustration + buttons.map(buttonExample).join('') +
    `<details><summary>Test a loose jumper wire</summary>
      <p>Disconnect all power. Use this example only for a loose wire with a pin and a socket.</p>
      ${meterHelp}
      <p>Check that the plugs fit tightly. Make sure no bare metal touches another pin.</p>
    </details>`;
  bindPaths(root,plan,saved.kind==='gnd');
  if (ends) return mountPair(root,ends.map(e=>e.contact));
}
