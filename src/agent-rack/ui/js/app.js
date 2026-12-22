// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Interactive Modular Studio & Live Producer Bot Choreography Engine
// [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

import {
  CABLE_PALETTE,
  defaultParamsFor,
  formatParamValue,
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
import { buildPanel, FINISHES, PANEL_HP_PX } from "./panels.js";
import { CableLayer } from "../kit/cables.js";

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
  KeyK: 72, KeyO: 73, KeyL: 74, Semicolon: 76,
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
  // The rack's look. Until the artist picks one it is the HUD: dark with blue indicators, or its
  // daylight twin when Agent One is light. [impl->req~ao-dec-1290~1]
  faceplate: readStoredFinish() || "hud",
  faceplateChosen: !!readStoredFinish(),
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
  patchBtn: document.getElementById("patchBtn"),
  patchName: document.getElementById("patchName"),
  patchSheet: document.getElementById("patchSheet"),
  patchList: document.getElementById("patchList"),
  guideBtn: document.getElementById("guideBtn"),
  guideSheet: document.getElementById("guideSheet"),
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
  finishSwatches: document.getElementById("finishSwatches"),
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
        ? `Play notes with ${devices[0]} or A to K`
        : "Play notes with A to K";
  },
  onTelemetry: (tel) => {
    state.telemetry = tel;
    watchForSilence(tel);
  },
  onRecordingComplete: async (wavBlob, durationSec) => {
    dom.recBtn.classList.remove("recording");
    dom.recLabel.textContent = "Record";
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

// ==================== MODULE FACEPLATE RENDERER ====================
function renderAll(spawnedModId = null) {
  dom.row0.innerHTML = "";
  dom.row1.innerHTML = "";
  moduleDom.clear();

  for (const mod of state.modules) {
    const spec = MODULE_SPECS[mod.type];
    if (!spec) continue;
    const refs = buildPanel(mod, spec, panelContext());
    const el = refs.el;
    el.classList.add("ar-module");
    if (mod.id === spawnedModId) el.classList.add("bot-spawn", "bot-highlight");
    el.dataset.modId = String(mod.id);
    el.style.left = `${mod.hpX * PANEL_HP_PX}px`;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ar-mod-remove";
    remove.title = `Remove ${spec.name}`;
    remove.setAttribute("aria-label", `Remove ${spec.name}`);
    remove.textContent = "✕";
    remove.addEventListener("click", (e) => {
      e.stopPropagation();
      removeModule(mod.id);
    });
    refs.head.append(remove);
    // Each module can wear its own finish; the dot shows it and opens the finish menu.
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "ar-mod-finish finish-swatch";
    paintFinishDot(dot, mod);
    dot.addEventListener("click", (e) => {
      e.stopPropagation();
      openFinishMenu(mod, dot);
    });
    refs.head.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openFinishMenu(mod, dot);
    });
    // Next to the module code, clear of the corner screws.
    (refs.head.querySelector("b") || refs.head.firstChild).after(dot);
    attachModuleDrag(refs.head, mod, el);

    const targetRow = mod.row === 1 ? dom.row1 : dom.row0;
    targetRow.appendChild(el);
    moduleDom.set(mod.id, refs);
    refs.refresh();
    if (mod.type === "quantizer") updateQuantizerStrip(mod, refs);
    drawStaticModuleOled(mod, refs);

    if (mod.id === spawnedModId) {
      setTimeout(() => el.classList.remove("bot-highlight", "bot-spawn"), 1400);
    }
  }

  // The stage is as wide as the widest row, so leads and the cable canvas reach every module.
  const widest = Math.max(80, ...state.modules.map((m) => m.hpX + (MODULE_SPECS[m.type]?.hp ?? 12)));
  dom.stage.style.minWidth = `${widest * PANEL_HP_PX + 64 + 24}px`;

  // Update BPM readout from first Clock
  const clk = state.modules.find((m) => m.type === "clock");
  if (clk) dom.bpmReadout.textContent = Number(clk.params[0] || 126).toFixed(1);

  updateJackConnectedStates();
  requestAnimationFrame(() => renderCables());
  updateStatusCounts();
  fitModuleNames();
  document.fonts?.ready.then(fitModuleNames);
}

// A module's long name shows only when it fits whole between the code and the corner screw;
// otherwise the code stands alone and the name is the header's tooltip. No half words.
function fitModuleNames() {
  for (const head of document.querySelectorAll(".ar-module .module-name")) {
    const name = head.querySelector("span");
    if (!name) continue;
    name.hidden = false;
    head.title = name.textContent;
    name.hidden = name.scrollWidth > name.clientWidth + 1;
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
  refs.refresh?.();
  if (mod.type === "wavetable" && refs.wtBankEl) {
    refs.wtBankEl.textContent = WAVETABLE_BANKS[Math.round(mod.params[2]) % WAVETABLE_BANKS.length];
  }
  if (mod.type === "quantizer") updateQuantizerStrip(mod, refs);
  drawStaticModuleOled(mod, refs);
}

function panelContext() {
  return {
    theme: state.faceplate,
    pushUndo,
    setModuleParam,
    showValueToast,
    hideValueToast,
    showToast,
    formatParamValue,
    onAudition: async () => {
      if (!audio.running) await toggleAudio(true);
    },
    onPianoKey: bindPianoKey,
    noteNames: NOTE_NAMES,
    wavetableBanks: WAVETABLE_BANKS,
  };
}

// Library miniatures are pictures: their controls do nothing.
function previewContext() {
  const noop = () => {};
  return { ...panelContext(), pushUndo: noop, setModuleParam: noop, showValueToast: noop, hideValueToast: noop, showToast: noop, onAudition: noop, onPianoKey: noop };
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
    if (e.button !== 0 || e.target.closest(".ar-mod-remove, .ar-mod-finish")) return;
    e.stopPropagation();
    head.setPointerCapture(e.pointerId);
    el.classList.add("dragging");
    const startX = e.clientX;
    const origHp = mod.hpX;
    pushUndo();

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / state.zoom;
      const nextHp = Math.max(0, Math.round(origHp + dx / PANEL_HP_PX));
      mod.hpX = nextHp;
      el.style.left = `${nextHp * PANEL_HP_PX}px`;
      renderCables();
    };
    const onUp = () => {
      el.classList.remove("dragging");
      head.removeEventListener("pointermove", onMove);
      head.removeEventListener("pointerup", onUp);
      packRowNoOverlap(mod.row);
      for (const m of state.modules) {
        const ref = moduleDom.get(m.id);
        if (ref) ref.el.style.left = `${m.hpX * PANEL_HP_PX}px`;
      }
      renderCables();
      scheduleStateSync();
    };
    head.addEventListener("pointermove", onMove);
    head.addEventListener("pointerup", onUp);
  });
}

// ==================== PATCH CABLES (Agent One hardware kit) ====================
// The kit's CableLayer draws the leads and runs the drag gesture; the patch itself stays in
// addCable/removeCable (undo, engine sync, Producer state). Any output may feed any input.
class RackCables extends CableLayer {
  compatible(a, b) {
    return !!a && !!b && a.dataset.direction !== b.dataset.direction;
  }
  startDrag(jack, event) {
    // Picking up a plugged input re-routes its lead from the source, as before.
    if (jack.dataset.direction === "input") {
      const modId = Number(jack.dataset.modId);
      const port = Number(jack.dataset.portIdx);
      const plugged = state.cables.find((c) => c.dstModule === modId && c.dstPort === port);
      const source = plugged && moduleDom.get(plugged.srcModule)?.jacks.out.get(plugged.srcPort);
      if (plugged && source) {
        this.regrab = plugged.color;
        removeCable(plugged.id, { saveUndo: true });
        return super.startDrag(source, event);
      }
    }
    this.regrab = null;
    return super.startDrag(jack, event);
  }
  add(a, b, animate = false) {
    if (!this.compatible(a, b)) return null;
    const [from, to] = a.dataset.direction === "output" ? [a, b] : [b, a];
    let cable = null;
    try {
      cable = addCable(
        Number(from.dataset.modId),
        Number(from.dataset.portIdx),
        Number(to.dataset.modId),
        Number(to.dataset.portIdx),
        this.regrab ? { color: this.regrab } : {}
      );
    } catch (err) {
      showToast(String(err?.message || err));
    }
    this.regrab = null;
    const link = cable && this.cables.find((l) => l.id === cable.id);
    if (link && animate) this.drop_(link);
    return link || null;
  }
  // The kit's settle on drop: a short damped bounce of the new lead.
  drop_(link) {
    this.finish();
    this.falling = link;
    this.render();
    const t0 = performance.now();
    const tick = (now) => {
      const t = (now - t0) / 1000;
      if (t > 0.65) {
        this.finish();
        this.render();
        return;
      }
      this.paintMoving(link.a, link.b, link.color, Math.sin(t * 25) * Math.exp(-6 * t) * 20);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  remove(link) {
    if (link && link.id != null) removeCable(link.id);
  }
}
let cableLayer = null;
const cableLinks = new Map();
function cables() {
  if (!cableLayer) cableLayer = new RackCables(dom.stage, { opacity: state.cableOpacity });
  return cableLayer;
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

function renderCables() {
  const layer = cables();
  layer.opacity = state.cableOpacity;
  const seen = new Set();
  const list = [];
  for (const c of state.cables) {
    const from = moduleDom.get(c.srcModule)?.jacks.out.get(c.srcPort);
    const to = moduleDom.get(c.dstModule)?.jacks.in.get(c.dstPort);
    if (!from || !to) continue;
    // Keep each lead's object across renders so an in-flight settle animation stays attached.
    const link = cableLinks.get(c.id) || { id: c.id };
    Object.assign(link, { from, to, color: c.color });
    cableLinks.set(c.id, link);
    seen.add(c.id);
    list.push(link);
  }
  for (const id of cableLinks.keys()) if (!seen.has(id)) cableLinks.delete(id);
  layer.cables = list;
  layer.render();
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
  dom.dspReadout.textContent = `Load ${Math.round(t.dspLoad * 100)}%`;
  if (t.recording) {
    dom.recLabel.textContent = `${t.recSeconds.toFixed(1)}s`;
  }

  for (const mod of state.modules) {
    const refs = moduleDom.get(mod.id);
    if (!refs) continue;
    const mt = t.modules?.[mod.id];

    if (mod.type === "clock" && refs.clockLed && mt) {
      const high = mt[0] > 0.5;
      refs.clockLed.lit = high;
      if (high && !refs.clockHigh) {
        refs.clockSub = ((refs.clockSub ?? -1) + 1) % 16;
        refs.display?.update(mod.params[0], refs.clockSub);
      }
      refs.clockHigh = high;
    } else if (mod.type === "seq8" && mt) {
      const cur = Math.round(mt[0]);
      refs.seqCols.forEach((col, i) => col.classList.toggle("playing", i === cur && audio.running));
      const head = audio.running ? cur : -1;
      if (refs.playhead !== head) {
        refs.playhead = head;
        refs.refresh();
      }
    } else if (mod.type === "euclid" && refs.oledCanvas && mt) {
      drawEuclideanRadar(mod, refs.oledCanvas, Math.round(mt[0]), Math.round(mt[1]));
    } else if (mod.type === "quantizer" && mt) {
      const noteIdx = ((Math.round(mt[0]) % 12) + 12) % 12;
      refs.quantCells.forEach((c, i) => c.classList.toggle("active", i === noteIdx && audio.running));
    } else if (mod.type === "scope" && refs.oledCanvas) {
      drawScopeOled(mod, refs.oledCanvas);
    } else if (mod.type === "output" && refs.display) {
      const levels = [mt ? mt[0] : 0, mt ? mt[1] : 0];
      refs.display.update(Math.min(1, levels[0] * 1.15), Math.min(1, levels[1] * 1.15));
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
      cables().clearMoving();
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
      cables().paintMoving({ x: p1.x, y: p1.y }, { x: cx, y: cy }, color);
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

function setProducerWorking(active, label = "Producer") {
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
      case "get_state":
      case "status": {
        result = { ok: true, state: buildStateSnapshot() };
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
    setProducerWorking(false, "Producer");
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
    faceplate: state.faceplate,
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
        finish: m.finish || state.faceplate,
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
    const es = new EventSource("/v1/events?client=rack");
    es.onopen = () => {
      state.bridgeConnected = true;
      setProducerWorking(false);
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
      dom.producerStatusLabel.textContent = "Producer";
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
  if (th.accent) {
    document.documentElement.style.setProperty("--ar-accent", th.accent);
    document.documentElement.style.setProperty("--ui-accent", th.accent);
  }
  // AGENT DAW themes named after a finish (Walnut Atelier, Verdigris …) dress the rack in the same
  // material, unless the artist picked the rack's finish here.
  const matching = FINISHES.find((f) => f.id === th.id);
  if (!state.faceplateChosen) setFaceplate(matching ? matching.id : kind === "light" ? "hud-daylight" : "hud");
}

// One swatch per finish in the header, coloured from the finish's own plate, legend and edge.
function buildFinishSwatches() {
  const css = FINISHES.map((f) => {
    // A drawn finish (HUD) shows a tiny ring gauge on its plate colour instead of a material.
    const look = f.id === "signal"
      ? "conic-gradient(#2f63ed 0 25%, #42d99b 0 50%, #ffb34d 0 75%, #a78bfa 0)"
      : f.flat
        ? `radial-gradient(circle, transparent 36%, ${f.accent} 38% 52%, transparent 54%), ${f.base}`
        : `radial-gradient(circle at 32% 28%, ${f.edge.slice(0, 7)}aa, transparent 46%), linear-gradient(135deg, ${f.base}, color-mix(in srgb, ${f.base} 62%, #000))`;
    return `.finish-swatch[data-finish="${f.id}"] { background: ${look}; }`;
  }).join("\n");
  let tag = document.getElementById("finishSwatchStyles");
  if (!tag) {
    tag = document.createElement("style");
    tag.id = "finishSwatchStyles";
    document.head.append(tag);
  }
  tag.textContent = css;
  if (!dom.finishSwatches) return;
  // HUD first: it is the rack's own look.
  const looks = [...FINISHES].sort((a, b) => Number(!!b.flat) - Number(!!a.flat));
  dom.finishSwatches.replaceChildren(...looks.map((f) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.dataset.finish = f.id;
    b.setAttribute("aria-checked", String(f.id === state.faceplate));
    b.innerHTML = `<i class="finish-swatch" data-finish="${f.id}" aria-hidden="true"></i><span></span>`;
    b.lastChild.textContent = f.name;
    return b;
  }));
}

const finishName = (id) => FINISHES.find((f) => f.id === id)?.name || id;

function paintFinishDot(dot, mod) {
  const own = !!mod.finish;
  dot.dataset.finish = mod.finish || state.faceplate;
  dot.classList.toggle("own", own);
  const label = own ? `Finish: ${finishName(mod.finish)}` : `Finish: follows the rack (${finishName(state.faceplate)})`;
  dot.title = label;
  dot.setAttribute("aria-label", `${label}. Change finish`);
}

function setModuleFinish(mod, finish) {
  pushUndo();
  if (finish) mod.finish = finish;
  else delete mod.finish;
  const ref = moduleDom.get(mod.id);
  if (ref) {
    ref.el.dataset.theme = mod.finish || state.faceplate;
    const dot = ref.el.querySelector(".ar-mod-finish");
    if (dot) paintFinishDot(dot, mod);
  }
  scheduleStateSync();
  requestAnimationFrame(() => renderCables());
}

let finishMenu = null;
function closeFinishMenu() {
  finishMenu?.remove();
  finishMenu = null;
}
function openFinishMenu(mod, anchor) {
  closeFinishMenu();
  const spec = MODULE_SPECS[mod.type];
  const menu = document.createElement("div");
  menu.className = "ar-finish-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", `${spec.code} finish`);
  const item = (label, finish, checked, onPick, cls = "") => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "menuitemradio");
    b.setAttribute("aria-checked", String(checked));
    b.className = cls;
    b.innerHTML = `<span class="finish-swatch" data-finish="${finish}"></span><span></span>`;
    b.lastChild.textContent = label;
    b.addEventListener("click", () => {
      onPick();
      closeFinishMenu();
    });
    menu.append(b);
    return b;
  };
  const head = document.createElement("div");
  head.className = "ar-finish-menu-title";
  head.textContent = `${spec.code} · Finish`;
  menu.append(head);
  item(`Follow the rack (${finishName(state.faceplate)})`, state.faceplate, !mod.finish, () => setModuleFinish(mod, null), "follow");
  for (const f of FINISHES) item(f.name, f.id, mod.finish === f.id, () => setModuleFinish(mod, f.id));
  const all = document.createElement("button");
  all.type = "button";
  all.className = "ar-finish-menu-all";
  all.textContent = `Use ${finishName(mod.finish || state.faceplate)} on every module`;
  all.addEventListener("click", () => {
    pushUndo();
    const chosen = mod.finish || state.faceplate;
    for (const m of state.modules) delete m.finish;
    setFaceplate(chosen, { remember: true });
    scheduleStateSync();
    closeFinishMenu();
  });
  menu.append(all);
  document.body.append(menu);
  const r = anchor.getBoundingClientRect();
  const w = menu.offsetWidth;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  menu.style.top = `${Math.min(window.innerHeight - menu.offsetHeight - 8, r.bottom + 8)}px`;
  finishMenu = menu;
  (menu.querySelector('[aria-checked="true"]') || menu.querySelector("button"))?.focus();
}
document.addEventListener("pointerdown", (e) => {
  if (finishMenu && !finishMenu.contains(e.target) && !e.target.closest(".ar-mod-finish")) closeFinishMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && finishMenu) closeFinishMenu();
});

function readStoredFinish() {
  try {
    const v = localStorage.getItem("agentRack.faceplate");
    return FINISHES.some((f) => f.id === v) ? v : null;
  } catch {
    return null;
  }
}

function setFaceplate(finish, { remember = false } = {}) {
  state.faceplate = finish;
  if (remember) {
    state.faceplateChosen = true;
    try {
      localStorage.setItem("agentRack.faceplate", finish);
    } catch {
      /* private mode: the choice lasts for this session */
    }
  }
  // Modules with their own finish keep it; the rest follow the rack.
  document.querySelectorAll(".ar-module").forEach((p) => {
    const m = state.modules.find((x) => x.id === Number(p.dataset.modId));
    p.dataset.theme = m?.finish || finish;
  });
  document.querySelectorAll(".ar-mod-finish").forEach((d) => {
    const m = state.modules.find((x) => x.id === Number(d.closest(".ar-module")?.dataset.modId));
    if (m) paintFinishDot(d, m);
  });
  if (dom.moduleCatalogList?.childElementCount) populateCatalog(dom.moduleSearch?.value || "");
  dom.finishSwatches
    ?.querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-checked", String(b.dataset.finish === finish)));
  requestAnimationFrame(() => renderCables());
}

// ==================== UI WIRING ====================
async function toggleAudio(forceOn = null) {
  const wantOn = forceOn !== null ? forceOn : !audio.running;
  if (wantOn) {
    try {
      await audio.ensureStarted(state);
    } catch (err) {
      dom.engineStatus.textContent = `The sound could not start: ${err.message}`;
    }
  } else {
    await audio.suspend();
  }
  const live = audio.running;
  dom.audioToggleBtn.classList.toggle("live", live);
  dom.audioToggleBtn.setAttribute("aria-pressed", String(live));
  dom.audioToggleBtn.setAttribute("aria-label", live ? "Pause the patch" : "Play the patch");
  dom.audioLabel.textContent = live ? "Pause" : "Play";
  lastHeard = performance.now();
  scheduleStateSync();
}

// The rack keeps playing behind other windows: an artist plays it while working in AGENT DAW.
// Closing the window stops it; the host says so, as a closed and a covered window look alike here.
window.addEventListener("studio-window-closed", () => void toggleAudio(false));

// A rack that runs without a sound says so instead of leaving the artist to guess.
let lastHeard = 0;
let saidQuiet = false;
function watchForSilence(t) {
  const now = performance.now();
  if (!audio.running || t.meterL > 0.002 || t.meterR > 0.002) {
    lastHeard = now;
    if (saidQuiet) {
      saidQuiet = false;
      dom.engineStatus.textContent = "Playing";
    }
    return;
  }
  if (!saidQuiet && now - lastHeard > 6000) {
    saidQuiet = true;
    dom.engineStatus.textContent = "Nothing reaches A1-OUT. Check its cables, its MUTE and RUN on A1-CLK.";
  }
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
  const contentW = maxHp * PANEL_HP_PX + 64;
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
        <span class="ar-catalog-thumb" aria-hidden="true"></span>
        <span class="ar-catalog-text">
          <span class="ar-catalog-name">${m.name}</span>
          <span class="ar-catalog-code">${m.code} · <span class="ar-mono">${m.hp} HP</span></span>
        </span>
      `;
      // A live miniature of the real faceplate, in the current finish.
      const thumb = btn.querySelector(".ar-catalog-thumb");
      const spec = MODULE_SPECS[m.type];
      const preview = buildPanel(
        { id: -1, type: m.type, params: defaultParamsFor(m.type), hpX: 0, row: 0 },
        spec,
        previewContext()
      );
      thumb.style.setProperty("--w", `${spec.hp * PANEL_HP_PX}px`);
      thumb.append(preview.el);
      preview.refresh();
      btn.addEventListener("click", () => {
        const added = addModule(m.type);
        showToast(`Added ${m.code} ${m.name} (#${added.id})`);
      });
      dom.moduleCatalogList.appendChild(btn);
    }
  }
}

function updateStatusCounts() {
  dom.patchCounts.textContent = `${state.modules.length} modules, ${state.cables.length} cables`;
  dom.patchName.textContent = state.patchName;
  dom.patchList?.querySelectorAll("[data-patch]").forEach((b) => b.classList.toggle("open", b.dataset.patch === state.patchId));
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

// ==================== PATCHES, GUIDE, MENUS ====================
/** The patch as it sits in the rack: every module at its width, in the color of its nameplate. */
function patchStrip(p) {
  return p.modules
    .map((m) => `<i style="flex:${MODULE_SPECS[m.type].hp};background:${MODULE_SPECS[m.type].accent}"></i>`)
    .join("");
}

function buildPatchList() {
  dom.patchList.replaceChildren(
    ...FACTORY_PRESETS.map((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ar-patch-card";
      b.dataset.patch = p.id;
      b.innerHTML = `<span class="ar-patch-strip" aria-hidden="true">${patchStrip(p)}</span><small></small><strong></strong><span class="ar-patch-text"></span>`;
      b.querySelector("small").textContent = `${p.category} · ${p.bpm}`;
      b.querySelector("strong").textContent = p.name;
      b.querySelector(".ar-patch-text").textContent = p.description || "";
      b.addEventListener("click", () => {
        dom.patchSheet.close();
        loadPreset(p.id);
        requestAnimationFrame(() => fitRackToViewport());
        void toggleAudio(true);
      });
      return b;
    })
  );
}

function buildSheets() {
  const carries = [
    ["audio", "Sound", "What you hear, on its way to A1-OUT."],
    ["pitch", "Pitch", "Which note to play."],
    ["gate", "Clock and gates", "When to play it."],
    ["cv", "Movement", "A slow or fast change, such as an envelope on a filter."],
    ["aux", "The other side", "The right half of a stereo sound."],
    ["accent", "Accents and triggers", "A push on one hit."],
  ];
  document.getElementById("cableLegend").innerHTML = carries
    .map(([id, name, text]) => `<li><i style="background:${SIGNAL_COLORS[id]}"></i><div><strong>${name}</strong><p>${text}</p></div></li>`)
    .join("");
  const open = (sheet) => {
    document.querySelectorAll(".ar-menu[open]").forEach((m) => (m.open = false));
    if (!document.querySelector("dialog[open]")) sheet.showModal();
  };
  dom.patchBtn.addEventListener("click", () => open(dom.patchSheet));
  dom.guideBtn.addEventListener("click", () => open(dom.guideSheet));
  for (const sheet of [dom.patchSheet, dom.guideSheet])
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet || e.target.closest("[data-close]")) sheet.close();
    });
  // One menu at a time; a press elsewhere or Escape closes it.
  document.addEventListener("pointerdown", (e) => {
    document.querySelectorAll(".ar-menu[open]").forEach((m) => {
      if (!m.contains(e.target)) m.open = false;
    });
  });
  document.getElementById("fileMenu").addEventListener("click", (e) => {
    if (e.target.closest("button")) e.currentTarget.open = false;
  });
  dom.guideSheet.addEventListener("click", (e) => {
    const ask = e.target.closest("[data-ask]");
    if (!ask) return;
    const said = ask.querySelector("span");
    navigator.clipboard.writeText(ask.dataset.ask).then(
      () => (said.textContent = "Copied"),
      () => (said.textContent = "Select and copy")
    );
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll(".ar-menu[open]").forEach((m) => (m.open = false));
  });
}

// ==================== INITIALIZATION ====================
function init() {
  buildPatchList();
  buildSheets();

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

  buildFinishSwatches();
  dom.finishSwatches?.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-finish]");
    if (b) setFaceplate(b.dataset.finish, { remember: true });
  });
  setFaceplate(state.faceplate);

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
    if (e.target.tagName === "INPUT" || document.querySelector("dialog[open]")) return;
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
    if (e.key.toLowerCase() === "p" && !e.metaKey && !e.ctrlKey && e.code === "KeyP") {
      dom.patchBtn.click();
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
