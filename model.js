// Each month adds an equal share of the target user population.
function forecast({team, salary, price, setup, adoption, gain, ramp, capture}, months) {
  const series = [{cost: setup, value: 0}]
  let payback = null
  for (let month = 1; month <= months; month++) {
    const active = team * adoption / 100 * Math.min(1, month / ramp)
    const capacity = active * gain / 100 * capture / 100
    const cost = setup + team * price * month
    const value = series[month - 1].value + capacity * salary / 12
    series.push({cost, value, capacity})
    if (payback === null && value > 0 && value >= cost) payback = month
  }
  const {cost, value} = series[months]
  const net = value - cost
  return {series, cost, value, net, payback, roi: cost ? net / cost * 100 : null,
    fte: value / salary * 12 / months}
}
if (typeof module !== 'undefined') module.exports = forecast
