// Each month adds an equal share of the target user population.
// Returned value is priced recovered capacity, not cash savings.
function forecast({team, salary, price, setup, adoption, gain, ramp, capture}, months) {
  const series = [{cost: setup, value: 0, capacity: 0, gross: 0}]
  let payback = null
  let recoveredFteMonths = 0
  let grossFteMonths = 0
  for (let month = 1; month <= months; month++) {
    const active = team * adoption / 100 * Math.min(1, month / ramp)
    const gross = active * gain / 100
    const capacity = gross * capture / 100
    const cost = setup + team * price * month
    const value = series[month - 1].value + capacity * salary / 12
    series.push({cost, value, capacity, gross})
    recoveredFteMonths += capacity
    grossFteMonths += gross
    if (payback === null && value > 0 && value >= cost) payback = month
  }
  const {cost, value} = series[months]
  const net = value - cost
  const unusedFteMonths = grossFteMonths - recoveredFteMonths
  const runRateFte = team * adoption / 100 * gain / 100 * capture / 100
  return {
    series, cost, value, net, payback,
    roi: cost ? net / cost * 100 : null,
    fte: salary ? value / salary * 12 / months : 0,
    recoveredFteMonths,
    grossFteMonths,
    unusedFteMonths,
    runRateFte,
    cashImpact: null
  }
}
if (typeof module !== 'undefined') module.exports = forecast
