// Envelope display wired to the real brain, the way Max wires them: every message the display sends is
// answered at once by the brain, and the answer goes straight back into the display.
const fs = require('fs'); const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const mg = { size: [220, 102], init() {}, redraw() {}, set_source_rgba() {}, rectangle() {}, fill() {}, move_to() {}, line_to() {}, close_path() {}, stroke() {},
  set_line_width() {}, ellipse() {}, select_font_face() {}, set_font_size() {}, text_measure: () => [20, 8], show_text() {}, rectangle_rounded() {}, arc() {} };
const r = rig(DIST);
const E = new Function('mgraphics', 'outlet', 'jsarguments', fs.readFileSync(DIST + '/simplest_env.js', 'utf8') +
  ';return {env,lockstate,points,paint,onclick,ondrag,onidle,onidleout,ondblclick,get hoverK(){return hoverK},get hoverSeg(){return hoverSeg},get S(){return S},get D(){return D}}')(
  mg, (o, name, ...a) => r.brain[name](...a), []);
r.hook = m => { if (m[0] === 5) E[m[1]](...m.slice(2)); };          // brain outlet 5 -> display
const P = name => r.B.prm.data[0][r.brain.NAMES.indexOf(name)];
r.brain.envtarget(0); let p = E.points(220, 102);
ok(P('sustain') === 1, 'starts with Sustain 100%');
// decay point: left/right = Decay, up/down = Sustain
E.onclick(p.xd, p.ys, 1, 0, 0, 0, 0); E.ondrag(p.xd + 10, p.ys + 39, 1); E.ondrag(p.xd + 10, p.ys + 39, 0);
ok(Math.abs(P('sustain') - 0.5) < 0.01, 'dragging the decay point down sets Sustain (' + Math.round(P('sustain') * 100) + '%)');
ok(P('decay') > 300, 'the same drag moved right also lengthens Decay (' + Math.round(P('decay')) + ' ms)');
// new sustain point (end of the sustain line): up/down = Sustain only
p = E.points(220, 102); const d0 = P('decay'), r0 = P('release');
E.onidle(p.xs, p.ys, 0, 0, 0, 0, 0); ok(E.hoverK === 's', 'hovering the sustain end point lights it up');
E.onclick(p.xs, p.ys, 1, 0, 0, 0, 0); E.ondrag(p.xs + 30, p.ys - 20, 1); E.ondrag(p.xs + 30, p.ys - 20, 0);
ok(Math.abs(P('sustain') - 0.756) < 0.01 && P('decay') === d0 && P('release') === r0, 'dragging it sets Sustain only (' + Math.round(P('sustain') * 100) + '%)');
// the sustain line itself
p = E.points(220, 102); const mx = (p.xd + p.xs) / 2;
E.onidle(mx, p.ys + 20, 0, 0, 0, 0, 0); ok(E.hoverK === 's', 'hovering under the sustain line lights up the sustain part');
E.onclick(mx, p.ys + 20, 1, 0, 0, 0, 0); E.ondrag(mx, p.ys + 40, 1); E.ondrag(mx, p.ys + 40, 0);
ok(Math.abs(P('sustain') - 0.5) < 0.02, 'dragging the sustain area sets Sustain (' + Math.round(P('sustain') * 100) + '%)');
// hover: each part
p = E.points(220, 102);
E.onidle(p.xa, p.top, 0, 0, 0, 0, 0); const ha = E.hoverK; E.onidle(p.xr - 3, p.bot - 3, 0, 0, 0, 0, 0); const hr = E.hoverK;
E.onidle((p.xa + p.xd) / 2, 70, 0, 0, 0, 0, 0); const hd = E.hoverK;
ok(ha === 'a' && hr === 'r' && hd === 'd', 'hover picks attack / decay / release where a click would');
E.onidle((p.xa + p.xd) / 2, 30, 0, 0, 0, 0, 1); ok(E.hoverSeg === 'dcurve' && E.hoverK === null, 'with Alt held the curve highlight takes over');
E.onidleout(); ok(E.hoverK === null && E.hoverSeg === null, 'mouse leaves: highlight off');
// attack, release, curves still work through the feedback loop
E.onclick(p.xa, p.top, 1, 0, 0, 0, 0); E.ondrag(p.xa + 40, p.top, 1); E.ondrag(p.xa + 40, p.top, 0); ok(P('attack') > 5, 'attack point still sets Attack (' + P('attack').toFixed(1) + ' ms)');
p = E.points(220, 102); E.onclick(p.xr - 2, p.bot - 2, 1, 0, 0, 0, 0); E.ondrag(p.xr - 40, p.bot - 2, 1); E.ondrag(p.xr - 40, p.bot - 2, 0); ok(P('release') < 60, 'release point still sets Release (' + P('release').toFixed(1) + ' ms)');
p = E.points(220, 102); E.onclick((p.xs + p.xr) / 2, 60, 1, 0, 0, 0, 1); E.ondrag((p.xs + p.xr) / 2, 40, 1); E.ondrag((p.xs + p.xr) / 2, 40, 0); ok(P('rcurve') === 30, 'Alt + drag still bends the release (+' + P('rcurve') + ')');
E.paint(); ok(true, 'paint runs with highlights');
// filter envelope goes to the filter's values, not the amp's
r.brain.envtarget(1); p = E.points(220, 102); const as = P('sustain');
E.onclick(p.xs, p.ys - 3, 1, 0, 0, 0, 0); E.ondrag(p.xs, p.ys - 45, 1); E.ondrag(p.xs, p.ys - 45, 0);
ok(P('fsustain') > 0.4 && P('sustain') === as, 'FILTER open: the sustain point edits the filter envelope only (' + Math.round(P('fsustain') * 100) + '%)');
