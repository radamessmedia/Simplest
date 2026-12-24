{
 "patcher": {
  "fileversion": 1,
  "appversion": {
   "major": 8,
   "minor": 6,
   "revision": 5,
   "architecture": "x64",
   "modernui": 1
  },
  "classnamespace": "box",
  "rect": [
   100.0,
   100.0,
   800.0,
   420.0
  ],
  "bglocked": 0,
  "openinpresentation": 0,
  "default_fontsize": 10.0,
  "default_fontface": 0,
  "default_fontname": "Arial",
  "gridonopen": 1,
  "gridsize": [
   15.0,
   15.0
  ],
  "gridsnaponopen": 1,
  "objectsnaponopen": 1,
  "statusbarvisible": 2,
  "toolbarvisible": 1,
  "boxanimatetime": 200,
  "enablehscroll": 1,
  "enablevscroll": 1,
  "description": "",
  "digest": "",
  "tags": "",
  "style": "",
  "subpatcher_template": "",
  "assistshowspatchername": 0,
  "boxes": [
   {
    "box": {
     "id": "obj-1",
     "maxclass": "newobj",
     "numinlets": 0,
     "numoutlets": 1,
     "patching_rect": [
      20.0,
      20.0,
      40.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "in 1"
    }
   },
   {
    "box": {
     "id": "obj-2",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 3,
     "patching_rect": [
      20.0,
      55.0,
      145.0,
      22.0
     ],
     "outlettype": [
      "",
      "",
      ""
     ],
     "text": "route midinote bufs"
    }
   },
   {
    "box": {
     "id": "obj-3",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      20.0,
      90.0,
      82.0,
      22.0
     ],
     "outlettype": [
      "int",
      "int"
     ],
     "text": "unpack 0 0"
    }
   },
   {
    "box": {
     "id": "obj-4",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      20.0,
      130.0,
      47.0,
      22.0
     ],
     "outlettype": [
      "bang",
      "int"
     ],
     "text": "t b i"
    }
   },
   {
    "box": {
     "id": "obj-5",
     "maxclass": "newobj",
     "numinlets": 3,
     "numoutlets": 4,
     "patching_rect": [
      20.0,
      165.0,
      131.0,
      22.0
     ],
     "outlettype": [
      "int",
      "",
      "",
      "int"
     ],
     "text": "counter 1 1000000"
    }
   },
   {
    "box": {
     "id": "obj-6",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20.0,
      200.0,
      103.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend ptrig"
    }
   },
   {
    "box": {
     "id": "obj-7",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      120.0,
      165.0,
      103.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend pnote"
    }
   },
   {
    "box": {
     "id": "obj-8",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      230.0,
      165.0,
      96.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend pvel"
    }
   },
   {
    "box": {
     "id": "obj-9",
     "maxclass": "newobj",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      330.0,
      130.0,
      40.0,
      22.0
     ],
     "outlettype": [
      "int"
     ],
     "text": "> 0"
    }
   },
   {
    "box": {
     "id": "obj-10",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      330.0,
      165.0,
      103.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend pgate"
    }
   },
   {
    "box": {
     "id": "obj-11",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      460.0,
      60.0,
      47.0,
      22.0
     ],
     "outlettype": [
      "",
      "bang"
     ],
     "text": "t l b"
    }
   },
   {
    "box": {
     "id": "obj-12",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 5,
     "patching_rect": [
      460.0,
      90.0,
      124.0,
      22.0
     ],
     "outlettype": [
      "",
      "",
      "",
      "",
      ""
     ],
     "text": "unpack s s s s s"
    }
   },
   {
    "box": {
     "id": "obj-13",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      860.0,
      130.0,
      89.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend chk"
    }
   },
   {
    "box": {
     "id": "obj-14",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      760.0,
      130.0,
      96.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend play"
    }
   },
   {
    "box": {
     "id": "obj-15",
     "maxclass": "newobj",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      560.0,
      320.0,
      40.0,
      22.0
     ],
     "outlettype": [
      "int"
     ],
     "text": "- 1"
    }
   },
   {
    "box": {
     "id": "obj-16",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      560.0,
      355.0,
      110.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend pvoice"
    }
   },
   {
    "box": {
     "id": "obj-17",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      460.0,
      130.0,
      89.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend smp"
    }
   },
   {
    "box": {
     "id": "obj-18",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      560.0,
      130.0,
      89.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend slc"
    }
   },
   {
    "box": {
     "id": "obj-19",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      660.0,
      130.0,
      89.0,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "text": "prepend prm"
    }
   },
   {
    "box": {
     "id": "obj-20",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 3,
     "patching_rect": [
      20.0,
      260.0,
      300.0,
      22.0
     ],
     "outlettype": [
      "signal",
      "signal",
      "signal"
     ],
     "text": "gen~",
     "patcher": {
      "fileversion": 1,
      "appversion": {
       "major": 8,
       "minor": 6,
       "revision": 5,
       "architecture": "x64",
       "modernui": 1
      },
      "classnamespace": "dsp.gen",
      "rect": [
       100.0,
       100.0,
       700.0,
       600.0
      ],
      "bglocked": 0,
      "openinpresentation": 0,
      "default_fontsize": 12.0,
      "default_fontface": 0,
      "default_fontname": "Arial",
      "gridonopen": 1,
      "gridsize": [
       15.0,
       15.0
      ],
      "gridsnaponopen": 1,
      "objectsnaponopen": 1,
      "statusbarvisible": 2,
      "toolbarvisible": 1,
      "boxanimatetime": 200,
      "enablehscroll": 1,
      "enablevscroll": 1,
      "description": "",
      "digest": "",
      "tags": "",
      "style": "",
      "subpatcher_template": "",
      "assistshowspatchername": 0,
      "boxes": [
       {
        "box": {
         "id": "obj-1",
         "maxclass": "newobj",
         "text": "in 1",
         "numinlets": 0,
         "numoutlets": 1,
         "outlettype": [
          ""
         ],
         "patching_rect": [
          20.0,
          15.0,
          30.0,
          22.0
         ]
        }
       },
       {
        "box": {
         "id": "obj-2",
         "maxclass": "codebox",
         "code": "// Simplest voice: one polyphonic voice (lives inside poly~ simplest.voice)\n// Every slice reads its own settings from the \"prm\" buffer, so you can tweak\n// a slice while it is playing.\n\nBuffer smp(\"smp\");   // the sample\nBuffer slc(\"slc\");   // ch0 = slice start, ch1 = slice end (in sample frames)\nBuffer prm(\"prm\");   // per-slice params (NP per slice) + globals at index G\nBuffer play(\"play\"); // report for the displays: ch0 = position (-1 idle), ch1 = slice, ch2 = cutoff right now\nBuffer chk(\"chk\");   // choke groups: index = group (1-8, 17 = mono), value = id of the voice that owns it\n\nDelay cdl(9600);     // comb filter delay lines (20 Hz at up to 192 kHz)\nDelay cdr(9600);\n\nParam pnote(60);\nParam pvel(0);\nParam ptrig(0);\nParam pgate(0);\nParam pvoice(0);\n\nHistory h_lasttrig(-1);\nHistory h_active(0);\nHistory h_rel(0);\nHistory h_slice(0);\nHistory h_s0(0);\nHistory h_e0(0);\nHistory h_pos(0);\nHistory h_gph(0);\nHistory h_ga(0);\nHistory h_gb(0);\nHistory h_goa(0);    // how far each grain has travelled since it started (frames)\nHistory h_gob(0);\nHistory h_bcs(-1);   // Beats: where the chunk that is playing starts (-1 = none yet)\nHistory h_btk(0);    // Beats: which transient that is (Rate = Transient)\nHistory h_boff(0);   // Beats: how far into the chunk the read head is (frames)\nHistory h_bcur(0);   // Beats: read position last sample\nHistory h_bg(1);     // Beats: gain last sample\nHistory h_bpp(0);    // Beats: the previous chunk's read head, while it fades out\nHistory h_bpg(0);    // Beats: its gain when the new chunk started\nHistory h_bxf(0);    // Beats: samples left of that crossfade\n// Complex with Formant: period, samples since it was measured, samples to the next grain, last grain start,\n// next slot, level; then four grains: start, offset, phase (1 = done), phase step\nHistory h_ppr(0);\nHistory h_pcn(0);\nHistory h_pnx(0);\nHistory h_pls(-1);\nHistory h_psl(0);\nHistory h_pgn(1);\nHistory h_q0s(0);\nHistory h_q0o(0);\nHistory h_q0p(1);\nHistory h_q0i(0);\nHistory h_q1s(0);\nHistory h_q1o(0);\nHistory h_q1p(1);\nHistory h_q1i(0);\nHistory h_q2s(0);\nHistory h_q2o(0);\nHistory h_q2p(1);\nHistory h_q2i(0);\nHistory h_q3s(0);\nHistory h_q3o(0);\nHistory h_q3p(1);\nHistory h_q3i(0);\nHistory h_env(0);\nHistory h_velg(0);\nHistory h_l1(0);\nHistory h_l2(0);\nHistory h_r1(0);\nHistory h_r2(0);\nHistory h_cut(20000);\nHistory h_gain(1);\nHistory h_id(0);\nHistory h_eg(0);\nHistory h_fast(0);\nHistory h_dxl(0);\nHistory h_dyl(0);\nHistory h_dxr(0);\nHistory h_dyr(0);\nHistory h_ast(0);    // amp envelope stage: 0 attack, 1 decay, 2 sustain, 3 release\nHistory h_fenv(0);   // filter envelope value\nHistory h_fst(0);    // filter envelope stage\nHistory h_penv(0);   // pitch envelope value\nHistory h_pst(0);    // pitch envelope stage\nHistory h_fmph(0);   // FM modulator phase\nHistory h_fmn(0);    // FM noise: the random value currently held\nHistory h_aout(0);   // shaped (curved) envelope outputs\nHistory h_fout(0);\nHistory h_pout(0);\nHistory h_arl(1);    // at release start: linear level and shaped level\nHistory h_aro(0);\nHistory h_frl(1);\nHistory h_fro(0);\nHistory h_prl(1);\nHistory h_pro(0);\nHistory h_fl11(0);   // formant band states: f<band><L|R><1|2>\nHistory h_fl12(0);\nHistory h_fl21(0);\nHistory h_fl22(0);\nHistory h_fl31(0);\nHistory h_fl32(0);\nHistory h_fr11(0);\nHistory h_fr12(0);\nHistory h_fr21(0);\nHistory h_fr22(0);\nHistory h_fr31(0);\nHistory h_fr32(0);\n\n// per-slice param layout (must match simplest_brain.js):\n//  0 pitch  1 stretch  2 algo  3 mode  4 gate  5 gain  6 ftype  7 cutoff\n//  8 res    9 drive   10 dtype 11 pan  12 grain 13 spray 14 speed\n// 15 choke group (0 = none, 1-8)   16 start offset (frames from the slice marker)   17 MIDI note (used by the js)\n// 18 dist shape (0-100)   19 dist bias (-100..100)   20 dist mix (0-100)\n// 21-24 amp A/D/S/R (ms, sustain 0-1)   25-28 filter A/D/S/R   29 filter env amount (%)\n// 30-33 pitch A/D/S/R   34 pitch env amount (semitones)\n// 35 FM wave (0 sine, 1 tri, 2 saw, 3 square, 4 noise)   36 FM pitch (st)   37 FM fine (cents)   38 FM amount (%)\n// 39-41 amp curve A/D/R   42-44 filter curve A/D/R   45-47 pitch curve A/D/R   (-100..100, + bulges up)\n// 48 filter keytrack (%, -300..300): how much the cutoff follows the played key (from Root) + the slice's Pitch\n// 49 Beats rate (0 transients, 1..6 = 1/32 1/16 1/8 1/4 1/2 Bar)   50 Beats loop (0 Once, 1 Fwd, 2 B&F)\n// After the globals: G + 16 = number of transients, G + 17.. = their positions in frames (sorted).\nNP = 52;\nG = 6656;\ndummy = in1 * 0;\n\n// ---------- pull state into locals\nlasttrig = h_lasttrig;\nactive = h_active;\nrel = h_rel;\nslice = h_slice;\ns0 = h_s0;\ne0 = h_e0;\npos = h_pos;\ngph = h_gph;\nppr = h_ppr;\npcn = h_pcn;\npnx = h_pnx;\npls = h_pls;\npsl = h_psl;\npgn = h_pgn;\nq0s = h_q0s;\nq0o = h_q0o;\nq0p = h_q0p;\nq0i = h_q0i;\nq1s = h_q1s;\nq1o = h_q1o;\nq1p = h_q1p;\nq1i = h_q1i;\nq2s = h_q2s;\nq2o = h_q2o;\nq2p = h_q2p;\nq2i = h_q2i;\nq3s = h_q3s;\nq3o = h_q3o;\nq3p = h_q3p;\nq3i = h_q3i;\nga = h_ga;\ngb = h_gb;\ngoa = h_goa;\ngob = h_gob;\nbcs = h_bcs; btk = h_btk; boff = h_boff; bcur = h_bcur; bg = h_bg; bpp = h_bpp; bpg = h_bpg; bxf = h_bxf;\nenv = h_env;\nvelg = h_velg;\nl1 = h_l1;\nl2 = h_l2;\nr1 = h_r1;\nr2 = h_r2;\ncsm = h_cut;\ngsm = h_gain;\nid = h_id;\neg = h_eg;\nfast = h_fast;\nast = h_ast;\nfenv = h_fenv;\nfst = h_fst;\npenv = h_penv;\npst = h_pst;\nfmph = h_fmph;\nfmn = h_fmn;\naout = h_aout; fout = h_fout; pout = h_pout;\narl = h_arl; aro = h_aro; frl = h_frl; fro = h_fro; prl = h_prl; pro = h_pro;\n\nsl = 0;\nst = 0;\nen = 0;\nsoff = 0;\nfresh = 0;\n\n// ---------- globals\nbsr = peek(prm, G, 0);\nsrr = (bsr > 0) ? bsr / samplerate : 1;\nnsl = peek(prm, G + 1, 0);\nmono = peek(prm, G + 5, 0);\nblen = dim(smp);\nrch = (channels(smp) > 1) ? 1 : 0;   // right channel (mono files use ch 0)\n\n// ---------- note events (ptrig changes on every MIDI note message)\nif (ptrig != lasttrig) {\n\tlasttrig = ptrig;\n\tif (pvel > 0) {\n\t\tsl = floor(pnote + 0.5);   // the patch maps MIDI notes to slice numbers before poly~\n\t\tif (sl >= 0 && sl < nsl) {\n\t\t\tst = peek(slc, sl, 0);\n\t\t\ten = peek(slc, sl, 1);\n\t\t\tsoff = clamp(peek(prm, sl * NP + 16, 0), 0, max(en - st - 64, 0));\n\t\t\tst = st + soff;\n\t\t\tif (en > st) {\n\t\t\t\tslice = sl;\n\t\t\t\ts0 = st;\n\t\t\t\te0 = en;\n\t\t\t\tpos = st;\n\t\t\t\tgph = 0;\n\t\t\t\tga = st;\n\t\t\t\tgb = st;\n\t\t\t\tgoa = 0;\n\t\t\t\tgob = 0;\n\t\t\t\tbcs = -1;\n\t\t\t\tbtk = 0;\n\t\t\t\tboff = 0;\n\t\t\t\tbcur = st;\n\t\t\t\tbg = 0;\n\t\t\t\tbxf = 0;\n\t\t\t\tenv = 0;\n\t\t\t\trel = 0;\n\t\t\t\tactive = 1;\n\t\t\t\tvsens = clamp(peek(prm, G + 3, 0), 0, 1);     // Velocity knob: 0 = always full level, 1 = fully sensitive\n\t\t\t\tvelg = 1 - vsens + vsens * pvel / 127;\n\t\t\t\tl1 = 0;\n\t\t\t\tl2 = 0;\n\t\t\t\tr1 = 0;\n\t\t\t\tr2 = 0;\n\t\t\t\tfresh = 1;\n\t\t\t\tfast = 0;\n\t\t\t\tast = 0;\n\t\t\t\tfenv = 0;\n\t\t\t\tfst = 0;\n\t\t\t\tpenv = 0;\n\t\t\t\tpst = 0;\n\t\t\t\tfmph = 0;\n\t\t\t\taout = 0;\n\t\t\t\tfout = 0;\n\t\t\t\tpout = 0;\n\t\t\t\t// choke: claim the group; any other voice in it fades out\n\t\t\t\tid = ptrig * 16 + pvoice + 1;\n\t\t\t\teg = (mono > 0.5) ? 17 : floor(peek(prm, sl * NP + 15, 0) + 0.5);\n\t\t\t\tif (eg > 0) {\n\t\t\t\t\tpoke(chk, id, eg, 0);\n\t\t\t\t}\n\t\t\t}\n\t\t}\n\t}\n}\n\n// ---------- an idle voice does nothing more\n// Everything from here to the output is the voice's real work: about 55 parameter reads, the envelopes, the\n// warp engines, FM, the filter and the distortion. It used to run on every sample in all 8 voices, playing or\n// not. Now it only runs while this voice is sounding; an idle voice just watches for its next note (above).\n// The values used after the block are given their idle values first (gen~ only knows a variable inside the\n// block where it first appears).\nL = 0;\nR = 0;\namp = 0;\npl = 1;\npr = 1;\nfcrep = 0;\nftype = 0;\nfc = 1000;\nreso = 0;\nfcb = 1000;\nefade = 1;\npanv = 0;\n// A note starting on a voice that was idle starts clean: the distortion's DC blocker and the formant filters\n// used to drain while the voice idled; they no longer run then, so they are cleared here instead.\ncold = (fresh > 0.5 && h_active < 0.5) ? 1 : 0;\nif (active > 0.5) {\n// ---------- per-slice parameters\nb = slice * NP;\npitch = peek(prm, b, 0);\nstretch = clamp(peek(prm, b + 1, 0), 0.05, 16);\nalgo = peek(prm, b + 2, 0);\nmode = floor(peek(prm, b + 3, 0) + 0.5);\ngatem = peek(prm, b + 4, 0);\ngaindb = peek(prm, b + 5, 0);\nftype = floor(peek(prm, b + 6, 0) + 0.5);\ncutoff = clamp(peek(prm, b + 7, 0), 20, samplerate * 0.45);\nreso = clamp(peek(prm, b + 8, 0) * 0.01, 0, 1);\ndrive = clamp(peek(prm, b + 9, 0) * 0.01, 0, 1);\ndtype = floor(peek(prm, b + 10, 0) + 0.5);\ndshape = clamp(peek(prm, b + 18, 0) * 0.01, 0, 1);\ndbias = clamp(peek(prm, b + 19, 0) * 0.01, -1, 1);\ndmix = clamp(peek(prm, b + 20, 0) * 0.01, 0, 1);\npanv = clamp(peek(prm, b + 11, 0) * 0.02, -1, 1);\ngrainms = clamp(peek(prm, b + 12, 0), 10, 400);\nfpres = clamp(peek(prm, b + 51, 0) * 0.01, 0, 1);   // Complex: Formant (0 = formants move with the pitch, 1 = they stay)\nsprayms = clamp(peek(prm, b + 13, 0), 0, 500);\nspeed = clamp(peek(prm, b + 14, 0) * 0.01, -4, 4);\nattms = max(peek(prm, b + 21, 0), 0.5);       // envelopes: per slice\ndecms = max(peek(prm, b + 22, 0), 1);\nsusl = clamp(peek(prm, b + 23, 0), 0, 1);\nrelms = max(peek(prm, b + 24, 0), 5);\nfatt = max(peek(prm, b + 25, 0), 0.5);\nfdec = max(peek(prm, b + 26, 0), 1);\nfsus = clamp(peek(prm, b + 27, 0), 0, 1);\nfrel = max(peek(prm, b + 28, 0), 5);\nfamt = clamp(peek(prm, b + 29, 0) * 0.01, -1, 1);   // filter envelope amount: +-100% = +-6 octaves\npatt = max(peek(prm, b + 30, 0), 0.5);\npdec = max(peek(prm, b + 31, 0), 1);\npsus = clamp(peek(prm, b + 32, 0), 0, 1);\nprel = max(peek(prm, b + 33, 0), 5);\npamt = clamp(peek(prm, b + 34, 0), -48, 48);        // pitch envelope amount in semitones\nfkey = clamp(peek(prm, b + 48, 0) * 0.01, -3, 3);\nfmwave = floor(peek(prm, b + 35, 0) + 0.5);\nfmst = clamp(peek(prm, b + 36, 0), -48, 48) + clamp(peek(prm, b + 37, 0), -100, 100) * 0.01;\nfmamt = clamp(peek(prm, b + 38, 0) * 0.01, 0, 1);\n// envelope curves: k = bend strength (+-6). Rising segments use -k, falling use +k, so + always bulges up.\nkaa = clamp(peek(prm, b + 39, 0), -100, 100) * 0.06;\nkad = clamp(peek(prm, b + 40, 0), -100, 100) * 0.06;\nkar = clamp(peek(prm, b + 41, 0), -100, 100) * 0.06;\nkfa = clamp(peek(prm, b + 42, 0), -100, 100) * 0.06;\nkfd = clamp(peek(prm, b + 43, 0), -100, 100) * 0.06;\nkfr = clamp(peek(prm, b + 44, 0), -100, 100) * 0.06;\nkpa = clamp(peek(prm, b + 45, 0), -100, 100) * 0.06;\nkpd = clamp(peek(prm, b + 46, 0), -100, 100) * 0.06;\nkpr = clamp(peek(prm, b + 47, 0), -100, 100) * 0.06;\n\n// Warp mode (the Warp menu): 0 Off, 1 Beats, 2 Texture, 3 Re-Pitch, 4 Complex.\n// In every mode but Off the slice's length is  Stretch knob x (sample tempo / Live tempo)  of the original,\n// so slices stay in time with the set. The brain keeps that tempo ratio at G + 4 (1 = no tempo change).\nwmode = floor(algo + 0.5);\nwarp = peek(prm, G + 4, 0);\nwarp = (warp > 0.01) ? clamp(warp, 0.05, 20) : 1;\ntstr = (wmode > 0) ? clamp(stretch * warp, 0.02, 64) : 1;          // total time factor\ngranular = (wmode == 2 || wmode == 4) ? 1 : 0;                     // Texture and Complex use grains\nspd = granular ? speed : 1;          // bipolar speed only applies in the grain modes\nrev = (spd < 0) ? 1 : 0;\nfrozen = (granular && abs(spd) < 0.001) ? 1 : 0;\n\n// mode: 0 = one shot, 1 = loop, 2 = thru (plays on to the end, or the start when reversed)\nhi = (mode == 2 && rev == 0) ? blen : e0;\nlo = (mode == 2 && rev == 1) ? 0 : s0;\n\nif (fresh > 0.5) {\n\tif (rev > 0.5) {\n\t\tpos = e0 - 1;\n\t\tga = pos;\n\t\tgb = pos;\n\t}\n}\n\ngtarget = (gaindb <= -59.5) ? 0 : dbtoa(gaindb);\nif (fresh > 0.5) {\n\tgsm = gtarget;\n\tcsm = cutoff;\n}\ngsm = mix(gsm, gtarget, 0.002);\ncsm = mix(csm, cutoff, 0.002);\n\n// ---------- release: loop and frozen grains always release on note-off, others only if Gate is on\nif (active > 0.5 && rel < 0.5 && pgate < 0.5 && (mode == 1 || gatem > 0.5 || frozen > 0.5)) {\n\trel = 1;\n}\n\n// ---------- choked by a newer voice in the same group (or mono)\nif (active > 0.5 && eg > 0 && fresh < 0.5) {\n\tif (peek(chk, eg, 0) != id) {\n\t\trel = 1;\n\t\tfast = 1;\n\t}\n}\n\n// ---------- envelopes (ADSR). Amp: attack, decay, sustain, release. Filter: same, modulates cutoff.\nif (rel > 0.5) {\n\tif (ast < 2.5) { arl = max(env, 0.000001); aro = aout; }   // remember where the release starts\n\tif (fst < 2.5) { frl = max(fenv, 0.000001); fro = fout; }\n\tif (pst < 2.5) { prl = max(penv, 0.000001); pro = pout; }\n\tast = 3;\n\tfst = 3;\n\tpst = 3;\n}\nif (ast < 0.5) {\n\tenv = env + 1 / (attms * 0.001 * samplerate);\n\tif (env >= 1) {\n\t\tenv = 1;\n\t\tast = 1;\n\t}\n} else if (ast < 1.5) {\n\tenv = env - (1 - susl) / (decms * 0.001 * samplerate);\n\tif (env <= susl) {\n\t\tenv = susl;\n\t\tast = 2;\n\t}\n} else if (ast < 2.5) {\n\tenv = susl;\n} else {\n\tenv = env - arl / (((fast > 0.5) ? 4 : relms) * 0.001 * samplerate);   // arl = level at release start\n}\nif (ast > 2.5 && env <= 0) {\n\tenv = 0;\n\tactive = 0;\n}\nif (ast > 1.5 && ast < 2.5 && susl < 0.0001) {\n\tactive = 0;                                  // decayed to silence: free the voice\n}\n\nif (fst < 0.5) {\n\tfenv = fenv + 1 / (fatt * 0.001 * samplerate);\n\tif (fenv >= 1) {\n\t\tfenv = 1;\n\t\tfst = 1;\n\t}\n} else if (fst < 1.5) {\n\tfenv = fenv - (1 - fsus) / (fdec * 0.001 * samplerate);\n\tif (fenv <= fsus) {\n\t\tfenv = fsus;\n\t\tfst = 2;\n\t}\n} else if (fst < 2.5) {\n\tfenv = fsus;\n} else {\n\tfenv = max(fenv - frl / (frel * 0.001 * samplerate), 0);\n}\n\nif (pst < 0.5) {\n\tpenv = penv + 1 / (patt * 0.001 * samplerate);\n\tif (penv >= 1) {\n\t\tpenv = 1;\n\t\tpst = 1;\n\t}\n} else if (pst < 1.5) {\n\tpenv = penv - (1 - psus) / (pdec * 0.001 * samplerate);\n\tif (penv <= psus) {\n\t\tpenv = psus;\n\t\tpst = 2;\n\t}\n} else if (pst < 2.5) {\n\tpenv = psus;\n} else {\n\tpenv = max(penv - prl / (prel * 0.001 * samplerate), 0);\n}\n\n// shaped output of the linear envelope env\nif (ast < 0.5) {\n\taout = ((abs(-kaa) < 0.01) ? (clamp(env, 0, 1)) : ((exp(-kaa * (clamp(env, 0, 1))) - 1) / (exp(-kaa) - 1)));\n} else if (ast < 1.5) {\n\taout = 1 - (1 - susl) * ((abs(kad) < 0.01) ? (clamp((1 - env) / max(1 - susl, 0.000001), 0, 1)) : ((exp(kad * (clamp((1 - env) / max(1 - susl, 0.000001), 0, 1))) - 1) / (exp(kad) - 1)));\n} else if (ast < 2.5) {\n\taout = susl;\n} else {\n\taout = aro * (1 - ((abs(kar) < 0.01) ? (clamp(1 - env / arl, 0, 1)) : ((exp(kar * (clamp(1 - env / arl, 0, 1))) - 1) / (exp(kar) - 1))));\n}\n// shaped output of the linear envelope fenv\nif (fst < 0.5) {\n\tfout = ((abs(-kfa) < 0.01) ? (clamp(fenv, 0, 1)) : ((exp(-kfa * (clamp(fenv, 0, 1))) - 1) / (exp(-kfa) - 1)));\n} else if (fst < 1.5) {\n\tfout = 1 - (1 - fsus) * ((abs(kfd) < 0.01) ? (clamp((1 - fenv) / max(1 - fsus, 0.000001), 0, 1)) : ((exp(kfd * (clamp((1 - fenv) / max(1 - fsus, 0.000001), 0, 1))) - 1) / (exp(kfd) - 1)));\n} else if (fst < 2.5) {\n\tfout = fsus;\n} else {\n\tfout = fro * (1 - ((abs(kfr) < 0.01) ? (clamp(1 - fenv / frl, 0, 1)) : ((exp(kfr * (clamp(1 - fenv / frl, 0, 1))) - 1) / (exp(kfr) - 1))));\n}\n// shaped output of the linear envelope penv\nif (pst < 0.5) {\n\tpout = ((abs(-kpa) < 0.01) ? (clamp(penv, 0, 1)) : ((exp(-kpa * (clamp(penv, 0, 1))) - 1) / (exp(-kpa) - 1)));\n} else if (pst < 1.5) {\n\tpout = 1 - (1 - psus) * ((abs(kpd) < 0.01) ? (clamp((1 - penv) / max(1 - psus, 0.000001), 0, 1)) : ((exp(kpd * (clamp((1 - penv) / max(1 - psus, 0.000001), 0, 1))) - 1) / (exp(kpd) - 1)));\n} else if (pst < 2.5) {\n\tpout = psus;\n} else {\n\tpout = pro * (1 - ((abs(kpr) < 0.01) ? (clamp(1 - penv / prl, 0, 1)) : ((exp(kpr * (clamp(1 - penv / prl, 0, 1))) - 1) / (exp(kpr) - 1))));\n}\n\n// ---------- playback\nL = 0;\nR = 0;\nefade = 1;\nadv = 0;\nremain = 1000000;\nif (active > 0.5) {\n\tratio = pow(2, (pitch + pamt * pout) / 12);     // pitch + pitch envelope\n\t// FM: a modulator (tracking the slice's pitch, from C3) wobbles the playback rate at audio rate.\n\t// Amount 100% = +-2 octaves of deviation.\n\tfmmul = 1;\n\tif (fmamt > 0.0005) {\n\t\tfmfreq = 261.6256 * pow(2, (pitch + pamt * pout + fmst) / 12);\n\t\tfmraw = fmph + fmfreq / samplerate;\n\t\tif (fmraw >= 1) {\n\t\t\tfmn = noise();                                        // Noise: a new random value once per cycle,\n\t\t}                                                         // so Pitch / Fine set how fast it changes\n\t\tfmph = wrap(fmraw, 0, 1);\n\t\tfmo = sin(2 * pi * fmph);\n\t\tif (fmwave > 0.5 && fmwave < 1.5) {\n\t\t\tfmo = 1 - 4 * abs(fmph - 0.5);\n\t\t} else if (fmwave > 1.5 && fmwave < 2.5) {\n\t\t\tfmo = 2 * fmph - 1;\n\t\t} else if (fmwave > 2.5 && fmwave < 3.5) {\n\t\t\tfmo = (fmph < 0.5) ? 1 : -1;\n\t\t} else if (fmwave > 3.5) {\n\t\t\tfmo = fmn;\n\t\t}\n\t\t// Bending pitch up and down by equal intervals speeds playback up more than it slows it down, which\n\t\t// would raise the overall pitch. Divide by the wave's average speed-up so the average rate stays 1.\n\t\tfmx = fmamt * 2 * 0.693147;                               // peak deviation as a natural log\n\t\tfmavg = 1 + fmx * fmx * 0.25 + fmx * fmx * fmx * fmx / 64 + fmx * fmx * fmx * fmx * fmx * fmx / 2304;   // sine (Bessel I0)\n\t\tif ((fmwave > 0.5 && fmwave < 2.5) || fmwave > 3.5) {\n\t\t\tfmavg = (exp(fmx) - exp(0 - fmx)) / (2 * fmx);        // tri, saw, noise (evenly spread values)\n\t\t} else if (fmwave > 2.5) {\n\t\t\tfmavg = (exp(fmx) + exp(0 - fmx)) * 0.5;              // square\n\t\t}\n\t\tfmmul = pow(2, fmo * fmamt * 2) / fmavg;\n\t}\n\tif (wmode == 1) {\n\t\t// Beats: the slice is cut into chunks, either on a note grid of the sample's tempo (Rate) or at its\n\t\t// transients. Each chunk plays at its own pitch and speed; only the time from one chunk's start to the\n\t\t// next is stretched. A chunk cut short by the next one fades out over 3 ms under it. A chunk that runs\n\t\t// out of material before the next one is due either fades out and leaves a gap (Once), or keeps its\n\t\t// second half going: jumping back to the middle (Fwd) or running back and forth (B&F).\n\t\t// At the sample's own tempo the slice comes out unchanged.\n\t\tadv = srr / tstr;                                  // how fast we move through the slice\n\t\tbrate = srr * ratio * fmmul;                       // how fast each chunk itself plays\n\t\txfn = 0.003 * samplerate;\n\t\tbrm = floor(peek(prm, b + 49, 0) + 0.5);           // Rate: 0 = transients, 1..6 = 1/32 1/16 1/8 1/4 1/2 Bar\n\t\tblp = floor(peek(prm, b + 50, 0) + 0.5);           // Loop: 0 Once, 1 Fwd, 2 B&F\n\t\teend = (mode == 2) ? blen : e0;                    // where the last chunk ends\n\t\t// (cs and cl are set in both branches below and used after them. gen~ only knows a variable inside the\n\t\t// block where it first appears, so they have to appear here first, or the code does not compile.)\n\t\tcs = s0;                                           // chunk start\n\t\tcl = 64;                                           // chunk length\n\t\tif (brm > 0.5) {\n\t\t\tchf = peek(prm, G + 6, 0);                     // one sixteenth note, in frames\n\t\t\tchf = ((chf > 32) ? chf : 0.125 * bsr) * pow(2, brm - 2);\n\t\t\tcs = s0 + floor((pos - s0) / chf) * chf;\n\t\t\tcl = chf;\n\t\t} else {\n\t\t\t// transients (found by the brain, sorted, listed after the globals): the chunk is from the last\n\t\t\t// one at or before the read head to the next one\n\t\t\ttn = peek(prm, G + 16, 0);\n\t\t\tbtk = clamp(btk, 0, max(tn - 1, 0));\n\t\t\tif (peek(prm, G + 17 + btk, 0) > pos) {\n\t\t\t\tbtk = 0;\n\t\t\t}\n\t\t\twhile (btk + 1 < tn && peek(prm, G + 18 + btk, 0) <= pos) {\n\t\t\t\tbtk = btk + 1;\n\t\t\t}\n\t\t\tcs = s0;\n\t\t\tce = eend;\n\t\t\tif (tn > 0.5) {\n\t\t\t\tif (peek(prm, G + 17 + btk, 0) > pos) {\n\t\t\t\t\tce = min(peek(prm, G + 17 + btk, 0), eend);          // before the first transient\n\t\t\t\t} else {\n\t\t\t\t\tcs = max(peek(prm, G + 17 + btk, 0), s0);\n\t\t\t\t\tce = (btk + 1 < tn) ? min(peek(prm, G + 18 + btk, 0), eend) : eend;\n\t\t\t\t}\n\t\t\t}\n\t\t\tcl = max(ce - cs, 64);\n\t\t}\n\t\tif (cs != bcs) {\n\t\t\tbpp = bcur + brate;                            // where the outgoing chunk's read head is now\n\t\t\tbpg = bg;\n\t\t\tbcs = cs;\n\t\t\tboff = pos - cs;                               // start exactly where the slice is (a fraction of a frame in)\n\t\t\t// The new chunk starts at full level straight away, so a drum hit keeps its attack; the outgoing\n\t\t\t// chunk fades out underneath it. If both are at the same place (the sample's own tempo) there is\n\t\t\t// nothing to fade: the audio simply carries on.\n\t\t\tbxf = (abs(bpp - pos) < 1.5) ? 0 : xfn;\n\t\t}\n\t\t// boff = how far this chunk has played. Up to the chunk's length that is simply the place in it;\n\t\t// beyond, it depends on Loop.\n\t\thl = cl * 0.5;\n\t\tbfl = min(0.004 * bsr, cl * 0.25);\n\t\tbout = (brate > adv * 1.0005) ? 1 : 0;             // will the chunk run out before the next one?\n\t\tbg = 1;\n\t\tbo = boff;\n\t\tif (boff <= cl) {\n\t\t\tif (bout > 0.5 && blp != 2) {\n\t\t\t\tbg = clamp((cl - boff) / bfl, 0, 1);       // Once: fade to the gap. Fwd: fade into the jump back\n\t\t\t}\n\t\t} else if (blp < 0.5) {\n\t\t\tbo = cl;\n\t\t\tbg = 0;\n\t\t} else if (blp < 1.5) {\n\t\t\tbph = wrap(boff - cl, 0, hl);                  // Fwd: round the second half, with a short dip at the join\n\t\t\tbo = hl + bph;\n\t\t\tbg = clamp(min(bph, hl - bph) / bfl, 0, 1);\n\t\t} else {\n\t\t\tbph = wrap(boff - cl, 0, cl);                  // B&F: back to the middle, then forward again\n\t\t\tbo = (bph < hl) ? cl - bph : bph;\n\t\t}\n\t\tbcur = cs + bo;\n\t\tif (mode == 1) {\n\t\t\tbcur = wrap(bcur, s0, e0);\n\t\t} else {\n\t\t\tbg = (bcur >= lo && bcur < hi) ? bg : 0;\n\t\t}\n\t\ti0 = floor(bcur);\n\t\tfr = bcur - i0;\n\t\tL = mix(peek(smp, i0, 0), peek(smp, i0 + 1, 0), fr) * bg;\n\t\tR = mix(peek(smp, i0, rch), peek(smp, i0 + 1, rch), fr) * bg;\n\t\tif (bxf > 0) {\n\t\t\two = bpg * bxf / xfn;\n\t\t\ti1 = floor(bpp);\n\t\t\tfq = bpp - i1;\n\t\t\tL = L + mix(peek(smp, i1, 0), peek(smp, i1 + 1, 0), fq) * wo;\n\t\t\tR = R + mix(peek(smp, i1, rch), peek(smp, i1 + 1, rch), fq) * wo;\n\t\t\tbpp = bpp + brate;\n\t\t\tbxf = max(bxf - 1, 0);\n\t\t}\n\t\tboff = boff + brate;\n\t} else if (granular < 0.5) {\n\t\t// Off: pitch changes speed (classic sampler). Re-Pitch: the same, with the speed also following the tempo.\n\t\tadv = srr * ratio * fmmul / tstr;\n\t\ti0 = floor(pos);\n\t\tfr = pos - i0;\n\t\tL = mix(peek(smp, i0, 0), peek(smp, i0 + 1, 0), fr);\n\t\tR = mix(peek(smp, i0, rch), peek(smp, i0 + 1, rch), fr);\n\t} else if (wmode == 4 && fpres > 0.005) {\n\t\t// Complex with Formant: pitch-synchronous grains. Each grain is two periods of the sound, cut on the\n\t\t// sound's own period so successive grains line up. HOW OFTEN a grain starts sets the pitch; HOW FAST a\n\t\t// grain is read sets the formants (the vowel / body of the sound). Formant 100%: grains are read at\n\t\t// the original speed, so the formants stay put while the pitch moves. Lower settings read them part of\n\t\t// the way towards the new pitch. (Formant 0% uses the ordinary Complex engine below.)\n\t\t// Made for pitched, single-voice material (vocals, basses, leads); on drums or chords the period is\n\t\t// not well defined and it sounds rougher than plain Complex.\n\t\tadv = srr * spd / tstr;\n\t\tif (fresh > 0.5) {\n\t\t\tpnx = 0;\n\t\t\tpcn = 1000000;\n\t\t\tppr = bsr * 0.008;\n\t\t\tpls = -1;\n\t\t\tpsl = 0;\n\t\t\tpgn = 1;\n\t\t\tq0p = 1;\n\t\t\tq1p = 1;\n\t\t\tq2p = 1;\n\t\t\tq3p = 1;\n\t\t}\n\t\tfcr = srr * pow(ratio, 1 - fpres) * fmmul;             // how fast a grain is read\n\t\tfpr = srr * ratio * fmmul;                             // the pitch to make\n\t\tpcn = pcn + 1;\n\t\tpnx = pnx - 1;\n\t\tif (pnx <= 0) {\n\t\t\tif (pcn >= 0.012 * samplerate) {\n\t\t\t\t// measure the period at the read head (70 - 500 Hz): the lag at which the sound best matches\n\t\t\t\t// itself, leaning towards the shorter lag so it does not land an octave low\n\t\t\t\tpcn = 0;\n\t\t\t\t// (these names start with z on purpose: gen~ has built-in constants such as  phi  and  e  that a\n\t\t\t\t// variable must not be named after, or the code does not compile and the device is silent)\n\t\t\t\tzh = max(1, floor(bsr / 11025)) * 2;\n\t\t\t\tzlo = floor(bsr / 500);\n\t\t\t\tzhi = floor(bsr / 70);\n\t\t\t\tpb0 = floor(pos);\n\t\t\t\tpbest = zlo;\n\t\t\t\tpmin = 1000000;\n\t\t\t\tzl = zlo;\n\t\t\t\twhile (zl <= zhi) {\n\t\t\t\t\tzs = 0;\n\t\t\t\t\tze = 0.000001;\n\t\t\t\t\tzk = 0;\n\t\t\t\t\twhile (zk < 64) {\n\t\t\t\t\t\tzx = peek(smp, pb0 + zk * zh, 0);\n\t\t\t\t\t\tzy = peek(smp, pb0 + zl + zk * zh, 0);\n\t\t\t\t\t\tzs = zs + abs(zx - zy);\n\t\t\t\t\t\tze = ze + abs(zx) + abs(zy);\n\t\t\t\t\t\tzk = zk + 1;\n\t\t\t\t\t}\n\t\t\t\t\tzd = zs / ze + 0.06 * zl / zhi;\n\t\t\t\t\tif (zd < pmin) {\n\t\t\t\t\t\tpmin = zd;\n\t\t\t\t\t\tpbest = zl;\n\t\t\t\t\t}\n\t\t\t\t\tzl = zl + zh * 0.5;\n\t\t\t\t}\n\t\t\t\tpmid = pbest;\n\t\t\t\tzl = max(pmid - zh * 0.5 + 1, zlo);\n\t\t\t\tzend = pmid + zh * 0.5 - 1;\n\t\t\t\twhile (zl <= zend) {\n\t\t\t\t\tzs = 0;\n\t\t\t\t\tze = 0.000001;\n\t\t\t\t\tzk = 0;\n\t\t\t\t\twhile (zk < 64) {\n\t\t\t\t\t\tzx = peek(smp, pb0 + zk * zh, 0);\n\t\t\t\t\t\tzy = peek(smp, pb0 + zl + zk * zh, 0);\n\t\t\t\t\t\tzs = zs + abs(zx - zy);\n\t\t\t\t\t\tze = ze + abs(zx) + abs(zy);\n\t\t\t\t\t\tzk = zk + 1;\n\t\t\t\t\t}\n\t\t\t\t\tzd = zs / ze + 0.06 * zl / zhi;\n\t\t\t\t\tif (zd < pmin) {\n\t\t\t\t\t\tpmin = zd;\n\t\t\t\t\t\tpbest = zl;\n\t\t\t\t\t}\n\t\t\t\t\tzl = zl + 1;\n\t\t\t\t}\n\t\t\t\tif (pmin < 0.55) {\n\t\t\t\t\tppr = pbest;                               // clearly periodic: use it. Otherwise keep the last one.\n\t\t\t\t}\n\t\t\t}\n\t\t\t// the new grain starts at the read head, moved to a whole number of periods from the last grain\n\t\t\tzst = pos;\n\t\t\tif (pls >= 0) {\n\t\t\t\tzst = pls + floor((pos - pls) / ppr + 0.5) * ppr;\n\t\t\t}\n\t\t\tzst = (mode == 1) ? wrap(zst, s0, e0) : clamp(zst, lo, hi);\n\t\t\tpls = zst;\n\t\t\tzlg = max(2 * ppr / max(fcr, 0.01), 16);           // grain length: two periods, in output samples\n\t\t\tzsp = max(max(ppr / max(fpr, 0.01), zlg * 0.25), 8);   // time to the next grain: one period at the new pitch\n\t\t\tpgn = min(1, 2 * zsp / zlg);                       // more than two grains overlapping: keep the level\n\t\t\tif (psl < 0.5) {\n\t\t\t\tq0s = zst;\n\t\t\t\tq0o = 0;\n\t\t\t\tq0p = 0;\n\t\t\t\tq0i = 1 / zlg;\n\t\t\t} else if (psl < 1.5) {\n\t\t\t\tq1s = zst;\n\t\t\t\tq1o = 0;\n\t\t\t\tq1p = 0;\n\t\t\t\tq1i = 1 / zlg;\n\t\t\t} else if (psl < 2.5) {\n\t\t\t\tq2s = zst;\n\t\t\t\tq2o = 0;\n\t\t\t\tq2p = 0;\n\t\t\t\tq2i = 1 / zlg;\n\t\t\t} else {\n\t\t\t\tq3s = zst;\n\t\t\t\tq3o = 0;\n\t\t\t\tq3p = 0;\n\t\t\t\tq3i = 1 / zlg;\n\t\t\t}\n\t\t\tpsl = (psl > 2.5) ? 0 : psl + 1;\n\t\t\tpnx = pnx + zsp;\n\t\t}\n\t\tif (q0p < 1) {\n\t\t\tzw = sin(pi * q0p);\n\t\t\tzw = zw * zw;\n\t\t\tzp = q0s + q0o;\n\t\t\tif (mode == 1) {\n\t\t\t\tzp = wrap(zp, s0, e0);\n\t\t\t} else {\n\t\t\t\tzw = (zp >= lo && zp < hi) ? zw : 0;\n\t\t\t}\n\t\t\tzi = floor(zp);\n\t\t\tzf = zp - zi;\n\t\t\tL = L + mix(peek(smp, zi, 0), peek(smp, zi + 1, 0), zf) * zw;\n\t\t\tR = R + mix(peek(smp, zi, rch), peek(smp, zi + 1, rch), zf) * zw;\n\t\t\tq0o = q0o + fcr;\n\t\t\tq0p = q0p + q0i;\n\t\t}\n\t\tif (q1p < 1) {\n\t\t\tzw = sin(pi * q1p);\n\t\t\tzw = zw * zw;\n\t\t\tzp = q1s + q1o;\n\t\t\tif (mode == 1) {\n\t\t\t\tzp = wrap(zp, s0, e0);\n\t\t\t} else {\n\t\t\t\tzw = (zp >= lo && zp < hi) ? zw : 0;\n\t\t\t}\n\t\t\tzi = floor(zp);\n\t\t\tzf = zp - zi;\n\t\t\tL = L + mix(peek(smp, zi, 0), peek(smp, zi + 1, 0), zf) * zw;\n\t\t\tR = R + mix(peek(smp, zi, rch), peek(smp, zi + 1, rch), zf) * zw;\n\t\t\tq1o = q1o + fcr;\n\t\t\tq1p = q1p + q1i;\n\t\t}\n\t\tif (q2p < 1) {\n\t\t\tzw = sin(pi * q2p);\n\t\t\tzw = zw * zw;\n\t\t\tzp = q2s + q2o;\n\t\t\tif (mode == 1) {\n\t\t\t\tzp = wrap(zp, s0, e0);\n\t\t\t} else {\n\t\t\t\tzw = (zp >= lo && zp < hi) ? zw : 0;\n\t\t\t}\n\t\t\tzi = floor(zp);\n\t\t\tzf = zp - zi;\n\t\t\tL = L + mix(peek(smp, zi, 0), peek(smp, zi + 1, 0), zf) * zw;\n\t\t\tR = R + mix(peek(smp, zi, rch), peek(smp, zi + 1, rch), zf) * zw;\n\t\t\tq2o = q2o + fcr;\n\t\t\tq2p = q2p + q2i;\n\t\t}\n\t\tif (q3p < 1) {\n\t\t\tzw = sin(pi * q3p);\n\t\t\tzw = zw * zw;\n\t\t\tzp = q3s + q3o;\n\t\t\tif (mode == 1) {\n\t\t\t\tzp = wrap(zp, s0, e0);\n\t\t\t} else {\n\t\t\t\tzw = (zp >= lo && zp < hi) ? zw : 0;\n\t\t\t}\n\t\t\tzi = floor(zp);\n\t\t\tzf = zp - zi;\n\t\t\tL = L + mix(peek(smp, zi, 0), peek(smp, zi + 1, 0), zf) * zw;\n\t\t\tR = R + mix(peek(smp, zi, rch), peek(smp, zi + 1, rch), zf) * zw;\n\t\t\tq3o = q3o + fcr;\n\t\t\tq3p = q3p + q3i;\n\t\t}\n\t\tL = L * pgn;\n\t\tR = R * pgn;\n\t} else {\n\t\t// Texture / Complex: two overlapping Hann grains.\n\t\t// Read head moves at Speed / time factor (bipolar, 0 = freeze); grains play forward at Pitch.\n\t\tadv = srr * spd / tstr;\n\t\t// Complex: each new grain starts where the sample best matches what the other grain is playing right\n\t\t// now (searched within +-12 ms), so the two overlap in step and tones do not go hollow or flutter.\n\t\tcsr = (wmode == 4) ? floor(0.012 * bsr * 0.5) * 2 : 0;\n\t\tglen = grainms * 0.001 * samplerate;\n\t\tgrr = srr * ratio * fmmul;\n\t\tsprayf = (wmode == 4) ? 0 : sprayms * 0.001 * samplerate * srr;\n\t\tpha = gph;\n\t\tphb = wrap(gph + 0.5, 0, 1);\n\t\t// each grain advances by the current rate every sample. (Position = phase x rate would make the whole\n\t\t// grain jump whenever the rate changes, which turns audio-rate FM into noise.)\n\t\tpa = ga + goa;\n\t\tpb = gb + gob;\n\t\twa = sin(pi * pha);\n\t\twa = wa * wa;\n\t\twb = sin(pi * phb);\n\t\twb = wb * wb;\n\t\tif (mode == 1) {\n\t\t\tpa = wrap(pa, s0, e0);\n\t\t\tpb = wrap(pb, s0, e0);\n\t\t} else {\n\t\t\twa = (pa >= lo && pa < hi) ? wa : 0;\n\t\t\twb = (pb >= lo && pb < hi) ? wb : 0;\n\t\t}\n\t\tia = floor(pa);\n\t\tfa = pa - ia;\n\t\tib = floor(pb);\n\t\tfb = pb - ib;\n\t\tL = mix(peek(smp, ia, 0), peek(smp, ia + 1, 0), fa) * wa\n\t\t  + mix(peek(smp, ib, 0), peek(smp, ib + 1, 0), fb) * wb;\n\t\tR = mix(peek(smp, ia, rch), peek(smp, ia + 1, rch), fa) * wa\n\t\t  + mix(peek(smp, ib, rch), peek(smp, ib + 1, rch), fb) * wb;\n\t\tgoa = goa + grr;\n\t\tgob = gob + grr;\n\t\tnph = gph + 1 / glen;\n\t\trsa = 0;\n\t\trsb = 0;\n\t\tif (nph >= 1) {\n\t\t\tnph = nph - 1;\n\t\t\tgoa = 0;\n\t\t\trsa = 1;\n\t\t}\n\t\tnphb = wrap(nph + 0.5, 0, 1);\n\t\tif (nphb < phb) {\n\t\t\tgob = 0;\n\t\t\trsb = 1;\n\t\t}\n\t\tif (rsa + rsb > 0.5) {\n\t\t\t// a grain starts again: from the read head (plus Spray), or in Complex from the best-matching spot\n\t\t\tgnew = pos + noise() * sprayf;\n\t\t\tif (csr > 0) {\n\t\t\t\tcref = (rsa > 0.5) ? floor(gb + gob) : floor(ga + goa);     // what the other grain plays next\n\t\t\t\tcbase = floor(pos);\n\t\t\t\t// coarse pass: every 4th position, 64 samples spread over 12 ms\n\t\t\t\tcbest = 0;\n\t\t\t\tcmax = -1000000;\n\t\t\t\tcd = 0 - csr;\n\t\t\t\twhile (cd <= csr) {\n\t\t\t\t\tcc = 0;\n\t\t\t\t\tce = 0.000001;\n\t\t\t\t\tck = 0;\n\t\t\t\t\twhile (ck < 512) {\n\t\t\t\t\t\tcxc = peek(smp, cbase + cd + ck, 0);\n\t\t\t\t\t\tcc = cc + peek(smp, cref + ck, 0) * cxc;\n\t\t\t\t\t\tce = ce + cxc * cxc;\n\t\t\t\t\t\tck = ck + 8;\n\t\t\t\t\t}\n\t\t\t\t\tcc = cc / sqrt(ce);\n\t\t\t\t\tif (cc > cmax) {\n\t\t\t\t\t\tcmax = cc;\n\t\t\t\t\t\tcbest = cd;\n\t\t\t\t\t}\n\t\t\t\t\tcd = cd + 4;\n\t\t\t\t}\n\t\t\t\t// fine pass: the 7 positions around the winner, twice as many samples\n\t\t\t\tcmid = cbest;\n\t\t\t\tcmax = -1000000;\n\t\t\t\tcd = cmid - 3;\n\t\t\t\twhile (cd <= cmid + 3) {\n\t\t\t\t\tcc = 0;\n\t\t\t\t\tce = 0.000001;\n\t\t\t\t\tck = 0;\n\t\t\t\t\twhile (ck < 512) {\n\t\t\t\t\t\tcxc = peek(smp, cbase + cd + ck, 0);\n\t\t\t\t\t\tcc = cc + peek(smp, cref + ck, 0) * cxc;\n\t\t\t\t\t\tce = ce + cxc * cxc;\n\t\t\t\t\t\tck = ck + 4;\n\t\t\t\t\t}\n\t\t\t\t\tcc = cc / sqrt(ce);\n\t\t\t\t\tif (cc > cmax) {\n\t\t\t\t\t\tcmax = cc;\n\t\t\t\t\t\tcbest = cd;\n\t\t\t\t\t}\n\t\t\t\t\tcd = cd + 1;\n\t\t\t\t}\n\t\t\t\tgnew = cbase + cbest;\n\t\t\t}\n\t\t\tgnew = (mode == 1) ? wrap(gnew, s0, e0) : clamp(gnew, lo, hi);\n\t\t\tif (rsa > 0.5) {\n\t\t\t\tga = gnew;\n\t\t\t}\n\t\t\tif (rsb > 0.5) {\n\t\t\t\tgb = gnew;\n\t\t\t}\n\t\t}\n\t\tgph = nph;\n\t}\n\tpos = pos + adv;\n\tif (mode == 1) {\n\t\tpos = wrap(pos, s0, e0);\n\t} else {\n\t\tif (adv >= 0) {\n\t\t\tremain = (hi - pos) / max(adv, 0.0001);\n\t\t\tif (pos >= hi) {\n\t\t\t\tactive = 0;\n\t\t\t}\n\t\t} else {\n\t\t\tremain = (pos - lo) / max(0 - adv, 0.0001);\n\t\t\tif (pos <= lo) {\n\t\t\t\tactive = 0;\n\t\t\t}\n\t\t}\n\t\tefade = clamp(remain / (0.003 * samplerate), 0, 1);\n\t}\n}\n\n// ---------- distortion (before the filter, so the filter can tame it)\ndxl = h_dxl;\ndyl = h_dyl;\ndxr = h_dxr;\ndyr = h_dyr;\nif (cold > 0.5) {\n\tdxl = 0;\n\tdyl = 0;\n\tdxr = 0;\n\tdyr = 0;\n}\nif (drive > 0.001) {\n\tpre = dbtoa(drive * 36);\n\tbo = dbias * 0.5;                          // bias: offset before the curve = asymmetry / even harmonics\n\t// curve constants (see the SHAPER template in build_simplest.py, and simplest_curve.js)\n\tkp = 1 + 7 * dshape;                       // Soft: knee\n\tkth = 1 - 0.8 * dshape;                    // Hard: clip threshold\n\tkfold = pi * 0.5 * (1 + 3 * dshape);       // Fold: amount\n\tktube = 1 + 3 * dshape;                    // Tube: negative-side squash\n\tkst = 2 + (1 - dshape) * 30;               // Crush: steps\n\tsx0 = bo;\n\ty0 = 0;\n\tif (dtype < 0.5) {\n\t\ty0 = sx0 / pow(1 + pow(abs(sx0), kp), 1 / kp);\n\t} else if (dtype < 1.5) {\n\t\ty0 = clamp(sx0, 0 - kth, kth) / kth;\n\t} else if (dtype < 2.5) {\n\t\ty0 = sin(sx0 * kfold);\n\t} else if (dtype < 3.5) {\n\t\ty0 = (sx0 >= 0) ? tanh(sx0) : tanh(sx0 * ktube);\n\t} else if (dtype < 4.5) {\n\t\ty0 = tanh(mix(sx0, abs(sx0), dshape));\n\t} else {\n\t\ty0 = floor(tanh(sx0) * kst + 0.5) / kst;\n\t}\n\tsx1 = L * pre + bo;\n\twl = 0;\n\tif (dtype < 0.5) {\n\t\twl = sx1 / pow(1 + pow(abs(sx1), kp), 1 / kp);\n\t} else if (dtype < 1.5) {\n\t\twl = clamp(sx1, 0 - kth, kth) / kth;\n\t} else if (dtype < 2.5) {\n\t\twl = sin(sx1 * kfold);\n\t} else if (dtype < 3.5) {\n\t\twl = (sx1 >= 0) ? tanh(sx1) : tanh(sx1 * ktube);\n\t} else if (dtype < 4.5) {\n\t\twl = tanh(mix(sx1, abs(sx1), dshape));\n\t} else {\n\t\twl = floor(tanh(sx1) * kst + 0.5) / kst;\n\t}\n\tsx2 = R * pre + bo;\n\twr = 0;\n\tif (dtype < 0.5) {\n\t\twr = sx2 / pow(1 + pow(abs(sx2), kp), 1 / kp);\n\t} else if (dtype < 1.5) {\n\t\twr = clamp(sx2, 0 - kth, kth) / kth;\n\t} else if (dtype < 2.5) {\n\t\twr = sin(sx2 * kfold);\n\t} else if (dtype < 3.5) {\n\t\twr = (sx2 >= 0) ? tanh(sx2) : tanh(sx2 * ktube);\n\t} else if (dtype < 4.5) {\n\t\twr = tanh(mix(sx2, abs(sx2), dshape));\n\t} else {\n\t\twr = floor(tanh(sx2) * kst + 0.5) / kst;\n\t}\n\twl = wl - y0;                              // remove the static offset the bias creates\n\twr = wr - y0;\n\t// DC blocker on the wet signal (rectify/tube/bias leave DC behind)\n\tdcl = wl - dxl + 0.9995 * dyl;\n\tdxl = wl;\n\tdyl = dcl;\n\tdcr = wr - dxr + 0.9995 * dyr;\n\tdxr = wr;\n\tdyr = dcr;\n\tcomp = dbtoa(drive * -9);\n\tL = mix(L, dcl * comp, dmix);\n\tR = mix(R, dcr * comp, dmix);\n} else {\n\tdxl = 0;\n\tdyl = 0;\n\tdxr = 0;\n\tdyr = 0;\n}\nh_dxl = dxl;\nh_dyl = dyl;\nh_dxr = dxr;\nh_dyr = dyr;\n\n// ---------- filter: 1 LP, 2 HP, 3 BP (TPT state-variable), 4 Comb, 5 Formant, 6 DJ\n// Keytrack: the cutoff follows the key that was played (counted from the Root note) plus the slice's Pitch.\n// +100% = the same interval as the keys; negative = the other way.\nknote = peek(prm, b + 17, 0);                                     // this slice's own note, or -1 = automatic\nknote = (knote >= 0) ? knote : (peek(prm, G + 2, 0) + slice);     // automatic: Root + slice number\nktm = pow(2, fkey * (knote - peek(prm, G + 2, 0) + pitch) / 12);\nfcb = clamp(csm * pow(2, famt * fout * 6), 20, samplerate * 0.45);    // before keytrack (DJ position, vowel)\nfc = clamp(fcb * ktm, 20, samplerate * 0.45);\n\n// DJ: one sweep. Cutoff position on the log scale (20 Hz..20 kHz) -> -1..+1:\n// left half = low-pass closing down, centre = bypass, right half = high-pass opening up.\nsvfmode = (ftype > 0.5 && ftype < 3.5) ? ftype : 0;\nsvffc = fc;\nif (ftype > 5.5) {\n\tdjp = clamp(log2(fcb / 20) / log2(1000), 0, 1) * 2 - 1;\n\tif (djp < -0.02) {\n\t\tsvfmode = 1;\n\t\tsvffc = 20 * pow(1000, djp + 1);\n\t} else if (djp > 0.02) {\n\t\tsvfmode = 2;\n\t\tsvffc = 20 * pow(1000, djp);\n\t}\n\tsvffc = clamp(svffc * ktm, 20, samplerate * 0.45);\n}\n// what the filter display should show for this voice: the cutoff knob position that would give the filter\n// as it is right now (after the envelope and keytrack)\nfcrep = fc;\nif (ftype > 4.5 && ftype < 5.5) {\n\tfcrep = fcb;                                  // Formant: the vowel position (keytrack does not apply)\n} else if (ftype > 5.5) {\n\tfcrep = fcb;                                  // DJ, in the centre: off\n\tif (svfmode > 0.5 && svfmode < 1.5) {\n\t\tfcrep = 20 * pow(1000, clamp(log2(svffc / 20) / log2(1000), 0, 0.98) * 0.5);            // low-pass half\n\t} else if (svfmode > 1.5) {\n\t\tfcrep = 20 * pow(1000, clamp(log2(svffc / 20) / log2(1000), 0.02, 1) * 0.5 + 0.5);      // high-pass half\n\t}\n}\n\nif (svfmode > 0.5) {\n\tg = tan(pi * svffc / samplerate);\n\tk = 2 - 1.96 * reso;\n\ta1 = 1 / (1 + g * (g + k));\n\ta2 = g * a1;\n\ta3 = g * a2;\n\n\tv3 = L - l2;\n\tv1 = a1 * l1 + a2 * v3;\n\tv2 = l2 + a2 * l1 + a3 * v3;\n\tl1 = 2 * v1 - l1;\n\tl2 = 2 * v2 - l2;\n\thpl = L - k * v1 - v2;\n\tL = (svfmode < 1.5) ? v2 : ((svfmode < 2.5) ? hpl : v1);\n\n\tw3 = R - r2;\n\tw1 = a1 * r1 + a2 * w3;\n\tw2 = r2 + a2 * r1 + a3 * w3;\n\tr1 = 2 * w1 - r1;\n\tr2 = 2 * w2 - r2;\n\thpr = R - k * w1 - w2;\n\tR = (svfmode < 1.5) ? w2 : ((svfmode < 2.5) ? hpr : w1);\n}\n\n}                                            // end of the first part of: if (active > 0.5)\n// comb: delay of one period of the cutoff frequency, Res = feedback.\n// The delay lines are read and written every sample (gen~ prefers that), fed silence when unused. This is\n// the one part that still runs in an idle voice (two reads, two writes), which also drains the comb.\niscomb = (ftype > 3.5 && ftype < 4.5) ? 1 : 0;\nctap = clamp(samplerate / fc, 2, 9500);\ncfb = 0.5 + 0.49 * reso;\ncyl = L + cfb * cdl.read(ctap);\ncyr = R + cfb * cdr.read(ctap);\ncdl.write(iscomb ? cyl : 0);\ncdr.write(iscomb ? cyr : 0);\nif (iscomb > 0.5) {\n\tL = cyl * (1 - cfb * 0.85);\n\tR = cyr * (1 - cfb * 0.85);\n}\n\nif (active > 0.5) {                          // second part of the voice's work\n// formant: three band-passes on vowel formants. Cutoff morphs A - E - I - O - U, Res sharpens.\nfl11 = h_fl11;\nfl12 = h_fl12;\nfl21 = h_fl21;\nfl22 = h_fl22;\nfl31 = h_fl31;\nfl32 = h_fl32;\nfr11 = h_fr11;\nfr12 = h_fr12;\nfr21 = h_fr21;\nfr22 = h_fr22;\nfr31 = h_fr31;\nfr32 = h_fr32;\nif (cold > 0.5) {\n\tfl11 = 0; fl12 = 0; fl21 = 0; fl22 = 0; fl31 = 0; fl32 = 0;\n\tfr11 = 0; fr12 = 0; fr21 = 0; fr22 = 0; fr31 = 0; fr32 = 0;\n}\nif (ftype > 4.5 && ftype < 5.5) {\n\tvw = clamp(log2(fcb / 20) / log2(1000) * 4, 0, 4);\n\tvi = min(floor(vw), 3);\n\tvf = vw - vi;\n\tff1 = (vi < 0.5) ? mix(730, 530, vf) : ((vi < 1.5) ? mix(530, 270, vf) : ((vi < 2.5) ? mix(270, 570, vf) : mix(570, 300, vf)));\n\tff2 = (vi < 0.5) ? mix(1090, 1840, vf) : ((vi < 1.5) ? mix(1840, 2290, vf) : ((vi < 2.5) ? mix(2290, 840, vf) : mix(840, 870, vf)));\n\tff3 = (vi < 0.5) ? mix(2440, 2480, vf) : ((vi < 1.5) ? mix(2480, 3010, vf) : ((vi < 2.5) ? mix(3010, 2410, vf) : mix(2410, 2240, vf)));\n\tfk = clamp(0.5 - 0.45 * reso, 0.03, 1);\n\t\tbg3 = tan(pi * clamp(ff1, 20, samplerate * 0.45) / samplerate);\n\t\tba3 = 1 / (1 + bg3 * (bg3 + fk));\n\t\tbv33 = L - fl12;\n\t\tbv13 = ba3 * fl11 + bg3 * ba3 * bv33;\n\t\tbv23 = fl12 + bg3 * ba3 * fl11 + bg3 * bg3 * ba3 * bv33;\n\t\tfl11 = 2 * bv13 - fl11;\n\t\tfl12 = 2 * bv23 - fl12;\n\t\tfo1l = bv13 * fk;\n\t\tbg4 = tan(pi * clamp(ff2, 20, samplerate * 0.45) / samplerate);\n\t\tba4 = 1 / (1 + bg4 * (bg4 + fk));\n\t\tbv34 = L - fl22;\n\t\tbv14 = ba4 * fl21 + bg4 * ba4 * bv34;\n\t\tbv24 = fl22 + bg4 * ba4 * fl21 + bg4 * bg4 * ba4 * bv34;\n\t\tfl21 = 2 * bv14 - fl21;\n\t\tfl22 = 2 * bv24 - fl22;\n\t\tfo2l = bv14 * fk;\n\t\tbg5 = tan(pi * clamp(ff3, 20, samplerate * 0.45) / samplerate);\n\t\tba5 = 1 / (1 + bg5 * (bg5 + fk));\n\t\tbv35 = L - fl32;\n\t\tbv15 = ba5 * fl31 + bg5 * ba5 * bv35;\n\t\tbv25 = fl32 + bg5 * ba5 * fl31 + bg5 * bg5 * ba5 * bv35;\n\t\tfl31 = 2 * bv15 - fl31;\n\t\tfl32 = 2 * bv25 - fl32;\n\t\tfo3l = bv15 * fk;\n\t\tbg6 = tan(pi * clamp(ff1, 20, samplerate * 0.45) / samplerate);\n\t\tba6 = 1 / (1 + bg6 * (bg6 + fk));\n\t\tbv36 = R - fr12;\n\t\tbv16 = ba6 * fr11 + bg6 * ba6 * bv36;\n\t\tbv26 = fr12 + bg6 * ba6 * fr11 + bg6 * bg6 * ba6 * bv36;\n\t\tfr11 = 2 * bv16 - fr11;\n\t\tfr12 = 2 * bv26 - fr12;\n\t\tfo1r = bv16 * fk;\n\t\tbg7 = tan(pi * clamp(ff2, 20, samplerate * 0.45) / samplerate);\n\t\tba7 = 1 / (1 + bg7 * (bg7 + fk));\n\t\tbv37 = R - fr22;\n\t\tbv17 = ba7 * fr21 + bg7 * ba7 * bv37;\n\t\tbv27 = fr22 + bg7 * ba7 * fr21 + bg7 * bg7 * ba7 * bv37;\n\t\tfr21 = 2 * bv17 - fr21;\n\t\tfr22 = 2 * bv27 - fr22;\n\t\tfo2r = bv17 * fk;\n\t\tbg8 = tan(pi * clamp(ff3, 20, samplerate * 0.45) / samplerate);\n\t\tba8 = 1 / (1 + bg8 * (bg8 + fk));\n\t\tbv38 = R - fr32;\n\t\tbv18 = ba8 * fr31 + bg8 * ba8 * bv38;\n\t\tbv28 = fr32 + bg8 * ba8 * fr31 + bg8 * bg8 * ba8 * bv38;\n\t\tfr31 = 2 * bv18 - fr31;\n\t\tfr32 = 2 * bv28 - fr32;\n\t\tfo3r = bv18 * fk;\n\tL = (fo1l + 0.6 * fo2l + 0.35 * fo3l) * 1.2;\n\tR = (fo1r + 0.6 * fo2r + 0.35 * fo3r) * 1.2;\n}\nh_fl11 = fl11;\nh_fl12 = fl12;\nh_fl21 = fl21;\nh_fl22 = fl22;\nh_fl31 = fl31;\nh_fl32 = fl32;\nh_fr11 = fr11;\nh_fr12 = fr12;\nh_fr21 = fr21;\nh_fr22 = fr22;\nh_fr31 = fr31;\nh_fr32 = fr32;\n\n// ---------- gain, velocity, envelope, pan\namp = gsm * velg * aout * efade;\npl = cos((panv + 1) * pi * 0.25) * 1.41421356;\npr = sin((panv + 1) * pi * 0.25) * 1.41421356;\n}                                            // end of: if (active > 0.5)\n\nout1 = L * amp * pl;\nout2 = R * amp * pr;\nout3 = active + dummy;\n\n// ---------- playhead report for the view\npoke(play, (active > 0.5) ? pos : -1, pvoice, 0);\npoke(play, slice, pvoice, 1);\npoke(play, (active > 0.5) ? fcrep : 0, pvoice, 2);\n\n// ---------- write state back\nh_lasttrig = lasttrig;\nh_active = active;\nh_rel = rel;\nh_slice = slice;\nh_s0 = s0;\nh_e0 = e0;\nh_pos = pos;\nh_gph = gph;\nh_ppr = ppr;\nh_pcn = pcn;\nh_pnx = pnx;\nh_pls = pls;\nh_psl = psl;\nh_pgn = pgn;\nh_q0s = q0s;\nh_q0o = q0o;\nh_q0p = q0p;\nh_q0i = q0i;\nh_q1s = q1s;\nh_q1o = q1o;\nh_q1p = q1p;\nh_q1i = q1i;\nh_q2s = q2s;\nh_q2o = q2o;\nh_q2p = q2p;\nh_q2i = q2i;\nh_q3s = q3s;\nh_q3o = q3o;\nh_q3p = q3p;\nh_q3i = q3i;\nh_ga = ga;\nh_gb = gb;\nh_goa = goa;\nh_gob = gob;\nh_bcs = bcs; h_btk = btk; h_boff = boff; h_bcur = bcur; h_bg = bg; h_bpp = bpp; h_bpg = bpg; h_bxf = bxf;\nh_env = env;\nh_velg = velg;\nh_l1 = l1;\nh_l2 = l2;\nh_r1 = r1;\nh_r2 = r2;\nh_cut = csm;\nh_gain = gsm;\nh_id = id;\nh_eg = eg;\nh_fast = fast;\nh_ast = ast;\nh_fenv = fenv;\nh_fst = fst;\nh_penv = penv;\nh_pst = pst;\nh_fmph = fmph;\nh_fmn = fmn;\nh_aout = aout; h_fout = fout; h_pout = pout;\nh_arl = arl; h_aro = aro; h_frl = frl; h_fro = fro; h_prl = prl; h_pro = pro;\n",
         "fontface": 0,
         "fontname": "<Monospaced>",
         "fontsize": 12.0,
         "numinlets": 1,
         "numoutlets": 3,
         "outlettype": [
          "",
          "",
          ""
         ],
         "patching_rect": [
          20.0,
          50.0,
          640.0,
          460.0
         ]
        }
       },
       {
        "box": {
         "id": "obj-3",
         "maxclass": "newobj",
         "text": "out 1",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          20.0,
          530.0,
          35.0,
          22.0
         ]
        }
       },
       {
        "box": {
         "id": "obj-4",
         "maxclass": "newobj",
         "text": "out 2",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          240.0,
          530.0,
          35.0,
          22.0
         ]
        }
       },
       {
        "box": {
         "id": "obj-5",
         "maxclass": "newobj",
         "text": "out 3",
         "numinlets": 1,
         "numoutlets": 0,
         "patching_rect": [
          460.0,
          530.0,
          35.0,
          22.0
         ]
        }
       }
      ],
      "lines": [
       {
        "patchline": {
         "source": [
          "obj-1",
          0
         ],
         "destination": [
          "obj-2",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-2",
          0
         ],
         "destination": [
          "obj-3",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-2",
          1
         ],
         "destination": [
          "obj-4",
          0
         ]
        }
       },
       {
        "patchline": {
         "source": [
          "obj-2",
          2
         ],
         "destination": [
          "obj-5",
          0
         ]
        }
       }
      ]
     }
    }
   },
   {
    "box": {
     "id": "obj-21",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      320.0,
      54.0,
      22.0
     ],
     "text": "out~ 1"
    }
   },
   {
    "box": {
     "id": "obj-22",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      120.0,
      320.0,
      54.0,
      22.0
     ],
     "text": "out~ 2"
    }
   },
   {
    "box": {
     "id": "obj-23",
     "maxclass": "newobj",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      240.0,
      320.0,
      75.0,
      22.0
     ],
     "outlettype": [
      "int",
      "int"
     ],
     "text": "thispoly~"
    }
   }
  ],
  "lines": [
   {
    "patchline": {
     "source": [
      "obj-1",
      0
     ],
     "destination": [
      "obj-2",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-2",
      0
     ],
     "destination": [
      "obj-3",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-2",
      1
     ],
     "destination": [
      "obj-11",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-11",
      0
     ],
     "destination": [
      "obj-12",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-11",
      1
     ],
     "destination": [
      "obj-23",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-23",
      0
     ],
     "destination": [
      "obj-15",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-15",
      0
     ],
     "destination": [
      "obj-16",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-2",
      2
     ],
     "destination": [
      "obj-3",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-3",
      1
     ],
     "destination": [
      "obj-8",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-3",
      1
     ],
     "destination": [
      "obj-9",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-9",
      0
     ],
     "destination": [
      "obj-10",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-3",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-4",
      1
     ],
     "destination": [
      "obj-7",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-4",
      0
     ],
     "destination": [
      "obj-5",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-5",
      0
     ],
     "destination": [
      "obj-6",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-6",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-7",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-8",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-10",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-17",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-18",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-19",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-14",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-16",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-13",
      0
     ],
     "destination": [
      "obj-20",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-12",
      0
     ],
     "destination": [
      "obj-17",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-12",
      1
     ],
     "destination": [
      "obj-18",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-12",
      2
     ],
     "destination": [
      "obj-19",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-12",
      3
     ],
     "destination": [
      "obj-14",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-12",
      4
     ],
     "destination": [
      "obj-13",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-20",
      0
     ],
     "destination": [
      "obj-21",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-20",
      1
     ],
     "destination": [
      "obj-22",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-20",
      2
     ],
     "destination": [
      "obj-23",
      0
     ]
    }
   }
  ]
 }
}