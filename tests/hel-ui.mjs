// The Helix | Hel switch and per-flavour progress, in headless Chromium. Not deployed.
// Hel mode is off (HEL_ON=false in public/index.html); set it to true before running this.
// Run: PLAYWRIGHT=/path/to/playwright/index.mjs node tests/hel-ui.mjs
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
import { fileURLToPath } from 'node:url';
const page = 'file://' + fileURLToPath(new URL('../public/index.html', import.meta.url));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let fails = 0; const check = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } };
const KEY = 'helix-reps-v2';
async function open(q = '', saved) {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  if (saved) await p.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(saved)]);
  await p.goto(page + q); p.errs = errs; return p;
}
const pressed = (p, id) => p.$eval('#' + id, e => e.getAttribute('aria-pressed'));
const store = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
const keys = async (p, ks) => { await p.focus('#card'); for (const k of ks) await p.keyboard.press(k); };

{ const p = await open();
  check(await pressed(p, 'fHelix') === 'true' && await pressed(p, 'fHel') === 'false', 'default: Helix pressed');
  check((await p.textContent('.task')) === 'Delete the doubled word.', 'default: first Helix drill');
  check(!(await p.$('.chip.helix')), 'default: no in-Helix chip');
  check(p.errs.length === 0, 'default: no page errors ' + p.errs); await p.close(); }

{ const p = await open('?keys=hel');
  check(await pressed(p, 'fHel') === 'true', '?keys=hel: Hel pressed');
  const titles = await p.$$eval('#stages .dot', ds => ds.map(d => d.title));
  check(!titles.includes('Bump replicas to 3.'), '?keys=hel: incr is not in the Hel ladder');
  check(titles.includes('Delete the extra k after the cursor.'), '?keys=hel: Hel-only D drill is listed');
  check(/Hel/.test(await p.textContent('.sub')), '?keys=hel: subtitle names Hel');
  check(/Hel/.test(await p.textContent('footer')), '?keys=hel: footer credit names Hel');
  await keys(p, ['w', 'd']);
  const s = await store(p);
  check(s.hel && s.hel.stars && s.hel.stars.wd === 3, 'Hel solve records Hel stars');
  check(!s.stars || !s.stars.wd, 'Hel solve leaves Helix stars alone');
  check(s.flavor === 'hel', 'flavour is remembered');
  check(p.errs.length === 0, 'hel: no page errors ' + p.errs); await p.close(); }

{ const p = await open('', { stars: { wd: 3 }, sprint: 5, all: false });
  check(await pressed(p, 'fHelix') === 'true', 'old progress: Helix pressed');
  check(/★ 3\//.test(await p.textContent('#starcount')), 'old progress: Helix stars shown');
  await p.click('#fHel');
  check(/★ 0\//.test(await p.textContent('#starcount')), 'switching to Hel shows Hel stars');
  await p.click('#fHelix');
  check(/★ 3\//.test(await p.textContent('#starcount')), 'switching back shows Helix stars');
  await p.close(); }

{ const p = await open();
  await p.click('#mSprint'); await keys(p, ['w']);
  await p.click('#fHel');
  check(await pressed(p, 'mSprint') === 'false' && await pressed(p, 'mLadder') === 'true', 'switching mid-sprint returns to the ladder');
  const t1 = await p.textContent('#card'); await p.waitForTimeout(1300);
  check(!/Sprint over/.test(await p.textContent('#card')) && !/\d+s · score/.test(t1), 'sprint timer stopped');
  await p.close(); }

{ const p = await open('?keys=hel', { stars: { wd: 3 }, sprint: 5, all: false, flavor: 'hel', hel: { stars: { wd: 2 }, sprint: 1, tut: {} } });
  check(/Reset Hel progress/.test(await p.textContent('#wipe')), 'reset label names Hel');
  await p.click('#wipe'); await p.click('#wipe');
  const s = await store(p);
  check(s.hel && Object.keys(s.hel.stars).length === 0 && s.stars.wd === 3 && s.sprint === 5, 'Hel reset clears only Hel progress');
  await p.close(); }

{ const p = await open('?keys=hel');
  await p.click('#unlock');
  await p.click('.dot[title="Delete the extra k."]');
  check(!!(await p.$('.buf span.hbar')), 'Hel: a bare point draws as a bar');
  await p.click('.dot[title="Delete from the cursor to the end of the line."]');
  check(!!(await p.$('.chip.helix')), 'Hel: in-Helix chip when the keys differ');
  check(/v.*g.*l.*d/.test(await p.textContent('.chip.helix')), 'Hel: chip shows the Helix keys');
  await p.click('.dot[title="Uppercase the heading text."]');
  await p.click('#peek');
  check(/M-`/.test(await p.textContent('.chip.hx')), 'Hel: Alt shows as M-');
  await p.click('.dot[title="Jump to the very end of the file."]');
  check(!!(await p.$('.goal span.hbar')), 'Hel: goal draws a point at the end of the buffer');
  check(/Hel docs/.test(await p.textContent('#card')), 'Hel: doc link points at Hel');
  await p.click('#mTut');
  check(/No selection, a point/.test(await p.textContent('#stages')), 'Hel: Hel tutorial lessons');
  await p.close(); }

{ const ids = await (async () => { const p = await open(); const r = await p.evaluate(() => FLAV.helix.stages.slice(0, 3).flatMap(s => s.drills.map(d => d.id))); await p.close(); return r; })();
  const stars = Object.fromEntries(ids.map(id => [id, 3]));
  const p = await open('', { stars, sprint: 0, all: true });
  await p.click('.stage-h[data-s="3"]'); await p.click('#unlock');
  check(/Stage 4/.test(await p.textContent('.eyebrow')), 'setup: Helix on stage 4');
  await p.click('#fHel');
  check(!/Stage 4/.test(await p.textContent('.eyebrow')), 'switching to Hel never lands in a locked stage');
  await p.click('#fHelix'); await p.click('#unlock');
  await p.click('#wipe'); await p.click('#wipe');
  check((await store(p)).all === false, 'Helix reset re-locks stages, as before');
  await p.close(); }

{ const p = await open('?keys=hel');
  await keys(p, ['%', 'd']);
  check((await p.$$('.buf .statusline')).length === 0 && p.errs.length === 0, 'Hel: deleting the whole buffer keeps the layout');
  await keys(p, ['Tab', '?']);
  check(!/undefined/.test(await p.textContent('.pend')), 'Hel: ? prompt is labelled');
  await keys(p, ['Escape', 'v', 'Alt+s', 'l']);
  check(p.errs.length === 0, 'Hel: v then Alt-s throws nothing ' + p.errs);
  await p.close(); }

await b.close();
console.log(fails ? `${fails} failing` : 'hel ui: all pass');
process.exit(fails ? 1 : 0);
