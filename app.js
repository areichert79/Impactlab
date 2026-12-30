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

function recommendedStep(f, inputs){
  if (f.allocation.warning) return 'Reduce the realization plan or raise usable recovered capacity. The current plan exceeds capacity in at least one month, so part of the claimed cash or hiring benefit is unsupported.'
  if (!f.cashSavingsModelled && !f.hiringModelled) return 'Keep treating the result as capacity only. Specify a contractor reduction or hiring plan, with finance evidence, before using this as a cash business case.'
  if (f.cashSavingsModelled && f.cashRoi !== null && f.cashRoi < 0) return 'Do not treat this as a cash-positive case. Recheck contractor spend, start month, capture, and cash investment with finance before any commitment.'
  if (f.cashSavingsModelled && f.cashRoi === 0) return 'Projected contractor savings only match cash investment over this horizon. Validate the contractor baseline and timing before relying on a break-even cash result.'
  if (f.hiringModelled && !f.cashSavingsModelled) return 'Hiring avoidance is not cash received. Confirm the hiring plan and start dates with finance, and model contractor or other cash savings separately if a cash ROI is required.'
  return 'Validate contractor spend, hiring plans, and measured adoption with finance and engineering leads before treating these projections as a commitment.'
}

function downsideNote(sens, f){
  const worst = sens.reduce((best, row) => row.downside.net < best.net ? {label:row.label, net:row.downside.net, input:row.downside.input} : best, {label:sens[0].label, net:sens[0].downside.net, input:sens[0].downside.input})
  let text = `The weakest one-factor downside is ${worst.label} at ${worst.input}, with projected net capacity value ${usd(worst.net)}.`
  if (f.cashSavingsModelled) {
    const cashWorst = sens.reduce((best, row) => {
      const roi = row.downside.cashRoi
      if (roi === null) return best
      return !best || roi < best.roi ? {label:row.label, roi, input:row.downside.input} : best
    }, null)
    if (cashWorst) text += ` The weakest projected cash ROI in that strip is ${signedPct(cashWorst.roi)} when ${cashWorst.label} is ${cashWorst.input}.`
  }
  return text
}

function executiveSummary(f, inputs, sens){
  const name = scenarioName()
  const cashLine = f.cashSavingsModelled
    ? `Projected cash savings are ${usd(f.cashSavings)}, net cash impact is ${usd(f.netCashImpact)}, and cash ROI is ${f.cost ? signedPct(f.cashRoi) : 'N/A'}. Cash payback is ${cashPaybackText(f, months).toLowerCase()}.`
    : 'Cash savings, cash ROI and cash payback are not estimated because contractor reduction has not been modelled.'
  const avoidLine = f.hiringModelled
    ? `Projected avoided hiring cost is ${usd(f.avoidedCosts)}. This is cost avoidance, not cash received, and it is excluded from cash ROI.`
    : 'Avoided future hiring cost is not estimated because no hiring plan is modelled.'
  const pinLine = pinned
    ? (() => {
        const p = forecast(pinned.inputs, months)
        return `Pinned ${pinned.name} for the same horizon shows net capacity value ${usd(p.net)} and capacity return ${p.roi===null?'N/A':signedPct(p.roi)}. ${p.cashSavingsModelled ? 'Pinned projected cash ROI is '+(p.cost?signedPct(p.cashRoi):'N/A')+'.' : 'Pinned cash impact remains not estimated.'}`
      })()
    : ''
  return `This ${months}-month projection for the ${name} scenario uses a cash investment of ${usd(f.cost)} and recovers an average of ${fte(f.fte)} usable FTE. Priced usable capacity is ${usd(f.value)}; net capacity value is ${usd(f.net)}. ${cashLine} ${avoidLine} Key assumptions: ${inputs.team} engineers, ${inputs.adoption}% adoption, ${inputs.gain}% of total working time saved, ${inputs.capture}% of saved time put to use, licence ${usd(inputs.price)} per seat, and fully loaded cost ${usd(inputs.salary)}. ${downsideNote(sens, f)} Recommended next step: ${recommendedStep(f, inputs)} ${pinLine}`.trim()
}

function fillReport(f, inputs, sens){
  const date = new Date().toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'})
  const rows = sens.map(row => `<tr><th>${row.label}</th><td>${row.downside.input}</td><td>${usd(row.downside.net)}</td><td>${row.base.input}</td><td>${usd(row.base.net)}</td><td>${row.upside.input}</td><td>${usd(row.upside.net)}</td></tr>`).join('')
  $('report').innerHTML = `<h1>ImpactLab executive report</h1>
    <div class="meta"><span>Scenario: ${scenarioName()}</span><span>Date: ${date}</span><span>Currency: USD</span><span>Horizon: ${months} months</span></div>
    <div class="grid4">
      <div class="box">Cash investment<strong>${usd(f.cost)}</strong></div>
      <div class="box">Usable recovered FTE<strong>${fte(f.fte)}</strong></div>
      <div class="box">Projected cash savings<strong>${cashText(f.cashSavings, f.cashSavingsModelled)}</strong></div>
      <div class="box">Avoided hiring cost<strong>${f.hiringModelled ? usd(f.avoidedCosts) : 'Not estimated'}</strong></div>
    </div>
    <h2>Capacity and cash</h2>
    <table><tbody>
      <tr><th>Net capacity value</th><td>${usd(f.net)}</td><th>Capacity return</th><td>${f.roi===null?'N/A':signedPct(f.roi)}</td></tr>
      <tr><th>Capacity break-even</th><td>${paybackText(f, months)}</td><th>Cash ROI</th><td>${roiText(f.cashRoi, f.cashSavingsModelled, f.cost)}</td></tr>
      <tr><th>Net cash impact</th><td>${f.cashSavingsModelled ? usd(f.netCashImpact) : 'Not estimated'}</td><th>Cash payback</th><td>${cashPaybackText(f, months)}</td></tr>
      <tr><th>Setup / extra onboarding</th><td>${usd(f.investment.setup)} / ${usd(f.investment.onboardExtra)}</td><th>Licences / usage</th><td>${usd(f.investment.licences)} / ${usd(f.investment.usage)}</td></tr>
    </tbody></table>
    <h2>Key assumptions</h2>
    <p>${inputs.team} engineers · fully loaded cost ${usd(inputs.salary)} · adoption ${inputs.adoption}% · ramp ${inputs.ramp} months · working time saved ${inputs.gain}% of total working time · capture ${inputs.capture}% · training ${inputs.trainingFteMonths} FTE-months · extra rework ${inputs.rework}% · usage ${usd(inputs.usage)} / month. Contractor plan: ${inputs.contractors ? 'modelled from month '+inputs.contractorStart : 'not modelled'}. Hiring plan: ${inputs.hiring ? inputs.plannedHires+' hires from month '+inputs.hireStart : 'not modelled'}.</p>
    ${pinned ? `<h2>Pinned comparison</h2><p>${pinned.name}: net capacity value ${usd(forecast(pinned.inputs, months).net)}, capacity return ${forecast(pinned.inputs, months).roi===null?'N/A':signedPct(forecast(pinned.inputs, months).roi)}.</p>` : ''}
    <h2>One-factor sensitivity (±20%, actual inputs shown)</h2>
    <table><thead><tr><th>Input</th><th>Down</th><th>Net capacity</th><th>Base</th><th>Net capacity</th><th>Up</th><th>Net capacity</th></tr></thead><tbody>${rows}</tbody></table>
    <h2>Executive summary</h2>
    <p>${executiveSummary(f, inputs, sens)}</p>
    <h2>Limitations</h2>
    <p class="limit">Fictional demo data. Capacity value is priced fully loaded time, not payroll savings. Cash savings appear only for a modelled contractor plan and are capped by contractor spend. Avoided hiring is cost avoidance. Unallocated capacity is not cash. No discounting, tax, inflation or revenue. Projections are not booked savings. Allocation priority: contractor reduction first, then fully covered hires.</p>`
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
    $('warning').hidden = false
    $('warning').textContent = `Realization plan exceeds usable capacity in ${f.allocation.monthsExceedingCapacity} month(s). Allocation priority: ${f.allocation.priority}. Contractor shortfall ${monthsLabel(f.allocation.contractorShortfallFteMonths)} FTE-months; hire shortfall up to ${f.allocation.maxHireShortfall} hire(s) in a month. Unallocated capacity is not counted as cash.`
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
