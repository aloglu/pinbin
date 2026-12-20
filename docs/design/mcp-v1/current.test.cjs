// Offline design examples. Each row represents one already traced path and mode.
// Ratings are fictional inputs except the full-white estimate from Adafruit.
// https://learn.adafruit.com/adafruit-neopixel-uberguide/powering-neopixels
const test = require('node:test')
const assert = require('node:assert/strict')
const Ajv = require('ajv/dist/2020')
const valid = new Ajv({strict:false,validateFormats:false}).compile(require('./contract.schema.json'))
const verify = require('./examples.json').find(e => e.operation === 'verify')

// Source, applicable limit in mA, simultaneous demands in mA, expected outcome.
// null means the rating, load or allocation is unknown.
const cases = [
  ['Direct adapter at full white', 2000, [60 * 60], 'failed'],
  ['USB port below 500 mA with a lower agreed limit', 100, [150], 'failed'],
  ['USB port with a higher agreed limit', 1500, [600], 'passed'],
  ['Battery with capacity only', null, [350], 'pending'],
  ['Battery discharge at startup', 800, [250, 600], 'failed'],
  ['Power bank port A', 1000, [900], 'passed'],
  ['Power bank port B', 1000, [800], 'passed'],
  ['Power bank shared limit', 1500, [900, 800], 'failed'],
  ['Solar supply with unknown available output', null, [250], 'pending'],
  ['Regulator with missing load', 300, [200, null], 'pending'],
  ['Board and branches already over limit', 300, [90, 220, null], 'failed'],
  ['Independent supply A', 200, [220], 'failed'],
  ['Independent supply B', 900, [150], 'passed'],
  ['Parallel supply with unknown sharing', 900, [null], 'pending'],
  ['Converter output at 5 V', 600, [400], 'passed'],
  ['Converter input at 2.5 V and 80% efficiency', 900, [5 * 400 / (2.5 * 0.8)], 'failed'],
  ['Unrecognized source with no rating', null, [null], 'pending']
]

for (const [source, limit, loads, expected] of cases) {
  test(source, () => {
    const known = loads.filter(Number.isFinite)
    const demand = known.reduce((sum, load) => sum + load, 0)
    const outcome = limit == null ? 'pending' : demand > limit ? 'failed' :
      known.length < loads.length ? 'pending' : 'passed'
    assert.equal(outcome, expected)

    const example = structuredClone(verify)
    const message = [source, 'Known loads (mA)', loads.map(x => x ?? 'unknown').join(' + '),
      'Known demand (mA)', demand, 'Limit (mA)', limit ?? 'unknown'].join(' · ')
    example.result.data.safeguards = [{rule:{id:'supply-current', revision:'r1'}, outcome, message}]
    assert(valid(example), JSON.stringify(valid.errors))
  })
}
