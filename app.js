const $ = id => document.getElementById(id)
const usd = n => n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const short = n => (n<0?'−':'')+'$'+Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(Math.abs(n))
const fields = [
  ['team','Engineers',10,2000,10,String],
  ['salary','Annual cost per engineer',50000,300000,5000,usd],
  ['price','Monthly licence per seat',0,250,5,usd],
  ['setup','Onboarding budget',0,200000,1000,usd],
  ['adoption','Target adoption',0,100,5,n=>n+'%'],
  ['ramp','Time to target',1,18,1,n=>n+' mo'],
  ['gain','Working time saved',0,30,1,n=>n+'%'],
  ['capture','Time put to use',0,100,5,n=>n+'%']
]
const presets = [
  [100,150000,50,30000,45,9,4,35],
  [100,150000,50,30000,75,6,10,60],
  [100,150000,50,30000,90,3,15,80]
]
let months = 12
let selected = 1
const buttons = group => [...$(group).children]
fields.forEach(([key,label,min,max,step],i)=>{
  if(i===0 || i===4) $('controls').insertAdjacentHTML('beforeend','<h3>'+(i?'Rollout & productivity':'Team & costs')+'</h3>')
  $('controls').insertAdjacentHTML('beforeend',`<label><span class="row">${label}<output id="${key}Out"></output></span><input aria-label="${label}" type="range" id="${key}" min="${min}" max="${max}" step="${step}"></label>`)
  $(key).oninput=render
})
function loadPreset(i){
  selected=i
  fields.forEach(([key],j)=>$(key).value=presets[i][j])
  render()
}
buttons('presets').forEach((button,i)=>button.onclick=()=>loadPreset(i))
buttons('period').forEach((button,i)=>button.onclick=()=>{months=12*(i+1);render()})
$('reset').onclick=()=>loadPreset(selected)
$('method').onclick=()=>document.querySelector('dialog').showModal()

function render(){
  const inputs={}
  fields.forEach(([key,,min,max,,format])=>{
    const control=$(key)
    const n=inputs[key]=Number(control.value)
    control.style.setProperty('--pct',100*(n-min)/(max-min)+'%')
    control.setAttribute('aria-valuetext',format(n))
    $(key+'Out').textContent=format(n)
  })
  buttons('presets').forEach((b,i)=>b.setAttribute('aria-pressed',presets[i].every((n,j)=>n===Object.values(inputs)[j])))
  buttons('period').forEach((b,i)=>b.setAttribute('aria-pressed',months===12*(i+1)))
  const f=forecast(inputs,months)
  $("live").textContent=months+" mo   ·   Net "+short(f.net)+"   ·   ROI "+(f.roi===null?"N/A":f.roi.toFixed(1)+"%")
  const cards=[
    ['Net value',short(f.net),f.net],
    ['ROI',f.roi===null?'N/A':f.roi.toLocaleString('en-US',{maximumFractionDigits:1})+'%',f.roi],
    ['Investment',short(f.cost)],
    ['Break-even',f.cost===0?'No cost':f.payback?'Month '+f.payback:'Not reached']
  ]
  $('metrics').innerHTML=cards.map(([title,value,sign])=>`<div class="tile ${sign<0?'negative':''}">${title}<strong>${value}</strong></div>`).join('')
  $('insight').innerHTML=`Over ${months} months, the team recovers an average of <b>${f.fte.toFixed(2)} FTE</b> in usable capacity. Its estimated value of <b>${usd(f.value)}</b> ${f.net<0?'falls short of':'covers'} the ${usd(f.cost)} investment${f.net===0?' exactly':' by '+usd(Math.abs(f.net))}.`
  chart(f)
}

function chart(f){
  const width=$('chart').clientWidth
  const height=width<450?210:268
  const bottom=height-29
  const max=Math.max(1,f.value,f.cost)
  const step=10**Math.floor(Math.log10(max/4))
  const top=Math.ceil(max/4/step)*step*4
  const x=i=>61+(width-82)*i/months
  const y=n=>bottom-(bottom-16)*n/top
  const points=key=>f.series.map((d,i)=>x(i)+','+y(d[key])).join(' ')
  let svg=`<svg role="img" aria-label="Cumulative capacity value and investment over ${months} months" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" font-size="11" fill="#a0aec3">
  <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#55e5b9" stop-opacity=".24"/><stop offset="1" stop-color="#55e5b9" stop-opacity=".01"/></linearGradient></defs>`
  for(let i=0;i<=4;i++){
    const n=top*i/4
    svg+=`<path d="M61 ${y(n)} H${x(months)}" stroke="#2b374b" stroke-dasharray="4 4"/><text x="53" y="${y(n)+4}" text-anchor="end">${short(n)}</text>`
  }
  const ticks=width<460?4:6
  for(let i=0;i<=ticks;i++){
    let m=months*i/ticks
    svg+=`<text x="${x(m)}" y="${height-6}" text-anchor="middle">${m?'M'+m:'Start'}</text>`
  }
  svg+=`<polygon points="${points('value')} ${x(months)},${bottom}" fill="url(#fill)"/>
  <polyline points="${points('value')}" stroke="#55e5b9" stroke-width="3" fill="none"/>
  <polyline points="${points('cost')}" stroke="#b099ff" stroke-width="2.5" fill="none"/>
  <g id="cursor"></g></svg>`
  $('chart').innerHTML=svg
  function inspect(i){
    const d=f.series[i]
    $('cursor').innerHTML=`<path d="M${x(i)} 10 V${bottom}" stroke="#62718a" stroke-dasharray="3 4"/>
      <circle cx="${x(i)}" cy="${y(d.value)}" r="4" fill="#55e5b9"/>
      <circle cx="${x(i)}" cy="${y(d.cost)}" r="4" fill="#b099ff"/>`
    $('detail').innerHTML=`<span>Month ${i}</span><b>Value ${usd(d.value)}</b><span>Cost ${usd(d.cost)}</span>`
  }
  $('chart').onpointermove=$('chart').onpointerdown=e=>{
    const pos=e.clientX-$('chart').getBoundingClientRect().left
    inspect(Math.max(0,Math.min(months,Math.round((pos-61)*months/(width-82)))))
  }
  $('chart').onpointerleave=()=>inspect(months)
  inspect(months)
}
new ResizeObserver(render).observe($('chart'))
loadPreset(1)
