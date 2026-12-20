// Offline specification examples. Fictional facts, never live clearance.
const test = require('node:test')
const assert = require('node:assert/strict')
const {cases,action_cases} = require('./mandatory-safety.json')
const compare = (actual,limit) => actual == null || limit == null ? 'pending' :
  actual > limit ? 'failed' : 'passed'
const requireFact = value => value == null ? 'pending' : value ? 'passed' : 'failed'
const fresh = (old,current) => old === current ? 'passed' : 'stale'

// Trace undirected conductors in one selected state. Never cross an open contact.
function reachable(edges,start) {
  const seen = new Set([start])
  for (const node of seen) for (const [a,b,state] of edges) {
    if (state !== 'closed') continue
    if (node === a) seen.add(b)
    if (node === b) seen.add(a)
  }
  return seen
}

const checks = {
  S01: f => requireFact(f.hazards?.[f.code] && f.variant || undefined),
  S02: f => f.edges.some(e=>e[2]==='unknown') ? 'pending' :
    requireFact(!reachable(f.edges,f.a).has(f.b)),
  S03: f => f.polarity ? requireFact(f.polarity===f.mark) :
    f.off ? compare(f.signal,f.offLimit) : compare(f.minimum,f.supply),
  S04: f => compare(f.loads.reduce((a,b)=>a+b,0),f.limit),
  S05: f => f.drivers ? requireFact(new Set(f.drivers.filter(d=>d!=='released')).size<=1 && f.pullOK) :
    compare(f.signal,Math.min(...f.receivers)),
  S06: f => f.edges ? requireFact(!reachable(f.edges,'cell').has('load')) :
    f.charge ? requireFact(f.rechargeable && f.cell===f.charger) : requireFact(f.assignment),
  S07: f => f.enclosure===f.tested ? compare(f.loss,f.limit) : 'pending',
  S08: f => requireFact(f.coil ? f.suppression : f.resetSafe),
  S09: f => f.loaded ? fresh(f.loaded,f.current) :
    requireFact(f.output ? !reachable(f.edges,f.output).has('ground') : f.bootSafe),
  S10: f => f.sample && f.sample!==f.inspected ? 'pending' :
    f.leads ? compare(new Set(f.leads).size,f.capacity) : requireFact(f.clearance),
  S11: f => requireFact(!f.exposedMains && !f.damage),
  S12: f => f.saved ? fresh(f.saved,f.current) :
    f.energizes ? requireFact(f.label!=='inspection') : requireFact(f.visible && f.bounded || undefined)
}
const fixtures = [
 ['S01','power',{code:'heatt',hazards:{heat:true},variant:true}],
 ['S01','assembly',{code:'heat',hazards:{heat:true}}],
 ['S02','power',{a:'+',b:'-',edges:[['+','switch','closed'],['switch','-','closed']]}],
 ['S02','power',{a:'+',b:'-',edges:[['+','-','unknown']]}],
 ['S02','assembly',{a:'A-',b:'B-',edges:[['A-','a','closed'],['B-','b','closed']]}],
 ['S03','power',{supply:3000,minimum:5000}],
 ['S03','assembly',{polarity:'-',mark:'+'}],
 ['S03','upload',{off:true,signal:3300}],
 ['S04','power',{loads:[20]}],
 ['S04','power',{loads:[30],limit:20,boardLimit:100}],
 ['S04','first_test',{loads:[700,400],limit:1000}],
 ['S05','power',{signal:5000,receivers:[5000,3600]}],
 ['S05','power',{signal:3300,receivers:[1800]}],
 ['S05','power',{drivers:['released','released'],pullOK:true}],
 ['S05','power',{drivers:['high','low'],pullOK:true}],
 // Remove protected paths. Any remaining connection bypasses protection.
 ['S06','power',{edges:[['cell','load','closed'],['unused','charger','closed']]}],
 ['S06','power',{edges:[['cell','return','closed'],['return','load','closed']]}],
 ['S06','charge',{chargers:2}],
 ['S06','charge',{charge:true,rechargeable:true,cell:'A',charger:'B'}],
 ['S06','charge',{charge:true,rechargeable:false,cell:'A',charger:'A'}],
 ['S07','power',{loss:300,limit:250,enclosure:'hot',tested:'hot'}],
 ['S07','unattended',{enclosure:'closed',tested:'open',loss:100,limit:250}],
 ['S08','power',{coil:true,suppression:false}],
 ['S08','upload',{resetSafe:null}],
 ['S09','upload',{output:'pin',edges:[['pin','button','closed'],['button','ground','closed']]}],
 ['S09','operate',{loaded:'v1',current:'v2'}],
 ['S09','power',{warnings:false,bootSafe:null}],
 ['S10','assembly',{leads:['a','b'],capacity:1}],
 ['S10','first_test',{sample:'soldered',inspected:'breadboard'}],
 ['S10','assembly',{artwork:false,clearance:true}],
 ['S11','assembly',{exposedMains:true,topic:'OK'}],
 ['S11','charge',{damage:true}],
 ['S12','upload',{energizes:true,label:'inspection'}],
 ['S12','operate',{visible:false,bounded:true}],
 ['S12','export_instructions',{saved:'r1',current:'r3'}],
 ['S12','first_test',{visible:true,bounded:false}]
]
assert.equal(fixtures.length,cases.length)
cases.forEach(([rule,name,expected,action],i)=>test(rule+' '+name,()=>{
  const [code,intended,facts]=fixtures[i]
  assert.deepEqual([code,intended],[rule,action])
  assert.equal(checks[code](facts),expected)
}))

const dependencies = {
  record:[], research:[], first_test:['supply','reset','test'],
  upload:['supply','reset'], operate:['supply','reset','temperature'],
  unattended:['supply','reset','temperature','supervision'],
  export_instructions:['supply','reset','temperature']
}
const scenarios = [{temperature:null},{reset:false},{},{supply:null}]
assert.equal(scenarios.length,action_cases.length)
action_cases.forEach(({given,allow,withhold,ready},i)=>test(given,()=>{
  const facts={supply:true,reset:true,test:true,temperature:true,supervision:true,...scenarios[i]}
  const allowed=action=>dependencies[action]?.every(k=>facts[k]===true)??false
  assert.equal(Object.values(facts).every(v=>v===true),ready)
  for(const a of allow) assert.equal(allowed(a),true,a)
  for(const a of withhold) assert.equal(allowed(a),false,a)
  assert.equal(allowed('unknown'),false)
}))

// Separate build graphs share one physical source. Trace both supply and return.
function shared(source,builds,limit) {
  let total=0, incomplete=limit==null
  const counted=new Set()
  for(const {connection,edges,loads} of builds) {
    if(!connection.source) { incomplete=true; continue }
    if(connection.source.id!==source.id) continue
    if(connection.source.revision!==source.revision || connection.usage!=='concurrent' ||
       edges.some(e=>e[2]==='unknown')) incomplete=true
    const positive=reachable(edges,connection.port)
    const negative=reachable(edges,'return')
    if(positive.has('return')) return 'failed'
    for(const {copy,ma} of loads) {
      if(!positive.has(copy+'+') || !negative.has(copy+'-') || ma==null || !copy) {
        incomplete=true
        continue
      }
      if(!counted.has(copy)) total+=ma
      counted.add(copy)
    }
  }
  return limit!=null && total>limit ? 'failed' : incomplete ? 'pending' : 'passed'
}
const source={id:'adapter-1',revision:'r1'}
function build(port,copy,ma) {
  return {connection:{kind:'connection',source,port,group:'both',usage:'concurrent',
    mode:'normal',conditions:'desk',contacts:[port,'return'],line:'input',instance:1},
    edges:[[port,'switch','closed'],['switch',copy+'+','closed'],[copy+'-','return','closed']],
    loads:[{copy,ma}]}
}
test('two projects exceed one adapter limit only when combined',()=>{
  const a=build('A','lamp',900), b=build('B','clock',800)
  for(const single of [a,b]) assert.equal(shared(source,[single],1500),'passed')
  assert.equal(shared(source,[b,a],1500),'failed')
  assert.equal(shared(source,[a,b,build('C','unknown',null)],1500),'failed')
  b.connection.source={...source,id:'adapter-2'}
  assert.equal(shared(source,[a,b],1500),'passed')
  b.connection.source=null
  assert.equal(shared(source,[a,b],1500),'pending')
})
test('duplicate routes, missing return, unknown contact and changed source',()=>{
  const a=build('A','lamp',900)
  a.edges.push(['A','lamp+','closed'])
  assert.equal(shared(source,[a],900),'passed')
  assert.equal(shared({...source,revision:'r2'},[a],900),'pending')
  a.edges[0][2]='unknown'
  assert.equal(shared(source,[a],900),'pending')
  a.edges[0][2]='closed'
  a.edges[2][2]='open'
  assert.equal(shared(source,[a],900),'pending')
})

test('only one current matching permission can authorize the requested setup',()=>{
  const example=require('./examples.json').find(e=>e.operation==='get' && JSON.stringify(e).includes('"readiness"'))
  const find=o=>o && typeof o==='object' && (o.readiness || Object.values(o).map(find).find(Boolean))
  const {actions,subject}=find(example)
  const [trial,normal]=actions
  function permits(entries,wanted,current) {
    if(current.id!==subject.id || current.revision!==subject.revision) return false
    const hits=entries.filter(d=>d.action===wanted.action && d.mode===wanted.mode &&
      d.scope.id===wanted.scope.id && d.scope.revision===wanted.scope.revision)
    return hits.length===1 && hits[0].allowed===true && hits[0].blockers.length===0
  }
  assert(permits(actions,trial,subject))
  assert(!permits(actions,normal,subject))
  assert(!permits([],trial,subject))
  assert(!permits([...actions,{...trial,allowed:false}],trial,subject))
  assert(!permits(actions,{...trial,mode:'normal'},subject))
  assert(!permits(actions,{...trial,scope:{...trial.scope,revision:'t2'}},subject))
  assert(!permits(actions,trial,{...subject,revision:'r3'}))
})
