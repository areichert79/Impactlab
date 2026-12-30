const assert = require('node:assert/strict')
const forecast = require('./model')

const base = {team:100, salary:150000, price:50, setup:30000, adoption:75, ramp:6, gain:10, capture:60}
const conservative = {team:100, salary:150000, price:50, setup:30000, adoption:45, ramp:9, gain:4, capture:35}
const optimistic = {team:100, salary:150000, price:50, setup:30000, adoption:90, ramp:3, gain:15, capture:80}

const f = forecast(base, 12)
assert.equal(f.cost, 90000)
assert.equal(f.value, 534375)
assert.equal(f.payback, 3)
assert.equal(f.net, 444375)
assert.equal(f.roi, 493.75)
assert.equal(forecast({...base, adoption:0}, 12).roi, -100)
assert.equal(forecast({...base, price:0, setup:0}, 12).roi, null)
assert.equal(forecast({...base, capture:0}, 36).payback, null)
assert.equal(forecast(base, 36).series[12].value, f.value)

// FTE identity and recovered-capacity split for the Expected case
assert.equal(f.fte, 3.5625)
assert.equal(f.recoveredFteMonths, 42.75)
assert.equal(f.grossFteMonths, 71.25)
assert.equal(f.unusedFteMonths, 28.5)
assert.equal(f.runRateFte, 4.5)
assert.equal(f.cashImpact, null)
assert.equal(f.fte, f.recoveredFteMonths / 12)

// Ramp: Expected reaches target recovered capacity in month 6
assert.equal(f.series[1].capacity, 0.75)
assert.equal(f.series[2].capacity, 1.5)
assert.equal(f.series[3].capacity, 2.25)
assert.equal(f.series[4].capacity, 3)
assert.equal(f.series[5].capacity, 3.75)
assert.equal(f.series[6].capacity, 4.5)
assert.equal(f.series[12].capacity, 4.5)
assert.equal(f.series[1].gross, 1.25)
assert.equal(f.series[6].gross, 7.5)

function nearly(actual, expected, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} != ${expected}`)
}

// Presets at each horizon
const presetCases = [
  [conservative, 12, {cost:90000, value:63000, net:-27000, roi:-30, payback:null, fte:0.42, runRateFte:0.63}],
  [conservative, 24, {cost:150000, value:157500, net:7500, roi:5, payback:22, fte:0.525, runRateFte:0.63}],
  [conservative, 36, {cost:210000, value:252000, net:42000, roi:20, payback:22, fte:0.56, runRateFte:0.63}],
  [base, 12, {cost:90000, value:534375, net:444375, roi:493.75, payback:3, fte:3.5625, runRateFte:4.5}],
  [base, 24, {cost:150000, value:1209375, net:1059375, roi:706.25, payback:3, fte:4.03125, runRateFte:4.5}],
  [base, 36, {cost:210000, value:1884375, net:1674375, roi:797.3214285714286, payback:3, fte:4.1875, runRateFte:4.5}],
  [optimistic, 12, {cost:90000, value:1485000, net:1395000, roi:1550, payback:1, fte:9.9, runRateFte:10.8}],
  [optimistic, 24, {cost:150000, value:3105000, net:2955000, roi:1970, payback:1, fte:10.35, runRateFte:10.8}],
  [optimistic, 36, {cost:210000, value:4725000, net:4515000, roi:2150, payback:1, fte:10.5, runRateFte:10.8}]
]
for (const [inputs, months, expected] of presetCases) {
  const result = forecast(inputs, months)
  assert.equal(result.cost, expected.cost)
  assert.equal(result.value, expected.value)
  assert.equal(result.net, expected.net)
  nearly(result.roi, expected.roi)
  assert.equal(result.payback, expected.payback)
  nearly(result.fte, expected.fte)
  nearly(result.runRateFte, expected.runRateFte)
  assert.equal(result.cashImpact, null)
}

// Downside: Conservative at 12 months stays clearly negative
const down = forecast(conservative, 12)
assert.equal(down.net, -27000)
assert.equal(down.roi, -30)
assert.equal(down.payback, null)
nearly(down.grossFteMonths, 14.4)
nearly(down.recoveredFteMonths, 5.04)
nearly(down.unusedFteMonths, 9.36)

// Capture 10% on Expected, 12 months: barely negative; 24 months turns positive
const capture10 = forecast({...base, capture:10}, 12)
assert.equal(capture10.value, 89062.5)
assert.equal(capture10.net, -937.5)
nearly(capture10.roi, -1.0416666666666667)
assert.equal(capture10.payback, null)
nearly(capture10.fte, 0.59375)
const capture10y2 = forecast({...base, capture:10}, 24)
assert.equal(capture10y2.net, 51562.5)
assert.equal(capture10y2.payback, 13)

// Zero-cost case remains defined for comparison
const free = forecast({...base, price:0, setup:0}, 12)
assert.equal(free.cost, 0)
assert.equal(free.roi, null)
assert.equal(free.net, free.value)
assert.equal(free.cashImpact, null)

console.log('All model tests passed')
