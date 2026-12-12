# LAI-NAV-02b: Storykeeper Castle required activities reachable without jumping

- **Status:** Development Complete (not merged, not owner accepted)
- **Card:** https://trello.com/c/Oi23uXF2
- **Branch / worktree:** `feature/LAI-NAV-02b-castle-reach` /
  `/Coding/learning-worktrees/wt-feature-LAI-NAV-02b-castle-reach`
- **Baseline:** `main` at `62d2ac00`
- **PR:** #314 (draft)
- **Owner rule (2026-12-08):** a required educational activity is reachable without jumping;
  jumping may give only optional challenges, rewards and shortcuts.

## Findings fixed (NAV-ENGINE-01, PR #302)

1. Illustration Studio, Painted Words (Pathfinder): the 0.3 m red and blue pads sealed the only
   walk to the painted wall. They are now 0.2 m, under the 0.25 m step. The yellow pad, off the
   walk, keeps 0.3 m.
2. Great Library, order the clues (Explorer): the north half of the library is not reachable on
   foot, so the clue note moves from the north shelves (12, -2.4) to the east shelves (14.1, -7).

## Evidence

- typecheck, content:check, golden:check: exit 0.
- Gated Vitest (manifests, castle, region, castleTale, discovery): 78 files, 1116 passed.
- `castleWalkReachability.test.ts` passes, and fails on main's layout (it guards the fix).
- #302's validator on a local merge: the three castle allowlist entries no longer occur; with them
  removed, 7 of 7 pass.

## Deferred

Playwright and desktop and tablet browser checks (LAI 05). Removing the three allowlist entries
falls to whichever of #302 and #314 lands second.

## LAI-NAV-02c follow-up (LAI-12, 2026-12-12, card 9CByscz4)

The original author is archived. The manager routed the fix here, and it was pushed as normal
commits, not force-pushed.

- `e3e21b21` merges `main` (`8c888709`) into this branch. The merge was clean.
- `74ebf55d`: the Writing Room door (`castle-writing-room-door`) was not reachable on foot for
  Pathfinders and Explorers. The six page stones (`storybook-pathway` p1 to p6), 0.3 m tall,
  stood in the only walk to the door's bay. The `PAGE_PATHWAY` preset is now 0.2 m, under the
  0.25 m step:
  - no stone moved;
  - each stone is still there to step on;
  - the learning steps are unchanged, because the page stones answer nothing.

  The pattern stones did not need to change.
- Tests: `castleWalkReachability.test.ts` passes 13 of 13. Three of them fail at 0.3 m. Castle and
  manifest neighbours pass 879 of 879 in 55 files. These were run with a local, uncommitted Vite
  `server.fs.allow` override, needed only because of this workstation's symlinked
  `node_modules`.
- NAV-ENGINE-01 (#302): tested in a local scratch tree that merges this branch with #302's head
  `e17ce289`. The validator finds nothing in the castle, and its four castle `KNOWN_FINDINGS`
  entries go stale: the Writing Room door, the two painted-words entries and the library clue
  note. With those entries removed, the validator passes 7 of 7.

  The stale-entry check means the entries can be removed only once this branch and #302 are in
  the same tree. The PR that merges second removes all four, together with the two card
  constants they use.

## 2026-12-12: main 7da07f8f merged; #302 allowlist entries removed (LAI 12)

- Merged `main` `7da07f8f` (with #302, NAV-ENGINE-01) into this branch as a normal merge
  (`0648c07d`); no conflicts.
- #302 merged first, so this PR removes the four storykeeper-castle `KNOWN_FINDINGS` entries
  this branch fixes (painted-words, painted-words-again, order-the-clues clue-note and the
  Writing Room door) and the two card constants they used. The list is now empty, and the
  validator doc says so.
- Tests (by path, local): `navigationGraphValidation.test.ts`, `castleWalkReachability.test.ts`
  and `src/test/crossRealm/` 5 files, 47 passed. `tsc --noEmit` clean.
