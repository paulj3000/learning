## LAI-14: Owner QA steps per realm for engine behaviours (2026-12-12, `docs/LAI-14-owner-qa-engine-steps`, from `main` `7da07f8f`)

Status: Development Complete (draft PR, docs only). Not executed in a browser, not owner-accepted.

- **What (task 4):** `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md`, an owner QA list of the shared
  engine behaviours, per server-built realm (Treasure Cove, Pirate's Leap, Firepeak Volcano,
  Heart of Firepeak, North Pole in three bands, Crocodile Creek): first-visit spawn, checkpoints,
  resume, hazard recovery, signal-switched platforms and quest unlocks, moving platforms,
  server-authoritative completion (including a Django-stopped attempt) and walkable required
  routes. It links each realm's own checklist instead of repeating its story, learning and reward
  checks.
- **Evidence:** checkpoint, hazard, platform, puzzle and unlock ids were read from each realm's
  built manifest on `7da07f8f` (the `react/src/test/crossRealm` fixtures' data), not written
  from memory. Each pass rule matches the code: bridge resume to the latest earned checkpoint,
  hazard recovery to the last reached checkpoint with the hazard's own as fallback, region-play
  lava and `resumeCheckpoint` for Firepeak Volcano, and reload-only completion in `useRegionPlay`.
  Each step names the headless fixture that checks the same rule.
- **Known defect carried into the steps:** LAI-14-XRV-01 (Trello `KUKP3z3S`), the Treasure Cove
  grove chest gaps, step TC-W2.
- **Tests:** none (docs only). Prettier ignores `docs/`.
