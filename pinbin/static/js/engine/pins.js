// Both the browser and the server need pin uses, including in old plans.
// This only follows constant references. The server checks C++ syntax
// separately. Never evaluate the text or substitute names in the sketch.
export const bare = program => program.replace(/(\x22|\x27)(?:\\.|(?!\1)[^\\\n])*\1|\/\/[^\n]*|\/\*[^]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
const numeric = /^(?:A?\d+|0[xX][\da-fA-F]+|0[bB][01]+)[uUlL]*$/;
const numberOf = v => v.startsWith('A') ? v : String(Number(v.replace(/[uUlL]+$/, '')));
const modes = new Set(['INPUT', 'INPUT_PULLUP', 'INPUT_PULLDOWN', 'OUTPUT']);
const operations = new Set('pinMode digitalRead digitalWrite analogRead analogWrite attachInterrupt detachInterrupt tone noTone pulseIn pulseInLong shiftOut shiftIn ledcAttach ledcAttachPin'.split(' '));
const groups = { '(': ')', '[': ']', '{': '}' };
const split = (tokens, separator = ',') => {
  const list = [[]];
  for (const t of tokens) if (t.value == separator) list.push([]); else list.at(-1).push(t);
  return list;
};
function tokensOf(text) {
  const stack = [[]];
  for (const m of text.matchAll(/\w+|::|->|==|!=|\S/g)) {
    const value = m[0], t = { value, at: m.index };
    if (stack.length > 1 && stack.at(-2).at(-1).end == value) { stack.pop(); continue; }
    stack.at(-1).push(t);
    if (Object.hasOwn(groups, value) && stack.length < 64) {
      t.end = groups[value];
      t.items = [];
      stack.push(t.items);
    }
  }
  return stack[0];
}

const cache = new Map();
export function programPins(source = '') {
  if (cache.has(source)) return cache.get(source);
  const text = bare(source), numbers = new Map(), edits = [], uses = new Set(), calls = new Set(), unresolved = new Set();
  const define = (name, literal, global) => {
    const value = numberOf(literal.value);
    numbers.set(name, value);
    if (!edits.some(e => e.at == literal.at)) edits.push({ name, at: literal.at, end: literal.at + literal.value.length, global });
  };
  for (const m of text.matchAll(/^\s*#\s*define\s+(\w+)\s+(A?\d+)\s*$/gm))
    define(m[1], { value: m[2], at: m.index + m[0].lastIndexOf(m[2]) }, true);

  const tree = tokensOf(text.replace(/^[ \t]*#.*$/gm, m => ' '.repeat(m.length)));
  const functions = new Map(), fields = new Map(), objects = new Map(), methods = new Map(), instances = new Map();
  const nameOf = arg => arg.filter(t => /^\w+$/.test(t.value)).at(-1)?.value;
  // Keep the original positions for the breadboard's pin-number edits.
  // A count, array index or conditional test is never a pin argument.
  function declarations(tokens, env, global) {
    for (const statement of split(tokens, ';')) {
      const lastBody = statement.findLastIndex((t, i) => t.value == '{' && statement[i - 1]?.value == '(');
      const line = statement.slice(lastBody + 1);
      if (!line.length) continue;
      const type = line[0].value;
      if (type == 'enum') {
        const body = line.find(t => t.value == '{');
        for (const [key, eq, val, more] of split(body?.items || []))
          if (!more && eq?.value == '=' && numeric.test(val?.value)) define(key.value, val, global && line[1]?.value != 'class');
        continue;
      }
      if (['struct', 'class'].includes(type) && line[2]?.items) {
        const members = split(line[2].items, ';').filter(v => v.length > 1 && !v.some(t => t.items)).map(nameOf);
        const cls = line[1].value, parts = line[2].items, bodies = new Map();
        const ctor = parts.findIndex(t => t.value == cls);
        if (ctor >= 0 && parts[ctor + 1]?.items) {
          const params = split(parts[ctor + 1].items).map(nameOf);
          // Only follow direct constructor member initializers.
          members.length = 0;
          for (let i = ctor + 2; i < parts.length && parts[i].value != '{'; i++) {
            const init = parts[i + 1]?.items;
            if (init?.length == 1 && params.includes(init[0].value)) members[params.indexOf(init[0].value)] = parts[i].value;
          }
        }
        for (let i = 1; i < parts.length - 1; i++) if (parts[i].value == '(' && parts[i + 1].value == '{')
          bodies.set(parts[i - 1].value, parts[i + 1].items);
        methods.set(cls, bodies);
        fields.set(cls, members);
        continue;
      }
      const decl = line.findIndex(t => !/^(?:static|inline|constexpr|const|volatile|unsigned|signed|long|short|auto|byte|int|bool|char|size_t|u?int\d+_t)$/.test(t.value));
      const start = fields.has(type) ? 1 : decl;
      if (start < 1) continue;
      for (const [key, ...rest] of split(line.slice(start))) {
        if (!key) continue;
        const name = key.value, list = rest[0]?.value == '[';
        // All dimensions precede the initializer. No bound is a pin.
        let startValue = 0;
        while (rest[startValue]?.value == '[') startValue++;
        const expr = rest.slice(startValue);
        if (expr[0]?.value == '=') expr.shift();
        const group = expr[0]?.items;
        if (fields.has(type) && group) {
          const entries = list ? split(group).map(v => v[0]?.items || []) : [group];
          const props = new Map();
          for (const args of entries) split(args).forEach((v, i) => {
            const field = fields.get(type)[i];
            if (field) props.set(field, [...props.get(field) || [], v]);
          });
          instances.set(name, type);
          objects.set(name, props);
          continue;
        }
        if (!expr.length) continue;
        const val = group?.length == 1 ? group[0] : expr[0];
        if (!list && expr.length == 1 && numeric.test(val.value)) define(name, val, global);
        else env.set(name, list && group ? split(group) : [expr]);
      }
    }
  }

  const globals = new Map();
  declarations(tree, globals, true);
  for (let i = 1; i < tree.length - 1; i++) {
    if (tree[i].value == '(' && tree[i + 1].value == '{') {
      functions.set(tree[i - 1].value, { params: split(tree[i].items).map(nameOf), body: tree[i + 1].items });
    }
  }
  let budget = 30000;
  function resolve(expr, env, depth = 0) {
    if (!expr.length || depth > 12 || --budget < 0) return [null];
    const [first, second, third] = expr, name = first.value;
    const follow = v => resolve(v, env, depth + 1);
    const q = expr.findIndex(t => t.value == '?'), colon = expr.findIndex(t => t.value == ':');
    if (q >= 0 && colon > q) return [...follow(expr.slice(q + 1, colon)), ...follow(expr.slice(colon + 1))];
    if (first.value == '(' && expr.length == 2 && /^(byte|int|uint\d+_t)$/.test(first.items?.[0]?.value)) return follow([second]);
    if (expr.length == 1 && first.value == '(') return follow(first.items || []);
    if (second?.value == '(' && /^(digitalPinToInterrupt|byte|int|uint\d+_t)$/.test(name)) return follow(second.items || []);
    if (second?.value == '::' && third) return follow(expr.slice(2));
    if (second?.value == '.' || second?.value == '->') {
      const obj = objects.get(name) || objects.get(env.get(name)?.[0]?.[0]?.value);
      return obj?.get(third?.value)?.flatMap(follow) || [null];
    }
    if (second && second.value != '[') return [null];
    const values = env.get(name);
    if (values) {
      // A fixed index selects one item. For a variable index, follow
      // every possible item in that dimension, including nested rows.
      const select = (items, level) => {
        if (level > 12 || budget < items.length) { budget = -1; return [null]; }
        if (level == expr.length) return items.flatMap(follow);
        const subscript = expr[level], index = subscript.items;
        if (subscript.value != '[') return [null];
        budget -= items.length;
        if (index?.length == 1 && /^\d/.test(index[0].value) && numeric.test(index[0].value))
          items = [items[+numberOf(index[0].value)] || []];
        return items.flatMap(row => row.length == 1 && row[0].value == '{'
          ? select(split(row[0].items), level + 1)
          : level + 1 == expr.length ? follow(row) : [null]);
      };
      return select(values, 1);
    }
    if (numbers.has(name) || name == 'LED_BUILTIN' || modes.has(name)) return [name];
    if (numeric.test(name)) return [numberOf(name)];
    return [null];
  }
  function visit(tokens, env, depth) {
    if (depth > 16 || budget < 0) { unresolved.add('nested calls'); return; }
    if (depth) declarations(tokens, env, false);
    for (let i = 0; i < tokens.length; i++) {
      if (--budget < 0) { unresolved.add('complex code'); return; }
      const t = tokens[i], op = tokens[i - 1]?.value;
      if (!t.items) continue;
      if (t.value == '{' && ['class', 'struct'].includes(tokens[i - 2]?.value)) continue;
      if (t.value == '{' && tokens[i - 1]?.value == '(' && functions.has(tokens[i - 2]?.value)) continue;
      if (t.value != '(') { if (t.value == '{') visit(t.items, new Map(env), depth + 1); continue; }
      if (tokens[i + 1]?.value == '{' && functions.has(op)) continue;
      if (op == 'for') {
        const [variable, range] = split(t.items, ':');
        if (range) {
          const scope = new Map(env);
          scope.set(nameOf(variable), [range]);
          const body = tokens[i + 1];
          if (body?.value == '{') { visit(body.items, scope, depth + 1); i++; }
          else {
            let end = i + 1;
            while (end < tokens.length && tokens[end].value != ';') end++;
            visit(tokens.slice(i + 1, end), scope, depth + 1);
            i = end;
          }
          continue;
        }
      }
      const args = split(t.items);
      const owner = tokens[i - 2]?.value == '.' && tokens[i - 3]?.value;
      const body = owner && methods.get(instances.get(owner))?.get(op);
      if (body) visit(body, new Map([...globals, ...objects.get(owner)]), depth + 1);
      else if (operations.has(op) || op == 'attach' && /\bServo\b/.test(text)) {
        for (const arg of args.slice(0, /^shift/.test(op) ? 2 : 1)) {
          for (const name of resolve(arg, env)) {
            if (!name) { unresolved.add(op); continue; }
            if (name == 'LED_BUILTIN') continue;
            uses.add(name);
            if (op == 'pinMode') {
              for (const mode of resolve(args[1] || [], env)) {
                if (!modes.has(mode) && mode != '1' && mode != '0') unresolved.add(op);
                calls.add('pinMode(' + name + ', ' + (mode || '?') + ');');
              }
            } else calls.add(op + '(' + name + ');');
          }
        }
      } else if (functions.has(op)) {
        const fn = functions.get(op), scope = new Map(globals);
        fn.params.forEach((param, j) => {
          if (budget < 0) return;
          if (param) scope.set(param, resolve(args[j] || [], env).map(value => [{ value: value || '?' }]));
        });
        visit(fn.body, scope, depth + 1);
      }
      visit(t.items, new Map(env), depth + 1);
    }
  }
  visit(tree, globals, 0);
  for (const name of ['setup', 'loop']) if (functions.has(name)) visit(functions.get(name).body, new Map(globals), 1);
  const result = { numbers, edits, uses, unresolved, calls: [...calls].join('\n') };
  if (cache.size >= 8) cache.delete(cache.keys().next().value);
  cache.set(source, result);
  return result;
}

export function assignPins(code, pin, numOf) {
  const { edits } = programPins(code);
  for (const { name, at, end } of [...edits].sort((a, b) => b.at - a.at)) {
    if (pin?.[name]) code = code.slice(0, at) + numOf(name) + code.slice(end);
  }
  return code;
}
