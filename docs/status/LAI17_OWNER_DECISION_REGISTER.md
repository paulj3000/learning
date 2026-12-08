## LAI-17 owner decision register (four-engine initiative, 2026-12-07)

Base `main` `aabbdaa0` (after #296; updated after the third round of owner decisions). These are the open decisions. None is assumed approved. The first group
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

Decided on 2026-12-07, third round (owner decisions and the next development wave), and how each was actioned:
- **D-NAV-1, the merge of #296 only.** Merged as `aabbdaa0` after every condition was verified: CI
  green, CLEAN, the head SHA pinned, and the base unchanged since CI ran. Post-merge checks on
  `main` passed (typecheck, content, golden, and 180 targeted Vitest). The card is in Owner QA.
  #290 is now prepared (`eff75173`, CI green) and **awaits its own authorization**. No other PR
  is authorized.
- **D-NAV-2, guidance (#234).** Approved. LAI 04 was asked to reconcile #234 with the Navigation
  Engine and rebase it after #296; it still conflicts (`DIRTY`). NAV-ENGINE-03 records its
  remaining dependencies.
- **D-NAV-3, the North Pole exit.** Done by LAI 03 on #289 (`df65cc1d`): it returns to the North
  Pole Realm page, labelled "Back to North Pole", and the label is pinned by a test. CI is green.
- **D-NAV-4, bridge protection.** Card LAI-NAV-09 (LAI 06). LAI 06 found the card's facts inverted,
  which raises D-NAV-5, D-NAV-6 and D-NAV-7 below.
- **D-ASSET-1.** All five decisions are recorded on the card and in #300's contract doc (`359ce6bf`).
- **D-GE-1** (LAI-0805 deferred), **D-GE-3** (the sinking barrel waived) and **GE-076** (deferral
  rechecked on `aabbdaa0`: still no production consumer) are recorded on their cards. Nothing is
  marked complete.
- **D-OWN-2.** `npc-pip-pirate` stays quarantined; `npc-pip` ships. Implemented in #307.
- **D-LIC-3.** Card ASSET-LIC-02 (LAI 14), report-only, in Backlog until #268 merges.
  **D-LIC-4:** #268 and #277 are ready for review, read-only, with CI green.
- **D-AST-1 to 4.** The research is widened and prioritized. Workers have no web access, so LAI-17
  runs the source-page research itself, with no purchase.
- **D-AI-2.** Selectors documented (#309). **D-AI-3:** card LAI-AI-22 (LAI 13) in Backlog until
  #298 merges. **T78 mount:** card LAI-CORE-T78b (LAI 10) in Backlog until #305 merges.
- **D-INF-3.** AI-disabled launch if AI safety acceptance is not done by early January. The
  acceptance criteria are not relaxed.
- **Dev infrastructure.** DEV-ENV-01 (#308): the dev defaults use the `dev-` names, and both
  environments refuse each other's names.
- **ADRs.** ENG-QA-02 (LAI 16): the consolidated desktop and tablet walkthrough plus the ADR-076
  ratification package. Nothing is ratified automatically; ADR-049 waits for live speech.

- **D-NAV-16, standard exits.** Owner decision of 2026-12-08, confirmed to LAI-17 through the
  Manager (LAI 01 to 08), who received it directly from the owner. LAI-17 did not see it first-hand.
  - It sets four standard exits: Back to Welcome Harbor, Leave Island, Back to [Previous Location],
    and a parent-derived "Back to [Realm]". It also covers option A for 16b, 16a (no redundant
    realm exit), the door rule and the icons.
  - The North Pole rule is generalized to parent-derived realm exits in every realm.
  - LAI 04 is implementing it in #310.
  - **Merge order:** #310 must merge before #289 and #311, because both contain its commit
    `0fdf8d88`. LAI 05 owns the slot order.
  - LAI 04's handoff notes were relayed into NAV-ENGINE-02, 03 and 04.

Owner decisions of 2026-12-08, as relayed to LAI-17 by the Manager (LAI 01 to 08) and LAI 06. LAI-17
did not receive these first-hand; the owner may correct any wording.
- **D13** (option B): Beat the Tide must not set `BRIDGE_REPAIRED`. This decides **D-NAV-5**.
- **D14** (option A): prepare the back-fill as a management command, with **no execution on any
  deployed database**. This settles **D-NAV-6** for now; running it is a later, separate approval.
- **D15** (A) and **D8** (A): decided as relayed by LAI 06; the option texts were not relayed to
  LAI-17. Whether D15 is the spiral-shell question (**D-NAV-7**) is unconfirmed.
- **D1** (option B), Bolt's Workshop: a server-side destination record and a Django-enforced unlock;
  no client-only lock. LAI 06 and LAI 04 implement it, LAI 08 reviews auth, and LAI 12 reviews the
  contract once the SHAs exist.
- **D2:** Phaser "from above" links and preview tiles come off child navigation (LAI 04). Nothing is
  deleted, and the retirement gates are unchanged.
- **D4:** coordinators and agents may create follow-up cards and issues, open draft PRs and record
  evidence without owner approval. No duplicates, merges, deploys, costs or owner acceptance.
- **D11** (option A): LAI-17 coordinates LAI 09 to 16 and the four-engine initiative. Tasking and
  sequencing for LAI 01 to 08 go through the Manager. Technical findings and handoffs may go to
  them directly.
- **16h:** LAI 12 does the Navigation Engine architecture and contract review (card
  NAV-ENGINE-REV-01, pass 1 on #313); LAI 08 reviews privacy; LAI 05 handles integration.
- **Merges authorized and done:** #296 (`aabbdaa0`) and #290 (`62d2ac00`, 2026-12-08). No other
  merge is authorized.

New owner items from the third round (the top of the open list):

| ID | Decision | Recommendation | Reason | Blocks prod | Blocked |
|---|---|---|---|---|---|
| D-MRG-285 | Authorize merging #285 (LAI-NAV-08) | Authorize | CI green on `18808473` after the main merge; LAI 08's session-expiry race fix reviewed; 358 auth and API tests pass on main | Yes (P0) | the rest of the P0 sequence |
| D-NAV-5 | Beat the Tide (the 3D bay) writes `BRIDGE_REPAIRED` from the browser with no session, so protecting the key would break its win | **(B)** for P0: Beat the Tide stops writing the key, and only the band's server adventure mends the bridge. Then **(A)** later: a server-checked Beat the Tide completion (LAI 04) | Real protection without new engine work before release | (C) allow-list the browser source: not real protection | Beat the Tide no longer mends the bridge for P0 | Yes | LAI-NAV-09 |
| D-NAV-6 | Run LAI 06's back-fill migration on deployed data: `BRIDGE_REPAIRED` for every child holding `TIDE_GATE_SET`, source `backfill:tide-gate` | Approve (after code review and dev verification) | Older Explorer saves would otherwise show a broken bridge. The migration is idempotent and grants nothing; its reverse removes only its own rows | Skip it, and older saves keep a broken bridge | Changes production data | Yes | LAI-NAV-09 release |
| D-NAV-7 | The dormant `reward-bridge-world-change` (spiral shell), which protection would switch on | **(i)** Keep it dormant for P0; activation is a later item | No economy change. Matches the card's "no new economy rules" | (ii) Turn it on and grant it once to existing holders; (iii) new completions only (inconsistent) | none | No | LAI-NAV-09 |

Owner items from the second round:

| ID | Decision | Recommendation | Reason | Blocks prod | Blocked |
|---|---|---|---|---|---|
| D-OWN-1 | Run the dev deploy steps 1 to 6 (administrator credentials, JustHost DNS records), or provide a scoped deploy credential or merge #294 with a reviewed provisioning policy ARN | Run the runbook steps directly; it is the fastest path | LAI-17 cannot create IAM-capable stacks, and DNS is outside AWS | **Yes** | Asset and AI maintenance mode, T68, AM-16, LAMBDA-011, T82 |
| D-OWN-2 | Provenance of the `npc-pip-pirate` mesh. Quarantine was decided on 2026-12-07 (#307). New lead: the node name `tripo_node_<uuid>` suggests it was generated with Tripo AI and rigged in Mixamo | Supply the provenance only if it can be verified; otherwise it stays quarantined | Only the owner knows the source | No (quarantined) | none |

### A. Unblocks development now

All decided in the third round (see above).


### B. Release and infrastructure

D-INF-3 decided (third round).

### C. Licensing and assets

D-LIC-3, D-LIC-4 and D-AST-1 to 4 decided (third round). New:

| ID | Decision | Recommendation | Reason | Alternatives | Risks | Blocks prod | Blocked |
|---|---|---|---|---|---|---|---|
| D-AST-5 | Avatar and Snappy sourcing, from the shortlist in `asset-sourcing-avatars-snappy.md` | Take the free CC0 items now (feather from the OpenGameArt Robin Hood Hat; Quaternius robot). Do not buy the Omabuarts models ($5 sale, $6 list) until the vendor confirms in writing that a web game may serve the GLB to the browser. Use the CC0 Quaternius fox and dragon as stand-ins. Commission the mermaid, owl and otter, or a friendly Snappy, only if no CC0 option appears | The Omabuarts and Sketchfab/Fab Standard licences forbid making the assets obtainable by end users, and a web game sends GLB files to the browser | Buy now and accept the risk; drop owl, otter and mermaid for V1 | Licence breach; missing avatars at launch | **Yes** (avatars) | the feather swap (ASSET-LIC-01), avatars, TR2-07 |

### D. Ratifications and acceptance (owner QA)

| ID | Decision | Recommendation | Blocks prod | Blocked |
|---|---|---|---|---|
| D-ADR-1 | ADR-059, 060 and 063 (platforms, footprint, jumping) | Ratify after the ENG-QA-02 desktop and tablet walkthrough | No | T108 gate, Engine 1.0 freeze |
| D-ADR-2 | ADR-077 and ADR-078 (platforming setting, rolling movers) | Ratify with T287's feel QA (ER-05/08) | No | T287 Complete, then T108 and PBB J4 |
| D-ADR-3 | ADR-076 (gameplay submissions) | Ratify from the ENG-QA-02 package (being prepared) | No | LAI-JMP-14 later |
| D-ADR-4 | ADR-049 (Polly) | Ratify when speech is used on a live host | No | spoken NPC answers |
| D-ACC-1 | Accept AI-16 (#281), AI-17 (#287), AI-05/05b (#293) | Accept after #293 browser QA. Keep the cache off | No | AI-06 (needs AI-04 and AI-05 Complete), AI-18, AI-08 chain |
| D-ACC-2 | Review and merge AI-04 (#298) and T74 (#299) | Review and authorize | No | AI-06 (LAI-10), T78 consumer |
| D-ACC-3 | Owner QA sweep: about 25 GE cards, Asset W2 §25.5, ENV-01 to 06, NAV QA 01 retest | Run the NAV retest first, then GE | **Yes** (NAV) | Engine maintenance mode |
| D-ACC-4 | Engine 1.0 freeze (`@lai/game-engine` 1.0.0) | After D-ADR-1 and the browser acceptance run on the integration candidate | No | Game Engine maintenance mode |
