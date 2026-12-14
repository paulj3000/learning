# Realm asset manifests and the prioritized missing-asset inventory (LAI 07, 2026-12-05)

Status: **inventory, waiting on owner decisions.** Written for the owner's Wave 2 brief (LAI 07,
Priority 1, "Realm asset sourcing"), against baseline `main` `ef353c78`. It is documentation only:
nothing was bought, commissioned, generated, imported or published to write it.

It covers every realm a child can enter on `main`, then the realms that are cards or Phaser only.
For each realm it records what the realm actually uses, what is a stand-in, and what is missing.
Missing assets are ranked in one list (section 1), with the fields the brief asks for.

Companion documents:
- audio per cue: [audio/AUDIO_READINESS_REPORT.md](audio/AUDIO_READINESS_REPORT.md) (PR #255);
- licences: [ASSET_LICENSING_REPORT.md](ASSET_LICENSING_REPORT.md) (this PR);
- candidates with URLs: [audio/ASSET_SOURCING_SHEETS.md](audio/ASSET_SOURCING_SHEETS.md) (PR #243);
- animation, scale and naming gaps: [ASSET_REALM_GAPS_AUDIT.md](ASSET_REALM_GAPS_AUDIT.md) (PR #246);
- decisions: [ASSET_OWNER_DECISIONS.md](ASSET_OWNER_DECISIONS.md), D1 to D23 (PR #249).

Where a document is still in an open PR, the link resolves once that PR is integrated.

## How assets reach each realm

| Realm kind | Models come from | Audio | Consequence |
|---|---|---|---|
| **Django-served Areas**: Treasure Cove, Crocodile Creek, Heart of Firepeak, Firepeak Volcano, North Pole village | The Asset Library, by asset id (the resolver). A missing id draws a stand-in shape. | The Sound Manager, through `REGION_AUDIO` (four registered; Firepeak Volcano borrows Treasure Rush's) | Publishing an asset in the Asset Library changes what the child sees |
| **Source-controlled manifests**: Welcome Harbor, Pirate Builder Bay scene, Wonderwild Forest, Storykeeper Castle, Clockwork Harbor, Dragon's Sanctuary, Writing Room, Fossil Ridge Camp | Bundled files in `react/public/models/` only (`region-play/regionAssets.ts:43-53`). Only collision profiles come from Django. | None, except the castle's own hook (`useCastleAudio`). The others are silent. | **A new Asset Library model has no effect here** until the realm moves to the Django path or the loader changes (engine or region-owner work, not LAI 07) |
| **Cards or Phaser only**: Creature Care Cove, Bolt's Workshop, and the Phaser twins of the source-controlled realms | Art drawn in code | None | Out of scope for model sourcing until a 3D scene exists |

Most bundled models are generated from primitive shapes by `scripts/generate-world-assets.ts` (112
files). They are original, so they need no licence. This inventory counts them as
**existing and assigned** but **placeholder quality** where a document says so:
- `docs/engineering/game-engine/phaser-retirement-audit.md:138`: "placeholder-quality scenery
  until LAI 07 models";
- `docs/MODELS_NEEDED.md`: "Still needed: Nothing" for the harbor. That file is stale; see
  section 4.

Whether primitives are acceptable for launch is an owner call. It is open question Q1, and it is
not a D item yet.

## 1. Prioritized missing-asset inventory

Priorities:
- **P0** blocks an adventure's acceptance or the release, for adventures on `main` that are
  playable or in Owner QA (Treasure Rush, Storykeeper Castle, Heart of Firepeak, North Pole);
- **P1** is a weak stand-in in a playable realm, or a licence risk;
- **P2** is future, parked or design-only work.

The owner may re-rank: launch scope per realm is the owner's.

Every row prefers CC0. Purchases are under $5 and only with owner approval; none is recommended.
"Sheet" means `ASSET_SOURCING_SHEETS.md` in PR #243, which has the per-item URLs for grouped rows.

Column shorthand:
- **Anims** = required animations;
- **Licence** = the licence requirement;
- **Reuse** = the existing reusable alternative;
- **Price** = the price, if a purchase option exists.

### 1.1 P0

| # | Realm | Adventure | Asset id | Type | Intended use | Anims | Scale | Licence | Reuse | Source URL | Price | Blocking dependency |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Treasure Rush | Treasure Cove, Pirate's Leap, Creek | `music-treasure-rush-explore` | Audio, music loop | Exploration theme | – | 60–120 s seamless | CC0 or commission | None | https://opengameart.org/content/a-sailors-chant | $0 (alt. $4.99 pack) | **D1**; listening pass; D10 |
| 2 | Treasure Rush | same | `music-treasure-rush-puzzle` | Audio, music loop | Rune puzzle theme | – | 30–90 s | CC0 or commission | Explore track | https://opengameart.org/content/happy-lullaby-song17 | $0 | D1; D10 |
| 3 | Treasure Rush | same | `music-treasure-rush-victory` | Audio, sting | Quest complete | – | 3–8 s | CC0 or commission | None | https://freesound.org/s/706753/ | $0 (alt. $4.99) | D1; D10 |
| 4 | Treasure Rush | all | 33 sourced cues (two packs) | Audio | Every required effect and bed | – | – | CC0 (checked, pinned) | – | `docs/ASSET_LICENCES.md` audio rows | $0 | **D10** (shared publication only) |
| 5 | Storykeeper Castle | shipped castle (SC-R06, Trello #165) | 8 room beds, 8 effects (castle-owned cues) | Audio | Room beds, book, page, door, hint, artifact | – | Beds 30–60 s | CC0 | Shared learning and reward cues (sourced) | Sheet section 3 (per cue) | $0 (alt. $1–5 packs, sheet section 5) | **D3**; D10 |
| 6 | Storykeeper Castle | same | 2 music tracks (explore, story) | Audio, music | Castle themes | – | Loops | CC0 or commission | None | Sheet section 3.2 | $0 (alt. $4.99) | **D4**; D10 |
| 7 | Storykeeper Castle | SC-R05-F (Trello #332) | `npc-professor-orion` | Model, rigged character | Professor Orion | Idle, Talk (plus Wave, Point) | About 1.7 m | CC0 with proof (D20) | `npc-professor-ticktock` stands in | https://opengameart.org/content/lowpoly-rpg-characters | $0 (B: $3.99) | **D5**, D20, D21 (Talk retarget) |
| 8 | Storykeeper Castle, Dragon's Sanctuary | SC-R05-F; Sanctuary | `ember-dragon` (model behind it) | Model, rigged | Ember | Idle, Talk, Celebrate (Sanctuary wants 13 clips) | Small, round | CC0 with proof | `npc-pip` stands in (Sanctuary) | https://poly.pizza/m/3rUm1cN3yp | $0 | **D6**, D20 |
| 9 | Heart of Firepeak | Heart of Firepeak | `firepeak-flint` | Model, rigged | Explorer guide | Idle, Walk, Talk, Wave, Point, Celebrate | 0.6 × 1.7 × 0.5 m | CC0 with proof | Stand-in box | https://poly.pizza/m/5EGWBMpuXq | $0 | **D21** (Talk, Point), D20; LAI 03 clip contract (`fix/npc-clip-contract`) |
| 10 | Heart of Firepeak | same | `firepeak-kindle` | Model, rigged | Flame spirit | Idle, Talk, Celebrate, ReactHappy | 0.5 × 0.9 × 0.5 m | CC0 with proof | Stand-in box (resize) | https://poly.pizza/m/Iip30bDHmu (recolour proxy) | $0 | D21, D20; visual approval (no CC0 flame spirit) |
| 11 | Heart of Firepeak | same | `firepeak-professor-basalt` | Model, rigged | Volcanologist | Idle, Talk, Point, Celebrate | 1.7 m | CC0 | Stand-in box | https://opengameart.org/content/animated-characters-pack | $0 | D21 |
| 12 | Heart of Firepeak | same | `firepeak-cinder` | Model, rigged | Forge keeper | Idle, Talk, Point, Celebrate | 0.7 × 1.6 × 0.6 m | CC0 with proof | Stand-in box (resize) | https://poly.pizza/m/Yg2bQZO6Hj | $0 | D21, D20 |
| 13 | Heart of Firepeak | same | `firepeak-ignis` | Model, rigged | Stone guardian | Idle, Talk, Wave, Celebrate | 1.2 × 2.4 × 1.0 m (owner to confirm over 2 m) | CC0 with proof | Stand-in box (resize) | https://poly.pizza/m/BldaiPtyJa | $0 | D21, D20; visual approval |
| 14 | Firepeak Volcano | Volcano | `firepeak-professor-ember` | Model, rigged | Professor Ember | Idle, Talk (Celebrate optional) | 0.6 × 1.7 × 0.5 m | CC0 | Stand-in | https://opengameart.org/content/animated-characters-pack | $0 | D21 |
| 15 | Heart of Firepeak | same | 19 Firepeak cues | Audio | 2 music, 7 beds, 9 effects, 1 greeting | – | `docs/firepeak/FIREPEAK_AUDIO_INVENTORY.md` | CC0 or owner-made | Shared jump, land and footstep cues | Not yet sourced (a sheet comes after D22) | $0 | **D22**; GitHub #229 fix (LAI 03); D10 |
| 16 | North Pole | Missing Christmas Star | `north-pole-santa` | Model, needs a rig | Santa | Idle, Walk, Talk, Wave, Point, Celebrate | 0.8 × 1.85 × 0.8 m | CC0 with proof | Stand-in box | https://poly.pizza/m/KtbHdsr07s (unrigged) | $0 | D21 (rig plus clips, about a day) |
| 17 | North Pole | same | `north-pole-mrs-claus` | Model, rigged | Mrs Claus | same six | 1.7 m box | CC0 | Stand-in box | https://opengameart.org/content/animated-characters-pack | $0 | D21 |
| 18 | North Pole | same | `north-pole-elf-*` (7, one rig) | Model, rigged | Workshop elves | same six | 0.6 × 1.2 × 0.6 m | CC0 | Stand-in box (resize) | same UACP pack (`Elf`) | $0 | D21 |
| 19 | North Pole | same | `north-pole-reindeer-calf` (Snowball) | Model, rigged quadruped | Snowball | Idle, Walk, Run, Jump | 0.5 × 1.1 × 1.2 m | CC0 with proof | Stand-in box (resize) | https://poly.pizza/m/T6Cs7tmMHJ | $0 | D20 (clip renames only) |
| 20 | North Pole | same | About 25 North Pole cues | Audio | 3 music, 9 beds, 12 effects, 1 greeting | – | `docs/north-pole/NORTH_POLE_AUDIO_INVENTORY.md` | Original, CC0 or licensed; seasonal rules | None | Not yet sourced (after D23) | $0 | **D23**; GitHub #229 fix; D10 |

### 1.2 P1

| # | Realm | Adventure | Asset id | Type | Intended use | Anims | Scale | Licence | Reuse | Source URL | Price | Blocking dependency |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 21 | All realms with play | Every course | Player avatars: ROBOT, DRAGON, FOX, OTTER, OWL, MERMAID | Models, rigged | The child's avatar | Idle, Walk, Jump (Run optional) | 1.2–1.5 m, ground pivot, +Z | CC0 with proof, or commission | Procedural explorer | Sheet section 4.5 (ROBOT https://poly.pizza/m/QCm7qe9uNJ) | $0 (commission for the weak fits) | **D8**, D20; LAI 04 for the quadruped FOX; LAI-JMP-01c (Trello #132) |
| 22 | Treasure Rush | Crocodile Creek | `tr2-snappy` | Model, rigged | Snappy the crocodile | Idle (sleep), ReactHappy, Activate (roll into a bridge), Celebrate | About 3 m long | Commission (every CC0 crocodile found is CC-BY) | ANIMAL stand-in | None under CC0 | Commission | **D7** |
| 23 | Treasure Rush | Pirate's Leap | `sfx-player-footstep`, `sfx-platform-activate`, `-move`, `-stop`, `-plate`, `sfx-platform-goal` | Audio (optional) | Movement and platform polish | – | Under 1 s | CC0 | Silence (safe) | Sheet section 2.3 | $0 (alt. $1.35–3.49) | **D2** (import held) |
| 24 | Treasure Rush | Pirate's Leap feather reward | `feather` replacement | Model | Feather reward | – | Small prop | CC0 | `feather` (CC-BY, held); the procedural feather in play | No candidate recorded yet: the 2026-12-07 session had no web access. The Pixor lead is unconfirmed (`ASSET_LICENCES.md`, "Feather replacement") | $0 | **D11** A approved (D-LIC-1, 2026-12-07); two page-checked CC0 candidates still needed |
| 25 | Treasure Rush | Pip's pirate variant | `npc-pip-pirate` | Model (committed binary) | Pip variant | Idle, Walk, Wave, Point (no Talk) | 0.94 m, scale 1.25 | **Unknown**: owner to confirm. **Not shippable**: quarantined 2026-12-07, and nothing publishes it | `npc-pip` (the enforced fallback) | – (the mesh looks like Tripo AI output; `ASSET_LICENCES.md`, "npc-pip-pirate provenance") | – | **D12** / D-LIC-2: owner provenance |
| 26 | Treasure Rush | Celebrations | `npc-pip` clips Cheer and Point | Animation | Pip celebrates and points | Celebrate, Point | – | Same producer as `npc-pip` (generated) | Wave | – | $0 | Trello #124 (expansion); D21 covers the retarget method |
| 27 | Clockwork Harbor | Lighthouse | `npc-professor-ticktock` (bespoke) | Model, rigged | Professor Ticktock | Idle, Walk, Wave, Talk | About 1.86 m | CC0 or commission | Quaternius Suit (shipping stand-in, CC0) | – | – | No in-app link to the realm (Q2); owner look |
| 28 | Treasure Rush | Creek | `tr2-gate-curtain`, `tr2-number-post`, pattern pad drum | Models | Gate curtains, number posts, bounce drum | – | Layout boxes (drum 1.1 × 0.45 × 1.1 m) | CC0 | Box stand-ins (LAI 01 accepted these for the slice) | None found for the drum | $0 | Art pass after the slice |

### 1.3 P2 (future, parked or design-only)

| # | Realm | Adventure | Asset id | Type | Intended use | Anims | Scale | Licence | Reuse | Source URL | Price | Blocking dependency |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 29 | Storykeeper Castle 2.0 | Enchanted Gardens (PR #206, draft) | `npc-mo-bramble`, `npc-inkling`, garden kits, garden audio | Models, audio | Castle 2.0 characters and structures | Idle, Walk, Talk, Wave, Celebrate (Inkling: Peek) | Sheet section 4.1 | CC0 | `npc-harbor-master` variant (design fallback) | https://poly.pizza/m/7pn3R6hPvE, https://poly.pizza/m/LyjSUKHKnh | $0 | SC-R13-05 (Trello #322) approval; slice not merged |
| 30 | Firepeak 2.0, North Pole 2.0 | Lava River (PR #216), Toy Workshop (PR #215) | Realm 2.0 kits (see `docs/REALM_REDESIGN_ASSET_INVENTORY.md`, PR #209) | Models | Redesign slices | – | – | CC0 | Creek assets re-tinted ("model once") | PR #209 | $0 | **Parked**: the owner closed PRs #215 and #216 on 2026-12-05 |
| 31 | Treasure Rush | Later courses | `tr2-grumblebeard`, `tr2-clatter-crab`, `tr2-sailing-boat`, `tr2-temple-*`, `tr2-machine`, `tr2-lighthouse` | Models | Rival, crew gag, later courses | See `TREASURE_RUSH_2_ASSET_REQUIREMENTS.md` | – | Commission (Grumblebeard), CC0 kits | FIGURE, ANIMAL, BOX stand-ins | – | Commission | Not in the slice |
| 32 | Pirate Builder Bay | Bay redesign | `pbb-cargo-hold`, `pbb-gangplank`, `pbb-crane`, `pbb-map-table`; `sfx.crate.pickup`, `sfx.crate.drop`, `sfx.hold.correct` | Models, audio | Redesign props and cues | – | – | CC0 | Creek cues and `crate` | – | $0 | `PIRATE_BUILDER_BAY_REDESIGN.md` Area choice (PBB-1) is open |
| 33 | Dragon's Sanctuary | Sanctuary | Rigged Ember (13 clips), about 13 environment models | Models | Replace Pip and the primitive art | 13 clips (`MODELS_NEEDED.md:165-184`) | – | CC0 or commission | Item 8 (shared Ember rig) | https://poly.pizza/m/3rUm1cN3yp | $0 | D6; a source-controlled realm, so the bundled loader must take it ("How assets reach each realm") |
| 34 | Clockwork Harbor | Lighthouse | Lighthouse, clock tower, about 30 models, 6 clockwork creatures | Models | Replace primitives | – | – | CC0 | Generated kit | – | $0 | Q2 (no way in); loader ("How assets reach each realm") |
| 35 | Fossil Ridge Camp | Dig | Sauropod skeleton, tent, dig kit | Models | Centrepiece (9 boxes today) | – | – | CC0 | `signpost`, `toolbox` | – | $0 | Loader ("How assets reach each realm") |
| 36 | Welcome Harbor, Pirate Builder Bay scene, Wonderwild Forest, Clockwork Harbor, Dragon's Sanctuary, Writing Room, Fossil Ridge | All | Realm audio (none designed) | Audio | Beds, music, effects | – | – | CC0 | None | – | $0 | An audio design and a sound hook for source-controlled realms (region or engine owner, not LAI 07) |
| 37 | Wonderwild Forest | WF-9 | `wonder-stone-seed-lit` | Model (generated) | Lit seed stone | – | – | Original | `wonder-stone-seed` | – | $0 | WF-9 approval |
| 38 | Creature Care Cove, Bolt's Workshop | Cards or Phaser | Models listed in `MODELS_NEEDED.md:42-44, 190-193` | Models | First 3D scene | – | – | CC0 | None | – | $0 | No 3D scene exists |

## 2. Manifests of the realms on the Django path

### 2.1 Treasure Rush: Treasure Cove and Crocodile Creek

- **Models.** These come from the Asset Library. TR-ENV, TR-PALM and the TR2-07 slice packs are
  CC0, ledgered and published locally. The per-asset state, through the nine gates, is in
  `docs/TREASURE_RUSH_2_CREEK_ASSET_READINESS.md`.
  - Stand-ins that remain: Snappy (D7); gate curtains, number posts and the pattern pad drum
    (accepted for the slice).
  - #185 still draws boxes and cylinders for the breakable crates and rolling logs, although
    `crate` and `nature-wood-log` exist. That is runtime naming work for LAI 01 and LAI 04, with
    no new asset needed.
- **NPCs.** `npc-pip` is generated, with Idle, Talk and Wave; Cheer and Point are missing (Trello
  #124). The `npc-pip-pirate` variant has an unknown licence (D12). It is quarantined and not
  shippable until the owner supplies its provenance (2026-12-07), and Pip falls back to `npc-pip`.
- **Audio.** 33 cues are sourced and the 3 music tracks are missing (D1). Nothing is shared (D10).
  See the audio readiness report, sections 2 and 3.
- **Images.** The environment pilot images are in PR #211, not this wave (D9). The stepping stone
  texture is on `main` (#230).

### 2.2 Heart of Firepeak and Firepeak Volcano

- **Models.** The seeds create NPC identities with no model files. All 6 NPCs are stand-in boxes
  (rows 9 to 14). The latent clip conflict (seed clips versus the models) is being fixed by LAI 03
  on `fix/npc-clip-contract` (PR #246, section 1.3).
- **Audio.** 19 cues are declared and none is sourced (D22). The Volcano borrows Treasure Rush's
  tables, so LAI 03 should register an entry. GitHub #229 is open.

### 2.3 North Pole: The Missing Christmas Star

- **Models.** Stand-in boxes for Santa, Mrs Claus, 7 elves and Snowball (rows 16 to 19). The
  clips are an art brief only; the seed never declares them, by design.
- **Audio.** About 25 cues are declared and none is sourced (D23). Seasonal licence rules apply.
  GitHub #229 is open.

## 3. Manifests of the source-controlled realms

All of these load bundled files only and have no audio, except the castle.
- **Gen**: generated primitive, original, no licence row needed.
- **Kenney**: CC0, ledgered (`kenney-rock-small.glb`, `kenney-tree-large.glb`,
  `kenney-tree-small.glb`).

| Realm | Route | Uses (existing, assigned) | Stand-ins and primitives | NPCs (model, clips played) | Missing |
|---|---|---|---|---|---|
| **Welcome Harbor** (3D hub) | `/island/:childId/explore/welcome-harbor`; the home page links to the Phaser walk first | Gen: ground, wall, roof, door, fence, bridge planks, bush, signpost, gem. Kenney: rock, trees | Canal, dock, water, banks, paths (coloured primitives); gull (cone) | `npc-pip` (Idle only, about 1.24 m); `companion-chatty` as a still prop | Audio (row 36). Q1 answered for this P0 (primitives accepted). Bridge signs, missing-plank markers and sign text keys: `DESTINATION_VISUAL_GUIDANCE.md` (LAI-NAV-07, existing assets only) |
| **Pirate Builder Bay** (scene; its Django Area is Treasure Cove) | Explore route for Pathfinders and Explorers; Sprouts start "Three Planks for the Bridge" directly, the Phaser bay stays a fallback | Gen: bridge planks, path, mooring post, crate, barrel, shipwreck, signpost, rope coil, toolbox, treasure chest. Kenney: rock, tree | Tide post, deck posts, tide board (boxes and canvas); channel, sea, sand, quay | `npc-pip` (Idle; the tide trial plays Talk and Wave) | Redesign props and cues (row 32); audio (row 36). Identity and bridge signs, missing-plank markers: `DESTINATION_VISUAL_GUIDANCE.md` (LAI-NAV-07). Sprouts start the panel adventure directly (owner D-NAV-01-A) |
| **Wonderwild Forest** (WF-0 to WF-2 built) | Explore route; Sprouts get Phaser | Gen: moss ground, forest path, bush, fern, reed, lily pad, mushrooms, fallen log, standing stone, wonder stones, flower patches, beehive, frog, leaf pile, cave mouth, glow moss, butterfly. Kenney: tree | Pond surface | `companion-chatty` as scenery (Idle). `npc-buzz` and the hive kit exist but nothing places them (WF-4 and later) | Audio (row 36); `wonder-stone-seed-lit` (row 37) |
| **Storykeeper Castle** (shipped castle) | Explore route | Gen castle kit (stone floor and walls, archways, bookshelf, portraits, windows, lectern, binding table, easel, carpet and others; `storykeeperCastle.ts`, `castleRooms/`) | – | `npc-quill` (Idle, Talk, Wave, Point, Celebrate, ReactConcerned); `npc-professor-ticktock` standing in for Orion | Castle audio (rows 5, 6); Orion and Ember (rows 7, 8) |
| **Clockwork Harbor** | Direct URL only: **no in-app link** (Q2) | Gen: ground, stone walls, roof, door. Kenney rock standing in for crates. `npc-harbor-master` (Quaternius Worker, CC0, ledgered) | Lighthouse machine, lamp, clock hand and gears (code primitives); water, dock, gate; gull | Harbor Master (Idle); Ticktock is a stand-in (row 27) | Rows 27, 34, 36 |
| **Dragon's Sanctuary** (locked by `DRAGON_OF_EMBER_MOUNTAIN_COMPLETE`) | Linked from the island page; the Phaser route redirects to 3D | Gen: ground, stone wall, roof. Kenney rock | Hearth, sockets, runes, gates, egg, Ember silhouette (code primitives); flying dragon (cone) | **`npc-pip` stands in for Ember** (Idle) | Rows 8, 33, 36 |
| **The Writing Room** (`castle-writing-room`) | 3D preview, plus Phaser and a React write page | Gen: bookshelf, secret door, round window, writing desk | `clue-diary` as the open book; procedural carpet and plaster | `npc-quill` (Idle) | Row 36. The write page's speech is Polly through Django, not an asset |
| **Fossil Ridge Camp** (locked by `DINOSAUR_EXPEDITION_COMPLETE`) | 3D preview except for Sprouts, plus Phaser | Gen: signpost, toolbox. Kenney rock | **Sauropod skeleton is 9 boxes**; tent, pits, ropes, ridges | None | Rows 35, 36 |

Not realms: the Great Storybook is an object inside the castle; the Library is a 2D card page;
the Wonderwild Hive is a passage inside Wonderwild with no manifest yet.

## 4. Corrections and findings

1. **`docs/MODELS_NEEDED.md` is stale.**
   - It says the Writing Room and Fossil Ridge Camp have no scene (lines 37 and 41); both have
     3D manifests on `main`.
   - It says Clockwork Harbor borrows `npc-pip` (lines 142 to 144); it uses `npc-harbor-master`
     and `npc-professor-ticktock`.
   - It says the harbor needs nothing more, which conflicts with the Phaser retirement audit.
   This manifest supersedes it for current state. The file's owner should update or retire it.
2. **The audio fallback is narrower than recorded before.** Only Django-served regions reach
   `regionAudioFor`'s Treasure Rush fallback, so Firepeak Volcano is the only borrower. The
   source-controlled realms are silent. PRs #246 and #255 are corrected to match.
3. **Two orphaned generated files.** `react/public/models/forest-bush.gltf` and `forest-tree.gltf`
   carry the generator's tag but are no longer produced by `generate-world-assets.ts`, and nothing
   references them. They are candidates for removal by the file's owner, with dependency
   protection in mind. Not removed here. (Later: removed 2026-12-14 by ASSET-LIC-13, licence audit C4.)
4. **Source-controlled realms cannot use Asset Library models** ("How assets reach each realm"). Replacing their
   primitives is blocked on runtime work, not on sourcing. Recorded for the Game Engine and Asset
   Engine initiatives; LAI 07 does not build it.

## 5. Open questions for the owner

| # | Question | Who answers |
|---|---|---|
| Q1 | Are generated primitive models acceptable for launch in Welcome Harbor, Pirate Builder Bay and Wonderwild, or should they be upgraded (a new D item)? | Owner. Answered 2026-12-06 for the P0 navigation initiative (relayed by the manager): acceptable in Welcome Harbor and Pirate Builder Bay; an upgrade is a separate later item. Wonderwild not covered. |
| Q2 | Is Clockwork Harbor meant to be reachable? There is no in-app link and no Django region. | Owner, LAI 04 |
| Q3 | Should the source-controlled realms have audio for launch? It needs an audio design and a sound hook first. | Owner, region owners |
| Q4 | Which realms are in the 2027-01-15 scope? That sets the P0 line in section 1. | Owner |
