// Simplest FM display (left half of the FM module): the selected slice's modulator.
//
//   DIST (top left)                  switch this spot back to the Distortion module
//   drag up / down                   Amount
//   padlock (bottom left)            lock the FM module
//
// The knobs on the right (Wave, Pitch, Fine, Amount) edit the same values.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var WAVES = ["Sine", "Tri", "Saw", "Square", "Noise"];
var wave = 0, fpitch = 0, fine = 0, amt = 0;
var drag = null;
var LOCKGROUP = "fm";
var locked = 0;

// ---- colours (lilac blue branding). Edit freely.
var C_PLOT  = [0.105, 0.108, 0.135, 1];
var C_CURVE = [0.66, 0.69, 1.00, 1];
var C_FILL  = [0.30, 0.32, 0.58, 0.45];
var C_ZERO  = [0.62, 0.65, 0.96, 0.18];
var C_TEXT  = [0.80, 0.82, 1.00, 0.85];

// "fm wave pitch fine amount" from the brain
function fm(wv, p, f, a) { wave = Math.round(wv); fpitch = p; fine = f; amt = a; mgraphics.redraw(); }
function lockstate(g, v) { if (String(g) === LOCKGROUP) { locked = v ? 1 : 0; mgraphics.redraw(); } }
var lockDim = 0;                       // Global mode: padlock greyed out and ignores clicks
function lockdim(v) { lockDim = v ? 1 : 0; mgraphics.redraw(); }

function osc(ph) {
	if (wave === 4) {                    // Noise: one random step per cycle (always the same picture)
		var n = Math.sin((Math.floor(ph) + 1) * 12.9898) * 43758.5453;
		return (n - Math.floor(n)) * 2 - 1;
	}
	ph = ph - Math.floor(ph);
	if (wave === 1) return 1 - 4 * Math.abs(ph - 0.5);
	if (wave === 2) return 2 * ph - 1;
	if (wave === 3) return ph < 0.5 ? 1 : -1;
	return Math.sin(2 * Math.PI * ph);
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }
function lockRect(h) { return [4, h - 17, 13, 13]; }
function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(C_PLOT);
	mgraphics.rectangle(0, 0, w, h);
	mgraphics.fill();

	var top = 18, bot = h - 4, cy = (top + bot) / 2, a = (bot - top) / 2 * Math.max(0.04, amt / 100);
	rgba(C_ZERO);
	mgraphics.set_line_width(1);
	mgraphics.move_to(0, cy); mgraphics.line_to(w, cy);
	mgraphics.stroke();
	// two cycles; more cycles drawn for higher FM pitch, so the ratio is visible
	var cycles = Math.max(1, Math.min(8, 2 * Math.pow(2, (fpitch + fine / 100) / 12)));
	if (wave === 4) cycles = cycles * 6;             // noise: one step per cycle, so draw more of them
	var N = Math.max(40, Math.round(w * 2)), pts = [];
	for (var i = 0; i <= N; i++) pts.push([w * i / N, cy - osc(cycles * i / N) * a]);
	mgraphics.move_to(0, cy);
	for (var k = 0; k < pts.length; k++) mgraphics.line_to(pts[k][0], pts[k][1]);
	mgraphics.line_to(w, cy);
	mgraphics.close_path();
	rgba(C_FILL);
	mgraphics.fill();
	mgraphics.move_to(pts[0][0], pts[0][1]);
	for (var q = 1; q < pts.length; q++) mgraphics.line_to(pts[q][0], pts[q][1]);
	rgba(C_CURVE);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();

	// values of the knobs on the right (they show names only): Amount top right, Pitch/Fine bottom right
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(8.5);
	rgba(C_TEXT);
	var al = Math.round(amt) + "%", aw = mgraphics.text_measure(al)[0];
	mgraphics.move_to(w - aw - 4, 10.5);
	mgraphics.show_text(al);
	var pl = (fpitch > 0 ? "+" : "") + Math.round(fpitch) + "st " + (fine > 0 ? "+" : "") + Math.round(fine) + "ct";
	var pw = mgraphics.text_measure(pl)[0];
	mgraphics.move_to(w - pw - 4, h - 6);
	mgraphics.show_text(pl);

	// padlock
	var lr = lockRect(h);
	if (locked) mgraphics.set_source_rgba(0.62, 0.65, 0.96, 1); else mgraphics.set_source_rgba(0.11, 0.115, 0.14, 1);
	mgraphics.rectangle_rounded(lr[0], lr[1], lr[2], lr[3], 3, 3);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.62, 0.65, 0.96, 0.6);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(lr[0], lr[1], lr[2], lr[3], 3, 3);
	mgraphics.stroke();
	if (locked) mgraphics.set_source_rgba(0.08, 0.08, 0.1, 1); else mgraphics.set_source_rgba(0.62, 0.65, 0.96, 0.8);
	var cx = lr[0] + lr[2] / 2, cyl = lr[1] + lr[3] / 2;
	mgraphics.rectangle(cx - 3.5, cyl - 0.5, 7, 4.5);
	mgraphics.fill();
	mgraphics.set_line_width(1.2);
	mgraphics.arc(cx, cyl - 0.5, 2.3, Math.PI, locked ? 2 * Math.PI : 1.75 * Math.PI);
	mgraphics.stroke();
	if (lockDim) {                                  // Global mode: padlock greyed out
		mgraphics.set_source_rgba(C_PLOT[0], C_PLOT[1], C_PLOT[2], 0.72);
		mgraphics.rectangle(lr[0] - 1, lr[1] - 1, lr[2] + 2, lr[3] + 2);
		mgraphics.fill();
	}
	drawToggle("FM");     // names the module you are looking at; click to switch to Dist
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
	if (lockDim && inRect(x, y, lockRect(h))) return;            // Global mode: padlock is off duty
	if (inRect(x, y, lockRect(h))) { locked = locked ? 0 : 1; outlet(0, "lock", LOCKGROUP, locked); mgraphics.redraw(); return; }
	if (inRect(x, y, togRect())) { outlet(0, "fxview", 0); return; }
	drag = { y: y, v: amt };
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag) return;
	var nv = Math.max(0, Math.min(100, drag.v - (y - drag.y) * 0.8));
	if (Math.round(nv * 10) !== Math.round(amt * 10)) { amt = nv; outlet(0, "pset", "fmamt", Math.round(nv * 10) / 10); }
	mgraphics.redraw();
	if (!button) drag = null;
}
ondrag.local = 1;
