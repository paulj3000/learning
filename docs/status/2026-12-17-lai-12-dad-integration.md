# LAI-12 DAD: integration with wse.v0, ale.v0, eml.v0 and bounded AI selection (2026-12-17)

Owner continuation directive (2026-12-17), relayed by the manager: integrated Owner QA
readiness. Branch `feature/dynamic-adventure-director`, draft PR #533 (merges `main` `5f871cec`).
Status: **Development Complete for this slice** (not integrated, not owner accepted, not merged).
Both flags stay off: `LAI_DAD_ENABLED` and the new `LAI_DAD_AI_SELECTION_ENABLED`.

## What changed

- **WSE (wse.v0, LAI-10 #538).** Only the published module `apps.game_sessions.wse` is read:
  - `select_next` takes `mayStartNew` from `wse.adventure_state` when the module is installed,
    else from the entry gate's own rule (same rule; LAI-10 confirmed both reads stay stable);
  - `validate_plan` for a child checks each Place and 3D Area against
    `wse.world_state(child)["unlocks"]` (`destination_access`) and refuses
    `DESTINATION_UNREACHABLE`. Malformed unlocks open nothing. Band-start plans never read WSE.
  - Until #538 is on the branch, the wiring is exercised with a stand-in module in the tests.
- **ALE (ale.v0, LAI-09).** Shape agreed with LAI-09. `Selection.startingHintLevel` carries ALE's
  0 or 1 from the ENGINE only (never raised; anything else dropped). Information-only fields
  (curriculum, progression, realms, gaps) are not read, so they cannot lock or refuse.
- **EML (eml.v0, LAI-11).** `registry()` and `definition()` only (option a). `MechanicsDisabled`
  is a `LookupError` from #530 `773dea0a`; DAD treats it as "not registered": the plan check
  refuses `MECHANIC_NOT_APPROVED`, selection picks no mechanic.
- **Bounded AI selection (LAI-AI-06 and AI-07, N9).** New `apps/quests/dad/ai.py`:
  - the model may pick one of the first three adventures DAD already found eligible and
    startable; nothing else can be chosen, so no unlock, destination, band or parent setting can
    be bypassed;
  - one `TurnSpec` through `run_turn` on `RouteName.ADVENTURE_DIRECTOR` (no new route, no
    migration): parent AI switch, provider and kill switches, budgets, breaker, Guardrail and
    audit apply unchanged;
  - closed values only (age band, slugs, objective codes);
  - runs only with both flags on, adaptive play on (N3) and more than one option; every failure,
    REDIRECT or STOP, unknown slug or flag off gives `source` `DETERMINISTIC`.
  - Additive `apps/ai` edits, acknowledged by LAI-09 on #533 (#532 section 11.1):
    `ADVENTURE_SELECTION_PERSONA` (pinned in `test_prompts.py`) and a `selectionOptions` branch in
    the fake provider.
- **Content rules.** The persona forbids time limits, pressure, rewards, unlocks and progress
  decisions; the reply is one slug with no child-facing words.

## Tests actually run (`POSTGRES_DB=lai_lai12_nge`)

`apps/quests/tests/test_dad.py`, `test_dad_adaptive.py`, `test_dad_ai.py`,
`test_quest_plan_validator.py`, `apps/education/tests/test_director.py`,
`apps/ai/tests/test_prompts.py`, `test_provider_routing.py`, `test_director_model_choice.py`,
`test_director_pacing.py`, `test_npc_hint_contract.py`: **428 passed**. ruff check and format are
clean.

Mutants (reverted): accepting any slug in the validator and service fails 7 of 38 AI tests;
dropping the adaptive check fails 1.

## Not done, and why

- Real-port runs need #538 on the integration branch (`integration/nge-phase3`, wiring item
  W-2); the `may_start_new` import already tolerates its move into `lifecycle`.
- No walkable route graph exists on the server: navigation is "open for this child" per WSE.
- No HTTP endpoint serves a DAD selection yet (no consumer requested; flag-off by design).
- Heavy suites, browser and live AWS are deferred to LAI-14 and CI.

## W-2: real ports on `integration/nge-phase3` (`a45c1b0b`)

Branch `feature/dad-w2-wse-wiring` (from `integration/nge-phase3` `a45c1b0b`, plus #533 at
`85ef2d72`, which also carries LAI-14's test-only fix and the REDIRECT/STOP labelling guard). New
`apps/quests/tests/test_dad_integration.py` runs DAD with its defaults against the installed
modules, no stand-ins:

- WSE: the default world state is `apps.game_sessions.wse`; with `LAI_WSE_ENABLED` off and on,
  selection equals the entry gate's rule; a mechanic in an Area WSE lists as open passes, and one
  in an Area it does not list is refused `DESTINATION_UNREACHABLE`.
- EML: off, no mechanic is chosen or approved; on, every ground-routed puzzle mechanic is chosen
  for its own skill in a band it serves, a registered Firepeak kind passes, an unknown kind is
  refused.
- ALE: off, the authored objective; on (ENGINE answered), ALE's objective with a hint level of 0
  or 1.

Tests actually run on this branch (`lai_lai12_nge`): `test_dad.py`, `test_dad_adaptive.py`,
`test_dad_ai.py`, `test_dad_integration.py`, `test_quest_plan_validator.py`,
`education/tests/test_director.py`, `ai/tests/test_prompts.py`,
`ai/tests/test_director_model_choice.py`: **323 passed**.

Open for W-3 (LAI-14, non-blocking): `ai.choose` reads `learning_profile.adaptive_enabled`
directly; move it to the `ale.v0` port.

## W-3 and the stricter W-2 (on #539, `ac04b1fe`)

- DAD's defaults are the published modules only (`apps.game_sessions.wse`, `apps.education.ale`,
  `apps.regions.mechanics`); the interim `EntryGateWorldState` and its views import are gone.
- The AI choice reads adaptive play from ALE (`learner_state()["adaptiveEnabled"] is True`),
  only when a model call could run; ALE off or unavailable counts as not on (mutant caught).
- `test_dad_ale.py`, against the real ALE (LAI-09's list): M1 repeated misses give ALE's
  objective and hint level 1; M2, ALE off and an ALE `DatabaseError` give the authored objective;
  a sibling's evidence changes nothing.

## W-6: the child route (`feature/dad-w6-child-route`, stacked on #539)

- `GET api/v1/children/<id>/dad/next/` (`quests/dad/views.py`): 404 while `LAI_DAD_ENABLED` is off
  (as `main`, where it does not exist); on, the `dad.v0` body. GET only; an optional `world=<slug>`
  and nothing else (400). Child-scoped: another family's or an unknown child is 404, no
  credential 401. Writes nothing.
- Classified read-only in `users/child_session.py` (LAI-14 reviews). Mutant: without the line,
  `test_every_child_scoped_route_is_either_allowed_or_explicitly_denied` fails.
- Section 12 modes through the route: M0 404; M1 a model pick from the eligible set (fake
  provider); M2 the fixed ranking, no call; M3 (`LAI_AI_PROVIDER=disabled`) `DETERMINISTIC`.
- `tests/contracts/dad-v0.json` (7 cases) and `test_dad_contract.py`.
- Not run here: a call through a real child session cookie (the users-test sign-in fixtures);
  the route is covered by the allowlist drift test and the isolation sweeps.

Tests actually run on `feature/dad-w6-child-route` (`lai_lai12_nge`): all seven `test_dad*` files,
`test_quest_plan_validator.py`, `education/tests/test_director.py`, `education/tests/test_ale.py`,
`ai/tests/test_prompts.py`, `ai/tests/test_director_model_choice.py`, and
`users/tests/test_child_session_isolation_sweep.py`, `test_route_isolation_sweep.py`,
`test_tenant_isolation.py`, `test_child_session_routes.py`: **424 passed**. ruff clean.
