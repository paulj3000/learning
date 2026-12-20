# Owner QA reconciliation: LAI-13 shard (Asset Library, asset processing and Lambda workers, Sound Manager, infrastructure)

- Agent: LAI-13. Date: 2026-12-20. Brief: `docs/status/oqa-shards/BRIEF.md` (`e40ba2de`).
- Verified against GitHub main `3ad87984`. Every merge commit named below was checked with
  `git merge-base --is-ancestor` and is on main. PR states come from `gh pr view`.
- Read-only audit: no application source changed, no AWS call, no Trello write, no deploy. **No tests
  were run for this audit.** Test files are named as evidence that exists on main; they were not run here.
- Owner QA evidence: none of these 21 cards has an owner acceptance comment. The last activity on
  most of them is the LAI 18 audit (2026-12-05). The owner QA sessions of 16 to 20 December covered
  none of them. `docs/status/LAI18_OWNER_QA_CHECKLIST.md` on main still has the "[ ] Passed" boxes
  unticked for these cards.

## Summary

| Class | Count | Cards |
|---|---|---|
| A Already accepted | 0 | none |
| B Technical verification only | 0 | none |
| C Manual owner QA required | 20 | #5, #44, #45, #46, #47, #49, #50, #51, #52, #137, #138, #141, #142, #143, #173, #174, #175, #176, #246, #247 |
| D Duplicate or superseded | 0 | none (#143 is a parent roll-up, kept as C; it could be read as D, with #174 and #175 canonical) |
| E Development incomplete | 0 | none |
| F Rework required | 0 | none |
| G Owner decision required | 1 | #48 (live AWS deploy authorization) |

Why no card is B: each one either states `owner_approval_required`, needs a staff-facing check in
Django Admin or the browser, or has criteria that need a live AWS deploy, and nothing has been deployed.

Sub-decisions on C cards:
- #5: waive or defer the audible checks SM-P4-V and SM-P7-V while the Treasure Rush audio files are missing.
- #51: confirm the card closes on phase 1 only, with phase 2 canonical on #173.
- #137: close the optional rock, fern and coconut models (TR-NAT-04, 05 and 09) or keep them open.
- #173, #174, #176 (live part): if no DEV deploy is authorized, these cannot finish; propose Blocked.

#173 investigated first: it is **not** design-only. The description's "design only, NOT authorized"
line is stale; LAI 05 said so on 2026-11-25. ADR-067, `native/ffmpeg/`, `lambda/audio_worker/`,
`lai/apps/audio/transcoding.py` and audio migration 0006 are on main (PR #71). Two things remain: an
arm64 FFmpeg layer build (the README shows only a local x86_64 build, and `release-prod-workers.yml`
has never run) and the owner's DEV acceptance (§12.2).

## Proposed owner sessions (one action covers several cards)

| Session | Package | Cards | Needs AWS |
|---|---|---|---|
| S1: local Admin, processing | QA-09 | #44, #45, #46, #47, #49, #50, #51, #52 | no |
| S2: local Admin, dependencies | QA-08 | #246 (checks 1 to 9), #247 | no |
| S3: local Admin and browser, capture and artifacts | QA-09 | #175, #176 (local part), which closes #143's local part | no |
| S4: Treasure Cove and Pirate's Leap walk-through | QA-08 | #137, #138, #141, #142 | no |
| S5: Sound Manager by ear | QA-09 | #5 (blocked on the audio content, or a waiver) | no |
| S6: DEV deploy acceptance | QA-12 and QA-09 | #48, #173, #174, #176 (live part), then #143; with LAI-LAMBDA-011 (#54) | yes, needs authorization |

For S1, running `scripts/processing/local-demo.sh` (zero AWS calls) and then opening Admin > Jobs >
Processing jobs covers the local scope of #44, #45, #46, #47 and #49 together. One GLB upload with
`LAI_ASSET_ASYNC_VALIDATION=on` and `LAI_JOBS_BACKEND=inline` also covers #45, #47, #49 and #50.

## Defects and doc follow-ups (proposed tickets; not fixed here)

1. `docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md` lines 3 and 47 still say to check out
   `feature/treasure-rush-palm-trees`, but the work is on main. This affects the QA steps for #141 and
   #142. Proposed: a docs-only fix.
2. `docs/IMPLEMENTATION_STATUS.md` (about lines 1895 to 2140) and `tasks/TASK_TRACKER.md` (about lines
   1400 to 1490) still say "not merged" for LAI-LAMBDA-001 to 014 after PR #71 (noted in the LAI 18
   audit). Proposed: a docs refresh.
3. The descriptions of #173, #174 and #246 have stale "design only" or "In Development" text.
   Proposed: an agent updates the descriptions when it reconciles each card.
4. Not verified: whether audio transcoding (#173) or image conversion (#174) have a supported local
   path on main using the inline backend with a local ffmpeg or Pillow. Card comments from 2026-11-18
   mention a local demo. If one exists, part of S6 could move to a local session.

Shared facts for #44 to #52 and #143 to #176: the canonical merge is PR #71 "Lambda processing
reconciled with main (LAI-LAMBDA-001–014)", `f0de1087`, merged 2026-11-24. PRs #40, #41, #42 and #43
were closed unmerged and are superseded. ADR-064 (a zip worker on LaiDevPlatform) supersedes the
ECR, separate-stack and container wording in the card texts. Live acceptance is LAI-LAMBDA-011 (#54);
the production rollout is LAI-LAMBDA-012 (#55). Both are outside this shard. The feature switches
`LAI_AUDIO_TRANSCODING`, `LAI_IMAGE_CONVERSION` and `LAI_THUMBNAIL_CAPTURE` default to off
(`lai/config/settings/base.py:821-825`).

## Per card

Each card ends with the exact Trello reconciliation comment, to post after LAI-14 has verified this shard.

### #5 QRPNnVGO: [Subproject] Sound Manager
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 (S5).
- **Merges:** PR #3 `db1ebb4` (SM-P1 to P8, 2026-11-07); PR #22 `46adcd90` (live Polly path, 2026-11-11).
- **Tests on main:**
  - `react/src/audio/SoundManager*.test.ts`, `AudioEngine*.test.ts`, `spatial.test.ts`
  - `react/src/audio/music/`, `preferences/`, `speech/`, `manifest/` tests
- **Owner evidence:** live Polly accepted on 2026-11-11 (PR #22, `docs/NPC_MANAGER_AI_POLLY_ACCEPTANCE.md` L2). Nothing for playback.
- **Outstanding:**
  - SM-P4-V: hear the Treasure Rush cues.
  - SM-P7-V: hear spatial positions and falloff, and the Lookout wind bed.
  - A browser check of cues, captions, mute and volume, and fake-Polly speech.
  - **Blocker:** `docs/audio/TREASURE_RUSH_AUDIO.md` §7 says all 15 files are missing, so SM-P4-V cannot run.
- **Manual steps:**
  1. In local Admin > Sound Manager, run `seed_treasure_rush_sound` and publish the cues.
  2. Play Treasure Rush with sound on. Walk the ocean, jungle and cave zones and Lookout Point.
  3. Open a chest, reveal the treasure, take the key and open the gate.
  4. Toggle mute and volume, and trigger Chatty's speech.
- **Expected:**
  - one ambience bed per zone;
  - chest and gate sounds are positional;
  - feedback and music are flat;
  - captions are shown;
  - mute and volume apply live.
- **Evidence required:** a dated Passed or Defects comment naming the browser.
- **Decision:** waive or defer SM-P4-V and SM-P7-V while the audio content is missing.
- **Related:** #51, TR-19.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: Sound Manager SM-P1 to P8 and live Polly.
  > - Verified on main `3ad87984`: PR #3 `db1ebb4` and PR #22 `46adcd90`. Unit tests are on main under `react/src/audio/`.
  > - Owner QA: live Polly accepted 2026-11-11; playback not yet heard.
  > - Outstanding: SM-P4-V and SM-P7-V, and the browser audio check. Blocked by the missing Treasure Rush audio (TREASURE_RUSH_AUDIO §7) unless the owner waives it.
  > - Classification: C. Disposition: stays in Owner QA, package QA-09.

### #44 N5lWZeq4: [LAI-LAMBDA-001] Shared processing library and job contracts
- **Classification:** C (light). The code criteria are met; the card keeps an explicit owner review. If the owner waives that review, it becomes B.
- **Proposed list:** Owner QA, then Complete on sign-off. **Package:** QA-09 (S1).
- **Merge:** PR #71 `f0de1087`.
- **Tests on main:** 34 files, `tests/processing/test_processing_*.py`.
- **Owner evidence:** none. The owner merged #71 on 2026-11-24, which is not acceptance.
- **Manual steps:** review `docs/processing/CONTRACTS.md` and `CANONICAL_PATH.md`. Optionally run `PYTHONPATH=processing python -m lai_processing processors list`.
- **Expected:** the processors are listed, with no Django or boto3 imports.
- **Evidence required:** the owner's "accepted" comment.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: shared processing library and contracts.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. 34 contract tests on main in `tests/processing/`.
  > - Owner QA: none recorded.
  > - Outstanding: owner review of CONTRACTS.md and CANONICAL_PATH.md.
  > - Classification: C, light; B if the owner waives the review. Disposition: Owner QA, package QA-09 session S1.

### #45 PDHxtgBP: [LAI-LAMBDA-002] GLB validator and metadata extractor
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 (S1).
- **Merge:** PR #71 `f0de1087`.
- **Tests on main:**
  - `tests/processing/test_processing_glb_*.py`, `test_processing_gltf_{meshopt,ktx2}.py`
  - `lai/apps/assets/tests/test_glb_processing_parity.py`, `test_glb_limit.py`
- **Owner evidence:** none. Decisions on record: the 50 MiB ceiling; Meshopt and KTX2 gated off.
- **Manual steps:** in local Admin with `LAI_ASSET_ASYNC_VALIDATION=on` and `LAI_JOBS_BACKEND=inline`, upload a known-good GLB (an NPC with Mixamo clips) and a malformed GLB.
- **Expected:** the good file shows background validation with its clip names and counts; the bad file is rejected with a safe code.
- **Evidence required:** a screenshot and a comment.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: GLB validator and metadata.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. GLB processing and parity tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: an Admin upload check with a good and a bad GLB.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #46 ckPzB21a: [LAI-LAMBDA-003] Local worker, storage adapters and Lambda runtime parity
- **Classification:** C. Local parity is met; live Lambda parity depends on the LAI-LAMBDA-011 deploy.
- **Proposed list:** Owner QA. The owner may accept the local scope and leave the live part on #54. **Package:** QA-09 (S1).
- **Merge:** PR #71 `f0de1087`. The ECR and container scope is superseded by ADR-064 (zip).
- **Tests on main:** `tests/lambda/test_jobs_worker_*.py`, `tests/lambda/test_import_policy.py`, `lai/apps/jobs/tests/test_contract_storage_errors.py`.
- **Owner evidence:** none.
- **Manual steps:** run `scripts/processing/local-demo.sh`.
- **Expected:** upload, validate, duplicate ignored, explicit publish, and the reject path, with 0 AWS calls; the demo prints pass.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: local worker and runtime parity.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Worker and import-policy tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: local-demo.sh run by the owner. Live parity is on LAI-LAMBDA-011 (#54).
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #47 tMJsWpFd: [LAI-LAMBDA-004] Django ProcessingJob models and API/Admin status
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 (S1).
- **Merge:** PR #71 `f0de1087` (`lai/apps/jobs`, migrations 0002 to 0005).
- **Accepted deviation:** generic job states replace UPLOADING and READY_FOR_REVIEW (ADR-062 and ADR-064).
- **Tests on main:** `lai/apps/jobs/tests/test_{jobs_services,jobs_core,contract_kinds,migration_rollback,failed_job_retention,jobs_admin_settings,workloads,workload_settings,release_check}.py`.
- **Owner evidence:** none.
- **Manual steps:** after the local demo, open Admin > Jobs > Processing jobs.
- **Expected:** read-only rows with status, attempts and error code, and no publish action.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: ProcessingJob model and Admin status.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Jobs app tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: an Admin > Processing jobs check after the local demo.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #48 cgbkYzMc: [LAI-LAMBDA-005] AWS infrastructure: S3, SQS and Lambda workers
- **Classification:** G. Live infrastructure is required, nothing is deployed, and A9 ("no live AWS deployment authorized") still holds.
- **Proposed list:** Blocked until a deploy is authorized. Alternatively keep it in Owner QA tagged QA-12 (S6).
- **Merge:** PR #71 `f0de1087`.
  - Infrastructure: `infra/lib/devPlatformStack.ts`, `infra/config/prod-processing.json` (off).
  - Release workflow: `.github/workflows/release-prod-workers.yml`, which has never run.
- **Tests on main:** `infra/lib/devPlatformStack.test.ts` (CDK synth).
- **Owner evidence:** approvals A1 to A9, B4 to B7 and the scoped ListBucket. No acceptance.
- **Decision:** authorize the LAI-LAMBDA-011 dev deployment, or accept the code and synth only and move the live part to #54.
- **After deploy:** `docs/processing/LAI-LAMBDA-011-dev-acceptance.md` tier 1. Expected: the queues and DLQs exist, the DLQ alarms exist, and a missing key returns 404, not 403.
- **Related:** #54 and #55, the likely canonical home for the live scope. Prod reserved concurrency has moved to #55.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: S3, SQS and Lambda infrastructure.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`; the CDK synth test is on main. Nothing is deployed, and the release workflow has never run.
  > - Owner QA: approvals only, no acceptance.
  > - Outstanding: the live deploy and the LAI-LAMBDA-011 tier 1 checks.
  > - Classification: G. Decision: authorize the dev deploy, or accept code and synth only and move the live scope to #54.
  > - Disposition: Blocked pending that decision, package QA-12 session S6.

### #49 SYUqyvWM: [LAI-LAMBDA-006] S3 upload, queue dispatch and completion integration
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 (S1); the live part is QA-12 under #54.
- **Merge:** PR #71 `f0de1087`.
- **Accepted scope change:** the presigned PUT (Option B) was deferred by the owner; Option A was implemented.
- **Tests on main:**
  - `lai/apps/assets/tests/test_async_upload.py`, `test_model_validation_{results,canonical,retry}.py`
  - `lai/apps/jobs/tests/test_jobs_services.py`
  - `scripts/processing/completion_demo.py`
- **Owner evidence:** none.
- **Manual steps:** run local-demo.sh, or with the flag on, upload a GLB in local Admin.
- **Expected:**
  - The version goes DRAFT, then VALIDATED.
  - A duplicate result is ignored.
  - Nothing publishes until staff press Publish.
  - With the flag off, behaviour is unchanged.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: upload, dispatch and completion.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Async upload and validation-result tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: a local Admin upload check. The live part is on #54.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #50 WQAi4PAi: [LAI-LAMBDA-007] Django Asset Library validation results and release gates
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 (S1).
- **Merges:** PR #71 `f0de1087`; PR #84 `9b1697dc`. PR #42 was closed and superseded.
- **Tests on main:** `lai/apps/assets/tests/test_publication_gate.py`, `test_publication_gate_latest.py`, `test_admin_validation.py`.
- **Owner evidence:** policy approvals on 2026-11-17 and 2026-11-18. No acceptance.
- **Manual steps:** in local Admin > Assets > an AssetVersion of a GLB, choose "Validate in background", then "Inspect in background".
- **Expected:**
  - The fieldsets show status, clips, materials, meshes and triangles.
  - With a newer pending or failed job, Publish is refused with `processing_required`.
  - After a pass, an explicit Publish succeeds. Nothing publishes by itself.
- **Evidence required:** screenshots.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: validation results and the publish gate in Admin.
  > - Verified on main `3ad87984`: PR #71 `f0de1087` and PR #84 `9b1697dc`. Publication-gate tests on main.
  > - Owner QA: policy approvals only.
  > - Outstanding: an Admin check of the fieldsets, the refusal and the explicit publish.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #51 r7BVm0fV: [LAI-LAMBDA-008] Sound Manager audio validation and transcoding worker
- **Classification:** C, with a G sub-point on scope. **Proposed list:** Owner QA. **Package:** QA-09 (S1).
- **Merge:** PR #71 `f0de1087`, phase 1 (standard-library inspection). PR #43 was closed and superseded.
- **Tests on main:** `lai/apps/audio/tests/test_audio_inspection.py`, `tests/processing/test_processing_audio_inspector.py`.
- **Owner evidence:** on 2026-11-18, phase 1 was conditionally approved and phase 2 was split out to #173.
- **Manual steps:** in local Admin > Sound Manager, select a WAV, an MP3 and an Ogg and choose "Inspect audio in background".
- **Expected:**
  - codec, duration, sample rate, channels and bitrate are shown;
  - no publish side effect;
  - a damaged Ogg is flagged.
- **Decision:** confirm the card closes on phase 1 only. Its title still says transcoding.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: audio inspection, phase 1. Transcoding is on #173.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Audio inspection tests on main.
  > - Owner QA: phase 1 conditionally approved 2026-11-18. No acceptance.
  > - Outstanding: an Admin audio inspection check, and owner confirmation that the card closes on phase 1.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #52 ga6LzukZ: [LAI-LAMBDA-009] NPC Manager animation inspection and mapping assistance
- **Classification:** C. The criteria require a manual NPC upload pass. **Proposed list:** Owner QA. **Package:** QA-09 (S1).
- **Merge:** PR #71 `f0de1087`.
- **Tests on main:** `lai/apps/npcs/tests/test_animation_inspection.py`, `tests/processing/test_processing_animation_inspection.py`.
- **Owner evidence:** the pure-Python approach was approved 2026-11-17. No acceptance.
- **Manual steps:** in local Admin > NPC Manager, upload a model variant with Mixamo clips and choose "Inspect animations in background".
- **Expected:**
  - The exact clip names are shown, and `Armature|mixamo.com|Layer0` is flagged as generic.
  - Durations, skins and joints are shown.
  - The mapping is labelled "Suggestion only", and `animation_map` is unchanged.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: NPC animation inspection.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Animation inspection tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: the manual NPC upload pass.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S1.

### #137 WkboJVve: [LAI-CORE-T137] Treasure Rush environment assets
- **Classification:** C, with a G sub-point. **Proposed list:** Owner QA. **Package:** QA-08 (S4).
- **Merges:** PR #36 `03f2b589`, PR #44 `09bf988e`, PR #39 `e04e5c02`.
- **Tests on main:**
  - `lai/apps/assets/tests/test_model_packs.py`, `test_gameplay_prop_packs.py`
  - QA guide: `docs/GAMEPLAY_ENVIRONMENT_QA.md`
- **Owner evidence:** CC0 confirmed 2026-11-14. No visual acceptance.
- **Outstanding:**
  - visual acceptance of TR-PALM-08, TR-ENV-09 and TR-NAT-14;
  - the shared-storage upload, blocked on AM-16;
  - the tablet measurement, LAI-ENV-10.
- **Manual steps:** seed and import per the guide, then play Treasure Cove on desktop and on a tablet.
- **Expected:**
  - 43 palms, 37 barrels and logs, and 138 vegetation placements render.
  - Barrels can be jumped and palm trunks block.
  - Vegetation never blocks.
- **Decision:** keep or close the optional TR-NAT-04, 05 and 09 models.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: Treasure Rush environment assets.
  > - Verified on main `3ad87984`: PRs #36, #44 and #39. Model-pack tests on main.
  > - Owner QA: licence only.
  > - Outstanding: visual acceptance of TR-PALM-08, TR-ENV-09 and TR-NAT-14, and a decision on the optional TR-NAT-04, 05 and 09.
  > - Classification: C. Disposition: Owner QA, package QA-08 session S4.

### #138 9MwiKO7q: [LAI-CORE-T138] Asset Manager: configurable collision profiles
- **Classification:** C. The card says browser QA is required. **Proposed list:** Owner QA. **Package:** QA-08 (S4).
- **Merges:** PR #44 `09bf988e`; follow-ups PR #59 `4b949994`, PR #82 `f1c14b40` and PR #96 `20719772`.
- **Tests on main:** `lai/apps/assets/tests/test_collision_profiles.py`, `collisionProfiles.engine.test.ts`, `collisionDebug.test.ts`.
- **Owner evidence:** design decisions on 2026-11-25. No acceptance.
- **Manual steps:**
  1. In Admin > Collision profiles, create a BOX SOLID profile on a crate, a CYLINDER on a palm and a COMPOUND on an archway.
  2. Turn on "Show collision".
  3. Walk into each one in Treasure Cove.
- **Expected:** the profiles apply; the spawn point, checkpoints and paths stay clear; archways stay passable.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: collision profiles.
  > - Verified on main `3ad87984`: PRs #44, #59, #82 and #96. Collision tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: a browser check in Admin and Treasure Cove.
  > - Classification: C. Disposition: Owner QA, package QA-08 session S4.

### #141 n98jjoMe: [LAI-CORE-T141] Campfire model integration (Kenney Survival Kit)
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-08 (S4).
- **Merges:** PR #36 `03f2b589` and PR #44 `09bf988e`.
- **Tests on main:** `campfire.engine.test.ts`, `lai/apps/assets/tests/test_gameplay_prop_packs.py`.
- **Owner evidence:** none.
- **Manual steps:** follow `docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md`: §3 import and reseed, **on main** (the guide still names an old branch; follow-up 1), then §6 "Campfire" at Pip's camp.
- **Expected:**
  - the Kenney model is shown and the flame flickers, static under reduced motion;
  - the campfire is solid and cannot be jumped;
  - the primitive campfire is the fallback when the model is unpublished.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: campfire model.
  > - Verified on main `3ad87984`: PRs #36 and #44. Campfire engine test on main.
  > - Owner QA: none recorded.
  > - Outstanding: a visual check at Pip's camp. Run the guide's import on main; the guide still names an old branch.
  > - Classification: C. Disposition: Owner QA, package QA-08 session S4.

### #142 Yc6tlxqO: [LAI-CORE-T142] Feather model incorrectly renders as a key
- **Classification:** C. The fix and the licence decision are done; only visual QA remains. **Proposed list:** Owner QA. **Package:** QA-08 (S4).
- **Merges:**
  - the fix: PR #36 `03f2b589` and PR #44 `09bf988e`;
  - the quarantine: PR #412 `7a0a13a9`;
  - QA-STAB-01 verification: PR #492 `9a00c4a1`.
- **Tests on main:**
  - `pickupLook.test.ts`, `pickups.engine.test.ts`
  - `test_pirates_leap.py`, `test_feather_quarantine.py`, `test_quarantine_invariants.py`
- **Owner evidence:**
  - 2026-11-25, an owner decision: keep the stand-in.
  - 2026-12-16, an agent verified the fix. That is not owner acceptance.
- **Manual steps:** play Pirate's Leap and follow §6 "Feather" of the guide.
- **Expected:**
  - the Parrot Feather renders as a feather and the Sparkly Shell as a shell;
  - the beach key is still a key;
  - collection and the reward are unchanged.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: the feather pickup renders as a feather.
  > - Verified on main `3ad87984`: PRs #36, #44, #412 and #492. Pickup and quarantine tests on main.
  > - Owner QA: stand-in decision 2026-11-25; agent verification only.
  > - Outstanding: a visual check in Pirate's Leap.
  > - Classification: C. Disposition: Owner QA, package QA-08 session S4.

### #143 hj71jv81: [LAI-LAMBDA-013] Asset thumbnail generation and image conversion worker (parent)
- **Classification:** C, a roll-up. Per the 2026-11-25 comment it closes when #174 and #175 are accepted. It could be read as D, with #174 and #175 canonical.
- **Proposed list:** Owner QA, then Complete with its children. **Package:** QA-09 (S3 and S6).
- **Merge:** PR #71 `f0de1087`.
- **Tests on main:** those of #174 and #175.
- **Not blocking:** the server renderer (013b-2) is deferred by the owner.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Parent of #174 and #175.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`.
  > - Owner QA: none recorded.
  > - Outstanding: owner acceptance of #174 and #175.
  > - Classification: C, roll-up. Disposition: Owner QA, closes with its children.

### #173 ymxSplYl: [LAI-LAMBDA-008b] Audio transcoding and loudness normalization (FFmpeg)
- **Classification:** C. It is not design-only; see above. **Proposed list:** Owner QA, or Blocked if no deploy is authorized. **Package:** QA-09 and QA-12 (S6).
- **Merge:** PR #71 `f0de1087`.
  - On main: ADR-067, `native/ffmpeg/`, `lambda/audio_worker/`, `processing/lai_native/audio`, `lai/apps/audio/transcoding.py`, audio migration 0006.
- **Tests on main:** `lai/apps/audio/tests/test_audio_transcoding.py`, `tests/processing_native/` (11 files), `tests/lambda/`.
- **Owner evidence:** none.
- **Steps that remain:**
  1. Authorize the arm64 FFmpeg layer build.
  2. Authorize the DEV deploy, with `LAI_AUDIO_TRANSCODING` on.
  3. Run §12.2 with one file per profile.
- **Expected:**
  - Opus and MP3 outputs;
  - loudness and true peak within the profile;
  - only the encoder tag in the outputs;
  - a 15-minute voice file finishes within the timeout.
- **Evidence required:**
  - the layer SHA-256 and `build-record.json`;
  - the Lambda REPORT duration and memory;
  - loudness for each output.
- **Decisions open:** sizing, the FFmpeg major version and the final loudness values.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: FFmpeg transcoding and loudness.
  > - Not design-only: ADR-067 and the worker are on main `3ad87984` via PR #71 `f0de1087`. Transcoding and native tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: the arm64 layer build, the DEV deploy and the §12.2 acceptance. No arm64 build exists, and release-prod-workers.yml has never run.
  > - Classification: C. Disposition: Owner QA, or Blocked if no deploy is authorized. Package QA-09/QA-12, session S6.

### #174 t4yKfOjM: [LAI-LAMBDA-013a] Image conversion and image thumbnails (Pillow)
- **Classification:** C. **Proposed list:** Owner QA, or Blocked if there is no deploy. **Package:** QA-09 and QA-12 (S6).
- **Merge:** PR #71 `f0de1087`.
- **Tests on main:** `lai/apps/assets/tests/test_image_conversion.py`, `tests/native_image/` (12 files).
- **Owner evidence:** none.
- **Manual steps:** §12.3 on DEV with `LAI_IMAGE_CONVERSION` on: convert a PNG and a JPEG carrying EXIF and GPS data to WebP at 128, 256 and 512.
- **Expected:**
  - no EXIF, GPS, XMP or comment entries in the outputs;
  - sRGB;
  - output stored as a staff-only derived artifact;
  - the original unchanged.
  - Record the 16 MP peak memory and duration.
- **Decisions open:** ADR-068 O-1 to O-10.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: Pillow image conversion and thumbnails.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Image conversion and native image tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: the arm64 Pillow zip, the DEV deploy and the §12.3 acceptance.
  > - Classification: C. Disposition: Owner QA, or Blocked if no deploy is authorized. Package QA-09/QA-12, session S6.

### #175 JIXPGmN1: [LAI-LAMBDA-013b] GLB thumbnails for staff asset previews
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 (S3).
- **Merge:** PR #71 `f0de1087`.
- **Tests on main:** `lai/apps/assets/tests/test_capture_admin.py`, `react/src/features/assets/capture/` (5 test files).
- **Owner evidence:** none.
- **Manual steps:** with `LAI_THUMBNAIL_CAPTURE=on`, open Admin > an AssetVersion > "Capture thumbnail", orbit and frame the model, and save. Do this in Chrome, Safari and Firefox.
- **Expected:**
  - a WebP (PNG where WebP is unsupported) is stored as a private derived artifact, bound to the version and its SHA-256;
  - a second capture supersedes the first.
- **Evidence required:** screenshots for each browser.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: staff GLB thumbnail capture.
  > - Verified on main `3ad87984`: PR #71 `f0de1087`. Capture tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: browser capture in Chrome, Safari and Firefox.
  > - Classification: C. Disposition: Owner QA, package QA-09 session S3.

### #176 UIrEqtdP: [LAI-LAMBDA-014] Shared derived artifact storage, review and promotion
- **Classification:** C. **Proposed list:** Owner QA. **Package:** QA-09 locally (S3); the live part is QA-12 (S6).
- **Merges:** PR #71 `f0de1087`; PR #87 `fb24b027`.
- **Tests on main:**
  - `lai/apps/assets/tests/test_artifact_*.py` (7 files)
  - `tests/lambda/test_jobs_worker_artifact_store.py`
  - `tests/processing/test_processing_artifact_roles.py`
- **Owner evidence:** none.
- **Manual steps:**
  1. Run `manage.py asset_artifact_retention` (a dry run). Expected: promoted, accepted and held rows are kept.
  2. In Admin, review an artifact and promote it, using the #175 capture. Expected: a new unpublished AssetVersion, with the source unchanged.
  3. Live (§12.1): a second PUT of the same key returns 412; worker PUTs outside `processing/artifacts/dev/` are denied; workers cannot delete; artifacts are not reachable through CloudFront.
- **Decisions open:** D5, D7, D8, and O1 to O7.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: derived artifact storage, review and promotion.
  > - Verified on main `3ad87984`: PRs #71 and #87. Artifact tests on main.
  > - Owner QA: none recorded.
  > - Outstanding: a local review, promotion and retention check (S3), and the live §12.1 create-only proof (S6).
  > - Classification: C. Disposition: Owner QA, packages QA-09 and QA-12.

### #246 u2QXpcEM: [LAI-CORE-T246] Asset Library W2: centralized dependency registry
- **Classification:** C. `owner_approval_required: true`. **Proposed list:** Owner QA; the "In Development" line in the description is stale. **Package:** QA-08 (S2).
- **Merges:** PRs #65 `6e784c76`, #80 `d5f62cb9`, #81 `6426f9ad`, #85 `ab614541`, #86 `fa524a5c`, #87 `fb24b027`, #88 `30b43182`, #89 `05b54d8a`, #91 `e95a74d8` and #116 `76eb7f7f`.
- **Tests on main:** `test_dependencies.py` in the assets, npcs, audio and regions apps; the parity and historical tests in npcs and avatars; `test_check_classes.py`, `test_artifact_usage.py`, `test_catalog_usage_provider.py`.
- **Owner evidence:** merge authorizations on 2026-11-25 only.
- **Manual steps:** in local Admin, run the 9 checks in `docs/ASSET_LIBRARY.md` §25.5.
- **Expected:**
  - retiring an asset that a live NPC release uses, or that a live sound release pins, is refused with the right code;
  - retiring `ground-tile` while a published area names no ground is refused;
  - the "Used by" section is grouped;
  - view-only staff cannot inspect;
  - `asset_usage --json` matches the screen;
  - URLs are stable per version;
  - a broken `artifacts` check warns, and a broken `regions` check refuses.
- **Evidence required:** a pass or fail for each check.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: the dependency registry.
  > - Verified on main `3ad87984`: PRs #65, #80, #81, #85, #86, #87, #88, #89, #91 and #116. Dependency tests across 6 apps on main.
  > - Owner QA: merge authorizations only.
  > - Outstanding: the 9 checks of ASSET_LIBRARY §25.5.
  > - Classification: C. Disposition: Owner QA, package QA-08 session S2, together with #247.

### #247 KdBDwiPC: [LAI-CORE-T247] Bundled TypeScript asset references invisible to Django dependency tracking
- **Classification:** C. `owner_approval_required: true`. **Proposed list:** Owner QA. **Package:** QA-08 (S2).
- **Merges:** PRs #70 `9b881fda`, #75 `c9123f48`, #77 `d834443f`, #78 `2d638a80` and #92 `1c1c34e1`.
- **Tests on main:** `lai/apps/catalog/tests/test_catalog_usage_provider.py`, `test_scene_usage.py`, and the assets resolver and collision tests.
- **Owner evidence:** design decisions on 2026-11-23 and 2026-11-24 only.
- **Manual steps:**
  1. After `load_content`, run `manage.py asset_usage rock` and `asset_usage archway`.
  2. Retire `rock`, which has a BOX collision profile.
- **Expected:**
  - shipped scenes are listed as `catalog` usages, with blocksRetirement false;
  - the retirement note says the collision keeps applying, and the resolver still sends the collision.
- **Trello comment:**
  > 2026-12-20 LAI-13 Owner QA reconciliation.
  > - Scope: bundled-reference usage tracking.
  > - Verified on main `3ad87984`: PRs #70, #75, #77, #78 and #92. Catalog usage tests on main.
  > - Owner QA: design decisions only.
  > - Outstanding: the asset_usage and retirement checks.
  > - Classification: C. Disposition: Owner QA, package QA-08 session S2, together with #246.
