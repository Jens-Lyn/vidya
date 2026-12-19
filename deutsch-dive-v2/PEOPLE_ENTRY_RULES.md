# People entry rules

This module plans possible `personen` entries from Wikidata or another structured biographical source. It is deliberately a **dry-run review tool**, not an import command. Every report has `applyApproved: false`, `gameBankWrites: "none"`, `humanApprovalRequired: true`, and empty `approvedEntries` and `appliedEntries` arrays.

## Evidence required

A candidate needs a display name, stable source identity, and `categories: ["personen"]`. The default policy also requires:

- `P31 = Q5` (human), or an equivalent structured `instanceOf` value;
- structured country evidence, using a Wikidata QID or a two-letter country code;
- a completed license review. `licenseReviewRequired` defaults to `true` and must only be set to `false` after the source's reuse terms have been reviewed.

Free-text statements such as `nationality: "deutsch"`, `birthplace: "Köln"`, or a country label without a QID/code are not sufficient for automatic eligibility. They remain visible as `*-unstructured` or `*-country-unresolved` review reasons. Missing evidence is never treated as proof of either German or non-German identity.

The Wikidata adapter can supply raw claims through `includeClaims: true`. `P27` supplies citizenship, `P19` supplies birthplace, `P17` supplies a place's country, and `P131` supplies parent administrative entities. Birthplace parent traversal is bounded by `birthplaceDepth` (default 2, maximum 5), and all claim requests are bounded by `maxClaimRequests` (default 20, maximum 100). The default adapter behavior remains label/alias search without claim requests.

## Nationality and birthplace policy

`germanCountryIds` defaults to `["Q183"]` and `germanCountryCodes` to `["DE"]`. These are explicit configuration values, not a list inferred from a person's name, language, or birthplace label.

| Policy mode | Eligible evidence | Review or exclusion behavior |
| --- | --- | --- |
| `review` | None automatically | Default mode; every candidate remains pending with `policy-not-configured`. |
| `nationality` | Structured German citizenship | Missing/unstructured citizenship, dual citizenship, and historical-country evidence require review. Known non-German-only citizenship is excluded. |
| `birthplace` | Structured German birthplace country | Missing/unresolved birthplace country, multiple countries, and historical evidence require review. Known non-German-only birthplace evidence is excluded. |
| `nationality-or-birthplace` | At least one matching dimension | Any unknown or ambiguous required dimension blocks eligibility; a known match in the other dimension can satisfy the policy. |
| `nationality-and-birthplace` | Both dimensions match | Mixed German/non-German evidence is a conflict for review; two known non-German dimensions are excluded. |

Additional rules:

- Dual citizenship is quarantined as `multiple-citizenships`; the module does not choose which citizenship matters.
- Multiple birthplace countries are quarantined as `multiple-birthplace-countries`.
- Historical countries are never silently mapped to modern Germany. `historical: true` or membership in `historicalCountryIds` produces a historical-review reason. Raw Wikidata QIDs do not carry a historical flag, so historical German states must be explicitly listed in `historicalCountryIds` when they should be reviewed rather than treated as non-modern evidence.
- A German birthplace does not prove German citizenship, and German citizenship does not prove birth in Germany. The selected mode determines which evidence is required.
- A known non-German result is an exclusion only when the selected policy has no alternative matching dimension. Unknown results remain review rows rather than being deleted.

## Deduplication and identity resolution

1. **Stable identity first.** Rows with the same Wikidata QID are grouped and their provenance is retained. The same rule applies to an explicit stable source ID. Different display forms or conflicting policy results within one identity are flagged for review.
2. **Names never override identity.** The same normalized name attached to different QIDs produces `ambiguous-name-identity`; the rows are not merged. Alias collisions produce `ambiguous-alias-identity`.
3. **Existing bank matches are conservative.** A matching stable identity is a confirmed `duplicate-existing`. A name-only match against an existing answer produces `existing-name-review`, because the old bank row has no proven identity. A name match with a different stable identity produces `existing-identity-conflict`.
4. **Aliases are proposals.** Wikidata aliases and source variants are retained with `reviewRequired: true`; they are not automatically written as game aliases.
5. **Possible variants are review-only.** Whole-token prefix/suffix relations, such as `Goethe` and `Johann Wolfgang von Goethe`, are reported as `possible-name-variant`. They are never fuzzy-merged. The report caps these suggestions with `maxPossibleVariants` (default 100).

Normalization folds case, whitespace, German umlauts, ß, and other Unicode diacritics for comparison. It does not turn a name match into proof of identity.

## Review output

- `eligible-for-review`: policy-compatible and identity-unambiguous, but still pending human approval.
- `review-required`: missing, conflicting, historical, duplicate-name, category, license, or identity evidence needs a decision.
- `duplicate-existing`: confirmed stable-identity duplicate; not a new entry.
- `excluded`: known not to satisfy the selected policy or category; retained for audit rather than silently deleted.

`reviewQueue` contains both eligible and blocked pending rows. `duplicateGroups` records cross-source rows merged by stable identity, while `possibleVariants` records unmerged name-relation suggestions. No status in this report constitutes approval to edit a game bank.

## Fetch and plan separately

Example fetch configuration (`wikidata-people-fetch.json`):

```json
{
  "query": "Goethe",
  "language": "de",
  "categories": ["personen"],
  "includeClaims": true,
  "claimProperties": ["P31", "P27", "P19", "P17", "P131"],
  "birthplaceDepth": 2,
  "maxClaimRequests": 20,
  "limit": 25,
  "checkpointFile": "checkpoints/wikidata-people.json"
}
```

```sh
npm run pipeline:fetch -- wikidata wikidata-people-fetch.json snapshots/people.json
```

Example planning configuration (`people-plan.json`), using a separate file so the fetch input is not required before the snapshot exists:

```json
{
  "sources": [{ "name": "wikidata", "file": "snapshots/people.json" }],
  "existingPeopleFile": "snapshots/existing-people.txt",
  "policy": {
    "mode": "nationality",
    "licenseReviewRequired": false
  }
}
```

```sh
npm run people:plan -- people-plan.json reports/people-plan.json
```

`existingPeopleFile` is an optional newline-delimited list of current answers. For stable-identity deduplication, use `existingEntries` in the planning config with `value`, `externalId`, and optional `aliases`. Reports must be outside `src/` and `data/`, cannot overwrite inputs, and are optional; omitting the report path prints JSON without writing it.

The planning command has no apply mode. If a future reviewed import is added, it must separately address the fact that `personen.csv` feeds the master word list and therefore can affect `b`, `s`, `sch`, `umlaut`, and `lang`, followed by a complete scoring audit.

## Verification

```sh
node deutsch-dive-v2/test-people-policy.js
node deutsch-dive-v2/test-wikidata.js
npm test
```

All policy and claim-enrichment tests use mocked records and transports. No real people entries are fetched or applied by the tests.
