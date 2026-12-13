## OD-8 (D21): shared humanoid skeleton and animation standard (2026-12-12, `docs/OD-8-character-animation-standard`)

**Status: Development Complete (a standard, docs only). Not owner acceptance.**

- Owner decision OD-8 of 2026-12-12, assigned to LAI 13. Baseline `main` `59c022bd`.
- **New:** `docs/adventures/character-animation-standard.md`. It covers:
  - the skeleton requirements: 17 required semantic joints, a joint map or profile per character, the rest pose, units and 60 joints or fewer;
  - clip naming and the minimum sets for talkable NPCs, walking NPCs and avatars;
  - semantic role mapping: the frozen `ANIMATION_STATES` to the clip vocabulary, with fallbacks;
  - retargeting: offline only in v1.0, OD-7 evidence for animation sources, checks by a person, recorded provenance;
  - compatibility validation (Proposed, advisory);
  - non-humanoid exceptions (generated keyframe characters, creatures, props);
  - the existing characters, which are not converted before release unless needed for function, and Finn.
- **Pointers added:** `docs/adventures/README.md`, `asset-standard.md` §7, `npc-standard.md` §8 and `docs/PLAYER_AVATAR_ASSETS.md`.
- **No ADR.** No runtime contract changes: `ANIMATION_STATES`, `ANIMATION_FALLBACKS`, the clip vocabulary and `animation_map` are unchanged. A runtime retargeter, a vocabulary change or a blocking validator would each need an ADR, with the number reserved first.
- **Open, for the owner through the manager:** whether Talk for the 15 Firepeak and North Pole NPCs and Orion counts as "needed for function". There is no Finn specification in the repository yet.
- **Proposed follow-ups**, each its own ticket: joint-map profiles in code (Mixamo, Quaternius) with tests; the advisory compatibility checks in §6; `suggest_mapping` learning laugh to ReactHappy and sad to ReactConcerned.
- The D21 answer is recorded in `docs/ASSET_OWNER_DECISIONS.md` on PR #407.
- Checks: `make docs-check` and prettier. Docs only, so no tests apply.
