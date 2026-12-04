# GitHub #198 part 2: the Treasure Cove browser quest plays the five-stage cove

Status: Development Complete (not integrated, not owner accepted).
Branch: `fix/tr2-cove-acceptance-quest` from `origin/main` (`d17b530f`). It is stacked on #196
(`fix/tr2-choice-wrong-feedback`) and #203 (`fix/tr2-area-touch-once`), which merge first.
Coordinated with LAI 05; part 1 of #198 (the realm-explorer wording) stays with LAI 05.

## Cause of the failure

`treasure-rush.spec.ts` still played the adventure as it was before #102: chest counting
challenges and numbered rune stones that answer the pedestal. Since the five-stage redesign
(#102, `0ebfe0cc`, 2026-11-26), the rune stones are the objects of stage 4's `cove-forgotten-cave`
puzzle:
- a stone touched early says "Finish the part before this one first." (a kind refusal, by design);
- chests open themselves as stage rewards.

This was reproduced locally with a diagnostic spec that recorded the HUD toast for both the E key
and a click. No browser spec covered the five-stage cove at all.

## Change (test only, apart from the two stacked fixes)

The quest test now plays every stage as a child does:
- **Stage 1:** the three map pieces; a wrong sign gets "Not quite"; the grove sign opens the chest.
- **Stage 2:** the creek stones in order.
- **Stage 3:** the crates refuse until the key is found; then the brass key and the right crate.
- **Stage 4:** the three carvings, then the rune order.
- **Stage 5:** the torches.
- **After the stages:** the gate, Pip's finale, the bridge, the spyglass replay and the backpack.

How the test plays:
- Answers come from the variant the panel shows, read from what the bootstrap served.
- Django grades every answer, and the spec reads the solve responses.
- The HUD's "Find Pip's treasures: N of 4" is checked after each chest stage.

The new helpers are in `e2e/acceptance/support/coveStages.ts`. Crossing the bridge now holds the
key until the child is across (`walkUntil`), because on a slow software-WebGL host a stalled frame
looked like standing still and ended `walk` early.

## Defects the new quest found (both fixed in their own PRs)

1. **#196:** a wrong sign's "Not quite" did not show in the browser.
2. **#203:** after a solved choice or order stage, an unasked Practice panel opened once the reward
   closed.

## Results (local, isolated `lai_e2e` PostgreSQL, swiftshader WebGL)

- Desktop: 7 passed, 1 skipped (the touch test is tablet-only by design), 0 failed. The quest took
  89 s.
- Tablet: 3 passed, 0 failed.
- Before the change, on this host: 5 passed, 1 failed, 1 skipped, the same as LAI 05's report.
- oxlint, prettier and a strict `tsc` of the two spec files are clean.

Deferred: LAI 05's rerun on the integration candidate. `npc-2-treasure.spec.ts` still uses the
chest-challenge helpers (`answerInPanel`, `pictureAnswer`); it is not in #198 and was not run
here, so it may need the same update.
