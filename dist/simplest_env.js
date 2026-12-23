// Simplest envelope display: the selected slice's ADSR for the amp, the filter or the pitch.
//
//   AMP / FILTER / PITCH buttons (below the plot)   choose which envelope you edit
//   drag the peak point              Attack (left/right)
//   drag the sustain point           Decay (left/right) and Sustain (up/down)
//   drag the release part            Release (left/right); it has no dot of its own
//   drag the sustain point or line   Sustain (up/down)
//   hover                            the part a click would edit lights up
//   Alt + drag a segment             bend it (up = bulge up, down = bulge down); the segment lights up
//   Alt + double-click a segment     straighten it
//   (the knobs under the display edit the same values; Amt is a knob)
//   padlock (bottom left)            lock THIS envelope (each envelope has its own lock)

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var target = 0;                         // 0 amp, 1 filter, 2 pitch
var NAMES = ["AMP", "FILTER", "PITCH"];
var LOCKS = ["envamp", "envflt", "envpitch"];
var lockOn = { envamp: 0, envflt: 0, envpitch: 0 };
var A = 1, D = 300, S = 1, Rl = 60, amt = 0;
var CA = 0, CD = 0, CR = 0;            // segment curves, -100..100 (+ bulges up)
var hoverSeg = null;                   // segment under the mouse while Alt is held
var hoverK = null;                     // handle a click would grab: "a", "d", "s" or "r"
var MAXMS = 30000;                     // longest attack / decay / release
var C_HILITE = [1, 1, 1, 0.12];        // curve-edit highlight behind the segment
var drag = null;
var LOCKGROUP = "envamp";              // follows the open envelope

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.205, 0.21, 0.24, 1];
var C_PLOT   = [0.105, 0.108, 0.135, 1];
var C_GRID   = [0.62, 0.65, 0.96, 0.08];
var C_CURVE  = [0.66, 0.69, 1.00, 1];
var C_FILL   = [0.30, 0.32, 0.58, 0.55];
var C_FCURVE = [0.22, 1.00, 0.08, 1];   // filter envelope: neon green accent
var C_FFILL  = [0.10, 0.45, 0.05, 0.45];
var C_PCURVE = [1.00, 0.35, 0.75, 1];   // pitch envelope: hot pink accent
var C_PFILL  = [0.50, 0.12, 0.35, 0.45];
var CURVES = [C_CURVE, C_FCURVE, C_PCURVE];
var FILLS = [C_FILL, C_FFILL, C_PFILL];
var C_DOT    = [1.00, 1.00, 1.00, 0.9];
var C_TEXT   = [0.80, 0.82, 1.00, 0.85];
var C_BORDER = [0.62, 0.65, 0.96, 0.25];
// ---- padlock (bottom left): lock this module
var locked = 0;
function lockstate(g, v) {
	if (lockOn.hasOwnProperty(String(g))) lockOn[String(g)] = v ? 1 : 0;
	locked = lockOn[LOCKGROUP];
	mgraphics.redraw();
}
function lockRect(h) { return [4, h - BTN_ROW - 17, 13, 13]; }   // bottom-left of the plot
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


// "env target attack decay sustain release amount" from the brain
function env(t, a, d, s, r, ca, cd, cr) {
	target = Math.round(t); A = a; D = d; S = s; Rl = r;
	CA = ca || 0; CD = cd || 0; CR = cr || 0;
	LOCKGROUP = LOCKS[target];
	locked = lockOn[LOCKGROUP];
	mgraphics.redraw();
}

// layout
// the plot fills the top (same height as the Filter display); the buttons sit in a row under it
var BTN_ROW = 18;
function btnRects(w) {
	var h = mgraphics.size[1], bw = w / 3, out = [];                // full-width strip, no gaps or margins
	for (var i = 0; i < 3; i++) out.push([i * bw, h - BTN_ROW, bw, BTN_ROW]);
	return out;
}
function plotRect(w, h) { return [0, 0, w, h - BTN_ROW]; }      // full-bleed, like the Filter display
function inRect(x, y, r) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

// time -> width: square-root scale, so short and long times both stay usable.
// The whole envelope is then stretched to fill the plot's width (frozen while dragging).
function tw(ms) { return Math.sqrt(Math.max(0.5, Math.min(MAXMS, ms)) / MAXMS); }
function wt(u) { u = Math.max(0, u); return Math.max(0.5, Math.min(MAXMS, u * u * MAXMS)); }
function SUSW(wsum) { return Math.max(0.04, wsum * 0.18); }      // sustain segment: about 15% of the width

function points(w, h) {
	var r = plotRect(w, h), pad = 6;     // headroom at the top only: the start and end points sit exactly in the bottom corners
	var top = r[1] + pad, bot = r[1] + r[3], pw = r[2];
	var x0 = r[0];
	var ua = tw(A), ud = tw(D), ur = tw(Rl), wsum = ua + ud + ur;
	var us = drag && drag.us !== undefined ? drag.us : SUSW(wsum);
	var sc = drag && drag.sc !== undefined ? drag.sc : pw / (wsum + us);   // units -> pixels
	var xa = x0 + ua * sc;
	var xd = xa + ud * sc;
	var xs = xd + us * sc;
	var xr = xs + ur * sc;
	return { x0: x0, xa: xa, xd: xd, xs: xs, xr: xr, top: top, bot: bot, ys: bot - (bot - top) * S, pw: pw,
	         sc: sc, us: us };
}

// segment shape: same maths as the voice. k = curve * 0.06; rising segments use -k, falling +k.
function bend(t, k) { return Math.abs(k) < 0.01 ? t : (Math.exp(k * t) - 1) / (Math.exp(k) - 1); }
// the envelope as a list of points: attack, decay, sustain, release
function path(p) {
	var pts = [[p.x0, p.bot]], N = 24, i, t;
	for (i = 1; i <= N; i++) { t = i / N; pts.push([p.x0 + (p.xa - p.x0) * t, p.bot - (p.bot - p.top) * bend(t, -CA * 0.06)]); }
	for (i = 1; i <= N; i++) { t = i / N; pts.push([p.xa + (p.xd - p.xa) * t, p.top + (p.ys - p.top) * bend(t, CD * 0.06)]); }
	pts.push([p.xs, p.ys]);
	for (i = 1; i <= N; i++) { t = i / N; pts.push([p.xs + (p.xr - p.xs) * t, p.ys + (p.bot - p.ys) * bend(t, CR * 0.06)]); }
	return pts;
}
// which segment is under x (for Alt + drag)
function segAt(x, p) {
	if (x >= p.x0 - 2 && x <= p.xa) return "acurve";
	if (x > p.xa && x <= p.xd) return "dcurve";
	if (x >= p.xs && x <= p.xr + 2) return "rcurve";
	return null;
}
function segSpan(k, p) {
	if (k === "acurve" || k === "a") return [p.x0, p.xa];
	if (k === "dcurve" || k === "d") return [p.xa, p.xd];
	if (k === "s") return [p.xd, p.xs];
	return [p.xs, p.xr];
}
// the four handles: attack peak, decay end (= sustain level), sustain end, release end
function handles(p) { return [["a", p.xa, p.top], ["d", p.xd, p.ys], ["s", p.xs, p.ys], ["r", p.xr, p.bot]]; }
// what a click at x, y edits: a handle within reach, otherwise the part of the envelope under the mouse
function pick(x, y, p) {
	var hs = handles(p), best = null, bd = 9;
	for (var i = 0; i < hs.length; i++) {
		var d = Math.sqrt((hs[i][1] - x) * (hs[i][1] - x) + (hs[i][2] - y) * (hs[i][2] - y));
		if (d < bd) { bd = d; best = hs[i][0]; }
	}
	if (best) return best;
	if (x <= p.xa) return "a";
	if (x <= p.xd) return "d";
	if (x <= p.xs) return "s";
	return "r";
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }
function fmt(ms) { return ms >= 1000 ? (ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + " s" : (ms < 10 ? Math.round(ms * 10) / 10 : Math.round(ms)) + " ms"; }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(C_BG);
	mgraphics.rectangle(0, 0, w, h);             // sits on the Env module panel; knobs are below
	mgraphics.fill();
	var r = plotRect(w, h);
	rgba(C_PLOT);
	mgraphics.rectangle(r[0], r[1], r[2], r[3]);
	mgraphics.fill();

	var p = points(w, h), col = CURVES[target], pts = path(p), j;
	// curve-edit highlight: the segment being bent (or under the mouse with Alt held)
	var hk = drag && drag.k ? drag.k : (drag ? null : hoverK);        // handle being dragged / under the mouse
	var hs = drag && drag.curve ? drag.curve : (hoverSeg || hk);
	if (hs) {
		var sp = segSpan(hs, p);
		rgba(C_HILITE);
		mgraphics.rectangle(sp[0], r[1], Math.max(2, sp[1] - sp[0]), r[3]);
		mgraphics.fill();
	}
	mgraphics.move_to(pts[0][0], pts[0][1]);
	for (j = 1; j < pts.length; j++) mgraphics.line_to(pts[j][0], pts[j][1]);
	mgraphics.close_path();
	rgba(FILLS[target]);
	mgraphics.fill();
	mgraphics.move_to(pts[0][0], pts[0][1]);
	for (j = 1; j < pts.length; j++) mgraphics.line_to(pts[j][0], pts[j][1]);
	rgba(col);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();
	if (hs) {                                         // brighter, thicker line on that segment
		var sp2 = segSpan(hs, p);
		mgraphics.set_source_rgba(1, 1, 1, 0.9);
		mgraphics.set_line_width(2.5);
		var started = false;
		for (j = 0; j < pts.length; j++) {
			if (pts[j][0] < sp2[0] - 0.01 || pts[j][0] > sp2[1] + 0.01) continue;
			if (!started) { mgraphics.move_to(pts[j][0], pts[j][1]); started = true; } else mgraphics.line_to(pts[j][0], pts[j][1]);
		}
		mgraphics.stroke();
	}
	rgba(C_DOT);
	// handles: always drawn exactly on the line. At an edge they are simply cut off there (the button row,
	// drawn afterwards, covers the half that would hang below the plot), so they never jump off the line.
	var dots = handles(p);
	for (var i = 0; i < dots.length; i++) {
		if (dots[i][0] === "r") continue;                             // no dot at the end of the release:
		                                                              // drag anywhere in the release part instead
		var dxc = dots[i][1], dyc = dots[i][2];
		var rad = dots[i][0] === hk ? 4.5 : 3;                        // the handle you are on is bigger
		if (dots[i][0] === hk) mgraphics.set_source_rgba(1, 1, 1, 1); else rgba(C_DOT);
		mgraphics.ellipse(dxc - rad, dyc - rad, rad * 2, rad * 2);
		mgraphics.fill();
	}
	// readout (top right) while dragging: the value being changed
	if (drag) {
		var ro = "";
		if (drag.curve) { var cv = drag.curve === "acurve" ? CA : (drag.curve === "dcurve" ? CD : CR); ro = "Curve " + (cv > 0 ? "+" : "") + Math.round(cv); }
		else if (drag.k === "a") ro = "A " + fmt(A);
		else if (drag.k === "d") ro = "D " + fmt(D) + "  S " + Math.round(S * 100) + "%";
		else if (drag.k === "s") ro = "S " + Math.round(S * 100) + "%";
		else if (drag.k === "r") ro = "R " + fmt(Rl);
		if (ro) {
			mgraphics.select_font_face("Arial");
			mgraphics.set_font_size(8.5);
			rgba(C_TEXT);
			mgraphics.move_to(r[0] + r[2] - mgraphics.text_measure(ro)[0] - 4, r[1] + 10.5);
			mgraphics.show_text(ro);
		}
	}

	// AMP / FILTER / PITCH buttons: the same bold lettering as the knob names
	mgraphics.select_font_face("Arial Bold");
	mgraphics.set_font_size(9);
	var bs = btnRects(w);
	rgba(C_BG);                                    // solid base for the row: cuts off anything (curve, dots)
	mgraphics.rectangle(0, r[1] + r[3], w, h - (r[1] + r[3]));     // that reaches below the plot
	mgraphics.fill();
	for (var k = 0; k < 3; k++) {
		var r2 = bs[k], on = (k === target);
		if (on) rgba(CURVES[k]); else mgraphics.set_source_rgba(0.62, 0.65, 0.96, 0.14);
		mgraphics.rectangle(r2[0], r2[1], r2[2], r2[3]);
		mgraphics.fill();
		if (on) mgraphics.set_source_rgba(0.08, 0.08, 0.1, 1); else rgba(C_TEXT);
		// centre the label in its button: width from text_measure, capitals centred on the
		// font's cap height (about 0.7 of the size), rounded to whole pixels
		var tw2 = mgraphics.text_measure(NAMES[k])[0];
		mgraphics.move_to(Math.round(r2[0] + (r2[2] - tw2) / 2), Math.round(r2[1] + (r2[3] + 9 * 0.7) / 2));
		mgraphics.show_text(NAMES[k]);
	}
	drawLock(h);
}

function onclick(x, y, button, mod1, shift, caps, opt) {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	drag = null;
	if (clickLock(x, y, h)) return;
	var bs = btnRects(w);
	for (var k = 0; k < 3; k++) {
		if (inRect(x, y, bs[k])) {
			target = k;
			LOCKGROUP = LOCKS[target];
			locked = lockOn[LOCKGROUP];
			outlet(0, "envtarget", target);
			mgraphics.redraw();
			return;
		}
	}
	if (!inRect(x, y, plotRect(w, h))) return;
	var p = points(w, h);
	if (opt) {                                        // Alt: bend the segment under the mouse
		var sg = segAt(x, p);
		if (sg) {
			drag = { curve: sg, y: y, v: sg === "acurve" ? CA : (sg === "dcurve" ? CD : CR), sc: p.sc, us: p.us };
			mgraphics.redraw();
		}
		return;
	}
	drag = { k: pick(x, y, p), x: x, y: y, A: A, D: D, S: S, R: Rl, sc: p.sc, us: p.us };
	mgraphics.redraw();
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag) return;
	var w = mgraphics.size[0], h = mgraphics.size[1], p = points(w, h);
	// pixels -> time units: follows the mouse, but never slower than one plot width per unit,
	// so the full 30 s stays within reach even when the envelope is short (zoomed in)
	var dx = x - drag.x, du = dx / Math.min(p.sc, p.pw);
	if (drag.curve) {
		var nv = Math.max(-100, Math.min(100, drag.v - (y - drag.y) * 1.5));
		nv = Math.round(nv);
		if (drag.curve === "acurve") CA = nv; else if (drag.curve === "dcurve") CD = nv; else CR = nv;
		outlet(0, "eset", drag.curve, nv);
		mgraphics.redraw();
		if (!button) { drag = null; mgraphics.redraw(); }
		return;
	}
	if (drag.k === "amt") {
		amt = Math.max(-1, Math.min(1, drag.amt - (y - drag.y) * 0.01));
		outlet(0, "g", "famt", Math.round(amt * 1000) / 10);   // percent
	} else if (drag.k === "a") {
		A = wt(tw(drag.A) + du); outlet(0, "eset", "attack", Math.round(A * 10) / 10);
	} else if (drag.k === "d") {
		// Each message is answered at once by the brain with the stored values (which overwrite D and S
		// here), so work both new values out first and only then send them.
		var nD = Math.round(wt(tw(drag.D) + du) * 10) / 10;
		var nS = Math.round(Math.max(0, Math.min(1, drag.S - (y - drag.y) / (p.bot - p.top))) * 1000) / 1000;
		D = nD; outlet(0, "eset", "decay", nD);
		S = nS; outlet(0, "eset", "sustain", nS);
		D = nD;
	} else if (drag.k === "s") {
		S = Math.round(Math.max(0, Math.min(1, drag.S - (y - drag.y) / (p.bot - p.top))) * 1000) / 1000;
		outlet(0, "eset", "sustain", S);
	} else if (drag.k === "r") {
		Rl = Math.max(5, wt(tw(drag.R) + du)); outlet(0, "eset", "release", Math.round(Rl * 10) / 10);
	}
	if (!button) drag = null;            // let go: the envelope re-fits the width
	mgraphics.redraw();
}
ondrag.local = 1;

// Alt + double-click a segment: straighten it
function ondblclick(x, y, button, mod1, shift, caps, opt) {
	if (!opt) return;
	var w = mgraphics.size[0], h = mgraphics.size[1], p = points(w, h), sg = segAt(x, p);
	if (!sg || !inRect(x, y, plotRect(w, h))) return;
	if (sg === "acurve") CA = 0; else if (sg === "dcurve") CD = 0; else CR = 0;
	outlet(0, "eset", sg, 0);
	mgraphics.redraw();
}
ondblclick.local = 1;

// highlight the segment under the mouse while Alt is held (curve editing is on)
function onidle(x, y, button, mod1, shift, caps, opt) {
	var w = mgraphics.size[0], h = mgraphics.size[1], hs = null, hk = null;
	if (inRect(x, y, plotRect(w, h)) && !inRect(x, y, lockRect(h))) {
		var p = points(w, h);
		if (opt) hs = segAt(x, p);            // Alt: the segment whose curve a drag would bend
		else hk = pick(x, y, p);              // otherwise: the handle a click would grab
	}
	if (hs !== hoverSeg || hk !== hoverK) { hoverSeg = hs; hoverK = hk; mgraphics.redraw(); }
}
onidle.local = 1;
function onidleout() { if (hoverSeg || hoverK) { hoverSeg = null; hoverK = null; mgraphics.redraw(); } }
onidleout.local = 1;
