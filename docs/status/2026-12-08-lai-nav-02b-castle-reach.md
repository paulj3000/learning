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
