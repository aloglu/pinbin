import { jobOf } from '../static/js/engine/project.js';
import { FIT } from '../static/js/engine/fit.js';
// Is the data of a project on a board for solder complete and plain? The layout has its own check, wrong() in solder-project.js.
import { COLORS, P } from '../static/js/engine/core.js';
import { isBoard, offPadsOf, padsOf } from '../static/js/engine/solder-fit.js';
import { SRC } from '../static/js/engine/sources.js';
import { KEY, NET, asker, isL, isN, isO, isT } from './asker.js';

const THING = ['part', 'name', 'me', 'for', 'by', 'helps', 'tag', 'n', 'test', 'plug', 'in', 'on', 'under', 'edge', 'beside', 'board', 'legs'], POWER = /^\d+V\d*$/; // 5V and 3V3
const fitFor = o => o.beside ? offPadsOf(o.part) : padsOf(o.part);
const legNames = (o, f) => f.row ? (o.legs !== undefined && Number.isInteger(o.n) ? Array.from({ length: o.n }, (_, i) => String(i + 1)) : []) : (f.legs || []).map(l => l[0]);

export function wrongSolder(d) {
  const ask = asker(d.name || d.id), t = d.with, texts = (o, l, at) => { for (const [k, n] of l) ask(o[k] === undefined || isT(o[k], n), `${at}${k} must be text with at most ${n} characters`); };
  ask(d.code === undefined || isT(d.code, 40000), 'code must be text');
  const multi = d.boards !== undefined;
  if (multi && ask(isO(d.boards) && Object.keys(d.boards).length >= 2 && Object.keys(d.boards).length <= 4, 'boards must name 2 to 4 boards for solder')) {
    const bNames = [];
    for (const [bid, b] of Object.entries(d.boards)) {
      const at = `boards.${bid}: `;
      ask(KEY.test(bid) && bid.length > 1 && bid != 'all' && !t[bid], at + 'use small letters and numbers for the name, from 2 to 12, and not "all" or a thing in with');
      if (!ask(isO(b), at + 'must give part and name')) continue;
      ask.only(b, ['part', 'name'], at);
      ask(isBoard(b.part), at + `part must be a board for solder, not ${b.part}`);
      ask(isT(b.name, 30), at + 'name must be text with at most 30 characters');
      if (typeof b.name == 'string') bNames.push(b.name.toLowerCase());
    }
    ask(new Set(bNames).size == bNames.length, 'two boards have the same name');
    ask(Object.values(d.boards).some(b => isO(b) && b.part == d.board), 'board must match the part of one of the boards in boards');
  }
  if (!ask(Object.keys(t).length > 0 && Object.keys(t).length <= 40, 'with must hold 1 to 40 things')) return ask.bad;
  const boardOf = o => !multi || o.beside || o.in ? null : o.board || (o.plug && t[o.plug]?.board) || null;

  // ---- The things and their legs
  const nets = {}; // The points of each connection
  for (const [id, o] of Object.entries(t)) {
    const at = `with.${id}: `;
    ask(KEY.test(id) && id.length > 1, at + 'use small letters and numbers for the name, from 2 to 12'); ask.only(o, THING, at);
    ask([undefined, true, 1].includes(o.beside), at + 'beside must be true, or not there');
    const f = fitFor(o);
    if (!ask(f && !f.board, `${at}Pinbin does not know how ${o.part} sits on a board for solder${!o.beside && !f && offPadsOf(o.part) ? '. Add beside: true if it sits off the board, or add fit.solder to its part record' : ''}`)) continue;
    texts(o, [['name', 30], ['me', 40], ['for', 60], ['by', 80], ['tag', 20], ['test', 330]], at);
    for (const k of ['helps', 'plug', 'in', 'on']) ask(o[k] === undefined || t[o[k]] && o[k] != id, `${at}${k} must name another thing`);
    if (!multi) ask(o.board === undefined, at + 'board is only used when the project has boards');
    else if (o.beside) ask(o.board === undefined, at + 'beside parts sit off the boards, so leave out board');
    else if (o.in) ask(o.board === undefined, at + 'a battery inside another part has no board of its own');
    else if (o.plug && o.board === undefined) ask(!!(t[o.plug] && d.boards?.[t[o.plug].board]), at + `board must name one of: ${Object.keys(d.boards || {}).join(', ')}`);
    else ask(typeof o.board == 'string' && !!d.boards?.[o.board], at + `board must name one of: ${Object.keys(d.boards || {}).join(', ')}`);
    ask(!o.beside || o.under === undefined && o.edge === undefined && o.helps === undefined && o.on === undefined, at + 'beside parts sit off the board, so leave out under, edge, helps and on');
    ask(o.in === undefined || f.power && t[o.in] && !fitFor(t[o.in])?.power, at + 'in is only for a battery that sits inside a non-battery part');
    ask(!(o.in && o.plug), at + 'use plug for a battery socket, or in for a part that holds the battery, not both');
    ask(!(f.row && o.legs === undefined && (f.contact || 'socket') != 'socket'), at + 'only a socket row can hold a part. Add legs to connect this row, or use a socket strip');
    ask(o.under === undefined || f.row && (f.contact || 'socket') == 'socket' && o.legs === undefined && t[o.under] && padsOf(t[o.under].part)?.seat, at + 'under is only for a row of sockets, and must name a part that sits in sockets');
    ask(o.edge === undefined || (f.legs || f.row && o.legs !== undefined) && !o.beside && ['left', 'right', 'top', 'bottom'].includes(o.edge), at + 'edge must be left, right, top or bottom');
    ask(f.row ? Number.isInteger(o.n) && isN(o.n, 2, f.row) : o.n === undefined || !f.legs && Number.isInteger(o.n) && isN(o.n, 1, 20), at + (f.row ? `n must say how many holes the row has, from 2 to ${f.row}` : 'n is only for a thing without legs, from 1 to 20'));
    if (f.row && o.legs === undefined) continue;
    if (!f.row && !f.legs) { ask(o.legs === undefined, at + 'it has no legs that you can connect'); continue; }
    const names = legNames(o, f);
    if (ask(isO(o.legs) && Object.keys(o.legs).length > 0, at + 'legs must say where each leg goes, for example { "plus": "3V3", "minus": "GND" }')) for (const [l, n] of Object.entries(o.legs)) {
      ask(names.includes(l), `${at}it has no leg ${l}. Its legs: ${names.join(', ')}`);
      if (ask(typeof n == 'string' && (NET.test(n) || POWER.test(n)), `${at}${l} must go to a connection: GND, 3V3, 5V, or a name with letters, numbers and _`)) (nets[n] ||= []).push(`${id}.${l}`);
    }
    // A supply pin of the main board gives power, and its ground is the ground of everything. The checks and the order of the steps need these names
    if (f.supply && isO(o.legs)) {
      const gnds = f.gndPins || ['GND'];
      ask(gnds.some(g => o.legs[g] == 'GND') && gnds.every(g => !o.legs[g] || o.legs[g] == 'GND'), at + 'GND must go to GND');
      for (const [l, v] of Object.entries(f.supply)) { const want = v.net || l; ask(!o.legs[l] || o.legs[l] == want, `${at}${l} must go to a connection with the name ${want}`); }
    }
  }
  if (ask.bad.length) return ask.bad;
  if (multi) {
    for (const [id, o] of Object.entries(t)) {
      const b = boardOf(o);
      for (const k of ['helps', 'under', 'on', 'plug']) if (o[k] && b && boardOf(t[o[k]]) != b) ask(false, `with.${id}: ${k} must name a thing on the same board (${b})`);
    }
    for (const bid of Object.keys(d.boards)) ask(Object.values(t).some(o => boardOf(o) == bid), `boards.${bid}: put at least one part on this board`);
  }
  ask(nets.GND, 'something must go to GND'); ask(Object.values(t).filter(o => fitFor(o).supply).length < 2, 'only one main board fits');
  ask(Object.values(t).filter(o => fitFor(o).power && !o.in).length < 2, 'only one battery fits on a battery socket');
  const inHosts = Object.values(t).map(o => o.in).filter(Boolean); ask(new Set(inHosts).size == inHosts.length, 'two batteries cannot sit inside the same part');
  for (const [id, o] of Object.entries(t)) { // The checks of the electricity follow the battery through these sockets or its host holder
    const f = fitFor(o), to = o.plug && fitFor(t[o.plug]).legs?.map(l => l[0]);
    ask(!f.power || o.plug || o.in, `with.${id}: plug must name the socket for the battery, or in must name the part that holds it`);
    ask(!o.plug || to?.includes('plus') && to.includes('minus'), `with.${id}: plug must name a socket with the legs plus and minus`);
  }
  ask(Object.values(t).filter(o => fitFor(o).ways?.some(w => w.at)).length <= 4, 'at most 4 switches fit'); // Each one doubles the ways to check, and more
  const points = Object.keys(t).flatMap(id => legNames(t[id], fitFor(t[id])).map(l => `${id}.${l}`)), known = [...Object.keys(t), d.board, ...Object.keys(d.boards || {})], alone = Object.keys(nets).filter(n => nets[n].length < 2);
  ask(!alone.length, `only one leg goes to ${alone.join(', ')}. A connection needs two`);
  const on = (l, at) => ask(l === undefined || Array.isArray(l) && l.every(x => known.includes(x) || points.includes(x)), `${at}on must be a list of things, such as knob, or their legs, such as knob.CLK`);
  const only = (v, at) => ask(v === undefined || (d.variants || []).some(x => x.id == v), `${at}only must be the id of a variant`), src = (v, at) => ask(v === undefined || typeof v == 'string' && v.split(' ').every(k => d.sources?.[k] || SRC[k]), `${at}src must be names from sources`);
  const words = (l, k) => ask(l === undefined || isO(l) && Object.entries(l).every(([w, v]) => w.split(' ').every(x => points.includes(x) || t[x]) && isL(v, 3, 2) && isT(v[0], 50) && isT(v[1]) && (v[2] === undefined || v[2] in COLORS)), `${k} must give a leg, or two things, a name, a reason and perhaps a color: { "screen.SDA": ["Screen, SDA", "It carries the picture.", "Yellow"] }`);

  // ---- Connections and variants
  ask(d.nets === undefined || isO(d.nets) && Object.entries(d.nets).every(([k, v]) => nets[k] && isO(v) && Object.entries(v).every(([x, y]) => x == 'job' ? ['ground', 'power'].includes(y) : ['color', 'colour'].includes(x) ? y in COLORS : ['name', 'why'].includes(x) && isT(y))), `nets can give a name, a why, a color and a job (ground or power) to: ${Object.keys(nets).join(', ')}`);
  const gives = Object.values(t).flatMap(o => Object.entries(fitFor(o).supply || {}).map(([k, v]) => v.net || k)), batPlus = Object.values(t).filter(o => o.plug).map(o => t[o.plug]?.legs?.plus).filter(Boolean);
  for (const n of Object.keys(nets)) if (POWER.test(n) || gives.includes(n) || batPlus.includes(n)) ask(d.nets?.[n]?.job == 'power', `nets.${n}: its job must be power, so that these wires come after the ground wires`); // The safe order depends on it
  words(d.wiring, 'wiring');
  if (d.variants !== undefined && ask(isL(d.variants, 6, 2) && d.variants.every(isO), 'variants must be a list of 2 to 6 variants')) {
    ask(new Set(d.variants.map(v => v.id)).size == d.variants.length, 'two variants have the same id');
    d.variants.forEach((v, i) => {
      const at = `variant ${i}: `; ask.only(v, ['id', 'name', 'title', 'about', 'say', 'on', 'legs', 'wiring'], at); ask(typeof v.id == 'string' && KEY.test(v.id), at + 'id must be small letters and numbers');
      ask(isT(v.name, 30) && isT(v.title, 60) && isT(v.say), at + 'it needs a name, a title and a text, say'); texts(v, [['about', 120]], at); on(v.on, at); words(v.wiring, at + 'wiring');
      ask(v.legs === undefined || isO(v.legs) && Object.entries(v.legs).every(([k, n]) => points.includes(k) && (n === null || nets[n])), `${at}legs must send a leg to another connection, or to null: { "board.D0": null }`);
      if (isO(v.legs)) {
        const brain = Object.entries(t).find(([, o]) => fitFor(o)?.supply);
        if (brain) {
          const [bid, bo] = brain, bf = fitFor(bo), gnds = bf.gndPins || ['GND'];
          const eff = { ...(bo.legs || {}) };
          for (const [k, n] of Object.entries(v.legs)) if (k.startsWith(bid + '.')) { const pin = k.slice(bid.length + 1); if (n === null) delete eff[pin]; else eff[pin] = n; }
          ask(gnds.some(g => eff[g] == 'GND') && gnds.every(g => !eff[g] || eff[g] == 'GND'), `${at}with.${bid}: GND must go to GND`);
          for (const [l, sv] of Object.entries(bf.supply)) { const want = sv.net || l; ask(!eff[l] || eff[l] == want, `${at}with.${bid}: ${l} must go to a connection with the name ${want}`); }
        }
      }
    });
  }

  // ---- What the person does
  const later = Object.keys(t).filter(id => { const o = t[id], f = fitFor(o); return !o.beside && f.legs && f.seat; });
  const offIds = Object.keys(t).filter(id => t[id].beside);
  const must = Object.keys(t).filter(id => { const o = t[id], f = fitFor(o); return !o.beside && (f.row || f.legs && !f.seat); });
  if (ask(isL(d.solder, 40) && d.solder.every(isO), 'solder must be the list of parts in the order in which the person solders them')) {
    const l = d.solder.flatMap(s => Array.isArray(s.on) ? s.on : []);
    ask(must.every(id => l.includes(id)), `solder must also have: ${must.filter(id => !l.includes(id)).join(', ')}`); ask(new Set(l).size == l.length, 'solder has the same thing two times');
    for (const s of d.solder) { const at = `solder ${[].concat(s.on || []).join(' and ')}: `; ask.only(s, ['on', 't', 'b', 'pts'], at); ask(isL(s.on, 6) && s.on.every(id => must.includes(id)), `${at}on must be a list of things that the person solders${later.length ? `. ${later.join(', ')} go into sockets later` : ''}${offIds.length ? `. ${offIds.join(', ')} sit off the board` : ''}`); if (multi && Array.isArray(s.on) && s.on.every(id => t[id])) ask(new Set(s.on.map(id => boardOf(t[id]))).size == 1, at + 'every thing in one solder step must sit on the same board'); texts(s, [['t', 50], ['b', 330]], at); ask(s.pts === undefined || isL(s.pts, 8) && s.pts.every(k => points.includes(k)), at + 'pts must be a list of legs'); }
  }
  if (ask(d.tests === undefined || isL(d.tests, 12) && d.tests.every(isO), 'tests must be a list of beep tests')) for (const s of d.tests || []) {
    const at = `test ${s.t}: `; ask.only(s, ['t', 'a', 'b', 'say', 'only', 'res'], at); ask(isT(s.t, 40), at + 'it needs a title, t, with at most 40 characters'); ask(points.includes(s.a) && points.includes(s.b) && s.a != s.b, at + 'a and b must be two legs, such as knob.GND'); texts(s, [['say', 120]], at); only(s.only, at);
    if (s.res != 'apart') { ask(s.res, at + 'res must be "apart" if the two may not touch, or a list of results'); ask.results(s.res, at); }
  }
  const battery = Object.keys(t).filter(id => fitFor(t[id]).power);
  if (ask(isL(d.stages, 4) && d.stages.every(isO), 'stages must be a list with 1 to 4 stages')) d.stages.forEach((s, i) => {
    const at = `stage ${i}: `; ask.only(s, ['name', 'try'], at); ask(isT(s.name, 40), at + 'it needs a name');
    if (ask(isL(s.try, 12) && s.try.every(isO), at + 'try must be a list of steps')) for (const x of s.try) {
      ask.only(x, ['t', 'b', 'on', 'pts', 'lift', 'off', 'side', 'only', 'src', 'res', 'copy', 'url'], at + 'try: '); ask(isT(x.t, 40) && isT(x.b), at + 'each step in try needs t, a title with at most 40 characters, and b, a text with at most 330');
      ask([undefined, true, 1].includes(x.copy), at + 'copy must be true, or not there'); ask(!x.copy || d.code, at + 'copy needs a program in code');
      ask(x.url === undefined || isL(x.url, 2, 2) && /^https:\/\/\S+$/.test(x.url[0]) && isT(x.url[1], 30), at + 'url must be [address, words on the button]');
      on(x.on, at + 'try: '); only(x.only, at); src(x.src, at); ask.results(x.res, at); ask(x.side === undefined || ['front', 'back'].includes(x.side), at + 'side must be front or back'); ask(x.pts === undefined || isL(x.pts, 8) && x.pts.every(k => points.includes(k)), at + 'pts must be a list of legs');
      for (const k of ['lift', 'off']) ask(x[k] === undefined || isL(x[k], 6) && x[k].every(id => t[id]), `${at}${k} must be a list of things`);
      ask(i == d.stages.length - 1 && i || !(x.on || []).some(k => battery.includes(k)), at + 'the battery comes in the last stage, after a stage with USB only');
    }
  });
  ask(!battery.length || d.stages.length > 1, 'a project with a battery needs two stages or more: first USB only, and the battery last');

  // ---- Checks, help and the rest
  ask(d.help === undefined || Array.isArray(d.help) && d.help.every(h => Array.isArray(h) && isT(h[0], 70) && isT(h[1], 420) && Array.isArray(h[2]) && h[2].every(x => known.includes(x) || points.includes(x))), 'help must be a list of [problem, what to do, [things and legs to look at]]');
  if (ask(d.checks === undefined || Array.isArray(d.checks) && d.checks.every(c => isL(c, 6, 4) && ['check', 'stop', 'none'].includes(c[0]) && isT(c[1], 60) && isT(c[2]) && Array.isArray(c[3])), 'checks must be a list of ["check", title, text, [things], source, variant]')) for (const c of d.checks || []) { const at = `check ${c[1]}: `; on(c[3], at); src(c[4], at); only(c[5], at); }
  ask(d.wire === undefined || P[d.wire]?.type == 'Wires and sockets', 'wire must be the id of a part record of the kind Wires and sockets');
  ask(d.sources === undefined || isO(d.sources) && Object.values(d.sources).every(s => isL(s, 3, 3) && isT(s[0], 80) && (s[1] === '' || /^https?:\/\/\S+$/.test(s[1])) && typeof s[2] == 'string' && s[2].length <= 160), 'sources must be { "name": [title, address or "", what it is] }');
  ask(d.trial === undefined || isO(d.trial) && isT(d.trial.name, 60) && isO(d.trial.has) && Object.entries(d.trial.has).every(([k, n]) => P[k] && Number.isInteger(n) && n > 0), 'trial must be { "name": "the desk test", "has": { part: number } }');
  for (const k of ['apart', 'screen']) ask(d[k] === undefined, `${k} is only for a breadboard`);
  // ---- Firmware pin check: on a solder board, pins are fixed by with.<main>.legs, so code must agree with every variant
  if (d.code && isT(d.code, 40000)) {
    const brain = Object.entries(t).find(([, o]) => fitFor(o)?.supply);
    if (brain) {
      const [bid, bo] = brain, bf = fitFor(bo), gnds = bf.gndPins || ['GND'], prog = d.code.replace(/(\x22|\x27)(?:\\.|(?!\1)[^\\\n])*\1|\/\/[^\n]*|\/\*[^]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
      const checkVariant = (legsMap, label) => {
        const activeNets = new Set();
        for (const [pin, net] of Object.entries(legsMap || {})) {
          if (!net || gnds.includes(pin) || bf.supply?.[pin] || POWER.test(net)) continue;
          activeNets.add(net);
          const want = bf.pin?.num?.[pin] !== undefined ? String(bf.pin.num[pin]) : /^A?\d+$/.test(pin) ? pin : null;
          const m = new RegExp(`\\b${net}\\s*=\\s*(A?\\d+)\\s*[;,]|#define\\s+${net}\\s+(A?\\d+)\\b`).exec(prog);
          if (m) {
            const job = jobOf(prog, net), capable = FIT[bo.part]?.can?.[job] ?? (job == 'measure' ? bf.pin?.measure : null);
            if (capable && job != 'any') ask(capable.includes(pin), `${label}${bid}.${pin} cannot do the job ${job} for ${net}`);
            if (want !== null) ask((m[1] || m[2]) == want, `${label}code sets ${net} to ${m[1] || m[2]}, but ${bid}.${pin} is ${want}`);
            else ask(false, `${label}add pin.num.${pin} to ${bo.part} so Pinbin can check ${net} in code`);
          }
        }
        const used = new Set();
        for (const [, op, first, second] of prog.matchAll(/\b(pinMode|digitalRead|digitalWrite|analogRead|analogWrite|attachInterrupt|tone|noTone|pulseIn|shiftOut)\s*\(\s*(?:digitalPinToInterrupt\s*\(\s*)?([A-Za-z_]\w*|\d+)\s*(?:,\s*([A-Za-z_]\w*))?/g)) {
          used.add(first);
          if (op == 'shiftOut' && second) used.add(second);
        }
        for (const n of used) {
          const decl = new RegExp(`\\b${n}\\s*=\\s*A?\\d+\\s*[;,]|#define\\s+${n}\\s+A?\\d+\\b`).test(prog);
          if (n == 'LED_BUILTIN') continue;
          if (!decl) ask(false, `${label}use the name of the connection for pin ${n} and give it its number once in code`);
          else ask(activeNets.has(n), `${label}code uses the pin ${n}, but no leg of ${bid} goes to ${n}`);
        }
      };
      if (Array.isArray(d.variants) && d.variants.length && d.variants.every(isO)) {
        for (const v of d.variants) {
          const eff = { ...(bo.legs || {}) };
          for (const [k, n] of Object.entries(v.legs || {})) if (k.startsWith(bid + '.')) { const p = k.slice(bid.length + 1); if (n === null) delete eff[p]; else eff[p] = n; }
          checkVariant(eff, `variant ${v.id}: `);
        }
      } else checkVariant(bo.legs, '');
    }
  }
  return ask.bad;
}
