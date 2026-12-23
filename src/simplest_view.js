// Simplest view: waveform, slice markers, start handles, master marker, playheads, zoom.
//
//   mouse wheel                  zoom in / out around the mouse (smooth)
//   shift + wheel / sideways     scroll
//   drag empty space             scroll (any button: left, or hold the wheel button)
//   click empty space            select a slice
//   − / + / Fit buttons          zoom (bottom right of the display)
//   drag a slice marker          move that slice's boundary
//   drag the master marker       (neon green, first marker) move where slicing begins (re-slices)
//   drag a start handle (▲)      fine-tune where that slice starts playing (bottom edge)
//   double-click                 add a marker / delete the marker under the mouse
//
// Samples are dropped onto this area (a live.drop sits behind it in the patch).

var VERSION = "0.61";
var DEBUG = 0;           // 1 = print mouse events to the Max Console
post("Simplest view", VERSION, "loaded\n");

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var COLS = 372;          // one column per pixel of the default display width
var MAXV = 8;            // voices to show playheads for
var GRAB = 6;            // px distance to grab a marker (and to highlight it on hover)
var HANDLE_ZONE = 12;    // bottom strip where start handles live
var MAXZOOM = 512;
var WHEEL_STEP = 1.7;    // zoom factor per wheel notch (raise for faster zoom)
var PAN_SPEED = 0.3;     // fraction of the view scrolled per wheel notch
var buf = null, playBuf = null;
var frames = 0;
var starts = [];
var offs = [];
var notes = [];          // MIDI note per slice (for the labels)
var custom = [];         // 1 = slice has a hand-set note
var sel = 0;
var pyr = null;          // peak pyramid, built once per sample
var bins = null;         // {first, fpc, mn[], mx[]} peaks for the current view
var layer = null, layerKey = "";   // cached waveform picture
var infoText = "";
var zoom = 1, viewStart = 0;
var heads = [];
var drag = null;         // {kind: "marker"|"master"|"start"|"pan"|"button", ...}
var selfSelect = false;
var pvStarts = null;     // slice positions while the master marker is being dragged
var hover = null;        // {kind: "marker"|"start", i} under the mouse (not dragging)  // the view asked for this selection: don't move the view

// smooth zoom target
var zTarget = 1, zAnchor = 0, zRel = 0;
var moving = false;      // view is changing: draw directly instead of caching

// ---- colours (branding: lilac blue). Edit freely.
var C_BG       = [0.105, 0.108, 0.135, 1];
var C_BORDER   = [0.62, 0.65, 0.96, 0.55];
var C_OUTLINE  = [0.66, 0.69, 1.00, 1];    // waveform outline
var C_FILL     = [0.30, 0.32, 0.58, 1];    // waveform inside (darker lilac blue)
var C_SEL      = [0.62, 0.65, 0.96, 0.16]; // selected slice tint
var C_SCAN     = [0.80, 0.82, 1.00, 0.22]; // scanning highlight
var C_HEAD     = [1.00, 1.00, 1.00, 0.95]; // playhead line
var C_LINE     = [0.62, 0.65, 0.96, 0.30];
var C_LINE_SEL = [0.80, 0.82, 1.00, 1];
var C_HOVER    = [0.22, 1.00, 0.08, 1];    // marker under the mouse (neon green): grab it here
var C_MASTER   = [0.22, 1.00, 0.08, 1];    // master marker: neon green accent
var C_DIM      = [0.0, 0.0, 0.0, 0.45];    // before the master marker / skipped by a start handle
var C_TEXT     = [0.80, 0.82, 1.00, 0.75];
var C_CUSTOM   = [1.00, 0.85, 0.45, 0.9];  // label colour for hand-mapped notes
var C_CENTER   = [0.62, 0.65, 0.96, 0.15];
var C_BTN      = [0.24, 0.25, 0.35, 1];    // zoom buttons: fully opaque
var C_BTN_TXT  = [0.88, 0.90, 1.00, 1];
var C_BAR      = [0.62, 0.65, 0.96, 0.18];    // overview bar background
var C_PREVIEW  = [0.22, 1.00, 0.08, 0.55];    // where the slices will land while you drag the master marker

var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function noteName(n) { return NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 2); }   // Live: 60 = C3

// ---- tasks
var anim = new Task(poll, this);           // playheads
anim.interval = 33;
var wasPlaying = false;
var zoomTask = new Task(zoomStep, this);   // smooth zoom
zoomTask.interval = 16;
var settleTask = new Task(settle, this);   // rebuild the cached picture once movement stops
settleTask.interval = 120;

// ---------------------------------------------------------------- messages

function buffer(name) { buf = new Buffer(name); resetAnalysis(); }
function playbuf(name) { playBuf = new Buffer(name); anim.repeat(); }
function reload() { resetAnalysis(); zoom = zTarget = 1; viewStart = 0; }
function info() { infoText = arrayfromargs(arguments).join(" "); mgraphics.redraw(); }

// note <text>: a short message shown over the waveform for a few seconds (e.g. which sample was loaded,
// or why the dice / previous / next buttons could not load one)
var noteText = "";
var noteTask = new Task(function () { noteText = ""; mgraphics.redraw(); }, this);
function note() {
	noteText = arrayfromargs(arguments).join(" ");
	mgraphics.redraw();
	noteTask.cancel();
	noteTask.schedule(3500);
}
// ---- sample tempo tag, top right: "120.0 BPM" and a chain (lit = follows the Live set's tempo).
//   drag the number up / down   set the sample's own tempo (this unlinks it)
//   double-click the number     work it out from the sample's length
//   click the chain             link / unlink
// Warping stretches every slice by  sample tempo / Live tempo, so this is the number it depends on.
var tagBpm = 120, tagLink = 1;
var TAG_W = 70, TAG_H = 14, TAG_CHAIN = 16;
function bpmtag(b, l) { tagBpm = b; tagLink = l ? 1 : 0; mgraphics.redraw(); }
function tagHit(x, y, w) {
	if (frames <= 0 || y > TAG_H || x < w - TAG_W) return null;
	return x >= w - TAG_CHAIN ? "chain" : "bpm";
}
function drawTag(w) {
	rgba(C_BTN);
	mgraphics.rectangle(w - TAG_W, 0, TAG_W, TAG_H);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.08, 0.08, 0.1, 1);
	mgraphics.rectangle(w - TAG_CHAIN, 0, 1, TAG_H);
	mgraphics.fill();
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(9.5);
	rgba(C_BTN_TXT);
	var t = tagBpm.toFixed(1) + " BPM", tw = mgraphics.text_measure(t)[0];
	mgraphics.move_to(w - TAG_CHAIN - 4 - tw, 10.5);
	mgraphics.show_text(t);
	// chain: two links, bright when linked
	if (tagLink) rgba(C_BTN_TXT); else mgraphics.set_source_rgba(0.88, 0.90, 1.00, 0.3);
	mgraphics.set_line_width(1.2);
	var cx = w - TAG_CHAIN / 2 + 0.5, cy = TAG_H / 2;
	mgraphics.rectangle_rounded(cx - 5.5, cy - 2.2, 6.5, 4.4, 2.2, 2.2);
	mgraphics.stroke();
	mgraphics.rectangle_rounded(cx - 1, cy - 2.2, 6.5, 4.4, 2.2, 2.2);
	mgraphics.stroke();
}

function drawNote(w, h) {
	if (!noteText) return;
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(9.5);
	var t = noteText, tw = mgraphics.text_measure(t)[0];
	while (tw > w - 100 && t.length > 8) { t = "…" + t.substring(Math.max(2, Math.ceil(t.length * 0.15))); tw = mgraphics.text_measure(t)[0]; }
	rgba(C_BTN);                                   // opaque strip in the bottom-left corner, level with the buttons
	mgraphics.rectangle(0, h - 14, tw + 10, 14);
	mgraphics.fill();
	rgba(C_BTN_TXT);
	mgraphics.move_to(5, h - 4);
	mgraphics.show_text(t);
}

function resetAnalysis() { pyr = null; bstate = null; bins = null; layer = null; builder.cancel(); }

function slices() {
	var a = arrayfromargs(arguments);
	if (a[0] !== frames) { zoom = zTarget = 1; viewStart = 0; resetAnalysis(); }
	frames = a[0];
	starts = a.slice(1);
	clampView();
	mgraphics.redraw();
}

// "preview s1 s2 ...": where the slices would go for the master position being dragged
function preview() { pvStarts = arrayfromargs(arguments); mgraphics.redraw(); }
// "offsets o1 o2 ...": per-slice start offsets in frames
function offsets() { offs = arrayfromargs(arguments); mgraphics.redraw(); }

// "notes n1 c1 n2 c2 ...": MIDI note and custom flag per slice
function notemap() {
	var a = arrayfromargs(arguments);
	notes = []; custom = [];
	for (var i = 0; i + 1 < a.length; i += 2) { notes.push(a[i]); custom.push(a[i + 1]); }
	mgraphics.redraw();
}

function select(n) {
	sel = n;
	// only follow the selection when it came from outside (number box, Last Played)
	if (!selfSelect && zoom > 1 && starts.length > sel) {
		var s = starts[sel];
		if (s < viewStart || s > viewStart + viewLen()) { viewStart = s - viewLen() * 0.15; clampView(); }
	}
	mgraphics.redraw();
}

function emitSelect(i) { selfSelect = true; outlet(0, "select", i + 1); selfSelect = false; }

// ---------------------------------------------------------------- view maths

function viewLen() { return Math.max(16, frames / zoom); }
function clampView() { viewStart = clamp(viewStart, 0, Math.max(0, frames - viewLen())); }
function f2x(f, w) { return (f - viewStart) / viewLen() * w; }
function x2f(x, w) { return viewStart + x / w * viewLen(); }
function off(i) { return (i < offs.length && offs[i] > 0) ? offs[i] : 0; }
function sliceEnd(i) { return i + 1 < starts.length ? starts[i + 1] : frames; }

// animate towards zoom z, keeping frame `anchor` at relative x `rel` (0..1)
function zoomTo(z, anchor, rel) {
	zTarget = clamp(z, 1, MAXZOOM);
	zAnchor = anchor; zRel = rel;
	moving = true;
	zoomTask.repeat();
}

function zoomStep() {
	var lz = Math.log(zoom), lt = Math.log(zTarget);
	var d = lt - lz;
	if (Math.abs(d) < 0.01) { zoom = zTarget; zoomTask.cancel(); kickSettle(); }
	else zoom = Math.exp(lz + d * 0.5);           // ease out
	viewStart = zAnchor - zRel * viewLen();
	clampView();
	mgraphics.redraw();
}

function kickSettle() { moving = true; settleTask.cancel(); settleTask.schedule(120); }
function settle() { moving = false; layer = null; mgraphics.redraw(); }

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

// ---------------------------------------------------------------- peak pyramid
// min/max per block at several block sizes, analysed once per sample in small background steps.
var BASE = 32, STEP = 4, LEVELS = 6;   // block sizes 32, 128, 512, 2k, 8k, 32k frames
var builder = new Task(buildStep, this);
builder.interval = 5;
var bstate = null;
var CHUNK = BASE * 4096;

function startPyramid() {
	pyr = null; bstate = null; builder.cancel();
	if (!buf || frames <= 0) return;
	var nb = Math.ceil(frames / BASE);
	bstate = { start: 0, ch: buf.channelcount(), mn: new Array(nb), mx: new Array(nb) };
	builder.repeat();
}

function buildStep() {
	if (!bstate) { builder.cancel(); return; }
	var st = bstate, start = st.start;
	var cnt = Math.min(CHUNK, frames - start);
	if (cnt > 0) {
		var a = buf.peek(1, start, cnt);
		var b = st.ch > 1 ? buf.peek(2, start, cnt) : null;
		if (typeof a === "number") a = [a];
		if (b !== null && typeof b === "number") b = [b];
		var blk = Math.floor(start / BASE), k = 0;
		while (k < cnt) {
			var end = Math.min(cnt, k + BASE), lo = 0, hi = 0;
			for (; k < end; k++) {
				var v = b ? 0.5 * (a[k] + b[k]) : a[k];
				if (v < lo) lo = v;
				if (v > hi) hi = v;
			}
			st.mn[blk] = lo; st.mx[blk] = hi; blk++;
		}
		st.start += cnt;
	}
	if (st.start >= frames) {
		builder.cancel();
		finishPyramid(st.mn, st.mx);
		bstate = null; bins = null; layer = null;
		mgraphics.redraw();
	}
}

function finishPyramid(mn, mx) {
	var P2 = { mins: [mn], maxs: [mx], sizes: [BASE], peak: 0.0001 };
	for (var L = 1; L < LEVELS; L++) {
		var pm = P2.mins[L - 1], px = P2.maxs[L - 1];
		var n2 = Math.ceil(pm.length / STEP), m2 = new Array(n2), x2 = new Array(n2);
		for (var j = 0; j < n2; j++) {
			var l2 = 0, h2 = 0;
			for (var q = j * STEP; q < Math.min(pm.length, j * STEP + STEP); q++) {
				if (pm[q] < l2) l2 = pm[q];
				if (px[q] > h2) h2 = px[q];
			}
			m2[j] = l2; x2[j] = h2;
		}
		P2.mins.push(m2); P2.maxs.push(x2); P2.sizes.push(P2.sizes[L - 1] * STEP);
	}
	var top = P2.mins.length - 1;
	for (var t = 0; t < P2.mins[top].length; t++) P2.peak = Math.max(P2.peak, -P2.mins[top][t], P2.maxs[top][t]);
	pyr = P2;
}

// Peaks for the current view. Bins sit on a grid that is fixed to the SAMPLE (multiples of
// frames-per-column), not to the screen, so scrolling slides the shape instead of re-binning it.
function computeBins(w) {
	if (!pyr) { if (!bstate) startPyramid(); return null; }
	var cols = Math.max(32, Math.round(w));
	var fpc = viewLen() / cols;
	var first = Math.floor(viewStart / fpc) - 1;
	var n = cols + 3;
	if (bins && bins.fpc === fpc && bins.first === first && bins.n === n) return bins;
	var mn = new Array(n), mx = new Array(n), i;
	if (fpc < BASE) {
		// deep zoom: raw samples
		var ch = buf.channelcount();
		var f0 = Math.max(0, Math.floor(first * fpc)), f1 = Math.min(frames, Math.ceil((first + n) * fpc) + 1);
		var cnt = Math.max(1, f1 - f0);
		var a = buf.peek(1, f0, cnt), b = ch > 1 ? buf.peek(2, f0, cnt) : null;
		if (typeof a === "number") a = [a];
		if (b !== null && typeof b === "number") b = [b];
		for (i = 0; i < n; i++) {
			var s0 = Math.floor((first + i) * fpc) - f0, s1 = Math.max(s0 + 1, Math.floor((first + i + 1) * fpc) - f0);
			var lo = 0, hi = 0, seen = false;
			for (var k = Math.max(0, s0); k < Math.min(cnt, s1); k++) {
				var v = b ? 0.5 * (a[k] + b[k]) : a[k];
				if (!seen) { lo = hi = v; seen = true; }
				if (v < lo) lo = v;
				if (v > hi) hi = v;
			}
			if (!seen && i > 0) { lo = mn[i - 1] * pyr.peak; hi = mx[i - 1] * pyr.peak; }
			mn[i] = Math.min(lo, 0) / pyr.peak; mx[i] = Math.max(hi, 0) / pyr.peak;
		}
	} else {
		var L = 0;
		while (L + 1 < pyr.sizes.length && pyr.sizes[L + 1] * 16 <= fpc) L++;
		var size = pyr.sizes[L], pm = pyr.mins[L], px = pyr.maxs[L];
		for (i = 0; i < n; i++) {
			var b0 = Math.floor((first + i) * fpc / size);
			var b1 = Math.max(b0 + 1, Math.ceil((first + i + 1) * fpc / size));
			var lo2 = 0, hi2 = 0;
			for (var j = Math.max(0, b0); j < Math.min(pm.length, b1); j++) {
				if (pm[j] < lo2) lo2 = pm[j];
				if (px[j] > hi2) hi2 = px[j];
			}
			mn[i] = lo2 / pyr.peak; mx[i] = hi2 / pyr.peak;
		}
	}
	bins = { fpc: fpc, first: first, n: n, mn: mn, mx: mx };
	return bins;
}

// ---------------------------------------------------------------- drawing

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }
function grgba(g, c) { g.set_source_rgba(c[0], c[1], c[2], c[3]); }

function drawWave(g, w, h, B) {
	var mid = h / 2;
	grgba(g, C_BG);
	g.rectangle(0, 0, w, h);
	g.fill();
	grgba(g, C_CENTER);
	g.set_line_width(1);
	g.move_to(0, mid + 0.5);
	g.line_to(w, mid + 0.5);
	g.stroke();
	if (!B) return;
	var amp = (mid - 6) * 0.92;
	var px0 = ((B.first * B.fpc) - viewStart) / viewLen() * w;   // x of the first bin (sub-pixel)
	var dx = w / (viewLen() / B.fpc);
	g.move_to(px0, mid - B.mx[0] * amp);
	for (var c = 1; c < B.n; c++) g.line_to(px0 + c * dx, mid - B.mx[c] * amp);
	for (var d = B.n - 1; d >= 0; d--) g.line_to(px0 + d * dx, mid - B.mn[d] * amp);
	g.close_path();
	grgba(g, C_FILL);
	g.fill_preserve();
	grgba(g, C_OUTLINE);
	g.set_line_width(1);
	g.stroke();
}

var useCache = true;   // falls back to direct drawing if offscreen images aren't available

function paintWave(w, h) {
	var B = computeBins(w);
	if (moving || !useCache || !B) { drawWave(mgraphics, w, h, B); return; }
	var key = B.fpc + ":" + B.first + ":" + viewStart.toFixed(2) + ":" + w + "x" + h;
	try {
		if (!layer || key !== layerKey) {
			var g = new MGraphics(w, h);
			g.relative_coords = 0;
			g.autofill = 0;
			drawWave(g, w, h, B);
			layer = new Image(g);
			layerKey = key;
		}
		mgraphics.image_surface_draw(layer);
	} catch (err) {
		useCache = false;
		post("Simplest view: no image cache (" + err + "), drawing directly\n");
		drawWave(mgraphics, w, h, B);
	}
}

// buttons: [label, x, y, w, h], snapped flush into the bottom-right corner.
// dice = a random other sample from the current sample's folder, prev / next = step through that folder,
// Fit = zoom all the way out. (Zooming in and out is on the mouse wheel.)
function buttons(w) {
	var h = mgraphics.size[1], bh = 14;
	return [["dice", w - 80, h - bh, 18, bh], ["prev", w - 62, h - bh, 18, bh], ["next", w - 44, h - bh, 18, bh],
	        ["Fit", w - 26, h - bh, 26, bh]];
}

// one button: opaque box, thin divider on its left, then its label or icon
function drawButton(bb) {
	rgba(C_BTN);
	mgraphics.rectangle(bb[1], bb[2], bb[3], bb[4]);
	mgraphics.fill();
	mgraphics.set_source_rgba(0.08, 0.08, 0.1, 1);
	mgraphics.rectangle(bb[1], bb[2], 1, bb[4]);
	mgraphics.fill();
	rgba(C_BTN_TXT);
	var icx = bb[1] + bb[3] / 2 + 0.5, icy = bb[2] + bb[4] / 2;
	if (bb[0] === "dice") { diceIcon(icx, icy); return; }
	if (bb[0] === "prev" || bb[0] === "next") { arrowIcon(icx, icy, bb[0] === "next" ? 1 : -1); return; }
	mgraphics.set_font_size(10);
	var bw = mgraphics.text_measure(bb[0])[0];
	mgraphics.move_to(bb[1] + (bb[3] - bw) / 2, bb[2] + 10);
	mgraphics.show_text(bb[0]);
}

// dice icon: a rounded square showing five pips
function diceIcon(cx, cy) {
	var s = 4.6, d = 2.2, pr = 0.85;
	mgraphics.set_line_width(1.1);
	mgraphics.rectangle_rounded(cx - s, cy - s, s * 2, s * 2, 2.5, 2.5);
	mgraphics.stroke();
	var pips = [[-d, -d], [d, -d], [0, 0], [-d, d], [d, d]];
	for (var i = 0; i < pips.length; i++) {
		mgraphics.ellipse(cx + pips[i][0] - pr, cy + pips[i][1] - pr, pr * 2, pr * 2);
		mgraphics.fill();
	}
}

// arrow icon: a solid triangle pointing left (dir -1) or right (dir 1)
function arrowIcon(cx, cy, dir) {
	mgraphics.move_to(cx + dir * 3.2, cy);
	mgraphics.line_to(cx - dir * 2.6, cy - 3.6);
	mgraphics.line_to(cx - dir * 2.6, cy + 3.6);
	mgraphics.close_path();
	mgraphics.fill();
}

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	var mid = h / 2;
	mgraphics.select_font_face("Arial");

	if (!buf || frames <= 0) {
		rgba(C_BG);
		mgraphics.rectangle(0, 0, w, h);
		mgraphics.fill();
		rgba(C_TEXT);
		mgraphics.set_font_size(12);
		var t = "Drop a sample here";
		var tw = mgraphics.text_measure(t)[0];
		mgraphics.move_to((w - tw) / 2, mid + 4);
		mgraphics.show_text(t);
		drawNote(w, h);
	border(w, h);
		return;
	}
	paintWave(w, h);

	var n = starts.length;
	var shown = starts.slice(0);
	if (drag && (drag.kind === "marker" || drag.kind === "master")) shown[drag.i] = drag.f;
	var shownOff = [];
	for (var o = 0; o < n; o++) shownOff.push(off(o));
	if (drag && drag.kind === "start") shownOff[drag.i] = drag.f - starts[drag.i];

	if (!pyr) {
		rgba(C_TEXT);
		mgraphics.set_font_size(10);
		mgraphics.move_to(8, mid + 4);
		mgraphics.show_text("Analysing… " + (bstate ? Math.round(100 * bstate.start / frames) : 0) + "%");
	}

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

	// dim what is before the master marker and what each start handle skips
	rgba(C_DIM);
	if (n > 0 && shown[0] > viewStart) {
		mgraphics.rectangle(0, 0, f2x(shown[0], w), h);
		mgraphics.fill();
	}
	for (var q = 0; q < n; q++) {
		if (shownOff[q] > 0) {
			var qa = f2x(shown[q], w), qb = f2x(shown[q] + shownOff[q], w);
			if (qb < 0 || qa > w) continue;
			mgraphics.rectangle(qa, 0, qb - qa, h);
			mgraphics.fill();
		}
	}

	// slice markers (marker 0 = master marker) with the slice's MIDI note
	mgraphics.set_font_size(9);
	var lastLabel = -100;
	for (var i = 0; i < n; i++) {
		var sx = Math.floor(f2x(shown[i], w)) + 0.5;
		var nextX = f2x(i + 1 < n ? shown[i + 1] : frames, w);
		if (nextX < 0 || sx > w + 1) continue;
		if (i > 0 && pvStarts && drag && drag.kind === "master") continue;   // showing the preview instead
		var hov = (hover && hover.kind === "marker" && hover.i === i);
		var hot = (i === sel || hov || (drag && drag.i === i));
		var label = i < notes.length ? noteName(notes[i]) : String(i + 1);
		var lx = Math.max(sx, 2);   // keep the label visible when the marker is off to the left
		if (i === 0) {
			if (sx >= -1) {
				rgba(C_MASTER);
				mgraphics.set_line_width(hov ? 2.5 : 1.5);
				mgraphics.move_to(sx, 0);
				mgraphics.line_to(sx, h - HANDLE_ZONE);
				mgraphics.stroke();
				mgraphics.move_to(sx - 4, 0);              // grab handle
				mgraphics.line_to(sx + 4, 0);
				mgraphics.line_to(sx, 7);
				mgraphics.close_path();
				mgraphics.fill();
				lx = sx + 3;
			}
		} else if (sx >= -1) {
			rgba(hov ? C_HOVER : (hot ? C_LINE_SEL : C_LINE));
			mgraphics.set_line_width(hov ? 2 : (hot ? 1.5 : 1));
			mgraphics.move_to(sx, 0);
			mgraphics.line_to(sx, h - HANDLE_ZONE);
			mgraphics.stroke();
			mgraphics.move_to(sx - 3, 0);
			mgraphics.line_to(sx + 3, 0);
			mgraphics.line_to(sx, 5);
			mgraphics.close_path();
			mgraphics.fill();
			lx = sx + 3;
		}
		if (lx - lastLabel > 22 || hot) {
			rgba(i === 0 ? C_MASTER : (custom[i] ? C_CUSTOM : (hot ? C_LINE_SEL : C_TEXT)));
			mgraphics.move_to(lx, 13);
			mgraphics.show_text(label);
			lastLabel = lx;
		}
	}

	// master drag: ghost lines where the new slices will be
	if (pvStarts && drag && drag.kind === "master") {
		rgba(C_PREVIEW);
		mgraphics.set_line_width(1);
		for (var pv = 1; pv < pvStarts.length; pv++) {
			var gx2 = Math.floor(f2x(pvStarts[pv], w)) + 0.5;
			if (gx2 < 0 || gx2 > w) continue;
			mgraphics.move_to(gx2, 0);
			mgraphics.line_to(gx2, h - HANDLE_ZONE);
		}
		mgraphics.stroke();
	}

	// start handles (bottom edge)
	for (var s = 0; s < n; s++) {
		var hx2 = Math.floor(f2x(shown[s] + shownOff[s], w)) + 0.5;
		if (hx2 < -6 || hx2 > w + 6) continue;
		var hovS = (hover && hover.kind === "start" && hover.i === s);
		var hotS = (s === sel || hovS || (drag && drag.kind === "start" && drag.i === s));
		rgba(hovS ? C_HOVER : (hotS ? C_LINE_SEL : C_LINE));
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
		if (px < 0 || px > w) continue;
		mgraphics.move_to(px, 0);
		mgraphics.line_to(px, h);
		mgraphics.stroke();
	}

	// overview bar
	if (zoom > 1.001) {
		rgba(C_BAR);
		mgraphics.rectangle(0, h - 2, w, 2);
		mgraphics.fill();
		rgba(C_OUTLINE);
		mgraphics.rectangle(viewStart / frames * w, h - 2, Math.max(4, viewLen() / frames * w), 2);
		mgraphics.fill();
	}

	// zoom buttons
	var bs = buttons(w);
	for (var bi = 0; bi < bs.length; bi++) drawButton(bs[bi]);
	drawTag(w);

	drawNote(w, h);
	border(w, h);
}

function border(w, h) { }   // no outline: modules are separated by space, not lines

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

function handlePositions() {
	var hp = [];
	for (var k = 0; k < starts.length; k++) hp.push(starts[k] + off(k));
	return hp;
}

// hover: light up the marker / start handle that a click would grab
function hitTest(x, y) {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	if (frames <= 0 || starts.length === 0 || hitButton(x, y, w)) return null;
	if (y >= h - HANDLE_ZONE) {
		var hs = nearest(handlePositions(), x, w, GRAB + 2);
		if (hs >= 0) return { kind: "start", i: hs };
	}
	var m = nearest(starts, x, w, GRAB);
	return m >= 0 ? { kind: "marker", i: m } : null;
}

function onidle(x, y) {
	var hv = hitTest(x, y);
	var same = (!hv && !hover) || (hv && hover && hv.kind === hover.kind && hv.i === hover.i);
	if (!same) { hover = hv; mgraphics.redraw(); }
}
onidle.local = 1;
function onidleout() { if (hover) { hover = null; mgraphics.redraw(); } }
onidleout.local = 1;

function onclick(x, y, button) {
	hover = null;
	if (DEBUG) post("Simplest view: click", Math.round(x), Math.round(y), "button", button, "\n");
	var w = mgraphics.size[0], h = mgraphics.size[1];
	if (frames <= 0 || starts.length === 0) return;
	var th = tagHit(x, y, w);
	if (th === "chain") { outlet(0, "bpmlink", tagLink ? 0 : 1); drag = { kind: "button" }; return; }
	if (th === "bpm") { drag = { kind: "bpm", y0: y, v0: tagBpm }; return; }
	var btn = hitButton(x, y, w);
	if (btn) {
		if (btn === "dice") outlet(0, "samplerandom");
		else if (btn === "prev") outlet(0, "sampleprev");
		else if (btn === "next") outlet(0, "samplenext");
		else zoomTo(1, 0, 0);
		drag = { kind: "button" };
		return;
	}
	var i;
	if (y >= h - HANDLE_ZONE) {                          // start handles
		var hp = handlePositions();
		i = nearest(hp, x, w, GRAB + 2);
		if (i >= 0) {
			drag = { kind: "start", i: i, f: hp[i], x0: x, moved: false };
			emitSelect(i);
			return;
		}
	}
	i = nearest(starts, x, w, GRAB);
	if (i === 0) { drag = { kind: "master", i: 0, f: starts[0], x0: x, moved: false }; emitSelect(0); return; }
	if (i > 0) { drag = { kind: "marker", i: i, f: starts[i], x0: x, moved: false }; emitSelect(i); return; }
	// empty space: select on release if the mouse didn't move; dragging scrolls
	drag = { kind: "pan", x0: x, lastX: x, moved: false, pick: sliceAt(x2f(x, w)) };
}
onclick.local = 1;

function ondrag(x, y, button) {
	if (!drag || frames <= 0) return;
	var w = mgraphics.size[0];
	var up = !button;
	if (drag.kind === "button") { if (up) drag = null; return; }
	if (drag.kind === "bpm") {                           // 4 px per BPM, in tenths
		var nb = Math.round(clamp(drag.v0 + (drag.y0 - y) * 0.25, 20, 999) * 10) / 10;
		if (nb !== tagBpm) { tagBpm = nb; outlet(0, "tagbpm", nb); mgraphics.redraw(); }
		if (up) drag = null;
		return;
	}
	if (Math.abs(x - drag.x0) > 2) drag.moved = true;

	if (drag.kind === "marker") {
		drag.f = clamp(Math.round(x2f(x, w)), starts[drag.i - 1] + 32, sliceEnd(drag.i) - 32);
		if (up && drag.moved) outlet(0, "move", drag.i, drag.f);
	} else if (drag.kind === "master") {
		drag.f = clamp(Math.round(x2f(x, w)), 0, Math.max(0, frames - 64));
		if (!up && drag.moved) outlet(0, "masterpreview", drag.f);     // instant feedback
		if (up) pvStarts = null;
		if (up && drag.moved) outlet(0, "masterstart", drag.f);
	} else if (drag.kind === "start") {
		drag.f = clamp(Math.round(x2f(x, w)), starts[drag.i], sliceEnd(drag.i) - 64);
		if (up && drag.moved) outlet(0, "startoff", drag.i, drag.f);
	} else if (drag.kind === "pan") {
		if (drag.moved && zoom > 1) {
			viewStart -= (x - drag.lastX) / w * viewLen();
			clampView();
			zAnchor = viewStart; zRel = 0;
			kickSettle();
		}
		drag.lastX = x;
		if (up && !drag.moved) emitSelect(drag.pick);
	}
	if (up) drag = null;
	mgraphics.redraw();
}
ondrag.local = 1;

// mouse wheel: zoom around the mouse; shift or sideways scrolling pans (needs Max 9's onwheel)
function onwheel(x, y, sx, sy, mod1, shift) {
	if (frames <= 0) return;
	var w = mgraphics.size[0];
	if (shift || Math.abs(sx) > Math.abs(sy)) {
		var amt = (Math.abs(sx) > Math.abs(sy)) ? sx : sy;
		viewStart -= clamp(amt, -6, 6) * PAN_SPEED * viewLen();
		clampView();
		zAnchor = viewStart; zRel = 0;
		kickSettle();
		mgraphics.redraw();
		return;
	}
	if (!sy) return;
	var notches = clamp(sy, -6, 6);
	zoomTo(zTarget * Math.pow(WHEEL_STEP, notches), x2f(x, w), x / w);
}
onwheel.local = 1;

function ondblclick(x, y) {
	if (frames <= 0) return;
	var w = mgraphics.size[0], h = mgraphics.size[1];
	drag = null;
	if (tagHit(x, y, w) === "bpm") { outlet(0, "bpmdetect"); return; }
	if (tagHit(x, y, w)) return;
	if (hitButton(x, y, w)) return;
	if (y >= h - HANDLE_ZONE) {                          // double-click a start handle: reset it
		var s = nearest(handlePositions(), x, w, GRAB + 2);
		if (s >= 0) { outlet(0, "startoff", s, starts[s]); return; }
	}
	var m = nearest(starts, x, w, GRAB);
	if (m > 0) outlet(0, "delmarker", m);
	else if (m < 0) outlet(0, "addmarker", Math.round(x2f(x, w)));
}
ondblclick.local = 1;

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
