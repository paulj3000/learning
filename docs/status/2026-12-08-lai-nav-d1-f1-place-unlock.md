# LAI-NAV-D1-F1: the secret-Place unlock on Place-scoped NPC and audio routes

Status: Development Complete on its branch (draft PR stacked on #318). Trello:
https://trello.com/c/x5WpjES4. Found by LAI 08 in the #318 review; sequenced by the manager as
P1, to land in the same batch as #318, right after it.

## The gap

`islands/` hides a secret Place until the child's own world changes meet its `unlockRequirement`.
The Place-scoped routes checked only that the Place was active:
- `places/<slug>/npcs/`;
- its interactions (start, choose, advance, end, hint);
- `audio/manifests/places/<slug>/`.

So a locked child calling them directly would get any Place-level NPC or sound authored there.
None ships at a secret Place today, but `content/exported/npcs.json` already homes one NPC at
`bolts-workshop`.

## The change

- `discovery.place_open_to(child, place)` applies the same `place_unlocked` rule that `islands/`
  uses.
- `NpcScopedView` (Place branch) and `PlaceManifestView.chain` answer `404` (`place_not_found` for
  NPCs) when it fails: deny by default, the same answer as an unknown Place.
- A Place without an `unlockRequirement` is unaffected.
- No band rule is added: an unlocked Sprout keeps the Place, which is its route to Bolt's
  Workshop (owner option (a) and (b)).

Out of scope (NAV-ENGINE-02): Island travel locks, seasonal windows on these routes, and
`REGION_PREREQUISITES`.

## Tests

`regions/tests/test_bolts_workshop_gate.py`, Place route-walk with a real Place-level NPC at the
secret Place:

| Child | Result |
|---|---|
| Locked Pathfinder | 404 everywhere, and the NPC isn't listed |
| Unlocked Pathfinder | the Place routes answer |
| Unlocked Sprout | the Place routes answer, but the 3D Area stays 404 |
| Locked child whose sibling has unlocked it | still 404 everywhere |

Without the fix, the locked-child and sibling cases failed.

PG18 targeted run: `test_bolts_workshop_gate`, all of `apps/npcs/tests` and `apps/audio/tests`,
and `test_navigation_unlock_gates` gave 774 passed.

## REV-05 leftovers (manager, 2026-12-08)

**P3-3: the child NPC catalog and the spoken-line lookup ignored the gates. Both leaked.**
- `GET children/<id>/npcs/` listed every published character in the child's band, including one
  placed only inside a locked 3D Area or a locked secret Place. The listing includes its name,
  personality and model.
- `POST children/<id>/audio/speech/` with an `npcDialogueNode` reference spoke any line of any
  voiced character in the active release, checking only the band.

The fix is one rule, `npcs/reach.py`, deny by default for a placed character. A character counts
only if one of its placements is somewhere the child may go:
- a Place-level placement at an active Place that `discovery.place_open_to` allows;
- an Area placement in an Area of `discovery.visible_regions(child)`.

A character with no placement is tied to no Place, so the band rule alone applies to it, as
before. The catalog and the speech lookup (`npcs.speech.npc_reachable`) both use the rule.

**P3-5: the Place conversation action and hint routes were untested.** The walk now starts a
conversation while the child is unlocked:
- unlocked, it answers on hint, choose, advance and end (the hint is 409 `dialogue_unavailable`
  only because the NPC is scripted);
- after the unlock is removed, all four answer 404.

**Rows added to the route-walks**:
- Area NPC: catalog listing and speech, for a locked child, an unlocked child and an unlocked
  Sprout.
- Place NPC: catalog listing and speech.

Without the rule, the locked-child and Sprout walks fail on the catalog and speech rows.

PG18 targeted run after the REV-05 leftovers (`test_bolts_workshop_gate`, `apps/npcs/tests`,
`apps/speech/tests`, `apps/audio/tests` and `test_navigation_unlock_gates`): 961 passed and
1 skipped.
