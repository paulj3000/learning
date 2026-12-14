# Read-only licence audit and release blockers (OD-9, OD-7; LAI 13, 2026-12-12)

Status: **report, read only.** Owner decisions OD-9 (run the read-only licence audit now) and
OD-7 (D20: archived licence evidence is mandatory before release) of 2026-12-12. Written on
`main` `59c022bd`; **brought up to date on 2026-12-14 at `main` `6ad10413` (section 0)**.
Sections 1 to 9 are the findings as recorded on 2026-12-12. Section 0 says what has happened to
each one since.

## 0. Current state (2026-12-14, `main` `6ad10413`)

**Answer.** Every 2026-12-12 release blocker is now either resolved by a merged PR or quarantined,
so it cannot ship.
- **The audit.** `asset_licence_audit --declared --release-evidence --as-of 2026-12-14 --json`
  on `6ad10413` (no database) gives 64 declared entries, 12 flagged and 12 without archived
  evidence. They are the same 12, all `quarantined`: the 10 Quaternius nature models, `feather`
  and `npc-pip-pirate`. The output's SHA-256 starts `de235847`.
- **The cross-check.** LAI 13's field-by-field OD-7 check of all 71 third-party entries finds
  that the other 59 meet every field: 33 sounds, 19 library models, 5 bundled Kenney and KayKit
  models, and the 2 fonts. The 71 are 30 library models, 33 sounds and 8 bundled files.
- **What is left is owner actions.** None of them is a code change in an open PR.

### 0.1 Tier A blockers

| 2026-12-12 blocker | Resolved by | State on `6ad10413` | Owner action still open |
|---|---|---|---|
| `npc-harbor-master`, `npc-professor-ticktock` (C1), which shipped in the bundle | #413 ASSET-LIC-04, merge `0fc9950b` (generated stand-ins, OD-16); #419 ASSET-LIC-09, merge `0dcc4d5b` (files removed, OD-22) | Not in the repository or the bundle | **Deploy:** runbook A9 (OD-23) on every database seeded before #413, in the first deployment window that ships `main` at `0dcc4d5b` or later (OD-34; the owner chooses and runs it) |
| 10 Quaternius nature models (C2) | #417 ASSET-LIC-07, merge `7749f7c8` (OD-18): 10 original generated plants replace them in Treasure Cove, and the 10 library ids are quarantined | Quarantined; never published, delivered or shipped (#439) | None. The library rows stay quarantined |
| `feather` (CC-BY-4.0) | #412 ASSET-LIC-03, merge `5bd5fe65` (quarantined, OD-15); #439 ASSET-QUAR-01, merge `1eae96ff` (its Pirate's Leap placement is not linked while it is quarantined) | Quarantined; the procedural feather is drawn | **Deploy:** runbook A10, on databases with a feather version published before #412. A CC0 replacement is post-release |
| `npc-pip-pirate` (no licence) | Already quarantined (#307); #439 adds the delivery guards | Quarantined; the binary stays in `content/models/` and is never delivered | **Owner:** provenance, or removal of the binary (D-LIC-2; removal needs its own authorisation) |
| Fonts (C5) | #416 ASSET-LIC-06, merge `d90c886c` (OD-17): OFL-1.1 is permitted, the Google Fonts sources are verified, and `OFL.txt` and `METADATA.pb` are archived | Meets OD-7. The date obtained is the first commit (2026-09-05, `d468e4c`) because the download date was not recorded (`ASSET_LICENCES.md`) | None |

### 0.2 Tier B, missing evidence and conflicting records

| 2026-12-12 item | Resolved by | State on `6ad10413` |
|---|---|---|
| Tier B: no archived evidence (bundled Kenney and KayKit, 19 library models, 33 sounds) | #420 ASSET-LIC-10, merge `ff3f0173` (OD-21): Kenney and KayKit licences archived. #421 ASSET-LIC-11, merge `8e8ac5cb` (OD-20): poly.pizza and Freesound pages captured. Archive: `docs/assets/licence-evidence/` | Archived |
| Evidence fields and the report (section 8, "Proposed") | #414 ASSET-LIC-05, merge `468d7742`: `obtainedOn`, `licenceEvidenceArchive`, `no_archived_evidence` and `--release-evidence --as-of`. #444 ASSET-LIC-12, merge `debb8bba`: each asset's true acquisition date and archive (`obtainedOnSource`, `evidenceArchivedOn`) | In code. Report only (OD-19): nothing blocks |
| Release step (section 8, "Proposed") | #395 DEPLOY-CHECKLIST-ASSETS, merge `5a5048ae`: runbook A8, the release-approval step | **Owner, at each release:** run A8 and record the commit, date, SHA-256 and counts |
| Quarantine never shipped (section 6) | #439 ASSET-QUAR-01, merge `1eae96ff`: no publish, no delivery and no shipped manifest reference, tested per quarantined id | Enforced |
| KayKit source not pinned | #420: the archive is `main` at commit `b0ca9bd9…` on 2026-12-13 (`ASSET_LICENCES.md`) | Pinned |
| C1 | #413, #419 (above) | Closed |
| C2 | #417 (above) | Closed |
| C3 audio dates | In part, by #444: each creek file's date obtained is right per batch (the 12 P0 files 2026-11-29, the rest 2026-11-30; approximate, `ledger-check`) | **Open, minor:** the pack-level `licence_verified_on` in `sound_packs.py` still says 2026-11-30 for all 23. The fix is a one-line provenance code change that LAI 13 can make if asked. It is not a release blocker: the date obtained is right |
| C4 two orphaned generated files | Not resolved | `forest-bush.gltf` and `forest-tree.gltf` are still tracked and unused. **Owner:** list them in the ledger or remove them (housekeeping) |
| C5 | #416 (above) | Closed |
| C6 declared count | `ASSET_LICENSING_REPORT.md` on `main` | Closed (64) |
| C7 D20 text | `ASSET_OWNER_DECISIONS.md`, "Owner answers" (this PR) | Superseded by OD-7 |
| `docs/images/prodigy.png` (not shipped) | Not resolved | **Owner:** cite it or delete it (the ledger asks) |
| Shared and deployed libraries not audited (section 2.3) | Not resolved | **Owner, AWS authorisation:** run `asset_licence_audit` and `image_licence_audit` there. A8 covers releases |

The same check on `integration/four-engine-rc` is in
[LICENCE-AUDIT-2026-12-13.md](LICENCE-AUDIT-2026-12-13.md), section 7.

The audit changed, removed, quarantined and imported nothing. It used only the repository and data
on this machine, with no AWS and no network. The authoritative ledger is still
[ASSET_LICENCES.md](../ASSET_LICENCES.md). This report checks the ledger against the files, the
code declarations and OD-7's evidence standard.

## 1. Answer first

- **No third-party asset meets OD-7's bar today.** For every asset, the evidence is a written
  record of a page check, a licence file inside an archive, or the owner's confirmation. None of
  it is archived where a reviewer can open it. Under OD-7, every third-party asset is therefore a
  release blocker until its evidence is archived.
- **For most assets, archiving is mechanical work.** Their source, creator, date and licence are
  already recorded, and the licence is CC0 or OFL from a stable publisher. These are tier B
  (section 5).
- **Five groups need the owner, or a replacement, and cannot be closed by archiving alone.**
  These are tier A:
  1. `npc-harbor-master` and `npc-professor-ticktock`. They **ship in the web bundle today**, and
     their Quaternius timing records conflict (C1).
  2. The 10 Quaternius nature-pack models. There is no proof they were CC0 when taken, and the
     code points at the non-CC0 site (C2).
  3. `feather`: CC-BY-4.0, held.
  4. `npc-pip-pirate`: licence unknown, quarantined.
  5. The fonts: OFL-1.1 is not on the permitted list, and no source is recorded (C5).
- **Quarantine candidates:** `feather` (section 6). The pirate is already quarantined.
- **Escalation.** A database audit of the Asset Library could not run anywhere (section 2.3). An
  audit of any shared or deployed environment needs AWS access, which OD-9 does not authorise.
  That needs the owner.

## 2. What was checked, and how

### 2.1 Repository files

`git ls-files` lists every tracked model, audio, image and font file:
- 121 in `react/public/models/`;
- 2 fonts and a favicon in `react/public/`, and a favicon in `lai/apps/core/static/core/`;
- `content/models/npc-pip-pirate.glb`;
- `docs/images/prodigy.png`;
- 43 QA screenshots under `docs/qa/`;
- 4 test fixture photos in `lai/apps/users/tests/fixtures/`.

No audio file is tracked.

- **Generated models.** 114 of the 121 files carry the `learning-adventure-island
  world-asset-pipeline` generator stamp.
  - `scripts/generate-world-assets.ts` writes 112 ids. I ran it once in a scratch worktree and
    restored the files afterwards. One sampled output (`archway`) was compared and is identical in
    content to the committed file (only the JSON formatting differs). A full comparison of all 112
    was not run.
  - The other 2 stamped files are `forest-bush` and `forest-tree`. They are already recorded as
    orphans in `ASSET_REALM_GAPS_AUDIT.md`: no generator makes them any more, and no `react/src`
    code references them. The Firepeak layout's `forest-tree` is an entity name, not this file.
- **Third-party models.**
  - 5 `.glb` files: 3 Kenney and 2 KayKit.
  - 2 `.gltf` files exported from Blender: the Quaternius `npc-harbor-master` and
    `npc-professor-ticktock`.
  - None of the 7 carries a licence in the file: no `asset.copyright` and no licence in `extras`.
  - `ASSET_MANIFEST` declares `licence: 'CC0-1.0'` for all 7, which matches the ledger's
    "Models — shipped to users" table.
- **Test fixtures.** The fixture photos are tiny synthetic images (24 x 16 and 8 x 8, fake
  `SecretCam` EXIF), so they are original. The QA screenshots show this product's own screens.
  Neither is shipped.

### 2.2 Code-declared Asset Library packs

`python manage.py asset_licence_audit --declared` reads `model_packs.PACKS` and
`sound_packs.SOUND_PACKS` and no database. It reports **64 entries, 2 flagged**:
- `feather`: `unconfirmed`, and CC-BY-4.0;
- `npc-pip-pirate`: `quarantined`.

The 64 entries are 30 models, 33 sounds and the quarantined pirate.

The provenance an import would record was read from the same declarations. Every one of the 63
pack entries records a source URL, an author, a licence id, a SHA-256 of the source file and a
verification date, except the feather, which has no date. None records an archived copy of its
licence evidence.

### 2.3 Local data, and what could not be audited

- **The source archives** (`assets/*.zip` in the ledger, gitignored) are not on this machine. So
  the `License.txt` files that the ledger cites for Kenney, KayKit and Quaternius could not be
  opened.
- **The local development database** (`POSTGRES_DB=lai`) holds **0 asset versions**.
  - It is 4 migrations behind `main`, including `catalog.0011_content_asset_provenance`. So
    `image_licence_audit` and `asset_licence_audit` fail on it with `ProgrammingError`.
  - Applying migrations would be a write, so it was not done.
  - Instead, a read-only query of `AssetVersion`, using only columns that exist, found no
    versions at all.
  - The ledger's "published locally" notes refer to the database where LAI 07 imported them,
    which is not this one.
- **Shared and deployed environments.** Not checked: OD-9 rules out deployed AWS queries.
  Per the ledger, nothing has been uploaded to shared storage (D10 is unanswered). Confirming that
  needs `asset_licence_audit` and `image_licence_audit` run there, which is an owner-authorised
  step (escalated in section 1).

## 3. Verified assets

These are verified as far as the repository allows. Their records are complete and consistent,
and the licence is permitted. Archiving (tier B) is all that is left for OD-7.

| Group | Assets | Licence | Source and creator recorded | Date recorded | Note |
|---|---|---|---|---|---|
| Generated models | 112 `.gltf` files from `scripts/generate-world-assets.ts` | original | The generator script | Per commit | Not third-party. OD-7 does not apply |
| Favicons | `react/public/favicon.svg`, `lai/apps/core/static/core/favicon.svg` | original | Ledger | n/a | Not third-party |
| Kenney bundled scenery | `kenney-rock-small.glb`, `kenney-tree-large.glb`, `kenney-tree-small.glb` | CC0-1.0 | kenney.nl kit pages, Kenney | Retrieved 2026-09-09 | Ledger quotes Kenney's `License.txt`; archive sha256 pinned |
| KayKit slabs | `kaykit-floor-tile-large.glb`, `kaykit-floor-wood-large-dark.glb` | CC0-1.0 | GitHub repo and itch.io page, Kay Lousberg | Retrieved 2026-09-09 | From `main` with **no commit pinned**; archive sha256 pinned |
| Kenney library models | `campfire`, `tr2-bouncing-coconut`, `tr2-coconut-bell`, `tr2-lily-raft` | CC0-1.0 | kenney.nl or poly.pizza page, Kenney | 2026-11-15 to 2026-11-30 | `License.txt` in the zip (campfire, food kit); poly.pizza "CC0 1.0" (others) |
| TR2 slice models | `tr2-doubloon`, `tr2-stepping-stone`, `tr2-spring-lily`, `tr2-checkpoint-flag`, `tr2-ravine-rock` (Quaternius); `tr2-pattern-pad` (KayKit); `tr2-nest-gem` (iPoly3D) | CC0-1.0 | poly.pizza page per model | Page checked on the day taken, 2026-11-29 to 2026-12-01 | The poly.pizza CC0 label is a D20-accepted source; checked per model |
| Quaternius poly.pizza models | 4 palms, `prop-wooden-barrel`, `nature-wood-log`, `nature-wood-log-moss`, `prop-wood-pile` | CC0-1.0 | poly.pizza page per model, Quaternius | Taken 2026-11-14; pages checked 2026-12-04 | Owner confirmation 2026-11-14. The page check came **after** taking, so archive the page |
| Audio | All 33 files in `tr2-creek-sounds` and `tr2-cove-sounds` | CC0-1.0 | Freesound page per sound, author | Page checked on the day taken | The listening pass is still due. It is not a licence item. Date conflict C3 |

## 4. Missing evidence, and incorrect or conflicting records

### 4.1 Missing evidence (OD-7 fields)

| OD-7 field | Gap | Affects |
|---|---|---|
| Archived licence evidence | **None archived for any asset.** The evidence is a page-check sentence, a `License.txt` inside an archive that is not on this machine, or the owner's confirmation | Every third-party asset |
| Source URL | Not recorded | Both fonts; `npc-harbor-master` and `npc-professor-ticktock` (only "quaternius.com", no page) |
| Asset name and creator | No creator for the fonts. No source title for the 33 audio files (URL and author only). Pirate: unknown | Fonts, audio, `npc-pip-pirate` |
| Date obtained | Fonts: only the commit (`d468e4c`, 2026-09-05). Feather: no verification date | Fonts, `feather` |
| Licence identifier | Pirate: none | `npc-pip-pirate` |
| Pinned source revision | KayKit taken from a branch with no commit | 2 KayKit slabs |

### 4.2 Incorrect or conflicting records

| # | Records in conflict | Detail | Resolution needed |
|---|---|---|---|
| C1 | Three records conflict on `npc-harbor-master` and `npc-professor-ticktock`, from Quaternius Ultimate Modular Men (`Worker`, `Suit`) | (1) `ASSET_LICENCES.md` says they were retrieved on **2026-09-09**, after quaternius.com moved to the non-CC0 QAL on **2026-08-28**. (2) `ASSET_LICENSING_REPORT.md` section 1 says "CC0 1.0, taken before the QAL change". (3) `audio/ASSET_SOURCING_SHEETS.md` section 4.6 says the poly.pizza entries "Worker" and "Suit" in the same bundles are **CC-BY 3.0** (it names the Modular Women bundle).The only CC0 evidence is the archive's `License.txt` (zip sha256 `28cc9441…`), which is not available here | The owner states where and when the zip was downloaded and archives its `License.txt`. If it was taken from quaternius.com after 2026-08-28, QAL may govern ("the version in effect at the time you obtained the Assets"). Then replace (section 7) |
| C2 | Code against the ledger for the Quaternius nature pack (10 models) | (1) `model_packs.py` records `sourceUrl` `https://quaternius.com/packs/ultimatestylizednature.html`, the QAL site. (2) The ledger cites that page and the poly.pizza bundle. (3) The files carry no licence. The supplied `License.txt` is for another pack. The pages were checked 2026-12-04, after taking (2026-11-14). (4) Where `MapleTree_5_2.zip` was downloaded from is not recorded. | The owner states the download source and date. If it is the poly.pizza CC0 bundle, record and archive that page and point `sourceUrl` at it. Otherwise replace |
| C3 | Code against the ledger for audio dates | `sound_packs.py` records `licenceVerifiedOn` **2026-11-30** for all 23 `tr2-creek-sounds` files. The ledger says the first 12 were checked **2026-11-29** | Correct the code's date per batch (a provenance change to unpublished versions only) |
| C4 | Ledger generated-file count | The ledger says "the 112 `.gltf` files generated…" are original. The 2 orphans (`forest-bush`, `forest-tree`) are stamped but neither generated nor listed | Record them in the ledger, or remove them (housekeeping, owner authorisation) |
| C5 | Font licence against the permitted ids | The fonts are OFL-1.1. `licences.PERMITTED` and `ASSET_MANIFEST`'s `ASSET_LICENCES` allow only `CC0-1.0`, `original` and `proprietary`. Fonts sit outside the gate, so nothing fails, but OD-7 asks for a licence id per third-party asset | The owner confirms OFL-1.1 is accepted for fonts. Record the source URL, creator and an archived `OFL.txt` |
| C6 | Declared inventory count | `ASSET_LICENSING_REPORT.md` section 5 says the declared report covers 63 entries. It now prints 64 (63 pack entries plus the quarantined pirate). The flagged rows are unchanged | Update the count |
| C7 | D20 recommendation text | `ASSET_OWNER_DECISIONS.md` D20 says "existing imports already meet it" (`ASSET_REALM_GAPS_AUDIT.md` section 5.2). That check covered library models only, on 2026-12-04, after taking, and not the bundled NPCs (C1) | Superseded by OD-7 (section 8) |

## 5. Release blockers (OD-7)

An asset without verifiable licensing does not ship to production. "Ships" means:
- for bundled files, the web build (`react/public/` is copied into `dist/`);
- for Asset Library files, an upload to a shared or production library.

**Tier A: blocked until the owner supplies evidence or chooses a replacement.**

| Asset | Ships today? | Blocker | Clears when |
|---|---|---|---|
| `npc-harbor-master`, `npc-professor-ticktock` | **Yes, in the web bundle** (Clockwork Harbor; Ticktock stands in for Orion in the castle) | C1 | Archived CC0 evidence from before the QAL, or a replacement (section 7) |
| 10 Quaternius nature-pack models (`nature-bush-*`, `nature-flower-tropical-*`, `nature-grass-*`) | No (library, local only) | C2 | Archived poly.pizza CC0 bundle page and a corrected `sourceUrl`, or a replacement |
| `feather` | No (held, never published) | CC-BY-4.0 (ADR-028), unconfirmed | Replacement (D-LIC-1) |
| `npc-pip-pirate` | No (quarantined) | No licence (D-LIC-2) | Provenance from the owner, or removal (separate authorisation) |
| `lexend-variable-latin.woff2`, `figtree-variable-latin.woff2` | **Yes, in the web bundle** | C5, and no source recorded | The owner accepts OFL-1.1; source, creator and an archived `OFL.txt` recorded |

**Tier B: blocked only until the archive exists.** The records are complete and permitted.
- Bundled: 3 Kenney models, and 2 KayKit slabs (also pin the source commit).
- Library models: `campfire`, `tr2-bouncing-coconut`, `tr2-coconut-bell`, `tr2-lily-raft`,
  `tr2-doubloon`, `tr2-stepping-stone`, `tr2-spring-lily`, `tr2-checkpoint-flag`,
  `tr2-ravine-rock`, `tr2-pattern-pad`, `tr2-nest-gem`, 4 palms, `prop-wooden-barrel`,
  `nature-wood-log`, `nature-wood-log-moss` and `prop-wood-pile`.
- Audio: all 33 Freesound files. Also fix C3.

Not blocked: the 112 generated models and the favicons (original). The 2 orphaned generated files
are original by their stamp and unused; that is housekeeping only.

**Not shipped, outside OD-7's release scope:**
- `docs/images/prodigy.png`, a third-party copyrighted screenshot and an internal art reference.
  The ledger already asks to cite it or delete it.
- The QA screenshots and test fixtures.

## 6. Quarantine candidates

- **`feather`: recommended.** It is CC-BY-4.0 and unconfirmed, and it is held only by convention
  and by the report-only gate (`asset_licence_audit` flags it). Adding it to
  `licences.QUARANTINED` would make every publish path refuse it, as for the pirate.
  - This is protective, not destructive: nothing is deleted. But it is a code change, which this
    read-only audit does not make. It needs the manager's go-ahead.
  - Pirate's Leap already draws a procedural feather while no model is published.
- **`npc-harbor-master` and `npc-professor-ticktock`:** not a quarantine. They are bundled files,
  not library versions, and `QUARANTINED` gates only the library. If C1 cannot be closed, the
  remedy is the manifest swap in section 7.
- **The nature pack:** no quarantine needed now. It exists only in local development. Hold its
  upload to any shared library until C2 is closed (D10 is unanswered, so nothing uploads anyway).
- **`npc-pip-pirate`:** already quarantined. Keep it that way.

## 7. Recommended replacements

These are recommendations only. Nothing was replaced, and every replacement needs its own
authorised PR.

| Asset | Recommended | Why |
|---|---|---|
| `npc-harbor-master`, `npc-professor-ticktock` | If C1 cannot be closed, point both manifest ids back at generated characters, as before the import. The ledger: "Before this both loaded `npc-pip`". Better, give each a distinct generated stand-in | No licence risk, a two-url revert, nothing deleted. The loss: the two NPCs no longer look different from Pip |
| Nature pack (10) | If C2 cannot be closed: CC0 vegetation from a CC0-labelled source checked per model (Kenney, or poly.pizza entries labelled CC0), with OD-7 evidence captured at intake. Otherwise, the bundled `foliage-tree`, `rock` and generated foliage | Kenney's licence has not changed. The bundled kit already covers basic foliage |
| `feather` | For v1.0, keep the procedural feather (the current fallback). Source a CC0 feather after release, with OD-7 evidence. The Pixor lead in the ledger is unverified | No asset is needed to keep the reward working |
| `npc-pip-pirate` | `npc-pip` (already the fallback) | Unchanged |
| Fonts | None. Archive the evidence instead | OFL-1.1 is a standard font licence with no in-product attribution duty |

## 8. The OD-7 evidence standard (D20 answer)

Every third-party asset, whether bundled, library model, audio, image or font, needs these
before it ships:

1. **Source URL.** The exact page the file was taken from, per asset, never per bundle.
2. **Asset name and creator.** As the source page states them.
3. **Archived licence evidence.** At least one of these, stored where a reviewer can open it:
   - a copy of the licence file shipped with the asset (`License.txt` or `OFL.txt`), with its
     SHA-256;
   - an archived capture of the source page showing the licence on the day it was taken: a
     web archive URL, or a saved copy with its SHA-256.

   For Quaternius files (D20), the evidence must show the file was CC0 when taken.
4. **Date obtained.** The download date, not only the date the licence was checked.
5. **Licence identifier.** An SPDX id from the permitted list. Fonts need OFL-1.1 accepted first
   (C5).

**Proposed, not done here.** Each needs the manager's go-ahead, and those that change a shared
contract need the owner's:
- An evidence location in the repository for licence texts and page captures, for example
  `docs/licences/evidence/<pack>/`. These are small text or PDF files, with no secrets or child
  data.
- Provenance fields `obtainedOn` and `licenceEvidenceArchive` (a path or URL, plus SHA-256), on
  pack declarations and library versions.
- A `no_archived_evidence` reason in `asset_licence_audit`, and a release check that lists every
  tier A and tier B asset. Making it **blocking** turns D-LIC-3's report-only gate into a
  refusal. OD-7 may be that approval, but the manager should confirm.
- A deploy-runbook step (#395) to run that check before any release.

## 9. Reproduce

```bash
cd lai
python manage.py asset_licence_audit --declared      # no database: 64 declared, 2 flagged
python manage.py image_licence_audit --in-use-only   # needs a migrated database with the library
python manage.py asset_licence_audit                 # the same, for models and audio
```

The bundled-file checks are `git ls-files`, plus reading each third-party file's glTF `asset`
block. This report was written on `main` `59c022bd`.
