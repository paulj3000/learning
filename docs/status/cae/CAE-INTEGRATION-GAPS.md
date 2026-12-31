# CAE: what blocks Integration Complete (precise list)

Owner LAI-09. Written 2026-12-31 against main `2e096f48` plus the open draft PRs named below.
This is a status list, not a claim. CAE is **Development Complete for its P0 scope only**. It is not
Integration Complete, not Owner QA Passed, not Authorized for Main Merge and not Production Ready.
Those gates stay separate (`docs/engineering/definition-of-done.md`). Nothing here is Owner QA or
Finn acceptance.

## 1. Merged on main (checked with gh on 2026-12-31)

GitHub PRs #597 (CAE into main), #599 (seed step), #600 (ADR-097 text, Proposed), #601 (avatar
provenance register), #602 (rig and animation compatibility contract), #608 (child customisation
backend, per-child switch, default off), #610 (avatar UI for the switch and picker), #580 (Ada and
Bo provenance record). `LAI_CAE_ENABLED` is off by default.

## 2. Open draft PRs that must merge first

Merged since this list began: #609 (CAE-04 NPC looks for Pirate Pip, Keeper Quill and Professor Orion, local only, and the shared-rig single load fix; main `4e3906e1`). (each: LAI-14 review of the exact head, 3 green CI, the owner's "Merge N")

| GitHub PR | What | Head when listed |
|---|---|---|
| #630 | CAE-09: admin swap-back action (`revert_to`); LAI-14 approved `7ec93588` conditional on CI | `7ec93588` |
| #635 | D4: NPC list gains `interact sit climb swim pickup`, with the TypeScript mirror | `4afea657` |
| #647 | CAE-12: flag-off regression tests (byte-identical when off) | `6d4707a8` |
| #640 | Real-GPU and tablet QA procedure (docs) | `b6d21320` |
| #645 | Avatar sourcing brief (docs) | `dfd79bb3` |
| #646 | ADR-097 and ADR-098 owner-package entries (docs, Proposed) | `45f94b3f` |
| #576 (LAI-14) | Consolidated CAE Owner QA acceptance criteria (docs) | `8a6f4946` |

## 3. Blockers to Integration Complete, by owner

### Engineering, mine (LAI-09)
1. **Welcome Harbor Pip** has no NPC Manager row, so it cannot get a CAE look. Needs the NPC
   placement / NBDE-16 work (Trello card #519, LAI-12), then a one-line recipe in
   `npcs/cae_looks.py`. D3 says there are no permanent exceptions.
2. **The legacy NPC migration matrix** (Trello #519, NBDE-16) is not finished: only three NPCs have
   a CAE look. Every other legacy manifest NPC, collectible and prop needs a row in the matrix saying
   migrated, or a justified exception. I have not produced the full matrix yet.
3. **CAE-13 docs still missing:** artist onboarding and the Blender/GLB export guide, an admin guide,
   the API contracts page, the migration and cross-engine matrices, known limitations.
4. **Seasonal configuration** has only the `season` field; there is no UI beyond it (CAE-09 gap).
5. **Player vocabulary list** does not include `sit climb swim pickup`; D4 moved the NPC list only.
   Extend it only if the owner wants players to use them.
6. **Optional hardening:** a database-level guard on `CaeStatusEvent` (follow-up on card CAE-12).
7. **Option B** (CAPE `ContentRevision`, Trello card #585) is deferred by decision; not required for
   P0.

### Verification still owed (not engineering gaps in the code)
8. **No real-GPU, tablet or browser evidence exists.** All render measurements are SwiftShader. The
   procedure is #640; someone with a real GPU and a tablet must run it.
9. **Flag-off acceptance and the acceptance suites** (npc-2/3/4, the real-server spec) have not been
   run on the current heads. LAI-13 runs the combined NGE M0 to M3 and frontend suites.
10. **Cross-engine checks with LAI-13/LAI-14** (scoring and progression do not import CAE, which a
    test pins; existing NPC, dialogue, realm, movement and adventure behaviour unchanged with the
    flag off) need a combined run on one integrated head.
11. **ADR-097 and ADR-098 are Proposed.** Only the owner accepts them.

### Content and rights (owner decisions)
12. **No production-safe humanoid body exists.** Ada and Bo are limited-use reference bodies for
    development, integration testing and Owner QA only, local only (ADR-098); `licenceStatus` stays
    `unconfirmed`. Finn is not delivered and not accepted. So CAE cannot be turned on in any hosted
    or production environment, and the product must run with the flag off there until real, licensed
    bodies exist.
13. **The six player avatars** (FOX, OWL, OTTER, DRAGON, ROBOT, MERMAID) have no model. The sourcing
    brief (#645) recommends commissioning originals; the owner decides the budget, the rig approach
    and the artist. No CC0 source was verified for any of the six.

## 4. What "CAE Integration Complete" could honestly mean for P0

If the owner keeps CAE off in production for the first release (recommended, because of item 12), the
P0 integration bar is: items 1 to 2 resolved or recorded as justified exceptions, the open PRs above
merged with green CI, items 8 to 10 run once on one integrated head, and nothing in the flag-off
build changed (#647). Owner QA of the flag-on experience stays a separate gate for the owner. This
paragraph is a proposal for the manager and owner, not a decision.

## 5. Owner decisions needed (with a recommendation each)

1. Keep CAE off in production for the first release. Recommended: yes.
2. Commission the six avatars and the production humanoid, with the budget in #645. Recommended: yes,
   after real quotes.
3. Accept ADR-097 and ADR-098 (Proposed). Recommended: accept as written.
4. Whether players should use `sit climb swim pickup`. Recommended: not for the first release.
