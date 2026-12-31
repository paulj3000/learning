# CAE column for the NPC migration matrix (NBDE-16)

Owner LAI-09 with LAI-12. Status: draft, written 2026-12-31. This adds the **CAE look** column to the
NBDE matrix in `docs/nbde/NBDE-00-migration-matrix.md`; it does not replace it. Owner decision (Trello
card #519, 2026-12-30): prefer the centralized NPC placement architecture wherever practical and
document any justified exception. Owner directive 2026-12-30 (D3): migrate all legacy manifest NPCs,
no permanent exceptions. Nothing here is Owner QA, and nothing is Integration Complete.

What a "CAE look" is: a composed appearance on the shared humanoid rig (`LAI-Humanoid-v1`) attached to
an NPC variant (`NpcModelVariant.appearance`). It applies only to humanoid bodies. Until Finn or other
licensed humanoids exist, the only rig-compatible bodies are Ada and Bo, which are local development,
integration testing and Owner QA only (ADR-098). So a "done" look below is a **local** look and ships
nowhere hosted. The CAE flag stays off by default and the flag-off release is byte-identical (tests in
GitHub PR #609, merged, and draft PR #647).

> **On main:** `lai/apps/npcs/cae_looks.py` and the `seed_npc_cae_looks` command merged with GitHub
> PR #609. They are local only (the command refuses outside local development) and create-only. Still
> open: the flag-off byte-identical tests (draft PR #647), the Welcome Harbor Pip placement
> (LAI-12), and any production-safe humanoid (none exists).

## 1. NPCs on the NPC Manager (placement is already central)

| NPC | Realm | Humanoid body? | CAE look | Where it stands |
|---|---|---|---|---|
| `pirate-pip` | Treasure Cove | yes (Pip variant `classic`) | **Done, local** (Bo + captain hat) | GitHub PR #609 (merged) |
| `keeper-quill` | Storykeeper's Castle | yes (`storykeeper`) | **Done, local** (Ada + red hat) | #609 (merged) |
| `professor-orion` | Storykeeper's Castle | yes (`stand-in`) | **Done, local** (Bo, umber skin) | #609 (merged) |
| `ember-dragon` | Castle / Firepeak | no (a dragon) | **Not applicable now**: keeps its own model | needs the non-humanoid rig decision in section 4 |
| `flint`, `kindle`, `professor-basalt`, `cinder`, `ignis` | Firepeak | not inspected | **Not started** | The seeds create each as DRAFT until its model is uploaded (`seed_npc_firepeak`); the model decides whether it is a humanoid |
| `santa-claus`, `mrs-claus`, `jingle`, `tinker`, `peppermint`, `frosty`, `noel`, `ginger`, `polaris` | North Pole | not inspected | **Not started** | Same: DRAFT until models are uploaded (`seed_npc_north_pole`) |
| `snowball` | North Pole | no (a reindeer calf, by its asset id) | **Not applicable now** | non-humanoid decision |

Rule for the "Not started" rows: do nothing until each model exists and is inspected. A model that
passes `characters.rigs` on `LAI-Humanoid-v1` gets a look recipe in `lai/apps/npcs/cae_looks.py` (one
entry, one small PR). A humanoid that does not pass is not approved (ADR-097 item 4); a model that is
not a humanoid stays on its own model and is recorded as a justified exception here.

## 2. Legacy NPCs not yet on the Manager (placement belongs to LAI-12)

| NPC | Source | Status | Note |
|---|---|---|---|
| Welcome Harbor Pip | `react/.../manifests/welcomeHarbor.ts` (`npcId` and `assetId: 'npc-pip'`, interaction `harbor-say-hello-to-pip`) | **Legacy manifest NPC** | No NPC Manager row for the Harbor. Proposal: a Manager **placement** of the existing `pirate-pip` character at the Harbor (`NpcPlacement` is keyed by Place and 3D Area, so a second placement does not need a second character). Then Pip's CAE look follows from the variant with no CAE change. LAI-12 confirmed (2026-12-31, from `welcomeHarborRegion.ts` line 118 and the manifest) that the Harbor Pip is the same character id, `pirate-pip`, so no new character is needed; how the manifest NPC resolves its dialogue at runtime is not yet confirmed and LAI-12 will check it when doing the placement. LAI-12 owns the placement and the legacy dialogue choice and starts after its scoring item (#212) |
| `bolt` | `islandNpcs.ts` | **Legacy** | Bolt's Workshop. NBDE-16 recorded the seed as blocked on the 2D placement decision, which the owner has now answered (centralized preferred) |
| `harbor-master`, `professor-ticktock` | `clockworkHarborNpcs.ts` | **Legacy** | Same blocker, same answer |
| `pirate-pip`, `keeper-quill`, `professor-orion`, `ember-dragon` | still also in `islandNpcs.ts` | duplicated legacy content | Already on the Manager; the matrix says remove the legacy content after caller migration (NBDE-16 step 6). Not a CAE change |

## 3. Split of work, so edits do not overlap

| Owner | Does |
|---|---|
| LAI-12 | Manager placements and dialogue for Welcome Harbor Pip, Bolt, Harbor Master and Professor Ticktock; removing legacy content after caller migration; the NBDE-16 card |
| LAI-09 | The CAE look recipes in `npcs/cae_looks.py` once an NPC row and a humanoid body exist; this CAE column; the rig and animation contract checks |

LAI-09 does not edit seeds, placements or dialogue; LAI-12 does not edit `cae_looks.py`.

## 4. Justified exceptions and decisions

1. **Non-humanoid NPCs** (Ember, the reindeer calf, and any other creature): a CAE look needs a
   rig. Options: (a) keep their own models and record them here as justified exceptions
   (recommended for the first release: it changes nothing); (b) approve a non-humanoid rig version
   later. This is a rig-registry decision for the owner, not an agent.
2. **Production bodies:** every "Done, local" row above uses Ada or Bo. A hosted environment has no
   CAE bodies until Finn or commissioned humanoids exist, so the flag stays off there.
3. **Count honesty:** 19 NPCs are on the Manager (1 + 3 + 5 + 10 per the NBDE matrix, Ember counted
   with the Castle). Three have a local CAE look. The other humanoid candidates cannot be assessed until
   their models exist.
