# Four-engine release candidate: Owner QA package (LAI-15)

Engine Completion Directive, Wave 5 (2026-12-13, consolidated 2026-12-14). This is the single,
consolidated Owner QA package for the four-engine release candidate: navigation, game engine,
asset engine and AI engine. It has the directive's eight sections. It also brings in the owner
decisions that affect QA, the deploy-window items and the owner playthroughs.

- **Status: prepared, not executed.** This is documentation only. No agent has run these steps in
  a browser or on a tablet, and every pass mark is the owner's. Nothing here is owner acceptance,
  and nothing here authorizes a merge, a deployment or a live AWS call.
- **Candidate: `main` `eec07fbd`.** Every PR in the directive's order is on `main` except #315.
  The candidate (#440, `integration/four-engine-rc`, never merged) is `main` `eec07fbd` plus its
  composition record and nothing else (step 11, `c64cac47`).
  - Test a QA checkout of exactly `main` `eec07fbd`, and write down the SHA you run
    (`git rev-parse --short HEAD`).
  - A later `main` may add changes this package doesn't cover.
  - The composition record, `docs/status/2026-12-13-four-engine-rc.md` on #440, lists every PR
    with its head, its review and its CI counts.
- **Test plan:** `docs/status/2026-12-12-lai-15-rc-test-plan.md` (#409). This package is that
  plan's T4 tier.

## How to use this package

**Environment marks.** Each check has one of these:

| Mark | Meaning |
|---|---|
| **CURRENT** | Current environment. It runs on a local QA checkout (`make runserver`, `make web`, the fake AI provider, local PostgreSQL), on a desktop browser and on a tablet on the same network. No AWS. |
| **FUTURE** | Needs a future authorized deployment. It depends on deployed Cognito, Bedrock, Guardrail, CloudWatch, S3/CloudFront, the deployed Django or deployed data. Don't run it until you authorize that deployment or that live call. |

**Setup (CURRENT).**
- Use your own QA checkout, never an agent worktree, and follow
  `docs/status/2026-12-01-owner-qa-main-setup.md`.
- `make runserver` exports `AWS_PROFILE ?= learning-dev` by default. Keep `LAI_AI_PROVIDER=fake` for
  every CURRENT check. A profile being set doesn't authorize a live call.
- Seed and publish every realm used:
  - `seed_treasure_rush` and `publish_treasure_rush` (the cove layout is version 12);
  - `seed_firepeak` and `publish_firepeak`;
  - `seed_firepeak_heart` and `publish_firepeak_heart`;
  - `seed_north_pole` and `publish_north_pole`;
  - `seed_crocodile_creek` and `publish_crocodile_creek`;
  - the NPC seeds, including `seed_npc_quill` and `seed_npc_orion`;
  - `load_content`, so the quest changes in OD-37 to OD-40 are in your database.

  Then run `make runserver` and `make web`.
- Create one test parent with three child profiles: one Sprout, one Pathfinder and one Explorer.
  Use synthetic names and no real child data. The routes below use `<childId>`.

**Devices.** **D** is a desktop with keyboard and mouse, and **T** is a touch tablet. A check says
so when it needs only one of them.

**Recording.** For each check, record:
- `D: PASS | FAIL | N/A` and `T: PASS | FAIL | N/A`;
- the SHA you ran;
- for a FAIL, the band, what you did and what happened.

A FAIL is a defect for the owning agent, who is named in brackets after each section title. Don't
record child data in notes. A row marked **known gap** describes an accepted, tracked limitation:
record what you see, and don't count it as a new FAIL.

## Owner decisions that affect QA

These decisions are collected from the documents on `main`; no single register exists on `main`.
Decisions with no observable effect are listed at the end of this section.

| Decision | What it means for QA | Checks |
|---|---|---|
| OD-1 Model budgets are advisory | An over-budget model gets a warning and is still accepted | AST-4 |
| OD-3 Personal-information refusals | Disguised and third-person requests are refused at authoring and input. Safety advice that only mentions an address passes | AI-4, AI-11 |
| OD-7 Archived licence evidence before release | The release check records the evidence counts | AST-5, DW-6 |
| OD-9 The read-only licence audit (#407), whose feather finding led to the quarantine (D11 option A, #412) | Pirate's Leap shows the procedural feather | AST-3 |
| OD-10 Parent reports | There's no skill statement under 5 graded attempts and no percentages | PRG-6 |
| OD-11 and OD-30 Director pacing and route variants | Both are behind flags that are off by default. There's never a countdown or time pressure | AI-10 |
| OD-12 Guidance by band | Sprout sees a marker and pulse, Pathfinder a marker, and Explorer only on request | NAV-12, NAV-13 |
| OD-13 The coconut is a scenery prop | It still grants its bounce ability | AST-8 |
| OD-14 Grove boulder off the flower trail | The grove chest can be reached without steering round a rock | RLM-2 |
| OD-18 Generated foliage replaces the Quaternius models (cove layout 11) | The cove's bushes, flowers and grass render as the generated foliage | AST-7, DW-2 |
| OD-22 Harbor Master and Ticktock model files removed | Those NPCs show the generated pip and quill models | AST-6 |
| OD-23 Orion's model is fixed by hand (A9) | On a deployed database, Orion draws `npc-pip` | DW-1 |
| OD-24 The cove layout upgrade keeps progress | A child mid-adventure keeps chests and quest progress | PRG-3, DW-2 |
| OD-28 The `ai.cost` alarms and Studio worker were released | The owner reports this; no agent has verified it | AI-8, AI-9 |
| OD-29 Assembled quests are drafts | Quest assembly is admin-only and creates draft revisions, never live quests | AI-12 |
| OD-37 Journal note reworded | Tell-a-story-together's note reads "Your very own story sits on Keeper Quill's shelf." | QST-3, DW-4 |
| OD-38 Light-the-harbor is for Pathfinder and Explorer | A new Sprout isn't offered it. A Sprout who started it keeps it | QST-1, PRG-8 |
| OD-39 Repair stages complete on the shared world change | Light-the-harbor and repair-the-bridge finish from any variant. The Explorer bridge now completes | QST-1, QST-2, PRG-8 |
| OD-40 Tell-a-story-together is Pathfinder only | Quill offers the quest only to Pathfinders | QST-3, DW-4 |
| OD-41 `CLOCKWORK_LIGHTHOUSE_FIXED` is protected | A forged write is refused, and real play still records it | PRG-9, DW-5 |

**No observable QA effect.** OD-2, OD-4, OD-5, OD-6, OD-8, OD-17, OD-19, OD-20, OD-21, OD-25,
OD-26, OD-27, OD-31, OD-32 and OD-36 cover process, licensing paperwork, ownership or planning.

**Not on `main`.** OD-15, OD-16, OD-33, OD-34 and OD-35 aren't recorded anywhere on `main`. The
2026-12-12 decision register is on the unmerged branch `claude/happy-hopper-nfj7c3`.

**Two numbering series.** OD-2 and OD-3 also appear in an older series from #119 (child sign-in).
The table above uses the 2026-12-12 series.

## 1. AI dependency-unblocking tests (LAI-09, LAI-10)

These checks show that the AI engine's dependencies are met without live AWS. They cover:
- personal-information refusals (OD-3, #393, #402, #426);
- the SafetyEvent on a refusal (#427);
- no child data in exception logs (#442);
- the breaker and fallback (#394);
- the settings (#304);
- the cost alarms in CDK (#424);
- the local load test (#425);
- the Lambda Studio worker's privacy review and back-off (#434);
- director contracts v2 and v3 (#453, #454, #456);
- the AI-07 quest plan validator and assembly (#455, #458, #460, #461);
- refusing the fake provider in production (#462);
- the evidence map (#423, #464).

The evidence for each concern is in `docs/engineering/ai-pilot-safety-readiness.md` and
`docs/engineering/ai-engine-completion-evidence.md`.

| Id | Check | Pass | Mark |
|---|---|---|---|
| AI-1 | In `lai/`, with `LAI_AI_PROVIDER=fake`, run `pytest apps/ai apps/npcs/tests/test_ai_hint_api.py apps/npcs/tests/test_ai_context_npcs.py apps/question_studio apps/quests` | All pass. No test calls the network | CURRENT |
| AI-2 | Signed in as the test parent, have a Pathfinder ask Chatty for a hint in any realm. Then turn the child's AI switch off and ask again | First, a hint in the approved card. With AI off, the authored fallback appears and no AI audit row is added (Django admin, AI interaction audits) | CURRENT |
| AI-3 | As a superuser, turn on the runtime kill switch in Django admin (AI app, LAI-0708), then ask for a hint | The authored fallback appears, with no error screen. A child never sees a technical message. The change is logged | CURRENT |
| AI-4 | Run `pytest apps/ai/tests/test_contract_refusal_safety_event.py`. Then, as the test parent, open the child's safety events on the parent AI page | The tests pass (`test_a_refused_request_for_personal_information_is_a_safety_event`, #427). Events show a category and no child free text | CURRENT |
| AI-5 | Run `npx cdk synth` for the AI Guardrail stack, with no deploy | The `ai.cost` v1 metric filters and alarms appear in the template (#424) | CURRENT |
| AI-10 | With default settings, play one adventure in each age band | The director flags (pacing, model choice, route variants) are off by default: pacing and route are unchanged, no hidden Place shows, and there's never a countdown (OD-11, OD-30) | CURRENT |
| AI-11 | In Question Studio or the NPC dialogue admin, author a line that asks a child "Where do you live?". Then author safety advice that only mentions an address | The first is refused, and the second is accepted (OD-3) | CURRENT |
| AI-12 | As a non-admin staff user, then as an admin, try quest assembly (AI-07) | The non-admin is refused. The admin gets a draft `Quest` revision, never a live quest. The tokens count against Studio's daily staff cap (OD-29, #458, #461) | CURRENT |
| AI-13 | Start Django with production settings and the fake provider enabled or routed to | Django refuses to start (#462) | CURRENT |
| AI-6 | A live Bedrock turn through Django with the pilot model and Guardrail | A structured reply. The Guardrail PII action is BLOCK and PROMPT_ATTACK is HIGH, matching `infra/lib/aiGuardrailStack.ts` | FUTURE |
| AI-7 | A budgeted live red team (`scripts/ai-red-team.ts`) | Recorded with the model and Guardrail versions. No unsafe output is served | FUTURE |
| AI-8 | Trigger one deployed `ai.cost` alarm in a test account | The alarm fires and notifies. OD-28 records the release as owner-reported | FUTURE |
| AI-9 | Run one Studio batch on the released Lambda Studio worker | The worker runs the privacy review and backs off between chunk attempts | FUTURE |

Open pilot gates that these checks don't close are listed in section 2 of
`docs/engineering/ai-pilot-safety-readiness.md`; they include the ParentConsent record and
deployed Guardrail parity. The AI-08 pilot stays a plan only (OD-36).

## 2. Navigation and destination access (LAI-12, LAI-15)

| Id | Check | Pass | Mark |
|---|---|---|---|
| NAV-1 | From the island map, open each realm and each Place. Leave by the realm's standard exit (Back to map, the exit gate, the HUD map button) | Every exit returns to where the child came from. No page shows two exit controls for the same action | CURRENT |
| NAV-2 | With a new Sprout child, type the URL of a locked realm and of a hidden (secret) Place | Locked shows the gentle "not yet" view with no content. Hidden behaves as if the Place doesn't exist. Neither shows server data. K6 (#449) makes access fail closed on malformed data, so any leak is a FAIL | CURRENT |
| NAV-3 | Sign in as a second parent and open the first parent's `<childId>` destination URL | The same response as for an unknown child (the 404 view). Nothing about the other family's child is shown | CURRENT |
| NAV-4 | Earn an unlock (for example the Bolt's Workshop gate), then reload | The destination opens at once and stays open after the reload | CURRENT |
| NAV-5 | Start writing in the Writing Room or a Studio form. Press browser Back, then Forward | A "keep your work?" prompt appears. Keep stays on the page with the work intact; Leave goes back. Forward returns without a duplicate prompt | CURRENT |
| NAV-6 | In 3D play, press browser Back | The child leaves the scene cleanly. Fullscreen and pointer lock are released or kept as #328 specifies. No overlay is left stuck | CURRENT |
| NAV-7 | With unsaved work open, sign out from the parent menu | The unsaved-work prompt comes first. After Leave, the parent is signed out, and Back doesn't reopen the child's page | CURRENT |
| NAV-8 | Let the session expire mid-play (shorten it locally, or clear the token in dev tools), then act | The child is sent to sign-in with a calm message. After sign-in they're returned to a safe page, and no data from the old session shows | CURRENT |
| NAV-8F | The same as NAV-8, with real Cognito token expiry | The same result | FUTURE |
| NAV-9 | During a scene transition (realm to Place, Place back to realm), reload or go offline for 5 seconds | The child ends on a valid page, never a blank or half-loaded scene. Retry works | CURRENT |
| NAV-10 | In Treasure Cove, walk from the harbour 3D paths into each Place and back | No hop through an unrelated 2D Place. On return, the child is at the Place's door | CURRENT |
| NAV-11 | Walk into each typed portal in a realm | Each goes to its declared target. A locked target shows the locked view, never the content. The child arrives at the declared arrival point (#431), and the next scene is preloaded (#435) | CURRENT |
| NAV-12 | Objective guidance: start a quest in a Django Area realm with each of the Sprout, Pathfinder and Explorer children | Sprout: a marker and pulse on the next objective. Pathfinder: a marker, no pulse. Explorer: no marker until "Always show" is chosen (OD-12) | CURRENT |
| NAV-13 | In settings, change "Show the way to my next goal" to "Do not show" and reload. Then change it to "Always show" | The marker hides, then shows, for every band. Each choice survives a reload on the same device. The setting is one labelled radio group, reachable by keyboard | CURRENT |
| NAV-14 | Watch the guidance throughout | No forced camera turn or forced walk. Locked or hidden destinations are never marked. A walk-in zone can be the "here" target (#465) | CURRENT |
| NAV-15 | Back from 3D play while in full screen (#323 with #328) | Full screen is kept or released as #328 specifies, never half-way | CURRENT |
| NAV-16 | With unsaved writing open, leave by an in-world way out other than the World Action Panel (a door or a portal) | The unsaved-work warning appears. N1 (#450) routes in-world navigation through the guard | CURRENT |
| NAV-17 | As a Pathfinder, compare the warning's "Put it on the shelf" with the page's "I am finished" | An owner wording decision: note which wording to keep | CURRENT |
| NAV-18 | Back/Forward and full-screen re-entry in a real browser | As NAV-5 and NAV-6. The automated checks run headless only | CURRENT |
| NAV-19 | In Storykeeper Castle, walk to the painted wall | The red and blue pads sit on the only walk to the wall, and standing on one for 0.7 s gives that answer. Decide whether that's acceptable | CURRENT |
| NAV-20 | Open a locked secret Place by URL as another family's child, then as a sibling | Both see the same 404 as for an unknown Place | CURRENT |
| NAV-21 | Open Bolt's Workshop 3D while it's locked | Nothing renders in 3D. The view shows text and an optional link, with no redirect | CURRENT |
| NAV-22 | Open a Place gated by Island travel or seasonal rules | Known gap: #326's Place gate doesn't apply those rules. Record whether the Place opens when the Island says it shouldn't | CURRENT |
| NAV-23 | Enter each realm through a typed portal. Trigger each authored world change, then re-enter | The child spawns on clear ground every time | CURRENT |

The navigation stack is on `main`: #313, #323, #325, #328, #318, #326, #327, #314, #376, #397,
#378, #398, #405, #433, #431, #435, #438, #449 (K6), #450 (N1) and #465. The automated backing is
in the composition record. NAV-12 to NAV-14 are backed by `objectiveGuide.test.ts`,
`ThreeLocationWorldView.test.tsx` and `objectiveJoin.test.ts`. #376 pinned two
`canAccessDestination` defects as expected failures; K6 (#449) fixed both, so CI reports 0
expected failures.

## 3. Movement, physics and checkpoints (LAI-11, LAI-14)

The full step list is in `docs/engineering/integration/owner-walkthrough-movement-platforming.md`,
sections A to H. Run those, plus these checks:

| Id | Check | Pass | Mark |
|---|---|---|---|
| MOV-1 | Walkthrough sections A (movement and jumping), B (platforms), C (rolling movers), E ("How tricky?") and G (checkpoint recovery) | As written there | CURRENT |
| MOV-2 | Walk into solid props (rocks, crates, walls) in Treasure Cove, Firepeak and North Pole (#388) | The child stops at the prop's footprint and slides along it. They never pass through, never get stuck and never stand on air | CURRENT |
| MOV-3 | Walkthrough section D (collision footprints) | As written there | CURRENT |
| MOV-4 | Climb the Heart of Firepeak stairs to the caverns and the summit ledges (#399) | Reachable on foot, with no jump needed | CURRENT |
| MOV-5 | Walk into and out of a trigger zone, such as a cue area or a hazard edge (#369) | One enter cue and one exit cue each time. No repeats while standing still | CURRENT |
| MOV-6a | Carry an item and drop it in its deposit spot (#306) | The item is accepted only at its spot | CURRENT |
| MOV-6b | Work a rotating or sliding mechanism (#315) | It moves once and stays moved after a reload. **#315 isn't on `eec07fbd`**: record N/A (not in candidate) until the candidate SHA above includes it | CURRENT |
| MOV-7 | Turn reduced motion on (the OS setting) | Platforms and movers still work. Camera moves are gentler. Nothing flashes | CURRENT |

## 4. Asset rendering and NPC interactions (LAI-13, LAI-16)

The capability evidence is in `docs/engineering/asset-engine-completion-evidence.md`, sections 2
and 4.

| Id | Check | Pass | Mark |
|---|---|---|---|
| AST-1 | Visit every realm and every Place once | Every model renders. A missing model shows its authored stand-in, never a blank space or an error | CURRENT |
| AST-2 | Leave a realm and come back, three times | No visible slowdown, and models still render. The eviction measurement (#403) records rather than evicts | CURRENT |
| AST-3 | In Django admin (assets), open the licence report. Then visit Pirate's Leap | No quarantined asset is published or delivered (#439). The feather and the Quaternius characters are quarantined or removed (#412, #419). Pirate's Leap shows the procedural feather (D11 option A, #412) | CURRENT |
| AST-4 | In Django admin, upload a model over 2 MB or over the triangle budget, then validate it (#381) | Validation shows an "advisory" budget warning, and the upload isn't refused (OD-1) | CURRENT |
| AST-5 | Run `manage.py asset_licence_audit --declared --release-evidence --as-of <today>` | Every declared asset has complete OD-7 evidence, except the listed quarantined ones | CURRENT |
| AST-6 | Talk to each realm NPC: Pip, Keeper Quill, the Harbor Master, Professor Ember, Professor Ticktock, Orion and the North Pole elves | The idle and talk animations play. A missing clip falls back to idle without freezing. Captions show when muted. The Harbor Master and Ticktock show the generated pip and quill models (OD-22) | CURRENT |
| AST-7 | Look at the Treasure Cove vegetation (#417), and at the Firepeak and North Pole registries and collision (#383, #396) | The generated foliage (OD-18), the Firepeak registry models and the North Pole collision models render. The child can't walk through trees or houses | CURRENT |
| AST-8 | In Crocodile Creek, pick up the coconut and use its ability (#404) | The bounce ability is still granted (OD-13) | CURRENT |
| AST-10 | **Path A:** in a test catalogue, publish a new version of a Firepeak NPC model without an Idle clip, while the NPC's animation map still says `idle: Idle` | The NPC release Validate reports that idle uses clip 'Idle', which that version doesn't have (`clip_problems`, `lai/apps/npcs/validation/assets.py`) | CURRENT |
| AST-10B | **Path B, known gap:** run `seed_npc_firepeak` against a model with no Idle clip | `animation_map_for` (`lai/apps/npcs/management/commands/seed_npc_firepeak.py`) drops `idle` from the map and nothing warns, so the NPC holds its bind pose. This is LAI-16's follow-up from #415. Record it; it isn't a new FAIL | CURRENT |
| AST-9 | After an authorized release, check assets served from S3 and CloudFront | The same as AST-1 on the deployed site | FUTURE |

## 5. Realm walkthroughs, owner playthroughs and quest replays (LAI-14, LAI-10)

### Realm walkthroughs

Use LAI-14's `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md` (#386) as is.
- It has the common checks: spawn S, checkpoint C, resume R, hazard H, switched platform P,
  server-authoritative completion A and walkable route W.
- They're applied per realm: Treasure Cove, Pirate's Leap, Firepeak Volcano, Heart of Firepeak
  and North Pole Village (all three bands), then Crocodile Creek and the other realms.
- Each realm's own checklist is linked from there: `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md`,
  `docs/firepeak/FIREPEAK_OWNER_QA.md` and `docs/north-pole/NORTH_POLE_OWNER_QA.md`.

| Id | Check | Mark |
|---|---|---|
| RLM-1 | Every step in #386's realm sections, D and T | CURRENT |
| RLM-2 | TC-W2, the grove chest: walk the flower trail to the Palm Tree Grove chest without steering round a rock (#400, OD-14) | CURRENT |
| RLM-3 | The same realm walkthroughs on the deployed site after an authorized release | FUTURE |

### Owner playthroughs

| Id | Playthrough | Where | Mark |
|---|---|---|---|
| PLAY-1 | **LAI-CORE-T295 / TR2-09**, Treasure Rush 2.0 integration, regression and owner acceptance (Trello #295). Use a fresh local database from `main`, then seed and publish Creek. Work through the owner column of the checklist on a desktop at 1280x720, a touch tablet and a gamepad, with audio on and off and with reduced motion. Record pass or fail per row; file defects as GitHub issues | `docs/TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md`, and `docs/status/LAI18_OWNER_QA_CHECKLIST.md` (#295) | CURRENT |
| PLAY-2 | **Crocodile Creek owner playthrough.** Play the Creek slice (layout v7) from start to finish for each band | `docs/status/2026-11-30-tr2-09-creek-acceptance-package.md` and the same playtest checklist | CURRENT |

Both playthroughs are Owner QA, not accepted. Both block the AI-08 pilot (OD-5,
`docs/engineering/ai-08-pilot-design-test-plan.md`).

### Quests to replay

These quests changed under OD-37 to OD-40 (#467, #469, #470, #472, #473, #475). Replay each one
from a new child, and also from a child who had already started it before the change.

| Id | Quest | Replay | Pass | Mark |
|---|---|---|---|---|
| QST-1a | **light-the-harbor** ("The Dark Lighthouse", the Harbor Master, Clockwork Harbor) | With a new **Sprout** | Not offered (OD-38) | CURRENT |
| QST-1b | light-the-harbor | With a **Pathfinder**, then an **Explorer** | Offered. Whichever lighthouse variant is served (counting, groups or two-step), the repair stage completes on `CLOCKWORK_LIGHTHOUSE_FIXED` at the step before the end, and the quest finishes (OD-39) | CURRENT |
| QST-1c | light-the-harbor | With a **Sprout who started it before OD-38** | The quest stays in the journal (#469). Known gap: a Sprout already on `restart-the-machine` stays stuck (OD-38). The owner has this; it isn't a new FAIL. Open question for LAI-10: OD-39 says a stuck child advances once `CLOCKWORK_LIGHTHOUSE_FIXED` is recorded, so confirm a Sprout can't obtain the key after OD-38. If the Sprout does advance, record what you see | CURRENT |
| QST-2a | **repair-the-bridge** ("The Moonlight Bridge", Pip) | With an **Explorer** | The Tide Gate completes the repair stage at step 4 of 11 on `BRIDGE_REPAIRED`, and the quest finishes. Before OD-39 an Explorer couldn't finish it. The in-world pointer is `world-change:BRIDGE_REPAIRED` | CURRENT |
| QST-2b | repair-the-bridge | With a **Pathfinder** | The moonlight bridge still completes the stage | CURRENT |
| QST-3a | **tell-a-story-together** ("A Story for the Shelf", Keeper Quill, Storykeeper Castle) | With a **Pathfinder** | Quill offers the quest, then the premise and the story rules. On a return visit Quill says "Your story is waiting for you". The journal note reads "Your very own story sits on Keeper Quill's shelf." (OD-37, OD-40) | CURRENT |
| QST-3b | tell-a-story-together | With an **Explorer**, then a **Sprout** | No offer. Explorer: the plain greeting, the premise and the story rules. Sprout: the greeting, the premise and the fallback. Both get `welcome-back-visitor` on a return visit | CURRENT |
| QST-3c | tell-a-story-together | With an **Explorer who started it before OD-40** | Known gap: an Explorer already on `tell-the-tale` stays stuck. This isn't a regression | CURRENT |
| QST-4 | The same replays on the deployed site, after DW-3 and DW-4 | As QST-1 to QST-3 | FUTURE |

## 6. Child progress preservation (all engines)

| Id | Check | Pass | Mark |
|---|---|---|---|
| PRG-1 | Play part of each realm, close the tab and reopen it (#386 check R) | Play resumes at the furthest earned checkpoint. Built and opened things stay, and nothing earned is lost | CURRENT |
| PRG-2 | Solve a puzzle with Django stopped (#386 check A) | It doesn't show as solved, and nothing is awarded locally. After Django restarts, earlier solves are still there | CURRENT |
| PRG-3 | Seed Treasure Cove at layout 10 or 11, play part of it, then reseed at layout 12 (#400, #417, OD-24) | Opened chests, items and quest progress are unchanged, and the adventure finishes | CURRENT |
| PRG-4 | With unsaved writing open, try Back, sign-out and session expiry (NAV-5, NAV-7, NAV-8) | The work is never lost unless the child chooses Leave | CURRENT |
| PRG-5 | Set the guidance preference on one child, then switch to a sibling on the same device | Each child keeps their own choice, and no other child's data shows | CURRENT |
| PRG-6 | Open the parent dashboard and the parent report after the sessions above | Activity is summarized by skill. There are no raw transcripts and no free text. There's no skill statement under 5 graded attempts and no percentages (OD-10) | CURRENT |
| PRG-8 | Look at the quest status after OD-38 to OD-40 (#469, #475) | A quest the child started stays listed, whatever its band. A child stuck on a repair stage advances on the next sync once the shared world change is recorded | CURRENT |
| PRG-9 | Post `CLOCKWORK_LIGHTHOUSE_FIXED` directly to `world-changes/` as the test parent (dev tools or curl, with the local session). Then fix the lighthouse in play | The direct POST gets 400 `protected_change_key`. The real play records it. Granting it pays no reward (OD-41, #474) | CURRENT |
| PRG-7 | Check progress on the deployed database after the release (migrations applied, no reset) | The same as PRG-1, on deployed data | FUTURE |

## 7. Tablet and touch compatibility

Run these on a real tablet (for example an iPad, in landscape and portrait) against your local QA
server on the same network. The automated browser matrix in #409, section 5, emulates touch; it
doesn't replace this.

| Id | Check | Pass | Mark |
|---|---|---|---|
| TAB-1 | Sign in and pick each child profile by touch | Targets are large enough (at least 44 px), and there are no hover-only controls | CURRENT |
| TAB-2 | Move with the on-screen controls and with tap-to-walk in each realm | Movement matches the desktop. Tap-to-walk routes around solids and reaches every required place (#386 check W) | CURRENT |
| TAB-3 | Jump, carry, work mechanisms and interact by touch (MOV-4 to MOV-6b) | The same results as on the desktop. Every jump has a non-jump route | CURRENT |
| TAB-4 | Rotate the tablet during play and during a scene transition | The layout adapts. The scene doesn't restart and progress isn't lost | CURRENT |
| TAB-5 | Use the guidance setting and the unsaved-work prompts by touch, including an in-world exit (NAV-5, NAV-13, NAV-16) | They work and read the same as on the desktop. No duplicate controls | CURRENT |
| TAB-6 | Use NPC talk, captions, the Hint card and Quill's story offer by touch | They open and close by tap, and the text is readable at arm's length | CURRENT |
| TAB-7 | Repeat TAB-1 to TAB-6 on the deployed site over HTTPS, with real Cognito sign-in | The same results | FUTURE |

## 8. Final four-engine integration and the deploy window (LAI-15)

| Id | Check | Pass | Mark |
|---|---|---|---|
| INT-1 | Read the composition record on #440 | Every merged PR has its head SHA, review and merge commit. Every excluded PR has a reason | CURRENT |
| INT-2 | Check GitHub CI on #440 at the candidate head: build (typecheck, lint, unit, build), Python (Django, PostgreSQL) and end-to-end | All three jobs are green, with the counts (expected failures included) recorded in the composition record | CURRENT (cloud CI) |
| INT-3 | Run one cross-engine walkthrough. A Pathfinder signs in, opens the map (navigation), walks to Treasure Cove (game engine), sees the models and talks to Pip (asset), asks for a hint (AI, fake provider), solves a chest, then leaves and resumes | Each step works, and the progress from the chest is kept | CURRENT |
| INT-4 | Run the CURRENT checks in sections 1 to 7 | All PASS, or recorded as a known gap | CURRENT |
| INT-6 | After an authorized deployment, run the deploy window below, then the FUTURE checks in sections 1 to 7 and a deployed smoke test (sign-in, one realm, one hint, sign-out) | All PASS | FUTURE |

### Deploy window (all FUTURE: owner-authorized only)

These steps belong to the first authorized deployment that ships this `main`. None of them is run
or authorized by this package. The order and the details are in
`docs/platform/DJANGO_EC2_DEPLOYMENT.md` (deployment notes A1 to A11) and in each source listed
below.

| Id | Item | What the owner does | Check afterwards | Source |
|---|---|---|---|---|
| DW-1 | **A9, Orion's model (OD-23)** | Run A9.1 to A9.4: the pre-checks, setting Orion's variant model to `npc-pip` in Admin, then Validate and Publish with the note "A9 / OD-23". Run it **before, or in the same window as,** the first site build that contains #419; otherwise Orion draws the missing-model placeholder. A9.4's rollback stops working after that build | In Storykeeper Castle, Orion draws `npc-pip` | `DJANGO_EC2_DEPLOYMENT.md` A9; `docs/qa/CROSS_REALM_VALIDATION.md` K4 |
| DW-2 | **Treasure Cove layouts 11 and 12** | Rerun `seed_treasure_rush`. A deployed cove at version 10 or 11 goes straight to 12: the seed-owned layout and bounds are replaced, while title, copy, placements, chests and status are untouched | The foliage of AST-7, RLM-2 and PRG-3 on deployed data. Children mid-adventure keep their progress (OD-24) | `lai/apps/regions/treasure_cove_layout.py` (`LAYOUT_VERSION = 12`); `CROSS_REALM_VALIDATION.md` K2; `docs/status/2026-12-12-lai-14-xrv-01-grove-chest.md` |
| DW-3 | **`question_studio` migration 0003** | Run the normal `migrate`. It adds the `StaffModelSpend` table; it's additive, with no data step | AI-12 on the deployed site, by an admin | `lai/apps/question_studio/migrations/0003_staff_model_spend.py`; `docs/status/2026-12-13-lai-10-ai-07-quest-assembly.md` |
| DW-4 | **Content imports for OD-37 to OD-40** | Import the quest changes through an approved `load_content`, or through an ADR-047 admin revision, in a window you choose. An import never overwrites an admin revision. **Quill:** `seed_npc_quill` only creates rows, so where Quill is already seeded, put the rerun (which creates `welcome-back-visitor`) and these Admin edits in **one NPC release**, then Publish: `greeting-story-offer` age band to PATHFINDER; `greeting` to SPROUT and EXPLORER; and the PATHFINDER condition added to `welcome-back`. Publishing the edits alone leaves Sprouts and Explorers with no return line; without the edits, an Explorer hears an offer that starts nothing | QST-4 | `docs/status/2026-12-14-lai-10-od40-tell-a-story-bands.md` (deploy path); `docs/status/2026-12-14-lai-10-od39-quest-build-on-world-change.md` |
| DW-5 | **#474, the lighthouse key (OD-41)** | Nothing to import or migrate; it ships with the code. Existing rows keep counting. A row recorded at another location no longer counts. Only a forged or hand-made deployed row could be affected, and no deployed database has been checked. Note: `docs/security/WORLD_CHANGE_INTEGRITY.md` still lists this key as forgeable in its follow-ups section, which contradicts its own protected-keys list. That stale line is for LAI-10 | PRG-9 on the deployed site. Before the release, check deployed `CLOCKWORK_LIGHTHOUSE_FIXED` rows for any outside `clockwork-harbor` | `docs/status/2026-12-14-lai-10-od41-protect-lighthouse-key.md` |
| DW-6 | **Licence evidence (OD-7)** | Run `manage.py asset_licence_audit --release-evidence --as-of <date> --json` against the release, and record the `no_archived_evidence` counts. A8 in the deployment doc still says #414 is open; #414 is merged, so A8 applies | AST-5's result on the release data | `DJANGO_EC2_DEPLOYMENT.md` A8 |

## Sign-off (owner only)

| Section | D | T | SHA | Notes |
|---|---|---|---|---|
| Owner decisions reviewed | | | | |
| 1 AI dependency-unblocking tests | | | | |
| 2 Navigation and destination access | | | | |
| 3 Movement, physics and checkpoints | | | | |
| 4 Asset rendering and NPC interactions | | | | |
| 5 Realm walkthroughs, playthroughs and quest replays | | | | |
| 6 Child progress preservation | | | | |
| 7 Tablet and touch compatibility | | | | |
| 8 Final integration and the deploy window | | | | |
