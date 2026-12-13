// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {getFinish} from './finishes.js'
import {seedRandom} from './surface.js'
import {prepareFinish} from './materials.js'
export {seedRandom,surface} from './surface.js'
export {prepareFinish} from './materials.js'
const rand=seedRandom(4815)

export function el(tag,cls,content) {
  const e=document.createElement(tag)
  e.className=cls
  if(content!=null)e.textContent=content
  return e
}

// The shipped hosts change dataset.theme directly. Observe just that
// attribute on a plate, including Bandmate's fasten(section) plates.
const watched=new WeakSet()
export function watchPlate(node){
  if(watched.has(node))return node
  watched.add(node)
  let previous
  function paint(){
    const id=node.dataset.theme||'obsidian'
    if(previous===id)return
    previous=id
    prepareFinish(id)
    for(const [signal,color] of Object.entries(getFinish(id).signalColors)){
      node.style.setProperty('--wire-'+signal,color)
    }
    node.dispatchEvent(new CustomEvent('finishchange',{bubbles:true,detail:{id}}))
  }
  if(typeof MutationObserver!=='undefined'){
    new MutationObserver(paint).observe(node,{attributes:true,attributeFilter:['data-theme']})
  }
  // Coalesce creation and the host's initial theme assignment in the same task.
  queueMicrotask(paint)
  return node
}
export function fasten(node){
  for(let i=0;i<4;i++){
    const s=el('i','screw s'+i)
    s.style.setProperty('--angle',Math.round(rand()*170)+'deg')
    node.append(s)
  }
  if(node.classList.contains('plate')){
    node.style.setProperty('--offset',Math.floor(rand()*305)+'px '+Math.floor(rand()*305)+'px')
    watchPlate(node)
  }
  return node
}
export function createPanel(spec,theme='obsidian'){
  const p=el('section','plate module '+spec.key)
  p.dataset.theme=theme
  p.style.setProperty('--accent',spec.accent)
  p.style.setProperty('--hp',spec.hp)
  p.style.width=spec.widthPx+'px'
  p.setAttribute('aria-label',spec.name)
  const h=el('header','module-name')
  const stripe=el('i','stripe')
  stripe.setAttribute('aria-hidden','true')
  stripe.dataset.seal=String(spec.code??'').replace('-', '\n')
  h.append(stripe,el('b','',spec.code),el('span','',spec.name))
  p.append(h,el('div','engraving','AGENT ONE MODULAR'))
  return fasten(p)
}
