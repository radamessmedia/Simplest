// Simplest icon button: one small square button with a drawn icon.
// jsarguments: <kind> [<arg>]
//   lock <group>        padlock toggle for a module (play, grain, dist, filter)
//   mode <0|1|2>        play mode button: 0 one shot, 1 loop, 2 thru
//   link                BPM link: on = Beat slicing follows the Live set's tempo
//   view <n> <label>    text button: sends "fxview n" (e.g. back to the Dist module)
//
// Messages in (from the brain, sent to every icon; each one picks out its own):
//   lockstate <group> <0/1>
//   modestate <n>
//   linkstate <0/1>

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

var kind = jsarguments.length > 1 ? String(jsarguments[1]) : "lock";
var arg = jsarguments.length > 2 ? jsarguments[2] : "play";
var on = 0;
var hover = 0;

// ---- colours (lilac blue branding). Edit freely.
var C_BG     = [0.11, 0.115, 0.14, 1];
var C_BG_ON  = [0.62, 0.65, 0.96, 1];
var C_ICON   = [0.62, 0.65, 0.96, 0.75];
var C_ICON_ON = [0.08, 0.08, 0.10, 1];
var C_BORDER = [0.62, 0.65, 0.96, 0.45];

function lockstate(g, v) { if (kind === "lock" && String(g) === String(arg)) { on = v ? 1 : 0; mgraphics.redraw(); } }
function linkstate(v) { if (kind === "link") { on = v ? 1 : 0; mgraphics.redraw(); } }
function modestate(n) { if (kind === "mode") { on = (Math.round(n) === Math.round(arg)) ? 1 : 0; mgraphics.redraw(); } }

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

// Global mode: padlocks have no job, so they are greyed out and ignore clicks
var lockDim = 0;
function lockdim(v) { lockDim = v ? 1 : 0; mgraphics.redraw(); }
function paint() {
	paintInner();
	if (kind === "lock" && lockDim) {
		mgraphics.set_source_rgba(0.19, 0.195, 0.22, 0.72);
		mgraphics.rectangle(0, 0, mgraphics.size[0], mgraphics.size[1]);
		mgraphics.fill();
	}
}
function paintInner() {
	var w = mgraphics.size[0], h = mgraphics.size[1];
	rgba(on ? C_BG_ON : C_BG);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 3, 3);
	mgraphics.fill();
	rgba(hover && !on ? C_BG_ON : C_BORDER);
	mgraphics.set_line_width(1);
	mgraphics.rectangle_rounded(0.5, 0.5, w - 1, h - 1, 3, 3);
	mgraphics.stroke();

	rgba(on ? C_ICON_ON : C_ICON);
	var cx = w / 2, cy = h / 2, s = Math.min(w, h);
	mgraphics.set_line_width(1.2);
	if (kind === "view") {                   // text button, square corners, fully opaque
		mgraphics.set_source_rgba(0.24, 0.25, 0.35, 1);
		mgraphics.rectangle(0, 0, w, h);
		mgraphics.fill();
		mgraphics.set_source_rgba(0.88, 0.90, 1.00, 1);
		mgraphics.select_font_face("Arial");
		mgraphics.set_font_size(9);
		var lab = jsarguments.length > 3 ? String(jsarguments[3]) : "DIST", lw0 = mgraphics.text_measure(lab)[0];
		mgraphics.move_to((w - lw0) / 2, h / 2 + 3.5);
		mgraphics.show_text(lab);
		return;
	} else if (kind === "link") {                   // two chain links
		mgraphics.set_line_width(1.4);
		var lw = s * 0.34, lh = s * 0.22;
		mgraphics.rectangle_rounded(cx - lw * 1.15, cy - lh / 2 - 1, lw, lh, lh, lh);
		mgraphics.stroke();
		mgraphics.rectangle_rounded(cx + lw * 0.15, cy - lh / 2 + 1, lw, lh, lh, lh);
		mgraphics.stroke();
		if (on) { mgraphics.move_to(cx - lw * 0.35, cy); mgraphics.line_to(cx + lw * 0.35, cy); mgraphics.stroke(); }
	} else if (kind === "lock") {
		var bw = s * 0.52, bh = s * 0.36;
		mgraphics.rectangle(cx - bw / 2, cy - bh * 0.15, bw, bh);       // body
		mgraphics.fill();
		var r = bw * 0.32;                                              // shackle
		mgraphics.arc(cx, cy - bh * 0.15, r, Math.PI, on ? 2 * Math.PI : 1.75 * Math.PI);
		mgraphics.stroke();
		if (on) {
			mgraphics.move_to(cx - r, cy - bh * 0.15); mgraphics.line_to(cx - r, cy - bh * 0.15 + 0.5);
			mgraphics.stroke();
		}
	} else {
		var m = Math.round(arg), a = s * 0.28;
		if (m === 0) {                       // one shot: ▶|
			mgraphics.move_to(cx - a, cy - a); mgraphics.line_to(cx + a * 0.6, cy); mgraphics.line_to(cx - a, cy + a);
			mgraphics.close_path(); mgraphics.fill();
			mgraphics.rectangle(cx + a * 0.7, cy - a, a * 0.35, 2 * a); mgraphics.fill();
		} else if (m === 1) {                // loop: ↻
			var rr = a * 1.0;
			mgraphics.arc(cx, cy, rr, -0.35 * Math.PI, 1.35 * Math.PI);
			mgraphics.stroke();
			var ex = cx + rr * Math.cos(-0.35 * Math.PI), ey = cy + rr * Math.sin(-0.35 * Math.PI);
			mgraphics.move_to(ex + a * 0.55, ey - a * 0.05); mgraphics.line_to(ex - a * 0.1, ey - a * 0.55);
			mgraphics.line_to(ex - a * 0.2, ey + a * 0.35); mgraphics.close_path(); mgraphics.fill();
		} else {                             // thru: ▶▶
			mgraphics.move_to(cx - a * 1.2, cy - a); mgraphics.line_to(cx, cy); mgraphics.line_to(cx - a * 1.2, cy + a);
			mgraphics.close_path(); mgraphics.fill();
			mgraphics.move_to(cx, cy - a); mgraphics.line_to(cx + a * 1.2, cy); mgraphics.line_to(cx, cy + a);
			mgraphics.close_path(); mgraphics.fill();
		}
	}
}

function onclick() {
	if (kind === "lock" && lockDim) return;
	if (kind === "view") { outlet(0, "fxview", Math.round(arg)); return; }
	if (kind === "link") { on = on ? 0 : 1; outlet(0, "bpmlink", on); }
	else if (kind === "lock") { on = on ? 0 : 1; outlet(0, "lock", arg, on); }
	else { on = 1; outlet(0, "pset", "mode", Math.round(arg)); }
	mgraphics.redraw();
}
onclick.local = 1;

function onidle(x, y) { if (!hover) { hover = 1; mgraphics.redraw(); } }
onidle.local = 1;
function onidleout() { hover = 0; mgraphics.redraw(); }
onidleout.local = 1;
