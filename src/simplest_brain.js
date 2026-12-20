// Simplest brain: slicing, per-slice parameter storage, UI sync, Live-set persistence.
// Classic [js] (ES5) so it runs in Max 8 and Max 9.

autowatch = 1;
inlets = 1;
outlets = 2;
setinletassist(0, "messages from UI and patch");
setoutletassist(0, "UI updates: name value");
setoutletassist(1, "to waveform view");

var NP = 12;          // params per slice (must match the gen~ voice)
var MAXS = 128;       // max slices
var G = MAXS * NP;    // index of globals in the params buffer

var NAMES = ["pitch", "stretch", "algo", "mode", "gate", "gain",
             "ftype", "cutoff", "res", "drive", "dtype", "pan"];
var DEF   = [0, 1, 0, 0, 0, 0,
             0, 20000, 0, 0, 0, 0];

var P = [];
var GLOB = { root: 36, attack: 1, release: 60, grain: 60 };

var smpBuf = null, slcBuf = null, prmBuf = null;
var sel = 0;
var smode = 0;        // 0 = region (equal), 1 = transient
var nreg = 16;
var sensVal = 50;
var followOn = 0;
var starts = [], ends = [];
var frames = 0, bufSR = 44100;
var envDb = null;     // cached energy envelope for transient detection
var HOP = 256;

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
	outlet(1, "reload");
	doSlice();
}

// ---------------------------------------------------------------- slicing

function slicemode(v) { smode = v ? 1 : 0; doSlice(); }
function nslices(v) { nreg = clampi(Math.round(v), 1, MAXS); if (smode === 0) doSlice(); }
function sens(v) { sensVal = v; if (smode === 1) doSlice(); }

function doSlice() {
	if (!smpBuf) return;
	frames = smpBuf.framecount();
	var lenms = 0;
	try { lenms = smpBuf.length(); } catch (err) { lenms = 0; }
	bufSR = (lenms > 0 && frames > 0) ? frames / (lenms / 1000) : 44100;
	starts = [];
	if (frames > 0) {
		if (smode === 0) {
			for (var i = 0; i < nreg; i++) starts.push(Math.floor(i * frames / nreg));
		} else {
			starts = detectTransients();
		}
	}
	ends = [];
	for (var j = 0; j < starts.length; j++) {
		ends.push(j + 1 < starts.length ? starts[j + 1] : frames);
	}
	if (sel >= starts.length) sel = Math.max(0, starts.length - 1);
	writeSlices();
	writeGlobals();
	outlet(1, ["slices", frames].concat(starts));
	outlet(1, "info", starts.length, Math.round(bufSR));
	post("Simplest:", frames, "frames,", starts.length, "slices,", Math.round(bufSR), "Hz\n");
	pushUI();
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
	prmBuf.poke(1, G, [bufSR, starts.length, GLOB.root, GLOB.attack, GLOB.release, GLOB.grain]);
}

function writeAllParams() {
	if (!prmBuf) return;
	prmBuf.poke(1, 0, P);
	writeGlobals();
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

function follow(v) { followOn = v ? 1 : 0; }

function notein(pitch, vel) {
	if (!followOn || vel <= 0) return;
	var s = Math.round(pitch - GLOB.root);
	if (s >= 0 && s < starts.length && s !== sel) select(s + 1);
}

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
// Stored sparsely: version, then triplets of slice, param, value for non-default values.

function getvalueof() {
	var out = [1];
	for (var s = 0; s < MAXS; s++) {
		for (var i = 0; i < NP; i++) {
			var v = P[s * NP + i];
			if (Math.abs(v - DEF[i]) > 1e-6) out.push(s, i, v);
		}
	}
	return out;
}

function setvalueof() {
	var a = arrayfromargs(arguments);
	resetAllParams();
	for (var k = 1; k + 2 < a.length; k += 3) {
		var s = Math.round(a[k]), i = Math.round(a[k + 1]);
		if (s >= 0 && s < MAXS && i >= 0 && i < NP) P[s * NP + i] = a[k + 2];
	}
	writeAllParams();
	pushUI();
}

// ---------------------------------------------------------------- utils

function clampi(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
