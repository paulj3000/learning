## LAI-04 TR2-01: ER-01 to ER-09 completion matrix for the Crocodile Creek slice (#134, Trello #287; 2026-11-30, audited on `main` `d17b530f`)

Status: Audit. Every ER item's engine part is merged; the region-play (engine bridge) host gaps the
audit found were closed by PRs #164, #167, #181, #183, #185, #188 and #192, merged to `main` with
the Crocodile Creek set in #223 (`b3e178f9`, 2026-12-04); none is owner-accepted.
"Browser validated" means a browser or Playwright run; LAI 04 ran none (browser checks run at merge
readiness), so every row says no and lists who verifies.

- **Why gaps existed:** Crocodile Creek and other Django-authored Areas run the shared components
  on the engine bridge beside the live `FirstPersonController`, not in the standard engine. Each
  ER item was built and tested in the engine; several never reached the live host.

| ER | Engine | Host wiring (region play) | Creek consumer | Unit tests | Browser | Outstanding |
|---|---|---|---|---|---|---|
| ER-01 target commits | Merged #144 | LAND, BOUNCE (engine pads) merged; BUMP: #164; live landings, live pads, recoveries relayed: #167 | LAND stones merged #161; BOUNCE pads (LAI 01, #166); BUMP bells (#184, needs #164) | Yes (`targetCommits*`, bridge relay and bump tests) | No; LAI 05 on the candidate | Merge #164, #167 |
| ER-02 breakables | Merged #140 | Colliders and stomp merged; crate view and ACTION route (focused, or nearest in reach with nothing focused): #185; `BreakableBroken` forwarded: #181 | Crates and tunnel (LAI 01, #184) | Yes (`breakables*`, bridge views) | No; LAI 05 | Merge #181, #185 |
| ER-03 rolling movers | Merged #156 (ADR-078 Proposed) | Recovery merged; log and lane view: #185; events forwarded and `RollerEnded` fix: #181; off per setting: #192 | Lanes after #185 (LAI 01) | Yes (`rollers*`, bridge views) | No; LAI 05 | ADR-078 owner decision; merge #181, #185, #192 |
| ER-04 zone abilities | Merged #152 | Override on the live controller and recovery withdrawal: #167; events: #181 | Bouncing Coconut not authored yet (pickup drawn by an Area placement) | Yes (`abilities*`, bridge relay) | No | Merge #167; Creek authoring |
| ER-05 jump cut | Merged #143 | Merged (`movement.jump.jumpCut`, HUD release) | Not opted in (`scene.movement`) | Yes (`jumpCut`, `jumpCutOptIn`) | No | Owner feel QA if the Creek opts in |
| ER-06 platforming settings | Merged #157 (LAI 06 storage #150) | Bootstrap setting to the engine, `scene.platformingBySetting`: #183 | `platformingBySetting = {}` (#184) | Yes (`manifestForSetting`, repository, view) | No | Merge #183; per-visit easier choice and parent control UI (LAI 06, TR2-06) |
| ER-07 instanced pickups | Seed helper merged #154 | Instanced view merged #154; walk-through pickup event: #181 | Doubloons (#184) | Yes (`instancedPickups*`, bridge events) | No | Merge #181 |
| ER-08 camera recentre | Merged #158 | Merged (`player.camera.assist`, never Sprouts) | Not opted in yet | Yes (`cameraAssist*`) | No | Owner QA of the feel |
| ER-09 water and nearest recovery | Merged #153 | NEAREST_POINT merged; event forwarded: #181; default splash: #188 | Creek hazards do not use `surface` or `recovery` yet (LAI 01) | Yes (`waterRecovery*`, splash) | No | Merge #181, #188; Creek authoring |

- **Gameplay feel (section 3 of the brief), verified, nothing changed globally:**
  - Coyote time 120 ms and jump buffer 150 ms already exist (`DEFAULT_JUMP_CONFIGURATION`), with
    tests in `firstPersonController.jump.test.ts`. A setting variant may tune both per child
    (ER-06).
  - Acceleration 20 and deceleration 25 m/s² are the locomotion defaults, tunable per location.
  - Third-person camera obstruction is tested in `playerCamera.test.ts`: it stops in front of a
    wall at once, also at sprint speed. Recentre on recovery is `cameraAssist.reset` (ER-08).
  - Falls and respawns go to the bridge's latest checkpoint (`bridgeFallRecovery`). Platform
    transitions are ER-01's own-versus-carried rule.
  - Open follow-up from LAI 05's browser run on `main` `d17b530f`: a running jump from the bank at
    about 4 m/s covers about 2.7 m with a 1.17 m apex, which overshoots the 1.2 m Creek stones.
    Standing jumps land fine. It is not changed globally. After the creek gate, the owner chooses
    between Creek manifest spacing (LAI 01) and an opt-in, per-setting landing aid for Relaxed and
    Standard.
- **Browser findings so far (LAI 05, `main` `d17b530f`):** the standing jump back onto the same
  stone made no solve request (a `test.fail` on `main`, fixed by #167, re-run on the candidate).
  Releasing the keys mid-air did not reproduce reliably (fixme). Teleport drops and walk-off falls
  never commit, as ER-01 designs.
- **Reconciliation on `main` `21569647` (LAI-11, 2026-12-05):** every PR listed above is merged
  (#164, #167, #181, #183, #185, #188 and #192 through #223). Re-checking the audit list against
  the engine found one gap: tests covered the jump cut for keyboard Space
  (`pointerControls.test.ts`), the touch Jump button (`WorldHud.test.tsx`) and the gamepad reader
  (`gamepadInput.test.ts`), but no test checked that letting go of A/Cross reaches
  `controller.releaseJump()`. A new `pointerControls` test closes it: an A/Cross tap cuts the
  jump and a hold reaches full height. Engine behaviour is unchanged. Still open: owner feel QA
  (ER-05, ER-08), the ADR-078 decision, the running-jump overshoot choice, Creek authoring by
  LAI 01, and LAI 05's browser runs.
- **Accessible alternatives:**
  - Every Creek answer stays answerable with no jump: reed-walk posts and the panel.
  - Breakables never gate a required route (engine validation), and a placed crate breaks with the
    action button.
  - Required roller lanes must declare a `safeLane` alcove.
- **Regression evidence on the open PRs:** bridge folder 54 to 58; `region-play`, including
  Treasure Cove (Pirate's Leap), Crocodile Creek, Firepeak and North Pole: 464 to 524; island-map
  `three`, including Welcome Harbor, Storykeeper Castle and the Sprouts guided walk: 2519 of 2520,
  with the one failure passing alone; typecheck. Details are in each PR.
