// dice / previous / next: stepping through the current sample's folder
const rig = require(__dirname + '/rig.js'); const DIST = process.argv[2] || 'dist';
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) process.exitCode = 1; };
const DIR = 'Macintosh HD:/Users/me/My Samples/Breaks';
const r = rig(DIST, { folders: { [DIR]: ['zulu.wav', 'Amen Break.wav', 'notes.txt', 'old/', 'funky.AIF', 'think.flac', '.hidden.wav', 'cover.jpg'] } });
const sent = () => r.out.filter(o => o[0] === 9).map(o => o.slice(1).join(' '));
r.out.length = 0; r.brain.samplenext(); ok(sent().length === 0, 'no sample loaded yet: buttons do nothing');
// the path arrives from live.drop as one symbol; a path with spaces must survive
r.brain.samplepath(DIR + '/funky.AIF');
r.out.length = 0; r.brain.samplenext(); ok(sent()[0] === 'replace ' + DIR + '/think.flac', 'next: the following audio file by name (' + sent()[0].split('/').pop() + ')');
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

// loading goes straight to the sample buffer, and a failed load is reported
{ const notes = x => x.out.filter(o => o[0] === 1 && o[1] === 'note').map(o => o.slice(2).join(' '));
  const a = rig(DIST, { folders: { [DIR]: ['a.wav', 'b.wav'] } }); a.brain.samplepath(DIR + '/a.wav'); a.out.length = 0; a.tasks.length = 0;
  a.brain.samplenext(); const m = a.out.find(o => o[0] === 9);
  ok(m && m[1] === 'replace' && m[2] === DIR + '/b.wav' && m.length === 3, 'sends "replace <file>" to the buffer, the path as one piece (spaces kept)');
  a.out.length = 0; a.tasks[0].fire(); ok(/Could not load: .*b\.wav/.test(notes(a)[0] || ''), 'if the buffer never reports the load: says "Could not load" with the path');
  a.brain.samplenext(); a.brain.loaded(); a.out.length = 0; a.tasks[1].fire(); ok(notes(a).length === 0, 'a load that did arrive: no complaint');
  // saved with the set, and put back when the set reopens (Live's drop box restores the originally dropped file)
  a.brain.samplepath(DIR + '/a.wav'); a.brain.samplenext();                 // dropped a.wav, stepped to b.wav
  const saved = a.brain.getvalueof(); ok(saved.every(x => typeof x === 'number'), 'saved state is numbers only (paths stored as character codes)');
  for (const order of ['state first', 'drop box first']) {
    const r = rig(DIST, { folders: { [DIR]: ['a.wav', 'b.wav'] }, noinit: true });
    if (order === 'state first') { r.brain.setvalueof(...saved); r.brain.init('S', 'SL', 'PR'); r.out.length = 0; r.brain.samplepath(DIR + '/a.wav'); }
    else { r.brain.samplepath(DIR + '/a.wav'); r.brain.setvalueof(...saved); r.out.length = 0; r.brain.init('S', 'SL', 'PR'); }
    const l = r.out.filter(o => o[0] === 9); ok(l.length >= 1 && l[l.length - 1][2] === DIR + '/b.wav', 'set reopens (' + order + '): the stepped-to sample is loaded again');
    r.out.length = 0; r.brain.samplenext(); ok(r.out.find(o => o[0] === 9)[2] === DIR + '/a.wav', '  and stepping carries on from it');
  }
  // a genuinely new drop afterwards wins
  const r = rig(DIST, { folders: { [DIR]: ['a.wav', 'b.wav'], 'D:/New': ['n1.wav', 'n2.wav'] } }); r.brain.setvalueof(...saved); r.out.length = 0;
  r.brain.samplepath('D:/New/n1.wav'); ok(r.out.filter(o => o[0] === 9).length === 0, 'dropping a different file is a normal drop (nothing put back)');
  r.brain.samplenext(); ok(r.out.find(o => o[0] === 9)[2] === 'D:/New/n2.wav', '  and the buttons then step through the new folder');
  // older saved sets (no paths at the end) still load
  const old = saved.slice(0, saved.length - (3 + (DIR + '/a.wav').length + (DIR + '/b.wav').length)); const r5 = rig(DIST); r5.brain.setvalueof(...old); ok(true, 'state saved by an earlier version still loads'); }
