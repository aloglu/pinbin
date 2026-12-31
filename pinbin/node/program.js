// Parse text only. No compiler, file access, preprocessing or execution of a sketch.
import { parser } from '@lezer/cpp';
import { bare } from '../static/js/engine/project.js';

export function programError(code) {
  const text = bare(code);
  for (const name of ['setup', 'loop']) {
    const defs = text.match(new RegExp('\\bvoid\\s+' + name + '\\s*\\(\\s*(?:void\\s*)?\\)\\s*\\{', 'g'));
    if (defs?.length !== 1) return 'Use one complete Arduino program with setup and loop. Check the body of ' + name + '().';
  }
  let at;
  parser.parse(code).iterate({ enter(n) { if (n.type.isError) at ??= n.from; } });
  if (at !== undefined) return 'Pinbin cannot read the C++ near line ' + code.slice(0, at).split('\n').length + '. Check the syntax and compile the program for the chosen board.';
  return '';
}
