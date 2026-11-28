// Unit tests for build-steps Markdown export, SVG section builder, and multi-page PDF encoding.
import assert from 'node:assert/strict';

globalThis.window = {
  addEventListener() {},
  matchMedia: () => ({ matches: false }),
};

const { state } = await import('../app/static/js/state.js');
const { buildStepsMarkdown, buildStepsSectionSvg } = await import('../app/static/js/build-export.js');
const { buildPdfBlobFromCanvases } = await import('../app/static/js/map-export.js');

// Seed minimal state so resolveProjectItem / warningsOfProject work cleanly
state.parts = [
  { id: 'p-mcu', name: 'ESP32-S3', category: 'Microcontrollers', location: 'A1', quantity: 1, electrical_facts: {} },
  { id: 'p-oled', name: 'OLED 0.96"', category: 'Displays', location: 'B2', quantity: 1, electrical_facts: {} },
];
state.shopping = [];

const sampleProj = {
  id: 'proj-1',
  name: 'Desk Weather Display',
  description: 'Compact I2C weather monitor.',
  items: [
    { ref: 'mcu', part_id: 'p-mcu', role: 'mcu', name: 'ESP32-S3' },
    { ref: 'oled', part_id: 'p-oled', role: 'periph', name: 'OLED 0.96"' },
  ],
  nets: [
    {
      id: 'n1',
      name: '3.3V power',
      kind: 'v33',
      rail: 3.3,
      wired: true,
      conns: [
        ['mcu', '3V3'],
        ['oled', 'VCC'],
      ],
    },
    {
      id: 'n2',
      name: 'I2C bus',
      kind: 'i2c',
      wired: false,
      conns: [
        ['mcu', 'GPIO8/9'],
        ['oled', 'SDA/SCL'],
      ],
    },
  ],
  checks: [
    {
      id: 'c1',
      severity: 'check',
      title: 'Confirm OLED I2C address is 0x3C',
      body: '',
      node_refs: ['oled'],
      net_ids: ['n2'],
      is_done: false,
    },
  ],
};

// 1. Markdown export test
const md = buildStepsMarkdown(sampleProj);
assert.ok(md.startsWith('# Desk Weather Display — Physical Build Steps\n'), 'Markdown should start with project title');
assert.ok(md.includes('**Progress:** 1/2 wires connected'), 'Markdown should include progress count');
assert.ok(md.includes('1. [x] **3.3V power** (3.3 V)'), 'Wired step should use [x]');
assert.ok(md.includes('2. [ ] **I2C bus** (I2C)'), 'Unwired step should use [ ]');
assert.ok(md.includes('_(bin A1)_') && md.includes('_(bin B2)_'), 'Markdown should include bin locations');
assert.ok(md.includes('Confirm OLED I2C address is 0x3C'), 'Markdown should include wire warnings');
assert.ok(md.includes('## Before You Power On'), 'Markdown should include safety checks section');
console.log('✓ Build steps Markdown export test passed');

// 2. SVG section builder test
const mockPalette = {
  raised: '#FFFFFF',
  surface: '#F7F7F5',
  line: '#D3D4CF',
  hair: '#E2E3DF',
  ink: '#141517',
  ink2: '#44464A',
  ink3: '#686A6E',
  v33: '#E3701B',
  i2c: '#0F9A8A',
  sig: '#7D7F83',
  danger: '#D93A36',
  check: '#C99400',
  ok: '#2E9A61',
};
const sec = buildStepsSectionSvg(sampleProj, mockPalette, { x: 28, y: 40, width: 720, showHeading: true });
assert.ok(sec.height > 120, 'SVG build steps section should have positive height');
assert.ok(sec.svg.includes('1. 3.3V power') && sec.svg.includes('2. I2C bus'), 'SVG should include numbered wire steps');
assert.ok(sec.svg.includes('1/2 wires connected'), 'SVG should include progress stamp');
console.log('✓ Build steps SVG section test passed');

// 3. Multi-page PDF encoder test (Page 1 landscape + Page 2 portrait)
function makeFakeCanvas(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);
  return {
    width,
    height,
    getContext() {
      return {
        getImageData: () => ({ data }),
      };
    },
  };
}
const pdfBlob = await buildPdfBlobFromCanvases(
  [makeFakeCanvas(200, 100), makeFakeCanvas(100, 200)],
  'Desk Weather Display — Wiring Map & Build Steps'
);
assert.equal(pdfBlob.type, 'application/pdf');
const pdfText = new TextDecoder('latin1').decode(new Uint8Array(await pdfBlob.arrayBuffer()));
assert.ok(pdfText.startsWith('%PDF-1.4\n'), 'PDF should start with %PDF-1.4 header');
assert.ok(pdfText.includes('/Count 2'), 'Combined PDF should contain 2 pages');
assert.ok(pdfText.includes('/MediaBox [0 0 841.89 595.28]'), 'Page 1 should be A4 landscape');
assert.ok(pdfText.includes('/MediaBox [0 0 595.28 841.89]'), 'Page 2 should be A4 portrait');
assert.ok(pdfText.endsWith('%%EOF\n'), 'PDF should end cleanly with %%EOF');
console.log('✓ Multi-page PDF encoder test passed');
