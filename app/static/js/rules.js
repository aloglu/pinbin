// Built-in electrical compatibility rules and project readiness helpers.
import { state, partById, shoppingById, esc, termButton, sevGlyph, parsePriceNumber, priceCurrency, addMoney, moneySet, appHref } from './state.js';
import { builtinBoardRegMa, resolveBoardPinAliases } from './views/bench.js';
import { boardSpec } from './board-spec.js';
import { isLipoPart, isChargerPart, unclassified, partKind, conceptsOfItem, hasPin, pinLabels } from './part-facts.js';

export const reviewNames = {
  protected: 'battery protection', power_path: 'automatic power switching',
  reg_ma: 'regulator current limit', charge_ma: 'charge current', max_charge_ma: 'maximum charge current',
};

const boards = () => state.parts.filter((p) => p.category === 'Microcontrollers');

/**
 * Compute owned vs. reserved stock for a part across active (non-archived) projects.
 */
export function reservedStockOfPart(partId) {
  const p = partById(partId);
  const owned = p ? Math.max(0, Number(p.quantity) || 0) : 0;
  let reserved = 0;
  let projectCount = 0;
  for (const pr of state.projects || []) {
    if (pr.archived) continue;
    let inProj = 0;
    for (const q of pr.items || []) {
      if (q.part_id === partId) {
        inProj += Math.max(1, Number(q.quantity_needed) || 1);
      }
    }
    if (inProj > 0) {
      reserved += inProj;
      projectCount += 1;
    }
  }
  const free = Math.max(0, owned - reserved);
  const short = Math.max(0, reserved - owned);
  return { owned, reserved, free, short, projectCount };
}

/**
 * Estimate total current draw (mA) and optional battery runtime for a project.
 */
export function computePowerBudget(proj) {
  if (!proj) return { totalMa: 0, batteryMah: 0, estHours: null };
  let totalMa = 0;
  let batteryMah = 0;
  for (const it of proj.items || []) {
    const rec = resolveProjectItem(proj, it.ref);
    const f = (rec && rec.facts) || {};
    const qty = Math.max(1, Number(it.quantity_needed) || 1);
    const ma = Number(f.ma);
    if (Number.isFinite(ma) && ma > 0) totalMa += ma * qty;
    const mah = Number(f.mah);
    if (Number.isFinite(mah) && mah > batteryMah) batteryMah = mah;
  }
  const estHours =
    batteryMah > 0 && totalMa > 0 ? Math.max(0.1, Math.round(((batteryMah * 0.85) / totalMa) * 10) / 10) : null;
  return { totalMa: Math.round(totalMa * 10) / 10, batteryMah, estHours };
}

/**
 * Compute compatibility relationships between a part/shopping item and owned inventory.
 * Mirrors the prototype's "With your other parts" inspector section.
 */
export function computeRelations(obj, selfId) {
  const f = (obj && obj.electrical_facts) || {};
  const out = [];
  if (f.logic === 'none') return out;

  // A supply range says nothing about a signal pin. Compare outputs only
  // with a declared input limit, and name the actual pin that exceeds it.
  function compareSignals(other, sensor, limit) {
    for (const [pin, volts] of Object.entries(sensor.out || {})) {
      if (limit && volts > limit) {
        out.push(['danger', other,
          `Do not connect pin ${esc(pin)} directly. It can send ${volts} V. The board input allows at most ${limit} V.`]);
      }
    }
  }
  if (obj.category === 'Microcontrollers') {
    for (const x of state.parts) {
      if (x.id !== selfId) compareSignals(x, x.electrical_facts || {}, f.io);
    }
    out.push(['info', null, 'Check the supply and signal voltages separately. Check each pin in the board data sheet before you wire it.']);
  } else if (f.vin || f.out) {
    for (const b of boards()) {
      compareSignals(b, f, b.electrical_facts?.io);
    }
    if (f.vin) out.push(['info', null,
      `This part needs ${f.vin[0]} to ${f.vin[1]} V for power. Check the signal pins separately before you connect them.`]);
  }

  if (f.i2c) {
    const others = state.parts.filter((x) => x.id !== selfId && x.electrical_facts && x.electrical_facts.i2c);
    const clash = others.filter((x) => x.electrical_facts.i2c.toLowerCase() === f.i2c.toLowerCase());
    clash.forEach((x) =>
      out.push([
        'danger',
        x,
        `Same ${termButton('i2c', 'I2C')} address (${esc(f.i2c)}). They cannot share the same two wires.`,
      ])
    );
    if (!clash.length && others.length) {
      const list = others.map((x) => `${esc(x.name.split(' (')[0])} ${esc(x.electrical_facts.i2c)}`).join(', ');
      out.push(['info', null, `I2C ${esc(f.i2c)} differs from the other addresses (${list}). Check the signal voltages before you join the wires.`]);
    }
  }

  (f.pairs || []).forEach((pid) => {
    const x = partById(pid);
    if (x) out.push(['pair', x, 'Goes with this part. You own one.']);
  });

  return out;
}

export function relHtml(rels) {
  return rels
    .map(
      ([s, x, t]) =>
        `<div class="rel"><span class="sev ${s === 'pair' ? 'ok' : s}" style="${
          s === 'info' ? 'background:var(--ink-3)' : s === 'pair' ? 'background:var(--spi)' : ''
        }">${s === 'pair' ? '↔' : s === 'info' ? 'i' : sevGlyph(s)}</span><div>${
          x ? `<button class="lk" type="button" data-sel="part:${esc(x.id)}"><b>${esc(x.name)}</b></button>` : ''
        }<p>${t}</p></div></div>`
    )
    .join('');
}

export function careHtml(care) {
  return (care || [])
    .map((c) => {
      const s = c.severity || 'info';
      const txt = c.text || '';
      return `<div class="care ${esc(s)}"><span class="sev ${esc(s)}">${s === 'info' ? 'i' : sevGlyph(s)}</span><span>${esc(txt)}</span></div>`;
    })
    .join('');
}

/**
 * Glossary terms that explain a part, from each term's stored `concepts` (data, not code),
 * and the concepts of the part that no term explains yet (glossary gaps).
 */
export function glossaryForPart(obj) {
  const labels = state.config.glossary_concepts || {};
  const concepts = conceptsOfItem(obj, new Set(Object.keys(labels)));
  const have = new Set();
  for (const g of state.glossary) for (const c of g.concepts || []) have.add(c);
  const want = new Set(concepts);
  const terms = state.glossary.filter((g) => (g.concepts || []).some((c) => want.has(c)));
  const gaps = concepts
    .filter((c) => !have.has(c))
    .map((c) => ({ concept: c, label: labels[c] || `Interface: ${c.split(':')[1].toUpperCase()}` }));
  return { terms, gaps };
}

/**
 * Resolve a project item record with its live owned part or shopping item.
 */
export function resolveProjectItem(proj, ref) {
  const q = (proj.items || []).find((it) => it.ref === ref);
  if (!q) return null;
  if (q.part_id) {
    const pt = partById(q.part_id);
    return {
      ...q,
      owned: true,
      displayName: q.label || (pt ? pt.name : q.name),
      fullName: pt ? pt.name : q.name,
      facts: (pt && pt.electrical_facts) || q.electrical_facts || {},
      src: pt,
    };
  }
  const it = shoppingById(q.shopping_item_id);
  return {
    ...q,
    owned: false,
    displayName: q.label || (it ? it.name : q.name),
    fullName: it ? it.name : q.name,
    facts: (it && it.electrical_facts) || q.electrical_facts || {},
    src: it,
  };
}

/**
 * Run built-in electrical safety rules on a project's wiring nets.
 */
export function runProjectRules(proj) {
  const out = (proj?.circuit_findings || []).map((f, index) => ({
    src: 'rule', id: `r-circuit-${f.code}-${index}`, sev: f.severity,
    on: { nodes: f.node_refs, nets: f.net_ids }, t: esc(f.title), b: esc(f.body),
  }));
  if (!proj || !proj.nets || !proj.nets.length) return out;
  const add = (o) => out.push({ src: 'rule', ...o });
  const items = (proj.items || []).map(it => resolveProjectItem(proj, it.ref)).filter(Boolean);
  const uncertain = new Set();
  const uncertainParts = new Set();
  for (const item of items) {
    const wires = proj.nets.filter(n => n.conns?.some(([r]) => r === item.ref));

    const keys = new Set(item.facts.unverified || []);
    const source = item.src || item;
    const check = source.source_check;
    if ('source_check' in source && (!check?.read || check.stale)) keys.add('source');
    for (const [key, result] of Object.entries(check?.facts || {})) {
      if (result === 'not_found') keys.add(key);
    }
    if (check?.read && !check.stale) {
      // A number can belong to a different limit or to a different model on the same page.
      const ratings = { vin: 'supply range', vout: 'output voltage', io: 'pin limit', ma: 'current draw', mah: 'capacity' };
      const values = [];
      for (const [key, name] of Object.entries(ratings)) {
        const value = item.facts[key];
        if (value == null || keys.has(key) || check.facts?.[key] !== 'found') continue;
        const unit = key === 'ma' ? 'mA' : key === 'mah' ? 'mAh' : 'V';
        values.push(name + ' ' + (Array.isArray(value) ? value.join('–') : value) + ' ' + unit);
      }
      if (wires.length && values.length) {
        const nets = wires.map(n => n.id);
        uncertainParts.add(item.ref);
        for (const id of nets) uncertain.add(id);
        add({
          id: `r-review-values-${item.ref}`, sev: 'check', on: { nodes: [item.ref], nets },
          t: `Check the values for ${esc(item.displayName)} against the maker’s data sheet.`,
          b: `Part data: ${esc(values.join(', '))}. Pinbin found the numbers only. Check what each number means for this model. If you are unsure, keep power off.`,
        });
      }
      for (const [key, status] of Object.entries(check.review || {})) {
        const name = reviewNames[key];
        const entry = item.facts.evidence?.[key];
        if (status !== 'quoted' || !entry || keys.has(key) || entry.value !== item.facts[key]) {
          keys.add(name);
          continue;
        }
        if (!wires.length) continue;
        const nets = wires.map(n => n.id);
        uncertainParts.add(item.ref);
        for (const id of nets) uncertain.add(id);
        const value = typeof entry.value === 'boolean' ? (entry.value ? 'yes' : 'no') : entry.value + ' mA';
        add({
          id: `r-review-${item.ref}-${key}`, sev: 'check', on: { nodes: [item.ref], nets },
          t: `Check ${name} for ${esc(item.displayName)}. The part data says ${esc(value)}.`,
          b: `The source says “${esc(entry.quote)}” Compare these words with the exact model and its data sheet. If you are unsure, keep power off and ask for help.`,
        });
      }
    }
    if (!keys.size) continue;
    uncertainParts.add(item.ref);
    if (!wires.length) continue;
    const nets = wires.map(n => n.id);
    for (const id of nets) uncertain.add(id);
    add({
      id: `r-unverified-data-${item.ref}`, sev: 'check', on: { nodes: [item.ref], nets },
      t: `Check the part data for ${esc(item.displayName)}.`,
      b: `Pinbin cannot confirm these facts: ${esc([...keys].join(', '))}. Compare the exact part with its data sheet before you connect power.`,
    });
  }
  const mcu = items.find(it => it.role === 'mcu');
  if (mcu) boardRules(proj, mcu, add);
  batteryRules(proj, items, add);
  for (const warning of out) {
    if (warning.sev === 'danger' || (warning.sev === 'check' && warning.id.startsWith('r-circuit-'))) {
      for (const id of warning.on.nets || []) uncertain.add(id);
    }
  }
  return out.filter(w => w.sev !== 'ok' || (
    !w.on.nets?.some(id => uncertain.has(id)) && !w.on.nodes?.some(ref => uncertainParts.has(ref))
  ));
}

function boardRules(proj, mcu, add) {
  const mf = mcu.facts;
  const i2cGroupsSeen = new Set();
  // Board pin facts come only from the board's own data (see board-spec.js).
  const mSpec = boardSpec(mcu.src || mcu);
  const strapNames = [...new Set([...(mf.strap || []).map((x) => String(x).toUpperCase()), ...(mSpec ? mSpec.strap : [])])];
  const wakeNames = [...new Set([...(mf.wake || []).map((x) => String(x).toUpperCase()), ...(mSpec ? mSpec.wake : [])])];
  if (!mSpec) {
    add({
      id: 'r-board-pins-missing',
      sev: 'check',
      on: { nodes: [mcu.ref] },
      t: `Pinbin cannot check the pins of ${esc(mcu.displayName)}.`,
      b: 'This board has no pin list in its data, and Pinbin does not guess pin facts. Ask your assistant to add the pin list from the maker\'s official pinout page. Until then, use the labels printed on the board.',
    });
  } else if (!mSpec.verified) {
    add({
      id: 'r-board-pins-unverified',
      sev: 'check',
      on: { nodes: [mcu.ref] },
      t: `The pin list of ${esc(mcu.displayName)} is not verified.`,
      b: 'Pinbin needs a current source check for this pin list. Compare each pin with the labels printed on your real board before you connect a wire.',
    });
  }
  const unknown = (proj.items || [])
    .map((it) => resolveProjectItem(proj, it.ref))
    .filter((x) => x && unclassified(x).length);
  if (unknown.length) {
    add({
      id: 'r-parts-unclassified',
      sev: 'check',
      on: { nodes: unknown.map((x) => x.ref) },
      t: `Pinbin does not know the type or hazards of ${unknown.length} part${unknown.length === 1 ? '' : 's'}.`,
      b: `${unknown
        .map((x) => esc(x.displayName))
        .join(', ')}. Pinbin cannot choose safety warnings for these parts, and it does not guess from their names. Ask your assistant to add each part's type and hazards from its official page.`,
    });
  }

  // A wire to a pin that is not in a part's pin list: the wiring or the pin list is wrong. (Board pins are
  // checked with the board's own pin data in the code checker and the wiring audit.)
  for (const n of proj.nets) {
    for (const [r, pin] of n.conns || []) {
      if (r === mcu.ref || !String(pin || '').trim()) continue;
      const x = resolveProjectItem(proj, r);
      const labels = x ? pinLabels(x) : [];
      if (!labels.length || hasPin(x, pin)) continue;
      add({
        id: `r-pin-missing-${n.id}-${r}-${pin}`,
        sev: 'danger',
        on: { nets: [n.id], nodes: [r] },
        t: `${esc(x.displayName)} has no pin ${esc(pin)}.`,
        b: `The wire "${esc(n.name || n.id)}" goes to pin ${esc(pin)}, but the pin list of this part has only ${esc(labels.join(', '))}. Do not connect this wire. Ask your assistant to correct the wiring or the pin list.`,
      });
    }
  }

  for (const wire of proj.nets) {
    const n = { ...wire, rail: wire.rail ?? ({ v33: 3.3, v5: 5 })[wire.kind] };
    const conns = n.conns || [];
    const mEntry = conns.find(([r]) => r === mcu.ref);
    const mpin = mEntry ? mEntry[1] : '';

    if (n.kind === 'bat' && mpin) {
      const v = Math.max(0, ...conns.map(([r]) => {
        const rec = resolveProjectItem(proj, r);
        return (rec && rec.facts && rec.facts.vout) || 0;
      }));
      const rng = (mf.power || {})[mpin];
      if (rng && v > 0 && v < rng[0]) {
        add({
          id: `r-bat-${n.id}`, sev: 'danger', on: { nets: [n.id] },
          t: `The battery supplies ${v} V. Pin ${esc(mpin)} needs at least ${rng[0]} V.`,
          b: 'Keep power off. Check the full battery voltage range against the board data sheet.',
        });
      } else if (rng && v > rng[1]) {
        add({
          id: `r-bat-${n.id}`,
          sev: 'danger',
          on: { nets: [n.id] },
          t: `Battery (${v} V) goes into ${esc(mpin)}, which takes ${rng[1]} V at most.`,
          b: 'Move it to a power-input pin that allows this voltage. The board pinout gives each pin\'s range.',
        });
      } else if (!rng || !v) {
        add({
          id: `r-unverified-battery-${n.id}`, sev: 'check', on: { nets: [n.id] },
          t: 'Check the battery voltage and the board input limits.',
          b: 'Find the battery voltage when full and the allowed input range for this pin. Add both to the part data.',
        });
      } else {
        add({
          id: `r-bat-${n.id}`,
          sev: 'ok',
          on: { nets: [n.id] },
          t: `Battery enters the ${esc(mpin)} pin, inside its range.`,
          b: `Up to ${v} V in; ${esc(mpin)} takes ${rng[0]}–${rng[1]} V.`,
        });
      }
    }

    if (n.rail && n.kind !== 'bat') {
      const bad = [];
      const good = [];
      const missing = [];
      conns
        .filter(([r]) => r !== mcu.ref)
        .forEach(([r]) => {
          const x = resolveProjectItem(proj, r);
          const vin = x && x.facts && x.facts.vin;
          if (!vin) { missing.push(r); return; }
          (n.rail < vin[0] || n.rail > vin[1] ? bad : good).push([x, vin]);
        });
      bad.forEach(([x, vin]) =>
        add({
          id: `r-rail-${n.id}-${x.ref}`,
          sev: 'danger',
          on: { nets: [n.id], nodes: [x.ref] },
          t: `${esc(x.displayName)} needs ${vin[0]}–${vin[1]} V. This rail gives ${n.rail} V.`,
          b: 'Keep power off. Select a supply within the voltage range in the part data sheet.',
        })
      );
      if (missing.length) {
        add({ id: `r-unverified-voltage-${n.id}`, sev: 'check', on: { nets: [n.id], nodes: missing },
          t: `Check the supply voltage for ${esc(missing.join(', '))}.`,
          b: 'The allowed voltage range is missing. Check the part data sheet before you connect power.' });
      } else if (good.length && !bad.length) {
        add({
          id: `r-rail-${n.id}`,
          sev: 'ok',
          on: { nets: [n.id] },
          t: `Everything on the ${n.rail} V rail accepts ${n.rail} V.`,
          b: good.map(([x, vin]) => `${esc(x.displayName)}: ${vin[0]}–${vin[1]} V`).join(' · '),
        });
      }

      // Rail-load current budget check (when parts declare electrical_facts.ma)
      const seenRefs = new Set();
      const loadParts = [];
      let railMa = 0;
      for (const [r] of conns) {
        if (r === mcu.ref || seenRefs.has(r)) continue;
        seenRefs.add(r);
        const x = resolveProjectItem(proj, r);
        const ma = Number(x && x.facts && x.facts.ma);
        if (Number.isFinite(ma) && ma > 0) {
          const qty = Math.max(1, Number(x.quantity_needed) || 1);
          const draw = Math.round(ma * qty * 10) / 10;
          loadParts.push([x, draw]);
          railMa += draw;
        }
      }
      if (loadParts.length < seenRefs.size || (n.rail <= 3.6 && !mf.reg_ma)) {
        add({ id: `r-unverified-current-${n.id}`, sev: 'check', on: { nets: [n.id] },
          t: 'Check how much current the parts need.',
          b: 'Pinbin needs the current for each part and the supply limit. Check both in the data sheets.' });
      }
      if (railMa > 0) {
        const roundedMa = Math.round(railMa);
        const breakdown = loadParts.map(([x, ma]) => `${esc(x.displayName)} ~${ma} mA`).join(' · ');
        const nodesOnRail = loadParts.map(([x]) => x.ref);
        if (n.rail <= 3.6) {
          const regMax = Number(mf.reg_ma) || builtinBoardRegMa(mcu.src || mcu);
          if (regMax) {
            const pct = Math.round((railMa / regMax) * 100);
            if (railMa > regMax) {
              add({
                id: `r-pwr-${n.id}`,
                sev: 'danger',
                on: { nets: [n.id], nodes: nodesOnRail },
                t: `The ${n.rail} V rail draws ~${roundedMa} mA, above ${esc(mcu.displayName)}’s ${regMax} mA regulator limit.`,
                b: `${breakdown}. Keep power off. Check the voltage and current limits before you choose a supply.`,
              });
            } else if (railMa >= regMax * 0.8) {
              add({
                id: `r-pwr-${n.id}`,
                sev: 'check',
                on: { nets: [n.id], nodes: nodesOnRail },
                t: `The ${n.rail} V rail draws ~${roundedMa} mA (${pct}% of ${regMax} mA limit).`,
                b: `${breakdown}. Check the highest current each part can draw at the same time.`,
              });
            } else if (loadParts.length === seenRefs.size) {
              add({
                id: `r-pwr-${n.id}`,
                sev: 'ok',
                on: { nets: [n.id] },
                t: `The ${n.rail} V rail draws ~${roundedMa} mA (under ${regMax} mA limit).`,
                b: `${breakdown}.`,
              });
            }
          }
        } else if (n.rail >= 4.5 && n.rail <= 5.5 && railMa > 500) {
          add({
            id: `r-pwr-${n.id}`,
            sev: 'check',
            on: { nets: [n.id], nodes: nodesOnRail },
            t: `The ${n.rail} V rail draws ~${roundedMa} mA (over a 500 mA USB port).`,
            b: `${breakdown}. Check the current limit of the USB port before you connect it.`,
          });
        }
      }
    }

    if (mpin && !n.rail && n.kind !== 'bat') {
      conns
        .filter(([r]) => r !== mcu.ref)
        .forEach(([r, pin]) => {
          const x = resolveProjectItem(proj, r);
          const o = x && x.facts && x.facts.out && x.facts.out[pin];
          if (o && mf.io && o > mf.io) {
            add({
              id: `r-lvl-${n.id}-${r}`,
              sev: 'danger',
              on: { nets: [n.id], nodes: [r] },
              t: `${esc(x.displayName)} ${esc(pin)} sends ${o} V into ${esc(mpin)}. ${esc(mcu.displayName)} pins take ${mf.io} V at most.`,
              b: `This can damage the pin over time. Put a ${termButton('voltage-divider', 'voltage divider')} between them.`,
            });
          } else if (o && mf.io) {
            add({
              id: `r-lvl-${n.id}-${r}`,
              sev: 'ok',
              on: { nets: [n.id] },
              t: `${esc(pin)} reaches ${esc(mpin)} at ${o} V, within the limit in the part data.`,
              b: `${esc(mcu.displayName)} pins take up to ${mf.io} V.`,
            });
          }
        });

      const mpinTokens = resolveBoardPinAliases(mcu.src || mcu, mpin);
      const straps = strapNames.filter((s) => mpinTokens.includes(String(s).toUpperCase()));
      if (straps.length) {
        add({
          id: `r-strap-${n.id}`,
          sev: 'check',
          on: { nets: [n.id] },
          t: `${esc(straps.join(' and '))} ${straps.length > 1 ? 'are strapping pins' : 'is a strapping pin'}.`,
          b: 'At power-on, the board reads this pin to choose how to start. If the connected part holds the pin HIGH or LOW then, the board may not start or accept new code. If that happens, disconnect this wire, power the board again, and check the required level in the board pinout.',
        });
      }

      if (n.wake && wakeNames.length) {
        const wakeSet = new Set(wakeNames);
        const ok = mpinTokens.some((t) => wakeSet.has(t));
        if (ok) {
          add({
            id: `r-wake-${n.id}`,
            sev: 'ok',
            on: { nets: [n.id] },
            t: `${esc(mpin)} can wake the chip from deep sleep.`,
            b: `Only some pins can; ${esc(mpin)} is one of them.`,
          });
        } else if (!mSpec) {
          add({
            id: `r-wake-${n.id}`,
            sev: 'check',
            on: { nets: [n.id] },
            t: `Pinbin cannot confirm that ${esc(mpin)} can wake the chip from deep sleep.`,
            b: 'The board has no pin list in its data, so Pinbin cannot match this printed label with the wake pins. Check the maker\'s pinout page.',
          });
        } else {
          add({
            id: `r-wake-${n.id}`,
            sev: 'check',
            on: { nets: [n.id] },
            t: `${esc(mpin)} cannot wake the chip from deep sleep.`,
            b: 'The board data does not list this pin as a wake pin. Use a wake pin from the board pinout.',
          });
        }
      }
    }

    if (n.kind === 'i2c') {
      const adds = conns
        .filter(([r]) => r !== mcu.ref)
        .map(([r]) => {
          const x = resolveProjectItem(proj, r);
          return x && x.facts && x.facts.i2c ? [x.displayName, x.facts.i2c] : null;
        })
        .filter(Boolean);
      // SDA and SCL are separate nets with the same devices: report each device group once.
      const groupKey = adds.map(([nm, a]) => `${nm}|${a}`.toLowerCase()).sort().join(',');
      if (i2cGroupsSeen.has(groupKey)) continue;
      i2cGroupsSeen.add(groupKey);
      const seen = {};
      let clash = null;
      adds.forEach(([nm, a]) => {
        const k = a.toLowerCase();
        if (seen[k]) clash = [seen[k], nm, a];
        seen[k] = nm;
      });
      if (clash) {
        add({
          id: `r-i2c-${n.id}`,
          sev: 'danger',
          on: { nets: [n.id] },
          t: `${esc(clash[0])} and ${esc(clash[1])} both use I2C address ${esc(clash[2])}.`,
          b: 'They will answer at the same time. Change one address or use a second bus.',
        });
      } else if (adds.length > 1) {
        add({
          id: `r-i2c-${n.id}`,
          sev: 'ok',
          on: { nets: [n.id] },
          t: 'Devices on I2C have different addresses.',
          b: `${adds.map(([nm, a]) => `${esc(nm)} ${esc(a)}`).join(', ')}. They can share the two wires.`,
        });
      }
    }
  }

}

// Battery and charger checks also apply when the circuit has no controller.
function batteryRules(proj, resolvedItems, add) {
  // Battery and charger roles come only from each part's data (electrical_facts.hazards), never from names.
  const isLipoItem = (x) => isLipoPart(x);
  const isChargerItem = (x) => isChargerPart(x);

  const lipos = resolvedItems.filter(isLipoItem);
  if (lipos.length) {
    const bat = lipos[0];
    const bf = bat.facts || {};
    const batMah = Number(bf.mah) > 0 ? Number(bf.mah) : null;
    const chargers = resolvedItems.filter(isChargerItem);
    if (chargers.length > 1 || lipos.length > 1) {
      add({ id: 'r-lipo-pair', sev: 'check', on: { nodes: [...lipos, ...chargers].map(x => x.ref) },
        t: 'Check each battery and its charger.',
        b: 'Pinbin cannot match several batteries or chargers. Check each charge limit and protection circuit separately.' });
      for (const cell of lipos.filter(x => x.facts.protected === false)) {
        add({ id: `r-lipo-pcm-${cell.ref}`, sev: 'danger', on: { nodes: [cell.ref] },
          t: `${esc(cell.displayName)} has no built-in battery protection.`,
          b: 'Keep this battery disconnected. Verify which circuit protects it.' });
      }
      return;
    }
    const chg = chargers[0] || null;
    const cf = chg ? chg.facts || {} : {};
    const batNet = (proj.nets || []).find((n) => n.kind === 'bat' && (n.conns || []).some(([r]) => r === bat.ref));
    const batOn = { nodes: [bat.ref, ...(chg ? [chg.ref] : [])], ...(batNet ? { nets: [batNet.id] } : {}) };

    // 1. Charge current: compared with the battery's own datasheet maximum (max_charge_ma) when the data has it.
    //    A high rate is a reason to stop. Capacity cannot set the charge limit.
    if (chg) {
      const chargeMa = Number(cf.charge_ma) > 0 ? Number(cf.charge_ma) : null;
      const maxMa = Number(bf.max_charge_ma) > 0 ? Number(bf.max_charge_ma) : null;
      if (chargeMa && maxMa) {
        add({
          id: 'r-lipo-charge',
          sev: chargeMa > maxMa ? 'danger' : 'ok',
          on: batOn,
          t:
            chargeMa > maxMa
              ? `${esc(chg.displayName)} charges at ${chargeMa} mA, more than the ${maxMa} mA maximum of ${esc(bat.displayName)}.`
              : `Charge current ${chargeMa} mA is at or below the ${maxMa} mA maximum in the battery data.`,
          b:
            chargeMa > maxMa
              ? `Use a charger or setting at ${maxMa} mA or less before you connect the battery.`
              : `The battery data gives ${maxMa} mA as its maximum charge current. ${esc(chg.displayName)} charges at ${chargeMa} mA.`,
        });
      } else if (chargeMa && batMah) {
        add({
          id: 'r-lipo-charge',
          sev: chargeMa > batMah ? 'danger' : 'check',
          on: batOn,
          t: `Check the maximum charge current of ${esc(bat.displayName)}.`,
          b: `${esc(chg.displayName)} charges at ${chargeMa} mA. The capacity of ${batMah} mAh does not give the charge limit. Leave the battery disconnected until you find the maximum charge current in its data sheet.`,
        });
      } else {
        add({
          id: 'r-lipo-charge',
          sev: 'check',
          on: batOn,
          t: `Check the charge current of ${esc(chg.displayName)} for ${esc(bat.displayName)}.`,
          b: 'Pinbin does not have the charge current or the battery\'s maximum in the data. Find both in the datasheets, and ask your assistant to add them.',
        });
      }
    }

    // 2. Over-discharge / short-circuit protection (PCM)
    const protItem = [...lipos, ...chargers].find((x) => x.facts && x.facts.protected === true);
    const explicitUnprot = lipos.some((x) => x.facts && x.facts.protected === false);
    if (protItem) {
      add({
        id: 'r-lipo-pcm',
        sev: 'ok',
        on: { nodes: [protItem.ref] },
        t: `The data says ${esc(protItem.displayName)} has a battery protection circuit (PCM).`,
        b: 'A protection circuit guards against over-discharge, overcharge and short circuits. Confirm it on the product page or the battery label.',
      });
    } else if (explicitUnprot) {
      add({
        id: 'r-lipo-pcm',
        sev: 'danger',
        on: batOn,
        t: `${esc(bat.displayName)} has no built-in protection circuit (PCM).`,
        b: 'A short circuit or a very low charge can damage an unprotected Li-Po cell or set it on fire. Add a protected charger/BMS or switch to a protected cell.',
      });
    } else {
      add({
        id: 'r-lipo-pcm',
        sev: 'check',
        on: batOn,
        t: `Confirm whether ${esc(bat.displayName)}${chg ? ` or ${esc(chg.displayName)}` : ''} has built-in battery protection (PCM).`,
        b: 'Check the product page. Then ask your assistant to add the answer to the part data.',
      });
    }

    // 3. USB / battery power-path isolation + inline series switch behavior (from wiring topology)
    if (chg) {
      const seriesSwitch = batNet?.chain
        ? (batNet.conns || [])
            .map(([r]) => resolveProjectItem(proj, r))
            .find((x, i, entries) => partKind(x) === 'switch' && entries[i + 1]?.ref === x.ref)
        : null;
      if (cf.power_path === true) {
        add({
          id: 'r-lipo-path',
          sev: 'ok',
          on: batOn,
          t: `The data says ${esc(chg.displayName)} switches between USB and battery power by itself.`,
          b: seriesSwitch
            ? `${esc(seriesSwitch.displayName)} is in series on the battery wire. Check both switch positions with the battery and USB cable disconnected.`
            : 'Check the power source and switch contacts before you connect power.',
        });
      } else if (cf.power_path === false) {
        add({
          id: 'r-lipo-path',
          sev: 'danger',
          on: batOn,
          t: `${esc(chg.displayName)} does not isolate USB power from the battery load.`,
          b: 'Switch the load OFF while charging, and do not plug USB into the controller while the battery is powering it.',
        });
      } else {
        add({
          id: 'r-lipo-path',
          sev: 'check',
          on: batOn,
          t: `Verify whether ${esc(chg.displayName)} isolates USB power from ${esc(bat.displayName)}.`,
          b: 'Check the datasheet before you plug in USB while the battery is in the circuit. Then ask your assistant to add the answer to the part data.',
        });
      }
    }
  }

}

export function warningsOfProject(proj) {
  if (!proj) return [];
  const ui = state.config.ui_settings;
  const assistant = (proj.checks || []).map((c) => ({
    id: c.id,
    src: 'assistant',
    sev: c.severity || 'check',
    t: esc(c.title),
    b: esc(c.body),
    on: { nodes: c.node_refs || [], nets: c.net_ids || [] },
    is_done: !!c.is_done,
  }));
  return [...runProjectRules(proj), ...assistant].filter(
    (w) => (ui.show_ok_checks || w.sev !== 'ok') && (ui.strap_pin_checks || !w.id.startsWith('r-strap'))
  );
}

export function openChecksOfProject(proj) {
  return warningsOfProject(proj).filter((w) => w.sev !== 'ok' && !(w.src === 'assistant' && w.is_done));
}

export function projectUseMap(proj) {
  const use = {};
  if (!proj) return use;
  const ws = warningsOfProject(proj);
  const roleLabel = { power: 'power', mcu: 'brain', periph: 'part', material: 'material' };
  (proj.items || []).forEach((q) => {
    const key = q.part_id ? `p:${q.part_id}` : q.shopping_item_id ? `i:${q.shopping_item_id}` : null;
    if (!key) return;
    const w = ws.filter(
      (x) => (x.on.nodes || []).includes(q.ref) && x.sev !== 'ok' && !(x.src === 'assistant' && x.is_done)
    );
    use[key] = { role: roleLabel[q.role] || 'part', warn: w };
  });
  return use;
}

export function nextStepOfProject(proj) {
  const ws = warningsOfProject(proj);
  const ruleDanger = ws.filter((w) => w.src === 'rule' && w.sev === 'danger');
  if (ruleDanger.length) {
    return {
      t: `Fix ${ruleDanger.length} wiring problem${ruleDanger.length > 1 ? 's' : ''}`,
      s: 'Found by the built-in checks.',
      act: `warn:${ruleDanger[0].id}`,
    };
  }
  const shortage = proj.readiness?.shortages?.[0];
  if (shortage) return { t: 'Check the part count', s: `${shortage.name} · Need ${shortage.needed}, have ${shortage.owned}.` };
  const buys = (proj.items || []).filter((x) => (!x.variant_id || x.variant_id === proj.selected_variant_id) && x.item_type === 'shopping' && (x.shopping_status || 'order') === 'order');
  if (buys.length) {
    const stores = new Set(buys.map((x) => x.retailer || 'store'));
    const totals = new Map();
    for (const x of buys) {
      const p = parsePriceNumber(x.price);
      const q = x.buy_quantity || x.quantity_needed || 1;
      if (p) addMoney(totals, priceCurrency(x.price, x.retailer), p * q);
    }
    return {
      t: `Order ${buys.length} part${buys.length === 1 ? '' : 's'}`,
      s: `${stores.size} store${stores.size === 1 ? '' : 's'}${totals.size ? ` · ${moneySet(totals)}` : ''}`,
      href: appHref('/shopping'),
    };
  }
  if (proj.readiness?.to_buy_count) return { t: 'Wait for the parts', s: 'Add them to your inventory when they arrive.' };
  const open = openChecksOfProject(proj);
  if (open.length) {
    return { t: `Go through ${open.length} check${open.length === 1 ? '' : 's'}`, s: 'Keep power off while you check.', act: `warn:${open[0].id}` };
  }
  if (!proj.nets?.length) return { t: 'Add the wiring', s: 'Pinbin needs the wires to check the circuit.' };
  return { t: 'Review the build guide', s: 'Inspect each wire before you connect power.' };
}
