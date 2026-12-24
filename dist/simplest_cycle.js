// Simplest cycle button: shows the current option's name; a click steps to the next option and wraps round
// (shift-click steps back). Used for the Warp mode: Off > Beats > Texture > Re-Pitch > Complex > Off ...
//
// jsarguments: the option names, in order.
// in:  a number (or "set n") = the option to show.       out: the option chosen by a click.
// The value itself lives in a Live parameter in the patch (so it can be automated and is saved); this is only
// its face. Look and lettering match the DIST / FM switch. Colours below can be edited freely.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var names = [];
for (var a = 1; a < jsarguments.length; a++) names.push(String(jsarguments[a]));
if (!names.length) names = ["Off", "On"];
var cur = 0;
var hover = 0;
var FONT = "Arial Bold";
var FONT_SIZE = 9;
var C_BG    = [0.24, 0.25, 0.35, 1];       // as the DIST / FM switch
var C_BG_HI = [0.30, 0.31, 0.43, 1];       // under the mouse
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
	var bg = hover ? C_BG_HI : C_BG, tc = cur === 0 ? C_OFF : C_TEXT;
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

// One press of the mouse must be one step. For the second press of a quick double-click Max can report both
// "click" and "double-click", and counting both skipped a mode. The second report comes straight after the
// first one has been dealt with, so a report that starts within GUARD_MS of the END of the last step is the
// same press and is ignored.
//
// The time is taken at the end on purpose. A step is slow: it goes out to the parameter and the brain, which
// shows and hides knobs, before this function returns, and only then does Max hand over the second report.
// Measured from the start of the step (as in v0.65), that wait could outlast the guard and the press was
// counted twice anyway. Two real presses are never this close to the end of the previous one's work.
var GUARD_MS = 40;
var lastDone = 0;
var busy = 0;
function step(shift) {
	if (busy) return;                          // a report arriving while a step is still being carried out
	if (Date.now() - lastDone < GUARD_MS) return;
	busy = 1;
	var n = names.length;
	cur = (cur + (shift ? n - 1 : 1)) % n;
	mgraphics.redraw();
	outlet(0, cur);
	busy = 0;
	lastDone = Date.now();
}
function onclick(x, y, button, cmd, shift) { step(shift); }
onclick.local = 1;
function ondblclick(x, y, button, cmd, shift) { step(shift); }   // in case Max reports only this for the second press
ondblclick.local = 1;
function onidle() { if (!hover) { hover = 1; mgraphics.redraw(); } }
onidle.local = 1;
function onidleout() { if (hover) { hover = 0; mgraphics.redraw(); } }
onidleout.local = 1;
