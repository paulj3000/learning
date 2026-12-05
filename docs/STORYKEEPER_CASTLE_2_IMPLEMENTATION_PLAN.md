# Storykeeper Castle 2.0: audit, reconciliation and implementation plan

- **Status:** Proposed (owner Priority 2, 2026-11-30); reconciled 2026-12-01. On 2026-12-01 the owner accepted Castle 1.0 as the baseline and authorized SC-R13-01 and SC-R13-02 to start. Increment 1 of the garden is on `feature/sc-r13-01-enchanted-gardens` (stacked on this design PR), not merged. Later phases still wait for owner acceptance of the slice. The audit is a record of `main` at `d17b530f`.
- **Owner review entry point:** [STORYKEEPER_CASTLE_2_DESIGN_REVIEW_PACKAGE.md](STORYKEEPER_CASTLE_2_DESIGN_REVIEW_PACKAGE.md) (reading order, decisions grouped by when they matter, blockers)
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-008, ADR-020, ADR-027, ADR-028, ADR-033, ADR-047, ADR-053, ADR-065, ADR-072, ADR-073, ADR-076 (Proposed), ADR-077 (Proposed), ADR-078 (Proposed)
- **Related tickets:** GitHub #171 (epic), #172 to #176; Trello #316 (subproject), SC-R13-00 to SC-R13-10 (#317 to #327, section 9); Trello #11, #255, #280, SC-JMP cards #120, #147 to #150, #162; GitHub #99
- **Canonical sources:** [STORYKEEPER_CASTLE_2_GAME_DESIGN.md](STORYKEEPER_CASTLE_2_GAME_DESIGN.md); `docs/REALM_REDESIGN_ROADMAP.md` (LAI 05 coordination record, pending merge in PR #165); [development workflow](engineering/development-workflow.md); [definition of done](engineering/definition-of-done.md)

## 1. Baseline audit (main d17b530f)

### 1.1 What is built

| Area | State | Evidence |
|---|---|---|
| Ten rooms on one floor; room ids are a save contract | Implemented (main) | `castleLayout.ts` `CASTLE_ROOM_IDS`; `castle_rooms.json` |
| Entry Hall, Story Hall hub, Great Library, Illustration Studio, Character Gallery, Setting Tower bindings | Playable | `storykeeperCastleRegion.ts`; room modules in `castleRooms/` |
| Costume Room, East Corridor, Trophy Room, Observatory | Display or flavour only by design | `castleTrophies.ts`, `castleObservatory.ts` |
| Secret Chamber via the tapestry nook | Playable, optional | `castleChamber.ts` |
| Writing Room (separate Place) | Playable; Phaser still the default route | `WritingRoomWritePage`, `written_story.py`, `AppRoutes.tsx` |
| Adventures: `quills-picture-story` (S), `the-storykeepers-tale` (P), `the-painted-words` / `-again` (P), Secret Door chapters 1 to 3 (E), Writing Room stories (S, P, E) | Playable; every step is an `AdventureStepCard`; pads are a second route for five step types | `react/src/features/adventures/content/`; `castleChoiceBindings.ts`, `usePadAnswers.tsx` |
| Great Storybook: pages derived from world changes, editions 1 and 2, protected keys, 3D book with 3 + 1 slots | Implemented | `great_storybook.py`, `pages.ts`, `castle_views.py` StorybookView |
| Castle Director (ADR-065): AI picks only an eligible authored event id | Implemented | `castle_events.py`, `castle_director.py`, 22 seed events |
| Keepsakes through reward rules (6) | Implemented; the castle displays, never grants | `inventory`, catalog `RewardRule` |
| Engine: `@lai/game-engine` location, castle locomotion, optional 0.9 m jump, five bridge checkpoints, pads on the live runtime | Implemented | `storykeeperCastle.location.ts`, `castleEngineProfile.ts` |
| Entry from the child UI (#99) | Fixed (PR #106 merged); not owner accepted | `IslandLocationPage.tsx` |

### 1.2 What is unfinished or gated

| Item | State | Gate |
|---|---|---|
| SC-JMP-04 Storybook portals into story worlds | Not started | Blocked with SC-JMP-05 (story-world template) |
| SC-JMP-06 Movement tutorial | Reducer only, not shown | Owner placement decision |
| SC-JMP-07 Lost Pages / Book Jumper; SC-JMP-10 to 17 new stories; SC-JMP-19 Django story-world authoring | Backlog | Owner briefs; LAI-0805 |
| SC-JMP-08 Story fragments | Pages only; no fragment currency approved | |
| SC-JMP-20 Movement acceptance | Browser part open | Owner |
| SC-R02-05 State-flip glow | Partial | |
| SC-R10-03 Phaser castle and Writing Room retirement | Blocked | ADR-020 C2 to C5 |
| SC-R11-01 Tablet profiling; SC-R11-02 Sprouts playtest (LAI-2303) | Open | Owner; Sprouts card-first until then (C-10, ADR-008) |
| SC-R12-01 Owner acceptance (O-1 to O-19, Q-1 to Q-18, P-1 to P-16) | Nothing ticked | Owner |
| O-12 Ranks | Off | Owner |
| 18 castle audio files | Missing; the castle is silent | Tracked on SC-R06 (Trello #165) and SC-R12 (Trello #171); not a 2.0 deliverable |
| Final Quill, Orion, Ember models; keepsake models | Stand-ins | Owner (ADR-028) |
| Draw calls at 300 of 300, scenery and lights at their caps | Blocks new hub scenery | Owner decision on budget |
| GE-090-D8 NPC panel covers "Exit full screen" on phones | Open | |
| #99 owner playtest | Open (Trello #255 in Owner QA) | Owner |

### 1.3 What to preserve (do not duplicate)

The Great Storybook premise and its derived pages and editions; "choices become places" bindings
with HUD equivalence; the ADR-027 single record; the tapestry nook and Secret Chamber; keepsakes by
reward rule; the Castle Director; the Writing Room; band-specific adventures; the save contract ids;
the Painted Words word bank with A/B sets; the reachability and wall tests; Quill, Orion and Ember.

### 1.4 Why it still feels like a website

Learning is a modal card over the 3D view; most objects are toasts; the floor is flat and jumping is
decorative; adventures start from menus; there is no sound; the book is a list, not a gateway (game
design, section 1).

## 2. Architecture for 2.0

| Decision | Proposal |
|---|---|
| Where new play lives | New Places with their own Django 3D Areas (wings and story worlds), seeded in `lai/apps/regions/`, like Crocodile Creek (CD-2, option A) |
| The hub | The shipped bundled manifest, unchanged except flag-gated door hooks that replace decor one for one (CD-11) |
| Engine | New wings are engine-bridge locations using ER-01 to ER-09 (merged); no change to the castle location |
| Learning | Existing `AreaPuzzle` kinds and graders, ADR-076 commits; no new kind |
| Progress | World changes, discoveries, keepsakes, `SkillProgress`; edition 3 of the Great Storybook (CD-7) |
| Content | Django authoritative after import (ADR-033, ADR-047); layouts seed-authored until LAI-0805 |
| AI | Castle Director events per wing; hints through the pipeline; no AI grading |

## 3. Capability matrix (what 2.0 needs and where it stands)

| Capability | State | Ticket |
|---|---|---|
| Separate Place and Area per wing, entered by a door | Pattern exists (Crocodile Creek); the door reuses `gameplay.portals` and the creek's region-play portal handling (CR-5) | SC-R13-01 |
| Target commits land, bump, press | ER-01 merged; bridge head bump PR #164 | Shared |
| Breakables, abilities, jump cut, settings, pickups, camera, recovery | ER-02, 04 to 09 merged; ER-06 host wiring open | Shared |
| Letter and word faces on targets | Not built (CR-4) | SC-R13-04 (schema), puzzle layer (LAI 01) |
| Scripted encounter walk | Not built (CR-2) | SC-R13-03 |
| Environmental transformation | State pairs exist; region swap new (CR-3) | SC-R13-03 |
| Carry and deposit | ER-10 not started | Phase 3 |
| Rotating mechanisms, bookshelves | ER-11 not started; CR-1 | Phase 3 |
| New literacy skills | Not in the catalog | SC-R13-04 (LAI 06) |
| Great Storybook edition 3 with chapters | Not built | SC-R13-08 |
| Audio | New wing cues (SC-R13-05); the 18 hub cues stay with SC-R06 and SC-R12 | SC-R13-05 |

## 4. Ticket reconciliation

Prefix: the existing castle prefix `SC-R`, as round 13 (`SC-R13-NN`). A new `SC2-` prefix would need
the owner's agreement (trello-workflow, "Ticket ids"; decision CD-1).

| Existing ticket | Relationship to 2.0 | Action |
|---|---|---|
| Trello #11 [Subproject] Storykeeper's Castle | Parent of the shipped castle; stays open for SC-R12 | Comment linking the 2.0 subproject; description refresh left to the owner (it is stale) |
| SC-JMP-04 portals (#147) | Becomes the Storybook Gate | Absorbed by SC-R13-08 (CD-17); comment, not closed |
| SC-JMP-05 story-world template (#148) | Its scope (scene lifecycle, spawn and checkpoints, platforms, objectives, return contract) is exactly what SC-R13-01 defines for wings: a Place with its own seeded Django Area on the engine bridge, entered and left through `gameplay.portals`. **Proposed: SC-R13-01 supersedes SC-JMP-05** (the template is defined once, by the first wing); SC-R13-08 applies it to story worlds | Superseded by SC-R13-01 on owner approval of CD-17; comment on SC-JMP-05, not closed |
| SC-JMP-06 movement tutorial (#149) | The Entry Hall warm-up | Absorbed by SC-R13-06 (CD-17) |
| SC-JMP-07 Lost Pages / Book Jumper (#120) | Becomes The Missing Pages (Clockwork Library) | Absorbed by SC-R13-06 (CD-17) |
| SC-JMP-08 fragments (#150) | Becomes story pages and Lost Letters (no currency) | Absorbed by SC-R13-04 (CD-17) |
| SC-JMP-10 to 17 new stories | Candidate story worlds | Reviewed in SC-R13-08 with curriculum approval |
| LAI-ENV-08 castle environmental rollout (#280) | Wing walls and floors | Linked from SC-R13-05 |
| SC-R10-03 Phaser retirement (#169) | Independent | Unchanged |
| SC-R11-02 Sprouts playtest | Informs CD-10 | Unchanged |
| SC-R12 acceptance (#171) | The shipped castle; independent of 2.0 | Unchanged |
| GitHub #99, Trello #255 | Entry fix, owner QA | Unchanged |
| TR2 ER-01 to ER-16 (#134, #287) | Reused | Referenced, not duplicated |

## 5. Phases and exact development sequence

| Phase | Tickets | Scope | Entry gate | Exit gate |
|---|---|---|---|---|
| 0 | SC-R13-00 | This design PR, issues, cards, handoffs | Owner assignment (2026-11-30) | Owner approves the design (D2) |
| 1 | SC-R13-01, -03 (slice items), -04, -05 (P0) | Garden Place, Area seed v1 with stand-ins, door hook behind a flag, glyph faces, new skills, P0 assets | D2 and Crocodile Creek accepted | Each PR reviewed; slice playable on stand-ins |
| 2 | SC-R13-02 | The Garden of Scattered Letters: content, variants, narration, NPCs, polish, tests | Phase 1 merged to the integration branch | **Owner acceptance of the slice** (playtest checklist) |
| 3 | SC-R13-06 | Clockwork Library, Wordsmith Workshop, Painted Words landing upgrade, Entry Hall warm-up | Slice accepted; ER-10, ER-11 (LAI 04) | Owner playtest per wing |
| 4 | SC-R13-07 | Star Stair, Clock Tower | Phase 3 accepted | Owner playtest |
| 5 | SC-R13-08 | Storybook Gate, edition 3, first two story worlds | Phase 4 accepted | Owner playtest |
| 6 | SC-R13-09, SC-R13-10 | Undercroft, finale, Hall of Heroes, integration, regression, release | Phase 5 accepted | Owner acceptance |

Sequence inside Phase 1 (each its own PR): (1) Place and Area seed with stand-ins and the door hook
off; (2) glyph faces in the puzzle layer; (3) slice puzzles on existing kinds with interim skills;
(4) narration lines; (5) Mo Bramble and the Inkling NPC content; (6) the door hook flag on in the
integration branch only.

## 6. Owner decisions

| Id | Decision | Recommendation | Where |
|---|---|---|---|
| CD-1 | Ticket prefix: `SC-R13-NN` (existing castle prefix) or a new `SC2-NN` | `SC-R13-NN` (no new prefix needed) | Section 4 |
| CD-2 | Wings and story worlds as new Places with their own Django Areas (A), rebuild the castle as an Area (B), or extend the bundled manifest (C) | **A** | Game design §4 |
| CD-3 | Optional jumping in the new wings, with a full non-jump route; the 2026-11-18 direction "the castle does not need jumping" stays true | Approve | Game design §2, K1 |
| CD-4 | The Inkstorm story; new characters Mo Bramble, Tilly Tock, the Inkling; their names and voices | Approve or rename | Game design §5, §6 |
| CD-5 | The vertical slice: The Garden of Scattered Letters | Approve | Vertical slice §2 |
| CD-6 | New catalog skills: `letter-recognition`, `letter-sounds`, `spelling`, `word-types`, `sentence-building`, `story-structure`, possibly `inference` (LAI 06 specifies) | Approve the list; LAI 06 defines | Learning design §2 |
| CD-7 | Great Storybook edition 3 with chapter spreads and new protected keys | Approve | Game design §12 |
| CD-8 | Lost Letters as an exploration record under the Doubloon rules | Approve | Learning design §6 |
| CD-9 | The slice's chest: reuse an existing castle keepsake, no keepsake, or a new one | No keepsake in the slice; the page is the reward | Vertical slice §8 |
| CD-10 | Sprouts in new wings: walk in (with tap-to-move) or card first until SC-R11-02 | Walk in with tap-to-move, card route kept on the Place page | Game design §19 |
| CD-11 | Door hooks in the shipped castle that replace decor one for one, behind a flag | Approve | Level schematics §2 |
| CD-12 | The finale: the child writes the Inkling's ending through the existing screened Writing Room and picks its name from curated options | Approve | Game design §5; learning design §10 |
| CD-13 | Apply `GAMEPLAY_DESIGN_PRINCIPLES.md` to the castle now (it says LAI 02 was not asked; Treasure Rush O-11 is open) | Apply as design guidance for this proposal only | Game design §2 |
| CD-14 | Which two story worlds come first in Phase 5 | The Whispering Woods and the Mixed-Up Market | Game design §12 |
| CD-15 | The Quill Glide ability (gliding) | Defer to Phase 4 | Game design §9 |
| CD-16 | Import the measured Kenney CC0 kits (this **reverses the owner's 2026-08-28 decision** that no third-party castle kit is imported, `STORYKEEPER_CASTLE_3D_ROADMAP.md`, "Third-party asset kits"); commission Mo Bramble, Tilly Tock and the Inkling; no AI-generated art | Import kits for the new wings only; commission only after the slice is accepted | Asset requirements §2, §3.3 |
| CD-17 | Absorb SC-JMP-04, -05, -06, -07 and -08 into SC-R13 tickets (comments, not closing) | Approve | Section 4 |
| CD-18 | Castle Director gains authored events per wing (ADR-065 unchanged) | Approve | Learning design §10 |

### 6.1 Decision status and consequences (2026-12-01)

The owner's 2026-12-01 instruction ("begin SC-R13-01 and SC-R13-02 ... jumping and platforming ...
accessible alternatives to precision movement") is read as approving CD-2, CD-3 and CD-5. Please
confirm. The rest are open, each with the recommended answer and what follows from either choice.

| Id | State | Recommended answer | If approved | If not |
|---|---|---|---|---|
| CD-1 | Open | `SC-R13-NN` | No new prefix; tickets already exist | Rename 11 cards and 6 issues |
| CD-2 | Read as approved | A: new Places with their own Areas | Built: `castle-enchanted-gardens`, the creek pattern | B or C would rebuild the castle or raise its 300/300 draw calls |
| CD-3 | Read as approved | Optional jumps, full non-jump route | Built: stairs, walkway and posts carry every answer | The garden's hops and springs become decoration only |
| CD-4 | Open | Approve The Inkstorm, Mo Bramble, Tilly Tock and the Inkling | Names go into NPC content and narration | Stand-ins stay labelled; only copy changes |
| CD-5 | Read as approved | The Garden of Scattered Letters | Built (increment 1) | Another slice would reuse the wing seed pattern |
| CD-6 | Open | LAI 06's list (PR #199): `letter-recognition`, `letter-sounds`, `spelling`, `sentence-building`, `story-structure`; defer `word-types` and `inference` | LAI 06 adds them; the garden's band `skill`s change in one content revision | Interim skills stay (`classification`, `phonemic-awareness`, `vocabulary`, `sequencing`, `reading-comprehension`); the parent sees less precise skill names |
| CD-7 | Open | Edition 3 | The garden page joins the Great Storybook | `GARDEN_PAGE_RESTORED` is recorded but no page shows it; nothing breaks |
| CD-8 | Open | Lost Letters under the Doubloon rules (`PickupCategory.DOUBLOON`, LAI 06) | Increment 2 places the 20 letters (PR #184 merged 2026-12-04) | Letters stay data only |
| CD-9 | Open | No keepsake; the page is the reward | As built: no chest | A chest needs a reward rule (an existing keepsake, or owner approval for a new item) |
| CD-10 | Open | Sprouts walk in, with the card route kept | Garden open to every band (as built) | Hide the garden link for Sprouts until SC-R11-F's playtest |
| CD-11 | Open | Door hooks that replace decor one for one, behind a flag | Door work starts once CR-5 (creek portal) is merged | Entry stays on the Place page and the harbor card |
| CD-12 | Open | Finale through the screened Writing Room | Phase 6 as designed | A curated-choice ending only |
| CD-13 | Open | Apply the gameplay principles to the castle as guidance | As built | No change to the slice; later wings lose the shared checklist |
| CD-14 | Open | Whispering Woods and the Mixed-Up Market first | Phase 5 order | Another pair; no effect before Phase 5 |
| CD-15 | Open | Defer Quill Glide to Phase 4 | Nothing until Phase 4 | Glide would need a new engine ability now (LAI 04) |
| CD-16 | Open | Import the CC0 kits for the new wings; commission only after the slice is accepted | Reverses the 2026-08-28 decision. Textured kits need a loader test strategy beyond today's texture-free jsdom `GLTFLoader` tests (LAI 07, LAI 04), and licence ledger rows. The shipped castle's generated kit is unchanged | Stand-ins and the generated kit stay; no purchase or generation in any case without approval |
| CD-17 | Open | SC-JMP-04 to 08 absorbed into SC-R13 tickets | Those cards are closed as superseded when their SC-R13 ticket lands | They stay Blocked or Backlog beside the new tickets |
| CD-18 | Open | Castle Director gains authored events per wing | Phase 3 onward | Wings have no Director events |
| Replay | New (LAI 06) | Keep main's rule: a solved puzzle replays as practice and records nothing | Learning design §7 corrected to match | Recording replay evidence needs an ADR, and it would change mastery in every realm |

## 7. Sprint estimates (two-week sprints)

| Phase | Work | Agents | Estimate |
|---|---|---|---|
| 1 | Garden Place and seed, door hook, glyph faces, skills, P0 assets and hub cues | LAI 02, LAI 01, LAI 06, LAI 07 | 1 to 1.5 sprints |
| 2 | Slice content, narration, NPCs, tests, polish, playtest | LAI 02 | 1.5 to 2 sprints |
| 3 | Clockwork Library, Wordsmith Workshop, warm-up, Painted Words upgrade | LAI 02; LAI 04 for ER-10, ER-11 | 2 to 3 sprints |
| 4 | Star Stair, Clock Tower | LAI 02; LAI 04 for CR-7, ER-16 | 2 sprints |
| 5 | Storybook Gate, edition 3, two story worlds | LAI 02, LAI 06 | 2 to 3 sprints |
| 6 | Undercroft, finale, Hall of Heroes, integration, release | LAI 02, LAI 05 | 1.5 to 2 sprints |
| **Total** | | | **10 to 13.5 sprints** sequential; about **8 to 10** with Phases 3 to 5 overlapping where agents allow |

Alpha (the accepted slice) is about 3 sprints after Phase 1 starts. Estimates assume Crocodile
Creek is accepted first and LAI 04 capacity for ER-10 and ER-11 in Phase 3.

## 8. Dependency matrix (cross-agent)

| Need | Register id | Owner | State | Needed by | Blocking? |
|---|---|---|---|---|---|
| Target commits; bridge head bump | ER-01; PR #164 | LAI 04 | Merged; #164 open | Phase 1 | Head bump only (L3 has the action route) |
| Breakables, abilities, jump cut, pickups, camera, recovery | ER-02, 04, 05, 07, 08, 09 | LAI 04 | Merged | Phase 1 | No |
| Platforming settings host wiring | ER-06 | LAI 04, LAI 06 | Open | Phase 2 | No (Standard default) |
| Wing door with return spot | CR-5: reuse of `gameplay.portals` and the creek trail-portal host handling (LAI 01), built once for the creek | LAI 01 (handling), LAI 04 reviews, LAI 05 clearance | Waits on the creek portal, which waits on the owner's cove v11 decision | Phase 1 | Yes for the door; no for Place-page entry |
| Glyph faces on targets | CR-4 | LAI 01 (puzzle layer), LAI 06 (schema) | Not started | Phase 1 | **Yes** for literacy readability |
| Scripted encounter | CR-2 | LAI 04 | Not started | Phase 2 | No (static fallback) |
| Region transformation | CR-3 | LAI 04 | State pairs exist | Phase 2 | No (state pairs suffice) |
| Gameplay submissions | ADR-076 | LAI 06 | Proposed; used by the creek | Phase 1 | No |
| New skills | CD-6 | LAI 06 | Not started | Phase 2 | No (interim skills) |
| Lost Letters excluded from COINS | As Doubloons | LAI 06 | Doubloon rule in progress | Phase 2 | No |
| Edition 3 storybook | CD-7 | LAI 02, LAI 06 | Not started | Phase 5 (slice records the change only) | No |
| Carry and deposit | ER-10 | LAI 04 | Not started | Phase 3 | Yes for the Workshop |
| Rotating mechanisms, bookshelves | ER-11, CR-1 | LAI 04 | Not started | Phase 3 | Yes for the Library |
| Indoor vertical camera; platform budget | CR-7, ER-16 | LAI 04 | Not started | Phase 4 | Yes for the towers |
| Multi-phase encounter; reveal ability | ER-14, CR-6 | LAI 04 | Not started | Phase 6 | Yes for the finale |
| P0 slice assets and cues | Asset §3 | LAI 07 | Missing | Phase 1 | No (silence and stand-ins) |
| The hub's 18 cues | SC-R06, SC-R12 | Existing cards, LAI 07 | Missing | Not gating 2.0 | No |
| Integration branch, regression, portal clearance | | LAI 05 | | Every phase | Yes for merge |

## 9. Tickets created for this redesign

| Id | Title | GitHub | Trello | Owner | Phase |
|---|---|---|---|---|---|
| Epic | Storykeeper Castle 2.0: The Inkstorm (gameplay-first) | #171 | #316 (subproject) | LAI 02 | All |
| SC-R13-00 | Phase 0: audit, design and handoffs (this PR) | Design PR | #317 | LAI 02 | 0 |
| SC-R13-01 | Wing architecture: Enchanted Gardens Place, Area seed, door hook | #172 | #318 | LAI 02 | 1 |
| SC-R13-02 | The Garden of Scattered Letters vertical slice | #173 | #319 | LAI 02 | 2 |
| SC-R13-03 | Engine requirements for the castle (CR-1 to CR-8; ER-10, ER-11) | #174 | #320 | LAI 04 (batched by LAI 05) | 1 to 6 |
| SC-R13-04 | Literacy learning: skills, glyph schema, Lost Letters, evidence | #175 | #321 | LAI 06 with LAI 02 | 1 |
| SC-R13-05 | Assets and audio for the new wings (the 18 hub cues stay with SC-R06 and SC-R12) | #176 | #322 | LAI 07 | 1 to 6 |
| SC-R13-06 | Clockwork Library, Wordsmith Workshop, warm-up | Future | #323 | LAI 02 | 3 |
| SC-R13-07 | Star Stair and Clock Tower | Future | #324 | LAI 02 | 4 |
| SC-R13-08 | Storybook Gate, edition 3, story worlds | Future | #325 | LAI 02 | 5 |
| SC-R13-09 | Undercroft, finale, Hall of Heroes | Future | #326 | LAI 02 | 6 |
| SC-R13-10 | Integration, regression, owner acceptance | Future | #327 | LAI 05 | 6 |

GitHub numbers are issues in `paulj3000/learning`; Trello numbers are cards on the master board.
Reconciliation comments (nothing closed or moved) were added to Trello #11, SC-JMP-04 (#147),
SC-JMP-05 (#148), SC-JMP-06 (#149), SC-JMP-07 (#120), SC-JMP-08 (#150) and LAI-ENV-08 (#280).

## 10. Blockers and risks

| Risk | Effect | Mitigation |
|---|---|---|
| LAI 04 capacity (creek first) | Phases 3 and 4 wait for ER-10, ER-11 | The slice needs only merged items; later wings are ordered by dependency |
| Letters on targets unreadable on tablets | Literacy fails | CR-4 acceptance: readable at 6 m; always paired with narration |
| Edition 3 complexity | Storybook regressions | Keep the existing edition rules; per-chapter tests; slice records only its change |
| Hub budgets at their caps | No room for doors | One-for-one replacement (CD-11); doors can wait, Place-page entry works |
| Sprouts card-first rule | Sprouts miss the walk-in experience | CD-10; tap-to-move; card route kept |
| Scope size (nine chapters, eight worlds) | Long tail | Release needs only two worlds; others are bonus, one at a time |
| Art and audio missing | The castle still feels empty | The hub cues are on SC-R06 and SC-R12; CC0 kits; stand-ins acceptable for the slice |
| New skills delayed | Reporting less precise | Interim existing skills |

## 11. Handoff summaries

| To | What | When |
|---|---|---|
| LAI 04 (through LAI 05) | [Engine requirements](STORYKEEPER_CASTLE_2_ENGINE_REQUIREMENTS.md): CR-1 to CR-8 to number; ER-10, ER-11 for Phase 3; nothing new for the slice beyond CR-2 to CR-5 | After the creek items |
| LAI 06 (through LAI 05) | [Learning design](STORYKEEPER_CASTLE_2_LEARNING_DESIGN.md), section 11 questions | After the creek items |
| LAI 07 (through LAI 05) | [Asset requirements](STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md): P0 slice items (the hub cues stay with SC-R06 and SC-R12) | After TR2-07 |
| LAI 01 | CR-4 glyph faces in the puzzle layer it owns | After #112 |
| LAI 05 | Dependency rows for the realm redesign roadmap, section 4; ticket numbers to check against TR2 | Now |

## 12. Agent assignments

| Agent | Role in 2.0 |
|---|---|
| LAI 02 | Lead: design, wing seeds, content, NPC content, narration, door hooks, tests |
| LAI 01 | Glyph faces in the puzzle layer (CR-4) |
| LAI 04 | Engine items CR-1 to CR-8, ER-10, ER-11, ER-14, ER-16 |
| LAI 05 | Integration, clearance, batching questions, regression |
| LAI 06 | Skills, schema, evidence, Lost Letters rules, edition 3 keys |
| LAI 07 | Models, audio, narration voices, ledger |

## 13. Implementation status

Phase 0 is this design branch (`feature/storykeeper-castle-2-gameplay-first`, base `main`
`d17b530f`). The shipped castle on `main` is unchanged. SC-R13-01 and SC-R13-02 increment 1 (the
Enchanted Gardens Place, its seeded 3D Area and the four literacy puzzles on stand-ins) is on
`feature/sc-r13-01-enchanted-gardens`. That branch has the dependency and acceptance checklist
(`docs/STORYKEEPER_CASTLE_2_DEPENDENCY_CHECKLIST.md`).
