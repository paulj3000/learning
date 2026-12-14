# Adventure Engine

## Purpose

The engine turns authored adventure templates into adaptive, replayable experiences. It controls correctness, progression, learning evidence, AI context, and world consequences.

## State-machine approach

Each adventure is a directed graph of typed steps.

Supported MVP step types:
- `NARRATIVE`
- `CHOICE`
- `NUMBER_INPUT`
- `ORDERING`
- `MATCHING`
- `SHORT_RESPONSE`
- `CREATIVE_CHOICE`
- `REFLECTION`
- `WORLD_CHANGE`
- `COMPLETE`

AI may vary presentation inside a step but may not create unauthorized step transitions.

**Where correctness is evaluated.** Through Phase 36, `validateStepAnswer`/
`getNextStepId` ran entirely in the browser (`src/features/adventures/engine/`),
trusted only because the web client itself shipped that code. As of Phase
37 (docs/DECISIONS.md ADR-012), a graded step's answer is checked by
the server, which applies the same deterministic engine rules (today
Django's answer endpoint, LAI-0601, ported against golden vectors) and is
the one that writes the session's resulting current step. The rule "AI never decides
correctness" is unchanged — this only moves *where* the same deterministic
application code runs, from a context the caller can edit to one it
cannot. `WORLD_CHANGE`'s always-`not_applicable` auto-advance and the
terminal `COMPLETE` transition remain client-driven for now; see ADR-012
for why closing those is separate, later work rather than part of this
pass.

## Step contract

```ts
interface AdventureStep {
  id: string;
  type: AdventureStepType;
  objectiveIds: string[];
  presentation: PresentationSpec;
  allowedActions: AllowedAction[];
  validator: ValidatorSpec;
  transitions: TransitionRule[];
  hintPolicy: HintPolicy;
  aiPolicy?: AIPolicy;
  fallback: FallbackPresentation;
}
```

## Adaptation

Adaptation should be modest and explainable:
- reduce the number of choices;
- add narration;
- show manipulatives or visual groups;
- lower number magnitude;
- break a task into smaller steps;
- increase hint specificity;
- provide a worked example using different values;
- offer a creative route when exact correctness is not necessary.

Do not silently jump children far above or below their selected age band.

## Hint ladder

1. Encouragement and restatement.
2. Attention cue.
3. Strategy hint.
4. Partial scaffold.
5. Guided completion.

Supported completion still counts as participation, but should not be recorded as independent mastery.

From Phase 27, each rung also selects the AI Tutor Engine's strategy for
that rung (`src/features/tutor/strategy.ts`): encouragement, guiding
question, hint, switch of representation, explanation. The rung is chosen by
this ladder in application code; the model is told which strategy to use and
a reply that uses a different one is rejected. The authored hint text for
the rung is always what the child sees in the hint panel, with or without
AI - a tutoring turn only varies how Chatty says it aloud alongside.

Rung 4 ("partial scaffold") also puts an authored manipulative beside the
step for skills that have one, drawn from the Phase 22 interaction library
(`src/features/tutor/content/representationAids.ts`). It is a way of looking
at the idea, not a second test of it: nothing about it is recorded, graded,
or able to advance the adventure, and it appears on rung 4 whether or not
the AI call happened.

## Example adventure: Repair the Moonlight Bridge

### Goal
Help Pirate Pip repair a bridge before the moon rises.

### Skills
- counting sets;
- addition within age-appropriate range;
- comparing lengths;
- following ordered instructions.

### Flow
1. Inspect the broken bridge.
2. Count missing planks.
3. Choose bundles totaling the needed number.
4. Order planks shortest to longest.
5. Read or listen to three repair instructions.
6. Place the final plank.
7. Persist `BRIDGE_REPAIRED` world change.
8. Unlock the path across Pirate Builder Bay.

### AI role
- vary Pirate Pip and Chatty's dialogue;
- produce hints at the requested hint level;
- narrate the visual consequence;
- generate a short parent summary from structured evidence.

### Deterministic role
- calculate correct totals;
- validate order;
- control transitions;
- award completion;
- persist evidence and world change.

## Adventure attempts: entry, continue, start over, play again (ADR-085)

The entry gate (LAI-ADV-LIFECYCLE-01) asks the child before any attempt opens. Django is the
authority (`lai/apps/game_sessions/lifecycle.py`, routes in `lifecycle_views.py`), child-scoped and
deny by default. Contract version 1:

| Route (under `children/{id}/adventures/{slug}/`) | Body | Result |
|---|---|---|
| `GET entry/` | | The entry state below; no side effects |
| `POST entry/start/` | `requestId` | 201: the first attempt. 409 `not_new` |
| `POST entry/continue/` | `requestId`, optional `sessionId` | 200: the open attempt. 409 `no_open_attempt`, or `stale_session` when `sessionId` is not the open attempt. An invalid checkpoint: 201 with `recoveredFromSessionId` |
| `POST entry/start-over/` | `requestId`, `sessionId` | 201: the confirmed attempt is ABANDONED (kept) and a new one opens. 409 `stale_session`, `no_open_attempt`, `coop_attempt` |
| `POST entry/play-again/` | `requestId` | 201: a new attempt; completions kept. 409 `attempt_open`, `not_completed` |
| `POST entry/checkpoint/` | `sessionId`, `attempt`, `checkpointId`, optional `requestId` | 200: the open attempt's scene checkpoint. 409 `stale_attempt` |

The entry state is `{version, adventureSlug, title, state, actions, openSession, completionCount,
attemptCount, lastCompletedAt, lastActivityAt, mayStartNew}`:

- `state` is NEW, IN_PROGRESS, COMPLETED or COMPLETED_WITH_ACTIVE_REPLAY.
- `actions` is `[START]`, `[CONTINUE, START_OVER, GO_BACK]` or `[PLAY_AGAIN, GO_BACK]`. START and
  PLAY_AGAIN are left out when `mayStartNew` is false (band, unlocks, published); a saved attempt
  can always be continued or started over. An attempt is open only while ACTIVE: adventure
  sessions are never paused.
- `openSession` is `{id, attempt, status, currentStepId, startedAt, lastActivityAt, checkpoint:
  {stepId, doneStepIds, valid}, checkpointId, objectives, score: {stepsDone, correctAnswers,
  hintsUsed}}`, or null.

A POST answers `{entry, session, created, replayed}` where `session` is the `sessions/{id}/step/`
body. A refusal answers `{code, entry}` so the client can show the choice again. A repeated
`requestId` returns the first result with `replayed: true`. Go Back is client-only. World changes,
rewards, the scoring ledger, mastery, quests, unlocks and the place checkpoint are per child and
never reset by an attempt. The dialog's narration is four authored speech lines (`adventure-entry-*`, `apps/speech/adventure_entry_speech.json`, seeded by `manage.py seed_adventure_entry_speech_lines`). The legacy start routes are unchanged unless
`LAI_LIFECYCLE_START_BACKSTOP` is on; the launch point accepts `{"validateOnly": true}`.

## Co-op sessions (household only)

See `docs/DECISIONS.md` ADR-006 and `docs/DATA_MODEL.md` `CoopSession`. Two
children under the same `ParentProfile` can share one adventure instance.
Only step types with an unambiguous, conflict-free merge rule are
coop-eligible in v1: `NUMBER_INPUT`, `ORDERING`, `MATCHING`, and
shared-construction `WORLD_CHANGE` steps (for example, placing a plank in a
specific slot). `CHOICE`, `SHORT_RESPONSE`, `CREATIVE_CHOICE`, and
`REFLECTION` stay single-child even inside a coop session, since they
represent one child's own answer or idea rather than a shared construction —
the other child's client shows a presence signal ("child B is answering"),
never the response itself, and that step's evidence is recorded only against
the child who answered.

**Conflict resolution:** each shared slot is claimed atomically by whichever
child's validated action reaches the engine first. A second child's action
targeting an already-filled slot is rejected server-side; that client
re-renders the already-updated `CoopSession.sharedState` rather than
surfacing an error. No client ever overwrites another child's already-valid
contribution.

**Implementation (Phase 17, `src/features/adventures/useAdventureSession.ts`
+ `src/features/coop/`):** correctness and transitions stay completely
untouched by coop status — `validateStepAnswer`/`getNextStepId` never take a
`coopSessionId`. The only addition is that, whenever a coop-eligible step
(`isCoopEligibleStepType`, `src/features/coop/types.ts`) is answered
`correct` while a `coopSessionId` is present, `useAdventureSession` fires a
fire-and-forget call to `claimCoopSlot` keyed by that step's own `id` —
same "never gates `advance`" invariant as every existing AI/companion call
in that function. The slot claim is a server operation (today
`lai/apps/game_sessions/coop.py`) rather than a plain session update,
specifically so it can lock the session row (`select_for_update`) while it
checks that exact slot — the actual mechanism behind "first write wins,
second write rejected, not surfaced as an error." One
adventure is wired end-to-end as the proof: "Repair the Moonlight Bridge"
(`src/features/adventures/content/repairTheMoonlightBridge.ts`), whose
`count-planks` (`NUMBER_INPUT`), `order-planks` (`ORDERING`), and
`bridge-repaired` (`WORLD_CHANGE`, literally "placing a plank in a specific
slot") steps are the first real coop-eligible slots in the codebase. No
adventure content had to change — the mechanism is generic across any
coop-eligible step type in any adventure once a `coopSessionId` is passed
in.

## World entry points (Phase 9+)

Starting with `docs/ROADMAP.md` Phase 9, an adventure can also start from a
`WorldInteraction` fired inside the explorable world
(`docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` section 8),
not only from a location's card/route. The flow:

```text
Child approaches an interaction zone in a Phaser scene
        -> world event bus emits an interaction-triggered event
        -> React checks WorldInteraction.requirements (pure, Phaser-free logic)
        -> if satisfied, the same startAdventureSession path used by the
           route-based flow begins
```

The Adventure Engine itself does not change: it does not know or care
whether it was entered by tapping a location card or by walking up to an
object in the world. Requirement checks (has the child unlocked this
location, is this adventure already complete) live in the world/object
registry, not inside a Phaser scene, so they stay unit-testable without a
rendering context.

### Step bindings (engine roadmap Phase 8)

A 3D region may also bind a *thing in the room* to an *option of a step*: a
portrait is `choose-hero`'s `hero-fox`, a carved stone is `wonder-wall`'s
`wonder-bees`, a row of seated plates is an `ordering` answer. That
relationship is declarative data, `AdventureStepBinding`
(`src/features/island-map/three/runtime/adventureStepBindings.ts`), carried
by a region's manifest or, until its region migrates, by
`castleChoiceBindings.ts` / `wonderWallBindings.ts`.

The engine still does not change, and the rule is the same one as above, one
level finer: a binding resolves to an option id the step already declares
and stops. Correctness, transitions, hints and mastery stay here. A binding
is always qualified by its adventure, because one portrait can stand for a
different option in each of two age bands' adventures.
`findAdventureBindingIssues` is the authoring check: an option a step does
not declare, or a step option no thing in the room stands for, is a failing
test rather than a runtime fallback.

