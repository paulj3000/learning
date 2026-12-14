# Owner decisions, 2026-12-12: four-engine completion and first production release

Status: **Owner approved, 2026-12-12.** Recorded by the agent manager for LAI-09 to LAI-16.
Baseline `main` `59c022bd`. This is the decision register entry for the directive. Each decision
names where it is carried out; ADR changes go through the normal ADR process (numbers reserved in
the `main` registry first). Nothing here authorizes a merge, a deploy, enabling a production
feature flag, AWS spending or a destructive asset or data change.

The release objective is unchanged: complete the Game, AI, Navigation and Asset engines and prepare
the first production release. Stability, child safety, centralized architecture and release
readiness come before new features.

## Decisions

| # | Subject | Decision | Carried out by |
|---|---|---|---|
| OD-1 | Asset size budget, PR #381 | **Warnings only.** 2 MB per model, 10,000 triangles per prop and 15,000 per character are advisory thresholds; uploads are never refused for them. Asset standard §15 is unchanged. The quarantined `npc-pip-pirate` exception stays. Follow-up ticket: enforceable budgets from real tablet and mobile testing (post-release). | LAI-13 |
| OD-2 | NAV-ENGINE-04 | **Dependency waiver approved.** Work on typed portals, entry and exit anchors and spawn bindings starts now. NAV-ENGINE-01, NAV-ENGINE-02 and ASSET-NAV-01 are **not** marked Complete until Owner QA. | LAI-12 |
| OD-3 | Safety-advice wording, PR #402 | **Approved.** Child-safety advice is allowed; requests for personal information stay refused. Required: Python and TypeScript parity, updated golden fixtures, adversarial regression tests for disguised requests, and evidence that no existing protection is weakened. | LAI-09, reviewed by LAI-10 |
| OD-4 | Realm migrations, D-GE-4 | **Deferral kept until after the first production release.** No broad migration of realm platform, checkpoint or hazard code. Duplicated engine-hosting code is documented and gets post-release tickets. A pre-release exception needs a demonstrated release-blocking defect and separate owner approval. | LAI-11, LAI-14 |
| OD-5 | AI-08 | **Wait for blockers.** No scope reduction and no bypass. Blockers are identified, prioritized and resolved; required Owner QA is named. | LAI-10 |
| OD-6 | Realm AI cards AI-09 to AI-13 | **Reassigned** from the Asset agent (LAI-13) to the AI-integration agent (LAI-10). No implementation until the applicable AI-08 dependencies are met. | Manager, LAI-10 |
| OD-7 | D20, CC0 licence evidence | **Archived evidence is mandatory before release.** Per third-party asset: source URL, asset name and creator, archived licence evidence, date obtained, licence identifier. An asset without verifiable licensing does not ship to production. | LAI-13 |
| OD-8 | D21, animation | **Shared humanoid skeleton and animation standard.** Define the skeleton requirements, clip naming, semantic role mapping, retargeting requirements, compatibility validation, and non-humanoid exceptions; it must support future characters, including Finn. Existing characters are not converted before the first release unless needed for function. | LAI-13 |
| OD-9 | Licence runbook, PR #277 | **Authorized: run the read-only licence audit now.** Report verified assets, missing evidence, incorrect or conflicting records, quarantine candidates and recommended replacements. No destructive change or removal without separate owner authorization. | LAI-13 |
| OD-10a | Parent reports, evidence | **Approved:** at least 5 relevant attempts before a learning statement; no rates or percentages. 5 is a minimum evidence threshold, not proof of mastery. | LAI-10 |
| OD-10b | Parent reports, banned claims | **Approved:** no diagnostic, comparative, predictive, emotional, personality or pressure statements; reports describe observed activity and never judge the child. | LAI-10 |
| OD-10c | Parent reports, AI layer | **Approved architecturally, disabled for v1.0.** AI may only order approved statements and pick authored intro text; it never generates claims, grades, statistics or conclusions. The deterministic report works without AI. | LAI-10 |
| OD-10d | Parent reports, weekly summary | **Both are kept** until validation supports consolidation. Parent reporting does not block the first release. | LAI-10 |
| OD-11 | AI Director contract v2, PRs #354 and #365 | **Contract change approved,** including deterministic pacing and the term "support in place". Pacing never ends a session, adds a time limit or countdown, pressures the child to stop, forces navigation, manipulates engagement or rewards, or makes gameplay depend on AI. Pacing ships in v1.0 **behind a feature flag that stays off** until validated and separately approved. The full Dynamic Adventure Director is not a release prerequisite. | LAI-10 |
| OD-12 | Guidance band order | **Swapped:** Sprouts keep their existing support; Pathfinders get moderate guidance; Explorers get optional guidance. Guidance stays supportive, non-punitive and accessible in every band. | LAI-15 (with LAI-12 for the contract) |
| OD-13 | Bouncing Coconut | **Conditionally approved as a scenery prop** in the asset engine, provided its gameplay is unchanged: the collection interaction works, the right ability or progression benefit is granted, it still looks right, and adventure progression is preserved. Asset classification stays independent of gameplay semantics. Regression tests are required. | LAI-16 |
| OD-14 | Treasure Cove boulder 1 | **Move it minimally,** only as far as needed for walking clearance, preserving the scenery, adventure design and play. Verify with the navigation validator and gameplay tests. | LAI-14 |

## Dependency waiver (recorded explicitly)

- **NAV-ENGINE-04 (Trello j1KPzXEV)** may start before NAV-ENGINE-01, NAV-ENGINE-02 and ASSET-NAV-01
  are Complete. Reason: all three are merged to `main` with green CI (#302, #359, #300) and
  sufficient to build on. They stay open for Owner QA; none is marked Complete by this waiver.

## Execution priority

**P0, release critical:** NAV-ENGINE-04; the child-safety contract change (#402, #393); AI-08
blockers; the licence audit; missing licence evidence; required-route accessibility defects;
four-engine integration and regression testing.

**P1, parallel:** realm AI card reassignment; the humanoid skeleton and animation contract;
advisory asset warnings (#381); guidance band order; coconut behaviour; deterministic parent
reports; the disabled AI Director pacing flag.

**Post-release (v1.1):** broad realm migrations; removing duplicated engine hosting where not
release-critical; enforceable asset budgets; AI-enhanced parent reports; advanced retargeting and
existing character conversion; expanded Dynamic Adventure Director.

## Standing limits

No merge, deploy, production feature-flag change or additional AWS spending without separate owner
authorization. No ticket is marked Complete without Owner QA. Changes to shared engine contracts
are coordinated through the manager. Child safety, authorization and server-authoritative
progression are preserved.

## Licence decisions (owner, 2026-12-13)

The owner accepted the manager's recommendations on the #407 licence audit ("Do what you
recommend"). These apply OD-7; they do not relax it.

| ID | Decision | Carried out by |
|---|---|---|
| OD-15 | Feather: quarantine approved. #412 merged at head `7a0a13a9` (merge `5bd5fe65`) | Manager |
| OD-16 | Harbor Master, Professor Ticktock and Orion move to generated characters (npc-pip, npc-quill). #413 merged at head `9eedddd0` (merge `0fc9950b`). Revert if pre-change CC0 evidence is archived later | Manager |
| OD-17 | Fonts: OFL-1.1 is added to the permitted licences; each font's source URL, creator, date and archived licence must still be recorded before release | LAI-13 |
| OD-18 | The 10 Quaternius nature models are replaced with verifiable assets; until then they are release blockers | LAI-13 |
| OD-19 | Licence evidence stays a manual release check for v1.0 (#414 report-only, #395 step A8). An automatic blocking check is post-release | LAI-13 |

Still open for the owner: #395 step A11 (keep the Quaternius files in `react/public/models` with
evidence, or remove them in a reviewed change), and step A9 (Orion's model in a seeded database,
at a deployment window). Tier B assets need their evidence archived before release.

## Project-manager decisions adopted by the owner (2026-12-13)

These authorize preparation and approved development work only. No merge, deployment, live
database change or production activation is authorized without separate owner approval.

| ID | Decision | Carried out by |
|---|---|---|
| OD-20 | poly.pizza and Freesound: a page capture dated today, the recorded SHA-256 and download date are accepted as evidence, provided each asset's exact identity, creator and licence terms are recorded. Conflicting evidence means quarantine | LAI-13 |
| OD-21 | Kenney, KayKit and Food Kit: re-download from the official sources, archive their licence files, and verify the shipped models match. Replace any that do not, with regression tests | LAI-13 |
| OD-22 | A11 option B: remove the unused Quaternius character files in a reviewed PR, moving the two affected tests to another skinned fixture, with dependency and regression checks | LAI-13 |
| OD-23 | A9: Orion's model is corrected manually in Admin at a separately authorized deployment window, using a documented procedure with pre-checks, post-checks and rollback | LAI-13 (procedure); owner (execution) |
| OD-24 | #417 is approved subject to Owner QA, with regression tests showing the layout 10→11 upgrade preserves child progress and adventure function | LAI-13 |
| OD-25 | AI-07 is reassigned from LAI-13 to LAI-10. Dependencies and acceptance are unchanged | LAI-10 |
| OD-26 | Finn is not a first-release requirement. A technical specification is due by 2026-12-18, and the owner approves the creative design | LAI-13 |
| OD-27 | The AI-08 sequence is approved, with AI-17 and AI-18 preparation running in parallel where possible. Planning targets, not commitments: T295/Creek playthrough 12-13, AI-04/05 acceptance 12-14, AI-06 12-15, AI-07 12-17, AI-17 close-out 12-18, AI-18 sign-off 12-19, AI-08 pilot ready 12-20, pilot Owner QA 12-21. No gate is bypassed to keep the schedule | Owner; LAI-09, LAI-10 |

## Deployment approvals (owner, 2026-12-13)

| ID | Decision | Carried out by |
|---|---|---|
| OD-28 | The owner approved deploying the `ai.cost v1` alarms (#424, merge `700b4b48`) and releasing the Question Studio worker fix (#434, merge `7abcf729`). The owner runs both deployments; no agent calls AWS. As of `a35f2d60` neither is deployed: the DEV Lambda workflow skipped every push because `LAI_DEV_NATIVE_ENABLED` is off | Owner |

The owner reported on 2026-12-13 that both were released. No agent verified this, since agents have no AWS access. No GitHub deploy workflow ran (`deploy-dev-lambda` skipped every push and `release-prod-workers` has no runs), so the release was done from the owner's machine.

## Owner decisions on the AI-06/AI-07 questions and open items (owner, 2026-12-13)

The owner answered "yes to all" to the manager's recommendations, which were put as the questions
in `docs/engineering/ai-06-07-design-test-plan.md` section 3.4 (#418, merge `385b576c`) and the
open owner items. Each row is the recommendation the owner accepted. None authorizes a deployment,
a live database change or a production flag; those still need a separately chosen window.

| ID | Decision | Carried out by |
|---|---|---|
| OD-29 | Question A: AI-assembled quests are saved as draft `Quest` revisions that an administrator reviews and publishes in Django Admin (ADR-047). No child sees an assembled quest before publication. No second catalog | LAI-10 |
| OD-30 | Question B: D4's `routeVariant` is added now as an optional field in director contract v3, additive to v2 and behind a flag that defaults to off | LAI-10 |
| OD-31 | Question C: ADR-082 (the declared `PuzzleRules` registry) is accepted, and EML-02 (#342) is authorized to merge once it passes peer review and CI at a recorded head. ADR-083 and ADR-084 stay Proposed | LAI-10 (ADR status PR); LAI-09 (review of #342); manager (merge) |
| OD-32 | AI-04 and AI-05 are owner accepted (Owner Accepted, not Complete). LAI-10 may start AI-06 and AI-07 | Owner; LAI-10 |
| OD-33 | NAV-ENGINE-04c (door anchors) is deferred until after the first release. NAV-ENGINE-04a and 04b cover v1.0 | LAI-12 |
| OD-34 | The A9 Orion correction (OD-23) runs in the first deployment window that ships `main` at `0dcc4d5b` or later. The owner chooses and runs that window | Owner |
| OD-35 | The Treasure Cove scenery refresh (#417, layout 11; layout 12 once #400 merges) ships in a deployment window the owner chooses and runs | Owner |

Not covered by "yes to all": the LAI-CORE-T295 and Crocodile Creek playthrough
(`docs/TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md`) is something the owner performs, so it stays open
until the owner reports the result.

## Owner decisions on the AI-08 plan and authored copy (owner, 2026-12-14)

| ID | Decision | Carried out by |
|---|---|---|
| OD-36 | LAI-10 may write the AI-08 pilot design and test plan as documentation only. OD-5 stands: no AI-08 pilot code until its blockers are cleared (T295 and Crocodile Creek acceptance, AI-17 close-out, AI-18 sign-off, AI-07 acceptance) or the owner lifts OD-5 | LAI-10 (plan); LAI-09 (review) |
| OD-37 | The tell-a-story-together journal note ("with your name on it") is reworded so that it no longer trips the personal-information rule. The rule itself is not changed. The new wording keeps the note's meaning, is readable aloud and has no em dash. It reaches a deployed database only through a versioned revision or an approved import at an owner-chosen window | LAI-10 |

| OD-38 | Sprouts is removed from the light-the-harbor quest's age bands, because its SOLVE adventure `the-dark-lighthouse-groups` does not serve Sprouts (owner, 2026-12-14). The adventure is not changed. Child progress already recorded is preserved. The change reaches a deployed database only through a versioned revision or an approved import at an owner-chosen window | LAI-10 |

| OD-39 | Quests a child can get stuck in (owner, 2026-12-14). In light-the-harbor (restart-the-machine) and repair-the-bridge (fix-the-bridge), the stage's single-adventure SOLVE is replaced by a BUILD on the world change that every served variant records (`CLOCKWORK_LIGHTHOUSE_FIXED`, `BRIDGE_REPAIRED`). Before building, LAI-10 confirms that the server records those world changes (`docs/security/WORLD_CHANGE_INTEGRITY.md`); if it does not, the fallback is a small schema change letting SOLVE accept any served variant. Children already stuck must advance on refresh, shown by a test | LAI-10; LAI-09 (review) |
| OD-40 | Explorers is removed from the tell-a-story-together quest's age bands, because the castle has no Explorer adventure. Progress already recorded is preserved and stays visible (#469) | LAI-10 |
| OD-41 | OD-39 precondition (owner, 2026-12-14). Option A: `CLOCKWORK_LIGHTHOUSE_FIXED` is protected by name in `PROTECTED_ADVENTURE_KEYS`, as owner decision D13 protects `BRIDGE_REPAIRED`. Its producers are the three lighthouse adventures at their world-change steps. A forged client POST is refused (400 `protected_change_key`), and existing rows keep counting. No reward rule matches the key, so no payout is switched on. The owner also accepts that a BUILD stage counts once the child reaches the repair step, not only at session completion, as the existing branches already do. OD-39 proceeds on this basis | LAI-10; LAI-09 (review) |

With OD-39 and OD-40, LAI-09's two guard tests land: every quest band can be served its SOLVE adventure, and every variant an adaptive entrance can serve lets the quest advance. None of these changes reaches a deployed database except through a versioned revision or an approved import at an owner-chosen window.
