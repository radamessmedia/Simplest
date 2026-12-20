// Simplest brain: slicing, marker edits, per-slice parameter storage, UI sync, persistence.
// Classic [js] (ES5) so it runs in Max 8 and Max 9.

autowatch = 1;
inlets = 1;
outlets = 2;
setinletassist(0, "messages from UI and patch");
setoutletassist(0, "UI updates: name value");
setoutletassist(1, "to waveform view");

var NP = 15;          // params per slice (must match the gen~ voice)
var MAXS = 128;       // max slices
var G = MAXS * NP;    // index of globals in the params buffer

var NAMES = ["pitch", "stretch", "algo", "mode", "gate", "gain", "ftype", "cutoff",
             "res", "drive", "dtype", "pan", "grain", "spray", "speed"];
var DEF   = [0, 1, 0, 0, 0, 0, 0, 20000,
             0, 0, 0, 0, 60, 0, 100];

var P = [];
var GLOB = { root: 36, attack: 1, release: 60 };

var smpBuf = null, slcBuf = null, prmBuf = null;
var sel = 0;
var smode = 0;        // 0 = region (equal), 1 = beat grid, 2 = transient
var nreg = 16;
var sensVal = 50;
var beatDiv = 4;      // index into DIVS
var DIVS = [4, 2, 1, 0.5, 0.25, 0.125];   // beats per slice: 1 bar, 1/2, 1/4, 1/8, 1/16, 1/32
var DIVNAMES = ["1 bar", "1/2", "1/4", "1/8", "1/16", "1/32"];
var sampleBpm = 0;    // 0 = auto (guess from length and Live's tempo)
var liveTempo = 120;
var followOn = 0;
var starts = [], ends = [];
var frames = 0, bufSR = 44100;
var envDb = null;     // cached energy envelope for transient detection
var HOP = 256;
var edited = false;   // markers were moved/added/deleted by hand
var pending = null;   // saved markers waiting for the sample to load {frames, starts}
var lastInfo = "";

resetAllParams();

// ---------------------------------------------------------------- setup

function init(sampleName, slicesName, paramsName) {
	smpBuf = new Buffer(sampleName);
	slcBuf = new Buffer(slicesName);
	prmBuf = new Buffer(paramsName);
	envDb = null;
	writeAllParams();
	doSlice();
}

function loaded() {
	envDb = null;
	edited = false;
	outlet(1, "reload");
	doSlice();
}

// ---------------------------------------------------------------- slicing controls

function slicemode(v) { smode = clampi(Math.round(v), 0, 2); rebuild(); }
function nslices(v) { nreg = clampi(Math.round(v), 1, MAXS); if (smode === 0) rebuild(); }
function sens(v) { sensVal = v; if (smode === 2) rebuild(); }
function division(v) { beatDiv = clampi(Math.round(v), 0, DIVS.length - 1); if (smode === 1) rebuild(); }
function samplebpm(v) { sampleBpm = Math.max(0, v); if (smode === 1) rebuild(); }
function tempo(v) { if (v > 0) { liveTempo = v; if (smode === 1 && sampleBpm <= 0 && !edited) rebuild(); } }

// changing a slicing setting discards hand-edited markers
function rebuild() { edited = false; doSlice(); }

function doSlice() {
	if (!smpBuf) return;
	frames = smpBuf.framecount();
	var lenms = 0;
	try { lenms = smpBuf.length(); } catch (err) { lenms = 0; }
	bufSR = (lenms > 0 && frames > 0) ? frames / (lenms / 1000) : 44100;

	if (pending && frames > 0 && pending.frames === frames) {
		starts = pending.starts.slice(0);
		edited = true;
		pending = null;
	} else if (!edited) {
		starts = [];
		if (frames > 0) {
			if (smode === 0) starts = regionStarts();
			else if (smode === 1) starts = beatStarts();
			else starts = detectTransients();
		}
	}
	commitSlices();
}

function commitSlices() {
	ends = [];
	for (var j = 0; j < starts.length; j++) ends.push(j + 1 < starts.length ? starts[j + 1] : frames);
	if (sel >= starts.length) sel = Math.max(0, starts.length - 1);
	writeSlices();
	writeGlobals();
	outlet(1, ["slices", frames].concat(starts));
	sendInfo();
	pushUI();
}

function regionStarts() {
	var out = [];
	for (var i = 0; i < nreg; i++) out.push(Math.floor(i * frames / nreg));
	return out;
}

function currentBpm() {
	if (sampleBpm > 0) return sampleBpm;
	var lenSec = frames / bufSR;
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
		var s = Math.round(i * step);
		if (s >= frames - 32) break;
		out.push(s);
	}
	return out.length ? out : [0];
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

function detectTransients() {
	if (!envDb) buildEnvelope();
	var e = envDb;
	var thr = 14 - sensVal * 0.12;          // sensitivity 0..100 -> 14..2 dB rise
	var floorDb = -55;
	var minGap = Math.max(1, Math.round(0.05 * bufSR / HOP));   // 50 ms
	var out = [0];
	var last = 0;
	for (var h = 4; h < e.length; h++) {
		var avg = (e[h - 1] + e[h - 2] + e[h - 3] + e[h - 4]) / 4;
		if (e[h] > floorDb && e[h] - avg > thr && h - last >= minGap) {
			var at = Math.max(0, (h - 1) * HOP);   // back up one hop so the attack isn't clipped
			if (at > out[out.length - 1]) out.push(at);
			last = h;
			if (out.length >= MAXS) break;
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
	notifyclients();
}

function addmarker(f) {
	f = Math.round(f);
	if (starts.length >= MAXS || f <= 32 || f >= frames - 32) return;
	for (var i = 0; i < starts.length; i++) if (Math.abs(starts[i] - f) < 32) return;
	starts.push(f);
	starts.sort(function (a, b) { return a - b; });
	edited = true;
	commitSlices();
	notifyclients();
}

function delmarker(i) {
	i = Math.round(i);
	if (i <= 0 || i >= starts.length) return;
	starts.splice(i, 1);
	edited = true;
	commitSlices();
	notifyclients();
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
	prmBuf.poke(1, G, [bufSR, starts.length, GLOB.root, GLOB.attack, GLOB.release]);
}

function writeAllParams() {
	if (!prmBuf) return;
	prmBuf.poke(1, 0, P);
	writeGlobals();
}

function sendInfo() {
	var t = starts.length + " slices";
	if (smode === 1 && !edited) t += "  ·  " + DIVNAMES[beatDiv] + " @ " + currentBpm().toFixed(1) + " BPM";
	if (edited) t += "  ·  edited";
	t += "  ·  " + (bufSR / 1000).toFixed(1) + " kHz";
	if (t !== lastInfo) {
		post("Simplest:", t, "(" + frames + " frames)\n");
		lastInfo = t;
	}
	outlet(1, "info", t);
}

// ---------------------------------------------------------------- UI

function pushUI() {
	var b = sel * NP;
	for (var i = 0; i < NP; i++) outlet(0, NAMES[i], P[b + i]);
	outlet(0, "slice", sel + 1);
	outlet(1, "select", sel);
}

// p <name> <value>: per-slice control changed
function p(name, v) {
	var i = NAMES.indexOf(name);
	if (i < 0) return;
	P[sel * NP + i] = v;
	if (prmBuf) prmBuf.poke(1, sel * NP + i, v);
	notifyclients();
}

// g <name> <value>: global control changed
function g(name, v) {
	if (!GLOB.hasOwnProperty(name)) return;
	GLOB[name] = v;
	writeGlobals();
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
	if (!followOn || vel <= 0) return;
	var s = Math.round(pitch - GLOB.root);
	if (s >= 0 && s < starts.length && s !== sel) select(s + 1);
}

// zoom from the view's mouse wheel -> update the Zoom box
function zoomset(z) { outlet(0, "zoom", z); }

function copyall() {
	var b = sel * NP;
	for (var s = 0; s < MAXS; s++) {
		if (s === sel) continue;
		for (var i = 0; i < NP; i++) P[s * NP + i] = P[b + i];
	}
	writeAllParams();
	notifyclients();
}

function resetslice() {
	for (var i = 0; i < NP; i++) P[sel * NP + i] = DEF[i];
	writeAllParams();
	pushUI();
	notifyclients();
}

function resetall() {
	resetAllParams();
	writeAllParams();
	pushUI();
	notifyclients();
}

function resetAllParams() {
	P = [];
	for (var s = 0; s < MAXS; s++) {
		for (var i = 0; i < NP; i++) P.push(DEF[i]);
	}
}

// ---------------------------------------------------------------- persistence (via [pattr @bindto brain])
// [version 2, ntriplets, (slice, param, value) x n, edited 0/1, frames, nstarts, starts...]

function getvalueof() {
	var trip = [];
	for (var s = 0; s < MAXS; s++) {
		for (var i = 0; i < NP; i++) {
			var v = P[s * NP + i];
			if (Math.abs(v - DEF[i]) > 1e-6) trip.push(s, i, v);
		}
	}
	var out = [2, trip.length / 3].concat(trip);
	if (edited) out = out.concat([1, frames, starts.length], starts);
	else out.push(0);
	return out;
}

function setvalueof() {
	var a = arrayfromargs(arguments);
	resetAllParams();
	if (a.length >= 2 && a[0] === 2) {
		var n = Math.round(a[1]);
		var k = 2;
		for (var t = 0; t < n && k + 2 < a.length; t++, k += 3) setP(a[k], a[k + 1], a[k + 2]);
		if (a[k] === 1 && k + 2 < a.length) {
			var fr = a[k + 1], ns = Math.round(a[k + 2]);
			pending = { frames: fr, starts: a.slice(k + 3, k + 3 + ns) };
			if (smpBuf && smpBuf.framecount() === fr) doSlice();
		}
	}
	writeAllParams();
	pushUI();
}

function setP(s, i, v) {
	s = Math.round(s); i = Math.round(i);
	if (s >= 0 && s < MAXS && i >= 0 && i < NP) P[s * NP + i] = v;
}

// ---------------------------------------------------------------- utils

function clampi(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
