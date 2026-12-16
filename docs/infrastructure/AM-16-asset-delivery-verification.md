# AM-16: asset publish and delivery verification on DEV (owner-run)

Status: Procedure, not run. Written 2026-12-16 for owner decision D10
(`feature/D10-shared-asset-storage-prep`). **Every step is OWNER-RUN and requires explicit owner
approval for the window in which it runs. No agent runs any step**. Agents have no AWS access, and
nothing here is AWS evidence until the owner pastes the output.

This is the deployed acceptance AM-16 in [ASSET_LIBRARY.md](../ASSET_LIBRARY.md) section 14:
publish and delivery through Django Admin, against the deployed DEV S3 bucket and Django's signed
delivery. The design and the requirement matrix it checks are in
[D10-shared-asset-storage-design.md](../assets/D10-shared-asset-storage-design.md). It reuses the
conventions of [dev-acceptance.md](dev-acceptance.md) and
[LAI-LAMBDA-011-dev-acceptance.md](../processing/LAI-LAMBDA-011-dev-acceptance.md): the shell
setup, `redact`, `lai_manage` in an SSM shell, and the release steps in
[DJANGO_EC2_DEPLOYMENT.md](../platform/DJANGO_EC2_DEPLOYMENT.md) section 6.1, A8 included.

## 0. Before starting

| Check | Expected | Evidence to record |
|---|---|---|
| Owner approval for this window, recorded | Written approval: date, scope "AM-16 on DEV", and who runs it | Approval reference |
| The DEV stacks exist: `LaiAssetStorage-dev`, `LaiChildPhotos-dev`, `LaiDevPlatform-dev`, `LaiFrontend-dev` ([dev-acceptance.md](dev-acceptance.md) section 2) | `CREATE_COMPLETE` or `UPDATE_COMPLETE` (`scripts/aws/deploy-debug.sh --status`) | Redacted status output |
| The running release contains the D10 change (`ChecksumMode` on reads), and D-H1 if it has merged | The release commit SHA is at or after the merge commit | Release SHA |
| Delivery settings | `LAI_ASSET_STORAGE=s3`, `LAI_ASSET_DELIVERY` unset (meaning `django`), and `LAI_ASSET_BUCKET` different from `LAI_CHILD_PHOTOS_BUCKET` and `LAI_SPEECH_BUCKET` (names only, from SSM `/lai/dev/django/...`, never values of secrets) | Redacted names |
| Two test parent accounts, A and B, each with one test child (no real child data) | Both sign in on the DEV site | Child ids only, never names |
| Test files, all made by the owner or under a confirmed licence: a small animated GLB (at least one clip), a PNG, and an MP3 or WAV; plus one PNG with **no** licence evidence for step 5 | Files at hand, each SHA-256 noted (`sha256sum <file>`) | File names and SHA-256 values |
| An Admin account in **Asset editor** and **Asset publisher** (`ensure_asset_roles`) | It can upload and publish | Username only |

Test asset ids all start with `am16-` (for example `am16-model`, `am16-image`, `am16-sound`,
`am16-unlicensed`), so cleanup (step 13) is unambiguous.

```bash
# [OWNER, READ-ONLY] shell setup (as in LAI-LAMBDA-011), then:
ASSETS=$(aws cloudformation describe-stacks --stack-name LaiAssetStorage-dev \
  --query "Stacks[0].Outputs[?OutputKey=='AssetBucketName'].OutputValue" --output text)
PHOTOS=$(aws cloudformation describe-stacks --stack-name LaiChildPhotos-dev \
  --query "Stacks[0].Outputs[?OutputKey=='ChildPhotoBucketName'].OutputValue" --output text)
SITE=https://dev-lai.pauldimitriu.com
```

## 1. Nothing public in the bucket (before any upload)

- **Action** [OWNER, READ-ONLY]:
  ```bash
  aws s3api get-public-access-block --bucket "$ASSETS"
  aws s3api get-bucket-policy-status --bucket "$ASSETS"         # IsPublic
  aws s3api get-bucket-ownership-controls --bucket "$ASSETS"
  aws s3api get-bucket-encryption --bucket "$ASSETS"
  aws s3api get-bucket-versioning --bucket "$ASSETS"
  aws s3api get-bucket-lifecycle-configuration --bucket "$ASSETS"
  aws s3api get-bucket-cors --bucket "$ASSETS"                   # expect NoSuchCORSConfiguration
  curl -s -o /dev/null -w '%{http_code}\n' "https://$ASSETS.s3.us-west-1.amazonaws.com/"
  aws cloudfront list-distributions --query "DistributionList.Items[].Origins.Items[].DomainName"
  ```
- **Expected**: all four public-access blocks are `true`; `IsPublic: false`; `BucketOwnerEnforced`;
  `AES256`; versioning `Enabled`; lifecycle rules `expire-deleted-objects` (30 days) and
  `abort-incomplete-uploads` (1 day); no CORS; anonymous GET `403`; no distribution origin names
  `$ASSETS`, `$PHOTOS` or a `lai-speech-` bucket.
- **Evidence**: the redacted outputs.
- **Rollback**: read-only; nothing to undo. Any deviation stops the procedure and is reported.

## 2. Upload a GLB, a PNG and an audio file in Admin

- **Action** [OWNER, MANUAL, Admin]: under Catalog, Content assets, create `am16-model` (kind
  `prop` or `character`, with its clip names declared), `am16-image` (kind `image`) and `am16-sound`
  (an audio kind). Then, under Asset library, Asset versions, Add, upload each file.
- **Expected**: each upload validates at once and becomes version 1, `VALIDATED`, with the format,
  size and SHA-256 shown. The SHA-256 equals the value noted in section 0. A bad file (for example
  a GLB with an external `uri`) is refused with findings, and nothing is stored.
- **Evidence**: per version, the asset id, number, status, SHA-256 and size (Admin screenshot or
  `version <uuid>` from LAI-LAMBDA-011's helpers, which prints status, storage key and size).
- **Rollback**: an unpublished version can be deleted in Admin; it removes its object
  (`delete_unpublished_version`).

## 3. Validate (background validation, if on)

- **Action** [OWNER, MANUAL, Admin]: if `LAI_ASSET_ASYNC_VALIDATION=on`, run "Validate in
  background" on the GLB version and wait for the result. Otherwise, run "Verify the stored files
  (checksum and format)" on all three.
- **Expected**: a passing result for exactly this file and processor version; "Verify" reports
  every file as present and unchanged.
- **Evidence**: the job id and outcome, or the Verify message.
- **Rollback**: none needed; validation changes no published state.

## 4. Checksum verification against S3

- **Action** [OWNER, READ-ONLY]: for each storage key from step 2:
  ```bash
  aws s3api head-object --bucket "$ASSETS" --key "<storage_key>" --checksum-mode ENABLED \
    --query '[ChecksumSHA256,CacheControl,ContentType]' --output text
  echo '<ChecksumSHA256 base64>' | base64 -d | xxd -p -c 64      # hex, compare with Admin
  ```
- **Expected**: the hex digest equals the version's recorded SHA-256 and the file's SHA-256 from
  section 0. `CacheControl` is `private, max-age=31536000, immutable`. The key has the form
  `assets/<models|images|audio>/am16-.../<version uuid>/<model|image|audio>.<format>`.
- **Evidence**: the three digests side by side.
- **Rollback**: read-only.

## 5. Publish, including a licence refusal

- **Action** [OWNER, MANUAL, Admin]:
  1. Publish the three `am16-` versions ("Publish selected versions").
  2. Create `am16-unlicensed` as an image with an environmental image profile, or, once D-H1 has
     merged, as any family. Upload the PNG that has no licence evidence, then try to publish it.
- **Expected**: (1) each becomes `PUBLISHED` and, being the first, the default. (2) It is refused
  with `licence_required` (or `provenance_required` for a quarantined id, or D-H1's code once it
  has merged). The version stays `VALIDATED`, nothing is published, and the resolver answers
  `unavailable` for it.
- **Evidence**: the statuses, and the refusal message text (no file contents).
- **Rollback**: a mistakenly published version is retired (step 10). The refused version stays
  unpublished and is deleted in step 13.

## 6. Signed child resolver and child isolation

- **Action** [OWNER, MANUAL, browser]: signed in as parent A, open the DEV site with devtools
  (Network) and enter play for child A1. Request the resolver for the test ids, from the console
  of the signed-in tab:
  `/api/v1/children/<A1 id>/assets/?ids=am16-model,am16-image,am16-sound,am16-unlicensed`.
  Then, still as parent A, request the same path with **B1's** child id. Then request it with no
  sign-in (a private window).
- **Expected**: for A1, the three published ids are `resolved`, with `url`
  (`/api/v1/asset-files/<token>/...`), `sha256` equal to step 4, `cache.key` `am16-...@<versionId>`,
  and `Cache-Control: private, no-cache` on the response; `am16-unlicensed` is `unavailable`. For
  B1 as parent A: **404**. Unauthenticated: **401**. The response never contains a storage key,
  bucket name, uploader or validation report.
- **Evidence**: status codes, and the JSON with tokens truncated. Never paste a bearer token.
- **Rollback**: read-only.

## 7. Delivery and cache behaviour

- **Action** [OWNER, MANUAL]: fetch each `url` from step 6 without any `Authorization` header,
  twice, the second time with `If-None-Match` set to the first `ETag`. Request the resolver again
  within a few minutes.
  ```bash
  curl -s -D - -o am16-body.bin "$SITE<url>" && sha256sum am16-body.bin
  curl -s -D - -o /dev/null -H 'If-None-Match: "<sha256>"' "$SITE<url>"
  ```
- **Expected**: `200`, the right `Content-Type`, `ETag: "<sha256>"`,
  `Cache-Control: private, max-age=<n>, immutable` with `n` at most the TTL,
  `X-Content-Type-Options: nosniff`, and `x-cache` showing a miss from CloudFront (`/api/*` is never
  edge-cached). The second request gives `304`. The repeated resolver call returns the **same**
  URL inside the half-TTL window. `sha256sum` of the downloaded body equals step 4.
- **Evidence**: the headers (the token part of the path truncated) and the digest.
- **Rollback**: read-only.

## 8. Treasure Cove textures and animation

- **Action** [OWNER, MANUAL, browser]: as parent A, play Treasure Cove. In Network, find the
  resolver call and the `asset-files` fetches for the cove's models (`npc-pip`, `treasure-chest`,
  `ground-tile`) and any material or texture assets the cove resolves.
- **Expected**: the models come from `/api/v1/asset-files/...` when published, otherwise from the
  bundle (`[assets] ... unavailable` in the console, as expected). The animated NPC plays its
  declared clips (`Idle`, `Talk`, `Wave`), and the chest plays `Open`. Textures render (no pink
  placeholder, ASSET-FALLBACK-01). A material entry inlines its texture images.
- **Evidence**: a screenshot, and the list of ids with resolved or bundled status.
- **Rollback**: read-only.

## 9. Version switch and rollback

- **Action** [OWNER, MANUAL, Admin]: upload version 2 of `am16-model` (a visibly different
  file), publish it, and use "Make the selected version the default". Resolve again (step 6), and
  fetch the old version-1 URL from step 6. Then select version 1 and run "Roll back: make the
  selected earlier version the live one". Resolve again.
- **Expected**: after the switch, the resolver gives version 2, a new `versionId`, a new
  `cache.key` and a new URL. The old version-1 URL still serves version-1 bytes, which is correct
  (it is still published, and its own URL is immutable). After the rollback, the resolver gives
  version 1 again with its original `versionId`. No cache purge is needed or done.
- **Evidence**: `versionId` and `sha256` after each step.
- **Rollback**: roll back again to the version that was live before this step (the same Admin
  action).

## 10. Retire stops new fetches

- **Action** [OWNER, MANUAL, Admin]: with a version-2 URL from step 9 in hand, retire version 2
  ("Retire selected versions"; it is not the default after the rollback). Fetch the held URL again.
  Then retire the `am16-sound` asset (retire the definition) and resolve it.
- **Expected**: the held version-2 URL now gives **404** at once (django delivery re-checks on
  every fetch). The resolver gives `am16-model@2` as `retired`, and `am16-sound` as `retired`.
- **Evidence**: status codes and resolver entries.
- **Rollback**: "Roll back" to version 2 republishes it after re-verifying its bytes. Reactivating
  the asset restores `am16-sound` (no version is republished by that).

## 11. Delivery-time integrity (optional, needs separate approval)

This step **writes to the bucket outside Django** and is optional. Run it only with explicit
approval for this step.

- **Action** [OWNER, MUTATING]: not recommended on a shared DEV. The equivalent assurance is the
  unit test `test_storage.py::test_s3_reads_ask_s3_to_verify_the_recorded_sha256` together with
  step 4. If the owner insists on a live check, use a dedicated throwaway asset, and change no
  published key.
- **Expected**: n/a by default.
- **Evidence**: "skipped (unit-tested)", or the approved run's output.
- **Rollback**: retire the throwaway asset.

## 12. Child photos stay isolated

- **Action** [OWNER, MANUAL]: as parent A, set a profile photo for A1 (test image, no real child).
  Note the photo URL the app receives. As parent B, request A1's photo endpoint. Then:
  ```bash
  aws s3api list-objects-v2 --bucket "$ASSETS" --prefix children/ --max-items 1   # expect empty
  curl -s -o /dev/null -w '%{http_code}\n' "https://$PHOTOS.s3.us-west-1.amazonaws.com/"
  ```
- **Expected**: A's URL is a presigned GET on `$PHOTOS` (not the asset bucket, not the site
  origin) that expires within 300 s. B gets 404. The asset bucket has no `children/` objects.
  Anonymous access to the photo bucket gives 403.
- **Evidence**: host names and status codes only. Never paste a photo URL's signature.
- **Rollback**: delete the test photo in the app.

## 13. Cleanup and audit

- **Action** [OWNER, MANUAL]: retire every `am16-` asset in Admin, and delete the unpublished
  `am16-unlicensed` version. Then run `lai_manage asset_storage_audit` (report only; never
  `--delete` in this procedure).
- **Expected**: every `am16-` id resolves as `retired`, and the audit reports no orphan and no
  missing object.
- **Evidence**: the audit output (counts and ids).
- **Rollback**: reactivate an asset if one was retired by mistake.

## 14. Recording the result

Paste the evidence (redacted) into the AM-16 status entry under `docs/status/`, and into the
ticket. An agent may judge pasted evidence against the expected results, but owner acceptance of
AM-16 is the owner's alone. Report any failed expectation as a defect. Do not work around it during
the window.
