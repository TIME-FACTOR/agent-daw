// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {el} from './panel.js'
export const colors={audio:'#2F63ED',pitch:'#42D99B',gate:'#FFB34D',cv:'#A78BFA',aux:'#38BDF8',accent:'#FF6678'}
export function createJack({direction,signal,label}){
  const jack=el('button','jack')
  Object.assign(jack.dataset,{direction,signal})
  jack.style.setProperty('--signal','var(--wire-'+signal+', '+colors[signal]+')')
  jack.title=label+' · '+signal+' '+direction
  jack.setAttribute('aria-label',jack.title)
  const nut=el('i','nut')
  nut.append(el('i','thread'))
  jack.append(el('span','legend',label),nut)
  return jack
}
