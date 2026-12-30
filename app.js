const $ = id => document.getElementById(id)
const usd = n => {
  const abs = Math.abs(n).toLocaleString('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0})
  return (n < 0 ? '−' : '') + abs
}
const signedPct = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US', {maximumFractionDigits:1}) + '%'
const short = n => {
  const abs = Math.abs(n)
  const body = abs < 10000
    ? abs.toLocaleString('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0})
    : '$' + Intl.NumberFormat('en-US', {notation:'compact', maximumFractionDigits:1}).format(abs)
  return (n < 0 ? '−' : '') + body
}
const fte = n => n.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})
const monthsLabel = n => n.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})
const fields = [
  ['team','Engineers',10,2000,1,String],
  ['salary','Fully loaded annual cost per engineer',50000,300000,1,usd],
  ['price','Monthly licence per seat',0,250,1,usd],
  ['setup','Onboarding budget',0,200000,1,usd],
  ['adoption','Target adoption',0,100,1,n=>n+'%'],
  ['ramp','Time to target',1,18,1,n=>n+' mo'],
  ['gain','Working time saved',0,30,1,n=>n+'%'],
  ['capture','Time put to use',0,100,1,n=>n+'%']
]
const extraFields = [
  ['usage','Monthly usage cost',0,100000,1,usd,'costExtras'],
  ['onboardExtra','Additional cash onboarding',0,200000,1,usd,'costExtras'],
  ['trainingFteMonths','Training load',0,24,0.1,n=>n+' FTE-mo','capacityExtras'],
  ['rework','Extra quality / rework time',0,20,0.1,n=>n+'% of total working time','capacityExtras'],
  ['contractorSpend','Current monthly contractor spend',0,500000,1,usd,'contractorFields'],
  ['reducibleFtes','Reducible contractor FTEs',0,200,0.1,n=>n+' FTE','contractorFields'],
  ['contractorMonthlyCost','Monthly cash cost per contractor FTE',0,50000,1,usd,'contractorFields'],
  ['contractorStart','First effective month',1,36,1,n=>'Month '+n,'contractorFields'],
  ['plannedHires','Planned hires',0,100,1,String,'hiringFields'],
  ['hireAnnualCost','Annual incremental cash cost per hire',0,400000,1,usd,'hiringFields'],
  ['hireStart','Planned start month',1,36,1,n=>'Month '+n,'hiringFields']
]
const allFields = fields.concat(extraFields)
const presets = [
  [100,150000,50,30000,45,9,4,35],
  [100,150000,50,30000,75,6,10,60],
  [100,150000,50,30000,90,3,15,80]
]
const presetNames = ['Conservative','Expected','Optimistic']
const advancedDefaults = {
  usage:0, onboardExtra:0, trainingFteMonths:0, rework:0,
  contractors:false, contractorSpend:40000, reducibleFtes:2, contractorMonthlyCost:20000, contractorStart:4,
  hiring:false, plannedHires:3, hireAnnualCost:180000, hireStart:7
}
let months = 12
let selected = 1
let pinned = null
const state = {}
const buttons = group => [...$(group).querySelectorAll('button')]

function fieldMeta(key){ return allFields.find(f => f[0]===key) }
function addControl(parent, [key,label,min,max,step]){
  $(parent).insertAdjacentHTML('beforeend',`<label>
    <span class="row">${label}<input class="typed" aria-label="${label}" type="number" id="${key}Num" min="${min}" max="${max}" step="${step}"></span>
    <input aria-label="${label} slider" type="range" id="${key}" min="${min}" max="${max}" step="${step}">
  </label>`)
  $(key).oninput = () => setField(key, $(key).value)
  $(key+'Num').oninput = () => setField(key, $(key+'Num').value, true)
  $(key+'Num').onchange = () => setField(key, $(key+'Num').value)
}
fields.forEach((field,i)=>{
  if(i===0 || i===4) $('controls').insertAdjacentHTML('beforeend','<h3>'+(i?'Rollout & productivity':'Team & costs')+'</h3>')
  addControl('controls', field)
})
$('controls').insertAdjacentHTML('beforeend','<p class="hint">Working time saved is a share of total working time, not coding time only.</p>')
extraFields.forEach(field => addControl(field[6], field))

function clamp(key, raw){
  const field = fieldMeta(key)
  const n = Number(raw)
  if (!Number.isFinite(n)) return state[key]
  return Math.min(field[3], Math.max(field[2], n))
}
function setField(key, raw, typing){
  const field = fieldMeta(key)
  const n = Number(raw)
  if (typing) {
    if (!Number.isFinite(n) || n < field[2] || n > field[3]) return
    state[key] = n
    $(key).value = n
    render()
    return
  }
  const next = clamp(key, raw)
  if (!Number.isFinite(next)) return
  state[key] = next
  $(key+'Num').value = next
  $(key).value = next
  render()
}
function advancedAtDefaults(){
  return Object.keys(advancedDefaults).every(key => state[key] === advancedDefaults[key])
}
function matchingPreset(){
  if (!advancedAtDefaults()) return -1
  return presets.findIndex(p => fields.every(([key],j) => p[j] === state[key]))
}
function applyAdvancedDefaults(){
  Object.assign(state, advancedDefaults)
  $('contractors').checked = false
  $('hiring').checked = false
}
function loadPreset(i){
  selected = i
  fields.forEach(([key],j) => { state[key] = presets[i][j] })
  applyAdvancedDefaults()
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur()
  render()
}
function readInputs(){
  const inputs = {}
  allFields.forEach(([key]) => inputs[key] = state[key])
  inputs.contractors = state.contractors
  inputs.hiring = state.hiring
  return inputs
}
function paybackText(f, horizon){
  if (f.cost === 0) return 'No cost'
  return f.payback ? 'Month '+f.payback+' within '+horizon+' months' : 'Not reached within '+horizon+' months'
}
function paybackShort(f, horizon){
  if (f.cost === 0) return 'No cost'
  return f.payback ? 'Month '+f.payback : 'Not within '+horizon+' mo'
}
function cashPaybackText(f, horizon){
  if (!f.cashSavingsModelled) return 'Not estimated'
  if (f.cost === 0) return 'N/A'
  return f.cashPayback ? 'Month '+f.cashPayback+' within '+horizon+' months' : 'Not reached within horizon'
}
function cashPaybackShort(f){
  if (!f.cashSavingsModelled) return 'Not estimated'
  if (f.cost === 0) return 'N/A'
  return f.cashPayback ? 'Month '+f.cashPayback : 'Not reached within horizon'
}
function cashText(value, modelled){
  return modelled ? usd(value) : 'Not estimated'
}
function roiText(value, modelled, investment){
  if (!modelled) return 'Not estimated'
  if (!investment) return 'N/A'
  return signedPct(value)
}
function scenarioName(){
  const match = matchingPreset()
  return match>=0 ? presetNames[match] : 'Custom'
}
function snapshotName(inputs){
  const coreMatch = presets.findIndex(p => fields.every(([key],j) => p[j] === inputs[key]))
  const advancedMatch = Object.keys(advancedDefaults).every(key => inputs[key] === advancedDefaults[key])
  return coreMatch>=0 && advancedMatch ? presetNames[coreMatch] : 'Custom'
}

buttons('presets').forEach((button,i)=>{ if(i<3) button.onclick=()=>loadPreset(i) })
buttons('period').forEach((button,i)=>button.onclick=()=>{months=12*(i+1);render()})
$('reset').onclick=()=>loadPreset(selected)
$('method').onclick=()=>document.querySelector('dialog').showModal()
$('printBtn').onclick=()=>window.print()
$('contractors').onchange=()=>{ state.contractors = $('contractors').checked; render() }
$('hiring').onchange=()=>{ state.hiring = $('hiring').checked; render() }
$('pin').onclick=()=>{
  pinned = {inputs: {...readInputs()}, name: snapshotName(readInputs())}
  render()
}
$('clearPin').onclick=()=>{ pinned = null; render() }

function nearlyEqual(a, b){
  return Math.abs(a - b) <= 1e-9
}
function formatInput(key, value){
  if (key === 'price') return usd(value)
  if (key === 'adoption' || key === 'gain' || key === 'capture') return value + '%'
  return String(value)
}
function sensitivityView(sens, f){
  const cash = f.cashSavingsModelled
  const metric = cash ? 'Cash ROI' : 'Net capacity value'
  const unit = cash ? '%' : 'USD'
  const read = pack => cash ? pack.cashRoi : pack.net
  const format = value => {
    if (cash) return value === null ? 'N/A' : signedPct(value)
    return usd(value)
  }
  const worse = row => {
    const low = read(row.downside)
    const high = read(row.upside)
    if (low === null && high === null) return {value:null, input:row.downside.input}
    if (high === null || (low !== null && low <= high + 1e-12)) return {value:low, input:row.downside.input}
    return {value:high, input:row.upside.input}
  }
  const rows = sens.map(row => {
    const pick = worse(row)
    return {
      key: row.key,
      label: row.label,
      low: row.downside.input,
      base: row.base.input,
      high: row.upside.input,
      down: pick.value,
      downInput: pick.input,
      mid: read(row.base),
      up: read(row.upside),
      lowValue: read(row.downside),
      highValue: read(row.upside)
    }
  })
  const ranked = rows.slice().sort((a, b) => {
    if (a.down === null && b.down === null) return 0
    if (a.down === null) return 1
    if (b.down === null) return -1
    return a.down - b.down || a.label.localeCompare(b.label)
  })
  const worst = ranked[0]
  const ties = worst && worst.down !== null
    ? ranked.filter(row => row.down !== null && nearlyEqual(row.down, worst.down))
    : []
  const flat = ranked.every(row => row.mid === null || (
    (row.lowValue === null || nearlyEqual(row.lowValue, row.mid)) &&
    (row.highValue === null || nearlyEqual(row.highValue, row.mid))
  ))
  const values = ranked.flatMap(row => [row.down, row.mid, row.lowValue, row.highValue]).filter(v => v !== null)
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values, 1)
  return {cash, metric, unit, format, ranked, ties, flat, min, max, worst}
}
function sensitivityNote(view, f){
  if (view.flat) {
    return `The ±20% strip is flat: every listed input leaves ${view.metric} unchanged at ${view.format(view.ranked[0].mid)}.`
  }
  const names = view.ties.map(row => `${row.label} at ${formatInput(row.key, row.downInput)}`).join('; ')
  const tieText = view.ties.length > 1 ? `Tied downside: ${names}.` : `Main downside: ${names}.`
  const move = view.worst.mid !== null && nearlyEqual(view.worst.down, view.worst.mid)
    ? ` That result matches the base ${view.metric} of ${view.format(view.worst.mid)}.`
    : ` Worse ${view.metric} is ${view.format(view.worst.down)} versus base ${view.format(view.worst.mid)}.`
  return `${tieText}${move}`
}
function capacityAction(f, inputs){
  if (!f.allocation.warning) {
    if (!f.cashSavingsModelled && !f.hiringModelled) return 'Keep this as a capacity case until a contractor or hiring plan is specified with finance evidence.'
    if (f.cashSavingsModelled && f.cashRoi !== null && f.cashRoi < 0) return 'Do not treat this as cash-positive. Recheck contractor spend, start month, capture and cash investment with finance.'
    if (f.cashSavingsModelled && f.cashRoi === 0) return 'Projected contractor savings only match cash investment. Validate the contractor baseline and timing before relying on cash break-even.'
    if (f.hiringModelled && !f.cashSavingsModelled) return 'Hiring avoidance is not cash received. Confirm the hiring plan with finance, and model contractor savings if a cash ROI is required.'
    return 'Validate contractor spend, hiring plans and measured adoption with finance and engineering leads before treating these projections as a commitment.'
  }
  const month = f.allocation.firstAffectedMonth
  const peak = fte(f.allocation.peakFteShortfall)
  const row = f.series[month]
  if (f.allocation.affectedBenefit === 'avoided hiring') {
    return `In month ${month}, ${row.hiresCovered} of ${inputs.plannedHires} planned hires are fully covered after contractors. Reduce planned hires to ${row.hiresCovered}, delay the hiring start, or raise usable capacity. Peak shortfall is ${peak} FTE.`
  }
  if (f.allocation.affectedBenefit === 'contractor savings') {
    return `In month ${month}, usable capacity covers ${fte(row.contractorAllocated)} of the requested contractor FTEs. Lower reducible contractor FTEs or monthly spend, delay the contractor start, or raise usable capacity. Peak shortfall is ${peak} FTE.`
  }
  return `In month ${month}, usable capacity cannot cover the requested contractor reduction and hiring plan. Cut the combined claim, delay a start month, or raise usable capacity. Peak shortfall is ${peak} FTE.`
}
function recommendedStep(f, inputs){
  return capacityAction(f, inputs)
}
function capacityStatus(f, inputs){
  if (!f.cashSavingsModelled && !f.hiringModelled) {
    return {
      kind: 'idle',
      symbol: '○',
      title: 'No realization plan',
      detail: 'Usable recovered capacity is unallocated. Cash savings, cash ROI and cash payback are not estimated.'
    }
  }
  if (!f.allocation.warning) {
    return {
      kind: 'ok',
      symbol: '✓',
      title: 'Capacity covers the requested plan',
      detail: 'Each month’s usable FTEs cover the requested contractor reduction and whole avoided hires. Headline benefits match the feasible projection.'
    }
  }
  const requestedCash = f.cashSavingsModelled ? usd(f.allocation.requestedCashSavings) : 'not estimated'
  const feasibleCash = f.cashSavingsModelled ? usd(f.cashSavings) : 'not estimated'
  const requestedAvoid = f.hiringModelled ? usd(f.allocation.requestedAvoidedCosts) : 'not estimated'
  const feasibleAvoid = f.hiringModelled ? usd(f.avoidedCosts) : 'not estimated'
  return {
    kind: 'warn',
    symbol: '⚠',
    title: `Capacity constrained from month ${f.allocation.firstAffectedMonth}`,
    detail: `Peak shortfall ${fte(f.allocation.peakFteShortfall)} FTE. Affected benefit: ${f.allocation.affectedBenefit}. Requested: cash ${requestedCash}, hiring ${requestedAvoid}. Feasible headline: cash ${feasibleCash}, hiring ${feasibleAvoid}. ${capacityAction(f, inputs)}`
  }
}
function reportHeadline(f){
  if (!f.cashSavingsModelled && !f.hiringModelled) {
    return `Hold cash decisions: impact is not estimated over ${months} months`
  }
  if (f.cashSavingsModelled && f.cashRoi !== null && f.cashRoi < 0) {
    return `Do not proceed on cash: projected net cash impact is ${usd(f.netCashImpact)}`
  }
  if (f.allocation.warning && f.cashSavingsModelled) {
    return `Cash case is supportable at ${usd(f.netCashImpact)} net; part of the requested plan is not feasible`
  }
  if (f.allocation.warning) {
    return `Hiring avoidance is only partly feasible; cash ROI is not estimated`
  }
  if (f.cashSavingsModelled && f.cashRoi === 0) {
    return `Cash savings match investment: net cash impact is ${usd(f.netCashImpact)}`
  }
  if (f.cashSavingsModelled) {
    return `Projected cash case: ${usd(f.netCashImpact)} net impact and ${f.cost ? signedPct(f.cashRoi) : 'N/A'} cash ROI`
  }
  return `Hiring avoidance is feasible; cash ROI remains not estimated`
}
function decisionPoints(f, inputs, view){
  const decision = !f.cashSavingsModelled
    ? `Decision: treat this ${months}-month case as capacity only. Cash investment is ${usd(f.cost)}; cash impact stays not estimated.`
    : f.cashRoi !== null && f.cashRoi < 0
      ? `Decision: the cash case does not recover the ${usd(f.cost)} investment. Net cash impact is ${usd(f.netCashImpact)}.`
      : `Decision: feasible contractor savings of ${usd(f.cashSavings)} produce ${usd(f.netCashImpact)} net cash impact and ${f.cost ? signedPct(f.cashRoi) : 'N/A'} cash ROI. Avoided hiring and capacity value stay outside that ROI.`
  const risk = f.allocation.warning
    ? `Key risk: from month ${f.allocation.firstAffectedMonth}, peak shortfall is ${fte(f.allocation.peakFteShortfall)} FTE and the affected benefit is ${f.allocation.affectedBenefit}. Headline figures already use the feasible allocation.`
    : `Key risk: ${sensitivityNote(view, f)}`
  const action = `Recommended action: ${capacityAction(f, inputs)}`
  return [decision, risk, action]
}
function executiveSummary(f, inputs, sens){
  const view = sensitivityView(sens, f)
  return decisionPoints(f, inputs, view).join(' ')
}
function lineChart({title, seriesA, seriesB, labelA, labelB, markerMonth, markerLabel, months}){
  const W = 720, H = 168, L = 62, R = 188, T = 16, B = 28
  const innerW = W - L - R, innerH = H - T - B
  const maxVal = Math.max(1, ...seriesA, ...seriesB)
  const step = 10 ** Math.floor(Math.log10(maxVal / 3 || 1))
  const top = Math.max(step, Math.ceil(maxVal / 3 / step) * step * 3)
  const x = i => L + innerW * i / months
  const y = n => T + innerH - innerH * n / top
  const pts = series => series.map((n, i) => x(i) + ',' + y(n)).join(' ')
  let svg = `<svg class="report-chart" role="img" aria-label="${title}" viewBox="0 0 ${W} ${H}" width="100%" height="168">`
  svg += `<text x="${L}" y="12" font-size="11" font-weight="700" fill="#122033">${title}</text>`
  for (let i = 0; i <= 3; i++) {
    const n = top * i / 3
    svg += `<path d="M${L} ${y(n)} H${L + innerW}" stroke="#c5ced9" stroke-dasharray="3 3"/>`
  }
  const ticks = months <= 12 ? [0, 3, 6, 9, 12].filter(m => m <= months) : [0, Math.round(months/3), Math.round(2*months/3), months]
  ticks.forEach(m => {
    svg += `<text x="${x(m)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#122033">${m ? 'M' + m : 'Start'}</text>`
  })
  if (markerMonth) {
    svg += `<path d="M${x(markerMonth)} ${T} V${T + innerH}" stroke="#122033" stroke-dasharray="2 3"/>`
    svg += `<text x="${Math.min(x(markerMonth) + 4, L + innerW - 8)}" y="${T + 12}" font-size="10" fill="#122033">${markerLabel}</text>`
  }
  svg += `<polyline points="${pts(seriesB)}" fill="none" stroke="#122033" stroke-width="2" stroke-dasharray="5 3"/>`
  svg += `<polyline points="${pts(seriesA)}" fill="none" stroke="#0f766e" stroke-width="2.4"/>`
  const last = months
  svg += `<text x="${L + innerW + 8}" y="${y(seriesA[last]) + 4}" font-size="10" fill="#0f766e">${labelA} ${usd(seriesA[last])}</text>`
  svg += `<text x="${L + innerW + 8}" y="${y(seriesB[last]) + 16}" font-size="10" fill="#122033">${labelB} ${usd(seriesB[last])}</text>`
  for (let i = 0; i <= 3; i++) {
    const n = top * i / 3
    svg += `<text x="${L - 6}" y="${y(n) + 3}" text-anchor="end" font-size="10" fill="#122033">${short(n)}</text>`
  }
  svg += `</svg>`
  return svg
}
function reportChart(f){
  if (f.cashSavingsModelled) {
    return lineChart({
      title: 'Cumulative cash investment vs projected cash savings (USD)',
      seriesA: f.series.map(d => d.cumContractorSavings),
      seriesB: f.series.map(d => d.cost),
      labelA: 'Cash savings',
      labelB: 'Cash investment',
      markerMonth: f.cashPayback,
      markerLabel: f.cashPayback ? 'Cash payback M' + f.cashPayback : '',
      months
    })
  }
  return `<p class="note">Cash plan: Not estimated. Chart shows capacity value, not cash savings.</p>` + lineChart({
    title: 'Cumulative cash investment vs priced usable capacity (USD)',
    seriesA: f.series.map(d => d.value),
    seriesB: f.series.map(d => d.cost),
    labelA: 'Capacity value',
    labelB: 'Cash investment',
    markerMonth: f.payback,
    markerLabel: f.payback ? 'Capacity break-even M' + f.payback : '',
    months
  })
}
function sensitivityChart(view){
  const rows = view.ranked
  const rowH = 22
  const W = 720, L = 168, R = 132, T = 18
  const H = T + rows.length * rowH + 4
  const innerW = W - L - R
  const span = Math.max(1e-9, view.max - view.min)
  const x = v => L + innerW * ((v === null ? view.min : v) - view.min) / span
  let svg = `<svg class="report-chart" role="img" aria-label="${view.metric} sensitivity" viewBox="0 0 ${W} ${H}" width="100%" height="${H}">`
  svg += `<text x="0" y="12" font-size="11" font-weight="700" fill="#122033">${view.metric}: worse of low/high, ranked (${view.unit})</text>`
  rows.forEach((row, i) => {
    const y = T + i * rowH
    const tied = view.ties.length > 1 && row.down !== null && view.worst.down !== null && nearlyEqual(row.down, view.worst.down)
    svg += `<text x="0" y="${y + 14}" font-size="10" fill="#122033">${i + 1}. ${row.label}${tied ? ' · tie' : ''}</text>`
    svg += `<text x="${L}" y="${y + 9}" font-size="9" fill="#3d4a5c">Low ${formatInput(row.key, row.low)} · Base ${formatInput(row.key, row.base)} · High ${formatInput(row.key, row.high)}</text>`
    if (row.down !== null) {
      const x0 = x(Math.min(0, row.down))
      const x1 = x(Math.max(0, row.down))
      svg += `<rect x="${x0}" y="${y + 11}" width="${Math.max(2, x1 - x0)}" height="7" fill="#0f766e"/>`
    }
    svg += `<text x="${W - 4}" y="${y + 16}" text-anchor="end" font-size="10" fill="#122033">${view.format(row.down)}</text>`
  })
  svg += `</svg>`
  return svg
}
function fillReport(f, inputs, sens){
  const date = new Date().toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'})
  const view = sensitivityView(sens, f)
  const status = capacityStatus(f, inputs)
  const points = decisionPoints(f, inputs, view)
  const pin = pinned ? forecast(pinned.inputs, months) : null
  const cashBridge = f.cashSavingsModelled
    ? `<div class="bridge"><span>Gross contractor savings <b>${usd(f.cashSavings)}</b></span><span>− Cash investment <b>${usd(f.cost)}</b></span><span>= Net cash impact <b>${usd(f.netCashImpact)}</b></span><span>Cash ROI <b>${f.cost ? signedPct(f.cashRoi) : 'N/A'}</b> · avoided hiring and capacity value excluded</span></div>`
    : `<div class="bridge"><span>Cash savings, net cash impact, cash ROI and cash payback: <b>Not estimated</b></span><span>Cash investment <b>${usd(f.cost)}</b> is still shown.</span></div>`
  $('report').innerHTML = `<div class="rpt-head">
      <div><svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true"><path fill="#0f766e" d="M0 28 9 9h6L6 28zm10 0L22 3h6L16 28zm10 0 7-15 4 8-3 7z"/></svg><strong>ImpactLab</strong></div>
      <div class="fiction">Fictional demo data</div>
    </div>
    <h1>${reportHeadline(f)}</h1>
    <div class="meta"><span>Scenario: ${scenarioName()}</span><span>Date: ${date}</span><span>Currency: USD</span><span>Horizon: ${months} months</span></div>
    <div class="status ${status.kind}"><b>${status.symbol} ${status.title}</b><span>${status.detail}</span></div>
    <div class="kpis">
      <div><span>Cash investment</span><strong>${usd(f.cost)}</strong></div>
      <div><span>Projected net cash impact</span><strong>${f.cashSavingsModelled ? usd(f.netCashImpact) : 'Not estimated'}</strong></div>
      <div><span>Cash ROI</span><strong>${roiText(f.cashRoi, f.cashSavingsModelled, f.cost)}</strong></div>
      <div><span>Cash payback</span><strong>${f.cashSavingsModelled ? (f.cost === 0 ? 'N/A' : (f.cashPayback ? 'Month '+f.cashPayback : 'Not reached')) : 'Not estimated'}</strong></div>
    </div>
    ${cashBridge}
    <div class="split">
      <div><h2>Recovered capacity</h2><p>Usable FTE <b>${fte(f.fte)}</b> avg · <b>${fte(f.runRateFte)}</b> run-rate · value <b>${usd(f.value)}</b></p><p>Net capacity <b>${usd(f.net)}</b> · return <b>${f.roi===null?'N/A':signedPct(f.roi)}</b> · break-even <b>${f.payback ? 'M'+f.payback : (f.cost===0?'No cost':'Not reached')}</b></p></div>
      <div><h2>Avoided hiring</h2><p>${f.hiringModelled ? `Feasible <b>${usd(f.avoidedCosts)}</b> · requested <b>${usd(f.allocation.requestedAvoidedCosts)}</b>` : '<b>Not estimated</b>'}</p><p>${f.hiringModelled ? 'Fully covered hires only. Excluded from cash ROI.' : 'No hiring plan is modelled. Excluded from cash ROI.'}</p></div>
    </div>
    ${reportChart(f)}
    ${sensitivityChart(view)}
    <p class="note">${sensitivityNote(view, f)}</p>
    <ol class="points">${points.map(item => `<li>${item}</li>`).join('')}</ol>
    <p class="assume"><b>Assumptions.</b> ${inputs.team} engineers, fully loaded cost ${usd(inputs.salary)}, adoption ${inputs.adoption}%, ramp ${inputs.ramp} months, working time saved ${inputs.gain}% of total working time, capture ${inputs.capture}%, training ${inputs.trainingFteMonths} FTE-months, extra rework ${inputs.rework}%, usage ${usd(inputs.usage)} / month. Contractor plan: ${inputs.contractors ? 'spend '+usd(inputs.contractorSpend)+', '+inputs.reducibleFtes+' reducible FTE at '+usd(inputs.contractorMonthlyCost)+' from month '+inputs.contractorStart : 'not modelled'}. Hiring plan: ${inputs.hiring ? inputs.plannedHires+' hires at '+usd(inputs.hireAnnualCost)+' from month '+inputs.hireStart : 'not modelled'}.</p>
    ${pin ? `<p class="assume"><b>Pinned comparison.</b> ${pinned.name}: net capacity ${usd(pin.net)}, capacity return ${pin.roi===null?'N/A':signedPct(pin.roi)}, cash ROI ${roiText(pin.cashRoi, pin.cashSavingsModelled, pin.cost)}, cash impact ${pin.cashSavingsModelled ? usd(pin.netCashImpact) : 'Not estimated'}.</p>` : ''}
    <p class="limit"><b>Limitations.</b> Capacity value is priced fully loaded time, not payroll savings. Cash savings appear only for a modelled contractor plan and follow the feasible allocation, capped by contractor spend. Avoided hiring is cost avoidance. Unallocated capacity is not cash. No discounting, tax, inflation or revenue. Projections are not booked savings.</p>`
}

function render(){
  const inputs = readInputs()
  allFields.forEach(([key,,min,max,,format])=>{
    const n = inputs[key]
    const control = $(key)
    control.value = n
    control.style.setProperty('--pct',100*(n-min)/(max-min)+'%')
    control.setAttribute('aria-valuetext',format(n))
    if (document.activeElement !== $(key+'Num')) $(key+'Num').value = n
  })
  $('contractorFields').hidden = !state.contractors
  $('hiringFields').hidden = !state.hiring
  $('contractors').checked = state.contractors
  $('hiring').checked = state.hiring
  const match = matchingPreset()
  buttons('presets').forEach((b,i)=>b.setAttribute('aria-pressed', i<3 ? match===i : match<0))
  buttons('period').forEach((b,i)=>b.setAttribute('aria-pressed',months===12*(i+1)))
  $('custom').disabled = match>=0
  $('clearPin').hidden = !pinned
  $('pin').textContent = pinned ? 'Update pin' : 'Pin scenario'
  const f = forecast(inputs, months)
  const sens = forecast.sensitivity(inputs, months)
  $('live').textContent = months+' mo   ·   Net capacity '+short(f.net)+'   ·   Cash '+(f.cashSavingsModelled ? short(f.netCashImpact) : 'not estimated')
  $('caveat').innerHTML = f.cashSavingsModelled
    ? `Projected cash savings are modelled from the contractor plan. Capacity value remains priced engineering time, not payroll savings. Cash payback is separate from capacity break-even. Avoided hiring is reported as cost avoidance.`
    : `Cash impact is <b>Not estimated</b>. Recovered capacity is priced engineering time, not financial savings or payroll savings. Break-even is a capacity crossover within the chosen horizon, not cash payback.`
  if (f.allocation.warning) {
    const status = capacityStatus(f, inputs)
    $('warning').hidden = false
    $('warning').textContent = `${status.symbol} ${status.title}. ${status.detail}`
  } else {
    $('warning').hidden = true
    $('warning').textContent = ''
  }
  $('concepts').innerHTML = `
    <div class="concept"><span>Productivity gain</span><strong>${inputs.gain}%</strong><em>Share of total working time. Gross time saved ${monthsLabel(f.grossFteMonths)} FTE-months</em></div>
    <div class="concept"><span>Recovered capacity</span><strong>${fte(f.fte)} FTE</strong><em>Usable after training and rework. Run-rate ${fte(f.runRateFte)} FTE · unused ${monthsLabel(f.unusedFteMonths)} FTE-months</em></div>
    <div class="concept cash"><span>Projected cash savings</span><strong>${f.cashSavingsModelled ? short(f.cashSavings) : 'Not estimated'}</strong><em>${f.cashSavingsModelled ? 'Contractor reduction only. Not capacity value.' : 'No contractor plan is modelled. Hours are not treated as savings.'}</em></div>
    <div class="concept avoid"><span>Avoided future costs</span><strong>${f.hiringModelled ? short(f.avoidedCosts) : 'Not estimated'}</strong><em>${f.hiringModelled ? 'Fully covered hires only. Not included in cash ROI.' : 'No hiring plan is modelled.'}</em></div>`
  const cards = [
    ['Net capacity value', short(f.net), f.net],
    ['Capacity return', f.roi===null?'N/A':signedPct(f.roi), f.roi],
    ['Cash investment', short(f.cost)],
    ['Capacity break-even', paybackText(f, months)]
  ]
  $('metrics').innerHTML = cards.map(([title,value,sign])=>`<div class="tile ${sign<0?'negative':''}">${title}<strong>${value}</strong></div>`).join('')
  $('cashMetrics').innerHTML = [
    ['Projected cash savings', f.cashSavingsModelled ? short(f.cashSavings) : 'Not estimated', f.cashSavingsModelled ? f.cashSavings : 0],
    ['Net cash impact', f.cashSavingsModelled ? short(f.netCashImpact) : 'Not estimated', f.cashSavingsModelled ? f.netCashImpact : 0],
    ['Cash ROI', roiText(f.cashRoi, f.cashSavingsModelled, f.cost), f.cashSavingsModelled ? f.cashRoi : 0],
    ['Cash payback', cashPaybackText(f, months)]
  ].map(([title,value,sign])=>`<div class="tile ${sign<0?'negative':''}">${title}<strong>${value}</strong></div>`).join('')
  $('investment').innerHTML = `<div class="row"><h2>Cash investment breakdown</h2><p>Setup is charged once. Additional onboarding is separate cash. Usage and licences are monthly.</p></div>
    <table><thead><tr><th>Setup</th><th>Additional onboarding</th><th>Licences</th><th>Usage</th><th>Total cash investment</th></tr></thead>
    <tbody><tr><td>${usd(f.investment.setup)}</td><td>${usd(f.investment.onboardExtra)}</td><td>${usd(f.investment.licences)}</td><td>${usd(f.investment.usage)}</td><td>${usd(f.investment.total)}</td></tr></tbody></table>`
  const rows = [12,24,36].map(h => {
    const r = forecast(inputs, h)
    return `<tr class="${h===months?'on':''}"><th>${h} months</th><td>${short(r.net)}</td><td>${r.roi===null?'N/A':signedPct(r.roi)}</td><td>${short(r.cost)}</td><td>${paybackShort(r,h)}</td><td>${r.cashSavingsModelled?short(r.cashSavings):'Not estimated'}</td><td>${r.hiringModelled?short(r.avoidedCosts):'Not estimated'}</td></tr>`
  }).join('')
  $('horizons').innerHTML = `<div class="row"><h2>Horizons together</h2><p>A longer horizon is a longer accumulation, not a better rate of return.</p></div>
    <table><thead><tr><th>Horizon</th><th>Net capacity value</th><th>Capacity return</th><th>Cash investment</th><th>Capacity break-even</th><th>Projected cash savings</th><th>Avoided costs</th></tr></thead><tbody>${rows}</tbody></table>`
  if (pinned) {
    const p = forecast(pinned.inputs, months)
    $('compare').hidden = false
    $('compare').innerHTML = `<div class="row"><h2>Pinned comparison · ${months} months</h2><p>Pinned ${pinned.name} stays frozen while the live case changes.</p></div>
      <table><thead><tr><th></th><th>Pinned ${pinned.name}</th><th>Live ${scenarioName()}</th></tr></thead><tbody>
      <tr><th>Net capacity value</th><td>${short(p.net)}</td><td>${short(f.net)}</td></tr>
      <tr><th>Capacity return</th><td>${p.roi===null?'N/A':signedPct(p.roi)}</td><td>${f.roi===null?'N/A':signedPct(f.roi)}</td></tr>
      <tr><th>Cash investment</th><td>${short(p.cost)}</td><td>${short(f.cost)}</td></tr>
      <tr><th>Capacity break-even</th><td>${paybackShort(p, months)}</td><td>${paybackShort(f, months)}</td></tr>
      <tr><th>Recovered FTE</th><td>${fte(p.fte)}</td><td>${fte(f.fte)}</td></tr>
      <tr><th>Projected cash savings</th><td>${p.cashSavingsModelled?short(p.cashSavings):'Not estimated'}</td><td>${f.cashSavingsModelled?short(f.cashSavings):'Not estimated'}</td></tr>
      <tr><th>Cash ROI</th><td>${roiText(p.cashRoi, p.cashSavingsModelled, p.cost)}</td><td>${roiText(f.cashRoi, f.cashSavingsModelled, f.cost)}</td></tr>
      <tr><th>Avoided costs</th><td>${p.hiringModelled?short(p.avoidedCosts):'Not estimated'}</td><td>${f.hiringModelled?short(f.avoidedCosts):'Not estimated'}</td></tr>
      </tbody></table>`
  } else {
    $('compare').hidden = true
    $('compare').innerHTML = ''
  }
  const sensRows = sens.map(row => `<tr><th>${row.label}</th>
    <td>${row.downside.input}</td><td>${short(row.downside.net)}</td><td>${row.downside.cashRoi===null?'—':signedPct(row.downside.cashRoi)}</td><td>${row.downside.avoidedCosts===null?'—':short(row.downside.avoidedCosts)}</td>
    <td>${row.base.input}</td><td>${short(row.base.net)}</td><td>${row.base.cashRoi===null?'—':signedPct(row.base.cashRoi)}</td><td>${row.base.avoidedCosts===null?'—':short(row.base.avoidedCosts)}</td>
    <td>${row.upside.input}</td><td>${short(row.upside.net)}</td><td>${row.upside.cashRoi===null?'—':signedPct(row.upside.cashRoi)}</td><td>${row.upside.avoidedCosts===null?'—':short(row.upside.avoidedCosts)}</td></tr>`).join('')
  $('sensitivity').innerHTML = `<div class="row"><h2>Sensitivity · one input at a time</h2><p>Each input moves ±20% from the live case and is then clamped to its valid range. Figures are the actual inputs used. Live and pinned cases are unchanged.</p></div>
    <table><thead><tr><th>Input</th><th>Down</th><th>Net capacity</th><th>Cash ROI</th><th>Avoided</th><th>Base</th><th>Net capacity</th><th>Cash ROI</th><th>Avoided</th><th>Up</th><th>Net capacity</th><th>Cash ROI</th><th>Avoided</th></tr></thead><tbody>${sensRows}</tbody></table>`
  const valueText = usd(f.value)
  const costText = usd(f.cost)
  const gap = usd(Math.abs(f.net))
  let insight
  if (f.cost === 0) {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> of total working time saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Usable recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>. Priced usable capacity is <b>${valueText}</b>. No cash investment is modelled.`
  } else if (f.net < 0) {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> of total working time saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Usable recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>. Priced usable capacity of <b>${valueText}</b> falls short of the <b>${costText}</b> cash investment by <b>${gap}</b>. This is a capacity result, not cash savings.`
  } else {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> of total working time saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Usable recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>. Priced usable capacity of <b>${valueText}</b> ${f.net===0?'matches':'exceeds'} the <b>${costText}</b> cash investment${f.net===0?' exactly':' by <b>'+gap+'</b>'}. This is a capacity result, not cash savings.`
  }
  if (f.cashSavingsModelled) {
    insight += ` Projected cash savings are <b>${usd(f.cashSavings)}</b>; net cash impact is <b>${usd(f.netCashImpact)}</b>; cash ROI is <b>${f.cost?signedPct(f.cashRoi):'N/A'}</b>.`
  } else {
    insight += ` Cash impact is <b>not estimated</b>.`
  }
  if (f.hiringModelled) insight += ` Projected avoided hiring cost is <b>${usd(f.avoidedCosts)}</b>, reported separately from cash.`
  $('insight').innerHTML = insight
  $('summary').innerHTML = `<b>Executive summary.</b> ${executiveSummary(f, inputs, sens)}`
  fillReport(f, inputs, sens)
  chart(f)
}

function chart(f){
  const width = $('chart').clientWidth
  const height = width<450?210:268
  const bottom = height-29
  const max = Math.max(1, f.value, f.cost, f.cashSavingsModelled ? f.cashSavings : 0)
  const step = 10**Math.floor(Math.log10(max/4))
  const top = Math.ceil(max/4/step)*step*4
  const x = i => 61+(width-82)*i/months
  const y = n => bottom-(bottom-16)*n/top
  const points = key => f.series.map((d,i)=>x(i)+','+y(d[key])).join(' ')
  let svg = `<svg role="img" aria-label="Cumulative capacity value and cash investment over ${months} months" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" font-size="11" fill="#a0aec3">
  <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#55e5b9" stop-opacity=".24"/><stop offset="1" stop-color="#55e5b9" stop-opacity=".01"/></linearGradient></defs>`
  for(let i=0;i<=4;i++){
    const n = top*i/4
    svg += `<path d="M61 ${y(n)} H${x(months)}" stroke="#2b374b" stroke-dasharray="4 4"/><text x="53" y="${y(n)+4}" text-anchor="end">${short(n)}</text>`
  }
  const ticks = width<460?4:6
  for(let i=0;i<=ticks;i++){
    let m = months*i/ticks
    svg += `<text x="${x(m)}" y="${height-6}" text-anchor="middle">${m?'M'+m:'Start'}</text>`
  }
  if (f.payback) {
    svg += `<path d="M${x(f.payback)} 10 V${bottom}" stroke="#55e5b9" stroke-dasharray="3 4" opacity=".7"/>`
  }
  svg += `<polygon points="${points('value')} ${x(months)},${bottom}" fill="url(#fill)"/>
  <polyline points="${points('value')}" stroke="#55e5b9" stroke-width="3" fill="none"/>
  <polyline points="${points('cost')}" stroke="#b099ff" stroke-width="2.5" fill="none"/>`
  if (f.cashSavingsModelled) {
    svg += `<polyline points="${points('cumContractorSavings')}" stroke="#f0c36a" stroke-width="2" fill="none"/>`
  }
  svg += `<g id="cursor"></g></svg>`
  $('chart').innerHTML = svg
  function inspect(i){
    const d = f.series[i]
    $('cursor').innerHTML = `<path d="M${x(i)} 10 V${bottom}" stroke="#62718a" stroke-dasharray="3 4"/>
      <circle cx="${x(i)}" cy="${y(d.value)}" r="4" fill="#55e5b9"/>
      <circle cx="${x(i)}" cy="${y(d.cost)}" r="4" fill="#b099ff"/>`
    $('detail').innerHTML = `<span>Month ${i}</span><b>Capacity value ${usd(d.value)}</b><span>Cash cost ${usd(d.cost)}</span>${f.cashSavingsModelled?`<span>Cash savings ${usd(d.cumContractorSavings)}</span>`:''}${f.hiringModelled?`<span>Avoided ${usd(d.cumAvoidedCosts)}</span>`:''}`
  }
  $('chart').onpointermove = $('chart').onpointerdown = e => {
    const pos = e.clientX - $('chart').getBoundingClientRect().left
    inspect(Math.max(0, Math.min(months, Math.round((pos-61)*months/(width-82)))))
  }
  $('chart').onpointerleave = () => inspect(months)
  inspect(months)
}
let lastChartWidth = 0
new ResizeObserver(() => {
  const width = $('chart').clientWidth
  if (width && width !== lastChartWidth) {
    lastChartWidth = width
    render()
  }
}).observe($('chart'))
loadPreset(1)
