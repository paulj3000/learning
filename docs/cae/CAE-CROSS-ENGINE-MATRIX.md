# CAE cross-engine matrix

Owner LAI-09. Status: draft, written 2026-12-31 and re-checked 2027-01-01 against main dc4c2f21. It lists how CAE touches each other app
or engine, taken from the imports and tests on main. Python imports were found by searching
`lai/apps` for `apps.characters`; frontend areas by searching `react/src` for characters and
appearance. Nothing here was run end to end across engines, and no combined run exists yet (LAI-13 owns
it). Not an acceptance document.

## Direction of dependency

CAE (`apps.characters`) reads from other apps and almost nothing reads from CAE. The Python files
outside `characters/` that import it on main are `avatars/services.py` (the child's avatar answer) and
`npcs/publishing/snapshot.py` (the NPC release snapshot), both behind `LAI_CAE_ENABLED`, and both import
lazily inside the flag branch. For local seeding only, `npcs/cae_looks.py` also imports it (line 22, at
module level; it is used by `seed_npc_cae_looks`). The app is registered in settings
(`config/settings/base.py:64`) and its routes are mounted in `config/urls.py:41`. `cape/contracts.py` mentions CAE in a comment only.

## Matrix

| Engine or app | CAE reads from it | It reads from CAE | Guard or test | Verified how |
|---|---|---|---|---|
| Asset Library (`assets`) | Models, clip files, rig validation, licence gate, resolver | no | Only published, licence-checked assets are served; retiring an asset a published part uses is refused (`characters/dependencies.py`, code `cae_content_in_use`) | imports and code read |
| CAPE (`cape`) | Registry entries and statuses, mirrored by `publishing.py` | no (comment only) | Status vocabulary identical to CAPE's (`test_vocabulary.py`) | code read; test on main |
| Avatars (`avatars`) | Player avatar identities, vocabulary | the avatar answer adds `appearance` only when the flag is on | `test_the_avatar_answer_is_unchanged_when_cae_is_off` (on main); byte-identical tests on main (PR #647) | test on main |
| NPC Manager (NBDE, `npcs`) | The NPC list and variants (`NpcModelVariant.appearance`) | the release snapshot adds `appearance` only when the flag is on and a published appearance exists | `test_flag_off_the_snapshot_is_exactly_what_it_was` (on main); byte-identical on main (PR #647) | test on main |
| Users and child sessions (`users`) | Child ownership and scoping; `child_session` allowlist | no | Deny by default: the allowlist lists `avatar/options/` (read) and `avatar/selection/` (PUT, DELETE) only; `avatar/customization/` is parent-only (`test_child_session_routes.py`, `test_child_session_cae_routes.py`, the isolation sweep) | tests on main |
| Inventory and quests | `characters/unlocks.py` reads owned items and quest progress to decide unlocks; it never grants | no | `test_import_direction.py` fails if `scoring`, `progression`, `inventory` or `quests` import CAE | test on main |
| Scoring and progression | none | none allowed | same test; appearance has no effect on scoring, difficulty or movement (ADR-097) | test on main |
| Game engine and realms (frontend) | n/a | the NPC runtime (`react/src/features/npc-manager/engine`), the animation library and the shared vocabulary mirror (`game/src/character`, `npc-manager/contracts`), the avatar picker (`features/characters`) and the island-map scenes read the served appearance | drift tests between Python and TypeScript vocabularies; the NPC library registers a shared rig file once (PR #609, merged, fixes a concurrent double load) | code read; vitest results are in the PRs, not rerun here |
| Learning and analytics engines (`analytics`, `education`, `ai`, `adventures`) | none found | none found | no import in either direction was found | import search only |
| Living world, seasons (`living_world`, `seasons`) | none found | none found | `season` on CAE rows is a plain field, not a link to the seasons app | import search; field read |
| Next-generation engines (NGE) | none | none | production must not depend on NGE; CAE does not import it | import search only; not tested |

## What to run for a combined check (owner LAI-13 with LAI-14)

1. `characters`, `avatars`, `npcs`, `cape`, `assets`, `users` and `core` tests on one integrated head
   with PostgreSQL, by path first, full suites at integration.
2. Frontend: vitest for `npc-manager`, `characters` and `island-map`, `tsc -b`, and the game package
   typecheck.
3. The real-server acceptance spec with `LAI_E2E_SEED_CAE=1` and the flag on, then once with the flag off.
4. The GPU and tablet procedure (`CAE-GPU-TABLET-QA-PROCEDURE.md`).

## Not verified

Behaviour across engines at runtime with real content, the combined run, the NGE and DS9 engines other
than by import search, and any hosted environment.
