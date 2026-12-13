// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, control, cable and display artwork for Agent Rack.
import {el, surface, seedRandom} from './panel.js'

// Orthographic view of the turned cap. The grooves are indexed by radius,
// the diamond cut by cylindrical coordinates on the skirt.
const cap=surface(384,416), random=seedRandom(681)
let capURL=''
if(cap){
const image=cap.createImageData(384,416)
const rings=Array.from({length:385},()=>random()-.5)
const beam=(t,power=6)=>Math.pow(Math.abs(Math.cos(t+.98)),power)
for(let py=0;py<416;py++){
  for(let px=0;px<384;px++){
    const x=(px-192)/191,y=(py-178)/176
    const r=Math.hypot(x,y), a=Math.atan2(y,x)
    const h=y-Math.sqrt(Math.max(0,1-x*x))
    if(r>1 && (h<0||h>.325||Math.abs(x)>1))continue
    const noise=(random()+random()-1)
    let s
    if(r<.925){
      s=32+beam(a,3)*24+beam(a,35)*36 + beam(a+1.42,10)*11
        -12*y-6*x+noise*19+rings[Math.floor(r*335)]*13+Math.sin(r*405)*3
      if(r>.902)s+=10
    }else if(r<.957){
      s=83-47*Math.sin(a+.6)+beam(a+.1,10)*103+noise*32
    }else if(r<.97){
      s=18+beam(a,5)*48
    }else{
      const angle=r<=1?a-Math.PI/2:-Math.asin(x)
      const u=angle*34,v=(r<=1?(r-1):h)*96
      const f=Math.cos(u+v),g=Math.cos(u-v)
      const bevel=Math.max(0,Math.min(1,(.32-h)*14))
      s=8+bevel*(.48-.28*x+.3*Math.cos(angle*6+1))*(50+f*29+g*24+Math.max(0,f+g-1)*140+noise*30)
      if(h>.29)s=6+9*beam(angle)
    }
    image.data.set([s*.986,s,s*1.032,255],(py*384+px)*4)
  }
}
cap.putImageData(image,0,0)
capURL=cap.canvas.toDataURL()
}
const masks=new Map()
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
  if(scale){
    scale.translate(200,200)
    for(let i=0;i<=ticks;i++){
      const main=i%5===0||kind==='selector'
      scale.save()
      scale.rotate((i/ticks-.5)*Math.PI*1.5)
      scale.fillStyle=main?'#fff':'#ffffff94'
      scale.fillRect(main?-3:-2,-199,main?6:4,main?26:12)
      scale.restore()
    }
    masks.set(key,'url('+scale.canvas.toDataURL()+')')
  }
  const marks=el('i','marks'), top=el('i','cap')
  marks.style.maskImage=masks.get(key)
  if(capURL)top.style.backgroundImage='url('+capURL+')'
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
