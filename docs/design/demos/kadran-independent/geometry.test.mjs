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
  + '\n;({contacts, mounts, mates, leads, audit})', {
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
