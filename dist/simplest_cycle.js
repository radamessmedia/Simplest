// Simplest cycle button: shows the current option's name; a click steps to the next option and wraps round
// (shift-click steps back). Used for the Warp mode: Off > Beats > Texture > Re-Pitch > Complex > Off ...
//
// jsarguments: the brain's parameter name, then the option names in order.
// in:  a number (or "set n") = the option to show.       out: "pset <name> <n>" for the brain on a click.
// The value itself lives in a Live parameter in the patch (so it can be automated and is saved); this is only
// its face. Look and lettering match the DIST / FM switch. Colours below can be edited freely.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var PARAM = jsarguments.length > 1 ? String(jsarguments[1]) : "algo";    // the brain's name for what this sets
var names = [];
for (var a = 2; a < jsarguments.length; a++) names.push(String(jsarguments[a]));
if (!names.length) names = ["Off", "On"];
var cur = 0;
var FONT = "Arial Bold";
var FONT_SIZE = 9;
var C_BG    = [0.24, 0.25, 0.35, 1];       // as the DIST / FM switch
var C_TEXT  = [0.88, 0.90, 1.00, 1];
var C_OFF   = [0.88, 0.90, 1.00, 0.55];    // the first option ("Off") is drawn fainter

function show(v) {
	var n = Math.round(v);
	if (isNaN(n)) return;
	n = Math.max(0, Math.min(names.length - 1, n));
	if (n !== cur) { cur = n; mgraphics.redraw(); }
}
function msg_int(v) { show(v); }
function msg_float(v) { show(v); }
function set(v) { show(v); }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	var bg = C_BG, tc = cur === 0 ? C_OFF : C_TEXT;
	mgraphics.set_source_rgba(bg[0], bg[1], bg[2], bg[3]);
	mgraphics.rectangle(0, 0, w, h);
	mgraphics.fill();
	mgraphics.select_font_face(FONT);
	mgraphics.set_font_size(FONT_SIZE);
	mgraphics.set_source_rgba(tc[0], tc[1], tc[2], tc[3]);
	var label = names[cur], tw = mgraphics.text_measure(label)[0];
	mgraphics.move_to(Math.round((w - tw) / 2), Math.round((h + FONT_SIZE * 0.7) / 2));
	mgraphics.show_text(label);
}

// Clicks are handled exactly as the filter-type and DIST / FM buttons handle theirs, which never miscount:
// only "onclick", which Max calls once for every press of the mouse, fast double-clicks included. (Up to v0.66
// this button also listened for "ondblclick". Max calls that in addition to "onclick" for the second press of
// a quick pair, so that press was counted twice and a mode was skipped.)
// The new mode goes straight to the brain as "pset <name> <n>", like the filter type does.
function onclick(x, y, button, cmd, shift) {
	var n = names.length;
	cur = (cur + (shift ? n - 1 : 1)) % n;
	outlet(0, "pset", PARAM, cur);
	mgraphics.redraw();
}
