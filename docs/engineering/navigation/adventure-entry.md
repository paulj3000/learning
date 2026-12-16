# Adventure entry: one gate for resume, start over and play again

Status: Proposed with LAI-ADV-LIFECYCLE-01b (owner directive 2026-12-14). The section "Entry and
navigation" of the adventure lifecycle ADR (drafted by LAI-09 for LAI-ADV-LIFECYCLE-01, with its
number registered in LAI-ADV-LIFECYCLE-01a) carries the decision; this page is the working
reference. Django is authoritative for sessions and completion
(LAI-ADV-LIFECYCLE-01a, entry contract v1).

## The rule

Every adventure is entered through `AdventureEntryGate`
(`react/src/features/adventures/lifecycle/`). Nothing else starts, resumes or replays an adventure
session. A new adventure inherits the choice with no wiring of its own.

| Django's entry state | What the child sees |
|---|---|
| `NEW` | Nothing to ask: the adventure starts (`entry/start/`). |
| `IN_PROGRESS` | "Welcome back to ...!": Continue Adventure, Start Over, Go Back. |
| `COMPLETED` | "You finished ...!": Play Again, Go Back. |
| `COMPLETED_WITH_ACTIVE_REPLAY` | Continue Adventure, Start Over, Go Back, for that replay. |

- Start Over asks first: "Start this adventure from the beginning?", with "No, keep my place"
  focused and "Yes, start over".
- Go Back, Escape and the browser's Back button send nothing and change nothing.
- When Django says the child may not start a new attempt now (`mayStartNew` false: band, unlock,
  an adventure taken out of play), no Start or Play Again is offered: a finished adventure offers
  Go Back only, and a never-started one says calmly that it is resting.
- The adventure (a runner, a castle story, a story chapter's scene) mounts only after the choice
  is granted, inside `AdventureEntryContext`: `{ adventureSlug, decision, sessionId, attempt,
  requestId, openSession }`.

## Where the gate sits

- `routes/AdventurePage.tsx`: the one landing point for every adventure URL. Every launcher (a 3D
  object or NPC, an adaptive entrance, a world view, a Place page, a realm map, a portal, a region
  launch point) only links here through `adventureEntryHref` or `portalPath`. None of them starts
  a session first.
- The child Home dashboard's featured card (AP-05, `features/child-home/featured.ts`
  `featuredHref`): a staff-featured catalog Adventure (and Continue for one the child has open)
  links here through `adventureEntryHref`, with the Place slug Django sent in the home payload and
  `returnTo` the child's homepage; Django features an Adventure only when this gate would offer
  START (`may_start_new`). A featured 3D Area resolves through the destination registry
  (`resolveDestination`) for the child's band, so a band whose entry is an Adventure opens this
  page; Continue opens the 3D Area the child left open. It never starts a session
  (`adventureEntryGate.guard.test.ts` pins it).
- `features/story/StoryChapterRunner.tsx`: a story chapter's adventure scene (StoryPage and the
  castle's secret-door story).
- `features/island-map/three/extensions/castleTale/CastleTaleCompanion.tsx`: the castle's inline
  tale and Painted Words; Go Back closes the panel instead of navigating.

Exceptions, each named in the guard test with its reason:
- a co-op join (`?coop=`) joins the sibling's shared session and skips the dialog (agreed with
  LAI-09; the server refuses lifecycle actions on a co-op attempt);
- the Writing Room creates its session only when a finished story is saved, so there is never an
  attempt to continue (a product decision is requested);
- none for region launch points: they send `{ "validateOnly": true }` (`checkLaunchPoint`), which
  runs every launch rule and opens no session, then open the Adventure page.

## How it is enforced

1. At runtime: `useAdventureSession` and `useDjangoAdventureSession` play only the attempt the gate
   granted for the same adventure (its `attempt` number is Django's `openSession.attempt`). The Django runner opens it with `getStep(sessionId)` and the
   classic runner reads it with `getActiveSession`, failing closed if the open attempt is another
   one. Neither ever starts a session.
2. Statically: `react/src/test/adventureEntryGate.guard.test.ts` fails on any use, outside its
   allowlist, of `resumeOrStartSession`, the step runner's start route, a launch-point start or
   an entry decision.
3. On the server (LAI-09): the old start routes can be told, by `LAI_LIFECYCLE_START_BACKSTOP`,
   to refuse a silent replay of a completed adventure once this client is merged.

## Safety of a choice

- One operation at a time: a second tap while one is in flight is ignored, and every button is
  disabled meanwhile.
- One request id per choice, kept when the same choice is retried after a failure, so the server
  answers a repeat with the first result (`replayed`).
- A 409 means the state changed elsewhere (another tab): the gate reads it again and asks again,
  saying "Your adventure changed in another place."
- A refresh reads the state again. A signed-out parent is sent to sign in by the app's
  session-expiry handling and returns to the page; nothing was changed, so nothing is lost.

## Continue in a 3D scene (agreed with LAI-11, LAI-ADV-LIFECYCLE-01c)

- `continue`: the attempt checkpoint, then a portal arrival, then the saved world checkpoint, then
  the entry.
- `start`: a portal arrival, then the saved world checkpoint, then the entry.
- `start-over` and `play-again`: the entry only. Attempt saves are ignored; persistent world state
  (a repaired bridge, unlocks) is never reset.
- The engine validates the chosen spot and falls back to the entry checkpoint (`SpawnFellBack`).
- Attempt-scoped writes carry `{ sessionId, attempt, requestId }`, so the server can refuse a late
  write from an earlier attempt.

## Accessibility

The dialog is `role="dialog"` with `aria-modal`, named by its title and described by its body. It
keeps focus inside (Tab wraps), gives it back when it closes, and focuses the safe first choice.
Each choice has an icon and a large touch target (`min-h-16`). The body is read aloud through the
speech line ids in `copy.ts` (`adventure-entry.*`), with the text as the caption when no recording
exists. No time limit, no pressure wording and no em dashes.
