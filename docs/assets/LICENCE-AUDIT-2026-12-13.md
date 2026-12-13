# OD-7 licence re-audit of `main` (LAI-13, 2026-12-13)

Status: **report, read only.** Asked for by the Engine Completion Directive (2026-12-13), Wave 1
item 3. Baseline `main` `66d91987`. It follows the first audit (`LICENCE-AUDIT-2026-12-12.md`,
#407, on `main` `59c022bd`). Since that audit, #416, #420 and #421 archived licence evidence.

The audit changed, quarantined and imported nothing. It used no network and no AWS. It read only
the repository: the pack declarations through Django (`model_packs.PACKS`,
`sound_packs.SOUND_PACKS`, `licences.QUARANTINED`), the evidence archive
`docs/assets/licence-evidence/`, and every tracked binary under `react/public/` and
`content/models/`. A second run used the eight open asset PRs merged locally on top of `main`
(#381, #389, #395, #403, #411, #414, #417, #419), to show the state after they merge. It runs
again on LAI-15's integration branch once that branch is named.

## 1. Answer first

On `main` `66d91987`, **four groups fail OD-7**. Every one is already quarantined, or removed by an
open PR:

| Asset | What fails | Status |
|---|---|---|
| `npc-harbor-master`, `npc-professor-ticktock` (`react/public/models/*.gltf`, **shipped in the web bundle**) | No archived evidence, no recorded hash, no per-asset source. Quaternius timing conflict (C1 in the first audit) | **Removed by #419** (OD-22). After #419 they fail nothing because they are gone |
| The 10 Quaternius nature models (`nature-bush-*`, `nature-flower-tropical-*`, `nature-grass-*`; Asset Library) | No per-asset source URL, no archived evidence, so integrity cannot be checked | **Quarantined and replaced by generated vegetation in #417** (OD-18) |
| `feather` (Asset Library) | CC-BY-4.0 (needs an attribution surface, ADR-028); no per-asset source, no evidence, no date | Already quarantined (ASSET-LIC-03) |
| `npc-pip-pirate` (`content/models/`, not shipped) | No source, licence or evidence | Already quarantined (D-LIC-2) |

**Everything else passes every OD-7 item but one.** That is 19 library models, 33 library sounds,
5 bundled models and 2 fonts. They all have identity, creator, source URL, licence, archived
evidence, attribution and integrity. The one gap: **the pack declarations do not record the date
obtained.** On `main` there is no field for it. #414 adds `obtainedOn` and
`licenceEvidenceArchive`, but no pack fills them in yet. So `--release-evidence` still lists all
64 declared entries, even though 52 of them have their evidence archived. See section 4.

The quarantine itself had gaps in delivery. They are fixed in ASSET-QUAR-01 (section 5).

## 2. What was checked

These are OD-7's items, as the first audit set them out in its section 8, and how each was
checked for each asset:

| Item | Library models and sounds | Bundled files (`react/public/`) |
|---|---|---|
| Identity | Asset id and display name in the declaration | Path in the repository |
| Creator | Declared author equals the creator on the captured source page. For Kenney packs, the pack's archived licence | Pack row in the evidence README |
| Source URL | Per-asset `sourceUrl` (a poly.pizza `/m/` page, a Freesound sound page, or the kenney.nl pack page) | Pack row in the evidence README |
| Licence | Declared `licenceId` is CC0-1.0 and the captured page shows CC0 | CC0 (Kenney, KayKit) or OFL-1.1 (fonts, OD-17) |
| Archived evidence | A capture in `poly-pizza/` or `freesound/`, or a pack folder holding the licence text | A pack folder holding the licence text |
| Date obtained | `obtainedOn` in the provenance record | Archive and re-verification dates in the README |
| Attribution | Not a CC-BY licence (none needs credit) | Same |
| Integrity | Declared `sourceSha256` equals the captured download's SHA-256. For Kenney, the pinned digest equals the README's reproduced digest | The file's SHA-256 equals the README's "Shipped files" table |

The bell sounds' declared author is `sgossner (VSCO 2 CE)` and their page says `sgossner`. That
is the same creator: the declaration adds the sample library the recording comes from, so it was
counted as a match, as `test_source_page_captures.py` does.

## 3. Results

| Group | Count | Fails |
|---|---|---|
| Library models: poly.pizza (Quaternius, Kenney, KayKit, iPoly3D uploads) | 17 | Date obtained only |
| Library models: Kenney packs (`campfire`, `tr2-bouncing-coconut`) | 2 | Date obtained only |
| Library models: Quaternius nature pack | 10 | Source URL, evidence, integrity (date too). Quarantined by #417 |
| Library model: `feather` | 1 | Source URL, licence, evidence, attribution, integrity (date too). Quarantined |
| Library sounds: Freesound | 33 | Date obtained only |
| Bundled models: Kenney (3), KayKit (2) | 5 | None |
| Bundled fonts: Lexend, Figtree | 2 | None |
| Bundled models: Quaternius NPCs | 2 | Everything but identity. Removed by #419 |
| `content/models/npc-pip-pirate.glb` | 1 | Everything but identity. Quarantined, not shipped |

The other 112 files in `react/public/models/` carry the `world-asset-pipeline` generator stamp.
They are original, made in this repository, and outside OD-7.

**After the eight PRs merge** (the local merge run), the two Quaternius NPC files are gone and
the 10 nature models are quarantined. Nothing unquarantined then fails any OD-7 item except the
date obtained.

## 4. The date obtained (for the manager and the owner)

All 52 passing library entries lack only the date obtained. OD-20 and OD-21 re-downloaded every
one of their sources on 2026-12-13, under a page that showed CC0 that day, and each download is
byte-identical to the declared hash. The ledger records when each licence was *checked*
(2026-11-14 to 2026-12-01), but not when each file was *downloaded*.

There are two honest ways to fill `obtainedOn`:
- **A.** Use the ledger's verification date. That is the date the licence was checked, and the
  file was presumably obtained then, but the ledger does not say so.
- **B.** Use 2026-12-13, the re-download date, with `licenceEvidenceArchive` pointing at that
  day's capture. Those exact bytes were obtained under CC0 on that date, and the capture proves it.

LAI-13 recommends **B**, because it is the date the archived evidence proves. Neither is done
here: it writes a date into provenance records, which needs a decision. Once chosen, it is one
reviewed change to the pack declarations, stacked on #414. After it, `--release-evidence` would
list only the quarantined entries.

## 5. Quarantine: delivery gaps found and fixed (ASSET-QUAR-01)

While proving item 4 of the directive, the tests found that on `main`:
- `resolver.resolve` delivered a version published *before* its asset was quarantined;
- `play_state._deliverable` was true for such an asset, or for one with a bundled file;
- the Pirate's Leap seed linked the feather placement to the quarantined `feather` model.

No quarantined asset is published on `main` or in any release the ledger records, so nothing
reached a child. The gap would matter for the nature models, which the ledger records as
published locally and #417 quarantines. ASSET-QUAR-01 closes all three, with tests parametrised
over the whole quarantine list.

## 6. Reproduce

The checks in section 2 were run by a read-only script against a checkout, with Django settings
for imports only (it reads no database). The same facts are pinned in the repository by:
- `lai/apps/assets/tests/test_source_page_captures.py` (poly.pizza and Freesound: licence,
  creator, hash);
- `lai/apps/assets/tests/test_pack_licence_evidence.py` (packs, shipped files, fonts);
- `python manage.py asset_licence_audit --declared` (licence findings), and with #414,
  `--release-evidence --as-of <date>` (OD-7 fields).

## 7. Re-run on `integration/four-engine-rc` (`34a59108`)

The branch is `main` `66d91987` plus one commit, LAI-15's composition record. It holds none of
the asset PRs yet (#414, #444, #439, #417, #419, #411, #381, #403, #395, #389). The audit gives
the same result as on `main`: 73 third-party entries. Four groups fail OD-7, the ones in section
1:
- the two Quaternius NPC files (removed by #419);
- the 10 nature models (#417);
- `feather`;
- `npc-pip-pirate`.

The other 59 lack only the date obtained, which #444 records. It runs again once the asset PRs
are composed into the branch.
