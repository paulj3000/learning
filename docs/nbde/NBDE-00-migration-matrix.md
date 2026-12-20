# NBDE-16: NPC Migration Matrix

**Ticket:** NBDE-16
**Agent:** AWS-02
**Date:** 2026-12-17
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`

This matrix records the migration status of every NPC from legacy implementations to the
centralized NPC Manager (NBDE). Legacy source is `react/src/features/npc/` and direct
`catalog.NpcDefinition` ad-hoc implementations.

---

## Migration status legend

| Status | Meaning |
|---|---|
| **On Manager** | Character and dialogue defined in `lai/apps/npcs/`; served by NPC Manager runtime |
| **Legacy** | Character defined only in legacy `features/npc/` module; needs migration |
| **Partial** | Manager record exists but legacy module still active for some callers |
| **Pending** | Realm not yet audited for NPC content |
| **Blocked** | Migration blocked by a dependency (see column) |

---

## Character migration matrix

| NPC ID | Display Name | Realm | Location | Existing Behavior | Existing Dialogue | Quest Dependencies | Manager Record | Frontend Caller | Test Coverage | Migration Status | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `pirate-pip` | Pirate Pip | Treasure Rush | Treasure Cove | stationary (anchored) | pip_content.py authored trees; quest intro, guidance, completion | pip-missing-treasure | Yes (seed_npc_pip) | npc-manager | test_treasure_pip_seed, test_pip_pirate_* | On Manager | — |
| `keeper-quill` | Keeper Quill | Storykeeper's Castle | Castle | storyteller authored | quill_content.py authored trees; story triggers | Castle quests | Yes (seed_npc_quill) | npc-manager | test_castle_quill_seed | On Manager | — |
| `professor-orion` | Professor Orion | Storykeeper's Castle | Castle | stationary | orion_content.py authored trees; teaching dialogue | Castle quests | Yes (seed_npc_orion) | npc-manager | test_castle_orion_seed | On Manager | — |
| `ember-dragon` | Ember | Storykeeper's Castle / Firepeak | Castle / Firepeak | stationary / scripted | ember_content.py and castle_flavour.py | Castle and Firepeak quests | Yes (seed_npc_ember) | npc-manager | test_castle_ember_seed | On Manager | — |
| `flint` | Flint | Firepeak | Firepeak | patrol/guide | firepeak_content.py | Firepeak quests | Yes (seed_npc_firepeak) | npc-manager | test_firepeak_npcs_seed | On Manager | — |
| `kindle` | Kindle | Firepeak | Firepeak | stationary | firepeak_content.py | Firepeak quests | Yes | npc-manager | test_firepeak_npcs_seed | On Manager | — |
| `professor-basalt` | Professor Basalt | Firepeak | Firepeak | stationary | firepeak_content.py | Firepeak quests | Yes | npc-manager | test_firepeak_npcs_seed | On Manager | — |
| `cinder` | Cinder | Firepeak | Firepeak | wander | firepeak_content.py | Firepeak quests | Yes | npc-manager | test_firepeak_npcs_seed | On Manager | — |
| `ignis` | Ignis | Firepeak | Firepeak | reactive | firepeak_content.py | Firepeak quests | Yes | npc-manager | test_firepeak_npcs_seed | On Manager | — |
| `santa-claus` | Santa Claus | North Pole | North Pole Village | stationary/scripted | north_pole_content.py | NP quests (np-q01..q09) | Yes (seed_npc_north_pole) | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `mrs-claus` | Mrs Claus | North Pole | North Pole Village | stationary | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `jingle` | Jingle | North Pole | North Pole Village | wander | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `tinker` | Tinker | North Pole | North Pole Village | patrol | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `peppermint` | Peppermint | North Pole | North Pole Village | wander | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `frosty` | Frosty | North Pole | North Pole Village | wander | north_pole_content.py | — | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `noel` | Noel | North Pole | North Pole Village | stationary | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `ginger` | Ginger | North Pole | North Pole Village | wander | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `polaris` | Polaris | North Pole | North Pole Village | guide | north_pole_content.py | NP quests | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| `snowball` | Snowball | North Pole | North Pole Village | wander | north_pole_content.py | — | Yes | npc-manager | test_north_pole_npcs_seed | On Manager | — |
| Island map NPCs | Various | Welcome Harbor / Island Map | Various | legacy (islandNpcs.ts) | Authored in islandNpcs.ts | None known | Needs audit | features/npc/ | islandNpcs.test.ts | **Legacy** | Requires realm audit |
| Clockwork Harbor NPCs | Unknown | Clockwork Harbor | Unknown | legacy (clockworkHarborNpcs.ts) | Authored in clockworkHarborNpcs.ts | Unknown | Needs audit | features/npc/ | None found | **Legacy** | Requires realm audit |
| Finn | Planned human guide | TBD | TBD | stationary/guide | Planned | Planned | No | — | — | **Pending** | Asset not yet released |
| Chatty the Parrot | Companion | All realms | Companion UI | Companion logic | Companion dialogue | — | Needs audit | features/companion/ | — | **Pending** | Companion feature owns this |

---

## Realm migration summary

| Realm | NPC Count | On Manager | Legacy | Pending | Notes |
|---|---|---|---|---|---|
| Treasure Rush / Pirate Builder Bay | 1 | 1 | 0 | 0 | Pip fully migrated |
| Storykeeper's Castle | 3 | 3 | 0 | 0 | Quill, Orion, Ember |
| Firepeak | 5 | 5 | 0 | 0 | Flint, Kindle, Basalt, Cinder, Ignis |
| North Pole | 10 | 10 | 0 | 0 | Full roster |
| Welcome Harbor / Island Map | Unknown | 0 | Unknown | Unknown | islandNpcs.ts audit needed |
| Clockwork Harbor | Unknown | 0 | Unknown | Unknown | clockworkHarborNpcs.ts audit needed |
| Dragon's Sanctuary | Unknown | 0 | 0 | Unknown | No NPC content found at baseline |
| Explorer Cove | Unknown | 0 | 0 | Unknown | No NPC content found at baseline |
| Bolt's Workshop | Unknown | 0 | 0 | Unknown | No NPC content found at baseline |
| Creature Care Cove | Unknown | 0 | 0 | Unknown | No NPC content found at baseline |
| Wonderwild Forest | Unknown | 0 | 0 | Unknown | No NPC content found at baseline |

---

## Legacy module migration plan

`react/src/features/npc/` contains:
- `dialogue.ts` — dialogue traversal (pre-NPC-Manager algorithm)
- `api.ts` — `children/<id>/npc-memory/` endpoints
- `conditions.ts` — condition evaluator
- `content/islandNpcs.ts` — island-map NPC definitions
- `content/clockworkHarborNpcs.ts` — Clockwork Harbor NPC definitions

**Migration steps for each NPC in the legacy module:**
1. Create `NpcCharacter`, `NpcModelVariant`, `NpcDialogue`, and seed data in `lai/apps/npcs/`.
2. Create a management command `seed_npc_<realm>` following the existing pattern.
3. Update the React caller to use `npc-manager/` APIs instead of `features/npc/` APIs.
4. Add or update tests.
5. Verify no regression in the realm.
6. Remove the legacy content from `features/npc/content/`.

The legacy `features/npc/` module is **retired** when all callers are migrated and no content
files remain in `content/`. The core files (`dialogue.ts`, `api.ts`, `conditions.ts`) are
removed last after all callers have switched to `npc-manager/`.

**Migration is authorized realm-by-realm** without material character redesign. Character
personality and dialogue are preserved. Approval is required only for destructive data migrations
or character personality changes.

---

## Blocking dependencies

| Blocker | Affects | Resolution |
|---|---|---|
| Island map realm audit | islandNpcs.ts migration | Realm audit ticket required |
| Clockwork Harbor realm audit | clockworkHarborNpcs.ts migration | Realm audit ticket required |
| Finn asset release | Finn NPC | Owner authorization of asset |
| Chatty companion | Companion dialogue | Companion feature owns; NBDE provides hooks |
