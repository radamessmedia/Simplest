// Controls as Live parameters: load guard, change-only writes, display-only settings as parameters
const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const sets = r => r.out.filter(o => o[0] === 0).map(o => o[1]);
{ // set reopening: Live hands back the knobs' stored values before the device is armed
  const r0 = rig(DIST); r0.brain.select(1); r0.brain.p('pitch', 3); r0.brain.select(4); r0.brain.p('pitch', -7); const saved = r0.brain.getvalueof();
  const r = rig(DIST, { noinit: true }); r.brain.setvalueof(...saved); r.brain.init('S', 'SL', 'PR'); const P = r.B.prm.data[0], NP = r.brain.NP;
  r.brain.p('pitch', -7); r.brain.p('gain', -20); r.brain.kset('attack', 500);          // stored knob values replayed by Live (slice 4's)
  r.brain.randomizeall(); r.brain.paste();
  ok(P[0] === 3 && P[5] === 0 && P[3 * NP] === -7, 'before "arm": replayed knob values and buttons change nothing (slice 1 keeps pitch +3)');
  r.out.length = 0; r.brain.arm(); ok(r.out.some(o => o[0] === 0 && o[1] === 'pitch' && o[2] === 3), '"arm": the knobs are set to the selected slice\'s real values');
  r.brain.p('pitch', 5); ok(P[0] === 5, 'after "arm": edits count'); }
{ const r = rig(DIST, { slices: 8 }); r.brain.select(2); r.out.length = 0; r.brain.select(3);
  ok(sets(r).filter(n => n !== 'slice' && n !== 'note').length === 0, 'selecting a slice with the same settings writes no knob (only the slice number and note)');
  r.brain.p('pitch', 7); r.out.length = 0; r.brain.select(4); ok(sets(r).filter(n => !['slice', 'note'].includes(n)).join() === 'pitch', 'selecting a slice that differs in Pitch writes only the Pitch knob');
  r.brain.select(3); r.out.length = 0; r.brain.p('pitch', 9); ok(sets(r).length === 0, 'turning a knob never writes that knob back');
  r.out.length = 0; r.brain.kset('attack', 250); r.brain.ksetpct('sustain', 33.33); ok(!sets(r).includes('eatt') && !sets(r).includes('esus'), 'turning an envelope knob never writes that knob back (no rounding echo)');
  r.out.length = 0; r.brain.eset('attack', 120); ok(sets(r).includes('eatt'), 'dragging the envelope display does move its knob');
  r.out.length = 0; r.brain.pset('fmamt', 40); ok(sets(r).includes('fmamt'), 'dragging a display does move its knob');
  // Global mode + automation: the knob value is the same on every slice, so selection changes write nothing
  r.brain.globalmode(1); r.brain.p('gain', -9); r.out.length = 0; r.brain.select(6); r.brain.select(1);
  ok(!sets(r).includes('gain'), 'Global mode: changing selection does not touch a globally set knob (automation is left alone)'); }
{ // display-only settings as parameters
  const r = rig(DIST), P = r.B.prm.data[0], ix = n => r.brain.NAMES.indexOf(n);
  r.out.length = 0; r.brain.p('cutoff', 800); r.brain.p('res', 55); r.brain.p('ftype', 1); r.brain.p('mode', 1);
  ok(P[ix('cutoff')] === 20000 && P[ix('res')] === 55 && P[ix('ftype')] === 1 && P[ix('mode')] === 1, 'Filter Type / Res / Play Mode parameters reach the slice');
  ok(r.out.some(o => o[0] === 4 && o[1] === 'filter') && r.out.some(o => o[0] === 6 && o[1] === 'modestate' && o[2] === 1), '  and the filter display and mode icons follow');
  r.brain.p('cutoff', 800); ok(P[ix('cutoff')] === 800, 'Filter Freq parameter sets the cutoff');
  r.out.length = 0; r.brain.pset('cutoff', 1200); ok(r.out.some(o => o[0] === 0 && o[1] === 'cutoff' && o[2] === 1200), 'dragging the filter display updates the Filter Freq parameter'); }
