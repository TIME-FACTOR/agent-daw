// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {getFinish} from './finishes.js'
import {surface} from './surface.js'
import {renderMap} from './maps.js'
import {renderCap} from './caps.js'

// A cache entry is shared while drawing as well as after it resolves. Themes
// can change mid-render. Each bitmap is written only to its own named slot.
const cache=new Map(),pending=new Map()
let supported,worker,timeout,mainOnly=false

function stopWorker(){
  clearTimeout(timeout)
  worker?.terminate()
  worker=null
}
function fallback(){
  mainOnly=true
  stopWorker()
  pending.forEach(({resolve})=>resolve(null))
  pending.clear()
}
function renderAsync(job){
  if(mainOnly||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return null
  try{
    if(!worker){
      worker=new Worker(new URL('./material-worker.js',import.meta.url),{type:'module'})
      worker.onerror=event=>{event.preventDefault();fallback()}
      worker.onmessageerror=fallback
      worker.onmessage=({data:result})=>{
        const {key}=result
        pending.get(key)?.resolve(result)
        pending.delete(key)
        if(!pending.size)timeout=setTimeout(stopWorker,12000)
      }
    }
    clearTimeout(timeout)
    const result=new Promise(resolve=>pending.set(job.key,{resolve}))
    worker.postMessage(job)
    return result
  }catch{
    fallback()
    return null
  }
}

// Resolving a large data URL in a CSS variable on dozens of caps is expensive.
// Retain the portable data URL, but put one short, document-scoped handle in CSS.
// The browser releases these handles with the document. No URLs are persisted.
async function cssImage(data,blob){
  let src
  try{
    if(!blob){
      const raw=atob(data.slice(data.indexOf(',')+1))
      const bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      blob=new Blob([bytes],{type:data.slice(5,data.indexOf(';'))})
    }
    src=URL.createObjectURL(blob)
    const image=new Image()
    image.src=src
    await image.decode()
    return src
  }catch{
    if(src)URL.revokeObjectURL(src)
    return data
  }
}
async function encode(job){
  const {id,cap,key,type}=job
  if(supported===undefined)supported=!!surface(1)
  if(!supported)return 'none'
  let {data,blob}=await renderAsync(job)||{}
  if(!data){
    // Browsers with no module workers (or a restrictive CSP) use 2D directly.
    const g=cap?renderCap(id):renderMap(id)
    try{data=g?.canvas.toDataURL(type,.955)}catch{/* No canvas readback. */}
  }
  if(!data?.startsWith('data:image/'))return 'none'
  const url='url("'+await cssImage(data,blob)+'")'
  if(cap&&['turned-walnut','turned-oak','inkwood'].includes(id)){
    document.documentElement.style.setProperty('--atlas-'+id,'200% 200%')
  }
  document.documentElement.style.setProperty('--'+key,url)
  return {data,url}
}

function material(id,cap){
  const key=(cap?'cap-':'map-')+id
  if(!cache.has(key)){
    const type=cap||id==='obsidian'||id==='silver'?'image/png':'image/jpeg'
    cache.set(key,encode({key,id,cap,type}))
  }
  return cache.get(key).then(entry=>entry.url||'none')
}
export function prepareCap(materialId='black-aluminium'){return material(materialId,true)}
export function prepareFinish(id){
  const f=getFinish(id),map=f.id==='signal'?'obsidian':f.id
  // A drawn finish (HUD) has no material: nothing to render.
  if(f.flat)return Promise.resolve(['none','none'])
  return Promise.all([prepareCap(f.knob),material(map,false)])
}
