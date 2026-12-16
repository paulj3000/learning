# D10: shared asset storage, verification matrix and design (2026-12-16)

Status: Design and code preparation only (owner decision D10, relayed by the QA-STAB-01 manager on
2026-12-16). Draft PR on `feature/D10-shared-asset-storage-prep`, baseline `main` `5d1653fa`.
Nothing here was deployed, and no AWS call was made. It is not owner acceptance, and it is not
merge-ready until full CI and an independent peer review.

This file checks the nine D10 requirements for shared asset storage against the repository, with
file:line evidence. It lists what this PR adds, designs the gaps it leaves open, and names the
owner approvals still needed. The owner-run deployed check is
[AM-16-asset-delivery-verification.md](../infrastructure/AM-16-asset-delivery-verification.md).
Background: [ASSET_LIBRARY.md](../ASSET_LIBRARY.md) sections 6 to 8, 12 and 19, and ADR-035 and
ADR-042 in [DECISIONS.md](../DECISIONS.md).

## 1. Verification matrix

Status values: **present** (already on `main`), **completed in this PR**, **gap** (designed in
section 3, not closed here). Line numbers are at this PR's head.

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Central registry: `ContentAsset` and `AssetVersion` are the single source | **present** | `lai/apps/catalog/models.py:530` `ContentAsset` (stable `asset_id` :541, `default_version` :588). `lai/apps/assets/models.py:88` `AssetVersion` (`version_id` UUID unique :89, per-asset `number` :93 with the unique constraint :139, `storage_key` unique :97, `sha256` :101 and its hex check :146). Every write goes through `apps/assets/services.py` (`upload_version` :79, `publish_version` :281). Staff use Django Admin only, and there is no mutation API (`lai/apps/assets/urls.py` docstring). One caveat: bundled copies in `react/public/models/` are still a fallback (DEPLOY-CHECKLIST A11). They are not a second registry, because the resolver decides and the client falls back only on `unavailable` or `retired` |
| 2 | S3 and CloudFront configuration: private bucket, OAC, Block Public Access, encryption, versioning, lifecycle | **present** (OAC is not applicable by design) | `infra/lib/assetStorageStack.ts:79-108`: `BLOCK_ALL` :82, `BUCKET_OWNER_ENFORCED` (no ACLs) :83, SSE-S3 :84, `enforceSSL` :85, versioning :89, lifecycle (noncurrent 30 days, abort uploads after 1 day) :90-93, `RETAIN` :107, termination protection on prod :68. Tests: `infra/lib/assetStorageStack.test.ts:38-89`. **No CloudFront serves the asset bucket** (ASSET_LIBRARY section 8, "CloudFront is not added"). The only distribution is the site's (`infra/lib/frontendStack.ts:170`, OAC on the site bucket). Asset bytes go through `/api/*` with `CACHING_DISABLED` (:182-191). This PR adds an app-wide test that no distribution has the asset, child photo or speech bucket as an origin (`infra/lib/crossStackReferences.test.ts`, "puts no private bucket behind a CDN"). OAC for assets belongs to AM-11 (gap G2) |
| 3 | Versioned references: immutable version keys; clients reference `assetId@version` | **present** | Keys come from `object_key` only: `assets/<family>/<asset id>/<version uuid>/<stem>.<format>` (`lai/apps/assets/storage.py:60`). Writes use `IfNoneMatch="*"` (:278), so nothing is overwritten. `IMMUTABLE_FIELDS` (`models.py:52`) are enforced in `save` (:199). The reference grammar is `asset-id` or `asset-id@n` (`resolver.py:23`). The resolver returns `version`, `versionId`, `sha256` and `cache.key = asset@versionId` (`resolver.py:159-176`) |
| 4 | Checksums and integrity: SHA-256 recorded at upload, verified on publish and on delivery | **present** for upload and publish. **Completed in this PR** for delivery | Upload: `sha256_of` (`storage.py:74`), and S3 verifies `ChecksumSHA256` on `put` (:277). The memory and local stores refuse a mismatch (:136, :202). Publish, republish, rollback and Admin "Verify" re-hash the stored bytes: `services.py:313-316`, `_verify_bytes` :594-617, `verify_version` :580. **New:** `S3AssetStorage.open` sends `ChecksumMode="ENABLED"` (`storage.py:291-298`). S3 then returns the SHA-256 stored at `put`, botocore checks the streamed bytes against it, and a mismatch becomes a `StorageError` (503 to the loader) instead of bad bytes. That covers every read: django delivery (`views.py:86`), publish and verification. `ETag` is the recorded SHA-256 (`views.py:82`). Tests: `test_storage.py::test_s3_reads_ask_s3_to_verify_the_recorded_sha256`, `test_lifecycle.py::test_publishing_reverifies_the_stored_checksum`. Client-side verification in `s3` delivery mode is gap G1 |
| 5 | Access controls: least-privilege IAM for Django, no public objects, signed URLs or cookies | **present** | Managed policy `lai-django-asset-storage-<env>` grants Get, Put and Delete on `assets/models/*`, `assets/images/*` and `assets/audio/*` only, plus ListBucket (`assetStorageStack.ts:120-136`). It has no `s3:*`, no version deletes and no IAM user (`assetStorageStack.test.ts:91-128`). The derived-artifact policy is separate (:144-154). Signed delivery: a Django `Signer` token over `{versionId, expiry}` (`delivery.py:39`, :68-79, :89-104), re-checked on every fetch (`views.py:62-101`). The alternative is a presigned GET (`storage.py:363-374`). The resolver is child-scoped (`views.py:35`, `ChildScopedAPIView`). An anonymous GET on the bucket is 403 (`scripts/aws/install-debug.sh:450`) |
| 6 | Cache invalidation and version management | **present** (no invalidation needed) | Keys and bytes never change, so caches never need invalidating. Objects are written `immutable` (`storage.py:279`). A delivery URL is a pure function of `versionId` and the half-TTL window (`delivery.py:68-79`, ASSET_LIBRARY 8.1). Responses carry `private, max-age=<remaining>, immutable` and `ETag`=SHA-256, with a 304 on a match (`views.py:82-96`). CloudFront does not cache `/api/*` (`frontendStack.ts:191`; `frontendStack.test.ts:82-93`). The resolver answer is `private, no-cache` (`views.py:44`). A new default version changes `cache.key` and the URL at once. The client keys its media caches on `cache.key` (ASSET_LIBRARY 8.1) |
| 7 | Rollback: switch back a version, and what happens to caches | **present** | `rollback_to_version` (`services.py:550`) republishes a retired target after re-verifying its bytes (`republish_version` :515) and moves the default (`set_default_version` :471). Admin action "Roll back: make the selected earlier version the live one" (`admin.py:490`). Caches: the rolled-back version has its own `versionId`, so the resolver hands out that version's URL at once and no cache must be purged. URLs for the abandoned version keep serving their own bytes until they expire, unless it is retired, which stops django delivery at once (`views.py:72-81`). Tests: `test_publication_gate.py`, `test_admin.py`, `test_media_library.py` (rollback cases) |
| 8 | Blocking unlicensed or unapproved publishing | **present, partial**. The rest is **D-H1, a separate PR** | Only the explicit publish action publishes, and it needs the `publish` permission (`admin.py:475`). A `VALIDATED` status and passing validation are required (`services.py:361-392`). Quarantined assets are refused (`provenance_required`) and given no URL (`licences.py:108-120`, `resolver.py:148`). Environmental images need a verified licence (`licence_required`, `licences.py:121-133`). Other families get a report-only licence warning (`services.py:124-129`). **Licence evidence at publish for every family is D-H1**, done by another LAI-14 agent on `feature/D-H1-licence-publish-enforcement`. It is deliberately not implemented here (gap G3) |
| 9 | Tenant isolation: shared public game assets, isolated per-family data | **present**, with tests **completed in this PR** | Game assets are shared on purpose: the same version gets the same URL for every family (`delivery.py` docstring, `test_resolver_api.py::test_one_published_asset_serves_every_family_and_region`). Per-family data never touches the shared store. Child photos use their own bucket, policy and prefix (`infra/lib/childPhotoStorageStack.ts:71-129`, ADR-042), with per-request ownership checks (`lai/apps/users/photos.py:59` `owned_current_photo`) and 300 s presigned GETs (:179-185). Child speech uses its own bucket and the `speech/child/` prefix (`infra/lib/devPlatformStack.ts:682-691`). Production refuses a photo bucket equal to the asset bucket (`lai/config/settings/production.py:93`). The resolver is child-scoped, and another family's child gets a 404 (`test_resolver_api.py::test_another_family_child_is_a_404_and_auth_is_required`). The asset store refuses any key outside `assets/` and `processing/artifacts/` (`storage.py:105-114`). **New in this PR:** (a) production refuses a speech bucket equal to the asset or photo bucket (`production.py:96-102`, `test_settings.py::test_production_child_speech_never_shares_a_bucket`); (b) the asset store refuses `children/` and `speech/child/` keys (`test_storage.py::test_keys_outside_the_prefix_are_refused`); (c) no CloudFront distribution may use the asset, photo or speech bucket as an origin (`crossStackReferences.test.ts`). Pre-existing: `childPhotoStorageStack.test.ts:185` ("is a different bucket and policy from the asset library") |

## 2. What this PR changes

| File | Change | Why |
|---|---|---|
| `lai/apps/assets/storage.py` | `S3AssetStorage.open` sends `ChecksumMode="ENABLED"` on `get_object` | Item 4: integrity on every delivery read, not only at publish. It needs no new IAM action (`s3:GetObject` covers it; the bucket is SSE-S3, so no KMS). Objects written without a checksum, and multipart composite checksums, are read as before, without validation |
| `lai/config/settings/production.py` | Refuses `LAI_SPEECH_BUCKET` equal to `LAI_ASSET_BUCKET`, or equal to `LAI_CHILD_PHOTOS_BUCKET`, when speech storage is `s3` | Item 9: child-scoped speech is per-family data. Dev already uses separate buckets, so this only stops a future misconfiguration |
| `lai/apps/assets/tests/test_storage.py` | Expects `ChecksumMode`. A new test shows that a checksum failure while streaming is a `StorageError` whose message carries no detail. `children/` and `speech/child/` keys are refused | Items 4 and 9 |
| `lai/apps/core/tests/test_settings.py` | `test_production_child_speech_never_shares_a_bucket` (2 cases) | Item 9 |
| `infra/lib/crossStackReferences.test.ts` | "puts no private bucket behind a CDN" over the whole synthesized app (dev, prod, prod with processing). It was mutation-checked: widening the pattern to `lai-` makes it fail | Items 2 and 9 |

No CDK resource changed, so a synthesized template is identical to `main`.

## 3. Gaps left open, and their design

### G1. Client-side SHA-256 in `s3` delivery mode (item 4)

Today, delivery is `django` (the production choice of 2026-10-30), and Django now verifies every
read against S3's stored checksum. In `LAI_ASSET_DELIVERY=s3` mode, the browser fetches the
presigned URL directly, and only TLS protects the bytes in transit. **Design** (only if `s3` mode
is ever enabled): the loader hashes the fetched `ArrayBuffer` with `crypto.subtle.digest('SHA-256')`
and compares it with the resolver's `sha256` before parsing. On a mismatch it drops the bytes and
uses the bundled file or the placeholder (ASSET-FALLBACK-01). Cost: one hash per load, at most
50 MiB per model. **Not done**: `s3` mode is not enabled, and this is a React change that needs
its own ticket.

### G2. Signed CloudFront delivery with OAC (AM-11, item 2 and 5)

This was deferred by decision (ASSET_LIBRARY section 8). **Design**, for when Django bandwidth
becomes material:

- Add a separate behaviour, `/asset-files/*`, on the existing site distribution, or a dedicated
  distribution. Its origin is the asset bucket through **OAC**, with a bucket-policy grant limited to
  `cloudfront.amazonaws.com` with `AWS:SourceArn` = that distribution, on `assets/*` only. The
  `processing/` and `children/` paths are never granted, and the photo and speech buckets never
  become origins (the new crossStackReferences test must then allow exactly this one origin).
- **Trusted key group** and signed URLs (`GLTFLoader` sends no cookie across origins; on the same
  origin, signed cookies scoped to `/asset-files/` also work). The private key lives in Secrets
  Manager and is read only by Django. Use a short TTL (at most 15 minutes): a CloudFront-signed URL
  cannot be revoked, so retiring a version stops it only once its URLs expire. That is the same
  trade-off as `s3` mode, and the reason `django` delivery is the default for child-facing content.
- Cache policy: keyed on the path only (the key embeds `versionId`), honouring the object's
  `immutable` Cache-Control. **No invalidation path is needed**: a new version means a new key. An
  emergency purge (a version retired for safety) is `create-invalidation` on
  `/asset-files/assets/<family>/<asset id>/<version uuid>/*`. That is an owner-run, approved AWS
  call, recorded in the runbook.
- No access logs, as for the site (request paths can carry child ids, ADR-025 and G10).

Owner approval needed: ADR (or an ADR-035 amendment), CDK change and deployment.

### G3. Licence evidence at publish for every family (item 8)

**D-H1** (`feature/D-H1-licence-publish-enforcement`, another LAI-14 agent) adds
licence-evidence enforcement to `publish_refusal`. This PR deliberately leaves
`services.publish_refusal` and `licences.py` unchanged so that D-H1 merges without conflict. The
AM-16 procedure (step 5) checks whichever refusal is on `main` at the time it is run.

### G4. Smaller items reviewed and deliberately not changed

- **Delete markers on the asset bucket.** Unlike the photo bucket, it has no
  `expiredObjectDeleteMarker` rule. Deletes are rare (never-published versions and orphan audits),
  so the leftover markers cost nothing material. Adding the rule would be a template change to a
  deployable stack, so it is left for an owner-approved infra change.
- **Bucket policy that denies `PutObject` without a checksum.** Django is the only writer and always
  sends `ChecksumSHA256`, and the IAM policy is the boundary. This is optional hardening for an
  infra change.
- **Retirement in `s3` mode** cannot revoke a presigned URL that was already issued (TTL at most
  3600 s by default). This is a documented property (ASSET_LIBRARY section 8) and the reason for
  the `django` default.
- **Deployed acceptance (AM-16)** is the procedure in
  [AM-16-asset-delivery-verification.md](../infrastructure/AM-16-asset-delivery-verification.md).
  It is owner-run only.

## 4. Owner approvals needed

| # | Approval | For |
|---|---|---|
| A1 | Review and merge of this draft PR, after full CI and an independent peer review | Items 4 and 9 code; tests and docs |
| A2 | A DEV window to run the AM-16 procedure: deployed `LaiAssetStorage-dev`, `LaiChildPhotos-dev`, `LaiDevPlatform-dev` and `LaiFrontend-dev`, and a release that contains this PR | AM-16 acceptance. Every step is owner-run |
| A3 | Merge of D-H1, ideally before AM-16 step 5, so that the licence refusal is checked in its final form | Item 8 |
| A4 | Optional: whether to adopt G1 (client hash) if `s3` delivery is ever enabled | Item 4 |
| A5 | Optional: an ADR and infra change for AM-11 (G2), and the G4 hardening (delete-marker rule, checksum-required bucket policy) | Items 2, 5 and 6 at scale |

## 5. Tests run for this PR (targeted, development cadence)

- Python, PostgreSQL 18, database `lai_lai14_d`: `apps/assets/tests/test_storage.py`,
  `apps/core/tests/test_settings.py`, `apps/assets/tests/test_resolver_api.py`,
  `apps/assets/tests/test_artifact_retention.py`, `apps/assets/tests/test_artifact_results.py`,
  `apps/assets/tests/test_lifecycle.py`. Counts are in the status file.
- CDK (vitest, in memory, no AWS): `infra/lib/crossStackReferences.test.ts`,
  `assetStorageStack.test.ts`, `childPhotoStorageStack.test.ts`, `frontendStack.test.ts`;
  `tsc --noEmit -p infra/tsconfig.json`.
- Local synthesis with no credentials and no lookups: `LAI_ENV=dev`, a placeholder account
  `123456789012`, `us-west-1`, the AWS credential and config files pointed at `/dev/null`, the
  instance metadata service disabled, and output in a scratch directory. All six dev templates were
  written. No CDK source changed in this PR (only a test), so the templates are those of `main`.
