# Asset navigation metadata contract

- **Status:** Proposal (ASSET-NAV-01, LAI-14). The Part 4 decisions were approved by the owner on 2026-12-07 (D-ASSET-1); see Part 4. Validator implemented, not merged; the contract is not owner-accepted. No ADR number taken.
- **Last reviewed:** 2026-12-07
- **Source:** `lai/apps/assets/navigation_metadata.py`, tests in `lai/apps/assets/tests/test_navigation_metadata.py`
- **Related:** [`docs/ASSET_COLLISION_PROFILES.md`](../../ASSET_COLLISION_PROFILES.md), [raised-solid-clearance.md](../game-engine/raised-solid-clearance.md), `lai/apps/assets/collision.py`, `lai/apps/regions/models.py`

What the Navigation Engine may read from a versioned 3D asset (`AssetVersion`) to move a child
around it, through it and onto it. Part 1 is what exists on `main` today. Part 2 proposes additive,
optional, versioned keys. Part 3 is the validator. Part 4 lists the decisions this needs.

Nothing here changes a migration, publication, the resolver answer or the client. A navigation mesh
and other derived artefacts are Phase 2 and out of scope.

## Conventions

These hold for every field in this contract, existing and proposed.

| Rule | Value |
|---|---|
| Units | Metres. Angles in radians. |
| Frame | Model space: the GLB's default scene, Y up, before the placement's position, `rotation_y`, `scale` and `elevation`. |
| Pivot | Kit models are ground-pivoted: the pivot is the centre of the base, so `bounds.min[1]` is about 0. |
| Facing | A yaw about +Y in radians, the same convention as `SpawnPoint.yaw` and `Placed.rotation_y` (`lai/apps/regions/models.py`). |
| World transform | The Navigation Engine applies the placement transform, exactly as the client does for collision boxes (`derivedColliders.ts`). |

## 1. Today's fields (on `main`)

The Navigation Engine reads these and nothing else today. Each row names the field and where it is
computed.

| Field the Navigation Engine reads | Source | Meaning |
|---|---|---|
| `AssetVersion.metadata["bounds"]` `{"min": [x, y, z], "max": [x, y, z]}` | Written by GLB validation (`validation.py`, `_bounds`) | The measured axis-aligned bounding box of the default scene, model space. |
| `AssetVersion.dimensions` `{"x", "y", "z"}` | GLB validation | The box's size. Fallback for versions uploaded before `bounds` was recorded: centred on the pivot, standing on it (`collision.version_bounds`, source `"dimensions"`). |
| `collision.behavior` | `CollisionProfile.behavior`, resolved by `collision.runtime_collision` | `SOLID`, `JUMPABLE`, `WALKABLE` or `DECORATIVE`. `AUTO` is resolved before it leaves Django: Jumpable up to `JUMPABLE_MAX_HEIGHT` (1.2 m), taller Solid. |
| `collision.shape` | `CollisionProfile.shape` | `NONE`, `BOX`, `CYLINDER`, `CAPSULE`, `COMPOUND`. Informative only; the boxes are what block. |
| `collision.boxes[]` `{minX, minY, minZ, maxX, maxY, maxZ}` | `collision.profile_boxes` | Model-space axis-aligned boxes. Empty for `WALKABLE`, `DECORATIVE` and `NONE`: deliberately nothing. |
| Walk-under clearance | `collision.WALK_UNDER_CLEARANCE` (1.7 m) | A Solid box whose `minY` is at least this high is a passage (a lintel). Lower raised boxes block to the ground. |
| Passage pieces | `collision.PASSAGE_OPENINGS` (`archway`) | The engine carves the opening itself. |

Profile precedence: a version's own `CollisionProfile` wins over the asset default
(`collision.profile_for`). With no profile, or a profile that cannot be sized, the resolver sends no
`collision` and the client keeps its built-in defaults.

Region data stays in `lai/apps/regions` and is **not** part of the asset contract: `SpawnPoint`
(where the child appears in a 3D Area), `WorldObjectPlacement` (where a model stands) and
`AdventureLaunchPoint` with `object_kind = DOOR` ("Door or portal", presentation only). Today none
of these says *where on the model* the door, the counter or the step outside is. That is the gap
Part 2 fills.

### What today's fields cannot express

- Where a door or portal opening is on a model, and which way it faces.
- Where the child should stand to talk to, open or use something.
- Where to put the child after going through a door or portal on this model.
- Which part of a model is a floor, deck or stair to stand on. `WALKABLE` says "the whole
  footprint is a path"; `JUMPABLE` says "you can stand on top"; neither gives a surface.

## 2. Proposed optional keys (`metadata["navigation"]`, schema version 1)

One additive key on the version's metadata. Absent means "nothing declared"; every consumer must
behave exactly as today without it. No existing key changes meaning.

```json
{
  "bounds": {"min": [-2, 0, -2], "max": [2, 3, 2]},
  "navigation": {
    "schemaVersion": 1,
    "units": "m",
    "anchors": [
      {"id": "door-south", "kind": "DOOR", "position": [0, 0, 2], "facing": 0, "width": 1.6, "height": 2.2}
    ],
    "interactionPoints": [
      {"id": "counter", "position": [0, 1, -1.5], "facing": 0, "radius": 1.5}
    ],
    "spawnSockets": [
      {"id": "outside-door", "position": [0, 0, 3.5], "facing": 3.1416}
    ],
    "walkable": [
      {"id": "floor", "kind": "FLOOR", "min": [-1.9, -1.9], "max": [1.9, 1.9], "y": 0}
    ]
  }
}
```

### Block

| Key | Required | Meaning |
|---|---|---|
| `schemaVersion` | Yes | `1`. A reader that does not know a version ignores the whole block. A new optional entry key is a new schema version; unknown keys are refused in version 1 so typos are caught. |
| `units` | Yes | `"m"`. Stated so a centimetre export is caught rather than read as 100 times too large. |
| `anchors`, `interactionPoints`, `spawnSockets`, `walkable` | No | Lists, at most 32 entries each. |

Every entry has an `id`: a lowercase slug (`[a-z0-9-]`, at most 40 characters), unique across the
whole block, so a region (for example a future `AdventureLaunchPoint` or door link) can name
`hut@3#door-south`.

### Anchors (doors and portals)

| Key | Required | Meaning |
|---|---|---|
| `id` | Yes | Stable within the version. |
| `kind` | Yes | `DOOR` (a physical opening to walk through) or `PORTAL` (a trigger that moves the child elsewhere). Matches `LaunchObjectKind.DOOR` "Door or portal". |
| `position` | Yes | `[x, y, z]`: the centre of the threshold at floor level. |
| `facing` | Yes | Yaw of the way out (radians). |
| `width`, `height` | No | The clear opening, metres. Lets the engine check the avatar fits and keep it clear of colliders. |

### Interaction points

| Key | Required | Meaning |
|---|---|---|
| `id`, `position` | Yes | The point the child interacts with (a counter, a lever, an NPC's chest height). |
| `facing` | No | The side the child should approach from. |
| `radius` | No | Reach in metres, more than 0 and at most 5. Without it the engine's default reach applies. |

### Spawn sockets

| Key | Required | Meaning |
|---|---|---|
| `id`, `position`, `facing` | Yes | Where to place the child relative to this model (a step outside a door, a bench seat). |

A region `SpawnPoint` stays the authority for where a child enters a 3D Area. A socket is a
model-relative suggestion the region can bind to; it never creates a spawn point on its own.

### Walkable hints

| Key | Required | Meaning |
|---|---|---|
| `id`, `min`, `max`, `y` | Yes | A horizontal rectangle: `min` and `max` are `[x, z]`, `y` its height. A floor, deck, step or bridge top. |
| `kind` | No | `FLOOR`, `PATH`, `PLATFORM` or `STAIRS`. Informative. |

A hint never adds or removes a collider. It tells the Navigation Engine where a child can stand;
collision still comes from the profile. A hint on a `DECORATIVE` asset is warned about, because
the child walks through such an asset and never stands on it.

## 3. Validator

`lai/apps/assets/navigation_metadata.py`. Read-only: it never saves, publishes or changes a
resolver answer.

- `validate(metadata, *, dimensions=None, runtime=None)`: pure, no database.
- `version_findings(version)`: the same for a saved version, with its collision profile in force.
- `errors(findings)`: the error findings only.

Findings use `validation.Finding` (`code`, `severity`, `message`, `path`), the shape of
`AssetVersion.validation_report`.

| Code | Severity | Check |
|---|---|---|
| `bounds_missing` | warning | No `bounds` and no usable `dimensions`. |
| `bounds_from_dimensions` | warning | Older version: size only, assumed ground-pivoted. |
| `bounds_malformed` | error | `bounds` is not `{"min": [3 numbers], "max": [3 numbers]}` (finite numbers, no extra keys). |
| `bounds_inverted` | error | A minimum above its maximum. |
| `bounds_empty` | error | No size on any axis. A flat model (one zero axis) is fine. |
| `bounds_too_large` | error | A corner more than `collision.MAX_EXTENT` (200 m) from the origin: almost always centimetres. |
| `bounds_dimensions_mismatch` | warning | `dimensions` differs from the bounds' size by more than 1 cm. |
| `pivot_not_at_base` | warning | `bounds.min[1]` more than 5 cm from the pivot. |
| `collision_outside_bounds` | warning | A runtime collision box reaches outside the bounds (more than 5 cm). |
| `collision_unsized` | warning | A profile exists but cannot be sized; the client keeps its default. |
| `navigation_malformed`, `navigation_schema_version`, `navigation_units`, `navigation_unknown_key`, `navigation_missing_key`, `navigation_too_many` | error | The block's shape (Part 2). |
| `navigation_unmeasured` | error | A navigation block on a version with no usable bounds. |
| `navigation_id`, `navigation_duplicate_id` | error | Slug ids, unique across the block. |
| `navigation_kind`, `navigation_position`, `navigation_facing`, `navigation_size`, `navigation_inverted` | error | Entry values: known kinds, `[x, y, z]` or `[x, z]` numbers, a yaw within one turn, positive sizes, `min` below `max`. |
| `navigation_outside_bounds` | error | Anchors, interaction points and walkable rectangles must lie inside the bounds (5 cm tolerance). Spawn sockets may stand up to 3 m beside the model on X and Z, never above or below it. |
| `walkable_on_decorative` | warning | Walkable hints on an asset whose collision resolves to Decorative. |

The validator is not wired into upload, validation or publication. Wiring it in is a later,
separate decision (Part 4).

## 4. Decisions (owner-approved 2026-12-07, D-ASSET-1; no ADR number)

The owner approved all five, keeping the work additive and compatible with published assets:

| # | Decision | Approved |
|---|---|---|
| 1 | Authoring | **An import step** (option A below): validation reads the GLB's named nodes or `extras` on import and writes `metadata["navigation"]`. Versioned with the bytes; immutable after publish |
| 2 | Gating | **Report-only** for the initial implementation. Findings are informational; publication is unchanged |
| 3 | Client delivery | **Not exposed to the client yet.** The resolver does not send `navigation` until a later ticket needs it |
| 4 | Facing | `facing` **aligns with `SpawnPoint.yaw`** |
| 5 | Region binding | **Named DOOR launch anchors** come with the traversal work (NAV-ENGINE-04), not before |

The original proposal and its options follow for the record.


If the owner wants these recorded, a decision record would be numbered through the
[ADR number procedure](../multi-agent-workflow.md#adr-number-reservation).

1. **Where the navigation block is authored.** `AssetVersion.metadata` is written only by
   validation and is immutable once published. Options:
   - **A (recommended): from the GLB.** Validation reads named empty nodes or node `extras` (for
     example a node `nav:door:door-south`) and writes `metadata["navigation"]`. Versioned with
     the bytes, immutable after publish, no migration, no new admin form. Needs a naming
     convention for artists and a change to `validation.py`.
   - **B: staff-authored before publish** on a validated version in Django Admin. No GLB
     convention, but it makes a validated version's metadata editable, which changes the version
     lifecycle.
   - **C: a separate table** like `CollisionProfile` (asset default plus version override).
     Editable after publish, but needs a migration and its own publish story.
2. **Whether findings gate anything.** Today they gate nothing. Options: show them on the version
   page only; add them to `validation_report` as warnings; or refuse publication on navigation
   errors. Refusing changes publish behaviour and needs owner approval.
3. **How the Navigation Engine receives it.** The resolver does not send `navigation` today.
   Adding it beside `collision` in `GET children/<id>/assets/` is the natural place; that is a
   resolver and client change for a later ticket.
4. **Facing zero.** Confirm which model-space direction a yaw of 0 faces for anchors and sockets,
   so artists and the engine agree. This contract only fixes that it matches `SpawnPoint.yaw`.
5. **Region binding.** Whether `AdventureLaunchPoint` (DOOR) or a future door link should name an
   asset anchor id. Region-side, separate ticket.

## Tests

```bash
python -m pytest -q lai/apps/assets/tests/test_navigation_metadata.py
```

PostgreSQL. Covers bounds sanity and the dimensions fallback, collision boxes against bounds,
profile precedence, every navigation key and limit, the socket margin, the finding shape, and that
checking a version saves nothing.
