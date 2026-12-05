## LAI 05: consolidated readiness report for production on 2027-01-15 (living; 2026-12-04, refreshed 2026-12-05 for Wave 2, `main` `25338bef`)

Status: Living report, updated by LAI 05 as agents report. Developer evidence only: nothing here
is owner acceptance, and nothing is deployed. Sources: GitHub (the source of truth), the agents'
Trello completion comments, and LAI 05's own runs. The merge order is in
`2026-12-04-lai05-integration-order.md`; the infrastructure review and draft runbook are in
`2026-12-04-lai05-infrastructure-readiness.md`; the end-to-end checklist is in
`2026-12-04-lai05-e2e-qa-checklist.md`.

### 1. Summary

- **`main` `25338bef`:**
  - On 2026-12-05 the owner merged #239, #240, #241, #244, #245, #247 and #248 between 06:16Z and
    06:18Z, then #249, #242, #243, #252, #253, #246 and #255 between 06:24Z and 06:29Z.
  - CI was green on each 2026-12-04 merge commit (#212 through #201). CI on `main` is green through `25338bef` (#255).
  - The EC2 workflow runs its Django tests only: `LAI_DEPLOY_ENABLED` is off, so nothing is built
    or deployed.
- **Wave 2 integration candidate:**
  - **v1** (`0136bfcb`, eleven PRs): green on all three CI checks, run 47487423021.
  - **v2** (`431038f8`, eleven PRs): green on all three, run 47488854197.
  - **v3** (`b7227795` on `25338bef`): five docs PRs, #257, #256, #259, #261 and #264. Draft PR
    #254 (do not merge); green on all three checks, run 47490917571.
- **Open PRs:** 21, plus #254 and this report's PR #262.
  - The owner parked #215 and #216 on 2026-12-05 (closed, branches kept).
  - New since 2026-12-04 and still open: #256 to #261, #263, #264.
  - #210, #177 and #206 were last built on a base over 200 commits old.
- **Product on `main`, awaiting the owner's QA:**
  - Crocodile Creek (TR2-02);
  - the Firepeak P0 fixes (#218, #219, #220);
  - the Asset Library environmental contract (LAI-ENV-01 to 03);
  - the environmental rendering runtime (LAI-ENV-04 to 06, opt-in, no shipped scene uses it yet);
  - the Realm Explorer and P0 navigation specs (#212).
- **Production is not provisioned.** The infrastructure review lists 5 blockers. In summary:
  - no prod or proven dev environment;
  - a host-name clash between dev and prod;
  - privacy gates G9 and G10;
  - the Cognito pool outside infrastructure code;
  - the AI guardrail stack missing from provisioning.

### 2. Per agent

| Agent | Area | Card(s) | Open PRs (head) | Tests and CI | Trello | Remaining, dependencies, owner decisions | Next |
|---|---|---|---|---|---|---|---|
| LAI 01 | Treasure Rush 2.0 | TR2-02 (Owner QA), TR2-07 (In Development), AP-05 #126 (claimed 2026-12-05) | #244, #245, #247 merged 2026-12-05; #250 `be8e5517`, #251 `0cceb9d8` (stacked; both green, gate needed), #259 `b0815aa7` (Creek checklist), #264 (PBB dependency refresh), #263 `a93a17a1` (AP-05); #252 merged | Creek browser 33 passed, 4 fixme, on the frozen candidate and the env stack | TR2-02 updated 2026-12-04 | Owner play-through of the creek; Relaxed log rest after #192; sound cues; #187 UI (#208) | Pirate Builder Bay (LAI-2202) per #207 |
| LAI 02 | Storykeeper Castle 2.0 | [Subproject] Storykeeper's Castle |  #177 `37673f38` (review package, Whispering Woods spec), #206 `c501d63e` (drafts); #242 merged 2026-12-05 | #242 green; LAI 02 reports Django 321 and Vitest 426 passed by path | Not verified by LAI 05 | Owner design acceptance (Inkstorm); golden-file rule against #210 | Owner review of #177 |
| LAI 03 | Firepeak, North Pole | P0 Firepeak, FPV-22, FPV-24, SEA-04, FP2-00, NP2-00 (Owner QA) | none open: #215 and #216 parked by the owner 2026-12-05 (closed, branches kept) | n/a | FP2-00 and NP2-00 in Owner QA | #229 audio fix after #247 (same file); Firepeak retest by the owner | #229 |
| LAI 04 | Game Engine | TR2-01 (In Development), GE-001, GE-076, LAI-ENV-04 to 06 | #239, #241 merged 2026-12-05; #208 `b9d366de`, #234 `2e776722`, #256 `b646e757` (Wave 2 regression report), #261 `91633b74` (GE-076 line) | #227, #232, #233 browser 6 passed (desktop and tablet), engine 911, Vitest by path green; #208 and #234 green | LAI-ENV-04 and 05 in Owner QA; TR2-01 updated 2026-12-04 | FP-P0-D decision (#234); "How tricky?" control (#208); terrain blend map; LOW tier for children | #208 (#201 merged) |
| LAI 05 | Integration, QA, infrastructure review | QA-198 (Owner QA); this report | this docs PR | Docs check, Prettier | Census comments 2026-12-04 | Owner merge authorizations; owner QA handoffs | Keep this report current; Trello reconciliation |
| LAI 06 | Learning design, scoring | TR2-06 | #210 `eff368a7` (draft), #260 `c55c20e7` (AP-07 treasure collection); #253 merged 2026-12-05 | #210 green on an old base (241 behind); progression rerun 2,450 Django and 651 Vitest passed (section 6) | Not verified by LAI 05 | Merge #210 before the Realm 2.0 slices; learning-matrix owner items | Rebase #210 |
| LAI 07 | Asset Engine | LAI-ENV-01 to 03 (Owner QA), LAMBDA-010 and 012 (In Development), LAMBDA-011 (Backlog) | #209, #211, #226 (drafts); #257 `8288b160` (realm manifests, licensing report; candidate v3); #243, #246, #248, #249, #255 merged 2026-12-05 | #228: 44 passed, #230: 49 passed, #231: 9 passed (PostgreSQL 18); all green on GitHub 2026-12-05 | Updated 2026-12-04 | Art direction and shared publication (#211); budgets (#226); LAMBDA-011 dev acceptance and LAMBDA-012 prod rollout (owner-gated) | #226 and #211 owner decisions (#228 and #230 merged) |
| LAI 08 | Family and child sign-in | Child Authentication subproject; #98, #100, #103 to #105 Dev Complete; #101, #102 Blocked | #119 `1d737a23`, #238 `f09e4a72` (draft, tests and security acceptance doc), #258 `ef0cfe13` (draft, #187 parent control) | #119 green (51 behind); LAI 08 reports Django 1065 and Vitest 376 passed by path | Per LAI 08, 2026-12-04 | R9 password length; consent text OD-2 (owner and legal); `LAI_NUM_PROXIES`; phone, tablet and screen reader QA; live ADR-043 Cognito gate; OD-3/G7 for #101 | Update #119 to `main`, rerun CI |
| AI Engine (LAI 09) | AI infrastructure audit | #342 LAI-AI-01 (Ready for Development) | none | none | No activity yet | Live Bedrock acceptance (#67, #23); `LaiAiGuardrail-prod` | Start #342 |

"Not verified by LAI 05" means LAI 05 has not read that agent's latest card comment for this
report; the agent's own completion comment is the record.

### 3. Production gates

| Gate | State on 2026-12-04 | Owner action |
|---|---|---|
| Authentication | Parent Cognito sign-in on `main` (direct SRP, AMP-02 source complete). Child sign-in is #119, not merged. Live sign-in is not verified on a deployed environment. | Approve #119's open items; live sign-in acceptance (AMP-02) |
| Child-data privacy (G9) | Open: ParentConsent and the consent text (Trello #29; #119 OD-2). Blocks any production use with real family data. | Owner and legal review of `CHILD_SIGN_IN_CONSENT_DRAFT.md`; close G9 |
| Deployed logging (G10) | Open; logging has a privacy filter in code, not checked deployed | Verify on dev once deployed |
| Deployment | Nothing provisioned in prod; dev not evidenced as deployed (#26); host names clash between dev and prod | Choose prod host names and Route 53; approve dev provisioning (#26), then prod (runbook steps 2 to 14) |
| Rollback | Image and site rollback scripted; migrations never reversed; #160 prune fix on `main`; no restore drill | Approve a restore drill on dev; approve a read-only check of dev release folders |
| Monitoring | Six EC2, ALB and RDS alarms plus AI alarms in code; alarm e-mail optional; no RDS CPU or connection alarms, no uptime check, no prod cost budget | Set the alarm e-mail and a prod budget; approve the missing alarms |
| Mobile and accessibility (AP-10) | Desktop and tablet browser specs; axe, keyboard and reduced motion in `npc-4-a11y` and `realm-explorer`; no real screen reader pass; no Safari or Firefox run; no device performance check | Owner device pass (checklist sections 3 and 4) |

### 4. Owner decisions that block the date

1. **G9, parent consent and child-data privacy (Trello #29), first.** Untouched since 2026-11-05
   and a launch gate: no production use with real family data until it closes. It includes
   #119's consent text (OD-2, owner and legal review of
   `docs/platform/CHILD_SIGN_IN_CONSENT_DRAFT.md`). G10 (deployed logging) follows it.
2. **The #82 go-live decisions** (`2026-12-04-lai05-82-go-live-decisions.md`): production host
   names and DNS (dev and prod both claim the same names), protecting the parent Cognito pool,
   the `LaiAiGuardrail-prod` gap (AI on or off at launch), PostgreSQL 16 or 18 (recommended:
   18), and approval to provision dev, then prod.
3. #119's open items (R9, OD-3/G7, `LAI_NUM_PROXIES`, device and screen reader QA).
4. Owner QA of what is on `main`: the creek play-through, the Firepeak retest, the
   environmental contract and runtime.
5. Art direction and shared publication of the image packs (#211). This also blocks the
   Treasure Rush pilot scene (#279).
6. **Asset licences (release risk, from LAI 07's #246, `docs/ASSET_REALM_GAPS_AUDIT.md` section 5,
   draft).** The licence gate covers profiled images only. Admin uploads and NPC commands can
   publish a model or sound with no confirmed licence. Two cases are rated High:
   - `feather` (Pirate's Leap) is CC-BY-4.0, and the app has no attribution surface. The pack is
     held, but publishing it with `--licence-confirmed` would bypass that hold.
   - `npc-pip-pirate` (committed in `content/models`, used for Pip in Treasure Cove) has an
     unknown source and licence, and `add_pip_pirate_variant --publish` publishes it without a
     licence check.
   Owner: decide both before release. Asset Engine requirement R14 is a licence gate for models
   and audio.
   All asset decisions are collected for one reply in LAI 07's #249
   (`docs/ASSET_OWNER_DECISIONS.md`, D1 to D21, each with options, a recommendation and a cost):
   music and effects, the Castle audio, Orion, Ember and Snappy, avatars, the texture art
   direction (D9, also #211), shared publication (D10), `feather` (D11) and `npc-pip-pirate`
   (D12), the licence-gate scope (D13), AWS for A7 and LAMBDA-011 (D14), budgets (D15), the LOW
   image variant (D16), compression tools (D17), Cove props (D18), and removing the five old
   lambda worktrees (D19). D20: quaternius.com moved from CC0 to its own non-CC0 licence (QAL) on
   2026-08-28, so the ledger must hold proof of CC0 at the time of taking before any upload. D21:
   approval to retarget the Talk, Point and Wave animations onto CC0 NPC models. No purchase is
   recommended for 2027-01-15.
7. An owner for #243 (GE-090-D7, browser acceptance on `main`; no member assigned). LAI 05
   recommends LAI 05: the open work is an acceptance rerun on current `main` and the Treasure
   Rush camera-button check, both integration QA.

### 5. Trello completion-comment audit (2026-12-04, read-only)

LAI 05 read the latest five comments on all 101 cards in In Development, Development Complete,
Owner QA and Blocked. The checks were by keyword: Agent, Status, GitHub refs with a SHA, Testing
and Next action. Rework Required and Ready to Merge are empty; no agent has moved a card to
Ready to Merge.

| Agent | Cards | Full template | Partial | None | Main gap |
|---|---|---|---|---|---|
| LAI 08 | 8 | 7 | 1 | 0 | #97 (subproject) has no formal comment |
| LAI 07 | 7 | 3 | 4 | 0 | #53, #55, #244 are reconciliation notes without Status or Next action |
| LAI 04 | 13 | 2 | 10 | 1 | Status corrections rather than completion comments; GE groups #215 to #218, #220 and #237 have no comment at all |
| LAI 03 | 6 | 1 | 5 | 0 | #60, #198: no template |
| LAI 02 | 9 | 0 | 9 | 0 | #147 to #149, #318, #319: no SHA, Testing or Next action |
| LAI 01 | 2 | 0 | 1 | 1 | #142 holds an owner-decision note only |
| LAI 05 | 36 | 0 | 35 | 1 | Census and merge notes, not the template; several merge notes unsigned |
| Unsigned or before agent numbering (2026-11-09 to 11-26) | 45 | 0 | 34 | 11 | No agent named; written before the 2026-12-04 rule |
| No comment at all | 9 | | | 9 | #215 to #218, #220, #237, #139, #141 (Development Complete); #68 (Blocked) |

The "Unsigned or before agent numbering" row also covers the GE-101 to GE-110 integration notes.

Other findings, for the owner:
- **Bulk closures on 2026-12-01.** About 39 cards were moved to Complete:
  - LAI 03: 24 Firepeak cards, quoting the owner's authorization to "close tickets whose completed
    scope is merged into main";
  - LAI 02: about 15 Castle cards, on "owner accepted Castle 1.0".
  - Also: unsigned "Owner QA accepted" comments on #254, #257, #258 and #259.
  - Owner: confirm these match your authorizations.
- **Complete ticked, card not in Complete.** The Complete checkbox is ticked on AMP-02, 03, 05
  (Development Complete) and AMP-04, 06, 08 (Blocked); all six were moved back on 2026-11-13.
- **Stale "not merged" text.**
  - Uncorrected: #45 to #49 (PR #42, superseded by #71); #109, #112, #127, #132 (#26, #27, #37);
    #110, #135, #138 ("#39 open").
  - Corrected in a comment, description still stale: #92, #94, #96 ("#15 open") and #13
    ("#107 open").
- **Blocked reasons.**
  - All are documented except #68 (AI-FU-2), whose reason still cites Amplify Data, which is
    retired.
  - #17's reason is thin.

Next: each agent posts the completion template on its own cards. Cards with no live owner go to
the owner's triage. LAI 05 corrects only its own cards, or with the owner's instruction.

### 6. Wave 2 (owner brief 2026-12-04, relayed 2026-12-05)

**Deliverables.**

| Deliverable | Where |
|---|---|
| Current `main` | `ef353c78` |
| PR matrix in the owner's eight classes | `2026-12-04-lai05-integration-order.md` section 0 |
| Integration candidate and its owner QA scope | `0136bfcb`, draft PR #254; integration order, section 0 |
| CI evidence on the candidate | Draft PR #254 (below) |
| Readiness report | this document |
| Live AWS operations needing owner authorization | `2026-12-04-lai05-infrastructure-readiness.md` section 7; go-live decisions in `2026-12-04-lai05-82-go-live-decisions.md` |
| Owner QA checklist | `2026-12-04-lai05-e2e-qa-checklist.md` |
| Trello statuses | section 5 (audit); census comments 2026-12-04 |

**CI on the candidate (#254):**
- v1 `0136bfcb`: all three checks green (run 47487423021).
- v2 `431038f8`: all three checks green (run 47488854197).
- v3 `b7227795`: all three checks green (run 47490917571).

**Product UX and accessibility (Priority 1).**
- **Trello #126, AP-05 Featured Adventure.** LAI 01 claimed it on 2026-12-05 (branch
  `feature/ap-05-featured-adventure`). It adds a Django Admin `FeaturedArea` record in `regions`
  with migration 0012. It is now PR #263 (`a93a17a1`), in classes 5, 6 and 2, with no conflict.
  LAI 01 reports Django 96 and Vitest 25 passed by path. It is not on `main`. `main` has AP-02's
  featured rule (`react/src/features/child-home/featured.ts`: resume, return or start, picked
  from the child's own play), not the staff-chosen featured adventure, managed in Django Admin,
  that AP-05 asks for. `lai/apps/seasons` has a `featured_in_window` flag for seasonal events
  only. AP-05 needs a Django model and migration, an Admin page, a child home API field and a
  React card.
  - The new model needs the owner's review before merge.
- **Trello #79, AP-10 Mobile and accessibility acceptance (Backlog).** The automated part maps to
  the checklist's sections 3 and 4. Those specs run once, at an owner-authorized merge-readiness
  gate. The device pass is the owner's: Safari and iPad, a real screen reader, a low-power
  device. #79 stays in Backlog until that gate is scheduled.
- **Child and parent dashboards, Realm navigation, error, loading and responsive states.**
  Covered by checklist rows P1 to P10, C1 to C14 and R1 to R7. No new defect is open against them
  on GitHub; the known gaps are listed in checklist section 6.
- **Trello #76, AP-07 Rewards and achievement collection (In Development, LAI 06).** #260: a
  child treasure collection built from existing records only. XP, coins and levels are left out,
  by the owner's decision under ADR-011. Owner QA when merged.

**Audio and asset readiness (LAI 07, #255 and #257).**
- No adventure is ready for audio acceptance. It waits on music (D1) and shared publication (D10)
  in #249.
- Firepeak and North Pole have no audio files (proposed D22, D23).
- `docs/MODELS_NEEDED.md` is stale (#257 section 4).
- Clockwork Harbor has no in-app link.

**Trello compliance (2026-12-05).** The 12 In Development cards are all parents or have open
scope; none is merged code waiting only for a status move. LAI 06's AP-07 start comment
carries authorization, branch, worktree, starting SHA and scope, as section 5 of the brief asks.

**LAI 06 progression integrity rerun (reported by LAI 06, 2026-12-05).** On `ef353c78` plus
#253's tests, PostgreSQL 18:
- Django 2,450 passed, 0 failed, 2 intentional skips.
- Vitest 651 passed (scoring, rewards, region play, quests).
- Two asset test files did not load locally (symlinked `node_modules`); CI covers them.
- No gap beyond #187, which #253 (merged) covers.

