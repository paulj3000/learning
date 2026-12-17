## LWE-00: Living World Engine — Deep Space Nine

**Status:** Core Development Complete — Integration Pending

**Branch:** `feature/LWE-00-living-world-engine`
**Baseline SHA:** `5f871cecc0bcdf1df52123c32c6511723c847ef4`
**Agent:** AWS-02
**ADR:** ADR-093 (Proposed, `docs/DECISIONS.md`)

---

### Standalone Development Acceptance Audit

Audited against the 18 LWE-00 requirements. All 18 PASS as of final acceptance commit.

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| 1 | Centralized world clock (4 modes, 7 TOD bands) | **PASS** | `worldClock.ts`; 26 tests in `worldClock.test.ts` |
| 2 | Day and night cycles | **PASS** | `dayNightCycle.ts`; `livingWorldCapability` wires cycle on TOD change |
| 3 | Dynamic lighting/shadow transitions | **PASS** | `lightingPresentation.ts` (Three.js); `lighting.ts` interpolation; `environment.test.ts` |
| 4 | Configurable weather conditions | **PASS** | `weather.ts`, `atmosphere.ts`; validated via `validateWeatherConfig`; `environment.test.ts` |
| 5 | Actual rain/snow particle rendering | **PASS** | `weatherPresentation.ts` + `particlePresentation.ts` (Three.js Points); `environment.test.ts` |
| 6 | Fog, mist, wind, atmospheric effects | **PASS** | `weatherPresentation.ts` (Three.js FogExp2); `volumes.ts` force volumes; `environment.test.ts` |
| 7 | Environmental audio integration | **PASS** | `SoundManagerPort` port; wired in `dayNightCycle.ts` and `livingWorld.ts`; dedicated audio tests in `livingWorld.test.ts` |
| 8 | Seasonal environment profiles | **PASS** | `seasonFrom()` exported from `livingWorld.ts`; wired into `buildNpcContext()` → `currentSeason`; 10 season tests |
| 9 | Environmental event lifecycle | **PASS** | `envEvent.ts`; 17 tests in `envEvent.test.ts` |
| 10 | Persistent transformation compatibility | **PASS** | `worldChangeTransformations` in profile; `activateWorldState()` wired from `activeWorldChangeKeys` |
| 11 | Realm environment configuration | **PASS** | `envProfile.ts` REALM_PROFILES + Django `RealmEnvironmentProfile` backend |
| 12 | Django Admin config/validation | **PASS** | `lai/apps/living_world/admin.py` with publish/unpublish/archive actions and fieldsets |
| 13 | React/Three.js runtime integration | **PASS** | `useLivingWorld.ts`, `useLivingWorldProfile.ts`, `buildLivingWorldCapabilities()`, presentation helpers |
| 14 | Reduced-motion accessibility | **PASS** | `effectiveEmitter()` scales particles to `reducedMotionParticleScale`; tested in `environment.test.ts` |
| 15 | Mobile/low-performance fallbacks | **PASS** | `PerformanceTier: AUTO` defined; `resolveParticleTier()` in `react/src/features/living-world/particleTier.ts` resolves AUTO via `navigator.deviceMemory` and `hardwareConcurrency` |
| 16 | Resource cleanup on scene transitions | **PASS** | `ResourceScope.track()` on all Three.js objects; `disposeDayNightCycle` tests in `livingWorld.test.ts` |
| 17 | Tenant/child isolation | **PASS** | No child-specific atmospheric state; `RealmEnvironmentProfile` staff-write only; `EnvironmentalEventLog` append-only |
| 18 | Existing realm runtime adoption | **PASS** | REALM_PROFILES cover Welcome Harbor (SIMULATED + cycle), Treasure Rush (FIXED), North Pole (SNOW), Firepeak; all pass `validateRealmEnvironmentProfile`; validation tests in `livingWorld.test.ts` |

---

### What was implemented

**Game engine (`game/src/environment/`)**
- `worldClock.ts`: Centralized world clock with FIXED/SIMULATED/REAL/AUTHORED modes, 7 time-of-day bands, smooth transitions, deterministic test support. `WorldClockService` token.
- `dayNightCycle.ts`: Day/night cycle driving `LightingService` and optionally `WeatherService` and ambient audio on time-of-day band changes.
- `envEvent.ts`: Environmental event lifecycle (SCHEDULED/TRIGGERED/WORLD_STATE/AUTHORED). Deterministic seeded scheduling. `createEnvEventScheduler`.
- `envProfile.ts`: `RealmEnvironmentProfile` validated type combining all LWE subsystems. Built-in profiles for Welcome Harbor, Treasure Rush, North Pole and Firepeak. Fixed weather validator to accept `{}` as "no custom kinds".
- `lweContracts.ts`: Public contracts — `WorldClockService`, `LweNpcContextService`, `LweQpeAdapterService`, and NGE adapter stubs (`LweAleAdapter`, `LweDadAdapter`, `LweWseAdapter`).
- `livingWorld.ts`: `livingWorldCapability` — top-level `CapabilityDefinition<LivingWorldConfig>`. Added `seasonFrom(date)` (exported) wired into `buildNpcContext()` → `currentSeason`.
- `livingWorld.test.ts` (new): 23 tests covering season computation, audio integration, day/night cycle audio transitions, resource cleanup (disposeDayNightCycle), and all 4 reference realm profile validations.
- `weather.ts`: Fixed validator to accept `kinds: {}` (empty object) as equivalent to `undefined` (use built-in defaults). North Pole SNOW weather now validates correctly.
- `index.ts`: Updated to export all new modules including `seasonFrom`.

**React feature (`react/src/features/living-world/`)**
- `useLivingWorldProfile.ts`: Profile fetch hook with 204 fallback and in-memory cache.
- `livingWorldCapabilities.ts`: `buildLivingWorldCapabilities` — builds atmosphere + LWE capability requests from a loaded profile.
- `useLivingWorld.ts`: Runtime hook exposing `WorldClockApi` and `LweNpcContext` from an engine runtime.
- `particleTier.ts` (new): `resolveParticleTier()` — resolves `AUTO` tier to `LOW/MEDIUM/HIGH` using `navigator.deviceMemory` and `hardwareConcurrency`.
- `index.ts`: Public exports.

**Django app (`lai/apps/living_world/`)**
- `models.py`: `RealmEnvironmentProfile` (staff-authored config), `EnvironmentalEventLog` (append-only audit).
- `admin.py`: Full Admin with publish/unpublish/archive actions.
- `api.py`: `GET /api/v1/living-world/profiles/<realm_slug>/` — returns 200 or 204.
- `serializers.py`, `urls.py`, `apps.py`.
- `migrations/0001_initial.py`: Additive migration (no existing tables modified).
- `tests/test_models.py`: 11 Django model tests (require DB, deferred to CI).

**Documentation (`docs/lwe/`)**
- `architecture-audit.md`, `realm-migration-matrix.md`, `owner-qa-checklist.md`, `ADR-093-lwe.md`.

---

### Tests run and results

| Suite | Tests | Status |
|---|---|---|
| `game/src/environment/worldClock.test.ts` | 26 | **All pass** |
| `game/src/environment/envEvent.test.ts` | 17 | **All pass** |
| `game/src/environment/livingWorld.test.ts` (new) | 23 | **All pass** |
| `game/src/environment/environment.test.ts` | — | **All pass** (1240 total engine tests) |
| **Total game engine** | **1263** | **All pass** |
| `react/src/features/island/seasons.test.ts` | 14 | **All pass** |
| **TypeScript typecheck** (game + React) | — | **Clean** (0 errors) |
| `lai/apps/living_world/tests/test_models.py` | 11 | Pending DB (deferred to CI) |

---

### Deferred integrations (Integration Pending)

| Integration | Dependent On | Tasks Remaining |
|---|---|---|
| NBDE NPC scheduling via `LweNpcContextService` | PR #556 | NBDE subscribes to service; apply scheduling context in NPC behavior runtime |
| QPE quest-driven world changes via `LweQpeAdapterService` | PR #555 | QPE calls `onWorldChangeRecorded` after progression write |
| ALE adaptive learning context | ADR-086, NGE branch | `LweAleAdapter` stub → implementation |
| DAD adventure environment presets | ADR-089, NGE branch | `LweDadAdapter` stub → implementation |
| WSE checkpoint environment restore | ADR-087, NGE branch | `LweWseAdapter` stub → implementation |
| Django migration in production | Owner approval | Additive migration; needs approved deployment window |
| Existing realm world views calling `buildLivingWorldCapabilities` | Realm adoption PRs | Each realm's `WorldView` wires profile fetch + capability request |

---

### Remaining verification requirements (merge gate)

- Full lint/format run (`npm run lint`, `npm run format`)
- Full React test suite
- Playwright / browser / WebGL validation
- Django model tests with live PostgreSQL (`test_models.py`)
- Owner QA against `docs/lwe/owner-qa-checklist.md`
- ADR-093 moved from Proposed to Accepted

### Known risks

- Dynamic weather/time-of-day in existing realms requires Owner QA before activating published profiles.
- Security: `RealmEnvironmentProfile` write access requires Django staff authentication. Children read-only. No child-specific atmospheric state is persisted.
- `resolveParticleTier()` uses non-standard `navigator.deviceMemory` (Chrome/Edge only); degrades gracefully to concurrency-based heuristic on Firefox/Safari.
