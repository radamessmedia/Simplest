// Simplest view: waveform, slice markers, start handles, master marker, playheads, zoom.
//
//   click empty space            select a slice
//   drag up / down               zoom in / out around the mouse (like Simpler)
//   drag left / right            scroll (when zoomed in)
//   − / + / Fit buttons          zoom (top right of the display)
//   drag a slice marker          move that slice's boundary
//   drag the master marker (M)   move where slicing begins (re-slices)
//   drag a start handle (▲)      fine-tune where that slice starts playing (bottom edge)
//   double-click                 add a marker / delete the marker under the mouse
//
// Samples are dropped onto this area (a live.drop sits behind it in the patch).

var VERSION = "0.5";
var DEBUG = 1;           // 1 = print mouse events to the Max Console (set to 0 once everything works)
post("Simplest view", VERSION, "loaded\n");

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var COLS = 400;
var MAXV = 8;            // voices to show playheads for
var GRAB = 4;            // px distance to grab a marker
var HANDLE_ZONE = 12;    // bottom strip where start handles live
var MAXZOOM = 256;
var buf = null, playBuf = null;
var frames = 0;
var starts = [];
var offs = [];
var sel = 0;
var pmin = null, pmax = null, peakKey = "";
var infoText = "";
var zoom = 1, viewStart = 0;
var heads = [];

// mouse state
var drag = null;         // {kind: "marker"|"master"|"start"|"view"|"button", ...}

// ---- colours (branding: lilac blue). Edit freely.
var C_BG       = [0.075, 0.078, 0.10, 1];
var C_BORDER   = [0.62, 0.65, 0.96, 0.55];
var C_OUTLINE  = [0.66, 0.69, 1.00, 1];    // waveform outline
var C_FILL     = [0.30, 0.32, 0.58, 1];    // waveform inside (darker lilac blue)
var C_SEL      = [0.62, 0.65, 0.96, 0.16]; // selected slice tint
var C_SCAN     = [0.80, 0.82, 1.00, 0.22]; // scanning highlight
var C_HEAD     = [1.00, 1.00, 1.00, 0.95]; // playhead line
var C_LINE     = [0.62, 0.65, 0.96, 0.30];
var C_LINE_SEL = [0.80, 0.82, 1.00, 1];
var C_MASTER   = [1.00, 0.85, 0.45, 1];    // master marker (warm, stands out)
var C_DIM      = [0.0, 0.0, 0.0, 0.45];    // before the master marker / skipped by a start handle
var C_TEXT     = [0.80, 0.82, 1.00, 0.75];
var C_CENTER   = [0.62, 0.65, 0.96, 0.15];
var C_BTN      = [0.62, 0.65, 0.96, 0.18];
var C_BTN_TXT  = [0.85, 0.87, 1.00, 0.9];

var anim = new Task(poll, this);
anim.interval = 33;
var wasPlaying = false;

function buffer(name) { buf = new Buffer(name); pmin = null; }
function playbuf(name) { playBuf = new Buffer(name); anim.repeat(); }
function reload() { pmin = null; zoom = 1; viewStart = 0; }
function info() { infoText = arrayfromargs(arguments).join(" "); mgraphics.redraw(); }

function slices() {
	var a = arrayfromargs(arguments);
	if (a[0] !== frames) { zoom = 1; viewStart = 0; }
	frames = a[0];
	starts = a.slice(1);
	pmin = null;
	clampView();
	mgraphics.redraw();
}

// "offsets o1 o2 ...": per-slice start offsets in frames
function offsets() { offs = arrayfromargs(arguments); mgraphics.redraw(); }

function select(n) {
	sel = n;
	if (zoom > 1 && starts.length > sel) {
		var s = starts[sel];
		if (s < viewStart || s > viewStart + viewLen()) centerOn(s);
	}
	mgraphics.redraw();
}

function zoomto(z) { setZoom(z, starts.length > sel ? starts[sel] : 0, 0.15); }

function viewLen() { return Math.max(16, frames / zoom); }
function clampView() { viewStart = clamp(viewStart, 0, Math.max(0, frames - viewLen())); }
function centerOn(f) { viewStart = f - viewLen() * 0.15; clampView(); }
function f2x(f, w) { return (f - viewStart) / viewLen() * w; }
function x2f(x, w) { return viewStart + x / w * viewLen(); }
function off(i) { return (i < offs.length && offs[i] > 0) ? offs[i] : 0; }
function sliceEnd(i) { return i + 1 < starts.length ? starts[i + 1] : frames; }

// zoom to z keeping frame `anchor` at the same relative x position (0..1)
function setZoom(z, anchor, rel) {
	zoom = clamp(z, 1, MAXZOOM);
	viewStart = anchor - rel * viewLen();
	clampView();
	mgraphics.redraw();
}

function poll() {
	if (!playBuf) return;
	var p = playBuf.peek(1, 0, MAXV), s = playBuf.peek(2, 0, MAXV);
	if (typeof p === "number") p = [p];
	if (typeof s === "number") s = [s];
	heads = [];
	for (var i = 0; i < p.length; i++) if (p[i] >= 0) heads.push({ pos: p[i], slice: Math.round(s[i]) });
	if (heads.length || wasPlaying) mgraphics.redraw();
	wasPlaying = heads.length > 0;
}

function computePeaks() {
	pmin = []; pmax = [];
	for (var c = 0; c < COLS; c++) { pmin.push(0); pmax.push(0); }
	peakKey = frames + ":" + zoom + ":" + Math.round(viewStart);
	if (!buf || frames <= 0) return;
	var ch = buf.channelcount();
	var v0 = Math.floor(viewStart), vlen = Math.max(1, Math.floor(viewLen()));
	var v1 = Math.min(frames, v0 + vlen);
	var chunk = 65536;
	for (var start = v0; start < v1; start += chunk) {
		var cnt = Math.min(chunk, v1 - start);
		var a = buf.peek(1, start, cnt);
		var b = ch > 1 ? buf.peek(2, start, cnt) : null;
		if (typeof a === "number") a = [a];
		if (b !== null && typeof b === "number") b = [b];
		for (var k = 0; k < cnt; k++) {
			var v = b ? 0.5 * (a[k] + b[k]) : a[k];
			var col = Math.min(COLS - 1, Math.floor((start + k - v0) * COLS / vlen));
			if (v < pmin[col]) pmin[col] = v;
			if (v > pmax[col]) pmax[col] = v;
		}
	}
	// when zoomed far in there are fewer samples than columns: fill the gaps
	for (var g = 1; g < COLS; g++) {
		if (pmin[g] === 0 && pmax[g] === 0) { pmin[g] = pmin[g - 1]; pmax[g] = pmax[g - 1]; }
	}
	var peak = 0.0001;
	for (var j = 0; j < COLS; j++) peak = Math.max(peak, pmax[j], -pmin[j]);
	for (var m = 0; m < COLS; m++) { pmax[m] /= peak; pmin[m] /= peak; }
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

// zoom buttons: [label, x, y, w, h] from the top-right corner
function buttons(w) {
	return [["−", w - 66, 3, 16, 13], ["+", w - 48, 3, 16, 13], ["Fit", w - 30, 3, 26, 13]];
}

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(C_BG);
	mgraphics.rectangle_rounded(0, 0, w, h, 6, 6);
	mgraphics.fill();
	var mid = h / 2;
	mgraphics.select_font_face("Arial");

	if (!buf || frames <= 0) {
		rgba(C_TEXT);
		mgraphics.set_font_size(12);
		var t = "Drop a sample here";
		var tw = mgraphics.text_measure(t)[0];
		mgraphics.move_to((w - tw) / 2, mid + 4);
		mgraphics.show_text(t);
		border(w, h);
		return;
	}
	var key = frames + ":" + zoom + ":" + Math.round(viewStart);
	if (!pmin || key !== peakKey) computePeaks();

	var n = starts.length;
	var shown = starts.slice(0);
	if (drag && (drag.kind === "marker" || drag.kind === "master")) shown[drag.i] = drag.f;
	var shownOff = [];
	for (var o = 0; o < n; o++) shownOff.push(off(o));
	if (drag && drag.kind === "start") shownOff[drag.i] = drag.f - starts[drag.i];

	// selected slice tint
	if (n > 0 && sel < n) {
		var x0 = f2x(shown[sel], w), x1 = f2x(sel + 1 < n ? shown[sel + 1] : frames, w);
		rgba(C_SEL);
		mgraphics.rectangle(x0, 0, Math.max(1, x1 - x0), h);
		mgraphics.fill();
	}

	// scanning highlight
	for (var v = 0; v < heads.length; v++) {
		var hs = heads[v].slice;
		if (hs < 0 || hs >= n) continue;
		var a0 = f2x(starts[hs] + off(hs), w), hx = f2x(heads[v].pos, w);
		rgba(C_SCAN);
		mgraphics.rectangle(Math.min(a0, hx), 0, Math.abs(hx - a0), h);
		mgraphics.fill();
	}

	rgba(C_CENTER);
	mgraphics.set_line_width(1);
	mgraphics.move_to(0, mid + 0.5);
	mgraphics.line_to(w, mid + 0.5);
	mgraphics.stroke();

	// filled waveform
	var amp = (mid - 6) * 0.92;
	mgraphics.move_to(0, mid - pmax[0] * amp);
	for (var c = 1; c < COLS; c++) mgraphics.line_to(c / (COLS - 1) * w, mid - pmax[c] * amp);
	for (var d = COLS - 1; d >= 0; d--) mgraphics.line_to(d / (COLS - 1) * w, mid - pmin[d] * amp);
	mgraphics.close_path();
	rgba(C_FILL);
	mgraphics.fill_preserve();
	rgba(C_OUTLINE);
	mgraphics.set_line_width(1);
	mgraphics.stroke();

	// dim what is before the master marker and what each start handle skips
	rgba(C_DIM);
	if (n > 0 && shown[0] > viewStart) {
		mgraphics.rectangle(0, 0, f2x(shown[0], w), h);
		mgraphics.fill();
	}
	for (var q = 0; q < n; q++) {
		if (shownOff[q] > 0) {
			var qa = f2x(shown[q], w), qb = f2x(shown[q] + shownOff[q], w);
			mgraphics.rectangle(qa, 0, qb - qa, h);
			mgraphics.fill();
		}
	}

	// slice markers (marker 0 = master marker)
	mgraphics.set_font_size(9);
	var lastLabel = -100;
	for (var i = 0; i < n; i++) {
		var sx = Math.floor(f2x(shown[i], w)) + 0.5;
		if (sx < -1 || sx > w + 1) continue;
		var hot = (i === sel || (drag && drag.i === i));
		if (i === 0) {
			rgba(C_MASTER);
			mgraphics.set_line_width(2);
			mgraphics.move_to(sx, 0);
			mgraphics.line_to(sx, h - HANDLE_ZONE);
			mgraphics.stroke();
			mgraphics.rectangle(sx, 0, 11, 11);
			mgraphics.fill();
			rgba([0.1, 0.1, 0.1, 1]);
			mgraphics.move_to(sx + 2, 9);
			mgraphics.show_text("M");
			lastLabel = sx + 10;
			continue;
		}
		rgba(hot ? C_LINE_SEL : C_LINE);
		mgraphics.set_line_width(hot ? 1.5 : 1);
		mgraphics.move_to(sx, 0);
		mgraphics.line_to(sx, h - HANDLE_ZONE);
		mgraphics.stroke();
		mgraphics.move_to(sx - 3, 0);
		mgraphics.line_to(sx + 3, 0);
		mgraphics.line_to(sx, 5);
		mgraphics.close_path();
		mgraphics.fill();
		if (sx - lastLabel > 14 || hot) {
			rgba(hot ? C_LINE_SEL : C_TEXT);
			mgraphics.move_to(sx + 3, 13);
			mgraphics.show_text(String(i + 1));
			lastLabel = sx;
		}
	}

	// start handles (bottom edge): one per slice
	for (var s = 0; s < n; s++) {
		var hx2 = Math.floor(f2x(shown[s] + shownOff[s], w)) + 0.5;
		if (hx2 < -6 || hx2 > w + 6) continue;
		var hotS = (s === sel || (drag && drag.kind === "start" && drag.i === s));
		rgba(hotS ? C_LINE_SEL : C_LINE);
		mgraphics.move_to(hx2 - 4, h - 1);
		mgraphics.line_to(hx2 + 4, h - 1);
		mgraphics.line_to(hx2, h - 8);
		mgraphics.close_path();
		mgraphics.fill();
		if (shownOff[s] > 0) {
			mgraphics.set_line_width(1);
			mgraphics.move_to(hx2, h - 8);
			mgraphics.line_to(hx2, h - HANDLE_ZONE - 4);
			mgraphics.stroke();
		}
	}

	// playheads
	rgba(C_HEAD);
	mgraphics.set_line_width(1);
	for (var r = 0; r < heads.length; r++) {
		var px = Math.floor(f2x(heads[r].pos, w)) + 0.5;
		mgraphics.move_to(px, 0);
		mgraphics.line_to(px, h);
		mgraphics.stroke();
	}

	// overview bar (where the view sits in the whole sample)
	if (zoom > 1) {
		rgba(C_BTN);
		mgraphics.rectangle(0, h - 2, w, 2);
		mgraphics.fill();
		rgba(C_OUTLINE);
		mgraphics.rectangle(viewStart / frames * w, h - 2, Math.max(4, viewLen() / frames * w), 2);
		mgraphics.fill();
	}

	// zoom buttons
	var bs = buttons(w);
	mgraphics.set_font_size(10);
	for (var bi = 0; bi < bs.length; bi++) {
		var bb = bs[bi];
		rgba(C_BTN);
		mgraphics.rectangle_rounded(bb[1], bb[2], bb[3], bb[4], 3, 3);
		mgraphics.fill();
		rgba(C_BTN_TXT);
		var bw = mgraphics.text_measure(bb[0])[0];
		mgraphics.move_to(bb[1] + (bb[3] - bw) / 2, bb[2] + 10);
		mgraphics.show_text(bb[0]);
	}

	if (infoText) {
		rgba(C_TEXT);
		mgraphics.set_font_size(9);
		var it = infoText + (zoom > 1 ? "  ·  " + zoom.toFixed(1) + "x" : "");
		var iw = mgraphics.text_measure(it)[0];
		mgraphics.move_to(w - iw - 6, h - HANDLE_ZONE - 2);
		mgraphics.show_text(it);
	}
	rgba([0.62, 0.65, 0.96, 0.35]);
	mgraphics.set_font_size(8);
	mgraphics.move_to(4, h - HANDLE_ZONE - 2);
	mgraphics.show_text("v" + VERSION);
	border(w, h);
}

function border(w, h) {
	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 6, 6);
	mgraphics.stroke();
}

// ---------------------------------------------------------------- mouse

function nearest(list, x, w, maxd) {
	var best = -1, bd = maxd + 1;
	for (var i = 0; i < list.length; i++) {
		var d = Math.abs(f2x(list[i], w) - x);
		if (d < bd) { bd = d; best = i; }
	}
	return best;
}

function sliceAt(f) {
	var i = starts.length - 1;
	while (i > 0 && starts[i] > f) i--;
	return i;
}

function hitButton(x, y, w) {
	var bs = buttons(w);
	for (var i = 0; i < bs.length; i++) {
		var b = bs[i];
		if (x >= b[1] && x <= b[1] + b[3] && y >= b[2] && y <= b[2] + b[4]) return b[0];
	}
	return null;
}

function onclick(x, y) {
	if (DEBUG) post("Simplest view: click", Math.round(x), Math.round(y), "frames", frames, "slices", starts.length, "\n");
	if (frames <= 0 || starts.length === 0) return;
	var w = mgraphics.size[0], h = mgraphics.size[1];
	var btn = hitButton(x, y, w);
	if (btn) {
		var centre = viewStart + viewLen() / 2;
		if (btn === "+") setZoom(zoom * 2, centre, 0.5);
		else if (btn === "−") setZoom(zoom / 2, centre, 0.5);
		else setZoom(1, 0, 0);
		drag = { kind: "button" };
		return;
	}
	var i;
	if (y >= h - HANDLE_ZONE) {                          // start handles
		var handles = [];
		for (var k = 0; k < starts.length; k++) handles.push(starts[k] + off(k));
		i = nearest(handles, x, w, GRAB + 2);
		if (i >= 0) {
			drag = { kind: "start", i: i, f: handles[i], x0: x, moved: false };
			outlet(0, "select", i + 1);
			return;
		}
	}
	i = nearest(starts, x, w, GRAB);
	if (i === 0) {
		drag = { kind: "master", i: 0, f: starts[0], x0: x, moved: false };
		outlet(0, "select", 1);
		return;
	}
	if (i > 0) {
		drag = { kind: "marker", i: i, f: starts[i], x0: x, moved: false };
		outlet(0, "select", i + 1);
		return;
	}
	// empty space: click selects; drag zooms (vertical) and scrolls (horizontal)
	drag = { kind: "view", x0: x, y0: y, lastX: x, lastY: y, anchor: x2f(x, w), rel: x / w, moved: false };
	outlet(0, "select", sliceAt(x2f(x, w)) + 1);
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag || frames <= 0) return;
	var w = mgraphics.size[0];
	var up = !button;
	if (DEBUG && (up || !drag.logged)) { post("Simplest view: drag", drag.kind, up ? "release" : "start", "\n"); drag.logged = true; }
	if (drag.kind === "button") { if (up) drag = null; return; }
	if (Math.abs(x - drag.x0) > 2 || (drag.y0 !== undefined && Math.abs(y - drag.y0) > 2)) drag.moved = true;

	if (drag.kind === "marker") {
		drag.f = clamp(Math.round(x2f(x, w)), starts[drag.i - 1] + 32, sliceEnd(drag.i) - 32);
		if (up && drag.moved) outlet(0, "move", drag.i, drag.f);
	} else if (drag.kind === "master") {
		drag.f = clamp(Math.round(x2f(x, w)), 0, Math.max(0, frames - 64));
		if (up && drag.moved) outlet(0, "masterstart", drag.f);
	} else if (drag.kind === "start") {
		drag.f = clamp(Math.round(x2f(x, w)), starts[drag.i], sliceEnd(drag.i) - 64);
		if (up && drag.moved) outlet(0, "startoff", drag.i, drag.f);
	} else if (drag.kind === "view") {
		var dy = y - drag.lastY, dx = x - drag.lastX;
		drag.lastX = x; drag.lastY = y;
		if (dy !== 0) {                                   // up = zoom in, down = zoom out
			zoom = clamp(zoom * Math.pow(1.03, -dy), 1, MAXZOOM);
			viewStart = drag.anchor - drag.rel * viewLen();
		}
		if (dx !== 0 && zoom > 1) {
			viewStart -= dx / w * viewLen();
			drag.anchor = viewStart + drag.rel * viewLen();
		}
		clampView();
	}
	if (up) drag = null;
	mgraphics.redraw();
}
ondrag.local = 1;

function ondblclick(x, y) {
	if (frames <= 0) return;
	var w = mgraphics.size[0], h = mgraphics.size[1];
	drag = null;
	if (hitButton(x, y, w)) return;
	if (y >= h - HANDLE_ZONE) {                          // double-click a start handle: reset it
		var handles = [];
		for (var k = 0; k < starts.length; k++) handles.push(starts[k] + off(k));
		var s = nearest(handles, x, w, GRAB + 2);
		if (s >= 0) { outlet(0, "startoff", s, starts[s]); return; }
	}
	var m = nearest(starts, x, w, GRAB);
	if (m > 0) outlet(0, "delmarker", m);
	else if (m < 0) outlet(0, "addmarker", Math.round(x2f(x, w)));
}
ondblclick.local = 1;

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
