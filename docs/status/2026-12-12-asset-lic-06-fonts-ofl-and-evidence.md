## ASSET-LIC-06: OFL-1.1 for fonts, and the licence evidence archive (2026-12-12, `feature/ASSET-LIC-06-fonts-ofl`)

**Status: Development Complete. Draft, not merged; the owner decides.** Not owner acceptance.

- Requested by the manager on 2026-12-12, from owner decisions OD-17 (fonts) and the tier B
  archiving request (OD-7, OD-19). Baseline `main` `0fc9950b`.
- **OD-17, fonts:**
  - `licences.PERMITTED` gains `OFL-1.1`. The client manifest's `ASSET_LICENCES` (models) does
    not, since a font is not a model.
  - The ledger's fonts table now records, for each font: the source URL, the creator, the date
    obtained, the licence id and the archived evidence.
  - **Source verified, not assumed:** each shipped file is byte-identical (SHA-256) to the latin
    subset Google Fonts serves today. The files' name tables carry the same copyright lines and an
    OFL URL.
  - **Date obtained:** only the first commit, 2026-09-05 (`d468e4c`). The download itself was not
    recorded. So the ledger records it as "first committed", the latest date it could have been
    obtained.
  - Neither font is a blocker under OD-17. The owner may still want a recorded download date.
- **Evidence archive, new:** `docs/assets/licence-evidence/` (licence texts and source metadata
  only; no asset file).
  - It is kept byte for byte (`.gitattributes`).
  - `fonts/`: both OFL texts and Google Fonts' `METADATA.pb` per family.
  - `kenney-survival-kit/License.txt`: CC0, for `campfire`. The owner-supplied zip on this
    machine reproduces the campfire's pinned digest, so it is the right zip.
  - Its README lists what is not archived and why (owner items).
- **New test:** `lai/apps/assets/tests/test_font_licences.py`. Every font in `react/public` has
  one ledger row with source, creator, date, a permitted licence and archived OFL text, and its
  SHA-256 matches the archive.
- **Tests,** Django, `POSTGRES_DB=lai_lai13`, by path:
  - `test_font_licences`, `test_asset_licence_gate`, `test_image_licence_audit`,
    `test_sound_packs` and `catalog/test_bundled_asset_parity`: 108 passed;
  - `test_environment_assets` and `test_image_licence_audit`: 113 passed;
  - `ruff check apps/assets`: clean.
- **Follow-up:** once #414 (evidence fields) and this PR are both merged, set `obtained_on` and
  `licence_evidence_archive` on `KENNEY_CAMPFIRE`.
- **Owner items** (see the archive README): the Kenney, KayKit and Food Kit zips are not on this
  machine; poly.pizza and Freesound evidence is a web page as it was when taken. The owner decides
  whether a capture dated today is acceptable.
- Deferred to merge readiness: full lint, the full suites.
