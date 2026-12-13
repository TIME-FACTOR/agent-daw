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

export const PANEL_HP_PX = 20;
// Faceplate finishes a module or the whole rack can wear (the kit's themes.css draws each).
export const FINISHES = [
  { id: "obsidian", name: "Obsidian" },
  { id: "silver", name: "Raw Silver" },
  { id: "signal", name: "Signal" },
];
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
};

const MODE_LABELS = ["OFF", "ON", "ACC", "SLD"];
const MODE_LIGHTS = ["#3a3d42", "#42D99B", "#FFB34D", "#A78BFA"];

// Fewest jack rows wins; wider spacing breaks a tie. Crowded panels drop to 28 or 26 px cells.
function jackPlan(spec, width) {
  const nin = spec.inputs.length;
  const nout = spec.outputs.length;
  let best = null;
  for (const cell of [JACK_CELL, 28, 26]) {
    const cols = Math.max(3, Math.floor((width - 18) / cell));
    const plan = nin + nout <= cols
      ? { stacked: false, rows: nin + nout ? 1 : 0, cols }
      : { stacked: true, rows: Math.ceil(nin / cols) + Math.ceil(nout / cols), cols };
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
  }
}
