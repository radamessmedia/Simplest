// Simplest view: waveform, slice markers and the selected slice.
// Click a slice to select it. Samples are dropped onto this area
// (a live.drop sits behind it in the patch).

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var COLS = 400;
var buf = null;
var frames = 0;
var starts = [];
var sel = 0;
var pmin = null, pmax = null, peakFrames = -1;
var infoText = "";

// ---- colours (branding: lilac blue). Edit freely.
var C_BG       = [0.075, 0.078, 0.10, 1];
var C_BORDER   = [0.62, 0.65, 0.96, 0.55];
var C_OUTLINE  = [0.66, 0.69, 1.00, 1];    // waveform outline (lilac blue)
var C_FILL     = [0.30, 0.32, 0.58, 1];    // waveform inside (darker lilac blue)
var C_SEL      = [0.62, 0.65, 0.96, 0.16]; // selected slice tint
var C_LINE     = [0.62, 0.65, 0.96, 0.30];
var C_LINE_SEL = [0.80, 0.82, 1.00, 1];
var C_TEXT     = [0.80, 0.82, 1.00, 0.75];
var C_CENTER   = [0.62, 0.65, 0.96, 0.15];

function buffer(name) { buf = new Buffer(name); pmin = null; }
function reload() { pmin = null; }
function info(n, sr) { infoText = n + " slices  ·  " + (sr / 1000).toFixed(1) + " kHz"; mgraphics.redraw(); }

function slices() {
	var a = arrayfromargs(arguments);
	frames = a[0];
	starts = a.slice(1);
	if (!pmin || peakFrames !== frames) computePeaks();
	mgraphics.redraw();
}

function select(n) { sel = n; mgraphics.redraw(); }

function computePeaks() {
	pmin = []; pmax = [];
	peakFrames = frames;
	for (var c = 0; c < COLS; c++) { pmin.push(0); pmax.push(0); }
	if (!buf || frames <= 0) return;
	var ch = buf.channelcount();
	var chunk = 65536;
	for (var start = 0; start < frames; start += chunk) {
		var cnt = Math.min(chunk, frames - start);
		var a = buf.peek(1, start, cnt);
		var b = ch > 1 ? buf.peek(2, start, cnt) : null;
		if (typeof a === "number") a = [a];
		if (b !== null && typeof b === "number") b = [b];
		for (var k = 0; k < cnt; k++) {
			var v = b ? 0.5 * (a[k] + b[k]) : a[k];
			var col = Math.floor((start + k) * COLS / frames);
			if (v < pmin[col]) pmin[col] = v;
			if (v > pmax[col]) pmax[col] = v;
		}
	}
	// normalise the display so quiet samples are still readable
	var peak = 0.0001;
	for (var j = 0; j < COLS; j++) peak = Math.max(peak, pmax[j], -pmin[j]);
	for (var m = 0; m < COLS; m++) { pmax[m] /= peak; pmin[m] /= peak; }
}

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(C_BG);
	mgraphics.rectangle_rounded(0, 0, w, h, 6, 6);
	mgraphics.fill();

	var mid = h / 2;
	mgraphics.select_font_face("Arial");

	if (!pmin || frames <= 0) {
		rgba(C_TEXT);
		mgraphics.set_font_size(12);
		var t = "Drop a sample here";
		var tw = mgraphics.text_measure(t)[0];
		mgraphics.move_to((w - tw) / 2, mid + 4);
		mgraphics.show_text(t);
	} else {
		var n = starts.length;
		if (n > 0 && sel < n) {
			var x0 = starts[sel] / frames * w;
			var x1 = (sel + 1 < n ? starts[sel + 1] : frames) / frames * w;
			rgba(C_SEL);
			mgraphics.rectangle(x0, 0, Math.max(1, x1 - x0), h);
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

		mgraphics.set_font_size(9);
		var lastLabel = -100;
		for (var i = 0; i < n; i++) {
			var sx = Math.floor(starts[i] / frames * w) + 0.5;
			rgba(i === sel ? C_LINE_SEL : C_LINE);
			mgraphics.set_line_width(1);
			mgraphics.move_to(sx, 0);
			mgraphics.line_to(sx, h);
			mgraphics.stroke();
			if (sx - lastLabel > 14 || i === sel) {
				rgba(i === sel ? C_LINE_SEL : C_TEXT);
				mgraphics.move_to(sx + 3, 11);
				mgraphics.show_text(String(i + 1));
				lastLabel = sx;
			}
		}

		if (infoText) {
			rgba(C_TEXT);
			mgraphics.set_font_size(9);
			var iw = mgraphics.text_measure(infoText)[0];
			mgraphics.move_to(w - iw - 6, h - 5);
			mgraphics.show_text(infoText);
		}
	}

	rgba(C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 6, 6);
	mgraphics.stroke();
}

function onclick(x, y) {
	if (frames <= 0 || starts.length === 0) return;
	var w = mgraphics.size[0];
	var pos = x / w * frames;
	var i = starts.length - 1;
	while (i > 0 && starts[i] > pos) i--;
	outlet(0, "select", i + 1);
}
onclick.local = 1;
