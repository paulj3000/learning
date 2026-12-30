# LWE-01: Architecture Audit — Living World Engine

**Date:** 2026-12-17
**Agent:** AWS-02
**Branch:** `feature/LWE-00-living-world-engine`
**Baseline SHA:** `5f871cecc0bcdf1df52123c32c6511723c847ef4`

---

## 1. Existing Capabilities Found

### 1.1 Game Engine Environment System (`game/src/environment/`)

**Lighting** (`lighting.ts`):
- Full preset system: DAWN, DAY, DUSK, NIGHT.
- Smooth `smoothstep` interpolation between presets.
- `LightingState` with `setLightingTarget` and `stepLighting`.
- `validateLightingConfig` with per-field validation.
- **LWE action:** Reuse unchanged. The `LightingService` is the presentation layer; LWE drives it via the day/night cycle.

**Weather** (`weather.ts`):
- Weather kinds as data: CLEAR, RAIN, SNOW, FOG, WIND, plus authored ASH_WEATHER_KIND example.
- Smooth blend transitions between kinds.
- `WeatherState` with `setWeather` and `stepWeather`.
- `validateWeatherConfig` with particle budget share support (GE-L14).
- **LWE action:** Reuse unchanged. LWE's day/night cycle and weather scheduler call `WeatherService.set()`.

**Particles** (`particles.ts`):
- CPU-side deterministic particle simulation using seeded Mulberry32 RNG.
- Quality tier budget: OFF/LOW/MEDIUM/HIGH with proportional allocation.
- Reduced-motion scaling (count and speed).
- `createParticlePool`, `stepParticles`, `allocateParticleBudget`.
- **LWE action:** Reuse unchanged. LWE configures per-realm particle emitters.

**Atmosphere Capability** (`atmosphere.ts`):
- Composed `CapabilityDefinition` for lighting + weather + particles.
- `LightingService`, `WeatherService`, `ParticlesService` service tokens.
- `AtmosphereChanged` presentation events.
- **LWE action:** Extend with LWE capability that installs on top.

**Environment Query** (`environmentQuery.ts`):
- Surface precedence, force volumes, water surfaces, ladders.
- **LWE action:** No changes. LWE does not touch collision or physics.

**Volumes** (`volumes.ts`):
- Surface, force, water, ladder volume specs with validation.
- **LWE action:** No changes.

**Presentation** (`presentation/`):
- `createLightingView`: Three.js AmbientLight + DirectionalLight applier.
- `createWeatherView`: Three.js fog and precipitation.
- `createParticleView`: Three.js particle mesh updater.
- **LWE action:** Reuse unchanged. The day/night cycle applies values through LightingService which notifies AtmosphereChanged, the presentation layer listens.

### 1.2 Sound Manager Port (`game/src/services/soundManager.ts`)

- `SoundManagerPort` interface with `play`, `stop`, `stopAll`, `setEmitter`, `setListener`.
- `SOUND_MANAGER` service token.
- `createFakeSoundManager` for tests.
- **LWE action:** Reuse via `SOUND_MANAGER.require()`. Day/night cycle crossfades ambient cues.

### 1.3 NPC Manager Port (`game/src/services/npcManager.ts`)

- `NpcDefinition` and `NpcManagerPort` interfaces.
- **LWE action:** Read-only: LWE only consults NPC list for scheduling context, does not modify NPC state.

### 1.4 Django Apps

**`apps.seasons`** (ADR-081):
- `SeasonalEvent` with availability windows, theme, decoration_theme, audio_cue_ids, realms, places.
- `SeasonalCompletion` per child (append-only).
- **LWE action:** Seasonal availability is already handled. LWE's `RealmEnvironmentProfile` references seasonal decoration themes but does not duplicate the SeasonalEvent model. Cross-reference is by decoration_theme slug.

**`apps.progression`**:
- `WorldChange` (append-only, per child): location_slug, change_type, change_key.
- `WorldState`: discovered objects, last checkpoint.
- **LWE action:** LWE consumes world-change keys from QPE (via `LweQpeAdapter`) to activate `WORLD_STATE` environmental events. LWE never writes WorldChange records.

**`apps.npcs`**:
- Full NPC runtime with behaviors, dialogue, scheduling, publishing.
- Has `lwe_adapter` referenced in NBDE directive but not yet merged.
- **LWE action:** LWE provides `LweNpcContextService`; NBDE will subscribe when PR #556 merges.

### 1.5 Navigation Engine

Navigation volumes and exit definitions are in TypeScript manifests (pending owner decision). LWE environmental changes must not modify navigation volumes or exit availability. Status: **No conflict identified**.

### 1.6 Asset Engine

Asset resolution (content export, S3 paths) is handled by `apps.assets` and `AssetManagerPort`. LWE references assets by logical id (audio cue ids, decoration theme slugs) and does not introduce its own asset registry. Status: **No conflict**.

---

## 2. Missing Functionality (Before LWE)

| Capability | Status Before LWE |
|---|---|
| Centralized world clock with configurable modes | Missing |
| Day/night cycle driving lighting/audio | Missing |
| Environmental event lifecycle (scheduler) | Missing |
| Realm environment profiles (server config) | Missing |
| NPC scheduling context provider | Missing |
| QPE world-change → environment event bridge | Missing |
| Django Admin for environment configuration | Missing |
| Client-side profile loading hooks | Missing |

---

## 3. Reusable Functionality (Reused, Not Rewritten)

| System | Reused By |
|---|---|
| `LightingService` / `LightingState` | `dayNightCycle.ts`, `livingWorld.ts` |
| `WeatherService` / `WeatherState` | `dayNightCycle.ts`, `livingWorld.ts` |
| `ParticlesService` / particle pools | `envProfile.ts` configures tier |
| `atmosphereCapabilities` | `livingWorldCapabilities.ts` installs alongside |
| `SOUND_MANAGER` port | `dayNightCycle.ts` audio crossfade |
| `NPC_MANAGER` port | `livingWorld.ts` context building |
| `apps.seasons.SeasonalEvent` | `RealmEnvironmentProfile.decoration_theme` reference |
| `apps.progression.WorldChange` | `LweQpeAdapter` consumes keys |
| `createRng` / Mulberry32 | `envEvent.ts` deterministic scheduling |

---

## 4. Duplicate Implementations (None Found)

No duplicate lighting, weather, NPC, or progression systems were identified.

---

## 5. Proposed Public Contracts

See `game/src/environment/lweContracts.ts`:
- `WorldClockService` (`lwe.worldClock`) — `WorldClockApi`
- `LweNpcContextService` (`lwe.npcContext`) — `LweNpcContextPort` / `LweNpcContext`
- `LweQpeAdapterService` (`lwe.qpeAdapter`) — `LweQpeAdapter`

---

## 6. Integration Dependencies

| Engine | Interface | Status |
|---|---|---|
| NBDE (ADR-092, PR #556) | `LweNpcContextService` stub wired; NBDE reads it | Deferred: awaiting PR #556 merge |
| QPE (ADR-091, PR #555) | `LweQpeAdapterService` stub wired; QPE calls it | Deferred: awaiting PR #555 merge |
| ALE (ADR-086) | `LweAleAdapter` stub in contracts | Deferred: awaiting NGE merge |
| DAD (ADR-089) | `LweDadAdapter` stub in contracts | Deferred: awaiting NGE merge |
| WSE (ADR-087) | `LweWseAdapter` stub in contracts | Deferred: awaiting NGE merge |

---

## 7. Implementation Risks

| Risk | Mitigation |
|---|---|
| `environment.test.ts` fails (Three.js not in game test module) | Pre-existing; unrelated to LWE. Document as known infrastructure gap. |
| NPC scheduling context not consumed until NBDE merges | Null adapter provided; realms function without it. |
| QPE world-change notifications not flowing until QPE merges | Null adapter provided; world-state events must be pre-activated via `activeWorldChangeKeys`. |
| Django migration in production requires owner-approved window | Migration is additive only; no existing tables modified. |
| Weather in existing realms (Treasure Rush, etc.) without animation | Default CLEAR fixed weather; no visual change. |

---

## 8. Revised Development Effort Estimate

| Component | Effort | Status |
|---|---|---|
| World clock | 4 h | Complete |
| Day/night cycle | 3 h | Complete |
| Environmental events | 4 h | Complete |
| Environment profiles | 3 h | Complete |
| LWE contracts | 2 h | Complete |
| Living World capability | 3 h | Complete |
| Django app + migration | 4 h | Complete |
| React feature hooks | 3 h | Complete |
| Tests | 4 h | Complete (TS), Deferred (Django DB) |
| Documentation | 3 h | Complete |
| NBDE integration | 2 h | Deferred (PR #556) |
| QPE integration | 2 h | Deferred (PR #555) |
| NGE integration | 4 h | Deferred (ADR-086 to ADR-090) |
