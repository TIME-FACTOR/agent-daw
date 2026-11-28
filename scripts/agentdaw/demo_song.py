#!/usr/bin/env python3
"""Build the Agent DAW website demo song in a running app through its MCP server.

usage: demo_song.py <port>
A minor, 124 BPM, 32 bars: Intro 1-8, Verse 9-16, Drop 17-28, Outro 29-32.
"""
import json
import re
import sys

sys.argv = [sys.argv[0], sys.argv[1], "noop"]
import mcp  # noqa: E402

mcp.init()


def call(tool, **args):
    out = mcp.call(tool, args)
    if out.startswith("ERROR"):
        print(f"{tool} {args} -> {out}")
    return out


def num(out):
    m = re.search(r"-?\d+", out)
    return int(m.group(0)) if m else None


BAR = 4
ov = json.loads(call("get_overview"))
for t in ov["tracks"]:
    if t["type"] in ("instrument", "audio"):
        call("remove_track", trackId=t["id"])

call("set_tempo", bpm=124)
call("set_project_key", key="Am")


def track(kind, name, colour):
    tid = num(call("add_instrument_track", kind=kind))
    call("rename_track", trackId=tid, name=name)
    return tid


def clip(tid, bar, bars, notes, name=None):
    idx = num(call("add_midi_clip", trackId=tid, startBeat=(bar - 1) * BAR, lengthBeats=bars * BAR))
    call("add_notes", trackId=tid, clipIndex=idx, notes=notes)
    return idx


def n(p, s, l, v=0.8):
    return {"pitch": p, "start": s, "length": l, "velocity": v}


# Drums -------------------------------------------------------------------
out = call("add_drum_kit_track", kitId="kompakt")
drums = num(out)
call("rename_track", trackId=drums, name="Drums")


def beat(bars, full=True):
    notes = []
    for b in range(bars * 4):
        notes.append(n(36, b, 0.5, 0.95))                       # kick, four on the floor
        notes.append(n(42, b + 0.5, 0.25, 0.6 if full else 0.45))  # off-beat hat
        if full and b % 4 in (1, 3):
            notes.append(n(39, b, 0.5, 0.85))                   # clap on 2 and 4
        if full and b % 2 == 1:
            notes.append(n(42, b + 0.75, 0.25, 0.35))
    return notes


clip(drums, 5, 4, beat(4, full=False))
clip(drums, 9, 8, beat(8))
clip(drums, 17, 12, beat(12))

# Bass --------------------------------------------------------------------
bass = track(13, "Bass", 2)
prog = [45, 41, 36, 43]  # A, F, C, G (bass register)


def bassline(bars):
    notes = []
    for bar in range(bars):
        root = prog[bar % 4]
        for e in range(8):
            if e % 2 == 1 or e == 0:
                notes.append(n(root + (12 if e == 7 else 0), bar * 4 + e * 0.5, 0.4, 0.8 if e % 2 else 0.95))
    return notes


clip(bass, 9, 8, bassline(8))
clip(bass, 17, 12, bassline(12))

# Keys --------------------------------------------------------------------
keys = track(16, "Keys", 3)
chords = [[57, 60, 64], [53, 57, 60], [48, 55, 60, 64], [55, 59, 62]]


def comp(bars, stab=False):
    notes = []
    for bar in range(bars):
        ch = chords[bar % 4]
        if stab:
            for s in (0.5, 1.5, 2.5, 3.0):
                notes += [n(p, bar * 4 + s, 0.35, 0.7) for p in ch]
        else:
            notes += [n(p, bar * 4, 3.8, 0.6) for p in ch]
    return notes


clip(keys, 1, 8, comp(8))
clip(keys, 9, 8, comp(8, stab=True))
clip(keys, 17, 12, comp(12, stab=True))
clip(keys, 29, 4, comp(4))

# Lead --------------------------------------------------------------------
lead = track(5, "Lead", 6)
motif = [(76, 0, 0.75), (74, 0.75, 0.75), (72, 1.5, 0.5), (69, 2, 1.5), (72, 4, 0.75), (74, 4.75, 0.75),
         (76, 5.5, 0.5), (79, 6, 1.5), (77, 8, 0.75), (76, 8.75, 0.75), (74, 9.5, 0.5), (72, 10, 1.5),
         (71, 12, 0.5), (72, 12.5, 0.5), (74, 13, 0.5), (76, 13.5, 2.5)]


def melody(bars):
    out_notes = []
    for rep in range(bars // 4):
        out_notes += [n(p, rep * 16 + s, l, 0.85) for p, s, l in motif]
    return out_notes


clip(lead, 17, 12, melody(12))

# Pad ---------------------------------------------------------------------
pad = track(14, "Pad", 5)
clip(pad, 1, 8, [n(p, bar * 4, 4, 0.5) for bar in range(8) for p in [x + 12 for x in chords[bar % 4]]])
clip(pad, 17, 16, [n(p, bar * 4, 4, 0.45) for bar in range(16) for p in [x + 12 for x in chords[bar % 4]]])

call("set_sections", sections=[
    {"startBeat": 0, "lengthBeats": 32, "name": "Intro"},
    {"startBeat": 32, "lengthBeats": 32, "name": "Verse"},
    {"startBeat": 64, "lengthBeats": 48, "name": "Drop"},
    {"startBeat": 112, "lengthBeats": 16, "name": "Outro"},
])
call("seek", beat=80)
call("fit_arrangement")
print(call("get_overview")[:300])
