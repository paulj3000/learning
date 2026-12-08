# AWS dev infrastructure acceptance (LAI-1002/1004)

Trello: [LAI-1002/1004](https://trello.com/c/NIbMspLz). Reconciled against `main` at `21569647`
on 2026-12-05 (LAI-15). The earlier version of this file (2026-11-10, PR #13, `b42dd5d0`) was the
checklist for the Docker `LaiDjangoEc2-dev` design. ADR-055 replaced that design for dev with the
native environment, so this version maps the card's checks onto the native stacks.

**Status: ready for the owner to run. Not accepted.** Nothing has been deployed according to the
repository (`dev-native-environment.md`, status line). Agents cannot reach AWS; every step in
sections 3 and 4 is an owner action and needs explicit owner approval. Nothing in this file is
current AWS evidence. The last account record (2026-11-01) showed no `Lai*` stacks.

## 1. What the card asks for, and where each check lives now

| Card item | Native dev check | Who runs it |
|---|---|---|
| CDK synth | `npm run infra:synth` writes the six dev templates; `deploy-debug.sh --plan` also runs it (step 8) and validates each template (step 10) | Owner, or an agent at authorized merge readiness (no AWS needed) |
| Dev stacks | `scripts/aws/deploy-debug.sh --status`: every stack in section 2 is `CREATE_COMPLETE` or `UPDATE_COMPLETE` | Owner |
| EC2 | `t4g.small`, arm64, Amazon Linux 2023, Elastic IP, no SSH port (README checklist); `manage-dev.sh status` shows it running and ready | Owner |
| RDS | `lai-dev`: PostgreSQL 16, `db.t4g.micro`, Single-AZ, encrypted, not publicly accessible. `install-debug.sh` step 11 checks `PubliclyAccessible=false`; the rest is read by hand (section 4, R1) | Owner |
| SSM | Names under `/lai/dev/django` (section 4, R2). Values are never decrypted | Owner |
| Asset and child-photo buckets | `install-debug.sh` step 11: anonymous GET on the web, asset and child photo buckets returns 403. By hand: `LAI_ASSET_BUCKET` and `LAI_CHILD_PHOTOS_BUCKET` name **two different buckets** (ADR-042) | Owner |
| Django connectivity | `install-debug.sh` step 11: CloudFront 200, SPA route, `/api/v1/health/ready/` through the site 200 (Django reached RDS, no pending migration) | Owner |
| Cognito and progress connectivity | A test parent signs in, creates a child profile and plays an adventure (README checklist); optionally the signed-in requests in section 4, R4 | Owner |

The full native checklist (power schedule, Lambda jobs, rollback, certificate, cost) is the root
`README.md`, "Acceptance checklist (owner, against the live deployment)". This card's acceptance
is the subset above; the remaining README items belong to the native environment's own
acceptance and to LAI-LAMBDA-011, and are not repeated here.

## 2. The dev stacks (ADR-055)

In deploy order, as created by `scripts/aws/deploy-debug.sh` and synthesized by `infra/bin/app.ts`
with `LAI_ENV=dev`:

1. `LaiDevArtifacts-dev` (us-west-1)
2. `LaiAssetStorage-dev` (us-west-1)
3. `LaiChildPhotos-dev` (us-west-1)
4. `LaiDevPlatform-dev` (us-west-1)
5. `LaiAiGuardrail-dev` (the Bedrock Region, default us-west-1)
6. `LaiFrontend-dev` (us-east-1)

`LaiDjangoEc2-dev` and `LaiDjangoRelease` are no longer part of dev. `deploy-debug.sh` refuses to
run while a legacy `LaiDjangoEc2-dev` exists unless `LAI_ALLOW_LEGACY_DEV_STACK=true`.

## 3. Owner steps (each changes AWS or GitHub; explicit approval needed)

These are the root `README.md`, "Complete first-time deployment", in order. Listed here only so the
evidence in section 5 can name them.

| # | Step | Changes AWS? |
|---|---|---|
| O1 | Fill `scripts/aws/dev.env` from `dev.env.example` (account id, host names, Cognito pool and client ids, admin CIDR, alarm e-mail, budget) | No |
| O2 | `scripts/aws/deploy-debug.sh --plan` and review every change set | Creates change sets only |
| O3 | `scripts/aws/deploy-debug.sh --execute` (first run: `--only LaiDevArtifacts-dev`, `--plan` again, then `--execute`) | **Yes, starts spending** |
| O4 | DNS records and frontend ACM validation, unless a Route 53 zone is configured | Yes |
| O5 | `scripts/aws/install-debug.sh` (secret key, GitHub environments, first release, bootstrap, Lambda, site, acceptance checks). `--enable-ai` and `--enable-speech` start paid use and are separate decisions | **Yes** |
| O6 | Run `install-debug.sh` a second time: it must change nothing | Reads, no change expected |

## 4. Acceptance reads (owner, read-only)

`scripts/aws/verify-dev.sh` does **not** apply to the native environment: it checks the
`LaiDjangoEc2-<env>` stack, the ALB and the Docker host, and stops with a FAIL when that stack is
missing. It remains the read-only check for the ADR-037 design (now prod only). A native
equivalent would live in `scripts/aws/`, outside this ticket's allowed paths (section 6).

Until then, the native reads are `deploy-debug.sh --status`, `manage-dev.sh status`,
`manage-dev.sh cert-check`, the step 11 output of `install-debug.sh`, and these four by hand. None
of them writes anything.

| # | Read | Pass means |
|---|---|---|
| R1 | `aws rds describe-db-instances --db-instance-identifier lai-dev --region us-west-1 --query 'DBInstances[0].[Engine,EngineVersion,DBInstanceClass,MultiAZ,StorageEncrypted,PubliclyAccessible,DeletionProtection]'` | `postgres`, `16.x`, `db.t4g.micro`, `false`, `true`, `false`, and deletion protection matching `LAI_DB_DELETION_PROTECTION` in `dev.env` |
| R2 | `aws ssm get-parameters-by-path --path /lai/dev/django --region us-west-1 --query 'Parameters[].Name'` (never `--with-decryption`) | Every name in the list below is present |
| R3 | Compare the values of `/lai/dev/django/LAI_ASSET_BUCKET` and `/lai/dev/django/LAI_CHILD_PHOTOS_BUCKET` (both are plain strings) | Two different buckets |
| R4 | Optional, signed in as a test parent (access token, never pasted into the evidence): `POST /api/v1/me/`, `GET /api/v1/children/`, `GET /api/v1/children/<id>/home/` through `https://<site>/` | 200 or 201, 200, 200: Django verified the Cognito token and read progress from RDS |

Names R2 expects. Written by `LaiDevPlatform-dev`:

- `DJANGO_ALLOWED_HOSTS`
- `DJANGO_CSRF_TRUSTED_ORIGINS`
- `COGNITO_REGION`
- `COGNITO_USER_POOL_ID`
- `COGNITO_ALLOWED_CLIENT_IDS`
- `LAI_ASSET_STORAGE`
- `LAI_ASSET_BUCKET`
- `LAI_ASSET_REGION`
- `LAI_CHILD_PHOTO_STORAGE`
- `LAI_CHILD_PHOTOS_BUCKET`
- `LAI_CHILD_PHOTOS_REGION`
- `LAI_SPEECH_STORAGE`
- `LAI_SPEECH_BUCKET`
- `LAI_JOBS_BACKEND`
- `LAI_JOBS_AI_QUEUE_URL`
- `LAI_JOBS_MEDIA_QUEUE_URL`
- `LAI_JOBS_RESULTS_QUEUE_URL`
- `LAI_JOBS_RESULTS_BUCKET`
- `LAI_STUDIO_RUN_MODE`

Written by `install-debug.sh` step 3: `DJANGO_SECRET_KEY` (SecureString) and `WEB_CONCURRENCY`.
The queue URL of a native processing worker exists only when that worker is enabled, and the
`LAI_AI_*` and `LAI_SPEECH_*` settings only after `--enable-ai` or `--enable-speech`. Their absence
is expected and is not a failure.

**The card is accepted when** the six stacks are complete, `install-debug.sh` step 11 passes with
no failed check, R1 to R3 pass, and the browser sign-in, child creation and one adventure
work against dev. R4 is optional supporting evidence. Owner acceptance is the owner's decision; an
agent records and judges the pasted output against this table and never marks the card accepted.

## 5. Evidence (owner pastes, an agent judges)

Paste outputs with secrets and tokens removed. Do not paste child names or any child free text.

| Date (UTC) | Who ran it | Step or read | Commit on dev | Result | Judged by |
|---|---|---|---|---|---|
| | | | | | |

Full outputs, newest first:

## 6. Open items and blockers

| Item | Gate |
|---|---|
| Provisioning (O2 to O6) and every read in section 4 | Owner approval; live AWS and spending |
| A read-only native verifier (`verify-dev.sh` for `LaiDevPlatform-dev`: stacks, EC2 and IMDSv2, SSM agent, RDS, SSM names, bucket separation, Cognito JWKS, signed-in progress) | Needs `scripts/aws/` and its test, outside LAI-15's allowed paths; separate authorization |
| ~~Dev and prod both target `lai.`, `api.` and `ladm.pauldimitriu.com`~~ Decided 2026-12-07 (D-INF-1/D-INF-2): dev uses `dev-lai.`, `dev-api.` and `dev-ladm.pauldimitriu.com`; the scripts and templates refuse the bare names for dev (DEV-ENV-01, `dev-native-environment.md` section 2.1) | Resolved in code; the JustHost DNS records remain an owner action |
| If dev was ever released before 2026-11-29, inspect its `/opt/lai` release directories (prune fix, PR #160) | Owner-approved live read |
| PostgreSQL 16 on dev vs project standard 18 | `rds-postgresql-18-upgrade-plan.md`, owner decision |
