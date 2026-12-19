# Scoring audit — 2026-12-19

## Scope and decision

This audit covers all 22 categories, compressed compound answers, Solo/Team/Üben/Wettbewerb shared grading, Dive versus Cruise, Schnuppertauchen/Küstenfahrt versus Tieftauchen/Hochsee, and the personal-vault thresholds.

Two different kinds of findings were separated:

1. **Deterministic defects** in display forms, letter counting, category filters, and mode behavior were fixed and regenerated.
2. **Corpus disagreements** were recorded for manual review. They were not automatically converted into new rarity tiers.

No entries were added. The rebuild removed 8,761 answers that violate current category rules, lowered 28,847 scores that had been inflated by folded answer-key length, and raised 26 scores for four-letter cities. Total answers changed from 548,751 to 539,990. Existing corpus-band thresholds, common-word overrides, and manual review settings were not replaced by DWDS or Leipzig classes.

## Deterministic fixes

- Length fallback now uses the best attested display spelling rather than the normalized answer key. Thus `Gürteltier`, not `guerteltier`, determines length.
- `letterLength` counts Unicode letters only. Spaces, hyphens, and combining marks are not counted as additional letters.
- Current source spellings take precedence over legacy derived displays. Legacy derivation is used only when no source display exists.
- An attested `ä`, `ö`, or `ü` variant is preferred when sources contain folded and unfolded variants of the same key.
- Natural `ae`/`oe`/`ue` spellings are no longer blindly reversed. For example, `feuerpolizeilich` is not displayed as `feürpolizeilich`, and `Bauer` does not qualify as an umlaut answer.
- The umlaut prompt requires an actual `ä`, `ö`, or `ü`; ß alone does not qualify. Valid legacy entries such as `äußerst`, `Ödipus`, `während`, and `Äquinoktium` remain.
- Preserved base answers and aliases are checked against current category filters instead of bypassing them.
- Display serialization preserves attested folded forms when reverse-folding would change the spelling.
- Üben now uses the same eligible-category pool as daily play.
- The personal-vault threshold is 85 in Dive and 80 in Cruise; the Cruise empty-state text now uses the same value as the actual logic.

Examples of intended score corrections include `Gürteltier` 60 → 30, `ausschließen` 85 → 60, and four-letter cities such as `Bühl` and `Küps` 30 → 85. All 26 increases are four-letter cities under the existing short-city rule.

## Corpus evidence and manual-review boundary

### Existing corpus

The current banks use the 50,000-word OpenSubtitles 2018 German frequency list in `src/freq-de.json`, with curated common-word overrides and domain fallbacks. After the deterministic rebuild, the audit finds zero answers above their existing corpus-band score, zero common-list mismatches, zero invalid point values, zero category-filter violations, and zero compressed-compound score mismatches.

Coverage remains limited: depending on category, 72.99–100% of answers have no OpenSubtitles frequency and therefore depend on a fallback or manual decision. This is why a second corpus is useful, but also why unknown-frequency entries should not all be reset to one arbitrary tier.

### DWDS open lemma database

The offline second-opinion audit used the official [DWDS lemma database](https://www.dwds.de/lemma/list), downloaded from its [JSON endpoint](https://www.dwds.de/lemma/json): 283,759 rows with lemma, POS, frequency class, date, type, and URL.

**Attribution:** Digitales Wörterbuch der deutschen Sprache (DWDS), Berlin-Brandenburgische Akademie der Wissenschaften. The lemma database is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de). The DWDS-derived calibration tables in this report are provided under the same license. The 41 MB source download is not committed to the repository.

DWDS classes are rounded lemma-level classes, not the game's Zipf values. They do not distinguish homographs and are unavailable for some multiword expressions and unreliable lemmatizations. Calibration against matching OpenSubtitles entries showed overlapping distributions:

| DWDS class | Matching OpenSubtitles words | Median existing Zipf | 10th–90th percentile |
| --- | ---: | ---: | ---: |
| 0 | 186 | 2.84 | 2.66–3.43 |
| 1 | 2,690 | 2.85 | 2.65–3.33 |
| 2 | 8,816 | 3.01 | 2.68–3.65 |
| 3 | 6,197 | 3.47 | 2.82–4.30 |
| 4 | 1,672 | 4.29 | 3.40–5.18 |
| 5 | 154 | 5.63 | 4.53–6.35 |
| 6 | 27 | 6.46 | 4.61–7.05 |

Consequently, `DWDS class + constant` is not a safe replacement for the existing thresholds.

### Leipzig Wortschatz spot-check

A small, rate-spaced official-web-service lookup used `deu_news_2012_1M` (1,000,000 sentences; 16,898,449 tokens). Thirteen of fifteen targeted words returned matches; `Wombat` and `Apfelsine` were unmatched in that corpus. This was a spot-check, not a bulk harvest, and no Leipzig snapshot is committed.

**Attribution:** Leipzig Corpora Collection / Wortschatz Leipzig. The [usage terms](https://wortschatz-leipzig.de/en/usage) and API license metadata must be reconciled before reuse beyond this limited audit; the adapter therefore marks snapshots `licenseReviewRequired`.

### Review candidates, not automatic rescores

| Answer | Previous bank score | DWDS evidence | Leipzig spot-check | Review reason |
| --- | ---: | --- | --- | --- |
| Okapi | 15 | class 1 | 1 occurrence; rank 559,139; 0.059/million | Short fallback may understate rarity |
| Guppy | 15 | class 1 | 2 occurrences; 0.118/million | Short fallback may understate rarity |
| Schwertwal | 30 | class 1 | 3 occurrences; 0.178/million | Domain frequency differs from length fallback |
| Cranberry | 10 | class 1 | 3 occurrences; 0.178/million | Common-list/domain override needs review |
| ausschließen | 85 → 60 after letter fix | class 4 | 155 occurrences; 9.172/million | Corpus may not support the former high tier |
| gelten | 60 | class 5 | 1,230 occurrences; 72.788/million | Frequent in both second sources |
| rund | 60 | class 5 | 13,285 occurrences; 786.167/million | Strong frequent-word conflict |
| Berlin | 60 | class 5 | 6,682 occurrences; 395.421/million | Names need domain-specific treatment |
| eigen | 85 in `das` | class 5 | 58 occurrences; 3.432/million | DWDS and Leipzig disagree; manual decision required |
| Nudeln | 10 | class 1 | 41 occurrences; 2.426/million | News corpus undercounts spoken/food language |
| Pasta | 85 | class 3 | 22 occurrences; 1.302/million | Food-domain frequency is corpus-sensitive |

These examples demonstrate systematic fallback risk in both directions, but they do not justify a universal automatic mapping. Multiword reflexive/verb-preposition entries and inflected comparative/dative forms also need word-form or manual evidence; lemma classes alone are insufficient.

## Before/after category report

“Removed” means removal by current category rules, not obscure-word pruning. “Down” and “Up” count deterministic display/letter-score changes among retained answers. Unknown % is the share without an OpenSubtitles frequency after the rebuild. Averages are unweighted answer-bank means; Cruise applies the runtime curve.

| Category | Before | After | Removed | Down | Up | Unknown % | Dive avg before → after | Cruise avg before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| tiere | 972 | 972 | 0 | 35 | 0 | 73.56% | 52.79 → 51.77 | 44.38 → 45.10 |
| obst | 316 | 316 | 0 | 9 | 0 | 85.13% | 37.47 → 36.61 | 59.11 → 59.68 |
| b | 9,322 | 9,313 | 9 | 462 | 0 | 82.69% | 53.89 → 52.68 | 43.93 → 44.85 |
| s | 15,222 | 15,217 | 5 | 639 | 0 | 85.22% | 56.88 → 55.83 | 41.73 → 42.52 |
| lang | 23,845 | 21,117 | 2,728 | 833 | 0 | 97.76% | 64.16 → 63.61 | 36.71 → 37.14 |
| der | 35,967 | 35,967 | 0 | 963 | 0 | 85.43% | 57.57 → 56.84 | 41.13 → 41.66 |
| die | 162,385 | 162,385 | 0 | 4,739 | 0 | 95.14% | 62.14 → 61.41 | 37.80 → 38.35 |
| das | 25,691 | 25,691 | 0 | 782 | 0 | 89.39% | 61.68 → 60.88 | 38.07 → 38.67 |
| personen | 2,960 | 2,960 | 0 | 334 | 0 | 98.24% | 45.71 → 42.38 | 49.65 → 51.89 |
| staedte | 9,511 | 9,511 | 0 | 383 | 26 | 97.00% | 53.47 → 52.56 | 44.00 → 44.64 |
| lebensmittel | 1,174 | 1,174 | 0 | 51 | 0 | 75.89% | 49.97 → 48.76 | 47.41 → 48.27 |
| verben | 14,226 | 14,226 | 0 | 384 | 0 | 72.99% | 69.69 → 69.03 | 32.32 → 32.83 |
| adjektive | 107,359 | 107,359 | 0 | 9,295 | 0 | 94.44% | 62.28 → 60.02 | 37.74 → 39.47 |
| sch | 20,487 | 20,481 | 6 | 713 | 0 | 88.36% | 64.12 → 63.22 | 36.20 → 36.87 |
| umlaut | 42,844 | 36,831 | 6,013 | 8,978 | 0 | 91.60% | 65.37 → 60.42 | 35.43 → 39.39 |
| kompositum | 6,002 | 6,002 | 0 | 247 | 0 | 94.64% | 53.71 → 52.54 | 43.76 → 44.59 |
| steigerung | 25,145 | 25,145 | 0 | 0 | 0 | 97.15% | 45.76 → 45.76 | 49.42 → 49.42 |
| trennbar | 4,000 | 4,000 | 0 | 0 | 0 | 79.65% | 40.59 → 40.59 | 52.39 → 52.39 |
| modalverb | 7 | 7 | 0 | 0 | 0 | 0.00% | 10.00 → 10.00 | 100.00 → 100.00 |
| reflexiv | 26 | 26 | 0 | 0 | 0 | 100.00% | 30.00 → 30.00 | 60.00 → 60.00 |
| verbpraep | 42 | 42 | 0 | 0 | 0 | 100.00% | 30.00 → 30.00 | 60.00 → 60.00 |
| dativplural | 41,248 | 41,248 | 0 | 0 | 0 | 97.57% | 60.41 → 60.41 | 39.68 → 39.68 |

## Game-mode audit

- Solo, Team, Üben, and Wettbewerb all use `gradeAnswer`; no separate rarity table exists for those modes.
- Dive uses bank points directly: 10/15/30/60/85/100.
- Cruise maps them to 100/80/60/40/20/10 respectively. Both modes retain a seven-prompt maximum of 700 points.
- Schnuppertauchen and Küstenfahrt use 15 categories: `tiere`, `obst`, `b`, `s`, `lang`, `der`, `die`, `das`, `personen`, `staedte`, `lebensmittel`, `verben`, `adjektive`, `sch`, and `umlaut`.
- Tieftauchen and Hochsee add `kompositum`, `steigerung`, `trennbar`, `modalverb`, `reflexiv`, `verbpraep`, and `dativplural`.
- Üben now respects the same 15/22-category choice instead of always drawing from all 22.
- Vault inclusion is 85+ in Dive and 80+ in Cruise, matching the reversed mode semantics and the displayed help text.

## Reproduce and verify

```sh
npm test
npm run build
npm run audit:scoring -- --json
```

`test-scoring.js` checks display/letter helpers, targeted bank corrections, all 22 audit reports, compressed-compound synchronization, category filters, both mode curves, category pools, and vault thresholds. Two consecutive builds produced identical data diffs. The full `npm test` suite passed on 2026-12-19.

## Kluge canonical-only import audit

This change adds **431 cross-source-verified canonical entries** in **595 explicit category assignments**, increasing the total bank from **539,990 to 540,585 answers**. Twenty additional rows in explicit variant groups were quarantined rather than imported as separate canonical answers. No aliases, semantic-category assignments, or generated forms were added.

The new assignments were checked against the existing mechanical scorer. **128** have OpenSubtitles or common-list evidence and **467** use the existing category fallback. All 128 evidence-backed assignments match the current corpus/common-list rules; there are **0 scoring mismatches**. The fallback distribution across all 595 assignments is 11 at 10 points, 84 at 15, 243 at 30, 152 at 60, 97 at 85, and 8 at 100. These fallbacks remain review evidence, not a reason to invent a new DWDS-based tier mapping.

“Audit defects” below is the sum of frequent-high scores, common-list mismatches, category-filter violations, invalid point values, and compressed-compound score mismatches. Every category is zero in both modes' shared bank audit. Dive and Cruise averages are unweighted bank means; Cruise uses the runtime inverse curve.

| Category | Answers before → after | Dive avg before → after | Cruise avg before → after | Unknown % | Audit defects |
| --- | ---: | ---: | ---: | ---: | ---: |
| tiere | 972 → 972 (+0) | 51.77 → 51.77 | 45.10 → 45.10 | 73.56% | 0 |
| obst | 316 → 316 (+0) | 36.61 → 36.61 | 59.68 → 59.68 | 85.13% | 0 |
| b | 9,313 → 9,345 (+32) | 52.68 → 52.62 | 44.85 → 44.90 | 82.71% | 0 |
| s | 15,217 → 15,278 (+61) | 55.83 → 55.77 | 42.52 → 42.56 | 85.18% | 0 |
| lang | 21,117 → 21,119 (+2) | 63.61 → 63.61 | 37.14 → 37.15 | 97.76% | 0 |
| der | 35,967 → 36,064 (+97) | 56.84 → 56.80 | 41.66 → 41.69 | 85.43% | 0 |
| die | 162,385 → 162,468 (+83) | 61.41 → 61.39 | 38.35 → 38.37 | 95.14% | 0 |
| das | 25,691 → 25,745 (+54) | 60.88 → 60.86 | 38.67 → 38.69 | 89.37% | 0 |
| personen | 2,960 → 2,960 (+0) | 42.38 → 42.38 | 51.89 → 51.89 | 98.24% | 0 |
| staedte | 9,511 → 9,511 (+0) | 52.56 → 52.56 | 44.64 → 44.64 | 97.00% | 0 |
| lebensmittel | 1,174 → 1,174 (+0) | 48.76 → 48.76 | 48.27 → 48.27 | 75.89% | 0 |
| verben | 14,226 → 14,285 (+59) | 69.03 → 69.01 | 32.83 → 32.85 | 73.02% | 0 |
| adjektive | 107,359 → 107,474 (+115) | 60.02 → 60.01 | 39.47 → 39.47 | 94.41% | 0 |
| sch | 20,481 → 20,526 (+45) | 63.22 → 63.18 | 36.87 → 36.90 | 88.33% | 0 |
| umlaut | 36,831 → 36,878 (+47) | 60.42 → 60.39 | 39.39 → 39.42 | 91.59% | 0 |
| kompositum | 6,002 → 6,002 (+0) | 52.54 → 52.54 | 44.59 → 44.59 | 94.64% | 0 |
| steigerung | 25,145 → 25,145 (+0) | 45.76 → 45.76 | 49.42 → 49.42 | 97.15% | 0 |
| trennbar | 4,000 → 4,000 (+0) | 40.59 → 40.59 | 52.39 → 52.39 | 79.65% | 0 |
| modalverb | 7 → 7 (+0) | 10.00 → 10.00 | 100.00 → 100.00 | 0.00% | 0 |
| reflexiv | 26 → 26 (+0) | 30.00 → 30.00 | 60.00 → 60.00 | 100.00% | 0 |
| verbpraep | 42 → 42 (+0) | 30.00 → 30.00 | 60.00 → 60.00 | 100.00% | 0 |
| dativplural | 41,248 → 41,248 (+0) | 60.41 → 60.41 | 39.68 → 39.68 | 97.57% | 0 |

The generated categories (`kompositum`, `steigerung`, `trennbar`, `modalverb`, `reflexiv`, `verbpraep`, and `dativplural`) are unchanged, as are the semantic categories. Solo, Team, Üben, and Wettbewerb continue to share `gradeAnswer`; Dive uses bank points directly and Cruise maps 10/15/30/60/85/100 to 100/80/60/40/20/10. The 15-category beginner pool and 22-category deep pool are unchanged. Two consecutive post-import builds produced identical hashes, and `kluge-audit.js verify` reports zero collisions, missing answers, or missing provenance indexes.
