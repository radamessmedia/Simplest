const rig = require(__dirname + '/rig.js'); const { rms, finite } = rig; const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const ms = (r, t) => Math.round(r.SR * t / 1000);
let seed = 1; const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const noiseFill = () => { seed = 7; const a = []; return i => (a[i] !== undefined ? a[i] : (a[i] = rand() * 2 - 1) * 0.5); };

// 1. defaults: DJ filter at centre must be a clean bypass
{ const r = rig(DIST, { fill: noiseFill() }); r.voices[0].noteOn(0, 127); const o = r.run(ms(r, 100));
  let maxd = 0; for (let i = ms(r, 10); i < o.L.length; i++) maxd = Math.max(maxd, Math.abs(o.L[i] - r.B.smp.data[0][i]));
  ok(maxd < 1e-6, 'default slice plays the sample untouched (DJ centre = bypass), max diff ' + maxd.toExponential(1)); }
// 2. filter types change the sound; all stay finite
{ const names = ['Off', 'LP', 'HP', 'BP', 'Comb', 'Formant', 'DJ']; const res = [];
  for (let t = 0; t <= 6; t++) { const r = rig(DIST, { fill: noiseFill() }); r.brain.p('ftype', t); r.brain.p('cutoff', 300); r.brain.p('res', 40);
    r.voices[0].noteOn(0, 127); const o = r.run(ms(r, 150)); res.push([names[t], rms(o.L.subarray(ms(r, 30))), finite(o.L)]); }
  ok(res.every(x => x[2]), 'all filter types give finite output');
  const R = Object.fromEntries(res.map(x => [x[0], x[1]]));
  ok(R.LP < R.Off * 0.35, 'LP @300 Hz darkens noise (' + (R.LP / R.Off).toFixed(2) + ')');
  ok(R.HP > R.Off * 0.9, 'HP @300 Hz keeps most of noise (' + (R.HP / R.Off).toFixed(2) + ')');
  ok(R.DJ < R.Off * 0.6 && Math.abs(R.DJ - R.LP) > 1e-4, 'DJ left of centre = its own low-pass (' + (R.DJ / R.Off).toFixed(2) + '), not the formant');
  console.log('   rms by type:', res.map(x => x[0] + ' ' + x[1].toFixed(3)).join(', ')); }
// 3. amp envelope: release time and voice free; gate
{ const r = rig(DIST, { fill: () => 1 }); r.brain.eset('release', 200); r.brain.eset('sustain', 0.5); r.brain.eset('decay', 50);
  const v = r.voices[0]; v.noteOn(0, 127); const a = r.run(ms(r, 150)); ok(Math.abs(a.L[a.L.length - 1] - 0.5) < 1e-3, 'decays to sustain 0.5');
  v.noteOff(0); const b = r.run(ms(r, 400)); let end = b.A.findIndex(x => x < 0.5);
  ok(Math.abs(end / r.SR * 1000 - 200) < 3, 'release from sustain 0.5 lasts the Release time: ' + (end / r.SR * 1000).toFixed(1) + ' ms (set 200)');
  ok(b.L.every((x, i) => i === 0 || x <= b.L[i - 1] + 1e-9), 'release is monotonic'); }
// 4. curves: bulge direction, continuity, matches display maths
{ const bend = (t, k) => Math.abs(k) < 0.01 ? t : (Math.exp(k * t) - 1) / (Math.exp(k) - 1);
  const r = rig(DIST, { fill: () => 1 }); r.brain.eset('attack', 100); r.brain.eset('acurve', 60); r.brain.eset('release', 100); r.brain.eset('rcurve', -80);
  const v = r.voices[0]; v.noteOn(0, 127); const a = r.run(ms(r, 50));
  ok(Math.abs(a.L[a.L.length - 1] - bend(0.5, -3.6)) < 0.01, 'attack curve +60 at half time = ' + a.L[a.L.length - 1].toFixed(3) + ' (display: ' + bend(0.5, -3.6).toFixed(3) + ')');
  v.noteOff(0); const b = r.run(ms(r, 150)); const jump = Math.abs(b.L[0] - a.L[a.L.length - 1]);
  ok(jump < 0.02, 'release from mid-attack: no jump (' + jump.toFixed(4) + ')');
  let maxstep = 0; for (let i = 1; i < b.L.length; i++) maxstep = Math.max(maxstep, Math.abs(b.L[i] - b.L[i - 1]));
  ok(maxstep < 0.01 && b.L[b.L.length - 1] === 0, 'curved release is smooth and ends at 0 (max step ' + maxstep.toFixed(4) + ')'); }
// 5. retrigger right after a release: no stale envelope level
{ const r = rig(DIST, { fill: () => 1 }); r.brain.eset('attack', 50); const v = r.voices[0];
  v.noteOn(0, 127); r.run(ms(r, 100)); v.noteOff(0); r.run(ms(r, 5)); v.noteOn(0, 127); v.P.pgate = 0; const o = r.run(ms(r, 3));
  ok(Math.max(...o.L) < 0.1, 'note-on with the key already up starts from silence (peak ' + Math.max(...o.L).toFixed(3) + ')'); }
// 6. pitch env + FM: finite, change the sound, pitch tracks
{ const r0 = rig(DIST), r1 = rig(DIST); r1.brain.p('fmamt', 50); r1.brain.p('fmwave', 3); r1.brain.p('fmpitch', 12);
  r0.voices[0].noteOn(0, 127); r1.voices[0].noteOn(0, 127); const a = r0.run(ms(r0, 200)), b = r1.run(ms(r1, 200));
  let d = 0; for (let i = 0; i < a.L.length; i++) d = Math.max(d, Math.abs(a.L[i] - b.L[i]));
  ok(finite(b.L) && d > 0.1 && Math.max(...b.L.map(Math.abs)) <= 0.51, 'FM changes the sound, stays finite and bounded');
  const r2 = rig(DIST); r2.brain.p('pitch', 12); r2.voices[0].noteOn(0, 127); const c = r2.run(ms(r2, 100));
  let zc = 0; for (let i = ms(r2, 10) + 1; i < c.L.length; i++) if (c.L[i - 1] < 0 && c.L[i] >= 0) zc++;
  ok(Math.abs(zc / 0.09 - 880) < 15, 'Pitch +12 doubles the frequency (' + (zc / 0.09).toFixed(0) + ' Hz)'); }
// 7. play modes: one shot stops at slice end, loop keeps going, gate off ignores note-off
{ const r = rig(DIST, { frames: 44100 }); const len = 44100 / 4; r.brain.p('gate', 0); const v = r.voices[0];
  v.noteOn(0, 127); r.run(100); v.noteOff(0); const o = r.run(len + 500); const end = o.A.findIndex(x => x < 0.5);
  ok(Math.abs(end + 100 - len) < 3, 'One Shot without Gate plays to the slice end after note-off (' + (end + 100) + ' of ' + len + ' frames)');
  r.brain.p('mode', 1); v.noteOn(0, 127); const l = r.run(len * 3); ok(l.A[l.A.length - 1] > 0.5, 'Loop keeps playing while held');
  v.noteOff(0); const l2 = r.run(ms(r, 200)); ok(l2.A[l2.A.length - 1] < 0.5, 'Loop releases on note-off');
  r.brain.p('mode', 2); r.brain.p('gate', 0); v.noteOn(0, 127); const t = r.run(44100 + 500); const te = t.A.findIndex(x => x < 0.5);
  ok(Math.abs(te - 44100) < 3, 'Thru plays to the end of the sample (' + te + ')'); }
// 8. mono / choke: a new note cuts the old voice fast
{ const r = rig(DIST, { voices: 2, fill: () => 1 }); r.voices[0].noteOn(0, 127); r.run(ms(r, 50)); r.voices[1].noteOn(1, 127); const o = r.run(ms(r, 20));
  ok(r.voices[0].S.h_active < 0.5 && r.voices[1].S.h_active > 0.5, 'Mono: second note chokes the first within 20 ms');
  r.brain.g('mono', 0); r.voices[0].noteOn(0, 127); r.run(ms(r, 20)); r.voices[1].noteOn(1, 127); r.run(ms(r, 20));
  ok(r.voices[0].S.h_active > 0.5 && r.voices[1].S.h_active > 0.5, 'Poly: both keep playing');
  r.brain.select(1); r.brain.p('choke', 2); r.brain.select(2); r.brain.p('choke', 2); r.voices[0].noteOn(0, 127); r.run(ms(r, 20)); r.voices[1].noteOn(1, 127); r.run(ms(r, 20));
  ok(r.voices[0].S.h_active < 0.5, 'Poly: same choke group cuts the other slice'); }
// 9. stretch (granular): finite, about the right length; reverse; freeze releases
{ const r = rig(DIST, { frames: 44100 }); r.brain.p('algo', 1); r.brain.p('stretch', 2); r.brain.p('gate', 0); const v = r.voices[0];
  v.noteOn(0, 127); const o = r.run(44100); const end = o.A.findIndex(x => x < 0.5);
  ok(finite(o.L) && Math.abs(end - 22050) < 50 && rms(o.L.subarray(2000, 20000)) > 0.1, 'Stretch 2x: slice lasts twice as long (' + end + ' frames), audible');
  r.brain.p('speed', -100); r.brain.p('stretch', 1); v.noteOn(1, 127); const b = r.run(20000); const e2 = b.A.findIndex(x => x < 0.5);
  ok(finite(b.L) && Math.abs(e2 - 11025) < 50, 'Reverse plays the slice backwards and stops at its start (' + e2 + ')');
  r.brain.p('speed', 0); v.noteOn(0, 127); const f = r.run(30000); ok(f.A[f.A.length - 1] > 0.5 && finite(f.L), 'Speed 0 freezes (keeps sounding)');
  v.noteOff(0); const f2 = r.run(ms(r, 300)); ok(f2.A[f2.A.length - 1] < 0.5, 'frozen sound releases on note-off'); }
// 10. distortion: every type finite, bias/mix behave, Amount 0 = bypass
{ let allok = true; const lv = [];
  for (let t = 0; t < 6; t++) { const r = rig(DIST); r.brain.p('dtype', t); r.brain.p('drive', 60); r.brain.p('dbias', 40); r.voices[0].noteOn(0, 127); const o = r.run(ms(r, 100));
    allok = allok && finite(o.L) && Math.max(...o.L.map(Math.abs)) < 2; lv.push(rms(o.L).toFixed(2)); }
  ok(allok, 'all 6 distortion types finite and bounded with bias (rms ' + lv.join(' ') + ')');
  const r = rig(DIST); r.brain.p('drive', 60); r.brain.p('dmix', 0); r.voices[0].noteOn(0, 127); const o = r.run(ms(r, 50));
  let d = 0; for (let i = ms(r, 10); i < o.L.length; i++) d = Math.max(d, Math.abs(o.L[i] - r.B.smp.data[0][i])); ok(d < 1e-6, 'Mix 0% = dry signal'); }
// 11. fuzz: Randomize all, play every slice, release: never NaN, never stuck, never loud
{ const r = rig(DIST, { slices: 16, fill: noiseFill(), ch: 2 }); let bad = 0, stuck = 0, peak = 0; const v = r.voices[0];
  for (let round = 0; round < 12; round++) { r.brain.randomizeall(); r.brain.select(1 + round % 16);
    for (const nm of ['acurve', 'dcurve', 'rcurve']) for (const t of [0, 1, 2]) { r.brain.envtarget(t); r.brain.eset(nm, Math.round(rand() * 200 - 100)); }
    for (let s = 0; s < 16; s++) { v.noteOn(s, 100); const a = r.run(ms(r, 40)); v.noteOff(s); const b = r.run(ms(r, 30));
      if (!finite(a.L) || !finite(a.R) || !finite(b.L) || !finite(b.R)) bad++; peak = Math.max(peak, ...a.L.map(Math.abs), ...b.R.map(Math.abs)); } }
  ok(bad === 0, 'fuzz (12 x Randomize all x 16 slices, stereo): no NaN/Inf'); ok(peak < 8, 'fuzz: peak level stays sane (' + peak.toFixed(2) + ')');
  // every voice must end after note-off + longest release when Gate is on
  r.brain.randomizeall(); for (let s = 0; s < 16; s++) { r.brain.select(s + 1); r.brain.p('gate', 1); r.brain.envtarget(0); r.brain.eset('release', 50); v.noteOn(s, 100); r.run(ms(r, 30)); v.noteOff(s); const o = r.run(ms(r, 80)); if (o.A[o.A.length - 1] > 0.5) stuck++; }
  ok(stuck === 0, 'fuzz: with Gate on every voice is free 80 ms after note-off (Release 50 ms)'); }
// 12. FM must not shift the pitch: the average playback speed stays 1, so a one-shot slice still lasts its own length
{ const res = [];
  for (let wv = 0; wv < 4; wv++) for (const amt of [30, 100]) { const r = rig(DIST, { frames: 44100 }); const len = 44100 / 4;
    r.brain.p('gate', 0); r.brain.p('fmwave', wv); r.brain.p('fmamt', amt); r.voices[0].noteOn(0, 127);
    const o = r.run(len * 2); res.push([['Sine', 'Tri', 'Saw', 'Square'][wv] + ' ' + amt + '%', o.A.findIndex(x => x < 0.5) / len]); }
  const worst = res.reduce((a, b) => Math.abs(b[1] - 1) > Math.abs(a[1] - 1) ? b : a);
  ok(Math.abs(worst[1] - 1) < 0.01, 'FM keeps the average speed/pitch (worst: ' + worst[0] + ' plays ' + ((1 / worst[1] - 1) * 100).toFixed(1) + '% fast)');
  console.log('   speed with FM:', res.map(x => x[0] + ' x' + (1 / x[1]).toFixed(3)).join(', ')); }
// 13. FM in Stretch mode: must sound like FM in normal mode, not noise. Measure how much of the output is
//     "jumps" (sample-to-sample steps far larger than a sine at these rates can make).
{ const jumps = (algo, amt) => { const r = rig(DIST, { frames: 44100 }); r.brain.p('algo', algo); r.brain.p('gate', 0); r.brain.p('fmamt', amt); r.brain.p('fmpitch', 12);
    r.voices[0].noteOn(0, 127); const o = r.run(9000); let n = 0; for (let i = 500; i < 9000; i++) if (Math.abs(o.L[i] - o.L[i - 1]) > 0.25) n++; return n; };
  const dry = jumps(1, 0), norm = jumps(0, 60), str = jumps(1, 60);
  ok(str <= norm + 5, 'FM in Stretch mode is as clean as in normal mode (big jumps: stretch ' + str + ', normal ' + norm + ', stretch without FM ' + dry + ')'); }
// 14. FM Noise wave: audible, different from Sine, finite, bounded, keeps the average speed, works in Stretch
{ const play = (wv, algo) => { const r = rig(DIST, { frames: 44100 * 4, slices: 1 }); r.brain.p('gate', 0); r.brain.p('algo', algo); r.brain.p('fmwave', wv); r.brain.p('fmamt', 60); r.brain.p('fmpitch', 24);
    r.voices[0].noteOn(0, 127); const o = r.run(44100 * 5); return { o, end: o.A.findIndex(x => x < 0.5) / (44100 * 4) }; };
  const n = play(4, 0), s = play(0, 0); let d = 0; for (let i = 0; i < 20000; i++) d = Math.max(d, Math.abs(n.o.L[i] - s.o.L[i]));
  ok(finite(n.o.L) && Math.max(...n.o.L.subarray(0, 40000).map(Math.abs)) <= 0.51 && d > 0.1, 'FM Noise wave: finite, bounded, sounds different from Sine');
  ok(Math.abs(n.end - 1) < 0.03, 'FM Noise keeps the average speed/pitch (x' + (1 / n.end).toFixed(3) + ')');
  const g = play(4, 1); ok(finite(g.o.L) && rms(g.o.L.subarray(2000, 40000)) > 0.1, 'FM Noise works in Stretch mode'); }
// 15. Velocity knob: 100% = level follows velocity, 0% = always full, 50% = halfway
{ const lvl = (sens, vel) => { const r = rig(DIST, { fill: () => 1 }); r.brain.g('vel', sens); r.voices[0].noteOn(0, vel); const o = r.run(ms(r, 30)); return o.L[o.L.length - 1]; };
  const a = lvl(100, 64), b = lvl(0, 64), c = lvl(50, 64), d = lvl(100, 127), e = lvl(0, 1);
  ok(Math.abs(a - 64 / 127) < 1e-3 && Math.abs(d - 1) < 1e-3, 'Velocity 100%: level follows velocity (vel 64 -> ' + a.toFixed(2) + ')');
  ok(Math.abs(b - 1) < 1e-3 && Math.abs(e - 1) < 1e-3, 'Velocity 0%: every note at full level');
  ok(Math.abs(c - (0.5 + 0.5 * 64 / 127)) < 1e-3, 'Velocity 50%: halfway (vel 64 -> ' + c.toFixed(2) + ')'); }
// 16. the very first note a voice ever gets must sound (the device idles first, like in Live)
{ const r = rig(DIST, { voices: 8 }); r.brain.g('mono', 0); r.run(ms(r, 50)); let silent = 0;
  for (let v = 0; v < 8; v++) { r.voices[v].noteOn(v % 4, 100); const o = r.run(ms(r, 20)); if (rms(o.L) < 0.01) silent++; r.voices[v].noteOff(v % 4); r.run(ms(r, 100)); }
  ok(silent === 0, 'first note on each of the 8 voices sounds (' + silent + ' silent)'); }
// 17. Filter keytrack: the cutoff follows the slice's Pitch
{ const level = (key, pitch) => { const r = rig(DIST, { fill: noiseFill() }); r.brain.p('ftype', 1); r.brain.p('cutoff', 400); r.brain.p('fkey', key); r.brain.p('pitch', pitch);
    r.voices[0].noteOn(0, 127); const o = r.run(ms(r, 200)); return rms(o.L.subarray(ms(r, 30))); };
  const base = level(0, 0), up0 = level(0, 24), up100 = level(100, 24), dn100 = level(100, -24), same = level(100, 0);
  ok(Math.abs(same - base) < 1e-9, 'Keytrack does nothing at Pitch 0');
  const dn0 = level(0, -24);
  // a repitched slice moves all its content up or down; with Keytrack 100% the cutoff moves with it, so the
  // same share of the sound gets through as at Pitch 0. Without Keytrack the share changes a lot.
  ok(Math.abs(dn100 / base - 1) < 0.1 && dn0 / base > 1.5, 'Keytrack 100%: a slice pitched down 2 octaves keeps its tone (level x' + (dn100 / base).toFixed(2) + ' of Pitch 0; without Keytrack x' + (dn0 / base).toFixed(2) + ')');
  ok(up100 > up0 * 1.3, 'Keytrack 100%: pitching up opens the filter with it (x' + (up100 / up0).toFixed(2) + ' the level without Keytrack)');
  const r = rig(DIST, { fill: noiseFill() }); r.brain.p('fkey', 100); r.brain.p('pitch', 12); r.voices[0].noteOn(0, 127); const o = r.run(ms(r, 60));
  ok(finite(o.L) && rms(o.L.subarray(ms(r, 10))) > 0.2, 'default DJ filter (centre = off) stays off with Keytrack on'); }
// 18. bipolar keytrack + the live cutoff the voices report for the filter display
{ const rep = (set) => { const r = rig(DIST, { fill: noiseFill() }); set(r.brain); r.voices[0].noteOn(0, 127); r.run(ms(r, 50)); return r.B.play.data[2][0]; };
  const lp = b => { b.p('ftype', 1); b.p('cutoff', 400); };
  ok(Math.abs(rep(lp) - 400) < 1, 'no keytrack, no envelope: the voice reports the knob cutoff (' + rep(lp).toFixed(0) + ' Hz)');
  ok(Math.abs(rep(b => { lp(b); b.p('fkey', 100); b.p('pitch', 12); }) - 800) < 2, 'Keytrack +100%, Pitch +12: reports 800 Hz');
  ok(Math.abs(rep(b => { lp(b); b.p('fkey', -100); b.p('pitch', 12); }) - 200) < 1, 'Keytrack -100%, Pitch +12: reports 200 Hz (bipolar)');
  ok(Math.abs(rep(b => { lp(b); b.p('fkey', 50); b.p('pitch', -24); }) - 200) < 1, 'Keytrack +50%, Pitch -24: reports 200 Hz');
  const env = rep(b => { lp(b); b.p('famt', 50); b.envtarget(1); b.eset('attack', 1); b.eset('decay', 5000); b.eset('sustain', 1); });
  ok(env > 2500 && env < 3300, 'filter envelope +50% at its peak: reports about 3 octaves up (' + env.toFixed(0) + ' Hz)');
  const dj = rep(b => { b.p('fkey', 100); b.p('pitch', 12); }); ok(Math.abs(dj - 632.46) < 1, 'DJ in the centre: reports the centre (still off)');
  const djl = rep(b => { b.p('cutoff', 200); }), djk = rep(b => { b.p('cutoff', 200); b.p('fkey', 100); b.p('pitch', 12); });
  ok(Math.abs(djl - 200) < 1 && djk > djl * 1.2 && djk < 632, 'DJ low-pass side: reports the knob position, and Keytrack moves it (' + djl.toFixed(0) + ' -> ' + djk.toFixed(0) + ')');
  const r = rig(DIST); r.voices[0].noteOn(0, 127); r.run(100); r.voices[0].noteOff(0); r.run(ms(r, 200)); ok(r.B.play.data[2][0] === 0, 'idle voice reports nothing'); }
// 19. Keytrack follows the key that is played (counted from Root), plus the slice's Pitch
{ const rep = (slice, set) => { const r = rig(DIST, { fill: noiseFill(), slices: 16 }); r.brain.globalmode(1); r.brain.p('ftype', 1); r.brain.p('cutoff', 400); set(r.brain);
    r.voices[0].noteOn(slice, 127); r.run(ms(r, 30)); return r.B.play.data[2][0]; };
  const k100 = b => b.p('fkey', 100);
  ok(Math.abs(rep(0, k100) - 400) < 1, 'Keytrack +100%: the Root key leaves the cutoff where the knob is');
  ok(Math.abs(rep(12, k100) - 800) < 2, '  the key an octave above Root doubles it (' + rep(12, k100).toFixed(0) + ' Hz)');
  ok(Math.abs(rep(7, k100) - 400 * Math.pow(2, 7 / 12)) < 2, '  seven keys up: up a fifth (' + rep(7, k100).toFixed(0) + ' Hz)');
  ok(Math.abs(rep(12, b => b.p('fkey', -100)) - 200) < 1, 'Keytrack -100%: an octave above Root halves it');
  ok(Math.abs(rep(12, b => b.p('fkey', 0)) - 400) < 1, 'Keytrack 0%: every key the same');
  ok(Math.abs(rep(12, b => { b.p('fkey', 100); b.p('pitch', -12); }) - 400) < 1, 'key offset and slice Pitch add up (+12 keys, Pitch -12 = no shift)');
  ok(Math.abs(rep(12, b => b.p('fkey', 200)) - 1600) < 4 && Math.abs(rep(12, b => b.p('fkey', -200)) - 100) < 1, 'Keytrack +-200%: an octave of keys moves the cutoff two octaves (' + rep(12, b => b.p('fkey', 200)).toFixed(0) + ' / ' + rep(12, b => b.p('fkey', -200)).toFixed(0) + ' Hz)');
  ok(Math.abs(rep(12, b => b.p('fkey', 300)) - 3200) < 8 && Math.abs(rep(12, b => b.p('fkey', -300)) - 50) < 1, 'Keytrack +-300%: an octave of keys moves the cutoff three octaves (' + rep(12, b => b.p('fkey', 300)).toFixed(0) + ' / ' + rep(12, b => b.p('fkey', -300)).toFixed(0) + ' Hz)');
  const custom = rep(5, b => { b.p('fkey', 100); b.globalmode(0); b.select(6); b.p('note', 36 + 24); });
  ok(Math.abs(custom - 1600) < 4, 'a slice mapped to its own note tracks that note (2 octaves above Root: ' + custom.toFixed(0) + ' Hz)'); }
