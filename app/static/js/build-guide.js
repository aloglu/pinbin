// Shared 6-phase beginner-safe physical build guide engine.
// Used by the Wiring Map (GND overlay), Build workbench (project-build.js), and all
// build exports (build-export.js: PNG, PDF, Markdown) so guidance never drifts.
import { conductors } from './circuit.js';
import { plainWarningText } from './state.js';
import { resolveProjectItem, warningsOfProject } from './rules.js';
import {
  pinRoleOf,
  pinLabelWithRole,
  groundPinLabel,
  partKind,
  hasHazard,
  isElectricalPart,
  unclassified,
  isLipoPart,
  isChargerPart,
  isCoinCellPart,
  isInductivePart,
  headersOf,
  SERIES_KINDS,
} from './part-facts.js';
import { boardSpec } from './board-spec.js';

export const KIND_LABELS = {
  bat: 'Battery',
  v5: '5 V',
  v33: '3.3 V',
  gnd: 'GND',
  i2c: 'I2C',
  spi: 'SPI',
  sig: 'Signal',
};

// Project tags (data) that mark a build that is worn or carried.
const WEARABLE_TAGS = new Set(['wearable', 'portable']);

export function kindLabelOfNet(net) {
  const kind = net?.kind || 'sig';
  if (kind === 'gnd') return KIND_LABELS.gnd;
  return net?.rail ? `${net.rail} V` : KIND_LABELS[kind] || 'Signal';
}


// Part type and hazards come only from each part's data (see part-facts.js), never from its name.
const isChargerItem = isChargerPart;
const isLipoItem = isLipoPart;

// A wire is a ground wire only when its data says so (kind: 'gnd'); never from its name or pin labels.
export function isGndNet(net) {
  return Boolean(net) && net.kind === 'gnd';
}

function isPowerLastNet(net, proj) {
  if (!net) return false;
  if (net.kind === 'bat') return true;
  return (net.conns || []).some(([ref, pin]) => {
    const it = resolveProjectItem(proj, ref);
    // A board with a charger still has ordinary signal and supply pins.
    return partKind(it) === 'battery' || isLipoItem(it) || isCoinCellPart(it) ||
      ['battery_pos', 'battery_neg'].includes(pinRoleOf(it, pin));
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
  if (isPowerLastNet(net, proj)) return 'power';
  if (isGndNet(net)) return 'ground';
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
    .sort((a, b) => PHASE_RANK[a.phase] - PHASE_RANK[b.phase] || Number(isGndNet(b.net)) - Number(isGndNet(a.net)) || a.idx - b.idx)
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

  const stopItems = stops.map((s) => s.item).filter(Boolean);
  const stopKinds = new Set(stopItems.map((it) => partKind(it)));
  // Pin roles come from each part's pin data (electrical_facts.pins[].role), never from label text:
  // some modules print their labels from the other board's side.
  const stopRoles = stops.map((s) => pinRoleOf(s.item, s.pin));

  const bn = stops.find((s, i) => stopRoles[i] === 'battery_neg' && isChargerItem(s.item));
  if (!net.autoWarn && bn) {
    tips.push({
      sev: 'danger',
      text: `Connect the battery negative ONLY to ${bn.pin} on ${bn.name}. Never join this pin to the output ground or to common GND: that bypasses the battery protection.`,
    });
  }
  if (net.kind === 'i2c') {
    tips.push({
      sev: 'info',
      text: 'Match SDA to SDA and SCL to SCL (same name to same name). I2C wires need pull-up resistors to the same voltage that powers the I2C devices. Many breakout modules already include them; check each module\'s official page. If a module has an address pin, for example ADDR (address) or SDO (serial data out), connect it as its page says. Then the pin does not float.',
    });
  }
  if (net.kind === 'spi') {
    tips.push({
      sev: 'info',
      text: 'Check each board’s printed pin names carefully. Some displays label the SPI clock as SCL or SCK, and data as SDA or MOSI.',
    });
  }
  const txCount = stopRoles.filter((r) => r === 'uart_tx').length;
  const rxCount = stopRoles.filter((r) => r === 'uart_rx').length;
  if (txCount > 1 || rxCount > 1) {
    tips.push({
      sev: 'danger',
      text: `This wire joins two ${txCount > 1 ? 'sending (TX)' : 'receiving (RX)'} pins. A sending pin must connect to a receiving pin. Fix this wire in the plan.`,
    });
  } else if (txCount === 1 && rxCount === 1) {
    tips.push({ sev: 'info', text: 'This wire joins a sending (TX) pin to a receiving (RX) pin, as the part data says it should.' });
  }
  if (stopKinds.has('button') && phase === 'signals') {
    tips.push({
      sev: 'info',
      text: 'Use the pair of legs you tested during prep. If the other leg goes to ground (GND), use an input with a pull-up. A pull-up keeps the input high until you press the button. Check that the pin has one before you use INPUT_PULLUP in Arduino or Pin.PULL_UP in MicroPython.',
    });
  }
  if ((stopKinds.has('led') || stopKinds.has('rgb_led') || stopKinds.has('diode')) && phase !== 'ground') {
    tips.push({
      sev: 'check',
      text: 'Check the direction. On a new LED, the longer leg is usually + (anode). A flat edge on the rim marks - (cathode). Someone can cut the legs, so check the flat edge too. On a diode, the printed band marks the - (cathode) side. A bare LED needs a resistor in series.',
    });
  }
  if (stopRoles.includes('backlight')) {
    tips.push({
      sev: 'check',
      text: 'This wire powers a display backlight. A microcontroller pin can supply only a small current; the limit is in the board\'s datasheet. Check the backlight current on the display\'s official page. If it is more than the pin limit, use a transistor or MOSFET.',
    });
  }
  if (stopItems.some((it) => isInductivePart(it)) && phase === 'signals') {
    tips.push({
      sev: 'check',
      text: 'Do not drive motors, relays, or solenoids directly from a microcontroller pin. Use a driver module or transistor with a protection diode.',
    });
  }
  if (phase === 'rails') {
    tips.push({
      sev: 'info',
      text: 'Never let a power wire touch a GND pin or another voltage rail. For example, keep 5 V away from 3.3 V.',
    });
  }

  let index = 0;
  const wires = conductors(net).map((group) => group.map(() => stops[index++]));
  if (wires.length > 1) {
    tips.push({ sev: 'check', text: 'Use a separate wire for each group. Do not join the two pins of the same part with a wire.' });
  }
  return { phase, action, stops, wires, tips };
}

/**
 * Generate structured fallback ground (GND) wire objects ONLY when a project has no
 * saved kind='gnd' nets yet. Classifies parts strictly by part identity (never notes)
 * and marks every generated net with suggested: true.
 */
export function buildFallbackGroundNets(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  if (!items.length) return [];

  // The category is on the stored part or shopping item (src), not on the project item.
  const isBoard = (x) => (x.src?.category || x.category) === 'Microcontrollers';
  const boards = items.filter(x => x.role === 'mcu' || partKind(x) === 'mcu' || isBoard(x));
  const chargers = items.filter(x => isChargerItem(x) || partKind(x) === 'charger');
  const batteries = items.filter(x => partKind(x) === 'battery' || isLipoItem(x) || isCoinCellPart(x));
  // Item order cannot establish a common ground or match a cell to its charger.
  if (boards.length !== 1 || chargers.length > 1 || batteries.length > 1) return [];
  const [mcu] = boards;
  const [charger] = chargers;
  const lipo = batteries.find(isLipoItem);
  if (batteries.includes(mcu) || batteries.includes(charger)) return [];
  function uncertainPins(x) {
    const check = (x.src || x).source_check;
    return x.facts.unverified?.includes('pins') || check?.stale || check?.facts?.pins === 'not_found';
  }
  if (uncertainPins(mcu) || (charger && uncertainPins(charger)) || (lipo && uncertainPins(lipo))) return [];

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

  // Suggested ground wires use ONLY pin labels from each part's pin data. A part without that data
  // gets no suggestion (Pinbin does not guess pin names); the reminders ask for the data instead.
  const mcuGnd = groundPinLabel(mcu);
  if (charger && lipo) {
    const batNeg = pinLabelWithRole(lipo, 'battery_neg') || groundPinLabel(lipo);
    const chgBatNeg = pinLabelWithRole(charger, 'battery_neg');
    const chgLoadNeg = pinLabelWithRole(charger, 'load_neg');
    if (batNeg && chgBatNeg) {
      pushNet({
        name: `${lipo.displayName} negative to ${charger.displayName} ${chgBatNeg}`,
        conns: [
          [lipo.ref, batNeg],
          [charger.ref, chgBatNeg],
        ],
        isolated: true,
        autoAction: `Connect the battery negative lead to ${chgBatNeg} on ${charger.displayName} only. Keep the battery unplugged or switched OFF until Phase 6.`,
        autoNote: `Connect the battery negative ONLY to ${chgBatNeg}. Never join ${chgBatNeg} to ${chgLoadNeg || 'the output ground'} or to common GND: that bypasses the battery protection.`,
        autoWarn: true,
      });
    }
    if (mcu.ref !== charger.ref && chgLoadNeg && mcuGnd) {
      pushNet({
        name: `${charger.displayName} ${chgLoadNeg} to ${mcu.displayName} ${mcuGnd}`,
        conns: [
          [charger.ref, chgLoadNeg],
          [mcu.ref, mcuGnd],
        ],
        autoNote: `Connect the charger output ground (${chgLoadNeg}) to ${mcuGnd} on ${mcu.displayName}.`,
      });
    }
  } else if (lipo) {
    const batNeg = pinLabelWithRole(lipo, 'battery_neg') || groundPinLabel(lipo);
    const mcuBatNeg = pinLabelWithRole(mcu, 'battery_neg');
    if (batNeg && mcuBatNeg) {
      pushNet({
        name: `${lipo.displayName} negative to ${mcu.displayName} ${mcuBatNeg}`,
        conns: [
          [lipo.ref, batNeg],
          [mcu.ref, mcuBatNeg],
        ],
        autoNote: 'Connect the battery negative here. Keep the battery disconnected until Phase 6.',
      });
    }
  }

  for (const x of items) {
    if (x === mcu || x === charger || batteries.includes(x) || uncertainPins(x)) continue;
    const kind = partKind(x);
    // Unknown parts get no suggested wire: Pinbin does not guess. The reminders list them instead.
    if (!kind || !isElectricalPart(x)) continue;
    if (SERIES_KINDS.has(kind)) continue;
    const partGnd = groundPinLabel(x);
    if (!mcuGnd || !partGnd) continue;
    pushNet({
      name: `${x.displayName} ${partGnd}`,
      conns: [
        [mcu.ref, mcuGnd],
        [x.ref, partGnd],
      ],
      autoNote:
        kind === 'button'
          ? 'Connect the other button leg to GND, so a press pulls the signal pin LOW.'
          : 'Connect to the shared ground rail.',
    });
  }

  return out;
}

/**
 * Legacy helper returning simplified ground steps for Markdown/SVG exports.
 */
export function buildGroundSteps(proj, nets = buildFallbackGroundNets(proj)) {
  return nets.map((n) => {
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
  const tags = new Set((proj?.tags || []).map((t) => String(t).toLowerCase()));

  const hasCharger = items.some((x) => isChargerItem(x));
  const hasLipo = items.some((x) => isLipoItem(x));
  const hasCoin = items.some((x) => isCoinCellPart(x) || hasHazard(x, 'coin_charger'));
  const hasBreadboard = items.some((x) => partKind(x) === 'breadboard' || partKind(x) === 'wire');
  const hasWearable = [...tags].some((t) => WEARABLE_TAGS.has(t));
  const hasInductive = items.some((x) => isInductivePart(x));
  const unknownParts = items.filter((x) => unclassified(x).length);

  const out = [
    {
      sev: 'check',
      title: 'Check for short circuits before you turn on power',
      body: 'Inspect every wire and bare metal pin. If you have a multimeter, test continuity between 3.3 V / 5 V and GND—it must NOT beep continuously.',
    },
    {
      sev: 'check',
      title: 'Test one part at a time and watch for heat',
      body: 'If you are unsure, keep power off and ask for help. Unplug power at once if any chip, wire, or battery feels warm or smells hot.',
    },
  ];

  if (hasBreadboard) {
    out.push({
      sev: 'info',
      title: 'Breadboard layout check',
      body: 'Make sure that no module has two pins in the same 5-hole strip. Check if the power rails of your breadboard have a gap in the middle.',
    });
  }

  if (hasCharger || hasLipo) {
    out.push({
      sev: 'danger',
      title: 'Protect the soft battery pouch',
      body: 'Keep sharp header pins away from the battery pouch. Never bend, squeeze, or puncture a Li-Po battery, and cover exposed metal leads before you close a case.',
    });
  }

  if (hasLipo) {
    out.push({
      sev: 'danger',
      title: 'If a Li-Po battery swells, gets hot or smells, stop',
      body: 'Disconnect it at once if you can do this safely. Put it on a non-flammable surface (stone, metal, sand) away from things that burn, and let it cool. Do not use, charge or puncture a swollen battery. Take it to a battery recycling point. Never put it in household waste.',
    });
  }

  if (hasCoin) {
    out.push({
      sev: 'danger',
      title: 'Never charge a non-rechargeable coin cell',
      body: 'Some boards have a circuit that charges their backup coin cell. A non-rechargeable cell can leak or burst if a circuit charges it. Before you insert the cell, check your exact board for this circuit and disable it if it is there. Keep coin cells away from children: a swallowed cell can cause serious injury.',
    });
  }

  if (items.some((x) => hasHazard(x, 'mains'))) {
    out.push({
      sev: 'danger',
      title: 'Do not work on wall (mains) power',
      body: 'A part in this project connects to wall power. Wall power can kill. Do not open, wire or touch the mains side. Use only a closed, certified power adapter, and ask a qualified person for help.',
    });
  }

  if (items.some((x) => hasHazard(x, 'heat'))) {
    out.push({
      sev: 'check',
      title: 'A part can get hot',
      body: 'Do not touch it while power is on, or just after. Keep it away from wires, plastic and the battery. Unplug power if it smells or changes colour.',
    });
  }

  if (items.some((x) => hasHazard(x, 'high_current'))) {
    out.push({
      sev: 'check',
      title: 'A part uses high current',
      body: 'Thin jumper wires and breadboard strips can get hot at high current. Use wires that are thick enough, keep them short, and touch-check them for heat during the first test.',
    });
  }

  out.push({
    sev: 'info',
    title: 'Protect boards from static electricity',
    body: 'Before you touch a board, touch a large metal object (for example a radiator) to remove static charge. Hold boards by their edges. Do not work on a carpet.',
  });

  if (unknownParts.length) {
    out.push({
      sev: 'check',
      title: 'Pinbin does not know the type or hazards of some parts',
      body: `${unknownParts
        .map((x) => x.displayName || x.name || x.ref)
        .join(', ')}: Pinbin cannot choose safety warnings for these parts, and it does not guess from their names. Ask your assistant to add each part's type and hazards from its official page.`,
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
      body: 'Breadboard jumper wires come loose when you move. Use soldered connections, insulate every bare lead, and put the build in a protective case before you wear it. Take it off your wrist before you charge it.',
    });
  }

  return out;
}

// General soldering technique for pin headers (not facts about any product).
export const SOLDER_STEPS = [
  'Put the iron in its stand when you do not hold it. Wear eye protection, and work in a room with fresh air.',
  'Push the long ends of the header pins into a breadboard. Put the board on the short ends. The breadboard holds the pins straight.',
  'Touch the iron tip to the pin and the pad at the same time for 1 to 2 seconds. Then feed solder into the joint, not onto the tip.',
  'Remove the solder first, then the iron. Each joint takes about 3 seconds. Too much heat can melt the breadboard or lift the pad.',
  'Solder one pin at each end first. Check that the board is flat, then solder the other pins.',
  'A good joint is shiny and has the shape of a small cone. Make sure that no solder connects two pins.',
  'Let the joints cool. Then use the continuity mode of a multimeter on pins that are next to each other. They must not beep, unless the pinout shows the same pin twice, for example two GND pins.',
  'If your solder contains lead, wash your hands when you finish.',
];

// Soldering a wire to a small pad (for example BAT+ / BAT- under a board): general technique, not product facts.
export const PAD_STEPS = [
  'Disconnect the battery and unplug USB before you solder. Never solder a pad while a battery is connected.',
  'These pads are small. If this is your first soldering work, practise on a spare board first, or ask an experienced person for help.',
  'Strip about 2 mm of insulation from the wire. Put a little solder on the wire end and on the pad.',
  'Hold the wire on the pad. Touch both with the iron until the solder melts, then remove the iron. Keep the wire still for 3 seconds.',
  'Use a red wire for + and a black wire for -, so that you can see the polarity.',
  'Use the continuity mode of a multimeter on two pads that are next to each other. They must not beep. A beep means a short circuit: remove the extra solder.',
  'Cover the joints with insulating tape, for example Kapton tape, so that nothing can touch them.',
];

/** Wires that end on a solder pad (pin data says pad: true): the user must solder these wires. */
export function buildPadSection(proj) {
  const pads = [];
  for (const n of proj?.nets || []) {
    for (const [ref, pin] of n.conns || []) {
      const it = resolveProjectItem(proj, ref);
      const f = it?.facts || {};
      const want = String(pin || '').toUpperCase();
      const p = (Array.isArray(f.pins) ? f.pins : []).find((x) => x && x.pad === true && String(x.label).toUpperCase() === want);
      if (p && !pads.some((x) => x.ref === ref && x.pin === p.label)) pads.push({ ref, part: it.displayName || ref, pin: p.label });
    }
  }
  return { pads, steps: pads.length ? PAD_STEPS : [] };
}

/** Parts whose data says their pin headers are loose (the user must solder them before wiring). */
export function buildSolderSection(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  const parts = items.filter((x) => headersOf(x) === 'loose').map((x) => x.displayName || x.ref);
  return { parts, steps: parts.length ? SOLDER_STEPS : [] };
}

// Files that come with every Arduino board package (they need no install).
const ARDUINO_CORE_HEADERS = new Set(['Arduino.h', 'Wire.h', 'SPI.h']);
// Standard MicroPython modules that are part of the firmware (they need no file on the board).
const MPY_BUILTINS = new Set([
  'machine', 'time', 'utime', 'os', 'sys', 'math', 'gc', 'micropython', 'network', 'socket', 'struct', 'json', 're',
  'random', 'array', 'collections', 'asyncio', 'uasyncio', 'framebuf', 'binascii',
]);

/** Files that a program includes (Arduino) or modules it imports (MicroPython), in code order. */
export function codeDependencies(code, language) {
  const src = String(code || '');
  const out = [];
  const re =
    language === 'micropython'
      ? /^[ \t]*(?:import[ \t]+([\w.]+)|from[ \t]+([\w.]+)[ \t]+import)/gm
      : /^[ \t]*#[ \t]*include[ \t]*[<"]([^>"]+)[>"]/gm;
  for (const m of src.matchAll(re)) {
    const name = language === 'micropython' ? (m[1] || m[2]).split('.')[0] : m[1];
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/** Library steps from the part data and the program's own include / import lines. */
function libraryStepsFor(items, mcuRef, code, language) {
  const steps = [];
  const parts = items.filter((x) => x.ref !== mcuRef);
  const deps = codeDependencies(code, language);
  if (language === 'micropython') {
    const drivers = [];
    for (const x of parts) {
      const f = x.facts || {};
      if (f.micropython_driver && !drivers.some((d) => d.file === f.micropython_driver)) drivers.push({ file: f.micropython_driver, url: f.micropython_driver_url || '', part: x.displayName || x.ref });
    }
    for (const d of drivers) {
      steps.push(
        d.url
          ? `${d.part} needs the driver file ${d.file}. Download it from ${d.url}. In Thonny, open it and save it on the board with the same name (File > Save as > MicroPython device).`
          : `${d.part} needs the driver file ${d.file}. Pinbin does not know where to download it: ask your assistant to add the download page.`
      );
    }
    const known = new Set(drivers.map((d) => d.file.replace(/\.py$/, '')));
    const unknown = deps.filter((m) => !MPY_BUILTINS.has(m) && !known.has(m));
    if (unknown.length) steps.push(`Your program imports ${unknown.join(', ')}. Pinbin does not know which file gives this module. Ask your assistant to add it to the part data.`);
    return steps;
  }
  const libs = [];
  for (const x of parts) {
    const f = x.facts || {};
    if (f.arduino_library && !libs.some((l) => l.name === f.arduino_library)) libs.push({ name: f.arduino_library, header: f.arduino_header || '' });
  }
  if (libs.length) steps.push(`Open Tools > Manage Libraries, and install ${libs.map((l) => `"${l.name}"`).join(', ')}.`);
  const fromParts = new Set(libs.map((l) => l.header).filter(Boolean));
  const unknown = deps.filter((h) => !ARDUINO_CORE_HEADERS.has(h) && !fromParts.has(h));
  if (unknown.length) steps.push(`Your program includes ${unknown.join(', ')}. Pinbin does not know which library gives this file. Ask your assistant to add it to the part data.`);
  if (deps.some((h) => h === 'Wire.h' || h === 'SPI.h')) steps.push('Wire and SPI come with the board package: you do not need to install them.');
  return steps;
}

/**
 * Steps to upload the project's program, built from the board's data (names, links and upload mode).
 * Missing facts are listed in `missing`, and a step tells the user to ask the assistant: Pinbin never guesses them.
 */
export function buildUploadSteps(proj) {
  const items = (proj?.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  const isBoard = (x) => (x.src?.category || x.category) === 'Microcontrollers';
  const mcu = items.find((x) => x.role === 'mcu') || items.find(isBoard);
  if (!mcu) return { language: '', steps: [], missing: [] };
  const spec = boardSpec(mcu.src || mcu);
  const up = spec?.upload || {};
  const langs = spec?.languages || [];
  const language = proj?.code_language || langs[0] || 'arduino';
  const btn = up.bootButton || 'the boot button';
  const ask = (what) => `Pinbin does not know ${what} for ${mcu.displayName}. Ask your assistant to add it from the maker's page.`;
  const steps = [];
  const missing = [];
  if (language === 'micropython') {
    steps.push('Install Thonny from its official website (thonny.org).');
    if (up.mpyInstall === 'uf2') {
      if (up.mpyUrl) steps.push(`Download the MicroPython UF2 file (the firmware file) for your board from ${up.mpyUrl}.`);
      else {
        missing.push('micropython_url');
        steps.push(ask('the MicroPython download page'));
      }
      steps.push(`Unplug USB. Hold ${btn}, plug in USB, then release ${btn}. A new drive appears on your computer.`);
      steps.push('Copy the UF2 file to that drive. The board restarts with MicroPython.');
    } else if (up.mpyInstall === 'thonny') {
      steps.push('Plug in the USB cable. In Thonny, open Tools > Options > Interpreter, and select MicroPython for your board.');
      steps.push('Click "Install or update MicroPython", and follow the steps there.');
    } else {
      missing.push('micropython_install');
      steps.push(ask('how to install MicroPython'));
    }
    steps.push('In Thonny, select your board and its port at the bottom right of the window.');
    steps.push(...libraryStepsFor(items, mcu.ref, proj?.code_source, language));
    steps.push('Copy the program from the Code tab into Thonny. Save it on the board as main.py, so that it runs each time the board starts. Then click Run.');
  } else {
    steps.push('Install the Arduino IDE (the program that writes and uploads code) from the official Arduino website (arduino.cc).');
    if (up.arduinoCore) {
      if (up.arduinoCoreUrl) steps.push(`In File > Preferences, add this link (URL) to "Additional boards manager URLs": ${up.arduinoCoreUrl}`);
      steps.push(`Open Tools > Board > Boards Manager, and install the package "${up.arduinoCore}".`);
    } else {
      missing.push('arduino_core');
      steps.push(ask('the Arduino board package'));
    }
    if (up.arduinoBoard) steps.push(`Select "${up.arduinoBoard}" in Tools > Board.`);
    else {
      missing.push('arduino_board');
      steps.push(ask('the board name in the Arduino program'));
    }
    steps.push('Plug in the USB cable. Select the port of your board in Tools > Port.');
    steps.push(...libraryStepsFor(items, mcu.ref, proj?.code_source, language));
    steps.push('Copy the program from the Code tab into a new sketch, and click Upload.');
    if (up.mode === 'hold_boot_plug') steps.push(`If the upload does not start, unplug USB. Hold ${btn}, plug in USB, then release ${btn}. Click Upload again.`);
    else if (up.mode === 'double_reset') steps.push('If the upload does not start, press the reset button two times quickly. Then click Upload again.');
    else if (up.mode === 'hold_boot_reset') steps.push(`If the upload does not start, hold ${btn}. Press and release the reset button, then release ${btn}. Click Upload again.`);
    else if (up.mode !== 'auto') {
      missing.push('upload_mode');
      steps.push("If the upload does not start, find the boot or reset steps on the maker's page.");
    }
    steps.push('Open Tools > Serial Monitor. Set the same baud rate as Serial.begin() in your program (the starter program uses 115200).');
  }
  return { language, steps, missing };
}

/**
 * Build the complete 6-phase safe beginner build guide structure for a project.
 */
export function buildSafeGuide(proj) {
  const orderedNets = orderedBuildNets(proj);
  const explicitGroundNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'ground');
  const suggested = orderedNets.some(isGndNet) ? [] : buildFallbackGroundNets(proj);
  const fallbackGroundNets = suggested.filter((n) => netBuildPhase(n, proj) === 'ground');
  const groundNets = explicitGroundNets.length ? explicitGroundNets : fallbackGroundNets;
  const signalNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'signals');
  const railNets = orderedNets.filter((n) => netBuildPhase(n, proj) === 'rails');
  const powerNets = [...suggested, ...orderedNets].filter((n) => netBuildPhase(n, proj) === 'power');
  powerNets.sort((a, b) => Number(isGndNet(b)) - Number(isGndNet(a)));

  const prepSteps = [
    'Unplug the USB cable. Disconnect the battery. Set the switch to OFF. Never move wires with power on.',
    'Work on a dry, non-metal desk so bare pins underneath boards cannot short together.',
    'Read the printed pin labels on each board (for example, GPIO4 vs D4 are often different pins). Never count holes to find a pin.',
  ];

  const autoGroundSteps = buildGroundSteps(proj, fallbackGroundNets);
  const projectChecks = warningsOfProject(proj)
    .filter((w) => w.sev !== 'ok')
    .map((w) => ({
      id: w.id,
      src: w.src,
      sev: w.sev,
      done: w.src === 'assistant' && Boolean(w.is_done),
      text: plainWarningText(w.t),
      detail: plainWarningText(w.b),
    }));
  // Unresolved dangers cannot be acknowledged by ticking the whole phase.
  const blocked = projectChecks.some(c => !c.done && (c.sev === 'danger' || c.src === 'assistant' ||
    c.id.startsWith('r-circuit-') || c.id.startsWith('r-unverified-') || c.id.startsWith('r-lipo-') ||
    c.id.startsWith('r-board-pins-') || c.id === 'r-parts-unclassified'));
  const items = (proj.items || []).map(it => resolveProjectItem(proj, it.ref));
  if (items.some(it => partKind(it) === 'button')) {
    prepSteps.push(
      'Keep USB and the battery disconnected. Test the loose button before you fit it. Set your meter to continuity mode. Touch the two probe tips together. If the meter does not beep, stop and check its manual. Touch one probe to each of two legs. Use a pair that beeps only when you press the button. If you cannot find a pair, stop. Check the button diagram.'
    );
  }
  const boards = items.filter(it => it.role === 'mcu');
  const hasUsb = boards.length === 1 && boards[0].facts.usb && !boards[0].facts.unverified?.includes('usb');
  const usbOnly = hasUsb && !powerNets.length &&
    !items.some(it => partKind(it) === 'battery' || isLipoItem(it) || isCoinCellPart(it));
  const powerStop = !orderedNets.length ? 'Keep power off. Add and check the wires first.' :
    proj.readiness?.shortages?.length || proj.readiness?.to_buy_count ? 'Keep power off. Check the missing parts first.' :
    blocked ? 'Keep power off. Resolve the open safety checks in Phase 5 first.' :
    !powerNets.some(n => !isGndNet(n)) && !usbOnly ? 'Keep power off. Pinbin cannot identify the power connection. Check the power source and the board data.' : '';
  const reminders = buildOutOfScopeReminders(proj);
  const solder = buildSolderSection(proj);
  const pads = buildPadSection(proj);
  const upload = powerStop || !hasUsb ? { language: '', steps: [], missing: [] } : buildUploadSteps(proj);
  if (powerNets.length && upload.steps.length) {
    upload.steps.unshift('Switch off and disconnect the battery and all other power sources. Check the board data sheet before you connect USB. If you cannot disconnect the battery, stop and ask for help.');
  }

  return {
    solder,
    pads,
    upload,
    orderedNets,
    prepSteps,
    explicitGroundNets,
    fallbackGroundNets,
    groundNets,
    autoGroundSteps,
    signalNets,
    railNets,
    projectChecks,
    powerStop,
    usbStep: 'Check the board data sheet. Connect USB only if the board accepts USB power and all other power sources are disconnected.',
    reminders,
    powerNets,
  };
}
