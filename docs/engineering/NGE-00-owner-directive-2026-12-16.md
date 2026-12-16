# NGE-00: Next-Generation Engine Development (owner directive, 2026-12-16)

Status: owner directive, recorded verbatim by the agent manager so that agents can read the
requirements for each system. Coordination card: NGE-00 (https://trello.com/c/NPrs5uVP).
Manager notes are at the end and are not part of the directive.

---

## 1. Mission

Begin the next major development phase of Learning Adventure Island by completing and centralizing four additional systems:

1. Adaptive Learning Engine (ALE)
2. World State and Checkpoint Engine (WSE)
3. Educational Mechanics Library (EML)
4. Dynamic Adventure Director (DAD)

The four foundational engines have completed their latest integration cycle: Game Engine, AI Engine, Navigation Engine, Asset Engine.

The owner will be conducting Owner QA independently while this development takes place.

The objective is to establish eight centralized core systems that provide a scalable, reusable architecture for all current and future realms, adventures and educational experiences.

Do not rebuild functionality that already exists. Audit, consolidate, standardize, extend and integrate existing implementations wherever possible.

## 2. Agent assignments

| Agent | Assignment | Operating mode |
|---|---|---|
| LAI-09 | Adaptive Learning Engine | Active |
| LAI-10 | World State and Checkpoint Engine | Active |
| LAI-11 | Educational Mechanics Library | Active |
| LAI-12 | Dynamic Adventure Director | Active |
| LAI-13 | Owner QA defect resolution | On demand |
| LAI-14 | Architecture, integration and code review | On demand |
| LAI-15 | Reserve | Standby |
| LAI-16 | Reserve | Standby |

LAI-14 shall perform the initial architectural coordination and shared contract definition before returning to on-demand operation.

LAI-13 shall remain available for Owner QA defects but shall not perform unrelated development unless authorized.

Do not activate LAI-15 or LAI-16 without owner authorization.

## 3. Mandatory initial audit

Before substantial implementation begins:

- Review the current GitHub repository.
- Review existing Trello tickets, including completed, in-progress, blocked and future-development tickets.
- Review open pull requests and existing feature branches.
- Identify existing implementations associated with each of the four systems.
- Identify duplicate or overlapping functionality.
- Identify existing ADRs, architectural decisions and owner decisions.
- Determine actual implementation maturity and remaining work.
- Identify dependencies on the four foundational engines.
- Identify potential conflicts with Owner QA.
- Establish shared interfaces and architectural boundaries.
- Reuse existing Trello tickets rather than creating duplicates.

Do not assume previous completion percentages or estimates are accurate. Verify them against the repository.

LAI-14 shall coordinate this audit and establish a shared architectural contract for all four development agents.

Proceed with non-blocked development without waiting for unnecessary owner approvals. Escalate only material architectural decisions, security concerns, conflicting owner requirements or genuinely blocking issues.

## 4. Owner QA isolation

The owner is independently conducting Owner QA on the current integrated system. Protect the established Owner QA baseline.

Requirements:

- Identify and record the exact Owner QA baseline commit.
- Do not modify the Owner QA branch without authorization.
- Do not introduce unfinished features into Owner QA.
- Create independent feature branches or worktrees for each system.
- Use isolated development and test databases.
- Never modify the owner's QA database.
- Never modify a production database.
- Preserve existing adventure functionality and child progress.
- Keep new functionality behind feature flags where appropriate.
- Maintain backward compatibility with existing adventure definitions.
- Do not merge into dev, main or the Owner QA baseline without explicit owner authorization.
- Do not deploy without separate owner authorization.

Recommended feature branch names, unless suitable branches already exist:

- `feature/adaptive-learning-engine`
- `feature/world-state-engine`
- `feature/educational-mechanics-library`
- `feature/dynamic-adventure-director`

Do not impose a project-wide feature freeze. Development shall continue independently of Owner QA.

## 5. LAI-09 — Adaptive Learning Engine

### Objective

Create a centralized educational intelligence system responsible for understanding what each child knows, what they are learning and what educational experiences should be presented next.

### Required capabilities

- Individual child learning profiles.
- Educational subject and skill taxonomies.
- Age-appropriate learning objectives for children ages 3–8.
- Skill mastery tracking.
- Knowledge gap identification.
- Learning performance history.
- Difficulty recommendations.
- Adaptive challenge recommendations.
- Educational hint recommendations.
- Recognition of repeated mistakes.
- Recognition of demonstrated understanding.
- Curriculum alignment.
- Learning objective progression.
- Parent-facing educational progress data.
- Cross-realm educational progress.
- Support for deterministic, non-AI fallback behavior.

### Architectural requirements

- Centralize existing educational assessment and adaptation logic.
- Use the AI Engine for approved AI-assisted operations.
- Do not introduce independent AI provider integrations.
- Maintain server-authoritative learning records.
- Enforce tenant and child-profile isolation.
- Integrate with the existing Question Studio and scoring systems.
- Distinguish educational mastery from gameplay scores.
- Provide standardized interfaces that the Educational Mechanics Library and Dynamic Adventure Director can consume.

The Adaptive Learning Engine shall recommend educational objectives and difficulty. It shall not independently control game navigation, rendering or adventure execution.

## 6. LAI-10 — World State and Checkpoint Engine

### Objective

Create a centralized system responsible for persistent game-world state, adventure lifecycle management, checkpoints and restoration of player progress.

### Required capabilities

- Persistent child-specific world state.
- Adventure session state.
- Quest progression.
- Checkpoints.
- Safe spawn and respawn locations.
- Adventure completion tracking.
- Adventure continuation.
- Adventure restarting.
- Persistent environmental changes.
- Realm and region unlock state.
- Persistent collectible and achievement state where applicable.
- Recovery after disconnection or browser closure.
- Cross-realm state consistency.
- Idempotent state transitions.
- Versioned state schemas.
- Compatibility with existing saved progress.

### Adventure lifecycle requirements

When a player selects an adventure:

- If the adventure has never been started, start normally.
- If the adventure is in progress, present Continue, Restart and Go Back.
- If the adventure has been completed, present Restart and Go Back.
- Continue shall restore the appropriate saved progress.
- Go Back shall return to the originating screen without changing adventure state.
- Restart shall affect only the intended adventure state.
- Restart shall not unintentionally erase educational mastery, earned achievements or unrelated world progression.
- Any destructive or ambiguous reset behavior must be explicitly documented and approved.

### Architectural requirements

- Consolidate existing world-state, checkpoint and adventure lifecycle functionality.
- Reuse existing adventure session models and world-change mechanisms.
- Integrate with the Game Engine and Navigation Engine.
- Preserve server-authoritative progression.
- Prevent cross-child and cross-tenant state access.
- Establish a clear distinction between adventure-local state and permanent world state.
- Ensure database migrations preserve existing records.
- Review Welcome Harbor bridge state, Firepeak progression and other known world-state edge cases as architectural regression scenarios.

Do not modify the owner's QA environment while investigating these scenarios.

## 7. LAI-11 — Educational Mechanics Library

### Objective

Create a centralized, reusable library of educational gameplay mechanics that can be incorporated into any realm or adventure without duplicating implementation logic.

Educational mechanics should feel like gameplay rather than conventional worksheets presented inside a game.

### Required educational mechanics

Prioritize reusable implementations for: counting; number recognition; addition and subtraction; number sequencing; shape recognition; color recognition; object classification and sorting; pattern recognition; memory challenges; matching activities; letter recognition; phonics; spelling; vocabulary; reading comprehension; spatial reasoning; basic problem-solving.

### Required gameplay integrations

Support educational challenges involving: jumping between platforms; collecting appropriate objects; selecting correct paths; opening treasure chests; repairing structures; activating switches; navigating obstacle courses; interacting with NPCs; solving environmental puzzles; completing multi-stage challenges.

Follow existing gameplay standards, including the requirement that adventures introduce jumping.

### Architectural requirements

Each reusable mechanic shall support a standardized definition containing:

- Unique mechanic identifier.
- Mechanic version.
- Supported age ranges.
- Educational subject.
- Educational objective.
- Required skills.
- Difficulty levels.
- Configurable challenge parameters.
- Required assets.
- Required interactions.
- Completion conditions.
- Scoring integration.
- Hint support.
- Accessibility requirements.
- Educational outcome reporting.

Integrate with:

- Game Engine for gameplay execution.
- AI Engine for approved question and content generation.
- Asset Engine for asset resolution.
- Navigation Engine for approved transitions.
- Adaptive Learning Engine for challenge selection and educational outcomes.
- World State Engine for persistence.
- Dynamic Adventure Director for orchestration.

Do not create a separate game engine inside the Educational Mechanics Library.

Do not duplicate movement, collision detection, physics, camera controls, NPC systems, scoring or asset-loading functionality.

Create a documented mechanic registration interface so future mechanics can be added without modifying unrelated engine code.

## 8. LAI-12 — Dynamic Adventure Director

### Objective

Create a centralized orchestration system that selects and adapts educational adventure experiences based on each child's progress, abilities and current world state.

The Dynamic Adventure Director should make Learning Adventure Island feel like a personalized educational adventure rather than a fixed sequence of disconnected activities.

### Required capabilities

Dynamic adventure selection; educational objective selection; personalized challenge selection; difficulty adaptation; multi-stage adventure orchestration; branching adventure paths; alternative challenge selection; context-aware NPC interactions; context-aware hints; adventure pacing; replayable adventure experiences; selection of appropriate registered educational mechanics; realm-specific content restrictions; prerequisite enforcement; adventure completion coordination; recovery from unavailable content or AI services.

### Integration responsibilities

The Dynamic Adventure Director shall consume: Adaptive Learning Engine recommendations; World State and Checkpoint Engine state; Educational Mechanics Library registrations; existing adventure definitions; Game Engine capabilities; Navigation Engine routes; Asset Engine capabilities; AI Engine services.

The Director shall orchestrate existing capabilities rather than reimplement them.

### Safety and determinism

- AI-generated recommendations must pass existing child-safety controls.
- AI must not directly manipulate authoritative child progression.
- AI must not directly issue unauthorized database mutations.
- Adventure plans must be validated against registered mechanics, assets, routes and content.
- Provide deterministic fallback adventure selection.
- Prevent impossible or unsolvable adventure configurations.
- Prevent circular adventure dependencies.
- Prevent bypassing realm unlock requirements.
- Prevent inappropriate educational difficulty.
- Do not introduce time pressure, manipulative rewards or addictive engagement mechanisms.
- Preserve the ability to complete adventures when AI services are unavailable.

The Director may initially develop against mock implementations of the other three systems using agreed shared contracts.

## 9. Shared architecture

| System | Responsibility |
|---|---|
| Game Engine | Gameplay execution, movement, physics and interactions |
| AI Engine | AI operations, provider abstraction and AI safety |
| Navigation Engine | Navigation, transitions and routing |
| Asset Engine | Asset registration, management, licensing and resolution |
| Adaptive Learning Engine | Educational understanding and learning recommendations |
| World State Engine | Persistent progression and state restoration |
| Educational Mechanics Library | Reusable educational gameplay components |
| Dynamic Adventure Director | Adventure orchestration and personalization |

Avoid circular dependencies. Use explicit, versioned interfaces where appropriate. All authoritative mutations must pass through existing authorization, tenancy and persistence boundaries. Use the existing Django, React, Three.js, PostgreSQL and Cognito architecture. Do not introduce unnecessary frameworks, infrastructure or external services. Document major architectural decisions through ADRs.

## 10. LAI-13 — Owner QA support

LAI-13 is reserved for defects identified during Owner QA. When activated: review the reported defect and reproduction steps; identify the responsible existing system; reproduce the issue in an isolated environment; implement the smallest appropriate correction; add targeted regression coverage; update the corresponding Trello ticket; submit a pull request; notify the agent manager when the fix is ready for review. Owner QA defects take priority over new functionality. Do not automatically merge defect fixes. Return to standby when no assigned defects remain.

## 11. LAI-14 — Architecture and integration

LAI-14 shall: coordinate the initial architectural audit; establish shared contracts; define ownership boundaries and dependency direction; identify architectural duplication; coordinate database migration ownership; review cross-engine compatibility; review security and tenant isolation; review completed pull requests; identify integration conflicts; prepare the eventual combined integration candidate; verify that the existing four foundational engines remain operational.

Activate LAI-14 only when architectural decisions, reviews or integration activities are required. Do not perform continuous status polling.

## 12. Development phases

**Phase 1, audit and contracts:** determine existing implementation maturity; identify reusable functionality; define architectural boundaries; establish shared interfaces; update Trello; produce a dependency map; establish implementation priorities.

**Phase 2, parallel implementation:** LAI-09 ALE, LAI-10 WSE, LAI-11 EML, LAI-12 DAD against agreed contracts.

**Phase 3, cross-engine integration:** integrate the three supporting systems with the Dynamic Adventure Director. Validate: educational objective selection; registered mechanic selection; challenge execution; educational outcome reporting; world-state persistence; adventure continuation and restarting; dynamic adventure progression; cross-realm consistency; tenant isolation; AI service fallback behavior.

**Phase 4, reference implementation:** select an appropriate existing adventure as an integration demonstration. It should prove that:

1. The child enters an adventure.
2. The Adaptive Learning Engine identifies an appropriate educational objective.
3. The Dynamic Adventure Director selects a registered educational mechanic.
4. The Game Engine executes the challenge.
5. The Asset Engine supplies approved assets.
6. The AI Engine provides approved assistance when applicable.
7. The World State Engine persists progress.
8. The Navigation Engine handles transitions.
9. Educational results update the child's learning profile.
10. The child can leave, return and continue correctly.

All eight systems must cooperate without duplicating functionality. Do not migrate every existing realm during this phase. Establish a repeatable adoption pattern first.

**Phase 5, release readiness:** complete implementation documentation; complete targeted and integration testing; resolve architectural findings; update Trello; prepare an integration report; identify remaining owner decisions; prepare pull requests for owner-authorized merging.

## 13. Claude credit conservation

Credit conservation is a major operational requirement:

- Maintain only four continuously assigned development agents.
- Activate LAI-13 and LAI-14 only when needed. Keep LAI-15 and LAI-16 on standby.
- Do not repeatedly audit the entire repository.
- Share initial audit findings between agents.
- Avoid duplicate investigations and redundant implementations.
- Avoid continuous polling of GitHub or Trello.
- Use concise status reports.
- Limit context to relevant files and architectural documents.
- Reuse existing documentation and implementation plans.
- Batch related changes.
- Coordinate before modifying shared files.
- Do not automatically spawn additional agents.
- Stop completed agents rather than allowing them to perform unnecessary work.

Use targeted tests during development. Coordinate resource-intensive test suites through the integration agent to avoid simultaneous execution and memory consumption. Do not sacrifice correctness, child safety, security or required regression coverage to conserve credits.

## 14. GitHub and Trello management

Keep GitHub and Trello synchronized with actual implementation status. For each system: identify existing epic and development tickets; update existing tickets; create missing tickets only when justified; assign the responsible agent; record dependencies, branch names, pull request numbers, implementation progress, test evidence, blockers and architectural decisions; identify Owner QA requirements.

Do not mark a system complete merely because code has been written. Distinguish between: implementation complete; code review complete; testing complete; integration complete; Owner QA complete; production ready.

## 15. Definition of done

Each system must satisfy the following before being recommended for integration:

- Architectural ownership is documented.
- Existing functionality has been consolidated where appropriate.
- Shared interfaces are documented and implemented.
- Required capabilities are implemented or explicitly identified as deferred.
- Existing functionality remains compatible.
- Child and tenant isolation are verified.
- Existing child progress is preserved.
- Relevant regression tests pass.
- Integration tests pass.
- Security requirements are satisfied.
- Child-safety requirements are satisfied.
- Trello accurately reflects development status.
- Pull requests are ready for owner review.
- Outstanding risks are documented.
- No unauthorized merges or deployments have occurred.

## 16. Production independence

The existing production-readiness initiative must remain independent of these four new systems. Do not make these new systems mandatory dependencies for the initial production release without owner approval. Do not delay Owner QA or production readiness because of unfinished next-generation development. If the new systems are not ready when the existing production candidate is ready, prepare them for a subsequent release.

## 17. Reporting requirements

Initial consolidated report: current verified status of each of the four systems; existing functionality that can be reused; remaining development requirements; architectural dependencies; agent assignments; feature branches; existing and newly required Trello tickets; estimated remaining development effort; risks and blockers; required owner decisions.

Subsequent consolidated reports: progress by system; completed tickets; pull requests; test results; remaining work; cross-engine dependencies; Owner QA defects requiring attention; active and standby agent status. Avoid unnecessary recurring reports or polling.

## 18. Authorization

Granted: audit GitHub and Trello; coordinate the assigned agents; create isolated development branches and worktrees; implement the four new systems; create and update development tickets; perform development and integration testing in isolated environments; commit and push changes to feature branches; create pull requests; conduct code reviews.

NOT granted: merge into dev or main; modify the Owner QA baseline; modify the owner's QA database; deploy to production; modify production infrastructure or databases; activate reserve agents without approval; override existing owner decisions.

## 19. Begin immediately

Activate LAI-09, LAI-10, LAI-11 and LAI-12. Activate LAI-14 for the initial audit and shared architectural contracts, then return it to on-demand operation. Keep LAI-13 available for Owner QA defects. Keep LAI-15 and LAI-16 on standby. Begin the audit, establish architectural contracts, update Trello and proceed with parallel development.

The ultimate objective is to deliver eight coordinated, centralized core systems while maintaining the stability of the existing product and allowing the owner to continue Owner QA independently.

---

## Manager notes (not part of the directive)

- **Development baseline:** `main` `f0b9f4a5`.
- **Owner QA baseline (owner decision, 2026-12-16):**
  - The target is `main` `f0b9f4a5`. All required CI checks passed on it: Typecheck, lint, unit
    test, build; Python, Django, PostgreSQL; End-to-end tests; Django tests and checks. Deploy
    jobs were skipped.
  - The owner updates their own QA environment and records the commit actually checked out
    before Owner QA starts.
  - Agents never touch the owner's QA checkout or database. All four initiatives stay isolated
    from this baseline.
- **Jumping (owner decision, 2026-12-16; this replaces the section 7 sentence "the requirement
  that adventures introduce jumping"):**
  - Jumping is a standardized capability, not mandatory in every adventure.
  - Appropriate platforming and exploration adventures should introduce or include it.
  - Educational, storytelling, reading and other non-platforming adventures need not.
  - Where jumping is used, an accessible alternative route or interaction is provided. Movement
    difficulty never blocks an educational objective.
  - Storykeeper Castle and the Storybook adventures are not changed only to add it.
  - EML supports reusable jumping-based challenges and non-jumping alternatives.
  - All jumping uses the centralized Game Engine.
  - Recorded in `docs/adventures/jumping-standard.md`, `docs/adventures/adventure-standard.md`
    and `CLAUDE.md`.
- **Existing owner decisions that still bind:**
  - D-AI-2: both adaptive selectors stay for the initial release.
  - #497: the Learning Journey is informational only, with no cross-age-band locks and no change to mastery.
  - #498: dashboard priority is Continue, then Featured, then Return, then Start.
  - ADR-053: no time limits.
  - G9 stays open.
- **Superseded:** the 2026-12-11 pause on EML expansion (ENG-V1-00) is superseded by this directive.
