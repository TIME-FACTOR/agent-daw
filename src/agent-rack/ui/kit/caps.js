// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {surface,seedRandom,clamp,field} from './surface.js'

// Preserve the original aluminium turning and knurl, now generated on demand.
function aluminium(){
  const cap=surface(384,416), random=seedRandom(681)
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
  }
  return cap
}

// Unit radius, with a foreshortened top and a visible 0.32-radius skirt.
// The light and the material stay fixed as the host rotates the pointer.
const profiles={
  'turned-walnut': {body:[136,71,34],rim:[241,183,84],wood:1,flutes:48},
  'turned-oak':    {body:[220,174,111],rim:[235,200,136],wood:2,flutes:48},
  'inkwood':       {body:[42,43,40],rim:[177,170,153],wood:3,flutes:56},
  'phenolic-brass':{body:[30,25,21],rim:[249,197,112],bakelite:true,flutes:26},
  'phenolic-chrome':{body:[23,25,25],rim:[231,237,241],bakelite:true,flutes:22},
  'burnished-copper':{body:[33,53,49],rim:[244,147,96],metal:true,flutes:54},
  titanium:        {body:[140,152,166],rim:[196,212,225],metal:true,flutes:70},
  'smoked-glass':  {body:[50,61,90],rim:[174,207,240],glass:true,flutes:38},
  'sand-clay':     {body:[226,196,149],rim:[178,111,65],clay:true,flutes:29},
  'lume-black':    {body:[23,28,29],rim:[91,107,104],flutes:36},
  // Contrast caps: every knob stands at least 3:1 off its plate (WCAG non-text contrast).
  'satin-aluminium':{body:[196,200,205],rim:[238,241,244],metal:true,flutes:60},
  'polished-brass': {body:[205,160,86],rim:[252,220,150],metal:true,flutes:48},
  'polished-copper':{body:[232,150,104],rim:[252,196,150],metal:true,flutes:54},
  'frost-acrylic':  {body:[212,220,238],rim:[248,250,255],glass:true,flutes:38},
  'glazed-stoneware':{body:[52,36,30],rim:[226,196,149],clay:true,flutes:29},
  'lume-ivory':     {body:[214,219,198],rim:[143,170,160],bakelite:true,flutes:30}
}

export function renderCap(material){
  const p=profiles[material]
  if(!p)return aluminium()
  // Four sawn blanks share one small atlas. The highlights are identical
  // across them, the direction and phase of the grain differ.
  const cuts=p.wood?2:1,cell=p.wood?248:320,depth=p.wood?270:348
  const width=cuts*cell,height=cuts*depth,g=surface(width,height)
  if(!g)return null
  const r=seedRandom(9182),im=g.createImageData(width,height),d=im.data
  const wash=field(r,31,8),vein=field(r,136,17)
  const lathe=Array.from({length:450},()=>r()-.5)
  const top=p.bakelite?.735:p.clay?.877:p.wood?.867:.899
  for(let j=0,i=0;j<height;j++)for(let k=0;k<width;k++,i+=4){
    const x=((k%cell+.5)*320/cell-160)/159,y=((j%depth+.5)*348/depth-148)/147
    const rad=Math.sqrt(x*x+y*y),bottom=y-Math.sqrt(Math.max(0,1-x*x))
    if(rad>1&&(bottom<0||bottom>.324||Math.abs(x)>1))continue
    const skirt=rad>1,angle=skirt?Math.asin(-x):Math.atan2(y,x)-Math.PI/2
    const ca=Math.cos(angle),sa=Math.sin(angle),light=.54*sa-.84*ca
    const lobe=Math.abs(.82*sa+.572*ca)
    const gloss=lobe**14
    const brushed=lathe[Math.floor(rad*289)]
    const noise=r()+r()-1
    const reflection=.37+.16*light+.23*Math.cos(5*angle+1)+.17*Math.sin(9*angle)+gloss*.68
    const cut=Math.cos(p.flutes*angle), high=Math.sin(p.flutes*angle+.7)
    let pigment=p.body,lightness=1,spec=0
    if(rad<top){
      const dome=1-.05*x-.22*y-.145*rad*rad
      const pool=clamp(1-((x+.4)**2+(y+.5)**2)*1.2)
      const edge=clamp((rad-top+.088)/.088)
      lightness=dome
      if(p.wood){
        const cutIndex=(k>=cell?1:0)+(j>=depth?2:0)
        const dx=[1,.52,-.1,.79][cutIndex],dy=[0,.854,.995,-.61][cutIndex]
        const u=(dx*x-dy*y)*.44+.5,v=(dx*y+dy*x)*.47+.5
        const f=u+.1*Math.sin(v*3.8+u*4.5+cutIndex)+.015*Math.cos(v*5-u*13)+v*.13
        const phase=f*(63+cutIndex*6)+.12*Math.sin(v*12+f*9)
        const tone=wash(f,v)*.148+vein(f,v)*.103+.037*Math.cos(phase*2.2)
        lightness+=tone-.148*(.5+.5*Math.sin(phase))**4
        spec=pool*19+brushed*6+noise*10+edge*light*24
        if(rad>top-.051&&rad<top-.039)lightness*=.63
        if(rad>top-.039&&rad<top-.029)spec+=17
      }else if(p.bakelite){
        // A domed moulding with a polished land inside the fluted grip.
        lightness=1.12-.35*y-.22*x-.19*rad
        spec=pool*31+(pool**5)*25+noise*4+edge*light*36
        if(rad>top-.12&&rad<top-.087)spec-=12
        if(rad>top-.087&&rad<top-.067)spec+=30+light*22
        if(rad<top-.105)spec+=brushed*3
      }else if(p.metal){
        lightness=.81-.17*y-.095*x+.16*lobe*lobe
        spec=lobe**4*38+gloss*27+(1-lobe)**3*13+noise*16+brushed*19
        if(rad>top-.025)spec+=10+light*16
      }else if(p.glass){
        lightness=.89+.2*light*rad+.18*rad*rad
        spec=4+pool*20+clamp((-.54*x-.83*y-.27)*11)*12+noise*6+edge*24
        if(rad>top-.076&&rad<top-.048)spec-=18
      }else if(p.clay){
        lightness+=.018*Math.sin(rad*58)+wash(x,y)*.035-.11*edge
        spec=noise*22+edge*27*light+brushed*5
        if(r()<.006)spec-=74*r()
      }else{
        spec=pool*11+noise*11+edge*light*17
        if(rad>top-.06&&rad<top-.03)spec-=11
      }
    }else{
      const v=skirt?bottom:(rad-1)
      const band=(rad-top)/(1-top)
      const shading=.72+.39*light
      const flute=clamp(.54+.53*cut)
      const metal=(p.bakelite&&(v>-.047))||
        (!p.clay&&(p.metal||p.glass)&&band<.42)||
        (!p.clay&&v>.212&&v<.281)
      if(metal){
        pigment=p.rim
        lightness=Math.max(.095,reflection+.05+noise*.072)
        if(p.bakelite&&v>.07&&v<.18)lightness+=.2
        if(!skirt&&band<.1)lightness*=.39
        if(!skirt&&(rad>.985||band<.24))spec+=36+light*27
        if(v>.22)spec-=18
        if(p.glass)spec+=16
      }else if(p.bakelite){
        lightness=.55+.67*flute+.46*light
        spec=flute**4*(21+light*23)+noise*5+8*high
        if(band<.12)spec+=light*23
        if(rad>.925)spec-=12
      }else if(p.wood){
        lightness=shading+.064*high+.086*cut+.08*wash(angle,v)
        spec=noise*8+flute**4*(5+10*light)
        if(band<.28)spec+=12+light*38
        if(v>.12&&v<.16)lightness*=.42
      }else if(p.clay){
        lightness=(.89-.1*band)*shading+.042*cut-.04*high
        spec=noise*19+12*light
      }else{
        lightness=shading*(.57+flute*.39+high*.15)
        spec=noise*9+(flute**5)*15*(1+light)
        if(p.metal)spec+=gloss*9
        if(p.glass)spec+=12+12*light
      }
      if(v>.27)lightness*=clamp(1-(v-.27)*13)
      if(v>.306)spec-=9
    }
    d[i]=pigment[0]*lightness+spec
    d[i+1]=pigment[1]*lightness+spec
    d[i+2]=pigment[2]*lightness+spec
    d[i+3]=255
  }
  g.putImageData(im,0,0)
  return g
}

// Base tone of each cap material (RGB), so hosts and tests can check a knob against its plate.
export const capTones={'black-aluminium':[30,31,34],...Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,p.body]))}
