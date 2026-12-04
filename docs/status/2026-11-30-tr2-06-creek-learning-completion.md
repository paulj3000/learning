## LAI-06 Treasure Rush 2.0: Crocodile Creek learning, scoring and replay validation (#135 follow-up, #136; 2026-11-30, `feature/TR2-06-learning-completion`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #186), not owner-accepted. Matrix:
[scoring/TR2_CROCODILE_CREEK_LEARNING_MATRIX.md](../scoring/TR2_CROCODILE_CREEK_LEARNING_MATRIX.md).

- **Audit:** every TR2-06 deliverable (#141, #142, #145, #146, #149, #150) and the creek slice (#147,
  #161) are on `main`. The server side of the creek's learning contract was already complete; no
  production code needed to change. Pads by bounce and bells by head bump (LAI 01 increment 3), creek
  doubloon placements and "found N of M" (increment 4) and host wiring of the platforming setting are
  not built yet and are listed with their owners.
- **What it adds:** `lai/apps/regions/tests/test_crocodile_creek_learning.py`, tests on the real
  creek seed through the play API: commit-method equivalence (LAND, BOUNCE, BUMP, ACTION, none),
  invalid targets and partial orders refused with nothing recorded, unknown methods refused, hints
  lower only support, replay adds no evidence or mastery (same and new visit), concurrent bell solves
  and starts record once, progress across session restarts, sibling and family isolation, platforming
  setting independent of content and rewards, catalog skills (`puzzle_skill_report --strict`),
  Sprouts content size, supportive copy, Treasure Cove unchanged, and the parent's `skill-progress/`.
- **Parent reporting:** skills practised and mastery are shown through existing contracts. Course
  completion and replay practice are not shown; "courses completed" is an optional owner decision
  (learning design §8). No new reporting subsystem.
- **For the owner:** the support rule counts an earlier wrong answer within one visit only; the React
  "Mastery by area" omits `comparing-and-ordering-numbers`. No UI exists for the parent's
  platforming control or the child's per-visit easier choice: GitHub #187, unassigned.
- No migration. No production code changed.
- **Tests:** Django on PostgreSQL 18: `apps/regions/tests/test_crocodile_creek_learning.py`,
  `test_crocodile_creek_play.py` and `test_crocodile_creek_content.py`, 66 passed. Ruff check and
  format clean. Deferred to merge readiness: full suites, lint and build gates.
- **2026-12-01 addendum:** reviewed the open creek PRs #166, #184, #190, #191, #193 and #195 for
  scoring effects. Crates, the secret tunnel and cavern, the high nest, the Bouncing Coconut and
  the rolling logs are engine state only: nothing recorded, never evidence or reward. The creek
  doubloons (#184) use the existing pickup endpoint. Added
  `lai/apps/scoring/tests/test_doubloon_integrity.py`:
  - simultaneous pickups record once;
  - exploration is never evidence;
  - found doubloons survive a restart (complete and abandon) and are not found twice.

  With `test_doubloons.py`, 19 passed on PostgreSQL 18. The matrix gains the crate, exploration
  and doubloon rows.
