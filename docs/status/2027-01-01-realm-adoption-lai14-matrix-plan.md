# Realm engine adoption: matrix, dependency-ordered plan (LAI-14, 2027-01-01)

- **Status:** Draft, relayed through the manager session as **owner-approved for sequencing only**:
  this plan's dependency order (section 4) and the North Pole deferral (section 2) are approved.
  Everything else stays an open owner decision (section 9): R3 flag granularity, R7 NBDE-16
  placement, TR18–TR29 numbering, the Firepeak Heart canonical-unlock question (R4), and
  "Merge #707" itself. Nothing here authorizes a merge, a flag change or a deployment; no card was
  moved, no flag was changed, nothing was deployed. #711 (this PR) stays draft until the owner
  says "Merge 711."
- **Written against:** `main` `08148dd9`; the integration branch
  `integration/realm-engine-adoption-firepeak-treasure-cove`, originally at `83453667`, now
  **rebased onto `fd884102`** after the owner's "Merge 707" (the merge commit of #707 into that
  branch, verified independently: `fd884102`'s two parents are `83453667` and #707's head
  `e1fb081e`; the integration branch is now 0 behind `main`, 10 ahead; `git merge-tree` against
  `main` shows no conflict markers). Step (0) of section 4 (rebasing the integration branch) is
  therefore **done** — the owner's merge did it; no separate rebase PR is needed. One honest gap
  flagged by Agent 8 (LAI-16): this repository's CI triggers on PRs and pushes to `main`, not on
  `integration/*` pushes, so there is no CI run against `fd884102` itself — the closest evidence
  is that `fd884102` is content-identical to `e1fb081e` (which had 3 green CI) plus the two
  pre-existing integration-branch-only docs, so no new risk, but "3 green CI on the exact new
  integration head" is not literally true.
- **Assembled by:** LAI-14 (this agent, `feature/lai-06-agent6`/`docs/REA-lai14-adoption-matrix-plan`),
  from its own direct checks (marked **[verified]**) plus sections sent by LAI-09, LAI-10, LAI-11,
  LAI-12 and LAI-16, relayed through the manager session (marked **[reported]**, not
  independently re-verified by me unless noted). LAI-13's security/auth/deployment section was not
  received as of this version; the gap is listed in section 10.
- **Scope, per the owner's relayed priority order:** (1) Treasure Cove, (2) Firepeak, (3) North
  Pole only where an engine has a genuine authored use, (4) Welcome Harbor and Pirate Builder Bay
  regression. QPE stays server-side only this phase (no client mount, no journal bridge). No new
  engines; reuse NGE/DS9 contracts; flags stay off; flag-off must stay byte-identical.

## 1. Realm-by-engine adoption matrix

| Engine | Treasure Cove | Firepeak (+ Heart) | North Pole |
|---|---|---|---|
| WSE (checkpoint, Start-Over, `region_state`) | Code-live + tested: `test_wse_treasure_cove.py` (24), `region_state` chest tests (#546, 16) [reported, LAI-10] | Code-live, **untested**: one unrelated lock-gate fixture only (`test_wse.py:446`) [reported, LAI-10] | Code-live, **zero test mentions** [reported, LAI-10] |
| ALE, adaptive read/recommend | Tested: `test_ale_treasure_cove.py` [reported, LAI-10] | Untested; same call site, no realm allowlist found [reported, LAI-10] | Untested |
| ALE, evidence write (`record_puzzle_evidence`) | Live, realm-agnostic, fires on every puzzle solve already [reported, LAI-10] | Same | Same |
| DAD (dynamic adventure direction) | Reference module exists (`dad/cove.py`), flag off, **not a production caller** [reported, LAI-09/LAI-10] | **No Firepeak module exists** [reported, LAI-09] | **No module exists** [reported, LAI-09] |
| EML (mechanics registry) | Covered by Cove's puzzle kinds (implicit in Cove tests) | **Coverage for VALVE_SEQUENCE/OBSERVE_FEATURES/PLACE_PLATFORMS unconfirmed** — risk, not assumed [reported, LAI-09] | **Coverage for the realm's kinds unconfirmed** |
| NBDE (NPC) | Adopted and wired (`pip_content.py`); client decor still carries catalog-era ids, dialogue-vs-decor not confirmed [reported, LAI-12] | Adopted and wired **for the Heart only** (`firepeak_content.py`); the volcano's Professor Ember is still client-side TS, no Django NBDE content [reported, LAI-12] | Adopted and wired, 10 NPCs (`north_pole_content.py`) [reported, LAI-12] |
| QPE (quest registry) | Registered chain, **no client or realm caller**; no registered prerequisite chain for the Cove itself [reported, LAI-12] | Registered chain (`the-volcano-awakens` → `the-heart-of-firepeak`); **two sources of truth** for the Heart's unlock (QPE prerequisite and `FIREPEAK_VOLCANO_AWAKENED`) not shown to always agree [reported, LAI-12] | Registered chain, 9 linear quests; the only realm with a QPE test (`test_qpe_cross_realm_db.py:82`) [reported, LAI-12] |
| OIE (object interaction) | Registry mounted, **no UI consumer** outside the dev playground [reported, LAI-09/LAI-10] | Not mounted | Not mounted |
| LWE (living world) | Not mounted | Not mounted | Not mounted; flagged in NGE docs as risk of doubling snow/ash if ever added [reported, LAI-10] |
| CAPE (content authoring) | Available, not applicable (layout is code per CLAUDE.md §20) [reported, LAI-12] | Available, not applicable | Available, not applicable |

**Reading the matrix:** WSE, ALE-write and NBDE are already realm-agnostic in code and wired for
all three; what's missing for Firepeak and North Pole is realm-specific **test coverage**, not new
engine code. DAD, OIE and LWE have no authored use in Firepeak or North Pole today, so under the
"adopt only where a genuine authored use exists" rule, none of the three needs new code there this
phase. QPE is out of scope by the owner's standing rule (server-side only).

**Provenance of this table, explicitly:** every cell above is `[reported]` — relayed from LAI-09,
LAI-10 or LAI-12's own sections, not independently re-run by me against the code. The only rows in
this document I ran myself are sections 5 and 6 (marked `[verified]`). Treat this matrix as a
synthesis of others' audits, not a second independent audit.

## 2. North Pole applicability decision — recommend: defer

North Pole has the same generic WSE/ALE-write/NBDE code coverage as Treasure Cove and Firepeak,
but: zero DAD content, zero realm-specific WSE/ALE tests, and (per the NGE docs) the highest
environmental-effects risk if OIE/LWE adoption is ever considered there [reported, LAI-10/LAI-12].
**Recommendation:** North Pole's test-parity work comes *after* Firepeak's (section 3), not in
parallel, matching the owner's own numbering (3rd priority) and the "genuine authored use" rule —
there is no realm-specific authored engine use in North Pole today for a test to even target until
Firepeak's pattern is proven once. This is a sequencing recommendation, not a blocker: nothing
stops North Pole work starting once Firepeak's test-parity PR lands and its pattern holds.

## 3. Vertical-slice test specs

**Shared template** (converged independently by LAI-09, LAI-10, LAI-11 and LAI-12's sections; the
Cove's `test_wse_treasure_cove.py`/`test_ale_treasure_cove.py` are the existing reference):

1. Persistence across refresh, relogin and child switch (no client-storage dependency).
2. Checkpoint/restart: resume at the saved checkpoint; Start Over refused server-side when
   `mayStartNew` is false; unrelated progress, quests, items and mastery survive.
3. Replay: a completed chest/puzzle/adventure replays with no duplicate reward or double-counted
   world change.
4. Flag-off byte-identical: bootstrap/session/region-state bodies unchanged with every relevant
   flag off.
5. Hint fallback: ALE off or unavailable falls back to the authored hint level, never raises it,
   never crashes.
6. EML disabled-registry fallback: an unregistered mechanic kind is refused at both the validator
   and runtime grading, not silently mishandled.
7. Jump-dependent kinds (`PLACE_PLATFORMS`, `VALVE_SEQUENCE`) are excluded from any engine
   selection that has a non-jump-route requirement, not silently offered (jumping standard).
8. Sibling and cross-family isolation: a sibling sees no leaked state; another family gets 404.
9. One NPC-hint call through the real route per realm, asserting the same `ai.safety`/`ai.audit`
   shape with no child-identifying fields (parity check, not new work — the pipeline is shared).

**Treasure Cove — extend, don't rebuild.** The Cove already has 1, 2 (partially), 4 and 5 via
existing WSE/ALE tests. The concrete gap (LAI-09's spec, not yet built): a new
`test_world_state_persistence_cove_leap.py`, modeled on the proven `#641` pattern but exercising
the **real** Cove chest (`TREASURE_RUSH_COVE_CHEST_OPENED`) and Pirate's Leap riddle bridge
(`PIRATES_LEAP_RIDDLE_SOLVED`, `PIRATES_LEAP_CHEST_OPENED`) instead of a synthetic Welcome Harbor
unlock, covering points 1, 3 and 8 above through real server-graded actions. Full fixture and case
list is in LAI-09's section, available on request; not duplicated here to keep this doc a plan,
not a spec.

**Firepeak — build, following the Cove pattern.** No new engine code needed (section 1): the gap
is a Firepeak-scoped copy of `test_wse_treasure_cove.py`/`test_ale_treasure_cove.py` against the
Heart's real content (the lever/chain lava-crossing bridge puzzle), covering points 1–4 above.
**Precondition, flagged by both LAI-09 and LAI-10 as the likely actual blocker:** confirm with
LAI-11 (EML owner) that `VALVE_SEQUENCE`, `OBSERVE_FEATURES` and `PLACE_PLATFORMS` are registered
mechanics for the relevant age bands before writing this test — if they are not, the test should
assert the correct refusal (`MECHANICS_UNAVAILABLE`), not be written as if the engine already
grades those kinds.

## 4. Dependency graph and dependency-ordered plan

```
(0) Rebase the integration branch on current main -- DONE via the owner's "Merge 707" (fd884102)
     |
(1) #707 (movement/OIE/checkpoint audit) ---- no dependency, ready now
     |
(2) EML mechanic-kind confirmation (LAI-11) -- DONE, 2027-01-01 (R1 resolved, all kinds registered)
     |
(3) Firepeak WSE/ALE test-parity PR (new) ---- unblocked, ready to start
     |
(4) North Pole test-parity PR (new, deferred) - depends on (3) landing + holding
     |
(5) Cove persistence gap test (LAI-09's spec) - DONE: #713 MERGED (42c822f5)
     |
(6) Welcome Harbor / Pirate Builder Bay regression confirmation -- depends on (3),(5) landing
     (confirm flag-off byte-identical still holds; no new code expected)

Separately, not gating the above:
- #656 (card #587/B1 NPC provenance) -- depends on LAI-13 pushing a new head; re-review required
- NGE-WSE-G1 ticket (lastCheckpointId) -- filed, not scheduled; triggers only when a 3D scene
  first renders under an AdventureEntryGrant (none of the three realms do today)
```

## 5. The 17 "awaiting integration" Development-Complete cards — none are in Phase 1 scope

Cross-checked against `docs/status/dc-reconciliation-2027-01-01.md` **[verified, LAI-14]**: all 17
belong to engines or cards this phase's rules explicitly keep out of Treasure
Cove/Firepeak/North Pole:

| Cards | Engine | Why out of scope this phase |
|---|---|---|
| #490, #491, #492, #497 | QPE | Owner rule: server-side only this phase; no client mount or bridge |
| #525, #528, #529, #530, #531, #532, #533 | LWE | Zero presence in the three target realms; its only mount is Pirate Builder Bay |
| #573, #574, #575, #576 | CAE | Avatar system, realm-independent; needs LAI-13's integrated-head run, not realm adoption |
| #485 | OIE | No authored use in any of the three realms (section 1); stays as-is |
| #74 | Learning Journey API | Not an engine-adoption card; needs a mounted UI or the owner's acceptance of the API alone |

**Conclusion:** this plan recommends no change to any of the 17 cards' reconciliation category.
They stay exactly where `dc-reconciliation-2027-01-01.md` placed them.

## 6. Open PRs — exact-head review **[verified, LAI-14, `gh pr list`/`gh pr view`/`gh pr checks` today]**

**Growing as the phase proceeds** — eight PRs are open as of this version (#656, #708–#712,
#714, #715); #713 merged and dropped off the list. Re-read `gh pr list` before relying on this
count. This section covers all open ones, including the three I authored myself (#708, #711,
#712; #709, #710, #714 and #715 are not mine — see below).

| PR | Author | Head | Base | CI | My read |
|---|---|---|---|---|---|
| **#707** `docs/REA-lai11-movement-interaction-checkpoint` | LAI-11 | `e1fb081e` | integration branch | 3 jobs green | **Merged** by the owner's "Merge 707," producing `fd884102`. No longer open; see the header note above for the post-merge verification (LAI-16, independently confirmed by me via `git rev-list`/`merge-tree`). |
| **#656** `fix/npc-1-admin-spec-provenance` | LAI-13 | `e6f7438f`, 338 behind `main` | `main` | 3 jobs green, but on the **stale base** — not current evidence | **Not ready.** Root cause understood (the NPC route correctly 404s a locked secret Place), but the test-side fix (fixture Place `clockwork-harbor`, a locked-child-still-404s assertion) is prepared locally by LAI-13 and **not pushed**. Per the owner's relayed instruction: review only the new head once pushed — Fossil Ridge's lock behavior, the acceptance-test fix, licensing regression coverage, 3 green CI on that head, remaining acceptance failures. **No merge recommendation until that happens.** |
| **#708** `test(analytics): B9 — fix calendar-drift fixtures` | **Me (this session, Agent 6/LAI-14)** | `f858a7bd` | `main` | Pending (just opened) | **Authored by me; not a duplicate.** `PRODUCTION_READINESS.md`'s B9 item asked to scan other apps' ISO-date fixtures for the same calendar-drift pattern #666 fixed in analytics; this *is* that scan (assets/scoring/jobs/ai/users all checked and found safe) plus the one live fix found (`test_api.py`, `test_signals.py` still had #666's pre-fix constants). This closes B9 rather than duplicating it. **Self-review is a conflict of interest: per the manager, Agent 4 (LAI-12) must review this exact head before any merge word, not me.** |
| **#709** `docs: correct stale branch/merge references from LAI-13 Owner QA shard follow-ups` | LAI-13 (Agent 5) | `ccd3ffd0` | `main` | Pending (just opened) | **Not a duplicate of the 2027-01-01 DC reconciliation doc.** Different scope: it closes out three specific stale-reference items (1, 2, 4) flagged in the earlier 2026-12-20 `docs/status/oqa-shards/lai-13.md` shard — a deleted-branch reference in a QA guide and two "not merged" notes for Lambda processing work PR #71 already merged. It deliberately defers item 3 (Trello description text) until I verify those closures, which is still open on my side. Docs-only, no code/test/AWS change. No objection on content; awaiting its own CI. |
| **#710** `docs: LAI-15 QA packages draft` | LAI-15 (Agent 7) | `394ddcb3` | `main` | Pending (just opened) | Input this plan now folds in (section 8a). Docs-only. No objection on content; awaiting its own CI. |
| **#711** `docs(realm-adoption): LAI-14 matrix and dependency-ordered plan` | Me (this agent) | current head | integration branch | Pending (just opened) | This PR. Stays draft until the owner says "Merge 711." |
| **#712** `docs(status): PRODUCTION_READINESS refresh` | Me (this agent) | current head | `main` | Pending (just opened) | B9/B11/risk-6 corrections (section on `PRODUCTION_READINESS.md`). Self-review conflict, same as #708 — needs another agent's review before any merge word. |
| **#713** `test(LAI-09): Cove chest and Pirate's Leap bridge persist refresh/relogin/switch` | LAI-09 (Agent 1) | `f649c8b1` | `main` | Green | **MERGED** (`42c822f5`). Verified before merge: one file, 162 lines, real play API, sibling/cross-family isolation; 3 passed independently on my own DB. No longer open — kept here for the record. |
| **#714** `test(wse,ale): Firepeak Heart test-parity with the Cove (plan step 3)` | LAI-10 (Agent 2) | `27eece6c` (superseded `a0231cf0`, which had 8 ruff errors) | `main` | Pending (re-run after lint fix) | **Approved on content, pending CI.** Diff from the prior head touches only the 8 flagged spots (line-wrapping, one unused import removed) — no test logic changed. At this exact head: `ruff check`/`format --check` clean, 32/32 passed independently. Sprout-refusal gate confirmed by a mutation check (forced `WorldRegion.supports_band` to always return `True`; the test failed in both M0/M1 as it should, then reverted clean). Sibling and cross-family isolation present, flag on/off parametrized (M0/M1). CI had not yet reported green as of my last check — re-verify before any merge word. |
| **#715** `docs(status): DS9 audit: #639 already closed the flag-coverage gap` | LAI-10 (Agent 2) | `7b5b2063` | `main` | Pending (just opened) | **Verified.** Docs-only, exactly the claimed 4 insertions/2 deletions in `docs/status/ds9-adoption-audit.md`. Confirmed `apps/core/tests/test_ds9_production_independence.py` on `main` already declares `LAI_SCORING_ENABLED`, `LAI_CAE_ENABLED` and the `LAI_AI_ADVENTURE_*` flags; ran it myself, 7 passed. No objection. |

`#660` (QPE journal retirement) is **closed** per the owner's 2027-01-01 ruling. `#384`
(platform-motion engine hosting) was **parked** post-release by manager ruling on 2026-12-13 and
formally **closed on 2027-01-01T21:21:33Z** on the owner's word (corrected from an earlier,
imprecise reference to the 2026-12-13 parking date) — this plan does not propose reopening either.

## 7. Blockers and open risks

| Id | Item | Owner of fix | State |
|---|---|---|---|
| R1 | EML mechanic-kind coverage for Firepeak/North Pole | LAI-11 | **Resolved, 2027-01-01.** Agent 3 confirmed all seven named kinds (`VALVE_SEQUENCE`, `OBSERVE_FEATURES`, `PLACE_PLATFORMS`, `COLLECT_OBJECT`, `RETURN_TO_NPC` for Firepeak; `CHOOSE_ANSWER`, `ORDER_SEQUENCE` for North Pole) are registered in `mechanics.py`'s `PUZZLE_LIBRARY` and valid for every age band. **Correction (Agent 2, #714):** `VALVE_SEQUENCE` and `PLACE_PLATFORMS` belong to Firepeak **Volcano**, not the **Heart**; the Heart's own five real kinds are `OBSERVE_FEATURES`, `CHOOSE_ANSWER`, `ORDER_SEQUENCE`, `COLLECT_OBJECT`, `RETURN_TO_NPC` (all covered, confirmed by a full 14-puzzle run against `region_state` in #714) (the registry doesn't gate by band; Firepeak's missing Sprouts content is a **deliberate, documented exclusion** — `adventure-standard.md:66`, `MVP_PLAYABILITY_OWNER_QA.md` D-5, server-enforced per `NAVIGATION_DESTINATION_MATRIX.md:357` — not an open gap or a registry limit; FP2-O4 only asks whether a *future* 2.0 Firepeak course should add a hazard-free Sprout route, per LAI-10's correction). One related finding, not a new blocker: `select.py:205`'s `_mechanic()` catches `LookupError` and returns `None` silently with no coded reason — worth a follow-up to give that an explicit reason code before anything depends on distinguishing "no mechanic" from "flag off," but it doesn't block step (3). **Step (2) is done; step (3) is unblocked.** |
| R2 | WSE `region_state` shape may not generalize cleanly from Cove's chest model to Firepeak/North Pole's puzzle-kind variety | LAI-10 | **Resolved, 2027-01-01.** Generalizes cleanly: `region_state` reports only two kind-agnostic booleans per puzzle (`solved`, `locked`, via `play.puzzle_is_solved`/`puzzle_is_locked`), and no puzzle kind persists partial/mid-build progress server-side in *any* realm — mid-build state (valve toggles, stone placement order) lives only in client React state and is already lost on refresh today, with or without WSE. `VALVE_SEQUENCE` is not a special case. The real gap stays test coverage, not the schema. No design change needed. |
| R3 | No per-realm flag granularity for WSE/DAD/EML/ALE; one flag flips all three realms at once, no canary path | owner | Open decision, not a code blocker for Phase 1's test-only scope |
| R4 | Firepeak Heart unlock has two sources of truth (QPE prerequisite, `FIREPEAK_VOLCANO_AWAKENED` world-change) | LAI-10/LAI-12 | **Clarified, 2027-01-01.** The canonical, actually-enforced check is `discovery.REGION_PREREQUISITES["firepeak-heart"]` (the `FIREPEAK_VOLCANO_AWAKENED` `WorldChange`); QPE's `QuestPrerequisiteSpec` for the same unlock is an **inert duplicate** — never evaluated in production (QPE has no caller) and never tested. They agree today only by content-authoring convention (one quest-completion call writes both), not a guarded invariant: the two writes aren't in the same DB transaction, and nothing cross-checks the literal key string between `discovery.py` and `realm_integration.py`/the content JSON. **No action needed while QPE stays server-side only** (harmless dead weight); flag for whoever gives QPE a real caller later — either make QPE's spec read the same WorldChange key, or add a test proving the two agree, before depending on them agreeing. |
| R5 | `#587`/B1: acceptance-suite NPC provenance fix not pushed | LAI-13 (push authorization needed) | Blocks #656 review (section 6) |
| R6 | NGE-WSE-G1 (`lastCheckpointId` vs. the server checkpoint route) | LAI-10 (drafted), owner (file) | **Narrower than first framed (Agent 2, #714):** a region visit's own session IS its "attempt" (no separate step-adventure entry grant), so the scene checkpoint route already answers ENGINE in M1 for ordinary region visits, even before any checkpoint is saved — G1 is not latent for region visits generally. It is latent only for the still-unbuilt step-adventure `AdventureEntryGrant` scene layer (the Bay's kind of gap, tracked under W-5/W8). Correct the W-5/W8 tracking if it was framed more broadly there. |
| R7 | NBDE-16 placement exception: three owner options still open (exception now / Phase 2 client reads for two realms / Phase 2+3 everywhere) | owner | Open decision |
| R8 | No call-count/latency budget exists for the NPC → WSE → DAD → EML/ALE chain if wiring ever turns `talk_to_npc` into a multi-hop round trip; worst case is North Pole (10 NPCs, 9-quest chain, 27 puzzles). Agent 8 (LAI-16) proposed `assertNumQueries` microbenchmarks against the stub adapters (1–2 agent-days, test-only, no flag change) as a real-numbers alternative to the earlier code-reading estimate. | owner (decision), LAI-16 (measurement) | **Deferred by the owner until DAD is wired** — a gate for that later phase, not a Phase 1 action item. Not started; no branch or test code exists for it. |
| R9 | EML `report_*` would double-write evidence alongside legacy grading (`play.py`/`puzzles.grade`) if ever turned on without retiring or guarding legacy grading | owner | Not a Phase 1 blocker (EML stays observation-only, flag off) |

## 8. Terminology correction, and QA packages (folded in from #710)

**Terminology (adopt going forward):** Treasure Cove is a **sub-region of Pirate Builder Bay**
(Island → Pirate Builder Bay → Treasure Cove), not a separate realm alongside it. Sections 1–7
above use "realm" loosely for Treasure Cove, Firepeak and North Pole together with Pirate Builder
Bay; read it as "target area" per the owner's priority list, not as a claim that Treasure Cove and
Pirate Builder Bay are siblings.

**QA packages, by area** (from LAI-15's draft PR #710, `docs/status/2027-01-01-lai-15-qa-packages-draft.md`,
commit `394ddcb3`, base `main` `08148dd9` — `[reported]`, not re-verified by me):

| # | Package | Steps defined | Result | SHA-pinned | Biggest gap |
|---|---|---|---|---|---|
| 1 | Treasure Cove | TR01–29 | TR01–16 PASS 2026-12-26; TR17 FAILED → fixed #594 | No | TR17 retest; TR18–29 never run |
| 2 | Firepeak | F-E1–7 | Prepared, not executed; E07 FAILED 2026-12-14 @ `fae774bd`, fix #493 merged, owner-unverified | No | Whole F-E1–7 list unexecuted |
| 3 | North Pole | N1–8 | Prepared, not executed, nothing recorded | No | Entire list; confirm region-catalog PR #110 is in the tested build |
| 4 | Welcome Harbor / Pirate Builder Bay | HBR-01–07 | PB01/02/08 FAILED 2026-12-17/18; WH01–08 "PASS" 2026-12-17 but card #264 says that pass is itself unconfirmed | No | Every HBR row needs a fresh SHA-pinned run |
| 5 | Storykeeper Castle | — | Only automated nav-reachability (X3–5); no real Owner QA row exists | No | Entire manual pass |
| 6 | Pirate's Leap (inside Treasure Cove) | TR17–29 | Fully specified, TR18–29 written from code, never browser/device tested | No | Browser/device run |
| 7 | Child sign-in | AU01–15 | AU02–07/09–15 "PASS" 2026-12-25, no SHA; AU08 FAILED, cause unknown | No | AU08 cause; also the 15-char password minimum and the prod-release switch exist only on LAI-13's local unpushed branch |
| 8 | My Living Island | MLI-QA01–12 | Checklist itself says no browser step has ever run | No | Browser run; owner must also supply the production lighthouse asset + licence |
| 9 | New engine baseline (NGE ALE/WSE/EML/DAD) | Pass A/B/C | Baseline `d0de17e4`, nothing recorded | Partial | No engine adopted on `main` yet; live work is this integration branch, docs-only so far |

**Cross-cutting (LAI-15's headline, and this plan's too):** no Playwright/browser/device run backs
any of the 9 packages yet — that single gap, not any one package, is the largest item feeding
release readiness, and it sits alongside, not inside, this plan's code-dependency chain
(section 4): none of steps (0)–(6) there produce a browser/device run by themselves.

## 9. Task owners (per the owner-approved sequencing)

| Step (section 4) | Task | Owner | Form |
|---|---|---|---|
| (0) | Rebase `integration/realm-engine-adoption-firepeak-treasure-cove` on current `main` | — | **Done**, via the owner's "Merge 707" (superseded Agent 8's planned separate rebase PR) |
| (2) | Confirm EML mechanic-kind coverage for Firepeak/North Pole puzzle kinds (R1) | Agent 3 (LAI-11) | **Done** — all named kinds registered and band-unrestricted |
| (3) | Firepeak WSE/ALE test-parity PR | Agent 2 (LAI-10) | **Draft PR #714**, head `27eece6c` after a lint fix. Content and lint both verified clean by me at this exact head (diff from the prior head touches only the 8 flagged spots, no test logic changed; `ruff check`/`format --check` clean; 32/32 passed independently). Sprout-refusal gate confirmed by a mutation check. CI was still "pending" (not yet green) as of my last check — re-verify before any merge. |
| (4) | North Pole test-parity PR | — (deferred, see section 2) | Not started |
| (5) | Cove persistence gap test (`test_world_state_persistence_cove_leap.py`) | Agent 1 (LAI-09) | **Done.** #713 **merged** by the owner (`42c822f5`), after my exact-head review (verified: 1 file, 162 lines, real play API, sibling/cross-family isolation; independently ran 3 passed on my own DB) and the owner's explicit "Merge 713 when CI is green." |
| (6) | Welcome Harbor / Pirate Builder Bay regression confirmation | — | After (3) and (5) land |

I will review each new head at its exact SHA as these land, same bar as section 6.

## 10. Gaps in this version

- **LAI-13's security/auth/deployment section** was not received as of this version.
- TR17–TR29 numbering remains unresolved (the owner's original numbering is not recorded in the
  repository or a readable Trello comment on #111/#222/#589) — carried forward as an open owner
  decision, not resolved here. **Do not reopen #654** (the TR17–TR29 procedures PR): per LAI-09,
  the owner already approved its content at head `e7438064` and explicitly declined to merge it
  standalone, asking instead that it be folded into the consolidated Owner QA document (which
  already happened: `docs/qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md`, Session C). Pull any
  remaining text from the commit directly if needed, not by resurrecting the branch — it is now
  342+ commits behind `main`.
- This plan does not itself open, rebase, or push any new code branch for steps (2)–(6) of
  section 4; those are now assigned (section 9) and remain to be built.

## 11. Outstanding owner decisions (this plan's own list, supersedes nothing in `PRODUCTION_READINESS.md`)

1. ~~Approve or amend this plan's sequencing (section 4) and the North Pole deferral (section 2).~~
   **Approved** (relayed through the manager session): sequencing and the North Pole deferral only;
   not a merge, flag or deployment approval.
2. R3: per-realm flag granularity vs. a single release-wide flag per engine. **Open.**
3. R7: NBDE-16 placement exception, one of three options. **Open.**
4. Confirm the TR18–TR29 numbering mapping (unresolved, carried from `PRODUCTION_READINESS.md`). **Open.**
5. ~~R4: Firepeak Heart's canonical unlock source.~~ **Clarified, not open as a decision**: the
   `WorldChange` gate is canonical; QPE's duplicate is inert while QPE stays server-side only
   (see R4 in section 7). No owner action needed unless QPE gets a real caller later.
6. ~~"Merge #707" (section 6), after step (0)'s rebase.~~ **Done** — the owner merged #707
   directly (`fd884102`); step (0) turned out to be the same action.
