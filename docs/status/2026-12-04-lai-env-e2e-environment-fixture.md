## LAI-07 LAI-ENV: environmental test fixture for browser acceptance (2026-12-04, `feature/LAI-ENV-e2e-environment-fixture`, `main` `85eb24d8`, `bc37052f` merged in); NOT merged

- `manage.py seed_environment_fixture` (`apps/assets/environment_fixture.py`) stores, through the
  real upload, profile, publish and authoring path, the textures and materials LAI 04's browser
  spec for #227 asserts on (ids agreed with LAI 04, `ENVIRONMENT_ASSETS.md` section 14).
  The images are generated in code, licence `original`. The command refuses outside local
  development.
- Wave D (#233): `e2e-env-sky` (SKY, equirectangular 2:1) and `e2e-env-spark` (PARTICLE, additive),
  same path; each profile is checked against its stored file before it is saved.
- Tests: `test_environment_fixture` 9 passed on PostgreSQL 18; ruff clean.
