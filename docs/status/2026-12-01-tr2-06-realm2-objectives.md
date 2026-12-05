## LAI-06 Realm 2.0 catalog objectives and protected key prefixes (#168, #179; 2026-12-01, `feature/TR2-06-realm2-objectives`, `main` `d17b530f`)

Status: Development Complete on its branch; NOT merged, not owner-accepted.

- **Objectives:** four catalog objectives, approved by the owner on 2026-12-01 and recorded on
  #168 (NP2-O4) and #179 (FP2-O5):
  - `data-and-graphs` (numeracy);
  - `materials-and-properties` (science);
  - `states-of-matter` (science);
  - `light-and-colour` (science).

  The change touches `learningObjectives.ts`, the content export (33 to 37 objectives) and the
  golden `director-content` digest. No puzzle names the new codes yet. The Firepeak 2.0 and North
  Pole 2.0 slices switch from their fallbacks once this is on `main`
  ([PUZZLE_SKILL_MAPPING](../regions/PUZZLE_SKILL_MAPPING.md)).
- **Protected keys:** `FP2_` and `NP2_` are added to `PROTECTED_PREFIXES`.
  - The generic `POST world-changes/` refuses every Realm 2.0 key, even before its region is
    seeded.
  - Only region play records these keys: a chest, an Area puzzle or a pickup. LAI 03's slice
    builders have this rule.
  - No existing key uses either prefix.
- **Tests:**
  - pytest on PostgreSQL 18: 342 passed. This covers the progression protected-key tests (2 new
    cases), region play keys, golden vectors and catalog.
  - Vitest: 64 passed (content export and golden vectors).
  - Prettier and ruff are clean on the changed files.
- **Merge note:** the Realm 2.0 slices also regenerate the export and golden file. Whichever
  change merges second regenerates them; nobody hand-merges.
