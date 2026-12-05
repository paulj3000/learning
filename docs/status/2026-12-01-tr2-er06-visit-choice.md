## LAI-04 TR2 ER-06: the engine contract for the child's per-visit easier choice (2026-12-01, `feature/TR2-ER06-visit-choice`, stacked on #183)

Status: Development Complete (engine and host contract). Not merged, not owner-accepted. GitHub
#187, ADR-077 decision 5. The in-world control and the parent dashboard control are separate UI
work for LAI 05 to assign.

- **Agreed with LAI 06 (2026-12-01):** the pick is client state, clamped to
  [`easiestAllowed`, `setting`], never persisted and never sent to Django; no server change.
- **Code:** `manifestForSetting.ts` (`normalizePlatformingRange`, `visitPlatformingChoices`,
  `resolveVisitPlatformingSetting`); `LocationManifestRepository.platformingRangeFor` and the
  region repository keeps the bootstrap's whole range; `ThreeLocationWorldView` gains
  `visitPlatformingChoice` and `onPlatformingChoices`, rebuilds the scene when the played setting
  changes and respawns at the latest checkpoint saved this visit.
- **Rules:** never harder than the parent's setting and never easier than `easiestAllowed`; a pick
  outside the range is ignored; a `platformingSetting` prop is final; grading never reads it (the
  engine never grades). Doc: [platforming-settings.md](../engineering/game-engine/platforming-settings.md).
- **Tests:** `manifestForSetting.test.ts` (range, choices, resolution), `regionManifestRepository.test.ts`
  (the served range), `testExplorerCove.test.tsx` (choices reported, a rebuild at the latest
  checkpoint, an out-of-range pick ignored, the prop is final).
- **Not run:** a browser check (merge readiness).
