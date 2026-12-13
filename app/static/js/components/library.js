import { esc, state } from '../state.js';
import { boardContacts, models, position, stripLabel } from './catalog.js';
import { createScene } from './scene.js';

const home = [-0.42, 0.6, 1, 1];
const control = (action, text, active) =>
  `<button type="button" data-cmd="${action}"${active == null ? '' : ` aria-pressed="${active}"`}>${esc(text)}</button>`;

class ComponentLibrary extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <nav aria-label="Component models">${models.map(m => control(m.id, m.tab)).join('')}</nav>
      <div class="cl-hero">
        <div>
          <h3></h3>
          <div class="cl-summary" aria-live="polite"></div>
        </div>
        <canvas tabindex="0" aria-label="Component model. In 3D, drag or use the arrow keys to rotate."></canvas>
      </div>
      <div class="cl-views">
        ${control('orbit', '3D')}${control('front', 'Front')}${control('back', 'Back')}
        <div class="cl-zoom">${['out', 'in', 'reset'].map((name, i) =>
          `<button type="button" data-cmd="${name}" aria-label="${['Zoom out','Zoom in','Reset view'][i]}">
            <svg viewBox="0 0 24 24" aria-hidden="true">${i === 2 ? '<path d="M3 3v7h7M3.3 10a9 9 0 1 1 1 7"/>' :
              `<circle cx="10" cy="10" r="7.5"/><path d="M15.5 15.5 22 22M6 10h8${i ? 'M10 6v8' : ''}"/>`}</svg></button>`).join('')}</div>
      </div>
      <div class="cl-keys"></div>
      <p class="cl-note"></p><div class="cl-source"></div>`;
    this.canvas = this.querySelector('canvas');
    this.onclick = e => {
      const button = e.target.closest('[data-cmd]');
      if (button) this.action(button.dataset.cmd);
    };
    this.canvas.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0 || this.frame) return;
      this.canvas.setPointerCapture(e.pointerId);
      this.start = [e.clientX, e.clientY, ...this.pose];
    };
    this.canvas.onpointermove = e => {
      if (!this.start || !e.isPrimary || this.view !== 'orbit') return;
      const [x,y,a,b] = this.start;
      this.rotate(a + (e.clientX-x)*0.012, b + (e.clientY-y)*0.012);
    };
    this.canvas.onlostpointercapture = () => { this.start = null; };
    this.canvas.onpointerup = e => {
      if (!this.start || !e.isPrimary || Math.hypot(e.clientX-this.start[0], e.clientY-this.start[1]) > 6) return;
      const box = this.canvas.getBoundingClientRect();
      const i = this.scene.pick(e.clientX-box.left, e.clientY-box.top);
      if (!this.context?.contact && i !== null) this.action(this.model.family === 'button' ? 'press' : String(i));
    };
    this.canvas.onkeydown = e => {
      if (this.view !== 'orbit' || !e.key.startsWith('Arrow')) return;
      e.preventDefault();
      this.rotate(this.pose[0] + 0.2*((e.key === 'ArrowRight')-(e.key === 'ArrowLeft')),
        this.pose[1] + 0.2*((e.key === 'ArrowDown')-(e.key === 'ArrowUp')));
    };
    if (this.context) this.querySelector('nav').remove();
    this.select(this.context?.model || models.find(m => m.id === state.bench.model) || models[0]);
    this.resize = new ResizeObserver(() => this.draw());
    this.resize.observe(this.canvas);
    this.timer = setInterval(() => {
      if (!document.hidden && this.model.family === 'screen' && this.clock && this.view !== 'back') this.draw(true);
    }, 1000);
  }

  disconnectedCallback() {
    this.resize.disconnect();
    clearInterval(this.timer);
    cancelAnimationFrame(this.frame);
  }

  select(model) {
    this.model = model;
    if (!this.context) state.bench.model = model.id;
    const records = this.context ? [this.context.item] : state.parts;
    this.labels = model.family === 'board' ? boardContacts(model, records) : null;
    this.scene = createScene(this.canvas, model, this.labels);
    this.index = this.context?.contact?.index ?? 0;
    this.clock = !this.context?.contact;
    this.strips = true;
    this.down = false;
    this.querySelector('h3').textContent = model.title;
    const clockNote = model.clockNote && !this.context?.contact ? ' ' + model.clockNote : '';
    this.querySelector('.cl-note').textContent = (model.note + clockNote).replaceAll('`', '');
    this.querySelector('.cl-source').innerHTML = model.url ?
      `<a href="${esc(model.url)}" target="_blank" rel="noopener">${esc(model.source)}</a>` : esc(model.source);
    this.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cmd === model.id));
    this.setView(this.context?.contact || model.family === 'breadboard' ? 'front' : 'orbit', false);
  }

  draw(tick = false) { this.scene.paint(this, this.pose, tick); }

  rotate(a,b) {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pose = [a, Math.max(-1.43, Math.min(1.43,b)), 1, this.pose[3]];
    this.draw();
  }

  setView(view, animate = true) {
    this.view = view;
    this.start = null;
    this.canvas.style.touchAction = view === 'orbit' ? 'none' : 'pan-y';
    this.querySelectorAll('.cl-views > button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cmd === view));
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    const from = this.pose;
    const to = view === 'orbit' ? [...home] : [view === 'back' ? Math.PI : 0, 0, 0, 1];
    this.update();
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.pose = to;
      this.draw();
      return;
    }
    const start = performance.now();
    to[0] += 2*Math.PI*Math.round((from[0]-to[0])/(2*Math.PI));
    const turn = now => {
      const t = Math.min(1, Math.max(0, (now-start)/380));
      this.pose = from.map((v,i) => v+(to[i]-v)*t*t*(3-2*t));
      this.draw();
      this.frame = t < 1 ? requestAnimationFrame(turn) : 0;
    };
    this.frame = requestAnimationFrame(turn);
  }

  action(cmd) {
    const model = models.find(m => m.id === cmd);
    if (model) return this.select(model);
    if (['front','back','orbit','reset'].includes(cmd)) return this.setView(cmd === 'reset' ? 'orbit' : cmd);
    if (cmd === 'in' || cmd === 'out') {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.pose[3] = Math.max(0.65, Math.min(1.6, this.pose[3] + (cmd === 'in' ? 0.15 : -0.15)));
    } else if (cmd === 'press') this.down = !this.down;
    else if (cmd === 'clock') {
      this.clock = this.view === 'back' || !this.clock;
      if (this.view === 'back') return this.setView('front');
    } else if (cmd === 'strips') this.strips = !this.strips;
    else if (cmd === 'side') this.index = (this.index + this.model.columns) % (2*this.model.columns);
    else if (cmd === 'prev' || cmd === 'next') {
      const n = this.model.columns;
      this.index = Math.floor(this.index/n)*n + (this.index + n + (cmd === 'prev' ? -1 : 1))%n;
    } else this.index = Number(cmd);
    if (this.model.family === 'breadboard' && this.view === 'back' && !['in','out'].includes(cmd)) return this.setView('front');
    this.update();
    this.draw();
  }

  update() {
    const m = this.model, i = this.index, back = this.view === 'back';
    let title, text, buttons;
    const key = (label, n) => control(n, label, n === i);
    if (m.family === 'board') {
      const names = this.labels || Array.from({length: 2*m.rows}, (_, n) => position(m,n,back));
      title = names[i];
      const face = back ? 'Back' : 'Front';
      text = this.labels ? face + ' · ' + position(m,i,back) + ' · ' +
        (this.context ? 'Pin name from this part.' : 'Pin name from inventory.') :
        'Positions only. There is no clear pin map for this board.';
      if (this.view === 'orbit' && !this.labels) text += ' Positions refer to the front.';
      const marking = m.markings?.[i];
      if (marking && marking !== title) text += ' The sample photo shows ' + marking + ' here.';
      const left = names.slice(0,m.rows).map(key);
      const right = names.slice(m.rows).map((label,n) => key(label,n+m.rows));
      buttons = (back ? right.concat(left) : left.concat(right)).join('');
    } else if (m.family === 'screen') {
      const [pin, role, explanation] = m.contacts[i];
      title = pin + ' · ' + role;
      text = explanation;
      const keys = m.contacts.map(([label],n) => key(label,n));
      const visible = this.clock && !back;
      buttons = (back ? keys.reverse() : keys).join('') + control('clock', visible ? 'Hide clock' : 'Show clock', visible);
    } else if (m.family === 'button') {
      title = this.down ? 'Contacts touch' : 'Contacts apart';
      text = 'Legs 1 and 2 form one pair. Legs 3 and 4 form the other. A press joins the pairs.';
      buttons = control('press', this.down ? 'Release button' : 'Press button', this.down) +
        `<svg viewBox="0 0 240 80" aria-label="Contact pairs" role="img">
          <path d="M30 16H210M30 64H210M120 16V28M120 64V52"/>
          <path class="cl-contact" d="M120 52L${this.down ? 120 : 98} 28"/>
          <text x="8" y="21">1</text><text x="220" y="21">2</text>
          <text x="8" y="69">3</text><text x="220" y="69">4</text></svg>`;
    } else {
      title = stripLabel(m,i);
      text = 'Select a hole on the front. The red strip shows the five holes that share a connection.';
      buttons = control('prev','Previous') + control('side','Other side') + control('next','Next') +
        control('strips', this.strips ? 'Hide other strips' : 'Show all strips', this.strips);
    }
    this.querySelector('.cl-summary').innerHTML = `<b>${esc(title)}</b><p>${esc(text)}</p>`;
    const keys = this.querySelector('.cl-keys');
    const focused = keys.contains(document.activeElement) && document.activeElement.dataset.cmd;
    keys.dataset.family = m.family;
    // A wire view always follows the selected endpoint, even during rotation.
    keys.hidden = Boolean(this.context?.contact);
    keys.innerHTML = keys.hidden ? '' : buttons;
    if (focused) keys.querySelector(`[data-cmd="${focused}"]`)?.focus({preventScroll:true});
  }
}

customElements.define('component-library', ComponentLibrary);
