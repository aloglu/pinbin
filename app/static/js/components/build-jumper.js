import { esc, projectById } from '../state.js';
import { conductors } from '../circuit.js';
import { resolveProjectItem } from '../rules.js';
import { jumperKey, pairedEnds, bindColour, colourPicker, mountPair, meterHelp, pairHtml } from './jumper.js';

export function connectJumper(root) {
  const {project, net, group} = root.dataset;
  const proj = projectById(project);
  const saved = proj?.nets.find(n=>n.id===net);
  if (!saved || saved.suggested) return;
  const wire = conductors(saved)[Number(group)];
  if (!wire || wire.length < 2) return;
  const ends = pairedEnds(wire.map(([ref,pin])=>({ref,pin,item:resolveProjectItem(proj,ref)?.src})));
  const shared = wire.length>2 ? '<p>One colour applies to all stops on this connection.</p>' : '';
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
  root.innerHTML = colourPicker() + shared + illustration +
    `<details><summary>Test a loose jumper wire</summary>
      <p>Disconnect all power. Use this example only for a loose wire with a pin and a socket.</p>
      ${meterHelp}
      <p>Check that the plugs fit tightly. Make sure no bare metal touches another pin.</p>
    </details>`;
  bindColour(root,jumperKey(project,net,wire));
  if (ends) return mountPair(root,ends.map(e=>e.contact));
}
