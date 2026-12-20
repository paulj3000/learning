# CAE-03 Owner QA scenarios: admin (CAE-09) and player customisation (CAE-10), DRAFT

Status: **draft for the consolidated CAE checklist (CAE-13, LAI-09 and LAI-14) and the DS9 Owner QA checklist.** Not ready for Owner QA: it waits for gameplay integration with LAI-10, regression and cross-engine checks. Nothing here is an acceptance; pass marks are the owner's. `LAI_CAE_ENABLED` is off by default, and a flag-off check is part of the list.

Setup: the owner's own QA checkout and database (never an agent's), the SHA recorded, `LAI_CAE_ENABLED` as stated per scenario, a staff account in the asset-editor group and one in the publisher group, a parent with child profiles, and Ada and Bo (accepted reference humanoids). Desktop **D** and touch tablet **T**; a narrow phone width for the picker.

| # | Scenario | Do | Expected | Maps to |
|---|---|---|---|---|
| A1 | Flag off changes nothing | With the flag off, play Welcome Harbor, Treasure Cove and the castle as an existing child; open `/admin/` Characters | Avatars and NPCs look exactly as before; the options and selection routes answer 404; the Characters pages exist for staff only | CAE-06, CAE-12 |
| A2 | Rig registry | Staff: open a rig version | Shows the live check, the report recorded at approval and "spec matches its hash"; an approved version has every field read-only | CAE-09 |
| A3 | Approve a rig | Editor without the publish permission tries "Approve"; then the publisher does | The editor is refused in plain words; the publisher approves and the version freezes | CAE-09, CAE-05 |
| A4 | Part and appearance checks | Create a part with no model and no rig, try "Submit for review" | Refused with the reason (blocks publishing); nothing changes | CAE-09 |
| A5 | Publish path | A ready part: submit, approve, publish; then roll back | Each step works only with the publish permission; a rolled-back item stops reaching children at once; its CAPE registry link shows the same status | CAE-05, CAE-09 |
| A6 | Frozen content | Open an approved or published part | Every field is read-only; "Reopen as a draft" is the only way to edit it | CAE-09 |
| A7 | Status log | Open the status event list | Who, from, to, and the content hash; nothing can be added, changed or deleted; no child data | CAE-09, CAE-12 |
| A8 | Previews | Open a part with a model and an appearance | A link opens the Asset Library preview; a colour part shows its colour; the rig versions it fits are listed | CAE-09 |
| A9 | NPC and avatar assignment | Pick an appearance on an NPC model variant and on a player avatar; then play | Empty keeps the whole model; a draft appearance is flagged "only once PUBLISHED"; once published the NPC/avatar shows it in the realm | CAE-06, CAE-09 |
| B1 | Parent picker | Parent (behind the parent gate) opens "Make your avatar" for a child | Only published, unlocked options for that child's rig; preview first; nothing is saved until "Use this look" | CAE-10 |
| B2 | Reset and undo | Change a choice: "Back to how it was"; save a look then "Start again" | Undo restores the saved look; reset restores the default and says so | CAE-10 |
| B3 | Same look everywhere | Save a look; enter Welcome Harbor, Treasure Cove, the castle and Firepeak | The same look in each; no change to score, movement, difficulty or hints | CAE-10, CAE-02 |
| B4 | Locked and non-humanoid | Open the picker for a child with a locked option, and for a Dragon child | Locked options are not selectable and say how to unlock; a non-humanoid identity shows no picker and keeps its whole model | CAE-04, CAE-10 |
| B5 | Isolation | A second family's parent tries the first family's child (browser address and route) | 404; the look of one child never appears for another | CAE-04, CAE-12 |
| B6 | A child session | In a child-only session open the picker route | No picker and no write (a child writes nothing in P0) | CAE-04 |
| B7 | Phone, tablet, desktop | Use the picker at a narrow phone width, tablet and desktop; keyboard only; a screen reader; reduced motion | Large touch targets, a visible focus ring, labels read aloud, locked hint read, no colour-only cues, no motion required | CAE-10 |
| B8 | Seasonal and unlock | A seasonal part outside its season; a part locked behind an item or quest | Not offered outside its season; unlocks when the item or quest is complete, and CAE never grants it | CAE-03, CAE-04 |

Evidence to record per row: `D` and `T` PASS, FAIL or N/A, the SHA, and a note on any FAIL.

**Not covered by this draft (owners elsewhere):** runtime rendering of skins, clothing and attachments, shared animation playback, instance isolation and performance (LAI-10, CAE-07/08); Finn (CAE-11, pending).
