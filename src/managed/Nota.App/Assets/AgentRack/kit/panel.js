// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, control, cable and display artwork for Agent Rack.
// Generate one pair of tiling material maps for the entire instrument.
export function seedRandom(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}
export function surface(width, height=width) {
  const canvas=document.createElement('canvas')
  canvas.width=width; canvas.height=height
  return canvas.getContext('2d')
}
const rand=seedRandom(4815)
// Without a 2D canvas (some test and embedded browsers) the plates simply go untextured.
for (const brushed of [false,true]) {
  const g=surface(768)
  if(!g)break
  const map=g.createImageData(768,768)
  for(let y=0;y<768;y++){
    const row=(rand()-.5)*26
    let line=0
    for(let x=0;x<768;x++){
      line=line*.955+(rand()-.5)*8
      const shade=127+(rand()+rand()-1)*(brushed?45:79)+(brushed?row+line:0)
      const i=(y*768+x)*4
      map.data.set([shade,shade,shade,255],i)
    }
  }
  g.putImageData(map,0,0)
  document.documentElement.style.setProperty(brushed?'--brushed':'--grain','url('+g.canvas.toDataURL()+')')
}
export function el(tag,cls,content) {
  const e=document.createElement(tag)
  e.className=cls
  if(content!=null)e.textContent=content
  return e
}
export function fasten(node){
  for(let i=0;i<4;i++){
    const s=el('i','screw s'+i)
    s.style.setProperty('--angle',Math.round(rand()*170)+'deg')
    node.append(s)
  }
  return node
}
export function createPanel(spec,theme='obsidian'){
  const p=el('section','plate module '+spec.key)
  p.dataset.theme=theme
  p.style.setProperty('--accent',spec.accent)
  p.style.setProperty('--hp',spec.hp)
  p.style.width=spec.widthPx+'px'
  p.style.backgroundPosition=Math.floor(rand()*300)+'px '+Math.floor(rand()*300)+'px, center, center'
  p.setAttribute('aria-label',spec.name)
  const h=el('header','module-name')
  h.append(el('i','stripe'),el('b','',spec.code),el('span','',spec.name))
  p.append(h,el('div','engraving','AGENT ONE MODULAR'))
  return fasten(p)
}
