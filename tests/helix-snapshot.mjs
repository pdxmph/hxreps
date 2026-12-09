// Helix behaviour snapshot: every drill's solution and every tutorial chain, run through the Helix engine.
// Run: node tests/helix-snapshot.mjs [--write]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEngine, runKeys, view } from './lib/engine.mjs';
const SNAP = fileURLToPath(new URL('./helix-snapshot.json', import.meta.url));
const E = loadEngine();
const stages = E.FLAV ? E.FLAV.helix.stages : E.STAGES;
const tutorial = E.FLAV ? E.FLAV.helix.tutorial : E.TUTORIAL;
const out = {}; const fails = [];
let nd = 0;
for (const st of stages) for (const d of st.drills) {
  if (d.recall) continue; nd++;
  const S = E.newState(d.text, d.sels, d.primary);
  runKeys(E, S, d.keys);
  if (!E.isSolved(S, d)) fails.push(`drill ${d.id}: sol "${d.sol}" does not solve it`);
  out['drill:' + d.id] = view(S);
}
tutorial.forEach((L, li) => { let S = null;
  L.steps.forEach((st, si) => {
    if (st.start) { const p = E.parse(st.start); S = E.newState(p.text, p.sels); }
    if (S && st.keys) runKeys(E, S, st.keys.split(' '));
    out[`tut:${li}:${si}`] = S ? view(S) : null;
  });
});
if (process.argv.includes('--write')) { writeFileSync(SNAP, JSON.stringify(out, null, 1) + '\n'); console.log('wrote', Object.keys(out).length, 'entries'); }
else {
  if (!existsSync(SNAP)) { console.log('FAIL no snapshot; run with --write'); process.exit(1); }
  const want = JSON.parse(readFileSync(SNAP, 'utf8'));
  for (const id of new Set([...Object.keys(want), ...Object.keys(out)]))
    if (JSON.stringify(want[id]) !== JSON.stringify(out[id])) fails.push(`${id}: expected ${JSON.stringify(want[id])} got ${JSON.stringify(out[id])}`);
}
for (const f of fails) console.log('FAIL', f);
console.log(fails.length ? `${fails.length} failures` : `ok: ${nd} drills, ${tutorial.length} lessons`);
process.exit(fails.length ? 1 : 0);
