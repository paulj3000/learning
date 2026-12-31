# Humanoid rig and animation compatibility contract (CAE, all future humanoids)

Owner LAI-09. Status: proposed, written 2026-12-30 from the owner directive of that date and agreed with LAI-10 (runtime). It extends `CAE-CONTRACTS.md` (`cae.v0`, sections 3 to 5 and 16) and `CAE-ANIMATION-VOCABULARY.md`; it does not replace them and changes no code. The rule (ADR-097, decision 4): **every future humanoid character, NPC or player, follows this contract.** A humanoid that does not pass it is not approved or published.

## 1. What "compatible" means

A humanoid is compatible when all of these hold. Each row names what checks it.

| # | Requirement | Checked by |
|---|---|---|
| 1 | Skeleton `LAI-Humanoid-v1`: the 17 D21 semantic joints, each exactly once (`hips spine chest neck head leftUpperArm leftLowerArm leftHand rightUpperArm rightLowerArm rightHand leftUpperLeg leftLowerLeg leftFoot rightUpperLeg rightLowerLeg rightFoot`) | `assets.rig_validation.check_rig` on the model; `characters.rigs.validate_spec` on the spec |
| 2 | One root (`hips`); `spine`, `chest`, `neck`, `head` descend in that order; each arm chain descends from `chest` | `characters.rigs` hierarchy check |
| 3 | A joint map from semantic name to the file's joint name. File joint names are never renamed. A new naming scheme gets a profile in `rig_validation.PROFILES` after inspection | rig spec `joints`; `PROFILES` |
| 4 | Metres, +Y up, faces +Z, right-handed, origin between the feet, armature scale 1, no non-uniform rest scale, no scale keys on joints | `rig_validation` |
| 5 | Height 1.2 to 1.5 m for a player avatar; an NPC records its height per variant | `rig_validation`, spec height range |
| 6 | At most 60 joints, at most 4 weights per vertex, normalised weights, texture side 2048 px or less (advisory) | `rig_validation` |
| 7 | Sockets are the five canonical ids `head back hand_left hand_right feet`, resolved from the joint map; offsets are optional (`spec.socket_offsets`) | `characters.rigs` socket checks |
| 8 | Clips: every channel targets a joint in the rig, and **no clip has root motion** | `rig_validation._check_clip_targets`, `_check_clip_motion` |
| 9 | Licence: the model and its clips are Asset Library versions with a confirmed licence and archived evidence before publication. Only the ADR-098 pinned reference files are excepted, locally | `assets.licences.publish_refusal` |

Non-humanoid rigs (animal, dragon, robot, creature) declare their own joint list; requirements 1 and 2 apply to `humanoid` rigs only (`CAE-CONTRACTS.md` section 3).

## 2. Animation contract

1. **One vocabulary.** The 18 states in `lai/apps/characters/vocabulary.py` are the only source: `idle walk run jump fall land talk wave point celebrate laugh sad think interact sit climb swim pickup`. The NPC list (18 after D4) and the player list (8) are views and must stay subsets whose looping flags and fallbacks equal the CAE table. A test fails on drift. The runtime mirrors the Python file in `game/src/character/vocabulary.ts` and has its own drift test.
2. **Required and optional.** `idle` is required for every rig. Role adds: a player needs `walk` and `jump`; a talkable NPC needs `talk`; a walking NPC needs `walk`. Every other state is optional. A missing state uses the fallback chain, then `idle`, then procedural motion.
3. **Clip names.** A rig version maps each state to a clip name (`spec.clips.names`, default the state name). Clip names belong to the rig version. No new clip names are added by this contract.
4. **Shared library.** A rig may name one shared animation file (`spec.clips.library_ref`, an Asset Library id). Library clips are keyed on the 18 state names and bind to joints by name, which holds because every `LAI-Humanoid-v1` rig has the same 17 required joints. **The model's own clip for a state wins over the library clip for that state.** Approval refuses a rig whose `library_ref` is not published (`clip_library_unpublished`).
5. **No root motion.** Clips are authored in place. Movement belongs to the game's movement controller; the avatar copies its feet and facing.
6. **Retargeting** is only between rigs with the same required joints, which means any two `LAI-Humanoid-v1` rigs. A rig with a different required joint set gets its own clips.
7. **D4 (done in GitHub PR #635, draft until merged; owner said add):** `sit climb swim pickup` are already in the CAE list. D4 adds them to the NPC list (NBDE), and possibly the player list, with the admin clip mapping, rig validation and the NPC runtime subset. It adds no state and no clip name and does not change required or optional. The D4 pull request moved the NPC list and its TypeScript mirror together (the player list is unchanged); until it merges, an NPC cannot select those states. This contract needs no change when D4 merges.

## 3. Process for a new humanoid

1. Check the model and clips with the Asset Library upload (this runs `rig_validation`) and read the warnings.
2. Record provenance and licence in the register (`AVATAR-PROVENANCE-REGISTER.md`) and on the asset version. Nothing is published without a confirmed licence.
3. Create a draft rig version with its joint map, sockets and clip names; run the registry validation; fix errors, not the validator.
4. Approve the rig (it becomes immutable), then build appearances and parts. Publication goes through `characters/publishing.py` only.
5. A fix to an approved rig is a new rig version.

## 4. What this contract does not do

It does not accept Finn, confirm any licence, add a state, or change a gate. Finn must meet it like every other humanoid. Ada and Bo meet it as reference fixtures under ADR-098 and remain regression assets.
