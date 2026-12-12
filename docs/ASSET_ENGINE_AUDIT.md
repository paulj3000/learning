# Asset Engine audit (LAI 07, 2026-12-04)

**Status: final. This is LAI 07's requirements handoff to the Asset Engine initiative**
(owner's brief of 2026-12-04). That initiative owns new asset infrastructure: processing and
generation pipelines, GLB optimization, material and rendering architecture, delivery and
storage. LAI 07 now prepares, validates, documents and sources assets with the library as it is,
and does not extend this document. The requirements are collected in section 9. Rechecked
against `main` `bc37052f`: nothing merged since the baseline touches the Asset Library.

Baseline: `main` `85eb24d8`, the day the owner merged the Crocodile Creek set (#223). The audit
was static and read-only: code, tests and docs were read, and a few targeted local runs were
made. "On main" means merged code. It never means deployed. Nothing in AWS was inspected or
changed.

Related: [ASSET_LIBRARY](ASSET_LIBRARY.md) (how the library works),
[ENVIRONMENT_ASSETS](ENVIRONMENT_ASSETS.md) (contract `env-assets/1`),
[ASSET_PERFORMANCE_BUDGETS](ASSET_PERFORMANCE_BUDGETS.md) (proposed budgets),
[ASSET_REALM_INVENTORY](ASSET_REALM_INVENTORY.md) (every realm's assets),
[docs/processing/](processing/) (processing ADR-066 to 071).

## 1. Capability inventory

Paths are under `lai/apps/assets/` unless they say otherwise.

| Capability | On main | Evidence | Gap |
|---|---|---|---|
| Upload and validation | Yes | `services.upload_version`; `validation.py` (GLB), `validation_media.py` (PNG, JPEG, WebP, audio); async path through jobs (ADR-064) | Image conversion can't run in local Django (no inline runner for `asset.convert_image`; owner decision D-2) |
| Versioning | Yes | `AssetVersion`, immutable once published; DRAFT, VALIDATED, REJECTED, PUBLISHED, RETIRED | None |
| Publishing and rollback | Yes | `publish_version`, `set_default_version`, `rollback_to_version`, `republish_version`; the latest-validation gate | Three release models by design: asset versions, `SoundRelease` (ADR-035/050), `NpcRelease`. Materials use ADR-047 revisions |
| GLB models | Yes | `model_packs.py` (declared, sha-pinned pack imports), `gltf_prep.py`, `optimize.py` and `admin_optimize.py` | Most realms still draw bundled `.gltf` (section 5) |
| Images | Yes in Django; no runtime use | kinds `texture`, `image`, `sprite`; `image_profiles.py`; `admin_image.py` (Convert, Resize, Thumbnail) | No scene reads a library image. No declared image intake on main (PR #211) |
| Textures | Partial | `ImageRole` SURFACE and MATERIAL_MAP; sampling fields on `ImageProfile` | No client on `main` (LAI-ENV-04, #276 in progress). Filtering and anisotropy are engine-side by design |
| Material definitions | Yes in Django; no client | `MaterialDefinition` (ADR-047 revision kind `material`), `materials.py` validation, resolver material entries | The client resolver (`djangoAssetResolver.ts`) rejects family `material` and falls back |
| Collision profiles | Yes | `collision.py`, `CollisionProfile`; models only (W3a); [ASSET_COLLISION_PROFILES](ASSET_COLLISION_PROFILES.md) | None. Images never carry collision (by design) |
| NPC models and animations | Yes | `apps/npcs`: model variants, `animation_map`, `asset.analyze_animation` inspection, `NpcRelease` pins versions | Firepeak and North Pole NPC seeds still name `bundled_path` |
| Sound assets | Yes | `apps/audio`: `SoundCue`, `SoundAssignment`, `SoundRelease`, `manifest.build_manifest`, `publish`/`rollback_to`; `sound_packs.py` | Many cues still have no audio (section 6, ASSET_INTAKE_CHECKLIST) |
| Dependency tracking | Yes | `dependencies.py` registry; providers: npcs, avatars, audio, regions, materials (all authoritative), catalog and artifacts (informational) | Placements can't reference a material yet (no field exists) |
| Retirement and deletion protection | Yes | `retire_version`, `retire_asset`, `delete_unpublished_version`; admin refuses deleting published content | Deleting promoted derived versions is an open owner decision (DERIVED_ARTIFACTS section 13) |
| Previews and thumbnails | Partial | Admin 3D preview (AM-10); staff GLB capture (ADR-069, behind `LAI_THUMBNAIL_CAPTURE`); image thumbnail job; environment previews (checkerboard, 3 × 3 tiling, sheet grid) | Captures are derived artifacts, not a thumbnail field. No catalog grid, no material preview. None of the creek models has been captured. Image thumbnails need the image worker (not deployed) |
| Local storage | Yes | `LocalAssetStorage` (default `LAI_ASSET_STORAGE=local`) | None |
| S3 storage | Code only | `S3AssetStorage`, `infra/lib/assetStorageStack.ts` (private, encrypted, versioned) | Not deployed (AM-16, Blocked) |
| Delivery and caching | Yes, no CDN | `delivery.py` signed or presigned URLs; `AssetFileView` ETag = sha256, `private, max-age, immutable`; resolver `cache.key` = `id@versionId` | No CloudFront for assets (AM-11 deferred). A URL changes with the version, so no invalidation is needed |
| Tenant and child boundaries | Yes | `AssetResolveView` (child-scoped: parent of the child, or the game runtime cookie for that child), `GET /api/v1/children/<child>/assets/?ids=`; only PUBLISHED or RETIRED versions; the file route re-checks publication | The resolver is not scoped by realm: any child may resolve any published id. This is intended for a shared library but not recorded as a decision |
| Provenance and licensing | Partial | `licences.py` gate (CC0-1.0, original, proprietary) for profiled images and material maps; `metadata.provenance` from pack imports; [ASSET_LICENCES](ASSET_LICENCES.md) ledger | Models, audio and legacy images publish without the gate (legacy remediation is #283). No automated check of the ledger against `metadata.provenance` |

## 2. LAI-ENV-01 to 03 (Trello #273 to #275) against main

All three merged through PR #116 on 2026-11-28. Everything they claimed is on main.

| Card | Delivered on main | Not delivered (and not claimed) |
|---|---|---|
| ENV-01 (#273) audit and contract | ENVIRONMENT_ASSETS sections 1 to 9, contract `env-assets/1`, ADR-074, region catalog treats materials as deliverable | None |
| ENV-02 (#274) images and materials | `ImageProfile`, material kind, `MaterialDefinition`, `hasAlpha` and `colourModel` metadata, provenance on upload, resolver `render` and material entries, the `materials` usage provider, migration `assets.0006` | Declared image intake (PR #211) |
| ENV-03 (#275) optimization and delivery | Convert and Resize default `purpose=data` for material maps; the D-3 licence gate; no new storage prefix | A local conversion runner, KTX2 for images, CDN, filter and mipmap metadata |

Trello: LAI 05 moved all three to Owner QA on 2026-12-04, on the #116 evidence. They are not
owner-accepted.
The title of the epic, "environmental assets usable in game", is not met yet: no runtime consumer
exists (section 3).

ADR-074 and ENVIRONMENT_ASSETS still said "takes effect when PR #116 merges" and "not merged".
This PR corrects them (section 7).

## 3. Environmental expansion (LAI-ENV-00, #272 to #283)

| Capability | Django (main) | Runtime (LAI 04) | Notes |
|---|---|---|---|
| Image profiles | ✅ | ❌ | Eight roles |
| Texture categories and semantic roles | ✅ roles | ❌ | `AssetCategory` stays coarse; tags only |
| Material definitions and versioning | ✅ | ❌ parser and builder | ADR-047 revisions; rollback from the revision list |
| Surface texture references in scenes | ❌ | ❌ | No `materialAssetId` or `skyAssetId` field in any manifest yet. The dependency registry already tracks `…AssetId` keys (tested) |
| Sprite and decal metadata | ✅ | ❌ | World size, anchor, placement, decal depth and opacity, sheet |
| Transparency | ✅ metadata | ❌ | `hasAlpha`, alpha mode and cutoff; MASK and BLEND refused without alpha |
| Skybox | ✅ metadata | ❌ | SKY layouts with aspect-ratio checks; no sky renderer |
| Particle textures | ✅ metadata | ❌ | PARTICLE role, blending, sheet |
| Sampling metadata | ✅ as agreed | 🔶 #276 | Wrap, seamless, metres per repeat, repeat, rotation, colour space. Filter, mipmaps and anisotropy stay engine-side by design (LAI 04, 2026-12-04) |
| Material dependency tracking | ✅ | n/a | Material → texture; Area → material reported indirectly |
| Published resolution (`env-assets/1`) | ✅ | 🔶 #276 | On `main` the client rejects family `material`. #276 (`feature/LAI-ENV-04-env-materials`) adds `resolveEnvMaterial(id)` and passes each `render` block to the loader |
| Admin previews | ✅ images | n/a | No material preview |
| Validation and publish safeguards | ✅ | n/a | Role and kind, colour space, OpenGL normals, sky ratios, sheet divisibility, licence gate |
| Fallbacks | ✅ server statuses | ❌ | `unavailable` and `retired` statuses; the client falls back to today's procedural look. No bundled fallback image in v1 (E-9) |
| Declared, provenance-pinned image intake | PR #211 (draft) | n/a | `image_packs.py` and `import_image_pack`; 17 pilot images and the `tr-wooden-dock` material, validated locally |

Remaining work, by owner:

- **LAI 04 (#276 In Development since 2026-12-04; #277 and #278 Backlog):** texture loader colour space and sampling,
  the material parser and builder, sprites, decals, sky and particles in the engine. This is the
  only work that would make any of the above visible. LAI 07 does not build engine rendering.
- **LAI 07:** PR #211, after the owner's art-direction decision. LAI 04's answers on contract
  additions (2026-12-04):
  - Filter, mipmap and anisotropy fields: **declined.** The runtime mipmaps tiling textures and
    sets anisotropy by quality tier.
  - A LOW-tier 512² derivative: **agreed** as an optional, additive `variants.low` in
    `env-assets/1` ([budgets](ASSET_PERFORMANCE_BUDGETS.md), section 3). Before any code, it needs
    an owner decision on how a delivered derivative relates to ADR-066.
- **Owner:** art direction for environment textures; shared publication of any image; #283
  (legacy licence remediation).

## 4. Processing and optimization (LAI-LAMBDA-001 to 014)

The code for LAI-LAMBDA-001 to 010, 013 and 014, and the production infrastructure code for
012, was merged to main through PR #71 (`f0de1087`, 2026-11-24). **Nothing is deployed.** The
LAI-LAMBDA-011 evidence table is empty. `prodProcessing` is false. `LAI_GLB_MESHOPT` and
`LAI_GLB_KTX2` are off (`lai/config/settings/base.py`).

| Capability | Code on main | Deployed |
|---|---|---|
| GLB validation, metadata extraction, animation inspection | ✅ (`processing/lai_processing/processors/gltf`, `…/animation`) | No |
| GLB optimization (meshopt) | ✅ validators, optimizer, Admin action, worker skeleton; flag off | No; the optimize worker can't be packaged (no arm64 gltfpack, no `native/gltf/build.py`) |
| Texture compression (KTX2/Basis) | ✅ validators and optimizer; flag off | No |
| Draco | Rejected by design (ADR-070) | n/a |
| Image resize, WebP conversion, image thumbnails (128, 256, 512) | ✅ (`processing/lai_native/image`, `lambda/image_worker`) | No |
| GLB thumbnails | ✅ staff browser capture (ADR-069); server rendering deferred | No; browser acceptance not run |
| Audio conversion and loudness | ✅ Opus primary, MP3 alternative; voice −16, music −18, ambient −20 LUFS (`processing/lai_native/audio`) | No |
| Derived artifact storage, review and promotion | ✅ `DerivedArtifact`, create-only writes, `artifact_promotion.py` | No |
| Retry, dead-letter queues, idempotency | ✅ bounded backoff with jitter; DLQ after 3 (work) or 5 (results) receives; idempotency keys and outbox | No |
| Status and observability | ✅ `ProcessingJob` admin, alarm definitions | No |
| Local processing | ✅ `lai_processing` CLI, local demo | n/a |
| Lambda parity | Partial: same contract in the zip worker; no arm64 or real Lambda measurement | No |

Engine decoders (three r185): `MeshoptDecoder` is registered on every `GLTFLoader`
(`gltfDecoders.ts`). One shared `KTX2Loader` with the bundled Basis transcoder exists
(`ktx2Support.ts`). The Admin preview and capture bundles don't ship the transcoder, so a KTX2
model shows `compression_unsupported` there (ADR-070 O7). No real-browser decode test has been
run.

### 4.1 Trello focus

| Card | Code remaining | Owner or AWS remaining |
|---|---|---|
| #53 LAI-LAMBDA-010 (In Development) | arm64 gltfpack build and `native/gltf/build.py`; transcoder hosting for the Admin preview and capture (O7). `glb_baseline.py` was broken on main and is fixed in this PR | O1 runtime decision; Chrome, Safari and Firefox decode acceptance; tablet acceptance (LAI-2303); an ETC1S visual check; arm64 numbers |
| #54 LAI-LAMBDA-011 (Backlog) | Re-baseline the checklist from pre-merge `48c98a1` to main | Everything else needs a dev deployment: Tier 1 to 3 runs, DLQ redrive, RDS outage drill, stop and start, cost records |
| #55 LAI-LAMBDA-012 (In Development) | Package the optimize worker (same gap as #53); confirm the production bootstrap creates the sound and NPC roles | P1 to P15 and O1 to O17, the budget, cost tags, `prodProcessing`, provisioning, deployment, a week of monitoring. Production shares the dev AWS account |

### 4.2 Benchmark

Neither meshopt nor KTX2 could be benchmarked: gltfpack, toktx, basisu and gltf-transform are not
installed. Installing them (pinned in `native/gltf/tools.lock`, fetched by
`native/gltf/fetch-tools.sh`) is a new tool and needs owner approval. Baseline numbers come from
the fixed `glb_baseline.py` run on the ten creek source GLBs:

| Model | Bytes | Triangles | Embedded image |
|---|---|---|---|
| coconut (food kit) | 8,984 | 76 | none |
| coconut (bell) | 9,448 | 98 | none |
| crystal (nest gem) | 11,704 | 98 | 256² PNG, 1.9 KB |
| doubloon | 13,812 | 206 | none |
| flag | 14,396 | 216 | none |
| lily | 23,784 | 372 | none |
| pad | 53,820 | 478 | 1024² PNG, 25.7 KB |
| raft | 15,504 | 224 | none |
| stone | 813,288 | 52 | 1024² PNG, 807.5 KB (99 %) |
| wall modular (ravine rock) | 91,404 | 1,670 | none |

Geometry is tiny, so meshopt would save a few kilobytes per model. Only the stone's texture
matters, and the preparation step already resizes it to 512² (298.6 KB prepared, creek readiness
section 5). That is still above the proposed 150 KB budget for a repeated prop. Preparing it at
256 px gives 99 KB (PR #230). Mesh compression would not have helped. Earlier
repository measurements: meshopt took the 3.3 MB skinned NPC to 0.94 MB. KTX2 does not shrink
files but cuts GPU texture memory about four times.

**Recommendation:** enable nothing now.

1. If wanted, turn on meshopt first, only for large skinned models (NPCs), opted in per model
   through the Admin "Optimize (Meshopt)" action and promotion. Gate it on a Chrome, Safari and
   Firefox decode check and one owner tablet.
2. KTX2 second: only for textures of 1024 px or more, and only after the Admin preview serves
   the transcoder. LOW-tier devices keep uncompressed images.
3. To avoid the arm64 Lambda gap, run optimization on a workstation at authoring time and upload
   the result as a new version.

### 4.3 Old local design worktrees

Five local worktrees from 2026-11-17 hold unpushed design commits. All are clean.

| Worktree | Verdict |
|---|---|
| `lambda-audio-transcoding` (`79d9995c`) | Superseded by ADR-067 and `lai_native/audio` |
| `lambda-derived-artifacts` (`6239a588`) | Superseded by ADR-066 and the implementation |
| `lambda-image-processing` (`d8a31fb8`) | Superseded by ADR-068; the EXIF scanner is on main |
| `lambda-thumbnail-rendering` (`4ce65a10`) | Superseded by ADR-069 and `thumbnailFraming.ts`; a deferred server-rendering proposal only |
| `lambda-glb-optimization` (`95fce558`) | Partly superseded by ADR-070. Its unique material is restored in this PR: the heavy-workload runtime proposal (`docs/processing/proposals/ADR-PROPOSED-heavy-workload-runtime.md`), the feasibility sections 4.7, 4.8 and 7.1 (marked historical), and the `optimization_bench.py` variants (gltf-transform resize-1024, etc1s, uastc; per-command peak RSS; texture GPU memory). Its policy-pinning tests are not restored: they pin the pre-ADR-070 rule and fail on `main` (8 of 23) |

Removing the five needs the owner's OK. Nothing has been deleted.

## 5. Duplication and bypasses of the central library

| Finding | Severity | Direction |
|---|---|---|
| Bundled catalogue: `ASSET_MANIFEST` (116 ids, 3.1 MB in `react/public/models`) exported to Django as `bundled_path`. Five source-controlled regions never resolve library versions | High (by design today) | Move a region to library resolution when it gets production assets. Never add a second list |
| Parallel `GLTFLoader` set-ups (models, NPCs, admin preview, avatar animation) | Medium | Share `gltfDecoders.ts`; LAI 04's area |
| Engine-only `MaterialPresetSpec` beside library `MaterialDefinition` | Medium | Converges with LAI-ENV-04 |
| Per-realm cue and NPC seed modules (`*_cues.py`, `*_content.py`) | Low | They write into the shared models; not a separate system |
| Procedural kits (`generate-world-assets.ts`, castle, bay and wonderwild kits) | Medium | Original art. Replace only where an adventure wants a production model |
| No image pack importer on main | Medium | PR #211 |

No adventure-specific asset management system was found.

## 6. Lifecycle by asset kind

✅ works end to end on main; 🔶 code on main but needs an undeployed worker or has no consumer;
🅱 only on a branch; ❌ missing.

| Step | GLB | Texture | Image | Sprite | Decal | Audio |
|---|---|---|---|---|---|---|
| Upload and validate | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Metadata extraction | ✅ | ✅ (`hasAlpha`, `colourModel`) | ✅ | ✅ | ✅ | ✅ header inspection |
| Declared pack import with provenance | ✅ `import_model_pack` | 🅱 #211 | 🅱 #211 | 🅱 #211 | 🅱 #211 | ✅ `import_sound_pack` |
| Profile (role, sampling) | n/a | ✅ | ✅ | ✅ | ✅ | n/a |
| Derived (optimize, convert, thumbnail, transcode) | 🔶 optimize off; 🔶 staff capture | 🔶 image worker | 🔶 | 🔶 | 🔶 | 🔶 audio worker |
| Staff review and promote | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Publish, default, rollback | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ assets and `SoundRelease` |
| Resolve (`?ids=`) | ✅ | ✅ `render` block | ✅ | ✅ | ✅ | ✅ sound manifest |
| Dependency and retirement guard | ✅ | ✅ materials provider | ✅ | ✅ | ✅ | ✅ releases pin audio |
| Engine consumer | ✅ | ❌ #276 | ❌ | ❌ #277 | ❌ #277 | ✅ |
| Missing-asset fallback | ✅ bundled file, then a primitive | ❌ client (procedural look stays) | ❌ | ❌ | ❌ | ✅ cue stays silent |
| Shared storage (S3) | 🔶 code, not deployed | 🔶 | 🔶 | 🔶 | 🔶 | 🔶 |

## 7. Documentation corrected in this PR

- `ENVIRONMENT_ASSETS.md`: status (in effect since #116), branch-relative wording, #276 waiting
  only for scheduling.
- `DECISIONS.md`: the ADR-074 registry row and status, and the ADR-066 to 071 rows ("not merged"
  → merged in PR #71, not deployed).
- `ASSET_LIBRARY.md`: thumbnails (ADR-069 capture exists), the usage providers answer "where
  used", the `materials` provider is agreed, and section 29 is merged.
- `IMPLEMENTATION_STATUS.md` (history before 2026-11-29): the LAI-ENV, TR2-07, W2-3, W2-4, W2-4b, W3(a), W4 and processing
  headings that still said NOT merged (PRs #80 to #85, #116, #163, #71).
- `processing/WAVE4_HANDOFF.md`: marked historical.
- `scripts/processing/bench/glb_baseline.py`: the call to `parse_document` lacked the
  `max_elements` argument and raised `TypeError`.

Still to correct, left for their owners or a later pass:

- the `resolver.py` docstring "two queries per call" (it now prefetches more);
- the ASSET_LICENCES count of 108 generated `.gltf` files, against 116 on disk;
- the LAI-LAMBDA-011 and 012 docs, which cite pre-merge `48c98a1`.

## 8. Production readiness blockers

| # | Blocker | Owner |
|---|---|---|
| 1 | No runtime consumer of `env-assets/1` (#276 started 2026-12-04; #277 and #278 Backlog) | LAI 04; owner to schedule #277 and #278 |
| 2 | Shared storage never deployed (AM-16); no asset is in S3 | Owner |
| 3 | Processing workers not deployed (LAI-LAMBDA-011, 012) | Owner |
| 4 | Art direction for environment textures; PR #211 waits on it | Owner |
| 5 | Snappy (commission recommended), music (three cove tracks and course music), human listening pass | Owner |
| 6 | No numeric asset budget approved ([proposal](ASSET_PERFORMANCE_BUDGETS.md)) | Owner and LAI 04 |
| 7 | Legacy licence remediation (#283); licence gate covers environment images only | Owner |
| 8 | No thumbnails captured for any library model (ADR-069 browser acceptance not run) | Staff, after shared publication |
| 9 | Meshopt and KTX2 tooling not installed; optimize worker not packageable | Owner (new tool), Asset Engine initiative |

## 9. Requirements for the Asset Engine initiative

LAI 07 builds none of these. Each one is drawn from the sections above, and none is approved.
The owner decides scope and order. Where LAI 04 already agreed a contract shape, it is noted.

| # | Requirement | Why (evidence) | Agreed with | Needs |
|---|---|---|---|---|
| R1 | An engine consumer for `env-assets/1`: texture colour space and sampling, the material parser and builder, sprites, decals, sky and particles | Every environmental image and material on main is unused (sections 3 and 6) | LAI 04 (#276 to #278) | Owner scheduling of #277 and #278 |
| R2 | A client fallback for an `unavailable` or `retired` image or material map: keep the procedural look, never a blank surface | Section 6, missing-asset fallback row | LAI 04 (E-9: no bundled fallback image in v1) | Part of R1 |
| R3 | Scene fields that reference library assets (`materialAssetId`, `skyAssetId`) in Area manifests | Section 3: no manifest field exists; the dependency registry already tracks `…AssetId` keys | Not yet discussed | An ADR or LAI-0805 decision on Django-administered layouts |
| R4 | A LOW-tier 512² image derivative, delivered as optional `variants.low {url, urlExpiresAt, cache.key, width, height}` | Texture memory at LOW ([budgets](ASSET_PERFORMANCE_BUDGETS.md), section 3) | LAI 04 agreed the shape, 2026-12-04 | Owner decision: a published companion record or an ADR-066 amendment (ADR-066 never serves a derived artifact to a child) |
| R5 | Local image conversion (an inline runner for `asset.convert_image`) | Section 1: conversion can't run in local Django (D-2) | n/a | Owner decision D-2 follow-up |
| R6 | A packageable optimize worker: arm64 gltfpack and `native/gltf/build.py`; Basis transcoder hosting for the Admin preview and capture (ADR-070 O7) | Section 4.1, #53 and #55 | n/a | Owner approval of the new tools (gltfpack, toktx or basisu) |
| R7 | A Meshopt and KTX2 benchmark on the creek and cove GLBs, with real-browser and tablet decode tests | Section 4.2: no tool installed, so nothing was measured; 99% of the stone GLB is texture | n/a | R6, then owner approval for any billable run |
| R8 | Deployment of shared storage (AM-16) and the processing workers (LAI-LAMBDA-011, 012) | Section 8, blockers 2 and 3 | n/a | Owner authorization; AWS |
| R9 | Server-side or batch GLB thumbnails, or an approved staff capture pass | Section 8, blocker 8 | n/a | ADR-069 browser acceptance |
| R10 | A material preview in Admin | Section 3, admin previews row | n/a | R1's builder, shared with the preview bundle |
| R11 | One shared `GLTFLoader` set-up (models, NPCs, admin preview, avatar animation) | Section 5 | LAI 04's area | None |
| R12 | Converge the engine's `MaterialPresetSpec` with the library's `MaterialDefinition` | Section 5 | LAI 04 (with R1) | None |
| R13 | Runtime counters in `?debug`: draw calls, triangles, textures, estimated texture memory | Budgets section 2 | LAI 04 agreed as a follow-up to #200 | None |
| R14 | Extend the licence gate beyond environmental images; remediate legacy licences | Section 8, blocker 7 (#283) | n/a | Owner |

What LAI 07 still does with the library as it stands: declared pack intake (`import_model_pack`,
`import_sound_pack`, and `import_image_pack` once #211 is approved), provenance and licence
records, realm inventories ([ASSET_REALM_INVENTORY](ASSET_REALM_INVENTORY.md)), sourcing
sheets, and readiness checks against the proposed budgets.
