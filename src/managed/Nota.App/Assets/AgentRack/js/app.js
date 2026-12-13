// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Interactive Modular Studio & Live Producer Bot Choreography Engine
// [impl->req~ao-dec-1225~1] [impl->req~ao-dec-1226~1]

import {
  CABLE_PALETTE,
  defaultParamsFor,
  formatParamValue,
  HP_PX,
  MODULE_LIST,
  MODULE_SPECS,
  normToParam,
  NOTE_NAMES,
  paramToNorm,
  resolveParamSpec,
  resolvePortIndex,
  SIGNAL_COLORS,
  WAVETABLE_BANKS,
} from "./modules-spec.js";
import { clonePreset, FACTORY_PRESETS } from "./presets.js";
import { exportToVcvJson, importFromPatchJson } from "./vcv-compat.js";
import { AgentRackAudioHost } from "./audio-host.js";

const SCALE_MASKS = [
  0b111111111111,
  0b101010110101,
  0b010110101101,
  0b011010101101,
  0b010110101011,
  0b101011010101,
  0b010010101001,
  0b100110101101,
  0b000110001101,
  0b010101010101,
];

const QWERTY_NOTES = {
  KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65,
  KeyT: 66, KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71,
  KeyK: 72, KeyO: 73, KeyL: 74, KeyP: 75, Semicolon: 76,
};

const state = {
  patchId: "midnight-berlin-pulse",
  patchName: "Midnight Berlin Pulse",
  modules: [],
  cables: [],
  nextModuleId: 100,
  nextCableId: 100,
  zoom: 1,
  cableOpacity: 0.88,
  theme: "dark",
  hoveredCableId: null,
  undoStack: [],
  telemetry: {
    meterL: 0,
    meterR: 0,
    limiterGR: 0,
    dspLoad: 0,
    recording: false,
    recSeconds: 0,
    scope: new Float32Array(512),
    modules: {},
  },
  activeKeys: new Set(),
  producerBusy: false,
  bridgeConnected: false,
};

const dom = {
  presetSelect: document.getElementById("presetSelect"),
  audioToggleBtn: document.getElementById("audioToggleBtn"),
  audioLabel: document.getElementById("audioLabel"),
  bpmReadout: document.getElementById("bpmReadout"),
  recBtn: document.getElementById("recBtn"),
  recLabel: document.getElementById("recLabel"),
  topMeterL: document.getElementById("topMeterL"),
  topMeterR: document.getElementById("topMeterR"),
  dspReadout: document.getElementById("dspReadout"),
  addModuleBtn: document.getElementById("addModuleBtn"),
  chipVaultBtn: document.getElementById("chipVaultBtn"),
  chipImportInput: document.getElementById("chipImportInput"),
  closeDrawerBtn: document.getElementById("closeDrawerBtn"),
  moduleDrawer: document.getElementById("moduleDrawer"),
  moduleSearch: document.getElementById("moduleSearch"),
  moduleCatalogList: document.getElementById("moduleCatalogList"),
  cableOpacity: document.getElementById("cableOpacity"),
  zoomOutBtn: document.getElementById("zoomOutBtn"),
  zoomFitBtn: document.getElementById("zoomFitBtn"),
  zoomInBtn: document.getElementById("zoomInBtn"),
  undoBtn: document.getElementById("undoBtn"),
  vcvImportBtn: document.getElementById("vcvImportBtn"),
  vcvExportBtn: document.getElementById("vcvExportBtn"),
  fileImportInput: document.getElementById("fileImportInput"),
  themeBtn: document.getElementById("themeBtn"),
  producerStatusBtn: document.getElementById("producerStatusBtn"),
  producerDot: document.getElementById("producerDot"),
  producerStatusLabel: document.getElementById("producerStatusLabel"),
  producerHud: document.getElementById("producerHud"),
  closeHudBtn: document.getElementById("closeHudBtn"),
  producerFeed: document.getElementById("producerFeed"),
  viewport: document.getElementById("viewport"),
  stage: document.getElementById("stage"),
  row0: document.getElementById("rowModules0"),
  row1: document.getElementById("rowModules1"),
  cableLayer: document.getElementById("cableLayer"),
  cablesGroup: document.getElementById("cablesGroup"),
  dragCableGroup: document.getElementById("dragCableGroup"),
  botCursor: document.getElementById("botCursor"),
  botCursorLabel: document.getElementById("botCursorLabel"),
  valueToast: document.getElementById("valueToast"),
  cableTooltip: document.getElementById("cableTooltip"),
  engineStatus: document.getElementById("engineStatus"),
  patchCounts: document.getElementById("patchCounts"),
  midiStatus: document.getElementById("midiStatus"),
};

// Maps for fast live updates without full DOM re-render
const moduleDom = new Map(); // id -> { el, knobs: Map<idx, obj>, canvases: {}, jacks: {}, seqCols: [], vuCols: [] }
let dragPatch = null; // { fromDir, moduleId, portIdx, color, x, y, existingCableId }
let botCursorHideTimer = null;
let botPos = { x: 240, y: 180 };
let statePushTimer = null;

// ==================== AUDIO HOST ====================
const audio = new AgentRackAudioHost({
  onStatus: (text) => {
    dom.engineStatus.textContent = text;
  },
  onMidiStatus: (devices) => {
    dom.midiStatus.textContent =
      devices.length > 0
        ? `MIDI: ${devices[0]} + QWERTY A–K`
        : "QWERTY Keys A–K active";
  },
  onTelemetry: (tel) => {
    state.telemetry = tel;
  },
  onRecordingComplete: async (wavBlob, durationSec) => {
    dom.recBtn.classList.remove("recording");
    dom.recLabel.textContent = "REC";
    const filename = `agent-rack-${slugify(state.patchName)}-${Date.now()}.wav`;

    // Try sending bounce to AGENT DAW bridge first, also offer direct download
    try {
      const res = await fetch(`/v1/bounce?name=${encodeURIComponent(filename)}`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: wavBlob,
      });
      if (res.ok) {
        const info = await res.json();
        showToast(`Saved ${durationSec.toFixed(1)}s WAV to AGENT DAW Bounces: ${info.file || filename}`);
        logProducerAction(`Bounced ${durationSec.toFixed(1)}s stereo WAV → AGENT DAW`, true);
        return;
      }
    } catch {
      // Standalone browser fallback: trigger local download
    }
    downloadBlob(wavBlob, filename);
    showToast(`Exported ${durationSec.toFixed(1)}s WAV (${filename})`);
  },
});

function slugify(s) {
  return String(s || "patch")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "patch";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ==================== UNDO / STATE SNAPSHOT ====================
function pushUndo() {
  state.undoStack.push({
    patchId: state.patchId,
    patchName: state.patchName,
    modules: state.modules.map((m) => ({ ...m, params: [...m.params] })),
    cables: state.cables.map((c) => ({ ...c })),
  });
  if (state.undoStack.length > 40) state.undoStack.shift();
}

function undo() {
  const prev = state.undoStack.pop();
  if (!prev) return;
  state.patchId = prev.patchId;
  state.patchName = prev.patchName;
  state.modules = prev.modules;
  state.cables = prev.cables;
  renderAll();
  audio.syncGraph(state);
  scheduleStateSync();
  showToast("Undid last change");
}

function nextFreeHp(row, hpWidth, ignoreModuleId = -1) {
  const rowMods = state.modules
    .filter((m) => m.row === row && m.id !== ignoreModuleId)
    .sort((a, b) => a.hpX - b.hpX);
  let cursor = 0;
  for (const m of rowMods) {
    const w = MODULE_SPECS[m.type]?.hp ?? 10;
    if (cursor + hpWidth <= m.hpX) return cursor;
    cursor = Math.max(cursor, m.hpX + w);
  }
  return cursor;
}

function packRowNoOverlap(row) {
  const rowMods = state.modules
    .filter((m) => m.row === row)
    .sort((a, b) => a.hpX - b.hpX);
  let cursor = 0;
  for (const m of rowMods) {
    if (m.hpX < cursor) m.hpX = cursor;
    const w = MODULE_SPECS[m.type]?.hp ?? 10;
    cursor = m.hpX + w;
  }
}

function recomputeIds() {
  state.nextModuleId = state.modules.reduce((mx, m) => Math.max(mx, m.id), 0) + 1;
  state.nextCableId = state.cables.reduce((mx, c) => Math.max(mx, c.id), 0) + 1;
}

// ==================== MODULE OPERATIONS ====================
function loadPreset(presetId, { saveUndo = true } = {}) {
  if (saveUndo && state.modules.length > 0) pushUndo();
  const p = clonePreset(presetId);
  state.patchId = p.id;
  state.patchName = p.name;
  state.modules = p.modules;
  state.cables = p.cables;
  recomputeIds();
  dom.presetSelect.value = p.id;
  renderAll();
  audio.syncGraph(state);
  scheduleStateSync();
  return p;
}

function addModule(type, opts = {}) {
  const spec = MODULE_SPECS[type];
  if (!spec) throw new Error(`Unknown module type: ${type}`);
  if (opts.saveUndo !== false) pushUndo();

  const row = opts.row === 0 || opts.row === 1
    ? opts.row
    : (nextFreeHp(0, spec.hp) <= nextFreeHp(1, spec.hp) ? 0 : 1);
  const hpX = typeof opts.hpX === "number" ? Math.max(0, Math.round(opts.hpX)) : nextFreeHp(row, spec.hp);
  const id = typeof opts.id === "number" && !state.modules.some((m) => m.id === opts.id)
    ? opts.id
    : state.nextModuleId++;
  const params = defaultParamsFor(type);
  if (opts.params && typeof opts.params === "object") {
    if (Array.isArray(opts.params)) {
      for (let i = 0; i < Math.min(params.length, opts.params.length); i++) {
        params[i] = Number(opts.params[i]);
      }
    } else {
      for (const [k, v] of Object.entries(opts.params)) {
        const ps = resolveParamSpec(spec, k);
        if (ps) params[ps.idx] = Math.max(ps.min, Math.min(ps.max, Number(v)));
      }
    }
  }

  const mod = { id, type, row, hpX, params };
  state.modules.push(mod);
  packRowNoOverlap(row);
  recomputeIds();
  renderAll(opts.fromBot ? id : null);
  audio.addModule(mod);
  scheduleStateSync();
  return mod;
}

function removeModule(id, { saveUndo = true } = {}) {
  const idx = state.modules.findIndex((m) => m.id === id);
  if (idx < 0) return false;
  if (saveUndo) pushUndo();
  state.modules.splice(idx, 1);
  state.cables = state.cables.filter((c) => c.srcModule !== id && c.dstModule !== id);
  renderAll();
  audio.removeModule(id);
  scheduleStateSync();
  return true;
}

function setModuleParam(moduleId, paramRef, value, { syncAudio = true } = {}) {
  const mod = state.modules.find((m) => m.id === moduleId);
  if (!mod) return null;
  const spec = MODULE_SPECS[mod.type];
  const ps = resolveParamSpec(spec, paramRef);
  if (!ps) return null;
  const clamped = Math.max(ps.min, Math.min(ps.max, Number(value)));
  mod.params[ps.idx] = clamped;
  if (syncAudio) audio.setParam(moduleId, ps.idx, clamped);
  updateModuleParamVisual(mod, ps);
  if (mod.type === "clock" && ps.idx === 0) {
    dom.bpmReadout.textContent = clamped.toFixed(1);
  }
  scheduleStateSync();
  return { mod, ps, value: clamped };
}

function addCable(srcModule, srcPortRef, dstModule, dstPortRef, opts = {}) {
  const sm = state.modules.find((m) => m.id === srcModule);
  const dm = state.modules.find((m) => m.id === dstModule);
  if (!sm || !dm) throw new Error("Source or destination module not found.");
  const srcSpec = MODULE_SPECS[sm.type];
  const dstSpec = MODULE_SPECS[dm.type];
  const srcPort = resolvePortIndex(srcSpec, "out", srcPortRef);
  const dstPort = resolvePortIndex(dstSpec, "in", dstPortRef);
  if (srcPort < 0 || dstPort < 0) {
    throw new Error(`Invalid port reference (${srcPortRef} -> ${dstPortRef}).`);
  }
  // Prevent exact duplicate cable
  const existing = state.cables.find(
    (c) =>
      c.srcModule === srcModule &&
      c.srcPort === srcPort &&
      c.dstModule === dstModule &&
      c.dstPort === dstPort
  );
  if (existing) return existing;
  if (opts.saveUndo !== false) pushUndo();

  const portDef = srcSpec.outputs.find((p) => p.idx === srcPort);
  const color =
    opts.color ||
    SIGNAL_COLORS[portDef?.signal] ||
    CABLE_PALETTE[state.cables.length % CABLE_PALETTE.length];
  const cable = {
    id: state.nextCableId++,
    srcModule,
    srcPort,
    dstModule,
    dstPort,
    color,
  };
  state.cables.push(cable);
  audio.addCable(cable);
  updateJackConnectedStates();
  renderCables();
  updateStatusCounts();
  scheduleStateSync();
  return cable;
}

function removeCable(cableId, { saveUndo = true } = {}) {
  const idx = state.cables.findIndex((c) => c.id === cableId);
  if (idx < 0) return false;
  if (saveUndo) pushUndo();
  state.cables.splice(idx, 1);
  audio.removeCable(cableId);
  updateJackConnectedStates();
  renderCables();
  updateStatusCounts();
  scheduleStateSync();
  return true;
}

// ==================== HARDWARE SVG KNOB BUILDER ====================
function createKnob(mod, ps, compact = false) {
  const wrap = document.createElement("div");
  wrap.className = `ar-knob-wrap${compact ? " compact" : ""}`;
  wrap.dataset.modId = String(mod.id);
  wrap.dataset.paramIdx = String(ps.idx);

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.classList.add("ar-knob-svg");

  const trackArc = document.createElementNS(svgNS, "path");
  trackArc.setAttribute("fill", "none");
  trackArc.setAttribute("stroke", "var(--ar-knob-ring)");
  trackArc.setAttribute("stroke-width", "2.6");
  trackArc.setAttribute("stroke-linecap", "round");
  trackArc.setAttribute("d", describeArc(20, 20, 17, -135, 135));

  const valArc = document.createElementNS(svgNS, "path");
  valArc.setAttribute("fill", "none");
  valArc.setAttribute("stroke", MODULE_SPECS[mod.type]?.accent || "var(--ar-accent)");
  valArc.setAttribute("stroke-width", "2.8");
  valArc.setAttribute("stroke-linecap", "round");

  const cap = document.createElementNS(svgNS, "circle");
  cap.setAttribute("cx", "20");
  cap.setAttribute("cy", "20");
  cap.setAttribute("r", "12.5");
  cap.setAttribute("fill", "var(--ar-surface-raised)");
  cap.setAttribute("stroke", "var(--ar-panel-border)");
  cap.setAttribute("stroke-width", "1.2");

  const innerCap = document.createElementNS(svgNS, "circle");
  innerCap.setAttribute("cx", "20");
  innerCap.setAttribute("cy", "20");
  innerCap.setAttribute("r", "10.2");
  innerCap.setAttribute("fill", "rgba(0,0,0,0.28)");

  const pointer = document.createElementNS(svgNS, "line");
  pointer.setAttribute("x1", "20");
  pointer.setAttribute("y1", "20");
  pointer.setAttribute("x2", "20");
  pointer.setAttribute("y2", "10");
  pointer.setAttribute("stroke", "var(--ar-text-primary)");
  pointer.setAttribute("stroke-width", "2");
  pointer.setAttribute("stroke-linecap", "round");

  svg.append(trackArc, valArc, cap, innerCap, pointer);

  const labelEl = document.createElement("div");
  labelEl.className = "ar-knob-label";
  labelEl.textContent = ps.label;

  const valEl = document.createElement("div");
  valEl.className = "ar-knob-val ar-mono";

  wrap.append(svg, labelEl, valEl);

  const applyVisual = (v) => {
    const norm = paramToNorm(ps, v);
    const angle = -135 + norm * 270;
    pointer.setAttribute("transform", `rotate(${angle.toFixed(1)} 20 20)`);
    const endAngle = Math.max(-134.5, angle);
    valArc.setAttribute("d", describeArc(20, 20, 17, -135, endAngle));
    valEl.textContent = formatParamValue(ps, v);
  };
  applyVisual(mod.params[ps.idx]);

  // Smooth vertical drag + Shift micro precision
  wrap.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    wrap.setPointerCapture(e.pointerId);
    const startY = e.clientY;
    const startNorm = paramToNorm(ps, mod.params[ps.idx]);
    pushUndo();

    const onMove = (ev) => {
      const sens = ev.shiftKey ? 700 : 155;
      const nextNorm = Math.max(0, Math.min(1, startNorm + (startY - ev.clientY) / sens));
      const nextVal = normToParam(ps, nextNorm);
      setModuleParam(mod.id, ps.idx, nextVal);
      showValueToast(`${MODULE_SPECS[mod.type].code} · ${ps.label}: ${formatParamValue(ps, nextVal)}`, ev.clientX, ev.clientY - 28);
    };
    const onUp = () => {
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerup", onUp);
      hideValueToast();
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerup", onUp);
  });

  // Double-click resets to factory default
  wrap.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    pushUndo();
    setModuleParam(mod.id, ps.idx, ps.def);
    showToast(`Reset ${MODULE_SPECS[mod.type].code} ${ps.label} → ${formatParamValue(ps, ps.def)}`);
  });

  // Mouse wheel fine-adjust on hover
  wrap.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    const stepNorm = e.shiftKey ? 0.005 : 0.022;
    const dir = e.deltaY < 0 ? 1 : -1;
    const nextVal = normToParam(ps, paramToNorm(ps, mod.params[ps.idx]) + dir * stepNorm);
    setModuleParam(mod.id, ps.idx, nextVal);
  }, { passive: false });

  return { wrap, applyVisual };
}

function polarToCartesian(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const s = polarToCartesian(cx, cy, r, endDeg);
  const e = polarToCartesian(cx, cy, r, startDeg);
  const large = endDeg - startDeg <= 180 ? "0" : "1";
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 0 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

// ==================== MODULE FACEPLATE RENDERER ====================
function renderAll(spawnedModId = null) {
  dom.row0.innerHTML = "";
  dom.row1.innerHTML = "";
  moduleDom.clear();

  for (const mod of state.modules) {
    const spec = MODULE_SPECS[mod.type];
    if (!spec) continue;
    const el = document.createElement("article");
    el.className = `ar-module${mod.id === spawnedModId ? " bot-spawn bot-highlight" : ""}`;
    el.dataset.modId = String(mod.id);
    el.style.width = `${spec.hp * HP_PX}px`;
    el.style.left = `${mod.hpX * HP_PX}px`;

    const refs = {
      el,
      knobs: new Map(),
      switches: new Map(),
      jacks: { in: new Map(), out: new Map() },
      oledCanvas: null,
      seqCols: [],
      vuCols: [],
      quantCells: [],
      clockLed: null,
      clockBpmEl: null,
      wtBankEl: null,
    };

    // Header Bar with Torx screws & drag handle
    const head = document.createElement("div");
    head.className = "ar-mod-head";
    head.innerHTML = `
      <span class="ar-screw"></span>
      <div class="ar-mod-ident">
        <span class="ar-mod-stripe" style="background:${spec.accent}"></span>
        <span class="ar-mod-code">${spec.code}</span>
      </div>
      <button class="ar-mod-remove" title="Remove ${spec.name}">✕</button>
      <span class="ar-screw"></span>
    `;
    head.querySelector(".ar-mod-remove").addEventListener("click", (e) => {
      e.stopPropagation();
      removeModule(mod.id);
    });
    attachModuleDrag(head, mod, el);

    const body = document.createElement("div");
    body.className = "ar-mod-body";

    // Build bespoke module faceplates
    buildModuleBody(mod, spec, body, refs);

    // Patch Bay (Inputs + Highlighted Outputs)
    const patchbay = document.createElement("div");
    patchbay.className = "ar-patchbay";

    if (spec.inputs.length > 0) {
      const inRow = document.createElement("div");
      inRow.className = "ar-jack-row inputs";
      for (const port of spec.inputs) {
        const j = createJack(mod, port, "in");
        refs.jacks.in.set(port.idx, j.jack);
        inRow.appendChild(j.wrap);
      }
      patchbay.appendChild(inRow);
    }

    if (spec.outputs.length > 0) {
      const outRow = document.createElement("div");
      outRow.className = "ar-jack-row outputs";
      for (const port of spec.outputs) {
        const j = createJack(mod, port, "out");
        refs.jacks.out.set(port.idx, j.jack);
        outRow.appendChild(j.wrap);
      }
      patchbay.appendChild(outRow);
    }

    body.appendChild(patchbay);
    el.append(head, body);

    const targetRow = mod.row === 1 ? dom.row1 : dom.row0;
    targetRow.appendChild(el);
    moduleDom.set(mod.id, refs);

    if (mod.id === spawnedModId) {
      setTimeout(() => el.classList.remove("bot-highlight", "bot-spawn"), 1400);
    }
  }

  // Update BPM readout from first Clock
  const clk = state.modules.find((m) => m.type === "clock");
  if (clk) dom.bpmReadout.textContent = Number(clk.params[0] || 126).toFixed(1);

  updateJackConnectedStates();
  requestAnimationFrame(() => renderCables());
  updateStatusCounts();
}

function buildModuleBody(mod, spec, body, refs) {
  if (mod.type === "clock") {
    const oled = document.createElement("div");
    oled.className = "ar-oled";
    oled.innerHTML = `
      <div class="ar-oled-row">
        <span class="ar-oled-big ar-mono">${Number(mod.params[0]).toFixed(1)}</span>
        <span class="ar-dot" style="background:#ffb34d"></span>
      </div>
      <div class="ar-oled-sub">MASTER SYNC · 16TH</div>
    `;
    refs.clockBpmEl = oled.querySelector(".ar-oled-big");
    refs.clockLed = oled.querySelector(".ar-dot");
    body.appendChild(oled);
    appendStandardControls(mod, spec, body, refs, 2);
    return;
  }

  if (mod.type === "vco" || mod.type === "wavetable" || mod.type === "vcf" || mod.type === "adsr" || mod.type === "euclid") {
    const oled = document.createElement("div");
    oled.className = "ar-oled";
    oled.style.height = mod.type === "euclid" ? "86px" : "56px";
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = mod.type === "euclid" ? 136 : 92;
    oled.appendChild(canvas);
    if (mod.type === "wavetable") {
      const tag = document.createElement("div");
      tag.className = "ar-oled-sub";
      tag.style.position = "absolute";
      tag.style.left = "6px";
      tag.style.top = "4px";
      tag.textContent = WAVETABLE_BANKS[Math.round(mod.params[2]) % WAVETABLE_BANKS.length];
      refs.wtBankEl = tag;
      oled.appendChild(tag);
    }
    refs.oledCanvas = canvas;
    body.appendChild(oled);
    appendStandardControls(mod, spec, body, refs, mod.type === "euclid" ? 3 : 2);
    drawStaticModuleOled(mod, refs);
    return;
  }

  if (mod.type === "seq8") {
    const seqGrid = document.createElement("div");
    seqGrid.className = "ar-seq-grid";
    const modeLabels = ["OFF", "ON", "ACC", "SLD"];
    for (let i = 0; i < 8; i++) {
      const col = document.createElement("div");
      col.className = "ar-seq-col";
      const led = document.createElement("div");
      led.className = "ar-seq-led";
      const pitchSpec = spec.params[i];
      const knob = createKnob(mod, pitchSpec, true);
      refs.knobs.set(pitchSpec.idx, knob);

      const pad = document.createElement("button");
      const gIdx = 8 + i;
      const updatePad = () => {
        const m = Math.round(mod.params[gIdx]) % 4;
        pad.className = `ar-seq-pad mode-${m}`;
        pad.textContent = modeLabels[m];
      };
      updatePad();
      pad.addEventListener("click", (e) => {
        e.stopPropagation();
        pushUndo();
        const next = (Math.round(mod.params[gIdx]) + 1) % 4;
        setModuleParam(mod.id, gIdx, next);
      });
      refs.switches.set(gIdx, updatePad);

      col.append(led, knob.wrap, pad);
      seqGrid.appendChild(col);
      refs.seqCols.push(col);
    }
    body.appendChild(seqGrid);

    const ctrlRow = document.createElement("div");
    ctrlRow.className = "ar-knob-grid cols-4";
    for (const idx of [16, 17, 18, 19]) {
      const ps = spec.params.find((p) => p.idx === idx);
      const k = createKnob(mod, ps, true);
      refs.knobs.set(ps.idx, k);
      ctrlRow.appendChild(k.wrap);
    }
    body.appendChild(ctrlRow);
    return;
  }

  if (mod.type === "quantizer") {
    const strip = document.createElement("div");
    strip.className = "ar-quant-strip";
    for (let n = 0; n < 12; n++) {
      const cell = document.createElement("div");
      cell.className = "ar-quant-cell";
      cell.textContent = NOTE_NAMES[n];
      strip.appendChild(cell);
      refs.quantCells.push(cell);
    }
    body.appendChild(strip);
    updateQuantizerStrip(mod, refs);
    appendStandardControls(mod, spec, body, refs, 2);
    return;
  }

  if (mod.type === "drum") {
    const pads = document.createElement("div");
    pads.className = "ar-switch-row";
    const voices = [
      { label: "KICK", idx: 0, note: "Audition Kick" },
      { label: "SNARE", idx: 1, note: "Audition Snare" },
      { label: "HAT", idx: 2, note: "Audition Hi-Hat" },
    ];
    for (const v of voices) {
      const btn = document.createElement("button");
      btn.className = "ar-switch-btn coral";
      btn.textContent = v.label;
      btn.title = v.note;
      btn.addEventListener("pointerdown", async () => {
        if (!audio.running) await toggleAudio(true);
        // Quick visual pulse & nudge internal drum by sending a brief manual trigger via pitch accent
        btn.classList.add("on");
        setTimeout(() => btn.classList.remove("on"), 130);
      });
      pads.appendChild(btn);
    }
    body.appendChild(pads);
    appendStandardControls(mod, spec, body, refs, 3);
    return;
  }

  if (mod.type === "scope") {
    const oled = document.createElement("div");
    oled.className = "ar-oled";
    oled.style.height = "148px";
    const canvas = document.createElement("canvas");
    canvas.width = 420;
    canvas.height = 240;
    oled.appendChild(canvas);
    refs.oledCanvas = canvas;
    body.appendChild(oled);
    appendStandardControls(mod, spec, body, refs, 3);
    return;
  }

  if (mod.type === "midi") {
    const piano = document.createElement("div");
    piano.className = "ar-piano";
    const whiteSemis = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
    const whiteHints = ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", ""];
    whiteSemis.forEach((semi, idx) => {
      const key = document.createElement("div");
      key.className = "ar-key-white";
      key.dataset.note = String(60 + semi);
      key.textContent = whiteHints[idx];
      bindPianoKey(key, 60 + semi);
      piano.appendChild(key);
    });
    const blackDefs = [
      { semi: 1, left: 15 }, { semi: 3, left: 36 },
      { semi: 6, left: 77 }, { semi: 8, left: 97 }, { semi: 10, left: 118 },
      { semi: 13, left: 159 }, { semi: 15, left: 180 },
    ];
    for (const b of blackDefs) {
      const key = document.createElement("div");
      key.className = "ar-key-black";
      key.dataset.note = String(60 + b.semi);
      key.style.left = `${b.left}px`;
      bindPianoKey(key, 60 + b.semi);
      piano.appendChild(key);
    }
    body.appendChild(piano);
    appendStandardControls(mod, spec, body, refs, 2);
    return;
  }

  if (mod.type === "output") {
    const vu = document.createElement("div");
    vu.className = "ar-vu-pair";
    for (let ch = 0; ch < 2; ch++) {
      const col = document.createElement("div");
      col.className = "ar-vu-col";
      const segs = [];
      for (let s = 0; s < 14; s++) {
        const seg = document.createElement("div");
        seg.className = "ar-vu-seg";
        col.appendChild(seg);
        segs.push(seg);
      }
      vu.appendChild(col);
      refs.vuCols.push(segs);
    }
    body.appendChild(vu);
    appendStandardControls(mod, spec, body, refs, 1);
    return;
  }

  if (mod.type === "mixer") {
    const muteRow = document.createElement("div");
    muteRow.className = "ar-switch-row";
    for (let ch = 0; ch < 4; ch++) {
      const mIdx = 8 + ch;
      const btn = document.createElement("button");
      btn.className = "ar-switch-btn coral";
      btn.textContent = `M${ch + 1}`;
      const upd = () => btn.classList.toggle("on", mod.params[mIdx] >= 0.5);
      upd();
      btn.addEventListener("click", () => {
        setModuleParam(mod.id, mIdx, mod.params[mIdx] >= 0.5 ? 0 : 1);
      });
      refs.switches.set(mIdx, upd);
      muteRow.appendChild(btn);
    }
    body.appendChild(muteRow);
    appendStandardControls(mod, spec, body, refs, 3);
    return;
  }

  appendStandardControls(mod, spec, body, refs, spec.hp >= 12 ? 3 : 2);
}

function appendStandardControls(mod, spec, body, refs, cols = 2) {
  const knobs = spec.params.filter((p) => !p.toggle && !p.momentary && !p.hiddenKnob);
  const toggles = spec.params.filter((p) => (p.toggle || p.momentary) && !p.hiddenKnob);

  if (knobs.length > 0) {
    const grid = document.createElement("div");
    grid.className = `ar-knob-grid cols-${cols}`;
    const compact = knobs.length >= 6;
    for (const ps of knobs) {
      const k = createKnob(mod, ps, compact);
      refs.knobs.set(ps.idx, k);
      grid.appendChild(k.wrap);
    }
    body.appendChild(grid);
  }

  if (toggles.length > 0) {
    const row = document.createElement("div");
    row.className = "ar-switch-row";
    for (const ps of toggles) {
      const btn = document.createElement("button");
      btn.className = `ar-switch-btn${ps.id === "run" || ps.id === "limiter" ? " emerald" : ""}`;
      btn.textContent = ps.label;
      const upd = () => btn.classList.toggle("on", mod.params[ps.idx] >= 0.5);
      upd();
      if (ps.momentary) {
        btn.addEventListener("pointerdown", () => setModuleParam(mod.id, ps.idx, 1));
        btn.addEventListener("pointerup", () => setModuleParam(mod.id, ps.idx, 0));
        btn.addEventListener("pointerleave", () => {
          if (mod.params[ps.idx] >= 0.5) setModuleParam(mod.id, ps.idx, 0);
        });
      } else {
        btn.addEventListener("click", () => {
          pushUndo();
          setModuleParam(mod.id, ps.idx, mod.params[ps.idx] >= 0.5 ? 0 : 1);
        });
      }
      refs.switches.set(ps.idx, upd);
      row.appendChild(btn);
    }
    body.appendChild(row);
  }
}

function bindPianoKey(el, note) {
  const down = async (e) => {
    e.stopPropagation();
    if (!audio.running) await toggleAudio(true);
    el.classList.add("active");
    audio.midiNoteOn(note, 0.92);
  };
  const up = () => {
    el.classList.remove("active");
    audio.midiNoteOff(note);
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointerleave", up);
}

function updateModuleParamVisual(mod, ps) {
  const refs = moduleDom.get(mod.id);
  if (!refs) return;
  const k = refs.knobs.get(ps.idx);
  if (k) k.applyVisual(mod.params[ps.idx]);
  const sw = refs.switches.get(ps.idx);
  if (sw) sw();
  if (mod.type === "clock" && refs.clockBpmEl && ps.idx === 0) {
    refs.clockBpmEl.textContent = Number(mod.params[0]).toFixed(1);
  }
  if (mod.type === "wavetable" && refs.wtBankEl) {
    refs.wtBankEl.textContent = WAVETABLE_BANKS[Math.round(mod.params[2]) % WAVETABLE_BANKS.length];
  }
  if (mod.type === "quantizer") updateQuantizerStrip(mod, refs);
  drawStaticModuleOled(mod, refs);
}

function updateQuantizerStrip(mod, refs) {
  const mask = SCALE_MASKS[Math.round(mod.params[0]) % SCALE_MASKS.length];
  const root = ((Math.round(mod.params[1]) % 12) + 12) % 12;
  refs.quantCells.forEach((cell, n) => {
    const deg = ((n - root) % 12 + 12) % 12;
    cell.classList.toggle("in-scale", (mask & (1 << deg)) !== 0);
  });
}

// ==================== MODULE DRAG-TO-REORDER ====================
function attachModuleDrag(head, mod, el) {
  head.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".ar-mod-remove")) return;
    e.stopPropagation();
    head.setPointerCapture(e.pointerId);
    el.classList.add("dragging");
    const startX = e.clientX;
    const origHp = mod.hpX;
    pushUndo();

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / state.zoom;
      const nextHp = Math.max(0, Math.round(origHp + dx / HP_PX));
      mod.hpX = nextHp;
      el.style.left = `${nextHp * HP_PX}px`;
      renderCables();
    };
    const onUp = () => {
      el.classList.remove("dragging");
      head.removeEventListener("pointermove", onMove);
      head.removeEventListener("pointerup", onUp);
      packRowNoOverlap(mod.row);
      for (const m of state.modules) {
        const ref = moduleDom.get(m.id);
        if (ref) ref.el.style.left = `${m.hpX * HP_PX}px`;
      }
      renderCables();
      scheduleStateSync();
    };
    head.addEventListener("pointermove", onMove);
    head.addEventListener("pointerup", onUp);
  });
}

// ==================== PATCH JACKS & PHYSICS CABLES ====================
function createJack(mod, port, direction) {
  const wrap = document.createElement("div");
  wrap.className = "ar-jack-wrap";
  const jack = document.createElement("div");
  jack.className = "ar-jack";
  jack.dataset.modId = String(mod.id);
  jack.dataset.portIdx = String(port.idx);
  jack.dataset.dir = direction;
  jack.style.setProperty("--jack-color", SIGNAL_COLORS[port.signal] || "#2F63ED");

  const lbl = document.createElement("span");
  lbl.className = "ar-jack-label";
  lbl.textContent = port.label;
  wrap.append(jack, lbl);

  jack.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const pos = getJackStageCenter(mod.id, direction, port.idx);
    if (!pos) return;

    // If dragging an already-plugged INPUT jack, grab that cable to re-route or unplug
    let existingCableId = null;
    let fromDir = direction;
    let fromMod = mod.id;
    let fromPort = port.idx;
    let color = SIGNAL_COLORS[port.signal] || CABLE_PALETTE[0];

    if (direction === "in") {
      const plugged = state.cables.find(
        (c) => c.dstModule === mod.id && c.dstPort === port.idx
      );
      if (plugged) {
        existingCableId = plugged.id;
        fromDir = "out";
        fromMod = plugged.srcModule;
        fromPort = plugged.srcPort;
        color = plugged.color;
        removeCable(plugged.id, { saveUndo: true });
      }
    }

    dragPatch = {
      fromDir,
      moduleId: fromMod,
      portIdx: fromPort,
      color,
      curX: pos.x,
      curY: pos.y,
      existingCableId,
    };
    window.addEventListener("pointermove", onPatchDragMove);
    window.addEventListener("pointerup", onPatchDragUp);
    renderDragCable();
  });

  jack.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const match = state.cables.find((c) =>
      direction === "in"
        ? c.dstModule === mod.id && c.dstPort === port.idx
        : c.srcModule === mod.id && c.srcPort === port.idx
    );
    if (match) removeCable(match.id);
  });

  return { wrap, jack };
}

function clientToStage(clientX, clientY) {
  const rect = dom.stage.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / state.zoom,
    y: (clientY - rect.top) / state.zoom,
  };
}

function getJackStageCenter(modId, dir, portIdx) {
  const ref = moduleDom.get(modId);
  const el = ref?.jacks?.[dir]?.get(portIdx);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const sr = dom.stage.getBoundingClientRect();
  return {
    x: (r.left + r.width * 0.5 - sr.left) / state.zoom,
    y: (r.top + r.height * 0.5 - sr.top) / state.zoom,
  };
}

function onPatchDragMove(e) {
  if (!dragPatch) return;
  const pt = clientToStage(e.clientX, e.clientY);
  dragPatch.curX = pt.x;
  dragPatch.curY = pt.y;
  renderDragCable();

  // Highlight valid compatible drop target
  document.querySelectorAll(".ar-jack.drop-target").forEach((el) => el.classList.remove("drop-target"));
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".ar-jack");
  if (target && target.dataset.dir !== dragPatch.fromDir) {
    target.classList.add("drop-target");
  }
}

function onPatchDragUp(e) {
  window.removeEventListener("pointermove", onPatchDragMove);
  window.removeEventListener("pointerup", onPatchDragUp);
  document.querySelectorAll(".ar-jack.drop-target").forEach((el) => el.classList.remove("drop-target"));

  const active = dragPatch;
  dragPatch = null;
  dom.dragCableGroup.innerHTML = "";
  if (!active) return;

  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".ar-jack");
  if (!target || target.dataset.dir === active.fromDir) return;

  const tMod = Number(target.dataset.modId);
  const tPort = Number(target.dataset.portIdx);
  if (active.fromDir === "out") {
    addCable(active.moduleId, active.portIdx, tMod, tPort, { color: active.color });
  } else {
    addCable(tMod, tPort, active.moduleId, active.portIdx, { color: active.color });
  }
}

function catenaryPath(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const sag = Math.min(210, 34 + dist * 0.28);
  const mx = (x1 + x2) * 0.5;
  const my = Math.max(y1, y2) + sag * 0.62;
  const cx1 = x1 + dx * 0.25;
  const cy1 = y1 + sag * 0.58;
  const cx2 = x2 - dx * 0.25;
  const cy2 = y2 + sag * 0.58;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${mx.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`.replace(
    `${mx.toFixed(1)} ${my.toFixed(1)}`,
    `${cx2.toFixed(1)} ${cy2.toFixed(1)}`
  );
}

function renderDragCable() {
  if (!dragPatch) return;
  const start = getJackStageCenter(dragPatch.moduleId, dragPatch.fromDir, dragPatch.portIdx);
  if (!start) return;
  const d = catenaryPath(start.x, start.y, dragPatch.curX, dragPatch.curY);
  dom.dragCableGroup.innerHTML = `
    <path d="${d}" class="ar-cable-stroke" stroke="${dragPatch.color}" opacity="0.95" filter="url(#cableGlow)" />
    <circle cx="${start.x}" cy="${start.y}" r="5.5" fill="${dragPatch.color}" class="ar-cable-plug" />
    <circle cx="${dragPatch.curX}" cy="${dragPatch.curY}" r="5.5" fill="${dragPatch.color}" class="ar-cable-plug" />
  `;
}

function renderCables() {
  const svgNS = "http://www.w3.org/2000/svg";
  dom.cablesGroup.innerHTML = "";
  const hovered = state.hoveredCableId;

  for (const c of state.cables) {
    const p1 = getJackStageCenter(c.srcModule, "out", c.srcPort);
    const p2 = getJackStageCenter(c.dstModule, "in", c.dstPort);
    if (!p1 || !p2) continue;

    const g = document.createElementNS(svgNS, "g");
    g.classList.add("ar-cable-group");
    if (hovered !== null && hovered !== c.id) g.classList.add("dimmed");
    if (hovered === c.id) g.classList.add("hovered");

    const d = catenaryPath(p1.x, p1.y, p2.x, p2.y);

    const stroke = document.createElementNS(svgNS, "path");
    stroke.setAttribute("d", d);
    stroke.setAttribute("stroke", c.color || "#2F63ED");
    stroke.setAttribute("opacity", String(state.cableOpacity));
    stroke.setAttribute("filter", "url(#cableShadow)");
    stroke.classList.add("ar-cable-stroke");

    const sheen = document.createElementNS(svgNS, "path");
    sheen.setAttribute("d", d);
    sheen.setAttribute("opacity", String(state.cableOpacity * 0.8));
    sheen.classList.add("ar-cable-sheen");

    const hit = document.createElementNS(svgNS, "path");
    hit.setAttribute("d", d);
    hit.classList.add("ar-cable-hit");

    const plug1 = document.createElementNS(svgNS, "circle");
    plug1.setAttribute("cx", String(p1.x));
    plug1.setAttribute("cy", String(p1.y));
    plug1.setAttribute("r", "5.5");
    plug1.setAttribute("fill", c.color || "#2F63ED");
    plug1.classList.add("ar-cable-plug");

    const plug2 = document.createElementNS(svgNS, "circle");
    plug2.setAttribute("cx", String(p2.x));
    plug2.setAttribute("cy", String(p2.y));
    plug2.setAttribute("r", "5.5");
    plug2.setAttribute("fill", c.color || "#2F63ED");
    plug2.classList.add("ar-cable-plug");

    hit.addEventListener("pointerenter", (ev) => {
      state.hoveredCableId = c.id;
      const sm = state.modules.find((m) => m.id === c.srcModule);
      const dm = state.modules.find((m) => m.id === c.dstModule);
      const sSpec = MODULE_SPECS[sm?.type];
      const dSpec = MODULE_SPECS[dm?.type];
      const sp = sSpec?.outputs.find((p) => p.idx === c.srcPort)?.label || c.srcPort;
      const dp = dSpec?.inputs.find((p) => p.idx === c.dstPort)?.label || c.dstPort;
      showCableTooltip(`${sSpec?.code} [${sp}] → ${dSpec?.code} [${dp}]  ·  Right-click to unplug`, ev.clientX, ev.clientY - 28);
      renderCables();
    });
    hit.addEventListener("pointerleave", () => {
      if (state.hoveredCableId === c.id) {
        state.hoveredCableId = null;
        hideCableTooltip();
        renderCables();
      }
    });
    hit.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      state.hoveredCableId = null;
      hideCableTooltip();
      removeCable(c.id);
    });

    g.append(stroke, sheen, plug1, plug2, hit);
    dom.cablesGroup.appendChild(g);
  }
}

function updateJackConnectedStates() {
  for (const ref of moduleDom.values()) {
    ref.jacks.in.forEach((el) => el.classList.remove("connected"));
    ref.jacks.out.forEach((el) => el.classList.remove("connected"));
  }
  for (const c of state.cables) {
    moduleDom.get(c.srcModule)?.jacks.out.get(c.srcPort)?.classList.add("connected");
    moduleDom.get(c.dstModule)?.jacks.in.get(c.dstPort)?.classList.add("connected");
  }
}

// ==================== BESPOKE OLED VISUALIZATIONS ====================
function drawStaticModuleOled(mod, refs) {
  const canvas = refs?.oledCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle dark oscilloscope grid
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.5, h);
  ctx.stroke();

  if (mod.type === "vco") {
    const pw = mod.params[2] ?? 0.5;
    ctx.strokeStyle = "#2F63ED";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const ph = (x / w) * 2 % 1;
      const saw = 2 * ph - 1;
      const sqr = ph < pw ? 0.85 : -0.85;
      const y = h * 0.5 - (saw * 0.55 + sqr * 0.45) * (h * 0.36);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (mod.type === "wavetable") {
    const morph = mod.params[2] ?? 2;
    const fold = mod.params[3] ?? 0.15;
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const ph = (x / w) * 2 % 1;
      const a = ph * Math.PI * 2;
      const v = Math.sin(a + Math.sin(a * (1 + morph * 0.6)) * (0.4 + fold * 2.2));
      const y = h * 0.54 - v * (h * 0.34);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (mod.type === "vcf") {
    const cutoff = mod.params[0] ?? 1800;
    const res = mod.params[1] ?? 0.35;
    const normCut = Math.log(cutoff / 25) / Math.log(16000 / 25);
    const cx = Math.max(18, Math.min(w - 18, normCut * w));
    ctx.strokeStyle = "#2F63ED";
    ctx.fillStyle = "rgba(47,99,237,0.16)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 2) {
      const ratio = x / cx;
      const mag = 1 / Math.sqrt(Math.pow(1 - ratio * ratio, 2) + Math.pow(ratio * (1.4 - res * 1.15), 2));
      const db = Math.max(-1.2, Math.min(1.4, Math.log10(mag + 0.001) * 1.3 + 0.45));
      const y = h - Math.max(6, Math.min(h - 6, db * h * 0.62));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mod.type === "adsr") {
    const a = paramToNorm(MODULE_SPECS.adsr.params[0], mod.params[0]);
    const d = paramToNorm(MODULE_SPECS.adsr.params[1], mod.params[1]);
    const s = mod.params[2];
    const r = paramToNorm(MODULE_SPECS.adsr.params[3], mod.params[3]);
    const x1 = 10 + a * 58;
    const x2 = x1 + 16 + d * 56;
    const x3 = Math.min(w - 45, x2 + 38);
    const x4 = Math.min(w - 6, x3 + 14 + r * 54);
    const sy = h - 10 - s * (h - 22);
    ctx.strokeStyle = "#42D99B";
    ctx.fillStyle = "rgba(66,217,155,0.15)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(6, h - 8);
    ctx.quadraticCurveTo(6 + (x1 - 6) * 0.35, 14, x1, 12);
    ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.35, sy, x2, sy);
    ctx.lineTo(x3, sy);
    ctx.quadraticCurveTo(x3 + (x4 - x3) * 0.35, h - 8, x4, h - 8);
    ctx.stroke();
    ctx.lineTo(6, h - 8);
    ctx.fill();
  } else if (mod.type === "euclid") {
    drawEuclideanRadar(mod, canvas, 0, 0);
  }
}

function drawEuclideanRadar(mod, canvas, stepA, stepB) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const drawRing = (steps, hits, rot, curStep, r, color) => {
    const n = Math.max(1, Math.min(16, Math.round(steps)));
    const k = Math.max(0, Math.min(n, Math.round(hits)));
    const ro = ((Math.round(rot) % n) + n) % n;

    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const pts = [];
    for (let i = 0; i < n; i++) {
      const idx = (i + n - ro) % n;
      const hit = k >= n || (k > 0 && Math.floor(((idx + 1) * k) / n) > Math.floor((idx * k) / n));
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (hit) pts.push({ x, y });

      ctx.beginPath();
      ctx.arc(x, y, i === curStep % n ? 4.4 : hit ? 3.1 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = i === curStep % n ? "#FFFFFF" : hit ? color : "rgba(255,255,255,0.22)";
      ctx.fill();
    }

    if (pts.length >= 2) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.stroke();
    }
  };

  drawRing(mod.params[0], mod.params[1], mod.params[2], stepA, 52, "#2F63ED");
  drawRing(mod.params[3], mod.params[4], mod.params[5], stepB, 31, "#42D99B");
}

function drawScopeOled(mod, canvas) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = "#05070a";
  ctx.fillRect(0, 0, w, h);

  // Graticule
  ctx.strokeStyle = "rgba(255,255,255,0.065)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    ctx.moveTo(0, (h * i) / 4);
    ctx.lineTo(w, (h * i) / 4);
  }
  for (let i = 1; i < 8; i++) {
    ctx.moveTo((w * i) / 8, 0);
    ctx.lineTo((w * i) / 8, h);
  }
  ctx.stroke();

  const buf = state.telemetry.scope;
  const mode = Math.round(mod.params[2] || 0);

  if (mode === 1) {
    // Lissajous X-Y stereo field
    ctx.strokeStyle = "#42D99B";
    ctx.lineWidth = 2;
    ctx.shadowColor = "rgba(66,217,155,0.7)";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let i = 0; i < 256; i++) {
      const x = w * 0.5 + buf[i] * (w * 0.38);
      const y = h * 0.5 - buf[256 + i] * (h * 0.38);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (mode === 2) {
    // Lightweight 32-band DFT Spectrum Analyzer
    const bars = 32;
    const barW = (w - 16) / bars;
    for (let b = 0; b < bars; b++) {
      let re = 0;
      let im = 0;
      const k = b + 1;
      for (let n = 0; n < 128; n++) {
        const ang = (2 * Math.PI * k * n) / 128;
        const s = buf[n * 2];
        re += s * Math.cos(ang);
        im -= s * Math.sin(ang);
      }
      const mag = Math.min(1, Math.hypot(re, im) / 26);
      const bh = mag * (h - 16);
      const grad = ctx.createLinearGradient(0, h, 0, h - bh);
      grad.addColorStop(0, "#2F63ED");
      grad.addColorStop(1, "#42D99B");
      ctx.fillStyle = grad;
      ctx.fillRect(8 + b * barW + 1, h - 8 - bh, Math.max(2, barW - 3), bh);
    }
  } else {
    // Dual-trace phosphor oscilloscope
    const drawTrace = (offset, color, glow) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.1;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 7;
      ctx.beginPath();
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * w;
        const y = h * 0.5 - buf[offset + i] * (h * 0.4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };
    drawTrace(256, "#42D99B", "rgba(66,217,155,0.65)");
    drawTrace(0, "#598BFF", "rgba(47,99,237,0.85)");
  }
}

// ==================== 60FPS ANIMATION & TELEMETRY LOOP ====================
function animationLoop() {
  const t = state.telemetry;
  dom.topMeterL.style.width = `${Math.min(100, t.meterL * 105).toFixed(1)}%`;
  dom.topMeterR.style.width = `${Math.min(100, t.meterR * 105).toFixed(1)}%`;
  dom.dspReadout.textContent = `DSP ${(t.dspLoad * 100).toFixed(1)}%`;
  if (t.recording) {
    dom.recLabel.textContent = `${t.recSeconds.toFixed(1)}s`;
  }

  for (const mod of state.modules) {
    const refs = moduleDom.get(mod.id);
    if (!refs) continue;
    const mt = t.modules?.[mod.id];

    if (mod.type === "clock" && refs.clockLed && mt) {
      refs.clockLed.style.opacity = mt[0] > 0.5 ? "1" : "0.25";
      refs.clockLed.style.boxShadow = mt[0] > 0.5 ? "0 0 10px #ffb34d" : "none";
    } else if (mod.type === "seq8" && mt) {
      const cur = Math.round(mt[0]);
      refs.seqCols.forEach((col, i) => col.classList.toggle("playing", i === cur && audio.running));
    } else if (mod.type === "euclid" && refs.oledCanvas && mt) {
      drawEuclideanRadar(mod, refs.oledCanvas, Math.round(mt[0]), Math.round(mt[1]));
    } else if (mod.type === "quantizer" && mt) {
      const noteIdx = ((Math.round(mt[0]) % 12) + 12) % 12;
      refs.quantCells.forEach((c, i) => c.classList.toggle("active", i === noteIdx && audio.running));
    } else if (mod.type === "scope" && refs.oledCanvas) {
      drawScopeOled(mod, refs.oledCanvas);
    } else if (mod.type === "output" && refs.vuCols.length === 2) {
      const levels = [mt ? mt[0] : 0, mt ? mt[1] : 0];
      refs.vuCols.forEach((segs, ch) => {
        const litCount = Math.round(Math.min(1, levels[ch] * 1.15) * segs.length);
        segs.forEach((seg, s) => {
          seg.className = "ar-vu-seg";
          if (s < litCount) {
            seg.classList.add(s >= 12 ? "lit-red" : s >= 9 ? "lit-amber" : "lit-green");
          }
        });
      });
    }
  }

  requestAnimationFrame(animationLoop);
}

// ==================== PRODUCER BOT LIVE CHOREOGRAPHY ====================
function moveBotCursorTo(x, y, label) {
  dom.botCursor.classList.add("visible");
  dom.botCursorLabel.textContent = label || "Producer";
  const fromX = botPos.x;
  const fromY = botPos.y;
  const start = performance.now();
  const dur = 240;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      botPos.x = x;
      botPos.y = y;
      dom.botCursor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      resolve();
    };
    setTimeout(finish, dur + 80);
    const tick = (now) => {
      if (done) return;
      const u = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - u, 3);
      botPos.x = fromX + (x - fromX) * ease;
      botPos.y = fromY + (y - fromY) * ease;
      dom.botCursor.style.transform = `translate(${botPos.x.toFixed(1)}px, ${botPos.y.toFixed(1)}px)`;
      if (u < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
    clearTimeout(botCursorHideTimer);
    botCursorHideTimer = setTimeout(() => {
      if (!state.producerBusy) dom.botCursor.classList.remove("visible");
    }, 3200);
  });
}

async function animateFlyingCable(srcMod, srcPort, dstMod, dstPort, color, label) {
  const p1 = getJackStageCenter(srcMod, "out", srcPort);
  const p2 = getJackStageCenter(dstMod, "in", dstPort);
  if (!p1 || !p2) return;

  await moveBotCursorTo(p1.x, p1.y, label);
  const start = performance.now();
  const dur = 320;
  await new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      botPos.x = p2.x;
      botPos.y = p2.y;
      dom.botCursor.style.transform = `translate(${p2.x.toFixed(1)}px, ${p2.y.toFixed(1)}px)`;
      dom.dragCableGroup.innerHTML = "";
      resolve();
    };
    setTimeout(finish, dur + 80);
    const tick = (now) => {
      if (done) return;
      const u = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - u, 3);
      const cx = p1.x + (p2.x - p1.x) * ease;
      const cy = p1.y + (p2.y - p1.y) * ease;
      botPos.x = cx;
      botPos.y = cy;
      dom.botCursor.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
      const d = catenaryPath(p1.x, p1.y, cx, cy);
      dom.dragCableGroup.innerHTML = `
        <path d="${d}" class="ar-cable-stroke" stroke="${color}" opacity="0.98" filter="url(#cableGlow)" />
        <circle cx="${p1.x}" cy="${p1.y}" r="6" fill="${color}" class="ar-cable-plug" />
        <circle cx="${cx}" cy="${cy}" r="6" fill="#FFFFFF" class="ar-cable-plug" />
      `;
      if (u < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
  });
}

async function animateKnobSweep(modId, paramRef, targetValue, durationMs = 240) {
  const mod = state.modules.find((m) => m.id === modId);
  if (!mod) return null;
  const spec = MODULE_SPECS[mod.type];
  const ps = resolveParamSpec(spec, paramRef);
  if (!ps) return null;

  const clampedTarget = Math.max(ps.min, Math.min(ps.max, Number(targetValue)));
  const startVal = mod.params[ps.idx];
  const ref = moduleDom.get(modId);
  const knobObj = ref?.knobs.get(ps.idx);
  const targetEl = knobObj?.wrap || ref?.el;

  if (targetEl) {
    const r = targetEl.getBoundingClientRect();
    const sr = dom.stage.getBoundingClientRect();
    const x = (r.left + r.width * 0.5 - sr.left) / state.zoom;
    const y = (r.top + r.height * 0.5 - sr.top) / state.zoom;
    knobObj?.wrap.classList.add("bot-active");
    ref?.el.classList.add("bot-highlight");
    await moveBotCursorTo(x, y, `Producer · ${spec.code} ${ps.label} → ${formatParamValue(ps, clampedTarget)}`);
  }

  const startTime = performance.now();
  const dur = Math.max(40, durationMs);
  await new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setModuleParam(modId, ps.idx, clampedTarget);
      resolve();
    };
    setTimeout(finish, dur + 80);
    const tick = (now) => {
      if (done) return;
      const u = Math.min(1, (now - startTime) / dur);
      const ease = 1 - Math.pow(1 - u, 3);
      const val = startVal + (clampedTarget - startVal) * ease;
      setModuleParam(modId, ps.idx, val);
      if (u < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
  });

  setTimeout(() => {
    knobObj?.wrap.classList.remove("bot-active");
    ref?.el.classList.remove("bot-highlight");
  }, 450);

  return { moduleId: modId, param: ps.id, value: clampedTarget };
}

function logProducerAction(text, openHud = false) {
  const empty = dom.producerFeed.querySelector(".ar-hud-empty");
  if (empty) empty.remove();
  const item = document.createElement("div");
  item.className = "ar-hud-item";
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  item.innerHTML = `<span>${escapeHtml(text)}</span><span class="ar-hud-time ar-mono">${time}</span>`;
  dom.producerFeed.prepend(item);
  while (dom.producerFeed.children.length > 24) {
    dom.producerFeed.lastElementChild?.remove();
  }
  if (openHud) dom.producerHud.classList.add("open");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function setProducerWorking(active, label = "Producer Ready") {
  state.producerBusy = active;
  dom.producerStatusBtn.classList.toggle("working", active);
  dom.producerDot.classList.toggle("active", active || state.bridgeConnected);
  dom.producerStatusLabel.textContent = label;
}

/** Executes a Producer Bot command LIVE with full visual animation so the artist watches it happen. */
async function executeProducerCommand(cmd) {
  if (!cmd || typeof cmd !== "object") return { ok: false, error: "Empty command" };
  const action = String(cmd.action || "").toLowerCase();
  setProducerWorking(true, `Producer · ${action.replace(/_/g, " ")}`);
  dom.producerHud.classList.add("open");

  try {
    let result = { ok: true };

    switch (action) {
      case "load_preset": {
        const p = loadPreset(cmd.presetId || cmd.preset || "midnight-berlin-pulse");
        logProducerAction(`Loaded patch "${p.name}" (${p.modules.length} modules, ${p.cables.length} cables)`);
        result = { ok: true, preset: p.id, modules: p.modules.length, cables: p.cables.length };
        break;
      }
      case "clear_rack": {
        pushUndo();
        state.patchId = "custom";
        state.patchName = cmd.name || "Producer Custom Patch";
        state.modules = [];
        state.cables = [];
        recomputeIds();
        renderAll();
        audio.syncGraph(state);
        logProducerAction("Cleared rack canvas for fresh modular patch");
        result = { ok: true };
        break;
      }
      case "add_module": {
        const mod = addModule(cmd.type, {
          id: cmd.id,
          row: cmd.row,
          hpX: cmd.hpX,
          params: cmd.params,
          fromBot: true,
        });
        const spec = MODULE_SPECS[mod.type];
        const ref = moduleDom.get(mod.id);
        if (ref) {
          const r = ref.el.getBoundingClientRect();
          const sr = dom.stage.getBoundingClientRect();
          await moveBotCursorTo(
            (r.left + r.width * 0.5 - sr.left) / state.zoom,
            (r.top + 36 - sr.top) / state.zoom,
            `Producer · Added ${spec.code} ${spec.name} (#${mod.id})`
          );
        }
        logProducerAction(`Added ${spec.code} (${spec.name}) as module #${mod.id}`);
        result = { ok: true, module: mod };
        break;
      }
      case "remove_module": {
        const ok = removeModule(Number(cmd.moduleId ?? cmd.id));
        logProducerAction(`Removed module #${cmd.moduleId ?? cmd.id}`);
        result = { ok };
        break;
      }
      case "set_param": {
        const res = await animateKnobSweep(
          Number(cmd.moduleId ?? cmd.id),
          cmd.param,
          Number(cmd.value),
          Number(cmd.durationMs ?? 240)
        );
        if (!res) throw new Error("Module or parameter not found.");
        const mod = state.modules.find((m) => m.id === res.moduleId);
        const spec = MODULE_SPECS[mod.type];
        const ps = resolveParamSpec(spec, res.param);
        logProducerAction(`Dialed ${spec.code} #${mod.id} ${ps.label} → ${formatParamValue(ps, res.value)}`);
        result = { ok: true, ...res };
        break;
      }
      case "patch_cable": {
        const sm = state.modules.find((m) => m.id === Number(cmd.srcModule));
        const dm = state.modules.find((m) => m.id === Number(cmd.dstModule));
        if (!sm || !dm) throw new Error("Module not found for cable patch.");
        const sSpec = MODULE_SPECS[sm.type];
        const dSpec = MODULE_SPECS[dm.type];
        const sPort = resolvePortIndex(sSpec, "out", cmd.srcPort);
        const dPort = resolvePortIndex(dSpec, "in", cmd.dstPort);
        if (sPort < 0 || dPort < 0) throw new Error("Port not found for cable patch.");
        const portDef = sSpec.outputs.find((p) => p.idx === sPort);
        const color = cmd.color || SIGNAL_COLORS[portDef?.signal] || CABLE_PALETTE[0];
        const sLabel = portDef?.label || sPort;
        const dLabel = dSpec.inputs.find((p) => p.idx === dPort)?.label || dPort;
        await animateFlyingCable(
          sm.id, sPort, dm.id, dPort, color,
          `Producer · Patching ${sSpec.code} ${sLabel} → ${dSpec.code} ${dLabel}`
        );
        const cable = addCable(sm.id, sPort, dm.id, dPort, { color });
        logProducerAction(`Patched ${sSpec.code} #${sm.id} [${sLabel}] → ${dSpec.code} #${dm.id} [${dLabel}]`);
        result = { ok: true, cable };
        break;
      }
      case "unpatch_cable": {
        const cid = Number(cmd.cableId ?? cmd.id);
        const ok = removeCable(cid);
        logProducerAction(`Unplugged cable #${cid}`);
        result = { ok };
        break;
      }
      case "set_step": {
        const modId = Number(cmd.moduleId ?? cmd.id);
        const step = Math.max(0, Math.min(7, Number(cmd.step)));
        if (cmd.pitch !== undefined) await animateKnobSweep(modId, step, Number(cmd.pitch), 120);
        if (cmd.mode !== undefined) setModuleParam(modId, 8 + step, Number(cmd.mode));
        logProducerAction(`Updated A1-SEQ8 #${modId} step ${step + 1}`);
        result = { ok: true };
        break;
      }
      case "set_transport": {
        if (cmd.playing === true && !audio.running) await toggleAudio(true);
        if (cmd.playing === false && audio.running) await toggleAudio(false);
        const clk = state.modules.find((m) => m.type === "clock");
        if (clk && cmd.bpm !== undefined) {
          await animateKnobSweep(clk.id, 0, Number(cmd.bpm), 200);
        }
        if (clk && cmd.run !== undefined) {
          setModuleParam(clk.id, 2, cmd.run ? 1 : 0);
        }
        logProducerAction(`Transport updated (playing=${audio.running}${cmd.bpm ? `, ${cmd.bpm} BPM` : ""})`);
        result = { ok: true, playing: audio.running };
        break;
      }
      case "note_on": {
        if (!audio.running) await toggleAudio(true);
        audio.midiNoteOn(Number(cmd.note ?? 60), Number(cmd.velocity ?? 0.9));
        logProducerAction(`Triggered MIDI note ${cmd.note ?? 60}`);
        result = { ok: true };
        break;
      }
      case "note_off": {
        audio.midiNoteOff(Number(cmd.note ?? 60));
        result = { ok: true };
        break;
      }
      case "import_vcv": {
        const parsed = importFromPatchJson(cmd.patch);
        pushUndo();
        state.patchName = parsed.patchName;
        state.modules = parsed.modules;
        state.cables = parsed.cables;
        recomputeIds();
        renderAll();
        audio.syncGraph(state);
        logProducerAction(`Imported VCV patch "${parsed.patchName}" (${parsed.importedCount} modules)`);
        result = { ok: true, ...parsed };
        break;
      }
      case "build_patch": {
        // Choreographed live patch construction: clear -> drop modules -> fly cables -> sweep params!
        if (cmd.clear !== false) {
          pushUndo();
          state.patchId = "producer-live";
          state.patchName = cmd.name || "Producer Live Patch";
          state.modules = [];
          state.cables = [];
          recomputeIds();
          renderAll();
          audio.syncGraph(state);
        }
        const idMap = new Map();
        for (const mSpec of cmd.modules || []) {
          const mod = addModule(mSpec.type, {
            id: typeof mSpec.id === "number" ? mSpec.id : undefined,
            row: mSpec.row,
            hpX: mSpec.hpX,
            params: mSpec.params,
            fromBot: true,
            saveUndo: false,
          });
          if (mSpec.ref !== undefined) idMap.set(String(mSpec.ref), mod.id);
          if (mSpec.id !== undefined) idMap.set(String(mSpec.id), mod.id);
          const sp = MODULE_SPECS[mod.type];
          const r = moduleDom.get(mod.id)?.el.getBoundingClientRect();
          const sr = dom.stage.getBoundingClientRect();
          if (r) {
            await moveBotCursorTo(
              (r.left + r.width * 0.5 - sr.left) / state.zoom,
              (r.top + 36 - sr.top) / state.zoom,
              `Producer · Racking ${sp.code} ${sp.name}`
            );
          }
          logProducerAction(`Racked ${sp.code} ${sp.name} (#${mod.id})`);
          await sleep(140);
        }
        for (const cSpec of cmd.cables || []) {
          const sId = idMap.get(String(cSpec.srcModule)) ?? Number(cSpec.srcModule);
          const dId = idMap.get(String(cSpec.dstModule)) ?? Number(cSpec.dstModule);
          const sm = state.modules.find((m) => m.id === sId);
          const dm = state.modules.find((m) => m.id === dId);
          if (!sm || !dm) continue;
          const sSpec = MODULE_SPECS[sm.type];
          const dSpec = MODULE_SPECS[dm.type];
          const sPort = resolvePortIndex(sSpec, "out", cSpec.srcPort);
          const dPort = resolvePortIndex(dSpec, "in", cSpec.dstPort);
          if (sPort < 0 || dPort < 0) continue;
          const portDef = sSpec.outputs.find((p) => p.idx === sPort);
          const color = cSpec.color || SIGNAL_COLORS[portDef?.signal] || CABLE_PALETTE[0];
          await animateFlyingCable(
            sId, sPort, dId, dPort, color,
            `Producer · Patching ${sSpec.code} ${portDef?.label} → ${dSpec.code} ${dSpec.inputs.find((p) => p.idx === dPort)?.label}`
          );
          addCable(sId, sPort, dId, dPort, { color, saveUndo: false });
          await sleep(70);
        }
        for (const tSpec of cmd.tweaks || []) {
          const mId = idMap.get(String(tSpec.moduleId)) ?? Number(tSpec.moduleId);
          await animateKnobSweep(mId, tSpec.param, Number(tSpec.value), 220);
        }
        if (cmd.autoPlay !== false && !audio.running) {
          try { await toggleAudio(true); } catch { /* autoplay gesture may be required */ }
        }
        logProducerAction(`Completed live patch "${state.patchName}" (${state.modules.length} modules, ${state.cables.length} cables)`);
        result = { ok: true, patchName: state.patchName, modules: state.modules.length, cables: state.cables.length };
        break;
      }
      case "batch": {
        const results = [];
        for (const sub of cmd.commands || []) {
          results.push(await executeProducerCommand(sub));
        }
        result = { ok: true, results };
        break;
      }
      case "list_chips": {
        const res = await fetch("/v1/chips");
        result = res.ok ? await res.json() : { ok: false, error: `HTTP ${res.status}` };
        break;
      }
      case "load_chip": {
        const chipId = String(cmd.chipId || cmd.id || "");
        if (!chipId) {
          result = { ok: false, error: "chipId is required" };
          break;
        }
        const listRes = await fetch("/v1/chips");
        const listData = listRes.ok ? await listRes.json() : { chips: [] };
        const chip = (listData.chips || []).find((c) => c.id === chipId);
        if (!chip) {
          result = { ok: false, error: `Chip "${chipId}" not found in Chip Vault` };
          break;
        }
        const rawRes = await fetch(`/v1/chips/${encodeURIComponent(chipId)}/raw`);
        if (!rawRes.ok) {
          result = { ok: false, error: `Failed to read raw bytes for "${chipId}"` };
          break;
        }
        const bytes = new Uint8Array(await rawRes.arrayBuffer());
        let targetMod = cmd.moduleId !== undefined
          ? state.modules.find((m) => m.id === Number(cmd.moduleId))
          : state.modules.find((m) =>
              chip.category === "drum-eprom" ? m.type === "eprom" : m.type === "romwt" || m.type === "eprom"
            );
        if (!targetMod) {
          const wantType = chip.category === "drum-eprom" ? "eprom" : "romwt";
          targetMod = addModule(wantType, { fromBot: true, saveUndo: false });
        }
        const fmt = typeof cmd.format === "number" ? cmd.format : (chip.formatCode ?? 0);
        audio.loadEprom(targetMod.id, bytes, fmt);
        targetMod.loadedChipId = chip.id;
        targetMod.loadedChipName = chip.name;
        if (targetMod.type === "eprom" && chip.recommendedClockHz) {
          setParam(targetMod.id, 0, chip.recommendedClockHz, { fromBot: true });
        }
        logProducerAction(`Loaded Chip Vault "${chip.name}" (${bytes.length} B) into ${MODULE_SPECS[targetMod.type].code} (#${targetMod.id})`);
        showToast(`Loaded "${chip.name}" → ${MODULE_SPECS[targetMod.type].code}`);
        result = { ok: true, moduleId: targetMod.id, moduleType: targetMod.type, chip };
        break;
      }
      default:
        result = { ok: false, error: `Unknown Agent Rack command: ${action}` };
    }

    await pushStateNow(cmd.ackId, result);
    return result;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logProducerAction(`Error: ${error}`);
    await pushStateNow(cmd.ackId, { ok: false, error });
    return { ok: false, error };
  } finally {
    setProducerWorking(false, state.bridgeConnected ? "Producer Live" : "Producer Ready");
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function buildStateSnapshot() {
  return {
    patchId: state.patchId,
    patchName: state.patchName,
    audioRunning: audio.running,
    sampleRate: audio.sampleRate,
    theme: state.theme,
    dspLoad: Number((state.telemetry.dspLoad * 100).toFixed(2)),
    meterL: Number(state.telemetry.meterL.toFixed(3)),
    meterR: Number(state.telemetry.meterR.toFixed(3)),
    modules: state.modules.map((m) => {
      const spec = MODULE_SPECS[m.type];
      const namedParams = {};
      for (const ps of spec.params) {
        namedParams[ps.id] = Number(m.params[ps.idx]?.toFixed?.(4) ?? m.params[ps.idx]);
      }
      return {
        id: m.id,
        type: m.type,
        code: spec.code,
        name: spec.name,
        row: m.row,
        hpX: m.hpX,
        params: namedParams,
        rawParams: m.params,
      };
    }),
    cables: state.cables.map((c) => ({ ...c })),
    presets: FACTORY_PRESETS.map((p) => ({ id: p.id, name: p.name, category: p.category, bpm: p.bpm })),
    moduleTypes: MODULE_LIST.map((s) => ({
      type: s.type,
      code: s.code,
      name: s.name,
      category: s.category,
      hp: s.hp,
      inputs: s.inputs.map((p) => p.id),
      outputs: s.outputs.map((p) => p.id),
      params: s.params.map((p) => ({ id: p.id, min: p.min, max: p.max, def: p.def })),
    })),
  };
}

function scheduleStateSync() {
  clearTimeout(statePushTimer);
  statePushTimer = setTimeout(() => pushStateNow(), 180);
}

async function pushStateNow(ackId = null, ackResult = null) {
  try {
    await fetch("/v1/rack/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        state: buildStateSnapshot(),
        ackId,
        ackResult,
      }),
    });
  } catch {
    // Offline standalone mode — silently ignore
  }
}

function connectBridgeEvents() {
  if (typeof EventSource === "undefined") return;
  try {
    const es = new EventSource("/v1/events");
    es.onopen = () => {
      state.bridgeConnected = true;
      setProducerWorking(false, "Producer Live");
      pushStateNow();
    };
    es.addEventListener("rack_command", (ev) => {
      try {
        const cmd = JSON.parse(ev.data);
        executeProducerCommand(cmd);
      } catch { /* ignore malformed */ }
    });
    es.addEventListener("theme", (ev) => {
      try {
        const th = JSON.parse(ev.data);
        applyAgentOneTheme(th);
      } catch { /* ignore */ }
    });
    es.onerror = () => {
      state.bridgeConnected = false;
      dom.producerStatusLabel.textContent = "Standalone";
    };
  } catch {
    // Running outside bridge
  }

  // Initial Agent DAW / Agent One theme fetch
  fetch("/v1/theme")
    .then((r) => (r.ok ? r.json() : null))
    .then((th) => {
      if (th) applyAgentOneTheme(th);
    })
    .catch(() => {});
}

function applyAgentOneTheme(th) {
  if (!th) return;
  const kind = th.kind === "light" ? "light" : "dark";
  state.theme = kind;
  document.documentElement.setAttribute("data-theme", kind);
  if (th.accent) document.documentElement.style.setProperty("--ar-accent", th.accent);
}

// ==================== UI WIRING ====================
async function toggleAudio(forceOn = null) {
  const wantOn = forceOn !== null ? forceOn : !audio.running;
  if (wantOn) {
    try {
      await audio.ensureStarted(state);
      dom.audioToggleBtn.classList.add("live");
      dom.audioLabel.textContent = "Audio Live";
    } catch (err) {
      dom.engineStatus.textContent = `Audio blocked: ${err.message}`;
    }
  } else {
    await audio.suspend();
    dom.audioToggleBtn.classList.remove("live");
    dom.audioLabel.textContent = "Power Audio";
  }
  scheduleStateSync();
}

function setZoom(z) {
  state.zoom = Math.max(0.55, Math.min(1.5, z));
  dom.stage.style.transform = `scale(${state.zoom.toFixed(3)})`;
  dom.zoomFitBtn.textContent = `${Math.round(state.zoom * 100)}%`;
  requestAnimationFrame(() => renderCables());
}

function fitRackToViewport() {
  const availW = dom.viewport.clientWidth - 48;
  const maxHp = Math.max(
    80,
    ...state.modules.map((m) => m.hpX + (MODULE_SPECS[m.type]?.hp ?? 12))
  );
  const contentW = maxHp * HP_PX + 64;
  setZoom(Math.min(1.05, Math.max(0.6, availW / contentW)));
}

function populateCatalog(filter = "") {
  const q = filter.trim().toLowerCase();
  const byCat = new Map();
  for (const m of MODULE_LIST) {
    if (q && !`${m.code} ${m.name} ${m.category} ${m.type}`.toLowerCase().includes(q)) continue;
    if (!byCat.has(m.category)) byCat.set(m.category, []);
    byCat.get(m.category).push(m);
  }
  dom.moduleCatalogList.innerHTML = "";
  for (const [cat, items] of byCat.entries()) {
    const title = document.createElement("div");
    title.className = "ar-cat-title";
    title.textContent = cat;
    dom.moduleCatalogList.appendChild(title);
    for (const m of items) {
      const btn = document.createElement("button");
      btn.className = "ar-catalog-item";
      btn.innerHTML = `
        <span style="display:flex;align-items:center;gap:8px">
          <span class="ar-catalog-code">${m.code}</span>
          <span class="ar-catalog-name">${m.name}</span>
        </span>
        <span class="ar-catalog-hp ar-mono">${m.hp} HP</span>
      `;
      btn.addEventListener("click", () => {
        const added = addModule(m.type);
        showToast(`Added ${m.code} ${m.name} (#${added.id})`);
      });
      dom.moduleCatalogList.appendChild(btn);
    }
  }
}

function updateStatusCounts() {
  dom.patchCounts.textContent = `${state.modules.length} modules · ${state.cables.length} cables`;
}

let toastTimer = null;
function showToast(msg) {
  dom.valueToast.textContent = msg;
  dom.valueToast.style.left = "50%";
  dom.valueToast.style.top = "60px";
  dom.valueToast.style.transform = "translateX(-50%)";
  dom.valueToast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.valueToast.classList.remove("show"), 2600);
}

function showValueToast(msg, x, y) {
  dom.valueToast.textContent = msg;
  dom.valueToast.style.left = `${x}px`;
  dom.valueToast.style.top = `${y}px`;
  dom.valueToast.style.transform = "translate(-50%, -100%)";
  dom.valueToast.classList.add("show");
}

function hideValueToast() {
  dom.valueToast.classList.remove("show");
}

function showCableTooltip(msg, x, y) {
  dom.cableTooltip.textContent = msg;
  dom.cableTooltip.style.left = `${x}px`;
  dom.cableTooltip.style.top = `${y}px`;
  dom.cableTooltip.style.transform = "translate(-50%, -100%)";
  dom.cableTooltip.classList.add("show");
}

function hideCableTooltip() {
  dom.cableTooltip.classList.remove("show");
}

// ==================== INITIALIZATION ====================
function init() {
  // Populate presets
  for (const p of FACTORY_PRESETS) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.name} · ${p.category}`;
    dom.presetSelect.appendChild(opt);
  }
  dom.presetSelect.addEventListener("change", () => {
    loadPreset(dom.presetSelect.value);
    showToast(`Loaded "${state.patchName}"`);
  });

  populateCatalog();

  dom.audioToggleBtn.addEventListener("click", () => toggleAudio());
  dom.recBtn.addEventListener("click", async () => {
    if (!audio.running) await toggleAudio(true);
    if (!state.telemetry.recording) {
      audio.startRecording();
      dom.recBtn.classList.add("recording");
      dom.recLabel.textContent = "0.0s";
    } else {
      audio.stopRecording();
    }
  });

  dom.addModuleBtn.addEventListener("click", () => {
    dom.moduleDrawer.classList.toggle("open");
    if (dom.moduleDrawer.classList.contains("open")) dom.moduleSearch.focus();
  });
  dom.chipVaultBtn?.addEventListener("click", () => dom.chipImportInput?.click());
  dom.chipImportInput?.addEventListener("change", async () => {
    const file = dom.chipImportInput.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(`/v1/chips/import?name=${encodeURIComponent(file.name)}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: buf,
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.imported?.length) {
        showToast(`Chip import failed: ${data.error || res.status}`);
      } else {
        const first = data.imported[0];
        const rawRes = await fetch(`/v1/chips/${encodeURIComponent(first.id)}/raw`);
        if (rawRes.ok) {
          const bytes = new Uint8Array(await rawRes.arrayBuffer());
          let targetMod = state.modules.find((m) =>
            first.category === "drum-eprom" ? m.type === "eprom" : m.type === "romwt" || m.type === "eprom"
          );
          if (!targetMod) {
            targetMod = addModule(first.category === "drum-eprom" ? "eprom" : "romwt", { saveUndo: true });
          }
          audio.loadEprom(targetMod.id, bytes, first.formatCode ?? 0);
          targetMod.loadedChipId = first.id;
          targetMod.loadedChipName = first.name;
          showToast(`Chip Vault: loaded "${first.name}" (${first.category}) → ${MODULE_SPECS[targetMod.type].code}`);
          scheduleStateSync();
        }
      }
    } catch (err) {
      showToast(`Chip import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    dom.chipImportInput.value = "";
  });
  dom.closeDrawerBtn.addEventListener("click", () => dom.moduleDrawer.classList.remove("open"));
  dom.moduleSearch.addEventListener("input", () => populateCatalog(dom.moduleSearch.value));

  dom.cableOpacity.addEventListener("input", () => {
    state.cableOpacity = Number(dom.cableOpacity.value);
    renderCables();
  });

  dom.zoomOutBtn.addEventListener("click", () => setZoom(state.zoom - 0.1));
  dom.zoomInBtn.addEventListener("click", () => setZoom(state.zoom + 0.1));
  dom.zoomFitBtn.addEventListener("click", () => fitRackToViewport());
  dom.undoBtn.addEventListener("click", () => undo());

  dom.themeBtn.addEventListener("click", () => {
    const next = state.theme === "dark" ? "light" : "dark";
    applyAgentOneTheme({ kind: next });
  });

  dom.producerStatusBtn.addEventListener("click", () => {
    dom.producerHud.classList.toggle("open");
  });
  dom.closeHudBtn.addEventListener("click", () => {
    dom.producerHud.classList.remove("open");
  });

  dom.vcvExportBtn.addEventListener("click", () => {
    const doc = exportToVcvJson(state);
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    downloadBlob(blob, `${slugify(state.patchName)}.vcv.json`);
    showToast(`Exported VCV v2 compatible patch (${state.modules.length} modules)`);
  });

  dom.vcvImportBtn.addEventListener("click", () => dom.fileImportInput.click());
  dom.fileImportInput.addEventListener("change", async () => {
    const file = dom.fileImportInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = importFromPatchJson(text);
      pushUndo();
      state.patchName = parsed.patchName;
      state.modules = parsed.modules;
      state.cables = parsed.cables;
      recomputeIds();
      renderAll();
      audio.syncGraph(state);
      scheduleStateSync();
      showToast(`Imported "${parsed.patchName}" (${parsed.importedCount} modules)`);
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    }
    dom.fileImportInput.value = "";
  });

  // Keyboard shortcuts + Live QWERTY MIDI playing
  window.addEventListener("keydown", async (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo();
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      toggleAudio();
      return;
    }
    if (e.key.toLowerCase() === "m") {
      dom.moduleDrawer.classList.toggle("open");
      return;
    }
    if (e.key === "Escape") {
      dom.moduleDrawer.classList.remove("open");
      return;
    }
    if (!e.repeat && QWERTY_NOTES[e.code] !== undefined) {
      const note = QWERTY_NOTES[e.code];
      state.activeKeys.add(e.code);
      if (!audio.running) await toggleAudio(true);
      audio.midiNoteOn(note, 0.9);
      document.querySelectorAll(`[data-note="${note}"]`).forEach((k) => k.classList.add("active"));
    }
  });

  window.addEventListener("keyup", (e) => {
    if (QWERTY_NOTES[e.code] !== undefined && state.activeKeys.has(e.code)) {
      const note = QWERTY_NOTES[e.code];
      state.activeKeys.delete(e.code);
      audio.midiNoteOff(note);
      document.querySelectorAll(`[data-note="${note}"]`).forEach((k) => k.classList.remove("active"));
    }
  });

  window.addEventListener("resize", () => renderCables());

  // Allow URL param ?theme=light or ?preset=... for clean captures & automation
  const qs = new URLSearchParams(window.location.search);
  if (qs.get("theme") === "light") applyAgentOneTheme({ kind: "light" });
  loadPreset(qs.get("preset") || "midnight-berlin-pulse", { saveUndo: false });
  requestAnimationFrame(() => fitRackToViewport());

  connectBridgeEvents();
  requestAnimationFrame(animationLoop);

  // Public automation / verification API
  window.__AGENT_RACK__ = {
    getState: buildStateSnapshot,
    executeCommand: executeProducerCommand,
    exportVcv: () => exportToVcvJson(state),
    importVcv: (doc) => executeProducerCommand({ action: "import_vcv", patch: doc }),
    setTheme: (kind) => applyAgentOneTheme({ kind }),
    toggleAudio,
  };
}

init();
