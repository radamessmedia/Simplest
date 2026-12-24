// The Warp button (simplest_cycle.js): clicks step through the modes and wrap; it shows what it is told.
// Then the whole chain with the real brain: button -> parameter -> brain -> voices, and brain -> button.
const fs = require('fs'); const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const MODES = ['Off', 'Beats', 'Texture', 'Re-Pitch', 'Complex'];
let clock = 1000; const tick = ms => { clock += ms; };
function button(onOut) { const drawn = []; const mg = { size: [44, 14], init() {}, redraw() { api.paint(); }, set_source_rgba() {}, rectangle() {}, fill() {}, select_font_face(f) { mg.font = f; }, set_font_size() {}, text_measure(t) { return [t.length * 5, 9]; }, move_to() {}, show_text(t) { drawn.push(t); } };
  const api = new Function('mgraphics', 'outlet', 'jsarguments', 'Date', fs.readFileSync(DIST + '/simplest_cycle.js', 'utf8') + '\nreturn { paint: paint, onclick: onclick, ondblclick: ondblclick, set: set, msg_int: msg_int, msg_float: msg_float, onidle: onidle, onidleout: onidleout };')(mg, onOut, ['simplest_cycle.js'].concat(MODES), { now: () => clock });
  for (const k of ['onclick', 'ondblclick']) { const f = api[k]; api[k] = function () { tick(200); return f.apply(null, arguments); }; api[k + 'Now'] = f; }   // by default each test click is a separate press, 200 ms apart
  api.paint(); return { api, drawn, shown: () => drawn[drawn.length - 1], mg }; }
{ const sent = []; const b = button((o, v) => sent.push(v));
  ok(b.shown() === 'Off' && b.mg.font === 'Arial Bold', 'starts on the first mode, in the bold lettering of the other buttons');
  const seen = []; for (let i = 0; i < 6; i++) { b.api.onclick(5, 5, 1, 0, 0); seen.push(b.shown()); }
  ok(seen.join() === 'Beats,Texture,Re-Pitch,Complex,Off,Beats' && sent.join() === '1,2,3,4,0,1', 'six clicks: ' + seen.join(' > ') + ' (wraps round after Complex)');
  b.api.onclick(5, 5, 1, 0, 1); b.api.onclick(5, 5, 1, 0, 1); ok(b.shown() === 'Complex' && sent.slice(-2).join() === '0,4', 'shift-click steps back: Beats > Off > Complex');
  const n = sent.length; b.api.set(2); ok(b.shown() === 'Texture' && sent.length === n, 'told "set 2": shows Texture and sends nothing (no feedback loop)');
  b.api.msg_float(3); b.api.msg_int(1); ok(b.shown() === 'Beats' && sent.length === n, 'a number from the parameter (automation) is shown too, and sends nothing');
  b.api.msg_int(9); b.api.msg_int(-3); ok(b.shown() === 'Off', 'out-of-range values are clamped');
  // the reported bug: Max reports the second press of a quick double-click twice (click + double-click)
  b.api.set(0); let n2 = sent.length; b.api.onclick(5, 5, 1, 0, 0); tick(150); b.api.onclickNow(5, 5, 1, 0, 0); b.api.ondblclickNow(5, 5, 1, 0, 0);
  ok(b.shown() === 'Texture' && sent.length === n2 + 2, 'double-click reported as click + double-click: two presses = two steps (Off > Beats > Texture), not three');
  b.api.set(0); n2 = sent.length; b.api.onclick(5, 5, 1, 0, 0); tick(150); b.api.ondblclickNow(5, 5, 1, 0, 0); b.api.onclickNow(5, 5, 1, 0, 0);
  ok(b.shown() === 'Texture' && sent.length === n2 + 2, 'same if the two reports come in the other order');
  b.api.set(0); n2 = sent.length; b.api.onclick(5, 5, 1, 0, 0); tick(150); b.api.ondblclickNow(5, 5, 1, 0, 0);
  ok(b.shown() === 'Texture' && sent.length === n2 + 2, 'and if Max reports only the double-click for the second press, it still counts');
  // v0.65 still skipped on fast clicks: a step takes time (parameter, brain, knobs shown and hidden) before Max
  // hands over the second report of the same press. Here every step takes 120 ms, far longer than the guard.
  { const sent3 = []; const s = button((o, v) => { sent3.push(v); tick(120); }); s.api.onclick(5, 5, 1, 0, 0); tick(150); s.api.onclickNow(5, 5, 1, 0, 0); s.api.ondblclickNow(5, 5, 1, 0, 0);
    ok(s.shown() === 'Texture' && sent3.length === 2, 'slow step (120 ms of work), double-click reported twice: still two steps for two presses');
    for (let i = 0; i < 8; i++) { tick(60); s.api.onclickNow(5, 5, 1, 0, 0); s.api.ondblclickNow(5, 5, 1, 0, 0); }
    ok(sent3.length === 10 && s.shown() === 'Off', 'eight more presses as fast as the device can take them (60 ms after each step finishes), each reported twice: eight steps');
    let re = 0; const z = button((o, v) => { re++; if (re < 5) z.api.onclickNow(5, 5, 1, 0, 0); }); z.api.onclick(5, 5, 1, 0, 0); ok(re === 1 && z.shown() === 'Beats', 'a report arriving while a step is being carried out is ignored'); }
  b.api.set(0); n2 = sent.length; for (let i = 0; i < 10; i++) { tick(90); b.api.onclickNow(5, 5, 1, 0, 0); if (i % 2) b.api.ondblclickNow(5, 5, 1, 0, 0); }
  ok(sent.length === n2 + 10 && b.shown() === 'Off', 'ten very fast presses (90 ms apart, every second one doubled): exactly ten steps, back on Off'); }
// the chain, wired as in the patch: button out -> parameter -> "p algo" to the brain; brain's "algo" message -> button
{ const r = rig(DIST, { frames: 44100 * 2, slices: 4, fill: i => Math.sin(i * 0.06) * 0.5, keepDefaults: true }); let feeding = true;
  const b = button((o, v) => { b.api.msg_int(v); r.brain.p('algo', v); });                    // parameter echoes to the button, then tells the brain
  const pump = () => { for (const o of r.out) if (o[0] === 0 && o[1] === 'algo') b.api.set(o[2]); r.out.length = 0; };
  r.brain.select(1); pump(); const NP = r.brain.NP, at = s => r.B.prm.data[0][s * NP + 2];
  const fresh = rig(DIST, { frames: 44100, slices: 4, keepDefaults: true }); const b0 = button(() => {}); for (const o of fresh.out) if (o[0] === 0 && o[1] === 'algo') b0.api.set(o[2]);
  ok(b0.shown() === 'Texture', 'a new device: the button shows Texture');
  r.brain.globalmode(0); r.brain.select(1); r.brain.p('algo', 2); pump(); b.api.set(2);
  const vis = {}; const knobs = () => { for (const o of r.out) if (o[0] === 7 && (o[2] === 'show' || o[2] === 'hide')) vis[o[3]] = o[2] === 'show'; return Object.keys(vis).filter(k => vis[k] && /^G(Stretch|Speed|Grain|Spray|Rate|Loop)$/.test(k)).sort().join(' '); };
  const want = ['GStretch', 'GGrain GSpeed GStretch', '', 'GLoop GRate GStretch', 'GGrain GSpeed GSpray GStretch']; let good = true; const log = [];
  for (let i = 0; i < 5; i++) { r.out.length = 0; b.api.onclick(5, 5, 1, 0, 0); const k = knobs(); log.push(b.shown() + ' [' + (k || 'no knobs') + ']'); if (at(0) !== MODES.indexOf(b.shown()) || k !== want[i]) good = false; pump(); }
  ok(good, 'clicking through on slice 1 sets the mode and its knobs each time: ' + log.join(' > '));
  r.brain.select(2); pump(); ok(b.shown() === MODES[at(1)], 'selecting slice 2 shows that slice\'s mode (' + b.shown() + ')');
  b.api.onclick(5, 5, 1, 0, 0); pump(); r.brain.select(1); pump(); const s1 = b.shown(); r.brain.select(2); pump();
  ok(s1 === 'Texture' && b.shown() === 'Re-Pitch' && at(0) === 2 && at(1) === 3, 'per slice: slice 1 stays Texture, slice 2 is now Re-Pitch');
  r.brain.globalmode(1); b.api.onclick(5, 5, 1, 0, 0); pump(); ok([0, 1, 2, 3, 100].every(s => at(s) === 4), 'Global mode: one click moves every slice to Complex'); }
