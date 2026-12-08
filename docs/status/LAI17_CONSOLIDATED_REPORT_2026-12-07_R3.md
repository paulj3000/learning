## LAI-17 consolidated four-engine report, 2026-12-07, third round (owner decisions and next wave)

`main` is now `aabbdaa0`. The only main merge was #296, which the owner authorized. Nothing was
deployed, purchased or owner-accepted. Companion pages:
- [decision register](LAI17_OWNER_DECISION_REGISTER.md);
- [maintenance-mode reports](LAI17_MAINTENANCE_MODE_REPORTS.md);
- [dev deploy runbook](LAI17_DEV_DEPLOY_RUNBOOK.md);
- [asset sourcing research](asset-sourcing-avatars-snappy.md);
- [the previous report](LAI17_CONSOLIDATED_REPORT_2026-12-07.md).

### 1. Decisions implemented

| Decision | Action | Evidence |
|---|---|---|
| D-NAV-1 (#296 only) | Merged after every condition was verified | See section 2 |
| D-NAV-2 | LAI 04 asked to reconcile and rebase #234; NAV-ENGINE-03 dependencies recorded | #234 still `DIRTY` |
| D-NAV-3 | LAI 03: North Pole returns to its Realm page, pinned by a test | #289 `df65cc1d`, CI green |
| D-NAV-4 | Card LAI-NAV-09 (LAI 06); claimed. It raised D-NAV-5 to 7 | [5Gmu2H8t](https://trello.com/c/5Gmu2H8t) |
| D-ASSET-1 | Recorded on the card and in the #300 contract doc | #300 `359ce6bf` |
| D-GE-1, D-GE-3, GE-076 | Recorded on JMP-14, JMP-04 and GE-076; GE-076 rechecked on `aabbdaa0` | Nothing marked complete |
| ER-10 and ER-11 | ER-10 done; ER-11 running | #306 |
| D-OWN-2 | `npc-pip-pirate` quarantined with guard tests; `npc-pip` ships | #307 |
| D-LIC-3 | Card ASSET-LIC-02 (report-only; Backlog until #268 merges) | [Xc4iqdAu](https://trello.com/c/Xc4iqdAu) |
| D-LIC-4 | #268 and #277 prepared, read-only, CI green | ready for review |
| D-AST-1 to 4 | Research done by LAI-17 (the workers have no web access) | `asset-sourcing-avatars-snappy.md`; raises D-AST-5 |
| D-AI-2 | Selectors documented (LAI 10) | #309 |
| D-AI-3, T78 mount | Cards LAI-AI-22 (LAI 13) and LAI-CORE-T78b (LAI 10), in Backlog until #298 and #305 merge | Trello |
| D-INF-3 | Recorded: AI-off release if AI safety acceptance misses early January; the criteria are not relaxed | register |
| Dev infra | DEV-ENV-01 (LAI 16): `dev-` defaults, and dev and prod refuse each other's names | #308 |
| ADRs | ENG-QA-02 (LAI 16): the desktop and tablet walkthrough and the ADR-076 package. Nothing ratified | queued |
| Castle defects | Card LAI-NAV-10 (LAI 02, P0) | [BWvAT1wr](https://trello.com/c/BWvAT1wr) |

### 2. The #296 merge result

- **Merged:** `aabbdaa0cec4c9642e14089cda3fd0d12e721506`, 2026-12-08 02:49 UTC.
- **Conditions verified before merging:**
  - CI was green on the head;
  - the PR was mergeable (CLEAN);
  - no reviews were required (main is unprotected);
  - the head SHA was pinned with `--match-head-commit`;
  - the base had not changed since CI ran.
- **Verification after merging, on `main`:**
  - typecheck, content:check and golden:check passed;
  - targeted Vitest (portal, AdventurePage, WelcomeHarbor and WorldActionPanel): 11 files, 180 passed.
- **Trello:** the LAI-NAV-04 card has a merge comment and is in Owner QA.
- **After the merge:** `git merge-tree` against the new main is clean for #290, #285, #286, #288,
  #289, #291, #292 and #297. #234 conflicts in `ThreeLocationWorldView.tsx`.

### 3. The remaining P0 sequence

| # | PR | State | Next |
|---|---|---|---|
| 1 | #290 LAI-NAV-06 | `eff75173`; includes `aabbdaa0`; CI green; CLEAN; 101 targeted tests passed | **Awaiting your authorization (D-MRG-290)** |
| 2 | #285 | Merges cleanly | Re-run CI after #290 |
| 3 | #286 LAI-NAV-01 | `ae4519e2` (LAI 01 added a status entry); CI running | Recheck after #290 |
| 4 | #288 LAI-NAV-02 | Still `6abc0e59`; LAI 02's lease push not done | Follow up with LAI 02 |
| 5 | #310 LAI-NAV-16, then #289 LAI-NAV-03 and #311 | #289 is now `15806a0a` and contains #310 | #310 first (see the update below) |
| 6 | #291, #292 | Merge cleanly | In order |
| 7 | #297 NAV-05 matrix | Draft | Run on the integration candidate |
| 8 | #234 guidance | Conflicts | LAI 04 rebase; merges last |

Each merge needs its own authorization. LAI-17 re-checks the merge and CI after each one.

**Update, 2026-12-08:**
- **D-NAV-16** (standard exits) is confirmed as an owner decision through the Manager. It is
  implemented in #310, which LAI 04 is updating with parent-derived "Back to [Realm]" exits.
- **#310 must merge before #289 (now `15806a0a`) and #311.** Both already contain #310's commit
  `0fdf8d88`, as LAI-17 verified by ancestry.
- **LAI 05 owns the final slot order** in its integration report, and LAI-17 follows it.

### 4. Agent assignments (orchestrator, at most 3 at once)

| Agent | Now | Next | Blocked on |
|---|---|---|---|
| LAI 09 | **running** LAI-AI-23 (flaky rate-limit drill) | AI-18 | none |
| LAI 10 | done: AI-21 (#309) | T78b | #305 merge |
| LAI 11 | **running** GE-ER-11 | none | none |
| LAI 12 | idle | NAV-ENGINE-02, then 04 | #302, #300 merges and the P0s |
| LAI 13 | idle | LAI-AI-22 (hint UI) | #298 merge |
| LAI 14 | ASSET-LIC-01 held for review (the feather part is blocked; no web access) | ASSET-LIC-02 | #268 merge |
| LAI 15 | idle | NAV-ENGINE-03 | #289, #234, NAV-ENGINE-02 |
| LAI 16 | done: DEV-ENV-01 (#308) | ENG-QA-02 (dispatching) | none |

Interactive agents:
- LAI 06 is on LAI-NAV-09, doing read-only design until D-NAV-5 to 7 are decided.
- LAI 02: #288 push, then LAI-NAV-10.
- LAI 04: #234 rebase and D-NAV-16.

**Most idle agents are blocked on merges, not work.** Authorizing #298, #300, #302 and #305 would
unblock LAI 13, 12, 10 and 15 at once. Those PRs are independent of the navigation sequence.

### 5. Remaining owner decisions

**New:**
- **D-MRG-290:** authorize #290.
- **D-NAV-5:** Beat the Tide. Recommend B for P0, then A later.
- **D-NAV-6:** the back-fill migration on deployed data.
- **D-NAV-7:** the spiral-shell reward. Recommend keeping it dormant.
- **D-AST-5:** the Omabuarts licence forbids making the assets obtainable by end users, which a web
  game does. Recommend the CC0 items now; buy nothing until the vendor confirms in writing.

**Open from before:**
- D-OWN-1: the dev deploy steps;
- D-OWN-2: pip provenance, only if verifiable;
- D-ADR-1 to 4;
- D-ACC-1 to 4;
- merge authorization for the engine and AI PRs: #298, #299, #300, #301, #302, #303, #304, #305,
  #306, #307, #308, #309, #268, #277 and #295.

### 6. Remaining owner QA

- Desktop and tablet: the ENG-QA-02 walkthrough on the integration candidate.
- The NAV QA 01 retest and the NAV-05 matrix.
- The browser QA for AI-05 and 05b (#293).
- LAI-NAV-04, which is in Owner QA after its merge.
- The GE card sweep (about 25 cards) and Asset W2 §25.5.

### 7. Dev infrastructure readiness

Prepared without credentials or DNS:
- the runbook;
- #308, which separates the dev and prod names with guards in the scripts and templates.

Reviewed against the owner's requirements:
- **Separate domains:** yes.
- **No overwrite of existing resources:** the stacks are new, and none of the six names exists.
- **No committed credentials:** yes; `.lai-dev.env` is ignored and tested.
- **Reproducible:** CDK plus the scripts.
- **Cost control:** a $40 budget and the schedule.
- **Rollback:** `dev-release.sh rollback`.

**Blocked on the owner:** merge #308, then run runbook steps 1 to 6 (administrator credentials and
the JustHost records). LAI-17 then runs the 13 verification items.

### 8. Game Engine and Asset Engine maintenance readiness

- **Game Engine: closest.** It needs:
  - the P0 merges;
  - the walkthrough;
  - D-ADR-1 and D-ADR-2;
  - merging ER-10 and ER-11.

  Deferrals are recorded.
- **Asset Engine: not ready.** It needs:
  - the dev deploy and items 8 and 12;
  - merging #300, #307, #268 and #277;
  - D-AST-5.

  The missing assets (avatars, Snappy, the feather conversion) are listed separately from the
  missing engine capabilities (R14, R3).

### 9. AI Engine and Navigation Engine release readiness

- **AI Engine:** not ready for an AI-on release. It needs:
  - dev, Bedrock and the Guardrail (items 10 and 11);
  - AI-18;
  - prices.

  An AI-off release is the fallback (D-INF-3). Fallbacks are tested locally.
- **Navigation Engine: the critical path.** It needs:
  - the P0 sequence;
  - LAI-NAV-09 (D-NAV-5 to 7);
  - LAI-NAV-10;
  - NAV-ENGINE-02 and 04;
  - the NAV-05 matrix and the owner retest.

**Other finding:** a flaky AI rate-limit test failed #289's CI once; LAI-AI-23 fixes it. A local
`cameraPreference` engine test also fails on `main` in WSL only; it is tracked.
