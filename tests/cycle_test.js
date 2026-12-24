// The Warp button (simplest_cycle.js): one step per press, wrapping round; it shows what it is told.
// Then the whole chain with the real brain, wired as in the patch (click -> brain -> parameter and button).
const fs = require('fs'); const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const MODES = ['Off', 'Beats', 'Texture', 'Re-Pitch', 'Complex'];
const src = fs.readFileSync(DIST + '/simplest_cycle.js', 'utf8'), flt = fs.readFileSync(DIST + '/simplest_filter.js', 'utf8');
function button(onOut) { const drawn = []; const mg = { size: [44, 14], init() {}, redraw() { api.paint(); }, set_source_rgba() {}, rectangle() {}, fill() {}, select_font_face(f) { mg.font = f; }, set_font_size() {}, text_measure(t) { return [t.length * 5, 9]; }, move_to() {}, show_text(t) { drawn.push(t); } };
  const api = new Function('mgraphics', 'outlet', 'jsarguments', src + '\nreturn { paint: paint, onclick: onclick, set: set, msg_int: msg_int, msg_float: msg_float, dbl: typeof ondblclick, idle: typeof onidle };')(mg, onOut, ['simplest_cycle.js', 'algo'].concat(MODES));
  api.paint(); return { api, drawn, shown: () => drawn[drawn.length - 1], mg }; }
// Same click handling as the buttons that never miscount (filter type, DIST / FM): "onclick" only.
{ const code = s => s.replace(/\/\/.*$/gm, '');
  ok(!/ondblclick/.test(code(src)) && /function onclick/.test(src), 'the button reacts to "onclick" only: no double-click handler (which Max calls on top of the click, and which counted presses twice)');
  ok(!/ondblclick/.test(code(flt)) && /function onclick/.test(flt), '(reference) the filter-type button works the same way');
  ok(!/Date\.now|onidle|Task\(/.test(code(src)), 'no timers or time windows left in it: nothing that could drop or double a press'); }
{ const sent = []; const b = button(function () { sent.push(Array.prototype.slice.call(arguments)); }); const last = () => sent[sent.length - 1];
  ok(b.shown() === 'Off' && b.mg.font === 'Arial Bold', 'starts on the first mode, in the bold lettering of the other buttons');
  const seen = []; for (let i = 0; i < 6; i++) { b.api.onclick(5, 5, 1, 0, 0); seen.push(b.shown()); }
  ok(seen.join() === 'Beats,Texture,Re-Pitch,Complex,Off,Beats' && sent.map(m => m[3]).join() === '1,2,3,4,0,1', 'six presses, six steps: ' + seen.join(' > '));
  ok(sent.every(m => m[0] === 0 && m[1] === 'pset' && m[2] === 'algo'), 'each press sends "pset algo <mode>" to the brain, as the filter-type button sends "pset ftype <type>"');
  for (let i = 0; i < 500; i++) b.api.onclick(5, 5, 1, 0, 0); ok(sent.length === 506 && b.shown() === MODES[(1 + 500) % 5], '500 presses with no time between them: 500 steps, none dropped, none doubled');
  b.api.set(1); b.api.onclick(5, 5, 1, 0, 1); b.api.onclick(5, 5, 1, 0, 1); ok(b.shown() === 'Complex' && last()[3] === 4, 'shift-click steps back: Beats > Off > Complex');
  const n = sent.length; b.api.set(2); ok(b.shown() === 'Texture' && sent.length === n, 'told "set 2": shows Texture and sends nothing');
  b.api.msg_float(3); b.api.msg_int(1); ok(b.shown() === 'Beats' && sent.length === n, 'a number from the parameter (automation) is shown too, and sends nothing');
  b.api.msg_int(9); b.api.msg_int(-3); ok(b.shown() === 'Off', 'out-of-range values are clamped'); }
// the chain: button -> brain (pset); brain's "algo" message -> the hidden parameter (set, no output) and the button
{ const r = rig(DIST, { frames: 44100 * 2, slices: 4, fill: i => Math.sin(i * 0.06) * 0.5, keepDefaults: true }); let toParam = [];
  const b = button(function (o, m, name, v) { r.brain[m](name, v); pump(); });
  function pump() { for (const o of r.out) if (o[0] === 0 && o[1] === 'algo') { toParam.push(o[2]); b.api.set(o[2]); } r.out.length = 0; }
  const fresh = rig(DIST, { frames: 44100, slices: 4, keepDefaults: true }); const b0 = button(() => {}); for (const o of fresh.out) if (o[0] === 0 && o[1] === 'algo') b0.api.set(o[2]);
  ok(b0.shown() === 'Texture', 'a new device: the button shows Texture');
  const NP = r.brain.NP, at = s => r.B.prm.data[0][s * NP + 2];
  r.brain.globalmode(0); r.brain.select(1); pump(); ok(b.shown() === 'Texture', 'slice 1 selected: Texture');
  const vis = {}; const knobs = () => { for (const o of r.out) if (o[0] === 7 && (o[2] === 'show' || o[2] === 'hide')) vis[o[3]] = o[2] === 'show'; return Object.keys(vis).filter(k => vis[k] && /^G(Stretch|Speed|Grain|Spray|Rate|Loop)$/.test(k)).sort().join(' '); };
  const want = ['GStretch', 'GGrain GSpeed GStretch', '', 'GLoop GRate GStretch', 'GGrain GSpeed GSpray GStretch']; let good = true; const log = [];
  for (let i = 0; i < 5; i++) { toParam = []; const bb = button(function (o, m, name, v) { r.brain[m](name, v); }); bb.api.set(at(0)); r.out.length = 0; bb.api.onclick(5, 5, 1, 0, 0); const k = knobs(); const echoed = r.out.filter(o => o[0] === 0 && o[1] === 'algo').map(o => o[2]);
    log.push(bb.shown() + ' [' + (k || 'no knobs') + ']'); if (at(0) !== MODES.indexOf(bb.shown()) || k !== want[i] || echoed.length !== 1 || echoed[0] !== at(0)) good = false; pump(); }
  ok(good, 'clicking through on slice 1: the mode, its knobs and the hidden parameter follow each press: ' + log.join(' > '));
  ok(b.shown() === 'Texture', 'and the button shows what the brain reports (' + b.shown() + ')');
  for (let i = 0; i < 23; i++) b.api.onclick(5, 5, 1, 0, 0); ok(at(0) === (2 + 23) % 5 && b.shown() === MODES[at(0)], '23 presses in a row through the brain: 23 steps (ends on ' + b.shown() + ')');
  r.brain.select(2); pump(); ok(b.shown() === MODES[at(1)] && b.shown() === 'Texture', 'selecting slice 2 shows that slice\'s mode (' + b.shown() + ')');
  b.api.onclick(5, 5, 1, 0, 0); r.brain.select(1); pump(); const s1 = b.shown(); r.brain.select(2); pump();
  ok(s1 === 'Off' && b.shown() === 'Re-Pitch' && at(0) === 0 && at(1) === 3, 'per slice: slice 1 keeps its mode, slice 2 is now Re-Pitch');
  r.brain.globalmode(1); b.api.onclick(5, 5, 1, 0, 0); ok([0, 1, 2, 3, 100].every(s => at(s) === 4), 'Global mode: one press moves every slice to Complex');
  // automation still works: the parameter tells the brain "p algo n" and the button is shown the value
  r.brain.p('algo', 1); b.api.msg_int(1); ok(at(0) === 1 && b.shown() === 'Beats', 'automating S Warp Mode still sets the mode and the button follows');
  r.brain.getvalueof(); const sv = r.brain.getvalueof(); const x = rig(DIST, { noinit: true }); x.brain.setvalueof(...sv); x.brain.init('S', 'SL', 'PR'); ok(x.B.prm.data[0][2] === 1, 'a mode chosen with the button is saved with the set'); }
