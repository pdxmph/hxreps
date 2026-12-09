# Hel mode for Helix Reps

Date: 2026-12-09 · Status: draft for Mike's review

## Intent

Mike is moving from Helix to Emacs with [Hel](https://github.com/helheim-emacs/hel), which emulates Helix's modal keys in Emacs. Most of the muscle memory carries over, but Hel departs from Helix in a few places that matter every minute: with no selection the cursor sits between characters, `m` is "mark", and `gg`/`G` come from Vim. He wants Helix Reps to drill what his fingers will really do in Hel.

Helix stays the default and the core experience for everyone else. Hel is an option for people like Mike who are making the same move.

## Goals

- A **Helix | Hel** switch. Under Hel, the drills, Tutorial, Ladder and Sprint run on Hel's default key behaviour.
- Each drill's Hel solution, explanation and mnemonic is true in Hel's default keymap.
- Where Hel and Helix differ on a drill, Hel mode says so, because the reader is coming from Helix.
- A test that runs each Hel drill's solution through real Hel and checks it ends on the drill's goal. Neither the content nor the browser engine can then drift from Hel unnoticed.

## Non-goals

- Emacs editing keys in Insert state (`C-a`, `C-e`, `M-f` …). Hel steps aside there. Typing, Backspace, Enter and Esc are enough.
- Hel extensions (`hel-leader`, `hel-org` …), Mike's personal Emacs config, the mouse, windows/buffers (`C-w …`), scrolling.
- A full Emacs emulator. Only the keys the drills and tutorial need are modelled, plus the obvious neighbours of each (if `mw` is modelled, `mW` is too).

## Anti-goals (failure even if it works)

- Any change to what a Helix user sees or does, or to their saved progress.
- Hel mode teaching something Hel doesn't do. The oracle test exists for this.
- Two copies of the drill list drifting apart.

## Constraints

- The site is one static file, `public/index.html` (~74 KB: inline CSS and JS, no build step). It deploys on push to `main` through Workers Builds. It stays that way: no bundler, no framework.
- Progress lives in `localStorage` under one key (`store.data`: `stars`, `sprint`, `all`, `tut`).
- Hel's behaviour is defined by the installed package, `~/.config/emacs/elpa/hel-20261116.626`. Its keymap is in `hel-keybindings.el`. Where the docs disagree (they do on `gs`/`gh`/`gl`, and they never say what Esc does in each state), Hel's behaviour as observed wins.
- The oracle needs Emacs + Hel, which exist only on the mini. It's a local test like `tests/footer-layout.mjs`; there's no CI.

## Approaches considered

1. **A switch with per-drill Hel overrides (chosen).** There's one drill list. A drill can carry a `hel` override, be skipped in Hel, or be Hel-only. The engine branches on the flavour for the keys that differ. The shared content stays shared, which suits ~60 drills that mostly don't change. Its cost is that the between-characters cursor touches the core of the engine.
2. **A separate Hel ladder and tutorial.** Each copy reads cleanly, but every fix is made twice and the copies drift. Rejected.
3. **A "Hel:" note on each drill, on the Helix engine.** This is cheap, but you'd practise Helix's one-character cursor, which is exactly the habit that will trip Mike in Emacs. Rejected because it defeats the purpose.

Mike picked 1 on 2026-12-09.

## Design

### The switch

- A two-button segmented control, **Helix | Hel**, in the `.modes` row, visually set apart from Tutorial / Ladder / Sprint (it's a different axis). It's off (Helix) by default.
- The choice is remembered in `localStorage`. `?keys=hel` in the URL also selects it, so the Hel version can be linked. *(My call: cheap, and handy for sharing with other Hel users.)*
- When Hel is on:
  - the subtitle says it's Hel practice;
  - the footer's "Bindings follow…" line, and the per-drill and per-lesson doc links that point at Helix docs, point at Hel's upstream keybindings doc (https://github.com/helheim-emacs/hel/blob/main/docs/keybindings.org; the file isn't shipped in the installed package);
  - the status line's mode tag uses Hel's state names (NOR / INS, and whatever Hel shows for extend; the builder confirms).
- Switching flavour reloads the current view (same Ladder stage, or Tutorial lesson) on that flavour's drill.

### Progress

- Stars, sprint best and tutorial completion are kept per flavour. Helix data stays exactly where it is today. Hel data goes under a new sub-object (e.g. `store.data.hel = {stars, sprint, tut}`), so existing Helix progress is untouched and needs no migration.
- Stage unlocking (60% of the previous stage) uses that flavour's stars and that flavour's drill count, which excludes skipped drills.
- "Reset progress" resets the current flavour only, and its label says so.

### Content model

Each drill and tutorial step may carry:

- `hel: { … }`: fields that replace the Helix ones in Hel mode: any of `task`, `start`, `goal`/`gsel`/`ghead`/`gin`, `sol`, `why`, `mn`, `evil`.
- `hel: false`: the drill doesn't exist in Hel and is left out of the ladder, counts and Sprint.
- `only: 'hel'`: a Hel-only drill (e.g. `mm` jump to bracket, `mw` without the `i`, `D` delete-forward).

The Helix fields remain the defaults, so a drill that behaves the same in both needs nothing. The existing init loop that parses `start`/`goal` runs on the effective (flavour-merged) drill.

**Differences are shown, not hidden.** In Hel mode, when a drill's Hel solution differs from its Helix one, a chip next to "in vim" shows **in Helix** with the Helix keys. That's the comparison Mike's fingers need. *(My call.)*

**Start-text notation in Hel.** Today `⟦x⟧` marks a selection (a one-character `⟦x⟧` is Helix's bare cursor). In Hel mode, starts and goals are read like this *(my call, settled after the builder check)*:

- A **one-character `⟦x⟧`** means a bare point **before** x. So shared starts like `Fix the ⟦v⟧ery…` work unchanged; this was verified for `w d` and `v w w d` against real Hel.
- A **longer `⟦…⟧`** is an active region, with point after its last character (forward selection), as Emacs has it.
- **`⟦⟧`** (empty) is a bare point at that gap. A Hel override uses it whenever "before x" isn't what it means, e.g. the `d` drill (`Markk⟦⟧down`: point after the k, so `d` deletes it), and any goal where Hel leaves point after a character (`semi`, and possibly `ge` and `comma`; the oracle decides).

The oracle uses this same rule to turn starts and goals into Emacs point and mark, so the rule lives in one function that both share.

### Engine

The site's editing engine (`feed` and its helpers) gets a flavour flag on the state: `S.flavor = 'helix' | 'hel'`.

- **Helix path:** unchanged. This is a hard requirement; the existing drills must behave identically.
- **Hel path:** a separate dispatcher (e.g. `feedHel`) that reuses the shared helpers (`wNext`, `wPrev`, `findCh`, `findPair`, `textObj`, `applyEdits`, `norm`, the prompt and insert handling) wherever Hel matches Helix, and implements the differences. A separate dispatcher keeps the Helix `switch` untouched. *(My call; the builder may choose a different structure if the Helix path stays byte-for-byte unchanged in behaviour.)*
- **Selection model in Hel:** a selection is either *active* (a range, as in Helix) or *absent* (a point between two characters). The renderer draws an absent selection as a bar cursor in the gap. How that's stored is the builder's call: an `active` flag plus gap index, or converting to Emacs's point/mark internally.

Hel behaviour to model. These were verified against real Hel on 2026-12-09 where marked ✓; the rest come from `hel-keybindings.el` and the docs, to be confirmed by the oracle:

| Key | Hel |
|---|---|
| `w` `e` `b` (+ `W E B`) | select as in Helix ✓ (`w` from a point before "very" selects `very `) |
| `d` | active: cut ✓. Absent: delete the char **before** the point ✓ |
| `D` | active: delete without copying. Absent: delete the char **after** the point ✓ |
| `r` | active: as Helix. Absent: replaces the char before |
| `R` | replace with the last kill-ring entry (`hel-replace-with-kill-ring`; the keymap wins over the README's "char after") |
| Esc (normal) | clears the selection (`hel-normal-state-escape`), unlike Helix where it does nothing in normal mode |
| `v` | extend; `v w w d` deletes two words ✓ |
| `c`, `i`, `a`, `I`, `A`, `o`, `O`, Esc | as Helix ✓ (`e c final Esc`) |
| `x` / `X` | expand line selection down / up ✓ (`x d`) |
| `m` + `i`/`a` + object | mark text objects; also `mw` = `miw`, `mp` = `mip`, `m.` sentence, counts (`2mip`) |
| `mm` `ms` `md` `mr` | match bracket, surround, delete, change surround (as Helix) |
| `gg` / `G` / `ge` | buffer start / end; with a count `G` goes to line N |
| `gs` `gh` `gl` | first non-blank / line start / line end, **creating a selection** (README) |
| `gc` | `comment-dwim` (Helix drills use `C-c`). With a line selected it comments the region; with no selection it adds an end-of-line comment, so Hel comment drills select the line first (`x g c`) |
| `?` | search backward |
| `M-*` | search pattern without word bounds |
| `_` | trim whitespace from selection |
| `M-c` | copy selection up |
| `S` | split selections on regexp (Helix `S`) |
| `K` / `M-K` | keep / remove selections matching regexp (only with multiple cursors) |
| `,` | remove other cursors (only with multiple cursors) |
| `[ SPC` / `] SPC` | blank line above / below |
| `u` / `U` | undo / redo |
| `:` | `M-x` (not a command line) |
| `zx` / `ZZ` | save |

Not in Hel: `C-a`/`C-x` increment, `A-.` repeat find, the Space menu, `q`/`Q` macros, `A-d` (use `D`), `g .`, `:w` and `:reflow` (use `zx`, and `gq` to fill a paragraph). In Hel mode, an unmodelled or non-Hel key does nothing and sets the existing "miss" hint, as an unknown key does today.

### Drill-by-drill disposition

This is the builder's first pass for the plan; the oracle has the final word.

- **Unchanged:** most of stages 1–6. `w d`, `v w w d`, `e c…`, `x d`, `x x x d`, `x y p`, `J J`, `f`/`t`, `/`, `* n`, `C`, `%s`, `A-s`, the surround drills.
- **Override:**
  - `d`: start becomes `Markk⟦⟧down`, and the explanation teaches Hel's "no selection, so `d` deletes the char before".
  - `map`/`mip`-style drills: offer the shorter `mp` form as the Hel solution.
  - `cmt`/`uncmt`: `gc`.
  - `uU`: check `v gl M-\``; if `gl` already selects in Hel, `gl M-\``.
  - `ge`: Hel's `ge` goes to end of buffer, not end of file the way Helix's does. Re-target it.
  - Tutorial lessons that say something false in Hel get Hel overrides:
    - "The cursor is a selection" becomes "No selection, a point".
    - The step claiming Esc does nothing in normal mode changes, because in Hel Esc clears the selection.
    - In "Recipes", the advice "gotos only move, press `v` first" changes, because Hel's `gs`/`gh`/`gl` select.
    - "Names for the keys" drops Space, `Ctrl-c`, `Ctrl-a`, `Alt-.` and `g .`, and adds Hel's (`m`, `g c`, `z x`, `:` for M-x).
- **Skip (`hel:false`):** `incr`, `alt.`, `r-file`, `r-buf`, `r-grep`, `r-clipy`, `r-clipp`, `r-gdot`, `r-rec`, `r-play`, `r-pal`.
- **Recall stage in Hel ("Chords by heart"):** `r-redo` U; `r-w` becomes `z x`; `r-reflow` becomes `g q`; `r-gw` `g w`; `r-para` `] p`; `r-altd` becomes `D`. Add Hel recalls: `M-x` via `:`, `C-p` to cycle the kill-ring after a paste, `g c` comment, `m m` matching bracket. *(My call: Hel's defaults only, never Mike's own config, so the site serves any Hel user.)*
- **Hel-only drills (a few, in the existing stages):** `D` delete-after, `mw`, `mm`, `[ SPC`, `_` trim.

### The oracle test

`tests/hel-oracle.mjs` (Node, no dependencies beyond Node itself):

1. Loads `public/index.html` and pulls out `STAGES` and `TUTORIAL` (by evaluating the script in a stub DOM, or by splitting the inline script so the data block can be imported; the builder's call).
2. For every drill that exists in Hel (Hel-merged, recall drills excluded since they have no buffer), it writes an Elisp case: the start text, the start point and region (converted to Emacs 1-based positions), and the solution keys translated to `kbd` syntax (`A-` → `M-`, `Esc` → `<escape>`, `Space` → `SPC`, `Enter` → `RET`, and typed characters as themselves).
3. It runs `/Applications/Emacs.app/Contents/MacOS/Emacs --batch` once for all cases, with `package-initialize`, `(transient-mark-mode 1)` and `(hel-mode 1)`, each case in a real buffer (`switch-to-buffer`) in `text-mode`, keys run with `execute-kbd-macro`. `transient-mark-mode` is essential: batch Emacs turns it off, and without it Hel drops every selection. This harness shape was proven on 2026-12-09.
4. It compares Hel's final buffer text (and region or point, where the drill checks a selection or head) to the drill's goal. It also runs the same keys through the browser engine's Hel path and compares that too. A mismatch fails, naming the drill, both results and the Hel version.
5. It prints the Hel package version it tested against. When Hel updates, run it again.

Tutorial steps have no goal of their own. They're checked as a chain sharing a buffer, comparing the browser engine's Hel path with real Hel after each step.

Comment drills run in a major mode that has comment syntax (e.g. `conf-mode` or `yaml-mode`-like with `#`), not `text-mode`, so `comment-dwim` behaves as it would on a config file.

## Left to the builder

- Internal representation of Hel's point/selection, and the exact Hel status-line labels (read them from `hel-vars.el`/`hel-core.el`).
- How the oracle extracts the drill data from the HTML.
- Exact wording of Hel overrides and of the rewritten tutorial lesson, in the site's existing voice (plain, short, second person).
- Styling of the switch and the "in Helix" chip, from the existing tokens.
- Which of the "modelled neighbours" to include beyond what drills use.
