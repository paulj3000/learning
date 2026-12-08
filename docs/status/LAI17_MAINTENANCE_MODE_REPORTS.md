## LAI-17 maintenance-mode acceptance reports (four engines, 2026-12-07)

Baseline `main` `5c53ef9a`. This page holds one report per engine; each is a separate section.
"Maintenance mode" means realm teams can build without a major engine feature missing. It does not
mean development stops. Each report lists the owner's criteria, where each one stands with
evidence, the verdict, and the shortest path to ready. No engine is declared accepted here; that
is the owner's call.

Key: **Met**, **Partly**, **Not met**, **Pending** (work running or awaiting a decision).

---

### 1. Game Engine (owner LAI 11; LAI 04 for engine core)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Navigation P0 dependencies integrated | **Not met** | The 9 P0 PRs are open. Order approved (D-NAV-1). #296, #286 and #289 brought up to date or fixed today; CI running |
| Shared movement, jumping, camera and collision contracts verified | **Partly** | `@lai/game-engine` 0.2.0. GE-090 owner-accepted 2026-11-22. JMP-01 to 03 merged. ADR-059, 060, 063, 077 and 078 not ratified (D-ADR-1, D-ADR-2) |
| Desktop and tablet browser acceptance passed | **Not met** | No fresh run on `main` since the navigation work (card VD4zv7WN). Needs the integration candidate after the P0 merges |
| No P0 or P1 engine defects blocking adventures | **Partly** | No P0 inside `game/`. P1 gaps: ER-10 and ER-11, now cards GE-ER-10 and GE-ER-11 for LAI 11 (D-GE-2 approved); LAI-2104S terrain `groundHeightAt` (blocks the Sprouts playtest, then Phaser retirement) |
| Remaining non-essential work explicitly deferred | **Partly** | **GE-076 deferral confirmed safe:** `createStandardEngine` has no production consumer, and `engine-1.0-acceptance.md` already places GE-076 after 1.0. Proposed deferrals: LAI-0805 (D-GE-1), JMP-04 sinking barrel (D-GE-3), ER-12 to ER-16, perf harness |

**Verdict: not ready.** Path:
1. Merge the 9 P0 PRs in order.
2. GE-STAB-01 (docs and the Cove exit test).
3. Desktop and tablet run on the integration candidate.
4. Ratify D-ADR-1 and D-ADR-2.
5. Record the deferrals.

ER-10 and ER-11 run in parallel and do not block maintenance mode for V1 realms; they unblock the
2.0 phases.

---

### 2. Asset Engine (owner LAI 14)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Development deployment verified | **Not met** | Dev never provisioned. D-INF-1 approved; owner-run steps in `LAI17_DEV_DEPLOY_RUNBOOK.md` |
| Asset delivery verified | **Not met** | AM-16 and LAMBDA-011 need the dev deploy. Local library QA accepted 2026-11-05 |
| Licence blockers resolved | **Pending** | D-LIC-1 and D-LIC-2 approved; card ASSET-LIC-01 (LAI 14) is queued. The `npc-pip-pirate` mesh provenance can only come from the owner; until then it stays quarantined with `npc-pip` as the fallback |
| Asset navigation contract verified | **Partly** | ASSET-NAV-01 delivered (#300; 1371 tests passed). Waiting on D-ASSET-1 (items 1 to 5) and merge |
| No asset-system defects blocking adventures | **Partly** | Gaps: R3 manifest fields (`materialAssetId`, `skyAssetId`); 5 regions still use the bundled manifest; R14 licence gate for models and audio (D-LIC-3). Missing art: 6 player avatars and Snappy (ASSET-SRC-01 research queued; at most $5 each without separate approval) |

**Verdict: not ready.** Path:
1. Dev deploy and verification items 8 and 12.
2. ASSET-LIC-01 merged; owner answer on the pip mesh.
3. Merge #300 with D-ASSET-1 decided.
4. Choose models from ASSET-SRC-01.

---

### 3. Navigation Engine (owners LAI 12 for routing, validation, portals and traversal; LAI 15 for objectives and guidance)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Navigation graph validation operational | **Pending** | NAV-ENGINE-01 (LAI 12) is running now |
| Realm entry and exit contracts verified | **Not met** | The NAV-04 contract (#296) and the per-realm fixes (#286, #288, #289) are open; D-NAV-3 (North Pole exit) is open |
| Portal and traversal system verified | **Not met** | Portals are strings today. NAV-ENGINE-04 (LAI 12) waits on NAV-ENGINE-01, NAV-ENGINE-02 and ASSET-NAV-01 |
| Progression-aware navigation verified | **Partly** | #290 closes server gaps G1 and G2 (region bootstrap and session ignoring locks); green, awaiting merge. D-NAV-4 (BRIDGE_REPAIRED protection) is open |
| Cross-realm and direct-entry regression tests passed | **Not met** | Needs the LAI-NAV-05 browser matrix (#297) on the integration candidate and the owner QA 01 retest |

**Verdict: not ready.** This is the critical path for the January release. Path:
1. P0 merges.
2. NAV-ENGINE-01, then NAV-ENGINE-02 and 04.
3. NAV-05 matrix on the candidate.
4. Owner retest.

---

### 4. AI Engine (owners LAI 09 for core and providers; LAI 10 for adaptive learning; LAI 13 for NPC intelligence and adventure integration)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Core AI endpoints and safety pipeline verified | **Partly** | Provider isolation, the fake provider and AI unable to override state are all on `main`. AI-20 (settings declared in `base.py`) is running on LAI 09. AI-18 (safety) is queued |
| Bedrock and Guardrail verified in development | **Not met** | Needs the dev deploy, `LaiAiGuardrail-dev` and `--enable-ai` (runbook items 10 and 11; T68) |
| Adaptive challenge and NPC integration verified | **Partly** | AI-04 (#298) reviewed and green, awaiting merge; hint UI is follow-up D-AI-3. AI-05 and 05b context NPCs merged (#293); browser QA pending (D-ACC-1) |
| Parental settings and cost controls verified | **Partly** | Parent AI controls exist. Model prices are unset, so the cost ceiling is unverified. The breaker and cache are per process |
| Deterministic fallback behaviour verified | **Met (local)** | Every adventure is playable with AI off. Code-authored fallbacks are tested. Live fallback under a Guardrail block is pending (runbook item 11) |

**Verdict: not ready.** Path:
1. AI-20.
2. Merge #298.
3. AI-06, then AI-07, AI-18 and AI-08.
4. Dev deploy, then Bedrock and Guardrail verification.
5. Set prices and cost alarms.

AI never gates basic gameplay (D-INF-3: launch with AI off if live Bedrock isn't accepted by early
January).
