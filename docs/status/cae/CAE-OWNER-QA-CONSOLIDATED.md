# CAE consolidated Owner QA acceptance criteria (DRAFT, LAI-14)

Status: **draft, not ready for Owner QA.** **CAE is in `main` with the flag OFF** (PR #597, merged
as `66420f7b` on the owner's "Merge 597", head `59af6018`, 2026-12-30). That is a merge of code
that is dark by default, not an acceptance: the gates below are unchanged and **CAE Integration
Complete is still No.** Nothing here is an acceptance. Pass marks belong to the
owner alone. This file merges the scenarios of LAI-11 (`CAE-03-owner-qa-draft.md`, A1 to A9 admin,
B1 to B8 picker) and LAI-10 (`CAE-OWNER-QA.md`, groups A to F) into one scenario list, with the
owner decisions of 2026-12-20 applied. It is the CAE section of the DS9 Owner QA checklist
(`docs/status/2026-12-17-ds9-00-owner-qa-checklist.md`); merge it there when CAE reaches gate 3.

## 1. When this list may be used

Owner QA starts only when all of these are evidenced (LAI-14 reports each; the manager records it):

| Gate                                                                | Evidence required                                                         | State now                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Development Complete (per PR)                                       | The PR's own targeted tests, run by its author                            | Backend slices 1 to 3 (#571) and follow-ups (#580, #583 to #586, #589); runtime (#570, #590); admin and picker (#575); 3D preview (#591) and its disposal fix (#592). All merged into CAE-00, and CAE-00 is in main (#597). The picker real-browser probe #593 is open and paused. Not the whole engine |
| Independent Review Complete                                         | LAI-14 ran the tests, read the code, ran a mutant, and posted a PR review | Per slice for #570, #571, #575, #589, #591, #592, and for the main merge #597 at `59af6018`. #593 was approved on an older head and needs a fresh review |
| CAE Integration Complete                                            | The criteria in section 2 below, with real 3D runs recorded               | **No**                                                                                             |
| DS9 Integration Complete, Combined NGE and DS9 Integration Complete | LAI-13's matrix and the full gates                                        | No                                                                                                 |
| Frontend regression suites and NGE M0 to M3 complete in combined integration | Run on the combined branch by LAI-13 or the manager, with SHA and results | **Evidenced for #597** by LAI-13 on `615b3738` (flags off, 24 apps, M3 identical to the 65 AI-disabled failures, snapshots byte-identical, game and React vitest, `tsc` clean). Relayed by the manager; LAI-14 ran 14 backend apps (8402 passed) and React (3582) himself and did not read LAI-13's logs. `59af6018` only changes one docs line |
| Authorized for Main Merge                                           | The owner's explicit "Merge <PR>"                                         | **Given for #597 only** (CAE into main, flag off). Not a statement that CAE is accepted or production ready |
| Owner QA Complete                                                   | Owner only                                                                | No                                                                                                 |

## 2. CAE Integration Complete: what LAI-14 will reject

1. A "migrated" claim that leaves a legacy path. Every manifest NPC and eligible humanoid goes
   through the one character builder. Props and collectibles are excluded and listed by name. The
   named-exception list in `characterCentralization.test.ts` must hold no humanoid.
2. Evidence that is unit-test-only, probe-only or a stub. Required: a recorded run in real 3D in
   Welcome Harbor, Treasure Rush, the Castle and Firepeak, flag off and on, with realm
   transitions and disposal (no doubled or missing characters, no growth in the renderer's
   geometry and texture counts across repeated entries).
3. The published rig registry and the shared animation library not served to the client. The
   library must play on two different characters on one rig in an actual realm.
4. More than one animation vocabulary. One table (LAI-09) with the game engine mirror tested.
5. An unexplained NPC acceptance failure. State on 2026-12-21 (LAI-13's runs, relayed by the
   manager; LAI-14 did not re-run them):
   - `npc-2-treasure:345` fails on clean DS9 `3b4e416c`: the known legacy-Pip failure, which LAI-10
     fixed on the CAE branch (`0204b00b`).
   - `npc-3-castle:172` was fixed by LAI-10 (`0204b00b`).
   - `npc-4` (flag-off axe failure seen once in LAI-10's combined run): **order dependency, not
     reproduced.** It needs the NPC release that `npc-2` publishes. On a fresh database, `npc-2`
     then `npc-4` passed 13 of 13 on CAE-00 `3bc9fa6d`, flag off and on. LAI-10's exact command and
     order are still to be supplied.
   - `npc-1-admin.spec.ts:59` (GLB upload) fails on clean DS9: D-H1 licence enforcement refuses to
     publish fixtures without provenance. A stale spec or fixture, not CAE. It needs a fixture fix
     owned outside CAE; do not count it against the CAE gate, and do not "fix" it by weakening the
     licence gate.
6. A look that touches scoring, movement, difficulty or hints, or a child-write path for the look.
7. Any status written outside the publishing service, any child-owned model in Django Admin, any
   asset not approved and published reaching a child.

## 3. Setup for the owner (every session)

- The owner's own QA checkout and database, never an agent's. Record the SHA.
- `LAI_CAE_ENABLED` and `VITE_LAI_CAE_ENABLED` as stated per scenario. Both default off.
- **Seeding (the owner's own local or QA database only, never a deployed one):** set
  `LAI_CAE_ENABLED=true`, then `python manage.py seed_cae_reference --ada <GLB> --bo <GLB>
--rights-record <repo-relative archived ownership record>`. It refuses S3 storage, DEBUG off and
  a remote database.
- **Licence step (owner decision, relayed 2026-12-21; mechanism: ADR-098, merged into CAE-00 as 3d415ecb, independently reviewed by LAI-14):** Ada and
  Bo carry a limited-use authorization for development, integration testing and Owner QA only. Their
  licence stays **unconfirmed**. The owner does **not** click "Confirm licence (owner)" for QA, and
  must not: confirming would record a rights decision the owner has not made, and would make them
  publishable. Expected result of the seed: the dev/QA-only allowance links FOX to Ada and OWL to Bo
  with the licence still unconfirmed, in a non-production build only. If the models report
  `awaiting_owner_licence` after the seed, that is a defect to report, not a step to clear by
  confirming the licence. In a production configuration the same models stay unpublishable. That
  check is an engineering test, not an owner step. LAI-14 ran it on `039c39e9`: 1849 assets and seed
  tests passed, and mutants that removed the byte check, the environment check and the
  already-confirmed check were each caught. The exception is byte-pinned to four files (Ada, Bo, the
  clip library, the hat), and is on only in the local settings module with DEBUG on, local or
  memory storage and a loopback database. **Local only: a deployed or S3-backed QA environment is
  not covered and needs a separate owner decision.** Run the owner QA on your own checkout.
- Two staff accounts: an asset editor and a publisher. A parent with two children, and a second
  family's parent. Ada and Bo are the accepted reference humanoids. Finn is not required.
- Desktop (D) and touch tablet (T); the picker also at a narrow phone width.
- Record per row: D and T as PASS, FAIL or N/A, the SHA, and a note for any FAIL. A FAIL is not
  fixed during the session; it becomes a defect ticket.

## 4. Scenarios (one session each)

### S1. Flag off changes nothing (flag OFF)

| #   | Do                                                                               | Expected                                                                             | Maps to              |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------- |
| 1   | Play Welcome Harbor, Treasure Rush, the Castle and Firepeak as an existing child | Avatars and NPCs look and behave as in the QA baseline `f0b9f4a5`; no console errors | CAE regression, #465 |
| 2   | Open `/admin/` Characters                                                        | Pages exist for staff only; the options and selection routes answer 404              | CAE-06, CAE-12       |
| 3   | Leave and re-enter each realm three times                                        | Nothing doubles or goes missing; no stutter                                          | CAE-22               |

### S2. Characters in the four realms (flag ON)

| #   | Do                                                                | Expected                                                                               | Maps to          |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------- |
| 1   | Walk each realm, talk to every NPC                                | Each NPC loads, idles, faces you, and Talk opens its dialogue; none uses a legacy path | CAE-06, #465     |
| 2   | Watch two different NPCs on the same rig                          | Different looks, one shared animation library, each plays its own state                | CAE-07, CAE-08   |
| 3   | Walk, run, jump, land as the player; use platforms and a collider | Movement, collision and jump feel are unchanged from flag off                          | #127, #217, #139 |
| 4   | Move between realms five times; reload                            | No leftover characters, no growth in memory use, no console errors                     | CAE-22           |
| 5   | Turn on reduced motion                                            | Characters hold still apart from authored clips; no required motion                    | CAE-10           |
| 6 | Open the browser console during rows 1 to 5 | No errors or warnings from the character runtime | CAE-07 |
| 7 | Run `node react/cae-probe/run.mjs <folder>` (or open its screenshot) | Two clearly different people on the same skeleton, one waving, one with a hat | CAE-02 |
| 8 | Play a scene with 8 characters on a real device | Still feels smooth; the budget table in `CAE-02-character-runtime.md` matches what you see | CAE-22 |

Rows 6 to 8 are LAI-10's scenarios (`CAE-02-runtime-qa-scenarios.md` groups A, C and D). Their group B (flag off) is S1.

**State (runtime #570 merged as 61d3eae1 and #590 as 96c2d2f2; both are in main through #597, flag OFF; LAI-14 read the evidence, did not re-run it; nothing below changed with the main merge):**

- _Proven on a real seeded server, no route rewriting, flag ON:_ the **player** avatar (Ada as FOX,
  Bo as OWL) is drawn on the published rig in Welcome Harbor, Treasure Cove, the Castle and Firepeak,
  with Idle, Walk, Talk, Wave and Jump; Bo's clips come from the shared library. The seed runs on
  the real `.gltf` fixtures. Evidence is the per-realm JSON and screenshots from
  `cae-real-server.spec.ts`.
- _Open gate criteria (CAE Integration Complete stays NO until each is evidenced):_
  1. **NPC migration.** Pip, Pirate Pip, Keeper Quill and Professor Orion still draw as
     `rigCompatible: false` with the flag on. At least one realm NPC must be on the published rig,
     and all legacy manifest NPCs and eligible humanoids must migrate (owner decision).
  2. **Shared library in one realm.** Two characters on one rig in the same realm, one library.
  3. **Motion.** A clip name is not playback; the screenshots are a T-pose. Show a bone transform
     differing between frames or between Idle and Walk.
  4. **Transitions and disposal** on the real server, flag on and off, and the hat in a realm.
- Owner rows 1 and 2 above cannot pass until criteria 1 and 2 are met; row 1 "none uses a legacy
  path" is expected to FAIL today.

_Blocked by:_ the four open criteria above.

### S3. Admin: rigs, appearances, publishing (LAI-11 A2 to A9, flag ON)

| #   | Do                                                                    | Expected                                                                                                                        |
| --- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Open a rig version                                                    | Live check, the report from approval, "spec matches its hash"; approved versions are read-only                                  |
| 2   | Editor tries Approve; publisher approves                              | The editor is refused in plain words; the publisher succeeds and the version freezes                                            |
| 3   | Submit a part with no model and no rig                                | Refused with the reason; nothing changes                                                                                        |
| 4   | Submit, approve, publish a ready part; roll it back                   | Each step needs the publish permission; a rolled-back item stops reaching children at once; the CAPE link shows the same status |
| 5   | Open an approved or published part                                    | Every field read-only; "Reopen as a draft" is the only edit path                                                                |
| 6   | Open the status event list                                            | Who, from, to and the content hash; nothing can be added, changed or deleted; no child data                                     |
| 7   | Open a part with a model and an appearance                            | A link opens the Asset Library preview; a colour part shows its colour; fitting rig versions are listed                         |
| 8   | Assign an appearance to an NPC variant and to a player avatar; play   | Empty keeps the whole model; a draft appearance is flagged "only once PUBLISHED"; once published the realm shows it             |
| 9   | Retire the asset of a published part                                  | Refused with a message naming the part (dependency registry)                                                                    |
| 10  | Roll a published part back to the previous approved one (`revert_to`) | Children get the previous look at once; two events in the status log                                                            |
| 11  | Staff without the publish permission tries Approve or Publish         | Refused; submit and withdraw only                                                                                               |

### S4. Parent picker (LAI-11 B1 to B8, flag ON)

| #   | Do                                                                   | Expected                                                                                                                   |
| --- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | Parent opens "Make your avatar" for a child                          | Only published, unlocked options for that child's rig; preview first; nothing saved until "Use this look"                  |
| 2   | Change a choice: "Back to how it was"; save, then "Start again"      | Undo restores the saved look; reset restores the default and says so                                                       |
| 3   | Save a look; enter all four realms                                   | Same look in each; no change to score, movement, difficulty or hints                                                       |
| 4   | Child with a locked option; a Dragon child                           | Locked options are not selectable and say how to unlock; a non-humanoid identity shows no picker and keeps its whole model |
| 5   | A second family's parent tries the first family's child              | 404; one child's look never appears for another                                                                            |
| 6   | Open the picker route in a child-only session                        | No picker and no write                                                                                                     |
| 7   | Phone width, tablet, desktop; keyboard only; a screen reader         | Large targets, visible focus, labels read aloud, no colour-only cues                                                       |
| 8   | A seasonal part out of season; a part locked behind an item or quest | Not offered out of season; unlocks when the item or quest is complete, and CAE never grants it                             |

**State after #591 and #592 (merged into CAE-00, now in main with the flag OFF; LAI-14 ran the React
tests and mutants, and read the browser probe #593, which is not merged):**

- _Proven:_ the picker is mounted on the parent page behind the flag; the preview draws only parts
  the server offered and unlocked; a locked option cannot reach the pending look (mutant caught);
  leaving the preview frees its GPU buffers and vertex arrays (#592, mutant caught). #593's probe
  (software WebGL, seeded Ada and Bo, not merged) shows the preview mounts, draws and redraws and that
  flag off has no picker.
- _Not proven (stays open):_ real GPU or tablet behaviour; about 10 textures and 1 program per open
  stay until the browser collects the canvas's context (they accumulate across opens, not within
  one), and a canvas per mount in `AvatarPreview` is the safe fix; an Owner QA run on a seeded
  database by the owner. #593 has a new head (`34837ec1`) that I have not re-approved.
- Rows 1 to 8 are still the owner's to run; none is passed here.

_Blocked by:_ the open items above and the runtime drawing the resolved appearance for NPCs.

### S5. Reuse and existing content (no duplicate work)

| #   | Check                                  | Expected                                                      |
| --- | -------------------------------------- | ------------------------------------------------------------- |
| 1   | An existing NPC that has no appearance | Renders exactly as before, with no conversion                 |
| 2   | Retire an asset a published part uses  | Refused with the CAE message (dependency registry, card #246) |
| 3   | Publish through CAPE's registry view   | The row matches the item's status; no second workflow         |

### S6. Finn (only when the real model exists)

Rig check passes with Finn's recorded joint map, clips play, height and sockets are right.
**Nothing is accepted before the asset exists.** Not required for the rest of CAE.

## 5. Trello mapping

Reuse, do not duplicate: #132 JMP-01c and #134 JMP-01e (avatar models, art), #99 AUTH-02 (selection
UI is consumed from CAE), #77 AP-08 (becomes player customisation), #465 GE-MIG-07, #246
(dependency registry), #127 and #217 (camera and animation, game engine), #139. The CAE epic and
its tickets are made by LAI-09; LAI-14 checks card 481 (DS9-00, seven engines) and those tickets
before Owner QA, and has not yet seen them. No per-ticket Owner QA procedures: this file is the
only one.

## 6. Owner decisions still open

D1 licence of the two generated reference humanoids (limited-use authorization for development, integration testing and Owner QA only; licence stays unconfirmed; not production-publishable until a separate rights record is verified; kept as regression assets after Finn); D2
flag names; D4 `sit climb swim pickup` in the NPC vocabulary; whether child sessions may ever write
a look (P0: no); and the CAPE-revision follow-up (Trello #585).
