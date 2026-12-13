import { modelContact } from './catalog.js';
import { createScene } from './scene.js';

// Insulation colour is a local visual aid. It never sets a wire's electrical role.
export const colours = {
  Black:'#181818', Brown:'#834728', Red:'#e32c28', Orange:'#f78019',
  Yellow:'#ffdb26', Green:'#07925a', Blue:'#2266da', Purple:'#8150cc',
  Grey:'#86888a', White:'#ffffff', Pink:'#ef6b9f'
};

export function colourPicker(initial = '') {
  return `<label class="jumper-choice"><span>Jumper colour</span>
    <i aria-hidden="true"></i><select>
    <option value="">Not set</option>
    ${Object.keys(colours).map(name=>`<option${initial===name?' selected':''}>${name}</option>`).join('')}
    </select><small>This browser only</small></label>`;
}

export function bindColour(root, key) {
  const select = root.querySelector('.jumper-choice select');
  const note = root.querySelector('.jumper-choice small');
  const local = note.textContent;
  function paint() {
    const name = select.value;
    root.style.setProperty('--wire', colours[name] || 'var(--soft)');
    root.style.setProperty('--edge', ['White','Yellow','Pink','Orange'].includes(name) ? '#565656' : '#f6f6f6');
    root.style.setProperty('--pattern', name ? 'none' : '7 5');
  }
  try {
    const saved = localStorage.getItem(key);
    if (saved === '' || Object.hasOwn(colours,saved)) select.value = saved;
  } catch { note.textContent = 'This view only'; }
  paint();
  select.onchange = () => {
    paint();
    try {
      localStorage.setItem(key,select.value);
      note.textContent = local;
    } catch { note.textContent = 'This view only'; }
  };
}

// Arguments are escaped by the caller. Restrict paired views to a board and a display.
export function pairHtml(board,screen,boardName,screenName) {
  return `<div class="tools"><div role="group" aria-label="View"><button type="button" aria-pressed="true" data-jumper-view="0">Front</button><button type="button" aria-pressed="false" data-jumper-view="1">Back</button><button type="button" aria-pressed="false" data-jumper-view="2">3D</button></div>
<small class="orientation">USB socket up · Screen pins down</small></div>
<div class="jumper-stage">
<canvas aria-label="${boardName}, ${board}"></canvas><canvas aria-label="${screenName}, ${screen}"></canvas>
<svg class="jumper-trace" aria-hidden="true"><g fill="none" stroke-linecap="round"><path stroke="var(--edge)" stroke-width="6"/><path stroke="var(--wire)" stroke-width="4" stroke-dasharray="var(--pattern)"/></g>
<g fill="var(--wire)" stroke="var(--edge)" stroke-width="2"><circle r="6"/><circle r="6"/></g></svg>
</div>
<figcaption class="pair"><div><b>${board}</b><small>${boardName}</small><span class="location"></span></div><div><b>${screen}</b><small>${screenName}</small><span class="location"></span></div></figcaption>
`;
}

// Only for a detached jumper. Source: Fluke's continuity test guide, linked in the sample.
export const meterHelp = `<p>Keep both ends out of the circuit. Use the meter’s continuity mode. It beeps when the tips have an electrical path between them.</p>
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
`;

export function mountPair(root,contacts) {
  const stage = root.querySelector('.jumper-stage');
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
    for (const p of root.querySelector('.jumper-trace').querySelectorAll('path')) p.setAttribute('d',path);
    root.querySelector('.jumper-trace').querySelectorAll('circle').forEach((c,i)=>{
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
    root.querySelector('.orientation').textContent = view===2 ? 'Drag to turn both parts' : 'USB socket up · Screen pins down';
    root.querySelectorAll('.location').forEach((el,i)=>{
      const {model, index}=contacts[i];
      if(view===2) el.textContent = '';
      else if(model.family==='board') {
        const left = (index < model.rows) !== (view===1);
        el.textContent = (left?'Left':'Right') + ' · Row ' + (index%model.rows+1);
      } else {
        el.textContent = 'Pin ' + (index+1) + ' from the ' + (view===1?'right':'left');
      }
    });
    root.querySelectorAll('[data-jumper-view]').forEach(b=>b.setAttribute('aria-pressed', Number(b.dataset.jumperView)===view));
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
  root.querySelectorAll('[data-jumper-view]').forEach(b=>b.onclick=()=>turn(Number(b.dataset.jumperView),true));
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
  const observer=new ResizeObserver(paint);
  observer.observe(stage);
  turn(0);
  return {turn, destroy(){observer.disconnect();cancelAnimationFrame(frame);}};
}

export function jumperKey(project, net, group) {
  // Retire the choice if either endpoint changes. Reversing the list is harmless.
  return 'pinbin:jumper:v1:' + JSON.stringify([project, net, group.map(pair=>JSON.stringify(pair)).sort()]);
}

export function pairedEnds(stops) {
  if (stops.length !== 2) return null;
  const ends = stops.map(({item,pin,ref})=>({ref, contact:modelContact(item,pin)}));
  const board = ends.find(e=>e.contact?.model.family==='board');
  const screen = ends.find(e=>e.contact?.model.family==='screen');
  return board && screen ? [board,screen] : null;
}
