import { jumperRoutes } from '../app/static/js/components/jumper-routes.js';
import assert from 'node:assert/strict';
import { jumperKey, colours, colourPicker, bindColour } from '../app/static/js/components/jumper.js';

const saved = new Map();
globalThis.localStorage = {getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
function picker(key) {
  const select = {value:''}, note = {}, style = {setProperty(k,v){this[k]=v;}};
  bindColour({querySelector:s=>s.endsWith('select')?select:note,style},key);
  return {select,note,style};
}
const first = picker('first');
for (const name of Object.keys(colours)) {
  assert.ok(colourPicker().includes('>'+name+'</option>'));
  first.select.value=name;
  first.select.onchange();
  assert.equal(picker('first').style['--wire'],colours[name]);
  assert.equal(picker('second').select.value,'');
}
saved.set('first','constructor');
assert.equal(picker('first').select.value,'');
delete globalThis.localStorage;
const temporary=picker('test');
temporary.select.value='White';
temporary.select.onchange();
assert.equal(temporary.note.textContent,'This view only');
assert.equal(temporary.style['--wire'],'#ffffff');

const pins = [['U1','D8'],['DISP','SCL']];
const key = jumperKey('project','wire',pins);
assert.equal(jumperKey('project','wire',[...pins].reverse()),key);
assert.notEqual(jumperKey('other','wire',pins),key);
assert.notEqual(jumperKey('project','other',pins),key);
assert.notEqual(jumperKey('project','wire',[pins[0],['DISP','DC']]),key);

// Synthetic three-way ground. A single inline header starts at 1a.
// BusBoard BB400 has 30 rows and four rails. Pololu 1491 has 17 and no rails.
const items = [
  {ref:'BB',facts:{kind:'breadboard',bb_rows:30,bb_rails:4}},
  {ref:'X',facts:{kind:'module',pins:['A','B','C'].map(label=>({label}))}}
];
const ground = {id:'g',kind:'gnd',conns:[['X','A'],['X','B'],['X','C']]};
const plan = (project={id:'p'})=>jumperRoutes(project,items,[ground],ground,0,ground.conns);
const rails = plan();
assert.equal(rails.paths.length,3);
assert.equal(new Set(rails.paths.map(p=>p.key)).size,3);
assert.deepEqual(rails.paths.map(p=>p.from),[1,2,3].map(row=>({row,col:'b'})));
assert.ok(rails.paths.every(p=>p.to.rail==='top-'));
assert.match(rails.paths[1].label,/X · B \(hole 2b\)/);
items[0].facts={kind:'breadboard',bb_rows:17,bb_rails:0};
assert.deepEqual(plan().paths.map(p=>p.to),['a','b','c'].map(col=>({row:4,col,bus:true})));
assert.ok(plan({circuit_findings:[{severity:'danger'}]}).reason);
items[1].facts.unverified=['pins'];
assert.ok(plan().paths.every(p=>!p.from));
assert.ok(plan().reason);
items[1].facts={kind:'button',pins:[{label:'1'},{label:'2'}]};
assert.match(plan().reason,/physical pins/);
items.shift();
assert.equal(plan().paths.length,3);
assert.ok(plan().paths.every(p=>!p.from && p.label));
