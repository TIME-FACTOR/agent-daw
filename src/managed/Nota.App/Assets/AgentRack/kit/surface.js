// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
// Shared by panel, dial, cable and display factories. No canvas work at import.
export function seedRandom(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}
export function surface(width,height=width) {
  if(typeof document==='undefined'){
    if(typeof OffscreenCanvas==='undefined')return null
    return context2d(new OffscreenCanvas(width,height))
  }
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  return context2d(canvas)
}
export function context2d(canvas) {
  try{return canvas.getContext('2d')}catch{return null}
}

export const tau=2*Math.PI
export const clamp=x=>x<0?0:x>1?1:x
// A seamless lattice. The last column and row are aliases of the first.
// x and y are measured in tiles, so displacements may freely cross the seam.
export function field(random,cols,rows=cols) {
  const stride=cols+1, lattice=new Float32Array(stride*(rows+1))
  for(let y=0;y<rows;y++){
    let i=y*stride
    for(let x=0;x<cols;x++)lattice[i+x]=random()*2-1
    lattice[i+cols]=lattice[i]
  }
  lattice.set(lattice.subarray(0,stride),rows*stride)
  return (x,y)=>{
    x=(x-Math.floor(x))*cols
    y=(y-Math.floor(y))*rows
    const i=x|0, j=y|0, a=j*stride+i, b=a+stride
    let u=x-i, v=y-j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    return (lattice[a]*(1-u)+lattice[a+1]*u)*(1-v)+(lattice[b]*(1-u)+lattice[b+1]*u)*v
  }
}
