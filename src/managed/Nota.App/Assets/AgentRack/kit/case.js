// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
import {el} from './panel.js'
export function createCase(hp=46){
  const rack=el('main','case')
  rack.style.setProperty('--hp-size',100/hp+"%")
  rack.rows=[el('div','row'),el('div','row')]
  rack.append(el('div','rail'),rack.rows[0],el('div','rail'),rack.rows[1],el('div','rail'))
  return rack
}
