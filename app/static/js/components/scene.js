// Orthographic illustrations. One scene per viewer. Geometry is not a footprint.
export function createScene(canvas, model, labels) {
  const {
    family
  } = model;
  let pressed = false,
    preview = true,
    strip = true,
    hole = 0,
    bank = 0,
    terminal = 0;
  // Each solid has a top texture, a rounded extrusion and a separate back.
  const tau = 2 * Math.PI,
    gold = ['#94672e', '#e7c479', '#fff3c1', '#c59747', '#dfb868'],
    steel = ['#555756', '#d2d3d1', '#f5f5ee', '#a1a3a0', '#ecedea', '#4c5051'];
  let pen;
  function tone(x, y, w, h, cs) {
    let f = pen.createLinearGradient(x, y, x + w, y + h);
    cs.forEach((v, i) => f.addColorStop(i / (cs.length - 1), v));
    return f;
  }
  function rect(x, y, w, h, r, c) {
    pen.beginPath();
    pen.roundRect(x, y, w, h, r);
    pen.fillStyle = c;
    pen.fill();
  }
  function dot(x, y, r, c) {
    pen.beginPath();
    pen.arc(x, y, r, 0, tau);
    pen.fillStyle = c;
    pen.fill();
  }
  function word(t, x, y, size, c = '#eeeeee', font = '"IBM Plex Mono",monospace', weight = 600) {
    pen.fillStyle = c;
    pen.font = weight + ' ' + size + 'px ' + font;
    pen.textAlign = 'center';
    pen.fillText(t, x, y);
  }
  function trace(points, c, l = 2) {
    pen.beginPath();
    for (let [x, y] of points) pen.lineTo(x, y);
    pen.strokeStyle = c;
    pen.lineWidth = l;
    pen.stroke();
  }
  function texture(w, h, draw) {
    let c = document.createElement('canvas');
    c.width = w * 2;
    c.height = h * 2;
    pen = c.getContext('2d');
    pen.scale(2, 2);
    draw();
    return c;
  }
  function chip(x, y, w, h, body = '#292627') {
    rect(x - 2, y - 2, w + 4, h + 4, 3, '#050506');
    rect(x, y, w, h, 2, tone(x, y, w, h, steel));
    rect(x + w * .21, y - 1, w * .58, h + 2, 1, body);
  }
  function board(back) {
    rect(0, 0, 712, 840, 58, tone(0, 0, 712, 840, ['#202225', '#0c0e0e', '#131619', '#080b0f']));
    for (let i = 0; i < 48; i++) {
      let x = 88 + i * 11,
        y = 54 + i * 137 % 645;
      trace([[x, y], [x, y + 25], [x + 22, y + 47], [x + 22, y + 80]], '#ffffff0c', 3);
      dot(x, y, 5, '#2d2e2a');
      dot(x, y, 3, '#090a0d');
    }
    for (let a of [0, 1]) {
      pen.save();
      if (a) {
        pen.translate(712, 0);
        pen.scale(-1, 1);
      }
      for (let i = 0; i < 7; i++) {
        let y = 115 + 101.6 * i;
        rect(0, y - 33, 79, 66, [0, 33, 33, 0], tone(0, y - 35, 65, 58, gold));
        dot(49, y, 20, '#745423');
        dot(49, y, 16, '#080909');
        dot(50, y + 2, 13, '#23201a');
        dot(-2, y, 16, '#151616');
        dot(-5, y, 14, '#5d482b');
      }
      pen.restore();
    }
    if (back) {
      for (let side of [0, 1]) for (let i = 0; i < 7; i++) {
        pen.save();
        pen.translate(side ? 609 : 103, 115 + 101.6 * i);
        pen.rotate(Math.PI / 2);
        const index = (side ? 0 : model.rows) + i;
        word(model.markings?.[index] || labels?.[index] || '', 0, 11, 34);
        pen.restore();
      }
      for (let i = 0; i < 8; i++) {
        let x = i % 2 ? 406 : 306,
          y = 77 + 100 * (i >> 1);
        dot(x, y, 26, tone(x - 22, y - 20, 50, 45, gold));
        word(['MTDO', 'MTDI', 'GND', 'EN', 'MTCK', 'MTMS', 'D+', 'D−'][i], x + (i % 2 ? 19 : -19), y + 61, 30);
      }
      for (let i = 0; i < 2; i++) {
        let y = 303 + i * 79;
        rect(497, y, 82, 42, 7, tone(498, y, 80, 40, gold));
        word(i ? '+' : '−', 469, y + 34, 36);
      }
      word('BAT', 534, 458, 32);
      rect(260, 448, 110, 101, 2, tone(261, 448, 110, 101, gold));
      word('seeed studio', 353, 650, 46, 'white', '"IBM Plex Sans",sans-serif', 700);
      word('XIAO ESP32S3', 353, 703, 39);
      for (let x of [180, 532]) for (let y of [42, 207]) rect(x - 9, y - 21, 18, 42, 8, tone(x - 8, y, 17, 0, steel));
      return;
    }
    word('R', 61, 53, 35);
    word('B', 650, 53, 35);
    for (let a of [141, 571]) {
      chip(a - 22, 145, 44, 21, '#efebd8');
      chip(a - 12, 185, 24, 14);
      chip(a - 12, 211, 24, 12, '#745c40');
      for (let i = 0; i < 4; i++) chip(a - 17, 237 + i * 23, 33, 14);
    }
    for (let i = 0; i < 14; i++) rect(201 + i * 23, 214, 13, 44, 2, tone(200, 218, 0, 42, gold));
    for (let x of [274, 590]) rect(x, 728, 6, 79, 2, '#d7ddd4');
    for (let y of [720, 807]) for (let i = 0; i < 20; i++) rect(292 + i * 15, y, 8, 19, 1, tone(290, y, 12, 16, steel));
    dot(264, 817, 10, '#eee');
  }
  function shield() {
    rect(0, 0, 504, 435, 23, tone(0, 0, 488, 398, steel));
    rect(7, 7, 490, 421, 20, '#898a83');
    rect(11, 10, 482, 412, 16, tone(10, 10, 446, 398, ['#fffffe', '#e2e4e9', '#f4f4f4', '#c9ccd7']));
    const k = '#17181a';
    word('seeed studio', 250, 96, 72, k, '"IBM Plex Sans",sans-serif', 700);
    word('Model: XIAO-ESP32-S3', 236, 153, 34, k, '"IBM Plex Sans",sans-serif');
    word('FCC ID: Z4T-XIAOESP32S3', 250, 197, 31, k, '"IBM Plex Sans",sans-serif');
    word('R  217-230892', 260, 274, 33, k);
    word('FCC   CE', 248, 381, 95, k, '"IBM Plex Sans",sans-serif', 600);
  }
  function usb() {
    rect(0, 0, 364, 300, 9, tone(0, 0, 364, 0, ['#383934', '#d2d0c8', '#f7f5eb', '#a3a29d', '#bebdb7', '#92938e', '#b9bab3', '#eeeeea', '#555852']));
    rect(4, 0, 356, 7, 3, '#fcfff5');
    for (let i = 0; i < 200; i++) rect(i * 71 % 360, i * 31 % 294, 1, 6, 0, '#0000000a');
    for (let x of [72, 244]) {
      rect(x, 185, 48, 23, 4, '#474643');
      rect(x + 4, 187, 40, 13, 2, '#10100f');
      rect(x + 11, 191, 24, 6, 1, '#eed899');
      rect(x, 210, 48, 2, 1, '#e6e5df');
    }
    rect(110, 271, 144, 30, 4, '#575752');
    rect(118, 275, 128, 24, 2, '#141513');
    for (let x of [108, 211]) rect(x, 269, 45, 28, 5, tone(x, 257, 0, 40, steel));
  }
  function tactile() {
    rect(0, 0, 78, 101, 9, tone(0, 0, 78, 96, steel));
    rect(6, 5, 66, 91, 9, '#171716');
    dot(39, 51, 29, '#474743');
    dot(39, 49, 26, tone(17, 21, 30, 50, ['#898a84', '#161817', '#030509']));
    dot(35, 36, 6, '#cacaca');
  }
  function aerial() {
    rect(0, 0, 112, 112, 7, '#e8e4d7');
    dot(56, 56, 52, tone(9, 12, 94, 83, gold));
    dot(56, 56, 42, '#584929');
    dot(56, 56, 36, '#eee6ce');
    dot(56, 56, 12, '#785723');
    dot(56, 55, 9, tone(47, 45, 18, 18, gold));
  }
  let solids = [];
  function solid(x, y, z, w, h, d, r, col, draw, back) {
    let path = [];
    for (let [cx, cy, a] of [[w - r, r, -1], [w - r, h - r, 0], [r, h - r, 1], [r, r, 2]]) for (let i = 0; i <= 8; i++) {
      let b = (a + i / 8) * Math.PI / 2;
      path.push([cx + r * Math.cos(b) + x, cy + r * Math.sin(b) + y]);
    }
    solids.push({
      x,
      y,
      z,
      w,
      h,
      d,
      r,
      col,
      path,
      top: texture(w, h, draw),
      base: back ? texture(w, h, back) : null
    });
  }
  function make() {
    solid(0, 0, -50, 712, 840, 50, 58, [40, 42, 40], () => board(false), () => board(true));
    solid(104, 266, 0, 504, 435, 73, 23, [168, 169, 167], shield);
    solid(174, -72, 0, 364, 300, 134, 11, [172, 173, 170], usb, () => {
      rect(0, 0, 364, 300, 8, tone(0, 0, 360, 0, steel));
    });
    for (let x of [89, 545]) solid(x, 13, 0, 78, 101, 67, 10, [106, 109, 109], tactile);
    solid(106, 716, 0, 112, 112, 67, 8, [208, 186, 131], aerial);
    // Draw the USB opening on its vertical end face.
    mouth = texture(364, 134, () => {
      rect(0, 0, 364, 134, 53, tone(0, 0, 340, 122, steel));
      rect(8, 8, 348, 118, 48, '#111313');
      rect(55, 56, 254, 24, 9, '#383d40');
      for (let i = 0; i < 12; i++) rect(76 + i * 19, 54, 10, 6, 1, '#dcb675');
    });
  }
  let tilt, mouth, az, el, ctx, scale, ox, oy;
  function point(x, y, z) {
    x -= 356;
    y -= 395;
    let u = x * Math.cos(az) + z * Math.sin(az),
      v = z * Math.cos(az) - x * Math.sin(az);
    let t = y * Math.cos(el) + v * Math.sin(el),
      angle = .20 * Math.cos(el) * tilt;
    return [ox + scale * (u * Math.cos(angle) - t * Math.sin(angle)), oy + scale * (t * Math.cos(angle) + u * Math.sin(angle)), v * Math.cos(el) - y * Math.sin(el)];
  }
  function decal(image, p, q, t, flip = false) {
    ctx.save();
    ctx.transform((q[0] - p[0]) / image.width, (q[1] - p[1]) / image.width, (t[0] - p[0]) / image.height, (t[1] - p[1]) / image.height, p[0], p[1]);
    if (flip) {
      ctx.translate(image.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
  function drawSolid(s) {
    const {
        x,
        y,
        z,
        w,
        h,
        d,
        path,
        col
      } = s,
      front = Math.cos(az) > 0;
    for (let i = 0; i < path.length; i++) {
      const a = path[i],
        b = path[(i + 1) % path.length],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy);
      let u = dy / l,
        v = -dx / l;
      if (-u * Math.sin(az) * Math.cos(el) - v * Math.sin(el) <= 0) continue;
      const shade = .68 - .19 * u - .16 * v;
      ctx.fillStyle = 'rgb(' + col.map(c => Math.round(c * shade)).join(',') + ')';
      ctx.beginPath();
      for (let p of [point(...a, z), point(...b, z), point(...b, z + d), point(...a, z + d)]) ctx.lineTo(...p.slice(0, 2));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = .75;
      ctx.stroke();
    }
    if (mouth && s.top && s.base && s.z === 0 && el > 0) decal(mouth, point(x, y, z + d), point(x + w, y, z + d), point(x, y, z));
    let k = front ? z + d : z,
      img = front ? s.top : s.base;
    if (img) decal(img, point(x, y, k), point(x + w, y, k), point(x, y + h, k), !front);
  }
  const blue = '#133667',
    graphite = '#202125',
    vermilion = '#ff4128';
  function clockFace() {
    const glass = tone(70, 0, 500, 630, ['#343b47', '#10131c', '#070910']);
    dot(350, 350, 350, '#05060a');
    dot(350, 350, 342, glass);
    if (!preview) return;
    const now = new Date(),
      two = n => String(n).padStart(2, '0'),
      green = '#95ffbd';
    for (let i = 0; i < 60; i++) {
      const t = i * tau / 60;
      dot(350 + 308 * Math.sin(t), 350 - 308 * Math.cos(t), i % 5 ? 2 : 5, i <= now.getSeconds() ? green : '#364d45');
    }
    word('LOCAL', 350, 171, 44, green);
    word(now.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short'
    }).replace(',', '').toUpperCase(), 350, 240, 39, green);
    rect(101, 269, 498, 5, 0, green);
    rect(101, 443, 498, 5, 0, green);
    word(two(now.getHours()) + ':' + two(now.getMinutes()), 350, 407, 151, green);
    word('SEC  ' + two(now.getSeconds()), 350, 533, 57, green);
    word('24 H', 350, 590, 26, green);
  }
  function displayModel() {
    function header(back) {
      rect(0, 0, 460, 160, 14, blue);
      for (let x of [30, 430]) {
        dot(x, 59, 23, tone(0, 0, 90, 90, steel));
        dot(x, 59, 16, '#11161d');
      }
      const count = model.contacts.length;
      for (let n = 0; n < count; n++) {
        const j = back ? count - 1 - n : n,
          x = 50 + n * 360 / (count - 1);
        pen.save();
        pen.translate(x, 78);
        pen.rotate(-Math.PI / 2);
        word(model.contacts[j][0], 0, 8, 24);
        pen.restore();
        if (j === terminal) dot(x, 127, 25, vermilion);
        dot(x, 127, 15, tone(x - 11, 116, 24, 24, steel));
        dot(x, 127, 6, graphite);
      }
    }
    solid(-4, -7, -37, 720, 720, 37, 360, [20, 53, 102], () => dot(360, 360, 360, blue), () => {
      dot(360, 360, 360, blue);
      word('1.28" TFT  VER1.0', 286, 167, 28);
      word('240 × 240', 224, 204, 28);
      word('IC: GC9A01', 236, 242, 28);
      for (let i = 0; i < 8; i++) {
        let x = 160 + i * 54;
        rect(x, 324, 33, 60, 3, '#e1e2d9');
        rect(x + 3, 334, 27, 40, 2, i < 4 ? '#b49a7d' : '#29292b');
      }
      for (let i = 0; i < 6; i++) {
        let x = 219 + i * 50;
        rect(x, 520, 27, 47, 3, '#cbcaba');
        rect(x + 2, 530, 23, 26, 1, '#2f3035');
      }
    });
    solid(126, 636, -37, 460, 160, 37, 14, [20, 53, 102], () => header(false), () => header(true));
    solid(6, 3, 1, 700, 700, 45, 350, [30, 33, 37], clockFace);
  }
  function keyModel() {
    function shell(back) {
      rect(0, 0, 540, 540, 50, '#17181c');
      rect(22, 22, 496, 496, 34, tone(0, 0, 490, 480, steel));
      for (let x of [84, 456]) for (let y of [84, 456]) dot(x, y, 33, graphite);
      if (back) {
        word('SX', 270, 121, 83, graphite);
        word('27', 270, 474, 83, graphite);
        word(model.contacts[0][0], 48, 176, 40, graphite);
        word(model.contacts[1][0], 492, 396, 40, graphite);
      } else dot(270, 270, 183, '#111216');
    }
    solid(86, 125, -90, 540, 540, 160, 50, [39, 40, 43], () => shell(false), () => shell(true));
    for (let x of [48, 596]) for (let y of [256, 486]) {
      const lead = () => rect(0, 0, 68, 48, 4, tone(0, 0, 90, 50, steel));
      solid(x, y, -65, 68, 48, 22, 4, [180, 174, 157], lead, lead);
      const tip = () => rect(0, 0, 18, 48, 3, tone(0, 0, 18, 48, steel));
      solid(x === 48 ? 48 : 646, y, -217, 18, 48, 152, 3, [184, 178, 163], tip, tip);
    }
    solid(198, 237, 70, 316, 316, pressed ? 36 : 139, 158, [53, 54, 59], () => {
      dot(158, 158, 158, tone(20, 0, 120, 280, ['#4a4b51', '#1e2025']));
      dot(158, 158, 71, '#111215');
      dot(158, 158, 57, '#090a0d');
    });
  }
  const stripY = (b, r) => b ? 262 + r * 32 : 54 + r * 32;
  function breadModel() {
    solid(-154, 166, -80, 1020, 458, 80, 20, [206, 203, 191], () => {
      rect(0, 0, 1020, 458, 20, '#edece5');
      rect(10, 215, 1000, 28, 5, tone(0, 215, 0, 28, ['#98978f', '#d3d0c6', '#faf8ef']));
      for (let b = 0; b < 2; b++) {
        for (let r = 0; r < 5; r++) word('ABCDEFGHIJ'[b * 5 + r], 22, stripY(b, r) + 7, 21, '#373937');
        for (let n = 0; n < model.columns; n++) {
          let x = 46 + n * 928 / (model.columns - 1),
            active = n === hole && b === bank;
          if (n === 0 || (n + 1) % 5 === 0) word(String(n + 1), x, b ? 438 : 27, 20, '#3b3e40');
          if (strip || active) rect(x - 12, stripY(b, 0) - 13, 24, 154, 7, active ? vermilion : tone(x - 12, 0, 24, 0, ['#a88e64', '#f4dbab', '#a88e64']));
          for (let r = 0; r < 5; r++) {
            let y = stripY(b, r);
            rect(x - 8, y - 8, 16, 16, 3, active ? '#fff' : '#b0aba0');
            rect(x - 6, y - 5, 12, 12, 1, graphite);
          }
        }
      }
    }, () => rect(0, 0, 1020, 458, 20, '#deddd6'));
  }
  // Project the same points for drawing, hit tests and the selected contact marker.
  function targets(front) {
    const z = front ? 1 : -51;
    switch (family) {
      case 'board':
        return Array.from({
          length: 2 * model.rows
        }, (_, i) => point(i < model.rows ? 49 : 663, 115 + 101.6 * (i % model.rows), z));
      case 'screen':
        return model.contacts.map((_, i) => point(176 + i * 360 / (model.contacts.length - 1), 763, front ? 1 : -38));
      case 'button':
        return front ? [point(356, 395, pressed ? 106 : 209)] : [];
      case 'breadboard':
        return front ? Array.from({
          length: model.columns * 10
        }, (_, i) => point(-108 + Math.floor(i / 10) * 928 / (model.columns - 1), 166 + stripY(Math.floor(i % 10 / 5), i % 5), 1)) : [];
    }
  }
  let hits = [],
    cacheKey = '';
  function paint(options, pose, tick = false) {
    const {
      index,
      clock,
      down,
      strips
    } = options;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    [az, el, tilt] = pose;
    const ratio = Math.min(3, window.devicePixelRatio * 1.6);
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ox = w / 2;
    oy = h / 2;
    scale = Math.min(w / 1170, h / 1080) * pose[3] * (family === 'button' ? 1.12 : 1);
    terminal = index;
    pressed = down;
    preview = clock;
    strip = strips;
    hole = index % model.columns;
    bank = Math.floor(index / model.columns);
    const key = family === 'board' ? 'board' : [index, down, clock, strips].join('/');
    if (cacheKey !== key) {
      solids = [];
      ({
        board: make,
        screen: displayModel,
        button: keyModel,
        breadboard: breadModel
      })[family]();
      cacheKey = key;
    } else if (tick && family === 'screen' && preview) solids[2].top = texture(700, 700, clockFace);
    const front = Math.cos(az) > 0;
    const depth = s => point(s.x + s.w / 2, s.y + s.h / 2, s.z + s.d / 2)[2];
    const body = solids[0],
      parts = solids.slice(1).sort((a, b) => depth(a) - depth(b));
    if (family === 'button') {
      const cap = solids.at(-1),
        legs = parts.filter(s => s !== cap);
      (front ? [...legs, body, cap] : [cap, body, ...legs]).forEach(drawSolid);
    } else {
      if (front) drawSolid(body);
      parts.forEach(drawSolid);
      if (!front) drawSolid(body);
    }
    hits = targets(front);
    const selected = family === 'breadboard' ? hole * 10 + bank * 5 + 2 : index;
    if (family === 'button' || !hits[selected]) return;
    const [x, y] = hits[selected];
    ctx.beginPath();
    ctx.arc(x, y, options.compact ? 4 : 7, 0, tau);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = options.compact ? 4 : 5;
    ctx.stroke();
    ctx.strokeStyle = '#d32613';
    ctx.lineWidth = options.compact ? 2 : 3;
    ctx.stroke();
    return [x, y]; // Let an overlay follow the selected pin as the model turns.
  }
  function pick(x, y) {
    let dist = family === 'button' ? scale * 152 : Math.max(10, scale * 32),
      best = -1;
    hits.forEach(([a, b], i) => {
      const d = Math.hypot(a - x, b - y);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    if (best < 0) return null;
    return family === 'breadboard' ? Math.floor(best / 10) + Math.floor(best % 10 / 5) * model.columns : best;
  }
  return {
    paint,
    pick
  };
}
