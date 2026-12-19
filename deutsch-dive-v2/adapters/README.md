# Official source adapters

The adapters fetch read-only data and return snapshots compatible with the entry pipeline. They do not modify game banks. Every adapter supports bounded limits, timeouts, retries for HTTP 429 and 5xx responses, and sanitized errors. Multi-request adapters support optional atomic JSON checkpoints; the single-request PhonD2 adapter rejects `checkpointFile` instead of ignoring it.

## Fetch a snapshot

From the repository root:

```sh
npm run pipeline:fetch -- wikidata path/to/config.json
npm run pipeline:fetch -- wikidata path/to/config.json snapshots/wikidata.json
```

The first form prints the snapshot to stdout and creates no snapshot file. The second writes only the explicitly named snapshot. A checkpoint is written only when `checkpointFile` is configured. Config-relative paths are resolved from the config file.

Snapshot outputs and checkpoints must use `.json`, cannot overwrite the config or source files, cannot be placed inside `src/` or `data/`, and must be different files. The CLI also rejects snapshots containing configured usernames, contacts, tokens, or passwords. Written JSON is replaced atomically.

Available adapter names: `wikidata`, `wiktionary`, `gbif`, `geonames`, `openthesaurus`, `dwds`, `leipzig`, and `phond2`.

## Snapshot contract

```json
{
  "source": "wikidata",
  "retrievedAt": "2026-01-01T00:00:00.000Z",
  "license": "CC0-1.0",
  "termsUrl": "https://www.wikidata.org/wiki/Wikidata:Data_access",
  "complete": false,
  "continuation": 50,
  "metadata": {},
  "entries": [
    {
      "value": "Schwertwal",
      "id": "Q140",
      "sourceId": "Q140",
      "externalId": "Q140",
      "pageUrl": "https://www.wikidata.org/wiki/Q140",
      "aliases": ["Orca"],
      "categories": ["tiere"],
      "metadata": {}
    }
  ]
}
```

`complete: false` means the requested limit stopped the fetch before the source was exhausted. Resume with the same checkpoint and, if needed, a larger limit. Checkpoints are fingerprinted to the query and filter options; using one with a different request is refused.

## Wikidata

Uses `wbsearchentities` with German labels, aliases, stable QIDs, and `search-continue` pagination. Wikidata data is CC0.

```json
{
  "query": "Schwertwal",
  "language": "de",
  "categories": ["tiere"],
  "limit": 25,
  "checkpointFile": "checkpoints/wikidata.json"
}
```

```sh
npm run pipeline:fetch -- wikidata path/to/wikidata-config.json snapshots/wikidata.json
```

Category membership is supplied by the caller and still requires validation; a label match alone does not prove that an entity belongs in a game category.

For biographical review, `includeClaims: true` opts into bounded `wbgetentities` enrichment. `claimProperties` selects properties such as `P31`, `P27`, `P19`, `P17`, and `P131`; `birthplaceDepth` controls parent-place traversal and `maxClaimRequests` caps all enrichment requests. Claim-free search remains the default. See [People entry rules](../PEOPLE_ENTRY_RULES.md) for nationality/birthplace policy, identity deduplication, and the no-apply `people-plan` workflow.

## Wiktionary

Uses MediaWiki `categorymembers` pagination. Only requested namespaces are emitted; the default is namespace 0, excluding category pages and files.

```json
{
  "wiki": "de",
  "category": "Substantiv (Deutsch)",
  "categories": ["der", "die", "das"],
  "limit": 100,
  "checkpointFile": "checkpoints/wiktionary.json"
}
```

```sh
npm run pipeline:fetch -- wiktionary path/to/wiktionary-config.json snapshots/wiktionary.json
```

`wiki` also accepts `en`, which uses the `Category:` prefix. Text licensing and attribution requirements are recorded as CC BY-SA with a link to the source wiki's copyright page.

## GBIF animals

Searches accepted animal taxa, defaulting to `SPECIES` and `SUBSPECIES`, then retrieves vernacular names from the GBIF backbone key. German uses the GBIF language code `deu`.

```json
{
  "query": "Orcinus orca",
  "language": "deu",
  "categories": ["tiere"],
  "limit": 10,
  "vernacularLimit": 200,
  "checkpointFile": "checkpoints/gbif.json"
}
```

```sh
npm run pipeline:fetch -- gbif path/to/gbif-config.json snapshots/gbif.json
```

Filters include `kingdom: Animalia`, `taxonomicStatus: ACCEPTED`, and the configured `ranks`. `includeScientificName: true` opts into scientific-name candidates.

A single explicitly preferred vernacular name becomes canonical and other German names become alias candidates. If multiple names have no unique preferred form, **all names remain independent** with `nameType: "vernacular-review"` and `reviewRequired: true`; source order is never used to guess a canonical answer. Dataset-specific licensing must be checked in the snapshot and source metadata.

## GeoNames cities

Requires a GeoNames username through the environment, not the config file:

```sh
GEONAMES_USERNAME="your-username" npm run pipeline:fetch -- geonames path/to/geonames-config.json snapshots/geonames.json
```

```json
{
  "query": "Ber",
  "country": "DE",
  "featureClass": "P",
  "categories": ["staedte"],
  "limit": 100,
  "checkpointFile": "checkpoints/geonames.json"
}
```

Exactly one of `query`, `name`, `nameEquals`, or `nameStartsWith` is required. Defaults cover populated-place codes `PPL`, `PPLA`, `PPLA2`, `PPLA3`, `PPLA4`, and `PPLC`. `minPopulation` can add a threshold.

Usernames are excluded from snapshots, checkpoints, and errors. Alternate names are preserved as metadata, not emitted as aliases by default. With `includeAlternateNames: true`, they are independent `alternate-name-review` rows. Low-population `PPL` entries are flagged because populated-place status alone does not prove city status.

GeoNames data is CC BY 4.0; preserve attribution.

## OpenThesaurus alias proposals

```json
{
  "query": "Auto",
  "limit": 50,
  "requestIntervalMs": 1100,
  "checkpointFile": "checkpoints/openthesaurus.json"
}
```

```sh
npm run pipeline:fetch -- openthesaurus path/to/openthesaurus-config.json snapshots/openthesaurus.json
```

Multiple queries can be supplied with `queries: ["Auto", "Fahren"]`. Requests are spaced by at least 1000 ms, including across checkpoint resumes. The default user agent contains the project URL; `contact` can supply a different contact. If a response exceeds `limit`, the adapter raises `result-limit` instead of silently truncating it; increase the limit or use the database download.

Every emitted term is a **synonym review proposal** with `reviewRequired: true` and `proposedCanonical`. The adapter never sets `aliasOf`: synonymy does not prove that two strings should be merged. Spelling suggestions from `similarTerms` are metadata, not alias candidates. OpenThesaurus requires attribution and a contact user agent; its current license and rate limits are linked in every snapshot.

## DWDS dictionary and lemma frequency

```json
{
  "queries": ["Haus", "Bank"],
  "categories": ["der", "die", "das"],
  "termsAcknowledged": true,
  "includeDictionary": true,
  "includeFrequency": true,
  "maxQueries": 10,
  "requestIntervalMs": 1100,
  "checkpointFile": "checkpoints/dwds.json"
}
```

```sh
npm run pipeline:fetch -- dwds path/to/dwds-config.json snapshots/dwds.json
```

`query` can replace `queries`. Each query must be one lemma; pipe-separated queries are refused because DWDS cumulative frequencies would be ambiguous. Dictionary homographs remain separate through their canonical `#1`, `#2`, … URLs. Frequency is attached to every homograph only as **lemma-level, not sense-specific** evidence. A frequency response without a dictionary row becomes a `frequency-only` review proposal; a frequency 404 is recorded as unavailable without deleting dictionary evidence.

DWDS frequency is its rounded `log10(hits / totalTokens * 1_000_000) + 2` class clamped to `0..6`, **not** the game's existing Zipf scale. The raw hits, corpus tokens, per-million value, lemma, and scale are preserved for later calibrated comparisons. Requests are spaced by at least 1000 ms and resumable checkpoints separate dictionary and frequency stages.

DWDS terms require attribution and restrict automated queries and reuse unless permission or an applicable exception exists. `termsAcknowledged: true` confirms that the terms were read; it does **not** grant permission. Every snapshot marks `licenseReviewRequired` and `attributionRequired`. Do not import or redistribute DWDS-derived content until that review is complete.

The separate [DWDS lemma database](https://www.dwds.de/lemma/list) and its [JSON download](https://www.dwds.de/lemma/json) have an explicit **CC BY-SA 4.0** license. That open dataset is distinct from the restrictive snippet/frequency API configuration above; do not apply one endpoint's license to the other. It was used for the offline second-opinion scoring audit with attribution to the Digitales Wörterbuch der deutschen Sprache (DWDS), Berlin-Brandenburgische Akademie der Wissenschaften. See [the scoring audit](../SCORING_AUDIT.md) for scope and share-alike notes.

## Leipzig Wortschatz word-form frequency

```json
{
  "queries": ["Haus", "Häuser"],
  "corpus": "deu_news_2012_1M",
  "categories": ["der"],
  "termsAcknowledged": true,
  "maxQueries": 10,
  "requestIntervalMs": 1100,
  "checkpointFile": "checkpoints/leipzig.json"
}
```

```sh
npm run pipeline:fetch -- leipzig path/to/leipzig-config.json snapshots/leipzig.json
```

`corpus` is required and checked against the official corpora endpoint before any word request. Lookups are exact and case-sensitive: a 404 is recorded in `unmatchedQueries`, and the adapter never tries a different capitalization or silently substitutes a lemma. Each result preserves the word ID, raw frequency, rank, frequency class, corpus totals, and computed occurrences per million tokens. These are **word-form**, not lemma, frequencies; snapshots from different corpora must not be mixed.

The OpenAPI metadata declares CC BY 4.0, while the project usage terms impose additional use restrictions. The adapter therefore records `licenseReviewRequired` rather than treating the API metadata as blanket reuse permission. `termsAcknowledged: true` confirms review of the terms, not legal clearance. Resolve attribution and permitted-use requirements before importing or redistributing derived data.

## PhonD2 individual word forms

```json
{
  "termsAcknowledged": true,
  "includeGrammemes": false,
  "limit": 500,
  "offset": 0
}
```

```sh
npm run pipeline:fetch -- phond2 path/to/phond2-config.json snapshots/phond2.json
```

The adapter reads the single public `phonD2/lemma.html` table and its embedded JSON; it does not crawl lemma pages. It keeps individual forms with lexical-class and POS/STTS evidence, collapses normalized duplicates, and retains source rows, display variants, and page URLs. Multiword labels, unsafe labels, and `JUNK` rows are excluded. Class `L` is the default; class `G` is opt-in with `includeGrammemes: true`. `offset` and `continuation` refer to compacted unique forms, not raw source rows.

Pronunciation, IPA/SAMPA, maps, coordinates, audio, and speaker metadata are not collected. Only `VVINF` verbs and adjectives receive conservative `verben`/`adjektive` category suggestions. Every row remains `reviewRequired: true` with `meaningVerified: false`; POS evidence alone does not verify lexical meaning or game-category compatibility.

PhonD2 pages advertise CC BY 4.0 and request attribution, but the site imprint also restricts downloads/copies and requires consent for broader reuse. `termsAcknowledged: true` records that both pages were read; it is **not** legal clearance. Snapshots therefore mark `licenseReviewRequired: true`. Resolve the licence and attribution requirements, then review every meaning and category before any import or redistribution.

## Plan before any import

Create a separate planning config that points to the fetched snapshot:

```json
{
  "sources": [
    { "name": "wikidata", "file": "snapshots/wikidata.json" }
  ],
  "existingAnswers": {
    "schwertwal": 30
  }
}
```

For a large generated bank, use `existingBankRoot` instead of copying answers into `existingAnswers`:

```json
{
  "sources": [{ "name": "phond2", "file": "snapshots/phond2.json" }],
  "existingBankRoot": "../../deutsch-dive-v2",
  "automaticPlurals": false,
  "diacritics": false
}
```

The root is config-relative. Planning loads the generated manifest and data files but reports only candidate canonical/alias matches, with categories and `pointsByCategory`. Cross-category score conflicts stay unresolved as `points: null` in `scoreConflicts`. Disabling automatic plurals and diacritic folding prevents distinct inflected forms from being merged merely for convenience. `existingBankRoot` is rejected by `run`; it is available only to the no-write `plan` command.

```sh
npm run pipeline:plan -- path/to/plan-config.json
```

Review new entries, duplicates, aliases, category evidence, and ambiguity warnings before any later apply workflow. Keep the original snapshot with the report for license and provenance auditing.

## Tests

All adapter tests use mocked transports; no credentials or quota-heavy live imports are needed:

```sh
node deutsch-dive-v2/test-source-utils.js
node deutsch-dive-v2/test-wikidata.js
node deutsch-dive-v2/test-wiktionary.js
node deutsch-dive-v2/test-gbif.js
node deutsch-dive-v2/test-geonames.js
node deutsch-dive-v2/test-openthesaurus.js
node deutsch-dive-v2/test-dwds.js
node deutsch-dive-v2/test-leipzig.js
node deutsch-dive-v2/test-phond2.js
node deutsch-dive-v2/test-adapter-cli.js
```
