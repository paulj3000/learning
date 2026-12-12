## LAI-14: cross-realm checkpoint, respawn and server-completion fixtures (2026-12-12, `test/LAI-14-checkpoint-completion-fixtures`, from `main` `8c888709`)

Status: Development Complete (draft PR). Not merged, not owner-accepted.

- **What:** reusable cross-realm fixtures over every server-built realm (Treasure Cove, Pirate's
  Leap, Firepeak Volcano, Heart of Firepeak, North Pole Village in three bands, Crocodile Creek),
  driven by each realm's own seed data:
  - a saved checkpoint restores its own position on re-entry (`resolveSpawnCheckpoint`), and an
    unknown id falls back to the realm's first checkpoint;
  - engine-bridge resume places the child exactly at any checkpoint with no reached event, at the
    furthest earned checkpoint for a returning child, and nowhere on a first visit;
  - every engine-bridge hazard (9 across the realms) sends the child back once, to the last
    reached checkpoint, with one `PlayerRecovered` naming it;
  - a puzzle (or Treasure Cove's chest) attempt goes to Django for the open session and the
    region is re-read; a correct outcome awards nothing locally; the restored state comes only
    from the server's read.
- **Code (tests only):** `react/src/test/crossRealm/serverRealms.ts` (each realm's bootstrap and
  built manifest; the same file as in the navigation PR #371), `bridgeHarness.ts` (headless
  bridge host), `checkpointRespawn.test.ts`, `serverCompletion.test.tsx`.
- **Note:** `saveCheckpoint` saves only source-authored checkpoint ids (`KNOWN_CHECKPOINT_IDS`),
  so a server realm's progress position is restored by the bridge's earned-checkpoint resume,
  not by `lastCheckpointId`. The fixtures cover that resume path.
- **Tests:** `src/test/crossRealm/`: 19 passed. `npm run typecheck -w react` passed; oxlint and
  Prettier clean on the new files.
- **Not run:** full suites, lint/format gates, browser checks (merge readiness).
