# DS9 and engine flags: activation, rollback and kill switch

- **Status:** Draft for owner review (not a mandatory policy until the owner accepts it)
- **Owner:** LAI-10, Production Readiness package 4
- **Baseline:** `main` 2e096f48
- **Last reviewed:** 2026-12-30

This is a procedure for **turning a flag on and, above all, off again**. It authorizes nothing: every
activation below needs the owner's recorded approval first, and no production deployment, live AWS
call or deployed-resource change is made by an agent. Flags that are NGE (next-generation) stay off
(nge.v0 section 6, owner directive 2026-12-16); this runbook describes how they would be handled,
not a plan to turn them on.

## 1. Inventory

"Env" means the flag is read from an environment variable of the Django process by
`env_bool` (`1`, `true`, `yes`, `on`; anything else, or unset, is off). "Setting only" means it is
read with `getattr(settings, NAME, False)` and has **no environment hook**: it cannot be switched on
in a shipped configuration without a code change, which is deliberate.

| Flag | Where it is read | Default | How it is set | What it gates | Kill switch (set off) | Tested by |
|---|---|---|---|---|---|---|
| `LAI_WSE_ENABLED` | `base.py:507` | off | env | WSE: checkpoint, region session save and start over, region state | routes answer as before WSE (404 for the WSE actions, FALLBACK scene checkpoint) | `game_sessions/tests/test_wse.py` (flag off), `core/tests/test_ds9_production_independence.py` (round trip) |
| `LAI_DAD_ENABLED`, `LAI_DAD_AI_SELECTION_ENABLED` | `quests/dad/flags.py` | off | setting only | DAD next-challenge route and AI selection | `dad/next/` is 404 | `test_nge_flag_off_defaults.py`, `test_ds9_production_independence.py` |
| `LAI_ALE_ENABLED` | `education/ale.py` | off | setting only | adaptive learning recommendations | reads False | `test_nge_flag_off_defaults.py` |
| `LAI_EML_ENABLED` | `regions/mechanics.py` | off | setting only | mechanics/puzzle evidence layer | reads False | `test_nge_flag_off_defaults.py` |
| `LAI_SCORING_ENABLED`, `LAI_SCORING_ALLOW_UNAPPROVED` | `base.py:746-747` | off | env | scoring and awards (economy). **Not part of this runbook's scope: never activate** | engine and signals schedule nothing | `scoring/tests/test_defaults.py`, `test_api.py` |
| `LAI_CAE_ENABLED` (server) and `VITE_LAI_CAE_ENABLED` (client build) | `base.py:752`, `npc-manager/api/caeConfig.ts` | off | env (server); the client is a **Vite build-time** variable, exact `true` | CAE appearances, avatar selection routes. **Local only until a production-safe humanoid exists** (Ada and Bo are local and Owner QA only, ADR-098) | server off: options, selection and customization routes answer 404 and existing answers are unchanged; client off (rebuild): today's rendering. Order and detail in 3.3 | `characters/tests/test_flag.py`, CAE acceptance specs |
| `VITE_LAI_LWE_ENABLED` (client build only, LWE-20, PR #644) | `three/extensions/livingWorld/lweConfig.ts` | off | **Vite build-time** variable, exact `true` | a gentle day cycle of light in Pirate Builder Bay; no server effect | rebuild the client without it | `livingWorld/livingWorld.test.ts` |
| `LAI_AI_ADVENTURE_ENGINE_ENABLED` plus `LAI_AI_ADVENTURE_ENGINE_REALMS` (a list) and `..._MODEL_CHOICE`, `LAI_AI_ADVENTURE_PACING_ENABLED`, `..._ROUTE_VARIANTS_ENABLED` | `base.py:464-472` | off, realms empty | env | the AI Adventure Engine director route | empty the realms list, or set enabled off | `ai/tests`, `game_sessions/tests/test_adventure_director_api.py` |
| Living World profile (a published row, not a flag; separate from the client flag above) | published `RealmEnvironmentProfile` row | none published | Django Admin publish | server-served LWE presentation per realm (nothing in the client reads it yet) | unpublish or archive the profile (see 3.4) | none yet |

Unfinished engines with **no flag at all** (QPE, NBDE, OIE, LAE, CAPE) are gated by content or by
being unmounted; see `docs/status/ds9-adoption-audit.md`. Do not invent a flag for them.

## 2. Rules for any activation

1. Written owner approval for that flag, that environment and that date. An agent never decides.
2. Off is the safe state. Before turning anything on, confirm that turning it off again is a
   single step you have already rehearsed (section 4).
3. One flag at a time. Wait for the check in section 3 to pass before the next.
4. A flag never gates **permanent** child data: `WorldChange`, `WorldState`, inventory, quests,
   skill evidence and awards written while a flag was on stay, and stay readable, after it is
   turned off. The round-trip test pins this for WSE.
5. No flag is changed for a deployed environment by an agent. Local and disposable databases only.

## 3. Per-flag procedure

### 3.1 Server flags read by `env_bool` (WSE, scoring, CAE server, AI adventure)

Activate (owner-approved environment only): set the variable in the environment of the Django
process, restart the process. Verify: the route in the table answers as designed for one
test family; the Django check passes; no error rate change in logs (no child identifiers in logs).

Roll back: unset the variable (or set `0`), restart. Verify: the table's "kill switch" column is
true again, and a record written while on is still returned by `children/<id>/world-changes/`.

### 3.2 Flags that are setting-only (DAD, ALE, EML)

There is no environment hook. Turning one on needs a code change reviewed like any other, so there
is nothing to "flip" in production. Do not add an environment hook as part of an activation: that
is a separate reviewed change.

### 3.3 CAE (server flag plus client build flag)

`VITE_LAI_CAE_ENABLED` is baked into the client **at build time**, so turning it off needs a client
rebuild and redeploy, not a restart. Server first, client second when activating; **client first**,
server second when rolling back, so no client calls a route that is gone. Ada and Bo are local and
Owner QA only (ADR-098): never on a hosted environment, and CAE stays local only until a
production-safe humanoid exists.

### 3.4 Living World Engine

Two separate things. (1) The client build flag `VITE_LAI_LWE_ENABLED` (exact `true`, default off,
LWE-20, PR #644) turns on a gentle day cycle of light in Pirate Builder Bay only. It has no server
effect; with it off the manifest gets no binding, so the realm is as before. Roll back: rebuild
and redeploy the client without it. Known limits: the starting preset is applied once at mount even
under reduced motion (the clock is then frozen), and reduced motion is read once at mount, so
changing the setting mid-visit takes effect on the next visit. (2) The server gate is a published
`RealmEnvironmentProfile`; none exists, so every realm answers 204, and no client reads it yet.
Roll back: unpublish or archive the profile in Django Admin. Presentation only: no progression is
ever driven by realm time (ADR-093).

## 4. Rehearsal (before any activation request)

On a **disposable local database**:

1. Run the production-independence tests: `pytest apps/core/tests/test_ds9_production_independence.py
   apps/game_sessions/tests/test_nge_flag_off_defaults.py` (use your own `POSTGRES_DB=lai_<agent>`).
2. Flip the flag on with `override_settings` or the environment, perform one write, flip it off,
   and check the route returns the pre-activation answer and the written record is still readable
   (these tests do exactly this for WSE and DAD).
3. For a client build flag: build with it on and off and compare the flag-off bundle's behaviour
   with the parity tests of that realm.

## 5. What cannot be rolled back by a flag

- Rows written by a Django Admin publish (a published NPC release, appearance, profile) are
  immutable revisions (ADR-047); roll back by publishing the previous revision or archiving, not by
  deleting.
- A client already loaded in a browser keeps its build until reload.
- Anything the flag let a child do is on the record; the kill switch stops new use, it does not erase.

## 6. Who to tell

Record every activation and rollback on the Trello card of the engine and on the central
Production Readiness card (#589): flag, environment, who approved, times, result of the checks.
