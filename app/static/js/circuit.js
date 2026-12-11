// A chain lists a path through parts. Adjacent pins of the same part mark
// the end of one conductor and the start of another. Never jumper that gap.
// Keep this convention in sync with app/circuit.py.
export function conductors(net) {
  const groups = [[]];
  for (const pair of net.conns || []) {
    const last = groups.at(-1).at(-1);
    if (net.chain && last && last[0] === pair[0]) groups.push([]);
    groups.at(-1).push(pair);
  }
  return groups;
}

export function physicalNets(nets) {
  return nets.flatMap((net) => {
    const groups = conductors(net);
    if (groups.length === 1) return [net];
    // Keep the project id for selection and progress. Distinct breadboard
    // conductors must not share a bus, a rail, or a verification key.
    return groups.map((conns, i) => ({ ...net, conns, section: i + 1 }));
  });
}
