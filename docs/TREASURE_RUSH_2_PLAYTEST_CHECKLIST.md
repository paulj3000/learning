# Treasure Rush 2.0: Crocodile Creek owner playtest checklist

- **Status:** Design approved 2026-11-28; the slice is not built. For the owner's playtest of the vertical slice in Phase 2. **Nothing here can be played yet.** Every box starts unticked; only the owner ticks a box, and no box is ticked from unit tests.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-053, ADR-059, ADR-063
- **Related tickets:** GitHub #136 (slice), #133 (epic); Trello #288 (TR2-02), #295 (TR2-09)
- **Canonical sources:** [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md); [TREASURE_RUSH_PLAYTEST_CHECKLIST.md](TREASURE_RUSH_PLAYTEST_CHECKLIST.md) (the current cove, unchanged)

Record for each run: the candidate SHA, browser, device, viewport, input (keyboard, touch,
gamepad), child band and platforming setting.

## Setup

The exact commands are added when the slice is built (Phase 2). Expected shape: the README's local
setup, then `load_content`, `seed_treasure_rush` and `publish_treasure_rush`, then the slice's own
seed and publish commands, `seed_npc_pip --publish`, and three children (Sprouts, Pathfinders,
Explorers). Stand-in shapes are expected wherever a model is not yet published.

## A. First impressions (play before reading the design)

- [ ] **A1.** Play the course once as a new Pathfinder on Standard, without hints. Time it
  roughly. **Expected:** 5 to 10 minutes.
- [ ] **A2.** Write one sentence: did it feel like a video game first, or like a lesson?
- [ ] **A3.** Which section was the most fun, and which the weakest?
- [ ] **A4.** Did you want to go back for the doubloons or the secret you missed?

## B. Movement and game feel

- [ ] **B1.** Running starts and stops crisply; turning feels responsive.
- [ ] **B2.** A tap of Jump gives a short hop and a hold gives a full jump (if ER-05 is in).
- [ ] **B3.** Jumping just after running off an edge still works (coyote time); pressing Jump just
  before landing still jumps (buffer).
- [ ] **B4.** Bounce pads B1 to B3 launch predictably; landing spots are readable.
- [ ] **B5.** The rafts carry you smoothly; stepping off is easy.
- [ ] **B6.** The camera keeps the next platform in view on the canopy route without you fighting it.
- [ ] **B7.** Breaking a crate by jumping on it, and by the action button, both work and feel good.

## C. Sections

- [ ] **C1. Trailhead.** Pip stands at the trailhead, says one short line and waves. The doubloon
  arc over the log shows where to jump.
- [ ] **C2. Shallows.** Landing on the numbered stones in the sign's order lights them one by one.
  The right order makes Snappy roll over into a bridge.
- [ ] **C3. Ravine.** A log's warning (dust, creak) comes well before it rolls; the alcoves are
  safe; a log touch puts you back in the nearest alcove with a kind message.
- [ ] **C4. Canopy.** The Bouncing Coconut makes jumps higher only in the canopy; there is no
  countdown; the high nest's gem is reachable with it.
- [ ] **C5. Pattern pads.** Bouncing on the pad that continues the pattern launches you to the
  Waterfall Ledge and opens the gate.
- [ ] **C6. Secret.** Breaking the cracked crates in the ravine wall opens a tunnel to the secret
  cavern.
- [ ] **C7. Grotto.** Jumping up under the bells rings them; the right order parts the waterfall;
  the chest rises on the geyser; opening it feels like a reward.
- [ ] **C8. Back.** A portal takes you back to the cove's creek ford; Pip celebrates at the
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
- [ ] **E8.** Sprouts with tap-to-move (if PR #129 is merged): the walking route works.

## F. Safety and calm design

- [ ] **F1.** No timer on any required step; the power-up shows no countdown.
- [ ] **F2.** No lives, no game-over screen, nothing earned is ever lost.
- [ ] **F3.** Snappy is friendly and never frightening; nothing chases you.
- [ ] **F4.** Pip never follows you.
- [ ] **F5.** No coins to spend, no random rewards, no leaderboard, no streak message.

## G. Collectibles, replay and saves

- [ ] **G1.** Doubloons show as "found N of 20" for the course and are never spent.
- [ ] **G2.** Leave mid-course and return: doubloons found stay found; solved interactions stay
  solved.
- [ ] **G3.** Replay the course: interactions can be practised with new numbers; nothing is granted
  twice.
- [ ] **G4.** A child with existing Treasure Cove progress still has every chest, keepsake and
  quest step; the cove's current stages still work.

## H. Recording results

| Item | Result |
|---|---|
| Candidate SHA | |
| Browser and devices | |
| Bands and settings played | |
| Defects (issue numbers) | |
| Felt like a game first? | |
| Owner acceptance of the slice | Not given until the owner writes it here |
