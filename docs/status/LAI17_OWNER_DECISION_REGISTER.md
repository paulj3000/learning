## LAI-17 owner decision register (four-engine initiative, 2026-12-07)

Base `main` `5c53ef9a`. These are the open decisions. None is assumed approved. The first group
unblocks development; later groups cover release and quality. "Blocks prod" means it must be
settled before the mid-January production release.

Decided on 2026-12-07 and removed from the open list:
- the revised LAI 09 to 16 allocation, with NAV-ENGINE-04 going to LAI 12;
- the controlled stop and release of JMP-14 and T108;
- opening the NAV-04 PR (#296) and the NAV-05 PR (#297);
- the #288 force-push, which LAI 02 performs from its own worktree with a lease (the backup ref is pushed).

### A. Unblocks development now

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
| D-NAV-1 | Merge order for the P0 navigation PRs | Approve the LAI-NAV-05 order: #296, #290, #285, #286, #288, #289 (with 03b and the union), #291, #292, #234. Authorize each merge separately once its CI is green | Five PRs share hotspot files; a fixed order avoids hand-resolving the generated files | Merge one integration candidate in a single step | Out-of-order merges cause conflicts in the generated content | **Yes** | NAV-ENGINE-02/03/04; owner QA 01 retest |
| D-NAV-2 | FP-P0-D: world-space guidance (#234) | Approve the direction, but merge #234 last, after a rebase onto `main` and #296 | It fixes #220 (hint points back to the quest giver) and is the base for NAV-ENGINE-03 | Defer guidance past release | #234 conflicts with `main` today | No (P1) | NAV-ENGINE-03 (LAI-15) |
| D-NAV-3 | North Pole exit target (D1-R) | Return to the Realm page | Matches the named-exit rule; Firepeak does the same | Return to the harbor | Small copy change | Yes (part of NAV-03) | #289 |
| D-NAV-4 | A card to protect BRIDGE_REPAIRED and TIDE_GATE_SET | Approve the card for LAI 06 | The bridge state is the hub's main world change; NAV audit M-WH-4 found the wrong key written | Fold it into LAI-2201 | Children may lose a visible repair | Yes | LAI-2201 |
| D-GE-1 | LAI-0805: staff layout authoring | Defer past release; keep layouts seed-authored | It is a large ADR and authoring surface; no release adventure needs it | Write the ADR now (2 to 3 weeks of work) | Staff cannot build platforming courses in Admin until then | No | LAI-JMP-14 (Blocked) |
| D-GE-2 | ER-10 carry and deposit, ER-11 mechanisms | Approve both as Game Engine P1 for LAI-11 after GE-STAB-01 | They are the most reused missing capabilities: TR2-03 to 05, PBB J2/J3, Castle 2.0 CR-1, Firepeak 2.0 | Build them per adventure (duplication) | Scope creep into 2.0 work | No (2.0 phases) | LAI-11 next work; TR2-03+, PBB redesign, Castle 2.0 |
| D-GE-3 | LAI-JMP-04 sinking barrel | Waive it for release | A STAND-vanish platform already stands in; the barrel is optional in Pirate's Leap | Build a sinking kind (small) | none significant | No | JMP-04 (Rework) |
| D-GE-4 | Owner for GE-076 runtime swap (`createStandardEngine` in production) | Defer it past release and record that formally | Two runtimes work today; the swap is risky before mid-January | Assign LAI-11 now | Two runtimes stay longer, which costs maintenance | No | Game Engine maintenance-mode sign-off |
| D-ASSET-1 | ASSET-NAV-01 decisions 1 to 5 (#300) | Author the block through an import step; findings report-only; do not send to the client yet; `facing` follows `SpawnPoint.yaw`; DOOR launch points name an anchor later | Keeps it additive and avoids a publish-path change before release | Admin field; refuse publication on errors | Low | No | NAV-ENGINE-04 |
| D-AI-1 | AI settings in `base.py` | No decision needed; LAI-AI-20 is running | | | | No | |
| D-AI-2 | Two variant selectors (React `features/adaptive`, server `education.director`) | Keep both for release; plan to merge them under AI-06 | Merging now touches live adventures | Merge them now | Inconsistent picks between client and server | No | AI-06 design |
| D-AI-3 | A follow-up card for the AI-04 chest hint UI | Approve it (React parser and chest screen; LAI-13), after #298 merges | The server sends `hints`, but no UI shows them | Leave hints unused | none | No | browser QA of AI-04 |

### B. Release and infrastructure

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
| D-INF-1 | Dev deploy and live checks (LAI-1002/1004, then LAMBDA-011, AM-16) | Authorize the dev deploy using #294's preparation | Nothing deployed has been verified; this is the critical path for production | Wait | Live AWS cost (dev scale) | **Yes** | T68 Guardrail, LAMBDA-011/012, AM-16, T82 (LAI-16), live Bedrock |
| D-INF-2 | Host names: dev and prod both claim `lai.`/`api.`/`ladm.` (T82 D1) | Prod takes those names; dev moves to `dev-` names | Certificates cannot be requested until this is settled | Separate domain | DNS work | **Yes** | T82 |
| D-INF-3 | Launch with AI off if live Bedrock is not accepted by early January | Yes | The game is playable without AI, and the Guardrail stack is not yet provisioned | Delay launch | A less engaging launch | No | none |

### C. Licensing and assets

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
| D-LIC-1 | `feather` (CC-BY-4.0, no attribution surface) | Replace it with a CC0 asset | Simpler than building an attribution surface | Add an attribution page | Licence breach if shipped as is | **Yes** | Asset maintenance mode |
| D-LIC-2 | `npc-pip-pirate` provenance unknown | Confirm the source, or replace it before release | It is committed and shipped | Keep it | Licence exposure | **Yes** | Asset maintenance mode |
| D-LIC-3 | Licence gate for models and audio (R14) | Approve a report-only gate first | Images already have a gate | Gate that refuses publication | Unlicensed intake | No | Asset maintenance mode |
| D-LIC-4 | Legacy image back-fill (#268, #277) | Review and merge as docs and audit tooling | Read-only tools | | | No | ENV-02 |
| D-AST-1 | Commissions: Snappy, music, Ember, the 6 player avatars | Decide on avatars and Snappy first | Avatars affect every realm; Snappy affects the TR2 slice | CC0 stand-ins | Missing production assets at launch | **Yes** (avatars) | TR2-07, all realms |
| D-AST-2 | Texture art direction | Stylized | Matches the existing kits | Posterized photo; flat colour | | No | ENV-07 to 09, #211 |
| D-AST-3 | New tools: gltfpack, toktx, basisu | Defer past release; keep the flags off | Not needed for release | Approve now | Larger assets | No | LAMBDA-010 |
| D-AST-4 | Asset budgets (#226) | Approve as guidance | | | | No | |

### D. Ratifications and acceptance (owner QA)

| ID | Decision | Recommendation | Blocks prod | Blocked |
|---|---|---|---|---|
| D-ADR-1 | ADR-059, 060 and 063 (platforms, footprint, jumping) | Ratify after the desktop and touch walkthrough of JMP-01 to 03 | No | T108 gate, Engine 1.0 freeze |
| D-ADR-2 | ADR-077 and ADR-078 (platforming setting, rolling movers) | Ratify with T287's feel QA (ER-05/08) | No | T287 Complete, then T108 and PBB J4 |
| D-ADR-3 | ADR-076 (gameplay submissions) | Ratify, since JMP-05 is already accepted | No | LAI-JMP-14 later |
| D-ADR-4 | ADR-049 (Polly) | Ratify when speech is used on a live host | No | spoken NPC answers |
| D-ACC-1 | Accept AI-16 (#281), AI-17 (#287), AI-05/05b (#293) | Accept after #293 browser QA. Keep the cache off | No | AI-06 (needs AI-04 and AI-05 Complete), AI-18, AI-08 chain |
| D-ACC-2 | Review and merge AI-04 (#298) and T74 (#299) | Review and authorize | No | AI-06 (LAI-10), T78 consumer |
| D-ACC-3 | Owner QA sweep: about 25 GE cards, Asset W2 §25.5, ENV-01 to 06, NAV QA 01 retest | Run the NAV retest first, then GE | **Yes** (NAV) | Engine maintenance mode |
| D-ACC-4 | Engine 1.0 freeze (`@lai/game-engine` 1.0.0) | After D-ADR-1 and the browser acceptance run on the integration candidate | No | Game Engine maintenance mode |
