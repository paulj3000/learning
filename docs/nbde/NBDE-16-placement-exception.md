# NBDE-16: centralized NPC placement, and the documented exception

Status: **Proposal for the owner.** Nothing here is accepted. Owner direction on card #519
(2026-12-31): prefer the centralized NPC placement architecture wherever practical, and document any
justified exception. Written by LAI-12; the manager approved phase 1 only.

## What is centralized (phase 1, PR with the three seed commands)

Bolt (Bolt's Workshop), the Harbor Master and Professor Ticktock (Clockwork Harbor) now have
Django NPC Manager rows (character, variant, behaviour, **Place-level** placement, dialogue) from
`seed_npc_bolt`, `seed_npc_harbor_master` and `seed_npc_ticktock`. They carry the client catalog
lines word for word and the bundled manifests' spots. They are seeded **DRAFT**, and a release
carries only READY characters, so nothing reaches a child and no region changes behaviour.

Welcome Harbor Pip stays a manifest NPC with the same character id `pirate-pip`. The Welcome Harbor
manifest keeps `NPC_ID = 'pirate-pip'` (`welcomeHarborRegion.ts`), so the character and dialogue are
already centralized (`seed_npc_pip`); only the second placement of that character at Welcome Harbor
is not authored.

## A correction to my first scoping message

I said centralizing the two Clockwork Harbor NPCs and Pip's second placement needs new
`WorldRegion` rows. That was wrong. An `NpcPlacement` is Place-level when `region` is null
(`castle_seed.py`, used by Orion and Ember), and `places/<slug>/npcs/` serves it; the client NPC
manager already has a place scope (`npcDialogueApi.ts:48-49`). The Locations `welcome-harbor` and
`clockwork-harbor` exist in the content export. So **no new WorldRegion is needed to hold the
placements**, and phase 1 stores them without one.

## What stays manifest-bound, and why

1. **Where the NPC stands and how the scene draws it** stays in the TypeScript manifest
   (`clockworkHarborRegion.ts` `NPC_SPOTS`, `boltsWorkshopRegion.ts` `BOLT`, `welcomeHarborRegion.ts`
   `NPC_SPOT`). CLAUDE.md section 20 and `docs/engineering/architecture-rules.md` keep spatial
   layout in the manifests until LAI-0805's ADR. The Django row repeats the spot only so staff can
   see it; a test keeps the two equal.
2. **Which dialogue runs.** These three realms still resolve dialogue and quest offers from the
   client catalog (`islandNpcs.ts`, `clockworkHarborNpcs.ts`) through `NpcConversation.tsx`. Nothing
   reads the Django rows for them.
3. **Quest offers, memory flags, relationship points.** The legacy path owns them. The Django
   dialogues only end or move on; moving offers across needs the `OFFER_QUEST` quest rows to
   exist and an owner check of the behaviour.

## The alternative (phases 2 and 3, not approved)

| | Phase 2: client reads the Django Place route in these realms | Phase 3: delete the legacy content |
|---|---|---|
| What changes | `NpcConversation` and the manifests resolve dialogue from `places/<slug>/npcs/`, behind a flag that defaults off | `islandNpcs.ts` and `clockworkHarborNpcs.ts` lose these NPCs |
| Needs first | owner promotes the three characters to READY and a release is published; quest offer parity decided | phase 2 proven in Owner QA and a rollback path |
| Risk | a conversation could differ from today (conditions map from memory flags to server state: `lighthouseLit` is set when the quest `light-the-harbor` completes, so phase 1 uses `QUEST_STATUS light-the-harbor COMPLETED`; the quest's earlier `CLOCKWORK_LIGHTHOUSE_FIXED` world change comes before completion and is not the same moment); a published release is global and carries every READY character | irreversible content loss if phase 2 is wrong |
| Cost | one frontend PR plus tests per realm, an Owner QA row each | small once phase 2 holds |
| Rule touched | none of section 20 (layout is not moved); it is a runtime behaviour change, so it needs the owner | the same |

## Recommendation

Keep phase 1 and take the **documented exception** for the 2D and TypeScript-manifest realms until
the owner schedules phase 2: placements and lines are centralized and reviewable in Django, the
manifest keeps position and rendering, and the legacy catalog keeps serving. Revisit when LAI-0805's
ADR is decided or when the owner wants the Django rows to go live. Phase 2 should be its own flagged
PR per realm, never combined with a backend domain change.

## Owner choices

1. **Exception now (recommended):** accept phase 1 plus this exception; promote nothing yet.
2. **Phase 2 for Clockwork Harbor and Bolt's Workshop:** a flagged client PR each, after promotion
   and a published release.
3. **Phase 2 and 3 for all, including Welcome Harbor Pip's second placement:** the largest change;
   needs Owner QA per realm and LAI-09's look recipe.

Not decided here, and not done: promotion to READY, publishing a release, any flag, and any change
to a manifest or to the legacy content.

Checked by reading code (not run): `npcDialogueApi.ts:48-49` builds `regions/<id>/npcs/` for an area scope and `places/<slug>/npcs/` for a place scope; `clockworkHarborQuests.ts:98-106` sets `lighthouseLit` on completion of `light-the-harbor`, whose last objective is the `CLOCKWORK_LIGHTHOUSE_FIXED` world change.
