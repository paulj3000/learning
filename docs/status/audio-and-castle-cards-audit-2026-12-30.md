# Audit: Treasure Rush audio (#252), Castle audio (#165) and Castle final acceptance (#171)

- **Status:** Finding (read-only audit, no code changed)
- **Owner:** LAI-10, Production Readiness hand-over from LAI-12 (LAI-12 confirms it touched nothing on these cards)
- **Baseline:** `main` 4e3906e1
- **Last reviewed:** 2026-12-30

The task was to reproduce or characterise the reported defect from code and existing tests, and
fix it if it is small. On all three cards the full comment histories say the same thing: there is
no open code defect. What is missing is audio **files** and **owner decisions**, which an agent
may not supply (no purchase, no unlicensed asset, no live AWS call, no owner acceptance). So this
is a written finding, not a fix.

## #252 Treasure Rush audio

| Question | Evidence |
|---|---|
| Is it a code defect? | No. The card itself says "not a code defect: silent by design until audio exists"; LAI-14's 2026-12-16 re-check says "No, as a functional defect". |
| What exists? | 13 of 16 required cues are CC0, sourced and published in **local development only** (packs `tr2-creek-sounds`, `tr2-cove-sounds`; LAI-07, 2026-12-01 and 2026-12-05). The card description ("no audio file exists") is stale. |
| What is missing? | The 3 music cues `music.treasure_rush.{explore,puzzle,victory}`: declared in `treasure_rush_cues.py`, no pack entry in `sound_packs.py` (checked on main today). |
| Why still missing? | Owner decisions D1 (music) and D10 (shared publication). Candidates are documented in `docs/audio/TREASURE_RUSH_MUSIC_CANDIDATES.md` (#503, merged 2026-12-16); "Music remains unapproved/unpublished; owner listening and licence evidence required." |
| Is missing audio safe? | Yes, by test. |

Tests run on main 4e3906e1: `treasureRushAudio.test.tsx`, `useCastleAudio.test.tsx` and
`castleSounds.test.ts`: 3 files, 97 passed. `pytest apps/audio`: 252 passed (own DB lai_lai10).

**Next steps (all owner or asset work, none for an agent):** owner listens to and approves the
music picks (D1); owner authorises the shared upload and sound release (D10); an integration PR
extends `sound_packs.py` and `test_source_page_captures.py` for OpenGameArt `music` assets, imports
behind D-H1 licence confirmation, and seeds the cues; the owner records playthrough section D as
heard. An agent can write that integration PR only after D1 approval names the tracks.

## #165 Castle sound and Polly narration (SC-R06)

No known code defect. The Place manifest 404 was fixed by GE-090-D7 (#63). Missing: the 18 castle
audio files (list in `docs/audio/STORYKEEPER_CASTLE_AUDIO.md` section 4; sourcing sheet merged in
#243, awaiting owner approval of CC0 sourcing), the music decision, the parent voice-consent
decision, the seed/assign/publish steps, and a real listen (P-13). The same 97 tests above cover
the castle fallback (silent, no throw, captions always shown).

## #171 Castle final acceptance (SC-R12)

Blocked on the owner playthrough only (acceptance guide section 4.6, about 60 to 75 minutes). The
owner accepted Castle 1.0 as meeting its specification on 2026-12-01; PR #106 is merged. The four
PostgreSQL journeys (#242) are regression protection. The card lists no open defect; the items that
remain are the 18 audio files (#165), final NPC models (#332), the ranks decision O-12 (#333),
tablet profiling and the Sprouts playtest (#334), Phaser retirement (#169, blocked on LAI-2303 and
the owner) and the voice-consent decision.

## Not verified here

- Nothing was heard, and no browser, device or live AWS check was run.
- `seed_castle_sound --dry-run` and `seed_treasure_rush_sound --dry-run` were not re-run (they need
  a seeded development database); the "ASSET NEEDED for 18" claim is the cards' evidence, from
  2026-12-04 and 2026-12-05.
- Items LAI-12 listed in the same package but outside these three cards (Quill panel P1, the P0
  direct entry) have not been audited by me.

## Owner decisions that unblock these cards

1. D1: approve (or replace) the three Treasure Rush music picks. Recommendation: approve after a
   listening pass; all candidates are CC0 with evidence.
2. D10: authorise the shared audio upload and sound release, one step at a time.
3. Approve CC0 sourcing for the 16 non-music castle cues (the same approval was given for Treasure
   Rush on 2026-12-01), and decide castle music and parent voice consent.
