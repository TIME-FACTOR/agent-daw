#!/usr/bin/env python3
"""Generate Agent DAW built-in themes from Agent One's skins and looks.

Reads Agent One's styles.css (skins) and server/themes/looks/*.ts (looks), maps each palette onto
Agent DAW's token catalogue by tone, repairs every readability pairing the app enforces, and writes
<out>/<id>.json plus <out>/order.txt (the built-in order).

usage: themes.py <agent-one app dir> <nota theme dir> <out dir>
"""
import json
import math
import os
import re
import sys

# ---------------------------------------------------------------- colour maths

def hex2rgb(h):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) == 8:  # CSS #RRGGBBAA
        r, g, b, a = (int(h[i:i + 2], 16) for i in (0, 2, 4, 6))
        return (r / 255, g / 255, b / 255, a / 255)
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return (r / 255, g / 255, b / 255, 1.0)


def rgb2hex(c):
    r, g, b = (max(0, min(255, round(v * 255))) for v in c[:3])
    return f"#{r:02X}{g:02X}{b:02X}"


def over(fg, bg):
    a = fg[3]
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3)) + (1.0,)


def lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def delin(v):
    return 12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055


def oklab(c):
    r, g, b = (lin(v) for v in c[:3])
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (math.copysign(abs(x) ** (1 / 3), x) for x in (l, m, s))
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def from_oklab(L, a, b):
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return tuple(max(0.0, min(1.0, delin(max(0.0, min(1.0, v))))) for v in (r, g, bb)) + (1.0,)


def lch(c):
    L, a, b = oklab(c)
    return L, math.hypot(a, b), math.atan2(b, a)


def from_lch(L, C, h):
    L = max(0.0, min(1.0, L))
    # pull chroma in until the colour is inside sRGB
    for _ in range(40):
        a, b = C * math.cos(h), C * math.sin(h)
        l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
        m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
        s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
        rgb = (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
               -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
               -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
        if all(-1e-4 <= v <= 1 + 1e-4 for v in rgb):
            break
        C *= 0.93
    return from_oklab(L, C * math.cos(h), C * math.sin(h))


def mix(c1, c2, t):
    a, b = oklab(c1), oklab(c2)
    return from_oklab(*(a[i] + (b[i] - a[i]) * t for i in range(3)))


def luminance(c):
    r, g, b = (lin(v) for v in c[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = luminance(a), luminance(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def lab76(c):
    r, g, b = (lin(v) for v in c[:3])
    x = (r * .4124 + g * .3576 + b * .1805) / .95047
    y = r * .2126 + g * .7152 + b * .0722
    z = (r * .0193 + g * .1192 + b * .9505) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


def delta_e(a, b):
    p, q = lab76(a), lab76(b)
    return math.dist(p, q)


DARK_INK = hex2rgb("#17181A")
WHITE = hex2rgb("#FFFFFF")


def delta_ab(a, b):
    p, q = lab76(a), lab76(b)
    return math.hypot(p[1] - q[1], p[2] - q[2])


def readable_ink(fill):
    return DARK_INK if contrast(DARK_INK, fill) >= contrast(WHITE, fill) else WHITE


def with_L(c, L):
    _, C, h = lch(c)
    return from_lch(L, C, h)


# ---------------------------------------------------------------- Agent One sources

def parse_skins(css):
    skins = {}
    for m in re.finditer(r'\[data-skin="([a-z-]+)"\]\s*\{([^}]*)\}', css):
        sid, body = m.group(1), m.group(2)
        vals = dict(re.findall(r"--([a-z0-9-]+)\s*:\s*([^;]+);", body))
        skins.setdefault(sid, {}).update({k: v.strip() for k, v in vals.items()})
    return skins


def parse_look(src):
    consts = dict(re.findall(r'const ([A-Z_]+) = "(#[0-9a-fA-F]{3,8})"', src))
    lid = re.search(r'look\("([a-z0-9-]+)"', src).group(1)
    name = re.search(r'name: "([^"]+)"', src).group(1)
    skin = re.search(r'skin: "([^"]+)"', src).group(1)
    accent = re.search(r'\baccent: ("[^"]+"|[A-Z_]+)', src)
    body = re.search(r"colors: \{(.*?)\n  \},", src, re.S)
    colors = {}
    if body:
        for k, v in re.findall(r'"?([a-z-]+)"?: ("#[0-9a-fA-F]{3,8}"|[A-Z_]+)', body.group(1)):
            v = v.strip('"')
            if not v.startswith("#"):
                v = consts.get(v)
            if v:
                colors[k] = v
    return lid, name, skin, colors


# ---------------------------------------------------------------- mapping

NEUTRAL = """SurfaceAbyss BgApp Gutter BgSunken CanvasBg SurfaceDeep LaneB Panel SurfaceCard SurfaceInset
SurfaceRaised SurfaceHover TrackOff SurfaceActive GridSubBeat GridBeat GridRow GridBar GraphBorder WellGrid PadGrid
TextHeading TextPrimary TextStrong TextSecondary TextMuted TextTertiary TextDisabled TextAxis TextFaint VizInk VizGrid
BorderDefault BorderStrong Seam Rule SignalIn SignalInFill HandleSel SelHeaderBg Veil TooltipBg TooltipText KeyWhite
KeyBlack MiniKeyWhite MiniKeyBlack ShadeUp ShadeDown Groove DeviceSection DeviceHeader KnobCap TrackHeaderSelected
LaneSelected Master""".split()
ALPHA = "Well WellTrack KnobTrack DeviceSectionEdge Bevel ShadowBevel ShadowPopover ShadowModal".split()
ACCENT = """Accent AccentBright AccentHover AccentDeep AccentDim AccentEdge AccentMute AccentPale AccentSubtle AccentSoft
BorderBrass SystemAccent SystemAccentLight1 SystemAccentLight2 SystemAccentLight3 SystemAccentDark1 SystemAccentDark2
SystemAccentDark3""".split()
DANGER = "Record Danger DangerHover DangerBright DangerDeep DangerPale MeterOver".split()
SUCCESS = "Success SuccessDim MeterSafe".split()
WARNING = "Warning Mute MeterHot Threshold MuteTint".split()
HUES = {  # token -> identity colour whose hue it takes
    "Teal": "teal", "TealBright": "teal", "Rose": "pink", "RoseBright": "pink", "Sage": "green",
    "Marker": "cyan", "MarkerHot": "cyan", "Frozen": "cyan", "FrozenHeaderBg": "cyan",
}
TRACKS = ["green", "teal", "cyan", "blue", "orange", "purple", "pink", "yellow", "silver"]
FIVE = ["BgApp", "Panel", "SurfaceRaised", "SurfaceHover", "BgSunken"]


def css_colour(v, ground):
    v = v.strip()
    if v.startswith("#"):
        c = hex2rgb(v)
        return over(c, ground) if c[3] < 1 else c
    return None


def palette(vars_, fallback):
    """The Agent One colour vars of a skin/look, completed from its base skin."""
    out = dict(fallback)
    for k, v in vars_.items():
        key = k.replace("color-", "")
        if v.strip().startswith("#"):  # noqa
            out[key] = v.strip()
    return out


def tone_map(base_colours, anchors):
    pts = sorted(((oklab(b)[0], oklab(t)) for b, t in anchors), key=lambda p: p[0])
    dedup = []
    for p in pts:
        if dedup and abs(dedup[-1][0] - p[0]) < 1e-4:
            continue
        dedup.append(p)

    def f(c):
        L = oklab(c)[0]
        if L <= dedup[0][0]:
            return from_oklab(*dedup[0][1])
        for (l0, t0), (l1, t1) in zip(dedup, dedup[1:]):
            if l0 <= L <= l1:
                t = (L - l0) / (l1 - l0)
                return from_oklab(*(t0[i] + (t1[i] - t0[i]) * t for i in range(3)))
        return from_oklab(*dedup[-1][1])
    return f


def relative(base_token, base_ref, target_ref):
    Lb, Cb, _ = lch(base_token)
    Lr, Cr, _ = lch(base_ref)
    Lt, Ct, ht = lch(target_ref)
    ratio = Cb / Cr if Cr > 1e-3 else 1
    return from_lch(Lt + (Lb - Lr), Ct * ratio, ht)


def build(theme_id, name, dark, p, base, identity, font, values, roundness):
    """p: Agent One palette (hex strings). base: the Nota base theme's colours (hex)."""
    B = {k: hex2rgb(v) for k, v in base.items()}
    col = lambda k: hex2rgb(p[k])
    app = col("app")
    panel = col("panel") if "panel" in p else app
    ink = col("ink")
    ink2 = col("ink-secondary")
    ink3 = over(hex2rgb(p["ink-tertiary"]), app) if "ink-tertiary" in p else mix(ink2, app, 0.25)
    hair = col("hairline")
    card = col("card") if "card" in p else mix(app, ink, 0.06)
    raised = col("raised")
    hover = col("raised-hover") if "raised-hover" in p else mix(raised, ink, 0.06)
    inset = col("inset") if "inset" in p else mix(app, panel, 0.5)
    # A look may paint a surface in a strong colour (a title bar, a tape deck's plate) that its ink
    # cannot sit on at DAW text sizes: such a surface is pulled toward the page until it carries
    # the ink at 7:1.
    def carry(c):
        t = 0.0
        while contrast(ink, c) < 7 and t < 1:
            t += 0.05
            c = mix(c, app, t)
        return c
    panel, card, raised, hover, inset = (carry(c) for c in (panel, card, raised, hover, inset))
    frame = col("frame") if "frame" in p else mix(app, hex2rgb("#000000") if dark else ink, 0.30 if dark else 0.06)
    if dark:
        anchors = [
            (hex2rgb("#000000"), hex2rgb("#000000")),
            (B["Gutter"], frame),
            (B["BgApp"], app),
            (B["Panel"], panel),
            (B["SurfaceCard"], card),
            (B["SurfaceRaised"], raised),
            (B["SurfaceHover"], hover),
            (B["BorderStrong"], hair),
            (B["TextDisabled"], mix(hair, ink2, 0.5)),
            (B["TextTertiary"], ink3),
            (B["TextSecondary"], ink2),
            (B["TextPrimary"], ink),
            (WHITE, WHITE),
        ]
    else:
        anchors = [
            (hex2rgb("#000000"), hex2rgb("#000000")),
            (B["TextPrimary"], ink),
            (B["TextSecondary"], ink2),
            (B["TextTertiary"], ink3),
            (B["TextDisabled"], mix(ink3, hair, 0.35)),
            (B["Gutter"], frame if "_frame_gutter" in p else mix(hair, ink, 0.18)),
            (B["BorderStrong"], mix(hair, ink, 0.08)),
            (B["BgApp"], raised),
            (B["SurfaceAbyss"], mix(raised, inset, 0.5)),
            (B["SurfaceInset"], inset),
            (B["Panel"], panel),
            (B["SurfaceRaised"], app),
            (WHITE, WHITE),
        ]
    tm = tone_map(B, anchors)
    out = {}
    for k in NEUTRAL:
        out[k] = tm(B[k])
    for k in ALPHA:
        out[k] = B[k]
    accent = col("accent")
    for k in ACCENT:
        out[k] = relative(B[k], B["Accent"], accent)
    out["Accent"] = accent
    out["SystemAccent"] = accent
    # Washes over the surfaces (the "picked" tint, dim and edge tones) keep the surfaces' tone and
    # take only the accent's hue, so a selection never sinks into the ground.
    _, _, h_acc = lch(accent)
    for k in ("AccentDim", "AccentEdge", "AccentMute", "AccentSoft", "AccentSubtle", "BorderBrass"):
        Lb, Cb, _ = lch(B[k])
        L_target = lch(tm(B[k]))[0]
        out[k] = from_lch(L_target, Cb, h_acc)
    if "accent-text" in p:
        out["AccentBright"] = col("accent-text")
        out["AccentHover"] = col("accent-border") if "accent-border" in p else out["AccentBright"]
    danger = col("danger")
    for k in DANGER:
        out[k] = relative(B[k], B["Danger"], danger)
    out["Record"] = out["Danger"] = danger
    success = col("success")
    for k in SUCCESS:
        out[k] = relative(B[k], B["Success"], success)
    out["Success"] = success
    warning = col("warning")
    for k in WARNING:
        out[k] = relative(B[k], B["Warning"], warning)
    out["Warning"] = out["Mute"] = warning
    for k, ident in HUES.items():
        L, C, _ = lch(B[k])
        _, _, h = lch(identity[ident])
        out[k] = from_lch(L, C, h)
    # Solo / Steel: blue unless the accent is blue, then the first identity colour far enough away.
    solo_candidates = [relative(B["Solo"], B["Solo"], identity["blue"]), identity["cyan"], identity["teal"], identity["purple"], identity["green"]]
    def hue_gap(a, b):
        d = abs(lch(a)[2] - lch(b)[2]) % (2 * math.pi)
        return min(d, 2 * math.pi - d)
    out["Solo"] = next((c for c in solo_candidates
                        if all(delta_e(c, out[o]) >= 15 for o in ("Accent", "Mute", "Record"))
                        and (lch(accent)[1] < 0.05 or hue_gap(c, accent) > math.radians(35))), solo_candidates[1])
    out["Steel"] = out["Solo"]
    for i, ident in enumerate(TRACKS, 1):
        out[f"Track{i}"] = identity[ident]
    out["ReturnA"] = identity["silver"]
    out["ReturnB"] = identity["chrome"]
    out["TextOnAccent"] = col("accent-ink") if "accent-ink" in p else readable_ink(accent)
    out["RecordInk"] = readable_ink(out["Record"])
    out["SuccessInk"] = readable_ink(out["Success"])
    out["HandleSel"] = WHITE if dark else ink
    out["ShadeUp"] = WHITE
    out["TooltipText"] = ink
    repair(out, dark)
    return {
        "formatVersion": 3 if values else 2,
        "id": theme_id,
        "name": name,
        "kind": "dark" if dark else "light",
        "font": ({"family": font, "values": values} if values else {"family": font}),
        "radius": {"scale": round(roundness, 2)},
        "colors": {k: (rgb2hex(v) if k not in ALPHA else base[k]) for k, v in ((k, out[k]) for k in base)},
    }


def push(c, against, minimum, dark_text):
    """Move c's lightness away from every colour in `against` until each contrast reaches minimum."""
    L, C, h = lch(c)
    step = 0.01 if dark_text is False else -0.01
    for _ in range(120):
        if all(contrast(c, a) >= minimum for a in against):
            return c
        L = max(0, min(1, L + step))
        c = from_lch(L, C, h)
    return c


def repair(out, dark):
    surfaces = [out[s] for s in FIVE]
    for t in ("TextPrimary", "TextSecondary", "TextMuted"):
        out[t] = push(out[t], surfaces, 4.6, dark_text=not dark)
    out["TextTertiary"] = push(out["TextTertiary"], surfaces, 3.1, dark_text=not dark)
    for t in ("TextFaint", "TextDisabled", "TextAxis"):
        out[t] = push(out[t], surfaces, 2.6, dark_text=not dark)
    out["AccentBright"] = push(out["AccentBright"], [out["BgApp"], out["Panel"], out["BgSunken"]], 2.4, dark_text=not dark)
    for f in ("Accent", "Mute", "Solo", "Record"):
        out[f] = ink_fill(out[f], 4.6)
    out["SystemAccent"] = out["Accent"]
    out["RecordInk"] = readable_ink(out["Record"])
    out["SuccessInk"] = readable_ink(out["Success"])
    out["Success"] = ink_fill(out["Success"], 4.6)
    out["SuccessInk"] = readable_ink(out["Success"])
    if contrast(out["TextOnAccent"], out["Accent"]) < 4.5:
        out["TextOnAccent"] = readable_ink(out["Accent"])
    tracks = [f"Track{i}" for i in range(1, 10)]
    for t in tracks + ["ReturnA", "ReturnB"]:
        out[t] = ink_fill(out[t], 3.1)
    # Track colours at least 12 apart; nudge the later one's hue/lightness if not.
    for i, a in enumerate(tracks):
        for b in tracks[i + 1:]:
            tries = 0
            while delta_e(out[a], out[b]) < 12.5 and tries < 40:
                L, C, h = lch(out[b])
                out[b] = ink_fill(from_lch(L + (0.02 if tries % 2 else -0.02), C, h + 0.08), 3.1)
                tries += 1
    # The accent is the brand colour and stays; state and track colours step away from it
    # (Agent DAW's accent rules: ΔE and Δab ≥ 15 to Record, Mute, Solo and Success, ΔE ≥ 15 to tracks).
    acc = out["Accent"]
    def far(c, states_rule):
        ok = delta_e(c, acc) >= 15.5
        return ok and (delta_ab(c, acc) >= 15.5 if states_rule else True)
    for k in ("Record", "Mute", "Solo", "Success"):
        L0, C0, h0 = lch(out[k])
        for i in range(1, 60):
            if far(out[k], True):
                break
            sign = 1 if i % 2 else -1
            cand = from_lch(L0, max(C0, 0.09), h0 + sign * 0.06 * ((i + 1) // 2))
            out[k] = ink_fill(cand, 4.6)
    out["SuccessInk"] = readable_ink(out["Success"])
    out["RecordInk"] = readable_ink(out["Record"])
    for t in tracks:
        L0, C0, h0 = lch(out[t])
        for i in range(1, 60):
            others_ok = all(delta_e(out[t], out[o]) >= 12.5 for o in tracks if o != t)
            if far(out[t], False) and others_ok:
                break
            sign = 1 if i % 2 else -1
            step = (i + 1) // 2
            out[t] = ink_fill(from_lch(L0 + sign * 0.015 * step, C0, h0 + sign * 0.05 * step), 3.1)
    states = ["Accent", "Mute", "Solo", "Record"]
    for i, a in enumerate(states):
        for b in states[i + 1:]:
            tries = 0
            while delta_e(out[a], out[b]) < 15.5 and tries < 40 and b != "Accent":
                L, C, h = lch(out[b])
                out[b] = ink_fill(from_lch(L, C, h + 0.1), 4.6)
                tries += 1


def ink_fill(fill, minimum):
    """Adjust a fill until dark ink or white reaches `minimum` on it (whichever is closer)."""
    if contrast(readable_ink(fill), fill) >= minimum:
        return fill
    L, C, h = lch(fill)
    up, down = L, L
    for _ in range(100):
        up = min(1, up + 0.01)
        down = max(0, down - 0.01)
        for cand in (from_lch(up, C, h), from_lch(down, C, h)):
            if contrast(readable_ink(cand), cand) >= minimum:
                return cand
    return fill


# ---------------------------------------------------------------- catalogue

SKIN_NAMES = [
    ("agent-one", "Agent One"), ("daylight", "Daylight"), ("midnight", "Midnight"), ("atelier", "Atelier"),
    ("foundry", "Foundry"), ("lagoon", "Lagoon"), ("graphite", "Graphite"), ("linen", "Linen"), ("dusk", "Dusk"),
    ("meadow", "Meadow"), ("catppuccin", "Catppuccin"), ("catppuccin-latte", "Latte"), ("nord", "Nord"),
    ("dracula", "Dracula"), ("rose-pine", "Rosé Pine"), ("tokyo-night", "Tokyo Night"), ("gruvbox", "Gruvbox"),
    ("everforest", "Everforest"),
]

# Agent DAW's words face / values face / corner roundness per look: the look's own type where it reads at
# DAW sizes, its signature face on the numbers.
LOOK_TYPE = {
    "nineties-terminal": ("Share Tech Mono", "VT323", 0.0),
    "desktop-1995": ("Geist", "Geist Mono", 0.0),
    "synthwave-sunset": ("Exo 2", "Share Tech Mono", 1.3),
    "newspaper": ("Cormorant", "Geist", 0.0),
    "bubblegum": ("Fredoka", "Fredoka", 1.8),
    "starry-night": ("Cormorant", "Geist", 1.2),
    "vhs": ("Share Tech Mono", "VT323", 0.3),
    "neon-arcade": ("Exo 2", "Share Tech Mono", 0.4),
    "blueprint": ("Share Tech Mono", "Share Tech Mono", 0.2),
    "mixing-desk": ("Oswald", "Share Tech Mono", 0.6),
    "tape-machine": ("Oswald", "Share Tech Mono", 0.8),
    "vinyl": ("Cormorant", "Geist", 1.6),
    "modular": ("Oswald", "Share Tech Mono", 0.5),
    "darkroom": ("IBM Plex Mono", "IBM Plex Mono", 0.4),
    "gallery": ("Cormorant", "Geist", 0.2),
    "risograph": ("Space Mono", "Space Mono", 0.0),
    "sumi-ink": ("Shippori Mincho", "Geist", 0.3),
    "pop-patchwork": ("Fredoka", "Fredoka", 1.6),
    "crimson-poster": ("Space Mono", "Space Mono", 0.0),
}
LOOK_ORDER = ["nineties-terminal", "desktop-1995", "synthwave-sunset", "newspaper", "bubblegum", "starry-night", "vhs",
              "neon-arcade", "blueprint", "mixing-desk", "tape-machine", "vinyl", "modular", "darkroom", "gallery",
              "risograph", "sumi-ink", "pop-patchwork", "crimson-poster"]


def px(v):
    v = v.strip()
    if v.endswith("rem"):
        return float(v[:-3]) * 16
    if v.endswith("px"):
        return float(v[:-2])
    return None


def main():
    a1, nota_dir, out_dir = sys.argv[1:4]
    os.makedirs(out_dir, exist_ok=True)
    css = open(os.path.join(a1, "src/styles.css"), encoding="utf-8").read()
    skins = parse_skins(css)
    base_dark = json.load(open(os.path.join(nota_dir, "studio-dark.json")))["colors"]
    base_light = json.load(open(os.path.join(nota_dir, "studio-light.json")))["colors"]
    order = []
    defaults = skins["agent-one"]

    def ident(vars_, ground):
        d = {}
        for k in ("green", "blue", "red", "orange", "purple", "cyan", "pink", "yellow", "teal", "coral", "silver", "chrome"):
            v = vars_.get(f"identity-{k}") or defaults.get(f"identity-{k}")
            d[k] = hex2rgb(v)
        return d

    def font_of(vars_):
        f = vars_.get("font-sans", "")
        return "Exo 2" if "Exo 2" in f else "Geist"

    def is_dark(p):
        return luminance(hex2rgb(p["app"])) < 0.35

    made = {}
    for sid, name in SKIN_NAMES:
        v = skins[sid]
        p = palette(v, {})
        dark = is_dark(p)
        base = base_dark if dark else base_light
        r = px(v.get("radius-lg", "9px")) or 9
        theme = build(sid, name, dark, p, base, ident(v, hex2rgb(p["app"])), font_of(v), "Geist" if font_of(v) != "Geist" else None, max(0, min(2, r / 9)))
        made[sid] = (p, v)
        write(out_dir, theme)
        order.append(sid)

    looks_dir = os.path.join(a1, "server/themes/looks")
    for lid in LOOK_ORDER:
        fn = next(f for f in os.listdir(looks_dir) if f.endswith(".ts") and f'look("{lid}"' in open(os.path.join(looks_dir, f), encoding="utf-8").read())
        _, name, skin, colors = parse_look(open(os.path.join(looks_dir, fn), encoding="utf-8").read())
        skin_p, skin_v = made[skin]
        p = dict(skin_p)
        p.update(colors)
        # A look whose page is a backdrop its ink cannot sit on (1995 Desktop's teal) gets its
        # window face as the canvas and keeps the backdrop as the frame.
        if contrast(hex2rgb(p["ink"]), hex2rgb(p["app"])) < 4.5:
            p["frame"], p["app"] = p["app"], p.get("panel", p["raised"])
            p["_frame_gutter"] = "1"
        dark = is_dark(p)
        base = base_dark if dark else base_light
        words, values, roundness = LOOK_TYPE[lid]
        theme = build(lid, name, dark, p, base, ident(skin_v, hex2rgb(p["app"])), words, values, roundness)
        write(out_dir, theme)
        order.append(lid)
    open(os.path.join(out_dir, "order.txt"), "w").write("\n".join(order) + "\n")
    print(f"{len(order)} themes")


def write(out_dir, theme):
    with open(os.path.join(out_dir, theme["id"] + ".json"), "w", encoding="utf-8") as h:
        json.dump(theme, h, indent=2, ensure_ascii=False)
        h.write("\n")


if __name__ == "__main__":
    main()
