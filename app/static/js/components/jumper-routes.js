// Display the existing Breadboard plan. Never assign a rail hole or infer
// a physical leg from a switch contact number.
import { breadboardOf, layoutBreadboard, stripOf, endText } from '../breadboard.js';
import { physicalNets } from '../circuit.js';
import { jumperKey } from './jumper.js';

function describeEnd(end, layout) {
  if (!end.row || end.bus) return endText(end);
  const pin = layout.holes.find(h => stripOf(h.row,h.col) === stripOf(end.row,end.col));
  return pin ? `${pin.ref} · ${pin.pin} (${endText(end)})` : endText(end);
}

export function jumperRoutes(project, items, ordered, net, group, wire) {
  const base = jumperKey(project.id, net.id, wire);
  const shared = wire.length > 2;
  const fallback = reason => ({
    reason,
    paths: shared ? wire.map(([ref,pin]) => ({
      label: ref + ' · ' + pin, key: base + ':stop:' + JSON.stringify([ref,pin])
    })) : [{key:base}],
  });
  const boards = items.filter(item=>item.facts?.kind === 'breadboard');
  const board = breadboardOf(boards);
  if (!boards.length) return fallback('');
  if (boards.length !== 1 || !board) return fallback('Check the breadboard size and the number of power rails.');
  if (project.circuit_findings?.some(f=>f.severity==='danger')) return fallback('Check the circuit warnings first.');
  const used = new Set(ordered.flatMap(n=>(n.conns || []).map(([ref])=>ref)));
  const parts = items.filter(i=>used.has(i.ref));
  if (parts.length !== used.size || parts.some(i=>!i.facts?.pins?.length ||
      (i.facts.kind==='button' && i.facts.pins.length===2))) {
    return fallback('The part records do not identify all physical pins.');
  }
  const layout = layoutBreadboard(items,ordered,board);
  if (!layout.ok || layout.problems.length) return fallback('Check the pin data and the Breadboard view.');
  const section = physicalNets([net])[group]?.section;
  const id = section ? JSON.stringify([net.id,section]) : net.id;
  const routes = layout.wires.filter(w=>w.net===id);
  if (!routes.length || wire.some(([,pin])=>!pin)) return fallback('Check the pin names.');
  const paths = routes.map(({from,to}) => {
    const label = describeEnd(from,layout) + ' → ' + describeEnd(to,layout);
    const key = routes.length===1 && !shared ? base : base + ':path:' + JSON.stringify([from,to]);
    return {from,to,label,key};
  });
  return {paths,board,reason:''};
}
