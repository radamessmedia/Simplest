// Simplest segmented selector: a stack of options with no gaps (used for Slice By).
// jsarguments: the option labels, then optionally a number: how many pixels of the box hang past the
// device's bottom edge (the last option is simply drawn that much taller, so no gap can show under it).
// It drives a hidden live.tab, which stores the value with the Live set:
//   click      -> outputs the option number (to the live.tab, which passes it on)
//   number in  -> shows that option (from the live.tab, e.g. when a set loads)

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var labels = [], OVER = 0;
for (var i = 1; i < jsarguments.length; i++) {
	if (typeof jsarguments[i] === "number") OVER = jsarguments[i]; else labels.push(String(jsarguments[i]));
}
if (!labels.length) labels = ["A", "B", "C"];
var value = 0;

// ---- colours (lilac blue branding). Edit freely.
var C_OFF    = [0.11, 0.115, 0.14, 1];
var C_ON     = [0.62, 0.65, 0.96, 1];
var C_TXT    = [0.80, 0.82, 1.00, 0.85];   // lilac, as the knob names
var C_TXT_ON = [0.08, 0.08, 0.10, 1];
var C_LINE   = [0.08, 0.08, 0.10, 1];

function msg_int(v) { value = Math.max(0, Math.min(labels.length - 1, v)); mgraphics.redraw(); }
function msg_float(v) { msg_int(Math.round(v)); }

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1] - OVER, n = labels.length, rh = h / n;
	mgraphics.select_font_face("Arial Bold");      // the same bold lettering as the knob names
	mgraphics.set_font_size(9);
	for (var k = 0; k < n; k++) {
		rgba(k === value ? C_ON : C_OFF);
		mgraphics.rectangle(0, k * rh, w, k === n - 1 ? rh + OVER : rh);
		mgraphics.fill();
		rgba(k === value ? C_TXT_ON : C_TXT);
		// label centred in its button, on whole pixels
		mgraphics.move_to(Math.round((w - mgraphics.text_measure(labels[k])[0]) / 2), Math.round(k * rh + (rh + 9 * 0.7) / 2));
		mgraphics.show_text(labels[k]);
	}
	rgba(C_LINE);                                  // hairline between options
	for (var d = 1; d < n; d++) { mgraphics.rectangle(0, d * rh - 0.5, w, 1); mgraphics.fill(); }
}

function onclick(x, y) {
	var h = mgraphics.size[1] - OVER;
	var k = Math.max(0, Math.min(labels.length - 1, Math.floor(y / (h / labels.length))));
	value = k;
	mgraphics.redraw();
	outlet(0, k);
}
onclick.local = 1;
