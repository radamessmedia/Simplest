// Simplest view: waveform, slice markers, playheads, zoom and marker editing.
//
//   click            select a slice
//   drag a marker    move that slice's start
//   double-click     add a marker (on empty space) / delete a marker (on a marker)
//   mouse wheel      zoom around the mouse (or use the Zoom box)
//   drag empty space pan when zoomed in
//
// Samples are dropped onto this area (a live.drop sits behind it in the patch).

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var COLS = 400;
var MAXV = 8;            // voices to show playheads for
var GRAB = 4;            // px distance to grab a marker
var buf = null, playBuf = null;
var frames = 0;
var starts = [];
var sel = 0;
var pmin = null, pmax = null, peakKey = "";
var infoText = "";
var zoom = 1, viewStart = 0;
var heads = [];          // [{pos, slice}]
var dragMarker = -1, dragFrame = 0, panFrom = -1, panStart = 0, downX = 0, moved = false;

// ---- colours (branding: lilac blue). Edit freely.
var C_BG       = [0.075, 0.078, 0.10, 1];
var C_BORDER   = [0.62, 0.65, 0.96, 0.55];
var C_OUTLINE  = [0.66, 0.69, 1.00, 1];    // waveform outline
var C_FILL     = [0.30, 0.32, 0.58, 1];    // waveform inside (darker lilac blue)
var C_SEL      = [0.62, 0.65, 0.96, 0.16]; // selected slice tint
var C_SCAN     = [0.80, 0.82, 1.00, 0.22]; // scanning highlight (played part of a slice)
var C_HEAD     = [1.00, 1.00, 1.00, 0.95]; // playhead line
var C_LINE     = [0.62, 0.65, 0.96, 0.30];
var C_LINE_SEL = [0.80, 0.82, 1.00, 1];
var C_TEXT     = [0.80, 0.82, 1.00, 0.75];
var C_CENTER   = [0.62, 0.65, 0.96, 0.15];
var C_ZOOMBAR  = [0.62, 0.65, 0.96, 0.45];

// ---- animation: poll the voices' playhead buffer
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
	mgraphics.redraw();
}

function select(n) {
	sel = n;
	if (zoom > 1 && starts.length > sel) {
		var s = starts[sel];
		if (s < viewStart || s > viewStart + viewLen()) centerOn(s);
	}
	mgraphics.redraw();
}

// Zoom box (1..64x): zoom around the selected slice's start
function zoomto(z) {
	zoom = Math.max(1, Math.min(64, z));
	centerOn(starts.length > sel ? starts[sel] : 0);
	mgraphics.redraw();
}

function viewLen() { return Math.max(1, frames / zoom); }
function centerOn(f) { viewStart = clamp(f - viewLen() * 0.15, 0, Math.max(0, frames - viewLen())); }
function f2x(f, w) { return (f - viewStart) / viewLen() * w; }
function x2f(x, w) { return viewStart + x / w * viewLen(); }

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
	// normalise to the loudest part of the whole display
	var peak = 0.0001;
	for (var j = 0; j < COLS; j++) peak = Math.max(peak, pmax[j], -pmin[j]);
	for (var m = 0; m < COLS; m++) { pmax[m] /= peak; pmin[m] /= peak; }
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }
function sliceEnd(i) { return i + 1 < starts.length ? starts[i + 1] : frames; }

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
	if (dragMarker > 0) shown[dragMarker] = dragFrame;

	// selected slice tint
	if (n > 0 && sel < n) {
		var x0 = f2x(shown[sel], w), x1 = f2x(sel + 1 < n ? shown[sel + 1] : frames, w);
		rgba(C_SEL);
		mgraphics.rectangle(x0, 0, Math.max(1, x1 - x0), h);
		mgraphics.fill();
	}

	// scanning highlight: the part of each playing slice that has been played so far
	for (var v = 0; v < heads.length; v++) {
		var hs = heads[v].slice;
		if (hs < 0 || hs >= n) continue;
		var a0 = f2x(starts[hs], w), hx = f2x(heads[v].pos, w);
		rgba(C_SCAN);
		mgraphics.rectangle(Math.min(a0, hx), 0, Math.abs(hx - a0), h);
		mgraphics.fill();
	}

	rgba(C_CENTER);
	mgraphics.set_line_width(1);
	mgraphics.move_to(0, mid + 0.5);
	mgraphics.line_to(w, mid + 0.5);
	mgraphics.stroke();

	// filled waveform: top edge left->right, bottom edge right->left
	var amp = mid * 0.88;
	mgraphics.move_to(0, mid - pmax[0] * amp);
	for (var c = 1; c < COLS; c++) mgraphics.line_to(c / (COLS - 1) * w, mid - pmax[c] * amp);
	for (var d = COLS - 1; d >= 0; d--) mgraphics.line_to(d / (COLS - 1) * w, mid - pmin[d] * amp);
	mgraphics.close_path();
	rgba(C_FILL);
	mgraphics.fill_preserve();
	rgba(C_OUTLINE);
	mgraphics.set_line_width(1);
	mgraphics.stroke();

	// markers
	mgraphics.set_font_size(9);
	var lastLabel = -100;
	for (var i = 0; i < n; i++) {
		var sx = Math.floor(f2x(shown[i], w)) + 0.5;
		if (sx < -1 || sx > w + 1) continue;
		var hot = (i === sel || i === dragMarker);
		rgba(hot ? C_LINE_SEL : C_LINE);
		mgraphics.set_line_width(hot ? 1.5 : 1);
		mgraphics.move_to(sx, 0);
		mgraphics.line_to(sx, h);
		mgraphics.stroke();
		if (i > 0) {   // little grab handle
			mgraphics.move_to(sx - 3, 0);
			mgraphics.line_to(sx + 3, 0);
			mgraphics.line_to(sx, 5);
			mgraphics.close_path();
			mgraphics.fill();
		}
		if (sx - lastLabel > 14 || hot) {
			rgba(hot ? C_LINE_SEL : C_TEXT);
			mgraphics.move_to(sx + 3, 13);
			mgraphics.show_text(String(i + 1));
			lastLabel = sx;
		}
	}

	// playheads
	rgba(C_HEAD);
	mgraphics.set_line_width(1);
	for (var q = 0; q < heads.length; q++) {
		var px = Math.floor(f2x(heads[q].pos, w)) + 0.5;
		mgraphics.move_to(px, 0);
		mgraphics.line_to(px, h);
		mgraphics.stroke();
	}

	// zoom bar: where the view is inside the whole sample
	if (zoom > 1) {
		rgba(C_ZOOMBAR);
		mgraphics.rectangle(viewStart / frames * w, h - 3, Math.max(4, viewLen() / frames * w), 2);
		mgraphics.fill();
	}

	if (infoText) {
		rgba(C_TEXT);
		mgraphics.set_font_size(9);
		var it = infoText + (zoom > 1 ? "  ·  " + zoom.toFixed(1) + "x" : "");
		var iw = mgraphics.text_measure(it)[0];
		mgraphics.move_to(w - iw - 6, h - 6);
		mgraphics.show_text(it);
	}
	border(w, h);
}

function border(w, h) {
	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 6, 6);
	mgraphics.stroke();
}

// ---------------------------------------------------------------- mouse

function markerAt(x, w) {
	var best = -1, bd = GRAB + 1;
	for (var i = 1; i < starts.length; i++) {
		var d = Math.abs(f2x(starts[i], w) - x);
		if (d < bd) { bd = d; best = i; }
	}
	return best;
}

function sliceAt(f) {
	var i = starts.length - 1;
	while (i > 0 && starts[i] > f) i--;
	return i;
}

function onclick(x, y) {
	if (frames <= 0 || starts.length === 0) return;
	var w = mgraphics.size[0];
	downX = x; moved = false;
	dragMarker = markerAt(x, w);
	if (dragMarker > 0) {
		dragFrame = starts[dragMarker];
		outlet(0, "select", dragMarker + 1);
	} else {
		panFrom = x; panStart = viewStart;
		outlet(0, "select", sliceAt(x2f(x, w)) + 1);
	}
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (frames <= 0) return;
	var w = mgraphics.size[0];
	if (Math.abs(x - downX) > 2) moved = true;
	if (dragMarker > 0) {
		var lo = starts[dragMarker - 1] + 32;
		var hi = sliceEnd(dragMarker) - 32;
		dragFrame = clamp(Math.round(x2f(x, w)), lo, hi);
		if (!button) {           // mouse up
			if (moved) outlet(0, "move", dragMarker, dragFrame);
			dragMarker = -1;
		}
		mgraphics.redraw();
	} else if (panFrom >= 0 && zoom > 1) {
		viewStart = clamp(panStart - (x - panFrom) / w * viewLen(), 0, frames - viewLen());
		if (!button) panFrom = -1;
		mgraphics.redraw();
	}
	if (!button) { panFrom = -1; dragMarker = -1; }
}
ondrag.local = 1;

function ondblclick(x, y) {
	if (frames <= 0) return;
	var w = mgraphics.size[0];
	dragMarker = -1;
	var m = markerAt(x, w);
	if (m > 0) outlet(0, "delmarker", m);
	else outlet(0, "addmarker", Math.round(x2f(x, w)));
}
ondblclick.local = 1;

function onwheel(x, y, dx, dy) {
	if (frames <= 0 || !dy) return;
	var w = mgraphics.size[0];
	var anchor = x2f(x, w);
	zoom = clamp(zoom * (dy > 0 ? 1.25 : 0.8), 1, 64);
	viewStart = clamp(anchor - x / w * viewLen(), 0, Math.max(0, frames - viewLen()));
	outlet(0, "zoomset", Math.round(zoom * 10) / 10);
	mgraphics.redraw();
}
onwheel.local = 1;

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
