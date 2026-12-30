# LWE-24: Owner QA Checklist — Living World Engine

**Branch:** `feature/LWE-00-living-world-engine`
**Status:** Development Complete — Integration Pending
**QA Assignee:** Project Owner
**Last updated:** 2026-12-17

---

## Pre-QA Requirements

Before starting QA, verify:
- [ ] PR is open and CI passes (TypeScript compile, unit tests, adr:check).
- [ ] Django migration `apps.living_world 0001_initial` applies cleanly to a development database.
- [ ] No existing tests regress.

---

## Section 1: World Clock

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 1.1 | Vitest: `worldClock.test.ts` — 26 tests all pass | | | Expected: all green |
| 1.2 | FIXED clock never advances time | | | Use Vitest: `FIXED clock > never advances` |
| 1.3 | SIMULATED clock advances at configured rate | | | Use Vitest: `SIMULATED clock > advances` |
| 1.4 | REAL clock initialises to UTC + offset | | | Use Vitest: `REAL clock` |
| 1.5 | AUTHORED clock only advances on `setClockTime` | | | Use Vitest: `AUTHORED clock` |
| 1.6 | Clock pauses when `paused: true` | | | Use Vitest: `does not advance while paused` |

---

## Section 2: Environmental Events

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 2.1 | Vitest: `envEvent.test.ts` — 17 tests all pass | | | Expected: all green |
| 2.2 | SCHEDULED event fires when cooldown expires | | | Use Vitest deterministic test |
| 2.3 | TRIGGERED event fires immediately on `trigger()` | | | Use Vitest trigger test |
| 2.4 | WORLD_STATE event activates on correct change key | | | Use Vitest WORLD_STATE test |
| 2.5 | Prerequisite prevents early firing | | | Use Vitest prerequisite test |
| 2.6 | Two schedulers with same defs do not share state | | | Use Vitest isolation test |
| 2.7 | Same seed produces same fire sequence | | | Use Vitest deterministic test |

---

## Section 3: Day/Night Cycle

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 3.1 | Lighting transitions on DAWN/MORNING/MIDDAY/AFTERNOON/DUSK/EVENING/NIGHT | | | Requires scene runtime |
| 3.2 | No transition when `cycle.enabled = false` | | | Clock advances, lighting does not change |
| 3.3 | Ambient audio crossfades on tod change | | | Requires Sound Manager integration |
| 3.4 | Weather transitions on tod band change | | | Optional: only when band defines weatherKind |

---

## Section 4: Realm Environment Profiles

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 4.1 | Built-in profile `welcome-harbor` has SIMULATED clock | | | Verify `envProfile.ts` REALM_PROFILES |
| 4.2 | Built-in profile `north-pole` has SNOW weather | | | Verify `envProfile.ts` REALM_PROFILES |
| 4.3 | Built-in profile `firepeak` has FIXED clock | | | Verify `envProfile.ts` REALM_PROFILES |
| 4.4 | `validateRealmEnvironmentProfile` accepts valid input | | | Run validate on REALM_PROFILES entries |
| 4.5 | `validateRealmEnvironmentProfile` rejects circular event prerequisites | | | Requires circular dep test |
| 4.6 | Realm with no published profile uses safe defaults | | | Client returns defaults on 204 |

---

## Section 5: Django Admin

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 5.1 | Staff can create a RealmEnvironmentProfile in Admin | | | Requires Dev environment with DB |
| 5.2 | Publish action sets status=PUBLISHED and increments version | | | Verify via Admin |
| 5.3 | Unpublish action reverts to DRAFT | | | Verify via Admin |
| 5.4 | EnvironmentalEventLog is read-only in Admin | | | Add and change permissions denied |
| 5.5 | Child-owned data is not exposed in Admin | | | EnvironmentalEventLog has no child FK |

---

## Section 6: API

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 6.1 | `GET /api/v1/living-world/profiles/welcome-harbor/` returns 200 for published profile | | | Requires DB and published profile |
| 6.2 | `GET /api/v1/living-world/profiles/unknown-realm/` returns 204 | | | No profile = 204 |
| 6.3 | Unauthenticated request returns 401 | | | No Cognito token |
| 6.4 | Published profile response includes `client_config.clock.mode` | | | Verify JSON structure |

---

## Section 7: Security and Isolation

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 7.1 | Child cannot write to RealmEnvironmentProfile API | | | POST/PUT returns 403/405 |
| 7.2 | Staff user can publish profiles | | | Admin publish action succeeds |
| 7.3 | Two concurrent schedulers for different children do not share state | | | Vitest isolation test 2.6 above |
| 7.4 | Environmental event activations are session-scoped (not persisted per child) | | | No child-specific event DB record |
| 7.5 | World-change key validation stays in QPE, not LWE | | | LWE only receives post-validated keys |

---

## Section 8: Performance and Accessibility

| # | Test | Pass | Fail | Notes |
|---|---|---|---|---|
| 8.1 | No continuous server polling for time progression | | | Clock is client-side only |
| 8.2 | Particle tier OFF disables all particles | | | PARTICLE_TIER_BUDGET['OFF'] = 0 |
| 8.3 | Reduced motion scales particle count and speed | | | REDUCED_MOTION_PARTICLE_COUNT_SCALE = 0.4 |
| 8.4 | LWE capability uninstall disposes ambient audio | | | `disposeDayNightCycle` called in cleanup |

---

## Section 9: Integration Contracts (Deferred)

The following are blocked on dependent PRs merging:

| # | Integration | Required PR | Status |
|---|---|---|---|
| 9.1 | NBDE reads LweNpcContextService for NPC scheduling | PR #556 | Deferred |
| 9.2 | QPE calls LweQpeAdapterService after world change | PR #555 | Deferred |
| 9.3 | ALE provides skill context to LWE | ADR-086 (NGE) | Deferred |
| 9.4 | DAD selects env presets for adventures | ADR-089 (NGE) | Deferred |
| 9.5 | WSE restores environment state on checkpoint | ADR-087 (NGE) | Deferred |

---

## Acceptance Criteria

**Core Development Complete** requires all of Sections 1–8 to have zero Fail cells.

**Integration Pending** (current target) requires Sections 1–8 Pass and Section 9 documented as deferred with references to dependent PRs.

**Development Complete** (final) requires Section 9 integration tasks complete or explicitly approved for separate tickets.

---

## Sign-off

| Gate | Approver | Date | Notes |
|---|---|---|---|
| Core Development Complete | — | — | Pending Owner QA |
| Integration Pending | — | — | Pending Owner QA |
| Development Complete | — | — | Pending integrations |
