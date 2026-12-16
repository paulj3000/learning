## D10: shared asset storage, design and code preparation (2026-12-16, `feature/D10-shared-asset-storage-prep`)

**Status: Development Complete (draft PR). Not merge-ready until full CI and an independent peer
review have passed. Not owner acceptance. No AWS call, no deploy, and no deployed resource
changed.**

- Owner decision D10, relayed by the QA-STAB-01 manager on 2026-12-16. Baseline `main` is
  `5d1653fa`.
- Verification matrix of the nine D10 requirements, with file:line evidence, gap designs and the
  owner approvals: `docs/assets/D10-shared-asset-storage-design.md`. Summary: items 1, 2, 3, 5, 6
  and 7 were present; item 4 (integrity on delivery) and item 9 (tenant-isolation tests and the
  speech-bucket guard) were completed here; item 8 is partly present, and the rest is D-H1, a
  separate PR on `feature/D-H1-licence-publish-enforcement` that this PR does not touch.
- Code:
  - `S3AssetStorage.open` sends `ChecksumMode="ENABLED"`, so every S3 read is checked against the
    SHA-256 stored at upload.
  - Production settings refuse a speech bucket equal to the asset or child photo bucket.
- Tests:
  - A checksum test and isolation keys in `test_storage.py`.
  - `test_production_child_speech_never_shares_a_bucket` in `test_settings.py`.
  - An app-wide CDK test that no CloudFront distribution has the asset, child photo or speech
    bucket as an origin (`crossStackReferences.test.ts`). It was mutation-checked.
- No CDK resource changed.
- Owner-run procedure: `docs/infrastructure/AM-16-asset-delivery-verification.md`, sections 0 to
  14. Every step is owner-run with explicit approval. No agent ran any of it.
- Checks run (targeted, development cadence):
  - pytest, PostgreSQL 18, database `lai_lai14_d`: `apps/assets/tests/test_storage.py`,
    `apps/core/tests/test_settings.py`, `apps/assets/tests/test_resolver_api.py`,
    `apps/assets/tests/test_artifact_retention.py`, `apps/assets/tests/test_artifact_results.py`,
    `apps/assets/tests/test_lifecycle.py`: **185 passed**.
  - vitest: `infra/lib/crossStackReferences.test.ts`, `assetStorageStack.test.ts`,
    `childPhotoStorageStack.test.ts`, `frontendStack.test.ts`: **4 files, 64 tests passed**.
  - `tsc --noEmit -p infra/tsconfig.json`: passed.
  - Local synthesis of the dev app with a placeholder account and no credentials: passed.
  - ruff check and format on the changed Python files, prettier on the changed TypeScript and
    Markdown files, and `scripts/check_engineering_docs.py`: passed.
- Deferred to merge readiness: the full Python and front-end suites, lint and format across the
  repository, build, CI, and peer review.
- Open:
  - AM-16 (owner window).
  - AM-11 signed CloudFront (design G2).
  - The client hash in `s3` delivery mode (G1).
  - D-H1.
