// Complex mode's Formant knob, measured on a synthetic "sung vowel": a 110 Hz pulse train through two
// resonances (700 Hz and 1150 Hz). Pitching it must move the note; with Formant up, the resonances must stay.
// Usage: node formant_test.js <dist> [<older dist to compare Formant 0% against>]
const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist', REF = process.argv[3]; const SR = 44100;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
function vowel(f0, k) { k = k || 1; const N = SR * 2, x = new Float64Array(N); const res = (f, bw) => { const r = Math.exp(-Math.PI * bw / SR), a1 = 2 * r * Math.cos(2 * Math.PI * f / SR), a2 = -r * r; let y1 = 0, y2 = 0; return v => { const y = v + a1 * y1 + a2 * y2; y2 = y1; y1 = y; return y; }; };
  const r1 = res(700 * k, 90 * k), r2 = res(1150 * k, 110 * k); let ph = 0, pk = 0; for (let i = 0; i < N; i++) { ph += f0 / SR; let p = 0; if (ph >= 1) { ph -= 1; p = 1; } x[i] = r1(p) + 0.7 * r2(p); pk = Math.max(pk, Math.abs(x[i])); } for (let i = 0; i < N; i++) x[i] *= 0.5 / pk; return x; }
const SRC = vowel(110);
function play(dist, set, tempo, src) { const s = src || SRC; const r = rig(dist, { frames: s.length, slices: 1, fill: i => s[i] }); r.brain.samplebpm(120); r.brain.bpmlink(0); r.brain.tempo(tempo || 120); r.brain.globalmode(1);
  r.brain.p('gate', 0); r.brain.p('mode', 0); r.brain.p('ftype', 0); r.brain.p('algo', 4); for (const k in set) r.brain.p(k, set[k]); r.voices[0].noteOn(0, 127); const o = r.run(SR * (tempo && tempo < 100 ? 5 : 3)); const end = o.A.findIndex(a => a < 0.5); return { L: o.L, end: end < 0 ? o.L.length : end }; }
// What each setting SHOULD give is known exactly here: the same vowel sung at the new note, with its resonances
// moved by (pitch ratio)^(1 - Formant). The output's energy centre is compared with that ideal's.
const ideal = (semis, formant) => centre(vowel(110 * Math.pow(2, semis / 12), Math.pow(2, semis / 12 * (1 - formant))), 20000);
// pitch: the lag (40 - 800 Hz) at which a steady stretch of the output best matches itself
function pitchOf(x, from) { const n = 4096, lo = Math.floor(SR / 800), hi = Math.floor(SR / 60); let best = 0, bv = -1; const e0 = (() => { let e = 0; for (let i = 0; i < n; i++) e += x[from + i] * x[from + i]; return e; })();
  const ac = []; for (let lag = lo; lag <= hi; lag++) { let c = 0, e1 = 0; for (let i = 0; i < n; i++) { c += x[from + i] * x[from + i + lag]; e1 += x[from + i + lag] * x[from + i + lag]; } ac[lag] = c / Math.sqrt(e0 * e1 + 1e-12); if (ac[lag] > bv) bv = ac[lag]; }
  for (let lag = lo + 1; lag < hi; lag++) if (ac[lag] > 0.9 * bv && ac[lag] >= ac[lag - 1] && ac[lag] >= ac[lag + 1]) { best = lag; break; } return SR / best; }
// where the energy sits between 300 and 2500 Hz (moves with the formants, not with the note)
function centre(x, from) { const n = 16384; let num = 0, den = 0; for (let f = 300; f <= 2500; f += 10) { let re = 0, im = 0; const w = 2 * Math.PI * f / SR; for (let i = 0; i < n; i += 2) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); re += x[from + i] * h * Math.cos(w * i); im -= x[from + i] * h * Math.sin(w * i); } const p = re * re + im * im; num += f * p; den += p; } return num / den; }
const rms = (x, a, b) => { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return Math.sqrt(e / (b - a)); };
const at = 20000, c0 = centre(SRC, at), f0 = pitchOf(SRC, at);
ok(Math.abs(f0 - 110) < 1.5 && c0 > 600 && c0 < 1100, '(source) the test vowel: note ' + f0.toFixed(1) + ' Hz, energy centred at ' + c0.toFixed(0) + ' Hz');
const st = n => Math.pow(2, n / 12); const rows = [];
for (const semis of [7, 12, -5]) { const plain = play(DIST, { pitch: semis, formant: 0 }), kept = play(DIST, { pitch: semis, formant: 100 }), half = play(DIST, { pitch: semis, formant: 50 });
  const want = 110 * st(semis), fp = pitchOf(plain.L, at), fk = pitchOf(kept.L, at), fh = pitchOf(half.L, at), cp = centre(plain.L, at), ck = centre(kept.L, at), ch = centre(half.L, at);
  const sign = semis > 0 ? '+' : ''; const tag = 'Pitch ' + sign + semis + ' st: ';
  ok(Math.abs(fk / want - 1) < 0.02 && Math.abs(fh / want - 1) < 0.02 && Math.abs(fp / want - 1) < 0.02, tag + 'the note is right at every setting (want ' + want.toFixed(1) + ' Hz; Formant 0% ' + fp.toFixed(1) + ', 50% ' + fh.toFixed(1) + ', 100% ' + fk.toFixed(1) + ')');
  const ik = ideal(semis, 1), ih = ideal(semis, 0.5), ip = ideal(semis, 0);
  ok(Math.abs(ck / ik - 1) < 0.05, tag + 'Formant 100% keeps the vowel where it was (energy centre ' + ck.toFixed(0) + ' Hz; the same vowel really sung at that note: ' + ik.toFixed(0) + ' Hz; source ' + c0.toFixed(0) + ')');
  ok(Math.abs(cp / ip - 1) < 0.08, tag + 'Formant 0% lets it move with the pitch as before (' + cp.toFixed(0) + ' Hz; a fully shifted vowel: ' + ip.toFixed(0) + ' Hz)');
  ok(Math.abs(ch / ih - 1) < 0.06, tag + 'Formant 50% moves it half way (' + ch.toFixed(0) + ' Hz; ideal ' + ih.toFixed(0) + ' Hz)');
  const lv = rms(kept.L, 10000, 60000) / rms(plain.L, 10000, 60000); ok(lv > 0.4 && lv < 2.2 && kept.L.every(v => v === v && Math.abs(v) < 4), tag + 'level stays in range (' + (20 * Math.log10(lv)).toFixed(1) + ' dB against Formant 0%), no bad values');
  ok(Math.abs(kept.end - plain.end) < 64 && Math.abs(kept.end - SR * 2) < 400, tag + 'the slice keeps its length (' + (kept.end / SR).toFixed(3) + ' s)'); }
// with the tempo: half tempo = twice as long, note and vowel unchanged
{ const k = play(DIST, { pitch: 7, formant: 100 }, 60); const fk = pitchOf(k.L, 60000), ck = centre(k.L, 60000); ok(Math.abs(k.end - SR * 4) < 800 && Math.abs(fk / (110 * st(7)) - 1) < 0.02 && Math.abs(ck / ideal(7, 1) - 1) < 0.05, 'at half tempo with Formant 100%: twice as long (' + (k.end / SR).toFixed(2) + ' s), note ' + fk.toFixed(1) + ' Hz, vowel at ' + ck.toFixed(0) + ' Hz'); }
// no pitch change: Formant 100% should be close to transparent
{ const k = play(DIST, { pitch: 0, formant: 100 }); const fk = pitchOf(k.L, at), ck = centre(k.L, at), lv = rms(k.L, 10000, 60000) / rms(SRC, 10000, 60000); ok(Math.abs(fk - 110) < 1.5 && Math.abs(ck / c0 - 1) < 0.05 && lv > 0.7 && lv < 1.4, 'no pitch change, Formant 100%: note ' + fk.toFixed(1) + ' Hz, vowel at ' + ck.toFixed(0) + ' Hz, level ' + (20 * Math.log10(lv)).toFixed(1) + ' dB against the source'); }
// material it is not made for (noise bursts like a drum loop), reverse and freeze: must stay well behaved
{ let z = 7; const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 2147483648 - 1; }; const drums = new Float64Array(SR * 2); for (let i = 0; i < drums.length; i++) { const t = (i % 11025) / SR; drums[i] = rnd() * Math.exp(-t * 30) * 0.6; }
  let good = true, worst = 0; for (const set of [{ pitch: 5, formant: 100 }, { pitch: -7, formant: 60 }, { pitch: 12, formant: 100, speed: -100 }, { pitch: 3, formant: 100, speed: 0, mode: 1 }, { pitch: 24, formant: 100 }, { pitch: -24, formant: 100 }, { pitch: 7, formant: 100, mode: 1 }, { pitch: 7, formant: 100, fmamt: 40 }]) { const o = play(DIST, set, 90, drums); for (const v of o.L) { if (!(v === v)) good = false; worst = Math.max(worst, Math.abs(v)); } }
  ok(good && worst < 3, 'drum-like noise, reverse, freeze, loop, FM and +-24 st with Formant on: no bad values, peak ' + worst.toFixed(2) + ' (source peak 0.60)'); }
// Formant 0% must be the Complex mode people already have
if (REF) { let worst = 0; for (const set of [{ pitch: 7 }, { pitch: -5, grain: 120 }, { pitch: 0, speed: -100 }]) { const a = play(DIST, Object.assign({ formant: 0 }, set), 100), b = play(REF, set, 100); for (let i = 0; i < a.L.length; i++) worst = Math.max(worst, Math.abs(a.L[i] - b.L[i])); }
  ok(worst < 1e-9, 'Formant 0%: Complex sounds exactly as in the previous build (largest difference ' + worst.toExponential(1) + ')'); }
// the knob
{ const r = rig(DIST, { frames: SR, slices: 4, keepDefaults: true }); const vis = {}; const see = () => { for (const o of r.out) if (o[0] === 7 && (o[2] === 'show' || o[2] === 'hide')) vis[o[3]] = o[2] === 'show'; };
  r.brain.globalmode(0); r.brain.select(1); see(); const tex = vis.GFormant === true; r.brain.p('algo', 4); see(); const cx = vis.GFormant && vis.FormantL && !vis.GSpray && !vis.SprayL && vis.GGrain && vis.GSpeed; r.brain.p('algo', 1); see();
  ok(!tex && cx && !vis.GFormant && !vis.FormantL, 'the Formant knob shows only in Complex, in Spray\'s place');
  r.brain.p('algo', 4); r.brain.p('formant', 80); const NP = r.brain.NP; ok(NP === 52 && r.B.prm.data[0][51] === 80 && r.B.prm.data[0][NP + 51] === 0, 'it is per slice (slice 1 = 80%, slice 2 = 0%)');
  const sv = r.brain.getvalueof(); const x = rig(DIST, { noinit: true }); x.brain.setvalueof(...sv); x.brain.init('S', 'SL', 'PR'); ok(x.B.prm.data[0][51] === 80, 'and saved with the set');
  const old = rig(DIST, { noinit: true }); old.brain.setvalueof(12, 1, 3, 2, 4, 0, 0, 0, 0, 2, 1, 0, 0); old.brain.init('S', 'SL', 'PR'); ok(old.B.prm.data[0][3 * NP + 2] === 4 && old.B.prm.data[0][3 * NP + 51] === 0, 'older sets open with Formant at 0% (their Complex slices sound as before)'); }
