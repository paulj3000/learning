# Humanoid NPC pipeline review (QA-STAB-01, LAI-14, 2026-12-16)

Status: **review, documentation only.** It covers future humanoid characters, Finn included. It
adds no model, binary, code or policy. Where it disagrees with a standard, the standard wins and the
disagreement is reported here as a gap. Baseline `main` `5d1653fa`.

The governing documents are:
- [character-animation-standard.md](../adventures/character-animation-standard.md) (OD-8, D21; #411);
- [npc-standard.md](../adventures/npc-standard.md) and [asset-standard.md](../adventures/asset-standard.md);
- [FINN_TECHNICAL_SPECIFICATION.md](../FINN_TECHNICAL_SPECIFICATION.md) (OD-26, Proposed);
- [ASSET_INTAKE_CHECKLIST.md](../ASSET_INTAKE_CHECKLIST.md) and [ASSET_LICENCES.md](../ASSET_LICENCES.md).

This review does not restate them. It records what the **code** on `5d1653fa` actually enforces
and what it leaves to people, with a line reference for each claim.

## 1. Answer first

- **A humanoid NPC is pure data today.** It needs no code change: Django Admin rows, an uploaded
  and published model, and an NPC release (section 4).
- **There is no shippable humanoid rig in the project.**
  - The Quaternius characters were removed (#419).
  - `npc-pip-pirate` is quarantined.
  - The four bundled characters (`npc-pip`, `npc-quill`, `npc-buzz`, `companion-chatty`) are
    generated, keyframe-only files with no skin.
    `characterImports.test.ts:101-103` asserts that no bundled file is a rig.
- **The rig rules are enforced by people, not by the validator.** Joint count, the semantic joint
  map, weights per vertex, facing and bone budgets have no production check (section 5, G1 to G5).
  A humanoid can be uploaded and published today without meeting the rig standard.
- **Licence evidence for models is report-only.** A quarantined id is refused at publish. Any
  other model publishes whatever its provenance (G6). This matters most for a commissioned or
  bought character, so the intake checklist in section 3 must be followed by hand.

None of this blocks the current release: no humanoid ships. It blocks a **future** humanoid
reaching children safely without manual review.

## 2. Rig, skeleton and animation map

**What the standard requires** ([character-animation-standard.md](../adventures/character-animation-standard.md)
sections 2 and 3, mandatory except the sections it marks Proposed):

| Topic | Requirement |
|---|---|
| Skeleton | One humanoid skeleton driving one `SkinnedMesh`. At most 60 joints and 4 weights per vertex |
| Semantic joints | 17 required, `hips` is the root. A joint map relates them to the file's own names; files are never renamed |
| Rest pose | T-pose or A-pose, arms within 45 degrees of horizontal |
| Units and axes | Metres, +Y up, facing +Z, feet at y = 0, armature scale 1, no scale keys on joints |
| Names | Joint names stay unique after GLTFLoader sanitises them |
| Clips | From the 15-name vocabulary (`CLIP_VOCABULARY`, `lai/apps/assets/validation.py:60-65`) |
| Clips for a talkable NPC | `Idle` and `Talk`; a walking NPC adds `Walk`; an avatar needs `Idle`, `Walk` and `Jump` |
| Motion | Seamless loops, no root motion, no combat clips |

**The state-to-clip map is in code and in effect:**
- The states and their fallbacks are `ANIMATION_STATES` and `ANIMATION_FALLBACKS` in
  `lai/apps/npcs/vocabulary.py:46-80`.
- Each model variant stores `NpcModelVariant.animation_map` (`lai/apps/npcs/models.py:233-236`).
  `clean()` rejects an unknown state (lines 264-271).
- `suggest_mapping` only proposes exact or case-insensitive matches
  (`lai/apps/npcs/animation_inspection.py:342-367`). So `laugh -> ReactHappy` and
  `sad -> ReactConcerned` are set by hand, as the standard says.

**The joint map exists only in test code.** `RIGGED_TEST_CHARACTER_JOINT_MAP`
(`react/src/test/riggedTestCharacter.ts:52-70`) and its test check every rig rule above, but only
on the original test fixture. No production storage or resolver for a joint map exists. The
standard marks this Proposed: section 2.2 storage and section 6 validation.

## 3. Budgets

| Budget | Value | Where | Effect |
|---|---|---|---|
| File size | 2 MiB | `budgets.py:26` | Warning only (OD-1) |
| Triangles, character | 15,000 | `budgets.py:27` | Warning only (OD-1) |
| Triangles, prop | 10,000 | `budgets.py:27` | Warning only (OD-1) |
| Joints | 60 (standard) | none | **Not checked** (G3) |
| Weights per vertex | 4 (standard) | none | **Not checked** (G1) |
| Embedded textures, count and size | none set | `validation.py:650-700` checks PNG or JPEG type only | **Not checked** (G4) |
| Upload size | 50 MiB | `validation.py:149-160` | Enforced: refuses |
| Structure (`LIMITS`) | e.g. 200 images | `validation.py:84-96` | Enforced: refuses |

Enforceable budgets wait on real tablet testing (`ENFORCEMENT_FOLLOW_UP`, `budgets.py:31`).

For scale, the largest file in the bundle is 35.6 KB and the most triangles in one file is 400. The
one known breach is the quarantined `npc-pip-pirate`: 3,307,456 bytes and 73,642 triangles, with
65 joints and 4 clips. Those 65 joints are above the 60-joint rule.

## 4. Licensing and intake checklist for a humanoid

The rules are `licences.PERMITTED` (`CC0-1.0`, `OFL-1.1`, `original`, `proprietary`), with CC-BY
barred until ADR-028's attribution surface exists. A humanoid passes these steps. **Steps 1 to 9
are manual today.** Only the quarantine at step 10 and the release checks at step 12 are enforced.

1. **Source decision by the owner.** Commission, in-house, or licensed. Record it on the card. No
   AI-generated model without owner sign-off: the `tripo_node_` finding on `npc-pip-pirate`
   ([ASSET_LICENCES.md](../ASSET_LICENCES.md)) is why.
2. **Licence** in `PERMITTED`. A commission needs a written assignment or a licence that covers
   use with children worldwide, modification and redistribution in the web bundle.
3. **OD-7 evidence.** Record `sourceUrl`, `author`, `licenceId`, `obtainedOn` and
   `licenceEvidenceArchive`, and archive the evidence under `docs/assets/licence-evidence/`.
4. **Integrity.** The SHA-256 of the delivered file, recorded in the ledger.
5. **Ledger row** in `docs/ASSET_LICENCES.md`, before the file is published.
6. **Rig.** One skin, 60 joints or fewer, 4 weights or fewer, the 17 semantic joints mapped,
   `hips` the root, unique names after sanitising.
7. **Axes and units.** Metres, +Y up, facing +Z, feet at y = 0, no joint scale.
8. **Clips.** Vocabulary names only. `Idle` and `Talk` at least, seamless loops, no root motion.
9. **Budgets.** At most 2 MiB and 15,000 triangles (advisory), and a texture size agreed with the
   owner until a texture budget exists.
10. **Upload and validate** in Django Admin ([ASSET_INTAKE_CHECKLIST.md](../ASSET_INTAKE_CHECKLIST.md)
    section 2, U1 to U6). Read every warning; a warning does not stop the upload.
11. **Set `animation_map`** on the model variant, and record any offline retargeting.
12. **NPC release.** It refuses a map naming a clip the model lacks
    (`lai/apps/npcs/validation/assets.py:72-95`) and a quarantined default variant
    (`npcs/publishing/snapshot.py:75-88`).
13. **Run** `manage.py asset_licence_audit --release-evidence`. The row must not appear.
14. **Owner visual and accessibility QA**, including reduced motion.

## 5. How a humanoid plugs in without code changes

**Authored in Django Admin:**
1. A `catalog.ContentAsset` of kind `character`. Django-origin rows are allowed
   (`lai/apps/catalog/models.py:530-631`).
2. An `AssetVersion`: uploaded, validated and published.
3. A `catalog.NpcDefinition`. Django-origin rows are allowed under ADR-054.
4. An `npcs.NpcCharacter`, one-to-one with the definition.
5. An `NpcModelVariant`: `model_asset`, optional `pinned_version`, `scale`,
   `rotation_offset_y` and `animation_map` (`lai/apps/npcs/models.py:200-242`).
6. An `NpcPlacement`, then an NPC release.

**At runtime:**
- `npcModelLoaderFor` resolves `assetId@version` through the Django resolver, falling back to the
  bundled id (`react/src/features/npc-manager/api/npcModelLoader.ts:84-121`).
- Each placement gets its own clone of the skeleton.
- The animator picks `animationMap[state]`, then `ANIMATION_FALLBACKS`, then `animationMap.idle`
  (`npcAnimator.ts:121-129`). An empty map gives procedural motion, even when the file has clips.
- A load failure shows the NPC runtime's own placeholder block and emits `npc.load_failed`
  (`createNpcRuntime.ts:66-79,201-205`). The child is never stuck.

**Not needed for a Django-delivered humanoid:**
- a row in `ASSET_MANIFEST`;
- a row in `content/exported/assets.json`;
- an entry in `model_packs.py`.

Those are for bundled and pack assets only. This agrees with FINN R1.

## 6. Gaps that would block a humanoid

| # | Gap | Evidence | Blocks | Proposed owner of the fix |
|---|---|---|---|---|
| G1 | No skinned-mesh validation in production: joint count, weights per vertex, semantic-joint resolution, name collisions | `validation.py` records only `skinned`; standard section 6 is Proposed | Safe intake without hand review | Asset Engine, after the standard's section 6 is accepted |
| G2 | No joint-map storage or runtime resolver, and no Mixamo profile | Joint map only in `react/src/test/riggedTestCharacter.ts` | Any avatar or retargeting use. **Not** a talking NPC, which needs only `animation_map` | Asset Engine and NPC Manager, needs an ADR |
| G3 | No bone budget | `budgets.py` has none | Tablet performance guarantee | Asset Engine, with OD-1's device testing |
| G4 | No texture count or size budget for textures inside a model | `validation.py:650-700` | Bundle-size control for textured characters | Asset Engine |
| G5 | +Z facing is not checked | `_check_conventions` checks scale, origin and Z-up only (`validation.py:942-996`) | A character that faces away; the `rotation_offset_y` workaround exists | Asset Engine |
| G6 | Model licence and OD-7 evidence are report-only at publish | `licences.publish_refusal` refuses only quarantined ids and environmental images (`licences.py:108-125`) | A model without provenance can be published | **Owner decision** (section 7, D-H1) |
| G7 | A map entry naming a missing clip refuses the whole NPC release, while the client would fall back | `npcs/validation/assets.py:72-95` and `npcAnimator.ts:121-129` | Nothing: this is strict on purpose. Noted so it is not "fixed" by accident | None |
| G8 | The rig contract test covers bundled manifest characters only, not Django-delivered ones | `characterImports.test.ts:80-103` | Regression protection for a Django humanoid | The intake PR adds a per-asset test (FINN spec) |
| G9 | No humanoid source exists | Section 1 | Finn and any human character | **Owner decision** (D-H2) |
| G10 | Stale doc: `npc-standard.md:127-128` lists the states without `fall` and `land` | `vocabulary.py:46-64` | Nothing at runtime | The NPC standard's owner; reported here, not edited |
| G11 | Doc wording: `missingAsset.ts:6` says "There is no second placeholder", but the NPC runtime has its own placeholder block | `createNpcRuntime.ts:66-79` | Nothing | Asset Engine, a comment fix |

**For a talking NPC like Finn's role A**, the gaps that must close first are G9 (a model), and G6
or a documented manual check. G1, G3 and G5 are covered by the manual checklist in section 4
until the validator does them. G2 matters only for avatars and retargeting.

## 7. Owner decisions

- **D-H1 (G6).** Should publishing a model or audio version **refuse** when its OD-7 evidence is
  incomplete (today it only reports)? Recommendation: refuse for `character` and `npc` models
  before the first third-party humanoid ships, and keep other families report-only until D10.
- **D-H2 (G9, OD-26).** The source for Finn and future humanoids: commission, in-house, or
  licensed. Then Finn's open questions C1 to C7 in the Finn specification.
- **D-H3 (G1, G3).** Accept the character standard's Proposed section 6 (skin validation), so
  the Asset Engine can turn the manual rig checks into warnings.

## 8. Finn rebuild: what this review means for it

The owner reported on 2026-12-16, through the QA-STAB-01 manager, that Finn is being rebuilt. The
starting point is [FINN_TECHNICAL_SPECIFICATION.md](../FINN_TECHNICAL_SPECIFICATION.md), which is
Proposed (OD-26). It is feature `CHAR-FINN-01`, targeted at v1.1. It was merged as #422
(`f8b2ccf1`); the asset-engine evidence record still says "Open (draft)" because it predates
the merge. **No Finn asset exists in the repository**: no tracked file outside `docs/` mentions
Finn.

The spec's requirements against the code on `5d1653fa`:

| Spec | What it asks | Enforced by code? | Rebuild action |
|---|---|---|---|
| R1 one character, one asset (`npc-finn`) | Django-delivered, no bundled row | Yes, the data chain in section 5 | None. Do not add a manifest or pack row |
| R2 skeleton (D21 section 2) | 60 joints or fewer, 17 semantic joints, `hips` root, +Y up, +Z facing, metres | **No** (G1, G3, G5) | Check by hand with section 4 steps 6 and 7; add the per-asset test in R2's testing strategy |
| R3 clips | Vocabulary names, `Idle` and `Talk` at least, no root motion | Partly: names warn, and a mapped clip must exist | Check loops and root motion by hand |
| R4 state mapping | `animation_map` for role A | Yes: unknown states and missing clips refuse the release | Set `laugh` and `sad` by hand |
| R5 budgets | About 15,000 triangles and 2 MB | Advisory warnings only | Read the upload warnings; agree texture size with the owner (G4) |
| R6 licensing (OD-7) | Full evidence; unverifiable provenance does not ship | **Report-only for models** (G6) | Run `asset_licence_audit --release-evidence` before release; owner decision D-H1 |
| R7, R8 dialogue and accessibility | Authored fallbacks, captions, reduced motion | Out of this review's scope | Per the spec |

**Order for the rebuild:**
1. The owner answers C1 to C7 and the role. For C6, a commissioned or in-house original avoids
   third-party evidence altogether.
2. The model and rig are delivered as WP-A.
3. Intake follows section 4, steps 1 to 14.
4. The intake PR adds the per-asset R2 and R3 test.
5. The NPC release is made, then owner QA.

If the owner picks a creature (C1), the D21 section 7 exception applies. It has its own joint-map
profile, and humanoid clips are never retargeted onto it.
