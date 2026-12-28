# Adaptive Learning Engine (ALE), port `ale.v0`

Status: **Proposed, implementation in progress** (NGE owner directive 2026-12-16, §5; owner LAI-09;
ADR-086). This conforms to NGE contract v0 §5.1
([next-generation-engines.md](../engineering/integration/next-generation-engines.md), draft #532,
LAI-14). It sits behind `LAI_ALE_ENABLED`, which defaults to off. Nothing on the island calls it
yet, and the production release does not depend on it (directive §16).

D-AI-2 still holds: both existing adaptive selectors keep their behaviour
([ADAPTIVE_SELECTORS.md](ADAPTIVE_SELECTORS.md)). The contract classifies `education/director.py`
as ALE (a recommender), and ALE wraps it.

## 1. Ownership and boundary

- **Code:** `lai/apps/education/ale.py` (the port) and `ale_testing.py` (`FakeAle`).
- **Tests:** `lai/apps/education/tests/test_ale.py` and `test_ale_contract.py`.
- **Vectors:** `tests/contracts/ale-v0.json`.
- **Layering:** L2. ALE reads EML and WSE only through their v0 ports and never imports DAD. It
  adds no import edge between `education` and `game_sessions` (C1), and a test pins this.
- **ALE recommends an objective, a difficulty and a hint level.** It never controls navigation,
  rendering or adventure execution, never decides correctness, and writes nothing.
- **Mastery stays the source of truth.** ALE reads `SkillProgress` and `SkillEvidence`, which only
  server-graded answers write (`education.mastery.apply_evidence`). It adds no mastery rule.
- **Mastery and game score stay separate.** ALE imports nothing from `apps.scoring`, and a test
  pins this.
- **No AI and no new provider.** ALE makes no model call. A later AI-assisted operation would go
  through the AI Engine (`lai/apps/ai`) only.
- **Movement never counts as evidence** (owner decision, 2026-12-16). Evidence is a graded answer
  to an objective. Jumping and movement difficulty are not recorded, so they can't lower mastery
  or a recommendation.
- **Isolation.** Every child read goes through `for_child(child)`. The output carries objective
  codes and closed labels only: no child id, nickname, counts per answer, timestamps or free text.

## 2. Interface (contract `ale.v0`)

Every response carries `contract: "ale.v0"`, `source` (`"ENGINE"` or `"FALLBACK"`), `reason` (a
fallback code, otherwise null) and `adaptiveEnabled` (null when the flag is off, because nothing
is read). Additive fields are a minor change.

### `learner_state(child, *, now=None)`

Returns `{contract, source, reason, adaptiveEnabled, skills, gaps, realms}`. There is one entry
in `skills` for each curriculum skill in the child's age band, in curriculum order, then one for
each other catalog objective the child has practised or a caller offers:

| Field | Meaning | Reused from |
|---|---|---|
| `objective` | The catalog `LearningObjective` code | `director.skills_for_age_band`, then the catalog |
| `subject` | The objective's subject, or null when not in the catalog | `catalog.LearningObjective.domain` |
| `prerequisites` | Skill ids, for objective progression | authored curriculum |
| `realms` | Realms or regions the evidence came from, for cross-realm progress | `learning_profile._realms_by_objective` |
| `status` | `LOCKED` to `MASTERED`, with prerequisites and read-time review decay | `director.mastery_summaries` |
| `errorPattern` | `NONE`, `STALLED`, `NEEDS_SUPPORT` or `INCONSISTENT` (cumulative) | `SkillProgress.error_pattern` |
| `recentSupport` | Over the last 5 answers: `NONE`, `INDEPENDENT`, `MIXED` or `NEEDED_HINTS` | the tutor's rule |
| `repeatedMistake` | True when the last 3 answers on this skill were all wrong | new |
| `understanding` | `EMERGING`, `DEVELOPING` or `SECURE` | new, from status and recent support |
| `history` | Over the last 5 answers: `{independent, supported, missed}` | new, `SkillEvidence` |
| `curriculum` | Curriculum alignment: `{bands, realms, inBand}`, the age bands and islands of the active authored adventures whose steps practise the objective | `catalog.AdventureStep.objective_ids` |
| `progression` | Objective progression: `{ready, next}`. `ready` is false while the prerequisites are not known (`LOCKED`); `next` lists the objectives in `skills` that build on this one | authored curriculum prerequisites |

`gaps` lists the skills with a repeated mistake, `NEEDED_HINTS` support, or a `STALLED` or
`NEEDS_SUPPORT` pattern.

`realms` is cross-realm progress, read-only: one `{realm, objectives, known}` per realm the child
has evidence from, in name order, where `known` counts the objectives there that are `PROFICIENT`
or `MASTERED`.

`curriculum`, `progression` and `realms` are information only (`nge.v0` §4.1 rule 5). No
consumer, DAD included, may use `ready`, `inBand` or `realms` to lock, hide or refuse access:
access stays with NV3 and NV4, and the Journey stays informational (#497).

**One status mapping.** How a status is read ("known", the need weight, the difficulty target,
the tutor level, the milestones and the parent-facing order) lives once, in
`apps.education.ale_levels`. Mastery's review decay, the director, Question Studio, the AI tutor,
the learning profile, scoring and ALE all read it (ADR-086, decision 6). `test_ale_levels.py`
pins each caller's outputs and refuses a new copy of "known". `ale_levels` is the vocabulary
module of `nge.v0` §4.1 rule 5: any layer may import it because it imports only the standard
library, and a test parses it to keep it that way.

### `adaptive_enabled(child)` (additive, minor)

`learner_state(child)["adaptiveEnabled"]`, read from the gate alone: the flag and the parent's
switch (N3), at most one query, never the evidence. `True` means ALE adapts. `False` means the
parent switched adaptive play off. `None` means ALE cannot say: its flag is off, or the database
is unavailable. A caller treats only `True` as on. DAD uses it to decide whether its bounded AI
selection may run (W-3, #539), so a selection never pays for a full evidence load just to read
one switch. `FakeAle.adaptive_enabled` gives the same answers.

### `recommend(child, request, *, now=None)`

`request` is `{"objectives": [skill codes], "mechanics": ["<family>:<kind>"]}`, in the caller's
preferred order. The result is the learner state plus
`recommendation: {objective, difficulty, startingHintLevel, reasons}`.

- **Known objective codes** (contract §5.1): the catalog's `LearningObjective` codes, which are the
  codes evidence is written under, plus the curriculum's skills.
  - Curriculum skills keep their age bands: one outside the child's band is never added.
  - Any other catalog objective the child has practised, or a caller offers, gets its own entry.
    The catalog records no prerequisites for it, so its status is the mastery rule on the child's
    own counters, with review decay.
  - Evidence under a code outside the catalog is ignored, never guessed.
- **Candidates:** the offered objectives, plus the objective codes of each offered mechanic, read
  through the EML v0 port (`apps.regions.mechanics.definition(id).skill_codes`, contract §5.3).
  An unknown mechanic, an EML port that is off or absent, or a code outside the catalog
  contributes nothing, and the reason is `MECHANICS_UNRESOLVED`.
  - **Probed locally against #530 at `b80a48eb`,** with the 33 exported catalog codes loaded:
    8 of 8 registered mechanics resolve.
- **Objective:** among the in-band candidates that are not `LOCKED`, the one with the highest need
  weight (`director.need_weights`). A repeated mistake wins a tie, and after that the caller's
  order decides.
- **Difficulty:** `EASY`, `MEDIUM` or `HARD` through `question_studio.adaptive.target_for`. After a
  repeated mistake it aims one rung easier.
- **`startingHintLevel`** (nge.v0, owner decision N1: 0 or 1):
  - 0 normally;
  - 1 after a repeated mistake or a stall.

  A supported correct answer ends the run of misses, so the next start is unaided again.
  Independent evidence, the only kind that raises mastery, can always be earned.
- **`reasons`:** `NEEDS_PRACTICE`, `REPEATED_MISTAKE`, `KEEP_PRACTISING`, `VIA_MECHANIC`,
  `MECHANICS_UNRESOLVED` or `NO_CANDIDATE`.

### Reading a `lai.mechanic-outcome` v0 record (contract §5.3)

`ale.read_outcome(record, *, known=None)` reads one record as EML builds it after the server
grades. It is read-only: it writes nothing and makes no database query, and the record carries no
child data. Writing evidence is the consumer's job, described below.

- It refuses (`InvalidOutcome`, which names the field and never the value) anything that is not
  exactly the v0 shape:
  - the nine keys, and no others (a child id, answer, submission, config or text is refused);
  - `contract` `lai.mechanic-outcome`, `version` 0;
  - a `<family>:<kind>` id and a semver version;
  - one of the step engine's four outcomes;
  - skill codes in code form;
  - `supportLevel` an integer from 0 to the step engine's hint ceiling (5);
  - a server attempt id;
  - a time with a zone.
- It returns `{mechanicId, attemptRef, observedAt (UTC), evidence, unresolved}`. `evidence` has one
  `{objective, result, supportLevel}` per skill code, with the outcome as the evidence result
  (`correct` becomes `CORRECT`, and so on). A `not_applicable` outcome stands for no evidence, as
  the evidence services treat it. With `known` (the catalog codes), a code outside the catalog
  goes to `unresolved` instead and is never guessed.
- The outcome values and the support ceiling are defined in ALE, so it imports no engine. A test
  pins them to the step engine's values (`apps.adventures.engine`), which EML reports.
- `FakeAle.record_outcome(child, record)` feeds a record through the same reader, so DAD can drive
  the fake with outcome records.
- Vectors: `ale-v0.json` `outcomes`. The tests also run EML's `eml-v0.json` `outcomeRecord`
  vectors once #530 is on the branch; locally against `4f8041f6` they all pass, as do records
  built by EML's own `outcome_record`.

### Consuming delivered records: idempotent evidence (`education.outcome_evidence`)

EML delivers each record after the grading transaction commits, through
`apps.regions.mechanics.subscribe`. Records come from puzzle attempts, chest attempts and
adventure step answers; replays never emit. ALE subscribes `outcome_evidence.consume` itself in
education's `AppConfig.ready`, and only when EML's port is installed. Shape agreed with LAI-11 at
#530 `773dea0a`; LAI-10 confirmed that #538 leaves the three evidence writers unchanged.

- The existing writers (`record_puzzle_evidence`, `record_attempt_evidence`,
  `record_step_evidence`) stay authoritative and run inside the grading transaction. A delivered
  record therefore usually finds its evidence already written.
- `attemptRef` (`puzzle-`, `chest-` or `step-` followed by the attempt's UUID) is the idempotency
  key. The consumer locks that attempt row and writes only what is missing, never a second row:
  - a puzzle or chest attempt holds one row (its one-to-one link);
  - a step answer (`AdventureAction`) holds one row per objective, matched on its session, the
    objective and the time the answer was recorded.
  A second delivery of the same record writes nothing.
- A record that names a different objective from the attempt's existing row is a `MISMATCH`. It
  writes nothing and is logged without data. The rules that also apply:
  - only catalog codes are written;
  - `not_applicable` is no evidence;
  - an unknown or malformed `attemptRef` is refused before the database.
- Every row is written by `services.write_outcome_evidence`, so all evidence writes stay in
  `services.py`, as the guard test in `game_sessions` requires. Mastery moves through
  `apply_evidence` on that new row only.
- The child comes from the attempt row, never from the record, so a record can only write to its
  attempt's own child (tested across families).
- Behind `LAI_ALE_ENABLED`, which is off: while it is off, the consumer reads and writes nothing
  (zero queries).
- The parent's adaptive setting (N3) does not stop evidence. Recording what a child did is not
  adaptation, and the existing writers ignore N3 the same way.
- `consume` never raises. A database failure is logged with no child data.

### Deterministic fallback

Each fallback case gives the same answer every time: the first offered objective, `EASY`,
starting hint level 0, and empty reasons, skills and gaps.

| `reason` | When | What is read |
|---|---|---|
| `DISABLED` | The flag is off | Nothing at all (pinned: 0 queries) |
| `ADAPTIVE_OFF` | The parent turned adaptive play off | The preference only. `adaptiveEnabled` is false |
| `UNAVAILABLE` | A database error | Logged by exception type only (ADR-025) |

On N3 (approved by the owner 2026-12-16): ALE honours the parent's `adaptiveEnabled` behind its own
flag (`ADAPTIVE_OFF`). The production selectors (the Question Studio chest pick, the director and
the React variant selector) honour it too, with no flag: that fix is the separate draft PR #535.

### Fake and vectors

- `apps.education.ale_testing.FakeAle` is the in-memory port for consumers' tests: `answer`,
  `set_adaptive`, `learner_state` and `recommend`.
- It folds answers with the same pure mastery functions and decides with the same pure core
  (`build_skills`, `choose`) as the real port.
- `tests/contracts/ale-v0.json` is answered by both the fake and the real port
  (`test_ale_contract.py`), so the fake can't drift from the engine.

## 3. Directive §5 coverage

| Capability | State |
|---|---|
| Individual learning profiles | `learner_state` |
| Subject and skill taxonomies | `subject` and `objective`. The curriculum stays authored content |
| Age-appropriate objectives, ages 3 to 8 | The age band filters the skills (Sprouts, Pathfinders, Explorers) |
| Skill mastery tracking | Reused (`education.mastery`) |
| Knowledge gaps | `gaps` |
| Performance history | `history` (recent). Full history stays in `SkillEvidence` |
| Difficulty and adaptive challenge recommendations | `recommend` |
| Hint recommendations | `recommendation.hint` |
| Repeated mistakes | `repeatedMistake` |
| Demonstrated understanding | `understanding` |
| Curriculum alignment and objective progression | `curriculum` (authored bands and islands per catalog objective, `inBand`) and `progression` (`ready`, `next`), plus `prerequisites` |
| Parent-facing progress data | Per skill, codes and labels only, no transcripts. A parent view is not added yet: existing views stay unchanged until the owner approves a route |
| Cross-realm progress | Per skill `realms`, and the top-level `realms` summary (objectives and known count per realm), read-only |
| Deterministic, non-AI fallback | `source: "FALLBACK"` |
| AI through the AI Engine only | No AI used. Any later use goes through `lai/apps/ai` |
| Question Studio and scoring integration | Reuses Question Studio's difficulty ladder. Scoring is read-only from mastery, and ALE does not read scoring |
| Centralize existing logic | **Done for the mappings:** six copies of "known" and four per-caller tables are one ALE-owned table, `ale_levels`, with behaviour pinned. The two selectors stay (D-AI-2) |
| Interfaces for EML and DAD | `ale.v0` port, `FakeAle` and vectors (contract §5.1 and §5.5). DAD consumes it. EML mechanic ids are accepted, and the skill-family mapping is a gap. No HTTP endpoint (contract §5: in-process ports) |
