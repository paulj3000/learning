# Four-engine release candidate: Owner QA package (LAI-15)

Engine Completion Directive, Wave 5 (2026-12-13). This is the single Owner QA package for the
four-engine release candidate: navigation, game engine, asset engine and AI engine.

- **Status: prepared, not executed.** Docs only. No agent has run these steps in a browser or on a
  tablet. Every pass mark is the owner's. Nothing here is owner acceptance, and nothing here
  authorizes a merge or a deployment.
- **Candidate:** `integration/four-engine-rc`, draft PR #440 ("DO NOT MERGE"), never merged.
  What the candidate contains, what was left out and why, and its automated results are in the
  composition record, `docs/status/2026-12-13-four-engine-rc.md`, on that branch. Before you
  start, write down the SHA you run (`git rev-parse --short HEAD`).
- **Test plan:** `docs/status/2026-12-12-lai-15-rc-test-plan.md` (#409). This package is that plan's
  T4 tier.

## How to use this package

**Environment marks.** Each check has one of these:

| Mark | Meaning |
|---|---|
| **CURRENT** | Current environment. Runs on a local QA checkout of the candidate (`make runserver`, `make web`, fake AI provider, local PostgreSQL), on a desktop browser and on a tablet on the same network. No AWS. |
| **FUTURE** | Needs a future authorized deployment. It depends on deployed Cognito, Bedrock, Guardrail, CloudWatch, S3/CloudFront or the deployed Django. Do not run it until you authorize that deployment or that live call. |

**Setup (CURRENT).**
- Use your own QA checkout, never an agent worktree. Follow
  `docs/status/2026-12-01-owner-qa-main-setup.md`.
- Seed and publish every realm used: `seed_treasure_rush` and `publish_treasure_rush`,
  `seed_firepeak` and `publish_firepeak`, `seed_firepeak_heart` and `publish_firepeak_heart`,
  `seed_north_pole` and `publish_north_pole`, `seed_crocodile_creek` and
  `publish_crocodile_creek`. Then run `make runserver` and `make web`.
- Create one test parent with three child profiles, one each for Sprout, Pathfinder and Explorer.
  Use synthetic names; no real child data. Routes below use `<childId>`.

**Devices.** **D** is a desktop with keyboard and mouse; **T** is a touch tablet. A check says when
it needs only one.

**Recording.** For each check record `D: PASS | FAIL | N/A` and `T: PASS | FAIL | N/A`, the SHA,
and for a FAIL: the band, what you did and what happened. A FAIL is a defect for the owning
agent, shown in brackets after each section title. Do not record child data in notes.

**What the candidate holds.** Several checks need PRs that are not in the candidate yet. Each such
check names its PR.
- If that PR isn't listed in the composition record, record **N/A (not in candidate)**, not a FAIL.
- **Most of it is now on `main`.** On `9acd51a0` (rebuilt 2026-12-13) the candidate is `main`
  `93867f03` with no PR on top. Every PR these checks name is on `main` except those listed
  below, so a QA checkout of `main` `93867f03` or later runs the same code as the candidate.
  - On `main`: the navigation stack (#313, #323, #325, #328, #318, #326, #327, #314, #376, #397,
    #378, #398, #405, #433, #431), game (#388, #399), asset (#414, #444, #411, #381, #403, #443),
    realm (#415, #396, #401, #383, #404), AI (#354, #365, #392, #406, #418, #451, #452, #342,
    #453, #454, #455) and docs (#386, #410, #432).
  - In neither yet, held: #435 (transition preload) and #400 (RLM-2, PRG-3), which conflict with
    `main` and go into the candidate when their authors' new heads are re-approved; #369
    (MOV-5), #306 and #315 (MOV-6) and #408, under re-review; #438 (NAV-13, NAV-14, PRG-5), in
    review; #456 (AI director follow-up), approved, CI pending.
  - A check whose PR is held: record **N/A (not in candidate)**.
- For each PR's head and review, see the composition record.

## 1. AI dependency-unblocking tests (LAI-09, LAI-10)

These checks show that the AI engine's dependencies are met without live AWS. They cover:
- personal-information refusals (OD-3, #393, #402, #426);
- the SafetyEvent on a refusal (#427);
- no child data in exception logs (#442);
- the breaker and fallback (#394);
- settings (#304);
- the cost alarms in CDK (#424);
- the local load test (#425);
- the Lambda Studio worker's privacy review and back-off (#434);
- the evidence map (#423).

All of these are on `main`. The evidence for each concern is in
`docs/engineering/ai-pilot-safety-readiness.md`.

| Id | Check | Pass | Mark |
|---|---|---|---|
| AI-1 | Run `pytest apps/ai apps/npcs/tests/test_ai_hint_api.py apps/npcs/tests/test_ai_context_npcs.py apps/question_studio` in `lai/` with `AI_PROVIDER=fake` | All pass. No test calls the network | CURRENT |
| AI-2 | Signed in as the test parent, a Pathfinder asks Chatty for a hint in any realm. Then turn the child's AI switch off and ask again | First a hint in the approved card. With AI off, the authored fallback appears, and no AI audit row is added (Django admin, AI interaction audits) | CURRENT |
| AI-3 | As a superuser, turn on the runtime kill switch in Django admin (AI app, LAI-0708), then ask for a hint | The authored fallback appears; there's no error screen; a child never sees a technical message. The change is logged | CURRENT |
| AI-4 | Run `pytest apps/ai/tests/test_contract_refusal_safety_event.py`, then, as the test parent, open the child's safety events in the parent AI page | Tests pass (`test_a_refused_request_for_personal_information_is_a_safety_event`, #427). Events show a category and no child free text | CURRENT |
| AI-5 | `npx cdk synth` for the AI Guardrail stack, with no deploy | The `ai.cost` v1 metric filters and alarms appear in the template (#424) | CURRENT |
| AI-6 | Live Bedrock turn through Django with the pilot model and Guardrail | Structured reply; Guardrail PII action is BLOCK and PROMPT_ATTACK is HIGH, matching `infra/lib/aiGuardrailStack.ts` | FUTURE |
| AI-7 | Budgeted live red team (`scripts/ai-red-team.ts`) | Recorded with the model and Guardrail versions; no unsafe output served | FUTURE |
| AI-8 | Deploy the `ai.cost` alarms and trigger one in a test account | The alarm fires and notifies | FUTURE |
| AI-9 | Coordinated Lambda Studio worker release, then one Studio batch | The worker runs the privacy review and backs off between chunk attempts | FUTURE |
| AI-10 | With default settings, play one adventure per age band. Then run `pytest apps/ai/tests/test_director_model_choice.py apps/ai/tests/test_adventure_contracts_v3.py apps/game_sessions/tests/test_director_route_variants.py apps/quests/tests/test_quest_plan_validator.py` in `lai/` | AI-06 D3 and D4 and the AI-07 validator (#453, #454, #455, on `main`) are off by default: pacing and route are unchanged, and no hidden Place shows. The tests pass and none calls the network | CURRENT |

Open pilot gates that these checks don't close are listed in section 2 of
`docs/engineering/ai-pilot-safety-readiness.md`. They include the ParentConsent record and
deployed Guardrail parity.

## 2. Navigation and destination access (LAI-12, LAI-15)

Most of these checks need the navigation stack in the candidate. Each check names the PRs it
needs.

| Id | Check | Pass | Needs | Mark |
|---|---|---|---|---|
| NAV-1 | From the island map, open each realm and each Place, then leave by the realm's standard exit (Back to map, the exit gate, the HUD map button) | Every exit returns to where the child came from. No page shows two exit controls for the same action | main; #376 | CURRENT |
| NAV-2 | With a new Sprout child, try to open a locked realm and a hidden (secret) Place by typing its URL | Locked shows the gentle "not yet" view with no content. Hidden behaves as if the place doesn't exist. Neither shows server data | main; #376 | CURRENT |
| NAV-3 | Sign in as a second parent and open the first parent's `<childId>` destination URL | Same response as an unknown child (404 view). Nothing about the other family's child is shown | main | CURRENT |
| NAV-4 | Earn an unlock (for example the Bolt's Workshop gate), then reload | The destination becomes open at once and stays open after reload | #318, #326, #327 | CURRENT |
| NAV-5 | Start writing in the Writing Room or a Studio form, then press browser Back, then Forward | A "keep your work?" prompt appears. Keep stays on the page with the work intact; Leave goes back. Forward returns without a duplicate prompt | #313, #323, #325 | CURRENT |
| NAV-6 | In 3D play, press browser Back | The child leaves the scene cleanly. Fullscreen and pointer lock are released or kept as #328 specifies. No stuck overlay | #323, #328 | CURRENT |
| NAV-7 | With unsaved work open, sign out from the parent menu | Unsaved-work prompt first. After Leave, signed out, and the Back button doesn't reopen the child's page | #313 | CURRENT |
| NAV-8 | Let the session expire mid-play (shorten it locally, or clear the token in dev tools), then act | Sent to sign-in with a calm message. After sign-in, returned to a safe page; no data from the old session shows | #313 | CURRENT |
| NAV-8F | The same as NAV-8 with real Cognito token expiry | The same result | #313 | FUTURE |
| NAV-9 | During a scene transition (realm to Place, Place back to realm), reload or go offline for 5 seconds | The child ends on a valid page, never a blank or half-loaded scene. Retry works | main; #397 | CURRENT |
| NAV-10 | In Treasure Cove, walk from the harbour 3D paths into each Place and back | No hop through an unrelated 2D Place; position on return is at the Place's door | #397 | CURRENT |
| NAV-11 | Typed portals: walk into each portal in a realm | Each goes to its declared target; a locked target shows the locked view, never the content | #405 | CURRENT |
| NAV-12 | Objective guidance: with Sprout, Pathfinder and Explorer children, start a quest in a Django Area realm | Sprout: marker and pulse on the next objective. Pathfinder: marker, no pulse. Explorer: no marker until "Always show" is chosen | #398, #378, #438 | CURRENT |
| NAV-13 | Open settings and change "Show the way to my next goal" to "Do not show", reload, then to "Always show" | The marker hides and then shows for every band, and each choice survives a reload on the same device. The setting is one labelled radio group, reachable by keyboard | #438 | CURRENT |
| NAV-14 | The guidance never moves the child | No forced camera turn or forced walk. Locked or hidden destinations are never marked | #438 | CURRENT |

Automated backing: the targeted suites in the composition record and the verification on #323's
tip in the LAI-15 report of 2026-12-13. They cover standard exits, locked destinations,
Back/Forward, session expiry, scene-transition recovery, duplicate controls and no forced
navigation. NAV-12 to NAV-14 are backed by `objectiveGuide.test.ts`,
`ThreeLocationWorldView.test.tsx` and `objectiveJoin.test.ts`.

Reviewer notes to check by hand (peer reviews, 2026-12-13):

| Id | Check | Pass | Source | Mark |
|---|---|---|---|---|
| NAV-15 | Integrate and test #323 together with #328 | Back from 3D play keeps or releases full screen as #328 specifies, never half-way | LAI-14 on the guard stack (P3-6) | CURRENT |
| NAV-16 | With unsaved writing, use an in-world way out other than the World Action Panel (a door or a portal) | Known gap N1: only the World Action Panel warns today. Record what happens; a missing warning is the known N1 item for LAI-12, not a new defect | LAI-14 | CURRENT |
| NAV-17 | As a Pathfinder, compare the warning's "Put it on the shelf" with the page's "I am finished" | Owner wording decision. Note which wording to keep | LAI-14 | CURRENT |
| NAV-18 | Real-browser Back/Forward and full-screen re-entry on the RC | As NAV-5 and NAV-6 in a real browser. The automated checks are headless only | LAI-14 | CURRENT |
| NAV-19 | In Storykeeper Castle, walk to the painted wall | The red and blue pads sit on the only walk to the wall, and standing on one for 0.7 s gives that answer. Decide whether that is acceptable | LAI-14 on #314 | CURRENT |
| NAV-20 | Open a locked secret Place by URL as another family's child, then as a sibling | Both see the same 404 as an unknown Place. The automated cross-family tests cover only bootstrap and session (#318) and only siblings on Place routes (#326) | LAI-14 on #318, #326 | CURRENT |
| NAV-21 | Open Bolt's Workshop 3D while it is locked | The view renders nothing in 3D and shows text and an optional link, with no redirect. No view-level test covers the 404 render | LAI-14 on #327 | CURRENT |
| NAV-22 | A Place gated by Island travel or seasonal rules | #326's Place gate does not apply those rules; record whether the Place opens when the Island says it shouldn't | LAI-14 on #326 | CURRENT |
| NAV-23 | Enter each realm through a typed portal, then trigger each authored world change and re-enter | The child spawns on clear ground every time. The gate checks spawns only before any world change, and `entrySpawn` isn't read yet (the registry's spawn runs) | LAI-11 on #405 | CURRENT |

Known engine follow-ups (not Owner QA passes): #376's two expected failures pin real defects in
`canAccessDestination`. A truthy non-boolean `open` reads as open, and a reply with no lists
throws. The network reader refuses those replies first, so children aren't affected today
(LAI-14).

## 3. Movement, physics and checkpoints (LAI-11, LAI-14)

The full step list is `docs/engineering/integration/owner-walkthrough-movement-platforming.md`,
sections A to H. Run those sections, plus the checks below for the game-engine PRs.

| Id | Check | Pass | Needs | Mark |
|---|---|---|---|---|
| MOV-1 | Walkthrough sections A (movement and jumping), B (platforms), C (rolling movers), E ("How tricky?") and G (checkpoint recovery) | As written there | main | CURRENT |
| MOV-2 | Walk into solid props (rocks, crates, walls) in Treasure Cove, Firepeak and North Pole | The child stops at the prop's footprint and slides along it. They never pass through, never get stuck, and never stand on air | main (#388) | CURRENT |
| MOV-3 | Collision footprints: walkthrough section D | As written there | main; #388 | CURRENT |
| MOV-4 | Climb the Heart of Firepeak stairs to the caverns and summit ledges | Reachable on foot. No jump needed | #399 | CURRENT |
| MOV-5 | Walk into and out of a trigger zone (a cue area, a hazard edge) | One enter and one exit cue each time; no repeats while standing still | #369 | CURRENT |
| MOV-6 | Carry an item and drop it in its deposit spot; work a lever or a mechanism | The item is accepted only at its spot. The mechanism moves once and stays moved after a reload | #306, #315 | CURRENT |
| MOV-7 | Reduced motion on (OS setting) | Platforms and movers still work; camera moves are gentler; nothing flashes | main | CURRENT |

## 4. Asset rendering and NPC interactions (LAI-13, LAI-16)

The capability evidence is in `docs/engineering/asset-engine-completion-evidence.md`, sections 2
and 4.

| Id | Check | Pass | Needs | Mark |
|---|---|---|---|---|
| AST-1 | Visit every realm and Place once | Every model renders. A missing model shows its authored stand-in, never a blank space or an error | main | CURRENT |
| AST-2 | Leave a realm and come back three times | No visible slowdown; models still render. The eviction measurement (#403) records rather than evicts | main (#403) | CURRENT |
| AST-3 | In Django admin (assets), open the licence report | No quarantined asset is published or delivered (#439). The feather and the Quaternius characters are quarantined or removed (#412, #419) | main | CURRENT |
| AST-4 | In Django admin, upload a model over 2 MB or over the triangle budget, then validate it (#381) | Validation shows an "advisory" budget warning, and the upload is not refused (OD-1) | main (#381) | CURRENT |
| AST-5 | Run `manage.py asset_licence_audit --declared --release-evidence --as-of 2026-12-13` | Every declared asset has complete OD-7 evidence except the listed quarantined ones | #414, #444 | CURRENT |
| AST-6 | Talk to each realm NPC (Pip, Keeper Quill, the Harbor Master, Professor Ember, the North Pole elves) | The idle and talk animations play. A missing clip falls back to idle without freezing. Captions show when muted | main (#411 and #415 are on main) | CURRENT |
| AST-7 | Treasure Cove vegetation (#417) and Firepeak and North Pole registry and collision (#383, #396) | The generated vegetation, Firepeak registry and North Pole collision models render. The child can't walk through trees or houses | main (#383, #396) | CURRENT |
| AST-8 | Pick up the coconut and use its ability | The ability is still granted (OD-13) | #404 | CURRENT |
| AST-9 | Assets served from S3 and CloudFront after an authorized release, following the data steps in #395's deploy checklist | Same as AST-1 on the deployed site | main | FUTURE |
| AST-10 | Publish a Firepeak NPC model with no Idle clip in a test catalogue | A release warning names the missing clip. Known: without Idle the NPC holds its bind pose (tracked follow-up from LAI-11 on #415) | LAI-11 on #415 | CURRENT |

## 5. Realm walkthroughs (LAI-14, #386)

Use LAI-14's `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md` from #386 as is. It is this section:
- the common checks (spawn S, checkpoint C, resume R, hazard H, switched platform P,
  server-authoritative completion A, walkable route W);
- applied per realm: Treasure Cove, Pirate's Leap, Firepeak Volcano, Heart of Firepeak and North
  Pole Village (all three bands), then Crocodile Creek and the remaining realms in its later
  sections.

Each realm's own checklist stays linked from there:
- `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md`
- `docs/firepeak/FIREPEAK_OWNER_QA.md`
- `docs/north-pole/NORTH_POLE_OWNER_QA.md`

| Id | Check | Mark |
|---|---|---|
| RLM-1 | Every step in #386's realm sections, D and T, on the candidate | CURRENT |
| RLM-2 | TC-W2, the grove chest | CURRENT. It needs #400: without it, record the known defect LAI-14-XRV-01 as #386 explains |
| RLM-3 | The same realm walkthroughs on the deployed site after an authorized release | FUTURE |

#386 is on `main`: the document is `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md` there.

## 6. Child progress preservation (all engines)

| Id | Check | Pass | Needs | Mark |
|---|---|---|---|---|
| PRG-1 | Play part of each realm, close the tab, reopen | Resumes at the furthest earned checkpoint. Built and opened things stay. Nothing earned is lost (#386 check R) | main | CURRENT |
| PRG-2 | Solve a puzzle with Django stopped (#386 check A) | It doesn't show solved and nothing is awarded locally. After Django restarts, earlier solves are still there | main | CURRENT |
| PRG-3 | A child who played Treasure Cove before the layout upgrades (#400 boulders, #417 vegetation) comes back after them | Opened chests, items and quest progress are unchanged; the adventure finishes | #400; #417 is on main | CURRENT |
| PRG-4 | With unsaved writing open, try Back, sign-out and session expiry (NAV-5, NAV-7, NAV-8) | The work is never lost without the child choosing Leave | #313, #323, #325 | CURRENT |
| PRG-5 | Guidance preference: set it on one child, switch to a sibling on the same device | Each child keeps their own choice. No other child's data shows | #438 | CURRENT |
| PRG-6 | Parent dashboard after the sessions above | Activity is summarized by skill. No raw transcripts; no free text | main | CURRENT |
| PRG-7 | Progress on the deployed database survives the release (migrations applied, no reset) | The same as PRG-1 on deployed data | main | FUTURE |

## 7. Tablet and touch compatibility

Run on a real tablet (for example an iPad in landscape and portrait) against your local QA
server on the same network. The automated browser matrix in #409 section 5 emulates touch; it
doesn't replace this.

| Id | Check | Pass | Mark |
|---|---|---|---|
| TAB-1 | Sign in and pick each child profile by touch | Targets are large enough (at least 44 px); no hover-only controls | CURRENT |
| TAB-2 | Move with the on-screen controls and with tap-to-walk in each realm | Movement matches the desktop. Tap-to-walk routes around solids and reaches every required place (#386 check W) | CURRENT |
| TAB-3 | Jump, carry and interact by touch (section 3 checks MOV-4 to MOV-6) | The same results as on the desktop. Every jump has a non-jump route | CURRENT |
| TAB-4 | Rotate the tablet during play and during a scene transition | The layout adapts. The scene doesn't restart and progress isn't lost | CURRENT |
| TAB-5 | Use the guidance setting and the Back/Forward unsaved-work prompts by touch (NAV-5, NAV-13) | They work and read the same as on the desktop. No duplicate controls | CURRENT |
| TAB-6 | NPC talk, captions and the Hint card by touch | They open and close by tap; text is readable at arm's length | CURRENT |
| TAB-7 | The same on the deployed site over HTTPS with real Cognito sign-in | The same results | FUTURE |

## 8. Final four-engine integration (LAI-15)

| Id | Check | Pass | Mark |
|---|---|---|---|
| INT-1 | Read the composition record on the candidate | Every merged PR has its head SHA, review and merge commit. Every excluded PR has a reason | CURRENT |
| INT-2 | GitHub CI on #440 at the candidate head: build (typecheck, lint, unit, build), Python (Django, PostgreSQL) and end-to-end | All three jobs green. The counts are recorded in the composition record | CURRENT (cloud CI) |
| INT-3 | One cross-engine walkthrough on the candidate. A Pathfinder signs in, opens the map (navigation), walks to Treasure Cove (game engine), sees the models and talks to Pip (asset), asks for a hint (AI, fake provider), solves a chest, leaves and resumes | Each step works, and the progress from the chest is kept | CURRENT |
| INT-4 | Sections 1 to 7, the CURRENT checks | All PASS or N/A (not in candidate) | CURRENT |
| INT-5 | After your authorized merges to `main`: one rebuilt candidate from the new `main`, CI green | The same as INT-2 | CURRENT (cloud CI) |
| INT-6 | Authorized deployment, then the FUTURE checks in sections 1 to 7 and a deployed smoke test (sign-in, one realm, one hint, sign-out) | All PASS | FUTURE |

## Sign-off (owner only)

| Section | D | T | SHA | Notes |
|---|---|---|---|---|
| 1 AI dependency-unblocking tests | | | | |
| 2 Navigation and destination access | | | | |
| 3 Movement, physics and checkpoints | | | | |
| 4 Asset rendering and NPC interactions | | | | |
| 5 Realm walkthroughs | | | | |
| 6 Child progress preservation | | | | |
| 7 Tablet and touch compatibility | | | | |
| 8 Final four-engine integration | | | | |
