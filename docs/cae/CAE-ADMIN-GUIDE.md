# Character and Avatar Manager: admin guide

Owner LAI-09 (admin built by LAI-11). Status: draft, written 2026-12-31. Each statement was read from
`lai/apps/characters/admin.py`, `publishing.py` and the tests; nothing here was walked in a browser,
and no Owner QA is claimed. The CAE flag (`LAI_CAE_ENABLED`) does not hide this admin: it changes
what children are served, not what staff can edit. Editing here changes nothing a child sees while
the flag is off.

## What is where

| In Django Admin | What it is |
|---|---|
| Rigs, Rig versions | The skeleton contract (`LAI-Humanoid-v1`). A version holds the spec, its recorded check report and a hash |
| Appearance definitions | A look: a whole model, or a composed look on a rig with default parts |
| Appearance parts | One option for one slot (skin, hat, ...): a colour or an asset, the rig versions it fits, and an unlock rule |
| Outfits | A named set of parts |
| Status events | A read-only, append-only log of every status move (the admin cannot add, change or delete a row) |
| Player avatars (existing) and NPC model variants (existing) | Each has an optional `appearance` reference with a note saying whether it is published yet. Empty keeps the whole model as before |

The child's saved selection is child data and is not in this admin by design. Nothing in this admin
can be deleted. There are no file uploads here: files live in the Asset Library and these pages only
point at them.

## Status is never typed

Every move goes through `characters/publishing.py`, which mirrors it into CAPE's registry and writes
a status event. The allowed moves:

| From | To | Action name | Needs the publish permission |
|---|---|---|---|
| Draft | In review | Submit for review | no |
| In review | Draft | Withdraw from review | no |
| In review | Approved | Approve | yes |
| Approved | Published | Publish to children | yes |
| Published | Approved | Roll back (stops delivery now; stays approved) | yes |
| Approved | Draft | Reopen as a draft | yes |
| Draft, In review, Approved or Published | Archived | Archive (final) | yes |

(The move table below was checked line by line on 2026-12-31 against `MOVES`, `OPEN_ACTIONS` and
`GUARDED_TARGETS` in `characters/publishing.py`; the admin action names are from `admin.py`.)

The permission is `characters.publish_cae_content` (a superuser also has it). An unprivileged editor
can draft, submit and withdraw only. Moving into In review, Approved or Published also needs the item
to be ready: the page's "Blocks publishing" field lists what is in the way (a part for the wrong rig,
a rig that is not approved or whose spec no longer matches its hash, a missing or unpublished asset,
an outfit with an unpublished part). A refused move changes nothing and says why in plain words.

## Approved and published content is frozen

Once approved, a row's fields are read-only, and the models refuse a change even from code
(`ContentFrozen`). To edit: roll it back if it is published, then reopen it as a draft, edit, and send
it through review again. If someone approves a draft while your form is open, saving shows "approved
while you were editing, so nothing was saved".

## Rigs

1. Create a rig version as a draft with its spec. The page shows a live check of the spec as it is
   now and the report recorded at approval, and whether the spec still matches its hash.
2. Use the action "Check the selected specs (no change)" any time.
3. "Approve the selected drafts (freezes them)" records the report and hash. An approved or archived
   version cannot be edited: a fix is a new version. Approval refuses a rig whose shared animation file
   is not published (`approve_rig` runs `library_problems`).
4. Archive is final.

## Appearances, parts and outfits

- A composed appearance needs an approved rig version, a base asset, the slots it allows and a default
  part for each (a default must be free to unlock).
- A part needs its slot, its kind (colour, or an asset-backed kind), the rig versions it fits, and an
  unlock rule (shown in the list). A colour part previews as its colour; others link to the Asset
  Library preview.
- A retired (archived) part in a child's saved choice falls back to the slot default; a locked or
  unpublished part is never offered.
- Each row links to its CAPE registry entry ("In CAPE").

## Roll back versus swap back

Roll back stops one item now. The **Swap back** action (GitHub draft PR #630, not merged at the time of
writing) republishes an earlier approved item and rolls back the published one in one step: select
exactly two rows, the published one and the approved one to put back. It uses the same service, the same
permission and readiness checks, and leaves two audited events; a refusal changes nothing. Until #630 is
merged use Roll back, then Publish.

## Assigning a look to an NPC or a player avatar

Set the `appearance` field on the NPC variant (NPC Manager) or the player avatar. It has no effect for
children until the appearance is published and the CAE flag is on. For NPCs, the release snapshot is
unchanged with the flag off, and the Ada and Bo looks are local development only (ADR-098).

## Not verified here

Seasonal configuration has only the `season` field (no calendar UI). The admin has not been walked
in a browser by the owner; that is Owner QA's job.
