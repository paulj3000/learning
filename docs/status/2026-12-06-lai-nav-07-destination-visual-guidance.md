## LAI-NAV-07: destination identity and bridge visual guidance, Welcome Harbor and Pirate Builder Bay (2026-12-06, `fix/LAI-NAV-07-destination-visual-guidance`, base `main` `125d95dc`); NOT merged

Status: proposed. Placement spec plus manifest hunks verified on this branch. The shared
manifests (`welcomeHarbor.ts` and `worldObjects.ts` gated by LAI 04, `pirateBuilderBay.ts`
owned by LAI 01) land only with their owners' agreement. Integration and merge: LAI 05 (merge
slot 7). Not owner accepted.

- Spec: [DESTINATION_VISUAL_GUIDANCE.md](../DESTINATION_VISUAL_GUIDANCE.md). Existing assets
  only (`signpost`, `bridge-plank`, `bridge-plank-repaired`, code `BOX` markers); no purchase, no
  new asset, nothing published, no AWS.
- Welcome Harbor: a bridge sign while broken, "To Pirate Builder Bay" once mended (same spot),
  missing-plank markers on the canal. The `dock-sign` message loses its em dash (LAI 05 M-WH-2).
- Pirate Builder Bay: a destination sign at the spawn, a bridge sign while broken, six
  missing-plank markers at the tide trial's `deckPlankXs`.
- Sign text keys for LAI 04's code-drawn sign face (owner D24). Q1 answered for this P0:
  primitives accepted (`ASSET_REALM_MANIFESTS.md` updated).
- Panel adventures: colour and accessibility guidance for LAI 01's inline SVG bridge picture.
- Firepeak Volcano audio (added to the package, then reassigned to LAI 03): no approved Firepeak
  audio exists, so silence is correct; LAI 03's existing commit `a7839dd2` is the fix (sourcing is D22 in
  `docs/ASSET_OWNER_DECISIONS.md`, not yet answered).
- Tests: 21 targeted Vitest files (211 tests) pass; typecheck, content:check, golden:check exit 0. Browser and
  visual checks are deferred to LAI 05's integration candidate.
