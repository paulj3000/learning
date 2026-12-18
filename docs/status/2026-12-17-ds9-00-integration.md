## DS9-00: Deep Space Nine Integration — 6 engine feature branches

**Status:** Development Complete (DRAFT PR #561 open — pre-merge gates listed below)

**Branch:** `integration/deep-space-nine`
**Base SHA:** `5f871cecc0` (main at time of integration)
**PR:** https://github.com/paulj3000/learning/pull/561 (DRAFT)

### Engines merged (in order)

| Order | Branch/engine | ADR |
|---|---|---|
| 1 | QPE-00 (Quest Progression Engine) | ADR-091 |
| 2 | NBDE-00 (NPC Behaviour & Dialogue Engine) | ADR-092 |
| 3 | LWE-00 (Living World Engine) | ADR-093 |
| 4 | OIE-00 (Object Interaction Engine) | ADR-094 |
| 5 | LAE-00 (Learning Analytics Engine) | ADR-095 |
| 6 | CAPE-00 (Content Authoring and Publishing Engine) | ADR-096 |

### Integration bugs found and fixed

- `living_world.RealmEnvironmentProfile.published_by` used `auth.User` instead of `settings.AUTH_USER_MODEL`
- `living_world.RealmEnvironmentProfile.clock_mode` max_length=8 too short for "SIMULATED" (9 chars)
- `analytics.LearningHistoryEntry` index name `lae_history_entry_child_date_idx` exceeded PostgreSQL 30-char limit
- `analytics.LearningRecommendation` index name `lae_recommendation_active_priority` exceeded PostgreSQL 30-char limit
- LAE test fixtures: `LearningObjective.get_or_create` without `source`/`last_seen_release` (catalog `ImportedContent` requires both)
- LAE `test_api.py`: used `cognito.a`/`.b` as HTTP clients — global `cognito` returns a `KeyPair`; added `auth_clients` fixture
- LAE `SkillEvidence` creation: violated `evidence_exactly_one_source` check constraint; fixed by creating minimal REGION `AdventureSession`
- Analytics `0001_initial.py`: hyphen vs en-dash in `priority` help_text caused migration drift
- CAPE `0001_initial.py`: named `UniqueConstraint` objects vs model `unique_together` caused migration drift; generated `0002` corrective migration

### Verification

- `manage.py check`: 0 issues (0 silenced)
- `makemigrations --check`: No changes detected
- DS9 unit tests: **182 passed, 0 failures**
  - QPE: `test_qpe_service.py`, `test_qpe_isolation.py`
  - LWE/NBDE adapters: `test_lwe_adapter.py`, `test_qpe_adapter.py`
  - LAE analytics: all 53 tests in `lai/apps/analytics/tests/`
  - CAPE: all 97 tests in `lai/apps/cape/tests/`

### Pre-merge gates (DRAFT until resolved)

- [ ] NGE Phase 3 (PR #549) must land in `main` before or be rebased on top of
- [ ] TypeScript/Vite type-checks
- [ ] Full Django test suite (all apps, not just DS9 apps)
- [ ] Full lint/format pass
- [ ] Owner acceptance of ADR-091 through ADR-096
