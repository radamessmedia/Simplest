// Static check of the gen~ voice code for a mistake the simulator cannot see: a variable that is first
// assigned inside an  if / else / while  block and then read outside that block. The simulator declares
// every variable once for the whole program, so it happily runs such code; gen~ scopes variables to the
// block they first appear in, and code like that does not compile there (the device goes silent).
const fs = require('fs'); const g = require(__dirname + '/gensim.js');
function check(code) {
  const pre = new Set(['in1', 'out1', 'out2', 'out3', 'samplerate', 'pi']); const body = [];
  for (const line of code.split('\n')) { let m;
    if ((m = line.match(/^\s*(History|Param|Buffer|Delay)\s+(\w+)\(/))) { pre.add(m[2]); body.push(''); continue; }
    body.push(line.replace(/\/\/.*$/, '')); }
  const KW = new Set(['if', 'else', 'while', 'for', 'break', 'continue', 'return']);
  const scopes = [new Set(pre)]; const bad = [];
  const known = n => scopes.some(s => s.has(n));
  body.forEach((line, ln) => {
    let rest = line;
    // closing braces at the start of the line end blocks first ("} else {")
    while (/^\s*\}/.test(rest)) { scopes.pop(); rest = rest.replace(/^\s*\}/, ''); }
    // statements on this line: split on ; and { so "if (c) { a = 1; b = 2; }" is handled piece by piece
    const parts = rest.split(/(;|\{|\})/);
    for (const part of parts) {
      if (part === '{') { scopes.push(new Set()); continue; }
      if (part === '}') { scopes.pop(); continue; }
      if (part === ';' || !part.trim()) continue;
      const m = part.match(/^\s*([A-Za-z_]\w*)\s*=(?!=)(.*)$/);
      const reads = m ? m[2] : part;
      const ids = reads.replace(/\b[A-Za-z_]\w*\s*\./g, ' ').match(/\b[A-Za-z_]\w*\b(?!\s*\()/g) || [];
      for (const id of ids) if (!KW.has(id) && !known(id)) bad.push({ line: ln + 1, name: id, text: line.trim() });
      if (m && !known(m[1])) scopes[scopes.length - 1].add(m[1]);
    }
  });
  return bad;
}
// Second check: no variable may be named after one of gen~'s own constants or operators. gen~ refuses to
// compile an assignment to those (v0.70 named a variable "phi", gen~'s golden-ratio constant: silent device).
// The simulator has no such names, so it cannot notice.
const RESERVED = ('pi twopi halfpi invpi degtorad radtodeg e ln2 ln10 log2e log10e sqrt2 sqrt1_2 phi samplerate vectorsize elapsed voice ' +
  'PI TWOPI HALFPI INVPI DEGTORAD RADTODEG E LN2 LN10 LOG2E LOG10E SQRT2 SQRT1_2 PHI SAMPLERATE VECTORSIZE ' +
  'abs absdiff acos acosh add and asin asinh atan atan2 atanh atodb bool buffer cartopol ceil change channels clamp clip cos cosh ' +
  'counter cycle data dbtoa dcblock delay delta dim div eq exp exp2 fastcos fastexp fastpow fastsin fasttan fixdenorm fixnan floor fold ' +
  'fract ftom gate gt gte history hypot in int interp isdenorm isnan latch length log log10 log2 lookup lt lte max maximum min minimum ' +
  'mix mod mstosamps mtof mul mulequals neg neq noise nearest not or out param pass peek phasor phasewrap plusequals poke poltocar pow ' +
  'rate rdiv receive rmod round rsub sah sample sampstoms scale selector send setparam sign sin sinh slide smoothstep splat sqrt step ' +
  'sub switch t60 t60time tan tanh train triangle trunc wave wrap xor if else while for break continue return require').split(/\s+/);
function reserved(code) { const bad = new Set(); const RS = new Set(RESERVED);
  for (const line of code.split('\n')) { const c = line.replace(/\/\/.*$/, ''); let m;
    if ((m = c.match(/^\s*([A-Za-z_]\w*)\s*=(?!=)/)) && RS.has(m[1])) bad.add(m[1]);
    if ((m = c.match(/^\s*(?:History|Param|Buffer|Delay|Data)\s+(\w+)/)) && RS.has(m[1])) bad.add(m[1]); }
  return [...bad]; }
check.reserved = reserved;
module.exports = check;
if (require.main === module) {
  const src = process.argv[2] || 'dist/simplest.voice.maxpat';
  const code = src.endsWith('.maxpat') ? g.loadCode(src) : fs.readFileSync(src, 'utf8');
  const bad = check(code); const names = [...new Set(bad.map(b => b.name))];
  const rs = reserved(code); if (rs.length) { console.log('FAIL variable(s) named after a gen~ constant or operator: ' + rs.join(', ')); process.exitCode = 1; } else console.log('PASS no variable is named after a gen~ constant or operator');
  if (!bad.length) console.log('PASS no variable is read outside the block it first appears in');
  else { console.log('FAIL ' + names.length + ' variable(s) read outside the block they first appear in: ' + names.join(', ')); for (const b of bad.slice(0, 12)) console.log('     line ' + b.line + ': ' + b.name + '   in   ' + b.text.slice(0, 90)); process.exitCode = 1; }
}
