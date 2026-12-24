#!/usr/bin/env python3
"""Builds the Simplest Max for Live instrument from the files in src/.

Outputs (in dist/):
  Simplest.amxd           Max Instrument device (drop into Live)
  Simplest.maxpat         same patch as a plain Max patcher (fallback)
  simplest.voice.maxpat   poly~ voice (contains the gen~ code)
  simplest_brain.js       slicing + per-slice storage
  simplest_view.js        waveform view (jsui)

Edit the .genexpr / .js files in src/ and re-run:  python3 build_simplest.py
"""
import json, os, shutil, struct, time

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src")
DIST = os.path.join(HERE, "dist")
APPV = {"major": 8, "minor": 6, "revision": 5, "architecture": "x64", "modernui": 1}


class Patch:
    def __init__(self):
        self.boxes, self.lines, self.params = [], [], {}
        self.n = 0

    def add(self, maxclass, rect, text=None, ins=1, outs=1, otypes=None, pres=None, **attrs):
        self.n += 1
        oid = "obj-%d" % self.n
        b = {"id": oid, "maxclass": maxclass, "numinlets": ins, "numoutlets": outs,
             "patching_rect": [float(v) for v in rect]}
        if otypes is not None:
            b["outlettype"] = otypes
        elif outs:
            b["outlettype"] = [""] * outs
        if text is not None:
            b["text"] = text
        if pres is not None:
            b["presentation"] = 1
            b["presentation_rect"] = [float(v) for v in pres]
        b.update(attrs)
        self.boxes.append({"box": b})
        return oid

    def obj(self, text, x, y, ins=1, outs=1, otypes=None, w=None, **kw):
        w = w or max(40, 7 * len(text) + 12)
        return self.add("newobj", [x, y, w, 22], text=text, ins=ins, outs=outs, otypes=otypes, **kw)

    def msg(self, text, x, y, **kw):
        return self.add("message", [x, y, max(40, 7 * len(text) + 12), 22], text=text, ins=2, outs=1, **kw)

    def comment(self, text, rect, pres=None, **kw):
        return self.add("comment", rect, text=text, ins=1, outs=0, pres=pres, **kw)

    def connect(self, a, ao, b, bi):
        self.lines.append({"patchline": {"source": [a, ao], "destination": [b, bi]}})

    def live(self, maxclass, rect, pres, longname, shortname, ins, outs, otypes,
             ptype=0, mn=0.0, mx=127.0, unit=1, initial=None, invisible=0, enum=None,
             exponent=None, units=None, extra=None, info=None):
        va = {"parameter_longname": longname, "parameter_shortname": shortname,
              "parameter_type": ptype, "parameter_invisible": invisible,
              "parameter_unitstyle": unit}
        if ptype in (0, 1):
            va["parameter_mmin"] = float(mn)
            va["parameter_mmax"] = float(mx)
        if enum:
            va["parameter_enum"] = enum
            va["parameter_mmax"] = float(len(enum) - 1)
        if initial is not None:
            va["parameter_initial_enable"] = 1
            va["parameter_initial"] = [initial]
        else:
            va["parameter_initial_enable"] = 0
        if exponent:
            va["parameter_exponent"] = float(exponent)
        if units:
            va["parameter_units"] = units
        attrs = {"parameter_enable": 1, "varname": longname,
                 "saved_attribute_attributes": {"valueof": va}}
        if info:   # shown in Live's Info View when the mouse is over the control
            attrs["annotation"] = info
            attrs["annotation_name"] = info_name(longname, shortname)
        if extra:
            attrs.update(extra)
        oid = self.add(maxclass, rect, ins=ins, outs=outs, otypes=otypes, pres=pres, **attrs)
        self.params[oid] = [longname, shortname, 0]
        return oid


def info_name(longname, shortname):
    """Title for Live's Info View: per-slice controls say so."""
    return ("Slice " + shortname) if longname.startswith("S ") else shortname


def patcher_json(p, rect, extra=None):
    d = {"fileversion": 1, "appversion": APPV, "classnamespace": "box",
         "rect": rect, "bglocked": 0, "openinpresentation": 0,
         "default_fontsize": 10.0, "default_fontface": 0, "default_fontname": "Arial",
         "gridonopen": 1, "gridsize": [15.0, 15.0], "gridsnaponopen": 1,
         "objectsnaponopen": 1, "statusbarvisible": 2, "toolbarvisible": 1,
         "boxanimatetime": 200, "enablehscroll": 1, "enablevscroll": 1,
         "description": "", "digest": "", "tags": "", "style": "",
         "subpatcher_template": "", "assistshowspatchername": 0,
         "boxes": p.boxes, "lines": p.lines}
    if extra:
        d.update(extra)
    return d



# The distortion curve, written out inline for each signal (gen~ codebox functions proved fragile).
# Keep in sync with shaper() in src/simplest_curve.js. Types: 0 Soft 1 Hard 2 Fold 3 Tube 4 Rectify 5 Crush.
SHAPER = """	sx{n} = {x};
	{out} = 0;
	if (dtype < 0.5) {{
		{out} = sx{n} / pow(1 + pow(abs(sx{n}), kp), 1 / kp);
	}} else if (dtype < 1.5) {{
		{out} = clamp(sx{n}, 0 - kth, kth) / kth;
	}} else if (dtype < 2.5) {{
		{out} = sin(sx{n} * kfold);
	}} else if (dtype < 3.5) {{
		{out} = (sx{n} >= 0) ? tanh(sx{n}) : tanh(sx{n} * ktube);
	}} else if (dtype < 4.5) {{
		{out} = tanh(mix(sx{n}, abs(sx{n}), dshape));
	}} else {{
		{out} = floor(tanh(sx{n}) * kst + 0.5) / kst;
	}}"""


# One TPT band-pass (unity gain at its centre), used three times per channel by the formant filter.
BANDPASS = """		bg{n} = tan(pi * clamp({f}, 20, samplerate * 0.45) / samplerate);
		ba{n} = 1 / (1 + bg{n} * (bg{n} + {k}));
		bv3{n} = {x} - {s2};
		bv1{n} = ba{n} * {s1} + bg{n} * ba{n} * bv3{n};
		bv2{n} = {s2} + bg{n} * ba{n} * {s1} + bg{n} * bg{n} * ba{n} * bv3{n};
		{s1} = 2 * bv1{n} - {s1};
		{s2} = 2 * bv2{n} - {s2};
		{out} = bv1{n} * {k};"""


def expand_shapers(code):
    """Expand the //@SHAPER and //@BP template lines into inline gen code."""
    out, n = [], 0
    for line in code.split("\n"):
        st = line.strip()
        if st.startswith("//@SHAPER "):
            _, name, expr = st.split(" ", 2)
            out.append(SHAPER.format(n=n, x=expr, out=name))
            n += 1
        elif st.startswith("//@BP "):
            _, name, x, f, k, s1, s2 = st.split()
            out.append(BANDPASS.format(n=n, out=name, x=x, f=f, k=k, s1=s1, s2=s2))
            n += 1
        else:
            out.append(line)
    return "\n".join(out)

# --------------------------------------------------------------------- voice
def build_voice():
    code = expand_shapers(open(os.path.join(SRC, "simplest_voice.genexpr")).read())
    gen = {"fileversion": 1, "appversion": APPV, "classnamespace": "dsp.gen",
           "rect": [100.0, 100.0, 700.0, 600.0], "bglocked": 0, "openinpresentation": 0,
           "default_fontsize": 12.0, "default_fontface": 0, "default_fontname": "Arial",
           "gridonopen": 1, "gridsize": [15.0, 15.0], "gridsnaponopen": 1,
           "objectsnaponopen": 1, "statusbarvisible": 2, "toolbarvisible": 1,
           "boxanimatetime": 200, "enablehscroll": 1, "enablevscroll": 1,
           "description": "", "digest": "", "tags": "", "style": "",
           "subpatcher_template": "", "assistshowspatchername": 0,
           "boxes": [
               {"box": {"id": "obj-1", "maxclass": "newobj", "text": "in 1", "numinlets": 0,
                        "numoutlets": 1, "outlettype": [""], "patching_rect": [20.0, 15.0, 30.0, 22.0]}},
               {"box": {"id": "obj-2", "maxclass": "codebox", "code": code, "fontface": 0,
                        "fontname": "<Monospaced>", "fontsize": 12.0, "numinlets": 1,
                        "numoutlets": 3, "outlettype": ["", "", ""],
                        "patching_rect": [20.0, 50.0, 640.0, 460.0]}},
               {"box": {"id": "obj-3", "maxclass": "newobj", "text": "out 1", "numinlets": 1,
                        "numoutlets": 0, "patching_rect": [20.0, 530.0, 35.0, 22.0]}},
               {"box": {"id": "obj-4", "maxclass": "newobj", "text": "out 2", "numinlets": 1,
                        "numoutlets": 0, "patching_rect": [240.0, 530.0, 35.0, 22.0]}},
               {"box": {"id": "obj-5", "maxclass": "newobj", "text": "out 3", "numinlets": 1,
                        "numoutlets": 0, "patching_rect": [460.0, 530.0, 35.0, 22.0]}},
           ],
           "lines": [
               {"patchline": {"source": ["obj-1", 0], "destination": ["obj-2", 0]}},
               {"patchline": {"source": ["obj-2", 0], "destination": ["obj-3", 0]}},
               {"patchline": {"source": ["obj-2", 1], "destination": ["obj-4", 0]}},
               {"patchline": {"source": ["obj-2", 2], "destination": ["obj-5", 0]}},
           ]}

    p = Patch()
    inl = p.obj("in 1", 20, 20, ins=0, outs=1)
    route = p.obj("route midinote bufs", 20, 55, outs=3)
    up = p.obj("unpack 0 0", 20, 90, outs=2, otypes=["int", "int"])
    tbi = p.obj("t b i", 20, 130, outs=2, otypes=["bang", "int"])
    # Numbers every note message so the gen~ code sees each one as new. It must start at 1: the gen~ side
    # starts at 0, so a first message numbered 0 looked like "nothing new" and that note was dropped.
    cnt = p.obj("counter 1 1000000", 20, 165, ins=3, outs=4, otypes=["int", "", "", "int"])
    ptrig = p.obj("prepend ptrig", 20, 200)
    pnote = p.obj("prepend pnote", 120, 165)
    pvel = p.obj("prepend pvel", 230, 165)
    gt = p.obj("> 0", 330, 130, ins=2, outs=1, otypes=["int"])
    pgate = p.obj("prepend pgate", 330, 165)
    tlb = p.obj("t l b", 460, 60, outs=2, otypes=["", "bang"])
    ubuf = p.obj("unpack s s s s s", 460, 90, outs=5)
    pchk = p.obj("prepend chk", 860, 130)
    pplay = p.obj("prepend play", 760, 130)
    vminus = p.obj("- 1", 560, 320, ins=2, outs=1, otypes=["int"])
    pvoice = p.obj("prepend pvoice", 560, 355)
    psmp = p.obj("prepend smp", 460, 130)
    pslc = p.obj("prepend slc", 560, 130)
    pprm = p.obj("prepend prm", 660, 130)
    genb = p.add("newobj", [20, 260, 300, 22], text="gen~", ins=1, outs=3,
                 otypes=["signal", "signal", "signal"], patcher=gen)
    o1 = p.obj("out~ 1", 20, 320, ins=1, outs=0)
    o2 = p.obj("out~ 2", 120, 320, ins=1, outs=0)
    tp = p.obj("thispoly~", 240, 320, ins=1, outs=2, otypes=["int", "int"])

    c = p.connect
    c(inl, 0, route, 0)
    c(route, 0, up, 0)
    c(route, 1, tlb, 0); c(tlb, 0, ubuf, 0); c(tlb, 1, tp, 0)
    c(tp, 0, vminus, 0); c(vminus, 0, pvoice, 0)
    c(route, 2, up, 0)   # poly~ may deliver notes as a plain 'pitch vel' list
    c(up, 1, pvel, 0); c(up, 1, gt, 0)
    c(gt, 0, pgate, 0)
    c(up, 0, tbi, 0)
    c(tbi, 1, pnote, 0)
    c(tbi, 0, cnt, 0)
    c(cnt, 0, ptrig, 0)
    for o in (ptrig, pnote, pvel, pgate, psmp, pslc, pprm, pplay, pvoice, pchk):
        c(o, 0, genb, 0)
    c(ubuf, 0, psmp, 0); c(ubuf, 1, pslc, 0); c(ubuf, 2, pprm, 0); c(ubuf, 3, pplay, 0); c(ubuf, 4, pchk, 0)
    c(genb, 0, o1, 0); c(genb, 1, o2, 0); c(genb, 2, tp, 0)
    return {"patcher": patcher_json(p, [100.0, 100.0, 800.0, 420.0])}


# --------------------------------------------------------------------- device
# Branding / layout. Presentation coordinates are [x, y, w, h] on the 169 px tall device.
LILAC = [0.62, 0.65, 0.96, 1.0]
KNOBNAME = [0.80, 0.82, 1.0, 0.85]   # knob names (above the knobs): bold lilac
KNOBVAL = [1.0, 1.0, 1.0, 1.0]       # the value under each knob: white, Live's regular lettering
NEEDLE = [1.0, 1.0, 1.0, 1.0]        # knob pointer: white
ACCENT = [0.0, 0.85, 1.0, 1.0]       # knob value arc: cyan
PANEL_BG = [0.205, 0.21, 0.24, 1.0]
GRAIN_BG = [0.16, 0.165, 0.19, 1.0]     # Grain / Out / knob areas: a darker shade of PANEL_BG


def fill(color):
    """Panel colour for every Max version: the old bgcolor plus the newer bgfillcolor."""
    return {"bgcolor": color, "mode": 0,
            "bgfillcolor": {"type": "color", "color": color, "color1": color, "color2": color,
                            "angle": 270.0, "proportion": 0.39, "autogradient": 0.0}}
DEVICE_W = 980.0
#
# Layout: modules tile the device edge to edge (no gaps, no lines):
#   waveform 0-378 x 0-102, SLICING 0-188 / GRAIN 188-378 below it | SLICE 378-530 | FILTER 530-702 (top) /
#   DIST 530-702 (bottom) | ENV 702-922 | OUT 922-980
#
WAVE = [0, 0, 378, 102]          # bottom edge = bottom of the envelope buttons
ROW_Y = 102                      # top of the bottom strip (slicing / grain / env knobs)
KNOB_Y = ROW_Y + (169 - ROW_Y - 48) // 2     # every bottom-row knob: same height, centred in the strip
SLICE_X, SLICE_W = 384, 140     # Slice module content area (6 px margin each side)
SEG_W = 46                       # Slice By selector (left corner of the strip under the waveform)
COLW = (378 - SEG_W) / 7.0       # the rest of the strip: 7 equal knob columns (3 slicing + 4 grain)
GRAIN_X = int(round(SEG_W + 3 * COLW))   # where the Grain module starts (188)


GLOCK_X = int(round(SEG_W + 5 * COLW - 6))    # 12 px grain padlock, centred on the line between columns 4 and 5


# The seven knobs under the waveform are all built the same way so they line up exactly: a name label
# (or, for Stretch, its on/off button) in the top LABEL_H pixels, and below it a knob box with its own name hidden.
LABEL_H = 13
KNOB_Y2 = KNOB_Y + LABEL_H
KNOB_H = 48 - LABEL_H


def col(i, w=44):
    """x of a w-wide control centred in knob column i (0-6) under the waveform."""
    return int(round(SEG_W + (i + 0.5) * COLW - w / 2.0))
SEG_OVER = 2                     # the Slice By selector reaches this far past the device's bottom edge (no gap)


def spread(widths, x0=SLICE_X, width=SLICE_W):
    """x positions for items laid out across [x0, x0+width] with equal gaps (first/last touch the edges)."""
    gap = (width - sum(widths)) / max(1, len(widths) - 1)
    xs, x = [], x0
    for w in widths:
        xs.append(round(x, 1))
        x += w + gap
    return xs

# Info View texts (Live shows these when the mouse is over a control). Edit freely.
INFO = {
    "Sample": "Drop a sample on the waveform to load it.",
    "Slice By": "How the sample is cut: Region = equal slices, Beat = a tempo grid, Transient = at detected hits.",
    "Division": "Beat mode: the grid size, from 1 bar down to 1/32.",
    "Sample BPM": "The sample's tempo. While linked (chain button) it is the Live set's tempo at the moment the sample "
                  "was loaded, and stays there. Type your own to unlink (0 = guess it from the sample length).",
    "Show Last Played": "When on, the slice controls jump to the last slice you played.",
    "Slices": "Region mode: how many equal slices.",
    "Sensitivity": "Transient mode: higher finds more, quieter hits.",
    "Root": "The MIDI note that plays slice 1 (automatic mapping).",
    "Velocity": "How much playing harder or softer changes the volume. 0% = every note at full level, 100% = fully velocity-sensitive.",
    "Show Last Played": "When on, the slice controls jump to the last slice you played.",
    "Voices": "Poly plays up to 8 slices at once. Mono lets only one sound at a time.",
    "Volume": "Output volume.",
    "Global Mode": "On: every knob and display edits ALL slices at once (each slice keeps its own note and start position). The padlocks are greyed out. Off: edits go to the selected slice only.",
    "S Select": "The slice you are editing. Click a slice in the waveform to choose it.",
    "S Warp Mode": "Warp: the slice's length follows the Live set's tempo (sample tempo / Live tempo, times the Stretch knob). Set the sample's tempo on the tag at the top right of the waveform. Off: classic sampler, pitch changes speed. Beats: chunks at their own pitch (Rate and Loop knobs), best for drums. Texture: grains (Speed, Grain, Spray). Re-Pitch: speed and pitch change together. Complex: grains lined up with each other, best for tonal material.",
    "S Gate": "One Shot and Thru stop when you release the key.",
    "S Choke": "Slices in the same choke group cut each other off (e.g. open/closed hi-hat).",
    "S Note": "The MIDI note that plays this slice. Several slices may share a note to layer them.",
    "S Pitch": "Transpose this slice in semitones.",
    "S Gain": "Volume of this slice.",
    "S Pan": "Stereo position of this slice.",
    "S Stretch": "Stretch mode: slice length. 2x = twice as long, same pitch.",
    "S Speed": "Stretch mode: playback speed and direction. Negative plays backwards, 0 freezes the sound.",
    "S Grain": "Stretch mode: grain length. Short = buzzy and precise, long = smooth.",
    "S Spray": "Stretch mode: random jitter of each grain's position, for a cloudier sound.",
    "Copy": "Copy this slice's settings (to paste onto another slice).",
    "Paste": "Paste the copied settings onto this slice. Locked parts are skipped.",
    "Copy To All": "Copy this slice's settings to every slice. Locked parts are skipped.",
    "Randomize All": "Randomize every slice. Locked parts are skipped.",
    "S Dist Type": "Distortion curve: Soft, Hard, Fold, Tube, Rectify or Crush.",
    "S Dist Amount": "Distortion drive (0 = off).",
    "S Dist Bias": "Offsets the signal before the curve: asymmetric clipping, adds even harmonics.",
    "S Dist Mix": "Dry/wet balance of the distortion.",
    "S Filter Type": "Filter type: Off, LP, HP, BP, Comb, Formant or DJ (one sweep: low-pass, off in the centre, high-pass).",
    "S Filter Keytrack": "How much the cutoff follows the key you play (counted from the Root note) and the slice's Pitch. +100% = it moves by the same interval, so higher keys are brighter; up to +-300% for three times that. Negative = the opposite way.",
    "S Filter Freq": "Filter cutoff frequency (DJ: the sweep position; Formant: the vowel).",
    "S Filter Res": "Filter resonance.",
    "S Beats Rate": "Beats mode: where the slice is cut into chunks. Trans = at its transients (set how many with the Sens knob in Transient slicing); otherwise a note value of the sample's tempo.",
    "S Beats Loop": "Beats mode, when a chunk ends before the next one is due (slower tempo, or pitched up): Once = fade out and leave a gap; Fwd = keep looping its second half; B&F = run its second half back and forth.",
    "S FM Wave": "FM modulator waveform: Sine, Tri, Saw, Square or Noise (a new random value every cycle; Pitch sets how fast).",
    "S FM Pitch": "FM modulator pitch in semitones, relative to the slice (it tracks the slice's pitch).",
    "S FM Fine": "FM modulator fine tuning in cents.",
    "S FM Amount": "How much the modulator bends the playback pitch (100% = +-2 octaves at audio rate).",
    "E Attack": "This slice's envelope attack (the envelope shown above: AMP, FILTER or PITCH).",
    "E Decay": "This slice's envelope decay (the envelope shown above: AMP, FILTER or PITCH).",
    "E Sustain": "This slice's envelope sustain level (the envelope shown above: AMP, FILTER or PITCH).",
    "E Release": "This slice's envelope release (the envelope shown above: AMP, FILTER or PITCH).",
    "E Filter Amount": "This slice's filter envelope amount: how far it moves the cutoff (up to +-6 octaves).",
    "E Pitch Amount": "This slice's pitch envelope amount in semitones (up to +-48).",
}
JSUI_INFO = {
    "label": ("", ""),
    "warp": ("Warp Mode", "Click to step through the Warp modes: Off, Beats, Texture, Re-Pitch, Complex (shift-click steps back). "
                          "In every mode but Off the slice's length follows the Live set's tempo. Automate it as S Warp Mode."),
    "link": ("BPM link", "On (default): the sample is taken to be at the Live set's tempo when it is loaded; "
                         "that tempo is then held, so warped slices follow later tempo changes. Click again to take the "
                         "set's tempo as it is now. Off: use the BPM box. Typing a BPM also turns the link off."),
    "seg": ("Slice By", "How the sample is cut: Region = equal slices, Beat = a tempo grid, Transient = at detected hits."),
    "wave": ("Waveform", "Top right: the sample's tempo (drag up/down to set it, double-click to work it out from the length, chain = take the Live set's current tempo). Bottom-right buttons: dice = a random other sample from this sample's folder, arrows = previous / next sample in that folder, Fit = zoom out fully. Wheel: zoom. Drag empty space: scroll. Click: select a slice. Drag a marker: move it. "
             "Double-click: add/delete a marker. Green marker: where slicing starts (drag it: the new slices show as you move). Bottom triangles: slice start points."),
    "curve": ("Distortion", "The selected slice's distortion curve. Drag up/down: Amount. Padlock (bottom left): lock the "
              "module. DIST button (top left): switch this spot to FM (Distortion keeps running)."),
    "filter": ("Filter", "Type button (top left): next type (DJ, LP, HP, BP, Comb, Formant, Off). Drag left/right: Cutoff "
               "(DJ: left = low-pass, centre = off, right = high-pass; Formant: vowel). Drag up/down: Resonance. "
               "The knobs on the right do the same, plus Keytrack. While a note plays, the curve is redrawn in green where "
               "that note's filter is right now (envelope and keytrack included). Padlock (bottom left): lock the filter."),
    "env": ("Envelope", "AMP / FILTER / PITCH button: choose the envelope. Drag the points (or use the knobs "
            "below): Attack, Decay (up/down also sets Sustain), Sustain; drag the last part left/right for Release "
            "(times up to 30 s), for the selected slice. "
            "The part a click would edit lights up under the mouse. Alt + drag a segment: bend "
            "its curve (it lights up while Alt is held); Alt + double-click: straighten it. The Amt knob shows the "
            "filter or pitch amount. Padlock (bottom left): locks the open envelope only."),
    "lock": ("Lock", "Locked parts are skipped by Copy, Paste, Copy to all and Randomize all. "
                     "The Slice lock covers play mode, Gate and Repitch/Stretch."),
    "fm": ("FM", "The selected slice's FM modulator: it wobbles the playback pitch at audio rate. Drag up/down: Amount. "
                 "Padlock (bottom left): lock the FM module. FM button (top left): switch this spot back to Distortion."),
    "lockpitch": ("Lock Pitch", "Keeps Pitch out of Copy/Paste, Copy to all and Randomize all (on by default)."),
    "lockgain": ("Lock Gain", "Keeps Gain out of Copy/Paste, Copy to all and Randomize all (on by default)."),
    "lockpan": ("Lock Pan", "Keeps Pan out of Copy/Paste, Copy to all and Randomize all (on by default)."),
    "mode0": ("One Shot", "Plays the slice to its end."),
    "mode1": ("Loop", "Loops the slice while the key is held."),
    "mode2": ("Thru", "Plays from the slice start on to the end of the sample."),
}


def build_device():
    p = Patch()
    c = p.connect
    tint = {"activedialcolor": ACCENT, "activeneedlecolor": NEEDLE, "textcolor": KNOBVAL}
    tabtint = {"activebgoncolor": LILAC}
    # Per-slice controls. 0 = "Automated and Stored": they show up in Live's automation, can be MIDI / key
    # mapped and get Live's right-click menu. A knob always shows the SELECTED slice, so automating it edits
    # whichever slice is selected (or every slice in Global mode). Set to 2 ("Hidden") to go back to controls
    # that Live cannot see; that also keeps selection changes out of Live's undo history.
    H = 0

    def panel(rect, title, tx=4):
        p.add("panel", rect, ins=1, outs=0, otypes=[], pres=rect, background=1,
              rounded=0, border=0, **fill(PANEL_BG))     # no outlines
        if title:
            p.comment(title, [rect[0] + tx, rect[1] + 1, 60, 16], pres=[rect[0] + tx, rect[1] + 1, 60, 16],
                      fontsize=8.5, fontface=1, textcolor=LILAC, background=1)

    def L(maxclass, pres, ln, sn, ins, outs, otypes, **kw):
        return p.live(maxclass, [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, ins, outs,
                      otypes, info=INFO.get(ln), **kw)

    def dial(px, py, ln, sn, dw=44, dh=48, **kw):
        ex = dict(tint); ex.update(kw.pop("extra", {}) or {})
        return L("live.dial", [px, py, dw, dh], ln, sn, 1, 2, ["", "float"], extra=ex, **kw)

    def tab(pres, ln, sn, enum, lines=1, **kw):
        ex = {"num_lines_patching": lines, "num_lines_presentation": lines, "spacing_x": 0.0, "spacing_y": 0.0}
        ex.update(tabtint)
        return L("live.tab", pres, ln, sn, 1, 3, ["", "", "float"], ptype=2, enum=enum, unit=10, extra=ex, **kw)

    def menu(pres, ln, sn, enum, **kw):
        return L("live.menu", pres, ln, sn, 1, 3, ["", "", "float"], ptype=2, enum=enum, unit=10, **kw)

    def text(pres, ln, sn, label, mode, texton=None, fontsize=None, style=None, **kw):
        ex = {"mode": mode, "text": label, "texton": texton or label}
        if fontsize:
            ex["fontsize"] = fontsize
        ex.update(tabtint)
        ex.update(style or {})
        return L("live.text", pres, ln, sn, 1, 2, ["", ""], ptype=2, enum=["off", "on"], unit=10, extra=ex, **kw)

    def numbox(pres, ln, sn, ptype=0, **kw):
        return L("live.numbox", pres, ln, sn, 1, 2, ["", "float"], ptype=ptype,
                 extra={"activeslidercolor": LILAC}, **kw)

    def jsui(fname, pres, key, args=None):
        name, txt = JSUI_INFO[key]
        attrs = {"filename": fname, "parameter_enable": 0, "annotation": txt, "annotation_name": name, "border": 0}
        if args:
            attrs["jsarguments"] = args
        return p.add("jsui", [pres[0] + 1400, pres[1] + 300, pres[2], pres[3]], ins=1, outs=1, otypes=[""],
                     pres=pres, **attrs)

    def to_brain(oid, prefix, x, y):
        pp = p.obj("prepend " + prefix, x, y, w=110)
        c(oid, 0, pp, 0); c(pp, 0, brain, 0)

    # ---- panels (background, drawn first). Titles leave room for the lock icon at top left.
    # Background tiles: they never overlap each other (so layer order can't hide anything) and they all sit
    # on the background layer (so every control is drawn on top). The displays draw their own backgrounds.
    for rect, color in (([0, ROW_Y, GRAIN_X, 169 - ROW_Y], PANEL_BG),     # SLICING (under the waveform)
                        ([GRAIN_X, ROW_Y, 378 - GRAIN_X, 169 - ROW_Y], GRAIN_BG),   # GRAIN: darker shade
                        ([378, 0, 152, 169], PANEL_BG),          # SLICE
                        ([702, ROW_Y, 220, 169 - ROW_Y], PANEL_BG),   # ENV knob row (the env display covers 0-102)
                        ([616, 84, 86, 85], GRAIN_BG),           # Dist/FM knobs: darker shade
                        ([616, 0, 86, 84], GRAIN_BG),            # Filter knobs: same
                        ([922, 0, DEVICE_W - 922, 169], GRAIN_BG)):   # OUT: darker shade
        p.add("panel", rect, ins=1, outs=0, otypes=[], pres=rect, background=1,
              ignoreclick=1, rounded=0, border=0, **fill(color))
    # FILTER, DIST and ENV are drawn entirely by their displays (they fill the module box)

    # ---- init / buffers
    td = p.obj("live.thisdevice", 20, 20, ins=1, outs=3, otypes=["bang", "int", "int"])
    # Live restores each control's stored value when a set opens. Those are only the values of the slice that
    # happened to be selected when it was saved, so the brain ignores control changes until this "arm" arrives,
    # then puts the real values of the selected slice back on the controls.
    arm_del = p.obj("delay 1500", 140, 20, ins=2, outs=1, otypes=["bang"])
    arm_msg = p.msg("arm", 140, 50)
    c(td, 0, arm_del, 0); c(arm_del, 0, arm_msg, 0)
    tb4 = p.obj("t b b b b", 20, 55, outs=4, otypes=["bang"] * 4)
    m_init = p.msg("init ---sample ---slices ---params", 20, 90)
    m_view = p.msg("buffer ---sample, playbuf ---play", 260, 90)
    m_bufs = p.msg("target 0, bufs ---sample ---slices ---params ---play ---choke", 480, 90)
    m_path = p.msg("path live_set", 260, 130)
    lpath = p.obj("live.path", 260, 160, ins=1, outs=3, otypes=["", "", ""])
    lobs = p.obj("live.observer tempo", 260, 195, ins=2, outs=2, otypes=["", ""])
    ptempo = p.obj("prepend tempo", 260, 230)
    c(td, 0, tb4, 0)
    c(tb4, 3, m_bufs, 0); c(tb4, 2, m_view, 0); c(tb4, 1, m_path, 0); c(tb4, 0, m_init, 0)
    c(m_path, 0, lpath, 0); c(lpath, 0, lobs, 1); c(lobs, 0, ptempo, 0)

    # live.drop sits BEHIND the waveform view (created first = lower layer), same rect.
    drop = p.live("live.drop", [700, 20, 120, 60], WAVE, "Sample", "Sample", 1, 2, ["", ""],
                  ptype=4, unit=10, invisible=1, info=INFO["Sample"],
                  extra={"legend": "", "bordercolor": [0, 0, 0, 0], "focusbordercolor": LILAC})
    prep = p.obj("prepend replace", 700, 95)
    bsmp = p.obj("buffer~ ---sample", 700, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---slices 10 2", 860, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---params 400 1", 1040, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---play 2 3", 1220, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---choke 2 1", 1380, 130, ins=1, outs=2, otypes=["float", "bang"])
    m_loaded = p.msg("loaded", 700, 165)
    c(drop, 0, prep, 0); c(prep, 0, bsmp, 0); c(bsmp, 1, m_loaded, 0)

    # ---- brain + persistence
    brain = p.add("newobj", [20, 300, 200, 22], text="js simplest_brain.js", ins=1, outs=10,
                  otypes=[""] * 10, varname="brain")
    pattr = p.add("newobj", [240, 300, 200, 22], text="pattr slicedata @bindto brain", ins=1, outs=3,
                  otypes=["", "", ""], parameter_enable=1, varname="slicedata",
                  saved_attribute_attributes={"valueof": {
                      "parameter_longname": "slicedata", "parameter_shortname": "slicedata",
                      "parameter_type": 3, "parameter_invisible": 1,
                      "parameter_initial_enable": 0}})
    p.params[pattr] = ["slicedata", "slicedata", 0]
    c(m_init, 0, brain, 0); c(m_loaded, 0, brain, 0); c(ptempo, 0, brain, 0)

    # ---- displays (jsui). The waveform sits in FRONT of the drop box.
    view = jsui("simplest_view.js", WAVE, "wave")
    p.boxes[-1]["box"]["varname"] = "wave"
    m_z = p.msg("script sendtoback Sample, script bringtofront wave", 480, 230)
    tp = p.obj("thispatcher", 480, 265, ins=1, outs=2, otypes=["", ""])
    c(tb4, 0, m_z, 0); c(m_z, 0, tp, 0)
    c(brain, 7, tp, 0)          # show/hide the slicing controls for the current mode
    c(m_view, 0, view, 0); c(brain, 1, view, 0); c(view, 0, brain, 0)
    # Sample folder buttons (dice / previous / next in the waveform): the brain needs to know which file is
    # loaded, and sends back the file to load next.
    psp = p.obj("prepend samplepath", 700, 60)
    c(drop, 0, psp, 0); c(psp, 0, brain, 0)
    c(brain, 9, bsmp, 0)        # "replace <file>" straight into the sample buffer (dice / previous / next)
    for fname, pres, key, outlet_n in (("simplest_curve.js", [530, 84, 86, 85], "curve", 3),
                                       ("simplest_filter.js", [530, 0, 86, 84], "filter", 4),
                                       ("simplest_env.js", [702, 0, 220, ROW_Y], "env", 5)):   # plot 0-84 = Filter, buttons 84-102
        d = jsui(fname, pres, key)
        c(brain, outlet_n, d, 0); c(d, 0, brain, 0)
        c(brain, 6, d, 0)       # its padlock state
        if key == "curve":
            p.boxes[-1]["box"]["varname"] = "DistView"
        if key == "filter":                    # it watches the voices to draw the live cutoff
            m_fplay = p.msg("playbuf ---play", 260, 120)
            c(tb4, 2, m_fplay, 0); c(m_fplay, 0, d, 0)

    # FM module: same spot as Dist (the FM / DIST corner buttons switch). Left half: display.
    fmd = jsui("simplest_fm.js", [530, 84, 86, 85], "fm")
    p.boxes[-1]["box"].update({"varname": "FMView", "hidden": 1})
    c(brain, 8, fmd, 0); c(fmd, 0, brain, 0)

    # icon buttons: module locks (top-left corner of each module) and the three play modes
    icons = []
    # Slice header row: padlock, three play modes, slice number (spread evenly)
    hx = spread([13, 18, 18, 18, 50])
    for grp, pres in (("play", [hx[0], 8, 13, 13]), ("grain", [GLOCK_X, KNOB_Y + 18, 12, 12])):  # grain padlock: dead centre between Speed and Grain
        icons.append(jsui("simplest_icon.js", pres, "lock", ["lock", grp]))
    for m in (0, 1, 2):
        icons.append(jsui("simplest_icon.js", [hx[1 + m], 7, 18, 15], "mode%d" % m, ["mode", m]))
    for ic in icons:
        c(brain, 6, ic, 0); c(ic, 0, brain, 0)

    # ---- MIDI -> note map [coll] -> poly~ -> volume -> out
    mi = p.obj("midiin", 20, 520, ins=1, outs=1, otypes=["int"])
    mp = p.obj("midiparse", 20, 555, ins=1, outs=8, otypes=[""] * 7 + ["int"])
    unp = p.obj("unpack 0 0", 20, 575, outs=2, otypes=["int", "int"])
    cmap = p.obj("coll", 20, 605, ins=1, outs=4, otypes=["", "", "", "bang"])
    itr = p.obj("iter", 20, 635, ins=1, outs=1)
    pk = p.obj("pack 0 0", 20, 665, ins=2, outs=1)
    pmn = p.obj("prepend midinote", 20, 695)
    pni = p.obj("prepend notein", 160, 590)
    poly = p.obj("poly~ simplest.voice 8 @steal 1", 20, 730, ins=1, outs=2, otypes=["signal", "signal"])
    gain = p.live("live.gain~", [20, 770, 40, 150], [930, 55, 42, 110], "Volume", "Volume", 2, 5,
                  ["signal", "signal", "", "float", "list"], mn=-70, mx=6, unit=4, initial=0.0,
                  info=INFO["Volume"])
    out = p.obj("plugout~ 1 2", 20, 940, ins=2, outs=0)
    c(mi, 0, mp, 0); c(mp, 0, unp, 0); c(mp, 0, pni, 0)
    c(unp, 1, pk, 1)           # velocity first (cold inlet)
    c(unp, 0, cmap, 0)         # note -> slices mapped to it
    c(cmap, 0, itr, 0); c(itr, 0, pk, 0); c(pk, 0, pmn, 0)
    c(brain, 2, cmap, 0)       # the brain keeps the map up to date
    c(pmn, 0, poly, 0); c(m_bufs, 0, poly, 0); c(pni, 0, brain, 0)
    c(poly, 0, gain, 0); c(poly, 1, gain, 1)
    c(gain, 0, out, 0); c(gain, 1, out, 1)

    # ---- under the waveform: slicing setup (saved with the set)
    # one knob area (x 74-130) shared by the mode-specific controls; the brain shows only the ones in use
    # Slice By selector: snapped into the left corner, full height of the strip. The rest of the strip is
    # three equal knob slots (mode knob area | Root | Velocity), so the knobs are centred and evenly spaced.
    KD = int(COLW)                                  # column width in whole pixels (menu / BPM box): 47
    sx = [0, col(0, KD)]                            # mode controls (menu, BPM box) fill column 0
    kx = [0, col(0), col(1), col(2)]                # Slices or Sensitivity | Root | Velocity
    # Slice By: a hidden live.tab stores the value (saved with the set); a gapless jsui selector shows it
    smode = tab([0, ROW_Y, SEG_W, 169 - ROW_Y + SEG_OVER], "Slice By", "Slice By", ["Region", "Beat", "Transient"], lines=3, initial=0)
    p.boxes[-1]["box"]["hidden"] = 1
    seg = jsui("simplest_seg.js", [0, ROW_Y, SEG_W, 169 - ROW_Y + SEG_OVER], "seg", ["Region", "Beat", "Transient", SEG_OVER])
    c(seg, 0, smode, 0); c(smode, 0, seg, 0)
    nsl = dial(kx[1], KNOB_Y2, "Slices", "Slices", extra={"showname": 0}, dh=KNOB_H, ptype=1, mn=1, mx=128, unit=0, initial=16)
    sens = dial(kx[1], KNOB_Y2, "Sensitivity", "Sens", extra={"showname": 0}, dh=KNOB_H, mn=0, mx=100, unit=5, initial=50.0)
    # Beat mode: Division on top, BPM below, the same distance (BEAT_M) from the strip's top and bottom edges
    BEAT_M = 10
    div = menu([sx[1], ROW_Y + BEAT_M, KD, 15], "Division", "Division", ["1 Bar", "1/2", "1/4", "1/8", "1/16", "1/32"], initial=4)
    bpm = numbox([sx[1], 169 - BEAT_M - 15, KD - 12, 15], "Sample BPM", "BPM", mn=0, mx=300, unit=9, units="%.1f", initial=0.0)
    p.boxes[-1]["box"]["varname"] = "SampleBPM"     # no spaces: the brain shows/hides it by name
    link = jsui("simplest_icon.js", [sx[1] + KD - 12, 169 - BEAT_M - 15, 12, 15], "link", ["link"])   # BPM link (on by default)
    p.boxes[-1]["box"]["varname"] = "BPMLink"
    for b in p.boxes:                                 # default mode is Region: start with the others hidden
        if b["box"].get("varname") in ("Sensitivity", "Division", "SampleBPM", "BPMLink"):
            b["box"]["hidden"] = 1
    root = dial(kx[2], KNOB_Y2, "Root", "Root", extra={"showname": 0}, dh=KNOB_H, ptype=1, mn=0, mx=127, unit=8, initial=36)
    vel = dial(kx[3], KNOB_Y2, "Velocity", "Vel", extra={"showname": 0}, dh=KNOB_H, mn=0, mx=100, unit=5, initial=100.0)
    for k, (oid, sel) in enumerate(((smode, "slicemode"), (nsl, "nslices"), (sens, "sens"),
                                    (div, "division"), (bpm, "samplebpm"))):
        to_brain(oid, sel, 20 + 120 * k, 1000)
    to_brain(root, "g root", 760, 1000)
    to_brain(vel, "g vel", 880, 1000)

    # ---- OUT panel: Poly/Mono, Last Played
    # OUT module buttons: full module width, stacked with no gaps from the top edge, square corners, and the
    # same look as the Region / Beat / Transient selector (bold lilac lettering; lilac with dark text when on).
    OUT_X, OUT_W, OBH = 922, int(DEVICE_W) - 922, 17
    DARK = [0.08, 0.08, 0.10, 1.0]
    OFFBG = [0.11, 0.115, 0.14, 1.0]
    LILTXT = [0.80, 0.82, 1.00, 0.85]
    seglook = {"fontname": "Arial Bold", "fontsize": 9.0, "rounded": 0.0,
               "activebgcolor": OFFBG, "bgcolor": OFFBG, "activebgoncolor": LILAC, "bgoncolor": LILAC,
               "activetextcolor": LILTXT, "textcolor": LILTXT, "activetextoncolor": DARK, "textoffcolor": LILTXT,
               "bordercolor": DARK, "focusbordercolor": DARK}
    OUT_X, OUT_W = OUT_X - 1, OUT_W + 2          # outer borders land just outside the module on both sides
    mono = text([OUT_X, -1, OUT_W, OBH + 2], "Voices", "Voices", "Poly", 1, texton="Mono", initial=1, style=seglook)   # mono by default
    to_brain(mono, "g mono", 1840, 1000)
    foll = text([OUT_X, OBH, OUT_W, OBH + 1], "Show Last Played", "Last Played", "Last Played", 1, initial=1, style=seglook)
    glob = text([OUT_X, 2 * OBH, OUT_W, OBH + 1], "Global Mode", "Global", "Global", 1, initial=1, style=seglook)   # on by default
    to_brain(glob, "globalmode", 1240, 1000)
    to_brain(foll, "follow", 1960, 1000)

    # ---- per-slice controls
    slicenum = numbox([hx[4], 7, 50, 15], "S Select", "Slice", ptype=1, mn=1, mx=128, unit=9,
                      units="Slice %d", invisible=2)   # 2 = hidden from Live: this box follows the notes you play
    # (Show Last Played), and as a Live parameter every played note was written into the clip as automation
    r2 = spread([36, 58, 36])          # Gate / Choke / Note
    gx = [col(3), col(4, 36), col(5, 36), col(6)]   # Grain knobs: same spacing as the slicing knobs. The two
    # middle ones (Speed, Grain) have narrower boxes (same centres) so the padlock between them overlaps nothing.
    dx = spread([44, 44, 44])          # Pitch / Gain / Pan knobs
    per = [
        # SLICE panel (mode icons at 386-450)
        ("gate", text([r2[0], 30, 36, 15], "S Gate", "Gate", "Gate", 1, invisible=H)),
        ("choke", menu([r2[1], 30, 58, 15], "S Choke", "Choke",
                       ["No Choke"] + ["Choke %d" % g for g in range(1, 9)], invisible=H)),
        ("note", numbox([r2[2], 30, 36, 15], "S Note", "Note", ptype=1, mn=0, mx=127, unit=8, invisible=2)),   # hidden from Live for the same reason (the brain saves the note map itself)
        ("pitch", dial(dx[0], 52 + LABEL_H, "S Pitch", "Pitch", extra={"showname": 0}, dh=KNOB_H, mn=-48, mx=48, unit=7, invisible=H)),
        ("gain", dial(dx[1], 52 + LABEL_H, "S Gain", "Gain", extra={"showname": 0}, dh=KNOB_H, mn=-60, mx=12, unit=4, invisible=H)),
        ("pan", dial(dx[2], 52 + LABEL_H, "S Pan", "Pan", extra={"showname": 0}, dh=KNOB_H, mn=-50, mx=50, unit=6, invisible=H)),
        # GRAIN panel under the waveform (Stretch mode): knobs
        # Warp menu (where the Stretch on/off button was): how the slice is stretched, and that it follows the tempo
        ("stretch", dial(gx[0], KNOB_Y2, "S Stretch", "Stretch", extra={"showname": 0}, dw=44, dh=KNOB_H, mn=0.25, mx=4, unit=9, units="%.2fx",
                         exponent=2.3, invisible=H)),
        ("speed", dial(gx[1], KNOB_Y2, "S Speed", dw=36, extra={"showname": 0}, dh=KNOB_H, sn="Speed", mn=-200, mx=200, unit=5, invisible=H)),
        ("grain", dial(gx[2], KNOB_Y2, "S Grain", dw=36, extra={"showname": 0}, dh=KNOB_H, sn="Grain", mn=10, mx=400, unit=2, exponent=2, invisible=H)),
        ("spray", dial(gx[3], KNOB_Y2, "S Spray", extra={"showname": 0}, dh=KNOB_H, sn="Spray", mn=0, mx=500, unit=2, exponent=2, invisible=H)),
        # Beats mode's own knobs (Rate in Speed's spot, Loop in Grain's)
        ("brate", dial(gx[1], KNOB_Y2, "S Beats Rate", dw=36, extra={"showname": 0}, dh=KNOB_H, sn="Rate", ptype=2,
                       enum=["Trans", "1/32", "1/16", "1/8", "1/4", "1/2", "Bar"], unit=10, invisible=H)),
        ("bloop", dial(gx[2], KNOB_Y2, "S Beats Loop", dw=36, extra={"showname": 0}, dh=KNOB_H, sn="Loop", ptype=2,
                       enum=["Once", "Fwd", "B&F"], unit=10, invisible=H)),
        # Complex mode's own knob (in Spray's spot)
        ("formant", dial(gx[3], KNOB_Y2, "S Formant", extra={"showname": 0}, dh=KNOB_H, sn="Formant", mn=0, mx=100, unit=5, invisible=H)),
        # Dist / FM knobs (right half of the module). Names are separate labels above the knobs (see below),
        # values show in the display on the left.
        ("dtype", dial(618, 97, "S Dist Type", "Type", ptype=2, enum=["Soft", "Hard", "Fold", "Tube", "Rectify", "Crush"], unit=10, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("drive", dial(660, 97, "S Dist Amount", "Amount", mn=0, mx=100, unit=5, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("dbias", dial(618, 137, "S Dist Bias", "Bias", mn=-100, mx=100, unit=5, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("dmix", dial(660, 137, "S Dist Mix", "Mix", mn=0, mx=100, unit=5, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("fmwave", dial(618, 97, "S FM Wave", "Wave", ptype=2, enum=["Sine", "Tri", "Saw", "Square", "Noise"], unit=10, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("fmamt", dial(660, 97, "S FM Amount", "Amount", mn=0, mx=100, unit=5, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("fmpitch", dial(618, 137, "S FM Pitch", "Pitch", ptype=1, mn=-48, mx=48, unit=7, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("fmfine", dial(660, 137, "S FM Fine", "Fine", mn=-100, mx=100, unit=9, units="%.0f ct", dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
    ]
    # Filter knobs (right half of the Filter module, same layout as Dist / FM): Type, Keytrack / Cutoff, Res.
    # Names are separate labels above the knobs; values show in the display on the left.
    per += [
        ("ftype", dial(618, 13, "S Filter Type", "Type", ptype=2, enum=["Off", "LP", "HP", "BP", "Comb", "Formant", "DJ"],
                       unit=10, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("fkey", dial(660, 13, "S Filter Keytrack", "Key", mn=-300, mx=300, unit=5, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("cutoff", dial(618, 53, "S Filter Freq", "Cutoff", mn=20, mx=20000, unit=3, exponent=3, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
        ("res", dial(660, 53, "S Filter Res", "Res", mn=0, mx=100, unit=5, dw=40, dh=26, invisible=H, extra={"showname": 0, "shownumber": 0})),
    ]
    for label, x, y in (("Type", 618, 1), ("Key", 660, 1), ("Cutoff", 618, 41), ("Res", 660, 41)):
        p.comment(label, [x, 900 + y, 40, 12], pres=[x, y, 40, 12], fontsize=9.0,
                  textjustification=1, textcolor=KNOBNAME, ignoreclick=1)

    WARP_MODES = ["Off", "Beats", "Texture", "Re-Pitch", "Complex"]
    def autoparam(k, ln, sn, **kw):      # a parameter with no control of its own on the device
        return p.live("live.dial", [2600 + 60 * k, 300, 44, 48], None, ln, sn, 1, 2, ["", "float"], invisible=H, **kw)
    per += [
        ("mode", autoparam(0, "S Play Mode", "Mode", ptype=2, enum=["One Shot", "Loop", "Thru"], unit=10)),
        # Warp mode: the parameter (automation, saving) is this hidden control; its face on the device is the
        # cycle button made further down, where the menu used to be
        ("algo", autoparam(1, "S Warp Mode", "Warp", ptype=2, enum=WARP_MODES, unit=10)),
    ]
    VN = {"fmwave": "FMWave", "fmpitch": "FMPitch", "fmfine": "FMFine", "fmamt": "FMAmt",
          "dtype": "DistType", "drive": "DistAmt", "dbias": "DistBias", "dmix": "DistMix",
          "stretch": "GStretch", "speed": "GSpeed", "grain": "GGrain", "spray": "GSpray",
          "brate": "GRate", "bloop": "GLoop", "formant": "GFormant"}
    for name, oid in per:                       # Dist/FM knobs: named for show/hide; FM starts hidden
        if name in VN:
            box = [bb["box"] for bb in p.boxes if bb["box"]["id"] == oid][0]
            box["varname"] = VN[name]
            if name.startswith("fm"):
                box["hidden"] = 1
            if box["varname"] in ("GRate", "GLoop", "GFormant"):   # the device opens in Texture: its four knobs show, and
                box["hidden"] = 1                      # Beats' two are hidden (the brain switches them per mode)
    # name labels of the Slice module's knobs (same bold lilac lettering as every other knob name)
    for label, x in (("Pitch", dx[0]), ("Gain", dx[1]), ("Pan", dx[2])):
        jsui("simplest_label.js", [x, 52, 44, LABEL_H], "label", [label])
        p.boxes[-1]["box"]["ignoreclick"] = 1
    # name labels of the knobs under the waveform (Stretch has its button there instead)
    for vn, label, x, w, hid in (("SlicesL", "Slices", kx[1], 44, 0), ("SensL", "Sens", kx[1], 44, 1),
                                 ("RootL", "Root", kx[2], 44, 0), ("VelL", "Vel", kx[3], 44, 0),
                                 ("SpeedL", "Speed", gx[1], 36, 0), ("GrainL", "Grain", gx[2], 36, 0),
                                 ("RateL", "Rate", gx[1], 36, 1), ("LoopL", "Loop", gx[2], 36, 1),
                                 ("SprayL", "Spray", gx[3], 44, 0), ("FormantL", "Formant", gx[3], 44, 1)):
        # drawn by a small script in the very same box as the Stretch button, so the names sit level with it
        jsui("simplest_label.js", [x, KNOB_Y, w, LABEL_H], "label", [label])
        p.boxes[-1]["box"].update({"varname": vn, "ignoreclick": 1})
        if hid:
            p.boxes[-1]["box"]["hidden"] = 1
    # knob name labels (shown/hidden with their module)
    for vn, label, x, y, hid in (("DistL1", "Type", 618, 85, 0), ("DistL2", "Amount", 660, 85, 0),
                                 ("DistL3", "Bias", 618, 125, 0), ("DistL4", "Mix", 660, 125, 0),
                                 ("FML1", "Wave", 618, 85, 1), ("FML2", "Amount", 660, 85, 1),
                                 ("FML3", "Pitch", 618, 125, 1), ("FML4", "Fine", 660, 125, 1)):
        lb = p.comment(label, [x, 700 + y, 40, 12], pres=[x, y, 40, 12], varname=vn, fontsize=9.0,
                       textjustification=1, textcolor=KNOBNAME, ignoreclick=1)
        if hid:
            p.boxes[-1]["box"]["hidden"] = 1
    direct = ()           # actions, not stored slice values

    # ---- ENV knobs (global; A/D/S/R follow the AMP/FILTER button, Amt = filter envelope depth)
    ex = spread([42] * 5, x0=706, width=212)
    envk = [
        ("eatt", dial(ex[0], KNOB_Y2, "E Attack", "Attack", extra={"showname": 0}, dh=KNOB_H, dw=42, mn=0.5, mx=30000, unit=2, exponent=4, invisible=H), "kset attack"),
        ("edec", dial(ex[1], KNOB_Y2, "E Decay", "Decay", extra={"showname": 0}, dh=KNOB_H, dw=42, mn=1, mx=30000, unit=2, exponent=3, invisible=H), "kset decay"),
        ("esus", dial(ex[2], KNOB_Y2, "E Sustain", "Sustain", extra={"showname": 0}, dh=KNOB_H, dw=42, mn=0, mx=100, unit=5, invisible=H), "ksetpct sustain"),
        ("erel", dial(ex[3], KNOB_Y2, "E Release", "Release", extra={"showname": 0}, dh=KNOB_H, dw=42, mn=5, mx=30000, unit=2, exponent=3, invisible=H), "kset release"),
        ("famt", dial(ex[4], KNOB_Y2, "E Filter Amount", "Flt Amt", extra={"showname": 0}, dh=KNOB_H, dw=42, mn=-100, mx=100, unit=5, invisible=H), "p famt"),
        ("pamt", dial(ex[4], KNOB_Y2, "E Pitch Amount", "Pitch Amt", extra={"showname": 0}, dh=KNOB_H, dw=42, mn=-48, mx=48, unit=7, invisible=H), "p pamt"),
    ]
    for label, k in (("Attack", 0), ("Decay", 1), ("Sustain", 2), ("Release", 3), ("Amount", 4)):
        jsui("simplest_label.js", [ex[k], KNOB_Y, 42, LABEL_H], "label", [label])
        p.boxes[-1]["box"]["ignoreclick"] = 1
        if label == "Amount":                  # only with the FILTER or PITCH envelope open (it has no AMP knob)
            p.boxes[-1]["box"].update({"varname": "EAmtL", "hidden": 1})
    for name, oid, _ in envk:     # amount knobs: named so the brain can show/hide them; AMP shows neither
        if name in ("famt", "pamt"):
            box = [b["box"] for b in p.boxes if b["box"]["id"] == oid][0]
            box["varname"] = "EFAmt" if name == "famt" else "EPAmt"
            box["hidden"] = 1
    names = [n for n, _ in per] + ["slice"] + [n for n, _, _ in envk] + ["samplebpm"]
    rt = p.obj("route " + " ".join(names), 400, 580, outs=len(names) + 1, w=900)
    c(brain, 0, rt, 0)
    c(arm_msg, 0, brain, 0)
    for k, (name, oid) in enumerate(per):
        to_brain(oid, name if name in direct else "p " + name, 400 + 60 * k, 520)
        ps = p.obj("prepend set", 400 + 60 * k, 620, w=56)
        c(rt, k, ps, 0); c(ps, 0, oid, 0)
        if name == "algo":
            # Warp button: a click steps to the next mode. Wired like the filter-type button: the click goes
            # straight to the brain ("pset algo n"), which sets the hidden parameter and tells the button.
            warpbtn = jsui("simplest_cycle.js", [gx[0], KNOB_Y - 1, 44, 14], "warp", ["algo"] + WARP_MODES)
            c(warpbtn, 0, brain, 0)     # click -> brain
            c(oid, 0, warpbtn, 0)       # automation -> shown
            c(rt, k, warpbtn, 0)        # another slice selected, a set loaded, Paste, Randomize -> shown
    to_brain(slicenum, "select", 400, 480)
    ps = p.obj("prepend set", 400 + 60 * len(per), 620, w=56)
    c(rt, len(per), ps, 0); c(ps, 0, slicenum, 0)
    for k, (name, oid, msg) in enumerate(envk):
        to_brain(oid, msg, 1400 + 120 * k, 520)
        ps = p.obj("prepend set", 400 + 60 * (len(per) + 1 + k), 620, w=56)
        c(rt, len(per) + 1 + k, ps, 0); c(ps, 0, oid, 0)
    ps = p.obj("prepend set", 400 + 60 * (len(per) + 1 + len(envk)), 620, w=56)   # BPM box shows the set's tempo
    c(rt, len(per) + 1 + len(envk), ps, 0); c(ps, 0, bpm, 0)
    c(brain, 6, link, 0); c(link, 0, brain, 0)

    # ---- SLICE panel buttons
    bx = spread([40, 40, 52])
    for k, (oid, msgtxt) in enumerate((
            (text([bx[0], 122, 40, 16], "Copy", "Copy", "Copy", 0, fontsize=8.5, invisible=H), "copy"),
            (text([bx[1], 122, 40, 16], "Paste", "Paste", "Paste", 0, fontsize=8.5, invisible=H), "paste"),
            (text([bx[2], 122, 52, 16], "Copy To All", "Copy to all", "Copy to all", 0, fontsize=8.5, invisible=H),
             "copyall"),
            (text([SLICE_X, 146, SLICE_W, 16], "Randomize All", "Randomize all", "Randomize all", 0, fontsize=8.5,
                  invisible=H), "randomizeall"))):
        tb = p.obj("t b", 1300, 640 + 30 * k, outs=1, otypes=["bang"])
        mm = p.msg(msgtxt, 1340, 640 + 30 * k)
        c(oid, 0, tb, 0); c(tb, 0, mm, 0); c(mm, 0, brain, 0)

    # small padlocks on Pitch, Gain and Pan (locked by default)
    for grp, x in (("pitch", dx[0]), ("gain", dx[1]), ("pan", dx[2])):     # centred under each knob
        ic = jsui("simplest_icon.js", [x + 16, 102, 12, 12], "lock" + grp, ["lock", grp])
        c(brain, 6, ic, 0); c(ic, 0, brain, 0)

    params = dict(p.params)
    params["parameterbanks"] = {}
    params["inherited_shortname"] = 1
    extra = {"openinpresentation": 1, "devicewidth": DEVICE_W, "openrect": [0.0, 0.0, 0.0, 169.0],
             "parameters": params, "dependency_cache": [], "autosave": 0,
             "latency": 0, "is_mpe": 0, "platform_compatibility": 0,
             "minimum_live_version": "", "minimum_max_version": "",
             "default_fontname": "Arial Bold"}
    return {"patcher": patcher_json(p, [60.0, 80.0, 1400.0, 1000.0], extra)}


def write_amxd(path, patch, devtype=b"iiii"):
    data = json.dumps(patch, indent=1).encode("utf-8") + b"\n\x00"
    with open(path, "wb") as f:
        f.write(b"ampf" + struct.pack("<I", 4) + devtype)
        f.write(b"meta" + struct.pack("<I", 4) + struct.pack("<I", 0))
        f.write(b"ptch" + struct.pack("<I", len(data)) + data)


# ---------------------------------------------------------------------------------------------------------
# Single-file ("frozen") device: what Max's Freeze button produces. The .amxd carries the patcher AND every
# file it needs (the scripts and the voice patch), so it works on its own, with nothing next to it.
#
#   ampf <LE32 4> <device type>   meta <LE32 4> <LE32 7>      (7 = frozen; the plain build writes 0)
#   ptch <LE32 length> then one block, all numbers big-endian:
#     'mx@c' <BE32 16> <BE64 offset of 'dlst' from the 'm' of mx@c>
#     the files' bytes, one after another, the device's own patcher first (at offset 16)
#     'dlst' <BE32 size>  one 'dire' <BE32 size> per file, each made of fields <tag> <BE32 size> <data>:
#        type (JSON | TEXT)   fnam (name, NUL-ended, padded to 4)   sz32 (size)   of32 (offset in the block)
#        vers (0)   flag (0x11 for the device's patcher, 0 for the rest)   mdat (seconds since 1904)
#   Every size counts its own 8-byte header.
# The layout is the one documented and used by other open-source builders that were checked against files
# frozen by Max itself; tests/freeze_test.js re-reads the result and compares every embedded file.
def frozen_bytes(name, patch_json, deps, devtype=b"iiii", mdat=None):
    be32 = lambda n: struct.pack(">I", n)
    field = lambda tag, data: tag + be32(8 + len(data)) + data
    stamp = int(time.time()) + 2082844800 if mdat is None else mdat
    files = [(name, b"JSON", patch_json, 0x11)] + [(n, (b"TEXT" if n.endswith(".js") else b"JSON"), d, 0) for n, d in deps]
    region, dires = b"", b""
    for fname, ftype, data, flag in files:
        raw = fname.encode("ascii")
        raw += b"\x00" * (4 - len(raw) % 4)                    # NUL-ended, padded to a multiple of 4
        st = stamp[fname] if isinstance(stamp, dict) else stamp
        entry = (field(b"type", ftype) + field(b"fnam", raw) + field(b"sz32", be32(len(data)))
                 + field(b"of32", be32(16 + len(region))) + field(b"vers", be32(0)) + field(b"flag", be32(flag))
                 + field(b"mdat", be32(st)))
        dires += b"dire" + be32(8 + len(entry)) + entry
        region += data
    block = b"mx@c" + be32(16) + struct.pack(">Q", 16 + len(region)) + region + b"dlst" + be32(8 + len(dires)) + dires
    return (b"ampf" + struct.pack("<I", 4) + devtype + b"meta" + struct.pack("<I", 4) + struct.pack("<I", 7)
            + b"ptch" + struct.pack("<I", len(block)) + block)


if __name__ == "__main__":
    os.makedirs(DIST, exist_ok=True)
    dev = build_device()
    write_amxd(os.path.join(DIST, "Simplest.amxd"), dev)
    json.dump(dev, open(os.path.join(DIST, "Simplest.maxpat"), "w"), indent=1)
    json.dump(build_voice(), open(os.path.join(DIST, "simplest.voice.maxpat"), "w"), indent=1)
    for f in sorted(os.listdir(SRC)):          # every script in src/ goes into dist/
        if f.endswith(".js"):
            shutil.copy(os.path.join(SRC, f), os.path.join(DIST, f))
    # the single-file device: release/Simplest.amxd, with the voice patch and every script inside it
    REL = os.path.join(HERE, "release")
    os.makedirs(REL, exist_ok=True)
    deps = [(f, open(os.path.join(DIST, f), "rb").read()) for f in sorted(os.listdir(DIST))
            if f.endswith(".js") or f == "simplest.voice.maxpat"]
    pj = json.dumps(dev, indent=1).encode("utf-8") + b"\n"
    open(os.path.join(REL, "Simplest.amxd"), "wb").write(frozen_bytes("Simplest.amxd", pj, deps))
    print("built ->", DIST)
