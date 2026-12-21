// Simplest icon button: one small square button with a drawn icon.
// jsarguments: <kind> [<arg>]
//   lock <group>        padlock toggle for a module (play, grain, dist, filter)
//   mode <0|1|2>        play mode button: 0 one shot, 1 loop, 2 thru
//
// Messages in (from the brain, sent to every icon; each one picks out its own):
//   lockstate <group> <0/1>
//   modestate <n>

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
function modestate(n) { if (kind === "mode") { on = (Math.round(n) === Math.round(arg)) ? 1 : 0; mgraphics.redraw(); } }

function rgba(c) { mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]); }

function paint() {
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
	if (kind === "lock") {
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
	if (kind === "lock") { on = on ? 0 : 1; outlet(0, "lock", arg, on); }
	else { on = 1; outlet(0, "pset", "mode", Math.round(arg)); }
	mgraphics.redraw();
}
onclick.local = 1;

function onidle(x, y) { if (!hover) { hover = 1; mgraphics.redraw(); } }
onidle.local = 1;
function onidleout() { hover = 0; mgraphics.redraw(); }
onidleout.local = 1;
