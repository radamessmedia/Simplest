// Simplest envelope display: ADSR for the amp or the filter.
//
//   click AMP / FLT (top left)   choose which envelope you edit
//   drag "Amt" (top right, FLT)  filter envelope amount, up/down
//   drag the peak point          Attack (left/right)
//   drag the sustain point       Decay (left/right) and Sustain (up/down)
//   drag the end point           Release (left/right)

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var target = 0;                         // 0 amp, 1 filter
var A = 1, D = 300, S = 1, Rl = 60, amt = 0;
var drag = null;
var HIT = 6;

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.075, 0.078, 0.10, 1];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_FCURVE = [1.00, 0.80, 0.45, 1];   // filter envelope drawn warm so you can tell them apart
var C_FFILL  = [0.55, 0.40, 0.20, 0.45];
var C_DOT    = [1.00, 1.00, 1.00, 0.9];
var C_TEXT   = [0.80, 0.82, 1.00, 0.8];
var C_BORDER = [0.62, 0.65, 0.96, 0.55];

// "env target attack decay sustain release amount" from the brain
function env(t, a, d, s, r, am) { target = t; A = a; D = d; S = s; Rl = r; amt = am; mgraphics.redraw(); }

// time -> width: square-root scale, so short and long times both stay usable
function tw(ms, w) { return Math.sqrt(Math.max(0.5, ms) / 4000) * w * 0.3; }
function wt(px, w) { var v = px / (w * 0.3); return Math.max(0.5, Math.min(4000, v * v * 4000)); }

function points(w, h) {
	var pad = 4, top = 17, bot = h - 4;
	var x0 = pad;
	var xa = x0 + tw(A, w);
	var xd = xa + tw(D, w);
	var xs = xd + w * 0.12;                       // sustain segment: fixed width
	var xr = Math.min(w - pad, xs + tw(Rl, w));
	var ys = bot - (bot - top) * S;
	return { x0: x0, xa: xa, xd: xd, xs: xs, xr: xr, top: top, bot: bot, ys: ys };
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	var p = points(w, h);
	rgba(C_BG);
	mgraphics.rectangle_rounded(0, 0, w, h, 5, 5);
	mgraphics.fill();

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
	rgba(target ? C_FCURVE : C_CURVE);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();

	rgba(C_DOT);
	var dots = [[p.xa, p.top], [p.xd, p.ys], [p.xr, p.bot]];
	for (var i = 0; i < dots.length; i++) {
		mgraphics.ellipse(dots[i][0] - 2.5, dots[i][1] - 2.5, 5, 5);
		mgraphics.fill();
	}

	// AMP / FLT tabs
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(8);
	var tabs = tabRects();
	for (var t = 0; t < 2; t++) {
		var tr = tabs[t], act = (t === target);
		rgba(act ? (t ? C_FCURVE : C_CURVE) : [0.62, 0.65, 0.96, 0.15]);
		mgraphics.rectangle_rounded(tr[0], tr[1], tr[2], tr[3], 3, 3);
		mgraphics.fill();
		rgba(act ? [0.08, 0.08, 0.1, 1] : C_TEXT);
		var lw = mgraphics.text_measure(tr[4])[0];
		mgraphics.move_to(tr[0] + (tr[2] - lw) / 2, tr[1] + 9);
		mgraphics.show_text(tr[4]);
	}
	// values
	rgba(C_TEXT);
	var lab = fmt(A) + " " + fmt(D) + " " + Math.round(S * 100) + "% " + fmt(Rl);
	mgraphics.move_to(56, 10);
	mgraphics.show_text(lab);
	if (target) {                              // filter amount: drag up/down
		var al = "Amt " + (amt >= 0 ? "+" : "") + Math.round(amt * 100) + "%";
		var aw = mgraphics.text_measure(al)[0];
		var ar = amtRect(w);
		rgba([1.0, 0.8, 0.45, 0.18]);
		mgraphics.rectangle_rounded(ar[0], ar[1], ar[2], ar[3], 3, 3);
		mgraphics.fill();
		rgba(C_FCURVE);
		mgraphics.move_to(ar[0] + (ar[2] - aw) / 2, ar[1] + 9);
		mgraphics.show_text(al);
	}

	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 5, 5);
	mgraphics.stroke();
}

function tabRects() { return [[3, 3, 24, 12, "AMP"], [29, 3, 24, 12, "FLT"]]; }
function amtRect(w) { return [w - 50, 3, 47, 12]; }
function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

function fmt(ms) { return ms >= 1000 ? (ms / 1000).toFixed(1) + "s" : Math.round(ms) + "ms"; }

function onclick(x, y) {
	var w = mgraphics.size[0], h = mgraphics.size[1], p = points(w, h);
	var tabs = tabRects();
	if (inRect(x, y, tabs[0])) { target = 0; outlet(0, "envtarget", 0); drag = null; mgraphics.redraw(); return; }
	if (inRect(x, y, tabs[1])) { target = 1; outlet(0, "envtarget", 1); drag = null; mgraphics.redraw(); return; }
	if (target && inRect(x, y, amtRect(w))) { drag = { k: "amt", x: x, y: y, amt: amt }; return; }
	if (y < 15) { drag = null; return; }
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
		mgraphics.redraw();
		if (!button) drag = null;
		return;
	}
	if (drag.k === "a") { A = wt(tw(drag.A, w) + dx, w); outlet(0, "eset", "attack", Math.round(A * 10) / 10); }
	if (drag.k === "d") {
		D = wt(tw(drag.D, w) + dx, w);
		S = Math.max(0, Math.min(1, drag.S - (y - drag.y) / (p.bot - p.top)));
		outlet(0, "eset", "decay", Math.round(D * 10) / 10);
		outlet(0, "eset", "sustain", Math.round(S * 1000) / 1000);
	}
	if (drag.k === "r") { Rl = Math.max(5, wt(tw(drag.R, w) + dx, w)); outlet(0, "eset", "release", Math.round(Rl * 10) / 10); }
	mgraphics.redraw();
	if (!button) drag = null;
}
ondrag.local = 1;
