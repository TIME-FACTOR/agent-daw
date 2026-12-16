// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {el, surface, watchPlate} from './panel.js'
import {prepareCap} from './materials.js'

const masks=new Map()
let cut=0
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export function createKnob({size='m',value=0,min=0,max=1,label='',accent='#2f63ed',kind='knob',choices,step,detent=false,format,log=false}={}){
  const diameter=({s:30,m:44,l:62})[size]||Number(size)||44
  const wrap=el('div','knob'), dial=el('div','dial'), hand=el('i','hand')
  const readout=el('output','value')
  const stepped=kind==='selector'||kind==='step-pitch'
  const centre=detent||kind==='attenuverter'
  const interval=step??(stepped?1:0)
  wrap.style.setProperty('--d',diameter+'px')
  wrap.style.setProperty('--ink',accent)
  dial.tabIndex=0
  dial.role='slider'
  for(const [key,v] of Object.entries({label,valuemin:min,valuemax:max}))dial.setAttribute('aria-'+key,v)
  const ticks=kind==='selector'?max-min:diameter>=52?40:20
  const key=ticks+'-'+kind
  const scale=masks.has(key)?null:surface(400)
  if(!masks.has(key)&&!scale)masks.set(key,'none')
  if(scale&&ticks>0){
    scale.translate(200,200)
    for(let i=0;i<=ticks;i++){
      const main=i%5===0||kind==='selector'
      scale.save()
      scale.rotate((i/ticks-.5)*Math.PI*1.5)
      scale.fillStyle=main?'#fff':'#ffffff94'
      scale.fillRect(main?-3:-2,-199,main?6:4,main?26:12)
      scale.restore()
    }
    try{masks.set(key,'url('+scale.canvas.toDataURL()+')')}catch{masks.set(key,'none')}
  }
  const marks=el('i','marks'), top=el('i','cap')
  top.style.setProperty('--cut',['0 0','100% 0','0 100%','100% 100%'][cut++%4])
  if(ticks<=0)marks.hidden=true
  else if(masks.get(key)==='none'){
    marks.classList.add('plain-scale')
    marks.style.setProperty('--spacing',(270/ticks)+'deg')
  }else marks.style.maskImage=masks.get(key)
  queueMicrotask(()=>{
    const plate=wrap.closest('.plate')
    if(plate)watchPlate(plate)
    else prepareCap()
  })
  dial.append(marks,top,hand)
  wrap.append(dial,el('span','legend',label),readout)
  let current
  const fraction=n=>log?Math.log(n/min)/Math.log(max/min):(n-min)/(max-min)
  function set(n,emit=false){
    if(!Number.isFinite(n))return
    n=clamp(interval?min+Math.round((n-min)/interval)*interval:n,min,max)
    if(n===current)return
    current=n
    const shown=format?format(n):choices?.[n-min]??Number(n.toFixed(2))
    hand.style.transform='rotate('+((fraction(n)-.5)*270)+'deg)'
    // The ring-gauge finish (HUD) draws its value arc between these: from the start of the
    // travel, or from the centre on a dial with a centre detent.
    const turn=fraction(n),from=centre?.5:0
    wrap.style.setProperty('--arc0',Math.min(from,turn).toFixed(4))
    wrap.style.setProperty('--arc1',Math.max(from,turn).toFixed(4))
    readout.textContent=shown
    dial.setAttribute('aria-valuenow',Number(n.toFixed(6)))
    dial.setAttribute('aria-valuetext',shown)
    if(emit)wrap.dispatchEvent(new Event('input',{bubbles:true}))
  }
  Object.defineProperty(wrap,'value',{get:()=>current,set})
  set(value)
  let drag
  dial.onpointerdown=e=>{
    if(e.button!==0)return
    dial.setPointerCapture(e.pointerId)
    drag={y:e.clientY,x:e.clientX,t:fraction(current)}
  }
  dial.onpointermove=e=>{
    if(!drag)return
    drag.t=clamp(drag.t+((drag.y-e.clientY)+(e.clientX-drag.x)*.35)/(e.shiftKey?1800:180),0,1)
    drag.x=e.clientX; drag.y=e.clientY
    const t=centre&&!e.shiftKey&&Math.abs(drag.t-.5)<.022?.5:drag.t
    set(log?min*(max/min)**t:min+t*(max-min),true)
  }
  dial.onlostpointercapture=()=>drag=null
  dial.ondblclick=()=>set(value,true)
  dial.onkeydown=e=>{
    const delta={ArrowRight:1,ArrowUp:1,ArrowDown:-1,ArrowLeft:-1}[e.key]
    // Logarithmic dials step evenly along the dial, not in equal units.
    if(delta&&log&&!interval)set(min*(max/min)**clamp(fraction(current)+delta*(e.shiftKey?.001:.01),0,1),true)
    else if(delta)set(current+delta*(interval||(max-min)/(e.shiftKey?1000:100)),true)
    else if(e.key==='Home'||e.key==='End')set(e.key==='Home'?min:max,true)
    else return
    e.preventDefault()
  }
  return wrap
}
