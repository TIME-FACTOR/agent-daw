// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, control, cable and display artwork for Agent Rack.
import {colors} from './jack.js'
import {el} from './panel.js'
const mix=(hex,f)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*Math.min(f,1)+(f>1?(255-parseInt(hex.slice(i,i+2),16))*(f-1):0))).join(',')+')'
function plug(c,p,t,color){
  c.save()
  c.translate(p.x,p.y)
  c.rotate(Math.atan2(t.y-p.y,t.x-p.x))
  const steel=c.createLinearGradient(0,-8,0,8)
  ;['#231d1c','#aeaca3','#fffef2','#9f9e98','#585454','#201e1c','#9d958b','#363431'].forEach((v,i)=>steel.addColorStop(i/7,v))
  const rubber=c.createLinearGradient(0,-6,0,6)
  ;[.36,1.14,1.6,1,.72,.34].forEach((v,i)=>rubber.addColorStop(i/5,mix(color,v)))
  function block(x,w,h,r,fill){
    c.beginPath();c.roundRect(x,-h,w,h*2,r);c.fillStyle=fill;c.fill()
  }
  c.shadowColor='#000d';c.shadowOffsetY=5;c.shadowBlur=5
  block(-7,25,8,6,'#111')
  c.shadowColor='transparent'
  block(-7,21,8,5,steel)
  c.save();c.beginPath();c.rect(-4,-7.8,12,15.6);c.clip()
  for(let i=-15;i<23;i+=2.3){
    for(let d of [-1,1]){
      c.beginPath();c.moveTo(i-7,-d*8);c.lineTo(i+7,d*8)
      c.strokeStyle='#100b096b';c.lineWidth=.85;c.stroke()
    }
  }
  c.restore()
  block(7,3,8,.6,rubber);block(11,1,8,0,'#191917')
  block(14,13,5.9,2.9,rubber)
  for(let x=17;x<25;x+=3)block(x,1.2,5.9,.6,'#0006')
  c.restore()
}
function points(a,b,floor,settle=0){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  // Blend into the deeper hang as the loose plug moves between rows.
  const blend=Math.max(0,Math.min(1,(Math.abs(dy)-80)/200))
  const slope=2.18-1.1*Math.max(0,Math.min(1,(Math.abs(dx)/Math.max(1,Math.abs(dy))-.75)/.67))
  const gap=floor-Math.max(a.y,b.y)
  const short=Math.min(77,27+len*.063,Math.max(14,gap-9))
  const slack=(1-blend)*short+blend*Math.min(90,Math.abs(dx)*.24)+settle
  const catenary=t=>(Math.cosh(1.55)-Math.cosh((2*t-1)*1.55))/(Math.cosh(1.55)-1)
  const result=[]
  for(let i=0;i<=72;i++){
    const t=i/72
    const u=t*.34+.66*(3-2*t)*t*t
    const down=dy>0?t:1-t
    const x=a.x+dx*u
    const deep=Math.max(a.y,b.y)-Math.abs(dy)*(1-down)**slope+slack*catenary(t)*down
    const y=blend*deep+(1-blend)*(a.y+dy*u+slack*catenary(t))
    result.push({x,y})
  }
  return result
}
function draw(c,a,b,color,floor,settle){
  const pts=points(a,b,floor,settle)
  const line=new Path2D()
  for(const p of pts)line.lineTo(p.x,p.y)
  c.save()
  c.lineCap=c.lineJoin='round'
  function stroke(width,ink,x=0,y=0){
    c.save();c.translate(x,y);c.lineWidth=width;c.strokeStyle=ink;c.stroke(line);c.restore()
  }
  const height=Math.min(1,Math.hypot(a.x-b.x,a.y-b.y)/620)
  c.shadowOffsetY=4+height*7;c.shadowOffsetX=2+height*4;c.shadowBlur=6+height*9;c.shadowColor='#000d'
  stroke(9.3,'#0009',2,3)
  c.shadowColor='transparent'
  const shine=c.createLinearGradient(a.x,a.y,b.x+1,b.y+1)
  for(const [x,v] of [[0,.38],[.065,.9],[.24,.68],[.48,.94],[.73,.72],[.94,.88],[1,.42]])shine.addColorStop(x,mix(color,v))
  stroke(10.4,mix(color,.32))
  stroke(9.5,shine)
  stroke(7.5,color)
  stroke(6.6,shine,0,-.65)
  stroke(4.2,'#ffdcad2b',-.7,-.9)
  stroke(1.7,'#ffffff51',-1.2,-2.05)
  stroke(.7,'#ffffff54',1.1,3.65)
  stroke(.62,'#fffb',-1.1,-2.45)
  const tangent=(p,i,d)=>{
    while(i>0&&i<72&&Math.hypot(pts[i].x-p.x,pts[i].y-p.y)<23)i+=d
    return pts[i]
  }
  plug(c,a,tangent(a,1,1),color); plug(c,b,tangent(b,71,-1),color)
  c.restore()
}
export class CableLayer{
  constructor(rack,{opacity=1,onChange=()=>{}}={}){
    this.rack=rack
    this.onChange=onChange
    this.cables=[]
    this.layers=['fixed','moving'].map(cls=>{
      const canvas=el('canvas','cord '+cls)
      rack.append(canvas)
      return canvas.getContext('2d')
    })
    this.opacity=opacity
    this.observer=new ResizeObserver(()=>this.render())
    this.observer.observe(rack)
    this.events=new AbortController()
    const listen=(type,fn)=>rack.addEventListener(type,fn,{signal:this.events.signal})
    listen('pointerdown',e=>{
      const jack=e.target.closest('.jack')
      if(!jack||e.button!==0)return
      jack.setPointerCapture(e.pointerId)
      this.startDrag(jack,e)
    })
    listen('pointermove',e=>{if(this.drag)this.update(e)})
    listen('pointerup',e=>{if(this.drag){this.update(e);this.drop()}})
    listen('pointercancel',()=>this.drop(null))
    listen('contextmenu',e=>{
      const pos=this.local(e), jack=e.target.closest('.jack')
      const hit=this.cables.findLast(link=>link.from===jack||link.to===jack||link.path?.some((p,i,list)=>{
        if(i===0)return false
        const q=list[i-1],x=p.x-q.x,y=p.y-q.y
        const t=Math.max(0,Math.min(1,((pos.x-q.x)*x+(pos.y-q.y)*y)/(x*x+y*y||1)))
        return Math.hypot(q.x+t*x-pos.x,q.y+t*y-pos.y)<8
      }))
      if(hit){e.preventDefault();this.remove(hit)}
    })
  }
  set opacity(v){
    this.alpha=Math.min(1,Math.max(0,v))
    this.layers.forEach(c=>c.canvas.style.opacity=this.alpha)
  }
  get opacity(){return this.alpha}
  local({clientX,clientY}){
    const r=this.rack.getBoundingClientRect(),scale=r.width/this.rack.offsetWidth
    return {x:(clientX-r.left)/scale-this.rack.clientLeft,y:(clientY-r.top)/scale-this.rack.clientTop}
  }
  center(jack){
    const r=jack.querySelector('.nut').getBoundingClientRect()
    return this.local({clientX:r.x+r.width/2,clientY:r.y+r.height/2})
  }
  compatible(a,b){
    if(!a||!b||a.dataset.direction===b.dataset.direction)return false
    const pair=[a.dataset.signal,b.dataset.signal]
    return pair[0]===pair[1]||pair.every(s=>['aux','audio'].includes(s))
  }
  add(a,b,animate=false){
    if(!this.compatible(a,b))return
    const [from,to]=a.dataset.direction==='output'?[a,b]:[b,a]
    this.finish()
    this.cables=this.cables.filter(l=>l.to!==to)
    const link={from,to,color:colors[to.dataset.signal]}
    this.cables.push(link)
    if(animate)this.falling=link
    this.render()
    if(animate){
      const t0=performance.now()
      const tick=now=>{
        const t=(now-t0)/1000
        if(t>.65){this.finish();this.render();return}
        this.paintMoving(link.a,link.b,link.color,Math.sin(t*25)*Math.exp(-6*t)*20)
        this.frame=requestAnimationFrame(tick)
      }
      this.frame=requestAnimationFrame(tick)
    }
    this.onChange(this.cables)
    return link
  }
  finish(){cancelAnimationFrame(this.frame);this.falling=null;this.clearMoving()}
  remove(link){
    this.finish()
    this.cables=this.cables.filter(l=>link!==l)
    this.render();this.onChange(this.cables)
  }
  startDrag(jack,event){
    this.finish();this.render()
    this.drag={jack,a:this.center(jack),color:colors[jack.dataset.signal]}
    this.targets=[...this.rack.querySelectorAll('.jack')].filter(j=>this.compatible(jack,j)).map(j=>({jack:j,...this.center(j)}))
    if(event)this.update(event)
  }
  update(event){
    if(!this.drag)return
    const b=this.local(event)
    let dist=32,target
    for(const p of this.targets){
      const d=Math.hypot(b.x-p.x,b.y-p.y)
      p.jack.classList.toggle('compatible',d<75)
      if(d<dist){target=p;dist=d}
    }
    const {a,color}=this.drag
    this.drag.target=target?.jack
    cancelAnimationFrame(this.frame)
    this.frame=requestAnimationFrame(()=>this.paintMoving(a,target||b,color))
  }
  drop(jack=this.drag?.target){
    if(!this.drag)return
    const start=this.drag.jack
    this.targets.forEach(p=>p.jack.classList.remove('compatible'))
    this.drag=null;this.finish()
    if(jack)return this.add(start,jack,true)
  }
  clearMoving(){const c=this.layers[1];c.clearRect(0,0,c.canvas.width,c.canvas.height)}
  paintMoving(a,b,color,sag=0){
    this.clearMoving()
    draw(this.layers[1],a,b,color,this.height,sag)
  }
  render(){
    const {clientWidth:w,clientHeight:h}=this.rack
    this.height=h
    const d=Math.min(2,Math.max(1,window.devicePixelRatio*this.rack.getBoundingClientRect().width/this.rack.offsetWidth))
    for(const c of this.layers){
      const cv=c.canvas
      if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){
        cv.width=Math.round(w*d);cv.height=Math.round(h*d)
        cv.style.width=w+'px';cv.style.height=h+'px';c.setTransform(d,0,0,d,0,0)
      }
    }
    const c=this.layers[0]
    c.clearRect(0,0,w,h)
    const patched=new Set()
    for(const l of this.cables){
      l.a=this.center(l.from);l.b=this.center(l.to)
      patched.add(l.from);patched.add(l.to)
      l.path=points(l.a,l.b,h)
      if(l!==this.falling)draw(c,l.a,l.b,l.color,h)
    }
    this.rack.querySelectorAll('.jack').forEach(j=>j.classList.toggle('patched',patched.has(j)))
  }
  destroy(){this.finish();this.observer.disconnect();this.events.abort();this.layers.forEach(c=>c.canvas.remove())}
}
