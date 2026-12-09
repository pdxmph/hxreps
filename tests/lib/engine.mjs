// Loads the editing engine from public/index.html (between /*ENGINE-START*/ and /*ENGINE-END*/) into Node.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const HTML = fileURLToPath(new URL('../../public/index.html', import.meta.url));
const NAMES = ['parse', 'newState', 'feed', 'isSolved', 'rng', 'pt', 'STAGES', 'TUTORIAL',
  'buildFlav', 'FLAV', 'feedHel', 'helView', 'helPoint', 'helCursor', 'helFromCursors', 'hBol'];
export function loadEngine() {
  const html = readFileSync(HTML, 'utf8');
  const src = html.split('/*ENGINE-START*/')[1].split('/*ENGINE-END*/')[0];
  const ret = '{' + NAMES.map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(',') + '}';
  return new Function(src + '\nreturn ' + ret + ';')();
}
export function runKeys(E, S, keys) { for (const k of keys) E.feed(S, k); return S; }
export const view = S => ({ text: S.text, sels: S.sels.map(s => ({ ...s })), primary: S.primary, mode: S.mode });
