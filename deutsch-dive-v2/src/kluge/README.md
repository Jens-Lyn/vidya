# Kluge entry import

## Source and scope

The source is the user-supplied 22nd edition (1989), edited by Elmar Seebold, of *Kluge, Etymologisches Wörterbuch der deutschen Sprache*. The two supplied PDFs contain dictionary content on PDF pages 71–892 (printed pages 1–822). Front matter and trailing advertisements were excluded.

The PDF, OCR transcript, definitions, and etymology text are not redistributed in this repository. The JSON files contain only headwords, POS/gender, page coordinates, normalized keys, target categories, and factual validation metadata. Broader distribution of the Kluge-derived facts still requires a licensing review.

DWDS lemma/POS evidence comes from the official DWDS lemma database, CC BY-SA 4.0, Digitales Wörterbuch der deutschen Sprache, Berlin-Brandenburgische Akademie der Wissenschaften. DWDS frequency classes are retained only as review metadata; they are not Zipf scores. German Wiktionary sections provide an independent POS and noun-gender check. Wiktionary content is CC BY-SA; only the validated headword, POS/gender, and source URL are stored here.

## Aggregation and page cleaning

The OCR pass recognized primary headwords and explicit secondary headwords with POS markers. It preserved hyphens and homograph markers, restricted extraction to the dictionary page range, and retained rejected rows for review.

- Raw recognized rows: **12,746**.
- Page-bound/alphabetical-order accepted rows: **12,429**.
- Page-filter review rows: **317** (270 outside page bounds, 47 order failures).
- Primary headwords use page bounds and a longest nondecreasing alphabetical-order check. Secondary headwords use page bounds and independent source checks because variants need not be alphabetically ordered.

OCR headers and order are evidence, not proof. Invalid headers, uncertain spellings, homographs, and ambiguous rows are quarantined rather than repaired by guessing.

The portable parser is `../../kluge-ocr.js`. Given the two OCR page directories, reproduce the external raw outputs with:

```sh
node deutsch-dive-v2/kluge-ocr.js /tmp/kluge-ocr \
  1=/path/to/part-1/pages \
  451=/path/to/part-2/pages
```

The numeric prefix is the global PDF page of each directory's `page-1.md`. The command writes `candidates-initial.json`, `candidates-accepted.json`, `candidates-rejected.json`, and `filter-report.json` only to the named external directory; it refuses to write raw OCR anywhere inside the repository. On the supplied parts, the JavaScript implementation matched the original parser's accepted and rejected sequences exactly: 12,746 input rows, 12,429 accepted, and 317 rejected. `test-kluge-ocr.js` covers mocked primary/secondary headwords, page bounds, ordering, and output safety.

## Merging and deduplication

Source matching folds case, German umlauts, ß, and other Unicode diacritics for lookup. Game-bank deduplication uses the game's exact normalization, which folds German umlauts and ß but does not silently fold unrelated letters such as `ç`. This distinction is covered by a regression test using `Aperçu`.

The matcher separates:

- exact existing game-bank duplicates: **8,087 rows**;
- DWDS-unmatched rows, POS mismatches, spelling variants, homograph ambiguity, and homograph collisions;
- reference-only alias proposals: **84**, never automatic aliases;
- explicit secondary/variant groups: **20 otherwise verified rows quarantined as a group**, including both sides when both were candidates.

The first independent DWDS/POS pass produced 878 possible imports. German Wiktionary then confirmed 451 and quarantined 427 for missing entries, POS mismatches, gender mismatches, or multiple genders. After variant-group quarantine, the automatic import contains **431 canonical entries** and **595 category assignments**. The complete review queue contains **4,097 rows**; rejected and uncertain rows are not silently deleted.

## Cleaning and build boundary

Automatic targets are limited to `der`, `die`, `das`, `verben`, `adjektive`, `b`, `s`, `sch`, `umlaut`, and `lang`. No animal, food, person, city, or other semantic category is inferred from etymology text.

`entries.json` is canonical-only. Each row names its exact targets, and `kluge-source.js` rejects unsupported targets, POS/gender mismatches, category-filter violations, duplicate headwords/category keys, missing provenance, and unreviewed rows. The build adds only those explicit targets. It does not append these rows to the legacy CSVs, so it does not generate unreviewed plurals, participles, compounds, derivations, comparatives, or dative plurals.

Generated `data/*.js` files include a `klugePack` provenance index. It lets a later build distinguish its own prior imports from a new collision; a non-Kluge existing answer or alias causes a build error instead of being overwritten. Alias proposals and review rows are never loaded by the build.

Final target counts:

| Category | Added |
| --- | ---: |
| der | 97 |
| die | 83 |
| das | 54 |
| verben | 59 |
| adjektive | 115 |
| b | 32 |
| s | 61 |
| sch | 45 |
| umlaut | 47 |
| lang | 2 |
| **Total assignments** | **595** |

## Scoring

Existing OpenSubtitles Zipf thresholds, common-word overrides, category fallbacks, manual reviews, and gems are unchanged. DWDS classes and Wiktionary metadata do not automatically rescore an answer. The before/after audit covers all 22 categories and both Dive and Cruise curves in `../../SCORING_AUDIT.md`.

## Files and verification

- `entries.json` — verified canonical import rows and source URLs.
- `review-queue.json` — sanitized rejected/uncertain rows with reasons.
- `duplicates.json` — confirmed existing-bank duplicates.
- `alias-proposals.json` — review-only alias suggestions; `automaticAlias` is always false.
- `report.json` — aggregation, validation, dedupe, and import counts.

Run the read-only pre-import plan against a clean pre-import bank:

```sh
npm run audit:kluge -- plan
```

After building, verify every intended key and provenance index, regenerate twice, and run the complete checks:

```sh
npm run audit:kluge -- verify
npm run build
npm run build
npm test
npm run audit:scoring -- --json
```

`plan` and `verify` never write game data. `plan` is intended for a clean pre-import bank; after import, use `verify` because existing Kluge keys are expected.
