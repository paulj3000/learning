# Crocodile Creek: Treasure Rush 2.0 vertical slice

- **Status:** Increment 1 (PR #147) and layout version 2, answering the number stones by landing (#128, PR #161), are merged. Layout version 3, the pads by bouncing and the bells by a head bump, is on `feature/tr2-creek-increment-3`. Not owner-accepted; not playable as the full slice yet.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30
- **Related ADRs:** ADR-033, ADR-041, ADR-047, ADR-059, ADR-063, ADR-073
- **Related tickets:** GitHub #136 (slice), #128 (stone landing), #133 (epic), #134 (engine), #135 (scoring), #137 (assets); Trello #288 (TR2-02)
- **Canonical sources:** `docs/TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md` (on the design branch, PR #138); [PIRATES_LEAP.md](../PIRATES_LEAP.md); [PLATFORMING.md](../PLATFORMING.md)

Crocodile Creek is its own Place (`crocodile-creek`) with its own 3D Area. This follows owner
decision O-1 and the Heart of Firepeak precedent (ADR-073). Treasure Cove is not read or changed.

## What increment 1 builds (existing engine components only)

| Piece | Where | Notes |
|---|---|---|
| The Place and the reward rule | `react/src/features/content-export/crocodileCreekContent.ts` (export) | The rule `reward-crocodile-creek-chest` grants the existing Palm Grove Pearl (O-8). No new keepsake |
| Layout, version 1 | `lai/apps/regions/crocodile_creek_layout.py` | 40 x 64 m Area with four sections, zones and readable-aloud messages. It has two gates that open on world changes, two ravine walls, two jumpable low logs, eight solid trees, and the drawn water |
| Engine bridge | Same module, `engine_bridge()` | Uses `gameplay.checkpoints` (5 checkpoints and the treasure goal), `gameplay.hazards` (creek and grotto pool water, each with a checkpoint), `gameplay.jumpChallenges` (3) and `gameplay.platforms` (33, of which 13 are REQUIRED stairs and ledge; 35 with the two decoy stones of version 2) |
| Platforms | Same module | Five number stones (optional jump route), two lily rafts and a raft islet, three bounce pads (B1 to B3) and the canopy (treehouse, rope-bridge planks, canopy ledge). Also Snappy's bridge (appears on the stones' key), the ravine stairs, the waterfall ledge, the grotto stairs, the geyser lift and the falls ledge |
| Learning targets | Placements | The number posts on the reed walk (L1), the pattern pads on the waterfall ledge (L2) and the grotto bells (L3). Each is answered with today's action button |
| Three puzzles | `lai/apps/regions/crocodile_creek_content.py` | L1 `ORDER_SEQUENCE` `PATH`, L2 `CHOOSE_ANSWER` `CARDS`, L3 `ORDER_SEQUENCE` `SWITCHES`. Every band has three or four variants, hints and catalog skills, and every option has a symbol |
| Snappy's chest | `TreasureChest` `cc-snappy-chest` | Opens by itself when L3 is solved (lock reason `PUZZLE`). Its per-band challenge is only a fallback if L3 is unpublished |
| Seed and publish | `crocodile_creek_seed.py`, `crocodile_creek_publish.py`, commands `seed_crocodile_creek` and `publish_crocodile_creek` | Create-only, DRAFT, upgraded by version. Publishing is development-only |
| Snapshot | `lai/apps/regions/crocodile_creek_scene.json` | Loaded by the Vitest region test; kept equal to the seed by a Django test |

The walking route needs no jump and no ride, so the jumping standard's rule 3 holds:
- the reed walk runs along the dry east bank;
- stairs climb to the waterfall ledge and descend into the grotto;
- the bells stand on the grotto floor.

Moving platforms, bounces and the canopy are optional fun, as the engine requires.

## Version 2: answering the number stones by landing (#128)

| Piece | Where | Notes |
|---|---|---|
| Stone targets | `crocodile_creek_layout.stone_targets()`, the bridge's `gameplay.targets` | Stone `cc-stone-a` to `-e`, each `via: ['LAND']`, with its reed-walk post as the `entityId` (the answer alias). The engine reports `PlayerLandedOn` after the commit time (0.5 s on Standard); a fall, a mid-air brush, a ride or a recovery never commits (ER-01) |
| The puzzle layer | `react/src/features/region-play/gameplayCommits.ts`, `AreaPuzzleLayer` | A landing makes the post's action-button choice **without opening a panel**. The full order goes to the server with `commitMethod: 'LAND'` (analytics only). A wrong order clears the lit stones with a kind word, and the band's hint once it is due; the child stays where they are and loses nothing. On replay a right order is practice: a kind word, no reveal |
| Number marks | Placements `cc-stone-a-mark` to `-e-mark` (SCENERY, asset `tr2-stone-mark`, stand-in MARKER), scene key `answerMarks` | Each stone shows its post's label and glow. Marks have no collider and nothing to touch |
| Decoy stones | `cc-stone-decoy-1`, `-2` (`DECOY_STONES`) | Two plain stones west of the line: another way across, never an answer |
| Version | `CREEK_VERSION = 2` | `upgrade_crocodile_creek` writes the new spatial keys (`engineBridge`, `answerMarks`) into a v1 region; the seed creates the new placements; nothing authored changes |

Every band can still answer from the reed walk with no jump (the posts and the panel, as in
increment 1); both routes make the same submission. A stone this band does not use (stones D and E
for a Sprout) is unlabelled, and landing on it is only movement. The pads (BOUNCE) and bells
(BUMP) follow in the next increment.

## Version 3: the pads by bouncing, the bells by a head bump

| Piece | Where | Notes |
|---|---|---|
| Pad drums | `cc-pad-a-drum` to `-c-drum` (`PAD_DRUM_IDS`), engine bounce platforms on the waterfall ledge under each pattern pad | 0.45 m tall: above the 0.25 m step, so walking the ledge never bounces a child by accident, and below the 1.2 m jump. Bounce 1.4 m. Each is a `gameplay.targets` entry `via: ['BOUNCE']` whose `entityId` is its pad |
| Drum marks | `cc-pad-a-mark` to `-c-mark` (SCENERY, `tr2-stone-mark`), in `answerMarks` | Show the pad's label and glow on the drum top |
| Bell coconuts | `cc-bell-a-coconut` to `-c-coconut` (`BELL_BUMP_IDS`), hanging 1.3 m in front of each bell, bottom at 2.15 m | A child walks under freely (1.7 m body plus margin); a plain jump bumps it. Each is a target `via: ['BUMP']` whose `entityId` is its bell |
| The puzzle layer | `AreaPuzzleLayer`, `gameplayCommits.landOn` | `PlayerBouncedFrom` and `PlayerBumpedHead` make the action button's choice, as a landing does, with `commitMethod` `BOUNCE` or `BUMP`. A pad pick goes at once. Bouncing again on the pad just answered is play and sends nothing; a wrong pick keeps its mark so a child bouncing on that drum is never graded again |
| Head bumps on the bridge | PR #164 (LAI 04): the location engine's `onHeadBumped` hook | Until #164 merges, a bump is silent on the live bridge; the bells are answered with the action button, as in increment 1 |

The pads and bells keep their action button, so every band still answers with no jump. Missing a
drum or a coconut is only movement: nothing is sent and nothing is graded.

## Version 4: the doubloons

| Piece | Where | Notes |
|---|---|---|
| 20 doubloon placements | `cc-doubloon-01` to `-20` (`DOUBLOON_IDS`), COLLECTIBLE, asset `tr2-doubloon`, at `DOUBLOON_SPOTS` | Each has its own pickup change key (`CROCODILE_CREEK_DOUBLOON_01`...) and `pickup_category` DOUBLOON: no reward rule, no item, no coins, never a star goal (O-5, TR2-06). Created by the seed (create-only) |
| Touch to pick up | the bridge's `gameplay.collectibles` (radius 0.6 m, reach 0.9 m), forwarded as `CollectiblePickedUp` (LAI 04, PR #181) | Region play hides the coin at once and records it with the existing pickup API: quiet, one request at a time, with one re-read when the queue is empty. Ids already collected, or already sent this visit, are ignored |
| The action button | the same placement's "Pick up" | Every ground coin can be picked up without a jump; the arcs' top coins and the canopy are optional |
| Drawing | `instancedPickups: true` in the scene, the new COIN look | One instanced batch; a gold coin primitive until `tr2-doubloon` is delivered (LAI 07, #178) |
| The count | `RegionPlayCompanion`, `doubloonCount` | "Doubloons: N of 20" from the server's `doubloons` (`found`, `total`). A label, never a score; nothing is shown in an Area with no doubloons |
| Platforming setting | `scene.platformingBySetting = {}` (ER-06, LAI 04, PR #183) | The child's setting gives the targets their commit time (Relaxed 0.8 s, Standard 0.5 s, Challenge 0.4 s) |

## Version 5: visible gates and walls, the secret tunnel and cavern

| Piece | Where | Notes |
|---|---|---|
| Gate drawings | `cc-gate-*-look` (SCENERY, `tr2-gate-curtain`), stand-ins with `hiddenWhenChangeKey` | The reed fence (shallows), the waterfall curtain and the cavern's little falls. Each goes when its key removes its collider, so nothing the child bumps into is invisible |
| Rock faces | `<wall id>-rock` (SCENERY, `tr2-ravine-rock`, BOX stand-in in rock grey) | Drawn over every always-solid wall, exactly its collider's footprint (the ROCK boulder shape drew a 14 m wall short and 2.5 m thick) |
| The secret tunnel | A 2 m gap (`TUNNEL_MOUTH`, x -16 to -14) in the ravine's west wall | Ground level, no jump. Breakable crate C4 covers it once crates are authored (needs LAI 04's #185) |
| The hidden cavern | `CAVERN` (x -20 to -10.6, z -23.4 to -16.3), its walls, the glow-moss floor, zone `cc-zone-cavern` | Entering it is the discovery: "A secret cavern!..." Its door into the grotto, `cc-gate-cavern`, opens with the waterfall (`CROCODILE_CREEK_WATERFALL_OPEN`), so the cavern is never a way round the pattern pads |

## Version 6: crates, the Bouncing Coconut, the rolling logs

| Piece | Where | Notes |
|---|---|---|
| Crates C1, C3, C4 | `gameplay.breakables` (`CRATES`) | Each breaks by a jump onto its top (STOMP) or the action button within 1 m (ACTION). C1 is the trailhead tutorial crate; C3 sits on the treehouse; C4 fills the tunnel mouth, so the secret starts with a crate to break. None opens a required way. Drawn by LAI 04's bridge crate view (#185) |
| The Bouncing Coconut | `gameplay.abilities` (`bouncing-coconut`, granted by the engine collectible `cc-bouncing-coconut` on the treehouse), its scenery stand-in | While the child is up in the canopy (feet above 3 m) the jump reaches 2.2 m. It fades when they leave; no timer; never needed for progress. Applied to the live controller by LAI 04's #167 |
| The high nest | Platform `cc-high-nest` (top 5.5 m), the gem scenery, zone `cc-zone-high-nest` | 2 m above the canopy: out of reach without the coconut, in reach with it. Reaching it is the discovery (no reward, no pickup) |
| The rolling-log lane | `gameplay.rollers` (`cc-log-roller-1`, lane `cc-log-lane`) across the ravine floor at z -13.6, rolling west from x -7 to -18.5 | Optional (the way to the tunnel). A 1.5 s warning before every roll, 2 m/s, 0.6 m tall (a plain jump clears it). A touch returns the child to the ravine floor checkpoint (`cc-cp-ravine`, (-11, -10), the engine's widest 6 m trigger, on every way to the lane, so a child who crossed by the reed walk or the rafts is never sent back over the creek): no damage, nothing lost, never a wrong answer. It is listed before Snappy's Rock, so a returning child still resumes at Snappy's Rock. Drawn by #185 |

The bridge hides the coconut stand-in (the same entity id) when the coconut is picked up, and
the action button with nothing in focus breaks the nearest crate in reach (both in LAI 04's
#185). Relaxed resting the logs (`platformingBySetting.RELAXED.hazards` switching the roller off) is
authored once LAI 04's #192 is on main; before it, the manifest would be refused. A test
validates the manifest with its setting variants carried.

## Version 7: acceptance fixes

From LAI 05's browser acceptance of the candidate: the ravine checkpoint `cc-cp-ravine` is the
logs' recovery point (above), and the rock faces are drawn as boxes the size of their colliders.
The version moves so a region already seeded at v6 gets both on the next seed.

## Sound (Creek region audio)

| Piece | Where | Notes |
|---|---|---|
| Ambience per zone | `REGION_AUDIO['crocodile-creek']` (`react/src/features/region-play/audio/regionAudio.ts`) | Trailhead and shallows: `ambient.treasure_rush.creek`. Ravine and high nest: `.jungle`. Grotto: `.waterfall`. Cavern: `.cave`. Before this, the Creek fell back to the cove's ocean |
| Moments | `CROCODILE_CREEK_MOMENT_SOUNDS` | The cove's sounds, plus `doubloonCollect` (`sfx.collect.doubloon`), `targetCommit` (`sfx.target.commit`, a stone or pad counting as the child's choice) and the bells ringing (`switchFlip`: `sfx.bell.ring_2`). Recovery is `sfx.water.splash` |
| Not yet | | Crate break, power-up and log warning cues need the bridge's forwarded `BreakableBroken`, `AbilityGained` and `RollerTelegraphed` (LAI 04's #181) on `main` |

Every cue is optional and silent until LAI 07's audio is published (#178 adds the creek and
waterfall ambience ids). No Django change: the cue ids are already in the catalogue.

## What waits, and on what

| Design element | Waiting on |
|---|---|
| Answering a bell by a head bump on the live bridge | PR #164 (LAI 04, the bridge host's head-bump hook). The pads by bouncing work today (version 3) |
| Breakable crates drawn and broken by the action button on the live bridge | LAI 04's PR #185. The crates are version 6 data |
| Rolling logs drawn on the live bridge, and off for Relaxed | LAI 04's PRs #185 (the view) and #192 (the setting switch, then a small LAI 01 follow-up). The lane is version 6 data |
| The Bouncing Coconut on the live controller, and its stand-in vanishing on pickup | LAI 04's PRs #167 and #185. The coconut, its zone and the high nest are version 6 data |
| Doubloons picked up by touch on the live bridge | PR #181 (LAI 04) forwards `CollectiblePickedUp`. The placements, count and action-button pickup are version 4 |
| Relaxed, Standard and Challenge tuning (the commit time: 0.8, 0.5, 0.4 s) | PR #183 (LAI 04, ER-06 host wiring). The scene key is authored in version 4 |
| The trail portal from Treasure Cove's creek ford | A Treasure Cove layout change (`treasure_cove_layout` version 11), flagged to LAI 05 first |
| Pip at the trailhead | A story-point placement in Pip's NPC release. Not added: Pip's current dialogue is the cove's |
| Models and sounds (stand-ins now: MARKER posts, SWITCH pads, LANTERN bells, ANIMAL Snappy) | #137 and #178 (LAI 07). The Creek's region audio is wired |

## Commands (local development)

```bash
cd lai
../.venv/bin/python manage.py load_content
../.venv/bin/python manage.py seed_crocodile_creek
../.venv/bin/python manage.py publish_crocodile_creek
../.venv/bin/python -m apps.regions.crocodile_creek_seed   # rewrites the snapshot after a layout change
```

## Tests

- `lai/apps/regions/tests/test_crocodile_creek_layout.py` (no database):
  - the server and bridge checks;
  - platform limits;
  - static required route;
  - checkpoints on open ground;
  - a checkpoint for every hazard;
  - solid gates;
  - jumpable logs;
  - learning targets on the walking route;
  - stairs;
  - walking routes for required jumps;
  - doubloons as data only;
  - copy;
  - the snapshot equals the seed.
- `lai/apps/regions/tests/test_crocodile_creek_content.py` (no database): story order, keys and the reward; variants, hints and symbols; band sizes; catalog skills; no em dashes; no dialogue in parameters.
- `lai/apps/regions/tests/test_crocodile_creek_play.py` (PostgreSQL):
  - seed and publish;
  - the seed is create-only;
  - an upgrade keeps authored copy and staff tuning;
  - all three puzzles in order for every band;
  - wrong tries open nothing;
  - the chest opens by itself with the Pearl;
  - no second Pearl;
  - replay is practice;
  - 401 and cross-family 404;
  - the bootstrap.
- `react/src/features/content-export/crocodileCreekContent.test.ts`: integrity, the Place, the Pearl rule and no new keepsake, distinct keys, copy.
- `react/src/features/region-play/crocodileCreekRegion.test.ts`: the manifest validates; the engine-bridge capabilities; learning targets bound and drawn; the bridge mounts with nothing refused; a creek splash returns the child to the bank; a stone is safe.

## Pip's trailhead story point (draft for his NPC release)

Status: **draft, not applied.** Pip's NPC release is NPC Manager content (`lai/apps/npcs/pip_content.py`,
`seed_npc_pip`), a coordination hotspot, so this is written here for review before it changes his
release. The cove placement (`cove-pip`) is unchanged.

| Field | Draft value |
|---|---|
| NPC | `pirate-pip` (the same NPC; a second placement, as Firepeak's Kindle has two spots) |
| Place | `crocodile-creek` |
| `placement_key` | `creek-trailhead` |
| Position | (-4.0, 25.5), west of the trailhead path. The low logs are west of x 1.5 and the walk-round route is on the east side, so Pip never blocks a route |
| Facing | South (+z), toward the child arriving at the trailhead checkpoint (0, 28) |
| Behaviour | `STATIONARY`, `facePlayer: true`. Reactions: `adventure.started` wave, `treasure.found` and `adventure.completed` celebrate (Wave until a Celebrate clip exists, #124). **No `FOLLOW`, no `GUIDE`**: Pip never follows, runs alongside or teleports with the child |
| Interaction radius | 2.5 m (as at the cove) |
| `spawn_conditions` | none: he always stands at the trailhead in this Place. His lines change by world change instead (below) |

Dialogue nodes (short, readable aloud, no em dashes, nothing private asked, no time pressure):

| Node | Shown when | Sprouts | Pathfinders and Explorers |
|---|---|---|---|
| `creek-welcome` | No `CROCODILE_CREEK_STONES_CROSSED` | "Ahoy! Snappy needs help. Hop over the logs, or walk round them!" | "Ahoy! Grumblebeard's crew knocked Snappy's stepping stones out of order. Jump the logs, or walk round them, and help Snappy cross the creek." |
| `creek-how-to-jump` | Child asks "How do I jump?" | "Press Jump to hop. You can walk round too." | "Press Jump to hop over a log. You can always walk round instead." Add "Hold Jump for a bigger jump" only once ER-05 (jump cut) is on |
| `creek-hint` | Child asks for a hint | "Look at the sign by the water. Find the first one!" | "Look at the creek sign. It tells you which number comes first." |
| `creek-onward` | `STONES_CROSSED` present, `TREASURE_FOUND` absent | "Snappy's bridge is up! Up the steps you go!" | "Snappy's bridge is up! Climb the ravine steps, or bounce up to the treehouse." |
| `creek-well-done` | `CROCODILE_CREEK_TREASURE_FOUND` present | "You found Snappy's treasure! Hooray!" | "You found Snappy's treasure. Well done, explorer! The trail back to the cove is open." |
| `creek-again` | Treasure found, a later visit | "Back again? The stones have new numbers!" | "Back for another go? The stones have new numbers today. Nothing to win twice, just fun." |

Optional `puzzleLine` nodes (intro and completeMessage) for `cc-number-stones`, `cc-pattern-pads`
and `cc-grotto-bells` can be added to the same release; until then each puzzle's title is its
intro, as in the cove.

## Cove-to-Creek trail portal: clearance request (LAI 05)

The portal changes the accepted Treasure Cove, so it is not built until LAI 05 (and the owner)
clear it. It has two parts:

1. **Cove layout version 11** (`lai/apps/regions/treasure_cove_layout.py`): a "Jungle trail"
   portal placement beside the existing creek ford (`CREEK`, the grove path), clear of the stage 2
   stones and Snappy's stand-in. No existing collider, placement, chest or puzzle moves; children's
   progress is unchanged; the five-stage cove and its owner QA (#258) keep working.
2. **Host handling of the engine's existing portals.** The engine bridge already has
   `gameplay.portals` (`game/src/components/portals.ts`): a portal emits
   `PortalRequested { portalId, targetAreaId }` (or `PortalBlocked`), as Firepeak's return lift
   does. The cove and the course each get one portal on the existing seed path (out:
   `targetAreaId: "crocodile-creek"`; back: `"treasure-rush-cove"`). LAI 01 adds the region-play
   handling: on `PortalRequested`, navigate to `locationWorldPath(childId, targetAreaId)`
   (`runtime/locationWorldPath.ts`, on `main`; the route takes the Area id, so no Place lookup and
   no engine change). The "Take the jungle trail" prompt reuses the existing focus and action
   prompt, as chests do. LAI 04 reviews; any change to `portals.ts` (none expected) goes to LAI 04
   first (agreed 2026-11-28).

Until both are cleared, a child reaches the course from its Place in the Realm UI.

## Increment 2 plan (toward the slice gate, Trello #285)

| Gate item | Dependency | Owner of the dependency | What LAI 01 builds before it merges |
|---|---|---|---|
| Answering by landing, bouncing or bumping | ER-01 (merged, PR #144); PR #164 for bumps on the bridge | LAI 04 | **Stones done in version 2 (#128). Pads and bells in version 3** |
| Breakable crates (obstacle type 2) | ER-02 | LAI 04 | Crate spots (the trailhead tutorial crate, the treehouse crate, the ravine-wall stack) as data; the tunnel mouth stays a solid wall until breakables exist |
| Rolling logs (obstacle type 3) | ER-03 and ADR-078 (PR #139) | LAI 04 | The log lane, the chute position and the three safe alcoves as geometry now (the alcoves are useful nooks even without logs); the logs stay static |
| Doubloon trails | #141 (security fix), then the `DOUBLOON` pickup category (#135, regions 0011) | LAI 06 | The 20 spots are already data (`DOUBLOON_SPOTS`); a placement builder and its tests are prepared, not called |
| The Bouncing Coconut | ER-04 | LAI 04 | The high-nest ledge and the canopy zone that scopes it, as geometry |
| A secret | none for the cavern itself; ER-02 for the crate-covered entrance | (LAI 04 for ER-02) | **Build now:** the tunnel and secret cavern geometry with an `exploration.discovery.found` zone, entered from behind the waterfall edge; ER-02 later hides the main entrance behind crates |
| Decoy stones | ER-01 (merged) | LAI 04 | **Done in version 2 (#128)** |
| The cove portal | LAI 05 and owner clearance (the engine portals already exist; LAI 01 adds the host handling, LAI 04 reviews) | LAI 05 | Nothing in the cove until cleared (see above) |
| Pip at the trailhead | Review of the draft above (NPC release) | NPC Manager owner, owner | The draft above; apply it to Pip's release once reviewed |
| Platforming settings tuning | ER-06 and the settings storage (#135) | LAI 04, LAI 06 | Per-setting values from the design, section 9, as data |
| Models and sounds | #137 | LAI 07 | The 7 Creek cues are listed in `treasure_rush_cues.py`; stand-ins stay |

Swings and vines are not planned: they await an owner decision.

