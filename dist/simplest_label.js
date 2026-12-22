// Simplest knob label: a name drawn centred in its box, in the same bold neon-green lettering as the Dist / FM
// knob names. Under the waveform it uses the very same box as the Stretch button, so the row of names lines up.
//
// jsarguments: the text.     dim 1 / dim 0: grey it out with its knob.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 0;

var label = jsarguments.length > 1 ? String(jsarguments[1]) : "";
var dimmed = 0;
var FONT = "Arial Bold";                   // the Dist / FM knob names use Arial Bold 9
var FONT_SIZE = 9;
var C_TEXT = [0.22, 1.00, 0.08, 1.00];     // neon green, as every knob name. Edit freely
var C_DIM  = [0.22, 1.00, 0.08, 0.35];

function dim(v) { dimmed = v ? 1 : 0; mgraphics.redraw(); }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1], c = dimmed ? C_DIM : C_TEXT;
	mgraphics.select_font_face(FONT);
	mgraphics.set_font_size(FONT_SIZE);
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]);
	var tw = mgraphics.text_measure(label)[0];
	// centred on whole pixels; capitals are about 0.7 of the font size tall
	mgraphics.move_to(Math.round((w - tw) / 2), Math.round((h + FONT_SIZE * 0.7) / 2));
	mgraphics.show_text(label);
}
