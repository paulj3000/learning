# Shared Django Asset Library (LAI-2200)

Status: AM-1 to AM-10 merged into `main` on 2026-10-25 after merge verification (section 18).
AM-13 and AM-17 (Django Admin ownership, images and audio, lifecycle completion; ADR-045) merged
into `main` in `5222b690` on 2026-11-02. **Owner-reported local QA accepted 2026-11-05**: QA-01 to
QA-07 and the Treasure Rush integration pass, in an isolated local environment. That is not
deployed AWS acceptance: **AM-16** (deployed dev S3 and Django signed delivery) and **AM-11**
(signed CloudFront, deferred) stay open. Closure report:
`docs/qa/ASSET_LIBRARY_CLOSURE_2026-11-11.md`.
**Treasure Cove uses it (TR-10, 2026-10-30):** with `VITE_BACKEND=django`, the cove's models
resolve through the asset library, so a version published in Django Admin reaches the game with
no React rebuild (section 15). **AWS storage is defined but not deployed:** `infra/` synthesizes
the private bucket and the Django role policy (section 12); deploying it, and hosting Django at
all (LAI-1004), are approval steps nobody has taken. Signed CloudFront delivery (AM-11) is not
needed for launch (section 8). The admin preview was checked in headless Chromium with software
WebGL. The child app's Django path, TR-10 included, has not been checked in a browser.
Decision record: ADR-035 in `docs/DECISIONS.md` (Accepted 2026-10-25).

An administrator uploads a 3D model once, validates it, publishes an immutable version, and any
island, region, adventure or quest refers to it by its stable asset id. No source change, no
duplicate upload.

## 1. What already existed, and what this reuses

| Existing piece | Role here |
|---|---|
| `catalog.ContentAsset` (LAI-0304), keyed by `asset_id` | **The asset definition.** One identity for the whole platform (CLAUDE.md section 20: no second catalog). Extended with Django-owned fields; rows can now also be created in Django |
| `catalog.asset_refs.validate_asset_ref` | Unchanged: region rows and catalog rows still reference assets by id |
| Bundled manifest (`react/src/features/island-map/three/assets/manifest.ts`) and `BUNDLED_ASSET_RESOLVER` | Unchanged; the fallback for every id Django does not publish |
| `AssetResolver` contract and the LAI-2106 loader (`assetLoader.ts`, cache, failed-load eviction, events) | Unchanged; the Django adapter is another `AssetResolver` |
| Earlier client-side upload checks (GLB header, 50 MB limit) and key layout (ADR-030) | Same rules, now enforced on the server |
| LAI-0404 / ADR-034 Django Admin | The admin surface. Extended with Django permissions and groups (ADR-035) |
| LAI-1002 (RDS, S3) | **Not built.** Storage is an abstraction with S3, local and in-memory backends |

## 2. Concepts

```text
AssetDefinition (= catalog.ContentAsset, stable id "npc-pip")
  ├── AssetVersion 1  (immutable binary, sha256, storage key, metadata)   PUBLISHED
  ├── AssetVersion 2  (immutable binary)                                  PUBLISHED  <- default
  └── AssetVersion 3  (uploaded, validation failed)                       REJECTED
AssetReference = "npc-pip" (follows the default) or "npc-pip@1" (pinned)
```

- **Definition:** id (slug), display name, description, runtime `kind` (`character`, `prop`,
  `collectible`, `kit-piece`, the engine's vocabulary), browsing `category`, free `tags`,
  `status` (`ACTIVE` or `RETIRED`), `origin` (`EXPORT` or `DJANGO`), `default_version`.
- **Version:** number (1, 2, 3 per asset), `version_id` (UUID, immutable, used in URLs and
  cache keys), storage key, original file name, content type, size, SHA-256, format (`glb` or
  self-contained `gltf`), detected metadata (animation clips, bounds, counts), validation report,
  status, timestamps and who uploaded or published it.
- **Publication:** a version's own status says whether gameplay may use it. The definition's
  `default_version` says which published version an unpinned reference gets. Several published
  versions may exist at once; exactly one is the default.
- **Reference:** a stable id, never an S3 URL. A pin (`id@n`) asks for one exact published version.

## 3. Lifecycle

```text
upload (checksum + validate) -> VALIDATED -> publish (re-verify) -> PUBLISHED -> retire -> RETIRED
                                                   \-> REJECTED (stored bytes or definition changed)
A file that fails validation at upload is never stored and makes no row: the admin sees the
findings on the form. DRAFT is created only by asynchronous model validation (section 26):
with LAI_ASSET_ASYNC_VALIDATION=on a GLB upload is stored as DRAFT, and its background job moves
it to VALIDATED or REJECTED. With the flag off (the default) upload and import validate
synchronously as above.
```

| Action | Who (permission) | Effect |
|---|---|---|
| Create a definition | `catalog.add_contentasset` | `origin=DJANGO`, `status=ACTIVE`, no versions |
| Upload a version | `assets.add_assetversion` | Server makes the key, checksums, stores, validates in one step. Passing: `VALIDATED`. Failing: `REJECTED` |
| Publish | `assets.publish_assetversion` | `VALIDATED` to `PUBLISHED`. The first published version becomes the default |
| Make default | `assets.publish_assetversion` | Points `default_version` at another **published** version of the same asset |
| Retire a version | `assets.retire_assetversion` | `PUBLISHED` to `RETIRED`. Refused while it is the default unless another published version takes over |
| Retire a definition | `assets.retire_assetversion` | `status=RETIRED`; nothing of it resolves |
| Delete | `assets.delete_assetversion` | Only never-published versions (`DRAFT`, `VALIDATED`, `REJECTED`); the stored file is deleted after the row commits. Published and retired versions are never deleted |

Immutability: once a version has been published its binary fields (number, key, checksum, size,
type, format, metadata) cannot change (model guard plus admin read-only fields). A new model
is always a new version and a new object key.

## 4. Supported formats

- `glb` (glTF 2.0 binary), as today.
- `gltf` (glTF 2.0 JSON) only when self-contained: every buffer and image is an embedded
  `data:` URI, like the generated pack in `public/models/`.
- Not accepted: external `uri` references of any kind, `KHR_draco_mesh_compression` and
  `EXT_meshopt_compression` (the loader has no decoders configured), FBX, Blender files, ZIP or
  RAR. There is no general conversion pipeline; export browser-ready glTF from the authoring
  tool. The one exception is a declared environment pack (section 23), whose GLB models are
  prepared (split, re-oriented, grounded, sized) by the import before the same validation.

The type comes from the file's content (GLB magic or a glTF JSON document), never the extension.

## 5. Validation (`apps/assets/validation.py`)

One service, used by upload, import and publish. Reads at most the configured limits, never
executes anything, never follows a URI. Each finding is `{code, severity, message, path}`;
any `error` means `REJECTED`. Checks: identity (id pattern, definition active), format by
signature, size (`LAI_ASSET_MAX_UPLOAD_BYTES`, default 50 MiB = 52,428,800 bytes, and for a GLB
`LAI_ASSET_MAX_GLB_BYTES`, section 13; JSON chunk 16 MB, and before parsing at most 64 levels
of nesting and 1,000,000 structural elements, `docs/processing/GLB_VALIDATION.md` section 3),
GLB header,
length and chunk layout, glTF `asset.version == "2.0"`, buffer, buffer-view and accessor
bounds, embedded-only resources with allowed image types (PNG or JPEG; embedded WebP is refused
until end-to-end compatibility is demonstrated, owner 2026-11-22), supported extensions only, mesh,
node and accessor count limits, a default scene with geometry, animation names (unique; a name
outside the clip vocabulary is an `unknown_clip` warning, not a refusal (owner, 2026-11-22); every
clip the definition already declares must still be present),
bounding box from `POSITION` min and max through the node transforms, and kind and category
compatibility. SHA-256 is computed from the stored bytes and re-verified before publishing.

## 6. Storage (`apps/assets/storage.py`)

`AssetStorage` with `put(key, stream, content_type, sha256)`, `open`, `delete`, `exists`,
`list(prefix)`. Backends: `S3AssetStorage` (boto3; private bucket; `ChecksumSHA256` sent so S3
verifies the bytes; `IfNoneMatch="*"` so an existing key is never overwritten),
`LocalAssetStorage` (development, under `lai/.asset-storage/`), `MemoryAssetStorage` (tests).
Keys are made by the server only: `assets/models/<asset_id>/<version_id>/model.<glb|gltf>`.
A failed database write after a successful upload deletes the object; `manage.py
asset_storage_audit` lists objects with no version row (`--delete` removes those older than a
day).

## 7. Resolution API (child-facing, read-only)

`GET /api/v1/children/<child_id>/assets/?ids=npc-pip,treasure-chest@2` (Cognito bearer token of
the child's parent; up to 100 ids; `ChildScopedAPIView`, so another family's child is a 404).

```json
{"assets": [
  {"ref": "npc-pip", "id": "npc-pip", "status": "resolved", "kind": "character",
   "category": "npc", "version": 2, "versionId": "7c0e...", "sha256": "ab12...",
   "format": "glb", "contentType": "model/gltf-binary", "sizeBytes": 48211,
   "url": "/api/v1/asset-files/<signed token>/model.glb", "urlExpiresAt": "2026-10-25T18:00:00Z",
   "clips": ["Idle", "Talk"], "dimensions": {"x": 0.6, "y": 1.4, "z": 0.5},
   "cache": {"key": "npc-pip@7c0e...", "immutable": true, "ttl": 3600}},
  {"ref": "treasure-chest@2", "id": "treasure-chest", "status": "unavailable"},
  {"ref": "old-boat", "id": "old-boat", "status": "retired"}
]}
```

`ref` echoes the requested reference (with its pin), so one request can ask for `npc-pip` and
`npc-pip@1` side by side. Duplicate references are answered once. In `s3` mode `url` is an
absolute `https://` presigned URL. Methods other than GET are 405.

- `resolved`: a published version (the default, or the pin). Only published data is returned,
  never drafts, uploader names, storage keys or validation reports.
- `unavailable`: unknown id, nothing published, a draft-only asset, or a pin to a version that is
  not published. Indistinguishable on purpose, so drafts cannot be discovered.
- `retired`: the definition or the pinned version was retired. The client uses the bundled
  file if one exists, otherwise its placeholder. A retired 3D asset that the app still ships (it
  has a `bundled_path`) keeps its `collision`, from its default version's profile, so retiring it
  never makes the bundled model walk-through (owner decision, 2026-11-24). A retired version of
  an asset that is still live carries no `collision`.
- Malformed ids are a 400. Two queries per request regardless of how many ids.

## 8. Delivery

The URL is self-authorizing because `GLTFLoader` fetches without an `Authorization` header.
Two modes (`LAI_ASSET_DELIVERY`):

- `django` (default; any storage): `/api/v1/asset-files/<signed token>/model.glb`. The token
  names a version and an expiry and is signed with the Django secret. On every fetch Django
  re-checks that the version is still published and its asset active, so **retiring takes
  effect immediately for new fetches**. Costs Django bandwidth.
- `s3` (production with the bucket): a presigned `GetObject` URL for the private object. Valid
  until it expires (`LAI_ASSET_URL_TTL_SECONDS`, default 3600): **retirement does not revoke a
  URL already issued**, it only stops new ones.

Both modes reuse one URL per version per half-TTL window, so a browser's HTTP cache hits
across scenes. The bytes of a version never change, so responses are cacheable for the URL's
remaining life and the loader's in-memory cache (keyed by asset id) needs no invalidation.
Section 8.1 says exactly what makes two URLs equal.
Cross-origin: the API is same-origin by design (no CORS on Django, TR-D14; the React host must
route `/api/*` to Django; CloudFront does, `infra/lib/frontendStack.ts`). In `s3` mode the bucket
needs a CORS rule allowing `GET` from the app origin (`allowedOrigins` in `infra/`, section 12).
A Content-Security-Policy, when one is added, needs `connect-src` for the bucket host in `s3`
mode.

**Production choice (2026-10-30): `django` delivery from the private S3 bucket.** Storage is S3
(`LAI_ASSET_STORAGE=s3`), delivery stays `django`:

- The browser only ever talks to the app's own origin. The bucket needs no CORS rule and is never
  reachable from a browser; the CSP needs no bucket entry.
- Retiring a version stops it at once, which matters for child-facing content.
- The cost is Django bandwidth: the cove's three bundled models are about 17 KB together, cached by the
  browser for the URL's life (`private, max-age=<remaining>, immutable`) and by the loader for
  the visit.

### 8.1 Stable delivery identity (owner, 2026-11-25)

A delivery URL is a pure function of the version's canonical identity and the window:

- **Identity.** Caching and deduplication key on `asset@versionId`, the resolver's
  `cache.key`. `versionId` is a UUID that never changes and never names two files, and a
  version's bytes never change (`sha256` is the `ETag`). The client's media and audio caches key
  on `cache.key` (`mediaAssets.ts`, `AudioEngine.ts`); the model loader caches by asset id for
  its own lifetime.
- **Equal URLs.** The same version in the same half-TTL window gets the same URL for every
  request, child and family. The `django` token is `Signer(salt="lai.assets.delivery.v2")` over
  `{v: versionId, e: expiry}` and nothing else: no child, user or storage key. It is not
  `signing.dumps`, whose `TimestampSigner` stamped the signing second, so two requests a second
  apart used to get two URLs for the same bytes (and a flaky test). `s3` presigns once per
  version and window (Django cache key `lai-asset-url:<versionId>:<window>`).
- **Different URLs.** A different version, or the next window, gets a different URL. Replacing
  an asset (a new default version) changes `cache.key` and the URL at once, so nothing serves
  the old file under the new identity. An old version's URL keeps serving that version's own
  bytes until it expires or the version is retired.
- **Unchanged.** Expiry (`e`, checked on every read), the publication and retirement re-check
  on every `django` fetch, the file-name check, private objects and presigned `s3` URLs, and
  preview tokens (their own salt; neither kind is accepted as the other).
- **Rollout.** Tokens signed the old way (`lai.assets.delivery.v1`, timestamped) are still read
  until their own expiry, so a deploy breaks no URL a client holds. New URLs are never issued
  in the old format. Once every v1 token has expired (one TTL after deploy), the v1 branch in
  `delivery.read_token` can be removed.
- No engine or client change: the resolver's answer has the same shape.

Tests: `apps/assets/tests/test_delivery_identity.py`, `test_resolver_api.py`.

Switch to `LAI_ASSET_DELIVERY=s3` (presigned URLs straight from the bucket) only if model
traffic becomes material; deploy the stack with `allowedOrigins` first. **CloudFront is not
added:** nothing in the repository serves assets through a distribution yet, and presigned S3
URLs already give private, short-lived, cacheable delivery. Signed CloudFront URLs (AM-11) stay a
later optimisation for when LAI-1005's distribution exists.

## 9. Consistency rules

| Event | Behaviour |
|---|---|
| New version published | Nothing changes for unpinned references until it is made the default |
| Default changes | New resolutions get the new version; a running scene keeps what it loaded (the loader caches by id for the session) |
| Version retired | Pins to it and the default (if it was) stop resolving; the default must be moved first |
| Definition retired | Every reference to it is `retired` |
| Older adventure pins `id@1` | Keeps getting version 1 while version 1 is published |
| Scene already loaded the asset | Unaffected: parsed geometry is in memory |
| URL expires while a scene runs | Loaded assets are unaffected. The adapter re-resolves before loading anything whose URL is within 60 s of expiry |

## 10. Frontend adapter

`react/src/api/assets/djangoAssetResolver.ts` implements `AssetResolver`. It batches the ids a
scene asks for in one tick into one request, caches answers until their URL is near expiry, and
falls back to the bundled resolver for `unavailable` and `retired`. When the fallback also does
not know the id, it rejects, which is the loader's existing failure path: the runtime draws the
TR-7a placeholder. It lives outside the engine folder, so the engine still imports no backend
client.

Why an id fell back is reported (`onIssue`, default `reportAssetResolutionIssue`, a console
warning): `not-published` for an `unavailable`, `retired` or unusable answer (expected while
assets migrate), and `request-failed` with the `ApiError` kind and status when the request
itself failed (signed out, another family's child, Django down). A failed request still plays
on bundled files, but it is never reported as "not published", and it is not cached, so the
next load asks again. Treasure Cove uses it (TR-10, section 15).

## 11. Import (`manage.py import_assets`)

- `--from-bundled`: every export-origin `ContentAsset` whose `bundled_path` exists under
  `react/public` becomes a validated version (not published), matched by SHA-256, so a re-run
  creates nothing new. `--ids a,b,c` limits it to those ids (Treasure Cove:
  `--ids npc-pip,treasure-chest,ground-tile`); an id that is not an exported bundled asset is
  listed as `unknown_asset`. The Django image carries `react/public/models`, so this runs as a
  one-off container task against production storage (section 19).
- `--dry-run` reports without writing. Nothing is deleted in S3, and no gameplay reference
  changes.
- Each import goes through `services.upload_version`, and the report lists every imported file
  with its version's status (for example `rock version 1: Imported (VALIDATED) from
  /models/rock.glb`; `--json` adds `status` to each imported entry). With
  `LAI_ASSET_ASYNC_VALIDATION=on` (section 26) an imported GLB is a `DRAFT` with a queued
  `asset.validate_model` job, reported as `Imported (DRAFT, background validation queued)`, and
  it becomes `VALIDATED` or `REJECTED` only when the background validator's result arrives (with
  the inline jobs backend, before the command returns). `.gltf` files stay synchronous. A rerun
  skips a draft like any other version of the same bytes; a `REJECTED` one does not count, so the
  file would be imported again as a new version.

## 12. AWS storage (`infra/`, synthesized, not deployed)

`infra/lib/assetStorageStack.ts` (CDK, the first stack of LAI-1001's `infra/` app) defines
`LaiAssetStorage-<env>` for `dev` and `prod`. How to synthesize and deploy it: `infra/README.md`.

| Piece | Definition |
|---|---|
| Bucket | `lai-assets-<env>-<account>-<region>`. Block Public Access (all four), bucket-owner-enforced (no ACLs), SSE-S3, a bucket policy denying non-TLS requests, retained when the stack is deleted, termination protection on `prod` |
| Versioning | On. Keys are immutable, so no live object ever has two versions; a deleted object (a never-published version, or `asset_storage_audit --delete`) stays recoverable for 30 days, then expires. Incomplete multipart uploads are aborted after a day |
| IAM | Managed policy `lai-django-asset-storage-<env>`: `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on `arn:aws:s3:::<bucket>/assets/models/*`, `assets/images/*` and `assets/audio/*` (`ASSET_KEY_PREFIXES` in `infra/lib/assetStorageStack.ts`); `s3:ListBucket` on the bucket. Attached to the Django workload role (`djangoRoleArn`) or attached by hand. No IAM user, no access key, no `s3:*`, no version deletes |
| Why ListBucket has no prefix condition | `list_objects_v2` sends a prefix, but `head_object` on a missing key does not, and without ListBucket S3 answers it 403 instead of 404, which `asset_storage_audit` would report as a failure. The bucket holds nothing else |
| CORS | None by default (`django` delivery). With `allowedOrigins`, one rule: `GET` and `HEAD`, those explicit `https://` origins only, `Range` request header, `Content-Length`, `Content-Type`, `ETag` exposed, one hour preflight cache. Wildcards and plain `http://` (other than localhost) are refused at synth |
| Credentials | From the workload role through the default AWS SDK chain (`boto3.client("s3")`). Nothing in settings, `.env` files or the React build. Local development keeps `local` storage and needs no AWS credentials |

**Child photos are not here (ADR-042).** Parent-uploaded child photos live in the separate
private bucket `LaiChildPhotos-<env>`, owned by the child profile subsystem, never published and
never served through a CDN (`docs/platform/CHILD_PHOTO_STORAGE.md`). The asset bucket and its
policy were reviewed for that decision and left unchanged.

Deploying it is a Phase 10 approval step (`docs/DJANGO_MIGRATION_ROADMAP.md`). No test makes a
live AWS call: `infra/lib/assetStorageStack.test.ts` asserts on the synthesized template, and
`apps/assets/tests/test_storage.py` stubs boto3.

## 13. Configuration

| Variable | Default | Meaning |
|---|---|---|
| `LAI_ASSET_STORAGE` | `local` (local), `memory` (test), required in production | `s3`, `local` or `memory` |
| `LAI_ASSET_BUCKET`, `LAI_ASSET_REGION` | none | Required for `s3`; never hard-coded |
| `LAI_ASSET_DELIVERY` | `django` | `django` or `s3` |
| `LAI_ASSET_URL_TTL_SECONDS` | 3600 | Delivery URL lifetime (60 to 43200) |
| `LAI_ASSET_MAX_UPLOAD_BYTES` | 52428800 (50 MiB) | Model upload limit, `.glb` and `.gltf` (also the largest model the admin preview shows) |
| `LAI_ASSET_MAX_GLB_BYTES` | 52428800 (50 MiB) | GLB processing and inspection limit, 1,048,576 (1 MiB) to 52,428,800 (50 MiB); anything else refuses to start. See below |

Production (`config.settings.production`) refuses to start unless `LAI_ASSET_STORAGE=s3` and both
`LAI_ASSET_BUCKET` and `LAI_ASSET_REGION` are set, so a container can never fall back to its own
disk. The key prefixes (`assets/models/`, `assets/images/`, `assets/audio/`, one per family in
`formats.py`) are fixed in code and in the IAM policy, not a setting. The React build needs
nothing new: `VITE_DJANGO_API_BASE` (only for a non-same-origin API) is the whole client
configuration (Django is the only backend; `VITE_BACKEND` was removed); no bucket name, key or credential ever
reaches Vite.

**GLB limit (owner decision 2026-11-17).** `LAI_ASSET_MAX_GLB_BYTES` is one number for every GLB
step: the Admin upload of a `.glb`, the `asset.validate_model` request's `limits.max_input_bytes`
(min of the `glb-default` profile and the setting) and the `asset.inspect` payload's `max_bytes`,
which the media worker enforces. The effective limit is min(`LAI_ASSET_MAX_GLB_BYTES`,
`LAI_ASSET_MAX_UPLOAD_BYTES`) (`apps.assets.validation.max_glb_bytes`), so lowering the model
upload limit still lowers it. Bounds, checked in settings with `ImproperlyConfigured`: a whole
number of bytes, at least 1 MiB, at most `LAI_ASSET_GLB_CEILING_BYTES` (50 MiB, a constant, not an
environment variable). The ceiling is the GLB validator profile's own input limit (`glb-default`
v1, 50 MiB), which is below the 64 MiB `asset.inspect` hard ceiling: a larger GLB could be
uploaded but never validated in the background, so raising the ceiling needs a new profile version
first. `.gltf`, images and audio are unaffected (they keep `LAI_ASSET_MAX_UPLOAD_BYTES`,
`LAI_ASSET_MAX_IMAGE_BYTES` and `LAI_ASSET_MAX_AUDIO_BYTES`).

- *Upload.* A GLB above the limit is refused from its size and 12-byte header, before it is
  hashed or stored, with the `too_large` finding ("The file is N bytes; the limit for GLB models
  is M bytes."), as `invalid_file`; nothing is stored, no version or job is created. The upload
  page lists the GLB limit beside the others.
- *Validate in background.* A GLB above the limit gets no job: the request is refused with
  `resource_limit_exceeded` before anything is written, and the action says the file is larger
  than the limit. The version is unchanged.
- *Inspect in background.* A GLB above the limit gets no job (`object_too_large`), and the action
  goes on with the other selected versions. A worker refuses an object above the payload's
  `max_bytes` with `object_too_large`; a payload without `max_bytes` (sent before this change, or
  for another format) keeps the 64 MiB ceiling.
- *Already published GLBs above a (lowered) limit* are not invalidated: they stay `PUBLISHED`,
  resolve and are delivered as before (delivery and the resolver do not read the GLB limit).
  Revalidating one is refused with `resource_limit_exceeded` and inspecting one with
  `object_too_large`, with no job and no change. Publishing a `VALIDATED` GLB re-runs the upload
  checks on the stored file, so one above the current limit is rejected (`too_large`) at publish,
  exactly as a lowered `LAI_ASSET_MAX_UPLOAD_BYTES` always did. With the default of 50 MiB no
  stored GLB can be above the limit, because the model upload limit was already 50 MiB.
- *nginx.* Both templates (`deploy/native/nginx.conf.template`,
  `deploy/ec2/nginx/default.conf.template`) set `client_max_body_size 55m` (55 MiB = 57,671,680
  bytes): the 50 MiB file plus 5 MiB of multipart overhead, so Django, not nginx, refuses an
  oversized file with a readable message. Django's `DATA_UPLOAD_MAX_MEMORY_SIZE` does not apply
  to file parts; `FILE_UPLOAD_MAX_MEMORY_SIZE` (5 MiB) only moves larger uploads to a temporary
  file. `tests/deploy/test_upload_body_limit.py` checks the templates.

The admin preview (section 17) adds no variable. Its token lifetime is the constant
`apps.assets.preview.PREVIEW_TTL_SECONDS` (600 seconds).

## 14. Work breakdown (LAI-2200)

| Id | Task | Status |
|---|---|---|
| AM-1 | Architecture and contract (this document, ADR-035) | Done |
| AM-2 | Models and migrations | Done |
| AM-3 | Model validation service | Done |
| AM-4 | Storage abstraction and upload lifecycle | Done |
| AM-5 | Django Admin management, permissions and groups | Done |
| AM-6 | Published-asset resolver API and delivery | Done |
| AM-7 | Frontend Django resolver adapter | Done |
| AM-8 | Existing asset import tooling | Done |
| AM-9 | Security and integration tests, documentation | Done |
| AM-10 | Admin 3D model preview (section 17) | Done (unit-tested; not checked in a browser) |
| AM-11 | Signed CloudFront delivery | Not needed for launch (section 8); later optimisation once LAI-1005's distribution exists |
| AM-12 | Production S3 storage: bucket, IAM, CORS, image, runbook (sections 12 and 19) | Done as code and documentation; deploying it is an approval step |
| AM-13 | Non-model asset kinds: textures, images and sprites, audio. Each family gets validation, a key directory under `assets/`, a matching IAM prefix and previews (section 21) | **Done 2026-11-02, in `main` (`5222b690`)**; owner-reported local QA accepted 2026-11-05. Animation clips remain a property of models. Not checked against AWS (AM-16) |
| AM-14 | Administrator REST API (section 20) | **Superseded by ADR-045 (2026-11-02): removed.** Staff administer assets in Django Admin only |
| AM-15 | React staff pages on that API (section 20) | **Superseded by ADR-045 (2026-11-02): removed**, together with the earlier upload wizard and the admin "Game assets" hub |
| AM-16 | End-to-end publish and delivery verification on the deployed dev environment, now through Django Admin | **Not started, pending**: needs LAI-1002/1004 (dev platform), the asset bucket deployed, and a browser/manual pass against them. Local QA does not satisfy it. Nothing in `main` claims it |
| AM-17 | Django Admin lifecycle completion under ADR-045: rollback, reactivation, stored-file verification, admin-history audit, image and audio previews (section 21) | **Done 2026-11-02, in `main` (`5222b690`)**; owner-reported local QA accepted 2026-11-05 |

## 15. Treasure Rush TR-10 (done 2026-10-30)

```text
Treasure Cove entity (asset id "npc-pip")
  -> regionAssetsFor(child, region)             react/src/features/region-play/regionAssets.ts
  -> createAssetLoader(djangoAssetResolverFor(child))
  -> GET /api/v1/children/<child>/assets/?ids=npc-pip,treasure-chest,ground-tile
  -> published default version -> signed URL     (bundled file if nothing is published)
  -> GLTFLoader -> clone (SkeletonUtils for rigged models) -> scene
```

- **Which regions.** Regions served by the play API (today only Treasure Cove) in a build with
  `VITE_BACKEND=django`. Source-controlled regions, and every build without it, keep the bundled
  loader, so nothing changes for them.
- **When a new version shows.** Each visit builds its own resolver and loader, so a version made
  the default is what the child gets the next time they enter the cove. A visit in progress
  keeps what it loaded (section 9). No React rebuild is involved.
- **Fallbacks.** Published version, else the bundled file for that id, else the TR-7a
  placeholder. A failed request (auth, scope, network) also plays on bundled files but is
  reported as a failure, not as "not published" (section 10). The browser never reads a bucket directly.
- **Animations.** The loader hands the scene the parsed glTF unchanged: clips keep their names,
  and the clone is skeleton-safe. The chest finds `Open` by name, Pip loops `Idle` and plays
  `Talk`/`Wave`. Upload validation refuses a new version that drops a clip the definition
  declares (section 5), so a replacement cannot silently break them.
- **Placeholders (TR-7a).** A model that fails draws a primitive box of the admin's placeholder
  size (`placeholder_width/height/depth`), named `missing-model:<asset id>`; the chest keeps its
  built chest; a ground tile that fails becomes a plain floor. Each failure is a console warning
  naming the entity and the error.

Inventory of the cove's runtime models (all three are export-origin `ContentAsset` rows after
`load_content`; none is published until an administrator does it):

| Asset id | Used for | Bundled fallback | Kind | Clips the game uses | Cove placement |
|---|---|---|---|---|---|
| `npc-pip` | Pirate Pip (NPC, `cove-pip`) | `/models/npc-pip.gltf` | `character` | `Idle` (loops), `Talk`, `Wave` | `WorldObjectPlacement.asset_id` |
| `treasure-chest` | The chest (`cove-chest`), drawn open from server state | `/models/treasure-chest.gltf` | `prop` | `Open` (held on its last frame) | `TreasureChest.asset_id` (default), `open_clip` |
| `ground-tile` | The cove floor (tiled, instanced) | `/models/ground-tile.gltf` | `kit-piece` | none | Region default ground (`scene.groundAssetId` overrides) |

Browser verification in a Django-enabled build has not been done (owner: after deployment).

## 16. Open decisions

- **ADR-035 was accepted on 2026-10-25** after the implementation was checked against it. What
  follows is deferred work, not open parts of that decision.
- **Delivery mode in production:** decided 2026-10-30, `django` from the S3 bucket (section 8).
  Revisit with `s3` delivery or signed CloudFront URLs (AM-11) if model traffic grows.
- **Licence and source fields** are not modelled as columns; the import keeps only tags. Pack
  imports (section 23) record licence and source in the version's immutable `metadata` and the
  definition's `source` JSON. Whether licence tracking deserves real columns is still open.
- **Thumbnails** are not built. The interactive admin preview is (AM-10, section 17).
- **An adventure-to-asset join** (which adventure uses which asset) has no Django model.
  Catalog `LocationAsset` and region placements already reference assets by id.

## 17. Admin 3D preview (AM-10)

An administrator can inspect the actual stored model in 3D before publishing it, or at any time
after. Viewing it is read-only: it never publishes, retires, or changes a version, its default
designation, or its definition (a test checks every lifecycle field before and after).

**Where.** Each row on the Asset versions list has a "Preview vN in 3D" link, and so does each
version's change page. On an asset definition's page there is one link for the definition (its
default version, or else its newest previewable version) and one per row in the versions inline.
The preview page is `/admin/assets/assetversion/<pk>/preview/`. It shows the asset name and id,
the version number and `version_id`, the format, file size, validation result, lifecycle status,
asset status, whether it is the default, its animation clips and its bounding box, next to the
viewer.

**What can be previewed.** `VALIDATED` (the point of the feature: check before publishing),
`PUBLISHED` and `RETIRED` versions, in both supported formats (`glb` and self-contained `gltf`).
`DRAFT` (never validated) and `REJECTED` (failed a check) versions are not, and neither is a file
larger than `LAI_ASSET_MAX_UPLOAD_BYTES`. Those pages say why and load no viewer.

**Who.** Active staff with `assets.view_assetversion` or `assets.change_assetversion`, so both
"Asset editors" and "Asset publishers" and every superuser. That is the same rule as the version
admin's view page, and no permission or group was added or changed. Staff without an asset role
get a 403 and see no preview links. Parents and anonymous visitors are sent to the admin login.

**How the file is delivered.** The gameplay route (section 8) serves published versions only and
is left as it is. The preview has its own route, `/admin/assets/assetversion/<pk>/preview/model/`,
which needs **all** of the following:

1. An active staff session with the view permission above. A refusal is JSON (403) and never a
   login redirect, so the viewer can say what happened.
2. A preview token in the `X-Asset-Preview-Token` request header. The page embeds a token signed
   with the Django secret (its own salt, so a gameplay delivery token is never accepted). The token
   names the version, the staff account and an expiry 10 minutes away. It is never put in a URL,
   so it stays out of access logs, referrers and browser history. A cross-site page cannot send
   the header without a CORS preflight, which Django does not answer. A token for another version
   or another account, a forged token, or no token reads as 404. A genuine but expired token is a
   410, and the viewer says to reload the page.
3. A previewable status and a size within the limit (409 and 413 otherwise).
4. Stored bytes whose SHA-256 and length still match the version record. Anything else is a 409
   and the bytes are not sent. The checksum is computed in 1 MB chunks. The same handle is then
   rewound and streamed, so memory stays at one chunk whatever the file size, and the bytes sent
   are the bytes that were verified. Every backend's `open` is seekable: memory, a local file, or
   for S3 a local temporary file the object is spooled to.

The id in the URL is an integer primary key. The storage key comes from the database row, never
from the request, so there is no path to traverse. The bytes always pass through Django, in every
storage mode: no presigned or permanent S3 URL is issued for a preview, objects stay private, and
the bucket needs no CORS rule for the admin. Responses are `Cache-Control: no-store, private`.
A storage failure is a 503 with a generic message. Logs record `asset version previewed: <id>
v<n>` (staff action, no child data) and never contain the token, a URL or a storage key.

**The viewer.** It is plain TypeScript on the project's existing Three.js and its `GLTFLoader` and
`OrbitControls`, with no React and no new dependency. It lives in
`react/src/features/assets/preview/` (outside the engine folder, since it is admin tooling, not
gameplay):

- `previewModelSource.ts`: fetches the bytes (same-origin credentials, `no-store`, redirects
  treated as refusals), maps each refusal to a fixed message (no stack traces or server detail),
  checks the size, checks that the bytes are the recorded format, and parses them. A
  `LoadingManager` URL modifier refuses any reference that is not embedded in the file (`data:`
  or `blob:`), so the browser never follows an external URI even if one got past validation.
- `modelPreviewViewer.ts`: neutral hemisphere and directional light, a ground grid and axes scaled
  to the model, the model centred horizontally and standing on the grid (it is moved through a
  wrapper group, so the model's own transforms are not touched). Automatic framing from the
  bounding box, with near and far planes and zoom limits scaled to the model, so a 1 mm prop and a
  1 km island both fit. Orbit, pan (right-drag or Shift-drag) and zoom (wheel or pinch). The
  toolbar has Reset camera (back to the first framing), Fit model (frames again from the current
  direction), Zoom in and Zoom out. Sizing follows the container with a `ResizeObserver`. It
  renders only when something changes, with no idle loop. On leaving the page (`pagehide`) it
  disposes geometries, materials, textures, helpers, controls and the renderer and removes the
  canvas. Animation clips are listed but not played; the model shows in its rest pose.
- `mountAssetPreview.ts`: reads the page's `data-` attributes and drives the status line (loading,
  ready, or an `alert` with the error) and the toolbar, whose buttons stay disabled until the
  model is shown.

**Build.** Django's image has no Node step, so the viewer is bundled into one ES module,
`lai/apps/assets/static/assets/admin/asset-preview.js` (about 630 kB, 160 kB gzipped, mostly
Three.js), and the built file is committed. `collectstatic` ships it, with
`asset-preview.css`, under hashed names like every other admin static file. Rebuild it with
`npm run build:admin-preview` (in `react/`; config `react/vite.admin-preview.config.ts`)
whenever `react/src/features/assets/preview/` changes. The bundle has no source map, because the
manifest storage would chase a `sourceMappingURL`. Prettier and oxlint skip the generated file.

**Freshness check.** `npm run admin-preview:check` (`scripts/check-admin-preview-bundle.ts`)
rebuilds the bundle with the same config into a temporary directory and fails unless it is
byte-for-byte the committed file. The build is deterministic for a given lockfile. The check
uses no network and no new dependency. It runs in CI (the `checks` job) and in `make js-check`.

**Errors shown.** Each of these has its own message: no access or a lapsed session, missing
version, not previewable, too large, checksum mismatch, storage unavailable, network failure,
expired preview, unsupported format, a file that does not parse as glTF 2.0, a model with no
visible geometry, and WebGL unavailable.

**Tests (unit).** pytest `apps/assets/tests/test_preview.py` (40): editor, publisher and
superuser access; staff without a role, parents and anonymous visitors refused on the page and
the file; unpublished (validated), published and retired previews; draft and rejected refused; the
metadata shown; no lifecycle change; token in a header only; wrong-version, wrong-account, forged,
gameplay and expired tokens; missing versions; oversized files; storage failures; checksum
mismatch; GET only; logs free of tokens and keys; links on the version and definition pages; the
static files present; reads in bounded chunks with a streamed response; a read error during the
checksum. Vitest `react/src/features/assets/preview/` (3 files, 53): fetch refusal
mapping, header-only token, size limits, abort; format sniffing; GLB and glTF parsing, external
references refused; framing for tiny and huge models; grid sizing; viewer set-up, resize,
on-demand rendering, reset, fit, zoom limits, disposal and WebGL unavailable; page states, toolbar,
and clean-up while loading. Three.js rendering itself is mocked (jsdom has no WebGL).

**Known limitations.**

- Checked in headless Chromium with software WebGL (SwiftShader) only, not on a hardware GPU or
  in Firefox or Safari.
- No animation playback, no thumbnails, no wireframe or material inspection.
- In `s3` storage mode `open` first copies the object to a local temporary file (memory up to
  8 MB, then disk). A preview therefore costs one S3 download and up to 50 MB of temporary disk
  per concurrent request. That is acceptable for staff traffic.
- A Content-Security-Policy, when one is added to the admin, must allow `blob:` and `data:`
  images for embedded textures, and `script-src 'self'` covers the bundle.

## 19. Operations: publishing Treasure Rush models, deploying, rolling back

### 19.1 Locally

`docs/TREASURE_RUSH_LOCAL_DEV.md` step 9: import the cove's three models, publish them in the
admin, and play. Local storage is `lai/.asset-storage/` and delivery is `django`; no AWS
account is involved.

### 19.2 Replacing a Treasure Rush model in Django Admin

Roles: an **Asset editor** uploads, a person the owner has given **Asset licence confirmers**
confirms its licence evidence, and an **Asset publisher** publishes and makes a version the
default (`manage.py ensure_asset_roles` creates the groups; a superuser assigns people to them
under Users; section 21.1, "Licence confirmation"). The admin path is `DJANGO_ADMIN_URL_PATH` (default `/admin/`).

1. **Asset library, Asset versions, Add** (the upload form). Pick the asset (`npc-pip`,
   `treasure-chest` or `ground-tile`; a new asset is created first under **Catalog, Content
   assets** with a stable id), choose a `.glb` or self-contained `.gltf`, upload. Validation
   runs at once: a failing file is refused with its findings and nothing is stored; a passing
   one becomes the next version, `VALIDATED`.
2. Optional: the version's **Preview** link shows the stored model in 3D (AM-10).
3. A licence confirmer checks the evidence and runs **Confirm licence (owner)** on the version
   (D-H1). Then select the version, action **Publish selected versions**. The first published version of an
   asset becomes its default; a later one is published but not yet used.
4. To switch the game to it: select it alone, action **Make the selected version the default**.
5. The next time a child enters Treasure Cove, the resolver returns the new version's URL and
   the scene loads it. No React build, no deploy.

Animated models must keep the clip names the definition declares (`npc-pip`: `Idle`, `Talk`,
`Wave`; `treasure-chest`: `Open`); validation refuses a version that drops one.

### 19.3 A new AWS environment, in order

Prerequisites outside this document: Django hosting with a workload role, RDS and secrets
(LAI-1002 to LAI-1004, `docs/DJANGO_TARGET_ARCHITECTURE.md` section 11a), and `/api/*` routed to
Django on the app's own origin (CloudFront, `infra/lib/frontendStack.ts`). Every AWS step is
an approval step.

1. **Storage.** Synthesize and deploy `LaiAssetStorage-<env>` with the Django role
   (`infra/README.md`):
   ```bash
   LAI_ENV=prod LAI_DJANGO_ROLE_ARN=arn:aws:iam::<account>:role/<django-role> \
     CDK_DEFAULT_ACCOUNT=<account> CDK_DEFAULT_REGION=<region> npm run infra:synth
   aws cloudformation deploy --stack-name LaiAssetStorage-prod \
     --template-file infra/cdk.out/LaiAssetStorage-prod.template.json \
     --capabilities CAPABILITY_NAMED_IAM --region <region>
   ```
2. **Django environment.** Besides the variables `config.settings.production` already requires
   (`DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL`, `DJANGO_CSRF_TRUSTED_ORIGINS`,
   `COGNITO_*`): `LAI_ASSET_STORAGE=s3`, `LAI_ASSET_BUCKET=<AssetBucketName output>`,
   `LAI_ASSET_REGION=<region>`. Leave `LAI_ASSET_DELIVERY` unset (`django`). No AWS key: the
   role supplies credentials.
3. **Image.** `docker build -f lai/Dockerfile -t lai-django .` (it now carries
   `react/public/models` for step 6), push it, release admin static files
   (`scripts/release-admin-static.sh`), roll the service.
4. **One-off tasks** in that image, with the same environment:
   ```bash
   python manage.py migrate
   python manage.py create_admin_account <username> --superuser --no-input   # DJANGO_ADMIN_PASSWORD
   python manage.py ensure_asset_roles
   python manage.py load_content
   ```
5. **Region content.** `python manage.py seed_treasure_rush` creates the cove as `DRAFT`.
   Publishing it in a deployed environment needs TR-3's region admin, which does not exist yet:
   `publish_treasure_rush` is local-only by design (DEBUG and loopback). **Open blocker.**
6. **Models.** `python manage.py import_assets --from-bundled --ids npc-pip,treasure-chest,ground-tile`
   (add `--dry-run` first to see what it would do). Idempotent; publishes nothing. The report
   gives each imported version's status. With `LAI_ASSET_ASYNC_VALIDATION=off` (the default)
   they are `VALIDATED`. With it `on`, each GLB is a `DRAFT` whose background validation is
   queued (section 11): wait until the jobs worker has validated it (the version's "Background
   validation" section in Django Admin shows the result and whether publishing is allowed).
7. **Publish** the three versions in Django Admin (19.2, step 3). Until then the game uses its
   bundled copies, so this step can come later. With the flag on, only a version that is
   `VALIDATED` with a passing background validation can be published; a draft is refused with
   `not_validated`, a missing or outdated pass with `processing_required`, and a `REJECTED` model
   needs a fixed file.
8. **React.** Nothing to set: every build calls Django (leave `VITE_DJANGO_API_BASE` unset for a
   same-origin API). The site is published to S3 and CloudFront by `deploy-site.yml`.
9. **Children.** A child must exist in Django to play: real families need the child-profile
   migration (LAI-0502/0602, TR-9). **Open blocker.**

Never run the import, or any publish, from the container entry point: both are explicit
administrative actions.

### 19.4 Rolling back

| What | How |
|---|---|
| A bad model version | Make the previous published version the default (19.2, step 4). Versions are immutable, so the old bytes are untouched. Retiring the bad one stops it at once with `django` delivery |
| An asset that should not be in the game at all | Retire the definition (admin action): every reference becomes `retired` and the game uses the bundled file |
| TR-10 itself | Retire the region's asset definitions (above): its models fall back to the bundled loader |
| The storage stack | It retains the bucket on delete, so tearing the stack down never deletes content. A deleted object can be restored from its noncurrent version for 30 days (`aws s3api list-object-versions`, then copy it back) |
| A whole Django release | Roll the service back to the previous image; asset rows and objects are unaffected (the asset migrations are additive) |

### 19.5 Troubleshooting

| You see | Likely cause |
|---|---|
| A loud pink box where a model should be, and `[location ...] could not place ...` in the console | The model failed to load from both Django and the bundle: a typo in the asset id, or a file the loader cannot parse. The warning carries the error |
| `[assets] "<id>" is unavailable in the asset library (expected until it is published)` | Nothing published for that id, or only drafts. The bundled file is used. Publish a version (19.2) |
| `[assets] ... is retired ...` | The definition or the default version was retired. Make another version the default, or leave the bundled file in use |
| `[assets] the asset library request failed (unauthenticated 401)` or `(not_found 404)` | Not a publishing problem. 401: Cognito settings or an expired sign-in. 404: the child does not exist in Django or belongs to another family (TREASURE_RUSH_LOCAL_DEV step 7) |
| `(network)` or `(unavailable 503)` | Django is down or `/api/*` does not reach it. Models fall back to the bundle; check the routing |
| A published version does not appear | It is published but not the default (19.2, step 4), or the child is still in the same visit: leave the cove and come back |
| The upload form refuses the file | The findings say why: external `uri`s, Draco/meshopt, an embedded WebP texture, a duplicate or dropped clip, or over the size limit (an unknown clip name is only a warning) (sections 4 and 5) |
| `asset file unavailable` in the Django log, 503 to the browser | The object is missing or unreadable in the bucket: check the role policy is attached, and run `manage.py asset_storage_audit` |
| Django refuses to start: `LAI_ASSET_STORAGE must be s3 in production` or `LAI_ASSET_BUCKET must be set` | Step 2's variables are missing |

## 18. Merge verification (2026-10-25)

Run on `feature/django-asset-manager` before merging into `main`. `origin/main` had not moved
since the branch was cut (`f279299`), so the merge had no conflicts.

| Check | Result |
|---|---|
| pytest, full suite, PostgreSQL required (`make py-test-db`) | 873 passed, 0 skipped |
| Vitest, full suite (`npm test`) | 289 files, 3030 tests passed |
| TypeScript (`npm run typecheck`) | Pass |
| Ruff lint and format | Branch issues fixed. Two failures remain and are already on `main`, unrelated: `S105` in `users/management/commands/create_admin_account.py` and the format of `users/migrations/0002_admin_accounts.py` |
| oxlint | Exit 0 (warnings only, all already on `main`) |
| Prettier | Branch issues fixed. One pre-existing `main` file remains: `react/src/api/djangoAdmin.test.ts` |
| `manage.py check`, `makemigrations --check` | Clean, no changes |
| ADR check | Pass (35 decisions) |
| Production React build (`npm run build`) | Pass. The child app's bundle contains no admin preview code |
| `docker build -f lai/Dockerfile .` | Pass. Build-time `collectstatic` hashes `asset-preview.js` and `.css` |
| Admin preview bundle freshness | Pass. It also fails, as it should, after a one-character source change |
| Playwright e2e (`npm run test:e2e`) | 7 passed |
| Browser check of the admin preview (headless Chromium, WebGL2 through SwiftShader, local Django on a throwaway PostgreSQL) | 24 of 24 checks |

The browser check is a script outside the repository. It needs a running Django, which CI's e2e
job does not start. It covered: admin login; the preview link on the version list; the preview
page with its metadata; a real validated, unpublished GLB (`kenney-tree-large.glb`) rendering
with model pixels; orbit (left-drag), pan (right-drag), wheel zoom and the zoom buttons; reset
returning to an identical frame; fit bringing a model panned out of view back to the initial
framing; resizing with the window; the version still `VALIDATED` afterwards; a version with
corrupted stored bytes showing the checksum error as an alert with the controls disabled; staff
without an asset role getting 403 on the page and the file; anonymous visitors sent to login, and
a 403 JSON response with no bytes for the file; a missing token header giving 404; and no page
errors.

## 20. Administrator API and React pages (AM-14, AM-15): SUPERSEDED, removed

> **Superseded 2026-11-02 by ADR-045.** The administrator API (`/api/v1/admin/assets/`,
> `lai/apps/assets/admin_api.py`) and the React staff pages described below no longer exist.
> The section is kept as a record of what was built and why it was removed. Staff use Django
> Admin (section 21). No route under `api/v1/admin/` is served, and a test fails if one appears.

The React admin manages Django assets through Django, never through a bucket. Files go to
Django; Django checks, stores and records them with the same services Django Admin uses
(`apps/assets/services.py`), so there is one lifecycle and one set of rules.

| Route (`/api/v1/`) | Method | Does |
|---|---|---|
| `admin/assets/` | GET | Every definition (`?kind=` filter): id, names, kind, category, status, default version, version count |
| `admin/assets/` | POST | Create a `DJANGO` definition with no versions. `assetId` must match the storage key rule (lowercase words joined by hyphens). `409 asset_exists` if taken |
| `admin/assets/<id>/` | GET | The definition, its versions (status, file name, size, format, clips, validation report) and `publishedReferences` (objects in published 3D Areas that use it) |
| `admin/assets/<id>/versions/` | POST | Multipart `file`: checksum, validate, store under `assets/models/<id>/<uuid>/model.<format>`, record `VALIDATED`. `400 invalid_model` with `details.findings`, `409 duplicate_version` with `details.version`, `413 asset_too_large`, `503 storage_failed` |
| `admin/assets/<id>/versions/<n>/publish/` | POST | Re-verify the stored bytes, then `PUBLISHED`; the first published version becomes the default |
| `admin/assets/<id>/versions/<n>/default/` | POST | Make a published version the default |
| `admin/assets/<id>/versions/<n>/retire/` | POST | Body `{"replacement": n}` when retiring the default |
| `admin/assets/<id>/versions/<n>/` | DELETE | Only never-published versions; the file is deleted after the row commits |

**Authorization.** Every route needs a verified Cognito access token in the `Admins` group, and a
provisioned account (ADR-024 A4). Every mutation also passes `admin_api.MUTATION_GATE`,
`RequiresRecentAuthentication` (LAI-0209, ADR-043, `docs/platform/RECENT_SIGN_IN.md`), checked
after the `Admins` check: a non-administrator gets `403 permission_denied` however recently they
signed in; an administrator whose Cognito sign-in is older than 300 seconds gets `403
recent_auth_required`, and the React pages ask them to sign in again and confirm, keeping the
form and chosen file, then retry once. Reads need no recent sign-in. Django Admin's own staff
permissions (section 3) are unchanged; Django Admin has no recent sign-in step of its own yet.

**What never happens.** Definitions are never deleted through the API (retire in Django Admin).
Published and retired versions are never deleted. Responses carry no storage key, bucket name,
uploader identity or credential. The original file name is kept for the admin's reference only.

**Retries.** Creating a definition that exists answers `409 asset_exists`; uploading a file the
asset already holds answers `409 duplicate_version` with that version's number, which the React
pages treat as uploaded; deleting a version that is already gone answers `404`, which the client
treats as done. A failed upload leaves no row and no object.

**React** (`react/src/routes/modelAssetPages.tsx`). A build with the Django API
(`VITE_BACKEND=django`) uses `features/assets/django/`: the model list, "Add a model" (define,
then upload; a retry only uploads) and a per-asset page with the version actions and new-version
uploads. Uploads use `XMLHttpRequest` for progress (`api/assets/djangoAssetAdmin.ts`), with one
forced token refresh after a 401, and send the token only to the configured API origin. A test
walks those pages' runtime imports and fails on any AWS SDK import.

**Not done here.** Non-model kinds (textures, images, audio) remain AM-13: they need a key family
and IAM prefix per kind, validation per format, and a runtime consumer in the engine, which is a
decision of its own. AM-16 verifies publish and delivery on the
deployed dev environment.

## 21. Django Admin asset library (AM-13, AM-17; ADR-045)

**Django Admin owns staff authoring.** React owns gameplay and parent screens, and consumes
published assets through the read-only resolver (section 7). There is no React staff asset page.

### 21.1 What staff do, and where

| Task | Where in Django Admin | Permission |
|---|---|---|
| Create a definition: id, kind, category, name, description, tags | Catalog > Content assets > Add | `catalog.add_contentasset` |
| Edit names, descriptions, categories, tags (kind and clips only on Django-made definitions) | Content assets > change | `catalog.change_contentasset` |
| Find assets | Search (id, name, description, tags); filters: status, origin, category, kind | view |
| Upload a file (a new version) | Asset versions > Add (upload form) | `assets.add_assetversion` |
| See versions, storage metadata, validation findings, thumbnail or audio player | Content asset page (versions table) and each version page | view |
| Confirm a version's licence evidence (D-H1): records who and when; needed before any publish | Action "Confirm licence (owner)" | `assets.confirm_licence` (owner-assigned only) |
| Publish; make default | Asset versions > actions | `assets.publish_assetversion` |
| Roll back to an earlier version (republishes a retired one after re-verifying it) | Action "Roll back" (select one) | `assets.publish_assetversion` |
| Retire a version or an asset | Actions "Retire" | `assets.retire_assetversion` |
| Reactivate a retired asset | Content assets > action "Reactivate" | `assets.retire_assetversion` |
| Verify stored files (present, checksum, still valid) | Action "Verify the stored files" | view |
| Delete a never-published version and its file | Version page > Delete | `assets.delete_assetversion` |

Groups come from `manage.py ensure_asset_roles` (editors, publishers, licence confirmers). Every
upload, licence confirmation, publish, default change, rollback, retirement and deletion is
written to Django Admin's history (`LogEntry`: who, when, what) and, without child data, to the
`lai.assets` log.

**Licence confirmation (owner decision D-H1; review of PR #504, 2026-12-16).** Publishing needs a
server-recorded licence confirmation (`docs/ASSET_LICENCES.md`, "Who confirms"). The permission
`assets.confirm_licence` ("Can confirm an asset version's licence evidence (owner)") is not in
"Asset editors" or "Asset publishers", and no migration, seed or command gives it to anyone.
`ensure_asset_roles` creates the group **Asset licence confirmers** holding only that permission
and never adds or removes its members. The owner assigns it by hand, signed in to Django Admin as
a superuser:

1. Run `manage.py ensure_asset_roles` once after migrating (it creates the empty group).
2. **Users > Admin accounts** (superusers only), open the person's account.
3. Under **Groups**, add **Asset licence confirmers**, and save. To see the versions to confirm,
   the person also needs view access, for example **Asset editors** as well. Removing the group
   there takes the permission away on the account's next request.
4. To check who holds it, look at each account's **Groups** on the same page. The Admin account
   form has no per-user permission field, so the group is the only way the permission is given
   there.

The confirmer opens **Asset versions**, checks the version's provenance and its archived evidence
(`docs/assets/licence-evidence/`), selects it and runs **Confirm licence (owner)**. The service
checks the permission again, refuses incomplete evidence, an archive that is missing or does not
match its recorded SHA-256, a quarantined asset and a published or retired version, and records
the confirmer, the time and the hashes of what was confirmed (read-only on the version page). A
publisher can then publish it. A publisher cannot confirm and a confirmer cannot publish, unless
the owner grants one person both. A superuser holds every permission, but must still run the
action: nothing confirms implicitly. Versions of an owner-approved pack declared in code are
confirmed by their importer (`code_pack`); Django Admin cannot record that kind.

### 21.2 Kinds, families and formats

A definition's `kind` decides the family of file it accepts. The family is read from the bytes.

| Kind | Family | Accepted formats | Limit (setting) |
|---|---|---|---|
| `character`, `prop`, `collectible`, `kit-piece` | 3D model | `.glb`; `.gltf` only if self-contained (every buffer and texture embedded as a `data:` URI) | 50 MiB (`LAI_ASSET_MAX_UPLOAD_BYTES`; a `.glb` also `LAI_ASSET_MAX_GLB_BYTES`, section 13) |
| `texture`, `image`, `sprite` | Image | PNG, JPEG, WebP | 10 MB (`LAI_ASSET_MAX_IMAGE_BYTES`), 4096 px a side, 16 M pixels |
| `audio` | Audio | MP3 (Layer III), WAV (PCM or float, 8 to 32 bit), Ogg (Vorbis or Opus) | 20 MB (`LAI_ASSET_MAX_AUDIO_BYTES`), mono or stereo, 8 to 96 kHz, 15 minutes |

External glTF dependencies are **not** supported: a `.gltf` with a relative or remote `uri` is
rejected with a finding, never published half-working. Package it as `.glb` or embed it.

### 21.3 Validation rules (all server-side, `validation.py`, `validation_media.py`)

- The format comes from the leading bytes. File name and browser content type are ignored. SVG,
  GIF, BMP, TIFF, AAC, FLAC, scripts and archives are refused as unknown.
- The family must suit the definition's kind (`wrong_file_family`).
- Structures are walked with bounds and must end where the file ends. Extra bytes after a PNG
  `IEND`, a JPEG end marker, a WebP/WAV RIFF size, the last MP3 frame or the Ogg end page are
  refused (`trailing_data`), so a polyglot file cannot be stored. PNG chunk CRCs are verified. Ogg page checksums are verified on the first 16 pages and the last
  page (`ogg_crc`), the same sample as the background audio inspection.
- Images that carry EXIF, GPS, XMP, IPTC or text metadata pass with the warnings
  `image_location_present` (a GPS tag, XMP GPS or unreadable EXIF) and `image_metadata_present`.
  The scan is bounded, reads no pixels, stores no value and never refuses a file; published bytes
  are still delivered unchanged (section 27).
- Dimensions, channels, sample rate and duration are limited; non-power-of-two textures get a
  warning, not a refusal.
- A file that fails is never stored and makes no row. SHA-256 is recorded, sent to S3 as the
  object checksum, and re-checked on publish, rollback, preview and verify.
- Object keys are made only by `object_key` from the asset id and a version UUID:
  `assets/<models|images|audio>/<asset id>/<version uuid>/<model|image|audio>.<format>`. Names the
  user supplied are kept only as display text. Every storage call refuses a key outside those
  directories, with `..`, `//`, a backslash, a leading slash or a NUL.

### 21.4 Versions, publishing and retirement

- Uploading to an asset always makes a **new version** (1, 2, 3). Identical bytes already held by
  the asset answer `duplicate_version`.
- Published and retired versions are immutable (checksum, key, metadata); the model layer raises
  `ImmutableVersion` on any change and on deletion.
- A new version is `VALIDATED` (a GLB with asynchronous validation on starts as `DRAFT`,
  section 26) and invisible to games. Only **Publish** makes it servable; the
  definition's `default_version` decides what an unpinned reference gets. React never chooses a
  version: it receives what Django resolved.
- Transitions: `DRAFT > VALIDATED | REJECTED`, `VALIDATED > PUBLISHED | REJECTED`,
  `PUBLISHED > RETIRED`, and `RETIRED > PUBLISHED` only through rollback, after the stored bytes
  are re-verified. Everything else is refused.
- **Licence gate (owner decision D-H1, 2026-12-16).** A version of any family is published only
  when its provenance is complete and permitted, its archived evidence resolves, and it carries a
  server-recorded licence confirmation (`docs/ASSET_LICENCES.md`, "Publish rule" and "Who
  confirms"; `licence_audit.publish_problem`; section 21.1, "Licence confirmation"). `services.publish_version` and, for a rollback,
  `services.republish_version` apply it through `licences.publish_refusal`; they are the only
  code that writes `PUBLISHED` (a test holds that), so Django Admin, imports, seeds and commands
  all go through it. A refusal (`licence_required`, `licence_unconfirmed`,
  `licence_evidence_required`, `provenance_required`) leaves the version unchanged and is recorded in its
  `last_publish_refusal` (shown read-only on the version page). There is no override for any
  user, superusers included, and no command flag skips it. The Admin upload form records the
  OD-7 evidence, including **Date obtained** and **Licence evidence archive**; its **Licence
  note** is a note and confirms nothing.
- **Rollback** makes an earlier published version the default; if that version was retired it is
  republished first. A version whose bytes are missing or changed, or whose licence evidence fails
  the gate, cannot be rolled back to.
- Retiring the default version needs a replacement; retiring an asset stops all resolution
  (versions and files are kept). Reactivating an asset republishes nothing.
- A definition is never deleted (versions are `PROTECT`ed, and locations reference it by
  `PROTECT`). A published version is never deleted. A never-published version can be deleted and
  its file is removed after the row commits.
- Each transition runs in a transaction with the asset row locked, so two staff cannot allocate
  the same number or race a publish.

### 21.5 Previews (Django Admin only, no third-party scripts)

- **Images:** a thumbnail with dimensions, type and size on the version page, and a larger view
  on the preview page.
- **Audio:** native `<audio controls>` with duration, sample rate, channels and size.
- **3D models:** the existing sandboxed viewer (section 17) and model metadata.
- Image and audio bytes are served by `.../assetversion/<id>/media/` to staff sessions with view
  permission only, after the checksum is verified. The response has the content type from our own
  table, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`
  and `Content-Disposition: inline`. Bytes are never inserted into a page. The game file route
  (`/api/v1/asset-files/<token>/<name>`) sends the same hardening headers.

### 21.6 Storage and S3

`get_storage()` returns `s3`, `local` or `memory` from `LAI_ASSET_STORAGE`. Unit tests use
`memory` and botocore `Stubber`; nothing contacts AWS. Production settings: `LAI_ASSET_STORAGE=s3`,
`LAI_ASSET_BUCKET`, `LAI_ASSET_REGION`; credentials come from the runtime role, never from code.

Required IAM (policy `lai-django-asset-storage-<env>`, defined in `infra/lib/assetStorageStack.ts`,
synthesized, **not deployed**):

- `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on exactly `arn:aws:s3:::<bucket>/assets/models/*`,
  `/assets/images/*` and `/assets/audio/*` (no `assets/*`, no bucket root);
- `s3:ListBucket` on the bucket (also needed so a missing key answers 404, not 403);
- no `s3:*`, no version or ACL rights, no IAM user or access key.

S3 and the database cannot commit together. The rules: write the object first (never overwriting,
`IfNoneMatch: *`), then the row; a row failure deletes the object; a delete removes the row first
and the object after commit; a publish re-reads the object before changing state. Leftovers are
found by `manage.py asset_storage_audit` (orphans, and rows whose object is missing) and removed
with `--delete` (objects older than a day only). Signed URLs (`s3` delivery) or signed tokens
(`django` delivery) expire; a client that gets 403/404 on a file re-resolves the id for a fresh
URL. Asset ids, not URLs, are the stable identifiers.

### 21.7 Published-asset API contract (read-only, child-scoped)

`GET /api/v1/children/<child_id>/assets/?ids=a,b@2` returns, per reference, `status`
(`resolved`, `retired` or `unavailable`) and for `resolved`: `id`, `kind`, `category`, `version`,
`versionId`, `sha256`, `family` (`model|image|audio`), `format`, `contentType`, `sizeBytes`,
`url`, `urlExpiresAt`, `clips`, `dimensions` (models), `cache {key, immutable, ttl}` and, for
images and audio only, `media`: `{width, height}` or `{durationSeconds, sampleRate, channels}`.
Never returned: drafts, validation reports, storage keys, buckets, uploaders, notes. Unpublished,
retired, unknown and draft-only assets are `unavailable` or `retired` with no URL.

### 21.8 Three.js and Treasure Rush

The Django adapter (`react/src/api/assets/djangoAssetResolver.ts`) parses the contract above;
`three/assets/mediaAssets.ts` loads textures (cached by `cache.key`, disposed when a newer
version replaces them) and resolves sound URLs. Treasure Rush refers to `treasure-chest`,
`npc-pip` and the other cove models by logical id through this resolver (TR-10; tests in
`regionAssets.test.ts` and the cove view tests); no S3 URL is in game code, and the bundled
manifest remains the fallback when an id is not published.

### 21.9 Associations

Existing references already cover the hierarchy: `catalog.LocationAsset` links Places (and so
their 3D Areas) to assets, rows in NPCs, items and regions store asset ids validated by
`validate_asset_ref`, and an asset may be referenced by any number of them. Assets belong to
no adventure. Texture, image and audio ids are referenced the same way (by id); wiring a
specific adventure, quest or effect field to a texture or sound id is done by the feature that
needs it, with the kind check in `validate_asset_ref`. No scene editor is part of this work.

### 21.10 Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Upload says `wrong_file_family` | The asset's kind takes another family. Create a definition of the right kind |
| Upload says `trailing_data`, `png_crc` or `ogg_crc` | The file is damaged or has data appended. Re-export it |
| `.gltf` rejected for an external `uri` | Pack it as `.glb` or embed buffers and textures |
| Publish says verification failed or rejected | The stored object changed or is missing. Run "Verify the stored files", `asset_storage_audit`, re-upload |
| Game shows the bundled fallback | The id is unpublished, retired or has no default. Check the version page |
| Browser gets 404 on an asset URL | The token expired or the version was retired. The client re-resolves |
| Preview shows 409 / 503 | Checksum mismatch / object unreadable. Verify, then check bucket permissions |
| Admin cannot see an action | Missing group permission. Run `ensure_asset_roles` |

### 21.11 LAI-0209 and administrator re-authentication

LAI-0209 (recent sign-in) protected the **Cognito-token** asset mutations of the removed API. Those
no longer exist, so that scope of LAI-0209 is retired. The guard is unchanged and still protects
child deletion (`DELETE /api/v1/children/<id>/`) and any future sensitive parent action. Django
Admin staff authenticate through Django's own session login with group-based permissions (ADR-040),
and Django Admin has no recent sign-in step of its own yet. That remains a possible later
hardening and is not claimed here.

### 21.12 Remaining acceptance (not done in this branch)

Deploying the asset bucket and policy; hosting Django (LAI-1004); live S3 upload, publish and
delivery; a browser pass of the admin upload, preview and game load; manual acceptance. These are
AM-16 and stay open.

## 22. Sound cues over audio assets (Sound Manager Phase 2, ADR-050)

Audio files stay here: upload, validation, versions, publishing, retirement and signed delivery are
unchanged. The `audio` app adds a configuration layer over published audio assets: `SoundCue`
(a stable sound name plus mix settings, referencing a `ContentAsset` of kind `audio`),
`SoundAssignment` and immutable `SoundRelease` snapshots that pin an exact `AssetVersion` per cue.
Retiring an asset or version removes its sound from the live manifest and blocks the next publish
until fixed. See `docs/audio/PHASE_2_ASSET_INTEGRATION.md`.

## 23. Environment packs: palms, barrels and logs (TR-PALM, TR-ENV; 2026-11-14)

Third-party environment models (the Quaternius palm trees, barrel, wood logs and wood pile) reach
the library through a **declared pack import**, not through a hand upload per file. The source
files never enter the repository: an administrator keeps the downloads outside it and points the
command at them. Code: `apps/assets/model_packs.py` (the declarations and the import),
`apps/assets/gltf_prep.py` (preparing one model), `apps/assets/png_tools.py` (shrinking textures).

### 23.1 What the import does

For each declared model it:

1. Finds the model by its node name in any GLB under `--source` (a `.glb`, a `.zip` read in
   memory and never extracted, or a directory of either). FBX, OBJ, Blender, `.gltf` and other
   files are listed as `unsupported_format` and skipped: there is no FBX converter, and every
   supplied model so far also came as GLB.
2. Prepares it (`gltf_prep.extract_model`): only that node's mesh, materials, textures and images
   are kept (other nodes, cameras, lights, animations and FBX `extras` go); its rotation and
   scale are baked into the vertices (Z-up to Y-up); it is re-posed where declared (a log turned
   to lie along X, the wood pile laid down from its icon angle); its lowest point is put on
   y = 0; it is scaled uniformly to its declared size; blended alpha becomes cut-out alpha for
   foliage; FBX's stray metalness is removed; PNG textures over 512 px are halved until they fit.
   Pure Python, no new dependency, deterministic.
3. Validates the result with `validate_upload`, the same check every admin upload gets.
4. Stores it with `services.upload_version` through the configured backend (`local` under
   `lai/.asset-storage/`, `s3` in the private bucket, `memory` in tests), under the usual
   server-made key `assets/models/<asset_id>/<version_uuid>/model.glb`. One file per model; every
   placement in a scene reuses it.
5. Records provenance on the version's immutable `metadata` (`provenance`: pack, author, source
   URL, licence, evidence, licence status, source SHA-256, pipeline version; `preparation`:
   source node and file, every modification, texture sizes, triangle and vertex counts, source
   triangles and size) and a one-line summary in `notes`. A definition it creates also carries the
   provenance in `ContentAsset.source`. This answers section 16's open licence question for
   imported packs without a schema change.
6. Creates a missing definition (`origin=DJANGO`) with the declared kind, category and tags. An
   existing definition is never edited: an administrator's name, description and tags stay.

**Idempotent.** A model is skipped when a non-rejected version of its asset has the same bytes,
or was made by the same pipeline version from the same source file and node. Re-running creates
nothing.

### 23.2 Publication rules

| Environment | Upload | Publish |
|---|---|---|
| Local development (`DEBUG`, loopback database, `local` or `memory` storage) | Yes | With `--publish`. The first published version becomes the default |
| S3 storage (a shared AWS environment) | Only with `--allow-shared-storage`, after the owner approves | Never by the command. Publish in Django Admin (section 19.2) |
| A pack whose licence the owner has not confirmed in code | Yes, as `VALIDATED` | Never by the command. `--licence-confirmed --licence-confirmation "<who, when, where>"` only records that statement in the provenance as a note (one unconfirmed pack per run, LAI-07); the owner confirms the licence in Django Admin (section 21.1, "Licence confirmation") and a publisher publishes |
| A pack registered in code with `licence_confirmed=True` and an `owner_confirmation` (D-H1) | Yes; the import records the `code_pack` confirmation | Only when the licence gate passes: permitted, confirmed, OD-7 evidence complete and archived, not quarantined. A refusal is listed under `unresolved` and recorded on the version |
| A never-published version whose prepared bytes are now stale (e.g. the embedded credit changed when the licence was confirmed) | Re-prepared: the new version is stored first, then the old unpublished version and its file are deleted, so a refused upload keeps the old one (LAI-07). The new version gets the next number; numbers are never reused | As above. A published version is never re-prepared |

### 23.3 The packs (2026-11-14)

| Asset id | Source (poly.pizza) | Node | Prepared size | Triangles | Licence |
|---|---|---|---|---|---|
| `nature-palm-tree-small` | Quaternius Palm Trees `VYslw9DEi6` | `PalmTree_5` | 2.8 m tall | 264 | CC0-1.0, confirmed, published v1 |
| `nature-palm-tree-standard` | same | `PalmTree_3` | 4.6 m tall | 344 | CC0-1.0, confirmed, published v1 |
| `nature-palm-tree-tall` | same | `PalmTree_1` | 6.5 m tall | 472 | CC0-1.0, confirmed, published v1 |
| `nature-palm-tree-curved` | same | `PalmTree_2` | 5.3 m tall | 368 | CC0-1.0, confirmed, published v1 |
| `prop-wooden-barrel` | Quaternius Barrel `zjCQP1TAci` | `Barrel` | 1.0 m tall, 0.77 m across | 1,312 | CC0-1.0, confirmed, published v1 |
| `nature-wood-log` | Quaternius Wood Log `L4E32Wee6C` | `WoodLog` | 2.3 m long, 0.68 m thick | 202 | CC0-1.0, confirmed, published v1 |
| `nature-wood-log-moss` | Quaternius Wood Log with Moss `nwsYvcI0bC` | `WoodLog_Moss` | 2.6 m long | 614 | CC0-1.0, confirmed, published v1 |
| `prop-wood-pile` | Quaternius Wood `ajBNpMsQ8z` | `UI_Wood` | 1.4 m long, 1.03 m tall | 420 | CC0-1.0, confirmed, published v1 |

The owner confirmed CC0-1.0 for every pack on 2026-11-14 (`docs/ASSET_LICENCES.md`).

Not imported: `PalmTree_4` (a fifth, low-leaning palm; four shapes give enough variety and each
model is another download on a phone) and `Barrel.fbx` (the same barrel as `Barrel.glb`, with no
author recorded and no converter needed). There is one barrel, so there is no `-alt` barrel.

Palms are kind `kit-piece`, category `scenery`, tagged `nature vegetation trees tropical
environment treasure-rush cc0 quaternius`; the logs `kit-piece` / `scenery`; the barrel and wood
pile `prop` / `prop`. Nothing in them is specific to Treasure Rush: any region can place them by id.

### 23.4 Commands

```bash
# From lai/. Look first, then import; add --publish only in local development.
python manage.py import_treasure_rush_environment --source /path/to/environment-assets --dry-run
python manage.py import_treasure_rush_environment --source /path/to/environment-assets --publish
# One group at a time: palms, barrels or logs.
python manage.py import_treasure_rush_environment --source /path/to/barrel-assets --category barrels
# Once the owner confirms a pack's licence (one unconfirmed pack per run, with the evidence):
python manage.py import_treasure_rush_environment --source DIR --category feather --publish \
  --licence-confirmed --licence-confirmation "Owner, 2026-11-22, Trello #244"
# Kept for compatibility, the same as --category palms:
python manage.py import_treasure_rush_palm_trees --source /path/to/palm-tree-assets --dry-run
```

`--json` prints the full report: sources and their SHA-256, models discovered and rejected, sizes
before and after, triangle counts, versions and storage keys, skips and anything unresolved.

**Another environment.** Copy the downloads there (never through Git), then in that environment's
Django container: `--dry-run`; with the owner's approval, the same command with
`--allow-shared-storage`; then publish each version in Django Admin (Asset library, Asset
versions, action "Publish selected versions"). The first published version becomes the default.

### 23.5 Managing them in Django Admin

They are ordinary library assets: **Catalog, Content assets** shows each definition with its
versions, provenance (`source`) and tags; **Asset library, Asset versions** shows each version's
metadata, notes and validation report, with the 3D preview (section 17), publish, make default,
retire, rollback and verify actions. A replacement model is uploaded as a new version of the same
id.

### 23.6 In Treasure Cove

`treasure_cove_layout.py` places the palms (`procedural` `PALM` entries naming an `assetId`) and
the barrels and logs (`props`, each with its own collider rectangles). The play API's catalog
lists those ids with whether each can be delivered (`region_catalog`); the client draws a model
only when it can, instanced per model (`instancedModels.ts`), and otherwise keeps the primitive
palms and the bundled barrels and logs, with no request and no warning. A prop's colliders are
added only once its model is drawn. See `docs/TREASURE_RUSH_ASSET_REQUIREMENTS.md`.

**Collision with the shared movement stack (integration, layout v8).** Until a model is drawn,
the bundled stand-in barrels and logs block through the shared derived colliders (low ones are
jumpable). Once a library prop is drawn, its stand-in's `derived:<id>` boxes are removed and the
prop's own footprint colliders take over; a prop no taller than 1.2 m (each layout prop now
carries its drawn `height`) is jumpable, so barrels can be stood on and logs hopped over. Palms
keep their authored 0.6 m trunk colliders only, so the fronds are walk-through. Vegetation never
blocks. Collision profiles (section 24) apply to resolver-placed assets; extension-drawn library
props use the layout's footprint colliders.

### 23.7 Not done

- **Thumbnails.** The library has no thumbnail workflow (section 16); none is generated. The
  interactive 3D preview (section 17) is how a version is checked by eye.
- **AWS.** Nothing has been uploaded to S3; the S3 path is covered by stubbed-boto3 tests only.
- **Licences for the barrel and logs** need the owner's confirmation before they are published.

### 23.8 ENV-2: bushes, flowers and grass (TR-NAT, 2026-11-14)

**Source.** One owner-supplied stylised nature kit in three ZIPs: `MapleTree_5_2.zip` (36 `.gltf`
files and their `.bin` buffers, sha256 `0c0f285b...89`), `png.zip` (textures, `9e0ec154...cd4`)
and `PalmTree_Leaves.zip` (more textures, `0f3027ca...6c0`). The import now reads `.gltf` models
and finds their `.bin` and images **by plain file name anywhere under `--source`**, including
other ZIPs. A name with a path, a scheme or a URL is refused, and nothing is fetched. No file
names an author or a licence, so these packs record both as "Not stated in the supplied files",
carry no author tag, and were imported and validated but held unpublished. **Update 2026-11-14:** the
owner identified the files as Quaternius' Ultimate Stylized Nature Pack
(https://quaternius.com/packs/ultimatestylizednature.html,
https://poly.pizza/bundle/Ultimate-Stylized-Nature-Pack-zyIyYd9yGr) and confirmed CC0-1.0. All ten
are now **published locally (v1)** with that provenance.

**Replaced 2026-12-12 (owner decision OD-18, ASSET-LIC-07).** The ten ids below are quarantined
(`licences.QUARANTINED`; licence audit C2), and Treasure Cove draws generated `foliage-*`
stand-ins of the same heights instead (`docs/ASSET_LICENCES.md`). The table is kept as the record
of what was imported.

| Asset id | Node | Prepared size | Triangles | Stored | Textures |
|---|---|---|---|---|---|
| `nature-bush-small` | `Bush` | 0.8 m tall | 400 | 42 KB | 256² |
| `nature-bush-medium` | `Bush_Flowers` | 1.0 m tall | 478 | 88 KB | 2 × 256² |
| `nature-bush-large` | `Bush_Large_Flowers` | 1.3 m tall, 2 m long | 402 | 81 KB | 2 × 256² |
| `nature-flower-tropical-yellow` / `-blue` / `-purple` | `Flower_2/3/5_Clump` | 0.55 m | 136 each | 47 KB each | 256² |
| `nature-flower-tropical-pink` | `Flower_4_Clump` | 0.6 m | 136 | 47 KB | 256² |
| `nature-grass-short` / `-medium` / `-tall` | `Grass_Small` / `Grass_Large` / `Grass_Large_Extruded` | 0.35 / 0.5 / 0.9 m | 58 / 108 / 516 | 25 / 28 / 49 KB | 256² |

Not imported:
- **Trees:** the five birch, five maple and ten dead trees (temperate, 1,250 to 7,700 triangles).
- **Flowers:** the two single-stem flowers (too small to read in play) and `Flower_1_Clump` (a teal
  hydrangea, temperate).
- **Bushes:** `Bush_Small`, `Bush_Large` and `Bush_Small_Flowers` (clipped hedge shapes).

Asked for but not supplied: **rocks, ferns and coconuts** (only a `Rocks.jpg` texture).
`--category rocks|ferns|coconuts` says so instead of importing nothing.

**Categories.** `--category bushes|flowers|grass`, `vegetation` (all three) or `all`.

**In Treasure Cove** (`apps/regions/treasure_cove_vegetation.py`, layout v7): 138 placements
generated from fixed seeds and clustered round each zone's palms and props.

| Zone | Bushes | Flowers | Grass |
|---|---|---|---|
| Landing | 4 | 6 | 10 |
| Beach | 3 | 4 | 12 |
| Grove | 12 | 12 | 30 |
| Ruins | 6 | 8 | 15 |
| Lookout Point | 3 | 5 | 8 |

Placement rules:
- Bushes stay 2 m off path centre lines, 3 m from chests, Pip and other encounter spots, and out
  of the yard's open middle.
- Grass and flowers stay about 1 m off paths.
- Nothing grows in water, inside a collider, or on other scenery.

**Collision.** All vegetation is walk-through: no colliders. **Rendering.** The same instanced
renderer as palms and props, one batch per model part (12 draw calls for all vegetation), with
cut-out alpha (no transparency sorting) and no shadows. It sways 0.04 rad and holds still under
reduced motion. At LOW render quality it is thinned to every other placement of each model (the
new `decorDensity` preset field; extensions now receive the quality tier). Like palms and props,
it is drawn only once the catalog says the model can be delivered; nothing stands in for it before
that.

Totals in the cove once everything is published:

| Measure | Value |
|---|---|
| Unique models | 18 |
| Instances | 218 (43 palms, 37 props, 138 plants) |
| Draw calls for library models | 31 |
| Triangles drawn | about 77k (vegetation about 30k) |
| Total model download | 2.1 MB (vegetation 0.5 MB; the palms' 512² textures are most of it) |

```bash
python manage.py import_treasure_rush_environment --source /path/to/nature-kit --category vegetation --dry-run
python manage.py import_treasure_rush_environment --source /path/to/nature-kit --category vegetation --publish
# Once the owner states the author and licence:
python manage.py import_treasure_rush_environment --source /path/to/nature-kit --category vegetation --publish --licence-confirmed --licence-confirmation "<who, when, where>"
```

### 23.9 Gameplay props: the campfire and the feather (2026-11-15)

Two more groups in the same importer: `campfire` (Kenney Survival Kit 2.0, CC0: asset
`campfire`) and `feather` (dudecon, CC-BY-4.0: asset `feather`, held unpublished until the
owner's acceptance is recorded with `--licence-confirmed --licence-confirmation "<who, when,
where>"`, which is stored as the provenance's `ownerConfirmation` with the date). Three importer additions, for any pack:

- **Child meshes** (`PackModel.include_children`): the node's descendants are baked in through
  their own transforms (Kenney's logs are a child of the stone ring).
- **Textures a GLB names by file** (`gltf_prep.embed_external_images`): embedded from the same
  source, looked up by plain file name only; a path that tries to leave the source is refused.
- **A default collision profile** (`PackModel.collision`): created when the asset has none; an
  administrator's own profile is never replaced. Reported by the command.

Commands, Django Admin steps and QA: `docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md`.

### 23.10 Treasure Rush 2.0 creek models and sound packs (TR2-07, 2026-11-30)

- **Group `tr2-creek`:** eight CC0 models for Crocodile Creek. They are drawn only, with collision
  NONE, DECORATIVE, because the layout owns every collider. Readiness by stage is in
  `docs/TREASURE_RUSH_2_CREEK_ASSET_READINESS.md`.
- **`fit_box` (x, y, z)** replaces `fit` when a model must fill a layout box exactly:
  - It scales per axis and corrects the normals.
  - It exists for platform models, which the engine fits into the collider box uniformly.
  - A changed prepared size becomes a new version beside the published one. An administrator
    makes it the default.
- **Node scale:** the importer bakes a positive non-uniform node scale (Kenney Food Kit 2.0). It
  still refuses a zero or negative scale.
- **Sound packs (`apps/assets/sound_packs.py`):** the audio counterpart.
  - A pack declares each prepared file with its asset id, its cue, the source page and author, the
    licence, and the SHA-256 of the source and of the prepared file.
  - `manage.py import_sound_pack --pack <pack> --source DIR` refuses any file whose bytes differ
    from the declaration. Packs: `tr2-creek-sounds` (23 files) and `tr2-cove-sounds` (10: learning
    feedback, treasure, bridge, and ocean, cave and wind ambience).
  - It stores each file through `upload_version`, with the provenance the licence gate reads.
  - It follows the environment rules of 23.2: `--publish` locally only, and nothing on S3 without
    `--allow-shared-storage`.
  - Cues come from `seed_treasure_rush_sound`; the sound release is published by staff.

## 24. Collision profiles (Asset Manager, 2026-11-14)

Staff configure how a 3D asset blocks movement wherever it is placed: **Assets > Collision
profiles** in Django Admin (an asset default, or a per-version override). The resolver answer
carries the result as `collision`, and the shared runtime applies it under each placement's
transform; assets without a profile keep the built-in derived defaults. Validation now also
records each model's bounding corners in `metadata["bounds"]`, which automatic profiles size
themselves from. The preview's **Show collision** button draws the boxes. Full workflow, shapes,
behaviours and the rules the game always protects: `docs/ASSET_COLLISION_PROFILES.md`.

## 25. Dependency tracking (LAI-07 W2; all on `main` `05b54d8a`)

Status (reconciled against `main` `05b54d8a`, 2026-11-25):
- **On `main`:** the registry, the aggregate retirement guard and `manage.py asset_usage` (W2-1,
  #65); the `catalog` provider for shipped scenes (GE-247, Agent 4, #70, #77); the regions
  provider (W2-3, #80); the NPC and avatar providers (W2-4, #81), registered in place of their
  legacy guards (W2-4b, #85); the audio provider (W2-2, #86); the "Used by" panel, the
  informational `artifacts` provider and `Usage.historical` (W2-5, #87); low-detail twins and the
  default ground tile in the regions provider (#88). `services.RETIREMENT_GUARDS` holds only the
  aggregate guard. Merge commits: 25.7.
- **In review (follow-ups, owner-approved 2026-11-25,** `feature/asset-library-final-followups`):
  check classes (25.9); `usages_for` on an unsaved asset returns `[]`; `Usage.historical`,
  `admin_url` and `details` keyword-only; stable delivery URLs (8.1).
- **Owner decisions still open:** 25.8.

`apps/assets/services.py` is unchanged.

### 25.1 What protects an asset today (reviewed 2026-11-22 on `main` `aa8adb33`)

| Consumer | Reference | Retirement today | Gap |
|---|---|---|---|
| NPC releases (`apps/npcs/dependencies.py`) | `NpcReleaseAsset` FK to the asset and, when resolved, the version | Refused (`npc_release_dependency`) for ACTIVE and SUPERSEDED releases | None. Drafts are reported on the NPC dependency page only. |
| Player avatars (`apps/avatars/dependencies.py`) | `model_asset`, `pinned_version` (or the default), `thumbnail_asset` | Refused (`player_avatar_in_use`) for AVAILABLE avatars' model | The thumbnail is unguarded. A retired thumbnail silently disappears (`avatars/services._thumbnail`). |
| Sound releases (`apps/audio`) | The LIVE `SoundRelease.snapshot` pins each cue's exact `versionId` (JSON) | **Not guarded** | Retiring a pinned version or its asset silently drops the cue from the manifest (`audio/manifest._available_versions`). It also blocks rolling back to any release that pins it (`audio/services.release_problems`). `asset-standard.md` section 2 already claims sound releases are protected. |
| Realm placements (`apps/regions`) | `WorldObjectPlacement.asset_id` and `TreasureChest.asset_id` (string asset ids, always the default version) | **Not guarded** | Retiring the asset makes a PUBLISHED 3D Area draw a placeholder. Retiring a *version* cannot break a placement: the default version can only be retired by moving the default first (`default_in_use`). |
| Catalog (`catalog.LocationAsset`) | FK `PROTECT` (deletion only) | Not guarded | None: listed, never blocking, by the `catalog` provider (GE-247 S1, 25.3). |

There are two structural limits. First, guards run in registration order and the first refusal
stops the run, so staff see one blocker at a time. Second, no page answers "where is this used"
across apps; only the NPC page does, for NPC rows.

Out of reach of any registry: asset ids named only in bundled sources that Django never stores
(confirmed by Agent 4, Game Engine Core, 2026-11-22). Shipped regions keep their TypeScript manifests (CLAUDE.md
section 20):

- region manifests in `react/src/features/island-map/three/runtime/manifests/` (Pirate Builder
  Bay, Storykeeper Castle and its rooms, Wonderwild Forest, Welcome Harbor, Clockwork Harbor,
  Dragon's Sanctuary), including `WorldExtension.assetIds` and the Clockwork Harbor NPC ids;
- the engine default `avatar.default` (`game/src/engine/standardEngine.ts`).

These resolve through the bundled resolver, so retiring a Django asset never removes their model.
They are still coupled through **collision**. When a child is signed in, `regionAssetsFor` applies
the Asset Manager's collision profiles to bundled regions. So a Django asset whose id matches a
bundled id (for example `rock`, `crate`, `archway`, `bridge-plank`, `npc-pip`) controls collision
in a shipped region. The `catalog` provider lists that use. Collision still follows the served
profile, and it survives retirement for a model the app ships (section 7, owner decision
2026-11-24).

Closed by GE-247 (2026-11-24): the engine's scene asset index reaches Django through the content
export, and the `catalog` provider lists each shipped scene that uses an asset, Welcome Harbor
included (listed only, never blocking; see
[bundled-asset-references.md](engineering/game-engine/bundled-asset-references.md) section 8).
`avatar.default` cannot be a library asset id (the `SlugField` rejects the dot).

### 25.2 The contract

A new module, `apps/assets/dependencies.py`, owned by `apps.assets`:

```python
@dataclass(frozen=True)
class Usage:
    source: str  # app label: "npcs", "avatars", "audio", "regions", "catalog"
    code: str  # refusal code when blocking (e.g. "npc_release_dependency")
    label: str  # staff-readable; content ids only, never child data (ADR-025)
    blocks_retirement: bool = False
    _: KW_ONLY  # everything below is keyword-only
    historical: bool = False  # past use kept for the record; never blocks
    admin_url: str = ""  # link to the referring row, "" when none
    details: Mapping = {}  # structured facts (release numbers, avatar keys, region slugs)


UsageProvider = Callable[[ContentAsset, AssetVersion | None], Iterable[Usage]]

RefusalBuilder = Callable[[ContentAsset, AssetVersion | None, list[Usage]], AssetActionRefused]


def register_usage_provider(
    source, provider, *, refusal=None, check_class=CheckClass.UNCLASSIFIED
): ...
# every provider, stable order; [] if unsaved
def usages_for(asset, version=None) -> list[Usage]: ...
def usages_by_source(asset, version=None) -> list[SourceUsages]: ...  # per source, failures marked
def unverified_checks() -> ContextManager[list[str]]: ...  # informational failures, for staff
def retirement_guard(asset, version=None) -> None: ...  # raises AssetActionRefused
```

Rules:

1. **Registration.** Each app registers its provider from its own `AppConfig.ready()`, as guards
   are registered today. `apps.assets` never imports a consumer. `AssetsConfig.ready()` registers
   `dependencies.retirement_guard` through the existing `services.register_retirement_guard`, so
   **`services.py` does not change**.
2. **Semantics.** `version=None` asks about the whole asset. A version asks about that exact
   version, plus any consumer that would lose it (for example an unpinned avatar served the
   default). A provider is called inside the retirement transaction with the asset row locked.
3. **One refusal lists every blocker.** If only one source blocks, the guard raises that source's
   refusal. A source that registers a `refusal` builder keeps its existing code and message word
   for word. Without one, the default refusal is the first blocking usage's `code` with
   `<what> is used by: <labels>.` The NPC and avatar refusal codes and texts are unchanged, and
   their tests still pass. If several sources block, it raises `asset_in_use` with one line per
   blocker and `details={"blockers": {source: details}}`.
4. **Fail closed, by class.** If an AUTHORITATIVE or UNCLASSIFIED provider raises, retirement is
   refused (`dependency_check_failed`, naming the source and its class). An INFORMATIONAL
   provider's failure is logged and reported, and retirement goes ahead (25.9). Failures are
   logged with ids only. The guard never assumes "no usages".
5. **Read-only.** Providers only query. No migration; everything is a query over existing rows.
   The registry imports nothing from processing, artifacts or jobs code, so it merges with the
   Lambda stack in either order (LAI 05, 2026-11-22).
6. **Existing guards.** The NPC and avatar guards stay registered until their providers pass a
   parity test (25.5). Then, with each owner's agreement, the provider replaces the guard. The
   refusal is the same either way: each provider's refusal builder raises through its app's
   existing guard function, so the wording has one source. The parity matrix checks that the
   provider blocks exactly when the guard refuses (release status × pin × asset or version for
   NPCs; status × pin × asset or version for avatars).
7. **Transition order.** Until a guard is switched to a provider, the aggregate guard runs it
   first, so that app's exact refusal still wins when a provider would also block (for example
   Pip's model, used by a live NPC release and named by a published 3D Area, still refuses with
   `npc_release_dependency`). After the switch, such a case refuses with `asset_in_use` naming
   both, and that app's tests asserting its own code for a shared asset must be updated by its
   owner as part of the switch.

### 25.3 Providers

| Source (owner) | Blocks retirement | Listed only | Owner decision needed |
|---|---|---|---|
| `audio` (Sound Manager) | A LIVE `SoundRelease` pins any version of the asset (blocks retiring the asset) or pins this exact version (blocks retiring that version). This applies even when a replacement default is named, because the release pins the exact `versionId`. Code `sound_release_dependency`; the message says to publish a sound release without it first. | SUPERSEDED releases that pin it, reported with `historical=True` and never blocking (retiring makes a rollback to them impossible, as `release_problems` already reports). Working `SoundCue` rows that use it, listed and not blocking (publishing already refuses a retired asset or version). | Owner decision 2026-11-25: only the LIVE release blocks, because every sound publish creates a SUPERSEDED release and blocking on those would pin every old file forever. |
| `npcs` (NPC Manager) | ACTIVE and SUPERSEDED releases (unchanged, from `release_dependents`) | Draft variants, extras and dialogue nodes (`draft_dependents`) | None. Parity only. |
| `avatars` (avatars owner) | AVAILABLE avatars served the model asset or version (unchanged, from `avatars_using`) | Draft and disabled avatars; an AVAILABLE avatar's **thumbnail** | Should the thumbnail block? **Recommendation: list only**, because the served description already drops a missing thumbnail. |
| `regions` (semantics coordinator: Agent 4, Game Engine Core, named by the owner 2026-11-23) | Asset-level only: a PUBLISHED `WorldRegion` names the asset in a placement, a chest, or its `scene` JSON (`assetId` and `groundAssetId` at any depth: backdrop, ground, layout props, vegetation, procedural, scenery, jump-platform specs). Code `region_placement_dependency`. | DRAFT and RETIRED areas. A version query reports the area only when the version is the default. | **Decided** (owner, 2026-11-22). Children would see the bundled model or a placeholder, and the Asset Manager's collision profile would no longer apply. NPC placements drawn through their NPC definition are the `npcs` provider's job. |
| `catalog` (catalog owner; built by GE-247) | None | Shipped scenes: `LocationAsset` rows (stale ones marked) and the Welcome Harbor hub from the latest release report | None. Built by GE-247 (Trello #247, Agent 4, 2026-11-24): `apps/catalog/dependencies.py`, listed only, never blocking, asset-level only |
| `materials` (LAI 07, LAI-ENV-02, section 29; branch `feature/environmental-image-assets`, not merged) | Asset-level only: an ACTIVE material's published content names the texture in a map slot. Code `material_dependency`. The label and `details["usedBy"]` follow the material to its own usages (3D Areas, shipped scenes) | Draft and submitted material versions; retired materials (historical). A version query reports materials only when the version is the default | Proposed with the contract (`docs/ENVIRONMENT_ASSETS.md`); owner and LAI 04 review pending |
| `assets` derived artifacts (Lambda owner) | None (retirement keeps the files) | Live `DerivedArtifact` rows for the version (`source_version`, `promoted_version`) | Not built yet: the model is on `main` since #71; a provider comes with or after W2-5 |

Low-detail twins (`regions`; owner decision 2026-11-25, semantics agreed with LAI 04 on `main`
`8f3a7b3c`): a low-detail asset that a PUBLISHED region actually needs blocks retiring it. Today
no Django region needs one, so the regions provider follows no twin:

- The engine pairs a model with its twin only from the bundled manifest's `lod`
  (`instantiateWithLod` reads `getAssetManifestEntry`). The resolver sends no lod, and
  `ContentAsset.low_detail` is only the importer's copy of it. Every twin is a bundled file.
- Only `LOD_PLACEMENTS` scene items draw a twin, and a Django region's layout refuses that kind
  (`region-play/regionLayout.ts`). MODEL, CLUSTER, SCATTER, placements and chests never draw it,
  so following `low_detail` from them would block retirement for nothing.
- The shipped scenes that do draw a twin (Welcome Harbor's `foliage-tree-lod1`) list it through
  the `catalog` provider, never blocking. Retiring a twin changes no collision: profiles are
  requested for the base id only.

Rule for later: whoever lets a Django region hold `LOD_PLACEMENTS` adds, in the same change, a
blocking twin usage in this provider: for each `LOD_PLACEMENTS` item of a PUBLISHED region, the
base's `catalog.ContentAsset.low_detail` (whatever the base's own status), code
`region_placement_dependency` with `details.role = "low_detail"`; DRAFT listed, RETIRED historical,
exact-version retirement never blocks. LAI 04's engine test "low-detail twins in a Django 3D
Area" (`react/src/features/region-play/regionLayout.test.ts`) refuses `LOD_PLACEMENTS` in a
region layout and points here. Regression tests: `apps/regions/tests/test_lod_twins.py`.

Default ground (`regions`; LAI 01 finding 2026-11-25, agreed with LAI 04 and LAI 05): a region
whose `scene.groundAssetId` is not a non-empty string tiles `ground-tile`, the client's
`DEFAULT_GROUND_ASSET_ID` (`region-play/regionManifest.ts`, `ground()`). The provider mirrors that
rule exactly (a missing key, `null`, a non-string or `""` gets the default; `" "` does not), so the
area uses `ground-tile` like any scene id: PUBLISHED blocks, DRAFT lists, RETIRED keeps it as
history. The ground is bundled, so retiring it would fall back to the same file; it blocks anyway
because an explicit `groundAssetId: "ground-tile"` already does. A drift test pins the constant to
the client's (`apps/regions/tests/test_default_ground.py`); a change to it is LAI 04's. No other
region-play default names an asset (LAI 04, `main` `8f3a7b3c`).

Known over-block (Agent 4, 2026-11-25): a `WorldRegion` whose id matches a built-in scene is
shadowed on the client (`regionManifestRepository.ts` prefers the bundled manifest), yet its JSON
ids and default ground are still reported and, when PUBLISHED, block. No seed does this; it errs
on the safe side.

Labels name the referring row by content id or slug, for example `NPC release 7 (pip, model)`,
`Sound release 12, cue sfx.chest.open`, `3D Area treasure-cove, placement palm-03`. Labels never
contain child data.

### 25.4 Staff surfaces

- **Retire refusals** list every blocker (25.2, rule 3). This uses the existing admin message path
  (`AssetVersionAdmin._run`, `catalog` `retire_assets`), so no admin code changes.
- **`manage.py asset_usage <asset_id> [--number N] [--json]`**: a read-only report of
  `usages_for`. It is new and lives only in `apps/assets`.
- **"Used by" panel** on the content asset change page (W2-5, `ContentAssetAdmin.usage_panel`, in
  its own "Used by" section; the "Used by shipped scenes" list column is unchanged). It is
  read-only, adds no permission or action, and does not appear on the add page. It renders
  `usages_by_source(asset)`, so every registered source (npcs, avatars, audio, regions, catalog,
  artifacts) appears without per-source code. Rows show the source, the label (linked when the
  usage has an admin URL) and the code, in three groups:
  - **Blocks retirement**: usages that make a retire refuse.
  - **Informational**: listed usages that never block (draft rows, shipped scenes, derived
    artifacts still under review).
  - **Historical**: past use kept for the record (`Usage.historical`): a disabled player avatar,
    a retired region, an expired or rejected derived artifact. Historical never blocks.

  Sources with no usages are summarised in one line ("No usages from: audio, avatars"). A source
  whose check raised shows a fixed sentence (retiring is refused until it works; ask a developer
  to check the server log), never the exception text; the other sources still show, because
  `usages_by_source` isolates failures for display only. Retirement is unchanged and still fails
  closed (`dependency_check_failed`). Derived artifacts (`apps/assets/artifact_usage.py`) are an
  informational source only: they never block retirement in any state.
  `manage.py asset_usage` also reports `historical` (JSON `historical`; text `[historical]`). The
  panel on the asset version change page is not part of W2-5.

### 25.5 Tests and acceptance checks (PostgreSQL 18, slot 9; unit only)

Each provider has its own test file; a single blocker keeps its source's code, message and
details, several give `asset_in_use`, a raising provider gives `dependency_check_failed`.

| Area | Tests |
|---|---|
| Registry, aggregate guard, command | `apps/assets/tests/test_dependencies.py`, `test_usages_by_source.py` |
| NPCs, avatars (parity with the old guards) | `apps/npcs/tests/test_dependency_parity.py`, `apps/avatars/tests/test_dependency_parity.py`, `test_dependency_historical.py` in each |
| Audio | `apps/audio/tests/test_dependencies.py` and the four rewritten Sound Manager tests (W2-2) |
| Regions, LOD twins, default ground | `apps/regions/tests/test_dependencies.py`, `test_lod_twins.py`, `test_default_ground.py` |
| Shipped scenes | `apps/catalog/tests/test_catalog_usage_provider.py` (GE-247) |
| Derived artifacts | `apps/assets/tests/test_artifact_usage.py` |
| "Used by" panel | `apps/catalog/tests/test_used_by_panel.py` |
| Check classes, unsaved assets, keyword-only fields | `apps/assets/tests/test_check_classes.py` |
| Stable delivery URLs (8.1) | `apps/assets/tests/test_delivery_identity.py`, `test_resolver_api.py` |

Owner acceptance checks (Django Admin, local or staging; no browser automation):
1. Retire an asset a LIVE NPC release uses: refused, `npc_release_dependency`, wording unchanged.
2. Retire Pip's model (an NPC release and a published 3D Area): one refusal naming both.
3. Retire audio the LIVE sound release pins, then a version it pins with a replacement default:
   both refused (`sound_release_dependency`). After publishing a release without the cue: allowed.
4. Retire `ground-tile` while a published 3D Area names no ground: refused.
5. Open a content asset: the "Used by" section groups blocking, informational and historical rows.
6. As view-only staff, the version list offers no "Inspect in background"; as an editor, a second
   click while an inspection runs reports "Skipped ...".
7. `manage.py asset_usage <id> --json` lists the same rows, with `historical`.
8. (Follow-ups) Resolve the same asset twice a few seconds apart: the same `url`. Publish a new
   default version: a new `url` and `cache.key`, and the old URL still serves the old file.
9. (Follow-ups) With the `artifacts` check broken (developer-only fault injection), retiring an
   unused asset succeeds with a warning naming `artifacts`; with the `regions` check broken it is
   refused with `dependency_check_failed`.

### 25.6 Sequence (all approved by the owner; merge commits in 25.7)

| Step | Scope | PR |
|---|---|---|
| W2-0 | This contract | — |
| W2-1 | Registry, aggregate guard, `asset_usage` | #65 (merged) |
| W2-2 | Audio provider: LIVE pins block asset and exact-version retirement; SUPERSEDED historical | #86 (merged) |
| W2-3 | Regions provider (PUBLISHED blocks; DRAFT listed) | #80 (merged) |
| W2-4 | NPC and avatar providers with parity tests | #81 (merged) |
| W2-4b | Register them in place of the legacy guards | #85 (merged) |
| W2-5 | "Used by" panel; informational `artifacts` provider; `Usage.historical` | #87 (merged) |
| W2 LOD | Low-detail twins (none region-required today); default ground tile | #88 (merged) |
| GE-247 | Shipped-scene (`catalog`) provider, listed only (Agent 4) | #70, #77 (merged) |
| Follow-ups | Check classes, unsaved assets, keyword-only fields, stable delivery URLs | in review |

Owners: `apps/regions` semantics Agent 4 (Game Engine Core); the `catalog` provider Agent 4;
implementation LAI 07; integration LAI 05. `ready()` merges keep both sides: `optimize.register()`
in `apps/assets/apps.py` and `transcoding.register()` in `apps/audio/apps.py` stay first.

Noted, not fixed in W2 (Agent 4): `game_sessions/play_state.region_catalog`, the asset list the
client validates a 3D Area against, does not read `layout.scenery[].assetId` or the jump-platform
`assetId`s. The regions provider does cover them.

### 25.7 Final integration and merges (2026-11-25, `main` `05b54d8a`)

LAI 05 tested one combined candidate (`c21c8b00`: `main` `8f3a7b3c` and every PR below): EC2
full unit 45574717304 passed (Django 5508, python-repo 3641, engine 705, React 6473; 0 failed),
PostgreSQL 18 app suites 3002 passed. Merged with the owner's authorization, in this order:

| Order | PR | Merge commit | Behaviour change |
|---|---|---|---|
| 1 | #85 W2-4b | `ab614541` | NPC and avatar refusals come from the registry; several blockers give one `asset_in_use` |
| 2 | #90 resolver flake | `aff45f67` | none (test only) |
| 3 | #86 W2-2 | `fa524a5c` | **new refusals:** audio the LIVE sound release pins |
| 4 | #87 W2-5 | `fb24b027` | staff see "Used by"; no retirement change (`artifacts` never blocks) |
| 5 | #84 W3(b)(c)(d) | `9b1697dc` | inspect needs the validate permission; no duplicate inspections; latest result shown |
| 6 | #88 LOD and ground | `30b43182` | **new refusal:** `ground-tile` while a published 3D Area tiles it by default |
| 7 | #89 docs | `05b54d8a` | none |

Each later PR merged `main` first; only `docs/IMPLEMENTATION_STATUS.md` conflicted (both entries
kept). Apart from that file, `main` equals the tested candidate plus #90's test. No migration;
rollback is reverting a merge commit (no data).

Staff-visible changes to announce: the new refusals above, the "Used by" section, and that
queueing an inspection needs the validate permission.

### 25.8 Streamlining close-out: decisions not to change code (W3, W4)

- **One GLB reader (W4): kept separate** (owner rule 2026-11-25: consolidate only with
  demonstrated parity and Lambda coordination). Four readers parse GLB bytes:
  `validation._read_glb` (synchronous validation), Lambda's `lai_processing` container (async
  `asset.validate_model`), `gltf_prep.read_glb` (owner model packs) and `jobs/core/probe.probe_glb`
  (inspection, vendored into the Lambda jobs worker without Django). They differ on purpose in
  trailing bytes (`glb_trailing_data` only in Lambda), the JSON cap (fixed in Django, raisable per
  request in Lambda), leniency (pack prep accepts any chunk order and stride) and vocabulary
  (probe reports problems and never raises). Merging any pair changes verdicts, codes or limits.
  Django and Lambda verdicts are kept equal by `test_glb_processing_parity.py` (43 cases).
- **One transform helper (W4): declined** (owner rule 10): `validation` and `gltf_prep` treat
  `matrix` nodes and bad input differently; `test_shared_helpers.py` checks they agree on TRS.
- **Informational providers:** decided by the owner on 2026-11-25; see 25.9 (superseded the
  "informational providers fail closed too" note).
- **Open, awaiting the owner:** a collision-profile admin warning for one Solid box on a
  shipped-scene asset with an opening (LAI 02 finding on `archway`), and LAI 04's engine passage
  keep-clear (Trello #246).

### 25.9 Retirement-check classes (owner decision, 2026-11-25)

Each usage source registers a `CheckClass` (`apps/assets/dependencies.py`):

| Class | When its check fails | Sources |
|---|---|---|
| `AUTHORITATIVE` | Refused: `dependency_check_failed`, `details={"source", "check_class"}` | `regions`, `audio`, `npcs`, `avatars`, `materials` (LAI-ENV-02, section 29) |
| `INFORMATIONAL` | Logged as a warning (ids only); staff warned; retirement goes ahead | `artifacts`, `catalog` |
| `UNCLASSIFIED` (default) | Refused, exactly like `AUTHORITATIVE` | none today; any new source until it is classified |

Rules:
- `INFORMATIONAL` is only for a source registered as unable to conceal an active dependency: its
  usages never block. `artifacts` qualifies (derived artifacts are informational only, owner
  decision 8), and so does `catalog` (shipped scenes never block, owner 2026-11-23; classified
  by Agent 4, 2026-11-25). A test keeps both from ever returning a blocking usage. If the catalog
  check fails, the retire action loses only its shipped-scene note and warns instead.
- A blocking usage always blocks, whatever its source's class. An informational failure never
  hides another source's blocker or failure.
- Never silently: every failure is logged (`asset dependency check failed` at error level, and
  for informational ones `asset dependency check unverified ... retirement continues` as a
  warning). The two retire admin actions warn staff through `unverified_checks()`, and the "Used
  by" panel marks the failed source.
- Listing is not retiring: `usages_for` (and `asset_usage`) still raise when any check fails.
- Historical references and published-content protection are unchanged.
- Re-registering a source with a different class is refused; an unknown class is refused.

Tests: `apps/assets/tests/test_check_classes.py`.

## 26. Asynchronous model validation (LAI-LAMBDA-006 and 007, ADR-064)

Developer-complete on `feature/serverless-processing-canonical`; not merged, not deployed. Full
flow, outcome codes, retries and deployment order: `docs/processing/ASYNC_MODEL_VALIDATION.md`.

- **Flag.** `LAI_ASSET_ASYNC_VALIDATION` (`off` by default everywhere; refused with
  `LAI_JOBS_BACKEND=disabled`; production needs `sqs`). It applies to GLB models only; `.gltf`,
  images and audio keep the synchronous path.
- **Upload with the flag on.** The synchronous checks run first, as before. A passing GLB is
  stored, then its `DRAFT` version and an `asset.validate_model` job (media queue) are created in
  one transaction. If the job cannot be submitted, the file is deleted and the upload fails with
  `processing_unavailable`. The background GLB validator (`docs/processing/GLB_VALIDATION.md`)
  reads the stored bytes; its result moves the draft to `VALIDATED` (verdict `pass`) or `REJECTED`
  (verdict `fail`), appends its findings to the validation report with `source: "processing"`,
  and stores a summary in `metadata["model_validation"]`. A result is applied only when it matches
  the version's stored file exactly (key, SHA-256, size, asset and version identity, profile).
- **Django Admin.** The version page shows a read-only "Background validation" section (status,
  outcome, verdict, findings, model information) when the flag is on or the version has a
  validation job. The upload report separates "Upload checks" from "Background validation"
  findings.
- **Validate in background** (action on asset versions; staff with upload and view permission):
  submits a validation of each selected GLB of an active asset, or reports the existing job for
  the same file; a failed job is replaced by a new one. It never changes the version, whatever the
  flag says: this is how an existing or published model is revalidated without rewriting its
  metadata (published versions are immutable; the result stays on the job).
- **Publication gate.** With the flag on, publishing a GLB is refused with `processing_required`
  unless a completed validation job passed for exactly this version's file, by the processor
  version this build runs. A draft is refused with `not_validated` first. No job ever publishes:
  publishing is still the explicit staff action. Rollback, Make default and republishing during a
  rollback are not gated. Completed validation jobs are pruned after
  `LAI_ASSET_VALIDATION_JOB_RETENTION_DAYS` (90); a `VALIDATED` GLB whose passing job was pruned
  needs Validate in background again before it can be published, and a published one is
  unaffected. The LATEST applicable validation decides (any newer pending, running, failed,
  rejected, invalid or superseded job blocks publication; submission and publication share the
  asset and version row locks), and staff resubmission is bounded
  (`LAI_ASSET_VALIDATION_MAX_ATTEMPTS`, 5): `docs/processing/ASYNC_MODEL_VALIDATION.md` sections 9
  and 10.
- **`asset.inspect` versus `asset.validate_model`.** "Inspect in background" (`asset.inspect`) is
  informational: it reads structure and dimensions of a model, image or sound, keeps the result on
  the job and never changes a version. `asset.validate_model` is the full GLB validator; its
  applied result decides a draft's status and is what the publication gate reads.
- **Inspect in background, admin behaviour.** (1) Permission: the action needs the same
  permission as Validate in background (staff who may add and view versions); view-only staff do
  not see it and a direct POST creates no job. Publishing, retiring and artifact promotion keep
  their own separate permissions. (2) No duplicates: a version that already has a queued or
  running `asset.inspect` job for its stored file is skipped with an informational message
  ("Skipped N version(s) with an inspection already running."); the check and the submission run
  in one transaction under a row lock on the version, so a double click or two staff queue one
  job. A completed or failed inspection never blocks a new one. (3) The version page gets a
  read-only "Latest inspection" section (status, finish time, reported dimensions, counts and
  issue codes; only codes and numbers, never raw error text) when the version has an inspection
  job; versions without one show no section.

## 27. Image privacy baseline (Workstream B, 2026-11-18)

**What is true today (audited, not changed).**

- Asset images (PNG, JPEG, WebP; Asset Library upload, Django Admin) are stored and delivered
  byte for byte (`delivery.py`: signed Django URL or presigned S3 GET of the stored object). Nothing
  strips metadata. A phone photo uploaded as an asset delivers its GPS position, device, owner,
  comment and embedded thumbnail to every player that receives the published version.
- Since this work, upload validation WARNS (never refuses) with `image_location_present` and
  `image_metadata_present` (`validation_media.py`, using the standard-library scanner
  `processing/lai_processing/processors/image/metadata.py`). The scanner records presence only,
  never a value: GPS location, EXIF device (make, model, software, lens), owner (artist,
  copyright, camera owner), comment (description, user comment), an embedded thumbnail, XMP, IPTC
  and text chunks.
- Child profile photos are a different path (`apps/users/photo_validation.py`, `photos.py`): the
  JPEG is re-assembled with every metadata segment removed before it is stored in the private
  child photo bucket. That behaviour is unchanged by this work and is not part of this audit's
  findings.
- Historical images are NOT sanitized. Nothing here rewrites, removes or replaces an existing
  object. Do not describe previously uploaded or published images as clean.

**Finding existing images.** `python manage.py image_metadata_audit` (read only, staff operation;
`--status PUBLISHED`, `--only-sensitive`, `--json`) scans every stored image version and prints, per
version, which categories are present (location, device, owner, comment, thumbnail, xmp, iptc, text)
and counts. It writes no row and no object, prints no metadata value, and marks a version whose
structure could not be fully read (`structure not fully read`). Run it against dev first, then
production when the owner asks; it reads each object once, bounded.

**Remediating a published image (never a silent rewrite).** Published versions are immutable and
their checksum is part of their identity, so the fix is a new version, not an edit:

1. Produce a sanitized copy. After Workstream D's Pillow function ships, an `asset.convert_image`
   derivative (metadata stripped by construction, `docs/processing/adr/ADR-068`) is promoted by
   staff; until then re-export from the source with metadata removed.
2. Upload (or promote) it as a new version of the same asset, check the audit shows it clean,
   publish it, and make it the default. The previous version stays available for rollback and
   is retired when staff decide.
3. Record the replacement in the change note. The original object is kept until the owner approves
   its removal.

**IAM read prefixes (requirements for the infrastructure workstream; no CDK was changed here).**

| Principal | Read | Write | Never |
|---|---|---|---|
| Media jobs worker role (`lai-<env>-jobs-media`) | `s3:GetObject` on `assets/*` only (the stored asset versions); `s3:GetObject` on `processing/artifacts/<env>/*` once derived artifacts are read back; `s3:ListBucket` scoped to those two prefixes | `s3:PutObject` create-only on `processing/artifacts/<env>/*` (a condition such as `s3:if-none-match: *` or no `s3:PutObjectAcl`/overwrite; never `DeleteObject`) | any other prefix of the asset bucket, `speech/*`, the child photo bucket, `children/*`, results bucket other than its own prefixes |

Known defect to fix: `infra/lib/devPlatformStack.ts` (statement `ReadAssets`, near line 1125) grants
`s3:GetObject` on `bucket/*`; it must be narrowed to `bucket/assets/*` plus
`bucket/processing/artifacts/<env>/*`. The Python side already treats 403 and `AccessDenied` on an
input as `access_denied` and never as a missing object (`tests/lambda/test_jobs_worker_denied_is_an_error.py`),
so a wrong policy fails jobs visibly. The only places a 403 may mean "not stored yet" are the
worker's own results and shared speech cache lookups, pinned by a source test.


## 28. Image conversion (LAI-LAMBDA-013a, ADR-068; Workstream D)

Staff can convert, resize or thumbnail an image version. The work is done by a separate Pillow
function (`docs/processing/IMAGE_CONVERSION.md`); this section is what staff see and the rules
Django applies. Module: `apps/assets/image_conversion.py` (rules, submission, display rows),
`apps/assets/admin_image.py` (the actions and the read-only section).

- **Control.** `LAI_IMAGE_CONVERSION` (default `off`) and `LAI_JOBS_IMAGE_QUEUE_URL`. While the
  control is off every action is refused with "Image conversion is switched off." and nothing is
  recorded, locked or queued.
- **Who.** Staff who may upload and view versions (the "Asset editors" group), as for background
  validation. The result section needs `assets.view_derivedartifact`; reviewing and promoting an
  output are the derived artifact permissions (`review`, and `promote` for "Asset publishers").
- **Which versions.** PNG, JPEG or WebP versions that are validated, published or retired. Never
  child photos, models or audio.
- **Actions** (version list, one version at a time): *Convert image* (format, quality, lossless,
  purpose, power of two, JPEG background), *Resize image* (longest side 16 to 4096 plus the same
  settings), *Generate thumbnail* (128, 256 and 512 pixel WebP, no settings). Each goes through
  `submit_derived_job`, so the idempotency key, attempt cap and request limits are the shared
  ones. Purpose `artwork` converts colours to sRGB; `data` (normal, roughness, metallic, ORM,
  masks) never changes channel values and is lossless only.
- **Result.** Outputs are private `pending_review` derived artifacts (roles `image.converted`,
  `image.resized`, `image.thumbnail`). Thumbnails are not promotable. Every output has location
  data, camera details, comments and other embedded metadata removed and carries at most one
  standard sRGB colour profile; "Sanitization" on the page says whether the worker verified that.
  The original version is never changed.
- **Version page, "Image conversions".** For each output: original and output dimensions and
  sizes, output format, colour handling, sanitization status, a preview streamed by the derived
  artifact route, and a link to the artifact page where staff accept, reject or promote.
  Promotion creates a new, unpublished version; publishing stays the existing explicit action.
  Nothing is ever published automatically.
- **Stale and repeated results.** A result for a replaced or rejected source records nothing
  (`stale_source`); a delivery repeated by the queue creates nothing more; a result from an older
  processor than this build expects is `processor_outdated`; a newer run supersedes older outputs
  of the same source and profile.

## 29. Environmental image assets and materials (LAI-ENV-02, LAI 07, 2026-11-27)

Branch `feature/environmental-image-assets`, not merged. The design, the audit, the delivery
contract `env-assets/1`, the open LAI 04 and owner decisions, the staff guide and the Treasure
Rush pilot list are in [ENVIRONMENT_ASSETS.md](ENVIRONMENT_ASSETS.md). This section is only what
changed in the library.

- **Image profiles** (`ImageProfile`, `image_profiles.py`, Admin > Assets > Image profiles).
  - They follow the collision profile pattern: one default per image asset plus an optional
    per-version override.
  - Roles: surface, material map, sprite, decal, particle, backdrop, sky and picture. They carry
    colour space, alpha, tiling, size and anchor, placement, sprite sheet and sky layout.
  - Normal maps must be confirmed OpenGL (+Y up). Anchors use top-left image space (default
    `[0.5, 1.0]`).
  - Images never get collision.
- **Materials** (`material` kind, `MaterialDefinition`, `materials.py`).
  - The asset holds the identity and accepts no file (`no_files_for_kind`).
  - Content is an ADR-047 authorable kind `material`: draft, publish and roll back through
    content versions. The content-role groups (`ensure_content_roles`) are needed to edit it.
- **Upload.**
  - New image versions record `hasAlpha` and `colourModel`, from headers only. A CMYK JPEG warns
    (`image_cmyk`).
  - The Admin upload form records optional provenance in `metadata.provenance`. An image with no
    confirmed licence shows the warning `licence_unknown`.
- **Resolver.**
  - Image entries gain `media.hasAlpha` and `media.colourModel` (null for older versions), and a
    `render` block when a profile exists.
  - Material entries (`family: "material"`) inline each map's image entry. Section 21.7 is
    otherwise unchanged.
- **Licences (owner D-3, 2026-11-28; `licences.py`).**
  - A version of an image asset that has an image profile publishes only with a verified,
    permitted licence (`licence_required`). A material cannot use an unlicensed texture.
  - Images without a profile are unchanged.
- **Dependencies.** The new `materials` provider (section 25.3), AUTHORITATIVE (section 25.9).
  `region_catalog` marks a material deliverable once its content has a published revision.
- **Conversion.** Convert and Resize default to the `data` purpose (lossless) for a material map.
- **Groups.**
  - Asset editors view image profiles and may add material rows.
  - Asset publishers add, change and delete image profiles and change material rows.
- **Migration** `assets.0006_image_profiles_and_materials`: two new tables, no change to an
  existing table, nothing destructive.
- **Tests:** `apps/assets/tests/test_environment_assets.py`.

## 30. Client loader release and GPU disposal (ASSET-CACHE-01, LAI 13, 2026-12-12)

Status: on `feature/ASSET-CACHE-01-loader-release`, not merged. Item 9 of the LAI 13 asset engine
audit. The API was approved by the agent manager on 2026-12-12. It touches no callers.

`react/src/features/island-map/three/assets/assetLoader.ts` can now release what it cached. It
builds on the engine's `ResourceScope` (`game/src/core/resources.ts`); there is no second
mechanism.

- **`acquireAsset(id, scope)`** returns a clone held by the scope, which counts one reference to
  the asset. Disposing the scope releases the handle exactly once:
  - the clone leaves its parent;
  - a rigged clone's own `Skeleton` is disposed;
  - the shared geometry, materials and textures stay with the cache.
- **`acquireInstancedMesh(id, placements, scope)`**: disposing the scope disposes the mesh and its
  cloned geometry. The shared material is not disposed.
- **`createAssetLoader(resolver, fetcher, { evictUnused })`** chooses what happens when an asset's
  last handle is released:
  - **`never`** (the default): nothing is evicted. A realm unmount releases its handles, and the
    cache stays intact. This is today's behaviour.
  - **`whenUnreferenced`**: the entry is evicted, and its geometries, materials and textures are
    disposed, each once. The next request loads the asset again. A realm opts in only through its
    own reviewed change.
- **Legacy calls pin.** `loadAsset`, `instantiateAsset`, `createInstancedMeshFromAsset` and
  `instantiateWithLod` mark the asset as never evicted, so existing scenes keep their assets.
- **`stats()`** returns `cached`, `inflight`, `refs` per id, `evicted` and `disposedGpuObjects`,
  for leak measurement (LAI 16).
- **`disposeAll()`** disposes every cached asset, for loader or engine teardown.
- **Bundled loader:** it keeps `never`. It also exports `acquireAsset`, `acquireInstancedMesh`
  and `assetLoaderStats`.
- **Tests:** `assetLoaderRelease.test.ts`.

## 31. Missing-asset placeholder in the loader (ASSET-FALLBACK-01, LAI 13, 2026-12-12)

Status: on `feature/ASSET-FALLBACK-01-missing-placeholder`, stacked on section 30's branch, not
merged. Item 7 of the LAI 13 asset engine audit. The API was approved by the agent manager on
2026-12-12.

- **One stand-in.** TR-7a's box moved to `react/src/features/island-map/three/assets/missingAsset.ts`:
  - `createMissingModelPlaceholder(assetId, { size, anchor, color })`;
  - `MISSING_MODEL_SIZE` and `MISSING_MODEL_COLOR`;
  - `missingAssetIdOf` and `disposeMissingModelPlaceholder`.
- **The location engine uses it.** `createLocationEngine.ts` now builds its stand-in with the
  shared builder and re-exports the two constants under their old names. The name, size, colour
  and position are unchanged; the box now also carries `userData.missingAsset = { assetId }`.
- **`acquireAsset(id, scope, { onMissing: 'placeholder' })`**: a failed resolve or load resolves
  to the stand-in instead of rejecting.
  - The scope owns the stand-in and frees its geometry and material.
  - No asset reference is held, so the next acquire retries the real model.
  - The observer's `error` event carries `placeholder: true`.
  - One `console.warn` names the asset id only.
  - The default, `onMissing: 'reject'`, and the legacy calls still reject.
- **`stats().placeholders`** counts the live stand-ins, for LAI 16's missing-asset report.
- **Tests:** `missingAsset.test.ts`, and the existing `missingModelPlaceholders.engine.test.ts`.

## 32. Scene asset preload and unload (ASSET-PRELOAD-01, LAI 13, 2026-12-12)

Realm transitions warm the next scene's assets before the previous scene is torn down. The API was
approved by the manager on 2026-12-12. It will be used by LAI 12's portals (NAV-ENGINE-04), but it
does not depend on them.

- **A scene's asset set.** `sceneAssetIds(sceneId)` in `assets/scenePreload.ts` comes from the
  source location manifests, through `getLocationAssets`.
  - This is the same data as `content/derived/scene-asset-index.json` and the export's
    `locationAssets`, so there is no second registry.
  - A scene id is opaque. Today it is a manifest's location slug or region id, such as
    `welcome-harbor`, `pirate-builder-bay` or `castle-writing-room`. Navigation maps its own
    destination ids onto these.
  - The set includes the low-detail twin of every asset the scene places as a LOD.
  - An unknown scene gives `[]` and one warning.
- **`preloadScene(sceneId, scope, options)`** calls the loader's `preloadAssets(ids, scope)`.
  - Each asset gets a handle held by `scope`, with no clone. Disposing the scope releases the
    handles. Under `whenUnreferenced`, an asset that no other scope holds is evicted.
  - It resolves to `{ sceneId, loaded, missing, cancelled }`.
  - If the scope is disposed partway through, it resolves `cancelled: true` and releases any loads
    that finish afterwards.
  - At most `concurrency` assets load at once (default 4).
- **Transition pattern.** `await preloadScene(next, nextScope)`, then `previousScope.dispose()`.
  Assets the two scenes share never drop to zero handles, so they are never reloaded.
- **Missing-resource recovery.** The default for `preloadScene` is `onMissing: 'placeholder'`.
  - A failed asset is listed in `missing`, warned about once by id, and never rejects.
  - Nothing is cached for it, so when the scene calls `acquireAsset(id, scope, { onMissing:
    'placeholder' })` the load is retried, and if it fails again the scene shows the section 31
    stand-in.
  - **This differs on purpose from `acquireAsset`, whose default stays `'reject'`.** A preload for
    a child-facing scene never fails the transition. A direct acquire still reports its failure
    unless the caller asks for the placeholder.
  - With `onMissing: 'reject'`, `preloadScene` rejects on the first failure. Whatever had already
    loaded stays with the scope until it is disposed.
- **Tests:** `assets/scenePreload.test.ts` (14 tests).
- **Location scene entry (ASSET-ADOPT-01, 2026-12-12).** `createLocationEngine` now preloads every
  scene it builds:
  - **The scope.** The engine has one `ResourceScope` per scene, `location-assets` (LAI-16, #385),
    which also holds its instanced meshes. On entry it calls the optional dependency
    `assets.preloadScene(sceneId, scope)` with that scope. The scene id is the
    manifest's `locationSlug`, or its `regionId` when it has none, which are the keys
    `getLocationAssets` matches.
  - **The default.** `DEFAULT_LOCATION_ENGINE_DEPS` wires `preloadScene(sceneId, scope, { onMissing:
    'placeholder' })`. A missing asset is listed, and the scene's own build shows its placeholder
    exactly as before, so it never throws.
  - **Unknown scenes.** A scene with no bundled manifest, such as a Django region, preloads nothing
    and warns once.
  - **Rejections.** A preload that rejects anyway is only logged, and the scene still builds.
  - **Leaving.** `dispose()` disposes the scope. That cancels a preload still running and releases
    its handles. The shared loader keeps `evictUnused: 'never'`, so the assets stay cached and the
    next visit is warm.
  - **Eviction stays off.** `whenUnreferenced` remains opt-in and off, and changing that needs
    `stats()` measurements first.
  - **Out of scope.** The scene build itself still calls `loadAsset` and the instanced-mesh path
    unchanged; LAI-16 owns the instanced-mesh disposal opt-in.
  - **Tests:** `runtime/locationScenePreload.engine.test.ts` (9 tests).

## 33. Eviction policy measurement (ASSET-EVICT-01, LAI 13, 2026-12-12)

This is a measurement, not a switch. The default stays `evictUnused: 'never'`, and nothing in this
section changes it.

**How it was measured.** `runtime/assetEviction.measure.engine.test.ts` walks a child's route
through the bundled scenes: Welcome Harbor, Pirate Builder Bay, Storykeeper Castle, then Welcome
Harbor again. It was measured on `main` `59c022bd`, which has #385 and #390.
- It uses the real `createLocationEngine` (through `testing/engineHarness.ts`) and the real
  `createAssetLoader`.
- Each step does what the world view does. It disposes the previous engine, mounts the next, waits
  for its loads to settle, and records `stats()`. The engine preloads its own scene on its
  `location-assets` scope (section 32) and disposes that scope when it is left.
- The fetcher returns a small textured model for every asset: one geometry, one material and one
  texture. So asset counts and fetches are exact, but `disposedGpuObjects` is a lower bound
  (3 per asset). Real models have more.
- The test harness does not move the player and uses the default world state. So low-detail twins
  and state-gated props that load later in a real visit count as "preload only" here: 2, 1, 27 and
  2 of the four scenes' 15, 14, 57 and 15 assets.

It runs three ways of wiring the engine's own model loads:
- **Shipped.** These are `createLocationEngine`'s default deps on `main`.
  - `loadAsset` and `instantiateWithLod` pin the asset, so it is never evicted.
  - Instanced meshes are held by the engine's scope (#385).
- **Scoped.** A hypothetical where models and LOD copies are also held by a per-visit scope
  (`acquireAsset`), so nothing is pinned.
- **Handover.** Scoped, plus the section 32 transition. The next scene is preloaded on a hand-over
  scope before the previous engine is disposed, and that scope is released once the new scene has
  mounted.

**Results.** Each cell shows `cached` / `evicted` (total so far) / `fetched` (fetches made in that
step). Under `never`, every wiring gives the same cache and fetches.

| Step | Scene (assets) | never | whenUnreferenced, shipped | whenUnreferenced, scoped | whenUnreferenced, handover |
|---|---|---|---|---|---|
| 1 | Harbor (15) | 15 / 0 / 15 | 15 / 0 / 15 | 15 / 0 / 15 | 15 / 0 / 15 |
| 2 | Bay (14) | 23 / 0 / 8 | 18 / 7 / **10** | 14 / 15 / **14** | 14 / 9 / 8 |
| 3 | Castle (57) | 79 / 0 / 56 | 68 / 13 / 56 | 57 / 29 / 57 | 57 / 23 / 57 |
| 4 | Harbor again (15) | 79 / 0 / **0** | 42 / 46 / **7** | 15 / 86 / **15** | 15 / 79 / **14** |
| Route total | | **79 fetches**, peak 79 | **88** (+11%), peak 68 | **101** (+28%), peak 57 | **94** (+19%), peak 57 |

GPU objects disposed by the end were 0 under `never`. Under `whenUnreferenced` they were 138
(shipped), 258 (scoped) and 237 (handover). Every scope handle was released when the last scene
was disposed.

**Findings.**
1. **On `main`, `whenUnreferenced` would now evict for real.** Since #385 and #390, instanced
   meshes and the scene preload are scope-held. Leaving a scene therefore evicts its instanced kit
   pieces and the preload-only assets: 46 evictions on the route, and a peak of 68 instead of 79.
   Models placed through `loadAsset` stay pinned.
2. **But the engine has no hand-over, so a flip would re-fetch shared assets straight away.** The
   world view disposes the old engine before it mounts the next one, so an asset both scenes use
   drops to zero handles in between and is evicted.
   - The Bay re-fetched 2 assets it shares with Harbor (10 fetches instead of 8).
   - Fully scoped, it re-fetched all 6 (14 instead of 8).
   - The section 32 hand-over removes this: in the handover column the Bay fetches 8, as under
     `never`.
3. **Returning to the hub costs a reload.** Harbor is where children return most. Coming back
   re-fetched 7 of its 15 assets (shipped) or 14 to 15 (scoped). Each re-fetch also means another
   parse and GPU upload.
4. **Under `never`, the cache is bounded by the bundled set.** On this route it holds every scene
   visited (79 entries) and never reloads. A child who visits every bundled scene holds the whole
   bundled library. Region play and published Django models use their own `createAssetLoader`,
   which is not measured here.

**Recommendation: keep `never` as the default.**
- A flip today gives back 14% of the peak (79 to 68). In return it makes 11% more fetches,
  including re-fetches between two consecutive scenes that share assets.
- No device memory budget has been measured that justifies that trade.
- If memory pressure is shown, on a low-end tablet `renderer.info.memory` reading or with a larger
  library, the proposal would be, in this order:
  1. Give the engine a hand-over: preload the next scene before the previous scope is disposed.
     This is a world view and `createLocationEngine` change, coordinated through the manager,
     because LAI-16 adopts the engine across realms.
  2. Keep hub and shared kit assets resident, by pinning them or holding them on an app-level
     scope, so a return to Harbor stays warm.
  3. Only then turn on `whenUnreferenced`, and consider scoping the engine's `loadAsset` models.
- Re-run this test with the real assets, and a WebGL `renderer.info.memory` reading, before
  deciding.
