# My Living Island — Consolidated Product & Development Specification

**Project:** Learning Adventure Island (LAI)  
**Proposed epic:** MLI-00 — My Living Island  
**Proposed priority:** P1 — High, future release  
**Status:** Proposal / owner review required  
**Date:** December 31, 2026  
**Target release:** Proposed V1.2 — A World of Your Own (post-launch expansion), or a separately authorized vertical slice  
**Revision:** Consolidated specification — original product requirements plus feasibility, implementation and rollout review (December 31, 2026)  
**Decision status:** Proposal. No release date, scope activation, merge or deployment authorized.

> **Product vision:** Every child gets a persistent, personal 3D island that becomes a living representation of what they have learned, discovered and created across Learning Adventure Island.

## 1. Executive summary

My Living Island is a personal home world for each child. Rather than simply completing an adventure and receiving a score or badge, a child returns to an evolving island where their accomplishments produce meaningful, visible changes.

For example, completing an appropriate Treasure Cove quest could unlock a lighthouse improvement. Completing a literacy adventure in Storykeeper's Castle could open the child's library. A science adventure in Wonderwild Forest could make a pollinator garden available.

The feature connects existing and future LAI realms into a cohesive educational universe. The island is a new destination within LAI, not a replacement for Welcome Harbor, Realm Explorer, or existing adventures.

My Living Island should encourage exploration, creativity, intrinsic motivation and reflection. It must not create pressure through daily maintenance, streaks, currencies or permanent loss for inactivity.

### 1.1 Consolidated recommendation and feasibility

**My Living Island is a strong P1 strategic feature, with a constrained initial implementation rated low-to-medium complexity and the complete vision rated medium-to-high complexity.** The most important architectural investment has already been made: learning outcomes, persistent child progression, game rendering, authored content, interaction, environment effects and NPC systems are centralized. This proposal uses those systems to deliver a new destination, not another foundational engine.

Begin with one reusable 3D template, fixed construction sites, curated asset variants and a single end-to-end Treasure Cove → lighthouse demonstration. Expand that foundation into a feature-rich personal world after the relevant integration and Owner QA gates are satisfied.

The full initial product vision (home, lighthouse, library, garden, workshop, museum and plaza) is retained. A prototype, a Phase 1 foundation and a broader initial release are distinct milestones: Phase 1 need not ship every location as a fully functional educational activity.

A future V1.2 release could group My Living Island, Museum of Discoveries and living-world transformations under the theme *A World of Your Own*. This is a proposed product grouping, not a committed release or change to existing production priorities.

## 2. Product objectives

- Give every child a welcoming, persistent world they can personalize.
- Make learning accomplishments visible through meaningful environmental changes.
- Connect Realm → Adventure → Quest progression across the entire product.
- Give children a reason to revisit previous discoveries and explore new subjects.
- Provide a spatial, interactive learning portfolio that parents can explore.
- Reuse LAI's existing centralized engines rather than recreate their capabilities.
- Support future creative tools, educational simulations and seasonal expansions.

### 2.1 Core experience loop

Explore a Realm → solve a meaningful educational problem → receive verified learning evidence / quest completion → return to My Island → discover an available improvement → choose or complete an authored project → see a permanent, visible transformation → reflect on the accomplishment.

The experience should support both immediate gratification from an adventure reward and longer-term optional projects. The latter must use authentic learning interactions, not arbitrary playtime, repeat visits or accumulation of a new currency. Exploration and cosmetic enjoyment remain worthwhile even when no new educational activity is available.

**Design principle:** Learning makes the island grow. Children should see the result of what they have learned, not feel that they must maintain or earn access to a home.

## 3. Initial child experience

A child selects **My Island** from the child home dashboard. A corresponding navigation entry may appear alongside the existing Realms experience (subject to owner approval and the existing navigation architecture). The product feature is called **My Living Island**; the proposed short child-facing navigation label is **My Island**.

A friendly, original island caretaker introduces the island. For the first vertical slice, a short authored introduction (or approved static caretaker presence if assets and runtime support permit) is sufficient; progress-aware dialogue, visitors and routines are expanded in Phase 3.

Suggested introduction:

> This is your island! As you explore new places, discover things and help others, we'll find wonderful ways to make it your own.

The starting island is already attractive and welcoming, containing:

- A small cottage and a dock.
- A central plaza with safe, accessible paths.
- A quiet garden and a few friendly animals.
- Predefined locations for future buildings and improvements.
- A clear route back to the existing realms and home dashboard.

All essential areas must be accessible without jumping. Jumping may be used for optional exploration, following the established LAI movement and accessibility rules.

The child can leave at any time, visit a realm, return to the island, or simply explore. My Living Island does not replace the existing adventure lifecycle or navigation priorities.

### 3.1 Common template, individual islands

Every child initially enters the same approved base template with child-specific progression and choices. Render the template with the existing Three.js scene host and centralized movement, camera, collision, asset and interaction capabilities. The island is a logical per-child instance of the authored template, not a separate server process, generated terrain, permanent duplicate scene or public shared world.

Fixed landmark slots and accessible paths are authored in advance. Children can select approved variants (for example a lighthouse roof color, a flag or a plant type) rather than place arbitrary objects on terrain. Freeform terrain editing, dynamic navigation meshes and physics-based construction are explicitly deferred.

The island must remain pleasant even at the starting stage. Undeveloped sites invite curiosity rather than implying failure or neglect.

## 4. Example educational journey

The following examples illustrate proposed content and unlock mappings. They are not claims that these mappings already exist.

| Existing realm | Learning experience | Proposed island improvement |
|---|---|---|
| Treasure Cove | Help Pirate Pip recover treasure; practice mathematics and problem-solving | Lighthouse near the harbor |
| Storykeeper's Castle | Restore storybook pages; practice reading and storytelling | Personal library and story exhibits |
| Wonderwild Forest | Observe bees, flowers and pollination | Pollinator garden with butterflies and bees |
| Firepeak | Investigate materials, heat and energy | Invention workshop |
| North Pole | Practice patterns, sequencing and simple engineering | Seasonal decorations and a keepsake exhibit |

The examples above are content proposals; their eligibility, age-band suitability and actual quest availability must be verified on current main.

Additional cross-curricular ideas for later authored projects:

| Learning domain | Island manifestation |
|---|---|
| Mathematics and geometry | Construct an original bridge, house or lighthouse through counting, shapes, measurement and sequencing |
| Literacy and creative writing | Restore a library shelf, display approved personal stories and contribute to a storybook exhibit |
| Science and environmental education | Grow a garden, restore a habitat, observe pollinators and attract ecosystem wildlife |
| Geography and exploration | Discover a lookout, map exhibit or additional authored landscape; unlock optional exploration routes |
| Logic and problem-solving | Restore village structures or help a character complete a practical improvement |
| Art and design | Curated home, plaza or studio decorations and approved creative displays |

No particular exercise or improvement is presumed to be implemented today. Learning challenges must use age-appropriate objectives and verified server-side results.

### Example: Riley's first visit and return

1. Riley enters My Living Island and meets the caretaker.
2. Riley explores the dock, cottage and plaza.
3. Riley travels to Treasure Cove through existing navigation.
4. Riley completes the eligible treasure quest.
5. The server verifies completion through the existing authoritative progression services.
6. On returning, the caretaker announces that a lighthouse project is available.
7. Riley chooses one of several approved lighthouse appearances.
8. The lighthouse appears beside the harbor.
9. Riley can explore it and see the original discovery reflected in the island.
10. After refreshing or signing in on another supported device, the lighthouse remains.

The same process can be repeated for later adventures. Returning children retain previous improvements; replaying an adventure must not duplicate a building or reward.

### Example: building a lighthouse in three stages

1. **Undeveloped:** A safe, visible landmark site exists beside the harbor. The child can explore it without being blocked from the island.
2. **Eligible / optional construction activity:** The relevant adventure is completed and verified. The child is offered an approved appearance and, in an expanded version, an authored counting, shape or measurement challenge. Any new learning outcome is graded by the existing authoritative mechanics, not by the client.
3. **Completed:** The selected lighthouse appears at the authored site and remains across visits. If the approved Living World capability is enabled, it can illuminate the harbor at night.

Phase 1 demonstrates the direct cross-realm unlock. A multi-stage construction activity is an optional extension once the mechanics and quest contracts are ready, not a requirement for the first demonstration. An equivalent non-jump interaction must be available.

### Example: a developed island

After exploring several realms, Riley's island might contain:

- A lighthouse that lights the harbor at night.
- A library displaying Riley's original stories.
- A garden explaining pollination and plant growth.
- An invention workshop displaying experiments and constructions.
- A museum containing discoveries from multiple realms.
- Seasonal decorations and keepsakes.

Over time, the island becomes a unique visual record of Riley's learning journey.

## 5. Proposed island locations

| Location | Educational purpose | Initial or future |
|---|---|---|
| My Home | Personalization and a welcoming base | Initial |
| Harbor and Lighthouse | Navigation, geography, counting and measurement | Initial |
| Library | Reading, writing, vocabulary and storytelling | Initial |
| Botanical Garden | Plant life, pollination, habitats and ecosystems | Initial |
| Invention Workshop | Materials, physics, engineering and design | Initial |
| Museum of Discoveries | Learning artifacts, review and exploration | Initial |
| Central Plaza | Celebrations, navigation and meeting characters | Initial |
| Observatory | Astronomy, patterns, geometry and measurement | Future |
| Wildlife Sanctuary | Animal behavior, habitats and conservation | Future |
| Art Studio | Creative expression and visual learning | Future |
| Weather Station | Weather observation, measurement and science | Future |
| Music Pavilion | Rhythm, patterns and creative education | Future |
| Market | Counting, arithmetic and resource allocation through age-appropriate simulations | Future |

Suggested layout:

```text
                      My Home
                         |
      Library -------- Central Plaza -------- Observatory
                       /      |      \
                 Gardens    Museum    Workshop
                         |
                   Harbor / Dock
                         |
                      Lighthouse
```

The layout is illustrative. Final dimensions, spawn points, accessibility routes, object locations and asset selection need an authored scene manifest and owner approval.

### 5.1 Landmark delivery and expansion

Phase 1 prepares five predefined landmark sites/definitions: Lighthouse, Library, Botanical Garden, Invention Workshop and Museum of Discoveries. My Home, Harbor/Dock and Central Plaza are part of the welcoming base template, not five additional unlocks. Only the lighthouse needs a real cross-realm integration for the first demonstration. Phase 2 expands eligible content mappings, interaction and curated display functionality. A future village expansion can introduce additional bridges, workshops, cottages or restored buildings without duplicating the template architecture.

The Museum of Discoveries should ultimately show approved treasures, fossils, discoveries and creations from across Realms, preserving the relationship to the source adventure and learning evidence. It should not become a separate reward inventory or expose private parent metrics. The library can show approved story artifacts and the garden can show authored habitat improvements.

## 6. Persistent personalization

Initial customization should use curated templates and predefined attachment or placement points. The child may choose approved building colors, decorations, vegetation, flags and similar visual variations.

Requirements:

- Choices persist per child, not per parent account.
- All options reference approved, published content and licensed assets.
- Preview before confirming where appropriate.
- Offer a safe default and the ability to reset cosmetic choices.
- Never erase earned discoveries or learning progress when changing appearance.
- No custom uploads, arbitrary scripts, public marketplaces or stranger sharing in the initial release.
- Do not introduce coins, XP, levels, paid advantages or an additional economy. Preserve existing owner decisions on stars, achievements, Learning Points and mastery.

Future phases may introduce a constrained construction editor, more elaborate buildings, private creations and owner-approved family visits.

### 6.1 Persistence and display rules

- Permanent achievement-linked transformations are separate from editable cosmetic selections. A cosmetic reset restores appearance defaults, not the permanent island or the child's progression.
- Every visible variant is from a published, validated catalog; fixed slots have stable identities. Enforce one authorized improvement per single-occupancy slot.
- Existing eligible accomplishments may be evaluated when the child first visits or returns, without requiring replay. A historical backfill or deployed migration is a separate owner decision; do not grant duplicate rewards or silently alter existing evidence.
- Resolve templates and assets by stable references and version. An authored update must not orphan an earned improvement; provide a safe compatible fallback if content is retired or temporarily unavailable.
- Preserve child's existing privacy and deletion controls, including any applicable erasure and account deletion workflow. Do not add a separate permanent ledger that circumvents those controls.

## 7. The island as a living world

Reuse the Living World Engine to add:

- Gentle day/night transitions and environmental lighting.
- Seasonal decorations and appropriate ambient audio.
- Approved weather and atmospheric effects.
- Friendly wildlife and authored character visits.
- Persistent environmental transformations linked to child accomplishments.

Example: the lighthouse illuminates the harbor in the evening, the pollinator garden attracts butterflies, and the library displays completed stories.

The island must never deteriorate because a child has not logged in. No daily watering requirement, stamina system, forced visit, punitive reset, streak pressure or time-sensitive reward loss.

### 7.1 Runtime expectations

- Use the existing Living World environment profile, clock, lighting, weather, ambient and environmental event interfaces where adopted and approved.
- Prefer deterministic or authored transitions and read-time reconstruction rather than continuously simulating every child's island while they are offline.
- Wildlife and optional seasonal characters are presentation and authored interaction; their absence must never block required learning content.
- Reduced motion, low-performance device modes, resource cleanup and safe fallback presentation must remain available. Environmental effects must not interfere with visibility or essential movement.
- Day/night and weather may enter the initial release only after their approved engine adoption and device QA; a fixed safe daytime environment is a valid initial fallback.

## 8. Educational personalization

The Adaptive Learning Engine and Dynamic Adventure Director could offer optional projects that reflect a child's demonstrated knowledge or expressed interests.

Examples:

- A child interested in science might be offered a garden or observatory project.
- A child who enjoys storytelling might be offered a library exhibit project.
- A child who benefits from additional practice with number grouping might be directed toward an eligible mathematics adventure.

Recommendations are optional, must respect parent adaptive-learning settings, and must never misrepresent a child's abilities or permanently classify them.

A destiny, profession or learning style must not be assigned to a child. Every child remains free to explore all age-appropriate, available subjects.

### 8.1 Age bands, scoring and AI boundaries

Use LAI's established Sprouts, Pathfinders and Explorers age-band policies. Offer simpler, clearly guided interactions for younger children, with optional multi-step projects and more complex choices for older children. Follow existing accessibility settings and non-jump alternatives.

Educational correctness, eligibility, mastery and world-change commits are determined by verified deterministic application services. The optional ALE/DAD recommendation flow may use existing trusted evidence and authorized adaptive settings, but must have an authored fallback and must never generate arbitrary assets, progression state or executable content. No new AI provider or additional paid AI integration is required for Phase 1.

Movement, missed jumps and purely cosmetic activity must not be treated as educational failures or evidence of mastery. Preserve the existing scoring and economy decision gates.

## 9. Parent learning portfolio

The parent should be able to see the child's personal island and understand what its improvements represent.

Potential information:

- Island improvements completed.
- Realms explored and adventures completed.
- Discoveries and stories created.
- Related verified learning objectives and mastery milestones.
- Optional recommendations for suitable future activities.

Illustrative parent portfolio:

| Island discovery | Learning connection |
|---|---|
| Lighthouse | Counting, measurement and problem-solving |
| Butterfly garden | Pollination and plant life cycles |
| Library exhibit | Original story and literacy activities |
| Workshop | Scientific observation and materials |

The portfolio must use authoritative learning evidence, not infer mastery solely from owning an island object. Parent-only details, Learning Points and mastery information must not be exposed to child sessions or other families.

### 9.1 Parent viewing scope

Initial parent support is a read-only, authorized view of the selected child's portfolio and, once implemented, a view of their island. A parent can inspect the relationship between an improvement, its source accomplishment and documented learning evidence. A real-time parent/child co-op visit or interactive family guest session is a separate future design, with independent authorization and privacy review. Do not introduce public sharing or social features.

## 10. Existing engine reuse

| Existing system | Role |
|---|---|
| Centralized Game Engine / Three.js | Movement, rendering, interaction, collision and camera |
| World State and Checkpoint Engine (WSE) | Persistent state, safe arrival, checkpoints and restoration |
| Living World Engine (LWE) | Lighting, weather, seasonal presentation and environmental effects |
| Quest and Progression Engine (QPE) | Verified accomplishment and eligibility inputs |
| Adaptive Learning Engine (ALE) | Educational needs and optional recommendations |
| Dynamic Adventure Director (DAD) | Selection of appropriate activities using existing contracts |
| NPC Behavior and Dialogue Engine (NBDE) | Caretaker, structured memory, visitors and authored dialogue |
| Object Interaction Engine (OIE) | Interactable buildings, furnishings and improvements |
| Character and Avatar Engine (CAE) | Existing player appearance and character presentation |
| Educational Mechanics Library (EML) | Future educational interactions using approved mechanics |
| Content Authoring and Publishing Engine (CAPE) | Versioned authored templates and improvement definitions |
| Learning Analytics Engine (LAE) | Portfolio aggregation and verified learning evidence |
| Asset Library | Approved, licensed models, textures, sounds and dependencies |

The core engines have substantial implementation in the repository, but merged code does not certify runtime adoption, feature activation or Owner QA. Reconcile against current main and exact engine contracts before starting implementation.

### 10.1 Repository feasibility findings (December 31, 2026)

A read-only review of GitHub and Trello identified concrete reuse opportunities. Relevant PRs #538 (World State), #557 (Living World), #549 (NGE integration) and #561 (DS9 integration) were reported merged in the GitHub metadata reviewed. Subsequent DS9/CAE integration and re-land references are kept in section 17. Merge status alone does not establish that every feature is fully wired or authorized for release.

| System / source | Existing capability | Reuse assessment |
|---|---|---|
| `lai/apps/progression/models.py` | `WorldChange` is child-owned, append-only and unique by child, location and change key; records source session and payload. `WorldState` tracks discoveries and a last checkpoint. | Very high — use canonical progression and persistence rather than duplicate records. |
| `lai/apps/regions/models.py` | Authored 3D areas, scene data, spawn points and placements with stable identifiers. | Very high — reuse the existing region/scene contract where compatible; keep one base template. |
| `lai/apps/quests/models.py` | Child-scoped quest progress and completion data, with one progress record per child/quest. | Very high — read authoritative completed accomplishments through approved services. |
| `lai/apps/living_world/models.py`, `game/src/environment/livingWorld.ts` | Authored environmental profiles, clock, day/night, weather, seasonal/event support; active world-change keys can activate environmental events at scene load. Durable progression remains in the progression system. | Very high — personalize presentation using approved world-state inputs. |
| NPC Manager / NBDE | Authored placement, dialogues, behaviors, structured per-child conversation state and safe condition evaluation. | High — caretaker and visitors; verify runtime adoption and asset licensing. |
| `lai/apps/education/ale.py` and NGE ports | Read-only adaptive recommendations, deterministic fallback and existing mastery data. | High — optional recommendations after operational approval; not essential for prototype. |
| Game, asset, interaction and authoring systems | Shared movement, rendering, approved content, object interactions and publishing boundaries. | High — reuse existing contracts; audit scene-host adoption and runtime integration. |
| DAD and LAE | Eligible adventure selection and learning analytics. | Medium-to-high — later optional recommendation and portfolio features; verify use and permitted access. |

This is a feasibility review, not a complete code audit or a successful gameplay test. In particular, the existing `WorldChange` record does not itself implement a personal island or support mutable decoration choices; a thin projection and a narrowly scoped preference mechanism may be required. No source has been modified.

The project production-readiness record reviewed distinguished merged functionality from integration, Owner QA and production readiness. NGE flags were off by default and DS9 adoption/activation review was outstanding. Confirm current state at the exact implementation baseline, including the latest engine adoption evidence and approved ADRs, rather than treating this snapshot as a gate pass.

## 11. Proposed backend design

Create a small personal-island subsystem within the existing Django backbone, potentially `lai/apps/personal_island/` if the architecture audit confirms a new feature app is appropriate. Reuse the existing React navigation and Three.js runtime; do not build a separate client or independent foundational game engine, separate progression store, new scoring ledger or graph database.

Keep authored templates and improvement definitions in the existing content/publishing architecture when compatible. Django Admin should configure and preview approved templates, landmark mappings, asset references and publishing versions with existing authorization and licensing rules.

### Responsibilities

- Resolve the authenticated child's island and selected template.
- Read verified accomplishments through existing public service contracts.
- Determine which approved improvements are available.
- Persist the child's chosen visual options and approved placements.
- Provide a versioned island snapshot to the existing game host.
- Build a read-only parent portfolio from authorized sources.

### Suggested logical entities

The architect must first inspect existing models, WSE extensions and CAPE authoring contracts. Reuse equivalent entities rather than adding duplicate tables. The following names describe logical responsibilities, not final approved Django model names.

| Entity / projection | Responsibility |
|---|---|
| IslandTemplate | Authored base scene, safe spawn, approved slots and version |
| IslandImprovementDefinition | Published asset, site or structure, eligibility rule and display configuration |
| ChildIsland | Child-owned template assignment and persistent preferences, only if necessary |
| ChildIslandImprovement | Approved child-specific selections, if not represented by existing world-state records |
| IslandSnapshot | Read-only projection of template, visible improvements, options and safe entry |
| IslandPortfolio | Read-only aggregation linking accomplishments to verified educational information |

Prefer deriving unlocks and visible improvements from existing progression and world-change records. Persist only state that cannot be reliably derived, such as a child's selected appearance. Never maintain two competing sources of truth.

### Operational architecture and consistency

- Define a versioned server-authoritative island snapshot combining base template, completed/eligible improvements, preferences, approved asset references and safe entry/exit locations.
- Resolve eligible transformations on read from verified sources where practical. For writes, use existing progression APIs/transactions and idempotent requests; only create a new preference model if the current model cannot represent the selection safely.
- Preserve immutable earned changes independently from presentation state. Handle simultaneous requests and multi-device updates predictably, rejecting conflicting or stale slot selections or applying a documented safe concurrency policy.
- Do not trust client-supplied mastery, completion, arbitrary asset IDs, transforms or child identifiers. Keep parent read-only portfolio data on separately authorized routes and include only necessary fields in a child-facing snapshot.
- Reuse existing navigation, session grants, checkpoints and input/camera behavior; ensure legacy realms and all flag-off paths continue to function.
- Avoid per-child copied assets or background simulation processes. Reuse shared published content and existing asset delivery.
- Include normal project observability and safe non-sensitive error reporting. Do not log child free text or unnecessary personal information.

### Candidate API contracts

These are proposed capabilities, not prescribed final route names:

- Read current child's island snapshot.
- Read eligible improvements and curated appearance options.
- Place or activate an eligible improvement in its authorized slot.
- Change or reset one cosmetic selection.
- Read the authorized parent portfolio for the selected child.

Every write must validate child ownership, published content, allowed options, slot occupancy and authoritative eligibility. Writes and retries must be idempotent. The server never accepts client-provided quest completion, mastery or reward values.

### Integration sequence

```text
Existing adventure completion
         |
Existing server-authoritative progression and learning evidence
         |
Personal Island eligibility / projection service
         |
Authorized island improvement or cosmetic write
         |
Existing World State / published content contracts
         |
Versioned snapshot rendered by the existing Three.js game host
```

Use PostgreSQL and Django services; reuse existing infrastructure. No new external provider, paid AI call, live AWS operation or additional data category is authorized by this proposal.

## 12. Development phases and effort

The following reconciles the original full phased proposal with the feasibility review's narrower prototype and MVP. Each stage is a scope boundary, not an authorization; later ideas can be independently prioritized.

| Milestone / phase | Scope | Preliminary elapsed development estimate |
|---|---|---|
| Optional prototype (part of Phase 1) | Approved base template, one safe entry/exit, Treasure Cove → Lighthouse flow, persistent visual transformation on return | 3–5 working days |
| Phase 1 — Foundation / technical MVP | Personal island, versioned snapshot, child isolation, fixed slots, five landmark definitions, verified lighthouse unlock, curated appearance and repeat/cross-device persistence | 5–10 working days (approximately 1–2 weeks, inclusive of prototype) |
| Phase 2 — Initial content expansion | Interactive buildings, library/garden/workshop/museum demonstrations, curated decorations, museum exhibits and authorized read-only parent portfolio. Target at least three distinct learning-linked project demonstrations overall where feasible. | 1–2 additional weeks |
| Phase 3 — Living presentation | Caretaker and progress-aware NPCs, friendly wildlife, approved day/night and weather, seasonal events and non-coercive celebrations | 2–3 additional weeks |
| Phase 4 — Educational construction | Authored multi-stage construction tasks, experiments, ALE/DAD project recommendations and future village improvements | 3–5 additional weeks |
| Phase 5 — Creative and family expansion | Constrained island editor, larger creative tools and separately approved private family visits | 4–8+ additional weeks |

The prototype is not added on top of Phase 1. The first public feature release target is Phase 1 plus an owner-approved selection of Phase 2/3 content when ready, not a promise that all five phases are in V1.2. The earlier feasibility review's proposed three quests, four prominent areas, simple personalization and optional environmental presentation are retained as initial-release aspirations; the Phase 1 acceptance gate remains one actual end-to-end cross-realm demonstration. All five landmark definitions should be authored in Phase 1.

### Indicative Phase 1 work breakdown

| Workstream | Indicative engineering working days |
|---|---:|
| Architecture and dependency audit | 0.5–1 |
| Backend persistence, transformation rules and snapshot | 1–3 |
| Three.js scene, safe movement and navigation | 2–4 |
| Quest eligibility, initial educational interaction and landmark mapping | 1–3 |
| Integration, regression and security tests | 2–4 |

Workstreams can overlap; these figures should not be summed as elapsed wall-clock days. A working day is a conventional engineering day for planning, not a guaranteed number of agent-hours or a promise of completion. The estimate assumes accepted and usable engine contracts, suitable licensed 3D assets, no unresolved integration blockers and about three implementation agents plus independent review. New art commissioning, content writing, hosted acceptance, Owner QA, legal review and production approvals can extend the calendar schedule.

### Suggested agent work allocation (not assignments)

| Agent | Suggested responsibility |
|---|---|
| LAI-10 | Architecture and WSE/LWE integration; child-scoped island projection, persistence and consistency |
| LAI-11 | 3D scene host, navigation, accessibility, movement and object interactions |
| LAI-12 | Existing quest/progression integration, authored mapping, educational content and caretaker dialogue |
| LAI-09 | CAE and approved asset integration when needed; avoid dependency on unlicensed avatars |
| LAI-13 | Security/privacy boundary and deployment-readiness review as needed; no infrastructure changes authorized |
| LAI-14 | Independent exact-head review, integration/risk assessment, test evidence and consolidated Owner QA checklist |

No agent should begin this work at the expense of production-critical tasks. The owner must authorize new development, the specific design and subsequent merge and activation. A feature flag or separate worktree does not bypass these controls.

## 13. Trello-ready epic and child cards

### MLI-00 — My Living Island (Epic)

**Proposed list:** Backlog  
**Priority:** P1 — High  
**Objective:** Deliver a persistent, personalized 3D home world that reflects a child's verified educational journey across LAI.

**Initial milestone:** A child can enter a personal island, complete an existing eligible adventure, return and see an approved improvement persist across visits and devices. Siblings see entirely separate islands.

**Dependencies:** Existing centralized Game Engine and navigation, WSE, QPE/progression, published content and assets, child-session authorization, current privacy gates. Later phases use LWE, NBDE, CAE, OIE, CAPE, ALE/DAD and LAE as appropriate.

**Governance:** Owner-approved design before implementation. Feature flag defaults off. No production activation, merge, deployment, paid API calls, asset purchases or change to existing release scope without separate authorization.

### Proposed Phase 1 tickets

| ID | Title | Scope and acceptance |
|---|---|---|
| MLI-01 | Architecture and reuse audit | Identify existing models, public contracts, candidate routes, engine integration gaps and asset dependencies. Document decisions and avoid duplicate data stores. Owner approves design. |
| MLI-02 | Island template and published improvement definitions | Provide a safe, accessible template, predefined slots, stable identifiers and five approved landmark definitions. Reuse existing authoring and publishing paths. |
| MLI-03 | Personal island snapshot and authorization | Return a versioned child-scoped snapshot. Test parent, child-session, sibling and unrelated-family access boundaries. Do not expose private parent metrics. |
| MLI-04 | Verified improvement eligibility | Map approved quest or accomplishment identifiers to improvements; evaluate only trusted server state. Prevent forged unlocks, duplicate grants and cross-child effects. |
| MLI-05 | Cosmetic selection and persistence | Validate approved choices and occupied slots, persist selections, support cosmetic reset without deleting permanent progress, handle duplicate requests safely. |
| MLI-06 | 3D island host and navigation | Render the approved template through the centralized game host. Add the My Island entry, safe arrival and exit, desktop/touch accessibility and authored interaction anchors. |
| MLI-07 | Treasure Cove lighthouse vertical slice | Demonstrate existing adventure completion → verified improvement eligibility → selected lighthouse appearance → visible persistent transformation. Replay does not duplicate the improvement. |
| MLI-08 | Integration, safety, privacy and Owner QA | Verify default-off behavior, child isolation, persistence, accessibility, asset provenance, regression protection and release gates. |

### Proposed follow-on tickets

| ID | Title | Phase |
|---|---|---|
| MLI-09 | Library, Garden, Workshop and Museum reward/content demonstrations | 2 |
| MLI-10 | Interactive educational portfolio and parent-authorized island viewing | 2 |
| MLI-11 | Expanded curated decoration and object choices | 2 |
| MLI-12 | Island caretaker and progress-aware NPC dialogue | 3 |
| MLI-13 | Living-world day/night, approved weather and wildlife presentation | 3 |
| MLI-14 | Seasonal island themes and non-coercive celebrations | 3 |
| MLI-15 | Personalized project recommendations through existing ALE/DAD | 4 |
| MLI-16 | Educational construction and experiment vertical slice | 4 |
| MLI-17 | Private constrained creative tools and approved family access design | 5 |

Ticket IDs are proposed and must be reconciled with existing Trello cards and repository tracking before creation. Do not duplicate existing work.

## 14. Phase 1 acceptance criteria

- [ ] Feature flag is off by default; the existing product behaves unchanged while disabled.
- [ ] Each authorized child can enter their own base island when the feature is enabled.
- [ ] The island contains safe, accessible walking routes and a clear exit.
- [ ] Island improvements derive from verified, approved server-side accomplishments.
- [ ] At least one real cross-realm demonstration (Treasure Cove → lighthouse) works end to end.
- [ ] Five approved landmark sites or definitions are available for subsequent content mapping.
- [ ] Approved cosmetic selections render and persist correctly.
- [ ] Repeated requests and adventure replays do not duplicate improvements.
- [ ] Refresh, logout/relogin and supported cross-device access preserve state.
- [ ] Siblings and unrelated families cannot view or mutate one another's island data.
- [ ] Cosmetic reset does not remove discoveries, achievements, stars or mastery.
- [ ] No new score, currency, XP, level, leaderboard, coercive timer or mandatory daily activity is introduced.
- [ ] Existing game movement, realm progression, navigation, replay and scoring are unaffected.
- [ ] All assets used in the release have appropriate verified rights and meet asset budgets.
- [ ] Targeted backend, contract, frontend and regression tests pass under the project's approved testing process.
- [ ] Owner QA covers actual gameplay on desktop and supported touch devices.
- [ ] Feature activation and release occur only after separate owner approval. Activation in code (default on) was approved by the owner on 2026-12-31 ("go ahead and turn on MLI as LAI has not been launched"); release and deployment remain separate approvals.

### 14.1 Proposed Owner QA walkthrough (Phase 1)

Record each result (Pass/Fail/Blocked), exact main/QA commit SHA, feature-flag configuration, device and relevant defect ticket. Only the owner passes Owner QA; automated test results cannot substitute for this walkthrough.

| Test | Steps and expected result |
|---|---|
| MLI-QA01 — Flag off | Sign in as a parent and enter the child experience with the feature disabled. Verify current navigation/Realms and adventures are unchanged; no My Island access through direct routes. |
| MLI-QA02 — First visit | In an approved feature-enabled QA environment, select My Island for a child with no eligible improvements. Verify attractive starter template, safe arrival and authored introductory experience. |
| MLI-QA03 — Movement and exit | Walk around the cottage, plaza, garden and dock. Verify collisions, camera, touch controls and accessible non-jump paths; exit to the existing child home or Realms. |
| MLI-QA04 — Unavailable landmark | Inspect the lighthouse site before the relevant accomplishment. Verify it is not falsely granted and the child may explore freely. |
| MLI-QA05 — Cross-realm learning | Go to Treasure Cove and complete the approved eligible adventure. Return to My Island and confirm the authorized lighthouse option appears only after verified completion. |
| MLI-QA06 — Personalization | Select one approved appearance and confirm it. Verify the correct building appears at the fixed site and an unavailable option or arbitrary placement cannot be applied. |
| MLI-QA07 — Persistence | Refresh, leave/re-enter, sign out/in and use another supported device. Verify the lighthouse and selected appearance remain. |
| MLI-QA08 — Replay and duplicate prevention | Replay the eligible adventure and repeat the confirmation. Confirm exactly one improvement and no duplicated reward or altered evidence. |
| MLI-QA09 — Sibling isolation | Switch to a sibling profile with different progress; verify its independent island and inability to see or mutate the first child's choices. |
| MLI-QA10 — Cosmetic reset | Reset/change the lighthouse appearance. Confirm the earned improvement and learning records remain intact. |
| MLI-QA11 — Regression | Enter another Realm, complete/replay an activity and return through the existing navigation. Check progression, scoring behavior and other scenes are unchanged. |
| MLI-QA12 — Device and fallback | Repeat core walk-through on desktop and a supported touch device. Verify fallback presentation, loading, asset bounds, reduced motion and scene cleanup. |

For later phases add explicit tests for authorized parent view vs child routes, content version migration, garden/library/museum demonstrations, caretaker dialogue, adaptive settings, day/night/weather, wildlife and seasonal accessibility. Backend security and concurrency tests must also cover forged eligibility, unrelated-family access, retries, conflicting selections, deleted or retired content and existing deletion pathways.

### 14.2 Acceptance and release governance

Track the four LAI gates separately: Development Complete, Integration Complete, Owner QA Passed and Production Ready. Verify the exact reviewed head, all required CI jobs, independent review, regression coverage and privacy/asset acceptance. Require separate owner authorization before per-PR merge, deployed data change, flag activation or production deployment. Any unresolved engine adoption, ADR, licensing or safety condition remains a blocker for the affected scope, not a reason to weaken an existing control.

## 15. Non-goals for the initial release

- Full freeform terrain or building editor.
- Universal science or engineering simulator.
- Public multiplayer, chat or stranger matchmaking.
- Child-generated public content.
- Virtual currency, cosmetic marketplace or real-money purchases.
- Fully AI-generated realms or arbitrary executable content.
- New proprietary asset purchases without authorization.
- Replacement of existing realm or quest progression.
- Production release or feature activation before acceptance gates are met.

## 16. Why this matters

My Living Island turns education into a tangible, personal experience. Rather than a child seeing only a numerical score after finishing an adventure, the child sees a world they have helped create.

The immediate priority is a compelling, technically modest vertical slice using existing LAI engines. The long-term opportunity is a persistent educational universe that connects adventures, stories, inventions and discoveries in one place.

**Recommendation:** Add the epic to the future roadmap, approve the architecture audit first, and prioritize the Treasure Cove → lighthouse demonstration before committing to the larger expansion.

### 16.1 Strategic assessment

The following are qualitative product judgments, not measured outcomes or promises:

| Dimension | Assessment |
|---|---|
| Educational value | Very high |
| Strategic differentiation | Very high |
| Fit with the existing LAI architecture | Very high |
| Potential to encourage voluntary return visits | High |
| Ease of a constrained technical MVP | Medium-to-high (relative to a new foundational engine) |
| Complexity of the full open-ended vision | High |

Release the smallest meaningful experience first and validate whether children understand the connection between learning and a visibly improved island, enjoy voluntary exploration, and can navigate independently. Parents should be able to understand the learning connection without conflating an unlocked decoration with measured mastery.

No public release or production date should be promised on the strength of an estimate alone.

## 17. Reference material

- LAI GitHub repository: https://github.com/paulj3000/learning
- Trello Master Development board: https://trello.com/b/ePDDF4Lk/learning-adventure-island-master-development
- Next-generation engine integration: https://github.com/paulj3000/learning/pull/549
- NGE contracts and adoption status: https://github.com/paulj3000/learning/blob/main/docs/engineering/integration/next-generation-engines.md
- Deep Space Nine engines re-land: https://github.com/paulj3000/learning/pull/596
- Character and Avatar Engine: https://github.com/paulj3000/learning/pull/597
- Living World demonstration: https://github.com/paulj3000/learning/pull/644
- Cross-realm progression demonstration backlog: https://trello.com/c/tSt4ujuw
- QPE engine-slice verification: https://github.com/paulj3000/learning/blob/main/docs/status/qpe-13-engine-slice-verification.md

Additional repository findings cited in the feasibility assessment:

- World State Engine: https://github.com/paulj3000/learning/pull/538
- Living World Engine: https://github.com/paulj3000/learning/pull/557
- DS9 consolidated integration: https://github.com/paulj3000/learning/pull/561
- Canonical progression models: https://github.com/paulj3000/learning/blob/main/lai/apps/progression/models.py
- 3D region and placement models: https://github.com/paulj3000/learning/blob/main/lai/apps/regions/models.py
- Quest progress models: https://github.com/paulj3000/learning/blob/main/lai/apps/quests/models.py
- Living World Django configuration: https://github.com/paulj3000/learning/blob/main/lai/apps/living_world/models.py
- Living World runtime: https://github.com/paulj3000/learning/blob/main/game/src/environment/livingWorld.ts
- Adaptive Learning read-only interface: https://github.com/paulj3000/learning/blob/main/lai/apps/education/ale.py
- Production readiness gates and status: https://github.com/paulj3000/learning/blob/main/docs/status/PRODUCTION_READINESS.md
- Living World Trello epic: https://trello.com/c/zHu6CFQh

**Source and revision note:** Consolidated the owner-provided original My Living Island product specification with the December 31, 2026 feasibility review and its GitHub/Trello observations. Kept the original feature requirements, proposed MLI-00 through MLI-17 tickets, dependencies, restrictions and release governance. Added the concrete reuse assessment, fixed-template implementation strategy, reconciled phased estimates, agent allocation, integration boundaries and an illustrative Owner QA walkthrough. The earlier roadmap label V1.2 is retained as a proposal; the original source file remains unchanged.

**Specification status:** Proposed future feature. This document does not authorize implementation or modify the existing production release, GitHub repository or Trello board.
