# LAI-15: four-engine release-candidate test plan (proposal)

- Agent: LAI-15 (Navigation integration; owner directive 2026-12-12, P0 "four-engine integration
  and regression testing"). Branch `docs/LAI-15-rc-test-plan`, worktree
  `learning-worktrees/lai15-rc`. Baseline `main` `59c022bd`.
- State: **Proposal.** Nothing here authorizes a merge, a deploy, live AWS, a feature-flag change or
  a new dependency. The manager and owner decide; Owner QA stays the owner's.

## 1. Goal and scope

Show that the Game, AI, Navigation and Asset engines work **together** on one candidate commit,
across the shipped realms and the supported browsers, with no regression against `main`. The owner's
v1.0 definition of done (ENG-V1-00) is the reference: graph and resolver, canonical entry and exit,
safe spawn and checkpoint, progression-aware unlocks, guidance, unsaved-work guard, provider
gateway, adaptive challenges, NPC hints, bounded director, safety, cost and consent evidence,
reference gameplay, collision, licensed assets and navigation metadata.

Out of scope for the candidate run (pending and recorded, never assumed): live Cognito, live
Bedrock and Guardrails, S3 storage and signed delivery, CloudFront, production data. Each needs its
own owner-authorized gate.

## 2. The candidate branch

1. When the manager reports the P0 PRs ready, LAI-15 creates `rc/four-engine-<date>` from the
   current `main` and merges in each P0 PR head **with ordinary merges, in the manager's order**,
   recording every head SHA. P0 per the directive: NAV-ENGINE-04, the child-safety contract change
   (#402, #393), AI-08 blockers, the licence audit and missing licence evidence, and
   required-route accessibility fixes. Ready P1 work (for example #378 with OD-12, #381) joins
   only if the manager says so.
2. A conflict in another agent's code is **not** resolved by LAI-15: it is reported to that agent
   and the manager, and the PR is left out until its owner restacks.
3. The candidate branch is never merged. It exists to be tested; merges still go PR by PR through
   the owner.
4. Every PR in it must already be green on its own targeted tests and CI.

## 3. Test tiers

### T1: targeted regression (runs now, on `main`, by path, capped workers)

Cheap and repeatable, and it is the baseline the candidate is compared with. Results from this
task are in section 7.

| Engine | Suite (by path) |
|---|---|
| Game | `game` engine Vitest, whole package (`npm run test -w @lai/game-engine` equivalent) |
| Navigation | react `src/test/crossRealm`, `src/features/island-map/three/runtime`, `src/features/portal` |
| Asset | react `src/features/island-map/three/assets` |
| Navigation and progression (server) | pytest `apps/game_sessions`, `apps/quests`, `apps/progression` |
| AI safety and contracts (server) | pytest `apps/ai/tests`: adversarial safety, safety policy, malformed output, NPC hint contract, adventure contracts, provider routing, unrouted privacy, QA output policy regressions |

### T2: full gates on the candidate (where they run matters)

The owner's workstation is shared, so the long suites do **not** run there by default:

| Gate | Where | Notes |
|---|---|---|
| `checks`: ADR registry, docs check, typecheck, lint, format, full Vitest, game engine Vitest, build | **GitHub CI** on a draft PR from the candidate branch to `main` | CI runs only on PRs and `main`; the PR is never merged. No secrets, no AWS. |
| `e2e`: Playwright smoke | GitHub CI, same PR | |
| `python`: Ruff, Django check, migration check, `py-test-db` on PostgreSQL 18 | GitHub CI, same PR | |
| `npm run content:check` | locally (seconds) | |
| `npm run test:acceptance`: desktop and `@tablet` | locally, **once**, one worker, about six minutes | Needs Docker PostgreSQL. Not in CI. Run only on the final candidate, with the manager's OK. |
| `aws-integration-tests.yml` `full-unit` | CI EC2 over SSM | **Optional, needs owner authorization** (AWS). Only if GitHub CI is unavailable. |

### T3: cross-engine scenarios (the Wave 3 reference adventure)

These are the release questions; each maps to existing tests or is a listed gap:

| Scenario | Covered by | Gap |
|---|---|---|
| Profile, verified destination, quest, gameplay, server-graded evidence and reward, next objective (Treasure Cove) | acceptance `treasure-rush.spec.ts`, `integration.spec.ts`; `crossRealm/serverCompletion` | "next objective" guidance needs NAV-ENGINE-03 slices 2 and 3 (#398) |
| Two learning profiles (Sprout and Explorer) | acceptance `p0-navigation.spec.ts` (Sprout Castle card), `treasure-rush.spec.ts` and `chatty-ai.spec.ts` (Explorer); band-specific unit tests | none known |
| AI provider failure gives the authored fallback | pytest AI suites; `chatty-ai.spec.ts` (model calls switched off, `FALLBACK` source) | live Bedrock failure modes need the live gate |
| Locked, hidden or unknown destination never opens | #376 (client and server), `worldGraph` tests, `crossRealm/crossRealmNavigation` | none: #376 and K6 (#449) are on `main` |
| Refresh and resume, checkpoint respawn | `crossRealm/checkpointRespawn`, session tests in `game_sessions`, `treasure-rush.spec.ts` ("progress survives a reload") | refresh in the other realms |
| Child isolation (one family cannot read another's child) | `game_sessions` authorization tests, #376 server tests, #238 (open) | none for the destinations API |
| Unsaved-work guard on exit | #313 / #323 tests; #363 negative paths | none: #313 and #323 are on `main`; N1 (#450) adds the in-world exits |
| 3D harbor paths stay 3D | #397 | none: #318 and #327 are on `main` |
| Desktop and touch | acceptance `desktop` and `@tablet` projects | see section 5 |

### T4: Owner QA (the owner's, manual)

The per-realm engine steps in #386 (LAI-14), run by the owner on the candidate build. Agents supply
the build, steps and evidence and fix defects; they never mark a QA card.

## 4. Realms

Every shipped 3D destination is in the candidate run. Unit coverage comes from the source manifests
(`runtime/manifests`) and the server realm fixtures (`crossRealm/serverRealms.ts`); acceptance
coverage is named where it exists.

| Realm | Unit / fixture | Acceptance spec |
|---|---|---|
| Welcome Harbor (hub) | `welcomeHarbor` manifest, #397 | `p0-navigation`, `realm-explorer` |
| Pirate Builder Bay | `pirateBuilderBay` manifest | none: gap |
| Wonderwild Forest | `wonderwildForest` manifest | none: gap |
| Storykeeper Castle and Writing Room | castle manifests and regression tests | `p0-navigation`, `npc-3-castle` |
| Dragon's Sanctuary | `dragonsSanctuary` manifest | none: gap |
| Fossil Ridge Camp | `fossilRidgeCamp` manifest | none: gap |
| Clockwork Harbor | `clockworkHarbor` manifest and engine test | none: gap |
| Treasure Cove (reference adventure) | server realm fixture | `treasure-rush`, `npc-2-treasure`, `integration` |
| Crocodile Creek | server realm fixture | `crocodile-creek` |
| Firepeak Volcano and Heart of Firepeak | server realm fixtures | `firepeak` |
| North Pole Village | server realm fixture (per band) | none: gap |
| Bolt's Workshop | shipped with #318 and #327 (on `main`) | none: gap |

The acceptance gaps are listed for the owner. Closing one is a new spec, so it is a ticket of its
own, not part of the candidate run.

## 5. Browser matrix

Today, automation covers **Chromium only**: desktop, and an iPad-sized touch viewport on Chromium
with SwiftShader WebGL.

| Target | Automated now | Proposal |
|---|---|---|
| Desktop Chrome / Edge (Chromium) | yes (acceptance `desktop`, CI smoke) | keep |
| iPad-sized touch, Chromium | yes (`@tablet`) | keep |
| iPad Safari (the tablet-first target) | **no** | **owner decision:** add a Playwright WebKit project (a browser download, `npx playwright install webkit`; no new npm package), or rely on Owner QA on a real iPad |
| macOS Safari | no | Owner QA, or the same WebKit project |
| Firefox desktop | no | Owner QA spot check; automate only if the owner wants it |
| Android tablet Chrome | no (Chromium covers the engine) | Owner QA spot check on a real device |

Real-device WebGL (GPU, memory, touch latency) cannot be covered by SwiftShader, so the iPad and
Android checks stay in Owner QA whatever is automated.

## 6. Entry and exit criteria

- **Entry:** every P0 PR green on its own CI and targeted tests; the candidate branch built with no
  unresolved conflict; T1 green on `main` as the baseline.
- **Exit (recommend to the owner):** T1 and T2 green on the candidate; T3 scenarios pass or have a
  named, owner-accepted gap; no new failure against the `main` baseline; every result recorded
  with the exact candidate SHA. Infrastructure failures (worker timeouts, a missing database) are
  reported separately and rerun by file, never counted as passes.

## 7. T1 results on `main` `59c022bd` (this task)

Superseded: these results are dated to `59c022bd`. The current automated results are in the
composition record (`docs/status/2026-12-13-four-engine-rc.md` on #440), and the Owner QA steps
are in `docs/qa/FOUR_ENGINE_RC_OWNER_QA.md`.

Local machine: Node 26.14 (CI uses Node 22). Vitest with `--maxWorkers=2`; pytest with
`POSTGRES_DB=lai_lai15`.

- `game` engine Vitest, whole package: 80 files, **1010 passed**.
- react Vitest `src/test/crossRealm`, `src/features/island-map/three/runtime`,
  `src/features/portal`, `src/features/island-map/three/assets`: 152 files, **1787 passed, 1
  expected failure** (#363's session-expiry `it.fails`, which flips when #313 lands).
- The 7 `ThreeLocationWorldView` failures previously seen locally on Node 26 no longer reproduce:
  34 passed.
- pytest (`apps/game_sessions`, `apps/quests`, `apps/progression` and the AI safety and contract
  files listed in T1): **1233 passed** in 8 min 20 s.

Not run (by design, per the cadence rules): full Vitest, full pytest, lint, build, Playwright
smoke and acceptance. They belong to T2 on the candidate.
