# Audio readiness report: every playable adventure (LAI 07, 2026-12-05)

Status: **not ready for audio acceptance in any adventure.** Report for the owner's Wave 2 brief
(LAI 07, Priority 0), against baseline `main` `ef353c78`. It is documentation only: nothing was
imported, published, bought or deployed to write it, and no cue is marked heard.

Audio has four separate gates. A cue is only audible to a child once it has passed all four:

| Gate | Meaning | Evidence |
|---|---|---|
| G1 Declared | The cue id exists in a Django cue module | `lai/apps/audio/*_cues.py` |
| G2 Raised | The client plays the cue at a real moment | `react/src/features/region-play/audio/regionAudio.ts`, `treasureRushSounds.ts`, `castleSounds.ts` |
| G3 Sourced | A licensed file is declared, SHA-256 pinned, in a sound pack, with a ledger row | `lai/apps/assets/sound_packs.py`, `docs/ASSET_LICENCES.md` |
| G4 Published shared | The file is in shared storage and in a published sound release | **Owner authorization** (decision D10, PR #249) |

**G4 is not done for any cue in any adventure.** Every adventure below is silent in a shared or
production environment today. G3 files have been published in local development only, and nobody
has listened to them in gameplay. A missing cue is silent and never an error
(`docs/audio/TREASURE_RUSH_AUDIO_INVENTORY.md` section 7), so silence is not a defect; it does,
however, block every audible item of an acceptance playthrough.

## 1. Summary

| Adventure | Cues declared | Required (raised) cues sourced | Optional cues sourced | Missing that blocks acceptance | Ready for audio acceptance |
|---|---|---|---|---|---|
| Treasure Cove and Pirate's Leap | 45 (one module, shared with the Creek) | 13 of 16 | 5 of 11 raised | 3 music tracks (D1); G4 (D10) | **No** |
| Crocodile Creek | Same module, plus its own ambience | Plays the cove's 13 sourced cues plus its own | All 23 `tr2-creek-sounds` files sourced; 6 are played only once PR #247 merges, and `sfx.snappy.yawn` is never played | Music (D1); G4 (D10) | **No** |
| Heart of Firepeak | 19 | 0 of 18 raised | 0 | All 19 files (no sourcing approval); G4 | **No** |
| North Pole: The Missing Christmas Star | 25 | 0 | 0 | All files (no sourcing approval); G4 | **No** |
| Storykeeper Castle | Castle module plus shared cues | Only the shared learning and reward cues (from the cove pack) | 0 | 16 castle cues and 2 music tracks (D3, D4); G4 | **No** |
| Firepeak Volcano | None of its own | Not applicable | Not applicable | Its own sound table | **No**: it borrows Treasure Rush's cues (section 6) |
| Welcome Harbor, Pirate Builder Bay scene, Wonderwild and other source-controlled realms | None | Not applicable | Not applicable | An audio design (no cue ids exist) | **No**: silent, with no sound hook (section 6) |

Pip's and the castle's spoken lines are Amazon Polly through Django, not asset files. Locally,
speech is disabled and captions show in every case.

## 2. Treasure Cove and Pirate's Leap

Cue specs: `lai/apps/audio/treasure_rush_cues.py`. Required means `wired=True`: the cue counts
toward Treasure Rush's audio readiness (`apps/audio/reporting.py`).

**Correction.** `docs/audio/TREASURE_RUSH_AUDIO_INVENTORY.md` (LAI 01, 2026-11-25) says that no
audio exists and that every row is Missing. That was true at `05b54d8a`. Since then two
owner-approved CC0 packs have landed on `main`:

- `tr2-creek-sounds`: 23 files, owner approval 2026-11-29, Trello #293;
- `tr2-cove-sounds`: 10 files, 2026-12-01, Trello #252.

The inventory now points to this report for availability.

### 2.1 Required (16)

| Cue | Raised | G3 sourced (pack) | Status |
|---|---|---|---|
| `ambient.treasure_rush.ocean` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `ambient.treasure_rush.jungle` | Yes | `tr2-creek-sounds` | Sourced; G4 pending |
| `ambient.treasure_rush.cave` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `ambient.treasure_rush.wind` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `music.treasure_rush.explore` | Yes | None | **Missing** (D1) |
| `music.treasure_rush.puzzle` | Yes | None | **Missing** (D1) |
| `music.treasure_rush.victory` | Yes | None | **Missing** (D1) |
| `sfx.chest.open` | Yes | `tr2-creek-sounds` | Sourced; G4 pending |
| `sfx.treasure.reveal` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.key.discover` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.reward.collect` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.world.bridge_open` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.learning.correct` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.learning.retry` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.learning.complete` | Yes | `tr2-cove-sounds` | Sourced; G4 pending |
| `sfx.quest.complete` | Yes | `tr2-creek-sounds` | Sourced; G4 pending |

### 2.2 Optional, raised (11)

| Cue | G3 sourced | Status |
|---|---|---|
| `sfx.player.jump`, `sfx.player.land` | `tr2-creek-sounds` | Sourced |
| `sfx.platform.bounce`, `sfx.platform.checkpoint` | `tr2-creek-sounds` | Sourced |
| `sfx.player.recover` | `tr2-creek-sounds` | Sourced |
| `sfx.collect.doubloon` | `tr2-creek-sounds` | Sourced (raised in the Creek) |
| `sfx.player.footstep` | None | Missing; candidate held for D2 |
| `sfx.platform.activate`, `.move`, `.stop`, `.plate` | None | Missing; candidates held for D2 |
| `sfx.platform.goal` | None | Missing; candidate held for D2 |

The six D2 candidates are listed in PR #243, section 2.3. Their import is **held**: the only record
of a "CC0 only, no cost" instruction from 2026-12-01 is an agent paraphrase, not an owner
approval. The reserved cues `sfx.coin.collect`, `sfx.gem.collect` and `sfx.item.pickup` have no
mechanic and are not needed.

**Acceptance.** Audio acceptance cannot pass until the three music tracks exist (D1) and a shared
sound release is published (D10). The release playthrough's section D stays **Blocked** (Trello
#252).

## 3. Crocodile Creek

The Creek plays the cove's tables (`CROCODILE_CREEK_AUDIO` reuses `CUE_SOUNDS` and `MUSIC_CUES`),
adding its own ambience, doubloon, target and bell cues. Record of the locally published files:
`docs/TREASURE_RUSH_2_CREEK_ASSET_READINESS.md` section 3 (local release 2, 33 cues).

| Cue | On `main` | Raised | G3 sourced |
|---|---|---|---|
| `ambient.treasure_rush.creek`, `.waterfall` | Yes | Yes (zones) | Yes |
| `ambient.treasure_rush.jungle`, `.cave` (ravine, high nest, cavern) | Yes | Yes | Yes |
| `sfx.collect.doubloon`, `sfx.target.commit` | Yes | Yes | Yes |
| `sfx.bell.ring_1`, `_2`, `_3` (C, E, G per bell) | Yes | Yes | Yes |
| `sfx.water.splash` (the recover cue) | Yes | Yes | Yes |
| `sfx.platform.checkpoint` | Yes | Yes | Yes |
| `sfx.hazard.log_warn`, `sfx.hazard.log_roll` | Declared | **Only with PR #247** | Yes (log roll is a stand-in sound) |
| `sfx.crate.break` | Declared | **Only with PR #247** | Yes |
| `sfx.powerup.gain`, `sfx.powerup.end` | Declared | **Only with PR #247** | Yes |
| `sfx.snappy.splash` | Declared | **Only with PR #247** (number stones solved) | Yes |
| `sfx.snappy.yawn` | Declared | No: no event fits (PR #247) | Yes, unused |
| Music | Shares the cove's 3 music cues | Yes | **Missing** (D1) |

PR #247 (LAI 01) keeps the Creek cues `wired=False` on purpose, so they stay optional and do not
join Treasure Rush's required set. After it merges, LAI 07 updates the Creek readiness record to
"played, optional" for these six cues.

**Acceptance.** The Creek is in Owner QA for gameplay. Its audio cannot be accepted while the music
is missing and nothing is published to shared storage.

## 4. Heart of Firepeak

Cue specs: `lai/apps/audio/firepeak_cues.py`. Inventory:
`docs/firepeak/FIREPEAK_AUDIO_INVENTORY.md` (accurate on `main`; #228 merged).

- Music: `music.firepeak.realm`, `music.firepeak.finale`.
- Ambience: 7 beds (landing, forest, lava, cave, forge, summit wind, heart).
- Effects: crystal collect, switch, puzzle complete, checkpoint, lava respawn, rock rumble, restore
  and complete. `sfx.firepeak.machinery` has no call point.
- Optional NPC greeting: `voice.firepeak.npc_greet`.

| Gate | State |
|---|---|
| G1 Declared | All 19 |
| G2 Raised | 17 (not `sfx.firepeak.machinery` or `voice.firepeak.npc_greet`) |
| G3 Sourced | **0.** There is no sourcing approval. The inventory asks for owner-supplied or project-made audio. |
| G4 | None |

**Known behaviour defect, GitHub #229 (open).** `crystalCollect` fires on every pickup, and
`restoration` fires on every COLLECT_OBJECT solve, not only on the Heart. LAI 03 owns the runtime
fix on `fix/229-region-cue-moments`; there is no pull request yet. LAI 07 owns the cue metadata
and updates both inventories once the fix merges. The new triggers will be:

- Firepeak `restore`: only on `fh-heart-restore` at `fh-heart-crystal`.

This defect does not change readiness: the cues are silent until files exist.

**Acceptance.** Not possible. No file is sourced, and adding Firepeak audio sourcing to the
decision package is recommended (section 8).

## 5. North Pole: The Missing Christmas Star

Cue specs: `lai/apps/audio/north_pole_cues.py`. Inventory:
`docs/north-pole/NORTH_POLE_AUDIO_INVENTORY.md`.

- Music: village, forest (reserved) and celebration.
- Ambience: 9 beds.
- Effects: right, retry, checkpoint, collect, fragment, ice step, snow step, quest complete,
  reindeer, respawn, sleigh bells and star restored.
- Optional NPC greeting.

| Gate | State |
|---|---|
| G1 Declared | All |
| G2 Raised | Most (the table in the inventory); `music.north_pole.forest` is reserved |
| G3 Sourced | **0.** There is no sourcing approval. Seasonal music has extra licence rules: no carol recording unless the recording itself is licensed. |
| G4 | None |

GitHub #229 also applies here. After the fix:

- `fragment` will play only on the 7 `np-fragment-*` pickups;
- `star_restored` will play only on `np-obs-final-console`.

**Acceptance.** Not possible. No file is sourced.

## 6. Regions without their own sound table

`regionAudioFor(regionId)` returns `REGION_AUDIO[regionId] ?? TREASURE_RUSH_AUDIO`
(`regionAudio.ts`). Only 4 regions are registered:

- `treasure-rush-cove`;
- `crocodile-creek`;
- `firepeak-heart`;
- `north-pole-village`.

The fallback is reached only by regions served through Django's region play (the `region-play`
extension, which mounts the Sound Manager hook). Django serves five regions; the four above, plus
`firepeak-volcano`. **Firepeak Volcano is the one that borrows Treasure Rush's moment sounds and
music.** Its zone ids match nothing, so it plays no ambience.

The source-controlled manifests mount no sound hook and are **silent**, not borrowing:
- Welcome Harbor;
- the Pirate Builder Bay scene (Treasure Cove is its Django Area);
- Wonderwild Forest;
- the other source-controlled realms.

They have no cue module and no audio inventory. The realm asset manifests (LAI 07, a separate PR)
list them.

Once the cove pack is published, Firepeak Volcano would play pirate music and cove effects. This
is recorded in PR #246, section 4.1. **Recommendation, for LAI 03:** register an explicit entry for
`firepeak-volcano`, even an empty, silent one, before G4, so that publishing Treasure Rush's sounds
does not change another realm.

## 7. Storykeeper Castle

The castle's own cues come from `lai/apps/audio/castle_cues.py`, in step with `CASTLE_OWNED_CUES`
in `castleSounds.ts`:

- room beds for 8 rooms;
- book, page, quest, greeting, hint and artifact effects;
- the door.

The shared cues it also plays (correct, retry, quest complete, treasure reveal, reward collect and
movement) are Treasure Rush rows. Those are G3-sourced through the cove packs, so the castle would
get them once Treasure Rush's sound release is published.

The castle's own cues and music have **no sourcing approval** (SC-R06, Trello #165). Candidates
for the 18 cues are in PR #243, section 3, waiting on D3 and D4.

**Acceptance.** Not possible. SC-R12's playthrough step P-13 (audio) stays blocked.

## 8. What would make each adventure audio-ready

| Adventure | Needs | Owner | Decision |
|---|---|---|---|
| Treasure Cove, Pirate's Leap, Creek | 3 music tracks; listening pass; shared publication | LAI 07 sources; owner approves | D1, D10 (optional: D2) |
| Creek, extra moments | PR #247 merged | LAI 05 integrates; owner authorizes | Not a D item |
| Firepeak | 19 files sourced; #229 fix | LAI 07 (sourcing), LAI 03 (#229) | **New:** sourcing approval for Firepeak audio |
| North Pole | About 25 files, with the seasonal licence rules; #229 fix | LAI 07, LAI 03 | **New:** sourcing approval for North Pole audio |
| Storykeeper Castle | 16 effects and beds, plus 2 music tracks | LAI 07 | D3, D4 |
| Firepeak Volcano | A sound table of its own | LAI 03 | Not a D item |
| Source-controlled realms | An audio design and cue ids | Realm owners, then LAI 07 for sourcing | Not yet raised: listed in the realm manifests |

Firepeak and North Pole audio are not covered by D1 to D21. The consolidated decision package
(`docs/ASSET_OWNER_DECISIONS.md`, PR #249) adds them as D22 and D23.

## 9. Rules this report follows

- No cue is marked heard or accepted. Only the owner records the release playthrough's audio
  section.
- No file was imported, published or bought. Shared storage was not touched.
- Every sourced file is CC0, with a page check and SHA-256 pin recorded in `docs/ASSET_LICENCES.md`.
