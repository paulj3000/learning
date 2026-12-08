## LAI-17 maintenance-mode acceptance reports (four engines, updated 2026-12-07, third round)

Baseline `main` `aabbdaa0` (after #296). There is one report per engine. "Maintenance mode" means
realm teams can build without a major engine feature missing; it does not mean development stops.
Each report gives the owner's criteria with evidence, then **missing engine capabilities** and
**missing assets** in separate lists, then the **exact live checks** still needed. No engine is
declared accepted here; that is the owner's call. Unit tests are not owner acceptance.

Key: **Met**, **Partly**, **Not met**, **Pending** (work is running or awaiting a decision).

---

### 1. Game Engine (owner LAI 11; LAI 04 for engine core)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Navigation P0 dependencies integrated | **Partly** | #296 merged (`aabbdaa0`). #290 is green and awaits authorization. #286, #288, #289, #291, #292 and #285 are still open, and #234 needs a rebase |
| Shared movement, jumping, camera and collision contracts verified | **Partly** | `@lai/game-engine` 0.2.0; GE-090 owner-accepted on 2026-11-22. ADR-059, 060, 063, 077 and 078 are unratified; the ENG-QA-02 walkthrough is being prepared |
| Desktop and tablet browser acceptance passed | **Not met** | Needs the integration candidate after the P0 merges, run with the ENG-QA-02 script |
| No P0 or P1 engine defects blocking adventures | **Partly** | No P0 defect inside `game/`. ER-10 carry and deposit is done (#306); ER-11 is running (LAI 11). LAI-2104S terrain is still open |
| Remaining non-essential work explicitly deferred | **Met (recorded)** | Recorded on the cards: GE-076 (no production consumer, rechecked on `aabbdaa0`), LAI-0805 and JMP-14 (D-GE-1), and the JMP-04 sinking barrel (D-GE-3). ER-12 to 16 and the performance harness are post-release |

**Missing engine capabilities:**
- ER-11, discrete-state mechanisms (running);
- island-map wiring of the ER-10 carry events, when a realm adopts carry;
- LAI-2104S `groundHeightAt`.

**Missing assets:** none block the engine.

**Exact live checks:**
1. The ENG-QA-02 desktop (keyboard and mouse) and tablet (touch) walkthrough on the integration
   candidate: movement, jump and jump cut, platforms, footprints, the "How tricky?" setting,
   rolling movers, checkpoint recovery, and gameplay submissions.
2. The owner QA 01 navigation retest.

**Known test-environment note:** `game/src/camera/cameraPreference.test.ts` "works with the
browser's own storage" fails locally on `main` `aabbdaa0` (WSL Node). CI does not report it. It
does not block, but it is tracked here.

**Verdict: not ready, but closest.** The remaining steps:
1. The P0 merges.
2. The walkthrough.
3. D-ADR-1 and D-ADR-2.
4. The Engine 1.0 freeze (D-ACC-4).
5. Merge ER-10 and ER-11.

---

### 2. Asset Engine (owner LAI 14)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Development deployment verified | **Not met** | Dev was never provisioned. It needs the owner-run runbook. DEV-ENV-01 (#308) makes the `dev-` names the defaults and should merge first |
| Asset delivery verified | **Not met** | AM-16 and LAMBDA-011 need dev |
| Licence blockers resolved | **Partly** | `npc-pip-pirate` is quarantined with tests (#307); `npc-pip` ships. The feather replacement has CC0 candidates (`asset-sourcing-avatars-snappy.md`, F1 and F2), not yet converted or uploaded. The report-only gate for models and audio is card ASSET-LIC-02, which waits for #268 |
| Asset navigation contract verified | **Partly** | #300 records the D-ASSET-1 decisions (`359ce6bf`). It is unmerged |
| No asset-system defects blocking adventures | **Partly** | R3 manifest fields; 5 regions still use the bundled manifest |

**Missing engine capabilities (the asset system):**
- R14, the licence gate for models and audio (ASSET-LIC-02);
- R3 manifest fields;
- the client delivery of navigation metadata, which is deferred by decision.

**Missing assets (content, not engine):**
- the feather replacement (CC0 found, conversion needed);
- the six player avatars: only the robot has a CC0 candidate, the fox and dragon have CC0
  stand-ins, and the owl, otter and mermaid have none;
- Snappy: the paid candidate has a licence question (D-AST-5);
- music and Ember: not yet researched.

**Exact live checks** (from the runbook):
- item 8: upload, process, then a resolver URL that loads in the 3D scene, and an anonymous bucket
  GET that returns 403;
- item 12: CloudWatch.

**Verdict: not ready.** The remaining steps:
1. Merge #308, then the owner's dev deploy.
2. Items 8 and 12.
3. Merge #300, #307, #268 and #277.
4. D-AST-5.

---

### 3. Navigation Engine (LAI 12 for routing, validation, portals and traversal; LAI 15 for objectives and guidance)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Navigation graph validation operational | **Partly** | #302 is green and awaits merge. It found 2 castle defects, now card LAI-NAV-10 (LAI 02) |
| Realm entry and exit contracts verified | **Partly** | The NAV-04 destination registry is on `main` (#296). D-NAV-3 is done on #289. LAI 03 reports an owner decision **D-NAV-16** (a standard exit set: previous, realm, harbor and leave), led by LAI 04 on `fix/LAI-NAV-16-standard-exits`. LAI-17 has not seen that decision directly and no branch is pushed yet |
| Portal and traversal system verified | **Not met** | NAV-ENGINE-04 waits on #300 and #302 merged and NAV-ENGINE-02 |
| Progression-aware navigation verified | **Partly** | #290 is green and awaits authorization. LAI-NAV-09 needs D-NAV-5, 6 and 7 |
| Cross-realm and direct-entry regression tests passed | **Not met** | The NAV-05 matrix (#297) and the owner retest |

**Missing engine capabilities:**
- NAV-ENGINE-02 (objective ids);
- NAV-ENGINE-03 (guidance; #234 to rebase);
- NAV-ENGINE-04 (portals);
- the server-checked Beat the Tide completion (D-NAV-5 option A, post-P0).

**Missing assets:** none.

**Exact live checks:**
- the NAV-05 browser matrix on the integration candidate (desktop and tablet);
- the owner QA 01 retest;
- the bridge state after a restore (LAI-NAV-09), on dev with a copy of an older Explorer save.

**Verdict: not ready.** This is the critical path for January.

---

### 4. AI Engine (LAI 09 for core and providers; LAI 10 for adaptive learning; LAI 13 for NPC intelligence and adventure integration)

| Criterion | Status | Evidence and gap |
|---|---|---|
| Core AI endpoints and safety pipeline verified | **Partly** | AI-20 settings (#304) are green. The rate-limit drill test is flaky across a minute boundary; LAI-AI-23 is running (LAI 09). AI-18 is queued |
| Bedrock and Guardrail verified in development | **Not met** | Needs dev, `LaiAiGuardrail-dev` and `--enable-ai` |
| Adaptive challenge and NPC integration verified | **Partly** | #298 is green. The hint UI is card LAI-AI-22, after #298. The selectors are documented (#309) and both are kept for release (D-AI-2) |
| Parental settings and cost controls verified | **Partly** | T78 insights are in #305 (the mount is card T78b). Model prices are unset |
| Deterministic fallback behaviour verified | **Met (local)** | A live Guardrail-block fallback is pending (runbook item 11) |

**Missing engine capabilities:**
- AI-06 consolidation (post-release);
- the hint UI (LAI-AI-22);
- prices and cost alarms.

**Missing assets:** none.

**Exact live checks:** runbook items 10 and 11 (`smoke-ai-speech.sh`, and a blocked prompt
returning the safe fallback), then the ADR-049 live speech check.

**Release rule (D-INF-3):** if this is not accepted by early January, release with AI disabled.
The acceptance criteria are not relaxed.

**Verdict: not ready** for an AI-on release. An AI-off release does not wait on the AI Engine, since every adventure has a tested code fallback, but it still needs the other engines' gates.
