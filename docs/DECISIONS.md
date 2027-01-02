# Architecture Decision Log

## ADR registry and governance

This file is the single authoritative ADR log. The registry below lists every identifier in use or reserved. `npm run adr:check` (also run by `make js-check` and CI) fails on a duplicate or malformed heading, a heading without a registry row, a registry row without a heading (unless `Reserved`), a registry title that differs from its heading, and any `ADR-nnn` reference that is malformed or names an unknown identifier.

**Syntax.** A decision is a heading `## ADR-NNN: Title` with exactly three digits, followed by a `Status:` line. Reference it everywhere as `ADR-NNN` (three digits). `ADR-NNN` itself is a placeholder and is ignored by the check.

**Rules.**

1. Every ADR identifier is unique across the integrated repository. Two different decisions never share one.
2. Before assigning a number, read this registry on the integration branch (and `git show origin/main:docs/DECISIONS.md` if main may have moved). Take the next free number after every row here, including `Reserved` rows.
3. An identifier is stable once a decision is integrated. Renumber only to remove a real collision, and record the old and new number in the registry notes and in a renumbering map.
4. A merge is not complete until `npm run adr:check` passes. Before merging a branch, compare its `## ADR-` headings against this registry.
5. When two branches have independently used a number, determine from content which decision each reference means. Never search and replace across files.
6. Superseding a decision leaves its section in place. Change its `Status:` line and add the superseding ADR; the registry row keeps the number.
7. Do not delete a decision. Reserve a number for a decision known to exist elsewhere but not yet merged (`Reserved` status).
8. Reserve a new number with a `Reserved` row on `main` before a branch uses it, and check open branches for `## ADR-` headings first (ADR-072; procedure in `docs/engineering/multi-agent-workflow.md`).
9. The governance standards (ADR-072) take precedence over this log's older text; an ADR that conflicts with them is amended to match.

**Format recommendation.** Keep this single file plus the registry table. Individually named ADR files would force moving about 4,500 lines and rewriting links for no collision benefit the check does not already give. Revisit only if the log passes roughly 50 decisions.

**Next free identifier number: 101.** (065 to 071, 075, 076 and 077 are reserved for branch decisions; 073, 074, 080 and 081 are in use. 078 is LAI 04's ADR-059 amendment (Treasure Rush 2.0 O-6), Proposed on `feature/TR2-ER03-rolling-movers`; 079 is free. 082 to 085 are in use or proposed; 086 to 090 are reserved for the next-generation engines (NGE-00, 2026-12-16). 091 to 096 are reserved or proposed by Deep Space Nine (QPE, NBDE, LWE, OIE, LAE, CAPE — integration/deep-space-nine, 2026-12-17). 097 and 098 are CAE and the limited-use reference exception; 099 is reserved for stars and the parent-facing progress ledger (LAI-12, GE-100 / #201, 2026-12-30). 100 is reserved for My Living Island (LAI-10, MLI-01, 2026-12-31). Checked against `main` and every open branch on 2026-12-17, and 099 on 2026-12-30.)

| ID | Title | Status | Origin | Notes |
|---|---|---|---|---|
| ADR-001 | Parent-owned accounts | Accepted | Base (shared by all branches) |  |
| ADR-002 | Deterministic engine before AI | Accepted | Base (shared by all branches) |  |
| ADR-003 | Structured AI output | Accepted | Base (shared by all branches) |  |
| ADR-004 | No open-ended child chat in MVP | Accepted | Base (shared by all branches) |  |
| ADR-005 | Persistent world consequences | Accepted | Base (shared by all branches) |  |
| ADR-006 | Household co-presence adventures, no communication channel | Proposed | Base (shared by all branches) |  |
| ADR-007 | Phaser as the world-engine rendering library | Accepted | Base (shared by all branches) | Retirement mandated by ADR-020 |
| ADR-008 | Three.js first-person world supersedes Phaser as the next-generation renderer | Accepted | Base (shared by all branches) |  |
| ADR-009 | A world is a content pack, not a code path or a second identity | Accepted | Base (shared by all branches) |  |
| ADR-010 | Android is a second client of one backend platform, not a second backend | Accepted | Base (shared by all branches) |  |
| ADR-011 | No XP/coins/level economy; canonical content model is designed, not migrated, in Phase 36 | Accepted | Base (shared by all branches) |  |
| ADR-012 | `submitAdventureAnswer` is the first server-authoritative gameplay mutation; the pilot's scope is explicit, not exhaustive | Accepted | Base (shared by all branches) |  |
| ADR-013 | Item/world/NPC/asset canonical models are designed, not migrated, in Phase 38; drop-rate and currency item fields are rejected | Accepted | Base (shared by all branches) |  |
| ADR-014 | Authorization is classified now; content manifest and API versioning are designed, not built, until they have something to protect | Accepted | Base (shared by all branches) |  |
| ADR-015 | Cross-device sync and write idempotency are audited as they exist today; device registration and a requestId model are designed, not built | Accepted | Base (shared by all branches) |  |
| ADR-016 | Adaptive learning becomes a real shared query; events stay typed models, not a new generic log; parent APIs are audited, not yet promoted | Accepted | Base (shared by all branches) |  |
| ADR-017 | Environment/config/contract-test infrastructure is documented, not created; provisioning a real environment is an explicit human decision | Accepted | Base (shared by all branches) |  |
| ADR-018 | Structured request logging ships for real; performance and the remaining server-authoritative write paths are audited, not built | Accepted | Base (shared by all branches) |  |
| ADR-019 | The backend is Django + DRF on PostgreSQL, with Cognito for authentication | Accepted in part | Django migration line | Sub-decision 8 accepted and gate G4 resolved 2026-10-24 (Python rules, Django content authority, versioned JSON) |
| ADR-020 | Three.js is the exclusive gameplay renderer; Phaser is retired; `game/` is a first-class package | Accepted | Django migration line |  |
| ADR-021 | Django 6.1, DRF 3.18, and psycopg 3 for the backend skeleton | Accepted | Django migration line |  |
| ADR-022 | `ParentAccount` is the Django user model; `ChildProfile` is a managed profile, not a login | Accepted | Django migration line |  |
| ADR-023 | The admin section is styled with Tailwind CSS and shadcn/ui; the rest of the app stays on CSS Modules | Accepted | Main line (Storykeeper Castle / engine) | Integrated from `origin/main`; number unchanged |
| ADR-024 | Cognito remains the authentication authority; Django validates bearer access tokens | Accepted in part | Django migration line | Items 1 and 2 were amended by ADR-038 for local development (`AUTH_PROVIDER=django`); that amendment is withdrawn by ADR-040, so items 1 and 2 apply in every environment again |
| ADR-025 | Exceptions are logged as type and location, never as message | Accepted | Django migration line |  |
| ADR-026 | Multiplayer runs on a separate authoritative room server over WebSocket; the engine only renders it | Accepted | Main line (Storykeeper Castle / engine) | Integrated from `origin/main`; number unchanged |
| ADR-027 | A story chapter may be played inside a 3D region; the Story Engine keeps sole ownership of progress | Accepted | Storykeeper Castle line | Renumbered from ADR-019 |
| ADR-028 | Where the castle's art comes from | Accepted | Storykeeper Castle line | Renumbered from ADR-020. Accepted by the owner 2026-11-03: the "Recommended decision, 2026-11-02" (hybrid sourcing plus runtime procedural surfaces) is the decision. Procedural art is interim, not production art |
| ADR-029 | Phaser 2D views are phased out; new regions are authored in Three.js only | Accepted | Storykeeper Castle line | Renumbered from ADR-021. Related to ADR-020, not a duplicate |
| ADR-030 | Uploaded models live in S3 behind Admins-only Asset records; the bundled manifest stays the runtime fallback | Accepted | Storykeeper Castle line | Renumbered from ADR-022 |
| ADR-031 | Islands and Adventures are an admin catalog overlaid on source-controlled content; Superusers are Admins with one extra group | Accepted | Main line (Storykeeper Castle / engine) | Renumbered from ADR-024 on `origin/main`. To be superseded when LAI-0801/0802 move catalog editing to Django (ADR-019 sub-decision 8). Treasure Rush's TR-D3 (admin-authored content as authoritative, which would have changed it) was not adopted (ADR-033) |
| ADR-032 | Three.js locations are described by a serializable manifest that reuses the existing interaction and checkpoint vocabularies | Accepted | Main line (Storykeeper Castle / engine) | Renumbered from ADR-025 on `origin/main` |
| ADR-033 | One Django backbone: Treasure Rush runs on the canonical catalog and progress models; play-region layouts are seed-authored until LAI-0805 | Accepted | Integration (POST-MERGE-03) | Items 3 and 4 amended by ADR-047 (2026-11-01): the export is the initial and migration path, not the only one; challenge specs and region copy become admin-authorable; layout stays seed-authored |
| ADR-034 | Django Admin is enabled with local staff sign-in, separate from Cognito; it ships as a gunicorn and WhiteNoise container | Accepted | Main line (LAI-0404) | Amends ADR-024 A4 for Django Admin only; resolves TR-D5 |
| ADR-035 | The shared asset library versions binaries on the canonical ContentAsset identity, with private storage and signed delivery | Accepted | Feature branch (LAI-2200) | Accepted 2026-10-25. Amends ADR-034 item 3 (Django permissions and groups); builds on ADR-030 and ADR-033. Amended by AM-10 (staff-only admin preview route) |
| ADR-036 | Native Android uses the Django API with Cognito bearer tokens; the game-only WebView uses a ticket-redeemed, child- and region-scoped game session cookie | Accepted (owner 2026-11-29, ADR-075 OD-4) | Feature branch (LAI-ANDROID-API-001) | Implemented 2026-10-25 at the Django API boundary; owner acceptance pending. Builds on ADR-024 and ADR-033; does not change ADR-034 |
| ADR-037 | The Django backend is released to one EC2 instance per environment from GitHub Actions through ECR and SSM, with GitHub OIDC and no stored AWS keys | Accepted | Feature branch (feature/aws-ec2-auto-deployment) | Owner-directed 2026-10-30 (LAI-1003, LAI-1004, LAI-1006). Repository side only: provisioning and every deploy stay owner-approved (ADR-019 G1, G7). Prod on EC2 is the initial step; ECS Fargate (LAI-1007) stays the production candidate |
| ADR-038 | Environment-selectable API authentication: Cognito in AWS, local Django sign-in for development, one Django user and authorization model | Superseded by ADR-040 | Main line (merged 2026-10-31, `beebb6a`) | Superseded 2026-10-31 by ADR-040 (LAI-AUTH-ROLLBACK, owner-directed). Owner-directed 2026-10-30 (LAI-AUTH-DUAL). Amends ADR-024 Accepted items 1 and 2 for `AUTH_PROVIDER=django` only; builds on ADR-034 (the admin session stays separate). AWS environments are unchanged |
| ADR-039 | Django is the authority for parent and child profiles in every build with the Django API; read-only audited Django Admin inspection | Accepted | Main line (merged 2026-10-31) | Owner-directed 2026-10-31 (LAI-CHILD-001). Amends ADR-034 and ADR-024 A4 for read-only, permission-gated, audited profile inspection in Django Admin only. Hard deletion stays blocked by LAI-0209. No production data is moved |
| ADR-040 | Cognito is the sole authentication provider for application users in every environment; Django authorizes, and native Django authentication serves Django Admin staff only | Accepted | Main line (LAI-AUTH-ROLLBACK) | Owner-directed 2026-10-31. Supersedes ADR-038; restores ADR-024 items 1 and 2 everywhere; keeps ADR-034 (Django Admin) and ADR-039 (Django profile authority) |
| ADR-041 | Islands, Places and 3D Areas: one optional 3D Area per Place, and Adventures launched from objects in it | Accepted | Feature branch (LAI-0806) | Owner-approved decisions A to E, 2026-10-31. Builds on ADR-032 and ADR-033; leaves LAI-0805 (spatial layout administration) open |
| ADR-042 | Game assets and child photos use separate private S3 buckets; Django's child profile subsystem owns the photo bucket and the asset library owns the asset bucket | Accepted | Feature branch (LAI-0904) | Owner-accepted 2026-10-31 for code and infrastructure definitions only; no deployment, migration or deletion approved. Amended 2026-11-01: Django is the control plane for both buckets; asset mutations through Django APIs, blocked until LAI-0209 (AM-14 to AM-16). Builds on ADR-035 (asset storage) and ADR-039 (Django profile authority) |
| ADR-043 | Sensitive actions require a recent interactive Cognito sign-in, proven by the verified token's `auth_time`, a per-session anchor and a Cognito `GetUser` revocation check | Accepted (owner 2026-11-29, ADR-075 OD-4; the live Cognito gate is still pending) | Feature branch (LAI-0209) | Asset-mutation scope retired 2026-11-02 by ADR-045 (child deletion remains). Implemented and unit-tested 2026-11-01 on `feature/lai-0209-recent-auth`; owner acceptance and the live Cognito gate pending. Specifies ADR-024 A3; lifts the `SensitiveActionBlocked` block on child deletion (LAI-0602) and asset mutations (ADR-042 item 2) |
| ADR-044 | Django serves Chatty's companion and tutor turns through Bedrock Converse with a child-safety Guardrail | Accepted | Feature branch (features/ai) | Owner-directed 2026-11-01 (Phase 7 brief: LAI-0306, LAI-0701 to LAI-0704). Accepts ADR-019 sub-decision 9 for code and infrastructure definitions only; live Bedrock, Guardrail deployment and the React cutover stay gated (LAI-0705, LAI-0706, G7) |
| ADR-045 | Django Admin owns staff asset authoring and lifecycle; React owns gameplay and parent screens and only consumes published assets; no React staff asset manager or administrator asset API | Accepted | Feature branch `feature/asset-manager` (AM-13, AM-17) | Owner-directed 2026-11-02 (development only; no deployment, AWS or browser acceptance). Supersedes ADR-042 amendment items 2 and 3 for assets and AM-14, AM-15; narrows ADR-043 scope; builds on ADR-035 and ADR-040 |
| ADR-046 | AI Question Studio is a staff-only Django app that drafts questions through the ADR-044 model client and serves published questions through the existing challenge and grading path | Accepted | Feature branch (features/studio) | Owner brief 2026-11-02 (Phase 28); accepted the same day ("proceed as proposed"). Builds on ADR-019, ADR-033, ADR-034, ADR-044. Not deployed |
| ADR-047 | Django Admin is the authoritative content authoring system; the TypeScript export stays the initial import and migration path and never silently overwrites administrator edits | Accepted | Feature branch (feature/adr-043-django-content-authoring) | Owner-accepted 2026-11-01 with answers Q1 to Q4 and eight acceptance requirements (session pinning mandatory; LAI-0815 deferred). Carries out ADR-019 sub-decision 8's cutover and amends ADR-033 items 3 and 4 and ADR-041 E. Impact: `docs/platform/DJANGO_CONTENT_AUTHORING.md` |
| ADR-051 | Castle room discovery is a `WorldChange` behind a child-scoped Django endpoint, with no new model, and a secret room is refused exactly like a room that does not exist | Accepted | Storykeeper Castle line | Owner decision 2026-11-03: discovery persists in Django, scoped to the child; React displays and caches. SC-R03-06 |
| ADR-048 | Spatial audio is a panner on the Sound Manager's one AudioContext; emitters and zones are reusable and Three.js-free; Django configures distances and zone beds | Proposed | Feature branch `feature/sound-manager` (SM-P7) | Development only, 2026-11-03; owner acceptance pending. Builds on ADR-050 |
| ADR-049 | Django owns speech synthesis through Amazon Polly behind a fake-able client; games speak only server-approved references; React plays through the Sound Manager's voice channel | Proposed | Feature branch `feature/sound-manager` (SM-P8) | Development only, 2026-11-03; owner acceptance and live verification pending. Builds on ADR-044, ADR-045, ADR-050, ADR-048 |
| ADR-050 | Django owns sound cue definitions, assignments and published sound releases; games read a read-only manifest and resolve audio through the existing asset resolver | Proposed | Feature branch `feature/sound-manager` (SM-P2) | Development only, 2026-11-02; owner acceptance pending. Builds on ADR-035, ADR-041, ADR-045; records Sound Manager decisions SM-D1 to SM-D6 |
| ADR-052 | The Adventure Portal palette is the whole app's theme through tokens.css; the shells, homepage and landing page use Tailwind CSS 4 with a reference-only portal theme | Accepted | Feature branch `feature/adventure-portal` (AP-01, AP-04) | Owner-directed 2026-11-07 (Trello AP-01 names Tailwind 4); scope widened to the whole app 2026-11-10; owner-accepted 2026-11-10 with AP-01. Amends ADR-023's route boundary. Not merged or deployed |
| ADR-053 | No platform-imposed play-time limits; the session-time control and calm stop are retired | Accepted | Branch `claude/festive-faraday-fjechb` (Trello card 123) | Owner-directed 2026-11-11 (Trello "[LAI] Remove child gameplay time limits and forced session cutoffs"); drops `ChildProfile.session_minutes` (migration `users.0007`). Amends CLAUDE.md section 11 item 11 |
| ADR-054 | The NPC Manager extends the canonical NPC identity with Django-authored, versioned NPC releases; NPC placement is an owner-approved exception to LAI-0805 | Accepted | `feature/npc-manager` (LAI-NPC-001) | Owner decisions 2026-11-05: extend NpcDefinition, NPC-only placement exception, build on the sound-manager merge. Amends ADR-033 items 1 and 4 and CLAUDE.md section 20 for NPC content only; builds on ADR-035, ADR-044, ADR-049, ADR-050 |
| ADR-055 | The dev environment runs Django natively on one ARM64 EC2 instance with private RDS, Lambda and SQS for asynchronous work, and a nightly Step Functions shutdown; production keeps ADR-037 | Accepted | `main` (owner-directed native dev infrastructure, 2026-11-16) | Owner-directed and authorized 2026-11-16. Dev only: amends ADR-037 for `dev`; production unchanged. Repository side only: provisioning and every deploy stay owner-approved |
| ADR-056 | One player camera controller with first- and third-person perspectives; the avatar and its animation only mirror the movement controller | Proposed | `feature/third-person-avatar` (LAI-JMP-01a, PR #27) | Owner QA pending; number kept by the owner's ADR reconciliation (2026-11-17). Merged into `core/gameengine` (stacked on PR #36) on 2026-11-18; the heading moves to `main` when the movement stack merges |
| ADR-057 | Player avatar identities are a small Django catalogue over the existing Asset Manager, served to the child by reference | Proposed | `feature/player-avatar-assets` (LAI-JMP-01c, PR #28) | Owner QA pending; number kept by the owner's ADR reconciliation (2026-11-17). Merged into `core/gameengine` (stacked on PR #36) on 2026-11-18; the heading moves to `main` when the movement stack merges |
| ADR-058 | Walking, running and sprinting are gaits of the one shared movement controller | Proposed | `feature/player-running` (PR #29) | Owner QA pending; number kept by the owner's ADR reconciliation (2026-11-17). Merged into `core/gameengine` (stacked on PR #36) on 2026-11-18; the heading moves to `main` when the movement stack merges |
| ADR-059 | Platforms are jumpable boxes in the shared controller's collider list, moved in place by one platform runtime; layout seed-authored, tuning staff-authored | Proposed | `feature/interactive-platforms` (LAI-JMP-02, LAI-JMP-04) | Owner QA pending; leaves LAI-0805 open; number kept by the owner's ADR reconciliation (2026-11-17). Merged into `core/gameengine` (stacked on PR #36) on 2026-11-18; the heading moves to `main` when the movement stack merges |
| ADR-060 | The player has a configurable cylindrical footprint, and gait follows the movement collisions allowed | Proposed | `feature/treasure-rush-palm-trees` (movement QA defects, 2026-11-15) | Owner QA pending; radius is a starting value; number kept by the owner's ADR reconciliation (2026-11-17). Merged into `core/gameengine` (stacked on PR #36) on 2026-11-18; the heading moves to `main` when the movement stack merges |
| ADR-061 | Runtime-independent background processing: Django-authoritative jobs, SQS work and completion queues, and Lambda workers that never touch the database or publish | Accepted; amended by ADR-064 | `feature/serverless-processing` (LAI-LAMBDA-001, PR #40, not merged) | Accepted by the owner 2026-11-16, subject to a number check (done: free on main and every open PR). Its separate work and completion queues, `LaiProcessing-<env>` stack and ECR delivery (items 3, 5 and 10) are superseded by ADR-064; the `lai_processing` package re-lands on the canonical path |
| ADR-062 | Background processing uses one Django job backbone: contract kinds extend apps.jobs, run on their own processing queues and bucket, and the processing worker is an ECR image by digest | Accepted; superseded in part by ADR-064 | `feature/serverless-processing-wave2` (LAI-LAMBDA-002 to 005, PR #41, not merged) | Accepted by the owner 2026-11-17 with B4 to B7, the `LAI_ASSET_ASYNC_VALIDATION` flag (default off) and prod reserved concurrency 5. Decision 1 (one backbone in `apps.jobs`) stands; decisions 2 and 3 (own queues, bucket and stack; ECR worker) and the second consumer are superseded by the owner's 2026-11-17 blocker-resolution decisions (ADR-064) |
| ADR-063 | Jumping is standard movement in the shared first-person controller; only authored low obstacles are jumpable | Proposed | `feature/shared-jump-controller` (LAI-JMP-01, PR #26) | Owner QA pending. Numbered ADR-055 on the movement branches; renumbered ADR-063 by the owner's ADR reconciliation (2026-11-17), decision text unchanged. Merged into `core/gameengine` (stacked on PR #36) on 2026-11-18; the heading moves to `main` when the movement stack merges |
| ADR-064 | Background processing has one canonical path: apps.jobs on the ADR-055 queues and results consumer, zip-packaged Lambda workers, a transactional outbox and a database-outage-safe consumer; Bedrock runs in a configurable Region | Accepted | `main` (owner's DEV blocker resolution, 2026-11-17) | Owner decisions 1 to 8 of 2026-11-17: zip for dev Lambda workers, no ECR in dev, containers only by a later decision, `apps.jobs` + SQS + Lambda + ADR-055 canonical, PR #40 extends it, Studio roles automated, Bedrock Region independent, low-cost dev and its schedule kept. Amends ADR-055, ADR-061 and ADR-062 |
| ADR-065 | The Castle Director may only pick an id from a server-recomputed set of authored ambient events; events grant nothing and repeat by visit count, never by time | Accepted (owner, 2026-11-18) | `work/sc-r08-09` (SC-R08-01, SC-R09-01, SC-R09-02); `work/final-a` (revisioned catalog) | Adds route `generateCastleDirector`, `CastleVisitState`, `CastleEventShown`, and the Django-owned, revisioned `CastleEvent` catalog (migration `regions.0008`). Reuses ADR-044 (pipeline, Guardrail), ADR-047 (revisions) and ADR-054 (`npc_hint`) |
| ADR-066 | Derived artifacts (Option C): staff-only records in the existing asset bucket under `processing/artifacts/<env>/`, create-only worker writes, explicit promotion into new unpublished versions, 90/30-day retention | Accepted (owner, 2026-11-18) for the approved items | `feature/serverless-processing-completion` (not merged; owner-review PRs), LAI-LAMBDA-014 | Body: `docs/processing/adr/ADR-066-derived-artifacts.md`. Open: D5 streamed vs presigned, D7 stale rows, D8 live proof of `s3:if-none-match`, O1 to O7 |
| ADR-067 | Native audio transcoding with an LGPL FFmpeg layer: Opus primary, MP3 alternative, per-category loudness profiles, own `audio` queue, results on the canonical consumer | Accepted (owner, 2026-11-18) for the approved items | `feature/serverless-processing-completion` (not merged; owner-review PRs), LAI-LAMBDA-008b | Body: `docs/processing/adr/ADR-067-audio-transcoding.md`. Open: arm64 build and deploy, FFmpeg major version, sizing, final loudness values, game format negotiation |
| ADR-068 | Separate Pillow image Lambda for conversion and image thumbnails; new public-facing derivatives are stripped of sensitive metadata; originals kept; no silent historical rewrite | Accepted (owner, 2026-11-18) for the approved items | `feature/serverless-processing-completion` (not merged; owner-review PRs), LAI-LAMBDA-013a | Body: `docs/processing/adr/ADR-068-image-conversion.md`. Open: O-1 to O-9 (sizing, 16-bit, normal maps, admin options) |
| ADR-069 | Staff browser GLB thumbnail capture in Django Admin, stored as private derived artifacts; server-side rendering deferred | Accepted (owner, 2026-11-18) for the approved items | `feature/serverless-processing-completion` (not merged; owner-review PRs), LAI-LAMBDA-013b | Body: `docs/processing/adr/ADR-069-staff-thumbnail-capture.md`. Browser acceptance not yet run. Open: 8 items incl. server rendering, KTX2 in capture |
| ADR-070 | GLB optimization: Meshopt first, then KTX2; compression extensions rejected unless verified and their control is on; no Draco, Batch, Fargate, Blender or server rendering | Accepted (owner, 2026-11-18) for the approved items | `feature/serverless-processing-completion` (not merged; owner-review PRs), LAI-LAMBDA-010 | Body: `docs/processing/adr/ADR-070-glb-optimization.md`. GLB validator 1.2.0 (drafts revalidate). Open: O1 production runtime, O2 enablement, O4 lossy, O5 KHR_meshopt, O6 heavy runtime, O7 decoder delivery |
| ADR-071 | Compatibility-gated processing release and production processing infrastructure as code (no deployment) | Accepted (owner, 2026-11-18) for RELEASE and PRODUCTION (code only) | `feature/serverless-processing-completion` (not merged; owner-review PRs), LAI-LAMBDA-012 | Body: `docs/processing/adr/ADR-071-processing-release-and-production.md`. Open: O1 to O14 incl. every deployment, budget amount, concurrency, Lambda Insights |
| ADR-072 | Engineering governance: CLAUDE.md and AGENTS.md are the agent entry points, docs/engineering and docs/adventures hold the standards, and multi-agent work stays owner-gated | Accepted | `feature/engineering-standards` | Accepted 2026-11-18 |
| ADR-073 | The Heart of Firepeak is a new Place with one seven-zone 3D Area, built from generic multi-instance puzzle kinds | Accepted (architecture; owner approval in principle 2026-11-23, effective when the owner merges `docs/adr-073-080-081-acceptance`) | `feature/firepeak-volcano-adventure` (FPV-02), on `main` since PR #44 | Renumbered from ADR-070 by owner decision 2026-11-19 (collision with the GLB optimization policy). Heading and row on `main`, so no reservation is needed. Validated against `main` `1b0a50a3` with one amendment (hazards moved to the engine bridge). Gameplay owner acceptance is separate: FPV-24, pending |
| ADR-074 | Environmental image assets and materials in the Asset Library (contract env-assets/1) | Accepted (architecture; owner approval D-1 2026-11-28, interface agreed with LAI 04 2026-11-28, effective when the owner merges PR #116) | `feature/environmental-image-assets` (LAI 07, PR #116; Trello #273) | Reserved by PR #117 (merged); this row replaces the `Reserved` row. Detail and contract: `docs/ENVIRONMENT_ASSETS.md` |
| ADR-075 | Independent child sign-in is the primary model: each child has their own parent-managed sign-in in a separate child Cognito pool, exchanged for a Django child session bound to one child | Accepted (owner 2026-11-29, OD-1 to OD-15; development only: pool creation, production and consent text need separate approval) | `feature/LAI-08-child-signin-v2` (LAI 08; replaces PR #119 on main `ec2c2198`, Trello #97, #98) | Reserved on `main` by #120 (074 went to LAI 07, #117). #119's commits merged onto current main with the lifecycle and navigation routes reconciled (2026-12-16). Not merged, not deployed; off by default (`LAI_CHILD_IDENTITY_PROVIDER=disabled`, no consent text: G9 open) |
| ADR-076 | Gameplay-based learning submissions: only a deliberate commit builds a puzzle submission; graders unchanged; `commitMethod` is analytics metadata only | Proposed | `feature/TR2-06-gameplay-submissions` (LAI 06, PR #145, GitHub #135, Trello TR2-06 #292) | Treasure Rush 2.0 Phase 1, owner decision O-4 (2026-11-28, recorded on PR #138). Reserved by PR #142 (merged); this row replaces the `Reserved` row. Spec: `docs/scoring/INTERACTIVE_LEARNING.md` 2.4 |
| ADR-077 | Per-child platforming setting (Relaxed, Standard, Challenge), parent-owned and independent of age band and mastery | Proposed | `feature/TR2-06-platforming-settings` (LAI 06, PR #148, GitHub #135, Trello TR2-06 #292) | Treasure Rush 2.0 Phase 1, owner decision O-3 (2026-11-28, recorded on PR #138). Engine side ER-06 (LAI 04, #134). Reserved by PR #142 (merged); this row replaces the `Reserved` row. Spec: `docs/scoring/INTERACTIVE_LEARNING.md` 2.5 |
| ADR-078 | Scripted telegraphed movers (rolling logs, barrels) on the engine bridge without a physics library: amends ADR-059's exclusion for kinematic, deterministic movers only (swings and vines stay excluded) | Proposed | `feature/TR2-ER03-rolling-movers` (LAI 04, Treasure Rush 2.0 ER-03, GitHub #134, Trello #287) | Treasure Rush 2.0 Phase 1, owner decision O-6 (2026-11-28, recorded on PR #138) approved the direction. Reserved 2026-11-28 by LAI 04; this row replaces the `Reserved` row. ADR-076 and ADR-077 are LAI 06's. Spec: `docs/engineering/game-engine/rolling-movers.md`. Not merged here |
| ADR-080 | North Pole is a Realm with one Place, one large 3D Area and nine quests, gated by world changes | Accepted (architecture; owner approval in principle 2026-11-23, effective when the owner merges `docs/adr-073-080-081-acceptance`) | `feature/north-pole-adventure` (SEA-04), on `main` | Reserved 2026-11-18 by the engineering-governance audit. Validated against `main` `1b0a50a3` with stale text corrected (amendment). Gameplay owner acceptance is separate: SEA-04 owner QA, pending |
| ADR-081 | Seasonal events are Django content in their own app; availability never removes progress | Accepted (architecture; owner approval in principle 2026-11-23, effective when the owner merges `docs/adr-073-080-081-acceptance`) | `feature/north-pole-adventure` (SEA-04), on `main` | Reserved 2026-11-18 by the engineering-governance audit. Validated against `main` `1b0a50a3`; the amendment records the UTC date boundary (owner decision open) and server-side gating. Gameplay owner acceptance is separate: SEA-04 owner QA, pending |
| ADR-082 | The Educational Mechanics Library is the declared `PuzzleRules` registry: mechanic kinds are `PuzzleKind` values, descriptors sit beside the graders, and a config is an `AreaPuzzle` revision body | Accepted; amended by ADR-088 (decision 7, owner decision N10, 2026-12-16) (owner decision OD-31, 2026-12-13, `docs/engineering/owner-decisions-2026-12-12-four-engine.md` on branch `claude/happy-hopper-nfj7c3` at `7f2d8eb4`) | `docs/EML-ADR-082-084` (LAI 01, EML epic #332; EML-02, EML-03, EML-05) | Owner decisions D1 to D19 ("yes to all", 2026-12-08), `docs/eml/EML-00-phase0-consolidated.md` sections 7 and 8 (branch `claude/happy-hopper-nfj7c3` at `cfc2c6ca`). Accepted by OD-31; each ADR's code still lands in its own Phase 1 pull request (OD-31 authorizes #342, EML-02, to merge once it passes peer review and CI at a recorded head). ADR-083 and ADR-084 stay Proposed. Sources: EML-01 section 10 (PR #340), EML-19 draft A (PR #339) |
| ADR-083 | The mechanic runtime is an engine capability: a pure TypeScript adapter in `game/`, React as host only, and standard `mechanic.*` events added to `lai.gameplay-event` v1 that never carry correctness | Proposed | `docs/EML-ADR-082-084` (LAI 01 registers; LAI 04 owns the engine side, EML-20) | Owner decisions D1 to D19 ("yes to all", 2026-12-08), `docs/eml/EML-00-phase0-consolidated.md` sections 7 and 8 (branch `claude/happy-hopper-nfj7c3` at `cfc2c6ca`). Not accepted; each ADR's code lands in its own Phase 1 pull request. Sources: EML-19 drafts B and C (PR #339). Engine work deferred by the manager until Phase 1 lands |
| ADR-084 | Puzzle submission idempotency and answer secrecy: a nullable client attempt id replays a retried submission, the server records the served variant and hint count, and each kind declares the answer fields it withholds | Proposed | `docs/EML-ADR-082-084` (LAI 01, EML-04; LAI 06 consulted) | Owner decisions D1 to D19 ("yes to all", 2026-12-08), `docs/eml/EML-00-phase0-consolidated.md` sections 7 and 8 (branch `claude/happy-hopper-nfj7c3` at `cfc2c6ca`). Not accepted; each ADR's code lands in its own Phase 1 pull request. Source: EML-19 draft D (PR #339), EML-01 Q3 to Q5. Includes a database migration (owner D4) |
| ADR-085 | Adventure attempts: one open attempt per child and adventure; Start Over abandons and keeps the attempt, Play Again keeps every completion, and permanent progress is per child, never per attempt | Proposed | `feature/LAI-ADV-LIFECYCLE-01a-backend` (LAI-09 for LAI-ADV-LIFECYCLE-01; LAI-12 entry and navigation, LAI-11 checkpoints and scene restore, LAI-15 integration) | Owner directive 2026-12-14 (LAI-ADV-LIFECYCLE-01, Trello 6ASLHv4W). Number checked free on `main` `dfdbbb4c`, all remote branches and open pull requests. Includes one additive migration (`game_sessions` 0011). Not accepted |
| ADR-086 | ALE service boundary (ale.v0) and the consolidation of skill-status mappings | Proposed | `feature/adaptive-learning-engine` (LAI-09, PR #531); reserved on `docs/NGE-00-audit-contracts` (LAI-14, NGE-00 NPrs5uVP) | Reserved 2026-12-16 by LAI-14 for the next-generation engines (directive 2026-12-16); `docs/engineering/integration/next-generation-engines.md` section 9 (on `docs/NGE-00-audit-contracts`, PR #532, until it merges); registry-only merge approved by the owner (N2). The decision text lands with PR #531; N1 accepted its contract (`ale.v0`) and N3 its handling of the parent's adaptive setting |
| ADR-087 | WSE consolidation: one read port over the checkpoint stores, state schema versions and region-session lifecycle | Proposed | `feature/world-state-engine` (LAI-10, NGE-WSE epic ZIWCNcs0; NGE-00 NPrs5uVP) | Reserved 2026-12-16 by LAI-14 (N2, PR #534); decision text written by LAI-10 on `feature/world-state-engine`. No migration. Behind `LAI_WSE_ENABLED` (off). Not accepted |
| ADR-088 | EML registration interface and the lai.mechanic-outcome server record (extends ADR-082) | Proposed | `feature/educational-mechanics-library` (LAI-11, PR #530); reserved on `docs/NGE-00-audit-contracts` (LAI-14, NGE-00 NPrs5uVP) | Reserved 2026-12-16 by LAI-14 for the next-generation engines (directive 2026-12-16); `docs/engineering/integration/next-generation-engines.md` section 9 (on `docs/NGE-00-audit-contracts`, PR #532, until it merges); registry-only merge approved by the owner (N2). The decision text lands with PR #530; N4 approved its outcome record; N10 (owner, 2026-12-16) approved registering the step and chest graders, amending ADR-082 decision 7 |
| ADR-089 | DAD orchestration and plan validation (dad.v0) | Reserved | `docs/NGE-00-audit-contracts` (LAI-14, NGE-00 NPrs5uVP); owner LAI-12 | Reserved 2026-12-16 by LAI-14 for the next-generation engines (directive 2026-12-16); `docs/engineering/integration/next-generation-engines.md` section 9 (on `docs/NGE-00-audit-contracts`, PR #532, until it merges); registry-only merge approved by the owner (N2). The decision text (`ADR-NNN` on its branch) lands with its pull request |
| ADR-090 | Next-generation engine layering, feature flags and production independence (nge.v0) | Reserved | `docs/NGE-00-audit-contracts` (LAI-14, NGE-00 NPrs5uVP); owner LAI-14 | Reserved 2026-12-16 by LAI-14 for the next-generation engines (directive 2026-12-16); `docs/engineering/integration/next-generation-engines.md` section 9 (on `docs/NGE-00-audit-contracts`, PR #532, until it merges); registry-only merge approved by the owner (N2). The decision text (`ADR-NNN` on its branch) lands with its pull request |
| ADR-091 | Centralized Quest and Progression Engine service boundary (qpe.v0) | Proposed | `feature/QPE-00-quest-progression-engine` (QPE-00; PR #555) | Reserved 2026-12-17 by QPE-00 (PR #554). Proposed 2026-12-17. Builds on ADR-019, ADR-033, ADR-047. Merged into `integration/deep-space-nine` |
| ADR-092 | NPC Behavior and Dialogue Engine: centralized NPC runtime, dialogue, behaviour state machine, and engine integration contracts (nbde.v1) | Proposed | `feature/NBDE-00-npc-behavior-dialogue-engine` (NBDE-00; PR #556) | Reserved 2026-12-17 by NBDE-00. Proposed 2026-12-31: the registry row said Reserved while the decision text already said Proposed, and this file had no section; the section is added here. Decision text in this file and at `docs/nbde/ADR-092-nbde.md`. Owner acceptance pending. Merged into `integration/deep-space-nine` |
| ADR-093 | Living World Engine: centralized world clock, day/night cycle, weather, atmospheric effects, environmental events, seasonal profiles and NPC scheduling context (lwe.v0) | Proposed | `feature/LWE-00-living-world-engine` (LWE-00; PR #557) | Reserved 2026-12-17 by LWE-00. Decision text in this file and at `docs/lwe/ADR-093-lwe.md`. Merged into `integration/deep-space-nine` |
| ADR-094 | Object Interaction Engine: unified interactable registry, focus system and cross-engine interaction contract (oie.v0) | Proposed | `feature/OIE-00-object-interaction-engine` (OIE-00; PR #558) | Reserved 2026-12-17 by OIE-00. Decision text in this file. Merged into `integration/deep-space-nine` |
| ADR-095 | Learning Analytics Engine (LAE): centralized educational evidence aggregation, skill mastery reporting and parent learning insights | Proposed | `feature/LAE-00-learning-analytics-engine` (LAE-00; PR #559) | Reserved 2026-12-17 by LAE-00. Numbers 091-094 in use by sibling DS9 branches. Full decision text in this file. Merged into `integration/deep-space-nine` |
| ADR-096 | Content Authoring and Publishing Engine (CAPE): centralized content authoring coordination, lifecycle, validation, publication and rollback for all authorable content types | Proposed | `feature/CAPE-00-content-authoring-publishing-engine` (CAPE-00; PR #560) | Reserved 2026-12-17 by CAPE-00. Decision text at `docs/cape/ADR-096-cape.md`. Merged into `integration/deep-space-nine` |
| ADR-097 | Character and Avatar Engine (CAE): rig registry, appearance separate from identity, shared animation library, and server-authoritative player avatar selection | Proposed | `feature/CAE-01-character-infrastructure` (LAI-09, CAE-00 integration branch `feature/CAE-00-character-avatar-engine`); owner LAI-09 | Reserved 2026-12-20 by LAI-09 for the seventh Deep Space Nine engine (owner directive 2026-12-20). Proposed 2026-12-30; decision text in this file. Owner acceptance pending. Reuses `apps.avatars`, `apps.npcs` (NpcModelVariant), the asset library and CAPE; no competing implementation |
| ADR-098 | Limited-use reference assets: a single, byte-pinned, development and Owner QA only exception to the asset licence publish gate | Proposed | `feature/CAE-01f-limited-use-reference` (LAI-09, CAE-00 integration branch `feature/CAE-00-character-avatar-engine`); owner LAI-09 | Reserved 2026-12-21 by LAI-09 (PR #588, merged to main as 244b8089, registry row only). Owner decision 2026-12-21. Decision text in this file. Needs LAI-14's independent review before merge into CAE-00 |
| ADR-099 | Stars and a parent-facing educational progress ledger; XP, levels and coins not activated | Proposed | `docs/ADR-099-stars-and-progress-ledger` (LAI-12, GE-100 / #201); owner LAI-12 | Reserved 2026-12-30 by LAI-12 (registry-only PR #612). Owner decisions 2026-12-30 on #603 (D1 C, D2 A, D3 to D5, D7 to D11). Decision text in this file; retains ADR-011 part A and amends `docs/adventures/scoring-standard.md` once accepted. Not accepted by the owner yet. Needs LAI-14's independent review |
| ADR-100 | My Living Island: a per-child personal island whose improvements are derived from verified progress and whose only new stored data is the child's cosmetic choice | Reserved | `integration/my-living-island` (LAI-10, MLI-01; design in `docs/design/my-living-island/`) | Reserved 2026-12-31 (registry-only change; owner decision D10 approved the reservation). Not accepted. The decision text, the D5 and D6 outcomes and LAI-13 and LAI-14 review come with the ADR itself. |

## ADR-001: Parent-owned accounts

Status: Accepted

Children use parent-managed profiles rather than independent email accounts.

## ADR-002: Deterministic engine before AI

Status: Accepted

Adventure progression and correctness are controlled by application code. AI enhances dialogue, hints, and bounded variation.

## ADR-003: Structured AI output

Status: Accepted

AI responses must conform to runtime-validated schemas and authorized action IDs.

## ADR-004: No open-ended child chat in MVP

Status: Accepted

All child AI interactions occur inside a defined adventure or curated question flow.

## ADR-005: Persistent world consequences

Status: Accepted

Adventure completion creates visible, durable world changes to connect learning with meaningful outcomes.

## ADR-006: Household co-presence adventures, no communication channel

Status: Proposed

Two `ChildProfile`s under the same `ParentProfile` may share a single adventure
instance and see each other's avatar, position, and discrete in-game actions
in real time (for example, "child B placed a plank in slot 3"). No field,
transport, or UI surface carries free-form input — text, voice, image, or
drawing — from one child to another. The only signal that ever crosses
between children is validated game state, the same shape of event the
deterministic engine already authors and validates today (CLAUDE.md
section 7).

This is explicitly distinct from, and does not change, CLAUDE.md section 12's
exclusion of child-to-child messaging and social networking. Those remain out
of scope. This ADR covers presence with zero communication surface only —
there is nothing here to moderate because there is nothing expressive to
carry.

**Scope for v1:** participants must belong to the same `ParentProfile`
(siblings/household). Cross-family pairing is deliberately excluded.

**Why household-only is an architectural constraint, not just a safety
preference:** every model in the data schema of the time used owner
authorization scoped to a single Cognito identity. Two
`ChildProfile`s under one `ParentProfile` already share that identity, so a
shared session record stays readable and writable under the existing owner
rule with no new authorization primitive. Cross-family pairing would require
a new sharing/authorization model (per-session grants across owners) — a
separate, larger decision, not an incremental extension of this one.

**Deferred, not part of this decision:**
- cross-family pairing or matchmaking of any kind;
- any communication surface, including closed-vocabulary/canned-phrase
  exchange;
- continuous cursor/telemetry-level presence — v1 ships discrete action
  events plus join/leave presence only;
- shared or merged island world state across children — each child's own
  island still receives its own `WorldChange` record.

See `docs/DATA_MODEL.md` (`CoopSession`) and `docs/ADVENTURE_ENGINE.md`
("Co-op sessions") for the corresponding spec. Sequencing note: this ADR's
feature now ships as Phase 17 in `docs/ROADMAP.md`, after the world engine
(Phase 9) and Story Engine (Phase 12) are stable, since presence UI has
nothing to render without an avatar/world to show it in.

## ADR-007: Phaser as the world-engine rendering library

Status: Accepted. **Retirement mandated by ADR-020**: no new Phaser gameplay; Phaser is
removed once every Phaser world is converted and verified.

Learning Adventure Island adopts an explorable, avatar-controlled world
(`docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md`), replacing
the earlier, narrower "Motion and Embodiment" plan for `docs/ROADMAP.md`
Phase 9. That plan assumed the existing hand-rolled Canvas 2D +
`requestAnimationFrame` approach from `ChattyAvatar.tsx` would scale up to
tilemaps, camera follow, collision, sprite animation, and NPC interaction.
It does not: those are exactly the concerns a 2D game engine exists to
solve, and hand-rolling them risks becoming an unmaintained, undertested
game engine embedded inside a learning app.

Learning Adventure Island adds **Phaser** (`phaser` on npm) as the renderer
for the explorable world, per the source roadmap's section 7
recommendation. This is a deliberate exception to CLAUDE.md section 13's
"do not silently introduce a new dependency" — it is introduced here
explicitly, with the parent's approval, specifically because Phase 9's
scope (tilemaps, collision, camera, sprite animation) is what it is built
for.

**What does not change:**
- `ChattyAvatar.tsx`'s Canvas 2D approach remains the pattern for small,
  self-contained portraits and icons (companion portrait, plank-count
  icons) — it is not retrofitted into or replaced by Phaser.
- The deterministic Adventure Engine (ADR-002), structured AI output
  (ADR-003), and server-side correctness remain unchanged. Phaser is a
  presentation-layer addition only; it never decides correctness,
  progression, or safety disposition.
- No foundation-model or network code runs inside a Phaser scene.

**Layering constraint (roadmap section 40), now an architectural rule:**

```text
World Engine (Phaser: movement, maps, animation, collision)
     -> Story Engine (chapters, scenes, narrative state, bounded choices)
     -> Adventure Engine (deterministic challenge progression, validation, hints)
     -> Learning Rules / AI Companion (evaluation / narration, never both)
     -> World State (permanent consequences, unlocks, discoveries)
```

No layer takes over responsibilities belonging to another layer. In
particular, Phaser scenes may fire `WorldInteraction` events but must never
themselves validate an answer, award progress, or call an AI route
directly — those cross a React/world-event-bus boundary into existing,
already-audited code paths.

**Testing implication:** Phaser requires a real Canvas/WebGL rendering
context that jsdom does not provide, so scene code is kept thin and
Phaser-specific (uncovered by unit tests beyond smoke-level
mount/unmount checks with `phaser` mocked); all game *logic* — the world
event bus, the world object/interaction registry, requirement checks — is
written as plain, Phaser-free TypeScript so it stays unit-testable.

## ADR-008: Three.js first-person world supersedes Phaser as the next-generation renderer

Status: Accepted, pending Sprouts (ages 3-4) accessibility validation before
child-facing rollout. **Amended by ADR-020**: Phaser may no longer serve as the permanent
Sprouts fallback; the fallback is a guided camera profile inside the Three.js engine. The
Sprouts playtest requirement itself is unchanged.

This supersedes ADR-007's renderer choice, not the layering rule it
established. Learning Adventure Island adopts **Three.js**
(`three` on npm) as the rendering library for the next generation of the
explorable world, moving from the currently shipped top-down/isometric
Phaser view to a first-person 3D perspective: `PerspectiveCamera`,
`Raycaster`-based interaction targeting, GLTF/GLB assets, and
`AnimationMixer`-driven character/object animation.

**Why this reverses the earlier 2D recommendation:** the source roadmap
that produced ADR-007
(`docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` section 7)
deliberately chose 2D/2.5D over full 3D for tablet performance, accessibility,
touch interaction, camera simplicity, and asset cost, for a product whose
youngest band is ages 3-4. A later planning pack makes first-person 3D an
explicit product decision instead, reasoning that a first-person view
strengthens the "I am exploring my island" feeling (section 2) more than a
top-down map does. That tradeoff is accepted here, but the risk it
reintroduces is not waved away: this ADR's status is deliberately marked
pending on accessibility validation rather than fully closed.

**What does not change:**
- ADR-007's layering rule stands unchanged, with Three.js taking Phaser's
  slot at the top:

```text
World Engine (Three.js: camera, scene graph, GLB assets, animation,
              collision presentation, interaction targeting)
     -> Story Engine (chapters, scenes, narrative state, bounded choices)
     -> Adventure Engine (deterministic challenge progression, validation, hints)
     -> Learning Rules / AI Companion (evaluation / narration, never both)
     -> World State (permanent consequences, unlocks, discoveries)
```

- Three.js never decides correctness, mastery, quest completion, rewards,
  or AI safety disposition. A Three.js scene may emit `WorldInteraction`-style
  events (`PlayerEnteredZone`, `ObjectInteracted`, `NpcApproached`) but must
  never itself validate an answer, award progress, or call an AI route
  directly, matching ADR-007's existing constraint.
- Durable domain state is keyed by stable semantic identifiers
  (`regionId`, `zoneId`, `entityId`, `interactionId`, `worldStateKey`), never
  by a Three.js object UUID, mesh reference, or raw camera transform.
- `ChattyAvatar.tsx`'s Canvas 2D approach remains untouched for small,
  self-contained portraits/icons, as under ADR-007.
- The deterministic Adventure Engine (ADR-002), structured AI output
  (ADR-003), and server-side correctness remain unchanged.

**Migration, not rewrite:** Phaser is not retroactively erased from project
history. The already-shipped Phaser world (Phases 9-11 in
`docs/ROADMAP.md`) is the current production state and stays live until a
Three.js vertical slice reaches feature parity on the same golden path
(walk to the broken bridge, repair it, walk across it) and is play-tested.
Phaser is retired from child-facing exploration only after that slice is
verified, not on this ADR alone. See `docs/ROADMAP.md` Phases 31-34 for the
migration sequence.

**Open risk this ADR does not resolve:** first-person camera/look controls
introduce accessibility and comfort concerns (fine motor control for
look-around, motion sensitivity, disorientation) that a top-down/isometric
view does not have, and that are more acute for the Sprouts band (ages 3-4,
"voice-first and picture-first," "one-step decisions," CLAUDE.md section 3)
than for Pathfinders or Explorers. The non-graphical alternate navigator
already required by Phase 9 (roadmap section 42 — "walking the world must
never be the only way to reach a location or adventure") carries forward as
a hard requirement here, not an optional accessibility nicety, and Phase 31
must include an explicit Sprouts playtest before any Three.js region ships
as the primary path for that age band. If that validation fails for
Sprouts, the fallback is not to abandon Three.js for Pathfinders/Explorers,
but to keep (or restore) a non-first-person path — map navigator, fixed
camera, or the existing Phaser view — as Sprouts' primary route through the
world.

**Status update (Phase 32):** the playtest still has not run — it needs
real 3-4-year-old testers, which no build environment can substitute
(runbook in `docs/PILOT_READINESS.md` section 5). Phase 32 shipped Welcome
Harbor's first-person region as a real, reachable option for every band
regardless, while treating the *absence* of a playtest the same as a
*failure* for the purpose of what counts as a band's primary route:
Sprouts' primary path through the world remains the card-based hub and the
Phaser view. This ADR's status stays "pending" until that playtest
actually runs.


## ADR-009: A world is a content pack, not a code path or a second identity

Status: Accepted

`docs/ROADMAP.md` Phase 29 asks for "multiple islands and worlds", with a
world/region registry, a travel system, shared player identity and inventory
across worlds, and content packaging. Two designs were available for the
persistence question, and this ADR records the one taken.

**Decision.** A world is authored content plus a manifest. Phase 29 adds no
data model, no per-world profile, no per-world inventory, and no
cross-world synchronisation step.

- **Identity** is `ChildProfile`, unchanged. One child, one profile, every
  island.
- **Inventory** is `ChildInventory`, unchanged. One backpack, every island.
  Which world a treasure came from is read from that world's content pack at
  display time (`summarizeTravelPack`), never written onto the row.
- **Having been somewhere** is an ordinary `WorldChange`
  (`changeType: 'TRAVEL'`, `changeKey: 'ARRIVED_AT_<WORLD>'`), written
  through the Adventure Engine's existing `recordWorldChangeOnce`, with
  `sourceSessionId: 'travel:<world-slug>'` following the `discovery:<id>` and
  `quest:<id>` provenance conventions already in use.

**Why not per-world persistence.** The rejected alternative was a
`ChildWorldProfile`-style row per (child, world), with its own inventory and
progress. It fails on three counts, in order of seriousness:

1. **It is wrong for the child.** A five year old who finds a shell at home
   and sails to the cove has one bag, not two. Per-world inventory forces the
   product to answer "which of my selves earned this?", and there is no
   answer to that question a child in this age range should ever have to
   think about. CLAUDE.md pillar 7's calm engagement and section 6's rule
   against dependency both point the same way: travel should cost a child
   nothing they already have.
2. **It buys nothing today.** Every engine that could care about a world
   already keys off content ids, not places: a reward rule fires on what was
   done, a collectible set is finished wherever its last piece turns up, and
   mastery is a fact about a child rather than about an island. There is no
   behaviour a per-world row would enable that a content pack plus a
   `WorldChange` does not.
3. **It would be a migration.** Adding a per-child, per-world row after
   children have progress is a backfill; adding it later, if a genuine need
   appears, is the same backfill. Deferring costs nothing and keeps the
   schema honest about what the product actually models.

**What this ADR does not claim.** It does not claim worlds will never need
persistence. If a future world needs state that is genuinely about the place
rather than about the child (a shared seasonal state, a world-local
construction), that is a new model with a new reason, and this decision
should be revisited rather than stretched.

**Consequence for content.** Because a world is content, adding one has to
stay checkable by content rules rather than by review. Each world declares a
`WorldContentPack` listing every id it owns, and `packs.test.ts` asserts the
union of all packs covers every authored location, adventure, quest, item,
set, NPC, discovery, and story exactly once. Content belonging to no world
would have quietly opted out of every rule a world imposes, starting with
which children can reach it; that is now a failing test rather than a silent
gap.

## ADR-010: Android is a second client of one backend platform, not a second backend

Status: Accepted (platform-preparation scope only; native Android app
development stays out of scope per CLAUDE.md section 12 until separately
approved)

A detailed platform roadmap for Android integration was authored at
`docs/android/android.md` and needed a place in `docs/ROADMAP.md`. This ADR
records the architectural rule that roadmap section runs on, so it does not
have to be re-derived from a 28-phase document each time it is cited.

**Decision.** One shared backend platform is the single source of truth for
authentication, application data, learning content, gameplay state, and
business logic. A future Android client is a renderer and input surface on
top of that platform, exactly as the existing React web client is, per
`docs/android/android.md` section 2:

- **One backend, multiple clients.** Cognito identities, child profiles,
  learning records, progress, inventory, rewards, quests, stories, world
  definitions, and assets are shared. There is no separate Android database
  and no Android-only backend.
- **Clients render, backend decides.** Presentation, animation, input, and
  device-specific rendering stay client-side. Learning progression, XP
  awards, quest completion, inventory changes, unlock conditions, mastery
  calculations, and world progression stay server-authoritative — the same
  rule ADR-002 and ADR-003 already apply to the web client and the AI
  companion.
- **Content is data**, not React components, so a second client can read it
  without duplicating it.
- **The web client is no longer architecturally special.** Backend logic
  must not assume requests originate from a browser (no dependence on
  `localStorage`, cookies, or DOM APIs in shared business logic).

**Why this doesn't reopen CLAUDE.md section 12.** Section 12 lists "native
mobile applications" as out of scope until separately approved. That
restriction is about shipping a child-facing Android app, not about whether
the backend is written in a client-neutral way. The phases this ADR
covers (`docs/ROADMAP.md` "Phases 35+ — Android Platform Integration") are
backend audit, boundary-drawing, and API work that also benefits the
existing web client (Phase 44 in particular refactors the web client onto
the same platform-neutral APIs). No phase in that range ships an Android
application; Phase 45 (Android Readiness Gate) is the checkpoint after which
building the actual app would require the separate approval section 12
requires.

**Relationship to prior ADRs.** This does not change the rendering-layer
decisions in ADR-007/ADR-008 (Phaser, then Three.js) or the content-model
decision in ADR-009. Those govern how the *web* client's explorable world is
built. A first-person Three.js world is a browser/WebGL concern; if an
Android client is ever built, its own rendering stack (for example a native
engine, or a WebView embedding the same web client) is a separate decision
this ADR does not make.

**What this ADR does not claim.** It does not commit the product to
building an Android app on any particular timeline, and it does not claim
the current backend already satisfies the "one backend, multiple clients"
rule — Phase 35 (Platform Audit) exists precisely to find out where it
doesn't yet.

## ADR-011: No XP/coins/level economy; canonical content model is designed, not migrated, in Phase 36

Status: Accepted

`docs/ROADMAP.md` "Phase 36 — Canonical Identity and Content Models" covers
`docs/android/android.md` Phase 2 (Canonical Identity Model) and Phase 3
(Canonical Learning Content Model). Both are generic templates written
without reference to this product's actual domain model or design
philosophy, and two of their suggestions do not fit as written. This ADR
records what was built instead and why.

**Decision, part A — no `PlayerProfile` with level/XP/coins.**
`docs/android/android.md` Phase 2 suggests a `ParentAccount -> ChildProfile
-> PlayerProfile` chain, with `PlayerProfile` holding `level`, `xp`,
`coins`, `currentWorldId`, `currentZoneId`. This is a generic mobile-game
identity template, not a description of this product. CLAUDE.md pillar 7
explicitly rules out "loot-box mechanics" as a dark pattern, and
`docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` section 27,
"World Progression Instead of XP", is exactly this decision already made:
"Avoid making numeric experience points the emotional center of the
product... the world itself is the record of achievement." Phase 24's
`ChildInventory` design already independently arrived at "there is no
currency, no sink" for the same reason. Adding a numeric level/XP/coins
model now, unused by any gameplay engine, would contradict a settled
product decision for the sole benefit of matching a generic template
literally.

No `PlayerProfile` model was added. Cognito already stores zero gameplay
attributes (its configuration declares only sign-in and groups),
and `ParentProfile -> ChildProfile` is already the canonical identity
chain, with every per-child gameplay fact already living in its own
owner-scoped data model (`SkillProgress`, `WorldChange`,
`ChildInventory`, `ChildQuestState`, `ChildNpcState`, `ChildStoryProgress`,
`ChildWorldState` — the last of which already carries
`lastCheckpointId`, Phase 32's answer to "current world/zone position").
Phase 2's actual acceptance criteria — a Cognito user may own multiple
child profiles, each child has independent learning/gameplay state, and
both web and Android would resolve the same child identity — are already
met by the existing schema. This is the same kind of finding Phase 35 made
about API naming: nothing needed to change, so nothing was added just to
have added something.

**Decision, part B — the canonical content model is designed, not
migrated, and scoped to curriculum vocabulary only.**
`docs/android/android.md` Phase 3 suggests moving a generic `Subject ->
Course -> Unit -> Lesson -> Activity -> Question` hierarchy into shared
backend models. This product's actual content spans roughly fifteen
TypeScript-authored areas (catalogued in full in
`docs/platform/CURRENT_PLATFORM_AUDIT.md` section 4): adventures, stories,
quests, items, discoveries, NPCs, world/zone layouts, and the curriculum
graph. Migrating all of it in one phase would be large (hundreds of files),
risky (1,400+ existing tests exercise content that assumes it is
synchronous, in-process TypeScript), and premature — `docs/ROADMAP.md`
Phase 37 ("Learning State, Adventures/Quests, and Server-Authoritative
Actions") and Phase 38 ("Inventory, World Schema, and Asset Catalog")
already own the adventure/quest/item/discovery/NPC/world portions of that
list as their own deliverables, so migrating them here would preempt and
duplicate that work rather than prepare for it.

`docs/platform/CANONICAL_CONTENT_MODEL.md` scopes Phase 36 to exactly the
two content types CLAUDE.md section 9's "Required Domain Concepts" already
names and that every other model already references only by an opaque
`code`/`id` string: `LearningObjective` and the Phase 19 curriculum `Skill`
graph. It records a target data schema (`Subject`, `Grade`,
`Domain`, `Skill`, with `LearningObjective` absorbed into `Skill` rather
than kept as a second, driftable vocabulary) but adds no model to
the data schema and moves no content out of TypeScript this
phase.

**Why design now but migrate later, rather than either extreme.**
ADR-009 already decided "a world is a content pack, not a code path or a
second identity" and `docs/DATA_MODEL.md` already states a general
preference for source-controlled content over database rows for MVP —
content-in-code is a repeated, deliberate choice in this codebase, not an
oversight Phase 36 exists to correct. Migrating the curriculum graph into
live data models today would add runtime read latency where there
is none, and would need a real write path for content designers to use
safely — but no admin/content-designer role exists yet
(`docs/AUTHORIZATION_REVIEW.md` section 4.3, and every phase's "Known
risks" section since Phase 3 has flagged this same gap). Paying that cost
today buys nothing: no Android client exists to read the shared model, and
ADR-010 already states this backlog "does not commit the product to
building an Android app on any particular timeline." Recording the target
shape now means a future migration — whenever one is actually motivated by
a real second client — has a concrete schema to build against without the
product paying for it before that day arrives.

**What this ADR does not claim.** It does not migrate any content, and it
does not preclude Phase 37 or Phase 38 from designing their own models
differently once they are reached — the curriculum-only boundary drawn
here is deliberately conservative and may be revisited once there is a
concrete reason to widen it.

## ADR-012: `submitAdventureAnswer` is the first server-authoritative gameplay mutation; the pilot's scope is explicit, not exhaustive

Status: Accepted

`docs/ROADMAP.md` "Phase 37 — Learning State, Adventures/Quests, and
Server-Authoritative Actions" is the single largest item in the Android
backlog: docs/platform/CURRENT_PLATFORM_AUDIT.md's Phase 35 audit found
that six gameplay engines (adventure correctness/completion, skill
mastery, rewards, quests, NPC relationships, discovery) each decide an
outcome client-side and write it straight to an owner-authorized
data model, with no server re-check anywhere except `claimCoopSlot`
(Phase 17). Attempting all six at once was judged too large and too risky
to the existing 1,400+-test suite for one pass. This ADR records what was
built instead: a real, deployed-shaped pilot of exactly one path, chosen
because every other engine's grading ultimately depends on it.

**Decision.** `submitAdventureAnswer` (a server-side Lambda resolver) is now the sole
path by which a graded adventure step's correctness is decided and its
session transition is written, for every legitimate client. The Lambda
imports the exact same `validateStepAnswer`/`getNextStepId`/hint-ladder
logic and adventure content (`src/features/adventures/engine`,
`src/features/adventures/content`) the web client already shipped — the
answer key does not need to move to a database for this to be
authoritative, it only needs to run somewhere the caller cannot edit,
which a Lambda already is. `useAdventureSession.submitAnswer`
(`src/features/adventures/useAdventureSession.ts`) now calls this mutation
instead of running that logic itself and writing `AdventureSession`
directly.

**Ownership re-verification: `ChildProfile.ownerSub`, not a second
`ownerDefinedIn` rule.** `claimCoopSlot` (Phase 17) already established the
pattern for a Lambda that bypasses AppSync's own owner-authorization
resolvers: give it a field it can compare against the caller's raw Cognito
`sub` directly. `CoopSession` did that by replacing its owner rule
entirely with `allow.ownerDefinedIn('hostParentProfileId').identityClaim('sub')`.
`AdventureSession` is a much older, more heavily used, `allow.owner()`
model; changing its own authorization rule — or layering a second,
independent `ownerDefinedIn` rule beside the default one — was not a risk
worth taking with no way to deploy-verify the combination in this sandbox.
Instead, `ChildProfile` gets one new **plain** field, `ownerSub`, with no
authorization rule of its own: it inherits `ChildProfile`'s existing
`allow.owner()`, so only the legitimate owner can ever write to that row
(and therefore that field) in the first place, which is what makes a
stored value trustworthy. `createChildProfile` sets it going forward;
`ensureChildProfileOwnerSub` self-heals it for rows that predate the
field, called from `useAdventureSession`'s load effect the same way
`resumeOrStartSession` already is. See docs/AUTHORIZATION_REVIEW.md
section 1b for the full comparison to `claimCoopSlot`'s approach.

**Explicit residual scope boundary, documented rather than hidden.** This
pilot does *not*:

- Touch the `WORLD_CHANGE` auto-advance or terminal `COMPLETE` transition
  (`docs/ADVENTURE_ENGINE.md`), which still call the plain, owner-authorized
  `AdventureSession.update()` client-side. `AdventureSession.update()`
  therefore remains reachable by a sufficiently sophisticated caller
  crafting a raw GraphQL request directly, bypassing
  `submitAdventureAnswer` entirely for those two transition kinds — a real
  gap, not a false sense of security, and one that requires migrating
  those two paths and then removing `update` from `AdventureSession`'s
  owner grant to close, which is more than "pilot one path" was scoped to
  mean.
- Move `AdventureAction`/`SkillEvidence`/`SkillProgress` writes into the
  Lambda. They remain plain client-side, owner-authorized writes, now
  populated from this mutation's server-verified `correctness`/
  `supportLevel` rather than from client-computed values — raising the bar
  against casual tampering (the previous, trivial "just flip one field in
  the request payload" exploit) without closing every path a raw GraphQL
  call could still reach.
- Touch mastery, rewards, quests, NPC relationships, or discovery at all —
  the other five engines the Phase 35 audit flagged remain exactly as
  they were, unaffected by this change, and are still Phase 37's own
  remaining backlog.

**Why ship a narrower, explicitly-scoped win rather than wait for a
complete migration.** Every legitimate client — the web client today, any
future Android client — now gets a genuinely tamper-resistant answer to
"was this correct," which is both the single highest-value exploit the
Phase 35 audit surfaced (self-reporting *any* answer as correct, on *any*
graded step, was previously a one-field change to a normal request) and
the foundation every other engine's grading already depends on. Waiting
for a single pass that closes every model at once would mean shipping
none of this progress now, for a backlog item ADR-010 already says carries
no fixed timeline.

**What this ADR does not claim.** It does not claim `AdventureSession` (or
any other model touched by the remaining five engines) is now fully
tamper-proof against a determined attacker with raw GraphQL access — only
that the specific, highest-value client-side decision this pilot targeted
no longer is. The residual gaps above are the concrete backlog for
whichever future phase continues Phase 37, not oversights this ADR is
unaware of.

## ADR-013: Item/world/NPC/asset canonical models are designed, not migrated, in Phase 38; drop-rate and currency item fields are rejected

Status: Accepted

`docs/ROADMAP.md` "Phase 38 — Inventory, World Schema, and Asset Catalog"
covers `docs/android/android.md` Phases 7-9. This ADR applies the same
"design the target schema now, migrate only when a real second client
needs it" treatment ADR-011 already established for Phase 36's curriculum
content model, extended here to items, world/zone/NPC content, and the 3D
asset catalog, and records one additional product-design rejection in the
same spirit as ADR-011's XP/coins/level decision.

**Decision, part A — no drop-rate rarity, no stackable/tradable items.**
`docs/android/android.md` Phase 7 suggests `ItemDefinition` fields for
`rarity` (implying scarcity/drop weighting), `stackable`, and `tradable`.
This product's own `ItemDefinition` (`src/features/rewards/types.ts`)
already has a `rarity` field, but its own doc comment already rules out
the android.md reading: "emphatically NOT a drop chance, a power tier, or
a status rank," asserted by `rewardTable.test.ts`. `stackable` and
`tradable` do not exist and are not proposed: this product's inventory has
no quantity (an item is owned or not) and no trading feature, per the same
"no currency, no sink" design `rewardTable.ts` documents and the
explorable-world roadmap's "avoid systems designed around envy, rarity
pressure, or leaderboards." As with ADR-011's XP rejection, this is an
existing, deliberate product decision the generic template does not
know about, not a gap Phase 38 exists to fill.

**Decision, part B — item/world/asset canonical models are designed, not
migrated.** `docs/platform/WORLD_ITEM_AND_ASSET_MODEL.md` records target
data schemas for `ItemDefinition`, `WorldDefinition`/
`WorldContentPack`, and an asset catalog entry, grounded in this product's
actual existing TypeScript types rather than android.md's generic ones.
No model is added to the data schema, no content moves out of
TypeScript, and no asset moves to S3 this phase — same reasoning as
ADR-011: ADR-009 already decided content is a pack, not a database row,
and there is still no admin/content-designer write path for whoever would
maintain these rows if they existed today.

**Decision, part C — inventory server-authority stays Phase 37's tracked
item, not duplicated under Phase 38.** `docs/android/android.md` Phase 7's
own acceptance criteria include "inventory changes are server-authoritative,"
which is `grantRewards` (`src/features/rewards/api.ts`) — one of the five
remaining `NEEDS_MIGRATION` write paths ADR-012 already catalogued and
explicitly deferred. It is not resolved here: unlike `submitAdventureAnswer`,
a reward grant's legitimacy depends on quest/discovery/NPC state that is
itself not yet server-verified, so it is not a well-isolated next pilot in
the way the adventure-answer path was, and folding it into Phase 38 under
a different name would duplicate an already-tracked backlog item rather
than close it.

**Decision, part D — NPC placement is not unified, and this document says
so rather than guessing.** Investigating this product's actual NPC content
surfaced three separate, un-unified representations (a dialogue/schedule
"domain" NPC, a 2D Phaser placement NPC, and a 3D Three.js placement,
joined only by shared string ids) across only two of ten island locations
that have a Three.js region at all. `docs/android/android.md` Phase 8's
own acceptance criterion — "the same zone definition can be interpreted by
both clients" — is not yet true between this product's *own two existing
web renderers*, before an Android renderer is even considered. This ADR
does not resolve that design question; `docs/platform/WORLD_ITEM_AND_ASSET_MODEL.md`
section 5 records it as the concrete first question whichever future phase
attempts this migration needs to answer.

**What this ADR does not claim.** It does not migrate any content or
asset, does not resolve the NPC-unification question, and does not close
Phase 37's inventory-server-authority follow-up — all three are explicit,
tracked gaps for future work, not oversights.

## ADR-014: Authorization is classified now; content manifest and API versioning are designed, not built, until they have something to protect

Status: Accepted

`docs/ROADMAP.md` "Phase 39 — Manifest, Versioning, and Authorization"
covers `docs/android/android.md` Phases 10-12. The three sub-phases split
cleanly on one question: does the work have a real subject to act on
today? Authorization does — every model in the data schema
already exists and already has a rule. Content manifests and API
versioning do not — they exist to protect content and clients that do not
exist in this backend yet.

**Decision, part A — authorization classification, done for real.**
`docs/AUTHORIZATION_REVIEW.md` section 0 classifies every model and
custom operation against android.md Phase 12's
`PUBLIC | AUTHENTICATED | OWNER | PARENT | CHILD | ADMIN | SYSTEM`
taxonomy. This is real, complete audit work, not deferred: the schema
already exists, so there was no migration to wait for. It confirms both of
Phase 12's acceptance criteria already hold — no privileged mutation
depends merely on being authenticated (`claimCoopSlot` and
`submitAdventureAnswer` both re-derive real authorization inside their
handlers; the two AI generation routes touch no persisted resource, so
`AUTHENTICATED` alone is correct for them, not a gap), and parent-child
ownership is enforced server-side by AppSync's own owner-authorization
resolvers for every model. It also records one taxonomy mismatch worth
keeping: android.md's `CHILD` classification assumes a child has an
independent authenticated session, which ADR-001 rules out for this
product — every `CHILD`-shaped grant in the generic taxonomy collapses
into `OWNER` here.

**One thing this classification pass deliberately does not claim.**
"Parent-child ownership is enforced server-side" answers *who* may write a
row, not *whether the value they write is true* — that is
`docs/DECISIONS.md` ADR-012's separate, already-tracked Phase 37 backlog
(mastery, rewards, quests, NPC relationships, discovery still accept a
self-computed value from their rightful owner). Section 0 states this
distinction explicitly so the classification table cannot be read as
having closed ADR-012's gap.

**Decision, part B — content manifest and API versioning are designed,
not built.** `docs/platform/MANIFEST_AND_API_VERSIONING.md` records target
shapes for both, and builds neither. A content manifest's entire purpose
is letting a client skip re-downloading content that has not changed — it
has nothing real to version until Phase 36/38's designed-but-not-migrated
content models actually exist as rows. API versioning exists to protect
an *installed* client sitting on a device for months from a silent
backend change; no such installed client exists, and the web client's
"always redeploy latest" model has no equivalent problem to protect
against. Building either now would be real, ongoing-maintenance
infrastructure with zero consumers — the same category of premature cost
ADR-011/ADR-013 already declined to pay for content and asset migration,
applied here to the systems that would sit on top of that content once it
exists.

**What this ADR does not claim.** It does not claim every authorization
rule in this schema is deploy-verified (docs/AUTHORIZATION_REVIEW.md
section 5's live-backend checklist is unchanged by this pass), and it does
not commit to when content manifests or API versioning will actually be
built — only that building them now, with nothing to version and no
installed client to protect, would be premature.

## ADR-015: Cross-device sync and write idempotency are audited as they exist today; device registration and a requestId model are designed, not built

Status: Accepted

`docs/ROADMAP.md` "Phase 40 — Device, Sync, and Offline Support" covers
`docs/android/android.md` Phases 13-15. As with Phase 39, the three
sub-phases split on whether this product already has a real subject to
examine.

**Decision, part A — device registration is designed, not built.** No
model is added for `DeviceRegistration`. Every one of android.md's stated
uses (app-version tracking, telemetry, sync debugging, push notifications,
security review, stale-device cleanup) presumes either a second platform
or a push-notification feature, and this product has neither today.
`docs/platform/DEVICE_SYNC_AND_OFFLINE_SAFETY.md` section 1 records a
target shape.

**Decision, part B — cross-device sync is audited, precisely, as it exists
today.** Unlike device registration, this product already has real,
inspectable sync behavior: every model android.md's Phase 14 lists as
needing to synchronize (minus `XP`/`levels`/`coins`, already rejected by
ADR-011) is already a data model read fresh on every load, with
no client-side cache anywhere in `src/` (confirmed by the Phase 35 audit).
The finding is precise rather than a blanket "yes" or "no": *sequential*
cross-device consistency (open on device B after finishing on device A)
already holds by construction, because nothing is cached to go stale.
*Concurrent* live push between two simultaneously-open sessions does not
— a full-tree search found exactly one GraphQL subscription anywhere in
this codebase (`CoopSession.onUpdate`, Phase 17's co-op feature, the one
case actually designed around two devices needing to see each other's
state in real time). This is recorded as a known, low-priority gap rather
than fixed: this product's calm-engagement design (CLAUDE.md pillar 7)
does not encourage simultaneous multi-device play by one child in the
first place.

**Decision, part C — write idempotency is audited engine by engine, and
found to already hold almost everywhere.** `docs/android/android.md`
Phase 15 asks for retry-safe mutations so a queued, retried Android action
cannot double-award rewards or duplicate quest completion.
`docs/platform/DEVICE_SYNC_AND_OFFLINE_SAFETY.md` section 3 checks every
write path against this and finds the content-level idempotency this
phase asks for was already independently built into this codebase's
reward/world-change/quest/discovery/NPC engines, well before Android was
under consideration (`grantedRuleIds`, `changeKey`, membership checks
before array appends, and quest state that is recomputed rather than
logged) — `docs/ARCHITECTURE.md` and `docs/DATA_MODEL.md` already use the
word "idempotent" to describe several of these independently. The
precise, narrow exception: three append-only audit/evidence writes
(`AdventureAction`, `SkillEvidence`, `StoryArtifact` creates) have no
natural collision key and would duplicate under a raw retry — but none of
the three are aggregated reward/progress state, so a duplicate is a minor
data-quality issue (an inflated attempt count on one parent-dashboard
report), not a duplicate-reward exploit. A `requestId`-based
`ProcessedCommand` design is recorded for these three specifically
(section 4), not built, since there is no offline queue in this codebase
today that could actually produce a duplicate retry to guard against.

**Why this is a stronger finding than "audit passed."** This is not a case
of discovering nothing was wrong because nothing was checked closely
enough — `docs/DATA_MODEL.md` and `docs/ARCHITECTURE.md` already documented
several of these idempotency guarantees independently, for reasons that
had nothing to do with a future Android client (mainly: a child re-playing
an adventure, or a page reload mid-session, must never re-grant a reward
or re-count a discovery). Phase 40's contribution is confirming those
guarantees generalize to the offline-retry framing android.md asks for,
and precisely naming the three writes that do not.

**What this ADR does not claim.** It does not claim any of this is
deploy-verified against real concurrent devices or a real retried request
(no AWS credentials in this sandbox, the same recurring constraint), does
not build `DeviceRegistration` or `ProcessedCommand`, and does not resolve
`upsertSkillProgress`'s accumulator-style sensitivity to genuine duplicate
calls — a pre-existing property of the Mastery Engine unrelated to offline
retries specifically, out of scope for this ADR.

## ADR-016: Adaptive learning becomes a real shared query; events stay typed models, not a new generic log; parent APIs are audited, not yet promoted

Status: Accepted

`docs/ROADMAP.md` "Phase 41 — Events, Adaptive Learning, and Parent APIs"
covers `docs/android/android.md` Phases 16-18. The three split on a
different axis than Phase 39/40's "is there a real subject yet": here, all
three have a real subject (event-worthy facts, a working recommendation
engine, a working dashboard), but only one is worth building as a new
shared Lambda-backed query right now.

**Decision, part A — no generic event system.** `docs/android/android.md`
Phase 16's event vocabulary (`LESSON_COMPLETED`, `QUESTION_ANSWERED`, ...)
maps cleanly onto models this schema already has —
`docs/platform/EVENTS_ADAPTIVE_LEARNING_AND_PARENT_APIS.md` section 1
checks every example event type against this codebase and finds all but
two (`ACHIEVEMENT_EARNED`, which has no real equivalent since there is no
achievement system, and `SESSION_STARTED`/`SESSION_ENDED`, an app-usage
concept this product does not track) already recorded, more strongly
typed than a generic `payload: AWSJSON` would be, by exactly the models
already built for them. Building a parallel `Event` model would duplicate
data already recorded for no new capability; the one genuine gap
(`deviceId`/`source` tagging) is ADR-015's already-deferred
`DeviceRegistration`, not a reason to build a second system.

**Decision, part B — the Adaptive Adventure Director becomes a real,
shared, Lambda-backed query.** Unlike device registration or a content
manifest, `docs/android/android.md` Phase 17's
`getNextLearningActivity(childProfileId)` already had a complete answer in
this codebase: the Director (`src/features/director/`, Phase 28) — pure,
deterministic, already tested, just running only in the browser bundle.
`getNextLearningActivity` (a Lambda query)
now runs that same unchanged logic server-side, reusing ADR-012's
`ChildProfile.ownerSub` ownership check. This is meaningfully lower-risk
than `submitAdventureAnswer`: read-only, no session-state write to guard,
and a wrong ranking has no security consequence — the value is purely
avoiding two clients silently reimplementing, and diverging on, the same
recommendation algorithm. `src/routes/ChildDashboard.tsx` now calls it in
place of the old client-side `suggestNextAdventure`, which is deleted
along with `buildDirectorContext`/`listReachableAdventures`; the reachable-worlds
filter they used is extracted to a new, independently useful pure module,
`src/features/director/reachability.ts`.

**One real architectural fix fell out of this work, not just a Lambda.**
`src/features/mastery/summary.ts`'s `indexProgressBySkill` took its input
type from the impure `src/features/mastery/api.ts` (which imports the
browser data client and, transitively, `import.meta.glob`). A
Lambda's TypeScript program reaching that type — even only through a
type-only import — fails to typecheck, since the Lambda tsconfig has
no Vite ambient types. Rather than widen that tsconfig for every future
Lambda, `summary.ts` now declares its own minimal `SkillProgressLike`
structural type, fully decoupling this pure engine module from the impure
client module even at the type level — a small win independent of this
phase's Android motivation, and non-breaking for every existing caller.

**Decision, part C — parent APIs are audited, not promoted to a new
Lambda this phase.** `docs/platform/EVENTS_ADAPTIVE_LEARNING_AND_PARENT_APIS.md`
section 3 confirms the parent-dashboard assembly functions
(`weeklySummary.ts`, `masteryOverview.ts`, `adventureSupport.ts`,
`educatorReport.ts`) are already pure and already read only
owner-authorized models — both of Phase 18's acceptance criteria's
underlying requirements already hold. They are not promoted to a shared
query this phase: a dashboard query would need to read a meaningfully
larger set of tables than the Director's four, and this phase already
shipped one complete, tested, production-shaped example of the pattern.
Doing the one well was judged higher value than spreading the same effort
across a second, larger Lambda in the same pass — the same "pilot one
path" reasoning ADR-012 already applied to Phase 37's six write paths.

**What this ADR does not claim.** It does not claim `getNextLearningActivity`
is deploy-verified (the same recurring sandbox constraint, plus the
specific `Scan`-vs-`Query`/GSI-name uncertainty its own handler comment
documents), does not build a parent-dashboard query or a `DeviceRegistration`-backed
event system, and does not change any of the Director's actual ranking
rules — only where they run.

## ADR-017: Environment/config/contract-test infrastructure is documented, not created; provisioning a real environment is an explicit human decision

Status: Accepted

`docs/ROADMAP.md` "Phase 42 — Environments, Config, and Cross-Platform
Testing" covers `docs/android/android.md` Phases 19-21. Unlike every prior
phase in this backlog, this one is not a code-vs-design split — it is a
"do not take this action unilaterally" boundary. Creating a real
`staging`/`production` backend environment provisions real AWS
infrastructure (a second Cognito pool, AppSync API, set of DynamoDB
tables, S3 bucket) with real cost and access-control consequences. That is
an infrastructure action reserved for an explicit, human-authorized
decision under this project's own operating rules, not something a
documentation pass should do on a roadmap phase's authority alone.

**Decision, part A — environment separation is recorded, not built.**
`docs/platform/ENVIRONMENTS_CONFIG_AND_CONTRACT_TESTS.md` maps android.md's
development/staging/production vocabulary onto the backend's environments,
without creating any environment or deciding naming conventions, which are
deployment-topology decisions for whoever operates the real AWS account.

**Decision, part B — generated client configuration needs nothing new.**
The web client's configuration is generated, never hand-maintained, and an
Android project would obtain its own the same way against the same backend.
Nothing in this repository needs to change for this acceptance criterion to
hold once an Android project exists.

**Decision, part C — cross-platform contract tests are listed, not
written, and their underlying claim is largely already audited.** No
contract test can run without a second client to run it against. The
target test list recorded in
`docs/platform/ENVIRONMENTS_CONFIG_AND_CONTRACT_TESTS.md` section 3 is the
concrete backlog for whenever one exists. Its underlying structural claim
— a write through the shared data API is visible to any other authenticated
caller reading the same owner-scoped data — is not a new question:
`docs/platform/DEVICE_SYNC_AND_OFFLINE_SAFETY.md` (Phase 40, ADR-015)
already audited exactly this for cross-device sync and found it already
true by construction (no client-side caching anywhere). A future
Android/web contract-test suite exercises that same already-true property
against a genuinely different client for the first time; it does not
discover a new one.

**Why this phase looks different from Phases 36-41.** Every prior phase
in this backlog either designed a schema with nothing built, or built one
well-scoped, low-risk, reversible piece of application code (a Lambda, a
query). Phase 42's subject matter — cloud environments and billed
infrastructure — is not reversible the same way a Lambda deploy is, and
is explicitly out of this ADR's authority to create. Recording what
already exists and what a human would need to decide is the whole,
correctly-scoped deliverable here.

**What this ADR does not claim.** It does not create any AWS resource,
Git branch, or CI change, does not decide environment-to-branch naming
conventions, and does not write any contract test — all three require
either a second client or an explicit, separate human decision to
provision real infrastructure.

## ADR-018: Structured request logging ships for real; performance and the remaining server-authoritative write paths are audited, not built

Status: Accepted

`docs/ROADMAP.md` "Phase 43 — Observability, Performance, and Security
Hardening" covers `docs/android/android.md` Phases 22-24. Unlike Phase 42
(a single "do not act unilaterally" boundary) and unlike Phases 36-41
(each one build-vs-design split along a single axis), this phase's three
source phases are not the same kind of question, so they get three
different treatments rather than one blanket decision.

**Part A — observability ships as real code.** None of this backend's
three synchronous custom Lambda resolvers (`claimCoopSlot`,
`submitAdventureAnswer`, `getNextLearningActivity`) logged anything about
their own invocations before this phase — a slow or failed call left no
trace. The shared `requestLog.ts` module is new, small,
unit-tested, framework-free application code, the same size and risk
class as `claim-coop-slot`'s own `decideClaim` — a genuinely buildable
piece with no billed-infrastructure or second-client dependency, unlike
Phase 42's subject matter. It ships this phase. Full detail in
`docs/platform/OBSERVABILITY_PERFORMANCE_AND_SECURITY.md` section 1,
including which android.md-requested log fields (`deviceId`, `eventId`,
API version) have no real subject yet and are deliberately not stubbed
into the log shape until `DeviceRegistration`/`ContentManifest` (ADR-014,
ADR-015) exist to give them one.

**Part B — performance and cost review is an audit that changes
nothing.** Every `.list()` call in this codebase already returns only one
family's own rows under owner authorization, at a data volume (tens of
rows per child) where pagination has no real benefit yet — except the
admin directory's cross-family `.list()`, an already-tracked gap from
Phase 39, not a new finding. Every 3D asset in `public/models/` is a 4-16
KB hand-built placeholder Phase 34 will replace outright; sizing a
mobile-appropriate budget against placeholder geometry would produce a
number with no bearing on the real asset pipeline. Adding pagination or
query narrowing with no second client and no measured cost problem would
be designing for a hypothetical this product does not have yet (CLAUDE.md
section 13). Full detail in
`docs/platform/OBSERVABILITY_PERFORMANCE_AND_SECURITY.md` section 2.

**Part C — the remaining five server-authoritative write paths are
re-audited with exact citations, not migrated.** ADR-012 (Phase 37)
already scoped its own work down to one pilot (`submitAdventureAnswer`)
out of six flagged client-authoritative write paths, deliberately. This
phase confirms — with file:line citations for each write function and
client call site, not by assumption — that skill mastery
(`SkillProgress`), rewards (`ChildInventory`), quests
(`ChildQuestState`), NPC relationships (`ChildNpcState`), and discovery
(`ChildWorldState`) are still exactly as client-authoritative as ADR-012
described: server-enforced ownership, client-computed correctness. Table
in `docs/platform/OBSERVABILITY_PERFORMANCE_AND_SECURITY.md` section 3.
Migrating all five is real production code comparable in scope to Phase
37's own pilot — a multi-resolver undertaking this phase does not
attempt, both because ADR-012's original scoping decision stands
unchanged and because none of it could be verified against a live
DynamoDB table in this sandbox (no AWS credentials, the same recurring
constraint as every prior phase). The audit table itself is the concrete
spec for that follow-up.

**Why this phase looks different from every prior one in this range.**
Phases 36-41 each split cleanly into "build the small reversible piece,
design the rest." Phase 42 was a single infrastructure-authority
boundary. Phase 43 needed three separate treatments because its three
source phases differ in kind: observability had a genuinely small,
real, buildable gap; performance had no real gap at all at current scale;
security hardening had a real, already-known, already-scoped gap too
large to close in one more phase without reopening ADR-012's own scoping
decision.

**What this ADR does not claim.** It does not migrate any of the five
remaining write paths to a Lambda resolver, does not add pagination or
change any query, does not build a CloudWatch dashboard over the new
request-log lines, and does not add rate limiting anywhere in this
backend.

## ADR-019: The backend is Django + DRF on PostgreSQL, with Cognito for authentication

Status: **Accepted in part** (project owner, 2026-10-17). The architectural direction below
is approved. Operational, data, and security decisions are **not** accepted and stay gated
(see "Open gates"). Approval authorizes planning and the non-deploying implementation tasks
in `docs/DJANGO_MIGRATION_ROADMAP.md`. It does **not** authorize deleting or changing
deployed AWS resources, migrating production data, deploying, or retiring Phaser.

**Amended by ADR-020 (Accepted).** Sub-decisions 6 and 7 below are superseded; the target
shape in `docs/DJANGO_TARGET_ARCHITECTURE.md` now includes a first-class `game/` package.
Sub-decisions 1 to 5 and 8 to 11 are unchanged and remain Proposed. Accepting ADR-020 does not
accept any of them. (Status as of 2026-10-24: the table below is current; sub-decisions 1 to 5
are accepted as direction, and sub-decision 8 is accepted by the amendment that follows the
open gates.)

Evidence and analysis: `docs/DJANGO_MIGRATION_ASSESSMENT.md`,
`docs/CURRENT_AWS_RESOURCE_INVENTORY.md`, `docs/IAM_ROLE_AUDIT.md`. Target:
`docs/DJANGO_TARGET_ARCHITECTURE.md`. Sequence: `docs/DJANGO_MIGRATION_ROADMAP.md`.

**Context.** The product is growing into a platform (islands, quests, rewards, inventory,
progression, co-op, admin). Five of six gameplay write paths were client-authoritative
(`docs/platform/CURRENT_PLATFORM_AUDIT.md`). A relational, service-layer backend fits the
platform direction, and new content should be data rows, not infrastructure.

| # | Sub-decision | Status | Note |
|---|---|---|---|
| 1 | Django + Django REST Framework backend (`lai/`) | **Accepted** (direction) | Built incrementally |
| 2 | PostgreSQL as the relational store | **Accepted** (direction) | Schema and data migration remain gated |
| 3 | Cognito for authentication | **Accepted** (initially) | Django validates JWTs. Pool ownership and detach plan remain gated (gate G2) |
| 4 | S3 for binaries; metadata in PostgreSQL | **Accepted** (direction) | Child photos via presigned URLs; object migration remains gated |
| 5 | Retain React (React 19 + TypeScript) | **Accepted** | Moves to `react/` (LAI-0201) |
| 6 | ~~Retain Three.js and Phaser engines unchanged~~ | **Superseded by ADR-020** (Accepted) | Three.js is the only gameplay renderer; Phaser is retired after conversion |
| 7 | ~~Separate engine from platform concerns; `game/` extraction deferred~~ | **Superseded by ADR-020** (Accepted) | `game/` is a first-class package; the engine boundary is a requirement, not a deferral |
| 8 | Authoritative rules reimplemented in Python with shared golden vectors; content exported to versioned JSON | **Accepted** (owner, 2026-10-24) | Gate G4 resolved: Python is authoritative, no Node rules service; Django becomes the content authority with versioned JSON as the interchange. See "Amendment: sub-decision 8 and gate G4" below |
| 9 | Bedrock called from Django (boto3) | **Accepted** (owner, 2026-11-01; ADR-044) | Personas, limits, validation, fallbacks, audit preserved. Code only: live Bedrock (LAI-0705) and the client cutover (LAI-0706) stay gated |
| 10 | EC2 + Docker for development; ECS Fargate as production candidate | Proposed | No Kubernetes, microservices, queues |
| 11 | Django Channels + Redis only if a measured need appears | Proposed | Co-op needs only slot claims and low-rate state |

**Repository conventions.** FinWin-style layout (approved): `react/`, `lai/`, `game/`,
`infra/`, `ci/`, `deploy/`, `docs/`, `tasks/`, `tests/`. Directories are created only when a
task needs a file in them.

**Preserved by the migration.** Existing gameplay, educational rules, progression, and assets.
Existing content definitions stay where they are until migration into Django models is
separately authorized and verified.

**Authoritative hierarchy.** Island (themed world), then Adventure (playable experience), then
Quests, Challenges, Objectives, Rewards. New islands and adventures are data or configuration,
not new AWS infrastructure.

**Open gates (not accepted by this approval).**

| Gate | Unresolved item | Blocks |
|---|---|---|
| G1 | Does real family data exist in AWS, and in which account and region? (assessment Q1, Q2) | Phase 10 deploys, Phase 11 data migration, Phase 12 cutover |
| G2 | Cognito ownership and detach plan (LAI-0401 recorded in ADR-024; LAI-0405 remains) | LAI-0402 onward for production, LAI-1302 |
| G3 | Android direction (assessment Q3) | API shape decisions that serve Android |
| G4 | ~~Rules in Python with golden vectors versus a Node rules service (assessment Q4, sub-decision 8)~~ **Resolved 2026-10-24: Python, with golden vectors** (see the amendment below) | Nothing; formerly LAI-0302 and Phase 6 |
| G5 | Whether data loss on pre-pilot sandbox data is acceptable (assessment Q5) | Phase 11 scope |
| G6 | Security gates: tenant isolation harness passing, deny-by-default authorization reproduced in Django | Any Django endpoint serving child data |
| G7 | Every AWS-touching task (Phase 10 onward) | Explicit per-task approval, as marked APPROVAL |
| G9 | `ParentConsent` privacy design (LAI-0308). Consent is a legal and privacy matter, not a player-profile attribute; it must be designed and approved before the migrated platform handles live children's data (owner, 2026-10-17) | Phase 11 data migration, any production traffic with real family data |
| G8 | Privacy review of server-side logging, including exception messages and tracebacks, which can carry child or family data even though API clients never see them (owner, 2026-10-17). **Application-layer part done in LAI-0208 (ADR-025); the deployed part is open as G10** | Any production deployment |
| G10 | Deployed logging verification: web server and proxy access logs (a default access log records the full URL including the query string), load balancer and CDN logs, CloudWatch retention and access, the PostgreSQL server log (can record statements and the values in error DETAIL lines), any future monitoring vendor, and container stdout capture. Child ids appear in URL paths, so infrastructure logs are not free of identifiers by default (LAI-0210) | Any production deployment |

**Amendment: sub-decision 8 and gate G4 (project owner, 2026-10-24).** Accepted.

- *Rules.* Django/Python owns server-authoritative gameplay rules: answer validation, step
  transitions, hint levels, progression and mastery counters, reward resolution, quest
  progress, and the director's ranking. No Node rules service. The Three.js client and the
  React app may run the same deterministic logic for presentation, instant feedback, and
  local previews, but nothing they compute awards rewards or advances protected progression
  once the server path for that rule exists (Phase 6). Wherever one rule exists in both
  TypeScript and Python, shared golden vectors (`tests/golden/*.json`, LAI-0303) prove the
  two agree; a divergence fails CI.
- *Content.* Django is the authoritative content source. JSON is the versioned interchange
  contract the frontend and the engine consume, with an explicit schema version
  (`content/schema/content.schema.json`, `schemaVersion`), additive changes within a
  version, and a documented migration for a breaking one. React gains no independently
  editable content source.
- *Transition, so this does not contradict decisions still in force.* Until the Django
  catalog exists and a cutover task makes its admin the editing surface, the TypeScript
  content modules remain the authoring input: `npm run content:export` produces the JSON,
  and LAI-0304's `load_content` loads it. After that cutover the direction reverses
  (Django data is the source, JSON is exported from it). ADR-009 and ADR-013 still hold for
  what a content pack is; only where it lives moves. ADR-031's catalog overlay is the
  existing React-editable overlay; it gains no new content fields and is superseded when
  LAI-0801/LAI-0802 move catalog editing to Django. ADR-032's spatial manifests stay in
  source until a separate decision covers spatial content (recorded as LAI-0805).
- *Not decided here.* How a breaking schema version is migrated in stored data, and whether
  the client keeps a bundled content copy for offline play, are left to LAI-0304 and
  LAI-0503.

**Consequences if accepted.** Python enters the stack; a second implementation of the game
rules must be kept in lockstep by tests; fixed monthly infrastructure cost rises; Android
plans (ADR-010, `docs/android/android.md`) use the REST API.

**Open questions.** See `docs/DJANGO_MIGRATION_ASSESSMENT.md` section 16.


## ADR-020: Three.js is the exclusive gameplay renderer; Phaser is retired; `game/` is a first-class package

Status: **Accepted** (project owner, 2026-10-17). Independent of ADR-019: it is in effect
whether or not the Django migration is accepted.

Detail: `docs/THREEJS_ENGINE_CONVERSION.md` (inventory, conversion matrix, engine
architecture). Tasks: `docs/DJANGO_MIGRATION_ROADMAP.md` Phases 20 to 23.

**Context.** The repository runs two gameplay renderers: Phaser 4 for eight 2D worlds
(`LocationScene` and eight subclasses) and Three.js for Welcome Harbor, Pirate Builder Bay, a
sandbox, and Storykeeper Castle region data. ADR-008 already named Three.js the
next-generation renderer but left Phaser live and as the Sprouts fallback. The Phase 0
assessment then recommended preserving both and deferring `game/`. Maintaining two engines
duplicates interaction, input, and accessibility work and blocks one reusable adventure
platform.

**Decision.**

1. Every playable island and adventure runs on one Three.js engine. No other gameplay
   renderer is supported in the final architecture.
2. Phaser and all 2D gameplay rendering are retired after each world's replacement passes
   parity tests and visual validation, and the Sprouts gate. Existing 2D gameplay rules,
   educational objectives, progression, rewards, and content are reused; the renderer is
   replaced, not the game.
3. Scope of "gameplay": playable environments only. React menus, HUD overlays, dashboards,
   the card-based hub, the Canvas 2D companion portrait, and admin pages stay conventional
   2D UI.
4. The engine is extracted to a top-level `game/` package (reverses the Phase 0 deferral). It
   imports nothing from React, Django clients, or AWS SDKs. React consumes it through
   a defined interface and receives typed, semantic-ID events from it.
5. Islands and adventures are data (`WorldDefinition` plus catalog content). A new one needs no
   new renderer, route, or AWS infrastructure.
6. The engine continues to follow ADR-007 and ADR-008's layering: it never validates answers,
   awards progress, decides mastery, or calls AI.
7. Sprouts get a guided Three.js camera and control profile (conditionally approved by the
   owner); the ADR-008 playtest requirement stands. Until the Sprouts usability and gameplay
   parity gates pass, the card hub and the existing Phaser view remain Sprouts' primary route
   and block LAI-2304. Control profiles are configurations of one engine, never separate
   renderers: Sprouts (ages 3 to 4) tap-to-move with assisted camera, large targets, minimal
   reading; younger elementary simplified third-person or first-person; older children more
   conventional third-person or first-person movement and camera control.
8. Effective immediately: **no new Phaser features.** Bug fixes to existing Phaser worlds are
   allowed until they are deleted.

**Deferred.** Shared 3D multiplayer presence (owner: defer). Co-op today is shared adventure
state; shared presence conflicts with CLAUDE.md section 12 unless separately approved.

**Provisional performance targets (owner, 2026-10-17).** Desktop or laptop 60 FPS with
keyboard and mouse; modern tablet 30+ FPS with touch; modern smartphone 30+ FPS with touch.
These are planning targets, not measured figures and not release requirements until
representative devices, test scenes, and a measurement method are established (LAI-2002,
LAI-2105, LAI-2302).

**Castle Writing Room versus SC-9: decided.** Consolidated; see
`docs/THREEJS_ENGINE_CONVERSION.md` section 6.

**Alternatives considered.** Keep both engines (Phase 0 recommendation; rejected by the
owner). Render 2D worlds as textures inside Three.js (rejected: not genuine 3D play).
Convert everything in one step (rejected: each world must stay playable until verified).

**Consequences.** Large art and engineering effort for five worlds with no 3D counterpart;
Sprouts accessibility becomes a Three.js problem; `phaser` leaves `package.json`; ADR-008's
Phaser fallback clause and `docs/ROADMAP.md` Phase 33 wording (Phaser retired after the Bay
slice only) are widened; CLAUDE.md gains section 19.

## ADR-021: Django 6.1, DRF 3.18, and psycopg 3 for the backend skeleton

Status: **Accepted** (project owner, 2026-10-17). Implements sub-decisions 1 and 2 of ADR-019
(Accepted in part); it does not settle any ADR-019 open gate.

**Decision.** Exact pins, installed with `pip` into a venv (no other package manager):

| Package | Version | Why |
|---|---|---|
| Django | 6.1.2 | Latest stable release per djangoproject.com/download on 2026-10-17. Requires Python 3.12 or newer (classifiers 3.12 to 3.14), matching `.python-version` |
| djangorestframework | 3.18.3 | Latest; its metadata lists Django 5.2, 6.0, and 6.1 |
| psycopg[binary] | 3.3.6 | PostgreSQL driver (psycopg 3). Used by Django's `postgresql` backend |
| asgiref, sqlparse, psycopg-binary, typing_extensions | 3.12.1, 0.6.0, 3.3.6, 4.16.0 | Transitive pins for reproducible installs |

pytest-django 4.14.0 was added as a dev dependency. Ruff 0.17.0 and pytest 9.1.1 are unchanged.
Settings use the standard library only (no django-environ). No CORS, gunicorn, or JWT library
is added yet.

**Why 6.1 and not the 5.2 LTS.** The owner chose the latest stable release for a new
application. The ecosystem fits: DRF and psycopg already support it, so there was no
incompatibility to report. **Trade-off accepted knowingly:** per the Django download page,
5.2 LTS has extended support until April 2028, while 6.1 has mainstream support until April
2027 and extended support until December 2027. The project therefore commits to moving to a
newer supported Django release before December 2027, and to reading each release's notes
rather than skipping versions. This is an upgrade obligation, tracked as a risk, not a
blocker.

**Verified.** `pip check` clean; a fresh venv from `requirements-dev.txt` reproduces the same
`pip freeze`; `manage.py check`, `makemigrations --check`, and `migrate` run; 29 pytest tests
pass including a PostgreSQL 16 test.

**Deferred on purpose.** `django.contrib.auth`, contenttypes, sessions, and admin are not
installed, so no default user table exists before the users task (LAI-0301) chooses the user
model. `check --deploy` reports W003 (no CSRF middleware; the API is stateless and will use
bearer tokens, revisit in LAI-0402, see below) and W021 (HSTS preload not enabled; it commits a domain
permanently, decide when a domain exists).

**CSRF and W003, stated precisely (not resolved).** Stateless does not by itself mean CSRF-safe.
CSRF works because browsers attach cookies automatically to cross-site requests. A bearer token
that JavaScript reads from memory and sends in an `Authorization` header is not attached
automatically, so classic CSRF does not apply to it. The same API becomes CSRF-exposed if the
credential travels in a cookie (a session cookie, or a JWT stored in a cookie), because the
browser then sends it without the page's consent. W003 is therefore **acknowledged, not
resolved**. The condition under which omitting `CsrfViewMiddleware` is acceptable is: no
authentication credential is ever carried in a cookie. LAI-0402 (Cognito JWT authentication) must
state how the token is stored and sent, and if any cookie is used, enable CSRF protection
before merging. Until LAI-0402, no endpoint accepts a credential, so nothing is exposed. A
separate concern, token storage in the browser (XSS exposure), is also LAI-0402's to decide.

## ADR-022: `ParentAccount` is the Django user model; `ChildProfile` is a managed profile, not a login

Status: **Accepted** (project owner, 2026-10-17; implemented in LAI-0301). Implements ADR-019
sub-decisions 1 to 3 for identity. Settled before any migration was applied, because swapping
`AUTH_USER_MODEL` afterwards is hard.

**Three identities, kept apart.**
1. *Cognito identity*: proves who is signed in. Only the immutable `sub` claim is stored.
2. *Parent application identity*: `users.ParentAccount`, keyed by a UUID, with `cognito_sub`
   unique, non-blank, and immutable (enforced in `save()` and by a check constraint).
3. *Child player identity*: `users.ChildProfile`, owned by exactly one parent. A child has no
   email, password, Cognito identity, or Django login. Children never authenticate.
   *Amended by ADR-075 (accepted by the owner 2026-11-29):* a child may have their own
   parent-managed sign-in in a separate child Cognito pool, checked by Django on the server and
   mapped to the profile by `(issuer, sub)` in `ChildCredential`. The child is still not a Django
   user and never a `ParentAccount`.

**Option chosen: A, one model.** `ParentAccount` (an `AbstractBaseUser`) is the user model. Option B
(a user model plus a separate `ParentAccount` one-to-one) was rejected: it adds a table and a join
for no current benefit. Trade-off: an
administrator who is not a parent is still a `ParentAccount` row (with `is_staff`), so the name
reflects the main role. If administrators later need a separate model, that is a data migration,
not a user-model swap.

**What the model deliberately omits.** No email (mutable, personal, never an identity key); no
`PermissionsMixin`, so no `is_superuser` flag and no Django Group/Permission tables; no usable
password (the inherited column holds an unusable value; `create_user` and `create_superuser` raise).
`django.contrib.auth`, contenttypes, sessions and admin are not installed; there is no Django
`createsuperuser` path around Cognito. Administrative access will be mapped from the Cognito
`Admins` group in LAI-0404, which will install what it needs.

**Django admin: not enabled.** Enabling it now would give staff an unscoped view of child records.
*Amended 2026-10-25 (ADR-034):* Django Admin is enabled for staff with local passwords;
`ParentAccount` gains `is_superuser` and `admin_username`, and child records stay unregistered.
The React admin remains the customer-facing admin surface.

**Households: not introduced.** One parent account owns its children. A multi-adult household
(as in FinWin) is a different concept and is not required by the current schema or roadmap.

**Ownership model.** Every read of child data goes through a parent: `ChildProfile.objects.owned_by`
and `apps/users/services.py`. A missing id and another parent's id raise the same error
(`ChildProfileNotFound`), so ids cannot be probed. Model `__str__`/`__repr__` use ids only so logs
and exception messages built from a model carry no nickname. These guarantees are model and
service level; authenticated API authorization tests are recorded for LAI-0402 and the endpoint
tasks (LAI-0502 onward) and must be written there.

**Deletion.** Current behaviour (read from `react/src/features/child-profile/deletion.ts`) is a hard
delete, orchestrated by the client: every child-scoped row, the profile photo in S3, the child, then
for account deletion the parent row and the Cognito user. There is no soft delete, retention window,
or async deletion. Django mirrors this with `ChildProfile.parent` as `PROTECT`: a parent cannot be
deleted while children exist, so a photo in S3 or child data can never be orphaned by an accidental
cascade. The deletion service (LAI-0602) deletes children explicitly; rows that belong to a child
will `CASCADE` from the child. The `active` flag is a deactivation, not deletion.

**Three-profile cap.** Enforced in `create_child_profile` under a row lock on the parent, counting
every profile, active or not, as the current app does. The roadmap text said "active"; the code
counts all, and the code was preserved. No database constraint can express the cap.

**Not in this task (deviation from the roadmap text).** `CompanionProfile` and
`ParentConsent` (documented in `docs/DATA_MODEL.md` but never implemented) were left out:
neither is identity, and consent needs a privacy design rather than a copy. Tracked as LAI-0307
and LAI-0308.

**Known risks.** Rows in the retained legacy DynamoDB tables from the retired backend may violate constraints that the new database enforces
(session minutes outside the band's range, nicknames over 30 characters, a `displayName` over 80
characters, which is often the parent's email, i.e. personal data). The import (LAI-1102) must
report and resolve these, not silently truncate. The assumption that legacy ids are UUID strings
is unverified until LAI-1101.

## ADR-024: Cognito remains the authentication authority; Django validates bearer access tokens

Status: **Accepted in part** (project owner, 2026-10-17; gates A2 to A5 decided 2026-10-18).
Gates A1 and A6 remain open and must not be treated as approved. Accepted items 1 and 2 were
amended by ADR-038 for local development (`AUTH_PROVIDER=django`); ADR-040 withdrew that amendment
on 2026-10-31, so every environment, local development included, runs exactly this decision. Section "Owner decisions of
2026-10-18" below supersedes the matching *Recommended* text and the A2 to A5 rows.

### Evidence: how authentication works today

| Question | Finding | Source |
|---|---|---|
| Provider and sign-in | Cognito user pool, email as username, SRP password flow, public SPA app client (no client secret), OAuth code flow enabled | the user pool definition in source at the time; synthesized template (a local sandbox, not a deployed pool) |
| Where tokens live | `localStorage` (access, ID, and refresh tokens plus clock drift), with an in-memory fallback if storage is unavailable. The app never calls `setKeyValueStorage`, so the library default applies. No cookies, no `sessionStorage` | the browser auth library's default storage and token provider at the time (v6.20.0); no override in `react/src` |
| JavaScript-readable | Yes, all three tokens, persistently | same |
| Reload / browser restart | Session survives both. Tokens are refreshed by the SDK automatically | library behaviour |
| Refresh token lifetime | Not set in repo configuration, so the Cognito default applies (30 days). Access and ID tokens default to 60 minutes. **Deployed values unverified** (gate G1) | synthesized template has no validity settings |
| Sign-out | `signOut()` without `global`: revokes this device's refresh token at Cognito when revocable, then clears local tokens. Other devices keep working. No global sign-out is used | `signOut.ts` in the SDK; `AuthContext.tsx` |
| Which token reaches the API | The **access token** (not the ID token) | the browser API client's request authorization at the time |
| Admin check | Server side: `Admins` group rules on read-only data. Client side: `AuthContext` reads `cognito:groups` from the **ID token** and `RequireAdmin` hides routes. That client check is a UI convenience only | the data schema at the time, `AuthContext.tsx`, `RequireAdmin.tsx` |
| Who can sign up | Open email sign-up (there is a sign-up form) | `SignUpForm.tsx` |

Compatibility: Django can use exactly what the browser already sends. The browser session holds the
access token; React attaches it as `Authorization: Bearer`. Nothing in the current login or refresh
flow has to change for the header transport.

### Accepted

1. Cognito stays the authentication authority; no second password system, no Django sessions, no
   Django password authentication.
2. API credential: the Cognito **access token** in `Authorization: Bearer <token>`. Never from a
   query string. Never an ID token. No cookie-based API credential. Any proposal to use cookies
   needs a new security decision covering CSRF, cookie scope, SameSite, HttpOnly, Secure, session
   lifecycle, and deployment topology.
3. Verification of every token (LAI-0402): signature against the pool's JWKS using only the
   expected algorithm (RS256; never `none` or an HMAC algorithm); `iss` equals the configured
   pool; `exp` and, when present, `nbf`; `token_use == "access"`; `client_id` in the configured
   allow-list (access tokens carry `client_id`, not `aud`; ID tokens carry `aud`); a known `kid`.
   A token from another pool or app client, or malformed, expired, wrongly signed, or unsigned,
   is rejected. JWKS caching is bounded, supports key rotation, and never trusts an unknown key.
   No network call to AWS in unit tests (locally generated RSA keys).
4. Identity: the immutable Cognito `sub` maps to `ParentAccount.cognito_sub`. Never email or
   display name.
5. Child access: always through the authenticated parent (ADR-022). A client-supplied child UUID
   is never sufficient. Another parent's id is indistinguishable from a missing one.
6. Administrative authority is decided on the server from verified claims, never from frontend
   route visibility. A `ParentAccount` is not an administrator by default.
7. Error semantics, inside the LAI-0205 envelope: missing, invalid, or expired credentials are 401
   with `WWW-Authenticate: Bearer`; valid credentials without permission are 403. No token,
   claim, or account detail in a response or a log.
8. `localStorage`/`sessionStorage` token exposure is a known XSS risk (OWASP); see gate A1.
   Existing login and refresh behaviour must not be broken without an approved migration plan.
9. Cognito resources (pool, app client, groups, users) must survive the migration (gate G2).

### Recommended (superseded by the 2026-10-18 decisions below where they overlap)

- **JWT library:** PyJWT with the `crypto` extra (`PyJWT[crypto]`, latest 2.15.1 on 2026-10-17),
  the same library FinWin uses. Exact pins for it and `cryptography` would be added in LAI-0402
  with a note here. **A dependency approval is required** (LAI-0401's roadmap criterion).
- **Parameters:** clock-skew leeway 30 s; JWKS cached for 3,600 s; on an unknown `kid` refetch at
  most once per 60 s, and otherwise reject (so a forged `kid` cannot trigger a fetch per request);
  allow-list of client ids in a setting (initially the existing web client). **No new
  "Django-facing" app client**: the browser client already issues the tokens, and creating a client
  changes the deployed pool (needs approval and belongs to a deployment task).
- **Scopes:** tokens from SRP sign-in carry only `aws.cognito.signin.user.admin`; no custom
  resource server or scopes exist. Do not require OAuth scopes until a resource server is
  designed.

### Open gates (decisions the evidence does not settle)

| Gate | Question | Recommendation | Blocks |
|---|---|---|---|
| A1 | **Browser token persistence.** The current store is persistent and JS-readable, including a 30-day refresh token. Options: (a) keep as is; (b) keep, plus strict CSP, no inline script, dependency review, and a shorter refresh-token lifetime (a pool change); (c) memory-only tokens (loses the session on every reload, which breaks tablet use); (d) backend-for-frontend with the refresh token in an HttpOnly cookie held by Django (needs the cookie decision in item 2) | (a) until cutover so nothing breaks, with (b) as the minimum hardening before real family data reaches Django, and (d) evaluated against the children's-data risk before LAI-1203. Do not copy tokens into app state or any other storage of our own | Production cutover (LAI-1203), not LAI-0402 |
| A2 | **Onboarding.** A valid Cognito user with no `ParentAccount`: auto-provision, or require explicit onboarding? | Explicit but cheap: reads never write. An idempotent `POST /api/v1/me/` provisions (the unique `cognito_sub` plus `get_or_create` handle retries and races); until then protected endpoints return 403 `account_not_provisioned`. Display name is not in the access token, so it starts blank | LAI-0402 |
| A3 | **Revocation latency.** A verified JWT stays valid until `exp` even after sign-out or refresh-token revocation, because local verification cannot see revocation | Accept up to the access-token lifetime (default 60 min, unverified) for ordinary reads. For high-risk actions (child or account deletion, consent changes, any admin action) re-check with Cognito `GetUser` on the presented token and require recent `auth_time`. Consider a shorter access-token lifetime (pool change, needs approval) | LAI-0402 design, LAI-0602 |
| A4 | **Admin design** | Admin is derived per request from the `cognito:groups` claim of the verified access token (contains `Admins`); no stored flag, so removing the group takes effect at the next token (at most the token lifetime). Read-only first. A separate admin code path (not the parent-scoped one) with an audit record for every access to a child's data: admin sub, action, target id, request id, never child content. `ParentAccount.is_staff` stays unused; Django admin stays off until LAI-0404 | LAI-0404 |
| A5 | **Dependency and parameter approval** for the Recommended list above | Approve or amend | LAI-0402 |
| A6 | **Cognito ownership and deployed settings** (existing gate G1/G2): token validities, `EnableTokenRevocation`, deletion protection, whether a production pool with real users exists | Read-only evidence (LAI-0103), then the runbook (LAI-0405) | Any production use |

Consequence of the user model (ADR-022): there is no Django superuser or permission table, so
Django's built-in permission checks and admin cannot be used as they are. Authorization is
application-level: ownership scoping for parents, claim-based checks for administrators.

### Privacy and logging requirements (feed LAI-0208, gate G8)

Never log an access, ID, or refresh token, or a full or partial JWT. Never log arbitrary claims
(`sub` only when an audit need is documented; otherwise the local UUID). Authentication failures
return the same 401 body for every cause (malformed, expired, wrong pool, wrong client, bad
signature), with a coarse internal reason code in logs, so a caller cannot probe which part failed
or whether an account exists. Child personal data must not appear in exception messages or
tracebacks. JWKS fetch failures fail closed (reject the token, 401 or 503 per policy), log without
the token, and never fall back to unverified decoding. Administrative actions need an audit log
(A4). The LAI-0205 request-id and access-log policy already excludes headers, so `Authorization`
is not logged today.

### Cognito resource ownership

Before any stack that holds the pool is deleted, the pool, its
app client, the `Admins` group, and all users must be detached or retained so that user ids (`sub`
values, which are what `ParentAccount` is keyed on), the pool id, and client ids stay unchanged;
otherwise every parent mapping breaks. No stack deletion is authorized by this ADR. The procedure
is LAI-0405 (human-reviewed) and the detach in LAI-1302; production existence is gate G1.

### Owner decisions of 2026-10-18 (gates A2 to A5)

**A2, onboarding: approved.** `POST /api/v1/me/` provisions a `ParentAccount` explicitly, using only
the verified Cognito `sub`. It is idempotent (an existing account is returned, never changed),
safe under concurrent requests (the unique `cognito_sub`), and the only place an account is created.
GET requests never create accounts. Until provisioned, account-dependent endpoints return
`403 account_not_provisioned`. Provisioning creates no child profiles and grants no privileges.

**A3, revocation: conditionally approved.** For ordinary operations a locally verified access token
is valid until it expires. Local verification (signature, `exp`, `auth_time`) does **not** show that
a session or token has not been revoked, and `auth_time` alone is never treated as proof of
non-revocation. Account deletion, consent changes, and privileged administrative mutations require
recent authentication plus a revocation-aware check, must fail closed if that check cannot run,
and **must not be exposed** until that mechanism is separately specified, implemented, and tested
(tracked as LAI-0209). LAI-0402 therefore ships a permission class, `SensitiveActionBlocked`, that
denies every request; any such endpoint must declare it until LAI-0209 replaces it.
*Specified and implemented 2026-11-01 (LAI-0209, ADR-043, proposed):* child deletion and the
asset administrator's mutations use `RequiresRecentAuthentication`; `SensitiveActionBlocked`
remains for sensitive actions whose own specification is not done (account deletion, consent).

**A4, administration: approved.** Administrative authority is derived on every relevant request
from the `cognito:groups` claim of a cryptographically verified access token. No Django superuser
or unrestricted permission is granted. Implementation is LAI-0404; LAI-0402 only carries the
verified groups on the request.
*Amended 2026-10-25 (ADR-034), for Django Admin only:* Django Admin uses local staff and superuser
accounts signed in with a Django password, not the `Admins` claim. API authorization is unchanged.

**A5, JWT verification: approved.** PyJWT 2.15.1 with the `crypto` extra; RS256 only; 30 s leeway;
JWKS cached for 3,600 s; at most one refresh attempt per 60 s **including after failures**; 5 s
network timeout; explicit issuer and client-id allow-list; `token_use == "access"`, `sub`, `exp`,
and `nbf` (when present) validated; ID tokens rejected; unverified claims never trusted; no new
Cognito app client. PyJWT's `PyJWKClient` refetches the key set on every unknown `kid` with no
cooldown, so it does not meet the refresh policy; LAI-0402 uses a small bounded wrapper
(`apps/users/jwks.py`) with tests. Choices made by LAI-0402 inside this approval: a JWKS outage
returns `503` `authentication_unavailable` (not 401, so clients do not sign users out during an
outage); an expired cache that cannot be refreshed fails closed; responses larger than 64 KiB or
key sets over 20 keys are rejected.

**Still open.** A1 (browser session persistence): `localStorage` behaviour stays during development,
LAI-0402 does not touch token storage, and production cutover is blocked until a browser-session
security decision is made. A6 (deployed Cognito settings) requires read-only AWS inspection; no
Cognito resource may be deleted, replaced, or reconfigured.

## ADR-025: Exceptions are logged as type and location, never as message

Status: **Accepted** (implemented in LAI-0208; the owner required a privacy review of server-side logging
before more APIs handle children's data).

**Finding.** The API already returned fixed error messages, but the server wrote the opposite: an
unexpected exception was logged by Django with a full traceback, including the exception message, and
with the raw request path. Reproduced before the fix: a synthetic nickname, parent email, and interest
interpolated into an exception message all appeared in the log. Database errors are worse, because
PostgreSQL quotes the offending values (`Key (cognito_sub)=(...) already exists`). Django's default
`django` logger also carries a handler that emails full request reports to `ADMINS`.

**Decision.**
1. Exceptions are rendered as the exception type and `file:line in function` for the whole cause and
   context chain. No message, no source line, no local variables (`apps/core/privacy.py`). This applies to
   every logger, including application code calling `logger.exception()`.
2. Django's request-failure line uses the matched route pattern, never the raw path; the request object is
   removed from every record; `django.security.*` details are withheld (they echo header values).
3. The `django` logger has no handlers of its own, `ADMINS` and `MANAGERS` are empty, the SQL logger cannot
   run at DEBUG, `django.server` is discarded, and the root level cannot be set below INFO.
4. Django debug pages and error reports hide all local variables and all cookie values; the token
   verification functions are also marked `@sensitive_variables`.
5. Raw tracebacks are possible only with `LAI_LOG_RAW_EXCEPTIONS=1` under **local** settings. Production and
   test settings force it off regardless of the environment.
6. Logged HTTP methods outside the standard set appear as `OTHER`.

**Trade-off.** Diagnosis is harder: a developer sees where and what kind, not why. That is deliberate. When a
message is needed, reproduce locally with synthetic data and the raw opt-in.

**What this does not cover** is listed under "Logging and privacy" in `docs/ARCHITECTURE.md` and in gate G10.


## Renumbering map (post-merge reconciliation, 2026-10-24)

Two lines of work both used ADR-019 to ADR-022. The Django migration decisions keep their numbers. The Storykeeper Castle, Wonderwild and Clockwork decisions were renumbered. They are different decisions, so none was consolidated.

**Integration of `origin/main` (done locally, merge of `eab0817`).** `origin/main` already contained the Storykeeper Castle line under its original ADR-019 to ADR-022 with identical text and added ADR-023 to ADR-026. It had none of the Django ADRs. The table below is the mapping applied when it was merged. References that arrived from main's side were remapped line by line (a line counted as main's only if it is absent from the Django branch and present on main), never by global replacement. Main's ADR-019 to ADR-022 blocks were already present here as ADR-027 to ADR-030, so they were not added twice.

| `origin/main` id | Meaning | Integrated id |
|---|---|---|
| ADR-019 | Story chapter in a 3D region | ADR-027 |
| ADR-020 | Where the castle's art comes from | ADR-028 |
| ADR-021 | Phaser 2D views phased out | ADR-029 |
| ADR-022 | Uploaded models in S3 | ADR-030 |
| ADR-023 | Admin section Tailwind and shadcn/ui | ADR-023 (unchanged) |
| ADR-024 | Islands and Adventures admin catalog | ADR-031 |
| ADR-025 | Serializable location manifest | ADR-032 |
| ADR-026 | Multiplayer room server | ADR-026 (unchanged) |

Any later merge from a branch that still uses the old main numbers needs the same remap. `npm run adr:check` cannot detect a number that resolves to the wrong decision.

| Old (incoming line) | New | Title |
|---|---|---|
| ADR-019 | ADR-027 | A story chapter may be played inside a 3D region |
| ADR-020 | ADR-028 | Where the castle's art comes from |
| ADR-021 | ADR-029 | Phaser 2D views are phased out; new regions are authored in Three.js only |
| ADR-022 | ADR-030 | Uploaded models live in S3 behind Admins-only Asset records |

## ADR-027: A story chapter may be played inside a 3D region; the Story Engine keeps sole ownership of progress

> Renumbered in the post-merge reconciliation (was ADR-019 on the Storykeeper Castle line; the incoming Storykeeper Castle / Wonderwild / Clockwork line collided with the Django migration ADR-019 to ADR-022). Text and status are unchanged.

Status: Accepted

`docs/STORYKEEPER_CASTLE_3D_STORYBOARD.md`'s age-band table gives Explorers
"beats 1 to 13" in the first-person castle. Beats 9 to 11 are
`THE_CASTLES_SECRET_DOOR`, an Explorer-only `StoryDefinition`. So the
storyboard assumes an arc currently played from `StoryPage` can also be
played from inside a world view - and nothing in this log has ever said so.
SC-8 built beat 9's evidence (the door, the nine carved stars, the three
clues) and stopped at that assumption; SC-9 cannot stop there, because its
beat *is* the interaction rather than a number typed on a card.

**The decision has three parts, and only the first is a product call.**

### Part A - an arc may have a second place it is played, and only one place it is recorded

A story chapter may be played from a 3D region as well as from `StoryPage`.
This is a second *entry point*, not a second copy: the child is playing the
same `ChildStoryProgress` row either way, and may leave the castle
mid-chapter and finish it from the Adventure Library, or the reverse.

Rejected alternative: running `secret-door-chapter-1-three-clues` in the
castle as a standalone adventure, the way `the-storykeepers-tale` runs
there. It is the cheap option and it is wrong - that adventure is an
`ADVENTURE` scene inside a story, so a standalone session would advance no
chapter, fire no `completionWorldChange`, and leave the child to play the
same chapter again in the library afterwards. An arc with two entry points
is a product decision; an arc with two *records* is a bug.

### Part B - the Story Engine keeps ownership; the region borrows a renderer

`useStoryProgress` continues to be the only thing that starts, advances, or
completes a `ChildStoryProgress`. A world view that hosts a chapter calls it
exactly as `StoryPage` does, and gains no new authority over story state.

This preserves the layering `docs/ARCHITECTURE.md` sets out and ADR-008
restates: World Engine code renders, World/Story State decides. A region
that could advance a chapter on its own would be the same category of
mistake as a region that wrote `ChildWorldState` directly.

### Part C - `StoryChapterRunner` gains a seam for rendering an ADVENTURE scene

`StoryChapterRunner` renders `ADVENTURE` scenes by embedding
`AdventureRunner`, which owns its `useAdventureSession` internally. That is
the whole obstacle: SC-4's method for making the castle drive a learning
step is that **the view holds the session**, so both the room and the card
submit through one `submitAnswer` and cannot drift. A component that owns
its own session privately cannot be driven by a room.

So `StoryChapterRunner` takes an optional renderer for its `ADVENTURE`
scenes, defaulting to today's `AdventureRunner`. A region supplies one that
holds the session itself and renders `AdventureStepCard` - the component
SC-4 already extracted from `AdventureRunner` for exactly this purpose. No
existing caller changes, `AdventureRunner` is untouched, and the castle gets
the same "one session, two ways in" shape it already has for the tale.

One attempt is still one `AdventureSession`: the seam changes who renders
the scene, never how many sessions exist for it.

**What this explicitly does not license.** The seam is for *rendering*. It
carries no ability to advance a chapter, skip a scene, complete a scene or
chapter, grade an answer, or create or duplicate story progress; every one
of those stays with the Story and Adventure Engines. Nor does it license a
region-specific replacement for the Story Engine - there is no
`CastleStoryRunner`, `ForestStoryRunner` or `ThreeJsStoryRunner`.
`StoryChapterRunner` remains canonical. A region that wanted any of this
would need its own ADR.

### Canonical progress identity

The rule the three parts above are all instances of:

> **Entry point is presentation metadata, never progression identity.**
> `ChildStoryProgress`, chapter state, adventure sessions, completion state
> and the resulting world changes are keyed to the underlying
> story/chapter/adventure identity, and are never duplicated or namespaced
> by the route the child entered from - `StoryPage`, a castle, an NPC, a
> quest, a discovery, or any other world interaction.

So there is never a `castle-secret-door-progress` beside a
`library-secret-door-progress`. There is progress for
`THE_CASTLES_SECRET_DOOR`, and that is all there is. A child may start in
the castle, walk out mid-chapter, open the Adventure Library and carry on
from the same row - and the reverse.

The Adventure Library is the persistent, location-independent way to find
and resume a story. The 3D world offers contextual ways to discover and play
the same one. **Stories belong to the Story Engine, not to their entry
point.**

### Age-band eligibility is the Story Engine's, not the region's

A 3D region enforces the same story eligibility `StoryPage` does, by reusing
that logic rather than restating it. Reaching a Three.js object must never
be a way around a band gate: `THE_CASTLES_SECRET_DOOR` is Explorer-only from
the Adventure Library, so it is Explorer-only from the castle.

### A 3D entry point is authored, never automatic

Accepting this does not put every story into the 3D world. An entry point
stays an authored `WorldInteraction`, and content decides where a story can
be found - `THE_CASTLES_SECRET_DOOR` in the Adventure Library and Storykeeper
Castle, plausibly from a relevant NPC, and nowhere else unless someone
authors it there.

### Consequences

- SC-9 becomes buildable, and so does SC-8's unbuilt half.
- **Cross-entry resume tests are required before SC-9 is complete.** Both
  directions - start in the library and resume in the castle, start in the
  castle and resume in the library - asserting that switching entry points
  produces no duplicate `ChildStoryProgress`, no duplicate `AdventureSession`
  for one attempt, no duplicate completion or `completionWorldChange`, no
  lost progress, and no replay of a finished scene.
- Two entry points to one arc need a resume story that holds up in both
  directions. `useStoryChapterRunner` already skips an `ADVENTURE` scene
  whose session is finished, which is the hard half; what is untested is a
  child crossing between routes mid-chapter, and that is worth a test before
  SC-9 rather than after.
- `StoryPage` and the castle will both be able to start the arc, so the
  castle needs the same Explorer-band gate `StoryPage` applies, or a
  Pathfinder walks into a chapter authored for a band above them.
- Nothing here says the castle *should* offer the arc, only that it may. The
  entry point is still an authored `WorldInteraction` and can be added or
  withheld per region.


## ADR-028: Where the castle's art comes from

> Renumbered in the post-merge reconciliation (was ADR-020; the incoming Storykeeper Castle / Wonderwild / Clockwork line collided with the Django migration ADR-019 to ADR-022). Text and status are unchanged.

Status: Accepted (owner, 2026-11-03). The "Recommended decision, 2026-11-02" section near the end of
this ADR is the decision. The earlier "Proposed decision" (vertex colours first, then CC0 scenery,
wholesale replacement deferred) is the history it refines, not a competing choice

`docs/regions/storykeeper_castle.md` asks for "stylized fantasy, low-poly to
moderate-poly, warm and colorful, exaggerated silhouettes, slightly magical,
Roblox / Prodigy / animated-adventure feeling." Every asset this project has
is generated from primitives by `scripts/generate-world-assets.ts`, and
**none of the 108 has a texture, a UV accessor, or an image reference**. The
pack averages 2.6 meshes per asset; Keeper Quill is five untextured boxes.
That is a legible grey-box, which is what the generator's own header says it
is, and it does not meet that art direction at any level of polish.

ADR-nothing covers this today. The nearest thing is a decision recorded in
prose in `docs/STORYKEEPER_CASTLE_3D_ROADMAP.md` on 2026-08-28
("Third-party asset kits - not yet"), which deferred the question and set
its own revisit trigger: "when to revisit: after SC-6, and for scenery
only." SC-6 through SC-10 have shipped, so the trigger has fired. This ADR
exists to settle the question that deferral left open, because it blocks
every other phase of the upgrade roadmap - a Castle Director, ambient
events and a Trophy Room rendered in untextured boxes produce a more
sophisticated grey-box.

### Three measurements that reframe the question

**1. Scenery-only import addresses about a quarter of the castle.** Of the
60 castle assets in `assets/manifest.ts`, roughly **44 are gameplay-bearing
and 16 are scenery**. Gameplay-bearing means the geometry *is* the rule: 22
assets are state-variant pairs that must share exact vertices (`hearth` /
`hearth-lit`, `carving-worn` / `carving-worn-revealed`, `secret-door` /
`secret-door-ajar`, three portraits and three window views with their lit
twins); the three rods are graded by *length*; the nine stars are counted;
six clue and story-plate assets are named directly in
`castleChoiceBindings.ts`; the six easel canvases are the cross-product of
the child's two choices.

The importable 16 are `archway`, `binding-table`, `carpet`, `ceiling-tile`,
`costume-rack`, `cushion`, `ground-tile-stone`, `lectern`, `portrait-frame`,
`reading-table`, `rod-rack`, `round-window`, `tapestry`, `wall-stone`,
`window-frame`, `writing-desk`.

So the 2026-08-28 deferral's own proposed remedy - import scenery, keep
gameplay geometry generated - **cannot solve the problem the upgrade
roadmap poses.** Swap all 16 and roughly three quarters of what a child
looks at is still untextured primitives, including every object they are
asked to interact with. This is the finding that makes the old framing
insufficient rather than merely dated.

**2. Visual swaps are already safe, by an existing decision.** Collision is
deliberately decoupled from the visual mesh: authored `RectZone` data
becomes a `Box3` collider via `sceneKit.ts`'s `toBox3`, and a kit piece's
bounding box is never read to derive collision
(`docs/THREE_WORLD_ASSET_CONVENTIONS.md`, "Collider proxy" - "a swapped-in
prettier wall mesh later does not silently change where the child can
walk"). Interaction targets resolve through the loaded scene root or a named
part, with a documented `InteractionAnchor` escape hatch for awkward
silhouettes. `manifest.ts` resolves every asset by id, so no component holds
a URL.

This is the good news, and it was earned: **the pipeline was built so the
art can be replaced without touching game logic.** Whatever this ADR
decides, it is a change to asset production, not to the engine.

**3. The texture test path is the shared prerequisite, not an
implementation detail.** `assetLoader.test.ts` runs real
`GLTFLoader.load()` calls inside jsdom against real checked-in files, via a
narrow `/models/*.gltf` fetch polyfill in `src/test/setup.ts`. That works
**only** because no asset has an image: there is no `HTMLImageElement` and
no `ImageBitmap` in that environment. The first textured file to land
silently removes the pack's only integration-level proof that its output is
loadable, and nothing replaces it.

Every option below except A needs that path built first.

### The options

**A. Change nothing.** Keep generating untextured primitives. Costs
nothing, keeps every current property, and fails the upgrade roadmap's
section 4 outright. Recorded only to be rejected: it is the status quo, and
the status quo is why the castle cannot be shown to a child.

**B. Import third-party CC0 scenery.** Kenney, Quaternius, the CC0 half of
Poly Pizza. Needs scale normalisation to 1 unit = 1 metre, re-pivoting to
ground-pivot (most packs are centre-pivoted), a licence ledger surfaced
where a parent can find it, and the texture test path. **Reaches 16 of 60
castle assets.** Cheap per asset, bounded, and by measurement 1 it is not
sufficient on its own.

**C. Give the generated pipeline a real material story.** Extend
`gltfAssembler.ts` so generated assets can carry either textures (UV
accessors plus embedded images) or, at lower risk, `COLOR_0` vertex colours
and richer per-part materials. Reaches **all 60** castle assets and every
other asset on the island, keeps identical vertices for state-variant pairs,
keeps exact geometry for graded puzzles, and keeps everything bespoke and
licence-clean. The vertex-colour variant has a real advantage worth
weighing: it adds visual richness **without** an image reference, so the
jsdom test strategy survives untouched and prerequisite 3 does not arise.

**D. Replace the art wholesale**, including gameplay geometry, from a kit or
a commissioned artist. Highest ceiling and the only option that plausibly
reaches "Roblox / Prodigy feeling" outright. Also the most expensive, and it
breaks the identical-vertex property that ten phases of state-variant swaps
depend on, so every one of the 22 pairs would need re-authoring and
re-verifying.

### Proposed decision

**C first, then B for the 16, with D deferred to a product and budget
decision that is not this ADR's to make.**

1. **Build the material story in the generator (C)**, starting with the
   vertex-colour variant because it lifts all 60 assets while leaving the
   test strategy intact. Only escalate to real textures if vertex colours
   demonstrably fall short, and if so, build the texture test path as its
   own change before the first textured file is checked in.
2. **Then import CC0 scenery for the 16 (B)** if it still looks worth it,
   and prove the manifest swap is a one-line change with no game-logic edit
   - which is the upgrade roadmap's own Phase 1 exit criterion and
   something the current registry was designed for.
3. **Re-cost the upgrade roadmap against one finished room** before
   building any of its systems.

**The honest limit of this recommendation: C is necessary but probably not
sufficient.** Textured or vertex-coloured 2.6-mesh box assemblies are better
boxes. Geometry density and actual art direction need a person, and there is
no artist in this environment - which is the generator's own stated premise.
So this ADR settles the *architecture* question (where art enters the
pipeline, and what has to be true before it can) and explicitly does not
settle the *sourcing* question (whether to commission art, buy a
higher-fidelity pack, or accept a stylised generated look as the product's
identity). That is a budget and product call. It should be made knowing
that the pipeline is now ready to receive art from any of those sources
without a game-logic change.

### What this does not license

- **No gameplay-bearing asset is imported.** The 44 stay generated. A door
  with no handle, a shelf slot empty until `FIRST_STORY_TOLD`, three rods
  whose lengths are the graded answer, and nine stars in rows of five and
  four are not purchasable, because the geometry is the puzzle. This half
  of the 2026-08-28 decision is restated, not dropped.
- **No state-variant pair is split across sources.** Both halves of a pair
  come from the same producer, or the construction-time swap visibly pops.
- **No CC-BY asset without an attribution surface a parent can reach**, and
  no marketplace asset whose terms exclude redistribution inside an app
  bundle. Prefer CC0.
- **No change to collision, interaction, or binding authoring.** If an
  import appears to need one, that is the signal to stop and write a
  separate ADR, not to relax the boundary.
- **No AI-generated imagery or textures.** Out of scope in both castle
  roadmaps and unchanged here.

### Consequences

- `docs/THREE_WORLD_ASSET_CONVENTIONS.md`'s "Texture-free, by design"
  section is superseded on acceptance and needs rewriting, along with a new
  section on whichever material path is chosen.
- An asset licence ledger becomes owed the moment any third-party file
  lands, and needs a parent-reachable attribution surface, which is a UI
  change and not only a docs one.
- `assetLoader.test.ts` and `src/test/setup.ts` are the blast radius for the
  texture variant. Under the vertex-colour variant they are untouched,
  which is most of that variant's argument.
- SC-11's profiling pass becomes more urgent, not less: richer materials on
  the Great Library, already the densest room on the island, is exactly the
  change that wants a measurement on real hardware first. It has still never
  run outside SwiftShader in a container.
- Nothing about age bands, safety, authorization, or the adventure and
  story engines is affected. This ADR is confined to asset production.

### To price before accepting

None of these numbers exist yet, and the decision is better made with them:

1. Generator work for vertex colours across 108 assets, versus the same for
   textures plus a jsdom texture-loading test path.
2. Per-asset import cost for the 16 - normalisation, re-pivoting, and
   visual check against the room they sit in.
3. Whether a CC0 kit exists whose style matches 44 generated assets it will
   stand beside. **Partly answered:** see `docs/ASSET_SOURCING.md`, which
   names The Complete KayKit (CC0, glTF native, $150) as the candidate and
   prices the audio and Polly work alongside it. A mixed-fidelity room may read worse than a consistent
   grey-box one, and the upgrade roadmap's section 4 warns about exactly
   this ("avoid mixing highly realistic assets with cartoon assets").
4. The sourcing question in the paragraph above, which is the one that
   actually determines whether the castle becomes showable.


### Decision, accepted 2026-11-03 (recommended 2026-11-02 in SC-R01-03)

Recorded for the owner by the Storykeeper Castle Reboot
(`docs/regions/STORYKEEPER_CASTLE_REBOOT_ROADMAP.md`) and **accepted by the owner on
2026-11-03**, after checking that its wording matches what the owner adopted: a stylized,
textured, child-friendly castle, with the current procedural scenery as interim art.
The full conventions, budgets and ledger rules are in
`docs/regions/storykeeper_castle_art_direction.md`.

**Art direction: "Stylized Fantasy Storybook 3D".** Vibrant, welcoming colour;
consistent materials; low-poly, stylized geometry with enough detail to feel
finished; warm light with magical highlights; a distinct personality per room;
child-friendly rounded shapes; clear silhouettes on interactive objects;
rendering light enough for tablets.

**Hybrid sourcing, in order of preference per asset:**

1. **Licensed environment kits** for architecture and scenery, where the
   licence allows redistribution in an app bundle (prefer CC0). KayKit
   Dungeon Remastered is the named candidate. Two of its pieces are already
   in use; the rest are not in the repository and must be acquired and
   recorded in `docs/ASSET_LICENCES.md` before use. Its 4 m walls against the
   castle's 3 m `WALL_HEIGHT` are a separate owner decision.
2. **Commissioned assets** for Keeper Quill, Ember, the Great Storybook and
   iconic landmark props. These are unpriced, a budget decision.
3. **Procedural geometry** (the generator) for every gameplay-bearing asset
   whose exact state the puzzle depends on. This keeps option C's identical
   vertices and the "no gameplay-bearing import" rule above.
4. **Procedural surface textures generated in code at runtime** for floors,
   walls, ceilings and trim. This is a variant of option C: deterministic
   seeded pixel patterns uploaded as `DataTexture`s, with no image file, no
   decode, no licence, and no change to the jsdom test strategy. The
   surfaces get world-scaled UVs so a texel is the same size in every room.
   It lifts every surface the child walks past without waiting for (1) or
   (2), and any surface can later be switched to a licensed texture through
   the same material preset.
5. **Asset Library-managed, versioned binaries** (ADR-035, ADR-045) for
   anything imported, addressed by logical id. Bundled `manifest.ts` stays
   the fallback.
6. **Shared materials**: one material per preset per scene. No per-object
   material copies.

**Limit, restated honestly.** Items 3 and 4 make a coherent, stylized,
textured castle. They are not commissioned art. Characters and landmarks stay
generated placeholders until (2) is funded, and the reboot's visual tasks
record that as partial rather than done.


## ADR-029: Phaser 2D views are phased out; new regions are authored in Three.js only

> Renumbered in the post-merge reconciliation (was ADR-021; the incoming Storykeeper Castle / Wonderwild / Clockwork line collided with the Django migration ADR-019 to ADR-022). Text and status are unchanged. Related, not duplicate: ADR-020 (Django line) is the owner-accepted decision to retire Phaser entirely and make `game/` a package; this ADR is the narrower, earlier rule for sequencing 2D view removal and authoring new regions. Neither supersedes the other.

Status: Accepted (direction set 2026-09-09); retirement of each existing
Phaser view is sequenced, not immediate

ADR-008 adopted Three.js as the next-generation renderer but deliberately
left the two renderers coexisting: "Phaser is not retroactively erased...
the already-shipped Phaser world is the current production state and stays
live until a Three.js vertical slice reaches feature parity." That was the
right call while the Three.js path was one unproven region. It is no longer
the state of the build: Welcome Harbor, Pirate Builder Bay, Storykeeper
Castle, Wonderwild Forest, the Wonderwild hive, and Clockwork Harbor all
have first-person regions, and the shared kit under
`src/features/island-map/three/` (`sceneKit.ts`, `firstPersonController.ts`,
`pointerControls.ts`, `sandboxTriggers.ts`, `npcApproachBridge.ts`,
`worldEngineEvents.ts`, `assets/`) is where region work actually happens.

**The decision.** Three.js is the renderer. New regions are authored
first-person and 3D only, with no 2D counterpart. The Dragon's Sanctuary is
the first region built under this rule and authors no tilemap. The existing
Phaser views are phased out rather than maintained in parallel.

**What "phased out" means, precisely.** Not a mass deletion in one change.
Per view: the 3D region reaches parity, the route is switched to it, that
is verified, and only then are the view's `*Tilemap.ts`, `*Zones.ts`,
`*Decor.ts`, and `*WorldView.tsx` removed. Until a view's turn comes it
keeps working; what stops immediately is *authoring new content into it*.
A region that exists in both today is not a region to improve in both.

**What does not change.** Everything ADR-008 kept: the layering rule, the
constraint that a Three.js scene never validates an answer or awards
progress, durable state keyed by semantic ids rather than object UUIDs, and
`ChattyAvatar.tsx`'s Canvas 2D portraits, which are not a world renderer
and are unaffected.

**The risk this accepts, stated plainly.** ADR-008's open risk was
accessibility and comfort for Sprouts (ages 3-4) under a first-person
camera, and its Phase 32 status update named "the card-based hub and the
Phaser view" as Sprouts' primary route while the playtest remained unrun.
That playtest still has not run. Removing the Phaser view removes one of
those two fallbacks.

The requirement it was protecting survives in the other: the non-graphical
alternate navigator - the card-based location hub - is a hard requirement,
not an optional nicety, and it stays. A child must always be able to reach
any location and any adventure without walking there. This ADR does not
license removing that, and a Three.js region that is the *only* way to reach
its content would violate it regardless of renderer.

Two consequences follow, and both are obligations rather than notes:

1. The Sprouts playtest becomes more load-bearing, not less, because there
   is now one fallback rather than two. `docs/PILOT_READINESS.md` section 5
   still holds the runbook.
2. Each Phaser retirement must confirm the card-based route to that
   location's content still works before the view is deleted.

**Consequences.**
- `docs/regions/dragons-sanctuary-reconciliation.md` section 2's earlier
  recommendation to follow Storykeeper Castle's dual-view pattern is
  withdrawn by this ADR.
- The Dragon's Sanctuary's existing 2D artefacts are superseded on the day
  the 3D region takes its route.
- `scripts/generate-world-assets.ts` and the GLB pipeline become the only
  art pipeline that matters, which sharpens ADR-028 rather than resolving
  it: every region is now downstream of the untextured-primitive problem.

## ADR-030: Uploaded models live in S3 behind Admins-only Asset records; the bundled manifest stays the runtime fallback

> Renumbered in the post-merge reconciliation (was ADR-022; the incoming Storykeeper Castle / Wonderwild / Clockwork line collided with the Django migration ADR-019 to ADR-022). Text and status are unchanged.

Status: Accepted (2026-09-27), covering Phases 1-2 of
`docs/android/ASSET_MANAGEMENT.md`

ADR-014 said the content manifest would be "designed, not built, until it
has something to protect". The Model Asset Library is that something:
administrators now need to bring in GLB models from outside the
generate/import scripts (commissioned characters, AI modeling tools,
packs too large to commit), and those models need a home that is not the
Git repository.

**The decision.**

- A generic `Asset` model plus an immutable `AssetVersion` per uploaded
  file. Game content will refer to an asset by
  id or slug, never by file name. `Asset.slug` shares a namespace with the
  bundled `ASSET_MANIFEST` ids, as the `AssetCatalogEntry` design in
  `docs/platform/WORLD_ITEM_AND_ASSET_MODEL.md` already proposed.
- Files go to the existing S3 storage bucket under a new
  `assets/*` prefix, one object per version
  (`assets/models/<folder>/<assetId>/v<n>/model.glb`), so a replacement
  never overwrites bytes that may be cached.
- Both models and the storage prefix are **Admins-group only** for every
  operation. Parents, and so children, get nothing.
- Uploads land as `DRAFT`. Nothing in Phases 1-2 can publish.
- `src/features/assets/assetService.ts` is the only code that turns an
  asset reference into a URL. `resolveModelUrl(id)` prefers a published
  asset with a matching slug and otherwise returns the bundled
  `public/models/` file.

**Why the bundled manifest stays authoritative at runtime.** Today every
region loads about 3 MB of committed models and works offline. Serving
children's worlds from S3 would add a network dependency, a new failure
mode mid-session, and a cost for Android's planned offline mode, in
exchange for nothing children can see yet. So the bundled file is always
the fallback, and `assetLoader.ts` is deliberately **not** wired to
`resolveModelUrl` until Phase 5 gives parents a published-only read path.
Wiring it earlier would add a guaranteed "Unauthorized" call to every
scene load.

**Why Admins-only reads, even for published assets.** A model-level rule
cannot say "authenticated users may read rows whose status is
`PUBLISHED`". Granting `allow.authenticated().to(['read'])` would expose
drafts, source notes, and admin user ids to every parent. The published
read path will be a narrow custom query or a generated manifest (Phase 5),
not a wider model rule.

**What this does not change.** The generated and imported assets in
`public/models/` stay committed, stay under test, and stay the way scenes
load today. "Do not place GLBs in Git" from ASSET_MANAGEMENT.md applies to
admin-uploaded models, not to the existing pipeline; moving those is a
separate migration decision.

**Consequences.**

- Upload limits (`MODEL_MAX_UPLOAD_MB`, `MODEL_WARN_UPLOAD_MB`) are
  enforced in the browser only. Acceptable because only admins can write,
  so the limit guards against mistakes rather than attacks.
- Rules are verified structurally in `src/features/assets/authorization.test.ts`;
  the live check is listed in `docs/AUTHORIZATION_REVIEW.md` section 5.

## ADR-023: The admin section is styled with Tailwind CSS and shadcn/ui; the rest of the app stays on CSS Modules

Status: Accepted (2026-09-27)

CLAUDE.md section 8 sets the styling baseline as "CSS Modules or a small
token-based styling system", unless an ADR changes it. This ADR changes it
for `/admin/*` only.

**Context.** The admin section (families directory, child progress, game
assets, model list, upload wizard) is internal tooling: tables, forms,
status badges and alerts, used by adults on a desktop. It had been borrowing
the parent dashboard's CSS modules plus its own `AssetAdmin.module.css`,
and each new admin page meant restating the same table, form and button
styles. The island's look (chunky buttons with a pressable lip, display
headings) is designed for children and is the wrong register for dense
admin screens.

**The decision.**

- Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`, dev dependencies)
  compiles one stylesheet, `src/features/admin/admin.css`, imported only by
  `src/features/admin/AdminLayout.tsx`.
- shadcn/ui components are **vendored**, not installed: Button, Badge,
  Alert, Card, Table, Label, Input, Textarea and Native Select live in
  `src/features/admin/ui/` as our own source. Their runtime dependencies are
  `clsx`, `tailwind-merge`, `class-variance-authority` and
  `@radix-ui/react-slot` (for `asChild`, so a router `Link` can look like a
  button and still be a link). No other Radix packages, no icon library, no
  `@/` path alias; the shadcn CLI is not used, because it needs that alias.
- Every `/admin/*` route renders inside `AdminLayout` (a nested route under
  one `RequireAdmin` gate), which owns the top bar, the section nav and the
  page's `<main id="main-content">`.
- The admin palette is shadcn/ui's semantic names (`primary`, `muted`,
  `border`, `destructive`...) mapped onto the existing tokens in
  `src/styles/tokens.css`. No new colours, so every text/background pair is
  one `tokens.test.ts` already checks.

**How it is kept away from children's pages.** Three mechanisms, each
covered by `src/features/admin/adminCss.test.ts`:

1. *No theme variables on `:root`.* tokens.css already defines
   `--color-*`, `--radius-*`, `--shadow-*` and `--font-*`, exactly the
   namespaces Tailwind's theme uses. Both `@theme` sources are imported as
   `reference inline`, so Tailwind writes resolved values into each utility
   and emits no variables. The test compiles `admin.css` and fails on any
   custom property other than Tailwind's private `--tw-*` ones.
2. *Scoped reset.* Tailwind's global Preflight is not imported. An adapted
   copy lives inside `@scope (.admin-root)`, the class only `AdminLayout`
   sets, and inside `@layer admin-reset`: some utilities (`divide-y`,
   `space-y-*`) have zero specificity, and an unlayered scoped reset would
   beat them on scope proximity. The test fails if any element selector
   appears outside that scope, or if the reset leaves its layer.
3. *global.css steps aside for buttons.* The island's button rules (the lip,
   the press, the hover brighten) have up to 0,2,1 specificity and would
   beat any single utility class. They now carry
   `:where(:not(.admin-root *))`, which adds no specificity, so the ~35 CSS
   modules that override them are unaffected. The test fails if a `button`
   rule in global.css lacks the exclusion.

Utilities are unlayered on purpose: global.css is unlayered, and an
unlayered rule beats any layered one, so layered utilities would lose to its
bare `a` and heading rules. Utility generation is limited to admin files
(`source(none)` plus explicit `@source` paths); a new admin file elsewhere
must be added to that list.

**Alternatives considered.**

- *Bootstrap.* Faster to a finished-looking page, but it ships a large
  stylesheet, its own palette (to be overridden to match the tokens), JS for
  interactive parts, and a global reset (Reboot) that is much harder to
  confine than a hand-scoped Preflight.
- *daisyUI.* Fewest dependencies (a plugin, no JS), but less accessibility
  behaviour built in and a more generic look.
- *Tailwind Plus / Catalyst.* The most polished application screens, but
  paid, and Catalyst adds Headless UI.
- *Keep CSS Modules for admin.* Viable, and what the rest of the app does.
  Rejected for admin because tables, forms and statuses were being
  re-authored per page; a small component set is cheaper to extend.

**Consequences.**

- Two styling systems in one app. The boundary is the route: `/admin/*`
  is Tailwind, everything else is CSS Modules. Child-facing and parent-facing
  code must not import from `src/features/admin/ui/`.
- `@scope` needs a 2024+ browser (Chrome 118, Safari 17.4, Firefox 146).
  Acceptable for an internal tool; in an older browser the admin pages
  render with browser-default margins and list bullets, not broken.
- shadcn/ui upstream fixes are not pulled in automatically; vendored files
  are updated by hand. The deliberate deviations (no `outline-none`, so the
  island's tested focus ring stays; no dark-mode variants; Alert without a
  hard-coded `role`) are listed in `src/features/admin/ui/variants.ts`.
- `AssetAdmin.module.css` is deleted; the admin pages no longer import
  `ParentDashboard.module.css` or `ChildDashboard.module.css`.

## ADR-031: Islands and Adventures are an admin catalog overlaid on source-controlled content; Superusers are Admins with one extra group

Status: Accepted (2026-09-27)

`docs/ISLAND_ADVENTURE_MANAGEMENT.md` asks for admin pages that list,
create, activate, and deactivate Islands and Adventures, with
Superuser-only adventure deletion. It also says to prefer the established
architecture over a parallel system, and the established architecture is
that islands (`ISLAND_LOCATIONS`) and adventures (`ADVENTURE_TEMPLATES`)
are TypeScript content packs, not database rows (ADR-009, ADR-011,
ADR-013).

**Decision, part A: a catalog overlay, not a content migration.** Three
new models, `Island`, `Adventure`, and `AdventureModel`,
hold what an administrator manages: name,
descriptions, `active`, `sortOrder`, and which existing `Asset` records an
adventure uses. `slug` is the join to the content: an `Island.slug` is an
`ISLAND_LOCATIONS` slug, an `Adventure.slug` is an `ADVENTURE_TEMPLATES`
slug. Steps, challenges, and grading stay in code. An admin-created record
whose slug has no content is a catalog entry for content not yet authored
and is never playable; the admin pages label it "No game content yet".
"Import game content" on `/admin/islands` creates a row for every
source-controlled island and adventure that has none, never overwriting an
existing row. Story-arc adventures use pseudo-location slugs, so
`STORY_ARC_ISLANDS` (`src/features/catalog/islandForTemplate.ts`) files
each arc under the island its story leads to.

**Decision, part B: absence means available.** A slug with no catalog row
is playable, so a fresh environment and every test keep working before
anyone imports. Only `active: false` takes content out of play:
`isAdventureAvailable` (`src/features/catalog/availability.ts`) is
`island.active && adventure.active`, and an adventure without its own row
follows its code island's row. Deactivating an island never rewrites its
adventures' flags. Enforcement is in `resumeOrStartSession`, the single
path every route uses to start or resume play, plus the location lists
(`WelcomeHarbor`, `WorldHubPage`) and `IslandLocationPage`. The child-side
read fails open to "everything available": the catalog is a release
control over curated content, not a safety boundary.

**Decision, part C: Superusers are Admins plus one group.** A new
`Superusers` Cognito group grants only `Adventure` delete. A Superuser is
an `Admins` member who is also in `Superusers` (`adminAccessFromGroups` in
`AuthContext.tsx`; `npm run grant-admin -- <email> --superuser` adds both).
No second role system.

**Decision, part D: deletion never touches child history, and is refused
when it would mislead.** `AdventureSession` and everything under it are
keyed by `templateSlug`, not by the catalog row's id, so deleting a row
cannot cascade into progress. `deleteBlockReason` still refuses two cases:
the slug has game content (without a row it would become available
again), or any `AdventureSession` references it (deactivate instead). In
practice only unplayed, admin-created entries can be deleted. Islands
cannot be deleted by anyone (no delete rule).

**Decision, part E: non-admins see the standard 404.** `RequireAdmin`
renders `NotFound` for a signed-in non-admin instead of "Not authorized",
so the admin section's routes are not disclosed. Signed-out visitors are
still sent to sign-in, as for every protected route.

**Consequences**

- Signed-in parents can read `Island`/`Adventure` rows, including names of
  inactive or unreleased entries; `createdBy`/`updatedBy` are Admins-only
  at the field level and the child app reads through an explicit
  selection set. Accepted: catalog names are not sensitive.
- A parent who blocks the catalog request can still play an inactive
  adventure (fail-open), and `AdventureSession.create` is owner-writable,
  so the gate is not server-enforced. Same accepted limitation class as
  `docs/AUTHORIZATION_REVIEW.md` section 5's progress-forgery row.
- Slug uniqueness is checked by the client (`listIslandBySlug` /
  `listAdventureBySlug`); DynamoDB cannot enforce it on a secondary index.
- No thumbnails yet: the asset system has no image assets. No audit
  events: there is no audit subsystem, and every write carries
  `updatedBy` so one can be added cleanly.
- The schema change needs a sandbox/pipeline deploy before any of this
  works against a real backend.

## ADR-032: Three.js locations are described by a serializable manifest that reuses the existing interaction and checkpoint vocabularies

Status: Accepted (2026-10-04). Phases 1 to 9 of `docs/engine/10_IMPLEMENTATION_PHASES.md` are built: every active 3D region - Welcome Harbor, Pirate Builder Bay, Wonderwild Forest, Clockwork Harbor, the Dragon's Sanctuary and Storykeeper Castle - runs on the generic route.

Adding a 3D region currently means a new route page, `*WorldView.tsx`,
`*Scene.ts` and `*Region.ts`. The audit
(`docs/platform/THREE_LOCATION_DUPLICATION_AUDIT.md`) found that most of
that code is the same skeleton repeated six times, and that every
`*Region.ts` is already plain numbers.

**Decision, part A: one manifest type, plain JSON.**
`ThreeLocationManifest`
(`src/features/island-map/three/runtime/locationManifest.ts`) describes
what a region contains and where: bounds, environment, checkpoints,
colliders, open-sided buildings, decorative scenery (tiled ground, flat
planes, instanced clusters, LOD placements, kit runs), NPC placements,
collectibles, trigger zones, ambient movers, interactions, extensions and
screen copy. It holds no functions, `three` objects or React components.
`validateLocationManifest` rejects anything that is not plain JSON, so a
manifest can later become an Admin draft and published snapshot without
changing meaning.

**Decision, part B: reuse, don't fork, the binding vocabulary.** A
manifest's `interactions` are `WorldInteraction`s from
`src/features/island-map/worldObjects.ts`, unchanged. An entity names an
interaction id, and the existing `WorldAction` (TALK_TO, DISCOVER,
START_ADVENTURE, START_STORY, NAVIGATE, SHOW_MESSAGE) hands off to the
engine that owns the meaning. The manifest adds no adventure, quest,
discovery or mastery semantics of its own.

**Decision, part C: checkpoints stay in the World State layer.** The
manifest lists checkpoint ids, not positions. `discovery/checkpoints.ts`
keeps owning ids, labels and coordinates (ADR-008). Validation requires
the list to equal the region's authored checkpoints in authored order,
because `resolveSpawnCheckpoint` falls back to the first. Saved
`ChildWorldState.lastCheckpointId` values stay valid.

**Decision, part D: the key is the region id, not the location slug.**
`regionId` is the same string `RegionCheckpoint.regionId` uses. Welcome
Harbor is the hub, not an `IslandLocation`, so `locationSlug` is optional
and validated against `ISLAND_LOCATIONS` (including world ownership) when
present.

**Decision, part E: validation takes registries as input.** The same
pattern as `worlds/validate.ts`. `SOURCE_MANIFEST_REGISTRIES` builds them
from source-controlled content today, and an Admin publish step can pass
the published catalog later. The extension registry is empty until the
first bespoke mechanic moves behind it, so a manifest declaring an
extension fails validation until then.

**Decision, part F: one route, `/island/:childId/explore/:regionId`.**
`LocationWorldPage` serves every manifest-driven location, and the view
reports a region with no manifest calmly. The roadmap suggested
`location/:locationSlug`, but `locations/:locationSlug` already belongs to
the 2D location card and `world/*` to the Phaser pages, so a distinct
`explore/` segment keeps the three apart instead of one letter apart. The
parameter is the region id (part D), not a location slug. A region's old
per-region URL becomes a `LegacyLocationWorldRedirect` (history replaced,
query string kept) when that region moves over; `world/welcome-harbor-3d`
is the first. Links use `locationWorldPath()` rather than building the
string.

**Decision, part G: an extension has a scene half and a React half under
one id.** The scene half (`WorldExtension`, `runtime/extensionRegistry.ts`)
is mounted by the engine with a deliberately small context: add or remove
a collider by id, find a scenery item's root by id, play an NPC gesture,
load a model, per-frame callbacks, a clock. It may return an `api`. The
React half (`LocationViewExtension`, `runtime/viewExtensionRegistry.ts`)
may claim an interaction for some children, which the view checks on every
way into an interaction, and renders an overlay on the stage, receiving
the scene half's `api`. Config is plain JSON that the extension parses and
validates itself at runtime. The shipped registries live in
`three/extensions/index.ts`, outside `runtime/`, so the runtime imports no
mechanic. The first extension is `tide-trial` (Pirate Builder Bay's "Beat
the Tide"), moved out of `pirateBuilderBayScene.ts` and
`PirateBuilderBayWorldView.tsx` with its behaviour unchanged.

Migrating a second, structurally different region added generic vocabulary
rather than special cases: `BOX` and `MODEL` scenery, per-instance cluster
scale, interactive `props` with an optional one-shot clip, and
`requirements` (the existing `WorldRequirement`) on scenery and colliders,
evaluated once when the scene is built. A broken versus mended bridge is
two scenery items and a collider with opposite requirements, not a branch.

**Decision, part H: a binding is data, and the engine it binds to is
unchanged.** Phase 8 moved the two kinds of direct binding the audit found
in region code behind declarative vocabulary:

- **Adventure step bindings.** A thing in a room standing for an option of
  an adventure step is `AdventureStepBinding`
  (`runtime/adventureStepBindings.ts`), and every lookup over a table of
  them - forward, reverse, per step, and a seated row to an `ordering`
  answer - lives there once. `castleChoiceBindings.ts` and
  `wonderWallBindings.ts` keep their authored tables and delegate, and
  `ThreeLocationManifest.adventureBindings` is where each table moves when
  its region migrates. `findAdventureBindingIssues` is the authoring check,
  run against the real adventure content: the adventure, step and option
  must exist, every option of a bound step must have exactly one entity, an
  entity may mean one thing per adventure (one set of rooms, two age bands)
  and no more, and every bound entity must be placed. The Adventure Engine
  still owns every transition, hint and judgement of correctness; a binding
  resolves to an option id and stops.
- **Pickup world changes.** A collectible may declare `worldChange`, which
  the view hands to the existing idempotent `recordWorldChangeOnce` with
  provenance `exploration:<entityId>`, plus an authored `pickUpMessage`.
  Validation requires the matching `WORLD_CHANGE_ABSENT` requirement on the
  same collectible, so a recorded pickup cannot reappear on the next visit -
  the live Clockwork Harbor bug the audit recorded, refused by the
  validator rather than re-made per region.

What Phase 8 deliberately did not add: a generic in-world *host* for an
adventure step (the castle's own session UI stays its own until Phase 9
migrates it), prop world changes (Dragon's Sanctuary's runes, which carry
a carry-and-place mechanic that wants an extension), and requirement-gated
lighting, which no migrated region needs yet.

**Decision, part I: a region's placeholder art is an extension, not
manifest vocabulary.** Phase 9 migrated three more regions, and each needed
something the manifest could not say. Two became generic vocabulary, because
they are what *any* region wants:

- `SCATTER` scenery and `TILED_GROUND` `coverage: 'COVER'` - deterministic
  placements through the part of a region a child cannot walk on, and a tiled
  grid that covers its area edge to edge. Wonderwild Forest's tree line is
  derived as the complement of its walkable set, so its trees cannot be hand
  listed; `walkableProbe` reads the same colliders the controller does, and
  the manifest test proves the scatter lands exactly where the per-region
  scene put it.
- `environment.variants`, `copy.statusLines` and `copy.thingsToDoNotes` -
  requirement-gated sky, lighting, and the one-line "the lighthouse is dark"
  status each region's view used to compute with a ternary. Also
  `ITEM_ABSENT`, the mirror of `ITEM_OWNED` (a dark cave mouth and a lit one
  are two props with opposite requirements), `elevation` on a collectible
  (a gear on a roof line) and `requirements` on a prop.

The third thing stayed bespoke, and the shape it took is the decision worth
recording. Clockwork Harbor's machinery and the Dragon's Sanctuary's hearth,
sockets, gates and dragon are `three` primitives standing in for asset
inventories neither roadmap has authored yet. Rather than grow the manifest a
geometry language for a torus a GLB will replace, **an interactive entity may
declare no `assetId` at all**: the runtime still creates its root, raycasts
it, labels it and interacts with it, and an extension fills that root in
through `WorldExtensionContext.entityRoot`. So `clockwork-machinery` and
`sanctuary-art` own nothing but appearance - every focus, label, interaction
and pickup stays generic, and when the real art lands the manifest gains
`assetId`s and the extensions shrink to the parts that actually move.

Two behaviour changes came with the migration, both deliberate:
- Picking up a Golden Gear now records `goldenGearChangeKey`, so it stays
  found. The per-region view only toasted, which is the bug the audit
  recorded against Clockwork Harbor.
- The sanctuary's three rune hints are now per rune, so a hint for a rune the
  child already has stops being shown instead of a count quietly going down.

**Decision, part J: a region whose learning runs in the room gets a
companion, not an overlay.** Storykeeper Castle was the last region to
migrate and the only one whose bespoke part was *behaviour* rather than art,
and that difference is what the extension API had to grow for.

An `Overlay` opens when a child opens an interaction and closes again. The
castle needs three things that cannot wait for that: a session left open
yesterday resumes with the child's portrait already lit, Keeper Quill's
gestures follow the rung of the hint ladder they are on, and the reticle says
the option's own words from whichever of two adventures their band plays. So
a view extension may now declare a `Companion`, mounted for the whole visit,
which receives the region's event bus, the child's world state, the AI
setting, a toast, a focus-label override, the session clock's `limitReached`,
and both the interaction it claimed and whatever panel is open. The scene
half gained `interceptInteract` (a plate going into a socket is a move inside
a puzzle, not a domain event), `npcAnimator` (a gesture that plays once and
*holds*, because wayfinding must still be there when the child looks up from
the HUD) and `setFocusable` (a thing in the child's hands leaves the
reticle's reach).

What that bought: the castle's view-level branching is gone rather than
moved. Its authored interactions already carried the requirements the view
used to switch on - the story hall before and after a story is told, the
secret door before and after the arc - so the generic walk-in path resolves
all of them, and the two that open *learning in the room* are the only ones
the extension claims. The manifest carries the rooms, every derived wall,
the light per room, the twenty zones and the castle's own binding table.

One thing this part deliberately does not do: give the companion the
construction-time options the per-region engine took. A manifest-built scene
has no equivalent, so restored session state is applied by an effect as soon
as the scene exists, which is idempotent and order-independent.

**Decision, part K: an asset id reaches a loader only through a resolver,
and an extension declares what it loads.** Engine Phase 10 (asset
integration cleanup). Three rules:

1. `AssetResolver` (`three/assets/assetResolver.ts`) is the one step between
   an id and a url. `assetLoader.ts` is now `createAssetLoader(resolver)`,
   and the module-level functions every scene calls are one loader bound to
   `BUNDLED_ASSET_RESOLVER`. `assetService.ts`'s published-slug lookup is
   the second resolver, `PUBLISHED_ASSET_RESOLVER`. It is **not** handed to
   the child's scene. `Asset` is Admins-only until the asset library's
   publishing phase gives parents a published-only read path (ADR-030), and
   before then it would add a lookup that always fails to every scene load.
   When that path exists, switching is one line in `assetLoader.ts`.
2. A world extension declares `assetIds(config)`. The validator checks those
   ids against the catalogue like the manifest's own, and the runtime
   rejects `loadModel` for any id the binding did not declare. Enforcing it
   is what makes the declaration trustworthy enough to drive (3).
3. Per-location asset usage is derived from manifests and declarations
   (`runtime/locationAssetUsage.ts`), not kept by hand. The admin Island
   page's "Scene models" now covers every 3D location rather than Pirate
   Builder Bay alone, and the same index is what a future delete guard on
   `Asset` will read (`docs/engine/06_ASSET_SYSTEM.md` "Admin Asset Usage").

No new asset model (acceptance AS1): `Asset`/`AssetVersion` are unchanged,
and a published `Asset.slug` still shares its namespace with the bundled
catalogue's ids. Hard-coded asset paths are confined to the bundled
catalogue, and `noHardCodedAssetUrls.test.ts` keeps them there.

**Not checked for an adventure binding:** that the bound adventure is
authored for the manifest's own location. A story arc's chapters belong to
the arc rather than the room that hosts them (the castle's are authored for
`castle-secret-passage`), so a region binding them is correct rather than
suspect.

**Consequences.**
- `runtime/manifests/welcomeHarbor.ts` expresses Welcome Harbor with zero
  extensions, built from `welcomeHarborRegion.ts`'s constants so the two
  cannot drift. Nothing renders it yet, and the existing scene is
  untouched.
- Collectible `label` is authored but not yet shown: `WorldHud` renders
  every crosshair label as "<label>: press E to talk", so only NPCs get one
  (`manifestBindings.focusLabel`) until the HUD can take a verb.
- The runtime (`createLocationEngine.ts`) takes its renderer, assets, input,
  resize and frame scheduling as injected dependencies. That is what lets
  the runtime acceptance tests (W1 to W7) run in jsdom. Disposal frees only
  runtime-created geometry and materials, because loaded glTF data is shared
  through the asset loader's cache.
- Bespoke behaviour is mounted from `extensionRegistry.ts` by id. The
  runtime directory may not name any location (`noLocationBranching.test.ts`).
- Still open: world-change variants (Phase 8), and whether checkpoint
  positions move into the manifest when Admin authoring arrives. That last
  question changes ADR-008's layering and needs its own decision.

## ADR-026: Multiplayer runs on a separate authoritative room server over WebSocket; the engine only renders it

Status: Accepted (2026-10-13), with the amendments at the end of this
entry. Written for Phase 0 of `docs/MATH_MAYHEM_MULTIPLAYER_ROADMAP.md`;
findings behind it: `docs/multiplayer/PHASE_0_BASELINE.md`. Phase 1 is
built on it: `docs/multiplayer/MULTIPLAYER_SERVER.md`.

**Context.** The roadmap asks for real-time shared rooms: presence,
synchronised movement, a cooperative objective, server-decided spawns and
rewards. The only shared-session mechanism today is `CoopSession`
(ADR-006), where every change is an AppSync mutation, so every update is a
DynamoDB write. That suits discrete co-op actions. It does not suit
movement at several updates a second, which the roadmap rules out writing
to DynamoDB.

**Decision, part A: transport and hosting.** Options considered:

| Option | Authoritative in-memory state | Per-update DB write | New deps | Always-on cost |
|---|---|---|---|---|
| Extend `CoopSession` (AppSync mutations + subscriptions) | no | yes | none | none |
| API Gateway WebSocket + Lambda | no (state must live in DynamoDB) | yes | none | none |
| AppSync Events (managed pub/sub) | no (relay; logic per message in handlers) | no for relay, yes for any authoritative check | none | none |
| Plain `ws` Node server on ECS Fargate | yes | no | `ws` | Fargate task + load balancer |
| **Colyseus Node server on ECS Fargate** | yes | no | `colyseus`, `@colyseus/schema`, `colyseus.js` | Fargate task + load balancer |

Proposed: **Colyseus** (Node.js, TypeScript) over WSS. It already provides
rooms, seat reservation, capacity, heartbeats and reconnection tokens,
which are most of Phase 1. The serverless options cannot hold authoritative
room state without a database write per decision.

Room logic (presence, movement validation, the vault state machine, spawn
decisions) is written as **pure TypeScript modules with no Colyseus
import**, tested in Vitest like the adventure engine. A thin Colyseus room
wraps them. If Colyseus proves wrong, swapping to `ws` replaces the wrapper,
not the rules. The client talks to a `MultiplayerTransport` interface, so
tests use an in-memory transport and the engine never imports a network
library.

Hosting: local Node process for development (`ws://localhost`, dev origin
only). Production, later and only once Phase 1 passes locally: one ECS
Fargate task behind an Application Load Balancer with an ACM certificate
(TLS terminates there), declared in the AWS CDK app in `infra/`, with a
cost budget alarm like the
Bedrock one. One task means no cross-node presence store is needed; scaling
past one task is out of scope for the first playable milestone.

**Decision, part B: world instance ownership.** A room is one instance of
one region for one party: key `(regionId, partyId)`. The server owns its
state in memory and drops it when the last player leaves or after a grace
period. The Three.js runtime stays a renderer: a registered scene extension
draws remote players and spawns, and the view half sends inputs. No region
check enters `runtime/` (`noLocationBranching.test.ts` still applies).

**Decision, part C: player identity.** The client sends its Cognito **ID
token** and the chosen `childProfileId` when joining. The server:

1. verifies the token's signature, issuer, audience and expiry against the
   user pool's public keys (`aws-jwt-verify`, a fourth new dependency);
2. reads that `ChildProfile` from DynamoDB (read-only IAM on that one
   table) and requires `ownerSub === token.sub`, the same check
   `claimCoopSlot` and `submitAdventureAnswer` make;
3. assigns the player id itself. It never trusts a client-supplied child id,
   display name or room membership.

Other clients receive only a server-assigned player id, `avatarKey` and a
slot colour. No nickname, photo, parent data or age band crosses the wire.
Reconnects re-present a token; a seat whose token expired is released.

**Decision, part D: who may share a room.** Unchanged from ADR-006 for the
MVP: **children of the same parent account only**, possibly on two devices
signed in to that account. Cross-family parties need their own decision
(consent, a sharing model across owners, moderation and abuse response)
and are not covered here. Public matchmaking stays off.

**Decision, part E: what is persisted.** Nothing per frame. Positions,
presence and spawn state live only in room memory. Durable outcomes go
through the existing domain paths: answers through `submitAdventureAnswer`,
world changes as `WorldChange`, items into `ChildInventory`. The server
logs counts and timings (rooms, players, message rates, latency) keyed by a
room id, never child ids, names or positions.

**Decision, part F: rewards.** The room server decides that a child earned
a cooperative reward. The grant is a conditional DynamoDB write to that
child's `ChildInventory` keyed on a stable rule id (the idempotency key
`grantRewards` already uses), so a replay or reconnect cannot grant twice.
It reuses the pure `src/features/rewards/` modules, as the Lambdas reuse
adventure code. Exact wiring is a Phase 4 decision.

**Decision, part G: movement authority.** Client-predicted, server-checked.
Each client moves locally as today and sends its pose at most 10 times a
second; the server rejects poses outside the manifest bounds or faster than
the walk speed plus a tolerance, and broadcasts snapshots that clients
interpolate. Remote avatars are never colliders, trigger volumes or focus
targets, so they cannot set off another child's NPC, checkpoint or pickup.

**Decision, part H: feature flag.** Multiplayer is off unless all of these
hold: a build flag (`VITE_MULTIPLAYER_ENABLED`) and a server URL
(`VITE_MULTIPLAYER_URL`) are set, the region's manifest opts in through a
registered extension, and (from Phase 3) the parent has turned it on. Every
existing region stays single-player.

**Consequences.**
- Amends ADR-006's v1 deferral of "continuous cursor/telemetry-level
  presence" for rooms on this server. ADR-006's rule that **no free-form
  input crosses between children** is unchanged: Phase 3's signals are a
  fixed, authored set.
- Adds four runtime dependencies and one always-on service with a monthly
  cost. Both need approval before Phase 1.
- Roadmap Phase 6 (rarity tiers, rare random drops) conflicts with ADR-013
  part A and CLAUDE.md pillar 7. This ADR does not resolve that. Phase 6
  needs its own decision first.

**Amendments on acceptance (2026-10-13).**
- *Packages.* Colyseus is now 0.18 and its browser client was renamed, so
  the installed set is `@colyseus/core` and `@colyseus/ws-transport` (in
  place of the `colyseus` meta-package, which also pulls in a monitor,
  playground, Redis drivers and an auth module), `@colyseus/sdk` (the
  renamed `colyseus.js`), `aws-jwt-verify`, and `express`, a required peer
  of the WebSocket transport. All are pinned to exact versions at least two
  weeks old. `@colyseus/schema` is only a transitive dependency: rooms send
  plain, runtime-validated messages rather than schema state.
- *Part C, step 2.* The server reads the child profile from **AppSync with
  the caller's own ID token** instead of DynamoDB through its own IAM role.
  `ChildProfile`'s owner rule then does the ownership check, the `ownerSub`
  comparison still runs on top, and the server needs no AWS credentials or
  table names.
- *Part D.* Confirmed by the product owner: same-family rooms only for the
  MVP.

**Amendment (2026-11-10).** *Part C* now uses
the Cognito **access** token instead of the ID token, and the child lookup
moves to the Django API: the server calls
`GET /api/v1/children/<id>/` with the caller's token, and Django's child
scoping (404 for another family's child) is the ownership check, so the
`ownerSub` comparison is gone.
`MP_USER_POOL_ID`, `MP_USER_POOL_CLIENT_ID` and `MP_DJANGO_API_BASE` are
required (docs/multiplayer/MULTIPLAYER_SERVER.md). It still needs no AWS
credentials or database access.


## ADR-033: One Django backbone: Treasure Rush runs on the canonical catalog and progress models; play-region layouts are seed-authored until LAI-0805

Status: Accepted (project owner, 2026-10-24, POST-MERGE-03)

**Context.** Two branches built Django independently from the same `main`.
`storykeeper-castle-3d-storyboard-and-roadmap` built LAI-0304 (catalog), LAI-0305 (child
progress) and LAI-0601 (Python engine, answers and hints). `feature/treasure-rush-slice` built a
parallel catalog (`islands`, `adventures`), a progress subset with the same app labels and
different models, its own content loader, and Django rows for a region's spatial layout. The
two could not both merge.

**Decision.**
1. The Storykeeper Castle branch's Django implementation is canonical: the `catalog` app
   (World, Location, Adventure, Step, Quest, assets, and now the item, collectible-set,
   reward-rule, learning-objective and NPC rows Treasure Rush needed), the progress apps, the
   Python engine and its golden parity, and the one content import (`manage.py load_content`).
2. Treasure Rush is adapted onto it rather than kept as a second backend. Its play API keeps its
   contract (`docs/PLAY_API.md`); its services run on the canonical models
   (`apps/game_sessions/play.py`); sessions gain a `kind` (ADVENTURE or REGION) and
   `ChallengeAttempt` joins `game_sessions`.
3. Treasure Rush's non-spatial content (its quest, keepsake item and reward rule) is exported
   like all content (`react/src/features/content-export/treasureRushContent.ts`, export-only) and imported into the catalog.
4. Spatial layout is **not** authoritative Django administration. The Treasure Cove region,
   spawn point, chest placement and challenge slots are rows in `apps/regions` and
   `education.ChallengeSpec`, applied by `manage.py seed_treasure_rush` from the source file
   `lai/apps/regions/treasure_rush_seed.py`, which is the temporary source of truth. No admin
   site registers them. LAI-0805's ADR decides how layouts are authored. Treasure Rush's TR-D3
   (admin-authored content is authoritative) is therefore not adopted.
5. Asset references from those rows are validated against the canonical asset catalog
   (`catalog.ContentAsset`), not against a bundled file.

**Amended by ADR-047 (Accepted 2026-11-01).** Item 3: the export and `load_content` remain the
initial import and migration path, but after import Django is authoritative and administrators
may edit published content; an import never silently overwrites a record an administrator has
published. Item 4: `ChallengeSpec` parameters and a 3D Area's copy become admin-authorable
through versioned revisions; positions, spawn points and placements stay seed-authored.

**Consequences.** Development databases built from either branch must be recreated (no Django
database exists outside local development, and Treasure Rush's migrations were replaced). The
inventory app's initial migration was regenerated because its item and rule references became
foreign keys. Region sessions record a content release like every session.


## ADR-034: Django Admin is enabled with local staff sign-in, separate from Cognito; it ships as a gunicorn and WhiteNoise container

Status: Accepted (project owner, 2026-10-25, LAI-0404: the owner's brief asked for Django's
built-in staff and superuser authentication for the first implementation)

**Context.** ADR-024 A4 said Django Admin stays off until LAI-0404 and that admin authority
comes from the Cognito `Admins` group, with no Django superuser. TR-D5 (Proposed) left the
admin sign-in open: (a) staff flags on `ParentAccount` with a Cognito sign-in that creates a
Django session, or (b) a separate local staff login. No Cognito-to-Django-session integration
exists or is tested. The catalog admin (LAI-0304) was built on a separate `AdminSite` with a
role nothing set. Django has no deployment yet (no `infra/`; Phase 10 needs approval).

**Decision.**
1. **One admin site.** Django's default `admin.site`, at `settings.ADMIN_URL_PATH` (default
   `admin/`, env `DJANGO_ADMIN_URL_PATH`). The catalog `ModelAdmin`s move onto it;
   `catalog_admin_site` is removed. No second admin interface.
2. **Sign-in: TR-D5 option (b), local staff passwords.** `ParentAccount` gains `is_superuser`
   and a nullable unique `admin_username`. `apps.users.backends.AdminPasswordBackend` is the
   only Django authentication backend: it matches `admin_username` plus a Django password, and
   only for active staff. `ModelBackend` is not installed. Cognito parents have no admin
   username and a password hash that never matches, so they cannot sign in. Accounts are made
   only by `manage.py create_admin_account` (password prompted or from `DJANGO_ADMIN_PASSWORD`,
   validated, never an argument). There is no default account. A staff row may be linked to a
   real parent's Cognito sub (one person, two credentials) or standalone, with a placeholder
   sub no Cognito token can carry.
3. **Roles.** Active staff are the catalog `ADMIN` role (view everything registered, edit
   `active` and `sort_order`). Active staff superusers are `SUPERUSER`, and they also manage
   admin accounts. Delete stays closed until the content authoring cutover (ADR-031). There is
   no `PermissionsMixin`: auth's Group and Permission tables exist but are unused, and the Group
   admin is unregistered.
4. **A4 is amended for Django Admin only.** API authorization is unchanged: DRF authenticates
   with Cognito bearer tokens alone, a session never authenticates the API, and no API
   permission reads `is_staff`. A Cognito group never grants Django Admin access.
5. **No child data in Django Admin.** `ChildProfile` and every `ChildOwnedModel` stay
   unregistered until an audited cross-family read path exists (A4's audit requirement). Parent
   rows are not listed: the admin-accounts page shows staff rows only. Region and
   `ChallengeSpec` rows stay unregistered (ADR-033 item 4, LAI-0805).
6. **Cookies.** Admin session and CSRF cookies are scoped to the admin path, HttpOnly,
   SameSite=Lax, and Secure in production. Sessions last at most 8 hours and end when the
   browser closes. `DJANGO_CSRF_TRUSTED_ORIGINS` must list `https://` origins.
7. **React link and provisioning.** After every sign-in the React app sends `POST /api/v1/me/`,
   which creates the Django account the first time (option a, owner 2026-10-25) and returns
   `django_admin` (active staff). The account menu
   shows "Admin" to Django Admin only when that is true and the build sets
   `VITE_DJANGO_ADMIN_URL`; otherwise the existing `/admin` link for the Cognito `Admins`
   group is unchanged.
8. **Serving.** New pinned dependencies: `gunicorn` 26.2.0 (WSGI server) and `whitenoise`
   6.12.0 (admin static files, hashed and compressed, from `STATIC_ROOT`). The image is
   `lai/Dockerfile`. `collectstatic` runs when the image is built (amended the same day, so the
   S3 copy matches each image's manifest), and gunicorn writes no access log (G10). The admin
   may ship as its own release on `admin.<domain>`: CloudFront with `/static/*` from a private
   S3 bucket and everything else from Django. The health route is exempt from the HTTPS redirect for load balancer checks.

**Consequences.** One person who is both a parent and an administrator has two credentials
until a Cognito-based admin sign-in (TR-D5 option a) is built; that is the upgrade path, and
`admin_username` can stay as the link. Local passwords need rotation by hand (`create_admin_account
--reset-password`); roles change with `set_admin_role`, which, like the admin form, never removes the
last active superuser; there is no MFA on the Django login yet. Hosting is still to be provisioned
(Phase 10, APPROVAL), see `docs/DJANGO_TARGET_ARCHITECTURE.md`, "Django Admin hosting".


## ADR-035: The shared asset library versions binaries on the canonical ContentAsset identity, with private storage and signed delivery

Status: Accepted 2026-10-25 (proposed and implemented on `feature/django-asset-manager` for
LAI-2200 the same day; accepted after the implementation was reviewed against it, before merge).
Detail: `docs/ASSET_LIBRARY.md`.

**Context.** LAI-2200 asks for a reusable asset library: definitions, immutable versions,
publication, S3 storage, Django Admin upload, a child-facing resolver and an import path.
`catalog.ContentAsset` already is the platform's asset identity, keyed by the bundled manifest id
and the `Asset.slug` (ADR-030), and CLAUDE.md section 20 (ADR-033) forbids a second
catalog. ADR-034 left `PermissionsMixin` out, but publishing needs a permission beyond read
access. S3 is not provisioned (LAI-1002 is open). `GLTFLoader` fetches URLs without an
`Authorization` header.

**Decision.**
1. **The definition is `catalog.ContentAsset`**, extended with Django-owned fields (`display_name`,
   `description`, `category`, `tags`, `status`, `origin`, `default_version`, timestamps). It may be
   created in Django (`origin=DJANGO`, no release) as well as by the export. The importer still
   owns the content fields it imports and never touches the Django-owned ones.
2. **A new `apps/assets` app owns binaries**: `AssetVersion` (immutable once published, unique
   `(asset, number)`, unique `version_id` and storage key, database checks for the publication
   invariants), the validation service, the storage abstraction, the resolver and delivery. It
   is not a catalog: it has no identity of its own.
3. **Formats:** GLB, and self-contained glTF (embedded `data:` URIs only). No external URIs, no
   Draco or meshopt, no FBX, Blender, ZIP or RAR (no conversion pipeline exists).
4. **Storage:** an `AssetStorage` interface with S3 (new pinned dependency `boto3`), local and
   in-memory backends, chosen by `LAI_ASSET_STORAGE`. Keys are server-made and never reused;
   S3 writes use `IfNoneMatch` and a SHA-256 checksum.
5. **Permissions (amends ADR-034 item 3):** `ParentAccount` gains `PermissionsMixin` (groups and
   per-user permissions). The catalog admin keeps its role rules. Asset actions are Django
   permissions (`publish_assetversion`, `retire_assetversion` beyond add, change and view).
   `manage.py ensure_asset_roles` creates the "Asset editors" and "Asset publishers" groups.
   Superusers keep every permission. Parents still cannot sign in to Django Admin.
6. **Resolution:** `GET /api/v1/children/<child_id>/assets/?ids=` (child-scoped, parent token).
   It returns published versions only, with statuses `resolved`, `unavailable` (unknown, draft
   or unpublished, indistinguishable) and `retired`.
7. **Delivery:** self-authorizing URLs. `django` mode serves through a signed token and re-checks
   publication on every fetch (immediate revocation for new fetches). `s3` mode presigns the
   private object (valid until expiry; no revocation of issued URLs). Both reuse one URL per
   half-TTL window so browser caches hit. Signed CloudFront URLs are the planned next step.
8. **Frontend:** a Django-backed `AssetResolver` outside the engine folder, falling back to the
   bundled resolver; not wired into any scene (TR-10 does that).

**Consequences.** Adds `django.contrib.auth` group tables to real use and a `users` migration for
the permission relations. Adds `boto3` and its pinned transitive packages. The `asset-files`
route is the second route reachable without a bearer token (capability URLs for published
versions only). A model can be published without any source change, and the same version
serves every region that names its id.

**Acceptance (2026-10-25).** The implementation (AM-1 to AM-10) was checked against items 1 to 8
and matches them. Items 1 and 2: `ContentAsset` carries the Django-owned fields and
`apps.assets.AssetVersion` has the database checks. Item 3: validation refuses external URIs and
Draco or meshopt. Item 4: S3 writes send `IfNoneMatch` and `ChecksumSHA256`, and `boto3` is
pinned. Item 5: `PermissionsMixin`, the two permissions and `ensure_asset_roles` are in place.
Items 6 to 8: the resolver statuses, the two delivery modes and the bundled fallback exist. None
of this decision is still open. The following stay as separate follow-up work and do not reopen
it: the production delivery mode (`django` or `s3`, chosen when LAI-1002 provisions the bucket),
signed CloudFront URLs (AM-11), licence and source fields, and an `AdventureAsset` join model
(`docs/ASSET_LIBRARY.md` section 16).

**Amendment: admin preview (AM-10, 2026-10-25).** Item 7 (delivery) stays as it is, for gameplay
and published versions only. Staff inspect any validated, published or retired version through a
separate Django Admin route (`/admin/assets/assetversion/<pk>/preview/model/`). It needs a staff
session with `assets.view_assetversion` and a 10-minute signed token bound to the version and the
account. The token is sent in a request header, never in a URL. The route serves bytes only after
re-checking their SHA-256, and always streams them through Django, so no presigned URL is issued
for a preview. Draft and rejected versions are never served. The viewer is a Three.js bundle
(ADR-020: Three.js is the only renderer) committed as an admin static file, because the Django
image has no Node build step. No dependency was added. Detail: `docs/ASSET_LIBRARY.md` section 17.


## ADR-036: Native Android uses the Django API with Cognito bearer tokens; the game-only WebView uses a ticket-redeemed, child- and region-scoped game session cookie

Status: **Accepted by the owner 2026-11-29** (OD-4 of ADR-075). Proposed 2026-10-25 and
implemented on `feature/android-api-foundation` for LAI-ANDROID-API-001, at the Django API boundary
only. Detail:
`docs/android/ANDROID_API_CONTRACT.md`, `docs/android/ANDROID_AUTH_FLOW.md`,
`docs/android/ANDROID_GAME_LAUNCH.md`.

**Context.** The owner asked for the Django APIs a native Kotlin Android app needs. The native
app owns sign-in, the parent screens, child profiles, island and adventure selection, settings
and navigation. A WebView is used only for the standalone Three.js game. Cognito stays the
identity provider (ADR-024) and Django is the one backend (ADR-033). The API was bearer-only and
had no session or cookie authentication. A WebView page cannot hold a Cognito token safely: page
script can read it, and URLs and JavaScript bridges leak it.

**Decision.**
1. **Native screens use the existing bearer contract.** The Kotlin app sends
   `Authorization: Bearer <Cognito access token>` and provisions with `POST /api/v1/me/`, the same
   call the React app makes. There is no Android registration endpoint and no Android client in
   the code: a new Cognito app client is allowed only by adding it to
   `COGNITO_ALLOWED_CLIENT_IDS`.
2. **New client-neutral, read-mostly routes** on the canonical models: child profile list,
   create, read and update; child home; region and adventure discovery; inventory. Deleting a
   child stays blocked (`SensitiveActionBlocked`) until LAI-0602 and LAI-0209.
3. **Game launch is two steps, both bearer-authenticated.** `POST
   /api/v1/children/<id>/game-launches/` checks ownership, that the child is active, and that the
   region is visible to the child, then returns an opaque ticket. The ticket is 256-bit random,
   stored only as a SHA-256 hash, and expires after 60 seconds by default. The native app then
   redeems it with `POST /api/v1/game-launches/redeem/`. Redemption is one conditional UPDATE, so
   the ticket is single-use even under concurrent requests. It is bound to the same parent and
   re-checks the child and region. It returns the game session cookie and revokes the parent's
   earlier game sessions.
4. **The game session cookie** (`lai_game_session`) is HttpOnly, Secure, SameSite=Strict,
   host-only and `Path=/api/v1/`, with a 60-minute default lifetime. Only its SHA-256 hash is
   stored. It is checked again on every request: not revoked, not expired, parent and child both
   active.
5. **The cookie is accepted narrowly.** It is never a default authenticator. It authenticates
   only `GET /api/v1/game-session/`, `POST /api/v1/game-session/end/`, and the region play and
   asset routes that opt in through `GameRuntimeAccessMixin`. Even on those routes it reaches only
   its own child and region, including their sessions, attempts and offered quests. Everything
   else is the same 404 as a missing record. Account, child management, launch, progress,
   inventory, home and discovery routes answer it with 401. A structural test pins the list of
   routes that accept it.
6. **CSRF for cookie writes.** Every unsafe request needs the `X-LAI-Game-CSRF` header, an HMAC
   of the session derived with `SECRET_KEY`. Same-origin script reads it from
   `GET /api/v1/game-session/`, and there is no CORS. When the browser sends an `Origin`, it must
   be the API's own origin or one listed in `LAI_GAME_ALLOWED_ORIGINS`.
7. **Logout.** The game runtime calls `POST /api/v1/game-session/end/`. Native sign-out calls
   `POST /api/v1/game-launches/revoke/`, which ends every game session and voids unused tickets.
   Both responses clear the cookie, and the native app also clears the WebView cookie store.
8. **Server authority is unchanged.** The game runtime calls the existing play API. Answers are
   graded on the server, request bodies are closed, and nothing from the WebView can grant
   rewards, pick another child, or change privileges.

**Consequences.** This adds the first cookie credential the API accepts, limited by the rules
above. Django serves no game bundle. The standalone `/game/` entry point is a frontend
deliverable that does not exist yet, so `LAI_GAME_ENTRY_URL` names where it will be. Children
created through these routes live in Django's PostgreSQL. Launch routes are throttled (`LAI_GAME_LAUNCH_RATE`, default
30 a minute per account).

## ADR-037: The Django backend is released to one EC2 instance per environment from GitHub Actions through ECR and SSM, with GitHub OIDC and no stored AWS keys

Status: Accepted 2026-10-30, directed by the owner ("Automated GitHub to AWS EC2 Deployment").
Implemented in the repository on `feature/aws-ec2-auto-deployment`; **nothing is provisioned**.
Creating the stacks, the first release and every production release are owner-approved steps
(ADR-019 gates G1 account and region, G7 cost; production data still waits for G8 to G10).
Runbook: `docs/platform/DJANGO_EC2_DEPLOYMENT.md`.

**Context.** Django had a production image (ADR-034) and production settings but no host and no
release path. LAI-1003 (ECR and image build), LAI-1004 (dev EC2 and Docker deploy, with a migrate
step and a tested rollback) and LAI-1006 (monitoring) were open. The owner asked for a merge to
`main` to release Django automatically: test, build, push to ECR, deploy to EC2 through SSM,
migrate safely, verify health, and fail with logs and a reliable rollback. The React app is served by the
S3/CloudFront site; the asset library keeps its S3 storage (ADR-035).

**Decision.**
1. **One image, promoted by digest.** GitHub Actions builds `lai/Dockerfile` once per commit of
   `main`, tags it with the full SHA in one account-wide ECR repository (`lai/django`, immutable
   tags, scan on push, lifecycle rules) and deploys the **digest**, never a tag. Dev and prod run
   the same digest. The image carries `org.opencontainers.image.revision` and a
   `release-channel=release` label; the instance refuses an image whose labels do not match the
   requested commit (a local build cannot be released).
2. **The release logic travels with the image.** `scripts/aws/` and `deploy/ec2/` (compose file,
   nginx template) are copied into the image at `/app/deploy`. The SSM deploy document pulls the
   image, copies that bundle out and runs its `deploy-django.sh`, so the instance needs no source
   checkout and every release runs the scripts it was tested with.
3. **SSM Run Command, allowlisted.** Five SSM documents per environment (deploy, rollback,
   status, bootstrap, setup) are the only way in; no inbound SSH. Every parameter has a pattern or
   an allowed-values list, and the GitHub deploy role may send only deploy, rollback and status to
   its own instance. Exit codes separate application failures from SSM transport failures.
4. **GitHub OIDC, two trust subjects.** The image publisher role trusts
   `repo:<owner>/<repo>:ref:refs/heads/main` and can only push to the repository. Each
   environment's deploy role trusts `repo:<owner>/<repo>:environment:django-<env>`. Prod releases
   need the `django-prod` GitHub Environment's reviewers and run on manual dispatch until the
   repository variable `LAI_PROD_AUTO_DEPLOY` is `true`.
5. **Single instance, short interruption.** `t3.medium` (a parameter), Amazon Linux 2023,
   Docker Compose: gunicorn on a private network, nginx on port 8080 for the ALB only, ALB with
   ACM TLS and an HTTP redirect, a WAF rate rule on the admin login. A release replaces the
   containers in place: there is a brief interruption, and no zero-downtime claim is made.
6. **Database.** RDS PostgreSQL 16 in isolated subnets, encrypted, TLS required
   (`rds.force_ssl`, `sslmode=verify-full`), deletion protection, 7 (dev) or 14 (prod) days of
   backups, snapshot on stack deletion. Dev may instead run PostgreSQL in Docker on a retained EBS
   volume. Migrations run once per release with the new image before it starts; prod takes an RDS
   snapshot first when migrations are pending. Destructive operations (remove or rename a field or
   model, raw SQL) are refused unless a person dispatches with `allow_destructive_migrations`.
   Migrations are never reversed automatically: a rollback past applied migrations says so and
   marks the release record `manual_db_review_required`.
7. **Runtime configuration from AWS at release time.** Plain settings are SSM String parameters
   the stack writes; `DJANGO_SECRET_KEY` is a SecureString an operator writes; the database URL is
   built from the RDS-managed Secrets Manager secret. Values reach the container through a 0600
   env file, are never printed, and the settings module cannot be overridden from the store.
8. **Health and records.** `/api/v1/health/` stays the liveness probe; `/api/v1/health/ready/`
   (new) checks the database and pending migrations and is the ALB target check. A release is
   successful only when both pass through nginx with the expected image running; otherwise the
   instance rolls back to the previous healthy release. Every attempt is appended to a release
   history on the instance and mirrored to a versioned SSM parameter.
9. **No CORS.** Django keeps its same-origin design: the browser reaches it through
   the S3/CloudFront site, which routes `/api/` to Django (LAI-1005); the admin is
   used directly on `api.<domain>`.

**Consequences.** LAI-1003 and the repository side of LAI-1004 and LAI-1006 are done; their
acceptance on AWS is not, because nothing is deployed. The account gains three stacks and three
IAM roles (`docs/IAM_ROLE_AUDIT.md`). Recurring cost for one environment is roughly $90 to $110 a
month before tax and data transfer (runbook, "Cost"), above section 11a's Fargate estimate because
`t3.medium` is larger than a 0.25 vCPU task. Moving production to ECS Fargate (LAI-1007) later reuses the image, ECR,
OIDC, readiness probe and settings; only the release mechanism changes.

## ADR-038: Environment-selectable API authentication: Cognito in AWS, local Django sign-in for development, one Django user and authorization model

Status: **Superseded by ADR-040** (2026-10-31, owner-directed, LAI-AUTH-ROLLBACK). The
implementation was removed from the code; this section is kept as history and no longer describes
the system. Originally: Accepted 2026-10-30, directed by the owner (LAI-AUTH-DUAL). Merged to `main` on
2026-10-31 (`beebb6a`) after the full merge gate; Playwright acceptance was not run. Amends ADR-024 Accepted items 1 and 2 for
`AUTH_PROVIDER=django` only, and builds on ADR-034 (Django Admin's own session) without changing
it. Every AWS environment keeps ADR-024 unchanged.

**Context.** Running the React app or Treasure Rush against a local Django needed a Cognito user
pool and AWS credentials (docs/TREASURE_RUSH_LOCAL_DEV.md), only to obtain a
bearer token Django then verified. ADR-024 item 1 ruled out Django sessions and passwords, and
item 2 required a new security decision for any cookie API credential covering CSRF, cookie scope,
SameSite, HttpOnly, Secure, session lifecycle and deployment topology. This is that decision, for
local development.

**Decision.** Cognito and Django are interchangeable authentication providers for gameplay APIs,
but Django remains the authoritative application user and authorization system. Django Admin
retains Django session authentication independently.

1. **One setting.** `AUTH_PROVIDER` is `cognito` or `django`. Any other value fails at start-up.
   Local settings default to `django` only while `DEBUG` is on; without `DEBUG` it must be named.
   Production settings require `AUTH_PROVIDER=cognito` explicitly and refuse anything else
   whatever `DEBUG` says. The EC2 release fixes it in the compose file and the image (ADR-037), and
   `render-env.sh` refuses it from the parameter store. Test settings run `cognito`.
2. **One provider per process, no fallback.** The default DRF authenticator,
   `ApiAuthentication`, reads `AUTH_PROVIDER` per request and runs exactly one provider:
   `CognitoJWTAuthentication` (unchanged, ADR-024) or `LocalSessionAuthentication`. A credential
   for the other provider is ignored, so a Django session never authenticates the API under
   `cognito`, and a bearer token is not consulted under `django`. The game runtime cookie
   (ADR-036) is unchanged and still listed only by the runtime's own views.
3. **Same user, same rules.** Both providers set `request.user` to a `ParentAccount` (the existing
   `AUTH_USER_MODEL`). No second user model and no identity table: a local parent is a
   `ParentAccount` whose `cognito_sub` is `django-local:<username>` (no Cognito sub can have that
   form, as with the admin-only placeholder of ADR-034). Cognito parents keep their `sub` mapping
   and are never matched by email. No migration. Permissions, child scoping, play, progress,
   inventory and staff rules are the same code in both modes.
4. **Local sign-in.** `GET /api/v1/auth/csrf/`, `POST /api/v1/auth/login/` and
   `POST /api/v1/auth/logout/` exist only under `django` (a 404 otherwise). `GET /api/v1/me/` is
   "who am I" in both modes. Login checks only local parent rows with a usable Django password
   (`LocalParentPasswordBackend`, which also refuses everything unless `AUTH_PROVIDER=django`);
   admin usernames and Cognito parents cannot start a gameplay session, and an admin session does
   not authenticate the API even locally. Local parents are created only by
   `manage.py create_local_parent`, which refuses under `cognito`.
5. **Cookie and CSRF rules (ADR-024 item 2).** Django's own session and CSRF machinery, standard
   password hashing and validators. Cookies stay HttpOnly and SameSite=Lax; under `django` their
   path widens from the admin path to `/` so they reach `/api/`. Login, logout and every unsafe
   API request with a session pass Django's CSRF check (the `X-CSRFToken` header plus the Origin
   check); the token is read from `GET auth/csrf/`, never from a cookie. Login rotates the session
   key and the CSRF token; logout flushes the session. Cookies are not Secure because `runserver`
   is plain HTTP on loopback. Topology: the browser talks to the Vite dev server, which proxies
   `/api` to a loopback Django (TR-D14), so it is same-origin and needs no CORS.
6. **React.** `VITE_AUTH_PROVIDER` (default `cognito`) selects an auth adapter behind the existing
   `AuthProvider`: the Cognito adapter (unchanged behaviour) or the Django adapter (local username
   form, `credentials: 'same-origin'`, CSRF header). `django` needs `VITE_BACKEND=django` and
   `vite dev`; a build with it fails in `vite.config.ts`, so a deployed bundle cannot select it.
   Route guards and permission checks are not duplicated: Django decides every request.
7. **Out of scope.** Child-profile management in React is unchanged (LAI-0502 / LAI-0602); in
   Django sign-in mode a developer creates the child with `create_local_parent --child` and opens
   the island route by id. The Android app keeps Cognito (ADR-036); a local-backend variant is
   documented, not built.

**Consequences.** Local development needs no AWS account or Cognito pool.
Production is unchanged: a session cannot authenticate the API there, the local routes do not
exist, and a missing or wrong provider stops the process. The risk is a misconfigured deployment
selecting `django`; it is refused at four points (production settings, image default, compose
file, parameter store). Tests: `apps/users/tests/test_local_auth.py`,
`apps/core/tests/test_settings.py`, `tests/deploy/`, and the React adapter and form tests.

## ADR-039: Django is the authority for parent and child profiles in every build with the Django API; read-only audited Django Admin inspection

Status: Accepted 2026-10-31, directed by the owner (LAI-CHILD-001). Merged to `main`
on 2026-10-31; no production data moved. Amends ADR-034
and ADR-024 A4 for one thing only: read-only, permission-gated, audited inspection of parent and
child profiles in Django Admin.

**Principle.** Authentication identifies the parent; Django authorizes access to parent and child
resources and owns the associated application data. Which sign-in a build uses never decided
where profiles are stored; since ADR-040 the only sign-in is Cognito (the local Django session of
ADR-038 is withdrawn).

**Context.** Django already held `ParentAccount` and `ChildProfile` with ownership enforced by the
foreign key and the LAI-0403 harness, and served list, create, read and update (LAI-ANDROID-API-001).
The React app did not yet read and write profiles through Django, so a Django build had two
sources for the same child, and local sign-in could not manage children at all.

**Decision.**
1. In every React build with the Django API (`VITE_BACKEND=django`) all parent and child profile
   reads and writes go to Django: `GET/PATCH /api/v1/me/` and `/api/v1/children/`. Screens use
   hand-owned shapes (`react/src/features/child-profile/profileTypes.ts`), never a backend record
   type.
2. The profile source is selected by backend, never by sign-in.
3. Existing profiles in the retained legacy DynamoDB tables from the retired backend move only
   through a controlled import command: dry run by default, owner resolved from the recorded
   Cognito `sub` (never an email), legacy ids preserved, nothing overwritten, conflicts reported,
   idempotent, ids-only report.
4. Archival, not deletion: a parent deactivates a child (`active: false`), which keeps the
   profile, progress and rewards. Hard deletion of a child or account stays
   `403 sensitive_action_unavailable` until LAI-0209 (ADR-024 A3) and LAI-0602.
5. Django Admin may show parent accounts and child profiles read-only to active staff holding
   `users.view_childprofile` (superusers hold it). Nothing can be added, changed or deleted there.
   Shown: ids, the parent-child link, age band, reading mode, session length, the active and AI
   switches, whether a photo exists, timestamps. Never shown: nicknames, interests, the photo
   path, the Cognito sub or local username, password hashes. Every list and detail view logs one
   `lai.admin_audit` line with the staff and record ids. Child-owned gameplay records stay off the
   admin.
6. Legacy profile photos stay in the retained legacy S3 bucket from the retired backend. A Django
   build neither uploads nor shows them until LAI-1103 moves the objects.

**Consequences.** One source of truth per build. Treasure Rush and the other Django routes see the
same child ids the parent dashboard shows. The admin
change widens who can see child metadata, so the permission is granted to named staff only and
every read is logged.

## ADR-040: Cognito is the sole authentication provider for application users in every environment; Django authorizes, and native Django authentication serves Django Admin staff only

Status: Accepted 2026-10-31, directed by the owner (LAI-AUTH-ROLLBACK). Supersedes ADR-038.
Restores ADR-024 Accepted items 1 and 2 in every environment. Does not change ADR-034 (Django
Admin's own staff sign-in), ADR-036 (the game runtime cookie) or ADR-039 (Django is the profile
authority).

**Decision.** Cognito is the sole authentication provider for application users in every
environment, local development and tests included. Django remains responsible for application
authorization and uses native authentication only for Django Admin staff access.

1. **Gameplay and application APIs.** The only DRF authenticator is `CognitoJWTAuthentication`:
   a Cognito access token, verified for signature (JWKS), issuer, expiry, `token_use=access` and
   an allowed `client_id`. The verified `sub` resolves to the existing `ParentAccount`
   (`cognito_sub`, unchanged); Django's ownership rules (child scoping, LAI-0403) decide every
   request. The game runtime's ticket-redeemed cookie (ADR-036) is unchanged and listed only by
   the runtime's own views, after the Cognito authenticator.
2. **No provider switch.** There is no `AUTH_PROVIDER` or `VITE_AUTH_PROVIDER` setting, no
   dispatcher, no local parent password backend, no `/api/v1/auth/csrf/`, `/api/v1/auth/login/`
   or `/api/v1/auth/logout/` route, and no `manage.py create_local_parent`. A Django session
   never authenticates an API request, in any environment.
3. **Django Admin.** Unchanged (ADR-034): staff sign in with an admin username and Django
   password through `AdminPasswordBackend`, the only Django authentication backend. Its session and
   CSRF cookies stay scoped to the admin path, and an admin session does not authenticate the API,
   even for a staff account that is also a parent.
4. **React.** Cognito (`react/src/lib/cognito`) is the only sign-in; the API client sends only the bearer
   token. `PATCH` and `DELETE` (added for ADR-039) are kept.
5. **Local development.** Needs a Cognito user pool and the three
   `COGNITO_*` settings for Django (docs/TREASURE_RUSH_LOCAL_DEV.md). Without them every API
   request is rejected (fail closed, as in ADR-024).

**Context.** ADR-038 added a local Django username and password sign-in for gameplay APIs so
local development would need no AWS. The owner decided on 2026-10-31 to keep a single
authentication provider for application users rather than maintain two, with their separate
cookie, CSRF and configuration surfaces.

**Consequences.** One authentication path to secure and test. Local development again needs a
Cognito pool. Any local database rows created by `create_local_parent` (`cognito_sub` starting
`django-local:`) can no longer sign in: no backend matches them and no Cognito token can carry that
`sub`. No migration was needed in either direction, and no AWS resource or deployed configuration
changed. A deployment that still passes `AUTH_PROVIDER` sets a variable nothing reads. Tests:
`apps/users/tests/test_cognito_only.py`, `apps/users/tests/test_authentication.py`,
`apps/core/tests/test_django_admin.py`.


## ADR-041: Islands, Places and 3D Areas: one optional 3D Area per Place, and Adventures launched from objects in it

Status: Accepted 2026-10-31. The owner approved decisions A to E and asked for them to be
implemented (LAI-0806, `feature/lai-island-place-3d-hierarchy`).

**Context.** The catalog already had the shape World > Location > Adventure, and the regions app
had `WorldRegion`, a seed-authored Three.js region inside a Location (ADR-033). People read these
inconsistently: the earlier admin catalog called Locations "islands" (ADR-031), and nothing stopped a
Location having several WorldRegions. Adventures could be started only from a Place page, or from
source-authored `START_ADVENTURE` objects in TypeScript manifests (ADR-032). A Django-served 3D
region could not start one.

**Decisions.**

- **A. Terminology.** People read World as **Island**, Location as **Place** and WorldRegion as
  **3D Area**: in Django Admin (verbose names, inline titles, column headers, help text), in
  child-facing copy, and in documentation. Model classes, table names, primary keys, content ids,
  API routes and API field names are unchanged (`region_id`, `locationSlug`, `/regions/`). The
  catalog migration `0004_island_place_labels` changes only label metadata and runs no SQL.
  Django records verbose names in migration state, so without it `makemigrations --check` fails.
- **B. 3D Area cardinality.** A Place has zero or one 3D Area. The database constraint
  `regions_one_area_per_place` (unique `WorldRegion.location`), `WorldRegion.clean()` and the
  admin all enforce it. A Place stays valid and usable without a 3D Area. The migration that adds
  the constraint first checks for duplicates. If it finds any, it stops, names the Places and
  changes nothing; `manage.py report_place_areas` gives the same report on its own. No 3D Area is
  ever deleted or reassigned automatically.
- **C. Adventure launching.** Adventures stay owned by their Place (`Adventure.location`). In a
  Place's 3D Area they are begun mainly from objects, through one shared abstraction:
  `regions.AdventureLaunchPoint`.
  - **What it is.** A row that binds an existing placement in the 3D Area (`entity_id`) to an
    Adventure of the **same Place**, with a presentation kind (NPC, chest, door or portal, sign
    or marker, other), a child-facing label and prompt, an order, and its own DRAFT, PUBLISHED or
    RETIRED status. It holds no position: where the object stands stays in the code-authored
    layout. It holds no executable or client-authored code.
  - **Cardinality.** One object may offer several Adventures (one per age band, for example), and
    one Adventure may have several launch points.
  - **Treasure Rush chests are excluded.** A `TreasureChest` cannot be a launch point, because
    its interaction is the chest challenge. A decorative chest that starts an Adventure is a
    prop placement of kind CHEST.
  - **Server checks, every time.** The region bootstrap lists only the published launch points
    whose Adventure is active, in the same Place, and for the child's age band.
    `POST /children/<id>/regions/<region>/launch-points/<launch>/start/` checks all of that
    again, then starts or resumes the session through the existing LAI-0601 service
    (`start_or_resume_session`). The game runtime cookie (ADR-036) cannot call it.
  - **Client.** The Django-served manifest turns each launch object into an interactive prop
    claimed by the existing `region-play` extension. NPCs show their Adventures next to their
    quests. The Adventure page takes a validated `returnTo` (only this child's own 3D Area path),
    so finishing returns to the 3D Area. The source-authored `START_ADVENTURE` interaction gets
    the same return path. It stays the TypeScript-manifest form of a launch point, not a second
    system.
- **D. Quest ownership.** Quests stay Island-owned (`Quest.world`) and may span Places. NPCs and
  objects in a 3D Area offer them as before (`WorldRegion.offered_quests`). No quest model or
  engine changed.
- **E. Editing scope.** There is no visual layout editor before LAI-0805 is resolved.
  - **Configurable in Django Admin:** a 3D Area's publication, through validating actions; its
    launch points (object, Adventure, wording, order, publication); and a read-only view of the
    code-authored layout.
  - **Not configurable:** placements, spawn points and positions, which stay in
    `treasure_rush_seed.py`. No spatial fields were added to the catalog (LAI-0304).

**Amended by ADR-047 (Accepted 2026-11-01).** Decision E's configurable list gains puzzle
parameters (per age band, within each puzzle kind's schema) and a 3D Area's copy and environment
settings, as versioned revisions. Positions, spawn points and placements stay seed-authored.

**Consequences.**
- The `regions` app is now registered in Django Admin. It holds content only, never child data,
  and the admin-registration guards were updated to allow it.
- New endpoint `GET /children/<id>/islands/` returns Island > Place > 3D Area for the child.
  `autoSelectIslandId` is set when exactly one Island is available, and the React travel deck
  then skips the Island choice.
- The region bootstrap gains `launchPoints`, an additive change. `/regions/` is unchanged.
- Treasure Cove gains one placement, the bridge signpost (bundled `signpost` prop), with one
  launch point per age band for Pirate Builder Bay's bridge adventure.
- **Known gap.** In a build with `VITE_BACKEND=django`, the step-adventure runner is not yet
  Django-backed. The Django answer engine (LAI-0601) records no world changes, skill evidence or
  quest progress yet, and React has no Django-backed runner. So a launch creates the Django
  session and opens the Adventure page, but steps played there are not recorded in Django. A
  Django step-adventure client is follow-up work (LAI-0806 notes).

## ADR-042: Game assets and child photos use separate private S3 buckets; Django's child profile subsystem owns the photo bucket and the asset library owns the asset bucket

Status: Accepted 2026-10-31 by the owner for implementation in code and infrastructure
definitions (LAI-0904, `feature/lai-0904-child-photo-storage`). Deployment, data migration,
bucket deletion, merging and pushing were not approved.

**Context.** The retired backend kept child profile photos and admin-uploaded models in one
bucket, separated only by path rules. The Django asset library already
has its own private bucket, `LaiAssetStorage-<env>` (ADR-035). LAI-0904 needed a home for photos
on Django. A child's photograph is personal data with different access, caching and retention
needs from published game content.

**Decisions.**

- **Two buckets.** `LaiChildPhotos-<env>` (`lai-child-photos-<env>-<account>-<region>`) is a new
  CDK stack beside `LaiAssetStorage-<env>`. Neither Django policy reaches the other bucket's
  prefix, and production settings refuse a photo bucket equal to the asset bucket.
- **Ownership.** The child profile subsystem (`lai/apps/users`: `ChildPhoto`, `photos.py`,
  `photo_storage.py`, `photo_validation.py`) owns photos. The asset library's publication,
  versioning and delivery workflow is never used for them.
- **Photo bucket controls.** All Block Public Access settings, ACLs disabled, TLS 1.2 or newer
  only, SSE-S3, versioning, no CDN, no CORS by default, retained on stack deletion. Lifecycle:
  noncurrent versions expire after 7 days, orphaned delete markers are removed, incomplete
  multipart uploads are aborted after 1 day.
- **Access.** Django authorizes every photo operation through the owning parent. Clients get a
  presigned GET (300 s by default) or an authenticated API route, never a key or credentials.
  Uploads go through Django, which validates the JPEG structure and strips all metadata before
  storing. Keys are `children/<child uuid>/<photo uuid>`: opaque, with no personal data.
- **Retention.** Replaced and removed photos are deleted at once; versioning keeps them at most 7
  days (plus S3 lifecycle lag). No backup, replication or Object Lock. Django has no version
  rights; faster erasure is an operator action.
- **Legacy bucket.** The retained legacy S3 bucket from the retired backend stays unchanged until
  LAI-1204 retires it with explicit approval. LAI-1103 copies photos from it without modifying it.
  Because its objects are deleted with its stack, LAI-1302 depends on LAI-1204.

**Consequences.**

- `LaiDjangoEc2-<env>` attaches `lai-django-child-photos-<env>` to the instance role and writes
  `LAI_CHILD_PHOTO_STORAGE`, `LAI_CHILD_PHOTOS_BUCKET` and `LAI_CHILD_PHOTOS_REGION` to SSM. This
  is additive: no resource is replaced. `scripts/aws/provision.sh` creates the photo stack before
  the EC2 stack.
- Production Django runs with photos `disabled` until those parameters exist.
- React and Android still need a client for the Django photo API (LAI-0905).
  `ChildProfile.avatar_photo_key` is deprecated, and its removal is tracked with LAI-1103.
- The asset bucket is unchanged. Non-model asset kinds (textures, images, audio, animations) are
  tracked as AM-13 and will widen the asset policy's prefixes with the code.
- Open for the privacy review (G9): SSE-KMS with a customer-managed key, and whether hard
  deletion (LAI-0602) gets prefix-scoped version deletes.

Details: `docs/platform/CHILD_PHOTO_STORAGE.md`.

*Amended 2026-11-01 (owner-directed, AM-14 to AM-16); items 2 and 3 are superseded for staff asset administration by ADR-045 (2026-11-02): Django is the control plane for both
buckets.*

1. **Django authorizes every asset and photo operation.** Photos through the owning parent
   (unchanged). Assets through the Cognito `Admins` group of the verified access token, per
   request (ADR-024 A4; no API permission reads `is_staff`, ADR-034 item 4).
2. **Upload, deletion and publication are Django APIs.** Assets: `/api/v1/admin/assets/`
   (`lai/apps/assets/admin_api.py`) over the existing lifecycle services, the same rules Django
   Admin applies. Photos: `/api/v1/children/<id>/photo/`. Asset mutations are privileged
   administrative mutations, so they stay blocked (`SensitiveActionBlocked`) until LAI-0209's
   recent-authentication check exists (ADR-024 A3); reads work now.
3. **No client holds bucket credentials** or performs authenticated bucket operations: React and
   Android never upload to, list, delete from or sign for a bucket, after cutover. Until then
   item 7 applies.
4. **Private photo downloads may use short-lived presigned HTTPS URLs** (300 s by default),
   minted by Django only after authorizing that request. The response carrying the URL is
   `Cache-Control: private, no-store`; a client re-requests the URL when it fails or expires and
   never sends its bearer token to S3. Django byte-serving stays the `api` delivery mode for
   stores without presigning; switching photos to it needs a demonstrated security or operational
   reason.
5. **Published game assets may use CDN delivery** (AM-11, once LAI-1005's distribution exists).
   Today they use `django` delivery (ADR-035, docs/ASSET_LIBRARY.md section 8).
6. **Unpublished assets stay private:** never resolved, never given a delivery URL, never on a
   CDN. Photos are never published at all.
7. **Legacy storage stays as it is until cutover.** The retained legacy S3 bucket is not modified;
   LAI-1301 handles it after the migration (LAI-1103 for photos) and production cutover.

**Django-controlled access and direct S3 downloads are different things.** Control is Django
deciding, per request and with its own credentials, whether an operation may happen: every
upload, delete, publish and every URL issued. A presigned download is the one place a client
then talks to S3 directly, and only to read the single object Django named, until that URL
expires. Revoking access stops new URLs at once but cannot recall one already issued, which is
why photo URLs live 300 s and why retired assets keep `django` delivery (re-checked on every
fetch).

## ADR-043: Sensitive actions require a recent interactive Cognito sign-in, proven by the verified token's `auth_time`, a per-session anchor and a Cognito `GetUser` revocation check

Status: **Accepted by the owner 2026-11-29** (OD-4 of ADR-075). Implemented and unit-tested on
`feature/lai-0209-recent-auth` (2026-11-01); the live Cognito gate and browser verification are
still pending. Nothing deployed;
no Cognito resource or setting changed. Specification: `docs/platform/RECENT_SIGN_IN.md`.

**Context.** ADR-024 A3 required recent authentication plus a revocation-aware check, failing
closed, before account or child deletion, consent changes and privileged administrative
mutations, and blocked them (`SensitiveActionBlocked`) until LAI-0209 specified one. Child
deletion (LAI-0602) and the asset administrator API (AM-14) were built and waiting.

**Question checked first: does the Cognito flow give reliable evidence of recent interactive
sign-in?** AWS documents the access token's `auth_time` as the time the user completed
authentication, `iat` as the issue time, and `origin_jti` as the identifier tied to the refresh
token (checked by revocation). It does not state outright that a refreshed token keeps the
original `auth_time`. So `auth_time` is used, but not trusted alone, and the refresh case is a
live acceptance gate.

**Decisions.**

1. **Django decides, from the verified access token only.** Evidence: integer `auth_time` and
   `iat`, and `origin_jti`. `auth_time` must be at most `LAI_RECENT_AUTH_MAX_AGE_SECONDS` old
   (default 300; 60 to 900). Skew: `auth_time` up to 30 s ahead counts as now, more is refused;
   `iat` before `auth_time - 30 s` is refused; the window is never widened. Client-supplied
   timestamps are never read.
2. **A refresh never counts as a sign-in.** `AuthSessionAnchor` stores the first `auth_time` seen
   per account and `origin_jti` digest (SHA-256; no token data), recorded by `POST /api/v1/me/`
   after sign-in and by the first sensitive request. A later token from the same session with a
   different `auth_time` is refused. Anchors are pruned after 35 days.
3. **Revocation-aware, fail closed.** Cognito `GetUser` with the presented token (unsigned,
   token-authorized; no IAM permission; 3 s / 5 s timeouts, no retry). Revoked: 401. Different
   `sub`: 401. Unreachable, throttled, or the token lacks `aws.cognito.signin.user.admin`: 503
   `recent_auth_unavailable`.
4. **Status contract.** Stale or missing evidence is `403 recent_auth_required`, never 401, so
   clients do not refresh-and-retry or sign out. Authorization runs before recency (a
   non-administrator gets `permission_denied`), and recency runs before the child lookup (no
   existence leak). Another family's child is 404.
5. **One reusable permission, `RequiresRecentAuthentication`,** listed after the endpoint's own
   permissions. It now guards `DELETE /api/v1/children/<id>/` and every asset administrator
   mutation (create, upload, publish, default, retire, delete). `SensitiveActionBlocked` stays
   for sensitive actions not yet specified (account deletion, consent changes).
6. **Re-authentication is a real Cognito sign-in,** not a second authentication system and not
   a Django-held password: React signs the current session out and signs in again with Cognito
   (SRP) as the same account, asks for explicit confirmation, then retries the request once. No
   step-up token is minted: the fresh access token is itself the evidence.
7. **Django Admin is unchanged** (ADR-034, ADR-040): its staff session neither uses nor bypasses
   the guard.

**Consequences.** Child deletion and asset changes work through the API for a parent or
administrator who signed in within five minutes. Every sensitive request costs one Cognito call.
Android hosted-UI clients must request `aws.cognito.signin.user.admin` and use `prompt=login` to
re-authenticate. Open: the live Cognito gate (L1 to L6 in the specification), gate A6 (token
revocation setting), browser verification of the dialog, and a recent-sign-in step for Django
Admin's own asset actions.

## ADR-044: Django serves Chatty's companion and tutor turns through Bedrock Converse with a child-safety Guardrail

Status: Accepted (owner-directed 2026-11-01, Phase 7 brief; code and infrastructure definitions
only). Builds on ADR-019 sub-decision 9, ADR-024 (Cognito tokens), ADR-033 (one backbone) and
ADR-025 (privacy-safe logging). Details: `docs/AI_SERVICE.md`.

**Context.** Validation, fallback and audit writes for Chatty's companion and tutor turns ran in
the browser. Django is to become the authoritative AI backend for the web client and a future
Android client.

**Decision.**

1. A new canonical app, `lai/apps/ai`, owns the AI domain: versioned personas copied verbatim from
   the TypeScript personas, the response contracts and validators (proved equal to the TypeScript by the
   `ai-safety` golden vectors), authored fallbacks, a provider interface with a deterministic fake
   and a Bedrock client, one shared pipeline, and the `AIInteractionAudit` / `SafetyEvent` models
   (LAI-0306).
2. Two child-scoped endpoints, `.../ai/companion-turns/` and `.../ai/tutor-turns/`, return the
   React `{turn, source}` shapes. Every failure is a 200 with authored content.
3. Bedrock is called through Converse with the US geographic inference profile for Claude Haiku
   4.5 (`us.anthropic.claude-haiku-4-5-20251001-v1:0`; source us-west-1). Structured output uses
   `outputConfig.textFormat`, never tool use, because Guardrails do not assess tool-call
   arguments on Converse.
4. A dedicated Guardrail (`LaiAiGuardrail-<env>`) is mandatory for Bedrock: missing configuration
   fails closed (production refuses to start; elsewhere the turn falls back). PII is BLOCKED, the
   trace is off, and every intervention is a block. Untrusted client text is wrapped in
   `guardContent`.
5. Defence in depth stays in application code: server-derived age band and limits, input
   screening of client text, contract validation, a stricter Django output policy (boundary
   language and learning judgments on both routes), per-child rate limiting, and server-written
   audit rows and safety events with closed vocabularies only.
6. The AI never writes gameplay state. The endpoints write only `ai_*` rows.
7. Context comes from Django when the session runs on Django (`DJANGO_SESSION`); otherwise the
   client's authored fields are accepted as bounded, screened, untrusted input
   (`CLIENT_AUTHORED`), recorded on every audit row, until LAI-0709 removes that path.
8. The existing client-side companion and tutor integrations stay unchanged until LAI-0706 is
   accepted and LAI-0710 is approved.

**Consequences.** The rate limit is per process until a shared cache exists (LAI-0708). Known
prerequisites stay sparse until server mastery (LAI-0603).

**Amendment (owner-directed Phase 7 completion brief, 2026-11-01; code only).**

9. AI audit metadata is the second sanctioned exception to "no child-owned record in Django
   Admin" (after ADR-039's profile view): `AIInteractionAudit` and `SafetyEvent`, gated by their
   own view permissions, audited on every read, child UUID only, with a safety event's review
   status the only editable field.
10. Limits are enforced server-side in PostgreSQL counters shared by every process, with a
    runtime kill switch (`AIServiceControl`) and a global daily ceiling as the application's
    own cost cap. Redis is not introduced.
11. A third context source, `DJANGO_CATALOG`, voices published NPC dialogue from Django rows
    alone. `CLIENT_AUTHORED` stays available behind `LAI_AI_ALLOW_CLIENT_AUTHORED` until
    adventures run on Django sessions and stories are in the Django catalog.
12. The `ai.turn` log line is a positional, versioned schema (`v1`) read by CloudWatch metric
    filters in `LaiAiGuardrail-<env>`.

**Not decided here.** Live invocation and its cost, the Guardrail deployment, retention of audit
and safety rows (with LAI-0308, gate G9), admin review UI, and the cutover date.




## ADR-045: Django Admin owns staff asset authoring and lifecycle; React owns gameplay and parent screens and only consumes published assets; no React staff asset manager or administrator asset API

Status: Accepted 2026-11-02 (owner-directed; development only). Branch `feature/asset-manager`.
Supersedes the ADR-042 amendment (2026-11-01) items 2 and 3 **for staff asset administration**, and
tasks AM-14 and AM-15. Builds on ADR-035 (versioned assets, private storage, signed delivery) and
ADR-040 (Django Admin staff authenticate with Django's own login; parents and children use
Cognito). The "Asset Manager" is now called the **Asset Library** (docs/ASSET_LIBRARY.md).

**Context.** The 2026-11-01 amendment made React the staff asset UI over a Cognito-`Admins`
administrator REST API, with Django Admin as a second path to the same services. Two staff
interfaces meant two permission models (Cognito group and Django permissions), two sets of
validation messages, an upload path through the browser to a mutation API, and a recent sign-in
guard only on one of them. Django Admin already had upload, validation, publish, retire, previews
and group-based roles (AM-5, AM-10).

**Decision.**

| Component | Responsibility |
|---|---|
| Django Admin | Asset creation, upload, metadata, versioning, publish, rollback, retirement, deletion of unpublished versions, administrative assignments |
| Django models and services (`apps/assets`) | Validation, lifecycle rules, storage integration, version authority |
| Django REST API | Read-only delivery of published asset metadata and file URLs (`/children/<id>/assets/`, signed file route) |
| S3 | Binary storage for models, images, textures and audio, private, keys made only by the server |
| React and Three.js | Resolve ids through Django and render published assets |
| React parent interface | Parent and child management, progress |

1. There is **no React staff asset manager** and **no administrator asset REST API**. They were
   removed (AM-14, AM-15): the routes, nav entries, upload wizard, "Game assets" hub, the
   `djangoAssetAdmin` client and their tests. A test asserts no `api/v1/admin/` route exists and
   that no source imports the removed modules.
2. Staff authorization is Django's: `is_staff` plus model permissions via the groups from
   `ensure_asset_roles`, checked server-side on every admin view and action. Unauthenticated users
   and parents or children (Cognito principals) cannot reach it.
3. Non-model assets (textures, images, sprites, audio) are first-class (AM-13): validated by
   content, stored under `assets/<models|images|audio>/`, previewed in Django Admin and delivered
   through the same resolver. The kind of a definition decides the accepted family.
4. Publishing is authoritative in Django; React never picks a version because a file exists.
5. LAI-0209 (recent sign-in) no longer applies to asset mutations because no Cognito-token asset
   mutation exists. It still guards child deletion and future sensitive parent actions. A
   recent-sign-in step for Django Admin is not implemented and not claimed.
6. Reusable non-administrative code is kept: the Three.js loaders and cache, the Django resolver
   adapter, texture and audio helpers, the bundled-manifest fallback, Treasure Rush loading, and the
   Django Admin 3D preview bundle (built from `react/src/features/assets/preview/`).

**Consequences.** One staff surface, one permission model, one audit trail (admin history).
Administration needs Django hosted (LAI-1004); until then assets are managed by running Django
Admin locally against the configured storage. Open: the asset bucket and policy deployment, a
browser pass of the admin screens, live S3 verification (AM-16), and optional admin-side
re-authentication.
## ADR-046: AI Question Studio is a staff-only Django app that drafts questions through the ADR-044 model client and serves published questions through the existing challenge and grading path

Status: Accepted (owner brief 2026-11-02, Phase 28; accepted the same day with "proceed as proposed"). Builds on ADR-019 (Python owns
learning rules), ADR-033 (one Django backbone), ADR-034 (Django Admin) and ADR-044 (Django AI
service). Details: `docs/AI_QUESTION_STUDIO.md`.

**Context.** Treasure Rush challenges are parameterised integer generators, not stored questions,
and there is no question bank, no Django grade taxonomy, and no staff-scoped AI path. Staff need
to author larger, varied question sets with AI help without any unapproved text reaching a child.

**Decision.**

1. A new Django app, `lai/apps/question_studio`, owns the question bank: questions, immutable
   published revisions, generation batches, validation reports and review events.
2. Generation reuses the ADR-044 `ModelClient` and settings. Studio batches record model, prompt
   version, tokens and estimated cost on the batch; they do not write child-keyed
   `AIInteractionAudit` rows.
3. Generation, validation, approval and publishing are separate staff operations behind Django
   permissions. Bedrock never grades a child's answer; Django does.
4. Published integer-answer questions are served to Treasure Rush as `MathChallenge` snapshots
   through the existing `ChallengeAttempt` path, with an additive `MULTIPLY` operation and a
   nullable bank revision reference. An empty pool falls back to `ChallengeSpec` generation.

**Relation to ADR-033.** The question bank is content authored in Django Admin and kept in
PostgreSQL, not imported from the content export. That is a deliberate, bounded exception: it is
not catalog content, it adds no second catalog, loader or progress model, and it reuses
`ChallengeAttempt`, `grade_answer` and `SkillEvidence`. `LearningObjective` rows still arrive only
through the export, so a question can be served only for a skill the export already holds.
The owner confirmed this exception on 2026-11-02.

**Not decided here.** A task queue for long batches, a Django curriculum for grades above 2,
text-stem question delivery to children, and live Bedrock acceptance (LAI-0705).

## ADR-047: Django Admin is the authoritative content authoring system; the TypeScript export stays the initial import and migration path and never silently overwrites administrator edits

*Drafted and accepted as ADR-043 on `feature/adr-043-django-content-authoring`; renumbered ADR-047
when `main` was merged into the branch (2026-11-02), because `main` had already assigned ADR-043
to the recent sign-in guard (LAI-0209). The living documents were renamed in the 2026-11-02
audit; comments in `lai/` and `react/src` were renamed by LAI-0819 (2026-11-03). Three
historical migrations keep "ADR-043" in their docstrings and stored notes: it means this
decision there. The owner answers below keep their original labels
(ADR-043-Q1 to Q4) as ADR-047-Q1 to Q4.*

**Relationship to ADR-045 and ADR-046 (clarified 2026-11-02, no decision changed).**
- ADR-045 gives Django Admin staff asset authoring; ADR-047 gives it staff content authoring.
  Together they make Django Admin the only staff authoring surface: no React staff page authors
  assets or content (LAI-0802 revised accordingly). Content references assets by stable id
  only (decision I).
- ADR-046's Question Studio keeps its own draft, review, approval and publication lifecycle for
  authored questions; it is not a `ContentRevision` kind and ADR-047 does not replace it. At a
  chest, a published Question Studio question with a usable pool is chosen first; otherwise the
  chest's challenge spec is used as pinned by the session (LAI-0813). Both lifecycles share the
  child-facing text safety checks (`apps.ai.content_safety`) once LAI-0818 lands.

Status: Accepted 2026-11-01 by the owner, with the answers to the four open questions and the
acceptance requirements recorded at the end of this section. Impact assessment and build
status: `docs/platform/DJANGO_CONTENT_AUTHORING.md`. Merging, pushing and deploying were not
approved.

**Context.**
- ADR-019 sub-decision 8 (amendment, 2026-10-24) already makes Django the content authority. It
  left a transition in place: the TypeScript content modules stay the authoring input until a
  cutover task makes Django Admin the editing surface. This ADR is that cutover decision.
- Today an import overwrites every content field of an existing row (`catalog/importer.py`
  `_upsert`). Django Admin can change only `active` and `sort_order` on catalog rows, and only
  publication on 3D Areas and launch points (ADR-041 E). Dialogue, quest stages, hints, reward
  rules and challenge settings can be changed only by editing TypeScript and re-importing.
- ADR-033 items 3 and 4 route all non-spatial content through the export and keep region rows
  and `ChallengeSpec` seed-authored. TR-D3 (admin-authored content as authoritative) was not
  adopted.
- The owner wants Django Admin to become the content management system for the whole platform:
  Treasure Rush, Storykeeper Castle, Firepeak Volcano and later adventures. Firepeak Volcano
  ("The Volcano Awakens") is the first consumer, and it needs editable dialogue, stages, hints,
  educational copy, puzzle parameters, rewards and unlock conditions.

**Decisions.**

- **A. Authority.**
  - After a record is imported, its published Django revision is the authoritative content. In
    every build with the Django API, React and the engine read published content only through
    Django APIs.
  - The TypeScript modules become import input only. React gains no editable content source.
- **B. What is authorable in Django Admin.** These record kinds become authorable:
  - Islands, Places, Adventures and Adventure steps.
  - Quests, including stages, objectives, branches, prerequisites and completion. The existing
    quest engine evaluates them unchanged.
  - NPC definitions, including dialogue.
  - Items, collectible sets and reward rules.
  - Learning objectives.
  - Challenge specs (`education.ChallengeSpec`).
  - A 3D Area's copy and environment settings (the non-spatial part of `WorldRegion.scene`).
  - 3D Area puzzles (decision F) and Adventure launch points (already editable, ADR-041 C).

  Out of scope:
  - Spatial coordinates and placement stay seed-authored (decision H).
  - Mechanics stay code (decision F).
  - Model binaries stay with the Asset Manager (decision I).
- **C. One revision model, on the existing rows.**
  - Each authorable row keeps its identity: its existing table, id, foreign keys and `active` /
    `sort_order`. Its content lives in immutable revisions in one shared `ContentRevision` table.
    This mirrors the Asset Manager's `AssetVersion` (ADR-035) rather than adding a second
    publishing system.
  - A revision holds the record's JSON body in the export's own shape, so the existing JSON
    Schema (`content/schema/content.schema.json`) and the importer's per-record checks validate it.
  - A revision has a status (`DRAFT`, `PUBLISHED`, `SUPERSEDED`, `DISCARDED`), an origin
    (`IMPORT`, `ADMIN`, `ROLLBACK`) and the content release it came from, if any.
  - It records who created it and who published it, and when.
  - At most one revision per record is the current published one (a partial unique constraint).
  - Publishing writes the projected columns (`title`, `age_bands` and so on) and `source` from
    the published body, in the same transaction. Every existing query, service and API keeps
    working unchanged.
  - `ContentStatus` (DRAFT, PUBLISHED, RETIRED) stays the publication vocabulary for
    seed-authored rows. Catalog `active` stays the switch that shows or hides a record.
- **D. Validation and publishing.**
  - A draft is checked against the record kind's JSON Schema whenever it is saved.
  - Publishing re-runs the full validation in one transaction and refuses with every problem
    listed. Full validation covers the schema, every reference (quests to items, change keys
    and adventures; reward rules to items; launch points to Adventures of the same Place; asset
    ids to `ContentAsset` of the right kind) and the existing model `clean()` rules.
  - It also enforces CLAUDE.md copy rules: maximum lengths per age band, no em dashes in
    child-facing text, and plain text only (no markup or URLs).
  - Publishing is atomic and permission-gated through Django groups (ADR-034, ADR-035), with
    separate permissions to edit a draft and to publish.
  - Every publish, rollback and retirement is recorded in the Django admin log and on the
    revision itself.
- **E. Versioning and rollback.**
  - Published revisions are never edited or deleted.
  - Rollback publishes an earlier revision's body as a new `ROLLBACK` revision, so history only
    grows and every state can be explained.
  - A session that has started keeps the rules it began with. Gradable content (puzzle
    solutions, challenge parameters) is snapshotted on the attempt or session, as
    `ChallengeAttempt` already does. A mid-adventure publish therefore cannot change what the
    child's current attempt is graded against.
  - A record referenced by an open session cannot be retired without an explicit confirmation
    that names those sessions.
- **F. Mechanics in code, parameters in Django.**
  - Puzzle mechanics are a closed registry of kinds in code: for example `OBSERVE_FEATURES`,
    `PLACE_PLATFORMS`, `VALVE_SEQUENCE` and `COLLECT_OBJECT`.
  - Each kind has a Python parameter schema (types, ranges, per-age-band values) and a Python
    grader. The Three.js side renders the same kind and reads only validated parameters.
  - Django Admin edits parameters only within that schema.
  - Puzzle objects refer to seed-authored placements by `entity_id`.
  - The server grades every solution. The engine still never validates answers or awards
    progress (ADR-020 item 6).
  - A new puzzle kind is a code change, reviewed like any other.
- **G. Age bands.**
  - Copy, hints, explanations and parameters that vary by age band are keyed by band inside the
    revision body, with an explicit list of supported bands. Adding a band later means adding
    keys, not rewriting content or code.
  - An adventure does not appear for a band it does not list.
  - Supporting ages 9 to 12 is a separate, platform-wide age-band decision and is not made here.
- **H. Spatial layout unchanged.**
  - Positions, spawn points, colliders and placements stay seed-authored. LAI-0805 is not
    widened into a visual world editor.
  - Admin shows layout read-only, as now (ADR-041 E).
- **I. Assets unchanged.**
  - GLB and glTF binaries, versions and publication stay with the Asset Manager (ADR-035).
  - Content references stable asset ids only, validated against `catalog.ContentAsset`.
- **J. Import and administrator edits coexist.**
  - Each authorable row gets an `authority` field.
    - `EXPORT` while every published revision came from an import.
    - `DJANGO` once an administrator publishes an edit.
  - `load_content` keeps working for initial imports, new records and migrations, with these rules:
    - A new record is created with an `IMPORT` revision, published, as today.
    - An `EXPORT`-authority record whose exported body changed gets a new `IMPORT` revision,
      published (history kept, rollback possible).
    - A `DJANGO`-authority record is never changed by an import. The release report lists it as
      "kept: administrator edits", flagged when the export differs.
    - `--force` re-imports an unchanged digest as before. It never overrides `DJANGO` authority.
  - An administrator can take an exported version deliberately. The audited admin action "Use
    the exported version" creates a draft from the export record, which is then published
    normally.
  - Nothing is silently overwritten, and nothing is deleted, as today.
- **K. Delivery.**
  - Child-scoped read endpoints serve only published, active content for the child's age band:
    the existing region bootstrap, extended, plus the catalog reads already planned as LAI-0503.
  - Responses carry the published revision ids, so clients can cache and support can explain
    exactly what a child saw.
- **L. Moving content between environments.**
  - `manage.py export_content` writes published revisions in the existing export format. A
    later task promotes administrator edits from one environment to another through the same
    import rules.
  - Until that exists, administrator edits stay in the environment where they were made.

**Supersedes and amends.**
- Carries out ADR-019 sub-decision 8's authoring cutover, for builds with the Django API.
- Amends ADR-033:
  - Item 3: the export stays the initial and migration path, not the only one.
  - Item 4: `ChallengeSpec` and region copy become admin-authorable; layout stays seed-authored.
- Amends ADR-041 E: puzzle parameters and region copy join the configurable list; positions do not.
- Adopts TR-D3 for content only, never for layout.

**Alternatives considered.**
- Editing `source` in place: an import would overwrite it, and it has no history or rollback.
- Draft and published columns on every model: about a dozen models would each carry duplicated
  schema and publishing code.
- A third-party CMS (Wagtail or similar): a new dependency and a competing content system.
- Keeping TypeScript as the only authoring surface (status quo): authors need a code release
  for every wording change.

**Owner answers (2026-11-01).**
- **ADR-047-Q1, permissions.** One authorized administrator may both edit and publish. The edit
  permission and the publish permission stay separate so an approval workflow can be added
  later. Every publish records the publishing administrator and the time.
- **ADR-047-Q2, imports.** An import publishes changes automatically only for records that are
  still export-owned and have never been taken over in Django Admin. Once an administrator
  publishes an edit, the record is Django-owned, and no import overwrites it silently. Every
  import produces a report of created, updated, skipped and conflicting records. Existing command
  behaviour is kept where compatible, and any change is documented.
- **ADR-047-Q3, retention.** Every published version is kept permanently and is immutable.
  Rollback creates a new version. Drafts are kept too. Any draft cleanup policy needs a separate
  decision.
- **ADR-047-Q4, localization.** Content is English-only for the first release. Schemas leave
  room for locales later; no multilingual editing or translation workflow is built now.

**Acceptance requirements (owner, 2026-11-01).**
1. Session version pinning (LAI-0813) is mandatory. It must be implemented before Django Admin
   can publish content that affects active child sessions. An active session keeps the
   dialogue, puzzle configuration, grading rules and other content versions it started with.
2. Child-owned progress records are not exposed in Django Admin. LAI-0815 stays separate and
   deferred, pending its own authorization and privacy decision.
3. The TypeScript export and `load_content` stay the path for initial imports and migrations.
4. Django is authoritative for published content after import. Builds that use the Django API
   read that content through Django APIs.
5. 3D layouts stay seed-authored. No visual world editor is built under ADR-047.
6. The Asset Manager keeps owning GLB models and their published versions.
7. Puzzle mechanics stay in code. Their validated, age-specific parameters are editable in
   Django Admin, and the server's grading is authoritative.
8. Treasure Rush, the quest engine and the step-adventure workflows keep working.

**Implementation notes (2026-11-03, LAI-0818 and later P1 tasks; no decision changed).**
- Decision D's "permission-gated through Django groups" is enforced in the authoring service as
  well as the admin, so a direct service call cannot bypass it. Statuses `SUBMITTED` and
  `REJECTED` were added to decision C's list for the review step. An optional independent
  approval (`LAI_CONTENT_INDEPENDENT_APPROVAL`, off by default) stays an owner setting and does
  not reverse ADR-047-Q1.
- Raw JSON editing of a whole body is a third permission, `catalog.edit_content_json` (group
  "Content developers"); the default editor is the structured form (decision B).
- Decision K's revision ids are in the child-scoped content reads (`docs/PLAY_API.md`).
- Decision L is `export_content` plus `load_content`; see
  `docs/platform/DJANGO_CONTENT_AUTHORING.md` section 14.7 for the promotion and rollback steps.
## ADR-051: Castle room discovery is a `WorldChange` behind a child-scoped Django endpoint, with no new model, and a secret room is refused exactly like a room that does not exist

Status: Accepted (owner, 2026-11-03: "store discovery persistently in Django/Postgres, scoped to
the child; keep React responsible only for displaying and caching the state"). Builds on ADR-033
(one Django backbone) and ADR-019 (Python owns the rules). Contract: `docs/PLAY_API.md`, "Storykeeper
Castle room discovery".

**Context.** The castle map (SC-R03-06) needs to show which rooms a child has explored, across
sessions and devices. The castle's layout is still a TypeScript manifest (ADR-033, LAI-0805), but the
fact that a child has been somewhere is the child's own durable progress, and it must not live only in
the browser.

**Decision.**

1. A discovery is an ordinary `WorldChange` on the canonical progression backbone:
   `location_slug` `storykeeper-castle`, `change_type` `ROOM_DISCOVERED`, `change_key`
   `castle-room:<roomId>`, written by the existing idempotent `record_world_change`. **No new model,
   migration or table.** A world change is already durable, child-scoped, unique per child and key, and
   append-only, and ADR-033 forbids a second progress model for one feature.
2. One child-scoped, bearer-only endpoint, `GET` and `POST children/{id}/castle/rooms/`
   (`lai/apps/game_sessions/castle_views.py`). The body is closed and carries only a room id; the
   server decides which ids it accepts, from `lai/apps/regions/castle_rooms.json`, which the client's
   `CASTLE_ROOM_IDS` shares and a Vitest test keeps in step.
3. **A secret room is refused exactly like a room that does not exist.** A room that names a secret
   (today `secret-chamber`, behind the tapestry nook) is recorded only once the discovery it depends on
   is on the child's `WorldState`. Before that, the server answers with the identical `404 not_found`
   an unknown room gets, and the list never names it, so the endpoint cannot be used to learn that a
   secret exists.
4. React only displays and caches. It reads the saved list once, marks each room entered for the visit,
   and records each new room once. **Any refusal, a missing Django API in the build, or a network
   failure means "not saved", never an error a child sees.** In a build without the Django API the map
   still works for the visit and nothing is saved.

**Consequence, resolved by SC-R04-00 (2026-11-03).** The nook discovery used to be written only
through the browser client, so in Django mode the server could not see it and a secret-room
discovery was never persisted. Django now has the authoritative discovery record (`POST` and `GET
children/{id}/discoveries/`, `docs/PLAY_API.md`) on the existing `WorldState.discovered_objects`, with
no new model. In Django mode the client asks the server first and treats its answer as the
authority; it merges the server's list into what it reads; and it tells the server about secrets
found before Django mode. A build without the Django API, or a server failure, falls back to the
client-side path unchanged.

**Not decided here.** Granting anything for exploring (nothing does), a Django-administered castle
layout (LAI-0805), and moving the discovery write path to Django (the ADR-019 cutover).

## ADR-050: Django owns sound cue definitions, assignments and published sound releases; games read a read-only manifest and resolve audio through the existing asset resolver

Status: Proposed 2026-11-02 (development only; needs owner acceptance). Branch
`feature/sound-manager` (SM-P2). Builds on ADR-035 (versioned, privately stored, signed assets),
ADR-041 (Island, Place and 3D Area), ADR-045 (Django Admin owns staff authoring; React only consumes
published content) and ADR-020 (the game engine emits typed events and does not call backends).
Also records the Phase 1 Sound Manager decisions SM-D1 to SM-D6 (`docs/audio/SOUND_MANAGER_ARCHITECTURE.md`)
as one decision. Details: `docs/audio/PHASE_2_ASSET_INTEGRATION.md`.

**Context.** Phase 1 shipped a React playback engine with sounds named by stable ids and no way to
say which sounds exist, how loud they are, or where they play. Asset files already have a complete
Django lifecycle (upload, validation, immutable versions, publish, retire, rollback, signed
delivery) but games name files, not sounds. Without a decision, each game would carry its own sound
table in TypeScript, edited by developers and deployed with the app.

**Decision.**

1. **Django is authoritative.** Which sounds exist, their mix settings and where they play are Django
   data edited in Django Admin by staff with Django permissions. React has no staff screen and no
   write endpoint (ADR-045). Games read only published data.
2. **Sound cues are separate from audio files.** A `SoundCue` is a logical, stable name
   (`sfx.chest.open`) plus playback settings that points at a `catalog.ContentAsset` of kind `audio`.
   The binary, its versions, validation, storage and delivery stay entirely in the Asset Library.
   Cue identity is never an object key, so a file can be replaced without renaming the sound, and a
   sound can be renamed in the registry only by making a new cue.
3. **Assignments use the existing hierarchy and identities.** A `SoundAssignment` attaches a cue to
   a closed set of events on a target (scope, adventure, quest, NPC, object, chest, reward) inside
   an Island, Place or 3D Area scope, using real foreign keys for scope and existing content ids for
   targets. The vocabulary is a table in code; nothing is evaluated. For the same target, event and
   channel the deepest scope replaces a more general one.
4. **Publishing is an immutable release.** Cues and assignments are a working copy. Publishing
   validates all of it and freezes it into one `SoundRelease` that pins each cue to an exact
   `AssetVersion`. Exactly one release is live; creating one is atomic; rollback re-publishes an
   earlier snapshot as a new release. Asset versions are already immutable, so no second version
   system is introduced.
5. **A read-only manifest reaches React.** `GET /children/<id>/audio/manifests/{islands,places,regions}/<id>/`
   returns the sounds and assignments for a scope from the live release only, with a content
   `revision` and no url. Each sound names its audio as `asset-id@version`; the client resolves that
   through the existing child-scoped asset resolver, which issues fresh signed urls. Authorization is
   the existing child scoping.
6. **React adapts, it does not own.** A framework-free manifest sync registers the definitions into
   the Phase 1 Sound Manager under its own owner and resolves audio through the shared Django
   resolver. The engine, channels and lifecycle are unchanged.
7. **Playback decisions made in Phase 1 stand:** Web Audio for mixing, streamed elements for long
   audio, no third-party audio library, one shared manager per page, scopes for per-game cleanup.

**Alternatives rejected.** Putting playback settings on the asset (couples a reusable file to one use
and cannot name a sound separately from its file). A React sound editor (ADR-045). Storing a sound
table in TypeScript (needs a deploy for every change). Serving signed urls inside the manifest
(expire inside caches). Per-cue publish state (a live cue could change under a child between edits).
A new version table for sound configuration (assets are already immutable).

**Consequences.**

- Adding a sound needs no deploy: upload and publish the file, add a cue and an assignment, publish a
  release. A child sees it on the next manifest load.
- A retired asset silently removes its sound from the live manifest and blocks the next publish until
  fixed; the game continues without it.
- Publishing is library-wide. Per-Island releases remain possible later.
- Backward compatible: one new app and migration, no existing table changed, Phase 1 contracts only
  extended with optional fields. A build without the Django API has no manifest and plays only
  sounds the application registers itself.
- Not verified audibly or in a browser; live AWS and a deployed Django are untouched.

**Acceptance.** Remains Proposed until the owner accepts it. Development proceeded under the Phase 2
brief; nothing is merged to `main` or deployed.



## ADR-048: Spatial audio is a panner on the Sound Manager's one AudioContext; emitters and zones are reusable and Three.js-free; Django configures distances and zone beds

**Status.** Proposed (2026-11-03, `feature/sound-manager`, SM-P7). Development only; not heard.

**Context.** Treasure Rush and the Three.js worlds were silent in space. A positional layer must not
create a second audio system, a second `AudioContext` or a second mix, and games must keep working
when audio fails.

**Decision.**

1. **One engine, one context.** A positional voice is `source -> gain -> PannerNode -> channel`.
   Master, channel, mute, reduced intensity, ducking, scopes and handles apply unchanged. We do not
   use `THREE.AudioListener` or `PositionalAudio`, which would own a context or listener.
2. **Plain data at the boundary.** Positions are `[x, y, z]` metres; Three.js is reached only through
   structural adapters that read `matrixWorld`, so the audio package imports nothing from `three`.
3. **Emitters read positions through functions** and hold no scene object; they are range-aware,
   allocation-free per frame and removed with their source or scope.
4. **Zones are a reusable resolver** (priority, recency, fallback) over the shared crossfading
   director; games report enter and exit, the zones pick the bed. The Three.js engine gained a
   `PlayerLeftZone` event for exits (additive).
5. **Django owns staff settings.** Cue-level positional mode and distances, a `zone` assignment
   target and a priority; all optional in the manifest, schema version unchanged.
6. **Failure is silence or flat sound,** never an error: invalid options, unsupported engines and
   exhausted voices degrade, with diagnostics.

**Alternatives rejected.** Three.js `PositionalAudio` (second listener and context ownership).
HRTF panning by default (cost, unverified by ear). Per-frame React state for positions (re-renders).
A Django-administered spatial layout (ADR-033; layouts stay in TypeScript and the layout seed).

**Consequences.** Positional audio costs one panner per placed sound and a capped voice count.
Existing databases need `seed_treasure_rush` and a region publish to receive the Lookout zone.
Acceptance remains with the owner after an audible check.


## ADR-049: Django owns speech synthesis through Amazon Polly behind a fake-able client; games speak only server-approved references; React plays through the Sound Manager's voice channel

**Status.** Proposed (2026-11-03, `feature/sound-manager`, SM-P8). Development only; a fake Polly
client, a fake engine and an in-memory store are all that has run. Live verification is open.

**Context.** Characters should be able to speak: Keeper Quill, Chatty, the tutor. Speech is text
leaving the system for a third party and audio reaching a child, so it must never speak anything the
server did not approve, must not need a browser credential, and must not make play depend on it.

**Decision.**

1. **Django synthesizes.** A small `PollyClient` interface with a deterministic fake and a lazy
   `boto3` client. `disabled` is the default; nothing enables live synthesis by itself.
2. **References, not text.** The API accepts a reference to an `ApprovedUtterance` (made from a
   validated AI turn, per child, short-lived), an enabled staff `SpeechLine`, or an authored NPC
   narration node. The text is re-checked with the AI output rules at request time.
3. **Voices are staff configuration** in Django Admin, limited to an explicit voice / language /
   engine table. Admin shows no text, keys or child ids for generated clips.
4. **Dedicated cache and store.** Cache key over text, voice, engine, language, rate, cache version
   and (for a child's AI text) the child. One synthesis per key under a database lock. Expiring
   objects, signed expiring delivery, purge on child deletion. Generated speech never enters the
   Sound Library automatically (ADR-050 stays the home of reusable audio).
5. **Operational limits and honest cost.** Per-child and global daily caps, a process concurrency
   gate, a kill switch, counts only in metrics, and a cost estimate that is labelled an estimate.
6. **React plays, it does not synthesize.** Clips play as temporary `voice` sounds in a scope, so
   child volume and mute, music ducking, spatial placement and cleanup are the Sound Manager's.
   Captions come first and do not depend on audio.
7. **Opt-in per world** through a speech binding; Keeper Quill's conversational lines may be
   positional (ADR-048), while narration and instructions are flat.

**Alternatives rejected.** Letting the browser call Polly (credentials, unrestricted text). An
open text-to-speech endpoint (abuse, cost, unsafe content). Speaking raw model output (bypasses the
guardrails). Browser speech synthesis (inconsistent voices, no server approval). Promoting every
utterance to the Asset Library (unbounded storage of children's dialogue). Word-level timing (no
timing data exists from this path).

**Consequences.** Speech works only where a world registers a binding and staff enable a voice.
Everything degrades to text. Cost depends on characters synthesized; the estimate must be checked
against the AWS bill. The voice table needs checking against current Polly documentation before
production. Not heard; no live AWS call was made.

**Acceptance.** Remains Proposed until the owner accepts it and the live verification gate passes.

## ADR-052: The Adventure Portal palette is the whole app's theme through tokens.css; the shells, homepage and landing page use Tailwind CSS 4 with a reference-only portal theme

Status: Accepted (proposed 2026-11-07; scope widened and owner-accepted 2026-11-10)

**Context.** ADR-023 limits Tailwind to `/admin/*`; everything else is CSS
Modules. The Adventure Portal & Learning Dashboard subproject (Trello AP-01)
asks for a Tailwind 4 design system: ocean, tropical, treasure, coral and
purple tokens; reusable accessible buttons, cards and progress indicators; a
child sidebar with mobile bottom navigation; and a distinct parent shell.

**The decision.**

- `src/features/portal/portal.css` is a second Tailwind entry built exactly
  like `admin.css`: the theme is `reference inline` (no custom property
  reaches `:root`, so tokens.css stays the only owner of `--color-*`),
  utilities come only from explicit `@source` paths, and the portal palette
  uses new names (`ocean-*`, `tropical-*`, `treasure-*`, `coral-*`,
  `purple-*`, `ink`, `paper`, `sand`) that collide with no token.
- Unlike admin, there is **no reset**: portal pages stand on global.css, and
  portal buttons keep the island's pressable lip (global.css owns shape and
  press, utilities own colour). global.css is unchanged.
- The components live in `src/features/portal/ui/` (`PortalButton`,
  `PortalCard`, `ProgressIndicator`) with their own `cn`; ADR-023 still bars
  child and parent code from `features/admin/ui`.
- **The portal palette is the app's theme (amended 2026-11-10, owner: "a full
  theme redress, not just one sub page").** `src/styles/tokens.css` carries the
  portal hexes: ocean-700 primary, tropical-700 accent and success, coral-700
  danger, treasure-800 warning, an ocean-50 page, portal fills, rounder radii.
  Every CSS Module reads the tokens, so every page (landing, auth, parent,
  child, adventures, 3D HUDs that use tokens) takes the theme at once.
  `tokens.test.ts` still checks every pair at WCAG AA.
- Tailwind is used where pages are rebuilt with portal components: the shells
  (`ChildShell` inside `IslandLayout`; `ParentShell` on every parent page:
  dashboard, account settings, child profile new and edit, child activity,
  story keepsakes, play together), the child homepage (`WelcomeHarbor`,
  `IslandExplorer`) and the landing page (`Home`). Other page content stays on
  CSS Modules and gets the theme through the tokens.
- `portalCss.test.ts` also fails if any file that uses the portal components or
  palette is missing from `portal.css`'s `@source` list.
- `portalCss.test.ts` compiles the file and fails on any non `--tw-*`
  custom property, any element selector, or any component text/background
  pair below WCAG AA (4.5:1), or a progress fill below 3:1.

**Consequences.** Three styling surfaces (CSS Modules, admin Tailwind,
portal Tailwind), sharing one palette: the token hexes and the portal names
must stay in step. The 34 hard-coded colours in CSS Modules (mostly 3D HUD
panels) do not follow the tokens. A portal file
outside the `@source` paths silently gets no utilities; the comment at the
top of `portal.css` says so.

**Acceptance.** Owner-accepted 2026-11-10 with AP-01, after reviewing the app-wide redress ("AP-01 is done"). Not yet merged to `main` or deployed.

## ADR-053: No platform-imposed play-time limits; the session-time control and calm stop are retired

Status: Accepted (owner, 2026-11-11; Trello "[LAI] Remove child gameplay time limits and forced
session cutoffs")

**Context.** MVP scope item 11 asked for "session time controls and a calm stopping point".
`ChildProfile.sessionMinutes` was a required, per-band-validated parent setting; a client-side
session clock (`react/src/features/session/`) showed a "good place to stop" note once it passed,
Storykeeper Castle staged the stop in the room, and Treasure Rush's region companion
**completed the child's session** when it passed. The owner decided that the platform must not
stop, count down, or nudge a child off the island for elapsed play time.

**Decision.**
- No playtime enforcement anywhere: no countdown, no stop note, no lockout, no cooldown, and no
  session completion triggered by elapsed time. The session clock, `CalmStop`, the region
  `copy.calmStop` hook and the `limitReached` extension prop are deleted.
- Parents no longer see or set a session length (profile form and dashboard row removed), so no
  stale setting claims enforcement.
- Django drops `ChildProfile.session_minutes` and its per-band check constraint (migration
  `users.0007_remove_childprofile_session_minutes`, owner-approved 2026-11-11). The API no longer
  returns `sessionMinutes` (profile, game runtime launch, native home `restrictions`), and the
  closed request bodies refuse it like any unknown field. The legacy profile import ignores it.
- Legacy region content may still carry `scene.copy.calmStop`; the authoring kinds still accept
  it and the client ignores it.
- Unchanged: Cognito authentication, token expiry and refresh, game-session cookie expiry
  (`expiresAt`), network timeouts, parental `active` and `aiEnabled` switches, and passive
  usage records (completed sessions, progress).

**Consequences.** CLAUDE.md section 11 item 11 and the threat model's engagement entry are
updated. The migration is not reversible with data (rolling it back re-adds a required column
with no value for existing rows); the owner accepted this.

## ADR-054: The NPC Manager extends the canonical NPC identity with Django-authored, versioned NPC releases; NPC placement is an owner-approved exception to LAI-0805

Status: Accepted (project owner, 2026-11-05, LAI-NPC-001). Development only: nothing is deployed,
no live Bedrock or Polly call has been made, and browser acceptance is the owner's.

**Context.** Characters (Pirate Pip, Keeper Quill) are spread across the content export
(`npcs.json` into `catalog.NpcDefinition`), the Treasure Rush seed (`WorldObjectPlacement`),
hard-coded React copy (`PLAY_COPY`, `PipDialog`), client-side dialogue (`features/npc`, client
state) and per-world rendering code. Staff cannot author a character's look, dialogue or
behaviour, and every new world re-implements NPC loading, animation and talk. ADR-033 forbids a
second catalog and defers spatial layout administration to LAI-0805; CLAUDE.md section 20 says
content reaches Django only through the export. The owner asked for a full NPC Manager and, when
asked about these conflicts, decided (2026-11-05):

- **A. Extend, do not duplicate, the NPC identity.** `catalog.NpcDefinition` stays the one NPC
  identity; its `npc_id` is the stable slug.
- **B. NPC-only placement exception to LAI-0805.** Staff place NPCs with numeric fields in Django
  Admin, validated against Island, Place and 3D Area. No visual layout editor.
- **C. Build on `feature/sound-manager`.** Its Sound Manager, captions and Polly speech app
  (ADR-048, ADR-049, ADR-050) are merged into `feature/npc-manager` and reused.

**Decision.**

1. **Identity.** `catalog.NpcDefinition` gains `origin` (`EXPORT` or `DJANGO`, as ContentAsset).
   The content import never creates, updates or claims a `DJANGO` row and fails on an id
   collision. A new app `apps.npcs` holds only what the export does not carry, keyed one-to-one
   to the definition: `NpcCharacter` (role, personality, age bands, status, dialogue mode, voice),
   `NpcModelVariant` and `NpcVariantAsset`, `NpcPlacement`, `NpcBehaviorProfile`, `NpcDialogue` /
   `NpcDialogueNode` / `NpcDialogueChoice`, `NpcPersona`, `NpcRelease` / `NpcReleaseAsset`, and
   the child-owned `NpcConversationState`.
2. **Django content authority for NPCs (amends ADR-033 item 1 and CLAUDE.md section 20 for NPC
   content only).** NPC configuration is authored in Django Admin and published as immutable,
   versioned releases. Export NPC records keep flowing through `load_content`; their dialogue
   in `source` is not served by the NPC Manager.
3. **Publishing.** Only READY characters enter a release. `publish` validates (structure,
   assets, dialogue, behaviour, voice, persona) and writes nothing on failure; one release is
   ACTIVE (partial unique constraint plus an advisory lock); rollback reactivates a SUPERSEDED
   release whose assets are still live; retirement is permanent. Children are served only the
   ACTIVE snapshot. Releases are never edited or deleted.
4. **Placement (exception to LAI-0805 and ADR-041 E, NPCs only).** `NpcPlacement` references an
   Island, a Place and optionally its 3D Area, with numeric position, rotation, scale,
   interaction radius and spawn conditions; hierarchy consistency is validated. Seed-authored
   region layouts (ADR-033 item 4) are unchanged for every other object. LAI-0805 stays open.
5. **Assets.** Variants and lines reference `ContentAsset` rows; a release freezes each
   reference to a published version (or a bundled path) and records it in `NpcReleaseAsset`
   (PROTECT). Retiring an asset or version that an ACTIVE or rollback-able release depends on is
   refused with a dependency report.
6. **Runtime.** Three.js only (ADR-020). One reusable engine module renders, animates and moves
   NPCs from typed spawns and commands and emits typed events; it never calls the network,
   validates answers, awards progress or calls AI.
7. **Dialogue and gameplay.** The server selects and advances dialogue from the ACTIVE release,
   evaluating conditions against authoritative progress. Choice actions are a closed,
   non-rewarding set. Progress, rewards, quest completion and world changes remain with the
   existing play services; `NpcConversationState` holds only the conversation cursor and
   NPC-local flags.
8. **Voice.** Characters speak through ADR-049: a `speech.VoiceProfile`, server-approved
   references only (a new `npcDialogueNode` kind resolved from the ACTIVE release), the existing
   cache and fake client. Captions always show; audio is optional.
9. **AI.** Hybrid hints use the existing ADR-044 pipeline (`run_turn`), a versioned, staff
   approved `NpcPersona`, server-built context, no child free text, authored fallbacks; output is
   untrusted and never changes gameplay state.

**Consequences.** One NPC system for Treasure Rush and Storykeeper's Castle. Staff can change a
character without a deploy. Two more places hold NPC truth until the content authoring cutover
(the export record and the NPC Manager release); the NPC Manager wins at runtime for characters
it publishes. The `feature/sound-manager` work (ADR-048 to ADR-050, still Proposed) becomes a
dependency of this branch. Contract details: `docs/NPC_MANAGER_CONTRACTS.md`.

## ADR-055: The dev environment runs Django natively on one ARM64 EC2 instance with private RDS, Lambda and SQS for asynchronous work, and a nightly Step Functions shutdown; production keeps ADR-037

Status: Accepted (project owner, 2026-11-16, "Low-Cost AWS Development Infrastructure"). Repository
side only: nothing is deployed, and provisioning, every deploy and live acceptance stay
owner-approved steps.

**Context.** ADR-037's per-environment design (Docker Compose on x86 EC2, ECR images, an ALB with
ACM and a WAF rate rule) costs roughly $80 or more a month per environment before the database.
The owner wants a development and debugging environment for about $30 a month in `us-west-1`,
reproducible from a clean account, with an automatic nightly shutdown, and asked that heavy or
asynchronous work leave the small instance.

**Decision.**

1. **Dev only.** `LAI_ENV=dev` synthesizes `LaiDevArtifacts-dev` and `LaiDevPlatform-dev` instead
   of `LaiDjangoEc2-dev`; `LaiDjangoRelease` (ECR) and `LaiDjangoEc2-<env>` are synthesized only
   for `prod`. Production infrastructure and `deploy-django-ec2.yml`'s prod jobs are unchanged.
2. **Native Django.** One `t4g.small` (Graviton, Amazon Linux 2023 ARM64) in a public subnet with an
   Elastic IP, nginx and gunicorn under systemd, a Python 3.12 virtual environment per release,
   access through Systems Manager only (no SSH, no key pair). No Docker, ECR, ALB, NLB, WAF, NAT
   gateway or VPC endpoint.
3. **Database.** RDS PostgreSQL 16 `db.t4g.micro`, Single-AZ, encrypted, private isolated subnets,
   TLS enforced (`rds.force_ssl`), credentials generated into Secrets Manager. Never PostgreSQL on
   the instance.
4. **TLS without a load balancer.** CloudFront (ACM in `us-east-1`) serves the React build from a
   private bucket and sends `/api/*` to the API host. nginx on the instance terminates TLS with a
   Let's Encrypt certificate (Route 53 DNS-01, or HTTP-01 when DNS is elsewhere) renewed by a
   systemd timer. Port 443 admits the CloudFront origin-facing prefix list, plus one optional
   owner CIDR for the Django Admin host, which is never routed through the public site.
5. **Releases.** GitHub Actions (OIDC) builds an immutable tarball with an `aarch64` cp312
   wheelhouse, stores it in the artifacts bucket by commit, and sends a fixed SSM document that
   verifies the checksum, builds the release's virtual environment offline, checks the
   database and `check --deploy`, keeps ADR-037's destructive-migration guard, migrates, collects
   static files, switches `/opt/lai/current` atomically, restarts, and rolls back to the previous
   release when unhealthy. Migrations are never reversed.
6. **Asynchronous work.** Django submits jobs (`apps.jobs.ProcessingJob`) to SQS; arm64 Lambda
   functions outside the VPC call Bedrock (with the Guardrail read from SSM, never from the
   message), Polly or S3 and put results on a results queue; a Django systemd consumer applies
   them idempotently in the database. Lambda never connects to RDS. Question Studio generation is
   the first migrated workload. Database cleanup stays on a systemd timer. This is the only
   production job-processing path: the EC2 PostgreSQL worker proposed on the unmerged branch
   `feature/ai-studio-queue` (LAI-AQS-027) is not adopted; its cancellation, failed-chunk retry,
   duplicate-draft protection, duplicate-submit key and Admin controls were reconciled into the
   jobs path (`docs/AI_QUESTION_STUDIO.md` section 14). Production settings accept only the `jobs`
   and `manual` Studio run modes; `thread` and `inline` remain for local development.
7. **Power schedule.** A Step Functions Standard state machine (`lai-dev-power`, SDK integrations,
   bounded polling) stops and starts EC2 and RDS in order; EventBridge Scheduler runs it at
   midnight and before 08:00 `America/Los_Angeles`, an RDS-EVENT-0154 rule stops a database AWS
   restarted after seven days, and the CLI, GitHub workflow and schedules all use the same state
   machine. A commit that reaches `main` while dev is stopped is recorded as pending and applied at
   the next start; nothing starts dev implicitly.

**Consequences.** About $30 a month with the schedule (about $40 always on), versus several times
that under ADR-037. Dev no longer exercises the production container path, so a production
release is not proven by dev; `LAI_PROD_AUTO_DEPLOY` (which needs the Docker dev job) is unusable
while native dev is enabled, and prod releases are manual dispatches. A single instance means
deploys restart gunicorn (seconds of 502s) and dev is down between midnight and about 08:00.
The Elastic IP, storage, CloudFront and S3 still cost money while stopped. Workloads Lambda cannot
host well (GLB optimization, media transcoding with native tools) are tracked, not forced.
Details: `docs/infrastructure/dev-native-environment.md`.

## ADR-061: Runtime-independent background processing: Django-authoritative jobs, SQS work and completion queues, and Lambda workers that never touch the database or publish

Status: Accepted (project owner, 2026-11-16, subject to verification that 061 is free; verified
against `main` and every open pull request on 2026-11-17). **Amended by ADR-064 (2026-11-17):**
the work and completion queues of items 3 and 5, the `LaiProcessing-<env>` stack and ECR delivery
of item 10 are replaced by the canonical ADR-055 path; items 1, 2, 4, 6, 7, 8 and 9 stand and are
carried by that path. PR #40 is not merged; its branch is preserved. LAI-LAMBDA-001, Trello
[N5lWZeq4](https://trello.com/c/N5lWZeq4), branch `feature/serverless-processing`. Development
only: no queue, function, role or alarm is defined in `infra/` or deployed. Builds on ADR-019,
ADR-025, ADR-035, ADR-042 and ADR-045. Detail: `docs/processing/`.

**Registry note.** When this decision was numbered, the registry listed 055 as next free, while
open pull requests #26 to #39 already used 055 to 060 for movement decisions. On 2026-11-16 `main`
merged its own ADR-055 (native dev environment). 056 to 060 are `Reserved` for the movement
branches, whose ADR-055 must be renumbered when they merge. 061 was verified free on `main` and on
every remote branch on 2026-11-17; the next free number is 062.

**Context.** Staff upload game assets in Django Admin, and the Asset Library validates them
synchronously inside the request (`lai/apps/assets/services.py`, `validation.py`). Heavier work is
coming: full glTF analysis, audio processing with FFmpeg, animation analysis, derived
artifacts, and runs that can take minutes. `AssetVersion.DRAFT` is reserved for a future
asynchronous validation step and no code path creates it. The repository has no SQS, Lambda or
EventBridge resource; every `infra/` stack is bootstrapless (`BootstraplessSynthesizer`) and
tests assert zero Lambda functions per stack. RDS PostgreSQL 16 (`t4g.micro` by default) sits in
private isolated subnets with no NAT gateway. The owner's target for the dev environment is a
small EC2 instance with Django, RDS Single-AZ, S3, Lambda for heavy processing, SQS work and
completion queues, CloudWatch, us-west-1, no Docker and no PostgreSQL on EC2, and an optional
overnight stop from 00:00 to 08:00 Pacific. AI Question Studio already runs long batches on a
PostgreSQL-backed queue (`GenerationBatch`, `LAI_STUDIO_RUN_MODE`), with LAI-AQS-027 open.

**Decision.**

1. **Runtime independence.** Job logic lives in `lai_processing` (`processing/`), a
   standard-library-only package with versioned contracts, a classified error taxonomy,
   resource limits, ports (storage, queue, clock, telemetry), a pure lifecycle module, a retry
   policy, an execution engine and an explicit processor registry. It imports no Django, boto3,
   Lambda runtime, HTTP client or database driver. Tests, the local CLI, a local worker and
   Lambda all run the same core; only adapters differ.
2. **Django and PostgreSQL are authoritative.** Django creates every job row, owns every state
   transition (row lock plus the lifecycle module), records attempts, artifacts and results,
   and remains the only database writer. Processing success never publishes: it brings a job to
   `READY_FOR_REVIEW`, and publication stays the existing explicit staff action (ADR-045).
3. **Two SQS queues, each with a DLQ.** A work queue (Django to worker) and a completion queue
   (worker to Django). Messages are canonical JSON contracts, schema version 1, strictly decoded,
   at most 240 KiB, and never carry file bytes, URLs, bucket names, credentials or child data.
   Large results travel as an artifact referenced by the completion event.
4. **The worker never connects to RDS by default and never publishes.** It reads its input from
   S3, verifies size and SHA-256 before the processor runs, writes immutable artifacts under its
   own attempt prefix, and sends one completion event.
5. **Single dispatch path.** A transactional outbox: the job's move to `QUEUED` and the encoded
   request commit in one transaction; a dispatcher sends committed rows. S3 object-created
   events do not dispatch work.
6. **Delivery guarantee.** At-least-once, never exactly-once. Idempotent application through a
   unique idempotency key per namespace, attempt-scoped artifact keys with create-only writes,
   an applied-attempt ledger, and a pure decision (`APPLY`, `RETRY`, `DUPLICATE`, `STALE`,
   `REJECT`). The consumer acknowledges a completion only after its transaction commits.
   Application retries are new attempts (3 attempts, exponential backoff with full jitter,
   capped at 900 s); transport redelivery is bounded by DLQs (`maxReceiveCount` 5).
7. **Security boundaries.** Logical stores, not buckets, in messages; strict key validation;
   namespace in every message and key; per-prefix least-privilege IAM; only the worker role may
   send completions and only Django may send work; Django verifies every completion against its
   own record and logs mismatches as security signals; telemetry restricted to a closed field
   vocabulary (ADR-025); fixed error messages. No child data is processed; child photos
   (ADR-042) never use this pipeline without a separate decision.
8. **Local development.** In-memory fakes and the CLI need no AWS. A local worker with filesystem
   storage runs outside Django HTTP requests (LAI-LAMBDA-003). LocalStack is not required.
9. **Extensibility.** Job types are a closed catalog in code; processors are registered
   explicitly; profiles are immutable per version. New processors (audio, animation,
   optimisation) add code, not infrastructure. Runs over 15 minutes go to an ECS Fargate fallback
   (LAI-LAMBDA-010), not to the Django EC2 instance.
10. **Infrastructure ownership.** CDK stays the single source of infrastructure. A new stack
    `LaiProcessing-<env>`, separate from `LaiDjangoEc2-<env>`, owns the queues, DLQs, worker
    function, its role and alarms (as `resource-ownership.md` section 3.4 already proposes). The
    worker ships as a container image built off-host in GitHub Actions, stored in ECR and
    referenced by immutable digest through a CloudFormation parameter, which keeps the
    bootstrapless model (pending approval A4).
11. **Shutdown and recovery.** Queues retain work and completions for 14 days. While EC2 and RDS
    are stopped, the worker keeps processing (it needs only S3 and SQS) and completions
    accumulate. On startup the consumer drains the backlog idempotently and reconciliation finds
    expired or stuck jobs. Jobs carry `expires_at`; an expired job fails with `job_expired`.
12. **AI Question Studio is unchanged.** It keeps its PostgreSQL-backed queue; it may adopt these
    contracts later, but moving it to SQS needs a separate approval.

**Why the worker does not connect to RDS by default.** Connection limits on a `t4g.micro`
instance shared with gunicorn; VPC placement would need NAT or paid interface endpoints because
RDS subnets are isolated; database credentials in a worker widen the blast radius of any
processor bug; the overnight stop would make every database-dependent worker fail; and a single
writer keeps transitions, locking and audit in one place (Django).

**Alternatives considered.**

| Alternative | Why not chosen |
|---|---|
| Lambda writes RDS directly | Reasons above; also splits transition logic between two runtimes |
| Django-only PostgreSQL job queue (as AQS) | No new AWS resources, but heavy work would run on the small EC2 instance (card 012 forbids it as the default fallback) and stop with it overnight |
| Celery with Redis | A broker to run and pay for on EC2 or ElastiCache; workers still need the host |
| Step Functions | Useful for multi-step flows later; adds state outside Django and cost for single-step jobs |
| EventBridge Pipes | Another moving part between queue and worker with no need today |
| AWS Batch or ECS Fargate as the primary runtime | Slower start and more infrastructure for short jobs; kept as the over-15-minute fallback (010) |
| S3 object-created events triggering Lambda directly | Starts work without a committed job row, bypasses Django authority, and risks output-trigger loops; the outbox is the single dispatch path |

**Consequences.** Heavy processing leaves the request path and the EC2 host. Two queues, two
DLQs, a function, a role, an ECR repository and alarms become new resources to operate. Django
gains a processing app, a dispatcher and a consumer service. Every change to a message is a
versioned, consumer-first change. Results can arrive while a job still shows `QUEUED`.

**Approvals needed.**

| # | Item |
|---|---|
| A1 | The Wave 1 brief named CodePipeline/CodeBuild; the owner rejected them on 2026-11-09 (`deployment-design.md` P1). Proposed: GitHub Actions with OIDC builds the worker image |
| A2 | The brief says no development load balancer or WAF; `LaiDjangoEc2-<env>` defines both. Not changed by this decision |
| A3 | "CloudFormation-based deployment": CDK synthesized to CloudFormation and applied by `provision.sh` change sets is compatible; no hand-written competing template (`lai-dev-complete.yaml` is still missing, blocker B1 and decision D1) |
| A4 | Lambda code delivery without CDK bootstrap: container image by digest (recommended), zip by parameter, or bootstrapping the account; and which ECR repository |
| A5 | The overnight stop/start schedule does not exist in IaC |
| A6 | "No Docker on EC2" conflicts with today's Django runtime (Docker Compose, ADR-037) and the dev `container` database mode; processing adds no Docker on EC2 |
| A7 | Card 005 names staging; the repository has only dev and prod |
| A8 | Asset bucket IAM: new prefixes in the asset bucket or a separate processing bucket |
| A9 | Every deployment (ADR-019 G7) |

## ADR-062: Background processing uses one Django job backbone: contract kinds extend apps.jobs, run on their own processing queues and bucket, and the processing worker is an ECR image by digest

Status: Accepted (project owner, 2026-11-17, with the Wave 3 brief). **Superseded in part by
ADR-064 (owner, 2026-11-17, later the same day):** decision 1 (one backbone in `apps.jobs`) stands;
decisions 2 and 3 (separate processing queues, bucket and `LaiProcessing-<env>` stack; an ECR image
worker and `LaiProcessingImages-<env>`) and the second consumer and relay services are superseded.
PR #41 is not merged; its branch is preserved. Proposed by the principal
integration agent on 2026-11-17 with the Wave 2 pull request (#41). The owner decisions it records
were made on 2026-11-16 and 2026-11-17 and are not reopened here. Builds on ADR-033, ADR-055 and ADR-061. Detail: `docs/processing/WAVE2_INTERFACES.md`.

**Context.** While ADR-061's Wave 1 was in review, `main` merged ADR-055, which added `apps.jobs`:
a Django `ProcessingJob`, a schema-1 work and result envelope, zip-packaged arm64 Lambda workers
(`lai-dev-jobs-ai`, `lai-dev-jobs-media`), a results consumer and an `asset.inspect` probe. The
Wave 2 brief asked for a Django `ProcessingJob` app, SQS work and completion queues, separate
processing buckets and an ECR-image Lambda worker. Building those literally would have created a
second job table, admin, consumer and Lambda family next to ADR-055's, which ADR-033 forbids.
`apps.jobs` also lacks what the brief requires: a durable outbox, attempt ids, idempotency keys, a
completion ledger, artifact records and cancellation.

**Owner decisions recorded (2026-11-16, Wave 2 brief).**
- **A1:** GitHub Actions with OIDC only; no CodePipeline or CodeBuild.
- **A2:** no load balancer or WAF in dev.
- **A3:** CDK is the single infrastructure source.
- **A4:** processing Lambda workers are ECR container images deployed by immutable digest, built
  off EC2.
- **A5:** automatic dev shutdown at 00:00 and startup at 08:00 `America/Los_Angeles`, plus manual
  control. This is already provided by ADR-055's `lai-dev-power`.
- **A6:** native Django on dev EC2 (ADR-055).
- **A7:** dev and prod only.
- **A8:** separate private processing buckets per environment.
- **A9:** no deployment without a further explicit authorization.
- **ADR-061** is accepted.

**Owner decisions recorded (2026-11-17, Wave 3 brief).**
- **ADR-062 accepted:** extend `lai/apps/jobs`; no second Django processing app or job model.
- **B4:** processing deploys use GitHub Actions with AWS OIDC roles
  (`vars.LAI_PROCESSING_DEPLOY_ROLE_ARN`, `vars.LAI_PROCESSING_PUBLISHER_ROLE_ARN`). No role is
  created or named by this decision.
- **B5:** the `processing-dev` and `processing-prod` GitHub environments are approved, with
  deployment kept disabled (`LAI_PROCESSING_DEPLOY_ENABLED` not `true`).
- **B6:** the phase-one processing infrastructure (`LaiProcessingImages-<env>`, then
  `LaiProcessing-<env>`) is provisioned before any dependent platform update.
- **B7:** dead-letter queue redrive is restricted to specifically authorized operations
  administrators. Ordinary staff and users never get redrive access.
- **`LAI_ASSET_ASYNC_VALIDATION`** is approved, default off in every environment.
- **Production reserved concurrency** is 5 initially and configurable
  (`processingReservedConcurrency`, `LAI_PROCESSING_RESERVED_CONCURRENCY`).
- **No live AWS deployment** is authorized.

**Decision.**

1. **One backbone.** `apps.jobs.ProcessingJob` remains the only job model, admin and sweep.
   Contract kinds (`asset.validate_model`, `reference.checksum`) are added to it. Their work
   message is an ADR-061 `ProcessingJobRequest` and their completion is a `CompletionEvent`.
   They have the durable records ADR-061 needs: attempts, a transactional outbox, a receipt
   ledger and artifacts. Legacy kinds keep their envelope, queues, worker and consumer
   unchanged. Moving them onto the contracts is a later, separate decision.
2. **Separate processing transport and storage.** Contract kinds run on
   `lai-<env>-processing-work` and `lai-<env>-processing-completions`, each with a dead-letter
   queue.
   - Derived data goes to a private `lai-processing-<env>-<account>-<region>` bucket, and the
     worker reads published asset originals read-only.
   - All of this is in `LaiProcessing-<env>`, synthesized for dev and prod.
   - ADR-055's queues, functions and artifacts bucket are not reused, so the two lifecycles
     cannot interfere.
3. **The processing worker is an ECR image (A4).**
   - `LaiProcessingImages-<env>` owns the `lai/processing-<env>` repository and its GitHub
     publisher role.
   - The function exists only when an image digest is supplied: repository first, then the
     image, then the worker (two-phase provisioning).
   - This amends ADR-055's "no ECR in dev" for this worker only. The ADR-055 zip workers are
     unchanged.
4. **Lambda never connects to RDS.** It needs only SQS and S3, keeps working while dev is stopped
   overnight, and Django drains completions after `lai-dev-power` starts it. The two new systemd
   units (dispatch relay and completion consumer) are stopped and started by the existing
   quiesce and verify steps.
5. **Nothing deploys on merge.** Image publication and stack deployment are dispatch-only
   workflows gated by `LAI_PROCESSING_DEPLOY_ENABLED` and a protected GitHub environment.

**Consequences.**
- One table, admin and sweep, with two transports until legacy kinds migrate.
- Dev has one ECR repository (A4) and therefore a small storage cost.
- The Django release and the production image must ship the `processing/` packages.
- Deploying `LaiProcessing-<env>` must precede any platform update that attaches
  `lai-django-processing-<env>`, because managed policies are attached by name.
- **Alternatives rejected:**
  - a separate `lai/apps/processing` app, which would duplicate the backbone (ADR-033);
  - putting contract kinds on the ADR-055 queues and zip worker, which contradicts A4 and A8 and
    would couple two retry models on one queue;
  - replacing `apps.jobs` outright, which would regress working Studio, speech and inspection
    flows without approval.

## ADR-064: Background processing has one canonical path: apps.jobs on the ADR-055 queues and results consumer, zip-packaged Lambda workers, a transactional outbox and a database-outage-safe consumer; Bedrock runs in a configurable Region

Status: Accepted (project owner, 2026-11-17, "Final DEV Infrastructure Blocker Resolution",
approved decisions 1 to 8). Implemented on `main`. Amends ADR-055, ADR-061 and ADR-062. Nothing is
deployed: provisioning and every deploy stay owner approvals. Detail:
`docs/infrastructure/dev-native-environment.md` section 5 and `docs/processing/CANONICAL_PATH.md`.

**Context.** Three designs for background work existed on 2026-11-17. `main` ran ADR-055:
`apps.jobs.ProcessingJob`, schema-1 envelopes, the `lai-dev-jobs-ai` and `lai-dev-jobs-media`
queues with zip-packaged arm64 Lambda workers, the `lai-dev-job-results` queue and the
`jobs_consume_results` consumer, all in `LaiDevPlatform-dev`. PR #40 (ADR-061) added a
standard-library `lai_processing` package with versioned contracts. PR #41 (ADR-062) put contract
kinds on `apps.jobs` but on separate `lai-<env>-processing-*` queues, a separate bucket and stack
(`LaiProcessing-<env>`), an ECR image worker (`LaiProcessingImages-<env>`), a second consumer
(`jobs_consume_completions`), an outbox relay (`jobs_dispatch`) and two more systemd units. The
owner then decided: zip packaging for the dev Lambda workers; no ECR for the existing functions;
containers may be evaluated later for workloads with significant native dependencies (GLB
optimization, audio transcoding); `apps.jobs`, SQS, Lambda and ADR-055 are the canonical
architecture; PR #40 extends it rather than establishing a second system; Question Studio
permissions are automated; the Bedrock Region is independent of the infrastructure Region; the
low-cost dev environment and its nightly schedule are kept.

**Decision.**

1. **One path.** `services.submit` commits a `ProcessingJob` row; its work message goes to the
   kind's queue (`lai-<env>-jobs-ai` or `-media`, DLQ after 3 receives); a zip-packaged arm64
   Lambda outside the VPC does the work without touching the database, writes the result to S3
   first and sends a schema-1 result to `lai-<env>-job-results` (DLQ after 5 receives, 14-day
   retention); `jobs_consume_results` is the only consumer and applies it with
   `services.apply_result` under a row lock, then runs the kind's handler in the same
   transaction. One job table, one admin, one consumer, one sweep, one infrastructure stack
   (`LaiDevPlatform-dev`). No second job model, consumer, queue family, bucket or stack.
2. **Transactional outbox.** The committed `PENDING` row is the durable intent to send. The
   on-commit send locks the row (`SELECT ... FOR UPDATE SKIP LOCKED`), sends, and stamps
   `dispatched_at`. A failed send, or a process that died before sending, leaves the row
   undispatched; the consumer runs `services.relay()` at most once a minute and re-sends rows
   older than 30 seconds. After 5 failed sends the job fails with `submit_failed` and its handler
   runs. Delivery is at-least-once.
3. **Database outages never burn receives.** The consumer runs `SELECT 1` before every receive;
   while RDS is stopped, starting, failing over or unreachable it backs off (capped at 60 s) and
   receives nothing, so valid results wait untouched in the queue. A database error in the middle
   of a batch hands the rest of the batch back at once (visibility 0) and the loop backs off. The
   results DLQ allows 5 receives, each a real application attempt. The daily sweep does not time
   jobs out while the results queue holds messages (or its depth cannot be read), so results
   queued during the overnight stop or an outage are applied before any job is failed for age.
4. **Idempotency.** Workers write results to S3 before sending; `apply_result` ignores duplicate
   and late messages and anything for a finished job; Studio chunk slots are unique, and a
   resubmitted Generate form returns the first batch.
5. **Cancellation and retries.** Operators fail an unfinished job from Django Admin
   (`fail_processingjob`); Studio staff cancel batches and retry missing chunks
   (`cancel_generationbatch`, `retry_generationbatch`). Transport retries are SQS redeliveries
   bounded by the DLQs; application retries belong to the kind (Studio attempts per chunk and
   staff retry of the missing slots only).
6. **Dead letters and monitoring.** Each DLQ has an alarm on its first message. Redrive is an
   operations action for specifically authorized administrators only (ADR-062 B7), done with
   `aws sqs start-message-move-task` after the cause is fixed; staff and users never get it.
   Lambda, jobs and Django logs are in CloudWatch; jobs are visible in Django Admin.
7. **IAM.** The instance role may send to the work queues and receive, delete, change visibility
   and read attributes of the results queue only. Each worker role reads its own work queue,
   sends results and writes only its S3 result prefix; the AI worker may invoke the US inference
   profile and apply Guardrails only in the Bedrock Region.
8. **Flags.** `EnableLambdaProcessing` (stack parameter), `LAI_JOBS_BACKEND` (`sqs`, `inline` or
   `disabled`; production refuses `inline`), `LAI_STUDIO_RUN_MODE` (`jobs` or `manual` in
   production), `LAI_DEV_NATIVE_ENABLED` for the deploy workflows. `LAI_ASSET_ASYNC_VALIDATION`
   (approved, default off) arrives with the contract kinds below.
9. **Packaging.** Zip is the default for every existing and new Lambda worker without heavy
   native dependencies: `scripts/aws/package-lambda.sh` builds `jobs-worker-<hash16>.zip`,
   uploaded to the artifacts bucket and referenced by the `WorkerCodeKey` parameter. Dev has no
   ECR repository and no image pipeline. A container-image worker needs its own ADR naming the
   workload (for example GLB optimization or audio transcoding), the image source and its cost.
10. **PR #40 and PR #41.** Their useful functionality re-lands on this path, not beside it: the
    `lai_processing` package (contracts, limits, error taxonomy, the GLB validator, which is pure
    Python) is packaged into the same zip and its job types become `apps.jobs` kinds on the media
    queue, applied by the same consumer; a contract-version change to the envelope is made
    consumer first. Ported to `main` now: the outage-safe consumer and the outbox relay. Not taken:
    `LaiProcessing-<env>`, `LaiProcessingImages-<env>`, ECR, `Dockerfile.lambda`,
    `deploy-processing.yml`, the processing bucket, `jobs_dispatch`, `jobs_consume_completions`
    and their systemd units. Both branches are preserved.
11. **Bedrock Region.** `LAI_AI_BEDROCK_REGION` (Django) is independent of the platform Region.
    For dev, `LAI_DEV_BEDROCK_REGION` (default the dev Region, us-west-1) chooses where
    `LaiAiGuardrail-dev` is deployed and Bedrock is called; it must be a source Region of the
    `us.anthropic.claude-haiku-4-5-20251001-v1:0` profile. AWS lists us-west-1 as a source Region
    of that profile (destinations us-east-1, us-east-2, us-west-1, us-west-2; model card, checked
    2026-11-17), so us-west-1 is the default; us-west-2 is the documented fallback. When they
    differ, only the Guardrail stack moves: the Django log metric filters and AI and child-safety
    alarms are created by `LaiDevPlatform-dev` beside the log group, the AI worker's Guardrail
    permission names the Bedrock Region, and EC2, RDS, SQS, Lambda and logs never move.
    Production keeps one Region (synthesis refuses a different Bedrock Region outside dev). The
    Guardrail policy, model allowlist and every Django safety check are unchanged.
12. **Studio roles.** `manage.py ensure_studio_roles` creates or resets the Question authors,
    reviewers, publishers and pool managers groups (authors get cancel and retry). It never
    changes membership, and every Studio admin check also requires `is_staff`, so parents and
    children cannot use these permissions. The dev bootstrap `ensure-roles` task runs it.

**Alternatives considered.**

| Alternative | Why not chosen |
|---|---|
| Merge PR #41 as is | Two transports, two consumers, two stacks and an ECR pipeline for one table; contradicts the owner's zip and single-architecture decisions |
| Contract kinds on their own queues but zip-packaged | Still a second queue family, consumer and DLQ set to operate and pay for in a small dev account |
| ECR images for every worker | Needs a registry, an image pipeline and scanning in dev for code that has no native dependencies |
| Probe-free consumer with a high maxReceiveCount | A long outage would still exhaust any finite count; checking the database before receiving does not |

**Consequences.** One processing path to operate and document. The outbox adds two columns and a
partial index to `ProcessingJob` (`jobs.0002`), and the consumer also relays. Contract kinds and
the GLB validator are not on `main` yet (LAI-LAMBDA-002 stays open until they re-land). GLB
optimization, audio transcoding, thumbnails and image conversion remain separately tracked and
do not block the first deployment.

## ADR-063: Jumping is standard movement in the shared first-person controller; only authored low obstacles are jumpable

Status: Proposed (LAI-JMP-01, 2026-11-13). Numbered ADR-055 on the movement branches; ADR-063 by the owner's ADR reconciliation (2026-11-17). Development only; awaiting owner QA.

**Context.** LAI-JMP-01 makes jumping standard movement in every free-roaming 3D location, not
only in platforming adventures, and asks that a jump never bypass a locked door, quest gate,
boundary, story interaction or restricted area. Every 3D location already runs on one controller
(`FirstPersonController`) inside one runtime (`createLocationEngine`), whose colliders are
ground-plane rectangles that default to 3 m tall walls. Some gates and barriers (the broken
bridge, the ruins gate, extension-added colliders) would be low enough to clear if colliders were
tested by real height.

**Decision.**

1. **Extend the existing controller.** Vertical velocity, gravity, landing, coyote time, jump
   buffer, air control and safe recovery live in `FirstPersonController`; no per-adventure or
   parallel movement system. Phaser worlds get nothing (ADR-020).
2. **Solid by default.** A collider blocks at every height unless it is authored
   `jumpable: true` with `minY`/`maxY`. Solid colliders are tested at ground level exactly as
   before, so walking is unchanged and no jump clears a wall, boundary or anything an extension
   adds.
3. **Gates are never jumpable.** A collider with `requirements` is a progression gate; the
   validator rejects `jumpable` on it and the runtime ignores the flag there.
4. **Trigger zones stay 2D.** Zones, checkpoints, walk-in interactions and hazards are entered by
   x/z position, so a jump through one still enters it.
5. **Data-driven tuning.** `movement.jump` on a manifest (or `scene.movement` on a Django region)
   overrides the defaults per location, validated like the rest of the manifest. No Django schema
   change.
6. **Jumping is on by default** for every manifest-driven location; a location opts out with
   `enabled: false`.
7. **Movement sounds are optional cues** (`sfx.player.jump`, `sfx.player.land`): reported in the
   sound library coverage, never a readiness blocker.

**Consequences.** Every 3D adventure can jump with no configuration, and no existing barrier
becomes jumpable by accident. Hopping onto things is opt-in content work (mark a low collider
jumpable). The player stays first-person: jump animations wait for a third-person avatar
(follow-up card). Details: `docs/PLAYER_MOVEMENT_AND_JUMPING.md`.

## ADR-056: One player camera controller with first- and third-person perspectives; the avatar and its animation only mirror the movement controller

Status: Proposed (LAI-JMP-01a, 2026-11-13). Development only; awaiting owner QA. Depends on
ADR-063 (LAI-JMP-01, PR #26, unmerged when this was written).

**Context.** Every 3D location was first-person: the camera was the player. Children could not
see their character walk or jump. LAI-JMP-01a asks for a Roblox-like third-person view as the
recommended default, while keeping first-person, without per-adventure movement or camera code,
without changing collision or progression, and without new avatar asset systems or database
models.

**Decision.**

1. **Four shared pieces, separated.** The movement controller (`FirstPersonController`) stays
   the only authority on position and collision. A camera controller (`playerCamera.ts`), an
   avatar renderer (`playerAvatar.ts`) and an animation controller (`playerAnimation.ts`, driving
   the NPC Manager's `createNpcAnimator`) read it every frame and write nothing back. Animation
   clips are stripped of root motion.
2. **Third-person is the default; first-person is kept.** `player.camera.defaultMode` per
   location (`third-person` unless authored); `allowModeSwitch` lets the child switch with V,
   gamepad Y/Triangle, a HUD button or a setting.
3. **The controller's yaw is the camera heading in both modes,** so movement is camera-relative
   with no new movement code, and the avatar faces its velocity.
4. **Interactions are aimed from the player,** along the view through the reticle, never from
   the third-person camera. Reach is identical in both perspectives.
5. **Camera collision uses the scene's existing solid colliders** (the live `Box3` list the
   controller walks into): pulled in on the same frame, eased back out, never closer than needed
   and never into a wall; `maxHeight` keeps it under indoor ceilings.
6. **Avatar looks come from what exists:** a location costume (`assetKey`), else a model
   registered per `ChildProfile.avatarKey` (none yet), else a placeholder in the child's existing
   avatar colours and accessory. Models load through the location's own asset loader and cache.
7. **The preference is browser storage per child** (`lai:camera-mode:<childId>`, only the mode).
   No database model is added; cross-device sync is a follow-up that needs a schema change.
8. **`Run` and `Jump` join the closed clip vocabulary** on both sides (React and Django), with a
   parity test.

**Consequences.** Every eligible 3D location gets third-person with no per-location code, and the
first-person engine tests keep guarding the original view (the test harness defaults to
first-person; third-person has its own tests). Children see placeholders until 3D avatar models
are made (LAI-JMP-01c). The camera avoids colliders, not meshes, so decorative scenery without a
collider can sit between camera and child. Details: `docs/PLAYER_AVATAR_AND_CAMERA.md`.

## ADR-057: Player avatar identities are a small Django catalogue over the existing Asset Manager, served to the child by reference

Status: Proposed (LAI-JMP-01c, 2026-11-13). Development only; awaiting owner QA. Depends on
ADR-056 (LAI-JMP-01a, PR #27) and ADR-063 (LAI-JMP-01, PR #26), both unmerged when this was
written.

**Context.** Children choose one of six avatar identities (`ChildProfile.avatar_key`); LAI-JMP-01a
draws every one as a procedural placeholder because nothing maps an identity to a 3D model. Staff
must be able to assign, tune and publish real animated GLBs in Django Admin, without a second
asset system, without a React admin, and with safe fallbacks.

**Decision.**

1. **A new app `apps.avatars` with one model, `PlayerAvatar`**, one row per identity (seeded as
   drafts by migration): model asset (`catalog.ContentAsset`, kind `character`), optional pinned
   `assets.AssetVersion`, thumbnail asset, scale, facing offset, animation map, customization
   (colour materials, attachment points), status (DRAFT / AVAILABLE / DISABLED). It stores no
   file and no child data. This mirrors the NPC Manager's `NpcModelVariant`; no release model is
   added, because the asset's own immutable published versions are the release.
2. **Upload, validation, versioning, publishing, retirement, delivery and caching stay the Asset
   Manager's.** The avatar admin only references assets; a retirement guard (the NPC Manager's
   mechanism) refuses to retire what an AVAILABLE avatar is served.
3. **`GET children/<child>/avatar/`** (child-scoped, parent only) answers for the child's own
   identity with the model **by reference** (`asset-id` or `asset-id@n`) and its tuning, or
   `model: null` with a reason. The client loads the reference through the existing child-scoped
   asset resolver and shared loader, so only published versions can ever load.
4. **Graceful by construction:** no row, not AVAILABLE, invalid, unpublished, retired, a failed
   request, a malformed answer or a failed GLB all mean the placeholder. The avatar never delays
   the scene.
5. **Vocabulary:** player states `idle, walk, run, jump, fall, land, interact, celebrate`; clip
   names `Run, Jump, Fall, Land` join the closed vocabulary; `fall` and `land` join the NPC
   animation states additively. All mirrored React/Django with parity tests.
6. **Customization uses the child's existing avatar colours** on named materials (cloned, never
   mutating the shared cache) and declares attachment points for future cosmetics. No shop,
   inventory or per-child appearance store.
7. **Roles:** Asset editors configure avatars as drafts; Asset publishers make them available
   (`avatars.publish_playeravatar`), via `ensure_asset_roles`.

**Consequences.** Staff can ship or withdraw a character without a deploy; the six production
models are content work, not code. One new table and migration. Until real models are supplied
every child sees the placeholder. Details: `docs/PLAYER_AVATAR_ASSETS.md`.

## ADR-058: Walking, running and sprinting are gaits of the one shared movement controller

Status: Proposed ("Shared Player Running & Sprinting", 2026-11-13). Development only; awaiting
owner QA. Depends on ADR-063, ADR-056 and ADR-057 (PRs #26 to #28, unmerged when this was written).

**Context.** Children should be able to walk, run and sprint, and jump from any of them, in every
free-roaming 3D adventure, without separate controllers per adventure, without stamina or
penalties, and without changing how walking already feels.

**Decision.**

1. **Speed comes from input strength and gait inside `FirstPersonController`.** Keys walk at full
   walking pace (4 m/s, unchanged); analog input rises continuously from walking to running pace
   (5.5 m/s) past 80% deflection; sprint is 6.5 m/s. Per-location tuning is
   `movement.locomotion` (Django: `scene.movement.locomotion`), validated, no schema change.
2. **Gait changes are rate-limited above walking pace** (8 m/s² up, 10 m/s² down), so they are
   smooth, while starting and stopping keep their existing response.
3. **Horizontal collision is substepped (at most 10 cm per test)**, so higher speeds and long
   frames cannot tunnel; a test pins every authored collider above that thickness.
4. **Controls reuse the shared input layer:** hold or tap Shift (a per-child setting), touch drag
   distance (no new HUD button), stick tilt and a rebindable L3. Sprint is cleared on blur,
   hidden tab, panel open and stopping.
5. **Animation reuses the player animation controller:** `RUN`/`SPRINT` play `Run`, or `Walk`
   sped up within bounds when a model has no `Run`; never a gesture.
6. **The only camera effect is an optional 3-degree field-of-view widening while sprinting,**
   eased, configurable per location, off under reduced motion.
7. **Sound gets events, not assets:** `PlayerGaitChanged` and stride-paced `PlayerFootstep`;
   Treasure Rush plays an optional footstep cue.

**Consequences.** Every eligible adventure gains running and sprinting with no per-location code;
walking and jumping are unchanged (every existing test passes). The keyboard has two speeds
(walk, sprint). Details: `docs/PLAYER_RUNNING_AND_SPRINTING.md`.

## ADR-059: Platforms are jumpable boxes in the shared controller's collider list, moved in place by one platform runtime; layout seed-authored, tuning staff-authored

Status: Proposed (LAI-JMP-02 and LAI-JMP-04, 2026-11-14). Development only; awaiting owner QA.
Depends on ADR-063 and ADR-056 to ADR-058 and the shared derived colliders.

**Context.** Platforming adventures (Pirate's Leap first) need static, moving, vertical,
interactive, vanishing, bounce and turntable platforms, safe checkpoints and recovery, in any
Three.js location, without a second physics engine and without changing how walking, running and
jumping already behave.

**Decision.**

1. **A platform is one axis-aligned jumpable box** in the movement controller's live collider list.
   The controller already stands children on jumpable tops and stops them at their sides.
2. **One platform runtime (`platforms/platformSystem.ts`) moves each box in place every frame,
   before the controller moves the child,** and tells the controller to carry a rider
   (`carry`, collision-tested), keep a platform's speed on leaving it (`inheritVelocity`),
   bounce (`launch`) or go back to a checkpoint (`recover`). The controller stays authoritative.
3. **Platforms yield to children**: a platform never moves or reappears into a child's body and a
   lift never squeezes its rider into anything above, so nobody is pushed through walls, trapped
   or squashed. A vanished platform's box is emptied (no invisible collision).
4. **Motion is deterministic** (`platformMotion.ts`): waypoint paths, ping-pong, loop and once,
   speeds and pauses within forgiving limits; reduced motion slows platforms and turntables.
5. **Triggers reuse what exists**: pressure plates, interactive props as switches, manifest zones,
   world-state requirements read on entry, and named signals the React layer raises (an
   educational challenge completed). Platform motion is not persisted; persistent unlocks are
   world changes as always.
6. **Recovery is non-punitive**: course checkpoints and hazards; moving or vanishing platforms are
   never "safe ground"; no lives, no game over.
7. **Authoring:** positions and paths are seed- or manifest-authored layout (`scene.platforming`,
   ADR-033; LAI-0805 stays open). Speeds, pauses, bounce heights, vanish timings and on/off are
   staff-editable in Django Admin through the 3D Area's content revision (`platformTuning`,
   ADR-047), validated in Django and the client.
8. **Sound gets events, not assets**: optional platform cues in the Sound Manager catalogue.

**Consequences.** Any manifest-driven location can add a course with no engine change.
Turntable collision is the platform's square (round models approximate). Staff cannot move
platforms in Django Admin until LAI-0805 is decided. Details: `docs/PLATFORMING.md`.

## ADR-065: The Castle Director may only pick an id from a server-recomputed set of authored ambient events; events grant nothing and repeat by visit count, never by time

Status: **Accepted (owner, 2026-11-18)** (SC-R08-01, SC-R09-01, SC-R09-02, proposed 2026-11-17). The owner approved it
with these requirements: the Director selects only from approved, authored lines the server supplies and never
generates child-facing words; the authored default (`source: FALLBACK`), the safety checks, the AI kill switches,
the fake-provider tests and the non-AI fallback all stay; and the catalog is Django-owned and revisioned (decision
1 as amended below).

**Context.** Storykeeper Castle should feel alive on a return visit without a lesson, a reward or
a clock. The reboot roadmap (SC-R08, SC-R09) asks for ambient events, a Castle Director that
chooses among them, and Quill flavour lines, all inside the rules of ADR-044 (AI proposes, code
validates, every response has an authored fallback). `react/src/features/director` ranks
adventures and is not an event selector, so it is not extended.

**Decision.**

1. **Events are authored atmosphere, in one Django-owned catalog.** A castle event is words, an
   ambient cue and a few eligibility conditions. It grants no reward, quest step, world change or
   progress. Events are `CastleEvent` rows (`apps.regions`, kind `castle-event`), authored in Django
   Admin through the ADR-047 revision workflow: draft, submitted for review, published, superseded,
   and retired (`active` off; a retired event is never eligible). A published revision is immutable;
   who and when is recorded on each revision and in the admin log. Each event holds an id, one room
   or `ANY`, the age bands it suits, the eligibility conditions, visit-based repetition, a weight, an
   optional NPC, an ambient cue, a quiet-default flag and the approved lines per band (length checked
   against the band's spoken limit, plus the content-safety and no-pressure checks). Permissions are
   the existing content groups (editors draft, publishers publish and retire; a non-staff account
   sees nothing). `castle_events.json` is only an **import-only seed**: `manage.py
   import_castle_events` creates missing rows, follows a changed seed only for an event nobody has
   edited, keeps a change to an edited event as a draft for review, and never restores a retired
   one (ADR-047). There is no second editable catalog: the client no longer mirrors events (see
   Consequences). While no event has ever been published (a fresh database) the server uses the seed
   directly, so the castle works before and after the import.
2. **Eligibility is pure and Python-only.** `eligible_events` and `default_event` run on the server
   over the published, active events (tests in `apps/regions/tests/test_castle_eligibility.py` carry
   the former golden vectors; the TypeScript port and `castle-events` golden suite are removed).
   Conditions reuse the NPC
   Manager's (`apps.npcs.conditions.holds`), limited to ALWAYS, WORLD_CHANGE, QUEST_STATUS and
   RELATIONSHIP_AT_LEAST; an unknown type never holds.
3. **Repetition is counted in visits.** `CastleVisitState` counts a visit when a client sends a
   new opaque `visitId`; `CastleEventShown` is a display counter per event. No clock, streak,
   countdown or "come back" language exists, and time away changes nothing.
4. **The model only picks an id.** `POST /api/v1/children/<id>/castle/director/` takes a room id
   and a visit id. The server recomputes the eligible set; the model (route
   `generateCastleDirector`, through `run_turn`) sees only the age band, room id and
   `{id, tag}` candidates; `validate_castle_choice` requires an exact member of the set; the child
   sees the authored lines. Every failure is the deterministic default event with
   `source: FALLBACK`. The only writes are the audit row, safety event, usage counters and the
   display counter.
5. **Quill flavour reuses `npc_hint`.** No new route: `apps.npcs.castle_flavour` builds an
   `NpcHintContext` from the ACTIVE release's Quill persona with the authored event line as base
   text and fallback. It sets no flag and writes no state.

**Consequences.** The castle is fully playable without AI and without the server. The server's
default is the best eligible authored event (or the room's quiet default), and the client keeps no
catalog and no eligibility rules: `castleDefaultLines.ts` holds one quiet line per room and age
band, shown only when the API fails or has no approved event for the room (a read-only snapshot of
the seed's quiet events, held by a Vitest drift test; edit events in Django Admin, not there).
Content staff manage events without a deploy; a change to an event is reviewed before children see
it; retired events stop immediately; and the Director still cannot say anything that is not an
approved line. Retiring every published event leaves the castle with only the client's quiet
lines, never the retired copy. Details: `docs/regions/prep/ai_director_prep.md`,
`docs/AI_AND_CHILD_SAFETY.md`, `docs/PLAY_API.md`.
## ADR-066: Derived artifacts (Option C): staff-only records in the existing asset bucket under `processing/artifacts/<env>/`, create-only worker writes, explicit promotion into new unpublished versions, 90/30-day retention

Status: Accepted (owner, 2026-11-18) for the approved items. Recorded on the Lambda branches (`feature/lambda-derived-artifacts` and its
successors, LAI-LAMBDA), reconciled with `main` on `feature/lambda-reconcile-main`
(2026-11-23); in `main` only when the owner merges that branch.
Full record (context, decision, consequences, open items): `docs/processing/adr/ADR-066-derived-artifacts.md`.

## ADR-067: Native audio transcoding with an LGPL FFmpeg layer: Opus primary, MP3 alternative, per-category loudness profiles, own `audio` queue, results on the canonical consumer

Status: Accepted (owner, 2026-11-18) for the approved items. Recorded on the Lambda branches (`feature/lambda-derived-artifacts` and its
successors, LAI-LAMBDA), reconciled with `main` on `feature/lambda-reconcile-main`
(2026-11-23); in `main` only when the owner merges that branch.
Full record (context, decision, consequences, open items): `docs/processing/adr/ADR-067-audio-transcoding.md`.

## ADR-068: Separate Pillow image Lambda for conversion and image thumbnails; new public-facing derivatives are stripped of sensitive metadata; originals kept; no silent historical rewrite

Status: Accepted (owner, 2026-11-18) for the approved items. Recorded on the Lambda branches (`feature/lambda-derived-artifacts` and its
successors, LAI-LAMBDA), reconciled with `main` on `feature/lambda-reconcile-main`
(2026-11-23); in `main` only when the owner merges that branch.
Full record (context, decision, consequences, open items): `docs/processing/adr/ADR-068-image-conversion.md`.

## ADR-069: Staff browser GLB thumbnail capture in Django Admin, stored as private derived artifacts; server-side rendering deferred

Status: Accepted (owner, 2026-11-18) for the approved items. Recorded on the Lambda branches (`feature/lambda-derived-artifacts` and its
successors, LAI-LAMBDA), reconciled with `main` on `feature/lambda-reconcile-main`
(2026-11-23); in `main` only when the owner merges that branch.
Full record (context, decision, consequences, open items): `docs/processing/adr/ADR-069-staff-thumbnail-capture.md`.

## ADR-070: GLB optimization: Meshopt first, then KTX2; compression extensions rejected unless verified and their control is on; no Draco, Batch, Fargate, Blender or server rendering

Status: Accepted (owner, 2026-11-18) for the approved items. Recorded on the Lambda branches (`feature/lambda-derived-artifacts` and its
successors, LAI-LAMBDA), reconciled with `main` on `feature/lambda-reconcile-main`
(2026-11-23); in `main` only when the owner merges that branch.
Full record (context, decision, consequences, open items): `docs/processing/adr/ADR-070-glb-optimization.md`.

## ADR-071: Compatibility-gated processing release and production processing infrastructure as code (no deployment)

Status: Accepted (owner, 2026-11-18) for RELEASE and PRODUCTION (code only). Recorded on the Lambda branches (`feature/lambda-derived-artifacts` and its
successors, LAI-LAMBDA), reconciled with `main` on `feature/lambda-reconcile-main`
(2026-11-23); in `main` only when the owner merges that branch.
Full record (context, decision, consequences, open items): `docs/processing/adr/ADR-071-processing-release-and-production.md`.

## ADR-072: Engineering governance: CLAUDE.md and AGENTS.md are the agent entry points, docs/engineering and docs/adventures hold the standards, and multi-agent work stays owner-gated

Status: Accepted (project owner, 2026-11-18). Branch `feature/engineering-standards`.
This ADR changes no runtime architecture, no data model and no deployed resource.

**Context.** Up to five Claude Code agents (Claude-01 to Claude-05) work at the same time in
separate Git worktrees, coordinated by ChatGPT as project manager and gated by the project owner.
Rules lived in a 380-line `CLAUDE.md`, `docs/TESTING_STRATEGY.md`, this log and Trello card text.
Branches collided on shared state: ADR-055 was used twice (resolved by reserving ADR-063), and the
2026-11-18 audit found ADR-070 used for two different decisions on two open branches. There was no
tool-neutral agent file, no written branch, integration, release or Trello workflow, no staged
Definition of Done and no adventure standards (jumping, scoring, accessibility, shared managers).

**Decision.**
1. `CLAUDE.md` stays the mandatory entry point for Claude sessions and keeps the product rules;
   `AGENTS.md` holds the tool-neutral agent operating rules. `CLAUDE.md` summarizes, and
   `AGENTS.md` details, agent operations. The governance documents (`CLAUDE.md`, `AGENTS.md`,
   `docs/engineering/` and `docs/adventures/`) are the final authority after the owner. Precedence:
   owner decision, then those standards, then accepted ADRs and all other documents. An older
   document that conflicts with the standards is stale and is corrected to match (governance
   rule 9).
2. Detailed policy lives in `docs/engineering/` and adventure standards in `docs/adventures/`, each
   with copy-ready templates. Existing canonical documents stay canonical and are linked, not
   copied: this log for ADRs (no `docs/adr/` directory), `docs/TESTING_STRATEGY.md` for check
   cadence, `docs/ARCHITECTURE.md` and the subsystem documents for design.
3. Completion has separate gates: Development Complete, Integration Complete, Owner Accepted and
   Complete. Agents can reach Development Complete; only the owner records acceptance, merges or
   authorizes deployment.
4. Trello owns task ownership, priority and workflow state; GitHub owns code evidence. Existing
   Trello lists are mapped, not renamed.
5. ADR numbers are reserved in this registry on `main` before a branch uses them (governance
   rule 8; procedure in `docs/engineering/multi-agent-workflow.md`).
6. `make docs-check` (`scripts/check_engineering_docs.py`, standard library only) checks required
   documents, status lines, relative links, template sections and merge-conflict markers. It runs
   in `make js-check` and in CI next to `npm run adr:check`.
7. Jumping is a shared game-engine capability that adventures may use; it is not a requirement
   for every adventure (owner, 2026-11-18). An adventure that uses jumping keeps the
   accessibility rules: a non-jump route, safe recovery and no lost progress.

**Alternatives considered.** One larger `CLAUDE.md` (rejected: loads into every session and
cannot serve other agent tools); one file per ADR under `docs/adr/` (rejected: this log's
governance already rejects the move); a documentation framework (rejected: new dependency for a
check that a 250-line script does); an automated orchestrator now (deferred: interface documented
in `docs/engineering/multi-agent-workflow.md`, not implemented).

**Consequences.** Agents read a short entry point and the policy for the task at hand. More files
need upkeep; `make docs-check` catches missing files and broken links. Open branches must re-read the
new rules before their next push; nothing in them is invalidated.

**Security implications.** None at runtime. The security policy restates existing safeguards
(child privacy, deny-by-default authorization, no secrets in source or Trello) and makes no
regulatory compliance claim.

**Implementation impact.** Documentation, one Python script with unit tests in `tests/repo`, one
`Makefile` target and one CI step. No application, schema or infrastructure change, and no file
under a path that triggers a deploy workflow.

**Related tickets.** Trello: Learning Adventure Island Engineering Standards and Multi-Agent
Development Governance.

**Related ADRs.** ADR-019, ADR-020, ADR-033, ADR-045, ADR-047, ADR-053, ADR-063, ADR-064.

**Owner approval.** Accepted by the project owner, 2026-11-18.

## ADR-060: The player has a configurable cylindrical footprint, and gait follows the movement collisions allowed

Status: Proposed (2026-11-15, owner QA defects 1 and 2). Development only; awaiting owner QA.
Amends ADR-055 (collision) and ADR-056 (the avatar mirrors the controller).

**Context.** Owner play-testing found the third-person avatar walking away from a camera that had
stopped (backing into a wall), and a child able to walk half into Storykeeper Castle's walls. The
shared controller tested a single point against every collider, chose gait from the velocity it
asked for rather than what collisions allowed, and `withoutRootMotion` dropped only top-level
position tracks, leaving a Mixamo walk's travel on its hips bone.

**Decision.**

1. **The child is a vertical cylinder**: `movement.collision.radius` (0.35 m) plus a `skin`
   (0.02 m), the same in both perspectives, per-location override only where needed
   (`playerCollision.ts`, validated). Only the horizontal footprint grows; heights never change.
2. **Blocking is circle-versus-box**; standing, landing and riding go by the feet first and by the
   body's edge only where nothing jumpable is underfoot, so no barrel or platform gets taller.
   A child already overlapping a box may only move away from it.
3. **Gait, movement state and walk playback come from the distance the child's own walking
   really covered** (`locomotionSpeed`), not from the velocity requested; platform carry is not
   walking. A blocked step comes up flush to the obstacle, so contacts never flicker.
4. **No root motion from any rig**: position tracks on the model's top-level nodes are dropped
   and the skeleton root bones keep only their vertical motion (`withoutRootMotionFor`).
5. **The third-person boom does not lift (superseded 2026-12-20, T139).** Originally the boom
   could lift over a wall behind the child; the owner directed that the camera keep the child's
   viewing angle and only shorten its distance when obstructed (backing into a solid made the
   view rise and look down). The invisible walls at the world's edge never obstruct the camera:
   there the child just stops, the view unchanged.

**Why 0.35 m.** The placeholder explorer's body is 0.27 m in radius; a typical published
character is about 0.23 to 0.28 m at the shoulders. 0.35 m keeps the visible body out of a wall
face with a small margin and passes every authored doorway (2 m in the castle). It is a starting
value within the 0.30 to 0.45 m band, not an objective truth; owner QA may tune it. Swinging arms,
wings and held items are deliberately not counted, so the footprint is stable across frames.

**Consequences.** Children stop about 0.37 m from walls and solid props (was 0); Pirate Builder
Bay's broken bridge stops them 0.37 m earlier. Storykeeper Castle's costume racks moved back 0.7 m
so the Trophy Room door's landing point stays clear. A development-only collision view
(`?collisionDebug=1`) shows the footprint, both positions and nearby colliders.

## ADR-073: The Heart of Firepeak is a new Place with one seven-zone 3D Area, built from generic multi-instance puzzle kinds

Status: Accepted (architecture). Owner approval in principle 2026-11-23; the acceptance takes
effect when the owner merges the registry change `docs/adr-073-080-081-acceptance`. This accepts
the architecture only. Gameplay acceptance of the Heart of Firepeak is the owner QA gate FPV-24,
which is still pending. Proposed 2026-11-18.
Numbering: first written as ADR-070, which collided with the GLB optimization policy on
`feature/lambda-derived-artifacts`; renumbered to ADR-073 by owner decision (2026-11-19).
Builds on ADR-033 (one Django backbone), ADR-041 (Island, Place, 3D Area), ADR-047 (Django
content authoring), ADR-050 (Sound Manager), ADR-054 (NPC Manager), ADR-063 (jumping; ADR-055 on
the movement branches) and ADR-056 to ADR-060 (camera, avatars, running, platforms, footprint). Full contract: `docs/firepeak/HEART_OF_FIREPEAK_DESIGN.md`.

**Context.** The owner asked for a seven-zone Firepeak adventure with walking, jumping, hazards,
NPCs and varied learning encounters. Firepeak already has an owner-playtested Place
(`firepeak-volcano`, "The Volcano Awakens"). A Place holds at most one 3D Area
(`regions_one_area_per_place`), and the five existing puzzle kinds are single-instance on the
client (one puzzle per kind per Area).

**Decision.**

1. **New Place, one Area.** `firepeak-heart` ("Heart of Firepeak") on the home Island with one 3D
   Area of seven zones joined by gates that open on world changes. The existing Place, quest and
   saves are untouched. The adventure is the quest `the-heart-of-firepeak`, not gated on
   The Volcano Awakens. No new model: Realm = Island, Adventure = quest, Zone = a section of the Area.
2. **Two generic puzzle kinds**, `CHOOSE_ANSWER` and `ORDER_SEQUENCE`, multi-instance on the client,
   with per-band authored variants, symbols beside every option (never colour alone), and practice
   grading once solved (nothing recorded). They serve numbered platforms, rock samples, shapes,
   paths, switch sequences, crystal arrangement and story sequencing without a mechanic per puzzle.
3. **Safe movement.** Lava is drawn by `effects.lava` with `visualOnly` and respawns through the
   height-aware `platforming.hazards`, so jumping over it works. Checkpoints sit at ground level.
   Every required route is walkable without a jump; optional jump routes lead only to optional
   rewards. No lives, timers or loss.
4. **Achievements are keepsake items** granted by reward rules (ADR-033: no achievement model).
5. **Names.** The fire-spirit companion is Kindle, because Professor Ember already exists.

**Consequences.** Two Firepeak Places appear in the Realm Explorer. A migration adds two values to
the puzzle-kind constraint. The client must ship before the server serves the new kinds (an
unknown kind fails the bootstrap parse). Falling rocks and timed steam pushes are not built; they
need a telegraphed moving-hazard runtime. Great Storybook and Trophy Room registration waits for
the Storykeeper branch.

**Validation against `main` `1b0a50a3` (2026-11-23, LAI 03).**

| Property | Where it holds | Evidence |
|---|---|---|
| Separate Place, existing Place untouched | `firepeak-heart` and `firepeak-volcano` in `content/exported/locations.json` | `test_firepeak_heart_import.py::test_existing_firepeak_volcano_content_is_unchanged` |
| One Area of seven zones, six gates | `firepeak_heart_layout.ZONES`, gates opened by world changes (`effects.openings`) | `test_firepeak_heart_layout.py::test_seven_zones_in_order_with_six_gates`, `test_each_zone_is_reachable_once_the_gates_before_it_are_open` |
| Generic `CHOOSE_ANSWER` and `ORDER_SEQUENCE`, multi-instance, practice after solve | `firepeak_heart_content.PUZZLES` (7 choose, 4 order), `regions.0007` | `test_firepeak_heart_seed.py`, `test_firepeak_heart_play.py::test_practice_replay_on_a_solved_choose_answer_records_nothing`, `AreaPuzzleLayer.test.tsx` |
| Required routes walkable without a jump | grid walk with every jump removed | `test_firepeak_heart_layout.py::test_every_jump_has_a_no_jump_alternative_to_what_it_leads_to` and the stairs and shard route tests |
| Jumping kept as an optional shared capability | `JumpConfiguration.enabled` defaults to true and nothing in the Heart scene turns it off; optional hop routes, the jump log and the crumbling stone | the hop-limit tests (`test_every_hop_rises_little_and_gaps_are_short`) |
| No lives, timers or loss | no lives, countdown or time limit anywhere in the Heart's code; a hazard only returns the child to a checkpoint | hazard and checkpoint tests in `test_firepeak_heart_layout.py` |
| Two Firepeak Places on the map | both Places are on the home Island | `PlaceCard.test.tsx`, `firepeakRegion.test.ts`, `firepeakHeartRegion.test.ts` |

**Amendment (2026-11-23).** This records what was built after the decision. It does not change
any approved behaviour:
- Decision 3 mechanism: lava is still drawn by `effects.lava` (`visualOnly`), but the respawn now
  runs through the shared engine bridge (`gameplay.hazards` plus `gameplay.checkpoints`, eight
  checkpoints, GE-073 and GE-090), not `platforming.hazards`. It is still height aware: jumping
  over the lava is safe and touching it returns the child to the last checkpoint.
- The Consequences paragraph is stale. The telegraphed falling rocks (2 s ground mark and rumble,
  optional summit route only) and the steam push (`environment.volumes`, which never pushes toward
  a hazard and switches off once the forge is restored) are built on the shared runtime
  (`firepeakHeartVersion` 5).
- Storykeeper's Castle is on `main`. Firepeak is not registered there. Whether it gets a page or a
  seventh pedestal is an owner decision (FPV-22, `docs/firepeak/STORYKEEPER_INTEGRATION.md`).
- Open gameplay defect, not architectural: Area puzzle solves record no skill evidence
  (FPV-D10, owned by LAI 06). Ten of Firepeak's eleven puzzle skill ids are not learning
  objectives (`docs/firepeak/CURRICULUM_AUDIT.md`).


## ADR-074: Environmental image assets and materials in the Asset Library (contract env-assets/1)

Status: Accepted (architecture). The owner approved the design (D-1) on 2026-11-28, and LAI 07 and
LAI 04 agreed the interface on 2026-11-28 (Trello #273, amendments A1 to A4). The acceptance takes
effect when the owner merges PR #116. Runtime rendering is LAI 04's later work (Trello #276).
Builds on ADR-028 (asset licences), ADR-030 and ADR-035 (one asset catalog), ADR-047 (versioned
content), ADR-064 and ADR-068 (canonical processing, the Pillow image function) and ADR-070 (KTX2
gates). Full detail, the audit and the contract: `docs/ENVIRONMENT_ASSETS.md`.

**Context.** Realms need image-based environment detail (surfaces, sprites, decals, skies,
particles) and reusable materials, not a model for every detail. The Asset Library already
stores, validates, versions, delivers and protects image files. ADR-047 already versions authored
JSON. ADR-068 already converts images away from the web server.

**Decision.**

1. Images stay `ContentAsset` plus `AssetVersion` (kinds `texture`, `sprite`, `image`).
   - How an image is drawn is an `ImageProfile`: an asset default plus an optional per-version
     override, the CollisionProfile pattern.
   - A profile holds the role, colour space, alpha, sampling, sprite, decal and particle sizing,
     sheets, sky layout and normal convention (OpenGL only).
   - Image space has its origin at the top left; the default sprite anchor is `[0.5, 1.0]`.
   - Profiles never produce collision.
2. A material is a `ContentAsset` of kind `material` that holds no file, with an ADR-047
   authorable `MaterialDefinition` (kind `material`).
   - Its published body names texture asset ids by slot, plus factors and UV defaults.
   - Channels follow glTF and Three.js: occlusion R, roughness G, metalness B, opacity G.
   - A material's cache key covers its body only; each map is cached by its own image key.
3. Delivery is additive to the child-scoped resolver (contract `env-assets/1`).
   - Image entries gain `media.hasAlpha`, `media.colourModel` and a `render` block.
   - Material entries inline their maps' image entries.
   - Colour images are sRGB. Data maps are linear and are never colour-managed (the runtime uses
     `NoColorSpace` for them).
4. Scenes name these by id, under keys ending in `AssetId` or `AssetIds`.
   - The regions dependency provider protects them, bare `assetId` keys included.
   - The region catalog marks a material deliverable once it is published.
   - A new authoritative `materials` provider protects textures used by published materials and
     reports the 3D Areas reached through those materials.
5. New environmental assets need a verified, permitted licence before published content uses
   them: CC0-1.0, original or proprietary. Attribution licences are barred by ADR-028. Images
   without an image profile are unaffected; legacy remediation is Trello #283.
6. No new storage prefix, IAM grant, dependency or runtime-specific type is added. Pillow stays
   out of Django. Standalone KTX2 waits for ADR-070's gates, and the 4096 px a side and 16 Mpx
   limits stay.

**Consequences.** One catalog, one storage path and one versioning model serve every asset
family. Runtimes (Three.js now, possibly a Unity adapter later) read the same plain-unit answer.
LAI 04 owns rendering, the scene fields and the client parser for material entries. LAI 01 owns
the Treasure Rush pilot.

## ADR-075: Independent child sign-in is the primary model: each child has their own parent-managed sign-in in a separate child Cognito pool, exchanged for a Django child session bound to one child

Status: **Accepted by the owner (2026-11-29, OD-1 to OD-15)** for development (LAI 08, LAI-AUTH-01
to 10, Trello #97 and #98 to #107, PR #119). Number reserved by the registry pull request #120,
merged to `main` (074 went to LAI 07, #117). Not merged, not deployed; no Cognito resource created or
changed. Creating the child pool, production provisioning and any live AWS change need separate
owner authorization (OD-3), and real child accounts stay off in production until the consent text
and the privacy requirements are approved (OD-2). Design, risks and the record of the owner's
decisions: `docs/platform/FAMILY_CHILD_AUTHENTICATION.md`. Replaces this branch's earlier proposal
(commit `5ed26189`) that made parent-led family login primary.

**Context.** The owner decided (2026-11-27) that every child has their own login, created and
controlled by their parent, and that parent-authenticated profile switching is not the primary
mechanism. Before this decision children never authenticated (ADR-022), web gameplay ran on the
parent's full-privilege bearer token behind an arithmetic `ParentGate`, and the only child-scoped
credential was the Android WebView's game cookie (ADR-036). The parent pool uses email as its
username attribute, which Cognito cannot change, and has public sign-up and email recovery.

**Decision.**
1. **Hierarchy.** `ParentAccount` owns each `ChildProfile`; a `ChildProfile` may have one live
   `ChildCredential`. Enabling sign-in adds that row only: no profile is created, and child ids and
   every progress record are unchanged. Parents keep administrative control; a child can never
   change their own sign-in or grant themselves anything.
2. **Two pools.** The parent pool is unchanged. Children are users of a separate child pool:
   sign-in by a `preferred_username` alias (the login name), an opaque internal username, no email
   or phone, `AllowAdminCreateUserOnly`, no self-service recovery, MFA off, token revocation on, the
   shortest token lifetimes. Its one app client allows `ADMIN_USER_PASSWORD_AUTH` only. Only Django
   administers it, with an IAM policy listing its nine admin actions on that pool.
3. **Server-side sign-in (OD-10).** The child types their login name and password into the app,
   which posts them to `POST /api/v1/child-auth/session/` (same-origin header required). Django
   calls `AdminInitiateAuth` with its IAM role, verifies the returned access token with the ADR-024
   checks against the child pool's issuer and client, revokes the refresh token and keeps only the
   identity. No child-pool token ever reaches a browser, so a child cannot use Cognito's
   self-service API to change their own password or delete their pool user (risk R1 closed).
4. **Identity mapping.** A child is identified by `(issuer, sub)` from the verified token, plus an
   internal `username` equal to the credential's opaque `provider_username`. Login names are never
   identity keys and can change. A removed sign-in leaves a tombstone so a `sub` never maps to a
   child again.
5. **Shared rate limits (OD-10).** Attempts are counted in PostgreSQL (`AuthRateLimit`, HMAC keys),
   shared by every process: a login name pauses after 10 failures in 15 minutes (a parent's new
   password lifts it), a client address after 50 attempts in 15 minutes, and the child-auth and
   management routes have shared DRF throttles (risks R2 and R3 closed). Cognito's paid threat
   protection is not adopted; the comparison is in the design document.
6. **The child session.** After every check (credential active, sign-in after the revocation line,
   child and parent active, consent given) Django sets `lai_child_session` (opaque, SHA-256 stored,
   HttpOnly, Secure, SameSite=Strict, `/api/v1/`; 12 h absolute, 2 h idle, OD-8).
7. **Deny by default.** The child session is accepted only on a pinned allowlist of child gameplay
   routes and methods, added by `ChildScopedMixin`, and only for its own child (a sibling or stranger
   is the same 404). Every other route never reads it (401): account, child management, sign-in
   management, consent, photos (OD-14), co-op (OD-15), launches, AI history, resets. Writes need an
   HMAC CSRF header and a same-origin `Origin`, as ADR-036.
8. **Parent control, Django as revocation authority.** The parent enables, renames, resets, pauses,
   resumes, signs out everywhere, forgets remembered devices, turns "remember me" on or off and
   removes the sign-in. Actions that grant or restore access need a recent parent sign-in (5
   minutes, ADR-043, OD-5); protective ones (pause, sign out everywhere, forget a device, turn
   "remember me" off, withdraw consent) take effect at once. Each moves `tokens_valid_after` and
   revokes sessions and devices in PostgreSQL first; the pool follow-up is best effort, and a pool
   deletion that could not finish is retried by `manage.py child_sign_in_maintenance`. Passwords
   pass through Django to the pool only and are never stored, returned, logged or audited.
9. **Remembered and shared devices (OD-8).** "Remember me" is off for every child until the parent
   turns it on, and works only while it stays on. It sets a separate device cookie
   (`/api/v1/child-auth/` only, 30 days, rotated on use) that reopens a session for that one child
   after every check. Turning it off, a password reset, a pause, sign-out-everywhere, consent
   withdrawal or removal ends every remembered device. One child per browser: a new child's sign-in
   ends the previous child's session and device there.
10. **Passwords and login names (OD-6, OD-7).** 8 to 64 characters, no composition rules, not
    containing the login name, not on Django's common-password list (checked offline), password
    managers supported. Login names: 4 to 20 of `a-z 0-9 . _ -`, not the nickname; no real name or
    email is asked for. The minimum length is under review against NIST SP 800-63B-4 (design
    document, section 6).
11. **Consent fails closed (OD-2).** A narrow `ParentConsent` records consent to an approved text
    version (`LAI_CHILD_SIGN_IN_CONSENT_VERSION`, empty by default). Production refuses any version
    not listed in `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS` (empty), so real child sign-in needs
    a reviewed code change after owner and legal review. A draft text is in
    `docs/platform/CHILD_SIGN_IN_CONSENT_DRAFT.md`; the consent design stays with LAI-0308 (G9).

**Not part of this decision.** Mode A (parent-led family login, picker, PIN) stays deferred
(OD-13). No restricted parent preview and no parent impersonation (OD-9). No public child profile,
child messaging or contact with other adults; child photos stay parent-only with no facial
recognition or biometric identification (OD-14).

**Alternatives rejected.** Children in the parent pool (email usernames, public sign-up, and parent
routes would have to exclude child tokens: default-allow). Child bearer tokens on every route (the
same exclusion problem, no immediate revocation). Browser SRP sign-in followed by a token exchange
(the first design of this ADR): the child held a pool token for minutes (R1). Cognito threat
protection as the brute-force control (per-user cost, and a shared Django limiter does the job).
Parent-authenticated family login with a picker and PIN as the primary mechanism (deferred).

**Consequences.** Supersedes ADR-022's "children never authenticate" (amendment note there) and
the "not decided" rows in `security-policy.md` section 5 and `architecture-rules.md` section 6.1
(rewritten and approved, OD-11). Extends ADR-024 (a second, non-bearer credential) and reuses
ADR-036's cookie pattern; depends on ADR-043 (both accepted 2026-11-29, OD-4). Adds one Cognito
pool and one IAM policy (CDK defined opt-in, not deployed; G7). The arithmetic `ParentGate` is
retired once the replacement controls are verified (OD-12; follow-up, not on this branch).
Remaining risks: `docs/platform/FAMILY_CHILD_AUTHENTICATION.md` section 13.

## ADR-076: Gameplay-based learning submissions: only a deliberate commit builds a puzzle submission; graders unchanged; `commitMethod` is analytics metadata only

Status: Proposed (LAI 06, TR2-06, GitHub #135, Trello #292). The number was reserved by PR #142
(merged as 1253a571). Owner decision O-4
(2026-11-28, recorded on PR #138) approved the direction. Builds on ADR-020 (the engine never
grades), ADR-047 (versioned puzzle content) and the interactive learning contract (#102,
`docs/scoring/INTERACTIVE_LEARNING.md`).

**Context.** Treasure Rush 2.0 asks children to answer by playing: landing on a stone, bouncing on
a pad, bumping a block, carrying an item into a zone, pressing a plate. Movement is not learning.
A child who misses a jump, falls in the creek or is bumped by a log has made no answer, and must
never be marked wrong, given a supported result or shown a mistake. The server cannot tell a
motor slip from a wrong answer, because every graded submission is evidence.

**Decision.**

1. Only a **deliberate commit** builds a submission: `LAND` (grounded on the target for the commit
   time), `BOUNCE`, `BUMP` (from below), `CARRY` (dropped inside the deposit zone), `PRESS` (until
   the plate latches) or `ACTION` (the accessible button, available for every target). The engine
   emits candidate commits as typed events; the puzzle layer (React) turns them into the puzzle's
   existing submission. The engine never decides correctness.
2. Falls, recoveries, respawns, carried arrivals, early step-offs and course events are never
   commits, so they never reach a grader. They stay presentation or `DEFERRED`/`INFORMATIONAL`
   engine events, and only graded paths write `SkillEvidence`.
3. The puzzle kinds, schemas and graders are unchanged. A partial sequence is refused (400
   `invalid_submission`), never graded as wrong.
4. The solve request may carry `commitMethod` (one of the six). It is stored on
   `PuzzleAttempt.commit_method` (migration `game_sessions 0009_puzzle_attempt_commit_method`) for
   analytics only. Grading, evidence, support levels, mastery, rewards, XP and stars never read it,
   and it is not shown to the child or the parent. An unknown value is a 400 and nothing is
   recorded.
5. Support levels are unchanged: hints and earlier wrong tries only. A wrong commit the child
   undoes before the submission is complete is never sent.

**Consequences.** Gameplay answers produce the same evidence as the panel UI, by test. An engine
claim cannot become evidence without a new, reviewed writer (a structural test lists the only
evidence writers). If the engine event `learning.answer.submitted` should carry `commitMethod`,
that is a separate, additive change to the v1 contract owned by LAI 04 (with its Django
validator), not part of this decision.

## ADR-077: Per-child platforming setting (Relaxed, Standard, Challenge), parent-owned and independent of age band and mastery

Status: Proposed (LAI 06, TR2-06, GitHub #135, Trello #292). The number was reserved by PR #142
(merged as 1253a571). Owner decision O-3 (2026-11-28, recorded on PR #138) approved the direction. The
engine side is LAI 04's ER-06 (#134). Fits ADR-075 (child sign-in, LAI 08 #119) as agreed with LAI
08 on 2026-11-28.

**Context.** Treasure Rush 2.0 has real platforming. How hard the jumps are is a motor dial, not
a learning dial: a four-year-old may jump well and an eight-year-old may not. Today motor assist
follows the age band only (`game/src/sdk/profiles.ts`), and no per-child setting exists.

**Decision.**

1. A child has one platforming setting: `RELAXED`, `STANDARD` or `CHALLENGE`. The default is
   **Standard for every child**, whatever the band (O-3). It is independent of the age band and of
   mastery; neither dial reads the other.
2. It is stored in `game_sessions.ChildGameplaySettings`, one row per child (`ChildOwnedModel`,
   deleted with the child), migration `game_sessions 0010_child_gameplay_settings`. No row means
   the defaults. The same record may later hold the camera preference (LAI-JMP-01d).
3. The parent controls the persistent setting through
   `GET|PATCH /api/v1/children/<id>/gameplay-settings/`. The route is deny by default: no token is
   401, another family's child is 404, the game runtime cookie and a child session get 401 (it is
   not on the child sign-in allowlist). Writes are closed and validated.
4. The game reads the setting from the region bootstrap it already loads
   (`platforming: {setting, easiestAllowed}`), read-only. The engine applies it
   (`platformingBySetting`, ER-06): gaps, platform speeds, coyote and buffer windows, the commit
   dwell, hazards and optional routes.
5. **Temporary easier choice, evaluated and adopted in this form:** the parent also sets
   `easiestAllowed` (default `RELAXED`). In the game the child may pick an easier setting for the
   current visit only, never easier than `easiestAllowed` and never harder than the parent's
   setting. The choice is client state: it is never saved and needs no child write route.
   Setting `easiestAllowed` equal to the setting turns the choice off.
6. An easier setting never reduces evidence, mastery, stars or rewards. Grading, evidence,
   mastery, rewards and scoring never read the setting; a structural test pins the only readers
   (the settings API and the region bootstrap), and identical play under Relaxed and Challenge
   records identically.

**Consequences.** Parents get one simple control; children can ease a hard course without asking
and without losing anything. Changing the default or adding a child-saved setting is a new
decision. The parent dashboard control (UI) is separate work.

## ADR-080: North Pole is a Realm with one Place, one large 3D Area and nine quests, gated by world changes

Status: Accepted (architecture). Owner approval in principle 2026-11-23; the acceptance takes
effect when the owner merges the registry change `docs/adr-073-080-081-acceptance`. Gameplay
acceptance is the SEA-04 owner QA, which is still pending. History: accepted for development on
`feature/north-pole-adventure` on 2026-11-18 and Proposed in the registry; now on `main`.
Contract: `docs/north-pole/NORTH_POLE_DESIGN.md`.

**Context.** North Pole: The Missing Christmas Star is the first seasonal adventure (Trello SEA-04).
It needs nine progressive quests, nine explorable locations, jumping throughout, all three age
bands and staff-editable content, without a second engine, catalog or progress model (ADR-020,
ADR-033).

**Decision.**

1. Realm `north-pole` (catalog World), Place and 3D Area `north-pole-village` (one Area per Place,
   ADR-041 B). The nine locations are zones of that Area joined by snowdrift gates that
   `effects.openings` removes.
2. The adventure is nine `Quest` rows (`np-q01` to `np-q09`) with `WORLD_CHANGE` prerequisites.
   Gates and puzzles depend on world change keys recorded by puzzles, chests and pickups, never on
   quest acceptance, so a child is never stuck behind an unaccepted quest.
3. Challenges reuse the shared kinds: CHOOSE_ANSWER and ORDER_SEQUENCE (ADR-070, merged from the
   Firepeak workstreams unchanged), single-instance kinds at most once each, and math chests with
   authored `ChallengeSpec` plus Question Studio pools (ADR-046). `LIFE_SCIENCE` is added to the
   shared subject list.
4. Every jump has a walking route; arithmetic unlocks build walkable bridges; falls return to the
   last checkpoint; nothing earned is ever removed.
5. Snowfall, fog, aurora and per-Area lighting are generic `scene.atmosphere` / `environment` data
   (no holiday names in engine code).
6. The branch is based on `feature/treasure-rush-palm-trees` (shared movement) and stacked on
   `feature/firepeak-volcano-adventure` (the integration of the shared puzzle kinds, their React
   panels and the golden vectors regenerated with them), so it merges after both. Resolving the
   shared golden-vector conflict a second, different way was rejected.

**Consequences.** No new progress or reward model. The React panels for the shared puzzle kinds
come from Firepeak (`fp/puzzle-ui`, merged through the Firepeak branch). Until Firepeak merges,
the North Pole branch's diff against `main` also contains Firepeak.
Cosmetics are owned, not equipped; collectible-set completion items are not granted server-side
(shared gaps, documented).

**Validation against `main` `1b0a50a3` (2026-11-23, LAI 03).**

| Property | Evidence |
|---|---|
| One Realm `north-pole`, one Place and Area `north-pole-village`, nine zones | `test_north_pole_seed.py`, `test_north_pole_layout.py::test_each_gate_alone_opens_exactly_its_own_zone` |
| Nine quests `np-q01` to `np-q09`, each with a `WORLD_CHANGE` prerequisite (`np-q01` is `ALWAYS`) | `content/exported/quests.json`; the seed test checks the offered quests equal `QUEST_IDS` |
| Puzzles depend on world changes, never on quest acceptance | `test_north_pole_seed.py`: one test plays the whole adventure with only `np-q01` accepted, then accepting the other eight credits them as completed (NP-D3) |
| No deadlocks | `test_north_pole_puzzles.py::test_keys_unique_and_chain_is_acyclic_and_ordered`. A 2026-11-23 closure check also found all 27 puzzles and all 5 chests reachable from the start state |
| Replay | the rewards-once-and-practice test: solved puzzles grade as practice and grant nothing, and the post-story practice chests repeat without granting |
| Walking route for every jump; falls return to a checkpoint | `test_every_required_thing_is_reachable_on_foot_with_the_gates_open`, the water hazard and 11 checkpoints |

**Amendment (2026-11-23).** These corrections do not change any approved behaviour:
- Decision 3: the shared puzzle kinds are ADR-073, not ADR-070. ADR-070 is the GLB optimization
  policy; the owner renumbered the Firepeak decision on 2026-11-19.
- Decision 6 is historical. Both branches are on `main`, so the diff note no longer applies.
- Consequences: collectible-set completion is now granted server-side (`inventory.services`,
  FPV-18). The tenth snowflake grants the scarf once.
- Open gameplay defects, not architectural: Area puzzle solves record no skill evidence
  (FPV-D10, LAI 06). Nine North Pole skill ids are not learning objectives
  (`docs/north-pole/CURRICULUM_AUDIT.md`). Every collectible plays the star-fragment cue
  (`docs/north-pole/NORTH_POLE_OWNER_QA.md`, known gap 8).

## ADR-081: Seasonal events are Django content in their own app; availability never removes progress

Status: Accepted (architecture). Owner approval in principle 2026-11-23; the acceptance takes
effect when the owner merges the registry change `docs/adr-073-080-081-acceptance`. Gameplay
acceptance is the SEA-04 owner QA, which is still pending. History: accepted for development on
`feature/north-pole-adventure` on 2026-11-18 and Proposed in the registry; now on `main`.

**Context.** Trello SEA-01/SEA-03 ask for seasonal scheduling and featuring. Nothing in the backend
models seasons; `react/src/features/island/seasons.ts` is a client-only calendar note.

**Decision.** A new app `lai/apps/seasons` (own migrations) holds `SeasonalEvent` (theme,
YEAR_ROUND or WINDOW_ONLY availability, an annual window that may cross the new year, featured
flag, active flag, linked Realms and Places, seasonal reward items, audio cue ids, decoration
theme) and `SeasonalCompletion` (child-owned, one per child, event and season year, recorded from
the event's completion world change). Discovery hides a WINDOW_ONLY Place only outside its window
and adds `seasonal` metadata to served Realms and Places. Staff configure everything in Django
Admin. Content stays year-round unless staff restrict it.

**Consequences.** Holidays are data, not engine branches; Hanukkah, Thanksgiving, Halloween, Easter
and Lunar New Year need content only. Hidden content keeps every save and reward. Parent
preferences for cultural or religious themes (SEA-03) remain a later task.

**Validation against `main` `1b0a50a3` (2026-11-23, LAI 03).**

| Property | Evidence |
|---|---|
| Staff control dates in Django Admin | `SeasonalEvent` is registered with activate and deactivate actions; `SeasonalCompletion` is not in Admin (child data). `test_admin_registration_and_actions` |
| Invalid windows rejected | `clean()` and the all-or-none check constraint; `test_invalid_events_are_rejected`, `test_valid_event_with_feb_29_passes_and_db_requires_all_or_none` |
| Outside the window, content is unavailable, not deleted | `discovery._visible_regions` excludes hidden Places; `test_window_only_place_hidden_outside_and_shown_inside`, `test_islands_api_hides_and_marks` |
| Enforced on the server | `launch.create_launch` and `redeem_ticket` both call `discovery.visible_region`. New test `test_launch_outside_the_window_is_refused_and_saves_survive`: 404 outside the window, 201 back inside |
| Saves and rewards preserved | the same test: world changes, inventory and `SeasonalCompletion` are unchanged while hidden |
| Date boundaries | `test_window_crossing_the_new_year`, `test_window_inside_one_year`, `test_feb_29_edges`, `test_a_single_day_window_and_no_window`, `test_season_year`, `test_receiver_uses_season_year_for_january`. New test `test_the_window_opens_on_the_server_date_in_the_configured_time_zone` |
| Reusable for future holidays | holidays are `Theme` choices and data; no holiday name appears in engine code |

**Amendment (2026-11-23).** These clarifications do not change any approved behaviour:
- The date is the server's: `timezone.localdate()` in `settings.TIME_ZONE`, which is `UTC`. A
  window therefore opens and closes at midnight UTC, not at the family's local midnight. An
  owner decision is open on whether to keep UTC or move to a family-local date.
- Gating applies when a game is launched or redeemed. A game session started inside the window
  is not cut off when the window closes (no time limits, CLAUDE.md section 11). The next launch
  outside the window is refused.
- Seasonal `reward_items` link items to an event for authoring only; no code reads them yet. Availability
  never revokes an item.

## ADR-078: Scripted telegraphed movers (rolling logs, barrels) on the engine bridge without a physics library: amends ADR-059's exclusion for kinematic, deterministic movers only (swings and vines stay excluded)

Status: Proposed (LAI 04, Treasure Rush 2.0 ER-03, GitHub #134, Trello #287). The number was
reserved in the registry on 2026-11-28. Owner decision O-6 (2026-11-28, recorded on PR #138)
approved the direction: scripted rolling logs, barrels and other telegraphed obstacles with no
physics dependency. Amends ADR-059 and the engine decision E6
(`docs/engineering/game-engine/decisions.md`: no physics library); builds on ADR-020 (the engine
never grades) and the hazard recovery path of ADR-059 item 6.

**Context.** Crocodile Creek's log ravine (`docs/TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md`, S3)
needs logs that roll down a lane, with a warning before each one and a gentle return to a safe
nook on contact. ADR-059 builds platforms as scripted boxes and the engine excludes a physics
library, so rolling, swinging and rope bodies were left out pending a decision. A rolling log
does not need a physics engine: its path, speed and timing are authored, so it can be a pure
function of time, like a moving platform. Swings and vines need attachment and release mechanics
and are a different question (ER-12), not covered by O-6.

**Decision.**

1. **Kinematic, scripted and deterministic movers are allowed; physics simulation is not.** A
   rolling mover's state (phase, distance, position, heading, roll angle) is a pure function of
   the runtime's simulated time and its authored spec. There is no integration, no forces, no
   collision response and no randomness. The same time gives the same state on every device and
   in tests. The movement controller stays authoritative and is not changed.
2. **One opt-in component, `gameplay.rollers`** (`game/src/components/rollers.ts`). Each roller
   follows an authored lane (waypoint offsets walked with the shared `pathMotion` leg maths) at an
   authored speed through a fixed cycle: REST (despawned, optional pause), TELEGRAPH, ROLLING.
   With no `gameplay.rollers` in an Area nothing changes.
3. **Every roll is telegraphed.** The warning is at least 1.5 s (the existing
   `MIN_TELEGRAPH_SECONDS`), enforced in validation, including the first roll after
   `startDelaySeconds`. The engine emits `RollerTelegraphed`, `RollerStarted` and `RollerEnded`
   presentation events and exposes the live state through `RollersService`; a steady warning is
   flagged under reduced motion. No countdown is shown to the child.
4. **Contact is the existing hazard contact, never a new punishment.** A touch while ROLLING
   (feet below the roller's top, inside its footprint, outside the declared alcove) emits
   `HazardRecoveryRequested`, and the host recovers the child to the latest checkpoint reached,
   else the roller's named checkpoint, exactly as any hazard does. There is no damage, no lives,
   no push-back (a push needs controller velocity changes that could shove a child into water or
   off a ledge) and no scoring effect. A jump that clears a low roller is not a touch. A
   recovery is movement only and never a wrong answer (ADR-076).
5. **Required routes declare an alcove** (`safeLane`) that does not overlap the lane. It is also
   enforced at runtime: a child inside it is never touched.
6. **Bounded and switchable.** At most 16 rollers per Area, speed 0.5 to 4 m/s, radius 0.15 to
   0.8 m, 1 to 8 waypoints, lane length 1 to 120 m, validated with readable issues. `enabled:
   false` makes a roller inert, so the per-child platforming setting (ER-06, ADR-077) can switch
   hazards off later.
7. **Still excluded.** Swings, vines and ropes (ER-12), scripted camera moves (ER-15) and any
   physics library or dependency. A moving body the child can ride, push or attach to needs a new
   decision. Rollers are hazards only: a child never stands on one or is carried by it.

**Consequences.** Treasure Rush 2.0's log ravine is buildable with no new dependency and is
unit-testable by time alone. Rollers do not collide with other bodies or the world; authors keep
lanes clear of solids. Reduced motion does not slow rollers (that would break the time-keyed
schedule); the steady warning and the platforming setting are the accommodations. A host that
wants a moving collider (a log to stand on) must come back with a new ADR.

## ADR-082: The Educational Mechanics Library is the declared `PuzzleRules` registry: mechanic kinds are `PuzzleKind` values, descriptors sit beside the graders, and a config is an `AreaPuzzle` revision body

Status: Accepted; decision 7 amended by ADR-088 (owner decision N10, 2026-12-16) (owner decision
OD-31, 2026-12-13, recorded in
`docs/engineering/owner-decisions-2026-12-12-four-engine.md`, branch
`claude/happy-hopper-nfj7c3` at `7f2d8eb4`; LAI 01, EML epic #332). Owner
decisions D1, D2 and D3 (2026-12-08) approved the direction and the number. Builds on ADR-033 (one
Django backbone), ADR-047 (versioned content, session pinning) and ADR-076 (gameplay submissions).
Acceptance covers the decision below; its code lands in Phase 1 pull requests, starting with #342
(EML-02), which OD-31 authorizes to merge once it passes peer review and CI at a recorded head.
ADR-083 and ADR-084 stay Proposed.

**Context.** The Educational Mechanics Library (EML) needs a versioned, reusable registry of
educational mechanics. `main` already has one for ten kinds: `PuzzleRules` in
`lai/apps/regions/puzzles.py`, with a per-band validator and a deterministic grader for each
`PuzzleKind`, ADR-047 revisions, `PuzzleAttempt`, `SkillEvidence` and scoring. It lacks declared
descriptors, a per-kind schema version, a declarative config schema and a client registry
(`docs/eml/EML-01-mechanic-inventory.md`).

**Decision.**

1. EML mechanic kinds are the existing `PuzzleKind` values. Kinds are never renamed. No second
   enum, grader, model or progress store is added.
2. Each kind's descriptor is declared beside its grader in `RULES` (configuration schema version,
   submission keys, skill rule, variants, presentations, commit methods, engine capabilities,
   entity slots, asset slots and secret fields) and exported read-only. The module-level kind sets
   are derived from it.
3. A mechanic config is an `AreaPuzzle` revision body. It gains an optional `configSchemaVersion`,
   read as 1 when absent, so every stored body, pinned revision and content id stays valid. A
   breaking change of shape is a new schema version with a pure upgrade, or a new kind.
4. Each kind publishes a declarative schema `{kind, version, bands}` in the subset
   `apps/core/content_schema.py` supports, for the Admin editor and for generated content. The
   Python `band_problems` stays the authority for cross-field rules; a body must pass both.
5. Objective ids belong to a configured puzzle (where it sits in the world graph, NAV-ENGINE-02),
   not to the kind.
6. The client has one registry keyed by kind, replacing the per-kind conditionals.
7. Adventure steps (`apps/adventures/engine.py`) and chest challenges (`apps/education/challenges.py`,
   Question Studio) stay adjacent systems for the MVP (owner D1). Converging them needs its own
   decision.

**Consequences.** Adding a mechanic is one descriptor, one grader, one schema, one client entry and
their tests. Existing content, saves and rewards are unchanged. The descriptor is the contract for
the Admin editor, the engine adapters (ADR-083) and AI quest generation (LAI-AI-07), which must
validate generated configs with the same schema and validator as authored ones.

## ADR-083: The mechanic runtime is an engine capability: a pure TypeScript adapter in `game/`, React as host only, and standard `mechanic.*` events added to `lai.gameplay-event` v1 that never carry correctness

Status: Proposed (registered by LAI 01 for the EML epic #332; the engine side is LAI 04's, EML-20).
Owner decisions D3 and D6 (2026-12-08) approved the direction and the number. Builds on ADR-020
(the engine never grades) and ADR-076. Not accepted.

**Context.** Area puzzles render today through a React layer (`AreaPuzzleLayer`) with 3D cues; only
the choice kinds can be answered by landing, bouncing or bumping. New physical mechanics need an
engine-side runtime that any client can implement from the exported descriptor.

**Decision.**

1. A mechanic runtime is a pure TypeScript adapter in `game/`, installed as an engine capability,
   with no React, DOM, Django or AWS imports. Its lifecycle (mount, reset, dispose) is idempotent
   and reuses the existing capability lifecycle. It refuses a config whose `configSchemaVersion`
   it does not know.
2. React hosts dialogs and the HUD only. The panel route stays available for every kind, with
   equal credit (ADR-076).
3. The engine never grades. It simulates locally for feedback, proposes a submission that matches
   the descriptor's submission shape, and renders the server's outcome, which arrives as data.
4. Standard events (`mechanic.started`, `mechanic.interacted`, `mechanic.submitted`,
   `mechanic.hintRequested`, `mechanic.reset`, `mechanic.exited`) are additive members of
   `lai.gameplay-event` v1, a minor version under the existing contract rules, with golden vectors
   shared with Django. None carries correctness.
5. New mechanics are engine capabilities. Existing React puzzles migrate one kind at a time, each
   with parity tests.

**Consequences.** Physical and accessible routes share one submission path. Unity or mobile clients
can implement the same contract. The engine work is deferred until the Phase 1 registry work lands
(manager, 2026-12-08).

## ADR-084: Puzzle submission idempotency and answer secrecy: a nullable client attempt id replays a retried submission, the server records the served variant and hint count, and each kind declares the answer fields it withholds

Status: Proposed (LAI 01, EML-04; LAI 06 consulted). Owner decisions D3, D4, D5 and D11
(2026-12-08) approved the direction and the number. Not accepted.

**Context.** `play.solve_puzzle` is safe once a puzzle is solved (world change and reward claimed
once), but a retried wrong submission records a second `PuzzleAttempt` and a second `SkillEvidence`
row, which skews mastery. The server does not know which variant was served or how many hints were
shown; it trusts the client. And the bootstrap sends every band parameter, answers included, to the
client, by design today (`puzzles.py`: no kind needs a secret answer).

**Decision.**

1. `PuzzleAttempt` gains a nullable `client_attempt_id`, unique per session when present. A solve
   request that repeats one returns the recorded outcome and records nothing new. Requests without
   it behave exactly as today. The migration runs locally and in CI only; deployed databases need a
   separately approved window (owner D4).
2. The server records the variant it served and the hint count it showed for each puzzle visit, so
   evidence no longer depends on client-reported values alone. The client keeps choosing the
   variant for now; server and adaptive choice come with Phase 5 (owner D11).
3. Each kind declares `secretFields`, the band config paths the bootstrap must withhold. The list is
   empty for every kind today, so authored puzzles keep instant client feedback. Secret mode must be
   enforced before any AI-generated puzzle reaches a child (LAI-AI-07; owner D5).

**Consequences.** Retries are safe for evidence as well as rewards. Grading, rewards and existing
records are unchanged. Turning on secret fields for a kind later moves that kind's instant
feedback to the server, which is a per-kind change with its own tests.

## ADR-085: Adventure attempts: one open attempt per child and adventure; Start Over abandons and keeps the attempt, Play Again keeps every completion, and permanent progress is per child, never per attempt

Status: Proposed (LAI-09 for LAI-ADV-LIFECYCLE-01, owner directive 2026-12-14; LAI-12 and LAI-11
contribute their sections). Not accepted.

**Context.** A child who reopens an adventure had no choice: `start_or_resume_session` resumed an
ACTIVE session, and after a completion three start routes silently opened a new one, an implicit
Play Again. Nothing could start an adventure over. Several records cascade-delete with a session
(`AdventureAction`, `SkillEvidence`, `StoryArtifact`), so a restart that deleted the session would
erase answers, mastery evidence and the child's stories.

**Decision.**

1. *Attempt.* An attempt is one `AdventureSession` of kind ADVENTURE. The existing constraint keeps
   one ACTIVE attempt per child and adventure. There is no second session system:
   `game_sessions.lifecycle` extends the existing service.
2. *Entry state*, read with no side effects: NEW, IN_PROGRESS, COMPLETED, or
   COMPLETED_WITH_ACTIVE_REPLAY. It comes with the actions the child may take, the open attempt's
   checkpoint, objectives and attempt score, the completion and attempt counts and the last
   activity (`GET children/{id}/adventures/{slug}/entry/`, contract version 1).
3. *Continue* returns the open attempt. *Start Over* (confirmed by the client first) moves the open
   attempt to ABANDONED with `ended_reason` START_OVER and opens a new one at the entry step. *Play
   Again* opens a new attempt after a completion. *Go Back* is client-only and changes nothing. No
   attempt is ever deleted.
4. *Invalid checkpoint.* If the open attempt's step no longer matches the content it pinned,
   Continue abandons it with `ended_reason` CHECKPOINT_INVALID (kept, flagged) and opens a new
   attempt at the entry step.
5. *Idempotency and concurrency.* Every operation carries a client `requestId`; an operation that
   opened an attempt stores it (`lifecycle_request_id`, unique per child), and a repeat returns that
   attempt. Each operation runs in one transaction that row-locks the child. Start Over names the
   attempt the child confirmed, so a stale or doubled request cannot restart a newer attempt.
6. *Attempt fence.* Writes scoped to an attempt land only on the open attempt: an answer to an
   ABANDONED or COMPLETED attempt is refused (`SessionNotActive`), and a scene checkpoint for any
   other attempt is refused with 409 `stale_attempt`.
7. *Permanent progress* is per child and never touched by an attempt operation: world changes
   (unique per child, place and key), granted reward rules (unique per child and rule), the scoring
   ledger (keyed by adventure and step), skill evidence and mastery, quests, discoveries, unlocks,
   inventory and the place checkpoint `WorldState.last_checkpoint_id`. A replay adds learning
   evidence and pays nothing twice.
8. *Compatibility.* The three existing start routes are unchanged. With
   `LAI_LIFECYCLE_START_BACKSTOP` on, they refuse to open a new attempt for a COMPLETED adventure
   (409 `lifecycle_choice_required`), so only the entry gate replays. It is off until the client
   entry gate has merged. The 3D launch point also accepts `{"validateOnly": true}`: every check, no
   attempt.

**Checkpoint and scene restore (LAI-11, LAI-ADV-LIFECYCLE-01c).**

- There are two kinds of position. The step-runner checkpoint (`openSession.checkpoint`) is attempt
  state. The 3D place checkpoint (`WorldState.last_checkpoint_id`, an authored `<region>:<spot>`
  id) is persistent exploration position. Start Over and Play Again reset only attempt state. They
  never reset world changes, unlocks, discoveries, owned items or the place checkpoint.
- Continue spawns safely in the shared engine (`createLocationEngine`, `safeSpawn.ts`) for every 3D
  location. A requested checkpoint is replaced by the region's entry checkpoint when it is unknown,
  covered by a collider, or reachable from the region entry only through something solid (a locked
  gate or a new wall). The host gets a `SpawnFellBack` event to flag it. The saved id is kept, never
  deleted or rewritten by the fallback.
- A 3D scene is built from persistent world state only. So a replayed adventure that changed
  geometry (the Welcome Harbor bridge) never rebuilds the broken bridge or re-locks its crossing.
- Checkpoint saves are debounced, retried after a network drop, and awaited by the AP-04 exit save.
  Each write carries the attempt it belongs to, and the client drops queued writes from an old
  attempt (client wiring of `POST entry/checkpoint/`: follow-up by LAI-11 and LAI-12).

**Entry and navigation (LAI-12, LAI-ADV-LIFECYCLE-01b).** The working reference is
`docs/engineering/navigation/adventure-entry.md`.

- Every adventure is entered through one client gate (`AdventureEntryGate`). Nothing else starts,
  resumes or replays an adventure session, so a new adventure inherits the choice with no wiring.
  NEW starts at once; IN_PROGRESS and a replay in progress offer Continue, Start Over and Go Back;
  COMPLETED offers Play Again and Go Back.
- Start Over asks first, with "keep my place" focused. Go Back, Escape and the browser's Back send
  nothing and change nothing.
- Every launcher (a 3D object or NPC, a Place page, a map, a portal, a region launch point) only
  links to the adventure page; a region launch point validates with `validateOnly` and never opens
  an attempt first. A co-op join skips the dialog, and the server refuses entry operations on a
  co-op attempt (`coop_attempt`).
- Enforcement: the session hooks play only the attempt the gate granted and never start one; a
  static guard test fails on any other use of a start route; and the server backstop above.
- One operation at a time, one request id per choice (kept on retry), and a 409 makes the gate read
  the state again and ask again.

**Consequences.** One additive migration (`game_sessions` 0011: `lifecycle_request_id`,
`ended_reason`, `checkpoint_id`, a unique constraint and a check constraint). No data is changed and
no row is deleted. It runs locally and in CI only; a deployed database needs an owner-approved
window. Attempt counters are derived from the attempt's own actions, so no score is stored twice.

## ADR-086: ALE service boundary (ale.v0) and the consolidation of skill-status mappings

Status: Proposed

The Adaptive Learning Engine is one read-only, versioned port over the existing mastery records
(`ale.v0`), behind a flag that defaults off. Number 086 was reserved by the owner (N2) and its
registry row merged through #534; this branch does not edit the registry table.

**Context.** Owner directive 2026-12-16, §5, asks for a centralized Adaptive Learning Engine. On
`f0b9f4a5` the mastery rules are authoritative and server-graded (`education.mastery`). But how a
skill status is read was copied across apps:
- "known" (PROFICIENT or MASTERED) existed six times: in review decay (`mastery`), prerequisites
  (`director`), the AI tutor (`ai.tutor_content`), the learning profile, scoring's mastery
  milestones (`scoring.collectors`) and ALE's own understanding signal;
- the status to need weight (`director`), to target difficulty (Question Studio), to tutor level
  (`ai.services.learner`) and the parent-facing level order (`scoring.insights`) each lived in its
  caller.

Two child-facing selectors are kept as they are (D-AI-2). Nothing recognised repeated mistakes, and
there was no single interface for EML and DAD to consume (contract `nge.v0` §5.1, accepted by the
owner as N1).

**Decision.**
1. **Service boundary.** ALE is an in-process port, `apps.education.ale`, contract `ale.v0`, with
   `learner_state(child)` and `recommend(child, request)`. The port is read-only: it writes
   nothing, makes no model call and does not read the game score. It recommends only and never
   drives navigation, rendering or adventure execution. It is layer L2: it reads EML
   (`apps.regions.mechanics`) and WSE only through their v0 ports and never imports DAD. The port
   adds no edge between `education` and `game_sessions` (C1). There is no endpoint; consumers call
   the port in process.
   **Evidence backfill (the one ALE write).** Separately from the port, ALE's outcome consumer
   (`education.outcome_evidence`, behind the same flag) receives each `lai.mechanic-outcome` record
   after commit, through EML's `mechanics.subscribe`. It writes a row only when the attempt is
   missing one, through `services.write_outcome_evidence`. Keyed by `attemptRef` under the
   attempt's row lock, it never writes a second row. The play orchestrator's existing writers stay
   authoritative (`nge.v0` §5.1). To resolve an `attemptRef`, the consumer reads the attempt
   models in `game_sessions`. That `education` to `game_sessions` import already exists on `main`
   in `education.services`, and the consumer reuses it rather than adding a new edge; breaking
   cycle C1 is W-1.
2. **No new mastery rule.** Status, need and difficulty come from `education.mastery`,
   `education.director` and `question_studio.adaptive.target_for`. ALE adds read-time signals only:
   recent support and history, a repeated mistake (the last 3 answers on a skill all wrong),
   understanding, and gaps.
3. **Skill vocabulary.** Every skill code is a catalog `LearningObjective` code, the codes evidence
   is written under. The curriculum's skills keep their age bands and prerequisites; any other
   catalog objective the child has practised, or a caller offers, gets its own entry. A code outside
   the catalog is reported (`MECHANICS_UNRESOLVED`), never guessed.
4. **Hints.** `startingHintLevel` is 0, or 1 after a repeated mistake or a stall (N1). A supported
   correct answer ends the run, so unaided attempts, and with them independent evidence, always
   return.
5. **Curriculum alignment, objective progression, cross-realm progress** (additive `ale.v0`
   fields, read-only). Each skill carries `curriculum` (the age bands and islands of the active
   authored adventures whose steps practise it, and whether its band is among them) and
   `progression` (`ready`, and the objectives that build on it). `realms` lists, for each realm the
   child has evidence from, the objectives practised there and how many are known. All of it is
   authored content plus the child's own evidence; nothing new is stored. These fields are
   information only (`nge.v0` §4.1 rule 5): no consumer, DAD included, may use `ready`, `inBand`
   or `realms` to lock, hide or refuse access. Access stays with NV3 and NV4, and the Journey stays
   informational (#497).
6. **One status mapping.** `apps.education.ale_levels` is the single, ALE-owned table: the status
   order, "known", the milestones, the parent-facing levels, the need weights, the difficulty
   ladder and target, and the tutor level. Every caller above reads it instead of keeping its own
   copy. It is the one vocabulary module (`nge.v0` §4.1 rule 5): importable from any layer because
   it imports nothing from the project, only the standard library, which a test pins. It is not
   behind the flag:
   it is shared constants, not ALE behaviour. Behaviour is unchanged: each caller's outputs were
   pinned by tests before the switch, and a test refuses a new copy of "known". Both selectors stay
   (D-AI-2); only where they read the table from changes. The React mirrors are outside it.
7. **Flag and fallback.** `LAI_ALE_ENABLED` defaults to `False`. While it is off, nothing about the
   child is read and the answer is the authored fallback. The parent's `adaptiveEnabled` setting
   off (N3), or a database error, also give the fallback. The production release never needs the
   flag on; the production selectors honour `adaptiveEnabled` on their own (#535).
8. **Fake and vectors.** `apps.education.ale_testing.FakeAle` and `tests/contracts/ale-v0.json` are
   published for consumers. The fake and the real port share one pure decision core and are checked
   against the same vectors.

**Consequences.**
- No migration, no settings change (the flag is read with `getattr`), no endpoint and no new
  dependency.
- Production code now imports `apps.education.ale_levels`, a constants module. It does not depend
  on the ALE port or its flag.
- A change to how a status is read is made once, in `ale_levels`, and the pinning tests show every
  caller it affects.
- Merging the two selectors stays deferred (D-AI-2). A parent-facing view of ALE's signals is not
  part of `ale.v0`.
## ADR-087: WSE consolidation: one read port over the checkpoint stores, state schema versions and region-session lifecycle

Status: Proposed (LAI-10, NGE-00 directive section 6, owner 2026-12-16; contract `wse.v0` in
`docs/engineering/integration/next-generation-engines.md` section 5.2, PR #532). Not accepted.
Builds on ADR-085 (adventure attempts), ADR-033 (one Django backbone) and ADR-012 (the server
decides).

**Context.** World state and checkpoints already exist, split across stores: permanent world
changes (`progression.WorldChange`), one place checkpoint per child
(`WorldState.last_checkpoint_id`), and one scene checkpoint per adventure attempt
(`AdventureSession.checkpoint_id`, ADR-085). Nothing reads them as one, so the Dynamic Adventure
Director (LAI-12) and the EML outcome wiring (LAI-11) would each read model internals. Two gaps
remain from the foundational engines: an attempt's checkpoint never reaches spawn (G1), and
published regions (Treasure Cove, Firepeak, North Pole) save no checkpoint at all (G2). Region
sessions have no Start Over (directive section 6; Treasure Cove is the Phase 4 reference, N5).

**Decision.**

1. *One read port, `wse.v0`* (`lai/apps/game_sessions/wse.py`): `world_state(child)`,
   `adventure_state(child, adventure)` and `checkpoint_for(child, scene, decision, adventure)`. It
   reads the existing stores and writes nothing. It imports no ALE, EML or DAD module. Every view
   carries `contract`, `source` (ENGINE or FALLBACK) and `schemaVersion`. A fake (`wse_testing.FakeWse`)
   and golden vectors (`tests/contracts/wse-v0.json`) are checked against the same file.
2. *No new store.* A published region's place checkpoint is the open region session's own
   `checkpoint_id` (the column ADR-085 added). It is one per open visit, so a region checkpoint
   never overwrites the island's `WorldState.last_checkpoint_id`, and the reverse. Only an authored
   checkpoint of that region (`regions.SpawnPoint`) is stored, never coordinates.
3. *Precedence* is CP3 (`chooseStartCheckpoint`), on the server: Start Over and Play Again begin at
   the entry; Continue uses the attempt's checkpoint, then the saved place; a visit uses the saved
   place. A checkpoint of another scene is never used. The client still checks the answer
   (`chooseSafeSpawn`).
4. *Writes go through the play orchestrator* (`play.py`), the single gameplay write path:
   `save_region_checkpoint` (G2) and `start_over_region_session`. A region Start Over ends the open
   visit as ABANDONED with `ended_reason` START_OVER (kept, never deleted) and opens a new one at
   the entry. It is idempotent by request id, names the visit the child confirmed
   (`stale_session` otherwise), and is refused with nothing changed when a new visit may not open
   now (`start_over_not_allowed`; owner decision G19 = NO, N7). Continue (resume) is never
   refused. The child-facing labels stay Continue, Start Over, Play Again and Go Back (N8).
5. *Permanent progress is per child.* No WSE operation touches world changes, items, granted
   rules, quests, skill evidence, mastery or scoring.
6. *Schema versions.* Every port view is `schemaVersion` 1. The stored rows have no version
   column, so a stored record reads as version 1. An incompatible shape is a new major contract.
7. *Flag and production independence.* `LAI_WSE_ENABLED`, off by default. Off, the port answers
   FALLBACK with today's behaviour exactly (the saved place checkpoint, whatever the entry
   decision), the region session body has no `checkpointId`, and `sessions/{id}/checkpoint/` and
   `sessions/{id}/start-over/` reach the lifecycle action route as before (409
   `invalid_transition`). The production release needs neither the flag nor a migration.

**Routes.** `POST children/{id}/sessions/{id}/checkpoint/` `{checkpointId}` and
`POST children/{id}/sessions/{id}/start-over/` `{requestId}` (flag on), and the read route
`GET children/{id}/scenes/{scene}/checkpoint/?decision=&adventure=` (FALLBACK when off). All are
child-scoped and deny by default (`ChildScopedAPIView`); the read route is open to a child
sign-in as a read (`users/child_session.py`). Another family's child, session or adventure is 404.
With the flag on, the region session body adds `checkpointId` and, for an open visit, `actions`
(CONTINUE, START_OVER only when a new visit may open now, GO_BACK). The region bootstrap adds
`checkpoints` (every authored `SpawnPoint`).

**Consequences.** No migration and no data change. Region visits gain Continue and Start Over. The
published-region view (`useRegionVisit`) acts only on fields the server sends with the flag on:
- it saves authored checkpoints into the visit;
- it restores the visit's checkpoint on Continue;
- it offers Start Over only when the server does.
The scene host's G1 wiring (`scenes/{scene}/checkpoint/` with the grant's decision) waits for the
first 3D scene that runs under an entry grant; none does today.

**Addition (2026-12-17, wse.v0 §5.2 minor, LAI-14 approved in #532 `942b752b`).**
`region_state(child, region_id)` gives, for each of a published region's chests in authored order,
`open` and `lockReason`, and for each published puzzle `solved` and `locked` (puzzles approved in
#532 `c436b6e5`). It is built from the play orchestrator's own rules (`chest_is_open`,
`chest_lock`, `puzzle_is_solved`, `puzzle_is_locked`). It is read only and carries ids and
booleans only: no answers, challenge or puzzle parameters, or child data. With the
flag off it is FALLBACK with the same values. A region the child may not see gives an empty list,
never an error. It is information for choosing (DAD), never for opening, unlocking or writing. DAD
reads it only through `game_sessions.wse`. The G19 fix for adventures is
a separate defect fix, merged to `main` in #537 (`5f871cec`); `adventure_state` reports that rule.

## ADR-088: EML registration interface and the lai.mechanic-outcome server record (extends ADR-082)

Status: Proposed (LAI-11, 2026-12-16; NGE-00 EML, contract `eml.v0`). The number was reserved on
`main` by #534 (owner decision N2). Extends ADR-082 (Accepted,
OD-31). Not accepted. Owner decisions of 2026-12-16 (NGE contract v0, #532), as relayed by the manager:
- N1 accepted `nge.v0`;
- N4 approved decision 5 below;
- N10 approved decision 2 for the step and chest kinds. The registry may register the existing
  step grader and chest grader, which amends ADR-082 decision 7 (see Consequences). The graders
  are unchanged, and those entries sit behind `LAI_EML_ENABLED` like every other entry.

The rest of this ADR stays Proposed.

**Context.** The owner directive of 2026-12-16 (NGE-00, section 7) asks for one Educational
Mechanics Library:
- a standard definition of fifteen fields;
- a documented registration interface;
- outcome reporting;
- no second engine and no duplicated scoring.

`main` grades educational answers in three places:
- `PuzzleRules` (ADR-082);
- the adventure step engine (`apps/adventures/engine.py`);
- the chest challenges (`apps/education/challenges.py`, fed by the Question Studio).

ADR-082 decision 7 keeps the last two as adjacent systems and says converging them needs its own
decision. The NGE contract v0 (section 5.3) asks that every kind already graded be registered, with
no new grader.

**Decision.**

1. `apps.regions.mechanics` is the EML registry, behind `LAI_EML_ENABLED` (off by default).
   - A mechanic id is `<family>:<kind>`: `puzzle`, `step` or `challenge`, plus the existing kind,
     never renamed.
   - The v0 functions are `registry()`, `definition(id)`, `register(definition, grader)` and
     `check_answer(id, config, submission)`. `register` also takes an optional config check, and
     `config_problems(id, config, band)` and `submission_problems(id, submission)` expose the
     existing validators (decision 7).
   - A refused read (flag off, or an unknown id) is a `LookupError`, so a caller such as DAD's
     plan validator reads it as "not registered".
2. Every kind the server already grades is registered by wrapping its existing grader:
   - all `PuzzleRules` kinds;
   - the graded adventure step kinds, plus the ungraded `creative-choice`;
   - the chest operations served today.
   This describes the three systems through one interface. It converges no grader, model, store or
   content, and adds no grader. Moving a step or challenge kind into `PuzzleRules` would need a
   separate decision.
3. `MechanicDefinition` carries the fifteen fields of directive section 7. It is built beside the
   ADR-082 descriptor, which is unchanged (`descriptorVersion` 1.0.0), so its readers (authoring and
   the quest plan validator) are untouched.
   - Skill codes are catalog `LearningObjective` codes. They may be empty only for a kind that
     records no skill evidence.
   - `requiredInteractions` lists every route. Jump commits (`LAND`, `BOUNCE`, `BUMP`, from the
     shared controller, ADR-063) are optional, and each names the non-jump `PANEL` route with equal
     credit (owner decision 2026-12-16, PR #529).
   - The jumping standard is enforced, not described: `register` refuses a jump commit not
     declared as an optional jump, a jump that is not a shared-controller commit, a jump route
     without a declared, approved non-jump alternative (`PANEL`), and a puzzle whose routes differ
     from the commits the engine offers for its kind. `audit()` re-checks the whole registry.
4. `register` refuses a duplicate id or an invalid definition. A new mechanic is a grader in its
   own module plus one `register` call; no engine, movement, collision, NPC, scoring or
   asset-loading code changes.
5. `lai.mechanic-outcome` v0 is a server record that the play orchestrator builds after the server
   grades, and hands in process to ALE. Its fields are `contract`, `version`, `mechanicId`,
   `mechanicVersion`, `outcome`, `skillCodes`, `supportLevel`, `attemptRef` and `occurredAt`. It
   has no child id, no answer and no free text.
   - It is not a client event: it does not extend `lai.gameplay-event` v1 and does not depend on
     ADR-083, which stays Proposed (owner decision N4).
   - **Delivery:** one call per server grading path, in slots agreed with LAI-10 (owner of
     `game_sessions`): after `record_puzzle_evidence` in `play.solve_puzzle`, after
     `record_attempt_evidence` in `play.submit_chest_answer`, and after `record_step_evidence` in
     `services.submit_answer`. Practice (REPLAY) chests emit a record too, matching the evidence
     they already record.
   - **The record is built from the persisted row only:** `attemptRef` is `puzzle-`, `chest-` or
     `step-` plus the row id; `supportLevel` is the grader's own value; and `skillCodes` are
     exactly the codes the evidence wrote.
   - **Idempotency:** replay paths return before the slot, so one graded row gives one record.
     The record is delivered after commit (a rolled-back attempt emits nothing), and delivery drops
     an `attemptRef` it has already delivered. Consumers (ALE subscribes) dedupe on `attemptRef`.
   - **Isolation:** the flag is checked first, and a failure is logged as a code, with no child id
     or answer, and never reaches gameplay. With the flag off, responses and rows are unchanged.
6. `apps.regions.mechanics_testing.FakeRegistry` is the same registry class without the flag.
   `tests/contracts/eml-v0.json` runs against both.
7. Every definition publishes a standard `configSchema`: `configSchemaVersion`, `config` (what
   the config is), `configCheck` (which existing validator decides), `submissionSchema` (in the
   `apps.core.content_schema` subset) and `secretFields`.
   - The checks are the existing validators, never a copy: a puzzle band's `band_problems`, the
     content schema's `adventureStep`, and the chest challenge's exact arithmetic (the Question
     Studio `compute`).
   - Authoring stays in Django Admin and the existing revision model (ADR-047); the library adds
     no authoring surface.

**Consequences.**
- **Flag and data:** while the flag is off, the product does not call the library. No data or
  content changes.
- **For ALE and DAD:** they can select and validate mechanics by id across all three graders.
- **Wiring:** the three report calls are the only `game_sessions` change, one line each, agreed
  with LAI-10.
- **ADR-082 decision 7 is amended** (owner decision N10, 2026-12-16): the step and challenge
  systems become EML mechanics in name and interface. They keep their own graders, stores and
  content, unchanged; converging them would still need its own decision.
## ADR-091: Centralized Quest and Progression Engine service boundary (qpe.v0)

Status: Proposed

**Context.** Quest lifecycle, objective evaluation and prerequisite checking were spread across
`apps.quests.engine`, `apps.quests.services`, `apps.quests.views` and inline in region-specific
code. There was no single entry point to ask "is this quest available to this child?" or "can I
start this quest chain?" Realm code duplicated prerequisite logic, and the client-side
`QuestJournal.tsx` had to hold its own quest-definition content to build the journal view.

**Decision.** Introduce `apps.quests.qpe_service.QuestProgressionEngine` as the single public
coordinator for quest lifecycle decisions (qpe.v0):

1. **Availability** is a computed value (`QuestAvailability`: LOCKED, AVAILABLE, ACTIVE,
   COMPLETED, REPEATABLE), never a persisted column. The existing `QuestStatus` (ACTIVE,
   COMPLETED) persists lifecycle state; availability derives from it plus prerequisites.
2. **Prerequisite evaluation** delegates to the existing `engine.conditions_hold` and
   `engine.QuestContext`; QPE does not reimplement condition logic.
3. **Quest start and objective completion** delegate to `services.start_quest` and
   `services.refresh_quest`; QPE orchestrates, the existing services own the transaction.
4. **Circular dependency detection** runs a DFS over the QUEST_COMPLETED prerequisite graph.
5. **Quest journal** is built server-side from the catalog plus progress, served at
   `GET children/{id}/quest-journal/`, so the client no longer needs local quest definitions
   for the journal view.
6. **Django Admin** exposes `QuestProgress` as a read-only inspection surface.

**Boundaries (kept, not absorbed):**
- Scoring policies and award ledger: `apps.scoring` (not QPE).
- World-state persistence: `apps.progression` (not QPE).
- Navigation graph: `apps.regions` / `game/navigation` (not QPE).
- Adaptive learning: `apps.education` / ALE (not QPE).
- Dynamic adventure director: DAD (not QPE; QPE supplies eligibility to it).

**Consequences.** New file `apps/quests/qpe_service.py`; new admin `apps/quests/admin.py`;
new URL `children/{id}/quest-journal/`; new tests `test_qpe_service.py`. No new migration.
No existing service, model or test is changed. Existing callers continue to work; QPE is
additive. Realm-specific prerequisite logic can migrate to QPE calls incrementally.

## ADR-092: NPC Behavior and Dialogue Engine: centralized NPC runtime, dialogue, behaviour state machine, and engine integration contracts (nbde.v1)

Status: Proposed

Full decision text: `docs/nbde/ADR-092-nbde.md`. This section is the registry summary, in the same
format as ADR-091 and ADR-093. It records no new decision; where the two differ, the file under
`docs/nbde/` is the text the NBDE-00 branch proposed.

**Context.** The NPC Manager (`lai/apps/npcs/`, `react/src/features/npc-manager/`, built on ADR-054)
already implements character identity, personas, model variants, placements, a behaviour state
machine, dialogue, NPC-local flags, relationship level and immutable published releases. Three
things needed a governance record: the next-generation and Deep Space Nine engines (ADR-086 to
ADR-091) need declared integration contracts before their interfaces settle; the Living World Engine
(ADR-093) must not couple to NPC state; and a first-generation React module (`features/npc/`)
co-exists with the manager and has no retirement path.

**Decision.** The NPC Manager is the NPC Behavior and Dialogue Engine (NBDE). No competing NPC
runtime is introduced (nbde.v1, extending ADR-054):

1. **Ownership.** The NBDE owns identity, profiles and personas, variants, placements, the behaviour
   state machine, dialogue selection and traversal, NPC-local flags (`NpcConversationState`),
   child-NPC relationship level, the AI hint pipeline and immutable releases. It does not own quest
   lifecycle (QPE, ADR-091), world clock, weather or events (LWE, ADR-093), learning assessment
   (ALE), puzzle mechanics (EML), adventure eligibility (DAD), checkpoint restore (WSE) or asset
   versioning.
2. **Quest hand-off.** `ChoiceAction.OFFER_QUEST` goes through an injected `QpeAdapter`
   (`lai/apps/npcs/qpe_adapter.py`). QPE stays authoritative; an NPC never declares a quest complete
   or issues a reward.
3. **Next-generation engines.** One placeholder adapter per engine (`nge_adapters.py`), no-op safe
   defaults until the engine's own ADR is decided.
4. **LWE boundary.** A `LweScheduleHook` (`lwe_adapter.py`) is called only if one is registered;
   otherwise authored behaviour applies. The LWE may read placements and never writes
   `NpcBehaviorProfile` or `NpcConversationState`.
5. **Legacy module.** `react/src/features/npc/` receives no new features and is retired when every
   caller has migrated (`docs/nbde/NBDE-00-migration-matrix.md`).
6. **Anchored NPCs.** `pirate-pip` stays anchored (stationary or reactive behaviour only, ADR-054);
   the list is `lai/apps/npcs/validation/behavior.py`, and adding to it amends this ADR.
7. **Contract version.** `CONTRACT_VERSION` in `vocabulary.py` stays `1`; a breaking change bumps it
   and needs a full release cycle.

**Alternatives.** The ADR text records none. Plausible ones, added by LAI-10 in the owner package
(`docs/status/owner-decisions/ADR-091-096-owner-package.md`) and not part of the original text: a
second NPC runtime beside the manager; keeping the legacy `features/npc` module indefinitely.

**Recommendation.** Accept (LAI-10, owner package). The owner's preference for centralized NPC
placement (#519) is consistent with it, and this ADR is the record of that preference. **Not accepted
by this change.** Owner acceptance is pending and separate.

**Consequences.** The NBDE is the governed form of the existing manager, not a new engine; each
integration adds one adapter module. The legacy content path (Welcome Harbor, Pirate Builder Bay,
Wonderwild, Dragon's Sanctuary, Fossil Ridge, Bolt's, Clockwork Harbor) needs a migration plan with
justified exceptions, and the QPE, LWE and NGE adapters either get a caller or stay documented as
contracts only. Adoption on main (audit, 2026-12-30): mounted in Treasure Rush, North Pole, Firepeak
and the Castle; legacy elsewhere. The adapters have no importer outside `apps/npcs/tests`.

**Affected tickets.** NBDE-00 (PR #556), NBDE-16 placements, the LAI-NPC series, CAE-04 (Pip,
Quill, Orion looks, #609).

## ADR-093: Living World Engine: centralized world clock, day/night cycle, weather, atmospheric effects, environmental events, seasonal profiles and NPC scheduling context (lwe.v0)

Status: Proposed

**Context.** LAI realms are predominantly static environments. Each realm manages its own lighting, weather and audio configuration independently, with no shared clock or coordinated atmospheric system. The Deep Space Nine feature set introduces the Living World Engine (LWE) to transform realms into configurable, dynamic environments that respond to simulated time, weather, seasons and world events. The NPC Behavior and Dialogue Engine (ADR-092) and Quest and Progression Engine (ADR-091) are complementary engines that need to consume environmental context. ADR-020 (Three.js mandatory) and ADR-033 (one Django backbone) constrain the approach.

**Decision (lwe.v0).** The Living World Engine is a new centralized engine capability for LAI, owned by the Deep Space Nine feature set. It is built on top of the existing `game/src/environment/` infrastructure (lighting, weather, particles, volumes) rather than replacing it. It introduces:

1. A `WorldClockService` with four modes (FIXED, SIMULATED, REAL, AUTHORED). FIXED is the safe default preserving all existing realm appearances. Time is presentation-only; server-authoritative progression is never driven by client time.
2. A `DayNightCycle` that drives the existing `LightingService` and optionally `WeatherService` and audio cues when `cycle.enabled` is true in the realm profile.
3. An `EnvEventScheduler` for deterministic, testable environmental event lifecycle (SCHEDULED, TRIGGERED, WORLD_STATE, AUTHORED kinds). Presentation events never award rewards or complete quests.
4. A `RealmEnvironmentProfile` validated configuration type that combines clock, cycle, lighting, weather, particles, audio, events and world-change transformation declarations. Published via Django Admin and served by `/api/v1/living-world/profiles/<realm_slug>/`.
5. A `LweNpcContextService` port that NBDE (ADR-092) consumes for NPC scheduling context (time-of-day, season, weather, active events).
6. A `LweQpeAdapter` port that QPE (ADR-091) calls after recording world changes, activating matching WORLD_STATE environmental events.
7. A Django app `apps.living_world` with `RealmEnvironmentProfile` and `EnvironmentalEventLog` models, Admin registration, and a read API for authenticated clients.
8. React feature `react/src/features/living-world/` with `useLivingWorldProfile`, `buildLivingWorldCapabilities` and `useLivingWorld` hooks.

**Engine ownership.** LWE owns: environmental time, realm clocks, day/night cycles, environmental lighting configuration, weather conditions, atmospheric effects, seasonal environmental configuration, environmental audio coordination, world-event scheduling, and global NPC scheduling inputs. LWE does not own: quest lifecycle, learning assessments, reward issuance, player navigation, NPC dialogue, individual NPC behavior state machines, asset storage, persistent player world-state records, or AI safety management. Those remain in their authoritative owners.

**Public contracts (lwe.v0).** `WorldClockService` (`lwe.worldClock`), `LweNpcContextService` (`lwe.npcContext`), `LweQpeAdapterService` (`lwe.qpeAdapter`). Contract version: `1.0.0`. All contracts are in `game/src/environment/lweContracts.ts`.

**Clock authority.** The world clock is client-side and presentation-only. No progression eligibility, reward, unlock or quest check may rely on client-side realm time. Server-side checks use UTC wall-clock time and Django's existing authorization.

**Client and server responsibilities.** Django is the authority for published profile configuration, world-change validations, and progression records. The client loads the profile once per scene and runs all LWE presentation locally. The client must not manipulate time to bypass server checks.

**Persistence boundaries.** Only `EnvironmentalEventLog` (append-only audit, non-child) and `RealmEnvironmentProfile` (staff-authored config) are stored. No per-child atmospheric state is persisted; on reconnect the realm resets to its published profile defaults. Child-specific world-change flags are owned by `apps.progression.WorldChange` (ADR-005).

**Security and tenant isolation.** `RealmEnvironmentProfile` requires staff authentication to write. Clients read published profiles only via authenticated DRF views (deny-by-default). Children cannot trigger server-side environmental changes. Child-specific event activations stay in-memory per session and do not cross to other children.

**Performance.** The LWE adds one simulation system update per frame (`lwe.livingWorld`), clock stepping and event scheduling. No continuous AI invocations, no continuous server polling for cosmetic time, no infinite particle generation. Particle budgets are enforced by the existing `PARTICLE_TIER_BUDGET` tiers. The LWE can be disabled per realm by not installing the capability.

**Existing realm compatibility.** A realm with no published profile receives safe defaults (FIXED clock, DAY lighting, CLEAR weather, no events). Existing realms continue to function without any change.

**Integration boundaries.** NBDE (ADR-092, PR #556): LweNpcContextService stub is wired; actual NPC schedule application depends on NBDE merging. QPE (ADR-091, PR #555): LweQpeAdapterService is wired; actual quest-driven world changes depend on QPE merging. NGE (ADR-086 to ADR-090): adapters stubbed in `lweContracts.ts`; concrete integration deferred.

**Rejected alternatives.** (a) A unified server-side environmental simulation: rejected as requiring continuous polling, adding latency and creating unnecessary AI costs. (b) Per-realm bespoke lighting/weather code: rejected as duplicating existing shared infrastructure. (c) Phaser or a second game engine: prohibited by ADR-020.

**Consequences.** New files: `game/src/environment/worldClock.ts`, `dayNightCycle.ts`, `envEvent.ts`, `envProfile.ts`, `lweContracts.ts`, `livingWorld.ts`; `lai/apps/living_world/` (new Django app, one additive migration); `react/src/features/living-world/`; `docs/lwe/`. Modified files: `game/src/environment/index.ts`, `lai/config/settings/base.py`, `lai/config/urls.py`. No existing code is deleted. The migration is additive with no data changes.

## ADR-094: Object Interaction Engine: unified interactable registry, focus system and cross-engine interaction contract (oie.v0)

Status: Proposed

**Branch:** `feature/OIE-00-object-interaction-engine` (OIE-00). Reserved 2026-12-17. Proposed: the decision text is in this section and the registry row says Proposed; this line said Reserved and is corrected 2027-01-01 (registry and section agree). Owner acceptance is pending and separate; this change accepts nothing.

**Context.** The game engine has grown five independent interaction patterns: `ChestsService.requestOpen`, `CollectiblesService.collect`, `DoorsService.requestOpen`, `TriggersService.toggle`, and `CarryService.pickUp`. The React host cannot know which service to call for a focused object without coupling to every component type. Each component also independently determines focus range and prompt text, with no shared lifecycle. The upcoming QPE, NBDE and LWE engines need a stable contract for triggering interactions from quest events, NPC dialogue, and world-event signals, without importing every individual service.

**Decision.** Introduce the Object Interaction Engine (`gameplay.oie.interactableRegistry`) as an opt-in engine capability:

1. **InteractableRegistryService** (`oie.interactableRegistry`) provides a single registry of all focus-eligible objects in the current area. Each entry carries an `InteractableSpec` (id, type, position, focusRadius, verb, label, questRef, educationalRef, locked, lockedReasonKey).

2. **Focus system.** The capability installs a `simulation`-phase system that runs every tick (or at a configurable `idleRecheckInterval`), finds the nearest registered object within `maxFocusRadius` of the player, and emits typed `InteractableFocused` / `InteractableUnfocused` presentation events. No focus is computed when the registry is absent.

3. **Backward-compatible component integration.** Chests, collectibles, doors, switches and carriable objects auto-register when the OIE capability is installed before them. `runtime.services.get(InteractableRegistryService)` returns `undefined` when OIE is absent; every component guards with `oie?.register(...)` so removing OIE from an adventure's capability list changes nothing else.

4. **Cross-engine contract.** QPE, NBDE and LWE may call `InteractableRegistryService.focusedId()` and `reportResult()` without importing individual component services. The `InteractableActionRequested` and `InteractableActionResult` events are defined in `GameplayPresentationEventMap` via module augmentation so hosts receive them on the same channel as all other presentation events.

5. **React host integration.** `InteractionPromptOverlay` renders focused-object prompts from engine events. `useInteractAction` routes E-key / touch / gamepad confirm to the correct service based on the focused object's `InteractionType`, then reports the result to the registry. Neither component imports any game engine module directly; they communicate through the runtime's presentation event channel.

6. **Security.** No child profile data, quest answers, or correctness verdicts pass through the OIE. The registry holds only spatial and label metadata authored in the area config. All progression claims flow through the existing Django-graded claim channel, not through interaction events.

**Consequences.**

- Adventures that do not list `interactableRegistryCapability` are unaffected; the capability is fully opt-in.
- Adventures that add it must list it before the components it integrates (chests, collectibles, doors, triggers, carry) so the registry service is available when those components install.
- Interaction prompts now have a single source of truth for verb, label and lock state; content authors set these once in the area config.
- QPE, NBDE and LWE have a stable `oie.interactableRegistry` service token they can depend on without reaching into individual component services.
- `InteractionType` is a closed union; new object categories require an OIE minor-version bump and a new verb mapping entry.

## ADR-095: Learning Analytics Engine (LAE): centralized educational evidence aggregation, skill mastery reporting and parent learning insights

Status: Proposed

**Context.** LAI already owns authoritative educational evidence in `apps.education`:
`SkillEvidence` (server-graded outcomes from adventure steps, challenge attempts, Area puzzle
attempts and story checks), `SkillProgress` (per-child counters updated by `mastery.apply_evidence`
in the same transaction), and the mastery status/error-pattern rules in `mastery.py`. The parent
dashboard reads `scoring.insights` for activity metrics and `education.learning_profile` for skill
levels. The Adaptive Adventure Director (`education.director`) selects next activities from these.

There is no cross-realm aggregation by subject, no historical trend service and no educational
effectiveness reporting. As Deep Space Nine engines (QPE, NBDE, LWE, OIE, ADR-091 to ADR-094)
begin emitting educational outcomes, a centralized analytics layer is needed to aggregate them
consistently, avoid duplicated analytics logic across features, and provide parent-facing insights
beyond the existing activity-count and skill-level views.

**Decision.** Add a new `apps.analytics` Django app that:

1. **Owns the LAE report layer** — It aggregates from authoritative sources (`SkillEvidence`,
   `SkillProgress`, `AdventureSession`, `ChallengeAttempt`, `PuzzleAttempt`) without duplicating
   their data. No second mastery model; no second evidence store. The authoritative
   `mastery.apply_evidence` path in `apps.education` remains the only write path for skill counters.

2. **Adds subject-level analytics** — Groups `LearningObjective` codes by domain (mathematics,
   language arts, science, and other authored domains) and aggregates evidence counts, skill
   practice counts and mastery levels per subject per child. Stored as a daily `SubjectSnapshot`
   projection (rebuilt from authoritative source records; reproducible and idempotent).

3. **Adds learning history** — `LearningHistoryEntry` records daily educational activity per child:
   evidence counts, subjects practiced, skills practiced, adventures completed. Boundaries are UTC
   days. Entries are created by a signal on `SkillEvidence` creation and are idempotent via
   `get_or_create`/`update_or_create`. No child free text, NPC transcripts, or precise timings.

4. **Adds learning recommendations** — `LearningRecommendation` rows are computed deterministically
   from `SkillProgress` and the existing `director.py` logic. They reference catalog adventures by
   slug; they never autonomously unlock content, award progress or alter advancement. The
   `education.director` (next-learning-activity) remains authoritative for in-session suggestions;
   LAE recommendations are parent-facing only.

5. **Adds educational effectiveness** — Staff-only Django Admin views aggregate skill evidence
   counts, difficulty patterns, hint usage and skill mastery distributions by realm and adventure
   template, subject to minimum-count thresholds and with no individual child rows exposed.

6. **Provides reporting APIs** — New DRF views under `children/{id}/analytics/` expose:
   `subject-summary/`, `learning-history/`, `skill-trends/` and `recommendations/`. All views
   use `ChildScopedAPIView` (parent-only, child-isolated). All filter parameters are validated.
   Pagination is required on list endpoints.

**Boundaries.**

| Responsibility | Owner |
|---|---|
| Answer grading and correctness | `apps.education` (challenge grader), `apps.regions` (puzzle grader) |
| Skill mastery counters and status | `apps.education.mastery` |
| Adaptive difficulty selection | `apps.education.director` (ALE; ADR-086 when defined) |
| Quest lifecycle | `apps.quests` (QPE; ADR-091) |
| NPC dialogue outcomes | `apps.npcs` (NBDE; ADR-092) |
| Living world environmental events | `apps.seasons`/LWE (ADR-093) |
| Object interaction events | OIE (ADR-094) |
| Subject aggregation, learning history, trend reporting, parent analytics | `apps.analytics` (this ADR) |
| Game score, XP, level economy | `apps.scoring` |

**Data minimization.** `LearningHistoryEntry` stores objective codes and realm slugs, not child
names, free text, audio or question answers. `SubjectSnapshot` stores integer counts. Neither model
includes timestamps beyond the UTC day boundary. `LearningRecommendation` stores only catalog slugs
and subject codes. No new PII is introduced.

**Tenant and child isolation.** All `analytics` models extend `ChildOwnedModel`. All API views use
`ChildScopedAPIView`. Cross-child access is rejected by the existing authorization middleware.

**Data retention.** Analytics records are deleted with the child via `ChildOwnedModel`'s cascade
pattern (ADR-039). No separate retention schedule is introduced.

**Migration.** Three additive, forward-only migrations in `analytics.0001`:
`LearningHistoryEntry`, `SubjectSnapshot`, `LearningRecommendation`. No existing rows change.

**Rejected alternatives.**

- *Storing a second mastery model in analytics*: rejected; two authoritative stores for the same
  counters will diverge. The LAE reads and aggregates from `SkillProgress`.
- *A separate analytics microservice*: rejected; ADR-019 designates Django as the application
  backend. A separate service would require a new data channel, additional infrastructure and an
  unapproved spend (ADR-019 gate G7).
- *Piggy-backing on `scoring.insights`*: rejected; `scoring.insights` is activity-centric
  (session time, question counts); LAE is skill-and-subject-centric. They serve different concerns
  and the existing `insights.py` module is not the right home for subject-level aggregation.

**Open items (not blocking Proposed status).**
- O1: Integration with QPE quest educational objectives (ADR-091).
- O2: Integration with NBDE NPC-guided educational outcomes (ADR-092).
- O3: Integration with LWE seasonal educational activities (ADR-093).
- O4: Integration with OIE object-interaction educational outcomes (ADR-094) — see OIE-27.
- O5: ALE ownership of review scheduling versus LAE recommendation coordination (ADR-086).
- O6: AI-assisted educational summary integration (Bedrock; not activated until live Bedrock
  gate is authorized, ADR-044 / ADR-019 G7).
- O7: Historical backfill of pre-LAE records (requires owner approval before production execution).
- O8: Curriculum standards identifiers beyond LAI's internal objective codes.

## ADR-096: Content Authoring and Publishing Engine (CAPE): centralized content authoring coordination, lifecycle, validation, publication and rollback for all authorable content types

Status: Proposed

CAPE (`apps.cape`) is a new Django app providing a centralized coordination layer over the existing
per-app content authoring systems (ADR-047, ADR-033). It adds:

- A unified **content registry** (`ContentRegistryEntry`) indexing all authorable items across
  every registered engine.
- **Engine registration contracts** (`contracts.py`) so QPE, NBDE, LWE, OIE, LAE and all existing
  engines can register their authorable content types with CAPE.
- A **content dependency graph** (`ContentDependencyEdge`) tracking cross-engine dependencies with
  impact analysis, cycle detection and topological publication ordering.
- **Publication batches** (`PublicationBatch`) enabling dependency-aware, audited, per-item atomic
  publication across engines.
- **Preview sessions** (`PreviewSession`) providing isolated, time-bounded staff preview so draft
  content never surfaces in child gameplay APIs or learning analytics.
- A **centralized validation service** that delegates to per-kind validators and aggregates results.
- A **Django Admin workspace** providing unified cross-engine views over the registry, batches and
  dependency graph.

CAPE does not replace `ContentRevision`, per-kind `Kind` registration, NPC Manager, Question
Studio, Asset Manager, or any per-app authoring admin. Those remain authoritative for their
respective content types.

Decision text: `docs/cape/ADR-096-cape.md`. Implementation: `lai/apps/cape/`.

## ADR-097: Character and Avatar Engine (CAE): rig registry, appearance separate from identity, shared animation library, and server-authoritative player avatar selection

**Status.** Proposed (2026-12-30). Written by LAI-09 from the recorded owner decisions. The owner accepts it; this entry does not.

**Date.** 2026-12-30 (reserved 2026-12-20, owner directive for the seventh Deep Space Nine engine).

**Context.** NPCs and player avatars were whole-GLB variants: one file per look, animation names chosen per file, and no shared definition of what a humanoid rig is. That makes a new character cost a new set of clips, lets two engines disagree about animation names, and gives the server no way to say which look a child may use. The owner wants characters whose looks are data (rig, parts, outfits), one animation vocabulary for every engine, children choosing only from predefined options, and a rule that every future humanoid follows the same contract. Reused, not replaced: `apps.avatars`, `apps.npcs` (`NpcModelVariant`), the Asset Library (`apps.assets`) and CAPE (ADR-096). Contract: `docs/cae/CAE-CONTRACTS.md` (`cae.v0`). Animation vocabulary: `docs/cae/CAE-ANIMATION-VOCABULARY.md`. Provenance of the reference humanoids: `docs/cae/ADA-BO-PROVENANCE.md`.

**Decision.**

1. **Appearance is separate from identity.** `NpcCharacter` and `PlayerAvatar` keep who a character is. CAE adds how it looks and which rig it uses (`apps.characters`: `Rig`, `RigVersion`, `AppearanceDefinition`, `AppearancePart`, `Outfit`). Every new reference is nullable and additive: a character with no rig and no appearance renders exactly as today.
2. **Rig registry.** A `RigVersion` is immutable once approved; a fix is a new version. `LAI-Humanoid-v1` is the first humanoid spec: the 17 D21 semantic joints, one root, attachment sockets `head back hand_left hand_right feet`. Validation reuses `assets.rig_validation` and adds registry checks (joint map complete, clip coverage, sockets exist). Approval refuses a rig whose `clips.library_ref` is not published.
3. **One animation vocabulary.** `lai/apps/characters/vocabulary.py` holds the 18 semantic states. The NPC and player lists are views of it, and the runtime mirrors it with a drift test. Only `idle` is required for every rig; other states fall back and then use procedural motion.
4. **All future humanoid characters follow the common CAE rig and animation compatibility contracts** (owner directive 2026-12-30). A humanoid that does not validate against the contract is not approved or published, whoever authored it. Ada, Bo, Finn and every later humanoid are held to the same contract; the contract is `docs/cae/CAE-CONTRACTS.md`, to be extended by a common rig and animation compatibility document for future humanoids (a follow-up pull request), and it is checked by `assets.rig_validation`.
5. **Publication is Option A.** `characters/publishing.py` is the only writer of CAE status. It mirrors status into the CAPE `ContentRegistryEntry`, writes an append-only `CaeStatusEvent` for every change, and requires the permission `characters.publish_cae_content`. `revert_to` is an audited rollback. Approved and published content is frozen. Option B, full CAPE `ContentRevision` support, is a follow-up (Trello card #585, CAE-14) and is not required for P0.
6. **Server-authoritative selection.** The server offers only approved, published, age-appropriate parts the child has unlocked, and validates every selection against what was offered. The client never chooses an appearance it was not offered. A part that is locked or retired is not offered; a retired part in a saved selection resolves to the slot default. Children customise only from predefined options: no uploads, no free text and no user-generated appearance assets. **Child changes (owner decision 2026-12-30, Option 2, merged in GitHub PR #608):** a child may change their own look from their own child session only while the parent has turned on a per-child switch, which is off by default. Parents can always choose, reset, view and override. The switch and every change are recorded in an append-only `AvatarChangeEvent` that holds no part keys or text. The last write wins. Changing the look has no effect on scoring or difficulty.
7. **No gameplay effect.** Appearance never touches scoring, movement, difficulty or progression. A test asserts it.
8. **Flag.** `LAI_CAE_ENABLED` is off by default. Off means CAE routes answer 404 and the avatar answer is unchanged. The flag is checked after authentication.
9. **Reference humanoids.** Ada and Bo are authorized as reference humanoids for development, integration testing and Owner QA only, under ADR-098. That is a limited-use authorization, not evidence of ownership and not a production licence; `licenceStatus` stays `unconfirmed`. Production publication or distribution stays blocked until a separate rights record is verified and approved. Finn is the intended permanent humanoid: Finn acceptance is pending and does not block CAE. Ada and Bo remain regression assets after Finn is delivered.

**Alternatives considered.** Keep whole-GLB variants only: no shared rig, no server-offered parts, one clip set per file. A CAE-owned asset store and publication workflow: duplicates the Asset Library and CAPE, which ADR-033 forbids. Client-side appearance choice with server validation after the fact: the client could hold or render assets the child was never offered. Per-engine animation names: drift between NPC, player and runtime. CAPE `ContentRevision` for P0 (Option B): heavier and not needed to ship; kept as a follow-up.

**Consequences.** One rig contract and one vocabulary for NPCs and players; new looks and parts are content, not code. The registry adds tables and a status writer that every CAE publish goes through; the runtime and the admin and player UX are built against `cae.v0`. Existing characters need no conversion. A rig that fails validation blocks its characters until fixed. Option B revisions and hardening of the status event table (a database-level guard) are open follow-ups. Production use of Ada and Bo, and any deployed or S3-backed QA use, need their own owner decisions.

**Security and privacy.** Deny by default. A parent reaches only their own child's selection; another family's child answers 404. A child session reaches only its own options and selection, only while the parent's switch is on (otherwise 403 "Ask a grown-up to turn this on."), and never the switch itself or the avatar customisation route (401). Selection stores part keys only: no child free text, names, audio or uploads. Only published, licence-checked assets reach a child. No AWS or model call is added.

**Recommendation (LAI-09, for the owner's package).** Accept. It is additive, flag off by default, and the contracts it records are already merged and tested. Accepting it settles the rule that every future humanoid meets the rig and animation contract, which the avatar commission (card #132) and Finn both depend on. Not accepting it leaves the code in place but the rule unrecorded.

**Affected tickets.** Trello CAE-00 to CAE-13 (cards #571 to #584), CAE-14 (card #585), avatar art sourcing (card #132), NBDE-16 NPC migration matrix (card #519), and the D4 vocabulary change (GitHub PR #635).

**Related.** ADR-033 (one backbone), ADR-045 (Asset Library), ADR-096 (CAPE), ADR-098 (limited-use reference assets).

**Owner approval.** Pending. Only the owner sets Accepted.

## ADR-098: Limited-use reference assets: a single, byte-pinned, development and Owner QA only exception to the asset licence publish gate

**Status.** Proposed (2026-12-21). Owner decision of 2026-12-21; independent review by LAI-14 before merge into `feature/CAE-00-character-avatar-engine`. Never merged to main by this ADR.

**Context.** The asset licence gate (D-H1, `licences.publish_refusal`) had no override: no flag, form, command or user, a superuser included, published a version whose licence was not confirmed with archived evidence. The owner authorized Ada and Bo, the original generated CAE reference humanoids, for development, integration testing and Owner QA only, as a limited-use authorization. It is not evidence of IP ownership and not a production licence. Their licence status stays `unconfirmed`, production publication or distribution stays blocked until a separate rights record is verified and approved, and they stay as regression assets after Finn is delivered.

**Decision.** One exception, in code, narrow on purpose (`lai/apps/assets/limited_use.py`, called first by `licences.publish_refusal`):

1. A registry pins four asset ids (Ada, Bo, the shared clip library, the captain hat) each to the SHA-256 of the exact file the owner authorized. The same id with other bytes, or the same bytes under another id, goes through the normal gate and is refused.
2. The setting `LAI_ALLOW_LIMITED_USE_REFERENCE_ASSETS` must be True. It is False in `base.py`, set True by a literal only in `config/settings/local.py`, and absent from production, static-build and test settings (a test pins this).
3. `model_packs.local_publication_problems()` must be empty: DEBUG on, local or memory storage, loopback database. S3-backed or deployed environments are not covered; a deployed QA environment needs its own owner decision.
4. A version that carries a confirmation record uses the normal gate.
5. Nothing is marked confirmed: no confirmation record is written, `licenceStatus` stays `unconfirmed`, the seed records `limitedUse: dev_qa_only` on the provenance, and licence reports still list these versions as unconfirmed.

**Not promoted, still unconfirmed.** A local database is never promoted to a shared environment: the seed refuses a remote database, S3 storage and DEBUG off, no code copies these rows between databases, and a shared environment has the setting off, so the same bytes uploaded there are refused. A published, unconfirmed version stays unconfirmed for every check that reads the confirmation: `licence_audit.licence_reason` reports `unconfirmed`, `confirmation_problem` reports `not_confirmed`, and `carry_licence_confirmation` copies nothing from it, so a derivative promoted from it meets the normal gate (a test pins each). The asset resolver serves a published version without reading the licence, as before; that is why the exception stays local.

**Consequences.** `seed_cae_reference` publishes the registered files in local development without the Django Admin confirmation step. Any other file, any production-like environment, and any new file still need the normal licence confirmation and archived evidence. Adding a file to the registry is a code change that needs review and an owner decision. The "no override" wording in `licences.publish_refusal`, `docs/ASSET_LICENCES.md` and the tests states this single exception.

**Alternatives considered.** Confirm Ada and Bo as licensed in Django Admin: false, because no rights record exists, and it would let them reach production. A general override flag or admin switch: any superuser could publish any unconfirmed asset, which the gate exists to prevent. Wait for Finn before any integration test: blocks all CAE verification on an asset that does not exist yet. Ship placeholder boxes instead of humanoids: proves nothing about rigs, clips or sockets.

**Recommendation (LAI-09, for the owner's package).** Accept as written, and keep it narrow: four byte-pinned files, local settings only, nothing confirmed. Any production or hosted use of Ada and Bo stays a separate owner decision with a rights record.

**Affected tickets.** Trello CAE-02 (card #573), CAE-12 (card #583), the CAE Owner QA checklist (card #584), Finn and avatar sourcing (cards #132 and #134), the asset licence gate (D-H1).

**Owner approval.** Pending. Only the owner sets Accepted.

Decision text: this entry. Implementation: `lai/apps/assets/limited_use.py`. Tests: `lai/apps/assets/tests/test_limited_use.py`.

## ADR-099: Stars and a parent-facing educational progress ledger; XP, levels and coins not activated

**Status.** Proposed (2026-12-30). Owner decisions of 2026-12-30 on the economy proposal (Trello #201, `docs/decisions-proposals/2026-12-30-economy-rewards-scoring-progression.md`, merged as #603). Not accepted by the owner yet. Independent review by LAI-14. Nothing in this ADR enables anything: it authorizes development, integration and controlled non-production testing only. **Production activation and any production backfill are not authorized** until the owner has reviewed results, completed Owner QA and approved both explicitly.

**Context.** `apps.scoring` (GE-100 to GE-110) is on `main` and switched off. It can award XP, Learning Points, coins and stars from server records, project levels, and backfill existing children. ADR-011 part A and the scoring standard (ADR-072) forbid XP, coins and levels as the centre of play, and `docs/scoring/ADR_DRAFT_SCORING_ECONOMY.md` proposed superseding part A to turn the engine on. The owner chose a narrower path for children aged 3 to 8.

**Decision.**

1. **Children see stars and their existing achievements.** A star counts goals met in an area ("2 of 3"). It is never lost and never spent. Achievements and trophies stay the existing keepsake and set-completion items; scoring stores none of them.
2. **Age-specific presentation.** Sprouts (3 to 4): pictures only, no numbers. Pathfinders (5 to 6): stars as "2 of 3", read aloud. Explorers (7 to 8): stars and achievements. No band sees XP, a level, a coin count, a total, a rank, a personal best or a "next level" figure.
3. **Parents see one educational progress dashboard.** It consolidates Learning Points, subject mastery and the existing learning insights and LAE analytics. Learning Points are described accurately as a record of questions answered and skills practised. They are **not** a direct measure of mastery and are never presented as one.
4. **XP, levels and coins are not activated.** The code stays as infrastructure. The first approved policy contains no XP, level or coin rule, so nothing can award them even if a flag is flipped by mistake.
5. **One restricted policy.** Stars, Learning Points and mastery milestones only. It is authored and tested as data. It is not approved or stamped for any deployed environment: `economy_approved_at` stays unset and production still refuses unapproved policies.
6. **Nothing is gated by scoring.** No content, adventure access, hint or feature depends on points, stars, XP, levels or currency. Replay stays enjoyable and never awards twice: awards are keyed by source, once per child, server-side.
7. **The legacy `treasure-rush-cove` suppression rule is kept for launch.**
8. **Authoritative jump scoring is deferred.** Jumping stays available; an individual jump earns nothing.
9. **Backfill and activation are separate approvals.** Order: dry run, owner approval, backfill, verification, then a separate activation approval.
10. **ADR-011 part A is retained.** This ADR does not supersede it.
11. **Rebuilding versus permanently erasing** is decided separately and before any backfill work: `docs/decisions-proposals/2026-12-30-scoring-erase-vs-rebuild.md`. Whatever a parent is told is permanently erased must not silently return in reconciliation.

**Amends** `docs/adventures/scoring-standard.md`, once this ADR is accepted: its approved table gains stars and the parent-facing ledger, and its prohibited list keeps every item. Until then the standard is unchanged except for a marked pending note.

**Consequences.** `apps.scoring` can be developed, integrated and tested in non-production only, behind `LAI_SCORING_ENABLED` (default false). A later move to XP, levels or coins is a new decision and a new policy version, and needs a pedagogical review first. Achievements, the backpack, mastery and world state are unchanged by this ADR.

**Open items.**

- **Pedagogical review of the mastery thresholds** (LOCKED to MASTERED, `education/mastery.py` and `mastery/status.ts`) is outstanding. The thresholds are documented as initial and not pedagogically validated, and Learning Points and mastery milestones depend on them. This ADR does not claim the review is done. Learning Points wording must not imply it.
- Owner approval of the erase-versus-rebuild architecture (D6), before #212.
- Owner QA of the child and parent presentation on real tablet and phone.
- Production activation and production backfill: separate, explicit owner approvals.

Decision text: this entry. Implementation: `lai/apps/scoring/`, `react/src/features/scoring/`. Proposal: `docs/decisions-proposals/2026-12-30-economy-rewards-scoring-progression.md`. Draft it refines: `docs/scoring/ADR_DRAFT_SCORING_ECONOMY.md`.
