## LAI-17 owner decision register (four-engine initiative, 2026-12-07)

Base `main` `5c53ef9a`. These are the open decisions. None is assumed approved. The first group
unblocks development; later groups cover release and quality. "Blocks prod" means it must be
settled before the mid-January production release.

Decided on 2026-12-07 and removed from the open list:
- the revised LAI 09 to 16 allocation, with NAV-ENGINE-04 going to LAI 12;
- the controlled stop and release of JMP-14 and T108;
- opening the NAV-04 PR (#296) and the NAV-05 PR (#297);
- the #288 force-push, which LAI 02 performs from its own worktree with a lease (the backup ref is pushed).

Decided on 2026-12-07, second round (the four-engine completion directive), and how each was actioned:
- **D-NAV-1, the P0 merge order.** Approved. #296 was brought up to date with `main` (`223636a9`).
  The CI failures were fixed: #286 at `c1d5c1c0` (Prettier and a stale export-gap test) and #289
  at `1576c3fa` (Prettier). LAI 02 was asked to do the #288 lease push. Each merge still needs
  separate authorization once CI is green.
- **D-INF-1, the dev deploy.** Approved. It is blocked on owner-run steps: dev was never
  provisioned, the stack creation needs owner administrator credentials, and DNS is at JustHost.
  See `LAI17_DEV_DEPLOY_RUNBOOK.md`.
- **D-INF-2, domains.** Approved: dev takes the `dev-` names and prod the bare names. None of the
  six names exists today, so nothing is disrupted. T82 stays with LAI 16.
- **D-GE-2, ER-10 and ER-11.** Approved; cards GE-ER-10 and GE-ER-11 were created for LAI 11,
  queued behind GE-STAB-01.
- **D-GE-4, GE-076.** Deferred, on the condition that nothing depends on it. LAI-17 confirmed that
  no production consumer of `createStandardEngine` exists and that `engine-1.0-acceptance.md`
  already places GE-076 after 1.0.
- **D-LIC-1 and D-LIC-2.** Approved; card ASSET-LIC-01 was created for LAI 14.
- **D-AST-1.** Research comes first; assets up to $5 each are acceptable. Card ASSET-SRC-01 was
  created for LAI 14. It is research only; the owner makes any purchase.

New owner items from this round (the top of the open list):

| ID | Decision | Recommendation | Reason | Blocks prod | Blocked |
|---|---|---|---|---|---|
| D-OWN-1 | Run the dev deploy steps 1 to 6 (administrator credentials, JustHost DNS records), or provide a scoped deploy credential or merge #294 with a reviewed provisioning policy ARN | Run the runbook steps directly; it is the fastest path | LAI-17 cannot create IAM-capable stacks, and DNS is outside AWS | **Yes** | Asset and AI maintenance mode, T68, AM-16, LAMBDA-011, T82 |
| D-OWN-2 | Provenance of the `npc-pip-pirate` mesh (source, author, licence) | Supply it if known; otherwise confirm it stays quarantined and `npc-pip` ships | Only the owner knows where the mesh came from | No (if quarantined) | ASSET-LIC-01 closure |

### A. Unblocks development now

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
| D-NAV-2 | FP-P0-D: world-space guidance (#234) | Approve the direction, but merge #234 last, after a rebase onto `main` and #296 | It fixes #220 (hint points back to the quest giver) and is the base for NAV-ENGINE-03 | Defer guidance past release | #234 conflicts with `main` today | No (P1) | NAV-ENGINE-03 (LAI-15) |
| D-NAV-3 | North Pole exit target (D1-R) | Return to the Realm page | Matches the named-exit rule; Firepeak does the same | Return to the harbor | Small copy change | Yes (part of NAV-03) | #289 |
| D-NAV-4 | A card to protect BRIDGE_REPAIRED and TIDE_GATE_SET | Approve the card for LAI 06 | The bridge state is the hub's main world change; NAV audit M-WH-4 found the wrong key written | Fold it into LAI-2201 | Children may lose a visible repair | Yes | LAI-2201 |
| D-GE-1 | LAI-0805: staff layout authoring | Defer past release; keep layouts seed-authored | It is a large ADR and authoring surface; no release adventure needs it | Write the ADR now (2 to 3 weeks of work) | Staff cannot build platforming courses in Admin until then | No | LAI-JMP-14 (Blocked) |
| D-GE-3 | LAI-JMP-04 sinking barrel | Waive it for release | A STAND-vanish platform already stands in; the barrel is optional in Pirate's Leap | Build a sinking kind (small) | none significant | No | JMP-04 (Rework) |
| D-ASSET-1 | ASSET-NAV-01 decisions 1 to 5 (#300) | Author the block through an import step; findings report-only; do not send to the client yet; `facing` follows `SpawnPoint.yaw`; DOOR launch points name an anchor later | Keeps it additive and avoids a publish-path change before release | Admin field; refuse publication on errors | Low | No | NAV-ENGINE-04 |
| D-AI-2 | Two variant selectors (React `features/adaptive`, server `education.director`) | Keep both for release; plan to merge them under AI-06 | Merging now touches live adventures | Merge them now | Inconsistent picks between client and server | No | AI-06 design |
| D-AI-3 | A follow-up card for the AI-04 chest hint UI | Approve it (React parser and chest screen; LAI-13), after #298 merges | The server sends `hints`, but no UI shows them | Leave hints unused | none | No | browser QA of AI-04 |

### B. Release and infrastructure

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
| D-INF-3 | Launch with AI off if live Bedrock is not accepted by early January | Yes | The game is playable without AI, and the Guardrail stack is not yet provisioned | Delay launch | A less engaging launch | No | none |

### C. Licensing and assets

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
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
