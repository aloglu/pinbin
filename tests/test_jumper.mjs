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
