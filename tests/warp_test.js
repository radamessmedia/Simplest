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
// 3. BPM linked to the set = the sample is taken to be at the set's tempo: nothing to warp
{ const a = play(TEXTURE, 60, { link: true }); ok(Math.abs(a.end / (SR * 2) - 1) < 0.02, 'BPM linked: no tempo warp (' + (a.end / SR).toFixed(2) + ' s)'); }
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
  r.out.length = 0; r.brain.tempo(100); ok(tag() && tag()[0] === 100 && tag()[1] === 1 && Math.abs(r.B.prm.data[0][r.brain.G + 4] - 1) < 1e-6, 'linked: the tag shows the set\'s tempo, ratio 1');
  r.out.length = 0; r.brain.tagbpm(125.04); ok(tag()[0] === 125 && tag()[1] === 0 && Math.abs(r.B.prm.data[0][r.brain.G + 4] - 1.25) < 1e-6 && r.out.some(o => o[0] === 0 && o[1] === 'samplebpm' && o[2] === 125), 'dragging the tag: sets the sample tempo, unlinks, updates the BPM box, ratio 1.25');
  ok(Math.abs(r.B.prm.data[0][r.brain.G + 6] - SR * 60 / 125 / 4) < 0.01, 'a sixteenth note of the sample\'s tempo is passed to the voices');
  r.out.length = 0; r.brain.bpmdetect(); ok(tag()[0] === 120 && tag()[1] === 0, 'double-click: works the tempo out from the length (2 s = 1 bar: ' + tag()[0] + ' BPM)');
  r.out.length = 0; r.brain.bpmlink(1); ok(tag()[1] === 1 && tag()[0] === 100, 'chain: links back to the set');
  const act = () => Object.fromEntries(r.out.filter(o => o[0] === 7 && o[2] === 'send' && o[4] === 'active').map(o => [o[3], o[5]]));
  const want = { 0: '0000', 1: '1000', 2: '1111', 3: '1000', 4: '1110' };
  let good = true; for (let m = 0; m <= 4; m++) { r.out.length = 0; r.brain.p('algo', m === 0 ? 1 : m); if (m === 0) { r.out.length = 0; r.brain.p('algo', 0); } const a = act(); if ([a.GStretch, a.GSpeed, a.GGrain, a.GSpray].join('') !== want[m]) good = false; }
  ok(good, 'knobs lit per mode: Off none; Beats and Re-Pitch Stretch only; Texture all four; Complex Stretch, Speed, Grain');
  // a set saved before the Warp menu: "Stretch on" (1) must come back as Texture (2)
  r.brain.select(2); r.brain.p('algo', TEXTURE); const sv = r.brain.getvalueof(); const old = sv.slice(); old[0] = 11; for (let i = 0; i < old[1]; i++) if (old[3 + 3 * i] === 2 && old[4 + 3 * i] === 2) old[4 + 3 * i] = 1;
  const r2 = rig(DIST, { noinit: true }); r2.brain.setvalueof(...old); r2.brain.init('S', 'SL', 'PR'); ok(r2.B.prm.data[0][1 * r2.brain.NP + 2] === 2, 'a set saved with Stretch on reopens as Texture (same sound as before)');
  const r3 = rig(DIST, { noinit: true }); r3.brain.setvalueof(...sv); r3.brain.init('S', 'SL', 'PR'); ok(sv[0] === 12 && r3.B.prm.data[0][1 * r3.brain.NP + 2] === 2, 'the mode is saved with the set'); }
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
