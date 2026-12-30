const assert = require('node:assert/strict')
const forecast = require('./model')
const sensitivity = forecast.sensitivity

const base = {team:100, salary:150000, price:50, setup:30000, adoption:75, ramp:6, gain:10, capture:60}
const conservative = {team:100, salary:150000, price:50, setup:30000, adoption:45, ramp:9, gain:4, capture:35}
const optimistic = {team:100, salary:150000, price:50, setup:30000, adoption:90, ramp:3, gain:15, capture:80}

function nearly(actual, expected, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} != ${expected}`)
}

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

// Phase 1 identity with new assumptions disabled
assert.equal(f.fte, 3.5625)
assert.equal(f.recoveredFteMonths, 42.75)
assert.equal(f.grossFteMonths, 71.25)
assert.equal(f.unusedFteMonths, 28.5)
assert.equal(f.runRateFte, 4.5)
assert.equal(f.cashImpact, null)
assert.equal(f.cashSavings, null)
assert.equal(f.cashRoi, null)
assert.equal(f.cashPayback, null)
assert.equal(f.avoidedCosts, null)
assert.equal(f.fte, f.recoveredFteMonths / 12)
assert.equal(f.investment.setup, 30000)
assert.equal(f.investment.onboardExtra, 0)
assert.equal(f.investment.licences, 60000)
assert.equal(f.investment.usage, 0)
assert.equal(f.investment.total, 90000)

assert.equal(f.series[1].capacity, 0.75)
assert.equal(f.series[2].capacity, 1.5)
assert.equal(f.series[3].capacity, 2.25)
assert.equal(f.series[4].capacity, 3)
assert.equal(f.series[5].capacity, 3.75)
assert.equal(f.series[6].capacity, 4.5)
assert.equal(f.series[12].capacity, 4.5)
assert.equal(f.series[1].gross, 1.25)
assert.equal(f.series[6].gross, 7.5)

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
  assert.equal(result.cashSavings, null)
  assert.equal(result.avoidedCosts, null)
}

const down = forecast(conservative, 12)
assert.equal(down.net, -27000)
assert.equal(down.roi, -30)
assert.equal(down.payback, null)
nearly(down.grossFteMonths, 14.4)
nearly(down.recoveredFteMonths, 5.04)
nearly(down.unusedFteMonths, 9.36)

const capture10 = forecast({...base, capture:10}, 12)
assert.equal(capture10.value, 89062.5)
assert.equal(capture10.net, -937.5)
nearly(capture10.roi, -1.0416666666666667)
assert.equal(capture10.payback, null)
nearly(capture10.fte, 0.59375)
const capture10y2 = forecast({...base, capture:10}, 24)
assert.equal(capture10y2.net, 51562.5)
assert.equal(capture10y2.payback, 13)

const free = forecast({...base, price:0, setup:0}, 12)
assert.equal(free.cost, 0)
assert.equal(free.roi, null)
assert.equal(free.net, free.value)
assert.equal(free.cashImpact, null)

// Explicit zero remains a modelled cash estimate
const zeroCash = forecast({
  ...base, contractors:true, contractorSpend:0, reducibleFtes:2, contractorMonthlyCost:10000, contractorStart:1
}, 12)
assert.equal(zeroCash.cashSavings, 0)
assert.equal(zeroCash.netCashImpact, -90000)
assert.equal(zeroCash.cashRoi, -100)
assert.equal(zeroCash.cashPayback, null)

// Extra cash costs break out without charging onboarding twice
const extraCost = forecast({...base, usage:1000, onboardExtra:5000}, 12)
assert.equal(extraCost.investment.setup, 30000)
assert.equal(extraCost.investment.onboardExtra, 5000)
assert.equal(extraCost.investment.licences, 60000)
assert.equal(extraCost.investment.usage, 12000)
assert.equal(extraCost.cost, 107000)
assert.equal(extraCost.series[0].cost, 35000)
assert.equal(extraCost.value, f.value)

// Training and rework reduce usable capacity without changing gross time saved
const trained = forecast({...base, trainingFteMonths:6, rework:1}, 12)
assert.equal(trained.grossFteMonths, f.grossFteMonths)
assert.ok(trained.usableFteMonths < f.recoveredFteMonths)
assert.ok(trained.value < f.value)
assert.equal(trained.cashImpact, null)
nearly(trained.series[1].training, 1)
nearly(trained.series[1].reworkFte, 0.125)
assert.ok(trained.series[1].usable < trained.series[1].capacity)

// Contractor path: independent check with sufficient capacity
const contractorCheck = {
  ...base,
  contractors: true,
  contractorSpend: 10000,
  reducibleFtes: 1,
  contractorMonthlyCost: 10000,
  contractorStart: 4
}
const cash = forecast(contractorCheck, 12)
assert.equal(cash.cost, 90000)
assert.equal(cash.cashSavings, 90000)
assert.equal(cash.netCashImpact, 0)
assert.equal(cash.cashRoi, 0)
assert.equal(cash.cashPayback, 12)
assert.equal(cash.series[3].contractorSavings, 0)
assert.equal(cash.series[4].contractorSavings, 10000)
assert.equal(cash.avoidedCosts, null)
assert.equal(cash.value, f.value)

// Adding avoided hires must not increase cash ROI
const both = forecast({
  ...contractorCheck,
  hiring: true,
  plannedHires: 2,
  hireAnnualCost: 180000,
  hireStart: 6
}, 12)
assert.equal(both.cashSavings, 90000)
assert.equal(both.cashRoi, 0)
assert.equal(both.netCashImpact, 0)
assert.ok(both.avoidedCosts > 0)
assert.equal(both.cashRoi, cash.cashRoi)

// Hiring-only reports avoidance and leaves cash savings unestimated
const hireOnly = forecast({
  ...base, hiring:true, plannedHires:2, hireAnnualCost:180000, hireStart:7
}, 12)
assert.equal(hireOnly.cashSavings, null)
assert.equal(hireOnly.cashRoi, null)
assert.equal(hireOnly.cashImpact, null)
assert.equal(hireOnly.avoidedCosts, 2 * 180000 / 12 * 6)
assert.equal(hireOnly.series[6].hiresCovered, 0)
assert.equal(hireOnly.series[7].hiresCovered, 2)

// Competing claims: contractors take priority, hires use what remains
const compete = forecast({
  ...base,
  contractors: true,
  contractorSpend: 40000,
  reducibleFtes: 3,
  contractorMonthlyCost: 20000,
  contractorStart: 6,
  hiring: true,
  plannedHires: 3,
  hireAnnualCost: 180000,
  hireStart: 6
}, 12)
assert.equal(compete.series[6].usable, 4.5)
assert.equal(compete.series[6].contractorAllocated, 2)
assert.equal(compete.series[6].contractorSavings, 40000)
assert.equal(compete.series[6].hiresCovered, 2)
assert.equal(compete.series[6].hireShortfall, 1)
assert.equal(compete.allocation.warning, true)
assert.ok(compete.allocation.maxHireShortfall >= 1)
assert.ok(compete.series[6].unallocated < 1)

// Delayed starts leave earlier months at zero
const delayed = forecast({
  ...base,
  contractors: true,
  contractorSpend: 10000,
  reducibleFtes: 1,
  contractorMonthlyCost: 10000,
  contractorStart: 10,
  hiring: true,
  plannedHires: 1,
  hireAnnualCost: 120000,
  hireStart: 11
}, 12)
assert.equal(delayed.series[9].contractorSavings, 0)
assert.equal(delayed.series[10].contractorSavings, 10000)
assert.equal(delayed.cashSavings, 30000)
assert.equal(delayed.series[10].avoidedCosts, 0)
assert.equal(delayed.series[11].avoidedCosts, 10000)
assert.equal(delayed.avoidedCosts, 20000)

// Spend cap: monthly savings cannot exceed reducible contractor spend
const capped = forecast({
  ...base,
  contractors: true,
  contractorSpend: 15000,
  reducibleFtes: 5,
  contractorMonthlyCost: 20000,
  contractorStart: 6
}, 12)
assert.equal(capped.series[6].contractorSavings, 15000)
assert.ok(capped.series[6].contractorAllocated <= 0.75 + 1e-9)

// Zero investment: cash ROI is N/A when cash savings are modelled
const zeroInvest = forecast({
  ...contractorCheck, price: 0, setup: 0
}, 12)
assert.equal(zeroInvest.cost, 0)
assert.equal(zeroInvest.cashSavings, 90000)
assert.equal(zeroInvest.cashRoi, null)
assert.equal(zeroInvest.netCashImpact, 90000)

// Zero capture: usable capacity is zero, so modelled cash savings stay zero
const zeroCapture = forecast({...contractorCheck, capture: 0}, 12)
assert.equal(zeroCapture.usableFteMonths, 0)
assert.equal(zeroCapture.cashSavings, 0)
assert.equal(zeroCapture.cashRoi, -100)
assert.equal(zeroCapture.payback, null)

// Negative cash return when savings do not cover investment
const negativeCash = forecast({
  ...base,
  contractors: true,
  contractorSpend: 2000,
  reducibleFtes: 1,
  contractorMonthlyCost: 2000,
  contractorStart: 1
}, 12)
assert.ok(negativeCash.cashSavings < negativeCash.cost)
assert.ok(negativeCash.cashRoi < 0)
assert.equal(negativeCash.cashPayback, null)

// Cash payback is distinct from capacity break-even
assert.equal(cash.payback, 3)
assert.equal(cash.cashPayback, 12)
assert.notEqual(cash.cashPayback, cash.payback)

// Sensitivity: ±20%, bounds, and reported inputs
const sens = sensitivity(base, 12)
assert.equal(sens.length, 4)
const adoption = sens.find(row => row.key === 'adoption')
assert.equal(adoption.downside.input, 60)
assert.equal(adoption.upside.input, 90)
assert.equal(adoption.base.input, 75)
nearly(adoption.downside.net, forecast({...base, adoption:60}, 12).net)
const gain = sens.find(row => row.key === 'gain')
assert.equal(gain.downside.input, 8)
assert.equal(gain.upside.input, 12)
const capture = sens.find(row => row.key === 'capture')
assert.equal(capture.downside.input, 48)
assert.equal(capture.upside.input, 72)
const price = sens.find(row => row.key === 'price')
assert.equal(price.downside.input, 40)
assert.equal(price.upside.input, 60)
assert.equal(adoption.base.cashRoi, null)
assert.equal(adoption.base.avoidedCosts, null)

const high = sensitivity({...base, adoption:90, gain:30, capture:95, price:240}, 12)
assert.equal(high.find(row => row.key === 'adoption').upside.input, 100)
assert.equal(high.find(row => row.key === 'gain').upside.input, 30)
assert.equal(high.find(row => row.key === 'capture').upside.input, 100)
assert.equal(high.find(row => row.key === 'price').upside.input, 250)
const low = sensitivity({...base, adoption:0, gain:0, capture:0, price:0}, 12)
assert.equal(low.find(row => row.key === 'adoption').downside.input, 0)
assert.equal(low.find(row => row.key === 'price').downside.input, 0)

const cashSens = sensitivity(contractorCheck, 12)
assert.equal(cashSens.find(row => row.key === 'adoption').base.cashRoi, 0)

// All horizons keep cash and avoidance separate, and scale monthly flows
for (const months of [12, 24, 36]) {
  const horizonCash = forecast(contractorCheck, months)
  const monthsPaid = Math.max(0, months - 3)
  assert.equal(horizonCash.cashSavings, 10000 * monthsPaid)
  assert.equal(horizonCash.cost, 30000 + 100 * 50 * months)
  const horizonHire = forecast({...base, hiring:true, plannedHires:1, hireAnnualCost:120000, hireStart:7}, months)
  assert.equal(horizonHire.avoidedCosts, 10000 * Math.max(0, months - 6))
  assert.equal(horizonHire.cashSavings, null)
  const horizonBoth = forecast({
    ...contractorCheck, hiring:true, plannedHires:1, hireAnnualCost:120000, hireStart:7
  }, months)
  assert.equal(horizonBoth.cashRoi, horizonCash.cashRoi)
  assert.ok(horizonBoth.avoidedCosts >= horizonHire.avoidedCosts - 1e-9)
  const phase1 = forecast(base, months)
  assert.equal(phase1.cashImpact, null)
}

// Combined Custom 12-month case from the Phase 2 executive report
const combined = {
  ...base,
  contractors: true,
  contractorSpend: 40000,
  reducibleFtes: 2,
  contractorMonthlyCost: 20000,
  contractorStart: 4,
  hiring: true,
  plannedHires: 3,
  hireAnnualCost: 180000,
  hireStart: 7
}
const combo = forecast(combined, 12)
assert.equal(combo.cost, 90000)
nearly(combo.fte, 3.5625)
assert.equal(combo.cashSavings, 360000)
assert.equal(combo.avoidedCosts, 180000)
assert.equal(combo.netCashImpact, 270000)
assert.equal(combo.cashRoi, 300)
assert.equal(combo.cashPayback, 5)
assert.equal(combo.allocation.warning, true)
assert.equal(combo.allocation.firstAffectedMonth, 7)
assert.equal(combo.allocation.peakFteShortfall, 1)
assert.equal(combo.allocation.contractorShortfallFteMonths, 0)
assert.equal(combo.allocation.affectedBenefit, 'avoided hiring')
assert.equal(combo.allocation.requestedCashSavings, 360000)
assert.equal(combo.allocation.feasibleCashSavings, 360000)
assert.equal(combo.allocation.requestedAvoidedCosts, 270000)
assert.equal(combo.allocation.feasibleAvoidedCosts, 180000)
assert.equal(combo.series[4].usable, 3)
assert.equal(combo.series[4].contractorAllocated, 2)
assert.equal(combo.series[4].contractorSavings, 40000)
assert.equal(combo.series[6].hiresCovered, 0)
assert.equal(combo.series[7].usable, 4.5)
assert.equal(combo.series[7].contractorAllocated, 2)
assert.equal(combo.series[7].hiresCovered, 2)
assert.equal(combo.series[7].hireShortfall, 1)
assert.equal(combo.series[7].unallocated, 0.5)
assert.ok(combo.cashRoi === (combo.cashSavings - combo.cost) / combo.cost * 100)
assert.notEqual(combo.cashRoi, (combo.cashSavings + combo.avoidedCosts - combo.cost) / combo.cost * 100)

const feasiblePlan = forecast({...combined, plannedHires: 2}, 12)
assert.equal(feasiblePlan.allocation.warning, false)
assert.equal(feasiblePlan.cashSavings, 360000)
assert.equal(feasiblePlan.avoidedCosts, 180000)
assert.equal(feasiblePlan.cashRoi, 300)

const combo36 = forecast(combined, 36)
assert.equal(combo36.cashSavings, 40000 * 33)
assert.equal(combo36.series[7].hiresCovered, 2)
assert.ok(combo36.avoidedCosts < combo36.allocation.requestedAvoidedCosts)

console.log('All model tests passed')
