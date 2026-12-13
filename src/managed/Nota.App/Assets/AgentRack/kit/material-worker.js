// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {renderMap} from './maps.js'
import {renderCap} from './caps.js'

// One worker per kit, only while there is work to do. No DOM or bitmap
// needs to stay resident after encoding.
self.onmessage=async({data:{key,id,cap,type}})=>{
  try{
    const ctx=cap?renderCap(id):renderMap(id)
    if(!ctx)throw new Error('No offscreen context')
    const blob=await ctx.canvas.convertToBlob({type,quality:.955})
    const data=new FileReaderSync().readAsDataURL(blob)
    self.postMessage({key,data,blob})
  }catch{self.postMessage({key})}
}
