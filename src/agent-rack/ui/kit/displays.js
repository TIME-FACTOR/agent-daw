// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, control, cable and display artwork for Agent Rack.
import {el} from './panel.js'

const names={'LCD tempo readout':'tempo','8 step lights':'steps','live waveform':'waveform','wavetable morph view':'wavetable','filter response curve':'filter','envelope shape':'envelope','euclidean ring':'euclid','phosphor oscilloscope':'scope','stereo LED meters':'meters'}
export function note(n){return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][(n+24)%12]+(3+Math.floor(n/12))}
export function createDisplay(kind,initial=[]){
  kind=names[kind]||kind
  const box=el('div','well '+kind+'-display'), canvas=el('canvas','screen')
  box.append(canvas)
  const c=canvas.getContext('2d')
  let data=initial
  const green='#9aff82',blue='#6fd5ff',amber='#ffb655'
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!c||!w||!h)return
    const factor=2
    if(canvas.width!==w*factor||canvas.height!==h*factor){
      canvas.width=w*factor;canvas.height=h*factor
      c.scale(factor,factor)
    }
    c.clearRect(0,0,w,h)
    function rect(x,y,b,d,color){c.fillStyle=color;c.fillRect(x,y,b,d)}
    function text(msg,x,y,color,size=10,align='left'){
      c.textAlign=align;c.font='550 '+size+'px Mono';c.fillStyle=color;c.fillText(msg,x,y)
    }
    function glow(color,blur=6){c.shadowColor=color;c.shadowBlur=blur*factor}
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
    const a=Array.isArray(data)?data:[data]
    c.save()
    if(kind==='tempo'&&w<230){
      // Narrow panels: labels on top, the tempo centred, the subdivision bar along the bottom.
      const col=amber,bw=(w-20)/16
      text('BPM',10,15,col,9)
      text('16TH',w-10,15,col,9,'right')
      glow(col,5);text((a[0]||0).toFixed(1),w/2,h*.68,'#ffc069',Math.min(h*.48,w*.2),'center');glow(col,0)
      for(let i=0;i<16;i++)rect(10+i*bw,h-11,bw-1.4,5,i<=(a[1]??5)?col:'#553818')
    }else if(kind==='tempo'){
      const col=amber
      text('TEMPO',12,17,col)
      text('BPM',12,h-10,col,12)
      glow(col,5);text((a[0]||0).toFixed(1),w*.57,h*.76,'#ffc069',Math.min(h*.63,w*.115),'right');glow(col,0)
      rect(w*.63,9,1,h-18,col+'55')
      text('INT  /  16TH',w-12,18,col,10,'right')
      for(let i=0;i<16;i++)rect(w-94+i*5.2,h-22,3.7,10,i<=(a[1]??5)?col:'#553818')
    }else if(kind==='steps'){
      const d=w/8
      for(let i=0;i<8;i++){
        const x=d*(i+.5),active=i===a[0],pitch=a[i+1]||0
        if(active)rect(i*d,0,d,h,'#62ff9b22')
        if(i)rect(i*d,4,1,h-8,'#ffffff19')
        const color=active?'#bcff9d':'#65f7ad'
        text('0'+(i+1),x,15,active?color:'#829890',10,'center')
        for(let j=0;j<6;j++){
          if(active)glow(color,4)
          rect(x-d*.24,h-24-j*(h-39)/6,d*.48,(h-39)/6-1.5,j<=Math.round((pitch+24)/8)?color:'#1b382c')
          glow(color,0)
        }
        text(note(pitch),x,h-6,color,11,'center')
        if(active)rect(i*d+3,2,d-6,2,color)
      }
    }else if(kind==='meters'){
      const step=(h-26)/32
      for(let ch=0;ch<2;ch++){
        const x=w/2+(ch?23:-23)
        text(ch?'R':'L',x,h-6,'#def6e6',10,'center')
        for(let i=0;i<32;i++){
          const color=i>=29?'#ff563c':i>=24?'#ffd259':'#78ff99'
          const y=h-20-i*step, lit=i<32*a[ch]||i===Math.floor(32*a[ch])+2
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
      for(let j=0;j<=grid;j++)rect(9+j*(w-18)/grid,top,1,bottom-top,'#80c6ca23')
      for(let j=0;j<=6;j++)rect(9,top+j*(bottom-top)/6,w-18,1,j===3?'#d1ffff55':'#80c6ca25')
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
  const resize=new ResizeObserver(draw)
  resize.observe(box)
  box.dispose=()=>resize.disconnect()
  document.fonts.ready.then(draw)
  return box
}
