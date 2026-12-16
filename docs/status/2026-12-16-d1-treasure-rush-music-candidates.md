## D1: Treasure Rush music candidates (2026-12-16, `docs/D1-treasure-rush-music-candidates`)

**Status: Development Complete (docs-only draft PR). Not owner acceptance; waiting for the owner's listening check.**

- Agent LAI-14, owner decision D1 relayed by the QA-STAB-01 manager on 2026-12-16. Baseline `main` `5d1653fa`.
- Scope: research and a candidate sheet for `music.treasure_rush.explore`, `.puzzle` and `.victory`. No audio is committed, imported, uploaded, published, seeded or wired, and nothing was bought.
- Added [`docs/audio/TREASURE_RUSH_MUSIC_CANDIDATES.md`](../audio/TREASURE_RUSH_MUSIC_CANDIDATES.md): per-cue ranked CC0 candidates, a quarantine, rejected candidates with reasons, the Pixabay finding (not CC0, not accepted by the gate), integration notes and the owner steps.
- Top picks, all CC0 and none heard yet:
  - explore: "Seaside Village" (KarateStudios, OpenGameArt);
  - puzzle: "Happy Lullaby (song17)" (cynicmusic, OpenGameArt);
  - victory: "Victory (short sting)" (xkeril, Freesound 706753).
- Quarantined: "Feel good island". Its licence was stated by a submitter, not the author.
- Added 11 text-only page captures under `docs/assets/licence-evidence/candidates/` (4 Freesound, 7 OpenGameArt). Their hashes are in the evidence README's `### Hashes` table, and the README has a new section describing them. They are kept out of `freesound/`, which `test_source_page_captures.py` reserves for declared sounds.
- Missing music never blocks QA: the silent fallback is unchanged and proven by `treasureRushAudio.test.tsx` (section 1 of the sheet).
- Checks run:
  - `scripts/check_engineering_docs.py`: passed;
  - `prettier --check` on the new and changed docs: clean;
  - `pytest` on `apps/assets/tests/test_pack_licence_evidence.py` and `test_source_page_captures.py`, because the evidence README changed: 10 passed;
  - `vitest run src/features/region-play/audio/treasureRushAudio.test.tsx` (the silent-fallback proof): 63 passed.
- Deferred: the owner's listening check and approval; pack declaration, import behind D-H1, cue seed and sound release (integration PR); full merge-readiness gates.
