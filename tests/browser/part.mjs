// The browser tests in parts, so that several computers can run them at the same time. Each test is in exactly one part.

// Seconds that each test took on a computer of GitHub on 26 December 2026. They only make the parts equally long: a wrong or missing number costs time, never a test
const SECONDS = {
  // These paint the 3D picture without a graphics chip, and use all of the computer. So they count for more than their time (211, 133, 116)
  'the model stays light, desktop': 290, 'the model stays light, phone': 200, 'the picture follows the hand, desktop': 180,
  'organizers with drawers, desktop': 133, 'organizers with drawers, phone': 74, 'Settings and the usual ways, desktop': 97, 'Settings and the usual ways': 54,
  'addresses, and loading the page, desktop': 87, 'addresses, and loading the page': 46, 'a link for somebody else, phone': 80, 'a link for somebody else': 60,
  'parts and the list': 88, 'rows that open': 65, 'ways through Pinbin': 53, 'parts that are copied from photos, desktop': 61, 'parts that are copied from photos': 15,
  'audit of parts': 42, 'the sign-in with a passkey': 40, 'any way': 39, 'project pages': 38, 'the picture follows the hand': 35, 'the history of everything': 33,
  'find a resistor and the holes of a breadboard': 31, 'what the agent adds': 28, 'audit of projects': 25, drafts: 24, 'project steps': 20,
  'parts that come in families, desktop': 25, 'parts that come in families': 8,
};
const seconds = name => SECONDS[Object.keys(SECONDS).find(k => name.startsWith(k))] ?? 40; // The first one that fits

// which: '3/10' is the third of ten parts. Nothing: all tests. The longest test goes first, always to the part with the least work
export function inPart(names, which) {
  if (!which) return names;
  const [, part, of] = (/^([1-9]\d*)\/([1-9]\d*)$/.exec(which) || []).map(Number);
  if (!of || part > of) throw Error(`PART is ${which}, but it must look like 3/10`);
  const work = Array(of).fill(0), mine = [];
  for (const name of [...names].sort((a, b) => seconds(b) - seconds(a))) {
    const i = work.indexOf(Math.min(...work));
    work[i] += seconds(name);
    if (i == part - 1) mine.push(name);
  }
  return mine;
}
