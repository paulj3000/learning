## LAI 04 Wave 2: existing-runtime regression and engine compatibility (2026-12-05)

Owner brief "Development Wave 2" (2026-12-04), LAI 04 section. Checked on `main` `ef353c78` (after
#200 and #201). Maintenance only: no engine code changed, nothing merged, no browser suite run
locally (memory pressure on the shared host; browser acceptance is LAI 05's merge-gate run).

### 1. Existing-runtime regression results

Targeted Vitest by path, at most two workers, on `ef353c78`. All passed, none failed.

| Area (brief Priority 1) | Suites | Result |
|---|---|---|
| Movement, jumping, camera, collision, platforms, checkpoints and respawn, hazards, adventure lifecycle, gameplay-event contracts (golden vectors), presentation events, environment volumes | `game/` (`@lai/game-engine`), all 72 files | 912 passed |
| Engine bridge, engine boundary, Phaser parity and retirement guards | `react/src/features/game-engine`, `react/src/test` | 254 passed |
| Live location runtime: controller wiring, collision profiles, raised clearance, archways, environment rendering (materials, sprites, decals, sky, motes), guided movement, manifests | `react/src/features/island-map/three/runtime` | 1211 passed |
| Region play (Treasure Cove, Crocodile Creek, Firepeak, North Pole) and world extensions (castle tale, region play companion) | `react/src/features/region-play`, `island-map/three/extensions` | 1038 passed |
| NPC interactions and realm navigation | `features/npc-manager/host`, `features/realms`, location routes | 106 passed |
| **Total** | | **3521 passed, 0 failed** |

Typecheck, lint and the full unit suite run in CI. They are green on `main` and on every open LAI 04
PR (#208, #234, #239, #241).

**Gaps found and covered:**
- CONVEYOR force: on `main` via #235.
- Seven presentation events with no payload assertion: PR #239, test only, CI 3/3.

No other existing behaviour lacks a test.

### 2. Engine compatibility report: merged environmental rendering

ENV-04 to ENV-06 (#227, #232, #233) reached `main` through #236 (`10ad018c`). The question is
whether they change any existing adventure. Short answer: **no, by construction**.

| Check | Finding |
|---|---|
| Does any shipped content use the new fields? | No. `materialAssetId`, `spriteAssetId`, `decalAssetId`, `skyAssetId`, `particleAssetId`, `SPRITES` and `DECALS` appear in no Django seed, scene JSON, TypeScript manifest or exported content on `main`. |
| Material library | Created lazily (`envLib()`) and only reached through `applyEnvMaterial`, `SPRITES`/`DECALS`, `skyAssetId` or `particleAssetId`, each behind an `if (id)`. Without ids nothing loads and nothing is allocated. |
| Static box batching | `isStaticBox` excludes only boxes with `materialAssetId`, so batching is unchanged for every shipped box. |
| Motes | `riseSpeed` defaults to 0, and `risenHeight` returns the home height. This is the previous stationary behaviour. |
| Django `effects` | The new `effects` (MOTES) parse reads `scene.layout.effects`. The shipped Creek, Firepeak Heart and North Pole scenes keep their region-play `scene.effects` (openings, lava, lights) at a different key, which the layout parser never reads. No shipped `scene.layout` has `effects`. |
| Sky | `resolveEnvironment` returns `skyAssetId` only when authored; none is authored. |

Per adventure:

| Adventure | Compatibility | Evidence |
|---|---|---|
| Treasure Rush (cove, Crocodile Creek, Pirate's Leap) | No change | Region-play and runtime suites above; no env fields in `treasure_cove_stages`, `crocodile_creek_scene.json` or `pirates_leap_course.json` |
| Storykeeper Castle | No change | Castle manifests and `storykeeperCastleArchways.engine.test.ts` pass; no env fields |
| Firepeak (Heart, Volcano) | No change | `firepeak_heart_scene.json` `scene.layout` is empty; region-play suites pass |
| North Pole | No change | `north_pole_scene.json` layout has no `effects`; weather and region-play tests pass |
| Realm navigation | No change | Location routes and realms tests pass |

**Not proven here:** pixels on a real device. The environment-assets browser spec passed 4/4 on
LAI 05's integration branch (MEDIUM and LOW, desktop and tablet). A full `test:acceptance` on
`main` is queued for LAI 05's merge gate. LAI 07 coordination: no existing asset changes meaning
(the features are opt-in by asset id). The Treasure Rush pilot (#279) waits on the owner's
art-direction decision.

**Found in the same review (adventure code, not engine), already assigned:**
`region-play/audio/regionAudio.ts` `regionAudioFor` falls back to the Treasure Rush tables for
unregistered regions (LAI 07 audit, #246). LAI 03 is fixing it (silent fallback plus registering
`firepeak-volcano`). LAI 04 does the boundary review.

### 3. Engine dependency handoff (verified)

`docs/engineering/game-engine/engine-initiative-requirements.md` (PR #241, merged by the owner on 2026-12-05 at `693d7ba6`; the GE-076 host-member line follows in PR #261)
lists every unfinished engine need, with requester, card, acceptance tests and the contract to
extend:
- ER-10 to ER-16;
- CR-1 to CR-8;
- FP-N1 to N3; NP-N1, N2, N3 and N5;
- the #112 puzzle scenes;
- host `groundHeightAt` (LAI-2104S B2);
- the terrain blend-map role;
- sinking platforms (the LAI-JMP-04 gap);
- the GE-076 runtime swap.

Each blocked adventure card links to its row. GE-076 (#227) and LAI-2104S (#262) are Blocked on
the initiative and realm migrations. No legacy runtime path is removed. Phaser stays until LAI-2303
and owner approval of LAI-2304 (`phaser-retirement-audit.md` section 0.1).

### 4. Integration recommendations (for LAI 05)

| PR | Recommendation |
|---|---|
| #239 regression tests (`352174e3`) | Ready. Test only, one new file, independent. |
| #241 Phaser readiness and handoff | Merged by the owner, 2026-12-05 (`693d7ba6`). |
| #261 GE-076 host-member line (follow-up to #241) | Ready. Docs only, one line. |
| #208 child's "How tricky?" control (`b9d366de`) | Ready. Now based on `main` after #201. Land before #234. |
| #234 next-activity guide (`2e776722`) | Can be integrated independently; see below. Needs the owner's FP-P0-D decision (card #340). After #208, merge `main` in and keep both imports in `ThreeLocationWorldView.tsx`. |

**#234 and the Game Engine initiative (brief Priority 2).** #234 adds no architecture:
- a presentation marker in `runtime/visual/guideMarker.ts`;
- a small `LocationEngine.guide` API that looks targets up through the existing `focusTargets` and `sceneryRoots`;
- an edge arrow in React;
- opt-in through `guidance.nextActivity`, so no realm changes unless it turns this on.

No initiative branch exists that touches `createLocationEngine.ts` or `ThreeLocationWorldView.tsx`, so it doesn't interfere today. When the initiative does the GE-076 runtime swap, `LocationEngine.guide` is one more host member to carry across; PR #261 adds it to the swap's acceptance in the handoff document. Ownership stays with LAI 04 until merge.

### 5. Trello

- Trello #261 (LAI-2301R): confirmed in Owner QA on main via #113 (`2f90c699`); the card text is corrected.
- Trello #214 (GE-001): Wave 2 results posted.
- Trello #227 and #262: still Blocked, reasons on the cards.
- #221 and #134 (GitHub): status comments.
