# LAI-10: WORLD_CHANGE_INTEGRITY residual-risk fix, and the Sprout lighthouse answer (QST-1c)

- Ticket: LAI-10 (from LAI-15's release-candidate check, via the LAI 09–16 manager)
- Branch: `docs/LAI-10-world-change-integrity-lighthouse`, worktree `lai-10-ai-adventure-integration`
- Baseline: `6ad10413` (main)
- Gate reached: Development Complete (docs only). Not Owner Accepted; not merged.

## 1. Docs correction

`docs/security/WORLD_CHANGE_INTEGRITY.md`, "Residual risks": the "Adventure keys that are not
page keys" bullet still said `BRIDGE_REPAIRED` and `CLOCKWORK_LIGHTHOUSE_FIXED` were forgeable by
the generic POST. That has been stale since D13 for the bridge, and since OD-41 (#474) for the
lighthouse. It now says only keys outside `PROTECTED_ADVENTURE_KEYS` stay forgeable, and names
the three protected keys with their decisions. The "Protected keys" section above it was already
right (#474).

## 2. QST-1c: can a Sprout still obtain `CLOCKWORK_LIGHTHOUSE_FIXED` after OD-38?

**Yes.** This was checked read-only against `6ad10413`. Nothing in this PR changes code.

- **The variant served:** `the-dark-lighthouse-counting` serves `['SPROUT', 'PATHFINDER']`
  (`darkLighthouseAdventures.ts`). The Clockwork Harbor machine uses the
  `adaptive-adventure-entrance` (`clockworkHarbor.ts`). The overlay filters the variants to the
  child's band before choosing by level (`AdaptiveAdventureEntranceOverlay.tsx`), so a Sprout is
  always offered counting.
- **Where the key is recorded:** counting records the key on the server at its step
  `the-lighthouse-turns`. That is a legitimate producer under OD-41, so it is not forged.
- **What OD-38 changed:** it removed SPROUT from light-the-harbor's quest bands only. A Sprout
  cannot start the quest. The adventure and the key are unchanged.
- **The other variant is closed to Sprouts:** the server refuses a Sprout who starts
  `the-dark-lighthouse-groups` (404, the band filter).

### What that means for a Sprout's preserved light-the-harbor progress

OD-38 keeps a started quest whatever its band. Since OD-39, `restart-the-machine` is a BUILD on
the key, so every variant counts.

- **A Sprout on `restart-the-machine`:** OD-38 recorded this child as stuck, with no fix built.
  They now finish the quest by playing counting. The server's `refresh_active_quests` runs on
  adventure completion and does not check bands. It completes the repair stage and then
  `the-lamp-turns-again`, which is a BUILD on the same key, and the quest is COMPLETED. A
  Sprout who already holds the key from an earlier play is finished at the next refresh, or
  when the journal opens.
- **A Sprout on `hear-the-harbor-master-out`, who has not talked to the Harbor Master yet:**
  playing counting records the key, but the quest waits on that stage. The engine checks a
  stage's branches only after its required objectives (`quests/engine.py`). Once they talk to
  the Harbor Master, the stage's `CLOCKWORK_LIGHTHOUSE_FIXED` branch goes straight to
  `the-lamp-turns-again`, and the quest completes. This step follows from the engine and was
  not played end to end.
- **A Sprout who never started the quest:** they still get the key and the lit lighthouse from
  counting. They are not offered the quest (OD-38).
- **Progress kept:** nothing is deleted and no stage is removed. The objective ids are kept
  (OD-39), so recorded progress stays valid.

Evidence: a temporary scratch test, deleted and not committed, ran on `lai_lai10` and gave
3 passed:

- A SPROUT on `restart-the-machine` played counting over HTTP. The session COMPLETED, one key
  row was recorded at `clockwork-harbor` with the session as its source, and the quest reached
  COMPLETED with stages `[hear-the-harbor-master-out, restart-the-machine, the-lamp-turns-again]`.
- A SPROUT on the first stage stayed ACTIVE on `hear-the-harbor-master-out` after playing.
- A SPROUT starting the groups variant got 404.

## Checks

- `make docs-check`: passed (99 governed documents, 838 relative links).
- Deploy path: none. These are docs only.
