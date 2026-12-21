// Simplest distortion display (fills the Dist module).
//
//   click the type name (top left)   next curve type (Soft, Hard, Fold, Tube, Rectify, Crush)
//   drag up / down                   Drive
//   padlock (bottom left)            lock the module
//   FM button (bottom right)         show the FM module in this spot (Dist keeps running)
//
// The curve maths must match the SHAPER template in build_simplest.py.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var TYPES = ["Soft", "Hard", "Fold", "Tube", "Rectify", "Crush"];
var dtype = 0, drive = 0, dshape = 30, dbias = 0, dmix = 100;   // UI units (0-100, -100..100)
var drag = null;
var LOCKGROUP = "dist";

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.16, 0.165, 0.19, 1];
var C_PLOT   = [0.075, 0.078, 0.10, 1];
var C_GRID   = [0.62, 0.65, 0.96, 0.12];
var C_DIAG   = [0.62, 0.65, 0.96, 0.25];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_TEXT   = [0.80, 0.82, 1.00, 0.85];
var C_BORDER = [0.62, 0.65, 0.96, 0.25];

// ---- padlock (bottom left): lock this module
var locked = 0;
function lockstate(g, v) { if (String(g) === LOCKGROUP) { locked = v ? 1 : 0; mgraphics.redraw(); } }
function lockRect(h) { return [4, h - 17, 13, 13]; }
function drawLock(h) {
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
function clickLock(x, y, h) {
	var r = lockRect(h);
	if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) {
		locked = locked ? 0 : 1;
		outlet(0, "lock", LOCKGROUP, locked);
		mgraphics.redraw();
		return true;
	}
	return false;
}

// "curve type drive shape bias mix" from the brain
function curve(t, d, s, b, m) {
	dtype = t; drive = d; dshape = s; dbias = b; dmix = m;
	mgraphics.redraw();
}

function shaper(x, t, s) {
	if (t < 0.5) { var p = 1 + 7 * s; return x / Math.pow(1 + Math.pow(Math.abs(x), p), 1 / p); }
	if (t < 1.5) { var th = 1 - 0.8 * s; return Math.max(-th, Math.min(th, x)) / th; }
	if (t < 2.5) return Math.sin(x * Math.PI * 0.5 * (1 + 3 * s));
	if (t < 3.5) return x >= 0 ? tanh(x) : tanh(x * (1 + 3 * s));
	if (t < 4.5) return tanh(x + (Math.abs(x) - x) * s);
	var st = 2 + (1 - s) * 30;
	return Math.floor(tanh(x) * st + 0.5) / st;
}
function tanh(x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }

// full transfer, as the voice applies it (without the DC blocker)
function transfer(x) {
	var d = drive * 0.01;
	if (d <= 0.001) return x;
	var pre = Math.pow(10, d * 36 / 20);
	var bo = dbias * 0.01 * 0.5, s = dshape * 0.01, m = dmix * 0.01;
	var wet = (shaper(x * pre + bo, dtype, s) - shaper(bo, dtype, s)) * Math.pow(10, d * -9 / 20);
	return x + (wet - x) * m;
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }
function typeRect() { return [4, 3, 58, 13]; }
function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	var px = 0, py = 0, pw = w, ph = h;             // the plot is the whole box
	rgba(C_PLOT);
	mgraphics.rectangle(0, 0, w, h);
	mgraphics.fill();
	var cy = py + ph / 2;


	var N = Math.max(32, Math.round(pw)), pts = [];
	for (var i = 0; i <= N; i++) {
		var x = -1 + 2 * i / N;
		var y = Math.max(-1.1, Math.min(1.1, transfer(x)));
		pts.push([px + pw * i / N, cy - y * (ph - 10) / 2]);
	}
	mgraphics.move_to(pts[0][0], cy);
	for (var k = 0; k < pts.length; k++) mgraphics.line_to(pts[k][0], pts[k][1]);
	mgraphics.line_to(pts[pts.length - 1][0], cy);
	mgraphics.close_path();
	rgba(C_FILL);
	mgraphics.fill();
	mgraphics.move_to(pts[0][0], pts[0][1]);
	for (var q = 1; q < pts.length; q++) mgraphics.line_to(pts[q][0], pts[q][1]);
	rgba(C_CURVE);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();

	// header: type button (left), drive (right)
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(9);
	var tr = typeRect();
	rgba([0.62, 0.65, 0.96, 0.22]);
	mgraphics.rectangle_rounded(tr[0], tr[1], tr[2], tr[3], 3, 3);
	mgraphics.fill();
	rgba(C_TEXT);
	mgraphics.move_to(tr[0] + 4, tr[1] + 9.5);
	mgraphics.show_text(TYPES[Math.max(0, Math.min(5, Math.round(dtype)))] + " ▾");
	var dv = "Drive " + Math.round(drive) + "%";
	var dw = mgraphics.text_measure(dv)[0];
	mgraphics.move_to(w - dw - 5, 12.5);
	mgraphics.show_text(dv);

	drawLock(h);
	// FM button, snapped into the bottom-right corner
	var fr = fmRect(w, h);
	mgraphics.set_source_rgba(0.24, 0.25, 0.35, 1);
	mgraphics.rectangle(fr[0], fr[1], fr[2], fr[3]);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.88, 0.90, 1.00, 1);
	mgraphics.set_font_size(9);
	var fw = mgraphics.text_measure("FM")[0];
	mgraphics.move_to(fr[0] + (fr[2] - fw) / 2, fr[1] + 10);
	mgraphics.show_text("FM");
}
function fmRect(w, h) { return [w - 30, h - 14, 30, 14]; }

function onclick(x, y) {
	var h = mgraphics.size[1];
	drag = null;
	if (clickLock(x, y, h)) return;
	if (inRect(x, y, fmRect(mgraphics.size[0], h))) { outlet(0, "fxview", 1); return; }
	if (inRect(x, y, typeRect())) {
		dtype = (Math.round(dtype) + 1) % TYPES.length;
		outlet(0, "pset", "dtype", dtype);
		mgraphics.redraw();
		return;
	}
	drag = { y: y, drive: drive };
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag) return;
	var nd = Math.max(0, Math.min(100, drag.drive - (y - drag.y) * 0.6));
	if (Math.round(nd * 10) !== Math.round(drive * 10)) { drive = nd; outlet(0, "pset", "drive", Math.round(nd * 10) / 10); }
	mgraphics.redraw();
	if (!button) drag = null;
}
ondrag.local = 1;
