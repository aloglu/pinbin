// Run with node --test geometry.test.mjs. Mechanical model consistency only.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'

const html = readFileSync(new URL('./Public.html', import.meta.url), 'utf8')
const [three, scene] = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
// Use the demo's actual meshes and transforms. Skip texture decoding and WebGL.
const blank = new Proxy({}, {get: () => () => {}})
const model = runInNewContext(three + '\n' + scene.slice(0, scene.indexOf('const tabs='))
  + '\n;({contacts, mounts, mates, leads, audit, parts, root, camera, T})', {
  document: {createElement: () => ({ getContext: type => type === '2d' ? blank : null })},
  Image: class { decode() { return {then(){}} } }
})
const {contacts, mounts, mates, leads, audit} = model

test('assembled pins, holes and wire references agree', () => {
  assert.deepEqual([...audit()], [])
  assert.equal(mounts.length, 49)
  assert.equal(mates.length, 21)
  assert.equal(leads.length, 37)
  const boardEnds = leads.flatMap(w => w.ids).map(id => contacts.get(id)).filter(c => c.hole)
  assert.equal(boardEnds.length, 64)
  for (const {position:[x,y]} of boardEnds) {
    for (const [offset,count] of [[x-25,18],[y-35,24]]) {
      const index = offset / 2.54 + (count-1)/2
      assert.ok(Math.abs(index-Math.round(index)) < 1e-6 && Math.round(index)>=0 && Math.round(index)<count)
    }
  }
})

for (const [object,key,value,error] of [
  [mounts[0].joint.position,0,45,'Off grid'],
  [mounts[0].joint,'hole',mounts[1].joint.hole,'Shared hole'],
  [mounts[0].segments.at(-1).position,'z',20,'Detached lead'],
  [mates[0].pin.position,'x',9,'Pin misses socket'],
  [mates[0].pin.position,'z',21,'Unseated pin'],
  [leads[0].ids,0,'Unassigned','Missing contact'],
  [leads[0].ends[1],'x',99,'Missing contact']
]) {
  test('detects '+error+' when changing '+key+' to '+value, () => {
    const original = object[key]
    try {
      object[key] = value
      assert.ok(audit().some(message => message.startsWith(error)))
    } finally { object[key] = original }
  })
}

// Exercise the viewer's pointer handlers without a browser or a WebGL context.
function gestureViewer() {
  const handlers = scene.slice(scene.indexOf('function shiftView('), scene.indexOf('new ResizeObserver(draw)'))
  return runInNewContext(`
    let zoom=1, rotations=0
    const pan={x:0,y:0}, rotate=()=>rotations++, draw=()=>{}
    ${handlers}
    ;({canvas, state:()=>[pan.x,pan.y,zoom,rotations]})
  `, {canvas:{
    setAttribute(){}, addEventListener(){}, setPointerCapture(){},
    getBoundingClientRect:()=>({left:0,top:0,width:400,height:300})
  }})
}
const pointer=(pointerId,clientX,clientY,button=0)=>({pointerId,clientX,clientY,button})
test('right drag pans, then left drag rotates from the same position',()=>{
  const {canvas,state}=gestureViewer()
  canvas.onpointerdown(pointer(1,10,20,2))
  canvas.onpointermove(pointer(1,45,5,-1))
  canvas.onpointerup(pointer(1,45,5,2))
  canvas.onpointerdown(pointer(1,45,5))
  canvas.onpointermove(pointer(1,90,25,-1))
  assert.deepEqual([...state()],[35,-15,1,1])
})
test('two fingers pan and pinch at their midpoint without rotating',()=>{
  const {canvas,state}=gestureViewer()
  canvas.onpointerdown(pointer(1,150,150))
  canvas.onpointerdown(pointer(2,250,150))
  canvas.onpointermove(pointer(1,120,165,-1))
  canvas.onpointermove(pointer(2,320,165,-1))
  canvas.onpointercancel(pointer(2,320,165))
  assert.deepEqual([...state()].map(x=>+x.toFixed(5)),[20,15,2,0])
})

test('2D underside paths start and end at the same contacts as the assembly',()=>{
  for(const {points,ends} of leads){
    assert.ok(points[0].distanceTo(ends[0])<1e-8)
    assert.ok(points.at(-1).distanceTo(ends[1])<1e-8)
  }
})

test('the planned display clock uses the example grid labels in the wiring view',()=>{
  const endpoint=runInNewContext(scene.slice(scene.indexOf('function endpoint('),scene.indexOf('function plot('))+';endpoint',{contacts})
  assert.match(endpoint('LCD2',0),/Screen · pin 3.*I15/)
  assert.match(endpoint('D8',1),/XIAO · D8.*F18/)
  assert.match(endpoint('radio',1),/Off grid/)
})

test('map hit testing selects a segment, respects isolation and clears on a second tap',()=>{
  const state={issues:[],flat:true,solo:false,selected:-1,projected:[[[0,10],[100,10]],[[0,50],[100,50]]],
    canvas:{getBoundingClientRect:()=>({left:10,top:15})},trace:i=>state.selected=i}
  const pick=runInNewContext(scene.slice(scene.indexOf('function pick(e)'),scene.indexOf('function resetPose()'))+';pick',state)
  const tap=y=>pick({clientX:40,clientY:y+15,pointerType:'touch'})
  tap(11);assert.equal(state.selected,0)
  state.solo=true;tap(50);assert.equal(state.selected,0)
  tap(10);assert.equal(state.selected,-1)
})

test('the model labels cover each distinct part once',()=>{
 const {parts}=model
 const labels=runInNewContext(scene.slice(scene.indexOf('const captions='),scene.indexOf('let labelsOn='))+';captions')
 const ids=Array.from(labels, (entry,i)=>entry?i:null).filter(i=>i!=null)
 assert.deepEqual(ids,[...parts].flatMap(({g},i)=>g.userData.copy==null?[i]:[]))
 for(const id of ids)assert.ok(labels[id][0]&&labels[id][1])
})

test('callouts fade in gradually through the final separation range',()=>{
 const reveal=runInNewContext(scene.slice(scene.indexOf('function reveal('),scene.indexOf('function mountNames('))+';reveal')
 assert.equal(reveal(60),0)
 assert.equal(reveal(68),.5)
 assert.equal(reveal(75),1)
 for(let i=0;i<100;i++)assert.ok(reveal(i)<=reveal(i+1))
})

test('clicking the dial knob, display or a copy of the capacitor finds its details',()=>{
 const {root,parts,camera}=model
 const canvas={getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})}
 const hit=runInNewContext(scene.slice(scene.indexOf('function hitPart('),scene.indexOf('function pointAt('))+';hitPart',{...model,canvas})
 Object.assign(camera,{top:50,bottom:-50,left:-50,right:50})
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 root.updateMatrixWorld(true)
 for(const [index,expected] of [[4,4],[1,1],[16,14]]){
  const pos=parts[index].g.position
  assert.equal(hit({clientX:50+pos.x,clientY:50-pos.y}),expected)
 }
 assert.equal(hit({clientX:0,clientY:0}),undefined)
})
