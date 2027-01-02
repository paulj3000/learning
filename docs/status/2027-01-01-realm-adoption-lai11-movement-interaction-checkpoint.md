# Realm engine adoption, Phase 1: movement, collision, navigation, interaction (OIE) and client checkpoint/restart (LAI-11 section)

Status: Draft. Read-only audit, docs only, no code. Audited at `main` SHA `08148dd9` (branch
`integration/realm-engine-adoption-firepeak-treasure-cove`, tip `83453667`, which does not yet
contain this main SHA; this audit reads current `main` and is written to apply unchanged once the
integration branch catches up). Realms: Treasure Cove, Firepeak, North Pole. Flags stay off. North
Pole shipped behaviour does not change; North Pole 2.0 content is out of scope. Facts below were
read from the code by path. Nothing was run for this audit, so no test result is claimed; where a
count is cited it is quoted from an earlier, dated status file, not re-run here.

This is the LAI-11 companion to LAI-10's WSE and persistence section
(`docs/status/2026-12-31-realm-adoption-lai10-wse-persistence.md`, PR #697) and LAI-12's DAD,
NBDE, QPE, CAPE, EML and ALE section
(`docs/status/2026-12-31-realm-adoption-lai12-dad-npc-quest-content.md`, PR #698). This section
covers the remaining ground named in the task: the shared movement, collision and navigation
engine (not a flagged DS9 engine; a coordination hotspot under `AGENTS.md` section 3), the Object
Interaction Engine (OIE, ADR-094), and the client side of checkpoint and restart. LWE (ADR-093) is
touched only to record that it has no presence in these three realms. ALE, DAD, EML, NBDE, QPE,
CAPE and WSE are not repeated here.

## How this was produced

- **Read only.** Every fact below was read from the files at `08148dd9` by path and confirmed by
  grep for importers, so a claim of "no production caller" means no import was found outside the
  module's own test file, not that one could never exist.
- **Not run.** No test, server, build, browser or device check ran for this document. Test counts
  quoted from LAI-11's own earlier QA-STAB-01 audit
  (`docs/status/2026-12-16-qa-stab-lai11-game.md`, baseline `main` `5d1653fa`) are repeated as
  dated evidence, not re-verified at `08148dd9`.
- **Not read.** Deployed settings and `.env` files; whether any flag named below is on in a
  deployed environment cannot be verified from the repository.

## 1. Movement, collision and navigation (shared engine, no flag)

There is no per-realm switch for movement, jumping, collision or navigation: every realm runs the
same controller, camera, walk grid and navigation graph validator (`game/src/navigation/`,
`game/src/physics/` equivalents, `react/src/features/island-map/three/runtime/`). "Adoption" here
means whether the realm's manifest is covered by the shared validator and whether any known
finding remains open, not whether a separate engine is switched on.

| Realm | Status | Evidence | Gap / risk |
|---|---|---|---|
| Treasure Cove (`treasure-rush-cove`) | **Adopted.** Covered by the shipped-scene navigation graph validator; zero open findings. One required jump course (Pirate's Leap) with a required walking route and optional jump-only training steps. | `docs/engineering/navigation/graph-validation.md` ("The allowlist" is empty for `main`); `treasureCoveAdventure.json`/`.ts` comment: "the cove authors no movement or camera overrides... every capability takes its engine defaults"; QA-STAB-01 (LAI-11, `docs/status/2026-12-16-qa-stab-lai11-game.md` section 2) found no collision/physics defect, engine suite 280 passed on `5d1653fa` | None found. The adventure-definition file (`treasureCoveAdventure.json`) declares `movement.locomotion`, `movement.jump`, `camera.*` as capabilities for SDK validation only; it is not the runtime path (section 2 below) |
| Firepeak (`firepeak-volcano`, `firepeak-heart`) | **Adopted.** Same validator, same controller. One allowlisted optional jump route: the Heart's lava stepping stones. No Castle-style no-jump fix was needed here. | Graph-validation allowlist (empty for `main`; the four entries it once listed were all Storykeeper Castle, fixed by #314 and removed); QA-STAB-01 section 2: "optional jump routes (the Heart's lava stepping stones...)"; collision/platforming Django suites (Firepeak Heart layout, Firepeak, platforming, collision) 296 passed on `5d1653fa` | No Sprouts content exists in Firepeak (FP2-O4, open owner decision, noted by LAI-12's section 8), so Sprouts movement/navigation coverage for Firepeak is vacuous, not failing |
| North Pole (`north-pole-village` and its sub-scenes) | **Adopted**, with a narrower note than Treasure Cove or Firepeak. Same validator and controller. | Graph-validation allowlist empty; QA-STAB-01 section 2 lists "North Pole definitions" among the suites with no defect reproduced, 296 Django collision/platforming tests passed (shared count with Firepeak) | North Pole's 11 in-scene checkpoints (`north_pole_layout.py:2106`, per LAI-10's section 2) are a content/checkpoint question, not a movement defect; carried here only because the vertical-slice test (section 4) must still walk to each one |

**What "adopted" does not mean here:** the validator's own stated limits apply equally to all three
realms (`graph-validation.md`, "Limits"): host terrain height is not modelled beyond raised boxes
and stairs of allowed rise; two world states only (start and all gates open); reachability floods
from the spawn only, so a one-way drop with no stairs back is not caught by the existing check
(none found in any of the three realms, per LAI-14's 2026-12-13 round-trip check); a manifest's
`movement.collision` override is ignored, as in guided mode. These are pre-existing, whole-engine
limits, not something this phase introduces or needs to fix.

## 2. Interaction (OIE, ADR-094, `oie.interactableRegistry`)

Code: `game/src/interaction/interactableRegistry.ts` (the capability and registry, installed under
id `oie.interactableRegistry`), `game/src/components/{chests,collectibles,doors,triggers,carry}.ts`
(each registers with a `oie?.register(...)` guard so existing behaviour is unchanged when the
capability is absent), `react/src/features/game-engine/interaction/oieConfig.ts` (client build
flag `VITE_LAI_OIE_ENABLED`, default off), `manifestInteractables.ts` (an "observation only"
adapter that would describe a `ThreeLocationWorldView` manifest's own interactions as OIE
interactables, for comparison, without creating a second prompt).

| Realm | Status | What the client calls today | Flag-off regression evidence | Gap |
|---|---|---|---|---|
| Treasure Cove | **Declared, not wired.** `treasureCoveAdventure.json`/`.ts` (Realm SDK `AdventureDefinition`, GE-070) lists `oie.interactableRegistry` first among its capabilities, and is checked by `validateAdventure`, `npm run engine:validate` and a Django test that every chest, pickup, quest and checkpoint id in it is real. | Nothing. `TREASURE_COVE_ADVENTURE` has no importer outside `treasureCoveAdventure.test.ts` and `jumpCutOptIn.test.ts` (grep of `react/src`, `game/src`). Production Treasure Cove rendering goes through the manifest-driven `ThreeLocationWorldView` / region-play runtime, which the adventure-definition comment itself says "today... provide[s] every capability" without this file. | The registry has zero realm-production importers, so there is nothing to regress: `OIE_ENABLED` and `manifestInteractableSpecs` are read only by their own tests. The 1216/1216 full game-engine suite cited by the OIE-00 acceptance matrix (`docs/interaction/acceptance-matrix.md`, item 16, "chests work without OIE") is the existing flag-off evidence, engine-wide, not Cove-specific. | This refines the DS9 adoption table's "Registry only in Treasure Cove" (`docs/status/ds9-engine-adoption-table-2026-12-30.md`): the registry is declared for SDK/content validation, not instantiated at runtime for any child session |
| Firepeak | **Available, not applicable.** No `oie` reference anywhere under `regions/firepeak_seed.py`, `firepeak_heart_content.py`, or a Firepeak adventure-definition file (none exists; Firepeak has no `*Adventure.json/.ts` of the GE-070 kind). | Nothing. `game/src/components/*` register with OIE only when a scene installs the capability; no Firepeak manifest installs it. | Same as Treasure Cove: zero callers, so flag-off and flag-on are both inert for this realm today. | A Firepeak adoption would need its own adventure-definition file (there is none) or a different wiring point; not started, not blocking |
| North Pole | **Available, not applicable.** Same search, same result: no `oie` reference in `regions/north_pole_seed.py`, `north_pole_layout.py` or `north_pole_puzzles.py`, and no North Pole adventure-definition file. | Nothing. | Same as above. | Same as above. The 11 engine checkpoints (LAI-10 section 2) and North Pole's chests/triggers/doors would be the interaction surface if OIE were adopted here; none of it is wired |

**Known design gap, carried from the ADR package (LAI-11's earlier note, cited in the ADR-091 to
096 owner package and the DS9 adoption table):** the live scene focuses by raycast through the
reticle; the registry (where anything used it) would focus by nearest-within-radius
(`manifestInteractables.ts` docstring). The two can disagree about which object is focused at a
given moment. This is unresolved in the OIE-00 design itself, not a per-realm defect, and it
applies identically were any of the three realms to adopt OIE next.

**LWE (ADR-093) for these three realms: no presence.** `livingWorldCapability`,
`VITE_LAI_LWE_ENABLED` and `features/living-world` have exactly one manifest importer on `main`,
`react/src/features/island-map/three/runtime/manifests/pirateBuilderBay.ts`; grep of the Treasure
Cove, Firepeak and North Pole manifests and seeds finds none. LWE is therefore out of scope for
this phase's three realms as shipped code, not merely as a disabled flag; nothing here recommends
adopting it for them.

## 3. Checkpoint and restart: the client side

LAI-10's section covers the server (`wse.py`, `play.py`, the flag, storage). This section is what
the client actually calls today, which is the same for all three realms because checkpointing is
not realm-specific code.

- **The only checkpoint the client saves:** `react/src/features/region-play/useRegionPlay.ts:380`
  calls `api.saveRegionCheckpoint(...)` (`react/src/api/play/playApi.ts:88,126`), which reaches
  `play_views.py`'s `checkpoint` action. That is the same action LAI-10's section 1 describes:
  routed to the new WSE write only when `LAI_WSE_ENABLED` is on; otherwise it falls through to the
  pre-WSE lifecycle action, unchanged. No realm branches this call differently.
- **Retry and coalescing.** `checkpointSaver.ts` (`react/src/features/island-map/three/runtime/`)
  is the one saver per child, shared across every 3D scene the child visits
  (`checkpointSaverFor`), so a late retry from a scene the child has already left can never
  overwrite a newer save from the next one. Transient failures retry with backoff (1, 2, 4, 8, then
  every 15 seconds, and at once on `online`); a 400/401/403/404/409 is dropped, never retried. This
  was already recorded as merged and "Ready" in LAI-10's section 3 status table; it is general
  infrastructure, not adopted per realm.
- **No client calls the new WSE-specific route.** `entry/checkpoint/` (the route LAI-ADV-LIFECYCLE-01c
  added) has no caller in `react/src` or `game/src` today. This is tracked as card `X9DxI47t` and
  recorded "REQUIRES ADDITIONAL DEVELOPMENT" against PR #473/#488 in the 2027-01-01 DC
  reconciliation (`docs/status/dc-reconciliation-2027-01-01.md` row for #473). It is unchanged by
  this audit: still open, still a client-wiring gap, not a regression.
- **Safe spawn fallback.** An unknown, covered or walled-off checkpoint falls back to the region
  entry (merged, tested in every source location per LAI-10's section 3 table); this applies to
  all three realms identically because it is in the shared spawn-resolution path, not realm code.
- **Per-realm authored checkpoints, repeated from LAI-10's section 2 for this audit's own
  navigation cross-check:** Treasure Cove has one (`cove-landing`); Firepeak has two, one per
  region (`base-camp`, the Heart's `SPAWN_ID`); North Pole has one `SpawnPoint` row
  (`np-cp-landing`) plus 11 client-side engine checkpoints that are not `SpawnPoint` rows and
  would be rejected by WSE as `unknown_checkpoint` if ever sent. The navigation graph validator
  (section 1) checks every one of these as a `CHECKPOINT_OFF_WALKABLE` candidate and found none
  off walkable ground for any realm.

## 4. What a vertical-slice test must cover, per realm

None of this is written today; this lists what a Phase 2 vertical slice needs before any of
movement, OIE or client checkpoint wiring could be called adopted rather than available.

**All three realms, shared:**
1. Walk from the realm's entry spawn to every required interaction and NAVIGATE target with no
   jump, reusing the navigation graph validator's own method (`floodReachable`, no-jump search) so
   the check is not a second implementation.
2. Save a checkpoint through the existing `checkpoint` action with the WSE flag both off and on,
   and confirm restart (Start Over) and Continue land the child on walkable ground at that
   checkpoint, not only at the region entry.
3. With `VITE_LAI_OIE_ENABLED` on and off, confirm the existing prompt, focus and interact path
   (`focusPrompt`, `WorldHud`) is pixel-for-pixel unchanged, since no manifest installs the
   capability; this is currently true by construction (no caller), and the test should pin that
   fact so a future wiring change is caught if it silently changes the default path.
4. Re-run the existing `test_adv_lifecycle_never_erases.py` scenarios (LAI-11's lifecycle test,
   `docs/status/2026-12-16-qa-stab-lai11-lifecycle-never-erases.md`) against whichever realm is
   first adopted, since a checkpoint change is exactly the kind of edit that test is built to
   catch.

**Treasure Cove specific:** exercise Pirate's Leap's four course checkpoints (required walking
route plus optional jump-only training) with the shared controller, since it is the one realm with
an authored jump course under the adventure-definition file; and confirm `TREASURE_COVE_ADVENTURE`
staying an SDK-validation-only artifact (no runtime import) is still the case, so a future change
that wires it in is a visible, reviewed decision and not a silent behaviour change.

**Firepeak specific:** the Heart's progression gate (`the-volcano-awakens` before
`the-heart-of-firepeak`, per LAI-12's QPE section) must stay enforced through any checkpoint
restore; a vertical slice should restore mid-Heart and confirm the volcano region's separate
checkpoint (`base-camp`) is not confused with the Heart's.

**North Pole specific:** the 11 client-side engine checkpoints versus the one authored
`SpawnPoint` (`np-cp-landing`) is the one place a vertical slice could regress silently: a test
should drive each of the 9 zone checkpoints and 2 lake-bank checkpoints through the real client
path and confirm none is ever sent to `saveRegionCheckpoint` (today's behaviour, per LAI-10's
section 2 read of `useRegionVisit.tsx:58-61`, which drops a save whose id has no `<regionId>:`
prefix), so that authoring new `SpawnPoint` rows for some of them later is a deliberate content
change, not something a refactor does by accident.

## 5. Gameplay regression evidence (flag-off identity)

- **Client build flags** (`VITE_LAI_OIE_ENABLED`, `VITE_LAI_LWE_ENABLED`) are read only by their
  own config modules and their own tests; no realm manifest for Treasure Cove, Firepeak or North
  Pole imports either. There is nothing for a flag flip to regress in these three realms today,
  which this audit treats as the strongest form of flag-off safety (no code path exists to leak).
- **Movement, collision and navigation carry no flag.** Their regression evidence is the shipped-
  scene navigation graph validator's empty allowlist (section 1) and the QA-STAB-01 (LAI-11) full
  read at `5d1653fa` (engine 280 passed; React runtime 401 passed across derived colliders,
  passages, collision profiles, manifest walkability, guided stairs, safe spawn, checkpoint saver,
  Pirate's Leap, Firepeak and North Pole definitions, cross-realm checkpoints and navigation, quest
  reachability; Django 296 passed for layouts and platforming). These counts are dated evidence
  from that audit, not re-run for this document; nothing found since then (per the DS9 table's
  "what changed on main" log, which lists only OIE-05 and CAE/My Living Island changes, none of
  them in `game/src/navigation` or the walk grid) suggests they would differ materially at
  `08148dd9`.
- **Server-side flag-off identity** for WSE, DAD, ALE and EML (none of which this section repeats
  in detail) is pinned by `test_nge_flag_off_defaults.py` and
  `core/tests/test_ds9_production_independence.py`, per LAI-10's and LAI-12's sections; this audit
  adds no new server flag and relies on those same tests remaining green.

## 6. Risks

1. **OIE's raycast-vs-nearest-radius disagreement** (section 2) is a design gap in OIE-00 itself. If
   any realm adopts OIE before this is settled, a child could see the registry-favoured prompt
   differ from the scene's own aim-ray prompt. Recommendation: settle this in the OIE-00 design
   before any realm adoption, not per realm.
2. **The client checkpoint-wiring gap (`entry/checkpoint/`, card `X9DxI47t`)** means a realm-level
   "adopt WSE" decision is not the same as "the client resumes through WSE." Turning the WSE flag
   on today would not change what a child experiences, because the client never calls the new
   route; this is a reminder for whoever makes flag-activation decisions, not a new finding.
3. **North Pole's 11 client checkpoints versus one `SpawnPoint`** is a content-authoring decision
   (LAI-10's section 6, item A) with a movement-side consequence: until more `SpawnPoint` rows are
   authored, any server-side resume for North Pole always lands at the village entry, which is a
   correctness risk only if a future change assumes otherwise without checking.
4. **No adventure-definition file exists for Firepeak or North Pole** (only Treasure Cove has one,
   GE-070). A vertical slice that tries to reuse the Cove's SDK-validation pattern for the other
   two realms needs one authored first; this is scope, not a defect.
5. **Jump accessibility stays correct today** (required routes never need a jump, per the
   validator and the jumping standard), but any new authored checkpoint or interaction must be
   re-checked by the same validator before it ships, for all three realms equally.

No security, child-privacy, data-deletion or production-readiness defect was found. No child data,
names or secrets appear in this document.
