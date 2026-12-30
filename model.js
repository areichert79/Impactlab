// Each month adds an equal share of the target user population.
// Capacity value prices usable recovered time. Cash savings and avoided hiring
// are separate projections and are never added to capacity value.
const BOUNDS = {
  team: [10, 2000],
  salary: [50000, 300000],
  price: [0, 250],
  setup: [0, 200000],
  adoption: [0, 100],
  ramp: [1, 18],
  gain: [0, 30],
  capture: [0, 100]
}

const DEFAULTS = {
  usage: 0,
  onboardExtra: 0,
  trainingFteMonths: 0,
  rework: 0,
  contractors: false,
  contractorSpend: 0,
  reducibleFtes: 0,
  contractorMonthlyCost: 0,
  contractorStart: 1,
  hiring: false,
  plannedHires: 0,
  hireAnnualCost: 0,
  hireStart: 1
}

function num(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function clampValue(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function normalize(raw) {
  const inputs = raw || {}
  const ramp = Math.max(1, num(inputs.ramp, 1))
  return {
    team: num(inputs.team),
    salary: num(inputs.salary),
    price: num(inputs.price),
    setup: num(inputs.setup),
    adoption: num(inputs.adoption),
    gain: num(inputs.gain),
    ramp,
    capture: num(inputs.capture),
    usage: Math.max(0, num(inputs.usage, DEFAULTS.usage)),
    onboardExtra: Math.max(0, num(inputs.onboardExtra, DEFAULTS.onboardExtra)),
    trainingFteMonths: Math.max(0, num(inputs.trainingFteMonths, DEFAULTS.trainingFteMonths)),
    rework: Math.max(0, num(inputs.rework, DEFAULTS.rework)),
    contractors: Boolean(inputs.contractors),
    contractorSpend: Math.max(0, num(inputs.contractorSpend, DEFAULTS.contractorSpend)),
    reducibleFtes: Math.max(0, num(inputs.reducibleFtes, DEFAULTS.reducibleFtes)),
    contractorMonthlyCost: Math.max(0, num(inputs.contractorMonthlyCost, DEFAULTS.contractorMonthlyCost)),
    contractorStart: Math.max(1, Math.round(num(inputs.contractorStart, DEFAULTS.contractorStart))),
    hiring: Boolean(inputs.hiring),
    plannedHires: Math.max(0, Math.floor(num(inputs.plannedHires, DEFAULTS.plannedHires))),
    hireAnnualCost: Math.max(0, num(inputs.hireAnnualCost, DEFAULTS.hireAnnualCost)),
    hireStart: Math.max(1, Math.round(num(inputs.hireStart, DEFAULTS.hireStart)))
  }
}

function allocateMonth(p, month, usable) {
  let remaining = Math.max(0, usable)
  const contractorActive = p.contractors && month >= p.contractorStart
  const hiringActive = p.hiring && month >= p.hireStart
  const reducibleSpend = Math.min(
    p.contractorSpend,
    p.reducibleFtes * p.contractorMonthlyCost
  )
  const contractorClaimFte = contractorActive && p.contractorMonthlyCost > 0
    ? reducibleSpend / p.contractorMonthlyCost
    : 0
  const hireClaimFte = hiringActive ? p.plannedHires : 0

  const contractorAllocated = Math.min(remaining, contractorClaimFte)
  remaining -= contractorAllocated
  const contractorSavings = Math.min(
    contractorAllocated * p.contractorMonthlyCost,
    contractorActive ? p.contractorSpend : 0,
    contractorActive ? reducibleSpend : 0
  )
  const contractorShortfallFte = Math.max(0, contractorClaimFte - contractorAllocated)

  const hiresCovered = hiringActive ? Math.min(p.plannedHires, Math.floor(remaining + 1e-10)) : 0
  const hireAllocated = hiresCovered
  remaining -= hireAllocated
  const avoidedCosts = hiresCovered * p.hireAnnualCost / 12
  const hireShortfall = hiringActive ? Math.max(0, p.plannedHires - hiresCovered) : 0

  return {
    contractorClaimFte,
    hireClaimFte,
    contractorAllocated,
    hireAllocated,
    unallocated: remaining,
    contractorSavings,
    avoidedCosts,
    contractorShortfallFte,
    hireShortfall,
    hiresCovered,
    reducibleSpend,
    exceeds: contractorShortfallFte > 1e-9 || hireShortfall > 0
  }
}

function forecast(raw, months) {
  const p = normalize(raw)
  const cashSavingsModelled = p.contractors
  const hiringModelled = p.hiring
  const upfront = p.setup + p.onboardExtra
  const series = [{
    cost: upfront,
    value: 0,
    capacity: 0,
    gross: 0,
    usable: 0,
    training: 0,
    reworkFte: 0,
    licences: 0,
    usage: 0,
    contractorSavings: 0,
    avoidedCosts: 0,
    cumContractorSavings: 0,
    cumAvoidedCosts: 0,
    contractorAllocated: 0,
    hireAllocated: 0,
    unallocated: 0,
    contractorShortfallFte: 0,
    hireShortfall: 0
  }]

  let payback = null
  let cashPayback = null
  let recoveredFteMonths = 0
  let usableFteMonths = 0
  let grossFteMonths = 0
  let trainingFteMonthsUsed = 0
  let reworkFteMonths = 0
  let cashSavings = 0
  let avoidedCosts = 0
  let contractorShortfallFteMonths = 0
  let hireShortfallMonths = 0
  let monthsExceedingCapacity = 0
  let maxHireShortfall = 0
  let firstAffectedMonth = null
  let peakFteShortfall = 0
  let peakContractorShortfallFte = 0
  let requestedCashSavings = 0
  let requestedAvoidedCosts = 0

  for (let month = 1; month <= months; month++) {
    const active = p.team * p.adoption / 100 * Math.min(1, month / p.ramp)
    const gross = active * p.gain / 100
    const capacity = gross * p.capture / 100
    const training = month <= p.ramp ? p.trainingFteMonths / p.ramp : 0
    const reworkFte = active * p.rework / 100
    const usable = Math.max(0, capacity - training - reworkFte)
    const licences = p.team * p.price * month
    const usage = p.usage * month
    const cost = upfront + licences + usage
    const value = series[month - 1].value + usable * p.salary / 12
    const allocated = allocateMonth(p, month, usable)
    cashSavings += allocated.contractorSavings
    avoidedCosts += allocated.avoidedCosts
    contractorShortfallFteMonths += allocated.contractorShortfallFte
    hireShortfallMonths += allocated.hireShortfall
    if (allocated.exceeds) {
      monthsExceedingCapacity += 1
      if (firstAffectedMonth === null) firstAffectedMonth = month
    }
    maxHireShortfall = Math.max(maxHireShortfall, allocated.hireShortfall)
    peakContractorShortfallFte = Math.max(peakContractorShortfallFte, allocated.contractorShortfallFte)
    peakFteShortfall = Math.max(peakFteShortfall, allocated.contractorShortfallFte + allocated.hireShortfall)
    if (p.contractors && month >= p.contractorStart) {
      requestedCashSavings += allocated.reducibleSpend
    }
    if (p.hiring && month >= p.hireStart) {
      requestedAvoidedCosts += p.plannedHires * p.hireAnnualCost / 12
    }
    series.push({
      cost,
      value,
      capacity,
      gross,
      usable,
      training,
      reworkFte,
      licences,
      usage,
      contractorSavings: allocated.contractorSavings,
      avoidedCosts: allocated.avoidedCosts,
      cumContractorSavings: cashSavings,
      cumAvoidedCosts: avoidedCosts,
      contractorAllocated: allocated.contractorAllocated,
      hireAllocated: allocated.hireAllocated,
      unallocated: allocated.unallocated,
      contractorShortfallFte: allocated.contractorShortfallFte,
      hireShortfall: allocated.hireShortfall,
      hiresCovered: allocated.hiresCovered
    })
    recoveredFteMonths += capacity
    usableFteMonths += usable
    grossFteMonths += gross
    trainingFteMonthsUsed += training
    reworkFteMonths += reworkFte
    if (payback === null && value > 0 && value >= cost) payback = month
    if (cashSavingsModelled && cashPayback === null && cost > 0 && cashSavings >= cost) cashPayback = month
  }

  const {cost, value} = series[months]
  const net = value - cost
  const unusedFteMonths = grossFteMonths - recoveredFteMonths
  const steadyActive = p.team * p.adoption / 100
  const runRateRecovered = steadyActive * p.gain / 100 * p.capture / 100
  const runRateFte = Math.max(0, runRateRecovered - steadyActive * p.rework / 100)
  const netCashImpact = cashSavingsModelled ? cashSavings - cost : null
  const cashRoi = !cashSavingsModelled ? null : (cost ? netCashImpact / cost * 100 : null)
  const licenceTotal = p.team * p.price * months
  const usageTotal = p.usage * months

  return {
    series,
    cost,
    value,
    net,
    payback,
    roi: cost ? net / cost * 100 : null,
    fte: p.salary ? usableFteMonths / months : 0,
    recoveredFte: recoveredFteMonths / months,
    recoveredFteMonths,
    usableFteMonths,
    grossFteMonths,
    unusedFteMonths,
    trainingFteMonthsUsed,
    reworkFteMonths,
    runRateFte,
    runRateRecovered,
    cashImpact: netCashImpact,
    cashSavingsModelled,
    hiringModelled,
    cashSavings: cashSavingsModelled ? cashSavings : null,
    netCashImpact,
    cashRoi: cashSavingsModelled ? cashRoi : null,
    cashPayback: cashSavingsModelled ? cashPayback : null,
    avoidedCosts: hiringModelled ? avoidedCosts : null,
    investment: {
      setup: p.setup,
      onboardExtra: p.onboardExtra,
      licences: licenceTotal,
      usage: usageTotal,
      total: cost
    },
    allocation: {
      priority: 'contractor reduction first, then avoided hires',
      warning: monthsExceedingCapacity > 0,
      monthsExceedingCapacity,
      contractorShortfallFteMonths,
      hireShortfallMonths,
      maxHireShortfall,
      firstAffectedMonth,
      peakFteShortfall,
      peakContractorShortfallFte,
      requestedCashSavings: cashSavingsModelled ? requestedCashSavings : null,
      requestedAvoidedCosts: hiringModelled ? requestedAvoidedCosts : null,
      feasibleCashSavings: cashSavingsModelled ? cashSavings : null,
      feasibleAvoidedCosts: hiringModelled ? avoidedCosts : null,
      affectedBenefit: monthsExceedingCapacity === 0
        ? null
        : (contractorShortfallFteMonths > 1e-9 && hireShortfallMonths > 0
          ? 'contractor savings and avoided hiring'
          : contractorShortfallFteMonths > 1e-9
            ? 'contractor savings'
            : 'avoided hiring'),
      unallocatedFteMonths: series.slice(1).reduce((sum, row) => sum + row.unallocated, 0)
    },
    inputs: p
  }
}

function sensitivity(raw, months) {
  const inputs = normalize(raw)
  const factors = [
    ['adoption', 'Target adoption'],
    ['gain', 'Working time saved'],
    ['capture', 'Time put to use'],
    ['price', 'Monthly licence per seat']
  ]
  const base = forecast(inputs, months)
  return factors.map(([key, label]) => {
    const [min, max] = BOUNDS[key]
    const current = inputs[key]
    const downInput = clampValue(current * 0.8, min, max)
    const upInput = clampValue(current * 1.2, min, max)
    const pack = (value) => {
      const result = forecast({...inputs, [key]: value}, months)
      return {
        input: value,
        net: result.net,
        cashRoi: result.cashSavingsModelled ? result.cashRoi : null,
        avoidedCosts: result.hiringModelled ? result.avoidedCosts : null,
        cashSavingsModelled: result.cashSavingsModelled,
        hiringModelled: result.hiringModelled
      }
    }
    return {
      key,
      label,
      current,
      downside: pack(downInput),
      base: pack(current),
      upside: pack(upInput)
    }
  })
}

forecast.sensitivity = sensitivity
forecast.BOUNDS = BOUNDS
forecast.DEFAULTS = DEFAULTS
forecast.normalize = normalize

if (typeof module !== 'undefined') module.exports = forecast
