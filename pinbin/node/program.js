// Parse text only. No compiler, file access, preprocessing or execution of a sketch.
import { parser } from '@lezer/cpp';
import { bare } from '../static/js/engine/pins.js';

function fault(code) {
  let first;
  parser.parse(code).iterate({ enter(n) {
    if (n.type.isError) first ??= n.from;
  } });
  return first;
}

// A sketch can define the entry points in different branches. Two definitions
// are exclusive only if they choose different arms of the same conditional.
function entries(text) {
  const defs = { setup: [], loop: [] }, arms = new Map();
  let conditional;
  for (const m of text.matchAll(/^[ \t]*#\s*(if(?:def|ndef)?|elif|else|endif)\b|\bvoid\s+(setup|loop)\s*\(\s*(?:void\s*)?\)\s*\{/gm)) {
    const [, directive, name] = m;
    if (name) {
      if (arms.size) conditional ??= m.index;
      if (defs[name].some(other => ![...arms].some(([id, arm]) => other.has(id) && other.get(id) != arm))) return { missing: name };
      defs[name].push(new Map(arms));
    } else if (directive.startsWith('if')) arms.set(m.index, 0);
    else if (arms.size) {
      const id = [...arms.keys()].at(-1);
      if (directive == 'endif') arms.delete(id);
      else arms.set(id, arms.get(id) + 1);
    }
  }
  return { missing: Object.keys(defs).find(n => !defs[n].length), conditional };
}

// Retry only a rejected sketch. Use the same grammar with simpler tokens at
// known parser gaps. Keep line breaks and never edit the actual program.
function retry(code, text) {
  const masked = code.split('');
  const hide = (at, count) => {
    for (let i = at; i < at + count; i++) if (masked[i] != '\n') masked[i] = ' ';
  };
  for (const m of text.matchAll(/~(?!\w+\s*\(\s*\)\s*\{)|\b__attribute__\s*\(\((?:[^()]|\([^()]*\))*\)\)|\b[A-Z_]\w*_ATTR\b/g)) {
    if (m[0] == '~') masked[m.index] = '!';
    else hide(m.index, m[0].length);
  }
  for (const m of text.matchAll(/\b(not|and|or)\b/g)) {
    const op = { not: '!  ', and: '&& ', or: '||' }[m[1]];
    masked.splice(m.index, op.length, ...op);
  }
  for (const m of text.matchAll(/\bif\s+([A-Z_][A-Z_0-9]*)\s*\(/g)) hide(m.index + m[0].indexOf(m[1]), m[1].length);
  // An inline method may have an extra semicolon after its body.
  parser.parse(code).iterate({ enter(n) {
    if (n.name == 'FunctionDefinition' && text[n.to - 1] == '}' && text[n.to] == ';') hide(n.to, 1);
  } });
  // Keep the surrounding string literals. A macro can expand to more text.
  for (const m of code.matchAll(/"\s*([A-Z_]\w*)\s*(?="|[,;)])/g)) {
    const at = m.index + m[0].indexOf(m[1]);
    if (text[at] == code[at]) hide(at, m[1].length);
  }
  return masked.join('');
}

// Some branches each open the same block, with one closing brace after
// #endif. Check two projections without guessing the target configuration.
function branch(code, text, first) {
  const lines = code.split('\n'), stack = [];
  let active = true;
  return text.split('\n').map((line, i) => {
    const directive = /^\s*#\s*(if(?:def|ndef)?|elif|else|endif)\b/.exec(line)?.[1];
    if (!directive) return active ? lines[i] : '';
    if (directive.startsWith('if')) {
      stack.push(active);
      active = active && first;
    } else if (directive == 'endif') active = stack.pop();
    else active = stack.at(-1) && !first && directive == 'else';
    return '';
  }).join('\n');
}

export function programCheck(source) {
  const code = source.replace(/\r\n?/g, '\n'), text = bare(code), line = at => code.slice(0, at).split('\n').length;
  const { missing, conditional } = entries(text);
  if (missing) return { error: 'Use one complete Arduino program with setup and loop. Check the body of ' + missing + '().' };
  let uncertain = fault(code);
  if (uncertain !== undefined) {
    const simple = retry(code, text), next = fault(simple);
    if (next !== undefined) {
      const choice = text.search(/^[ \t]*#\s*(else|elif)\b/m);
      if (choice < 0 || [true, false].some(first => fault(branch(simple, text, first)) !== undefined))
        return { error: 'Pinbin cannot read the C++ near line ' + line(next) + '. Check the syntax and compile the program for the chosen board.' };
      uncertain = choice;
    }
  }
  uncertain ??= conditional;
  return uncertain === undefined ? {} : { check: 'Check the program near line ' + line(uncertain) + '. Pinbin cannot check all of this code. Compile it for the chosen board.' };
}

export const programError = code => programCheck(code).error || '';
