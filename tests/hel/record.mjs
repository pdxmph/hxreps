// Records what real Hel does with each case, drill and tutorial lesson, into tests/hel/fixtures.json.
// Needs Emacs and Hel installed (the mini). Run: node tests/hel/record.mjs [--report]
// Cases: tests/hel/cases.json ({id, start, keys, mode?}); drills and lessons come from FLAV.hel in public/index.html.
import { readFileSync, writeFileSync, readdirSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { loadEngine } from '../lib/engine.mjs';
const here = p => fileURLToPath(new URL(p, import.meta.url));
const EMACS = process.env.EMACS || '/Applications/Emacs.app/Contents/MacOS/Emacs';
const E = loadEngine();

export function stepFor(E, text, sels, primary, keys, mode) {
  const S = E.newState(text, sels.length ? sels : [[0, 0, true]], primary, 'hel');
  const order = [S.primary, ...S.sels.map((_, i) => i).filter(i => i !== S.primary)];
  return { text: S.text, cursors: order.map(i => E.helCursor(S.sels[i])), keys, mode };
}
export function gather(E) {
  const out = [];
  for (const c of JSON.parse(readFileSync(here('./cases.json'), 'utf8'))) {
    const p = E.parse(c.start); out.push({ steps: [{ id: c.id, ...stepFor(E, p.text, p.sels, 0, c.keys.split(' '), c.mode) }] });
  }
  for (const d of E.FLAV.hel.all) if (!d.recall)
    out.push({ steps: [{ id: 'drill:' + d.id, ...stepFor(E, d.text, d.sels, d.primary, d.keys, d.mode) }] });
  E.FLAV.hel.tutorial.forEach((L, li) => { const steps = []; let has = false;
    L.steps.forEach((st, si) => {
      const keys = st.keys ? st.keys.split(' ') : [];
      if (st.start) { const p = E.parse(st.start); has = true; steps.push({ id: `tut:${li}:${si}`, ...stepFor(E, p.text, p.sels, 0, keys, st.mode) }); }
      else if (has) steps.push({ id: `tut:${li}:${si}`, keys });
    });
    if (steps.length) out.push({ steps });
  });
  return out;
}
const norm = r => { const cs = r.cursors.map(c => ({ point: c.point, mark: c.mark, real: c.id === 0 }));
  cs.sort((a, b) => a.point - b.point);
  return { text: r.text, cursors: cs.map(({ point, mark }) => ({ point, mark })), primary: cs.findIndex(c => c.real), state: r.state, error: r.error }; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ver = readdirSync(join(homedir(), '.config/emacs/elpa')).find(n => /^hel-\d/.test(n)) || 'unknown';
  const dir = mkdtempSync(join(tmpdir(), 'hel-rec-'));
  const cases = {};
  // One Emacs per chain, a few at a time, so a command left waiting for keys (Hel's f/t hints, a prompt) times out alone.
  const runChain = (chain, i) => new Promise(res => {
    const inp = join(dir, i + '.json'); writeFileSync(inp, JSON.stringify([chain]));
    const p = spawn(EMACS, ['--batch', '-l', here('./run.el'), inp], { stdio: ['ignore', 'pipe', 'ignore'] });
    let raw = ''; p.stdout.on('data', b => raw += b);
    const timer = setTimeout(() => p.kill('SIGKILL'), 15000);
    p.on('close', () => { clearTimeout(timer); const seen = new Set();
      for (const line of raw.split('\n')) if (line.startsWith('CASE ')) { const r = JSON.parse(line.slice(5)); seen.add(r.id); cases[r.id] = norm(r); }
      for (const st of chain.steps) if (!seen.has(st.id)) cases[st.id] = { error: 'no result: Hel was still waiting for keys, or Emacs failed' };
      res(); });
  });
  const chains = gather(E); let next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (next < chains.length) { const i = next++; await runChain(chains[i], i); } }));
  writeFileSync(here('./fixtures.json'), JSON.stringify({ hel_version: ver, cases }, null, 1) + '\n');
  const errs = Object.entries(cases).filter(([, r]) => r.error);
  for (const [id, r] of errs) console.log('ERROR', id, r.error);
  if (process.argv.includes('--report')) for (const [id, r] of Object.entries(cases)) console.log(id.padEnd(16), JSON.stringify(r.text), JSON.stringify(r.cursors), r.state);
  console.log(`recorded ${Object.keys(cases).length} results against ${ver}${errs.length ? `, ${errs.length} with errors` : ''}`);
}
