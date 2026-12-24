// Test rig: the real brain (mocked Max API) writes into buffers that the simulated gen~ voices read.
const fs = require('fs'); const g = require(__dirname + '/gensim.js');
module.exports = function rig(dist, opts) {
  opts = opts || {}; const SR = opts.sr || 44100;
  const comp = g.compile(g.loadCode(dist + '/simplest.voice.maxpat'));
  const N = opts.frames || SR * 2;
  const B = { smp: g.makeBuf(N, opts.ch || 1), slc: g.makeBuf(Math.round(SR * 0.01), 2), prm: g.makeBuf(Math.round(SR * (opts.prmMs || 200) / 1000), 1),
              play: g.makeBuf(88, 3), chk: g.makeBuf(88, 1) };
  const fill = opts.fill || (i => Math.sin(2 * Math.PI * 440 * i / SR) * 0.5);
  for (let c = 0; c < B.smp.ch; c++) for (let i = 0; i < N; i++) B.smp.data[c][i] = fill(i, c);
  const names = { S: B.smp, SL: B.slc, PR: B.prm }; const out = []; const api = { hook: null, tasks: [] };
  function Buffer(n) { const b = names[n]; return { framecount: () => b.frames, channelcount: () => b.ch, length: () => b.frames / SR * 1000,
    peek: (c, s, k) => Array.from(b.data[c - 1].subarray(s, s + k)),
    poke: (c, s, v) => { [].concat(v).forEach((x, i) => { if (s + i < b.frames) b.data[c - 1][s + i] = x; else throw new Error('poke past end of buffer ' + n + ' at ' + (s + i)); }); } }; }
  // Max's Folder class, backed by opts.folders = { "dir path": ["file", ...] } ("x/" = a subfolder)
  function Folder(dir) { const list = (opts.folders || {})[dir] || []; let i = 0;   // like Max: a folder that isn't found is simply at its end
    const self = { get end() { return i >= list.length; }, get filename() { return list[i].replace(/\/$/, ''); }, get filetype() { return list[i].endsWith('/') ? 'fold' : 'WAVE'; }, next() { i++; }, close() {} };
    return self; }
  // Max's Task: remembered so a test can fire it by hand (api.tasks[i].fire())
  function Task(fn, self) { const t = { fire: () => { t.due = false; fn.call(self); }, due: false, scheduled: 0, schedule(ms) { t.due = true; t.ms = ms; t.scheduled++; }, cancel() { t.due = false; } }; api.tasks.push(t); return t; }
  const ctx = { Task, Folder, Buffer, post() {}, outlet: (n, ...a) => { const m = [n, ...[].concat(...a)]; out.push(m); if (api.hook) api.hook(m); }, setinletassist() {}, setoutletassist() {}, notifyclients() { api.notified = (api.notified || 0) + 1; }, arrayfromargs: a => Array.from(a) };
  const src = fs.readFileSync(dist + '/simplest_brain.js', 'utf8');
  const exp = 'loaded,tempo,slicemode,division,tagbpm,bpmdetect,samplebpm,bpmlink,arm,kset,ksetpct,globalmode,samplepath,sampleprev,samplenext,samplerandom,init,nslices,select,p,pset,g,lock,copy,paste,copyall,randomizeall,fxview,eset,esetpct,envtarget,getvalueof,setvalueof,slicemode,tempo,loaded';
  const brain = new Function(...Object.keys(ctx), src + ';return {' + exp + ',NAMES:NAMES,DEF:DEF,NP:NP,G:G};')(...Object.values(ctx));
  if (!opts.noinit) { brain.init('S', 'SL', 'PR'); if (!opts.noarm) brain.arm(); brain.nslices(opts.slices || 4); }
  // The device opens with Warp = Texture on every slice. Most tests are about the plain sampler engine, so the
  // rig switches every slice to Off unless a test asks for the real defaults.
  if (!opts.keepDefaults && !opts.noinit && !opts.noarm) { brain.globalmode(1); brain.p('algo', 0); out.length = 0; }
  if (!opts.keepGlobal) brain.globalmode(0);      // the device defaults to Global on; most tests edit one slice
  const voices = []; const first = g.counterStart(dist + '/simplest.voice.maxpat');
  for (let v = 0; v < (opts.voices || 1); v++) { const vv = g.Voice(comp, B, SR, v, first); vv.step(); voices.push(vv); }   // one idle sample, as in Live
  function run(n, each) { const L = new Float64Array(n), R = new Float64Array(n), A = new Float64Array(n);
    for (let i = 0; i < n; i++) { let l = 0, r = 0, a = 0; for (const v of voices) { const o = v.step(); l += o[0]; r += o[1]; a += o[2]; } L[i] = l; R[i] = r; A[i] = a; if (each) each(i); }
    return { L, R, A }; }
  Object.assign(api, { brain, voices, B, run, SR, out, comp });
  return api;
};
module.exports.rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
module.exports.finite = a => a.every(Number.isFinite);
