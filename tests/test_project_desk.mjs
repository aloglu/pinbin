import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };
const { projectDesk, savedConnections, traceStops } = await import('../app/static/js/components/project-desk.js');

const project = {items: [], id:'p', nets:[
  {id:'a', name:'<line>', chain:true, conns:[['A','x'],['B','y'],['B','z'],['C','<end>']]},
  {id:'b', suggested:true, name:'suggestion', conns:[]},
  {id:'c', name:'shared', conns:[['A','1'],['B','2'],['C','3']]},
]};
const snapshot = structuredClone(project);
const connections = savedConnections(project);
assert.deepEqual(connections.map(n=>n.title), ['<line> · 1','<line> · 2','shared']);
assert.deepEqual(connections.map(n=>n.conns.length), [2,2,3]);
assert.doesNotMatch(traceStops(project,connections[0]), /B · z/);
assert.match(traceStops(project,connections[1]), /C · &lt;end&gt;/);
assert.equal(traceStops(project,connections[2]).match(/stop-pin/g).length,3);
const next = {t:'Review', s:'<detail>',act:'warn:x'};
const html = projectDesk(project,next,[{id:'x',t:'&lt;warning&gt;',sev:'check'}]);
assert.match(html,/data-sel="warn:x"/);
assert.doesNotMatch(html,/<detail>|<line>|<warning>|suggestion/);
assert.match(projectDesk({items:[],nets:[]},next,[]),/No saved wires/);
assert.deepEqual(project,snapshot);

const plan = {t:'Plan',s:'Details'};
assert.match(projectDesk(project,plan,[]),/data-view="build"/);
assert.match(projectDesk({...project,readiness:{to_buy_count:1}},plan,[]),/data-view="list"/);
assert.match(projectDesk({...project,nets:[]},plan,[]),/projects\/p\/edit/);
assert.match(projectDesk(project,{...plan,href:'/shopping'},[]),/href="\/shopping"/);

const variants = {...project, variants:[{id:'one',name:'Version <1>'}],selected_variant_id:'one',
  items:[{ref:'A',name:'Common'}, {ref:'B',variant_id:'one',name:'Selected'}, {ref:'C',variant_id:'two',name:'Inactive'}]};
const summary = projectDesk(variants,next,[]);
assert.match(summary,/Version &lt;1&gt;/);
assert.match(summary,/Common/);
assert.match(summary,/Selected/);
assert.doesNotMatch(summary,/Inactive/);
