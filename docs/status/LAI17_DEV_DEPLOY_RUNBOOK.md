## LAI-17 dev environment deployment runbook (D-INF-1, owner-approved 2026-12-07)

Status: **not yet deployed.** The owner authorized the dev deploy and verification; production is
still separate. LAI-17 cannot run it from the WSL host. Facts checked on 2026-12-07:

- **Dev has never been provisioned.** The `Manage DEV Infrastructure` workflow (`status`, run
  47966412280) fails at "Infrastructure role configured": `LAI_DEV_INFRA_ROLE_ARN` is unset.
  `install-debug.sh` sets it after the stacks exist.
- **Credentials:** `deploy-debug.sh --execute` and `install-debug.sh` are marked owner only.
  Creating the stacks needs `CAPABILITY_NAMED_IAM` rights. The `learning-dev` IAM user on the host
  cannot even `ListStacks`, and LAI-17 was refused access to other credential profiles.
  The alternative path, #294 (GitHub-native preparation and the OIDC bootstrap), is unmerged and
  needs an owner-reviewed, customer-managed provisioning policy ARN.
- **DNS** for `pauldimitriu.com` is hosted at **JustHost** (`ns1/ns2.justhost.com`), not Route 53.
  None of `lai.`, `api.`, `ladm.`, `dev-lai.`, `dev-api.` or `dev-ladm.` exists today (NXDOMAIN on
  2026-12-07). So the new names disrupt **no working domain**, every record is created by hand at
  JustHost, and the stacks run with `OpenHttpPort=true` (Let's Encrypt HTTP-01 on nginx), as the
  scripts already handle.

### Domain plan (owner-approved; dev takes the `dev-` names)

| Env | Site (CloudFront) | API (EC2 nginx) | Admin (EC2 nginx) |
|---|---|---|---|
| dev | `dev-lai.pauldimitriu.com` | `dev-api.pauldimitriu.com` | `dev-ladm.pauldimitriu.com` |
| prod (later, separate authorization) | `lai.pauldimitriu.com` | `api.pauldimitriu.com` | `ladm.pauldimitriu.com` |

The scripts default to the bare names. **Every dev run must set the three `LAI_*_DOMAIN` settings**
below, or the dev stacks would claim the production names.

### Steps (owner, from a shell with administrator credentials for the dev account)

1. In the main checkout on `origin/main`, create `.lai-dev.env` from
   `scripts/aws/dev.env.example` (it is git-ignored; never commit it) with:
   ```
   LAI_DEV_ACCOUNT_ID=<dev account id>
   LAI_SITE_DOMAIN=dev-lai.pauldimitriu.com
   LAI_API_DOMAIN=dev-api.pauldimitriu.com
   LAI_ADMIN_DOMAIN=dev-ladm.pauldimitriu.com
   LAI_HOSTED_ZONE_ID=
   LAI_HOSTED_ZONE_NAME=
   LAI_COGNITO_USER_POOL_ID=<existing parent pool>
   LAI_COGNITO_CLIENT_IDS=<its public web client id>
   LAI_CERT_EMAIL=<address for Let's Encrypt>
   LAI_ALARM_EMAIL=<address for alarms>
   LAI_MONTHLY_BUDGET_USD=40
   ```
2. `scripts/aws/deploy-debug.sh --plan --profile <admin>`: review phase 1.
3. `scripts/aws/deploy-debug.sh --execute --only LaiDevArtifacts-dev --profile <admin>`.
4. `scripts/aws/deploy-debug.sh --plan`, review every change set, then `--execute`.
   While `LaiFrontend-dev` waits, add the **ACM validation CNAME** it prints at JustHost.
5. At JustHost, create:
   - `dev-api` and `dev-ladm`: **A** records to the `ElasticIPAddress` output;
   - `dev-lai`: **CNAME** to the `DistributionDomainName` output.
6. `scripts/aws/install-debug.sh --start --create-admin <user> --profile <admin>`. This configures
   the GitHub environments and `LAI_DEV_INFRA_ROLE_ARN`, deploys `main`, runs the bootstrap
   (load-content, seed-content, import-assets), deploys the Lambda workers and the frontend, and
   runs the acceptance checks.
   - AI and speech stay **off** by default. Add `--enable-ai` once `LaiAiGuardrail-dev` is up and
     Bedrock model access is granted (see verification items 10 and 11).

Then tell LAI-17. LAI-17 runs the verification below through the GitHub workflows, which need no
local credentials once `LAI_DEV_INFRA_ROLE_ARN` is set.

### Verification checklist (LAI-17 after step 6; evidence goes on LAI-1002/1004 and T82)

| # | Item | How |
|---|---|---|
| 1 | Infrastructure as code complete | `deploy-debug.sh --status`: all 6 stacks complete; no drift |
| 2 | EC2 start and stop via GitHub | `Manage DEV Infrastructure`: `stop`, `status`, `start`, `status` |
| 3 | DB connectivity | readiness `/api/v1/health/ready/` 200 (checks the DB); RDS not public |
| 4 | Migrations and seed | bootstrap log: `migrate --plan`, then migrate once, then load-content and seed-content |
| 5 | Authentication | Cognito sign-in on `dev-lai`, then an authorized API call; 401 without a token |
| 6 | API connectivity | `/api/*` through the site; the admin returns 404 on `dev-api` |
| 7 | TLS and DNS | valid certificates on all three names; HTTP redirects to HTTPS |
| 8 | Asset delivery | AM-16 and LAMBDA-011: upload, then process, then a resolver URL that loads in the 3D scene; anonymous bucket GET 403 |
| 9 | Environment isolation | dev names only; no prod stack touched; dev role cannot reach prod |
| 10 | Bedrock connectivity | `scripts/aws/smoke-ai-speech.sh` after `--enable-ai` (paid use, dev scale) |
| 11 | Guardrail | `LaiAiGuardrail-dev` published; a blocked prompt returns the safe fallback (T68) |
| 12 | CloudWatch | alarms exist; the budget is set; app logs arrive without child data |
| 13 | Deploy and rollback | `Deploy DEV backend (native)` of a new SHA, then `rollback-django.sh` to the previous one, health 200 both times |
