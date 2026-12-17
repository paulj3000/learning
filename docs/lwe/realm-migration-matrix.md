# LWE-19: Existing Realm Migration Matrix

**Date:** 2026-12-17
**Branch:** `feature/LWE-00-living-world-engine`

Comprehensive matrix of all known LAI realms and their Living World Engine adoption status.

## Migration policy

- **All existing realms default to FIXED clock, DAY lighting, CLEAR weather** — no visual change.
- Dynamic weather, day/night cycle, and events are **opt-in** via published `RealmEnvironmentProfile`.
- Existing adventure mechanics, collision, navigation and progression are unaffected.
- Owner QA is required before activating dynamic time/weather in a shipped realm.

---

## Matrix

| Realm | Location | Current Env Implementation | Clock Mode | Cycle | Weather | Seasonal | Sound | World-State Deps | Proposed LWE Profile | Adoption Status | Blockers |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Welcome Harbor | Harbor Plaza | Static day lighting, ambient audio | SIMULATED | Enabled | CLEAR default | None | Harbor ambient | `harbor.bridge.repaired` world change | Built-in profile (see `envProfile.ts`) | Profile defined; dynamic demo included | Owner QA pending |
| Treasure Rush (TR2) | Crocodile Creek | Static tropical day, existing particle trails | FIXED | Disabled | CLEAR (configurable RAIN) | None | Ocean/wind ambient | None | Built-in profile (tropical) | Profile defined; demo included | Owner QA pending |
| North Pole | Village | Static winter day, existing snow particles | FIXED | Disabled | SNOW (fixed) | CHRISTMAS, WINTER | Winter ambient | NP world changes | Built-in profile (winter fixed) | Profile defined; demo included | Owner QA pending |
| Firepeak (Heart) | Volcano | Static volcanic day, ash emitters | FIXED | Disabled | CLEAR (ember effects) | None | Volcanic ambient | Firepeak world changes | Built-in profile (volcanic) | Profile defined; demo included | Owner QA pending |
| Storykeeper Castle | Castle | Static interior day | FIXED | Disabled | None | None | Castle ambient | Story progression | No change needed (indoor/static) | Profile not required | — |
| Pirate Builder Bay | Bay | Static day | FIXED | Disabled | CLEAR | None | Harbor ambient | Bridge/ship repairs | CLEAR fixed default | Default profile | Owner QA pending |
| Clockwork Harbor | Clockwork | Static day | FIXED | Disabled | None | None | Clockwork ambient | Machine progression | Default profile | Default profile | — |
| Dragon's Sanctuary | Sanctuary | Static day, dragon effects | FIXED | Disabled | None | None | Sanctuary ambient | Dragon world changes | Default profile | Default profile | — |
| Explorer Cove | Cove | Static day | FIXED | Disabled | CLEAR | None | Ocean ambient | None | Default profile | Default profile | — |
| Bolt's Workshop | Workshop | Static day, interior | FIXED | Disabled | None | None | Workshop ambient | None | Default profile | Default profile | — |
| Creature Care Cove | Cove | Static day, water reflections | FIXED | Disabled | CLEAR | None | Nature ambient | None | Default profile | Default profile | — |

---

## Demonstration Realms (LWE-24)

The following demonstrations use the built-in profiles in `game/src/environment/envProfile.ts`
and the `REALM_PROFILES` constant. No server-published profiles are required for demonstrations.

### Demo A — Welcome Harbor
- Clock: SIMULATED at 0.08 h/s (one full day ≈ 5 minutes real time).
- Cycle: enabled with DAWN/MORNING/MIDDAY/AFTERNOON/DUSK/EVENING/NIGHT bands.
- Lighting: smooth transitions on each band change (60 s default).
- NPC context: exposed for NBDE integration (deferred until PR #556 merges).
- World-state: `harbor.bridge.repaired` activates bridge-repaired WORLD_STATE event.

### Demo B — Treasure Rush
- Clock: FIXED at 10:00.
- Weather: configurable CLEAR or RAIN (5 s transition).
- Lighting: static DAY preset.
- Particles: existing asset trails preserved.

### Demo C — North Pole
- Clock: FIXED at 12:00.
- Weather: SNOW (fixed, existing particle budget).
- Lighting: static winter DAY preset.
- Low-performance: particle tier AUTO; SNOW uses budgetShare: 0.6.

### Demo D — Firepeak
- Clock: FIXED at 12:00.
- Weather: CLEAR (ash effects via particle emitters, not weather).
- ASH_WEATHER_KIND available as authored kind (see `weather.ts`).
- Lighting: static volcanic DAY.
- Navigation: unaffected (no movement boundary changes).

---

## Realm Owner QA Status

| Realm | QA Status |
|---|---|
| Welcome Harbor | Pending |
| Treasure Rush | Pending |
| North Pole | Pending |
| Firepeak | Pending |
| All others | Not applicable (default profiles) |
