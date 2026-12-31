# Owner decision package: ADR-091 to ADR-096 (Deep Space Nine engines)

Prepared by LAI-10 for the Production Readiness Initiative (Trello #589). Baseline `main` 2e096f48.

**Nothing here is accepted.** Every ADR below stays at the status the registry
(`docs/DECISIONS.md`) shows until the owner says otherwise. This document only organizes the
decision, the alternatives, a recommendation, the consequences, the affected tickets and the
current adoption, so the owner can decide in one sitting. Adoption facts come from
`docs/status/ds9-adoption-audit.md` (PR #632).

Registry state found while writing this (to be corrected by the owner's decision, not by this PR):

| ADR | Registry status | Decision text lives in | Inconsistency |
|---|---|---|---|
| 091 QPE | Proposed | `docs/DECISIONS.md` | none |
| 092 NBDE | **Reserved** | `docs/nbde/ADR-092-nbde.md` (its header says Proposed) | registry row says Reserved, the text says Proposed |
| 093 LWE | Proposed | `docs/DECISIONS.md` (it names `docs/lwe/ADR-093-lwe.md`, which does not exist) | dangling reference |
| 094 OIE | Proposed | `docs/DECISIONS.md` | the body of the entry says "Status: Reserved" |
| 095 LAE | Proposed | `docs/DECISIONS.md` | none |
| 096 CAPE | Proposed | `docs/cape/ADR-096-cape.md` | none |

A common point first: none of the six engines has a production on/off flag of its own. They are
safe because they are additive and either read-only (QPE journal, LAE analytics), gated by content
(NBDE needs a published release, LWE needs a published profile), or unmounted. Section "Common
recommendation" proposes one rule for all six.

## ADR-091: Quest and Progression Engine service boundary (qpe.v0)

- **Decision (as written).** `QuestProgressionEngine` is the single public coordinator for quest
  availability (computed, never stored), prerequisites (delegating to `engine.conditions_hold`),
  start and completion (delegating to `services`), circular-dependency detection, and a
  server-built quest journal at `children/{id}/quest-journal/`. Scoring, world-state persistence,
  navigation, adaptive learning and DAD stay with their owners.
- **Alternatives.** The ADR records none. Plausible ones: leave logic in each realm's code (status
  quo, duplicated prerequisites); fold the engine into `apps.progression`.
- **Recommendation: accept the boundary, not the full integration.** It is additive, has about 60
  dedicated tests, and the journal is live. Accept it as "the" coordinator only with the condition
  that realm gameplay is migrated to it (today it still uses `apps.quests.services` directly) as a
  separate, tracked step.
- **Consequences if accepted.** New realm quests call the engine; `complete_objective` gets a
  client or is removed; the four adapter stubs (WSE, ALE, EML, DAD) stay stubs until their NGE ADRs
  are decided.
- **Current adoption.** Journal mounted; registry has prerequisites for Treasure Rush, North Pole
  and Firepeak only; six realms have none.
- **Tickets.** QPE-00 to QPE-05 pass; QPE-06 to 09 and QPE-13 deferred.

## ADR-092: NPC Behavior and Dialogue Engine (nbde.v1)

- **Decision (as written).** The NPC Manager (`apps/npcs`, `features/npc-manager`) *is* the NBDE; no
  competing runtime. It owns identity, personas, variants, placements, behaviour state machine,
  dialogue, NPC-local flags and relationships, and immutable releases. QPE, LWE and NGE connect
  through one adapter module each.
- **Alternatives.** The ADR records none (its text says no competing runtime is introduced).
  Plausible ones, mine and not in the ADR: a second NPC runtime beside the manager; keeping the
  legacy `features/npc` module indefinitely.
- **Recommendation: accept**, and fix the registry row (Reserved to Proposed to Accepted). The
  owner's decision on #519 already prefers the centralized NPC placement architecture, so this ADR is the
  record of it.
- **Consequences.** The legacy `features/npc` content path (Welcome Harbor, Pirate Builder Bay,
  Wonderwild, Dragon's Sanctuary, Fossil Ridge, Bolt's, Clockwork) needs a migration plan with
  justified exceptions, and the unused LWE, QPE and NGE adapters either get a caller or are
  documented as contracts only.
- **Current adoption.** Mounted in Treasure Rush, North Pole, Firepeak and Castle; legacy elsewhere.
- **Tickets.** NBDE-00 and its status file; LAI-NPC series; CAE-04 (Pip, Quill, Orion looks, #609).

## ADR-093: Living World Engine (lwe.v0)

- **Decision (as written).** A presentation-only engine: world clock (FIXED, SIMULATED, REAL,
  AUTHORED; FIXED is the safe default), day/night cycle driving the existing lighting, event
  scheduler, a validated `RealmEnvironmentProfile` published through Django Admin and served read-only
  at `/api/v1/living-world/profiles/`, and ports for NBDE and QPE. Built on `game/src/environment`.
  No per-child state is stored. A realm with no published profile is unchanged.
- **Alternatives (ADR "Rejected").** A server-side simulation with polling; per-realm bespoke
  lighting and weather; a second game engine (prohibited by ADR-020).
- **Recommendation: accept the contract, and make acceptance conditional on one realm proving it
  byte-identical when off.** Today nothing mounts it. Package 2 of the Production Readiness work
  integrates it in Pirate Builder Bay behind a default-off flag; accept after that evidence and
  Owner QA, not before. The ADR text should also drop its reference to `docs/lwe/ADR-093-lwe.md`
  and the claim of built-in realm profiles (see the audit, section 4).
- **Consequences.** Clock time is presentation only; no progression, reward or unlock may read it
  (to be enforced by a test in package 5). A published profile is the production switch, so the
  runbook (package 4) must say who may publish one.
- **Current adoption.** None mounted; the API answers 204 for every realm.
- **Tickets.** LWE-00 to LWE-24; LWE-19 realm migration matrix; LWE integration (package 2).

## ADR-094: Object Interaction Engine (oie.v0)

- **Decision (as written).** An opt-in engine capability, `oie.interactableRegistry`: one registry of
  focus-eligible objects, a focus system emitting typed events, components that register
  themselves when the capability is installed first, and a React prompt overlay plus
  `useInteractAction`. No answers or correctness cross it.
- **Alternatives.** The ADR records none. The context describes the status quo: five independent
  interaction patterns (chests, collectibles, doors, triggers, carry).
- **Recommendation: accept the engine contract as opt-in, and defer any claim of realm adoption.**
  The registry is installed only in Treasure Cove and the prompt UI only in the dev playground.
  Adopting it per realm is gameplay work (LAI-11's area) and should not be bundled into this
  decision. Fix the status line in the body.
- **Consequences.** `InteractionType` is a closed union; new object categories need a minor-version
  bump. Adventures that add the capability must list it before the components it integrates.
- **Current adoption.** Registry in Treasure Cove; no prompt UI in any realm; no Django side (the
  acceptance matrix's "Django service registry" claim is unsupported).
- **In flight (LAI-11, draft PR #642, head 55408b2e).** An observation-only Pirate Builder Bay
  adapter behind `VITE_LAI_OIE_ENABLED` (default off). It would be the first realm adoption, but
  as an observer, not a replacement for the bay's own focus path. Known limit: the bay's focus is
  decided by ray cast and OIE's by nearest radius, so the two can disagree about which object is
  focused. That disagreement is why the recommendation above still holds: accept the contract as
  opt-in, and decide adoption per realm separately. (Reported by LAI-11; not verified here.)
- **Tickets.** OIE-00; OIE-05 to 14 and 18 to 22 deferred; OIE-27 (LAE tie-in).

## ADR-095: Learning Analytics Engine (LAE)

- **Decision (as written).** A new `apps.analytics` app aggregating from `SkillEvidence` and
  `SkillProgress` (no second mastery store), with subject summaries, daily learning history,
  deterministic recommendations, staff effectiveness views, and APIs under
  `children/{id}/analytics/`. Child-owned models, no raw answers, deleted with the child.
- **Alternatives (ADR "Rejected").** A second mastery model; a separate analytics microservice (needs
  an unapproved spend, ADR-019 G7); extending `scoring.insights`.
- **Recommendation: accept.** It is mounted, tested, child-isolated and never writes progress. Keep
  the open items O1 to O6 as tracked follow-ups. Do not tie acceptance to AI summaries (O6).
- **Consequences.** The parent dashboard depends on it; any change to `SkillEvidence` semantics
  must keep the signal working. It needs the privacy review in package LAI-13 (data minimization is
  stated; legal review is the owner's step).
- **Current adoption.** Mounted, realm-agnostic. The separate AI Adventure Engine is gated and has
  no client caller; that is not part of this ADR.
- **Tickets.** LAE-00; O1 to O6.

## ADR-096: Content Authoring and Publishing Engine (CAPE)

- **Decision (as written).** A coordination layer over ADR-047 `ContentRevision`: one generic
  `ContentRegistryEntry` (engine id, kind, stable id), lifecycle, validation, publication and rollback
  coordination for every authorable type. It does not replace per-app authoring.
- **Alternatives (ADR "Rejected").** A full CMS platform; coordination fields on `ContentRevision`;
  a registry table per engine.
- **Recommendation: accept as architecture, and record that it currently serves CAE only.** No realm
  publish path uses it (`regions/*_publish.py` do not import it) and it has no API or client;
  `validation_hook` and `dependency_hook` are deferred. Adopting it for realm content is a
  separate decision with real regression risk and should not be hurried before mid-February.
- **Consequences.** Until adopted for realms, "CAPE publishes everything" must not appear in release
  or QA documents.
- **Current adoption.** Admin, two commands and CAE publishing only.
- **Tickets.** CAPE-00 to CAPE-08 (CAPE-08 blocked on LAI-0805).

## Common recommendation (all six)

1. Accept the contracts as additive engine boundaries; do not accept any of them as "adopted" in a
   realm until its row in the adoption audit shows a production caller and tests.
2. One activation rule: a DS9 behaviour reaches children only through a flag or published content
   that is **off by default**, with a test that off is byte-identical. Package 4 writes the
   runbook and the kill-switch test for this.
3. Correct the registry rows and bodies listed above in the same PR that records the owner's
   decision.
4. None of this activates scoring, rewards or economy (separate owner tracks), and none changes the
   NGE flags.

## What the owner is asked to decide

| # | Question | Options | Recommendation |
|---|---|---|---|
| 1 | ADR-091 | Accept boundary / accept with migration condition / defer | Accept with the realm-migration condition |
| 2 | ADR-092 | Accept / defer | Accept, fix registry row |
| 3 | ADR-093 | Accept now / accept after the Pirate Builder Bay evidence / defer | After evidence |
| 4 | ADR-094 | Accept as opt-in / defer | Accept as opt-in, no adoption claim |
| 5 | ADR-095 | Accept / defer | Accept |
| 6 | ADR-096 | Accept as CAE-only today / require realm adoption first | Accept as CAE-only today |
