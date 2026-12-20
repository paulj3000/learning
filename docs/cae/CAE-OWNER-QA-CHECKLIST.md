# CAE consolidated Owner QA checklist (DRAFT, to merge into the DS9 Owner QA checklist)

Status: draft by LAI-09, not Owner QA. Nothing here is accepted until the owner runs it. One scenario list for the whole engine; no per-ticket procedures. Finn is not covered: Finn acceptance stays pending until its real assets are tested.

## Setup (the owner's own QA database only)

QA seeding runs only on the owner's own local or QA database, never a deployed one. `seed_cae_reference` refuses S3 storage, `DEBUG` off or a remote database.

1. Set `LAI_CAE_ENABLED=true` for the QA environment (default is off everywhere).
2. `python manage.py seed_cae_reference --ada <Ada GLB> --bo <Bo GLB> --rights-record <archived ownership record, repo-relative>`. Rig, parts and appearances are created and published; the two models report `awaiting_owner_licence`.
3. In Django Admin use "Confirm licence (owner)" on `cae-ada` and `cae-bo` (this needs the owner's own rights record; the seed never bypasses it), then run the command again. It publishes the models and links FOX to Ada and OWL to Bo.

## Scenarios

| # | Scenario | Expected |
|---|---|---|
| 1 | Flag off: play as before (NPCs, dialogue, realm, movement, an adventure) | Identical to today; CAE routes answer 404 |
| 2 | Flag on, a child profile with FOX: open the avatar picker | Only free, published options for slots skin, hat, top; the gold hat (needs an item nobody owns) is not offered |
| 3 | Choose a skin and a hat, reload, switch realm | The same look persists in every realm; reset returns the defaults |
| 4 | A second family's child | Cannot read or change this child's look (404) |
| 5 | Child session (not the parent) tries to change the look | Refused (401); only the parent changes it in P0 |
| 6 | Staff: edit a published part in Admin | Refused; roll back, reopen, edit, resubmit, approve, publish; each move appears in the status event log with who and when |
| 7 | Staff without the publish permission tries to approve or publish | Refused; can submit or withdraw only |
| 8 | Staff: retire the asset of a published part | Refused with a message naming the part |
| 9 | Roll back a published part to the previous approved one (`revert_to`) | Children get the previous look at once; two audited events |
| 10 | Two NPCs on the same rig with different appearances (after an NPC release is published with the flag on) | Both animate from the shared library with different looks |
| 11 | Appearance never changes scoring, movement or difficulty | Same results with any look |

## Evidence the owner should see before QA starts

PR #571 and the runtime and admin PRs reviewed by LAI-14, CI green on the merged baseline, the dev-complete status files in `docs/status/cae/`. This checklist does not claim any of it is done.
