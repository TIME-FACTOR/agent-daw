// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {el} from './panel.js'
export function createLED(color='#8ffa91',lit=false){
  const led=el('i','lens')
  led.style.setProperty('--light',color)
  Object.defineProperty(led,'lit',{get:()=>led.classList.contains('lit'),set:v=>led.classList.toggle('lit',!!v)})
  led.lit=lit
  return led
}
export function createToggle({label,value=false,accent}){
  const b=el('button','bat-switch'), socket=el('i','socket'), lamp=createLED(accent)
  socket.append(el('i','bat'))
  b.role='switch'
  b.append(socket,el('span','legend',label))
  b.lastChild.prepend(lamp)
  Object.defineProperty(b,'value',{get:()=>lamp.lit,set:v=>{lamp.lit=v;b.setAttribute('aria-checked',!!v)}})
  b.value=value
  b.onclick=()=>{b.value=!b.value;b.dispatchEvent(new Event('input',{bubbles:true}))}
  return b
}
export function createButton({label,accent}){
  const b=el('button','plunger'),lamp=createLED(accent)
  b.append(lamp,el('span','legend',label))
  b.onpointerdown=b.onkeydown=()=>lamp.lit=true
  b.onpointerup=b.onpointerleave=b.onpointercancel=b.onkeyup=b.onblur=()=>lamp.lit=false
  return b
}
