## LAI 05: infrastructure readiness review for production on 2027-01-15 (2026-12-04, `main` `9dbbc6e2`)

Status: Review and draft runbook, documentation only. No AWS call, no synth, no deploy and no
test run was made; nothing here is evidence of deployed state. Every step marked **[OWNER]** needs
the owner's explicit approval. Citations are against `bc37052f`; `infra/`, `scripts/aws/`,
`lai/config/`, `.github/`, `deploy/` and `docs/infrastructure/` are unchanged from there to
`9dbbc6e2`.

- **Headline:** production is designed and code-complete but not provisioned. The repository
  records no deployed `LaiDjangoEc2-*`, `LaiDjangoRelease`, storage or frontend stack
  (`docs/infrastructure/inventory.md:64-68`, last observed 2026-11-01), and the dev native
  environment is documented as "Nothing has been deployed"
  (`docs/infrastructure/dev-native-environment.md:7-10`). Whether dev has been deployed since is
  not verified.

### 1. Django + PostgreSQL

| Topic | Finding | Source |
|---|---|---|
| Migrations on deploy | Run once per release on the instance, via SSM: `check --deploy`, `migrate --plan`, destructive-op guard, prod pre-migration RDS snapshot, `migrate`, then start new containers, health check, auto-rollback of the *image* only | `scripts/aws/deploy-django.sh:10-20`, `:127-176`, `:178-201` |
| Destructive guard | Refuses `Remove field / Delete model / Rename field / Rename model / Raw SQL operation` unless dispatched with `allow_destructive_migrations`; skipped on a fresh DB | `scripts/aws/deploy-django.sh:133-150`; workflow input `.github/workflows/deploy-django-ec2.yml:58`, `:323` |
| Guard gap | `RunPython` ("Raw Python operation" in the plan) is **not** in the guard regex, so a data migration is never held for approval | `scripts/aws/deploy-django.sh:133` |
| Pre-migration snapshot | Prod only, only when migrations are pending; snapshot failure aborts before migrating | `scripts/aws/deploy-django.sh:152-162`; flag `infra/lib/djangoEc2Stack.ts:154`, IAM `:371-380` |
| Migrations never reversed | Failed migration leaves old release running and flags `manual_db_review_required` | `scripts/aws/deploy-django.sh:165-176`, `:59-74` |
| Migration inventory | 20 apps under `lai/apps`, 18 with migrations, **90** numbered migrations (largest: regions 13, catalog 12, game_sessions 11). 6 contain `RunPython`/`RunSQL`: `avatars/0002`, `catalog/0006`, `education/0007`, `regions/0004` (seed/backfill, reversible), `jobs/0003` (forward noop, reverse refuses), `regions/0002` (forward check that refuses duplicate areas). On a fresh prod DB none is risky; on a populated DB `regions/0002` can block a migrate | `lai/apps/*/migrations` (counted 2026-12-04); `regions/migrations/0002_place_area_and_launch_points.py:36`, `jobs/migrations/0003_contract_kinds.py:77` |
| DB settings | `CONN_MAX_AGE=60`, `CONN_HEALTH_CHECKS=True`; only `sslmode`, `sslrootcert`, `connect_timeout` URL options accepted | `lai/config/settings/base.py:436`, `:440-462` |
| TLS to RDS | `DATABASE_URL` built at release from the Secrets Manager secret with `sslmode=verify-full` and the RDS global CA bundle; server side `rds.force_ssl=1` | `scripts/aws/render-env.sh:68-80`; `infra/lib/djangoEc2Stack.ts:361-367` |
| DB user | Django connects as the RDS **master** user `lai_admin`; least-privilege app role is an open follow-up | `infra/lib/djangoEc2Stack.ts:345-347`; `docs/platform/DJANGO_EC2_DEPLOYMENT.md:497` |
| RDS plan (prod) | PostgreSQL **16**, `t4g.micro`, gp3 20-100 GiB, encrypted, private isolated subnets, **Single-AZ by default** (`LAI_DB_MULTI_AZ`), backups 14 d, window 10:00-10:30 UTC, deletion protection, `SNAPSHOT` on removal, `autoMinorVersionUpgrade`, postgresql log export (30 d) | `infra/lib/djangoEc2Stack.ts:331-370`; `infra/bin/app.ts:191` |
| 16 vs 18 | Project standard is 18 (dev compose, CI, settings test); deployed definitions are still 16; plan is "plan only, not approved"; prod would follow dev "after an agreed period" | `docs/infrastructure/rds-postgresql-18-upgrade-plan.md:3-6`, `:10-22`, `:26-32`, `:80-81`, `:102-108` |
| Recommendation | Prod is a fresh create, so provisioning it **directly on 18** (new parameter group family, explicit minor) avoids a post-launch in-place major upgrade with downtime and write freeze (`rds-postgresql-18-upgrade-plan.md:85-88`). Whether pinned `aws-cdk-lib ^2.263.0` (`package.json:88`) exposes a PG18 constant is **not verified** (node_modules absent in this checkout). Owner decision | |

### 2. Cognito, S3, CloudFront, domains and HTTPS

| Resource | In CDK? | Notes / source |
|---|---|---|
| Cognito parent pool + web client | **No, manual/retained.** Lives in a retained stack of the retired Amplify backend; CDK only takes ids as parameters | `docs/CURRENT_AWS_RESOURCE_INVENTORY.md:27-33`; `infra/lib/djangoEc2Stack.ts:187-197`; deletion protection **unknown** (`CURRENT_AWS_RESOURCE_INVENTORY.md:62`) |
| Child Cognito pool (LAI-AUTH-04, now "PRIMARY") | CDK `childIdentityStack.ts` on a feature branch, opt-in, **not deployed**, not in `infra/bin/app.ts` on main | Trello #101; `infra/bin/app.ts:1-13` (no import) |
| Asset bucket `LaiAssetStorage-<env>` | Yes | private, SSE-S3, TLS-only, versioned, noncurrent 30 d, RETAIN: `infra/lib/assetStorageStack.ts:82-107` |
| Child photo bucket `LaiChildPhotos-<env>` | Yes | same controls, noncurrent **7 d**, never behind CDN: `infra/lib/childPhotoStorageStack.ts:36-37`, `:74-103` |
| Site bucket + CloudFront `LaiFrontend-<env>` (us-east-1) | Yes | OAC, versioned (30 d), TLS 1.2_2021, PriceClass 100, HSTS/nosniff/DENY/referrer headers, **no CSP**: `infra/lib/frontendStack.ts:98-106`, `:124-138`, `:151-153` |
| ALB + ACM (`api.`, `ladm.` one cert) + WAF login rate rule | Yes, in `LaiDjangoEc2-prod` | `infra/lib/djangoEc2Stack.ts:478-510`, `:561-615` |
| Route 53 records | Optional; created only with `LAI_HOSTED_ZONE_ID/NAME`; else manual CNAMEs incl. ACM validation | `infra/bin/app.ts:81-85`; `docs/infrastructure/domains-and-hosting.md:206-230`; zone ownership unknown (U10, `docs/infrastructure/inventory.md:190`) |
| Legacy Amplify S3 bucket, DynamoDB tables, monitoring stack | Not in CDK; RETAINED | `docs/CURRENT_AWS_RESOURCE_INVENTORY.md:35-47` |
| `LaiAiGuardrail-prod` | In CDK, but **not deployed by `provision.sh`** (deploys storage, release, EC2, frontend only) | `scripts/aws/provision.sh:102-138`; `docs/infrastructure/inventory.md:70-71` |

Django HTTPS/host posture (production settings): `ALLOWED_HOSTS` explicit, `*` refused
(`lai/config/settings/production.py:26-28`); SSL redirect, HSTS 1 y + subdomains
(`:36-40`); proxy header trusted only via `DJANGO_TRUST_PROXY_SSL_HEADER`, set in compose
(`deploy/ec2/docker-compose.yml:25-27`); CSRF trusted origins must be explicit `https://`
(`production.py:47-49`; SSM sets only the admin host, `djangoEc2Stack.ts:394-398`); admin cookies
path-scoped, HttpOnly, SameSite=Lax (`base.py:117-126`); no CORS by design (`base.py:162-163`,
`domains-and-hosting.md:178`).

**Domain conflict (blocker).** The dev native environment is documented on the bare names
`lai.` / `api.` / `ladm.pauldimitriu.com` (`dev-native-environment.md:17`, `:23`, `:45`, `:96-97`),
and the prod design and Trello cards target the same names (`domains-and-hosting.md:196-198`,
"which environment gets the bare names ... owner choice", `:201-204`). Prod needs its own names, or dev
must move, before any certificate is requested.

**Trello overlap (#82, #86, #87, #94).**

| Card | List | What it is |
|---|---|---|
| #82 `[DevOps] Main release -> EC2 Django + RDS migrations + S3/CloudFront (3 domains)` (https://trello.com/c/o6fsCtBN) | Ready for Development | Umbrella: same-SHA release, 3 domains, migrations with backup, smoke, rollback; "Do not mark Complete until owner-approved AWS deployment and external verification". **Stale in two places**: asks for a CORS allowlist and `VITE_API_BASE_URL` (contradicts H1 same-origin, `domains-and-hosting.md:178`) and CodeBuild/CodePipeline (rejected, P1, `deployment-design.md:21`) |
| #86 `[LAI-INFRA-003]` domains/hosting/security design (https://trello.com/c/gdwR5KXG) | Development Complete | Design + CDK changeset, merged PR #9; live part = 7.x rollout |
| #87 `[LAI-INFRA-004]` deployment automation ownership (https://trello.com/c/ehsOJaqJ) | Development Complete | `deployment-design.md`, gated `deploy-site.yml`; live part = switch-on steps (`deployment-design.md:130-139`) |
| #94 `[AMP-06]` replace Amplify Hosting with S3+CloudFront (https://trello.com/c/brjoi5vI) | Blocked | Live TLS/routing/deploy-rollback smoke; AMP-08 depends on it |

Recommendation: **#82 survives** as the single production go-live card, after its description is
corrected to H1 (no CORS, same-origin `/api/`) and P1 (GitHub Actions only). Merge the remaining
*live* acceptance of #86 (domains-and-hosting section 7), #87 (deployment-design section 9) and
#94 (TLS/routing/rollback smoke) into #82's checklist, close #86/#87 as design delivered, and close
#94 by reference to #82 with AMP-08's dependency repointed to #82. Owner decision; LAI 05 comments on each card and archives nothing.

### 3. Environment config, logging, alarms

**Config sources** (`scripts/aws/render-env.sh:6-13`, `:22-28`):
- SSM String parameters `/lai/prod/django/*` written by the stack: `DJANGO_ALLOWED_HOSTS`,
  `DJANGO_CSRF_TRUSTED_ORIGINS`, `COGNITO_REGION/USER_POOL_ID/ALLOWED_CLIENT_IDS`,
  `LAI_ASSET_STORAGE/BUCKET/REGION`, `LAI_CHILD_PHOTO_STORAGE/BUCKETS/REGION`
  (`infra/lib/djangoEc2Stack.ts:398-418`).
- Operator-written SecureString `DJANGO_SECRET_KEY` (`docs/platform/DJANGO_EC2_DEPLOYMENT.md:221-231`).
- Operator-written AI values `LAI_AI_PROVIDER`, `LAI_AI_BEDROCK_REGION`, `LAI_AI_MODEL_ID`,
  `LAI_AI_GUARDRAIL_ID`, `LAI_AI_GUARDRAIL_VERSION` (`DJANGO_EC2_DEPLOYMENT.md:146`); unset means
  AI `disabled` (`lai/config/settings/production.py:102-111`).
- Secrets Manager `lai/prod/django/database` (RDS-generated) becomes `DATABASE_URL`
  (`djangoEc2Stack.ts:345-347`).
- Jobs/studio/processing switches default to `disabled`/`manual` in prod (`production.py:116-143`).
- render-env refuses `DEBUG`, `AWS_*`, `DJANGO_SETTINGS_MODULE`, unknown names, empty values and a
  hand-set `DATABASE_URL`; writes 0600 atomically (`render-env.sh:27-66`, `:93-106`). No `.env`
  file in prod; GitHub holds variables only, no secrets (`DJANGO_EC2_DEPLOYMENT.md:110`).

**Logging:** console only through a privacy filter/formatter; root never below INFO; SQL logging
pinned to WARNING; raw tracebacks forced off (`lai/config/settings/base.py:165-215`,
`production.py:24`). CloudWatch groups `/lai/prod/django` 90 d, `proxy` 30 d, `deploy` and `ssm`
365 d, RDS log 30 d, all RETAIN (`djangoEc2Stack.ts:235-247`, `:331-336`). No ALB/CloudFront access
logs by design (`domains-and-hosting.md:245`). ADR-019 gate **G10** (deployed logging verification,
incl. the PostgreSQL server log) is open and gates any production deployment
(`docs/DECISIONS.md:1109-1110`).

**Alarms that exist (code):** SNS `lai-django-alarms-prod` (email only if `AlarmEmail` set);
`not-ready`, `target5xx`, `memory-high`, `disk-high`, `system-status-failed` (+EC2 recover),
`database-storage-low` (`djangoEc2Stack.ts:769-899`); AI metric filters/alarms (turns, fallbacks,
provider errors, guardrail blocks, latency, tokens, cost, safety events) and Bedrock budget in
`LaiAiGuardrail-<env>` (`infra/lib/aiGuardrailStack.ts:391-500`, `:355-371`); processing alarms only
if `prodProcessing` (currently `false`, `infra/config/prod-processing.json:3`).

**Missing:** RDS CPU / connections / freeable-memory / burst-credit alarms; EC2 CPU-credit alarm
(t3 unlimited); CloudFront 4xx/5xx alarm (us-east-1); an external uptime check of `lai.` (only
release-time smoke); alarm on deploy failure / `manual_db_review_required`; no subscription at all if
`AlarmEmail` is empty (`djangoEc2Stack.ts:198-203`, `:782-790`). Release-SHA visibility on
`/api/v1/health/` is an open item (`deployment-design.md:156-158`). Two alert topics coexist with
the retained Amplify `OperationalAlertsTopic` (U6, `inventory.md:187`).

### 4. Backup, restore and rollback

- **RDS:** automated backups 14 d with PITR, deletion protection, final snapshot on stack delete,
  manual pre-migration snapshots kept until deleted (`djangoEc2Stack.ts:354-358`;
  `DJANGO_EC2_DEPLOYMENT.md:385-395`). Restore is manual and owner-approved: restore to a new
  instance, repoint the secret's `host`, redeploy (`DJANGO_EC2_DEPLOYMENT.md:397-411`). **No restore
  drill is recorded**; LAMBDA-011 lists an RDS outage drill as owner-gated (Trello #54, 2026-12-04).
  Single-AZ by default, single EC2 instance (`DJANGO_EC2_DEPLOYMENT.md:500`).
- **S3:** versioning on all three buckets; noncurrent expiry 30 d (assets, site) / 7 d (photos)
  (citations in section 2). No cross-region replication or AWS Backup plan (not in CDK).
- **Django rollback:** automatic to previous healthy image on failed health check
  (`deploy-django.sh:190-201`); manual via workflow `action=rollback` (`deploy-django-ec2.yml:326-362`)
  or `scripts/aws/rollback-django.sh`, which only picks a release whose bundle is still on disk
  (`rollback-django.sh:37-53`). `LAI_KEEP_RELEASES=5` (`scripts/aws/lib.sh:21`). Migrations are never
  reversed (`release-policy.md:157-159`).
- **Site rollback:** `deploy-site.yml` `action=rollback, rollback_to=<sha>` copies stored shells, no
  rebuild (`.github/workflows/deploy-site.yml:177-208`; `deployment-design.md:69-78`).
- **Workers rollback:** manifest-based in `release-prod-workers.yml` (`:17-18`, `:246-271`).
- **PR #160** (merged 2026-11-29, `d10bc7e1`, fix `6bb7bc21`, in `bc37052f`): the keep check in both
  prune paths used `printf | grep -qx` under `set -o pipefail`; a broken pipe could make a kept
  release, **including the current one**, read as "not kept" and be deleted
  (`scripts/aws/prune-releases.sh:16-30` now loops; same fix in `deploy-django.sh:136-140`,
  `scripts/aws/native/lib-native.sh`; record `docs/status/2026-11-29-deploy-prune-current-release.md`).
  Consequence: any host that released with the old scripts may be missing rollback bundles or even
  its current release directory. Prod was never deployed (per inventory), so prod is clean if it is
  provisioned from `bc37052f` or later. **If dev was ever released before 2026-11-29**, its
  `/opt/lai` release directories should be inspected (read-only, via SSM) before relying on dev
  rollback. **APPROVAL needed:** owner go-ahead for that live read; not done here.

### 5. Secrets and costs

- Secrets: no secret in templates, images, React build or GitHub (OIDC only); DB password generated
  in Secrets Manager; `DJANGO_SECRET_KEY` SecureString; bootstrap admin password via a transient
  SSM parameter deleted after use (`domains-and-hosting.md:239`; `DJANGO_EC2_DEPLOYMENT.md:221-231`,
  `:275-283`, `:428`). No rotation is configured for the RDS secret or `DJANGO_SECRET_KEY`
  (no rotation construct in `djangoEc2Stack.ts`; **not verified** elsewhere).
- Prod cost estimate (one env, on-demand): EC2 t3.medium ~$36, EBS ~$3, ALB $20-25, RDS t4g.micro
  Single-AZ $15-20 (Multi-AZ ~2x), WAF $6-8, public IPv4 ~$11, misc; **~$90-110/month**
  (`DJANGO_EC2_DEPLOYMENT.md:442-447`). Plus CloudFront/S3, Bedrock, Polly, Route 53 zone.
- Budgets: Bedrock monthly budget default **$50** (`aiGuardrailStack.ts:215`, `:366-371`), but that
  stack is not in `provision.sh`. Processing budget only if an amount is set; none by owner decision
  P15 (`prod-processing.json:5`; `productionProcessing.ts:744-746`). Dev has a monthly account budget
  (`devPlatformStack.ts:1712-1714`); **prod has no overall cost budget**.
- Idle/retained spend to review: retained Amplify DynamoDB tables, S3 bucket and monitoring stack
  (`CURRENT_AWS_RESOURCE_INVENTORY.md:35-47`); out-of-band `LaiAiGuardrailOnly-dev`
  (`inventory.md:182`); unknown `CDKToolkit` stack (`inventory.md:189`); dev Elastic IP billed while
  stopped (`dev-native-environment.md:349`). Account `008331939914` is shared with other projects and
  with dev (`inventory.md:35`), so cost attribution needs `Project` tags (stacks tag it,
  `provision.sh:95`).

### 6. Draft production deployment runbook

Every step marked **[OWNER]** needs explicit owner approval naming prod and the SHA
(`docs/engineering/release-policy.md:17-33`, `:90-96`). Agents may prepare notes, synth output and inputs only.

**A. Preconditions (no AWS change)**
1. Release candidate = a full SHA on `main` that passed merge-readiness and Owner QA, with release
   notes, migration plan and rollback plan (`release-policy.md:78-88`). Same commit healthy on dev
   first (`DJANGO_EC2_DEPLOYMENT.md:310-311`).
2. Decide prod host names (section 2 conflict), Route 53 vs manual DNS (U10), Single- vs Multi-AZ,
   instance type, PG16 vs PG18, alarm e-mail. **[OWNER]**
3. Close or re-accept G9 (ParentConsent) and G10 (deployed logging) (`DECISIONS.md:1108-1110`), and
   the threat-model open items before a public launch (`docs/THREAT_MODEL.md:232-256`). **[OWNER]**
4. Local `npm run infra:synth:prod` and review `LaiDjangoRelease`, `LaiDjangoEc2-prod`,
   storage, `LaiAiGuardrail-prod`, `LaiFrontend-prod` templates (`infra/README.md:28-41`; must not need AWS).

**B. Provision (one-time)**
5. Read-only account checks: existing GitHub OIDC provider, Bedrock model access, Cognito pool
   deletion protection, IAM role headroom (`DJANGO_EC2_DEPLOYMENT.md:170-180`;
   `docs/IAM_ROLE_AUDIT.md:53-60`). **[OWNER]** (live reads)
6. `scripts/aws/provision.sh prod` (change sets only), review, then `--execute`
   (`scripts/aws/provision.sh:1-36`, `:102-142`). Add ACM validation CNAMEs while it waits
   (`domains-and-hosting.md:219-230`). **[OWNER]**
7. Deploy `LaiAiGuardrail-prod` by hand (not in `provision.sh`; `docs/AI_SERVICE.md` section 9) or
   leave AI `disabled`. **[OWNER]**
8. Write `/lai/prod/django/DJANGO_SECRET_KEY` (SecureString) and, if AI on, the `LAI_AI_*` values
   (`DJANGO_EC2_DEPLOYMENT.md:138-162`, `:221-231`). **[OWNER]**
9. GitHub: `django-prod` and `site-prod` environments with required reviewers; variables
   `LAI_DEPLOY_ENABLED`, `LAI_IMAGE_PUBLISHER_ROLE_ARN`, `LAI_DEPLOY_ROLE_ARN`, `LAI_API_BASE_URL`,
   site variables (`DJANGO_EC2_DEPLOYMENT.md:110-124`, `deployment-design.md:118-128`). Keep
   `LAI_PROD_AUTO_DEPLOY` unset. **[OWNER]**
10. Confirm the SNS e-mail subscription for `lai-django-alarms-prod`. **[OWNER]**

**C. Backup**
11. First release: empty DB, nothing to back up. Later releases: the deploy takes
    `lai-prod-pre-<sha12>-<time>` automatically when migrations are pending
    (`deploy-django.sh:152-162`). For a release with `RunPython` or a risky data change, take a
    manual snapshot as well (guard gap, section 1). **[OWNER]**

**D. Migrate + deploy backend**
12. `gh workflow run deploy-django-ec2.yml --ref main -f environment=prod -f action=deploy`; a
    reviewer approves `django-prod` (`.github/workflows/deploy-django-ec2.yml:288-324`;
    `DJANGO_EC2_DEPLOYMENT.md:308-316`). Migrate runs once inside the SSM release. Never set
    `allow_destructive_migrations` without a separate approval (`release-policy.md:98-110`). **[OWNER]**
13. First-time only: bootstrap tasks via `scripts/aws/ssm-run.sh prod bootstrap ...` (create-admin,
    `ensure-asset-roles`, `load-content`, `check`) (`DJANGO_EC2_DEPLOYMENT.md:275-292`). Confirm
    `ensure_sound_roles`/`ensure_npc_roles` are covered (open gap per Trello #55, 2026-12-04). **[OWNER]**

**E. Deploy site**
14. Set `LAI_SITE_DEPLOY_ENABLED=true`, dispatch `deploy-site.yml` for prod after the backend from
    the same SHA (`deploy-site.yml:54-55`, `:146-175`; `deployment-design.md:50-52`, `:130-139`). Add the
    `lai.` DNS record last; this is go-live (`domains-and-hosting.md:228`, `:293-295`). **[OWNER]**

**F. Smoke test**
15. Automatic: `/api/v1/health/ready/` via `LAI_API_BASE_URL` (`.github/actions/django-release/action.yml:97-104`);
    site root, an SPA route and `/api/v1/health/` (`.github/actions/site-release/action.yml:79-81`).
16. Manual host-isolation checks (`domains-and-hosting.md:287-292`); sign-in, child play, 3D asset
    load on desktop and mobile; release record status `healthy` (`release-policy.md:168-176`). **[OWNER]**

**G. Monitor**
17. Watch alarms for 24-48 h; `scripts/aws/status.sh`, `scripts/aws/view-logs.sh`
    (`DJANGO_EC2_DEPLOYMENT.md:338-359`, `:430-440`); record run link, SHA and evidence on #82.

**H. Rollback**
18. Backend: workflow `action=rollback [rollback_to=<sha>]` (`deploy-django-ec2.yml:326-362`). Site:
    `deploy-site.yml action=rollback rollback_to=<sha>`. If `manual_db_review_required`, owner chooses
    roll-forward or snapshot/PITR restore (`DJANGO_EC2_DEPLOYMENT.md:361-381`, `:397-411`). **[OWNER]**

### 7. Owner approvals still needed

| Item | Exact gating ask (one line) |
|---|---|
| #26 LAI-1002/1004 dev infra acceptance (https://trello.com/c/NIbMspLz) | Approve provisioning the six native dev stacks and run the live acceptance checklist (`verify-dev.sh`); "live acceptance evidence still needed", nothing deployed as of the 2026-11-17 comment |
| #54 LAI-LAMBDA-011 (https://trello.com/c/gUbA86BZ) | Authorize a dev deployment to run Tier 1-3 processing runs, DLQ redrive, RDS outage drill, stop/start and cost records (checklist must first be re-baselined from `48c98a1` to `main`) |
| #55 LAI-LAMBDA-012 (https://trello.com/c/CCHrKhmj) | Decide P1-P15/O1-O17, budget amount, cost tags and shared OIDC subject, then authorize prod processing provisioning/deploy and a week of monitoring; requires LAMBDA-011 first |
| AMP-02 #90 (https://trello.com/c/nAQAGfRN) | Live pool browser sign-in/refresh acceptance of the direct-Cognito client (no pool recreate/delete) |
| AMP-03 #91 (https://trello.com/c/1LpWgmvW) | Integrated browser parity, legacy data import decision and owner acceptance of the Django REST replacement |
| AMP-04 #92 (https://trello.com/c/pBknzWa6) | Approve real inventory/copy of Amplify Storage to Django S3 with checksums and private-photo acceptance, after G9; no bucket deletion without explicit approval |
| AMP-05 #93 (https://trello.com/c/NdqpprPr) | Approve deployed runtime/monitoring acceptance of the Django AI replacements (live Bedrock/Polly) |
| AMP-06 #94 (https://trello.com/c/brjoi5vI) | Owner sets Route 53 and approves the S3+CloudFront deployment with TLS/routing/rollback smoke (recommend merge into #82) |
| AMP-08 #96 (https://trello.com/c/utgOtKEZ) | Resource-by-resource retain/delete decision and separate authorization for any Amplify AWS deletion, after AMP-01..07 |
| #3 [Subproject] AWS Deployment / Infrastructure (https://trello.com/c/xnUTVrwj) | Tracking card, Blocked; closes only when #26, #82 and the AMP live items are accepted. No separate ask |
| #29 child-data privacy gate (G9) | Owner and legal approval of the consent text and ParentConsent before any real family data, in any environment |
| #30 LAI-0904/0905/1103 child photo deployment (https://trello.com/c/AoQ809pz) | After G9 and #26: approve live dev photo bucket and Cognito acceptance (upload, view, delete, cross-parent denial); any legacy photo inventory or copy into a separate private bucket is a separate approval; no Amplify bucket deletion |
| AMP-01 #89, AMP-07 #95 | In Complete; no ask |
| Infra | Prod host names; Route 53; PG16 vs 18 for prod; Multi-AZ; `LaiAiGuardrail-prod`; prod cost budget amount; Cognito pool deletion protection; G1, G5, G9, G10 (`DECISIONS.md:1101-1110`); ECS Fargate vs EC2 for prod still called "candidate" (`DJANGO_EC2_DEPLOYMENT.md:500-501`) |
| Live read | SSM read of dev `/opt/lai` release dirs after #160 (section 4) |

### 8. Gaps and risks for 2027-01-15

**Blockers**
1. Nothing in prod is provisioned; dev (the required proving ground) is not evidenced as deployed;
   #26 and #54 open. Six weeks remain including holidays.
2. Prod/dev host-name conflict on `lai./api./ladm.pauldimitriu.com`; Route 53 ownership unknown (U10).
3. Privacy/legal gates G9 (ParentConsent) and G10 (deployed logging verification) gate any production
   deployment with real family data (`DECISIONS.md:1108-1110`).
4. Cognito pool is outside IaC in a retained Amplify stack with unknown deletion protection; a mistaken
   AMP-08 decommission could delete every parent account (`CURRENT_AWS_RESOURCE_INVENTORY.md:31`, `:62`).
5. `LaiAiGuardrail-prod` (Guardrail + Bedrock budget + AI alarms) is not in `provision.sh`; without it
   AI must launch `disabled`: production refuses Bedrock without a published
   Guardrail (`lai/config/settings/production.py:100-111`), and a Guardrail made outside this stack
   would have no budget or AI alarms.

**Should-fix**
6. Decide PG18 for the fresh prod RDS instead of 16 (avoid a post-launch major upgrade).
7. No prod account-level cost budget; processing budget unset (P15).
8. Django uses the RDS master user (`DJANGO_EC2_DEPLOYMENT.md:497`).
9. Destructive-migration guard ignores `RunPython` (`deploy-django.sh:133`).
10. No restore drill or recorded RTO/RPO; Single-AZ RDS and single EC2 (`DJANGO_EC2_DEPLOYMENT.md:500`).
11. Missing alarms: RDS CPU/connections/credits, CloudFront 5xx, external uptime, deploy failure;
    alarm e-mail optional.
12. No OS patching schedule (`DJANGO_EC2_DEPLOYMENT.md:502-503`); ECR scan non-blocking (`:504`).
13. Trello duplication (#82/#86/#87/#94) and #82's stale CORS/CodePipeline text.
14. Verify dev release dirs after #160 before trusting dev rollback (owner-approved live read).
15. No automated data-retention schedule, which a public launch likely needs
    (`docs/PRIVACY_AND_SAFETY_REVIEW.md:222-226`).

**Nice-to-have**
16. CSP header on CloudFront (`frontendStack.ts:124-138`).
17. Release SHA on `/api/v1/health/` (`deployment-design.md:156-158`).
18. Secret rotation for RDS master and `DJANGO_SECRET_KEY`.
19. Consolidate the retained Amplify `OperationalAlertsTopic`/budget into `lai-django-alarms-prod` (U6).
20. Clean up idle legacy resources (AMP-08) and the out-of-band `LaiAiGuardrailOnly-dev` (U1).
