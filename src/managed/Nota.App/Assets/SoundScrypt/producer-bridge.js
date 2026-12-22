// SPDX-License-Identifier: AGPL-3.0-only
// SoundScrypt inside AGENT DAW: carries Producer's commands from the local bridge (/v1/events) to
// the studio's own interface (window.SoundScrypt), answers with what really happened, brings in
// Chip Vault's chips as sounds, and passes theme changes on.
// [impl->req~ao-dec-1228~1] [impl->req~ao-dec-1238~1] [impl->req~ao-dec-1239~1]

(() => {
  const studio = () => window.SoundScrypt;
  /** The page's module runs after this script; wait for it. */
  const ready = new Promise((done) => {
    const look = () => (studio() ? done() : setTimeout(look, 50));
    look();
  });

  // One reply per command: { ok, … }. Unknown commands name the ones there are.
  const commands = {
    get_state: () => ({ ok: true, state: studio().state() }),
    reference: () => ({ ok: true, ...studio().reference() }),
    set_code: (c) => studio().setCode(String(c.code ?? ""), { say: c.say, play: c.autoPlay !== false, typed: c.animate !== false }),
    add_part: (c) => studio().addPart({ name: String(c.name ?? "part"), code: String(c.code ?? ""), say: c.say }),
    what_if: (c) => studio().whatIf(String(c.track ?? ""), String(c.move ?? ""), typeof c.on === "boolean" ? c.on : undefined),
    play: () => studio().transport("play"),
    restart: () => studio().transport("restart"),
    stop: () => studio().transport("stop"),
    set_intensity: (c) => studio().intensity(Number(c.value ?? c.intensity ?? 0.7)),
    load_composition: (c) => studio().load(String(c.name ?? c.query ?? "")),
    set_track: (c) => studio().mix(String(c.track ?? ""), String(c.mode).toLowerCase() === "solo" ? "solo" : "mute"),
    export_wav: () => studio().export("wav"),
    export_json: () => studio().export("json"),
    send_to_daw: () => studio().export("daw"),
    say: (c) => (studio().say(String(c.text ?? "")), { ok: true }),
    list_chips: async () => {
      const res = await fetch("/v1/chips");
      return res.ok ? res.json() : { ok: false, error: `HTTP ${res.status}` };
    },
    inject_rom_template: async (c) => {
      const id = String(c.chipId ?? "a1-electro-dmx-cc0");
      await loadChips();
      return studio().addPart({ name: "chip", code: `rom(${JSON.stringify(id)}, "0 ~ 1 ~").gain(0.8)`, say: `Adding the chip ${id}` });
    },
  };

  async function push(ackId, ackResult) {
    try {
      const s = studio().state();
      await fetch("/v1/soundscrypt/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: { ...s, codeLines: s.code.split("\n").length, connected: true }, ackId, ackResult }),
      });
    } catch { /* AGENT DAW is closing */ }
  }

  async function run(command) {
    await ready;
    const action = String(command?.action ?? "").toLowerCase();
    let result;
    try {
      result = commands[action]
        ? await commands[action](command)
        : { ok: false, error: `Unknown SoundScrypt command: ${action}`, commands: Object.keys(commands) };
    } catch (err) {
      result = { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    if (command?.ackId) await push(command.ackId, result);
    return result;
  }

  // ---------- Chip Vault ----------
  // A chip's bytes become one short recording per slice, so a song plays them like any sound.
  // Formats: 0 is 8-bit mu-law, 2 is signed 8-bit, anything else unsigned 8-bit.
  function decode(byte, format) {
    if (format === 2) return ((byte << 24) >> 24) / 128;
    if (format !== 0) return (byte - 128) / 128;
    const u = ~byte & 0xff;
    const size = ((((u & 0x0f) << 3) + 0x84) << ((u >> 4) & 0x07)) - 0x84;
    return ((u & 0x80 ? -1 : 1) * size) / 32768;
  }
  function wav(bytes, format, rate) {
    const view = new DataView(new ArrayBuffer(44 + bytes.length * 2));
    const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF"); view.setUint32(4, 36 + bytes.length * 2, true); text(8, "WAVEfmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data");
    view.setUint32(40, bytes.length * 2, true);
    bytes.forEach((b, i) => view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, decode(b, format))) * 32767), true));
    return new Blob([view.buffer], { type: "audio/wav" });
  }
  const loaded = new Set();
  async function loadChips() {
    await ready;
    const res = await fetch("/v1/chips");
    if (!res.ok) return;
    for (const chip of (await res.json()).chips ?? []) {
      if (loaded.has(chip.id)) continue;
      const raw = await fetch(`/v1/chips/${encodeURIComponent(chip.id)}/raw`);
      if (!raw.ok) continue;
      const bytes = new Uint8Array(await raw.arrayBuffer());
      const count = Math.max(1, Math.min(64, chip.slices || 8));
      const size = Math.max(1, Math.floor(bytes.length / count));
      const rate = Math.max(8000, Math.min(48000, Math.round(chip.recommendedClockHz || 26040)));
      studio().addSound({
        name: chip.id.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""),
        label: chip.name || chip.id,
        files: Array.from({ length: count }, (_, i) => wav(bytes.subarray(i * size, (i + 1) * size), chip.formatCode ?? 0, rate)),
      });
      loaded.add(chip.id);
    }
  }

  // ---------- The bridge ----------
  async function connect() {
    await ready;
    const events = new EventSource("/v1/events?client=soundscrypt");
    events.onopen = () => push();
    events.addEventListener("soundscrypt_command", (e) => {
      try { void run(JSON.parse(e.data)); } catch { /* not a command */ }
    });
    events.addEventListener("theme", (e) => {
      try { window.dispatchEvent(new CustomEvent("studio-theme", { detail: JSON.parse(e.data) })); } catch { /* not a theme */ }
    });
    setInterval(() => push(), 4000);
    void loadChips().catch(() => {});
    // Covered by another window the song plays on; closed, it stops.
    window.addEventListener("studio-window-closed", () => studio().transport("stop"));
  }
  void connect();

  window.__SOUNDSCRYPT_PRODUCER__ = { executeCommand: run, getState: () => studio()?.state() };
})();
