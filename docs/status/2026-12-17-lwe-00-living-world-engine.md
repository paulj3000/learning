## LWE-00: Living World Engine — Deep Space Nine

**Status:** Core Development Complete — Integration Pending

**Branch:** `feature/LWE-00-living-world-engine`
**Baseline SHA:** `5f871cecc0bcdf1df52123c32c6511723c847ef4`
**Agent:** AWS-02
**ADR:** ADR-093 (Proposed, `docs/DECISIONS.md`)

### What was implemented

**Game engine (`game/src/environment/`)**
- `worldClock.ts`: Centralized world clock with FIXED/SIMULATED/REAL/AUTHORED modes, 7 time-of-day bands, smooth transitions, deterministic test support. `WorldClockService` token.
- `dayNightCycle.ts`: Day/night cycle driving `LightingService` and optionally `WeatherService` and ambient audio on time-of-day band changes.
- `envEvent.ts`: Environmental event lifecycle (SCHEDULED/TRIGGERED/WORLD_STATE/AUTHORED). Deterministic seeded scheduling. `createEnvEventScheduler`.
- `envProfile.ts`: `RealmEnvironmentProfile` validated type combining all LWE subsystems. Built-in profiles for Welcome Harbor, Treasure Rush, North Pole and Firepeak.
- `lweContracts.ts`: Public contracts — `WorldClockService`, `LweNpcContextService`, `LweQpeAdapterService`, and NGE adapter stubs (`LweAleAdapter`, `LweDadAdapter`, `LweWseAdapter`).
- `livingWorld.ts`: `livingWorldCapability` — top-level `CapabilityDefinition<LivingWorldConfig>` assembling all LWE subsystems.
- `index.ts`: Updated to export all new modules.

**Tests**
- `worldClock.test.ts`: 26 tests — all passing. Covers all clock modes, boundary crossings, pausing, wrapping.
- `envEvent.test.ts`: 17 tests — all passing. Covers SCHEDULED/TRIGGERED/WORLD_STATE events, prerequisites, determinism, isolation.

**Django app (`lai/apps/living_world/`)**
- `models.py`: `RealmEnvironmentProfile` (staff-authored config), `EnvironmentalEventLog` (append-only audit).
- `admin.py`: Full Admin with publish/unpublish/archive actions.
- `api.py`: `GET /api/v1/living-world/profiles/<realm_slug>/` — returns 200 or 204.
- `serializers.py`, `urls.py`, `apps.py`.
- `migrations/0001_initial.py`: Additive migration (no existing tables modified).
- `tests/test_models.py`: 11 Django model tests (require DB).
- Added to `INSTALLED_APPS` in `base.py`.
- URL registered in `urls.py`.

**React feature (`react/src/features/living-world/`)**
- `useLivingWorldProfile.ts`: Profile fetch hook with 204 fallback and in-memory cache.
- `livingWorldCapabilities.ts`: `buildLivingWorldCapabilities` — builds atmosphere + LWE capability requests from a loaded profile.
- `useLivingWorld.ts`: Runtime hook exposing `WorldClockApi` and `LweNpcContext` from an engine runtime.
- `index.ts`: Public exports.

**Documentation (`docs/lwe/`)**
- `architecture-audit.md`: Full audit of existing systems.
- `realm-migration-matrix.md`: Matrix of all realms with LWE adoption status.
- `owner-qa-checklist.md`: 9-section Owner QA checklist.
- `ADR-093-lwe.md`: ADR text (also appended to `docs/DECISIONS.md`).

**Other**
- `docs/DECISIONS.md`: ADR-091/092/093 reservation rows added; ADR-093 full text appended.
- `docs/status/2026-12-17-lwe-00-living-world-engine.md` (this file).

### Tests run and results

| Suite | Tests | Status |
|---|---|---|
| `game/src/environment/worldClock.test.ts` | 26 | **All pass** |
| `game/src/environment/envEvent.test.ts` | 17 | **All pass** |
| `game/src/environment/environment.test.ts` | — | Pre-existing failure (Three.js not in test module). Unrelated to LWE. |
| `lai/apps/living_world/tests/test_models.py` | 11 | **Pending verification** (requires PostgreSQL) |
| TypeScript type check | — | Deferred (tsc not installed in this worktree; deferred to CI) |

### Deferred integrations (Integration Pending)

| Integration | Dependent On | Tasks Remaining |
|---|---|---|
| NBDE NPC scheduling via `LweNpcContextService` | PR #556 | NBDE subscribes to service; apply scheduling context in NPC behavior runtime |
| QPE quest-driven world changes via `LweQpeAdapterService` | PR #555 | QPE calls `onWorldChangeRecorded` after progression write |
| ALE adaptive learning context | ADR-086, NGE branch | `LweAleAdapter` stub → implementation |
| DAD adventure environment presets | ADR-089, NGE branch | `LweDadAdapter` stub → implementation |
| WSE checkpoint environment restore | ADR-087, NGE branch | `LweWseAdapter` stub → implementation |
| Django migration in production | Owner approval | Additive migration; needs approved deployment window |

### Known risks

- Pre-existing `environment.test.ts` test failure (Three.js not in test module) is not new.
- Dynamic weather/time-of-day in existing realms requires Owner QA before activating published profiles.
- Security: `RealmEnvironmentProfile` write access requires Django staff authentication. Children read-only. No child-specific atmospheric state is persisted.
