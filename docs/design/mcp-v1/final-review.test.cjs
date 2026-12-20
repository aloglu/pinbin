// Offline design fixtures only. Requires Ajv 8 and Playwright with Chromium.
const test = require('node:test')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const Ajv = require('ajv/dist/2020')
const ajv = new Ajv({strict:false,validateFormats:false})
ajv.addSchema(require('./contract.schema.json'),'contract')
ajv.addSchema(require('./physical-model.schema.json'),'model')
const discovery = require('./tool-discovery.example.json')
const records = require('./raincomb.records.json')
const definitions = discovery.result.data.definitions
const valid = Object.fromEntries(definitions.map(d=>[d.name,ajv.compile(d.tool_schema)]))

test('previous contracts, discovery and shopping examples',()=>{
 for(const file of ['examples','model-discovery.examples','physical-model.examples','validation-cases','shopping-cases']){
  const cases=require('./'+file+'.json')
  for(const [index,c] of cases.entries()){
   const schema=c.schema?'contract#/$defs/'+c.schema:file.startsWith('physical')?'model':'contract'
   assert.equal(ajv.validate(schema,c.schema?c.value:c),c.valid??true,file+' '+index)
  }
 }
})

test('discover five versioned tool inputs and reject incompatible examples',()=>{
 assert(ajv.validate('contract',discovery))
 assert.equal(new Set(definitions.map(d=>d.name)).size,5)
 for(const d of definitions){
  const example=d.tool_schema.examples[0]
  assert.equal(example.tool,d.name)
  assert.equal(String(example.tool_version),d.version)
  assert(valid[d.name](example))
  for(const change of [{tool_version:2},{formula:'custom'},{tool:'unknown'}])
   assert(!valid[d.name]({...example,...change}))
 }
 const allowed=(name,patch)=>valid[name]({...definitions.find(d=>d.name===name).tool_schema.examples[0],...patch})
 assert(!allowed('unit_converter',{to:'V'}))
 assert(!allowed('ohms_law',{current:10}))
 assert(!allowed('led_resistor',{current:0}))
 assert(!allowed('voltage_divider',{input:101}))
 assert(!allowed('resistor_colour',{first:0}))
 assert(valid.resistor_colour({tool:'resistor_colour',tool_version:1,example:true,resistance:4700,tolerance:5}))
})

test('Raincomb saved facts support the independent handoff',()=>{
 const required=records.plans[0].requirements[0]
 const stock=records.stock_lots[0],line=records.orders[0].lines[0]
 assert(records.shopping_intents[0].active)
 assert.equal(required.version,stock.version)
 assert.equal(required.version,line.version)
 const missing=required.amount-stock.available
 assert.equal(missing,4)
 assert.equal(missing-(line.packs*line.units_per_pack-line.received),1)
 const preview=records.previews[0]
 const latest=records.check_results.filter(r=>!records.check_results.some(n=>n.previous===r.revision))
 assert.deepEqual(latest.map(r=>r.outcome),['pending','failed'])
 assert(!latest.every(r=>preview.results.includes(r.revision)))
 assert.deepEqual(records.files.filter(f=>preview.owner_selection.private_items.includes(f.revision)).map(f=>f.revision),['f1'])
 assert.equal(preview.downloaded,false)
})

test('discovery and handoff examples in offline Chromium',async()=>{
 const b=await require('playwright').chromium.launch({executablePath:process.env.CHROME})
 try{
  const p=await b.newPage({offline:true})
  p.setDefaultTimeout(4000)
  const open=name=>p.goto(pathToFileURL(__dirname+'/../demos/'+name+'-folio/Pinbin.html').href)
  const example=name=>definitions.find(d=>d.name===name).tool_schema.examples[0]
  const set=async(id,v)=>p.fill('#'+id,String(v))
  await open('library')
  await p.click('[data-to="reader"]')
  const r=example('resistor_colour')
  assert.deepEqual(await p.locator('[data-band]').evaluateAll(nodes=>nodes.map(el=>el.lastChild.textContent.trim())),['Red','Red','Yellow','Gold'])
  assert.deepEqual([r.first,r.second,r.exponent,r.tolerance],[2,2,4,5])
  assert.equal(await p.textContent('output'),'220 kΩ ±5%')
  await p.click('[data-back]')
  await p.click('[data-to="calc"]')
  const v=example('voltage_divider')
  await set('vin',v.input);await set('r1',v.upper);await set('r2',v.lower)
  assert.equal(await p.textContent('output'),'1.85 V')
  await open('tools')
  const ohm=example('ohms_law'),led=example('led_resistor')
  await set('a',ohm.voltage);await set('b',ohm.resistance)
  assert.equal(await p.textContent('output'),'10 mA')
  await p.locator('nav button').nth(1).click()
  await set('a',led.supply);await set('b',led.forward);await set('c',led.current)
  assert.equal(await p.textContent('output'),'300 Ω')
  await set('a',led.forward)
  assert.equal(await p.textContent('output'),'—')
  await p.locator('nav button').nth(2).click()
  for(const [c,expected] of [[example('unit_converter'),'1000 Ω'],[records.components[0].content,'2200 Ω']]){
   assert(valid[c.tool](c))
   for(const id of ['family','from','to'])assert.equal((await p.textContent('#'+id+' option:checked')).toLowerCase(),(id==='family'?c.quantity:c[id]).toLowerCase())
   await set('a',c.value)
   assert.equal(await p.textContent('output'),expected)
  }
 }finally{await b.close()}
})

// A small reference model for the proposed owner flow, not a live permission test.
test('a private selection belongs only to one unchanged preview',()=>{
 const old=records.previews[0]
 const current={owner:'owner-session',project:old.project,plan:old.plan,build:old.build,
  checks:['a1','z2'],access:['f1','f2'],selected:['f1'],download:'copy2'}
 function preview(state){
  const snapshot=structuredClone(state)
  const report={project:snapshot.project,plan:snapshot.plan,build:snapshot.build,
   checks:records.check_results.filter(r=>snapshot.checks.includes(r.revision)),
   files:records.files.filter(f=>snapshot.selected.includes(f.revision))}
  assert(report.files.every(f=>snapshot.access.includes(f.revision)))
  const bytes=JSON.stringify(report)
  let active=true
  return {bytes,download(now){
   if(!active)return null
   active=false
   return require('node:util').isDeepStrictEqual(snapshot,now)?bytes:null
  }}
 }
 const stale=preview({...current,checks:old.results,download:old.owner_selection.download})
 assert.equal(stale.download({...current,download:'copy1'}),null)
 for(const patch of [{owner:'other'},{access:['f2']},{selected:['f2']},{project:'p2'},{download:'copy3'}]){
  const trial=preview(current)
  assert.equal(trial.download({...current,...patch}),null)
  assert.equal(trial.download(current),null)
 }
 const fresh=preview(current)
 const bytes=fresh.download(current)
 assert.equal(bytes,fresh.bytes)
 assert.match(bytes,/sharp metal staple/)
 assert.match(bytes,/No spacing/)
 assert.deepEqual(JSON.parse(bytes).files.map(f=>f.revision),['f1'])
 assert.doesNotMatch(bytes,/handwritten address|Drawer 17|Mock Shop|my sister/)
 assert.equal(fresh.download(current),null)
 assert.deepEqual(JSON.parse(preview({...current,selected:[],download:'copy3'}).bytes).files,[])
})

test('electrical facts survive claim creation and reading with strict units and windows',()=>{
 const subject={id:'board',revision:'r1'}
 const common={contacts:['in','out'],mode:'startup',conditions:'fixture A'}
 const rating={...common,kind:'rating',role:'limit',unit:'mA',min:900,max:900,
   window:'peak',duration_ms:20,group:'both'}
 const path={...common,kind:'path',from:'in',to:'out',state:'closed',function:'switch'}
 const connection={...common,kind:'connection',source:{id:'adapter',revision:'v1'},
   line:'input',instance:1,port:'A',group:'both',usage:'concurrent'}
 for(const electrical of [rating,path,connection]){
   const fields={subject,statement:'Fictional example',basis:'documented',electrical}
   assert(ajv.validate('contract#/$defs/Change',{action:'create',kind:'claims',local:'fact',fields}))
   assert(ajv.validate('contract#/$defs/Record',{kind:'claims',target:{id:'fact',revision:'r1'},fields,archived:false}))
 }
 for(const bad of [{...rating,unit:'mV'},{...rating,duration_ms:undefined},
   {...rating,window:'continuous'},{...path,state:'probably'},{...connection,instance:0},
   {...connection,source:'adapter'},{...connection,usage:'ignore'}])
   assert(!ajv.validate('contract#/$defs/ElectricalFact',bad))
})

test('fresh decisions require an exact scope and reasons for withheld actions',()=>{
 const example=require('./examples.json').find(e=>e.operation==='get' && JSON.stringify(e).includes('"readiness"'))
 const find=o=>o && typeof o==='object' && (o.readiness || Object.values(o).map(find).find(Boolean))
 const r=find(example)
 const validRead=x=>ajv.validate('contract#/$defs/Readiness',x)
 assert(validRead(r))
 assert.equal(r.ready,false)
 const [trial,normal]=r.actions
 assert.deepEqual([trial.action,trial.allowed,normal.action,normal.allowed],['first_test',true,'operate',false])
 assert(!validRead({...r,actions:undefined}))
 for(const bad of [{...trial,scope:undefined},{...trial,mode:''},{...normal,blockers:[]},
    {...normal,allowed:true},{...trial,action:'power'}])
   assert(!validRead({...r,actions:[bad]}))
})

test('a scoped service check cannot lose the action, setup or mode on read',()=>{
 const fields={subject:{id:'build',revision:'r1'},rule:{id:'S12',revision:'r1'},
   method:'Review the isolated setup.',mandatory:true,action:'first_test',
   scope:{id:'test-plan',revision:'r3'},mode:'isolated'}
 const read=fields=>ajv.validate('contract#/$defs/Record',
   {kind:'checks',target:{id:'check',revision:'r1'},fields,archived:false})
 assert(read(fields))
 for(const key of ['action','scope','mode']) assert(!read({...fields,[key]:undefined}))
})
