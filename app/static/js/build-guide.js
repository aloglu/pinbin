// Shared 6-phase beginner-safe physical build guide engine.
// Used by both the interactive Build checklist UI (project-build.js) and all
// build exports (build-export.js: PNG, PDF, Markdown) so guidance never drifts.
import { plainWarningText } from './state.js';
import { resolveProjectItem, warningsOfProject } from './rules.js';

export const KIND_LABELS = {
  bat: 'Battery',
  v5: '5 V',
  v33: '3.3 V',
  i2c: 'I2C',
  spi: 'SPI',
  sig: 'Signal',
};

const CHARGER_RE = /\b(tp4056|charger|charging|bms|powerboost|mcp73831|bq24|lipo\s+charger)\b/i;
const LIPO_RE = /\b(li-?po|li-?ion|18650|lithium|lipo|3\.7\s*v\s*battery|battery\s*pack)\b/i;
const COIN_RE = /\b(cr2032|cr2025|cr1220|lir2032|coin\s*cell|rtc|ds3231|ds1307|pcf8523)\b/i;
const BUTTON_RE = /\b(button|tactile|push\s*button|momentary|switch|keypad)\b/i;
const LED_DIODE_RE = /\b(led|diode|1n\d{4}|schottky|neopixel|ws2812)\b/i;
const INDUCTIVE_RE = /\b(motor|relay|solenoid|pump|fan|stepper|servo)\b/i;
const BACKLIGHT_PIN_RE = /\b(blk|bl|backlight|leda|ledk)\b/i;
const UART_PIN_RE = /\b(tx|rx|txd|rxd|uart)\b/i;
const BREADBOARD_RE = /\b(breadboard|jumper|dupont|protoboard|perfboard)\b/i;
const WEARABLE_RE = /\b(watch|smartwatch|wearable|wrist|strap|portable|pocket|badge)\b/i;
const NON_ELECTRICAL_RE = /\b(tape|kapton|wire|jumper|glue|screw|bolt|nut|case|enclosure|strap|band|heat\s*shrink|solder|flux|breadboard|perfboard|standoff)\b/i;

export function kindLabelOfNet(net) {
  const kind = net?.kind || 'sig';
  return net?.rail ? `${net.rail} V` : KIND_LABELS[kind] || 'Signal';
}

function itemText(item) {
  if (!item) return '';
  return [item.displayName, item.fullName, item.name, item.category, item.project_notes]
    .filter(Boolean)
    .join(' ');
}

function isGndNet(net) {
  const nm = String(net?.name || '').trim().toLowerCase();
  if (/\b(gnd|ground)\b/.test(nm)) return true;
  const conns = net?.conns || [];
  return conns.length > 0 && conns.every(([, pin]) => /^(gnd|ground|b-|out-|-)$/i.test(String(pin || '').trim()));
}

function isPowerLastNet(net, proj) {
  if (!net) return false;
  if (net.kind === 'bat') return true;
  const nm = String(net.name || '').toLowerCase();
  if (/\b(battery|vbat|li-?po|coin\s*cell|backup\s*bat)\b/.test(nm)) return true;
  return (net.conns || []).some(([ref]) => {
    const it = resolveProjectItem(proj, ref);
    return it && (LIPO_RE.test(itemText(it)) || CHARGER_RE.test(itemText(it)));
  });
}

function isPowerRailNet(net) {
  if (!net) return false;
  return net.kind === 'v33' || net.kind === 'v5' || Boolean(net.rail);
}

/**
 * Classify a wiring net into its safe physical build phase:
 *   'ground'  (Phase 2) -> explicit GND nets if present
 *   'signals' (Phase 3) -> I2C, SPI, digital/analog signals, buttons, sensors
 *   'rails'   (Phase 4) -> 3.3 V / 5 V regulated power distribution rails (unpowered)
 *   'power'   (Phase 6) -> Battery / charger / power source connections (LAST)
 */
export function netBuildPhase(net, proj) {
  if (isGndNet(net)) return 'ground';
  if (isPowerLastNet(net, proj)) return 'power';
  if (isPowerRailNet(net)) return 'rails';
  return 'signals';
}

const PHASE_RANK = { ground: 1, signals: 2, rails: 3, power: 4 };

/**
 * Return project nets ordered strictly in safe physical build order
 * (Ground -> Signals -> Power rails -> Battery/Power LAST), preserving
 * original order within each phase.
 */
export function orderedBuildNets(proj) {
  const nets = proj?.nets || [];
  return nets
    .map((net, idx) => ({ net, idx, phase: netBuildPhase(net, proj) }))
    .sort((a, b) => PHASE_RANK[a.phase] - PHASE_RANK[b.phase] || a.idx - b.idx)
    .map((x) => x.net);
}

export function netStopsData(proj, net) {
  return (net?.conns || []).map(([ref, pin]) => {
    const item = resolveProjectItem(proj, ref);
    const missing = !item;
    const name = item ? item.displayName : ref;
    const bin = item?.owned && item.src?.location ? item.src.location : '';
    return { ref, name, pin: pin || '', bin, missing, item };
  });
}

/**
 * Generate plain Simplified Technical English (STE) guidance and context-aware
 * beginner tips for a single wiring step (covering orientation, polarity,
 * signals, GPIO limits, and missing refs—not just power).
 */
export function describeWireStep(proj, net) {
  const phase = netBuildPhase(net, proj);
  const stops = netStopsData(proj, net);
  const tips = [];

  // Base STE action sentence by safe build phase
  let action =
    'Connect these pins with a jumper wire while USB and battery power are OFF. Read the printed label on each board instead of counting pins.';
  if (phase === 'ground') {
    action = 'Connect these ground (GND) pins while power is OFF so every part shares the same reference.';
  } else if (phase === 'rails') {
    const vText = net.rail ? `${net.rail} V` : kindLabelOfNet(net);
    action = `Connect this ${vText} power wire while USB and battery power are still OFF. Confirm every part on this wire accepts ${vText}.`;
  } else if (phase === 'power') {
    action =
      'Complete all ground, signal, power rail, and pre-power safety checks BEFORE connecting this power or battery wire. Check positive (+) and negative (-) polarity twice.';
  }

  // Missing / unresolved part ID check (e.g. dangling "n7")
  const missingRefs = stops.filter((s) => s.missing).map((s) => s.ref);
  if (missingRefs.length) {
    tips.push({
      sev: 'danger',
      text: `Part ID ${missingRefs.join(', ')} is not in your project parts list. Fix this wire in Edit project before building.`,
    });
  }

  const allText = stops.map((s) => `${itemText(s.item)} ${s.pin}`).join(' ');
  const pinNames = stops.map((s) => s.pin).join(' ');

  if (net.kind === 'i2c') {
    tips.push({
      sev: 'info',
      text: 'Match SDA to SDA and SCL to SCL (same name to same name). I2C wires need pull-up resistors to 3.3 V (many breakout modules already include them). If a sensor has an address pin (SDO or ADDR), connect it so it does not float.',
    });
  }
  if (net.kind === 'spi') {
    tips.push({
      sev: 'info',
      text: 'Check each board’s printed pin names carefully. Some displays label the SPI clock as SCL or SCK, and data as SDA or MOSI.',
    });
  }
  if (UART_PIN_RE.test(pinNames)) {
    tips.push({
      sev: 'check',
      text: 'Cross serial wires: connect TX (transmit) on one board to RX (receive) on the other board.',
    });
  }
  if (BUTTON_RE.test(allText) && phase === 'signals') {
    tips.push({
      sev: 'info',
      text: 'On a 4-leg push button, wire two diagonally opposite legs—neighboring legs are often joined inside. Connect one side to this GPIO pin and the other side to GND, and use INPUT_PULLUP in code.',
    });
  }
  if (LED_DIODE_RE.test(allText)) {
    tips.push({
      sev: 'check',
      text: 'Check component direction: on an LED, the longer leg is + and the flat edge is -. On a diode, the printed stripe marks the negative (cathode) side. Always use a resistor with a bare LED.',
    });
  }
  if (BACKLIGHT_PIN_RE.test(pinNames)) {
    tips.push({
      sev: 'check',
      text: 'Check the display backlight (BLK) current first. A microcontroller GPIO pin can supply only small current (~12–20 mA); use a transistor or MOSFET if BLK drives the LED directly.',
    });
  }
  if (INDUCTIVE_RE.test(allText) && phase === 'signals') {
    tips.push({
      sev: 'check',
      text: 'Do not drive motors, relays, or solenoids directly from a microcontroller pin. Use a driver module or transistor with a protection diode.',
    });
  }
  if (phase === 'rails') {
    tips.push({
      sev: 'info',
      text: 'Never touch a power rail wire to a GND pin or to a different voltage rail (such as 5 V into a 3.3 V pin).',
    });
  }

  return { phase, action, stops, tips };
}

/**
 * Automatically build beginner Ground (GND) wiring steps from project parts,
 * including protected Li-Po charger B- vs OUT- separation when relevant.
 */
export function buildGroundSteps(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  if (!items.length) return [];

  const mcu = items.find((x) => x.role === 'mcu') || items[0];
  const charger = items.find((x) => CHARGER_RE.test(itemText(x)));
  const lipo = items.find((x) => LIPO_RE.test(itemText(x)) && !COIN_RE.test(itemText(x)));

  const steps = [];
  if (charger && lipo) {
    steps.push({
      from: `${lipo.displayName} (negative / black -)`,
      to: `${charger.displayName} B-`,
      note: 'Connect battery negative ONLY to B-. Never bridge B- to OUT- or common GND, or you will disable battery protection.',
      warn: true,
    });
    if (mcu && mcu.ref !== charger.ref) {
      steps.push({
        from: `${charger.displayName} OUT-`,
        to: `${mcu.displayName} GND`,
        note: 'Connect charger output ground (OUT-) to the microcontroller GND rail.',
        warn: false,
      });
    }
  } else if (lipo && mcu && lipo.ref !== mcu.ref) {
    steps.push({
      from: `${lipo.displayName} (negative / black -)`,
      to: `${mcu.displayName} GND`,
      note: 'Connect battery negative to the shared GND rail (keep battery disconnected until Phase 6).',
      warn: false,
    });
  }

  for (const x of items) {
    if (!x) continue;
    if (mcu && x.ref === mcu.ref) continue;
    if (charger && x.ref === charger.ref) continue;
    if (lipo && x.ref === lipo.ref) continue;
    if (x.role === 'material' || NON_ELECTRICAL_RE.test(itemText(x))) continue;
    if (x.facts?.logic === 'none' && !BUTTON_RE.test(itemText(x)) && !LED_DIODE_RE.test(itemText(x))) continue;

    const isBtn = BUTTON_RE.test(itemText(x));
    const isCoin = COIN_RE.test(itemText(x)) && /cr\d{4}|coin\s*cell/i.test(itemText(x));
    if (isCoin) {
      steps.push({
        from: `${x.displayName} (-)`,
        to: 'RTC battery holder negative (-)',
        note: 'Seat the coin cell flat with the + side matching the holder label.',
        warn: false,
      });
      continue;
    }

    steps.push({
      from: `${mcu.displayName} GND`,
      to: isBtn ? `${x.displayName} (opposite leg)` : `${x.displayName} GND`,
      note: isBtn
        ? 'Connect the opposite button leg to GND so pressing it pulls the signal pin LOW.'
        : 'Connect to the shared ground rail.',
      warn: false,
    });
  }

  return steps;
}

/**
 * Compute dynamic, context-aware out-of-scope safety reminders based on all
 * hardware present in the project (power, orientation, mechanical, thermal, signals).
 */
export function buildOutOfScopeReminders(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  const allText = [
    proj?.name,
    proj?.description,
    proj?.notes,
    ...(proj?.tags || []),
    ...items.map((x) => itemText(x)),
  ]
    .filter(Boolean)
    .join(' ');

  const hasCharger = items.some((x) => CHARGER_RE.test(itemText(x)));
  const hasLipo = items.some((x) => LIPO_RE.test(itemText(x)) && !COIN_RE.test(itemText(x)));
  const hasCoin = items.some((x) => COIN_RE.test(itemText(x)));
  const hasBreadboard = BREADBOARD_RE.test(allText);
  const hasWearable = WEARABLE_RE.test(allText);
  const hasInductive = items.some((x) => INDUCTIVE_RE.test(itemText(x)));

  const out = [
    {
      sev: 'check',
      title: 'Check for short circuits before turning power on',
      body: 'Inspect every wire and bare metal pin. If you have a multimeter, test continuity between 3.3 V / 5 V and GND—it must NOT beep continuously.',
    },
    {
      sev: 'check',
      title: 'Test one part at a time and watch for heat',
      body: 'If you are unsure, test on USB first with one module connected. Unplug power at once if any chip, wire, or battery feels warm or smells hot.',
    },
  ];

  if (hasBreadboard) {
    out.push({
      sev: 'info',
      title: 'Breadboard layout check',
      body: 'Confirm no module has two different pins plugged into the same 5-hole strip, and check whether your breadboard power rails have a split gap in the middle.',
    });
  }

  if (hasCharger || hasLipo) {
    out.push({
      sev: 'danger',
      title: 'Li-Po battery and charger safety',
      body: 'Match the charger current to your battery size (a default TP4056 charges at 1000 mA, which is too fast for batteries under 1000 mAh—change the PROG resistor first). Keep the power switch OFF while charging, and do not plug in USB and battery power together unless your circuit isolates them.',
    });
    out.push({
      sev: 'danger',
      title: 'Protect the soft battery pouch',
      body: 'Keep sharp header pins away from the battery pouch. Never bend, squeeze, or puncture a Li-Po battery, and cover exposed metal leads before closing a case.',
    });
  }

  if (hasCoin) {
    out.push({
      sev: 'danger',
      title: 'Check RTC coin-cell charging circuit',
      body: 'Some RTC boards try to charge the coin cell. Before inserting a non-rechargeable CR2032 battery, check your exact module and disable its charging resistor or diode if present.',
    });
  }

  if (hasInductive) {
    out.push({
      sev: 'check',
      title: 'Protect against motor or relay spikes',
      body: 'Motors and relays create voltage spikes when turning off. Use a proper driver board or flyback diode instead of wiring them directly to a microcontroller pin.',
    });
  }

  if (hasWearable) {
    out.push({
      sev: 'check',
      title: 'Wearable and enclosure safety',
      body: 'Breadboard jumper wires come loose during movement. Move to soldered connections, insulate every bare lead, and use a protective case before wearing. Remove from your wrist before charging.',
    });
  }

  return out;
}

/**
 * Build the complete 6-phase safe beginner build guide structure for a project.
 */
export function buildSafeGuide(proj) {
  const orderedNets = orderedBuildNets(proj);
  const explicitGroundNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'ground');
  const signalNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'signals');
  const railNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'rails');
  const powerNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'power');

  const prepSteps = [
    'Unplug the USB cable and keep any battery disconnected (or switch OFF). Never move wires while power is connected.',
    'Work on a dry, non-metal desk so bare pins underneath boards cannot short together.',
    'Read the printed pin labels on each board (for example, GPIO4 vs D4 are often different pins). Never guess by counting holes.',
  ];

  const autoGroundSteps = explicitGroundNets.length ? [] : buildGroundSteps(proj);
  const projectChecks = warningsOfProject(proj)
    .filter((w) => w.sev !== 'ok')
    .map((w) => ({
      id: w.id,
      src: w.src,
      sev: w.sev,
      done: w.src === 'assistant' && Boolean(w.is_done),
      text: plainWarningText(w.t),
    }));
  const reminders = buildOutOfScopeReminders(proj);

  return {
    orderedNets,
    prepSteps,
    explicitGroundNets,
    autoGroundSteps,
    signalNets,
    railNets,
    projectChecks,
    reminders,
    powerNets,
  };
}
