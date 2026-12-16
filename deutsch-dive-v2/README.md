# DeutschDive · der tägliche Tauchgang

A Krillion.io-style daily word game for learning German: 7 prompts a day,
25 seconds each, one typed answer in German. The rarer the German word you
produce, the more points (and the deeper you dive). Daily prompts are seeded
by date, so everyone gets the same dive.

## Run

Open `index.html` in any modern browser. No server, no dependencies.

## Files

- `index.html` — screens (start / game / results)
- `style.css` — deep-sea theme
- `game.js` — prompt bank, daily seeding, timer, scoring, answer validation

## Answer validation

- Case-insensitive, whitespace-tolerant.
- Umlauts are folded: `ä→ae`, `ö→oe`, `ü→ue`, `ß→ss`, so `schön` and `schoen`
  both match.
- Article prompts (`der/die/das`) require the article in the answer; a bare
  noun gets a hint instead of points.

## Extending content

Add entries to `PROMPTS` in `game.js`. Each prompt:

```js
{
  text: "Nenne ein deutsches …!",
  hint: "English hint for learners.",
  answers: { wort: 10, selteneswort: 60, raritaet: 100 },
  // article: "der"  // optional: require „der Wort“ format
}
```

Points map to tiers: 10 Alltäglich, 15 Häufig, 30 Gebräuchlich, 60 Selten,
85 Äußerst selten, 100 1 von einer Krillion.

Rarity is derived from real German word frequencies: `build.js` scores each
word by its zipf frequency in `src/freq-de.json` (OpenSubtitles 2018 German
top-50k, the corpus family behind the `wordfreq` library), falling back to
length bands for words outside the list. Re-run `node build.js` after editing
the CSVs to regenerate `data/*.js`.

## Modes

- **SoloDive / TeamDive** — the daily dive: 7 date-seeded prompts, same for
  everyone. TeamDive keeps a local leaderboard.
- **Üben** — practice: 7 random categories every run, no date seed.
- **Wettbewerb** — local two-player race on the same daily seed: players
  alternate prompts; higher score wins, tie broken by faster total answer time.
- **Schnuppertauchen / Tieftauchen** — beginner subset (15 categories) vs all 22.

Depth milestones at 1000 m, 4000 m and 10 000 m show a creature/zone card and
pause the timer until dismissed.

## Tiefstand (word vault)

The 🫧 Tiefstand button on every prompt opens the vault: all ≥85-point answers
from every category (baked into `data/vault.js` at build time, identical for
all players) plus your own accepted rare answers (≥60 points, saved in
localStorage). The timer keeps running while the vault is open.

## Class report export

"Bericht exportieren" on the results screen downloads a JSON report (score,
depth, per-prompt answers, team ranking) and copies it to the clipboard.
