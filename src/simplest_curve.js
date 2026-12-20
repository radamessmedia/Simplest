// Simplest curve: Roar-style distortion display for the selected slice.
//
//   drag up / down      Drive
//   drag left / right   Bias (asymmetry)
//   double-click        next curve type
//
// The curve maths must match shaper() in simplest_voice.genexpr.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var TYPES = ["Soft", "Hard", "Fold", "Tube", "Rectify", "Crush"];
var dtype = 0, drive = 0, dshape = 30, dbias = 0, dmix = 100;   // UI units (0-100, -100..100)
var drag = null;

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.075, 0.078, 0.10, 1];
var C_GRID   = [0.62, 0.65, 0.96, 0.12];
var C_DIAG   = [0.62, 0.65, 0.96, 0.25];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_TEXT   = [0.80, 0.82, 1.00, 0.8];
var C_BORDER = [0.62, 0.65, 0.96, 0.55];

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

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	var pad = 4, gw = w - 2 * pad, gh = h - 2 * pad - 10;
	var cx = pad + gw / 2, cy = pad + gh / 2;
	rgba(C_BG);
	mgraphics.rectangle_rounded(0, 0, w, h, 5, 5);
	mgraphics.fill();

	// grid + unity diagonal
	rgba(C_GRID);
	mgraphics.set_line_width(1);
	for (var g = 1; g < 4; g++) {
		mgraphics.move_to(pad + gw * g / 4, pad); mgraphics.line_to(pad + gw * g / 4, pad + gh);
		mgraphics.move_to(pad, pad + gh * g / 4); mgraphics.line_to(pad + gw, pad + gh * g / 4);
	}
	mgraphics.stroke();
	rgba(C_DIAG);
	mgraphics.move_to(pad, pad + gh); mgraphics.line_to(pad + gw, pad);
	mgraphics.stroke();

	// curve: input -1..1 across, output -1..1 up
	var N = Math.max(32, Math.round(gw)), pts = [];
	for (var i = 0; i <= N; i++) {
		var x = -1 + 2 * i / N;
		var y = Math.max(-1.1, Math.min(1.1, transfer(x)));
		pts.push([pad + gw * i / N, cy - y * gh / 2]);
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

	// label
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(9);
	rgba(C_TEXT);
	mgraphics.move_to(pad + 1, h - 3);
	mgraphics.show_text(TYPES[Math.max(0, Math.min(5, Math.round(dtype)))]);
	var dv = Math.round(drive) + "%";
	var tw = mgraphics.text_measure(dv)[0];
	mgraphics.move_to(w - pad - tw - 1, h - 3);
	mgraphics.show_text(dv);

	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 5, 5);
	mgraphics.stroke();
}

function onclick(x, y) { drag = { x: x, y: y, drive: drive, bias: dbias }; }
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag) return;
	var nd = Math.max(0, Math.min(100, drag.drive - (y - drag.y) * 0.6));
	var nb = Math.max(-100, Math.min(100, drag.bias + (x - drag.x) * 1.2));
	if (Math.round(nd * 10) !== Math.round(drive * 10)) { drive = nd; outlet(0, "pset", "drive", nd); }
	if (Math.round(nb * 10) !== Math.round(dbias * 10)) { dbias = nb; outlet(0, "pset", "dbias", nb); }
	mgraphics.redraw();
	if (!button) drag = null;
}
ondrag.local = 1;

function ondblclick() {
	dtype = (Math.round(dtype) + 1) % TYPES.length;
	outlet(0, "pset", "dtype", dtype);
	mgraphics.redraw();
}
ondblclick.local = 1;
