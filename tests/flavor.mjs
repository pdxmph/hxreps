// Notation and flavour table. Run: node tests/flavor.mjs
import assert from 'node:assert/strict';
import { loadEngine } from './lib/engine.mjs';
const E = loadEngine();
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name, '\n ', e.message); process.exitCode = 1; } };

t('empty pair parses as a point', () => { const p = E.parse('a⟦⟧b'); assert.equal(p.text, 'ab\n'); assert.deepEqual(p.sels, [[1, 1, true]]); });
t('helix newState ignores flavour flags', () => { const S = E.newState('ab\n', [[0, 0]]); assert.equal(S.flavor, 'helix'); assert.deepEqual(S.sels, [{ a: 0, h: 0 }]); });
t('hel: one-char marker is a point before it', () => { const S = E.newState('ab\n', [[1, 1]], 0, 'hel'); assert.deepEqual(S.sels, [{ a: 1, h: 1, pt: true }]); });
t('hel: empty pair is a point', () => { const S = E.newState('ab\n', [[1, 1, true]], 0, 'hel'); assert.deepEqual(S.sels, [{ a: 1, h: 1, pt: true }]); });
t('hel: longer marker is an active region', () => { const S = E.newState('abc\n', [[0, 1]], 0, 'hel'); assert.deepEqual(S.sels, [{ a: 0, h: 1 }]); });
t('FLAV.helix keeps every drill in order', () => {
  assert.deepEqual(E.FLAV.helix.all.map(d => d.id), E.STAGES.flatMap(s => s.drills).filter(d => d.only !== 'hel').map(d => d.id)); });
const fake = () => [{ name: 'A', drills: [
  { id: 'x', task: 'X', start: '⟦a⟧b', goal: 'b', sol: 'd', hel: false },
  { id: 'y', task: 'Y', start: '⟦a⟧b', goal: 'b', sol: 'd', hel: { sol: 'g c', start: 'a⟦⟧b' } },
  { id: 'z', task: 'Z', start: '⟦a⟧b', goal: 'b', sol: 'D', only: 'hel' }] },
  { name: 'B', drills: [{ id: 'w', task: 'W', start: '⟦a⟧', goal: 'a', sol: 'v', hel: false }] }];
t('hel:false drops a drill from Hel', () => { const F = E.buildFlav(fake(), [], 'hel'); assert.ok(!F.all.some(d => d.id === 'x')); });
t('only:hel drops a drill from Helix', () => { const F = E.buildFlav(fake(), [], 'helix'); assert.ok(!F.all.some(d => d.id === 'z')); });
t('stages emptied in Hel are dropped', () => { const F = E.buildFlav(fake(), [], 'hel'); assert.deepEqual(F.stages.map(s => s.name), ['A']); });
t('hel override merges and keeps helixKeys', () => { const F = E.buildFlav(fake(), [], 'hel'); const y = F.all.find(d => d.id === 'y');
  assert.deepEqual(y.keys, ['g', 'c']); assert.deepEqual(y.helixKeys, ['d']); assert.deepEqual(y.sels, [[1, 1, true]]); assert.equal(y.si, 0); assert.equal(y.di, 0); });
t('helix drills carry no helixKeys', () => { const F = E.buildFlav(fake(), [], 'helix'); assert.equal(F.all[0].helixKeys, undefined); });
t('tutorial steps follow the same rules', () => { const F = E.buildFlav([], [{ name: 'L', hel: { name: 'LH' }, steps: [{ keys: 'd' }, { keys: 'x', hel: false }, { keys: 'D', only: 'hel' }, { keys: 'w', hel: { keys: 'e' } }] }], 'hel');
  assert.equal(F.tutorial[0].name, 'LH'); assert.deepEqual(F.tutorial[0].steps.map(s => s.keys), ['d', 'D', 'e']);
  const H = E.buildFlav([], [{ name: 'L', hel: { name: 'LH' }, steps: [{ keys: 'd' }, { keys: 'x', hel: false }, { keys: 'D', only: 'hel' }] }], 'helix');
  assert.equal(H.tutorial[0].name, 'L'); assert.deepEqual(H.tutorial[0].steps.map(s => s.keys), ['d', 'x']); });
t('helCursor: point', () => assert.deepEqual(E.helCursor({ a: 3, h: 3, pt: true }), { point: 3, mark: null }));
t('helCursor: forward region', () => assert.deepEqual(E.helCursor({ a: 2, h: 5 }), { point: 6, mark: 2 }));
t('helCursor: backward region', () => assert.deepEqual(E.helCursor({ a: 5, h: 2 }), { point: 2, mark: 6 }));
t('helCursor: one-char region', () => assert.deepEqual(E.helCursor({ a: 4, h: 4 }), { point: 5, mark: 4 }));
t('hel: keys Hel lacks are no-ops', () => { for (const k of ['Space', 'C-a', 'C-x', 'A-.', 'q', 'Q', 'A-d', 'C-c']) {
  const S = E.newState('ab\n', [[1, 1]], 0, 'hel'); E.feed(S, k);
  assert.equal(S.text, 'ab\n', k); assert.deepEqual(E.helView(S).cursors, [{ point: 1, mark: null }], k); } });
const solvedCheck = (goalSrc, field, state) => { const d = E.buildFlav([{ name: 'A', drills: [{ id: 'g', task: 'g', start: 'ab', sol: 'd', [field]: goalSrc }] }], [], 'hel').all[0];
  return E.isSolved(E.helFromCursors(state.text, state.cursors, 0), d); };
t('hel isSolved: ghead one-char marker is the point before it', () => {
  assert.ok(solvedCheck('a⟦b⟧c', 'ghead', { text: 'abc\n', cursors: [{ point: 1, mark: null }] }));
  assert.ok(!solvedCheck('a⟦b⟧c', 'ghead', { text: 'abc\n', cursors: [{ point: 2, mark: null }] })); });
t('hel isSolved: ghead ⟦⟧ is the gap', () => assert.ok(solvedCheck('ab⟦⟧c', 'ghead', { text: 'abc\n', cursors: [{ point: 2, mark: null }] })));
t('hel isSolved: gsel region matches a region either way round', () => {
  assert.ok(solvedCheck('a⟦bc⟧', 'gsel', { text: 'abc\n', cursors: [{ point: 3, mark: 1 }] }));
  assert.ok(solvedCheck('a⟦bc⟧', 'gsel', { text: 'abc\n', cursors: [{ point: 1, mark: 3 }] }));
  assert.ok(!solvedCheck('a⟦bc⟧', 'gsel', { text: 'abc\n', cursors: [{ point: 3, mark: null }] })); });
t('hel isSolved: gsel point does not match a one-char region', () =>
  assert.ok(!solvedCheck('a⟦b⟧c', 'gsel', { text: 'abc\n', cursors: [{ point: 2, mark: 1 }] })));
t('hBol at the start of a buffer that opens with a blank line', () => { assert.equal(E.hBol('\nab\n', 0), 0); assert.equal(E.hBol('\nab\n', 1), 1); });
t('hel: v then A-s keeps the cursor', () => { const S = E.newState('abcd\n', [[2, 2, true]], 0, 'hel'); E.feed(S, 'v'); E.feed(S, 'A-s'); assert.equal(S.hc.length, 1); E.feed(S, 'l'); });
t('hel: y with an empty region copies nothing', () => { const S = E.newState('abcd\n', [[2, 2, true]], 0, 'hel'); E.feed(S, 'v'); E.feed(S, 'y'); assert.equal(S.kill.length, 0); });
console.log(process.exitCode ? 'failures' : `ok: ${n} checks`);
