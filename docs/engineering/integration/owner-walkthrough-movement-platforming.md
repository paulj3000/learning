# Owner walkthrough: movement, jumping, platforms and gameplay submissions (desktop and tablet)

Status: Draft for owner use (ENG-QA-02, LAI-16, 2026-12-07). Docs only. Not run, not owner-accepted, and it ratifies nothing.
Ticket: Trello ENG-QA-02 "Consolidated desktop and tablet walkthrough for movement, jumping, platforms and submissions (ADR ratification evidence) + ADR-076 ratification package".
Owner direction (2026-12-07, as given in the ticket): ADRs that depend on outstanding owner QA are not ratified automatically; ADR-076 is prepared for ratification review; ADR-049 stays pending live speech verification.

## 1. Baseline and rules for this document

- **Code baseline:** `5c53ef9a` (merge of PR #293). It is an ancestor of `origin/main` `aabbdaa0`
  at the time of writing. The five later `main` commits are LAI-NAV-04 destination routing
  (exits, Welcome Harbor); none of them touches the movement, platform, roller, checkpoint or
  submission files cited here. Before the walkthrough, note the SHA you actually run
  (`git rev-parse --short HEAD`).
- **Evidence rule:** everything below cites a file on `main` or a commit on `main`. Anything that
  could not be checked from the repository is marked **UNVERIFIED**. Trello records were not
  readable from this worktree, so every Trello-only fact is UNVERIFIED.
- **Nothing in this document is an owner acceptance.** Pass marks are for the owner to fill in.
- **Setup** is `docs/status/2026-12-01-owner-qa-main-setup.md`: a QA checkout of your own (never an
  agent worktree), `make migrate`, `load_content`, then `seed_treasure_rush` and
  `publish_treasure_rush`, `seed_crocodile_creek` and `publish_crocodile_creek`; `make runserver`
  and `make web`; open `http://localhost:5183`. The collision view in step D2 needs the Vite
  development server (`make web`); a production build never shows it
  (`react/src/features/island-map/three/runtime/collisionDebug.ts`).

### Accounts (roles only; no credentials in this document)

| Role | What it is | Used in |
|---|---|---|
| Parent (test) | A test parent account in the existing Cognito pool, signed in through the normal parent sign-in | E1, E2, H6 |
| Child, Sprout band | A child profile of that parent, band Sprout | A1, H1, H2 |
| Child, Pathfinder band | A child profile, band Pathfinder | most steps |
| Child, Explorer band | A child profile, band Explorer | A4, C-steps (optional), H3 |

Use synthetic names. No real child data. The routes below use `<childId>` for the child being played.

### Devices

| ID | Device | Input |
|---|---|---|
| **D** | Desktop browser (Chrome; Safari or Firefox if available), window 1280 x 720 | Keyboard and mouse. A gamepad is optional (A/Cross jumps) |
| **T** | Touch tablet, landscape, then portrait for step A6 | Touch: left-thumb drag moves, on-screen Jump button, on-screen buttons |

Run every step on **D** and on **T** unless the step says otherwise, and record both results.

### Realms and routes used

| Realm (3D Area) | Route | What it carries |
|---|---|---|
| Treasure Cove, Pirate's Leap course | `/island/<childId>/explore/treasure-rush-cove` | Static steps, barrels, logs, the STAND sinking barrel, the moving dock, the plate-woken lift, the bounce drum, stairs, 4 checkpoints and 3 water pools (`lai/apps/regions/pirates_leap_seed.py`) |
| Crocodile Creek | `/island/<childId>/explore/crocodile-creek` | Number stones (LAND), pad drums (BOUNCE), bell coconuts (BUMP), reed-walk answer posts (ACTION), the rolling-log lane `cc-log-roller-1`, 6 named checkpoints (`lai/apps/regions/crocodile_creek_layout.py`) |
| Storykeeper Castle | `/island/<childId>/explore/storykeeper-castle` | Walls, 2 m doorways and archways; Sprouts get flat markers, no jump steps |
| Pirate Builder Bay | `/island/<childId>/explore/pirate-builder-bay` | The broken bridge (a gate that must never be jumpable) |
| Parent profile | `/home/children/<childId>/edit` | The parent's platforming setting and "easiest allowed" choice (`ParentPlatformingSettings.tsx`) |

### How to record a step

For each step write `D: PASS | FAIL | N/A` and `T: PASS | FAIL | N/A`, plus a note for any FAIL
(page, viewport, what you did, what happened). A FAIL is recorded as a defect; do not loosen a
threshold without an owner decision (the rule in `docs/qa/LAI_JMP_06_PLATFORMING_ACCESSIBILITY_QA.md`).

## 2. The ADRs this walkthrough supports (checked against `docs/DECISIONS.md`)

Numbers and titles are copied from `docs/DECISIONS.md` at the baseline. The status is that file's
status line, summarised; it was not changed.

| ADR | Title in `docs/DECISIONS.md` | Status line (summary) |
|---|---|---|
| ADR-059 | Platforms are jumpable boxes in the shared controller's collider list, moved in place by one platform runtime; layout seed-authored, tuning staff-authored | Proposed (LAI-JMP-02 and LAI-JMP-04, 2026-11-14). Awaiting owner QA |
| ADR-060 | The player has a configurable cylindrical footprint, and gait follows the movement collisions allowed | Proposed (2026-11-15, owner QA defects 1 and 2). Awaiting owner QA |
| ADR-063 | Jumping is standard movement in the shared first-person controller; only authored low obstacles are jumpable | Proposed (LAI-JMP-01, 2026-11-13). Awaiting owner QA |
| ADR-076 | Gameplay-based learning submissions: only a deliberate commit builds a puzzle submission; graders unchanged; `commitMethod` is analytics metadata only | Proposed (LAI 06, TR2-06). Owner decision O-4 (2026-11-28) approved the direction |
| ADR-077 | Per-child platforming setting (Relaxed, Standard, Challenge), parent-owned and independent of age band and mastery | Proposed (LAI 06, TR2-06). Owner decision O-3 (2026-11-28) approved the direction |
| ADR-078 | Scripted telegraphed movers (rolling logs, barrels) on the engine bridge without a physics library: amends ADR-059's exclusion for kinematic, deterministic movers only (swings and vines stay excluded) | Proposed (LAI 04, ER-03). Owner decision O-6 (2026-11-28) approved the direction |

Wording notes found while checking (not corrected here; `DECISIONS.md` is out of scope):

- ADR-060 says it "Amends ADR-055 (collision)". ADR-055 is the movement branches' former number
  for jumping, which the owner renumbered to ADR-063 (ADR-063's own status line). The intended
  reference reads as ADR-063.
- ADR-059 decision 7 and `docs/PLATFORMING.md` say "rolling objects" are not implemented; ADR-078
  later amends that for kinematic rollers only. Read them together.
- ADR-072 decision 7 (Accepted) makes jumping an optional shared capability that keeps a non-jump
  route, safe recovery and no lost progress. Every accessibility check below applies that rule.

## 3. The walkthrough

Accessibility checks on every step, in addition to the step's own:

- **Non-jump route:** whatever the step needs for progress can also be done without jumping.
- **Reduced motion:** repeat the step with the operating system's reduced-motion setting on
  (or note N/A). Nothing needed for progress depends on motion.
- **Sound off:** every sound has a visual or text cue (Sound settings mute).
- No lives, timers, countdowns or "game over" appear anywhere.

### A. Shared movement and jumping

**A1. Walk, look and gait (Treasure Cove, Pathfinder; then Storykeeper Castle, Sprout).**
- Actions: D: move with WASD or arrows, look with the mouse, hold Shift to sprint, press V to
  switch view. T: drag with the left thumb a little (walk) and far (run); tap the View button.
- Expected: walking starts and stops promptly; running and sprinting change speed smoothly; the
  avatar's walk animation stops when the child stops, including when pushing into a wall
  (gait follows the distance actually covered, ADR-060 decision 3). The camera never shows
  through a wall.
- Pass: all of the above in both views. Fail: avatar walks on the spot against a wall, the
  camera clips a wall, or speed jumps abruptly.
- Accessibility: reduced motion turns off the sprint field-of-view widening and slows the camera
  lift (ADR-058 decision 6, ADR-060 decision 5). The Sprout castle walk needs no jump.
- ADRs: ADR-063 (decision 1, one controller), ADR-060.

**A2. Jump and land (Treasure Cove, Pathfinder).**
- Actions: D: Space (and gamepad A if available) on flat ground, from a walk and from a run. T: tap
  the on-screen Jump button with the right thumb while the left thumb moves.
- Expected: one press is one jump; holding Jump does not repeat; no double jump in the air;
  the child can steer in the air; landing is clean (no fall through). A firm landing makes a
  short sound; a small hop down a step is silent.
- Pass: all of the above. Fail: a held press repeats, a mid-air second jump, or a fall through
  any surface.
- Accessibility: T: the Jump button is large (at least 72 px on a tablet,
  `platforming-a11y.spec.ts`), on the right half, and covered by no other button. Reduced motion:
  jumping feels the same.
- ADRs: ADR-063.

**A3. Forgiving timing (Treasure Cove, Pirate's Leap section 1, Pathfinder).**
- Actions: walk off the edge of a low step and press Jump just after leaving it; press Jump just
  before landing from a hop.
- Expected: both jumps still happen (coyote time 120 ms and jump buffer 150 ms,
  `game/src/movement/jumpConfiguration.ts`).
- Pass: the late and early presses both jump. Fail: either is dropped.
- Accessibility: no timing is required for progress; the steps have a walking route.
- ADRs: ADR-063 (decision 1), ADR-077 (the windows are among what a setting may change).

**A4. Jump cut stays off in shipped realms (Treasure Cove and Crocodile Creek, Explorer).**
- Actions: tap Jump briefly, then hold it, ten times each.
- Expected: a short tap and a long hold reach the same height. The variable-height jump
  (`movement.jump.jumpCut`, TR2 ER-05, PR #143 `e0395ced`) is opt-in and off in every shipped
  location (`react/src/features/region-play/jumpCutOptIn.test.ts`).
- Pass: the same height. Fail: a tap gives a lower hop (that would mean a location enabled it
  without a decision).
- Note: **the jump cut itself cannot be felt on `main`**, because no realm enables it. Its
  behaviour has unit evidence only (`firstPersonController.jumpCut.test.ts`). Owner feel QA of
  the jump cut waits for a realm that opts in.
- ADRs: ADR-063 (decision 5, data-driven tuning).

**A5. Gates and solid colliders are never jumpable (Pirate Builder Bay and Storykeeper Castle, Explorer).**
- Actions: jump repeatedly at the broken bridge in Pirate Builder Bay, at locked doors and at the
  world's edge; sprint and jump at a castle wall and a raised solid fence.
- Expected: nothing is cleared; the child stops at each. Low authored obstacles (barrels in
  Treasure Cove) can be hopped onto.
- Pass: no gate, wall, boundary or solid fence is crossed by any jump. Fail: any crossing.
- Accessibility: N/A beyond the general checks.
- ADRs: ADR-063 (decisions 2 and 3).

**A6. Touch layout, portrait (tablet only, Crocodile Creek, Pathfinder).**
- Actions: rotate the tablet to portrait; open the Hint; jump with the hint open.
- Expected: no sideways overflow; the Jump button stays reachable and uncovered; the hint is
  readable and never over Jump.
- Pass/Fail: as expected / any overlap or unreachable Jump.
- Accessibility: this step is the tablet accessibility check.
- ADRs: ADR-063. (Device layout evidence; no ADR decision names it directly.)

### B. Platforms (Treasure Cove, Pirate's Leap; Pathfinder)

**B1. Static platforms.** Section 1 steps, section 2 barrels, section 3 logs.
- Actions: hop onto each, walk to the edges, walk off, bump the sides.
- Expected: the child stands on tops and is stopped at sides; walking off drops cleanly.
- Pass: as expected. Fail: sinking into a top, standing in mid-air past an edge, or passing
  through a side.
- Accessibility: every section has a walking route around it (seed docstring,
  `pirates_leap_seed.py` lines 12 to 21). Walk each one once.
- ADRs: ADR-059 (decision 1), ADR-060 (decision 2, feet first: tops never grow).

**B2. Moving platform: the Moving Dock (section 4).**
- Actions: step on (no jump; its top is 0.2 m) while it waits; ride across; jump while it moves;
  stand in its path while it returns.
- Expected: it waits 3 s at each bank; the rider is carried without sliding; a jump off keeps
  the dock's speed; it never moves into the child (it waits instead); a destination ring shows
  where it goes.
- Pass: as expected. Fail: pushed through anything, trapped, squashed, or left behind on a ride.
- Accessibility: reduced motion slows platforms to 60% (`docs/PLATFORMING.md`, limits).
- ADRs: ADR-059 (decisions 2 to 4).

**B3. Plate-woken lift (section 5).**
- Actions: step on the gold plate; ride the lift up 3 m; stay on it at the top, then ride down.
- Expected: the plate latches and the lift wakes; the rider is never squeezed into the ledge
  above. Sound on: activate, move and stop cues.
- Pass/Fail: as expected / any squeeze, or a lift that never wakes.
- Accessibility: the ledge also has stone stairs (owner decision 2026-11-19, GE-071), so neither
  the lift nor the drum is needed. Walk up the stairs once.
- ADRs: ADR-059 (decisions 3 and 5).

**B4. Vanishing platform, STAND mode (section 3, `leap-sinking-barrel`, optional).**
- Actions: stand on it and wait; step off and back on while it is gone and while it returns.
- Expected: after 3 s standing it blinks for 1 s, then sinks for 2.5 s and returns. While gone it
  has no collision (no invisible floor). It never reappears inside the child. Falling into the
  pool only returns the child to a checkpoint (step G1).
- Pass/Fail: as expected / an invisible floor, a reappearance inside the child, or no warning.
- Accessibility: reduced motion: the blink becomes a steady dim (`docs/PLATFORMING.md`). The
  barrel is optional.
- ADRs: ADR-059 (decisions 3 and 6).

**B5. Bounce drum (section 6, `leap-bounce-drum`, optional).**
- Actions: jump onto the drum; also walk onto it.
- Expected: a bounce of about 3.8 m with air control toward the crow's nest; sound on: a bounce
  cue.
- Pass/Fail: as expected / no bounce, or a bounce that lands the child inside the ledge.
- Accessibility: the stairs reach the same place.
- ADRs: ADR-059.

**B6. Staff tuning reaches the game (Django Admin, staff account; then play as Pathfinder).**
Desktop only.
- Actions: Regions > 3D Areas > Treasure Cove > Edit content; in `platformTuning` set
  `leap-moving-dock` speed to 1.0, publish; reload play. Try an invalid value (for example speed
  10) and publish.
- Expected: the new speed shows on the next visit; the invalid value is refused at publish.
- Pass/Fail: as expected / the change is ignored, or invalid tuning publishes.
- Accessibility: N/A.
- ADRs: ADR-059 (decision 7). Staff account role: a content publisher; UNVERIFIED which seeded
  group the owner's local staff account holds.

### C. Rolling movers (Crocodile Creek, the Log Ravine; Pathfinder, then Explorer)

**C1. Telegraph before every roll.**
- Actions: walk to the rolling-log lane on the ravine floor and watch three cycles.
- Expected: before every roll a warning shows for at least 1.5 s; no countdown number is shown;
  the log rolls down the lane, then disappears for its rest.
- Pass/Fail: every roll warned / any roll without a warning.
- Accessibility: reduced motion: the warning is steady, not flashing. Reduced motion does **not**
  slow rollers (by design, ADR-078 Consequences).
- ADRs: ADR-078 (decisions 1 to 3).

**C2. Contact is a gentle recovery, never a punishment.**
- Actions: stand in the lane while a log rolls; then jump over a log.
- Expected: a touch returns the child to the latest checkpoint reached (the roller names
  `cc-cp-ravine`, "the ravine floor", as its own fallback), with a kind message and no push,
  damage or lost progress. A jump that clears the log is not a touch.
- Pass/Fail: as expected / any push, loss, failure sound or a touch registered over a clean jump.
- Accessibility: the lane is `OPTIONAL` (`crocodile_creek_layout.py`, `rollers()`); the creek's
  required path does not need it.
- ADRs: ADR-078 (decision 4), ADR-076 (a recovery is never a wrong answer).
- Note: the layout docstring still says a touch returns the child "to Snappy's Rock"; the code
  names `cc-cp-ravine` (v7). Record which one you see.

**C3. Relaxed and the logs.**
- Actions: set the child to Relaxed (step E1) and revisit the ravine.
- Expected on `main`: the logs still roll. The engine can switch a roller off per setting
  (PR #223 `b3e178f9`), but the creek's `platformingBySetting` is still empty
  (`crocodile_creek_layout.py`, comment above `"platformingBySetting": {}`). Logs off for Relaxed
  is open content work.
- Pass: the logs behave the same under every setting (that is the current design state). Record
  it as a known gap, not a defect.
- ADRs: ADR-078 (decision 6), ADR-077.

### D. Collision footprints

**D1. Stopping distance at walls and props (Storykeeper Castle, Pathfinder; both views).**
- Actions: walk straight into a castle wall, a corner and a solid prop; walk through every
  doorway and archway; strafe along a wall.
- Expected: the child stops about 0.37 m from walls and solid props (radius 0.35 m plus skin
  0.02 m, ADR-060 decision 1); the visible body never enters a wall; every doorway (2 m) is
  passable; sliding along a wall is smooth with no flicker.
- Pass/Fail: as expected / the body half inside a wall, a doorway that blocks, or contact jitter.
- Accessibility: the same footprint in first and third person.
- ADRs: ADR-060, ADR-063.

**D2. Collision view (desktop only, development build).**
- Actions: open the castle with `?collisionDebug=1` on the play URL.
- Expected: the footprint circle, both positions and nearby colliders are drawn; the circle stays
  out of every wall box.
- Pass/Fail: as expected / the overlay is missing on `make web`, or the circle overlaps a wall.
- ADRs: ADR-060.

**D3. Standing on tops is by the feet (Treasure Cove barrels, Pirate's Leap logs).**
- Actions: walk so that only the body's edge overlaps a barrel; jump next to a barrel.
- Expected: the child is not lifted onto a barrel by the body's edge alone; barrels and platforms
  are not taller than they look.
- Pass/Fail: as expected / the child "climbs" a barrel by brushing it.
- ADRs: ADR-060 (decision 2), ADR-059.

### E. The platforming setting ("How tricky?")

**E1. The parent's control (Parent; desktop and tablet).**
- Actions: open `/home/children/<childId>/edit`; set the platforming setting to Relaxed, then
  Standard, then Challenge; set "easiest allowed" to each value; try to make the easiest harder
  than the setting.
- Expected: two labelled radio groups beside Sound; every change saves; lowering the setting
  pulls the easiest down; choosing the same level turns the child's choice off; the copy says
  the setting never changes learning, answer checking or earned progress. A new child starts on
  Standard whatever the band.
- Pass/Fail: as expected / a save fails, an impossible range is accepted, or the default follows
  the band.
- Accessibility: keyboard-operable radio groups with legends; readable on the tablet.
- ADRs: ADR-077 (decisions 1, 3 and 5).
- Note: `docs/status/2026-12-05-tr2-187-parent-platforming-control.md` records this as "NOT
  merged". The component is rendered by `ChildProfileEdit` on the baseline, so the status file
  is stale; **UNVERIFIED** which PR merged it.

**E2. The child cannot change the stored setting.** Desktop only, optional.
- Actions: as the child (child session), no parent screen offers the setting.
- Expected: no child-facing screen saves the setting. The API refusals (401 for the game
  runtime and a child session, 404 for another family) are automated evidence only
  (`test_gameplay_settings.py`); the owner does not need to call the API.
- ADRs: ADR-077 (decision 3).

**E3. The in-game "How tricky?" choice (Crocodile Creek, Pathfinder).**
- Actions: with the parent setting Standard and easiest allowed Relaxed, open the creek. Look for
  the "How tricky?" group (Gentle, Usual, Tricky). Pick Gentle; continue playing; leave and come
  back.
- Expected: only settings from the easiest allowed up to the parent's setting are offered; the
  played one is pressed; a pick rebuilds the scene and returns the child to the latest checkpoint
  of this visit, never further back; the pick is not saved (a new visit starts on the parent's
  setting); the group hides while an interaction or panel is open.
- Pass/Fail: as expected / a harder-than-parent choice is offered, the pick persists, or the
  child is sent back further.
- **UNVERIFIED:** whether the group appears in the creek on `main`. It shows only where the
  manifest authors `platformingBySetting` (`ThreeLocationWorldView.tsx` around line 629). The
  creek authors an empty object, which is truthy if the manifest keeps it. If the group does not
  appear, record "control not shown" rather than FAIL and note the SHA.
- ADRs: ADR-077 (decision 5).

**E4. The setting changes motor forgiveness only (Crocodile Creek, Pathfinder).**
- Actions: under Relaxed, then Challenge, land on a number stone and step off quickly.
- Expected: the stone counts after about 0.8 s standing under Relaxed and about 0.4 s under
  Challenge (Standard 0.5 s, `crocodile_creek_layout.py` comment); a passing hop is not an
  answer. The questions are the same under every setting.
- Pass/Fail: as expected / the questions change with the setting.
- ADRs: ADR-077 (decisions 4 and 6), ADR-076 (decision 1, `LAND` dwell).

### F. Gameplay submissions (Crocodile Creek)

**F1. LAND: answer by landing on number stones (Sprout, then Pathfinder).**
- Actions: Sprout: land on stones in the asked order (three targets). Pathfinder: the same with
  more stones. Then do it in a wrong order once.
- Expected: each landed stone lights; the last one sends the answer; no quiz panel is needed. A
  wrong order clears with a kind line, costs nothing, and the hint is offered when due. Decoy
  stones do nothing.
- Pass/Fail: as expected / a wrong answer with shaming copy, any loss, or a decoy that counts.
- Accessibility: the reed-walk posts beside each stone answer with the action button and no jump
  (step F4).
- ADRs: ADR-076 (decisions 1, 3 and 5), ADR-077.

**F2. BOUNCE: answer by bouncing on a pad drum (Pathfinder).**
- Actions: jump onto the pad drum for the chosen answer; walk past the drums.
- Expected: a bounce chooses that pad (the same choice as the action button on it); walking
  never reaches a drum top, so it never answers.
- Pass/Fail: as expected / a walk-by answers.
- ADRs: ADR-076 (decision 1).

**F3. BUMP: answer by bumping a bell coconut from below (Explorer).**
- Actions: jump up into the bell coconut for the chosen answer; brush one from the side in mid-air.
- Expected: a bump from below commits; a side brush or a carried arrival does not.
- Pass/Fail: as expected / a brush or landing answers.
- ADRs: ADR-076 (decision 1).

**F4. ACTION: the same answers with no jump (any band).**
- Actions: answer each challenge with the action button only (E or Enter on desktop; the
  on-screen action button on the tablet), using the reed-walk posts and the pads' and bells'
  action targets.
- Expected: every challenge can be finished without jumping, and earns exactly what the jump
  route earns.
- Pass/Fail: as expected / a challenge needs a jump.
- Accessibility: this step is the non-jump route for every submission.
- ADRs: ADR-076 (decision 1, `ACTION` for every target), ADR-072 decision 7.

**F5. Movement is never an answer (Pathfinder).**
- Actions: while a sequence is half done, fall into the water, get bumped by a log, and step off
  a stone early.
- Expected: no wrong answer, no hint counted, no supported result; already lit stones stay lit
  after the recovery; nothing is graded until a full sequence is committed.
- Pass/Fail: as expected / any fall or recovery shows as a mistake or clears progress.
- ADRs: ADR-076 (decision 2).

**F6. CARRY and PRESS.** Not owner-testable on `main`.
- No region on the baseline authors a `CARRY` or `PRESS` target (search of `lai/apps/regions`
  for those values found none). Their evidence is automated only (the commit-method parameters
  in `test_gameplay_submissions.py` and `test_crocodile_creek_learning.py`).
- ADRs: ADR-076.

### G. Checkpoint recovery

**G1. Water recovery (Treasure Cove, Pirate's Leap, Pathfinder).**
- Actions: fall deliberately into each pool (barrels, logs, dock).
- Expected: the child returns to the latest checkpoint reached with a toast such as "Splash! Back
  to ... Have another go!"; a gentle "back you go" sound, never a failure buzz; collected items,
  quest progress and rewards are unchanged.
- Pass/Fail: as expected / a respawn on a moving or vanishing platform, any loss, or a fail sound.
- Accessibility: no lives, no game over.
- ADRs: ADR-059 (decision 6), ADR-063 (safe recovery, decision 1).

**G2. Checkpoint flags (Pirate's Leap and Crocodile Creek).**
- Actions: walk into each checkpoint; read its message; fall after reaching a later one.
- Expected: "Safe spot: <name>. If you slip, you will come back here."; recovery uses the latest
  one reached this visit; checkpoints are at ground level and never on a moving, spinning,
  vanishing or bouncing platform.
- Pass/Fail: as expected / recovery to an earlier checkpoint than reached, or onto a platform.
- ADRs: ADR-059 (decision 6).

**G3. Progress survives leaving (Crocodile Creek, Pathfinder).**
- Actions: light two stones, leave by "Go back to Treasure Cove", return.
- Expected: every completed step is kept; the back link never asks for arithmetic.
- Pass/Fail: as expected / any loss or a gated exit.
- ADRs: ADR-076 (decision 2), ADR-059 (decision 6).

### H. Cross-cutting

**H1. Sprouts never need a jump (Storykeeper Castle and Crocodile Creek, Sprout).** Finish one
castle learning step and one creek challenge with no jump. ADRs: ADR-063, ADR-076, ADR-072 d7.

**H2. Reduced motion pass (Sprout, D and T).** Repeat A2, B2, B4 and C1 with reduced motion on.
Expected as written in those steps. ADRs: ADR-059, ADR-078, ADR-060.

**H3. Identical play under Relaxed and Challenge records identically (Explorer; parent dashboard).**
Play the same creek challenge correctly under each setting (two visits), then compare the parent
dashboard. Expected: the same practised skills and successes. ADRs: ADR-077 (decision 6),
ADR-076 (decision 4).

**H4. Answers by jump and by button record identically (Pathfinder; parent dashboard).** Solve one
challenge by landing and its replay variant by the action button. Expected: the same kind of
record; the commit method is never shown to the child or the parent. ADRs: ADR-076 (decision 4).

**H5. Sound off.** Repeat A2, B3 and G1 muted. Expected: every event has a visual or text cue.
ADRs: ADR-059 (decision 8).

**H6. Sign-off.** Owner name, date, `main` SHA, devices, and per-step D/T results.

## 4. ADR to walkthrough steps to automated tests

Paths are relative to the repository root and exist on the baseline. Python runs from `lai/`
(`python -m pytest -q apps/...`); Vitest runs from `react/` or `game/` with the path after that
prefix. This document did not run them (see section 7).

| ADR | Walkthrough steps | Automated tests (paths) |
|---|---|---|
| ADR-063 jumping | A1 to A6, B1, D1, G1, H1 | `game/src/movement/firstPersonController.jump.test.ts`, `game/src/movement/firstPersonController.jumpOverride.test.ts`, `game/src/movement/firstPersonController.jumpCut.test.ts`, `game/src/movement/jumpConfiguration.test.ts`, `game/src/movement/movementSystem.test.ts`, `game/src/movement/clearance.test.ts`, `game/src/movement/firstPersonController.clearance.test.ts`, `react/src/features/island-map/three/runtime/jumpIntegration.engine.test.ts`, `react/src/features/island-map/three/runtime/validateMovement.test.ts`, `react/src/features/region-play/jumpCutOptIn.test.ts`, `react/src/features/island-map/three/extensions/regionPlay/ui/touchJumpLayout.test.ts`, `react/src/features/island-map/three/runtime/manifests/castleMovementAudit.engine.test.ts`, `react/e2e/acceptance/platforming-a11y.spec.ts` (browser, not yet run per its status file) |
| ADR-059 platforms | B1 to B6, D3, G1 to G3, H2, H5 | `react/src/features/island-map/three/platforms/platformEngineMotion.test.ts`, `react/src/features/island-map/three/platforms/platformSystem.test.ts`, `react/src/features/island-map/three/runtime/platforms.engine.test.ts`, `react/src/features/game-engine/bridge/engineBridgePlatformParity.test.ts`, `game/src/components/platformsHazards.test.ts`, `game/src/components/platformsMotionSounds.test.ts`, `game/src/stabilization/platformCarrySync.test.ts`, `game/src/stabilization/checkpointState.test.ts`, `react/src/features/island-map/three/runtime/bridgeCheckpoints.test.ts`, `react/src/features/island-map/three/runtime/bridgeFallRecovery.engine.test.ts`, `game/src/components/waterRecovery.test.ts`, `game/src/engine/waterRecovery.engine.test.ts`, `lai/apps/regions/tests/test_platforming.py`, `lai/apps/regions/tests/test_treasure_cove_layout.py` |
| ADR-060 footprint | A1, B1, D1 to D3, H2 | `game/src/movement/playerFootprint.test.ts`, `react/src/features/island-map/three/runtime/playerFootprint.engine.test.ts`, `react/src/features/island-map/three/runtime/collisionDebug.test.ts`, `react/src/features/island-map/three/runtime/collisionProfiles.engine.test.ts`, `lai/apps/assets/tests/test_collision_profiles.py` |
| ADR-078 rollers | C1 to C3, H2 | `game/src/components/rollers.test.ts`, `game/src/engine/rollers.engine.test.ts`, `react/src/features/island-map/three/runtime/platformingSetting.engine.test.ts` (roller switched off by a setting), `lai/apps/regions/tests/test_crocodile_creek_layout.py` (the creek's roller lane) |
| ADR-077 platforming setting | A3, C3, E1 to E4, F1, H3 | `lai/apps/game_sessions/tests/test_gameplay_settings.py` (incl. `test_only_the_settings_api_and_the_bootstrap_read_the_setting`, `test_identical_play_under_relaxed_and_challenge_records_identically`), `lai/apps/regions/tests/test_crocodile_creek_learning.py` (`test_the_platforming_setting_never_changes_the_puzzles_served`, `test_an_easier_platforming_setting_earns_exactly_the_same`), `react/src/features/island-map/three/runtime/platformingSetting.engine.test.ts`, `react/src/features/island-map/three/PlatformingChoiceControl.test.tsx`, `react/src/features/child-profile/ParentPlatformingSettings.test.tsx` |
| ADR-076 gameplay submissions | C2, E4, F1 to F6, G3, H1, H3, H4 | `lai/apps/game_sessions/tests/test_gameplay_submissions.py` (incl. `test_only_the_graded_paths_write_skill_evidence`, `test_a_partial_sequence_is_never_graded`, `test_falls_and_recoveries_are_not_gameplay_events`), `lai/apps/regions/tests/test_crocodile_creek_learning.py` (`test_every_commit_method_earns_exactly_what_the_action_button_earns`, `test_a_wrong_order_by_landing_is_graded_exactly_as_a_wrong_order_by_the_panel`), `game/src/components/targetCommits.test.ts`, `game/src/engine/targetCommits.engine.test.ts`, `react/src/features/region-play/gameplayCommits.test.ts`, `react/src/features/island-map/three/extensions/regionPlay/AreaPuzzleLayerLanding.test.tsx`, `react/src/features/island-map/three/extensions/regionPlay/AreaPuzzleLayer.test.tsx` |

## 5. ADR-076 ratification review package

**This is a review package, not a ratification.** `docs/DECISIONS.md` is unchanged, and ADR-076
stays Proposed until the owner decides.

### 5.1 What ADR-076 decides (summary of `docs/DECISIONS.md`)

Only a deliberate commit (`LAND`, `BOUNCE`, `BUMP`, `CARRY`, `PRESS`, `ACTION`) builds a puzzle
submission; falls, recoveries, respawns, carried arrivals and early step-offs never reach a
grader; puzzle kinds, schemas and graders are unchanged and a partial sequence is a 400, never a
wrong answer; `commitMethod` is stored on `PuzzleAttempt.commit_method` for analytics only and
read by nothing that grades or rewards; support levels are unchanged.

### 5.2 Recorded JMP-05 evidence

Source: `docs/status/2026-12-05-lai-jmp-05-education-platforming.md` (LAI-12), merged to `main`
by PR #282.

| Item | As recorded | Verified here |
|---|---|---|
| Card | Trello #113, LAI-JMP-05 "Education-Driven Platforming Challenges"; fulfilled by the TR2-06 gameplay submission contract (Trello/GitHub #135) per `docs/TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md` section 4 | File contents: yes. Trello card state: UNVERIFIED |
| ADR number reserved | PR #142, merge `1253a571` (2026-11-28) | Yes (git) |
| Owner direction | Decision O-4 (2026-11-28), recorded on PR #138 (merge `8325d52b`, 2026-11-28) | Merge: yes. The O-4 comment text on PR #138: UNVERIFIED (GitHub not read) |
| Engine commits | PR #144 (ER-01 target commits), merge `a20cdfd8`; commit `936b1422` | Yes (git) |
| Server contract | PR #145 (TR2-06 gameplay submissions), merge `039b5537`; commit `5d37fc4e` (`commitMethod`, migration `game_sessions 0009`) | Yes (git) |
| Creek content | Creek slice PR #147, merge `0f54ae49`; stone landing `7efb36d6`, `c1a5ee24`; pads and bells in later Creek versions | Merges: yes. Individual content SHAs taken from the status file |
| Learning matrices | PR #199, merge `ab8d28d4` (2026-12-04) | Yes (git) |
| Reconciliation record | PR #282, merge `98cfa81a` (2026-12-06) | Yes (git) |
| Tests recorded | pytest: `test_gameplay_submissions.py`, `test_crocodile_creek_learning.py`, `test_crocodile_creek_content.py`, `test_treasure_cove_stages.py`, `test_realm_entry.py`: 126 passed. Vitest (react): 5 files, 66 passed. Vitest (game): `targetCommits.test.ts`, `registration.test.ts`: 25 passed. Run on worktree `21569647`, not on `main` | Counts are as recorded; not re-run here |
| Owner acceptance | **Not recorded on `main`.** The status file says "Not merged. Not owner-accepted." (2026-12-05). The ticket calls the evidence "accepted"; any owner acceptance date lives only in Trello | **UNVERIFIED.** The owner should state the acceptance date, or treat this as open condition 1 |

### 5.3 Open conditions

1. **Owner acceptance of JMP-05 (Trello #113).** No acceptance date is recorded on `main`. Either
   the owner confirms the Trello-recorded date, or steps F1 to F5, G3, H3 and H4 of this
   walkthrough serve as that acceptance.
2. **Re-run on current `main`.** The recorded counts come from worktree `21569647`. LAI 05 (or an
   authorized environment) re-runs the ADR-076 row of section 4 on the SHA being ratified.
3. **Owner playthrough** of steps F1 to F5 on desktop and tablet (also the open item in
   `docs/status/LAI18_OWNER_QA_CHECKLIST.md`, "accept or amend ADR-076 and ADR-077").
4. **Not blocking, noted for the record:** `CARRY` and `PRESS` have server and engine evidence but
   no shipped content (step F6). The ADR's Consequences already leave an engine-event
   `commitMethod` field as separate, additive LAI 04 work. Spelling and colour-as-answer content
   (JMP-05 Remaining 1 and 2) are content gaps, not ADR-076 conditions.
5. **Amendment note in the ADR (suggested, not applied):** ADR-073 and ADR-080 record an open
   defect FPV-D10, "Area puzzle solves record no skill evidence". ADR-076 and the creek tests
   (`test_a_correct_creek_answer_records_its_variants_objective`) suggest it is resolved for the
   creek; whether FPV-D10 is closed is **UNVERIFIED**. The owner may want that confirmed first.

### 5.4 Proposed ratification wording (for the owner to approve, amend or decline)

To be placed by the owner (or an agent the owner directs) as ADR-076's status line. Not applied.

> Status: **Accepted (owner, <YYYY-MM-DD>)** (LAI 06, TR2-06, GitHub #135, Trello #292; proposed
> 2026-11-28, direction approved by owner decision O-4). Accepted on the evidence of LAI-JMP-05
> (Trello #113; reconciliation `docs/status/2026-12-05-lai-jmp-05-education-platforming.md`,
> PR #282, `98cfa81a`), the gameplay submission contract (PR #145, `039b5537`) and target commits
> (PR #144, `a20cdfd8`), with the tests re-run on `main` `<sha>` and the owner walkthrough
> `docs/engineering/integration/owner-walkthrough-movement-platforming.md` steps F1 to F5, G3, H3
> and H4 passed on desktop and tablet on <YYYY-MM-DD>. `CARRY` and `PRESS` are accepted as
> contract; no shipped content uses them yet.

Decline wording, if preferred:

> Status: Proposed. Owner review <YYYY-MM-DD>: not ratified; <reason or condition>.

### 5.5 What ratifying ADR-076 does not do

- It does not ratify ADR-059, ADR-060, ADR-063, ADR-077 or ADR-078. Each stays Proposed and
  awaits its own owner QA (this walkthrough).
- **ADR-049 stays pending live speech verification** (owner direction, 2026-12-07). Nothing in this
  walkthrough tests speech, and nothing here changes ADR-049.

## 6. Unverified items (summary)

1. Trello state of #113, #135, #292 and the JMP-05 owner acceptance date (section 5.2).
2. The text of owner decisions O-3, O-4 and O-6 on PR #138 (only the merge is checked).
3. Whether the "How tricky?" control appears in Crocodile Creek on `main` (step E3).
4. Which PR merged the parent platforming control; its status file still says not merged (step E1).
5. Whether a roller touch returns to "the ravine floor" or "Snappy's rock" (step C2).
6. Whether FPV-D10 is closed (section 5.3, item 5).
7. The staff group needed for step B6.
8. Every test count in section 5.2 is as recorded, not re-run.

## 7. What this document did not do

No code, test, `DECISIONS.md`, Trello or GitHub change. No test run (docs only). No browser,
device, AWS or deployment. No ratification and no owner acceptance.
