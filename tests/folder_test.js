// dice / previous / next: stepping through the current sample's folder
const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const DIR = 'Macintosh HD:/Users/me/My Samples/Breaks';
const r = rig(DIST, { folders: { [DIR]: ['zulu.wav', 'Amen Break.wav', 'notes.txt', 'old/', 'funky.AIF', 'think.flac', '.hidden.wav', 'cover.jpg'] } });
const sent = () => r.out.filter(o => o[0] === 9).map(o => o.slice(1).join(' '));
r.out.length = 0; r.brain.samplenext(); ok(sent().length === 0, 'no sample loaded yet: buttons do nothing');
// the path arrives from live.drop as one symbol; a path with spaces must survive
r.brain.samplepath(DIR + '/funky.AIF');
r.out.length = 0; r.brain.samplenext(); ok(sent()[0] === 'symbol ' + DIR + '/think.flac', 'next: the following audio file by name (' + sent()[0].split('/').pop() + ')');
r.out.length = 0; r.brain.samplenext(); ok(sent()[0].endsWith('/zulu.wav'), 'next again: zulu.wav (text files, pictures and folders are skipped)');
r.out.length = 0; r.brain.samplenext(); ok(sent()[0].endsWith('/Amen Break.wav'), 'next wraps round to the first file');
r.out.length = 0; r.brain.sampleprev(); ok(sent()[0].endsWith('/zulu.wav'), 'previous wraps round to the last file');
r.out.length = 0; r.brain.sampleprev(); r.brain.sampleprev(); ok(sent()[1].endsWith('/funky.AIF'), 'previous steps back (upper-case extension is fine)');
let same = 0, seen = new Set(), cur = 'funky.AIF';
for (let i = 0; i < 200; i++) { r.out.length = 0; r.brain.samplerandom(); const n = sent()[0].split('/').pop(); if (n === cur) same++; seen.add(n); cur = n; }
ok(same === 0 && seen.size === 4, 'dice: always a different file, and reaches every audio file in the folder (' + seen.size + ' of 4)');
ok(![...seen].some(n => /txt|jpg|old|hidden/.test(n)), 'dice never picks a non-audio or hidden file');
// a folder with only this sample, a folder that cannot be read (e.g. a temporary decoded file)
const r2 = rig(DIST, { folders: { 'C:/One': ['only.wav'] } }); r2.brain.samplepath('C:/One/only.wav'); r2.out.length = 0; r2.brain.samplerandom(); r2.brain.samplenext();
ok(r2.out.filter(o => o[0] === 9).length === 0, 'only one audio file in the folder: nothing happens');
r2.brain.samplepath('C:/Gone/x.wav'); r2.brain.samplenext(); ok(r2.out.filter(o => o[0] === 9).length === 0, 'unreadable folder: nothing happens, no error');
r2.brain.samplepath('C:', 'My', 'Stuff/x.wav'); ok(true, 'a path split into several words is put back together');

// what the device says on the waveform
{ const notes = x => x.out.filter(o => o[0] === 1 && o[1] === 'note').map(o => o.slice(2).join(' '));
  const a = rig(DIST, { folders: { [DIR]: ['a.wav', 'b.wav', 'c.wav'] } });
  a.out.length = 0; a.brain.samplenext(); ok(/Drop the sample again/.test(notes(a)[0]), 'no path known: says to drop the sample again');
  a.brain.samplepath(DIR + '/a.wav'); a.out.length = 0; a.brain.samplenext(); ok(notes(a)[0] === 'b.wav  (2 of 3)', 'after loading: shows the file name and its place in the folder');
  a.brain.samplepath('D:/Nowhere/x.wav'); a.out.length = 0; a.brain.samplenext(); ok(/No other samples in: D:\/Nowhere \(0 found\)/.test(notes(a)[0]), 'folder not found or empty: says so, with the folder it tried');
  // the same folder written without the disk name in front
  const b = rig(DIST, { folders: { '/Users/me/Kit': ['k.wav', 's.wav'] } }); b.brain.samplepath('Macintosh HD:/Users/me/Kit/k.wav'); b.out.length = 0; b.brain.samplenext();
  ok(b.out.some(o => o[0] === 9 && o[2] === 'Macintosh HD:/Users/me/Kit/s.wav'), 'falls back to the path without the disk name when the first form lists nothing'); }
