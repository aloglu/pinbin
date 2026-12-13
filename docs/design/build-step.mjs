// Run node docs/design/build-step.mjs > /tmp/pinbin-build.html for a standalone copy.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { modelContact } from '../../app/static/js/components/catalog.js';
import { createScene } from '../../app/static/js/components/scene.js';

import { colours, colourPicker, bindColour } from '../../app/static/js/components/jumper.js';
const asset = path => readFileSync(new URL('../../app/static/' + path, import.meta.url));
// Sample only. Pin order from the desk project, Seeed pin map and owner's module photo.
// https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/
// Meter procedure: https://www.fluke.com/en-gb/learn/blog/digital-multimeters/how-to-test-for-continuity
const board = {kind:'mcu', usb:'top', arduino_board:'XIAO_ESP32S3',
  pins:'D0 D1 D2 D3 D4 D5 D6 5V GND 3V3 D10 D9 D8 D7'.split(' ').map((label,i)=>({label,side:i<7?'L':'R'}))};
const screen = {kind:'display', arduino_header:'Adafruit_GC9A01A.h',
  pins:'RST CS DC SDA SCL GND VCC'.split(' ').map(label=>({label}))};
const contacts = [modelContact({electrical_facts:board},'D1'), modelContact({electrical_facts:screen},'DC')];

export const prototype = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pinbin · Kadran · Display signal</title>
<style>
@font-face{font-family:Instrument;src:url(data:font/woff2;base64,${asset('fonts/instrument-sans-latin-wght-normal.woff2').toString('base64')})}
@font-face{font-family:Plex;src:url(data:font/woff2;base64,${asset('fonts/ibm-plex-mono-latin-500-normal.woff2').toString('base64')})}
:root{--ink:var(--foreground,#171814);--rule:var(--border,#cecec5);--soft:var(--muted-foreground,#50514a);--sheet:var(--card,#f3f3ee);--wire:#8150cc}
:root[data-theme=dark]{background:var(--background,#121212);--ink:#f4f4eb;--rule:#565750;--sheet:#272823;--soft:#ccccbf;--wire:#bc92ff;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0}
[hidden]{display:none!important}
main{max-width:950px;margin:auto;color:var(--ink);font:500 16px/1.45 Instrument,sans-serif}
header,footer,.tools,.pair,.action{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{border-bottom:1px solid var(--rule);padding:10px 0 14px}
header svg{width:96px;color:#cd210e}
:root[data-theme=dark] header svg{color:#ff6550}
small,.mono,header,summary,button{font:500 13px/1.4 Plex,monospace}
header span{flex:1}
h1{font-size:clamp(32px,6vw,54px);letter-spacing:-.032em;word-spacing:.055em;line-height:1.04;margin:17px 0 9px}
p{margin:6px 0 12px}
.caution{border-left:4px solid #e49218;padding-left:12px;margin:17px 0}
.tools{flex-wrap:wrap}
button{color:inherit;background:none;border:0;cursor:pointer;padding:9px 13px;min-height:40px;border-radius:4px}
button:hover,summary:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}
button[aria-pressed=true],button.primary{background:var(--ink);color:var(--background,#fff)}
:root[data-theme=dark] button:is([aria-pressed=true],.primary){color:#191916}
button.primary{padding:12px 18px;font-size:14px}
button:focus-visible,summary:focus-visible{outline:2px solid var(--wire);outline-offset:2px}
figure{margin:18px 0 14px;background:var(--sheet);border-radius:var(--radius,10px);padding:14px 16px}
.stage{display:grid;grid-template-columns:1fr 1fr;position:relative;background:radial-gradient(circle,color-mix(in srgb,var(--ink) 13%,transparent) 1px,transparent 1.1px) center/16px 16px;margin:8px 0}
canvas{width:100%;height:clamp(210px,41vw,345px);display:block;min-width:0}
.drag canvas{touch-action:none;cursor:grab}
#trace{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.pair{gap:0;text-align:center}
.pair div{flex:1}
.pair b{font:500 22px Plex;letter-spacing:-1px}
.pair small{display:block;color:var(--soft)}
#meter svg{width:100%;display:block;max-height:228px}
details{border-top:1px solid var(--rule)}
summary{padding:14px 0;cursor:pointer}
details p{max-width:66ch}
.action,footer{border-top:1px solid var(--rule);padding:14px 0}
footer{color:var(--soft);font-size:13px}
#progress{color:var(--soft)}
ol{padding-left:24px}li{margin:7px 0}
@media(max-width:520px){
header{gap:8px}header svg{width:73px}header,small,.mono,summary{font-size:12px}
figure{padding:12px 8px}.tools{justify-content:center;gap:4px}
button{padding:8px 11px}.pair small{font-size:12px}.action{flex-wrap:wrap}
}
${asset('css/jumper.css')}
</style>
<main>
<header>${readFileSync(new URL('./wordmark.svg',import.meta.url))}<span>Kadran / Build</span>Signal wire</header>
<h1>Connect D1 to DC</h1>
<p>This wire tells the screen when to expect a command and when to expect picture data.</p>
<p class="caution"><strong>Keep power off.</strong> Unplug the USB cable. Disconnect any battery. Set any switch to OFF. Check the ground (GND) wires first.</p>
${colourPicker('Purple')}
<figure id="parts">
<div class="tools"><div role="group" aria-label="View"><button aria-pressed="true" data-view="0">Front</button><button aria-pressed="false" data-view="1">Back</button><button aria-pressed="false" data-view="2">3D</button></div>
<small id="orientation">USB socket up · Screen pins down</small></div>
<div class="stage">
<canvas aria-label="XIAO board, D1"></canvas><canvas aria-label="Round display, DC"></canvas>
<svg id="trace" aria-hidden="true"><g fill="none" stroke-linecap="round"><path stroke="var(--edge)" stroke-width="6"/><path stroke="var(--wire)" stroke-width="4" stroke-dasharray="var(--pattern)"/></g>
<g fill="var(--wire)" stroke="var(--edge)" stroke-width="2"><circle r="6"/><circle r="6"/></g></svg>
</div>
<figcaption class="pair"><div><b>D1</b><small>XIAO ESP32S3</small><span id="boardSide">Left · 2nd from top</span></div><div><b>DC</b><small>Round display</small><span id="screenSide">3rd from left</span></div></figcaption>
</figure>
<section id="meter" hidden>
<h2>Check the loose wire</h2>
<p>Keep both ends out of the circuit. Use the meter’s continuity mode. It beeps when the tips have an electrical path between them.</p>
<figure>
<svg viewBox="0 0 540 180" role="img" aria-label="Black tip on the exposed pin. Red tip on the metal contact in the socket window.">
<g fill="var(--ink)" font-family="Plex" font-size="16"><text x="12" y="22">Black probe</text><text x="402" y="22">Red probe</text><text x="50" y="166">Pin</text><text x="369" y="166">Socket window</text></g>
<path d="M142 122 Q260 72 399 122" stroke="var(--wire)" stroke-width="10" fill="none"/>
<path d="M59 122H130" stroke="#ad924e" stroke-width="6"/>
<g fill="#28292b" stroke="#777"><rect x="94" y="109" width="56" height="26" rx="3"/><rect x="392" y="109" width="70" height="26" rx="3"/></g>
<rect x="419" y="115" width="21" height="13" fill="#c6a04f"/>
<g stroke="#919291" stroke-width="4"><path d="M72 87v32M429 87v32"/></g>
<path stroke="#171717" stroke-width="17" d="M72 37v57"/><path stroke="#d33922" stroke-width="17" d="M429 37v57"/>
</svg></figure>
<ol><li>Put the black lead in the common socket (COM). Put the red lead in VΩ. Check the socket labels in your meter manual.</li>
<li>Touch the tips together. Check for a beep. Separate them.</li>
<li>Touch the black tip to the metal pin. Touch the red tip to the metal in the socket window. Do not force the tip into the socket.</li>
<li>Listen for a steady beep. If the metal is hidden, use a spare header pin that fits the socket.</li></ol>
<details><summary>No beep or a broken sound?</summary><p>Check that the tips touch bare metal. Try another wire if the sound still stops. A beep alone cannot tell you if the plug fits tightly.</p></details>
</section>
<section id="wire">
<p id="instruction">Use one jumper wire. Put the metal pin in a free hole in the same breadboard row as D1. Stay on the same side of the centre gap. Push the socket onto DC.</p>
<details><summary>Why this wire matters</summary><p>For example, the screen can receive a command to draw a picture. Then it needs the colour of each dot. DC tells the screen which kind of information comes next.</p></details>
<details><summary>From Kadran · Stripes on the screen</summary><p>The first screen showed pale stripes. The purple wire looked damaged. A replacement wire fixed the picture. If you see stripes, disconnect power before you inspect the wire. Other faults can cause stripes too.</p></details>
</section>
<div class="action"><button id="alternate">Check loose wire</button><button class="primary" id="next">Check the fit →</button></div>
<footer><span id="progress" role="status"></span><small>Prototype · Local only</small></footer>
</main>
<script>
const colours = ${JSON.stringify(colours)};
${bindColour.toString()}
bindColour(document.querySelector('main'),'pinbin:sample:colour:'+location.pathname);
${createScene.toString()}
(${interact.toString()})(${JSON.stringify(contacts)});
</script></html>`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(prototype);

function interact(contacts) {
  const get = id => document.getElementById(id);
  const stage = document.querySelector('.stage');
  const canvases = [...stage.querySelectorAll('canvas')];
  const scenes = contacts.map(({model, labels},i) => createScene(canvases[i], model, labels));
  let view = 0, yaw = 0, pitch = 0, drag, frame;
  function paint() {
    if (!stage.clientWidth) return;
    const width = stage.clientWidth / 2, height = stage.clientHeight;
    const pose = [yaw,pitch,0,Math.min(1.09, height / width * 1.12)];
    const [[x,y],[u,v]] = scenes.map((scene,i) => scene.paint({
      index:contacts[i].index, compact:width<240, clock:false
    },pose));
    const a = u + width, b = height - 7;
    const edge = x < width/2 ? 5 : width-5;
    const path = 'M'+x+' '+y+' Q'+edge+' '+y+' '+edge+' '+(y+22)+
      ' V'+(b-23)+' Q'+edge+' '+b+' '+(edge+24)+' '+b+
      ' H'+(a-26)+' Q'+a+' '+b+' '+a+' '+v;
    for (const p of get('trace').querySelectorAll('path')) p.setAttribute('d',path);
    get('trace').querySelectorAll('circle').forEach((c,i)=>{
      c.setAttribute('cx', i?a:x);
      c.setAttribute('cy', i?v:y);
    });
  }
  function turn(mode, animate=false) {
    cancelAnimationFrame(frame);
    view = mode;
    const startYaw=yaw, startPitch=pitch;
    const delta=[0,Math.PI,-.46][view]-yaw;
    const arc=Math.atan2(Math.sin(delta),Math.cos(delta));
    const started=performance.now();
    const duration=animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 340 : 0;
    stage.classList.toggle('drag',view===2);
    get('orientation').textContent = view===2 ? 'Drag to turn both parts' : 'USB socket up · Screen pins down';
    get('boardSide').textContent = ['Left · 2nd from top','Right · 2nd from top','Pin D1'][view];
    get('screenSide').textContent = ['3rd from left','3rd from right','Pin DC'][view];
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed', Number(b.dataset.view)===view));
    function tick(now) {
      const t=duration ? Math.min(1,Math.max(0,(now-started)/duration)) : 1;
      const eased=t*t*(3-2*t);
      yaw=startYaw+arc*eased;
      pitch=startPitch+((view===2 ? .46 : 0)-startPitch)*eased;
      paint();
      if(t<1) frame=requestAnimationFrame(tick);
    }
    tick(started);
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>turn(Number(b.dataset.view),true));
  stage.onpointerdown = e=>{
    if (view!==2) return;
    cancelAnimationFrame(frame);
    stage.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,yaw,pitch];
  };
  stage.onlostpointercapture=()=>{ drag=null; };
  stage.onpointermove=e=>{
    if (!drag || view!==2) return;
    yaw=drag[2]+(e.clientX-drag[0])*.012;
    pitch=Math.max(-1,Math.min(1,drag[3]+(e.clientY-drag[1])*.012));
    paint();
  };
  new ResizeObserver(paint).observe(stage);
  const key='pinbin:sample:kadran:dc:v1:'+location.pathname;
  const original=get('instruction').textContent;
  let step=0;
  try { step=Number(localStorage.getItem(key)); } catch {}
  function show(n) {
    step=n;
    const meter=n===3;
    get('parts').hidden=get('wire').hidden=meter;
    get('meter').hidden=!meter;
    get('instruction').textContent=[original,
      'Keep power off. Check both ends. The plugs must fit tightly. Make sure no bare metal touches a nearby pin. If a plug slips out, replace the wire.',
      'You marked this wire complete. Keep power off. The other wires and safety checks are outside this example.'][n] || original;
    get('alternate').textContent=['Check loose wire','Back to wire','Review wire','Back to wire'][n];
    get('next').textContent=['Check the fit →','Mark wire complete','Undo completion','Return to pins →'][n];
    get('next').hidden=meter;
    get('progress').textContent=['Connect the wire','Check the fit','Wire complete','Optional wire test'][n];
    try { localStorage.setItem(key,String(n)); }
    catch { get('progress').textContent+=' · This session only'; }
    if (!meter) turn(0);
  }
  get('alternate').onclick=()=>{
    show(step===0?3:0);
    (step===3?get('meter'):get('parts')).scrollIntoView({block:'nearest'});
  };
  get('next').onclick=()=>{
    show(step===2?1:step+1);
    get('instruction').scrollIntoView({block:'nearest'});
  };
  show([0,1,2,3].includes(step)?step:0);
}
