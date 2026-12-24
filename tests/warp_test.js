// Warp: slices follow the Live set's tempo (sample tempo / Live tempo), in four modes
const rig = require(__dirname + '/rig.js'); const { rms, finite } = rig; const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const SR = 44100, OFF = 0, BEATS = 1, TEXTURE = 2, REPITCH = 3, COMPLEX = 4;
const sine = f => i => Math.sin(2 * Math.PI * f * i / SR) * 0.5;
// one slice, the sample is 2 s long = one bar at 120 BPM
function play(mode, liveTempo, opt) {
  opt = opt || {}; const r = rig(DIST, { frames: SR * 2, slices: 1, fill: opt.fill || sine(440) });
  r.brain.samplebpm(opt.bpm || 120); r.brain.bpmlink(opt.link ? 1 : 0); r.brain.tempo(liveTempo);
  r.brain.p('gate', 0); r.brain.p('algo', mode); if (opt.set) opt.set(r.brain);
  r.voices[0].noteOn(0, 127); const o = r.run(opt.n || SR * 5); const end = o.A.findIndex(x => x < 0.5);
  return { r, o, end, L: o.L.subarray(0, end < 0 ? o.L.length : end) };
}
const hz = (L, a, b) => { let z = 0; for (let i = a + 1; i < b; i++) if (L[i - 1] < 0 && L[i] >= 0) z++; return z / ((b - a) / SR); };
// how uneven the loudness is over time (0 = perfectly steady): spread of 10 ms RMS values
const ripple = (L, a, b) => { const v = []; for (let i = a; i + 441 <= b; i += 441) v.push(rms(L.subarray(i, i + 441))); const m = v.reduce((s, x) => s + x, 0) / v.length; return Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / v.length) / m; };
const names = ['Off', 'Beats', 'Texture', 'Re-Pitch', 'Complex'];

// 1. length follows the tempo in every warp mode; Off ignores it
for (const mode of [BEATS, TEXTURE, REPITCH, COMPLEX]) {
  const slow = play(mode, 60), fast = play(mode, 240, { n: SR * 2 }), same = play(mode, 120, { n: SR * 3 });
  ok(Math.abs(slow.end / (SR * 4) - 1) < 0.02 && Math.abs(fast.end / SR - 1) < 0.03 && Math.abs(same.end / (SR * 2) - 1) < 0.02 && finite(slow.L) && finite(fast.L),
     names[mode] + ': a 2 s slice (120 BPM) lasts ' + (slow.end / SR).toFixed(2) + ' s at 60 BPM, ' + (same.end / SR).toFixed(2) + ' s at 120, ' + (fast.end / SR).toFixed(2) + ' s at 240');
}
{ const a = play(OFF, 60), b = play(OFF, 240); ok(a.end === b.end && Math.abs(a.end - SR * 2) < 3, 'Off: the tempo changes nothing (' + (a.end / SR).toFixed(2) + ' s)'); }
// 2. pitch: Re-Pitch moves with the tempo, the others keep it
{ const f = m => hz(play(m, 60).L, 8000, 60000).toFixed(0);
  ok(Math.abs(f(REPITCH) - 220) < 4, 'Re-Pitch at half tempo: an octave down (' + f(REPITCH) + ' Hz)');
  ok([TEXTURE, COMPLEX].every(m => Math.abs(f(m) - 440) < 20), 'Texture / Complex at half tempo keep the pitch (' + [TEXTURE, COMPLEX].map(f).join(', ') + ' Hz)'); }
// 3. BPM linked to the set (the default): the sample is taken to be at the set's tempo WHEN IT WAS LOADED, and
//    that tempo is then held, so changing the set's tempo afterwards warps the slices. This is the user's case:
//    a 130 BPM loop loaded and sliced with the set at 130, then the tempo changed.
{ const mk = (opts) => { const r = rig(DIST, Object.assign({ frames: SR * 2, slices: 1, fill: sine(440), keepDefaults: true }, opts || {})); r.brain.tempo(130); r.brain.loaded(); return r; };
  const ratio = r => r.B.prm.data[0][r.brain.G + 4];
  const tag = r => { const m = r.out.filter(o => o[0] === 1 && o[1] === 'bpmtag').pop(); return m ? m.slice(2) : null; };
  const len = (mode, t) => { const r = mk(); r.brain.globalmode(1); r.brain.p('gate', 0); r.brain.p('algo', mode); r.brain.tempo(t); r.voices[0].noteOn(0, 127); const o = r.run(SR * 6); return o.A.findIndex(x => x < 0.5) / SR; };
  const r = mk(); ok(Math.abs(ratio(r) - 1) < 1e-6 && tag(r)[0] === 130 && tag(r)[1] === 1, 'linked, sample loaded with the set at 130: tag shows 130 with the chain on, nothing to warp yet');
  r.out.length = 0; r.brain.tempo(100); ok(Math.abs(ratio(r) - 1.3) < 1e-6 && tag(r)[0] === 130 && tag(r)[1] === 1, 'set tempo changed to 100: the sample stays at 130 (chain still on) and the slices are told to play 1.3x longer');
  r.brain.tempo(160); ok(Math.abs(ratio(r) - 130 / 160) < 1e-6, 'set tempo changed to 160: slices play ' + (130 / 160).toFixed(4) + 'x as long');
  for (const [mode, name] of [[BEATS, 'Beats'], [TEXTURE, 'Texture'], [REPITCH, 'Re-Pitch'], [COMPLEX, 'Complex']]) { const a = len(mode, 130), b = len(mode, 100), c = len(mode, 160);
    ok(Math.abs(a - 2) < 0.02 && Math.abs(b - 2.6) < 0.03 && Math.abs(c - 2 * 130 / 160) < 0.03, name + ', linked, loaded at 130: a 2 s slice lasts ' + a.toFixed(2) + ' s at 130, ' + b.toFixed(2) + ' s at 100 (want 2.60), ' + c.toFixed(2) + ' s at 160 (want 1.63)'); }
  ok(Math.abs(len(OFF, 100) - 2) < 0.02, 'Off still ignores the tempo');
  // a whole loop in time: 8 equal slices of a 130 BPM bar, each started by a note on the new tempo's grid, must each
  // end exactly where the next one starts (no gap, no overlap) at any tempo
  { let worst = 0; for (const t of [100, 130, 174]) { const N = Math.round(SR * 240 / 130); const q = rig(DIST, { frames: N, slices: 8, fill: sine(440), keepDefaults: true }); q.brain.tempo(130); q.brain.loaded(); q.brain.nslices(8);
      q.brain.globalmode(1); q.brain.p('gate', 0); q.brain.p('algo', REPITCH); q.brain.tempo(t); const step = SR * 240 / t / 8; q.voices[0].noteOn(3, 127); const o = q.run(Math.round(step * 2)); const end = o.A.findIndex(x => x < 0.5); worst = Math.max(worst, Math.abs(end - step) / step); }
    ok(worst < 0.01, 'a 130 BPM bar cut in 8: at 100, 130 and 174 BPM each slice lasts exactly one eighth of the new bar (worst error ' + (worst * 100).toFixed(2) + '%)'); }
  // the Beat grid belongs to the sample: it does not move with the set's tempo
  { const q = rig(DIST, { frames: SR * 4, slices: 4, fill: sine(440), keepDefaults: true }); q.brain.tempo(120); q.brain.loaded(); q.brain.slicemode(1); const n0 = q.B.prm.data[0][q.brain.G + 1], s0 = Array.from(q.B.slc.data[0].slice(0, 8));
    q.brain.tempo(90); const n1 = q.B.prm.data[0][q.brain.G + 1], s1 = Array.from(q.B.slc.data[0].slice(0, 8)); ok(n0 > 1 && n0 === n1 && s0.join() === s1.join(), 'Beat slicing: the ' + n0 + ' slices stay where they are when the set\'s tempo changes'); }
  // chain off keeps the tempo; chain on again takes the set's tempo as of now
  r.brain.tempo(100); r.out.length = 0; r.brain.bpmlink(0); ok(tag(r)[0] === 130 && tag(r)[1] === 0 && Math.abs(ratio(r) - 1.3) < 1e-6, 'chain off: the sample keeps 130, still warped');
  r.out.length = 0; r.brain.bpmlink(1); ok(tag(r)[0] === 100 && tag(r)[1] === 1 && Math.abs(ratio(r) - 1) < 1e-6, 'chain on again: the sample is now taken to be at the set\'s current tempo (100)');
  r.brain.tempo(130); r.out.length = 0; r.brain.samplebpm(140); ok(tag(r)[0] === 140 && tag(r)[1] === 0 && Math.abs(ratio(r) - 140 / 130) < 1e-6, 'typing a BPM while linked unlinks and uses it');
  // a new sample while linked takes the set's tempo of that moment
  r.brain.bpmlink(1); r.brain.tempo(90); r.brain.loaded(); r.brain.tempo(120); ok(tag(r)[0] === 90 && Math.abs(ratio(r) - 0.75) < 1e-6, 'a new sample loaded with the set at 90 is held at 90');
  // saved with the set
  const sv = r.brain.getvalueof(); const x = rig(DIST, { noinit: true }); x.brain.setvalueof(...sv); x.brain.init('S', 'SL', 'PR'); x.brain.tempo(150); x.brain.arm(); x.brain.tempo(150);
  ok(Math.abs(ratio(x) - 0.6) < 1e-6, 'the held tempo is saved with the set: reopened at 150 BPM, the sample is still at 90');
  // a set saved before this version (no held tempo): the BPM box's stored value (the set's tempo when saved) is used
  const old = sv.slice(); const fi = old.lastIndexOf(3, old.length - 1); let p = -1; for (let i = 0; i + 3 < old.length; i++) if (old[i] === 3 && old[i + 1] === 1 && old[i + 3] === 90) p = i;
  ok(p > 0, '(test) found the flags block'); old.splice(p, 4, 2, 1, old[p + 2]);
  const y = rig(DIST, { noinit: true }); y.brain.setvalueof(...old); y.brain.init('S', 'SL', 'PR'); y.brain.samplebpm(128); y.brain.tempo(96); y.brain.arm();
  ok(Math.abs(ratio(y) - 128 / 96) < 1e-6, 'an older set that was linked: the tempo stored in its BPM box (128) becomes the held tempo');
  const z = rig(DIST, { noinit: true }); z.brain.setvalueof(...old); z.brain.init('S', 'SL', 'PR'); z.brain.tempo(96); z.brain.arm(); z.brain.tempo(110);
  ok(Math.abs(ratio(z) - 96 / 110) < 1e-6, 'and if the box reports nothing, the set\'s tempo at reopening is held'); }
// 4. the Stretch knob multiplies on top
{ const a = play(TEXTURE, 120, { set: b => b.p('stretch', 2) }), b = play(REPITCH, 60, { set: b => b.p('stretch', 0.5), n: SR * 3 });
  ok(Math.abs(a.end / (SR * 4) - 1) < 0.02 && Math.abs(b.end / (SR * 2) - 1) < 0.02, 'Stretch knob x2 doubles the warped length; x0.5 at half tempo cancels out'); }
// 5. Beats: drum hits stay intact and land on the new grid
{ // sixteenth-note hits at 120 BPM (every 5512.5 frames): a 25 ms decaying burst each
  let seed = 3; const nz = []; for (let i = 0; i < 1200; i++) { seed = (seed * 1664525 + 1013904223) % 4294967296; nz.push(seed / 2147483648 - 1); }
  const hits = i => { const k = i % 5512.5; return k < 1100 ? nz[Math.floor(k)] * Math.exp(-k / 250) * 0.8 : 0; };
  const onsets = L => { const t = []; let last = -9999; for (let i = 0; i + 64 <= L.length; i += 16) { if (rms(L.subarray(i, i + 64)) > 0.15 && i - last > 2000) t.push(i); if (rms(L.subarray(i, i + 64)) > 0.15) last = i; } return t; };
  const same = play(BEATS, 120, { fill: hits, n: SR * 3 }); let d = 0; for (let i = 100; i < same.end - 200; i++) d = Math.max(d, Math.abs(same.L[i] - hits(i)));
  ok(d < 0.02, 'Beats at the sample\'s own tempo plays the slice unchanged (max difference ' + d.toFixed(4) + ')');
  for (const [tempo, want] of [[90, 7350], [160, 4134.4]]) { const o = onsets(play(BEATS, tempo, { fill: hits }).L); const gaps = o.slice(1).map((x, i) => x - o[i]);
    const worst = Math.max(...gaps.map(g => Math.abs(g - want)));
    ok(o.length === 16 && worst < 40, 'Beats at ' + tempo + ' BPM: 16 hits, ' + want.toFixed(0) + ' samples apart (worst error ' + worst.toFixed(0) + ' samples)'); }
  const slow = play(BEATS, 60, { fill: hits }); const first = slow.L.subarray(0, 1000); let dd = 0; for (let i = 100; i < 1000; i++) dd = Math.max(dd, Math.abs(first[i] - hits(i)));
  ok(dd < 0.02, 'Beats at half tempo: each hit itself is untouched (not stretched or repitched)');
  const rp = play(BEATS, 90, { fill: hits, set: b => b.p('pitch', 12) }); const o2 = onsets(rp.L); ok(o2.length === 16 && Math.abs(o2[8] - o2[0] - 8 * 7350) < 60 && finite(rp.L), 'Beats with Pitch +12: the hits are pitched, their timing is not'); }
// 6. Complex keeps tones steady where Texture flutters
{ const two = i => (Math.sin(2 * Math.PI * 220 * i / SR) + Math.sin(2 * Math.PI * 277.18 * i / SR) + Math.sin(2 * Math.PI * 329.63 * i / SR)) * 0.2;
  // how well short stretches of the output match the original waveform somewhere (1 = the same shape):
  // grains that overlap out of step blur the shape, grains in step keep it
  // (looked for near where that moment comes from: output sample n is source sample n / 2 at half tempo)
  const shape = (L, fill) => { const src = new Float64Array(SR * 2); for (let i = 0; i < src.length; i++) src[i] = fill(i); let sum = 0, n = 0;
    for (let w0 = 20000; w0 < 150000; w0 += 6500) { let best = -1, eo = 0; for (let k = 0; k < 600; k++) eo += L[w0 + k] * L[w0 + k];
      for (let lag = Math.floor(w0 / 2) - 1500; lag < w0 / 2 + 1500; lag += 1) { let c = 0, es = 0; for (let k = 0; k < 600; k += 2) { c += L[w0 + k] * src[lag + k]; es += src[lag + k] * src[lag + k]; } c = 2 * c / Math.sqrt(eo * 2 * es + 1e-12); if (c > best) best = c; }
      sum += best; n++; } return sum / n; };
  for (const [label, fill] of [['a sine', sine(440)], ['a chord', two]]) {
    const t = play(TEXTURE, 60, { fill }), c = play(COMPLEX, 60, { fill }); const rt = ripple(t.L, 8000, 150000), rc = ripple(c.L, 8000, 150000);
    const src = new Float64Array(SR * 2); for (let i = 0; i < src.length; i++) src[i] = fill(i); const r0 = ripple(src, 4000, 80000);
    ok(Math.abs(rc - r0) < 0.04 && finite(c.L), 'Complex on ' + label + ' at half tempo: loudness wobble ' + (rc * 100).toFixed(1) + '% (the original itself: ' + (r0 * 100).toFixed(1) + '%, Texture: ' + (rt * 100).toFixed(1) + '%)');
    const st = shape(t.L, fill), sc = shape(c.L, fill);
    ok(sc > 0.97 && sc > st + 0.02, 'Complex on ' + label + ': waveform shape kept ' + (sc * 100).toFixed(1) + '% (Texture: ' + (st * 100).toFixed(1) + '%)'); }
  const up = play(COMPLEX, 60, { set: b => b.p('pitch', 7) }); ok(Math.abs(hz(up.L, 8000, 60000) - 440 * Math.pow(2, 7 / 12)) < 15, 'Complex with Pitch +7: pitched up, still twice as long (' + (up.end / SR).toFixed(2) + ' s)'); }
// 7. the tempo can change while a slice plays
{ const r = rig(DIST, { frames: SR * 2, slices: 1, fill: sine(440) }); r.brain.samplebpm(120); r.brain.bpmlink(0); r.brain.tempo(120); r.brain.p('gate', 0); r.brain.p('algo', REPITCH);
  r.voices[0].noteOn(0, 127); r.run(SR); r.brain.tempo(60); const o = r.run(SR * 3); const end = o.A.findIndex(x => x < 0.5);
  ok(Math.abs(end / (SR * 2) - 1) < 0.02, 'tempo halved halfway through: the second half takes twice as long (' + (1 + end / SR).toFixed(2) + ' s in all)'); }
// 8. the brain: tempo tag, detection, knob greying, old sets
{ const r = rig(DIST, { frames: SR * 2, slices: 4, fill: sine(440) }); const tag = () => { const m = r.out.filter(o => o[0] === 1 && o[1] === 'bpmtag').pop(); return m ? m.slice(2) : null; };
  r.brain.bpmlink(1); r.out.length = 0; r.brain.tempo(100); r.brain.bpmlink(1); ok(tag() && tag()[0] === 100 && tag()[1] === 1 && Math.abs(r.B.prm.data[0][r.brain.G + 4] - 1) < 1e-6, 'chain clicked at 100: the tag shows 100, ratio 1');
  r.out.length = 0; r.brain.tagbpm(125.04); ok(tag()[0] === 125 && tag()[1] === 0 && Math.abs(r.B.prm.data[0][r.brain.G + 4] - 1.25) < 1e-6 && r.out.some(o => o[0] === 0 && o[1] === 'samplebpm' && o[2] === 125), 'dragging the tag: sets the sample tempo, unlinks, updates the BPM box, ratio 1.25');
  ok(Math.abs(r.B.prm.data[0][r.brain.G + 6] - SR * 60 / 125 / 4) < 0.01, 'a sixteenth note of the sample\'s tempo is passed to the voices');
  r.out.length = 0; r.brain.bpmdetect(); ok(tag()[0] === 120 && tag()[1] === 0, 'double-click: works the tempo out from the length (2 s = 1 bar: ' + tag()[0] + ' BPM)');
  r.out.length = 0; r.brain.bpmlink(1); ok(tag()[1] === 1 && tag()[0] === 100, 'chain: links back to the set');
  // each mode shows its own knobs and hides the rest
  const vis = {}; const seen = () => { for (const o of r.out) if (o[0] === 7 && (o[2] === 'show' || o[2] === 'hide')) vis[o[3]] = o[2] === 'show'; return Object.keys(vis).filter(k => vis[k] && /^G(Stretch|Speed|Grain|Spray|Rate|Loop)$/.test(k)).sort().join(' '); };
  const want = { 1: 'GLoop GRate GStretch', 2: 'GGrain GSpeed GSpray GStretch', 3: 'GStretch', 4: 'GGrain GSpeed GStretch', 0: '' };
  let good = true, got = []; for (const m of [1, 2, 3, 4, 0]) { r.out.length = 0; r.brain.p('algo', m); const s = seen(); got.push(s || '(none)'); if (s !== want[m]) good = false; }
  ok(good, 'knobs shown per mode: Beats ' + got[0] + '; Texture ' + got[1] + '; Re-Pitch ' + got[2] + '; Complex ' + got[3] + '; Off ' + got[4]);
  ok(vis.RateL === false && vis.SpeedL === false && ['RateL', 'LoopL', 'SpeedL', 'GrainL', 'SprayL'].every(k => k in vis), 'their name labels are shown and hidden with them');
  // Saved sets. The set stores only what differs from the defaults, so the default changing from Off to Texture
  // must not change how older sets sound.
  r.brain.select(2); r.brain.p('algo', 4); const sv = r.brain.getvalueof();
  const NPb = r.brain.NP, at = (rr, sl) => rr.B.prm.data[0][sl * NPb + 2];
  const reopen = a => { const x = rig(DIST, { noinit: true }); x.brain.setvalueof(...a); x.brain.init('S', 'SL', 'PR'); return x; };
  // (a) before the Warp menu (format 11): "Stretch on" was 1 on slice 1, everything else off
  const r2 = reopen([11, 1, 1, 2, 1, 0, 0, 0, 0, 2, 1, 0, 0]);
  ok(at(r2, 1) === 2, 'a set saved with Stretch on reopens as Texture (same sound as before)');
  ok(at(r2, 0) === 0 && at(r2, 5) === 0 && at(r2, 127) === 0, 'in that set, slices that had Stretch off reopen with Warp Off, not the new default');
  // (b) v0.60 / v0.61 (format 12): Beats on slice 3, nothing stored for the others because Off was the default
  const r4 = reopen([12, 1, 3, 2, 1, 0, 0, 0, 0, 2, 1, 0, 0]);
  ok(at(r4, 3) === 1 && at(r4, 0) === 0 && at(r4, 64) === 0, 'a set saved in v0.60 or v0.61 reopens exactly as saved: Beats where it was set, Off elsewhere');
  // (c) a brand-new device, with its real defaults
  const fresh = rig(DIST, { keepDefaults: true, keepGlobal: true });
  ok(at(fresh, 0) === 2 && at(fresh, 77) === 2 && at(fresh, 127) === 2, 'a new device has Warp = Texture on every slice');
  ok(fresh.out.some(o => o[0] === 0 && o[1] === 'algo' && o[2] === 2), 'and the Warp menu is told to show Texture');
  const fv = {}; for (const o of fresh.out) if (o[0] === 7 && (o[2] === 'show' || o[2] === 'hide')) fv[o[3]] = o[2] === 'show';
  ok(fv.GStretch && fv.GSpeed && fv.GGrain && fv.GSpray && fv.GRate === false && fv.GLoop === false, 'on load the four Texture knobs are shown and the two Beats knobs hidden');
  { const fs = require('fs'); const pj = JSON.parse(fs.readFileSync(DIST + '/Simplest.maxpat', 'utf8')); const hid = {};
    (function walk(p) { for (const b of p.boxes || []) { const x = b.box; if (x.varname) hid[x.varname] = !!x.hidden; if (x.patcher) walk(x.patcher); } })(pj.patcher);
    ok(!hid.GStretch && !hid.GSpeed && !hid.GGrain && !hid.GSpray && hid.GRate && hid.GLoop && !hid.SpeedL && !hid.GrainL && !hid.SprayL && hid.RateL && hid.LoopL,
      'the patch itself starts that way too, so nothing flickers while the device loads'); }
  const r3 = reopen(fresh.brain.getvalueof());
  ok(at(r3, 0) === 2 && at(r3, 100) === 2, 'that survives saving and reopening');
  fresh.brain.globalmode(0); fresh.brain.select(3); fresh.brain.p('algo', 0); fresh.brain.select(2); fresh.brain.p('algo', 4); const sv2 = fresh.brain.getvalueof(); const r5 = reopen(sv2);
  ok(at(r5, 2) === 0 && at(r5, 1) === 4 && at(r5, 0) === 2, 'a slice switched to Off stays Off after reopening, and Complex stays Complex');
  ok(sv2[0] === 13 && sv[0] === 13, 'sets are saved in the new format'); }
// 9. stress: every warp mode x every play mode, random tempos and pitches, stereo noise: never NaN, never stuck
{ let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const nz = []; for (let i = 0; i < SR * 2; i++) nz.push(rnd() * 2 - 1);
  const r = rig(DIST, { frames: SR * 2, slices: 16, ch: 2, fill: (i, c) => nz[(i + c * 7919) % nz.length] * 0.5 }); const v = r.voices[0];
  r.brain.samplebpm(120); r.brain.bpmlink(0); r.brain.globalmode(1); let bad = 0, stuck = 0, peak = 0, runs = 0;
  for (const mode of [BEATS, TEXTURE, REPITCH, COMPLEX]) for (const pm of [0, 1, 2]) for (let k = 0; k < 4; k++) {
    r.brain.p('algo', mode); r.brain.p('mode', pm); r.brain.p('gate', 1); r.brain.tempo(40 + rnd() * 260); r.brain.p('pitch', Math.round(rnd() * 48 - 24)); r.brain.p('stretch', 0.25 + rnd() * 3.75);
    r.brain.p('speed', mode === TEXTURE || mode === COMPLEX ? Math.round(rnd() * 400 - 200) : 100); r.brain.p('grain', 10 + rnd() * 200); r.brain.p('fmamt', rnd() < 0.3 ? 40 : 0);
    r.brain.envtarget(0); r.brain.eset('release', 30);
    const s = Math.floor(rnd() * 16); v.noteOn(s, 100); const a = r.run(Math.round(SR * 0.12)); r.brain.tempo(40 + rnd() * 260); const a2 = r.run(Math.round(SR * 0.05)); v.noteOff(s); const b = r.run(Math.round(SR * 0.06)); runs++;
    if (![a.L, a.R, a2.L, a2.R, b.L, b.R].every(finite)) bad++; if (b.A[b.A.length - 1] > 0.5) stuck++;
    for (const x of [a.L, a.R, a2.L, b.R]) for (let i = 0; i < x.length; i += 7) peak = Math.max(peak, Math.abs(x[i])); }
  ok(bad === 0 && stuck === 0 && peak < 4, 'stress (' + runs + ' runs: 4 warp modes x One Shot / Loop / Thru, tempo changing mid-note): no NaN, no stuck voice, peak ' + peak.toFixed(2)); }
// 10. Loop + Beats keeps going round and stays on the grid
{ const r = rig(DIST, { frames: SR * 2, slices: 4, fill: sine(330) }); r.brain.samplebpm(120); r.brain.bpmlink(0); r.brain.tempo(90); r.brain.p('algo', BEATS); r.brain.p('mode', 1);
  r.voices[0].noteOn(0, 127); const o = r.run(SR * 3); ok(o.A[o.A.length - 1] > 0.5 && finite(o.L) && rms(o.L.subarray(SR * 2)) > 0.05, 'Beats in Loop mode keeps cycling');
  r.voices[0].noteOff(0); const o2 = r.run(SR / 2); ok(o2.A[o2.A.length - 1] < 0.5, '  and releases on note-off'); }
// 11. Beats Rate: the grid the slice is cut on
{ let seed = 3; const nz = []; for (let i = 0; i < 1200; i++) { seed = (seed * 1664525 + 1013904223) % 4294967296; nz.push(seed / 2147483648 - 1); }
  const burst = k => k >= 0 && k < 1100 ? nz[Math.floor(k)] * Math.exp(-k / 250) * 0.8 : 0;
  const hits = i => burst(i % 5512.5);                                   // a hit every sixteenth (120 BPM)
  const onsets = L => { const t = []; let last = -9999; for (let i = 0; i + 64 <= L.length; i += 16) { const on = rms(L.subarray(i, i + 64)) > 0.15; if (on && i - last > 2000) t.push(i); if (on) last = i; } return t; };
  const near = (a, b, tol) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < tol);
  const RATE = { trans: 0, n32: 1, n16: 2, n8: 3, n4: 4, n2: 5, bar: 6 };
  const o8 = onsets(play(BEATS, 90, { fill: hits, set: b => b.p('brate', RATE.n8) }).L).slice(0, 6);
  ok(near(o8, [0, 5512, 14700, 20212, 29400, 34912], 60), 'Rate 1/8 at 90 BPM: hits stay in pairs, each pair moved as one (' + o8.join(', ') + ')');
  const o32 = onsets(play(BEATS, 90, { fill: hits, set: b => b.p('brate', RATE.n32) }).L).slice(0, 4);
  ok(near(o32, [0, 7350, 14700, 22050], 60), 'Rate 1/32 at 90 BPM: every hit on the new grid (' + o32.join(', ') + ')');
  const ob = onsets(play(BEATS, 90, { fill: hits, set: b => b.p('brate', RATE.bar) }).L).slice(0, 4);
  ok(near(ob, [0, 5512, 11025, 16537], 60), 'Rate Bar: the whole bar is one chunk, so the hits keep their original spacing (' + ob.join(', ') + ')');
  // Transient: hits that are NOT on a grid
  const at = [0, 4200, 11025, 13500, 22050, 30000, 33075, 41000, 44100, 51000, 55125, 60500, 66150, 72000, 77175, 84000];
  const swing = i => { let v = 0; for (const a of at) v += burst(i - a); return v; };
  const tr = b => { b.p('brate', RATE.trans); };
  const same = play(BEATS, 120, { fill: swing, set: tr, n: SR * 3 }); let d = 0; for (let i = 100; i < same.end - 200; i++) d = Math.max(d, Math.abs(same.L[i] - swing(i)));
  ok(d < 0.02, 'Rate Transient at the sample\'s own tempo: unchanged (max difference ' + d.toFixed(4) + ')');
  const slow = play(BEATS, 60, { fill: swing, set: tr }); const os = onsets(slow.L);
  ok(near(os, at.map(x => x * 2), 400), 'Rate Transient at half tempo: all ' + os.length + ' off-grid hits land at twice their original time (worst error ' + Math.max(...os.map((x, i) => Math.abs(x - at[i] * 2))).toFixed(0) + ' samples)');
  let dd = 0; const tb = slow.r.B.prm.data[0][slow.r.brain.G + 17 + 5];      // where the brain put the 6th chunk's start
  for (let i = 200; i < 1000; i++) dd = Math.max(dd, Math.abs(slow.L[Math.round(tb * 2) + i] - swing(tb + i)));
  ok(dd < 0.05 && Math.abs(tb - at[5]) < 40, '  and each hit plays at its own speed (not stretched); chunk starts ' + (tb - at[5]) + ' samples from the hit');
  const cnt = slow.r.B.prm.data[0][slow.r.brain.G + 16]; ok(cnt >= 14 && cnt <= 18, 'the brain found ' + cnt + ' transients for 16 hits');
  const noTr = play(BEATS, 60, { fill: swing, n: 100 }); ok(noTr.r.B.prm.data[0][noTr.r.brain.G + 16] === 0, 'transients are only worked out when a slice uses Rate = Transient'); }
// 12. Beats Loop: what fills the gap when a chunk ends early (half tempo, a steady tone)
{ const gapShare = L => { let q = 0, n = 0; for (let i = 4000; i + 220 <= L.length - 4000; i += 220) { n++; if (rms(L.subarray(i, i + 220)) < 0.02) q++; } return q / n; };
  const maxStep = L => { let m = 0; for (let i = 4001; i < L.length - 4000; i++) m = Math.max(m, Math.abs(L[i] - L[i - 1])); return m; };
  const once = play(BEATS, 60, { set: b => b.p('bloop', 0) }), fwd = play(BEATS, 60, { set: b => b.p('bloop', 1) }), bf = play(BEATS, 60, { set: b => b.p('bloop', 2) });
  ok(gapShare(once.L) > 0.4, 'Loop Once: silence between chunks (' + Math.round(gapShare(once.L) * 100) + '% of the time)');
  ok(gapShare(fwd.L) < 0.05 && rms(fwd.L) > rms(once.L) * 1.2, 'Loop Fwd: the gaps are filled (' + Math.round(gapShare(fwd.L) * 100) + '% silence)');
  ok(gapShare(bf.L) === 0 && maxStep(bf.L) < 0.05 && finite(bf.L), 'Loop B&F: filled with no jumps at all (largest step ' + maxStep(bf.L).toFixed(3) + ', a 440 Hz tone alone makes 0.031)');
  ok(maxStep(fwd.L) < 0.08, 'Loop Fwd: no clicks at the joins (largest step ' + maxStep(fwd.L).toFixed(3) + ')');
  ok(Math.abs(once.end - fwd.end) < 3 && Math.abs(once.end - bf.end) < 3, 'the Loop setting does not change the slice\'s length');
  const f1 = play(BEATS, 120, { set: b => b.p('bloop', 2), n: SR * 3 }); let d = 0; for (let i = 100; i < f1.end - 200; i++) d = Math.max(d, Math.abs(f1.L[i] - Math.sin(2 * Math.PI * 440 * i / SR) * 0.5));
  ok(d < 1e-6, 'at the sample\'s own tempo no looping happens: unchanged'); }
