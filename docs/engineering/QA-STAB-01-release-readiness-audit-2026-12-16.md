<!-- QA-STAB-01 release-readiness audit of main 5d1653fa, 2026-12-16. Read-only file review; nothing was run against AWS. -->

# Release readiness audit: `main` 5d1653fa (2026-12-16)

Read-only inspection of `/tmp/claude-0/s/799148997053/scratchpad/main86` (HEAD `5d1653fa`, merge of
#487 LAI-ADV-LIFECYCLE-01d). No AWS, network, test or build command was run. Paths are relative to
the checkout root. "Not found" means the repository does not record it.

**Headline.** The release machinery (GitHub Actions + OIDC, SSM releases, image/site rollback,
pre-migration snapshots) is designed, coded and unit-tested, but **no Django environment has ever
been recorded as deployed**, dev or prod. Production is not provisioned, dev acceptance is
owner-gated and unrun, and ADR-019 gates G1, G2, G3, G5, G6, G7, G8 (deployed part), G9 and G10
are open. The candidate is not releasable to production as-is; the first realistic step is the
owner-approved dev provisioning and acceptance.

---

## 1. Deployment procedure

### 1.1 What exists

| Item | Where | Notes |
|---|---|---|
| Prod Django runbook (Docker/ECR/ALB/RDS on EC2) | `docs/platform/DJANGO_EC2_DEPLOYMENT.md` | Prod only since ADR-055 (`:3-6`). Header state still "built and tested in the repository, not provisioned" dated 2026-10-30 (`:8-12`). One-time setup 5.1-5.12 (`:164-320`), releasing (`:322-336`), asset data steps (`:338-551`), status/logs (`:553-574`), rollback (`:576-596`), DB backup/restore (`:598-626`), exit codes (`:664-678`). |
| Prod release workflow | `.github/workflows/deploy-django-ec2.yml` | test -> build (ECR, immutable SHA tag, digest) -> deploy-dev (skipped when native dev on) -> deploy-prod (`django-prod` env, required reviewers) -> rollback. Gated by `LAI_DEPLOY_ENABLED` (`:11-12`, `:139-142`). With `LAI_DEV_NATIVE_ENABLED`, prod is reachable **only** by manual dispatch (`:14-19`, `:288-297`). |
| Static site workflow | `.github/workflows/deploy-site.yml` | Gated by `LAI_SITE_DEPLOY_ENABLED` (`:11-13`, `:54-56`); waits for the same commit's Django release (`:47-109`); dev automatic, prod via `site-prod` approval (`:141-175`); rollback job (`:177-208`). |
| Site publish/rollback script | `scripts/aws/publish-site.sh` | Ordered upload: hashed `assets/*` immutable, `react/public` files 1 h, shells last; shells also stored at `_releases/<sha>/` (`:10-18`, `:55-64`). |
| Deployment design (prod part still applies) | `docs/infrastructure/deployment-design.md` | Superseded for dev (`:3-6`). Decisions P1-P3 (`:17-23`), same-commit ordering (`:34-52`), safe migrations (`:54-67`), versioned rollback (`:69-78`), env separation (`:104-116`), switch-on steps (`:130-139`), open items (`:153-158`). |
| Dev native environment | `docs/infrastructure/dev-native-environment.md`, `.github/workflows/deploy-dev-native.yml` | "**Nothing has been deployed.**" (`dev-native-environment.md:7-10`). Native ARM64 EC2 + RDS + SQS/Lambda; deploy/rollback/deploy-pending via SSM (`deploy-dev-native.yml:1-17`). |
| Dev acceptance checklist | `docs/infrastructure/dev-acceptance.md` | "Ready for the owner to run. Not accepted." Last account record 2026-11-01 showed no `Lai*` stacks (`:8-12`). |
| Infra entry point | `infra/README.md` | Stack table; dev = `LaiDevArtifacts/LaiDevPlatform/...-dev`, prod = `LaiDjangoRelease` + `LaiDjangoEc2-prod` (`:6-26`); "Every deployment is an owner-approved step" (`:60-62`). |
| Prod workers | `.github/workflows/release-prod-workers.yml` | Dispatch only, typed confirmation, `LAI_PROD_PROCESSING_DEPLOY_ENABLED` gate (`:1-31`, `:74-97`); `prodProcessing` is off. |
| Draft prod go-live runbook (A-H, owner steps marked) | `docs/status/2026-12-04-lai05-infrastructure-readiness.md:166-237` | The only end-to-end prod sequence; status file, docs-only, not an accepted runbook. |
| Release policy | `docs/engineering/release-policy.md` | RC requirements (`:78-88`), per-deploy owner approval (`:90-96`), migrations (`:98-110`), rollback (`:152-162`), release notes (`:164-169`), post-deploy verification (`:171-180`). Template `docs/engineering/templates/release-notes.md`. |

### 1.2 Is there a step-by-step production procedure?

Partly. `DJANGO_EC2_DEPLOYMENT.md` 5.1-5.12 is step-by-step for the backend (5.12 says "repeat 5.2
to 5.7 with prod", `:308-320`); `deployment-design.md` section 9 covers the site switch-on
(`:130-139`). A single ordered prod go-live procedure exists only as the LAI 05 draft in a status
file (`2026-12-04-lai05-infrastructure-readiness.md:166-237`), not in the canonical docs.

### 1.3 Manual owner steps (all require explicit owner approval)

1. Decisions: account/region (G1), host names, Route 53 vs manual DNS, Single/Multi-AZ, PG16 vs 18,
   alarm e-mail (`DJANGO_EC2_DEPLOYMENT.md:170-180`).
2. `scripts/aws/provision.sh prod` change sets, review, `--execute` (`:182-202`); ACM CNAME
   validation if no hosted zone (`:204-209`); DNS records (`:211-219`).
3. `LaiAiGuardrail-prod` is **not** in `provision.sh` (it deploys storage, release, EC2 and frontend
   only, `scripts/aws/provision.sh:32-33`, `:109-110`); must be deployed separately or AI stays
   `disabled`.
4. Secrets: `DJANGO_SECRET_KEY` SecureString (`:221-231`); `LAI_AI_*` SSM values if AI is on (`:146`).
5. GitHub environments `django-prod`/`site-prod` with required reviewers and variables (`:242-263`;
   `deployment-design.md:118-128`).
6. First release dispatch + reviewer approval (`:265-273`, `:314-318`).
7. Bootstrap tasks: create-admin, ensure-asset-roles, load-content, seed-treasure-rush,
   import-assets, check (`:275-292`); publish models in Django Admin (`:294-300`).
8. Site: set `LAI_SITE_DEPLOY_ENABLED`, dispatch for prod (`deployment-design.md:130-139`).
9. Asset data steps A1-A11 for seeded databases, including the OD-7 licence-evidence report as the
   release-approval step (`DJANGO_EC2_DEPLOYMENT.md:338-551`, A8 `:419-427`).
10. Restore, any destructive migration, any data remediation, any `load_content` on a deployed DB.

### 1.4 Dev vs prod definition

Both are defined in code, as **different architectures**: dev = native ARM64 EC2 (no Docker),
`LaiDevPlatform-dev`, dev host names `dev-lai/dev-api/dev-ladm.pauldimitriu.com`
(`dev-native-environment.md:17-23`, `:74-82`); prod = Docker/ECR/ALB/WAF/RDS `LaiDjangoEc2-prod`
(`infra/README.md:14-15`). Consequence: dev does not exercise the prod release path (image build,
ECR, ALB, `deploy-django.sh`, pre-migration snapshot). The dev/prod host-name clash reported on
2026-12-04 appears resolved in the repository (#308 DEV-ENV-01, `1776635c`; `deploy-debug.sh`
refuses bare names, `dev-native-environment.md:82`).

---

## 2. Pending migrations and data steps

### 2.1 Last recorded deployment

**Not found for the Django platform.** Every source says nothing is deployed:
`docs/infrastructure/inventory.md:62-67` (no `Lai*` stack, 2026-11-01);
`dev-native-environment.md:7-10`; `dev-acceptance.md:8-12`;
`docs/status/LAI18_PROJECT_READINESS_REPORT.md:17`, `:39` ("Deployed to any environment 0");
`2026-12-04-lai05-infrastructure-readiness.md:9-14`. The only deployments recorded are the retired
Amplify backend (`docs/IMPLEMENTATION_STATUS.md:10665`) and an out-of-band
`LaiAiGuardrailOnly-dev` on 2026-11-07 (`inventory.md:131-134`). No release-notes file for any
AWS release exists (only the template).

Therefore **the full migration history is pending** on any environment: 96 numbered migrations
across `lai/apps/*/migrations` (90 counted on 2026-12-04, `2026-12-04-lai05-infrastructure-readiness.md:30`).
On an empty database the destructive guard is skipped by design (`scripts/aws/deploy-django.sh:133-150`,
`DJANGO_EC2_DEPLOYMENT.md:272-273`).

### 2.2 Migrations added since 2026-11-26 (`git log --diff-filter=A`)

| Migration | Commit, date | Operations | Assessment |
|---|---|---|---|
| `game_sessions/0011_adventure_attempt_lifecycle` | `84918a71`, 12-14 (#490) | 3x AddField (`checkpoint_id` CharField blank, `ended_reason` CharField blank, `lifecycle_request_id` UUID null); partial UniqueConstraint `(child, lifecycle_request_id)`; CheckConstraint `ended_reason='' OR status='ABANDONED'` | Additive. CheckConstraint holds for existing rows (new column defaults to `''`). Reversible on a DB with no ABANDONED-with-reason rows. Depends on `catalog.0011` and `users.0008`. |
| `question_studio/0003_staff_model_spend` | `68c19ca2`, 12-13 | CreateModel `StaffModelSpend` + index | Additive. |
| `catalog/0011_content_asset_provenance` | `7983c33d`, 12-12 | 3x AddField blank CharField | Additive (A1, `DJANGO_EC2_DEPLOYMENT.md:365-369`); needs export schema 5, backend before `load-content`. |
| `ai/0008_cost_controls` | `b5921f0f`, 12-06 | 2x AddField; 3x AlterField (choices widened on `provider`, `failure_category`, `scope`) | Additive in effect (choices only, no DB-level narrowing). |
| `education/0010_learning_preferences` | `ef48d4eb`, 12-05 | CreateModel `LearningPreferences` + constraints | Additive. |
| `ai/0007_adventure_director_route` | `ca888840`, 12-05 (commit titled "WIP ... worker hit its turn limit") | RemoveConstraint + AddConstraint `ai_audit_route_valid`; AlterField `route_name` choices | Constraint swap widens allowed routes. **Reverse is narrowing**: unapplying fails if rows use the new route. |
| `regions/0011_doubloon_pickups` | `ed77ede7`, 11-28 | AddConstraint | Additive. |
| `game_sessions/0010_child_gameplay_settings` | `29a22006`, 11-28 | (new model) | Additive. |
| `game_sessions/0009_puzzle_attempt_commit_method` | `5d37fc4e`, 11-28 | AddField | Additive. |
| `assets/0006_image_profiles_and_materials` | `2c63193b`, 11-27 | (new fields/models) | Additive (not inspected op by op). |
| `game_sessions/0008_puzzle_attempt_hints_used`, `regions/0010_interactive_learning_kinds` | `e0c6b7e6`, 11-26 | AddField; constraint swap widening kinds | Additive; reverse is narrowing. |

### 2.3 Destructive / non-additive operations in the whole history

- **RemoveField, DeleteModel, RenameField, RenameModel, RunSQL: none** in any `lai/apps/*/migrations/0*.py`.
- **RunPython** (not caught by the guard regex, which matches only `Remove field|Delete model|Rename field|Rename model|Raw SQL operation`, `deploy-django.sh:133`, `scripts/aws/native/deploy-native.sh:142`):
  - with reverse: `avatars/0002_seed_identities` (`seed, unseed`), `catalog/0006_initial_content_revisions`, `education/0007_initial_challenge_revisions`, `regions/0004_initial_area_copy_revisions` (`forwards, backwards`);
  - `jobs/0003_contract_kinds`: forward noop, **reverse refuses** (`refuse_reverse_with_new_kinds`);
  - `regions/0002_place_area_and_launch_points`: **forward refuses duplicate areas**, reverse noop (can block `migrate` on a populated DB).
- **RemoveConstraint/AddConstraint swaps and AlterField** (choice widening) in `ai/0005-0008`, `assets/0002`, `audio/0004`, `catalog/0005`, `catalog/0008`, `education/0004`, `education/0009`, `jobs/0003-0005`, `question_studio/0002`, `regions/0007`, `regions/0010`. Forward-safe; reversing them is narrowing.
- Duplicate migration numbers exist (`catalog/0005` x2, `catalog/0006` x2, `regions/0004` x2) with merge migrations; CI's `makemigrations --check` covers graph consistency (`deploy-django-ec2.yml:111-112`).

### 2.4 Required seed / management / data steps referenced in recent status files

| Step | Source | Can the prod release path run it? |
|---|---|---|
| `migrate` (incl. `game_sessions.0011`) | deploy runs it once per release (`deployment-design.md:54-65`); lifecycle status "a deployed database needs an owner-approved window" (`docs/status/2026-12-14-lai-adv-lifecycle-01a-backend.md:72`) | Yes (automatic in release) |
| `seed_speech_voices`, `seed_adventure_entry_speech_lines` | `2026-12-14-lai-adv-lifecycle-01d.md:53`; `...-01a-backend.md:69-70` (without it the entry dialog 404s on narration, `...-01d.md:44-45`) | **No** prod bootstrap task (`scripts/aws/bootstrap-django.sh:35-71` has only check, migrate, create-admin, ensure-asset-roles, load-content, seed-treasure-rush, import-assets). Native dev `seed-content` runs `seed_speech_voices` but **not** `seed_adventure_entry_speech_lines` (`scripts/aws/native/bootstrap-native.sh:25`). |
| `LAI_LIFECYCLE_START_BACKSTOP` decision | `...-01d.md:53-54`; `lai/config/settings/base.py:475-479` (default off "until LAI-12 has merged"; #489 merged `747a2f7d`) | SSM `django/LAI_*` parameter (`DJANGO_EC2_DEPLOYMENT.md:148`) |
| `load_content` (export schema 5; quest/band content OD-37..OD-40) | `DJANGO_EC2_DEPLOYMENT.md:368`; `2026-12-14-lai-10-od38-light-the-harbor-bands.md:50-51`, `...-od39...:93`, `...-od40...:35-36` | Yes (bootstrap `load-content`); owner window |
| `seed_npc_quill` rerun (create-only; new `welcome-back-visitor`) + Admin edit | `2026-12-14-lai-10-od39-quest-build-on-world-change.md:102`; `...-od40...:38`, `:94` | No prod task; native dev yes |
| `seed_npc_orion` correction (A9, OD-23), before the site build containing #419 | `DJANGO_EC2_DEPLOYMENT.md:361`, `:429-541` | Manual Admin procedure |
| `ensure_content/npc/sound/speech/studio_roles` | `docs/engineering/security-policy.md:49-50`; native `ROLE_COMMANDS` (`bootstrap-native.sh:23`) | **No** prod task (only `ensure_asset_roles`) |
| `asset_licence_audit --release-evidence --as-of <date>` (OD-7 release-approval record) | `DJANGO_EC2_DEPLOYMENT.md:419-427` | Repo side no DB; DB side manual |
| `import_treasure_rush_environment`, `publish_crocodile_creek`, A2-A7 remediations | `DJANGO_EC2_DEPLOYMENT.md:351-417` | Manual, owner window |
| `seed_npc_firepeak`, `publish_*` region commands | `docs/status/2026-12-12-lai-16-*.md`, `2026-12-13-lai-16-heart-registry.md` | No prod task |

Operators would have to use Session Manager on the instance (`DJANGO_EC2_DEPLOYMENT.md:564-565`);
the deploy role cannot run `AWS-RunShellScript` (`:642`). No allowlisted path exists for most seeds.

---

## 3. Rollback plan

### 3.1 Application (Django, prod)

- **Automatic:** a release failing its health check is rolled back to the previous healthy image by
  the same SSM command (exit 60; job stays red) (`DJANGO_EC2_DEPLOYMENT.md:578-579`; `deployment-design.md:63-65`).
- **Manual, "Roll back <env>" job** (`deploy-django-ec2.yml:326-363`): `workflow_dispatch` with
  `action=rollback`; runs in GitHub Environment `django-<env>` (so prod needs reviewer approval);
  concurrency group shared with deploys (`:336-338`); assumes `LAI_DEPLOY_ROLE_ARN` via OIDC; runs
  `scripts/aws/ssm-run.sh <env> rollback [--to <sha>]`, validating `rollback_to` as 40-hex
  (`:353-363`). Empty `rollback_to` = previous healthy release. Skipped for dev when native dev is
  on (`:328-331`).
- **Limits:** only releases whose bundle is still on the instance (newest five, `LAI_KEEP_RELEASES=5`)
  (`DJANGO_EC2_DEPLOYMENT.md:587-588`, `:713-714`); the #160 prune bug could have deleted kept
  releases on hosts released before 2026-11-29 (`2026-12-04-lai05-infrastructure-readiness.md:134-145`;
  irrelevant to a fresh prod).
- **Dev native:** `deploy-dev-native.yml` rollback job (`:321-357`) via `dev-release.sh rollback`.
- **Workers:** manifest rollback, typed confirmation and "all processing controls are off" statement
  (`release-prod-workers.yml:16-18`, `:90-94`, `:243-271`).

### 3.2 Database

- **Migrations are never reversed** by any rollback; the record sets `manual_db_review_required`
  and lists them (`DJANGO_EC2_DEPLOYMENT.md:589-593`; `release-policy.md:159-162`). Owner chooses roll
  forward or restore.
- Reversibility of recent migrations: all 2026-11-26..12-14 migrations are additive and older code
  tolerates them; Django reverse is possible for most but narrowing for constraint swaps
  (`ai/0007`, `regions/0010`), refused for `jobs/0003` (section 2.3). Not an issue in practice since
  the pipeline never reverses.
- **Backups (documented, in CDK):** RDS automated backups 14 d prod / 7 d dev with PITR, window
  10:00-10:30 UTC, deletion protection, final snapshot on delete (`DJANGO_EC2_DEPLOYMENT.md:600-606`;
  `infra/lib/djangoEc2Stack.ts:363-365`). Prod pre-migration snapshot `lai-prod-pre-<sha12>-<time>`
  when migrations are pending; snapshot failure aborts (`deploy-django.sh:152-162`;
  `djangoEc2Stack.ts:156`, `:439`). **Dev native has no pre-migration snapshot** (none in
  `scripts/aws/native/deploy-native.sh`; dev RDS backup 3 d default, `infra/lib/devPlatformStack.ts:756`, parameterised `:274`).
- **Restore:** manual, owner-approved: restore to new instance, repoint secret host, redeploy
  (`DJANGO_EC2_DEPLOYMENT.md:612-626`).
- **Gaps:** no restore drill recorded; no RTO/RPO (`2026-12-04-lai05-infrastructure-readiness.md:274`;
  `LAI18_PROJECT_READINESS_REPORT.md:61`); `RunPython` not held by the guard (`deploy-django.sh:133`);
  data remediations (A2-A9) have no rollback beyond restore, which would discard child progress
  (`DJANGO_EC2_DEPLOYMENT.md:527-528`).

### 3.3 Static site

- **"Roll the site back in <env>" job** (`deploy-site.yml:177-208`): dispatch `action=rollback`,
  gated by `LAI_SITE_DEPLOY_ENABLED`, runs in `site-<env>` (prod approval), OIDC role in us-east-1,
  then `publish-site.sh rollback <bucket> <distribution> <sha>`: checks `_releases/<sha>/index.html`
  exists, copies the stored shells back to the root and invalidates them; no rebuild
  (`scripts/aws/publish-site.sh:74-96`; `deployment-design.md:69-78`). Hashed assets are never
  deleted; S3 versioning (30 d noncurrent) is the second net.
- **Gaps:** `rollback_to` is mandatory (no "previous" default, unlike Django); non-hashed
  `react/public` files (`models/`, `fonts/`) are synced without delete at stable names
  (`deployment-design.md:84-88`), so a site rollback does **not** restore an earlier version of an
  overwritten model, and files deleted in source (e.g. #419's Quaternius models) stay served
  (`DJANGO_EC2_DEPLOYMENT.md:363`). No release SHA on the site or `/api/v1/health/` to confirm
  backend/site pairing after a rollback (`deployment-design.md:156-158`; no `LAI_GIT_SHA` read in `lai/apps/core`).

---

## 4. Security verification

### 4.1 Checks that exist (code/tests, not live)

| Control | Evidence |
|---|---|
| Deny by default | `REST_FRAMEWORK` default `IsProvisionedParent` (`lai/config/settings/base.py:149-150`); public-route guard test (`security-policy.md:37`). Note `security-policy.md:37` still says `IsAuthenticated` (stricter class now in use; doc slightly stale). |
| Tenant isolation | `lai/apps/users/tests/test_tenant_isolation.py` with structural route guards (`docs/TESTING_STRATEGY.md:262`); `ChildScopedMixin`; LAI-0403 eight-test checklist (`security-policy.md:39-43`). Lifecycle routes covered (`docs/security/WORLD_CHANGE_INTEGRITY.md:182`). |
| World-change forgery | Protected-key registry and region play keys (`docs/security/WORLD_CHANGE_INTEGRITY.md:21-27`); residual pre-fix forged rows (`:55`, `:266`). |
| Cognito verification | JWKS https, issuer, client id, `token_use`, expiry; ID and query tokens refused (`security-policy.md:58`); prod refuses to start without the three `COGNITO_*` (`production.py:98-105`). ADR-043 recent-auth live gate open (`security-policy.md:60`). |
| Secrets | OIDC only, no stored keys; SSM SecureString; RDS secret generated; render-env refuses `DEBUG`, `AWS_*`, unknown names (`DJANGO_EC2_DEPLOYMENT.md:153-157`, `:643`). |
| Headers | Django: SSL redirect, HSTS 1 y + subdomains, secure cookies (`production.py:44-52`). CloudFront: HSTS, nosniff, `X-Frame-Options DENY`, referrer policy (`infra/lib/frontendStack.ts:128-144`). **No Content-Security-Policy** anywhere in the frontend stack. |
| Edge | ALB TLS RECOMMENDED_TLS, WAF admin-login rate rule only (`DJANGO_EC2_DEPLOYMENT.md:67-68`). |
| IAM | Repository/synth evidence only; "No deployed IAM data was queried" (`docs/IAM_ROLE_AUDIT.md:3-16`). Scoped S3 prefixes for asset/photo policies (`:27-33`). Django uses the RDS **master** user (`DJANGO_EC2_DEPLOYMENT.md:712`). |
| Image scan | ECR scan reported, **not blocking** (`deploy-django-ec2.yml:233-245`; `DJANGO_EC2_DEPLOYMENT.md:719`). |
| Secret scanning / dependency audit | **Not found.** "No automated vulnerability scanning runs in CI on `main` today" (`security-policy.md:169-170`); no `.github/dependabot.yml`, no gitleaks/CodeQL/pip-audit in workflows; site build uses `npm ci --no-audit` (`.github/actions/site-release/action.yml:44`). |
| Logging privacy | Application layer done (G8/ADR-025); deployed side unverified = G10 (`security-policy.md:129-135`). |

### 4.2 Documented open items

- `docs/THREAT_MODEL.md:232-256` (Phase 8, pre-Django): client-authored progress/AI-context paths;
  admin safety-event review not built; AI red-team not run live against Bedrock through Django
  (LAI-0705); rate limits/cost alarms not sized or deployed. "should be closed or re-accepted
  before a public launch".
- `docs/AUTHORIZATION_REVIEW.md:118-149`: safety-review workflow not built; **every** authorization
  invariant (owner isolation, admin boundaries, child CRUD, asset staff-only, forgery) still
  unverified against the real Cognito pool and a deployed Django.
- `docs/PRIVACY_AND_SAFETY_REVIEW.md:222-226`, `:236-251`: no automated retention schedule; AI
  evaluation suite recommended before wider release; parent-facing AI explainer and photo
  disclosure.
- `security-policy.md:15-21`, `:119-127`: no compliance claim; COPPA/GDPR etc. need legal review;
  retention schedule needs legal/owner review; asset-library images keep EXIF/GPS (`:142-143`).

### 4.3 ADR-019 gates (`docs/DECISIONS.md:1101-1114`; status `docs/engineering/architecture-rules.md:47`)

| Gate | Item | Status |
|---|---|---|
| G1 | Real family data in AWS; account and region | Open (account `008331939914`, `us-west-1` observed, prod region "UNKNOWN", `docs/CURRENT_AWS_RESOURCE_INVENTORY.md:22`) |
| G2 | Cognito ownership and detach plan | Open; pool lives in a retained Amplify stack, deletion protection unknown (`CURRENT_AWS_RESOURCE_INVENTORY.md:31`, `:62`) |
| G3 | Android direction | Open |
| G4 | Python rules vs Node | **Resolved** 2026-10-24 (`DECISIONS.md:1108`) |
| G5 | Acceptability of losing pre-pilot sandbox data | Open |
| G6 | Tenant isolation harness + deny-by-default in Django | Listed open (`architecture-rules.md:47`); verified per-endpoint in code/tests (`IMPLEMENTATION_STATUS.md:13113`), not live |
| G7 | Per-task approval for AWS-touching work | Standing gate |
| G8 | Server-side logging privacy | App part done (LAI-0208, ADR-025); deployed part = G10 |
| G9 | `ParentConsent` design/legal | **Open**; blocks any production traffic with real family data |
| G10 | Deployed logging verification (proxy/ALB/CDN/PostgreSQL logs, retention) | **Open**; blocks any production deployment |

### 4.4 Production flags and fake providers (`lai/config/settings/`)

| Setting | Production behaviour | Action for prod |
|---|---|---|
| `DEBUG` | Forced `False` (`production.py:31`); render-env refuses `DEBUG` from SSM | none |
| `ALLOWED_HOSTS` | Required, `*` refused (`production.py:34-36`) | set both hosts (stack writes it) |
| `CSRF_TRUSTED_ORIGINS` | https only, no wildcard (`production.py:55-57`) | admin host |
| `DJANGO_SECURE_SSL_REDIRECT`, `DJANGO_SECURE_HSTS_SECONDS` | Default on/1 y but env-overridable (`production.py:44`, `:47`) | do not override |
| `wsgi.py`/`asgi.py` default module | `config.settings.production`; `manage.py` defaults to `local` | release sets module |
| `LAI_AI_PROVIDER` | `bedrock` or `disabled` only; default `disabled`; fake refused as provider, enabled provider or route (`production.py:110-141`); Bedrock needs region, model, published Guardrail (`:142-148`). Base default is `fake` (`base.py:392`) | `disabled` unless `LaiAiGuardrail-prod` deployed |
| `LAI_SPEECH_PROVIDER` / `LAI_SPEECH_STORAGE` | **Not re-validated in production.py**: base allows `fake` and default storage `local` (`base.py:263-288`). No speech bucket or Polly IAM in `LaiDjangoEc2-prod` (only `devPlatformStack.ts:682`) | Gap: refuse `fake`/`local` in prod; provision speech bucket + Polly or keep `disabled` (entry-dialog narration then unavailable) |
| `LAI_JOBS_BACKEND` | `sqs`/`disabled`, default `disabled`; `inline` refused (`production.py:153-156`) | `disabled` (prodProcessing off) |
| `LAI_STUDIO_RUN_MODE` | `jobs`/`manual`, default `manual` (`production.py:160-165`) | `manual` |
| `LAI_CHILD_PHOTO_STORAGE` | `s3`/`disabled`, default `disabled` (`production.py:87-95`) | `s3` only after G9 |
| `LAI_SCORING_ALLOW_UNAPPROVED` | Refused (`production.py:195-196`); `LAI_SCORING_ENABLED` default off (`base.py:633`) | owner economy decision |
| `LAI_DEV_BOOTSTRAP_PUBLISH` | Only with `LAI_ENVIRONMENT=dev` | none |
| `LAI_LIFECYCLE_START_BACKSTOP` | Default off (`base.py:479`) | Owner decision; #489 now merged |
| `LAI_AI_ALLOW_CLIENT_AUTHORED` | Default **true** (`base.py:434`), threat-model open item 1 | owner decision |
| `LAI_AI_NPC_ENFORCE_ELIGIBILITY` | Default off (`base.py:486`) | leave off until LAI-0605 |
| `LAI_CONTENT_INDEPENDENT_APPROVAL` | Default off (`base.py:473`) | owner decision |
| `LAI_AI_AUDIT_RETENTION_DAYS` | Unset = no retention (`base.py:488-490`) | G9 |
| Repo variables | `LAI_DEPLOY_ENABLED`, `LAI_SITE_DEPLOY_ENABLED`, `LAI_DEV_NATIVE_ENABLED`, `LAI_PROD_AUTO_DEPLOY` (keep unset), `LAI_PROD_PROCESSING_DEPLOY_ENABLED` | owner |

---

## 5. Production-readiness gaps (prioritised)

P0 = blocks preproduction (first real deploy, dev included); P1 = before public launch; P2 = later.

| # | P | Gap | Evidence | Owner role |
|---|---|---|---|---|
| 1 | P0 | No environment has ever been deployed; dev (the proving ground) unprovisioned and unaccepted; prod never synthesised against a real account | `dev-native-environment.md:7-10`; `dev-acceptance.md:8-12`; `inventory.md:62-67`; `LAI18_PROJECT_READINESS_REPORT.md:39`, `:61` | owner (approve), infra agent (prepare) |
| 2 | P0 | G10 deployed-logging verification and G9 ParentConsent open; G9 blocks any real family data, G10 any prod deploy | `DECISIONS.md:1112-1114`; `security-policy.md:15-21` | owner (+ legal) |
| 3 | P0 | Prod seed path missing: `seed_speech_voices`, `seed_adventure_entry_speech_lines`, `ensure_{content,npc,sound,speech,studio}_roles`, `seed_npc_*` have no allowlisted SSM task; native dev omits `seed_adventure_entry_speech_lines` | `bootstrap-django.sh:35-71`; `bootstrap-native.sh:23-25`; `2026-12-14-lai-adv-lifecycle-01d.md:53` | backend/infra agent |
| 4 | P0 | Speech in prod: no speech bucket/Polly IAM in `LaiDjangoEc2-prod`; `production.py` does not refuse `LAI_SPEECH_PROVIDER=fake` or `LAI_SPEECH_STORAGE=local` (AI fake is refused) | `djangoEc2Stack.ts` (no speech/polly); `base.py:263-288`; `production.py:110-141` | backend agent (settings guard), infra agent (stack) |
| 5 | P0 | `LaiAiGuardrail-prod` not in `provision.sh`; without it AI must launch `disabled` and the Bedrock budget/AI alarms do not exist | `provision.sh:32-33`, `:109-110`; `2026-12-04-lai05-infrastructure-readiness.md:264-267` | owner decision, infra agent |
| 6 | P0 | Parent Cognito pool outside IaC in a retained Amplify stack, deletion protection unknown (G2) | `CURRENT_AWS_RESOURCE_INVENTORY.md:31`, `:62`; `LAI18_PROJECT_READINESS_REPORT.md:61` | owner |
| 7 | P0 | No canonical prod runbook: the ordered go-live sequence lives only in a status file; `DJANGO_EC2_DEPLOYMENT.md` header is dated 2026-10-30 | `2026-12-04-lai05-infrastructure-readiness.md:166-237`; `DJANGO_EC2_DEPLOYMENT.md:8-12` | infra agent (docs), owner (accept) |
| 8 | P0 | PostgreSQL version conflict: standard is 18 (CLAUDE.md s.8; CI/tests on 18), IaC creates RDS 16 for prod and dev; the runbook still says 16 | `djangoEc2Stack.ts:348`, `:372`; `devPlatformStack.ts:737`; `rds-postgresql-18-upgrade-plan.md:10-22`; `DJANGO_EC2_DEPLOYMENT.md:76-79` | owner decision, infra agent |
| 9 | P0 | `verify-dev.sh` still targets retired `LaiDjangoEc2-dev`, so the documented post-provision verification does not match native dev | `scripts/aws/verify-dev.sh:71`; `2026-12-05-lai-1002-1004-dev-acceptance.md` | infra agent |
| 10 | P1 | No restore drill, no RTO/RPO; Single-AZ RDS and single EC2 (5-20 s interruption per release) | `DJANGO_EC2_DEPLOYMENT.md:43-44`, `:715`; readiness `:274` | owner (approve drill), infra agent |
| 11 | P1 | Destructive guard ignores `RunPython`; dev has no pre-migration snapshot | `deploy-django.sh:133`; `deploy-native.sh:142` | infra agent |
| 12 | P1 | No secret scanning, dependency audit or Dependabot; ECR scan non-blocking | `security-policy.md:169-170`; `deploy-django-ec2.yml:233-245` | owner decision, infra agent |
| 13 | P1 | All authorization invariants unverified live (two real parents, staff vs parent, forgery) | `AUTHORIZATION_REVIEW.md:132-143` | backend agent + owner |
| 14 | P1 | AI red-team not run live through Django; admin safety-event review UI not built | `THREAT_MODEL.md:238-243`; `AUTHORIZATION_REVIEW.md:118-130` | backend agent, owner (live approval) |
| 15 | P1 | Django connects as RDS master user; no secret rotation | `DJANGO_EC2_DEPLOYMENT.md:712`; readiness `:147-151` | infra agent |
| 16 | P1 | No CSP on CloudFront; WAF only rate-limits admin login | `frontendStack.ts:128-144`; `DJANGO_EC2_DEPLOYMENT.md:67-68` | infra agent |
| 17 | P1 | Monitoring gaps: no RDS CPU/connection/credit alarms, CloudFront 5xx, external uptime, deploy-failure / `manual_db_review_required` alarm; alarm e-mail optional; no prod cost budget | readiness `:109-115`, `:155-161` | infra agent, owner (budget) |
| 18 | P1 | No automated retention schedule; `LAI_AI_AUDIT_RETENTION_DAYS` unset; asset images keep EXIF/GPS | `PRIVACY_AND_SAFETY_REVIEW.md:222-226`; `base.py:488-490`; `security-policy.md:142-143` | owner (+ legal), backend agent |
| 19 | P1 | Licence evidence (OD-7) report is a manual release-approval step, not enforced; 12 quarantined rows | `DJANGO_EC2_DEPLOYMENT.md:419-427` | owner |
| 20 | P1 | Browser acceptance specs (`react/e2e/acceptance`, incl. lifecycle LC-01..15) are not run by CI; evidence is local harness only | `2026-12-14-lai-adv-lifecycle-01d.md:34-35` | backend/QA agent |
| 21 | P1 | Owner decisions on flags: `LAI_LIFECYCLE_START_BACKSTOP`, `LAI_AI_ALLOW_CLIENT_AUTHORED` (default true), `LAI_SCORING_ENABLED`, `LAI_CONTENT_INDEPENDENT_APPROVAL` | `base.py:434`, `:473`, `:479`, `:633` | owner |
| 22 | P2 | Site rollback does not restore non-hashed `react/public` files; `rollback_to` mandatory; no release SHA on health endpoint | `deployment-design.md:84-88`, `:156-158`; `publish-site.sh:74-96` | infra agent |
| 23 | P2 | No OS patching schedule; rollback limited to last five bundles; ECS Fargate still "production candidate" | `DJANGO_EC2_DEPLOYMENT.md:713-719` | infra agent, owner |
| 24 | P2 | Stale docs: `security-policy.md:37` (`IsAuthenticated`), `THREAT_MODEL.md`/`PRIVACY_AND_SAFETY_REVIEW.md` written against the retired backend (`security-policy.md:10-13`); `ai/0007` committed as "WIP" | as cited | docs owner / agents |
