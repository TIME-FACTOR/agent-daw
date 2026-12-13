// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {surface,seedRandom,field,clamp,tau} from './surface.js'

// All colour plates are opaque. Lighting, exposed fasteners, cut-outs and
// wear around shafts live in CSS so they follow the actual hardware layout.
function pixelMap(g,shader){
  const n=g.canvas.width,im=g.createImageData(n,n),out=im.data
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    shader(out,i,x/n,y/n,x,y)
    out[i+3]=255
  }
  g.putImageData(im,0,0)
}

function original(g,brushed){
  // The silver stream originally followed the 768² unbrushed map.
  const rand=seedRandom(brushed?3057481167:4815)
  let row,line
  pixelMap(g,(d,i,u,v,x)=>{
    if(!x){row=(rand()-.5)*26;line=0}
    line=line*.955+(rand()-.5)*8
    const tint=127+(rand()+rand()-1)*(brushed?45:79)+(brushed?row+line:0)
    // Keep the seeded grit, soften isolated specular peaks under type.
    d[i]=d[i+1]=d[i+2]=brushed?tint:tint-.72*Math.max(0,tint-151)
  })
}

function wood(g,r,ash) {
  const sweep=field(r,6,3), curl=field(r,17,4), ripple=field(r,35,12)
  const streak=field(r,155,5), silk=field(r,389,12), vessel=field(r,394,62)
  const glint=field(r,79,13), tone=field(r,37,2),fig=field(r,9,4)
  pixelMap(g,(d,i,x,y)=>{
    const grain=(r()+r()-1)*10
    const slow=sweep(x,y), small=curl(x,y), fine=ripple(x,y)
    let s=x+(ash?.004:.021)*slow+(ash?.0013:.004)*small+.00095*fine
    // A shallow tangential cut through a tapered log gives nested arches.
    // Quarter-cut ash reads as narrow, approximately parallel earlywood.
    if(!ash)s+=.014*Math.sin(tau*y)+.007*Math.sin(tau*(2*x-y*2))
    const ring=ash?38*s+.19*slow+.05*small:
      27*Math.sqrt(.035+.46*(1-Math.cos(tau*s))+.089*(1-Math.cos(tau*(y+s*.27-.27*x))))+
      .32*small+.085*fine
    const f=ring-Math.floor(ring)
    const seam=Math.max(0,1-Math.abs(f-.25)*(ash?7.3:7))
    const band=seam*seam
    const u=ash?s:s+.002*Math.sin(tau*ring)
    const thread=silk(u,y), line=streak(u,y)
    const pore=clamp((vessel(u,y)+.27*thread-.33)*2.3)
    const open=pore*pore*(ash?.16+.84*seam:.46+.54*(1-f))
    const silkLight=glint(u,y)*4+tone(u,y)*7
    const light=Math.cos(tau*(f+.04))*(ash?2.6:6.2)
    if(ash){
      const a=4*line+4*thread+light+silkLight*.63+5*slow-15*band-37*open+grain*.85
      d[i]=230+a*.84;d[i+1]=211+a;d[i+2]=176+a*1.18
    }else{
      const a=5*line+5*thread+light+silkLight+(fig(s,y)*7)-14*band-25*open+grain
      d[i]=89+a*1.18;d[i+1]=49+a*.84;d[i+2]=31+a*.57
    }
  })
}

function brass(g,r){
  const age=field(r,6),blush=field(r,16),pits=field(r,135)
  let line=0,brushing=0
  pixelMap(g,(d,i,x,y,px)=>{
    if(!px)brushing=(r()-.5)*16
    line=line*.954+(r()-.5)*5.5
    const l=age(x,y),m=blush(x,y)
    const oxide=clamp((.63*l+.35*m+.15*pits(x,y)-.32)*2.5)
    const a=(r()+r()-1)*16+line+brushing+m*3+l*7-oxide*(12+12*r())
    d[i]=201+a;d[i+1]=161+a*.93;d[i+2]=93+a*.76-oxide*3
  })
}

function copper(g,r){
  const cloud=field(r,4),cove=field(r,13),salt=field(r,31),flour=field(r,81),mote=field(r,240)
  pixelMap(g,(d,i,x,y)=>{
    const f=flour(x,y),m=mote(x,y),w=salt(x+f*.009,y+m*.012)
    const a=cloud(x+w*.043,y+.05*f),b=cove(x+.021*w,y+.018*f)
    const oxide=.43*a+.28*b+.22*w+.14*f+.12*m
    const bloom=clamp((oxide+.09)*1.75)
    const exposed=clamp((-oxide-.36)*6)
    const fleck=(r()+r()-1)*13+m*7+f*6+w*6
    const line=clamp(1-Math.abs(oxide+.41)*35)
    d[i]=22+fleck*.8+27*bloom+exposed*85+line*33
    d[i+1]=67+fleck+35*bloom-exposed*12+line*12
    d[i+2]=66+fleck+29*bloom-exposed*27+line*7
  })
}

function enamel(g,r) {
  const skin=field(r,109),tiny=field(r,244),milk=field(r,6)
  pixelMap(g,(d,i,x,y)=>{
    // Simulate the slope of a very shallow fired surface in grazing light.
    const da=skin(x+.002,y+.0025)-skin(x-.002,y-.0025)
    const db=tiny(x+.001,y+.001)-tiny(x-.001,y-.001)
    const s=5.2*da+2.2*db+milk(x,y)*2.3+(r()-.5)*4
    d[i]=242+s;d[i+1]=233+s;d[i+2]=208+s
  })
}

// Draw across tile boundaries without cutting a tow, trace or paper fibre.
function wrap(g,r,range,draw){
  const n=g.canvas.width,x=r()*n,y=r()*n
  const dx=x<range?n:x>n-range?-n:0,dy=y<range?n:y>n-range?-n:0
  function at(a,b){g.save();g.translate(a,b);draw();g.restore()}
  at(x,y)
  if(dx)at(x+dx,y)
  if(dy)at(x,y+dy)
  if(dx&&dy)at(x+dx,y+dy)
}
function carbon(g,r){
  const n=g.canvas.width,image=g.createImageData(n,n),d=image.data
  for(let i=0;i<d.length;i+=4){
    d[i]=23;d[i+1]=26;d[i+2]=31;d[i+3]=255
  }
  // Project pixels into each bundle's local fibre coordinates. A single
  // raster pass avoids thousands of per-strand clips and gradient fills.
  const comb=new Float32Array(36)
  for(let k=0;k<3850;k++){
    const theta=r()*tau,w=6+r()*24,h=1.5+r()*7.5
    const reflection=Math.abs(Math.sin(theta+.59))**7
    const shade=13+16*r()+reflection*(5+r()*36)+r()**6*19
    const bend=h*(r()-.5)*1.6,taper=(r()-.5)*.63
    const ux=Math.cos(theta),uy=Math.sin(theta),cx=r()*n,cy=r()*n
    const aw=(Math.abs(ux)*w+Math.abs(uy)*(h*1.4+Math.abs(bend))+1)|0
    const ah=(Math.abs(uy)*w+Math.abs(ux)*(h*1.4+Math.abs(bend))+1)|0
    const cut=r()*.3,tear=(r()-.5)*.57
    for(let i=0;i<36;i++)comb[i]=r()*20-10
    for(let y=(cy|0)-ah;y<=cy+ah;y++){
      const row=((y+n)%n)*n
      for(let x=(cx|0)-aw;x<=cx+aw;x++){
        const t=((x-cx)*ux+(y-cy)*uy)/w
        if(t*t>1)continue
        const v=((y-cy)*ux-(x-cx)*uy-bend*(1-t*t))/(1+taper*t)
        if(v>h||v< -h)continue
        const j=(v+h)*1.92,index=j|0
        const fibre=comb[index]+(comb[index+1]-comb[index])*(j-index)
        const length=1-Math.abs(v/h)*cut-tear*v/h*t+fibre*.007
        if(Math.abs(t)>length)continue
        const value=shade*(1.074-.28*t*t)+fibre+(r()-.5)*7
        const i=(row+((x+n)%n))*4
        d[i]=value;d[i+1]=value+3;d[i+2]=value+7
      }
    }
  }
  g.putImageData(image,0,0)
}
function acrylic(g,r) {
  const n=g.canvas.width
  const haze=field(r,5)
  pixelMap(g,(d,i,x,y)=>{
    const a=(r()+r()-1)*10+haze(x,y)*3
    d[i]=30+a;d[i+1]=36+a;d[i+2]=57+a
  })
  // Frost softens the light pushed through the etched lower plane.
  const traces=surface(n),via=(x,y)=>{
    traces.beginPath();traces.arc(x,y,3,0,tau);traces.stroke()
  }
  if(!traces)return
  traces.lineWidth=1.55;traces.strokeStyle='#96CEE4'
  for(let i=0;i<21;i++){
    const angle=(i%4)*tau/4,count=1+Math.floor(r()*4)
    const l=14+92*r(),m=16+r()*46,h=l+m+16+99*r()
    wrap(traces,r,h+30,()=>{
      traces.rotate(angle)
      for(let j=0;j<count;j++){
        const v=j*9,off=j*4,end=h-j*6
        traces.beginPath()
        traces.moveTo(3+off,v);traces.lineTo(l+off,v)
        traces.lineTo(l+m+off,v+m);traces.lineTo(end,v+m)
        traces.stroke();via(off,v);via(end+3,m+v)
      }
    })
  }
  g.save();g.globalAlpha=.14;g.filter='blur(1.45px)'
  g.drawImage(traces.canvas,0,0);g.filter='none';g.globalAlpha=.056
  g.drawImage(traces.canvas,0,0);g.restore()
}

function paper(g,r) {
  const wad=field(r,47),wash=field(r,8),lint=field(r,187)
  pixelMap(g,(d,i,x,y)=>{
    const a=wash(x,y)*4+wad(x,y)*4+lint(x,y)*5+(r()+r()-1)*12
    d[i]=240+a;d[i+1]=236+a;d[i+2]=221+a
  })
  for(let i=0;i<8900;i++){
    const w=2+r()**2*19,a=tau*r(),bend=(r()-.5)*w
    const width=.34+r()**2*1.2, end=(r()-.5)*.4*w
    const color=r()<.57?'#FFFFFF99':r()<.92?'#86683B32':'#996D355D'
    wrap(g,r,w*1.4,()=>{
      g.rotate(a);g.lineWidth=width;g.strokeStyle=color
      g.beginPath();g.moveTo(-w,0);g.bezierCurveTo(-w*.4,bend,w*.63,-bend*.8,w,end)
      g.stroke()
    })
  }
}

function clay(g,r){
  const firing=field(r,5),smudge=field(r,23,39),tooth=field(r,155)
  pixelMap(g,(d,i,x,y)=>{
    const a=firing(x,y),b=smudge(x,y)
    const s=Math.max(-19,7*a+5*b+6*tooth(x,y)+(r()+r()-1)*18)
    d[i]=211+s;d[i+1]=137+s;d[i+2]=101+s*.8-a*4
  })
  for(let i=0;i<5600;i++){
    const w=.4+r()**3*1.8,h=w*(.55+r()*.5),a=r()*tau
    const c=r()>.48?'#FFEBB8AB':r()>.16?'#87401A34':'#863A143F'
    wrap(g,r,3,()=>{
      g.rotate(a);g.fillStyle=c
      g.beginPath();g.moveTo(-w,-h*.55);g.lineTo(w*.45,-h)
      g.lineTo(w,h*.38);g.lineTo(.15*w,h);g.lineTo(-w,h*.6);g.fill()
    })
  }
}

function hammer(g,r) {
  const n=58,dx=new Float32Array(n*n),dy=dx.slice(),depth=dx.slice()
  for(let i=0;i<n*n;i++){
    dx[i]=r();dy[i]=r();depth[i]=r()
  }
  const curl=field(r,91),ripple=field(r,133)
  pixelMap(g,(d,i,x,y)=>{
    const u=x*n+.135*curl(x,y),v=y*n+.109*ripple(x,y)
    const cx=Math.floor(u),cy=Math.floor(v)
    let first=10,second=10,slope=0,amt=0
    for(let yy=cy-1;yy<=cy+1;yy++){
      const row=(yy+n)%n*n
      for(let xx=cx-1;xx<=cx+1;xx++){
        const k=row+(xx+n)%n
        const a=u-xx-dx[k],b=v-yy-dy[k],dist=a*a+b*b
        if(dist<first){
          second=first;first=dist;slope=.62*a+.85*b;amt=depth[k]
        }else if(dist<second)second=dist
      }
    }
    const lip=clamp(1-(Math.sqrt(second)-Math.sqrt(first))*5.5)
    const a=(lip*lip*9+slope*18+first*3-4)*(.52+.55*amt)+(r()+r()-1)*6
    d[i]=21+a;d[i+1]=26+a;d[i+2]=27+a
  })
}
const recipes={
  obsidian:[768,g=>original(g,false)],silver:[768,g=>original(g,true)],
  walnut:[768,(g,r)=>wood(g,r,false)],ash:[768,(g,r)=>wood(g,r,true)],
  brass:[640,brass],verdigris:[640,copper],enamel:[512,enamel],carbon:[640,carbon],
  aurora:[640,acrylic],washi:[640,paper],terracotta:[640,clay],lume:[512,hammer]
}


export function renderMap(map){
  const [size,paint]=recipes[map]
  const g=surface(size)
  const seed=[...map].reduce((s,c)=>Math.imul(s,33)+c.charCodeAt(0),119)
  if(g)paint(g,seedRandom(seed))
  return g
}
