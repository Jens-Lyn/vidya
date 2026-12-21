# DeutschDive local save format

DeutschDive stores settings, the personal word vault/Fundarchiv, and team rankings locally. Active rounds are not serialized or resumed. Class-report export is separate from save export. Wracks und Wörter progress uses the separate `deutschdive2:campaign` record described in [CAMPAIGN.md](CAMPAIGN.md).

## Current envelope

Version 2 uses one primary record and one backup record in `localStorage`:

```json
{
  "format": "deutschdive-save",
  "version": 2,
  "updatedAt": "2026-01-01T00:00:00.000Z",
  "data": {
    "settings": {
      "gameMode": "dive",
      "diveMode": "schnupper",
      "muted": false,
      "voice": null
    },
    "vault": [
      {
        "word": "Schwertwal",
        "points": 85,
        "prompt": "Nenne ein deutsches Tier!",
        "date": "2026-01-01",
        "gameMode": "dive"
      }
    ],
    "ranking": [
      {
        "team": "Klasse 6A",
        "score": 300,
        "depth": 4714,
        "date": "2026-01-01",
        "gameMode": "dive"
      }
    ]
  },
  "checksum": "generated-integrity-hash"
}
```

- `gameMode` is `dive` or `cruise`; `diveMode` is `schnupper` or `tief`.
- Vault entries are limited to 200 and deduplicated per game mode and case-insensitive word. Zero-point Dive entries are Fundarchiv reviews from missed campaign answers; Üben prioritizes them and a correct answer removes them.
- Ranking entries are limited to 50 and deduplicated per game mode and case-insensitive team name. Only a higher score replaces an existing result.
- Ranking scores must be integers from 0 to 700. Progress must be finite and between 0 and 12,000.
- Dive and Cruise vaults and leaderboards remain separate because their point meanings and progress units differ.

## Integrity and recovery

The checksum covers the format, version, timestamp, and data using stable key ordering and two non-cryptographic hash functions. It detects accidental corruption; it is not a security boundary or proof of authorship. Only import save files from sources you trust.

Keys:

- `deutschdive2:save` — active envelope.
- `deutschdive2:save:backup` — previous valid envelope or a recovery copy.
- `deutschdive2:save:corrupt` — local diagnostic copy of rejected raw data.
- `deutschdive2:campaign` — separate story-site progress; not included in this envelope.

A valid primary repairs a missing or invalid backup. If the primary is rejected, a valid backup is restored. If both are rejected, valid legacy data is migrated; otherwise a clean default save is created. Rejected raw data is quarantined locally before replacement.

Writes verify the new envelope before storage. The previous valid envelope is written to the backup before the primary is replaced. If the backup write fails, the primary is left untouched. If the primary write fails, the in-memory session remains usable and the UI reports that the change is session-only. A failed import leaves the current save unchanged.

## Migration history

- **Version 0 / legacy keys:** reads `deutschdive2:vault`, `deutschdive2:ranking`, `deutschdive2:gameMode`, `deutschdive2:muted`, and `deutschdive2:voice`. Valid entries are retained, invalid entries are skipped with a status message, and team duplicates keep the highest score.
- **Version 1:** adds the settings container and collection structure.
- **Version 2:** adds `settings.diveMode` and per-entry `gameMode` for vault and ranking records.

Legacy keys are retained as safety copies and are not deleted automatically. Once a valid versioned save exists, it is authoritative.

## Export and import

The start screen provides **Spielstand exportieren** and **Spielstand importieren**. Export downloads the complete versioned envelope for settings, vault/Fundarchiv entries, and rankings; separate campaign progress is not included. Import requires confirmation, validates the format, version, timestamp, checksum, and every entry, then backs up the current save before replacement. Future versions, checksum mismatches, malformed collections, and write failures are rejected without applying the import.

Run the persistence tests with:

```sh
node deutsch-dive-v2/test-save.js
```
