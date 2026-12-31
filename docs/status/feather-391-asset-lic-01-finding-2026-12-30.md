# Finding: feather replacement and Pip pirate quarantine (Trello #391, ASSET-LIC-01)

- **Status:** Finding (read-only audit, no code changed)
- **Owner:** LAI-10, Production Readiness hand-over from LAI-12 (LAI-12 confirms it touched nothing)
- **Baseline:** `main` 4e3906e1
- **Last reviewed:** 2026-12-30

## What is open: an asset and a human check, not a code defect

| Part | State on main | Evidence |
|---|---|---|
| "Feather renders as a key" (Trello #142, the original P1 defect) | Fixed. Pickups draw a feather, shell, key or neutral gem from `pickupLook.ts`; an unpublished model keeps the primitive feather. | Card #142 completion report (commit 9c87ee3); `pickupLook.test.ts` and `pickups.engine.test.ts` exist on main |
| CC-BY feather (`dudecon`, CC-BY-4.0) must not ship | Quarantined (ASSET-LIC-03, `licences.QUARANTINED`): `publish_version` refuses it, so the asset is never deliverable. Children see the procedural feather. | `docs/status/2026-12-12-asset-lic-03-quarantine-feather.md`; `apps/assets/tests/test_feather_quarantine.py` |
| `npc-pip-pirate` licence unknown (D-LIC-2) | Quarantined, `npc-pip` is the fallback (PR #307). | `apps/npcs/tests/test_pip_pirate_quarantine.py`; `npc-pip-pirate` is in `licences.QUARANTINED`; PR #307 merged |
| **CC0 replacement feather (D-LIC-1)** | **Open.** `docs/ASSET_LICENCES.md` still says "No CC0 candidate is recorded yet". | the ledger section "Feather replacement (ASSET-LIC-01)" |

## Why the replacement cannot be finished by an agent today

- LAI-17 named two CC0 leads on 2026-12-07 (card comment): "Robin Hood Hat" by DefecateRainbows
  (its separate feather mesh) and "Feather Pen" by AnyRPG, both on OpenGameArt. Both are Blender
  files, so each needs a separate, recolour and GLB export, then a SHA-256 pinned pack declaration.
- Those leads are **unverified**. On 2026-12-30 I tried to read both pages and OpenGameArt answered
  HTTP 403 to the automated fetch, so no licence text, author name or file list could be checked.
  I did not try other routes to get around the refusal. The ledger rule (a source page checked on
  the day, with the licence as the page states it) therefore cannot be met by an agent.
- The "Pixor CC0 feather" from the owner's 2026-11-15 brief was never received.
- No purchase, commission or live upload is allowed, and binaries are never committed. The upload
  waits for the hosted dev environment.

## What is needed (a human or an agent with browser access, no spend)

1. Open both pages in a browser; record title, author, the licence as shown (CC0 as the only
   licence, not one of several), file names and the retrieval date in the ledger table.
2. Pick one; export the feather to GLB (about 0.55 m tall, under the model budget), declare a pack
   in `model_packs.py` with the file's SHA-256, add the ledger and `ASSET_REALM_MANIFESTS.md` row 24.
3. Upload through Django after the dev deploy, import with the D-H1 licence confirmation, publish,
   then link it with the function `link_feather_model` in `lai/apps/regions/pirates_leap_seed.py` (not a management command; it sets the region pickup's asset id once the asset exists) (ids, pickup key and reward stay the same, so saved progress
   is preserved).

Until then production behaviour is correct and safe: the procedural feather is drawn, nothing
CC-BY or unlicensed is published.

## Owner decision

Whether to wait for the CC0 feather or accept the procedural feather for the release. Recommendation:
accept the procedural feather for the release candidate, and treat the CC0 model as an
asset-polish item after the hosted dev environment exists. It carries no licence risk today.
