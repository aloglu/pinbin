// The browser tests in parts, so that several computers can run them at the same time. Each test is in exactly one part.

// Seconds that each test took on 25 December 2026. They only make the parts equally long: a wrong or missing number costs time, never a test
const SECONDS = {
  'organizers with drawers': 53, 'parts and the list': 40, 'rows that open': 39, 'ways through Pinbin': 32, 'Settings and the usual ways': 31, 'any way': 25,
  'a link for somebody else': 25, 'the sign-in with a passkey': 20, 'audit of parts': 20, 'project pages': 17, 'parts that are copied from photos': 17,
  'addresses, and loading the page': 17, 'the model stays light': 16, 'the picture follows the hand': 16, 'what the agent adds': 15,
  'find a resistor and the holes of a breadboard': 14, 'audit of projects': 12, 'project steps': 10, 'the history of everything': 10, drafts: 9, 'parts that come in families': 6,
};
const seconds = name => SECONDS[Object.keys(SECONDS).find(k => name.startsWith(k))] ?? 25;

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
