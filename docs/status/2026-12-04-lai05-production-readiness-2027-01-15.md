## LAI 05: consolidated readiness report for production on 2027-01-15 (living; 2026-12-04, `main` `9c5d0a92`)

Status: Living report, updated by LAI 05 as agents report. Developer evidence only: nothing here
is owner acceptance, and nothing is deployed. Sources: GitHub (the source of truth), the agents'
Trello completion comments, and LAI 05's own runs. The merge order is in
`2026-12-04-lai05-integration-order.md`; the infrastructure review and draft runbook are in
`2026-12-04-lai05-infrastructure-readiness.md`; the end-to-end checklist is in
`2026-12-04-lai05-e2e-qa-checklist.md`.

### 1. Summary

- **`main` `9dbbc6e2`:** CI green on the merge commits checked today. The EC2 workflow runs its
  Django tests only: `LAI_DEPLOY_ENABLED` is off, so nothing is built or deployed.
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
| LAI 01 | Treasure Rush 2.0 | TR2-02 (Owner QA), TR2-07 (In Development) | none open (#207 merged) | Creek browser 33 passed, 4 fixme, on the frozen candidate and the env stack | TR2-02 updated 2026-12-04 | Owner play-through of the creek; Relaxed log rest after #192; sound cues; #187 UI (#208) | Pirate Builder Bay (LAI-2202) per #207 |
| LAI 02 | Storykeeper Castle 2.0 | [Subproject] Storykeeper's Castle | #242 `e3bb1613` (Castle 1.0 journey tests and play-through guide); #177 `7f39daf1`, #206 `53f79b58` (drafts) | Green on an old base (190 behind) | Not verified by LAI 05 | Owner design acceptance (Inkstorm); golden-file rule against #210 | Owner review of #177 |
| LAI 03 | Firepeak, North Pole | P0 Firepeak, FPV-22, FPV-24, SEA-04, FP2-00, NP2-00 (Owner QA) | #215 `e58613d3`, #216 `2a5babd2` (drafts) | #215 and #216 **fail** typecheck, lint, unit test and build | FP2-00 and NP2-00 in Owner QA | Fix the two failing builds; #229 audio split with LAI 07; golden-file rule after #210 | Green #215 and #216 |
| LAI 04 | Game Engine | TR2-01 (In Development), GE-001, GE-076, LAI-ENV-04 to 06 | #200 `70569a00`, #201 `52e3442d`, #208 `b9d366de`, #234 `2e776722`, #239 `352174e3`, #241 `e5c035b5` | #227, #232, #233 browser 6 passed (desktop and tablet), engine 911, Vitest by path green; #201, #208 CI running | LAI-ENV-04 and 05 in Owner QA; TR2-01 updated 2026-12-04 | FP-P0-D decision (#234); "How tricky?" control (#208); terrain blend map; LOW tier for children | #201 then #208 |
| LAI 05 | Integration, QA, infrastructure review | QA-198 (Owner QA); this report | this docs PR | Docs check, Prettier | Census comments 2026-12-04 | Owner merge authorizations; owner QA handoffs | Keep this report current; Trello reconciliation |
| LAI 06 | Learning design, scoring | TR2-06 | #210 `eff368a7` (draft) | Green on an old base (190 behind) | Not verified by LAI 05 | Merge #210 before the Realm 2.0 slices; learning-matrix owner items | Rebase #210 |
| LAI 07 | Asset Engine | LAI-ENV-01 to 03 (Owner QA), LAMBDA-010 and 012 (In Development), LAMBDA-011 (Backlog) | #230 `9193969e`, #209 `95463a67`, #211 `e73576e8`, #226 `6353ff17` (draft) | #228: 44 passed, #230: 49 passed, #231: 9 passed (PostgreSQL 18); CI running on the new heads | Updated 2026-12-04 | Art direction and shared publication (#211); budgets (#226); LAMBDA-011 dev acceptance and LAMBDA-012 prod rollout (owner-gated) | #230 to merge readiness (#228 merged, `9c5d0a92`) |
| LAI 08 | Family and child sign-in | Child Authentication subproject; #98, #100, #103 to #105 Dev Complete; #101, #102 Blocked | #119 `d217b79b`, #238 `cda004d8` (draft, tests) | #119 green on an old base (190 behind); #238 10 passed on PostgreSQL 18 | Per LAI 08, 2026-12-04 | R9 password length; consent text OD-2 (owner and legal); `LAI_NUM_PROXIES`; phone, tablet and screen reader QA; live ADR-043 Cognito gate; OD-3/G7 for #101 | Update #119 to `main`, rerun CI |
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
6. An owner for #243 (GE-090-D7, browser acceptance on `main`; no member assigned). LAI 05
   recommends LAI 05: the open work is an acceptance rerun on current `main` and the Treasure
   Rush camera-button check, both integration QA.
