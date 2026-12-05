# Treasure Rush 2.0: Crocodile Creek owner playtest checklist

- **Status:** Ready for the owner's playtest on `main`. The Crocodile Creek slice (layout v7) has been on `main` since 2026-12-04 (#223 `b3e178f9`; developer re-check on `main` `28cdb49a` on 2026-12-05, section "Developer evidence on `main`"). Every box starts unticked; only the owner ticks a box, and no box is ticked from unit tests or browser runs. Items marked **Not on `main`** cannot be played yet; skip them and note it.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-05 (LAI 01, against `main` `28cdb49a`)
- **Related ADRs:** ADR-053, ADR-059, ADR-063
- **Related tickets:** GitHub #136 (slice), #133 (epic), #197 (doubloon counter), #128; Trello #288 (TR2-02), #295 (TR2-09), #361, #362
- **Canonical sources:** [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md); [TREASURE_RUSH_PLAYTEST_CHECKLIST.md](TREASURE_RUSH_PLAYTEST_CHECKLIST.md) (the current cove, unchanged)

Record for each run: the candidate SHA, browser, device, viewport, input (keyboard, touch,
gamepad), child band and platforming setting.

## Setup

From a checkout of `main`, with the local PostgreSQL running (`make up`), after the README's local
setup (`load_content`, `seed_treasure_rush`, `publish_treasure_rush`, `seed_npc_pip --publish`):

```sh
make migrate
cd lai
../.venv/bin/python manage.py seed_crocodile_creek     # create-only; upgrades an older layout to v7
../.venv/bin/python manage.py publish_crocodile_creek  # development only
cd ..
make runserver   # Django on DJANGO_DEV_PORT
make web         # React on http://localhost:5183
```

Seeding is create-only. After a content change such as PR #250 (more puzzle variants) or #251
(copy), rerunning the seed and publish commands does not update puzzles that already exist. Play
on a fresh local database (recreate it, then run the commands above), or publish the new bodies in
Django Admin.

Sign in as a local test parent with three children (Sprouts, Pathfinders, Explorers). Open the
Realm Explorer, then Treasure Rush, then go to `/island/<childId>/explore/crocodile-creek`: there is
no portal from the cove yet (C8).

What to expect on `main`:
- Stand-in shapes wherever a model is not published (Snappy, the gate curtain, the number post,
  the nest gem). The waterfall is a translucent plane.
- **No sound:** the Creek's cues and ambience are wired but silent until the TR2-07 sounds are
  published to shared storage (owner decision).
- There is no in-app choice of Relaxed or Challenge (GitHub #187), so the course plays on Standard
  unless the setting is changed in Django Admin.

## A. First impressions (play before reading the design)

- [ ] **A1.** Play the course once as a new Pathfinder on Standard, without hints. Time it
  roughly. **Expected:** 5 to 10 minutes.
- [ ] **A2.** Write one sentence: did it feel like a video game first, or like a lesson?
- [ ] **A3.** Which section was the most fun, and which the weakest?
- [ ] **A4.** Did you want to go back for the doubloons or the secret you missed?

## B. Movement and game feel

- [ ] **B1.** Running starts and stops crisply; turning feels responsive.
- [ ] **B2.** A tap of Jump gives a short hop and a hold gives a full jump (if ER-05 is in).
  Known: a running jump from the bank can overshoot the 1.2 m stones (standing jumps land); LAI 04
  tuning after the gate.
- [ ] **B3.** Jumping just after running off an edge still works (coyote time); pressing Jump just
  before landing still jumps (buffer).
- [ ] **B4.** Bounce pads B1 to B3 launch predictably; landing spots are readable.
- [ ] **B5.** The rafts carry you smoothly; stepping off is easy.
- [ ] **B6.** The camera keeps the next platform in view on the canopy route without you fighting it.
- [ ] **B7.** Breaking a crate by jumping on it, and by the action button, both work and feel good.

## C. Sections

- [ ] **C1. Trailhead.** The doubloon arc over the log shows where to jump; crate C1 breaks by a
  stomp or the action button. **Not on `main`:** Pip at the trailhead (a stationary placement is
  drafted; it needs an NPC release). Pip never follows the player.
- [ ] **C2. Shallows.** Landing on the numbered stones in the sign's order lights them one by one.
  The right order makes Snappy roll over into a bridge.
- [ ] **C3. Ravine.** A log's warning comes well before it rolls; the alcoves are safe; a log
  touch puts you back at Snappy's Rock with a kind message. The lane is optional. The creak is
  silent until sounds are published.
- [ ] **C4. Canopy.** The Bouncing Coconut makes jumps higher only in the canopy; there is no
  countdown; the high nest is reachable with it (its gem is a stand-in until LAI 07's model).
- [ ] **C5. Pattern pads.** Bouncing on the pad that continues the pattern launches you to the
  Waterfall Ledge and opens the gate.
- [ ] **C6. Secret.** Breaking the cracked crates in the ravine wall opens a tunnel to the secret
  cavern.
- [ ] **C7. Grotto.** Jumping up under the bells rings them; the right order parts the waterfall;
  the chest rises on the geyser; opening it feels like a reward.
- [ ] **C8. Back.** "Go back to Treasure Cove" opens the cove. **Not on `main`:** the portal at
  the cove's creek ford (cove layout v11, an owner decision) and Pip's celebration at the
  trailhead.

## D. Learning without interruption

- [ ] **D1.** No question box ever stops play; every learning choice is made by landing, bouncing,
  ringing or the action button.
- [ ] **D2.** A wrong stone order, pad or bell order costs nothing, says something kind, and offers
  a hint after two tries.
- [ ] **D3.** **Fall into the creek mid-sequence.** You come back to the bank; the stones you had
  already lit stay lit; nothing is marked wrong.
- [ ] **D4.** Brushing a stone in mid-air, or arriving on one by raft, does not add it.
- [ ] **D5.** Sprouts: picture-led prompts (dots, fish, stars); Explorers: add 3, count back by 5,
  times-table patterns. The course is the same for all.
- [ ] **D6.** After the run, the parent dashboard shows the skills practised, by skill, and nothing
  about falls.

## E. Routes and accessibility

- [ ] **E1.** **No jumping at all.** Finish the course using the reed walk posts, the alcove path,
  the lift beside the pads and the stump "Ring" buttons. **Expected:** every required step can be
  done, and the chest opens.
- [ ] **E2.** Keyboard only (no mouse).
- [ ] **E3.** Touch on a tablet: the Jump and action buttons never cover the backpack, hint or exit.
- [ ] **E4.** Gamepad.
- [ ] **E5.** Reduced motion on: no camera dips, gentler platforms, still celebration.
- [ ] **E6.** Audio muted: the log warning is still visible.
- [ ] **E7.** Relaxed, Standard and Challenge each change the jumps but not the learning.
  **Partly on `main`:** set in Django Admin only (no app UI, GitHub #187); Relaxed does not yet
  rest the rolling logs.
- [ ] **E8.** Sprouts with tap-to-move (if PR #129 is merged): the walking route works.

## F. Safety and calm design

- [ ] **F1.** No timer on any required step; the power-up shows no countdown.
- [ ] **F2.** No lives, no game-over screen, nothing earned is ever lost.
- [ ] **F3.** Snappy is friendly and never frightening; nothing chases you.
- [ ] **F4.** Pip never follows you (Pip is not in the Creek on `main`; check Treasure Cove).
- [ ] **F5.** No coins to spend, no random rewards, no leaderboard, no streak message.

## G. Collectibles, replay and saves

- [ ] **G1.** Doubloons show as "found N of 20" for the course and are never spent.
  Where all 20 are: Trailhead 6 (4 in the arc over the first log, 1 on the bounce ledge, 1 by
  the logs); the raft islet in the Shallows 4; the canopy trail 5; round the
  grotto 5 (one is up on a ledge). **Expected:** the count
  reaches 20 of 20 and each coin is collected once.
- [ ] **G2.** Leave mid-course and return: doubloons found stay found; solved interactions stay
  solved.
- [ ] **G3.** Replay the course: interactions can be practised with new numbers; nothing is granted
  twice.
- [ ] **G4.** A child with existing Treasure Cove progress still has every chest, keepsake and
  quest step; the cove's current stages still work.

## I. HUD and overlays

- [ ] **I1.** The doubloon counter never covers or blocks the camera button,
  and a tap on the counter does nothing: it is not a button and taps pass through it (GitHub #197;
  guarded on `main` by unit tests, including the CSS guard from PR #244).
- [ ] **I2.** Zone messages, hints, toasts and the puzzle panel never cover the platform you are
  about to jump to, and none of them takes input away from movement while it shows.
- [ ] **I3.** Leaving the course from the backpack or exit and coming back leaves no overlay stuck
  on screen.

## H. Recording results

| Item | Result |
|---|---|
| Candidate SHA | |
| Browser and devices | |
| Bands and settings played | |
| Defects (issue numbers) | |
| Felt like a game first? | |
| Owner acceptance of the slice | Not given until the owner writes it here |

## Owner acceptance items (Wave 2 brief, Priority 0) and where they are checked

| Owner item | Checklist rows |
|---|---|
| 1. Latest merged implementation | Setup (play on the candidate SHA), H |
| 2. Traversal, stones, water recovery, gates, crates, logs, coconut, hidden cavern, collectibles | B1 to B7, C1 to C7, D3 |
| 3. All 20 doubloons | G1 |
| 4. Counter does not block the camera button or take input | I1 |
| 5. Learning objectives and puzzle completion | C2, C5, C7, D1, D2, D5, D6 |
| 6. Progress persists; replay | G2, G3, G4 |
| 7. Returning to Treasure Cove | C8 |
| 8. Age-appropriate instructions | D5, E8 (and PR #251, child copy, once merged) |
| 9. Pip stays put, never follows | C1, F4 |
| 10. Overlays never obstruct play | E3, I2, I3 |
| 11. Checklist against the latest `main` | this file, header |

## Developer evidence on `main`

This is developer evidence only. It ticks no box above and is not owner acceptance.

- **2026-12-05, `main` `28cdb49a`** (after #244, #245 and #247 merged; #247 adds the Creek's
  presentation cues, still silent until the sounds are published):
  - Vitest: `region-play` and the `regionPlay` companion: 850 passed.
  - Django on PostgreSQL 18: Creek play and content tests and the #112 drafts: 35 passed.

- **2026-12-05, `main` `ef353c78`** (merged into PR #244's branch; Creek code changed since
  `bc37052f` only in `regionLayout`, `regionManifest`, `regionAssets` and their tests, from the
  environmental-assets merge #236):
  - Django on PostgreSQL 18, by path: the Crocodile Creek content, layout, learning and play tests,
    `test_dependencies`, the Treasure Cove adventure, layout and stages tests, and
    `apps/progression`: 309 passed.
  - Vitest: `region-play`, the `regionPlay` companion and `src/test`: 939 passed. The full
    frontend suite also ran once (unintended): 626 files, 6987 tests passed.
  - `npm run typecheck`: clean.
  - CI is green on PRs #244, #245, #250, #251 and #252.
- **Browser and Playwright:** not run by developers; they run at merge readiness in LAI 05's
  acceptance run. The last full Creek acceptance run (LAI 05, `febf278c`) passed 33 of 33.
- **2026-12-04, `main` `bc37052f`:** Creek Django 277 passed; Vitest 868 and 205 passed.

