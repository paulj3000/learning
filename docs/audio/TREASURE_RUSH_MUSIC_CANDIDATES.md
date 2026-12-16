# Treasure Rush music: candidate sheet (owner decision D1)

Status: **Candidates only, waiting for the owner's listening check.** Written by LAI-14 on
2026-12-16 (UTC) for owner decision D1 (relayed by the QA-STAB-01 manager). Baseline `main`
`5d1653fa`. This is a docs-only change: no audio is committed, imported, uploaded, published or
seeded, nothing is wired, and nothing was bought.

It covers the three music cues declared in `lai/apps/audio/treasure_rush_cues.py`:

| Cue | Asset id to upload | Plays | Spec (`_music`) | Target file |
|---|---|---|---|---|
| `music.treasure_rush.explore` | `music-treasure-rush-explore` | From entry; returns after the puzzle and victory | loop, stream, volume 0.5, fades 1200 ms | Stereo, 60 to 120 s seamless loop |
| `music.treasure_rush.puzzle` | `music-treasure-rush-puzzle` | While the ruins rune puzzle is out | loop, stream, volume 0.5, fades 1200 ms | Stereo, 30 to 90 s seamless loop |
| `music.treasure_rush.victory` | `music-treasure-rush-victory` | Once, when a quest completes | once, stream, volume 0.5, fades 1200 ms | Stereo, 3 to 8 s |

The targets come from [TREASURE_RUSH_AUDIO_INVENTORY.md](TREASURE_RUSH_AUDIO_INVENTORY.md),
section 2. It started from the music rows of [ASSET_SOURCING_SHEETS.md](ASSET_SOURCING_SHEETS.md)
section 2.2 (PR #243) and checked each of them again.

## 1. Missing music never blocks QA

The game never waits for music. Without a published music file the cove plays on in silence, or
with whatever sound it has. The child sees no error, and every caption, question and reward panel
still shows. The tests that prove it are in
`react/src/features/region-play/audio/treasureRushAudio.test.tsx`:

- "returns to exploration music at once when the victory audio is missing";
- "is silent with an empty manifest, and records the missing cues for developers";
- "plays the cues that exist when one is missing";
- "stays silent and does not throw when the manifest cannot be loaded";
- "is silent, and requests nothing, when the build has no audio source".

The silent fallback stays as it is. This sheet changes no code. A QA playthrough marks the music
items "Blocked: audio assets missing" until files are published (the inventory's section 7). That
is not a QA failure.

## 2. Licence bar applied

- **CC0 only.** The licence gate (`lai/apps/assets/licences.py`) accepts CC0-1.0, `original` and
  `proprietary`. CC-BY is not shippable while ADR-028 has no parent-reachable attribution surface.
  No CC-BY fallback is listed: every cue has CC0 candidates.
- Commercial use in a children's educational game, and redistribution of the file inside the
  game: CC0 allows both.
- Rejected outright:
  - NC and ND licences;
  - "remix of" with untraceable sources;
  - AI-generated audio, or audio of unknown provenance;
  - anything that needs a sign-in to verify the licence;
  - lyrics or vocals;
  - scary, aggressive or "epic battle" tones (ages 3 to 8, calm engagement).
- Each page was fetched on 2026-12-16 between 00:34 and 00:46 UTC, and its licence was read on
  the page itself. Each source file was downloaded to a scratch folder outside the repository,
  without an account, only to hash it.
- Captures of the licence-bearing part of each page are in
  [`docs/assets/licence-evidence/candidates/`](../assets/licence-evidence/README.md#candidate-captures-not-shipped-owner-decision-d1-2026-12-16).
  They are text only. Each holds the page URL, retrieval time, page SHA-256, the verbatim licence
  and author markup, and the downloaded file's URL, SHA-256 and size.
- A candidate whose licence cannot be fully verified is marked **QUARANTINE, do not ship**.

### Pixabay does not qualify

Pixabay's Content License is **not CC0**. Its terms (`https://pixabay.com/service/terms/`,
section 5, read 2026-12-16) say:
- "You cannot sell or distribute the Content (either in digital or physical form) on a
  Standalone basis", where Standalone means "no creative effort has been applied to the Content
  and it remains in substantially the same form";
- "We do not warrant that any consents or licenses have been obtained in relation to any
  Content".

Only content published before 9 January 2019 falls under its CC0 section (section 4). Using a
track inside a game is probably not "standalone", but the licence is not one the gate accepts.
Pixabay also gives no warranty of the contributor's rights. **Pixabay music does not meet the bar
and none is proposed.**

## 3. Candidates per cue

Legend:
- **Loop**: what the page says. No candidate has been heard: **every row needs a listening check**
  for the loop point, gentleness, and any resemblance to a famous tune.
- **SHA-256**: the file as downloaded today. For Freesound that is the page's high-quality MP3
  preview, the same source the existing packs declare. For OpenGameArt it is the file the page
  offers.
- **Prepared SHA-256**: not computed. Trimming, loudness (-18 LUFS for music) and encoding happen
  at intake, after approval.

### 3.1 `music.treasure_rush.explore` (60 to 120 s loop)

| Rank | Title | Creator | Source | Licence (quoted from the page) | Duration, format | Loop | Fit for ages 3 to 8 (from the description) | SHA-256 of the download |
|---|---|---|---|---|---|---|---|---|
| 1 | Seaside Village | KarateStudios | https://opengameart.org/content/seaside-village | License(s): "CC0" (link `creativecommons.org/publicdomain/zero/1.0/`) | 75.9 s, FLAC, 48 kHz stereo | Not stated: **needs listening check** | "A beautiful village basked in the glow of the sun reflecting off the ocean." Tags: relaxing, exploring, sailing, island, sunny. Island and sea, calm. The page asks for credit ("Karate Studios"), which CC0 does not require | `378b391fa848e298b247aa495391b066a0fced8198eaa6666c95c08723a15745` |
| 2 | Merchants and Sea Salt | NBJDLukasAbsolute | https://opengameart.org/content/merchants-and-sea-salt | License(s): "CC0"; the description says "Feel free to use in your own projects!" | 102.9 s, WAV, 48 kHz stereo | Not stated: **needs listening check** | "A theme that sounds similar to a port-town." Tags: sea, pirate, sailing, beach town. A pirate theme. Tempo not stated | `71357c7a3296c942372ee21fd449212abe82e3e89022a386f6e9d442bc616ac1` |
| 3 | Joyful Game Loop - Kitty Yarn Play | Venus17 | https://freesound.org/people/Venus17/sounds/840648/ | "Creative Commons 0"; not in a remix group | 72.0 s, Freesound HQ MP3 preview, 44.1 kHz stereo (the original WAV needs a Freesound sign-in to download) | "loop" tag; "C major, 120bpm, 4/4": **needs listening check**. An MP3 can add a gap at the loop point | "Officially a simple game soundtrack". Tags: calm, fun, joyful, piano. 120 bpm may be brisk for exploring | `8f3bfa345acc6a3e429f97b11b2c8717ab70ad588b23bbbd629cda24b79a662a` |
| Reserve | Children's Game Music 2 - Adventure | heartade | https://opengameart.org/content/childrens-game-music-2-adventure | License(s): "CC0" | 69.1 s, WAV (32-bit float), 44.1 kHz stereo | Not stated: **needs listening check** | "An adventurous theme for intro or adventure scenes, consisting of various electronic synth instruments. Created for an interactive educational game for children." | `9209aa407a76e10e519978e1fdf0d59047d8cf24a492219bc20b92ce3bfd7f61` |

### 3.2 `music.treasure_rush.puzzle` (30 to 90 s loop)

| Rank | Title | Creator | Source | Licence (quoted from the page) | Duration, format | Loop | Fit for ages 3 to 8 (from the description) | SHA-256 of the download |
|---|---|---|---|---|---|---|---|---|
| 1 | Happy Lullaby (song17) | cynicmusic | https://opengameart.org/content/happy-lullaby-song17 | License(s): "CC0" | 39.6 s, MP3 (VBR, 32 kHz, the only file offered), stereo | "Easy for perfect loop": **needs listening check** | "Beautiful bells and arpeggios. Suitable for rpg, exploration or puzzle game." Tags: lullaby, happy, calm, relaxing, puzzle. The page asks for credit and a notice ("please contact me if you use my music"). Under CC0 that is a request, not a condition | `9fa0b0e96860eace536fa36f4e9c2c1284db894a8df3cdaa19ddae429b1bfd42` |
| 2 | Children's Game Music 3 - Home | heartade | https://opengameart.org/content/childrens-game-music-3-home | License(s): "CC0" | 85.5 s, WAV (32-bit float), 44.1 kHz stereo | Not stated: **needs listening check** | "Peaceful indoors theme with piano, flute, and strings. Created for an educational game for children." | `454bdfb568427867405bdcfa3969b39b5be92e885bbf7383c353c13586fbbd9b` |
| 3 | Puzzle Loop | OrangeMcMuffin | https://freesound.org/people/OrangeMcMuffin/sounds/422538/ | "Creative Commons 0"; not in a remix group | 32.2 s, Freesound HQ MP3 preview, 44.1 kHz stereo | "Looping music for a puzzle game": **needs listening check** (MP3 loop gap risk) | The description gives no mood or instruments. It is the sourcing sheet's B pick | `b5c8c144f9a105ddd051a5871fb9cfa0d0773148cd262eb0540f34bf5112005b` |

### 3.3 `music.treasure_rush.victory` (3 to 8 s, plays once)

| Rank | Title | Creator | Source | Licence (quoted from the page) | Duration, format | Loop | Fit for ages 3 to 8 (from the description) | SHA-256 of the download |
|---|---|---|---|---|---|---|---|---|
| 1 | Victory (short sting) | xkeril | https://freesound.org/people/xkeril/sounds/706753/ | "Creative Commons 0"; not in a remix group | 6.0 s, Freesound HQ MP3 preview, 48 kHz stereo | Not a loop (none needed) | "Short musical phrase that evokes victory and success. This bumper is made with bells and piano type sound and some home made sfx. Light and bright sound in major." | `79786f211537efbf528a541c5db96712f794c475caae3aff411ca2891715d8b5` |
| 2 | Cozy Puzzle Clear (Jingle), from "Cozy Puzzle Jingle & Result" | MintoDog | https://opengameart.org/content/cozy-puzzle-jingle-result | License(s): "CC0" | 5.6 s, OGG Vorbis, 44.1 kHz stereo, inside a zip | Not a loop | "Jingle & Result music for puzzle game." Tags: cozy, jingle, fanfare, clear, woodwinds, brass, bell | zip `2c5a49953cf59f57de47233b2aee676dc81730bc32b3991cf48e9138efd07da2`; track `681d73bf4a57f96aafa7da125a5f2229949dd8e25ac3fdcfb439b335dc3ddc68` |
| 3 | Victory Jingle | JoanStar | https://freesound.org/people/JoanStar/sounds/844831/ | "Creative Commons 0"; not in a remix group | 4.0 s, Freesound HQ MP3 preview, 48 kHz stereo | Not a loop | "A little victory jingle made in ultrabox! Anyone Can use this for free!" Chiptune, so it may sound harsher than 1 and 2 | `c779fdabf64304102c0b5d491a3e4c8eb7359237aaa7720450d9a308e4f29982` |

A one-shot needs no seamless loop, so an MP3 preview is fine for victory. The pack's "Clear
(Loop)" track (67.8 s, 85 BPM) could be a further puzzle or explore option after listening. Its
"Failure" tracks must not be used: there is no failure music for children.

## 4. Quarantined: do not ship

| Title | Source | Why |
|---|---|---|
| Feel good island | https://opengameart.org/content/feel-good-island | The page names the author as "Brandon75689 (Submitted by HaelDB)". The licence ("OGA-BY 3.0" and "CC0") was stated by a submitter, not by the author, and the author's own grant cannot be verified from the page. It was the sourcing sheet's explore B pick, so its capture is archived as evidence for this finding. The derived "Feel Good Island Loop" (AntumDeluge) inherits the same doubt |

## 5. Rejected, with reasons

| Candidate | Source | Licence on the page | Reason |
|---|---|---|---|
| A sailor's chant (Thimras), the sheet's explore A pick | `oga a-sailors-chant` | CC0 | The description says "harpsichord, flutes and **voice**". The no-lyrics, no-vocals rule excludes it, unless a listening check finds the voice wordless and the owner accepts that |
| Pirate Game Tune (Tozan) | `oga pirate-game-tune` | CC0 | The author says it is unfinished ("I might finish the very end of it") and was hard to play while recording |
| Children's March Theme (CleytonKauffman) | `oga childrens-march-theme` | CC0, 64 s, "Loops seamlessly: Yes" | An upbeat march with snare and trombone: not calm enough for explore or puzzle. It stays the sheet's pick for `music.treasure_rush.course`, which is outside D1 |
| Quiet Ruins (caboodle.tools) | fs 883531 | CC0 | By its own description "the notes were written as MIDI by a generative AI model". Its provenance is known, but AI-generated music needs the owner's approval first (the inventory's section 5). It is also D minor and "mysterious" |
| Victory Fanfare Short (cynicmusic) | `oga victory-fanfare-short` | CC0 | Tagged "epic war Action fight boss battle". The page also says the music may be used "if you contact me for permission", which muddies the CC0 grant |
| Crystal Cave (song18) (cynicmusic) | `oga crystal-cave-song18` | CC0 | "Deep Bass!", for a cave level: too dark. The page's "Attribution Instructions" ask for credit and a notice, against CC0 |
| Level Complete! (Umplix) | `oga level-complete` | CC0 | Tagged "Vocals". It is built from Apple Loops |
| Happy jingle soft (xkeril) | fs 688273 | CC0 | 15.3 s: too long for a 3 to 8 s sting |
| Goal cleared (colorsCrimsonTears) | fs 545697 | CC0 | 11.0 s, tagged buzz and electric |
| You've succeeded (Rolly-SFX) | fs 626259 | CC0 | 4.3 s, arcade and retro. Not ranked, because 1 to 3 cover the cue |
| Happy Loop #2 (danlucaz), pirate music loop (klavo1985), BirdFish Happy Loop (pinkinblue) | fs 569858, 351793, 425971 | CC0 | 7.4 s, 12.7 s and 18.1 s: too short for a 30 to 120 s loop. #2 is also dance or techno |
| Kenney "Music Jingles" | https://kenney.nl/assets/music-jingles | Page: "CC0 License"; `License.txt` in the zip: "License (Creative Commons Zero, CC0)" | Verified CC0, but the Steel and Pizzicato jingles measured 0.5 to 1.6 s, below the 3 s minimum. They could serve as effects later |
| Pixabay Music | https://pixabay.com/service/terms/ | Pixabay Content License | Not CC0, and the gate does not accept it (section 2) |

## 6. Paid options

None are proposed, because every cue has free CC0 candidates. The paid fallbacks under $5 in
[ASSET_SOURCING_SHEETS.md](ASSET_SOURCING_SHEETS.md) section 5 were **not** re-verified today.
Two of them state no licence. If the listening check rejects every free candidate for a cue,
LAI-14 will verify a paid option's exact price and terms for the owner. Nothing is bought without
the owner.

## 7. Integration notes (for the later PR, not done here)

- The sound packs are Freesound only today. `lai/apps/assets/sound_packs.py` has
  `SOUND_CATEGORY = "sound"` and file names `<asset id>.mp3`.
  `test_source_page_captures.py` assumes every declared sound's `source_url` is a Freesound page.
  An OpenGameArt pick, or a `music` category asset, needs that model and test extended in the
  integration PR.
- Freesound originals (WAV) need a signed-in account to download. The licence check needs no
  sign-in. If a Freesound loop clicks at its loop point as an MP3 preview, the owner chooses
  between a different candidate and a signed-in download of the original. The original is the
  same sound under the same licence.
- When approved, a candidate's capture moves from `candidates/` to sit beside its declaration.

## 8. Owner steps, in order

1. **Listening check** (owner's ears). For each ranked candidate, check:
   - the loop point (explore and puzzle);
   - gentleness for ages 3 to 8;
   - no vocals;
   - no resemblance to a famous tune or game theme;
   - for victory, that it does not feel like an arcade "win" sound.
2. **Approval.** The owner picks one candidate per cue, or rejects a cue, which then stays
   silent.
3. **Pack declaration.** A new music pack in `sound_packs.py`, with the extensions in section 7.
   It records the source URL, author, licence `CC0-1.0`, `source_sha256` (this sheet's hash, checked
   again on the day), `prepared_sha256`, modifications, `obtainedOn`, and the evidence archive. Plus
   ledger rows in `docs/ASSET_LICENCES.md`.
4. **Import and publish, behind D-H1.** `import_sound_pack` locally, but only after the separate
   D-H1 licence-enforcement PR has merged. Shared storage needs D10.
5. **Cue seed.** `seed_treasure_rush_sound` creates the three music cues for the published assets.
6. **Sound release.** Staff publish the sound library in Django Admin. Until then the cove stays
   silent, as section 1 describes.
