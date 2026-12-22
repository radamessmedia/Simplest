// Simplest knob label: a name drawn centred in its box, exactly like the text of the Stretch button next to it
// (same box, same size, centred both ways), so the whole row of names lines up.
//
// jsarguments: the text.     dim 1 / dim 0: grey it out with its knob.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 0;

var label = jsarguments.length > 1 ? String(jsarguments[1]) : "";
var dimmed = 0;
var FONT_SIZE = 8.5;                       // same as the Stretch button
var C_TEXT = [0.80, 0.82, 1.00, 0.90];     // edit freely
var C_DIM  = [0.80, 0.82, 1.00, 0.35];

function dim(v) { dimmed = v ? 1 : 0; mgraphics.redraw(); }

function paint() {
	var w = mgraphics.size[0], h = mgraphics.size[1], c = dimmed ? C_DIM : C_TEXT;
	mgraphics.select_font_face("Arial");
	mgraphics.set_font_size(FONT_SIZE);
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]);
	var tw = mgraphics.text_measure(label)[0];
	// centred on whole pixels; capitals are about 0.7 of the font size tall
	mgraphics.move_to(Math.round((w - tw) / 2), Math.round((h + FONT_SIZE * 0.7) / 2));
	mgraphics.show_text(label);
}
