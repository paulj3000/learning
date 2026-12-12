# Adaptive educational challenges (LAI-AI-04)

Status: server side merged to `main` in #298. The React chest presents the hints since
LAI-AI-22 (see "Chest presentation"), on a branch awaiting review.

## What it does

When a Treasure Rush chest draws from an enabled Question Studio pool (ADR-046), the server now
chooses *which* approved question the child sees by their mastery of its skill. Before this
change the choice was `secrets.choice` over the eligible, unused questions.

| Skill status (after review decay) | Target difficulty |
|---|---|
| LOCKED, INTRODUCED, no evidence | EASY |
| DEVELOPING, PROFICIENT | MEDIUM |
| MASTERED | HARD |

* **Closest wins, easier on a tie.** Each candidate is ranked by the distance between its
  difficulty and its own skill's target. When two are equally close, the easier one wins (the
  same rule as `react/src/features/adaptive/selection.ts`). A difficulty that is not on the
  ladder ranks last.
* **Relief is local.** If the child's last answer at this chest in this visit was wrong, the
  retry aims one rung easier. Nothing is stored. A wrong answer moves the mastery counters only
  through the existing evidence rules, so the next chest or visit aims at the target again.
* **Replay-stable.** Ties among the best-ranked candidates are broken by a SHA-256 of
  (session id, chest entity id, attempt number), so the same state always gives the same
  question. A repeated request for an outstanding challenge still returns the same attempt
  (`issue_chest_challenge`).
* **Hints from Question Studio.** `POST sessions/{id}/chests/{entityId}/challenge/` gains an
  additive `hints: string[]` field: the reviewed hint of the served revision, or `[]`. The
  server withholds a hint when it contains the graded answer as a whole number or spelled out
  ("42", "forty two"), when it is over 300 characters, or when the revision is no longer
  ACTIVE. At publish time Question Studio only *warns* about a hint that gives the answer away;
  at serve time it is a hard rule, applied the same way as the grade's number range.

## What did not change

* **Eligibility.** Only ACTIVE revisions that pass `selection.to_challenge` are candidates,
  which means arithmetic re-checked, grade range enforced, and the band's response modes. Pool
  configuration, `min_pool_size` and no-repeat-per-session are unchanged.
* **Grading and mastery authority.** Correctness still comes only from `grade_answer` on the
  attempt snapshot, and evidence still flows through `education.mastery.apply_evidence`. No
  model, client value or hint use changes the target except through server-graded evidence.
* **Fallback.** No pool, too few questions, or all used: the chest keeps its authored
  `ChallengeSpec` generator, exactly as before.
* **No model at runtime.** Selection and hints are pure database reads. No provider is
  called, so gameplay can never wait on model latency or provider failure. A test asserts this
  by installing a model client and an AI pipeline that fail if touched.
* **No schema change.** No migration. The chosen difficulty can be read back through
  `ChallengeAttempt.bank_revision_id`.

## Code

* `lai/apps/question_studio/adaptive.py`: the rules (`skill_statuses`, `target_for`,
  `choose`, `safe_hint`, `number_words`).
* `lai/apps/question_studio/selection.py`: `pick_bank_challenge` now uses `adaptive.choose`.
  New `bank_hints(attempt)`.
* `lai/apps/game_sessions/serializers.py`: `ChallengeResponseSerializer` adds `hints`.
* `docs/PLAY_API.md`: the response field.
* Tests: `lai/apps/question_studio/tests/test_adaptive.py`. `publish_questions` in that
  folder's `conftest.py` gained `difficulty` and `hint` arguments.

## Dependencies

* LAI-AI-02 (shared AI Adventure Engine) and LAI-AI-05 (context-aware NPCs) are present on
  this branch only as unreviewed WIP commits. This work does not import or depend on either.
  It builds on code already on `main`: Question Studio (ADR-046), `education.mastery`, and
  Treasure Rush chest play.
* LAI-AI-03 could not be found in this repository, so nothing here relies on it.

## Chest presentation (LAI-AI-22)

* **Parser.** `parse.issuedChallenge` reads `hints` leniently through `bankHints`
  (`react/src/api/play/parse.ts`). Hints are optional help, so a missing or malformed field
  never fails the challenge: anything other than a list of strings becomes `[]`, and entries
  that are not strings, are empty, are over 300 characters or repeat are dropped. At most three
  are kept. Whitespace is collapsed and an em dash becomes a comma so the line reads aloud
  cleanly.
* **Ladder.** `hintLadder` and `openedHints` (`react/src/features/region-play/regionPlayUi.ts`)
  use the bank hints in place of the authored strategy hints (`HINTS`) when there are any.
  Otherwise the ladder is exactly `HINTS` for the operation, so a generated challenge or an
  older server behaves as before.
* **Chest screen** (`ChestChallengePanel.tsx`). Nothing shows until the child taps **Help me**.
  Each tap opens one more hint, and the button goes away when the ladder is used up. Hints sit
  in a polite live region, so they are read aloud as they appear. No timer, no penalty, and
  every choice stays enabled. `hintLevel` (hints opened) is sent with the answer as support,
  and the server still grades.
* **Tests:** `react/src/api/play/playApi.test.ts`,
  `react/src/features/region-play/regionPlayUi.test.ts` and
  `react/src/features/island-map/three/extensions/regionPlay/RegionPlayCompanion.test.tsx`.

## Remaining work

* Browser QA of the chest with a bank pool that has reviewed hints, at merge readiness.
* Gameplay *variants* beyond question difficulty already have two selectors that this ticket
  leaves unchanged: client-side `resolveAdventureForSkillLevel` and server-side
  `education.director`. Unifying them is an architecture decision for the owner.
