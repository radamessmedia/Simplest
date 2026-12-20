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
import json, os, shutil, struct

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
             exponent=None, units=None, extra=None):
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
        if extra:
            attrs.update(extra)
        oid = self.add(maxclass, rect, ins=ins, outs=outs, otypes=otypes, pres=pres, **attrs)
        self.params[oid] = [longname, shortname, 0]
        return oid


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


def expand_shapers(code):
    out, n = [], 0
    for line in code.split("\n"):
        st = line.strip()
        if st.startswith("//@SHAPER "):
            _, name, expr = st.split(" ", 2)
            out.append(SHAPER.format(n=n, x=expr, out=name))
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
    cnt = p.obj("counter", 20, 165, ins=3, outs=4, otypes=["int", "", "", "int"])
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
PANEL_BG = [0.16, 0.165, 0.19, 1.0]
DEVICE_W = 1112.0


def build_device():
    p = Patch()
    c = p.connect
    tint = {"activedialcolor": LILAC, "activeneedlecolor": LILAC}
    tabtint = {"activebgoncolor": LILAC}

    def panel(rect, title):
        p.add("panel", rect, ins=1, outs=0, otypes=[], pres=rect, background=1,
              bgcolor=PANEL_BG, rounded=6, border=1, bordercolor=[0.62, 0.65, 0.96, 0.25])
        p.comment(title, [rect[0] + 6, rect[1] + 2, 120, 16], pres=[rect[0] + 6, rect[1] + 2, 120, 16],
                  fontsize=9.0, fontface=1, textcolor=LILAC, background=1)

    def dial(px, py, ln, sn, **kw):
        ex = dict(tint); ex.update(kw.pop("extra", {}) or {})
        return p.live("live.dial", [px + 1000, py + 1000, 44, 48], [px, py, 44, 48], ln, sn, 1, 2,
                      ["", "float"], extra=ex, **kw)

    def tab(pres, ln, sn, enum, vertical=False, lines=None, **kw):
        nl = lines or (len(enum) if vertical else 1)
        ex = {"num_lines_patching": nl, "num_lines_presentation": nl}
        ex.update(tabtint)
        return p.live("live.tab", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 3,
                      ["", "", "float"], ptype=2, enum=enum, unit=10, extra=ex, **kw)

    def menu(pres, ln, sn, enum, **kw):
        return p.live("live.menu", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 3,
                      ["", "", "float"], ptype=2, enum=enum, unit=10, **kw)

    def text(pres, ln, sn, label, mode, **kw):
        ex = {"mode": mode, "text": label, "texton": label}
        ex.update(tabtint)
        return p.live("live.text", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 2,
                      ["", ""], ptype=2, enum=["off", "on"], unit=10, extra=ex, **kw)

    def numbox(pres, ln, sn, ptype=1, **kw):
        ex = {"activeslidercolor": LILAC}
        return p.live("live.numbox", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 2,
                      ["", "float"], ptype=ptype, extra=ex, **kw)

    # ---- panels (background, drawn first)
    panel([382, 4, 150, 161], "SLICE")
    panel([536, 4, 100, 161], "GRANULAR")
    panel([640, 4, 110, 161], "FILTER")
    panel([754, 4, 202, 161], "DISTORTION")
    panel([960, 4, 100, 161], "AMP")

    # ---- init / buffers
    td = p.obj("live.thisdevice", 20, 20, ins=1, outs=3, otypes=["bang", "int", "int"])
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
    WAVE = [4, 4, 372, 100]
    drop = p.live("live.drop", [700, 20, 120, 60], WAVE, "Sample", "Sample", 1, 2, ["", ""],
                  ptype=4, unit=10, invisible=1,
                  extra={"legend": "", "bordercolor": [0, 0, 0, 0], "focusbordercolor": LILAC})
    prep = p.obj("prepend replace", 700, 95)
    bsmp = p.obj("buffer~ ---sample", 700, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---slices 10 2", 860, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---params 100 1", 1040, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---play 2 2", 1220, 130, ins=1, outs=2, otypes=["float", "bang"])
    p.obj("buffer~ ---choke 2 1", 1380, 130, ins=1, outs=2, otypes=["float", "bang"])
    m_loaded = p.msg("loaded", 700, 165)
    c(drop, 0, prep, 0); c(prep, 0, bsmp, 0); c(bsmp, 1, m_loaded, 0)

    # ---- brain + persistence
    brain = p.add("newobj", [20, 300, 200, 22], text="js simplest_brain.js", ins=1, outs=4,
                  otypes=["", "", "", ""], varname="brain")
    pattr = p.add("newobj", [240, 300, 200, 22], text="pattr slicedata @bindto brain", ins=1, outs=3,
                  otypes=["", "", ""], parameter_enable=1, varname="slicedata",
                  saved_attribute_attributes={"valueof": {
                      "parameter_longname": "slicedata", "parameter_shortname": "slicedata",
                      "parameter_type": 3, "parameter_invisible": 1,
                      "parameter_initial_enable": 0}})
    p.params[pattr] = ["slicedata", "slicedata", 0]
    c(m_init, 0, brain, 0); c(m_loaded, 0, brain, 0); c(ptempo, 0, brain, 0)

    # ---- waveform view (on top of the live.drop)
    view = p.add("jsui", [20, 360, 372, 100], ins=1, outs=1, otypes=[""],
                 filename="simplest_view.js", parameter_enable=0, pres=WAVE, varname="wave")
    # make sure the display sits in FRONT of the drop box (clicks/drags go to the display,
    # file drops fall through to the live.drop behind it)
    m_z = p.msg("script sendtoback Sample, script bringtofront wave", 480, 230)
    tp = p.obj("thispatcher", 480, 265, ins=1, outs=2, otypes=["", ""])
    c(tb4, 0, m_z, 0); c(m_z, 0, tp, 0)
    c(m_view, 0, view, 0); c(brain, 1, view, 0); c(view, 0, brain, 0)

    # ---- MIDI -> poly~ -> out
    mi = p.obj("midiin", 20, 520, ins=1, outs=1, otypes=["int"])
    mp = p.obj("midiparse", 20, 555, ins=1, outs=8, otypes=[""] * 7 + ["int"])
    unp = p.obj("unpack 0 0", 20, 575, outs=2, otypes=["int", "int"])
    cmap = p.obj("coll", 20, 605, ins=1, outs=4, otypes=["", "", "", "bang"])
    itr = p.obj("iter", 20, 635, ins=1, outs=1)
    pk = p.obj("pack 0 0", 20, 665, ins=2, outs=1)
    pmn = p.obj("prepend midinote", 20, 695)
    pni = p.obj("prepend notein", 160, 590)
    poly = p.obj("poly~ simplest.voice 8 @steal 1", 20, 730, ins=1, outs=2, otypes=["signal", "signal"])
    gain = p.live("live.gain~", [20, 670, 40, 150], [1064, 4, 42, 161], "Volume", "Volume", 2, 5,
                  ["signal", "signal", "", "float", "list"], mn=-70, mx=6, unit=4, initial=0.0)
    out = p.obj("plugout~ 1 2", 20, 840, ins=2, outs=0)
    c(mi, 0, mp, 0); c(mp, 0, unp, 0); c(mp, 0, pni, 0)
    c(unp, 1, pk, 1)           # velocity first (cold inlet)
    c(unp, 0, cmap, 0)         # note -> slices mapped to it
    c(cmap, 0, itr, 0); c(itr, 0, pk, 0); c(pk, 0, pmn, 0)
    c(brain, 2, cmap, 0)       # the brain keeps the map up to date
    c(pmn, 0, poly, 0); c(m_bufs, 0, poly, 0); c(pni, 0, brain, 0)
    c(poly, 0, gain, 0); c(poly, 1, gain, 1)
    c(gain, 0, out, 0); c(gain, 1, out, 1)

    # ---- under the waveform: slicing setup + view (saved with the set)
    smode = tab([4, 110, 152, 16], "Slice By", "Slice By", ["Region", "Beat", "Transient"], initial=0)
    div = menu([4, 130, 74, 16], "Division", "Division", ["1 Bar", "1/2", "1/4", "1/8", "1/16", "1/32"], initial=4)
    bpm = numbox([82, 130, 74, 16], "Sample BPM", "BPM", ptype=0, mn=0, mx=300, unit=9,
                 units="%.1f BPM", initial=0.0)
    foll = text([4, 150, 74, 15], "Show Last Played", "Last Played", "Last Played", 1, initial=0)
    amap = text([82, 150, 74, 15], "B AutoMap", "Auto Map", "Auto Map", 0, invisible=2)
    tba = p.obj("t b", 1300, 640, outs=1, otypes=["bang"])
    mam = p.msg("automap", 1340, 640)
    c(amap, 0, tba, 0); c(tba, 0, mam, 0); c(mam, 0, brain, 0)
    nsl = dial(162, 108, "Slices", "Slices", ptype=1, mn=1, mx=128, unit=0, initial=16)
    sens = dial(208, 108, "Sensitivity", "Sens", mn=0, mx=100, unit=5, initial=50.0)
    root = dial(254, 108, "Root", "Root", ptype=1, mn=0, mx=127, unit=8, initial=36)
    p.comment("Wheel = zoom,\ndrag = scroll.\nBPM 0 = auto.", [1000, 1300, 80, 44],
              pres=[302, 110, 76, 44], fontsize=8.5, textcolor=[0.75, 0.77, 0.9, 0.7])
    for k, (oid, sel) in enumerate(((smode, "slicemode"), (nsl, "nslices"), (sens, "sens"),
                                    (foll, "follow"), (div, "division"), (bpm, "samplebpm"))):
        pp = p.obj("prepend " + sel, 20 + 120 * k, 960, w=110)
        c(oid, 0, pp, 0); c(pp, 0, brain, 0)

    # ---- per-slice controls (hidden from automation; values live in the brain)
    H = 2
    slicenum = numbox([480, 5, 46, 15], "S Select", "Slice", mn=1, mx=128, unit=9, units="# %d", invisible=H)
    per = [
        # SLICE panel
        ("mode", tab([388, 24, 138, 16], "S Mode", "Mode", ["One Shot", "Loop", "Thru"], invisible=H)),
        ("algo", tab([388, 44, 92, 16], "S Algo", "Algo", ["Repitch", "Stretch"], invisible=H)),
        ("gate", text([484, 44, 42, 16], "S Gate", "Gate", "Gate", 1, invisible=H)),
        ("pitch", dial(388, 66, "S Pitch", "Pitch", mn=-48, mx=48, unit=7, invisible=H)),
        ("gain", dial(434, 66, "S Gain", "Gain", mn=-60, mx=12, unit=4, invisible=H)),
        ("pan", dial(480, 66, "S Pan", "Pan", mn=-50, mx=50, unit=6, invisible=H)),
        ("choke", menu([388, 122, 58, 16], "S Choke", "Choke",
                       ["No Choke"] + ["Choke %d" % g for g in range(1, 9)], invisible=H)),
        ("note", numbox([450, 122, 38, 16], "S Note", "Note", mn=0, mx=127, unit=8, invisible=H)),
        ("learn", text([492, 122, 34, 16], "S Learn", "Learn", "Learn", 1, invisible=H)),
        # GRANULAR panel (Stretch mode)
        ("stretch", dial(542, 22, "S Stretch", "Stretch", mn=0.25, mx=4, unit=9, units="%.2fx",
                         exponent=2.3, invisible=H)),
        ("speed", dial(586, 22, "S Speed", "Speed", mn=-200, mx=200, unit=5, invisible=H)),
        ("grain", dial(542, 90, "S Grain", "Grain", mn=10, mx=400, unit=2, exponent=2, invisible=H)),
        ("spray", dial(586, 90, "S Spray", "Spray", mn=0, mx=500, unit=2, exponent=2, invisible=H)),
        # FILTER panel
        ("cutoff", dial(646, 22, "S Cutoff", "Cutoff", mn=20, mx=20000, unit=3, exponent=3, invisible=H)),
        ("res", dial(698, 22, "S Res", "Res", mn=0, mx=100, unit=5, invisible=H)),
        ("ftype", tab([646, 92, 98, 40], "S Filter", "Filter", ["Off", "LP", "HP", "BP"], lines=2, invisible=H)),
        # DISTORTION panel (curve display is added below)
        ("dtype", menu([760, 144, 92, 16], "S Dist", "Dist", ["Soft", "Hard", "Fold", "Tube", "Rectify", "Crush"], invisible=H)),
        ("drive", dial(858, 20, "S Drive", "Drive", mn=0, mx=100, unit=5, invisible=H)),
        ("dshape", dial(904, 20, "S Shape", "Shape", mn=0, mx=100, unit=5, invisible=H)),
        ("dbias", dial(858, 88, "S Bias", "Bias", mn=-100, mx=100, unit=5, invisible=H)),
        ("dmix", dial(904, 88, "S Mix", "Mix", mn=0, mx=100, unit=5, invisible=H)),
        # SLICE panel bottom row: copy / reset menus
        ("copymenu", menu([388, 142, 70, 16], "S CopyMenu", "Copy",
                          ["Copy to all…", "Everything", "Playback (mode/algo/gate)", "Pitch", "Gain", "Pan",
                           "Choke", "Granular (all)", "Stretch", "Speed", "Grain", "Spray", "Filter (all)",
                           "Cutoff", "Res", "Distortion (all)", "Drive", "Shape", "Bias", "Mix"], invisible=H)),
        ("resetmenu", menu([462, 142, 64, 16], "S ResetMenu", "Reset",
                           ["Reset…", "This slice", "All slices", "All notes (Auto Map)"], invisible=H)),
    ]
    names = [n for n, _ in per] + ["slice"]
    # Learn is a mode switch, not a stored slice value: it goes to the brain as "learn 0/1"
    rt = p.obj("route " + " ".join(names), 400, 580, outs=len(names) + 1, w=800)
    c(brain, 0, rt, 0)
    for k, (name, oid) in enumerate(per):
        direct = name in ("learn", "copymenu", "resetmenu")   # actions, not stored slice values
        pp = p.obj(("prepend " + name if direct else "prepend p " + name), 400 + 60 * k, 520, w=56)
        c(oid, 0, pp, 0); c(pp, 0, brain, 0)
        ps = p.obj("prepend set", 400 + 60 * k, 620, w=56)
        c(rt, k, ps, 0); c(ps, 0, oid, 0)
    psel = p.obj("prepend select", 400, 480)
    c(slicenum, 0, psel, 0); c(psel, 0, brain, 0)
    for k, target in enumerate((slicenum,)):
        ps = p.obj("prepend set", 400 + 60 * (len(per) + k), 620, w=56)
        c(rt, len(per) + k, ps, 0); c(ps, 0, target, 0)

    # ---- distortion curve display (drag = drive/bias, double-click = next type)
    curve = p.add("jsui", [1400, 360, 92, 118], ins=1, outs=1, otypes=[""],
                  filename="simplest_curve.js", parameter_enable=0, pres=[760, 22, 92, 118])
    c(brain, 3, curve, 0); c(curve, 0, brain, 0)

    # ---- AMP panel (global envelope)
    glob = [
        ("attack", dial(966, 22, "Attack", "Attack", mn=0.5, mx=200, unit=2, exponent=2, initial=1.0)),
        ("release", dial(1010, 22, "Release", "Release", mn=5, mx=4000, unit=2, exponent=3, initial=60.0)),
        ("mono", tab([966, 90, 88, 16], "Voices", "Voices", ["Poly", "Mono"], initial=0)),
        ("root", root),
    ]
    for k, (name, oid) in enumerate(glob):
        pp = p.obj("prepend g " + name, 400 + 60 * k, 960, w=56)
        c(oid, 0, pp, 0); c(pp, 0, brain, 0)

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


if __name__ == "__main__":
    os.makedirs(DIST, exist_ok=True)
    dev = build_device()
    write_amxd(os.path.join(DIST, "Simplest.amxd"), dev)
    json.dump(dev, open(os.path.join(DIST, "Simplest.maxpat"), "w"), indent=1)
    json.dump(build_voice(), open(os.path.join(DIST, "simplest.voice.maxpat"), "w"), indent=1)
    for f in ("simplest_brain.js", "simplest_view.js", "simplest_curve.js"):
        shutil.copy(os.path.join(SRC, f), os.path.join(DIST, f))
    print("built ->", DIST)
