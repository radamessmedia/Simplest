// Simplest filter display: frequency response of the selected slice's filter.
//
//   click the type name (top left)   next filter type
//   drag left / right                Cutoff (DJ: left = low-pass, centre = off, right = high-pass;
//                                    Formant: the vowel A-E-I-O-U)
//   drag up / down                   Resonance
//   padlock (bottom left)            lock the filter module
//
// The responses approximate what the voice does (simplest_voice.genexpr).

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var TYPES = ["Off", "LP", "HP", "BP", "Comb", "Formant", "DJ"];   // index = value sent to the voice
var SHORT = ["Off", "LP", "HP", "BP", "Comb", "Form", "DJ"];       // labels on the 30px type button
var CYCLE = [6, 1, 2, 3, 4, 5, 0];                                  // order the type label steps through
var ftype = 6, cutoff = 632.46, res = 0;   // res in % (0-100)
var LOCKGROUP = "filter";
var drag = null;
var FMIN = 20, FMAX = 20000, DBMIN = -36, DBMAX = 24;

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.16, 0.165, 0.19, 1];       // module background
var C_PLOT   = [0.075, 0.078, 0.10, 1];      // plot area
var C_GRID   = [0.62, 0.65, 0.96, 0.10];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_OFF    = [0.62, 0.65, 0.96, 0.35];
var C_TEXT   = [0.80, 0.82, 1.00, 0.8];
var C_DOT    = [1.00, 1.00, 1.00, 0.9];
var C_BORDER = [0.62, 0.65, 0.96, 0.25];

// "filter type cutoff res" from the brain
var fkey = 0;                          // keytrack (%), shown as a readout only
function filter(t, c, r, k) { ftype = Math.round(t); cutoff = c; res = r; fkey = k || 0; mgraphics.redraw(); }

// ---- padlock (bottom left): lock this module
var locked = 0;
function lockstate(g, v) { if (String(g) === LOCKGROUP) { locked = v ? 1 : 0; mgraphics.redraw(); } }
function lockRect(h) { return [4, h - 17, 13, 13]; }
// Global mode: the padlocks have no job (every edit goes to every slice), so they are greyed out and ignore clicks
var lockDim = 0;
function lockdim(v) { lockDim = v ? 1 : 0; mgraphics.redraw(); }
function drawLock(h) {
	drawLockInner(h);
	if (!lockDim) return;
	var lr = lockRect(h);
	mgraphics.set_source_rgba(C_PLOT[0], C_PLOT[1], C_PLOT[2], 0.72);
	mgraphics.rectangle(lr[0] - 1, lr[1] - 1, lr[2] + 2, lr[3] + 2);
	mgraphics.fill();
}
function clickLock(x, y, h) {
	if (lockDim) return inRect(x, y, lockRect(h));     // swallow the click, change nothing
	return clickLockInner(x, y, h);
}

function drawLockInner(h) {
	var lr = lockRect(h);
	if (locked) mgraphics.set_source_rgba(0.62, 0.65, 0.96, 1); else mgraphics.set_source_rgba(0.11, 0.115, 0.14, 1);
	mgraphics.rectangle_rounded(lr[0], lr[1], lr[2], lr[3], 3, 3);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.62, 0.65, 0.96, 0.6);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(lr[0], lr[1], lr[2], lr[3], 3, 3);
	mgraphics.stroke();
	if (locked) mgraphics.set_source_rgba(0.08, 0.08, 0.1, 1); else mgraphics.set_source_rgba(0.62, 0.65, 0.96, 0.8);
	var cx = lr[0] + lr[2] / 2, cy = lr[1] + lr[3] / 2;
	mgraphics.rectangle(cx - 3.5, cy - 0.5, 7, 4.5);
	mgraphics.fill();
	mgraphics.set_line_width(1.2);
	mgraphics.arc(cx, cy - 0.5, 2.3, Math.PI, locked ? 2 * Math.PI : 1.75 * Math.PI);
	mgraphics.stroke();
}
function clickLockInner(x, y, h) {
	var r = lockRect(h);
	if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) {
		locked = locked ? 0 : 1;
		outlet(0, "lock", LOCKGROUP, locked);
		mgraphics.redraw();
		return true;
	}
	return false;
}


// the response curve for the current type / cutoff / resonance, as plot points
function curvePts(w, h) {
	var N = Math.max(40, Math.round(w)), pts = [];
	for (var i = 0; i <= N; i++) {
		var f = x2f(w * i / N, w);
		var db = 20 * Math.log(Math.max(1e-6, mag(f))) / Math.LN10;
		db = Math.max(DBMIN, Math.min(DBMAX, db));
		pts.push([w * i / N, (DBMAX - db) / (DBMAX - DBMIN) * h]);
	}
	return pts;
}

// ---- live cutoff: the voices report where their filter is right now (see the gen~ code, "fcrep")
var playBuf = null, live = [], MAXV = 8;
var C_LIVE = [0.22, 1.00, 0.08, 0.9];      // neon green, like the filter envelope
var liveTask = new Task(pollLive, this);
liveTask.interval = 40;
function playbuf(name) { playBuf = new Buffer(name); liveTask.repeat(); }
function pollLive() {
	if (!playBuf) return;
	var pos = playBuf.peek(1, 0, MAXV), fc = playBuf.peek(3, 0, MAXV), now = [];
	if (typeof pos === "number") pos = [pos];
	if (typeof fc === "number") fc = [fc];
	if (!pos || !fc) return;
	for (var i = 0; i < pos.length; i++) if (pos[i] >= 0 && fc[i] >= 20) now.push(Math.round(fc[i] * 10) / 10);
	var same = now.length === live.length;
	for (var j = 0; same && j < now.length; j++) if (now[j] !== live[j]) same = false;
	if (!same) { live = now; mgraphics.redraw(); }
}

function f2x(f, w) { return Math.log(f / FMIN) / Math.log(FMAX / FMIN) * w; }
function x2f(x, w) { return FMIN * Math.pow(FMAX / FMIN, Math.max(0, Math.min(1, x / w))); }

// band-pass magnitude (unity at fc), k = damping
function bpMag(f, fc, k) { var w = f / fc; return k * w / Math.sqrt((1 - w * w) * (1 - w * w) + (k * w) * (k * w)); }

var VOWELS = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]];
function formants() {
	var v = Math.max(0, Math.min(4, Math.log(cutoff / 20) / Math.LN2 / (Math.log(1000) / Math.LN2) * 4));
	var i = Math.min(Math.floor(v), 3), fr = v - i, out = [];
	for (var b = 0; b < 3; b++) out.push(VOWELS[i][b] + (VOWELS[i + 1][b] - VOWELS[i][b]) * fr);
	return out;
}

// DJ: map the cutoff position to LP / bypass / HP (same as the voice)
function djMode() {
	var d = Math.max(0, Math.min(1, Math.log(cutoff / 20) / Math.log(1000))) * 2 - 1;
	if (d < -0.02) return [1, 20 * Math.pow(1000, d + 1)];
	if (d > 0.02) return [2, 20 * Math.pow(1000, d)];
	return [0, cutoff];
}

function mag(f) {
	var r = res * 0.01;
	var mode = ftype, fc = cutoff;
	if (ftype === 6) { var dm = djMode(); mode = dm[0]; fc = dm[1]; if (mode === 0) return 1; }
	if (mode === 1 || mode === 2 || mode === 3) {
		var k = 2 - 1.96 * r, w = f / fc;
		var den = Math.sqrt((1 - w * w) * (1 - w * w) + (k * w) * (k * w));
		if (mode === 1) return 1 / den;
		if (mode === 2) return (w * w) / den;
		return (k * w) / den / k;            // BP output as the voice uses it (peak 1/k)
	}
	if (ftype === 4) {                       // feedback comb, period = 1/cutoff
		var fb = 0.5 + 0.49 * r, ph = 2 * Math.PI * f / cutoff;
		var re = 1 - fb * Math.cos(ph), im = fb * Math.sin(ph);
		return (1 - fb * 0.85) / Math.sqrt(re * re + im * im);
	}
	if (ftype === 5) {
		var fk = Math.max(0.03, Math.min(1, 0.5 - 0.45 * r)), F = formants();
		return (bpMag(f, F[0], fk) + 0.6 * bpMag(f, F[1], fk) + 0.35 * bpMag(f, F[2], fk)) * 1.2;
	}
	return 1;
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

function paint() {
	var W = mgraphics.size[0], H = mgraphics.size[1];
	var w = W, h = H;                                // the plot is the whole box
	rgba(C_PLOT);
	mgraphics.rectangle(0, 0, W, H);
	mgraphics.fill();


	var pts = curvePts(w, h);
	if (ftype > 0) {
		mgraphics.move_to(0, h);
		for (var k = 0; k < pts.length; k++) mgraphics.line_to(pts[k][0], pts[k][1]);
		mgraphics.line_to(w, h);
		mgraphics.close_path();
		rgba(C_FILL);
		mgraphics.fill();
	}
	mgraphics.move_to(pts[0][0], pts[0][1]);
	for (var q = 1; q < pts.length; q++) mgraphics.line_to(pts[q][0], pts[q][1]);
	rgba(ftype > 0 ? C_CURVE : C_OFF);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();

	// the filter as it is right now for each playing note (after the filter envelope and keytrack):
	// a neon-green outline that moves while the note sounds
	if (ftype > 0 && live.length) {
		var keep = cutoff;
		for (var li = 0; li < live.length; li++) {
			if (Math.abs(Math.log(live[li] / keep)) < 0.01) continue;      // same as the knob: nothing to add
			cutoff = live[li];
			var lp = curvePts(w, h);
			mgraphics.move_to(lp[0][0], lp[0][1]);
			for (var lq = 1; lq < lp.length; lq++) mgraphics.line_to(lp[lq][0], lp[lq][1]);
			rgba(C_LIVE);
			mgraphics.set_line_width(1.2);
			mgraphics.stroke();
		}
		cutoff = keep;
	}

	// handle at cutoff / resonance
	if (ftype > 0) {
		var hx = f2x(cutoff, w), hy = h - 6 - (h - 12) * res / 100;   // (plot coordinates)
		rgba(C_DOT);
		mgraphics.ellipse(hx - 3, hy - 3, 6, 6);
		mgraphics.fill();
	}

	// header (drawn over the plot): type button snapped to the top-left corner (same as the FM/DIST toggle),
	// values (right)
	var tr = typeRect();
	mgraphics.set_source_rgba(0.24, 0.25, 0.35, 1);
	mgraphics.rectangle(tr[0], tr[1], tr[2], tr[3]);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.88, 0.90, 1.00, 1);
	mgraphics.select_font_face("Arial Bold");      // same bold lettering as the knob names
	mgraphics.set_font_size(9);
	var tl = SHORT[ftype] || "Off", tlw = mgraphics.text_measure(tl)[0];
	mgraphics.move_to(Math.round(tr[0] + (tr[2] - tlw) / 2), Math.round(tr[1] + (tr[3] + 9 * 0.7) / 2));
	mgraphics.show_text(tl);
	mgraphics.select_font_face("Arial");           // the readout on the right stays regular
	mgraphics.set_font_size(8.5);
	rgba(C_TEXT);
	// readouts for the knobs on the right (they show names only): cutoff top right; resonance and keytrack bottom right
	if (ftype !== 0) {
		var lab = ftype === 5 ? vowelName() : (ftype === 6 ? djLabel() : fmtHz(cutoff));
		var tw = mgraphics.text_measure(lab)[0];
		mgraphics.move_to(w - tw - 4, 10.5);
		mgraphics.show_text(lab);
		var lab2 = "Q" + Math.round(res) + (Math.abs(fkey) > 0.5 ? " K" + (fkey > 0 ? "+" : "") + Math.round(fkey) : "");
		var tw2 = mgraphics.text_measure(lab2)[0];
		mgraphics.move_to(w - tw2 - 4, h - 6);
		mgraphics.show_text(lab2);
	}

	drawLock(h);
}

function typeRect() { return [0, 0, 30, 14]; }
function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
function djLabel() { var m = djMode(); return m[0] === 0 ? "off" : (m[0] === 1 ? "LP " : "HP ") + fmtHz(m[1]); }

function vowelName() {
	var v = Math.max(0, Math.min(4, Math.log(cutoff / 20) / Math.log(1000) * 4));
	return ["A", "E", "I", "O", "U"][Math.round(v)];
}
function fmtHz(f) { return f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1) + "k" : Math.round(f) + "Hz"; }

function onclick(x, y) {
	var h = mgraphics.size[1];
	if (inRect(x, y, typeRect())) { nextType(); drag = null; return; }
	if (clickLock(x, y, h)) { drag = null; return; }
	drag = { x: x, y: y, c: cutoff, r: res };
}

function nextType() {
	var i = CYCLE.indexOf(ftype);
	ftype = CYCLE[(i + 1) % CYCLE.length];
	outlet(0, "pset", "ftype", ftype);
	mgraphics.redraw();
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag) return;
	var w = mgraphics.size[0];
	var nc = x2f(f2x(drag.c, w) + (x - drag.x), w);
	var nr = Math.max(0, Math.min(100, drag.r - (y - drag.y) * 0.8));
	if (Math.abs(nc - cutoff) > 0.01) { cutoff = nc; outlet(0, "pset", "cutoff", Math.round(nc * 10) / 10); }
	if (Math.abs(nr - res) > 0.01) { res = nr; outlet(0, "pset", "res", Math.round(nr * 10) / 10); }
	mgraphics.redraw();
	if (!button) drag = null;
}
ondrag.local = 1;


