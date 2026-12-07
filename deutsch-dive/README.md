# DeutschDive · der tägliche Tauchgang

By [Jens-Lyn](https://github.com/Jens-Lyn) · [Repository](https://github.com/Jens-Lyn/vidya)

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

For large-scale content, rarity can be derived automatically from German word
frequencies (e.g. the `wordfreq` library's German data) instead of hand-assigned
points.
