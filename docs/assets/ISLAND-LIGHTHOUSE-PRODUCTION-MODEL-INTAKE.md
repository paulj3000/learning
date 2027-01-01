# My Island lighthouse: production model intake note

Status: DRAFT by LAI-11 (MLI-06), 2026-12-31, for LAI-14 review. Docs only. Owner decision D5:
the production lighthouse is openly licensed or original, supplied by the owner. Nothing is
purchased, commissioned or requested from any artist by an agent. No model, source or licence is
named here: every value below that says "owner supplies" is blank until the owner provides it, and
an agent must never guess one.

Until this intake completes, the lighthouse is the original placeholder
(`island-lighthouse-placeholder`, `docs/assets/ISLAND-LIGHTHOUSE-PLACEHOLDER-PROVENANCE.md`), shown
only in non-production builds. Children never see the production model until an administrator
publishes it (rule 6).

## 1. File rules

| Rule                     | Requirement                                                                                                                                                                                                                                            | Source                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Self-contained           | One `.glb`, or a `.gltf` whose every buffer and image is a `data:` URI. No external textures, no external URIs.                                                                                                                                        | `docs/adventures/asset-standard.md` section 5 and the validator (it follows no URI) |
| Pivot and units          | Ground pivot (the base of the tower at y = 0), 1 unit = 1 m, +Y up.                                                                                                                                                                                    | `docs/THREE_WORLD_ASSET_CONVENTIONS.md`                                             |
| Placement                | Stands on the lighthouse site plate (half size 2 m, a 4 m square) at (14, -9) in the island scene, so keep the footprint within about 3.6 m. Round or near-round bases need no particular facing; a model with a front faces the dock spawn at (9, 0). | `react/src/features/my-island/islandLayout.ts`                                      |
| Scale                    | The placeholder is about 4.9 m tall and 2.8 m wide at the base. The production model is within a similar range so the island composition holds. A taller model is an owner decision, not a silent change.                                              | placeholder provenance record                                                       |
| No compressed extensions | No Draco, meshopt or KTX2 (the validator refuses them).                                                                                                                                                                                                | asset-standard section 16                                                           |
| No child data            | No names, photos or personal identifiers anywhere in the file or its metadata. Strip location and camera metadata from textures.                                                                                                                       | `docs/ASSET_INTAKE_CHECKLIST.md` section 1.1                                        |

## 2. Budgets (cited, not invented)

| Budget                  | Value                                                                                                                                                                                                                   | Status and source                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| File size               | at most 2 MiB (the advisory warning), hard upload limit 50 MB for a model                                                                                                                                               | `lai/apps/assets/budgets.py` `MAX_MODEL_BYTES` (advisory, OD-1) and asset-standard section 5 |
| Triangles               | at most 10,000 for `kind` prop                                                                                                                                                                                          | `budgets.py` `TRIANGLE_BUDGETS` (advisory only, OD-1: breaches warn, never refuse)           |
| Texture size            | No numeric texture budget is approved. Image upload limit 10 MB per image. State the sizes actually used and keep them modest for tablets.                                                                              | asset-standard sections 5 and 15 (no project-wide numeric budget approved)                   |
| LOW tier                | No separate LOW model is required. On the LOW render tier the island scene does not fetch the lighthouse model and shows the settled plate (`islandSlotView`, tested). A LOD pair is added only with a measured reason. | `renderQuality.ts`, `THREE_WORLD_ASSET_CONVENTIONS.md` "LOD variants"                        |
| Real tablet performance | UNVERIFIED until a browser and device check is made (step 5 below).                                                                                                                                                     | asset-standard section 15                                                                    |

## 3. Licence and provenance evidence (owner supplies; never guessed)

Third-party or AI-generated models need all of these before an administrator can publish
(`lai/apps/assets/licence_audit.py`, `licences.py`: CC-BY is barred for now, ADR-028; the allowed
ids are CC0-1.0, OFL-1.1 for fonts, `original` and `proprietary` with a licence that allows
shipping in an app):

| Field                                                                     | Owner supplies                      |
| ------------------------------------------------------------------------- | ----------------------------------- |
| Author or creator                                                         | (blank)                             |
| Licence name, and the licence text or an archived copy of the source page | (blank)                             |
| Download or creation date (`obtainedOn`, an ISO date)                     | (blank)                             |
| Source URL, if third party                                                | (blank)                             |
| SHA-256 checksum of the file as uploaded                                  | (blank; the upload also records it) |
| Where the archived licence evidence is kept (`licenceEvidenceArchive`)    | (blank)                             |
| Modification made by us, if any                                           | (blank)                             |

If the model is **original** to the project (`original`): `author` (who made it), `creationRecord`
(how it was made) and the archived record of ownership or usage rights.

If the model is **AI-generated**: the repository's rule (`docs/ASSET_INTAKE_CHECKLIST.md` L2) is
that AI-generated models are accepted only with the owner's agreement and terms that grant
redistribution. The following are **this note's stricter addition**, not an existing repository
rule: the tool, the account and plan, the terms at the date of generation, and a written statement
that those terms allow commercial use in a children's product. The owner may decide to relax or
keep them.

LAI-13 reviews the licensing and safety record; LAI-14 reviews the asset record.

## 4. Steps

1. **Owner upload.** The owner uploads the file in Django Admin as a new version of a definition
   (staff with `assets.add_assetversion`). An agent does not upload.
2. **Admin validation.** The server checksums and validates it (format, size, structure, budgets as
   warnings). Findings are read and recorded.
3. **Preview.** Staff check scale, pivot and look in the sandboxed viewer.
4. **Confirm the licence evidence, then publish.** A person with the right permission runs the
   D-H1 "Confirm licence evidence" admin action on the version (it records who and when), and only
   then can an administrator with the `assets.publish_assetversion` permission (not view-only
   staff) publish it. The licence gate refuses a publish whose evidence is incomplete or
   unconfirmed, and it does not confirm anything by itself.
5. **Wire it, in one change** (a code change, owner-approved at that time, not part of this note):
   the definition's asset reference replaces the pending reference (`{kind:'asset', assetId}`
   instead of `D5_LIGHTHOUSE_ASSET`), and in the same change remove the placeholder file
   `react/public/models/island-lighthouse-placeholder.gltf`, its generator function, its manifest
   entry, its export row, its `DEVELOPMENT_PLACEHOLDERS` entry
   (`lai/apps/assets/importer.py`) together with the removal or inversion of
   `lai/apps/assets/tests/test_development_placeholder.py` (and the matching allowance in
   `test_real_bundled_models.py`) and the placeholder resolution in `islandSlotView.ts`; update
   the provenance record (or mark it retired); regenerate the content export and the Director
   golden digest (`npm run content:export`, `npm run golden:generate`); rebuild the admin preview
   bundle (`npm run build:admin-preview -w react`); update the licence ledger count; and make a
   browser check of the island on a tablet-class device, including the LOW tier and reduced motion.
6. **Children.** Children never use the model until an administrator has published it. Until then
   the pending reference stays calm (no model) in production, which is the shipped behaviour.

## 5. Not decided here

The model itself, its source and licence, who makes it, the file's final size, and the day it
arrives are the owner's. This note adds no code, flag or dependency, and approves nothing.
