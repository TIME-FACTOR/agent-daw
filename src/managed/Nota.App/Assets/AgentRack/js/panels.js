// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack faceplates built from the Agent One hardware kit (../kit). One hand-set layout per
// module at PANEL_HP_PX per HP, following kit PANEL-GUIDE: displays on top, knob size by
// importance, switches on the line they modify, inputs on the plate and outputs on the dark inlay.
// Every builder returns the refs app.js already drives (knobs, switches, jacks, displays, lights).
// [impl->req~ao-dec-1237~1]
import { createPanel, el } from "../kit/panel.js";
import { createKnob as kitKnob } from "../kit/knob.js";
import { createToggle, createButton, createLED } from "../kit/controls.js";
import { createJack } from "../kit/jack.js";
import { createDisplay } from "../kit/displays.js";
import { FINISHES as KIT_FINISHES } from "../kit/finishes.js";

export const PANEL_HP_PX = 20;
// Faceplate finishes a module or the whole rack can wear: the kit's 13 material systems and the
// drawn HUD pair (kit/finishes.js; themes.css and the lazy material maps draw each).
// [impl->req~ao-dec-1288~1]
export const FINISHES = KIT_FINISHES.map(({ id, name, kind, base, legend, edge, accent, flat }) => ({ id, name, kind, base, legend, edge, accent, flat: !!flat }));
const JACK_ROW = 46;
const JACK_CELL = 32;

// Row items: [paramId, sizePx] knob · [paramId, "toggle"] · [paramId, "button"] (momentary)
// or a special token string: "seqSteps", "quant", "piano", "drumPads", "mutes".
const LAYOUTS = {
  clock: { display: "tempo", rows: [[["bpm", 52], ["swing", 34], ["pw", 34]], [["run", "toggle"], ["reset", "button"]]] },
  vco: { display: "waveform", rows: [[["coarse", 46], ["fine", 46]], [["pw", 30], ["fm", 30], ["fm_exp", "toggle"]]] },
  wavetable: { display: "wavetable", rows: [[["coarse", 38], ["morph", 46], ["fine", 38]], [["fold", 30], ["detune", 30], ["fm", 30]]] },
  noise: { rows: [[["rate", 50]], [["slew", 34], ["level", 34]], [["unipolar", "toggle"]]] },
  vcf: { display: "filter", rows: [[["cutoff", 50], ["res", 50]], [["drive", 30], ["cv1", 30], ["cv2", 30], ["keytrack", 30]]] },
  adsr: { display: "envelope", rows: [[["attack", 38], ["decay", 38], ["sustain", 38], ["release", 38]], [["curve", 32], ["push", "button"]]] },
  lfo: { rows: [[["rate", 54], ["depth", 44]], [["offset", 32], ["pw", 32], ["bipolar", "toggle"]]] },
  vca: { rows: [[["g1", 36], ["g2", 36], ["g3", 36], ["g4", 36]], [["resp", 32]]] },
  seq8: { display: "steps", rows: ["seqSteps", [["length", 34], ["dir", 34], ["gate_len", 34], ["glide", 34]]] },
  euclid: { display: "euclid-canvas", rows: [[["steps_a", 30], ["hits_a", 30], ["rot_a", 30], ["prob", 34]], [["steps_b", 30], ["hits_b", 30], ["rot_b", 30]]] },
  quantizer: { rows: ["quant", [["scale", 46], ["root", 46]], [["oct", 34]]] },
  drum: { rows: ["drumPads", [["k_tune", 34], ["k_dec", 34], ["k_punch", 34]], [["s_tone", 34], ["s_snap", 34], ["h_dec", 34]], [["h_tone", 34], ["drive", 34]]] },
  wavefolder: { rows: [[["folds", 52]], [["sym", 36], ["drive", 36]], [["mix", 32]]] },
  delay: { rows: [[["time_l", 44], ["time_r", 44]], [["fb", 36], ["damp", 36], ["mix", 36]], [["pingpong", 30], ["wow", 30]]] },
  reverb: { rows: [[["size", 48], ["decay", 48]], [["damp", 34], ["shimmer", 34], ["mix", 34]]] },
  mixer: { rows: [[["lvl1", 38], ["lvl2", 38], ["lvl3", 38], ["lvl4", 38]], [["pan1", 28], ["pan2", 28], ["pan3", 28], ["pan4", 28]], "mutes", [["master", 44]]] },
  scope: { display: "scope-canvas", rows: [[["timebase", 36], ["gain", 36], ["mode", 36]]] },
  midi: { rows: ["piano", [["oct", 34], ["glide", 34], ["mod", 34], ["bend", 34]]] },
  output: { display: "meters", rows: [[["volume", 62]], [["mute", "toggle"], ["limiter", "toggle"]]] },

  // Chip Vault and the 45 studio modules (AO-DEC-1238..1241): same rules as above. [impl->req~ao-dec-1241~1]
  eprom: { display: "waveform", rows: [[["clock", 48], ["slice", 40], ["bend", 40]], [["decay", 30], ["dac", 30], ["drive", 30], ["start", 30], ["track", 30]]] },
  romwt: { display: "wavetable", rows: [[["coarse", 38], ["page", 48], ["fine", 38]], [["bend", 30], ["grit", 30], ["fold", 30], ["fm", 30]]] },
  acid303: { display: "filter", rows: [[["cutoff", 52], ["res", 52], ["envmod", 40]], [["tune", 28], ["wave", 28], ["decay", 28], ["accent", 28], ["drive", 28], ["slide", 28]]] },
  drum808: { rows: [[["ktune", 46], ["kdec", 46], ["kdrv", 46]], [["stone", 32], ["ssnap", 32], ["hdec", 32]], [["pdec", 32], ["pmode", 32]]] },
  drum909: { rows: [[["ktune", 46], ["kdec", 46], ["kpunch", 46]], [["stone", 32], ["ssnap", 32], ["cdec", 32]], [["hdec", 32], ["drive", 32]]] },
  fmdx6: { display: "waveform", rows: [[["algo", 40], ["index", 52], ["fb", 40]], [["coarse", 28], ["ratioa", 28], ["ratiob", 28], ["mdec", 28], ["adec", 28]]] },
  super7: { display: "waveform", rows: [[["detune", 52], ["mix", 52]], [["coarse", 28], ["fine", 28], ["spread", 28], ["sub", 28], ["sheen", 28]]] },
  juno: { display: "filter", rows: [[["cutoff", 50], ["res", 44], ["chorus", 40]], [["coarse", 28], ["saw", 28], ["pulse", 28], ["sub", 28], ["pwm", 28]]] },
  macro: { rows: [[["engine", 52]], [["harm", 42], ["timbre", 42], ["morph", 42]], [["coarse", 32], ["decay", 32]]] },
  chord: { rows: [[["quality", 50], ["root", 40], ["inv", 40]], [["detune", 32], ["wave", 32], ["warmth", 32], ["strum", 32]]] },
  pluck: { display: "waveform", rows: [[["decay", 50], ["bright", 50]], [["coarse", 32], ["stiff", 32], ["body", 32], ["bow", 32]]] },
  organ: { rows: [[["mode", 44], ["rotary", 44], ["drive", 40]], [["fund", 32], ["mid", 32], ["high", 32], ["perc", 32], ["coarse", 28]]] },
  svf: { display: "filter", rows: [[["cutoff", 50], ["res", 50]], [["drive", 34], ["cvamt", 34]]] },
  formant: { display: "filter", rows: [[["vowel", 54]], [["shift", 36], ["res", 36], ["mix", 36]]] },
  comb: { display: "filter", rows: [[["tune", 46], ["fb", 46]], [["damp", 30], ["depth", 30], ["rate", 30], ["mix", 30]]] },
  cloud: { rows: [[["pos", 46], ["size", 46], ["pitch", 38]], [["spread", 32], ["freeze", 32], ["mix", 32]]] },
  chorus: { rows: [[["rate", 46], ["depth", 46]], [["width", 34], ["mix", 34]]] },
  phaser: { rows: [[["rate", 44], ["depth", 44]], [["fb", 32], ["center", 32], ["mix", 32]]] },
  dist: { rows: [[["drive", 54]], [["mode", 38], ["tone", 38]], [["mix", 32]]] },
  comp: { rows: [[["thresh", 44], ["ratio", 44], ["mix", 32]], [["attack", 32], ["release", 32], ["makeup", 32]]] },
  eq3: { rows: [[["low", 42], ["mid", 42], ["high", 42]], [["xlo", 32], ["xhi", 32]]] },
  looper: { rows: [[["len", 46], ["speed", 46]], [["stutter", 32], ["rev", 32], ["mix", 32]]] },
  space: { rows: [[["decay", 52], ["mode", 40]], [["damp", 32], ["mod", 32], ["mix", 32]]] },
  arp: { rows: [[["mode", 42], ["chord", 42]], [["oct", 32], ["gate", 32], ["root", 32]]] },
  slope: { display: "envelope", rows: [[["rise_a", 38], ["fall_a", 38], ["cyc_a", 30]], [["rise_b", 38], ["fall_b", 38], ["cyc_b", 30]]] },
  clkdiv: { rows: [[["div_a", 44], ["div_b", 44]], [["div_c", 44], ["div_d", 44]]] },
  matrix: { rows: [[["a1", 34], ["a2", 34], ["a3", 34], ["a4", 34]], [["off_a", 34], ["off_b", 34]]] },
  drum606: { rows: [[["ktune", 42], ["kdec", 42], ["drive", 42]], [["stone", 32], ["ssnap", 32], ["hdec", 32], ["ttune", 32]]] },
  drum707: { rows: [[["ktune", 42], ["kdec", 42], ["clock", 42]], [["stone", 32], ["hdec", 32], ["latin", 32], ["drive", 32]]] },
  drumcr78: { rows: [[["ktune", 42], ["kdec", 42], ["warmth", 42]], [["sdec", 34], ["mdec", 34], ["btune", 34]]] },
  drumlinn: { rows: [[["ktune", 42], ["stune", 42], ["clock", 42]], [["scrack", 32], ["cdec", 32], ["ttune", 32], ["drive", 32]]] },
  mini: { display: "filter", rows: [[["cutoff", 52], ["res", 46], ["contour", 40]], [["tune", 28], ["osc2", 28], ["osc3", 28], ["drive", 28], ["decay", 28]]] },
  prophet5: { display: "filter", rows: [[["cutoff", 50], ["res", 44], ["polymod", 44]], [["tune", 28], ["oscb", 28], ["sync", 28], ["envamt", 28], ["decay", 28]]] },
  obx: { display: "filter", rows: [[["cutoff", 50], ["res", 44], ["swell", 44]], [["tune", 28], ["detune", 28], ["atk", 28], ["dec", 28], ["spread", 28]]] },
  mono101: { display: "filter", rows: [[["cutoff", 50], ["res", 44], ["decay", 40]], [["tune", 28], ["saw", 28], ["pulse", 28], ["pw", 28], ["sub", 28], ["subm", 28]]] },
  ms20: { display: "filter", rows: [[["hpf", 42], ["hp_pk", 34], ["lpf", 42], ["lp_pk", 34]], [["tune", 32], ["osc2", 32], ["ring", 32], ["esp", 32]]] },
  jup8: { display: "filter", rows: [[["lpf", 50], ["res", 44], ["xmod", 44]], [["tune", 28], ["detune", 28], ["hpf", 28], ["envamt", 28], ["decay", 28]]] },
  czpd: { display: "waveform", rows: [[["wave", 44], ["dcw", 52]], [["tune", 32], ["detune", 32], ["dcwdec", 32], ["ampdec", 32]]] },
  ppg: { display: "wavetable", rows: [[["wave", 50], ["cutoff", 44], ["res", 38]], [["tune", 30], ["step", 30], ["envamt", 30], ["decay", 30]]] },
  string: { rows: [[["ens", 52], ["model", 42]], [["tune", 34], ["bright", 34], ["wow", 34]]] },
  reese: { display: "waveform", rows: [[["detune", 52], ["notch", 44]], [["tune", 32], ["sub", 32], ["rate", 32], ["drive", 32]]] },
  vocoder: { rows: [[["shift", 50], ["res", 42]], [["rel", 36], ["mix", 36]]] },
  re201: { rows: [[["rate", 46], ["fb", 46], ["heads", 40]], [["spring", 34], ["age", 34], ["mix", 34]]] },
  spring: { rows: [[["decay", 52]], [["drip", 36], ["tone", 36]], [["mix", 32]]] },
  tape: { rows: [[["sat", 52], ["wow", 42]], [["bump", 32], ["age", 32], ["hiss", 32]]] },
};

// What each new module's display draws, from its own settings (P(id) reads a parameter).
const lp = (cutHz, res) => {
  const cut = Math.log(Math.max(25, cutHz) / 25) / Math.log(640);
  return (x) => -0.92 + 1.16 / (1 + Math.exp((x - cut) * 24)) + res * 1.15 * Math.exp(-((x - cut + 0.05) ** 2) * 210);
};
const filterView = (cut, res) => (P) => series(lp(P(cut), P(res)));
const saw = (ph) => 2 * (ph - Math.floor(ph)) - 1;
const VIEWS = {
  acid303: filterView("cutoff", "res"),
  juno: filterView("cutoff", "res"),
  svf: filterView("cutoff", "res"),
  mini: filterView("cutoff", "res"),
  prophet5: filterView("cutoff", "res"),
  obx: filterView("cutoff", "res"),
  mono101: filterView("cutoff", "res"),
  jup8: filterView("lpf", "res"),
  ms20: (P) => {
    const low = lp(P("lpf"), P("lp_pk"));
    const hc = Math.log(Math.max(25, P("hpf")) / 25) / Math.log(640);
    return series((x) => Math.min(low(x), -0.92 + 1.16 / (1 + Math.exp((hc - x) * 24)) + P("hp_pk") * 1.15 * Math.exp(-((x - hc - 0.05) ** 2) * 210)));
  },
  formant: (P) => {
    // A E I O U first and second formants (Hz), blended by the vowel knob and moved by shift.
    const F = [[800, 1150], [400, 1600], [280, 2250], [450, 800], [325, 700]];
    const v = Math.max(0, Math.min(3.999, P("vowel"))), i = Math.floor(v), t = v - i;
    const shift = 2 ** (P("shift") || 0);
    const pos = (hz) => Math.log(Math.max(25, hz * shift) / 25) / Math.log(640);
    const [a, b] = [0, 1].map((k) => pos(F[i][k] * (1 - t) + F[i + 1][k] * t));
    const w = 60 + 400 * P("res");
    return series((x) => -0.9 + 1.5 * Math.exp(-((x - a) ** 2) * w) + 1.25 * Math.exp(-((x - b) ** 2) * w));
  },
  comb: (P) => {
    const teeth = 4 + 10 * Math.min(1, Math.max(0, (P("tune") + 24) / 48 || 0.4));
    const sharp = 1 + 9 * Math.abs(P("fb"));
    return series((x) => -0.85 + 1.6 * Math.abs(Math.cos(Math.PI * x * teeth)) ** sharp);
  },
  super7: (P) => series((x) => {
    let y = 0;
    for (let v = -3; v <= 3; v++) y += saw(x * 3 * (1 + v * 0.012 * P("detune")) + v * 0.13);
    return 0.13 * y * (0.4 + 0.6 * P("mix")) + 0.25 * (1 - P("mix")) * saw(x * 3);
  }),
  reese: (P) => series((x) => 0.42 * (saw(x * 4) + saw(x * 4 * (1 + 0.04 * P("detune")) + 0.3)) * (0.75 + 0.25 * Math.cos(Math.PI * 2 * x))),
  fmdx6: (P) => series((x) => 0.85 * Math.sin(2 * Math.PI * 3 * x + (P("index") || 0) * 0.6 * Math.sin(2 * Math.PI * 3 * x * (P("ratioa") || 1)))),
  pluck: (P) => series((x) => Math.exp(-x * (1 - P("decay")) * 160) * (0.9 * Math.sin(2 * Math.PI * 9 * x) + 0.3 * P("bright") * Math.sin(2 * Math.PI * 27 * x))),
  czpd: (P) => series((x) => {
    // Phase distortion: DCW bends the phase so a cosine sharpens towards a saw.
    const ph = (x * 3) % 1, k = 0.5 - 0.45 * P("dcw");
    const warped = ph < k ? (ph / k) * 0.5 : 0.5 + ((ph - k) / (1 - k)) * 0.5;
    return -0.85 * Math.cos(2 * Math.PI * warped);
  }),
  eprom: (P) => {
    const bits = [8, 12, 8, 6][Math.round(P("dac")) % 4] || 8;
    const q = 2 ** Math.min(bits, 7) / 2;
    return series((x) => Math.round(Math.exp(-x / Math.max(0.05, P("decay") / 2)) * Math.sin(2 * Math.PI * 7 * x) * q) / q * 0.9, 120);
  },
  romwt: (P) => [1, 2, 3].map((f) => series((x) => Math.sin(x * 7 * f + P("page") * 6 + P("bend") * Math.sin(x * 40)) * (0.72 - f * 0.12) * (1 - 0.4 * P("fold")))),
  ppg: (P) => [1, 2, 3].map((f) => series((x) => Math.round(Math.sin(x * 7 * f + P("wave") * 9) * 8 * (0.72 - f * 0.12)) / 8)),
  slope: (P) => {
    const r = Math.sqrt(P("rise_a") / 4), f = Math.sqrt(P("fall_a") / 5);
    const peak = 0.08 + 0.42 * r / Math.max(0.01, r + f), end = Math.min(0.95, peak + 0.15 + 0.6 * f);
    return series((x) => -1 + 1.88 * (x < peak ? x / peak : x < end ? ((end - x) / (end - peak)) ** 2 : 0));
  },
};

const MODE_LABELS = ["OFF", "ON", "ACC", "SLD"];
const MODE_LIGHTS = ["#3a3d42", "#42D99B", "#FFB34D", "#A78BFA"];

// Fewest jack rows wins; wider spacing breaks a tie. Crowded panels drop to 28 or 26 px cells.
// Neighbouring legends must also clear each other (9.5 px legends measure about 6.3 px a
// character); when a single row can't give them room, the banks stack.
const LEGEND_W = (label) => String(label).length * 6.3;
const legendsFit = (labels, pitch) => labels.every((l, i) => i === 0 || (LEGEND_W(l) + LEGEND_W(labels[i - 1])) / 2 + 1 <= pitch);
function jackPlan(spec, width) {
  const nin = spec.inputs.length;
  const nout = spec.outputs.length;
  const ins = spec.inputs.map((p) => p.label);
  const outs = spec.outputs.map((p) => p.label);
  const rowsOf = (list, cols) => Array.from({ length: Math.ceil(list.length / cols) }, (_, r) => list.slice(r * cols, r * cols + cols));
  let best = null;
  for (const cell of [JACK_CELL, 28, 26]) {
    const cols = Math.max(3, Math.floor((width - 18) / cell));
    let plan;
    if (nin + nout <= cols && legendsFit([...ins, ...outs], (width - 18) / (nin + nout))) plan = { stacked: false, rows: nin + nout ? 1 : 0, cols };
    else {
      // A stacked bank has its rows to itself: spread its jacks across the full width.
      let c = Math.min(cols, Math.max(Math.ceil(nin / Math.ceil(nin / cols)) || 0, Math.ceil(nout / Math.ceil(nout / cols)) || 0, 2));
      while (c > 2 && ![ins, outs].every((list) => rowsOf(list, c).every((row) => legendsFit(row, (width - 18) / c)))) c--;
      plan = { stacked: true, rows: Math.ceil(nin / c) + Math.ceil(nout / c), cols: c };
    }
    if (!best || plan.rows < best.rows) best = plan;
  }
  return best;
}

// Measured kit heights: a knob is ~1.31 × diameter + 33 px, a bat switch 48, a plunger 30.
const KNOB_H = (d) => 1.31 * d + 33;
const SPECIAL_H = { seqSteps: 0, quant: 34, piano: 66, drumPads: 30, mutes: 30 };
const DISPLAY_H = { "scope-canvas": 122, "euclid-canvas": 74 };
// Scale knob diameters so every row fits above the jacks, keeping each knob's relative size.
function fitScale(layout, faceHeight) {
  let fixed = layout.display ? (DISPLAY_H[layout.display] ?? 62) : 0;
  let knobs = 0;
  let gaps = layout.display ? 5 : 0;
  for (const row of layout.rows) {
    gaps += 5;
    if (typeof row === "string") {
      if (row === "seqSteps") { fixed += 33 + 22 + 6; knobs += 1.31 * 30; }
      else fixed += SPECIAL_H[row];
      continue;
    }
    const diam = row.filter(([, k]) => typeof k === "number").map(([, k]) => k);
    const other = Math.max(0, ...row.map(([, k]) => (k === "toggle" ? 48 : k === "button" ? 30 : 0)));
    if (diam.length) {
      const d = Math.max(...diam);
      fixed += 33;
      knobs += 1.31 * d;
      if (other > KNOB_H(d)) fixed += other - KNOB_H(d);
    } else fixed += other;
  }
  if (!knobs) return 1;
  return Math.max(0.6, Math.min(1, (faceHeight - fixed - gaps) / knobs));
}

function buildAutoLayout(spec) {
  const visible = spec.params.filter((p) => !p.hiddenKnob);
  const toggles = visible.filter((p) => p.toggle);
  const knobs = visible.filter((p) => !p.toggle);
  const width = spec.hp * PANEL_HP_PX;
  const maxCols = Math.max(2, Math.min(4, Math.floor((width - 14) / 46)));
  const rows = [];
  if (knobs.length) {
    const rowCount = Math.ceil(knobs.length / maxCols);
    const perRow = Math.ceil(knobs.length / rowCount);
    const knobSize = perRow <= 2 && rowCount <= 2 ? 42 : perRow <= 3 && rowCount <= 2 ? 36 : 32;
    for (let i = 0; i < knobs.length; i += perRow) {
      rows.push(knobs.slice(i, i + perRow).map((p) => [p.id, knobSize]));
    }
  }
  if (toggles.length) {
    rows.push(toggles.map((p) => [p.id, "toggle"]));
  }
  return { rows };
}

/**
 * Build one module faceplate.
 * ctx: { theme, pushUndo, setModuleParam, showValueToast, hideValueToast, showToast,
 *        formatParamValue, onAudition, onPianoKey, noteNames, wavetableBanks }
 */
export function buildPanel(mod, spec, ctx) {
  const width = spec.hp * PANEL_HP_PX;
  const panel = createPanel(
    { key: mod.type, code: spec.code, name: spec.name, accent: spec.accent, hp: spec.hp, widthPx: width },
    mod.finish || ctx.theme,
  );
  const refs = {
    el: panel,
    head: panel.querySelector(".module-name"),
    knobs: new Map(),
    switches: new Map(),
    jacks: { in: new Map(), out: new Map() },
    oledCanvas: null,
    display: null,
    seqCols: [],
    quantCells: [],
    clockLed: null,
    wtBankEl: null,
    refresh: () => {},
    spec,
  };
  const layout = LAYOUTS[mod.type] || buildAutoLayout(spec);
  const face = el("div", "face");
  const jacks = el("div", "jacks");
  panel.append(face, jacks);

  // Display
  if (layout.display === "euclid-canvas" || layout.display === "scope-canvas") {
    const scope = layout.display === "scope-canvas";
    const well = el("div", "well " + (scope ? "scope-display" : "euclid-display") + " live-canvas");
    const canvas = el("canvas", "screen");
    canvas.width = scope ? 420 : 240;
    canvas.height = scope ? 240 : 136;
    well.append(canvas);
    face.append(well);
    refs.oledCanvas = canvas;
  } else if (layout.display) {
    const display = createDisplay(layout.display);
    face.append(display);
    refs.display = display;
    if (mod.type === "clock") {
      refs.clockLed = createLED("#FFB34D", false);
      refs.clockLed.classList.add("clock-led");
      display.append(refs.clockLed);
    }
    if (mod.type === "wavetable") {
      refs.wtBankEl = el("span", "bank-tag", ctx.wavetableBanks[Math.round(mod.params[2]) % ctx.wavetableBanks.length]);
      display.append(refs.wtBankEl);
    }
  }

  const plan = jackPlan(spec, width);
  const jackArea = plan.rows ? plan.rows * JACK_ROW + (plan.stacked ? 5 : 0) : 0;
  const faceBottom = 24 + (plan.rows ? jackArea + 6 : 4);
  const scale = fitScale(layout, 380 - 39 - faceBottom);
  ctx = { ...ctx, scale };
  const param = (id) => spec.params.find((p) => p.id === id);
  for (const row of layout.rows) {
    if (row === "seqSteps") face.append(seqSteps(mod, spec, ctx, refs));
    else if (row === "quant") face.append(quantStrip(ctx, refs));
    else if (row === "piano") face.append(piano(ctx));
    else if (row === "drumPads") face.append(drumPads(ctx));
    else if (row === "mutes") face.append(mutes(mod, spec, ctx, refs));
    else {
      const line = el("div", "line");
      for (const [id, kind] of row) {
        const ps = param(id);
        if (!ps) continue;
        if (kind === "toggle") line.append(toggle(mod, ps, ctx, refs));
        else if (kind === "button") line.append(momentary(mod, ps, ctx, refs));
        else line.append(knob(mod, ps, kind, ctx, refs, spec.accent));
      }
      face.append(line);
    }
  }

  // Jacks: inputs on the plate, outputs on the inlay; two banks stacked when crowded.
  jacks.classList.toggle("stacked", plan.stacked);
  jacks.style.setProperty("--cols", plan.cols);
  jacks.style.height = jackArea + "px";
  face.style.bottom = faceBottom + "px";
  for (const [dir, list, key] of [["input", spec.inputs, "in"], ["output", spec.outputs, "out"]]) {
    if (!list.length) continue;
    const bank = el("div", "bank " + dir + "s");
    bank.style.setProperty("--ports", list.length);
    for (const port of list) {
      const jack = createJack({ direction: dir, signal: port.signal, label: port.label });
      jack.dataset.modId = String(mod.id);
      jack.dataset.portIdx = String(port.idx);
      jack.dataset.dir = key;
      refs.jacks[key].set(port.idx, jack);
      bank.append(jack);
    }
    jacks.append(bank);
  }

  refs.refresh = () => refreshDisplay(mod, refs);
  return refs;
}

function knob(mod, ps, size, ctx, refs, accent) {
  const selector = Array.isArray(ps.choices);
  const k = kitKnob({
    size: Math.max(22, Math.round(size * (ctx.scale ?? 1))),
    value: ps.def,
    min: ps.min,
    max: ps.max,
    label: ps.label,
    accent,
    kind: selector ? "selector" : ps.note ? "step-pitch" : "knob",
    choices: selector ? ps.choices : undefined,
    step: ps.step,
    log: !!ps.log,
    detent: ps.min === -ps.max,
    format: (v) => ctx.formatParamValue(ps, v),
  });
  k.dataset.modId = String(mod.id);
  k.dataset.paramIdx = String(ps.idx);
  k.value = mod.params[ps.idx];
  const code = () => `${refs.el.querySelector(".module-name b")?.textContent ?? ""} · ${ps.label}`;
  // One undo step per gesture, taken before the kit applies the change.
  k.addEventListener("pointerdown", (e) => { if (e.button === 0) ctx.pushUndo(); }, true);
  k.addEventListener("dblclick", () => ctx.pushUndo(), true);
  k.addEventListener("keydown", (e) => { if (/^Arrow|Home|End/.test(e.key)) ctx.pushUndo(); }, true);
  let dragging = false;
  k.addEventListener("pointerdown", () => { dragging = true; });
  const end = () => { if (dragging) { dragging = false; ctx.hideValueToast(); } };
  k.addEventListener("pointerup", end);
  k.addEventListener("lostpointercapture", end);
  k.addEventListener("input", (e) => {
    ctx.setModuleParam(mod.id, ps.idx, k.value);
    if (dragging && e.isTrusted !== false) {
      const r = k.getBoundingClientRect();
      ctx.showValueToast(`${code()}: ${ctx.formatParamValue(ps, k.value)}`, r.left + r.width / 2, r.top - 8);
    }
  });
  k.addEventListener("dblclick", () => ctx.showToast(`Reset ${code()} → ${ctx.formatParamValue(ps, ps.def)}`));
  // Mouse wheel fine-adjust on hover, as before.
  k.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    const span = ps.max - ps.min;
    const stepSize = ps.step || span * (e.shiftKey ? 0.005 : 0.022);
    const next = Math.max(ps.min, Math.min(ps.max, mod.params[ps.idx] + (e.deltaY < 0 ? 1 : -1) * stepSize));
    k.value = next;
    ctx.setModuleParam(mod.id, ps.idx, k.value);
  }, { passive: false });
  refs.knobs.set(ps.idx, { wrap: k, applyVisual: (v) => { k.value = v; } });
  return k;
}

function toggle(mod, ps, ctx, refs) {
  const t = createToggle({ label: ps.label, value: mod.params[ps.idx] >= 0.5, accent: ps.id === "run" || ps.id === "limiter" ? "#42D99B" : "#2f63ed" });
  t.onclick = () => {
    ctx.pushUndo();
    ctx.setModuleParam(mod.id, ps.idx, mod.params[ps.idx] >= 0.5 ? 0 : 1);
  };
  refs.switches.set(ps.idx, () => { t.value = mod.params[ps.idx] >= 0.5; });
  return t;
}

function momentary(mod, ps, ctx, refs) {
  const b = createButton({ label: ps.label, accent: "#FFB34D" });
  const lamp = b.querySelector(".lens");
  b.addEventListener("pointerdown", () => ctx.setModuleParam(mod.id, ps.idx, 1));
  b.addEventListener("pointerup", () => ctx.setModuleParam(mod.id, ps.idx, 0));
  b.addEventListener("pointerleave", () => { if (mod.params[ps.idx] >= 0.5) ctx.setModuleParam(mod.id, ps.idx, 0); });
  refs.switches.set(ps.idx, () => { if (lamp) lamp.lit = mod.params[ps.idx] >= 0.5; });
  return b;
}

function seqSteps(mod, spec, ctx, refs) {
  const grid = el("div", "line steps-grid");
  for (let i = 0; i < 8; i++) {
    const col = el("div", "step-col");
    const led = createLED("#42D99B", false);
    led.classList.add("step-led");
    const k = knob(mod, spec.params[i], 30, ctx, refs, spec.accent);
    const gIdx = 8 + i;
    const pad = el("button", "mode-pad");
    pad.type = "button";
    const update = () => {
      const m = Math.round(mod.params[gIdx]) % 4;
      pad.textContent = MODE_LABELS[m];
      pad.style.setProperty("--mode", MODE_LIGHTS[m]);
      pad.dataset.mode = String(m);
    };
    update();
    pad.addEventListener("click", (e) => {
      e.stopPropagation();
      ctx.pushUndo();
      ctx.setModuleParam(mod.id, gIdx, (Math.round(mod.params[gIdx]) + 1) % 4);
    });
    refs.switches.set(gIdx, update);
    col.append(led, k, pad);
    grid.append(col);
    refs.seqCols.push(col);
  }
  return grid;
}

function quantStrip(ctx, refs) {
  const well = el("div", "well quant-strip");
  for (let n = 0; n < 12; n++) {
    const cell = el("span", "quant-cell" + ([1, 3, 6, 8, 10].includes(n) ? " sharp" : ""), ctx.noteNames[n]);
    well.append(cell);
    refs.quantCells.push(cell);
  }
  return well;
}

function piano(ctx) {
  const keys = el("div", "piano");
  const whites = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
  const hints = ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", ""];
  whites.forEach((semi, i) => {
    const key = el("span", "key white", hints[i]);
    key.dataset.note = String(60 + semi);
    ctx.onPianoKey(key, 60 + semi);
    keys.append(key);
  });
  // Black keys sit between their white neighbours (index of the white key to their left).
  for (const [semi, left] of [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5], [13, 7], [15, 8]]) {
    const key = el("span", "key black");
    key.dataset.note = String(60 + semi);
    key.style.left = `calc(${((left + 1) / whites.length) * 100}% - 6%)`;
    ctx.onPianoKey(key, 60 + semi);
    keys.append(key);
  }
  return keys;
}

function drumPads(ctx) {
  const line = el("div", "line pads");
  for (const [label, note] of [["KICK", "Audition Kick"], ["SNARE", "Audition Snare"], ["HAT", "Audition Hi-Hat"]]) {
    const b = createButton({ label, accent: "#FF6678" });
    b.title = note;
    b.addEventListener("pointerdown", () => ctx.onAudition());
    line.append(b);
  }
  return line;
}

function mutes(mod, spec, ctx, refs) {
  const line = el("div", "line mutes");
  for (let ch = 0; ch < 4; ch++) {
    const idx = 8 + ch;
    const b = createButton({ label: `M${ch + 1}`, accent: "#FF6678" });
    const lamp = b.querySelector(".lens");
    const update = () => {
      const on = mod.params[idx] >= 0.5;
      if (lamp) lamp.lit = on;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    };
    update();
    b.addEventListener("click", () => {
      ctx.pushUndo();
      ctx.setModuleParam(mod.id, idx, mod.params[idx] >= 0.5 ? 0 : 1);
    });
    refs.switches.set(idx, update);
    line.append(b);
  }
  return line;
}

const series = (fn, n = 220) => Array.from({ length: n }, (_, i) => fn(i / (n - 1)));

// Displays that follow parameters (live ones are fed from the engine telemetry in app.js).
function refreshDisplay(mod, refs) {
  const d = refs.display;
  if (!d) return;
  const p = mod.params;
  switch (mod.type) {
    case "clock":
      d.update(p[0], 0);
      break;
    case "vco": {
      const cycles = 3 + Math.max(-36, Math.min(36, p[0])) / 18;
      const pw = p[2];
      d.update(series((x) => {
        const ph = (x * cycles) % 1;
        return 0.55 * (2 * ph - 1) + 0.3 * (ph < pw ? 1 : -1);
      }));
      break;
    }
    case "wavetable": {
      const morph = p[2] / 7;
      d.update([1, 2, 3].map((f) => series((x) => Math.sin(x * 7 * f + morph * 3) * (0.7 - f * 0.12) * (1 - 0.4 * p[3]))));
      break;
    }
    case "vcf": {
      const cut = Math.log(Math.max(25, p[0]) / 25) / Math.log(640);
      d.update(series((x) => -0.92 + 1.16 / (1 + Math.exp((x - cut) * 24)) + p[1] * 1.15 * Math.exp(-((x - cut + 0.05) ** 2) * 210)));
      break;
    }
    case "adsr": {
      const atk = 0.035 + Math.sqrt(p[0] / 3) * 0.2;
      const dec = atk + 0.1 + Math.sqrt(p[1] / 4) * 0.22;
      const rel = Math.max(0.1, 0.4 - 0.09 * Math.sqrt(p[3]));
      const s = p[2];
      const curve = 1 + 3 * p[4];
      d.update(series((x) => -1 + 1.88 * (x < atk ? x / atk : x < dec ? s + (1 - s) * ((dec - x) / (dec - atk)) ** curve : x < 1 - rel ? s : s * ((1 - x) / rel) ** 3)));
      break;
    }
    case "seq8":
      d.update(refs.playhead ?? 0, ...Array.from({ length: 8 }, (_, i) => p[i]));
      break;
    case "output":
      d.update(0, 0);
      break;
    default:
      if (VIEWS[mod.type]) {
        const spec = refs.spec;
        d.update(VIEWS[mod.type]((id) => p[spec.params.find((q) => q.id === id)?.idx ?? -1] ?? 0));
      }
  }
}
