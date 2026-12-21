// Simplest envelope display (fills the Env module): ADSR for the amp or the filter.
//
//   AMP / FILTER button (top left)   switch which envelope you edit
//   drag the peak point              Attack (left/right)
//   drag the sustain point           Decay (left/right) and Sustain (up/down)
//   drag the end point               Release (left/right)
//   drag "Amt" (bottom right)        filter envelope amount, up/down (FILTER only)
//   padlock (bottom left)            lock: Reset all / Randomize all leave the envelopes alone

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var target = 0;                         // 0 amp, 1 filter
var A = 1, D = 300, S = 1, Rl = 60, amt = 0;
var drag = null;
var LOCKGROUP = "env";

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.16, 0.165, 0.19, 1];
var C_PLOT   = [0.075, 0.078, 0.10, 1];
var C_GRID   = [0.62, 0.65, 0.96, 0.08];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_FCURVE = [1.00, 0.80, 0.45, 1];   // filter envelope drawn warm so you can tell them apart
var C_FFILL  = [0.55, 0.40, 0.20, 0.45];
var C_DOT    = [1.00, 1.00, 1.00, 0.9];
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


// "env target attack decay sustain release amount" from the brain
function env(t, a, d, s, r, am) { target = t; A = a; D = d; S = s; Rl = r; amt = am; mgraphics.redraw(); }

// layout
function btnRect() { return [4, 3, 52, 14]; }
function plotRect(w, h) { return [4, 24, w - 8, h - 46]; }      // margin under the button, room for the bottom row
function amtRect(w, h) { return [w - 58, h - 17, 54, 13]; }
function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

// time -> width: square-root scale, so short and long times both stay usable
function tw(ms, pw) { return Math.sqrt(Math.max(0.5, ms) / 4000) * pw * 0.3; }
function wt(px, pw) { var v = px / (pw * 0.3); return Math.max(0.5, Math.min(4000, v * v * 4000)); }

function points(w, h) {
	var r = plotRect(w, h), pad = 6;
	var top = r[1] + pad, bot = r[1] + r[3] - pad, pw = r[2] - 2 * pad;
	var x0 = r[0] + pad;
	var xa = x0 + tw(A, pw);
	var xd = xa + tw(D, pw);
	var xs = xd + pw * 0.12;                       // sustain segment: fixed width
	var xr = Math.min(r[0] + r[2] - pad, xs + tw(Rl, pw));
	return { x0: x0, xa: xa, xd: xd, xs: xs, xr: xr, top: top, bot: bot, ys: bot - (bot - top) * S, pw: pw };
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }
function fmt(ms) { return ms >= 1000 ? (ms / 1000).toFixed(1) + "s" : Math.round(ms) + "ms"; }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(C_BG);
	mgraphics.rectangle_rounded(0, 0, w, h, 6, 6);
	mgraphics.fill();
	var r = plotRect(w, h);
	rgba(C_PLOT);
	mgraphics.rectangle_rounded(r[0], r[1], r[2], r[3], 4, 4);
	mgraphics.fill();
	rgba(C_GRID);
	mgraphics.set_line_width(1);
	for (var g = 1; g < 4; g++) { mgraphics.move_to(r[0], r[1] + r[3] * g / 4); mgraphics.line_to(r[0] + r[2], r[1] + r[3] * g / 4); }
	mgraphics.stroke();

	var p = points(w, h), col = target ? C_FCURVE : C_CURVE;
	mgraphics.move_to(p.x0, p.bot);
	mgraphics.line_to(p.xa, p.top);
	mgraphics.line_to(p.xd, p.ys);
	mgraphics.line_to(p.xs, p.ys);
	mgraphics.line_to(p.xr, p.bot);
	mgraphics.close_path();
	rgba(target ? C_FFILL : C_FILL);
	mgraphics.fill();
	mgraphics.move_to(p.x0, p.bot);
	mgraphics.line_to(p.xa, p.top);
	mgraphics.line_to(p.xd, p.ys);
	mgraphics.line_to(p.xs, p.ys);
	mgraphics.line_to(p.xr, p.bot);
	rgba(col);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();
	rgba(C_DOT);
	var dots = [[p.xa, p.top], [p.xd, p.ys], [p.xr, p.bot]];
	for (var i = 0; i < dots.length; i++) { mgraphics.ellipse(dots[i][0] - 3, dots[i][1] - 3, 6, 6); mgraphics.fill(); }

	mgraphics.select_font_face("Arial");
	// AMP / FILTER button
	var b = btnRect();
	rgba(col);
	mgraphics.rectangle_rounded(b[0], b[1], b[2], b[3], 3, 3);
	mgraphics.fill();
	mgraphics.set_font_size(8.5);
	rgba([0.08, 0.08, 0.1, 1]);
	var bl = target ? "FILTER" : "AMP", bw = mgraphics.text_measure(bl)[0];
	mgraphics.move_to(b[0] + (b[2] - bw) / 2, b[1] + 10);
	mgraphics.show_text(bl);
	// values (top right)
	rgba(C_TEXT);
	var lab = "A " + fmt(A) + "  D " + fmt(D) + "  S " + Math.round(S * 100) + "%  R " + fmt(Rl);
	mgraphics.set_font_size(8);
	var lw = mgraphics.text_measure(lab)[0];
	mgraphics.move_to(Math.max(b[0] + b[2] + 4, w - lw - 5), 13);
	mgraphics.show_text(lab);
	// filter amount (bottom right)
	if (target) {
		var ar = amtRect(w, h);
		rgba([1.0, 0.8, 0.45, 0.2]);
		mgraphics.rectangle_rounded(ar[0], ar[1], ar[2], ar[3], 3, 3);
		mgraphics.fill();
		rgba(C_FCURVE);
		mgraphics.set_font_size(8.5);
		var al = "Amt " + (amt >= 0 ? "+" : "") + Math.round(amt * 100) + "%", aw = mgraphics.text_measure(al)[0];
		mgraphics.move_to(ar[0] + (ar[2] - aw) / 2, ar[1] + 9.5);
		mgraphics.show_text(al);
	}
	drawLock(h);
	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 6, 6);
	mgraphics.stroke();
}

function onclick(x, y) {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	drag = null;
	if (clickLock(x, y, h)) return;
	if (inRect(x, y, btnRect())) { target = target ? 0 : 1; outlet(0, "envtarget", target); mgraphics.redraw(); return; }
	if (target && inRect(x, y, amtRect(w, h))) { drag = { k: "amt", y: y, amt: amt }; return; }
	if (!inRect(x, y, plotRect(w, h))) return;
	var p = points(w, h);
	var cands = [["a", p.xa, p.top], ["d", p.xd, p.ys], ["r", p.xr, p.bot]];
	var best = null, bd = 1e9;
	for (var i = 0; i < cands.length; i++) {
		var dd = Math.abs(cands[i][1] - x) + Math.abs(cands[i][2] - y) * 0.5;
		if (dd < bd) { bd = dd; best = cands[i][0]; }
	}
	drag = { k: best, x: x, y: y, A: A, D: D, S: S, R: Rl };
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag) return;
	var w = mgraphics.size[0], h = mgraphics.size[1], p = points(w, h);
	var dx = x - drag.x;
	if (drag.k === "amt") {
		amt = Math.max(-1, Math.min(1, drag.amt - (y - drag.y) * 0.01));
		outlet(0, "g", "famt", Math.round(amt * 1000) / 10);   // percent
	} else if (drag.k === "a") {
		A = wt(tw(drag.A, p.pw) + dx, p.pw); outlet(0, "eset", "attack", Math.round(A * 10) / 10);
	} else if (drag.k === "d") {
		D = wt(tw(drag.D, p.pw) + dx, p.pw);
		S = Math.max(0, Math.min(1, drag.S - (y - drag.y) / (p.bot - p.top)));
		outlet(0, "eset", "decay", Math.round(D * 10) / 10);
		outlet(0, "eset", "sustain", Math.round(S * 1000) / 1000);
	} else if (drag.k === "r") {
		Rl = Math.max(5, wt(tw(drag.R, p.pw) + dx, p.pw)); outlet(0, "eset", "release", Math.round(Rl * 10) / 10);
	}
	mgraphics.redraw();
	if (!button) drag = null;
}
ondrag.local = 1;
