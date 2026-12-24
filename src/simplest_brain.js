// Simplest brain: slicing, marker edits, per-slice parameter storage, UI sync, persistence.
// Classic [js] (ES5) so it runs in Max 8 and Max 9.

autowatch = 1;
inlets = 1;
outlets = 10;
setinletassist(0, "messages from UI and patch");
setoutletassist(0, "UI updates: name value");
setoutletassist(1, "to waveform view");
setoutletassist(2, "note map to [coll] (note -> slices)");
setoutletassist(3, "to distortion curve display");
setoutletassist(4, "to filter display");
setoutletassist(5, "to envelope display");
setoutletassist(6, "to icon buttons (locks, play mode)");
setoutletassist(7, "to thispatcher: show/hide controls");
setoutletassist(8, "to FM display");
setoutletassist(9, "sample file to load (dice / previous / next buttons)");

var NP = 52;          // params per slice (must match the gen~ voice)
var MAXS = 128;       // max slices
var G = MAXS * NP;    // index of globals in the params buffer

var NAMES = ["pitch", "stretch", "algo", "mode", "gate", "gain", "ftype", "cutoff",
             "res", "drive", "dtype", "pan", "grain", "spray", "speed", "choke", "soffset", "note",
             "dshape", "dbias", "dmix",
             "attack", "decay", "sustain", "release", "fattack", "fdecay", "fsustain", "frelease", "famt",
             "pattack", "pdecay", "psustain", "prelease", "pamt",
             "fmwave", "fmpitch", "fmfine", "fmamt",
             "acurve", "dcurve", "rcurve", "facurve", "fdcurve", "frcurve", "pacurve", "pdcurve", "prcurve",
             "fkey", "brate", "bloop", "formant"];
var DJ = 6, DJ_CENTRE = 632.46;   // DJ filter: cutoff at the centre of the sweep = no filtering
var DEF   = [0, 1, 2, 0, 1, 0, DJ, DJ_CENTRE,          // Warp = Texture (2) and gate on by default
             0, 0, 0, 0, 60, 0, 100, 0, 0, -1,
             30, 0, 100,
             1, 300, 1, 60, 1, 300, 0, 200, 0,    // envelopes (per slice): ms, sustain 0-1, famt in %
             1, 300, 0, 200, 0,                  // pitch envelope: ms, sustain 0-1, amount in semitones
             0, 0, 0, 0,                         // FM: wave, pitch (st), fine (cents), amount (%)
             0, 0, 0, 0, 0, 0, 0, 0, 0,          // envelope curves A/D/R for amp, filter, pitch (-100..100)
             0,                                  // filter keytrack (%)
             2, 0,                               // Beats: rate (2 = 1/16), loop (0 = Once)
             0];                                 // Complex: Formant (%)
var SOFF = 16;
var NOTE = 17;        // index of the per-slice MIDI note (-1 = automatic: Root + slice number)
var NO_COPY = [16, 17];   // per-slice things "Copy all" must not copy (start offset, note)
var learnOn = 0;
var CURVE = ["dtype", "drive", "dshape", "dbias", "dmix"];   // what the curve display shows

// "Copy to all" menu: item index -> parameters copied from the selected slice to every slice
var COPYSETS = [
	null,                                              // 0 = menu title
	"ALL",                                             // Everything
	["mode", "algo", "gate"],                          // Playback
	["pitch"], ["gain"], ["pan"], ["choke"],
	["stretch", "speed", "grain", "spray"],            // Granular
	["stretch"], ["speed"], ["grain"], ["spray"],
	["ftype", "cutoff", "res"],                        // Filter
	["cutoff"], ["res"],
	["dtype", "drive", "dshape", "dbias", "dmix"],     // Distortion
	["drive"], ["dshape"], ["dbias"], ["dmix"]
];        // index of the per-slice start offset (frames after the slice marker)

var P = [];
var GLOB = { root: 36, mono: 1, vel: 100 };   // mono on by default; vel = velocity sensitivity in %
var ENVKEYS = ["attack", "decay", "sustain", "release", "fattack", "fdecay", "fsustain", "frelease", "famt"];
var envTarget = 0;    // envelope display: 0 = amp, 1 = filter, 2 = pitch
var envShown = -1;    // which amount knob is currently visible (-1 = not set yet)
var grainShown = -1;  // whether the Grain knobs are currently lit (-1 = not set yet)
var ENVPRE = ["", "f", "p"];                        // parameter name prefix per envelope
var ENVLOCK = ["envamp", "envflt", "envpitch"];     // lock group per envelope

// Module locks: a locked module is skipped by Copy all / Reset / Reset all / Randomize all.
// Locks: a locked group is skipped by Copy, Paste, Copy to all and Randomize all.
// (Choke, start handle and MIDI note belong to no group: they are never copied or randomized.)
var LOCKGROUPS = {
	play:     ["mode", "algo", "gate"],
	pitch:    ["pitch"],
	gain:     ["gain"],
	pan:      ["pan"],
	grain:    ["stretch", "speed", "grain", "spray", "brate", "bloop", "formant"],
	filter:   ["ftype", "cutoff", "res", "fkey"],
	dist:     ["dtype", "drive", "dshape", "dbias", "dmix"],
	envamp:   ["attack", "decay", "sustain", "release", "acurve", "dcurve", "rcurve"],
	envflt:   ["fattack", "fdecay", "fsustain", "frelease", "famt", "facurve", "fdcurve", "frcurve"],
	envpitch: ["pattack", "pdecay", "psustain", "prelease", "pamt", "pacurve", "pdcurve", "prcurve"],
	fm:       ["fmwave", "fmpitch", "fmfine", "fmamt"]
};
var locks = { play: 0, pitch: 1, gain: 1, pan: 1, grain: 0, filter: 0, dist: 0,   // pitch/gain/pan locked by default
              envamp: 0, envflt: 0, envpitch: 0, fm: 0 };
var LOCKKEYS = ["play", "grain", "filter", "dist", "envamp", "envflt", "envpitch", "pitch", "gain", "pan", "fm"];
var fxView = 0;       // 0 = Dist shown, 1 = FM shown (both always run)
var FMNAMES = ["fmwave", "fmpitch", "fmfine", "fmamt"];
var clip = null;      // Copy / Paste clipboard (one slice's settings)


var smpBuf = null, slcBuf = null, prmBuf = null;
var sel = 0;
var smode = 0;        // 0 = region (equal), 1 = beat grid, 2 = transient
var nreg = 16;
var sensVal = 50;
var beatDiv = 4;      // index into DIVS
var DIVS = [4, 2, 1, 0.5, 0.25, 0.125];   // beats per slice: 1 bar, 1/2, 1/4, 1/8, 1/16, 1/32
var DIVNAMES = ["1 bar", "1/2", "1/4", "1/8", "1/16", "1/32"];
var sampleBpm = 0;    // 0 = auto (guess from length and Live's tempo); only used when the BPM is unlinked
var bpmLink = 1;      // 1 = the sample's tempo was taken from the Live set (default); 0 = from the BPM box / tag
// While linked, the sample's tempo is the set's tempo at the moment the sample was loaded (or the chain was
// clicked). It is then held: the sample's own tempo does not change when the set's tempo does, and that
// difference is exactly what warping follows. (Until v0.62 it kept following the set, so the two were always
// equal and warped slices never moved.)
var anchorBpm = 0;    // the held tempo; 0 = none yet (no sample, or a set saved before v0.63)
var tempoKnown = false;
function holdTempo() {                 // take the set's tempo as the sample's tempo
	anchorBpm = Math.round(liveTempo * 100) / 100;
	if (ready) ui("samplebpm", Math.round(anchorBpm * 10) / 10, true);
}
var liveTempo = 120;
var followOn = 0;
var starts = [], ends = [];
var frames = 0, bufSR = 44100;
var envDb = null;     // cached energy envelope for transient detection
var HOP = 256;
var edited = false;   // markers were moved/added/deleted by hand
var pending = null;   // saved markers waiting for the sample to load {frames, starts}
var lastInfo = "";
var masterStart = 0;  // master marker: slicing starts here
var ready = false;
var justRestored = false;  // saved markers were just applied; ignore the file-load echo

resetAllParams();

// ---------------------------------------------------------------- setup

function init(sampleName, slicesName, paramsName) {
	smpBuf = new Buffer(sampleName);
	slcBuf = new Buffer(slicesName);
	prmBuf = new Buffer(paramsName);
	envDb = null;
	ready = true;
	writeAllParams();
	envShown = -1;
	grainShown = -1;
	sendEnv();
	showSliceControls();
	showFx();
	sendLockDim();
	doSlice();
	if (samplePath && dropPath && samplePath !== dropPath) {     // a set saved with a stepped-to sample
		restoreUntil = Date.now() + 8000;
		loadPath(samplePath);
	}
}

function loaded() {
	loadCount++;
	envDb = null;
	transDirty = true;
	// when a Live set reopens, the sample finishes loading after the saved markers were applied
	if (justRestored && smpBuf && smpBuf.framecount() === frames) {
		justRestored = false;
		outlet(1, "reload");
		commitSlices();
		return;
	}
	justRestored = false;
	edited = false;
	masterStart = 0;
	// a new sample: while linked it is taken to be at the set's tempo as it is now (not when a set is reopening
	// and bringing back a stepped-to sample, which already has its tempo)
	if (bpmLink && !(Date.now() < restoreUntil && anchorBpm > 0)) { anchorBpm = 0; if (tempoKnown) holdTempo(); }
	outlet(1, "reload");
	doSlice();
	sendTempo();
}

// ---------------------------------------------------------------- sample folder (dice / previous / next)
// The waveform's buttons load another audio file from the folder the current sample is in.
//
// Live's drop box only knows the file that was dropped on it. A file chosen with the buttons is loaded
// straight into the buffer and remembered here (it is saved with the set by getvalueof), and put back when
// the set reopens and the drop box restores its own, older file.
var samplePath = "";                                  // full path of the sample that is loaded now
var dropPath = "";                                    // the file Live's drop box last reported
var restoreUntil = 0;                                 // while a set is reopening: time until which the drop
                                                      // box reporting its old file means "restore", not "new drop"
var loadCount = 0;                                    // counts finished loads (to notice one that never arrives)
var AUDIO_EXT = [".wav", ".aif", ".aiff", ".aifc", ".flac", ".mp3", ".m4a"];

// samplepath <path>: sent by the patch whenever the drop box reports a file (a drop, or a set reopening)
function samplepath() {
	var pth = arrayfromargs(arguments).join(" ");
	if (Date.now() < restoreUntil && pth === dropPath && samplePath && samplePath !== pth) {
		loadPath(samplePath);                          // the set is reopening: bring back the stepped-to sample
		return;
	}
	dropPath = pth;
	samplePath = pth;
	saveSoon();
}

// load a file into the sample buffer (the buffer then reports "loaded", like after a drop)
function loadPath(pth) {
	var before = loadCount;
	outlet(9, "replace", pth);
	var t = new Task(function () { if (loadCount === before) say("Could not load: " + pth); }, this);
	t.schedule(2500);
}

function splitPath(p) {
	var k = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"));
	return k < 0 ? null : { dir: p.substring(0, k), name: p.substring(k + 1) };
}

// the audio files in a folder, sorted by name. Returns null when the folder cannot be opened.
function listFolder(dir) {
	var out = [], f;
	try {
		f = new Folder(dir);
		while (!f.end) {
			var n = String(f.filename), dot = n.lastIndexOf(".");
			if (f.filetype !== "fold" && n.charAt(0) !== "." && dot > 0 &&     // skip folders and hidden files
			    AUDIO_EXT.indexOf(n.substring(dot).toLowerCase()) >= 0) out.push(n);
			f.next();
		}
		f.close();
	} catch (err) { post("Simplest: could not open folder", dir, "(" + err + ")\n"); return null; }
	out.sort(function (a, b) { a = a.toLowerCase(); b = b.toLowerCase(); return a < b ? -1 : (a > b ? 1 : 0); });
	return out;
}

// The same folder can be written several ways (with or without the disk name in front, with a trailing
// slash...). Try them in turn and use the first that lists any audio file.
function audioFiles(dir) {
	var tries = [dir, dir + "/"], colon = dir.indexOf(":/");
	if (colon > 1) { tries.push(dir.substring(colon + 1)); tries.push(dir.substring(colon + 1) + "/"); }   // "Disk:/Users/x" -> "/Users/x"
	var opened = false;
	for (var i = 0; i < tries.length; i++) {
		var l = listFolder(tries[i]);
		if (l) { opened = true; if (l.length) return l; }
	}
	return opened ? [] : null;
}

function say(t) { outlet(1, "note", t); post("Simplest:", t, "\n"); }

// mode: -1 = previous, 1 = next (both wrap around), 0 = a random other file
function stepSample(mode) {
	if (!samplePath) { say("Drop the sample again first (its folder isn't known yet)"); return; }
	var sp = splitPath(samplePath);
	if (!sp) { say("Can't find a folder in: " + samplePath); return; }
	var files = audioFiles(sp.dir);
	if (files === null) { say("Can't open folder: " + sp.dir); return; }
	if (files.length < 2) { say("No other samples in: " + sp.dir + " (" + files.length + " found)"); return; }
	var i = files.indexOf(sp.name), j;
	if (mode === 0) {
		do { j = Math.floor(Math.random() * files.length); } while (j === i);
	} else {
		j = i < 0 ? 0 : (i + mode + files.length) % files.length;
	}
	samplePath = sp.dir + "/" + files[j];
	loadPath(samplePath);
	saveSoon();                                   // remembered with the set
	say(files[j] + "  (" + (j + 1) + " of " + files.length + ")");
}
function sampleprev() { stepSample(-1); }
function samplenext() { stepSample(1); }
function samplerandom() { stepSample(0); }

// ---------------------------------------------------------------- slicing controls

function slicemode(v) { smode = clampi(Math.round(v), 0, 2); showSliceControls(); userRebuild(); }

// only the controls the current slicing mode uses are visible (they share one spot)
function showSliceControls() {
	var vis = { "Slices": smode === 0, "SlicesL": smode === 0, "Division": smode === 1, "SampleBPM": smode === 1,
	            "BPMLink": smode === 1, "Sensitivity": smode === 2, "SensL": smode === 2 };
	for (var k in vis) outlet(7, "script", vis[k] ? "show" : "hide", k);
}
function nslices(v) { nreg = clampi(Math.round(v), 1, MAXS); if (smode === 0) userRebuild(); }
function sens(v) { sensVal = v; if (smode === 2) userRebuild(); transDirty = true; writeGlobals(); }
function division(v) { beatDiv = clampi(Math.round(v), 0, DIVS.length - 1); if (smode === 1) userRebuild(); }
function samplebpm(v) {
	if (bpmLink && !armed) {
		// a set is loading and the box reports its stored value. A set saved before v0.63 has no held tempo;
		// its box holds the set's tempo at the time it was saved, which is the best value for it.
		if (anchorBpm <= 0 && v > 0) anchorBpm = v;
		sendTempo();
		return;
	}
	// typing a BPM while linked means "I want my own BPM": unlink
	if (bpmLink && Math.abs(v - currentBpm()) > 0.05) { bpmLink = 0; outlet(6, "linkstate", 0); saveSoon(); }
	else if (bpmLink) return;
	sampleBpm = Math.max(0, v);
	if (smode === 1) userRebuild();
	sendTempo();
}
function tempo(v) {
	if (v <= 0) return;
	var was = currentBpm();
	liveTempo = v;
	tempoKnown = true;
	if (bpmLink && frames > 0 && anchorBpm <= 0) { holdTempo(); saveSoon(); }   // a sample with no held tempo yet
	else if (bpmLink && frames <= 0) ui("samplebpm", Math.round(v * 10) / 10, true);   // no sample: just show the set's tempo
	// the Beat grid belongs to the sample: it only moves if the sample's tempo itself changed
	if (smode === 1 && !edited && Math.abs(currentBpm() - was) > 1e-6) rebuild();
	sendTempo();                 // warped slices follow the new tempo
}
// bpmlink 0/1 (from the link button)
function bpmlink(v) {
	var was = currentBpm();
	bpmLink = v ? 1 : 0;
	outlet(6, "linkstate", bpmLink);
	if (bpmLink) holdTempo();                               // chain on: the sample is at the set's tempo, as of now
	else { sampleBpm = Math.round(was * 10) / 10; ui("samplebpm", sampleBpm, true); }   // chain off: keep the tempo it had
	saveSoon();
	if (smode === 1) userRebuild();
	sendTempo();
}

// masterpreview <frame>: where the slices would go for this master position (nothing is changed)
function masterpreview(f) {
	if (frames <= 0) return;
	var saved = masterStart;
	masterStart = clampi(Math.round(f), 0, Math.max(0, frames - 64));
	var st = computeStarts();
	masterStart = saved;
	outlet(1, ["preview"].concat(st));
}

// master marker (dragged in the view): slicing begins here
function masterstart(f) {
	if (frames <= 0) return;
	masterStart = clampi(Math.round(f), 0, Math.max(0, frames - 64));
	userRebuild();
	saveSoon();
}

// changing a slicing setting discards hand-edited markers
function rebuild() { edited = false; doSlice(); }

// a slicing change made by the user also clears the per-slice start offsets
function userRebuild() {
	if (ready) {
		for (var s = 0; s < MAXS; s++) P[s * NP + SOFF] = 0;
		writeAllParams();
	}
	rebuild();
}

function doSlice() {
	if (!smpBuf) return;
	frames = smpBuf.framecount();
	var lenms = 0;
	try { lenms = smpBuf.length(); } catch (err) { lenms = 0; }
	bufSR = (lenms > 0 && frames > 0) ? frames / (lenms / 1000) : 44100;

	if (pending && frames > 0 && pending.frames === frames) {
		masterStart = pending.master;
		justRestored = true;
		if (pending.starts) {
			starts = pending.starts.slice(0);
			edited = true;
		} else {
			edited = false;
			starts = computeStarts();
		}
		pending = null;
	} else if (!edited) {
		starts = computeStarts();
	}
	commitSlices();
}

function computeStarts() {
	if (frames <= 0) return [];
	masterStart = clampi(masterStart, 0, Math.max(0, frames - 64));
	if (smode === 0) return regionStarts();
	if (smode === 1) return beatStarts();
	return detectTransients();
}

function commitSlices() {
	ends = [];
	for (var j = 0; j < starts.length; j++) ends.push(j + 1 < starts.length ? starts[j + 1] : frames);
	if (sel >= starts.length) sel = Math.max(0, starts.length - 1);
	writeSlices();
	sendTempo();            // globals (incl. warp ratio) + the tempo tag
	outlet(1, ["slices", frames].concat(starts));
	sendOffsets();
	sendInfo();
	sendMap();
	pushUI();
}

// ---------------------------------------------------------------- note mapping
// Each slice plays on its own note (hand-set) or on Root + slice number (automatic).
// Several slices may share a note: they all play together. The map goes to a [coll]
// that sits in the MIDI path in front of poly~, so playback timing never waits for js.

function noteOf(i) {
	var n = P[i * NP + NOTE];
	if (n >= 0) return Math.round(n);
	var a = Math.round(GLOB.root) + i;
	return a <= 127 ? a : -1;
}

function sendMap() {
	var map = {}, i;
	for (i = 0; i < starts.length; i++) {
		var n = noteOf(i);
		if (n < 0) continue;
		if (!map[n]) map[n] = [];
		map[n].push(i);
	}
	outlet(2, "clear");
	for (var key in map) outlet(2, ["store", Number(key)].concat(map[key]));
	var lab = [];
	for (i = 0; i < starts.length; i++) lab.push(noteOf(i), P[i * NP + NOTE] >= 0 ? 1 : 0);
	outlet(1, ["notemap"].concat(lab));
}

// Learn: the next note you play is assigned to the selected slice
function learn(v) { learnOn = v ? 1 : 0; }

// Auto Map: every slice back to Root + slice number
function automap() {
	for (var s = 0; s < MAXS; s++) P[s * NP + NOTE] = -1;
	writeAllParams();
	sendMap();
	pushUI();
	saveSoon();
}

function regionStarts() {
	var out = [];
	var len = frames - masterStart;
	for (var i = 0; i < nreg; i++) out.push(masterStart + Math.floor(i * len / nreg));
	return out;
}

function currentBpm() {
	if (bpmLink) return (anchorBpm > 0 && frames > 0) ? anchorBpm : liveTempo;
	if (sampleBpm > 0) return sampleBpm;
	var lenSec = (frames - masterStart) / bufSR;
	if (lenSec <= 0) return 120;
	var bars = Math.max(1, Math.round(lenSec * liveTempo / 240));
	return bars * 240 / lenSec;
}

function beatStarts() {
	var bpm = currentBpm();
	var step = DIVS[beatDiv] * 60 / bpm * bufSR;
	var out = [];
	if (step < 1) return [0];
	for (var i = 0; i < MAXS; i++) {
		var s = masterStart + Math.round(i * step);
		if (s >= frames - 32) break;
		out.push(s);
	}
	return out.length ? out : [masterStart];
}

function buildEnvelope() {
	var ch = smpBuf.channelcount();
	var nh = Math.floor(frames / HOP);
	var e = [];
	for (var h = 0; h < nh; h++) e.push(0);
	var chunk = HOP * 256;
	for (var start = 0; start < nh * HOP; start += chunk) {
		var cnt = Math.min(chunk, nh * HOP - start);
		var a = smpBuf.peek(1, start, cnt);
		var b = ch > 1 ? smpBuf.peek(2, start, cnt) : null;
		if (typeof a === "number") a = [a];
		if (b !== null && typeof b === "number") b = [b];
		for (var k = 0; k < cnt; k++) {
			var v = b ? 0.5 * (a[k] + b[k]) : a[k];
			e[Math.floor((start + k) / HOP)] += v * v;
		}
	}
	for (var m = 0; m < nh; m++) e[m] = 10 * Math.log(e[m] / HOP + 1e-12) / Math.LN10;
	envDb = e;
}

function detectTransients(cap) {
	cap = cap || MAXS;
	if (!envDb) buildEnvelope();
	var e = envDb;
	var thr = 14 - sensVal * 0.12;          // sensitivity 0..100 -> 14..2 dB rise
	var floorDb = -55;
	var minGap = Math.max(1, Math.round(0.05 * bufSR / HOP));   // 50 ms
	var out = [masterStart];
	var last = 0;
	var h0 = Math.max(4, Math.ceil(masterStart / HOP) + 2);
	for (var h = h0; h < e.length; h++) {
		var avg = (e[h - 1] + e[h - 2] + e[h - 3] + e[h - 4]) / 4;
		if (e[h] > floorDb && e[h] - avg > thr && h - last >= minGap) {
			var at = Math.max(0, (h - 1) * HOP);   // back up one hop so the attack isn't clipped
			if (at > out[out.length - 1]) out.push(at);
			last = h;
			if (out.length >= cap) break;
		}
	}
	return out;
}

// ---------------------------------------------------------------- hand-edited markers (from the view)

// move <slice index 0-based> <frame>
function move(i, f) {
	i = Math.round(i);
	if (i <= 0 || i >= starts.length) return;      // slice 1 always starts at 0
	var lo = starts[i - 1] + 32;
	var hi = (i + 1 < starts.length ? starts[i + 1] : frames) - 32;
	starts[i] = clampi(Math.round(f), lo, hi);
	edited = true;
	commitSlices();
	saveSoon();
}

function addmarker(f) {
	f = Math.round(f);
	if (starts.length >= MAXS || f <= 32 || f >= frames - 32) return;
	for (var i = 0; i < starts.length; i++) if (Math.abs(starts[i] - f) < 32) return;
	starts.push(f);
	starts.sort(function (a, b) { return a - b; });
	edited = true;
	commitSlices();
	saveSoon();
}

// startoff <slice index 0-based> <frame>: fine-tune where that slice starts playing
function startoff(i, f) {
	i = Math.round(i);
	if (i < 0 || i >= starts.length) return;
	var len = (i + 1 < starts.length ? starts[i + 1] : frames) - starts[i];
	var off = clampi(Math.round(f - starts[i]), 0, Math.max(0, len - 64));
	P[i * NP + SOFF] = off;
	if (prmBuf) prmBuf.poke(1, i * NP + SOFF, off);
	sendOffsets();
	saveSoon();
}

function sendOffsets() {
	var o = [];
	for (var i = 0; i < starts.length; i++) o.push(P[i * NP + SOFF]);
	outlet(1, ["offsets"].concat(o));
}

function delmarker(i) {
	i = Math.round(i);
	if (i <= 0 || i >= starts.length) return;
	starts.splice(i, 1);
	edited = true;
	commitSlices();
	saveSoon();
}

// ---------------------------------------------------------------- buffers

function writeSlices() {
	if (!slcBuf) return;
	var s = [], e = [];
	for (var i = 0; i < MAXS; i++) {
		s.push(i < starts.length ? starts[i] : 0);
		e.push(i < ends.length ? ends[i] : 0);
	}
	slcBuf.poke(1, 0, s);
	slcBuf.poke(2, 0, e);
}

function writeGlobals() {
	if (!prmBuf) return;
	// G + 4: warp ratio = sample tempo / Live tempo (1 while the BPM is linked to the set: nothing to follow).
	// G + 6: one sixteenth note of the sample's tempo, in frames (the Beats mode's chunk size).
	var bpm = currentBpm(), ratio = liveTempo > 0 ? bpm / liveTempo : 1;
	prmBuf.poke(1, G, [bufSR, starts.length, GLOB.root, Math.max(0, Math.min(100, GLOB.vel)) / 100,
	                   Math.max(0.05, Math.min(20, ratio)), GLOB.mono, bufSR * 60 / Math.max(20, bpm) / 4]);
	if (transDirty) writeTrans();
}

// ---- sample tempo tag (top right of the waveform): always visible, because warping depends on it
function sendTempo() {
	writeGlobals();
	outlet(1, "bpmtag", Math.round(currentBpm() * 10) / 10, bpmLink);
}
// tagbpm <v>: the tag was dragged
function tagbpm(v) {
	samplebpm(Math.round(v * 10) / 10);
	ui("samplebpm", sampleBpm, true);
	saveSoon();
}
// bpmdetect: double-click on the tag: work the tempo out from the sample's length (whole bars) and keep it
function bpmdetect() {
	bpmLink = 0;
	sampleBpm = 0;
	sampleBpm = Math.round(currentBpm() * 10) / 10;
	outlet(6, "linkstate", 0);
	ui("samplebpm", sampleBpm, true);
	saveSoon();
	if (smode === 1) userRebuild();
	sendTempo();
}

function writeAllParams() {
	if (!prmBuf) return;
	prmBuf.poke(1, 0, P);
	transDirty = true;
	writeGlobals();
}

// ---- transients for the Beats warp mode (Rate = Transient). The voices read them after the globals:
// G + 16 = how many, G + 17.. = their positions in frames. Finding them means analysing the whole sample,
// so it is only done while some slice actually uses that setting, and only when something changed.
var transDirty = true, MAXTRANS = 2000;
function transNeeded() {
	for (var s2 = 0; s2 < MAXS; s2++) if (P[s2 * NP + 2] === 1 && P[s2 * NP + 49] === 0) return true;
	return false;
}
function writeTrans() {
	if (!prmBuf) return;
	transDirty = false;
	var t = [];
	if (frames > 0 && transNeeded()) {
		var keepMaster = masterStart;
		masterStart = 0;                 // the whole sample, whatever the slicing start is
		t = detectTransients(MAXTRANS);
		masterStart = keepMaster;
		// The detector works in steps of HOP frames and backs up a little, which is fine for slicing. For
		// warping, a chunk must start right on the hit, or the hit lands late by that much: move each one to
		// where the sound actually starts (the first sample above a tenth of the local peak).
		for (var ti = 1; ti < t.length; ti++) {
			var seg = smpBuf.peek(1, t[ti], Math.min(HOP * 3, frames - t[ti]));
			if (!seg || !seg.length) continue;
			var pk = 0, q;
			for (q = 0; q < seg.length; q++) if (Math.abs(seg[q]) > pk) pk = Math.abs(seg[q]);
			for (q = 0; q < seg.length; q++) if (Math.abs(seg[q]) > pk * 0.1) break;
			t[ti] = t[ti] + Math.max(0, q - 8);
		}
	}
	prmBuf.poke(1, G + 16, [t.length].concat(t));
}

function sendInfo() {
	var t = starts.length + " slices";
	if (smode === 1 && !edited) t += "  ·  " + DIVNAMES[beatDiv] + " @ " + currentBpm().toFixed(1) + " BPM";
	if (edited) t += "  ·  edited";
	if (GLOB.mono) t += "  ·  mono";
	t += "  ·  " + (bufSR / 1000).toFixed(1) + " kHz";
	if (t !== lastInfo) {
		post("Simplest:", t, "(" + frames + " frames)\n");
		lastInfo = t;
	}
	outlet(1, "info", t);
}

// ---------------------------------------------------------------- UI

// ---- controls. The device's knobs and buttons are Live parameters (automation, mapping), so:
//  - a control is only written when its value really changes (ui), because every write lands in Live's undo
//    history and overrides automation on that control;
//  - control changes are ignored until "arm" (see below).
var uiCache = {};
function ui(name, v, force) {
	if (!force && uiCache[name] === v) return;
	uiCache[name] = v;
	outlet(0, name, v);
}
// arm: sent by the patch a moment after the device has loaded. Before it, Live is still handing back each
// control's stored value (the slice that was selected when the set was saved), which must not be written
// into the slice selected now. After it, the controls show the selected slice and edits count.
var armed = false;
function arm() {
	armed = true;
	uiCache = {};
	pushUI();
}

function pushUI() {
	var b = sel * NP;
	for (var i = 0; i < NP; i++) ui(NAMES[i], i === NOTE ? Math.max(0, noteOf(sel)) : P[b + i]);
	ui("slice", sel + 1);
	outlet(1, "select", sel);
	sendCurve();
	sendFilter();
	sendIcons();
	sendEnv();
	sendFM();
	sendGrainActive();
}

// p <name> <value>: per-slice control changed
function p(name, v) {
	var i = NAMES.indexOf(name);
	if (i < 0 || !armed) return;
	uiCache[name] = v;                // the control that sent this already shows v
	if (name === "ftype") {           // moving in/out of DJ: put the cutoff somewhere sensible
		var prev = P[sel * NP + 6], c = sel * NP + 7;
		if (v === DJ && prev !== DJ) P[c] = DJ_CENTRE;
		else if (prev === DJ && v === 1) P[c] = 20000;
		else if (prev === DJ && v === 2) P[c] = 20;
		if (prmBuf) prmBuf.poke(1, c, P[c]);
	}
	P[sel * NP + i] = v;
	if (prmBuf) prmBuf.poke(1, sel * NP + i, v);
	if (globalMode && i !== NOTE && i !== SOFF) {      // Global mode: the same value for every slice
		spread(i);
		if (name === "ftype") spread(7);               // ...and the cutoff that goes with a new filter type
	}
	if (i === NOTE) sendMap();
	if (name === "mode") outlet(6, "modestate", v);
	if (name === "algo") sendGrainActive();
	if (name === "algo" || name === "brate") { transDirty = true; writeGlobals(); }
	if (CURVE.indexOf(name) >= 0) sendCurve();
	if (name === "ftype" || name === "cutoff" || name === "res" || name === "fkey") sendFilter();
	if (FMNAMES.indexOf(name) >= 0) sendFM();
	if (LOCKGROUPS.envamp.indexOf(name) >= 0 || LOCKGROUPS.envflt.indexOf(name) >= 0 ||
	    LOCKGROUPS.envpitch.indexOf(name) >= 0) sendEnv();
	saveSoon();
}

// ---- Global mode: every edit applies to all slices (except each slice's own note and start position).
// The padlocks only guard Copy / Paste / Randomize, so they are greyed out while it is on.
var globalMode = 1;       // on by default (the Global button sends its real state when the device loads)
function spread(i) {
	var v = P[sel * NP + i];
	for (var s = 0; s < MAXS; s++) {
		if (s === sel) continue;
		P[s * NP + i] = v;
		if (prmBuf) prmBuf.poke(1, s * NP + i, v);
	}
}
function globalmode(v) {
	globalMode = v ? 1 : 0;
	sendLockDim();
}
function sendLockDim() {
	outlet(6, "lockdim", globalMode);     // padlock icons, filter and distortion displays
	outlet(5, "lockdim", globalMode);     // envelope display
	outlet(8, "lockdim", globalMode);     // FM display
}

// pset <name> <value>: change from a display (curve) -> store it AND move the knob
function pset(name, v) {
	p(name, v);
	ui(name, v, true);
}

// The Grain knobs (Stretch, Speed, Grain, Spray) only do something while Stretch is on for the selected
// slice: grey them out (and make them ignore the mouse) when it is off.
// Each Warp mode shows its own knobs under the waveform; the others are hidden.
//   0 Off: none    1 Beats: Stretch, Rate, Loop    2 Texture: Stretch, Speed, Grain, Spray
//   3 Re-Pitch: Stretch    4 Complex: Stretch, Speed, Grain, Formant
// (Rate shares Speed's spot, Loop shares Grain's and Formant shares Spray's.)
function sendGrainActive() {
	var m = Math.round(P[sel * NP + 2]);
	if (m === grainShown) return;
	grainShown = m;
	var grainy = (m === 2 || m === 4);
	var show = { GStretch: m > 0, GSpeed: grainy, SpeedL: grainy, GGrain: grainy, GrainL: grainy,
	             GSpray: m === 2, SprayL: m === 2, GFormant: m === 4, FormantL: m === 4, GRate: m === 1, RateL: m === 1, GLoop: m === 1, LoopL: m === 1 };
	for (var k in show) if (!show[k]) outlet(7, "script", "hide", k);       // hide first, then show: two knobs
	for (var k2 in show) if (show[k2]) outlet(7, "script", "show", k2);     // never sit in one spot at once
}

function sendFilter() {
	var b = sel * NP;
	outlet(4, "filter", P[b + 6], P[b + 7], P[b + 8], P[b + 48]);
}

// envelope display: "env target attack decay sustain release amount"
// envelope display + knobs show the SELECTED slice's envelopes
function ev(key) { return P[sel * NP + NAMES.indexOf(key)]; }

function sendEnv() {
	var pre = ENVPRE[envTarget];                              // the A/D/S/R knobs show the chosen envelope
	ui("eatt", ev(pre + "attack"));
	ui("edec", ev(pre + "decay"));
	var sp = Math.round(ev(pre + "sustain") * 1000) / 10;
	if (!(typeof uiCache.esus === "number" && Math.abs(uiCache.esus - sp) < 0.051)) ui("esus", sp);   // not for rounding alone
	ui("erel", ev(pre + "release"));
	ui("famt", ev("famt"));                            // filter amount knob (percent)
	ui("pamt", ev("pamt"));                            // pitch amount knob (semitones)
	// the two amount knobs share one spot: show the one for the open envelope (none for AMP)
	if (envShown !== envTarget) {
		envShown = envTarget;
		outlet(7, "script", envTarget === 1 ? "show" : "hide", "EFAmt");
		outlet(7, "script", envTarget === 2 ? "show" : "hide", "EPAmt");
		outlet(7, "script", envTarget === 0 ? "hide" : "show", "EAmtL");     // the Amount knob's name
	}
	outlet(5, "env", envTarget, ev(pre + "attack"), ev(pre + "decay"), ev(pre + "sustain"), ev(pre + "release"),
	       ev(pre + "acurve"), ev(pre + "dcurve"), ev(pre + "rcurve"));
	for (var t = 0; t < 3; t++) outlet(5, "lockstate", ENVLOCK[t], locks[ENVLOCK[t]]);
}

// envtarget 0/1/2 (AMP / FILTER / PITCH)
function envtarget(v) { envTarget = Math.max(0, Math.min(2, Math.round(v))); sendEnv(); }

// esetpct <stage> <percent>: from the Sustain knob
function esetpct(stage, v) { eset(stage, v / 100); }
// kset / ksetpct: the same, but sent by the envelope KNOBS. The knob already shows v, so it is not written back
// (writing a rounded copy of its own value back would fight the hand, or the automation, that is moving it).
var ENVKNOB = { attack: "eatt", decay: "edec", sustain: "esus", release: "erel" };
function kset(stage, v) { if (ENVKNOB[stage]) uiCache[ENVKNOB[stage]] = v; eset(stage, v); }
function ksetpct(stage, v) { if (ENVKNOB[stage]) uiCache[ENVKNOB[stage]] = v; eset(stage, v / 100); }

// eset <stage> <value> from the display or the knobs: stage = attack|decay|sustain|release
function eset(stage, v) {
	var key = ENVPRE[envTarget] + stage;
	if (NAMES.indexOf(key) < 0) return;
	p(key, v);                 // p() refreshes the envelope display and knobs
}

function sendFM() {
	var b = sel * NP;
	outlet(8, "fm", P[b + 35], P[b + 36], P[b + 37], P[b + 38]);
	outlet(8, "lockstate", "fm", locks.fm);
}

// fxview 0/1: show the Dist module or the FM module (same spot; both keep running)
function fxview(v) {
	fxView = v ? 1 : 0;
	showFx();
	saveSoon();           // remembered with the set
}
function showFx() {
	var dist = ["DistView", "DistType", "DistAmt", "DistBias", "DistMix", "DistL1", "DistL2", "DistL3", "DistL4"];
	for (var d = 0; d < dist.length; d++) outlet(7, "script", fxView ? "hide" : "show", dist[d]);
	var fm = ["FMView", "FMWave", "FMPitch", "FMFine", "FMAmt", "FML1", "FML2", "FML3", "FML4"];
	for (var i = 0; i < fm.length; i++) outlet(7, "script", fxView ? "show" : "hide", fm[i]);
}

function sendCurve() {
	var b = sel * NP;
	outlet(3, "curve", P[b + 10], P[b + 9], P[b + 18], P[b + 19], P[b + 20]);
}

// copymenu <index>: copy part of the selected slice's settings to every slice
function copymenu(k) {
	k = Math.round(k);
	if (k <= 0 || k >= COPYSETS.length) return;
	if (COPYSETS[k] === "ALL") copyall();
	else {
		var idx = [];
		for (var j = 0; j < COPYSETS[k].length; j++) idx.push(NAMES.indexOf(COPYSETS[k][j]));
		var b = sel * NP;
		for (var s = 0; s < MAXS; s++) {
			if (s === sel) continue;
			for (var q = 0; q < idx.length; q++) P[s * NP + idx[q]] = P[b + idx[q]];
		}
		writeAllParams();
		saveSoon();
	}
	outlet(0, "copymenu", 0);   // back to the menu title
}

// resetmenu <index>: 1 = this slice, 2 = all slices, 3 = all notes (Auto Map)
function resetmenu(k) {
	k = Math.round(k);
	if (k === 1) resetslice();
	else if (k === 2) resetall();
	else if (k === 3) automap();
	outlet(0, "resetmenu", 0);
}

// g <name> <value>: global control changed
function g(name, v) {
	if (!GLOB.hasOwnProperty(name)) return;
	GLOB[name] = v;
	writeGlobals();
	if (name === "mono") sendInfo();
	if (name === "root") { sendMap(); pushUI(); }
}

// select n (1-based)
function select(n) {
	var ns = Math.max(1, starts.length);
	sel = clampi(Math.round(n) - 1, 0, ns - 1);
	pushUI();
}

// "Last Played": the edited slice follows whatever you play
function follow(v) { followOn = v ? 1 : 0; }

function notein(pitch, vel) {
	if (vel <= 0) return;
	if (learnOn) {
		P[sel * NP + NOTE] = Math.round(pitch);
		if (prmBuf) prmBuf.poke(1, sel * NP + NOTE, P[sel * NP + NOTE]);
		learnOn = 0;
		outlet(0, "learn", 0);
		sendMap();
		pushUI();
		saveSoon();
		return;
	}
	if (!followOn) return;
	for (var s = 0; s < starts.length; s++) {
		if (noteOf(s) === Math.round(pitch)) { if (s !== sel) select(s + 1); return; }
	}
}

// zoom from the view's mouse wheel -> update the Zoom box
function zoomset(z) { outlet(0, "zoom", z); }

// which parameter indices a copy/reset may touch, given the module locks
function unlockedIndices(forReset) {
	var out = [];
	for (var i = 0; i < NP; i++) {
		var name = NAMES[i], locked = false, grouped = false;
		for (var gname in LOCKGROUPS) {
			if (LOCKGROUPS[gname].indexOf(name) >= 0) { grouped = true; if (locks[gname]) locked = true; }
		}
		if (locked) continue;
		if (name === "note") continue;                       // notes: use Auto Map
		if (!forReset && NO_COPY.indexOf(i) >= 0) continue;  // start offset is never copied
		if (!grouped && !forReset) continue;
		out.push(i);
	}
	return out;
}

// lock <group> <0/1>  (play, grain, filter, dist)
function lock(group, v) {
	if (!locks.hasOwnProperty(group) || globalMode) return;
	locks[group] = v ? 1 : 0;
	outlet(6, "lockstate", group, locks[group]);
	if (ENVLOCK.indexOf(group) >= 0) outlet(5, "lockstate", group, locks[group]);
	if (group === "fm") outlet(8, "lockstate", group, locks[group]);
	saveSoon();
}

function sendIcons() {
	for (var gname in locks) outlet(6, "lockstate", gname, locks[gname]);
	outlet(6, "linkstate", bpmLink);
	outlet(6, "modestate", P[sel * NP + 3]);
}

// ---- Randomize all: new random settings for every slice, skipping locked modules.
// Ranges are kept musical; edit them here.
function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(weights) {                 // weighted choice -> index
	var t = 0, i;
	for (i = 0; i < weights.length; i++) t += weights[i];
	var r = Math.random() * t;
	for (i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; }
	return weights.length - 1;
}
var RANDOM = {
	mode:    function () { return pick([70, 15, 15]); },
	algo:    function () { return Math.random() < 0.6 ? 2 : Math.floor(Math.random() * 5); },   // mostly Texture
	gate:    function () { return Math.random() < 0.8 ? 1 : 0; },
	pitch:   function () { return Math.random() < 0.5 ? 0 : Math.round(rnd(-12, 12)); },
	gain:    function () { return Math.round(rnd(-9, 0)); },
	pan:     function () { return Math.round(rnd(-35, 35)); },
	choke:   function () { return 0; },
	stretch: function () { return Math.round(Math.exp(rnd(Math.log(0.5), Math.log(2))) * 100) / 100; },
	speed:   function () { return Math.random() < 0.2 ? -Math.round(rnd(50, 150)) : Math.round(rnd(50, 150)); },
	grain:   function () { return Math.round(rnd(20, 200)); },
	spray:   function () { return Math.random() < 0.5 ? 0 : Math.round(rnd(5, 120)); },
	brate:   function () { var r = [0, 1, 2, 2, 2, 3]; return r[Math.floor(Math.random() * r.length)]; },
	bloop:   function () { return Math.floor(rnd(0, 3)); },
	formant: function () { return Math.random() < 0.7 ? 0 : Math.round(rnd(20, 100)); },
	ftype:   function () { return pick([25, 20, 10, 10, 10, 10, 15]); },   // Off, LP, HP, BP, Comb, Formant, DJ
	cutoff:  function () { return Math.round(Math.exp(rnd(Math.log(200), Math.log(16000)))); },
	res:     function () { return Math.round(rnd(0, 70)); },
	fkey:    function () { return Math.random() < 0.7 ? 0 : (Math.random() < 0.8 ? 100 : -100); },
	dtype:   function () { return Math.floor(rnd(0, 6)); },
	drive:   function () { return Math.random() < 0.5 ? 0 : Math.round(rnd(10, 70)); },
	dshape:  function () { return 30; },     // Shape / Bias / Mix have no controls: keep them neutral
	dbias:   function () { return 0; },
	dmix:    function () { return 100; },
	attack:  function () { return Math.round(Math.exp(rnd(Math.log(0.5), Math.log(40))) * 10) / 10; },
	decay:   function () { return Math.round(rnd(50, 1500)); },
	sustain: function () { return Math.random() < 0.5 ? 1 : Math.round(rnd(0, 100)) / 100; },
	release: function () { return Math.round(rnd(20, 1200)); },
	fattack: function () { return Math.round(Math.exp(rnd(Math.log(0.5), Math.log(200))) * 10) / 10; },
	fdecay:  function () { return Math.round(rnd(50, 2000)); },
	fsustain: function () { return Math.round(rnd(0, 100)) / 100; },
	frelease: function () { return Math.round(rnd(20, 1500)); },
	famt:    function () { return Math.random() < 0.5 ? 0 : Math.round(rnd(-50, 80)); },
	pattack: function () { return Math.round(Math.exp(rnd(Math.log(0.5), Math.log(100))) * 10) / 10; },
	pdecay:  function () { return Math.round(rnd(20, 800)); },
	psustain: function () { return Math.random() < 0.7 ? 0 : Math.round(rnd(0, 100)) / 100; },
	prelease: function () { return Math.round(rnd(20, 800)); },
	pamt:    function () { return Math.random() < 0.7 ? 0 : Math.round(rnd(-12, 12)); },
	fmwave:  function () { return Math.floor(rnd(0, 5)); },     // Sine, Tri, Saw, Square, Noise
	fmpitch: function () { var r = [-12, 0, 0, 7, 12, 19, 24]; return r[Math.floor(Math.random() * r.length)]; },
	fmfine:  function () { return Math.random() < 0.7 ? 0 : Math.round(rnd(-25, 25)); },
	fmamt:   function () { return Math.random() < 0.75 ? 0 : Math.round(rnd(5, 60)); }
};

function randomizeall() {
	if (!armed) return;       // not while a set is loading (Live replays the buttons' stored state)
	for (var gname in LOCKGROUPS) {
		if (locks[gname]) continue;
		var names = LOCKGROUPS[gname];
		for (var s = 0; s < MAXS; s++) {
			for (var q = 0; q < names.length; q++) {
				var fn = RANDOM[names[q]];
				if (fn) P[s * NP + NAMES.indexOf(names[q])] = fn();
			}
		}
	}
	writeAllParams();
	pushUI();
	saveSoon();
}

// Copy: remember the selected slice's settings.  Paste: put them on the selected slice (locks respected).
function copy() {
	if (!armed) return;       // not while a set is loading (Live replays the buttons' stored state)
	clip = P.slice(sel * NP, sel * NP + NP);
}

function paste() {
	if (!armed) return;       // not while a set is loading (Live replays the buttons' stored state)
	if (!clip) return;
	var idx = unlockedIndices(false);
	for (var q = 0; q < idx.length; q++) P[sel * NP + idx[q]] = clip[idx[q]];
	writeAllParams();
	pushUI();
	saveSoon();
}

function copyall() {
	if (!armed) return;       // not while a set is loading (Live replays the buttons' stored state)
	var idx = unlockedIndices(false), b = sel * NP;
	for (var s = 0; s < MAXS; s++) {
		if (s === sel) continue;
		for (var q = 0; q < idx.length; q++) P[s * NP + idx[q]] = P[b + idx[q]];
	}
	writeAllParams();
	saveSoon();
}

function resetslice() {
	var idx = unlockedIndices(true);
	for (var q = 0; q < idx.length; q++) P[sel * NP + idx[q]] = DEF[idx[q]];
	writeAllParams();
	sendMap();
	pushUI();
	saveSoon();
}

function resetall() {
	var idx = unlockedIndices(true);
	for (var s = 0; s < MAXS; s++) for (var q = 0; q < idx.length; q++) P[s * NP + idx[q]] = DEF[idx[q]];
	writeAllParams();
	sendMap();
	pushUI();
	saveSoon();
}

function resetAllParams() {
	P = [];
	for (var s = 0; s < MAXS; s++) {
		for (var i = 0; i < NP; i++) P.push(DEF[i]);
	}
}

// ---------------------------------------------------------------- persistence (via [pattr @bindto brain])
// Telling Live that the saved state changed makes it fetch the whole state (getvalueof: up to several thousand
// numbers) and store it. That used to happen on every single step of a knob, so a knob being dragged or
// automated did it dozens of times a second on the thread that also runs Live's interface. Now the changes
// are gathered: Live is told once, SAVE_MS after the last change.
var SAVE_MS = 250;
var saveTask = null;
var savePending = false;
function saveNow() { savePending = false; notifyclients(); }
function saveSoon() {
	savePending = true;
	if (!saveTask) saveTask = new Task(saveNow, this);
	saveTask.cancel();
	saveTask.schedule(SAVE_MS);
}

// [3, ntriplets, (slice, param, value) x n, frames, masterStart, edited 0/1, nstarts, starts...]

function getvalueof() {
	var trip = [];
	for (var s = 0; s < MAXS; s++) {
		for (var i = 0; i < NP; i++) {
			var v = P[s * NP + i];
			if (Math.abs(v - DEF[i]) > 1e-6) trip.push(s, i, v);
		}
	}
	var lk = [];
	for (var li = 0; li < LOCKKEYS.length; li++) lk.push(locks[LOCKKEYS[li]]);
	var out = [13, trip.length / 3].concat(trip, [frames, masterStart, 0], [lk.length], lk, [3, bpmLink, fxView, anchorBpm]);
	if (edited) out = out.concat([1, starts.length], starts);
	else out.push(0);
	out.push(2);                                       // two paths follow, each as [length, character codes...]
	var paths = [dropPath, samplePath];
	for (var pi = 0; pi < paths.length; pi++) {
		out.push(paths[pi].length);
		for (var ci = 0; ci < paths[pi].length; ci++) out.push(paths[pi].charCodeAt(ci));
	}
	return out;
}

function setvalueof() {
	var a = arrayfromargs(arguments);
	resetAllParams();
	if (a.length >= 2 && (a[0] >= 3 && a[0] <= 13)) {
		var oldNP = a[0] <= 5 ? 21 : (a[0] === 6 ? 30 : (a[0] <= 8 ? 35 : (a[0] === 9 ? 39 : (a[0] === 10 ? 48 : NP))));
		var oldAlgo = a[0] < 12;     // before the Warp menu, "Stretch on" was 1; that engine is now Texture = 2   // params per slice in older versions
		if (a[0] < 9) for (var gs = 0; gs < MAXS; gs++) P[gs * NP + 4] = 0;   // older sets: gate default was off
		if (a[0] < 13) for (var ws = 0; ws < MAXS; ws++) P[ws * NP + 2] = 0;  // older sets: Warp default was Off
		var n = Math.round(a[1]);
		var k = 2;
		for (var t = 0; t < n && k + 2 < a.length; t++, k += 3) {
			if (a[k + 1] >= oldNP) continue;
			setP(a[k], a[k + 1], (oldAlgo && a[k + 1] === 2 && a[k + 2] > 0.5) ? 2 : a[k + 2]);
		}
		var fr = a[k], ms = a[k + 1] || 0;
		if (a[0] >= 4) {                      // envelope block (older sets only): apply to every slice
			var ne = Math.round(a[k + 2]);
			for (var e = 0; e < ne && e < ENVKEYS.length; e++) {
				var ei = NAMES.indexOf(ENVKEYS[e]), val = a[k + 3 + e];
				if (ENVKEYS[e] === "famt") val = val * 100;      // was a fraction, now percent
				for (var sl = 0; sl < MAXS; sl++) P[sl * NP + ei] = val;
			}
			k += 1 + ne;
		}
		if (a[0] >= 5) {                      // module locks
			var nl = Math.round(a[k + 2]);
			var keys = a[0] >= 7 ? LOCKKEYS : ["play", "grain", "filter", "dist", "env"];
			for (var li = 0; li < nl && li < keys.length; li++) {
				var on = a[k + 3 + li] ? 1 : 0;
				if (keys[li] === "env") { locks.envamp = locks.envflt = locks.envpitch = on; }
				else locks[keys[li]] = on;
			}
			k += 1 + nl;
		}
		if (a[0] >= 8) {                      // flags: BPM link
			var nf = Math.round(a[k + 2]);
			if (nf >= 1) bpmLink = a[k + 3] ? 1 : 0;
			if (nf >= 2) { fxView = a[k + 4] ? 1 : 0; if (ready) showFx(); }
			anchorBpm = (nf >= 3 && a[k + 5] > 0) ? a[k + 5] : 0;
			k += 1 + nf;
		}
		var ed = a[k + 2];
		var tail = ed === 1 ? k + 4 + Math.round(a[k + 3]) : k + 3;      // where the saved paths start (if any)
		if (tail < a.length && Math.round(a[tail]) === 2) {
			var got = [], q = tail + 1;
			for (var pn = 0; pn < 2 && q < a.length; pn++) {
				var len = Math.round(a[q]), str = "";
				for (var cc = 0; cc < len && q + 1 + cc < a.length; cc++) str += String.fromCharCode(Math.round(a[q + 1 + cc]));
				got.push(str);
				q += 1 + len;
			}
			if (got.length === 2) {
				dropPath = got[0];
				samplePath = got[1];
				if (samplePath && samplePath !== dropPath) {
					restoreUntil = Date.now() + 8000;
					if (ready) loadPath(samplePath);
				}
			}
		}
		if (fr > 0) {
			pending = { frames: fr, master: ms, starts: null };
			if (ed === 1) {
				var ns = Math.round(a[k + 3]);
				pending.starts = a.slice(k + 4, k + 4 + ns);
			}
			if (smpBuf && smpBuf.framecount() === fr) doSlice();
		}
	}
	writeAllParams();
	sendMap();
	pushUI();
}

function setP(s, i, v) {
	s = Math.round(s); i = Math.round(i);
	if (s >= 0 && s < MAXS && i >= 0 && i < NP) P[s * NP + i] = v;
}

// ---------------------------------------------------------------- utils

function clampi(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
