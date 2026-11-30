# Storykeeper Castle 2.0: level schematics

- **Status:** Proposed. Concept schematics for design review (owner Priority 2, 2026-11-30). Not implemented. Exact layouts are authored in seeds when each phase is approved; sizes and counts here are targets.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30 (against `main` `d17b530f`)
- **Related ADRs:** ADR-033, ADR-059, ADR-073
- **Related tickets:** SC-R13-01, SC-R13-02, SC-R13-06 to SC-R13-09
- **Canonical sources:** [STORYKEEPER_CASTLE_2_GAME_DESIGN.md](STORYKEEPER_CASTLE_2_GAME_DESIGN.md); [STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md) (the detailed slice schematic); [regions/storykeeper_castle_asset_manifest.md](regions/storykeeper_castle_asset_manifest.md) (the hub's budgets)

## 1. Rules every schematic follows

| Rule | Check |
|---|---|
| Required routes walk, ramp or ride a lift (K1) | A route line marked "main" never crosses a gap |
| Something to do or see every 10 seconds (P5) | No walk longer than about 10 m without a letter, prop or view |
| Introduce, practise, combine, reward (P4) | Each wing has the four beats |
| A main, a fun, an accessible and a secret route (P6) | Each schematic shows all four |
| Checkpoint before and after every learning interaction and every height change | CP markers |
| Platform budget | At most 64 engine platforms per Area unless LAI 04 measures otherwise (ER-16) |
| Draw calls | About 150 per Area on the target tablet (engine provisional budget) |
| Mysterious, never frightening (K4) | Warm light in every dim space; no dead ends without a way back |

Legend: `CP` checkpoint, `L` learning interaction, `*` bounce, `xx` breakable, `~~` water, `==>`
ramp, `[ ]` platform or plate, `S>` secret.

## 2. The hub: the shipped castle plus doors

The shipped castle keeps its ten rooms on one floor. Castle 2.0 adds only **door hooks** that
replace existing decor pieces one for one (decision CD-11), shown when the 2.0 flag is on.

```text
                          [Clock Tower stair]  (door D4, Story Hall)
                                  |
 [Setting Tower]--(D5 Star Stair)  |            [Great Library]--(D3 upper door: Clockwork Library)
       |                          |                 |  Great Storybook dais = Storybook Gate (D7)
 [Costume Room]---[STORY HALL hub]----------------[East Corridor]--(D1 garden door: Enchanted Gardens)
       |              |    Quill, hearth (Ember)        |
 [Character Gallery]  |                           [Trophy Room = Hall of Heroes]
                      |
                [ENTRY HALL] (spawn, warm-up)    [Illustration Studio]--(D2 side door: Wordsmith Workshop)
                      |
                   Harbor        [Secret Chamber]--(D6 round door: Undercroft)
                                   ^ tapestry nook (existing secret)
```

| Door | In room | Replaces (one for one) | Opens on | Leads to |
|---|---|---|---|---|
| D1 | East Corridor | A tapestry or portrait frame | Always (first wing) | Enchanted Gardens |
| D2 | Illustration Studio | An easel or shelf | `GARDEN_PAGE_RESTORED` | Wordsmith Workshop |
| D3 | Great Library | A bookshelf (upper gallery door) | `GARDEN_PAGE_RESTORED` | Clockwork Library |
| D4 | Story Hall | A wall sconce pair | Library and Workshop pages | Clock Tower |
| D5 | Setting Tower | A window frame | Library page | Star Stair |
| D6 | Secret Chamber | The sealed round door (deferred puzzle) | Clock Tower page | Undercroft |
| D7 | Great Library dais | None (the book itself) | Each world's unlock key | Story worlds |

The exact replaced items are chosen in Phase 1 against the asset manifest's counts, so the hub's
scenery, light and draw-call totals stay as they are.

## 3. Enchanted Gardens (vertical slice)

The full schematic, elevation, sections, routes and checkpoints are in the
[vertical slice](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md), section 5. Summary:

| | Value |
|---|---|
| Size | About 36 x 56 m, outdoors, walled |
| Sections | G1 Garden Gate, G2 Letter Leap Pond, G3 Topiary Terraces, G4 Moonwell Bandstand |
| Learning | L1 press, L2 land, L3 bump, L4 press |
| Height | 0 to 3 m in three 1 m terraces |
| Platforms (target) | About 24 (pond stones 7, terrace hops 8, lift 1, plates 7, blocks 3 are props) |
| Checkpoints | 5 |
| Secret | Ink barrels to the hedge tunnel and hidden bandstand |

## 4. Clockwork Library (Phase 3)

```text
  +-----------------------------------------------+
  | READING LOFT (+4 m)   [page plates x4] L3  CP4 |
  |    ^ shelf lift A          ^ spiral ramp       |
  | STACKS (+2 m)  [turning shelf T1][T2][T3]      |
  |   L2 Clockwork Shelves: follow the directions  |
  |   S> the shelf behind the shelf -> loft        |
  |    ^ shelf lift B          ^ ramp              |
  | FLOOR (0 m)  pages hidden in 3 alcoves  L1 CP2 |
  |   rolling book cart (optional, slow, no harm)  |
  | upper door from the Great Library (D3)    CP1  |
  +-----------------------------------------------+
```

| Beat | Content |
|---|---|
| Introduce | Turning one shelf reveals a page (CR-1) |
| Practise | L1: find three pages in alcoves (exploration; pages are collectibles on the main route) |
| Combine | L2: Clockwork Shelves (`NAVIGATE_ROUTE` `MAP`): read directions, turn shelves to make a path |
| Reward | L3: The Missing Pages (`ORDER_SEQUENCE` `STORY`) on the loft; the library's colour returns |
| Size, platforms | About 24 x 32 m, three levels; about 30 platforms |

## 5. Wordsmith Workshop (Phase 3)

```text
  +-------------------------------------------+
  | SENTENCE BRIDGE over the ink channel   L3 |
  |  [The][cat][sat][.]  word stones    CP3   |
  |       ^                                   |
  | SORTING MACHINE      [shelf: naming]      |
  |  conveyor (existing force)  [shelf: doing]|
  |  L2 Word Shelves: carry word blocks  CP2  |
  |       ^                                   |
  | WORKBENCH: Tilly Tock demonstrates carry  |
  |  L1 pick the block that names the picture |
  | side door from the Illustration Studio CP1|
  +-------------------------------------------+
```

Needs ER-10 (carry). About 20 x 28 m, two levels joined by ramps; about 20 platforms.

## 6. Star Stair (Phase 4)

A spiral observatory tower: a wide ramp winds up the inside wall (main route); floating star
platforms cross the middle (fun route); telescope rings (ER-11) at three landings spell
constellation words (`ORDER_SEQUENCE` `CRYSTALS`). The comet window secret is spelled by a hidden
fourth ring. About 14 m diameter, 12 m high; about 40 platforms; CR-7 camera.

## 7. Clock Tower: the Grammar Tower (Phase 4)

```text
   (+16 m)  INK CLOCK: reset the hands in story order (L4, ORDER_SEQUENCE)  CP5
   (+12 m)  landing 3: punctuation blocks (L3, bump)                       CP4
   (+8 m)   landing 2: describing words on cog platforms (L2, land)        CP3
   (+4 m)   landing 1: naming and doing words (L1, press)                  CP2
   (0 m)    Story Hall stair (D4), Tilly Tock                              CP1
   main route: stair and two slow cog lifts; fun route: outer ledges; secret: the silent cog
```

Sprouts take the picture route on the same landings. About 12 x 12 m, 16 m high; platform budget
to measure (ER-16); CR-7 camera.

## 8. Undercroft: the Riddle Vault (Phase 6)

Lantern-lit vaulted cellars of lost words, warm and dry (K4). Lantern Light (CR-6) shows ink
footprints that lead between three clue alcoves; each clue was found in an earlier wing. The vault
door has three riddle plates (`CHOOSE_ANSWER` `PLATFORMS`), then a multi-phase finale (ER-14):
Ember lights the braziers, the Inkling steps out, and the lost story is carried to the Writing Room.
About 24 x 24 m, one level with a few raised walkways; about 16 platforms.

## 9. Story worlds (Phase 5 and later)

Each world is its own Place and Area entered from the Storybook Gate, about 30 x 50 m, with the
same four beats and route rules.

| World | Signature layout feature |
|---|---|
| The Whispering Woods | A sound-stone trail through hollow logs, bounce flowers to a canopy walk |
| The Mixed-Up Market | A small square with five stalls and a fountain; carry routes between stalls |
| Coral Reading Room | Kelp shelves at three heights joined by bubble lifts (CR-8) |
| Sunscript Dunes | Dunes with sand glyph tiles (breakables) and a buried archway |
| Skyquill Isles | Five floating islands with updraft vents and wide cloud bridges |
| The City of Runes | Plates and rune doors (ER-11) around a stepped plaza |
| The Story Express | A rail loop with three stations (ER-13) |
| The Giant's Teacup Kitchen | A tabletop at giant scale: cups, spoons and a bread loaf as platforms |

## 10. Transitions

Every door and book page is a short fade, then the child appears facing into the new space at its
CP1. Leaving returns to the same door, facing out. No menu appears between them (K5); the card
route stays on the Place page for anyone who needs it.
