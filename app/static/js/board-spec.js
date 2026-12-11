// Board pin data, read only from a part's electrical_facts (mirror of app/boards.py).
// Pinbin keeps no board facts in code. If a board's data has no `pins` list, boardSpec()
// returns null and callers must say that Pinbin cannot check the pins, never guess.
// Pure module (no DOM, no app state), so Node tests can import it.

export const PIN_KIND_LABELS = {
  pwr: 'Power in',
  v33: '3.3 V out',
  gnd: 'Ground',
  io: 'Free to use',
  inp: 'Input only',
  strap: 'Careful at start-up',
  ser: 'USB link',
  ctrl: 'Control',
  nc: 'Not connected',
};

export const POWER_PIN_NAMES = new Set([
  '5V', '3V3', '3.3V', 'VIN', 'VBUS', 'VSYS', 'GND', 'AGND', 'VCC', 'BAT', 'BAT+', 'BAT-', 'EN', 'RUN', 'RESET',
  'IOREF', 'AREF', '3V3_EN', 'ADC_VREF',
]);

export function itemFacts(item) {
  const f = item?.electrical_facts || item?.facts || item?.src?.electrical_facts || {};
  return f && typeof f === 'object' ? f : {};
}

const up = (v) => String(v ?? '').trim().toUpperCase();

export function boardSpec(item) {
  const f = itemFacts(item);
  const pins = Array.isArray(f.pins) ? f.pins.filter((p) => p && p.label) : [];
  if (!pins.length) return null;
  const spec = {
    title: String(item?.label || item?.displayName || item?.name || 'this board'),
    pins,
    aliasMap: new Map(),
    validPins: new Set(),
    inputOnly: new Set(),
    strap: new Set(),
    serial: new Set(),
    adc: new Set(),
    wake: new Set(),
    power: new Set(),
    pinPrefix: typeof f.pin_prefix === 'string' ? up(f.pin_prefix) : null,
    defaultI2c: null,
    defaultSpi: null,
    builtinLed: null, // canonical pin; '' = board says it has none; null = not stated
    languages: Array.isArray(f.languages) ? [...f.languages] : [],
    adcBits: Number.isInteger(f.adc_bits) ? f.adc_bits : null,
    usb: f.usb === 'bottom' ? 'bottom' : f.usb === 'top' ? 'top' : null,
    sources: Array.isArray(f.sources) ? [...f.sources] : [],
    unverified: Array.isArray(f.unverified) ? [...f.unverified] : [],
  };
  for (const p of pins) {
    const label = up(p.label);
    const canon = up(p.gpio || p.label);
    for (const n of [label, canon, ...(p.also || []).map(up)]) spec.aliasMap.set(n, canon);
    spec.validPins.add(canon);
    const kind = p.kind || 'io';
    if (kind === 'inp') spec.inputOnly.add(canon);
    else if (kind === 'strap') spec.strap.add(canon);
    else if (kind === 'ser') spec.serial.add(canon);
    else if (kind === 'pwr' || kind === 'v33' || kind === 'gnd') spec.power.add(canon);
    if (p.adc) spec.adc.add(canon);
    if (p.wake) spec.wake.add(canon);
  }
  for (const [key, target] of [['strap', spec.strap], ['wake', spec.wake]]) {
    for (const raw of f[key] || []) {
      const c = spec.aliasMap.get(up(raw));
      if (c) target.add(c);
    }
  }
  const i2c = f.i2c_default || {};
  const sda = spec.aliasMap.get(up(i2c.sda));
  const scl = spec.aliasMap.get(up(i2c.scl));
  if (sda && scl) spec.defaultI2c = [sda, scl];
  const spi = f.spi_default || {};
  const sck = spec.aliasMap.get(up(spi.sck));
  const miso = spec.aliasMap.get(up(spi.miso));
  const mosi = spec.aliasMap.get(up(spi.mosi));
  if (sck && miso && mosi) spec.defaultSpi = [sck, miso, mosi];
  if (f.builtin_led === 'none') spec.builtinLed = '';
  else if (f.builtin_led) spec.builtinLed = spec.aliasMap.get(up(f.builtin_led)) || null;
  const check = item.source_check ?? item.src?.source_check;
  spec.verified = Boolean(check?.read && !check.stale && check.facts?.pins === 'found') && spec.sources.length > 0 && !spec.unverified.includes('pins');
  // How to upload a program (names and links exactly as on the maker's page; '' = not in the data).
  const str = (v) => (typeof v === 'string' ? v : '');
  spec.upload = {
    arduinoBoard: str(f.arduino_board),
    arduinoCore: str(f.arduino_core),
    arduinoCoreUrl: str(f.arduino_core_url),
    mode: str(f.upload_mode),
    bootButton: str(f.boot_button),
    mpyInstall: str(f.micropython_install),
    mpyUrl: str(f.micropython_url),
  };
  return spec;
}

/** Map a pin token from wiring or code to the board's canonical pin name, using only its data. */
export function normalizeBoardPin(raw, spec) {
  const tok = up(raw).replace(/^['"]|['"]$/g, '');
  if (!tok) return '';
  if (!spec) return tok;
  if (spec.aliasMap.has(tok)) return spec.aliasMap.get(tok);
  if (tok === 'LED_BUILTIN' || tok === 'LED') return spec.builtinLed || '';
  if ((tok === 'SDA' || tok === 'SCL') && spec.defaultI2c) return spec.defaultI2c[tok === 'SDA' ? 0 : 1];
  if (/^\d{1,3}$/.test(tok) && spec.pinPrefix !== null) {
    const cand = `${spec.pinPrefix}${Number(tok)}`;
    return spec.aliasMap.get(cand) || cand;
  }
  return tok;
}

/** All names (printed label, chip pin, extra names) that point at the same pin as `raw`. */
export function pinNamesFor(spec, raw) {
  const canon = normalizeBoardPin(raw, spec);
  const out = new Set([up(raw), canon].filter(Boolean));
  if (!spec) return [...out];
  for (const [name, c] of spec.aliasMap) if (c === canon) out.add(name);
  return [...out];
}

/** Pins split by side, in data order (top to bottom, top view). Pins with no side go to `other`. */
export function pinsBySide(spec) {
  const L = [];
  const R = [];
  const other = [];
  for (const p of spec?.pins || []) {
    if (p.side === 'L') L.push(p);
    else if (p.side === 'R') R.push(p);
    else other.push(p);
  }
  return { L, R, other };
}
