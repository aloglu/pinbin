// Part drawings. Every drawing is a top view in millimetres, at one shared scale.
// Sizes marked est are typical values for the part type, not measurements of a copy.
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="mt" x2="0" y2="1"><stop stop-color="#f4f5f6"/><stop offset=".45" stop-color="#c3c7cb"/><stop offset="1" stop-color="#8c9298"/></linearGradient>
<linearGradient id="mh"><stop stop-color="#9aa0a6"/><stop offset=".35" stop-color="#eff1f2"/><stop offset="1" stop-color="#8f959b"/></linearGradient>
<radialGradient id="can" cx=".38" cy=".3" r=".8"><stop stop-color="#fbfbfb"/><stop offset=".6" stop-color="#c2c6ca"/><stop offset="1" stop-color="#83898f"/></radialGradient>
<radialGradient id="mesh" cx=".4" cy=".35" r=".75"><stop stop-color="#6c7176"/><stop offset="1" stop-color="#26292c"/></radialGradient>
<radialGradient id="dome" cx=".38" cy=".32" r=".75"><stop stop-color="#fff"/><stop offset=".7" stop-color="#e6e8e6"/><stop offset="1" stop-color="#b8bcb9"/></radialGradient>
<linearGradient id="blk" x2="0" y2="1"><stop stop-color="#4a4e52"/><stop offset=".25" stop-color="#2b2e31"/><stop offset="1" stop-color="#17191b"/></linearGradient>
<linearGradient id="gloss" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
<pattern id="grille" width=".9" height=".9" patternUnits="userSpaceOnUse"><circle cx=".45" cy=".45" r=".25" fill="#0c0e10"/></pattern>
</defs></svg>`;
const n2 = v => +v.toFixed(3);
const R = (x, y, w, h, f, r = 0, a = '') => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${r}" fill="${f}" ${a}/>`;
const C = (x, y, r, f, a = '') => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${r}" fill="${f}" ${a}/>`;
const L = (d, s, w, a = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${a}/>`;
const T = (x, y, s, t, f = '#fff', a = '') => `<text class="silk" x="${n2(x)}" y="${n2(y)}" font-size="${s}" fill="${f}" text-anchor="middle" ${a}>${t}</text>`;
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const sh = (x, y, w, h, r = 0, d = .8) => `<rect class="sh" x="${n2(x + d * .7)}" y="${n2(y + d)}" width="${w}" height="${h}" rx="${r}"/>`;
const shc = (x, y, r, d = .8) => `<circle class="sh" cx="${x + d * .7}" cy="${y + d}" r="${r}"/>`;
const pcb = (w, h, f, r = 1, x = 0, y = 0) => sh(x, y, w, h, r) + R(x, y, w, h, f, r, 'class="ol"') + `<rect x="${x + .15}" y="${y + .15}" width="${w - .3}" height="${h - .3}" rx="${r}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".2"/>`;
const pad = (x, y) => C(x, y, .85, '#d9ae4a', 'class="ol"') + C(x, y, .48, '#22282a');
const mount = (x, y, r = 1.4) => C(x, y, r + .5, '#e7d9a8', 'opacity=".75"') + C(x, y, r, 'var(--floor,#ccc)');
const chip = (x, y, w, h, pins = 0) => (pins ? seq(pins, i => R(x - .7, y + (i + .5) * h / pins - .15, w + 1.4, .3, '#c9cdd1')) : '') + R(x, y, w, h, 'url(#blk)', .25) + C(x + .7, y + .7, .28, '#5c6165');
const smd = (x, y, w = 1.6, h = .8, f = '#b89b72') => R(x, y, w, h, '#d7dadd', .1) + R(x + w * .22, y, w * .56, h, f);
const pinDown = (x, y, l = 6) => R(x - .32, y, .64, l, '#a4aab0', .15, 'class="ol"') + R(x - .2, y, .18, l, '#eef0f1');
const strip = (x, y, n, v) => v ? R(x - 1.27, y - 1.27, 2.54, n * 2.54, '#1d1f21', .3) : R(x - 1.27, y - 1.27, n * 2.54, 2.54, '#1d1f21', .3);
const BAND = ['#16110f', '#7a4021', '#d42a22', '#f07f1b', '#f5cf23', '#2f9a44', '#2a5fc4', '#7d43a8', '#83878b', '#f3f3f0'];

function resistor(ohm) {
  let e = 0, v = ohm; while (v >= 100) { v /= 10; e++; } const d = String(Math.round(v)).padStart(2, '0');
  const bands = [[8.9, BAND[+d[0]]], [10.7, BAND[+d[1]]], [12.3, BAND[e]], [14.9, '#c9a03c']];
  const body = 'M7.6 .25C8.6 .25 9 .45 9.9 .45H14.1C15 .45 15.4 .25 16.4 .25Q17.2 .25 17.2 1.4 17.2 2.55 16.4 2.55C15.4 2.55 15 2.35 14.1 2.35H9.9C9 2.35 8.6 2.55 7.6 2.55Q6.8 2.55 6.8 1.4 6.8 .25 7.6 .25Z';
  // The body is centred on 0,0 and is 6.8 mm long.
  return `<g transform="scale(.65 .95) translate(-12 -1.4)"><path class="sh" d="${body}" transform="translate(.7 .7)"/><path d="${body}" fill="#e6cda0" class="ol"/>` +
    bands.map(([x, c], i) => R(x, i == 0 ? .3 : .45, i == 3 ? .8 : .95, i == 0 ? 2.2 : 1.9, c)).join('') + `<path d="${body}" fill="url(#gloss)" class="gl"/></g>`;
}
const ledHead = (c, d) => shc(3, 3, 2.9) + `<path d="M.3 3A2.9 2.9 0 0 1 5.9 2.2V3.9A2.9 2.9 0 0 1 .3 3Z" fill="${d}" class="ol"/>` + C(3, 3, 2.45, c) + R(1.9, 2.2, .9, 1.7, '#fff', .2, 'opacity=".45"') + R(3.2, 2.5, .6, 1.1, '#fff', .2, 'opacity=".35"') +
  `<path d="M1.2 2.4A2 2 0 0 1 3 1" fill="none" stroke="#fff" stroke-width=".5" stroke-linecap="round" opacity=".85"/>`;
const led = (c, d) => L('M1.73 5V17.6M4.27 5V15', '#a9aeb3', .55) + ledHead(c, d);
const ART = {
  pico: [21, 52.3, () => {
    const o = 1.3; let s = `<g transform="translate(0 ${o})">` + pcb(21, 51, '#1f7a45', .6);
    s += L('M4 6V14L6 16M17 8V20L14.5 22M5 34V42L8 45M16 32V41M8 30V36M12.6 30V38', '#3f9a62', .22);
    s += seq(20, i => { const y = 1.37 + i * 2.54; return [0, 21].map((e, k) => R(k ? 19.4 : 0, y - .8, 1.6, 1.6, '#d9ae4a', .1) + pad(k ? 19.39 : 1.61, y)).join(''); });
    s += [[4.8, 2], [16.2, 2], [4.8, 49], [16.2, 49]].map(p => mount(p[0], p[1], 1.05)).join('');
    s += R(6.6, -1.3, 7.8, 5.9, 'url(#mt)', .5, 'class="ol"') + R(7.1, -1.3, 6.8, .5, '#6f757a') + R(8.2, 1.2, .5, 1.9, '#7f858a') + R(12.3, 1.2, .5, 1.9, '#7f858a');
    s += R(4.7, 9.6, 3.7, 4.6, '#d9dcde', .3) + R(5.2, 10.4, 2.7, 3, '#f7f7f5', .5) + T(6.55, 15.9, 1.1, 'BOOTSEL') + smd(4.6, 6.3, 1.5, .8, '#e8f3b4') + T(5.4, 8.6, 1, 'LED');
    s += chip(7, 20.6, 7, 7, 12) + T(10.5, 24.6, 1.3, 'RP2040', '#9ca2a7') + chip(12.2, 11, 4, 3, 4) + R(8.6, 31.2, 3.2, 2.5, 'url(#mt)', .4);
    s += [[4.4, 19], [15.4, 17], [15.4, 28.5], [4.4, 25], [4.4, 29], [13.4, 7.2], [13.4, 8.8]].map(p => smd(p[0], p[1])).join('');
    s += T(10.5, 38.6, 1.55, 'Raspberry Pi') + T(10.5, 40.7, 1.55, 'Pico') + [7.96, 10.5, 13.04].map(x => pad(x, 49.1)).join('') + T(10.5, 47.3, 1, 'DEBUG');
    return s + '</g>';
  }],
  esp32: [28, 55, () => pcb(28, 53.6, '#202325', 1) + seq(15, i => pad(1.6, 7 + i * 2.54) + pad(26.4, 7 + i * 2.54)) + [[2.4, 2.4], [25.6, 2.4], [2.4, 50], [25.6, 50]].map(p => mount(...p, 1.3)).join('') +
    R(5, 1.2, 18, 6, '#33383b') + L('M6 5.9V2.2H8.4V5H10.8V2.2H13.2V5H15.6V2.2H22', '#caa347', .5) + R(5.6, 7.4, 16.8, 17.4, 'url(#mt)', .5, 'class="ol"') + T(14, 14.6, 2.1, 'ESP32', '#555b60') + T(14, 17.4, 1.3, 'WROOM-32', '#6b7176') +
    chip(11, 32, 5, 5, 7) + R(8.6, 41, 0, 0, '#000') + smd(7, 30) + smd(19, 30) + smd(7, 34) + smd(19, 34) + [[5.6, 46.4], [18.4, 46.4]].map(([x, y]) => R(x, y, 4, 3, '#c9cdd1', .3) + C(x + 2, y + 1.5, .8, '#1c1e20')).join('') + R(10.2, 48.6, 7.6, 6, 'url(#mt)', .5, 'class="ol"') + T(7.6, 45.4, 1.1, 'EN') + T(20.4, 45.4, 1.1, 'BOOT')],
  sonar: [45, 27, () => { // Pin centres: x = 18.69 + 2.54n
    let s = seq(4, i => pinDown(18.69 + i * 2.54, 19, 7.4)) + pcb(45, 20, '#1a5fa8', 1);
    s += [[2.2, 2.2], [42.8, 2.2], [2.2, 17.8], [42.8, 17.8]].map(p => mount(p[0], p[1], .95)).join('');
    s += R(17.8, 3.4, 9.4, 4, 'url(#mt)', 2, 'class="ol"') + T(22.5, 6, 1.2, '4.000', '#666c71') + T(22.5, 10.6, 1.9, 'HC-SR04', '#fff', 'font-weight="600"');
    s += seq(4, i => smd(18.6 + i * 2.1, 11.7, 1.4, .8, i % 2 ? '#26292c' : '#b89b72'));
    s += ['Vcc', 'Trig', 'Echo', 'Gnd'].map((t, i) => T(18.69 + i * 2.54, 15.8, 1.02, t)).join('') + seq(4, i => C(18.69 + i * 2.54, 17.6, .85, '#d9ae4a') + C(18.69 + i * 2.54, 17.6, .55, '#c9ccce'));
    s += [[9.7, 'T'], [35.3, 'R']].map(([x, t]) => shc(x, 10, 8, 1.1) + C(x, 10, 8, 'url(#can)', 'class="ol"') + C(x, 10, 6.7, '#7e8489') + C(x, 10, 6.3, 'url(#mesh)') + C(x, 10, 6.3, 'url(#grille)') + `<path d="M${x - 5} 7.2A5.8 5.8 0 0 1 ${x - .6} 4.4" stroke="#fff" stroke-opacity=".35" stroke-width=".5" fill="none" stroke-linecap="round"/>`).join('');
    return s + T(18.9, 19.2, 0, '');
  }],
  pir: [32, 30, () => seq(3, i => pinDown(13.46 + i * 2.54, 23, 7)) + pcb(32, 24, '#2b7d4c', .8) + mount(2, 12, .9) + mount(30, 12, .9) + shc(16, 11.6, 11.4, 1.2) + R(4.6, .2, 22.8, 22.8, '#eceeec', 1.4, 'class="ol"') + C(16, 11.6, 10.8, 'url(#dome)') +
    [4, 7.4].map(r => `<circle cx="16" cy="11.6" r="${r}" fill="none" stroke="#a9afac" stroke-width=".25"/>`).join('') + seq(12, i => `<path d="M16 11.6V1" stroke="#a9afac" stroke-width=".22" transform="rotate(${i * 30} 16 11.6)"/>`)],
  dht: [15.5, 30, () => seq(3, i => pinDown(5.21 + i * 2.54, 23, 7)) + pcb(15.5, 24, '#22272a', .8) + sh(1.6, 2, 12.3, 15.6, .5) + R(1.6, 2, 12.3, 15.6, '#3b9bd6', .6, 'class="ol"') + R(1.6, 2, 12.3, 15.6, 'url(#gloss)', .6, 'opacity=".45"') + seq(4, r => seq(6, c => R(2.7 + c * 1.75, 4 + r * 3, 1.25, 2.2, '#1c5b86', .3))) + smd(3, 19) + smd(10, 19) + T(7.75, 22, 1.3, 'DHT11')],
  oled: [27.3, 27.8, () => pcb(27.3, 27.8, '#1c4f9c', .8) + [[2, 2], [25.3, 2], [2, 25.8], [25.3, 25.8]].map(p => mount(...p, 1)).join('') + seq(4, i => pad(9.84 + i * 2.54, 1.7)) + ['GND', 'VCC', 'SCL', 'SDA'].map((t, i) => T(9.84 + i * 2.54, 4.1, .95, t)).join('') + R(.3, 5, 26.7, 17.6, '#0c0e10', .3, 'class="ol"') + R(2.4, 6.6, 22.5, 11.6, '#04070a') + `<g fill="#8fe3ff">${T(9.6, 13.7, 5.2, '21.5', '#8fe3ff', 'font-weight="600"')}${T(20, 13.7, 2.6, '°C', '#8fe3ff')}</g>` + `<path d="M.3 5H17L8 22.6H.3Z" fill="#fff" opacity=".07"/>`],
  seg: [42, 24, () => pcb(42, 24, '#1f2224', .8) + [[2, 2], [40, 2], [2, 22], [40, 22]].map(p => mount(...p, 1)).join('') + sh(6, 4, 30.2, 14.2, .3) + R(6, 4, 30.2, 14.2, '#15171a', .4, 'class="ol"') + [8, 14.9, 22.6, 29.5].map((x, i) => { const on = [[1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 0, 0, 1]][i], p = [[1, 0, 3, .9], [4, .8, .9, 4], [4, 5.6, .9, 4], [1, 9.5, 3, .9], [0, 5.6, .9, 4], [0, .8, .9, 4], [1, 4.8, 3, .9]]; return p.map((q, k) => R(x + q[0], 5.9 + q[1], q[2], q[3], on[k] ? '#ff4434' : '#34383c', .3)).join(''); }).join('') + C(21.2, 9, .6, '#ff4434') + C(21.2, 13, .6, '#ff4434') + seq(4, i => pad(17.2 + i * 2.54, 21.6))],
  ledr: [6.2, 18, () => led('#ef3b2f', '#c4201a')], ledg: [6.2, 18, () => led('#35b757', '#1c8f3d')], ledy: [6.2, 18, () => led('#f7c931', '#d49f10')],
  cer: [7.4, 14, () => L('M2.4 6V13.6M5 6V13.6', '#a9aeb3', .5) + shc(3.7, 3.7, 3.4) + C(3.7, 3.7, 3.4, '#e29a3b', 'class="ol"') + C(3.7, 3.7, 3.4, 'url(#gloss)', 'opacity=".6"') + T(3.7, 4.5, 2.1, '104', '#4b2a08')],
  ely: [11, 24, () => L('M4.2 12V23.6M6.8 12V21', '#a9aeb3', .55) + sh(2, .3, 7, 12.4, .8) + R(2, .3, 7, 12.4, '#263d6e', .9, 'class="ol"') + R(6.9, .3, 1.8, 12.4, '#c9d2e3') + seq(3, i => R(7.4, 2.4 + i * 3.4, .8, .35, '#263d6e')) + R(2, .3, 7, 12.4, 'url(#gloss)', .9, 'class="gl" opacity=".7" transform="rotate(-90 5.5 6.5) translate(-2.7 2.7) scale(1 1)" style="display:none"') + R(2.5, .5, 1, 12, '#fff', .5, 'opacity=".22"') + T(0, 0, 2, '100 µF', '#fff', 'transform="translate(5.4 6.5) rotate(-90)"')],
  diode: [24, 3, () => sh(8.4, .2, 7, 2.6, .4) + L('M.4 1.5H8.6M15.2 1.5H23.6', '#a9aeb3', .7) + R(8.4, .2, 7, 2.6, 'url(#blk)', .5, 'class="ol"') + R(13.4, .2, 1, 2.6, '#cfd3d6') + T(10.9, 1.9, 1, '1N4007', '#c5c9cc')],
  npn: [5.4, 18, () => L('M1.4 5V17.6M2.7 5V17.6M4 5V17.6', '#a9aeb3', .45) + sh(.3, .3, 4.8, 5, .5) + R(.3, .3, 4.8, 5, 'url(#blk)', .7, 'class="ol"') + T(2.7, 2.6, 1.15, '2N', '#c5c9cc') + T(2.7, 4, 1.15, '2222', '#c5c9cc')],
  btn: [14, 12, () => seq(2, i => R(0, 2.9 + i * 5, 14, 1.2, 'url(#mt)')) + sh(1, 0, 12, 12, .8) + R(1, 0, 12, 12, '#1f2224', .8, 'class="ol"') + R(1.5, .5, 11, 11, 'url(#mt)', .6) + [[2.8, 1.8], [11.2, 1.8], [2.8, 10.2], [11.2, 10.2]].map(p => C(...p, .6, '#22262a')).join('') + shc(7, 6, 3.4, .5) + C(7, 6, 3.4, '#24282b') + `<path d="M4.6 5A2.7 2.7 0 0 1 7 3.2" stroke="#8a9095" stroke-width=".4" fill="none" stroke-linecap="round"/>`],
  sw: [9, 9.6, () => seq(3, i => pinDown(1.96 + i * 2.54, 5, 4.4)) + sh(0, 1.6, 9, 3.8, .3) + R(0, 1.6, 9, 3.8, 'url(#mt)', .3, 'class="ol"') + R(2.2, 2.5, 4.6, 2, '#2a2e31') + R(2.3, .2, 2.2, 3.9, 'url(#blk)', .3, 'class="ol"') + [2.8, 3.4, 4].map(x => R(x - .1, .5, .2, 3.2, '#60666b')).join('')],
  pot: [16, 22, () => seq(3, i => pinDown(3 + i * 5, 14, 7.6)) + shc(8, 8, 7.8, 1) + C(8, 8, 7.8, 'url(#can)', 'class="ol"') + C(8, 8, 3.6, '#777d82') + C(8, 8, 3, 'url(#mt)') + R(7.6, 5.1, .8, 5.8, '#565c61') + T(8, 14, 1.5, 'B10K', '#4d5358')],
  ldr: [6, 17, () => L('M2 5V16.6M4 5V16.6', '#a9aeb3', .45) + shc(3, 2.9, 2.6) + `<path d="M.6 1.9A2.6 2.6 0 0 1 5.4 1.9V3.9A2.6 2.6 0 0 1 .6 3.9Z" fill="#e2b18c" class="ol"/>` + L('M1.4 1.7H4.4V2.5H1.6V3.3H4.4V4.1H1.6', '#b03a24', .35)],
  buzz: [12.4, 18, () => L('M3.7 11V17.6M8.7 11V16', '#a9aeb3', .6) + shc(6.2, 6.2, 6, 1) + C(6.2, 6.2, 6, 'url(#blk)', 'class="ol"') + `<circle cx="6.2" cy="6.2" r="4.4" fill="none" stroke="#565b60" stroke-width=".25"/>` + C(6.2, 6.2, 1.1, '#050607') + T(3, 4.2, 2.4, '+', '#d9dcde')],
  servo: [33, 24, () => L('M22 19C27 19 27 22 33 21.4', '#8a4a20', 1.1) + L('M22 18C27.6 18 27.6 20.8 33 20.2', '#d2342b', 1.1) + L('M22 17C28 17 28 19.6 33 19', '#ef8b22', 1.1) + sh(0, 5.6, 32, 12.2, .8, 1.1) + R(0, 5.6, 32, 12.2, '#2467b4', .9, 'class="ol"') + mount(2.2, 11.7, .9) + mount(29.8, 11.7, .9) + R(4.6, 5.6, 22.8, 12.2, '#2f7ccc', .6, 'class="ol"') + R(4.6, 5.6, 22.8, 1, '#fff', .3, 'opacity=".28"') + C(10.6, 11.7, 5.8, '#3c88d6') + C(16, 11.7, 2.8, '#3c88d6') + `<path d="M9.4 11.7L8.8 1.4Q8.8 .3 10.6 .3 12.4 .3 12.4 1.4L11.8 11.7Z" fill="#f2f3f1" class="ol"/>` + C(10.6, 11.7, 2.5, '#f2f3f1', 'class="ol"') + C(10.6, 11.7, .9, '#9aa0a5') + [1.6, 3.6, 5.6].map(y => C(10.6, y, .35, '#8d9398')).join('') + T(21.6, 13, 2.2, 'SG90')],
  bread: [84, 54, () => breadboard()],
  mm: [40, 16, () => jumper(['#d8322b', '#1d2022', '#2a6fd0', '#f0b81c', '#2f9a4c'], 0)],
  mf: [40, 16, () => jumper(['#8b4a22', '#d8322b', '#ef8b22', '#7d43a8', '#e9ebea'], 1)],
  usb: [44, 22, () => L('M11 6C22 6 16 16 27 16H35', '#1b1d1f', 3.4) + L('M11 5.4C22 5.4 16 15.4 27 15.4H34', '#5a5f64', .4) + R(.4, 2.6, 5, 6.8, 'url(#mt)', .4, 'class="ol"') + R(4.6, 1, 10, 10, 'url(#blk)', 1.4, 'class="ol"') + R(32, 12, 7, 8, 'url(#blk)', 1.4, 'class="ol"') + R(39, 13.3, 4.6, 5.4, 'url(#mt)', .5, 'class="ol"') + [1.6, 3.4].map((x, i) => R(1.3, 3.7 + i * 2.8, 1.6, 1.4, '#5f656a')).join('')],
  aa: [58, 32, () => L('M57 6C61 2 50 0 46 1', '#d8322b', 0) + sh(0, 0, 57.5, 31.5, 1.6, 1.1) + R(0, 0, 57.5, 31.5, 'url(#blk)', 1.8, 'class="ol"') + [[2, 1], [16.5, 0]].map(([y, f]) => `<g ${f ? '' : 'transform="rotate(180 28.75 23.2)"'}>` + R(3.2, y, 50, 13.4, '#2a2d30', 1) + R(4, y + .4, 34, 12.6, '#ece9df', .8) + R(38, y + .4, 13.4, 12.6, '#d97a2b', .8) + R(51.4, y + 4, 1.7, 5.4, '#c3c7cb', .4) + R(4, y + .4, 47.4, 12.6, 'url(#gloss)', .8) + '</g>').join('') + T(34, 10.6, 4.4, '+', '#53575b') + T(9, 10.6, 4.4, '−', '#53575b') + T(49, 25, 4.4, '−', '#53575b') + T(23.4, 25, 4.4, '+', '#53575b')],
  head: [51, 9, () => seq(20, i => pinDown(1.4 + i * 2.54, 0, 9)) + sh(.1, 2.6, 50.8, 2.5, .2) + seq(20, i => R(.13 + i * 2.54, 2.6, 2.54, 2.5, '#1d1f21', .5))],
  perf: [50, 35, () => pcb(50, 35, '#2f8f55', .8) + seq(13, r => seq(18, c => C(3.4 + c * 2.54, 2.3 + r * 2.54, .75, '#d9ae4a') + C(3.4 + c * 2.54, 2.3 + r * 2.54, .42, '#173d27')))],
};
[220, 330, 1000, 2000, 10000, 100000].forEach(o => ART['r' + o] = [20, 2.8, () => L('M.4 1.4H7M13 1.4H19.6', '#a9aeb3', .55) + `<g transform="translate(10 1.4)">${resistor(o)}</g>`]);
function jumper(cs, f) {
  return cs.map((c, i) => { const y = 2 + i * 3; return L(`M7 ${y}C16 ${y + (i % 2 ? 1.4 : -1.2)} 24 ${y + (i % 2 ? -1.4 : 1.2)} 33 ${y}`, c, 1.25) + L(`M8 ${y - .3}C16 ${y + (i % 2 ? 1.1 : -1.5)} 24 ${y + (i % 2 ? -1.7 : .9)} 32 ${y - .3}`, '#fff', .25, 'opacity=".4"') + (f == 2 ? '' : L(`M.4 ${y}H3`, '#b7bcc1', .6)) + R(f == 2 ? .4 : 2.4, y - 1.1, f == 2 ? 8 : 6, 2.2, '#1d2022', .3, 'class="ol"') + (f ? '' : L(`M37 ${y}H39.6`, '#b7bcc1', .6)) + R(31.6, y - 1.1, f ? 8 : 6, 2.2, '#1d2022', .3, 'class="ol"') + (f ? R(38.4, y - .5, 1.2, 1, '#7d8388') : ''); }).join('');
}

// Breadboard in holes: 30 columns, rows j to a, with one pair of rails on each side.
const PITCH = 2.54, ROWY = { tn: 0, tp: 1, j: 3, i: 4, h: 5, g: 6, f: 7, e: 10, d: 11, c: 12, b: 13, a: 14, bn: 16, bp: 17 }; // On both sides − is at the back and + at the front, as on the owner's boards. The two sides are not mirrored.
const RAILS = [['tn', -1.35], ['tp', 1.35], ['bn', -1.35], ['bp', 1.35]]; // The long lines from back to front, and where the coloured stripe of each one is
let railHas = () => true; // Which columns have a hole in the long lines. A real board can leave gaps.
const hole = k => { const m = /^(tn|tp|bn|bp|[a-j])(\d+)$/.exec(k); if (!m || +m[2] < 1 || +m[2] > 30 || m[1][1] && !railHas(+m[2])) throw Error('No such hole ' + k); return [2.63 + m[2] * PITCH, 5.41 + ROWY[m[1]] * PITCH]; };
// ---- Breadboards. rows: where each row is, in millimetres from the back. has: which columns of the long lines have a hole. wide, deep: the funnel of each hole.
const rowsFrom = (z, n) => Array.from({ length: n }, (_, i) => z + i * PITCH), MINI = { W: 45.7, D: 35.6, top: 9.4, n: 17, x0: -.01, rows: [...rowsFrom(3.83, 5), ...rowsFrom(21.61, 5)], rails: [] };
const BREADS = {
  half: { W: 84, D: 54, top: 8.5, n: 30, x0: 2.63, rows: Object.values(ROWY).map(r => 5.41 + r * PITCH), rails: RAILS.map(([r, d]) => [5.41 + ROWY[r] * PITCH, d, r[1] == 'p']), has: c => railHas(c), marks: [1, 5, 10, 15, 20, 25, 30] },
  // BB830 sheet: 63 columns, and 50 holes in each long line, in groups of five.
  full: { W: 165.1, D: 54, top: 8.5, n: 63, x0: 1.27, rows: Object.values(ROWY).map(r => 5.41 + r * PITCH), rails: RAILS.map(([r, d]) => [5.41 + ROWY[r] * PITCH, d, r[1] == 'p']), has: c => c > 2 && c < 62 && (c - 2) % 6 != 0, marks: [1, ...Array.from({ length: 12 }, (_, i) => 5 + i * 5)] },
  // BB170 sheet: 45.7 × 35.6 × 9.4 mm. slot: the closed groove in the middle, from left to right. screws: two holes for screws.
  mini: { ...MINI, wide: .98, deep: 1.7, slot: [9.6, 36.1] },
  screw: { ...MINI, wide: .62, deep: .4, slot: [8.6, 37.1], screws: [4.6, 41.1] },
};
function breadboard() {
  let s = sh(0, 0, 84, 54, 1.4, 1.2) + R(0, 0, 84, 54, '#f3f1ea', 1.4, 'class="ol"') + R(.3, .3, 83.4, 53.4, 'none', 1.2, 'stroke="#fff" stroke-width=".5"');
  s += [9.6, 44.4].map(y => R(0, y - .2, 84, .3, '#d5d2c8')).join('') + R(2, 25.9, 80, 2.6, '#dcd9cf', .4);
  s += RAILS.map(([r, d]) => [r, d, r[1] == 'p' ? '#d42a22' : '#2a5fc4']).map(([r, d, c]) => R(4, 5.41 + ROWY[r] * PITCH + d - .15, 76, .3, c) + T(2, 5.41 + ROWY[r] * PITCH + .8, 2.6, r[1] == 'p' ? '+' : '−', c)).join('');
  let h = ''; for (const r in ROWY) for (let c = 1; c <= 30; c++) { if (r[1] && !railHas(c)) continue; const [x, y] = hole(r + c); h += `M${n2(x - .5)} ${n2(y - .5)}h1v1h-1z`; }
  s += `<path d="${h}" fill="#45484a"/><path d="${h}" fill="none" stroke="#c9c6bc" stroke-width=".18"/>`;
  s += 'jihgfedcba'.split('').map(r => [2.6, 81.4].map(x => T(x, hole(r + 1)[1] + .5, 1.5, r, '#8f8c83')).join('')).join('');
  s += [1, 5, 10, 15, 20, 25, 30].map(c => T(hole('j' + c)[0], 11.6, 1.4, c, '#8f8c83') + T(hole('j' + c)[0], 43.4, 1.4, c, '#8f8c83')).join('');
  return s;
}
const draw = id => ART[id][2]();
const svgOf = (id, p = 1.4, cls = '') => { const [w, h] = ART[id]; return `<svg class="art ${cls}" viewBox="${-p} ${-p} ${w + 2 * p} ${h + 2 * p}" aria-hidden="true">${draw(id)}</svg>`; };

// ---- What is printed on a part. Each mark is one object, and the flat drawing and the 3D model both draw it, so they cannot differ.
// d: a line in its own small units, or t: words. x, y: where it starts, in mm. s, sy: size. r: turned, in degrees. c: colour. w: width of the line in mm, or 0 for a filled shape.
// Letters of single lines with cut corners, as a board maker prints them. Four units wide and six high.
const SILK = Object.fromEntries('A0 6V2L2 0L4 2V6M0 4H4|B0 0V6H3L4 5V4L3 3L4 2V1L3 0H0M0 3H3|C4 1L3 0H1L0 1V5L1 6H3L4 5|D0 0V6H2.6L4 4.6V1.4L2.6 0H0|E4 0H0V6H4M0 3H3|F4 0H0V6M0 3H3|G4 1L3 0H1L0 1V5L1 6H3L4 5V3H2.4|H0 0V6M4 0V6M0 3H4|I1 0H3M2 0V6M1 6H3|J4 0V5L3 6H1L0 5|K0 0V6M4 0L0 4M1.4 2.7L4 6|L0 0V6H4|M0 6V0L2 2.4L4 0V6|N0 6V0L4 6V0|O1 0H3L4 1V5L3 6H1L0 5V1L1 0|P0 6V0H3L4 1V2.4L3 3.4H0|Q1 0H3L4 1V5L3 6H1L0 5V1L1 0M2.4 4.4L4 6|R0 6V0H3L4 1V2.4L3 3.4H0M2 3.4L4 6|S4 1L3 0H1L0 1V2L1 3H3L4 4V5L3 6H1L0 5|T0 0H4M2 0V6|U0 0V5L1 6H3L4 5V0|V0 0L2 6L4 0|W0 0L1 6L2 3L3 6L4 0|X0 0L4 6M4 0L0 6|Y0 0L2 3L4 0M2 3V6|Z0 0H4L0 6H4|01 0H3L4 1V5L3 6H1L0 5V1L1 0|11 1L2 0V6M1 6H3|20 1L1 0H3L4 1V2L0 6H4|30 1L1 0H3L4 1V2L3 3L4 4V5L3 6H1L0 5M1.6 3H3|43 6V0L0 4H4|54 0H0V2.6H3L4 3.6V5L3 6H1L0 5|63.6 0H2L0 2V5L1 6H3L4 5V3.8L3 2.8H0|70 0H4L1.4 6|81 3L0 2V1L1 0H3L4 1V2L3 3H1L0 4V5L1 6H3L4 5V4L3 3|9.4 6H2L4 4V1L3 0H1L0 1V2.2L1 3.2H4|+0 3.4H4M2 1.4V5.4|-.6 3.4H3.4|.1.8 5.9H2.2|(3 0L2 1V5L3 6|)1 0L2 1V5L1 6|~0 3.6L1 2.8L3 3.8L4 3|/4 0L0 6|:2 1.6V1.7M2 4.6V4.7|→0 3H4M2.6 1.6L4 3L2.6 4.4|o1 2H3L4 3V5L3 6H1L0 5V3L1 2|←4 3H0M1.4 1.6L0 3L1.4 4.4'.split('|').map(t => [t[0], 'M' + t.slice(1)]));
// Words in these letters. x is the middle and y the foot of the words. h: height of a capital. r: turned, in degrees to the right. l: total width, when it is measured.
const silk = (t, x, y, h = .95, r = 0, { c = '#eef1f2', w = h * .15, l = 0 } = {}) => {
  const n = t.length, s = h / 6, sx = l ? l / (n * 5.4 - 1.4) : s, a = r * Math.PI / 180;
  return [...t].flatMap((c1, i) => { const ch = SILK[c1] ? c1 : c1.toUpperCase(), u = (i * 5.4 - (n * 5.4 - 1.4) / 2) * sx; return SILK[ch] ? [{ d: SILK[ch], x: x + u * Math.cos(a) + h * Math.sin(a), y: y + u * Math.sin(a) - h * Math.cos(a), s: sx, sy: s, r, c, w }] : []; });
};
const trace = (d, c = '#eef1f2', w = .15) => ({ d, x: 0, y: 0, s: 1, c, w }), area = (d, c = '#17181a', x = 0, y = 0, s = 1) => ({ d, x, y, s, c, w: 0 }), boxed = (x, y, w, h, c, l) => trace(`M${x} ${y}h${w}v${h}h${-w}Z`, c, l);
const typed = (t, x, y, s, l, o = {}) => ({ t, x, y, s, l, c: '#17181a', wt: 400, ...o }); // Words in a normal letter. x is their left side, and l their width.
const marksF = l => l.map(o => {
  const at = `translate(${n2(o.x)} ${n2(o.y)})${o.r ? ` rotate(${o.r})` : ''}`;
  if (o.t) return `<text transform="${at}" font-size="${o.s}" fill="${o.c}" font-weight="${o.wt}" ${o.it ? 'font-style="italic"' : ''} textLength="${o.l}" lengthAdjust="spacingAndGlyphs" style="font-family: Arial, 'Liberation Sans', Helvetica, sans-serif">${o.t}</text>`;
  const k = Math.sqrt(o.s * (o.sy || o.s));
  return `<path transform="${at}${o.s != 1 || o.sy ? ` scale(${n2(o.s)} ${n2(o.sy || o.s)})` : ''}" d="${o.d}" ${o.w ? `fill="none" stroke="${o.c}" stroke-width="${n2(o.w / k)}" stroke-linecap="round" stroke-linejoin="round"` : `fill="${o.c}"`}/>`;
}).join('');
const marksC = (k, l) => { // The same on a canvas. k already draws in millimetres.
  for (const o of l) {
    k.save(); k.translate(o.x, o.y); if (o.r) k.rotate(o.r * Math.PI / 180);
    if (o.t) { k.scale(o.s / 40, o.s / 40); k.textAlign = 'left'; k.font = `${o.it ? 'italic ' : ''}${o.wt} 40px Arial, 'Liberation Sans', Helvetica, sans-serif`; k.scale(o.l / o.s * 40 / k.measureText(o.t).width, 1); k.fillStyle = o.c; k.fillText(o.t, 0, 0); }
    else { const s = o.sy || o.s, p = new Path2D(o.d); k.scale(o.s, s); if (o.w) { k.strokeStyle = o.c; k.lineWidth = o.w / Math.sqrt(o.s * s); k.lineCap = k.lineJoin = 'round'; k.stroke(p); } else { k.fillStyle = o.c; k.fill(p); } }
    k.restore();
  }
};
// A name in its own letters. G: each letter as [line, width], and one unit is the height of a small letter. cx is the middle, foot the line that it stands on, and wide its measured width.
const wordmark = (G, t, cx, foot, wide, c, w) => { const s = wide / [...t].reduce((a, l) => a + G[l][1], 0); let u = cx - wide / 2; return [...t].flatMap(l => { const [d, a] = G[l], o = { d, x: u, y: foot - s, s, c, w }; u += a * s; return d ? [o] : []; }); };
