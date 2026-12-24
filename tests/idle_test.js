// Idle voices skip their per-sample work. This must not change the sound: the same notes through the voice code
// with and without the skip must give the same output, sample for sample. Usage: node idle_test.js <dist> [<reference dist>]
// Without a reference it only checks what an idle voice does.
const fs = require('fs'); const rig = require(__dirname + '/rig.js'); const g = require(__dirname + '/gensim.js');
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const DIST = process.argv[2] || 'dist', REF = process.argv[3]; const SR = 44100;
function run(dist, cfg, gap) { const r = rig(dist, { frames: SR * 2, slices: 4, voices: 1, fill: i => Math.sin(i * 0.03) * 0.4 + ((i * 7919) % 101) / 505 - 0.1 });
  r.brain.samplebpm(120); r.brain.bpmlink(0); r.brain.tempo(100); r.brain.globalmode(1); for (const k in cfg) r.brain.p(k, cfg[k]);
  const L = [], A = []; const push = o => { for (let i = 0; i < o.L.length; i++) { L.push(o.L[i]); A.push(o.A[i]); } };
  r.voices[0].noteOn(0, 100); push(r.run(6000)); r.voices[0].noteOff(0); push(r.run(gap)); r.voices[0].noteOn(1, 90); push(r.run(6000)); r.voices[0].noteOff(1); push(r.run(8000)); return { L, A }; }
const base = { gate: 1, mode: 0, ftype: 0, drive: 0, fmamt: 0, algo: 0 };
const cases = { 'plain': {}, 'Beats': { algo: 1 }, 'Texture': { algo: 2 }, 'Re-Pitch': { algo: 3 }, 'Complex': { algo: 4 }, 'LP': { ftype: 1, cutoff: 900, res: 40 }, 'HP': { ftype: 2, cutoff: 900 }, 'BP': { ftype: 3, cutoff: 900 }, 'Comb': { ftype: 4, cutoff: 900, res: 60 }, 'Formant': { ftype: 5, cutoff: 900 }, 'DJ': { ftype: 6, cutoff: 30 },
  'filter envelope': { ftype: 1, cutoff: 500, famt: 60 }, 'distortion': { drive: 50 }, 'FM sine': { fmamt: 40 }, 'FM noise': { fmamt: 40, fmwave: 4 }, 'pitch envelope': { pamt: 12 }, 'pan': { pan: 30 }, 'gain': { gain: -6 }, 'Thru': { mode: 2 }, 'Loop': { mode: 1 }, 'gate off': { gate: 0 } };
if (REF) { // 1. two notes a second apart, one feature at a time: same output as before, sample for sample
  let worst = 0, differ = []; for (const name in cases) { const cfg = Object.assign({}, base, cases[name]); const a = run(DIST, cfg, SR), b = run(REF, cfg, SR); let w = 0; for (let i = 0; i < a.L.length; i++) w = Math.max(w, Math.abs(a.L[i] - b.L[i])); if (w > 1e-9) differ.push(name + ' ' + w.toExponential(1)); worst = Math.max(worst, w); }
  ok(differ.length === 0, Object.keys(cases).length + ' features (every warp mode, filter type, distortion, FM, envelopes, play modes), two notes with a second of silence between: output identical to the build before the change' + (differ.length ? ' EXCEPT ' + differ.join(', ') : ' (largest difference ' + worst.toExponential(1) + ')'));
  // 2. the one intended difference: after a slice has ended, the old build let filter/distortion leftovers through for a few samples
  const cfg = Object.assign({}, base, { ftype: 2, cutoff: 3000, drive: 33, algo: 3, mode: 0, gate: 0 }); const a = run(DIST, cfg, SR * 3), b = run(REF, cfg, SR * 3); let leakOld = 0, leakNew = 0, playing = 0;
  for (let i = 0; i < a.L.length; i++) { if (a.A[i] < 0.5) { leakNew = Math.max(leakNew, Math.abs(a.L[i])); leakOld = Math.max(leakOld, Math.abs(b.L[i])); } else playing = Math.max(playing, Math.abs(a.L[i] - b.L[i])); }
  ok(leakNew === 0 && playing < 1e-9, 'while the voice plays: identical. Once the slice has ended: exactly silent now (the old build still put out up to ' + leakOld.toFixed(3) + ' for a few samples: a small click at the end of some filtered / distorted slices)'); }
// what an idle voice does now
{ const code = g.loadCode(DIST + '/simplest.voice.maxpat'); const i0 = code.indexOf('if (active > 0.5) {\n// ---------- per-slice parameters');
  ok(i0 > 0, 'the per-sample work sits inside "if (active > 0.5)"');
  const strip = s => s.split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n'); const before = strip(code.slice(0, i0)), all = strip(code);
  const count = s => (s.match(/\bpeek\s*\(/g) || []).length; const topPeeks = (() => { let depth = 0, n = 0; for (const l of before.split('\n')) { if (depth === 0) n += count(l); depth += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length; } return n; })();
  ok(topPeeks <= 4, 'an idle voice reads ' + topPeeks + ' values from the parameter buffer per sample (a sounding voice: about ' + (count(all) - count(before) + topPeeks) + ' read statements in the code)');
  const r = rig(DIST, { frames: SR, slices: 4, voices: 2, fill: i => Math.sin(i * 0.05) * 0.5 }); r.brain.p('gate', 1); r.brain.p('mode', 0);
  let o = r.run(2000); ok(o.L.every(x => x === 0) && r.B.play.data[0][0] === -1 && r.B.play.data[0][1] === -1, 'idle voices are silent and report "not playing" to the displays');
  r.voices[0].noteOn(0, 100); o = r.run(3000); const pk = Math.max(...o.L.map(Math.abs)); ok(pk > 0.05 && r.B.play.data[0][0] >= 0 && r.B.play.data[0][1] === -1, 'a note wakes its voice on the very first sample (peak ' + pk.toFixed(2) + '); the other voice stays idle');
  ok(Math.abs(o.L[0]) + Math.abs(o.L[1]) + Math.abs(o.L[2]) >= 0 && o.A[0] > 0.5, 'the voice is active from sample 0 of the note');
  r.voices[0].noteOn(0, 0); o = r.run(SR); ok(o.L.slice(-2000).every(x => x === 0) && r.B.play.data[0][0] === -1 && r.B.play.data[2][0] === 0, 'after release it falls silent, reports idle and clears its live-cutoff readout');
  r.voices[0].noteOn(1, 100); o = r.run(3000); ok(Math.max(...o.L.map(Math.abs)) > 0.05, 'and plays again on the next note'); }
