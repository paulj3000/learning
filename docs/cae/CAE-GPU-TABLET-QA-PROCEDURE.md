# CAE real-GPU and tablet QA procedure

Status: draft procedure (docs only). Input for LAI-14's consolidated Owner QA Session B. It adds
scenarios; it is not a separate Owner QA checklist and it claims no acceptance. Nothing here has been
run on a real GPU or tablet yet. Every number in `docs/status/cae/CAE-02-character-runtime.md` was
measured on SwiftShader (software GL), so frame times there are not GPU frame rates.

Ada and Bo are limited-use reference humanoids (ADR-098): run this only on the owner's own local
machine and local database, never on a hosted, remote QA, production or S3-backed environment. Finn is
not part of this procedure until a real Finn model exists. The CAE flag stays off everywhere except the
local run below.

## 0. What each scenario proves, and what is out of scope

| Id | Question | Where the unknown is |
|---|---|---|
| G1 | Do characters render and animate correctly on a real GPU? | SwiftShader differs from real drivers (precision, skinning). |
| G2 | Does a scene with 8 characters feel smooth on real hardware? | The 8-character table is CPU time under software GL. |
| G3 | Does the avatar preview release its WebGL context? | The picker and admin preview each own a canvas and context (`npc-manager/preview/mountCharacterPreview.ts`, which calls `forceContextLoss` on dispose). A leak shows only after many opens. |
| G4 | Are the picker and parent controls usable on a tablet? | Touch targets, orientation, refresh and return. |
| G5 | With the flag off, is nothing different? | Byte-identical release documents are tested server side; the look is checked by eye. |

Out of scope: texture budget (the fixtures have no image textures, so the 8 MB / 2048 px advisory
budget was never exercised), Finn, hosted environments, and any scoring or reward check (appearance
never affects them).

## 1. Setup (owner's machine, own local database only)

1. Check out the branch under test in your own worktree and note the head SHA. Do not use the QA
   checkout of another session.
2. Create or reuse your own local Postgres database. Never point at a shared or deployed one.
3. Seed locally with the reference humanoids (opt-in, local only; see `docs/SEED_ALL.md`):
   `python manage.py seed_all --with cae-reference` from `lai/`. The NPC looks step
   (`--with cae-npc-looks`) exists once the NPC migration PR has merged. The seed refuses when the
   ADR-098 setting is off, which is the case in every non-local settings module.
4. Start Django with `LAI_CAE_ENABLED=true` and the Vite dev server with `VITE_LAI_CAE_ENABLED=true`.
5. Record the device: model, OS and version, browser and version, screen size, and the GPU line from
   `chrome://gpu` (desktop) or the browser's about page (tablet). Write it in the result table.
6. Confirm a real GPU: on `chrome://gpu`, "WebGL" must read "Hardware accelerated". If it says
   software or SwiftShader, stop: the run does not count as a real-GPU run.

## 2. G1 and G2: render, animate and smoothness (desktop with a GPU, then tablet)

Steps, with the flag ON:

1. Open Treasure Cove, then Storykeeper Castle, then one platforming realm.
2. In each, find every NPC that has a CAE look. Expected: it appears (placeholder first, then the
   model), idles, faces you and Talk opens dialogue. Pass or fail per NPC.
3. Check by eye for skinning faults: stretched limbs, a head detached from the body, a hat floating
   off the head, or a figure in a T pose. Any of these is a fail; write the realm and NPC.
4. Walk, run, jump and land your avatar. Expected: the matching animation each time, no pop.
5. Leave and re-enter each realm three times. Expected: nothing doubles, nothing is missing, no
   stutter after the third entry.
6. G2: go to the busiest scene you can find (or the one the NPC migration places most characters
   in) and count visible characters. If fewer than 8, record the count; do not claim the 8-character
   case was tested. Open the browser performance overlay or DevTools Performance for 10 seconds while
   walking. Record: average frame rate and whether it stays at the display rate. Expected: no
   sustained drop and no hitch longer than about 100 ms. These are measurements to record, not a
   pass bar the code was written to.
7. Turn on reduced motion in the operating system. Expected: characters hold still apart from their
   authored clips.
8. Open the browser console. Expected: no errors and no "WebGL" or "context" warnings.

## 3. G3: avatar preview context release

Reason: each preview owns its own canvas and context. Browsers cap live WebGL contexts (Chrome
warns around 16 and drops the oldest). A preview that does not release its context shows nothing
wrong until the cap is hit.

1. Sign in as a parent (flag on, a child with the picker available). The picker is a section of a
   page (the Parent Dashboard for a parent, the Welcome Harbor page for a child session), not a
   pop-up, so there is nothing to open and close. Its preview is created when the page shows it and
   disposed when you leave.
2. Open the console first, then leave and return 20 times in a row (go to another page and back to
   the page that shows the picker), changing the highlighted option a few times per visit.
3. Expected: the preview still draws on the 20th visit, and the console shows no "Too many active
   WebGL contexts" warning and no "Context Lost" message.
4. In the admin Character and Avatar Manager, follow a part's Preview link (it opens the Asset
   Library preview) and come back, 20 times. Same expectation.
5. Repeat steps 2 and 3 on the tablet. Tablets cap contexts lower, so this is the more likely place to fail.
6. Record the visit or open count at which anything fails. A failure here is a defect for LAI-10 or LAI-11,
   not a reason to change the cap.

## 4. G4: tablet usability (parent and child session)

Run on a real tablet in both orientations. The parent controls and the child picker are separate
sessions; do each.

Parent (signed in, owner's local site):
1. On the Parent Dashboard, find the avatar section for the child and its switch labelled "Let my child choose their own look". Expected: off by default for a new
   child. Turn it on, reload, confirm it stayed on. Turn it off, reload, confirm it stayed off.
2. As the parent, choose an appearance for the child, reset it, and view it. Expected: always
   works, whatever the switch says.

Child session (switch ON):
3. Open the picker. Expected: large touch targets (about a finger-width or more), options readable,
   the preview shows and rotates or animates without blocking taps.
4. Choose an option, refresh the page, return. Expected: the choice stays.
5. A part the child has not unlocked is not offered at all (the server lists only published,
   unlocked parts; the API's `locked` flag is always false today). Expected: no locked or greyed-out
   option appears, and only offered options can be chosen.

Child session (switch OFF, set by the parent from another device if you can):
6. Expected: the child sees nothing at all, with no picker, no heading and no error. The server
   answers such a request with the text "Ask a grown-up to turn this on." but the child picker does
   not display it, so seeing no message is correct. Nothing about the child's avatar changes.
7. Expected everywhere: no text box, no upload, and no change to score, difficulty or movement.

## 5. G5: flag off

1. Stop both servers. Restart with `LAI_CAE_ENABLED` and `VITE_LAI_CAE_ENABLED` unset (the default).
2. Repeat §2 steps 1 to 5. Expected: every NPC and avatar looks and behaves as the QA baseline, with
   the legacy models, and the picker and CAE routes are absent.

## 6. Result table (fill in, one row per scenario and device)

| Id | Device and GPU | Head SHA | Result (pass, fail, not run) | Notes (realm, NPC, count at failure) |
|---|---|---|---|---|

Rules for the result: a "not run" is written as not run. A pass needs the whole expected line. The
owner alone records Owner QA acceptance; this table is evidence, not acceptance. No row may be filled
in from the SwiftShader numbers.

## 7. Evidence to attach

Screenshots of any fail, the console text, the `chrome://gpu` line and the device record. No child
names or identifiers in any of it: use the seeded local child profile only.
