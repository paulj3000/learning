## LAI-AI-22: chest hint presentation for AI-04 bank hints (2026-12-12)

**Status:** DEVELOPMENT COMPLETE, awaiting review (LAI-10, branch
`feature/LAI-AI-22-chest-hints`, baseline `main` `8c888709`). Not merged or deployed. No AWS, no
model calls. Browser QA deferred to merge readiness. Trello `uQqztzKr`. The card's preserved
"attempt-3" work was looked for and not found (no branch, PR or worktree), so this is a fresh
implementation in the card's allowed paths, reassigned from LAI-13 to LAI-10 by the agent
manager.

- **Parser** (`react/src/api/play/parse.ts`): `issuedChallenge` gains `hints`, read by
  `bankHints`. A missing or malformed field becomes `[]`, never an `invalid_response`. Bad
  entries are dropped, at most three are kept, whitespace is collapsed and em dashes become
  commas. `IssuedChallenge.hints` is optional in `types.ts`, so other producers of the type
  (a fixture in `npc-manager`) are unchanged.
- **Ladder** (`react/src/features/region-play/regionPlayUi.ts`): `hintLadder` and `openedHints`.
  Bank hints replace the authored `HINTS` when present. Without them the ladder is `HINTS` for
  the operation (two rungs, the old `MAX_HINT_LEVEL`), so the screen behaves exactly as before.
- **Chest screen** (`ChestChallengePanel.tsx`): one hint per **Help me** tap, button removed
  when the ladder is used up, hints in the existing `aria-live="polite"` list. No timer, no
  penalty, choices unchanged. The server still grades; the client never sees the answer.
- **Docs:** `docs/ai/ADAPTIVE_CHALLENGES.md` status and a "Chest presentation" section.
- **Checks:** `npx vitest run --maxWorkers=2` on `src/api/play/playApi.test.ts`,
  `src/features/region-play/regionPlayUi.test.ts`,
  `src/features/island-map/three/extensions/regionPlay/RegionPlayCompanion.test.tsx`,
  `src/features/npc-manager/dialogue/triggers.test.ts`,
  `src/features/region-play/useRegionPlay.test.tsx`,
  `src/features/region-play/treasureCoveView.test.tsx` and
  `src/features/region-play/regionPlayState.test.ts`: 7 files, 199 tests passed.
  `npm run typecheck`: passed.
- **Deferred:** browser QA, Playwright, full lint and format gates, at merge readiness.
- **Shared components:** none changed beyond the additive optional field on the play API
  `IssuedChallenge` type.
