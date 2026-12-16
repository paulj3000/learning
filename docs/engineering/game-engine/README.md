# Game Engine Core

- **Status:** Proposed (development on `core/gameengine`; not merged, not owner-accepted)
- **Owner:** Project owner
- **Last reviewed:** 2026-11-18
- **Related ADRs:** ADR-020 (Accepted), ADR-033 (Accepted), ADR-053 (Accepted), ADR-072 (Accepted); movement stack Reserved on `main`: ADR-056, ADR-057, ADR-058, ADR-059, ADR-060, ADR-063; engine core decision ADR-NNN (number not yet reserved)
- **Related tickets:** GE-001 (parent), GE-002 to GE-090, GE-100 to GE-110 (scoring), LAI-2003 (APPROVAL), LAI-2101, LAI-2102, LAI-2103, LAI-ENG-002
- **Canonical sources:** [ADR-020 in DECISIONS](../../DECISIONS.md), [jumping standard](../../adventures/jumping-standard.md), [scoring standard](../../adventures/scoring-standard.md), [architecture rules](../architecture-rules.md), [THREEJS_ENGINE_CONVERSION](../../THREEJS_ENGINE_CONVERSION.md)

The Game Engine Core is the one reusable Three.js engine that every Realm and Adventure consumes.
It lives in the top-level [`game/`](../../../game/package.json) directory as the npm workspace
package `@lai/game-engine` (ADR-020 item 4). React hosts it; Django stays authoritative for
content, grading, progress, rewards and ownership.

This set is a subsystem document set under `docs/engineering/` because the owner asked for it
here. It is **Proposed**, not Mandatory policy: where it disagrees with a mandatory standard, the
standard wins and this set is corrected.

## Documents

Core documents, in reading order. Feature and component documents are in the table after it.

| Document | What it holds |
|---|---|
| [integration-baseline.md](integration-baseline.md) | The current engine baseline SHA realm branches and scoring merge, with its verification and open gaps |
| [audit.md](audit.md) | Phase 1 audit: existing engine code, duplication, what is extracted and what is rewritten |
| [architecture.md](architecture.md) | Layers, module map, canonical player transform, lifecycle, capabilities, boundaries |
| [public-contracts.md](public-contracts.md) | Versioned public interfaces: gameplay events v1, presentation events, player, physics, environment, capabilities, SDK |
| [decisions.md](decisions.md) | Engine decisions taken, the draft ADR and the owner decisions still needed |
| [migration-matrix.md](migration-matrix.md) | Per realm and location: what moves, in what order, with what evidence |
| [capability-matrix.md](capability-matrix.md) | Engine capabilities for Treasure Rush 2.0, Storykeeper Castle 2.0, Firepeak 2.0, North Pole 2.0 and Pirate Builder Bay: existing, not merged, missing, realm content; the quality audit and the recommended order |
| [dependency-matrix.md](dependency-matrix.md) | Package, module and branch dependencies |
| [agent-ownership.md](agent-ownership.md) | Who owns which files and the merge sequence |
| [implementation-status.md](implementation-status.md) | What is built, tested and pushed, with commits |
| [known-defects.md](known-defects.md) | Known defects, risks and flaky tests |
| [bundled-asset-references.md](bundled-asset-references.md) | GE-247: shipped-scene asset ids in Asset Library dependency reporting |
| [raised-solid-clearance.md](raised-solid-clearance.md) | GE-L16: raised Solid collision and walk-under clearance (audit, root cause, rule, tests) |
| [legacy-retirement-plan.md](legacy-retirement-plan.md) | GE-076: shims, duplicated live code, leaked content, and the gates for removing each |
| [duplicated-hosting-register.md](duplicated-hosting-register.md) | OD-4: where engine hosting is duplicated today, per concern and per location, the risk, and the post-release tickets GE-MIG-01 to 08 |
| [phaser-retirement-audit.md](phaser-retirement-audit.md) | Phaser retirement: completion measure, runtime dependencies, eight-world parity matrix, engine gaps, Phase 2 tasks and sequence |
| [engine-1.0-acceptance.md](engine-1.0-acceptance.md) | GE-090: entry criteria, merge-readiness gates and the owner QA checklist for Engine 1.0 |
| [engine-v1.0-evidence.md](engine-v1.0-evidence.md) | GE-V1-EVID-01: v1.0 capability list with its code and tests, contract reconciliation, open PR merge order |
| [standard-exits.md](standard-exits.md) | LAI-NAV-16: the standard exit set (step back, Realm, Welcome Harbor, Leave island), its resolver, rules and per-realm table |
| [acceptance-requirements.md](acceptance-requirements.md) | Acceptance criteria per work package and the merge gates |

### Feature documents

One row per feature or component document, sorted alphabetically by file name (checked by
`scripts/check_engineering_docs.py`), so two feature PRs add rows in different places.

| Document | What it holds |
|---|---|
| [abilities.md](abilities.md) | TR2 ER-04: the opt-in `gameplay.abilities` component, zone-scoped jump height override, no timer, `AbilityGained` and `AbilityEnded` |
| [breakables.md](breakables.md) | TR2 ER-02: the opt-in `gameplay.breakables` component, stomp rule, action route, collider removal and reveals |
| [camera-assist.md](camera-assist.md) | TR2 ER-08: opt-in gentle camera recentre behind the direction of travel (idle delay, bounded rate, off under reduced motion), owner QA required |
| [carry-deposit.md](carry-deposit.md) | ER-10 first slice: the opt-in `gameplay.carry` component: pick up, hold on the avatar, deposit into a zone once, return to spawn on recovery or host request; `ObjectPickedUp`, `ObjectDeposited`, `ObjectReturned` |
| [debug-mode.md](debug-mode.md) | `?debug` (development only): coordinates, collision boundaries, trigger zones, the gameplay event log and diagnostics in one switch |
| [engine-initiative-requirements.md](engine-initiative-requirements.md) | Handoff to the Game Engine initiative: ER-10 to ER-16, CR-1 to CR-8, FP-N and NP-N needs, #112 puzzle scenes, host `groundHeightAt`, terrain blend-map role and the GE-076 runtime swap, each with acceptance tests and the contract it extends |
| [environment-materials.md](environment-materials.md) | LAI-ENV-04 (ADR-074): Asset Library materials and surface textures on planes, boxes and built surfaces (`materialAssetId`), colour space, metre tiling, caching, disposal and fallbacks |
| [environment-sky-particles.md](environment-sky-particles.md) | LAI-ENV-06 (ADR-074): Asset Library skies (`skyAssetId`: equirectangular, cube strip, cube grid) and particle images on `MOTES` (`particleAssetId`, `riseSpeed`); terrain blending deferred |
| [environment-sprites-decals.md](environment-sprites-decals.md) | LAI-ENV-05 (ADR-074): Asset Library `SPRITES` (ground, upright and billboard cards) and ground `DECALS`, one draw call per item, sheets, reduced motion, never gameplay |
| [guided-movement.md](guided-movement.md) | LAI-2104S B1: Sprouts tap-to-walk: walk grid, path search, reachability helper for realm tests, guided steering, assisted camera, live wiring and limits |
| [instanced-pickups.md](instanced-pickups.md) | TR2 ER-07: opt-in instanced rendering for many identical pickups, and the trail helper for seeds |
| [mechanisms.md](mechanisms.md) | ER-11: the opt-in `gameplay.mechanisms` component: switch-driven 90° turns and slides in deterministic steps, per-state axis-aligned colliders, the never-traps safe move, `MechanismRotated` and `MechanismMoved` |
| [next-activity-guide.md](next-activity-guide.md) | GitHub #221: opt-in guidance to the next activity: an engine marker the host targets (`engine.guide`), an edge arrow, a pulse when the way opens, reduced motion; region play wiring |
| [platforming-settings.md](platforming-settings.md) | TR2 ER-06: `platformingBySetting` (Relaxed, Standard, Challenge), the `platformingSetting` engine option, resolution order and what a setting may override |
| [rolling-movers.md](rolling-movers.md) | TR2 ER-03 (ADR-078): the opt-in `gameplay.rollers` component: scripted, deterministic rolling logs and barrels, telegraph before every roll, contact as hazard recovery |
| [target-commits.md](target-commits.md) | TR2 ER-01: the opt-in `gameplay.targets` capability and its `PlayerLandedOn`, `PlayerBouncedFrom`, `PlayerBumpedHead` events, with the own-versus-carried rule |
| [water-recovery.md](water-recovery.md) | TR2 ER-09: the opt-in `surface: 'WATER'` splash event `PlayerEnteredWater` and `recovery: 'NEAREST_POINT'` selection, with the GE-L13 and moving-platform rules |

## Quick start

```bash
npm ci                                   # once per worktree
npm run test:engine                      # the engine's own Vitest run (Node)
npm run typecheck -w @lai/game-engine    # strict typecheck of game/
npm run engine:scaffold -- --realm <realm-id> --adventure <adventure-id> --jump --dry-run
```

The development-only Game Engine Playground is at `/dev/game-engine` under `npm run dev` (it is
not part of production builds).

## Rules that never bend

- Three.js is the only gameplay renderer. No Phaser features. No physics library without an ADR
  and owner approval.
- The engine imports no React, Django client, Amplify or AWS SDK (`game/src/boundary.test.ts`).
- The engine emits events. It never grades answers, grants rewards, scores, or decides mastery.
- Jumping is a standard capability any adventure may enable. Every required route works without
  jumping. No timers, lives, or loss of progress.
- No child names, free text, audio or identifiers in events, diagnostics or logs.

## How to add a component

A new gameplay component needs no edit to a shared spot except one sorted line in each list
below. Follow this and parallel component PRs do not conflict.

1. Put the component in its own file under `game/src/components/` (and its test beside it).
2. Declare its presentation events in that file by module augmentation, with their doc comments:
   `declare module './common' { interface GameplayPresentationEventMap { ... } }`. Do not edit
   `common.ts`.
3. If it must check its config against other components' configs, add the optional
   `validateLayout(layout: GameplayLayout): ValidationIssue[]` hook to its capability definition
   (type `GameplayCapabilityDefinition`, `game/src/components/layout.ts`). Return `[]` when its
   own config is absent. `validateGameplayLayout` runs the core checks, then every registered
   hook, in `GAMEPLAY_CAPABILITIES` order. Do not edit `validateGameplayLayout`.
4. Add one line, in sorted position, to each of: `GAMEPLAY_CAPABILITIES` in
   `registerGameplayComponents.ts`, the `GameplayLayout` fields in `layout.ts` (if it has a
   config) and the `export * from` lines in `components/index.ts`. One entry per line;
   `game/src/components/registration.test.ts` fails on an unsorted or duplicated entry. Install
   order comes from an adventure's request list and `requires`, not from the array.
5. Add one row, in sorted position, to the "Feature documents" table above, and document the
   component in its own file there.
6. Record status in its own file under [docs/status](../../status/README.md), not in
   `docs/IMPLEMENTATION_STATUS.md`.

Owner approval, 2026-11-29 (relayed by the owner's PR review session): the hot-file proposal is
approved.
