// Prints recorded Hel results readably: [ » forward region, « ] backward region, | bare point. Run: node tests/hel/show.mjs [id-prefix]
import { readFileSync } from 'node:fs';
const F = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url), 'utf8')).cases;
const C = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const keysOf = id => (C.find(c => c.id === id) || {}).keys || '';
export const mark = r => { let t = r.text; const ms = [];
  r.cursors.forEach(k => { if (k.mark === null) ms.push([k.point, '|']); else if (k.mark === k.point) ms.push([k.point, '¦']);
    else { ms.push([Math.min(k.point, k.mark), k.point < k.mark ? '«' : '[']); ms.push([Math.max(k.point, k.mark), k.point < k.mark ? ']' : '»']); } });
  ms.sort((a, b) => b[0] - a[0]); for (const [p, s] of ms) t = t.slice(0, p) + s + t.slice(p); return t; };
const pre = process.argv[2] || '';
for (const [id, r] of Object.entries(F)) if (id.startsWith(pre))
  console.log(id.padEnd(16), keysOf(id).padEnd(24), r.error ? 'ERROR ' + r.error : JSON.stringify(mark(r)) + (r.state === 'normal' ? '' : ' ' + r.state));
