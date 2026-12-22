// SPDX-License-Identifier: AGPL-3.0-only
// Agent One hardware kit: original faceplate, material, control, cable and display artwork for Agent Rack.
// Pure data. Importing this module does not create a canvas or require a DOM.
// The accent on the shell is independent of each module's signal stripe.
function chrome(canvas, surface, raised, inset, rule, ink, secondary, muted, accentInk, radius,
                audio, pitch, gate, cv, aux, accent) {
  return {canvas, surface, raised, inset, rule, ink, secondary, muted, accentInk,
    signalColors:{audio, pitch, gate, cv, aux, accent}, fontDisplay:'Exo 2', radius}
}

export const FINISHES = [
  {
    id:'obsidian', name:'Obsidian', kind:'dark',
    plate:'Graphite powder coat', base:'#323438', legend:'#E5E5E3', sub:'#CDD1D3',
    etch:'#B1B4B6', edge:'#FFFFFF5E', relief:'#000000AA',
    knob:'satin-aluminium', jack:'nickel', indicator:'#16181B',
    phosphor:'#9AFF82', display:'#070A0C', accent:'#2F63ED',
    ...chrome('#090B0E','#171A1F','#232830','#0E1014','#363D47','#F7F9FC','#C3C9D3','#9DA7B4','#FFFFFF',1.16,
      '#2F63ED','#42D99B','#FFB34D','#A78BFA','#38BDF8','#FF6678')
  },
  {
    id:'silver', name:'Raw Silver', kind:'light',
    plate:'Brushed aluminium', base:'#D4D2CF', legend:'#191B1C', sub:'#26282B',
    etch:'#242422', edge:'#FFFFFF', relief:'#FFFFFFCC',
    knob:'black-aluminium', jack:'chrome', indicator:'#FFFEF5',
    phosphor:'#8FF5BD', display:'#070A0C', accent:'#2554CA',
    ...chrome('#D6DAE0','#EFF1F4','#FFFFFF','#E0E4E9','#AEB5C0','#151C24','#303B49','#495463','#FFFFFF',1.1,
      '#2F63ED','#149C6C','#DA871D','#8254D5','#138CCF','#DE4058')
  },
  {
    id:'signal', name:'Signal', kind:'dark',
    plate:'Signal-tinted powder coat', base:'#27365B', legend:'#F8F9FF', sub:'#E9F0FA',
    etch:'#E2E7F1', edge:'#FFFFFF7D', relief:'#000000AA',
    knob:'satin-aluminium', jack:'nickel', indicator:'#16181B',
    phosphor:'#7DDFFF', display:'#070B11', accent:'#77AEFF',
    ...chrome('#070E1B','#111E31','#1C2B43','#0B1525','#354C6A','#F2F7FF','#C2D6F4','#9EB7D8','#031222',1.12,
      '#4083FF','#45E5A3','#FFB244','#B591FF','#39CDFF','#FF647E')
  },
  {
    id:'walnut', name:'Walnut Atelier', kind:'dark',
    plate:'Oiled black walnut', base:'#58311F', legend:'#FFE0A0', sub:'#FFEAC5',
    etch:'#F0CD90', edge:'#FFD79091', relief:'#1C0903EF',
    knob:'polished-brass', jack:'brass', indicator:'#3A1E0E',
    phosphor:'#FFCD7F', display:'#140E08', accent:'#F1BC73',
    ...chrome('#140E0C','#251B17','#372721','#1B1310','#584237','#FFF2DD','#E0CBB3','#BFA891','#291507',.95,
      '#527FE7','#5DCAA0','#FFAD3E','#B89AEA','#58BBE2','#ED6B70')
  },
  {
    id:'ash', name:'Ash & Linen', kind:'light',
    plate:'Pale straight-grain ash', base:'#E7D3AA', legend:'#FFFCED', sub:'#372E23',
    etch:'#3A3022', edge:'#FFFFEAF5', relief:'#FFF9E1B3', underprint:'#514539',
    knob:'turned-walnut', jack:'champagne', indicator:'#FFD277',
    phosphor:'#E2F7CB', display:'#101815', accent:'#256452',
    ...chrome('#E2D8C5','#F5EFE2','#FFFBF0','#EDE5D3','#BAAF98','#242A23','#424937','#575949','#FFFFFF',1.03,
      '#3761C4','#16805B','#C57A15','#805CBB','#167EA8','#CE4958')
  },
  {
    id:'brass', name:'Brass Foundry', kind:'dark',
    plate:'Satin brass with antique patina', base:'#C69E5E', legend:'#130E07', sub:'#201408',
    etch:'#211408', edge:'#FFEDBA', relief:'#FFEDB699',
    knob:'phenolic-brass', jack:'brass', indicator:'#FFF1C0',
    phosphor:'#FFCF65', display:'#110F08', accent:'#E7BF60',
    ...chrome('#110F0B','#211E16','#322D21','#18160F','#554B32','#FFF5D5','#E6D5A8','#BEB394','#231B06',.7,
      '#4B76E7','#55D398','#FFB332','#B89BE1','#53BDE3','#F87572')
  },
  {
    id:'verdigris', name:'Verdigris', kind:'dark',
    plate:'Oxidised copper', base:'#1F504D', legend:'#FFFAE0', sub:'#F5F2D8',
    etch:'#EFF1D8', edge:'#FFD3AF', relief:'#061813D9',
    knob:'polished-copper', jack:'copper', indicator:'#13302E',
    phosphor:'#83FFD6', display:'#061613', accent:'#FFAB7C',
    ...chrome('#081313','#122524','#1E3533','#0A1C1B','#395856','#F4F5E5','#BBDAD1','#9CBDB4','#2C1306',.88,
      '#5988F2','#48D69D','#F7AE57','#BCA2F7','#3CC3EA','#FF7774')
  },
  {
    id:'enamel', name:'Lab Enamel', kind:'light',
    plate:'Cream vitreous enamel', base:'#F3E8CA', legend:'#17170F', sub:'#32332B',
    etch:'#454539', edge:'#FFFFF4', relief:'#FFFFF7C9',
    knob:'phenolic-chrome', jack:'chrome', indicator:'#FFF8DA',
    phosphor:'#FFE9AE', display:'#17170F', accent:'#97441F',
    ...chrome('#E1DDCB','#F6F1DF','#FFFDF3','#EDE9D8','#B6B3A3','#182421','#354441','#505C56','#FFFFFF',1.25,
      '#2859BC','#107B56','#BF711A','#7751B4','#187CAA','#C93F4F')
  },
  {
    id:'carbon', name:'Forged Carbon', kind:'dark',
    plate:'Chopped carbon tow, satin resin', base:'#24272E', legend:'#F4F8FF', sub:'#D2DFEA',
    etch:'#C9D4E0', edge:'#BFCDE48C', relief:'#05080ADE',
    knob:'titanium', jack:'titanium', indicator:'#0F1720',
    phosphor:'#8ADFFF', display:'#050D14', accent:'#76CEFF',
    ...chrome('#080B11','#141920','#222831','#0C1017','#374251','#F1F6FF','#C6D2E0','#9CAFBF','#031622',.62,
      '#4E82FF','#44DEAD','#FFB95D','#B397FF','#56D2FF','#FF667F')
  },
  {
    id:'aurora', name:'Aurora Glass', kind:'dark',
    plate:'Frosted smoke acrylic', base:'#20243D', legend:'#F2F5FF', sub:'#DCE4FF',
    etch:'#CFD8FF', edge:'#D8F7FFAA', relief:'#060D24CC',
    knob:'frost-acrylic', jack:'iridium', indicator:'#2B2F66',
    phosphor:'#93F7FF', display:'#090D1B', accent:'#B7A6FF',
    ...chrome('#090B18','#161A2F','#242942','#0E1226','#3C4566','#F6F5FF','#CBD6F5','#A6B0D9','#140D29',1.28,
      '#557FFF','#58EAB7','#FFC063','#BE9BFF','#53D8FF','#FF799B')
  },
  {
    id:'washi', name:'Washi & Sumi', kind:'light',
    plate:'Handmade kōzo paper on board', base:'#EFEBDD', legend:'#1D201D', sub:'#323734',
    etch:'#3D423E', edge:'#FFFFFF', relief:'#FFFFFCB3',
    knob:'inkwood', jack:'pewter', indicator:'#FFF6DB',
    phosphor:'#E7EFDC', display:'#121919', accent:'#AF3224',
    ...chrome('#DEDFD6','#F4F3E9','#FEFCF3','#EAEAE0','#B9BDB2','#1D2221','#38433F','#555E59','#FFFFFF',.5,
      '#3B5FAF','#2C815D','#B5751E','#7755A7','#267995','#BF3D50')
  },
  {
    id:'terracotta', name:'Terracotta', kind:'light',
    plate:'Iron-rich slip on fired clay', base:'#D18762', legend:'#0E0301', sub:'#180804',
    etch:'#200F06', edge:'#FFD9A8', relief:'#FFDAA7C9',
    knob:'glazed-stoneware', jack:'bronze', indicator:'#F3D9B4',
    phosphor:'#FFD19D', display:'#1C0F09', accent:'#89321D',
    ...chrome('#DFBCA6','#F7E1D1','#FFF1E3','#F0D1C0','#BA8F79','#321913','#542D20','#654030','#FFF8EC',1.2,
      '#3E5AC5','#187551','#AC6215','#7952AE','#147BA3','#BF3750')
  },
  {
    id:'lume', name:'Night Lume', kind:'dark',
    plate:'Black matte hammertone', base:'#161B1B', legend:'#9DE9CC', sub:'#A1D9C9',
    etch:'#80B9A6', edge:'#B3D3CF52', relief:'#010604E6',
    knob:'lume-ivory', jack:'gunmetal', indicator:'#0F5A49',
    phosphor:'#73CFB0', display:'#030A08', accent:'#7BD3B0',
    ...chrome('#030706','#0B1412','#14211F','#060D0C','#283E37','#BEF3DD','#9BC7B8','#80A69A','#061811',.86,
      '#416CC8','#45B78C','#CC9849','#957ACB','#4A9FBD','#CF6372')
  },
  // HUD (AO-DEC-1288): a drawn instrument face, not a material. Hairline engraving, corner
  // ticks, ring-gauge dials, ring jacks, square lamps and hairline windows. flat: no plate
  // map and no knob cap are rendered for it.
  {
    id:'hud', name:'HUD', kind:'dark', flat:true,
    plate:'Drawn instrument face, hairline engraving on matte black', base:'#08090B', legend:'#F7F9FC', sub:'#B4BAC5',
    etch:'#8E939B', edge:'#353B45', relief:'#00000000',
    knob:'none', jack:'none', indicator:'#F7F9FC',
    phosphor:'#8CAFFF', display:'#000000', accent:'#2F63ED',
    ...chrome('#000000','#08090B','#171A1F','#0F1115','#353B45','#F7F9FC','#B4BAC5','#8E939B','#FFFFFF',.5,
      '#2F63ED','#42D99B','#FFB34D','#A78BFA','#38BDF8','#FF6678')
  },
  {
    id:'hud-daylight', name:'HUD Daylight', kind:'light', flat:true,
    plate:'Drawn instrument face, hairline engraving on paper white', base:'#F5F5F5', legend:'#1C1C1C', sub:'#555555',
    etch:'#6B6B6B', edge:'#D0D0D0', relief:'#00000000',
    knob:'none', jack:'none', indicator:'#1C1C1C',
    phosphor:'#8CAFFF', display:'#0F1115', accent:'#0B62C4',
    ...chrome('#FCFCFC','#F5F5F5','#FFFFFF','#EBEBEB','#D0D0D0','#1C1C1C','#555555','#6B6B6B','#FFFFFF',.5,
      '#2F63ED','#149C6C','#DA871D','#8254D5','#138CCF','#DE4058')
  }
]

const index = new Map(FINISHES.map(f=>[f.id,f]))
export function getFinish(id){return index.get(id) || FINISHES[0]}
