# Gameplay-first realm redesign: roadmap and cross-agent dependencies

- **Status:** Coordination record (LAI 05, integration). Not a design and not an approval. It
  records order, gates, ownership and shared dependencies. Each realm's own design documents stay
  canonical for that realm.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01 against `main` `d17b530f` (CI green)
- **Related tickets:** GitHub #133 (TR2 epic), #134, #135 (closed), #136, #137, #128, #112;
  Trello #285 and TR2-00 to TR2-09 (#286 to #295); LAI-2202 Pirate Builder Bay (#162)
- **Canonical sources:** [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md),
  [TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md](TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md),
  [TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md),
  [PIRATE_BUILDER_BAY_REDESIGN.md](PIRATE_BUILDER_BAY_REDESIGN.md),
  [docs/engineering/definition-of-done.md](engineering/definition-of-done.md)

## 1. Priorities (owner, 2026-11-29 and 2026-11-30)

| Priority | Workstream | Lead | What is authorized now |
|---|---|---|---|
| 1 | Treasure Rush 2.0, Crocodile Creek vertical slice (#136) | LAI 01, with LAI 04, LAI 06, LAI 07; integration LAI 05 | Implementation on feature branches, and integration on `integration/tr2-crocodile-creek-completion`. No merge or deploy without the owner |
| 1 (after #128) | #112 puzzle-kind scenes, then LAI-2202 Pirate Builder Bay | LAI 01 | #112 after the creek; Pirate Builder Bay is design only (#162) |
| 2 | Storykeeper Castle 2.0 | LAI 02 | Design, audit, schematics, educational, engine-dependency and asset planning only |
| 2 | North Pole 2.0 and Firepeak 2.0 | LAI 03 | Owner decision 2026-12-01 (recorded on #168 and #179): the stories, slices, new characters, new objectives and stand-in models are approved. Both slices may be built now, before Creek acceptance, on capabilities already on `main`, on separate branches as draft PRs, with no merge. This supersedes FP2-O9 |

Rules that follow from the priorities:
- **Crocodile Creek comes first.** Priority 2 design work must not take LAI 04, LAI 06 or LAI 07
  away from creek work. A Priority 2 question to them is answered after their creek items, unless
  the answer is already in a document.
- **Major Priority 2 runtime work waits** for owner approval of that realm's design and for owner
  acceptance of Crocodile Creek. Unit tests passing on the creek do not open later Treasure Rush
  chapters or Priority 2 implementation.
- **The owner's MVP QA baseline is pinned.** Redesign branches never change `main` behaviour for
  the shipped realms (Treasure Cove, Storykeeper Castle, Firepeak, North Pole, Fossil Ridge Camp,
  Welcome Harbor). New behaviour is opt-in per Area, as for the TR2 engine items.

## 2. Gates: design and implementation are separate

Each realm passes these gates in order. A later gate never implies an earlier one.

| Gate | Evidence | Who decides |
|---|---|---|
| D1 Design complete | Design documents, audit, schematics, learning plan, engine and asset dependency lists, in a docs PR | Agent: Development Complete for the design ticket |
| D2 Design approved | Owner decision recorded on the GitHub issue and the Trello card | Owner |
| I1 Development Complete | Code merged to a feature branch, tests by path, completion report, status file in `docs/status/` | Agent |
| I2 Integration Complete | Integrated on an integration branch with the full gates (Django on PostgreSQL, Vitest, typecheck, lint, build, browser acceptance) | LAI 05 |
| I3 Merged | The owner authorizes the merge | Owner |
| A1 Owner accepted | The owner's playtest (for Treasure Rush: `TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md`) | Owner only; never recorded by an agent |

Trello follows the same split: a design card reaching Development Complete is not an
implementation card, and merged code does not mean the assets are live on a shared environment.

## 3. Priority 1: Crocodile Creek dependency and ownership matrix

State on `main` `d17b530f`. "Merged" means on `main`; nothing here is owner-accepted.

| Item | Owner | State | Consumer, and what it unblocks |
|---|---|---|---|
| ER-01 target commits (land, bounce, bump) | LAI 04 | Merged (#144) | Creek stones by landing (#161, merged) |
| ER-01 head bump on the engine bridge | LAI 04 | **PR #164 open** | L3 grotto bells by head bump (LAI 01, next increment) |
| ER-02 breakables | LAI 04 | Merged (#140) | Crates and the secret tunnel (not placed in the creek yet) |
| ER-03 rolling movers, ADR-078 | LAI 04 | Merged (#156); ADR-078 Proposed | Rolling logs (not placed yet) |
| ER-04 zone abilities | LAI 04 | Merged (#152) | The Bouncing Coconut (not placed yet) |
| ER-05 jump cut | LAI 04 | Merged (#143) | Opt-in feel |
| ER-06 `platformingBySetting` | LAI 04 | Merged (#157) | **Gap on `main`:** the host does not pass the child's setting; fixed by #183 |
| ER-07 instanced pickups | LAI 04 | Merged (#154) | Doubloons in the creek (20 spots are data only) |
| ER-08 camera recentre | LAI 04 | Merged (#158) | Needs owner QA of the feel |
| ER-09 water entry, nearest recovery | LAI 04 | Merged (#153) | Creek water recovery |
| Gameplay submissions, `commitMethod` (ADR-076, `game_sessions 0009`) | LAI 06 | Merged (#145) | Landing answers |
| Per-child platforming setting (ADR-077, `game_sessions 0010`) | LAI 06 | Merged (#150) | ER-06 host wiring |
| Doubloons, Phase 3 rule, O-8 single award | LAI 06 | Merged (#149) | Creek doubloons and the chest |
| Creek increment 1: Place, Area, three puzzles, chest | LAI 01 | Merged (#147) | Everything below |
| Creek layout v2: stones answer by landing (#128) | LAI 01 | Merged (#161) | Owner playtest of #128 |
| Creek increment 3 (layout v3): pads by bounce, bells by bump | LAI 01 | **PR #166 open** | Bells need #164 |
| Creek increment 4: 20 doubloons (`cc-doubloon-01` to `-20`), "Doubloons: N of 20", `scene.platformingBySetting` | LAI 01 | **PR #184 open**, stacked on #166 | Needs #181 (touch pickups) and #183 (ER-06) |
| Creek v5: visible gates and rock faces on solid walls (previously invisible colliders), the secret tunnel and hidden cavern | LAI 01 | **PR #190 open**, stacked on #184 | Fixes a likely playtest defect (invisible walls) |
| Creek v6: crates (C1 to C4, C4 seals the tunnel), the Bouncing Coconut and the high nest, the rolling-log lane | LAI 01 | **PR #191 open**, stacked on #190 | Needs #185 and #167. Follow-ups: the Coconut stand-in hides on pickup only after #181; logs are not yet off for Relaxed (LAI 04) |
| ER-02 and ER-03 on the bridge: crate and roller views, the crate action route | LAI 04 | **PR #185 open** | Creek v6 (crates, the Coconut, the log lane) |
| Relay of live landing, bounce and recovery into the bridge; ER-04 on the live controller | LAI 04 | **PR #167 open** | Fixes a defect on `main`: a straight-down landing on a stone does not commit (GitHub #128) |
| Bridge forwards gameplay presentation events (doubloon pickup, breakable, roller, ability, water entry); fixes `RollerEnded` with `restSeconds` 0 in `game/` | LAI 04 | **PR #181 open** | Doubloons in increment 4; sounds and feedback for crates, logs, water |
| ER-06 host wiring: `bootstrap.platforming.setting` reaches the engine | LAI 04 | **PR #183 open** | Closes the ER-06 gap |
| TR2-07 props and cues (declarations, licences) | LAI 07 | Merged (#163); files published locally only | Shared-environment import, upload and release need the owner |
| TR2-07 second batch: creek asset readiness record, refits, 3 P1 props, `import_sound_pack` (23 CC0 sounds), 8 optional cue ids | LAI 07 | **Draft PR #178** (code and docs, no binaries, no migration) | LAI 01 adds the asset ids in increment 4 after it merges; shared publication needs the owner (readiness record section 9) |
| Cove-to-creek trail portal (cove layout v11) | LAI 01 | **Owner decision pending** | Entering the creek from Treasure Cove |
| Pip at the trailhead | LAI 01 with the NPC owner | Draft in `docs/regions/crocodile-creek.md` | Story point |
| Creek learning validation and completion matrix (`docs/scoring/TR2_CROCODILE_CREEK_LEARNING_MATRIX.md`) | LAI 06 | **PR #186 open** (tests and docs only) | Evidence for the learning gate |
| UI for the parent's platforming control and the child's per-visit easier choice (O-3) | **Unassigned** | **GitHub #187**, no code | Without it, Relaxed and Challenge can't be chosen in the playtest |
| Creek exit link goes to the harbor, not the cove (GitHub #194) | LAI 01 | **PR #195**, in the candidate; browser-verified | Treasure Cove's own exit unchanged (tested) |
| "Not quite" lost when a child reopens the same wrong option | LAI 01 | **PR #196**, in the candidate | **Also changes Treasure Cove** (`cove-treasure-map`, `cove-supply-dock`): the feedback is kept. Cove tests added (6 cases fail on `main`, pass with the fix) |
| Doubloon count covers the desktop camera View button (GitHub #197) | LAI 01 | Fixed on #184 `76125a97`, in the candidate; browser-verified | Found by the browser run |
| Acceptance specs failing on `main`: realm-explorer wording, treasure-rush pedestal step (GitHub #198) | **Unassigned** | Open | Owner MVP QA, not TR2: identical on `main` and the candidate |
| Browser acceptance for the creek | LAI 05 | **Candidate `integration/tr2-creek-assembly` @ `a35775c6` (Creek v7): 33 passed, 4 fixme, 0 failed** (desktop and tablet) | Evidence in `docs/status/2026-11-30-tr2-09-crocodile-creek-candidate.md` on that branch; owner play-through still needed |

### Integration order for the candidate

1. Shared engine and contracts: #164, #167, #181, #183, then #185 (LAI 04's order; independent, with adjacent edits in `engineBridge.ts` and `bridgeHost.ts`). #181 also changes `game/` and the public event list, so the full engine and region suites run after it.
2. Learning, scoring and progression: #186, LAI 06's creek validation (tests and docs only).
3. Asset Library declarations and runtime mappings: #178 (LAI 07).
4. Crocodile Creek consumer gameplay: #166 (increment 3), #184 (increment 4, doubloons; stacked on #166), #190 (v5, cavern; stacked on #184), #191 (v6, crates, Coconut, log lane; stacked on #190), the creek audio wiring on #178, the asset ids and the checkpoint flags.
5. Integration fixes and regression tests: browser acceptance, the e2e seed of the creek.

The order follows the code dependencies: increment 3's bells need #164 first.

### Hotspots to watch (more than one agent edits these)

| File or area | Who edits it | Rule |
|---|---|---|
| `react/src/features/island-map/three/runtime/createLocationEngine.ts`, `extensionRegistry.ts` | LAI 04 (#164); test-probe wiring (LAI 05) | LAI 04's change lands first; others rebase |
| `react/src/features/game-engine/bridge/*` | LAI 04 | LAI 04 only; consumers ask for interfaces |
| `lai/apps/regions/crocodile_creek_*`, `crocodile_creek_scene.json` | LAI 01 | LAI 01 only; the snapshot is regenerated, never hand-merged |
| `lai/apps/regions/treasure_cove_layout.py` | LAI 01 | Owner-accepted file: a version bump needs owner clearance |
| `lai/apps/game_sessions/migrations/` | LAI 06 | One migration chain; check the latest number on `main` before adding one |
| `lai/apps/progression/client_changes.py` `FORBIDDEN_FRAGMENTS` | LAI 06, LAI 08 (#119) | Whichever of TR2-06 and #119 lands second adds `gameplay-settings/` |
| `lai/apps/audio/treasure_rush_cues.py` | LAI 07 (#178); LAI 01 (increment 4 creek audio wiring) | #178 lands first; LAI 01 adds the creek `REGION_AUDIO` entry after it |
| `react/src/features/region-play/regionManifest.ts` | LAI 04 (#183); LAI 01 (#184) | #183 first; #184 resolves on top |
| `tests/e2e/django_server.py` | LAI 05 | Seeding for browser tests |

## 4. Priority 2: cross-realm dependency matrix

On 2026-11-30 all three Priority 2 designs are in review: North Pole 2.0 (#170), Storykeeper
Castle 2.0 (#177) and Firepeak 2.0 (#182). None is approved. Each realm
fills in its row in its own design, and LAI 05 reconciles it here.

| Realm | Lead | Design doc (to come) | Engine needs | Learning needs | Asset needs | Gate state |
|---|---|---|---|---|---|---|
| Storykeeper Castle 2.0 | LAI 02 | `docs/STORYKEEPER_CASTLE_2_*.md` (8 documents), draft docs-only PR #177; GitHub #171 (epic) to #176; Trello #316, #317 to #327 (SC-R13-00 to -10) | Slice uses only merged ER-01, ER-02, ER-04 to ER-09; later ER-10, ER-11, ER-14, ER-16. Candidates CR-1 to CR-8 (#174): CR-1 bookshelves likely folds into ER-11; CR-4 glyph faces is puzzle-layer work, not engine; CR-5 wing door reuses the creek trail-portal pattern | Six proposed new skills (#175, LAI 06); no new kind or grader; ADR-076 reused; Lost Letters under the doubloon rules | `sc2-*` props and hub cues (#176) | D1 in review (#177) |
| North Pole 2.0 | LAI 03 | `docs/NORTH_POLE_2_*.md` (8 documents), docs-only PR #170; GitHub #168 (epic), #169 (NP2-02 slice); Trello #313, #314, #315 | Reuses ER-01 to ER-11, ER-13, ER-14, ER-16. Candidates for LAI 04: NP-N1 skating feel (ice friction exists in `environment.volumes`), NP-N2 slides (overlaps ER-13), NP-N3 harmless path movers (an ER-03 contact mode), NP-N5 lane steering on ER-13. The NP2-02 slice needs only merged items plus #164 and the ER-06 host wiring | No new kind or grading path; questions NP2-L1 to NP2-L4 for LAI 06; two proposed catalog objectives are owner decision NP2-O4 | Reuses 49 `north-pole-*` ids and the Creek props; three new characters need the owner (NP2-O3) | D1 in review (#170) |
| Firepeak 2.0 | LAI 03 | `docs/FIREPEAK_2_*.md` (8 documents), docs-only PR #182; GitHub #179 (epic), #180 (FP2-02 slice); Trello #328, #329, #330 | Reuses ER-01 to ER-11, ER-13, ER-14, ER-16 (no ER-12: fixed plank bridges). Candidates, framed as extensions: FP-N1 environmental scanning (presentation only, never evidence; possibly an ER-04 ability; tap-to-inspect fallback), FP-N2 geysers as the ER-03 cycle on existing force volumes, FP-N3 light beams as an ER-11 extension. The FP2-02 slice needs only merged items plus #164 and the ER-06 host wiring | No new kind or grading path; FP2-L1 to FP2-L4 for LAI 06 (FP2-L1 = NP2-L1, batched together) | Reuses `firepeak-*` ids and the Creek props; `docs/firepeak/FIREPEAK_AUDIO_INVENTORY.md` is stale (noted for LAI 07) | D1 in review (#182) |
| Pirate Builder Bay (LAI-2202) | LAI 01 | [PIRATE_BUILDER_BAY_REDESIGN.md](PIRATE_BUILDER_BAY_REDESIGN.md) | ER-01, ER-03 optional, ER-06 host, a carried crate as a platform (to confirm) | catalog skills only; PBB-5 via LAI 06 | `pbb-*` props, 3 new cues | Design merged (#162), not approved |

Constraints every Priority 2 design must state:
- Storykeeper Castle does not need jumping (CLAUDE.md, Adventures). A castle design that adds
  jumping keeps a full non-jump route.
- No new renderer, no Phaser, no physics library without an ADR. `game/` imports only `three`.
- No new catalog, loader or progress model per realm (ADR-033). Skills come from the catalog.
- No time limits, no lost rewards, no streaks or leaderboards; a missed jump is never graded.
- The shipped realm stays playable and its children's progress is unchanged until the redesign is
  accepted; a redesign that replaces a stage follows LAI 06's Phase 3 rule.

## 5. Shared engine requirement register (deduplication)

Before asking LAI 04 for something, check this list. If the need is here, reference its id; do not
open a new engine ticket for it. New needs get the next free id in
`TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md`, through LAI 04.

| Id | Capability | State | Likely reuse |
|---|---|---|---|
| ER-01 | Target commits: land, bounce, head bump | Merged; bridge head bump in #164 | Any "answer by playing" realm |
| ER-02 | Breakables | Merged | Ice blocks (North Pole), rock walls (Firepeak) |
| ER-03 | Rolling telegraphed movers | Merged; ADR-078 Proposed | Snowballs, lava rocks, boulders |
| ER-04 | Zone-scoped abilities, no timer | Merged | Power-ups in any realm |
| ER-05 | Jump cut | Merged | Any platforming Area |
| ER-06 | Platforming settings per child | Merged; host wiring open | Every platforming Area |
| ER-07 | Instanced pickups | Merged | Collectible trails |
| ER-08 | Camera recentre | Merged; owner QA of the feel | Vertical routes |
| ER-09 | Water entry, nearest recovery | Merged | Any hazard with recovery (lava, icy water) |
| ER-10 | Carry and deposit on the avatar | Not started | Shipwreck cargo, Pirate Builder Bay crates, castle book carrying |
| ER-11 | Rotating mechanisms | Not started | Temple blocks, castle puzzles |
| ER-12 | Scripted swings and swaying bridges | Not started; ropes need an ADR-059 decision | Jungle Dash |
| ER-13 | Guided vehicles on rails | Not started | Minecart, rafts, sleds (North Pole) |
| ER-14 | Multi-phase encounters (content) | Not started | Finales |
| ER-15 | Short scripted camera moves | Not started | Reveals |
| ER-16 | Platform budget per Area | Not started | Large hubs |

Likely duplicates to settle early, as Priority 2 designs arrive:
- **Carrying:** ER-10 serves Shipwreck, Pirate Builder Bay, the North Pole and possibly the castle.
- **Rails, slides and sleds:** ER-13. North Pole's NP-N2 slides and NP-N5 lane steering should
  extend ER-13, not become a second ride system.
- **Contact movers:** North Pole's NP-N3 harmless path movers should be an ER-03 contact mode, not
  a new mover.
- **Castle wing doors and the creek portal (settled):** CR-5 reuses `gameplay.portals` and the
  creek trail-portal handling in region play (LAI 01, built once). It waits on the cove v11
  decision; until then the garden is entered from its Place page.
- **Castle audio (settled 2026-11-30, #177 `dfe1f751`):** the shipped castle's 18 missing cues
  stay with Trello SC-R06 (#165) and SC-R12 (#171) under the owner's MVP QA. #176 now covers only
  the new wings and depends on them.
- **Story-world template (proposed):** SC-R13-01 (#172) supersedes the blocked SC-JMP-05 and
  SC-R13-08 applies it to story worlds, pending owner decision CD-17. Nothing is closed.
- **Exploration collectible:** North Pole's NP2-L1 and Firepeak's FP2-L1 ask LAI 06 the same
  question (a realm-neutral exploration collectible); one answer for both. The Castle's Lost
  Letters already follow the doubloon rules.
- **New catalog objectives:** NP2-O4 (states of matter, light and colour), FP2-O5 (data and
  graphs, materials and properties) and the Castle's six skills are one catalog decision for the
  owner, through LAI 06.
- **Scanning:** Firepeak's FP-N1 is the one genuinely new capability; FP2-O6 asks whether it is
  shared. LAI 04 decides after the creek whether it is an ER-04 ability.
- **Icy movement:** North Pole's NP-N1 skating feel. Ice friction already exists in
  `environment.volumes`. LAI 04 decides whether the glide is an ER-04 ability or a new item, after
  the creek.

## 6. Integration state and merge sequence (2026-12-01)

Creek candidate: `integration/2026-12-01-crocodile-creek`, frozen for the owner's play-through
after the final batch (#178, #193, #213). Only fixes for defects found on the candidate go in.

Recommended merge sequence to `main` (each merge needs the owner's authorization):

1. Main stabilization, independent of TR2: #214 (e2e server `CONN_MAX_AGE=0`), #212 (Realm
   Explorer and P0 navigation specs for the #104 design, #198 part 1).
2. Shared engine and contracts: #164, #167, #181, #183, #188, #185, #192, then #189 (docs).
3. Learning: #186. Assets: #178.
4. Creek gameplay stack: #166, #184, #190, #191, #193. Each contains the previous one.
5. Fixes found by browser acceptance: #195, #196, #203, then #205 and #213 (cove and Pip specs;
   #213 also fixes Pip staying silent after stage rewards), then #217 (test only: npc-2 publishes
   its own NPC release when none is active; verified with #213, 21 passed).
   Then #222 (LAI 03, Firepeak P0: GitHub #218, #219, #220), its own step: it repeats #203's
   companion fix and conflicts with the candidate in three files, so it rebases onto #203 first.
6. After the Creek set: #201, then #208 (#187's per-visit choice and the in-world control,
   stacked on #183); #200 (`?debug`); #202, #199 and #209 (docs); #211 (image packs).
7. Redesign docs: #165 (this roadmap), #170, #177, #182. Then the slices #215 (on #170), #216
   (on #182) and #206 (draft, on #177), with #210 (objectives) before the slices that use its
   codes. Whichever of #206, #210, #215 and #216 merges later regenerates the content export and
   golden files; never hand-merge them.
8. Separately, never inside a gameplay candidate: #119 (child sign-in, LAI 08). Gated by R9, the
   owner's merge authorization, and, for enabling it, OD-2 consent and OD-3 pool and deploy.

Shared-code gaps raised by the NP2-02 and FP2-02 slices (a post-Creek batch; both slices ship
fallbacks today):
- SORT_ITEMS has no client panel (puzzle layer, owner to be decided between LAI 01 and LAI 04).
- ORDER_SEQUENCE has no lever-submit step (client side; reuses LAI 06's step buffer).
- The region manifest builder never sets `instancedPickups` (ER-07 exists; LAI 04).
- ER-06 per-setting patches do not cover force-volume speed, geometry or telegraph timing (LAI 04).
- A PRESS commit method: only if the owner asks.

## 7. Owner decisions still open (2026-12-01)

1. Cove layout version 11 for the cove-to-creek trail portal.
2. TR2-07 shared-environment steps: the model import and publish, the sound upload and release,
   the listening pass on the sounds (12 from #163, 23 more in #178), and how the source files reach
   the instance (the bootstrap allowlist has no pack import).
3. ADR-078 (rolling movers, amends ADR-059): Proposed.
4. Merges, in the sequence in section 6.
5. Accepting #196's Treasure Cove behaviour change (the "Not quite" line is kept on reopening a wrong option; recommended).
6. Assigning #187 (the settings UI), and whether it blocks the creek acceptance playtest.
7. Deleting the 16 branches that are fully merged into `main`.
8. North Pole 2.0 (#170): NP2-O2, NP2-O3 and NP2-O4 approved 2026-12-01. Still open: NP2-O1 and
   NP2-O5 to NP2-O8.
9. Storykeeper Castle 2.0 (#177): approving the design (gate D2); decisions CD-1 to CD-18
   (`STORYKEEPER_CASTLE_2_IMPLEMENTATION_PLAN.md` section 6), including six new skills.
10. Firepeak 2.0 (#182): FP2-O2, FP2-O3 and FP2-O5 approved 2026-12-01. Still open: FP2-O1, FP2-O4
   (Sprouts in 2.0 courses), FP2-O6 (scanning as a shared capability) to FP2-O8.
11. Castle literacy objective codes (CD-6, through LAI 06), "courses completed" and the
   per-adventure parent line, and LAI 06's D-1, D-3 and D-4 (#199).
12. ADR-078 acceptance; authorizing ER-10 and ER-11 as the next shared engine work; ADRs for ER-12
   swings and ER-13 rides; O-7 and O-12 (from #202).
13. The parent dashboard control for #187 is unassigned (owner or a frontend agent).
14. #119: the password minimum length (R9), the consent text (OD-2), the child pool and deploy
   (OD-3), `LAI_NUM_PROXIES` and the maintenance timer at deploy.
