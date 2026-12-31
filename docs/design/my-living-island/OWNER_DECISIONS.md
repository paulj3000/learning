# My Living Island: decisions for the owner (MLI-01)

- **Status:** Proposed. Nothing here is decided. Each row is an option set with a recommendation; only the owner decides.
- **Owner:** Project owner (author: LAI-10)
- **Baseline:** `origin/main` 722e48f1. Reasoning and citations: [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md).

| ID | Decision | Options | Recommendation | Consequence of the recommendation |
|---|---|---|---|---|
| D1 | Which existing adventure is the Phase 1 source | (a) Pip's Missing Treasure only; (b) also Pirate's Leap and stage chests; (c) another adventure | (a). It has one clean pair, `WorldChange(pirate-builder-bay, TREASURE_COVE_QUEST_COMPLETE)` plus `QuestProgress` COMPLETED | Pirate's Leap has no completion key; (b) would need new content work. Age-band availability of the quest is UNVERIFIED and is tested in MLI-04 |
| D2 | Does the island ever write `WorldChange` | (a) Never; (b) write a new island key on build | (a) | No second ledger and no forgeable key; "built" is derived plus one preference row |
| D3 | Where definitions live | (a) New status-guarded admin tables with a code seed (as `AppearanceDefinition`); (b) `ContentRevision` versioning; (c) code constants only | (a) | Admin edits, no new publishing engine; rollback and session pinning only if (b) is chosen later |
| D4 | Reset semantics | (a) Set variant to default, keep the row; (b) delete the row | (a) | Earned status survives reset by construction; a row means the child confirmed a choice |
| D5 | Lighthouse asset source | (a) Commission or source a CC0/licensed GLB, owner confirms provenance; (b) procedural kit lighthouse with three colourways (Clockwork-style); (c) wait | (a) for release, (b) allowed for local QA only if you confirm the generated-kit provenance | No agent confirms a licence; no ADR-098 or quarantined asset can carry it; Phase 1 cannot show a real lighthouse without this |
| D6 | Erasure tombstone (hashed set retained) | Existing open owner and legal question | Decide before MLI-03 | Eligibility is derived on every read, so the island keeps no copy and follows whichever rule applies to the source rows |
| D7 | Navigation entry | (a) Flag-gated link in `IslandExplorer`; (b) a `DESTINATIONS` row | (a) | World graph, standard-exit and parity tests stay unchanged with the flag off |
| D8 | Release-candidate scope | (a) Lighthouse only (MLI-07); (b) also the MLI-09 demonstrations (target three overall) | (a). Spec 14: Phase 1 gate is one real demonstration; the other four sites are definitions only | MLI-09 and later stay unauthorized; the mid-February release is not displaced |
| D9 | Backfill | (a) None, evaluate at read time; (b) a data migration | (a) | Existing children see the lighthouse ready on first visit; a deployed data change stays a separate decision |
| D10 | ADR | Reserve the next free ADR number in the main registry (registry-only change, owner merges), then write the ADR | Approve the reservation | I have not reserved or created any number. ADR-091 to 099 are Proposed; the design depends on none of them to function |
| D11 | Lighting | (a) Fixed daytime in Phase 1; (b) wait for LWE adoption | (a) | LWE is added later with one binding line behind its own flag |
| D12 | May a child session change cosmetics | (a) Yes, if a parent allows it; (b) parent only | (a), as its own decision (D15) | Needs the switch decided in D15 |
| D13 | Snapshot transport | (a) Dedicated `island/` endpoint; (b) extend the region-play payload | (a) | Keeps region-play and Treasure Cove untouched |
| D14 | Hosted environments | Local QA only | Local QA only | No deploy, no AWS, no purchase, no flag activation without separate authorization |

Spec items answered by the owner's file (no longer inferred): the 17 Phase 1 criteria (spec 14) and MLI-QA01 to 12 (spec 14.1).
| D15 | Parent switch for child cosmetic changes | (a) New island-specific switch; (b) reuse the CAE `customization.child_may_change` meaning | (a) | One new parent-controlled setting (model field, parent route outside the child allowlist, tests), kept apart from CAE |
