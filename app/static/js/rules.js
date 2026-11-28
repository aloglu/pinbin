// Built-in electrical compatibility rules and project readiness helpers.
import { state, partById, shoppingById, esc, termButton, sevGlyph, parsePriceNumber, money, currencyLabel, appHref } from './state.js';
import { builtinBoardRegMa, resolveBoardPinAliases } from './views/bench.js';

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

  if (obj.category === 'Microcontrollers' && f.io) {
    state.parts
      .filter((x) => x.id !== selfId)
      .forEach((x) => {
        const xf = x.electrical_facts || {};
        const outs = xf.out ? Object.entries(xf.out) : [];
        const maxOut = outs.reduce((m, [, v]) => Math.max(m, Number(v) || 0), 0);
        if (maxOut && maxOut > f.io) {
          out.push([
            'check',
            x,
            `Its ${esc(outs[0][0])} pin sends ${maxOut} V. Add a ${termButton('voltage-divider', 'voltage divider')} before it reaches this board.`,
          ]);
        } else if (xf.vin && xf.vin[1] < 4 && f.io > 4) {
          out.push(['danger', x, '3.3 V only. This board’s pins send 5 V: use a level shifter.']);
        } else if (xf.vin && xf.vin[0] > 3.6 && f.io < 4) {
          out.push(['info', x, 'Needs 5 V power. Feed it from this board’s 5V/VIN pin; its signals are fine.']);
        }
      });
    const okCount = state.parts.filter(
      (x) => x.category !== 'Microcontrollers' && x.electrical_facts && x.electrical_facts.vin && !out.some((r) => r[1] === x)
    ).length;
    if (okCount) {
      out.push(['ok', null, `${okCount} of your sensors and screens connect to it directly.`]);
    }
  } else if (f.vin || f.out) {
    boards().forEach((b) => {
      const bf = b.electrical_facts || {};
      if (!bf.io) return;
      const outs = f.out ? Object.entries(f.out) : [];
      const maxOut = outs.reduce((m, [, v]) => Math.max(m, Number(v) || 0), 0);
      if (maxOut && maxOut > bf.io) {
        out.push([
          'check',
          b,
          `Needs a ${termButton('voltage-divider', 'voltage divider')} on ${esc(outs[0][0])}: it sends ${maxOut} V, the board takes ${bf.io} V.`,
        ]);
      } else if (f.vin && f.vin[1] < 4 && bf.io > 4) {
        out.push(['danger', b, 'The board sends 5 V on its pins. Use a level shifter.']);
      } else if (f.vin && f.vin[0] > 3.6 && bf.io < 4) {
        out.push(['info', b, 'Power it from the board’s 5V/VIN pin. Signals connect directly.']);
      } else {
        out.push(['ok', b, 'Connects directly.']);
      }
    });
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
      out.push(['ok', null, `I2C ${esc(f.i2c)} differs from your other I2C parts (${list}). They can share the wires.`]);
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
 * Find relevant glossary term IDs for a part based on its electrical facts.
 */
export function glossaryTermsFor(obj) {
  const f = (obj && obj.electrical_facts) || {};
  const ids = [];
  const ifaces = f.interfaces || [];
  if (ifaces.includes('I2C')) ids.push('i2c');
  if (ifaces.includes('SPI')) ids.push('spi');
  if (ifaces.includes('PWM')) ids.push('pwm');
  if (ifaces.includes('UART')) ids.push('uart');
  if (f.logic === 'v33' || f.logic === 'v5') ids.push('logic-level');
  if (f.out && Object.keys(f.out).length) ids.push('voltage-divider');
  if (f.strap && f.strap.length) ids.push('gpio');

  const present = new Set(state.glossary.map((g) => g.id));
  return [...new Set(ids)].filter((id) => present.has(id));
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
  const out = [];
  if (!proj || !proj.nets || !proj.nets.length) return out;
  const mcuItem = (proj.items || []).find((it) => it.role === 'mcu');
  if (!mcuItem) return out;
  const mcu = resolveProjectItem(proj, mcuItem.ref);
  if (!mcu) return out;
  const mf = mcu.facts || {};
  const add = (o) => out.push({ src: 'rule', ...o });

  for (const n of proj.nets) {
    const conns = n.conns || [];
    const mEntry = conns.find(([r]) => r === mcu.ref);
    const mpin = mEntry ? mEntry[1] : '';

    if (n.kind === 'bat' && mpin) {
      const v = Math.max(0, ...conns.map(([r]) => {
        const rec = resolveProjectItem(proj, r);
        return (rec && rec.facts && rec.facts.vout) || 0;
      }));
      const rng = (mf.power || {})[mpin];
      if (rng && v > rng[1]) {
        add({
          id: `r-bat-${n.id}`,
          sev: 'danger',
          on: { nets: [n.id] },
          t: `Battery (${v} V) goes into ${esc(mpin)}, which takes ${rng[1]} V at most.`,
          b: 'Move it to a regulated 5V/VIN pin.',
        });
      } else if (rng && v > 0) {
        add({
          id: `r-bat-${n.id}`,
          sev: 'ok',
          on: { nets: [n.id] },
          t: `Battery enters the ${esc(mpin)} pin, inside its range.`,
          b: `Up to ${v} V in; ${esc(mpin)} takes ${rng[0]}–${rng[1]} V.`,
        });
      }
    }

    if (n.rail) {
      const bad = [];
      const good = [];
      conns
        .filter(([r]) => r !== mcu.ref)
        .forEach(([r]) => {
          const x = resolveProjectItem(proj, r);
          const vin = x && x.facts && x.facts.vin;
          if (!vin) return;
          (n.rail < vin[0] || n.rail > vin[1] ? bad : good).push([x, vin]);
        });
      bad.forEach(([x, vin]) =>
        add({
          id: `r-rail-${n.id}-${x.ref}`,
          sev: 'danger',
          on: { nets: [n.id], nodes: [x.ref] },
          t: `${esc(x.displayName)} needs ${vin[0]}–${vin[1]} V. This rail gives ${n.rail} V.`,
          b: `Move it to a ${vin[0] > 3.6 ? '5 V' : '3.3 V'} pin.`,
        })
      );
      if (good.length && !bad.length) {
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
                b: `${breakdown}. Power heavy parts from a separate regulator or 5 V supply.`,
              });
            } else if (railMa >= regMax * 0.8) {
              add({
                id: `r-pwr-${n.id}`,
                sev: 'check',
                on: { nets: [n.id], nodes: nodesOnRail },
                t: `The ${n.rail} V rail draws ~${roundedMa} mA (${pct}% of ${regMax} mA limit).`,
                b: `${breakdown}. Leave headroom for peak current spikes.`,
              });
            } else {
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
            b: `${breakdown}. Use a dedicated 5 V power supply instead of a computer USB port.`,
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
              t: `${esc(pin)} reaches ${esc(mpin)} at ${o} V. Safe.`,
              b: `${esc(mcu.displayName)} pins take up to ${mf.io} V.`,
            });
          }
        });

      const mpinTokens = resolveBoardPinAliases(mcu.src || mcu, mpin);
      const straps = (mf.strap || []).filter((s) => {
        const sUp = String(s).toUpperCase();
        return (
          mpinTokens.includes(sUp) ||
          mpin.split(/[^\w]/).some((q) => q.toUpperCase() === sUp || `GPIO${q.toUpperCase()}` === sUp)
        );
      });
      if (straps.length) {
        add({
          id: `r-strap-${n.id}`,
          sev: 'check',
          on: { nets: [n.id] },
          t: `${esc(straps.join(' and '))} ${straps.length > 1 ? 'are strapping pins' : 'is a strapping pin'}.`,
          b: 'Usually fine. If the board will not start or upload, unplug this wire and try again.',
        });
      }

      if (n.wake && mf.wake && mf.wake.length) {
        const wakeSet = new Set(mf.wake.map((w) => String(w).toUpperCase()));
        const ok = mpinTokens.some((t) => wakeSet.has(t));
        add({
          id: `r-wake-${n.id}`,
          sev: ok ? 'ok' : 'check',
          on: { nets: [n.id] },
          t: ok ? `${esc(mpin)} can wake the chip from deep sleep.` : `${esc(mpin)} cannot wake the chip from deep sleep.`,
          b: ok ? `Only some pins can; ${esc(mpin)} is one of them.` : 'Use a wake-capable pin from the board pinout.',
        });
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

  // Data-driven Li-Po battery safety rules (computed from electrical_facts: charge_ma, mah, protected, power_path + wiring)
  const resolvedItems = (proj.items || []).map((it) => resolveProjectItem(proj, it.ref)).filter(Boolean);
  const identOf = (x) => [x.displayName, x.fullName, x.name, x.category].filter(Boolean).join(' ');
  const isCoinRe = /\b(cr\d{4}|lir\d{4}|coin\s*cell|rtc|ds3231|ds1307|pcf8523)\b/i;
  const isLipoItem = (x) => {
    const id = identOf(x);
    if (isCoinRe.test(id)) return false;
    const f = x.facts || {};
    return (
      /\b(li-?po|li-?ion|18650|lithium|lipo|3\.7\s*v\s*battery|battery\s*pack)\b/i.test(id) ||
      (Number(f.mah) >= 50 && Number(f.vout) >= 3.2 && Number(f.vout) <= 4.3)
    );
  };
  const isChargerItem = (x) => {
    const id = identOf(x);
    if (isCoinRe.test(id)) return false;
    const f = x.facts || {};
    return (
      Number(f.charge_ma) > 0 ||
      typeof f.power_path === 'boolean' ||
      /\b(tp4056|charger|bms|powerboost|mcp73831|bq24\d*)\b/i.test(id)
    );
  };

  const lipos = resolvedItems.filter(isLipoItem);
  if (lipos.length) {
    const bat = lipos[0];
    const bf = bat.facts || {};
    const batMah = Number(bf.mah) > 0 ? Number(bf.mah) : null;
    const chargers = resolvedItems.filter(isChargerItem);
    const chg = chargers[0] || null;
    const cf = chg ? chg.facts || {} : {};
    const batNet = (proj.nets || []).find((n) => n.kind === 'bat' && (n.conns || []).some(([r]) => r === bat.ref));
    const batOn = { nodes: [bat.ref, ...(chg ? [chg.ref] : [])], ...(batNet ? { nets: [batNet.id] } : {}) };

    // 1. Charge rate (charge_ma vs battery capacity mah)
    if (chg) {
      const chargeMa = Number(cf.charge_ma) > 0 ? Number(cf.charge_ma) : null;
      if (chargeMa && batMah) {
        const cRate = Math.round((chargeMa / batMah) * 100) / 100;
        if (chargeMa > batMah) {
          add({
            id: 'r-lipo-charge',
            sev: 'danger',
            on: batOn,
            t: `${esc(chg.displayName)} charges at ${chargeMa} mA into ${esc(bat.displayName)} (${batMah} mAh = ${cRate}C), above the 1C limit.`,
            b: `Lower the charge current to ${batMah} mA or less (or use a higher-capacity battery) before connecting.`,
          });
        } else {
          add({
            id: 'r-lipo-charge',
            sev: 'ok',
            on: batOn,
            t: `Charge current (${chargeMa} mA into ${batMah} mAh = ${cRate}C) is within the safe 1C limit.`,
            b: `${esc(chg.displayName)} safely charges ${esc(bat.displayName)}.`,
          });
        }
      } else {
        add({
          id: 'r-lipo-charge',
          sev: 'check',
          on: batOn,
          t: `Verify ${esc(chg.displayName)} charge current against ${esc(bat.displayName)}${batMah ? ` (${batMah} mAh)` : ''}.`,
          b: `Set electrical_facts.charge_ma from the datasheet. Keep charge current at or below 1C${batMah ? ` (${batMah} mA max)` : ''}.`,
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
        t: `Battery protection (PCM) verified on ${esc(protItem.displayName)}.`,
        b: 'Guards against over-discharge, overcharge, and short circuits.',
      });
    } else if (explicitUnprot) {
      add({
        id: 'r-lipo-pcm',
        sev: 'danger',
        on: batOn,
        t: `${esc(bat.displayName)} has no built-in protection circuit (PCM).`,
        b: 'Unprotected Li-Po cells can be damaged or catch fire if shorted or drained too low. Add a protected charger/BMS or switch to a protected cell.',
      });
    } else {
      add({
        id: 'r-lipo-pcm',
        sev: 'check',
        on: batOn,
        t: `Confirm whether ${esc(bat.displayName)}${chg ? ` or ${esc(chg.displayName)}` : ''} has built-in battery protection (PCM).`,
        b: 'Check the product specs and set electrical_facts.protected once confirmed.',
      });
    }

    // 3. USB / battery power-path isolation + inline series switch behavior (from wiring topology)
    if (chg) {
      const seriesSwitch = batNet
        ? (batNet.conns || [])
            .map(([r]) => resolveProjectItem(proj, r))
            .find((x) => x && x.ref !== bat.ref && x.ref !== chg.ref && /\bswitch\b/i.test(identOf(x)))
        : null;
      if (cf.power_path === true) {
        add({
          id: 'r-lipo-path',
          sev: 'ok',
          on: batOn,
          t: `${esc(chg.displayName)} safely switches between USB and battery power.`,
          b: seriesSwitch
            ? `${esc(seriesSwitch.displayName)} is wired in series on the battery line: keep it OFF while wiring, and turn it ON to run on battery or charge over USB.`
            : 'You can plug in USB while the battery is connected.',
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
          b: 'Check the datasheet and set electrical_facts.power_path before plugging in USB while the battery is connected.',
        });
      }
    }
  }

  return out;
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
  const buys = (proj.items || []).filter((x) => x.item_type === 'shopping' && (x.shopping_status || 'order') === 'order');
  if (buys.length) {
    const stores = new Set(buys.map((x) => x.retailer || 'store'));
    const sum = buys.reduce((acc, x) => {
      const p = parsePriceNumber(x.price);
      const q = x.buy_quantity || x.quantity_needed || 1;
      return acc + (p ? p * q : 0);
    }, 0);
    return {
      t: `Order ${buys.length} part${buys.length === 1 ? '' : 's'}`,
      s: `${stores.size} store${stores.size === 1 ? '' : 's'}${sum > 0 ? ` · ${money(sum)} ${currencyLabel()}` : ''}`,
      href: appHref('/shopping'),
    };
  }
  const open = openChecksOfProject(proj);
  if (open.length) {
    return { t: `Go through ${open.length} check${open.length === 1 ? '' : 's'}`, s: 'Then you can build it.', act: `warn:${open[0].id}` };
  }
  return { t: 'Ready to build', s: 'Everything is on hand and checked.' };
}
