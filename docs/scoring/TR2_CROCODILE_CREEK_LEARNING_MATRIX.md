# Treasure Rush 2.0: Crocodile Creek learning and scoring completion matrix

Owner: LAI 06 (Scoring and Progression). Audited on `main` `d17b530f` (2026-11-30), after PRs
#111, #141, #142, #145, #146, #147, #149, #150 and #161 merged. Issues: #102, #112, #128, #133,
#135, #136. Trello TR2-06 (#292). Design: [TREASURE_RUSH_2_LEARNING_DESIGN.md](../TREASURE_RUSH_2_LEARNING_DESIGN.md);
contracts: [INTERACTIVE_LEARNING.md](INTERACTIVE_LEARNING.md) §2.4 (submissions), §2.5
(platforming), §4.1 to §4.3 (doubloons, O-8, Phase 3); ADR-076 and ADR-077.

Status words: **Done** = merged on `main` with tests; **Tested here** = behaviour already on `main`,
proved on the real creek seed by `lai/apps/regions/tests/test_crocodile_creek_learning.py` (this
branch); **Not built** = approved but not on `main` yet, with its owner; **Owner** = needs an owner
decision. Nothing here is owner-accepted.

## 1. Educational gameplay

| Requirement | Status | Where | Proof |
|---|---|---|---|
| Number sequencing by landing on stones (`LAND`) | Done (#161) | `crocodile_creek_layout.stone_targets`, `gameplayCommits.ts`, `AreaPuzzleLayer` | Vitest landing tests; creek layout tests; **tested here**: landing earns exactly what the panel earns, every band |
| Pattern recognition by bouncing on pads (`BOUNCE`) | Not built: LAI 01, increment 3 (`feature/tr2-creek-increment-3`, layout v3). Pads answer today with the action button | layout only; submission shape unchanged | **Tested here** (server side): `BOUNCE` grades and earns the same as the action button |
| Ordered answers with grotto bells (`BUMP`) | Not built: LAI 01, increment 3. Bells answer today with the action button | as above | **Tested here** (server side): `BUMP` the same |
| Action button and no-jump route equivalent | Done | reed-walk posts, panel, `submitChoice`; the only difference is `commitMethod` | **Tested here**: identical attempts, evidence, world changes, grants and items for `LAND`, `BOUNCE`, `BUMP`, `ACTION` and none |
| Age-appropriate content | Done (#147) | `crocodile_creek_content.py`: Sprouts 3 posts (1 to 3), Pathfinders 4, Explorers 5 | `test_crocodile_creek_content.py`; **tested here**: Sprouts at most 3 choices and short prompts; only the age band chooses content |
| Hints | Done (#127, #146) | `hintsShown`, `solve_puzzle` caps `hintsUsed`, support level | **Tested here**: a hint lowers only the support level (0, 1, 2, capped at 2, negative refused); world change and grants unchanged |
| Correct and incorrect feedback | Done | `AREA_COPY` ("Not quite. Let us try that again!") | **Tested here**: no shaming words or em dashes in any creek hint, prompt or explanation |
| Partial sequences | Done | client holds the order; Django refuses anything not a full permutation (400) | **Tested here**: a partial order, a repeated stone, a decoy or unknown stone, another band's variant, an unknown variant, the wrong shape and extra fields are all 400 and record nothing; the next full order is still the first, independent answer |
| Replay | Done | `PRACTICE_KINDS`: graded for feedback, nothing recorded | **Tested here**: replay (right and wrong, any method, same or new visit) adds no attempt, evidence, mastery, world change, grant or item |
| Checkpoint and water recovery keep learning progress | Done | `PlayerRecovered` only fades; the order is client state; nothing is sent | `test_gameplay_submissions.py` (falls and recoveries are never evidence); engine recovery tests; LAI 01's PR #166 (open) adds the Vitest "a splash and recovery keeps the part-built order" |
| Django authoritative | Done | `puzzles.grade`; `commitMethod` stored for analytics only (ADR-076) | **Tested here**: an unknown method (`JUMP`, `FALL`, `RECOVER`, lowercase, empty) is refused |
| Crates (v6, ER-02) | Open: LAI 01 PR #191 | `gameplay.breakables`, broken by a jump (`STOMP`) or the action button; engine state only | No server record, never evidence or reward; no required route depends on a crate (reviewed 2026-12-01) |
| Environmental exploration, secrets and discoveries (v5, v6: the secret tunnel and cavern, the high nest, the Bouncing Coconut, rolling logs) | Open: LAI 01 PRs #190, #191 | discovery zones are engine messages; the coconut is zone-scoped client state; logs only return the child to a checkpoint | Nothing recorded, so nothing can be graded, lost or duplicated (contract C-13); the cavern opens with the waterfall key, so it is never a way round the pads |

## 2. Scoring and rewards

| Requirement | Status | Proof |
|---|---|---|
| Doubloon collection and persistence, no COINS, not star goals | Done (#149) for the model, API and scoring. The creek's 20 doubloons are LAI 01 PR #184 (open): `DOUBLOON` placements through the existing pickup endpoint, by touch or the action button | `scoring/tests/test_doubloons.py` (15); #184's creek tests (once, no grant, 404 across families); **tested here** (`scoring/tests/test_doubloon_integrity.py`): simultaneous pickups record once, exploration is never evidence, found doubloons survive a restart and are not found twice |
| Single-award rules | Done | `GrantedRule` and `InventoryItem` unique per child; **tested here** under concurrency |
| Treasure chest reward (Palm Grove Pearl, O-8) | Done (#147, #149) | `test_crocodile_creek_play.py`; `test_doubloons.py` O-8 tests (no second Pearl, no duplicate ledger award) |
| Learning skill evidence | Done | **Tested here**: each creek answer records its variant's catalog objective; `puzzle_skill_report --strict` is clean for the creek |
| Adventure (course) completion | Done: the chest key `CROCODILE_CREEK_TREASURE_FOUND` is the completion record, once (Creek design §15) | `test_crocodile_creek_play.py` |
| Progression and route unlocks | Done: stones, then pads, then bells (`requiresChangeKeys`) | `test_crocodile_creek_play.py`; **tested here**: unlocks survive a session restart |
| Replay practice | Done | see §1 |
| Idempotent rewards; duplicate and concurrent submissions | Done | **Tested here**: three simultaneous bell solves make one attempt, one evidence row, one grant, one Pearl; simultaneous starts make one visit |

## 3. Fairness and accessibility

| Rule | Status | Proof |
|---|---|---|
| A missed jump is never a wrong answer | Done | engine commits only on a settled landing; partial orders are refused, never graded (tested here) |
| Falling into water never lowers scores | Done | recoveries send nothing (`test_gameplay_submissions.py`) |
| Motor and academic difficulty independent | Done | **Tested here**: Relaxed, Standard and Challenge serve the same puzzles and earn the same |
| Non-jump routes give equal evidence | Done | **tested here** |
| Sprouts get developmentally appropriate choices | Done | **tested here** |
| Hints supportive, never shaming | Done | **tested here** |
| Replay never inflates mastery | Done | **tested here** |

Known by design, for the owner: the "earlier wrong answer" support rule counts within one visit
(`failed_before` is per session). A child who answers wrongly, leaves, and answers right unhinted in
a new visit records an independent success. Changing it would change mastery for every Area, so it
is reported, not changed.

## 4. Parent reporting (existing contracts only)

| Dimension | Shown today? | Source | Gap |
|---|---|---|---|
| Skills practised | Yes | `GET children/<id>/skill-progress/`, dashboard "Skills practiced" | None. **Tested here**: creek answers counted once, replays ignored, owner only |
| Mastery | Yes, per objective | `skill-progress/` `recentLevel`; scoring `subjects` | React "Mastery by area" uses an 11-skill client graph and omits `comparing-and-ordering-numbers` (and 4 cove codes) |
| Learning objectives completed | Indirect (PROFICIENT/MASTERED) | as above | No separate "completed" concept; none is planned |
| Hints used | As supported successes ("needed a hint N times") | `supportedSuccessCount` | Raw `hintsUsed` not shown; the label also counts success after a wrong try |
| Adventure completion | No | `GET sessions/` lists `ADVENTURE` sessions only; scoring shows points per scope | "Courses completed" is an optional **owner** decision (learning design §8) |
| Replay practice | No | replays record nothing by design | Nothing to show without a new record; not proposed |

The design (§8) asks only that gameplay skills appear by skill, as they do. The remaining gaps are
dashboard presentation choices for the owner, not missing contracts.

## 5. Security and regression

| Check | Proof |
|---|---|
| Cross-child isolation (sibling and other family) | **Tested here**; `test_crocodile_creek_play.py` 401 and 404 |
| Forged learning submissions | #141 (`test_region_play_keys.py`); **tested here**: refused bodies record nothing |
| Invalid gameplay-target identifiers | **Tested here**: decoy or unknown stone, unknown puzzle, another Area's puzzle (404) |
| Duplicate reward claims and concurrent requests | **Tested here**; `game_sessions/tests/test_concurrency.py` |
| Accessible-route equivalence | **Tested here** |
| Treasure Cove compatibility | **Tested here**: creek play changes nothing in the cove's bootstrap or world changes; O-8 tests |
| Progress across session restarts | **Tested here** (complete and abandon) |

## 6. Open items and owners

1. Pads by bounce, bells by head bump: LAI 01, increment 3 (server already accepts both).
2. Creek doubloon placements (LAI 01 PR #184, open; server side reviewed, no change needed) and the
   "found N of M" display: LAI 01.
3. Host wiring of the platforming setting: LAI 04. The stored setting is on `main` (#150) and the
   region bootstrap serves it as `platforming`; `LocationWorldPage` does not pass it yet.
   No UI exists for the parent's control (`GET/PATCH gameplay-settings/`) or for the child's
   per-visit easier choice within `easiestAllowed` (O-3): GitHub #187, unassigned, for the owner to
   assign.
4. A Vitest proving a part-built order survives a water recovery: LAI 01, PR #166 (open).
5. Owner decisions: "courses completed" on the dashboard; the per-visit support rule above; the
   React "Mastery by area" skill list.

The reusable contract for later realms is `docs/scoring/GAMEPLAY_ASSESSMENT_CONTRACT.md` on branch
`docs/TR2-06-realm-learning-contracts` (its own PR).
