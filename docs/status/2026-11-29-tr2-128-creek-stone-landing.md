## LAI-01 Treasure Rush 2.0: Crocodile Creek stones answer by landing (#128, #136; 2026-11-29, `feature/tr2-creek-stone-landing`, `main` `1686abf9`)

Status: Development Complete on its branch; merged to `main` in #161 (`d17b530f`, 2026-11-29), not owner-accepted. Owner priority 1 of
2026-11-29. Feature page: [regions/crocodile-creek.md](../regions/crocodile-creek.md), "Version 2".

- **What it adds:**
  - Creek layout version 2: `gameplay.targets` on the engine bridge (ER-01, PR #144). Each number stone is a `LAND` target whose `entityId` is its reed-walk post, so a landing makes the post's choice.
  - Two decoy stones (plain platforms, never answers) and a number mark on each stone (`tr2-stone-mark` SCENERY placements and the scene key `answerMarks`), so the stone shows its post's label and glow.
  - The puzzle layer answers a choice puzzle on `PlayerLandedOn` without opening a panel (`region-play/gameplayCommits.ts`, `AreaPuzzleLayer`). A full order is sent with `commitMethod: 'LAND'`; a wrong one clears with a kind word and the hint once due; replay is practice.
  - The reed-walk posts and the panel still answer in every band with no jump; both routes make the same submission.
- **Not in this PR:** pads by bouncing and bells by head bump (next increment); applying the Relaxed, Standard and Challenge commit time in the host (ER-06 host wiring); the asset itself (#137, LAI 07).
- No migration. No engine (`game/`) file changed. Django grades as before.
- **Tests:** Django on PostgreSQL 18: `apps/regions/tests -k crocodile` (40). Vitest by path: `crocodileCreekRegion.test.ts` (landing commits once per arrival on the real bridge, decoys commit nothing), `AreaPuzzleLayerLanding.test.tsx`, `gameplayCommits.test.ts`, the existing `AreaPuzzleLayer*` tests; typecheck.
