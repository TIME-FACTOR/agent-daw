// SPDX-License-Identifier: AGPL-3.0-only
// Agent One Producer Live-Control Bridge for SoundScrypt (inside AGENT DAW)
// Connects SoundScrypt to AgentDawBridgeServer SSE (/v1/events) so Producer Bot can
// read/edit code, control transport, dial Intensity, solo/mute stems, load compositions,
// and export WAV/JSON while the artist watches live.
// [impl->req~ao-dec-1228~1]

(() => {
  const BANNER_ID = "a1-soundscrypt-producer-banner";
  let hideTimer = null;

  function showProducerBanner(message) {
    let el = document.getElementById(BANNER_ID);
    if (!el) {
      el = document.createElement("div");
      el.id = BANNER_ID;
      Object.assign(el.style, {
        position: "fixed",
        right: "16px",
        bottom: "16px",
        zIndex: "99999",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "8px 14px",
        borderRadius: "999px",
        background: "rgba(11, 15, 25, 0.94)",
        border: "1px solid #2F63ED",
        color: "#F7F9FC",
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize: "12px",
        fontWeight: "600",
        boxShadow: "0 10px 28px rgba(0, 0, 0, 0.55), 0 0 18px rgba(47, 99, 237, 0.35)",
        transition: "opacity 200ms ease, transform 200ms ease",
        pointerEvents: "none",
      });
      document.body.appendChild(el);
    }
    el.innerHTML = `<span style="width:8px;height:8px;border-radius:99px;background:#42D99B;box-shadow:0 0 8px #42D99B;display:inline-block"></span><span>Producer · ${escapeHtml(message)}</span>`;
    el.style.opacity = "1";
    el.style.transform = "translateY(0)";
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
    }, 3200);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function findCodeMirrorView() {
    const content = document.querySelector(".cm-content");
    if (content && content.cmView && content.cmView.view) return content.cmView.view;
    const editor = document.querySelector(".cm-editor");
    if (editor && editor.cmView && editor.cmView.view) return editor.cmView.view;
    if (content) {
      for (const key of Object.keys(content)) {
        const v = content[key];
        if (v && v.view && typeof v.view.dispatch === "function" && v.view.state?.doc) {
          return v.view;
        }
      }
    }
    return null;
  }

  function readCode() {
    const view = findCodeMirrorView();
    if (view && view.state?.doc) return view.state.doc.toString();
    const content = document.querySelector(".cm-content");
    if (content) return content.innerText || content.textContent || "";
    const ta = document.querySelector("textarea");
    return ta ? ta.value : "";
  }

  async function setCodeLive(code, { animate = true } = {}) {
    const text = String(code ?? "");
    const view = findCodeMirrorView();
    if (view && typeof view.dispatch === "function") {
      if (animate && text.length > 0 && text.length < 4000) {
        // Stream cleanly in chunks so the user watches Producer author the live script
        const lines = text.split("\n");
        let built = "";
        for (let i = 0; i < lines.length; i++) {
          built += (i > 0 ? "\n" : "") + lines[i];
          view.dispatch({
            changes: { from: 0, to: view.state.doc.length, insert: built },
          });
          if (i % 2 === 0) await new Promise((r) => setTimeout(r, 18));
        }
      } else {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: text },
        });
      }
      return true;
    }
    const content = document.querySelector(".cm-content");
    if (content) {
      content.focus();
      document.execCommand("selectAll", false);
      document.execCommand("insertText", false, text);
      return true;
    }
    const ta = document.querySelector("textarea");
    if (ta) {
      ta.value = text;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }
    return false;
  }

  function findIntensityInput() {
    const byLabel = document.querySelector('input[type="range"][aria-label*="ntensity" i], input[type="range"][title*="ntensity" i]');
    if (byLabel) return byLabel;
    const ranges = [...document.querySelectorAll('input[type="range"]')];
    return ranges.find((r) => !/position|seek|time/i.test(r.getAttribute("aria-label") || "")) || ranges[0] || null;
  }

  async function animateIntensity(target) {
    const input = findIntensityInput();
    if (!input) return false;
    const min = Number(input.min || 0);
    const max = Number(input.max || 1);
    const norm = target > max && max <= 1 ? target / 100 : target;
    const clamped = Math.max(min, Math.min(max, norm));
    const startVal = Number(input.value || min);
    const steps = 12;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    for (let i = 1; i <= steps; i++) {
      const v = startVal + ((clamped - startVal) * i) / steps;
      if (setter) setter.call(input, String(v));
      else input.value = String(v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 18));
    }
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function clickTransport(mode) {
    if (mode === "stop") {
      const stopBtn = document.querySelector('button[aria-label="Stop playback"], button[title="Stop"]');
      if (stopBtn) { stopBtn.click(); return true; }
    }
    if (mode === "play" || mode === "restart") {
      const playBtn = document.querySelector(
        'button[aria-label*="Play" i], button[aria-label*="Pause" i], [aria-label="Transport"] button'
      );
      if (mode === "restart") {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", metaKey: true, ctrlKey: true, bubbles: true }));
        return true;
      }
      if (playBtn) { playBtn.click(); return true; }
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true }));
      return true;
    }
    return false;
  }

  function listTrackButtons() {
    const container = document.querySelector('[aria-label="Tracks"], [aria-label="Arrangement"]');
    if (!container) return [];
    const rows = [...container.querySelectorAll("button, [role='button']")];
    return rows.map((el) => ({
      label: (el.getAttribute("aria-label") || el.textContent || "").trim(),
      el,
    })).filter((x) => x.label);
  }

  function snapshotState() {
    const intensityEl = findIntensityInput();
    const stopBtn = document.querySelector('button[aria-label="Stop playback"]');
    const tracks = [...document.querySelectorAll('[aria-label="Tracks"] [class*="track"], [aria-label="Arrangement"] [data-track]')]
      .map((el) => (el.textContent || "").trim().slice(0, 60))
      .filter(Boolean);
    return {
      title: document.title,
      code: readCode(),
      codeLines: readCode().split("\n").length,
      intensity: intensityEl ? Number(intensityEl.value) : null,
      playing: stopBtn ? !stopBtn.disabled : null,
      tracks,
      connected: true,
    };
  }

  async function pushState(ackId = null, ackResult = null) {
    try {
      await fetch("/v1/soundscrypt/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: snapshotState(), ackId, ackResult }),
      });
    } catch { /* ignore */ }
  }

  async function handleCommand(cmd) {
    if (!cmd || typeof cmd !== "object") return;
    const action = String(cmd.action || "").toLowerCase();
    let result = { ok: true };
    try {
      switch (action) {
        case "set_code": {
          showProducerBanner("Writing SoundScrypt code live…");
          const ok = await setCodeLive(cmd.code ?? "", { animate: cmd.animate !== false });
          if (cmd.autoPlay) clickTransport("restart");
          result = { ok, lines: readCode().split("\n").length };
          break;
        }
        case "play": {
          showProducerBanner("Starting SoundScrypt playback");
          result = { ok: clickTransport("play") };
          break;
        }
        case "restart": {
          showProducerBanner("Restarting SoundScrypt playback");
          result = { ok: clickTransport("restart") };
          break;
        }
        case "stop": {
          showProducerBanner("Stopping SoundScrypt playback");
          result = { ok: clickTransport("stop") };
          break;
        }
        case "set_intensity": {
          const val = Number(cmd.value ?? cmd.intensity ?? 0.7);
          showProducerBanner(`Dialing Intensity → ${Math.round(val <= 1 ? val * 100 : val)}%`);
          result = { ok: await animateIntensity(val), intensity: val };
          break;
        }
        case "load_composition": {
          const query = String(cmd.name || cmd.query || "").toLowerCase();
          showProducerBanner(`Loading composition "${cmd.name || "next"}"`);
          const openBtn = document.querySelector('button[aria-label="Compositions"], button[title*="Compositions"]');
          if (openBtn) {
            openBtn.click();
            await new Promise((r) => setTimeout(r, 140));
            const btns = [...document.querySelectorAll("button")].filter((b) =>
              query ? (b.textContent || b.getAttribute("aria-label") || "").toLowerCase().includes(query) : false
            );
            if (btns[0]) {
              btns[0].click();
              result = { ok: true, selected: btns[0].textContent?.trim() || query };
            } else {
              result = { ok: false, error: `Composition "${cmd.name}" not found in picker.` };
            }
          } else {
            result = { ok: false, error: "Compositions menu button unavailable." };
          }
          break;
        }
        case "set_track": {
          const track = String(cmd.track || "").toLowerCase();
          const mode = String(cmd.mode || "mute").toLowerCase(); // mute | solo
          showProducerBanner(`Toggling ${mode} on ${cmd.track || "track"}`);
          const buttons = listTrackButtons();
          const match = buttons.find((b) => b.label.toLowerCase().includes(mode) && (!track || b.label.toLowerCase().includes(track)));
          if (match) {
            match.el.click();
            result = { ok: true, clicked: match.label };
          } else {
            result = { ok: false, error: `No ${mode} control found for track "${cmd.track}".` };
          }
          break;
        }
        case "export_wav": {
          showProducerBanner("Triggering SoundScrypt WAV export");
          const btn = document.querySelector('button[aria-label="Export WAV"], button[title="Export WAV"]');
          if (btn) { btn.click(); result = { ok: true }; }
          else result = { ok: false, error: "Export WAV button not visible." };
          break;
        }
        case "export_json": {
          showProducerBanner("Triggering SoundScrypt JSON export");
          const btn = document.querySelector('button[aria-label="Export JSON"], button[title="Export JSON"]');
          if (btn) { btn.click(); result = { ok: true }; }
          else result = { ok: false, error: "Export JSON button not visible." };
          break;
        }
        case "get_state": {
          result = { ok: true, state: snapshotState() };
          break;
        }
        case "list_chips": {
          const res = await fetch("/v1/chips");
          result = res.ok ? await res.json() : { ok: false, error: `HTTP ${res.status}` };
          break;
        }
        case "inject_rom_template": {
          const chipId = String(cmd.chipId || "a1-electro-dmx-cc0");
          const clock = Number(cmd.clockHz || 22050);
          const bend = Number(cmd.bendMask || 0);
          const snippet = [
            `// Chip Vault live-code sketch · chip: ${chipId} (local BYO-ROM / CC0 starter)`,
            `// Portable JSON stores chip alias only — raw ROM bytes never leave your computer.`,
            `const chip = await rom(${JSON.stringify(chipId)});`,
            `const kit = chip.clock(${clock}).bend(${bend});`,
            `// Trigger 8-bit u-law slices (0..7) or scan 256-sample wavetable frames:`,
            `// kit.slice(0) // kick | kit.slice(1) // snare | kit.wave(12) // PPG wave`,
          ].join("\n");
          showProducerBanner(`Loading Chip Vault "${chipId}" into SoundScrypt`);
          const ok = await setCodeLive(snippet, { animate: cmd.animate !== false });
          result = { ok, chipId, clockHz: clock, bendMask: bend };
          break;
        }
        default:
          result = { ok: false, error: `Unknown SoundScrypt command: ${action}` };
      }
    } catch (err) {
      result = { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    await pushState(cmd.ackId, result);
  }

  // [impl->req~ao-dec-1237~1] [impl->req~ao-dec-1238~1]
  // Clean-room ITU-T G.711 u-law decoder + global rom(chipId) DSL for SoundScrypt live coding.
  function decodeMuLawByte(b) {
    const u = (~b) & 0xff;
    const sign = (u & 0x80) ? -1 : 1;
    const exp = (u >> 4) & 0x07;
    const mant = u & 0x0f;
    const t = ((mant << 3) + 0x84) << exp;
    return Math.max(-1, Math.min(1, (sign * (t - 0x84)) / 32768));
  }

  function decodeRomBytes(bytes, formatCode = 0, bendMask = 0) {
    const out = new Float32Array(bytes.length);
    const mask = bendMask & 0xff;
    for (let i = 0; i < bytes.length; i++) {
      const addr = mask ? ((i ^ (mask << 2)) % bytes.length) : i;
      const b = bytes[addr];
      if (formatCode === 0) out[i] = decodeMuLawByte(b);
      else if (formatCode === 2) out[i] = ((b << 24) >> 24) / 128;
      else out[i] = (b - 128) / 128;
    }
    return out;
  }

  const chipCache = new Map();
  async function loadRomHandle(chipId) {
    const id = String(chipId || "a1-electro-dmx-cc0");
    if (!chipCache.has(id)) {
      const [metaRes, rawRes] = await Promise.all([
        fetch("/v1/chips"),
        fetch(`/v1/chips/${encodeURIComponent(id)}/raw`),
      ]);
      const metaList = metaRes.ok ? (await metaRes.json()).chips || [] : [];
      const meta = metaList.find((c) => c.id === id) || { id, name: id, formatCode: 0, recommendedClockHz: 26040, slices: 8 };
      if (!rawRes.ok) throw new Error(`Chip Vault chip "${id}" not found locally.`);
      const bytes = new Uint8Array(await rawRes.arrayBuffer());
      chipCache.set(id, { meta, bytes });
    }
    const { meta, bytes } = chipCache.get(id);
    const makeView = (clockHz, bendMask, formatCode) => ({
      id: meta.id,
      meta,
      clockHz,
      bendMask,
      clock(hz) { return makeView(Math.max(500, Math.min(50000, Number(hz) || clockHz)), bendMask, formatCode); },
      bend(mask) { return makeView(clockHz, (Number(mask) || 0) & 0xff, formatCode); },
      dac(fmtCode) { return makeView(clockHz, bendMask, Number(fmtCode) || 0); },
      era() { return meta.bandmateHint || null; },
      slice(index = 0) {
        const count = meta.slices || 8;
        const idx = ((Math.floor(index) % count) + count) % count;
        const chunk = Math.max(1, Math.floor(bytes.length / count));
        const start = idx * chunk;
        const sub = bytes.subarray(start, Math.min(bytes.length, start + chunk));
        return { samples: decodeRomBytes(sub, formatCode, bendMask), clockHz, chipId: meta.id, slice: idx };
      },
      wave(frame = 0) {
        const nFrames = Math.max(1, Math.floor(bytes.length / 256));
        const f = ((Math.floor(frame) % nFrames) + nFrames) % nFrames;
        const sub = bytes.subarray(f * 256, Math.min(bytes.length, (f + 1) * 256));
        return { samples: decodeRomBytes(sub, formatCode, bendMask), frame: f, totalFrames: nFrames, chipId: meta.id };
      },
      toAudioBuffer(audioCtx, sliceIndex = 0) {
        const decoded = this.slice(sliceIndex);
        const buf = audioCtx.createBuffer(1, decoded.samples.length, Math.max(8000, Math.min(96000, Math.round(clockHz))));
        buf.getChannelData(0).set(decoded.samples);
        return buf;
      },
    });
    return makeView(meta.recommendedClockHz || 26040, 0, meta.formatCode ?? 0);
  }

  window.ChipVault = {
    list: async () => (await fetch("/v1/chips")).json(),
    rom: loadRomHandle,
  };
  if (typeof window.rom === "undefined") {
    window.rom = loadRomHandle;
  }

  function connect() {
    if (typeof EventSource === "undefined") return;
    const es = new EventSource("/v1/events?client=soundscrypt");
    es.onopen = () => pushState();
    es.addEventListener("soundscrypt_command", (ev) => {
      try { handleCommand(JSON.parse(ev.data)); } catch { /* ignore */ }
    });
    setInterval(() => pushState(), 4000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) return;
      const stopBtn = document.querySelector('button[aria-label="Pause"], button[aria-label="Stop"], button[title*="Pause"], button[title*="Stop"]');
      if (stopBtn) stopBtn.click();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", connect);
  } else {
    connect();
  }

  window.__SOUNDSCRYPT_PRODUCER__ = {
    getState: snapshotState,
    executeCommand: handleCommand,
  };
})();
