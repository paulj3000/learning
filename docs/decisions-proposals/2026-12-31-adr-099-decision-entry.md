# ADR-099 decision entry for the ADR-091 to ADR-099 owner package

- **Status:** For the owner to decide. **ADR-099 is Proposed and is not accepted by this file.**
  Nothing here changes behaviour, a flag or a deployed environment.
- **Author:** LAI-12. **Reviewer:** LAI-14. **Written against:** `main` 2e096f48 (2026-12-31).
- **Decision text:** `docs/DECISIONS.md`, ADR-099. This entry is the one-page summary the owner
  decides from. It does not repeat the ADR; where they differ, the ADR is the text.

## 1. What the owner is asked to decide

Accept ADR-099: children see stars and their existing achievements, parents see one educational
progress dashboard, and XP, levels and coins stay built but not activated. Accepting it records
the decision and, once accepted, amends `docs/adventures/scoring-standard.md`. It does **not**
authorize production activation or a production backfill; each stays a separate, explicit
approval after Owner QA (D10).

## 2. Decision and alternatives

| Option | What it means | Verdict |
|---|---|---|
| **A. Accept ADR-099 as written (recommended)** | Stars plus existing achievements for children, age-banded; one parent progress dashboard; one restricted policy (stars, Learning Points, mastery milestones); XP, levels and coins not activated; ADR-011 part A retained | Matches every owner decision of 2026-12-30 (D1 to D11) and the standards (no manipulative rewards, nothing gated by points) |
| B. Accept with changes | The owner edits specific items (for example the Pathfinder "2 of 3" wording or the dashboard scope) | Fine; the ADR is edited, then accepted. Costs one more review |
| C. Do not accept yet | ADR stays Proposed; development continues in non-production only | Nothing new is blocked in development. Production readiness for scoring stays "No" |
| D. Supersede ADR-011 part A and turn on XP, levels and coins | The earlier draft (`docs/scoring/ADR_DRAFT_SCORING_ECONOMY.md`) | Not recommended: it contradicts D3, D4 and the adventure standards for ages 3 to 8, and the owner has not asked for it |

**Recommendation: A**, after the open items in section 4 are visible to the owner. The
recommendation is about the written decision, not about readiness to switch anything on.

## 3. Consequences of accepting

- `apps.scoring` can be developed, integrated and tested in non-production only, behind
  `LAI_SCORING_ENABLED` (default false). Production settings refuse an unapproved or unrestricted
  policy, so nothing awards by accident.
- The scoring standard's approved table gains stars and the parent-facing ledger; its prohibited
  list keeps every item.
- Replay stays playable and never awards twice. A later move to XP, levels or coins is a new
  decision, a new policy version and a pedagogical review first.
- Learning Points are never described as a measure of mastery.

## 4. Open items that stay open after acceptance

| Item | State |
|---|---|
| D6 erase versus rebuild | Owner approved Option A (erasure tombstone) on 2026-12-31. Backend build: draft PR #631 (in review). Not merged, not deployed |
| Privacy and legal question about the retained hashed source set | **Not decided.** The tombstone stores hashes of catalogue ids, which a dictionary of the public catalogue could match. The Privacy Policy fact stays as written; never claim "no personal data". The migration must not reach a deployed database before this is answered |
| Parent erase wording | Drafted in the D6 proposal (section 6); needs the owner's confirmation |
| Pedagogical review of the mastery thresholds | Outstanding; not claimed done |
| Owner QA of the child and parent presentation on real tablet and phone | Not run. The scoring section is Session F of the master checklist |
| Production activation, production backfill | Separate, explicit owner approvals. Not authorized |

## 5. Affected tickets and PRs

- Trello #201 (economy proposal), #205 (restricted policy), #208 and #210 (built, intentionally
  not activated), #211 (age-band presentation), #212 / GE-109 (backfill and erase, in development),
  #606 (Privacy Policy fact), #589 and #590 to #593 (production readiness tracking).
- Merged to `main`: #603, #612, #613, #614, #615, #616, #618, #620 (and #621 plan). Open: #631.

## 6. What this entry does not do

It does not mark ADR-099 accepted, does not record Owner QA, and does not change the ADR text or
the registry row. Acceptance is the owner's act; the registry row changes only then.
