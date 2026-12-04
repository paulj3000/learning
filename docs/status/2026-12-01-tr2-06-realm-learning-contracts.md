## LAI-06 Realm 2.0 learning contracts: the reusable gameplay assessment contract and the Castle, Firepeak and North Pole dependency matrices (#175, #168, #179; 2026-12-01, `docs/TR2-06-realm-learning-contracts`, `main` `d17b530f`)

Status: Development Complete on its branch (docs only); NOT merged, not owner-accepted.

- **Contract:** [scoring/GAMEPLAY_ASSESSMENT_CONTRACT.md](../scoring/GAMEPLAY_ASSESSMENT_CONTRACT.md)
  covers several things:
  - what every gameplay event records;
  - rules C-1 to C-15, each with its enforcing code and test;
  - LAI 06's decisions D-1 to D-9 on the questions the realm designs batched to LAI 06;
  - the batched catalog-objective proposal;
  - six parent-reporting categories, each with its source and gap;
  - a checklist for any realm's learning design.
- **Matrices:** [scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md](../scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md)
  gives the shared dependencies, then a matrix for each realm:
  - Storykeeper Castle 2.0: skills, SC-1 to SC-12, band variants and mastery;
  - Firepeak 2.0: FP-1 to FP-11;
  - North Pole 2.0: NP-1 to NP-10.

  It closes with the reusable contracts by learning type.
- **Decisions to confirm:**
  - D-1: exploration collectibles in every realm reuse `PickupCategory.DOUBLOON`.
  - D-3: replay of a solved puzzle records nothing. The Castle design's section 7 conflicts with
    this and is flagged.
  - D-4: `label` is the letter or word face. Sprouts word pictures need an optional
    presentation-only `picture` field, which is not built yet.
- **Flagged to LAI 03:** Firepeak FP-2. The Explorers "two slabs" variant does not fit
  single-choice `CHOOSE_ANSWER`; use `PLACE_PLATFORMS` or pair options.
- **Owner decisions:**
  - one batched decision on the new catalog objectives;
  - "courses completed" and the per-adventure parent line;
  - Great Storybook edition 3 (CD-7).
- No code, schema or migration.
- **Tests:** none; this change is docs only. The contract cites tests on `main` and in PR #186.
