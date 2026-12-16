// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {el,watchPlate} from './panel.js'
import {context2d} from './surface.js'
import {getFinish} from './finishes.js'

const names={'LCD tempo readout':'tempo','8 step lights':'steps','live waveform':'waveform','wavetable morph view':'wavetable','filter response curve':'filter','envelope shape':'envelope','euclidean ring':'euclid','phosphor oscilloscope':'scope','stereo LED meters':'meters'}
export function note(n){return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][(n+24)%12]+(3+Math.floor(n/12))}
// In webviews without 2D, keep the graphs and meters live using SVG and
// CSS. The fallback is built just once and receives the same update data.
function simpleDisplay(box,kind){
  const elt=el('span','screen-text')
  box.append(elt)
  if(kind==='meters'){
    const channels=['L','R'].map(label=>{
      const channel=el('span','channel'),bar=el('i','bar-fill'),value=el('span','')
      channel.append(bar,value);elt.append(channel)
      return level=>{
        bar.style.setProperty('--level',Math.max(0,Math.min(1,level||0))*100+'%')
        value.textContent=label+' '+Math.round((level||0)*100)+'%'
      }
    })
    return a=>channels.forEach((update,i)=>update(a[i]))
  }
  if(kind==='tempo')return a=>elt.textContent=(a[0]||0).toFixed(1)+' BPM'
  if(kind==='steps')return a=>elt.textContent=a.slice(1).map((n,i)=>i===a[0]?'['+note(n)+']':note(n)).join(' ')
  if(kind==='euclid')return a=>elt.textContent=a.map(x=>x?'●':'·').join('')
  const svg=name=>document.createElementNS('http://www.w3.org/2000/svg',name)
  const plot=svg('svg')
  plot.setAttribute('viewBox','0 0 200 80')
  plot.setAttribute('preserveAspectRatio','none')
  elt.append(plot)
  return a=>{
    const series=Array.isArray(a[0])?a:[a]
    while(plot.childElementCount>series.length)plot.lastChild.remove()
    series.forEach((samples,i)=>{
      const wave=plot.children[i]||plot.appendChild(svg('polyline'))
      wave.setAttribute('points',samples.map((s,j)=>(200*j/(samples.length-1||1)).toFixed(2)+','+(40-39*s).toFixed(2)).join(' '))
    })
  }
}
export function createDisplay(kind,initial=[]){
  kind=names[kind]||kind
  const box=el('div','well '+kind+'-display'), canvas=el('canvas','screen')
  box.append(canvas)
  const c=context2d(canvas)
  if(!c)canvas.hidden=true
  let data=initial
  let plate,finish,disposed=false
  function recolor(){
    finish=plate?.dataset.theme?getFinish(plate.dataset.theme):null
    draw()
  }
  function attach(){
    if(disposed)return
    const parent=box.closest('.plate')
    if(plate!==parent){
      plate?.removeEventListener('finishchange',recolor)
      plate=parent
      if(plate)watchPlate(plate).addEventListener('finishchange',recolor)
      recolor()
    }else draw()
  }
  const fallback=c?null:simpleDisplay(box,kind)
  function draw(){
    if(disposed)return
    const a=Array.isArray(data)?data:[data]
    const original=!finish||['obsidian','silver','signal'].includes(finish.id)
    const phosphor=finish?.phosphor
    const green=kind==='scope'&&!original?finish.signalColors.pitch:phosphor||'#9aff82'
    const blue=original?'#6fd5ff':phosphor, amber=original?'#ffb655':phosphor
    const dial=original?'#ffc069':phosphor,off=original?'#553818':phosphor+'32'
    if(fallback)return fallback(a)
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const factor=+box.dataset.resolution||2
    if(canvas.width!==w*factor||canvas.height!==h*factor){
      canvas.width=w*factor;canvas.height=h*factor
      c.scale(factor,factor)
    }
    c.clearRect(0,0,w,h)
    function rect(x,y,b,d,color){c.fillStyle=color;c.fillRect(x,y,b,d)}
    function text(msg,x,y,color,size=10,align='left'){
      c.textAlign=align;c.font='550 '+size+'px Mono';c.fillStyle=color;c.fillText(msg,x,y)
    }
    // A drawn finish (HUD) keeps its traces flat: no bloom.
    function glow(color,blur=6){c.shadowColor=color;c.shadowBlur=finish?.flat?0:blur*factor*(finish?.id==='lume'?.6:1)}
    function line(points,color,width=1.2,fill=false){
      c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y))
      c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round'
      glow(color,3);c.stroke();glow(color,0)
      if(fill){
        const grad=c.createLinearGradient(0,0,0,h)
        grad.addColorStop(0,color+'5a');grad.addColorStop(1,color+'04')
        c.lineTo(points.at(-1)[0],h-3);c.lineTo(points[0][0],h-3);c.fillStyle=grad;c.fill()
      }
    }
    c.save()
    if(kind==='tempo'&&w<230){
      // Narrow panels: labels on top, the tempo centred, the subdivision bar along the bottom.
      const col=amber,bw=(w-20)/16
      text('BPM',10,15,col,9)
      text('16TH',w-10,15,col,9,'right')
      glow(col,5);text((a[0]||0).toFixed(1),w/2,h*.68,dial,Math.min(h*.48,w*.2),'center');glow(col,0)
      for(let i=0;i<16;i++)rect(10+i*bw,h-11,bw-1.4,5,i<=(a[1]??5)?col:off)
    }else if(kind==='tempo'){
      const col=amber
      text('TEMPO',12,17,col)
      text('BPM',12,h-10,col,12)
      glow(col,5);text((a[0]||0).toFixed(1),w*.57,h*.76,dial,Math.min(h*.63,w*.115),'right');glow(col,0)
      rect(w*.63,9,1,h-18,col+'55')
      text('INT  /  16TH',w-12,18,col,10,'right')
      for(let i=0;i<16;i++)rect(w-94+i*5.2,h-22,3.7,10,i<=(a[1]??5)?col:off)
    }else if(kind==='steps'){
      const d=w/8
      for(let i=0;i<8;i++){
        const x=d*(i+.5),active=i===a[0],pitch=a[i+1]||0
        if(active)rect(i*d,0,d,h,green+'22')
        if(i)rect(i*d,4,1,h-8,'#ffffff19')
        const color=original?(active?'#bcff9d':'#65f7ad'):(active?phosphor:phosphor+'D6')
        text('0'+(i+1),x,15,active?color:'#829890',10,'center')
        for(let j=0;j<6;j++){
          if(active)glow(color,4)
          rect(x-d*.24,h-24-j*(h-39)/6,d*.48,(h-39)/6-1.5,j<=Math.round((pitch+24)/8)?color:(original?'#1b382c':phosphor+'21'))
          glow(color,0)
        }
        text(note(pitch),x,h-6,color,11,'center')
        if(active)rect(i*d+3,2,d-6,2,color)
      }
    }else if(kind==='meters'){
      const step=(h-26)/32
      for(let ch=0;ch<2;ch++){
        const x=w/2+(ch?23:-23)
        text(ch?'R':'L',x,h-6,original?'#def6e6':phosphor,10,'center')
        for(let i=0;i<32;i++){
          const color=i>=29?(finish?.id==='lume'?'#E3796A':'#ff563c'):
            i>=24?(finish?.id==='lume'?'#D4AA62':'#ffd259'):original?'#78ff99':phosphor
          const y=h-20-i*step, lit=a[ch]>0&&(i<32*a[ch]||i===Math.floor(32*a[ch])+2)
          if(lit)glow(color,3)
          rect(x-10,y,20,step*.68,lit?color:color+'20');glow(color,0)
          if(i%4===3)text(['−42','−30','−24','−18','−12','−6','−3','0'][i>>2],w/2,y+5,'#9ba99f',8,'center')
          rect(x+(ch?13:-18),y+1,5,1,'#a3b0a060')
        }
      }
    }else if(kind==='euclid'){
      const r=Math.min(h,w)*.39
      a.forEach((hit,i)=>{
        const rad=i*2*Math.PI/a.length
        c.beginPath();c.arc(w/2+r*Math.sin(rad),h/2-r*Math.cos(rad),3,0,Math.PI*2)
        c.fillStyle=hit?amber:'#323639';c.fill()
      })
    }else{
      const scope=kind==='scope',color=kind==='envelope'?green:blue
      const top=scope?24:7, bottom=h-(scope?19:7)
      const grid=scope?16:10
      for(let j=0;j<=grid;j++)rect(9+j*(w-18)/grid,top,1,bottom-top,original?'#80c6ca23':phosphor+'22')
      for(let j=0;j<=6;j++)rect(9,top+j*(bottom-top)/6,w-18,1,original?(j===3?'#d1ffff55':'#80c6ca25'):phosphor+(j===3?'50':'25'))
      const tracks=Array.isArray(a[0])?a:[a]
      tracks.forEach((arr,i)=>{
        const points=arr.map((n,j)=>[9+j*(w-18)/(arr.length-1),top+(1-n)*(bottom-top)/2])
        if(points.length>1)line(points,i?green:color,scope?1.55:1.3,!scope&&kind!=='wavetable')
      })
      if(scope){
        text('CH 1   2 V',12,16,blue);text('CH 2   1 V',104,16,green)
        text('●  TRIG',w-12,16,green,10,'right')
        text('DC COUPLED',12,h-6,'#a7babc',9);text('48.0 kHz',w-12,h-6,'#a7babc',9,'right')
      }
    }
    c.restore()
  }
  box.update=(...values)=>{data=values.length===1?values[0]:values;draw()}
  const resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(attach)
  resize?.observe(box)
  box.dispose=()=>{
    disposed=true
    resize?.disconnect()
    plate?.removeEventListener('finishchange',recolor)
  }
  queueMicrotask(attach)
  document.fonts?.ready.then(attach)
  return box
}
