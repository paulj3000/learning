# Pirate Builder Bay redesign: gameplay-first shipyard (LAI-2202)

- **Status:** Proposed design, asset identification and dependency plan (owner priority 3, 2026-11-29). Not implemented. The implementation branch is created when the prerequisite gameplay work (#128 and #112) is stable. Owner decisions PBB-1 to PBB-5 (section 9) are open.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-05 (Wave 2 refresh of the section 7 states against `main` `28cdb49a`; earlier: 2026-12-01 against LAI 04's capability matrix, PR #202, section 7.1)
- **Related ADRs:** ADR-020, ADR-033, ADR-047, ADR-059, ADR-073 (a new Place with its own 3D Area)
- **Related tickets:** Trello LAI-2202 (https://trello.com/c/qJve9jj9); GitHub #112 (new puzzle kinds in 3D), #128 (landing answers), #133 (Treasure Rush 2.0 epic), #135 (scoring), #137 (assets)
- **Canonical sources:** [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md), [TREASURE_RUSH_2_GAME_DESIGN.md](TREASURE_RUSH_2_GAME_DESIGN.md), [jumping standard](adventures/jumping-standard.md), [phaser-retirement-audit.md](engineering/game-engine/phaser-retirement-audit.md) (LAI-2202 row)

The owner's priorities (2026-11-29) are #128 first, #112 second and Pirate Builder Bay third. This
document is the third item's design, asset identification and dependency planning, which may
start now. It applies the Treasure Rush 2.0 principles:
- the play is fun without the learning;
- learning is part of the play, never a quiz that interrupts it;
- Pip stays put and never follows;
- difficulty fits the age band and every activity has an accessible route;
- shared engine systems are reused, not copied.

## 1. Where the bay is today (`main` `1686abf9`)

| Aspect | Today | Source |
|---|---|---|
| Route | `/island/:id/explore/pirate-builder-bay`. Pathfinders and Explorers get 3D first; Sprouts get Phaser first, with 3D as the second link | `routes/IslandLocationPage.tsx:222-270` |
| Layout | A bundled TypeScript manifest, with no Django seed for the bay itself | `three/runtime/manifests/pirateBuilderBay.ts`, `three/pirateBuilderBayRegion.ts` |
| Engine systems | Neither the live platform system nor the engine bridge (no `platforming` block, no `engineBridge` extension). One jumpable collider, `dock-crates-low` (0.8 m). Water and the bridge gap are solid walls | `createLocationEngine.ts:598,627`; manifest 144-153 |
| Interactions | 8, at parity with the Phaser table (`phaserParity.test.ts` has no gaps): the broken bridge (starts the adventure), the mended bridge, Pip, the rope coil, the toolbox, the cove treasure (flavour), the tide tunnel (driftwood key) and the harbor exit | `worldObjects.ts:348-447` |
| Learning | Step-based adventure templates in panels: *Repair the Moonlight Bridge* (Pathfinder), *Three Planks for the Bridge* (Sprout) and *The Tide Gate Calculation* (Explorer, in-scene "Beat the Tide"). The band variant is chosen by `resolveAdventureForAgeBand` | `adventures/content/*`, `content/exported/adventures.json` |
| World changes | `BRIDGE_REPAIRED`, `TIDE_GATE_SET`, `COVE_TIDE_TUNNEL_FOUND`, the quest `repair-the-bridge` (`HARBOR_BRIDGE_LANTERNS_LIT`) | `content/exported/*.json` |
| Pip | Stationary at (-5, 3), Idle clip, `meet-pirate-pip`. He never follows | manifest 315-327 |
| Assets | 14 ids, none missing: 12 bundled generated models and 2 Kenney CC0 | `content/derived/scene-asset-index.json:46-63` |
| The Place's 3D Area | The `pirate-builder-bay` Place's one Django Area is **Treasure Cove** (`treasure-rush-cove`). A Place holds at most one Area (`regions_one_area_per_place`) | `treasure_rush_seed.py:63,118`; `regions/models.py:73` |

**What this means for the redesign:** today the bay's learning is a panel adventure that the
child walks into. That is the "conventional quiz interrupting play" the principles replace. The
redesign moves the learning into the world as 3D Area puzzles, which Django grades as for Crocodile
Creek. AreaPuzzles belong to a Django Area, and this Place's Area slot is taken, so the
architecture choice comes first (section 9, PBB-1).

## 2. The redesigned bay: four builder jobs

The story stays the bay's own. Pip's shipyard has storm damage: the cargo is jumbled, the
Moonlight Bridge is down and the crew's supplies are unsorted. The child is the builder who sets it
right. Every job has a visible consequence: the bridge stands, the ship's hold is full and the
lantern route is lit.

| # | Job (section) | The play (fun on its own) | The learning inside it | Puzzle kind (graded by Django) | Commit |
|---|---|---|---|---|---|
| J1 | **Dockside warm-up** | Hop across crate stacks and mooring posts to the rope-coil lookout, then ride a rocking dinghy (optional). It teaches jump and recovery with no learning gate | none (movement only) | none | none |
| J2 | **Cargo wharf** | Pick up crates and carry them along the wharf and up a stepped gangplank into the right ship's hold, with the crane's lift platform as an optional shortcut (section 7.1) | Sorting and classifying: by shape or colour (Sprout), by kind or count (Pathfinder), by a two-part rule (Explorer) | `SORT_ITEMS` `BINS` (#112) | `CARRY` |
| J3 | **Moonlight Bridge** | Carry planks into the gaps, then run across the bridge you built. A wrong plank wobbles and pops back. Pathfinders and Explorers can jump the last gap once it fits | Comparing lengths and measuring in hand spans (Sprout: longer or shorter; Pathfinder: order by length; Explorer: fit to a measured gap) | `PLACE_PLATFORMS` (exists, the Heart of Firepeak crossing) | `CARRY` |
| J4 | **Provision pier** | Supplies (fruit, biscuits, coins) arrive on a little cart that loops along the pier; share them into each crew's barrel by landing on its lid (section 7.1) | Fair shares: equal sharing (Sprout: one each; Pathfinder: share 6 or 8; Explorer: share with a remainder) | `SHARE_ITEMS` `BARRELS` (#112) | `LAND` (ER-01) or `ACTION` |
| J5 (Explorer bonus) | **Tide tunnel and sea map** | Wade the tide tunnel at low tide, then chart a lantern route on the captain's map table and walk it on the floor grid | Position and direction, planning a route | `NAVIGATE_ROUTE` `MAP` (#112) | `LAND` on floor tiles, or the map panel |

**Collectibles and secrets** reuse what exists:
- a doubloon trail along the rigging and crate tops (`DOUBLOON` pickups, #149: no COINS, never a star goal);
- the existing tide-tunnel driftwood key secret;
- one rare gem on the crow's nest (optional, needs a jump).

**Reward:** the existing keepsakes and world changes, never a duplicate (TR2 O-5 and O-8). The mended bridge, the full hold and the lit lanterns stay in the world.

**Replay:** every puzzle has 3 or 4 variants per band (the existing variant system). Replay is practice: no new reward and no grading pressure.

## 3. Learning by band

| Band | J2 sort | J3 bridge | J4 share | J5 route | Skills (existing catalog) |
|---|---|---|---|---|---|
| Sprout (3-4) | 2 holds, 4 crates, sort by shape or colour, symbols on every crate | 2 gaps, longer or shorter | 2 barrels, 4 items, one each | not offered | `classification`, `comparing-lengths`, `counting-sets` |
| Pathfinder (5-6) | 3 holds, 6 crates, by kind or number of dots | 3 gaps, order by length | 3 barrels, share 6 | not offered (optional free exploration) | plus `observing-and-sorting`, `addition-within-ten` |
| Explorer (7-8) | 3 or 4 holds, 8 crates, a two-part rule | 3 gaps, fit to a measured gap | share with a remainder (the remainder goes to Pip's parrot jar) | 4x4 to 6x6 grid, up to 8 moves | plus `measurement`, `multiplication-and-division` (sharing with a remainder); the route uses the learning objective `position-and-direction` (LAI 06, #124) |

All the skill ids above exist in the catalog (`content/exported/curriculum.json`). Any new one goes through LAI 06, never invented here.

## 4. Accessibility and difficulty

- **Every job has a no-jump route.** Walk-and-carry with the action button; low steps instead of crate climbs (colliders are boxes, so there are no ramps); the map panel for J5. The jumping standard's rule 3 holds: no required jump.
- **Panels stay the accessible alternative.** The existing panels (`CrossingPanel` and the #112 panels) make the same submission as the world action, with keyboard, touch and switch access.
- **Relaxed, Standard and Challenge** (TR2 O-3) change jump distances and the landing commit time only, never the learning. The parent sets it.
- **Sprouts** use the B1 tap-to-move profile (LAI-2104S); B2 waits on GE-L14. Sprouts keep Phaser as the first route until the LAI-2303 playtest.
- No time limits (the tide in J5 is scenery, not a countdown), no lives and no shaming. A splash returns the child to the last dock checkpoint.

## 5. Pip

Pip stays at fixed story points and never follows:
- at the wharf office (the job board);
- at the bridge (cheering when it stands).

Each point has a few short lines, and `facePlayer` turns him toward the child. His dialogue moves
to NPC release story points, as drafted for Crocodile Creek (`docs/regions/crocodile-creek.md`).
His harbor placement (LAI-2201) is separate and unchanged.

## 6. Assets

| Need | Use | Status | Owner |
|---|---|---|---|
| Crates (carryable, standable), barrels, rope coil, toolbox, mooring posts, shipwreck, planks (broken and repaired), signposts | existing bundled models | exist | none |
| Ship hold hatches (bins), 3 or 4 colours and symbols | `pbb-cargo-hold` | **new** (stand-in: SWITCH plus a symbol label) | LAI 07 |
| Gangplank and crane hook | `pbb-gangplank`, `pbb-crane` | **new** (stand-in: layout boxes) | LAI 07 |
| Crew barrels with lids you land on | reuse `barrel` plus a lid mark (like `tr2-stone-mark`) | partial | LAI 07 for the lid face |
| Captain's map table and floor-grid tiles | `pbb-map-table`, grid tiles as layout boxes | **new** (stand-in: MARKER) | LAI 07 |
| Doubloons | `tr2-doubloon` | ready in LAI 07's local branch (#137) | LAI 07 |
| Pip | `npc-pip` | exists. `npc-pip-pirate.glb` has no licence and stays "do not ship" | owner, LAI 07 |
| Cues | the 7 Creek cues (`sfx.collect.doubloon`, `sfx.target.commit` and others) plus `sfx.crate.pickup`, `sfx.crate.drop`, `sfx.hold.correct` | the 3 are **new** | LAI 07 |

Every new asset has a stand-in that already works, so no build step waits on a model.

## 7. Dependencies

| Item | Needs | Owner | State | What can be built before it |
|---|---|---|---|---|
| Architecture choice | Owner decision PBB-1 | owner | open | this design |
| J2 sort, J4 share and J5 route scenes and panels | #112 | LAI 01 | content data **merged** (PR #245, `2e71a9d3`: route, sort, share and map-pieces bodies for three bands in `lai/apps/regions/content_drafts/treasure_rush_112.json`); the 3D scenes are open, after the Crocodile Creek owner gate | layout data, the content bodies |
| Landing commits (J4 lids, J5 tiles) | ER-01 (PR #144) and the host wiring from #128 (PR #161) | LAI 04, LAI 01 | **merged** | none |
| Carrying an item (J2, J3) | ER-10 carry and deposit on the avatar (#134). Today only the `PLACE_PLATFORMS` panel carry and `SOCKETS` exist | LAI 04 (Game Engine initiative) | first slice agreed in the capability matrix (2026-12-01, with `returnToSpawn`); not built on `main` `28cdb49a`, no open PR. LAI 04 ranks it the most reused engine gap | panel carry (the accessible route) |
| Standing on a carried crate | a collider that moves with a held object: a collision-model change | LAI 04 (engine decision record) | **dropped from the design** (section 7.1) | n/a |
| Doubloon pickups | #149 | LAI 06 | merged | placements |
| Platforming settings in the host | ER-06 (PR #157, merged); host wiring PR #183 | LAI 04 | **merged**; the parent control is #258 (open) | Standard default |
| The supply cart (J4) | an existing `LOOP` moving platform with the supplies drawn on it (scenery only, never a hazard) | LAI 04 (existing) | exists | everything |
| The crane lift (J2 shortcut) | a signal-raised lift (the Creek geyser lift pattern) | LAI 04 (existing) | exists | everything |
| Sprouts route | LAI-2104S B1 (built) and the LAI-2303 playtest | LAI 04, owner | open | Pathfinder and Explorer first |
| Phaser parity | `phaserParity.test.ts` stays green; `BRIDGE_REPAIRED` keeps its meaning | LAI 01 | green | none |
| Integration | LAI 05 | LAI 05 | n/a | none |

### 7.1 Changes from LAI 04's capability review (2026-12-01)

LAI 04's engine capability matrix (PR #202) found four places where this design assumed engine
work it did not list. Each is now designed onto what exists, so the bay waits only on ER-10 (carry)
and #112:

| Was | Problem (LAI 04) | Now |
|---|---|---|
| J2 crane **swing** as an optional shortcut | Swings (ER-12) are excluded by ADR-059 and ADR-078; it needs an owner decision and an ADR | The crane is a **lift**: a platform the child stands on, raised by a signal (the Creek geyser lift pattern). Optional; the gangplank is the main way |
| J2 **gangplank** ramp | Colliders are boxes only (no slopes) | A **stepped** gangplank: low steps authored as boxes, no jump needed |
| Standing on a **carried crate** | A collider that moves with a held object is a collision-model change | **Dropped.** Crates are carried, not stood on. Fixed crate stacks remain for climbing |
| J4 barrels **rolling down a chute** as harmless props | ER-03 rollers always mean recovery on contact (ADR-078 Proposed) | The supplies arrive on a **looping cart** (an existing `LOOP` moving platform, drawn with the supplies); nothing rolls at the child |

**Against ER-10's first slice (LAI 04, 2026-12-01):** pick up with the action button, hold (speed
and jump set per carryable), deposit into a zone (`ObjectDeposited` once), and return to spawn on
recovery. J2 fits it as it is: each hold is a deposit zone, and Django grades the deposit. J3 needs
one more thing, which LAI 04 has agreed to include in the first slice. The gap zones accept any
plank, because the server, not the zone, decides whether it fits. When Django says a plank doesn't
fit, the host calls `returnToSpawn(objectId)`. The engine then emits
`ObjectReturned{objectId, reason: 'HOST'}` and frees the gap. The "wobbles and pops back" cue plays
for `reason: 'HOST'` only; recovery uses `'RECOVERY'`. A later plank in that gap emits
`ObjectDeposited` again for the new placement. The design is recorded in the ER-10 row of LAI 04's
capability matrix (PR #202); nothing is built until the owner authorizes ER-10.

Not changed: the J1 rocking dinghy is visual rocking on a level box collider, which LAI 04 lists
as supported.

**Progress compatibility (non-negotiable):**
- A child who already repaired the bridge through the old adventure keeps a standing bridge. `BRIDGE_REPAIRED` is read as solved, and J3 opens as practice for them.
- `TIDE_GATE_SET` and `COVE_TIDE_TUNNEL_FOUND` stay as they are.
- No history is rewritten. This follows LAI 06's Phase 3 rule (`INTERACTIVE_LEARNING.md` §4.3): the old stage's key carries over, replay is practice and rewards are granted once.

## 8. Proposed tickets (each its own reviewable PR, after #112 is stable)

1. **PBB-A Architecture and layout v1:** the Place and Area per PBB-1; the engine bridge; J1 and the walking routes; checkpoints and water recovery; parity tests green.
2. **PBB-B Moonlight Bridge in the world (J3):** PLACE_PLATFORMS content for three bands; `BRIDGE_REPAIRED` compatibility; retire the panel adventure as the default (kept until the owner accepts, PBB-4).
3. **PBB-C Cargo wharf (J2):** SORT_ITEMS content on the #112 scene.
4. **PBB-D Provision pier (J4):** SHARE_ITEMS content; landing on barrel lids.
5. **PBB-E Explorer sea map (J5):** NAVIGATE_ROUTE content; the floor grid.
6. **PBB-F Collectibles, Pip story points and polish:** doubloons, gem and cues.
7. Owner playtest (LAI 05 integration).

The original LAI-2202 items stay in scope: the jumping decision LAI-JMP-01b (answered by this
design: jumping is enabled, with no required jump), the Sprouts route and the Phaser parity.

## 9. Owner decisions needed

| # | Question | Options | Recommendation |
|---|---|---|---|
| PBB-1 | Where do the bay's 3D Area puzzles live, given that its Place's one Area is Treasure Cove? | **A.** A new Place, "Pip's Shipyard" (`pirate-shipyard`), with its own Django Area, entered from the bay manifest (the ADR-073 and Crocodile Creek pattern). The bay manifest stays as the front door. **B.** Move Treasure Cove to its own Place and give the bay a Django Area (it touches the accepted cove and children's cove progress). **C.** Keep the bay as a TypeScript manifest and stay with panel adventures (fails the principles) | **A**: no change to Treasure Cove; reuses the Creek pattern; reversible |
| PBB-2 | Does the redesigned bay join the Treasure Rush 2.0 story (the shipyard that builds the Sunstone voyage ship), or stay its own MVP story? | join / stay separate | Stay separate for now and add a light link later. Shipwreck Run already owns "repair the ship" |
| PBB-3 | J5 for Explorers only, or also an easier map for Pathfinders? | Explorer only / both | Explorer only first |
| PBB-4 | When does the in-world bridge replace the panel adventure as the default? | after the owner playtest / at merge | After the owner playtest; keep the panel adventure reachable until then |
| PBB-5 | Whether route planning needs its own catalog skill or stays the `position-and-direction` objective under an existing skill | new skill via LAI 06 / objective only | Objective only; LAI 06 decides |

## 10. Acceptance criteria (for the built bay, not this document)

- Each job is playable and fun with no learning step (owner playtest), and the learning is done by playing it. No quiz panel opens unless the child chooses the accessible panel.
- Every band can finish every required job without jumping.
- Django grades every answer. The engine emits typed events only. No engine `.ts` imports React, Django clients or AWS.
- Old progress is honoured (`BRIDGE_REPAIRED` and the others). No duplicate rewards. Replay is practice.
- Pip never follows.
- No time limits, lives or shaming. A splash recovers gently.
- `phaserParity.test.ts` stays green until LAI-2304.
- Unit tests by path, Django on PostgreSQL 18, then browser checks and the owner playtest at integration.
