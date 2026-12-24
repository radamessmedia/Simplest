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
module.exports = check;
if (require.main === module) {
  const src = process.argv[2] || 'dist/simplest.voice.maxpat';
  const code = src.endsWith('.maxpat') ? g.loadCode(src) : fs.readFileSync(src, 'utf8');
  const bad = check(code); const names = [...new Set(bad.map(b => b.name))];
  if (!bad.length) console.log('PASS no variable is read outside the block it first appears in');
  else { console.log('FAIL ' + names.length + ' variable(s) read outside the block they first appear in: ' + names.join(', ')); for (const b of bad.slice(0, 12)) console.log('     line ' + b.line + ': ' + b.name + '   in   ' + b.text.slice(0, 90)); process.exitCode = 1; }
}
