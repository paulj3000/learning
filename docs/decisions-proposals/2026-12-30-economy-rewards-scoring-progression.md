# Proposal: economy, rewards, scoring, persistence and educational progression

- **Status:** Proposed. For the owner to decide. Docs only: no code, no setting and no policy is
  changed by this document, and no economy is activated.
- **Ticket:** [#201 GE-100](https://trello.com/c/ZOB6w4DK) (children GE-101 to GE-110). Owner
  directive 2026-12-30: one consolidated proposal.
- **Author:** LAI-12. **Reviewer:** LAI-14.
- **Baseline:** `main` e2aa8595.
- **Would amend if accepted (option C, recommended):** [scoring standard](../adventures/scoring-standard.md)
  (the "Approved" table). **Would supersede (option B only):** ADR-011 part A.
- **ADR number:** not reserved. 099 was the first free number on `main` when this was written;
  the owner or manager reserves it on `main` before any ADR text is written.
- **Not done by this proposal:** any approval, activation, backfill, deploy or live data change.
  Nothing on #205, #208, #210, #211 or #212 starts until the owner decides.

## 1. What the owner is deciding, in one paragraph

A complete scoring engine is already on `main` and **off**. It can award XP, Learning Points,
coins and stars from things the server itself recorded, show levels and a parent panel, and
backfill existing children. Two accepted, mandatory rules forbid turning it on as built (ADR-011
part A and the scoring standard: no XP, coins or levels as the centre of play). So the decision is
not "build it" but **how much of it, if any, a child between 3 and 8 should ever see**, and what a
parent sees. The recommendation (option C) turns on only what is safe for ages 3 to 8 and useful
to parents, and leaves the rest built but dormant.

## 2. Current state on main

Verified by reading the code and docs below, and by running `pytest apps/scoring` on this
baseline: **342 passed**. No browser run, no live data.

### 2.1 What exists

| Area | State | Where |
|---|---|---|
| Rewards | Deterministic `RewardRule` grants an `ItemDefinition` once per child (`GrantedRule`). Keepsakes, badges, collectibles, journal entries. No currency. This is what every shipped adventure uses | `catalog.RewardRule`, `inventory.GrantedRule` |
| World as the record | A persistent, visible `WorldChange` (bridge repaired, chest left open). Append-only, once per child, location and key | `progression.WorldChange` |
| Learning evidence | `SkillEvidence` per graded answer with a support level; `SkillProgress` LOCKED to MASTERED with review decay. Thresholds are documented as initial and **not pedagogically validated** | `education/mastery.py`, `react/.../mastery/status.ts`, `tests/golden/mastery.json` |
| Parent view of learning | By skill, no transcripts. Learning insights (AP-09). The Learning Analytics Engine (LAE, ADR-095) shipped **unflagged** with DS9 (#596): its parent dashboard section and `analytics/*` routes are live today. Only ALE (the adaptive engine) is behind a flag | `scoring/insights.py`, `analytics/`, `education/` |
| Scoring engine (GE-100 to GE-110) | New app `apps.scoring`: versioned policies and rules, append-only idempotent ledger keyed per child, projections rebuilt from the ledger, read-only child API (`GET scoring/`, `GET scoring/awards/`), parent erasure (`DELETE scoring/`), realm mappings, `scoring_reconcile` backfill and `scoring_verify_projections` | `lai/apps/scoring/`, `docs/scoring/` |
| React | `features/scoring`: XP and level indicator, learning points, coin counter, stars, personal best, trophies, results, notifications, a parent panel. All return nothing while scoring is off | `react/src/features/scoring/` |

### 2.2 What is switched off or provisional

- `LAI_SCORING_ENABLED` defaults **false**. Off, `GET scoring/` answers `enabled: false`, nothing is
  awarded and the client shows no numbers.
- `LAI_SCORING_ALLOW_UNAPPROVED` defaults false and **production settings refuse it**. A policy
  awards in a deployed environment only with `economy_approved_at` set by a superuser.
- The only policy that exists is the **development fixture** ("provisional, not approved"). A
  database constraint means it can never be approved. Its values, for review:

| Rule | Currency | Amount |
|---|---|---|
| Correct answer | Learning Points | 100 |
| Learning challenge | Learning Points | 250 |
| Mastery milestone (proficient or mastered) | Learning Points | 500 |
| New location | XP | 50 |
| Secret discovery | XP | 150 |
| Puzzle completion | XP | 150 |
| Quest completion | XP | 250 |
| Adventure completion | XP | 500 |
| Realm milestone | XP | 1000 |
| Platform course | XP | 250 |
| Jump challenge | XP | 100 (awards nothing: no server record of a jump exists) |
| Treasure pickup (collectibles only) | Coins | 10 |
| Adventure star | Stars (0 to 3 per area) | 1 |

  Ten levels, starting at XP 0, 500, 1,500, 3,000, 5,000, 8,000, 12,000, 17,000, 23,000, 30,000.
- Nothing has been backfilled anywhere. No economy is active in any environment.

### 2.3 Guarantees already built (they hold whatever is decided)

- The client never sends an amount, and there is no write route for awards.
- An award key is `v1|kind|ref|currency|group`: it leaves out the policy version, so a replay, a
  retry, a second tab, a backfill or a **new policy version never pays twice**. There are no
  repeatable awards.
- A mistake, hint, supported answer, fall, respawn or alternative route costs nothing: the
  decision function has no input for them. No timers, streaks, leaderboards, purchases, shop,
  trade, randomness or rarity pressure exist in the engine.
- Coins are earn-only with no sink. Stars are never lost.
- Awards come only from server-graded or server-bounded records. Jump and course claims from the
  client never count. Playground and `dev-` scopes never award.
- Ledger rows hold content ids and amounts only. Logs carry counts and exception types.

### 2.4 Gaps found while preparing this proposal

1. **The HUD is not age-band aware.** `features/scoring` has no band logic. A Sprout (3 to 4) would
   be shown the same numbers as an Explorer (7 to 8), and Sprouts cannot read them.
2. **Two parent progress surfaces.** The learning insights (AP-09) and the LAE analytics already
   show to parents today. Turning scoring on would add a second surface, the scoring parent panel.
3. **"Erase" does not forget.** `DELETE scoring/` erases the ledger, but the awards are derived, so
   a later `scoring_reconcile` re-derives them from the progress that remains. Only deleting the
   underlying progress or the child removes them (documented in `MIGRATION_PLAN.md` section 6).
4. **Mastery thresholds are not validated** by a pedagogical review, yet Learning Points (500 for
   a milestone) and "subject mastery" build on them.
5. **A legacy quest overlaps.** `treasure-rush-cove` completes on the same chest as Pip's quest;
   a suppress rule keeps it from paying twice. Retiring it is a content decision.
6. **Jumps have no server record**, so movement can never earn (options in
   `TRUST_BOUNDARY.md` section 7).

## 3. Decisions needed

Each has options, a recommendation, consequences and what it unblocks.

### D1. Does a numeric economy exist for children at all?

| Option | What a child sees | What a parent sees | ADR-011 and the standard |
|---|---|---|---|
| **A. World only** | Nothing new. The world change and keepsakes stay the reward | Existing learning insights | Unchanged. The engine is removed, or stays dormant forever |
| **B. Engine as built** | XP, levels, Learning Points, coins, stars, personal best | The scoring panel | ADR-011 part A superseded, standard rewritten |
| **C. Stars and achievements for children; the ledger for parents (recommended)** | Stars per adventure ("2 of 3"), the existing keepsakes and trophies. No XP, levels or coins | Learning Points and subject mastery, once, in one parent view | ADR-011 part A **stays**. The standard's approved table gains "stars" and a parent-facing ledger |

**Recommendation: C.** It keeps the promise in `CLAUDE.md` ("learning makes the island grow", no
numeric score as the centre of play) and gives parents a durable record, which A does not.
Stars are a count of goals met ("what you have done", already the standard's wording), not a
currency. B adds the elements that carry the most risk for 3 to 8 year olds (see section 4) for
no learning benefit that the world change does not already give.

**Consequences of C:** XP, levels and coins are built but not activated. The first approved
policy simply has no XP, level or coin rules, so the engine cannot award them even if a flag is
flipped by mistake. A later move to B is a new policy version and a new decision, with no data
rework (awards are derived).

### D2. What numbers may a child see, by age band?

| Option | Consequence |
|---|---|
| **A. Pictures only for Sprouts, stars for Pathfinders and Explorers (recommended)** | Matches reading ability; needs an age-band input in the HUD (#211) |
| B. The same numbers for every band | Sprouts see numbers they cannot read; simplest to build |
| C. No child-visible scoring at all | Safest; children lose the stars feedback |

| Band | Recommendation |
|---|---|
| Sprouts 3 to 4 | **No numbers.** Stars drawn as pictures, no text; achievements as the item picture and a spoken line. The narrator may say "you found a star!" |
| Pathfinders 5 to 6 | Stars as "2 of 3" with the picture, read aloud. No XP, no levels |
| Explorers 7 to 8 | Stars and achievements. Still no XP, levels or coins under option C |

In every band: no personal best shown to a child (it invites comparison with oneself and, if
shared, with others), no total, no rank, no "next level in N", no number that can go down.
Needs: an age-band input to the HUD (gap 1), done in #211.

### D3. Coins

| Option | Notes |
|---|---|
| Never activate; leave the currency code dormant (recommended with C) | Coins have no sink, so they are a number with no meaning to a 5 year old. A currency also invites later "what can I buy" product pressure that section 12 of `CLAUDE.md` rules out |
| Activate earn-only | As built. Still a counter that only goes up |
| Add a sink (cosmetics) | A shop. Out of scope and against the standard (no purchases or pushes toward them). Not recommended |

### D4. XP and levels

| Option | Consequence |
|---|---|
| **A. Never activate for 3 to 8 (recommended)** | No end state, no comparison; XP and level code stays dormant |
| B. Explorers (7 to 8) only, after a pedagogical review | Needs reviewed thresholds; levels must never gate content or hints |
| C. All bands | Highest risk for 3 to 6; not recommended |

Recommend **not activating** for 3 to 8 year olds. Levels create an end state ("level 10, nothing
left") and a comparison between a child and their own earlier self or a sibling. If the owner
wants them for Explorers only later, the ten provisional thresholds need a pedagogical review
first and levels must never gate any content, hint or adventure.

### D5. Learning Points and one parent view

| Option | Consequence |
|---|---|
| **A. Parent-visible only, in one parent surface with the existing insights (recommended)** | No second panel to keep in step; #211 merges the two |
| B. Keep both the scoring panel and the insights | Two surfaces describing progress; mismatch risk |
| C. Show Learning Points to children | A number about learning becomes a thing to chase; not recommended |

Learning Points come from graded answers and mastery milestones, so they are the one number that
is genuinely about learning. Recommend: **parent-visible only**, shown with the existing
learning insights (AP-09 and LAE) in **one** parent surface instead of two, and described as
"questions answered and skills practised", never as points to chase. The mastery thresholds they
depend on stay the shared, golden-vector-tested ones, and their pedagogical review stays a
separate item (not blocked by this decision, and not claimed done).

### D6. Persistence, replay and erasure

| Option | Consequence |
|---|---|
| **A. Confirm items 1 to 3, and erasure as built with honest parent wording (4a) (recommended)** | No code; parents are told progress is rebuilt from what the child has done |
| B. Add a tombstone so erasure sticks (4b) | A small code change; the ledger and the backpack then disagree |
| C. Repeatable awards for replay | Reverses a built guarantee; invites farming; not recommended |

Decide and record:

1. **Awards are once per child per source, forever** (confirm: no repeatable awards, replay
   earns nothing). Recommended: confirm.
2. **The ledger is append-only and rebuildable.** Corrections only by a superuser with a reason
   (`scoring_correct`), never an edit. Recommended: confirm.
3. **Retention:** keep ledger rows until the parent erases them or the child is deleted.
   Recommended: confirm; no other retention rule is needed because the rows hold content ids and
   amounts only.
4. **Erasure (gap 3).** Options: (a) as built, with parent-facing wording that says plainly that
   progress is rebuilt from what the child has done (recommended: honest and simple); (b) make
   `DELETE scoring/` also write a tombstone so reconcile never re-derives (more code, and a
   mismatch with the backpack); (c) tell parents to delete the child's progress instead. Needs
   the owner's choice and, for (b), a small change.

### D7. The legacy `treasure-rush-cove` quest

| Option | Consequence |
|---|---|
| **A. Keep the suppress rule for launch (recommended)** | One accomplishment pays once; nothing to change |
| B. Retire the quest now | Cleaner data; children who started it keep progress only if content migrates it |

Keep the suppress rule (nothing to do, one accomplishment pays once) or retire the quest. Under
C this matters only for stars. Recommended: keep the suppress rule for launch; retire later as a
content decision.

### D8. Authoritative jumps

| Option | Consequence |
|---|---|
| **A. Keep deferring (recommended)** | Movement earns only through what it reaches |
| B. Authored jump challenges with a bounded intake | New model, route and content; server-bounded awards for jumps |
| C. Checkpoint sequences | More cost than B, same boundary |

Recommended: **keep deferring** (option 3 in `TRUST_BOUNDARY.md` section 7). Movement earns
through what it reaches (pickups, secrets, the chest at the goal). A server-bounded jump record
would be new model, route and content work with no benefit to the launch.

### D9. Policy approval and enablement

| Option | Consequence |
|---|---|
| **A. One approved policy for option C, a deploy-time owner step per environment (recommended)** | Smallest surface; no XP, level or coin rule can award |
| B. Approve the full provisional policy | Activates XP and coins; only with D1 B |
| C. Approve nothing yet | Engine stays off; #205 to #212 stay held |

1. A non-fixture policy is authored in Django Admin (clone, edit the draft, approve, activate).
2. Approval is a superuser stamp (`economy_approved_at`), done by the owner per environment.
3. Each environment turns on `LAI_SCORING_ENABLED` separately.
Recommended: approve **one** policy for option C (stars, Learning Points, mastery milestones,
no XP, level or coin rules), as a deploy-time owner step after the ADR text is accepted. The
rollout is the nine steps already in `MIGRATION_PLAN.md` section 3.

### D10. Production backfill

| Option | Consequence |
|---|---|
| **A. Dry run, owner go, backfill, verify, then enable (recommended)** | Existing children's earned stars appear once; the backfill is idempotent, and a child's awards can be erased (a later reconcile would re-derive them from the progress that remains) |
| B. Enable first, let play catch up | Existing progress does not show until each child plays |
| C. No backfill | Existing children start from zero stars |

Recommended: after approval and before enabling, run `scoring_reconcile --dry-run` and give the
owner the counts, then the real backfill with the owner's go, then `scoring_verify_projections`.
It is idempotent and writes derived rows only; under C the visible effect is that existing
children's earned stars appear. Nothing about the backfill is run by this proposal.

### D11. ADR handling

- **C:** a short ADR ("Stars and a parent-facing progress ledger; XP, levels and coins not
  activated") that references this proposal and `ADR_DRAFT_SCORING_ECONOMY.md`, amends the scoring
  standard, and leaves ADR-011 part A in force.
- **B:** the existing draft ADR is the text; ADR-011 part A is marked superseded.
- **A:** record the decision; mark `apps.scoring` dormant or remove it in a later task.
The number is reserved on `main` first.

## 4. Risks for ages 3 to 8

| Risk | Where it could appear | Mitigation in this proposal |
|---|---|---|
| Reward-chasing, compulsive loops | XP, levels, coins, "next level in N" | Not shown to children (C); no repeatable awards; stars are capped at 3 per area |
| Loot-box feel, variable rewards | Any randomness | None exists; rewards are deterministic and once only |
| Penalty for a mistake or hint | Score deductions | None possible by design; no input for them |
| Shame or comparison | Personal best, totals, ranks, siblings on a shared tablet | Personal best hidden from children; no totals or ranks; no leaderboards |
| Pressure to return | Streaks, timers, daily rewards | None exist (ADR-053) |
| Numbers a Sprout cannot read | HUD | No numbers for Sprouts; pictures and speech (D2) |
| Spending or purchase | Coins | Coins not activated (D3); no sink exists |
| Parent confusion | Two progress panels | One parent surface (D5) |
| Privacy | Ledger rows | Content ids and amounts only; parent erasure; child deletion cascades; "erase does not forget" stated plainly (D6) |
| Wrong values frozen in | A policy approved too early | Policy versions are new rows and never re-pay; corrections are append-only |

## 5. What each choice unblocks

| Decision | Unblocks |
|---|---|
| D1 (and the ADR) | Everything below. Until D1 is made nothing is approved or activated |
| D9 (policy values) | #205 (policy approval), then every other step |
| D3, D4 | #208 and #210: under C they close as "built, not activated", with no code |
| D2, D5 | #211 (HUD and parent view) |
| D6, D10 | #212 (backfill and enablement) |

## 6. Order of the five cards once approved

The order is the same under B and C; the scope of each card differs. **None of them starts
until the owner decides.**

1. **#205 (GE-102), policy.** Author and approve the first non-fixture policy in Django Admin (D9).
   Every other card needs a real policy first. Deploy-time owner step per environment; no code.
2. **#208 (GE-105), XP, levels, Learning Points and subject mastery.** Under C: confirm Learning
   Points and subject mastery on the approved policy and mark XP and levels "not activated"
   (no code). Under B: review the thresholds and the level copy first.
3. **#210 (GE-107), coins and stacking.** Under C: "not activated"; verify stacking on stars only.
   Under B: confirm earn-only and add copy.
4. **#211 (GE-108), HUD, results and parent view.** After the values are final. Adds the
   age-band input (Sprouts: pictures only), merges the parent surfaces (D5), reduced motion,
   screen-reader text, and checks desktop, tablet and phone in a browser.
5. **#212 (GE-109), migrations, backfill and adapters.** Last, because enabling and backfilling
   are the only steps that touch real children's data: `scoring_reconcile --dry-run`, the owner's
   go, the backfill, `scoring_verify_projections`, then `LAI_SCORING_ENABLED` on.

## 7. What the owner needs to say

One line per decision is enough, for example: "D1 C, D2 as proposed, D3 never, D4 never,
D5 yes, D6 confirm with 4a, D7 keep, D8 defer, D9 approve one policy, D10 dry-run first,
D11 short ADR." Anything not answered stays as it is: dormant, off, and unapproved.

## 8. What this proposal did not verify

- No browser run, no tablet or phone check, no accessibility test of the HUD.
- No pedagogical review of the mastery thresholds.
- No live or production data, and no count of how many children would be backfilled.
- The five cards' Trello comments were read for status; the dependencies between them follow
  `docs/scoring/` and the reconciliation in `docs/status/2026-12-20-owner-qa-reconciliation.md`.

## 9. Sources

`docs/DECISIONS.md` (ADR-011, ADR-053, ADR-072), `docs/adventures/scoring-standard.md`,
`docs/scoring/` (`ADR_DRAFT_SCORING_ECONOMY.md`, `SCORING_CONTRACTS.md`, `TRUST_BOUNDARY.md`,
`MIGRATION_PLAN.md`, `SCORING_AUDIT.md`), `lai/apps/scoring/` (`fixtures.py`, `models.py`,
`insights.py`), `lai/config/settings/base.py` and `production.py`, `react/src/features/scoring/`,
`docs/status/2026-12-20-owner-qa-reconciliation.md`, and the Trello cards #201, #205, #210.
