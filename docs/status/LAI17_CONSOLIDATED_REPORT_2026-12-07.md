## LAI-17 consolidated four-engine report, 2026-12-07 (after the owner's completion directive)

Baseline `main` `5c53ef9a`. Nothing has been merged into `main`, deployed or owner-accepted by
LAI-17. The companion pages:
- [decision register](LAI17_OWNER_DECISION_REGISTER.md);
- [maintenance-mode reports](LAI17_MAINTENANCE_MODE_REPORTS.md);
- [dev deploy runbook](LAI17_DEV_DEPLOY_RUNBOOK.md);
- [Wave 0 report](LAI17_FOUR_ENGINE_WAVE0_REPORT.md).

### 1. Engine status

| Engine | State | Critical path |
|---|---|---|
| Game | Core stable (0.2.0; GE-090 accepted). Stabilization docs and test done (#303). ER-10 and ER-11 queued for LAI 11 | Navigation P0 merges, then the desktop and tablet run |
| Asset | Library merged, not deployed. Navigation contract done (#300). Licence work running (ASSET-LIC-01) | Dev deploy (owner-run), then delivery verification |
| Navigation | Graph validator done (#302; found 2 castle defects). P0 PRs being prepared in the approved order | The 9 P0 merges, then NAV-ENGINE-02 and 04, then the browser matrix |
| AI | Settings declared (#304), adaptive challenges (#298), context NPCs merged (#293). Fallbacks tested | AI-06 chain; dev Bedrock and Guardrail after the deploy |

### 2. Active agents and assigned work (orchestrator, at most 3 at once)

| Agent | Role | Now | Next queued |
|---|---|---|---|
| LAI 09 | AI core and providers | released (AI-20 done) | AI-18 (safety) |
| LAI 10 | AI adaptive learning | released (T78 done) | AI-06 (needs AI-04 and AI-05 Complete) |
| LAI 11 | Game Engine stabilization | released (GE-STAB-01 done) | GE-ER-10, then GE-ER-11 |
| LAI 12 | Navigation routing, validation, portals | released (NAV-ENGINE-01 done) | NAV-ENGINE-02 and 04 (gated on Complete dependencies) |
| LAI 13 | AI NPCs and adventure integration | idle | AI-07 to AI-14 chain (gated on AI-06) |
| LAI 14 | Asset Engine stabilization | **running ASSET-LIC-01** | ASSET-SRC-01 (avatar and Snappy research) |
| LAI 15 | Navigation objectives and guidance | idle | NAV-ENGINE-03 (gated on #289 and #234) |
| LAI 16 | Cross-engine integration and QA | idle | T82 (gated on LAI-1002) |

Interactive agents: LAI 01, 02, 03 and 04 own P0 PRs #286, #288, #289 and #296; LAI 05 owns
integration and the NAV-05 matrix (#297); LAI 06 owns #290. No two agents share engine source
files: no open PR touches `game/src/components` or `game/src/contracts`, which ER-10 and ER-11
will use.

### 3. Completed work this session (Development Complete; draft PRs; tests run by LAI-17)

| PR | Card | Agent | Evidence |
|---|---|---|---|
| #295 | T108 reconciliation (docs) | LAI 11 | CI green |
| #298 | AI-04 adaptive challenges | LAI 09 | 950 passed (PG18), CI green |
| #299 | T74 Learning Journey | LAI 10 | 165 pytest, 39 Vitest, CI green |
| #300 | ASSET-NAV-01 navigation metadata | LAI 14 | 1371 passed |
| #301 | ENG-QA-01 contracts and reference adventure | LAI 16 | docs check passed |
| #302 | NAV-ENGINE-01 graph validator | LAI 12 | 9 and 7 Vitest, game tsc clean |
| #303 | GE-STAB-01 docs and Cove exit test | LAI 11 | 8 Vitest |
| #304 | AI-20 AI settings | LAI 09 | 747 passed (PG18) |
| #305 | T78 parent insights | LAI 10 | 340 pytest, 46 Vitest |

Acceptance reviews are posted on #295 and #298 to #301.

Navigation fixes LAI-17 made today:
- **#296:** merged with `main` (`223636a9`).
- **#286:** fixed at `c1d5c1c0`: Prettier, and a stale export-gap test. LAI 01 agreed and fast-forwarded.
- **#289:** fixed at `1576c3fa` (Prettier). LAI 03 fast-forwarded, and fixed its stacked branch 6b (`b0ea8ae8`).

### 4. PRs requiring owner authorization (in recommended order)

1. **The P0 navigation sequence** (D-NAV-1 approved; each merge still needs authorization):
   #296, #290, #285, #286, #288, #289 with 03b, #291, #292, #234. Authorize each one when its CI
   is green. #288 is waiting on LAI 02's lease push; #234 needs a rebase.
2. **Engine and AI PRs:** #302, #303, #304, #298, #299, #305, #300, #301 and #295. These are
   independent of each other and of the navigation sequence except #302, which is new files only.
3. **#294:** GitHub-native dev preparation. Optional if you run the runbook directly.

### 5. Production blockers

1. **The dev environment has never been provisioned.** This needs your administrator credentials
   and the JustHost DNS records (D-OWN-1). It blocks asset delivery, Bedrock and Guardrail, T68,
   T82 and production.
2. **The navigation P0 PRs are unmerged,** and the owner QA 01 retest is still to run.
3. **Licences:** `feather` is being replaced (ASSET-LIC-01). The provenance of the
   `npc-pip-pirate` mesh can only come from you (D-OWN-2).
4. **Player avatars:** missing; research is queued (ASSET-SRC-01).
5. **No desktop and tablet acceptance** has been run on the integration candidate.

### 6. Remaining owner decisions (full table in the register)

- **Unblocking:**
  - D-OWN-1: dev deploy steps;
  - D-OWN-2: pip mesh provenance;
  - D-NAV-3: North Pole exit;
  - D-NAV-4: a card to protect the bridge state.
- **Development:**
  - D-GE-1: defer LAI-0805;
  - D-GE-3: waive JMP-04;
  - D-ASSET-1: ASSET-NAV-01 items 1 to 5;
  - D-AI-2 and D-AI-3.
- **Quality:**
  - D-ADR-1 to 4: ratifications;
  - D-ACC-1 to 4: acceptance and the Engine 1.0 freeze;
  - D-LIC-3 and 4, D-AST-2 to 4.

### 7. Realm-development dependencies

| Realm work | Waits on |
|---|---|
| Pirate Builder Bay redesign (J2, J3) | GE-ER-10; PBB-1 to 5 decisions |
| TR2-03 to 05 | GE-ER-10 and ER-11; ER-12 to 16 (later) |
| Castle 2.0 Phase 3 | GE-ER-11 plus CR-1; the castle reachability fixes found by #302 |
| Firepeak 2.0 and North Pole 2.0 | ER-11 (they have fallbacks); NP-N items |
| All realms | P0 navigation merges, NAV-ENGINE-04 portals, avatars (ASSET-SRC-01) |
| AI realm cards (AI-09 to 13) | AI-06, then AI-07, then AI-08 (LAI 13) |

### 8. Maintenance-mode readiness

None of the four engines is ready yet; see the reports for each criterion. The engine closest to
ready is the **Game Engine**: after the P0 merges and one desktop and tablet run it needs only
ratifications and recorded deferrals. **Asset** and **AI** both wait on the dev deploy.
**Navigation** is the January critical path.

### 9. Recommended next workstreams

1. **You:** run the dev deploy runbook steps 1 to 6. LAI-17 then runs the 13-item verification.
2. **You:** authorize the P0 merges one at a time as CI goes green, starting with #296 and #290.
   LAI 05 regenerates the generated files between merges.
3. LAI 11: ER-10, then ER-11. LAI 14: licences, then avatar research.
4. Once #302 and the P0s merge: NAV-ENGINE-02 and then 04 (LAI 12); NAV-ENGINE-03 (LAI 15).
5. After the deploy: LAI 16 runs the cross-engine reference adventure and T82 preparation;
   LAI 09 runs AI-18 and the Guardrail verification.
