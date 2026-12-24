// The single-file device (release/Simplest.amxd): re-read it the way Max does and check that it holds the
// patcher and every file the patcher asks for, unchanged. Usage: node freeze_test.js [release/Simplest.amxd] [dist]
const fs = require('fs'); const FILE = process.argv[2] || 'release/Simplest.amxd', DIST = process.argv[3] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const d = fs.readFileSync(FILE);
ok(d.toString('latin1', 0, 4) === 'ampf' && d.readUInt32LE(4) === 4 && d.toString('latin1', 8, 12) === 'iiii', 'device header: an instrument');
ok(d.toString('latin1', 12, 16) === 'meta' && d.readUInt32LE(16) === 4 && d.readUInt32LE(20) === 7, 'marked as frozen');
ok(d.toString('latin1', 24, 28) === 'ptch' && d.readUInt32LE(28) === d.length - 32, 'the patch chunk runs exactly to the end of the file');
const m = 32; ok(d.toString('latin1', m, m + 4) === 'mx@c' && d.readUInt32BE(m + 4) === 16 && d.readUInt32BE(m + 8) === 0, 'file block header');
const foot = m + d.readUInt32BE(m + 12); ok(d.toString('latin1', foot, foot + 4) === 'dlst' && foot + d.readUInt32BE(foot + 4) === d.length, 'the directory is where the header says and ends the file');
const ents = []; let p = foot + 8, sound = true;
while (p < d.length) { if (d.toString('latin1', p, p + 4) !== 'dire') { sound = false; break; } const end = p + d.readUInt32BE(p + 4); let q = p + 8; const e = { order: [] };
  while (q < end) { const tag = d.toString('latin1', q, q + 4), fs2 = d.readUInt32BE(q + 4); e.order.push(tag); e[tag] = (tag === 'type' || tag === 'fnam') ? d.toString('latin1', q + 8, q + fs2) : d.readUInt32BE(q + 8); if (tag !== 'type' && tag !== 'fnam' && fs2 !== 12) sound = false; q += fs2; }
  if (q !== end) sound = false; ents.push(e); p = end; }
ok(sound && ents.every(e => e.order.join() === 'type,fnam,sz32,of32,vers,flag,mdat'), ents.length + ' directory entries, each with the seven fields in order');
const name = e => e.fnam.replace(/\0+$/, ''), bytes = e => d.subarray(m + e.of32, m + e.of32 + e.sz32);
ok(ents.every(e => e.fnam.length % 4 === 0 && /\0$/.test(e.fnam)), 'names are NUL-ended and padded to four bytes');
let at = 16, packed = true; for (const e of ents) { if (e.of32 !== at) packed = false; at += e.sz32; } ok(packed && m + at === foot, 'the files lie one after another with no gaps, up to the directory');
ok(name(ents[0]) === 'Simplest.amxd' && ents[0].type === 'JSON' && ents[0].flag === 0x11 && ents.slice(1).every(e => e.flag === 0), 'the device\'s own patcher comes first and is flagged as such');
let patch = null; try { patch = JSON.parse(bytes(ents[0]).toString('utf8')); } catch (x) {}
ok(patch && JSON.stringify(patch) === JSON.stringify(JSON.parse(fs.readFileSync(DIST + '/Simplest.maxpat', 'utf8'))), 'the embedded patcher is the same patch as the loose build (' + (patch ? patch.patcher.boxes.length : 0) + ' objects)');
const inside = {}; for (const e of ents.slice(1)) inside[name(e)] = e;
const need = new Set(); (function walk(pt) { for (const b of pt.boxes || []) { const x = b.box; if (x.filename) need.add(x.filename); const t = x.text || ''; let k; if ((k = t.match(/^js\s+(\S+\.js)/))) need.add(k[1]); if ((k = t.match(/^poly~\s+(\S+)/))) need.add(k[1].endsWith('.maxpat') ? k[1] : k[1] + '.maxpat'); if (x.patcher) walk(x.patcher); } })(patch ? patch.patcher : {});
const missing = [...need].filter(n => !inside[n]); ok(need.size >= 10 && missing.length === 0, 'every file the patch asks for is inside (' + [...need].sort().join(', ') + ')' + (missing.length ? ' MISSING: ' + missing.join(', ') : ''));
const extra = Object.keys(inside).filter(n => !need.has(n)); ok(extra.length === 0, 'and nothing else is' + (extra.length ? ' (extra: ' + extra.join(', ') + ')' : ''));
let same = true, total = 0; for (const n in inside) { const want = fs.readFileSync(DIST + '/' + n); total += want.length; if (!want.equals(bytes(inside[n])) || inside[n].type !== (n.endsWith('.js') ? 'TEXT' : 'JSON')) same = false; }
ok(same, 'each embedded file is byte-for-byte the tested one from dist/ (' + Object.keys(inside).length + ' files, ' + total + ' bytes), scripts as TEXT and the voice patch as JSON');
const voice = inside['simplest.voice.maxpat'] && JSON.parse(bytes(inside['simplest.voice.maxpat']).toString('utf8')); ok(voice && JSON.stringify(voice).includes('gen~'), 'the voice patch inside still parses and holds the gen~ engine');
const v = bytes(inside['simplest_view.js']).toString('utf8').match(/VERSION = "([\d.]+)"/); ok(v, 'version inside: ' + (v && v[1]) + ', file size ' + d.length + ' bytes');
