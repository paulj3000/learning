# Django on EC2: automated release from GitHub (ADR-037)

> **Production only since 2026-11-16 (ADR-055).** `dev` no longer uses this Docker/ECR/ALB
> pipeline: it runs natively on an ARM64 instance (`docs/infrastructure/dev-native-environment.md`,
> root `README.md` "AWS Development Infrastructure"), and `LaiDjangoEc2-dev` is no longer
> synthesized. The site is S3 and CloudFront (`LaiFrontend-<env>`).

**State (2026-10-30): built and tested in the repository, not provisioned.** No AWS resource
exists for it yet. Creating the stacks, the first release and every production release are
owner-approved steps (ADR-019 G1, G7). The React app is served by the S3/CloudFront site
(`LaiFrontend-<env>`); the asset library keeps its S3 storage
(`docs/ASSET_LIBRARY.md` sections 12 and 19).

## 1. What happens on a merge to `main`

```text
push to main (backend paths)
  -> GitHub Actions "Deploy Django (EC2)"  .github/workflows/deploy-django-ec2.yml
     test:   manage.py check, makemigrations --check, check --deploy (production settings),
             pytest with PostgreSQL (includes the release script tests)
     build:  OIDC -> lai-github-image-publisher; docker build lai/Dockerfile;
             push lai/django:<full sha> to ECR (reused if the tag exists); read its digest;
             release-manifest.json artifact (sha, image@digest, commit time, run URL)
     deploy-dev (GitHub Environment django-dev):
             OIDC -> lai-github-deploy-dev; scripts/aws/ssm-run.sh dev deploy ...
               -> SSM document lai-django-deploy-dev on the dev instance
                  -> pull image@digest, copy /app/deploy out of it, run deploy-django.sh:
                     lock, ordering, labels, runtime config, check --deploy, migration plan,
                     (snapshot), migrate, compose up, health check, record | roll back
             then GET https://api.<domain>/api/v1/health/ready/ through the ALB
     deploy-prod (GitHub Environment django-prod, reviewers approve):
             manual dispatch, or on push when LAI_PROD_AUTO_DEPLOY == 'true' and dev succeeded
```

The job is green only when the instance reports a healthy release (live, ready, and the expected
image running) and, when `LAI_API_BASE_URL` is set, the public readiness check passes too.
Until the repository variable `LAI_DEPLOY_ENABLED` is `true`, only the test job runs.

Paths that trigger a release: `lai/**`, `content/**`, `react/public/models/**`,
`requirements*.txt`, `pyproject.toml`, `scripts/aws/**`, `deploy/ec2/**`, `tests/deploy/**`,
`.dockerignore`, and the workflow itself. Front-end-only changes do not release Django.

**Interruption.** One instance: Compose replaces the containers in place, so requests fail for
roughly 5 to 20 seconds during a release. This is not zero-downtime.

## 2. What is in the repository

| Path | What |
|---|---|
| `infra/lib/djangoReleaseStack.ts` | `LaiDjangoRelease` (account-wide): ECR `lai/django`, GitHub OIDC provider, image publisher role |
| `infra/lib/djangoEc2Stack.ts` | `LaiDjangoEc2-<env>`: VPC, ALB + ACM + WAF, EC2, RDS (or dev data volume), SSM settings and documents, deploy role, log groups, alarms |
| `infra/lib/assetStorageStack.ts` | `LaiAssetStorage-<env>` (existing): the asset bucket and `lai-django-asset-storage-<env>` policy, which the instance role attaches |
| `infra/lib/childPhotoStorageStack.ts` | `LaiChildPhotos-<env>` (ADR-042): the private child photo bucket and `lai-django-child-photos-<env>` policy, which the instance role attaches (`docs/platform/CHILD_PHOTO_STORAGE.md`) |
| `lai/Dockerfile`, `lai/docker-entrypoint.sh` | The image: Django, gunicorn, static files, release labels, and the deploy bundle at `/app/deploy` |
| `deploy/ec2/docker-compose.yml`, `deploy/ec2/nginx/default.conf.template` | Production compose (django, proxy, dev-only db) and the nginx proxy |
| `scripts/aws/setup-ec2.sh` | Idempotent instance setup (user data, and the setup document) |
| `scripts/aws/ssm-release-entry.sh` | Body of the deploy document |
| `scripts/aws/deploy-django.sh`, `rollback-django.sh`, `health-check.sh`, `status.sh`, `view-logs.sh`, `bootstrap-django.sh`, `render-env.sh`, `prune-releases.sh`, `lib.sh` | On-instance release tools |
| `scripts/aws/ssm-run.sh` | Workstation and CI: run a document, wait, classify the result |
| `scripts/aws/provision.sh` | Workstation: synthesize and create change sets; `--execute` applies |
| `.github/workflows/deploy-django-ec2.yml`, `.github/actions/django-release/` | The pipeline |
| `tests/deploy/`, `infra/lib/djangoDeployment.test.ts`, `lai/apps/core/tests/test_readiness.py` | Tests |

## 3. Architecture

```text
api.<domain> --HTTPS--> ALB (ACM certificate, TLS policy RECOMMENDED_TLS, HTTP -> HTTPS,
                             WAF: 100 POSTs to /admin/login per 5 min per IP)
                         | target group: instance :8080, health check /api/v1/health/ready/
                         v
   EC2 (Amazon Linux 2023, t3.medium, IMDSv2, encrypted gp3 30 GB, public IP, no SSH)
     security group: in 8080 from the ALB only; out 443 anywhere, 5432 to the database
     docker compose project "lai":
       proxy   nginx 1.28: buffering, 55 MB body cap, no access log, Host fix for probes
       django  gunicorn (2 workers), read-only root, no capabilities, logs -> CloudWatch
       db      dev container mode only: PostgreSQL 16 on a retained EBS volume
                         |
                         v 5432, TLS verify-full
   RDS PostgreSQL 16 (isolated subnets, encrypted, rds.force_ssl=1, deletion protection,
                      backups 7 / 14 days, snapshot on delete, master secret in Secrets Manager)
```

No NAT gateway: the instance has a public address so it can reach ECR, SSM, CloudWatch, Secrets
Manager, S3 and Cognito's JWKS endpoint, but nothing reaches it except the ALB.

URL routing is Django's own (`lai/config/urls.py`): `/api/v1/*` (including asset delivery under
`/api/v1/`), the admin at `DJANGO_ADMIN_URL_PATH` (default `/admin/`), admin static files at
`/static/` (WhiteNoise, from the image), and the probes `/api/v1/health/` (liveness, no
database) and `/api/v1/health/ready/` (database plus pending migrations; 503 when not ready).
Two host names share the load balancer (LAI-INFRA-003, `docs/infrastructure/domains-and-hosting.md`):
the API host serves `/api/` only, and the admin host serves the admin and `/static/` but never
`/api/`. The ALB forwards only those two hosts (anything else gets a 404 from the ALB) and nginx
enforces the paths per host. Django keeps its host, CSRF, session-cookie and authentication checks:
nginx passes the real `Host`, and only the two probe paths get the API host name (load balancer
checks arrive with the instance IP). Admin CSRF works because
`DJANGO_CSRF_TRUSTED_ORIGINS=https://<admin host>` and the ALB's `X-Forwarded-Proto` is trusted (`DJANGO_TRUST_PROXY_SSL_HEADER=true`, gunicorn trusts
forwarded headers only from the compose network `172.30.10.0/24`).

**Static files vs models.** Admin static files are baked into the image (collected at build time).
Uploaded 3D models never live in a container: they are in the asset bucket (`LAI_ASSET_STORAGE=s3`)
and survive every release and rollback. Child profile photos are in a separate private bucket
(`LAI_CHILD_PHOTO_STORAGE=s3`, ADR-042), never in the asset bucket or a container.

**Browser access.** Django has no CORS on purpose. The React app reaches it same-origin through
the `LaiFrontend-<env>` CloudFront distribution (LAI-1005, LAI-INFRA-003), which routes `/api/*`
to the API host. The admin is used at `https://<admin host>/admin/`.

## 4. Configuration reference

### 4.1 GitHub (Settings, Secrets and variables, Actions: **Variables**, no secrets)

| Variable | Level | Value |
|---|---|---|
| `LAI_DEPLOY_ENABLED` | repository | `true` to turn the pipeline on (unset: tests only) |
| `LAI_IMAGE_PUBLISHER_ROLE_ARN` | repository | `LaiDjangoRelease` output `ImagePublisherRoleArn` |
| `LAI_AWS_REGION` | repository | optional, default `us-west-1` |
| `LAI_PROD_AUTO_DEPLOY` | repository | optional; `true` makes pushes go on to prod (still behind approval) |
| `LAI_DEPLOY_ROLE_ARN` | environment `django-dev` / `django-prod` | `LaiDjangoEc2-<env>` output `DeployRoleArn` |
| `LAI_API_BASE_URL` | environment | `https://api.<domain>` (output `ApiBaseUrl`); optional, enables the public readiness check |

GitHub Environments: `django-dev` (deployment branches: `main`) and `django-prod` (required
reviewers: the owner; deployment branches: `main`; optionally "prevent self-review" off for a
solo owner). No AWS keys are stored anywhere: both roles are assumed with OIDC.

### 4.2 Stack inputs

CDK context or environment for `npm run infra:synth` (`infra/bin/app.ts`): `LAI_ENV`,
`LAI_GITHUB_REPOSITORY` (default `paulj3000/learning`), `LAI_DATABASE_MODE` (`rds`, or `container`
for dev), `LAI_DB_MULTI_AZ`, `LAI_CREATE_OIDC_PROVIDER` (`false` if the account has one),
`LAI_HOSTED_ZONE_ID` + `LAI_HOSTED_ZONE_NAME` (Route 53 validates the certificate and adds the
alias record).

CloudFormation parameters of `LaiDjangoEc2-<env>` (set by `provision.sh`): `ApiDomainName`,
`AdminDomainName` (both on one certificate), `AmiId` (Amazon Linux 2023 x86_64, pinned so updates never replace the instance by surprise),
`InstanceType` (default `t3.medium`), `CognitoUserPoolId`, `CognitoAllowedClientIds`,
`AlarmEmail` (optional).

### 4.3 Runtime settings (SSM Parameter Store, `/lai/<env>/...`)

| Parameter | Type | Written by |
|---|---|---|
| `django/DJANGO_ALLOWED_HOSTS` (both hosts), `django/DJANGO_CSRF_TRUSTED_ORIGINS` (admin host) | String | stack (from `ApiDomainName`, `AdminDomainName`) |
| `django/COGNITO_REGION`, `django/COGNITO_USER_POOL_ID`, `django/COGNITO_ALLOWED_CLIENT_IDS` | String | stack |
| `django/LAI_ASSET_STORAGE` (`s3`), `django/LAI_ASSET_BUCKET`, `django/LAI_ASSET_REGION` | String | stack (the `LaiAssetStorage-<env>` bucket name) |
| `django/LAI_CHILD_PHOTO_STORAGE` (`s3`), `django/LAI_CHILD_PHOTOS_BUCKET`, `django/LAI_CHILD_PHOTOS_REGION` | String | stack (the `LaiChildPhotos-<env>` bucket name). Without them production runs with photos `disabled` |
| `django/LAI_AI_PROVIDER` (`bedrock` or `disabled`), `django/LAI_AI_BEDROCK_REGION`, `django/LAI_AI_MODEL_ID`, `django/LAI_AI_GUARDRAIL_ID`, `django/LAI_AI_GUARDRAIL_VERSION`; optional limits and `LAI_AI_PRICE_*` | String | operator, from the `LaiAiGuardrail-<env>` outputs (docs/AI_SERVICE.md sections 5 and 9). Unset means AI `disabled`: authored content only. `bedrock` without the Guardrail values refuses to start |
| `django/DJANGO_SECRET_KEY` | **SecureString** | operator (step 5.5) |
| `django/<other>` | String | optional: any `DJANGO_*`, `COGNITO_*`, `LAI_*`, `WEB_CONCURRENCY`, `GUNICORN_TIMEOUT` (for example `DJANGO_ADMIN_URL_PATH`, `DJANGO_LOG_LEVEL`) |
| `db/POSTGRES_PASSWORD` | SecureString | operator, dev container mode only |
| `bootstrap/DJANGO_ADMIN_PASSWORD` | SecureString | operator, only while creating the first admin, then deleted |
| `deploy/last-release` | String | the instance (release record, versioned) |

`DATABASE_URL` is never a parameter: the release builds it from the RDS secret
`lai/<env>/django/database` as `postgresql://...@<endpoint>:5432/lai?sslmode=verify-full&sslrootcert=/etc/lai/certs/rds-global-bundle.pem`.
The release refuses `DJANGO_SETTINGS_MODULE`, `DEBUG`, `LOG_RAW_EXCEPTIONS`, any `AWS_*` and any
unknown name (an `AUTH_PROVIDER` parameter included), and fails before touching the running
release if a required setting is missing.

API authentication is Cognito only, in every environment (ADR-040): there is no provider setting
and no local sign-in route, and a Django session never authenticates the API. Django Admin keeps
its own staff sign-in (ADR-034). Nothing to configure for an existing stack; the three `COGNITO_*`
parameters above stay required.

## 5. One-time setup (owner, in order)

All commands run from the repository root with AWS CLI v2 credentials for the target account
(an administrator for provisioning; nothing here is needed for normal releases). Region
`us-west-1`.

### 5.1 Decide and check (no AWS change)

1. Account and region (G1), API host name (for example `api.<your domain>`), the cost (section
   12), dev database mode (`rds` recommended; `container` is cheaper).
2. Cognito: the existing user pool id and web app client id (the values the site build uses as
   `VITE_COGNITO_USER_POOL_ID` and `VITE_COGNITO_CLIENT_ID`).
3. Does the account already have a GitHub OIDC provider?
   `aws iam list-open-id-connect-providers`. If it lists
   `token.actions.githubusercontent.com`, set `LAI_CREATE_OIDC_PROVIDER=false` below.
4. Review the templates: `LAI_ENV=dev npm run infra:synth`, then read
   `infra/cdk.out/LaiDjangoRelease.template.json` and `infra/cdk.out/LaiDjangoEc2-dev.template.json`.

### 5.2 Create change sets, review, apply (APPROVAL)

```bash
export AWS_REGION=us-west-1
export LAI_API_DOMAIN=api.example.com
export LAI_ADMIN_DOMAIN=ladm.example.com
# export LAI_SITE_DOMAIN=lai.example.com         # also deploys LaiFrontend-dev (us-east-1)
export LAI_COGNITO_USER_POOL_ID=us-west-1_XXXXXXXXX
export LAI_COGNITO_CLIENT_IDS=xxxxxxxxxxxxxxxxxxxxxxxxxx
export LAI_ALARM_EMAIL=you@example.com          # optional
# export LAI_CREATE_OIDC_PROVIDER=false          # if 5.1 step 3 found one
scripts/aws/provision.sh dev                      # change sets only; review them in the console
scripts/aws/provision.sh dev --execute            # apply
```

It deploys, in order, `LaiAssetStorage-dev`, `LaiChildPhotos-dev`, `LaiDjangoRelease`,
`LaiDjangoEc2-dev` and, when `LAI_SITE_DOMAIN` is set, `LaiFrontend-dev` in us-east-1. Both storage stacks come before the EC2 stack, whose instance role attaches
their policies by name. On an environment provisioned before 2026-10-31, the `LaiDjangoEc2` change
set must show only an in-place `Modify` of the instance role and three added SSM parameters
(`docs/platform/CHILD_PHOTO_STORAGE.md` section 8).
`--only <stack>` limits it to one. For prod, the same with `prod` (and the prod domain).

### 5.3 Certificate validation (console, while 5.2 waits)

Without a Route 53 zone the EC2 stack waits on the ACM certificate. Open **Certificate Manager**
(us-west-1), the pending certificate for the API host, and add the CNAME it shows at your DNS
provider. The stack continues once ACM says "Issued" (usually minutes; CloudFormation gives up
after several hours, then rerun `--execute`). With `LAI_HOSTED_ZONE_ID`/`NAME` this is automatic.

### 5.4 DNS for the API and admin hosts (your DNS provider)

Point both the API host and the admin host at the `LoadBalancerDnsName` output (CNAMEs, or alias
records in Route 53; created automatically with a hosted zone). After the first release, run the
read-only acceptance checks: `scripts/aws/verify-dev.sh dev` (`docs/infrastructure/dev-acceptance.md`).

```bash
aws cloudformation describe-stacks --stack-name LaiDjangoEc2-dev --query 'Stacks[0].Outputs' --output table
```

### 5.5 Secrets

```bash
aws ssm put-parameter --name /lai/dev/django/DJANGO_SECRET_KEY --type SecureString \
  --value "$(python3 -c 'import secrets; print(secrets.token_urlsafe(50))')"
# dev container database mode only:
aws ssm put-parameter --name /lai/dev/db/POSTGRES_PASSWORD --type SecureString \
  --value "$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
```

The RDS password is generated by the stack in Secrets Manager; nobody types it.

### 5.6 Confirm the instance is ready

```bash
scripts/aws/ssm-run.sh dev setup     # reruns the idempotent setup and shows its output
aws ssm describe-instance-information --query 'InstanceInformationList[].[InstanceId,PingStatus]'
```

If `AlarmEmail` was set, confirm the SNS subscription e-mail.

### 5.7 GitHub configuration

```bash
aws cloudformation describe-stacks --stack-name LaiDjangoRelease \
  --query "Stacks[0].Outputs[?OutputKey=='ImagePublisherRoleArn'].OutputValue" --output text
aws cloudformation describe-stacks --stack-name LaiDjangoEc2-dev \
  --query "Stacks[0].Outputs[?OutputKey=='DeployRoleArn'||OutputKey=='ApiBaseUrl']" --output table
```

With the GitHub CLI (or the web settings):

```bash
gh api -X PUT repos/paulj3000/learning/environments/django-dev
gh api -X PUT repos/paulj3000/learning/environments/django-prod   # then add reviewers in the web UI
gh variable set LAI_IMAGE_PUBLISHER_ROLE_ARN --body 'arn:aws:iam::<account>:role/lai-github-image-publisher'
gh variable set LAI_DEPLOY_ROLE_ARN --env django-dev --body 'arn:aws:iam::<account>:role/lai-github-deploy-dev'
gh variable set LAI_API_BASE_URL --env django-dev --body 'https://api.example.com'
gh variable set LAI_DEPLOY_ENABLED --body true
```

In the web UI, for each environment: **Deployment branches and tags: Selected branches, `main`**;
for `django-prod`: **Required reviewers**.

### 5.8 First release (creates the database schema)

```bash
gh workflow run deploy-django-ec2.yml --ref main -f environment=dev -f action=deploy
gh run watch
```

The first release applies the whole migration history (the destructive-migration guard does not
apply to an empty database). It is green when Django is live and ready.

### 5.9 First-time Django tasks (operators; through the bootstrap document)

```bash
# Admin account: the password goes through SSM, never the command line, then is deleted.
aws ssm put-parameter --name /lai/dev/bootstrap/DJANGO_ADMIN_PASSWORD --type SecureString \
  --value '<a long password>'
scripts/aws/ssm-run.sh dev bootstrap create-admin <username>
aws ssm delete-parameter --name /lai/dev/bootstrap/DJANGO_ADMIN_PASSWORD

scripts/aws/ssm-run.sh dev bootstrap ensure-asset-roles
scripts/aws/ssm-run.sh dev bootstrap load-content
scripts/aws/ssm-run.sh dev bootstrap seed-treasure-rush       # Treasure Cove as DRAFT
scripts/aws/ssm-run.sh dev bootstrap import-assets --dry-run  # npc-pip, treasure-chest, ground-tile
scripts/aws/ssm-run.sh dev bootstrap import-assets            # uploads the bundled models to S3
scripts/aws/ssm-run.sh dev bootstrap check                    # check --deploy, migration list
```

Bootstrap tasks are never run by a deploy. `migrate` is also available as a task for recovery.

### 5.10 Publish the Treasure Rush models (Django Admin)

Sign in at `https://<admin host>/admin/` with the account from 5.9, then follow
`docs/ASSET_LIBRARY.md` section 19.2: **Asset library, Asset versions**, select the imported
`npc-pip`, `treasure-chest` and `ground-tile` versions, action **Publish selected versions**. The
first published version of each becomes its default. Publishing the region itself is still the
open TR-3 blocker (`docs/ASSET_LIBRARY.md` 19.3 step 5).

### 5.11 React (separate owner decision)

To use the deployed Django from the web app: the `LaiFrontend-<env>` site release with
`VITE_DJANGO_API_BASE` empty (same-origin, CloudFront routes `/api/*` to Django) or set to the API
`https://` origin. Deploying the site is a separate owner approval.

### 5.12 Production

Repeat 5.2 to 5.7 with `prod` (RDS only; deletion protection on the ALB and RDS; 14-day backups;
a snapshot before every release with migrations). Then release a commit that is already healthy
on dev:

```bash
gh workflow run deploy-django-ec2.yml --ref main -f environment=prod -f action=deploy
```

A reviewer approves the `django-prod` deployment in the run. To make pushes continue to prod
automatically later (still behind the approval): `gh variable set LAI_PROD_AUTO_DEPLOY --body true`;
to drop the approval as well, remove the environment's required reviewers.

## 6. Releasing

- **Automatic:** merge to `main`. Overlapping runs queue per environment (`concurrency`), and a
  run whose commit is no longer the tip of `main` skips the deploy when a newer backend commit
  exists (that run deploys). The instance also refuses a commit older than the one running
  (exit 15) unless dispatched with `allow_older`.
- **Manual:** `gh workflow run deploy-django-ec2.yml --ref main -f environment=dev -f action=deploy`.
  Dispatch builds (or reuses) the image of the current `main`.
- **Re-running** a run is safe: the tag is immutable, the image is reused, and redeploying the
  running digest re-renders configuration and checks health.
- **Configuration change only** (an SSM parameter): redeploy the running commit (re-run its
  deploy job, or dispatch).
- **Destructive migrations** (remove/rename a field or model, raw SQL) are refused (exit 45).
  Ship the code that stops using the column first, then the migration, dispatched with
  `allow_destructive_migrations=true` after reading the plan in the failed run's output.

### 6.1 Asset data steps for the next release (2026-12-12, DEPLOY-CHECKLIST-ASSETS)

These are data checks and fixes that the asset PRs merged on 2026-12-12 leave for a database seeded before them. No release is authorised yet, and nothing here has been run against any database.

**Running anything in this section:**
- **Checks are read-only.** They are a Django Admin view, or `python manage.py shell -c "..."` with a query that only reads. Even so, running one on a deployed database needs the owner's authorisation, like any operator access.
- **No bootstrap task.** The bootstrap document (5.9) has no task for these checks. Each one is a manual step, or a later ticket adds a read-only task.
- **Remediations change data.** Each one is **owner authorisation required, at an owner-selected deploy window**, following the pattern of the D14 bridge back-fill ([NAVIGATION_DESTINATION_MATRIX](../NAVIGATION_DESTINATION_MATRIX.md) D14):
  - a dry run or read-only report first;
  - the change, recorded with date and scope on the Trello card;
  - nothing run by a deploy.
- **Only affected databases.** A database that never ran the seed or import a step names is not affected, so skip that step.

| # | Source | Affects | Symptom |
|---|---|---|---|
| A1 | #372 ASSET-SOT-01, merge commit `6588e06d` | every database | Migration `catalog.0011_content_asset_provenance` is pending |
| A2 | #374 Crocodile Creek registry, merge commit `4630a27e` | databases that ran `seed_crocodile_creek` before `4630a27e` | The `tr2-creek` pack import refuses `tr2-doubloon` with `asset_kind_conflict` |
| A3 | #374, the reverse order | databases that imported the `tr2-creek` packs before `4630a27e` | `publish_crocodile_creek` refuses: `tr2-bouncing-coconut` is a `collectible`, placed as SCENERY |
| A4 | #383 Firepeak registry (**still open**; applies only once it merges) | databases that ran `seed_firepeak_heart` before `seed_firepeak` | `firepeak-volcano-main` and `firepeak-crystal-pedestal` carry the Heart's `firepeak-heart` tag and description |
| A5 | #307 ASSET-LIC-01, merge commit `f9dd26c8` | databases with a published `npc-pip-pirate` version | No new version of it can be published, and NPC releases leave out the pirate variant. Any version published earlier is still there |
| A6 | #350 ASSET-LIC-02, merge commit `48495717` | every database | No data change. The licence gate is report-only: unlicensed models and audio now warn on upload |
| A7 | #396 North Pole collision defaults (**still open**; applies only once it merges) | databases where `seed_north_pole` runs again after staff deleted a seeded default collision profile | The re-seed silently recreates the deleted default profile |
| A8 | OD-7 release evidence, #414 ASSET-LIC-05, merge commit `468d7742`; #444 ASSET-LIC-12, merge commit `debb8bba` | every release | **The release-approval step**: a deterministic, read-only report of assets without archived licence evidence, recorded in the release notes. Report only; nothing blocks |
| A9 | #413 ASSET-LIC-04, merge commit `0fc9950b` | databases where `seed_npc_orion` ran before it | Orion's NPC variant still uses `npc-professor-ticktock` (licence audit C1). Owner-run procedure, A9.1 to A9.4 (OD-23). **Run A9 before, or in the same window as, the first site build that contains #419** (which deletes the file): otherwise Orion draws the missing-model placeholder |
| A10 | #412 ASSET-LIC-03, merge commit `5bd5fe65` | databases with a published `feather` version | That version stays published; quarantine only stops new publishes |
| A11 | #413 ASSET-LIC-04, merge commit `0fc9950b`; removal by #419 ASSET-LIC-09, merge commit `0dcc4d5b` (OD-22) | site builds from before #419 | No scene loads the two Quaternius models, but their files stay in `react/public/models/`, so the site still serves them by URL. #419 removes them |

**A1. Migration `catalog.0011` (additive).**
- **What it is.** It adds three blank `CharField`s to `ContentAsset`: `licence`, `attribution` and `manifest_version`. It is expand-only, with no data change and nothing destructive. The deploy applies it like any other migration, and a prod release takes the pre-release snapshot (9.1).
- **Check (read-only; the `ssm-run` form is operator access and needs the owner's authorisation).** The deploy output, or `scripts/aws/ssm-run.sh <env> bootstrap check`, lists it as pending before the release and applied after.
- **Then.** The values arrive through the next `load-content` (5.9). The export is schema 5, which needs this release's backend: release the backend first (deployment design section 3), and an older backend refuses schema 5. `ContentAsset` rows are export-owned, so the import fills the seven declared provenance values.
- **Remediation.** None beyond the normal release and `load-content`. Running `load-content` on a deployed database is a step the owner authorises. A rollback does not reverse the migration (section 8); the three columns are harmless to older code.

**A2. Doubloon import refusal.**
- **Check (read-only):**

  ```bash
  python manage.py shell -c "from apps.catalog.models import ContentAsset as A; print(list(A.objects.filter(asset_id__in=['tr2-doubloon','tr2-pattern-pad','tr2-coconut-bell','tr2-bouncing-coconut','tr2-nest-gem','tr2-ravine-rock']).values_list('asset_id','kind','default_version_id')))"
  ```

  The database is affected if `tr2-doubloon` has a kind other than `collectible`.
- **Dry-run check.** `import_treasure_rush_environment --source <dir> --category tr2-creek --dry-run` writes nothing and lists `asset_kind_conflict` under unresolved.
- **Remediation. Owner step, at an owner-authorised window.** In Django Admin, set `tr2-doubloon`'s kind to `collectible`, then run the pack import. The import keeps an existing definition whose kind matches.

  The other five pack models only keep a stale "Not delivered yet" description, because their kind (`prop`) already matches. Editing those descriptions is optional.
- **Alternative. Owner step, at an owner-authorised window.** A re-seed on a database where these rows can be recreated. This is never done on a database with published versions or placements.

**A3. Bouncing Coconut kind (pack imported before `4630a27e`).**
- **Check.** The same query as A2. The database is affected if `tr2-bouncing-coconut` has kind `collectible`.
- **Remediation. Owner step, at an owner-authorised window.** In Django Admin, set its kind to `prop`, then publish the creek again. The owner should also confirm that `prop` is the intended kind; this was raised in the #374 review.

**A4. Heart-tagged Firepeak rows (once #383 merges).**
- **Check (read-only):**

  ```bash
  python manage.py shell -c "from apps.catalog.models import ContentAsset as A; print(list(A.objects.filter(asset_id__in=['firepeak-volcano-main','firepeak-crystal-pedestal']).values_list('asset_id','tags','description')))"
  ```

  The database is affected if the tags include `firepeak-heart`, or the description begins "Heart of Firepeak model".
- **Remediation. Owner step, at an owner-authorised window.** In Django Admin, set the tags to `["firepeak"]` and the description to Firepeak's own text (`firepeak_seed.asset_rows()`). The kinds already match, so nothing else changes.

**A5. Quarantined pirate model.**
- **Check (read-only).** `python manage.py asset_licence_audit --status PUBLISHED`. A `quarantined` row for `npc-pip-pirate` means a published version exists.
- **Remediation.** This is an owner decision under D-LIC-2: keep the version unused, or retire it in Django Admin. Nothing is deleted. The quarantine already stops new publishes and keeps the variant out of NPC releases.

**A6. Licence gate (report-only).**
- **Check (read-only).** `python manage.py asset_licence_audit --status PUBLISHED --in-use-only` lists published, in-use models and audio without a verified, permitted licence.
- **Remediation.** None is required for the release. Back-filling licences is the separate, owner-authorised LAI-ENV-02b runbook (`docs/status/2026-12-05-lai-env-02b-licence-back-fill-runbook.md`).

**A7. A deleted North Pole default collision profile comes back on re-seed (once #396 merges).**
- **What happens.** `seed_north_pole` creates the default `CollisionProfile` (`version` empty) for each of the 30 bounds-sized blocking specs, but only where the asset has no default. A default that staff deleted on purpose, for example to fall back to the client's built-in collision, is recreated the next time the seed runs, with no warning. A default that staff edited is kept.
- **Seeds never run in a deploy** (5.9). So this is a risk only when an operator re-runs the seed, and it belongs in the plan for any re-seed.
- **Check (read-only, before and after any re-seed).** It lists the North Pole assets that have no default profile. Compare the list with the specs the seed creates (`north_pole_assets.collision_profile_defaults`):

  ```bash
  python manage.py shell -c "from django.db.models import Exists, OuterRef; from apps.assets.models import CollisionProfile as P; from apps.catalog.models import ContentAsset as A; print(sorted(A.objects.filter(tags__contains=['north-pole-village']).exclude(Exists(P.objects.filter(asset=OuterRef('pk'), version__isnull=True))).values_list('asset_id', flat=True)))"
  ```

  An id that appears before the re-seed and is gone after it had its deleted default recreated.
- **Remediation.** Before an authorised re-seed, record which defaults staff deleted on purpose (the check above). Afterwards, delete the recreated ones again in Django Admin, at the same owner-authorised window. Don't re-seed a database whose staff-deleted defaults are not recorded.

**A8. OD-7 release evidence: the release-approval step (#414 merged `468d7742`, #444 merged `debb8bba`).**
- **What it is.** OD-7 (owner answer to D20, 2026-12-12) makes archived licence evidence mandatory before release: source URL, asset name and creator, archived evidence, date obtained and a licence id. #414 reports a gap as `no_archived_evidence`. This check is **the step the release approval records**. It is report only: **no CI job, deploy or release blocks on it**. Making it block is outside OD-19's scope and needs a separate owner decision.
- **Run it (read-only)**, naming the release date with `--as-of` so the run can be repeated:
  - in the repository, at the release commit: `python manage.py asset_licence_audit --declared --release-evidence --as-of <release date> --json > od7-<release date>.json` (reads no database);
  - on the release's database, with owner authorisation like any operator access: `python manage.py asset_licence_audit --status PUBLISHED --in-use-only --release-evidence --as-of <release date> --json`.
- **Deterministic.** Rows come in declaration order (`--declared`) or creation order (database). The only input that is not code or data is `--as-of`, the date a future `obtainedOn` is judged against, and it is printed (`summary.asOf`). So the same commit, data and `--as-of` give byte-identical output: a reviewer can re-run it and compare. #414's `test_release_evidence.py` pins this.
- **Record in the release notes:** the commit, the `--as-of` date, the SHA-256 of the JSON file, `summary.flagged` and `summary.no_archived_evidence`, and the owner's decision on each row listed.
- **Read the result.** `flagged` rows are licence findings (for example `quarantined`): never release them. Each `no_archived_evidence` row is an OD-7 release blocker, with the missing items named. **On 2026-12-14, at `main` `6ad10413` (`--as-of 2026-12-14`):** 64 declared, `flagged` 12 and `no_archived_evidence` 12. These are the same 12 rows, all `quarantined` (`feather`, `npc-pip-pirate` and the ten Quaternius nature models), so no releasable asset lacks evidence. The JSON's SHA-256 starts `de235847`. Earlier, on 2026-12-13, at `main` `66d91987` with #414: all 64 declared entries are listed. For 52 of them the evidence is now archived (#416, #420, #421, `docs/assets/licence-evidence/`), but the packs do not yet record `obtainedOn` and `licenceEvidenceArchive`, so the check cannot see it. The other 12 are quarantined: `feather`, `npc-pip-pirate` and, with #417, the ten Quaternius nature models. Bundled files in `react/public/models/` and the fonts are not asset versions: the evidence README's hash tables and `test_pack_licence_evidence.py` cover them.
- **Remediation.** A reviewed change records `obtained_on` and `licence_evidence_archive` for the pack, or the asset is replaced or withheld. Whether to release with blockers open is the owner's decision; record it in the release notes.

**A9. Orion's model in a seeded database. Owner step: a documented procedure (OD-23).**

#413 merged on 2026-12-12 (merge `0fc9950b`). Owner decision OD-23 (2026-12-13): Orion's model is
corrected **by hand in Django Admin**, at a deployment window the owner authorises separately,
following this procedure. Nothing here runs in a deploy, and nothing here has been run against any
database.

- **What happens.** `seed_npc_orion` is create-only. So a database seeded before #413 keeps
  Professor Orion's variant (`stand-in`) on `npc-professor-ticktock`, a Quaternius model with no
  verifiable licence (licence audit C1). The client's castle manifest already draws `npc-pip`;
  the NPC release still names the old model until staff change it.
- **Who.** An operator with Django Admin rights to change NPC model variants and to publish NPC
  releases, with the owner (or the owner's delegate) present to approve the publish.
- **Time.** About 15 minutes. No downtime: the active NPC release serves children throughout, and
  the new release replaces it in one transaction.

**A9.1 Pre-checks (read-only; stop if any fails).**
1. **The window is authorised.** The owner's authorisation names this environment and the date.
   Record it on the Trello card. **Ordering:** the window is before, or the same as, the first
   site build that contains #419 (ASSET-LIC-09, which deletes `npc-professor-ticktock.gltf`). If
   that build is already live, Orion currently draws the missing-model placeholder: run A9 now,
   and note in the release record that A9.4's rollback no longer applies (see A9.4).
2. **The database is affected.** Read Orion's variants:

   ```bash
   python manage.py shell -c "from apps.npcs.models import NpcModelVariant as V; print(list(V.objects.filter(character__definition__npc_id='professor-orion').values_list('pk','variant_key','model_asset__asset_id','pinned_version_id','animation_map','is_default')))"
   ```

   - One row, `stand-in`, on `npc-professor-ticktock`: affected, so continue. Record the whole row:
     it is the rollback record.
   - On `npc-pip` already: not affected. Stop; the step is done.
   - No row, or another model: stop and report. Do not improvise.
   - A `pinned_version_id` that is not empty: stop and report. A pinned version belongs to the old
     asset and would fail validation once the model changes.
3. **The new model is there and has the clips.** `npc-pip` must exist as a character asset with
   `Idle` and `Wave`, the two clips Orion's animation map uses:

   ```bash
   python manage.py shell -c "from apps.catalog.models import ContentAsset as A; print(list(A.objects.filter(asset_id='npc-pip').values_list('asset_id','kind','bundled_path','clips','status')))"
   ```

   Expected: one row, kind `character`, a bundled path, `clips` including `Idle` and `Wave`, status
   `ACTIVE`. Otherwise stop: the content import (`load_content`) has not run for this release.
4. **The active NPC release is recorded.** Note its number, the rollback target:

   ```bash
   python manage.py shell -c "from apps.npcs.publishing import active_release as a; r=a(); print(r and (r.number, r.status, r.content_hash[:12]))"
   ```

5. **Nothing else is waiting to publish.** In Admin, NPC releases, run **Validate** (`/admin/npcs/npcrelease/validate/`).
   It must report no problems, and "unchanged" against the active release. If other staff edits
   are pending, stop: a publish would ship them too. Agree them with their author first, or wait.
6. **A backup exists.** The environment's RDS automated backups are on (7 days in dev, 14 in
   prod; see the stack summary at the top) and the latest restore point is within the last 24
   hours. Record it. It is a safety net only, not the rollback (A9.4).

**A9.2 Admin steps (the change).**
1. Admin, NPC model variants. Search `professor-orion` and open the `stand-in` variant.
2. Set **Model asset** to `npc-pip`. Leave everything else alone: animation map (`idle` Idle,
   `wave` Wave), scale, offsets, availability, default flag and portrait. Leave **Pinned
   version** empty. Save. The variant page's clip list and animation inspection should show `Idle`
   and `Wave` with no warning.
3. Admin, NPC releases, **Validate**. Expect no problems, and a single change: Orion's model.
4. **Publish**, with the note "A9 / OD-23: Orion model to npc-pip (licence audit C1)". The owner
   approves before the click.

**A9.3 Post-checks.**
1. The variant reads `npc-pip` (the check in A9.1 step 2).
2. The new release is active, one number above the recorded one, and names `npc-pip` for Orion:

   ```bash
   python manage.py shell -c "from apps.npcs.publishing import active_release as a; r=a(); print(r.number, r.validation_report, [v['model'] for v in r.snapshot['characters']['professor-orion']['variants']])"
   ```

   Expected: the new number, a report with `'problems': []`, and `[{'assetId': 'npc-pip', 'version': None}]`.
3. Smoke test in a browser: Storykeeper Castle shows Orion, who idles and waves, and his Place
   route works. The other castle NPCs are unchanged.
4. Record on the Trello card: the date, the environment, the old and new release numbers, the
   backup identifier, and who approved.

**A9.4 Rollback** (if a post-check fails, or the owner asks).

**Only while the site still serves `npc-professor-ticktock.gltf`,** that is, before a site build
containing #419 is live. After that build, rolling back restores a release that names a file the
site no longer serves: Orion would draw the missing-model placeholder. Then do not roll back; fix
forward (keep or correct the `npc-pip` release) and report to the owner.

1. Admin, NPC releases. Open the release recorded in A9.1 step 4 and choose **Roll back**. It
   becomes active again in one transaction; children are served it at once.
   - Rollback refuses a release that names a quarantined asset. `npc-professor-ticktock` is not
     on `licences.QUARANTINED` (bundled files are not library versions), so rollback works today.
     If it is ever quarantined, the rollback is refused by design: leave the new release active and
     report.
2. Put the variant back the way A9.1 step 2 recorded it: Model asset `npc-professor-ticktock`.
   Otherwise the next publish would ship `npc-pip` again without anyone deciding it.
3. Re-run the A9.1 step 2 query and record the rollback on the Trello card.
4. Rolling back brings back a model with no verifiable licence (C1). That needs the owner's
   decision, recorded in the release notes.
- **Not a rollback:** a database restore. A9 changes one variant row and adds one release; restoring
  the backup would also undo every child's progress since it was taken.

**A10. A feather published before its quarantine (#412, merged `5bd5fe65`).**
- **Check (read-only).** `python manage.py asset_licence_audit --status PUBLISHED`. A `quarantined` row for `feather` means a published version exists (the ledger says none was ever published).
- **Remediation.** As A5: the owner decides whether to keep the version unused or retire it in Django Admin. Nothing is deleted. Pirate's Leap draws its procedural feather whenever the model is not delivered.

**A11. The Quaternius files were served until #419 (merged `0dcc4d5b`; #413 merged `0fc9950b`).**
- **What it is.** #413 stops every scene using `npc-harbor-master` and `npc-professor-ticktock` (licence audit C1). It keeps their files and manifest entries so the change is reversible, so `react/public/models/npc-harbor-master.gltf` and `npc-professor-ticktock.gltf` are still in the site build and served at their URLs. Licence-wise that is still distribution.
- **Check (read-only, in the repository):** `ls react/public/models/npc-harbor-master.gltf react/public/models/npc-professor-ticktock.gltf`. If either is present, the next site build ships it.
- **Owner decision before the release:**
  - archive CC0 evidence under OD-7 (from before 2026-08-28) and keep them; or
  - take them out of the bundle in a reviewed change. That is a removal: it needs the owner's approval, and `cloneAsset.test.ts` and `characterImports.test.ts` must move to another skinned fixture in the same change.
- **Decided: OD-22 (2026-12-12) chose removal.** #419 (ASSET-LIC-09, merged `0dcc4d5b`) deletes both files and moves the rig tests to an original 17-joint test fixture. Once #419 is in the site build, the check above finds neither file. Run A9 before, or in the same window as, that build.
- Record the decision in the release notes. Nothing in a deploy changes this.

**No data steps.** The other asset PRs merged that day are code- or test-only:
- #300: navigation metadata validator, read-only;
- #351 and #355: loader release and the placeholder, client;
- #356: tests;
- #361: parity tests;
- #364: upload warnings only;
- #366: scene preload, client.

Record each step that runs in the release notes, under Database Migrations, or Assets and Content Published ([templates/release-notes.md](../engineering/templates/release-notes.md)).

## 7. Status and logs

```bash
scripts/aws/ssm-run.sh dev status                 # release record, history, containers, health, disk, memory
scripts/aws/view-logs.sh dev app --since 30m      # Django (/lai/dev/django)
scripts/aws/view-logs.sh dev deploy --since 1d    # deploy.log from the instance (/lai/dev/deploy)
scripts/aws/view-logs.sh dev ssm --since 1d       # full SSM command output (/lai/dev/ssm)
scripts/aws/view-logs.sh dev proxy                # nginx errors (critical only)
aws ssm get-parameter-history --name /lai/dev/deploy/last-release --query 'Parameters[].Value'
```

On the instance (Session Manager: `aws ssm start-session --target <instance id>`):
`sudo /opt/lai/current/scripts/aws/status.sh`, `sudo /opt/lai/current/scripts/aws/view-logs.sh --local deploy`.
GitHub keeps the run history per environment (Deployments), each run's step summary and the
`release-manifest-<sha>` artifact (90 days).

**Release record** (`/opt/lai/state/releases.jsonl`, one JSON object per event, mirrored to
`/lai/<env>/deploy/last-release`): `event` (deploy, rollback), `status` (healthy, failed,
rollback_failed), `git_sha`, `image`, `image_digest`, `commit_epoch`, `run_url`, `started_at`,
`finished_at`, `health`, `failed_stage`, `exit_code`, `previous_git_sha`,
`previous_image_digest`, `migrations_applied`, `migrations_not_reversed`,
`manual_db_review_required`, `trigger` (automatic, manual).

## 8. Rollback

- **Automatic:** a release that fails its health check is rolled back to the previous healthy
  release by the same SSM command (exit 60; the job is still red, so you notice).
- **Manual:**
  ```bash
  gh workflow run deploy-django-ec2.yml --ref main -f environment=dev -f action=rollback
  gh workflow run deploy-django-ec2.yml --ref main -f environment=prod -f action=rollback -f rollback_to=<full sha>
  # or from a workstation:
  scripts/aws/ssm-run.sh dev rollback [--to <full sha>]
  ```
  The target must have been healthy on this instance and still have its bundle (the newest five
  are kept). It reuses that release's own compose file and image.
- **Migrations are never reversed.** If releases after the target applied migrations, the output
  says `MANUAL DATABASE REVIEW REQUIRED` and lists them, and the record sets
  `manual_db_review_required`. Additive migrations (new tables, nullable columns) are normally
  harmless to older code. Otherwise choose: roll forward with a fix, or restore the database (9.2)
  to the pre-migration snapshot and accept the data written since.
- A failed **migration** (exit 50) never started the new release; the old one keeps running.
  Each migration is atomic on PostgreSQL, but earlier ones in the same release may be applied:
  check with `scripts/aws/ssm-run.sh dev bootstrap check`.

## 9. Database

### 9.1 Persistence and backups

- RDS is outside the instance and Compose; no release, rollback or instance replacement touches
  it. Deletion protection is on; deleting the stack leaves a final snapshot.
- Automated backups: 7 days (dev), 14 days (prod), window 10:00-10:30 UTC, point-in-time restore.
- Prod: a manual snapshot `lai-prod-pre-<sha12>-<time>` before every release with pending
  migrations (kept until you delete it).
- Dev container mode: PostgreSQL data on a separate encrypted EBS volume (snapshot on stack
  delete). Releases never run `compose down -v`, and the data is a bind mount, not a volume.
  Replacing the instance in this mode needs the volume detached first: use RDS for anything you
  cannot lose.

### 9.2 Restore

```bash
aws rds describe-db-snapshots --db-instance-identifier lai-django-prod --query 'DBSnapshots[].DBSnapshotIdentifier'
aws rds restore-db-instance-from-db-snapshot --db-instance-identifier lai-django-prod-restore \
  --db-snapshot-identifier <snapshot> --db-subnet-group-name <stack's subnet group> \
  --vpc-security-group-ids <DatabaseSecurityGroup id> --no-publicly-accessible
# or point in time:
aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier lai-django-prod \
  --target-db-instance-identifier lai-django-prod-restore --restore-time 2026-11-01T10:00:00Z ...
```

Then point the secret's `host` at the restored instance (Secrets Manager, `lai/prod/django/database`)
and redeploy the running commit, or swap identifiers in a maintenance window. Restoring is a
manual, owner-approved operation; the pipeline never restores.

## 10. Safety summary

| Risk | Protection |
|---|---|
| Concurrent releases | GitHub `concurrency` per environment; `flock` on the instance (exit 70) |
| Out-of-order releases | Superseded-run skip; commit-time ordering check on the instance (exit 15) |
| Partial release | Configuration, preflight and migrations run before the running release is touched; unhealthy start rolls back |
| Missing secrets | `render-env.sh` refuses missing or unsafe settings (exit 30) before anything starts |
| Failed pulls | exit 20; nothing changed |
| Invalid Docker config | `docker compose config` and `check --deploy` preflight (exit 40) |
| Failed migrations | exit 50; old release keeps running; flagged for review |
| Failed health checks | automatic rollback (exit 60), or 61/62 with the reason |
| Development image to prod | only `lai/django` digests; `release-channel=release` and revision labels must match |
| Data loss | RDS deletion protection, backups, pre-migration snapshots; no `down -v`; bind-mounted dev data; assets in S3 |
| Arbitrary commands | SSM documents with patterns; the deploy role cannot run `AWS-RunShellScript`, bootstrap or setup |
| Credential leaks | OIDC only; instance role; secrets never printed; 0600 env file; no secret in the image |

## 11. Monitoring

CloudWatch log groups (retained on stack delete): `/lai/<env>/django` (30 / 90 days),
`/lai/<env>/proxy` (30), `/lai/<env>/deploy` and `/lai/<env>/ssm` (365),
`/aws/rds/instance/lai-django-<env>/postgresql` (30). Metrics: the CloudWatch agent publishes
`mem_used_percent` and `disk_used_percent` to `LearningAdventureIsland/EC2`.

Alarms (to SNS `lai-django-alarms-<env>`; OK notifications too): `not-ready` (no healthy target for
3 minutes: database down or pending migrations), `target5xx` (10 or more 5xx in 5 minutes),
`memory-high` (90%), `disk-high` (85%), `system-status-failed` (also triggers EC2 auto-recovery),
`database-storage-low` (under 2 GB). `not-ready` is in alarm until the first release.

## 12. Cost (estimate, us-west-1 on-demand, one environment; check the AWS pricing calculator)

EC2 `t3.medium` about $36; EBS 30 GB about $3; ALB about $20 to $25; RDS `db.t4g.micro` single-AZ
with 20 GB about $15 to $20 (Multi-AZ about doubles it); WAF about $6 to $8; public IPv4 (instance
and ALB) about $11; CloudWatch, Secrets Manager, ECR a few dollars. **About $90 to $110 a month**.
`t3.small` saves about $18. The dev container database mode saves the RDS line.

## 13. Exit codes (instance) and what the workflow reports

| Code | Meaning | Workflow |
|---|---|---|
| 0 | healthy | success |
| 10, 11, 12 | invalid request, wrong repository, image labels or bundle rejected | application failure |
| 15 | older than the running release | application failure |
| 20 | pull failed | application failure |
| 30 | runtime configuration incomplete or unsafe | application failure |
| 40, 45, 48 | preflight failed, destructive migrations refused, snapshot failed | application failure |
| 50 | migration failed (old release running; review the database) | application failure |
| 60, 61, 62 | unhealthy: rolled back / nothing to roll back to / rollback failed | application failure |
| 63 | nothing to roll back to (rollback action) | application failure |
| 70 | lock held by another release | application failure |
| SSM status other than Success/Failed, or no exit code | | **SSM transport failure** (instance offline, undeliverable, timed out) |

## 14. Troubleshooting

| Symptom | Look at |
|---|---|
| `SSM TRANSPORT FAILURE: instance ... is not online` | The instance is stopped, or the SSM agent cannot reach SSM (security group egress 443, instance role) |
| Exit 30 `missing runtime settings: DJANGO_SECRET_KEY` | Step 5.5 |
| Exit 30 `the RDS CA bundle is missing` | `scripts/aws/ssm-run.sh <env> setup` |
| Exit 20 | ECR permissions or the digest; `aws ecr describe-images --repository-name lai/django` |
| Instance healthy, public check fails | DNS, the certificate, or the target group (EC2 console, Target groups, Health) |
| `not-ready` alarm | `scripts/aws/ssm-run.sh <env> status`; database reachability; a release that skipped migrations |
| Django 400 for every request | `DJANGO_ALLOWED_HOSTS` does not match the host used |
| Admin login 403 CSRF | `DJANGO_CSRF_TRUSTED_ORIGINS` must be `https://<exact host>` |
| 429 or 403 on the admin login | the WAF rate rule (100 POSTs in 5 minutes per IP) |

## 15. Verification on 2026-10-30 (repository only)

Done locally: 9 readiness probe tests and the database TLS option tests; 63 release script
tests against fake docker, aws and curl (deploy, ordering, labels, configuration, migrations,
snapshot, rollback, pruning, lock, bootstrap, ssm-run classification); 2 entry point tests;
32 CDK template tests and synthesis of all three stacks for dev and prod; the full pytest suite
with PostgreSQL; ShellCheck; actionlint;
`docker compose config` for both profiles; `nginx -t`; a real image build; and an end-to-end
run of the production compose stack (nginx, gunicorn, PostgreSQL) with the log driver swapped
for the local one, which found and fixed two bugs (the entry point ignored one-off commands; the
health checks were rejected by `ALLOWED_HOSTS`).

Not verified, because nothing is provisioned: CloudFormation deployment, OIDC role assumption,
ECR push from GitHub, SSM delivery, the awslogs driver and CloudWatch agent on a real instance,
RDS TLS, the ALB and WAF, and the GitHub workflow running on GitHub.

## 16. Known limits and follow-ups

- Django connects to RDS as the master user; a least-privilege application role is a follow-up.
- Rollback is limited to releases whose bundle is still on the instance (five); older ones need a
  deploy with `allow_older`.
- One instance and one AZ for the application; RDS Multi-AZ is a flag. ECS Fargate (LAI-1007)
  remains the production candidate.
- OS patching: enable SSM Patch Manager (or `dnf upgrade` through the setup document) on a
  schedule; nothing patches automatically today.
- The ECR scan result is reported in the build summary but does not block a release.
