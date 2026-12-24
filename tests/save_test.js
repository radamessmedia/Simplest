// Saving: Live is told that the device's state changed once, shortly after the last change, not on every
// step of a knob (each telling makes Live fetch and store the whole state on its interface thread).
const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const r = rig(DIST, { frames: 44100, slices: 8, keepDefaults: true, keepGlobal: true }); const api = r;
ok(!!api, '(test) rig exposes its timers');
const save = () => api.tasks.filter(t => t.ms === 250); const fireDue = () => { let n = 0; for (const t of api.tasks) if (t.due) { t.fire(); n++; } return n; };
fireDue(); api.notified = 0;
for (let i = 0; i < 300; i++) r.brain.p('cutoff', 200 + i * 10);            // a knob dragged, or automated: 300 steps
ok(api.notified === 0, '300 steps of a knob: Live is not told during the movement (before: 300 times)');
ok(save().length === 1 && save()[0].due && save()[0].ms === 250, 'one save is waiting, 250 ms after the last step');
const len = r.brain.getvalueof().length; fireDue();
ok(api.notified === 1, 'when the knob stops, Live is told once (the saved state is ' + len + ' numbers in Global mode after one knob)');
const sv = r.brain.getvalueof(); const x = rig(DIST, { noinit: true }); x.brain.setvalueof(...sv); x.brain.init('S', 'SL', 'PR');
ok(Math.abs(x.B.prm.data[0][7] - 3190) < 1e-6 && Math.abs(x.B.prm.data[0][5 * x.brain.NP + 7] - 3190) < 1e-6, 'and what is saved is the final value (cutoff 3190 on every slice)');
api.notified = 0; r.brain.globalmode(0); r.brain.select(3); r.brain.p('pitch', 5); r.brain.lock && 0; r.brain.copy && r.brain.copy(); fireDue();
ok(api.notified === 1, 'other edits (select, pitch, copy) in quick succession: still one telling');
api.notified = 0; fireDue(); ok(api.notified === 0, 'nothing changed: nothing is sent');
