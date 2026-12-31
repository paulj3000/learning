# MLI-02 scene template design (LAI-11 part, with LAI-10)

Status: DESIGN PROPOSAL. No code. Owner QA not claimed. Nothing here is accepted; ADR and D5, D6 and D10 are not decided here.
Baseline: `integration/my-living-island` at 722e48f1. Spec: `docs/design/my-living-island/SPECIFICATION.md` (branch `claude/happy-hopper-nfj7c3`, a5a69993), sections 3.1, 5, 5.1 and 13 (MLI-02, MLI-06).
Waits for: LAI-10's MLI-02/03 contract PR (snapshot shape, landmark slot ids, stable identifiers). Where this note and that contract differ, the contract wins.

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

Slot ids come from the LAI-10 contract; the names above are placeholders until it lands.

## 2. Rules I will hold the manifest to

1. Flat or gently ramped ground. Every required route is walkable with no jump, tested with the engine's own walk check (`isReachable` over `manifestWalkability`) for SPROUT, PATHFINDER and EXPLORER. The same reachability test form as `castleWalkReachability.test.ts`.
2. Every landmark slot, the spawn, the cottage door zone, the dock end and the exit zone are reachable from the spawn.
3. Every landmark slot is an open site the child can walk around and never a blocking wall: an undeveloped slot must not trap or block (spec QA04).
4. Colliders are solid at every height and none is jumpable. Jumping stays optional and absent.
5. No arithmetic gate on any exit. A "no exit needs an answer" test mirrors `treasureCoveExitsNoArithmetic.test.ts`.
6. Fixed daytime lighting only (D11). Living World day cycle is not mounted.
7. Approved assets only. Placeholder boxes are named as placeholders. For the lighthouse, no model until the owner answers D5. The slot uses a clearly named pending reference, for example `pending:lighthouse-model-D5`.
8. Visual states per slot (undeveloped, improved, developed) are driven by the snapshot LAI-10 defines. The manifest has the site geometry and attachment points only. Which state shows is not decided in the manifest.
9. Child isolation is by construction: the manifest has no child data. Child-specific state arrives only through the snapshot at MLI-06.
10. Flag off means the manifest is not registered and no route exists. `VITE_` flag name comes from the contract.

## 3. Proposed tests (by path, written with the code)

- Manifest builds and validates (schema version, unique ids, bounds contain every footprint).
- Walk reachability, three age bands, every required target.
- No-arithmetic-exit test.
- Slot table: exactly five slots, stable ids, no overlap with colliders or each other.
- Mutants recorded in the PR: remove a path tile (reachability fails), make a slot solid (slot test fails), add an arithmetic exit requirement (exit test fails).

## 4. Open questions for LAI-10 (blocking MLI-06, not MLI-02 design)

1. Snapshot field names and landmark slot ids, and whether the slot state is `none | partial | complete` or the spec's three stages.
2. Where the template manifest is registered: the bundled manifest list in `runtime/manifests/index.ts` (my assumption), or the CAPE `IslandTemplate` path with the client keeping only geometry?
3. The exact flag names, the route (`/home/children/:childId/...`?) and whether D7's entry sits in `IslandExplorer` next to existing Place cards.
4. Is the safe exit's destination Welcome Harbor, the realm explorer, or the child's previous page?

## 5. What this note does not do

No code, no flag, no route, no backend, no asset, no scoring or progression. It does not decide D5, D6 or D10.
