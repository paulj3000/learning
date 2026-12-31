# MLI-02 scene template design (LAI-11 part, with LAI-10)

Status: DESIGN PROPOSAL. No code. Owner QA not claimed. Nothing here is accepted; ADR and D5, D6 and D10 are not decided here.
Baseline: `integration/my-living-island` at 722e48f1. Spec: `docs/design/my-living-island/SPECIFICATION.md` (branch `claude/happy-hopper-nfj7c3`, a5a69993), sections 3.1, 5, 5.1 and 13 (MLI-02, MLI-06).
Aligned (revision 2) with LAI-10's contract, draft PR #678 head e048c8f9 (`docs/design/my-living-island/CONTRACTS.md`). Where this note and that contract differ, the contract wins.

## 1. What I propose to build in MLI-02 (my part)

One authored, bundled scene manifest for "My Island", built through the existing `ThreeLocationManifest` path (`runtime/locationManifest.ts`, built like `manifests/fossilRidgeCamp.ts`). It is one template for every child. There is no per-child copied scene, no generated terrain and no new scene stack.

The template holds:

| Part | Content | Notes |
|---|---|---|
| Cottage ("My Home") | one solid building footprint, door zone | decorative placeholder box until approved assets exist |
| Dock | walkable pier to the water edge | its far end carries the safe exit |
| Plaza | open central zone, the hub of every route | the safe spawn sits beside it |
| Garden | planted area with a low border | walkable, no hazards |
| Five landmark slots | Lighthouse, Library, Botanical Garden, Invention Workshop, Museum of Discoveries | fixed ids and positions; each has an empty "site" state |
| Safe spawn and exit | one spawn checkpoint; exit zone to the standard exit | exit uses the existing standard exits (D-NAV-16), not a new stack |

Slot ids are the contract's, fixed and never renamed: `lighthouse`, `library`, `botanical-garden`, `invention-workshop`, `museum`. Template id `my-island`, scene region id `my-island`, spawn id `spawn-dock`, exit id `exit-home` (the standard exit to the child home).

## 2. Rules I will hold the manifest to

1. Flat or gently ramped ground. Every required route is walkable with no jump, tested with the engine's own walk check (`isReachable` over `manifestWalkability`) for SPROUT, PATHFINDER and EXPLORER. The same reachability test form as `castleWalkReachability.test.ts`.
2. Every landmark slot, the spawn, the cottage door zone, the dock end and the exit zone are reachable from the spawn.
3. Every landmark slot is an open site the child can walk around and never a blocking wall: an undeveloped slot must not trap or block (spec QA04).
4. Colliders are solid at every height and none is jumpable. Jumping stays optional and absent.
5. No arithmetic gate on any exit. A "no exit needs an answer" test mirrors `treasureCoveExitsNoArithmetic.test.ts`.
6. Fixed daytime lighting only (D11). Living World day cycle is not mounted.
7. Approved assets only. Placeholder boxes are named as placeholders. For the lighthouse, no model until the owner answers D5. The slot uses a clearly named pending reference, for example the contract's `{kind: "pending", pendingReason: "D5_LIGHTHOUSE_ASSET"}`, which carries no asset id, no stand-in model and no placeholder GLB. The client draws the calm undeveloped marker.
8. Slot states are the contract's `undeveloped | ready | built`, driven by the snapshot. The manifest has the site geometry and attachment points only. Which state shows is not decided in the manifest.
9. Child isolation is by construction: the manifest has no child data. Child-specific state arrives only through the snapshot at MLI-06.
10. Flag off means the manifest is not registered and no route exists. `VITE_` flag name comes from the contract.

## 3. Proposed tests (by path, written with the code)

- Manifest builds and validates (schema version, unique ids, bounds contain every footprint).
- Walk reachability, three age bands, every required target.
- No-arithmetic-exit test.
- Slot table: exactly five slots, stable ids, no overlap with colliders or each other.
- Mutants recorded in the PR: remove a path tile (reachability fails), make a slot solid (slot test fails), add an arithmetic exit requirement (exit test fails).

## 4. Registration, exit and review points (revision 2)

1. **Flag-conditional registration.** `SOURCE_LOCATION_MANIFESTS` is a static array that tests iterate. The My Island manifest is added only when `VITE_LAI_MY_ISLAND_ENABLED` is exactly `true` (`react/src/features/my-island/config.ts`). Flag-aware tests: with the flag off the manifest is absent and no route or link exists; with it on the manifest validates and passes every manifest test the others pass. Neither state may change an existing manifest or the world graph.
2. **Exit.** `exit-home` is the standard exit to the child home. A test proves the dock end and the exit zone are reachable from `spawn-dock` and that a child standing at the dock end can walk back to the plaza (not a trap) for all three age bands.
3. **Caretaker and friendly animals.** The spec's authored caretaker introduction and friendly animals are NOT in MLI-02. The caretaker intro is owned by MLI-06 (authored welcome, if suitable) and the animals are deferred to Phase 3 (MLI-12, MLI-13). QA02 "authored introductory experience" therefore needs an owner: MLI-06 (LAI-11) with LAI-12 for the line content. If the owner wants neither in Phase 1, QA02 is reworded to the starter template and safe arrival only.
4. **Mutants to record in the PR with the code:** two slots made to overlap (slot test fails); flag forced off while the manifest is still registered (flag-aware test fails); flag forced on with the manifest unregistered (flag-aware test fails); a path tile removed (reachability fails); an arithmetic requirement added to the exit (exit test fails).
5. **Not checked by LAI-14, still open here:** the geometry itself, the pending-asset naming against the asset ledger rules, and how an empty landmark site is drawn in `ThreeLocationManifest` (proposal: a low flat marker plate plus a named attachment point, no model, never a collider).

## 5. What this note does not do

No code, no flag, no route, no backend, no asset, no scoring or progression. It does not decide D5, D6 or D10.
