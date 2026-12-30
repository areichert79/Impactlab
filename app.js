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
  ['salary','Annual cost per engineer',50000,300000,1,usd],
  ['price','Monthly licence per seat',0,250,1,usd],
  ['setup','Onboarding budget',0,200000,1,usd],
  ['adoption','Target adoption',0,100,1,n=>n+'%'],
  ['ramp','Time to target',1,18,1,n=>n+' mo'],
  ['gain','Working time saved',0,30,1,n=>n+'%'],
  ['capture','Time put to use',0,100,1,n=>n+'%']
]
const presets = [
  [100,150000,50,30000,45,9,4,35],
  [100,150000,50,30000,75,6,10,60],
  [100,150000,50,30000,90,3,15,80]
]
const presetNames = ['Conservative','Expected','Optimistic']
let months = 12
let selected = 1
let pinned = null
const state = {}
const buttons = group => [...$(group).querySelectorAll('button')]
fields.forEach(([key,label,min,max,step],i)=>{
  if(i===0 || i===4) $('controls').insertAdjacentHTML('beforeend','<h3>'+(i?'Rollout & productivity':'Team & costs')+'</h3>')
  $('controls').insertAdjacentHTML('beforeend',`<label>
    <span class="row">${label}<input class="typed" aria-label="${label}" type="number" id="${key}Num" min="${min}" max="${max}" step="${step}"></span>
    <input aria-label="${label} slider" type="range" id="${key}" min="${min}" max="${max}" step="${step}">
  </label>`)
  $(key).oninput = () => setField(key, $(key).value)
  $(key+'Num').oninput = () => setField(key, $(key+'Num').value, true)
  $(key+'Num').onchange = () => setField(key, $(key+'Num').value)
})
function clamp(key, raw){
  const field = fields.find(f => f[0]===key)
  const min = field[2], max = field[3]
  const n = Number(raw)
  if (!Number.isFinite(n)) return state[key]
  return Math.min(max, Math.max(min, n))
}
function setField(key, raw, typing){
  const field = fields.find(f => f[0]===key)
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
function matchingPreset(){
  return presets.findIndex(p => fields.every(([key],j) => p[j] === state[key]))
}
function loadPreset(i){
  selected = i
  fields.forEach(([key],j) => { state[key] = presets[i][j] })
  render()
}
function readInputs(){
  const inputs = {}
  fields.forEach(([key]) => inputs[key] = state[key])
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
buttons('presets').forEach((button,i)=>{ if(i<3) button.onclick=()=>loadPreset(i) })
buttons('period').forEach((button,i)=>button.onclick=()=>{months=12*(i+1);render()})
$('reset').onclick=()=>loadPreset(selected)
$('method').onclick=()=>document.querySelector('dialog').showModal()
$('pin').onclick=()=>{
  const match = matchingPreset()
  pinned = {inputs: {...readInputs()}, name: match>=0 ? presetNames[match] : 'Custom'}
  render()
}
$('clearPin').onclick=()=>{ pinned = null; render() }

function render(){
  const inputs = readInputs()
  fields.forEach(([key,,min,max,,format])=>{
    const n = inputs[key]
    const control = $(key)
    control.value = n
    control.style.setProperty('--pct',100*(n-min)/(max-min)+'%')
    control.setAttribute('aria-valuetext',format(n))
    if (document.activeElement !== $(key+'Num')) $(key+'Num').value = n
  })
  const match = matchingPreset()
  buttons('presets').forEach((b,i)=>b.setAttribute('aria-pressed', i<3 ? match===i : match<0))
  buttons('period').forEach((b,i)=>b.setAttribute('aria-pressed',months===12*(i+1)))
  $('custom').disabled = match>=0
  $('clearPin').hidden = !pinned
  $('pin').textContent = pinned ? 'Update pin' : 'Pin scenario'
  const f = forecast(inputs, months)
  $('live').textContent = months+' mo   ·   Net capacity '+short(f.net)+'   ·   Capacity return '+(f.roi===null?'N/A':signedPct(f.roi))
  $('concepts').innerHTML = `
    <div class="concept"><span>Productivity gain</span><strong>${inputs.gain}%</strong><em>Gross time saved ${monthsLabel(f.grossFteMonths)} FTE-months</em></div>
    <div class="concept"><span>Recovered capacity</span><strong>${fte(f.fte)} FTE</strong><em>Run-rate ${fte(f.runRateFte)} FTE · unused ${monthsLabel(f.unusedFteMonths)} FTE-months</em></div>
    <div class="concept cash"><span>Cash impact</span><strong>Not estimated</strong><em>No realization path is selected. Hours are not treated as savings.</em></div>`
  const cards = [
    ['Net capacity value', short(f.net), f.net],
    ['Capacity return', f.roi===null?'N/A':signedPct(f.roi), f.roi],
    ['Cash investment', short(f.cost)],
    ['Capacity break-even', paybackText(f, months)]
  ]
  $('metrics').innerHTML = cards.map(([title,value,sign])=>`<div class="tile ${sign<0?'negative':''}">${title}<strong>${value}</strong></div>`).join('')
  const rows = [12,24,36].map(h => {
    const r = forecast(inputs, h)
    return `<tr class="${h===months?'on':''}"><th>${h} months</th><td>${short(r.net)}</td><td>${r.roi===null?'N/A':signedPct(r.roi)}</td><td>${short(r.cost)}</td><td>${paybackShort(r,h)}</td></tr>`
  }).join('')
  $('horizons').innerHTML = `<div class="row"><h2>Horizons together</h2><p>A longer horizon is a longer accumulation, not a better rate of return.</p></div>
    <table><thead><tr><th>Horizon</th><th>Net capacity value</th><th>Capacity return</th><th>Cash investment</th><th>Capacity break-even</th></tr></thead><tbody>${rows}</tbody></table>`
  if (pinned) {
    const p = forecast(pinned.inputs, months)
    $('compare').hidden = false
    $('compare').innerHTML = `<div class="row"><h2>Pinned comparison · ${months} months</h2><p>Pinned ${pinned.name} stays frozen while the live case changes.</p></div>
      <table><thead><tr><th></th><th>Pinned ${pinned.name}</th><th>Live ${match>=0?presetNames[match]:'Custom'}</th></tr></thead><tbody>
      <tr><th>Net capacity value</th><td>${short(p.net)}</td><td>${short(f.net)}</td></tr>
      <tr><th>Capacity return</th><td>${p.roi===null?'N/A':signedPct(p.roi)}</td><td>${f.roi===null?'N/A':signedPct(f.roi)}</td></tr>
      <tr><th>Cash investment</th><td>${short(p.cost)}</td><td>${short(f.cost)}</td></tr>
      <tr><th>Capacity break-even</th><td>${paybackShort(p, months)}</td><td>${paybackShort(f, months)}</td></tr>
      <tr><th>Recovered FTE</th><td>${fte(p.fte)}</td><td>${fte(f.fte)}</td></tr>
      <tr><th>Cash impact</th><td>Not estimated</td><td>Not estimated</td></tr>
      </tbody></table>`
  } else {
    $('compare').hidden = true
    $('compare').innerHTML = ''
  }
  const valueText = usd(f.value)
  const costText = usd(f.cost)
  const gap = usd(Math.abs(f.net))
  let insight
  if (f.cost === 0) {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>; unused saved time is <b>${monthsLabel(f.unusedFteMonths)} FTE-months</b>. Priced recovered capacity is <b>${valueText}</b>. No cash investment is modelled. Cash impact is <b>not estimated</b>.`
  } else if (f.net < 0) {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>; unused saved time is <b>${monthsLabel(f.unusedFteMonths)} FTE-months</b>. Priced recovered capacity of <b>${valueText}</b> falls short of the <b>${costText}</b> cash investment by <b>${gap}</b>. This is a capacity result, not cash savings. Cash impact is <b>not estimated</b>.`
  } else if (f.net === 0) {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>; unused saved time is <b>${monthsLabel(f.unusedFteMonths)} FTE-months</b>. Priced recovered capacity of <b>${valueText}</b> matches the <b>${costText}</b> cash investment exactly. This is a capacity result, not cash savings. Cash impact is <b>not estimated</b>.`
  } else {
    insight = `Over ${months} months, productivity gain of <b>${inputs.gain}%</b> saves <b>${monthsLabel(f.grossFteMonths)} FTE-months</b>. Recovered capacity averages <b>${fte(f.fte)} FTE</b> with a run-rate of <b>${fte(f.runRateFte)} FTE</b>; unused saved time is <b>${monthsLabel(f.unusedFteMonths)} FTE-months</b>. Priced recovered capacity of <b>${valueText}</b> exceeds the <b>${costText}</b> cash investment by <b>${gap}</b>. This is a capacity result, not cash savings. Cash impact is <b>not estimated</b>.`
  }
  $('insight').innerHTML = insight
  chart(f)
}

function chart(f){
  const width = $('chart').clientWidth
  const height = width<450?210:268
  const bottom = height-29
  const max = Math.max(1, f.value, f.cost)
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
  <polyline points="${points('cost')}" stroke="#b099ff" stroke-width="2.5" fill="none"/>
  <g id="cursor"></g></svg>`
  $('chart').innerHTML = svg
  function inspect(i){
    const d = f.series[i]
    $('cursor').innerHTML = `<path d="M${x(i)} 10 V${bottom}" stroke="#62718a" stroke-dasharray="3 4"/>
      <circle cx="${x(i)}" cy="${y(d.value)}" r="4" fill="#55e5b9"/>
      <circle cx="${x(i)}" cy="${y(d.cost)}" r="4" fill="#b099ff"/>`
    $('detail').innerHTML = `<span>Month ${i}</span><b>Capacity value ${usd(d.value)}</b><span>Cash cost ${usd(d.cost)}</span>`
  }
  $('chart').onpointermove = $('chart').onpointerdown = e => {
    const pos = e.clientX - $('chart').getBoundingClientRect().left
    inspect(Math.max(0, Math.min(months, Math.round((pos-61)*months/(width-82)))))
  }
  $('chart').onpointerleave = () => inspect(months)
  inspect(months)
}
new ResizeObserver(render).observe($('chart'))
loadPreset(1)
