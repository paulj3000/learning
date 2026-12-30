# Owner QA reconciliation: LAI-14 shard (Env engine, infrastructure, ENG-003)

- **Date and agent:** 2026-12-20, LAI-14.
- **Brief:** `docs/status/oqa-shards/BRIEF.md` (`e40ba2de`).
- **Verified on:** `main` `3ad87984`. Merge commits and PR states were read with `gh api` (REST).
- **Scope:** read-only audit and docs only. Nothing was written to Trello, nothing was merged, and no AWS call was made.

## Tests I ran (on `main` `3ad87984`, by path, own databases)

| Area | Command (by path) | Result |
|---|---|---|
| Asset Library, environment assets | `lai/apps/assets/tests/`: `test_environment_assets`, `test_environment_fixture`, `test_image_conversion`, `test_asset_licence_gate`, `test_licence_publish_enforcement`, `test_image_metadata_audit`, `test_image_metadata_warning`, `test_image_licence_audit` | 302 passed |
| Engine environment runtime | Vitest: `envAssets`, `mediaAssets`, `envMaterials` (engine and visual), `envSprites` (engine and visual), `envSkyParticles`, `envSky`, `metreUvs`, `motes` | 10 files, 66 passed |
| Dependency tracking | `lai/apps/regions/tests/test_dependencies.py` | 16 passed |
| Deploy and infrastructure | `tests/deploy` (21 test files) | 344 passed, 6 skipped |

**Not run:**
- CDK `synth` and the infra Jest suite;
- `react/e2e/acceptance/environment-assets.spec.ts` (Playwright);
- any live AWS check.

## Summary

| Class | Cards | Count |
|---|---|---|
| A Already Accepted | none | 0 |
| B Technical Verification Only (propose Complete) | #273, #275 | 2 |
| C Manual Owner QA (stays) | #274 (QA-08), #277 (QA-08, after #211) | 2 |
| D Duplicate or superseded | none | 0 |
| E Development incomplete | none outright (#276 and #278 remainders are under G) | 0 |
| F Rework required | none | 0 |
| G Owner decision required | #276, #278 (QA-08); #251 (QA-11); #84, #86, #87, #88 (QA-12) | 7 |

### Four owner decisions clear all seven G cards

- **DEC-ENV (#276, #278).** Accept that the unbuilt remainder is handed to the Game Engine initiative:
  - authored terrain geometry beyond planes and boxes (#276);
  - terrain blending, which needs a blend-map role in `env-assets/1` (#278);
  - the tablet performance run, LAI-2302 (#278).

  The handover is recorded in PR #241, merged as `9ffc05c7`, in `engine-initiative-requirements.md` section 4.
  - **Yes:** both cards become C and join #277's single visual QA in QA-08.
  - **No:** both go back to Development.
- **DEC-ART (#211).** Choose stylized or photographic art direction. Until then:
  - no authored scene references any environment asset (verified: no `materialAssetId`, `skyAssetId` or `particleAssetId` value outside tests on `main`);
  - so #276 to #278 can be shown only on the synthetic e2e fixture;
  - and the Treasure Rush pilot #279 stays blocked.
- **DEC-ENG3 (#251).** Ratify the parallel test setup as built. `make py-test` and `make py-test-db` both run `-n auto --dist loadgroup --no-loadscope-reorder`, and CI uses them.

  This deviates from criterion 3 ("add `py-test-db-parallel`, leave `py-test-db` unchanged"). `TESTING_STRATEGY.md` says "owner-approved 2026-11-28", but no Trello record of that exists.
- **DEC-INFRA (#84, #86, #87, #88).**
  1. Accept the four design deliverables as merged (PRs #7, #9, #10, #11, each merged with the owner's approval).
  2. Move every live or AWS item to the live-readiness card #82, as LAI 05 recommended. I did not re-read #82.
  3. **Confirm the test-parent password was rotated.** That is security item C9.
     - The credential was removed from `.claude/settings.json` by PR #271 (merged, `bdc895a7`). I found no credential-like line in that file on `main`.
     - It remains in git history.
     - Rotation is not recorded anywhere.

### Overlap: one QA-08 session covers #274, #277 and the C-converted #276 and #278

1. **Staff walkthrough in Django Admin** (#274; #273's "remaining acceptance" is this same walkthrough): upload, then image profile, then publish, then material, then retire.
2. **The synthetic environment fixture** in a QA build (`manage.py seed_environment_fixture`): a material, a sprite, a decal, a sky and motes render. This covers #276, #277 and #278 at once.
3. **Real-content visual QA** waits on DEC-ART and is done once, on the #279 pilot, not per card.

## Cards

### #273 [LAI-ENV-01] Architecture audit and shared asset contract: **B, propose Complete**

- **Merged:** PR #116, `76eb7f7f` (2026-11-28). ADR-074 is on `main` (Accepted, owner D-1).
- **Tests:** the asset tests above (302 passed).
- **Prior owner QA:** none recorded. The owner's D-1 to D-4 decisions and the ADR acceptance are recorded.
- **Outstanding:** nothing within this card's scope. Its scope was the audit, gaps, ownership, versioned contract, fallback and migration plan, all in `docs/ENVIRONMENT_ASSETS.md` §1, §2, §5, §8 and §13.
  - LAI 05's "remaining acceptance" (the staff walkthrough) belongs to #274.
  - Runtime work is #276 to #278.
- **Related:** #274 to #279, #283.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: architecture audit and the env-assets/1 contract. Verified on main 3ad87984: PR #116 (76eb7f7f) merged; ADR-074 Accepted; ENVIRONMENT_ASSETS.md §1, §2, §5, §8 and §13 cover the audit, gaps, ownership, contract, fallback and migration. Tests (LAI-14, main 3ad87984): assets environment, licence and image tests 302 passed. Owner QA evidence: none needed for a documentation and contract deliverable; ADR-074 was owner-accepted (D-1). Outstanding: none in this card's scope. The staff walkthrough is #274; the runtime is #276 to #278. Classification B, Technical Verification Only. Disposition: Complete. Package: none.

### #274 [LAI-ENV-02] Image assets and materials in the Asset Library: **C, stays in Owner QA (QA-08)**

- **Merged:** PR #116, `76eb7f7f`; the e2e fixture is #236, `10ad018c`.
- **Tests:** the asset tests above (302 passed). LAI 05 recorded `environment-assets.spec` 4 of 4; I did not rerun it.
- **Prior owner QA:** none.
- **Outstanding:**
  - the owner's Django Admin walkthrough;
  - S3 storage (AM-16, Blocked, separate);
  - #211 (draft) waits on DEC-ART.
- **Manual steps (QA-08):** as a staff user in Django Admin on a QA build (local storage):
  1. Upload a PNG texture with a licence.
  2. Set an image profile (role *surface*, tiling).
  3. Publish it.
  4. Create a material using it, then publish the material.
  5. Try to retire the texture.

  **Expected:**
  - the preview shows transparency and tiling;
  - an upload with no confirmed licence shows `licence_unknown` and can't be published;
  - the retirement is refused, naming the material's 3D Area use.

  **Evidence:** screenshots of the publish and of the refused retirement.
  - **Partially verified?** Yes, by tests; the walkthrough is the subjective remainder.
- **Related:** #273 (the same walkthrough).
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: image assets and materials in the Asset Library. Verified on main 3ad87984: PR #116 (76eb7f7f) and #236 (10ad018c) merged. Tests (LAI-14): assets environment, licence and image tests 302 passed. Owner QA evidence: none yet. Outstanding: the owner's Django Admin walkthrough (upload, profile, publish, material, refused retirement); S3 is AM-16 (separate). #211 waits on art direction. Classification C, Manual Owner QA. Disposition: stays in Owner QA. Package: QA-08, which also satisfies #273's walkthrough.

### #275 [LAI-ENV-03] Image optimization and delivery: **B, propose Complete**

- **Merged:** PR #116, `76eb7f7f`; the processing reused is PR #71, `f0de1087`.
- **Tests:** `test_image_conversion` and the metadata audit and warning tests are in the 302 passed above.
- **Prior owner QA:** none.
- **Outstanding:** nothing in this card's scope, which is "verify bounded decode, alpha, color space, metadata stripping, thumbnails, WebP, optional KTX2 only after gates; preserve originals; no deployment". All of it is implemented and tested, and KTX2 is correctly gated by ADR-070.
  - S3 delivery, the worker deployment, `variants.low` and the KTX2 evaluation are deployment and Asset Engine items (PR #226, draft, R4 to R8), owned elsewhere.
  - The Admin convert action cannot run in a local Django server (owner D-2), so an owner click-through here would test the undeployed worker, not this card.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: image optimization and delivery, reusing LAI-LAMBDA-013a and 010, with no deployment. Verified on main 3ad87984: PR #116 (76eb7f7f) and processing PR #71 (f0de1087). Bounded decode, alpha, colour space (purpose=data), EXIF and GPS stripping, thumbnails, WebP and preserved originals are implemented and tested; KTX2 is gated by ADR-070, as the card allows. Tests (LAI-14): image conversion, metadata and licence tests included in 302 passed. Owner QA evidence: none required. The Admin convert needs the undeployed worker (owner D-2). Outstanding (owned elsewhere): S3 delivery, worker deployment, LOW variant and KTX2 evaluation (Asset Engine, PR #226). Classification B. Disposition: Complete. Package: none.

### #276 [LAI-ENV-04] Shared Three.js terrain textures and materials: **G, DEC-ENV and DEC-ART (QA-08 after)**

- **Merged:** PR #227, `e525cfee`, via #236, `10ad018c`.
- **Tests:** `envMaterials` engine and visual, `metreUvs`, `mediaAssets` and `envAssets` are in the 66 passed above.
- **Prior owner QA:** none.
- **Outstanding:**
  - "Authored terrain geometry" is not built (only planes and boxes).
  - No authored scene uses a material yet.
- **If DEC-ENV is yes:** C, QA-08 fixture step 2. Then real content after DEC-ART, on #279.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: shared terrain textures and materials. Verified on main 3ad87984: PR #227 (e525cfee) merged via #236 (10ad018c). Tests (LAI-14): env runtime Vitest 66 passed. Owner QA evidence: none. Outstanding: authored terrain geometry beyond planes and boxes is not built; no authored scene references a material. Classification G, Owner Decision: accept the hand-off of terrain geometry to the Game Engine initiative (PR #241 §4)? If yes, the card becomes C with visual QA in QA-08 (synthetic fixture now; real content on the #279 pilot after the art-direction decision, #211). If no, it returns to Development. Package: QA-08.

### #277 [LAI-ENV-05] Shared sprites and decals: **C, stays (QA-08), meaningful only after DEC-ART**

- **Merged:** PR #232, `41b8c5f4`, via #236.
- **Tests:** `envSprites` engine and visual are in the 66 passed above.
- **Prior owner QA:** none.
- **Outstanding:** owner visual QA only; every listed criterion is built.
- **Manual step:** QA-08 fixture step 2.
  - **Expected:** ground and billboard sprites stand upright with clean alpha; a decal sits on the ground with no flicker; MEDIUM and LOW tiers.
  - **Evidence:** a screenshot of each.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: shared sprites and decals. Verified on main 3ad87984: PR #232 (41b8c5f4) merged via #236 (10ad018c). Tests (LAI-14): env runtime Vitest 66 passed. Owner QA evidence: none. Outstanding: owner visual QA; no authored scene uses sprites yet. Classification C. Disposition: stays in Owner QA. Package: QA-08 (one fixture session with #276 and #278; real content on #279 after the art-direction decision).

### #278 [LAI-ENV-06] Skyboxes, particles and advanced terrain: **G, DEC-ENV and DEC-ART (QA-08 after)**

- **Merged:**
  - PR #233, `febf278c`, via #236;
  - the terrain-blending handover in PR #241, `9ffc05c7`.
- **Tests:** `envSky`, `envSkyParticles` and `motes` are in the 66 passed above; `test_dependencies` passed 16.
- **Prior owner QA:** none.
- **Outstanding:**
  - terrain blending is not built;
  - the tablet performance run (LAI-2302) has not been done;
  - fire and smoke are content.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: skyboxes, particles and advanced terrain. Verified on main 3ad87984: PR #233 (febf278c) merged via #236 (10ad018c); terrain blending was handed over in PR #241 (9ffc05c7). Tests (LAI-14): env runtime Vitest 66 passed; regions test_dependencies 16 passed. Owner QA evidence: none. Outstanding: terrain blending (not built; it needs a contract blend-map role), the tablet performance run (LAI-2302), and fire and smoke content. Classification G, Owner Decision: accept the hand-off of terrain blending and tablet performance to the Game Engine initiative? If yes, the card becomes C with visual QA in QA-08. If no, it returns to Development. Package: QA-08.

### #251 LAI-ENG-003 Faster unit tests (pytest-xdist): **G, DEC-ENG3 (QA-11)**

- **On main:**
  - `4509c87b` and `ab1abce2`, committed directly; there is no PR;
  - `pytest-xdist==3.8.0` and `execnet==2.1.2` are pinned;
  - the `Makefile` sets `PYTEST_PARALLEL` for both `py-test` and `py-test-db`.
- **Tests:** every CI run runs it. Today's #549 Django job passed in 23m49s.
- **Evidence it works, and its one trap:** a real xdist collection mismatch from `uuid4()` parametrize ids was found and fixed on 2026-12-17 (#551).
- **Prior owner QA:** the owner approved the dependency on 2026-11-25 (card description). The CI ratification is claimed in a doc only.
- **Outstanding:**
  - DEC-ENG3;
  - the baseline was measured on PostgreSQL 16, not 18 (minor);
  - follow-ups (b) durability, (c) `--reuse-db` and (e) Vitest tuning are proposals, not this card's scope.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: pytest-xdist and test-speed follow-ups. Verified on main 3ad87984: 4509c87b and ab1abce2 (direct commits, no PR); xdist 3.8.0 and execnet 2.1.2 pinned; make py-test and py-test-db run -n auto --dist loadgroup, and CI uses them (green on #549 today, Django job 23m49s). Owner QA evidence: dependency approved 2026-11-25; the CI change is recorded as owner-approved 2026-11-28 only in TESTING_STRATEGY.md. Outstanding: ratify that py-test-db itself became parallel, contrary to criterion 3 ("leave py-test-db unchanged"), and the direct-to-main commits; follow-ups b, c and e are optional. Classification G, Owner Decision. Disposition: Complete once ratified. Package: QA-11.

### #84 [LAI-INFRA-001] Inventory current infrastructure definitions: **G, DEC-INFRA (QA-12)**

- **Merged:** PR #7, `f2aece6b`, with the owner's approval.
- **Tests:** docs only; `tests/deploy` passed 344 on `main` today, including `test_amplify_inventory`.
- **Outstanding:**
  - B1 (supply or waive `lai-dev-complete.yaml`);
  - the read-only AWS checks in section 8;
  - the inventory predates the Amplify retirement and ADR-055.
- **Related:** #86, #87, #88 and #82 (live). One owner decision covers all four.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: infrastructure inventory (docs). Verified on main 3ad87984: PR #7 (f2aece6b) merged with the owner's approval. Tests (LAI-14): tests/deploy 344 passed, 6 skipped. Owner QA evidence: merge approval only. Outstanding: B1 (lai-dev-complete.yaml, supply or waive), the read-only AWS checks in section 8, and a note that the inventory predates the Amplify retirement and ADR-055. Classification G, Owner Decision: accept the inventory as merged, waive or move B1, and move the live AWS checks to #82. Disposition: Complete after the decision. Package: QA-12, one decision with #86, #87 and #88.

### #86 [LAI-INFRA-003] Domains, hosting and security design: **G, DEC-INFRA (QA-12)**

- **Merged:** PR #9, `3b78951f`, with the owner's approval. Owner decision 2026-11-09: same-origin.
- **Tests:** `tests/deploy` 344 passed today, including the real-nginx host isolation test.
- **Outstanding (all live or rollout):**
  - per-environment domains (the dev and prod host names clash);
  - Route 53 for pauldimitriu.com (U10);
  - rollout approval.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: domains, hosting and security design, plus a proposed changeset (no deploy). Verified on main 3ad87984: PR #9 (3b78951f) merged with the owner's approval; same-origin was decided by the owner on 2026-11-09. Tests (LAI-14): tests/deploy 344 passed, 6 skipped. Outstanding: choose per-environment domains (the dev and prod host names clash), confirm Route 53 (U10), and approve the rollout. These are live items. Classification G, Owner Decision: accept the design as merged and move the live items to #82. Disposition: Complete after the decision. Package: QA-12.

### #87 [LAI-INFRA-004] Deployment automation ownership: **G, DEC-INFRA (QA-12)**

- **Merged:** PR #10, `02820d1d`, with the owner's approval. Owner decision 2026-11-09: GitHub Actions OIDC is the only release system.
- **Superseded for dev:** ADR-055's native workflows.
- **Tests:** `tests/deploy` 344 passed today.
- **Outstanding:**
  - the live switch-on runs (section 9);
  - the IAM check for `ampx`, which is likely moot now that Amplify is retired. Please confirm.
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: one deploy architecture per component. Verified on main 3ad87984: PR #10 (02820d1d) merged with the owner's approval; GitHub OIDC is the only release system (owner, 2026-11-09); the dev design is superseded by ADR-055's native workflows. Tests (LAI-14): tests/deploy 344 passed. Outstanding: the live switch-on runs (section 9); the ampx IAM item is likely moot after the Amplify retirement. Classification G, Owner Decision: accept the design as merged and move the live runs to #82. Disposition: Complete after the decision. Package: QA-12.

### #88 [LAI-INFRA-005] Validate reconciliation, owner-review PR: **G, DEC-INFRA, including the C9 rotation (QA-12)**

- **Merged:**
  - PR #11, `89d1172d`, with the owner's approval;
  - the C9 credential removal, PR #271, `bdc895a7`. I verified no credential-like line remains in `.claude/settings.json` on `main`.
- **Tests:** `tests/deploy` 344 passed today. CDK synth and cfn-lint were not rerun.
- **Outstanding:**
  - **C9 password rotation (security; owner)**: the credential remains in git history;
  - B1;
  - C10 (PostgreSQL engine version);
  - C2, C3 and C5 (guardrail, OIDC provider, domains).
- **Trello comment:**

  > Owner QA reconciliation 2026-12-20 (LAI-14). Scope: reconciliation report and ownership matrix, validation, owner-review PR. Verified on main 3ad87984: PR #11 (89d1172d) merged with the owner's approval; C9 credential removed from settings by PR #271 (bdc895a7), with no credential-like line left on main (it remains in git history). Tests (LAI-14): tests/deploy 344 passed; CDK synth was not rerun. Outstanding: confirm the test-parent password was rotated (C9, security); B1; C10; C2, C3 and C5 (live). Classification G, Owner Decision: confirm the rotation, accept the report as merged, and move the live items to #82. Disposition: Complete after the decision. Package: QA-12.

## Cross-shard notes

- **QA-12 merge:** #84, #86, #87 and #88 need one owner decision (DEC-INFRA), not four QA sessions.
- **QA-08 merge:** #273's walkthrough is #274's. #276, #277 and #278 share one fixture session, and their real-content check is the #279 pilot.
- **Elsewhere, not audited here:**
  - #279 (pilot) and #283 (legacy licences);
  - AM-16 (S3);
  - the Asset Engine items (PR #226);
  - #82 (live readiness).
