// Simplest distortion display (fills the Dist module).
//
//   FM (top left)                    switch this spot to the FM module   next curve type (Soft, Hard, Fold, Tube, Rectify, Crush)
//   drag up / down                   Drive
//   padlock (bottom left)            lock the module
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
var C_BG     = [0.205, 0.21, 0.24, 1];
var C_PLOT   = [0.105, 0.108, 0.135, 1];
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

	// drive (top right), type (bottom right); the knobs on the right edit type, amount, bias and mix
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(8.5);
	rgba(C_TEXT);
	var dv = Math.round(drive) + "%", dw = mgraphics.text_measure(dv)[0];
	mgraphics.move_to(w - dw - 4, 10.5);
	mgraphics.show_text(dv);
	var tn = TYPES[Math.max(0, Math.min(5, Math.round(dtype)))], tnw = mgraphics.text_measure(tn)[0];
	mgraphics.move_to(w - tnw - 4, h - 6);
	mgraphics.show_text(tn);

	drawLock(h);
	drawToggle("DIST");   // names the module you are looking at; click to switch to FM
}

// FM / DIST toggle, snapped into the top-left corner (opaque, square)
function togRect() { return [0, 0, 30, 14]; }
function drawToggle(label) {
	var r = togRect();
	mgraphics.set_source_rgba(0.24, 0.25, 0.35, 1);
	mgraphics.rectangle(r[0], r[1], r[2], r[3]);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.88, 0.90, 1.00, 1);
	mgraphics.select_font_face("Arial Bold");      // same bold lettering as the knob names
	mgraphics.set_font_size(9);
	var tw = mgraphics.text_measure(label)[0];
	mgraphics.move_to(Math.round(r[0] + (r[2] - tw) / 2), Math.round(r[1] + (r[3] + 9 * 0.7) / 2));
	mgraphics.show_text(label);
}


function onclick(x, y) {
	var h = mgraphics.size[1];
	drag = null;
	if (clickLock(x, y, h)) return;
	if (inRect(x, y, togRect())) { outlet(0, "fxview", 1); return; }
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
