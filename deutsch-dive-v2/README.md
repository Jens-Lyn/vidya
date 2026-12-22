# DeutschDive / DeutschCruise · der tägliche Tauchgang / die tägliche Kreuzfahrt

A Krillion.io-style daily word game for learning German: 7 prompts a day,
25 seconds each, one typed answer in German. Two game modes share the same
prompt data:

- **DeutschDive** — the rarer the German word you produce, the more points
  (and the deeper you dive). Daily prompts are seeded by date, so everyone
  gets the same dive.
- **DeutschCruise** — inverted scoring: the more common the word, the more
  points. Sail KM Bismarck, historical cruisers, and joke craft across oceans,
  farther and farther from Germany. Switch modes via the button in the lower right corner.

## Run

Open `index.html` in any modern browser. No server, no dependencies.

## Files

- `index.html` — screens (start / campaign / game / results) and dive/cruise console
- `style.css` — pixel-art metal console theme, cruise variant, campaign cards, responsive layout
- `graphics.js` — seven Dive and seven Cruise sprites, pixel ocean/sea, minimaps, answer effects
- `game.js` — prompt bank, timer, answer validation, mode switching, feedback, and save UI
- `game-core.js` — shared seeded selection, scoring curves, progress, and milestone constants
- `campaign.js` / `CAMPAIGN.md` — deterministic story-site selection, progress, retries, and content-replacement guide
- `campaign-art.js` — original code-drawn pixel silhouettes for every campaign site
- `campaign-source.js` / `src/campaign/questions.json` — authored bank, typed, find-word, categorization, reading, and etymology tasks merged at build time
- `src/campaign/content.json` / `data/campaign.js` — reviewable campaign source and its generated static output
- `save.js` / `SAVE_DATA.md` — versioned local saves, migrations, checksums, backup recovery, and export/import
- `game-bank.js` / `validate-game-bank.js` — strict generated-bank parser and CI validator
- `audit-game-bank.js` — full structural, scoring, overlap, and content-review audit
- `balance-simulator.js` — deterministic daily/practice and Dive/Cruise balance simulations
- `entry-pipeline.js` — aggregation, entity resolution, cleaning, rarity, and tiering
- `medizin-import.js` — deterministic bulk-list cleaning, POS/gender inference, target deduplication, and dry-run reports
- `manual-entries.js` / `src/manual-entries.csv` — validated explicit answers that bypass automatic derivation
- `reports/medizin-import-summary.json` — bulk-import counts and every unplaced row
- `people-entry-policy.js` / `PEOPLE_ENTRY_RULES.md` — conservative nationality/birthplace rules, identity deduplication, and no-apply people review
- `adapters/` — read-only dictionary, taxonomy, place, thesaurus, and PhonD2 source adapters
- `pipeline-plan.js` — dry-run impact reports and validation gates between stages
- `pipeline-cli.js` — plans or runs the pipeline from JSON source snapshots and review files
- `src/entry-reviews.json` — reviewed aliases, exclusions, rarity decisions, and gems for the game build
- `test-pipeline-plan.js` — dry-run, stage-gate, ambiguity, and no-write tests
- `test-adapter-cli.js` — fetch CLI, snapshot-output, and credential-safety tests
- `test-phond2.js` — PhonD2 parsing, filtering, deduplication, and pagination tests
- `test-pipeline.js` — pipeline, CLI, generated-data, and alias-scoring tests
- `test-medizin-import.js` — bulk-list cleaning, classification, deduplication, determinism, and overwrite-safety tests
- `test-manual-entries.js` — manual-entry validation and generated-bank synchronization tests
- `test-recognition.js` — golden grader cases, all-category smoke tests, and stemming/suggestion boundaries
- `test-graphics.js` — headless canvas, pixel-effect, and DOM smoke tests (dive + cruise)
- `test-game-bank.js` — adversarial validator, audit, CLI, and legacy-regression fixtures
- `test-balance-simulator.js` — deterministic simulation, sampling, and real-bank tests
- `test-save.js` — migration, corruption recovery, failed-write, and import/export tests
- `test-campaign.js` — campaign content, deterministic selection, progress, retry, and ending tests
- `test-game-runtime.js` — executed controller, generated-data, feedback, mode, campaign, Fundarchiv, and save-UI smoke tests

## Pixel-art console

The presentation uses original, code-drawn pixel assets inspired by the compact
sprites and metal interfaces of early-1990s strategy games. The 192×72 Type IX
submarine sprite (Dive mode) uses a blunt bow, tapered twin-shaft stern, stepped
tower, flat railed deck, paired guns, and rust-brown lower hull. The 192×72
KM Bismarck sprite (Cruise mode) features a dark grey hull, reddish-brown
anti-fouling, four mirrored twin turrets, one raked funnel, and a stepped forward
command tower, aligned with an animated waterline. A low-resolution canvas renders the ocean or sky-and-sea horizon,
zone-specific creatures, particles, and answer bursts with nearest-neighbor
scaling. The sidebar includes a live depth/distance gauge, minimap, and
zone/ocean indicator. No image assets, fonts, or runtime dependencies are
downloaded.

Animation runs at a restrained 12 fps. Correct answers produce tier-colored
cross/diamond pixels and a stepped score pop; errors use short red glitch
pixels. Square/triangle chiptune cues distinguish normal answers, 100-point
gems, and milestones. The ship bob uses integer translation rather than
subpixel rotation. `prefers-reduced-motion` disables the animation loop, score
count-up, and CSS transitions while preserving one static feedback frame.
Muting prevents new effect oscillators and suspends speech; unmuting restores
requested ambient audio. Run `node test-graphics.js` and `node test-audio.js`
for the headless checks.

### Sprite cycling

Click or tap the submarine/cruiser sprite to cycle to the next cosmetic skin.
The canvas is also keyboard-accessible: focus it and press Enter or Space. There
is no separate sprite selector, and cycling does not affect scoring or movement.
Each mode remembers its own position while the page is open.

- **Dive:** Type IX → Gato-class → Kaichū → V-class → M-class → Yellow Submarine → Sperm Whale → Type IX.
- **Cruise:** KM Bismarck → USS Iowa → HMS Dreadnought → CSS Virginia → USS Monitor → Rubber Duck → Flimsy Raft → KM Bismarck.

The historical and joke skins are stylized pixel-art concepts drawn on the same
192×72 canvas as the original sprites; they do not change hitboxes or game mechanics.

### Reference-based skin details

Relative hull lengths are stylized for readability, not exact meter scaling.

- **Dive:** Gato-class is longest, followed by Kaichū, V-class, and the short
  coastal M-class. Gato uses a dark lower hull, twin propeller assemblies, and
  the requested SS-214 concept marking. Kaichū uses gray over a broad red lower
  hull, three mast tubes, and 033. V-class uses a black hull, light deck edge,
  two masts, and antenna wires. M-class uses a low sail, gray over reddish-brown,
  and the optional M-172 marking. The British HMS M-1 guide is not used as a
  Soviet Malyutka reference.
- **Cruise:** USS Monitor is shortest, followed by CSS Virginia, HMS Dreadnought,
  KM Bismarck, and USS Iowa. The default KM Bismarck skin has a dark grey hull,
  reddish-brown anti-fouling, a clipper bow, four mirrored twin main turrets,
  three visible secondary twin mounts, scattered AA guns, one raked funnel, two
  masts, a massive forward command tower, a smaller aft tower, and deck railings.
  Iowa has three triple turrets (two forward, one aft), two wide funnels, radar,
  stern aviation fittings, a dark boot-top over a red underwater hull, and a 61
  bow marking. Dreadnought has five twin turrets (one forward, two aft, and two
  wing), two equal funnels, fore and aft pole masts with yards, a black hull, red
  underwater hull, and a clipper-bow overhang. Virginia has a continuous sloped
  casemate, two flagpoles, one stack, and a ram. Monitor's deck extends in both
  directions; its turret has one completely flat roof and two ports with no
  protruding barrels, plus a tiny pilothouse, short stack, two vent boxes, and
  three signal flags.
- **Joke Dive:** Yellow Submarine faces right with a stubby rounded yellow
  capsule hull, one horizontal red stripe, a simple highlight, a white midships
  tower with a pink-and-blue circle, exactly three red-white stacks, and one
  evenly spaced row of six red-brown portholes. It has no guns, periscopes,
  masts, railings, or marked waterline. Sperm Whale faces left with a massive
  blunt rectangular head making up roughly a third of its body, an S-shaped
  blowhole at the front-left, a narrow underslung jaw with a pale patch line,
  and a small paddle-shaped flipper. Its low rounded dorsal hump sits about
  two-thirds back, followed by knuckles, a narrow tail stock, and broad notched
  flukes. Dark gray-brown skin uses darker wrinkle rows along the flanks and
  tail stock, with limited pale patches around the jaw and belly.
- **Joke Cruise:** Rubber Duck has a chunky yellow blob body with a broad flat
  base, a centered round head, two high black dot eyes, a broad centered orange
  beak with a mouth line, two raised rounded wing bumps, and a small pointed
  tail flick. Flimsy Raft uses a low square rectangle of tan bamboo logs with
  dark lashings, one slender central wooden mast, a large slightly baggy
  off-white rectangular sail with circular patches, a rear wooden platform, a
  barrel and container, and only two simple rigging lines. Both joke Cruise
  sprites use the shared y=50 internal waterline and subtle wave pixels.

For the historical skins, reference conflicts are resolved in favor of the
attached pictures: Iowa shows two funnels rather than one, and Dreadnought's
top-down view supports one forward, two aft, and two wing turrets rather than
three forward. Monitor's small stack, pilothouse, and second vent box follow the
written description where the picture is ambiguous. Flags are neutral signal
shapes rather than national insignia. For the four joke skins, the newer written
descriptions take precedence over the earlier reference pictures.

Surface-ship placement is waterline-aligned rather than using a fixed top offset.
At zero progress, each sprite's internal waterline meets the 52% ocean horizon;
progress adds at most 8px of downward drift. The offset is 50px on desktop and
25px on smaller canvases, preserving the alignment as the sprite scales.

Markings are cosmetic. SS-214 follows the requested USS Drum concept; the supplied
profile alone did not confirm that identity. M-172 is optional historical flavor,
not a marking visible in the supplied M-class reference.

## Answer validation

- Case-insensitive, whitespace-tolerant, and NFC-normalized before folding, so
  composed and decomposed Unicode input match consistently.
- Umlauts are folded: `ä→ae`, `ö→oe`, `ü→ue`, `ß→ss`, so `schön` and `schoen`
  both match.
- Article prompts (`der/die/das`) require the article in the answer; a bare
  noun or a wrong article gets a hint instead of points.
- `verben`, `steigerung`, `modalverb`, `verbpraep`, and `dativplural` require
  exact category-valid answers; stemming is disabled for these prompts.
- Reviewed aliases resolve to one canonical answer, inherit its points, and are
  displayed as that canonical answer. For example, `Orca` and `Killerwal` both
  resolve to `Schwertwal`.
- Remaining non-article prompts allow unique suffix-based stem matches; bare
  prefixes and ambiguous stem matches are rejected.
- Typo suggestions require at least four characters and one unique best
  candidate. Maximum edit distance is 1 below eight characters and 2 from eight
  characters; suggestions never award direct points.

Run `node test-recognition.js` for synthetic grader cases, canonical and negative
smoke tests across all 22 categories, every bank alias, compound parsing, unique
suffix stems, and bare-prefix/ambiguous-stem rejection.

## Data format

`data/<slug>.js` files are generated by `node build.js` (never hand-edit). Each
pushes one prompt in a compact single-line format:

```js
window.PROMPTS.push({"text":"…","pack":"hund:30|katze:60|…","show":{"irregular":"Form"}});
```

- `pack` — all canonical `key:points` pairs joined by `|`, parsed once at load.
- `aliasPack` — optional `alias:canonicalKey` pairs; aliases are not duplicate
  entries in `pack`.
- `compounds` — compressed compound entries, synchronized with `pack` so
  load-time expansion cannot restore stale scores or excluded answers.
- `gem` — optional canonical key of the single approved Krillion gem.
- `show` — only keys whose display differs from the runtime fallback: reverse
  umlaut folding, noun capitalization after `der`/`die`/`das`/`den`, and the
  category's fallback capitalization. Explicit attested or generated displays
  are preserved exactly and are never recapitalized by `caps`.

Points map to tiers: 10 Alltäglich, 15 Häufig, 30 Gebräuchlich, 60 Selten,
85 Äußerst selten, 100 1 von einer Krillion.

Rarity is derived from real German word frequencies: `build.js` scores each
word by its zipf frequency in `src/freq-de.json` (OpenSubtitles 2018 German
top-50k, the corpus family behind the `wordfreq` library), falling back to
length bands for words outside the list. Fallbacks use attested display forms
and count Unicode letters only; normalized `ae`/`oe`/`ue`/`ss` answer keys do
not inflate letter counts or prove umlaut membership. Re-run `node build.js`
after editing the CSVs and `src/entry-reviews.json` to regenerate `data/*.js`.

Run `npm run audit:scoring -- --json` for the read-only audit of every category,
compressed compounds, and Dive/Cruise mode curves. The latest cross-corpus
findings, manual-review candidates, attribution, and before/after report are in
[SCORING_AUDIT.md](SCORING_AUDIT.md). DWDS/Leipzig disagreements are not
automatically mapped onto the existing Zipf thresholds.

## Open-licence entry additions

The attached books, library titles, and earlier candidate lists were used as
candidate leads only. No definitions or other expressive text from
all-rights-reserved editions are copied. Every imported form below was independently checked for meaning and POS
against these open pages, and for category compatibility and absence from the bank:

| Form | Bank placement | Open evidence |
| --- | --- | --- |
| `Sacklpicker` | `der`, `s` | [Wiktionary: Sacklpicker](https://de.wiktionary.org/wiki/Sacklpicker), masculine; its references include *Der kleine Wappler* |
| `Akute-Phase-Reaktion` | `lang` | [Wikipedia: Akute-Phase-Reaktion](https://de.wikipedia.org/wiki/Akute-Phase-Reaktion) |
| `Akute-Phase-Proteine` | `lang` | [Wikipedia: Akute-Phase-Reaktion](https://de.wikipedia.org/wiki/Akute-Phase-Reaktion), including plural usage |
| `Aktivitätshypertrophie` | `lang`, `umlaut` | [Wikipedia: Hypertrophie, Formen](https://de.wikipedia.org/wiki/Hypertrophie#Formen) |
| `Allgemeinanästhesie` | `lang`, `umlaut` | [Wiktionary: Allgemeinanästhesie](https://de.wiktionary.org/wiki/Allgemeinan%C3%A4sthesie), feminine |
| `Tonsillitis`, `Tonsillitiden` | `die` | [Wiktionary: Tonsillitis](https://de.wiktionary.org/wiki/Tonsillitis), feminine singular and attested plural |
| `Urtikaria` | `die` | [Wikipedia: Nesselsucht](https://de.wikipedia.org/wiki/Nesselsucht), medical meaning and feminine singular usage |
| `der Oasch → der Arsch` | `der` alias | [Wiktionary: Arsch](https://de.wiktionary.org/wiki/Arsch), whose translation list includes Viennese `Oasch` |

No unattested regularized plurals were imported; `die Urtikariaen` is explicitly
excluded rather than inferred from the singular.

Wikimedia text is available under [CC BY-SA 4.0](https://foundation.wikimedia.org/wiki/Terms_of_Use/en).
The new lexical records and adaptations in this section are provided under the
same licence, with attribution to Wikimedia contributors. Candidates without
open evidence, reliable spelling, compatible categorization, or a clear sense
relationship were excluded.

## User-confirmed bulk list import

The user supplied `Medizin.txt` and explicitly confirmed both form validity and
permission to reuse the list for a bulk import. This is separate from the
open-evidence additions above: the bulk classifier uses deterministic surface
rules and does **not** claim independent lexical verification.

`medizin-import.js` defaults to a dry run and writes a JSON report without
changing the bank. `--write deutsch-dive-v2/src/manual-entries.csv` applies the
same report to the explicit manual-entry source. Overwriting an existing manual
file requires explicit `--force`; even with `--force`, an empty plan cannot replace
a non-empty file. The raw upload is not committed; the resulting
[manual entries](src/manual-entries.csv) and [compact review
report](reports/medizin-import-summary.json) are checked in.

| Metric | Count |
| --- | ---: |
| Input rows | 25,593 |
| Rejected rows | 7,102 |
| Forms with new placements | 16,335 |
| New category placements | 29,491 |
| Existing placements skipped | 1,262 |
| Existing-only forms | 582 |
| Forms left unplaced | 1,571 |

Rejections comprise 1,354 abbreviations, 1,868 direct-Latin candidates, 2,297
multiword rows, 1,410 multi-form rows, 91 affixes, and 82 other formatting or
alternative rows. Exact forms already attested in the curated noun bank and
recognized German medical suffixes are not rejected merely for having Latin-looking
endings.

| Category | New answers |
| --- | ---: |
| `b` | 748 |
| `s` | 1,513 |
| `lang` | 6,936 |
| `der` | 1,742 |
| `die` | 9,274 |
| `das` | 1,492 |
| `verben` | 69 |
| `adjektive` | 2,411 |
| `sch` | 964 |
| `umlaut` | 2,448 |
| `kompositum` | 1,894 |

Classification rules:

- Explicit `m`/`f`/`nt`/`n`/`pl`/`adj`/`v` labels take precedence over inference.
- Verb/adjective suffix models and noun-gender suffix models are learned from the
  existing curated CSVs. High-precision gender rules and nominalized verbs such as
  `Atmen` are applied before the statistical backoff; unknown genders stay unassigned.
- Comparatives require a curated exception or a positive adjective stem with regular
  or umlaut formation. Separable-verb placement requires an explicit verb label or an
  unambiguous `-ieren` infinitive. No unsupported `steigerung` or `trennbar` rows were added.
- OCR emphasis markers and unambiguous syllabification slashes are removed. Abbreviations,
  direct-Latin candidates, multiword/multi-form rows, affixes, and unsafe formatting are excluded.
- Every placement is checked with `categoryViolation` and deduplicated against the
  answers and aliases in its target category. For example, `adlreinolstaltisch` is included
  in `adjektive`, `lang`, and `sch` under the confirmed surface rules.

Only explicit submitted forms are present in `manual-entries.csv`; these rows do not
trigger automatic plurals, declensions, comparatives, or participles. The build validates
their categories, points, displays, and normalized uniqueness, and repeated rebuilds are
byte-identical. The 1,571 rows that fit no category without guessing a gender or meaning
are listed individually in the compact report rather than silently imported or discarded.

## Game-bank quality tools

```sh
npm run validate:bank -- --max-warnings 0
npm run audit:bank
npm run simulate:balance -- --rounds 1000 --seed 424242
```

`validate:bank` fails on malformed generated JavaScript, duplicate or
non-normalized keys, normalization collisions, reserved delimiters, invalid
points, broken aliases, compound/pack drift, orphan display forms, manifest
mismatches, invalid gems, and category-rule violations. CI also rebuilds the
banks and requires the generated files to remain unchanged.

`audit:bank` scans every answer and writes [GAME_BANK_AUDIT.md](GAME_BANK_AUDIT.md)
plus [reports/game-bank-audit.json](reports/game-bank-audit.json). The current
scan covers 521,551 answers with zero structural errors or warnings. It records
46,981 intentional cross-category shared keys, 23,619 category-specific score
conflicts for review, and 63 non-blocking content/corpus review cues: 49
reconstructed-display checks, 11 corpus-coverage checks, and three single-tier
categories. Shared master-word answers are not automatically duplicates.

The audit and generator corrections in this change:

- Canonicalized 28,105 legacy adjective keys and merged 22,190 net duplicate
  entries without inventing new normalized answers. The guarded declension
  migration removed 3,249 stale generated forms and added 3,117 corrected ones.
- Migrated 41,248 legacy dative-plural answers from `die` to the required `den`
  before the later e-deletion prune below.
- Removed 27,601 preserved forms produced by uncurated `-el/-en/-er`
  e-deletion: 13,974 in `die`, 10,618 in `dativplural`, and 3,009 in `umlaut`.
  Duden verifies the correct plurals for [Lehrer](https://www.duden.de/rechtschreibung/Lehrer),
  [Mantel](https://www.duden.de/rechtschreibung/Mantel), and
  [Mäander](https://www.duden.de/rechtschreibung/Maeander_Windung), unlike the
  generated `Lehrr`, `Mantl`, and `Mäandr`. No replacement forms were invented;
  future corrections require attested, reviewed imports.
- Removed 17 comma-separated list-row occurrences, the invalid verb `sich`, and
  the formal-pronoun entry `achten Sie auf`; deduplicated curated verb lists.
- Raw CSV spellings now drive display provenance, including umlauts and `ß`;
  generated forms derive displays from raw stems. This added 2,180 participle
  answers to `umlaut` and removed 167 `lang` entries whose attested displays no
  longer exceed 15 letters. Every surviving score change was verified against
  its old/new display length; no unexplained rarity changes remain.
- Explicit displays are no longer recapitalized by `caps`, preserving names
  such as `Achim von Arnim` and lowercase derived verbs in `lang`.
- Quarantined all 12 file-level source-spelling conflicts across every category
  rather than silently choosing between normalized collisions.
- Added build-time delimiter cleaning and CI regression fixtures for every
  demonstrated defect. Remaining reconstructed-display and low-corpus-coverage
  items stay review-only rather than being automatically deleted.

`simulate:balance` uses the live `game-core.js` selection and scoring logic. It
writes [BALANCE_REPORT.md](BALANCE_REPORT.md) and
[reports/balance-report.json](reports/balance-report.json). The checked-in run
covers 32,000 rounds across 32 scenarios and reports score percentiles, tier
mix, category exposure, repeat answers, and milestone reach. Player knowledge
and answer weights are explicit assumptions, not measured human behavior or a
learning forecast; no balance changes are applied automatically.

## Entry pipeline

`entry-pipeline.js` implements the five content stages without runtime or
package dependencies. It is intended for adding new prompts and for auditing
existing ones; the current game build adopts its reviewed alias, exclusion,
rarity, and gem decisions through `src/entry-reviews.json`.

1. **Aggregation** — source adapters return noisy candidate rows. A row can be
   a string or an object with `value`, `id`/`sourceId`, and optional `canonical`
   or `aliasOf` fields. Source name and row ID remain in the output provenance.
2. **Merging** — answer keys fold case, whitespace, German umlauts, and `ß`.
   Entity comparison also folds other Unicode diacritics. Exact duplicates,
   configured aliases, explicit plural maps, and unambiguous automatic plural
   matches resolve to one canonical entry. Ambiguous or missing targets are
   not silently guessed; configured missing targets and alias cycles fail the
   build.
3. **Cleaning** — empty values, URLs, disambiguation pages, list/category
   headers, unsafe pack delimiters, explicit exclusions, and entries outside a
   programmatic `filter(entry)` are rejected with a reason. Optional
   `obscureBelow` prunes entries below a zipf threshold; it also prunes unknown
   frequencies, so use it only when the corpus covers the domain.
4. **Rarity** — corpus zipf scores use the same six point bands as the game.
   A common-word list and a domain-specific fallback are supported. LLM
   proposals remain pending until a reviewer approves them; approval requires
   `reviewer`, `proposedBy: "llm"` or `"manual"`, and `points` or `tier`.
5. **Tiering** — an approved gem names one cleaned canonical entry and a
   reviewer. It receives 100 points and `method: "manual-gem"`; no gem is
   selected automatically.

### Safe dry-run planning

`pipeline-plan.js` runs the same five stages behind independent validation
gates. A failure stops all later stages and raises `PipelineValidationError`
with the stage, structured issues, and completed gate results:

1. **Aggregation:** valid candidates, provenance, and conflicting source IDs.
2. **Merging:** unique canonical keys, valid alias targets, and alias collisions.
3. **Cleaning:** safe accepted keys and no accepted/rejected overlap.
4. **Rarity:** valid points, finite frequencies, and verified approvals.
5. **Tiering:** at most one approved 100-point manual gem.

The report separates new and existing entries, duplicate groups, new aliases,
proposed multi-form merges, ambiguous possible merges, rarity changes,
rejections, and warnings. Ambiguous plural matches are quarantined in
`ambiguousMerges`; they are not applied.
Every report has `applyApproved: false` and `gameBankWrites: "none"`.

Use `existingEntries` to compare canonical keys, points, and aliases, or
`existingAnswers` for a simple key-to-points object:

```json
{
  "existingAnswers": { "fisch": 30, "schwertwal": 60 }
}
```

For a generated bank, `existingBankRoot` loads the bank directly and reports only candidate canonical/alias matches, including categories and per-category points. Conflicting cross-category scores remain `points: null` in `scoreConflicts`. This option is dry-run-only; `run` rejects it. For individual or inflected forms, set `automaticPlurals: false` and `diacritics: false` to avoid convenience merges.

Print a complete report to stdout without creating files:

```sh
node pipeline-cli.js plan path/to/config.json
```

Or explicitly choose one report file:

```sh
node pipeline-cli.js plan path/to/config.json reports/tiere-plan.json
```

Planning ignores the config's `output` and `reviewOutput` fields. The second
form writes only the named report; neither form modifies a game bank. Reports
must use `.json`, cannot overwrite the config or source files, and cannot be
placed inside `src/` or `data/`. The existing `run` command and legacy
`node pipeline-cli.js <config.json>` behavior are unchanged except that
`existingBankRoot` configs are rejected. Run `node test-pipeline-plan.js` for
gate, ambiguity, CLI, bank-conflict, and no-write verification.

### Official source adapters

Fetch read-only snapshots with the Wikidata, Wiktionary, GBIF, GeoNames,
OpenThesaurus, DWDS, Leipzig, and PhonD2 adapters. See the [adapter guide](adapters/README.md)
for configuration, licensing, checkpoint, and review requirements.

```sh
npm run pipeline:fetch -- wikidata path/to/config.json
npm run pipeline:fetch -- wikidata path/to/config.json snapshots/wikidata.json
```

The first form prints to stdout; the second writes only the named snapshot.
Fetch outputs and checkpoints are protected from overwriting inputs or game
content. OpenThesaurus results are synonym review proposals, never automatic
alias assignments. No adapter modifies a game bank.

### People entries: policy before import

Wikidata can optionally enrich search results with bounded citizenship and birthplace claims. The separate `people-plan` command evaluates those claims using the rules in [PEOPLE_ENTRY_RULES.md](PEOPLE_ENTRY_RULES.md), deduplicates by stable identity, and quarantines ambiguous names, historical evidence, dual citizenship, unresolved birthplaces, and license questions. It always requires human review and has no apply mode.

```sh
npm run people:plan -- path/to/people-plan.json reports/people-plan.json
```

The policy defaults to full review. Structured QIDs/country codes are required; free-text nationality or birthplace labels are insufficient. See `test-people-policy.js` for mocked nationality, birthplace, deduplication, CLI, and no-write coverage.

### Run from source snapshots

The `plan` and `run` commands read existing JSON snapshots and do not make
network requests or call an LLM. Save source data as a JSON array or as
`{"entries":[...]}`; the `fetch` adapters above can create these snapshots.
Paths in the config are relative to the config file.

```json
{
  "sources": [
    { "name": "wikipedia", "file": "raw/tiere-wikipedia.json" },
    { "name": "wikidata", "file": "raw/tiere-wikidata.json" }
  ],
  "aliases": { "Orca": "Schwertwal", "Killerwal": "Schwertwal" },
  "plurals": { "Fische": "Fisch" },
  "exclude": ["Fisch (Begriffsklärung)"],
  "frequencyFile": "src/freq-de.json",
  "commonFile": "src/common-words.csv",
  "reviewsFile": "raw/tiere-llm-proposals.json",
  "reviews": {
    "schwertwal": {
      "status": "approved",
      "proposedBy": "llm",
      "points": 85,
      "reviewer": "your-name",
      "note": "Corpus undercounts this answer"
    }
  },
  "gem": {
    "status": "approved",
    "key": "Schwertwal",
    "reviewer": "your-name"
  },
  "output": "build/tiere.json",
  "reviewOutput": "build/tiere-review-queue.json"
}
```

Run `node pipeline-cli.js path/to/config.json`. The output contains canonical
entries, aliases, source provenance, rarity decisions, rejected entries with
reasons, and per-stage counts. `reviewOutput` is optional and contains unknown
or already pending entries with `suggestedPoints`; an LLM can fill `points`,
then a human sets `status: "approved"` and `reviewer`. `reviewsFile` is useful
for importing those proposals, while `reviews` can hold the manual decision
that overrides them.

### Review the existing game banks

`src/entry-reviews.json` has four per-category maps:

```json
{
  "aliases": { "tiere": { "Orca": "Schwertwal" } },
  "exclude": { "tiere": ["unwanted-entry"] },
  "rarity": {
    "tiere": {
      "schwertwal": {
        "status": "approved",
        "proposedBy": "manual",
        "points": 85,
        "reviewer": "your-name"
      }
    }
  },
  "gems": {
    "tiere": {
      "status": "approved",
      "key": "schwertwal",
      "reviewer": "your-name"
    }
  }
}
```

Pending decisions do not change the banks. Approved decisions are applied after
mechanical scoring, and an approved gem is applied last. Run `node build.js`,
then `node test-pipeline.js` to verify the module, CLI, generated data, and
actual game alias grader.

## Modes

- **SoloDive / TeamDive** (or **SoloCruise / TeamCruise**) — the daily run: 7
  date-seeded prompts, same for everyone. Team mode keeps a local leaderboard.
- **Üben** — practice: 7 random categories every run, no date seed.
- **Wettbewerb** — local two-player race on the same daily seed: players
  alternate prompts; higher score wins, tie broken by faster total answer time.
- **Schnuppertauchen / Tieftauchen** (or **Küstenfahrt / Hochsee**) — beginner
  subset (15 categories) vs all 22.
- **Wracks und Wörter** — a solo narrative campaign available only in Dive from
  the lower-left footer button, opposite the Cruise switch. See [CAMPAIGN.md](CAMPAIGN.md)
  for the site flow, Fundarchiv review loop, and instructions for replacing segments.

Depth milestones at 1000 m, 4000 m and 10 000 m show a numbered grammar card
and pause the timer until dismissed.

## DeutschCruise

Toggle between DeutschDive and DeutschCruise with the button in the lower
right corner of the console. The choice is persisted in localStorage.

**Inverted scoring curve** — common words score higher, rewarding core
vocabulary acquisition (A1–B1) over rare-word showing off:

| Word frequency | Dive points | Cruise points |
|---|---|---|
| Alltäglich | 10 | **100** |
| Häufig | 15 | **80** |
| Gebräuchlich | 30 | **60** |
| Selten | 60 | **40** |
| Äußerst selten | 85 | **20** |
| 1 von einer Krillion | 100 | **10** |

**Oceans replace depth zones** — distance from Germany (in nautical miles,
sm) is tied to score, just as depth is in Dive mode:

| Ocean | Distance | Character |
|---|---|---|
| Nordsee | 0–800 sm | Grey sky, calm sea |
| Ostsee | 800–2 000 sm | Light blue, gentle waves |
| Nordatlantik | 2 000–4 000 sm | Deep blue, open water |
| Südatlantik | 4 000–6 500 sm | Turquoise, bright horizon |
| Indischer Ozean | 6 500–9 500 sm | Warm dusk, long swell |
| Pazifik | 9 500–12 000 sm | Sunset purple, far from home |

**Ports replace depth milestones** — the same three grammar facts appear as
port calls: Brest (2 000 sm, das vs. dass), Dakar (6 500 sm, Fugen-s), and
Sydney (9 500 sm, Komma bei Infinitivgruppen).

**Visual overhaul** — a side-view KM Bismarck (dark grey hull, reddish-brown
anti-fouling, four mirrored twin turrets, one raked funnel) sits on the waterline
against a sky-and-sea horizon.
The minimap becomes a horizontal route chart with port markers. The console
theme shifts from abyssal darkness to naval blue-grey. Particles drift
horizontally like sea spray instead of rising like bubbles.

## Tiefstand / Stammwortschatz (word vault)

The vault button on every prompt opens your personal word collection. Dive
collects answers worth at least 85 points (Tiefstand); Cruise collects answers
worth at least 80 points (Stammwortschatz). Vaults and team leaderboards are
separate per game mode. The timer keeps running while the vault is open.

## Local save integrity

Settings, vault entries, and rankings use the versioned, checksummed store
documented in [SAVE_DATA.md](SAVE_DATA.md). Legacy local data is migrated
without deleting the old keys. A backup restores a rejected primary save, and
failed writes/imports leave the previous stored data untouched. The start
screen can export and import settings, vault/Fundarchiv entries, and rankings;
active rounds and the separate campaign-progress record are not resumed. See
[CAMPAIGN.md](CAMPAIGN.md) for the campaign storage key.

## Class report export

"Bericht exportieren" on the results screen downloads a JSON report (score,
depth, per-prompt answers, team ranking) and copies it to the clipboard.
