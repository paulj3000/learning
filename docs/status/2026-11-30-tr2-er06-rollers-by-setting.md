## LAI-04 TR2 ER-06 and ER-03: a platforming setting switches rolling movers off (#134; 2026-11-30, `feature/TR2-ER06-rollers-by-setting`, `main` `d17b530f`)

Status: Development Complete on its branch; merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #192), not owner-accepted. Asked by LAI 01 for
Crocodile Creek (#191): the design turns the logs off for Relaxed.

- **What it adds:** a setting variant's `hazards: { <id>: { enabled: false } }` now also reaches an
  engine bridge `gameplay.rollers` roller with that id, kept in the config with `enabled: false`
  (the roller's own inert switch: no warning, roll, contact or view). The setting validator accepts
  roller ids as hazards of the location. Docs: `platforming-settings.md`.
- Opt-in by data: nothing changes without `platformingBySetting`. No `game/` change.
- **Tests:** `manifestForSetting.test.ts` (roller switched off for the setting only, others kept,
  input not mutated; validation accepts a roller id), `platformingSetting.engine.test.ts` (23 in
  the two files); `npm run typecheck`.
