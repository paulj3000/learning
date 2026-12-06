## LAI-12 LAI-CORE-T340 (Trello #340, GitHub #221) FP-P0-D: reconciling next-activity guidance with `main` (2026-12-05, `feature/lai-12-game-engine-activities`, from `main` 21569647)

Status: Reconciled. No new code. The work is already built in PR #234 and waits on the owner's
FP-P0-D decision and an authorized merge. This is not owner acceptance, and nothing is merged.

- **Existing work (not restarted):** PR #234, `origin/feature/GE-221-next-activity-guide` at
  `2e776722`, is Development Complete (LAI 04, 2026-12-04). It is not on `main` at 21569647
  (`git merge-base --is-ancestor` fails). Design:
  `docs/engineering/game-engine/next-activity-guide.md` on that branch; capability matrix row
  "Next-activity guidance" in `docs/engineering/game-engine/capability-matrix.md`.
- **The four proposal items, checked against `main` and #234:**

  | # | Proposal item | Where it is | State |
  |---|---|---|---|
  | 1 | Soft highlight on the next interactive object (`nextAreaStep`) | #234: `runtime/visual/guideMarker.ts`, `engine.guide.setTarget`, `RegionPlayCompanion` marks `nextAreaStep(...).entityId` | Built, not merged |
  | 2 | Compact edge arrow when the target is off screen | #234: `GuideArrow.tsx` (aria-hidden, takes no taps, edge only) driven by `engine.guide.bearing()` | Built, not merged |
  | 3 | Short pulse on the new route after a world change, with reduced motion | #234: `engine.guide.pulse()`, which fires when the next step changes; under reduced motion it only brightens | Built, not merged |
  | 4 | Contextual prompt at closed gates naming the activity | On `main` as content: zone `enterMessage` in `lai/apps/regions/firepeak_heart_layout.py`, for example `fh-zone-lava`: "Solve the stone numbers to build a bridge." #234 leaves this to realm authors (LAI 03) | Present for Firepeak |

- **Constraints kept by #234:** opt-in only (`guidance.nextActivity` in the manifest, or
  `scene.guidance.nextActivity` from Django), so no realm changes until its owner turns it on. No
  large overlay. The engine never grades or chooses progression; the host names the entity. The
  marker is never raycast and has no collider. It works across realms through the shared
  `LocationCompanionProps.guide`.
- **Missing authorized work:** none. Rebuilding #234 here would duplicate active work. The ticket
  says existing work must not restart.
- **Known integration note (LAI 05):** #234 conflicts with #208 in `ThreeLocationWorldView.tsx`.
  Land #208 first, then merge `main` into #234 and keep both imports
  (`docs/status/2026-12-05-lai04-wave2-runtime-regression.md`, section 4).
- **Gates (stopped before each one):**
  - the owner's FP-P0-D prioritisation decision (Trello #340);
  - the authorized merge of #234;
  - LAI 03 setting `scene.guidance.nextActivity` in the Firepeak seed;
  - the browser check on Firepeak with the flag on (merge readiness);
  - owner QA.
- **Tests:**
  - Not run here. `react/node_modules` is not installed in this worktree, so
    `npm --prefix react exec -- vitest run src/features/region-play/areaStepHint.test.ts`
    fails with `Cannot find package 'vite'`. Installing packages is outside this task.
  - #234's own record (from that branch): marker, arrow, engine, step and companion unit tests,
    and typecheck, pass. LAI 05 lists it as CI green
    (`docs/status/2026-12-04-lai05-integration-order.md`). That is the other agent's evidence, not
    re-verified here.
