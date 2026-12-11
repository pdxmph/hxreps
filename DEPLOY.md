# Helix Reps: deploy notes

Live at https://hxreps.puddingtime.net (Cloudflare Worker `hxreps`, static assets from `public/`). Pushing to `main` deploys.

## What this is

`public/index.html` is the whole site. One self-contained file: markup, CSS and JavaScript inline. No build step, no backend, no framework. Analytics is NeatStats (see Storage and privacy).

## Requirements

- Any static host (Cloudflare Pages or Workers static assets, GitHub Pages, Netlify, S3 + CDN).
- Serve `index.html` at `/` over HTTPS with `Content-Type: text/html; charset=utf-8`.
- No server-side routing. The page does not use the URL path, query string or hash.

## External requests

- Google Fonts only (`fonts.googleapis.com`, `fonts.gstatic.com`) for IBM Plex Sans and IBM Plex Mono. The page falls back to system fonts if they are blocked. To remove the dependency, self-host the two families and replace the `<link>` in `<head>` with local `@font-face` rules.
- Outbound links go to `docs.helix-editor.com` and open in a new tab.

If you set a Content-Security-Policy, it needs:
`default-src 'self'; script-src 'unsafe-inline' https://neatstats.net; connect-src https://neatstats.net; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com`

## Storage and privacy

- Progress (stars, sprint best, tutorial ticks) is kept in the visitor's browser under the `localStorage` key `helix-reps-v2`. Nothing else is sent anywhere. No cookies.
- The site is registered with NeatStats. `<head>` carries its domain verification tag (`neatstats_verification`); keep it, or NeatStats loses verification.
- NeatStats counts visits: `<head>` loads `https://neatstats.net/view.js`, which posts the page URL and referrer to `neatstats.net/view` with no cookies, and sends nothing when the browser has Do Not Track or Global Privacy Control on. Visiting the site with `#neatstats-ignore` stops counting your own visits from that browser (`#neatstats-count` undoes it). The CSP allows `neatstats.net` in `script-src` and `connect-src`; keep both, or the script is blocked and nothing is counted.

## Done

- Domain: hxreps.puddingtime.net.
- Favicon (`public/favicon.svg`, `public/apple-touch-icon.png`) and Open Graph image (`public/og.png`, 1200×630); `og:url` and `og:image` set.
- Footer credits Mike Hall, MIT licence (`LICENSE`).

## Editing later

- Drills live in the `STAGES` array and tutorial lessons in `TUTORIAL`, both inside the `<script>` between the `ENGINE-START` and `ENGINE-END` comments. Each drill carries a `sol` (space-separated keys); par is its length.
- The same block holds the Helix emulator (`feed`, `isSolved`). It has no DOM dependencies, so it can be extracted and run under Node to check that every drill's `sol` still solves it after an edit.
- If drill ids change, bump the storage key (`helix-reps-v2`) so stale progress is dropped.

## Known limits

- Needs a hardware keyboard. It renders on a phone but cannot be played there.
- The emulator covers only the keys the drills use. Indent width is fixed at two spaces and comment toggling always uses `# `.

## Deploys

Workers Builds watches `pdxmph/hxreps` on `main` and runs `npx wrangler deploy` on every push (trigger "hxreps main"). `wrangler deploy` from this folder also works.

## Tests

`tests/footer-layout.mjs` checks the footer's two-row layout at 1280, 1000 and 390px in headless Chromium. It needs Playwright; point `PLAYWRIGHT` at its `index.mjs` and `CHROME` at a Chromium binary if they aren't resolvable. `tests/` is outside `public/`, so it is never deployed.

`node tests/helix-snapshot.mjs` runs every drill's solution and every tutorial lesson through the Helix engine. It fails if a solution stops solving its drill or if any final text, selection or mode differs from `tests/helix-snapshot.json`. Re-record with `--write` only when a Helix change is intended.

### Hel mode tests

- `node tests/flavor.mjs` covers the start/goal notation, the per-keymap drill lists (`hel:false`, `only:'hel'`, `hel:{…}` overrides) and Hel's goal checks.
- `node tests/hel-engine.mjs --drills` replays every recorded case, Hel drill and Hel tutorial lesson through the browser engine's Hel path. It compares the result with what real Hel did, and checks that real Hel's result meets each Hel drill's goal. It needs no Emacs.
- `node tests/hel/record.mjs` rebuilds `tests/hel/fixtures.json` by running everything through the installed Hel in batch Emacs. It needs Emacs and Hel (the mini: `~/.config/emacs/elpa/hel-*`) and takes about 20 seconds. Re-run it after changing a Hel drill or lesson, after adding a case to `tests/hel/cases.json`, and whenever Hel updates. Then run `hel-engine.mjs` again. `node tests/hel/show.mjs [id]` prints the recorded results readably.
- `tests/hel-ui.mjs` checks the Helix | Hel switch and per-keymap progress in headless Chromium. Run it the same way as `footer-layout.mjs`, which also checks the footer with Hel on.

## Hel mode (off)

Hel mode is switched off by `const HEL_ON=false` in `public/index.html`: the Helix | Hel switch is hidden, `?keys=hel` is ignored and everyone gets Helix. The Hel engine, drills, tests and visitors' saved Hel progress are untouched. Set it to `true` to bring the switch back; `tests/hel-ui.mjs` needs it on.
