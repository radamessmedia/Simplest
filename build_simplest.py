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


# --------------------------------------------------------------------- voice
def build_voice():
    code = open(os.path.join(SRC, "simplest_voice.genexpr")).read()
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
    ubuf = p.obj("unpack s s s", 460, 90, outs=3)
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
    c(route, 1, ubuf, 0)
    c(route, 2, up, 0)   # poly~ may deliver notes as a plain 'pitch vel' list
    c(up, 1, pvel, 0); c(up, 1, gt, 0)
    c(gt, 0, pgate, 0)
    c(up, 0, tbi, 0)
    c(tbi, 1, pnote, 0)
    c(tbi, 0, cnt, 0)
    c(cnt, 0, ptrig, 0)
    for o in (ptrig, pnote, pvel, pgate, psmp, pslc, pprm):
        c(o, 0, genb, 0)
    c(ubuf, 0, psmp, 0); c(ubuf, 1, pslc, 0); c(ubuf, 2, pprm, 0)
    c(genb, 0, o1, 0); c(genb, 1, o2, 0); c(genb, 2, tp, 0)
    return {"patcher": patcher_json(p, [100.0, 100.0, 800.0, 420.0])}


# --------------------------------------------------------------------- device
# Branding / layout. Presentation coordinates are [x, y, w, h] on the 169 px tall device.
LILAC = [0.62, 0.65, 0.96, 1.0]
LILAC_DIM = [0.62, 0.65, 0.96, 0.35]
PANEL_BG = [0.16, 0.165, 0.19, 1.0]
DEVICE_W = 912.0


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

    def tab(pres, ln, sn, enum, vertical=False, **kw):
        ex = {"num_lines_patching": len(enum) if vertical else 1,
              "num_lines_presentation": len(enum) if vertical else 1}
        ex.update(tabtint)
        return p.live("live.tab", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 3,
                      ["", "", "float"], ptype=2, enum=enum, unit=10, extra=ex, **kw)

    def text(pres, ln, sn, label, mode, **kw):
        ex = {"mode": mode, "text": label, "texton": label}
        ex.update(tabtint)
        return p.live("live.text", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 2,
                      ["", ""], ptype=2, enum=["off", "on"], unit=10, extra=ex, **kw)

    def numbox(pres, ln, sn, **kw):
        ex = {"activeslidercolor": LILAC}
        return p.live("live.numbox", [pres[0] + 1000, pres[1] + 1000, pres[2], pres[3]], pres, ln, sn, 1, 2,
                      ["", "float"], ptype=1, extra=ex, **kw)

    # ---- panels (background, drawn first)
    panel([382, 4, 196, 161], "SLICE")
    panel([582, 4, 176, 82], "FILTER")
    panel([582, 90, 176, 75], "DISTORTION")
    panel([762, 4, 100, 161], "GLOBAL")

    # ---- init / buffers
    td = p.obj("live.thisdevice", 20, 20, ins=1, outs=3, otypes=["bang", "int", "int"])
    tbbb = p.obj("t b b b", 20, 55, outs=3, otypes=["bang", "bang", "bang"])
    m_init = p.msg("init ---sample ---slices ---params", 20, 90)
    m_view = p.msg("buffer ---sample", 260, 90)
    m_bufs = p.msg("target 0, bufs ---sample ---slices ---params", 400, 90)
    c(td, 0, tbbb, 0)
    c(tbbb, 2, m_bufs, 0); c(tbbb, 1, m_view, 0); c(tbbb, 0, m_init, 0)

    # live.drop sits BEHIND the waveform view (created first = lower layer), same rect.
    WAVE = [4, 4, 372, 100]
    drop = p.live("live.drop", [700, 20, 120, 60], WAVE, "Sample", "Sample", 1, 2, ["", ""],
                  ptype=4, unit=10, invisible=1,
                  extra={"legend": "", "bordercolor": [0, 0, 0, 0], "focusbordercolor": LILAC})
    prep = p.obj("prepend replace", 700, 95)
    bsmp = p.obj("buffer~ ---sample", 700, 130, ins=1, outs=2, otypes=["float", "bang"])
    bslc = p.obj("buffer~ ---slices 10 2", 860, 130, ins=1, outs=2, otypes=["float", "bang"])
    bprm = p.obj("buffer~ ---params 100 1", 1040, 130, ins=1, outs=2, otypes=["float", "bang"])
    m_loaded = p.msg("loaded", 700, 165)
    c(drop, 0, prep, 0); c(prep, 0, bsmp, 0); c(bsmp, 1, m_loaded, 0)

    # ---- brain + persistence
    brain = p.add("newobj", [20, 300, 200, 22], text="js simplest_brain.js", ins=1, outs=2,
                  otypes=["", ""], varname="brain")
    pattr = p.add("newobj", [240, 300, 200, 22], text="pattr slicedata @bindto brain", ins=1, outs=3,
                  otypes=["", "", ""], parameter_enable=1, varname="slicedata",
                  saved_attribute_attributes={"valueof": {
                      "parameter_longname": "slicedata", "parameter_shortname": "slicedata",
                      "parameter_type": 3, "parameter_invisible": 1,
                      "parameter_initial_enable": 0}})
    p.params[pattr] = ["slicedata", "slicedata", 0]
    c(m_init, 0, brain, 0); c(m_loaded, 0, brain, 0)

    # ---- waveform view (on top of the live.drop)
    view = p.add("jsui", [20, 360, 372, 100], ins=1, outs=1, otypes=[""],
                 filename="simplest_view.js", parameter_enable=0, pres=WAVE)
    c(m_view, 0, view, 0); c(brain, 1, view, 0); c(view, 0, brain, 0)

    # ---- MIDI -> poly~ -> out
    mi = p.obj("midiin", 20, 520, ins=1, outs=1, otypes=["int"])
    mp = p.obj("midiparse", 20, 555, ins=1, outs=8, otypes=[""] * 7 + ["int"])
    pmn = p.obj("prepend midinote", 20, 590)
    pni = p.obj("prepend notein", 160, 590)
    poly = p.obj("poly~ simplest.voice 8 @steal 1", 20, 625, ins=1, outs=2, otypes=["signal", "signal"])
    gain = p.live("live.gain~", [20, 670, 40, 150], [866, 4, 42, 161], "Volume", "Volume", 2, 5,
                  ["signal", "signal", "", "float", "list"], mn=-70, mx=6, unit=4, initial=0.0)
    out = p.obj("plugout~ 1 2", 20, 840, ins=2, outs=0)
    c(mi, 0, mp, 0); c(mp, 0, pmn, 0); c(mp, 0, pni, 0)
    c(pmn, 0, poly, 0); c(m_bufs, 0, poly, 0); c(pni, 0, brain, 0)
    c(poly, 0, gain, 0); c(poly, 1, gain, 1)
    c(gain, 0, out, 0); c(gain, 1, out, 1)

    # ---- under the waveform: slicing setup (saved with the set)
    smode = tab([4, 110, 100, 16], "Slice By", "Slice By", ["Region", "Transient"], initial=0)
    foll = text([4, 130, 48, 16], "Follow", "Follow", "Follow", 1, initial=0)
    nsl = dial(110, 108, "Slices", "Slices", ptype=1, mn=1, mx=128, unit=0, initial=16)
    sens = dial(156, 108, "Sensitivity", "Sens", mn=0, mx=100, unit=5, initial=50.0)
    root = dial(202, 108, "Root", "Root", ptype=1, mn=0, mx=127, unit=8, initial=36)
    p.comment("Drop a sample on the waveform.\nClick a slice to edit it.\nRoot plays slice 1.",
              [1000, 1300, 130, 44], pres=[252, 110, 128, 44], fontsize=9.0,
              textcolor=[0.75, 0.77, 0.9, 0.8])
    for k, (oid, sel) in enumerate(((smode, "slicemode"), (nsl, "nslices"), (sens, "sens"), (foll, "follow"))):
        pp = p.obj("prepend " + sel, 20 + 120 * k, 960, w=110)
        c(oid, 0, pp, 0); c(pp, 0, brain, 0)

    # ---- SLICE panel (per slice; hidden from automation, values live in the brain)
    H = 2
    slicenum = numbox([520, 5, 52, 15], "S Select", "Slice", mn=1, mx=128, unit=9, units="# %d", invisible=H)
    per = [
        ("mode", tab([388, 24, 184, 16], "S Mode", "Mode", ["One Shot", "Loop", "Thru"], invisible=H)),
        ("algo", tab([388, 44, 130, 16], "S Algo", "Algo", ["Repitch", "Stretch"], invisible=H)),
        ("gate", text([522, 44, 50, 16], "S Gate", "Gate", "Gate", 1, invisible=H)),
        ("pitch", dial(388, 68, "S Pitch", "Pitch", mn=-48, mx=48, unit=7, invisible=H)),
        ("stretch", dial(434, 68, "S Stretch", "Stretch", mn=0.25, mx=4, unit=9, units="%.2fx",
                         exponent=2.3, invisible=H)),
        ("gain", dial(480, 68, "S Gain", "Gain", mn=-60, mx=12, unit=4, invisible=H)),
        ("pan", dial(526, 68, "S Pan", "Pan", mn=-50, mx=50, unit=6, invisible=H)),
        # FILTER panel
        ("cutoff", dial(588, 22, "S Cutoff", "Cutoff", mn=20, mx=20000, unit=3, exponent=3, invisible=H)),
        ("res", dial(636, 22, "S Res", "Res", mn=0, mx=100, unit=5, invisible=H)),
        ("ftype", tab([688, 22, 62, 60], "S Filter", "Filter", ["Off", "LP", "HP", "BP"], vertical=True, invisible=H)),
        # DISTORTION panel
        ("drive", dial(588, 108, "S Drive", "Drive", mn=0, mx=100, unit=5, invisible=H)),
        ("dtype", tab([636, 108, 62, 48], "S Dist", "Dist", ["Soft", "Hard", "Fold"], vertical=True, invisible=H)),
    ]
    names = [n for n, _ in per] + ["slice"]
    rt = p.obj("route " + " ".join(names), 400, 580, outs=len(names) + 1, w=700)
    c(brain, 0, rt, 0)
    for k, (name, oid) in enumerate(per):
        pp = p.obj("prepend p " + name, 400 + 60 * k, 520, w=56)
        c(oid, 0, pp, 0); c(pp, 0, brain, 0)
        ps = p.obj("prepend set", 400 + 60 * k, 620, w=56)
        c(rt, k, ps, 0); c(ps, 0, oid, 0)
    psel = p.obj("prepend select", 400, 480)
    c(slicenum, 0, psel, 0); c(psel, 0, brain, 0)
    pss = p.obj("prepend set", 400 + 60 * len(per), 620, w=56)
    c(rt, len(per), pss, 0); c(pss, 0, slicenum, 0)

    for k, (label, msgtxt, pres, ln) in enumerate([("Copy to all", "copyall", [388, 142, 62, 16], "B Copy"),
                                                   ("Reset", "resetslice", [454, 142, 54, 16], "B Reset"),
                                                   ("Reset all", "resetall", [512, 142, 60, 16], "B ResetAll")]):
        y = 700 + 30 * k
        bt = text(pres, ln, label, label, 0, invisible=H)
        tb = p.obj("t b", 1200, y, outs=1, otypes=["bang"])
        mm = p.msg(msgtxt, 1240, y)
        c(bt, 0, tb, 0); c(tb, 0, mm, 0); c(mm, 0, brain, 0)

    # ---- GLOBAL panel
    glob = [
        ("attack", dial(768, 22, "Attack", "Attack", mn=0.5, mx=200, unit=2, exponent=2, initial=1.0)),
        ("release", dial(812, 22, "Release", "Release", mn=5, mx=4000, unit=2, exponent=3, initial=60.0)),
        ("grain", dial(768, 90, "Grain", "Grain", mn=10, mx=200, unit=2, initial=60.0)),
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
    for f in ("simplest_brain.js", "simplest_view.js"):
        shutil.copy(os.path.join(SRC, f), os.path.join(DIST, f))
    print("built ->", DIST)
