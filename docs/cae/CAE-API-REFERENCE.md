# CAE API reference (cae.v0, revision 4)

Owner LAI-09. Status: draft, written 2026-12-31. Every statement below was read from the code on main
(`lai/apps/characters/{urls,views,selection,customization}.py`, `lai/apps/users/child_session.py`,
`lai/apps/core/exceptions.py`) and none was exercised against a running server for this document.
The contract text is `CAE-CONTRACTS.md`; this page is the short lookup. All routes are under
`/api/v1/` and exist only while `LAI_CAE_ENABLED` is on.

## Routes

| Route | Methods | Who | Purpose |
|---|---|---|---|
| `children/<child_id>/avatar/options/` | GET | parent token; child session while the switch is on | What the child may choose, what is chosen now, and the switch state |
| `children/<child_id>/avatar/selection/` | PUT, DELETE | same as above | Save a choice, or reset to the defaults |
| `children/<child_id>/avatar/customization/` | GET, PUT | **parent token only** | Read or set the per-child switch |
| `children/<child_id>/avatar/` (existing, `apps.avatars`) | GET | parent token; child session | The child's own avatar; with CAE on and a composed appearance it gains an `appearance` entry (rig key and version, joints, sockets, socket offsets, clips, and the chosen parts; checked against `test_the_avatar_answer_names_the_chosen_parts_when_cae_is_on`). The child-session allowlist lists this route as read-only (`child_session.py`); a child-session call to it was not run for this document |

## Who may call what

- A parent's bearer token works on all four routes for that parent's own children. Another family's
  child answers 404 on every method.
- A child session (ADR-075, cookie plus the `X-LAI-Child-CSRF` header) may call options and
  selection only for its own child and only while the parent's switch is on. The allowlist in
  `apps/users/child_session.py` lists `avatar/options/` as read-only and `avatar/selection/` as PUT and
  DELETE. The customization route is deliberately not on it, so a child session gets 401 there.
- The game-runtime cookie (`X-LAI-Game-CSRF`) is a different mechanism and is not accepted on these
  routes.
- Order of refusals, **read from the code** (`_CaeView.initial` runs authentication and child scoping
  first, then the flag check, then the child-session switch check): a caller who fails authentication
  or scoping should get the same 401 or 403 with the flag on or off, then 404 when the flag is off,
  then, for a child session only, 403 when the switch is off. Pinned by tests only in part: an
  unauthenticated call is 401 with the flag on (`test_customization.py`), a parent is 404 with the
  flag off, and a child session is 404 with the flag off even with the switch on
  (`test_child_session_cae_routes.py`). An unauthenticated call with the flag **off** is **not
  covered by a test**, so "same 401 either way" is unverified beyond the code reading.

## Responses

### GET `avatar/options/`

```
{
  "slots": [ { "slot": "<slot>", "defaultKey": "<part key>",
               "options": [ { "key", "label", "locked": false, "lockedHint": "", "part": {...preview...} } ] } ],
  "selection": { "parts": { "<slot>": "<part key>" } },
  "appearance": { ...the same document as GET avatar/... },
  "customization": { "childMayChange": true | false }
}
```

- A child with no composed appearance gets `{"slots": [], "selection": {"parts": {}}, "customization": {...}}`
  with no `appearance` key.
- Only published, unlocked parts that fit the rig are listed, so `locked` is always `false` today and
  `lockedHint` is empty: a locked part is not offered at all.
- `part` is a read-only preview reference for the picker; `selection.parts` is the effective choice
  (defaults filled in).
- The response carries `Cache-Control: private, no-cache`.

### PUT `avatar/selection/`

Body `{"parts": {"<slot>": "<part key>"}}`. Success: `200 {"parts": {...effective choice...}}`.
Refusal: `400 {"code", "message"}` with the flat shape and the fixed message "That choice is not
available right now." (a different shape from the `{"error": {...}}` envelope used elsewhere). Codes:

| `code` | When |
|---|---|
| `selection_invalid` | `parts` is not a map of strings to strings |
| `not_customisable` | the child's avatar has no composed appearance |
| `slot_not_offered` | the slot is not one this child is offered |
| `option_not_available` | the key is not an offered option for that slot (unknown, unpublished, locked, wrong rig) |

Nothing is saved on a refusal. A successful save records an `AvatarChangeEvent` (who, which action,
when) and no part keys.

### DELETE `avatar/selection/`

`204`, no body. Resets to the defaults and records an event.

### GET and PUT `avatar/customization/` (parent only)

GET `200 {"childMayChange": bool}`. PUT body must be exactly `{"childMayChange": true|false}`, else
`400 {"code": "invalid_request", "message": "Send childMayChange as true or false."}`. The switch is
off by default. Every change is recorded as an event.

## Errors

| Status | Meaning | Body |
|---|---|---|
| 401 | no or wrong credentials; also a child session on the customization route | standard envelope |
| 403 | a child session while the switch is off | `{"error": {"code": "avatar_customization_off", "message": "Ask a grown-up to turn this on."}}` |
| 404 | flag off, or another family's child | standard envelope |
| 400 | selection or switch body refused | flat `{"code", "message"}` as above |

## Not covered here (read the code)

The served `appearance` document (rig joints, sockets, clips, parts) is built in
`characters/selection.py` (`_document`, `_rig_for_runtime`) and is described in `CAE-CONTRACTS.md`;
the NPC snapshot's `appearance` entry (`apps/npcs/publishing/snapshot.py`) is flag-gated and described
there too. With the flag off, both are absent and the existing answers are byte-identical (tests in
`characters/tests/test_npc_appearance.py` and `test_selection_api.py`).
