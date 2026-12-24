// Checks the built patch itself (no Max needed): every patch cord joins real inlets/outlets, no two Live
// parameters share a name, nothing the brain shows/hides by name is missing, and no two controls that are
// visible at the same time overlap on the device (overlapped controls may not be clickable).
const fs = require('fs'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const pat = JSON.parse(fs.readFileSync(DIST + '/Simplest.maxpat', 'utf8')).patcher;
const boxes = pat.boxes.map(b => b.box), byId = {}; for (const b of boxes) byId[b.id] = b;
const bad = pat.lines.map(l => l.patchline).filter(l => { const s = byId[l.source[0]], d = byId[l.destination[0]]; return !s || !d || l.source[1] >= (s.numoutlets || 0) || l.destination[1] >= (d.numinlets || 0); });
ok(bad.length === 0, 'patch cords: ' + pat.lines.length + ', all join existing inlets and outlets' + (bad.length ? ' (bad: ' + JSON.stringify(bad.slice(0, 3)) + ')' : ''));
const longs = boxes.map(b => (((b.saved_attribute_attributes || {}).valueof) || {}).parameter_longname).filter(Boolean); const dup = longs.filter((n, i) => longs.indexOf(n) !== i);
ok(dup.length === 0, longs.length + ' Live parameters, no duplicate names' + (dup.length ? ' (' + dup.join(', ') + ')' : ''));
const brain = fs.readFileSync(DIST + '/simplest_brain.js', 'utf8'); const vars = new Set(boxes.map(b => b.varname).filter(Boolean));
const used = new Set(); for (const m of brain.matchAll(/"((?:G|E|FM|Dist)[A-Z]\w*|\w+L|Slices|Division|SampleBPM|BPMLink|Sensitivity)"/g)) used.add(m[1]);
const missing = [...used].filter(n => /[a-z]/.test(n) && !vars.has(n) && /^(G[A-Z]|E[A-Z]|FM[A-Z]|Dist[A-Z]|[A-Z]\w*L$|Slices$|Division$|SampleBPM$|BPMLink$|Sensitivity$)/.test(n) && brain.includes('"' + n + '"') && /show|hide|vis/.test(brain.split('"' + n + '"')[0].slice(-400)));
ok(missing.length === 0, 'everything the brain shows or hides by name exists in the patch' + (missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''));
const vis = boxes.filter(b => b.presentation && b.presentation_rect && !b.hidden && !b.background && b.maxclass !== 'panel' && !b.ignoreclick
  && b.maxclass !== 'live.drop');      // the drop box lies under the waveform on purpose (the waveform is the drop area)
const hit = []; for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = vis[i].presentation_rect, c = vis[j].presentation_rect;
  const w = Math.min(a[0] + a[2], c[0] + c[2]) - Math.max(a[0], c[0]), h = Math.min(a[1] + a[3], c[1] + c[3]) - Math.max(a[1], c[1]);
  if (w > 1.01 && h > 1.01) hit.push([vis[i], vis[j], w, h]); }       // a 1 px shared border is deliberate (gapless buttons)
const nm = b => b.varname || (((b.saved_attribute_attributes || {}).valueof) || {}).parameter_longname || (b.filename ? b.filename + ' ' + (b.jsarguments || []).join(' ') : b.maxclass);
ok(hit.length === 0, vis.length + ' clickable controls visible on load, none overlapping' + (hit.length ? ': ' + hit.slice(0, 6).map(h => nm(h[0]) + ' x ' + nm(h[1]) + ' (' + h[2] + 'x' + h[3] + ')').join('; ') : ''));
const wb = boxes.find(b => b.filename === 'simplest_cycle.js'), wp = boxes.find(b => (((b.saved_attribute_attributes || {}).valueof) || {}).parameter_longname === 'S Warp Mode');
ok(wb && wp && !wp.presentation && wp.maxclass !== 'live.menu' && JSON.stringify(wp.saved_attribute_attributes.valueof.parameter_enum) === JSON.stringify(['Off', 'Beats', 'Texture', 'Re-Pitch', 'Complex']) && !boxes.some(b => b.maxclass === 'live.menu' && b.presentation && JSON.stringify(b.presentation_rect) === JSON.stringify(wb.presentation_rect)),
  'Warp: a button on the device at ' + JSON.stringify(wb && wb.presentation_rect) + ', no menu; S Warp Mode is still a Live parameter with the five modes');
const L = pat.lines.map(l => l.patchline), has = (s, d) => L.some(l => l.source[0] === s && l.destination[0] === d);
ok(wb && wp && !has(wb.id, wp.id) && has(wp.id, wb.id) && L.some(l => l.source[0] === wb.id && byId[l.destination[0]].text && /simplest_brain/.test(byId[l.destination[0]].text)) && L.some(l => l.destination[0] === wb.id && byId[l.source[0]].text && byId[l.source[0]].text.startsWith('route ')), 'Warp button wiring, as the filter-type button: click -> brain; brain -> parameter and button; parameter (automation) -> button');
// Controls that follow the notes you play (Show Last Played moves them) must not be Live parameters that can be
// automated: Live wrote every such move into the clip as automation while recording MIDI.
{ const vis = n => { const b = boxes.find(b => (((b.saved_attribute_attributes || {}).valueof) || {}).parameter_longname === n); return b ? b.saved_attribute_attributes.valueof.parameter_invisible : undefined; };
  ok(vis('S Select') === 2 && vis('S Note') === 2, 'the Slice and Note boxes are hidden from Live\'s automation (they follow the played notes)');
  ok(['S Pitch', 'S Filter Freq', 'S Warp Mode', 'S Formant', 'S Stretch'].every(n => vis(n) === 0 || vis(n) === undefined), 'the knobs themselves are still automatable'); }
