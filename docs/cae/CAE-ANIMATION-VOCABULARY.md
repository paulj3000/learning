# CAE animation vocabulary (the one source of truth)

Status: `cae.v0`, provisional. Owner decision 2026-12-20: CAE owns one animation vocabulary; there are no competing sources of truth.

**Where it lives:** `lai/apps/characters/vocabulary.py` (`ANIMATION_STATES`, `LOOPING_STATES`, `FALLBACKS`). Every other list is a view of it and a test fails if a view drifts:

| View | Where | Rule | Pinned by |
|---|---|---|---|
| NPC states, looping, fallbacks | `apps/npcs/vocabulary.py` (`ANIMATION_STATES`, `LOOPING_ANIMATION_STATES`, `ANIMATION_FALLBACKS`) | 18 states after D4 (all of them); fallbacks and looping must equal the CAE table for each state it shares | `characters/tests/test_vocabulary.py` |
| Player `animation_map` states | `apps/avatars/vocabulary.py` (`PLAYER_ANIMATION_STATES`) | 8 states, a subset | `characters/tests/test_vocabulary.py`, `avatars/tests/test_contract_mirror.py` |
| Rig spec clip names | `RigVersion.spec.clips` (`required`, `optional`, `names`) | every state must be in `ANIMATION_STATES`; `idle` is required | `characters/rigs.py` |
| Runtime shared library | `game/src/character` (LAI-10) | mirrors the 18 states with its own test against `characters.vocabulary` | LAI-10's mirror test |

## States (18)

| State | Loops | Fallback chain (then `idle`) | NPC map | Player map | Rig clips |
|---|---|---|---|---|---|
| idle | yes | none (required clip) | yes | yes | yes |
| walk | yes | idle | yes | yes | yes |
| run | yes | walk, idle | yes | yes (reserved) | yes |
| talk | yes | idle | yes | no | yes |
| wave | no | talk, idle | yes | no | yes |
| point | no | wave, talk, idle | yes | no | yes |
| celebrate | no | laugh, wave, jump, idle | yes | yes | yes |
| think | yes | idle | yes | no | yes |
| sad | no | idle | yes | no | yes |
| laugh | no | celebrate, talk, idle | yes | no | yes |
| jump | no | celebrate, idle | yes | yes | yes |
| fall | yes | jump, idle | yes | yes | yes |
| land | no | idle | yes | yes | yes |
| interact | no | point, wave, idle | yes | yes | yes |
| sit | yes | idle | yes | no | yes |
| climb | yes | walk, idle | yes | no | yes |
| swim | yes | walk, idle | yes | no | yes |
| pickup | no | interact, point, idle | yes | no | yes |

`sit climb swim pickup` are new in `cae.v0`. They are served to the runtime only through `rig.clips` on the resolved appearance. Since D4 (GitHub PR #635) an NPC may map them, and `interact`, in its `animation_map`; the NPC list, looping set and fallbacks equal this table and the TypeScript mirror moved with them. The player `animation_map` still does not list `sit climb swim pickup`; extending it is a separate change.

## Mapping from clip names to states

1. A rig spec may name the clip inside the shared animation file per state: `clips.names` (default: the state name). The file is the Asset Library asset `clips.library_ref`.
2. Existing Mixamo NPC clips keep their `animation_map` (state to real clip name) unchanged; `npcs/animation_inspection.py` matches imported take names to states against the NPC list.
3. Default clip names for the player GLB convention stay in `avatars/vocabulary.py` `DEFAULT_CLIPS` (`Idle`, `Walk`, ...).
4. When a rig has no clip for a state, the runtime walks the fallback chain above, then `idle`. A clip set is compatible when every channel targets a joint in the rig and no clip has root motion (`CAE-CONTRACTS.md` section 4).

## Changing it

Add a state in `characters/vocabulary.py` only (with its loop flag and fallback chain); the tests then fail for each view that must move, which is the checklist. Never add a state to a view first.
