// Simplest filter display: frequency response of the selected slice's filter.
//
//   drag left / right   Cutoff (for Formant: the vowel, A-E-I-O-U)
//   drag up / down      Resonance
//   double-click        next filter type
//
// The responses approximate what the voice does (simplest_voice.genexpr).

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var TYPES = ["Off", "LP", "HP", "BP", "Comb", "Formant"];
var ftype = 0, cutoff = 20000, res = 0;   // res in % (0-100)
var drag = null;
var FMIN = 20, FMAX = 20000, DBMIN = -36, DBMAX = 24;

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.075, 0.078, 0.10, 1];
var C_GRID   = [0.62, 0.65, 0.96, 0.10];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_OFF    = [0.62, 0.65, 0.96, 0.35];
var C_TEXT   = [0.80, 0.82, 1.00, 0.8];
var C_DOT    = [1.00, 1.00, 1.00, 0.9];
var C_BORDER = [0.62, 0.65, 0.96, 0.55];

// "filter type cutoff res" from the brain
function filter(t, c, r) { ftype = Math.round(t); cutoff = c; res = r; mgraphics.redraw(); }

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

function mag(f) {
	var r = res * 0.01;
	if (ftype === 1 || ftype === 2 || ftype === 3) {
		var k = 2 - 1.96 * r, w = f / cutoff;
		var den = Math.sqrt((1 - w * w) * (1 - w * w) + (k * w) * (k * w));
		if (ftype === 1) return 1 / den;
		if (ftype === 2) return (w * w) / den;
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
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(C_BG);
	mgraphics.rectangle_rounded(0, 0, w, h, 5, 5);
	mgraphics.fill();

	// grid: 100 Hz, 1 kHz, 10 kHz and 0 dB
	rgba(C_GRID);
	mgraphics.set_line_width(1);
	var marks = [100, 1000, 10000];
	for (var m = 0; m < marks.length; m++) {
		var gx = Math.floor(f2x(marks[m], w)) + 0.5;
		mgraphics.move_to(gx, 0); mgraphics.line_to(gx, h);
	}
	var y0 = h * DBMAX / (DBMAX - DBMIN);
	mgraphics.move_to(0, y0); mgraphics.line_to(w, y0);
	mgraphics.stroke();

	var N = Math.max(40, Math.round(w)), pts = [];
	for (var i = 0; i <= N; i++) {
		var f = x2f(w * i / N, w);
		var db = 20 * Math.log(Math.max(1e-6, mag(f))) / Math.LN10;
		db = Math.max(DBMIN, Math.min(DBMAX, db));
		pts.push([w * i / N, (DBMAX - db) / (DBMAX - DBMIN) * h]);
	}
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

	// handle at cutoff / resonance
	if (ftype > 0) {
		var hx = f2x(cutoff, w), hy = h - 6 - (h - 12) * res / 100;
		rgba(C_DOT);
		mgraphics.ellipse(hx - 3, hy - 3, 6, 6);
		mgraphics.fill();
	}

	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(9);
	rgba(C_TEXT);
	mgraphics.move_to(4, 10);
	mgraphics.show_text(TYPES[ftype] || "Off");
	var lab = ftype === 0 ? "" : (ftype === 5 ? vowelName() : fmtHz(cutoff)) + "  " + Math.round(res) + "%";
	var tw = mgraphics.text_measure(lab)[0];
	mgraphics.move_to(w - tw - 4, 10);
	mgraphics.show_text(lab);

	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 5, 5);
	mgraphics.stroke();
}

function vowelName() {
	var v = Math.max(0, Math.min(4, Math.log(cutoff / 20) / Math.log(1000) * 4));
	return ["A", "E", "I", "O", "U"][Math.round(v)];
}
function fmtHz(f) { return f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1) + "k" : Math.round(f) + "Hz"; }

function onclick(x, y) { drag = { x: x, y: y, c: cutoff, r: res }; }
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

function ondblclick() {
	ftype = (ftype + 1) % TYPES.length;
	outlet(0, "pset", "ftype", ftype);
	mgraphics.redraw();
}
ondblclick.local = 1;
