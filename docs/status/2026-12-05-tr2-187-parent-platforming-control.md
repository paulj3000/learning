## TR2-187 parent platforming control (2026-12-05, `feature/187-parent-platforming-control` from `main` `ef353c78`, GitHub #187, Trello TR2-187), NOT merged

Status: in development (LAI 08, owner's Wave 2 brief, Priority 1). Ready for LAI 05 review as a draft.
Not owner-accepted, and no owner QA has been performed.

- **What:** the parent dashboard half of #187. On the child's profile page (`ChildProfileEdit`,
  beside Sound), a parent chooses how tricky the jumps are, Relaxed, Standard or Challenge, and the
  easiest level the child may pick for a visit with the in-game "How tricky?" choice.
  - `react/src/features/child-profile/ParentPlatformingSettings.tsx`: two radio groups, each
    with a legend.
    - The easiest choice can never be harder than the setting. Lowering the setting pulls it
      down, and choosing the same level turns the child's choice off.
    - A late answer for a child the parent already left is ignored.
    - It has calm loading, unavailable and failed states.
    - The copy is plain, readable aloud and has no em dashes. It says the setting never changes
      learning, answer checking or earned progress.
  - `react/src/api/play/gameplaySettingsApi.ts`: the client for the existing
    `GET|PATCH children/<id>/gameplay-settings/` (#150, ADR-077). It sends only the two
    settings and refuses an answer that is incomplete, unknown or out of order.
- **No server change.** Parent-only authorization was already enforced and tested on `main`.
  `test_gameplay_settings.py`, 31 passed, covers no token 401, another family 404 and an unknown
  child 404, for both read and write. A child session gets 401 under #119's
  `FORBIDDEN_FRAGMENTS` and route-generated tests (`gameplay-settings/`).
- **Not duplicated:** the child's in-world choice is LAI 04's #208. The scoring guard is LAI 06's
  #253. The engine contract is #201, merged. This control only saves what those read.
- **Tests:**
  - Vitest: `gameplaySettingsApi.test.ts` and `ParentPlatformingSettings.test.tsx` (12 new),
    together with `features/child-profile` and `src/routes`, 203 passed.
  - `npm run typecheck` is clean, and Prettier is clean.
  - oxlint gives 3 `prefer-tag-over-role` warnings, the same pattern as `ParentAudioSettings`.
  - Django `test_gameplay_settings.py`, 31 passed.
- **Deferred to merge readiness:** a Playwright journey in which the parent sets Relaxed and the
  creek loads with it.
