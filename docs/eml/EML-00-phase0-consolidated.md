# EML Phase 0: consolidated implementation matrix and Phase 1 plan

- **Status:** Draft for owner decision. Agent manager, LAI 01–08, 2026-12-08.
  - Nothing here is owner accepted. No code changed. No ADR numbers are reserved.
- **Epic:** LAI-EML, GitHub #332, Trello `jDa4MPEm`.
- **Sources:** the four Phase 0 audits, each a docs-only draft PR from `main` `7bb72bde`. Each
  cites file and line evidence; this document cites the audits rather than repeating the code
  references.

| Audit | Agent | Issue | PR (head) | Trello |
|---|---|---|---|---|
| EML-01 mechanic inventory | LAI 01 | #334 | #340 (`760f0b17`) | `E3f6xXp7` |
| EML-07 authoring audit | LAI 02 | #333 | #337 (`4370fa2c`) | `bX7a8Td0` |
| EML-13 physical gameplay audit | LAI 03 | #335 | #338 (`5760b696`) | `CZvv6D5E` |
| EML-19 engine integration audit | LAI 04 | #336 | #339 (`49622ab8`) | `9upIU8LT` |

`main` has since moved to `2db57c58` (#289 and #331, navigation only). No audit finding depends on
those two changes.

## 1. Conclusion in one paragraph

The library already exists in part: `PuzzleRules` (`lai/apps/regions/puzzles.py`) is a server
registry of 10 mechanic kinds, each with a validator and a deterministic grader. It sits on
versioned content (ADR-047), `PuzzleAttempt`, `SkillEvidence`, mastery and scoring. Seven kinds are
playable end to end, and CHOOSE_ANSWER and ORDER_SEQUENCE are already reused across four realms.
What EML adds is:
- **declarations:** a descriptor, a config schema with a version, and secret fields;
- **one client registry**, in place of an `if` chain;
- **an engine runtime adapter with standard events**;
- **a kind-aware admin editor**;
- **two integrity fixes:** retry idempotency and answer secrecy.

All four audits agree that EML adds no new enum, model, grader or progress store.

## 2. Implementation matrix

Statuses use the epic's classes.

| Capability | Status | Source |
|---|---|---|
| Server registry of 10 kinds (validate and grade) | Implemented and merged | EML-01 §2, §8 |
| OBSERVE, PLACE_PLATFORMS, VALVE, COLLECT, RETURN_TO_NPC, CHOOSE, ORDER playable | Implemented and merged | EML-01 §3.2 |
| NAVIGATE_ROUTE, SORT_ITEMS, SHARE_ITEMS playable | Partially implemented (server only, no client, draft content only; #112) | EML-01 §3.2, EML-07 G9, EML-13 G1 |
| ORDER_SEQUENCE `MAP_PIECES` presentation | Partially implemented (allowed, not rendered) | EML-01 §3.3 |
| Versioned config, publish, rollback, session pinning (ADR-047) | Implemented and merged | EML-01 §2.2, EML-07 §4.1 |
| Per-kind config schema version | Not implemented | EML-01 §5, EML-19 G1 |
| Declared config and submission schemas | Not implemented (implied by code only) | EML-01 §5, EML-07 G1 |
| Kind-aware admin editor | Partially implemented (generic body-shape editor, `schema=None`) | EML-07 G1 |
| Admin creation of a puzzle instance | Not implemented (seed only) | EML-07 G3 |
| Publish action re-validates and checks `publish_content` | Not implemented | EML-07 G4 |
| SORT and SHARE entity maps cross-checked | Not implemented (confirmed by LAI 04) | EML-07 G5, EML-13 G9, EML-19 G14 |
| Age-band text limits and preview filter for puzzle `ageBands` | Not implemented (assumes a list; puzzles use a dict) | EML-07 G6 |
| Skill evidence, mastery, hint support level | Implemented and merged | EML-01 §2.3 |
| Scoring facts and star goals from puzzles | Implemented and merged | EML-01 §2.4 |
| Client and server rule parity (golden vectors) | Implemented and merged | EML-01 §2.5 |
| Gameplay commit LAND, BOUNCE, BUMP (CHOOSE and ORDER only) | Implemented and merged (Crocodile Creek only) | EML-13 §1–2 |
| Equal credit for every commit method | Implemented and merged (tested) | EML-13 §4 |
| CARRY commit and carry-and-deposit mechanism | In an open PR (#306, LAI 11) | EML-13 G3 |
| Rotate and slide mechanisms | In an open PR (#315, LAI 11, conflicting) | EML-13 G4 |
| PRESS commit | Not implemented | EML-13 G2 |
| `commit_method` recorded for ACTION and panel answers | Not implemented (stored blank) | EML-13 G5 |
| ORDER_SEQUENCE lever submit step | Not implemented | EML-13 G6 |
| Engine environmental puzzles (`gameplay.puzzles`) | Partially implemented (merged, configured nowhere) | EML-13 G7, EML-19 §4.1 |
| Engine typed bus, claim contract `lai.gameplay-event` v1, lifecycle | Implemented and merged | EML-19 §4.1 |
| Engine mechanic runtime adapter and `mechanic.*` events | Not implemented (live puzzles are React code) | EML-19 G5 |
| `alreadySolved` resume input | Not implemented | EML-19 G6 |
| Retry idempotency (client attempt id) | Not implemented (a retried wrong answer counts twice) | EML-01 §6.4, EML-19 G2 |
| Answers withheld from the client | Not implemented for CHOOSE, ORDER, SORT, SHARE (by design today); chests are server-only | EML-01 §6.5, EML-19 G3 |
| Server-recorded served variant and hint count | Not implemented (the client chooses and reports) | EML-01 §6.2, EML-19 G4 |
| Client mechanic registry | Not implemented (`if` chain in six places) | EML-01 §6.1 |
| Replay variants (quiz kinds) | Implemented and merged | EML-01 §3.3 |
| Adaptive variant or question choice | In an open PR for chests (#298, LAI 09); not implemented for puzzles | EML-01 §6.3 |
| Selector consolidation | Design only (#309, LAI 10) | EML-19 G11 |
| AI Game Director (LAI-AI-06) | Blocked (on AI-03, AI-04, AI-05) | EML-01 §7 |
| Quest generation from mechanics (LAI-AI-07) | Blocked (on AI-06); Trello only, no GitHub issue | EML-19 G12 |
| World-graph objective ids (NAV-ENGINE-02) | Design only (Backlog) | EML-19 G10 |
| Asset slot vocabulary | In an open PR (#300) | EML-19 G8 |
| Puzzle content in export and `load_content` | Not implemented (seed code only) | EML-07 G11 |
| Adventure step engine (Castle literacy, 29 adventures) | Implemented and merged, outside `PuzzleRules` | EML-01 §4.1, EML-07 G2 |
| Chest challenges and Question Studio | Implemented and merged, outside `PuzzleRules` | EML-01 §4.2 |
| Creative steps write evidence | Not implemented (by design today) | EML-07 G13 |
| Owner QA of the Creek and Cove mechanics | Owner QA required | EML-01 §8 |

## 3. Completion measures

Each figure counts the listed items only: done = 1, partial = 0.5. These are estimates of
implementation on `main`, not owner acceptance. Nothing is owner accepted.

| # | Measure | Estimate | Basis |
|---|---|---|---|
| 1 | Supporting infrastructure | **about 55%** | Done: revisions, attempt and evidence and mastery, scoring, golden parity, engine bus and claim contract. Partial: commit methods, `commit_method` recording. Missing: idempotency, answer secrecy, served-variant recording, asset slots (11 items) |
| 2 | Existing mechanics | **70% playable (7 of 10); 0% owner accepted** | Three kinds are server only; Creek and Cove need owner QA |
| 3 | EML core (descriptor, schema version, schemas, client registry, export) | **0% implemented** | The design is drafted and agreed between LAI 01, 02 and 04, but not approved |
| 4 | Physical integration | **about 15%** | 3 of 6 commit methods wired, for 2 of 10 kinds, in 1 realm; providers #306 and #315 are drafts |
| 5 | Studio | **about 40%** | Done: revisions, permissions and groups, publish and rollback. Partial: validation on publish, text preview. Missing: per-kind schema, create flow, interactive preview (8 items). DoD item 9 is not met |
| 6 | Adaptive and Director integration | **0% merged** | #298 open, #309 design only, AI-06 and AI-07 blocked |
| 7 | Overall MVP readiness (12 DoD items) | **about 20%** | Met: item 5 (2 or more mechanics in 2 or more realms, for existing kinds). Partial: items 4, 7, 12. Not met: items 1, 2, 3, 6, 8, 9, 10, 11 |

## 4. Architecture dependency map

```text
Owner decisions D1–D5, D8 ─┐
                           ▼
EML-02 descriptor + schemas (LAI 01) ──► EML-08 kind-aware editor + create flow (LAI 02, with LAI 08)
        │                                         │
        ├──► EML-03 client registry (LAI 01) ─────┤
        │                                         ▼
        ├──► EML-20 runtime adapter + mechanic.* events (LAI 04, reviewed by LAI-17/LAI 12)
        │              │
        │              ▼
        │      Phase 2: route, sort, share playable in Treasure Cove (#112)
        │              ├── panel and LAND first
        │              └── CARRY after #306 merges; rotating tiles after #315
        │              ▼
        │      Phase 3: demo in Crocodile Creek + Heart of Firepeak (LAI 03)
        │
        └──► EML-04 idempotency + served variant (LAI 01 + LAI 06; DB migration)
                       ▼
               Phase 5: #298 / #309 / AI-06 / AI-07 consume the descriptor (LAI 09, 10, 13)

NAV-ENGINE-02 objective ids (LAI 12) ──► configured puzzle objectiveIds (not the kind)
#300 asset slots (LAI 07 / LAI 14)   ──► descriptor assetSlots
```

## 5. Source ownership matrix

| Area | Owner | Consulted | Files (indicative) |
|---|---|---|---|
| Registry, descriptor, config schemas, client registry, idempotency | LAI 01 | LAI 06 (assessment), LAI 04 | `lai/apps/regions/puzzles.py`, `authoring_kinds.py`, `react/src/features/region-play/` |
| Studio: editor, create flow, preview, publish validation | LAI 02 | LAI 08 (permissions), LAI 01 | `lai/apps/catalog/authoring*.py`, `lai/apps/regions/admin.py` |
| Physical commits, `commit_method` recording, cross-realm demo | LAI 03 | LAI 07 (assets), LAI 06 | `regionPlay/AreaPuzzleLayer.tsx` (gameplay wiring), realm content modules |
| Engine runtime adapter, `mechanic.*` events, lifecycle hardening | LAI 04 | LAI-17 and LAI 12 (contract review) | `game/src/` |
| Mechanism providers (#306, #315) | LAI 11 | LAI 04 | `game/src/components/` |
| Selectors and Director (#298, #309, AI-06) | LAI 09, LAI 10 | LAI 01 | `education/`, `features/adaptive/` |
| Quest generation (AI-07) | LAI 13 | LAI 01 | n/a until unblocked |
| Objective ids | LAI 12 | LAI 01 | NAV-ENGINE-02 |
| Asset slots | LAI 07, LAI 14 | LAI 04 | #300 |

Two agents never edit the same file in one phase without a named lead. `AreaPuzzleLayer.tsx` is
shared by LAI 01 (registry dispatch) and LAI 03 (commit wiring). LAI 01 leads it in Phase 1, and
LAI 03 rebases onto it.

## 6. Existing API inventory (what EML consumes, unchanged unless noted)

- `POST …/sessions/<id>/puzzles/<puzzle_id>/solve/` takes `{submission, hintsUsed?,
  commitMethod?}`. EML proposes an optional `clientAttemptId` (D4).
- Bootstrap `play_state` returns per-band parameters. EML proposes withholding declared
  `secretFields` (D5).
- `lai.gameplay-event` v1 claim contract: EML proposes additive `mechanic.*` events, a minor
  version bump (draft ADR C).
- ADR-047 authoring: `authoring.publish`, rollback, `kind_schema`. EML proposes per-kind schema
  selection.
- Engine events `PlayerLandedOn`, `PlayerBouncedFrom`, `PlayerBumpedHead` and `targetCommits`.
- Scoring `PUZZLE_SOLVED` facts and `SkillEvidence` via `apply_evidence`: unchanged.

## 7. Proposed ADRs (unnumbered; the owner reserves numbers in `main`'s registry)

The four audits proposed five drafts. They overlap, so the manager proposes three:

1. **The Educational Mechanics Library is the declared `PuzzleRules` registry.** This merges
   EML-01 §10 and EML-19 draft A. Kinds are `PuzzleKind` values; descriptors sit beside graders;
   a config is an `AreaPuzzle` revision body with an optional `configSchemaVersion`; there is one
   client registry; adventure steps and chests stay adjacent systems for now.
2. **The mechanic runtime is an engine capability, extending `lai.gameplay-event` v1.** This merges
   EML-19 drafts B and C. The adapter lives in `game/`, React is the host only, and events carry
   no correctness. Existing puzzles migrate one kind at a time with parity tests.
3. **Submission idempotency and answer secrecy.** This is EML-19 draft D. It needs a database
   migration and a behaviour decision.

ADR-076 (gameplay submissions) and ADR-077 (platforming setting) are both still Proposed, and EML
inherits them.

## 8. Owner decisions (deduplicated by topic)

The audits numbered their questions differently. They are merged here by topic.

### Needed before Phase 1 starts

| # | Decision | Raised in | Recommendation |
|---|---|---|---|
| D1 | Scope: only `PuzzleRules` kinds first, with adventure steps (Castle literacy) and chests as adjacent systems that get a later convergence card? | EML-01 Q1, EML-07 Q1 | **Yes**, `PuzzleRules` only for the MVP |
| D2 | Add an optional `configSchemaVersion` to the puzzle body (defaults to 1, no data moves), with declarative per-kind schemas `{kind, version, bands}` for the editor and AI-07, and the Python validator kept for cross-field rules? | EML-01 Q2, EML-07 §7 | **Yes** |
| D3 | Approve the three ADRs in section 7 as drafts and reserve their numbers in `main`? | all four | **Yes**; numbers by owner merge |
| D4 | Add a nullable `client_attempt_id` (unique per session) to `PuzzleAttempt` (a database migration), so a retried wrong answer is not counted twice in mastery? | EML-01 Q3, EML-19 Q1 | **Yes**. This is a correctness defect in evidence today. The migration runs locally and in CI only; deployed databases need a separate window |
| D5 | Answer secrecy: declare `secretFields` per kind now (empty today), keep instant client feedback for authored puzzles, and require secret mode before any AI-generated puzzle (AI-07)? | EML-01 Q4, EML-19 Q2 | **Yes**: declare now, enforce before AI-07 |
| D6 | Engine runtime direction: new mechanics are engine capabilities, and existing React puzzles migrate one kind at a time? | EML-19 Q4 | **Yes** |

### Needed before Phase 2 or 3 (can wait)

| # | Decision | Raised in | Recommendation |
|---|---|---|---|
| D7 | Treasure Cove as the reference realm for making route, sort and share playable; #112 is delivered through EML and owned by LAI 01, panel and LAND first, CARRY after #306 merges | EML-01 Q6, EML-13 Q6 | **Yes** |
| D8 | Phase 3 demo realms: Crocodile Creek and Heart of Firepeak (existing puzzles; not FP2), or North Pole Village | EML-13 Q3 | **Heart of Firepeak** |
| D9 | Record `ACTION` as `commit_method` for panel and action-button answers (analytics only, grading unchanged) | EML-13 Q4 | **Yes** |
| D10 | Accept ADR-076 | EML-13 Q1 | Owner's call; its code is merged |
| D11 | Variant choice: keep the client choice for now, but record the served variant and hint count on the server (EML-19 G4); move the choice to the server with adaptive selection in Phase 5 | EML-01 Q5 | **Yes** |
| D12 | Admin may create a new puzzle instance in an existing Area through `authoring.publish` (Phase 4; satisfies DoD 9) | EML-07 Q2 | **Yes** |

### Can be deferred past the MVP

| # | Decision | Raised in | Recommendation |
|---|---|---|---|
| D13 | PRESS commit method | EML-13 Q2 | Defer; no MVP mechanic needs it |
| D14 | Treasure Cove stages from hybrid to physical | EML-13 Q5 | Defer; needs owner QA of feel |
| D15 | Mid-mechanic resume | EML-19 Q3 | Defer; "short, and a solved one stays solved" for the MVP |
| D16 | Region visit expiry or re-pin after content fixes | EML-19 Q5 | Defer; separate LAI 06 card |
| D17 | Question mechanics reference Question Studio pools (ADR-046 stays separate) | EML-07 Q3 | Keep separate; reference only |
| D18 | Puzzle content joins the export and `load_content` | EML-07 Q4 | Defer; separate ADR, not MVP |
| D19 | Creative mechanics record evidence | EML-07 Q5 | Keep none for the MVP |

## 9. Phase 1 plan (after D1–D6)

Each item is a separate ticket, branch, worktree and draft PR, with no behaviour change unless
stated. Unit tests only, by path; full suites only at merge readiness.

| Ticket | Agent | Scope | Depends on |
|---|---|---|---|
| EML-02 | LAI 01 | Descriptor fields on `PuzzleRules`; derive `SKILL_KINDS`, `PRESENTATIONS` and the other sets from it; read-only `describe(kind)`; optional `configSchemaVersion`; `entity_slots` closes the SORT and SHARE entity-check gap | D1, D2, D3 |
| EML-03 | LAI 01 | Per-kind declarative config schemas `{kind, version, bands}`, with a test that every shipped body validates | EML-02 |
| EML-04 | LAI 01 + LAI 06 | `client_attempt_id` migration and replay; server-recorded served variant and hint count | D4, D11 |
| EML-05 | LAI 01 | Client `MECHANICS` registry replacing the `if` chain; golden parity unchanged | EML-02 |
| EML-08 | LAI 02 (+ LAI 08) | `kind_schema` per puzzle kind; band filter and text limits for dict `ageBands`; publish action re-validates and checks `publish_content` | EML-03 |
| EML-20 | LAI 04 | `MechanicRuntimeAdapter` capability in `game/`; `mechanic.*` events as v1 minor, with golden vectors shared with Django; contract to LAI-17 first | D6, EML-02 |
| EML-21 | LAI 04 | World-bus listener isolation and extension dispose hardening (EML-19 G7) | none |
| EML-14 | LAI 03 | Record `ACTION` for panel and action-button answers | D9 |

Phase 2 (#112 route, sort and share in Treasure Cove), Phase 3 (the demo) and Phase 4 (the create
flow, interactive preview) are planned after Phase 1 merges. Phase 5 waits for #298, #309 and
AI-06.

## 10. Initial acceptance criteria for Phase 1

- Every existing body, pinned revision, content id, saved progress and reward is unchanged. The
  existing realm, puzzle, evidence and golden suites pass unmodified.
- `describe(kind)` returns a JSON-safe descriptor for all 10 kinds, and `SKILL_KINDS` and the
  other sets are derived from it, with identical values (test).
- Every shipped puzzle body validates against its kind's declarative schema and `band_problems`
  (test).
- A SORT or SHARE body naming an entity outside its Area is refused in authoring (test).
- A retried submission with the same `client_attempt_id` creates one attempt and one evidence row
  (test, after D4).
- The client registry dispatches all 7 playable kinds with no behaviour change, and a kind without
  an entry is skipped as today (test).
- `mechanic.*` events carry no correctness, and their golden vectors pass in TypeScript and Python.
- The admin editor renders enum, range and optional fields for every kind. Publishing an invalid
  body or publishing without `publish_content` is refused (test).
- Accessible routes give equal credit, and no new time limit, streak or punitive state appears.
- No AWS call, deployment, live AI call or deployed database change.

## 11. Risks

- **Review capacity:** LAI 12 is the reviewer for both P0 and EML. Phase 1 is eight small PRs;
  they queue behind the P0 reviews.
- **Shared file:** `AreaPuzzleLayer.tsx` is touched by EML-05 and EML-14, and the P0 navigation
  work also touches it. LAI 01 leads, and EML-14 rebases on EML-05.
- **#315 conflicts with `main`;** physical rotating tiles wait for it.
- **Database migration (D4):** local and CI only; deployed databases need a separate owner window
  (as D14 of the navigation work).
- **Cost:** usage is in overage until 11 December; Phase 1 tickets are kept narrow.
