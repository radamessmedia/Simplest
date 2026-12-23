// Runs the gen~ voice code (from dist/simplest.voice.maxpat) in Node, sample by sample.
const fs = require('fs');
function loadCode(path) {
  const pat = JSON.parse(fs.readFileSync(path, 'utf8')).patcher;
  const gen = pat.boxes.map(b => b.box).find(b => b.patcher && b.patcher.classnamespace === 'dsp.gen').patcher;
  return gen.boxes.map(b => b.box).find(b => b.maxclass === 'codebox').code;
}
// first number the voice patch's [counter] sends (it numbers every note message for the gen~ code)
function counterStart(path) {
  const pat = JSON.parse(fs.readFileSync(path, 'utf8')).patcher;
  const t = pat.boxes.map(b => b.box.text || '').find(x => x.split(' ')[0] === 'counter');
  const a = t.split(' ').slice(1).map(Number); return a.length >= 2 ? a[0] : 0;
}
function makeBuf(frames, ch) { const d = []; for (let c = 0; c < ch; c++) d.push(new Float64Array(frames)); return { data: d, frames, ch }; }
function compile(code) {
  const hist = {}, params = {}, bufs = [], delays = [];
  const body = [];
  for (const line of code.split('\n')) {
    let m;
    if ((m = line.match(/^\s*History\s+(\w+)\(([^)]*)\);/))) { hist[m[1]] = Number(m[2]); continue; }
    if ((m = line.match(/^\s*Param\s+(\w+)\(([^)]*)\);/))) { params[m[1]] = Number(m[2]); continue; }
    if ((m = line.match(/^\s*Buffer\s+(\w+)\(/))) { bufs.push(m[1]); continue; }
    if ((m = line.match(/^\s*Delay\s+(\w+)\((\d+)\);/))) { delays.push([m[1], Number(m[2])]); continue; }
    body.push(line.replace(/\/\/.*$/, ''));
  }
  const src = body.join('\n');
  const assigned = new Set();
  const re = /(?<![=!<>.\w])([A-Za-z_]\w*)\s*=(?!=)/g; let m;
  while ((m = re.exec(src))) assigned.add(m[1]);
  const locals = [...assigned].filter(n => !(n in hist) && !/^out\d$/.test(n));
  // read-before-write check: every identifier used must be known
  const known = new Set([...locals, ...Object.keys(hist), ...Object.keys(params), ...bufs, ...delays.map(d => d[0]),
    'out1', 'out2', 'out3', 'in1', 'samplerate', 'pi', 'peek', 'poke', 'dim', 'channels', 'mix', 'clamp', 'wrap', 'dbtoa',
    'noise', 'log2', 'sqrt', 'while', 'tanh', 'sin', 'cos', 'tan', 'pow', 'exp', 'abs', 'floor', 'min', 'max', 'if', 'else', 'read', 'write']);
  const unknown = new Set(); const idre = /[A-Za-z_]\w*/g;
  while ((m = idre.exec(src))) if (!known.has(m[0])) unknown.add(m[0]);
  const fn = new Function('S', 'P', 'B', 'D', 'E', `
    const {peek,poke,dim,channels,mix,clamp,wrap,dbtoa,noise,log2,samplerate,pi} = E;
    const {tanh,sin,cos,tan,pow,exp,abs,floor,min,max,sqrt} = Math;
    let {${Object.keys(hist).join(',')}} = S; const {${Object.keys(params).join(',')}} = P;
    const {${bufs.join(',')}} = B; const {${delays.map(d => d[0]).join(',')}} = D;
    let ${locals.map(n => n + '=0').join(',')}; let out1=0,out2=0,out3=0; const in1 = 0;
    ${src}
    ${Object.keys(hist).map(h => `S.${h}=${h};`).join('')}
    return [out1,out2,out3];`);
  return { fn, hist, params, bufs, delays, unknown: [...unknown], locals };
}
function Voice(comp, B, sr, voiceIndex, firstCount) {
  const S = Object.assign({}, comp.hist), P = Object.assign({}, comp.params, { pvoice: voiceIndex || 0 });
  const D = {};
  for (const [n, len] of comp.delays) {
    const buf = new Float64Array(len + 4); let w = 0;
    D[n] = { read(tap) { tap = Math.max(1, Math.min(len, tap)); const p = w - tap, i = Math.floor(p), f = p - i;
        const a = buf[((i % buf.length) + buf.length) % buf.length], b = buf[(((i + 1) % buf.length) + buf.length) % buf.length]; return a + (b - a) * f; },
      write(v) { buf[w % buf.length] = v; w++; } };
  }
  const E = { samplerate: sr, pi: Math.PI,
    peek(b, i, c) { i = Math.floor(i); c = Math.floor(c); return (i >= 0 && i < b.frames && c >= 0 && c < b.ch) ? b.data[c][i] : 0; },
    poke(b, v, i, c) { i = Math.floor(i); c = Math.floor(c || 0); if (i >= 0 && i < b.frames && c < b.ch) b.data[c][i] = v; },
    dim: b => b.frames, channels: b => b.ch,
    mix: (a, b, t) => a + (b - a) * t, clamp: (x, lo, hi) => Math.min(hi, Math.max(lo, x)),
    wrap(x, lo, hi) { const r = hi - lo; if (r <= 0) return lo; return lo + ((((x - lo) % r) + r) % r); },
    dbtoa: d => Math.pow(10, d / 20), noise: () => { nseed = (nseed * 1664525 + 1013904223) % 4294967296; return nseed / 2147483648 - 1; }, log2: Math.log2 };
  let trig = (firstCount || 0) - 1, nseed = 12345 + (voiceIndex || 0);
  return { S, P,
    noteOn(slice, vel) { trig++; P.ptrig = trig; P.pnote = slice; P.pvel = vel; P.pgate = 1; },
    noteOff(slice) { trig++; P.ptrig = trig; P.pnote = slice; P.pvel = 0; P.pgate = 0; },
    step() { return comp.fn(S, P, B, D, E); } };
}
module.exports = { loadCode, compile, makeBuf, Voice, counterStart };
