# Wracks und Wörter — campaign guide

## Player flow

**Wracks und Wörter** is a solo story mode for **DeutschDive only**. Its button sits in the lower-left footer, opposite **Zu DeutschCruise** in the lower-right footer. It is hidden in DeutschCruise, and switching modes leaves the story screen.

Each site uses the existing Dive loop: a Lagebericht and German-only glossary, a Fundbriefing, seven deterministic prompts with the existing 25-second timer and scoring, then a Bergungs-Debriefing. An original code-drawn pixel silhouette appears above the site name, report, and exercise on the map and briefing screen. The tan-framed scenes use the existing console dimensions and limited RPG-style palettes; no artwork or other assets are downloaded. The optional reading card is also bundled static content.

There are no lives, fail states, daily locks, or skill gates. Any completed seven-answer survey unlocks the next site, including a survey with zero correct answers. A weak survey shows additional scaffolding and offers a second dive. Replays keep the best per-site correct-answer count.

Every player who surveys every current site receives the same ending. The bonus page requires at least 90% correct assignments across the best attempt at each site. Sites do not display realism or legend labels. Glossaries are German-only. Scenario overview rows show only depth in metres with a capital **M**; readiness and progress labels are omitted.

## Linguistic progression

| Sites | Focus | Task forms |
|---|---|---|
| **1–3** | Basic vocabulary and unconjugated verbs | Existing word-bank prompts plus typed infinitives of full and modal verbs |
| **4–6** | Conjugated verbs, adjective base forms, and word-class recognition | One Krillion bank prompt, typed practice, clickable **Finde das Verb / Substantiv / Adjektiv** sentences, and **Verb, Substantiv oder Adjektiv?** categorization |
| **7–8** | Reading and understanding | Short bundled passages with three-option multiple-choice questions |
| **9–10** | Etymology | Multiple-choice related-word pairs, Germanic word families, and Greek/Latin word origins |
| **11** | Story climax at the Mariana Trench | Reading comprehension, one related-word task, and the shared Fundarchiv ending |

Full verbs and modal/auxiliary verbs are included. **Trennbare Verben are excluded from the campaign for now**; the daily game's existing categories are unchanged. In the find-word tasks, players click sentence tokens and submit; multiple selected tokens can form one noncontiguous verb phrase. Site 6 includes both a modal-verb phrase (**musst … finden**) and an auxiliary-verb phrase (**sind … gegangen**). Categorization tasks show three to six base-form words with Verb/Substantiv/Adjektiv controls and are graded only after every word has a category. Authored tasks have a fixed deterministic order, so every player receives the same seven tasks on a replay.

## Replace segments or sites

Edit `src/campaign/content.json` and/or `src/campaign/questions.json`, then run:

```sh
npm run build
```

`data/campaign.js` is generated and must not be hand-edited. The build validates the content, checks category names against the game manifest, and verifies that the easter-egg word is a real 100-point answer in the generated bank.

The controller does **not** hard-code five segments, their names, or their site IDs. `segments` and each segment's `sites` can be replaced, reordered, expanded, or reduced. Each site needs:

- a unique, stable `id` using lowercase letters, digits, and hyphens;
- an `illustration` key registered in `campaign-art.js`, with unknown keys using the generic wreck fallback;
- an internal `kind` and matching card type for content validation; these genre labels are not shown in the player UI;
- a linguistic `focus` and either seven authored tasks in `questions.json` or a fallback `categoryPool` containing existing game-category slugs;
- a report, briefing, debrief, story find, exactly three glossary entries, and a sourced reading card with comprehension questions.

Question sets are keyed by site ID. `bank` tasks use an existing category, `typed` tasks provide accepted `answers` and `points`, and `choice` tasks provide `options`, one exact `answer`, and `points`. `find` tasks provide a `target` (`verb`, `noun`, or `adjective`), a `sentence`, an ordered `answer` array of sentence words, and an optional `instruction`; multiple answer words represent one phrase. `categorize` tasks provide three to six `words` objects with `word` and `category` fields and must include all three categories. A set may also provide a bundled `readingPassage`. The build rejects missing or duplicate answers, invalid option answers, find answers that do not occur exactly once in sentence order, incomplete category sets, wrong task counts, unknown categories, and separable-verb campaign content.

Fallback pools are reused deterministically until seven prompts are selected. Larger pools select without replacement and use a seed derived from `deutschdive2:campaign:<site-id>`, independent of the daily date. Authored question sets retain their authored order.

Use a **new site ID for a new site**. Keeping an ID deliberately keeps its progress when editing text or categories. Removing sites or segments recalculates completion and the easter-egg denominator from the current content. Old records for unknown IDs are ignored.

Story text should stay at A1–A2 and reports should contain 3–6 sentences; these are editorial checks, not automatic language-level claims. Rare answers and etymology notes may be harder. Realistic sites are scenarios and must not imply that a fictional wreck is a verified real wreck. Fictional sources are labelled as part of the game. Card `source` and `license` fields are mandatory so borrowed material is never presented as original.

The current Landgang cards are original vocabulary compilations, not copies of real documents. The repository does not contain the draft's proposed `src/kluge/entries.json`, so the easter egg uses **Ohrwurm**, verified as a 100-point answer in the existing animal bank, with a short original factual summary attributed to the DWDS/Pfeifer entry for *Ohrwurm*. The underlying dictionary text is not copied and remains the BBAW's rights. A future verified Kluge source can replace this content without changing the unlock logic.

## Progress and Fundarchiv

Campaign progress uses the separate localStorage key `deutschdive2:campaign` and is not part of the main save-export envelope. Each current site stores attempts, whether it was surveyed, its latest correct count, and its best correct count.

Missed campaign answers add a valid example with zero points to the existing personal vault as a **Fundarchiv** entry. In DeutschDive, **Üben** prioritizes up to seven of these entries over random category prompts. A correct review answer removes the entry; a missed one keeps it. This is a review pool, not a scheduled SRS algorithm. Positive vault entries keep the existing Dive/Cruise thresholds and remain separate by mode. The vault, including Fundarchiv entries, is covered by the main save export.

## Verification

```sh
node deutsch-dive-v2/test-campaign.js
node deutsch-dive-v2/test-game-runtime.js
npm run build
node deutsch-dive-v2/validate-game-bank.js --max-warnings 0
npm test
```

The tests cover content and question validation, the linguistic progression, required full/modal/auxiliary forms, separable-verb exclusion, arbitrary segment counts, deterministic selection, weak-survey unlocking, retries, best-score retention, the shared ending, the easter-egg threshold, generated-data synchronization, typed and multiple-choice runtime grading, clickable find-word and categorization interactions, complex verb phrases, reading passages, the story climax, Fundarchiv review, and Dive-only mode behavior.
