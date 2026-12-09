// Compares the browser engine's Hel path with what real Hel did (tests/hel/fixtures.json). No Emacs needed.
// Run: node tests/hel-engine.mjs [--drills] [--only <id-prefix>]
//   --drills also checks that real Hel's result for every Hel drill satisfies the drill's goal.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEngine } from './lib/engine.mjs';
import { gather } from './hel/record.mjs';
const E = loadEngine();
const FIX = JSON.parse(readFileSync(fileURLToPath(new URL('./hel/fixtures.json', import.meta.url)), 'utf8'));
const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const helSel = c => c.mark === null ? { a: c.point, h: c.point, pt: true } : c.point > c.mark ? { a: c.mark, h: c.point - 1 } : { a: c.mark - 1, h: c.point };
const strip = r => r && { text: r.text, cursors: r.cursors, primary: r.primary, state: r.state };
let ok = 0, bad = 0, skipped = 0;
for (const chain of gather(E)) {
  let S = null;
  for (const st of chain.steps) {
    if (st.text !== undefined) { S = E.newState(st.text, [], 0, 'hel'); S.sels = st.cursors.map(helSel); S.primary = 0; }
    let err = null;
    try { for (const k of st.keys) E.feed(S, k); } catch (e) { err = e.message; }
    if (only && !st.id.startsWith(only)) continue;
    const want = FIX.cases[st.id];
    if (!want) { console.log('MISSING', st.id, '(re-run node tests/hel/record.mjs)'); bad++; continue; }
    if (want.error) { skipped++; continue; }
    const got = err ? { error: err } : (E.helView ? E.helView(S) : { error: 'helView not defined' });
    if (JSON.stringify(strip(want)) === JSON.stringify(strip(got))) ok++;
    else { bad++; console.log('FAIL', st.id, '\n  hel:', JSON.stringify(strip(want)), '\n  js: ', JSON.stringify(got.error ? got : strip(got))); }
  }
}
if (args.includes('--drills')) for (const d of E.FLAV.hel.all) if (!d.recall) {
  const want = FIX.cases['drill:' + d.id];
  if (!want || want.error) { bad++; console.log('DRILL', d.id, 'has no Hel result:', want && want.error); continue; }
  const S = E.newState(want.text, [], 0, 'hel'); S.sels = want.cursors.map(helSel); S.primary = want.primary; S.mode = want.state === 'insert' ? 'insert' : 'normal';
  if (E.isSolved(S, d)) ok++; else { bad++; console.log('DRILL', d.id, 'real Hel ends on', JSON.stringify(want.text), JSON.stringify(want.cursors), '— goal not met'); }
}
console.log(`${ok}/${ok + bad} match${skipped ? `, ${skipped} skipped (Hel error)` : ''} · fixtures from ${FIX.hel_version}`);
process.exit(bad ? 1 : 0);
