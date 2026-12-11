import assert from 'node:assert/strict';
import { PinbinSimulator, buildSimTopology, expandPinTokens } from '../app/static/js/sim-engine.js';
import { esp32Facts, picoFacts, unoFacts } from './board_fixtures.mjs';

const esp32Project = {
  id: 'p1',
  name: 'Sim Test',
  items: [
    { ref: 'mcu', role: 'mcu', name: 'ESP32 30-pin', category: 'Microcontrollers', electrical_facts: esp32Facts() },
    { ref: 'led1', role: 'periph', name: 'Red LED', category: 'Passives', electrical_facts: { kind: 'led', color: 'red' } },
    { ref: 'btn1', role: 'periph', name: 'Push Button', category: 'Prototyping', electrical_facts: { kind: 'button' } },
    { ref: 'pot1', role: 'periph', name: '10k Potentiometer', category: 'Passives', electrical_facts: { kind: 'potentiometer' } },
    { ref: 'oled', role: 'periph', name: 'SSD1306 OLED', category: 'Displays', electrical_facts: { i2c: '0x3C', kind: 'display' } },
  ],
  nets: [
    { id: 'n-led', name: 'LED', kind: 'sig', conns: [['mcu', 'GPIO13'], ['led1', 'A']] },
    { id: 'n-btn', name: 'BTN', kind: 'sig', conns: [['mcu', 'GPIO4'], ['btn1', 'OUT']] },
    { id: 'n-pot', name: 'POT', kind: 'sig', conns: [['mcu', 'GPIO34'], ['pot1', 'SIG']] },
    { id: 'n-sda', name: 'SDA', kind: 'i2c', conns: [['mcu', 'GPIO21'], ['oled', 'SDA']] },
  ],
};

// 1. Arduino C++: pinMode, digitalRead (INPUT_PULLUP), digitalWrite, analogRead, Serial.println, display.println
{
  const arduinoCode = `
    #define PIN_LED 13
    #define PIN_BTN 4
    #define PIN_POT 34

    void setup() {
      Serial.begin(115200);
      pinMode(PIN_LED, OUTPUT);
      pinMode(PIN_BTN, INPUT_PULLUP);
      Serial.println("boot");
    }

    void loop() {
      int pressed = digitalRead(PIN_BTN) == LOW;
      int val = analogRead(PIN_POT);
      if (pressed) {
        digitalWrite(PIN_LED, HIGH);
        display.println("PRESSED");
      } else {
        digitalWrite(PIN_LED, LOW);
      }
      Serial.println(val);
      delay(100);
    }
  `;

  const sim = new PinbinSimulator(esp32Project, arduinoCode, 'arduino');
  sim.running = true;
  sim.setInput('pot1', { value: 1.0 });
  sim.tick(50, 40);
  let snap = sim.getSnapshot();
  assert.equal(snap.error, '');
  assert.equal(snap.netStates['n-led'].state, 'low');
  assert.ok(snap.serial.some((s) => s.text === 'boot'));
  assert.ok(snap.serial.some((s) => s.text === '4095'));

  // Press button and advance past delay(100)
  sim.setInput('btn1', { pressed: true });
  sim.tick(120, 40);
  snap = sim.getSnapshot();
  assert.equal(snap.netStates['n-led'].state, 'high');
  assert.equal(snap.widgetStates.find((w) => w.ref === 'led1').active, true);
  assert.ok(snap.displayLines.includes('PRESSED'));
  console.log('✓ Arduino C++ live simulation test passed');
}

// 2. MicroPython on Pico 2: Pin, PWM, ADC, I2C.scan, print, step-by-step
{
  const picoProject = {
    id: 'p2',
    name: 'Pico Sim',
    items: [
      { ref: 'mcu', role: 'mcu', name: 'Raspberry Pi Pico 2', category: 'Microcontrollers', electrical_facts: picoFacts() },
      { ref: 'led', role: 'periph', name: 'Green LED', category: 'Passives', electrical_facts: { kind: 'led', color: 'green' } },
      { ref: 'oled', role: 'periph', name: 'SSD1306 OLED', category: 'Displays', electrical_facts: { i2c: '0x3C', kind: 'display' } },
    ],
    nets: [
      { id: 'n-led', name: 'LED', kind: 'sig', conns: [['mcu', 'GP15'], ['led', 'A']] },
      { id: 'n-sda', name: 'SDA', kind: 'i2c', conns: [['mcu', 'GP4'], ['oled', 'SDA']] },
    ],
  };

  const pyCode = `
from machine import Pin, PWM, I2C
import time

PIN_LED = 15
pwm = PWM(Pin(PIN_LED))
i2c = I2C(0, sda=Pin(4), scl=Pin(5))
print("i2c:", i2c.scan())
pwm.duty_u16(32768)
time.sleep_ms(50)
`;

  const sim = new PinbinSimulator(picoProject, pyCode, 'micropython');
  sim.running = true;
  sim.tick(20, 30);
  const snap = sim.getSnapshot();
  assert.equal(snap.error, '');
  assert.equal(snap.netStates['n-led'].state, 'pwm');
  assert.ok(snap.netStates['n-led'].pwm > 100 && snap.netStates['n-led'].pwm < 160);
  assert.ok(snap.serial.some((s) => s.text.includes('0x3c')));
  console.log('✓ MicroPython live simulation test passed');
}

// 3. DOM stability & Run -> Pause -> Reset clickability test (ensures refreshSimUi never replaces buttons mid-tick)
{
  // Minimal DOM mock for testing refreshSimUi in-place updates
  const byId = new Map();
  const makeEl = (tag, id = '') => {
    const classes = new Set();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      textContent: '',
      value: '50',
      disabled: false,
      style: {},
      dataset: {},
      children: [],
      className: '',
      classList: {
        toggle: (c, f) => (f ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
        add: (c) => classes.add(c),
        delete: (c) => classes.delete(c),
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      set innerHTML(_v) {
        this._innerHtmlWrites = (this._innerHtmlWrites || 0) + 1;
      },
      _innerHtmlWrites: 0,
    };
    if (id) byId.set(id, el);
    return el;
  };

  globalThis.CSS = { escape: (s) => String(s) };
  globalThis.document = {
    activeElement: null,
    getElementById: (id) => byId.get(id) || null,
    querySelectorAll: () => [],
  };
  globalThis.window = { confirm: () => true };

  const { state } = await import('../app/static/js/state.js');
  const {
    getCodeDraft,
    simPlayPauseAction,
    simToggleSpeedAction,
    simResetAction,
    refreshSimUi,
    stopActiveSimulator,
  } = await import('../app/static/js/views/project-code.js');

  state.projects = [esp32Project];
  const draft = getCodeDraft(esp32Project);
  draft.language = 'arduino';
  draft.source = 'void setup() { pinMode(13, OUTPUT); }\nvoid loop() { digitalWrite(13, HIGH); delay(50); }';

  // Pre-mount stable toolbar buttons
  const barSlot = makeEl('div', 'sim-bar-slot');
  const playBtn = makeEl('button', 'sim-play-btn');
  const speedBtn = makeEl('button', 'sim-speed-btn');
  speedBtn.setAttribute = (k, v) => { speedBtn.dataset[k] = v; };
  const resetBtn = makeEl('button', 'sim-reset-btn');
  const badgeEl = makeEl('span', 'sim-badge');
  makeEl('textarea', 'code-editor');

  // Click Run
  simPlayPauseAction('p1');
  assert.equal(playBtn.textContent, '❚❚ Pause');
  assert.equal(resetBtn.disabled, false);
  assert.equal(barSlot._innerHtmlWrites, 0, 'sim-bar-slot innerHTML must NOT be overwritten when buttons exist');

  // Toggle Slow speed mode in place
  simToggleSpeedAction('p1');
  assert.equal(speedBtn.textContent, 'Slow');
  assert.equal(barSlot._innerHtmlWrites, 0, 'Speed toggle must update in place');
  simToggleSpeedAction('p1');
  assert.equal(speedBtn.textContent, '1×');

  // Simulate multiple 50ms UI refreshes
  refreshSimUi('p1');
  refreshSimUi('p1');
  assert.equal(barSlot._innerHtmlWrites, 0, 'Pause/Reset buttons must stay mounted across ticks');

  // Click Pause
  simPlayPauseAction('p1');
  assert.equal(playBtn.textContent, '▶ Run');
  assert.ok(badgeEl.textContent.includes('Paused'));

  // Click Reset
  simResetAction('p1');
  assert.equal(resetBtn.disabled, true);
  assert.equal(badgeEl.textContent, 'Simulator idle');
  stopActiveSimulator();
  console.log('✓ Live simulator DOM stability & Run/Pause/Reset test passed');
}

// 4. User-defined functions, Uno A4/5 combined pin expansion, and multi-pin widget state
{
  assert.deepEqual(expandPinTokens('A4/5'), ['A4', 'A5']);
  const unoProj = {
    id: 'p3',
    name: 'Uno Helpers',
    items: [
      { ref: 'mcu', role: 'mcu', name: 'Arduino Uno', category: 'Microcontrollers', electrical_facts: unoFacts() },
      { ref: 'rgb', role: 'periph', name: 'RGB LED', category: 'Passives', electrical_facts: { kind: 'rgb_led' } },
      { ref: 'oled', role: 'periph', name: 'SSD1306 OLED', category: 'Displays', electrical_facts: { kind: 'display' } },
    ],
    nets: [
      { id: 'n-r', name: 'RED', kind: 'sig', conns: [['mcu', 'D9'], ['rgb', 'R']] },
      { id: 'n-g', name: 'GREEN', kind: 'sig', conns: [['mcu', 'D10'], ['rgb', 'G']] },
      { id: 'n-i2c', name: 'I2C', kind: 'i2c', conns: [['mcu', 'A4/5'], ['oled', 'SDA/SCL']] },
    ],
  };
  const topo = buildSimTopology(unoProj);
  assert.ok(topo.pinToNet.has('A4') && topo.pinToNet.has('A5'), 'A4/5 should expand to A4 and A5 on Uno');

  const helperSketch = `
    int doubleVal(int x) {
      return x * 2;
    }
    void lightGreen(int p) {
      digitalWrite(p, HIGH);
      Serial.println(doubleVal(21));
    }
    void setup() {
      pinMode(9, OUTPUT);
      pinMode(10, OUTPUT);
    }
    void loop() {
      lightGreen(10);
      delay(50);
    }
  `;
  const sim = new PinbinSimulator(unoProj, helperSketch, 'arduino');
  sim.running = true;
  sim.tick(40, 40);
  const snap = sim.getSnapshot();
  assert.equal(snap.error, '');
  assert.equal(snap.netStates['n-g'].state, 'high');
  assert.equal(snap.widgetStates.find((w) => w.ref === 'rgb').active, true, 'Multi-pin RGB LED activates on second pin');
  assert.ok(snap.serial.some((s) => s.text === '42'), 'Expression user function call should return 42');
  console.log('✓ User-defined functions & multi-pin widget test passed');
}

// 5. Active-step part & net touch tracking for Step/Run animations
{
  const sim = new PinbinSimulator(
    esp32Project,
    'void setup() {\n  Wire.begin(21, 22);\n  pinMode(4, INPUT_PULLUP);\n}\nvoid loop() {\n  int b = digitalRead(4);\n  digitalWrite(13, HIGH);\n  delay(50);\n}\n',
    'arduino'
  );
  sim.stepOne(true); // Wire.begin(21, 22)
  let s = sim.getSnapshot();
  assert.ok(s.touchedRefs.includes('oled'), 'Wire.begin should touch I2C OLED node');
  assert.ok(s.touchedNets.includes('n-sda'), 'Wire.begin should touch I2C net');

  sim.stepOne(true); // pinMode(4, INPUT_PULLUP)
  s = sim.getSnapshot();
  assert.ok(s.touchedRefs.includes('btn1'), 'pinMode should touch Button node');

  sim.stepOne(true); // int b = digitalRead(4)
  s = sim.getSnapshot();
  assert.ok(s.touchedRefs.includes('btn1'), 'digitalRead should touch Button node');
  assert.ok(s.touchedNets.includes('n-btn'), 'digitalRead should touch Button net');

  sim.stepOne(true); // digitalWrite(13, HIGH)
  s = sim.getSnapshot();
  assert.ok(s.touchedRefs.includes('led1'), 'digitalWrite should touch LED node');
  assert.ok(s.touchedNets.includes('n-led'), 'digitalWrite should touch LED net');
  console.log('✓ Active-step part & net animation tracking test passed');
}

// 6. Board pin map comes from part data (electrical_facts.pins), never from app code.
//    Fixture data copies the maker's published table for one board (printed D4 = chip GPIO6).
{
  const board = {
    ref: 'mcu',
    role: 'mcu',
    name: 'Test board with printed D labels',
    category: 'Microcontrollers',
    electrical_facts: {
      pins: [
        { label: 'D1', gpio: 'GPIO3', kind: 'io' },
        { label: 'D4', gpio: 'GPIO6', kind: 'io' },
        { label: 'D5', gpio: 'GPIO7', kind: 'io' },
      ],
      pin_prefix: 'GPIO',
    },
  };
  const makeProject = (mcu) => ({
    id: 'px',
    name: 'Alias Test',
    items: [
      mcu,
      { ref: 'oled', role: 'periph', name: 'OLED', category: 'Displays', electrical_facts: { i2c: '0x3C', kind: 'display' } },
      { ref: 'btn1', role: 'periph', name: 'Wake Button', category: 'Prototyping', electrical_facts: { kind: 'button' } },
    ],
    nets: [
      { id: 'n-sda', name: 'SDA', kind: 'i2c', conns: [['mcu', 'D4'], ['oled', 'SDA']] },
      { id: 'n-scl', name: 'SCL', kind: 'i2c', conns: [['mcu', 'D5'], ['oled', 'SCL']] },
      { id: 'n-btn', name: 'BTN', kind: 'sig', conns: [['mcu', 'D1'], ['btn1', 'OUT']] },
    ],
  });

  const withMap = makeProject(board);
  const topo = buildSimTopology(withMap);
  const oled = topo.widgets.find((w) => w.ref === 'oled');
  const btn = topo.widgets.find((w) => w.ref === 'btn1');
  assert.deepEqual([...oled.pins].sort(), ['GPIO6', 'GPIO7'], 'Printed D4/D5 must follow the data map to GPIO6/GPIO7');
  assert.deepEqual(btn.pins, ['GPIO3'], 'Printed D1 must follow the data map to GPIO3');

  const touchedWithin = (sim, ref, steps = 4) => {
    for (let i = 0; i < steps; i++) {
      sim.stepOne(true);
      if (sim.getSnapshot().touchedRefs.includes(ref)) return true;
    }
    return false;
  };
  // Code with the chip number and code with the printed label must reach the same part.
  const simA = new PinbinSimulator(withMap, 'void setup() {\n  pinMode(3, INPUT_PULLUP);\n  delay(1);\n}\nvoid loop() {}\n', 'arduino');
  assert.ok(touchedWithin(simA, 'btn1'), 'pinMode(3) should reach the button wired to printed D1');
  const simB = new PinbinSimulator(withMap, 'void setup() {\n  pinMode(D1, INPUT_PULLUP);\n  delay(1);\n}\nvoid loop() {}\n', 'arduino');
  assert.ok(touchedWithin(simB, 'btn1'), 'pinMode(D1) should reach the button wired to printed D1');

  // Without a pin map in the data, the app must not invent one.
  const noMap = makeProject({ ...board, electrical_facts: {} });
  const btnNoMap = buildSimTopology(noMap).widgets.find((w) => w.ref === 'btn1');
  assert.notDeepEqual(btnNoMap.pins, ['GPIO3'], 'Without data, the simulator must not guess the D1 -> GPIO3 map');
  console.log('✓ Data-driven board pin map (electrical_facts.pins) test passed');
}

// 7. Simulator control comes from the part's data (electrical_facts.kind), never from its name.
{
  const proj = {
    id: 'pk',
    name: 'Kind Test',
    items: [
      { ref: 'mcu', role: 'mcu', name: 'Board', category: 'Microcontrollers', electrical_facts: esp32Facts() },
      { ref: 'a', role: 'periph', name: 'Blue LED', category: 'Passives' },
      { ref: 'b', role: 'periph', name: 'Mystery part', category: 'Passives', electrical_facts: { kind: 'button' } },
    ],
    nets: [
      { id: 'na', name: 'A', kind: 'sig', conns: [['mcu', 'GPIO13'], ['a', 'A']] },
      { id: 'nb', name: 'B', kind: 'sig', conns: [['mcu', 'GPIO4'], ['b', 'OUT']] },
    ],
  };
  const w = buildSimTopology(proj).widgets;
  assert.equal(w.find((x) => x.ref === 'a').kind, 'generic', 'A name with "LED" but no kind must not become an LED');
  assert.equal(w.find((x) => x.ref === 'b').kind, 'button', 'kind: button must become a button');
  console.log('✓ Simulator control from part kind test passed');
}

// An open switch in a chain must not make the display a direct board connection.
const chained = buildSimTopology({ ...esp32Project, nets: [
  { id: 's', chain: true, conns: [['mcu', 'GPIO13'], ['btn1', '1'], ['btn1', '2'], ['led1', 'A']] },
] });
assert.deepEqual(chained.pinToNet.get('GPIO13').nodes, ['btn1']);
