// Shared 6-phase beginner-safe physical build guide engine.
// Used by the Wiring Map (GND overlay), Build workbench (project-build.js), and all
// build exports (build-export.js: PNG, PDF, Markdown) so guidance never drifts.
import { plainWarningText } from './state.js';
import { resolveProjectItem, warningsOfProject } from './rules.js';

export const KIND_LABELS = {
  bat: 'Battery',
  v5: '5 V',
  v33: '3.3 V',
  gnd: 'GND',
  i2c: 'I2C',
  spi: 'SPI',
  sig: 'Signal',
};

const CHARGER_RE = /\b(tp4056|charger|bms|powerboost|mcp73831|bq24\d*|lipo\s+charger)\b/i;
const LIPO_RE = /\b(li-?po|li-?ion|18650|lithium|lipo|3\.7\s*v\s*battery|battery\s*pack)\b/i;
const COIN_RE = /\b(cr2032|cr2025|cr1220|lir2032|coin\s*cell|rtc|ds3231|ds1307|pcf8523)\b/i;
const BUTTON_RE = /\b(button|tactile|push\s*button|momentary)\b/i;
const PASSIVE_SERIES_RE = /\b(switch|diode|schottky|1n\d{4}|resistor|capacitor|fuse)\b/i;
const LED_DIODE_RE = /\b(led|diode|1n\d{4}|schottky|neopixel|ws2812)\b/i;
const INDUCTIVE_RE = /\b(motor|relay|solenoid|pump|fan|stepper|servo)\b/i;
const BACKLIGHT_PIN_RE = /\b(blk|bl|backlight|leda|ledk)\b/i;
const UART_PIN_RE = /\b(tx|rx|txd|rxd|uart)\b/i;
const BREADBOARD_RE = /\b(breadboard|jumper|dupont|protoboard|perfboard)\b/i;
const WEARABLE_RE = /\b(watch|smartwatch|wearable|wrist|strap|portable|pocket|badge)\b/i;
const NON_ELECTRICAL_RE = /\b(tape|kapton|wire|jumper|glue|screw|bolt|nut|case|enclosure|strap|band|heat\s*shrink|solder|flux|breadboard|perfboard|standoff)\b/i;
const GND_PIN_RE = /^(gnd|ground|b-|out-|vss|agnd|dgnd|-)$/i;

export function kindLabelOfNet(net) {
  const kind = net?.kind || 'sig';
  if (kind === 'gnd') return KIND_LABELS.gnd;
  return net?.rail ? `${net.rail} V` : KIND_LABELS[kind] || 'Signal';
}

// Classify component hardware strictly by identity (displayName, fullName, name, category) — NEVER from free-text notes.
function itemIdentity(item) {
  if (!item) return '';
  return [item.displayName, item.fullName, item.name, item.category].filter(Boolean).join(' ');
}

function isChargerItem(item) {
  const id = itemIdentity(item);
  return CHARGER_RE.test(id) && !COIN_RE.test(id);
}

function isLipoItem(item) {
  const id = itemIdentity(item);
  return LIPO_RE.test(id) && !COIN_RE.test(id);
}

export function isGndNet(net) {
  if (!net) return false;
  if (net.kind === 'gnd') return true;
  const nm = String(net.name || '').trim().toLowerCase();
  if (/\b(gnd|ground)\b/.test(nm)) return true;
  const conns = net.conns || [];
  return conns.length > 0 && conns.every(([, pin]) => GND_PIN_RE.test(String(pin || '').trim()));
}

function isPowerLastNet(net, proj) {
  if (!net || isGndNet(net)) return false;
  if (net.kind === 'bat') return true;
  const nm = String(net.name || '').toLowerCase();
  if (/\b(battery|vbat|li-?po|coin\s*cell|backup\s*bat)\b/.test(nm)) return true;
  return (net.conns || []).some(([ref]) => {
    const it = resolveProjectItem(proj, ref);
    return it && (isLipoItem(it) || isChargerItem(it));
  });
}

function isPowerRailNet(net) {
  if (!net || isGndNet(net)) return false;
  return net.kind === 'v33' || net.kind === 'v5' || Boolean(net.rail);
}

/**
 * Classify a wiring net into its safe physical build phase:
 *   'ground'  (Phase 2) -> explicit or suggested GND nets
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
 * beginner tips for a single wiring step (covering grounding, orientation, polarity,
 * signals, GPIO limits, and missing refs).
 */
export function describeWireStep(proj, net) {
  const phase = netBuildPhase(net, proj);
  const stops = netStopsData(proj, net);
  const tips = [];

  let action =
    'Connect these pins with a jumper wire while USB and battery power are OFF. Read the printed label on each board instead of counting pins.';
  if (phase === 'ground') {
    action =
      net.autoAction ||
      'Connect these ground (GND) pins while power is OFF so every part shares the same reference.';
  } else if (phase === 'rails') {
    const vText = net.rail ? `${net.rail} V` : kindLabelOfNet(net);
    action = `Connect this ${vText} power wire while USB and battery power are still OFF. Confirm every part on this wire accepts ${vText}.`;
  } else if (phase === 'power') {
    action =
      'Complete all ground, signal, power rail, and pre-power safety checks BEFORE connecting this power or battery wire. Check positive (+) and negative (-) polarity twice.';
  }

  if (net.suggested) {
    tips.push({
      sev: 'check',
      text: 'Auto-suggested ground wire because this project does not have saved GND nets yet. Verify the printed GND labels on your physical boards.',
    });
  }
  if (net.autoNote) {
    tips.push({
      sev: net.autoWarn ? 'danger' : 'info',
      text: net.autoNote,
    });
  }

  // Missing / unresolved part ID check (e.g. dangling "n7")
  const missingRefs = stops.filter((s) => s.missing).map((s) => s.ref);
  if (missingRefs.length) {
    tips.push({
      sev: 'danger',
      text: `Part ID ${missingRefs.join(', ')} is not in your project parts list. Fix this wire in Edit project before building.`,
    });
  }

  const allIdent = stops.map((s) => `${itemIdentity(s.item)} ${s.pin}`).join(' ');
  const pinNames = stops.map((s) => s.pin).join(' ');

  if (phase === 'ground' && !net.autoWarn && /\bB-\b/i.test(pinNames)) {
    tips.push({
      sev: 'danger',
      text: 'Connect battery negative ONLY to B-. Never bridge B- to OUT- or common GND, or you will disable battery protection.',
    });
  }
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
  if (BUTTON_RE.test(allIdent) && phase === 'signals') {
    tips.push({
      sev: 'info',
      text: 'On a 4-leg push button, wire two diagonally opposite legs—neighboring legs are often joined inside. Connect one side to this GPIO pin and the other side to GND, and use INPUT_PULLUP in code.',
    });
  }
  if (LED_DIODE_RE.test(allIdent) && phase !== 'ground') {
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
  if (INDUCTIVE_RE.test(allIdent) && phase === 'signals') {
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
 * Generate structured fallback ground (GND) wire objects ONLY when a project has no
 * saved kind='gnd' nets yet. Classifies parts strictly by part identity (never notes)
 * and marks every generated net with suggested: true.
 */
export function buildFallbackGroundNets(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  if (!items.length) return [];

  const mcu = items.find((x) => x.role === 'mcu') || items.find((x) => x.category === 'Microcontrollers') || items[0];
  const charger = items.find((x) => isChargerItem(x));
  const lipo = items.find((x) => isLipoItem(x));

  const out = [];
  let seq = 0;
  const pushNet = ({ name, conns, autoNote = '', autoWarn = false, autoAction = '', isolated = false }) => {
    out.push({
      id: `auto_gnd_${seq++}`,
      name,
      kind: 'gnd',
      conns,
      wired: false,
      suggested: true,
      isolated,
      autoNote,
      autoWarn,
      autoAction,
    });
  };

  if (charger && lipo) {
    pushNet({
      name: `${lipo.displayName} negative to charger B-`,
      conns: [
        [lipo.ref, '−'],
        [charger.ref, 'B-'],
      ],
      isolated: true,
      autoAction:
        'Connect the battery negative (black) lead to the charger B- pad only. Keep the battery unplugged or switch OFF until Phase 6.',
      autoNote:
        'Connect battery negative ONLY to B-. Never bridge B- to OUT- or common GND, or you will disable battery protection.',
      autoWarn: true,
    });
    if (mcu && mcu.ref !== charger.ref) {
      pushNet({
        name: `${charger.displayName} OUT- to ${mcu.displayName} GND`,
        conns: [
          [charger.ref, 'OUT-'],
          [mcu.ref, 'GND'],
        ],
        autoNote: 'Connect charger output ground (OUT-) to the microcontroller GND rail.',
      });
    }
  } else if (lipo && mcu && lipo.ref !== mcu.ref) {
    pushNet({
      name: `${lipo.displayName} negative to ${mcu.displayName} GND`,
      conns: [
        [lipo.ref, '−'],
        [mcu.ref, 'GND'],
      ],
      autoNote: 'Connect battery negative to the shared GND rail (keep battery disconnected until Phase 6).',
    });
  }

  for (const x of items) {
    if (!x) continue;
    if (mcu && x.ref === mcu.ref) continue;
    if (charger && x.ref === charger.ref) continue;
    if (lipo && x.ref === lipo.ref) continue;
    const ident = itemIdentity(x);
    if (x.role === 'material' || NON_ELECTRICAL_RE.test(ident)) continue;
    if (PASSIVE_SERIES_RE.test(ident)) continue;
    if (x.facts?.logic === 'none' && !BUTTON_RE.test(ident) && !LED_DIODE_RE.test(ident)) continue;

    const isBtn = BUTTON_RE.test(ident);
    const isCoin = COIN_RE.test(ident) && /cr\d{4}|coin\s*cell/i.test(ident);
    if (isCoin) {
      const rtc = items.find((q) => q.ref !== x.ref && /\b(rtc|ds3231|ds1307|pcf8523)\b/i.test(itemIdentity(q)));
      if (rtc) {
        pushNet({
          name: `${x.displayName} negative in ${rtc.displayName} holder`,
          conns: [
            [x.ref, '−'],
            [rtc.ref, 'BAT−'],
          ],
          isolated: true,
          autoNote: 'Seat the coin cell flat with the + side matching the holder label.',
        });
      }
      continue;
    }

    pushNet({
      name: `${x.displayName} GND`,
      conns: [
        [mcu.ref, 'GND'],
        [x.ref, isBtn ? 'GND leg' : 'GND'],
      ],
      autoNote: isBtn
        ? 'Connect the opposite button leg to GND so pressing it pulls the signal pin LOW.'
        : 'Connect to the shared ground rail.',
    });
  }

  return out;
}

/**
 * Legacy helper returning simplified ground steps for Markdown/SVG exports.
 */
export function buildGroundSteps(proj) {
  return buildFallbackGroundNets(proj).map((n) => {
    const stops = netStopsData(proj, n);
    const a = stops[0];
    const b = stops[1];
    return {
      from: a ? `${a.name}${a.pin ? ` (${a.pin})` : ''}` : '',
      to: b ? `${b.name}${b.pin ? ` (${b.pin})` : ''}` : '',
      note: n.autoNote || 'Connect to the shared ground rail.',
      warn: Boolean(n.autoWarn),
      suggested: Boolean(n.suggested),
    };
  });
}

/**
 * Return all wiring nets for Map display, optionally including explicit and fallback GND nets.
 */
export function mapNetsForProject(proj, { showGnd = true } = {}) {
  const raw = proj?.nets || [];
  if (!showGnd) {
    return raw.filter((n) => !isGndNet(n));
  }
  const hasExplicitGnd = raw.some((n) => isGndNet(n));
  if (hasExplicitGnd) return raw;
  return [...raw, ...buildFallbackGroundNets(proj)];
}

/**
 * Compute dynamic, context-aware out-of-scope safety reminders based on all
 * hardware present in the project (power, orientation, mechanical, thermal, signals).
 */
export function buildOutOfScopeReminders(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  const allIdent = items.map((x) => itemIdentity(x)).join(' ');
  const metaText = [proj?.name, proj?.description, proj?.notes, ...(proj?.tags || []), allIdent]
    .filter(Boolean)
    .join(' ');

  const hasCharger = items.some((x) => isChargerItem(x));
  const hasLipo = items.some((x) => isLipoItem(x));
  const hasCoin = items.some((x) => COIN_RE.test(itemIdentity(x)));
  const hasBreadboard = BREADBOARD_RE.test(metaText);
  const hasWearable = WEARABLE_RE.test(metaText);
  const hasInductive = items.some((x) => INDUCTIVE_RE.test(itemIdentity(x)));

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
  const fallbackGroundNets = explicitGroundNets.length ? [] : buildFallbackGroundNets(proj);
  const groundNets = explicitGroundNets.length ? explicitGroundNets : fallbackGroundNets;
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
    fallbackGroundNets,
    groundNets,
    autoGroundSteps,
    signalNets,
    railNets,
    projectChecks,
    reminders,
    powerNets,
  };
}
